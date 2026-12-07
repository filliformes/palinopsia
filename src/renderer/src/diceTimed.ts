// Randomize timed to Morph : a per-dice switch (right-click any dice). While it
// is on, that dice does not jump : what it deals fades in over the Morph time.
//
// Every dice in the app fires through rollDice(key, roll) : the button, its
// learned MIDI pad, its OSC address. It runs the dice as it always ran (the store
// takes the new values at once : the page shows where it is going, one undo
// step), then, when timed, hands the change to the machinery that already moves
// a scene recall :
//   · the picture (the composition) : morph.ts, the dice's way (beginSceneMorph
//     with `dice`) : numbers ease over the whole Morph time; a layer whose
//     sources or effects changed crosses over to the new ones (through a free
//     slot when there is one beside it, else out and back in); a layer that
//     keeps them while a switch changes (a blend, a menu, a toggle) keeps
//     playing, a new blend crossfading through a free slot when it can, any
//     other switch landing at the middle;
//   · the sound (the Sonify patch) : audio/soniTween.ts;
//   · the Macro knobs : their own glide, over the Morph time;
//   · a dice that deals steps (a sequencer's pattern, the Resolume pins) : it
//     lands at the middle of the Morph time (a step has nothing to fade).
// Flash safety still sits last on the picture : a timed dice moves slower than
// an untimed one, never faster.
//
// The switch is this computer's, like the Macro row or the panel sizes
// (localStorage `opsia.diceTimed`) : no session carries it, so old sessions load
// as they were. Off by default, except the Transport's Randomize, which has
// always morphed over the Morph time (turned off, it lands at once).
//
// Vary timed to Morph : every Vary button is a dice of the same kind, with its
// own switch in the same map (its own key : `fire:vary` the Transport's Vary,
// `act:layer:<i>:vary` a layer's, `vary:assemble*` the Assemble edits'). Its
// button, MIDI pad, OSC address, Body rule and modulator all fire through
// rollDice, so they follow it. The Transport's Vary has always morphed over the
// Morph time : it starts timed (turned off, it lands at once); the others start
// off (they landed at once).

import { useSyncExternalStore } from 'react'
import { beginSceneMorph, cancelMorph } from './morph'
import { beginSonifyTween, holdSoniPush } from './audio/soniTween'
import type { MenuItem } from './components/ContextMenu'
import { useStore } from './store'
import { onSessionLoaded } from './sessionEvents'
import { clearMorphSweeps, cutMorphSweeps, noteMorphSweep } from './morphSweep'
// The buttons' keys (fireKeys.ts : no imports, the engine reads them too).
import { TRANSPORT_DICE, TRANSPORT_VARY } from './fireKeys'

const LS = 'opsia.diceTimed'
export { ASSEMBLE_EDIT_VARY, ASSEMBLE_VARY, layerVaryKey, TRANSPORT_DICE, TRANSPORT_VARY } from './fireKeys'
// The dice that fade unless turned off : the Transport's Randomize (its scopes,
// the R key, MIDI and OSC) and the Transport's Vary have always morphed.
const DEFAULT_ON = new Set<string>([TRANSPORT_DICE, TRANSPORT_VARY])

// key → on / off as set by hand (a key never set takes its default)
let set: Record<string, boolean> = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(LS) ?? '{}')
    const out: Record<string, boolean> = {}
    if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) if (typeof v === 'boolean') out[k] = v
    return out
  } catch {
    return {}
  }
})()
let version = 0
const listeners = new Set<() => void>()

export function isDiceTimed(key: string): boolean {
  return set[key] ?? DEFAULT_ON.has(key)
}

