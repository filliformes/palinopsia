// The Morph time on the buttons : a press that moves the show over the Morph
// time (a dice or a Vary timed to Morph, the Transport's Randomize and Vary, a
// scene recall, New, Generate) draws its time on the button that fired it, as
// Black does (BlackButton.tsx) : a line round the edge of a wide button, a hand
// turning once clockwise from the center of a small one (a dice). MorphSweep.tsx
// draws it; this is the record of what is running, with no imports (the store
// and diceTimed write it, the buttons read it).
//
// Lanes : the presses that move the PICTURE share one lane, so a newer one ends
// the line of the one it took over from (its morph is gone too). A press that
// moves only the sound, the Macro knobs or a pattern keeps its own.

export interface Sweep {
  /** performance.now() of the press */
  at: number
  /** how long the line takes, in ms */
  ms: number
  lane: string
}

let sweeps = new Map<string, Sweep>()
let version = 0
const listeners = new Set<() => void>()

function changed(): void {
  version++
  for (const l of listeners) l()
}

/** A press of `key` moves the show over `ms` (nothing below 20 ms : it lands at
 *  once). `lane` 'picture' ends every other picture line. */
export function noteMorphSweep(key: string, ms: number, lane = key): void {
  if (!(ms > 20)) {
    // (a picture landing at once ends the picture's lines)
    if (lane === 'picture') cutMorphSweeps()
    if (sweeps.has(key)) {
      sweeps = new Map(sweeps)
      sweeps.delete(key)
      changed()
    }
    return
  }
  const next = new Map(sweeps)
  if (lane === 'picture') for (const [k, s] of next) if (s.lane === 'picture') next.delete(k)
  next.set(key, { at: performance.now(), ms, lane })
  sweeps = next
  changed()
}

/** The picture's morph was cut (a press landing at once) : its lines go. */
export function cutMorphSweeps(lane = 'picture'): void {
  let hit = false
  for (const s of sweeps.values()) if (s.lane === lane) hit = true
  if (!hit) return
  sweeps = new Map([...sweeps].filter(([, s]) => s.lane !== lane))
  changed()
}

/** Every line goes (a session loaded). */
export function clearMorphSweeps(): void {
  if (!sweeps.size) return
  sweeps = new Map()
  changed()
}

export function subscribeMorphSweeps(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export const morphSweepVersion = (): number => version

/** The last line started on `key` (null when none; MorphSweep.tsx lets it go
 *  once its time is over). */
export function morphSweep(key: string): Sweep | null {
  return sweeps.get(key) ?? null
}
