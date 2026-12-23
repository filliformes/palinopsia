// Assemble playback : an edit decision list rendered as a live layer source.
//
// The assemblage is never rendered to a file to be played — it IS the playlist,
// walked in real time. That keeps generation instant, keeps every clip boundary
// modulatable, and means a saved assemblage is a few hundred bytes.
//
// Cutting between clips that live in DIFFERENT files is the whole problem : a
// single <video> would have to load + seek at every cut, which stalls for
// hundreds of milliseconds. So this runs a PING-PONG PAIR — while clip N plays
// on one element, clip N+1 is loaded and seeked on the other, paused on its
// first frame. The cut is then just a swap of which element we upload from.

import { originalPathOf, type AssembleClip } from '@shared/assemble'
import { uploadVideoFrame } from './VideoSource'
import { FrameWatch } from './frameWatch'
import { soniBeats } from '../audio/soniClock'
import { tempoBpm } from './tempoSignal'

/** What Sonify's Assemblage voice hears of an edit (soundInfo). */
export interface AssembleSoundInfo {
  el: HTMLVideoElement | null // the video on screen
  path: string | null // its clip's ORIGINAL file
  unitId: string // its corpus unit
  cut: number // changes at every cut
  files: string[] // every clip's original, once each (one array until the list changes)
  next: { path: string; at: number } | null // the clip it cuts to next : its original and in-point
}

/** Chromium refuses rates outside roughly this band. */
const RATE_MIN = 0.0625

// The join pass : the outgoing clip (A) and the incoming one (B, cover-fitted
// into A's frame) mixed by `uMix` (0 = all A, 1 = all B). Dissolve is a plain
// crossfade; glitch tears the frame into blocks that flip from A to B at
// their own moment, slipping sideways and splitting colour while they go.
const JOIN_VS = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`
const JOIN_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uMix;
uniform int uMode;
uniform vec2 uFitB;
uniform float uSeed;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
vec4 B(vec2 uv) { return texture(uB, (uv - 0.5) * uFitB + 0.5); }
void main() {
  if (uMode == 0) { o = mix(texture(uA, vUv), B(vUv), uMix); return; }
  float k = sin(uMix * 3.14159265);           // 0 at both ends, 1 midway
  vec2 cells = vec2(16.0, 9.0) * (1.0 + floor(h(vec2(floor(uMix * 12.0))) * 3.0));
  vec2 c = floor(vUv * cells);
  float flip = h(c);                           // when this block turns over
  float slip = (h(c + 7.1) - 0.5) * 0.12 * k;  // sideways, while it goes
  vec2 uv = vec2(fract(vUv.x + slip * step(0.6, h(vec2(c.y, 3.0)))), vUv.y);
  vec4 a = texture(uA, uv);
  vec4 b = B(uv);
  vec4 col = flip < uMix ? b : a;
  float sp = 0.012 * k;                        // colour split
  vec4 r = flip < uMix ? B(uv + vec2(sp, 0.0)) : texture(uA, uv + vec2(sp, 0.0));
  vec4 bl = flip < uMix ? B(uv - vec2(sp, 0.0)) : texture(uA, uv - vec2(sp, 0.0));
  o = vec4(r.r, col.g, bl.b, 1.0);
}`
const RATE_MAX = 16

interface Deck {
  el: HTMLVideoElement
  src: string // the file currently loaded ('' = nothing)
  pending: boolean // a fresh decoded frame is waiting to be uploaded
  rvfc: number
  seeking: boolean // a seek is in flight (gate : never queue a second)
  seekAt: number // when it started, for the stuck-seek safety net
  pendingSeek: (() => void) | null // deferred seek awaiting 'loadedmetadata'
  watch: FrameWatch // its frame callbacks : none come while the window is minimized
}

