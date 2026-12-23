// Modulation engine (brief §6) : PORTED from dataFLOU's engine.ts, not
// rewritten: the LFO shapes, S&H probability/distribution/smoothing, slew
// one-pole IIR, logistic-map chaos, ramp/ADSR gain math, BPM-sync divisions,
// and the 14 output curves are dataFLOU's, lifted with their fixes intact
// (rndSmooth cosine wrap, slew target flip-in-place, chaos fixed-point
// clamp, multi-wrap resampling).
//
// It lives in the RENDERER, not main: Palinopsia's output is GL frames, so
// modulation must be frame-locked with rendering (dataFLOU runs its engine in
// main because its output is OSC/MIDI from main : same brain, different
// mouth). Values are applied straight to the Compositor each frame and never
// touch the React store, so nothing re-renders at 60 Hz.

import { setWorldAmountMod, worldAmountBase } from './worldAmount'
import { cueMixBase, setCueMixMod } from './cueMod'
import { auModBase, setAuMod } from './audioLayerMod'
import { auBaseOf, auSpan, auValueOf } from '@shared/auMod'
import { forkShapeGhosts, pruneShapes, shapeValue } from './modShape'
import { condPlays, defaultSteps, parseStepCond, stepLength, stepsOf, swingLate } from './stepSeq'
import type { ColorChannel, CompositionState, ControlInputConfig, LfoShape, ModCurve, ModulatorConfig, SourceSlot, TakeoverConfig } from '@shared/types'
import { BLEND_MODES, FX_OPACITY_INPUT } from '@shared/types'
import { fxUnitDesc, fxUnitValue } from '../fxUnit'
import { colorOf, fitPart, hsvaOf, PART_INDEX, rgbaOf } from './colorParts'
import { controlKey } from '../modKey'
import { AUDIO_HZ_MAX, audioBus, hzFiltered, hzRangeState, type HzRangeState } from './audioIn'
import { clipAudio, newClipReadState, type ClipReadState } from './clipAudio'
import { triggerActive, trigKey, trigState, trigStep, type TrigState } from './envTrigger'
import { visionBus } from './visionIn'
import { bodyBus } from './bodyIn'
import { controlBus, type ControlIn } from './controlBus'
import { CLUTCH_AT_DEFAULT, CLUTCH_CATCH_EPS, CLUTCH_CATCH_MAX_MS, clutchEngaged, clutchStepK } from './bodyClutch'
import { BG_DEFAULT_SPEED, BG_SPEED_MAX } from '@shared/types'
import { DOME_MOD_RANGE, type DomeModField } from '@shared/dome'
import { OUTX_MOD_RANGE, type OutXformField } from '@shared/outXform'
import { LIGHT_MOD_RANGE } from '@shared/lights'
import { lightBaseOf, lightModKey, lightMods } from '../lights/lightMods'
import { CX_MOD_RANGE } from '@shared/complexOut'
import { cxBaseOf, cxModKey, cxMods } from '../complex/cxMods'
import { SPACE_FIELDS, SPACE_FIELD_RANGE, SPACE_VOICES } from '@shared/spatial'
import { layerRackOf } from '../layerRack'
import { layerVaryKey } from '../fireKeys'
import { tFromCut } from '../assemble/match'

const TWO_PI = Math.PI * 2
// The 60fps reference frame time (ms). The picture / audio one-pole followers
// below tune their smoothing to this, then scale by the real dt, so a given
// `smooth` feels the same at any frame rate (see the audio/vision/homeostat cases).
const FR_MS = 1000 / 60

// ── Controllers (engine/controlBus.ts) : the Controller type, a takeover ──
export const DEFAULT_CONTROLLER: ControlInputConfig = { smooth: 0.3, attackMs: 20, releaseMs: 600, velocity: true }
export const DEFAULT_TAKEOVER: TakeoverConfig = { smooth: 0.3, attackMs: 40, releaseMs: 1200, velocity: true, holdMs: 1500, backMs: 2000 }
// a fader's takeover comes in this fast (a jump to the hand would click)
const TAKE_CATCH_MS = 120
// The slot's own state for one input : the value played, a note's envelope and
// the level it struck (held through its release)
interface InState { v: number; env: number; top: number }
const inState = (): InState => ({ v: 0, env: 0, top: 0 })
/** An input played into a value : a fader's smoothed (one-pole, frame-rate
 *  independent); a note's attack / release envelope times its velocity (or
 *  full). Nothing heard yet : it holds (0). */
function playInput(e: ControlIn | undefined, c: ControlInputConfig, st: InState, dtMs: number): number {
  if (!e) return st.v
  if (e.note) {
    if (e.gate) {
      st.top = c.velocity ? e.vel : 1
      st.env = c.attackMs <= 0 ? 1 : Math.min(1, st.env + dtMs / c.attackMs)
    } else {
      st.env = c.releaseMs <= 0 ? 0 : Math.max(0, st.env - dtMs / c.releaseMs)
    }
    st.v = st.env * st.top
    return st.v
  }
  const sm = Math.max(0, Math.min(0.99, c.smooth))
  st.v += (e.v - st.v) * (1 - Math.pow(sm, dtMs / FR_MS))
  return st.v
}

// ── BPM sync (dataFLOU's DIVISIONS + effectiveLfoHz) ──────────────────
export const DIVISIONS: Array<{ label: string; beats: number }> = [
  { label: '1/128', beats: 4 / 128 },
  { label: '1/64', beats: 4 / 64 },
  { label: '1/32', beats: 4 / 32 },
  { label: '1/16', beats: 4 / 16 },
  { label: '1/8', beats: 4 / 8 },
  { label: '1/4', beats: 1 },
  { label: '1/2', beats: 2 },
  { label: '1/1', beats: 4 },
  { label: '2/1', beats: 8 },
  { label: '4/1', beats: 16 },
  { label: '8/1', beats: 32 },
  { label: '16/1', beats: 64 },
  { label: '32/1', beats: 128 },
  { label: '64/1', beats: 256 },
  { label: '128/1', beats: 512 }
]

export function effectiveHz(m: ModulatorConfig, bpm: number): number {
  if (m.sync !== 'bpm') return m.rateHz
  const entry = DIVISIONS[Math.max(0, Math.min(DIVISIONS.length - 1, m.divisionIdx))]
  let beats = entry.beats
  if (m.dotted) beats *= 1.5
  if (m.triplet) beats *= 2 / 3
  const periodSec = beats * (60 / Math.max(1, bpm))
  return periodSec > 0 ? 1 / periodSec : 0
}

// ── The 14 output curves (dataFLOU's scaleMetaValue, on [0,1]) ────────
const STEP_COUNT = 8

/** What a Macro knob sends at position `v01` : its curve, then its range
 *  (min..max, 0..1 of each destination's range). Every path a knob takes (a
 *  drag, a glide, MIDI, OSC, a modulator) goes out through this. */
export function knobOut(knob: { curve: ModCurve; min?: number; max?: number }, v01: number): number {
  const lo = knob.min ?? 0, hi = knob.max ?? 1
  const s = shapeCurve(Math.max(0, Math.min(1, v01)), knob.curve)
  return lo + (hi - lo) * s
}

export function shapeCurve(t: number, curve: ModCurve): number {
  const tc = t < 0 ? 0 : t > 1 ? 1 : t
  switch (curve) {
    case 'linear':
      return tc
    case 'log': {
      const k = 9
      return Math.log(1 + k * tc) / Math.log(1 + k)
    }
    case 'easeIn':
      return tc * tc
    case 'easeOut': {
      const u = 1 - tc
      return 1 - u * u
    }
    case 'cubic':
      return tc * tc * tc
    case 'sqrt':
      return Math.sqrt(tc)
    case 'sigmoid': {
      const k = 6
      const s = (x: number): number => 1 / (1 + Math.exp(-k * (x - 0.5)))
      const s0 = s(0)
      const s1 = s(1)
      return (s(tc) - s0) / (s1 - s0)
    }
    case 'smoothstep':
      return tc * tc * (3 - 2 * tc)
    case 'db': {
      const r = Math.pow(10, -3 * (1 - tc))
      const floor = Math.pow(10, -3)
      return (r - floor) / (1 - floor)
    }
    case 'gamma':
      return Math.pow(tc, 2.2)
    case 'step': {
      const N = STEP_COUNT
      const clamped = tc >= 1 ? N - 1 : Math.floor(tc * N)
      return clamped / (N - 1)
    }
    case 'invert':
      return 1 - tc
    case 'exp':
    case 'geom': // geom is a min/max log-space mapping in dataFLOU; on the
    default: {
      // normalized [0,1] axis it degenerates, so it shares exp's shape.
      const k = 3
      return (Math.exp(k * tc) - 1) / (Math.exp(k) - 1)
    }
  }
}

// ── Distribution warp (dataFLOU's warpDistribution) ───────────────────
function warpDistribution(u: number, distribution: number): number {
  const d = Math.max(0, Math.min(1, distribution))
  if (d === 0.5) return u
  const c = u - 0.5
  const sign = c < 0 ? -1 : 1
  const absC = Math.abs(c) * 2
  const strength = 1 + Math.abs(d - 0.5) * 6
  const warped = d > 0.5 ? Math.pow(absC, strength) : Math.pow(absC, 1 / strength)
  return 0.5 + sign * warped * 0.5
}

// ── LFO shapes (dataFLOU's lfo(), incl. the rndSmooth cosine fix) ─────
function lfoValue(
  shape: LfoShape,
  phase: number,
  s: { rndStepValue: number; rndSmoothPrev: number; rndSmoothNext: number }
): number {
  const p = phase - Math.floor(phase)
  switch (shape) {
    case 'sine':
      return Math.sin(p * TWO_PI)
    case 'triangle':
      return p < 0.5 ? p * 4 - 1 : 3 - p * 4
    case 'sawtooth':
      return p * 2 - 1
    case 'square':
      return p < 0.5 ? 1 : -1
    case 'rndStep':
    case 'spastic':
      return s.rndStepValue
    case 'rndSmooth': {
      // Half-period cosine so k rises 0 → 1 monotonically across the cycle
      // and lands exactly on `next` at the wrap (dataFLOU's pop fix).
      const k = 0.5 - 0.5 * Math.cos(p * Math.PI)
      return s.rndSmoothPrev * (1 - k) + s.rndSmoothNext * k
    }
  }
}

// ── Ramp gain (dataFLOU's computeRampGain, free-length variant) ───────
/** The age clock : 0..1 over `hours` of the show since it started, then held,
 *  looped, or back down and up again. */
export function ageValue(age: { hours: number; end: 'hold' | 'loop' | 'bounce' } | undefined, elapsedMs: number): number {
  const len = Math.max(60000, (Number(age?.hours) || 4) * 3600000)
  const k = Math.max(0, elapsedMs) / len
  if (age?.end === 'loop') return k % 1
  if (age?.end === 'bounce') {
    const p = k % 2
    return p <= 1 ? p : 2 - p
  }
  return Math.min(1, k)
}

function rampGain(
  ramp: { rampMs: number; curvePct: number; mode: 'normal' | 'inverted' | 'loop' },
  elapsedMs: number
): number {
  const lenSec = Math.max(0.0001, ramp.rampMs / 1000)
  const elapsedSec = elapsedMs / 1000
  let lin: number
  if (ramp.mode === 'loop') {
    lin = elapsedSec <= 0 ? 0 : (elapsedSec % lenSec) / lenSec
  } else {
    if (elapsedSec <= 0) return ramp.mode === 'inverted' ? 1 : 0
    if (elapsedSec >= lenSec) return ramp.mode === 'inverted' ? 0 : 1
    lin = elapsedSec / lenSec
  }
  const curve = ramp.curvePct ?? 0
  const shaped =
    curve === 0
      ? lin
      : curve > 0
        ? 1 - Math.pow(1 - lin, 1 + (Math.abs(curve) / 100) * 4)
        : Math.pow(lin, 1 + (Math.abs(curve) / 100) * 4)
  return ramp.mode === 'inverted' ? 1 - shaped : shaped
}

// ── ADSR gain (dataFLOU's computeEnvelopeGain, ms variant + loop) ─────
function adsrGain(
  env: {
    attackMs: number
    decayMs: number
    sustainMs: number
    releaseMs: number
    sustainLevel: number
    loop: boolean
  },
  elapsedMs: number
): number {
  const a = env.attackMs / 1000
  const d = env.decayMs / 1000
  const s = env.sustainMs / 1000
  const r = env.releaseMs / 1000
  const total = Math.max(0.0001, a + d + s + r)
  let t = elapsedMs / 1000
  if (env.loop) t = t % total
  const sl = Math.max(0, Math.min(1, env.sustainLevel))
  if (t <= 0) return 0
  if (t < a) return a > 0 ? t / a : 1
  const tA = t - a
  if (tA < d) return d > 0 ? 1 + (sl - 1) * (tA / d) : sl
  const tD = tA - d
  if (tD < s) return sl
  const tS = tD - s
  if (tS < r) return r > 0 ? sl * (1 - tS / r) : 0
  return 0
}

