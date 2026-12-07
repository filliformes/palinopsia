// Clicking the preview : the mouse on the preview canvas (and the big preview,
// V : the same canvas) as an input for the sources that take it (Marbling : a
// drop, a pour, a trail, a comb, a swirl). Body pinches come in here too
// (bodyTracker.ts, the Body page's "pinch = click"), each hand its own pointer,
// so two hands and the mouse can play at once.
//
// - The point under the cursor is mapped back to the FRAME through how the canvas
//   shows it (letterboxed in its box, then the keystone, the output transform or
//   the domemaster : engine/pointerMap.ts), through getBoundingClientRect (the UI
//   zoom is a CSS zoom : never devicePixelRatio).
// - It goes to the source or effect SELECTED in the Inspector when that one
//   takes the pointer, else to what takes it on top : the Master FX (Drape over
//   the whole picture), then from the topmost visible layer down, its effects
//   (layer, loop, sources : they sit over the sources) then its sources, the
//   Background last. Chosen when the pointer goes down, kept until it lets go.
//   An effect's gesture is live (never logged).
// - A mouse gesture is one undo step : it joins the slot's hand-made log when it
//   ends (the session and its scenes reopen the same picture). A body gesture is
//   live, like the automatic drops : a performer's hours of pinches would flood
//   the undo history and the session file.
// - Nothing changes for a session with no source that takes the pointer : the
//   cursor stays the arrow and a click does what it always did (nothing).
// - A 3D OBJECT (the Model, Grid Mesh : an engine with hitTest) is held like one in
//   any 3D app : a drag on it turns it in any direction (round the screen's axes,
//   engine/heldObject.ts), the wheel over it brings it nearer or sends it away (its
//   distance, a camera dolly). It is found by what it actually covers, so with
//   several on screen the one under the cursor answers. On the object it comes
//   BEFORE everything above (a whole-picture taker on the Master FX, the selected
//   unit) : the hand takes what it is on. Off the object nothing changes. When two
//   objects overlap, the one selected in the Inspector answers, else the top one.
//   A click that never moves (under the dead zone) goes, on release, to whatever
//   takes the click there without the object (as before the objects took the hand).

import { useStore, withFxInputs } from './store'
import { commitNow, runSilently, writeLive } from './undo'
import { showToast } from './components/Toast'
import { SHADER_BY_ID } from './shaders/isf'
import type { Compositor } from './engine/Compositor'
import type { NativeGenerator } from './engine/nativeGenerators'
import { displayToFrame, frameToDisplay } from './engine/pointerMap'
import type { CompositionState, FxInstance, FxScope, HandGestureLog } from '@shared/types'
import { layerRackOf } from './layerRack'
import { dragTurn, quatIn, type Quat } from './engine/heldObject'
import { domeFill } from './engine/domeSignal'
import { inputsForShader } from './shaders/isf/inputs'

type SrcTarget = { layer: number; slot: 'A' | 'B' } | 'bg'
type FxTarget = { fx: FxScope; instId: string }
type Target = SrcTarget | FxTarget
type Taker = Pick<NativeGenerator, 'pointer' | 'pointerHint' | 'status'>
interface Active { t: Target; eng: Taker; shaderId: string; moved: boolean; x0: number; y0: number }
const isFx = (t: Target): t is FxTarget => typeof t === 'object' && 'fx' in t

/** The mouse's pointer id; each hand has its own (HAND_PID + 0 left, + 1 right). */
export const MOUSE_PID = 1
export const HAND_PID = 11
/** A body pointer must travel this far (frame heights) before it drags : a
 *  tracked hand never holds perfectly still. */
const BODY_DEAD = 0.018
/** The mouse : this many CSS pixels. */
const MOUSE_DEAD = 4

let getComp: () => Compositor | null = () => null
const active = new Map<number, Active>()
let trimWarned = false

