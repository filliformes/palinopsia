// Sonify (key S) : the image-to-sound page. Full-page takeover like Output :
// the live composite mirrored large with the sound PROBES drawn on it (the
// Spectra scan line, the Orbit ellipse, the Flow motion dots), because the
// probe is the instrument. Three voice strips (Spectra · Orbit · Flow) +
// master with an always-on limiter, a global note quantizer (root + scale,
// per-voice snap), two image taps (master or any layer), and an output-device
// picker. The sound engine lives in audio/sonify.ts (AudioWorklet).

import { createContext, Fragment, isValidElement, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from 'react'
import { keepSonifyPins, SONIFY_PIN, soniWords } from '../persist'
import { PinZone } from './Pin'
import { sonifyPinItems } from './sonifyPin'
import { ContextMenu } from './ContextMenu'
import { Blink } from './Blink'
import type { SonifyModParam } from '@shared/types'
import { registerLiveOverlay } from './liveOverlay'
import { ownerWindow } from './ownerWindow'
import { collageFilmed, randomFx, randomSonify, randomizeVoice, suggestSonify, type SoniVoiceKey } from '../audio/autoSonify'
import { defaultSoniConfig, ringFreqs, SCALE_LABEL, SCALE_ORDER, SCALE_SHORT, sonifyEngine, type SoniConfig } from '../audio/sonify'
import { deleteSoniPreset, listSoniPresets, loadSoniPreset, saveSoniPreset } from '../audio/soniPresets'
import { modTargetKey, useStore } from '../store'
import { MidiLearnOverlay } from './MidiLearnOverlay'
import { DiceButton } from './DiceButton'
import { SonifyKeySequencer } from './SonifyKeySequencer'
import { AudioOutputSelect } from './AudioOutputSelect'
import { SpaceOutLine } from './SpaceOutLine'
import { SpacePanel } from './SpacePanel'
import { SPACE_FIELD_RANGE, SPACE_VOICE_LABEL, parseSpaceModParam } from '@shared/spatial'

/** A Space parameter's name in the assign panel ("Orbit azimuth in the room"). */
function spaceLabel(param: string): string {
  const p = parseSpaceModParam(param)
  return p ? `${SPACE_VOICE_LABEL[p.voice]} ${SPACE_FIELD_RANGE[p.field].label} in the room` : param
}
import { InFamily, Shell, Row, RangeRow, Stepper, IconBtn, Divider, Seg, CardGrip, useCardSpace, spaceGap, SUB_GAP, chip, pill, GrMeter, parseHz, parseDb, sonifyCovered, LiveNum } from './sonifyUi'
import { SONI_RATES, RATE_LABEL } from '../audio/soniClock'
import { AssignRow, useBound } from './AutoControls'
import { SynthCard } from './SonifySynth'
import { SignalPictureRead, SignalPictureRows, SignalPlaySwitch } from './SonifySignal'
import { SIGNAL_PARAM_LABEL } from '../audio/signalPlay'
import { SectionHead } from './FinishingSections'
import { SONI_GROUPS, SONI_TAIL, SONI_VOICE_ORDER, soniVoiceColor } from './soniGroups'
import { SYNTH_PARAM_LABEL, SYNTH_SLOT_COLORS } from '../audio/synthPlay'

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
/** A MIDI note's name (C4 = 60). */
const fmtNoteName = (n: number): string => `${NOTE_NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`
// Voice order matches the worklet's render/filter order (mixFilter indices).
// BY INDEX. A voice's index is what a session saves : its mixer channel, its DJ
// filter, its sequencer mask, its MIDI on/off binding (`sonify:voice:i`). So a
// new voice is APPENDED, and VOICE_ORDER below is where the page SHOWS it.
const VOICE_KEYS = ['spectra', 'orbit', 'flow', 'events', 'raster', 'sstv', 'filter', 'chord', 'collage', 'signal', 'assemblage', 'synth'] as const
const VOICE_NAMES = ['Spectra', 'Orbit', 'Flow', 'Events', 'Raster', 'Transmission', 'Filter', 'Chord', 'Collage', 'Signal', 'Assemblage', 'Synth']
// The order the cards, the mixer and the sequencer show the voices in : by
// family (soniGroups.ts), without moving anything a session stored.
const VOICE_ORDER = SONI_VOICE_ORDER
// Two letters each : one letter made Flow/Filter and Chord/Collage twins.
const VOICE_ABBR = ['Sp', 'Or', 'Fl', 'Ev', 'Ra', 'Tr', 'Fi', 'Ch', 'Co', 'Sg', 'As', 'Sy']
// Each voice's mark on the mirror, as a coloured GLYPH that hints its SHAPE as
// well as its hue (matches the overlay painter below), so a strip tells you
// which mark is yours even when two share a color (Spectra's line vs Flow's
// dots are both white). Chord reads horizontal bands, not a spatial probe.
const PROBE_MARK: Record<string, { glyph: string; color: string; hint: string }> = {
  Spectra: { glyph: '─', color: 'rgb(255,255,255)', hint: 'a white scan line' },
  Orbit: { glyph: '○', color: 'rgb(255,180,80)', hint: 'an orange ellipse' },
  Flow: { glyph: '∴', color: 'rgb(255,255,255)', hint: 'white grain dots' },
  Events: { glyph: '◌', color: 'rgb(255,210,120)', hint: 'amber note rings' },
  Raster: { glyph: '▭', color: 'rgb(120,255,160)', hint: 'a green probe rect' },
  Transmission: { glyph: '─', color: 'rgb(255,120,200)', hint: 'a pink scan row' },
  Filter: { glyph: '─', color: 'rgb(120,200,255)', hint: 'a blue scan line' },
  Chord: { glyph: '≡', color: 'rgb(160,160,175)', hint: 'horizontal bands, no spatial probe' },
  Collage: { glyph: '▦', color: 'rgb(220,190,255)', hint: 'the Collage\'s own pieces : center low, edges high' },
  Signal: { glyph: '▪', color: 'rgb(40,255,215)', hint: 'cyan read bars, and a square at every mark it fires' },
  Assemblage: { glyph: '▶', color: 'rgb(255,190,140)', hint: 'not drawn : it hears the edit on screen, each cut its own film' },
  Synth: { glyph: '◎', color: 'rgb(255,200,80)', hint: 'a ring on each thing that plays (its size the velocity, its color the voice, its note beside it), a dot on each thing found, and the score playhead' }
}
const filterTag = (x: number): string => (x < 0.49 ? 'LP' : x > 0.51 ? 'HP' : 'off')

const TAU = 6.283185307179586
/** Breathing rubato warp of a linear sweep phase (mirror of the worklet's warpPace). */
function warpPace(lin: number, pace: number): number {
  return pace < 0.005 ? lin : lin - (pace * Math.sin(lin * TAU)) / TAU
}
/** Paint the reading path of a scanning voice at (paced) sweep phase `pos`. */
function drawScanPath(g: CanvasRenderingContext2D, path: number, pos: number, w: number, h: number): void {
  g.beginPath()
  if (path === 1) { g.moveTo(0, pos * h); g.lineTo(w, pos * h) } // vertical row
  else if (path === 2) { // radial ray from centre
    const a = pos * TAU
    g.moveTo(0.5 * w, 0.5 * h)
    g.lineTo((0.5 + 0.48 * Math.cos(a)) * w, (0.5 + 0.48 * Math.sin(a)) * h)
  } else if (path === 3) { // spiral arm
    for (let k = 0; k <= 48; k++) {
      const pp = k / 48, a = pos * TAU + pp * TAU * 2.5, r = pp * 0.48
      const px = (0.5 + r * Math.cos(a)) * w, py = (0.5 + r * Math.sin(a)) * h
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py)
    }
  } else { g.moveTo(pos * w, 0); g.lineTo(pos * w, h) } // horizontal column
  g.stroke()
}
/** Where a reading path passes under a point, as its scan position (the
 *  inverse of drawScanPath) : x for a column, y for a row, the angle around the
 *  center for a ray (less the winding, for the spiral). */
function scanPosAt(path: number, x: number, y: number): number {
  if (path === 1) return y
  if (path === 2 || path === 3) {
    let a = Math.atan2(y - 0.5, x - 0.5) / TAU
    if (path === 3) a -= Math.min(1, Math.hypot(x - 0.5, y - 0.5) / 0.48) * 2.5
    return ((a % 1) + 1) % 1
  }
  return x
}
function nearScan(path: number, pos: number, x: number, y: number): boolean {
  const d = Math.abs(scanPosAt(path, x, y) - pos)
  return path >= 2 ? Math.min(d, 1 - d) < 0.03 : d < 0.02
}
const clampN = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

// ── The output meter (see the paint loop) ──
const METER_FLOOR = -54 // dB at the left edge
const METER_FALL = 24 // dB per second
const METER_HOLD = 1.2 // s a peak tick stays before it falls
const toDb = (x: number): number => (x > 1e-6 ? 20 * Math.log10(x) : -120)
const meterX = (db: number): number => clampN((db - METER_FLOOR) / -METER_FLOOR, 0, 1)
const meterState = new WeakMap<HTMLElement, { at: number; rms: [number, number]; pk: [number, number]; held: [number, number] }>()
function meterStep(el: HTMLElement, now: number): void {
  let s = meterState.get(el)
  if (!s) {
    s = { at: now, rms: [-120, -120], pk: [-120, -120], held: [0, 0] }
    meterState.set(el, s)
  }
  const dt = Math.min(0.25, (now - s.at) / 1000)
  s.at = now
  const run = sonifyEngine.isRunning()
  const chans = [sonifyEngine.meterL, sonifyEngine.meterR]
  const limiting = run && sonifyEngine.meterLim < 0.95
  let readout = -120
  for (let c = 0; c < 2; c++) {
    const rms = run ? toDb(chans[c].rms) : -120
    const pk = run ? toDb(chans[c].peak) : -120
    s.rms[c] = rms >= s.rms[c] ? rms : Math.max(rms, s.rms[c] - METER_FALL * dt)
    if (pk >= s.pk[c]) {
      s.pk[c] = pk
      s.held[c] = METER_HOLD
    } else if ((s.held[c] -= dt) <= 0) s.pk[c] = Math.max(pk, s.pk[c] - METER_FALL * dt)
    readout = Math.max(readout, s.pk[c])
    const bar = el.querySelector<HTMLElement>(`[data-m="b${c}"]`)
    const tick = el.querySelector<HTMLElement>(`[data-m="t${c}"]`)
    if (bar) {
      bar.style.width = `${(meterX(s.rms[c]) * 100).toFixed(1)}%`
      bar.style.background = limiting ? 'rgb(230,120,60)' : s.rms[c] > -9 ? 'rgb(214,196,90)' : 'rgb(120,200,140)'
    }
    if (tick) {
      tick.style.left = `calc(${(meterX(s.pk[c]) * 100).toFixed(1)}% - 1px)`
      tick.style.opacity = s.pk[c] > METER_FLOOR ? '1' : '0'
      tick.style.background = s.pk[c] > -1.5 ? 'rgb(230,120,60)' : 'rgb(230,230,230)'
    }
  }
  const txt = el.parentElement?.querySelector<HTMLElement>('[data-m="db"]')
  if (txt) txt.textContent = readout > METER_FLOOR ? `${readout.toFixed(0)}` : '-∞'
}

// A modulation rate (Waves, Noise) : free Hz, or a rhythmic division when synced
// (mirror of the worklet's lfoHz).
const RATE_DIV = ['8 bars', '4 bars', '2 bars', '1 bar', '1/2', '1/4', '1/8', '1/16', '1/32']
const SYNC_MODES = ['free', 'straight', 'triplet', 'dotted']
function fmtRate(r: number, sync: number): string {
  if (sync >= 1) return RATE_DIV[Math.round(clampN(r, 0, 1) * (RATE_DIV.length - 1))] + (sync === 2 ? 'T' : sync === 3 ? '.' : '')
  const hz = 0.02 * Math.pow(1000, clampN(r, 0, 1))
  return (hz < 1 ? hz.toFixed(2) : hz.toFixed(1)) + 'Hz'
}
function RateRow({ label, rate, sync, onRate, onSync, title }: {
  label: string; rate: number; sync: number; onRate: (v: number) => void; onSync: (v: number) => void; title: string
}): JSX.Element {
  return (
    <Row label={label} hint={title} fit={174}>
      <input
        type="range" min={0} max={1} step={0.005} value={rate}
        onChange={(e) => onRate(Number(e.target.value))}
        onDoubleClick={() => onRate(0.5)}
        className="min-w-0 flex-1 accent-accent" title={`${title} : ${fmtRate(rate, sync)}`}
      />
      <span className="w-11 shrink-0 text-right font-mono text-[9px] text-muted">{fmtRate(rate, sync)}</span>
      <select
        className="input select-compact text-[10px]" value={sync}
        onChange={(e) => onSync(Number(e.target.value))}
        title="free : any speed · straight / triplet / dotted : locked to the tempo's divisions"
      >
        {SYNC_MODES.map((m, i) => <option key={m} value={i}>{m}</option>)}
      </select>
    </Row>
  )
}
const RING_VOICINGS = ['Clean', 'SEM', 'MS-20', 'Steiner', 'K35']

/** The Ring bank's cutoff (0..1) in Hz, as the worklet places it : on the bands'
 *  own semitone scale, from half an octave under the lowest band (0) to half an
 *  octave over the highest (1). It follows the key and the octave range. */
// The Collage comp's reduction, for its GrMeter (stable : the meter's effect keys on it).
const collageGr = (): number => sonifyEngine.collageCompGr
const asmGr = (): number => sonifyEngine.asmCompGr

function ringCutoffHz(cfg: SoniConfig, c: number, part: { loOct: number; hiOct: number } = cfg.collage): number {
  const f = ringFreqs(cfg, part)
  const f0 = Math.max(10, f[0]), span = Math.max(1, 12 * Math.log2(Math.max(10, f[47]) / f0))
  return f0 * Math.pow(2, (-6 + Math.max(0, Math.min(1, c)) * (span + 18)) / 12)
}
function ringCutoffOf(cfg: SoniConfig, hz: number, part: { loOct: number; hiOct: number } = cfg.collage): number {
  const f = ringFreqs(cfg, part)
  const f0 = Math.max(10, f[0]), span = Math.max(1, 12 * Math.log2(Math.max(10, f[47]) / f0))
  return Math.max(0, Math.min(1, (12 * Math.log2(Math.max(1, hz) / f0) + 6) / (span + 18)))
}

/** The Strates reverb's two crossovers for its `crossover` (0..1), as the worklet
 *  sets them (FDNReverb : 250 / 4000 Hz at 0.3, x4 per unit, clamped). */