export class AssembleSource {
  private decks: [Deck, Deck]
  private live = 0 // which deck is on screen
  private tex: WebGLTexture | null = null
  // the join pass (built the first time a clip comes in by a join)
  private texIn: WebGLTexture | null = null // the incoming deck's frame
  private mixTex: WebGLTexture | null = null
  private mixFbo: WebGLFramebuffer | null = null
  private mixW = 0
  private mixH = 0
  private joinProg: WebGLProgram | null = null
  private joinVao: WebGLVertexArrayObject | null = null
  private joinFailed = false
  private joinMix = -1 // < 0 : no join running; else 0..1 toward the incoming clip
  private joinIdx = -1 // the clip coming in
  // Cut in beats : the shared beat clock's count at which this clip ends (NaN :
  // not anchored yet, set from where the clip is on the next tick).
  private beatEnd = NaN
  // Cut on a trigger only : clips play on past their length until a trigger
  // (cutNow) comes. `cutReq` : a trigger is waiting for the next tick.
  private triggerOnly = false
  private cutReq = false
  private stutterK = -1 // the stutter slice the clip is in
  // a modulator on `freeze` : held while above 0.5 (and fresh)
  private freezeV = 0
  private freezeT = 0
  freezeMod(v: number): void {
    this.freezeV = v
    this.freezeT = performance.now()
  }
  private freezeHeld(): boolean {
    return this.freezeV >= 0.5 && performance.now() - this.freezeT < 500
  }
  private clips: AssembleClip[] = []
  private idx = 0
  private elapsed = 0 // screen seconds into the current clip
  private loop = true
  private playing = true
  private primedFor = -1 // clip index the off-screen deck is prepared for
  private speedMod: number | null = null
  private posMod: number | null = null
  private rate = 1
  private finished = false
  private cutSerial = 0 // bumps at every cut (Sonify's Assemblage voice strikes on it)
  private folder: string | null = null // the corpus folder : the clips' ORIGINAL files are in it
  // soundInfo's `files`, and what they were built from
  private soundFiles: string[] = []
  private soundFor: AssembleClip[] | null = null
  private soundN = -1
  private soundDir: string | null = null
  // Live (target-driven) mode : instead of walking a fixed list, ask for the
  // next clip one clip ahead of the cut. The lag is deliberate — the match then
  // reflects the image as it looked DURING the previous shot, which is exactly
  // the frame of reference a human editor would use.
  private liveNext: ((prevUnitId: string | null) => AssembleClip | null) | null = null

  constructor(private gl: WebGL2RenderingContext) {
    this.decks = [this.makeDeck(), this.makeDeck()]
  }

  private makeDeck(): Deck {
    const el = document.createElement('video')
    el.muted = true
    el.loop = false
    el.playsInline = true
    el.preload = 'auto'
    el.crossOrigin = 'anonymous'
    const deck: Deck = {
      el, src: '', pending: false, rvfc: 0, seeking: false, seekAt: 0, pendingSeek: null,
      watch: new FrameWatch()
    }
    el.addEventListener('seeked', () => {
      deck.seeking = false
      deck.pending = true
      deck.watch.presented(el)
    })
    el.addEventListener('error', () => {
      // A bad file must not wedge the edit : clear the gate so the next seek
      // can be issued, and let the clip run out its screen time normally.
      deck.seeking = false
    })
    const step = (_now: number, md: VideoFrameCallbackMetadata): void => {
      deck.pending = true
      deck.watch.presented(el, md)
      if (typeof el.requestVideoFrameCallback === 'function') {
        deck.rvfc = el.requestVideoFrameCallback(step)
      }
    }
    if (typeof el.requestVideoFrameCallback === 'function') {
      deck.rvfc = el.requestVideoFrameCallback(step)
    }
    return deck
  }

  // ── Playlist ───────────────────────────────────────────────────────────

  /** Install a new edit. Restarts from the top; a null/empty list goes black. */
  setPlaylist(clips: AssembleClip[], loop: boolean): void {
    // COPY. The caller hands us `SourceSlot.edl`, which is the very same array
    // object the store holds and the saved assemblage in the bank references.
    // Live mode pushes onto this list and trimHistory splices its front — doing
    // that to the store's array silently rewrites the saved edit (and whatever
    // Export would then render).
    this.clips = clips ? clips.slice() : []
    this.loop = loop
    this.idx = 0
    this.elapsed = 0
    this.primedFor = -1
    this.finished = false
    this.listDirty = false
    this.beatEnd = NaN
    if (this.clips.length) this.cue(this.decks[this.live], this.clips[0], this.playing)
  }