/** A 3D object held by a pointer (the mouse, a hand) : turned while it drags. */
interface Grab {
  t: SrcTarget
  eng: NativeGenerator
  shaderId: string
  live: boolean // a hand : live, never an undo step
  moved: boolean
  x0: number // where it went down (frame uv)
  y0: number
  lu: number // where it was last
  lv: number
  q0: Quat // the hold when it went down (the mouse : one undo step from it)
  q: Quat
  shift?: boolean
  alt?: boolean
}
const grabs = new Map<number, Grab>()
const holding = (pid: number): boolean => active.has(pid) || grabs.has(pid)

export function setPointerHost(f: () => Compositor | null): void {
  getComp = f
}

// ── What the overlay shows (the hint, the hand cursors) ──────────────────

export interface HandCursor { pid: number; u: number; v: number; down: boolean }
export interface PointerView { hint: string | null; where: string | null; cursors: HandCursor[] }
let view: PointerView = { hint: null, where: null, cursors: [] }
const listeners = new Set<() => void>()
function setView(p: Partial<PointerView>): void {
  view = { ...view, ...p }
  for (const l of listeners) l()
}
export const pointerView = {
  subscribe(l: () => void): () => void {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  get: (): PointerView => view
}

/** The status line of the source a hint is about (drops, points), polled by the overlay. */
let hintEngine: Taker | null = null
export function hintStatus(): string {
  return hintEngine?.status?.() ?? ''
}

// ── Which source takes the pointer ──────────────────────────────────────

/** What takes the pointer at a target now (an effect unit or a slot's engine). */
function takerOf(comp: Compositor, t: Target): Taker | null {
  if (isFx(t)) return fxTaker(comp, t.fx, t.instId)
  return comp.pointerEngine(t)
}

// ── ISF effects that take the pointer (Break, Droste, Painted Frames) ───────────────────
// Their registry entry names two inputs the click sets (the frame's u, v) and,
// for Break, an event it fires : written through the store like a slider (a
// mouse click is an edit you can undo, a pinch is live : writeLive, which never
// closes an edit in progress, so a fader dragged during a pinch stays one undo
// step). One taker per unit, kept while it plays the same shader, so a
// gesture's target keeps its identity.
const scopeWord = (s: FxScope): string => (s.kind === 'master' || s.kind === 'background' ? s.kind : `${s.kind}:${s.layer}`)
const isfTakers = new Map<string, { sid: string; taker: Taker }>()
const firePulses = new Map<string, number>()
function isfTaker(fx: FxScope, instId: string): Taker | null {
  const u = rackUnits(fx).find((x) => x.id === instId)
  const sid = u?.shaderId
  const spec = sid ? SHADER_BY_ID[sid]?.pointer : undefined
  if (!sid || !spec) return null
  const key = `${scopeWord(fx)}:${instId}`
  const had = isfTakers.get(key)
  if (had && had.sid === sid) return had.taker
  const set = (u01: number, v01: number, live: boolean): void => {
    if (live) writeLive((c) => withFxInputs(c, fx, instId, { [spec.x]: u01, [spec.y]: v01 }))
    else {
      const st = useStore.getState()
      st.setFxInput(fx, instId, spec.x, u01)
      st.setFxInput(fx, instId, spec.y, v01)
    }
  }
  const fire = (name: string): void => {
    // a pulse, as its ▸ button (on, then off 140 ms later) : silent
    const k = `${key}:${name}`
    const t = firePulses.get(k)
    if (t != null) window.clearTimeout(t)
    runSilently(() => useStore.getState().setFxInput(fx, instId, name, 1))
    firePulses.set(k, window.setTimeout(() => {
      firePulses.delete(k)
      runSilently(() => useStore.getState().setFxInput(fx, instId, name, 0))
    }, 140))
  }
  const taker: Taker = {
    pointer: (ev) => {
      if (ev.phase === 'up' || ev.phase === 'cancel') return
      if (ev.phase === 'move' && !spec.drag) return
      const live = ev.pid !== MOUSE_PID
      const u01 = Math.max(0, Math.min(1, ev.u))
      const v01 = Math.max(0, Math.min(1, ev.v))
      set(u01, v01, live)
      if (ev.phase === 'down' && spec.fire) fire(spec.fire)
    },
    pointerHint: () => spec.hint
  }
  if (isfTakers.size > 64) isfTakers.clear() // (units come and go : never a long list)
  isfTakers.set(key, { sid, taker })
  return taker
}
/** An effect unit's taker : a native node's own, or an ISF effect's by its entry. */
function fxTaker(comp: Compositor, fx: FxScope, instId: string): Taker | null {
  return comp.pointerFx(fx, instId) ?? isfTaker(fx, instId)
}

function rackUnits(fx: FxScope): FxInstance[] {
  const c = useStore.getState().composition
  if (fx.kind === 'master') return c.master
  if (fx.kind === 'background') return c.background?.fx ?? []
  const l = c.layers[fx.layer]
  return l ? layerRackOf(l, fx.kind) : []
}

/** The first enabled unit of a rack that takes the pointer (the last one : it is on top). */
function fxIn(comp: Compositor, fx: FxScope): { t: Target; eng: Taker; shaderId: string } | null {
  const units = rackUnits(fx)
  for (let i = units.length - 1; i >= 0; i--) {
    const u = units[i]
    if (!u.enabled || !u.shaderId) continue
    const eng = fxTaker(comp, fx, u.id)
    if (eng) return { t: { fx, instId: u.id }, eng, shaderId: u.shaderId }
  }
  return null
}

function engineAt(comp: Compositor, t: SrcTarget): { eng: Taker; shaderId: string } | null {
  const c = useStore.getState().composition
  const src = t === 'bg' ? c.background?.source : t.slot === 'A' ? c.layers[t.layer]?.sourceA : c.layers[t.layer]?.sourceB
  if (!src || src.kind !== 'generator' || !src.shaderId) return null
  const eng = comp.pointerEngine(t) ?? isfSourceTaker(t, src.shaderId)
  return eng && eng.pointer ? { eng, shaderId: src.shaderId } : null
}

// ── ISF sources that take the pointer (Thick Paint, Fingernail …) ────────
// The same registry entry as an effect's (two inputs the click sets, an event it
// may fire), written to the slot : a mouse click is an undoable edit, a pinch is
// live. One taker per slot, kept while it plays the same shader.
const srcWord = (t: SrcTarget): string => (t === 'bg' ? 'bg' : `${t.layer}${t.slot}`)
const isfSrcTakers = new Map<string, { sid: string; taker: Taker }>()
function isfSourceTaker(t: SrcTarget, sid: string): Taker | null {
  const spec = SHADER_BY_ID[sid]?.pointer
  if (!spec) return null
  const key = srcWord(t)
  const had = isfSrcTakers.get(key)
  if (had && had.sid === sid) return had.taker
  const fire = (name: string): void => {
    const k = `src:${key}:${name}`
    const was = firePulses.get(k)
    if (was != null) window.clearTimeout(was)
    runSilently(() => setSlotInput(t, name, 1))
    firePulses.set(k, window.setTimeout(() => {
      firePulses.delete(k)
      runSilently(() => setSlotInput(t, name, 0))
    }, 140))
  }
  const taker: Taker = {
    pointer: (ev) => {
      if (ev.phase === 'up' || ev.phase === 'cancel') return
      if (ev.phase === 'move' && !spec.drag) return
      const u01 = Math.max(0, Math.min(1, ev.u))
      const v01 = Math.max(0, Math.min(1, ev.v))
      if (ev.pid !== MOUSE_PID) writeLive((c) => withSlotInputs(c, t, { [spec.x]: u01, [spec.y]: v01 }))
      else { setSlotInput(t, spec.x, u01); setSlotInput(t, spec.y, v01) }
      if (ev.phase === 'down' && spec.fire) fire(spec.fire)
    },
    pointerHint: () => spec.hint
  }
  if (isfSrcTakers.size > 32) isfSrcTakers.clear()
  isfSrcTakers.set(key, { sid, taker })
  return taker
}

function findTarget(): { t: Target; eng: Taker; shaderId: string } | null {
  const comp = getComp()
  if (!comp) return null
  const st = useStore.getState()
  const sel = st.selection
  // the selected effect or source first
  if (sel?.type === 'fx') {
    const eng = fxTaker(comp, sel.scope, sel.instId)
    const u = rackUnits(sel.scope).find((x) => x.id === sel.instId)
    if (eng && u?.shaderId && u.enabled) return { t: { fx: sel.scope, instId: sel.instId }, eng, shaderId: u.shaderId }
  } else if (sel?.type === 'source') {
    const t = { layer: sel.layer, slot: sel.slot }
    const e = engineAt(comp, t)
    if (e) return { t, ...e }
  } else if (sel?.type === 'background') {
    const e = engineAt(comp, 'bg')
    if (e) return { t: 'bg', ...e }
  }
  // then the Master FX : it is over everything
  const m = fxIn(comp, { kind: 'master' })
  if (m) return m
  // then the topmost visible layer : its effects (they sit over its sources), then
  // the source that shows most
  const layers = st.composition.layers
  const anySolo = layers.some((l) => l.solo)
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i]
    if ((anySolo ? !l.solo : l.mute) || !(l.opacity > 0)) continue
    for (const kind of ['layer', 'loop', 'sourceA', 'sourceB'] as const) {
      if (kind === 'loop' && !l.feedback) continue
      const f = fxIn(comp, { kind, layer: i })
      if (f) return f
    }
    const mix = l.sourceB ? l.sourceMix : 0
    const order: Array<'A' | 'B'> = mix > 0.5 ? ['B', 'A'] : ['A', 'B']
    for (const slot of order) {
      if (slot === 'A' && mix >= 1 && l.sourceB) continue
      if (slot === 'B' && (!l.sourceB || mix <= 0)) continue
      const t = { layer: i, slot }
      const e = engineAt(comp, t)
      if (e) return { t, ...e }
    }
  }
  const bg = st.composition.background
  if (bg && bg.opacity > 0) {
    const f = fxIn(comp, { kind: 'background' })
    if (f) return f
    const e = engineAt(comp, 'bg')
    if (e) return { t: 'bg', ...e }
  }
  return null
}

