// Global Morph : scene recalls, Randomize, Variation, the sequencer, sessions,
// New and Generate move to their new composition over the Morph time, live.
//
// The store holds the TARGET composition (so the UI shows the destination
// immediately). During a morph, the App render loop feeds the ENGINE a
// composition built from what was showing → the target. Two ways, chosen by
// beginSceneMorph :
//   · the same STRUCTURE on both sides (the same sources, racks, blend modes,
//     switches) : every number eases over the whole morph (inputs, opacities,
//     layer opacity / speed / mix, masks, bpm, Meta knobs, modulation depths);
//   · anything structural differs : the RELAY below hands the picture over
//     layer by layer, live, each changed layer crossfading old → new.
// No frozen frame : the engine keeps rendering both sides throughout (a short
// frozen dissolve used to cover every structural snap, 320 ms whatever the
// Morph time : the "flick" at each scene change). Zero React churn, one undo
// entry per change.

import type { CompositionState, FxInstance, LayerState, ModAssignment, ModulatorConfig, SourceSlot } from '@shared/types'
import { modEngine } from './engine/modulation'
import { inputsForShader } from './shaders/isf/inputs'
import { baSwitchKey, lerpBlendArea } from './fxUnit'
import type { Transition } from '@shared/transition'

let state: { from: CompositionState; startMs: number; ms: number } | null = null

// A WHOLE-composition replacement (a session loaded) : the engine holds the
// last frame still until every new shader has compiled, then dissolves. Without
// it, layers whose new shader was still waiting its turn in the per-frame compile
// budget kept playing the OLD session for seconds, popping over one by one.
let pendingSceneChange: number | null = null
// ... and the shape it hands over through (a scene transition), null = dissolve
let pendingTransition: Transition | null = null
// What the engine was showing when the change was asked (as shown : a relay's
// envelopes folded in), and when. Until the new composition has compiled, the
// render loop goes on feeding the engine THIS, so the old picture keeps moving
// instead of a frozen frame standing in for it (the "freeze just before the
// transition" : the engine used to hold its last frame still for as long as the
// compiles took, up to 6 s).
let pendingFrom: CompositionState | null = null
let pendingSince = 0
// The last composition morphedComposition handed the engine, and the relay's
// envelopes on it.
let lastFed: CompositionState | null = null
let lastFedEnv: number[] | null = null

function holdFromNow(): void {
  if (pendingSceneChange !== null) return // already waiting : keep the first picture
  pendingFrom = lastFed ? shownWith(lastFed, lastFedEnv) : null
  pendingSince = performance.now()
}

// Compositions about to play that are not the store's yet (a scene armed as the
// cue, one launching on the next beat) : the render loop starts compiling their
// shaders in the background (Compositor.prefetch).
let prefetches: CompositionState[] = []
export function requestPrefetch(c: CompositionState | null | undefined): void {
  if (c && prefetches.length < 8) prefetches.push(c)
}
export function takePrefetches(): CompositionState[] {
  if (!prefetches.length) return prefetches
  const v = prefetches
  prefetches = []
  return v
}

/** A session load (or New / Generate at Morph 0) : the render loop plays the
 *  old picture on while the new one compiles, then dissolves over `dissolveMs`
 *  (see above). */
export function requestSceneChange(dissolveMs = 500): void {
  holdFromNow()
  pendingSceneChange = dissolveMs
  pendingTransition = null
}

/** A scene change is waiting for its shaders : what to keep playing meanwhile
 *  (null : nothing to play, go at once) and since when. Null when none. */
export function sceneChangeWaiting(): { from: CompositionState | null; since: number; shaped: boolean } | null {
  // (shaped : the change keeps its outgoing scene live, so the incoming one
  // needs renderers of its own : a shape, or a dissolve of 60 ms or more,
  // Compositor LIVE_CHANGE_MS)
  return pendingSceneChange === null ? null : { from: pendingFrom, since: pendingSince, shaped: (!!pendingTransition && pendingTransition.kind !== 'dissolve') || pendingSceneChange >= 60 }
}

/** The render loop calls this once per frame : the dissolve ms of a scene change
 *  requested since (and clears it), else null. */
export function consumeSceneChange(): number | null {
  const v = pendingSceneChange
  pendingSceneChange = null
  pendingFrom = null
  return v
}

/** The shape of the scene change consumeSceneChange just gave (and clears it) :
 *  null = a dissolve. Read right after it, the same frame. */
export function consumeTransition(): Transition | null {
  const t = pendingTransition
  pendingTransition = null
  return t
}

// ── Scene transitions (shared/transition.ts) ────────────────────────────────
// THE door every whole-picture change goes through (a scene recall, the scene
// sequencer, New, Generate, Init, a session opened) : `t` a dissolve (or none,
// or a Morph under 20 ms) = exactly what the caller did before, `live()`; any
// other kind = the new composition at once (the store already holds it : the
// engine syncs to it this frame) while the Compositor keeps the frame on screen
// and hands it over through the shape over `ms` (Compositor.beginTransition),
// after the new shaders have compiled. Returns true when it took the handover.
// A launch on the beat (show control) calls this when the beat lands.
export function transitionTo(t: Transition | null | undefined, ms: number, live: () => void): boolean {
  if (!t || t.kind === 'dissolve' || ms <= 20) {
    live()
    return false
  }
  holdFromNow() // (before the morph is cut : its envelopes say what was showing)
  cancelMorph() // the engine plays the target once it has compiled; the shape carries the change
  pendingSceneChange = ms
  pendingTransition = t
  return true
}

