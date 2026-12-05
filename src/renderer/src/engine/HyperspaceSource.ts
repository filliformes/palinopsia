// HyperspaceSource : the native Hyperspace generator (id 'gen-hyperspace'). Objects
// of four, five and six dimensions : the n-cube, the n-simplex, the cross-polytope,
// the 24-cell, the 120-cell, the 600-cell and a Clifford torus, turning in every
// plane of their space at once and projected down to 3D, then to the screen
// (engine/lineStage.ts draws them).
//
// - DIMENSION is a dial, not a menu : an axis grows in as it rises (the cube runs
//   from a segment at 1 to the 6-cube), the new vertices fading in as they slide
//   out of the old ones.
// - Each of the 15 planes of 6D space turns at its own speed (integrated phases,
//   never clock x knob); a plane whose axes are not in the shape yet stands still
//   and eases home, so a 3D cube is a cube, not a squashed shadow.
// - TURN INSIDE OUT ▸ (or the beat, or the sound's hits) turns it a quarter turn in
//   a plane through w : a tesseract's inner cube becomes the outer one.
// - Dragging on the preview turns it in the x-w and y-w planes, and lets it coast.
// - The n-D -> 3D projection is a perspective (LENS), the stereographic projection
//   (the edges bent onto the 3-sphere, BEND, come out as circles) or a flat drop.
//
// third-party: Regular Polytopes (Coxeter; the objects : engine/polytopes.ts)

import { EngineGL, SlotClock, num, Edge } from './organicGL'
import type { NativeGenerator, SourcePointer } from './nativeGenerators'
import { LineStage, orbitCam, paletteAt, hueTurn, PALETTES, type StageLook } from './lineStage'
import { shapeOf, MAXD, type Polytope } from './polytopes'
import { domeFill } from './domeSignal'
import { tempoBpm } from './tempoSignal'
import { audioBus } from './audioIn'

/** The 15 planes of 6D space (x y z w v u), and the inputs that set their speeds. */
const PLANES: [number, number][] = []
for (let i = 0; i < MAXD; i++) for (let j = i + 1; j < MAXD; j++) PLANES.push([i, j])
const AX = 'xyzwvu'
const PLANE_INPUT = PLANES.map(([i, j]) => (j === 5 ? 'sixth' : AX[i] + AX[j]))
// the five planes through the sixth axis share SIXTH, each at its own ratio
const SIXTH_RATIO = [1, -0.7, 0.85, -1.1, 0.6]
const PLANE_DEFAULT: Record<string, number> = { xy: 0, xz: 0.15, yz: 0, xw: 0.35, yw: 0.2, zw: 0.25, xv: 0.15, yv: 0, zv: 0.1, wv: 0.2, sixth: 0.15 }
const TURN_PLANES = [PLANES.findIndex(([i, j]) => i === 0 && j === 3), PLANES.findIndex(([i, j]) => i === 1 && j === 3), PLANES.findIndex(([i, j]) => i === 2 && j === 3), PLANES.findIndex(([i, j]) => i === 3 && j === 4)]
const SYNC_BEATS = [0, 1, 2, 4, 8, 16]
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x))
const smooth = (x: number): number => { const t = clamp01(x); return t * t * (3 - 2 * t) }

interface Turn { from: number; to: number; t: number }

export class HyperspaceSource implements NativeGenerator {
  private g: EngineGL
  private stage: LineStage
  private clock = new SlotClock()
  private inputs: Record<string, number | number[]> = {}
  private ang = new Float64Array(PLANES.length)
  private turns: Turn[] = TURN_PLANES.map(() => ({ from: 0, to: 0, t: 1 }))
  private turnEdge = new Edge()
  private beats = 0
  private prevT = 0
  private orbit = Math.random() * Math.PI * 2
  private drag = [0, 0] // the x-w and y-w turns a drag gave
  private dragV = [0, 0] // and its coasting speed
  private ptr: { u: number; v: number; at: number } | null = null
  private scaleN = 1
  private fit = 1 // the projected object kept at one size in the frame
  private radii = new Float64Array(0)
  private level = 0
  // scratch : rotated vertices (MAXD each), their presence, the projected 3D points
  private rot = new Float64Array(0)
  private pres = new Float64Array(0)

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    this.g = new EngineGL(gl, 'hyperspace')
    this.stage = new LineStage(this.g, w, h, 8192)
    for (let p = 0; p < PLANES.length; p++) this.ang[p] = Math.random() * 0.6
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