// ── The 3D objects the hand can hold (the Model, Grid Mesh) ─────────────

type Held = { t: SrcTarget; eng: NativeGenerator; shaderId: string }
const HELD_HINT = 'drag : turn it any way · wheel : nearer or farther'

function slotOf(c: CompositionState, t: SrcTarget) {
  return t === 'bg' ? c.background?.source : t.slot === 'A' ? c.layers[t.layer]?.sourceA : c.layers[t.layer]?.sourceB ?? undefined
}

/** The slot's engine when it is a holdable object. */
function heldEngine(comp: Compositor, t: SrcTarget): Held | null {
  const src = slotOf(useStore.getState().composition, t)
  if (!src || src.kind !== 'generator' || !src.shaderId) return null
  const eng = comp.pointerEngine(t)
  return eng && typeof eng.hitTest === 'function' ? { t, eng, shaderId: src.shaderId } : null
}

/** Every holdable object that shows now, top first (the slots in the order the
 *  pointer looks through them : top layer down, the source that shows most first,
 *  the Background last). */
function shownObjects(comp: Compositor): Held[] {
  const st = useStore.getState()
  const out: Held[] = []
  const layers = st.composition.layers
  const anySolo = layers.some((l) => l.solo)
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i]
    if ((anySolo ? !l.solo : l.mute) || !(l.opacity > 0)) continue
    const mix = l.sourceB ? l.sourceMix : 0
    const order: Array<'A' | 'B'> = mix > 0.5 ? ['B', 'A'] : ['A', 'B']
    for (const slot of order) {
      if (slot === 'A' && mix >= 1 && l.sourceB) continue
      if (slot === 'B' && (!l.sourceB || mix <= 0)) continue
      const h = heldEngine(comp, { layer: i, slot })
      if (h) out.push(h)
    }
  }
  const bg = st.composition.background
  if (bg && bg.opacity > 0) {
    const h = heldEngine(comp, 'bg')
    if (h) out.push(h)
  }
  return out
}

