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
import { ChainModel, MAX_BEADS, type ChainParams, type Grab } from './chainModel'
import type { ToChain, FromChain } from '../workers/chainWorker'
import ChainWorker from '../workers/chainWorker?worker&inline'

const SYNC_BEATS = [0, 1, 2, 4, 8, 16]
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x))
const smooth = (x: number): number => { const t = clamp01(x); return t * t * (3 - 2 * t) }

interface Window { p: number; v: number; k: number }

export class FoldingChainSource implements NativeGenerator {
  private g: EngineGL
  private stage: LineStage
  private clock = new SlotClock()
  private inputs: Record<string, number | number[]> = {}
  private N = 0
  private pendN = 0
  private pendAt = 0
  // the chain as last stepped : the worker's frame (or the main-thread model's)
  private P: Float32Array = new Float32Array(MAX_BEADS * 3)
  private spare: Float32Array | null = new Float32Array(MAX_BEADS * 3) // handed back to the worker
  private act = new Float32Array(MAX_BEADS) // how active each bead is (red)
  private worker: Worker | null = null
  private inFlight = false
  private local: ChainModel | null = null // only when no worker could start
  private seedNo = 0
  private reseedAsk = false
  private cx = 0
  private cy = 0
  private cz = 0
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
  private Rs = 0
  private edges = { fold: new Edge(), unfold: new Edge(), reseed: new Edge(), sweep: new Edge() }
  private cam: Cam | null = null
  private grab: { bead: number; u: number; v: number } | null = null

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    this.g = new EngineGL(gl, 'foldchain')
    this.stage = new LineStage(this.g, w, h, 16384)
    for (let k = 0; k < 12; k++) this.wins.push({ p: Math.random(), v: (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random()), k: 0.6 + Math.random() * 0.4 })
    // The physics run in a worker : at 4096 beads a step costs several
    // milliseconds, which here leave the compositor's frame alone.
    try {
      this.worker = new ChainWorker()
      this.worker.onmessage = (e: MessageEvent<FromChain>): void => this.onChain(e.data)
    } catch (e) {
      console.warn('[foldchain] no worker, stepping here', e)
      this.worker = null
    }
  }

  private onChain(m: FromChain): void {
    this.inFlight = false
    if (m.seed !== this.seedNo || m.n !== this.N) {
      // a frame of a chain left behind : its buffer comes back for reuse
      if (m.P.length >= MAX_BEADS * 3) this.spare = m.P
      return
    }
    const old = this.P
    this.P = m.P
    this.spare = old
  }

  /** A new chain of `n` beads : the first frame drawn from its seeded walk at once
   *  (the worker walks the same walk from the same seed). */
  private seed(n: number): void {
    this.N = n
    this.seedNo = (Math.random() * 2 ** 31) >>> 0
    const m = new ChainModel()
    m.seed(n, this.seedNo)
    this.P.set(m.P.subarray(0, n * 3))
    if (!this.worker) this.local = m
    this.reseedAsk = true
    this.Rs = 0
    this.stage.clearTrails()
  }

  /** Hand the worker this frame's settings (one frame in flight at most). */
  private tick(dt: number, q: ChainParams): void {
    if (!this.worker) {
      this.local?.advance(dt, q)
      if (this.local) this.P.set(this.local.P.subarray(0, this.N * 3))
      return
    }
    if (this.inFlight && !this.reseedAsk) {
      this.pendingDt += dt
      return
    }
    const buf = this.spare && this.spare.length >= MAX_BEADS * 3 ? this.spare : new Float32Array(MAX_BEADS * 3)
    this.spare = null
    const msg: ToChain = { t: 'tick', dt: dt + this.pendingDt, n: this.N, seed: this.seedNo, reseed: this.reseedAsk, q, buf }
    this.pendingDt = 0
    this.reseedAsk = false
    this.inFlight = true
    this.worker.postMessage(msg, [buf.buffer])
  }
  private pendingDt = 0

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

  /** Where the pointer pulls its bead : on the ray under the pointer, at the
   *  bead's own depth (relative to the chain's middle, as the camera sees it). */
  private grabTarget(): Grab | null {
    const gr = this.grab, cam = this.cam
    if (!gr || !cam || gr.bead >= this.N) return null
    const P = this.P, b3 = gr.bead * 3
    const vx = P[b3] - this.cx - cam.eye[0], vy = P[b3 + 1] - this.cy - cam.eye[1], vz = P[b3 + 2] - this.cz - cam.eye[2]
    const depth = -(vx * cam.b[0] + vy * cam.b[1] + vz * cam.b[2])
    const sx = (gr.u - 0.5) * (cam.square ? 1 : this.w / this.h), sy = gr.v - 0.5
    const X = (sx * depth) / cam.f, Y = (sy * depth) / cam.f
    return {
      bead: gr.bead,
      x: cam.eye[0] + cam.r[0] * X + cam.u[0] * Y - cam.b[0] * depth,
      y: cam.eye[1] + cam.r[1] * X + cam.u[1] * Y - cam.b[1] * depth,
      z: cam.eye[2] + cam.r[2] * X + cam.u[2] * Y - cam.b[2] * depth
    }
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
    if (n !== this.N) {
      // (the first chain at once; a new count only once it has held a moment : each
      // count is a whole new chain, and a modulator or fader on BEADS reseeded it,
      // trails wiped, every frame)
      if (this.N === 0) this.seed(n)
      else if (n !== this.pendN) { this.pendN = n; this.pendAt = performance.now() }
      else if (performance.now() - this.pendAt > 400) this.seed(n)
    }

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
    const c = clamp01(I('condense', 0.9))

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
    this.tick(dt, { c, goal: this.goal, heat, mode, stiff, speed, pull: clamp01(I('pull', 0.6)), grab: this.grabTarget() })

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
    this.Rs = this.Rs ? this.Rs + (rg - this.Rs) * Math.min(1, dt * (rg > this.Rs ? 0.35 : 0.8)) : rg
    const fill = domeFill() > 0
    const zoom = Math.max(0.2, I('zoom', 1))
    // (never closer than the chain's present size allows : an unfold grows past the frame's
    // edge a little, then the camera eases back)
    const dist = Math.max(this.Rs * 2.4, (Math.max(this.Rs, rg * 0.8) * 5) / zoom) * (fill ? 1.6 : 1)
    this.orbit = (this.orbit + I('orbit', 0.15) * 0.5 * dt) % (Math.PI * 2)
    const cam = orbitCam(this.orbit, Math.max(-1, Math.min(1, I('tilt', 0.2))) * 1.2, dist, 1.8, fill)
    this.cam = cam

    // ── the curve through the beads ──
    const tube = Math.round(I('look', 1)) === 1
    let sub = Math.max(1, Math.min(4, Math.round(I('smooth', 3))))
    // a fat tube needs fewer steps (it rounds itself) and every step's round ends
    // overlap : pieces kept about as long as the tube is wide
    if (tube) sub = Math.max(1, Math.min(sub, Math.round(4 / Math.max(0.5, Math.max(0.2, I('width', 2.4))))))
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
        // (a flare brightens the red to 1.5 times at most : past that the knot washed white)
        const a = Math.min(1.5, act[i] + (act[i + 1] - act[i]) * t)
        const am = Math.min(1, a)
        const r = base[0] + (ac[0] * (1 + a * 0.35) - base[0]) * am
        const gg = base[1] + (ac[1] * (1 + a * 0.35) - base[1]) * am
        const b = base[2] + (ac[2] * (1 + a * 0.35) - base[2]) * am
        const br = bright * (1 + a * 0.5)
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
    this.worker?.terminate()
    this.worker = null
    this.stage.dispose()
    this.g.dispose()
  }
}