  pointer(ev: SourcePointer): void {
    const now = performance.now()
    if (ev.phase === 'down') {
      this.ptr = { u: ev.u, v: ev.v, at: now }
      this.dragV = [0, 0]
      return
    }
    if (!this.ptr) return
    if (ev.phase === 'move') {
      const du = ev.u - this.ptr.u, dv = ev.v - this.ptr.v
      const dts = Math.max(1, now - this.ptr.at) / 1000
      this.drag[0] += du * 4
      this.drag[1] += dv * 4
      this.dragV = [(du * 4) / dts * 0.5 + this.dragV[0] * 0.5, (dv * 4) / dts * 0.5 + this.dragV[1] * 0.5]
      this.ptr = { u: ev.u, v: ev.v, at: now }
      return
    }
    // let go : it coasts (unless held still at the end)
    if (now - this.ptr.at > 120) this.dragV = [0, 0]
    this.ptr = null
  }

  pointerHint(): string {
    return 'drag : turn it through the fourth dimension'
  }

  event(name: string): void {
    if (name === 'turn') this.turn()
  }

  private I(k: string, d: number): number {
    return num(this.inputs, k, d)
  }

  /** A quarter turn in the TURN PLANE (stacked if one is running). */
  private turn(): void {
    const k = Math.max(0, Math.min(3, Math.round(this.I('turnPlane', 0))))
    const tr = this.turns[k]
    const now = tr.from + (tr.to - tr.from) * smooth(tr.t)
    tr.from = now
    tr.to = tr.to + Math.PI / 2
    tr.t = 0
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
    const P = shapeOf(Math.round(I('shape', 0)))
    const dim = Math.max(1, Math.min(6, I('dimension', 4)))

    // ── what turns it : the button, the beat, the sound's hits ──
    if (this.turnEdge.fired(I('turn', 0))) this.turn()
    const div = SYNC_BEATS[Math.max(0, Math.min(5, Math.round(I('turnSync', 0))))]
    if (div) {
      const b0 = Math.floor(this.beats / div)
      this.beats += (dt * tempoBpm()) / 60
      if (Math.floor(this.beats / div) > b0) this.turn()
    }
    const hits = clamp01(I('hits', 0))
    const tr = audioBus.feature('transient')
    if (hits > 0 && tr > 0.95 && this.prevT <= 0.95 && Math.random() < hits) this.turn()
    this.prevT = tr
    const turnTime = Math.max(0.05, I('turnTime', 1.2))
    for (const t of this.turns) if (t.t < 1) t.t = Math.min(1, t.t + dt / turnTime)
    // (a long show : the finished turns fold back under a whole turn)
    for (const t of this.turns) if (t.t >= 1 && t.to > Math.PI * 64) { t.to %= Math.PI * 2; t.from = t.to }

    // ── the planes turn ──
    const ext = new Float64Array(MAXD)
    for (let k = 0; k < MAXD; k++) ext[k] = P.n === 4 ? (k < 3 ? 1 : k === 3 ? Math.max(P.minW, clamp01(dim - 3)) : 0) : clamp01(dim - k)
    const spin = Math.max(0, I('spin', 1))
    const audio = clamp01(I('audio', 0))
    this.level += ((audioBus.feature('level')) - this.level) * Math.min(1, dt * 10)
    for (let p = 0; p < PLANES.length; p++) {
      const [i, j] = PLANES[p]
      const name = PLANE_INPUT[p]
      let sp = I(name, PLANE_DEFAULT[name] ?? 0)
      if (j === 5) sp *= SIXTH_RATIO[i]
      if (audio > 0) sp += audio * audioBus.feature('band', p % 6) * 1.6 * (sp < 0 ? -1 : 1)
      const live = Math.min(ext[i], ext[j])
      this.ang[p] += sp * spin * 0.6 * dt * live
      // a plane not in the shape eases home (no squashed shadow of a 3D cube)
      if (live < 1) {
        const a = this.ang[p] - Math.PI * 2 * Math.round(this.ang[p] / (Math.PI * 2))
        this.ang[p] -= a * (1 - live) * Math.min(1, dt * 1.5)
      }
      if (Math.abs(this.ang[p]) > Math.PI * 512) this.ang[p] %= Math.PI * 2
    }
    // the drag coasts, then stops
    if (!this.ptr) {
      const k = Math.exp(-dt * 2.2)
      this.drag[0] += this.dragV[0] * dt
      this.drag[1] += this.dragV[1] * dt
      this.dragV = [this.dragV[0] * k, this.dragV[1] * k]
    }

    // ── geometry ──
    const fill = domeFill() > 0
    const zoom = Math.max(0.2, I('zoom', 1))
    const pulse = clamp01(I('pulse', 0))
    const dist = (3.5 / zoom) * (fill ? 1.6 : 1)
    this.orbit = (this.orbit + I('orbit', 0) * 0.5 * dt) % (Math.PI * 2)
    const cam = orbitCam(this.orbit, Math.max(-1, Math.min(1, I('tilt', 0.25))) * 1.2, dist, 1.8, fill)
    const st = this.stage
    st.begin()
    const echo = Math.max(0, Math.min(4, Math.round(I('echo', 0))))
    const gap = Math.max(0, I('echoGap', 0.3))
    for (let e = echo; e >= 0; e--) this.drawCopy(P, ext, e, gap, spin, pulse, echo)

    const look: StageLook = {
      tube: Math.round(I('look', 0)) === 1,
      width: Math.max(0.2, I('width', 1.2)),
      persp: Math.round(I('look', 0)) === 1 ? 0.7 : 0.3,
      refD: dist,
      near: dist - 2.4,
      far: dist + 2.4,
      fade: clamp01(I('fade', 0.5)),
      halo: clamp01(I('glow', 0.5)),
      glow: clamp01(I('glow', 0.5)),
      trail: clamp01(I('trail', 0)),
      side: clamp01(I('side', 0)),
      ground: Array.isArray(this.inputs.ground) ? (this.inputs.ground as number[]) : [0, 0, 0, 1],
      ink: [0.015, 0.02, 0.03],
      gain: 1
    }
    st.render(targetFbo, cam, look, dt)
  }