  /** Same edit, keep playing — used when only `loop` changes. Turning loop ON
   *  after the edit ran out has to un-stick it, or the picture stays frozen on
   *  the last frame with no way back short of regenerating. */
  setLoop(loop: boolean): void {
    if (loop && !this.loop) this.finished = false
    this.loop = loop
  }

  /**
   * Turn on target-driven mode. `fn` is asked for the clip to play NEXT and may
   * return null to fall back to the pre-generated list. Pass null to go back to
   * playing the fixed edit.
   */
  // The recipe's modulation (contrast / variety / cut, 0..1) : read by the
  // live matcher at each cut. A value holds while its modulator keeps writing
  // it, and lapses half a second after the binding stops.
  private recipeMod = new Map<string, { v: number; t: number }>()
  setRecipeMod(name: string, v: number): void {
    this.recipeMod.set(name, { v, t: performance.now() })
  }
  /** The recipe values a modulator is driving now (0..1 each). */
  recipeMods(): { contrast?: number; variety?: number; cut?: number; padX?: number; padY?: number } {
    const now = performance.now()
    const out: { contrast?: number; variety?: number; cut?: number; padX?: number; padY?: number } = {}
    for (const [k, m] of this.recipeMod) {
      if (now - m.t > 500) continue
      if (k === 'contrast' || k === 'variety' || k === 'cut' || k === 'padX' || k === 'padY') out[k] = m.v
    }
    return out
  }

  /** Cut to the next clip now (a trigger : the Inspector's cut button, OSC, a
   *  modulator's rise). The clip it cuts to is the one primed already. */
  cutNow(): void {
    this.cutReq = true
  }

  /** A modulator on `next` : a rise through 0.5 is a trigger. */
  private nextLast = 0
  nextMod(v: number): void {
    if (v >= 0.5 && this.nextLast < 0.5) this.cutNow()
    this.nextLast = v
  }

  /** Cut on triggers only : a clip plays on past its length until cutNow. */
  setTriggerOnly(on: boolean): void {
    if (this.triggerOnly && !on) {
      // back to time : a clip that ran over its length cuts at once
      this.beatEnd = NaN
    }
    this.triggerOnly = on
  }

  setLiveMatcher(fn: ((prevUnitId: string | null) => AssembleClip | null) | null): void {
    this.liveNext = fn
  }

  /** In LIVE mode the list grows as clips are chosen; keep it bounded so a
   *  performance running for hours doesn't accumulate forever.
   *
   *  Only ever in live mode : a fixed edit must never be mutated — trimming one
   *  would permanently delete its opening clips and shorten the loop. */
  private trimHistory(): void {
    if (!this.liveNext) return
    const KEEP = 64
    if (this.clips.length > KEEP * 2 && this.idx > KEEP) {
      const drop = this.idx - KEEP
      this.clips.splice(0, drop)
      this.idx -= drop
      this.listDirty = true
    }
  }

  // ── Output-window mirroring ────────────────────────────────────────────
  // The projector window runs its OWN Compositor, so it has its own decks and
  // its own clock — and no vision bus, so it cannot re-match in live mode. Left
  // alone it drifts on every load stall and, in live mode, plays a completely
  // different edit. The control window therefore ships its authoritative
  // position every frame, plus the clip list whenever live matching changed it.

  /** Set whenever live matching changes the list. */
  private listDirty = false

  /**
   * Control side : the whole clip list, but only once after it changes.
   *
   * Sending the FULL list (not just the new clip) is what lets an output window
   * opened mid-performance catch up — it re-syncs on the very next cut instead
   * of being permanently behind by everything it missed. trimHistory keeps the
   * list bounded, so this is a few KB about once per cut.
   */
  takeChangedList(): AssembleClip[] | null {
    if (!this.listDirty) return null
    this.listDirty = false
    return this.clips.slice()
  }

  /** Output side : adopt the control window's list. `idx`/`elapsed` are left
   *  alone — syncPosition immediately after is what places the playhead. */
  replaceClips(clips: AssembleClip[]): void {
    // Copy (like setPlaylist) so live-mode push / trimHistory can't mutate a
    // shared array — the caller's list is IPC-cloned today, but this keeps the
    // same aliasing guard rather than relying on that.
    this.clips = clips.slice()
  }

