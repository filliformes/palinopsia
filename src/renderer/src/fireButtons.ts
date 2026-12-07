// A modulator pressing a dice or a Vary button (modulation target kind 'fire',
// and a layer's Vary target). The engine finds the crossings (modulation.ts
// flushFireEdges); this presses the button, the way its own click does, so the
// press follows the button's "timed to Morph" switch (diceTimed.ts).
//
// · Which button : the one on screen registers what its click does (DiceButton);
//   one that is not mounted (its panel closed) is pressed through its MIDI
//   Learn id (midi.ts fireTrigger) when it has one, else waits.
// · How often : at most every `every` ms (the binding's), else the Morph time
//   for a timed button, never under 500 ms by default. Never under 500 ms for a
//   dice or a press that lands at once (an untimed button, or a Morph of 0) :
//   two changes a second stay under Flash safety's 3 a second, so it never has
//   to hold the picture because of a modulated dice. A timed Vary (a nudge that
//   fades) may go down to 250 ms.
// · Undo : a modulated press makes no undo step (runSilently), like a modulated
//   layer Vary always did : an LFO firing all night must not bury the history.

import { isDiceTimed } from './diceTimed'
import { fireTrigger } from './midi'
import { useStore } from './store'
import { runSilently } from './undo'

export const FIRE_FLOOR_MS = 250
export const FIRE_CUT_FLOOR_MS = 500
export const FIRE_DEFAULT_MS = 500

const live = new Map<string, () => void>()
/** A mounted button says what its click does; the returned call forgets it
 *  (only if it is still the one registered : two copies of a button). */
export function registerFireButton(key: string, fn: () => void): () => void {
  live.set(key, fn)
  return () => {
    if (live.get(key) === fn) live.delete(key)
  }
}

const lastAt = new Map<string, number>()
// how many times a modulator pressed each button (its blink)
const pressed = new Map<string, number>()
const listeners = new Set<() => void>()
export function subscribeFires(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
export const fireCount = (key: string): number => pressed.get(key) ?? 0

/** The fastest this button may be pressed by a modulator now, in ms. */
export function fireGapMs(key: string, every?: number): number {
  const ms = useStore.getState().morphMs
  const timed = isDiceTimed(key) && ms > 20
  const want = typeof every === 'number' && Number.isFinite(every) ? every : Math.max(FIRE_DEFAULT_MS, timed ? ms : 0)
  return Math.max(want, timed && isVaryKey(key) ? FIRE_FLOOR_MS : FIRE_CUT_FLOOR_MS)
}

/** A Vary (a nudge) rather than a dice (a new deal). */
const isVaryKey = (key: string): boolean => key === 'fire:vary' || key.startsWith('vary:') || /^act:layer:\d+:vary$/.test(key)

const MIDI_IDS = /^(rand:|fire:|act:)/

/** Press one button for a modulator (App hands this to the engine). */
export function modulatedFire(key: string, every?: number, now = performance.now()): boolean {
  if (now - (lastAt.get(key) ?? -Infinity) < fireGapMs(key, every)) return false
  const fn = live.get(key) ?? (MIDI_IDS.test(key) ? () => fireTrigger(key) : null)
  if (!fn) return false
  lastAt.set(key, now)
  runSilently(fn)
  pressed.set(key, fireCount(key) + 1)
  for (const l of listeners) l()
  return true
}