const sameSlot = (a: SrcTarget, b: SrcTarget): boolean =>
  a === 'bg' || b === 'bg' ? a === b : a.layer === b.layer && a.slot === b.slot

/** The object under the frame point : the selected one when it is under it, else
 *  the top one. Null over empty picture. */
function objectAt(u: number, v: number): Held | null {
  const comp = getComp()
  if (!comp) return null
  const shown = shownObjects(comp)
  if (!shown.length) return null
  const sel = useStore.getState().selection
  const st: SrcTarget | null = sel?.type === 'source' ? { layer: sel.layer, slot: sel.slot } : sel?.type === 'background' ? 'bg' : null
  if (st) {
    const h = shown.find((x) => sameSlot(x.t, st))
    if (h && h.eng.hitTest!(u, v)) return h
  }
  for (const h of shown) if (h.eng.hitTest!(u, v)) return h
  return null
}

/** One slot's inputs changed, in a composition (the hold written live). */
function withSlotInputs(c: CompositionState, t: SrcTarget, inputs: Record<string, number | number[]>): CompositionState {
  if (t === 'bg') {
    const bg = c.background
    return bg ? { ...c, background: { ...bg, source: { ...bg.source, inputs: { ...bg.source.inputs, ...inputs } } } } : c
  }
  const layers = c.layers.map((l, i) => {
    if (i !== t.layer) return l
    if (t.slot === 'A') return { ...l, sourceA: { ...l.sourceA, inputs: { ...l.sourceA.inputs, ...inputs } } }
    return l.sourceB ? { ...l, sourceB: { ...l.sourceB, inputs: { ...l.sourceB.inputs, ...inputs } } } : l
  })
  return { ...c, layers }
}