  /** Output side : snap to the control window's position when we've drifted.
   *  A small tolerance avoids re-seeking every frame over rounding. */
  syncPosition(idx: number, elapsed: number): void {
    if (idx < 0 || idx >= this.clips.length) return
    if (idx === this.idx && Math.abs(elapsed - this.elapsed) < 0.2) return
    const deck = this.decks[this.live]
    if (idx !== this.idx) {
      this.idx = idx
      this.cutSerial++
      this.primedFor = -1
      this.finished = false
      this.cue(deck, this.clips[idx], this.playing)
    }
    this.elapsed = elapsed
    this.beatEnd = NaN
    seekGated(deck, this.clips[idx].inSec + elapsed * this.clips[idx].speed)
  }

  /** Control side : where we are, for the frame payload. */
  syncState(): { idx: number; elapsed: number } {
    return { idx: this.idx, elapsed: this.elapsed }
  }

  setPlaying(p: boolean): void {
    this.playing = p
    if (!p) {
      try {
        this.decks[this.live].el.pause()
      } catch {
        /* ignore */
      }
    }
  }

  setSpeedMod(v: number): void {
    this.speedMod = v
  }

  /** Persistent slot speed (the Inspector slider), distinct from `speedMod`
   *  which is a modulator's one-frame override. */
  setRate(r: number): void {
    this.rate = Number.isFinite(r) && r > 0 ? r : 1
  }

  /** Absolute scrub over the whole assemblage, 0..1 (the `position` mod). */
  setPosMod(v: number): void {
    this.posMod = v
  }

  /** Point a deck at a clip and hold its first frame. */
  private cue(deck: Deck, clip: AssembleClip, playNow: boolean): void {
    const url = `opsia-media://local/${encodeURIComponent(clip.file)}`
    deck.seeking = false
    if (deck.src !== url) {
      deck.src = url
      deck.watch.reset()
      deck.el.src = url
      try {
        deck.el.load()
      } catch {
        /* ignore */
      }
    }
    // Drop any pending seek from an earlier cue on this deck first. `{once}`
    // only unregisters AFTER firing, so re-cueing before metadata arrives would
    // otherwise leave the old handler queued — and it fires first, snapping to
    // the PREVIOUS clip's in-point before the correct one lands.
    if (deck.pendingSeek) deck.el.removeEventListener('loadedmetadata', deck.pendingSeek)
    const seek = (): void => {
      deck.pendingSeek = null
      seekGated(deck, clip.inSec, true)
    }
    if (deck.el.readyState >= 1) {
      deck.pendingSeek = null
      seek()
    } else {
      deck.pendingSeek = seek
      deck.el.addEventListener('loadedmetadata', seek, { once: true })
    }
    if (playNow) {
      deck.el.playbackRate = clampRate(clip.speed)
      void deck.el.play().catch(() => {
        /* autoplay is fine here : muted + user-gestured app */
      })
    } else {
      try {
        deck.el.pause()
      } catch {
        /* ignore */
      }
    }
  }

  // ── Clock ──────────────────────────────────────────────────────────────

