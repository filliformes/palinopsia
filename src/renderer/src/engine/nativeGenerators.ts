// The native-generator registry : self-contained generator engines (TS classes
// running their own GL : float state, many passes, agents) that a layer slot or
// the Background slab runs in place of an ISF shader. One contract and one table,
// so a new engine plugs in here once instead of being special-cased across the
// Compositor (slot fields, sync, modulation, render, PANIC, dispose, background).
//
// Text, Parametric, Collage and Silhouette stay wired by hand : each takes an
// outside input a generic slot can't carry (a sidechain texture, a film pool, the
// body camera).
//
// The matching shader-registry entry (shaders/isf/index.ts) is `native: true`
// with a header-only ISF source : its INPUTS drive the auto-UI, presets,
// modulation and OSC exactly as for an ISF generator.

import { NcaSource } from './NcaSource'
import { collectEngines, enginesReady, type EngineGL } from './organicGL'
import { ReactionSource } from './ReactionSource'
import { FluidSource } from './FluidSource'
import { PhysarumSource } from './PhysarumSource'
import { MyceliumSource } from './MyceliumSource'
import { VeinsSource } from './VeinsSource'
import { LatticeSource } from './LatticeSource'
import { MarbleSource } from './MarbleSource'
import { SandPlateSource } from './SandPlateSource'
import { FurSource } from './FurSource'
import { ReliefSource } from './ReliefSource'
import { BrushSource } from './BrushSource'
import { PointCloudSource } from './PointCloudSource'
import { ModelSource } from './ModelSource'
import { GridMeshSource } from './GridMeshSource'
import { TerrainSource } from './TerrainSource'
import { StrataSource } from './StrataSource'
import { DiffusionSource } from './DiffusionSource'
import { CellsSource } from './CellsSource'
import { StampSource } from './StampSource'
import { SpecimenSource } from './SpecimenSource'
import { AutomataSource, warmAutomata } from './AutomataSource'
import { OneLineSource, warmOneLine } from './OneLineSource'
import { QuasiSource } from './QuasiSource'
import { EchoSource } from './EchoSource'
import { HyperspaceSource } from './HyperspaceSource'
import { FoldingChainSource } from './FoldingChainSource'
import { ScratchWordsSource } from './ScratchWordsSource'
import type { HandGestureLog } from '@shared/types'

/** A pointer on the picture (the mouse on the preview, a pinching hand), for a
 *  source that takes it (pointerInput.ts routes it). `u`, `v` : the frame's own
 *  coordinates, 0..1, v up. `pid` : which pointer (the mouse, each hand), so
 *  several gestures can run at once. `commit` : set for a pointer whose
 *  gestures are kept (the mouse) : called with the gesture's log entry when it
 *  ends, to land in the slot's log (one undo step). */
export interface SourcePointer {
  phase: 'down' | 'move' | 'up' | 'cancel'
  pid: number
  u: number
  v: number
  shift?: boolean
  alt?: boolean
  commit?: (entry: HandGestureLog) => void
}

export interface NativeGenerator {
  /** The slot's whole input map, from the store, every frame. */
  update(inputs: Record<string, number | number[]>): void
  /** One input after update (modulation, MIDI, OSC). */
  setInput(name: string, value: number | number[]): void
  /** Draw this frame into `targetFbo` (the composition size), paced by the slot's
   *  own clock in seconds (layer Speed, freeze, the background's slow clock). */
  render(targetFbo: WebGLFramebuffer, clockSec: number): void
  /** Optional : the shared audio texture (row 0 waveform, row 1 log spectrum) and
   *  the slot's sidechain layer (null when none or on the Background), handed in
   *  just before render. An engine that reads neither leaves this out. `sideObject` :
   *  asked only by an engine that wants it (the Point Cloud raised by depth), the
   *  real depth of the 3D object that layer shows (SideObject), null when it shows
   *  none. */
  feed?(audio: WebGLTexture | null, side: WebGLTexture | null, sideObject?: () => SideObject | null): void
  /** Optional : the slot's hand-made log (its `handOps`), from the store, every
   *  sync (the same array until it changes). */
  handOps?(ops: readonly HandGestureLog[] | undefined): void
  /** Optional : the engine takes a pointer on the picture (Marbling's drops). */
  pointer?(ev: SourcePointer): void
  /** What a click does now, for the preview's hint. */
  pointerHint?(): string
  /** A short line on its state (drops, points) for the hint. */
  status?(): string
  /** Optional : a 3D object the hand can hold (the Model, Grid Mesh) : is the frame
   *  point (u, v : 0..1, v up) on it as it drew its last frame. pointerInput.ts then
   *  turns it by a drag (its hidden `orient` input) and zooms it by the wheel. */
  hitTest?(u: number, v: number): boolean
  /** A remote event (OSC, an action) : a name and its numbers. */
  event?(name: string, args: number[]): void
  /** Optional : the file the slot plays (the Model's model), and the files beside it
   *  the session carries for it; every sync, the same values until they change. */
  file?(path: string | null, files?: readonly string[]): void
  /** Optional : the slot's words (its text field), every sync, the same string
   *  until it changes (Scratched Words). */
  text?(s: string): void
  /** Optional : a real depth map of what it drew (nearest white), for the depth
   *  readers in place of the depth AI; null while it has none. */
  depthTexture?(): WebGLTexture | null
  /** Optional : a 3D object's real depth for one reader that asked (the Point Cloud
   *  lifting its layer), whether TRUE DEPTH hands it to the depth readers or not :
   *  asking keeps it drawn (for a moment after the last ask). Null until drawn. */
  askDepth?(): WebGLTexture | null
  // No PANIC hook on purpose : a generator's state IS the picture (Compositor.panic);
  // each engine carries its own regrow / reseed event instead.
  dispose(): void
}