// ── Per-slot runtime state ────────────────────────────────────────────
interface SlotState {
  phase: number
  rndStepValue: number
  rndSmoothPrev: number
  rndSmoothNext: number
  spasticFallAt: number // Spastic HOLD : when the throw drops back down (0 = up for good)
  shHeld: number
  shPrev: number
  shLastAdvanceAt: number
  slewValue: number
  slewTarget: number
  slewLastAdvanceAt: number
  chaosX: number
  chaosLastAdvanceAt: number
  randomValue: number
  randomLastAdvanceAt: number
  arpStep: number
  arpDir: 1 | -1
  arpLastAdvanceAt: number
  audioValue: number // one-pole smoothed audio feature (audio type)
  audioRange: HzRangeState // its frequency band's own memory (flux, transient, pitch)
  clipRead: ClipReadState // a clip's playhead as last read (audio type, from a clip)
  trig: TrigState // an envelope's trigger : its edge detector (envTrigger.ts)
  trigRange: HzRangeState // ... its frequency band's own memory, apart from the audio type's
  trigClip: ClipReadState // ... and its clip's
  visionValue: number // one-pole smoothed picture feature (vision type)
  bodyValue: number // one-pole smoothed body feature (body type)
  ctl: InState // the controller type's input
  take: InState // a takeover's input
  takeW: number // how much the takeover holds the slot (0 : its own motion, 1 : the control)
  bodySeeded: boolean // the body type has written bodyValue (a clutch holds that; never written : it starts from the feature)
  clutchOn: boolean // the clutch is engaged (body type with a clutch)
  clutchCatchAt: number // when the grab's glide began (0 : not gliding)
  clutchShow: number // for the card : 0 no clutch, 1 following, 2 held (let go), 3 held (out of view)
  homeoFeat: number // one-pole smoothed feature (homeostat type)
  homeoBase: number // slow-adapting baseline the controller regulates around
  homeoInt: number // homeostat integrator (accumulated correction, ±0.5)
  homeoSeeded: boolean // false until the baseline is seeded to the first reading
  physPos: number // physics integrator position 0..1
  physVel: number // physics integrator velocity
  physTarget: number // physics spring target (flips on clock)
  physLastAdvanceAt: number // physics clock (re-kick / period base)
  euclidStep: number // euclid : current step index
  euclidEnv: number // euclid : the gate's release envelope (0..1)
  euclidLastAdvanceAt: number
  turingReg: number // turing : the shift register (bitmask, read as a value)
  turingLastAdvanceAt: number
  cellRow: number[] // cellular : the current 1-D generation
  cellLastAdvanceAt: number
  // steps : the run (false : the next tick starts one, at step 1, pass 1)
  stepRun: boolean
  stepIdx: number // the step the clock is on (0-based)
  // passes through the pattern since the run started : 1 = the first, 0 = the
  // run-in before the first step 1 (a run that joined Link's count mid-pattern,
  // a pattern a scene replaced : first and A:B wait for step 1)
  stepPass: number
  stepTick: number // Ableton Link : the shared count of steps it is on (NaN : free)
  stepJoin: boolean // a run just started : its first Link tick decides pass 1 or the run-in
  stepJoinFrom: number // ... and the tick the old run had already played there (NaN : none)
  stepRestartBeat: number // Ableton Link's play : the bar this card starts a run on (NaN : none)
  stepCold: boolean // off or another type since : the next step lands at once, no slide from a stale level
  stepDue: boolean // the step is still to come (a swung one waits)
  stepFired: boolean // ... it came and played (the card lights it)
  stepFrom: number // the output slides from this value...
  stepTo: number // ... to this one...
  stepAt: number // ... from then (ms)...
  stepDur: number // ... over this long (ms; 0 = a hard step)
  stepLastAdvanceAt: number // when the step the clock is on began (straight, before swing)
  startedAt: number // ramp/adsr time base (reset by retrigger)
}

// Ableton Link : the clocks a BPM-synced modulator keeps (its last step's
// time), nudged onto the shared grid. lfo and motion keep a phase instead.
const LINK_CLOCKS: Partial<Record<ModulatorConfig['type'], keyof SlotState>> = {
  arp: 'arpLastAdvanceAt',
  random: 'randomLastAdvanceAt',
  sh: 'shLastAdvanceAt',
  slew: 'slewLastAdvanceAt',
  chaos: 'chaosLastAdvanceAt',
  euclid: 'euclidLastAdvanceAt',
  turing: 'turingLastAdvanceAt',
  cellular: 'cellLastAdvanceAt',
  physics: 'physLastAdvanceAt'
}

/** The signed distance to the nearest whole number, in (-0.5, 0.5]. */
const nearestWhole = (x: number): number => x - Math.round(x)

/** Slide a clock toward the Link grid : `cycles` is how many of its cycles
 *  the Link beats say have passed. About 0.3 s to settle, a nudge a frame,
 *  never a jump (organic stays free : its wobble is the point). */
function lockToLink(type: ModulatorConfig['type'], s: SlotState, cycles: number, hz: number, now: number, dt: number): void {
  const k = Math.min(1, dt / 0.3)
  if (type === 'lfo' || type === 'motion') {
    s.phase -= nearestWhole(s.phase - cycles) * k
    return
  }
  const field = LINK_CLOCKS[type]
  if (!field) return
  const period = 1000 / hz
  const gridLast = now - (cycles - Math.floor(cycles)) * period
  const cur = s[field] as number
  ;(s as unknown as Record<string, number>)[field] = cur - nearestWhole((cur - gridLast) / period) * period * k
}

function makeSlot(now: number): SlotState {
  return {
    phase: 0,
    rndStepValue: 0,
    rndSmoothPrev: 0,
    rndSmoothNext: Math.random() * 2 - 1,
    spasticFallAt: 0,
    shHeld: 0,
    shPrev: 0,
    shLastAdvanceAt: now,
    slewValue: 0,
    slewTarget: 1,
    slewLastAdvanceAt: now,
    chaosX: 0.5,
    chaosLastAdvanceAt: now,
    randomValue: 0.5,
    randomLastAdvanceAt: now,
    arpStep: 0,
    arpDir: 1,
    arpLastAdvanceAt: now,
    audioValue: 0,
    audioRange: hzRangeState(),
    clipRead: newClipReadState(),
    trig: trigState(),
    trigRange: hzRangeState(),
    trigClip: newClipReadState(),
    visionValue: 0,
    bodyValue: 0,
    ctl: inState(),
    take: inState(),
    takeW: 0,
    bodySeeded: false,
    clutchOn: false,
    clutchCatchAt: 0,
    clutchShow: 0,
    homeoFeat: 0.5,
    homeoBase: 0.5,
    homeoInt: 0,
    homeoSeeded: false,
    physPos: 0,
    physVel: 0,
    physTarget: 1,
    physLastAdvanceAt: now,
    euclidStep: 0,
    euclidEnv: 0,
    euclidLastAdvanceAt: now,
    turingReg: 0,
    turingLastAdvanceAt: now,
    cellRow: [],
    cellLastAdvanceAt: now,
    stepRun: false,
    stepIdx: 0,
    stepPass: 1,
    stepTick: NaN,
    stepJoin: false,
    stepJoinFrom: NaN,
    stepRestartBeat: NaN,
    stepCold: true,
    stepDue: false,
    stepFired: false,
    stepFrom: 0,
    stepTo: 0,
    stepAt: now,
    stepDur: 0,
    stepLastAdvanceAt: now,
    startedAt: now
  }
}

// steps : a run begins (the card turned on, retriggered, a session loaded,
// Ableton Link's play) : step 1 now, the first pass. With Link the first tick
// decides : joined mid-pattern, the run-in is pass 0 (see the tick). The output
// carries on from where it was : a restart never snaps the value.
function startSteps(s: SlotState, now: number): void {
  // (the tick the old run already played : a join on it under Link never
  // plays that step twice, nor draws its chance again)
  s.stepJoinFrom = s.stepDue ? NaN : s.stepTick
  s.stepRun = true
  s.stepJoin = true
  s.stepIdx = 0
  s.stepPass = 1
  s.stepTick = NaN
  s.stepDue = true
  s.stepFired = false
  s.stepRestartBeat = NaN
  s.stepLastAdvanceAt = now
}

// steps : the card is off or another type : the next run is a new one, and its
// first step lands at once (no slide from the level it had before).
function coldSteps(s: SlotState): void {
  s.stepRun = false
  s.stepTick = NaN
  s.stepRestartBeat = NaN
  s.stepCold = true
  s.stepFrom = 0
  s.stepTo = 0
  s.stepDur = 0
}

// steps : the output at time t, sliding from one step's value to the next over
// the glide (the half-cosine ease S&H's smoothing uses : no corner at either end).
function stepGlide(s: SlotState, t: number): number {
  if (!(s.stepDur > 0)) return s.stepTo
  const k = Math.max(0, Math.min(1, (t - s.stepAt) / s.stepDur))
  return s.stepFrom + (s.stepTo - s.stepFrom) * (0.5 - 0.5 * Math.cos(k * Math.PI))
}

/** What the steps card shows of a slot : the step the clock is on, whether it
 *  has come yet and played, the pass, and the run. */
export interface StepView {
  idx: number
  due: boolean
  fired: boolean
  pass: number
  run: boolean
}

// Euclidean : does step i carry one of `pulses` onsets spread evenly over `steps`?
// (the Bresenham form of Bjorklund : same even distribution, deterministic.)
function euclidHit(i: number, steps: number, pulses: number): boolean {
  if (pulses <= 0) return false
  if (pulses >= steps) return true
  const j = ((i % steps) + steps) % steps
  return Math.floor(((j + 1) * pulses) / steps) !== Math.floor((j * pulses) / steps)
}

// True when every cell is dead (a plain loop : `.every(x=>x===0)` narrows the
// array's element type to the literal `0` and then blocks the reseed write).
function allDead(row: number[]): boolean {
  for (const x of row) if (x !== 0) return false
  return true
}

// One generation of a 1-D elementary cellular automaton under Wolfram `rule`,
// wrapping at the edges. Neighbourhood (left,centre,right) → 3-bit index → bit.
function cellNext(row: number[], rule: number): number[] {
  const n = row.length
  const out = new Array<number>(n)
  for (let i = 0; i < n; i++) {
    const idx = (row[(i - 1 + n) % n] << 2) | (row[i] << 1) | row[(i + 1) % n]
    out[i] = (rule >> idx) & 1
  }
  return out
}

// A morph runs the OLD modulators in ghost slots 8..15 (forkGhosts) while their
// assignments fade out and the new ones fade in, so a modulated parameter never
// jumps because the next scene changed or switched off its modulator.
const SLOTS = 16

export class ModEngine {
  /** Latest post-curve values, 0..1 per slot : read by the panel's meters
   *  (0..7; 8..15 are a morph's ghosts). */
  readonly values: number[] = new Array(SLOTS).fill(0)
  private slots: SlotState[] = []
  private lastNow = 0
  // FILL (the steps type) : held on the card's button, or latched (Shift-click,
  // a Body rule, a MIDI pad). Runtime only, never in a session : a piece must
  // not open in its fill. One per card; a morph's ghost reads its card's.
  private fillHeld: boolean[] = new Array(8).fill(false)
  private fillLatch: boolean[] = new Array(8).fill(false)
  private fillSubs = new Set<() => void>()

  /** Reset a slot's time base (ramp/adsr restart, phase to 0, arp to step 0,
   *  steps to step 1 of a new run). */
  retrigger(i: number): void {
    const s = this.slots[i]
    if (!s) return
    s.startedAt = this.lastNow
    s.phase = 0
    s.arpStep = 0
    s.arpDir = 1
    s.stepRun = false
  }

  /** Every steps card starts a new run on its next tick (step 1, pass 1) : a
   *  session loaded. The cards only (0..7) : a morph's ghosts carry the old
   *  motion on unbroken. `keep` : the cards that carry on (a pinned one). */
  restartRuns(keep?: (i: number) => boolean): void {
    for (let i = 0; i < 8 && i < this.slots.length; i++) if (!keep?.(i)) this.slots[i].stepRun = false
  }

  /** Ableton Link's play, starting on the bar at `beat` (Link's count) : each
   *  BPM-synced steps card starts its run when ITS count reaches that bar,
   *  that is the beat it reads (the picture's lead), so pass 1 begins on the
   *  step the picture shows at the bar whatever the latency. A card on the Hz
   *  clock carries on. */
  restartRunsAt(beat: number): void {
    if (!Number.isFinite(beat)) return
    for (let i = 0; i < 8 && i < this.slots.length; i++) this.slots[i].stepRestartBeat = beat
  }

  /** A scene, the sequencer or the dice replaced this card's pattern : its
   *  passes count anew from its next step 1 (pass 1 there; the steps before it
   *  are the run-in). The clock is not touched. */
  newPasses(i: number): void {
    const s = i < 8 ? this.slots[i] : undefined
    if (!s || !s.stepRun) return // (a run still to start begins at pass 1 anyway)
    s.stepPass = s.stepIdx === 0 && s.stepDue ? 1 : 0
  }

  /** FILL is on for this card (held or latched). */
  fill(i: number): boolean {
    const k = i & 7
    return this.fillHeld[k] || this.fillLatch[k]
  }
  fillLatched(i: number): boolean {
    return this.fillLatch[i & 7]
  }
  /** FILL while the card's button is held. */
  setFillHeld(i: number, on: boolean): void {
    const k = i & 7
    if (this.fillHeld[k] === on) return
    this.fillHeld[k] = on
    this.emitFill()
  }
  /** FILL kept on (or let go). */
  setFillLatch(i: number, on: boolean): void {
    const k = i & 7
    if (this.fillLatch[k] === on) return
    this.fillLatch[k] = on
    this.emitFill()
  }
  /** Every FILL off (a session loaded). `keep` : the cards that carry on. */
  clearFills(keep?: (i: number) => boolean): void {
    let changed = false
    for (let k = 0; k < 8; k++) {
      if (keep?.(k) || !(this.fillHeld[k] || this.fillLatch[k])) continue
      this.fillHeld[k] = false
      this.fillLatch[k] = false
      changed = true
    }
    if (changed) this.emitFill()
  }
  /** Hear FILL change (the card's button). */
  onFill = (fn: () => void): (() => void) => {
    this.fillSubs.add(fn)
    return () => {
      this.fillSubs.delete(fn)
    }
  }
  private emitFill(): void {
    for (const fn of this.fillSubs) fn()
  }

  /** A body card's clutch, for its dot and meter : 0 no clutch (or off), 1
   *  following, 2 held (let go), 3 held (its hand, face or body out of view). */
  clutchState(i: number): number {
    return this.slots[i]?.clutchShow ?? 0
  }

  /** An envelope's trigger, for its card : the signal it read last (0..1) and
   *  when it last fired (performance.now ms; -Infinity : never). */
  trigView(i: number): { value: number; firedAt: number } | null {
    const s = this.slots[i]
    return s ? { value: s.trig.value, firedAt: s.trig.firedAt } : null
  }

  /** The steps card's view of a slot (null : no such slot yet). */
  stepView(i: number): StepView | null {
    const s = this.slots[i]
    return s ? { idx: s.stepIdx, due: s.stepDue, fired: s.stepFired, pass: s.stepPass, run: s.stepRun } : null
  }

  /** A morph begins : each ghost slot takes over its modulator's exact state
   *  (phase, held values), so the old motion carries on unbroken in the ghost;
   *  and each binding's shaping state likewise (its integrator, its gate). */
  forkGhosts(): void {
    const now = this.lastNow || performance.now()
    while (this.slots.length < SLOTS) this.slots.push(makeSlot(now))
    for (let i = 0; i < 8; i++) {
      this.slots[i + 8] = structuredClone(this.slots[i])
      this.slots[i + 8].stepRestartBeat = NaN // (a ghost never restarts : its motion carries on)
      this.values[i + 8] = this.values[i]
    }
    forkShapeGhosts()
  }

  /** Advance every enabled modulator to `now` and return post-curve values.
   *  `linkBeats` : Ableton Link's beat now (null while Link is off), which the
   *  BPM-synced ones lock to. */
  /** The age clocks start again (⟳ on every age card; `idleOnly` : those set
   *  to start again on an installation's idle return). */
  restartAges(idleOnly = false): void {
    const cfgs = this.lastCfgs
    for (let i = 0; i < 8; i++) {
      const c = cfgs[i]
      if (c?.type === 'age' && (!idleOnly || c.age?.idle) && this.slots[i]) this.slots[i].startedAt = this.lastNow
    }
  }
  private lastCfgs: ModulatorConfig[] = []

