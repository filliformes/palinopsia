// Space : Sonify's voices placed in the room (shared/spatial.ts has the
// conventions and the panning). ~30 Hz from the App loop, after Sonify :
//
//   1. where each voice is : following the picture (what Sonify already reads
//      there : the sweep, the probes, the latest onsets, the Collage pieces;
//      the Assemblage's clips where they sit on the Assemble map),
//      through the dome mapping, or at a fixed place; plus its spin, the
//      venue's turn and mirror, and a glide so a jumping centroid moves softly.
//      A modulator, a Meta knob or OSC can move every place (space.<voice>.<field>
//      in Sonify's modulation overlay); the Collage pieces can be sources of
//      their own, each group of pieces where it is in the picture; a voice can
//      travel a trajectory (a shape around its place, or a path drawn on the
//      Room map), timed in seconds or in beats of the shared clock. A scene
//      carries the places : recalled, the room glides to them over the
//      scene's time; on the Metasurface, the places of the scenes around the
//      cursor blend (unless Sonify is persistent);
//   2. one gain matrix for the worklet's second output : VBAP onto the speakers,
//      or each source routed to its own object channel; on the speakers, each
//      source's distance too (wider inside, quieter and duller outside : a level
//      and an air low-pass per source, applied in the worklet);
//   3. in objects mode, the positions over OSC (SpatGRIS `/spat/serv deg`, or
//      ADM-OSC), only what moved, and everything again every two seconds (a
//      renderer that restarts picks the scene back up);
//   4. for the headphone preview, every channel's direction (a speaker's, or an
//      object's) : the Sonify engine hears each through an HRTF panner.

import {
  SPACE_FIELDS,
  SPACE_FX,
  SPACE_MAX_CH,
  SPACE_PIECE0,
  SPACE_SOURCES,
  SPACE_SRC_ALL,
  SPACE_VOICES,
  activeLayout,
  azElToVec,
  buildVbap,
  distanceAirHz,
  distanceGain,
  distanceSpread,
  layoutChannels,
  parseSpaceModParam,
  pictureToDirection,
  placeField,
  sanitizeVoicePlaces,
  spaceGains,
  trajActive,
  trajEl,
  trajPoint,
  trajState,
  vecToAzEl,
  wrap180,
  type SpaceConfig,
  type SpaceField,
  type SpaceVoice,
  type SpeakerLayout,
  type Vbap,
  type VoicePlace
} from '@shared/spatial'
import type { SceneEntry } from '@shared/types'
import { SONIFY_PIN } from '../persist'
import { surfaceWeights } from '../surface'
import { spaceSceneGlide } from './spaceScene'
import { sonifyEngine } from './sonify'
import { liveModValues, registerSpaceModBase, sonifyModValues } from '../engine/modulation'
import { sendOscBatch } from '../oscMonitor'
import { soniBeats } from './soniClock'
import { useStore } from '../store'
import type { CollageSoundSet } from './collageVoice'

interface CompLike {
  collageSounds?: () => CollageSoundSet[]
  domeSpinDeg?: () => number
}

/** One placed source as the page draws it (and as the OSC carries it). */
export interface SpacePoint {
  az: number
  el: number
  width: number
  hspan: number
  vspan: number
  dist: number // 1 = on the speakers
  live: boolean // the voice is on (a piece group : it has pieces)
}

const NV = SPACE_VOICES.length
const FX_PLACE = { el: 30, width: 180, hspan: 0.5, vspan: 0.5 } // the reverb / delay : all around, overhead
const COLLAGE = SPACE_VOICES.indexOf('collage')
const ASSEMBLAGE = SPACE_VOICES.indexOf('assemblage')
const SYNTH = SPACE_VOICES.indexOf('synth')

// a place's modulation is the base's (the store) unless the overlay holds a value
registerSpaceModBase((param) => {
  const p = parseSpaceModParam(param)
  if (!p) return undefined
  return placeField(useStore.getState().space.voices[p.voice], p.field)
})