/** The 3D object a layer shows (a Model, a Grid Mesh, from the slot the A/B crossfade
 *  shows more) : its real depth, nearest white, black where the object is not; null
 *  for a frame or two until it has drawn one. */
export interface SideObject {
  depth: WebGLTexture | null
}

type Factory = (gl: WebGL2RenderingContext, w: number, h: number) => NativeGenerator

const REGISTRY: Record<string, Factory> = {
  'gen-nca': (gl, w, h) => new NcaSource(gl, w, h),
  reaction: (gl, w, h) => new ReactionSource(gl, w, h),
  'gen-fluid': (gl, w, h) => new FluidSource(gl, w, h),
  'gen-physarum': (gl, w, h) => new PhysarumSource(gl, w, h),
  mycelium: (gl, w, h) => new MyceliumSource(gl, w, h),
  'gen-veins': (gl, w, h) => new VeinsSource(gl, w, h),
  'gen-lattice': (gl, w, h) => new LatticeSource(gl, w, h),
  'gen-marble': (gl, w, h) => new MarbleSource(gl, w, h),
  'gen-sandplate': (gl, w, h) => new SandPlateSource(gl, w, h),
  'gen-fur': (gl, w, h) => new FurSource(gl, w, h),
  'gen-relief': (gl, w, h) => new ReliefSource(gl, w, h),
  'gen-brushes': (gl, w, h) => new BrushSource(gl, w, h),
  'gen-pointcloud': (gl, w, h) => new PointCloudSource(gl, w, h),
  'gen-terrain': (gl, w, h) => new TerrainSource(gl, w, h),
  'gen-model': (gl, w, h) => new ModelSource(gl, w, h),
  'gen-gridmesh': (gl, w, h) => new GridMeshSource(gl, w, h),
  'gen-strata': (gl, w, h) => new StrataSource(gl, w, h),
  'gen-diffuse': (gl, w, h) => new DiffusionSource(gl, w, h),
  'gen-cells': (gl, w, h) => new CellsSource(gl, w, h),
  'gen-stamp': (gl, w, h) => new StampSource(gl, w, h),
  'gen-specimen': (gl, w, h) => new SpecimenSource(gl, w, h),
  'gen-automata': (gl, w, h) => new AutomataSource(gl, w, h),
  'gen-oneline': (gl, w, h) => new OneLineSource(gl, w, h),
  'gen-quasi': (gl, w, h) => new QuasiSource(gl, w, h),
  'gen-echolines': (gl, w, h) => new EchoSource(gl, w, h),
  'gen-hyperspace': (gl, w, h) => new HyperspaceSource(gl, w, h),
  'gen-foldchain': (gl, w, h) => new FoldingChainSource(gl, w, h),
  'gen-scratchwords': (gl, w, h) => new ScratchWordsSource(gl, w, h)
}

export const NATIVE_GENERATOR_IDS: readonly string[] = Object.keys(REGISTRY)

/** Engines the launch prewarm builds and draws once (App's queue, Compositor.prewarmShader) :
 *  a source a scene or a dice can bring in must not compile, nor run its code cold, in
 *  the frame it appears (ANGLE compiles a program at its first draw). Each warmer
 *  makes a small engine, draws a frame or two into `fbo` and disposes it. */
const WARMERS: Record<string, (gl: WebGL2RenderingContext, fbo: WebGLFramebuffer) => void> = {
  'gen-automata': warmAutomata,
  'gen-oneline': warmOneLine
}

export function nativeWarmer(id: string): ((gl: WebGL2RenderingContext, fbo: WebGLFramebuffer) => void) | null {
  return WARMERS[id] ?? null
}

export function nativeGeneratorFactory(id: string | null | undefined): Factory | null {
  return (id && REGISTRY[id]) || null
}

/** A slot's live engine, recreated when the slot switches to another engine. */
export interface NativeSlot {
  id: string
  src: NativeGenerator
  // its engines (organicGL), while their programs still link in the background :
  // the slot draws nothing until they have (Compositor Layer : nativeShowing)
  engines?: EngineGL[]
  // a new engine being made for this slot while the old one plays on
  next?: NativeSlot
}

// Engines made AHEAD for a composition about to play (Compositor.prefetch : a
// scene recalled, a Randomize, a cue armed) : their programs link in the
// background while the old picture plays, and the slot that wants one takes it
// ready (syncNativeSlot). Without it a shaped transition or a session change
// held its still frame while a native linked (crumble : 513 ms, measured).
interface Prepared { gl: WebGL2RenderingContext; w: number; h: number; slot: NativeSlot; at: number }
let prepared: Prepared[] = []
const PREPARED_MS = 30_000 // one nobody took this long is let go

