// OneLineSource : the native One Line generator (id 'gen-oneline'). A picture
// redrawn as ONE continuous pen line that never lifts, trembling a little like a
// hand-drawn animation. The picture : another layer (by SIDECHAIN : a film, the
// camera, Text, a generator), or one of its own (a moon, a face, a dancing figure,
// a spiral, ripples) when it has none or that layer is dark, so it never draws
// nothing.
//
// third-party: Weighted Voronoi stippling (Secord 2002)
// third-party: TSP Art (Kaplan and Bosch 2005)
//
// How : dots placed by the picture's tone (weighted Voronoi stippling), then one
// closed tour through all of them (a nearest-neighbour tour untangled by 2-opt) :
// engine/oneLineModel.ts, run in workers/oneLineWorker.ts a few times a second
// (RATE). Each update keeps the dots (each has an id) and the tour it had, so the
// line stays the same line, only reshaped where the picture moved. Here every
// frame, each dot glides from where it was drawn to its new place over the update
// interval, a tour whose order changed fades over to the new one (both drawn,
// each at full strength through the middle of the fade), and the boil shakes each
// dot a little a few times a second. The line : one capsule a span (or a few
// along a Catmull-Rom curve through the dots, SMOOTH), each drawn with MAX into a
// coverage target (round joins, no darker overlaps), then the paper and the ink.

import { EngineGL, Prog, SlotClock, num, Edge } from './organicGL'
import type { NativeGenerator, SourcePointer } from './nativeGenerators'
import { domeFill } from './domeSignal'
import { audioBus } from './audioIn'
import { glGeneration } from './glGeneration'
import { GridReadback } from './gridReadback'
import { Stipple, Tour, buildDensity, rng } from './oneLineModel'
import type { FromWorker, OneLineSettings, ToWorker } from '../workers/oneLineWorker'
import OneLineWorker from '../workers/oneLineWorker?worker&inline'

const TEXW = 2048 // the dots texture's width (texels a row)