/** A scene move through `t` : beginSceneMorph when it is a dissolve. */
export function sceneMorphWith(
  t: Transition | null | undefined,
  from: CompositionState,
  target: CompositionState,
  ms: number,
  now: number,
  opts?: MorphOpts
): void {
  transitionTo(t, ms, () => beginSceneMorph(from, target, ms, now, opts))
}

/** How a morph begins. `couplingFromTarget` (a World applied) : every layer
 *  takes the target's coupling at once, so a new coupling mode is no reason to
 *  hand the layers over (only the mood eases). `dice` (a dice timed to Morph,
 *  diceTimed.ts) : one part of the picture changed, so every changed layer takes
 *  the WHOLE Morph time (not a staggered share of it), and a layer whose sources
 *  and effects stay the same while a switch changes (its blend, a menu input)
 *  keeps playing : a blend crossfades through a free slot when one is next to
 *  it, anything else lands at the middle (no dip through black). */
export interface MorphOpts {
  couplingFromTarget?: boolean
  dice?: boolean
}

/** Move from `from` (what the store held) to `target` over `ms` : an all-live
 *  ease when the structure matches, else a relay (see the header). Starts from
 *  what is actually showing when another morph is under way. */
export function beginSceneMorph(
  from: CompositionState,
  target: CompositionState,
  ms: number,
  now: number,
  opts?: MorphOpts
): void {
  if (ms <= 20) {
    cancelMorph() // effectively instant : the target, at once
    return
  }
  let src = (state || relay) && lastRendered ? lastRendered : from
  if (opts?.couplingFromTarget)
    src = { ...src, layers: src.layers.map((l, i) => (target.layers[i] ? { ...l, coupling: target.layers[i].coupling } : l)) }
  if (relay || !sameStructure(src, target)) {
    beginRelayMorph(from, target, ms, now, opts?.dice)
    return
  }
  relay = null
  envelopes = null
  soundEnvelopes = null
  pendingSwaps = []
  modEngine.forkGhosts()
  state = { from: structuredClone(src), startMs: now, ms }
}

/** A morph, relay or scene change is under way (the picture is on its way
 *  somewhere) : background chores wait for it to land (App's session push). */
export function morphBusy(): boolean {
  return !!(state || relay || pendingSceneChange !== null)
}

/** Abort any in-flight morph (and drop a not-yet-consumed crossfade). Call when
 *  the composition is REPLACED out from under the morph : New, Load, Undo, Redo
 *  : so the engine stops easing toward a target that no longer exists. */
export function cancelMorph(): void {
  state = null
  relay = null
  envelopes = null
  soundEnvelopes = null
  pendingSwaps = []
}

const easeInOut = (k: number): number => k * k * (3 - 2 * k)

function lerpN(a: number, b: number, k: number): number {
  return a + (b - a) * k
}

function lerpVal(av: unknown, bv: unknown, k: number): number | number[] | unknown {
  if (typeof av === 'number' && typeof bv === 'number') return lerpN(av, bv, k)
  if (Array.isArray(av) && Array.isArray(bv) && av.length === bv.length) {
    return bv.map((v, i) =>
      typeof av[i] === 'number' && typeof v === 'number' ? lerpN(av[i] as number, v, k) : v
    )
  }
  return bv // strings/bools/mismatch → snap to target
}

/** A held object's turn (a quaternion : Model, Grid Mesh) : the short way round (q and
 *  -q are the same turn), kept a unit turn on the way. Anything else : as lerpVal. */
function lerpQuat(av: unknown, bv: unknown, k: number): number | number[] {
  const isQ = (v: unknown): v is number[] => Array.isArray(v) && v.length === 4 && v.every((x) => typeof x === 'number' && Number.isFinite(x))
  if (!isQ(av) || !isQ(bv)) return lerpVal(av, bv, k) as number | number[]
  const s = av[0] * bv[0] + av[1] * bv[1] + av[2] * bv[2] + av[3] * bv[3] < 0 ? -1 : 1
  const q = av.map((x, i) => lerpN(x, bv[i] * s, k))
  const l = Math.hypot(q[0], q[1], q[2], q[3])
  if (l < 1e-6) return k < 0.5 ? av : bv
  // (at the end, exactly the target : a morph lands on the scene's own numbers)
  return k >= 1 ? bv : q.map((x) => x / l)
}

// A shader's switches (its on/off and menu inputs), by name : they land at the
// middle of a morph instead of sweeping through every menu entry on the way (a
// master or background unit eased a mode 0 -> 3 through modes 1 and 2).
// (read each time : inputsForShader keeps its own cache, which the Source Editor
// clears when a shader of yours changes)
// (one Set per inputs list : a morph asked for it for every slot and effect,
// every frame; a list the Source Editor rebuilt is a new key)
const switchSets = new WeakMap<object, Set<string>>()
function switchesOf(id: string | null | undefined): Set<string> | null {
  if (!id) return null
  const defs = inputsForShader(id)
  let set = switchSets.get(defs)
  if (!set) {
    set = new Set(defs.filter((d) => d.type === 'bool' || d.type === 'long').map((d) => d.name))
    switchSets.set(defs, set)
  }
  return set
}