class SpaceEngine {
  private lastTick = 0
  private on = false
  private vbap: Vbap | null = null
  private vbapKey = ''
  private vbapFor = '' // the layout key the cached VBAP was looked up for
  private vbapSrc: unknown = null // … and the imported setup it came from
  private layout: SpeakerLayout | null = null
  private gains = new Float32Array(SPACE_SRC_ALL * 2 * SPACE_MAX_CH)
  private sentGains = new Float32Array(SPACE_SRC_ALL * 2 * SPACE_MAX_CH)
  private sentKey = ''
  // per source : its distance's level and air low-pass (Hz, 0 = none), as sent
  private lvl = new Float32Array(SPACE_SRC_ALL).fill(1)
  private air = new Float32Array(SPACE_SRC_ALL)
  private sentLvl = new Float32Array(SPACE_SRC_ALL).fill(1)
  private sentAir = new Float32Array(SPACE_SRC_ALL)
  private tmp = new Float64Array(256)
  // smoothed directions (unit vectors) and the spin phases, per voice and piece group
  private dir = new Float64Array(SPACE_SRC_ALL * 3)
  private hasDir = new Uint8Array(SPACE_SRC_ALL)
  private spin = new Float64Array(NV)
  // trajectories : cycles travelled so far, per voice (a count that only grows),
  // what was running (a new shape starts from its beginning) and the clock's beat
  private trajE = new Float64Array(NV)
  private trajSig: string[] = new Array(NV).fill('')
  private lastBeats: number | null = null
  // the Metasurface's blend of the scenes' places (null : the store's), and each
  // scene's places read once
  private surf: Record<SpaceVoice, VoicePlace> | null = null
  private sceneCache = new WeakMap<object, Record<SpaceVoice, VoicePlace>>()
  // a scene arriving : each voice's last place as heard (direction and distance),
  // eased to the new one until the scene's time is up
  private finAz = new Float64Array(NV)
  private finEl = new Float64Array(NV)
  private finDist = new Float64Array(NV)
  private hasFin = new Uint8Array(NV)
  // the last followed picture point of each voice (a voice with nothing new
  // stays where it was)
  private pt = new Float64Array(NV * 2).fill(0.5)
  // OSC : what was sent per object (az, el, hs, vs) and when everything was
  private oscSent = new Float64Array(64 * 5).fill(NaN)
  private oscTarget = ''
  private oscAll = 0
  /** The sources as placed now, for the page : the voices, the FX return, then
   *  the Collage piece groups in use. */
  points: SpacePoint[] = []
  /** How many Collage piece groups play as sources of their own now. */
  groups = 0
  /** Every Collage piece playing now, where it sounds from : (az, el, level) ×
   *  pieces (the page draws them as small dots around the Collage voice). */
  pieceDots = new Float32Array(0)
  pieceN = 0
  // the Collage walls seen this tick (read once, used twice)
  private sets: CollageSoundSet[] = []
  /** Why Space cannot play as set (shown on the page), or ''. */
  problem = ''
  /** Channels the current setup uses on the output. */
  channels = 0

  tick(comp: CompLike, nowMs: number): void {
    if (nowMs - this.lastTick < 33) return
    const dt = Math.min(0.2, this.lastTick ? (nowMs - this.lastTick) / 1000 : 0)
    this.lastTick = nowMs
    const st = useStore.getState()
    const cfg = st.space
    if (cfg.mode === 'stereo') {
      if (this.on) {
        sonifyEngine.setSpace({ t: 'space', on: false, nch: 0 })
        this.on = false
        this.sentKey = ''
      }
      this.problem = ''
      this.channels = 0
      this.groups = 0
      return
    }
    // how many piece groups : all asked for on speakers; as objects, what the
    // channels left after the voices allow
    const per = cfg.pairs ? 2 : 1
    this.groups = cfg.mode === 'objects'
      ? Math.max(0, Math.min(cfg.pieces, SPACE_MAX_CH - (cfg.firstChannel - 1) - SPACE_SOURCES * per))
      : cfg.pieces
    this.place(comp, cfg, st, dt)
    if (cfg.mode === 'speakers') this.speakers(cfg)
    else this.objects(cfg, nowMs)
  }

  /** A voice's place, with its modulation (a modulator, a Meta knob). The base
   *  is the store's, or the Metasurface's blend; while a scene arrives its
   *  width, spans, spin and distance ease from where they were (`ease` 0..1). */
  private placeOf(cfg: SpaceConfig, v: number, ease = 1): VoicePlace {
    const key = SPACE_VOICES[v]
    let base = this.surf?.[key] ?? cfg.voices[key]
    const fr = ease < 1 ? spaceSceneGlide.from?.[key] : undefined
    if (fr) {
      const e = ease * ease * (3 - 2 * ease)
      const mix = (a: number, b: number): number => a + (b - a) * e
      base = { ...base, width: mix(fr.width, base.width), hspan: mix(fr.hspan, base.hspan), vspan: mix(fr.vspan, base.vspan), spin: mix(fr.spin, base.spin), dist: mix(fr.dist, base.dist) }
    }
    let out: VoicePlace | null = null
    for (const f of SPACE_FIELDS) {
      let m = sonifyModValues.get(`space.${key}.${f}`)
      if (m === undefined || !Number.isFinite(m)) continue
      if (f === 'az') { m = wrap180(m); liveModValues.set(`soni:space.${key}.az`, m) } // two turns, shown as the angle
      out ??= { ...base }
      if (f === 'span') { out.hspan = m; out.vspan = m } else out[f as Exclude<SpaceField, 'span'>] = m
    }
    return out ?? base
  }