/** Make an engine of `id` ahead (one at most per id and size). */
export function prepareNative(gl: WebGL2RenderingContext, w: number, h: number, id: string): void {
  if (prepared.some((p) => p.gl === gl && p.slot.id === id && p.w === w && p.h === h)) return
  const make = nativeGeneratorFactory(id)
  if (!make) return
  try {
    const made = collectEngines(() => make(gl, w, h))
    prepared.push({ gl, w, h, at: performance.now(), slot: { id, src: made.value, engines: made.engines.length ? made.engines : undefined } })
  } catch (e) {
    console.warn('[native] prepare', id, e)
  }
}

/** An engine of `id` made ahead : true once it can draw; false while it links,
 *  or when none was made. */
export function preparedShowing(gl: WebGL2RenderingContext, id: string): boolean {
  const p = prepared.find((x) => x.gl === gl && x.slot.id === id)
  return !!p && nativeShowing(p.slot)
}

/** Was an engine of `id` made ahead? */
export function hasPrepared(gl: WebGL2RenderingContext, id: string): boolean {
  return prepared.some((x) => x.gl === gl && x.slot.id === id)
}

function takePrepared(gl: WebGL2RenderingContext, w: number, h: number, id: string): NativeSlot | null {
  const i = prepared.findIndex((x) => x.gl === gl && x.slot.id === id && x.w === w && x.h === h)
  if (i < 0) return null
  return prepared.splice(i, 1)[0].slot
}

/** Once a frame : engines made ahead that nobody took (or for another size, or
 *  a context that is gone) are let go. `gl` : the engine's context now. */
export function sweepPrepared(gl: WebGL2RenderingContext, w: number, h: number, now: number): void {
  if (!prepared.length) return
  prepared = prepared.filter((p) => {
    const keep = p.gl === gl && p.w === w && p.h === h && now - p.at < PREPARED_MS
    if (!keep) {
      try { p.slot.src.dispose() } catch { /* its context is gone */ }
    }
    return keep
  })
}

/** Free a slot's engine, and the one being made for it. */
export function disposeNativeSlot(slot: NativeSlot | null | undefined): void {
  if (!slot) return
  slot.next?.src.dispose()
  slot.next = undefined
  slot.src.dispose()
}

/** The slot is still waiting for an engine's programs (its own, or the next
 *  one's) : a load not settled yet. */
export function nativePending(slot: NativeSlot | null | undefined): boolean {
  return !!slot && (!!slot.next || (!!slot.engines && !enginesReady(slot.engines)))
}

/** The slot's engine has linked its programs and can draw (never waits). */
export function nativeShowing(slot: NativeSlot): boolean {
  if (!slot.engines) return true
  if (!enginesReady(slot.engines)) return false
  slot.engines = undefined
  return true
}

/** Reconcile one slot : create, keep, swap or drop its engine, then feed it the
 *  slot's inputs. Returns the slot's new state. */
export function syncNativeSlot(
  cur: NativeSlot | null,
  gl: WebGL2RenderingContext,
  w: number,
  h: number,
  id: string | null,
  inputs: Record<string, number | number[]> | null,
  ops?: readonly HandGestureLog[],
  file?: { path?: string; files?: readonly string[]; text?: string }
): NativeSlot | null {
  const make = nativeGeneratorFactory(id)
  if (!make || !id) {
    disposeNativeSlot(cur)
    return null
  }
  // (back to the engine already playing : the one being made is let go)
  if (cur && cur.id === id && cur.next) {
    cur.next.src.dispose()
    cur.next = undefined
  }
  let slot = cur
  if (!slot || slot.id !== id) {
    // The new engine links its programs in the background (organicGL Prog) : the
    // old one plays on until they have, then hands over (no frozen frame while
    // it compiles, no black frame after).
    if (cur?.next && cur.next.id !== id) {
      cur.next.src.dispose()
      cur.next = undefined
    }
    let next = cur?.next
    if (!next) {
      // (one made ahead for this composition, else a new one)
      next = takePrepared(gl, w, h, id) ?? undefined
      if (!next) {
        const made = collectEngines(() => make(gl, w, h))
        next = { id, src: made.value, engines: made.engines.length ? made.engines : undefined }
      }
    }
    if (!cur || nativeShowing(next)) {
      cur?.src.dispose()
      slot = next
      slot.next = undefined
    } else {
      cur.next = next
      slot = cur
      if (inputs) {
        next.src.update(inputs)
        next.src.handOps?.(ops)
        next.src.file?.(file?.path ?? null, file?.files ?? [])
        next.src.text?.(file?.text ?? '')
      }
      return slot // (the old engine keeps its own inputs meanwhile)
    }
  }
  if (inputs) {
    slot.src.update(inputs)
    slot.src.handOps?.(ops)
    slot.src.file?.(file?.path ?? null, file?.files ?? [])
    slot.src.text?.(file?.text ?? '')
  }
  return slot
}
