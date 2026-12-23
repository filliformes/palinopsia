// Inspector view for an Assemble source : the video transport's sibling.
//
// Same shape as VideoTransport (play/pause · loop · a scrubbable timeline · a
// speed slider · mod targets), but the timeline shows the CUTS: each block is
// one clip, so the edit's rhythm is legible and you can see where you are in it.
// The playhead is painted straight from the engine's map in a rAF loop, never
// through React : same discipline as the video transport.

import { useEffect, useRef, useState } from 'react'
import type { SourceSlot } from '@shared/types'
import { cutFromT, edlDuration, fmtCut, tFromCut } from '../assemble/match'
import { CUT_BEATS, fmtBeats, type AssembleParams, type FollowKind } from '@shared/assemble'
import { videoKey, videoPlayheads } from '../engine/videoState'
import { modTargetKey, placedAssemblage, useStore } from '../store'
import { AssignRow } from './AutoControls'
import { assemblageOfSlot, cutForSlot, rerollSlot, nudgeCut, setCutLocks } from '../assemble/place'
import { requestCut } from '../assemble/liveMatch'
import { showToast } from './Toast'
import { DiceButton } from './DiceButton'
import { ASSEMBLE_EDIT_VARY } from '../fireKeys'


const SMIN = 1 / 16
const SMAX = 16
const tFromSpeed = (s: number): number => Math.log(s / SMIN) / Math.log(SMAX / SMIN)
const speedFromT = (t: number): number => SMIN * Math.pow(SMAX / SMIN, t)
const fmtT = (s: number): string => {
  if (!Number.isFinite(s) || s < 0) s = 0
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${String(sec).padStart(2, '0')}`
}

export function AssembleTransport({
  layer,
  slot,
  state
}: {
  layer: number
  slot: 'A' | 'B'
  state: SourceSlot
}): JSX.Element {
  const setSourceVideoPlayback = useStore((s) => s.setVideoPlayback)
  const clips = state.edl ?? []
  const total = edlDuration(clips)
  const playing = state.videoPlaying ?? true
  const loop = state.videoLoop ?? true
  const speed = state.videoSpeed ?? 1

  const playRef = useRef<HTMLDivElement | null>(null)
  const timeRef = useRef<HTMLSpanElement | null>(null)
  const clipRef = useRef<HTMLSpanElement | null>(null)

  // Live playhead : read the engine's map every frame and poke the DOM.
  // `clips` is derived (`state.edl ?? []`), so it must NOT be a dependency :
  // a fresh [] each render would tear down and rebuild this loop every render.
  // VideoTransport's pattern: key on the slot, read everything else live.
  const clipsRef = useRef(clips)
  clipsRef.current = clips
  useEffect(() => {
    let raf = 0
    const key = videoKey(layer, slot)
    const tick = (): void => {
      const ph = videoPlayheads.get(key)
      if (ph && ph.duration > 0) {
        const f = Math.max(0, Math.min(1, ph.time / ph.duration))
        if (playRef.current) playRef.current.style.left = `${f * 100}%`
        if (timeRef.current) timeRef.current.textContent = fmtT(ph.time)
        if (clipRef.current) {
          // Which block are we inside? Cheap linear walk : a few dozen clips.
          const cs = clipsRef.current
          let acc = 0
          let idx = 0
          for (let i = 0; i < cs.length; i++) {
            if (acc + cs[i].durSec > ph.time) {
              idx = i
              break
            }
            acc += cs[i].durSec
            idx = i
          }
          clipRef.current.textContent = cs.length ? `${idx + 1}/${cs.length}` : '-'
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [layer, slot])

  const set = (patch: Partial<SourceSlot>): void => setSourceVideoPlayback(layer, slot, patch)

  // Which edit plays, and new / vary, without leaving the Inspector.
  const bank = useStore((s) => s.assemblages)
  const corpus = useStore((s) => s.assembleCorpus)
  const setSourceAssemble = useStore((s) => s.setSourceAssemble)
  const own = bank.find((a) => a.id === state.mediaId)
  // Its recipe is known when it is saved or was cut this run.
  const recipeKnown = !!(state.asmRecipe ?? own ?? placedAssemblage(state.mediaId))
  const fmtD = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  const noCorpus = 'The corpus is not loaded : open the assemble tab (it reads its folder; the last one is read from the cache shortly after launch)'
  const noVideo = 'No usable video in the loaded folder : pick another one in the assemble tab'
  const usable = !!corpus && corpus.units.length > 0
  const cut = (vary: boolean): void => {
    const r = cutForSlot(layer, slot, vary)
    if (r.msg) showToast(r.msg, r.ok ? 'ok' : 'warn', 5000)
  }
  // Nudge a cut's in-point : Alt + wheel over it (a native listener, so the
  // panel does not scroll while the wheel is the cut's).
  const stripRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = stripRef.current
    if (!el) return
    const onWheel = (e: WheelEvent): void => {
      if (!e.altKey) return
      const hit = (e.target as HTMLElement | null)?.closest?.('[data-cut]') as HTMLElement | null
      if (!hit) return
      e.preventDefault()
      const i = Number(hit.dataset.cut)
      const d = (e.deltaY || e.deltaX) < 0 ? 1 : -1
      const at = nudgeCut(layer, slot, i, d * (e.shiftKey ? 1 : 0.1))
      if (at != null) showToast(`cut ${i + 1} in at ${at.toFixed(2)} s (locked)`, 'ok', 1500)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [layer, slot])
  // Touch-up : lock the cuts that work, re-roll the rest (or swap one).
  const locked = clips.filter((c) => c.locked).length
  const reroll = (only?: number): void => {
    const r = rerollSlot(layer, slot, only)
    if (r.msg) showToast(r.msg, r.ok ? 'ok' : 'warn', 5000)
  }

  return (
    // the film transport's frame (a rule above, its inner margin) : it ran from
    // edge to edge of the Inspector, the labels and the timeline on its border
    <div className="flex min-w-0 flex-col gap-1.5 border-t border-border px-2 py-2">
      {/* The edit : the bank's, or this slot's own (a new or a varied cut). */}
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="w-10 shrink-0 font-mono text-[9px] uppercase text-muted">edit</span>
        <select
          className="input select-compact min-w-0 flex-1 text-[11px]"
          value={own ? own.id : '__slot__'}
          onChange={(e) => {
            const a = bank.find((x) => x.id === e.target.value)
            if (a) setSourceAssemble(layer, slot, a)
          }}
          title="Which saved edit this slot plays (the assemble tab's bank)"
        >
          {!own && <option value="__slot__">{state.mediaName || 'this slot\u2019s edit'} (not saved)</option>}
          {bank.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name || 'untitled'} · {fmtD(edlDuration(a.clips))}
            </option>
          ))}
        </select>
        <button
          onClick={() => cut(false)}
          disabled={!usable}
          className="shrink-0 rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted transition-colors hover:text-accent disabled:opacity-40"
          title={!corpus ? noCorpus : !usable ? noVideo : 'Cut a new edit from the corpus with this slot\u2019s recipe (below)'}
        >
          new
        </button>
        {/* (right-click : Vary timed to Morph, the new edit crossing over) */}
        <DiceButton
          diceKey={ASSEMBLE_EDIT_VARY}
          word="Vary"
          onRoll={() => cut(true)}
          disabled={!usable}
          className="shrink-0 rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted transition-colors hover:text-accent disabled:opacity-40"
          title={
            !corpus
              ? noCorpus
              : !usable
                ? noVideo
                : recipeKnown
                  ? 'This edit\u2019s own recipe, new dice : a sibling of this edit'
                  : 'New dice on the assemble tab\u2019s recipe (this edit\u2019s own recipe is not known after a restart)'
          }
        >
          vary
        </DiceButton>
      </div>
      {/* Transport row. */}
      <div className="flex min-w-0 items-center gap-1.5">
        <button
          onClick={() => set({ videoPlaying: !playing })}
          className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] transition-colors ${
            playing ? 'border-accent bg-accent/15 text-accent' : 'border-border text-muted hover:text-text'
          }`}
          title={playing ? 'Pause the assemblage' : 'Play the assemblage'}
        >
          {playing ? '❚❚' : '▶'}
        </button>
        <button
          onClick={() => set({ videoLoop: !loop })}
          className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] transition-colors ${
            loop ? 'border-accent bg-accent/15 text-accent' : 'border-border text-muted hover:text-text'
          }`}
          title="Loop back to the first clip at the end"
        >
          ↻
        </button>
        <button
          onClick={() => requestCut(layer, slot)}
          className="shrink-0 rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted transition-colors hover:text-accent"
          title="Cut to the next clip now"
        >
          cut ▸
        </button>
        <button
          onClick={() => set({ asmTriggerOnly: !state.asmTriggerOnly })}
          className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] transition-colors ${
            state.asmTriggerOnly ? 'border-accent bg-accent/15 text-accent' : 'border-border text-muted hover:text-text'
          }`}
          title="Cut on triggers only : each clip plays on past its length until a trigger comes (cut ▸, OSC …/next, or a modulator on next : an audio hit, a MIDI note, a Body gesture)"
        >
          on trigger
        </button>
        <span ref={timeRef} className="shrink-0 font-mono text-[9px] text-muted">
          0:00
        </span>
        <span className="shrink-0 font-mono text-[9px] text-muted">/ {fmtT(total)}</span>
        <div className="flex-1" />
        <span className="shrink-0 font-mono text-[9px] text-muted" title="Clip position in the edit">
          clip <span ref={clipRef} className="text-accent">-</span>
        </span>
      </div>

      {/* The edit, block by block, with the playhead riding over it. */}
      <div ref={stripRef} className="relative h-6 w-full overflow-hidden rounded border border-border bg-panel">
        <div className="flex h-full w-full">
          {clips.slice(0, 240).map((c, i) => {
            const h = c.speed <= 1 ? 200 - (1 - c.speed) * 40 : 40 - Math.min(1, (c.speed - 1) / 7) * 40
            return (
              <div
                key={i}
                data-cut={i}
                onClick={(e) => (e.altKey ? reroll(i) : setCutLocks(layer, slot, i))}
                onContextMenu={(e) => {
                  e.preventDefault()
                  reroll(i)
                }}
                className="cursor-pointer"
                style={{
                  width: `${(c.durSec / (total || 1)) * 100}%`,
                  background: `hsl(${h} 55% ${34 + (i % 2) * 9}%)`,
                  // a locked cut : an inner frame, so it reads at any width
                  boxShadow: c.locked ? 'inset 0 0 0 2px rgba(255,255,255,0.85)' : undefined
                }}
                title={`${i + 1}. ${c.fileName} @${c.inSec.toFixed(1)}s · ${c.durSec.toFixed(2)}s on screen · ${c.speed.toFixed(2)}×${c.locked ? ' · LOCKED' : ''}\nClick : lock / unlock this cut · right-click (or Alt-click) : swap it for another shot of the same length\nAlt + wheel : nudge its in-point (0.1 s; with Shift 1 s), which locks it`}
              />
            )
          })}
        </div>
        <div
          ref={playRef}
          className="pointer-events-none absolute top-0 h-full w-px bg-white"
          style={{ left: '0%' }}
        />
      </div>

      {/* Touch-up : re-roll what is not locked. */}
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="w-10 shrink-0 font-mono text-[9px] uppercase text-muted">touch</span>
        <button
          onClick={() => reroll()}
          disabled={!usable || !clips.length || locked === clips.length}
          className="shrink-0 rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted transition-colors hover:text-accent disabled:opacity-40"
          title={!corpus ? noCorpus : !usable ? noVideo : 'Cut again every cut that is not locked : the locked ones stay where they are, the edit keeps its length'}
        >
          re-roll unlocked
        </button>
        <button
          onClick={() => setCutLocks(layer, slot, 'none')}
          disabled={!locked}
          className="shrink-0 rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted transition-colors hover:text-accent disabled:opacity-40"
          title="Unlock every cut"
        >
          unlock all
        </button>
        <span className="min-w-0 truncate font-mono text-[9px] text-muted">
          {locked ? `${locked} locked` : 'click a cut to lock it'}
        </span>
      </div>

      {/* Speed over the WHOLE edit (on top of each clip's own rate). */}
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="w-10 shrink-0 font-mono text-[9px] uppercase text-muted">speed</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.005}
          value={tFromSpeed(Math.max(SMIN, Math.min(SMAX, speed)))}
          onChange={(e) => set({ videoSpeed: speedFromT(Number(e.target.value)) })}
          onDoubleClick={() => set({ videoSpeed: 1 })}
          className="min-w-0 flex-1 accent-accent"
          title={`${speed.toFixed(2)}× over the whole assemblage : multiplies each clip's own rate. Double-click to reset.`}
        />
        <span className="w-10 shrink-0 text-right font-mono text-[9px] text-muted">{speed.toFixed(2)}×</span>
      </div>

      <div className="font-mono text-[9px] text-muted">
        {clips.length} clips ·{' '}
        {new Set(clips.map((c) => c.fileName)).size} source file
        {new Set(clips.map((c) => c.fileName)).size === 1 ? '' : 's'} · the recipe, the corpus and
        saving are in the <span className="text-accent">assemble</span> tab
      </div>

      <AssembleRecipeRow layer={layer} slot={slot} state={state} />

      <AssembleModRow layer={layer} slot={slot} />
    </div>
  )
}

