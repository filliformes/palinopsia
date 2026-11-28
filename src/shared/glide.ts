// Slide and glide : a value that travels to its new setting instead of jumping
// there. SLIDE is the time a move takes to arrive (seconds, 0 = at once, as
// before); GLIDE is how it lands : 0 softly, slowing into the mark with no
// overshoot, 1 elastic, past the mark and back (a spring that settles). A second
// order follower : x'' = w² (target - x) - 2 z w x', w from the slide time (a
// soft landing is within 2 % of the mark after `slide` seconds), z from glide
// (1 critically damped .. 0.3). Sub-stepped so a long frame never flings it.
// Used by the output transform (engine) and the Transform effect (FxRack).

export interface Glider {
  x: number[]
  v: number[]
  /** has it been given a first value (it starts AT the target, never from 0) */
  set: boolean
}

export function makeGlider(n: number): Glider {
  return { x: new Array(n).fill(0), v: new Array(n).fill(0), set: false }
}

/** Step `g` toward `target` over `dt` seconds; returns g.x. `wrap[i]` > 0 :
 *  that component is an angle of that period, taken the short way round. */
export function glideStep(g: Glider, target: number[], slide: number, glide: number, dt: number, wrap?: number[]): number[] {
  const n = target.length
  if (!g.set || !(slide > 0.001) || !Number.isFinite(dt)) {
    for (let i = 0; i < n; i++) { g.x[i] = target[i]; g.v[i] = 0 }
    g.set = true
    return g.x
  }
  const h0 = Math.max(0, Math.min(0.1, dt))
  const w = 5.8 / slide
  const z = 1 - 0.7 * Math.max(0, Math.min(1, glide))
  const steps = Math.max(1, Math.min(16, Math.ceil((w * h0) / 0.25)))
  const h = h0 / steps
  for (let i = 0; i < n; i++) {
    let x = g.x[i]
    let v = g.v[i]
    let t = target[i]
    const p = wrap?.[i] ?? 0
    if (p > 0) {
      // the target brought to the turn nearest where it is now
      t = x + (((t - x) % p) + p * 1.5) % p - p * 0.5
    }
    for (let s = 0; s < steps; s++) {
      v += (w * w * (t - x) - 2 * z * w * v) * h
      x += v * h
    }
    if (p > 0 && Math.abs(x) > p) { x -= p * Math.round(x / p) }
    // settled : exactly the mark (no endless micro-drift)
    if (Math.abs(t - x) < 1e-6 && Math.abs(v) < 1e-5) { x = t; v = 0 }
    g.x[i] = x
    g.v[i] = v
  }
  return g.x
}

/** Is it still on its way? */
export function gliding(g: Glider, target: number[]): boolean {
  for (let i = 0; i < target.length; i++) if (Math.abs(g.x[i] - target[i]) > 1e-5 || Math.abs(g.v[i]) > 1e-4) return true
  return false
}