  // ── 1. where every voice is ──
  private place(comp: CompLike, cfg: SpaceConfig, st: ReturnType<typeof useStore.getState>, dt: number): void {
    const soni = st.sonify
    const dome = st.dome?.enabled ? st.dome : null
    const aspect = st.compW / Math.max(1, st.compH)
    const spinDeg = dome ? comp.domeSpinDeg?.() ?? 0 : 0
    const flat = { width: cfg.flatWidth, low: cfg.flatLow, high: cfg.flatHigh }
    const k = cfg.glide > 0 ? 1 - Math.exp(-dt / cfg.glide) : 1
    this.follow(comp, soni)
    const beatsNow = soniBeats()
    // (the shared clock can be counted afresh, Link coming on : never backwards, at most two bars at once)
    const dBeats = this.lastBeats == null || !Number.isFinite(beatsNow) ? 0 : Math.max(0, Math.min(8, beatsNow - this.lastBeats))
    this.lastBeats = Number.isFinite(beatsNow) ? beatsNow : this.lastBeats
    const mir = cfg.mirror ? -1 : 1
    this.surf = this.surfaceBlend(st, cfg)
    // a scene arriving : how far its time is (1 : arrived), and the share of
    // what is left to cover this tick (so the room lands on it as the time ends)
    const gl = spaceSceneGlide
    let ease = 1, kScene = 1
    if (gl.from && gl.ms > 0) {
      const el = performance.now() - gl.t0
      if (el >= gl.ms) gl.from = null
      else { ease = el / gl.ms; kScene = Math.min(1, (dt * 1000) / Math.max(1, gl.ms - el)) }
    }
    const pts: SpacePoint[] = []
    const places: VoicePlace[] = []
    // the venue's turn and mirror, a spin, then the glide on the sphere
    const settle = (s: number, az: number, el: number): { az: number; el: number } => {
      if (cfg.mirror) az = -az
      az = wrap180(az + cfg.rotate)
      const t = azElToVec(az, el)
      const o = s * 3
      if (!this.hasDir[s] || k >= 1) { this.dir[o] = t[0]; this.dir[o + 1] = t[1]; this.dir[o + 2] = t[2]; this.hasDir[s] = 1 }
      else for (let i = 0; i < 3; i++) this.dir[o + i] += (t[i] - this.dir[o + i]) * k // (a vector : never the long way round)
      return vecToAzEl(this.dir[o], this.dir[o + 1], this.dir[o + 2])
    }
    for (let v = 0; v < NV; v++) {
      const key = SPACE_VOICES[v]
      const pl = this.placeOf(cfg, v, ease)
      places.push(pl)
      this.spin[v] = (this.spin[v] + pl.spin * dt) % 360
      let az: number, el: number
      if (pl.follow) {
        const d = pictureToDirection(this.pt[v * 2], this.pt[v * 2 + 1], dome, aspect, spinDeg, flat)
        az = d.az + pl.az
        el = d.el
      } else {
        az = pl.az
        el = pl.el
      }
      const g = settle(v, az + this.spin[v], el)
      let dist = pl.dist
      // its trajectory, after the glide (the glide softens the place it starts
      // from, never the path) : the shape turns it from its direction at its
      // distance; a drawn path is a path over the dome, where it was drawn on
      // the Room map (turned and mirrored with the scene; its dampening draws it
      // in to the zenith); the elevation shape sets its height
      const tj = pl.traj
      if (trajActive(tj)) {
        const sig = tj.shape + ':' + tj.el
        if (this.trajSig[v] !== sig) { this.trajSig[v] = sig; this.trajE[v] = 0 }
        const lim = tj.cycles > 0 ? tj.cycles : Infinity
        if (this.trajE[v] < lim) this.trajE[v] = Math.min(lim, this.trajE[v] + (tj.beats ? dBeats : dt) / Math.max(0.05, tj.dur))
        const s = trajState(tj, this.trajE[v])
        const p = trajPoint(tj, s.u)
        if (p) {
          const a = (Math.atan2(p.x, p.y) * 180) / Math.PI + s.rot
          const h = Math.hypot(p.x, p.y) * s.damp
          if (p.abs) { g.az = wrap180(mir * a + cfg.rotate); g.el = Math.max(-15, Math.min(90, 90 * (1 - h))) }
          else { g.az = wrap180(g.az + mir * a); dist = Math.max(0, Math.min(4, pl.dist * h)) }
        }
        const te = trajEl(tj, s.u)
        if (te !== null) g.el = te
      } else this.trajSig[v] = ''
      // a scene arriving : the place as heard moves toward the new one, landing
      // as the scene's time ends (its trajectory included); else it is the place
      // (round the shorter way : across the room, a straight line through the
      // middle went nowhere, then flipped)
      if (!this.hasFin[v] || kScene >= 1) { this.finAz[v] = g.az; this.finEl[v] = g.el; this.finDist[v] = dist; this.hasFin[v] = 1 }
      else {
        this.finAz[v] = wrap180(this.finAz[v] + wrap180(g.az - this.finAz[v]) * kScene)
        this.finEl[v] += (g.el - this.finEl[v]) * kScene
        this.finDist[v] += (dist - this.finDist[v]) * kScene
        g.az = this.finAz[v]; g.el = this.finEl[v]; dist = this.finDist[v]
      }
      const vc = (soni as unknown as Record<string, { on?: boolean }>)[key]
      pts.push({ az: g.az, el: g.el, width: pl.width, hspan: pl.hspan, vspan: pl.vspan, dist, live: !!soni.on && !!vc?.on })
    }
    pts.push({ az: wrap180(cfg.rotate), el: FX_PLACE.el, width: FX_PLACE.width, hspan: FX_PLACE.hspan, vspan: FX_PLACE.vspan, dist: 1, live: !!soni.on })
    // the Collage piece groups : each where its pieces are in the picture (the
    // Collage voice's az offset, spin and span apply to them all)
    const gp = this.groups > 0 ? sonifyEngine.collageGroupPos() : null
    const cp = places[COLLAGE]
    // every piece playing, for the map (no glide : they sit where their pieces are)
    let n = 0
    if (soni.on && soni.collage?.on) {
      for (const set of this.sets) n += set.level > 0.001 ? set.pieces.length : 0
      if (this.pieceDots.length < n * 3) this.pieceDots = new Float32Array(Math.max(n, 32) * 3)
      let i = 0
      for (const set of this.sets) {
        if (set.level <= 0.001) continue
        for (const pc of set.pieces) {
          if (pc.keep <= 0.001) continue
          const d = pictureToDirection(pc.x, 1 - pc.y, dome, aspect, spinDeg, flat) // pieces are GL (y up)
          let az = d.az + cp.az + this.spin[COLLAGE]
          if (cfg.mirror) az = -az
          this.pieceDots[i * 3] = wrap180(az + cfg.rotate)
          this.pieceDots[i * 3 + 1] = d.el
          this.pieceDots[i * 3 + 2] = set.level * pc.keep
          i++
        }
      }
      n = i
    }
    this.pieceN = n
    for (let j = 0; j < this.groups; j++) {
      const s = SPACE_PIECE0 + j
      const w = gp ? gp[j * 3 + 2] : 0
      if (gp && (w > 0 || this.hasDir[s])) {
        const d = pictureToDirection(gp[j * 3], 1 - gp[j * 3 + 1], dome, aspect, spinDeg, flat) // pieces are GL (y up)
        const g = settle(s, d.az + cp.az + this.spin[COLLAGE], d.el)
        pts.push({ az: g.az, el: g.el, width: 0, hspan: cp.hspan, vspan: cp.vspan, dist: cp.dist, live: !!soni.on && !!soni.collage?.on && w > 0 })
      } else {
        pts.push({ az: 0, el: 90, width: 0, hspan: 0, vspan: 0, dist: 1, live: false })
      }
    }
    this.points = pts
  }