  tick(now: number, cfgs: ModulatorConfig[], bpm: number, linkBeats: number | null = null): number[] {
    while (this.slots.length < SLOTS) this.slots.push(makeSlot(now))
    this.lastCfgs = cfgs
    const dtMs = this.lastNow > 0 ? Math.min(200, now - this.lastNow) : 16
    this.lastNow = now
    const dt = dtMs / 1000

    const n = Math.min(SLOTS, Math.max(8, cfgs.length))
    for (let i = 0; i < n; i++) {
      const cfg = cfgs[i]
      const s = this.slots[i]
      // a card that is no longer steps lets its FILL go (it would come back on)
      if (i < 8 && cfg && cfg.type !== 'steps' && (this.fillHeld[i] || this.fillLatch[i])) {
        this.fillHeld[i] = false
        this.fillLatch[i] = false
        this.emitFill()
      }
      if (!cfg || !cfg.enabled) {
        this.values[i] = 0
        coldSteps(s) // (turned back on : a new run)
        s.clutchShow = 0
        s.clutchOn = false // (turned back on : a clutch grabs again, gliding in)
        s.trig.key = '' // (turned back on : a trigger seeds again, never fires at once)
        continue
      }
      if (cfg.type !== 'steps') coldSteps(s)
      s.clutchShow = 0 // (the body case sets it when it has a clutch)
      const hz = effectiveHz(cfg, bpm)
      let v01 = 0
      // Ableton Link : how many of this clock's cycles the shared beats say
      // have passed (null : free, or Link off)
      const linkCycles = linkBeats != null && cfg.sync === 'bpm' && hz > 0 ? (linkBeats * hz * 60) / Math.max(1, bpm) : null
      if (linkCycles != null) lockToLink(cfg.type, s, linkCycles, hz, now, dt)

      // SLIP : the clock still ticks, some ticks just don't fire. Keeping the
      // GRID while dropping the EVENT is what reads as cross-rhythm instead of
      // sloppiness — and it survives BPM sync, which a jittered period would
      // not. Capped below 1 so the top of the dial is sparse, never frozen.
      // Each modulator draws its own coin : the slots slip independently.
      const slipSkip = (): boolean => {
        const p = Math.max(0, Math.min(1, cfg.slip ?? 0)) * 0.85
        return p > 0 && Math.random() < p
      }

      // An envelope's trigger (envTrigger.ts) : the sound in a band, or another
      // slot's output, rising past its line fires the card's own retrigger, so
      // the envelope restarts this very frame. Read every frame, fired or not,
      // so the band's flux memory stays one frame behind. Another slot is read
      // as it stands : this frame's value for a lower slot, the last frame's for
      // a higher one. A morph's ghost (8..15) listens to the ghost of its slot.
      const tg = cfg.trigger
      if (triggerActive(tg, cfg.type)) {
        let raw = 0
        if (tg.from === 'slot') {
          const j = (tg.slot & 7) + (i >= 8 ? 8 : 0)
          raw = j !== i ? this.values[j] ?? 0 : 0
        } else {
          const t = performance.now()
          raw = tg.src
            ? clipAudio.feature(tg.src, tg.feature, tg.band, s.trigClip, t)
            : tg.ch
              ? hzFiltered(tg.lo, tg.hi)
                ? audioBus.stemFeatureInRange(tg.ch, tg.feature, tg.band, tg.lo, tg.hi, s.trigRange, t)
                : audioBus.stemFeature(tg.ch, tg.feature, tg.band, t)
              : hzFiltered(tg.lo, tg.hi)
                ? audioBus.featureInRange(tg.feature, tg.band, tg.lo, tg.hi, s.trigRange, t)
                : audioBus.feature(tg.feature, tg.band)
        }
        if (trigStep(s.trig, tg, trigKey(tg), raw, now)) this.retrigger(i)
      } else s.trig.key = '' // (switched back on : it seeds again, never fires at once)

      switch (cfg.type) {
        case 'lfo': {
          const prevPhase = s.phase
          s.phase += hz * dt
          // Resample stepped/smooth noise on every full-cycle wrap; iterate
          // multiple wraps so a rate jump can't freeze the held value.
          const wraps = Math.floor(s.phase) - Math.floor(prevPhase)
          const spasticShape = cfg.shape === 'spastic'
          const spasticBinary = spasticShape && (cfg.spasticMode ?? 'binary') === 'binary'
          // Spastic HOLD : the throw only decides whether it RISES on a tick; how
          // long it stays up is its own time, then it drops to the bottom (on the
          // next frame : one frame down). A rise while up starts the hold again.
          const hold = spasticShape ? Math.max(0, cfg.spasticHold ?? 0) : 0
          if (wraps > 0) {
            // SPASTIC's whole point is that you can't feel its clock — the
            // speed reads as random, near-polyrhythmic against everything else.
            // In 'binary' that falls straight out of the coin flip: half the
            // ticks land on the value it already holds, so the holds run 1, 2,
            // 3… ticks and the pulse disappears.
            //
            // 'float' therefore CANNOT just draw a new number every tick — that
            // puts the grid right back, and a steady pulse is the one thing
            // Spastic must not have. It takes the same coin flip, so its holds
            // land on the identical distribution; and when it does move it has
            // to move FAR enough to read as a jump, since a tiny step is
            // indistinguishable from a hold and would quietly reintroduce the
            // metronome at half rate.
            for (let w = 0; w < wraps; w++) {
              // SLIP holds the two stepped shapes on a skipped tick. The two
              // shapes hold DIFFERENTLY : rndStep holds a sampled value, so it
              // just skips the resample; rndSmooth is a phase-driven ramp from
              // prev→next, so `prev` must ALWAYS advance to the value it just
              // arrived at (else the next cycle re-ramps from the old prev, a
              // jump backwards) while only the new TARGET is held — that makes
              // the held cycle interpolate flat. Spastic is excluded : its own
              // coin flip already IS this, and stacking would halve its rate.
              const stepped = cfg.shape === 'rndStep' || cfg.shape === 'rndSmooth'
              const slipHold = stepped && slipSkip()
              s.rndSmoothPrev = s.rndSmoothNext
              if (!slipHold) s.rndSmoothNext = Math.random() * 2 - 1
              if (slipHold) continue
              if (spasticShape && hold > 0) {
                if (Math.random() < 0.5) {
                  // binary rises to the top; float to a level of its own, far
                  // enough above the bottom to read as a throw
                  s.rndStepValue = spasticBinary ? 1 : -0.3 + Math.random() * 1.3
                  s.spasticFallAt = now + hold
                }
              } else if (spasticBinary) {
                s.rndStepValue = Math.random() < 0.5 ? -1 : 1
              } else if (spasticShape) {
                if (Math.random() < 0.5) {
                  let next = Math.random() * 2 - 1
                  // Span is -1..1, so 0.7 is a third of the range : big enough
                  // to register as a throw rather than a wobble.
                  for (let g = 0; g < 8 && Math.abs(next - s.rndStepValue) < 0.7; g++) {
                    next = Math.random() * 2 - 1
                  }
                  s.rndStepValue = next
                }
              } else {
                s.rndStepValue = Math.random() * 2 - 1 // rndStep : steady grid
              }
            }
          }
          if (spasticShape) {
            // with HOLD it rests at the bottom between its rises
            if (hold > 0 && (!s.spasticFallAt || now >= s.spasticFallAt)) {
              s.rndStepValue = -1
              s.spasticFallAt = 0
            } else if (hold <= 0) s.spasticFallAt = 0
          }
          v01 = (lfoValue(cfg.shape, s.phase, s) + 1) / 2
          break
        }
        case 'ramp':
          v01 = rampGain(cfg.ramp, now - s.startedAt)
          break
        case 'age':
          v01 = ageValue(cfg.age, now - s.startedAt)
          break
        case 'adsr':
          v01 = adsrGain(cfg.adsr, now - s.startedAt)
          break
        case 'arp': {
          // Stepped level sequence at clock rate : the arp register reduced
          // to its visual essence: N evenly spaced levels walked by mode.
          if (hz > 0) {
            const period = 1000 / hz
            const steps = Math.max(2, Math.min(16, Math.round(cfg.arp.steps)))
            // Guard the catch-up loop against a huge idle gap (slot re-enabled or
            // type switched after minutes): snap forward so one fresh step fires
            // instead of burning idle/period iterations in a single frame.
            if (now - s.arpLastAdvanceAt > period * 4) s.arpLastAdvanceAt = now - period
            while (now - s.arpLastAdvanceAt >= period) {
              // The clock advances whether or not the step does : dropping the
              // EVENT while keeping the GRID is the whole point.
              s.arpLastAdvanceAt += period
              if (slipSkip()) continue
              switch (cfg.arp.mode) {
                case 'up':
                  s.arpStep = (s.arpStep + 1) % steps
                  break
                case 'down':
                  s.arpStep = (s.arpStep - 1 + steps) % steps
                  break
                case 'upDown': {
                  let next = s.arpStep + s.arpDir
                  if (next >= steps) {
                    s.arpDir = -1
                    next = steps - 2
                  } else if (next < 0) {
                    s.arpDir = 1
                    next = 1
                  }
                  s.arpStep = next
                  break
                }
                case 'random':
                  s.arpStep = Math.floor(Math.random() * steps)
                  break
                case 'drunk': {
                  const move = Math.random() < 0.5 ? -1 : 1
                  s.arpStep = Math.max(0, Math.min(steps - 1, s.arpStep + move))
                  break
                }
              }
            }
            v01 = s.arpStep / (steps - 1)
          }
          break
        }
        case 'random': {
          // Clocked uniform random with distribution warp.
          if (hz > 0) {
            const period = 1000 / hz
            if (now - s.randomLastAdvanceAt > period * 4) s.randomLastAdvanceAt = now - period
            while (now - s.randomLastAdvanceAt >= period) {
              s.randomLastAdvanceAt += period
              if (slipSkip()) continue
              s.randomValue = warpDistribution(Math.random(), cfg.random.distribution)
            }
          }
          v01 = s.randomValue
          break
        }
        case 'sh': {
          // Clock-driven stair; probability < 1 can hold a sample across
          // clocks (Turing-machine locked feel); optional cosine smoothing.
          if (hz > 0) {
            const period = 1000 / hz
            const dist = cfg.sh.distribution
            const draw = (): number => {
              if (dist === 0.5) return Math.random() * 2 - 1
              return warpDistribution(Math.random(), dist) * 2 - 1
            }
            if (now - s.shLastAdvanceAt > period * 4) s.shLastAdvanceAt = now - period
            while (now - s.shLastAdvanceAt >= period) {
              s.shLastAdvanceAt += period
              if (Math.random() < Math.max(0, Math.min(1, cfg.sh.probability))) {
                s.shPrev = s.shHeld
                s.shHeld = draw()
              }
            }
            let raw: number
            if (cfg.sh.smooth) {
              const into = now - s.shLastAdvanceAt
              const k = 0.5 - 0.5 * Math.cos(Math.max(0, Math.min(1, into / period)) * Math.PI)
              raw = s.shPrev * (1 - k) + s.shHeld * k
            } else {
              raw = s.shHeld
            }
            v01 = (raw + 1) / 2
          }
          break
        }
        case 'slew': {
          // Clock-rate target + per-tick one-pole toward it with independent
          // rise/fall half-lives. Target flips in place (dataFLOU's fix).
          if (hz > 0) {
            const period = 1000 / hz
            if (now - s.slewLastAdvanceAt > period * 4) s.slewLastAdvanceAt = now - period
            while (now - s.slewLastAdvanceAt >= period) {
              s.slewLastAdvanceAt += period
              s.slewTarget = cfg.slew.randomTarget
                ? Math.random() * 2 - 1
                : s.slewTarget >= 0
                  ? -1
                  : 1
            }
          }
          const goingUp = s.slewTarget > s.slewValue
          const halfLifeMs = Math.max(1, goingUp ? cfg.slew.riseMs : cfg.slew.fallMs)
          const alpha = 1 - Math.pow(2, -dtMs / halfLifeMs)
          s.slewValue += (s.slewTarget - s.slewValue) * alpha
          v01 = (s.slewValue + 1) / 2
          break
        }
        case 'chaos': {
          // Logistic-map iterate at clock rate; clamp away from fixed points
          // so the trajectory never stalls (dataFLOU's recovery).
          if (hz > 0) {
            const period = 1000 / hz
            const r = Math.max(3.4, Math.min(4.0, cfg.chaos.r))
            if (now - s.chaosLastAdvanceAt > period * 4) s.chaosLastAdvanceAt = now - period
            while (now - s.chaosLastAdvanceAt >= period) {
              s.chaosLastAdvanceAt += period
              if (slipSkip()) continue
              let x = s.chaosX
              x = r * x * (1 - x)
              if (!Number.isFinite(x) || x <= 0 || x >= 1) x = 0.1 + Math.random() * 0.8
              s.chaosX = x
            }
          }
          v01 = s.chaosX
          break
        }
        case 'euclid': {
          // Bjorklund gate : advance one step per clock, output 1 on an onset.
          if (hz > 0) {
            const period = 1000 / hz
            const steps = Math.max(2, Math.min(32, Math.round(cfg.euclid.steps)))
            const pulses = Math.max(0, Math.min(steps, Math.round(cfg.euclid.pulses)))
            if (now - s.euclidLastAdvanceAt > period * 4) s.euclidLastAdvanceAt = now - period
            while (now - s.euclidLastAdvanceAt >= period) {
              s.euclidLastAdvanceAt += period
              if (slipSkip()) continue // a skipped tick holds the gate an extra step
              s.euclidStep = (s.euclidStep + 1) % steps
            }
            // Ableton Link : the pattern starts where everyone's grid does
            // (SLIP's held steps would be undone, so it stays free then)
            if (linkCycles != null && !((cfg.slip ?? 0) > 0)) s.euclidStep = ((Math.floor(linkCycles + 0.001) % steps) + steps) % steps
            // The raw gate rises instantly on a pulse step; `decay` gives it a
            // release once the pulse ends, so the output rides continuously
            // between beats instead of snapping 1→0 (decay 0 = a hard gate).
            const gate = euclidHit(s.euclidStep, steps, pulses) ? 1 : 0
            const decay = Math.max(0, Math.min(1, cfg.euclid.decay ?? 0.35))
            if (gate >= s.euclidEnv) s.euclidEnv = gate
            else if (decay < 0.005) s.euclidEnv = 0
            else s.euclidEnv *= Math.exp(-dtMs / (20 * Math.pow(300, decay))) // ~20ms → ~6s
            v01 = s.euclidEnv
          }
          break
        }
        case 'turing': {
          // Shift-register sequence : the falling bit feeds back (loop) unless
          // `mutate` flips it (rewrite). Read the whole register as a value.
          if (hz > 0) {
            const period = 1000 / hz
            const len = Math.max(2, Math.min(16, Math.round(cfg.turing.length)))
            const mask = (1 << len) - 1
            const mutate = Math.max(0, Math.min(1, cfg.turing.mutate))
            if ((s.turingReg & mask) === 0) s.turingReg = (Math.floor(Math.random() * mask) | 1) & mask // seed / revive
            if (now - s.turingLastAdvanceAt > period * 4) s.turingLastAdvanceAt = now - period
            while (now - s.turingLastAdvanceAt >= period) {
              s.turingLastAdvanceAt += period
              if (slipSkip()) continue // hold the register a step
              const outBit = (s.turingReg >> (len - 1)) & 1
              const newBit = Math.random() < mutate ? 1 - outBit : outBit
              s.turingReg = ((s.turingReg << 1) | newBit) & mask
            }
            v01 = (s.turingReg & mask) / mask
          }
          break
        }
        case 'cellular': {
          // 1-D elementary CA advanced one generation per clock; output = density.
          if (hz > 0) {
            const period = 1000 / hz
            const cells = Math.max(8, Math.min(48, Math.round(cfg.cellular.cells)))
            const rule = Math.round(cfg.cellular.rule)
            // (Re)seed with a single centre cell if the row is the wrong size or died.
            if (s.cellRow.length !== cells || allDead(s.cellRow)) {
              s.cellRow = new Array<number>(cells).fill(0)
              s.cellRow[cells >> 1] = 1
            }
            if (now - s.cellLastAdvanceAt > period * 4) s.cellLastAdvanceAt = now - period
            while (now - s.cellLastAdvanceAt >= period) {
              s.cellLastAdvanceAt += period
              if (slipSkip()) continue // hold the generation a step
              s.cellRow = cellNext(s.cellRow, rule)
              if (allDead(s.cellRow)) s.cellRow[cells >> 1] = 1 // revive if it dies out
            }
            let live = 0
            for (const x of s.cellRow) live += x
            v01 = live / cells
          }
          break
        }
        case 'steps': {
          // Step sequencer : one step per clock tick, each played or not by its
          // own condition, every second step late by the swing. With Ableton
          // Link (a BPM division) the step number IS the shared count (the
          // right step again after any jump; step 1 on the bar when the length
          // fits the bar) and the time inside a step its phase; free, it keeps
          // the wall clock like the other rhythm types.
          const sc = stepsOf(cfg)
          const len = stepLength(sc)
          // Ableton Link's play (restartRunsAt) : a BPM-synced card starts its
          // run when its own count (the lead beat it reads) reaches the bar,
          // before that tick's step plays; a card on the Hz clock carries on
          if (!Number.isNaN(s.stepRestartBeat)) {
            if (cfg.sync !== 'bpm' || linkCycles == null || linkBeats == null) s.stepRestartBeat = NaN
            else if (linkBeats >= s.stepRestartBeat - 1e-6) startSteps(s, now)
          }
          if (!s.stepRun) startSteps(s, now)
          if (hz > 0) {
            const period = 1000 / hz
            const lateMs = swingLate(sc.swing) * period
            const late = (k: number): number => (k % 2 === 1 ? lateMs : 0)
            const fill = this.fill(i)
            const glide = Math.max(0, Math.min(1, Number(sc.glide) || 0))
            // A step comes (`at` : when it was due, so a late frame still glides
            // from the right moment) : it plays when it is on and its condition
            // holds on this pass. One that does not play leaves the output
            // where it is, or with rest = zero sends it to 0.
            const play = (at: number): void => {
              const k = s.stepIdx
              const plays = !!sc.on[k] && condPlays(parseStepCond(sc.cond[k]), s.stepPass, fill)
              s.stepDue = false
              s.stepFired = plays
              if (!plays && sc.rest !== 'zero') return
              const to = plays ? Math.max(0, Math.min(1, Number(sc.values[k]) || 0)) : 0
              // (a card just turned on lands on its step : no slide from the old level)
              s.stepFrom = s.stepCold ? to : stepGlide(s, at)
              s.stepCold = false
              s.stepTo = to
              s.stepAt = at
              // the slide spans `glide` of this step's own length (swing makes
              // the two steps of a pair uneven)
              const next = k + 1 >= len ? 0 : k + 1
              s.stepDur = glide * (period + late(next) - late(k))
            }
            // the length shrank under the playhead : nothing plays past the
            // end, the next tick goes on from step 1
            if (s.stepIdx >= len) {
              s.stepIdx = len - 1
              s.stepDue = false
              s.stepFired = false
            }
            if (linkCycles != null) {
              const tick = Math.floor(linkCycles + 1e-6)
              const into = (linkCycles - tick) * period // ms into the step
              if (tick !== s.stepTick) {
                const d = tick - s.stepTick
                if (d > 0 && d <= 64) {
                  // the next step(s) : each one still due plays first, in order
                  for (let t = s.stepTick + 1; t <= tick; t++) {
                    if (s.stepDue) play(now - (linkCycles - (t - 1)) * period + late(s.stepIdx))
                    s.stepIdx = ((t % len) + len) % len
                    if (s.stepIdx === 0) s.stepPass++
                    s.stepDue = true
                  }
                } else {
                  // joined the shared count, or it jumped : the step it says
                  s.stepIdx = ((tick % len) + len) % len
                  if (s.stepJoin) {
                    // a run joining mid-pattern : its run-in is pass 0, pass 1
                    // starts at the first step 1 (the step the old run already
                    // played on this tick does not play again)
                    const played = tick === s.stepJoinFrom
                    s.stepPass = s.stepIdx === 0 && !played ? 1 : 0
                    s.stepDue = !played
                  } else s.stepDue = true
                }
                s.stepTick = tick
              }
              s.stepJoin = false
              // (free time carries on from here when Link stops)
              s.stepLastAdvanceAt = now - into
              if (s.stepDue && into >= late(s.stepIdx)) play(now - into + late(s.stepIdx))
            } else {
              s.stepTick = NaN
              s.stepJoin = false
              // after a hitch (a long frame, a hidden window) : the clock jumps by
              // whole steps, the skipped ones pass silently (their passes counted),
              // so the pattern stays on its beat; the last one plays below
              const gap = now - s.stepLastAdvanceAt
              if (gap > period * 4) {
                const skip = Math.floor(gap / period) - 1
                const total = s.stepIdx + skip
                s.stepLastAdvanceAt += skip * period
                s.stepPass += Math.floor(total / len)
                s.stepIdx = total % len
                s.stepDue = false
              }
              while (now - s.stepLastAdvanceAt >= period) {
                // a swung step a frame skipped over still plays, before the next
                if (s.stepDue) play(s.stepLastAdvanceAt + late(s.stepIdx))
                s.stepLastAdvanceAt += period
                s.stepIdx = s.stepIdx + 1 >= len ? 0 : s.stepIdx + 1
                if (s.stepIdx === 0) s.stepPass++
                s.stepDue = true
              }
              if (s.stepDue && now - s.stepLastAdvanceAt >= late(s.stepIdx)) play(s.stepLastAdvanceAt + late(s.stepIdx))
            }
          }
          v01 = stepGlide(s, now)
          break
        }
        case 'audio': {
          // Follow one feature off the audio bus (OSC/local), or off a slot's
          // clip at its playhead (clipAudio.ts). Unclocked : the signal IS the
          // clock. One-pole smoothing tames it toward the value.
          const a = cfg.audio
          if (a) {
            // (a frequency band reads the live spectrum : a clip's sound has none)
            // (a stem : the input's own channels, apart from the audio tab's pick)
            const raw = a.src
              ? clipAudio.feature(a.src, a.feature, a.band, s.clipRead, performance.now())
              : a.ch
                ? hzFiltered(a.lo, a.hi)
                  ? audioBus.stemFeatureInRange(a.ch, a.feature, a.band, a.lo ?? 0, a.hi ?? AUDIO_HZ_MAX, s.audioRange, performance.now())
                  : audioBus.stemFeature(a.ch, a.feature, a.band, performance.now())
                : hzFiltered(a.lo, a.hi)
                  ? audioBus.featureInRange(a.feature, a.band, a.lo ?? 0, a.hi ?? AUDIO_HZ_MAX, s.audioRange, performance.now())
                  : audioBus.feature(a.feature, a.band)
            const sm = Math.max(0, Math.min(0.99, a.smooth ?? 0))
            // dt-normalized one-pole : retain `sm` per 60fps frame, then scale by
            // the real dt so the follower's speed doesn't ride the frame rate
            // (sm=0 stays instant). Preserves the old fixed-(1−sm) feel at 60fps.
            s.audioValue += (raw - s.audioValue) * (1 - Math.pow(sm, dtMs / FR_MS))
            v01 = s.audioValue
          }
          break
        }
        case 'vision': {
          // Follow one feature off the vision bus (the composited PICTURE, one
          // frame behind). Unclocked : the image is the clock. One-pole smoothed.
          const vc = cfg.vision
          if (vc) {
            const raw = visionBus.feature(vc.feature)
            const sm = Math.max(0, Math.min(0.99, vc.smooth ?? 0))
            // dt-normalized one-pole (see the audio case) : frame-rate-independent.
            s.visionValue += (raw - s.visionValue) * (1 - Math.pow(sm, dtMs / FR_MS))
            v01 = s.visionValue
          }
          break
        }
        case 'body': {
          // Follow one feature off the body bus (the live WEBCAM of the performer :
          // hand / pose landmarks). Unclocked : the room is the clock. One-pole
          // smoothed exactly like the audio / vision cases.
          const bc = cfg.body
          if (bc) {
            const raw = bodyBus.feature(bc.feature)
            const sm = Math.max(0, Math.min(0.99, bc.smooth ?? 0))
            if (!bc.clutch) {
              s.bodyValue += (raw - s.bodyValue) * (1 - Math.pow(sm, dtMs / FR_MS))
              s.clutchOn = false
            } else {
              // The CLUTCH (engine/bodyClutch.ts) : follow only while the clutch
              // feature is past its threshold (hysteresis : it never chatters),
              // else hold the last value. Out of view (the clutch's body part
              // or this feature's own) holds too and lets go, so a lost hand
              // never moves the parameter and a returning one grabs again only
              // by crossing the band. The grab glides in (~0.3 s) from the held
              // value to the hand rather than cutting.
              if (!s.bodySeeded) s.bodyValue = raw // nothing held yet : start where the feature is
              const seen = bodyBus.inView(bc.clutch) && bodyBus.inView(bc.feature)
              const was = s.clutchOn
              s.clutchOn = seen && clutchEngaged(was, bodyBus.feature(bc.clutch), bc.clutchAt ?? CLUTCH_AT_DEFAULT, !!bc.clutchInvert)
              if (s.clutchOn && !was) s.clutchCatchAt = now || 1
              if (s.clutchOn) {
                const catching = s.clutchCatchAt > 0
                s.bodyValue += (raw - s.bodyValue) * clutchStepK(sm, dtMs, catching, FR_MS)
                if (catching && (Math.abs(raw - s.bodyValue) < CLUTCH_CATCH_EPS || now - s.clutchCatchAt > CLUTCH_CATCH_MAX_MS)) s.clutchCatchAt = 0
              } else {
                s.clutchCatchAt = 0
              }
              s.clutchShow = s.clutchOn ? 1 : seen ? 2 : 3
            }
            s.bodySeeded = true
            v01 = s.bodyValue
          }
          break
        }
        case 'controller': {
          // The slot is a control : what its learned input plays (a fader, a
          // note's envelope). Unclocked : the hand is the clock. Quiet, it holds.
          v01 = playInput(controlBus.get(`in:${i & 7}`), cfg.controller ?? DEFAULT_CONTROLLER, s.ctl, dtMs)
          break
        }
        case 'homeostat': {
          // Negative-feedback controller (AGC-as-modulator). Watch a picture
          // feature and regulate it around a SELF-ADAPTING baseline, so a feature
          // that naturally sits high or low (edges, motion…) still gives full
          // control range instead of pinning a rail. The signed deviation from
          // baseline, scaled by `range`, is compared to `setpoint` (0.5 = hold at
          // baseline; higher/lower biases above/below it). The error is integrated
          // into a corrective output centred on 0.5, so a `replace`-mode binding
          // nudges the bound param to hold the feature — parking the rig at the
          // chosen edge-of-chaos level. `adapt` sets how fast the baseline
          // re-centres (low = hold a level, high = only fight quick swings). The
          // binding depth's SIGN sets plant polarity; the integrator is clamped
          // (anti-windup) so a mis-signed or dead loop saturates, never runs away.
          const hc = cfg.homeostat
          if (hc) {
            const raw = visionBus.feature(hc.feature)
            if (!s.homeoSeeded) {
              s.homeoFeat = raw
              s.homeoBase = raw
              s.homeoSeeded = true
            }
            s.homeoFeat += (raw - s.homeoFeat) * (1 - Math.pow(0.7, dtMs / FR_MS)) // fixed light de-noise (dt-normalized : 0.3/frame @ 60fps)
            // Slow baseline the loop regulates around (0.02 → ~2 Hz re-centre).
            const adapt = Math.max(0, Math.min(1, hc.adapt ?? 0.3))
            const baseRate = Math.min(1, (0.02 + adapt * 2) * dt)
            s.homeoBase += (s.homeoFeat - s.homeoBase) * baseRate
            // GAIN = grip : one knob for both deviation sensitivity and drive.
            const g = Math.max(0, Math.min(1, hc.gain ?? 0.4))
            const sens = 1 + g * 8 // 1…9× — fills the control span from small swings
            const norm = Math.max(0, Math.min(1, 0.5 + (s.homeoFeat - s.homeoBase) * sens))
            const set = Math.max(0, Math.min(1, hc.setpoint ?? 0.5))
            const error = set - norm
            const ki = 0.05 + g * 1.2 // integral rate (per unit-error · second)
            s.homeoInt = Math.max(-0.5, Math.min(0.5, s.homeoInt + error * ki * dt))
            v01 = 0.5 + s.homeoInt + error * (g * 0.3) // + a light proportional snap
          }
          break
        }
        case 'organic': {
          // Irregular periodicity + perpetual variation: a
          // base undulation plus INCOMMENSURATE partials whose phases slowly
          // DRIFT against each other : so the waveform is non-sinusoidal and
          // never repeats. `variation` grows the partials + a period wobble.
          // At variation 0 it degenerates to a clean sine.
          const varn = Math.max(0, Math.min(1, cfg.organic?.variation ?? 0.5))
          const td = now * 0.001
          const wobble = 0.5 * Math.sin(td * 0.11) + 0.5 * Math.sin(td * 0.067) // ~[-1,1]
          s.phase += hz * dt * (1 + varn * 0.8 * wobble)
          const p = s.phase * TWO_PI
          let v = Math.sin(p)
          v += varn * 0.7 * Math.sin(p * 1.71 + td * 0.31)
          v += varn * 0.4 * Math.sin(p * 2.93 + td * 0.47)
          v += varn * 0.22 * Math.sin(p * 0.51 - td * 0.19)
          const norm = 1 + varn * 1.32
          v01 = (v / norm) * 0.5 + 0.5
          break
        }
        case 'physics': {
          // Force-driven scalar motion. The clock re-kicks/relaunches; damping
          // sets restitution / settle. Integrated with a clamped dt for
          // stability across frame hitches.
          const period = hz > 0 ? 1000 / hz : 2000
          let kicked = false
          if (now - s.physLastAdvanceAt >= period) {
            // Snap the clock forward without spamming re-kicks after a stall.
            s.physLastAdvanceAt += period * Math.floor((now - s.physLastAdvanceAt) / period)
            kicked = true
          }
          const damp = Math.max(0, Math.min(1, cfg.physics?.damping ?? 0.5))
          const dtc = Math.min(0.04, dt)
          switch (cfg.physics?.motion ?? 'bounce') {
            case 'bounce': {
              // A real bouncing ball: launched to apex ≈ 1, losing energy at each
              // contact (restitution) so successive arcs shrink and quicken
              // (the Zeno feel), then resting until the next clock kick.
              const g = 14
              const r = 0.85 - damp * 0.58 // restitution 0.85 → 0.27
              if (kicked) {
                s.physPos = 0
                s.physVel = Math.sqrt(2 * g) // launch so the apex lands near 1
              }
              s.physVel -= g * dtc
              s.physPos += s.physVel * dtc
              if (s.physPos <= 0) {
                s.physPos = 0
                s.physVel = -s.physVel * r
              }
              v01 = s.physPos
              break
            }
            case 'spring': {
              // Damped harmonic oscillator toward an alternating target. `damp`
              // maps the damping ratio ζ from bouncy-underdamped to smooth-
              // critical: F = k·(target−x) − c·v, c = 2ζ√k (semi-implicit Euler).
              if (kicked) s.physTarget = s.physTarget > 0.5 ? 0 : 1
              const k = 90
              const zeta = 0.1 + damp * 0.9
              const c = 2 * zeta * Math.sqrt(k)
              s.physVel += (k * (s.physTarget - s.physPos) - c * s.physVel) * dtc
              s.physPos += s.physVel * dtc
              v01 = s.physPos
              break
            }
            case 'riser': {
              // Accelerating anticipation ramp, snapping back each period.
              const k = Math.max(0, Math.min(1, (now - s.physLastAdvanceAt) / period))
              v01 = k * k
              break
            }
          }
          break
        }
        case 'motion': {
          // Named motion archetypes + force behaviours —
          // each a characteristic scalar trajectory over one clocked cycle.
          s.phase += hz * dt
          const p = s.phase - Math.floor(s.phase) // [0,1) cycle position
          const shape = cfg.motion?.shape ?? 'oscillation'
          switch (shape) {
            case 'ascent': v01 = p * p; break // accelerating rise
            case 'descent': v01 = (1 - p) * (1 - p); break // decelerating fall
            case 'oscillation': v01 = 0.5 - 0.5 * Math.cos(TWO_PI * p); break
            case 'rotation': v01 = p; break // continuous wrap (angle)
            case 'dilation': v01 = 1 - (1 - p) * (1 - p); break // ease-out expand
            case 'contraction': v01 = 1 - Math.sqrt(p); break // quick pull-in
            case 'convergence': v01 = 0.5 + 0.5 * Math.cos(TWO_PI * 3 * p) * (1 - p); break // damped → centre
            case 'divergence': v01 = 0.5 + 0.5 * Math.sin(TWO_PI * 3 * p) * p; break // grows from centre
            case 'gravity': {
              // Bouncing fall: a parabola per cycle, energy bleeding across it.
              const b = Math.abs(Math.sin(Math.PI * p * 2.0))
              v01 = 1 - b * (0.4 + 0.6 * (1 - p))
              break
            }
            case 'wind': {
              // Gusty drift : summed incommensurate sines, never quite repeating.
              const td = now * 0.001
              v01 = 0.5 + 0.28 * Math.sin(TWO_PI * p) + 0.14 * Math.sin(td * 1.7 + 1.0) + 0.08 * Math.sin(td * 0.53)
              break
            }
            case 'attract': v01 = 1 - Math.pow(1 - p, 3); break // ease toward a pole, hold
            case 'drag': v01 = Math.exp(-3.2 * p); break // launch then decay to rest
          }
          break
        }
      }

      // TAKEOVER : the slot's control (mod:take:<slot>) takes it over from its
      // own motion while you play it, then hands it back : a fader comes in fast
      // (TAKE_CATCH_MS), holds holdMs after your hand stops and glides back over
      // backMs; a note pulls it to its velocity on its envelope (the release is
      // the way back). Every binding of the slot follows, as for its own motion.
      if (cfg.type !== 'controller') {
        const te = controlBus.get(`take:${i & 7}`)
        if (te) {
          const tk = cfg.takeover ?? DEFAULT_TAKEOVER
          const x = playInput(te, tk, s.take, dtMs)
          if (te.note) {
            s.takeW = s.take.env
            v01 += (s.take.top - v01) * s.takeW
          } else {
            const playing = te.at > 0 && now - te.at < Math.max(0, tk.holdMs)
            s.takeW = playing
              ? Math.min(1, s.takeW + dtMs / TAKE_CATCH_MS)
              : tk.backMs <= 0 ? 0 : Math.max(0, s.takeW - dtMs / tk.backMs)
            v01 += (x - v01) * s.takeW
          }
        } else s.takeW = 0
      }
      this.values[i] = shapeCurve(Math.max(0, Math.min(1, v01)), cfg.curve)
    }
    return this.values
  }
}