function lerpInputs(
  a: Record<string, number | number[]>,
  b: Record<string, number | number[]>,
  k: number,
  shaderId?: string | null
): Record<string, number | number[]> {
  const out: Record<string, number | number[]> = {}
  const sw = switchesOf(shaderId)
  for (const key of Object.keys(b))
    out[key] =
      sw?.has(key) && key in a
        ? k < 0.5 ? a[key] : b[key]
        : key === 'orient' ? lerpQuat(a[key], b[key], k) : lerpVal(a[key], b[key], k) as number | number[]
  return out
}

// A Collage's film count, piece shape and feed are structural (each step builds
// or drops decoders) : a morph takes them straight to the target instead of
// sweeping through every value. `cuts` still eases : the wall splits piece by piece.
const SNAP_INPUTS: Record<string, string[]> = { 'gen-collage': ['films', 'shape', 'feed'] }

function lerpSlot(a: SourceSlot | null, b: SourceSlot | null, k: number): SourceSlot | null {
  if (!a || !b || a.shaderId !== b.shaderId) return b
  const inputs = lerpInputs(a.inputs, b.inputs, k, b.shaderId)
  const snap = b.shaderId ? SNAP_INPUTS[b.shaderId] : undefined
  if (snap) for (const key of snap) if (key in b.inputs) inputs[key] = b.inputs[key]
  return { ...b, inputs }
}

// A layer's mask : its kind and invert are structure, its numbers ease.
function lerpMask(a: LayerState['mask'] | undefined, b: LayerState['mask'], k: number): LayerState['mask'] {
  if (!a || !b || a.mode !== b.mode || a.invert !== b.invert) return b
  const out = { ...b } as unknown as Record<string, unknown>
  const ar = a as unknown as Record<string, unknown>
  for (const key of Object.keys(out)) {
    const av = ar[key], bv = out[key]
    if (typeof av === 'number' && typeof bv === 'number') out[key] = lerpN(av, bv, k)
  }
  return out as unknown as LayerState['mask']
}

// The modulation : the old modulators keep running in the engine's ghost slots
// (8..15, forked at the morph's start), the old assignments fade out on them and
// the new ones fade in on the new modulators. An assignment both sides share, on
// a modulator whose settings did not change, simply eases its depth. So a scene
// that modulates other things, or the same things differently, morphs into it :
// no modulated parameter jumps at the first frame.
const modKey = (m: ModAssignment): string => `${m.mod}|${m.mode ?? 'replace'}|${JSON.stringify(m.target)}`
const GHOST = 8
function lerpMods(a: ModAssignment[], b: ModAssignment[], k: number, aMods: ModulatorConfig[], bMods: ModulatorConfig[]): ModAssignment[] {
  if (k >= 1) return b
  const sameMod = (i: number): boolean => JSON.stringify(aMods[i]) === JSON.stringify(bMods[i])
  const old = new Map<string, ModAssignment>()
  for (const m of a) if (!m.muted && m.mod < GHOST) old.set(modKey(m), m)
  const out: ModAssignment[] = []
  for (const m of b) {
    const key = modKey(m)
    const o = old.get(key)
    const to = m.muted ? 0 : m.depth
    if (o && sameMod(m.mod)) {
      old.delete(key)
      out.push({ ...m, muted: false, depth: lerpN(o.depth, to, k) })
    } else out.push({ ...m, muted: false, depth: lerpN(0, to, k) })
  }
  // An outgoing binding combined with other modulators (shape.with) fades out
  // combined with the OLD ones : the ghosts (the slots 0..7 are the target's).
  // Its integrator and gate carry on under the ghost id (modShape forkShapeGhosts).
  const ghostShape = (s: ModAssignment['shape']): ModAssignment['shape'] =>
    s?.with?.length ? { ...s, with: s.with.map((w) => w + GHOST) } : s
  for (const o of old.values()) {
    const shape = ghostShape(o.shape)
    out.push(
      sameMod(o.mod)
        ? { ...o, shape, depth: lerpN(o.depth, 0, k) }
        : { ...o, shape, id: `${o.id}~ghost`, mod: o.mod + GHOST, depth: lerpN(o.depth, 0, k) }
    )
  }
  return out
}

/** The modulators the engine runs mid-morph : the target's, then the old ones as
 *  ghosts. */
function withGhosts(a: ModulatorConfig[], b: ModulatorConfig[], k: number): ModulatorConfig[] {
  if (k >= 1) return b
  const head = b.slice(0, GHOST)
  const ghosts = a.slice(0, GHOST)
  while (head.length < GHOST) head.push({ ...(ghosts[head.length] ?? b[0]), enabled: false })
  return [...head, ...ghosts]
}

// Match FX by position + shader id : same shader ⇒ ease its inputs + opacity.
function lerpFx(a: FxInstance[], b: FxInstance[], k: number): FxInstance[] {
  return b.map((bf, i) => {
    const af = a[i]
    if (!af || af.shaderId !== bf.shaderId) return bf
    return {
      ...bf,
      inputs: lerpInputs(af.inputs, bf.inputs, k, bf.shaderId),
      opacity: lerpN(af.opacity ?? 1, bf.opacity ?? 1, k),
      // its blend and area : the numbers ease, the switches land halfway
      blendArea: lerpBlendArea(af.blendArea, bf.blendArea, k)
    }
  })
}

