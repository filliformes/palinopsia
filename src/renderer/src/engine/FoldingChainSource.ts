// FoldingChainSource : the native Folding Chain generator (id 'gen-foldchain').
// One long luminous thread in 3D, a chain of beads that coils, tangles and
// condenses into a compact knot, then unfolds again (engine/lineStage.ts draws it,
// a smooth curve through the beads).
//
// The chain is a bead-spring polymer, stepped here on the processor (its cost does
// not grow with the picture : the same on the dome as flat) :
// - each bead is held one unit from its neighbors (bonds kept by projection), its
//   BEND stiffness pulls it toward the middle of its two neighbors;
// - no two beads overlap (excluded volume, found through a hashed grid), and HEAT
//   shakes every bead (the sound's level can raise it);
// - FOLD picks how it condenses :
//   CRUMPLE : beads that touch stick (a short-range attraction) and it collapses
//   into a tangled globule;
//   FRACTAL GLOBULE : every bead is drawn toward its place on a 3D Hilbert curve,
//   so the condensed chain is a dense ball where each stretch of the chain keeps
//   its own territory (the crumpled, knot-free state described for the genome);
//   LOOPS : loop extruders land on the chain and reel it in from both sides until
//   they meet a barrier, gathering it into rosettes of loops.
// - Unfolding releases all of it : the chain swells and drifts apart.
// The red ACTIVE stretches slide along it and flare with the sound.
//
// third-party: Fractal globule (Lieberman-Aiden et al. 2009)
// third-party: Hilbert curve by transpose (Skilling 2004) (the places : engine/hilbert.ts)

import { EngineGL, SlotClock, num, col, Edge } from './organicGL'
import type { NativeGenerator, SourcePointer } from './nativeGenerators'
import { LineStage, orbitCam, projectPx, paletteAt, hueTurn, PALETTES, type Cam, type StageLook } from './lineStage'
import { domeFill } from './domeSignal'
import { tempoBpm } from './tempoSignal'
import { audioBus } from './audioIn'
import { hilbert3 } from './hilbert'

const MAX_BEADS = 4096
// the half shell : a cell, then the 13 of its 26 neighbors that lie ahead of it
const HALF: number[] = [0, 0, 0]
for (let z = -1; z <= 1; z++)
  for (let y = -1; y <= 1; y++)
    for (let x = -1; x <= 1; x++) if (z > 0 || (z === 0 && (y > 0 || (y === 0 && x > 0)))) HALF.push(x, y, z)
const SYNC_BEATS = [0, 1, 2, 4, 8, 16]
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x))
const smooth = (x: number): number => { const t = clamp01(x); return t * t * (3 - 2 * t) }

let HILBERT: Float32Array | null = null

interface Window { p: number; v: number; k: number }
interface Loop { l: number; r: number; life: number; acc: number }