/** An edit of one input : the store's own action (an undo step, as a slider). */
function setSlotInput(t: SrcTarget, name: string, value: number | number[]): void {
  const st = useStore.getState()
  if (t === 'bg') st.setBackgroundInput(name, value)
  else st.setSourceInput(t.layer, t.slot, name, value)
}

/** The frame's width over its height as the objects are drawn (square under the
 *  dome's fill, which keeps their view square). */
const viewAspect = (): number => (domeFill() > 0 ? 1 : frameAspect())

function grabDown(pid: number, h: Held, u: number, v: number, mods: { shift?: boolean; alt?: boolean }, live: boolean): void {
  // a mouse drag is its own undo step : whatever was settling closes first
  if (!live) commitNow()
  const q = quatIn(slotOf(useStore.getState().composition, h.t)?.inputs.orient)
  grabs.set(pid, { ...h, live, moved: false, x0: u, y0: v, lu: u, lv: v, q0: q, q, shift: mods.shift, alt: mods.alt })
}

function grabMove(pid: number, u: number, v: number, dead: number, aspect: number): void {
  const g = grabs.get(pid)
  if (!g) return
  if (!g.moved) {
    if (Math.hypot((u - g.x0) * aspect, v - g.y0) < dead) return
    g.moved = true
  }
  // the slot changed under the hand (another source, a scene) : it lets go there
  const comp = getComp()
  if (!comp || comp.pointerEngine(g.t) !== g.eng) { grabs.delete(pid); return }
  const q = dragTurn(g.q, (u - g.lu) * viewAspect(), v - g.lv)
  g.lu = u
  g.lv = v
  if (q === g.q) return
  g.q = q
  // live while it moves (never a step per move, never split by a pause); the
  // mouse's whole turn becomes one step when it lets go
  writeLive((c) => withSlotInputs(c, g.t, { orient: q }))
}

function grabUp(pid: number, phase: 'up' | 'cancel'): void {
  const g = grabs.get(pid)
  if (!g) return
  grabs.delete(pid)
  if (g.moved) {
    if (g.live) return
    // one undo step, from the hold it had to the hold it has
    writeLive((c) => withSlotInputs(c, g.t, { orient: g.q0 }))
    setSlotInput(g.t, 'orient', g.q)
    commitNow()
    return
  }
  // a click that never moved : to whatever takes the click there without the
  // object, as if the object were not holdable
  if (phase !== 'up') return
  const f = findTarget()
  if (!f) return
  f.eng.pointer!({ phase: 'down', pid, u: g.x0, v: g.y0, shift: g.shift, alt: g.alt, commit: !g.live && !isFx(f.t) ? commitFor(f.t, f.shaderId) : undefined })
  const comp = getComp()
  if (comp && takerOf(comp, f.t) === f.eng) f.eng.pointer!({ phase: 'up', pid, u: g.x0, v: g.y0 })
}