// The World's change on each key (worldShift) eases with the values it rides,
// so the World amount's picture (the value minus what is left of that change)
// moves from one side's to the other's instead of jumping at the first frame.
function lerpShift(a: Record<string, number> | undefined, b: Record<string, number> | undefined, k: number): Record<string, number> | undefined {
  if (!a || !b || k >= 1) return b
  const out: Record<string, number> = {}
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) out[key] = lerpN(a[key] ?? 0, b[key] ?? 0, k)
  return out
}

function lerpComposition(a: CompositionState, b: CompositionState, k: number): CompositionState {
  return {
    ...b,
    worldShift: lerpShift(a.worldShift, b.worldShift, k),
    bpm: lerpN(a.bpm, b.bpm, k),
    layers: b.layers.map((bl: LayerState, i: number) => {
      const al = a.layers[i]
      if (!al) return bl
      return {
        ...bl,
        opacity: lerpN(al.opacity, bl.opacity, k),
        feedbackAmount: lerpN(al.feedbackAmount, bl.feedbackAmount, k),
        sourceMix: lerpN(al.sourceMix, bl.sourceMix, k),
        speed: lerpN(al.speed, bl.speed, k),
        sourceA: lerpSlot(al.sourceA, bl.sourceA, k) as SourceSlot,
        sourceB: bl.sourceB ? lerpSlot(al.sourceB, bl.sourceB, k) : bl.sourceB,
        sourceAFx: lerpFx(al.sourceAFx, bl.sourceAFx, k),
        sourceBFx: lerpFx(al.sourceBFx, bl.sourceBFx, k),
        fx: lerpFx(al.fx, bl.fx, k),
        loopFx: lerpFx(al.loopFx ?? [], bl.loopFx ?? [], k),
        loopDelay: lerpN(al.loopDelay ?? 0, bl.loopDelay ?? 0, k),
        harmony: lerpN(al.harmony ?? 0, bl.harmony ?? 0, k),
        mask: lerpMask(al.mask, bl.mask, k),
        coupling:
          al.coupling && bl.coupling && al.coupling.mode === bl.coupling.mode
            ? { ...bl.coupling, amount: lerpN(al.coupling.amount, bl.coupling.amount, k), tightness: lerpN(al.coupling.tightness, bl.coupling.tightness, k) }
            : bl.coupling
      }
    }),
    background:
      b.background && a.background
        ? {
            ...b.background,
            opacity: lerpN(a.background.opacity, b.background.opacity, k),
            speed: lerpN(a.background.speed, b.background.speed, k),
            depth: lerpN(a.background.depth ?? 0, b.background.depth ?? 0, k),
            source: lerpSlot(a.background.source, b.background.source, k) as SourceSlot,
            fx: lerpFx(a.background.fx, b.background.fx, k)
          }
        : b.background,
    master: lerpFx(a.master, b.master, k),
    modulators: withGhosts(a.modulators, b.modulators, k),
    modMatrix: lerpMods(a.modMatrix ?? [], b.modMatrix ?? [], k, a.modulators, b.modulators),
    metaKnobs: b.metaKnobs.map((bk, i) => {
      const ak = a.metaKnobs[i]
      return ak ? morphKnob(ak, bk, k) : bk
    })
  }
}

/** A Macro knob on its way : its position and its range glide (a range that
 *  jumped would jump every destination). */
function morphKnob(a: CompositionState['metaKnobs'][number], b: CompositionState['metaKnobs'][number], k: number): CompositionState['metaKnobs'][number] {
  const out = { ...b, value: lerpN(a.value, b.value, k) }
  const lo = lerpN(a.min ?? 0, b.min ?? 0, k), hi = lerpN(a.max ?? 1, b.max ?? 1, k)
  if (lo !== 0) out.min = lo; else delete out.min
  if (hi !== 1) out.max = hi; else delete out.max
  return out
}

/** What the engine should render THIS frame: the eased composition, or the
 *  target unchanged once the morph completes. */
export function morphedComposition(now: number, target: CompositionState): CompositionState {
  const c = morphed(now, target)
  lastFed = c
  lastFedEnv = envelopes
  return c
}

function morphed(now: number, target: CompositionState): CompositionState {
  if (relay) {
    const c = relayedComposition(now, target)
    lastRendered = shown(c)
    return c
  }
  if (!state) return target
  const k = (now - state.startMs) / state.ms
  if (k >= 1) {
    state = null
    return target
  }
  return (lastRendered = lerpComposition(state.from, target, easeInOut(Math.max(0, k))))
}

// ── Relay morph : New and Generate ──────────────────────────────────────────
// A whole new composition shares almost no structure with the old one, so the
// plain morph above could only snap it (and a framebuffer dissolve would freeze
// the outgoing picture). The relay hands the picture over LAYER BY LAYER, live,
// over `ms`, each layer slot in its own staggered window (top first) :
//   · same structure on both sides : its params ease;
//   · old content and new content, and a slot EMPTY in both compositions free :
//     the new content plays in that free slot while the old fades, a true live
//     crossfade; at the end the engine swaps the two slots' Layer objects
//     (Compositor.swapLayerSlots), so nothing reloads;
//   · no free slot : the old fades out, then the new fades in (through empty);
//   · only old, or only new : it fades out, or in.
// New content only starts fading in once the engine has compiled it (a shader
// waiting its turn in the compile budget would else flash the OLD shader). The
// fades are opacity envelopes the render loop applies AFTER every modulator and
// macro (relayEnvelopes), so nothing overrides them. The finishing trio (Vibe,
// Context, Finalizer) eases over the whole morph; other master units fade out
// over the first half and the new ones in over the second.