  /** The Metasurface's places : the scenes placed on it weighted as the
   *  picture's blend weighs them (a scene without places counts as the room as
   *  it is). Per voice, follow and trajectory from the nearest scene; the others
   *  blend across the scenes that follow (or not) as it does, azimuth round the
   *  circle. Null : not playing, fewer than two scenes, none with places, or
   *  Sonify persistent. */
  private surfaceBlend(st: ReturnType<typeof useStore.getState>, cfg: SpaceConfig): Record<SpaceVoice, VoicePlace> | null {
    if (!st.surface.active || st.pins.includes(SONIFY_PIN)) return null
    const placed = st.scenes.filter((s) => s.surface)
    if (placed.length < 2 || !placed.some((s) => s.space)) return null
    const w = surfaceWeights(placed, st.surface.x, st.surface.y)
    const lists = placed.map((s: SceneEntry) => {
      if (!s.space || typeof s.space !== 'object') return cfg.voices
      let c = this.sceneCache.get(s.space)
      if (!c) { c = sanitizeVoicePlaces(s.space); this.sceneCache.set(s.space, c) }
      return c
    })
    let ni = 0
    for (let i = 1; i < w.length; i++) if (w[i] > w[ni]) ni = i
    const out = {} as Record<SpaceVoice, VoicePlace>
    for (const key of SPACE_VOICES) {
      const near = lists[ni][key]
      let ws = 0, sx = 0, sy = 0, el = 0, width = 0, hs = 0, vs = 0, spin = 0, dist = 0
      for (let i = 0; i < lists.length; i++) {
        const p = lists[i][key], wi = w[i]
        if (!(wi > 0) || p.follow !== near.follow) continue
        const a = (p.az * Math.PI) / 180
        ws += wi; sx += Math.sin(a) * wi; sy += Math.cos(a) * wi
        el += p.el * wi; width += p.width * wi; hs += p.hspan * wi; vs += p.vspan * wi; spin += p.spin * wi; dist += p.dist * wi
      }
      if (!(ws > 0)) { out[key] = near; continue }
      out[key] = {
        ...near,
        az: Math.hypot(sx, sy) > 1e-6 ? wrap180((Math.atan2(sx, sy) * 180) / Math.PI) : near.az,
        el: el / ws, width: width / ws, hspan: hs / ws, vspan: vs / ws, spin: spin / ws, dist: dist / ws
      }
    }
    return out
  }

