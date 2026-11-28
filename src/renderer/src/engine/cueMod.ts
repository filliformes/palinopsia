// The cue fader's value as the engine plays it (cue.ts) : the store's position
// (the fader, MIDI, OSC) mirrored here, and a modulator's or a Macro knob's
// value this frame over it (ModTarget { kind: 'cue' }). A leaf, so the
// modulation engine can write it without importing the store (as the World
// amount does, worldAmount.ts).

let base = 0
let modded: number | null = null

export const cueMixBase = (): number => base
export function setCueMixBase(v: number): void {
  base = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0))
}
/** A modulator drives it this frame (read, then cleared, by the next frame). */
export function setCueMixMod(v: number): void {
  modded = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0))
}
/** The position to play now (a modulator's this frame, else the store's) :
 *  clears the modulator's, which the modulation pass sets again if it still
 *  drives it. */
export function takeCueMix(): number {
  const v = modded ?? base
  modded = null
  return v
}

// The picture the cue's blend fed the engine last frame (null : none, the fader
// at its live end) : TAKE morphs on from it (store.takeCue).
let shown: import('@shared/types').CompositionState | null = null
export const cueShownComposition = (): import('@shared/types').CompositionState | null => shown
export function setCueShownComposition(c: import('@shared/types').CompositionState | null): void {
  shown = c
}