// One engine per renderer : App's frame loop ticks it; the modulation panel
// reads `.values` for its meters.
export const modEngine = new ModEngine()

// ── Factory defaults ──────────────────────────────────────────────────
export function makeDefaultModulator(): ModulatorConfig {
  return {
    type: 'lfo',
    enabled: false,
    sync: 'free',
    rateHz: 0.2,
    divisionIdx: 7, // 1/1
    dotted: false,
    triplet: false,
    curve: 'linear',
    shape: 'sine',
    ramp: { rampMs: 4000, curvePct: 0, mode: 'loop' },
    adsr: {
      attackMs: 500,
      decayMs: 1000,
      sustainMs: 2000,
      releaseMs: 1000,
      sustainLevel: 0.7,
      loop: true
    },
    arp: { steps: 8, mode: 'up' },
    random: { distribution: 0.5 },
    sh: { probability: 1, smooth: false, distribution: 0.5 },
    slew: { riseMs: 200, fallMs: 400, randomTarget: true },
    chaos: { r: 3.8 },
    audio: { feature: 'level', band: 0, smooth: 0.2 },
    vision: { feature: 'brightness', smooth: 0.3 },
    body: { feature: 'handRightHeight', smooth: 0.3 },
    organic: { variation: 0.5 },
    physics: { motion: 'bounce', damping: 0.5 },
    motion: { shape: 'oscillation' },
    homeostat: { feature: 'edges', setpoint: 0.5, gain: 0.4, adapt: 0.3 },
    euclid: { steps: 16, pulses: 5, decay: 0.35 },
    turing: { length: 8, mutate: 0.15 },
    cellular: { rule: 90, cells: 24 },
    steps: defaultSteps(),
    controller: { ...DEFAULT_CONTROLLER },
    age: { hours: 4, end: 'hold', idle: false }
  }
}