  /** The picture point each voice plays from now (Sonify's convention : x right,
   *  y DOWN, 0..1). Kept when there is nothing new (no onset this frame). */
  private follow(comp: CompLike, soni: ReturnType<typeof useStore.getState>['sonify']): void {
    const lp = sonifyEngine.liveProbes
    const scan = sonifyEngine.scan
    const now = performance.now()
    const scanAt = (pos: number, hz: number): number => {
      if (!scan) return pos
      const p = pos + hz * Math.max(0, (now - scan.recv) / 1000)
      return p - Math.floor(p)
    }
    const set = (v: number, x: number, y: number): void => {
      if (Number.isFinite(x) && Number.isFinite(y)) { this.pt[v * 2] = clamp01(x); this.pt[v * 2 + 1] = clamp01(y) }
    }
    // a scanning voice : where its read point is on its path
    const path = (v: number, p: number, pos: number): void => {
      if (p === 1) set(v, 0.5, pos) // a row : across the whole width
      else if (p === 2 || p === 3) { const a = pos * Math.PI * 2; set(v, 0.5 + 0.3 * Math.cos(a), 0.5 + 0.3 * Math.sin(a)) }
      else set(v, pos, 0.5) // a column : the whole height
    }
    const sp = soni.spectra
    path(0, sp.path ?? 0, scan ? scanAt(scan.sp, scan.spHz) : lp.spectraX ?? sp.x)
    set(1, lp.orbitX ?? soni.orbit.cx, lp.orbitY ?? soni.orbit.cy)
    this.centroid(2, sonifyEngine.flowDots, 3)
    this.centroid(3, sonifyEngine.eventDots, 3)
    set(4, (lp.rasterX ?? soni.raster.rx) + (lp.rasterW ?? soni.raster.rw) / 2, (lp.rasterY ?? soni.raster.ry) + (lp.rasterH ?? soni.raster.rh) / 2)
    if (scan) set(5, 0.5, scanAt(scan.tv, scan.tvHz))
    const fi = soni.filter
    path(6, fi.path ?? 0, scan ? scanAt(scan.fi, scan.fiHz) : lp.filterX ?? fi.x)
    set(7, 0.5, 0.5)
    // Collage : the pieces it plays, weighted by how much each wall shows
    try {
      const sets = comp.collageSounds?.() ?? []
      this.sets = sets
      let sx = 0, sy = 0, sw = 0
      for (const s of sets)
        for (const pc of s.pieces) {
          const w = s.level * pc.keep
          sx += pc.x * w; sy += (1 - pc.y) * w; sw += w // pieces are GL (y up)
        }
      if (sw > 1e-6) set(8, sx / sw, sy / sw)
    } catch { /* no wall */ }
    this.centroid(9, sonifyEngine.signalDots, 3)
    // Assemblage : where the clips it plays sit on the Assemble map (their note
    // and pan come from there too; the map's y runs down, like the picture's),
    // weighted by how much each edit shows
    {
      let sx = 0, sy = 0, sw = 0
      for (const s of sonifyEngine.assemblageSets)
        for (const pc of s.pieces) {
          const w = s.level * pc.keep
          sx += pc.x * w; sy += pc.y * w; sw += w
        }
      if (sw > 1e-6) set(ASSEMBLAGE, sx / sw, sy / sw)
    }
    // Synth : where its playing things are, the loud ones weighing most (one
    // source for the voice : its things pan themselves inside it)
    {
      const v = sonifyEngine.synthView()
      let sx = 0, sy = 0, sw = 0
      for (let i = 0; i < v.n; i++) {
        const o = i * 6
        if (!v.dots[o + 5]) continue
        const w = 0.05 + v.dots[o + 2]
        sx += v.dots[o] * w; sy += v.dots[o + 1] * w; sw += w
      }
      if (sw > 0) set(SYNTH, sx / sw, sy / sw)
    }
  }