  /** One copy of the object : now (e 0), or an echo `e` steps back in its turn. */
  private drawCopy(P: Polytope, ext: Float64Array, e: number, gap: number, spin: number, pulse: number, echo: number): void {
    const I = (k: string, d: number): number => this.I(k, d)
    const nv = P.nv
    if (this.rot.length < nv * MAXD) {
      this.rot = new Float64Array(nv * MAXD)
      this.pres = new Float64Array(nv)
    }
    const R = this.rot, pres = this.pres
    // the angles of this copy
    const ang = new Float64Array(PLANES.length)
    for (let p = 0; p < PLANES.length; p++) {
      const [i, j] = PLANES[p]
      const name = PLANE_INPUT[p]
      let sp = I(name, PLANE_DEFAULT[name] ?? 0)
      if (j === 5) sp *= SIXTH_RATIO[i]
      ang[p] = this.ang[p] - sp * spin * 0.6 * e * gap * Math.min(ext[i], ext[j])
    }
    const cs = new Float64Array(PLANES.length), sn = new Float64Array(PLANES.length)
    for (let p = 0; p < PLANES.length; p++) { cs[p] = Math.cos(ang[p]); sn[p] = Math.sin(ang[p]) }
    const turnA = this.turns.map((t) => t.from + (t.to - t.from) * smooth(t.t))
    const tc = turnA.map(Math.cos), ts = turnA.map(Math.sin)
    const dc = [Math.cos(this.drag[0]), Math.cos(this.drag[1])], ds = [Math.sin(this.drag[0]), Math.sin(this.drag[1])]

    // presence and scale : a vertex needs every axis in its mask
    let maxR = 0
    const v = new Float64Array(MAXD)
    for (let a = 0; a < nv; a++) {
      let pr = 1
      const need = P.need[a]
      for (let k = 0; k < MAXD; k++) if (need >> k & 1) pr *= ext[k]
      pres[a] = pr
      let r2 = 0
      for (let k = 0; k < MAXD; k++) {
        v[k] = P.V[a * MAXD + k] * ext[k]
        r2 += v[k] * v[k]
      }
      if (pr > 0.5) maxR = Math.max(maxR, Math.sqrt(r2))
      // the turn inside out and the drag, in the object's own frame
      for (let q = 0; q < 4; q++) {
        if (turnA[q] === 0) continue
        const [i, j] = PLANES[TURN_PLANES[q]]
        const x = v[i], y = v[j]
        v[i] = x * tc[q] - y * ts[q]
        v[j] = x * ts[q] + y * tc[q]
      }
      for (let q = 0; q < 2; q++) {
        const i = q, j = 3
        const x = v[i], y = v[j]
        v[i] = x * dc[q] - y * ds[q]
        v[j] = x * ds[q] + y * dc[q]
      }
      for (let p = 0; p < PLANES.length; p++) {
        const [i, j] = PLANES[p]
        const x = v[i], y = v[j]
        v[i] = x * cs[p] - y * sn[p]
        v[j] = x * sn[p] + y * cs[p]
      }
      for (let k = 0; k < MAXD; k++) R[a * MAXD + k] = v[k]
    }
    if (e === 0) {
      const target = 1 / Math.max(0.15, maxR || 1)
      this.scaleN += (target - this.scaleN) * 0.15
    }
    const sN = this.scaleN * (1 + pulse * this.level * 0.45)

    const proj = Math.round(I('project', 0))
    const lens = clamp01(I('lens', 0.5))
    const D = 1.35 + 3.4 * (1 - lens)
    const bend = clamp01(I('bend', 0))
    const colorBy = Math.round(I('colorBy', 0))
    const pal = PALETTES[Math.max(0, Math.min(PALETTES.length - 1, Math.round(I('palette', 0))))]
    const hue = I('hue', 0)
    const palT = pal.map((c) => hueTurn([c[0], c[1], c[2]], hue))
    const fade = e === 0 ? 1 : (1 - e / (echo + 1)) * 0.55
    // a dense object (the 600-cell, the 120-cell, the torus) would add up to a white
    // ball : its light thins with how many edges show
    let shown = 0
    for (let ei = 0; ei < P.ne; ei++) if (Math.min(pres[P.E[ei * 3]], pres[P.E[ei * 3 + 1]]) > 0.5) shown++
    const dense = Math.min(1, Math.sqrt(320 / Math.max(1, shown)))
    const edges = Math.max(0, I('edges', 1)) * fade * dense
    const verts = e === 0 ? Math.max(0, I('vertices', 0.6)) * Math.sqrt(dense) : 0
    const faces = e === 0 ? clamp01(I('faces', 0)) : 0
    const curved = proj === 1 || bend > 0.01
    const st = this.stage
    const out: [number, number, number, number, number] = [0, 0, 0, 0, 0] // x y z, w (for color), brightness

    // n-D point -> 3D, by the chosen projection
    const project = (p: Float64Array): void => {
      for (let k = MAXD - 1; k >= 3; k--) {
        const y = p[k] * sN
        let f: number
        if (proj === 2) f = 1
        else if (proj === 1 && k === 3) f = Math.min(6, 1 / Math.max(0.16, 1 - y * 0.96))
        else f = Math.min(6, D / Math.max(0.2, D - y))
        for (let m = 0; m < k; m++) p[m] *= f
        // (stereographic : the points flung far toward the pole dim as they go)
        if (k === 3) out[4] = proj === 1 ? Math.min(1, 2.6 / f) : 1
      }
      // the stereographic picture spreads far wider : drawn smaller, to stay in frame
      const sk = sN * this.fit
      out[0] = p[0] * sk
      out[1] = p[1] * sk
      out[2] = p[2] * sk
    }
    const pa0 = new Float64Array(MAXD)
    const colorOf = (fam: number, w: number, z: number): [number, number, number] => {
      if (colorBy === 0) return palT[fam % palT.length] as [number, number, number]
      if (colorBy === 1) return paletteAt(palT, clamp01(w * 0.5 + 0.5))
      if (colorBy === 2) return paletteAt(palT, clamp01(z * 0.45 + 0.5))
      return palT[0] as [number, number, number]
    }

    // ── framing : the projected object's size (its 85th-percentile corner, so one
    // corner flung toward the stereographic pole does not shrink the rest) eased to
    // one size, whatever the shape, the dimension or the projection ──
    if (e === 0) {
      if (this.radii.length < nv) this.radii = new Float64Array(nv)
      let m = 0
      const fit0 = this.fit
      this.fit = 1
      for (let a = 0; a < nv; a++) {
        if (pres[a] < 0.5) continue
        for (let k = 0; k < MAXD; k++) pa0[k] = R[a * MAXD + k]
        project(pa0)
        this.radii[m++] = Math.hypot(out[0], out[1], out[2])
      }
      this.fit = fit0
      if (m) {
        const r = this.radii.subarray(0, m).sort()
        // (stereographic : the median corner, its outer shells running off the frame
        // round the nested inner ones)
        const q = r[Math.min(m - 1, Math.floor(m * (proj === 1 ? 0.5 : 0.85)))]
        const want = (proj === 1 ? 0.7 : 1.15) / Math.max(0.05, q)
        this.fit += (want - this.fit) * 0.08
      }
    }

    // ── edges ──
    const pa = new Float64Array(MAXD)
    const prev = [0, 0, 0, 0, 0, 0, 0, 0]
    for (let ei = 0; ei < P.ne; ei++) {
      const a = P.E[ei * 3], b = P.E[ei * 3 + 1], fam = P.E[ei * 3 + 2]
      const pr = Math.min(pres[a], pres[b])
      const br = edges * pr
      if (br < 0.004) continue
      const ra = Math.sqrt(sumSq(R, a)), rb = Math.sqrt(sumSq(R, b))
      // a curved edge gets a step every 3 degrees of its arc (2 to 16)
      let sub = 1
      if (curved) {
        let dot = 0
        for (let k = 0; k < MAXD; k++) dot += R[a * MAXD + k] * R[b * MAXD + k]
        const ang = Math.acos(Math.max(-1, Math.min(1, dot / Math.max(1e-9, ra * rb))))
        sub = Math.max(2, Math.min(16, Math.ceil(ang / 0.05)))
      }
      for (let s = 0; s <= sub; s++) {
        const t = s / sub
        let r2 = 0
        for (let k = 0; k < MAXD; k++) { pa[k] = R[a * MAXD + k] + (R[b * MAXD + k] - R[a * MAXD + k]) * t; r2 += pa[k] * pa[k] }
        if (bend > 0 && sub > 1) {
          const want = ra + (rb - ra) * t, have = Math.sqrt(r2)
          if (have > 1e-6) { const k2 = 1 + (want / have - 1) * bend; for (let k = 0; k < MAXD; k++) pa[k] *= k2 }
        }
        const w = pa[3] * sN
        project(pa)
        const wb = 0.72 + 0.28 * Math.max(-1, Math.min(1, w))
        const c = colorOf(fam, w, out[2])
        const bb = br * wb * out[4]
        if (s > 0) {
          const caps = (s === 1 ? 1 : 0) | (s === sub ? 2 : 0)
          st.push(prev[0], prev[1], prev[2], prev[3], out[0], out[1], out[2], bb, prev[4], prev[5], prev[6], 1, c[0], c[1], c[2], caps)
        }
        prev[0] = out[0]; prev[1] = out[1]; prev[2] = out[2]; prev[3] = bb; prev[4] = c[0]; prev[5] = c[1]; prev[6] = c[2]
      }
    }

    // ── vertices and faces ──
    if (verts < 0.004 && faces < 0.004) return
    const P3 = new Float64Array(nv * 4)
    for (let a = 0; a < nv; a++) {
      for (let k = 0; k < MAXD; k++) pa[k] = R[a * MAXD + k]
      const w = pa[3] * sN
      project(pa)
      P3[a * 4] = out[0]; P3[a * 4 + 1] = out[1]; P3[a * 4 + 2] = out[2]; P3[a * 4 + 3] = w
    }
    if (verts >= 0.004) {
      const dk = Math.max(0.3, I('dot', 2.2)) / Math.max(0.2, I('width', 1.2))
      for (let a = 0; a < nv; a++) {
        const br = verts * pres[a]
        if (br < 0.004) continue
        const x = P3[a * 4], y = P3[a * 4 + 1], z = P3[a * 4 + 2], w = P3[a * 4 + 3]
        const c = colorOf(0, w, z)
        const k = 0.55
        st.push(x, y, z, br, x, y, z, br, c[0] * (1 - k) + k, c[1] * (1 - k) + k, c[2] * (1 - k) + k, dk, c[0] * (1 - k) + k, c[1] * (1 - k) + k, c[2] * (1 - k) + k, 3)
      }
    }
    if (faces >= 0.004) {
      for (let fi = 0; fi < P.F.length; fi++) {
        const F = P.F[fi]
        let pr = 1, wm = 0
        for (const a of F) { pr = Math.min(pr, pres[a]); wm += P3[a * 4 + 3] / F.length }
        const al = faces * 0.16 * pr * Math.min(1, Math.sqrt(120 / P.F.length))
        if (al < 0.002) continue
        const c = colorOf(fi % 6, wm, 0)
        const a0 = F[0]
        for (let q = 1; q + 1 < F.length; q++) {
          const a1 = F[q], a2 = F[q + 1]
          st.vert(P3[a0 * 4], P3[a0 * 4 + 1], P3[a0 * 4 + 2], c[0], c[1], c[2], al)
          st.vert(P3[a1 * 4], P3[a1 * 4 + 1], P3[a1 * 4 + 2], c[0], c[1], c[2], al)
          st.vert(P3[a2 * 4], P3[a2 * 4 + 1], P3[a2 * 4 + 2], c[0], c[1], c[2], al)
        }
      }
    }
  }

  status(): string {
    return ''
  }

  dispose(): void {
    this.stage.dispose()
    this.g.dispose()
  }
}

function sumSq(R: Float64Array, a: number): number {
  let s = 0
  for (let k = 0; k < MAXD; k++) s += R[a * MAXD + k] ** 2
  return s
}
