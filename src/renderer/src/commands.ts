// Performance commands shared by the keyboard (App), the Transport buttons
// and the MIDI router : one canonical implementation each, so a hardware pad
// and the R key can never drift apart.

import { randomSonify } from './audio/autoSonify'
import { keepSonifyPins } from './persist'
import { randomizeMetaKnobs } from './metaSmooth'
import type { RandomizeScope } from './randomize'
import { useStore } from './store'
import { layerVaryKey, rollDice, TRANSPORT_DICE, TRANSPORT_VARY } from './diceTimed'

/** Fire the Randomize mode the Transport's chevron currently points at
 *  (persisted in localStorage) at the persisted intensity. */
export function fireSelectedRandomize(): void {
  // The R key and a MIDI pad land here rather than on the button : pulse it so
  // the Randomize button blinks however it was fired.
  useStore.getState().bumpRandPulse()
  const raw = localStorage.getItem('opsia.randScope') as RandomizeScope | null
  fireRandomizeScope(raw ?? 'all', useStore.getState().randIntensity)
}

/** The Transport's Randomize in one scope (its button, the R key, its MIDI pads,
 *  OSC) : one dice, timed to Morph unless turned off (diceTimed.ts). The scopes
 *  of the picture morph by themselves (the store's randomize); untimed, they
 *  land at once. The Macro knobs glide, the sound eases (audio/soniTween.ts). */
export function fireRandomizeScope(scope: RandomizeScope, intensity: number): void {
  const picture = scope !== 'meta' && scope !== 'sonify'
  rollDice(
    TRANSPORT_DICE,
    (ms) => {
      if (scope === 'meta') randomizeMetaKnobs(ms ?? undefined)
      else if (scope === 'sonify') {
        const st = useStore.getState()
        st.setSonify(keepSonifyPins(randomSonify(st.sonify), st.sonify, st.pins))
      } else useStore.getState().randomize(scope, intensity)
    },
    picture ? { morphs: true } : { glides: scope === 'meta' }
  )
}

/** Fire a Variation at the Transport's persisted spread (the Vary button, its
 *  MIDI pad, OSC, Ctrl+K, a Body rule). It has always morphed over the Morph
 *  time : timed to Morph (its default) it still does; turned off, it lands at
 *  once (diceTimed.ts). */
export function fireVariation(): void {
  rollDice(TRANSPORT_VARY, () => {
    const st = useStore.getState()
    st.applyVariation(st.varyAmt)
  }, { morphs: true })
}

/** Fire one layer's Vary (its button, OSC, a Body rule or MIDI pad, a modulator
 *  bound to it) : timed to Morph, the variant fades in over the Morph time. */
export function fireLayerVary(layer: number): void {
  rollDice(layerVaryKey(layer), () => useStore.getState().varyLayer(layer))
}

// Panic flush needs the live Compositor (which isn't in the store), so App
// registers a thunk here and the `0` key + the Transport button both fire it.
let panicFn: (() => void) | null = null
export function registerPanic(fn: (() => void) | null): void {
  panicFn = fn
}
/** Empty every self-feeding buffer (`Compositor.panic`) : the safety net. */
export function firePanic(): void {
  panicFn?.()
}

// Global freeze / hold : a latch the render loop ORs into its per-frame freeze
// (App reads isFrozen() each frame and calls comp.setFreeze). No Compositor ref
// needed here — the render loop already owns the freeze application. The button
// (and any indicator) subscribe so the UI reflects the latch state live.
let frozen = false
const freezeListeners = new Set<() => void>()
export function fireFreeze(): void {
  frozen = !frozen
  for (const l of freezeListeners) l()
}
export function isFrozen(): boolean {
  return frozen
}
/** Subscribe to freeze-latch changes (useSyncExternalStore-shaped). */
export function subscribeFrozen(cb: () => void): () => void {
  freezeListeners.add(cb)
  return () => freezeListeners.delete(cb)
}

// Recording toggle needs the canvas + a delivery format (App-side), so App
// registers the toggle thunk and the MIDI router / a pad fire it.
let recordToggleFn: (() => void) | null = null
export function registerRecordToggle(fn: (() => void) | null): void {
  recordToggleFn = fn
}
/** Start a take (default fast/no-reencode) or stop the running one. */
export function fireRecordToggle(): void {
  recordToggleFn?.()
}

// The Inspector's and Finishing tab's randomize dice act on the CURRENTLY-shown
// unit (selection-dependent), so those components register a thunk while mounted
// and a learned MIDI pad fires the same closure. Null when nothing is inspected.
let inspectorRandFn: (() => void) | null = null
export function registerInspectorRandomize(fn: (() => void) | null): void {
  inspectorRandFn = fn
}
export function fireInspectorRandomize(): void {
  const fn = inspectorRandFn
  if (fn) rollDice('rand:inspector', () => fn())
}

// New / Load session are App-side (a save-before-leave step, a file dialog, a
// dropdown selection), so those components register their thunks and a learned
// pad fires the same closure.
let newSessionFn: (() => void) | null = null
export function registerNewSession(fn: (() => void) | null): void {
  newSessionFn = fn
}
export function fireNewSession(): void {
  newSessionFn?.()
}
let loadSessionFn: (() => void) | null = null
export function registerLoadSession(fn: (() => void) | null): void {
  loadSessionFn = fn
}
export function fireLoadSession(): void {
  loadSessionFn?.()
}
let openSessionFn: (() => void) | null = null
export function registerOpenSession(fn: (() => void) | null): void {
  openSessionFn = fn
}
export function fireOpenSession(): void {
  openSessionFn?.()
}
// A session file by its path, the way Open ▾'s recent and favorite entries open
// it. `interactive` false (a learned pad's favorite) : never a dialog, a
// recovery copy of unsaved work instead.
let openSessionPathFn: ((path: string, interactive: boolean) => Promise<void>) | null = null
export function registerOpenSessionPath(fn: ((path: string, interactive: boolean) => Promise<void>) | null): void {
  openSessionPathFn = fn
}
export function fireOpenSessionPath(path: string, interactive = true): Promise<void> {
  return openSessionPathFn ? openSessionPathFn(path, interactive) : Promise.resolve()
}

// The big preview (V) folds the panels under it away : App registers how to
// bring them back, so a search pick (Ctrl/Cmd+K) can reach a control there.
let showPanelsFn: (() => void) | null = null
export function registerShowPanels(fn: (() => void) | null): void {
  showPanelsFn = fn
}
export function fireShowPanels(): void {
  showPanelsFn?.()
}