  private centroid(v: number, dots: Float32Array, stride: number): void {
    let sx = 0, sy = 0, sw = 0
    for (let i = 0; i + 2 < dots.length; i += stride) {
      const w = Math.max(0, dots[i + 2]) + 1e-3
      sx += dots[i] * w; sy += dots[i + 1] * w; sw += w
    }
    if (sw > 0) { this.pt[v * 2] = clamp01(sx / sw); this.pt[v * 2 + 1] = clamp01(sy / sw) }
  }

  // ── 2a. speakers : VBAP onto the layout ──
  private speakers(cfg: SpaceConfig): void {
    // the layout is looked at again only when its key or its imported setup
    // changed (it was rebuilt and stringified 30 times a second)
    const src = cfg.layoutKey === 'file' ? cfg.layout ?? null : null
    if (!this.vbap || cfg.layoutKey !== this.vbapFor || src !== this.vbapSrc) {
      this.vbapFor = cfg.layoutKey
      this.vbapSrc = src
      const layout = activeLayout(cfg)
      const key = cfg.layoutKey + ':' + JSON.stringify(layout.speakers)
      if (key !== this.vbapKey) {
        this.vbap = buildVbap(layout)
        this.vbapKey = key
        this.layout = layout
      }
    }
    const layout = this.layout!
    const vb = this.vbap!
    const first = cfg.firstChannel - 1
    const need = first + layoutChannels(layout)
    const max = sonifyEngine.outputChannels()
    this.channels = need
    if (need > SPACE_MAX_CH) {
      this.problem = `This layout needs ${need} channels; one audio output carries at most ${SPACE_MAX_CH}. Send it to SpatGRIS as objects instead.`
      return this.off()
    }
    this.problem = !cfg.preview && need > max ? `The output has ${max} channels; this layout needs ${need} (the rest are dropped).` : ''
    const g = this.gains
    g.fill(0)
    const tmp = this.tmp
    const pan = (s: number, side: number, az: number, el: number, hs: number, vs: number): void => {
      spaceGains(vb, az, el, hs, vs, tmp)
      const base = (s * 2 + side) * SPACE_MAX_CH
      for (let i = 0; i < vb.speakers.length; i++) {
        const sp = vb.speakers[i]
        const ch = first + sp.id - 1
        if (ch < 0 || ch >= SPACE_MAX_CH || tmp[i] === 0) continue
        g[base + ch] += tmp[i] * Math.pow(10, sp.gainDb / 20)
      }
    }
    this.lvl.fill(1)
    this.air.fill(0)
    for (let s = 0; s < this.points.length; s++) {
      const p = this.points[s]
      // its distance : inside the speakers a wider patch (everywhere at the
      // center), outside quieter and duller (the worklet applies those two, to
      // the subwoofers' share as well)
      const ins = distanceSpread(p.dist)
      const hs = Math.max(p.hspan, ins), vs = Math.max(p.vspan, ins)
      this.lvl[s] = distanceGain(p.dist)
      this.air[s] = distanceAirHz(p.dist)
      if (s >= SPACE_PIECE0) { if (p.live) pan(s, 0, p.az, p.el, hs, vs); continue } // a piece group : mono
      for (let side = 0; side < 2; side++)
        pan(s, side, wrap180(p.az + (side ? 1 : -1) * p.width * 0.5 * (cfg.mirror ? -1 : 1)), p.el, hs, vs)
    }
    const subs = layout.speakers.filter((sp) => sp.sub).map((sp) => first + sp.id - 1).filter((c) => c >= 0 && c < SPACE_MAX_CH)
    this.send(cfg, Math.min(need, SPACE_MAX_CH), subs)
    if (cfg.preview) {
      // the virtual speakers : each channel at its speaker
      const dirs: Array<[number, number] | null> = new Array(Math.min(need, SPACE_MAX_CH)).fill(null)
      for (const sp of layout.speakers) { const ch = first + sp.id - 1; if (ch >= 0 && ch < dirs.length) dirs[ch] = [sp.az, sp.el] }
      sonifyEngine.setSpacePreviewDirs(dirs)
    }
  }