  /**
   * Advance the edit. `mul` is the layer × global speed, so the whole
   * assemblage stretches with the transport like every other source.
   */
  tick(rawDt: number, mul: number): void {
    if (!this.clips.length) return
    const deck = this.decks[this.live]
    const clip = this.clips[this.idx]
    if (!clip) return

    // Absolute scrub wins for this frame : jump to wherever the modulator
    // points, then let normal playback resume from there.
    if (this.posMod !== null) {
      const target = Math.max(0, Math.min(1, this.posMod)) * this.totalDuration()
      this.posMod = null
      let acc = 0
      for (let i = 0; i < this.clips.length; i++) {
        const d = this.clips[i].durSec
        if (acc + d > target || i === this.clips.length - 1) {
          if (i !== this.idx) {
            this.idx = i
            this.cutSerial++
            this.primedFor = -1
            this.cue(deck, this.clips[i], this.playing)
          }
          this.elapsed = Math.max(0, target - acc)
          this.beatEnd = NaN
          seekGated(deck, this.clips[i].inSec + this.elapsed * this.clips[i].speed)
          break
        }
        acc += d
      }
      return
    }

    if (!this.playing) {
      this.beatEnd = NaN // a pause lets the beat go on : anchor again on play
      return
    }
    if (this.finished) return

    const spd = (this.speedMod ?? 1) * this.rate
    this.speedMod = null
    const rate = clip.speed * mul * spd
    if (Math.abs(deck.el.playbackRate - clampRate(rate)) > 0.01) {
      try {
        deck.el.playbackRate = clampRate(rate)
      } catch {
        /* ignore */
      }
    }
    // Inside the shot : held (a modulator on `freeze`, or the clip's own
    // freeze past its first third), the way back of a bounce (stepped by
    // seeks), the repeats of a stutter.
    const frozen = this.freezeHeld() || (clip.play === 'freeze' && this.elapsed >= clip.durSec * 0.35)
    const back = clip.play === 'bounce' && this.elapsed >= clip.durSec * 0.5
    if (frozen || back) {
      if (!deck.el.paused) {
        try {
          deck.el.pause()
        } catch {
          /* ignore */
        }
      }
      if (back && !frozen) {
        // as far back from the turn as it has run past it
        const t = clip.inSec + Math.max(0, clip.durSec - this.elapsed) * clip.speed
        seekGated(deck, t)
      }
    } else if (deck.el.paused) {
      void deck.el.play().catch(() => {
        /* ignore */
      })
    }
    if (clip.play === 'stutter' && !frozen) {
      // its opening, again and again : slices of an eighth of the clip, at
      // least 60 ms, each starting back at the in-point
      const slice = Math.max(0.06, clip.durSec / 8)
      const k = Math.floor(this.elapsed / slice)
      if (k !== this.stutterK) {
        this.stutterK = k
        if (k > 0) seekGated(deck, clip.inSec, true)
      }
    }

    this.elapsed += rawDt * mul * spd

    // Prime the NEXT clip on the off-screen deck as soon as we're in this one,
    // so it has the whole clip's duration to load and seek.
    const nextIdx = this.nextIndex()
    if (nextIdx >= 0 && this.primedFor !== nextIdx) {
      this.primedFor = nextIdx
      this.cue(this.decks[1 - this.live], this.clips[nextIdx], false)
    }

    // How long until the cut, in screen seconds : the clip's own length; on
    // the shared beat clock when it is counted in beats (so it lands on the
    // beat whatever the tempo did since the edit was cut); never, until a
    // trigger, when cutting on triggers; now, on a trigger.
    let left = clip.durSec - this.elapsed
    if (clip.beats && clip.beats > 0) {
      const nowB = soniBeats()
      const bs = 60 / Math.max(1, tempoBpm())
      const want = nowB + Math.max(0, clip.beats * (1 - this.elapsed / Math.max(1e-6, clip.durSec)))
      // anchor (first tick, after a scrub or a pause), or again when the clock
      // jumped (Link re-counted, a hidden window)
      if (!Number.isFinite(this.beatEnd) || Math.abs(this.beatEnd - want) > Math.max(1, clip.beats * 0.5)) this.beatEnd = want
      left = (this.beatEnd - nowB) * bs
    }
    if (this.triggerOnly) left = Infinity
    if (this.cutReq) {
      this.cutReq = false
      left = 0
    }

    // A join into the next clip : over its last `joinSec`, start the incoming
    // deck and mix toward it (the cut itself lands where it always did).
    const nc = nextIdx >= 0 ? this.clips[nextIdx] : null
    const js = nc?.join && nc.joinSec ? Math.min(nc.joinSec, clip.durSec * 0.5) : 0
    if (nc && js > 0 && left <= js && left > 0) {
      const od = this.decks[1 - this.live]
      if (this.joinIdx !== nextIdx) {
        this.joinIdx = nextIdx
        od.el.playbackRate = clampRate(nc.speed * mul * spd)
        void od.el.play().catch(() => {
          /* ignore */
        })
      }
      this.joinMix = Math.max(0, Math.min(1, 1 - left / js))
    } else if (this.joinMix >= 0 && left > 0) {
      this.joinMix = -1 // scrubbed or re-cued out of it
      this.joinIdx = -1
    }

    if (left <= 0) {
      if (nextIdx < 0) {
        // A LIVE matcher declining is transient (the vision bus needs a frame
        // or two after launch), so hold on this clip and ask again next tick.
        // Only a genuinely exhausted fixed list is terminal — latching
        // `finished` on a transient decline used to kill playback for good.
        if (this.liveNext) {
          this.elapsed = clip.durSec
          return
        }
        this.finished = true
        return
      }
      const carry = Number.isFinite(left) ? Math.min(-left, 0.25) : 0
      // Swap decks : the primed one is already sitting on the right frame.
      try {
        deck.el.pause()
      } catch {
        /* ignore */
      }
      this.live = 1 - this.live
      this.idx = nextIdx
      this.cutSerial++
      // (a clip that came in by a join has played its overlap already : its
      // film is that far in, but its screen time starts here, at the cut, so
      // the edit keeps its length and every cut its place)
      this.joinMix = -1
      this.joinIdx = -1
      this.stutterK = -1
      this.elapsed = Math.min(carry, this.clips[nextIdx].durSec * 0.5)
      // the next clip's end on the beat clock : from this one's, so the grid
      // carries without drift (one not in beats lets it go)
      const nb = this.clips[nextIdx].beats
      this.beatEnd = nb && Number.isFinite(this.beatEnd) && !this.triggerOnly ? this.beatEnd + nb : NaN
      this.primedFor = -1
      const nd = this.decks[this.live]
      nd.el.playbackRate = clampRate(this.clips[nextIdx].speed * mul * spd)
      void nd.el.play().catch(() => {
        /* ignore */
      })
      nd.pending = true
      this.trimHistory()
    }
  }