function strataSplits(c: number): [number, number] {
  const k = Math.pow(4, c - 0.3)
  return [Math.max(60, Math.min(2000, 250 * k)), Math.max(1500, Math.min(12000, 4000 * k))]
}
function hzLabel(f: number): string {
  return f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 1 : 2)} kHz` : `${Math.round(f)} Hz`
}


export interface SliderProps {
  label: string; value: number; min: number; max: number; step?: number
  neutral?: number; fmt?: (v: number) => string; onChange: (v: number) => void; title?: string
  mod?: ReactNode
  /** Right after the label, before the track (a filter's slope chip). */
  lead?: ReactNode
  /** The readout can be typed into : the text → the slider's value (null : not understood). */
  parse?: (text: string) => number | null
  /** MIDI Learn : the track takes a knob (a learn target id). */
  midiId?: string
  /** A main control (the Synth's three macros) : its label on a line of its
   *  own, strong, with what it does right now (`note`), over a taller track
   *  across the whole row that fills in the accent (accent2 while modulated). */
  main?: { note: string }
  /** No label column (a slider in a section header : the header's title names it). */
  noLabel?: boolean
}
function Slider({
  label, value, min, max, step = 0.01, neutral, fmt, onChange, title, mod, parse, lead, midiId, main, noLabel
}: SliderProps): JSX.Element {
  // The `mod` node (when present) is a <ModChip param=… inactive=…/>, so read its
  // param straight off the element : no call-site needs to repeat it. A slider
  // whose param has a live mod assignment turns accent2 + its thumb tracks the
  // modulator's live value (via the shared liveOverlay rAF), exactly like the
  // Inspector's modulated controls.
  const modProps = isValidElement(mod) ? (mod.props as { param?: SonifyModParam; inactive?: boolean; open?: boolean }) : null
  const modParam = modProps?.param
  const modInactive = !!modProps?.inactive
  const modulated = useStore((st) =>
    modParam ? st.composition.modMatrix.some((a) => a.target.kind === 'sonify' && a.target.param === modParam) : false
  )
  // (a Macro knob on it : the thumb follows the knob as it moves, like a modulator)
  const onMacro = useStore((st) =>
    modParam ? st.composition.metaKnobs.some((k) => k.destinations.some((d) => d.kind === 'sonify' && d.param === modParam)) : false
  )
  const live = (modulated || onMacro) && !modInactive
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!live || !modParam || !ref.current) return
    return registerLiveOverlay({ el: ref.current, key: modTargetKey({ kind: 'sonify', param: modParam }), format: (x) => String(x) })
  }, [live, modParam])
  // A main control's fill (a CSS variable the track paints, 0..1) : the stored
  // value, or the live one while modulated (as the thumb; never under a drag).
  const fillOf = (v: number): string => (Math.max(0, Math.min(1, (v - min) / (max - min || 1)))).toFixed(4)
  const valueRef = useRef(value)
  valueRef.current = value
  useLayoutEffect(() => {
    if (main && ref.current && !live) ref.current.style.setProperty('--v', fillOf(value))
  })
  useEffect(() => {
    const el = ref.current
    if (!main || !live || !modParam || !el) return
    return registerLiveOverlay({
      key: modTargetKey({ kind: 'sonify', param: modParam }),
      view: ownerWindow(el),
      apply: (v) => el.style.setProperty('--v', fillOf(el.ownerDocument.activeElement === el ? valueRef.current : v)),
      idle: () => el.style.setProperty('--v', fillOf(valueRef.current))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!main, live, modParam, min, max])
  const shown = fmt ? fmt(value) : value.toFixed(2)
  const fmtShown = fmt ?? ((v: number): string => v.toFixed(2))
  const modKey = modParam ? modTargetKey({ kind: 'sonify', param: modParam }) : undefined
  const [typing, setTyping] = useState<string | null>(null)
  // Shift-drag : a tenth of the speed, relative to where the drag starts (the
  // track is a hundred-odd pixels : too coarse to dial a frequency by hand)
  // (the drag calls the latest onChange, never the one of its grab)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onPointerDown = (e: ReactPointerEvent<HTMLInputElement>): void => {
    if (!e.shiftKey || e.button !== 0) return
    e.preventDefault()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const w = Math.max(1, el.getBoundingClientRect().width)
    const x0 = e.clientX, v0 = value
    const move = (ev: PointerEvent): void => {
      if (!(ev.buttons & 1)) { up(); return } // released elsewhere (a window switch)
      let v = v0 + ((ev.clientX - x0) / w) * (max - min) * 0.1
      v = Math.max(min, Math.min(max, Math.round((v - min) / step) * step + min))
      onChangeRef.current(v)
    }
    const up = (): void => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('lostpointercapture', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('lostpointercapture', up)
  }
  // the field's own text when given (Enter can land before React has re-rendered the last keystroke)
  const commit = (text?: string): void => {
    const t = text ?? typing
    if (t !== null && parse) {
      const v = parse(t)
      if (v !== null && Number.isFinite(v)) onChange(Math.max(min, Math.min(max, v)))
    }
    setTyping(null)
  }
  const track = (
    <span className="relative flex min-w-0 flex-1">
      {midiId && <MidiLearnOverlay id={midiId} />}
      <input
        ref={ref}
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={onPointerDown}
        onDoubleClick={() => neutral !== undefined && onChange(neutral)}
        className={main ? `soni-main min-w-0 flex-1${live ? ' is-live' : ''}` : `min-w-0 flex-1 ${live ? 'accent-accent2' : 'accent-accent'}`}
        title={`${title ?? `${label} ${shown}`}${live ? ' : modulated (drag sets the base)' : ''} · Shift-drag : finer${parse ? ' · click the value to type it' : ''}`}
      />
    </span>
  )
  const readout = (
    typing !== null ? (
      <input
        autoFocus
        className="input w-12 shrink-0 !px-0.5 text-right font-mono !text-[9px]"
        value={typing}
        onChange={(e) => setTyping(e.target.value)}
        onBlur={(e) => commit(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit(e.currentTarget.value)
          else if (e.key === 'Escape') { e.stopPropagation(); setTyping(null) }
        }}
      />
    ) : parse ? (
      <button
        onClick={() => setTyping(shown)}
        className={`w-12 shrink-0 cursor-text text-right font-mono text-[9px] underline decoration-dotted underline-offset-2 ${live ? 'text-accent2' : 'text-muted'} hover:text-text`}
        title="Click to type the value"
      >
        <LiveNum liveKey={modKey} value={value} fmt={fmtShown} />
      </button>
    ) : (
      <LiveNum liveKey={modKey} value={value} fmt={fmtShown} className={`w-12 shrink-0 text-right font-mono text-[9px] ${live ? 'text-accent2' : main ? 'text-text' : 'text-muted'}`} />
    )
  )
  const assignRow = modParam && modProps?.open && !modInactive && <SonifyAssign param={modParam} />
  // A control with a mod param can be made persistent (its right-click : the
  // scenes, the sequencer, the dice and the preset steps then leave it as it is)
  const pin = modKey ?? null
  const pinLabel = modParam ? `Sonify · ${PARAM_LABELS[modParam] ?? (modParam.startsWith('space.') ? spaceLabel(modParam) : soniWords(modParam))}` : label
  if (main) return (<PinZone pin={pin} label={pinLabel}>
    <div className="flex min-w-0 flex-col" data-main-control={label}>
      <div className="flex min-w-0 items-baseline gap-1.5 leading-none" title={title}>
        <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-text">{label}</span>
        <span className="min-w-0 truncate font-mono text-[9px] text-accent">{main.note}</span>
      </div>
      <div className="flex min-w-0 items-center gap-1.5">
        {track}
        {readout}
        {mod}
      </div>
    </div>
    {assignRow}
  </PinZone>)
  return (<PinZone pin={pin} label={pinLabel}>
    <div className="flex min-w-0 items-center gap-1.5">
      {/* the label column (the Row's width) : a `lead` sits inside it, right of the
          label, so every track still starts at the same place */}
      {!noLabel && (
        <span className="flex w-14 shrink-0 items-center gap-1 font-mono text-[9px] uppercase text-muted" title={title}>
          <span className="min-w-0 truncate">{label}</span>
          {lead}
        </span>
      )}
      {track}
      {readout}
      {mod}
    </div>
    {assignRow}
  </PinZone>)
}

/** The binding row under a Sonify parameter, the Inspector's own (M1-8 with
 *  depth and mode, the Meta knobs) : it opens where the parameter is (the Seq
 *  page's keys lane too). */
export function SonifyAssign({ param }: { param: SonifyModParam }): JSX.Element {
  const target = { kind: 'sonify', param } as const
  const bound = useBound(modTargetKey(target))
  return (
    <div className="pb-0.5">
      <AssignRow target={target} bound={bound} />
    </div>
  )
}

function TapSelect({ cfg, voice, onChange }: {
  cfg: SoniConfig; voice: { tap: number }; onChange: (tap: number) => void
}): JSX.Element {
  const name = (t: number): string => {
    const tp = cfg.taps[t]
    return tp.kind === 'master' ? 'master' : `layer ${tp.layer + 1}`
  }
  return (
    <Row label="listen">
      <select
        className="input select-compact min-w-0 flex-1 text-[10px]"
        value={voice.tap}
        onChange={(e) => onChange(Number(e.target.value))}
        title="Which image tap this voice sonifies (taps are configured below the mirror)"
      >
        <option value={0}>tap A · {name(0)}</option>
        <option value={1}>tap B · {name(1)}</option>
      </select>
    </Row>
  )
}

/** The M chip of a Sonify parameter, the Inspector's own : the modulators bound
 *  (M1·3), click opens the binding row under the parameter, right-click clears
 *  every modulation on it (modulators and Meta knobs). */
export function ModChip({ param, open, onOpen, inactive = false }: {
  param: SonifyModParam; open: boolean; onOpen: (p: SonifyModParam) => void; inactive?: boolean
}): JSX.Element {
  const target = { kind: 'sonify', param } as const
  const key = modTargetKey(target)
  const bound = useBound(key)
  const label = PARAM_LABELS[param] ?? spaceLabel(param)
  const clearAll = (): void => {
    const st = useStore.getState()
    for (const b of bound) st.removeAssignment(b.id)
    st.composition.metaKnobs.forEach((k, i) => {
      if (k.destinations.some((d) => modTargetKey(d) === key)) st.toggleMetaDest(i, target)
    })
  }
  return (
    <button
      onClick={() => { if (!inactive) onOpen(param) }}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); clearAll() }}
      disabled={inactive}
      className={`shrink-0 rounded px-1 font-mono text-[9px] leading-4 transition-colors ${
        inactive
          ? 'bg-panel3/30 text-muted/40 cursor-default'
          : bound.length ? 'bg-accent/20 text-accent ring-1 ring-accent' : open ? 'bg-accent2/25 text-accent2 ring-1 ring-accent2' : 'bg-panel3/60 text-muted hover:text-text'
      }`}
      title={inactive ? 'Inactive while sweeping : the scan column is driven by the sweep, not this bind' : `Modulate ${label} : right-click clears all its modulation`}
    >
      M{bound.length ? bound.map((b) => b.mod + 1).join('·') : ''}
    </button>
  )
}

const PARAM_LABELS: Partial<Record<SonifyModParam, string>> = {
  spectraX: 'Spectra scan column', filterX: 'Filter scan column',
  orbitX: 'Orbit center x', orbitY: 'Orbit center y', orbitR: 'Orbit radius', orbitPitch: 'Orbit pitch',
  rasterX: 'Raster rect x', rasterY: 'Raster rect y', rasterW: 'Raster rect width', rasterH: 'Raster rect height',
  rasterPitch: 'Raster pitch',
  spectraGain: 'Spectra gain', spectraGamma: 'Spectra contrast', spectraSweep: 'Spectra sweep rate', spectraBreath: 'Spectra breath',
  orbitDrive: 'Orbit drive', orbitSmooth: 'Orbit smooth',
  flowDur: 'Flow grain', flowColour: 'Flow color',
  eventsDecay: 'Events decay',
  rasterSmooth: 'Raster smooth', rasterTone: 'Raster tone',
  sstvLine: 'Transmission line rate', sstvDev: 'Transmission transpose',
  filterQ: 'Filter resonance', filterSweep: 'Filter sweep rate',
  chordTone: 'Chord tone', chordSpread: 'Chord spread', chordAttack: 'Chord swell', chordVoices: 'Chord voices',
  collageReso: 'Collage resonance', collageRing: 'Collage ring', collageWidth: 'Collage width',
  asmReso: 'Assemblage resonance', asmRing: 'Assemblage ring', asmWidth: 'Assemblage width',
  asmAccent: 'Assemblage cut accent', asmBank: 'Assemblage ring bank wet',
  collageBank: 'Collage ring bank wet', collageDecay: 'Collage ring bank decay', collageCutoff: 'Collage ring bank cutoff',
  collageWaves: 'Collage ring bank waves', collageDetune: 'Collage ring bank detune', chordWaves: 'Chord waves',
  chordNoise: 'Chord noise', chordAir: 'Chord air',
  fxSend: 'FX send', fxReverb: 'FX reverb mix', fxDelay: 'FX delay mix',
  keyEvery: 'Key sequencer every',
  ...(SYNTH_PARAM_LABEL as Partial<Record<SonifyModParam, string>>),
  ...(SIGNAL_PARAM_LABEL as Partial<Record<SonifyModParam, string>>)
}

function VoiceShell({ title, on, hint, onToggle, onDice, diceTitle, children }: {
  title: string; on: boolean; hint: string; onToggle: () => void; onDice?: () => void; diceTitle?: string; children: ReactNode
}): JSX.Element {
  return (
    <Shell
      title={title} hint={hint} on={on} onToggle={onToggle}
      lead={PROBE_MARK[title] && (
        <span
          className="w-3 shrink-0 text-center font-mono text-[11px] leading-none"
          style={{ color: PROBE_MARK[title].color }}
          title={`On the mirror this voice is ${PROBE_MARK[title].hint}`}
        >
          {PROBE_MARK[title].glyph}
        </span>
      )}
      right={onDice && <IconBtn dice={`dice:sonify:${title}`} onClick={onDice} title={diceTitle ?? `Randomize ${title}`}>🎲</IconBtn>}
    >
      {children}
    </Shell>
  )
}

/** A family of voice cards (soniGroups.ts) : ONE box in the family's color (its
 *  left edge) that holds its voices, its head bigger than theirs, with the voices
 *  that are on (click : fold the box to its head, they keep playing). Vincent :
 *  "the header sections are smaller than the different sonify modes inside; it's
 *  confusing visually" (picked this over a title or a colored band, 2026-11-07). */
function VoiceGroup({ id, color, hint, playing, tight, children }: {
  id: string; color: string; hint: string; playing: string
  /** a narrow column (under 280 px) : no margin inside the box, the cards keep every pixel */
  tight?: boolean
  children: ReactNode
}): JSX.Element {
  const key = `soni-group-${id}`
  const folded = useStore((s) => !!s.collapsed[key])
  const toggle = useStore((s) => s.toggleSection)
  return (
    <div
      data-soni-group={id}
      className={`flex flex-col gap-1.5 rounded-md border border-border bg-panel2/35 ${tight ? '' : 'px-1.5'} ${folded ? '' : 'pb-1.5'}`}
      style={{ borderLeftWidth: 3, borderLeftColor: color }}
    >
      <div className={`${tight ? '' : '-mx-1.5'} overflow-hidden rounded-t-md`}>
        <SectionHead
          size="family" bar="hover:bg-panel2/50"
          title={id} color={color} folded={folded} onToggle={() => toggle(key)}
          hint={`${hint}. Click : ${folded ? 'show its cards' : 'fold its cards (they keep playing)'}`}
          right={<span className="min-w-0 truncate font-mono text-[10px] text-muted">{playing}</span>}
        />
      </div>
      {!folded && <InFamily.Provider value>{children}</InFamily.Provider>}
    </div>
  )
}

/** The Sonify step sequencer (the Seq view). Each step either loads a whole saved
 *  preset or, with no preset, just sets which voices are on : one transport
 *  advances them so a fully evolving sonified work can be built. */
function SonifySequencer({ presets, onWidth }: { presets: string[]; onWidth: (dx: number, done: boolean) => void }): JSX.Element {
  const [space, setSpace, resetSpace] = useCardSpace('fx')
  const sq = useStore((s) => s.soniSeq)
  const setOn = useStore((s) => s.setSoniSeqOn)
  const setStepMs = useStore((s) => s.setSoniSeqStepMs)
  const setRate = useStore((s) => s.setSoniSeqRate)
  const setLen = useStore((s) => s.setSoniSeqLen)
  const toggleVoice = useStore((s) => s.toggleSoniSeqVoice)
  const setStepPreset = useStore((s) => s.setSoniSeqStepPreset)
  const clearStep = useStore((s) => s.clearSoniSeqStep)
  const setMode = useStore((s) => s.setSoniSeqMode)
  const setBounceDecay = useStore((s) => s.setSoniSeqBounceDecay)
  const setBias = useStore((s) => s.setSoniSeqBias)
  const setEdge = useStore((s) => s.setSoniSeqEdge)
  const randomize = useStore((s) => s.randomizeSoniSeq)
  const reset = useStore((s) => s.resetSoniSeq)
  const R = 6000 / 80 // rate slider spans 80ms … 6s, log-mapped for feel
  const msToT = (ms: number): number => Math.max(0, Math.min(1, Math.log(ms / 80) / Math.log(R)))
  const fmtMs = (ms: number): string => (ms >= 1000 ? (ms / 1000).toFixed(ms >= 3000 ? 1 : 2) + 's' : Math.round(ms) + 'ms')
  const free = (sq.rate ?? 'free') === 'free'
  const folded = useStore((s) => !!s.collapsed['soni-fxseq'])
  const toggleSection = useStore((s) => s.toggleSection)
  return (
    <Shell
      collapsed={folded}
      onCollapse={() => toggleSection('soni-fxseq')}
      title="Effects sequencer"
      hint="Steps through the sound : each step sets which voices play, or loads a whole saved Sonify preset. On the composition tempo (in phase with the key sequencer) or free time."
      on={sq.on}
      onToggle={() => setOn(!sq.on)}
      toggleText={['■ stop', '▶ play']}
      toggleTitle="Play / stop the Sonify step sequence"
      midiId="fire:soniseq"
      open
      roomy
      space={space}
      foot={<CardGrip space={space} onSpace={setSpace} onReset={resetSpace} onWidth={onWidth} />}
      right={(
        <>
          <IconBtn dice="dice:soniseq" steps onClick={randomize} title="Randomize the step pattern (1–3 voices per step; keeps presets)">🎲</IconBtn>
          <IconBtn onClick={reset} title="Reset the sequencer to defaults (clears steps, mode + rate)">↺</IconBtn>
        </>
      )}
    >
      <Row label="rate" hint="How long each step lasts : free time, or beats and bars of the composition tempo (in phase with the key sequencer)">
        <select
          className="input select-compact min-w-0 flex-1 text-[10px]" value={sq.rate ?? 'free'}
          onChange={(e) => setRate(e.target.value as (typeof SONI_RATES)[number])}
          title="How long each step lasts"
        >
          {SONI_RATES.map((r) => <option key={r} value={r}>{RATE_LABEL[r]}</option>)}
        </select>
      </Row>
      {free && (
        <Row label="every" hint="How long each step lasts, in free time (80 ms to 6 s)">
          <input
            type="range" min={0} max={1} step={0.005} value={msToT(sq.stepMs)}
            onChange={(e) => setStepMs(Math.round(80 * Math.pow(R, Number(e.target.value))))}
            className="min-w-0 flex-1 accent-accent" title={`${fmtMs(sq.stepMs)} per step`}
          />
          <span className="w-12 shrink-0 text-right font-mono text-[9px] text-muted">{fmtMs(sq.stepMs)}</span>
        </Row>
      )}
      {/* Advance mode (dataFLOU's) : forward · bounce (accelerating rhythm) · drift (random walk). */}
      <Row label="mode" hint="How the steps advance">
        <Seg
          options={['forward', 'bounce', 'drift'] as const} value={sq.mode} onChange={setMode}
          title={(m) => (m === 'forward' ? 'Play the steps in order, looping' : m === 'bounce' ? 'Forward order, but each cycle accelerates like a bouncing ball settling' : 'A biased random walk across the steps (bias + wrap/reflect below)')}
        />
      </Row>
      {sq.mode === 'bounce' && (
        <RangeRow label="decay" value={sq.bounceDecay} min={0} max={100} step={1} neutral={60} onChange={setBounceDecay} shown={String(sq.bounceDecay)} title="Bounce decay : higher = sharper acceleration (the cycle still lasts the same total time)" />
      )}
      {sq.mode === 'drift' && (
        <>
          <RangeRow label="bias" value={sq.bias} min={-100} max={100} step={1} neutral={0} onChange={setBias} shown={sq.bias > 0 ? '+' + sq.bias : String(sq.bias)} title="Drift bias : − walks backward, + walks forward, 0 = even wander" />
          <Row label="edge" hint="At the ends : wrap (loop around) or reflect (bounce back inward)">
            <Seg options={['wrap', 'reflect'] as const} value={sq.edge} onChange={setEdge} />
          </Row>
        </>
      )}
      <Row label="steps" hint="How many steps the sequence plays">
        <Stepper value={sq.len} min={2} max={16} onChange={setLen} title="How many steps the sequence plays" />
      </Row>
      <Divider />
      <div className="flex items-center gap-[3px] px-0.5">
        <span className="w-4 shrink-0" />
        {VOICE_ORDER.map((i) => (
          <span key={i} className="w-3.5 shrink-0 text-center font-mono text-[7px]" style={{ color: soniVoiceColor(i) }} title={VOICE_NAMES[i]}>{VOICE_ABBR[i]}</span>
        ))}
        <span className="ml-1.5 flex-1 truncate font-mono text-[8px] uppercase text-muted/70">preset</span>
      </div>
      <div data-subrows className="flex flex-col" style={{ gap: spaceGap(space) * SUB_GAP }}>
        {Array.from({ length: sq.len }).map((_, s) => {
          const step = sq.steps[s]
          const isCur = sq.on && sq.cur === s
          // A preset deleted here, or missing on this machine (presets stay
          // local, steps travel with sessions) : the step plays its voices.
          const hasPreset = !!step.preset && presets.includes(step.preset)
          return (
            <div key={s} className={`flex items-center gap-[3px] rounded px-0.5 py-0.5 ${isCur ? 'bg-accent/20 ring-1 ring-accent' : ''}`}>
              <span className="w-4 shrink-0 text-center font-mono text-[9px] text-muted">{s + 1}</span>
              {VOICE_ORDER.map((vi) => (
                <button
                  key={vi} disabled={hasPreset} onClick={() => toggleVoice(s, vi)}
                  className={`h-3.5 w-3.5 shrink-0 rounded-sm transition-colors ${hasPreset ? 'cursor-default bg-panel3/25' : step.voices[vi] ? 'bg-accent' : 'bg-panel3/70 hover:bg-panel3'}`}
                  title={hasPreset ? 'preset step : voices come from the preset' : `${VOICE_NAMES[vi]} ${step.voices[vi] ? 'on' : 'off'} at step ${s + 1}`}
                />
              ))}
              <select
                className="input select-compact ml-1.5 min-w-[88px] flex-1 text-[10px]" value={hasPreset ? step.preset : ''}
                onChange={(e) => setStepPreset(s, e.target.value)}
                title="voices : the step plays the voices ticked on its left · a preset : the step loads that whole Sonify preset instead"
              >
                <option value="">voices</option>
                {presets.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <IconBtn onClick={() => clearStep(s)} title="Clear this step">×</IconBtn>
            </div>
          )
        })}
      </div>
    </Shell>
  )
}

// whether the Filter's line-in is armed, as the page reads it
const subLineArm = (fn: () => void): (() => void) => sonifyEngine.onLineArm(fn)
const lineArmedNow = (): boolean => sonifyEngine.lineInArmed()

export function SonifyPage({
  canvasRef,
  inWindow = false
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>
  /** Drawn in its own window (PageWindow.tsx), not over the instrument. */
  inWindow?: boolean
}): JSX.Element {
  const setOpen = useStore((s) => s.setSonifyPageOpen)
  const setInWindow = useStore((s) => s.setSonifyPageWindow)
  const cfg = useStore((s) => s.sonify)
  const setSonify = useStore((s) => s.setSonify)
  const bpm = useStore((s) => s.composition.bpm)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const mirrorRef = useRef<HTMLDivElement | null>(null)
  // The picture's own box inside the mirror (the mirror letterboxes it) : the
  // probes are drawn, and dragged, against THIS, never the bars.
  const pictureRef = useRef<HTMLDivElement | null>(null)
  const [pic, setPic] = useState({ w: 0, h: 0 })
  // Sonify persistent (its right-click : sonifyPin.ts) and that menu
  const soniPinned = useStore((s) => s.pins.includes(SONIFY_PIN))
  const [pinMenu, setPinMenu] = useState<{ x: number; y: number } | null>(null)
  // A drag's grip on a probe (offset from the pointer, and the modulation's
  // swing from the base at grab time, so a modulated probe moves under the hand).
  const grip = useRef({ dx: 0, dy: 0, sx: 0, sy: 0 })
  const overlayRef = useRef<HTMLCanvasElement | null>(null)
  // The output meter : per channel an RMS bar and a held peak tick, in dB.
  const meterRef = useRef<HTMLDivElement | null>(null)
  const dragging = useRef<'line' | 'orbit' | 'radius' | 'rect' | 'rectsize' | 'fline' | null>(null)
  const [assign, setAssign] = useState<SonifyModParam | null>(null)
  // What the Collage voice is playing (walls heard · pieces · films), polled.
  const [colStat, setColStat] = useState<{ sets: number; pieces: number; films: number } | null>(null)
  const [asmStat, setAsmStat] = useState<{ sets: number; pieces: number; films: number } | null>(null)
  useEffect(() => {
    const t = window.setInterval(() => {
      const n = sonifyEngine.collageStatus()
      // same numbers : keep the same object (a new one re-rendered the page)
      setColStat((p) => (p && n && p.sets === n.sets && p.pieces === n.pieces && p.films === n.films ? p : n))
      const a = sonifyEngine.asmStatus()
      setAsmStat((p) => (p && a && p.sets === a.sets && p.pieces === a.pieces && p.films === a.films ? p : a))
    }, 500)
    return () => window.clearInterval(t)
  }, [])
  // Is there anything for the film voices to hear : a Collage source with
  // films (a folder or saved edits), an Assemblage source, on a layer (or the
  // background, for the Collage)?
  const hasCollage = useStore((s) =>
    s.composition.layers.some((l) => collageFilmed(l.sourceA) || collageFilmed(l.sourceB)) ||
    collageFilmed(s.composition.background?.source))
  const hasAsm = useStore((s) => s.composition.layers.some((l) => l.sourceA?.kind === 'assemble' || l.sourceB?.kind === 'assemble'))
  const voiceIdle = (k: string): string | null =>
    k === 'collage' && !hasCollage ? 'No Collage source with films on a layer or the background : this voice has nothing to hear (it stays playable).'
      : k === 'assemblage' && !hasAsm ? 'No Assemblage source on a layer : this voice has nothing to hear (it stays playable).'
        : null
  const chip = (p: SonifyModParam, inactive = false): JSX.Element => (
    <ModChip param={p} open={assign === p} onOpen={(x) => setAssign(assign === x ? null : x)} inactive={inactive} />
  )
  // The binding row for chips that sit in a row of their own (not a slider's) :
  // under that row, when one of its chips is open.
  const assignBox = (...ps: SonifyModParam[]): JSX.Element | null => (assign && ps.includes(assign) ? <SonifyAssign param={assign} /> : null)

  const set = (next: SoniConfig): void => setSonify(next)
  // the Filter's line-in may open its input (its button arms it)
  const lineArmed = useSyncExternalStore(subLineArm, lineArmedNow)
  // Every write starts from the store as it is NOW, not from this render's
  // config : a Shift-drag kept the onChange of its grab, and each move wrote
  // back the whole config of that moment (undoing the key sequencer, a Meta
  // knob, MIDI, even switching the sound back on).
  const now = (): SoniConfig => useStore.getState().sonify
  const patch = (p: Partial<SoniConfig>): void => set({ ...now(), ...p })
  const [view, setView] = useState<'voices' | 'mixer' | 'seq' | 'space'>('voices')
  const spaceOn = useStore((s) => s.space.mode !== 'stereo')
  // The voice/mixer column is drag-resizable (persisted), like the Sequence page.
  const [voiceW, setVoiceW] = useState(() => {
    const v = Number(localStorage.getItem('opsia.soniVoiceW'))
    return v >= 240 && v <= 640 ? v : 320
  })
  // The sequencers' column has its own width (they like more room : wider rows,
  // longer step names), set by the same handle or by a card's corner grip.
  const SEQ_W: [number, number] = [280, 900]
  const [seqW, setSeqW] = useState(() => {
    const v = Number(localStorage.getItem('opsia.soniSeqW'))
    return v >= SEQ_W[0] && v <= SEQ_W[1] ? v : 380
  })
  const seqW0 = useRef(seqW)
  const onSeqWidth = (dx: number, done: boolean): void => {
    const w = Math.max(SEQ_W[0], Math.min(SEQ_W[1], seqW0.current + dx))
    setSeqW(w)
    if (done) {
      seqW0.current = w
      try { localStorage.setItem('opsia.soniSeqW', String(Math.round(w))) } catch { /* full */ }
    }
  }
  const colW = view === 'seq' ? seqW : voiceW
  // A narrow column : the mixer strips go on two lines.
  const mixNarrow = voiceW < 300
  // a modulation box belongs to the view it was opened in (a Space one turned
  // up at the top of the voices)
  useEffect(() => setAssign(null), [view])
  const [presetList, setPresetList] = useState<string[]>(() => listSoniPresets())
  const [presetName, setPresetName] = useState('')
  // While the Sonify page is open, M toggles ITS Voices↔Mixer view. Capture phase
  // + stopPropagation so it beats (and suppresses) App's window M handler, which
  // would otherwise toggle the right-panel mixer underneath. On the page's own
  // window : in a window of its own, M there is its view (never handed on to the
  // instrument), and M over the instrument is the instrument's.
  useEffect(() => {
    const view = ownerWindow(mirrorRef.current)
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'm') return
      if (view.document.querySelector('[data-soni-modal]')) return // the EQ editor has the keys
      const el = e.target as HTMLElement | null
      if (
        el &&
        (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
      )
        return
      e.preventDefault()
      e.stopPropagation()
      setView((v) => (v === 'mixer' ? 'voices' : 'mixer'))
    }
    view.addEventListener('keydown', onKey, true)
    return () => view.removeEventListener('keydown', onKey, true)
  }, [])
  // (the dice and the reset keep the persistent controls : persist.ts keepSonifyPins)
  const keep = (next: SoniConfig): SoniConfig => keepSonifyPins(next, cfg, useStore.getState().pins)
  const diceWhole = (): void => setSonify(keep({ ...randomSonify(cfg), on: cfg.on, sinkId: cfg.sinkId }))
  // The output EQ stays : it tunes the room, not the sound.
  const resetDefault = (): void => setSonify(keep({ ...defaultSoniConfig(), on: cfg.on, sinkId: cfg.sinkId, eq: cfg.eq }))
  const diceVoice = (k: SoniVoiceKey): void => setSonify(keep(randomizeVoice(cfg, k)))
  // A family's header : its name, color, hint, and which of its voices are on.
  const groupProps = (gi: number): { id: string; color: string; hint: string; playing: string; tight: boolean } => {
    const g = SONI_GROUPS[gi]
    const on = g.voices.filter((i) => cfg[VOICE_KEYS[i]].on).map((i) => VOICE_NAMES[i])
    return { id: g.id, color: g.color, hint: g.hint, playing: on.length ? on.join(' · ') : 'off', tight: voiceW < 280 }
  }
  const savePreset = (): void => {
    const n = presetName.trim()
    if (!n) return
    saveSoniPreset(n, cfg)
    setPresetList(listSoniPresets())
  }
  const loadPreset = (n: string): void => {
    const c = n ? loadSoniPreset(n) : null
    // A preset is a sound : the room EQ stays this room's (and a closed line-in
    // stays closed)
    if (c) { sonifyEngine.loadingSound(); setSonify({ ...c, on: cfg.on, sinkId: cfg.sinkId, eq: cfg.eq }) }
    setPresetName(n)
  }
  const delPreset = (n: string): void => {
    if (!n) return
    deleteSoniPreset(n)
    setPresetList(listSoniPresets())
    if (presetName === n) setPresetName('')
  }
  const setMixFilter = (i: number, v: number): void => {
    const mf = [...(cfg.mixFilter ?? [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5])]
    while (mf.length < VOICE_KEYS.length) mf.push(0.5)
    mf[i] = v
    patch({ mixFilter: mf })
  }
  const pv = <K extends 'spectra' | 'orbit' | 'flow' | 'events' | 'raster' | 'sstv' | 'filter' | 'chord' | 'collage' | 'signal' | 'assemblage' | 'synth'>(k: K, p: Partial<SoniConfig[K]>): void =>
    { const c = now(); set({ ...c, [k]: { ...c[k], ...p } }) }
  const pfx = (p: Partial<SoniConfig['fx']>): void => { const c = now(); set({ ...c, fx: { ...c.fx, ...p } }) }
  // The Reverb / Delay's dice : a new delay and reverb; the send stays (an off
  // tail comes on at the default, as a voice's dice turns the voice on).
  const diceFx = (): void => {
    const c = now()
    set(keepSonifyPins({ ...c, fx: { ...randomFx(c.fx), send: c.fx.send > 0.0001 ? c.fx.send : defaultSoniConfig().fx.send } }, c, useStore.getState().pins))
  }

  // Live mirror of the composite (same pattern as the Output page).
  useEffect(() => {
    const canvas = canvasRef.current
    const video = videoRef.current
    if (!canvas || !video) return
    let stream: MediaStream | null = null
    try {
      stream = canvas.captureStream(30)
      video.srcObject = stream
      void video.play().catch(() => {})
    } catch { /* mirror is optional */ }
    return () => {
      stream?.getTracks().forEach((t) => t.stop())
      if (video) video.srcObject = null
    }
  }, [canvasRef])

  // Fit the picture's box in the mirror at the composition's aspect.
  useEffect(() => {
    const box = mirrorRef.current
    const video = videoRef.current
    if (!box || !video) return
    const fit = (): void => {
      const vw = video.videoWidth || canvasRef.current?.width || 16
      const vh = video.videoHeight || canvasRef.current?.height || 9
      const a = vw / Math.max(1, vh)
      const bw = box.clientWidth, bh = box.clientHeight
      if (bw <= 0 || bh <= 0) return
      const w = bw / bh > a ? bh * a : bw
      setPic((p) => (Math.abs(p.w - w) < 0.5 && Math.abs(p.h - w / a) < 0.5 ? p : { w, h: w / a }))
    }
    const ro = new (ownerWindow(box).ResizeObserver)(fit) // (its own window's, which sees it resize)
    ro.observe(box)
    video.addEventListener('resize', fit)
    video.addEventListener('loadedmetadata', fit)
    fit()
    return () => {
      ro.disconnect()
      video.removeEventListener('resize', fit)
      video.removeEventListener('loadedmetadata', fit)
    }
  }, [canvasRef])

  // Overlay painter : flow dots + live scan paths + meter, straight from the
  // engine each rAF (no React re-renders). The scanning voices are drawn where
  // the worklet says they are (its ~10 Hz report, run on at their REAL rate :
  // sync and modulation included); a local clock stands in before the first.
  useEffect(() => {
    // on the frames of the window it is in (the page may have its own); timed by
    // the instrument's clock, the one the engine stamps its reports with
    const view = ownerWindow(mirrorRef.current)
    let raf = 0
    let sweepPhase = useStore.getState().sonify.spectra.x
    let fSweep = useStore.getState().sonify.filter.x
    let tvRow = 0
    let last = performance.now()
    const wrap = (v: number): number => ((v % 1) + 1) % 1
    const paint = (): void => {
      raf = view.requestAnimationFrame(paint)
      const now = performance.now()
      const dt = (now - last) / 1000
      last = now
      // (resting while another page covers this one : it kept drawing unseen)
      if (sonifyCovered(mirrorRef.current)) return
      const c = overlayRef.current
      const st = useStore.getState().sonify
      const lp = sonifyEngine.isRunning() ? sonifyEngine.liveProbes : ({} as Record<string, number>)
      const sc = sonifyEngine.isRunning() ? sonifyEngine.scan : null
      const el = sc ? (now - sc.recv) / 1000 : 0
      if (c) {
        const w = c.width, h = c.height
        const g = c.getContext('2d')!
        g.clearRect(0, 0, w, h)
        // Flow dots
        if (st.on && st.flow.on) {
          const dots = sonifyEngine.flowDots
          g.fillStyle = 'rgba(255,255,255,0.75)'
          for (let i = 0; i + 2 < dots.length; i += 3) {
            const r = 2 + dots[i + 2] * 6
            g.beginPath()
            g.arc(dots[i] * w, dots[i + 1] * h, r, 0, 6.2832)
            g.fill()
          }
        }
        // Event onsets : a ring at each note the picture just plucked
        if (st.on && st.events.on) {
          const dots = sonifyEngine.eventDots
          g.strokeStyle = 'rgba(255,210,120,0.9)'
          g.lineWidth = 1.5
          for (let i = 0; i + 2 < dots.length; i += 3) {
            const r = 3 + dots[i + 2] * 9
            g.beginPath()
            g.arc(dots[i] * w, dots[i + 1] * h, r, 0, 6.2832)
            g.stroke()
          }
        }
        // Signal : each head's read bar where it stands, and a square at every
        // mark it just fired. Squares, not Events' rings : this voice reads a
        // grid, and the two should not be confused at a glance.
        if (st.on && st.signal?.on) {
          const bars = sonifyEngine.signalBars
          // a green-leaning cyan : Filter's line is the sky blue next to it
          g.strokeStyle = 'rgba(40,255,215,0.75)'
          g.lineWidth = 1.5
          for (let i = 0; i + 3 < bars.length; i += 4) {
            g.beginPath()
            g.moveTo(bars[i] * w, bars[i + 1] * h)
            g.lineTo(bars[i + 2] * w, bars[i + 3] * h)
            g.stroke()
          }
          const marks = sonifyEngine.signalDots
          g.fillStyle = 'rgba(40,255,215,0.9)'
          for (let i = 0; i + 2 < marks.length; i += 3) {
            const r = 2 + marks[i + 2] * 4
            g.fillRect(marks[i] * w - r, marks[i + 1] * h - r, r * 2, r * 2)
          }
        }
        // Synth : a ring on each thing that plays (its size the velocity, its
        // color its voice, its note beside it), a dot on each thing found but
        // not playing, and the score playhead
        if (st.on && st.synth?.on) {
          const v = sonifyEngine.synthView()
          if (v.scoreX >= 0) {
            g.strokeStyle = 'rgba(255,200,80,0.55)'
            g.lineWidth = 1.5
            g.beginPath()
            g.moveTo(v.scoreX * w, 0)
            g.lineTo(v.scoreX * w, h)
            g.stroke()
          }
          const k = Math.max(0.6, Math.min(w, h) / 360)
          g.font = `${Math.round(10 * k)}px ui-monospace, monospace`
          g.textBaseline = 'middle'
          for (let i = 0; i < v.n; i++) {
            const o = i * 6
            const x = v.dots[o] * w, y = v.dots[o + 1] * h
            if (!v.dots[o + 5]) {
              g.fillStyle = 'rgba(200,200,200,0.55)'
              g.beginPath()
              g.arc(x, y, 2.5 * k, 0, 6.2832)
              g.fill()
              continue
            }
            const col = SYNTH_SLOT_COLORS[v.dots[o + 3] | 0] ?? SYNTH_SLOT_COLORS[0]
            const r = (5 + v.dots[o + 2] * 16) * k
            g.strokeStyle = col
            g.lineWidth = 2
            g.beginPath()
            g.arc(x, y, r, 0, 6.2832)
            g.stroke()
            const n = Math.round(v.dots[o + 4])
            if (n >= 0) {
              g.fillStyle = col
              g.fillText(fmtNoteName(n), x + r + 3 * k, y)
            }
          }
        }
        // Spectra reading path (the worklet's position, pace + path)
        if (st.on && st.spectra.on) {
          if (!st.spectra.sweepOn) sweepPhase = lp.spectraX ?? st.spectra.x
          else sweepPhase = sc ? wrap(sc.sp + sc.spHz * el) : (sweepPhase + st.spectra.sweepHz * dt) % 1
          const pos = st.spectra.sweepOn ? warpPace(sweepPhase, st.spectra.pace ?? 0) : sweepPhase
          g.strokeStyle = 'rgba(255,255,255,0.85)'
          g.lineWidth = 1.5
          drawScanPath(g, st.spectra.path ?? 0, pos, w, h)
        }
        // Filter reading path (its own hue, mirrors the filter sweep)
        if (st.on && st.filter.on) {
          if (!st.filter.sweepOn) fSweep = lp.filterX ?? st.filter.x
          else fSweep = sc ? wrap(sc.fi + sc.fiHz * el) : (fSweep + st.filter.sweepHz * dt) % 1
          const pos = st.filter.sweepOn ? warpPace(fSweep, st.filter.pace ?? 0) : fSweep
          g.strokeStyle = 'rgba(120,200,255,0.8)'
          g.lineWidth = 1.5
          drawScanPath(g, st.filter.path ?? 0, pos, w, h)
        }
        // Raster probe rect
        if (st.on && st.raster.on) {
          g.strokeStyle = 'rgba(120,255,160,0.85)'
          g.lineWidth = 1.5
          const rx = lp.rasterX ?? st.raster.rx, ry = lp.rasterY ?? st.raster.ry
          const rw = lp.rasterW ?? st.raster.rw, rh = lp.rasterH ?? st.raster.rh
          g.strokeRect(rx * w, ry * h, rw * w, rh * h)
          g.fillStyle = 'rgba(120,255,160,0.85)'
          g.fillRect((rx + rw) * w - 4, (ry + rh) * h - 4, 8, 8)
        }
        // Transmission scan row (animates downward at the line rate)
        if (st.on && st.sstv.on) {
          tvRow = sc ? wrap(sc.tv + sc.tvHz * el) : (tvRow + st.sstv.lineHz * dt / 96) % 1
          g.strokeStyle = 'rgba(255,120,200,0.8)'
          g.lineWidth = 1.5
          g.beginPath()
          g.moveTo(0, tvRow * h)
          g.lineTo(w, tvRow * h)
          g.stroke()
        }
        // Orbit : the path it really reads (its own x and y radii, and the
        // Lissajous shape), not a circle
        if (st.on && st.orbit.on) {
          g.strokeStyle = 'rgba(255,180,80,0.9)'
          g.lineWidth = 1.5
          const ocx = lp.orbitX ?? st.orbit.cx, ocy = lp.orbitY ?? st.orbit.cy
          const orx = lp.orbitR ?? st.orbit.rx, ory = lp.orbitRY ?? st.orbit.ry
          const ratio = st.orbit.ratio || 1
          g.beginPath()
          for (let k = 0; k <= 288; k++) {
            const a = (k / 288) * TAU * 3 // three turns close every shape on offer
            const px = (ocx + orx * Math.cos(a)) * w, py = (ocy + ory * Math.sin(a * ratio)) * h
            if (k === 0) g.moveTo(px, py)
            else g.lineTo(px, py)
          }
          g.stroke()
          g.fillStyle = 'rgba(255,180,80,0.9)'
          g.beginPath()
          g.arc(ocx * w, ocy * h, 3, 0, 6.2832)
          g.fill()
        }
      }
      // Meter : the worklet's levels after master and limiter (what reaches the
      // speakers), in dB on a -54..0 scale (a linear width put every ordinary
      // level in the bottom tenth), RMS as the bar, the peak as a tick held
      // 1.2 s; both fall at 24 dB/s, so the bar moves like a meter, not a
      // 10 Hz flicker. Orange while the limiter works.
      if (meterRef.current) meterStep(meterRef.current, now)
    }
    raf = view.requestAnimationFrame(paint)
    return () => view.cancelAnimationFrame(raf)
  }, [])

  // Probe dragging on the mirror : scan line / orbit centre / orbit radius.
  const posFrom = (e: ReactPointerEvent): [number, number] => {
    const r = (pictureRef.current ?? mirrorRef.current!).getBoundingClientRect()
    return [
      Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))
    ]
  }
  const onPointerDown = (e: ReactPointerEvent): void => {
    const [x, y] = posFrom(e)
    // grab priority : raster corner → raster rect → orbit center → orbit edge
    // → held scan lines. The probes are the instrument. Hit-tested against what
    // is DRAWN (the modulated probes), not their bases.
    const lp = sonifyEngine.isRunning() ? sonifyEngine.liveProbes : ({} as Record<string, number>)
    if (cfg.raster.on) {
      const rx = lp.rasterX ?? cfg.raster.rx, ry = lp.rasterY ?? cfg.raster.ry
      const rw = lp.rasterW ?? cfg.raster.rw, rh = lp.rasterH ?? cfg.raster.rh
      const cx2 = rx + rw, cy2 = ry + rh
      if (Math.abs(x - cx2) < 0.02 && Math.abs(y - cy2) < 0.03) {
        dragging.current = 'rectsize'
        grip.current = { dx: cx2 - x, dy: cy2 - y, sx: rw - cfg.raster.rw, sy: rh - cfg.raster.rh }
      } else if (x > rx && x < cx2 && y > ry && y < cy2) {
        dragging.current = 'rect' // held where it was grabbed (it used to jump its center onto the pointer)
        grip.current = { dx: x - rx, dy: y - ry, sx: rx - cfg.raster.rx, sy: ry - cfg.raster.ry }
      }
    }
    const ocx = lp.orbitX ?? cfg.orbit.cx, ocy = lp.orbitY ?? cfg.orbit.cy
    if (!dragging.current && cfg.orbit.on) {
      const dc = Math.hypot(x - ocx, y - ocy)
      if (dc < 0.03) {
        dragging.current = 'orbit'
        grip.current = { dx: x - ocx, dy: y - ocy, sx: ocx - cfg.orbit.cx, sy: ocy - cfg.orbit.cy }
      } else if (Math.abs(dc - Math.max(lp.orbitR ?? cfg.orbit.rx, cfg.orbit.ry)) < 0.04) dragging.current = 'radius'
    }
    if (!dragging.current && cfg.filter.on && !cfg.filter.sweepOn && nearScan(cfg.filter.path ?? 0, lp.filterX ?? cfg.filter.x, x, y)) dragging.current = 'fline'
    if (!dragging.current && cfg.spectra.on && !cfg.spectra.sweepOn) dragging.current = 'line'
    if (!dragging.current && cfg.orbit.on) {
      dragging.current = 'orbit'
      grip.current = { dx: 0, dy: 0, sx: ocx - cfg.orbit.cx, sy: ocy - cfg.orbit.cy }
    }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    onPointerMove(e)
  }
  const onPointerMove = (e: ReactPointerEvent): void => {
    if (!dragging.current) return
    const [x, y] = posFrom(e)
    const gr = grip.current
    const lp = sonifyEngine.isRunning() ? sonifyEngine.liveProbes : ({} as Record<string, number>)
    // A held line moves along its own reading path : a row follows y, a ray
    // its angle (it used to take the pointer's x whatever the path).
    if (dragging.current === 'line') pv('spectra', { x: scanPosAt(cfg.spectra.path ?? 0, x, y) })
    else if (dragging.current === 'fline') pv('filter', { x: scanPosAt(cfg.filter.path ?? 0, x, y) })
    else if (dragging.current === 'orbit') pv('orbit', { cx: clampN(x - gr.dx - gr.sx, 0, 1), cy: clampN(y - gr.dy - gr.sy, 0, 1) })
    else if (dragging.current === 'radius') {
      const r = clampN(Math.hypot(x - (lp.orbitX ?? cfg.orbit.cx), y - (lp.orbitY ?? cfg.orbit.cy)), 0.02, 0.5)
      pv('orbit', { rx: r, ry: r })
    } else if (dragging.current === 'rect') {
      pv('raster', {
        rx: clampN(x - gr.dx - gr.sx, 0, 1 - cfg.raster.rw),
        ry: clampN(y - gr.dy - gr.sy, 0, 1 - cfg.raster.rh)
      })
    } else if (dragging.current === 'rectsize') {
      pv('raster', {
        rw: clampN(x + gr.dx - (lp.rasterX ?? cfg.raster.rx) - gr.sx, 0.04, 1 - cfg.raster.rx),
        rh: clampN(y + gr.dy - (lp.rasterY ?? cfg.raster.ry) - gr.sy, 0.03, 1 - cfg.raster.ry)
      })
    }
  }
  const endDrag = (): void => { dragging.current = null }

  const fmtHz = (v: number): string => (v >= 100 ? v.toFixed(0) : v.toFixed(1)) + 'Hz'
  const fmtNote = (n: number): string => `${NOTE_NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-bg">
      {/* Header : wraps gracefully on a narrow window instead of pushing controls off. */}
      <div
        className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b border-border px-3 py-2"
        // right-click : make its state persistent, set it in every scene (sonifyPin.ts)
        onContextMenu={(e) => {
          if (e.target !== e.currentTarget && (e.target as HTMLElement).closest('input, select, textarea')) return
          e.preventDefault()
          setPinMenu({ x: e.clientX, y: e.clientY })
        }}
      >
        <span className="text-[13px] font-semibold" title="Right-click the bar : make Sonify's state persistent (scenes leave it as it is), or set it in every scene">Sonify</span>
        {soniPinned && (
          <button
            onClick={() => useStore.getState().togglePin(SONIFY_PIN)}
            className="rounded px-1.5 py-0.5 font-mono text-[10px] ring-1"
            style={{ color: 'rgb(var(--c-pin))', boxShadow: 'inset 0 0 0 1px rgb(var(--c-pin) / 0.7)', background: 'rgb(var(--c-pin) / 0.1)' }}
            title="Persistent : no scene recall, the sequencer or the scene pad changes Sonify (a hand on it still does). Click : let scenes change it again"
          >
            ● persistent
          </button>
        )}
        {pinMenu && <ContextMenu x={pinMenu.x} y={pinMenu.y} items={sonifyPinItems(soniPinned)} onClose={() => setPinMenu(null)} />}
        <button
          onClick={() => {
            const comp = useStore.getState().composition
            setSonify(suggestSonify(comp, cfg))
          }}
          className="rounded px-2 py-0.5 font-mono text-[11px] text-muted ring-1 ring-border transition-colors hover:text-accent hover:ring-accent/60"
          title="Auto-voice : read the session's registers and pick the fitting voices : glitch → Raster, motion → Flow, feedback → Orbit, line-work → Spectra, scan → Transmission, atmosphere → Filter, machine marks → Signal. The strongest voice taps the layer that earned it. Your key, gains and probes are kept."
        >
          ✨ auto
        </button>
        <DiceButton
          diceKey="rand:sonify"
          onRoll={diceWhole}
          menuItems={sonifyPinItems(soniPinned)}
          className="rounded px-2 py-0.5 font-mono text-[11px] text-muted ring-1 ring-border transition-colors hover:text-accent hover:ring-accent/60"
          title="Randomize the whole Sonify patch : 2–3 voices, their params, a key/octave, maybe an FX tail (your on/off + output are kept) · MIDI-learnable"
        >
          🎲
        </DiceButton>
        <button
          onClick={resetDefault}
          className="relative rounded px-2 py-0.5 font-mono text-[11px] text-muted ring-1 ring-border transition-colors hover:text-accent hover:ring-accent/60"
          title="Reset every Sonify voice / FX / mixer setting back to the defaults (keeps sound on/off, the output device and the room EQ)"
        >
          ↺
          <Blink />
        </button>
        {/* Presets */}
        <div className="flex items-center gap-1">
          <input
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="preset"
            spellCheck={false}
            className="input h-[22px] w-14 px-1.5 text-[10px]"
            title="Name for saving the current Sonify patch"
          />
          <button onClick={savePreset} className="rounded px-1.5 py-0.5 font-mono text-[10px] text-muted ring-1 ring-border hover:text-accent hover:ring-accent/60" title="Save the current Sonify patch under this name">save</button>
          <select
            className="input select-compact max-w-[96px] text-[10px]"
            value=""
            onChange={(e) => { if (e.target.value) loadPreset(e.target.value) }}
            title="Load a saved Sonify preset"
          >
            <option value="">load…</option>
            {presetList.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          {presetName && presetList.includes(presetName) && (
            <button onClick={() => delPreset(presetName)} className="rounded px-1 py-0.5 text-[10px] text-muted hover:text-red-400" title={`Delete preset "${presetName}"`}>🗑</button>
          )}
        </div>
        <button
          onClick={() => patch({ on: !cfg.on })}
          className={`rounded px-2 py-0.5 font-mono text-[11px] transition-colors ${
            cfg.on ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted hover:text-text'
          }`}
          title="Sound engine on/off (the image keeps rendering either way)"
        >
          {cfg.on ? '◉ sound on' : '○ sound off'}
        </button>
        {/* Voices ↔ Mixer view */}
        <div className="flex overflow-hidden rounded ring-1 ring-border font-mono text-[10px]">
          <button onClick={() => setView('voices')} className={`px-2 py-0.5 transition-colors ${view === 'voices' ? 'bg-accent/20 text-accent' : 'text-muted hover:text-text'}`} title="Per-voice parameter strips">voices</button>
          <button onClick={() => setView('mixer')} className={`px-2 py-0.5 transition-colors ${view === 'mixer' ? 'bg-accent/20 text-accent' : 'text-muted hover:text-text'}`} title="Mixer : per-voice volume + HP/LP filter, and the FX-tail mix">▤ mixer</button>
          <button onClick={() => setView('seq')} className={`px-2 py-0.5 transition-colors ${view === 'seq' ? 'bg-accent/20 text-accent' : 'text-muted hover:text-text'}`} title="Sequencers : the effects sequencer (Sonify presets and voices over time) and the key sequencer (the root and scale over time)">▸ seq</button>
          <button onClick={() => setView('space')} className={`px-2 py-0.5 transition-colors ${view === 'space' ? 'bg-accent/20 text-accent' : 'text-muted hover:text-text'}`} title="Space : the voices placed in the room, on a speaker layout or as objects for a renderer (SpatGRIS, ADM-OSC)">◎ space</button>
        </div>
        {/* Master + meter */}
        <span className="font-mono text-[9px] uppercase text-muted">master</span>
        <span className="relative flex shrink-0">
          <MidiLearnOverlay id="sonify:master" />
          <input
            type="range" min={0} max={1} step={0.01} value={cfg.master}
            onChange={(e) => patch({ master: Number(e.target.value) })}
            onDoubleClick={() => patch({ master: 0.8 })}
            className="w-20 accent-accent"
            title={`Master gain ${cfg.master.toFixed(2)} : double-click resets to 0.80 (a peak limiter always guards the output)`}
          />
        </span>
        <span className="w-7 shrink-0 text-right font-mono text-[9px] text-muted">{cfg.master.toFixed(2)}</span>
        <div className="flex shrink-0 items-center gap-1" title={`Output level after the master and the limiter, per channel (L above, R below) : the bar is the average (RMS) level, the tick the peak, on a dB scale from -54 to 0 (lines at -36, -18, -6 dB). Yellow above -9 dB, orange while the limiter works (it holds the peak under -1 dB).${spaceOn ? ' Space is on : this is the stereo mix before Space. The output carries what Space makes of it (the line beside says on which channels).' : ''}`}>
          <div ref={meterRef} className="relative flex h-[9px] w-[72px] flex-col justify-between overflow-hidden rounded-sm bg-panel3">
            {[0, 1].map((c) => (
              <div key={c} className="relative h-[4px] w-full">
                <div data-m={`b${c}`} className="absolute inset-y-0 left-0 w-0" />
                <div data-m={`t${c}`} className="absolute inset-y-0 w-[2px] opacity-0" />
              </div>
            ))}
            {[-36, -18, -6].map((db) => (
              <div key={db} className="pointer-events-none absolute inset-y-0 w-px bg-black/50" style={{ left: `${(meterX(db) * 100).toFixed(1)}%` }} />
            ))}
          </div>
          <span data-m="db" className="w-6 text-right font-mono text-[9px] tabular-nums text-muted">-∞</span>
        </div>
        {/* Space on : where the sound really goes (the meter reads the mix before it) */}
        <SpaceOutLine variant="bar" onOpen={() => setView('space')} />
        {/* Quantizer */}
        <span className="font-mono text-[9px] uppercase text-muted">key</span>
        <select
          className="input select-compact text-[10px]"
          value={cfg.root}
          onChange={(e) => patch({ root: Number(e.target.value) })}
          title="Quantizer root note"
        >
          {NOTE_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}
        </select>
        <select
          className="input select-compact text-[10px]"
          value={cfg.rootOct ?? 3}
          onChange={(e) => patch({ rootOct: Number(e.target.value) })}
          title="Root octave : transpose the whole quantizer up/down (3 = default)"
        >
          {[1, 2, 3, 4, 5, 6].map((o) => <option key={o} value={o}>oct {o}</option>)}
        </select>
        <select
          className="input select-compact text-[10px]"
          value={cfg.scale}
          onChange={(e) => patch({ scale: e.target.value as SoniConfig['scale'] })}
          title={`Quantizer scale : ${SCALE_LABEL[cfg.scale] ?? cfg.scale} (each voice can snap to it or run free)`}
        >
          {SCALE_ORDER.map((s) => <option key={s} value={s} title={SCALE_LABEL[s]}>{SCALE_SHORT[s]}</option>)}
        </select>
        {/* Output device (the same setting as Sonify's row in the Connect tab) */}
        <AudioOutputSelect
          className="input select-compact max-w-[150px] truncate text-[10px]"
          value={cfg.sinkId}
          onChange={(id) => patch({ sinkId: id })}
          title="Which output device Sonify plays to (also in the Connect tab)"
        />
        <div className="flex-1" />
        {/* (the "S / Esc closes" hint lives in the button's tooltip : the bar holds one row at 100 % down to a 1,400 px window) */}
        {/* In its own window (from the Sonify button's right-click menu) : back
            in over the instrument, or closed (S brings the window up). */}
        {inWindow && (
          <button onClick={() => setInWindow(false)} className="rounded px-2 py-0.5 text-[12px] text-muted hover:text-text" title="Back into the app : Sonify over the instrument again">⇲</button>
        )}
        <button onClick={() => setOpen(false)} className="rounded px-2 py-0.5 text-[12px] text-muted hover:text-text" title={inWindow ? 'Close this window' : 'Close (S or Esc)'}>✕</button>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Mirror + probes */}
        <div className="flex min-w-0 flex-1 flex-col p-3">
          <div
            ref={mirrorRef}
            className="relative min-h-0 flex-1 cursor-crosshair overflow-hidden rounded border border-border bg-black"
            style={{ touchAction: 'none' }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            title="Drag the probes : the Spectra and Filter scan lines (when held), the orbit center or its edge (radius), the Raster rect (its corner resizes)"
          >
            <div
              ref={pictureRef}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{ width: pic.w, height: pic.h }}
            >
              <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-fill" />
              <canvas
                ref={overlayRef}
                width={Math.max(1, Math.round(pic.w))} height={Math.max(1, Math.round(pic.h))}
                className="pointer-events-none absolute inset-0 h-full w-full"
              />
            </div>
          </div>
          {/* Taps */}
          <div className="mt-2 flex items-center gap-3">
            {([0, 1] as const).map((t) => (
              <div key={t} className="flex items-center gap-1.5">
                <span className="font-mono text-[9px] uppercase text-muted">tap {t === 0 ? 'A' : 'B'}</span>
                <select
                  className="input select-compact text-[10px]"
                  value={cfg.taps[t].kind === 'master' ? 'master' : `layer${cfg.taps[t].layer}`}
                  onChange={(e) => {
                    const v = e.target.value
                    const taps = [...cfg.taps] as SoniConfig['taps']
                    taps[t] = v === 'master' ? { kind: 'master', layer: 0 } : { kind: 'layer', layer: Number(v.slice(5)) }
                    patch({ taps })
                  }}
                  title="What this tap reads : the composited master output, or one layer's post-FX image"
                >
                  <option value="master">master output</option>
                  {[0, 1, 2, 3].map((l) => <option key={l} value={`layer${l}`}>layer {l + 1}</option>)}
                </select>
              </div>
            ))}
            <span className="min-w-0 flex-1 truncate text-[9px] text-muted">
              Voices listen to a tap; two taps keep readbacks cheap while letting voices sonify different images.
            </span>
          </div>
        </div>

        {/* Drag handle : resize the voice/mixer column (dragging left widens it). */}
        <div
          className="w-1 shrink-0 cursor-col-resize bg-border/60 transition-colors hover:bg-accent/60"
          style={{ touchAction: 'none' }}
          onPointerDown={(e) => {
            const startX = e.clientX
            const seq = view === 'seq'
            const startW = seq ? seqW : voiceW
            let last = startW
            const el = e.currentTarget
            el.setPointerCapture(e.pointerId)
            const move = (ev: PointerEvent): void => {
              last = seq
                ? Math.max(SEQ_W[0], Math.min(SEQ_W[1], startW + (startX - ev.clientX)))
                : Math.max(240, Math.min(640, startW + (startX - ev.clientX)))
              if (seq) setSeqW(last)
              else setVoiceW(last)
            }
            const up = (): void => {
              el.removeEventListener('pointermove', move)
              el.removeEventListener('pointerup', up)
              el.removeEventListener('pointercancel', up)
              if (seq) seqW0.current = last
              localStorage.setItem(seq ? 'opsia.soniSeqW' : 'opsia.soniVoiceW', String(Math.round(last)))
            }
            el.addEventListener('pointermove', move)
            el.addEventListener('pointerup', up)
            el.addEventListener('pointercancel', up)
          }}
          title="Drag to resize the column (the sequencers keep their own width)"
        />
        {/* Voice strips : dimmed while the master engine is OFF, so the green
            "● on" pills don't read as live sound (still fully editable). */}
        <aside
          style={{ width: colW }}
          className={`flex shrink-0 flex-col gap-2 overflow-y-auto border-l border-border bg-panel px-3 py-2 transition-opacity ${
            cfg.on ? '' : 'opacity-[0.65]'
          }`}
        >
          {view === 'mixer' && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5 px-2">
                {!mixNarrow && <span className="w-[104px] shrink-0" />}
                <span className="flex-1 font-mono text-[9px] uppercase text-muted" title="Each voice's volume (double-click : its default)">volume</span>
                <span className="flex-1 font-mono text-[9px] uppercase text-muted" title="Each voice's DJ filter : left of the middle a low-pass, right a high-pass, the middle is off (double-click : off)">filter</span>
              </div>
              {VOICE_ORDER.map((i) => {
                const k = VOICE_KEYS[i]
                const vv = cfg[k]
                const fx = cfg.mixFilter?.[i] ?? 0.5
                return (
                  <section key={k} title={voiceIdle(k) ?? undefined} style={{ borderLeftWidth: 2, borderLeftColor: soniVoiceColor(i) }} className={`flex min-w-0 ${mixNarrow ? 'flex-wrap gap-y-1' : ''} items-center gap-1.5 rounded border px-2 py-1 transition-colors ${vv.on ? 'border-accent/40 bg-panel2' : 'border-border bg-panel2/40'} ${voiceIdle(k) ? 'opacity-45' : ''}`}>
                    <span className="relative flex shrink-0">
                      <MidiLearnOverlay id={`sonify:voice:${i}`} />
                      <button onClick={() => pv(k, { on: !vv.on })} className={`${pill(vv.on)} w-[22px] px-0 text-center`} title={vv.on ? 'on' : 'off'}>
                        {vv.on ? '●' : '○'}
                      </button>
                    </span>
                    <span className={`${mixNarrow ? 'min-w-0 flex-1 basis-[50%]' : 'w-[74px] shrink-0'} truncate text-[11px] font-semibold ${vv.on ? '' : 'text-muted'}`}>{VOICE_NAMES[i]}</span>
                    <input type="range" min={0} max={1} step={0.01} value={vv.gain} onChange={(e) => pv(k, { gain: Number(e.target.value) })} onDoubleClick={() => pv(k, { gain: defaultSoniConfig()[k].gain })} className={`min-w-0 flex-1 accent-accent ${mixNarrow ? 'order-last basis-[45%]' : ''}`} title={`Volume ${vv.gain.toFixed(2)} (double-click = the voice's default)`} />
                    <input type="range" min={0} max={1} step={0.01} value={fx} onChange={(e) => setMixFilter(i, Number(e.target.value))} onDoubleClick={() => setMixFilter(i, 0.5)} className={`min-w-0 flex-1 accent-accent2 ${mixNarrow ? 'order-last basis-[45%]' : ''}`} title={`Filter : ${filterTag(fx)} (double-click = off)`} />
                    <span className={`w-6 shrink-0 text-right font-mono text-[9px] ${fx === 0.5 ? 'text-muted' : 'text-accent2'}`}>{filterTag(fx)}</span>
                  </section>
                )
              })}
              <Shell
                title="FX tail"
                hint="The delay and the reverb every voice shares : how much of the mix feeds them, and how loud each one is."
                on={cfg.fx.send > 0}
                open
                edge={SONI_TAIL.color}
              >
                <Slider label="send" value={cfg.fx.send} min={0} max={1} neutral={0.05} onChange={(v) => pfx({ send: v })} title="How much of the whole Sonify mix feeds the shared delay and reverb (the FX tail)" />
                <Slider label="delay" value={cfg.fx.dlyMix} min={0} max={1} neutral={0.35} onChange={(v) => pfx({ dlyMix: v })} title="How loud the delay is in the FX tail" />
                <Slider label="reverb" value={cfg.fx.rvMix} min={0} max={1} neutral={0.6} onChange={(v) => pfx({ rvMix: v })} title="How loud the reverb is in the FX tail" />
              </Shell>
              <p className="px-1 font-mono text-[9px] leading-tight text-muted">
                The output EQ and the glue are in the audio tab (A), Audio section : they shape
                everything that leaves, Sonify and the Audio Layer.
              </p>
            </div>
          )}
          {/* The sequencers have their own view (they used to sit under the mixer). */}
          {view === 'space' && <SpacePanel chip={(p) => chip(p)} assign={assign} renderAssign={(p) => <SonifyAssign param={p} />} />}
          {view === 'seq' && (
            <div className="flex flex-col gap-2.5">
              <SonifySequencer presets={presetList} onWidth={onSeqWidth} />
              <SonifyKeySequencer onWidth={onSeqWidth} chip={(p) => chip(p)} assignBox={assignBox} />
            </div>
          )}
          {view === 'voices' && (() => {
            // Every voice's card by its stored index : SONI_GROUPS (soniGroups.ts)
            // places them, in the order and the colors every list of the voices uses.
            const card: Record<number, ReactNode> = {
              0: (
                <VoiceShell
                  title="Spectra" on={cfg.spectra.on}
                  hint="The frame as a spectrogram : vertical position → pitch, brightness → loudness; the sweep plays the image like a score, along a reading path."
                  onToggle={() => pv('spectra', { on: !cfg.spectra.on })}
                  onDice={() => diceVoice('spectra')}
                >
                  <TapSelect cfg={cfg} voice={cfg.spectra} onChange={(tap) => pv('spectra', { tap })} />
                  <Row label="sweep">
                    <button
                      onClick={() => pv('spectra', { sweepOn: !cfg.spectra.sweepOn })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.spectra.sweepOn ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="Sweep the scan column across the frame, or hold it still (drag the line on the mirror)"
                    >{cfg.spectra.sweepOn ? 'sweeping' : 'held'}</button>
                    <button
                      onClick={() => pv('spectra', { sync: !cfg.spectra.sync })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.spectra.sync ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title={`Sync the sweep to the tempo (one sweep per bar @ ${bpm} BPM)`}
                    >sync</button>
                    <span className="ml-auto" />
                    {chip('spectraX', cfg.spectra.sweepOn)}
                  </Row>
                  {assignBox('spectraX')}
                  {!cfg.spectra.sync && cfg.spectra.sweepOn && (
                    <Slider label="rate" value={cfg.spectra.sweepHz} min={0.02} max={4} neutral={0.25} fmt={(v) => v.toFixed(2) + 'Hz'} onChange={(v) => pv('spectra', { sweepHz: v })} mod={chip('spectraSweep')} title="How fast the scan line sweeps across the frame (sweeps per second)" />
                  )}
                  <Row label="path">
                    <select
                      className="input select-compact min-w-0 flex-1 text-[10px]"
                      value={cfg.spectra.path ?? 0}
                      onChange={(e) => pv('spectra', { path: Number(e.target.value) })}
                      title="Reading path : how the scan traverses the frame, as a column swept across, a row swept down, a rotating ray, or a spiral"
                    >
                      <option value={0}>horizontal →</option>
                      <option value={1}>vertical ↓</option>
                      <option value={2}>radial ⟳</option>
                      <option value={3}>spiral</option>
                    </select>
                  </Row>
                  {cfg.spectra.sweepOn && (
                    <Slider label="pace" value={cfg.spectra.pace ?? 0} min={0} max={0.95} neutral={0} onChange={(v) => pv('spectra', { pace: v })} title="Breathing pace : the sweep slows at the edges and rushes the middle (0 = even)" />
                  )}
                  <Slider label="contrast" value={cfg.spectra.gamma} min={0.5} max={4} neutral={1.8} onChange={(v) => pv('spectra', { gamma: v })} mod={chip('spectraGamma')} title="Brightness contrast : higher lets only the brightest parts of the picture sing, lower lets the dim parts in too" />
                  <Slider label="breath" value={cfg.spectra.breath ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('spectra', { breath: v })} mod={chip('spectraBreath')} title="The sweep breathes : it slows near the frame's edges and rushes through the middle (0 = an even sweep)" />
                  <Row label="range" fit={184}>
                    <select className="input select-compact text-[10px]" value={cfg.spectra.loOct} onChange={(e) => pv('spectra', { loOct: Math.min(Number(e.target.value), cfg.spectra.hiOct - 1) })} title="Lowest octave">
                      {[0, 1, 2, 3, 4].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                    <span className="text-[9px] text-muted">→</span>
                    <select className="input select-compact text-[10px]" value={cfg.spectra.hiOct} onChange={(e) => pv('spectra', { hiOct: Math.max(Number(e.target.value), cfg.spectra.loOct + 1) })} title="Highest octave">
                      {[4, 5, 6, 7, 8].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                    <button
                      onClick={() => pv('spectra', { quantize: !cfg.spectra.quantize })}
                      className={`ml-auto rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.spectra.quantize ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="Snap the partial rows onto the key/scale, or spread them freely"
                    >♪ scale</button>
                  </Row>
                  <Slider label="gain" value={cfg.spectra.gain} min={0} max={1} neutral={0.5} onChange={(v) => pv('spectra', { gain: v })} mod={chip('spectraGain')} title="How loud the Spectra voice is (before its mixer channel)" />
                  <Slider label="pan" value={cfg.spectra.pan} min={-1} max={1} neutral={0} onChange={(v) => pv('spectra', { pan: v })} title="Places the Spectra voice left (-1) or right (+1)" />
                </VoiceShell>
              ),
              1: (
                <VoiceShell
                  title="Orbit" on={cfg.orbit.on}
                  hint="The image itself is the oscillator : an orbit reads pixels at audio rate; drag the orbit to mutate the timbre live (wave terrain)."
                  onToggle={() => pv('orbit', { on: !cfg.orbit.on })}
                  onDice={() => diceVoice('orbit')}
                >
                  <TapSelect cfg={cfg} voice={cfg.orbit} onChange={(tap) => pv('orbit', { tap })} />
                  <Row label="pitch">
                    {cfg.orbit.quantize ? (
                      <input
                        type="range" min={24} max={72} step={1} value={cfg.orbit.note}
                        onChange={(e) => pv('orbit', { note: Number(e.target.value) })}
                        className="min-w-0 flex-1 accent-accent"
                        title={`Note ${fmtNote(cfg.orbit.note)} (snapped to the key)`}
                      />
                    ) : (
                      <input
                        type="range" min={0} max={1} step={0.001}
                        value={Math.log(cfg.orbit.freq / 30) / Math.log(2000 / 30)}
                        onChange={(e) => pv('orbit', { freq: 30 * Math.pow(2000 / 30, Number(e.target.value)) })}
                        className="min-w-0 flex-1 accent-accent"
                        title={`Free frequency ${fmtHz(cfg.orbit.freq)}`}
                      />
                    )}
                    <span className="w-10 shrink-0 text-right font-mono text-[9px] text-muted">
                      {cfg.orbit.quantize ? fmtNote(cfg.orbit.note) : fmtHz(cfg.orbit.freq)}
                    </span>
                    <button
                      onClick={() => pv('orbit', { quantize: !cfg.orbit.quantize })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.orbit.quantize ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="Snap the orbit pitch to the key/scale, or run free Hz"
                    >♪</button>
                  </Row>
                  <Row label="shape">
                    <select
                      className="input select-compact min-w-0 flex-1 text-[10px]"
                      value={cfg.orbit.ratio}
                      onChange={(e) => pv('orbit', { ratio: Number(e.target.value) })}
                      title="Orbit shape : the x:y frequency ratio (1 = ellipse, others = Lissajous)"
                    >
                      <option value={1}>circle 1:1</option>
                      <option value={2}>lissajous 1:2</option>
                      <option value={1.5}>lissajous 2:3</option>
                      <option value={1.3333333}>lissajous 3:4</option>
                      <option value={3}>lissajous 1:3</option>
                    </select>
                  </Row>
                  <Slider label="radius" value={cfg.orbit.rx} min={0.02} max={0.5} neutral={0.25} onChange={(v) => pv('orbit', { rx: v, ry: v })} title="The size of the orbit that reads the picture as a waveform : bigger reads more of the frame, a richer timbre" />
                  <Slider label="drive" value={cfg.orbit.drive} min={0.2} max={4} neutral={1} onChange={(v) => pv('orbit', { drive: v })} mod={chip('orbitDrive')} title="Pushes the waveform read off the picture into a soft clip : warmer, then grittier" />
                  <Slider label="smooth" value={cfg.orbit.smooth} min={0} max={1} neutral={0.5} onChange={(v) => pv('orbit', { smooth: v })} mod={chip('orbitSmooth')} title="Smooths the waveform read off the picture : 0 = raw and buzzy, 1 = round and soft" />
                  <Slider label="gain" value={cfg.orbit.gain} min={0} max={1} neutral={0.5} onChange={(v) => pv('orbit', { gain: v })} title="How loud the Orbit voice is (before its mixer channel)" />
                  <Slider label="pan" value={cfg.orbit.pan} min={-1} max={1} neutral={0} onChange={(v) => pv('orbit', { pan: v })} title="Places the Orbit voice left (-1) or right (+1)" />
                </VoiceShell>
              ),
              2: (
                <VoiceShell
                  title="Flow" on={cfg.flow.on}
                  hint="Whatever MOVES sings : each moving region fires a grain, panned where it is; color tints each grain."
                  onToggle={() => pv('flow', { on: !cfg.flow.on })}
                  onDice={() => diceVoice('flow')}
                >
                  <TapSelect cfg={cfg} voice={cfg.flow} onChange={(tap) => pv('flow', { tap })} />
                  <Slider label="sense" value={cfg.flow.sense} min={0} max={1} neutral={0.4} onChange={(v) => pv('flow', { sense: v })} title="How little motion it takes to fire a grain : higher hears smaller movements" />
                  <Slider label="density" value={cfg.flow.density} min={0} max={1} neutral={0.5} onChange={(v) => pv('flow', { density: v })} title="How many grains can sound at once : sparse drops to a dense cloud" />
                  <Slider label="grain" value={cfg.flow.dur} min={0.02} max={0.4} neutral={0.09} fmt={(v) => Math.round(v * 1000) + 'ms'} onChange={(v) => pv('flow', { dur: v })} mod={chip('flowDur')} title="How long each grain lasts" />
                  <Slider label="breath" value={cfg.flow.noise} min={0} max={1} neutral={0.15} onChange={(v) => pv('flow', { noise: v })} title="Breath in each grain : a little noise blended into its tone" />
                  <Slider label="color" value={cfg.flow.colour ?? 0.6} min={0} max={1} neutral={0.6} onChange={(v) => pv('flow', { colour: v })} mod={chip('flowColour')} title="Color → grain timbre : saturation brightens each grain, hue tints it (warm = rounder body, cool = shimmer)" />
                  <Row label="range" fit={184}>
                    <select className="input select-compact text-[10px]" value={cfg.flow.loOct} onChange={(e) => pv('flow', { loOct: Math.min(Number(e.target.value), cfg.flow.hiOct - 1) })} title="Lowest octave">
                      {[1, 2, 3, 4].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                    <span className="text-[9px] text-muted">→</span>
                    <select className="input select-compact text-[10px]" value={cfg.flow.hiOct} onChange={(e) => pv('flow', { hiOct: Math.max(Number(e.target.value), cfg.flow.loOct + 1) })} title="Highest octave">
                      {[4, 5, 6, 7].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                    <button
                      onClick={() => pv('flow', { quantize: !cfg.flow.quantize })}
                      className={`ml-auto rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.flow.quantize ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="Grains land on scale notes (a rain of pitches) or free frequencies"
                    >♪ scale</button>
                  </Row>
                  <Slider label="gain" value={cfg.flow.gain} min={0} max={1} neutral={0.6} onChange={(v) => pv('flow', { gain: v })} title="How loud the Flow voice is (before its mixer channel)" />
                  <Slider label="pan" value={cfg.flow.pan} min={-1} max={1} neutral={0} onChange={(v) => pv('flow', { pan: v })} title="Shifts every grain left or right of where it moves" />
                </VoiceShell>
              ),
              3: (
                <VoiceShell
                  title="Events" on={cfg.events.on}
                  hint="Edges & motion struck as discrete notes : pitch from height, velocity from strength, highs decaying sooner."
                  onToggle={() => pv('events', { on: !cfg.events.on })}
                  onDice={() => diceVoice('events')}
                >
                  <TapSelect cfg={cfg} voice={cfg.events} onChange={(tap) => pv('events', { tap })} />
                  <Row label="trigger" fit={144}>
                    {(['spatial', 'motion', 'blend'] as const).map((mo) => (
                      <button
                        key={mo}
                        onClick={() => pv('events', { mode: mo })}
                        className={`flex-1 rounded px-1.5 py-0.5 font-mono text-[9px] transition-colors ${
                          cfg.events.mode === mo ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted hover:text-text'
                        }`}
                        title={
                          mo === 'spatial'
                            ? 'Edges / strokes (Sobel) : fires on contours, works on a still image'
                            : mo === 'motion'
                              ? 'Frame difference : only what MOVES fires a note'
                              : 'Both : a moving edge is the strongest, so it dominates'
                        }
                      >{mo}</button>
                    ))}
                  </Row>
                  <Slider label="sense" value={cfg.events.sense} min={0} max={1} neutral={0.5} onChange={(v) => pv('events', { sense: v })} title="How strong an edge or a movement must be to strike a note : higher strikes more of them" />
                  <Slider label="density" value={cfg.events.density} min={0} max={1} neutral={0.4} onChange={(v) => pv('events', { density: v })} title="How many notes it may strike per second" />
                  <Slider label="decay" value={cfg.events.decay} min={0} max={1} neutral={0.35} fmt={(v) => Math.round((0.05 + v * 2.45) * 1000) + 'ms'} onChange={(v) => pv('events', { decay: v })} mod={chip('eventsDecay')} title="How long each struck note rings" />
                  <Slider label="highs↓" value={cfg.events.highs} min={0} max={1} neutral={0.6} onChange={(v) => pv('events', { highs: v })} title="High notes die away sooner, like a struck string (0 = every note rings as long)" />
                  <Row label="wave">
                    <select
                      className="input select-compact min-w-0 flex-1 text-[10px]"
                      value={cfg.events.wave}
                      onChange={(e) => pv('events', { wave: Number(e.target.value) })}
                      title="Oscillator shape for the notes"
                    >
                      <option value={0}>sine</option>
                      <option value={1}>triangle</option>
                      <option value={2}>saw</option>
                      <option value={3}>square</option>
                    </select>
                  </Row>
                  <Row label="range" fit={184}>
                    <select className="input select-compact text-[10px]" value={cfg.events.loOct} onChange={(e) => pv('events', { loOct: Math.min(Number(e.target.value), cfg.events.hiOct - 1) })} title="Lowest octave">
                      {[1, 2, 3, 4].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                    <span className="text-[9px] text-muted">→</span>
                    <select className="input select-compact text-[10px]" value={cfg.events.hiOct} onChange={(e) => pv('events', { hiOct: Math.max(Number(e.target.value), cfg.events.loOct + 1) })} title="Highest octave">
                      {[4, 5, 6, 7].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                    <button
                      onClick={() => pv('events', { quantize: !cfg.events.quantize })}
                      className={`ml-auto rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.events.quantize ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="Notes land on scale degrees or free frequencies"
                    >♪ scale</button>
                  </Row>
                  <Slider label="gain" value={cfg.events.gain} min={0} max={1} neutral={0.6} onChange={(v) => pv('events', { gain: v })} title="How loud the Events voice is (before its mixer channel)" />
                  <Slider label="pan" value={cfg.events.pan} min={-1} max={1} neutral={0} onChange={(v) => pv('events', { pan: v })} title="Places the Events voice left (-1) or right (+1)" />
                </VoiceShell>
              ),
              4: (
                <VoiceShell
                  title="Raster" on={cfg.raster.on}
                  hint="Audification : the probe rect read raw, row-major, as the waveform itself, so edges buzz, gradients hum, glitch ticks (raster scanning)."
                  onToggle={() => pv('raster', { on: !cfg.raster.on })}
                  onDice={() => diceVoice('raster')}
                >
                  <TapSelect cfg={cfg} voice={cfg.raster} onChange={(tap) => pv('raster', { tap })} />
                  <Row label="pitch" fit={138}>
                    {cfg.raster.quantize ? (
                      <input
                        type="range" min={24} max={72} step={1} value={cfg.raster.note}
                        onChange={(e) => pv('raster', { note: Number(e.target.value) })}
                        className="min-w-0 flex-1 accent-accent"
                        title={`Note ${fmtNote(cfg.raster.note)} : one full scan of the rect = the period`}
                      />
                    ) : (
                      <input
                        type="range" min={0} max={1} step={0.001}
                        value={Math.log(cfg.raster.freq / 20) / Math.log(1000 / 20)}
                        onChange={(e) => pv('raster', { freq: 20 * Math.pow(1000 / 20, Number(e.target.value)) })}
                        className="min-w-0 flex-1 accent-accent"
                        title={`Free frequency ${fmtHz(cfg.raster.freq)}`}
                      />
                    )}
                    <span className="w-10 shrink-0 text-right font-mono text-[9px] text-muted">
                      {cfg.raster.quantize ? fmtNote(cfg.raster.note) : fmtHz(cfg.raster.freq)}
                    </span>
                    <button
                      onClick={() => pv('raster', { quantize: !cfg.raster.quantize })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.raster.quantize ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="Snap the scan pitch to the key/scale, or run free Hz"
                    >&#9834;</button>
                    {chip('rasterPitch')}
                  </Row>
                  {assignBox('rasterPitch')}
                  <Row label="rect">
                    <span className="font-mono text-[9px] text-muted">x</span>{chip('rasterX')}
                    <span className="font-mono text-[9px] text-muted">y</span>{chip('rasterY')}
                    <span className="font-mono text-[9px] text-muted">w</span>{chip('rasterW')}
                    <span className="font-mono text-[9px] text-muted">h</span>{chip('rasterH')}
                  </Row>
                  {assignBox('rasterX', 'rasterY', 'rasterW', 'rasterH')}
                  <Slider label="smooth" value={cfg.raster.smooth} min={0} max={1} neutral={0} onChange={(v) => pv('raster', { smooth: v })} mod={chip('rasterSmooth')} title="Rounds the scanned waveform : 0 = the hard, aliased digital register, higher = softer" />
                  <Slider
                    label="tone" value={cfg.raster.tone ?? 0.6} min={0} max={1} neutral={0.6}
                    fmt={(v) => (v >= 0.99 ? 'open' : Math.round(300 * Math.pow(8000 / 300, v)) + 'Hz')}
                    onChange={(v) => pv('raster', { tone: v })} mod={chip('rasterTone')}
                    title="A low-pass on the scanned waveform, 300 Hz to 8 kHz : darker to brighter (fully up = open, the raw buzz)"
                  />
                  <Slider label="gain" value={cfg.raster.gain} min={0} max={1} neutral={0.4} onChange={(v) => pv('raster', { gain: v })} title="How loud the Raster voice is (before its mixer channel)" />
                  <Slider label="pan" value={cfg.raster.pan} min={-1} max={1} neutral={0} onChange={(v) => pv('raster', { pan: v })} title="Places the Raster voice left (-1) or right (+1)" />
                  <p className="text-[9px] leading-tight text-muted">Drag the green rect (corner resizes). The rect IS the waveform : edges buzz, gradients hum, datamosh blocks tick. Smooth 0 = the hard aliased register.</p>
                </VoiceShell>
              ),
              5: (
                <VoiceShell
                  title="Transmission" on={cfg.sstv.on}
                  hint="The SSTV register : the image scanned line by line as a monophonic FM voice, the 1200Hz sync tick as a metronome."
                  onToggle={() => pv('sstv', { on: !cfg.sstv.on })}
                  onDice={() => diceVoice('sstv')}
                >
                  <TapSelect cfg={cfg} voice={cfg.sstv} onChange={(tap) => pv('sstv', { tap })} />
                  <Row label="lines" fit={154}>
                    {!cfg.sstv.sync && (
                      <input
                        type="range" min={1} max={60} step={0.5} value={cfg.sstv.lineHz}
                        onChange={(e) => pv('sstv', { lineHz: Number(e.target.value) })}
                        className="min-w-0 flex-1 accent-accent"
                        title={`Scan rate ${cfg.sstv.lineHz.toFixed(1)} lines/s : the melody is the image rows`}
                      />
                    )}
                    {!cfg.sstv.sync && (
                      <LiveNum liveKey={modTargetKey({ kind: 'sonify', param: 'sstvLine' })} value={cfg.sstv.lineHz} fmt={(v) => `${v.toFixed(1)}/s`} className="w-10 shrink-0 text-right font-mono text-[9px] text-muted" />
                    )}
                    {!cfg.sstv.sync && chip('sstvLine')}
                    <button
                      onClick={() => pv('sstv', { sync: !cfg.sstv.sync })}
                      className={`${cfg.sstv.sync ? 'flex-1 ' : ''}rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.sstv.sync ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title={`Sync : one scan line per 16th note @ ${bpm} BPM (the sync tick becomes the clock)`}
                    >{cfg.sstv.sync ? `sync 1/16 @ ${bpm}` : 'sync'}</button>
                  </Row>
                  {assignBox('sstvLine')}
                  <Slider label="transpose" value={cfg.sstv.dev} min={0.25} max={2} neutral={1} fmt={(v) => v.toFixed(2) + 'x'} onChange={(v) => pv('sstv', { dev: v })} mod={chip('sstvDev')} title="Scales every frequency of the transmission : 1 = the real slow-scan TV pitches (black 1500 Hz to white 2300 Hz)" />
                  <Slider label="tick" value={cfg.sstv.syncLev} min={0} max={1} neutral={0.5} onChange={(v) => pv('sstv', { syncLev: v })} title="How loud the 1200 Hz sync tick is : the transmission's metronome between lines" />
                  <Slider label="gain" value={cfg.sstv.gain} min={0} max={1} neutral={0.4} onChange={(v) => pv('sstv', { gain: v })} title="How loud the Transmission voice is (before its mixer channel)" />
                  <Slider label="pan" value={cfg.sstv.pan} min={-1} max={1} neutral={0} onChange={(v) => pv('sstv', { pan: v })} title="Places the Transmission voice left (-1) or right (+1)" />
                </VoiceShell>
              ),
              6: (
                <VoiceShell
                  title="Filter" on={cfg.filter.on}
                  hint="Sonify without synthesizing : 48 band-pass filters gained by the image, playing noise or live line-in THROUGH the frame."
                  onToggle={() => pv('filter', { on: !cfg.filter.on })}
                  onDice={() => diceVoice('filter')}
                >
                  <TapSelect cfg={cfg} voice={cfg.filter} onChange={(tap) => pv('filter', { tap })} />
                  <Row label="source">
                    <button
                      onClick={() => pv('filter', { lineIn: false })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${!cfg.filter.lineIn ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="Internal noise through the image's bands (wide resonance = wind, narrow = flute)"
                    >noise</button>
                    <button
                      onClick={() => { sonifyEngine.armLineIn(); pv('filter', { lineIn: true, lineFrom: 'input' }) }}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.filter.lineIn && cfg.filter.lineFrom !== 'layer' ? (lineArmed ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel2 text-accent ring-1 ring-accent/50') : 'bg-panel3/60 text-muted'}`}
                      title={cfg.filter.lineIn && cfg.filter.lineFrom !== 'layer' && !lineArmed
                        ? 'Live line/mic input filtered by the frame : not open yet (a session, a scene, a preset or an undo never opens the microphone by itself). Click : open it'
                        : 'Live line/mic input filtered by the frame'}
                    >line-in</button>
                    <button
                      onClick={() => pv('filter', { lineIn: true, lineFrom: 'layer' })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.filter.lineIn && cfg.filter.lineFrom === 'layer' ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="The Audio Layer filtered by the frame : its slots mixed (to mono), before its own volume and mute, so a muted Audio Layer can play only through the filters. No microphone."
                    >AU</button>
                  </Row>
                  <Row label="sweep" fit={148}>
                    <button
                      onClick={() => pv('filter', { sweepOn: !cfg.filter.sweepOn })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.filter.sweepOn ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="Sweep the reading column, or hold it (drag the blue line)"
                    >{cfg.filter.sweepOn ? 'sweeping' : 'held'}</button>
                    {chip('filterX', cfg.filter.sweepOn)}
                    {cfg.filter.sweepOn && (
                      <input
                        type="range" min={0.02} max={4} step={0.01} value={cfg.filter.sweepHz}
                        onChange={(e) => pv('filter', { sweepHz: Number(e.target.value) })}
                        className="min-w-0 flex-1 accent-accent"
                        title={`Sweep rate ${cfg.filter.sweepHz.toFixed(2)}Hz`}
                      />
                    )}
                    {cfg.filter.sweepOn && chip('filterSweep')}
                  </Row>
                  {assignBox('filterX', 'filterSweep')}
                  <Row label="path">
                    <select
                      className="input select-compact min-w-0 flex-1 text-[10px]"
                      value={cfg.filter.path ?? 0}
                      onChange={(e) => pv('filter', { path: Number(e.target.value) })}
                      title="Reading path : how the band-scan traverses the frame"
                    >
                      <option value={0}>horizontal →</option>
                      <option value={1}>vertical ↓</option>
                      <option value={2}>radial ⟳</option>
                      <option value={3}>spiral</option>
                    </select>
                  </Row>
                  {cfg.filter.sweepOn && (
                    <Slider label="pace" value={cfg.filter.pace ?? 0} min={0} max={0.95} neutral={0} onChange={(v) => pv('filter', { pace: v })} title="Breathing pace : the sweep slows at the edges and rushes the middle (0 = even)" />
                  )}
                  <Slider label="resonance" value={cfg.filter.q} min={0} max={1} neutral={0.5} onChange={(v) => pv('filter', { q: v })} mod={chip('filterQ')} title="The bands' width : wide = wind, narrow = flute" />
                  <Slider label="noise" value={cfg.filter.noise} min={0} max={1} neutral={0.5} onChange={(v) => pv('filter', { noise: v })} title="How loud the noise played through the bands is (when the source is noise, not the line-in)" />
                  <Slider
                    label="loop" value={cfg.filter.loop ?? 0} min={0} max={1} neutral={0}
                    fmt={(v) => (v < 0.001 ? 'free' : Math.round(400 * Math.pow(0.0125, v)) + 'ms')}
                    onChange={(v) => pv('filter', { loop: v })}
                    title="0 = free noise (wind) · up = the same stretch of noise replayed : a few hundred ms flutters, a few ms buzzes"
                  />
                  <Slider label="contrast" value={cfg.filter.gamma} min={0.5} max={4} neutral={1.6} onChange={(v) => pv('filter', { gamma: v })} title="Brightness contrast of the bands : higher lets only the brightest parts of the picture through" />
                  <Row label="bands" fit={cfg.filter.quantize ? 184 : undefined}>
                    <button
                      onClick={() => pv('filter', { quantize: !cfg.filter.quantize })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.filter.quantize ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="Tune the 48 band centers to the key/scale (a resonant harmonic wash) or spread them freely"
                    >&#9834; scale</button>
                    {cfg.filter.quantize && (
                      <>
                        <select className="input select-compact ml-auto text-[10px]" value={cfg.filter.loOct} onChange={(e) => pv('filter', { loOct: Math.min(Number(e.target.value), cfg.filter.hiOct - 1) })} title="Lowest band octave">
                          {[0, 1, 2, 3, 4].map((o) => <option key={o} value={o}>oct {o}</option>)}
                        </select>
                        <span className="text-[9px] text-muted">→</span>
                        <select className="input select-compact text-[10px]" value={cfg.filter.hiOct} onChange={(e) => pv('filter', { hiOct: Math.max(Number(e.target.value), cfg.filter.loOct + 1) })} title="Highest band octave">
                          {[4, 5, 6, 7, 8].map((o) => <option key={o} value={o}>oct {o}</option>)}
                        </select>
                      </>
                    )}
                  </Row>
                  <Slider label="gain" value={cfg.filter.gain} min={0} max={1} neutral={0.6} onChange={(v) => pv('filter', { gain: v })} title="How loud the Filter voice is (before its mixer channel)" />
                  <Slider label="pan" value={cfg.filter.pan} min={-1} max={1} neutral={0} onChange={(v) => pv('filter', { pan: v })} title="Places the Filter voice left (-1) or right (+1)" />
                </VoiceShell>
              ),
              7: (
                <VoiceShell
                  title="Chord" on={cfg.chord.on}
                  hint="A scale-tuned bank following the frame brightness BANDS : a sustained chord that swells & fades, so a still image still sings."
                  onToggle={() => pv('chord', { on: !cfg.chord.on })}
                  onDice={() => diceVoice('chord')}
                >
                  <TapSelect cfg={cfg} voice={cfg.chord} onChange={(tap) => pv('chord', { tap })} />
                  <Slider label="voices" value={cfg.chord.voices} min={2} max={16} step={1} neutral={7} fmt={(v) => String(Math.round(v))} onChange={(v) => pv('chord', { voices: Math.round(v) })} mod={chip('chordVoices')} title="How many scale notes in the chord, spread over the range (modulated : the chord re-spreads at each new count)" />
                  <Row label="range">
                    <select className="input select-compact text-[10px]" value={cfg.chord.loOct} onChange={(e) => pv('chord', { loOct: Math.min(Number(e.target.value), cfg.chord.hiOct - 1) })} title="Lowest octave">
                      {[0, 1, 2, 3, 4].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                    <span className="text-[9px] text-muted">→</span>
                    <select className="input select-compact text-[10px]" value={cfg.chord.hiOct} onChange={(e) => pv('chord', { hiOct: Math.max(Number(e.target.value), cfg.chord.loOct + 1) })} title="Highest octave">
                      {[3, 4, 5, 6, 7, 8].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                  </Row>
                  <Slider label="swell" value={cfg.chord.attack} min={0.02} max={3} neutral={0.4} fmt={(v) => v.toFixed(2) + 's'} onChange={(v) => pv('chord', { attack: v })} mod={chip('chordAttack')} title="Attack : how slowly each note fades IN as its band brightens" />
                  <Slider label="fade" value={cfg.chord.release} min={0.05} max={6} neutral={0.8} fmt={(v) => v.toFixed(2) + 's'} onChange={(v) => pv('chord', { release: v })} title="Release : how slowly each note fades OUT as its band darkens" />
                  <Slider label="contrast" value={cfg.chord.gamma} min={0.5} max={4} neutral={1.6} onChange={(v) => pv('chord', { gamma: v })} title="Brightness contrast : higher keeps only the brightest bands' notes singing, lower lets the dim ones in" />
                  <Slider label="tone" value={cfg.chord.tone} min={0} max={1} neutral={0.3} onChange={(v) => pv('chord', { tone: v })} mod={chip('chordTone')} title="Sine → brighter (soft-clip harmonics)" />
                  <Slider label="spread" value={cfg.chord.spread} min={0} max={1} neutral={0.6} onChange={(v) => pv('chord', { spread: v })} mod={chip('chordSpread')} title="Stereo spread : the bass stays in the middle, the notes above fan out left and right, the highest widest" />
                  <Slider label="waves" value={cfg.chord.waves ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('chord', { waves: v })} mod={chip('chordWaves')} title="A sine of level travelling across the chord's notes : the held chord keeps moving inside (past 65 % it speeds up)" />
                  {(cfg.chord.waves ?? 0) > 0 && (
                    <RateRow label="rate" rate={cfg.chord.wavesRate ?? 0.4} sync={cfg.chord.wavesSync ?? 0} onRate={(v) => pv('chord', { wavesRate: v })} onSync={(v) => pv('chord', { wavesSync: v })} title="How fast the waves travel" />
                  )}
                  <Slider label="noise" value={cfg.chord.noise ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('chord', { noise: v })} mod={chip('chordNoise')} title="A smooth pink noise blended into the chord : a band of it on every note, swelling, fading and riding the waves with its note, so the noise breathes with the chord. 0 = the plain chord" />
                  {(cfg.chord.noise ?? 0) > 0 && (
                    <Slider label="air" value={cfg.chord.air ?? 0.4} min={0} max={1} neutral={0.4} onChange={(v) => pv('chord', { air: v })} mod={chip('chordAir')} title="How wide each note's noise band is : a narrow pitched breath around the note (0) to a wide pink wash (1)" />
                  )}
                  <Slider label="gain" value={cfg.chord.gain} min={0} max={1} neutral={0.6} onChange={(v) => pv('chord', { gain: v })} title="How loud the Chord voice is (before its mixer channel)" />
                  <Slider label="pan" value={cfg.chord.pan} min={-1} max={1} neutral={0} onChange={(v) => pv('chord', { pan: v })} title="Places the Chord voice left (-1) or right (+1)" />
                </VoiceShell>
              ),
              8: (
                <div className={`transition-opacity ${hasCollage ? '' : 'opacity-45'}`} title={hasCollage ? undefined : voiceIdle('collage') ?? undefined}>
                <VoiceShell
                  title="Collage" on={cfg.collage.on}
                  hint="The films of a Collage source, heard all at once in their own loops and speeds : each piece is panned by its place in the frame and rings through a harmonic resonator tuned to the key/scale, the center low, rising to the frame's edges in every direction (up to 64 pieces, 64 resonances). A new deal crossfades over the Collage's own crossfade time."
                  onToggle={() => pv('collage', { on: !cfg.collage.on })}
                  onDice={() => diceVoice('collage')}
                >
                  <div className="mb-0.5 font-mono text-[9px] text-muted">
                    {!cfg.collage.on
                      ? 'off'
                      : !cfg.on
                        ? 'turn Sonify on to hear the films'
                        : colStat && colStat.pieces > 0
                          ? `${colStat.pieces} pieces · ${colStat.films} films${colStat.sets > 1 ? ` · ${colStat.sets} collages` : ''}`
                          : 'no Collage playing : add a Collage source with a folder of films'}
                  </div>
                  {/* The films in, before everything : a windy or hot recording. */}
                  <Slider label="films in" value={cfg.collage.inGain ?? 0} min={-24} max={12} step={0.5} neutral={0} fmt={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`} onChange={(v) => pv('collage', { inGain: Math.round(v * 2) / 2 })} title="The films' level into the voice, before the resonators : turn a windy or hot recording down here (the resonators and the Ring bank then ring cleaner)" parse={(t) => parseDb(t)} />
                  <Slider label="hp" lead={<button onClick={() => pv('collage', { hpSlope: (cfg.collage.hpSlope ?? 24) === 24 ? 12 : 24 })} className={`w-[22px] shrink-0 rounded px-0 py-0.5 text-center font-mono text-[8px] transition-colors ${(cfg.collage.hpSlope ?? 24) === 24 ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted hover:text-text'}`} title={`The high-pass's slope : ${(cfg.collage.hpSlope ?? 24) === 24 ? '24 dB per octave (steep : two Butterworth sections)' : '12 dB per octave (gentle : one section)'}. Click : ${(cfg.collage.hpSlope ?? 24) === 24 ? '12' : '24'}`}>{cfg.collage.hpSlope ?? 24}</button>} value={Math.log((cfg.collage.hp ?? 20) / 20) / Math.log(50)} min={0} max={1} step={0.001} neutral={0} fmt={() => ((cfg.collage.hp ?? 20) <= 20.5 ? 'off' : `${Math.round(cfg.collage.hp ?? 20)} Hz`)} onChange={(v) => pv('collage', { hp: Math.round(20 * Math.pow(50, v) * 10) / 10 })} title="A high-pass on every film, before the resonators : wind rumble and handling noise go (20 Hz = off, up to 1 kHz). Its slope (12 or 24 dB per octave) is the chip beside the label." parse={(t) => { const f = parseHz(t, 20); return f === null ? null : Math.log(Math.max(20, Math.min(1000, f)) / 20) / Math.log(50) }} />
                  <Slider label="lp" lead={<button onClick={() => pv('collage', { lpSlope: (cfg.collage.lpSlope ?? 24) === 24 ? 12 : 24 })} className={`w-[22px] shrink-0 rounded px-0 py-0.5 text-center font-mono text-[8px] transition-colors ${(cfg.collage.lpSlope ?? 24) === 24 ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted hover:text-text'}`} title={`The low-pass's slope : ${(cfg.collage.lpSlope ?? 24) === 24 ? '24 dB per octave (steep : two Butterworth sections)' : '12 dB per octave (gentle : one section)'}. Click : ${(cfg.collage.lpSlope ?? 24) === 24 ? '12' : '24'}`}>{cfg.collage.lpSlope ?? 24}</button>} value={Math.log((cfg.collage.lp ?? 20000) / 1000) / Math.log(20)} min={0} max={1} step={0.001} neutral={1} fmt={() => { const f = cfg.collage.lp ?? 20000; return f >= 19950 ? 'off' : f < 10000 ? `${(f / 1000).toFixed(2)} kHz` : `${(f / 1000).toFixed(1)} kHz` }} onChange={(v) => pv('collage', { lp: Math.round(1000 * Math.pow(20, v) / 10) * 10 })} title="A low-pass on every film, before the resonators : crackle, hiss and the wind's top go (20 kHz = off, down to 1 kHz). Its slope (12 or 24 dB per octave) is the chip beside the label." parse={(t) => { const f = parseHz(t, 20000); return f === null ? null : Math.log(Math.max(1000, Math.min(20000, f)) / 1000) / Math.log(20) }} />
                  <Slider label="comp" lead={<GrMeter get={collageGr} title="The comp's gain reduction now, in dB (off : at 0)" />} value={cfg.collage.comp ?? 0} min={0} max={1} step={0.01} neutral={0} fmt={(v) => (v < 0.005 ? 'off' : `${Math.round(v * 100)}%`)} onChange={(v) => pv('collage', { comp: v })} title="One compressor on all the films together (not one per film : it costs next to nothing) : a loud film comes down, a quiet one comes up a little, so the wall's sound holds one level. It sits after the filters, before the resonators' Ring bank. One knob : the threshold falls and the ratio rises as it turns (1.5:1 to 6:1, a soft knee), with the makeup automatic. The number beside the label is how much it is taking off now." />
                  <Slider label="resonance" value={cfg.collage.reso} min={0} max={1} neutral={0.5} onChange={(v) => pv('collage', { reso: v })} mod={chip('collageReso')} title="0 = the plain films · 1 = only the tuned resonances" />
                  <Slider label="ring" value={cfg.collage.ring} min={0} max={1} neutral={0.5} onChange={(v) => pv('collage', { ring: v })} mod={chip('collageRing')} title="How sharply each piece's resonator rings : a broad color → a pitched, singing tone" />
                  <Slider label="harmonics" value={cfg.collage.bright} min={0} max={1} neutral={0.5} onChange={(v) => pv('collage', { bright: v })} title="How much the 2nd and 3rd harmonics ring with each note" />
                  <Row label="range">
                    <select className="input select-compact text-[10px]" value={cfg.collage.loOct} onChange={(e) => pv('collage', { loOct: Math.min(Number(e.target.value), cfg.collage.hiOct - 1) })} title="The center's octave (the lowest note)">
                      {[0, 1, 2, 3, 4].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                    <span className="text-[9px] text-muted">→</span>
                    <select className="input select-compact text-[10px]" value={cfg.collage.hiOct} onChange={(e) => pv('collage', { hiOct: Math.max(Number(e.target.value), cfg.collage.loOct + 1) })} title="The frame edge's octave (the highest note)">
                      {[3, 4, 5, 6, 7, 8, 9].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                  </Row>
                  <Slider label="width" value={cfg.collage.width} min={0} max={1} neutral={1} onChange={(v) => pv('collage', { width: v })} mod={chip('collageWidth')} title="Stereo spread : 0 = every piece in the center · 1 = left to right across the frame" />
                  <Slider label="gain" value={cfg.collage.gain} min={0} max={1} neutral={0.7} onChange={(v) => pv('collage', { gain: v })} title="How loud the Collage voice is (before its mixer channel)" />
                  <Slider label="pan" value={cfg.collage.pan} min={-1} max={1} neutral={0} onChange={(v) => pv('collage', { pan: v })} title="Places the Collage voice left (-1) or right (+1)" />
                  {/* The Ring bank : a resonant filterbank over the whole voice. */}
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="font-mono text-[8px] uppercase tracking-wide text-muted/70" title="A 48-band resonant filterbank over the whole voice, its bands on the key / scale across the range : the films ring as a tuned instrument">ring bank</span>
                    <span className="min-w-0 flex-1" />
                    <button
                      onClick={() => pv('collage', { bankSend: !cfg.collage.bankSend })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.collage.bankSend ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="mix : wet crossfades from the plain voice to the bank · send : the bank is added on top of the plain voice"
                    >{cfg.collage.bankSend ? 'send' : 'mix'}</button>
                    <button
                      onClick={() => pv('collage', { choke: !cfg.collage.choke })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.collage.choke ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="sustain : the shape (cutoff, waves, noise) acts before the ring, which decays on its own · choke : it acts after, so it cuts the ring"
                    >{cfg.collage.choke ? 'choke' : 'sustain'}</button>
                  </div>
                  <Slider label="wet" value={cfg.collage.bank ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('collage', { bank: v })} mod={chip('collageBank')} title="0 = the plain voice (as before) · up = the ring bank" />
                  {/* Everything below acts on the bank only : greyed while wet is 0 (still playable). */}
                  <div className={`flex flex-col gap-1 transition-opacity ${(cfg.collage.bank ?? 0) <= 0 ? 'opacity-45' : ''}`} title={(cfg.collage.bank ?? 0) <= 0 ? 'The Ring bank is out (wet 0) : these shape it, so they are heard once wet is up' : undefined}>
                    <Slider label="ring in" value={cfg.collage.ringIn ?? 0} min={-24} max={12} step={0.5} neutral={0} fmt={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`} onChange={(v) => pv('collage', { ringIn: Math.round(v * 2) / 2 })} title="How hard the films drive the Ring bank : down, its wet is quieter and its bands clip less (a windy film distorts less); up, it rings and clips harder. The plain films are not touched." parse={(t) => parseDb(t)} />
                    <Slider label="decay" value={cfg.collage.decay ?? 0.5} min={0} max={1} neutral={0.5} fmt={(v) => { const t = 0.012 * Math.pow(10 / 0.012, v); return t < 1 ? Math.round(t * 1000) + 'ms' : t.toFixed(1) + 's' }} onChange={(v) => pv('collage', { decay: v })} mod={chip('collageDecay')} title="How long every band rings : short = a filterbank shaping the films, long = a tuned resonance that sings" />
                    <Slider label="cutoff" value={cfg.collage.cutoff ?? 1} min={0} max={1} step={0.002} neutral={1} fmt={(v) => (ringCutoffHz(cfg, v) >= 20000 ? 'open' : hzLabel(ringCutoffHz(cfg, v)))} parse={(t) => { const f = parseHz(t, ringCutoffHz(cfg, 1)); return f === null ? null : ringCutoffOf(cfg, f) }} onChange={(v) => pv('collage', { cutoff: v })} mod={chip('collageCutoff')} title={`Where the bank's slope sits across its bands : now ${hzLabel(ringCutoffHz(cfg, cfg.collage.cutoff ?? 1))} (the bands run ${hzLabel(ringFreqs(cfg)[0])} to ${hzLabel(ringFreqs(cfg)[47])} on the key; click the value to type a frequency)`} />
                    <Slider label="peak" value={cfg.collage.peak ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('collage', { peak: v })} title="A boost of the bands at the cutoff" />
                    <Slider label="slope" value={cfg.collage.slope ?? 0} min={0} max={1} neutral={0} fmt={(v) => (v < 0.2 ? 'LP' : v < 0.4 ? 'LP-BP' : v < 0.6 ? 'BP' : v < 0.8 ? 'BP-HP' : 'HP')} onChange={(v) => pv('collage', { slope: v })} title="Low-pass → band-pass → high-pass around the cutoff" />
                    <Slider label="tone" value={cfg.collage.tone ?? 0} min={-1} max={1} neutral={0} onChange={(v) => pv('collage', { tone: v })} title="Tilts the bank : − darker, + brighter" />
                    <Slider label="tilt" value={cfg.collage.tilt ?? 0} min={-1} max={1} neutral={0} onChange={(v) => pv('collage', { tilt: v })} title="+ the high bands ring longer and the low ones fade · − the opposite" />
                    <Slider label="waves" value={cfg.collage.waves ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('collage', { waves: v })} mod={chip('collageWaves')} title="A sine of level travelling across the bands (past 65 % it speeds up)" />
                    {(cfg.collage.waves ?? 0) > 0 && (
                      <RateRow label="w rate" rate={cfg.collage.wavesRate ?? 0.5} sync={cfg.collage.wavesSync ?? 0} onRate={(v) => pv('collage', { wavesRate: v })} onSync={(v) => pv('collage', { wavesSync: v })} title="How fast the waves travel" />
                    )}
                    <Slider label="noise" value={cfg.collage.noise ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('collage', { noise: v })} title="A random level for each band, drawn again at the noise rate" />
                    {(cfg.collage.noise ?? 0) > 0 && (
                      <RateRow label="n rate" rate={cfg.collage.noiseRate ?? 0.5} sync={cfg.collage.noiseSync ?? 0} onRate={(v) => pv('collage', { noiseRate: v })} onSync={(v) => pv('collage', { noiseSync: v })} title="How often the bands draw a new level" />
                    )}
                    <Slider label="detune" value={cfg.collage.detune ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('collage', { detune: v })} mod={chip('collageDetune')} title="The bands wander off their notes, the left and right sides in opposite directions : beating, width" />
                    <Row label="voicing">
                      <select className="input select-compact min-w-0 flex-1 text-[10px]" value={cfg.collage.voicing ?? 0} onChange={(e) => pv('collage', { voicing: Number(e.target.value) })} title="The filters' character : Clean, SEM (broader, rounder), and three driven ones whose ring clips (MS-20, Steiner, K35). SEM, MS-20, Steiner and K35 are inspired by commercial filter designs whose circuits are publicly documented (Oberheim's SEM, Korg's MS-20 and its Korg-35, the Steiner-Parker Synthacon) : modelled after their published plans, not taken from those products; the names only describe the character, with no link to their makers.">
                        {RING_VOICINGS.map((v, i) => <option key={v} value={i}>{v}</option>)}
                      </select>
                    </Row>
                  </div>
                </VoiceShell>
                </div>
              ),
              9: (
                <VoiceShell
                  title="Signal" on={cfg.signal.on}
                  hint={cfg.signal.play === 'picture'
                    ? 'Picture Play : the moving things play the micro-grains, as they play the Synth. Where a thing is gives its pitch; its speed, size, brightness and the rest shape every hit (the PICTURE rows). STRIKE ticks them on the clock, TIE holds one a thing.'
                    : 'Read heads walk the picture on a clock; every mark they cross fires a micro-grain. The picture is the pattern : point it at machine marks and it plays them as data.'}
                  onToggle={() => pv('signal', { on: !cfg.signal.on })}
                  onDice={() => diceVoice('signal')}
                  diceTitle="Randomize Signal : its grain, clock, heads and range (and, in picture play, how the picture is read : pitch, strike or tie, sense, PICTURE). PLAY and the PICTURE rows stay : the Picture section's own dice re-rolls them"
                >
                  <TapSelect cfg={cfg} voice={cfg.signal} onChange={(tap) => pv('signal', { tap })} />
                  <SignalPlaySwitch sg={cfg.signal} set={(p) => pv('signal', p)} />
                  <Row label="wave">
                    <select
                      className="input select-compact min-w-0 flex-1 text-[10px]"
                      value={cfg.signal.wave}
                      onChange={(e) => pv('signal', { wave: Number(e.target.value) })}
                      title="The grain each mark fires. Pip and ping are windowed tones (decay is their length); the others are struck and die away over the decay."
                    >
                      <option value={0}>pip</option>
                      <option value={1}>damped</option>
                      <option value={2}>noise</option>
                      <option value={3}>click</option>
                      <option value={4}>fm</option>
                      <option value={5}>square</option>
                      <option value={6}>tri</option>
                      <option value={7}>pink</option>
                      <option value={8}>ping</option>
                    </select>
                  </Row>
                  <Slider label="decay" value={cfg.signal.decay} min={0} max={1} neutral={0.3} fmt={(v) => { const ms = 0.2 * Math.pow(2500, v); return ms < 10 ? ms.toFixed(1) + 'ms' : Math.round(ms) + 'ms' }} onChange={(v) => pv('signal', { decay: v })} mod={chip('signalDecay')} midiId="sonify:param:signalDecay" title="How long a grain lasts, from a 0.2 ms tick to a 500 ms ring" />
                  <Slider label="tone" value={cfg.signal.tone} min={0} max={1} neutral={0.6} onChange={(v) => pv('signal', { tone: v })} mod={chip('signalTone')} midiId="sonify:param:signalTone" title="Brightness of the noise, click and pink grains (a lowpass from 200 Hz up)" />
                  <Slider label="fm" value={cfg.signal.fm} min={0} max={1} neutral={0.4} onChange={(v) => pv('signal', { fm: v })} mod={chip('signalFm')} midiId="sonify:param:signalFm" title="How metallic the fm grain is (its modulator sits at 1.5 times the pitch)" />
                  {cfg.signal.play === 'picture' && <SignalPictureRead sg={cfg.signal} set={(p) => pv('signal', p)} chip={chip} Slider={Slider} />}
                  {cfg.signal.play === 'picture' && !cfg.signal.tie && (<>
                  <Slider label="rate" value={cfg.signal.rate} min={0.25} max={cfg.signal.sync ? 16 : 64} neutral={8} fmt={(v) => (v < 10 ? v.toFixed(1) : String(Math.round(v))) + (cfg.signal.sync ? '/beat' : '/s')} onChange={(v) => pv('signal', { rate: v })} mod={chip('signalRate')} midiId="sonify:param:signalRate" title={cfg.signal.sync ? `How often a moving thing ticks : per beat, at ${bpm} BPM (its rate row runs it from a quarter to four times this)` : 'How often a moving thing ticks, per second (its rate row runs it from a quarter to four times this)'} />
                  <Row label="clock">
                    <button
                      onClick={() => pv('signal', { sync: !cfg.signal.sync, rate: !cfg.signal.sync ? Math.min(16, Math.max(1, Math.round(cfg.signal.rate / 2))) : cfg.signal.rate * 2 })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.signal.sync ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title={`Lock the ticks to the tempo (${bpm} BPM) : rate becomes ticks per beat, and a thing that appears waits for the grid`}
                    >sync</button>
                  </Row>
                  </>)}
                  {cfg.signal.play !== 'picture' && (<>
                  <Row label="heads">
                    {[1, 2, 3, 4].map((h) => (
                      <button
                        key={h}
                        onClick={() => pv('signal', { heads: h })}
                        className={`flex-1 rounded px-1.5 py-0.5 font-mono text-[9px] transition-colors ${
                          cfg.signal.heads === h ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted hover:text-text'
                        }`}
                        title={h === 1 ? 'One head reading the whole bar' : `${h} heads, each reading its own band : with spread up, their sweeps drift in and out of step`}
                      >{h}</button>
                    ))}
                  </Row>
                  <Slider label="rate" value={cfg.signal.rate} min={0.25} max={cfg.signal.sync ? 16 : 64} neutral={8} fmt={(v) => (v < 10 ? v.toFixed(1) : String(Math.round(v))) + (cfg.signal.sync ? '/beat' : '/s')} onChange={(v) => pv('signal', { rate: v })} mod={chip('signalRate')} midiId="sonify:param:signalRate" title={cfg.signal.sync ? `Steps per beat, at ${bpm} BPM` : 'Steps per second'} />
                  <Row label="clock">
                    <button
                      onClick={() => pv('signal', { sync: !cfg.signal.sync, rate: !cfg.signal.sync ? Math.min(16, Math.max(1, Math.round(cfg.signal.rate / 2))) : cfg.signal.rate * 2 })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.signal.sync ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title={`Lock the steps to the tempo (${bpm} BPM) : rate becomes steps per beat`}
                    >sync</button>
                    <span className="ml-1 text-[9px] text-muted">steps</span>
                    <select
                      className="input select-compact text-[10px]"
                      value={cfg.signal.steps}
                      onChange={(e) => pv('signal', { steps: Number(e.target.value) })}
                      title="Positions in one sweep of a head : its resolution across the picture"
                    >
                      {[8, 12, 16, 24, 32, 48, 64, 96].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </Row>
                  <Slider label="spread" value={cfg.signal.spread} min={0} max={1} neutral={0.5} onChange={(v) => pv('signal', { spread: v })} mod={chip('signalSpread')} midiId="sonify:param:signalSpread" title="The polymeter : at 0 every head sweeps in unison, toward 1 their sweeps shorten to 12, 10 and 7 sixteenths and drift in and out of phase" />
                  <Slider label="thresh" value={cfg.signal.thresh} min={0} max={1} neutral={0.5} onChange={(v) => pv('signal', { thresh: v })} mod={chip('signalThresh')} midiId="sonify:param:signalThresh" title="What counts as a mark : a cell must be brighter than this to fire. Low = the head fires on almost anything, high = only the brightest" />
                  <Slider label="density" value={cfg.signal.density} min={0} max={1} neutral={0.35} onChange={(v) => pv('signal', { density: v })} mod={chip('signalDensity')} midiId="sonify:param:signalDensity" title="How many marks one head may fire per step (the brightest first)" />
                  <Row label="path">
                    <select
                      className="input select-compact min-w-0 flex-1 text-[10px]"
                      value={cfg.signal.path}
                      onChange={(e) => pv('signal', { path: Number(e.target.value) })}
                      title="How a head travels : across, down, around the center, or out along a spiral (the same paths as Spectra and Filter)"
                    >
                      <option value={0}>horizontal</option>
                      <option value={1}>vertical</option>
                      <option value={2}>radial</option>
                      <option value={3}>spiral</option>
                    </select>
                  </Row>
                  </>)}
                  <Row label="range">
                    <select className="input select-compact text-[10px]" value={cfg.signal.loOct} onChange={(e) => pv('signal', { loOct: Math.min(Number(e.target.value), cfg.signal.hiOct - 1) })} title="Lowest octave">
                      {[1, 2, 3, 4, 5, 6].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                    <span className="text-[9px] text-muted">→</span>
                    <select className="input select-compact text-[10px]" value={cfg.signal.hiOct} onChange={(e) => pv('signal', { hiOct: Math.max(Number(e.target.value), cfg.signal.loOct + 1) })} title="Highest octave">
                      {[4, 5, 6, 7, 8, 9].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                  </Row>
                  <Slider label="snap" value={cfg.signal.snap} min={0} max={1} neutral={1} fmt={(v) => (v < 0.02 ? 'free' : v > 0.98 ? 'scale' : Math.round(v * 100) + '%')} onChange={(v) => pv('signal', { snap: v })} mod={chip('signalSnap')} midiId="sonify:param:signalSnap" title={`Pitch from ${cfg.signal.play === 'picture' ? 'where a thing is' : 'height'} : free frequency at 0, the global scale at 1. The middle is microtonal (a blend in pitch, not a crossfade of two notes)`} />
                  <Slider label="gain" value={cfg.signal.gain} min={0} max={1} neutral={0.6} onChange={(v) => pv('signal', { gain: v })} title="How loud the Signal voice is (before its mixer channel)" />
                  <Slider label="pan" value={cfg.signal.pan} min={-1} max={1} neutral={0} onChange={(v) => pv('signal', { pan: v })} title={cfg.signal.play === 'picture' ? 'Places the Signal voice left (-1) or right (+1); each grain is also panned by its thing (the pan row, else where it is)' : 'Places the Signal voice left (-1) or right (+1); each grain is also panned by where its mark sits'} />
                  {cfg.signal.play === 'picture' && <SignalPictureRows sg={cfg.signal} set={(p) => pv('signal', p)} chip={chip} assignBox={assignBox} Slider={Slider} />}
                </VoiceShell>
              ),
              10: (
                <div className={`transition-opacity ${hasAsm ? '' : 'opacity-45'}`} title={hasAsm ? undefined : voiceIdle('assemblage') ?? undefined}>
                <VoiceShell
                  title="Assemblage" on={cfg.assemblage.on}
                  hint="The sound of an Assemblage source, cut with the picture : each cut plays its clip's own film from its in point (the original file, even when the picture plays a converted copy), a short crossfade at the cut. The clip's place on the Assemble map gives its note (the map's center low, its edges high) and its pan, so look-alike clips sing alike; a strike of the resonators marks every cut."
                  onToggle={() => pv('assemblage', { on: !cfg.assemblage.on })}
                  onDice={() => diceVoice('assemblage')}
                >
                  <div className="mb-0.5 font-mono text-[9px] text-muted">
                    {!cfg.assemblage.on
                      ? 'off'
                      : !cfg.on
                        ? 'turn Sonify on to hear the edit'
                        : asmStat && asmStat.films > 0
                          ? `${asmStat.sets} assemblage${asmStat.sets === 1 ? '' : 's'} heard`
                          : 'no Assemblage playing : put one on a layer (its source menu, Assemblage…)'}
                  </div>
                  {/* The films in, before everything : a windy or hot recording. */}
                  <Slider label="films in" value={cfg.assemblage.inGain ?? 0} min={-24} max={12} step={0.5} neutral={0} fmt={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`} onChange={(v) => pv('assemblage', { inGain: Math.round(v * 2) / 2 })} title="The films' level into the voice, before the resonators : turn a windy or hot recording down here (the resonators and the Ring bank then ring cleaner)" parse={(t) => parseDb(t)} />
                  <Slider label="hp" lead={<button onClick={() => pv('assemblage', { hpSlope: (cfg.assemblage.hpSlope ?? 24) === 24 ? 12 : 24 })} className={`w-[22px] shrink-0 rounded px-0 py-0.5 text-center font-mono text-[8px] transition-colors ${(cfg.assemblage.hpSlope ?? 24) === 24 ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted hover:text-text'}`} title={`The high-pass's slope : ${(cfg.assemblage.hpSlope ?? 24) === 24 ? '24 dB per octave (steep : two Butterworth sections)' : '12 dB per octave (gentle : one section)'}. Click : ${(cfg.assemblage.hpSlope ?? 24) === 24 ? '12' : '24'}`}>{cfg.assemblage.hpSlope ?? 24}</button>} value={Math.log((cfg.assemblage.hp ?? 20) / 20) / Math.log(50)} min={0} max={1} step={0.001} neutral={0} fmt={() => ((cfg.assemblage.hp ?? 20) <= 20.5 ? 'off' : `${Math.round(cfg.assemblage.hp ?? 20)} Hz`)} onChange={(v) => pv('assemblage', { hp: Math.round(20 * Math.pow(50, v) * 10) / 10 })} title="A high-pass on every film, before the resonators : wind rumble and handling noise go (20 Hz = off, up to 1 kHz). Its slope (12 or 24 dB per octave) is the chip beside the label." parse={(t) => { const f = parseHz(t, 20); return f === null ? null : Math.log(Math.max(20, Math.min(1000, f)) / 20) / Math.log(50) }} />
                  <Slider label="lp" lead={<button onClick={() => pv('assemblage', { lpSlope: (cfg.assemblage.lpSlope ?? 24) === 24 ? 12 : 24 })} className={`w-[22px] shrink-0 rounded px-0 py-0.5 text-center font-mono text-[8px] transition-colors ${(cfg.assemblage.lpSlope ?? 24) === 24 ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted hover:text-text'}`} title={`The low-pass's slope : ${(cfg.assemblage.lpSlope ?? 24) === 24 ? '24 dB per octave (steep : two Butterworth sections)' : '12 dB per octave (gentle : one section)'}. Click : ${(cfg.assemblage.lpSlope ?? 24) === 24 ? '12' : '24'}`}>{cfg.assemblage.lpSlope ?? 24}</button>} value={Math.log((cfg.assemblage.lp ?? 20000) / 1000) / Math.log(20)} min={0} max={1} step={0.001} neutral={1} fmt={() => { const f = cfg.assemblage.lp ?? 20000; return f >= 19950 ? 'off' : f < 10000 ? `${(f / 1000).toFixed(2)} kHz` : `${(f / 1000).toFixed(1)} kHz` }} onChange={(v) => pv('assemblage', { lp: Math.round(1000 * Math.pow(20, v) / 10) * 10 })} title="A low-pass on every film, before the resonators : crackle, hiss and the wind's top go (20 kHz = off, down to 1 kHz). Its slope (12 or 24 dB per octave) is the chip beside the label." parse={(t) => { const f = parseHz(t, 20000); return f === null ? null : Math.log(Math.max(1000, Math.min(20000, f)) / 1000) / Math.log(20) }} />
                  <Slider label="comp" lead={<GrMeter get={asmGr} title="The comp's gain reduction now, in dB (off : at 0)" />} value={cfg.assemblage.comp ?? 0} min={0} max={1} step={0.01} neutral={0} fmt={(v) => (v < 0.005 ? 'off' : `${Math.round(v * 100)}%`)} onChange={(v) => pv('assemblage', { comp: v })} title="One compressor on the edit's sound : a loud clip comes down, a quiet one comes up a little, so the cuts hold one level. It sits after the filters, before the resonators' Ring bank. One knob : the threshold falls and the ratio rises as it turns (1.5:1 to 6:1, a soft knee), with the makeup automatic. The number beside the label is how much it is taking off now." />
                  <Slider label="resonance" value={cfg.assemblage.reso} min={0} max={1} neutral={0.5} onChange={(v) => pv('assemblage', { reso: v })} mod={chip('asmReso')} title="0 = the plain films · 1 = only the tuned resonances" />
                  <Slider label="ring" value={cfg.assemblage.ring} min={0} max={1} neutral={0.5} onChange={(v) => pv('assemblage', { ring: v })} mod={chip('asmRing')} title="How sharply each cut's resonator rings : a broad color → a pitched, singing tone" />
                  <Slider label="harmonics" value={cfg.assemblage.bright} min={0} max={1} neutral={0.5} onChange={(v) => pv('assemblage', { bright: v })} title="How much the 2nd and 3rd harmonics ring with each note" />
                  <Slider label="the shot's look" value={cfg.assemblage.look ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('assemblage', { look: v })} title="How much the shot on screen shapes the tone, from how it looks in the corpus : a crisp shot rings with more harmonics, a grainy one broader, a moving one strikes harder at its cut (0 = the sliders alone)" />
                  <Slider label="cut accent" value={cfg.assemblage.accent ?? 0.4} min={0} max={1} neutral={0} onChange={(v) => pv('assemblage', { accent: v })} mod={chip('asmAccent')} title="A strike of the resonators at every cut : the note of the new clip rings out, so the edit's rhythm is heard even over a quiet clip (0 = none; needs some resonance)" />
                  <Row label="pitch">
                    <button
                      onClick={() => pv('assemblage', { tape: !(cfg.assemblage.tape ?? true) })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${(cfg.assemblage.tape ?? true) ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="tape : a clip's speed changes its pitch (slowed = lower, like tape) · keep : the pitch stays, only the time stretches"
                    >{(cfg.assemblage.tape ?? true) ? 'tape' : 'keep'}</button>
                    <span className="text-[9px] text-muted">{(cfg.assemblage.tape ?? true) ? 'speed changes the pitch' : 'the pitch holds'}</span>
                  </Row>
                  <Row label="range">
                    <select className="input select-compact text-[10px]" value={cfg.assemblage.loOct} onChange={(e) => pv('assemblage', { loOct: Math.min(Number(e.target.value), cfg.assemblage.hiOct - 1) })} title="The map center's octave (the lowest note)">
                      {[0, 1, 2, 3, 4].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                    <span className="text-[9px] text-muted">→</span>
                    <select className="input select-compact text-[10px]" value={cfg.assemblage.hiOct} onChange={(e) => pv('assemblage', { hiOct: Math.max(Number(e.target.value), cfg.assemblage.loOct + 1) })} title="The map edge's octave (the highest note)">
                      {[3, 4, 5, 6, 7, 8, 9].map((o) => <option key={o} value={o}>oct {o}</option>)}
                    </select>
                  </Row>
                  <Slider label="width" value={cfg.assemblage.width} min={0} max={1} neutral={1} onChange={(v) => pv('assemblage', { width: v })} mod={chip('asmWidth')} title="Stereo spread : 0 = every cut in the center · 1 = left to right across the Assemble map" />
                  <Slider label="gain" value={cfg.assemblage.gain} min={0} max={1} neutral={0.7} onChange={(v) => pv('assemblage', { gain: v })} title="How loud the Assemblage voice is (before its mixer channel)" />
                  <Slider label="pan" value={cfg.assemblage.pan} min={-1} max={1} neutral={0} onChange={(v) => pv('assemblage', { pan: v })} title="Places the Assemblage voice left (-1) or right (+1)" />
                  {/* The Ring bank : a resonant filterbank over the whole voice. */}
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="font-mono text-[8px] uppercase tracking-wide text-muted/70" title="A 48-band resonant filterbank over the whole voice, its bands on the key / scale across the range : the films ring as a tuned instrument">ring bank</span>
                    <span className="min-w-0 flex-1" />
                    <button
                      onClick={() => pv('assemblage', { bankSend: !cfg.assemblage.bankSend })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.assemblage.bankSend ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="mix : wet crossfades from the plain voice to the bank · send : the bank is added on top of the plain voice"
                    >{cfg.assemblage.bankSend ? 'send' : 'mix'}</button>
                    <button
                      onClick={() => pv('assemblage', { choke: !cfg.assemblage.choke })}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.assemblage.choke ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
                      title="sustain : the shape (cutoff, waves, noise) acts before the ring, which decays on its own · choke : it acts after, so it cuts the ring"
                    >{cfg.assemblage.choke ? 'choke' : 'sustain'}</button>
                  </div>
                  <Slider label="wet" value={cfg.assemblage.bank ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('assemblage', { bank: v })} mod={chip('asmBank')} title="0 = the plain voice (as before) · up = the ring bank" />
                  {/* Everything below acts on the bank only : greyed while wet is 0 (still playable). */}
                  <div className={`flex flex-col gap-1 transition-opacity ${(cfg.assemblage.bank ?? 0) <= 0 ? 'opacity-45' : ''}`} title={(cfg.assemblage.bank ?? 0) <= 0 ? 'The Ring bank is out (wet 0) : these shape it, so they are heard once wet is up' : undefined}>
                    <Slider label="ring in" value={cfg.assemblage.ringIn ?? 0} min={-24} max={12} step={0.5} neutral={0} fmt={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`} onChange={(v) => pv('assemblage', { ringIn: Math.round(v * 2) / 2 })} title="How hard the films drive the Ring bank : down, its wet is quieter and its bands clip less (a windy film distorts less); up, it rings and clips harder. The plain films are not touched." parse={(t) => parseDb(t)} />
                    <Slider label="decay" value={cfg.assemblage.decay ?? 0.5} min={0} max={1} neutral={0.5} fmt={(v) => { const t = 0.012 * Math.pow(10 / 0.012, v); return t < 1 ? Math.round(t * 1000) + 'ms' : t.toFixed(1) + 's' }} onChange={(v) => pv('assemblage', { decay: v })} title="How long every band rings : short = a filterbank shaping the films, long = a tuned resonance that sings" />
                    <Slider label="cutoff" value={cfg.assemblage.cutoff ?? 1} min={0} max={1} step={0.002} neutral={1} fmt={(v) => (ringCutoffHz(cfg, v, cfg.assemblage) >= 20000 ? 'open' : hzLabel(ringCutoffHz(cfg, v, cfg.assemblage)))} parse={(t) => { const f = parseHz(t, ringCutoffHz(cfg, 1, cfg.assemblage)); return f === null ? null : ringCutoffOf(cfg, f, cfg.assemblage) }} onChange={(v) => pv('assemblage', { cutoff: v })} title={`Where the bank's slope sits across its bands : now ${hzLabel(ringCutoffHz(cfg, cfg.assemblage.cutoff ?? 1, cfg.assemblage))} (the bands run ${hzLabel(ringFreqs(cfg, cfg.assemblage)[0])} to ${hzLabel(ringFreqs(cfg, cfg.assemblage)[47])} on the key; click the value to type a frequency)`} />
                    <Slider label="peak" value={cfg.assemblage.peak ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('assemblage', { peak: v })} title="A boost of the bands at the cutoff" />
                    <Slider label="slope" value={cfg.assemblage.slope ?? 0} min={0} max={1} neutral={0} fmt={(v) => (v < 0.2 ? 'LP' : v < 0.4 ? 'LP-BP' : v < 0.6 ? 'BP' : v < 0.8 ? 'BP-HP' : 'HP')} onChange={(v) => pv('assemblage', { slope: v })} title="Low-pass → band-pass → high-pass around the cutoff" />
                    <Slider label="tone" value={cfg.assemblage.tone ?? 0} min={-1} max={1} neutral={0} onChange={(v) => pv('assemblage', { tone: v })} title="Tilts the bank : − darker, + brighter" />
                    <Slider label="tilt" value={cfg.assemblage.tilt ?? 0} min={-1} max={1} neutral={0} onChange={(v) => pv('assemblage', { tilt: v })} title="+ the high bands ring longer and the low ones fade · − the opposite" />
                    <Slider label="waves" value={cfg.assemblage.waves ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('assemblage', { waves: v })} title="A sine of level travelling across the bands (past 65 % it speeds up)" />
                    {(cfg.assemblage.waves ?? 0) > 0 && (
                      <RateRow label="w rate" rate={cfg.assemblage.wavesRate ?? 0.5} sync={cfg.assemblage.wavesSync ?? 0} onRate={(v) => pv('assemblage', { wavesRate: v })} onSync={(v) => pv('assemblage', { wavesSync: v })} title="How fast the waves travel" />
                    )}
                    <Slider label="noise" value={cfg.assemblage.noise ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('assemblage', { noise: v })} title="A random level for each band, drawn again at the noise rate" />
                    {(cfg.assemblage.noise ?? 0) > 0 && (
                      <RateRow label="n rate" rate={cfg.assemblage.noiseRate ?? 0.5} sync={cfg.assemblage.noiseSync ?? 0} onRate={(v) => pv('assemblage', { noiseRate: v })} onSync={(v) => pv('assemblage', { noiseSync: v })} title="How often the bands draw a new level" />
                    )}
                    <Slider label="detune" value={cfg.assemblage.detune ?? 0} min={0} max={1} neutral={0} onChange={(v) => pv('assemblage', { detune: v })} title="The bands wander off their notes, the left and right sides in opposite directions : beating, width" />
                    <Row label="voicing">
                      <select className="input select-compact min-w-0 flex-1 text-[10px]" value={cfg.assemblage.voicing ?? 0} onChange={(e) => pv('assemblage', { voicing: Number(e.target.value) })} title="The filters' character : Clean, SEM (broader, rounder), and three driven ones whose ring clips (MS-20, Steiner, K35). SEM, MS-20, Steiner and K35 are inspired by commercial filter designs whose circuits are publicly documented (Oberheim's SEM, Korg's MS-20 and its Korg-35, the Steiner-Parker Synthacon) : modelled after their published plans, not taken from those products; the names only describe the character, with no link to their makers.">
                        {RING_VOICINGS.map((v, i) => <option key={v} value={i}>{v}</option>)}
                      </select>
                    </Row>
                  </div>
                </VoiceShell>
                </div>
              ),
              11: (
                <VoiceShell
                  title="Synth" on={cfg.synth.on}
                  hint="The moving things in the picture play a synthesizer : each thing that starts moving takes a voice (in poly the 8 strongest), its place picks the note on the key and scale, and how it looks (its speed, size, color, texture, where it goes) shapes its sound through the picture patchbay. A thing that stops, or leaves the frame, lets its note go. On the mirror : a ring on each thing that plays, its note beside it."
                  onToggle={() => pv('synth', { on: !cfg.synth.on })}
                  onDice={() => diceVoice('synth')}
                  diceTitle="Randomize the Synth : its sound (half the time a factory sound) and how the picture is read (pitch, range, steps or slide, timing, PICTURE). The patchbay rows stay : the Picture section's own dice re-rolls them"
                >
                  <SynthCard
                    cfg={cfg}
                    set={(p) => pv('synth', p)}
                    chip={chip}
                    assignBox={assignBox}
                    Slider={Slider}
                    tap={<TapSelect cfg={cfg} voice={cfg.synth} onChange={(tap) => pv('synth', { tap })} />}
                  />
                </VoiceShell>
              )
            }
            return (<>
          <div className="flex flex-col gap-3">
            {SONI_GROUPS.map((g, gi) => (
              <VoiceGroup key={g.id} {...groupProps(gi)}>
                {g.voices.map((i) => <Fragment key={i}>{card[i]}</Fragment>)}
              </VoiceGroup>
            ))}
          <VoiceGroup id={SONI_TAIL.id} color={SONI_TAIL.color} hint={SONI_TAIL.hint} tight={voiceW < 280} playing={cfg.fx.send > 0.0001 ? `send ${cfg.fx.send.toFixed(2)}` : 'off'}>
          <VoiceShell
            title="Reverb / Delay" on={cfg.fx.send > 0.0001}
            hint="a shared FX tail : the whole mix sends into an analog delay → Nappe / Strates reverb"
            onToggle={() => pfx({ send: cfg.fx.send > 0.0001 ? 0 : 0.05 })}
            onDice={diceFx}
            diceTitle="Randomize the Reverb / Delay : a new delay (mode, time, feedback, tone) and reverb (Nappe or Strates, size, decay, damp, predelay, shimmer, width, low-cut and the mode's own controls), and their levels in the tail. The send stays yours (an off tail comes on at 0.05); freeze is left as it is"
          >
            <Slider label="send" value={cfg.fx.send} min={0} max={1} neutral={0.05} onChange={(v) => pfx({ send: v })} mod={chip('fxSend')} title="How much of the sonify mix feeds the shared reverb / delay tail" />
            <div className="mt-1 font-mono text-[8px] uppercase tracking-wide text-muted/70">delay (BBD / analog)</div>
            <Row label="mode">
              <select className="input select-compact min-w-0 flex-1 text-[10px]" value={cfg.fx.dlyMode} onChange={(e) => pfx({ dlyMode: Number(e.target.value) })} title="Delay routing">
                <option value={0}>mono</option>
                <option value={1}>stereo</option>
                <option value={2}>ping-pong</option>
              </select>
            </Row>
            <Slider label="time" value={cfg.fx.dlyTime} min={0.02} max={2} neutral={0.3} fmt={(v) => Math.round(v * 1000) + 'ms'} onChange={(v) => pfx({ dlyTime: v })} title="Delay time (glides tape-style when moved)" />
            <Slider label="feedback" value={cfg.fx.dlyFb} min={0} max={0.95} neutral={0.35} onChange={(v) => pfx({ dlyFb: v })} title="Echo regeneration (companded, self-limiting)" />
            <Slider label="tone" value={cfg.fx.dlyTone} min={0} max={1} neutral={0.5} onChange={(v) => pfx({ dlyTone: v })} title="BBD darkness : low = dark analog repeats, high = bright" />
            <Slider label="delay mix" value={cfg.fx.dlyMix} min={0} max={1} neutral={0.35} onChange={(v) => pfx({ dlyMix: v })} mod={chip('fxDelay')} title="Echo level in the tail" />
            <div className="mt-1 font-mono text-[8px] uppercase tracking-wide text-muted/70">reverb (Nappe / Strates)</div>
            <Row label="mode" fit={152}>
              <button onClick={() => pfx({ rvMode: 0 })} className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.fx.rvMode === 0 ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`} title="Nappe : a dense pad, its lows and highs damped apart">Nappe</button>
              <button onClick={() => pfx({ rvMode: 1 })} className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.fx.rvMode === 1 ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`} title="Strates : three bands, each with its own decay">Strates</button>
              <button onClick={() => pfx({ rvFreeze: !cfg.fx.rvFreeze })} className={`ml-auto rounded px-1.5 py-0.5 font-mono text-[9px] ${cfg.fx.rvFreeze ? 'bg-accent2/20 text-accent2 ring-1 ring-accent2' : 'bg-panel3/60 text-muted'}`} title="Infinite freeze (hold the tail)">❄ freeze</button>
            </Row>
            <Slider label="size" value={cfg.fx.rvSize} min={0} max={1} neutral={0.6} onChange={(v) => pfx({ rvSize: v })} title="The reverb's room size : small and close to a vast hall" />
            <Slider label="decay" value={cfg.fx.rvDecay} min={0} max={1} neutral={0.6} fmt={(v) => (0.25 + v * v * 11.75).toFixed(1) + 's'} onChange={(v) => pfx({ rvDecay: v })} title="RT60 (0.25–12 s)" />
            <Slider label="damp" value={cfg.fx.rvDamp} min={0} max={1} neutral={0.3} onChange={(v) => pfx({ rvDamp: v })} title="HF absorption (darker tail)" />
            <Slider label="predelay" value={cfg.fx.rvPre} min={0} max={200} neutral={20} fmt={(v) => Math.round(v) + 'ms'} onChange={(v) => pfx({ rvPre: v })} title="The gap before the reverb starts (ms) : a longer gap keeps the dry sound clear in front" />
            <Slider label="shimmer" value={cfg.fx.rvMod} min={0} max={40} neutral={6} fmt={(v) => v.toFixed(0)} onChange={(v) => pfx({ rvMod: v })} title="Tail modulation depth (chorusing)" />
            <Slider label="mod rate" value={cfg.fx.rvModRate} min={0.01} max={8} neutral={0.5} fmt={(v) => v.toFixed(2) + 'Hz'} onChange={(v) => pfx({ rvModRate: v })} title="How fast the reverb tail slowly wobbles (Hz) : the chorus that keeps a long tail alive" />
            <Slider label="width" value={cfg.fx.rvWidth} min={0} max={1} neutral={1} onChange={(v) => pfx({ rvWidth: v })} title="Stereo width (0 mono … 1 wide)" />
            <Slider label="low-cut" value={cfg.fx.rvLocut} min={20} max={2000} neutral={220} fmt={(v) => Math.round(v) + 'Hz'} onChange={(v) => pfx({ rvLocut: v })} title="Wet low-cut (keeps the tail airy)" />
            {cfg.fx.rvMode === 0 ? (
              <>
                <Slider label="diffusion" value={cfg.fx.rvDiff} min={0} max={1} neutral={0.85} onChange={(v) => pfx({ rvDiff: v })} title="Nappe : input diffusion (smears transients)" />
                <Slider label="low damp" value={cfg.fx.rvLowDamp} min={0} max={1} neutral={0.5} onChange={(v) => pfx({ rvLowDamp: v })} title="Nappe : LF damping" />
              </>
            ) : (
              <>
                <Slider label="crossover" value={cfg.fx.rvCross} min={0} max={1} step={0.002} neutral={0.3} fmt={(v) => hzLabel(strataSplits(v)[0])} parse={(t) => { const f = parseHz(t, 250); return f === null ? null : 0.3 + Math.log(f / 250) / Math.log(4) }} onChange={(v) => pfx({ rvCross: v })} title={`Strates : where its three bands split, the low and the high crossover moving together : now ${hzLabel(strataSplits(cfg.fx.rvCross)[0])} and ${hzLabel(strataSplits(cfg.fx.rvCross)[1])} (the readout is the low one; click it to type a frequency)`} />
                <Slider label="low ×" value={cfg.fx.rvLowMult} min={0.05} max={4} neutral={1} fmt={(v) => v.toFixed(2)} onChange={(v) => pfx({ rvLowMult: v })} title="Strates : low-band decay multiplier" />
                <Slider label="high ×" value={cfg.fx.rvHighMult} min={0.05} max={4} neutral={1} fmt={(v) => v.toFixed(2)} onChange={(v) => pfx({ rvHighMult: v })} title="Strates : high-band decay multiplier" />
              </>
            )}
            <Slider label="reverb mix" value={cfg.fx.rvMix} min={0} max={1} neutral={0.6} onChange={(v) => pfx({ rvMix: v })} mod={chip('fxReverb')} title="Reverb level in the tail (0.6 = the usual level, 1 = wetter)" />
          </VoiceShell>
          </VoiceGroup>
          </div>

          <p className="text-[9px] leading-tight text-muted/70">
            Hover the ⓘ on each voice for what it does · 🎲 re-rolls one voice · while the engine runs, recordings capture the sound too.
          </p>
            </>)
          })()}
        </aside>
      </div>
    </div>
  )
}