  // ── 2b. objects : each source on its own channel(s), positions over OSC ──
  private objects(cfg: SpaceConfig, nowMs: number): void {
    const first = cfg.firstChannel - 1
    const per = cfg.pairs ? 2 : 1
    const need = first + SPACE_SOURCES * per + this.groups
    const max = sonifyEngine.outputChannels()
    this.channels = need
    if (need > SPACE_MAX_CH) {
      this.problem = `${need} channels from channel ${cfg.firstChannel}; one audio output carries at most ${SPACE_MAX_CH}.`
      return this.off()
    }
    this.problem = !cfg.preview && need > max ? `The output has ${max} channels; the objects need ${need} (choose a multichannel output, such as a Dante Virtual Soundcard).` : ''
    const g = this.gains
    g.fill(0)
    // (the renderer plays the distance : it is sent as the radius)
    this.lvl.fill(1)
    this.air.fill(0)
    for (let s = 0; s < SPACE_SOURCES; s++) {
      const bL = (s * 2) * SPACE_MAX_CH, bR = (s * 2 + 1) * SPACE_MAX_CH
      if (cfg.pairs) {
        g[bL + first + s * 2] = 1
        g[bR + first + s * 2 + 1] = 1
      } else {
        g[bL + first + s] = Math.SQRT1_2
        g[bR + first + s] = Math.SQRT1_2
      }
    }
    const p0 = first + SPACE_SOURCES * per
    for (let j = 0; j < this.groups; j++) g[((SPACE_PIECE0 + j) * 2) * SPACE_MAX_CH + p0 + j] = 1
    this.send(cfg, need, [])
    const objs = this.objectList(cfg)
    this.sendOsc(cfg, nowMs, objs)
    if (cfg.preview) {
      const dirs: Array<[number, number] | null> = new Array(need).fill(null)
      objs.forEach((o, i) => { if (first + i < need) dirs[first + i] = [o.az, Math.max(-15, o.el)] })
      sonifyEngine.setSpacePreviewDirs(dirs)
    }
  }

  /** Every object channel in order (from the first channel) : its source number
   *  (SpatGRIS) or object number (ADM), direction, spans and name. */
  objectList(cfg: SpaceConfig): Array<{ id: number; az: number; el: number; hspan: number; vspan: number; dist: number; label: string }> {
    const out: Array<{ id: number; az: number; el: number; hspan: number; vspan: number; dist: number; label: string }> = []
    let id = cfg.firstSource
    for (let s = 0; s < SPACE_SOURCES; s++) {
      const p = this.points[s]
      if (!p) continue
      const name = s === SPACE_FX ? 'FX' : SPACE_VOICES[s]
      if (cfg.pairs) {
        const h = p.width * 0.5 * (cfg.mirror ? -1 : 1)
        out.push({ id: id++, az: wrap180(p.az - h), el: p.el, hspan: p.hspan, vspan: p.vspan, dist: p.dist, label: name + ' L' })
        out.push({ id: id++, az: wrap180(p.az + h), el: p.el, hspan: p.hspan, vspan: p.vspan, dist: p.dist, label: name + ' R' })
      } else {
        out.push({ id: id++, az: p.az, el: p.el, hspan: Math.min(1, p.hspan + p.width / 360), vspan: p.vspan, dist: p.dist, label: name })
      }
    }
    for (let j = 0; j < this.groups; j++) {
      const p = this.points[SPACE_PIECE0 + j]
      if (!p) continue
      out.push({ id: id++, az: p.az, el: p.el, hspan: p.hspan, vspan: p.vspan, dist: p.dist, label: `collage piece ${j + 1}` })
    }
    return out
  }