export function makeDefaultModulators(): ModulatorConfig[] {
  return Array.from({ length: 8 }, () => makeDefaultModulator())
}

// Live modulated value per target key : the UI's sliders read this each rAF
// to move with the modulation (the dataFLOU behaviour). Key format matches
// the store's modTargetKey exactly.
// A layer's Vary, every dice and every Vary button (target kind 'fire') are
// TRIGGERS. The engine writes values every frame; firing on one needs an EDGE,
// and the press itself is a store edit the engine must not make. So the edge is
// detected here and handed out, exactly as a capture error is : App registers a
// handler (autoFire.ts) that presses the button silently (an auto-fire must not
// flood the 100-level undo history) and keeps it to its slowest rate.
// Keyed by the button's key (a layer's Vary : `act:layer:<i>:vary`).
let fireTrigger: ((key: string, everyMs: number | undefined) => void) | null = null
export function setFireTrigger(fn: ((key: string, everyMs: number | undefined) => void) | null): void {
  fireTrigger = fn
}
// This frame's drive per button : the HIGHEST of all its drivers (two
// modulators, a modulator and a Meta knob, a morph's outgoing rows), tested
// ONCE a frame by flushFireEdges. Each driver used to test on its own against
// one shared last value, so two drivers that sat either side of the middle
// fired the layer on every frame : sixty variations a second.
const fireFrame = new Map<string, number>()
// the slowest re-fire its bindings ask for (ms; absent : the default)
const fireEvery = new Map<string, number>()
// Per button : true while the drive is high (fired, waiting to fall back below
// the re-arm level).
const fireHigh = new Map<string, boolean>()
const FIRE_REARM = 0.4
function fireEdge(key: string, x: number, every?: number): void {
  fireFrame.set(key, Math.max(fireFrame.get(key) ?? 0, x))
  if (typeof every === 'number' && Number.isFinite(every)) fireEvery.set(key, Math.max(fireEvery.get(key) ?? 0, every))
}
/** Once a frame, after every modulation path : press each button whose drive
 *  crossed the middle going UP. One press per crossing, so a slow LFO fires once
 *  a cycle rather than on every frame it spends high. It re-arms only below
 *  0.4, so a drive hovering at the middle (a noisy follower) fires once rather
 *  than chattering. A button seen for the first time (a binding just made, a
 *  session just loaded, a knob just grabbed) takes its state WITHOUT firing :
 *  a drive that is already high has not crossed anything. How often a button
 *  may fire is the handler's (autoFire.ts : its `every`, never under 250 ms). */
export function flushFireEdges(): void {
  for (const [key, x] of fireFrame) {
    const high = fireHigh.get(key)
    if (high === undefined) fireHigh.set(key, x >= 0.5)
    else if (!high && x >= 0.5) {
      fireHigh.set(key, true)
      fireTrigger?.(key, fireEvery.get(key))
    } else if (high && x < FIRE_REARM) fireHigh.set(key, false)
  }
  // a button nothing drives any more forgets, so its next binding seeds again
  for (const key of fireHigh.keys()) if (!fireFrame.has(key)) fireHigh.delete(key)
  fireFrame.clear()
  fireEvery.clear()
}

export const liveModValues = new Map<string, number>()
// Live modulated Meta-knob positions (0..1) : the dials read these each rAF.
export const metaLiveValues = new Map<number, number>()

// ── Sonify probe modulation ───────────────────────────────────────────
// The Sonify page's probes (scan lines, orbit, raster rect) + pitches as
// mod-matrix / Meta targets. Values land in `sonifyModValues` (REAL units);
// the sonify engine reads them each tick and overlays them onto its config.
// Pitch params live in NOTE space (24..72) : the engine snaps/convert them.
export const SONIFY_MOD_DESCS: Record<string, { min: number; max: number; def: number }> = {
  spectraX: { min: 0, max: 1, def: 0.5 },
  filterX: { min: 0, max: 1, def: 0.5 },
  orbitX: { min: 0, max: 1, def: 0.5 },
  orbitY: { min: 0, max: 1, def: 0.5 },
  orbitR: { min: 0.02, max: 0.5, def: 0.25 },
  orbitPitch: { min: 24, max: 72, def: 45 },
  rasterX: { min: 0, max: 0.9, def: 0.35 },
  rasterY: { min: 0, max: 0.9, def: 0.35 },
  rasterW: { min: 0.04, max: 0.9, def: 0.3 },
  rasterH: { min: 0.03, max: 0.9, def: 0.3 },
  rasterPitch: { min: 24, max: 72, def: 45 },
  // simple scalar targets (SONI_SIMPLE_MODS)
  spectraGain: { min: 0, max: 1, def: 0.5 },
  spectraGamma: { min: 0.5, max: 4, def: 1.8 },
  spectraSweep: { min: 0.02, max: 4, def: 0.25 },
  spectraBreath: { min: 0, max: 1, def: 0 },
  orbitDrive: { min: 0.2, max: 4, def: 1 },
  orbitSmooth: { min: 0, max: 1, def: 0.5 },
  flowDur: { min: 0.02, max: 0.4, def: 0.09 },
  flowColour: { min: 0, max: 1, def: 0.6 },
  eventsDecay: { min: 0, max: 1, def: 0.35 },
  // Signal : the synth (decay, tone, fm) AND the scan (rate, spread, thresh,
  // density, snap). The scan runs on the main thread and reads these through
  // sonifyModValues, so all eight move the sound, unlike a detector that reads
  // only its base config.
  signalDecay: { min: 0, max: 1, def: 0.3 },
  signalTone: { min: 0, max: 1, def: 0.6 },
  signalFm: { min: 0, max: 1, def: 0.4 },
  signalRate: { min: 0.25, max: 64, def: 8 },
  signalSpread: { min: 0, max: 1, def: 0.5 },
  signalThresh: { min: 0, max: 1, def: 0.5 },
  signalDensity: { min: 0, max: 1, def: 0.35 },
  signalSnap: { min: 0, max: 1, def: 1 },
  rasterSmooth: { min: 0, max: 1, def: 0 },
  rasterTone: { min: 0, max: 1, def: 0.6 },
  sstvLine: { min: 1, max: 60, def: 12 },
  sstvDev: { min: 0.25, max: 2, def: 1 },
  filterQ: { min: 0, max: 1, def: 0.5 },
  filterSweep: { min: 0.02, max: 4, def: 0.25 },
  chordTone: { min: 0, max: 1, def: 0.3 },
  chordSpread: { min: 0, max: 1, def: 0.6 },
  chordAttack: { min: 0.02, max: 3, def: 0.4 },
  chordVoices: { min: 2, max: 16, def: 7 }, // a whole number of notes (sonify.ts rounds it)
  collageReso: { min: 0, max: 1, def: 0.5 },
  asmReso: { min: 0, max: 1, def: 0.3 },
  asmRing: { min: 0, max: 1, def: 0.5 },
  asmWidth: { min: 0, max: 1, def: 0.8 },
  asmAccent: { min: 0, max: 1, def: 0.4 },
  asmBank: { min: 0, max: 1, def: 0 },
  collageRing: { min: 0, max: 1, def: 0.5 },
  collageWidth: { min: 0, max: 1, def: 1 },
  collageBank: { min: 0, max: 1, def: 0 },
  collageDecay: { min: 0, max: 1, def: 0.5 },
  collageCutoff: { min: 0, max: 1, def: 1 },
  collageWaves: { min: 0, max: 1, def: 0 },
  collageDetune: { min: 0, max: 1, def: 0 },
  chordWaves: { min: 0, max: 1, def: 0 },
  chordNoise: { min: 0, max: 1, def: 0 },
  chordAir: { min: 0, max: 1, def: 0.4 },
  fxSend: { min: 0, max: 1, def: 0 },
  fxReverb: { min: 0, max: 1, def: 0.6 },
  fxDelay: { min: 0, max: 1, def: 0.35 },
  // the key sequencer's Every on its slider's log map (0 = 250 ms, 1 = 5 min;
  // the default 0.42 is 5 s) : a swing moves it by ratios, as the ear hears time
  keyEvery: { min: 0, max: 1, def: 0.4225 },
  // the Synth (synthPlay.ts) : its sound and gain (the worklet's engine), the
  // PICTURE amount and the sense (the play side), the patchbay depths
  synthTimbre: { min: 0, max: 1, def: 0.5 },
  synthHarmonics: { min: 0, max: 1, def: 0.3 },
  synthMorph: { min: 0, max: 1, def: 0 },
  synthCutoff: { min: 0, max: 1, def: 0.6 },
  synthReso: { min: 0, max: 1, def: 0.25 },
  synthDrive: { min: 0, max: 1, def: 0.15 },
  synthEnvAmt: { min: -1, max: 1, def: 0.3 },
  synthGlide: { min: 0, max: 1, def: 0.1 },
  synthDrift: { min: 0, max: 1, def: 0.2 },
  synthLevel: { min: 0, max: 1, def: 0.7 },
  synthGain: { min: 0, max: 1, def: 0.7 },
  synthPicture: { min: 0, max: 1, def: 0.8 },
  synthSens: { min: 0, max: 1, def: 0.5 },
  synthDVel: { min: -1, max: 1, def: 0.8 },
  synthDTimbre: { min: -1, max: 1, def: 0.5 },
  synthDHarm: { min: -1, max: 1, def: 0.5 },
  synthDMorph: { min: -1, max: 1, def: 0.4 },
  synthDCutoff: { min: -1, max: 1, def: 0.6 },
  synthDReso: { min: -1, max: 1, def: 0.3 },
  synthDDrive: { min: -1, max: 1, def: 0.3 },
  synthDEnv: { min: -1, max: 1, def: -0.7 },
  synthDPan: { min: -1, max: 1, def: 0.8 },
  synthDBend: { min: -1, max: 1, def: 0.2 },
  // Signal's Picture Play (signalPlay.ts) : the sense, the PICTURE amount, the
  // patchbay depths (their defaults : defaultSignalPatch)
  signalSens: { min: 0, max: 1, def: 0.5 },
  signalPicture: { min: 0, max: 1, def: 0.8 },
  signalDVel: { min: -1, max: 1, def: 0.6 },
  signalDDecay: { min: -1, max: 1, def: 0.3 },
  signalDTone: { min: -1, max: 1, def: 0.4 },
  signalDFm: { min: -1, max: 1, def: 0.3 },
  signalDWave: { min: -1, max: 1, def: 0 },
  signalDRate: { min: -1, max: 1, def: 0.5 },
  signalDPan: { min: -1, max: 1, def: 0.8 },
  signalDChance: { min: -1, max: 1, def: 0 }
}
// Space : each voice's place (space.<voice>.<field>), in the same overlay. The
// space engine reads the values and registers the bases (store.space).
for (const v of SPACE_VOICES)
  for (const f of SPACE_FIELDS) {
    const r = SPACE_FIELD_RANGE[f]
    // azimuth goes round : a modulator gets two full turns (the engine wraps
    // them), so a sweep spins a voice round the room instead of stopping at 180
    SONIFY_MOD_DESCS[`space.${v}.${f}`] = f === 'az' ? { min: -360, max: 360, def: 0 } : { min: r.min, max: r.max, def: r.def }
  }
