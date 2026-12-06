// chainModel : the Folding Chain's physics (engine/FoldingChainSource.ts draws
// it), pure TS : stepped in a worker (workers/chainWorker.ts), on the main thread
// only when no worker can start. See FoldingChainSource.ts for the model.
//
// third-party: Fractal globule (Lieberman-Aiden et al. 2009; the FRACTAL GLOBULE fold)

import { hilbert3 } from './hilbert'

export const MAX_BEADS = 4096
// the half shell : a cell, then the 13 of its 26 neighbors that lie ahead of it
const HALF: number[] = [0, 0, 0]
for (let z = -1; z <= 1; z++)
  for (let y = -1; y <= 1; y++)
    for (let x = -1; x <= 1; x++) if (z > 0 || (z === 0 && (y > 0 || (y === 0 && x > 0)))) HALF.push(x, y, z)
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x))
let HILBERT: Float32Array | null = null

/** A small seeded random source (the same seed walks the same chain). */
export function mulberry(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Loop { l: number; r: number; life: number; acc: number }
/** The pointer's pull : a bead and where it is pulled to (relative to the middle). */
export interface Grab { bead: number; x: number; y: number; z: number }
/** What a step needs, from the source's inputs. */
export interface ChainParams {
  /** CONDENSE (how far it folds) and the fold's progress, 0 open .. 1 folded */
  c: number
  goal: number
  heat: number; mode: number; stiff: number; speed: number; pull: number; grab: Grab | null }

export class ChainModel {
  N = 0
  P = new Float32Array(MAX_BEADS * 3)
  private V = new Float32Array(MAX_BEADS * 3)
  private F = new Float32Array(MAX_BEADS * 3)
  private T = new Float32Array(MAX_BEADS * 3) // the fractal globule's places
  private O = new Float32Array(MAX_BEADS * 3) // the open coil it unfolds toward (its first walk)
  private heads = new Int32Array(1 << 15)
  private next = new Int32Array(MAX_BEADS)
  private barrier = new Uint8Array(MAX_BEADS)
  private loops: Loop[] = []
  private ax = [0, 0, 0] // the globule's axes, turned each new chain
  private ay = [0, 0, 0]
  private az = [0, 0, 0]
  private acc = 0
  private simT = 0

  /** Step the chain by `dt` seconds of its clock (60 steps a second x SPEED, at
   *  most 3 at once : a stall never fires a burst). */
  advance(dt: number, q: ChainParams): void {
    if (q.mode === 2) this.extrude(dt * q.speed, q.c, 1)
    else if (this.loops.length) this.loops = []
    this.acc += dt * q.speed * 60
    let steps = 0
    // (and at most ~8 ms of steps a frame : 4096 beads at SPEED 2 asked more than a
    // frame's worth, and the chain moved 20 times a second instead of 60)
    const t0 = performance.now()
    while (this.acc >= 1 && steps < 3 && (steps === 0 || performance.now() - t0 < 8)) {
      this.step(q.c, q.goal, q.heat, q.mode, q.stiff, q.pull, q.grab)
      this.acc -= 1
      steps++
      this.simT += 1 / 60
    }
    if (this.acc > 3 || (steps && this.acc >= 1 && performance.now() - t0 >= 8)) this.acc = 0
  }

  /** A new chain : a random walk, its globule places turned at random. */
  seed(n: number, seed: number): void {
    this.N = n
    const rnd = mulberry(seed)
    let dx = 1, dy = 0, dz = 0
    const P = this.P
    P[0] = P[1] = P[2] = 0
    for (let i = 1; i < n; i++) {
      // a short memory of its direction : a loose coil a few times the knot's size,
      // not a long open walk
      const zr = rnd() * 2 - 1, ph = rnd() * Math.PI * 2, rr = Math.sqrt(1 - zr * zr)
      dx = dx * 0.4 + rr * Math.cos(ph)
      dy = dy * 0.4 + rr * Math.sin(ph)
      dz = dz * 0.4 + zr
      const m = Math.hypot(dx, dy, dz) || 1
      dx /= m; dy /= m; dz /= m
      P[i * 3] = P[i * 3 - 3] + dx
      P[i * 3 + 1] = P[i * 3 - 2] + dy
      P[i * 3 + 2] = P[i * 3 - 1] + dz
    }
    this.V.fill(0)
    // the open coil : the walk itself, round its middle
    let mx = 0, my = 0, mz = 0
    for (let i = 0; i < n; i++) { mx += P[i * 3] / n; my += P[i * 3 + 1] / n; mz += P[i * 3 + 2] / n }
    for (let i = 0; i < n; i++) { this.O[i * 3] = P[i * 3] - mx; this.O[i * 3 + 1] = P[i * 3 + 1] - my; this.O[i * 3 + 2] = P[i * 3 + 2] - mz }
    // the globule's own axes : a random turn
    const a = rnd() * Math.PI * 2, b = Math.acos(rnd() * 2 - 1), c = rnd() * Math.PI * 2
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c)
    this.ax = [ca * cc - sa * cb * sc, sa * cc + ca * cb * sc, sb * sc]
    this.ay = [-ca * sc - sa * cb * cc, -sa * sc + ca * cb * cc, sb * cc]
    this.az = [sa * sb, -ca * sb, cb]
    this.places(rnd)
    // barriers for the loop extruders, and no loops yet
    this.barrier.fill(0)
    for (let i = 0; i < n; i++) if (rnd() < 1 / 60) this.barrier[i] = 1
    this.loops = []
    this.acc = 0
  }

  /** The fractal globule's places : bead i at its share of the Hilbert curve, the
   *  curve scaled so the beads sit about one unit apart and the ball is dense. */
  private places(rnd: () => number): void {
    if (!HILBERT) HILBERT = hilbert3(4)
    const H = HILBERT, M = 4096, n = this.N
    const s = Math.cbrt(n / M) * 1.05
    for (let i = 0; i < n; i++) {
      const q = (i * (M - 1)) / Math.max(1, n - 1)
      const k = Math.floor(q), f = q - k, k2 = Math.min(M - 1, k + 1)
      const x = (H[k * 3] + (H[k2 * 3] - H[k * 3]) * f - 7.5) * s
      const y = (H[k * 3 + 1] + (H[k2 * 3 + 1] - H[k * 3 + 1]) * f - 7.5) * s
      const z = (H[k * 3 + 2] + (H[k2 * 3 + 2] - H[k * 3 + 2]) * f - 7.5) * s
      // the cube's shells mapped onto spheres (a round ball, the chain's order kept),
      // and a little unevenness : a globule, not a crystal
      const r = Math.hypot(x, y, z), m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z))
      const sk = r > 1e-6 ? (m / r) * 1.15 : 1
      const j = 0.18
      const X = x * sk + (rnd() - 0.5) * j, Y = y * sk + (rnd() - 0.5) * j, Z = z * sk + (rnd() - 0.5) * j
      this.T[i * 3] = X * this.ax[0] + Y * this.ay[0] + Z * this.az[0]
      this.T[i * 3 + 1] = X * this.ax[1] + Y * this.ay[1] + Z * this.az[1]
      this.T[i * 3 + 2] = X * this.ax[2] + Y * this.ay[2] + Z * this.az[2]
    }
  }

  private cx = 0
  private cy = 0
  private cz = 0

  /** One physics step : `c` how condensed (0..1), `heat` the shaking. */
  /** Each bead's own fold, cb[i] (0..1 x CONDENSE) : the fold runs along the chain,
   *  its first beads folding first, so an unfold unspools from the far end, one
   *  territory after another, and a fold gathers them back in order. */
  private cb = new Float32Array(MAX_BEADS)

  private step(cAll: number, goal: number, heat: number, mode: number, stiff: number, pull01: number, grab: Grab | null): void {
    const n = this.N, P = this.P, V = this.V, F = this.F
    F.fill(0, 0, n * 3)
    // the middle
    let cx = 0, cy = 0, cz = 0
    for (let i = 0; i < n; i++) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2] }
    cx /= n; cy /= n; cz /= n
    this.cx = cx; this.cy = cy; this.cz = cz
    // the hashed grid (cells of 1.5)
    const CS = 1.5, HM = this.heads.length - 1
    const heads = this.heads, next = this.next
    heads.fill(-1)
    const cellOf = (x: number, y: number, z: number): number => {
      const a = Math.floor(x / CS), b = Math.floor(y / CS), d = Math.floor(z / CS)
      return (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(d, 83492791)) & HM
    }
    for (let i = 0; i < n; i++) {
      const k = cellOf(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])
      next[i] = heads[k]
      heads[k] = i
    }
    const cb = this.cb
    let c = 0
    for (let i = 0; i < n; i++) {
      const x = Math.max(0, Math.min(1, goal * 1.6 - (i / n) * 0.6))
      cb[i] = cAll * x * x * (3 - 2 * x)
      c += cb[i] / n
    }
    // contact attraction (crumple; a little in loops), swelling while unfolded
    const att = mode === 0 ? 0.0035 : mode === 2 ? 0.0012 : 0.0004
    const swell = 0.01
    const cut2 = CS * CS
    for (let i = 0; i < n; i++) {
      const i3 = i * 3, ix = P[i3], iy = P[i3 + 1], iz = P[i3 + 2]
      const a0 = Math.floor(ix / CS), b0 = Math.floor(iy / CS), d0 = Math.floor(iz / CS)
      let fx = 0, fy = 0, fz = 0
      // its own cell (each pair once : j above i) and the 13 cells ahead of it
      for (let o = 0; o < 42; o += 3) {
            const k = (Math.imul(a0 + HALF[o], 73856093) ^ Math.imul(b0 + HALF[o + 1], 19349663) ^ Math.imul(d0 + HALF[o + 2], 83492791)) & HM
            for (let j = heads[k]; j >= 0; j = next[j]) {
              if (o === 0 ? j <= i + 1 : j === i + 1 || j === i - 1 || j === i) continue
              const j3 = j * 3, dx = P[j3] - ix, dy = P[j3 + 1] - iy, dz = P[j3 + 2] - iz
              const d2 = dx * dx + dy * dy + dz * dz
              if (d2 > cut2 || d2 < 1e-8) continue
              const d = Math.sqrt(d2)
              const cij = (cb[i] + cb[j]) * 0.5
              const s = d < 1 ? -0.35 * (1 - d) / d : (att * cij - swell * (1 - cij)) / d
              fx += dx * s; fy += dy * s; fz += dz * s
              F[j3] -= dx * s; F[j3 + 1] -= dy * s; F[j3 + 2] -= dz * s
            }
      }
      F[i3] += fx; F[i3 + 1] += fy; F[i3 + 2] += fz
      // bending
      if (i > 0 && i < n - 1) {
        F[i3] += stiff * ((P[i3 - 3] + P[i3 + 3]) * 0.5 - ix)
        F[i3 + 1] += stiff * ((P[i3 - 2] + P[i3 + 4]) * 0.5 - iy)
        F[i3 + 2] += stiff * ((P[i3 - 1] + P[i3 + 5]) * 0.5 - iz)
      }
    }
    // unfolding : each open bead drawn back toward its place on the open coil, so an
    // unfold opens wide and visibly (diffusion alone barely loosens the knot)
    for (let i = 0; i < n; i++) {
      const k = 0.012 * (1 - cb[i] / Math.max(1e-3, cAll))
      if (k < 1e-5) continue
      const i3 = i * 3
      F[i3] += k * (this.O[i3] + cx - P[i3])
      F[i3 + 1] += k * (this.O[i3 + 1] + cy - P[i3 + 1])
      F[i3 + 2] += k * (this.O[i3 + 2] + cz - P[i3 + 2])
    }
    // the fractal globule's pull, toward each bead's place round the middle
    if (mode === 1 && c > 0.001) {
      for (let i = 0; i < n; i++) {
        const i3 = i * 3, k = 0.05 * cb[i]
        F[i3] += k * (this.T[i3] + cx - P[i3])
        F[i3 + 1] += k * (this.T[i3 + 1] + cy - P[i3 + 1])
        F[i3 + 2] += k * (this.T[i3 + 2] + cz - P[i3 + 2])
      }
    }
    // loops : each extruder holds its two ends together
    if (mode === 2) {
      for (const L of this.loops) {
        const k = 0.04 * (cb[L.l] + cb[L.r]) * 0.5
        const a = L.l * 3, b = L.r * 3
        const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2]
        const d = Math.hypot(dx, dy, dz) || 1
        const s = (k * (d - 1)) / d
        F[a] += dx * s; F[a + 1] += dy * s; F[a + 2] += dz * s
        F[b] -= dx * s; F[b + 1] -= dy * s; F[b + 2] -= dz * s
      }
    }
    // a soft wall : a ball when condensed, wide open unfolded
    const Rg = Math.cbrt(n) * 0.75, Ru = Math.sqrt(n) * 0.9
    // a slow current while it is open
    const t = this.simT
    // pulled by the pointer
    let gx = 0, gy = 0, gz = 0, gb = -1
    if (grab && grab.bead < n) { gb = grab.bead; gx = grab.x + cx; gy = grab.y + cy; gz = grab.z + cz }
    const pull = clamp01(pull01) * 0.05
    for (let i = 0; i < n; i++) {
      const i3 = i * 3
      const ex = P[i3] - cx, ey = P[i3 + 1] - cy, ez = P[i3 + 2] - cz
      const er = Math.hypot(ex, ey, ez) || 1e-6
      const ci = cb[i], Rw = Ru + (Rg - Ru) * ci, flow = 0.003 * (1 - ci)
      const wall = er > Rw ? (0.02 * (er - Rw)) / er : 0
      const cg = wall + 0.0006 * ci
      let vx = V[i3] * 0.6 + F[i3] - cg * ex + (Math.random() - 0.5) * heat
      let vy = V[i3 + 1] * 0.6 + F[i3 + 1] - cg * ey + (Math.random() - 0.5) * heat
      let vz = V[i3 + 2] * 0.6 + F[i3 + 2] - cg * ez + (Math.random() - 0.5) * heat
      if (flow > 0) {
        vx += flow * Math.sin(ey * 0.08 + t * 0.3)
        vy += flow * Math.sin(ez * 0.08 + t * 0.37)
        vz += flow * Math.sin(ex * 0.08 + t * 0.23)
      }
      if (gb >= 0) {
        const d = Math.abs(i - gb)
        if (d < 24) {
          const wgt = pull * (1 - d / 24)
          vx += (gx - P[i3]) * wgt; vy += (gy - P[i3 + 1]) * wgt; vz += (gz - P[i3 + 2]) * wgt
        }
      }
      const m = Math.hypot(vx, vy, vz)
      if (m > 0.25) { vx *= 0.25 / m; vy *= 0.25 / m; vz *= 0.25 / m }
      V[i3] = vx; V[i3 + 1] = vy; V[i3 + 2] = vz
      P[i3] += vx; P[i3 + 1] += vy; P[i3 + 2] += vz
    }
    // the bonds, one unit long
    for (let it = 0; it < 3; it++)
      for (let i = 0; i < n - 1; i++) {
        const a = i * 3, b = a + 3
        const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2]
        const l = Math.hypot(dx, dy, dz) || 1e-6
        const k = ((l - 1) / l) * 0.5
        P[a] += dx * k; P[a + 1] += dy * k; P[a + 2] += dz * k
        P[b] -= dx * k; P[b + 1] -= dy * k; P[b + 2] -= dz * k
      }
  }

  /** The loop extruders : land, reel in from both sides, stop at a barrier, leave. */
  extrude(dt: number, c: number, speed: number): void {
    const n = this.N
    const want = c > 0.05 ? Math.max(2, Math.round(n / 70)) : 0
    while (this.loops.length < want) {
      const s = 1 + Math.floor(Math.random() * (n - 2))
      this.loops.push({ l: s, r: s + 1, life: 8 + Math.random() * 16, acc: 0 })
    }
    const rate = 9 * speed // beads a second, each side
    this.loops = this.loops.filter((L, idx) => {
      if (idx >= want) return false
      L.life -= dt
      L.acc += rate * dt
      while (L.acc >= 1) {
        L.acc -= 1
        if (L.l > 0 && !this.barrier[L.l]) L.l--
        if (L.r < n - 1 && !this.barrier[L.r]) L.r++
      }
      return L.life > 0
    })
  }

}