  private sendOsc(cfg: SpaceConfig, nowMs: number, objs: ReturnType<SpaceEngine['objectList']>): void {
    if (!cfg.host) return
    // a new renderer (host, port, protocol, numbering) hears every object at once,
    // not only the ones that move until the next full refresh
    const target = `${cfg.host}:${cfg.port}:${cfg.protocol}:${cfg.firstSource}`
    if (target !== this.oscTarget) { this.oscTarget = target; this.oscSent.fill(NaN); this.oscAll = 0 }
    const all = nowMs - this.oscAll > 2000
    if (all) this.oscAll = nowMs
    const msgs: Array<{ address: string; args: Array<{ type: string; value: number | string }> }> = []
    objs.forEach((o, i) => {
      if (i >= 64) return
      const k = i * 5
      const moved =
        !(Math.abs(wrap180(o.az - this.oscSent[k])) < 0.2) || !(Math.abs(o.el - this.oscSent[k + 1]) < 0.2) ||
        !(Math.abs(o.hspan - this.oscSent[k + 2]) < 0.002) || !(Math.abs(o.vspan - this.oscSent[k + 3]) < 0.002) ||
        !(Math.abs(o.dist - this.oscSent[k + 4]) < 0.005)
      if (!all && !moved) return
      this.oscSent[k] = o.az; this.oscSent[k + 1] = o.el; this.oscSent[k + 2] = o.hspan; this.oscSent[k + 3] = o.vspan; this.oscSent[k + 4] = o.dist
      if (cfg.protocol === 'spatgris') {
        // /spat/serv deg <source> <azimuth, clockwise> <elevation> <radius> <h-span> <v-span>
        // (radius : the distance, 1 = the speakers; up to 2, past what a cube room shows)
        msgs.push({ address: '/spat/serv', args: [
          { type: 's', value: 'deg' }, { type: 'i', value: o.id },
          { type: 'f', value: o.az }, { type: 'f', value: Math.max(0, o.el) }, { type: 'f', value: Math.min(2, Math.max(0, o.dist)) },
          { type: 'f', value: o.hspan }, { type: 'f', value: o.vspan }
        ] })
      } else {
        // ADM-OSC : azimuth counter-clockwise (positive to the LEFT), elevation, distance 0..1 (1 = the speakers)
        msgs.push({ address: `/adm/obj/${o.id}/aed`, args: [{ type: 'f', value: wrap180(-o.az) }, { type: 'f', value: o.el }, { type: 'f', value: Math.min(1, Math.max(0, o.dist)) }] })
        msgs.push({ address: `/adm/obj/${o.id}/w`, args: [{ type: 'f', value: Math.min(1, Math.max(o.hspan, o.vspan)) }] })
      }
    })
    if (msgs.length) sendOscBatch(cfg.host, cfg.port, msgs)
  }

  /** Ship the matrix when it changed (or the setup did). */
  private send(cfg: SpaceConfig, nch: number, subs: number[]): void {
    const key = `${cfg.mode}:${nch}:${subs.join(',')}:${cfg.subLevel}:${cfg.subXover}:${cfg.preview}:${this.groups}`
    let changed = key !== this.sentKey
    if (!changed) {
      const a = this.gains, b = this.sentGains
      for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-3) { changed = true; break }
    }
    if (!changed)
      for (let i = 0; i < SPACE_SRC_ALL; i++)
        if (Math.abs(this.lvl[i] - this.sentLvl[i]) > 1e-3 || Math.abs(this.air[i] - this.sentAir[i]) > 20) { changed = true; break }
    if (!changed) return
    this.sentKey = key
    this.sentGains.set(this.gains)
    this.sentLvl.set(this.lvl)
    this.sentAir.set(this.air)
    sonifyEngine.setSpace({
      t: 'space', on: true, nch, preview: cfg.preview, pieces: this.groups,
      gains: new Float32Array(this.gains), subs, subGain: cfg.subLevel, xover: cfg.subXover,
      lvl: new Float32Array(this.lvl), air: new Float32Array(this.air)
    })
    this.on = true
  }

  private off(): void {
    if (this.on) sonifyEngine.setSpace({ t: 'space', on: false, nch: 0 })
    this.on = false
    this.sentKey = ''
  }

  /** A place seen in the room (after the turn, the mirror and the voice's spin)
   *  back to the azimuth the voice stores : the Room map drags with it. */
  storedAz(v: number, roomAz: number): number {
    const cfg = useStore.getState().space
    let a = wrap180(roomAz - cfg.rotate)
    if (cfg.mirror) a = -a
    return wrap180(a - (this.spin[v] ?? 0))
  }

  /** A voice's trajectory from its beginning again. */
  restartTrajectory(v: number): void {
    if (v >= 0 && v < NV) this.trajE[v] = 0
  }

  /** How far a voice's trajectory is : its phase in the cycle and whether it is
   *  over (null : none running). */
  trajectoryAt(v: number): { u: number; done: boolean } | null {
    const tj = useStore.getState().space.voices[SPACE_VOICES[v]]?.traj
    if (!trajActive(tj) || !this.trajSig[v]) return null
    const s = trajState(tj, this.trajE[v])
    return { u: s.u, done: s.done }
  }

  /** A voice set down by hand : it jumps there (no glide). */
  snap(v: number): void {
    this.hasDir[v] = 0
  }

  /** The layout the speakers mode is using now (for the page's map). */
  currentLayout(): SpeakerLayout | null {
    return this.layout
  }
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

export const spaceEngine = new SpaceEngine()