// ('switch' : a dice's layer that keeps its sources and effects, its numbers
// easing all along, its switches landing at the middle)
type RelayKind = 'same' | 'borrow' | 'through' | 'in' | 'out' | 'switch'

interface RelaySlot {
  kind: RelayKind
  start: number // 0..1 of the morph : the slot's window opens
  mid: number // 'through' : where it switches from old to new
  end: number
  host: number // the engine slot the NEW content plays in until the end (borrow : the free slot)
  switchSync: number | null // the sync count when the new content was first requested
  readyAt: number | null // when the engine first had it loaded (ms)
  swapped: boolean // borrow : the engine slots were swapped (the hand-over is done)
  leftAt: number | null // the old content left its engine slot (borrow : swapped; out : faded) (ms)
  keepSound: boolean // through / in : the same sound on both sides, playing on in its own slot (sharesSound)
}

let relay: {
  from: CompositionState
  startMs: number
  ms: number
  slots: RelaySlot[] // one per layer
  bg: { kind: 'same' | 'through' | 'in' | 'out'; start: number; mid: number; end: number }
} | null = null
let syncCount = 0
let lastRendered: CompositionState | null = null // what the engine was fed (opacities as SHOWN)
let envelopes: number[] | null = null
// The same per slot for its SOUND (an Audio slot, a film with its volume up) :
// the picture's envelope, except where the sound plays on through (keepSound).
let soundEnvelopes: number[] | null = null
let pendingSwaps: Array<[number, number]> = []

const RELAY_WINDOW = 0.55 // each slot's share of the morph
const RELAY_READY_MAX_MS = 3000 // never wait longer than this for a compile
// An engine slot the old content just left still holds its last frames (and
// feedback) for a moment : composited at the empty layer's full opacity, that
// flashed the outgoing picture at the hand-over (measured : one frame 60%
// brighter, fading over four). Such a slot stays dark this long first.
const RELAY_LEFT_DARK_MS = 400

const slotKey = (s: SourceSlot | null | undefined): string =>
  !s || s.kind === 'none' ? 'none' : `${s.kind}|${s.shaderId ?? ''}|${s.mediaId ?? ''}`
const fxKey = (fx: FxInstance[] | undefined): string => (fx ?? []).map((f) => f.shaderId).join(',')
// A source's or an effect's SWITCHES : its on/off and menu inputs. They cannot
// ease (a mirror is on or off), and eased as numbers they flipped mid-morph, a
// flick in an otherwise slow morph. So a layer whose switches change hands over
// by crossfade like any other structural change.
function switches(id: string | null | undefined, inputs: Record<string, number | number[]> | undefined): string {
  if (!id || !inputs) return ''
  let k = ''
  for (const d of inputsForShader(id)) {
    if (d.type !== 'bool' && d.type !== 'long') continue
    const v = Number(inputs[d.name] ?? d.def ?? 0)
    k += `${d.name}=${d.type === 'bool' ? (v >= 0.5 ? 1 : 0) : Math.round(v)},`
  }
  return k
}
const slotSwitchKey = (s: SourceSlot | null | undefined): string => `${slotKey(s)}{${s && s.kind !== 'none' ? switches(s.shaderId, s.inputs) : ''}}`
// (a unit's blend and area switches too : its blend, area, layer, invert)
const fxSwitchKey = (fx: FxInstance[] | undefined): string => (fx ?? []).map((f) => `${f.shaderId}{${switches(f.shaderId, f.inputs)}}${f.blendArea ? baSwitchKey(f.blendArea) : ''}`).join(',')
const layerEmpty = (l: LayerState | undefined): boolean => !l || (slotKey(l.sourceA) === 'none' && slotKey(l.sourceB) === 'none')
// A slot with a sound of its own : an Audio slot, or a film with its volume up.
const sounding = (s: SourceSlot | null | undefined): boolean =>
  !!s && (s.kind === 'audio' || (s.kind === 'video' && (s.videoVolume ?? 0) > 0.001))
// The same sound in the same place on both sides : the engine slot keeps playing
// it if the layer hands over IN PLACE (through). Borrowed, a free slot started a
// second copy from its in point : both heard over the crossfade, then the music
// restarted at the hand-over.
const sharesSound = (a: LayerState, b: LayerState): boolean =>
  ((sounding(a.sourceA) || sounding(b.sourceA)) && slotKey(a.sourceA) === slotKey(b.sourceA)) ||
  ((sounding(a.sourceB) || sounding(b.sourceB)) && slotKey(a.sourceB) === slotKey(b.sourceB))