export const sonifyModValues = new Map<string, number>()
// The engine registers a getter for each param's BASE value (swing centre).
export let sonifyModBase: ((param: string) => number | undefined) | null = null
export function registerSonifyModBase(fn: (param: string) => number | undefined): void {
  sonifyModBase = fn
}
let spaceModBase: ((param: string) => number | undefined) | null = null
export function registerSpaceModBase(fn: (param: string) => number | undefined): void {
  spaceModBase = fn
}
// The key sequencer's Every : its base is the slider's place (soniKeySeq.ts).
let keyEveryBase: (() => number) | null = null
export function registerKeyEveryBase(fn: () => number): void {
  keyEveryBase = fn
}

function liveKey(t: import('@shared/types').ModTarget): string {
  if (t.kind === 'source') return `src:${t.layer}:${t.slot}:${t.input}${t.ch ? `#${t.ch}` : ''}`
  if (t.kind === 'bgSource') return `bgsrc:${t.input}${t.ch ? `#${t.ch}` : ''}`
  if (t.kind === 'meta') return `meta:${t.knob}`
  if (t.kind === 'sonify') return `soni:${t.param}`
  if (t.kind === 'layer') return `lay:${t.layer}:${t.field}`
  if (t.kind === 'bg') return `bg:${t.field}`
  if (t.kind === 'dome') return `dome:${t.field}`
  if (t.kind === 'outx') return `outx:${t.field}`
  if (t.kind === 'world') return 'world:amount'
  if (t.kind === 'cue') return 'cue:mix'
  if (t.kind === 'au') return t.slot ? `au:${t.slot}:${t.field}` : `au:${t.field}`
  if (t.kind === 'light') return `light:${t.fixture}:${t.field}`
  if (t.kind === 'cx') return `cx:${t.who}:${t.field}`
  if (t.kind === 'fire') return `fire:${t.id}`
  const s = t.scope
  const scopeKey =
    s.kind === 'master' || s.kind === 'background' ? s.kind : `${s.kind}:${s.layer}`
  return `fx:${scopeKey}:${t.instId}:${t.input}${t.ch ? `#${t.ch}` : ''}`
}

// ── Colors, by their parts (colorParts.ts) ───────────────────────────
// A color input is modulated by its parts in the picker's own space : its hue
// (the picker's slider), saturation and brightness (its pad, across and up) and
// alpha. This frame's colors as their parts stand, by the color's own key : the
// stored color's HSVA (`base`), then each part a binding or a gliding knob moved
// (`cur`). Every write lands on the parts the others left, so a hue on one
// modulator, a brightness on another and a Meta knob on the saturation move one
// color together, and what nothing moves stays as stored.
const colorFrame = new Map<string, { base: number[]; cur: number[] }>()
/** The RGBA each modulated color plays this frame, by its color's key (the
 *  Inspector's swatch paints it). */
export const liveColorValues = new Map<string, number[]>()

/** One part of a color, moved by `part` (from that part's stored value); writes
 *  the whole color and returns the part's value. */
function writeColorPart(
  t: import('@shared/types').ModTarget,
  ch: ColorChannel,
  stored: unknown,
  def: unknown,
  part: (base: number) => number,
  write: (rgba: number[]) => void
): number {
  const key = controlKey(t)
  let f = colorFrame.get(key)
  if (!f) {
    const base = hsvaOf(colorOf(stored, def))
    f = { base, cur: base.slice() }
    colorFrame.set(key, f)
  }
  const i = PART_INDEX[ch]
  f.cur[i] = fitPart(ch, part(f.base[i]), f.base[i])
  const rgba = rgbaOf(f.cur)
  liveColorValues.set(key, rgba)
  write(rgba)
  return f.cur[i]
}

/** What the composition stores for an input target (undefined : nothing set). */
function storedInputOf(c: CompositionState, t: import('@shared/types').ModTarget): number | number[] | undefined {
  if (t.kind === 'source') {
    const l = c.layers[t.layer]
    return (t.slot === 'A' ? l?.sourceA : l?.sourceB)?.inputs[t.input]
  }
  if (t.kind === 'bgSource') return c.background?.source.inputs[t.input]
  if (t.kind !== 'fx') return undefined
  const s = t.scope
  const arr =
    s.kind === 'master'
      ? c.master
      : s.kind === 'background'
        ? c.background?.fx
        : c.layers[s.layer] && layerRackOf(c.layers[s.layer], s.kind)
  return arr?.find((f) => f.id === t.instId)?.inputs[t.input]
}

/** A part under a direct modulator : a 0..1 float by the binding's mode, except
 *  the hue under Replace, which swings round its place and wraps (depth 0.5 :
 *  once round the wheel) instead of stopping at red. */
function partFromMod(
  ch: ColorChannel,
  base: number,
  v: number,
  depth: number,
  mode: import('@shared/types').ModMode | undefined
): number {
  if (ch === 'h' && mode !== 'multiply') return base + (v - 0.5) * 2 * depth
  const d: ModDesc = { type: 'float', min: 0, max: ch === 'v' ? Math.max(1, base) : 1, def: base }
  const x = inputValueForMode(d, base, v, depth, mode)
  return typeof x === 'number' ? x : base
}

// A modulatable input descriptor (float / long-enum / bool), widened so the
// value mappers can reach an enum's declared VALUES.
interface ModDesc {
  type: string
  min?: number | number[]
  max?: number | number[]
  def?: number | number[]
  values?: number[]
}
const asNum = (x: unknown, d: number): number => (typeof x === 'number' ? x : d)
const nearest = (vals: number[], raw: number): number => {
  let best = vals[0]
  let bd = Infinity
  for (const v of vals) {
    const dd = Math.abs(v - raw)
    if (dd < bd) { bd = dd; best = v }
  }
  return best
}

/** A toggle (bool / event) under a direct modulator, the same law in both modes.
 *  At |depth| 1 the toggle FOLLOWS the modulator : on while it is in its upper
 *  half, whatever the stored state (an LFO square or sine : half the time). Less
 *  depth leans toward the stored state : a toggle stored OFF only switches on
 *  near the modulator's peaks (depth 0.5 : its top quarter), one stored ON only
 *  switches off near its troughs. Negative depth inverts the modulator, past 1
 *  the flipped share keeps growing. It used to threshold the float laws : a
 *  Multiply on a toggle stored off was 0 forever (and a toggle is assigned
 *  Multiply), a Swing never flipped it under depth 0.5, so a Freeze or any
 *  switch could not be modulated at all at the default depth. */
function toggleFromMod(base: number, v: number, depth: number): number {
  const amt = Math.min(2, Math.abs(depth))
  const m = depth < 0 ? 1 - v : v
  return base >= 0.5 ? (m >= amt / 2 ? 1 : 0) : m > 1 - amt / 2 ? 1 : 0
}

/** Map an ABSOLUTE 0..1 position onto a settable value for any modulatable type
 *  (float spans [min,max]; enum maps across its ordered values; bool thresholds).
 *  null = not modulatable. Used by Meta destinations (knob position is absolute). */
export function inputValueFrom01(d: ModDesc, v01: number): number | null {
  const x = v01 < 0 ? 0 : v01 > 1 ? 1 : v01
  if (d.type === 'float') return asNum(d.min, 0) + x * (asNum(d.max, 1) - asNum(d.min, 0))
  if (d.type === 'long') {
    const vals = d.values ?? []
    return vals.length ? vals[Math.min(vals.length - 1, Math.floor(x * vals.length))] : null
  }
  if (d.type === 'bool' || d.type === 'event') return x >= 0.5 ? 1 : 0
  return null
}

/** Bipolar swing around the stored base : the 'replace' direct-modulator model.
 *  Enums snap to the nearest declared value; bools threshold. null = not modulatable. */
function inputValueFromSwing(
  d: ModDesc,
  stored: number | number[] | undefined,
  v: number,
  depth: number
): number | null {
  if (d.type === 'float') {
    const min = asNum(d.min, 0)
    const max = asNum(d.max, 1)
    const base = typeof stored === 'number' ? stored : asNum(d.def, min)
    const a = Math.abs(depth) * (max - min)
    const shift = fitShift(base - a, base + a, min, max)
    return Math.max(min, Math.min(max, base + shift + (v - 0.5) * 2 * depth * (max - min)))
  }
  if (d.type === 'long') {
    const vals = d.values ?? []
    if (!vals.length) return null
    const min = Math.min(...vals)
    const max = Math.max(...vals)
    const base = typeof stored === 'number' ? stored : asNum(d.def, min)
    const a = Math.abs(depth) * (max - min)
    const shift = fitShift(base - a, base + a, min, max)
    return nearest(vals, base + shift + (v - 0.5) * 2 * depth * (max - min))
  }
  if (d.type === 'bool' || d.type === 'event') {
    return toggleFromMod(typeof stored === 'number' ? stored : asNum(d.def, 0), v, depth)
  }
  return null
}

/** A swing keeps its FULL travel at the edge of a range : when the span it sweeps
 *  [lo, hi] fits in [min, max] but crosses an edge, it is shifted inside. A base
 *  sitting at its minimum (a Collage's cuts at 2) used to lose half the cycle
 *  against the edge (Replace : held there half the time, then only rising;
 *  Multiply : never moving). Mid-range swings are untouched (shift 0); a swing
 *  wider than the range still clamps, as before. */
function fitShift(lo: number, hi: number, min: number, max: number): number {
  if (hi - lo > max - min) return 0
  if (lo < min) return min - lo
  if (hi > max) return max - hi
  return 0
}

/** VCA-style 'multiply': scale the base by the modulator. `factor` = 1 at
 *  |depth| 0 (no effect) → `m` at |depth| 1 (full multiply); negative depth
 *  inverts the signal. Past |depth| 1 the factor over-drives (the trough goes
 *  below 0 → clamped to min, a harder downward scale). Clamped/snapped per type.
 *  null = not modulatable. */
function inputValueFromMultiply(
  d: ModDesc,
  stored: number | number[] | undefined,
  v: number,
  depth: number
): number | null {
  const amt = Math.abs(depth)
  const m = depth < 0 ? 1 - v : v
  const factor = 1 - amt + amt * m
  // The span the VCA sweeps, between base·(1−amt) and base : kept whole inside
  // the range (fitShift). Over-drive (amt > 1) keeps its deliberate clamp.
  const fit = (base: number, min: number, max: number): number =>
    amt > 1 ? 0 : fitShift(Math.min(base, base * (1 - amt)), Math.max(base, base * (1 - amt)), min, max)
  if (d.type === 'float') {
    const min = asNum(d.min, 0)
    const max = asNum(d.max, 1)
    const base = typeof stored === 'number' ? stored : asNum(d.def, min)
    return Math.max(min, Math.min(max, base * factor + fit(base, min, max)))
  }
  if (d.type === 'long') {
    const vals = d.values ?? []
    if (!vals.length) return null
    const base = typeof stored === 'number' ? stored : asNum(d.def, vals[0])
    return nearest(vals, base * factor + fit(base, Math.min(...vals), Math.max(...vals)))
  }
  if (d.type === 'bool' || d.type === 'event') {
    return toggleFromMod(typeof stored === 'number' ? stored : asNum(d.def, 0), v, depth)
  }
  return null
}