/** `position` scrubs the whole edit, `speed` scales it : the same two names the
 *  video slot exposes, so the modulation surface is consistent. */
function AssembleModRow({ layer, slot }: { layer: number; slot: 'A' | 'B' }): JSX.Element {
  const matrix = useStore((s) => s.composition.modMatrix)
  const [open, setOpen] = useState<string | null>(null)
  const inputs = ['position', 'speed', 'contrast', 'variety', 'cut', 'next', 'freeze', 'padX', 'padY'] as const
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        <span className="font-mono text-[9px] uppercase text-muted">mod</span>
        {inputs.map((name) => {
          const target = { kind: 'source' as const, layer, slot, input: name }
          const bound = matrix.filter((a) => modTargetKey(a.target) === modTargetKey(target))
          return (
            <button
              key={name}
              onClick={() => setOpen(open === name ? null : name)}
              className={`rounded px-1.5 py-0.5 font-mono text-[9px] transition-colors ${
                bound.length
                  ? 'bg-accent2/20 text-accent2 ring-1 ring-accent2'
                  : 'bg-panel3/60 text-muted hover:text-text'
              }`}
              title={
                name === 'position'
                  ? 'Modulate the playhead over the whole assemblage (scrub the edit)'
                  : name === 'speed'
                    ? 'Modulate the overall playback rate'
                    : name === 'next'
                      ? 'A trigger : each rise through the middle cuts to the next clip now (an audio hit, a MIDI note, a Body gesture, a step of a sequence…)'
                      : name === 'freeze'
                        ? 'Hold the picture on its frame while the modulator is above the middle (the edit\u2019s clock runs on)'
                      : name === 'padX' || name === 'padY'
                        ? `Move the map cursor (${name === 'padX' ? 'across' : 'up and down'}) : a live edit following the pad cuts toward the shots under it`
                        : `Modulate the recipe's ${name} : read at each cut while the slot follows the live output (around the slot's own value)`
              }
            >
              {name}
            </button>
          )
        })}
      </div>
      {open && (
        <AssignRow
          target={{ kind: 'source', layer, slot, input: open }}
          bound={matrix.filter(
            (a) => modTargetKey(a.target) === modTargetKey({ kind: 'source', layer, slot, input: open })
          )}
        />
      )}
    </div>
  )
}