const layerDark = (l: LayerState | undefined): boolean => layerEmpty(l) || !!l!.mute || l!.opacity <= 0.001
// What a layer IS : its sources and racks (and their switches, above), and the
// switches no ease can cross (blend modes, mute / solo / feedback, the mask's
// kind, the coupling's mode).
// Two layers alike here morph live; any other change hands over by crossfade.
const sameLayer = (a: LayerState, b: LayerState): boolean =>
  // two empty layers show nothing either way (their switches don't matter)
  (layerEmpty(a) && layerEmpty(b)) ||
  (slotSwitchKey(a.sourceA) === slotSwitchKey(b.sourceA) &&
  slotSwitchKey(a.sourceB) === slotSwitchKey(b.sourceB) &&
  fxSwitchKey(a.sourceAFx) === fxSwitchKey(b.sourceAFx) &&
  fxSwitchKey(a.sourceBFx) === fxSwitchKey(b.sourceBFx) &&
  fxSwitchKey(a.fx) === fxSwitchKey(b.fx) &&
  fxSwitchKey(a.loopFx ?? []) === fxSwitchKey(b.loopFx ?? []) &&
  (a.loopBlend ?? 'mix') === (b.loopBlend ?? 'mix') &&
  (a.loopSync ?? 0) === (b.loopSync ?? 0) &&
  a.blend === b.blend &&
  a.sourceBlend === b.sourceBlend &&
  !!a.mute === !!b.mute &&
  !!a.solo === !!b.solo &&
  !!a.feedback === !!b.feedback &&
  (a.mask?.mode ?? 0) === (b.mask?.mode ?? 0) &&
  !!a.mask?.invert === !!b.mask?.invert &&
  (a.coupling?.mode ?? 'off') === (b.coupling?.mode ?? 'off'))

// The same sources and effects (whatever their switches) : what a dice that
// only flips switches leaves a layer.
const sameShaders = (a: LayerState, b: LayerState): boolean =>
  slotKey(a.sourceA) === slotKey(b.sourceA) &&
  slotKey(a.sourceB) === slotKey(b.sourceB) &&
  fxKey(a.sourceAFx) === fxKey(b.sourceAFx) &&
  fxKey(a.sourceBFx) === fxKey(b.sourceBFx) &&
  fxKey(a.fx) === fxKey(b.fx) &&
  fxKey(a.loopFx ?? []) === fxKey(b.loopFx ?? [])
// Only the way it lands changed (the layer's blend or its A/B blend) : a
// crossfade through a free slot shows the two modes at once.
const onlyBlends = (a: LayerState, b: LayerState): boolean =>
  sameLayer({ ...a, blend: b.blend, sourceBlend: b.sourceBlend }, b)

/** The whole composition alike in structure : every layer, the background and
 *  the master racks. Then a morph is one live ease. */
function sameStructure(a: CompositionState, b: CompositionState): boolean {
  if (a.layers.length !== b.layers.length) return false
  for (let i = 0; i < a.layers.length; i++) if (!sameLayer(a.layers[i], b.layers[i])) return false
  const ab = a.background, bb = b.background
  if (!!ab !== !!bb) return false
  if (ab && bb && (slotKey(ab.source) !== slotKey(bb.source) || fxKey(ab.fx) !== fxKey(bb.fx))) return false
  return fxKey(a.master) === fxKey(b.master)
}

/** New / Generate : relay from what is on screen now to `target` (the store's
 *  new composition) over `ms`, the Morph time. */
export function beginRelayMorph(from: CompositionState, target: CompositionState, ms: number, now: number, dice = false): void {
  // Mid-morph, start from what is actually showing (and as bright), so nothing
  // jumps. Its slot layout is the engine's own.
  const src = structuredClone(state || relay ? (lastRendered ?? from) : from)
  state = null
  pendingSwaps = []
  modEngine.forkGhosts()
  const n = Math.min(src.layers.length, target.layers.length)
  // Free slots : empty in both, so they can host a new layer while the old fades.
  const free = new Set<number>()
  for (let i = 0; i < n; i++) if (layerEmpty(src.layers[i]) && layerEmpty(target.layers[i])) free.add(i)
  const slots: RelaySlot[] = []
  for (let i = 0; i < n; i++) {
    const a = src.layers[i]
    const b = target.layers[i]
    const order = n - 1 - i // top layer first
    // (a dice : the one or two layers it changed take the whole Morph time)
    const start = dice ? 0 : n > 1 ? (order * (1 - RELAY_WINDOW)) / (n - 1) : 0
    const end = dice ? 1 : start + RELAY_WINDOW
    let kind: RelayKind
    let host = i
    let keepSound = false
    if (sameLayer(a, b)) kind = 'same'
    else if (dice && !layerDark(a) && sameShaders(a, b) && (!onlyBlends(a, b) || sharesSound(a, b))) kind = 'switch'
    else if (layerDark(a)) {
      kind = 'in'
      // unseen (opacity 0) but heard : the same sound plays on, not faded in again
      keepSound = !a.mute && sharesSound(a, b)
    } else if (layerEmpty(b)) kind = 'out'
    else if (sharesSound(a, b)) {
      // its sound plays on, one copy, unbroken : the picture hands over in place
      kind = 'through'
      keepSound = true
    } else {
      // The free slot with the fewest visible layers between it and this one
      // (so the stacking barely changes at the hand-over), then the nearest.
      let best = -1
      let bestScore = Infinity
      for (const f of free) {
        let between = 0
        for (let j = Math.min(i, f) + 1; j < Math.max(i, f); j++) if (!layerEmpty(src.layers[j]) || !layerEmpty(target.layers[j])) between++
        const score = between * 10 + Math.abs(f - i)
        if (score < bestScore) {
          bestScore = score
          best = f
        }
      }
      // Only a host with NO visible layer between it and this one : the new
      // content plays there in the same stacking it will have in its own slot.
      // With a visible layer between, it would composite over (or under) that
      // layer while crossfading, then drop back under it at the hand-over, and
      // the picture changed at once (measured : a frame 3x brighter at the end).
      // Then it crossfades in place instead (out, then in).
      if (best >= 0 && bestScore < 10) {
        free.delete(best)
        kind = 'borrow'
        host = best
      } else kind = dice && sameShaders(a, b) ? 'switch' : 'through'
    }
    slots[i] = { kind, start, mid: (start + end) / 2, end, host, switchSync: null, readyAt: null, swapped: false, leftAt: null, keepSound }
  }
  const sb = src.background
  const tb = target.background
  const bgFromDark = !sb || slotKey(sb.source) === 'none' || sb.opacity <= 0.001
  const bgToEmpty = !tb || slotKey(tb.source) === 'none'
  relay = {
    from: src,
    startMs: now,
    ms,
    slots,
    bg: {
      kind:
        !!sb && !!tb && slotKey(sb.source) === slotKey(tb.source) && fxKey(sb.fx) === fxKey(tb.fx)
          ? 'same'
          : bgFromDark
            ? 'in'
            : bgToEmpty
              ? 'out'
              : 'through',
      start: dice ? 0 : 0.2,
      mid: 0.5,
      end: dice ? 1 : 0.8
    }
  }
}