// The wheel : a burst of notches is one undo step (a pause past the undo's quiet
// window, or another object, starts the next).
const ZOOM_PER_100PX = Math.log(1.12) // one notch (100 px) : 12 % nearer or farther
let wheelAt = 0
let wheelKey = ''

function zoomObject(h: Held, e: WheelEvent): void {
  const d = inputsForShader(h.shaderId).find((x) => x.name === 'distance')
  if (!d) return
  const lo = typeof d.min === 'number' ? d.min : 0.1
  const hi = typeof d.max === 'number' ? d.max : 100
  const inp = slotOf(useStore.getState().composition, h.t)?.inputs
  const dist = inp?.distance
  const cur = typeof dist === 'number' && Number.isFinite(dist) ? dist : typeof d.def === 'number' ? d.def : lo
  // pixels (a mouse, a trackpad's small steps), lines or pages
  const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1)
  if (!dy) return
  // the base (what the slider holds) : a modulator on it keeps swinging round it
  const next = Math.max(lo, Math.min(hi, cur * Math.exp((dy / 100) * ZOOM_PER_100PX)))
  if (next === cur) return
  const key = h.t === 'bg' ? 'bg' : `${h.t.layer}:${h.t.slot}`
  const now = performance.now()
  if (now - wheelAt > 300 || key !== wheelKey) commitNow()
  wheelAt = now
  wheelKey = key
  setSlotInput(h.t, 'distance', Math.round(next * 1000) / 1000)
}

const fxWhere = (s: FxScope): string =>
  s.kind === 'master' ? 'Master FX' : s.kind === 'background' ? 'Background FX' : `L${s.layer + 1} ${s.kind === 'layer' ? 'FX' : s.kind === 'loop' ? 'loop' : s.kind === 'sourceA' ? 'A fx' : 'B fx'}`
const where = (t: Target, shaderId: string): string =>
  `${isFx(t) ? fxWhere(t.fx) : t === 'bg' ? 'Background' : `L${t.layer + 1} ${t.slot}`} · ${SHADER_BY_ID[shaderId]?.name ?? shaderId}`

// ── Pointers ────────────────────────────────────────────────────────────

function commitFor(t: SrcTarget, shaderId: string): (e: HandGestureLog) => void {
  return (entry) => {
    // its own undo step : whatever was settling closes first
    commitNow()
    const r = useStore.getState().appendHandOp(t, shaderId, entry)
    commitNow()
    if (r.trimmed && !trimWarned) {
      trimWarned = true
      showToast('The hand-made log is full : the oldest gestures leave the saved picture (their paint dissolves as the points budget needs)', 'warn', 5200)
    }
  }
}

/** A pointer goes down at the frame's (u, v) (v up). `log` : the mouse. */
function down(pid: number, u: number, v: number, mods: { shift?: boolean; alt?: boolean }, log: boolean): boolean {
  release(pid, 'cancel')
  // a 3D object under it : the hand takes it
  const h = objectAt(u, v)
  if (h) { grabDown(pid, h, u, v, mods, !log); return true }
  const f = findTarget()
  if (!f) return false
  active.set(pid, { ...f, moved: false, x0: u, y0: v })
  f.eng.pointer!({ phase: 'down', pid, u, v, shift: mods.shift, alt: mods.alt, commit: log && !isFx(f.t) ? commitFor(f.t, f.shaderId) : undefined })
  return true
}

function move(pid: number, u: number, v: number, dead: number, aspect: number): void {
  if (grabs.has(pid)) { grabMove(pid, u, v, dead, aspect); return }
  const a = active.get(pid)
  if (!a) return
  if (!a.moved) {
    if (Math.hypot((u - a.x0) * aspect, v - a.y0) < dead) return
    a.moved = true
  }
  // the slot changed under the gesture (another source, a scene) : it ends there
  const comp = getComp()
  if (!comp || takerOf(comp, a.t) !== a.eng) { active.delete(pid); return }
  a.eng.pointer!({ phase: 'move', pid, u, v })
}