  /** The corpus folder, where each clip's original file (with its sound) is :
   *  a clip may play from a converted copy, which has none. */
  setFolder(folder: string | null): void {
    this.folder = folder || null
  }

  /** A clip's ORIGINAL file : its own `src` (a clip carries the folder of the
   *  corpus it was cut from), else the edit's corpus folder + its name. */
  private originalOf(clip: AssembleClip): string {
    return clip.src ?? originalPathOf(clip.file, clip.fileName, this.folder)
  }

  /** For Sonify's Assemblage voice : the video on screen, the clip's ORIGINAL
   *  file, its corpus unit, a serial that changes at every cut, every original
   *  the edit plays (their audio copies made ahead) and the clip it cuts to next
   *  (its player loaded ahead). */
  soundInfo(): AssembleSoundInfo | null {
    const clip = this.clips[this.idx]
    if (!clip) return null
    const el = this.decks[this.live]?.el ?? null
    // (live mode pushes onto the list and trims it : its length tells)
    if (this.soundFor !== this.clips || this.soundN !== this.clips.length || this.soundDir !== this.folder) {
      this.soundFor = this.clips
      this.soundN = this.clips.length
      this.soundDir = this.folder
      this.soundFiles = [...new Set(this.clips.map((c) => this.originalOf(c)))]
    }
    const nc = this.primedFor >= 0 ? this.clips[this.primedFor] : undefined
    return {
      el, path: this.originalOf(clip), unitId: clip.unitId, cut: this.cutSerial, files: this.soundFiles,
      next: nc ? { path: this.originalOf(nc), at: nc.inSec } : null
    }
  }

  private nextIndex(): number {
    // Live mode : extend the list on demand rather than wrapping.
    if (this.liveNext && this.idx + 1 >= this.clips.length) {
      const picked = this.liveNext(this.clips[this.idx]?.unitId ?? null)
      if (picked) {
        this.clips.push(picked)
        this.listDirty = true // → the whole list is mirrored to the output window
        return this.idx + 1
      }
    }
    if (this.idx + 1 < this.clips.length) return this.idx + 1
    return this.loop && this.clips.length ? 0 : -1
  }

  // ── Readout (transport UI) ─────────────────────────────────────────────

  totalDuration(): number {
    let s = 0
    for (const c of this.clips) s += c.durSec;
    return s
  }