/** The render loop, right after each syncFromState : whether the engine has
 *  everything that composition asked for loaded (no compile deferred). */
export function noteMorphSync(settled: boolean, now: number): void {
  syncCount++
  if (!relay) return
  for (const s of relay.slots) {
    if (s.switchSync !== null && s.readyAt === null && syncCount > s.switchSync) {
      if (settled || now - relay.startMs > relay.ms * s.start + RELAY_READY_MAX_MS) s.readyAt = now
    }
  }
}

/** Engine slot swaps a relay asks for (borrow hand-overs) : the render loop
 *  applies them BEFORE this frame's syncFromState. */
export function consumeLayerSwaps(): Array<[number, number]> {
  const v = pendingSwaps
  pendingSwaps = []
  return v
}

/** Per engine slot opacity factors for this frame (null when no relay) : the
 *  render loop multiplies them in after every modulator and macro. */
export function relayEnvelopes(): number[] | null {
  return envelopes
}

/** The same for each engine slot's sound (null when no relay) : the render loop
 *  scales the layer's sound by them, so an outgoing sound fades with its picture
 *  instead of playing on at full and being cut dead at the hand-over. */
export function relaySoundEnvelopes(): number[] | null {
  return soundEnvelopes
}

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x))

function relayedComposition(now: number, target: CompositionState): CompositionState {
  const r = relay!
  const u = Math.max(0, (now - r.startMs) / r.ms)
  const a = r.from
  const k = easeInOut(Math.min(1, u))
  const layers: LayerState[] = target.layers.map((l) => l)
  const env = target.layers.map(() => 1)
  let allDone = true
  // Slots lending themselves to another layer's new content : their own (empty)
  // layer must not overwrite it. (It did for a host ABOVE the borrowing layer :
  // the new content never showed while crossfading, then popped in at the
  // hand-over, the flick at the end of a New / Generate.)
  const hosting = new Set(r.slots.filter((s) => s.kind === 'borrow' && !s.swapped && u >= s.start).map((s) => s.host))
  // Ask for a slot's new content : note the sync it was first requested on.
  const request = (s: RelaySlot): void => {
    if (s.switchSync === null) s.switchSync = syncCount
  }
  // Fade-in progress of a slot's new content, from when it was ready.
  const fadeIn = (s: RelaySlot, span: number): number =>
    s.readyAt === null ? 0 : easeInOut(clamp01((now - s.readyAt) / Math.max(1, span * r.ms)))
  r.slots.forEach((s, i) => {
    const al = a.layers[i]
    const bl = target.layers[i]
    if (!al || !bl) return
    switch (s.kind) {
      case 'same': {
        if (hosting.has(i)) break // lent to a borrowing layer (see above)
        const ks = easeInOut(clamp01((u - s.start) / (s.end - s.start)))
        layers[i] = lerpComposition({ ...a, layers: [al] }, { ...target, layers: [bl] }, ks).layers[0]
        if (u < s.end) allDone = false
        break
      }
      case 'switch': {
        // numbers ease all along; the switches (sources' and effects' menus and
        // toggles, the blend, mute, feedback, the mask's kind...) at the middle
        const ks = easeInOut(clamp01((u - s.start) / (s.end - s.start)))
        const L = lerpComposition({ ...a, layers: [al] }, { ...target, layers: [bl] }, ks).layers[0]
        layers[i] =
          ks < 0.5
            ? {
                ...L,
                blend: al.blend, sourceBlend: al.sourceBlend, mute: al.mute, solo: al.solo, feedback: al.feedback,
                loopBlend: al.loopBlend, loopSync: al.loopSync,
                mask: al.mask.mode !== bl.mask.mode || al.mask.invert !== bl.mask.invert ? al.mask : L.mask,
                coupling: (al.coupling?.mode ?? 'off') !== (bl.coupling?.mode ?? 'off') ? al.coupling : L.coupling
              }
            : L
        if (u < s.end) allDone = false
        break
      }
      case 'in': {
        if (u < s.start) {
          layers[i] = al
          allDone = false
          break
        }
        request(s)
        const kin = fadeIn(s, s.end - s.start)
        env[i] = kin
        if (kin < 1) allDone = false
        break
      }
      case 'out': {
        const ko = easeInOut(clamp01((u - s.start) / (s.end - s.start)))
        if (ko < 1) {
          layers[i] = al
          env[i] = 1 - ko
          allDone = false
        } else {
          if (s.leftAt === null) s.leftAt = now
          env[i] = 0
          if (now - s.leftAt < RELAY_LEFT_DARK_MS) allDone = false
        }
        break
      }
      case 'through': {
        if (u < s.mid) {
          layers[i] = al
          env[i] = 1 - easeInOut(clamp01((u - s.start) / (s.mid - s.start)))
          allDone = false
          break
        }
        request(s)
        const kin = fadeIn(s, s.end - s.mid)
        env[i] = kin
        if (kin < 1) allDone = false
        break
      }
      case 'borrow': {
        if (s.swapped) {
          // handed over : the target's own layout from here; the host slot (now
          // holding the old content's engine layer) stays dark a moment
          env[s.host] = 0
          if (s.leftAt !== null && now - s.leftAt < RELAY_LEFT_DARK_MS) allDone = false
          break
        }
        if (u < s.start) {
          layers[i] = al
          allDone = false
          break
        }
        // Old in its slot, new in the free host slot, crossfading live.
        request(s)
        const kx = fadeIn(s, s.end - s.start)
        layers[i] = al
        layers[s.host] = bl
        // New above the old : the old holds longer (no dip toward the background);
        // new below : the new comes up faster. Same idea either way.
        const above = s.host > i
        env[s.host] = above ? kx : 1 - (1 - kx) * (1 - kx)
        env[i] = above ? 1 - kx * kx : 1 - kx
        if (kx >= 1) {
          // Hand over : the engine swaps the two slots' Layer objects before the
          // next sync, so slot i now holds the new content, already loaded.
          s.swapped = true
          s.leftAt = now
          pendingSwaps.push([i, s.host])
          layers[i] = bl
          layers[s.host] = target.layers[s.host]
          env[i] = 1
          env[s.host] = 0
          allDone = false
        } else allDone = false
        break
      }
    }
  })
  // Background (one slot, no host to borrow) : fade out, swap, fade in.
  let background = target.background
  const bg = r.bg
  if (a.background && target.background) {
    if (bg.kind === 'same') background = lerpComposition({ ...a, layers: [] }, { ...target, layers: [] }, easeInOut(clamp01((u - bg.start) / (bg.end - bg.start)))).background
    else if (bg.kind === 'out' || (bg.kind === 'through' && u < bg.mid)) {
      const stop = bg.kind === 'out' ? bg.end : bg.mid
      background = { ...a.background, opacity: a.background.opacity * (1 - easeInOut(clamp01((u - bg.start) / (stop - bg.start)))) }
    } else {
      const from0 = bg.kind === 'in' ? bg.start : bg.mid
      background = { ...target.background, opacity: target.background.opacity * easeInOut(clamp01((u - from0) / (bg.end - from0))) }
    }
    if (u < bg.end) allDone = false
  }
  // Master : the locked finishing trio eases all along; the rest relays at 0.5.
  const lockedA = a.master.filter((f) => f.locked)
  const lockedB = target.master.filter((f) => f.locked)
  const restA = a.master.filter((f) => !f.locked)
  const restB = target.master.filter((f) => !f.locked)
  let rest: FxInstance[]
  if (fxKey(restA) === fxKey(restB)) rest = lerpFx(restA, restB, k)
  else if (u < 0.5) rest = restA.map((f) => ({ ...f, opacity: (f.opacity ?? 1) * (1 - easeInOut(Math.min(1, u * 2))) }))
  else rest = restB.map((f) => ({ ...f, opacity: (f.opacity ?? 1) * easeInOut(Math.min(1, (u - 0.5) * 2)) }))
  if (u < 1) allDone = false
  if (allDone) {
    relay = null
    envelopes = null
    soundEnvelopes = null
    return target
  }
  envelopes = env
  // the sound fades with its picture (out, in, a borrow's two sides), except a
  // sound that plays on through the hand-over in its own slot
  soundEnvelopes = env.map((e, i) => (r.slots[i]?.keepSound ? 1 : e))
  return {
    ...target,
    worldShift: lerpShift(a.worldShift, target.worldShift, k),
    bpm: lerpN(a.bpm, target.bpm, k),
    layers,
    background,
    master: [...rest, ...lerpFx(lockedA, lockedB, k)],
    modulators: withGhosts(a.modulators, target.modulators, u),
    modMatrix: lerpMods(a.modMatrix ?? [], target.modMatrix ?? [], k, a.modulators, target.modulators),
    metaKnobs: target.metaKnobs.map((bk, i) => {
      const ak = a.metaKnobs[i]
      return ak ? morphKnob(ak, bk, k) : bk
    })
  }
}

/** Test builds : what the morph is doing now (the probes read it). */
export function morphDebug(now = performance.now()): unknown {
  if (relay) return { mode: 'relay', u: (now - relay.startMs) / relay.ms, slots: relay.slots.map((s) => ({ ...s })), bg: relay.bg, env: envelopes }
  if (state) return { mode: 'ease', k: (now - state.startMs) / state.ms }
  return { mode: 'none' }
}

/** The composition as SHOWN (envelopes folded into the opacities) : where a
 *  morph that starts mid-relay begins from. */
function shown(c: CompositionState): CompositionState {
  return shownWith(c, envelopes)
}
function shownWith(c: CompositionState, e: number[] | null): CompositionState {
  if (!e) return c
  return { ...c, layers: c.layers.map((l, i) => (e[i] !== undefined && e[i] < 1 ? { ...l, opacity: l.opacity * e[i] } : l)) }
}