export function setDiceTimed(key: string, on: boolean): void {
  const next = { ...set }
  if (on === DEFAULT_ON.has(key)) delete next[key]
  else next[key] = on
  set = next
  try {
    localStorage.setItem(LS, JSON.stringify(set))
  } catch {
    /* (a full or blocked storage : the switch holds for this run) */
  }
  version++
  for (const l of listeners) l()
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** A component's view of one dice's switch (re-renders when it flips). */
export function useDiceTimed(key: string): boolean {
  useSyncExternalStore(subscribe, () => version)
  return isDiceTimed(key)
}

/** What a timed button is : a dice (Randomize) or a Vary. */
export type TimedWord = 'Randomize' | 'Vary'

/** The right-click menu's row for a dice (or a Vary). */
export function diceTimedItem(key: string, word: TimedWord = 'Randomize'): MenuItem {
  const on = isDiceTimed(key)
  const it = word === 'Vary' ? 'this Vary fades its variant in' : 'this dice fades what it deals in'
  const who = word === 'Vary' ? 'this Vary' : 'this dice'
  const then = word === 'Vary' ? 'it fades its variant in' : 'it fades what it deals in'
  return {
    label: `${on ? '✓ ' : ''}${word} timed to Morph`,
    title: on
      ? `On : ${it} over the Morph time (the transport’s MORPH). Click : it lands at once`
      : `Off : ${who} lands at once. Click : ${then} over the Morph time (the transport’s MORPH)`,
    onClick: () => setDiceTimed(key, !on)
  }
}

/** The tooltip line a timed dice (or Vary) adds. */
export function diceTimedNote(key: string, morphMs: number, word: TimedWord = 'Randomize'): string {
  if (!isDiceTimed(key)) return `Right-click : ${word} timed to Morph`
  const s = morphMs <= 20 ? 'Morph is 0 : it lands at once' : `fades in over the Morph time (${(morphMs / 1000).toFixed(morphMs < 10000 ? 1 : 0)} s)`
  return `Timed to Morph : ${s}. Right-click to change`
}

// The look of a timed dice : the success color (green in every theme, apart
// from each theme's accent), glyph, ring and a light fill (an emoji dice keeps
// its own colors : the ring and fill carry it).
export const DICE_TIMED_STYLE = {
  color: 'rgb(var(--c-success))',
  background: 'rgb(var(--c-success) / 0.16)',
  boxShadow: 'inset 0 0 0 1px rgb(var(--c-success) / 0.75)',
  borderColor: 'rgb(var(--c-success) / 0.75)'
} as const

export interface RollOpts {
  /** The dice morphs by itself over the Morph time (the Transport's
   *  Randomize) : timed, it is left to do so; untimed, the morph is cut. */
  morphs?: boolean
  /** It deals steps (a pattern, pins), nothing that eases : timed, it lands at
   *  the middle of the Morph time. */
  steps?: boolean
  /** It glides by itself with the Morph time it is handed (the Macro knobs) :
   *  no morph of the picture on top. */
  glides?: boolean
}

const pendingSteps = new Map<string, ReturnType<typeof setTimeout>>()
// A session loaded meanwhile : the steps dealt for the old one never land on it.
onSessionLoaded(() => {
  for (const t of pendingSteps.values()) clearTimeout(t)
  pendingSteps.clear()
  clearMorphSweeps() // (and the lines of what was moving on the old one)
})

/** Fire a dice. `roll` gets the Morph time when timed (a dice with a glide of its
 *  own, the Macro knobs, uses it), else null. */
export function rollDice(key: string, roll: (timedMs: number | null) => void, opts: RollOpts = {}): void {
  const st0 = useStore.getState()
  const ms = st0.morphMs
  const timed = isDiceTimed(key) && ms > 20
  if (!timed) {
    const before = st0.composition
    roll(null)
    if (opts.morphs && useStore.getState().composition !== before) {
      cancelMorph()
      cutMorphSweeps() // (the picture lands at once : no line runs on)
    }
    return
  }
  if (opts.steps) {
    // a second press before the first landed : the newer one wins
    const old = pendingSteps.get(key)
    if (old) clearTimeout(old)
    pendingSteps.set(key, setTimeout(() => {
      pendingSteps.delete(key)
      roll(ms)
    }, ms / 2))
    // its button draws the time until it lands (the middle of the Morph time)
    noteMorphSweep(key, ms / 2)
    return
  }
  const before = st0.composition
  const beforeSound = st0.sonify
  holdSoniPush(() => roll(ms))
  const st = useStore.getState()
  if (!opts.morphs && !opts.glides && st.composition !== before) beginSceneMorph(before, st.composition, ms, performance.now(), { dice: true })
  if (st.sonify !== beforeSound) beginSonifyTween(beforeSound, st.sonify, ms)
  // its button draws the Morph time (MorphSweep.tsx); a move of the picture
  // takes the picture's lane (a newer one ends the line it took over from)
  noteMorphSweep(key, ms, st.composition !== before && !opts.glides ? 'picture' : key)
}