  /** Screen seconds from the top of the assemblage. */
  position(): number {
    let s = 0
    for (let i = 0; i < this.idx && i < this.clips.length; i++) s += this.clips[i].durSec;
    // (cutting on triggers, a clip plays on past its length)
    return s + Math.min(this.elapsed, this.clips[this.idx]?.durSec ?? this.elapsed)
  }

  clipIndex(): number {
    return this.idx
  }

  isFinished(): boolean {
    return this.finished
  }

  // ── GL ─────────────────────────────────────────────────────────────────

  /** The live deck's decoded frame size (0×0 before the first frame lands).
   *  Collage needs it per frame : an edit cuts between clips of different
   *  aspects, so the fit of the piece has to follow the cut. */
  frameSize(): [number, number] {
    const el = this.decks[this.live].el
    return [el.videoWidth, el.videoHeight]
  }

  /** A frame to upload is waiting on the deck on screen (the Collage asks before
   *  it spends its upload budget on an assemblage piece). */
  fresh(): boolean {
    const deck = this.decks[this.live]
    return deck.pending || deck.watch.due(deck.el)
  }

  upload(): WebGLTexture | null {
    const deck = this.decks[this.live]
    if (!this.clips.length) return this.tex
    if (this.joinMix >= 0 && !this.joinFailed) {
      const mixed = this.uploadJoin()
      if (mixed) return mixed
    }
    // Upload when a new decoded frame is waiting, or unconditionally while we
    // still have no texture at all (first frames, rVFC-less fallback). Minimized
    // or hidden, no frame callback comes : once the film has moved on about a
    // frame (frameWatch.ts).
    if (deck.pending || !this.tex || deck.watch.due(deck.el)) {
      const t = uploadVideoFrame(this.gl, deck.el, this.tex)
      if (t) {
        this.tex = t
        deck.pending = false
        deck.watch.uploaded(deck.el)
      }
    }
    return this.tex
  }