function release(pid: number, phase: 'up' | 'cancel'): void {
  if (grabs.has(pid)) { grabUp(pid, phase); return }
  const a = active.get(pid)
  if (!a) return
  active.delete(pid)
  const comp = getComp()
  if (comp && takerOf(comp, a.t) === a.eng) a.eng.pointer!({ phase, pid, u: a.x0, v: a.y0 })
}

const frameAspect = (): number => getComp()?.displayState().aspect ?? 16 / 9

// ── The preview canvas ──────────────────────────────────────────────────

/** The client point → the frame's uv, through the canvas box (object-fit
 *  contain) and how the canvas shows the frame. */
function toFrame(canvas: HTMLCanvasElement, cx: number, cy: number): [number, number] | null {
  const comp = getComp()
  if (!comp) return null
  const r = canvas.getBoundingClientRect()
  const cw = canvas.width, ch = canvas.height
  if (!r.width || !r.height || !cw || !ch) return null
  const s = Math.min(r.width / cw, r.height / ch)
  const dw = cw * s, dh = ch * s
  const nx = (cx - (r.left + (r.width - dw) / 2)) / dw
  const ny = (cy - (r.top + (r.height - dh) / 2)) / dh
  if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return null
  return displayToFrame(nx, ny, comp.displayState())
}

/** The frame's uv → CSS pixels inside the canvas's box (for a hand cursor). */
export function frameToCanvasPx(canvas: HTMLCanvasElement, u: number, v: number): [number, number] | null {
  const comp = getComp()
  if (!comp) return null
  const p = frameToDisplay(u, v, comp.displayState())
  if (!p) return null
  const cw = canvas.width, ch = canvas.height
  const bw = canvas.clientWidth, bh = canvas.clientHeight
  if (!bw || !bh || !cw || !ch) return null
  const s = Math.min(bw / cw, bh / ch)
  const dw = cw * s, dh = ch * s
  return [(bw - dw) / 2 + p[0] * dw, (bh - dh) / 2 + p[1] * dh]
}