/** Dispatch on the assignment's mode ('multiply' default; undefined =
 *  'replace' for pre-mode sessions). */
function inputValueForMode(
  d: ModDesc,
  stored: number | number[] | undefined,
  v: number,
  depth: number,
  mode: import('@shared/types').ModMode | undefined
): number | null {
  return mode === 'multiply'
    ? inputValueFromMultiply(d, stored, v, depth)
    : inputValueFromSwing(d, stored, v, depth)
}

/**
 * Apply the mod-matrix on top of the store's base values, writing straight
 * into the Compositor (post-syncFromState, pre-render). Base + bipolar swing:
 * final = clamp(base + (v−0.5)·2·depth·span, min, max). Enums/bools are driven
 * too (snap / threshold).
 */
// Video slots aren't ISF shaders, so their modulatable inputs carry synthetic
// descriptors : `position` = the normalized playhead within the in/out trim (the
// modulatable playhead), `speed` = a rate multiplier over the transport speed.
const VIDEO_MOD_DESCS: Record<string, ModDesc> = {
  position: { type: 'float', min: 0, max: 1, def: 0.5 },
  speed: { type: 'float', min: 0, max: 4, def: 1 },
  vol: { type: 'float', min: 0, max: 1, def: 0 }, // the film's sound (video slots; an audio slot's is its `volume` input)
  grainSize: { type: 'float', min: 0.05, max: 1, def: 0.25 },
  grainSpray: { type: 'float', min: 0, max: 1, def: 0.15 },
  loopIn: { type: 'float', min: 0, max: 1, def: 0 },
  loopOut: { type: 'float', min: 0, max: 1, def: 1 }
}

// An Assemblage slot : `position` scrubs the whole edit, `speed` scales it (the
// video's two), and the recipe the live matcher reads at each cut. They reached
// nothing before 1.3.8 : an assemble slot has no shader and was skipped.
const ASM_MOD_DESCS: Record<string, ModDesc> = {
  position: VIDEO_MOD_DESCS.position,
  speed: VIDEO_MOD_DESCS.speed,
  contrast: { type: 'float', min: 0, max: 1, def: 0.25 },
  variety: { type: 'float', min: 0, max: 1, def: 0.3 },
  cut: { type: 'float', min: 0, max: 1, def: 0 }, // the CUT dial's position (0 = natural)
  next: { type: 'float', min: 0, max: 1, def: 0 }, // a trigger : a rise through 0.5 cuts to the next clip
  padX: { type: 'float', min: 0, max: 1, def: 0.5 }, // the map cursor a live edit following the pad cuts toward
  padY: { type: 'float', min: 0, max: 1, def: 0.5 },
  freeze: { type: 'float', min: 0, max: 1, def: 0 } // held on its frame while above 0.5
}
/** The recipe value a modulation swings around (the slot's own). */
function asmBase(slot: SourceSlot, input: string): number | undefined {
  if (input === 'padX') return slot.asmPad?.[0] ?? 0.5
  if (input === 'padY') return slot.asmPad?.[1] ?? 0.5
  const r = slot.asmRecipe
  if (!r) return undefined
  if (input === 'contrast') return r.contrast
  if (input === 'variety') return r.variety
  if (input === 'cut') return tFromCut(r.baseCut)
  return undefined
}

// The engine surface the overlay passes write into (the Compositor, or the
// output window's recording proxy). Shared by applyModulation + applyMetaGlides.
export interface ModComp {
  // (a number, or a whole color when one of its parts is modulated)
  layers: Array<{
    setInput: (slot: 'A' | 'B', name: string, value: number | number[]) => void
    setVideoInput?: (slot: 'A' | 'B', name: string, value: number) => void
  } | null>
  setFxInput: (
    scope: import('@shared/types').FxScope,
    instId: string,
    name: string,
    value: number | number[]
  ) => void
  setBgSourceInput: (name: string, value: number | number[]) => void
  // The Background's opacity / speed / shadow (a final override, like a layer's).
  setBgParam: (field: 'opacity' | 'speed' | 'depth', value: number) => void
  // The fulldome mapping's sliders (a final override; null base while the dome is off).
  setDomeParam: (field: DomeModField, value: number) => void
  domeParam: (field: DomeModField) => number | null
  // The output transform's sliders (a final override; null base while the dome is on).
  setOutXformParam: (field: OutXformField, value: number) => void
  outXformParam: (field: OutXformField) => number | null
  // Compositor-level overrides (not ISF inputs) : per-FX dry/wet opacity, and a
  // layer's own opacity / A-B mix / blend-mode index. Applied post-syncFromState.
  setFxOpacity: (scope: import('@shared/types').FxScope, instId: string, value: number) => void
  setLayerParam: (layer: number, field: 'opacity' | 'mix' | 'blend' | 'harmony', value: number) => void
}

// Shared 0..1 → blend-index descriptor : the enum's ordered indices, so both the
// absolute (Meta) and swing/multiply (direct) paths map onto the same modes.
const BLEND_INDICES = BLEND_MODES.map((_, i) => i)

/** Resolve one ISF-input target's shader + write the given ABSOLUTE 0..1
 *  position everywhere it needs to land (engine + live map). Shared by the
 *  mod-matrix meta path and the Meta-knob glide overlay. */
export function writeModTarget(
  comp: ModComp,
  c: CompositionState,
  descFor: (shaderId: string) => Array<{ name: string } & ModDesc>,
  t: Exclude<import('@shared/types').ModTarget, { kind: 'meta' }>,
  shaped01: number
): void {
  // Sonify probe : absolute 0..1 mapped over the param's declared span.
  if (t.kind === 'sonify') {
    const d = SONIFY_MOD_DESCS[t.param]
    if (!d) return
    const v = d.min + Math.max(0, Math.min(1, shaped01)) * (d.max - d.min)
    sonifyModValues.set(t.param, v)
    liveModValues.set(liveKey(t), v)
    return
  }
  // The World amount : absolute 0..1.
  if (t.kind === 'world') {
    const v = Math.max(0, Math.min(1, shaped01))
    liveModValues.set(liveKey(t), v)
    setWorldAmountMod(v)
    return
  }
  // The cue fader : absolute 0..1 (a Macro knob plays it like the fader).
  if (t.kind === 'cue') {
    const v = Math.max(0, Math.min(1, shaped01))
    liveModValues.set(liveKey(t), v)
    setCueMixMod(v)
    return
  }
  // A Lights slider : absolute over its span, onto the Lights engine.
  if (t.kind === 'light') {
    const r = LIGHT_MOD_RANGE[t.field]
    const value = r.min + Math.max(0, Math.min(1, shaped01)) * (r.max - r.min)
    if (!Number.isFinite(value)) return
    liveModValues.set(liveKey(t), value)
    lightMods.set(lightModKey(t.fixture, t.field), value)
    return
  }
  // A Complex Output control : absolute over its span, onto the screens' drawing.
  if (t.kind === 'cx') {
    const r = CX_MOD_RANGE[t.field]
    const value = r.min + Math.max(0, Math.min(1, shaped01)) * (r.max - r.min)
    if (!Number.isFinite(value)) return
    liveModValues.set(liveKey(t), value)
    cxMods.set(cxModKey(t.who, t.field), value)
    return
  }
  // An output-transform slider : absolute over its span.
  if (t.kind === 'outx') {
    const r = OUTX_MOD_RANGE[t.field]
    const value = r.min + Math.max(0, Math.min(1, shaped01)) * (r.max - r.min)
    liveModValues.set(liveKey(t), value)
    comp.setOutXformParam(t.field, value)
    return
  }
  // An Audio Layer control : absolute over its span (a speed over its octaves),
  // onto the audio engine (nothing there : an empty slot, a live input's transport).
  if (t.kind === 'au') {
    const st = auModBase()
    if (!st || auBaseOf(st, t) === null) return
    const r = auSpan(t.field)
    const value = auValueOf(t.field, r.min + Math.max(0, Math.min(1, shaped01)) * (r.max - r.min))
    liveModValues.set(liveKey(t), value)
    setAuMod(t, value)
    return
  }
  // A dome slider : absolute over its span.
  if (t.kind === 'dome') {
    const r = DOME_MOD_RANGE[t.field]
    const value = r.min + Math.max(0, Math.min(1, shaped01)) * (r.max - r.min)
    liveModValues.set(liveKey(t), value)
    comp.setDomeParam(t.field, value)
    return
  }
  // The Background's opacity / speed (0..4×) / shadow : absolute over the span.
  if (t.kind === 'bg') {
    const x = Math.max(0, Math.min(1, shaped01))
    const value = t.field === 'speed' ? x * BG_SPEED_MAX : x
    liveModValues.set(liveKey(t), value)
    comp.setBgParam(t.field, value)
    return
  }
  // A dice or a Vary button : a trigger, pressed as the drive crosses its middle.
  if (t.kind === 'fire') {
    const x = Math.max(0, Math.min(1, shaped01))
    liveModValues.set(liveKey(t), x)
    fireEdge(t.id, x)
    return
  }
  // Layer opacity / A-B mix / blend-index : compositor overrides, absolute 0..1.
  if (t.kind === 'layer') {
    const x = Math.max(0, Math.min(1, shaped01))
    if (t.field === 'vary') {
      liveModValues.set(liveKey(t), x)
      fireEdge(layerVaryKey(t.layer), x)
      return
    }
    // (harmony runs -1 match … 0 untouched … 1 clash : the knob's middle leaves B alone)
    const value =
      t.field === 'blend'
        ? Math.min(BLEND_INDICES.length - 1, Math.floor(x * BLEND_INDICES.length))
        : t.field === 'harmony'
          ? x * 2 - 1
          : x
    liveModValues.set(liveKey(t), value)
    comp.setLayerParam(t.layer, t.field, value)
    return
  }
  // Per-FX dry/wet opacity : a compositor property, not an ISF input.
  if (t.kind === 'fx' && t.input === FX_OPACITY_INPUT) {
    const value = Math.max(0, Math.min(1, shaped01))
    liveModValues.set(liveKey(t), value)
    comp.setFxOpacity(t.scope, t.instId, value)
    return
  }
  let shaderId: string | null = null
  if (t.kind === 'source') {
    const layer = c.layers[t.layer]
    const slot = t.slot === 'A' ? layer?.sourceA : layer?.sourceB
    if (slot?.kind === 'assemble' && ASM_MOD_DESCS[t.input]) {
      const value = inputValueFrom01(ASM_MOD_DESCS[t.input], shaped01)
      if (value === null || typeof value !== 'number') return
      liveModValues.set(liveKey(t), value)
      comp.layers[t.layer]?.setVideoInput?.(t.slot, t.input, value)
      return
    }
    // Video slot : route position/speed through the video seam (no shader).
    if ((slot?.kind === 'video' || (slot?.kind === 'audio' && t.input !== 'vol')) && VIDEO_MOD_DESCS[t.input]) {
      const value = inputValueFrom01(VIDEO_MOD_DESCS[t.input], shaped01)
      if (value === null || typeof value !== 'number') return
      liveModValues.set(liveKey(t), value)
      comp.layers[t.layer]?.setVideoInput?.(t.slot, t.input, value)
      return
    }
    shaderId = slot?.shaderId ?? null
  } else if (t.kind === 'bgSource') {
    shaderId = c.background?.source.shaderId ?? null
  } else {
    const s = t.scope
    const arr =
      s.kind === 'master'
        ? c.master
        : s.kind === 'background'
          ? c.background?.fx
          : c.layers[s.layer] && layerRackOf(c.layers[s.layer], s.kind)
    shaderId = arr?.find((f) => f.id === t.instId)?.shaderId ?? null
  }
  if (!shaderId) return
  // (an effect's blend and area : fxUnit.ts, read like inputs)
  const d = (t.kind === 'fx' ? fxUnitDesc(t.input) : undefined) ?? descFor(shaderId).find((x) => x.name === t.input)
  if (!d) return
  // A color's part : absolute over the part (the hue : once round the wheel).
  if (t.ch) {
    if (d.type !== 'color') return
    const x = Math.max(0, Math.min(1, shaped01))
    const stored = storedInputOf(c, t)
    const part = writeColorPart(t, t.ch, stored, d.def, () => x, (rgba) => {
      if (t.kind === 'source') comp.layers[t.layer]?.setInput(t.slot, t.input, rgba)
      else if (t.kind === 'bgSource') comp.setBgSourceInput(t.input, rgba)
      else comp.setFxInput(t.scope, t.instId, t.input, rgba)
    })
    liveModValues.set(liveKey(t), part)
    return
  }
  const value = inputValueFrom01(d, shaped01)
  if (value === null) return
  liveModValues.set(liveKey(t), value)
  if (t.kind === 'source') comp.layers[t.layer]?.setInput(t.slot, t.input, value)
  else if (t.kind === 'bgSource') comp.setBgSourceInput(t.input, value)
  else comp.setFxInput(t.scope, t.instId, t.input, value)
}

/** Meta-knob glide overlay : while a knob glides (MIDI CC / randomize) or is
 *  dragged, its display position fans out to destinations HERE, straight into
 *  the engine — zero store writes per frame. The gesture's final value is
 *  committed to the store once, on settle (metaSmooth.ts). Runs after
 *  applyModulation so a live gesture wins the frame. */
export function applyMetaGlides(
  comp: ModComp,
  c: CompositionState,
  descFor: (shaderId: string) => Array<{ name: string } & ModDesc>,
  glides: Iterable<[number, number]>
): void {
  for (const [i, v01] of glides) {
    const knob = c.metaKnobs[i]
    if (!knob) continue
    // Same mapping as the settle-time store fan-out (metaSmooth.applyKnob) :
    // position shaped by the knob's curve, then mapped per destination.
    const shaped = knobOut(knob, v01)
    metaLiveValues.set(i, Math.max(0, Math.min(1, v01)))
    for (const dest of knob.destinations) {
      if (dest.kind === 'meta') continue // knobs never chain into knobs
      writeModTarget(comp, c, descFor, dest, shaped)
    }
  }
}

// The shaping stage's clock (integrate needs the time between two frames).
let lastApplyAt = 0