  /** Both decks' frames mixed into the join's own target (null : not ready,
   *  so the plain frame is shown and the join simply reads as a cut). */
  private uploadJoin(): WebGLTexture | null {
    const gl = this.gl
    const a = this.decks[this.live]
    const b = this.decks[1 - this.live]
    const clip = this.clips[this.joinIdx]
    if (!clip) return null
    const t = uploadVideoFrame(gl, a.el, this.tex)
    if (t) {
      this.tex = t
      a.pending = false
      a.watch.uploaded(a.el)
    }
    const tb = uploadVideoFrame(gl, b.el, this.texIn)
    if (tb) {
      this.texIn = tb
      b.pending = false
      b.watch.uploaded(b.el)
    }
    if (!this.tex || !this.texIn) return null
    const w = a.el.videoWidth
    const hgt = a.el.videoHeight
    if (!w || !hgt || !b.el.videoWidth || !b.el.videoHeight) return null
    if (!this.ensureJoin(w, hgt)) return null
    const aspA = w / hgt
    const aspB = b.el.videoWidth / b.el.videoHeight
    const fit: [number, number] = aspB > aspA ? [aspA / aspB, 1] : [1, aspB / aspA]
    const prevFbo = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
    const prevVp = gl.getParameter(gl.VIEWPORT) as Int32Array
    const prevProg = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null
    const prevVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null
    const prevBlend = gl.isEnabled(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.mixFbo)
    gl.viewport(0, 0, this.mixW, this.mixH)
    gl.disable(gl.BLEND)
    gl.useProgram(this.joinProg)
    gl.bindVertexArray(this.joinVao)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.tex)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.texIn)
    const p = this.joinProg!
    gl.uniform1i(gl.getUniformLocation(p, 'uA'), 0)
    gl.uniform1i(gl.getUniformLocation(p, 'uB'), 1)
    gl.uniform1f(gl.getUniformLocation(p, 'uMix'), this.joinMix)
    gl.uniform1i(gl.getUniformLocation(p, 'uMode'), clip.join === 'glitch' ? 1 : 0)
    gl.uniform2f(gl.getUniformLocation(p, 'uFitB'), fit[0], fit[1])
    gl.uniform1f(gl.getUniformLocation(p, 'uSeed'), (this.cutSerial % 97) * 1.37)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, null)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindVertexArray(prevVao)
    gl.useProgram(prevProg)
    if (prevBlend) gl.enable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo)
    gl.viewport(prevVp[0], prevVp[1], prevVp[2], prevVp[3])
    return this.mixTex
  }

  /** The join pass's program and target, sized to the outgoing frame. */
  private ensureJoin(w: number, h: number): boolean {
    const gl = this.gl
    if (!this.joinProg) {
      const mk = (type: number, src: string): WebGLShader | null => {
        const sh = gl.createShader(type)
        if (!sh) return null
        gl.shaderSource(sh, src)
        gl.compileShader(sh)
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          console.warn('[assemble] join shader:', gl.getShaderInfoLog(sh))
          gl.deleteShader(sh)
          return null
        }
        return sh
      }
      const vs = mk(gl.VERTEX_SHADER, JOIN_VS)
      const fs = mk(gl.FRAGMENT_SHADER, JOIN_FS)
      const prog = vs && fs ? gl.createProgram() : null
      if (prog && vs && fs) {
        gl.attachShader(prog, vs)
        gl.attachShader(prog, fs)
        gl.linkProgram(prog)
        gl.deleteShader(vs)
        gl.deleteShader(fs)
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          console.warn('[assemble] join program:', gl.getProgramInfoLog(prog))
          gl.deleteProgram(prog)
          this.joinFailed = true // joins then read as hard cuts
          return false
        }
        this.joinProg = prog
        this.joinVao = gl.createVertexArray()
      } else {
        this.joinFailed = true
        return false
      }
    }
    if (!this.mixTex || this.mixW !== w || this.mixH !== h) {
      if (!this.mixTex) this.mixTex = gl.createTexture()
      if (!this.mixFbo) this.mixFbo = gl.createFramebuffer()
      const prevFbo = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
      gl.bindTexture(gl.TEXTURE_2D, this.mixTex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.mixFbo)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.mixTex, 0)
      gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo)
      this.mixW = w
      this.mixH = h
    }
    return true
  }

  dispose(): void {
    for (const d of this.decks) {
      try {
        if (d.rvfc && typeof d.el.cancelVideoFrameCallback === 'function') {
          d.el.cancelVideoFrameCallback(d.rvfc)
        }
        d.el.pause()
        d.el.removeAttribute('src')
        d.el.load() // releases the decoder
      } catch {
        /* ignore */
      }
    }
    try {
      const gl = this.gl
      for (const t of [this.tex, this.texIn, this.mixTex]) if (t) gl.deleteTexture(t)
      if (this.mixFbo) gl.deleteFramebuffer(this.mixFbo)
      if (this.joinProg) gl.deleteProgram(this.joinProg)
      if (this.joinVao) gl.deleteVertexArray(this.joinVao)
    } catch {
      /* ignore */
    }
    this.tex = this.texIn = this.mixTex = null
    this.mixFbo = null
    this.joinProg = null
    this.joinVao = null
    this.clips = []
  }
}

/**
 * Seek a deck, at most one in flight at a time.
 *
 * A bound `position` modulator writes every frame, and assigning currentTime
 * every frame means the decoder never settles — the playhead moves and the
 * picture freezes. This is the same gate VideoSource.seekTowardPos uses, for
 * the same reason: a dead-band to ignore sub-frame noise, one outstanding seek,
 * and a safety timeout so a seek that never reports back can't wedge the deck.
 */
function seekGated(deck: Deck, t: number, force = false): void {
  if (!Number.isFinite(t)) return
  if (deck.seeking && performance.now() - deck.seekAt > 4000) deck.seeking = false
  if (deck.seeking && !force) return
  if (!force && Math.abs(deck.el.currentTime - t) < 0.04) return
  try {
    deck.el.currentTime = Math.max(0, t)
    deck.seeking = true
    deck.seekAt = performance.now()
  } catch {
    /* not seekable yet : a later frame retries */
  }
}

const clampRate = (r: number): number => (r < RATE_MIN ? RATE_MIN : r > RATE_MAX ? RATE_MAX : r)