/** Wires the preview canvas. Returns the detach. */
export function attachPreviewPointer(canvas: HTMLCanvasElement): () => void {
  let downAt: [number, number] | null = null
  const hover = (e: PointerEvent): void => {
    if (holding(MOUSE_PID)) return
    const p = toFrame(canvas, e.clientX, e.clientY)
    const o = p ? objectAt(p[0], p[1]) : null
    const f = o ?? (p ? findTarget() : null)
    canvas.style.cursor = o ? 'grab' : f ? 'crosshair' : ''
    hintEngine = f?.eng ?? null
    const hint = o ? HELD_HINT : f ? f.eng.pointerHint?.() ?? 'click : play on the picture' : null
    const w = f ? where(f.t, f.shaderId) : null
    if (hint !== view.hint || w !== view.where) setView({ hint, where: w })
  }
  const onDown = (e: PointerEvent): void => {
    if (e.button !== 0) return
    const p = toFrame(canvas, e.clientX, e.clientY)
    if (!p) return
    if (!down(MOUSE_PID, p[0], p[1], { shift: e.shiftKey, alt: e.altKey }, true)) return
    e.preventDefault()
    if (grabs.has(MOUSE_PID)) canvas.style.cursor = 'grabbing'
    downAt = [e.clientX, e.clientY]
    try { canvas.setPointerCapture(e.pointerId) } catch { /* gone */ }
  }
  const onMove = (e: PointerEvent): void => {
    if (!holding(MOUSE_PID)) { hover(e); return }
    if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < MOUSE_DEAD) return
    downAt = null
    const g = grabs.get(MOUSE_PID)
    if (g) {
      // the hand turns it from where the mouse is now (the coalesced points in
      // between add nothing to a turn that follows the path)
      g.moved = true
      const p = toFrame(canvas, e.clientX, e.clientY)
      if (p) grabMove(MOUSE_PID, p[0], p[1], 0, 1)
      return
    }
    const a = active.get(MOUSE_PID)
    if (a) a.moved = true
    // every point the mouse passed through since the last event, for smooth strokes
    const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : []
    for (const c of evs.length ? evs : [e]) {
      const p = toFrame(canvas, c.clientX, c.clientY)
      if (p) move(MOUSE_PID, p[0], p[1], 0, 1)
    }
  }
  const onUp = (e: PointerEvent): void => {
    if (!holding(MOUSE_PID)) return
    // a turn ends where the mouse lets go (the browser may fold the last moves
    // into the release)
    const g = grabs.get(MOUSE_PID)
    if (g?.moved) {
      const p = toFrame(canvas, e.clientX, e.clientY)
      if (p) grabMove(MOUSE_PID, p[0], p[1], 0, 1)
    }
    release(MOUSE_PID, 'up')
    downAt = null
    try { canvas.releasePointerCapture(e.pointerId) } catch { /* gone */ }
    hover(e)
  }
  const onLost = (): void => {
    if (holding(MOUSE_PID)) release(MOUSE_PID, 'up')
    downAt = null
  }
  const onLeave = (): void => {
    if (holding(MOUSE_PID)) return
    canvas.style.cursor = ''
    hintEngine = null
    if (view.hint || view.where) setView({ hint: null, where: null })
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onLost)
  canvas.addEventListener('lostpointercapture', onLost)
  // The wheel over an object : nearer or farther. With an object anywhere on the
  // picture the wheel never scrolls the page from the preview (over empty picture
  // it does nothing); with none it scrolls as it always did. Ctrl + wheel stays
  // the UI's zoom (App.tsx).
  const onWheel = (e: WheelEvent): void => {
    if (e.ctrlKey || e.metaKey) return
    const comp = getComp()
    if (!comp || !shownObjects(comp).length) return
    e.preventDefault()
    if (holding(MOUSE_PID)) return
    const p = toFrame(canvas, e.clientX, e.clientY)
    const o = p ? objectAt(p[0], p[1]) : null
    if (o) zoomObject(o, e)
  }
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('wheel', onWheel, { passive: false })
  return () => {
    onLost()
    canvas.removeEventListener('pointerdown', onDown)
    canvas.removeEventListener('pointermove', onMove)
    canvas.removeEventListener('pointerup', onUp)
    canvas.removeEventListener('pointercancel', onLost)
    canvas.removeEventListener('lostpointercapture', onLost)
    canvas.removeEventListener('pointerleave', onLeave)
    canvas.removeEventListener('wheel', onWheel)
    canvas.style.cursor = ''
  }
}

// ── Body pinches (bodyTracker.ts) ───────────────────────────────────────

/** A hand's pinch as a pointer : `down` when the pinch closes, `move` while it
 *  stays closed, `up` when it opens (or the hand leaves). (u, v) : the frame's
 *  uv (v up). Live : never logged. */
export function bodyPointer(pid: number, phase: 'down' | 'move' | 'up', u: number, v: number): void {
  if (phase === 'down') down(pid, u, v, {}, false)
  else if (phase === 'move') move(pid, u, v, BODY_DEAD, frameAspect())
  else release(pid, 'up')
}

/** Where each hand points now (lit while pinched), for the preview's cursors. */
export function setHandCursors(c: HandCursor[]): void {
  const prev = view.cursors
  if (!c.length && !prev.length) return
  if (c.length === prev.length && c.every((x, i) => x.pid === prev[i].pid && x.down === prev[i].down && Math.abs(x.u - prev[i].u) < 1e-4 && Math.abs(x.v - prev[i].v) < 1e-4)) return
  setView({ cursors: c })
}

// ── Remote events (OSC, actions) ────────────────────────────────────────

/** A drop / sprinkle / clear sent to a slot's engine directly (live, not logged). */
export function sourceEvent(t: SrcTarget, name: string, args: number[]): boolean {
  const comp = getComp()
  const eng = comp?.pointerEngine(t)
  if (!eng?.event) return false
  eng.event(name, args)
  return true
}