export class FoldingChainSource implements NativeGenerator {
  private g: EngineGL
  private stage: LineStage
  private clock = new SlotClock()
  private inputs: Record<string, number | number[]> = {}
  private N = 0
  private P = new Float32Array(MAX_BEADS * 3)
  private V = new Float32Array(MAX_BEADS * 3)
  private F = new Float32Array(MAX_BEADS * 3)
  private T = new Float32Array(MAX_BEADS * 3) // the fractal globule's places
  private act = new Float32Array(MAX_BEADS) // how active each bead is (red)
  private heads = new Int32Array(1 << 15)
  private next = new Int32Array(MAX_BEADS)
  private barrier = new Uint8Array(MAX_BEADS)
  private loops: Loop[] = []
  private wins: Window[] = []
  private goal = 0 // 0 unfolded .. 1 folded, eased
  private folded = true // where it is heading
  private cycleT = 0
  private beats = 0
  private prevT = 0
  private hit = 0
  private sweep = -1
  private level = 0
  private orbit = Math.random() * Math.PI * 2
  private spinT = 0
  private Rs = 0
  private acc = 0
  private simT = 0
  private edges = { fold: new Edge(), unfold: new Edge(), reseed: new Edge(), sweep: new Edge() }
  private cam: Cam | null = null
  private grab: { bead: number; u: number; v: number } | null = null
  private ax = [0, 0, 0] // the globule's axes, turned each new chain
  private ay = [0, 0, 0]
  private az = [0, 0, 0]

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    this.g = new EngineGL(gl, 'foldchain')
    this.stage = new LineStage(this.g, w, h, 16384)
    for (let k = 0; k < 12; k++) this.wins.push({ p: Math.random(), v: (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random()), k: 0.6 + Math.random() * 0.4 })
  }

  update(inputs: Record<string, number | number[]>): void {
    this.inputs = { ...inputs }
  }

  setInput(name: string, value: number | number[]): void {
    this.inputs[name] = value
  }

  feed(_audio: WebGLTexture | null, side: WebGLTexture | null): void {
    this.stage.feedSide(side)
  }

  event(name: string): void {
    if (name === 'fold') this.folded = true
    else if (name === 'unfold') this.folded = false
    else if (name === 'reseed') this.seed(this.N)
    else if (name === 'sweep') this.sweep = 0
  }

  pointer(ev: SourcePointer): void {
    if (ev.phase === 'down') {
      const cam = this.cam
      if (!cam) return
      // the bead nearest the click on the screen
      let best = -1, bd = 1e9
      const cx = this.cx, cy = this.cy, cz = this.cz
      for (let i = 0; i < this.N; i += 2) {
        const p = projectPx(cam, this.w, this.h, this.P[i * 3] - cx, this.P[i * 3 + 1] - cy, this.P[i * 3 + 2] - cz)
        if (!p) continue
        const d = (p[0] / this.w - ev.u) ** 2 * (this.w / this.h) ** 2 + (p[1] / this.h - ev.v) ** 2
        if (d < bd) { bd = d; best = i }
      }
      if (best >= 0) this.grab = { bead: best, u: ev.u, v: ev.v }
      return
    }
    if (!this.grab) return
    if (ev.phase === 'move') { this.grab.u = ev.u; this.grab.v = ev.v; return }
    this.grab = null
  }

  pointerHint(): string {
    return 'drag : pull the chain'
  }

  status(): string {
    return `${this.N} beads`
  }

  private I(k: string, d: number): number {
    return num(this.inputs, k, d)
  }

  /** A new chain : a random walk, its globule places turned at random. */
  private seed(n: number): void {
    this.N = n
    let dx = 1, dy = 0, dz = 0
    const P = this.P
    P[0] = P[1] = P[2] = 0
    for (let i = 1; i < n; i++) {
      dx += (Math.random() - 0.5) * 1.1
      dy += (Math.random() - 0.5) * 1.1
      dz += (Math.random() - 0.5) * 1.1
      const m = Math.hypot(dx, dy, dz) || 1
      dx /= m; dy /= m; dz /= m
      P[i * 3] = P[i * 3 - 3] + dx
      P[i * 3 + 1] = P[i * 3 - 2] + dy
      P[i * 3 + 2] = P[i * 3 - 1] + dz
    }
    this.V.fill(0)
    // the globule's own axes : a random turn
    const a = Math.random() * Math.PI * 2, b = Math.acos(Math.random() * 2 - 1), c = Math.random() * Math.PI * 2
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c)
    this.ax = [ca * cc - sa * cb * sc, sa * cc + ca * cb * sc, sb * sc]
    this.ay = [-ca * sc - sa * cb * cc, -sa * sc + ca * cb * cc, sb * cc]
    this.az = [sa * sb, -ca * sb, cb]
    this.places()
    // barriers for the loop extruders, and no loops yet
    this.barrier.fill(0)
    for (let i = 0; i < n; i++) if (Math.random() < 1 / 60) this.barrier[i] = 1
    this.loops = []
    this.Rs = 0
    this.stage.clearTrails()
  }

  /** The fractal globule's places : bead i at its share of the Hilbert curve, the
   *  curve scaled so the beads sit about one unit apart and the ball is dense. */
  private places(): void {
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
      const X = x * sk + (Math.random() - 0.5) * j, Y = y * sk + (Math.random() - 0.5) * j, Z = z * sk + (Math.random() - 0.5) * j
      this.T[i * 3] = X * this.ax[0] + Y * this.ay[0] + Z * this.az[0]
      this.T[i * 3 + 1] = X * this.ax[1] + Y * this.ay[1] + Z * this.az[1]
      this.T[i * 3 + 2] = X * this.ax[2] + Y * this.ay[2] + Z * this.az[2]
    }
  }

  private cx = 0
  private cy = 0
  private cz = 0

  /** One physics step : `c` how condensed (0..1), `heat` the shaking. */
  private step(c: number, heat: number, mode: number, stiff: number): void {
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
    // contact attraction (crumple; a little in loops), swelling while unfolded
    const att = mode === 0 ? 0.0035 * c : mode === 2 ? 0.0012 * c : 0.0004 * c
    const swell = 0.006 * (1 - c)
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
              const s = d < 1 ? -0.35 * (1 - d) / d : (att - swell) / d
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
    // the fractal globule's pull, toward each bead's place round the middle
    if (mode === 1 && c > 0.001) {
      const k = 0.05 * c
      for (let i = 0; i < n; i++) {
        const i3 = i * 3
        F[i3] += k * (this.T[i3] + cx - P[i3])
        F[i3 + 1] += k * (this.T[i3 + 1] + cy - P[i3 + 1])
        F[i3 + 2] += k * (this.T[i3 + 2] + cz - P[i3 + 2])
      }
    }
    // loops : each extruder holds its two ends together
    if (mode === 2) {
      const k = 0.04 * c
      for (const L of this.loops) {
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
    const Rw = Ru + (Rg - Ru) * c
    // a slow current while it is open
    const flow = 0.0025 * (1 - c), t = this.simT
    // pulled by the pointer
    let gx = 0, gy = 0, gz = 0, gb = -1
    if (this.grab && this.cam) {
      gb = this.grab.bead
      const cam = this.cam
      const b3 = gb * 3
      const vx = P[b3] - cx - cam.eye[0], vy = P[b3 + 1] - cy - cam.eye[1], vz = P[b3 + 2] - cz - cam.eye[2]
      const depth = -(vx * cam.b[0] + vy * cam.b[1] + vz * cam.b[2])
      const sx = (this.grab.u - 0.5) * (cam.square ? 1 : this.w / this.h), sy = this.grab.v - 0.5
      const X = (sx * depth) / cam.f, Y = (sy * depth) / cam.f
      gx = cam.eye[0] + cx + cam.r[0] * X + cam.u[0] * Y - cam.b[0] * depth
      gy = cam.eye[1] + cy + cam.r[1] * X + cam.u[1] * Y - cam.b[1] * depth
      gz = cam.eye[2] + cz + cam.r[2] * X + cam.u[2] * Y - cam.b[2] * depth
    }
    const pull = clamp01(this.I('pull', 0.6)) * 0.05
    for (let i = 0; i < n; i++) {
      const i3 = i * 3
      const ex = P[i3] - cx, ey = P[i3 + 1] - cy, ez = P[i3 + 2] - cz
      const er = Math.hypot(ex, ey, ez) || 1e-6
      const wall = er > Rw ? (0.02 * (er - Rw)) / er : 0
      const cg = wall + 0.0006 * c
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
  private extrude(dt: number, c: number, speed: number): void {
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

  render(targetFbo: WebGLFramebuffer, clockSec: number): void {
    const g = this.g, gl = g.gl
    if (!g.ok) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo)
      gl.viewport(0, 0, this.w, this.h)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return
    }
    const dt = this.clock.tick(clockSec)
    const I = (k: string, d: number): number => this.I(k, d)
    const n = Math.max(128, Math.min(MAX_BEADS, Math.round(I('beads', 1536))))
    if (n !== this.N) this.seed(n)

    // ── what folds it : the buttons, the cycle, the beat ──
    if (this.edges.fold.fired(I('fold', 0))) this.folded = true
    if (this.edges.unfold.fired(I('unfold', 0))) this.folded = false
    if (this.edges.reseed.fired(I('reseed', 0))) this.seed(n)
    if (this.edges.sweep.fired(I('sweep', 0))) this.sweep = 0
    const cycle = Math.max(0, I('cycle', 30))
    if (cycle > 0.5) {
      this.cycleT += dt
      if (this.cycleT >= cycle / 2) { this.cycleT = 0; this.folded = !this.folded }
    }
    const div = SYNC_BEATS[Math.max(0, Math.min(5, Math.round(I('beatFold', 0))))]
    if (div) {
      const b0 = Math.floor(this.beats / div)
      this.beats += (dt * tempoBpm()) / 60
      if (Math.floor(this.beats / div) > b0) this.folded = !this.folded
    }
    const ease = Math.max(0.2, I('ease', 6))
    this.goal = this.folded ? Math.min(1, this.goal + dt / ease) : Math.max(0, this.goal - dt / ease)
    const c = clamp01(I('condense', 0.9)) * smooth(this.goal)

    // ── the sound ──
    this.level += (audioBus.feature('level') - this.level) * Math.min(1, dt * 8)
    const tr = audioBus.feature('transient')
    const hits = clamp01(I('hits', 0))
    if (hits > 0 && tr > 0.95 && this.prevT <= 0.95 && Math.random() < hits) this.hit = 1
    this.prevT = tr
    this.hit = Math.max(0, this.hit - dt * 2.5)
    const heat = 0.02 + 0.12 * clamp01(I('heat', 0.3)) + 0.3 * clamp01(I('audioHeat', 0)) * this.level + 0.15 * this.hit * hits

    // ── physics, on its own clock ──
    const mode = Math.max(0, Math.min(2, Math.round(I('foldMode', 1))))
    const speed = Math.max(0, I('speed', 1))
    const stiff = 0.02 + 0.12 * clamp01(I('stiffness', 0.35))
    if (mode === 2) this.extrude(dt * speed, c, 1)
    else if (this.loops.length) this.loops = []
    this.acc += dt * speed * 60
    let steps = 0
    while (this.acc >= 1 && steps < 2) {
      this.step(c, heat, mode, stiff)
      this.acc -= 1
      steps++
      this.simT += 1 / 60
    }
    if (this.acc > 2) this.acc = 0
    if (!steps) this.step(c, 0, mode, stiff) // (the middle and the grid stay current)

    // ── the active stretches ──
    const nAct = Math.max(0, Math.min(12, Math.round(I('active', 3))))
    const half = Math.max(0.002, clamp01(I('activeLen', 0.04)) * 0.5)
    const aSpeed = I('activeSpeed', 0.4)
    const audio = clamp01(I('audio', 0))
    const flare = clamp01(I('flare', 0.5))
    const act = this.act
    act.fill(0, 0, n)
    for (let k = 0; k < nAct; k++) {
      const W = this.wins[k]
      W.p = (((W.p + W.v * aSpeed * 0.05 * dt) % 1) + 1) % 1
      const amp = W.k * (1 + flare * (audio * audioBus.feature('band', k % 6) * 2.5 + this.hit * 1.5))
      const ci = W.p * n, hw = half * n
      const i0 = Math.floor(ci - hw), i1 = Math.ceil(ci + hw)
      for (let i = i0; i <= i1; i++) {
        const ii = ((i % n) + n) % n
        const q = 1 - Math.abs(i - ci) / hw
        if (q > 0) act[ii] = Math.max(act[ii], q * q * (3 - 2 * q) * amp)
      }
    }
    if (this.sweep >= 0) {
      this.sweep += dt / 2.5
      const ci = this.sweep * n, hw = n / 40
      for (let i = Math.max(0, Math.floor(ci - hw)); i <= Math.min(n - 1, Math.ceil(ci + hw)); i++) {
        const q = 1 - Math.abs(i - ci) / hw
        if (q > 0) act[i] = Math.max(act[i], q * (1.5 + flare))
      }
      if (this.sweep > 1.05) this.sweep = -1
    }

    // ── camera : framed on the chain's size, easing as it swells and condenses ──
    const P = this.P
    let cx = 0, cy = 0, cz = 0
    for (let i = 0; i < n; i++) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2] }
    cx /= n; cy /= n; cz /= n
    this.cx = cx; this.cy = cy; this.cz = cz
    let rg = 0
    for (let i = 0; i < n; i++) rg += (P[i * 3] - cx) ** 2 + (P[i * 3 + 1] - cy) ** 2 + (P[i * 3 + 2] - cz) ** 2
    rg = Math.sqrt(rg / n)
    this.Rs = this.Rs ? this.Rs + (rg - this.Rs) * Math.min(1, dt * 1.2) : rg
    const fill = domeFill() > 0
    const zoom = Math.max(0.2, I('zoom', 1))
    const dist = ((this.Rs * 5) / zoom) * (fill ? 1.6 : 1)
    this.orbit = (this.orbit + I('orbit', 0.15) * 0.5 * dt) % (Math.PI * 2)
    const cam = orbitCam(this.orbit, Math.max(-1, Math.min(1, I('tilt', 0.2))) * 1.2, dist, 1.8, fill)
    this.cam = cam

    // ── the curve through the beads ──
    const tube = Math.round(I('look', 1)) === 1
    const sub = Math.max(1, Math.min(4, Math.round(I('smooth', 3))))
    const pal = PALETTES[Math.max(0, Math.min(PALETTES.length - 1, Math.round(I('palette', 7))))]
    const hue = I('hue', 0)
    const palT = pal.map((q) => hueTurn([q[0], q[1], q[2]], hue))
    const bands = Math.max(1, I('bands', 3))
    const ac = col(this.inputs, 'activeColor', [1, 0.23, 0.16])
    const st = this.stage
    st.begin()
    st.reserve((n - 1) * sub)
    // in glowing lines a dense knot would add up to a white ball : the light thins
    // with how much line crosses each pixel
    const k = this.h / 1080
    const wIn = Math.max(0.2, I('width', 2.4))
    const pxPerBond = (cam.f * this.h) / Math.max(1e-3, dist)
    // a tube is WIDTH / 8 of the bead spacing thick (2.4 : nearly touching in the
    // knot), a glowing line WIDTH / 2 pixels at 1080
    const lineW = tube ? Math.max(0.5, (wIn / 8) * (cam.f * 1080) / Math.max(1e-3, dist)) : wIn / 2
    const cover = ((n * pxPerBond * (2 * lineW * k + 2)) / (this.w * this.h)) * (fill ? 1 : this.h / this.w) * 2
    const gain = tube ? 1 : Math.max(0.12, Math.min(1, 0.55 / Math.max(1e-3, cover)))
    const bright = Math.max(0, I('brightness', 1)) * gain
    let px = 0, py = 0, pz = 0, pr = 0, pg = 0, pb = 0, pbr = 0
    for (let i = 0; i < n - 1; i++) {
      const i0 = Math.max(0, i - 1) * 3, i1 = i * 3, i2 = (i + 1) * 3, i3 = Math.min(n - 1, i + 2) * 3
      for (let s = i === 0 ? 0 : 1; s <= sub; s++) {
        const t = s / sub, t2 = t * t, t3 = t2 * t
        // Catmull-Rom through the beads
        const h0 = -0.5 * t3 + t2 - 0.5 * t, h1 = 1.5 * t3 - 2.5 * t2 + 1, h2 = -1.5 * t3 + 2 * t2 + 0.5 * t, h3 = 0.5 * t3 - 0.5 * t2
        const x = h0 * P[i0] + h1 * P[i1] + h2 * P[i2] + h3 * P[i3] - cx
        const y = h0 * P[i0 + 1] + h1 * P[i1 + 1] + h2 * P[i2 + 1] + h3 * P[i3 + 1] - cy
        const z = h0 * P[i0 + 2] + h1 * P[i1 + 2] + h2 * P[i2 + 2] + h3 * P[i3 + 2] - cz
        const u = (i + t) / (n - 1)
        const base = paletteAt(palT, u * bands, true)
        const a = Math.min(2.5, act[i] + (act[i + 1] - act[i]) * t)
        const am = Math.min(1, a)
        const r = base[0] + (ac[0] * (1 + a * 0.6) - base[0]) * am
        const gg = base[1] + (ac[1] * (1 + a * 0.6) - base[1]) * am
        const b = base[2] + (ac[2] * (1 + a * 0.6) - base[2]) * am
        const br = bright * (1 + a * 0.8)
        if (s > 0 || i > 0) {
          const caps = (i === 0 && s === 1 ? 1 : 0) | (i === n - 2 && s === sub ? 2 : 0)
          st.push(px, py, pz, pbr, x, y, z, br, pr, pg, pb, 1, r, gg, b, caps)
        }
        px = x; py = y; pz = z; pr = r; pg = gg; pb = b; pbr = br
      }
    }

    const look: StageLook = {
      tube,
      width: lineW,
      persp: tube ? 1 : 0.4,
      refD: dist,
      near: dist - this.Rs * 1.6,
      far: dist + this.Rs * 1.6,
      fade: clamp01(I('fade', 0.5)),
      halo: clamp01(I('glow', 0.4)),
      glow: clamp01(I('glow', 0.4)),
      trail: clamp01(I('trail', 0)),
      side: clamp01(I('side', 0)),
      ground: Array.isArray(this.inputs.ground) ? (this.inputs.ground as number[]) : [0, 0, 0, 1],
      ink: [0.015, 0.03, 0.04],
      gain: 1
    }
    st.render(targetFbo, cam, look, dt)
  }

  dispose(): void {
    this.stage.dispose()
    this.g.dispose()
  }
}