export function applyModulation(
  comp: ModComp,
  c: CompositionState,
  values: number[],
  descFor: (shaderId: string) => Array<{ name: string } & ModDesc>,
  bypass = false
): void {
  metaLiveValues.clear()
  sonifyModValues.clear()
  // Clear the live map each frame too (symmetric with metaLiveValues): otherwise
  // a removed mod-matrix assignment leaves a stale entry that liveOverlay keeps
  // writing into the slider forever, so the control never reverts to its base.
  liveModValues.clear()
  lightMods.clear() // (a binding removed : its light goes back to its own value)
  cxMods.clear() // (and a Complex Output control to its own)
  colorFrame.clear()
  liveColorValues.clear()
  // Global modulation mute: with the maps cleared and no writes issued, the
  // Compositor keeps this frame's base values (syncFromState already ran) and
  // every slider reverts to its stored position. One flag, whole rig held still.
  if (bypass) return
  // Resolve one ISF-input target's shader + write the given value everywhere
  // it needs to land (engine + live map). Shared by direct and meta paths.
  const writeTarget = (
    t: Exclude<import('@shared/types').ModTarget, { kind: 'meta' }>,
    shaped01: number
  ): void => writeModTarget(comp, c, descFor, t, shaped01)

  const now = performance.now()
  const dt = lastApplyAt ? Math.min(0.1, (now - lastApplyAt) / 1000) : 0
  lastApplyAt = now
  pruneShapes(c.modMatrix)

  for (const a of c.modMatrix) {
    if (a.muted) continue // muted : the parameter keeps this frame's base value
    if (values[a.mod] === undefined) continue
    // the binding's shaping (combine, threshold, integrate), before depth and mode
    const v = a.shape ? shapeValue(a, values, dt) : values[a.mod]
    if (a.target.kind === 'meta') {
      // Meta target: the modulator drives the knob's POSITION (as a hand on the
      // dial would), then the knob's curve shapes THAT position on its way to
      // the destinations — exactly the manual/glide/CC path (applyMetaGlides,
      // metaSmooth.settle), which shapes the dial position, not the input. So a
      // dial reaching 0.5 lands its targets identically whether dragged there or
      // modulated there. metaLiveValues holds the raw position (what the dial
      // shows), same as the manual path.
      const knob = c.metaKnobs[a.target.knob]
      if (!knob) continue
      const mv = Math.max(0, Math.min(1, v))
      // Multiply scales the knob's base position (VCA on the macro); Replace
      // swings it around the base (default for pre-mode sessions).
      let v01: number
      if (a.mode === 'multiply') {
        const amt = Math.min(1, Math.abs(a.depth))
        const m = a.depth < 0 ? 1 - mv : mv
        v01 = Math.max(0, Math.min(1, knob.value * (1 - amt + amt * m)))
      } else {
        v01 = Math.max(0, Math.min(1, knob.value + (mv - 0.5) * 2 * a.depth))
      }
      metaLiveValues.set(a.target.knob, v01)
      const shaped = knobOut(knob, v01)
      for (const dest of knob.destinations) {
        if (dest.kind === 'meta') continue // knobs never chain into knobs
        writeTarget(dest, shaped)
      }
      continue
    }
    if (a.target.kind === 'sonify') {
      const d = SONIFY_MOD_DESCS[a.target.param]
      if (!d) continue
      const stored = a.target.param.startsWith('space.') ? spaceModBase?.(a.target.param) : a.target.param === 'keyEvery' ? keyEveryBase?.() : sonifyModBase?.(a.target.param)
      // A voice's azimuth goes round : a turn of ±180° × depth around its place,
      // never clamped (depth 1 = once round, more = more turns; the space engine
      // wraps it). Clamped like any other range, a sweep stopped at the back.
      const final = a.target.param.startsWith('space.') && a.target.param.endsWith('.az')
        ? (stored ?? 0) + (v * 2 - 1) * 180 * a.depth
        : inputValueForMode(
          { type: 'float', min: d.min, max: d.max, def: d.def },
          stored, v, a.depth, a.mode
        )
      if (final === null || typeof final !== 'number' || !Number.isFinite(final)) continue
      sonifyModValues.set(a.target.param, final)
      liveModValues.set(liveKey(a.target), final)
      continue
    }
    if (a.target.kind === 'world') {
      const base = worldAmountBase()
      const final = inputValueForMode({ type: 'float', min: 0, max: 1, def: base }, base, v, a.depth, a.mode)
      if (final === null || typeof final !== 'number') continue
      liveModValues.set(liveKey(a.target), final)
      setWorldAmountMod(final)
      continue
    }
    if (a.target.kind === 'cue') {
      const base = cueMixBase()
      const final = inputValueForMode({ type: 'float', min: 0, max: 1, def: base }, base, v, a.depth, a.mode)
      if (final === null || typeof final !== 'number') continue
      liveModValues.set(liveKey(a.target), final)
      setCueMixMod(final)
      continue
    }
    if (a.target.kind === 'au') {
      // An Audio Layer control, in its own units (a speed : over its octaves),
      // around or scaling where it sits; the engine glides there this frame.
      const st = auModBase()
      const base = st ? auBaseOf(st, a.target) : null
      if (base === null) continue // an empty slot, a live input's transport : nothing to move
      const r = auSpan(a.target.field)
      const x = inputValueForMode({ type: 'float', min: r.min, max: r.max, def: base }, base, v, a.depth, a.mode)
      if (x === null || typeof x !== 'number') continue
      const final = auValueOf(a.target.field, x)
      liveModValues.set(liveKey(a.target), final)
      setAuMod(a.target, final)
      continue
    }
    if (a.target.kind === 'light') {
      const base = lightBaseOf(a.target.fixture, a.target.field)
      if (base === null) continue // the fixture is gone
      const r = LIGHT_MOD_RANGE[a.target.field]
      const final = inputValueForMode({ type: 'float', min: r.min, max: r.max, def: base }, base, v, a.depth, a.mode)
      if (final === null || typeof final !== 'number' || !Number.isFinite(final)) continue
      liveModValues.set(liveKey(a.target), final)
      lightMods.set(lightModKey(a.target.fixture, a.target.field), final)
      continue
    }
    if (a.target.kind === 'cx') {
      const base = cxBaseOf(a.target.who, a.target.field)
      if (base === null) continue // the screen or the slice is gone
      const r = CX_MOD_RANGE[a.target.field]
      const final = a.target.field === 'on' ? (toggleFromMod(base, v, a.depth)) : inputValueForMode({ type: 'float', min: r.min, max: r.max, def: base }, base, v, a.depth, a.mode)
      if (final === null || typeof final !== 'number' || !Number.isFinite(final)) continue
      liveModValues.set(liveKey(a.target), final)
      cxMods.set(cxModKey(a.target.who, a.target.field), final)
      continue
    }
    if (a.target.kind === 'outx') {
      const base = comp.outXformParam(a.target.field)
      if (base === null) continue // the dome is on : its own mapping rules
      const r = OUTX_MOD_RANGE[a.target.field]
      const final = inputValueForMode({ type: 'float', min: r.min, max: r.max, def: base }, base, v, a.depth, a.mode)
      if (final === null || typeof final !== 'number') continue
      liveModValues.set(liveKey(a.target), final)
      comp.setOutXformParam(a.target.field, final)
      continue
    }
    if (a.target.kind === 'dome') {
      const base = comp.domeParam(a.target.field)
      if (base === null) continue // the dome is off : nothing to move
      const r = DOME_MOD_RANGE[a.target.field]
      const final = inputValueForMode({ type: 'float', min: r.min, max: r.max, def: base }, base, v, a.depth, a.mode)
      if (final === null || typeof final !== 'number') continue
      liveModValues.set(liveKey(a.target), final)
      comp.setDomeParam(a.target.field, final)
      continue
    }
    if (a.target.kind === 'bg') {
      const b = c.background
      if (!b) continue
      const f = a.target.field
      const max = f === 'speed' ? BG_SPEED_MAX : 1
      const base = f === 'opacity' ? b.opacity : f === 'speed' ? (b.speed ?? BG_DEFAULT_SPEED) : (b.depth ?? 0)
      const final = inputValueForMode({ type: 'float', min: 0, max, def: base }, base, v, a.depth, a.mode)
      if (final === null || typeof final !== 'number') continue
      liveModValues.set(liveKey(a.target), final)
      comp.setBgParam(f, final)
      continue
    }
    if (a.target.kind === 'fire') {
      // a trigger : as a layer's Vary (depth and mode have nothing to scale).
      // A morph's outgoing row (a ghost, slots 8..15) never presses it : a Vary
      // that nudged its own modulator left the old one running beside the new,
      // the two out of phase held the drive high, and a timed Vary bound to a
      // 4 Hz LFO fired every 1.1-1.9 s instead of every 0.5 s.
      if (a.mod >= 8) continue
      const x = Math.max(0, Math.min(1, v))
      liveModValues.set(liveKey(a.target), x)
      fireEdge(a.target.id, x, a.every)
      continue
    }
    if (a.target.kind === 'layer') {
      const layer = c.layers[a.target.layer]
      if (!layer) continue
      const f = a.target.field
      if (f === 'vary') {
        // A trigger, so depth and mode have nothing to scale : the modulator's
        // own shape decides when it crosses, and the crossing is the event (a
        // morph's outgoing ghost row never fires it, as for a dice).
        if (a.mod >= 8) continue
        const x = Math.max(0, Math.min(1, v))
        liveModValues.set(liveKey(a.target), x)
        fireEdge(layerVaryKey(a.target.layer), x, a.every)
        continue
      }
      let final: number | null
      if (f === 'blend') {
        const baseIdx = Math.max(0, BLEND_MODES.indexOf(layer.blend))
        final = inputValueForMode(
          { type: 'long', values: BLEND_INDICES, def: baseIdx }, baseIdx, v, a.depth, a.mode
        )
      } else if (f === 'harmony') {
        const base = layer.harmony ?? 0
        final = inputValueForMode({ type: 'float', min: -1, max: 1, def: base }, base, v, a.depth, a.mode)
      } else {
        const base = f === 'opacity' ? layer.opacity : layer.sourceMix
        final = inputValueForMode({ type: 'float', min: 0, max: 1, def: base }, base, v, a.depth, a.mode)
      }
      if (final === null || typeof final !== 'number') continue
      liveModValues.set(liveKey(a.target), final)
      comp.setLayerParam(a.target.layer, f, final)
      continue
    }
    if (a.target.kind === 'source') {
      const layer = c.layers[a.target.layer]
      if (!layer) continue
      const slot = a.target.slot === 'A' ? layer.sourceA : layer.sourceB
      if (slot?.kind === 'assemble' && ASM_MOD_DESCS[a.target.input]) {
        const final = inputValueForMode(ASM_MOD_DESCS[a.target.input], asmBase(slot, a.target.input), v, a.depth, a.mode)
        if (final === null || typeof final !== 'number') continue
        liveModValues.set(liveKey(a.target), final)
        comp.layers[a.target.layer]?.setVideoInput?.(a.target.slot, a.target.input, final)
        continue
      }
      // Video slot : position/speed modulate through the video seam.
      if ((slot?.kind === 'video' || (slot?.kind === 'audio' && a.target.input !== 'vol')) && VIDEO_MOD_DESCS[a.target.input]) {
        const d = VIDEO_MOD_DESCS[a.target.input]
        // the film's volume swings around the slot's own setting
        const final = inputValueForMode(d, a.target.input === 'vol' ? slot.videoVolume ?? 0 : undefined, v, a.depth, a.mode)
        if (final === null || typeof final !== 'number') continue
        liveModValues.set(liveKey(a.target), final)
        comp.layers[a.target.layer]?.setVideoInput?.(a.target.slot, a.target.input, final)
        continue
      }
      if (!slot?.shaderId) continue
      const input = a.target.input
      const d = descFor(slot.shaderId).find((x) => x.name === input)
      if (!d) continue
      const ch = a.target.ch
      if (ch) {
        if (d.type !== 'color') continue
        const { layer: li, slot: sl } = a.target
        const final = writeColorPart(a.target, ch, slot.inputs[input], d.def,
          (b) => partFromMod(ch, b, v, a.depth, a.mode),
          (rgba) => comp.layers[li]?.setInput(sl, input, rgba))
        liveModValues.set(liveKey(a.target), final)
        continue
      }
      const final = inputValueForMode(d, slot.inputs[input], v, a.depth, a.mode)
      if (final === null) continue
      liveModValues.set(liveKey(a.target), final)
      comp.layers[a.target.layer]?.setInput(a.target.slot, a.target.input, final)
    } else if (a.target.kind === 'bgSource') {
      const src = c.background?.source
      if (!src?.shaderId) continue
      const input = a.target.input
      const d = descFor(src.shaderId).find((x) => x.name === input)
      if (!d) continue
      const ch = a.target.ch
      if (ch) {
        if (d.type !== 'color') continue
        const final = writeColorPart(a.target, ch, src.inputs[input], d.def,
          (b) => partFromMod(ch, b, v, a.depth, a.mode),
          (rgba) => comp.setBgSourceInput(input, rgba))
        liveModValues.set(liveKey(a.target), final)
        continue
      }
      const final = inputValueForMode(d, src.inputs[input], v, a.depth, a.mode)
      if (final === null) continue
      liveModValues.set(liveKey(a.target), final)
      comp.setBgSourceInput(input, final)
    } else {
      const { scope, instId, input } = a.target
      let arr = c.master
      if (scope.kind === 'background') {
        arr = c.background?.fx ?? []
      } else if (scope.kind !== 'master') {
        const layer = c.layers[scope.layer]
        if (!layer) continue
        arr = layerRackOf(layer, scope.kind)
      }
      const inst = arr.find((f) => f.id === instId)
      if (!inst?.shaderId) continue
      // Per-FX dry/wet opacity : compositor property, not an ISF input.
      if (input === FX_OPACITY_INPUT) {
        const base = inst.opacity ?? 1
        const final = inputValueForMode({ type: 'float', min: 0, max: 1, def: base }, base, v, a.depth, a.mode)
        if (final === null || typeof final !== 'number') continue
        liveModValues.set(liveKey(a.target), final)
        comp.setFxOpacity(scope, instId, final)
        continue
      }
      // its blend and area (fxUnit.ts) : a base of the unit's own
      const ud = fxUnitDesc(input)
      if (ud) {
        const final = inputValueForMode(ud, fxUnitValue(inst, input), v, a.depth, a.mode)
        if (final === null) continue
        liveModValues.set(liveKey(a.target), final)
        comp.setFxInput(scope, instId, input, final)
        continue
      }
      const d = descFor(inst.shaderId).find((x) => x.name === input)
      if (!d) continue
      const ch = a.target.ch
      if (ch) {
        if (d.type !== 'color') continue
        const final = writeColorPart(a.target, ch, inst.inputs[input], d.def,
          (b) => partFromMod(ch, b, v, a.depth, a.mode),
          (rgba) => comp.setFxInput(scope, instId, input, rgba))
        liveModValues.set(liveKey(a.target), final)
        continue
      }
      const final = inputValueForMode(d, inst.inputs[input], v, a.depth, a.mode)
      if (final === null) continue
      liveModValues.set(liveKey(a.target), final)
      comp.setFxInput(scope, instId, input, final)
    }
  }
}