const SEG_VS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uPts;   // x, y (frame units), radius (px), gradient place (0..1)
uniform int uN;           // dots in this tour
uniform int uBase;        // where this tour's rows start in the texture
uniform int uSub;         // pieces a span (1 : straight)
uniform int uMode;        // 0 the line, 1 the dots, 2 the pen
uniform float uEnd;       // spans drawn (from the start, fractional)
uniform float uSmooth;    // 0 straight between the dots, 1 a curve through them
uniform float uHw;        // the drawing's half width (frame heights)
uniform vec2 uSize;       // the target in pixels
uniform vec3 uHead;       // the pen : x, y (frame units), radius (px)
uniform float uRScale;    // the dots : their size against the line's
out vec2 vP;
flat out vec2 vA;
flat out vec2 vB;
flat out vec4 vR;         // radius at A, at B, gradient at A, at B
vec4 P(int i) {
  i = ((i % uN) + uN) % uN + uBase;
  return texelFetch(uPts, ivec2(i & 2047, i >> 11), 0);
}
vec2 toPx(vec2 f) { return (vec2(f.x / uHw, f.y * 2.0) * 0.5 + 0.5) * uSize; }
vec2 cr(vec2 p0, vec2 p1, vec2 p2, vec2 p3, float u) {
  float u2 = u * u, u3 = u2 * u;
  return 0.5 * (2.0 * p1 + (p2 - p0) * u + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * u2 + (3.0 * p1 - p0 - 3.0 * p2 + p3) * u3);
}
void main() {
  vec2 A, B;
  vec4 R;
  vP = vec2(0.0); vA = vec2(0.0); vB = vec2(0.0); vR = vec4(0.0);
  if (uMode == 2) {
    A = toPx(uHead.xy); B = A; R = vec4(uHead.z, uHead.z, 0.0, 0.0);
  } else if (uMode == 1) {
    vec4 q = P(gl_InstanceID);
    A = toPx(q.xy); B = A; R = vec4(q.z * uRScale, q.z * uRScale, q.w, q.w);
  } else {
    int s = gl_InstanceID / uSub;
    int j = gl_InstanceID - s * uSub;
    float u0 = float(j) / float(uSub);
    float span = float(s);
    if (span + u0 >= uEnd) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float u1 = min(float(j + 1) / float(uSub), uEnd - span);
    vec4 q0 = P(s - 1), q1 = P(s), q2 = P(s + 1), q3 = P(s + 2);
    vec2 p0 = toPx(q0.xy), p1 = toPx(q1.xy), p2 = toPx(q2.xy), p3 = toPx(q3.xy);
    A = mix(mix(p1, p2, u0), cr(p0, p1, p2, p3, u0), uSmooth);
    B = mix(mix(p1, p2, u1), cr(p0, p1, p2, p3, u1), uSmooth);
    R = vec4(mix(q1.z, q2.z, u0), mix(q1.z, q2.z, u1), mix(q1.w, q2.w, u0), mix(q1.w, q2.w, u1));
  }
  vec2 d = B - A;
  float L = length(d);
  vec2 dir = L > 1e-4 ? d / L : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float rad = max(max(R.x, R.y), 0.6) + 1.5;
  int c = gl_VertexID;
  vec2 p = ((c & 1) == 1 ? B + dir * rad : A - dir * rad) + nrm * ((c & 2) == 2 ? rad : -rad);
  vP = p; vA = A; vB = B; vR = R;
  gl_Position = vec4(p / uSize * 2.0 - 1.0, 0.0, 1.0);
}`

const SEG_FS = `#version 300 es
precision highp float;
precision highp int;
in vec2 vP;
flat in vec2 vA;
flat in vec2 vB;
flat in vec4 vR;
uniform int uMode;
uniform float uAlpha;
out vec4 o;
void main() {
  vec2 ab = vB - vA;
  float h = clamp(dot(vP - vA, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  // never thinner than about a pixel and a quarter : a hairline would shimmer
  float r = max(mix(vR.x, vR.y, h), 0.6);
  float d = length(vP - vA - ab * h) - r;
  float cov = clamp(0.5 - d, 0.0, 1.0) * uAlpha;
  if (cov <= 0.002) discard;
  o = uMode == 2 ? vec4(0.0, 0.0, cov, 0.0) : vec4(cov, mix(vR.z, vR.w, h), 0.0, 0.0);
}`

const SHOW_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uCov;
uniform vec4 uPaper;
uniform vec4 uInk;
uniform vec4 uInk2;
uniform vec4 uPen;
uniform float uGrad;
out vec4 o;
void main() {
  vec4 c = texelFetch(uCov, ivec2(gl_FragCoord.xy), 0);
  vec4 ink = mix(uInk, uInk2, c.g * uGrad);
  // premultiplied : the paper, the ink over it, the pen over both; straight alpha out
  vec3 col = uPaper.rgb * uPaper.a;
  float a = uPaper.a;
  float k = c.r * ink.a;
  col = ink.rgb * k + col * (1.0 - k);
  a = k + a * (1.0 - k);
  float pk = c.b * uPen.a;
  col = uPen.rgb * pk + col * (1.0 - pk);
  a = pk + a * (1.0 - pk);
  o = a > 0.0 ? vec4(col / a, a) : vec4(0.0);
}`

// The sidechain read small : brightness over its own alpha (a transparent part reads dark).
const PACK_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uStep;
in vec2 vUV;
out vec4 o;
vec3 tap(vec2 uv) { vec4 c = texture(uTex, uv); return c.rgb * clamp(c.a, 0.0, 1.0); }
void main() {
  vec3 c = tap(vUV - uStep) + tap(vUV + uStep) + tap(vUV + vec2(uStep.x, -uStep.y)) + tap(vUV + vec2(-uStep.x, uStep.y));
  o = vec4(clamp(c * 0.25, 0.0, 1.0), 1.0);
}`

// ── The programs : one set per context, shared by every One Line ─────────────
// made by the launch prewarm (warmOneLine) : a slot or a scene that brings the
// source in finds them linked and drawn. Remade after a GPU reset.
interface Progs { gen: number; seg: Prog; show: Prog; pack: Prog }
const PROGS = new WeakMap<WebGL2RenderingContext, Progs>()
function progsFor(gl: WebGL2RenderingContext): Progs {
  const gen = glGeneration()
  let p = PROGS.get(gl)
  if (!p || p.gen !== gen) {
    p = {
      gen,
      seg: new Prog(gl, SEG_FS, 'oneline', SEG_VS),
      show: new Prog(gl, SHOW_FS, 'oneline'),
      pack: new Prog(gl, PACK_FS, 'oneline')
    }
    PROGS.set(gl, p)
  }
  return p
}

// The declared defaults (shaders/isf/index.ts) : a slot whose colors were never
// touched sends none.
const D_PAPER = [0.03, 0.028, 0.026, 1]
const D_INK = [0.95, 0.92, 0.84, 0.95]
const D_INK2 = [0.92, 0.48, 0.32, 0.95]
const D_PEN = [1, 0.42, 0.33, 1]

function colorOf(I: Record<string, number | number[]>, k: string, d: number[]): number[] {
  const v = I[k]
  if (!Array.isArray(v) || v.length < 3) return d
  return [v[0], v[1], v[2], v.length >= 4 && Number.isFinite(v[3]) ? Math.max(0, Math.min(1, v[3])) : 1]
}

/** A small integer hash to 0..1 (the boil : each dot its own wobble a step). */
function hash01(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const ease = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k))

export class OneLineSource implements NativeGenerator {
  private g: EngineGL
  private progs: Progs
  private gen = glGeneration()
  private cov: { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number } | null = null
  private ptsTex: WebGLTexture
  private ptsRows = 0
  private ptsData = new Float32Array(0)
  private inputs: Record<string, number | number[]> = {}
  private clock = new SlotClock()
  private T = 0 // the slot's own seconds
  private picT = 0 // the built-in picture's time (MOTION)
  private worker: Worker
  private waiting = false
  private sentAt = -1e9 // T of the last request
  private sentWall = 0
  private started = false
  /** when a sidechained start began waiting for the layer's first readback */
  private holdSince = 0
  private redrawAsk: { u: number; v: number } | null = null
  private evRedraw = new Edge()
  // the dots, by id : where each glides from and to
  private n = 0
  private fx: Float32Array = new Float32Array(0)
  private fy: Float32Array = new Float32Array(0)
  private tx: Float32Array = new Float32Array(0)
  private ty: Float32Array = new Float32Array(0)
  private dn: Float32Array = new Float32Array(0)
  private arrived = 0 // T the last update landed
  private dur = 0.12 // its glide time
  // the tour drawn, and the one it fades over from
  private order: Int32Array = new Int32Array(0)
  private prevOrder: Int32Array | null = null
  private prevWhole = false // the old line DRAW IT NOW replaced : drawn whole while it fades
  private xk = 1 // the fade between them, 0..1
  private xDur = 0.12
  // where the line starts (the write-on, the gradient, TRAVEL) : a dot and how far past it
  private startId = 0
  private startAt = 0 // a place along the tour (fractional)
  private writeP = 1 // DRAW IT NOW's write-on, 0..1 (1 : done)
  private lvl = 0 // the sound's level, followed
  private prevT = 0
  private lastHit = -1e9
  private fromPicture = true
  private settled = false
  // the sidechain read small
  private side: WebGLTexture | null = null
  private read: GridReadback | null = null
  private lum: Uint8Array | null = null
  private lumW = 0
  private lumH = 0
  private lastKick = -1e9
  private hw = 16 / 18
  private rand = rng(((Math.random() * 1e9) | 0) + 1)

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    this.g = new EngineGL(gl, 'oneline')
    this.progs = progsFor(gl)
    this.ptsTex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.ptsTex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindTexture(gl.TEXTURE_2D, null)
    this.worker = new OneLineWorker()
    this.worker.onmessage = (e: MessageEvent<FromWorker>): void => this.onWorker(e.data)
  }

  update(inputs: Record<string, number | number[]>): void {
    this.inputs = { ...inputs }
  }

  setInput(name: string, value: number | number[]): void {
    this.inputs[name] = value
  }

  feed(_audio: WebGLTexture | null, side: WebGLTexture | null): void {
    this.side = side
  }

  pointer(ev: SourcePointer): void {
    // a click : the line drawn again from there
    if (ev.phase === 'down') this.redrawAsk = { u: Math.max(0, Math.min(1, ev.u)), v: Math.max(0, Math.min(1, 1 - ev.v)) }
  }

  pointerHint(): string {
    return 'click : the line drawn again, starting there'
  }

  status(): string {
    const pic = this.fromPicture && this.side ? ' · its own picture (the sidechain is dark)' : ''
    return `one line through ${this.n} dots${this.settled ? '' : ' · untangling'}${pic}`
  }

  event(name: string, args: number[]): void {
    if (name === 'redraw' || name === 'draw') {
      const ok = args.length >= 2 && Number.isFinite(args[0]) && Number.isFinite(args[1])
      this.redrawAsk = ok ? { u: Math.max(0, Math.min(1, args[0])), v: Math.max(0, Math.min(1, 1 - args[1])) } : { u: -1, v: -1 }
    }
  }

  private settings(): OneLineSettings {
    const I = this.inputs
    return {
      n: Math.round(Math.max(100, Math.min(12000, num(I, 'dots', 2600)))),
      picture: Math.round(num(I, 'picture', 0)),
      tone: {
        contrast: Math.max(0.2, Math.min(4, num(I, 'contrast', 1.4))),
        cut: Math.max(0, Math.min(0.9, num(I, 'cut', 0.04))),
        invert: num(I, 'invert', 0) > 0.5
      },
      relax: Math.max(0, Math.min(1, num(I, 'relax', 0.5))),
      stability: Math.max(0, Math.min(1, num(I, 'stability', 0.6))),
      aspect: this.hw * 2
    }
  }

  // ── The first frame : a rough line drawn here, at once ────────────────────
  // The worker's first answer takes a few frames : meanwhile (and so the very first
  // frame already draws a picture) a few hundred dots placed by the tone, no
  // relaxing, a nearest-neighbour tour (about a millisecond). The worker keeps
  // them (same ids) and grows the full line out of them.
  private roughStart(s: OneLineSettings): { u: Float32Array; v: Float32Array; order: Int32Array } {
    const n0 = Math.min(s.n, 700)
    const st = new Stipple(this.rand)
    const aw = Math.max(16, Math.round(Math.sqrt(9000 * s.aspect))), ah = Math.max(16, Math.round(9000 / aw))
    st.setGrid(aw, ah)
    const src = this.side && this.lum ? { lum: this.lum, gw: this.lumW, gh: this.lumH } : null
    const sum = buildDensity(st.rho, aw, ah, s.aspect, s.tone, src, s.picture, this.picT)
    if (sum <= 0) st.rho.fill(1)
    st.finishDensity()
    st.resize(n0)
    st.hash()
    const tour = new Tour(st)
    tour.build(0)
    const u = new Float32Array(n0), v = new Float32Array(n0)
    for (let i = 0; i < n0; i++) { u[i] = st.x[i] / aw; v[i] = st.y[i] / ah }
    const order = tour.order.slice(0, tour.n)
    const d = new Float32Array(n0)
    for (let i = 0; i < n0; i++) d[i] = st.densityAt(st.x[i], st.y[i])
    this.land(n0, u, v, d, new Uint8Array(n0), order, true)
    this.xk = 1
    this.prevOrder = null
    return { u: u.slice(), v: v.slice(), order: order.slice() }
  }

  private ensureIds(n: number): void {
    if (this.fx.length >= n) return
    const c = Math.ceil(n * 1.5)
    const grow = (a: Float32Array): Float32Array => { const b = new Float32Array(c); b.set(a); return b }
    this.fx = grow(this.fx); this.fy = grow(this.fy); this.tx = grow(this.tx); this.ty = grow(this.ty); this.dn = grow(this.dn)
  }

  /** Where dot `id` is drawn now (frame units, before the boil). */
  private shownX(id: number, k: number): number { return this.fx[id] + (this.tx[id] - this.fx[id]) * k }
  private shownY(id: number, k: number): number { return this.fy[id] + (this.ty[id] - this.fy[id]) * k }

  /** An update lands : every dot glides from where it is drawn now to its new place;
   *  a dot placed anew grows out of the line (from its neighbour on the tour). */
  private land(n: number, u: Float32Array, v: Float32Array, d: Float32Array, born: Uint8Array, order: Int32Array, first: boolean): void {
    const hw = this.hw
    const k = ease(this.dur > 0 ? (this.T - this.arrived) / this.dur : 1)
    const oldN = this.n
    this.ensureIds(n)
    // where each old dot is drawn now
    const curX = new Float32Array(n), curY = new Float32Array(n)
    const old = new Uint8Array(n)
    for (let id = 0; id < n; id++) {
      if (!first && id < oldN && !born[id]) {
        curX[id] = this.shownX(id, k)
        curY[id] = this.shownY(id, k)
        old[id] = 1
      }
    }
    for (let id = 0; id < n; id++) {
      this.tx[id] = (u[id] - 0.5) * 2 * hw
      this.ty[id] = 0.5 - v[id]
      this.dn[id] = d[id]
    }
    // a new dot starts on its nearest old neighbour along the tour
    const m = order.length
    for (let i = 0; i < m; i++) {
      const id = order[i]
      if (old[id]) { this.fx[id] = curX[id]; this.fy[id] = curY[id]; continue }
      let from = -1
      for (let s = 1; s < 8 && from < 0; s++) {
        const a = order[(i - s + m) % m], b = order[(i + s) % m]
        if (old[a]) from = a
        else if (old[b]) from = b
      }
      if (from >= 0) { this.fx[id] = curX[from]; this.fy[id] = curY[from] }
      else { this.fx[id] = this.tx[id]; this.fy[id] = this.ty[id] }
    }
    this.n = n
    this.arrived = this.T
    this.order = order
  }

  private onWorker(m: FromWorker): void {
    this.waiting = false
    if (m.t !== 'tour') return
    const rate = Math.max(1, Math.min(15, num(this.inputs, 'rate', 8)))
    // the glide lasts about until the next update lands
    this.dur = Math.max(1 / rate, Math.min(0.6, (performance.now() - this.sentWall) / 1000)) * 1.05
    const prev = this.order
    const prevN = this.n
    // where along the tour the line starts : the same dot as before
    const startAt = this.startAt
    const startId = this.startId
    this.land(m.n, m.u, m.v, m.d, m.born, m.order, false)
    this.fromPicture = m.fromPicture
    this.settled = m.settled
    const pos = new Int32Array(m.n).fill(-1)
    for (let i = 0; i < m.order.length; i++) pos[m.order[i]] = i
    if (m.rebuilt) {
      // DRAW IT NOW : the old line fades away while the new one is written
      this.prevOrder = prev.filter((id) => id < m.n)
      this.prevWhole = true
      this.xk = 0
      const dt = Math.max(0.5, num(this.inputs, 'drawTime', 6))
      this.xDur = Math.max(0.25, Math.min(1.2, dt * 0.15))
      this.writeP = 0
      this.startId = m.order[0] ?? 0
      this.startAt = 0
    } else {
      let changed = prev.length !== m.order.length || prevN !== m.n
      if (!changed) {
        // the same tour turned or reversed reads the same : compare the joins
        const pp = new Int32Array(m.n)
        for (let i = 0; i < prev.length; i++) pp[prev[i]] = i
        const L = m.order.length
        for (let i = 0; i < L && !changed; i++) {
          const a = m.order[i], b = m.order[(i + 1) % L]
          const d = Math.abs(pp[a] - pp[b])
          if (d !== 1 && d !== L - 1) changed = true
        }
      }
      if (changed && !(this.prevOrder && this.prevWhole)) {
        // (the line DRAW IT NOW replaced fades on, untouched)
        this.prevOrder = prev.filter((id) => id < m.n)
        this.prevWhole = false
        this.xk = 0
        this.xDur = this.dur
      }
      const frac = startAt - Math.floor(startAt)
      const p = startId < m.n ? pos[startId] : -1
      if (p >= 0) this.startAt = p + frac
      else { this.startId = m.order[0] ?? 0; this.startAt = 0 }
    }
  }

  private ask(s: OneLineSettings, seed?: { u: Float32Array; v: Float32Array; order: Int32Array }): void {
    const sideOn = !!this.side && !!this.lum
    let lum: Uint8Array | null = null
    if (sideOn) lum = this.lum!.slice()
    const redraw = this.redrawAsk
    this.redrawAsk = null
    const msg: ToWorker = { t: 'go', s, lum, gw: this.lumW, gh: this.lumH, picT: this.picT, redraw, seed }
    const tr: Transferable[] = []
    if (lum) tr.push(lum.buffer)
    if (seed) tr.push(seed.u.buffer, seed.v.buffer, seed.order.buffer)
    this.worker.postMessage(msg, tr)
    this.waiting = true
    this.sentAt = this.T
    this.sentWall = performance.now()
  }

  // ── The sidechain, read small ─────────────────────────────────────────────
  private readSide(rate: number): void {
    const gl = this.g.gl
    if (!this.side) { this.lum = null; return }
    if (!this.read) this.read = new GridReadback(gl)
    const got = this.read.takeLatest()
    if (got) {
      const W = got.w, H = got.h
      if (!this.lum || this.lum.length !== W * H) this.lum = new Uint8Array(W * H)
      for (let y = 0; y < H; y++) {
        const src = (H - 1 - y) * W * 4 // rows bottom-up as GL reads them
        for (let x = 0; x < W; x++) {
          const i = src + x * 4
          this.lum[y * W + x] = (got.grid[i] * 77 + got.grid[i + 1] * 150 + got.grid[i + 2] * 29) >> 8
        }
      }
      this.lumW = W
      this.lumH = H
    }
    const now = performance.now()
    if (now - this.lastKick > 1000 / (rate * 1.5)) {
      this.lastKick = now
      const GH = 72
      const GW = Math.max(24, Math.min(160, Math.round(GH * this.w / Math.max(1, this.h))))
      const p = this.progs.pack
      p.use().f2('uStep', 0.25 / GW, 0.25 / GH)
      this.read.kick(GW, GH, this.side, p.p, p.u('uTex'), this.g.vao, false)
    }
  }

  // ── The frame ─────────────────────────────────────────────────────────────
  render(targetFbo: WebGLFramebuffer, clockSec: number): void {
    const g = this.g
    const gl = g.gl
    const P = this.progs
    if (this.gen !== glGeneration() || !P.seg.ok || !P.show.ok || !P.pack.ok) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo)
      gl.viewport(0, 0, this.w, this.h)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return
    }
    const I = this.inputs
    const dt = this.clock.tick(clockSec)
    this.T += dt
    this.picT += dt * Math.max(0, Math.min(2, num(I, 'motion', 0.5)))
    // Under full-dome fill the frame is spread over one circle : the view is kept
    // square there, so the drawing stays round on the dome.
    this.hw = domeFill() > 0 ? 0.5 : this.w / Math.max(1, this.h) / 2
    const rate = Math.max(1, Math.min(15, num(I, 'rate', 8)))
    const s = this.settings()

    // the sound : its level followed (quick up, slower down), its hits
    const level = audioBus.feature('level')
    const lv = Math.max(0, Math.min(1, level * 2.5))
    this.lvl += (lv - this.lvl) * (1 - Math.exp(-dt / (lv > this.lvl ? 0.04 : 0.35)))
    const hits = Math.max(0, Math.min(1, num(I, 'hits', 0)))
    if (hits > 0) {
      const tr = audioBus.feature('transient')
      const drawTime = Math.max(0.5, num(I, 'drawTime', 6))
      if (tr > 0.95 && this.prevT <= 0.95 && this.rand() < hits && this.T - this.lastHit > Math.max(0.6, drawTime * 0.5)) {
        this.lastHit = this.T
        this.redrawAsk = { u: -1, v: -1 }
      }
      this.prevT = tr
    }
    if (this.evRedraw.fired(num(I, 'redraw', 0))) this.redrawAsk = { u: -1, v: -1 }

    this.readSide(rate)
    // (a sidechained start waits up to half a second for the layer's first readback :
    // else the built-in picture is drawn first, then the dots move over to the layer)
    const holdForSide = !this.started && !!this.side && !this.lum &&
      performance.now() - (this.holdSince ||= performance.now()) < 500
    if (!this.started && !holdForSide) {
      this.started = true
      const seed = this.roughStart(s)
      this.ask(s, seed)
    } else if (holdForSide) {
      // the paper only, until the layer is read
    } else if (!this.waiting ? this.T - this.sentAt >= 1 / rate || (this.redrawAsk && dt > 0) : performance.now() - this.sentWall > 3000) {
      // (frozen : no new update, the picture holds; 3 s without an answer : ask again)
      if (dt > 0 || this.redrawAsk || this.waiting) this.ask(s)
    }

    // the fades and the write-on
    const k = ease(this.dur > 0 ? (this.T - this.arrived) / this.dur : 1)
    if (this.prevOrder) {
      this.xk = Math.min(1, this.xk + dt / Math.max(0.05, this.xDur))
      if (this.xk >= 1) { this.prevOrder = null; this.prevWhole = false }
    }
    if (this.writeP < 1) this.writeP = Math.min(1, this.writeP + dt / Math.max(0.5, num(I, 'drawTime', 6)))
    const n = this.n
    const L = this.order.length
    if (L > 2) {
      const travel = Math.max(-1, Math.min(1, num(I, 'travel', 0)))
      this.startAt = (((this.startAt + travel * 0.2 * L * dt) % L) + L) % L
      this.startId = this.order[Math.floor(this.startAt) % L]
    }
    const amount = Math.max(0, Math.min(1, num(I, 'amount', 1)))
    const aDraw = Math.max(0, Math.min(1, num(I, 'audioDraw', 0)))
    const frac = Math.max(0, Math.min(1, amount * (1 - aDraw + aDraw * this.lvl) * ease(this.writeP)))

    // the dots, as drawn this frame, into the texture : this tour then the one it fades from
    const H = this.h
    const pxH = 1080 // the sizes are pixels of a 1080-high picture, the same look at any size
    const scale = H / pxH
    const weight = Math.max(0.2, Math.min(12, num(I, 'weight', 1.4)))
    const byDark = Math.max(0, Math.min(1, num(I, 'byDark', 0.3)))
    const tremble = Math.max(0, num(I, 'tremble', 1)) + Math.max(0, Math.min(1, num(I, 'audioTremble', 0))) * this.lvl * 6
    const boil = Math.max(1, Math.min(30, num(I, 'boil', 9)))
    const step = Math.floor(this.T * boil)
    const amp = tremble / pxH
    const base = Math.floor(this.startAt)
    const rows = (m: number): number => Math.ceil(Math.max(1, m) / TEXW)
    const prev = this.prevOrder
    const curRows = rows(L)
    const need = (curRows + (prev ? rows(prev.length) : 0)) * TEXW * 4
    if (this.ptsData.length < need) this.ptsData = new Float32Array(Math.ceil(need / (TEXW * 4)) * TEXW * 4 * 1.25)
    const D = this.ptsData
    const put = (ord: Int32Array, off: number, startIdx: number): void => {
      const m = ord.length
      for (let i = 0; i < m; i++) {
        // the tour read from its start, so the write-on and the gradient begin there
        const id = ord[(i + startIdx) % m]
        if (id >= n) continue
        const j = (off + i) * 4
        const bx = hash01(id, step) - 0.5, by = hash01(id + 7919, step) - 0.5
        D[j] = this.shownX(id, k) + bx * 2 * amp
        D[j + 1] = this.shownY(id, k) + by * 2 * amp
        D[j + 2] = weight * 0.5 * scale * (1 - byDark + byDark * (0.3 + 1.4 * this.dn[id]))
        // the gradient : from the start to the far side of the loop and back
        D[j + 3] = 1 - Math.abs((2 * i) / m - 1)
      }
    }
    if (L > 0) put(this.order, 0, base)
    let prevBase = 0
    if (prev && prev.length > 1) {
      prevBase = curRows * TEXW
      // the old tour from the same start dot, when it holds it
      let ps = prev.indexOf(this.startId)
      if (ps < 0) ps = 0
      put(prev, prevBase, ps)
    }
    const usedRows = curRows + (prev && prev.length > 1 ? rows(prev.length) : 0)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
    gl.bindTexture(gl.TEXTURE_2D, this.ptsTex)
    if (usedRows > this.ptsRows) {
      this.ptsRows = Math.max(usedRows, Math.ceil(this.ptsRows * 1.5))
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TEXW, this.ptsRows, 0, gl.RGBA, gl.FLOAT, null)
    }
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TEXW, usedRows, gl.RGBA, gl.FLOAT, D, 0)
    gl.bindTexture(gl.TEXTURE_2D, null)

    // the coverage : the line(s), the dots, the pen, MAX of each
    if (!this.cov || this.cov.w !== this.w || this.cov.h !== this.h) {
      if (this.cov) g.freeTarget(this.cov)
      this.cov = g.target(this.w, this.h, { float: false })
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cov.fbo)
    gl.viewport(0, 0, this.w, this.h)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.MAX)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.bindVertexArray(g.pointVao)
    const seg = P.seg
    seg.use().i1('uPts', 0).f1('uHw', this.hw).f2('uSize', this.w, this.h)
    g.bind(0, this.ptsTex)
    const smooth = Math.max(0, Math.min(1, num(I, 'smooth', 0.6)))
    const sub = smooth > 0.01 ? 4 : 1
    seg.i1('uSub', sub).f1('uSmooth', smooth)
    // each tour at full strength through the middle of the fade : where both agree
    // the line never dims
    // (a line being written on is drawn whole from the start : only the old one fades)
    const aCur = prev && this.writeP >= 1 ? Math.min(1, this.xk * 2) : 1
    const aPrev = prev ? Math.min(1, (1 - this.xk) * 2) : 0
    if (L > 1 && frac > 0) {
      const closed = frac >= 0.9995
      const end = closed ? L : frac * L
      seg.i1('uMode', 0).i1('uN', L).i1('uBase', 0).f1('uEnd', end).f1('uAlpha', aCur)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(end) * sub)
    }
    if (prev && prev.length > 1 && aPrev > 0) {
      // the old line : what it showed, fading
      const pl = prev.length
      const end = this.prevWhole || frac >= 0.9995 ? pl : frac * pl
      seg.i1('uMode', 0).i1('uN', pl).i1('uBase', prevBase).f1('uEnd', end).f1('uAlpha', aPrev)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(end) * sub)
    }
    const dotSize = Math.max(0, num(I, 'dotSize', 0))
    if (dotSize > 0 && L > 0) {
      // the dots themselves (the stipple) : the line's radii (weighted by the tone
      // like the line) scaled to DOT SIZE
      seg.i1('uMode', 1).i1('uN', L).i1('uBase', 0).f1('uAlpha', 1).f1('uRScale', dotSize / weight)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L)
    }
    const pen = colorOf(I, 'pen', D_PEN)
    if (frac < 0.9995 && frac > 0 && L > 1 && pen[3] > 0) {
      // the pen at the line's end, while it is not closed
      const e = frac * L
      const i0 = Math.floor(e), f = e - i0
      const a = this.order[(base + i0) % L], b = this.order[(base + i0 + 1) % L]
      if (a < n && b < n) {
        const hx = this.shownX(a, k) + (this.shownX(b, k) - this.shownX(a, k)) * f
        const hy = this.shownY(a, k) + (this.shownY(b, k) - this.shownY(a, k)) * f
        const pr = Math.max(2.2 * scale, weight * 1.3 * scale)
        seg.i1('uMode', 2).f1('uAlpha', 1)
        gl.uniform3f(seg.u('uHead'), hx, hy, pr)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1)
      }
    }
    gl.disable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.bindVertexArray(null)

    // the paper, the ink, the pen
    const paper = colorOf(I, 'paper', D_PAPER)
    const ink = colorOf(I, 'ink', D_INK)
    const ink2 = colorOf(I, 'ink2', D_INK2)
    const sh = P.show
    sh.use().i1('uCov', 0)
    gl.uniform4f(sh.u('uPaper'), paper[0], paper[1], paper[2], paper[3])
    gl.uniform4f(sh.u('uInk'), ink[0], ink[1], ink[2], ink[3])
    gl.uniform4f(sh.u('uInk2'), ink2[0], ink2[1], ink2[2], ink2[3])
    gl.uniform4f(sh.u('uPen'), pen[0], pen[1], pen[2], pen[3])
    sh.f1('uGrad', Math.max(0, Math.min(1, num(I, 'gradient', 0))))
    g.bind(0, this.cov.tex)
    g.draw(targetFbo, this.w, this.h)
    g.done(1)
  }

  dispose(): void {
    this.worker.terminate()
    const gl = this.g.gl
    this.read?.dispose()
    this.read = null
    if (this.cov) this.g.freeTarget(this.cov)
    this.cov = null
    gl.deleteTexture(this.ptsTex)
    // the programs are shared (progsFor) : only the engine's own vertex arrays go
    this.g.dispose()
  }
}

/** The prewarm (App's queue, Compositor.prewarmShader) : one small One Line built
 *  and drawn at launch, so its programs are compiled by a real draw (ANGLE compiles
 *  at the first draw) and its model code is warm before a scene brings it in. */
export function warmOneLine(gl: WebGL2RenderingContext, fbo: WebGLFramebuffer): void {
  const src = new OneLineSource(gl, 64, 36)
  // a small sidechain, so the reading program is drawn too
  const side = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, side)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 4, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(64).fill(128))
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.bindTexture(gl.TEXTURE_2D, null)
  src.update({ dotSize: 1, amount: 0.6 })
  src.feed(null, side)
  src.render(fbo, 0)
  src.render(fbo, 0.05)
  src.dispose()
  gl.deleteTexture(side)
}