/**
 * The slot's own recipe : how it follows the live output, and what new / vary
 * cut with. Only the dials a player reaches for live are here; the full recipe
 * (weights, time curves, the map's trajectory) is the assemble tab's, and the
 * tab's Generate gives the slot its recipe.
 */
function AssembleRecipeRow({ layer, slot, state }: { layer: number; slot: 'A' | 'B'; state: SourceSlot }): JSX.Element {
  const setRecipe = useStore((s) => s.setSlotAssembleRecipe)
  const tab = useStore((s) => s.assembleParams)
  const r = state.asmRecipe ?? assemblageOfSlot(state)?.params ?? tab
  const live = r.mode === 'live'
  const layerNames = useStore((s) => s.composition.layers.map((_, i) => `L${i + 1}`).join('|')).split('|')
  const row = (label: string, value: number, onChange: (v: number) => void, show: string, title: string): JSX.Element => (
    <div className="flex min-w-0 items-center gap-1.5" title={title}>
      <span className="w-14 shrink-0 font-mono text-[9px] uppercase text-muted">{label}</span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.005}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 flex-1 accent-accent"
      />
      <span className="w-12 shrink-0 text-right font-mono text-[9px] text-muted">{show}</span>
    </div>
  )
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded border border-border bg-panel2/40 p-1.5">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="w-14 shrink-0 font-mono text-[9px] uppercase text-muted">recipe</span>
        <select
          className="input select-compact min-w-0 flex-1 text-[11px]"
          value={r.mode}
          onChange={(e) => setRecipe(layer, slot, { mode: e.target.value as AssembleParams['mode'] })}
          title="This slot's own matching mode. follow the live output : the slot picks each next clip from what the picture shows, now. The others take effect at the next new / vary"
        >
          <option value="walk">free walk</option>
          <option value="trajectory">trajectory</option>
          <option value="live">follow the live output</option>
        </select>
      </div>
      {live && (
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="w-14 shrink-0 font-mono text-[9px] uppercase text-muted">follows</span>
          <select
            className="input select-compact min-w-0 flex-1 text-[10px]"
            value={r.follow ?? 'output'}
            onChange={(e) => setRecipe(layer, slot, { follow: e.target.value as FollowKind })}
            title="What it follows : the composited output (it sees itself too), one layer's own picture, the sound coming in (matched against the films' own sound), or a cursor on the map played like a pad"
          >
            <option value="output">the output</option>
            <option value="layer">a layer</option>
            <option value="sound">the sound</option>
            <option value="pad">the map, as a pad</option>
          </select>
          {r.follow === 'layer' && (
            <select
              className="input select-compact w-14 shrink-0 text-[10px]"
              value={r.followLayer ?? 0}
              onChange={(e) => setRecipe(layer, slot, { followLayer: Number(e.target.value) })}
              title="The layer whose picture it follows (its own, after its effects)"
            >
              {layerNames.map((n, i) => (
                <option key={i} value={i} disabled={i === layer}>
                  {n}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {live && r.follow === 'pad' && <AssemblePad layer={layer} slot={slot} state={state} />}
      {row(
        'contrast',
        r.contrast,
        (v) => setRecipe(layer, slot, { contrast: v }),
        r.contrast < 0.12 ? 'morph' : r.contrast > 0.85 ? 'whiplash' : `${Math.round(r.contrast * 100)}%`,
        '0 = each cut lands on the nearest neighbor (clips melt into each other) · 1 = the farthest (every cut is a slap)'
      )}
      {row(
        'variety',
        r.variety,
        (v) => setRecipe(layer, slot, { variety: v }),
        `${Math.round(r.variety * 100)}%`,
        '0 always takes the single best match; higher samples loosely among the good ones'
      )}
      {row(
        'cut',
        tFromCut(r.baseCut),
        (v) => setRecipe(layer, slot, { baseCut: cutFromT(v) }),
        fmtCut(r.baseCut),
        'Base cut length : left = each shot keeps its own length, right = faster cutting (3 s down to 80 ms)'
      )}
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="w-14 shrink-0 font-mono text-[9px] uppercase text-muted">in beats</span>
        <select
          className="input select-compact min-w-0 flex-1 text-[10px]"
          value={r.cutBeats ?? 0}
          onChange={(e) => setRecipe(layer, slot, { cutBeats: Number(e.target.value) })}
          title="Cut in beats of the tempo instead of seconds : every cut a whole number of beats, played on the shared beat clock (Ableton Link's while it is on). Off : the cut dial above, in seconds"
        >
          <option value={0}>off (seconds)</option>
          {CUT_BEATS.map((b) => (
            <option key={b} value={b}>
              {fmtBeats(b)}
            </option>
          ))}
        </select>
      </div>
      <div className="font-mono text-[9px] text-muted">
        {live
          ? 'follows the picture : these change the next cut'
          : 'used by new / vary; set the mode to follow the live output to play them'}
      </div>
    </div>
  )
}

/** The map cursor, as a small pad : drag it and a live edit following the pad
 *  cuts toward the shots under it (the assemble tab's map moves it too). */
function AssemblePad({ layer, slot, state }: { layer: number; slot: 'A' | 'B'; state: SourceSlot }): JSX.Element {
  const set = useStore((s) => s.setVideoPlayback)
  const map = useStore((s) => s.assembleMap)
  const ref = useRef<HTMLDivElement | null>(null)
  const [x, y] = state.asmPad ?? [0.5, 0.5]
  const move = (e: React.PointerEvent): void => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    const px = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
    const py = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))
    set(layer, slot, { asmPad: [px, py] })
  }
  return (
    <div
      ref={ref}
      className="relative h-16 w-full cursor-crosshair overflow-hidden rounded border border-border bg-panel"
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => {
        ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={(e) => {
        if (e.buttons & 1) move(e)
      }}
      title="The map as a pad : each cut goes toward the shots under the cursor (the assemble tab's map is the same pad, bigger)"
    >
      {map.slice(0, 2000).map((p, i) => (
        <span
          key={i}
          className="pointer-events-none absolute h-px w-px bg-muted/70"
          style={{ left: `${p[0] * 100}%`, top: `${p[1] * 100}%` }}
        />
      ))}
      <span
        className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent bg-accent/30"
        style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
      />
    </div>
  )
}
