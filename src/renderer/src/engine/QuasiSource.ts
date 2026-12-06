// QuasiSource : the native Quasicrystal Tiling generator (id 'gen-quasi'). An
// endless floor of rhombi that never repeats : 5-fold (the classic one), 7, 8, 12
// or any fold from 3 to 18.
//
// third-party: Multigrid dual tilings (written here from the published method)
//
// The method is de Bruijn's : take G families of parallel lines (a multigrid), one
// family per direction e_j = (cos 2πj/m, sin 2πj/m) (G = m for an odd fold m, m/2
// for an even one), each family shifted by its own offset γ_j. Every crossing of a
// line of family r with a line of family s becomes ONE rhombus with sides e_r and
// e_s, placed at the vertex Σ_j K_j e_j, where K_j counts the lines of family j
// below the crossing. The rhombi fill the plane with no gap and no overlap, and the
// pattern never repeats (N. G. de Bruijn 1981, the pentagrid; 1986, multigrids).
//
// Moving the offsets keeps that order : wherever a line slides over a crossing,
// three rhombi turn into the other three that fill the same hexagon (a flip). So
// the offsets DRIFT on their own clock and regions flip while the floor holds; a
// FLIP WAVE shifts every offset together as a ring passes (from a click, a beat, a
// hit or by itself), and the sound's bands push each line family.
//
// The crossings are found on the processor (float64 : the camera can travel for
// hours) for the frame's own view only, about 1.2 tiles a unit of area whatever the
// fold, a few thousand at the default size, so the cost follows the tile count, not
// the picture's size : the same on a 4096² dome. The GPU draws one instanced quad a
// tile and does the outlines, the gaps and the colors per pixel (line weight in
// output pixels at 1080 rows, so 4K and the dome show the same lines).

import { EngineGL, FS_HEAD, SlotClock, num, col, Edge, type Prog } from './organicGL'
import type { NativeGenerator, SourcePointer } from './nativeGenerators'
import { domeFill } from './domeSignal'
import { tempoBpm } from './tempoSignal'
import { audioBus } from './audioIn'

const MAX_G = 17 // grid families (an odd fold of 17)
const MAX_TILES = 60000
const INST = 8 // floats a tile
const TAU = Math.PI * 2

const VS = `#version 300 es
precision highp float;
layout(location = 1) in vec4 a0; // base vertex (relative to the camera), family r, family s
layout(location = 2) in vec4 a1; // type, parity, flash, hash
uniform vec2 uE[${MAX_G}];
uniform float uRot, uSize, uHW, uGap, RENDERH;
uniform sampler2D uSide;
uniform int uHasSide;
out vec2 vAB;
out vec2 vPos;     // frame position, frame heights
flat out vec4 vInfo; // type, parity, flash, hash
flat out vec4 vFam;  // r, s, orientation 0..1, unused
flat out vec3 vSide;
void main() {
  int k = gl_VertexID;
  vec2 ab = (k == 0 || k == 3) ? vec2(0.0) : (k == 1) ? vec2(1.0, 0.0) : (k == 2 || k == 4) ? vec2(1.0) : vec2(0.0, 1.0);
  // a hair larger than the tile, so two neighbors never leave a crack between them
  ab = (ab - 0.5) * (1.0 + 0.6 / max(1.0, uSize * RENDERH)) + 0.5;
  int r = int(a0.z + 0.5), s = int(a0.w + 0.5);
  vec2 er = uE[r], es = uE[s];
  vec2 p = a0.xy + ab.x * er + ab.y * es;
  vec2 c = a0.xy + 0.5 * (er + es);
  float cs = cos(uRot), sn = sin(uRot);
  mat2 R = mat2(cs, sn, -sn, cs);
  vec2 f = R * p * uSize;
  vec2 fc = R * c * uSize;
  gl_Position = vec4(f.x / uHW, f.y * 2.0, 0.0, 1.0);
  vAB = ab;
  vPos = fc;
  vInfo = a1;
  vec2 d = er + es;
  float ang = atan(d.y, d.x);
  vFam = vec4(a0.z, a0.w, fract(ang / 3.14159265 + 1.0), 0.0);
  vSide = vec3(0.0);
  if (uHasSide == 1) vSide = textureLod(uSide, clamp(vec2(fc.x / uHW, fc.y * 2.0) * 0.5 + 0.5, 0.0, 1.0), 0.0).rgb;
}`

const FS = `${FS_HEAD}
in vec2 vAB;
in vec2 vPos;
flat in vec4 vInfo;
flat in vec4 vFam;
flat in vec3 vSide;
uniform vec3 uC[4];
uniform vec3 uLine, uGround, uFlash;
uniform float uGroundA, uLineW, uGap, uShade, uFlashAmt, uVary, uRings;
uniform int uDraw, uColorBy, uHasSide;
uniform float uFam[${MAX_G}];
uniform vec2 uEpi;
out vec4 o;
vec3 pal(float t) {
  // the four colors as a closed loop
  t = fract(t) * 4.0;
  int i = int(floor(t));
  float f = smoothstep(0.0, 1.0, fract(t));
  vec3 a = i == 0 ? uC[0] : i == 1 ? uC[1] : i == 2 ? uC[2] : uC[3];
  vec3 b = i == 0 ? uC[1] : i == 1 ? uC[2] : i == 2 ? uC[3] : uC[0];
  return mix(a, b, f);
}
vec3 byIndex(int i) {
  i = i - 4 * (i / 4);
  return i == 0 ? uC[0] : i == 1 ? uC[1] : i == 2 ? uC[2] : uC[3];
}
void main() {
  int type = int(vInfo.x + 0.5);
  float parity = vInfo.y;
  float h = vInfo.w;
  vec3 fill;
  if (uColorBy == 1) fill = pal(vFam.z);
  else if (uColorBy == 2) fill = pal(length(vPos - uEpi) * uRings);
  else if (uColorBy == 3 && uHasSide == 1) fill = vSide;
  else if (uColorBy == 4) fill = parity > 0.5 ? uC[0] : uC[1];
  else fill = byIndex(type) * (type >= 4 ? 0.82 : 1.0);
  // the two-tone shade (the tile's parity) and a little life per tile
  fill *= 1.0 - uShade * 0.35 * parity;
  fill *= 1.0 + uVary * (h - 0.5) * 0.5;
  fill = mix(fill, uFlash, clamp(vInfo.z * uFlashAmt, 0.0, 1.0));
  // distances to the tile's edges : along s (a = 0, 1) and along r (b = 0, 1)
  vec2 e = min(vAB, 1.0 - vAB);
  vec2 fw = max(fwidth(vAB), vec2(1e-5));
  vec2 dpx = e / fw;
  vec3 base = fill;
  float aBase = 1.0;
  if (uDraw == 1) { base = uGround; aBase = uGroundA; }
  if (uGap > 0.0) {
    float m = min(e.x, e.y) - uGap * 0.5;
    float cov = smoothstep(-0.5, 0.5, m / max(fw.x, fw.y));
    base = mix(uGround, base, cov);
    aBase = mix(uGroundA, aBase, cov);
  }
  float lc = 0.0;
  if (uDraw != 0 && uLineW > 0.0) {
    int r = int(vFam.x + 0.5), s = int(vFam.y + 0.5);
    float ws = 0.5 * uLineW * uFam[s];
    float wr = 0.5 * uLineW * uFam[r];
    float ls = 1.0 - smoothstep(ws - 0.5, ws + 0.5, dpx.x);
    float lr = 1.0 - smoothstep(wr - 0.5, wr + 0.5, dpx.y);
    lc = max(ls, lr) * smoothstep(0.0, 0.6, min(ws, wr) + 0.35);
  }
  vec3 c = mix(base, uLine, lc);
  float a = mix(aBase, 1.0, lc);
  o = vec4(c, a);
}`

interface Wave { x: number; y: number; t0: number }

function hash4(a: number, b: number, c: number, d: number): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2246822519) ^ Math.imul(d | 0, 3266489917)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const SYNC_DIV = [0, 0.25, 0.5, 1, 2, 4]

export class QuasiSource implements NativeGenerator {
  private g: EngineGL
  private prog: Prog
  private vao: WebGLVertexArrayObject
  private buf: WebGLBuffer
  private data = new Float32Array(MAX_TILES * INST)
  private blank: WebGLTexture
  private inputs: Record<string, number | number[]> = {}
  private side: WebGLTexture | null = null
  private clock = new SlotClock()
  private evWave = new Edge()
  // the clocks (integrated : Speed, freeze and modulation glide)
  private t = 0
  private gt = Math.random() * 40
  private camX = 0
  private camY = 0
  private spin = 0
  private beats = 0
  private nextAuto = 4
  private prevT = 0
  private ph: number[] = []
  private om: number[] = []
  private gamma = new Float64Array(MAX_G)
  private push = new Float64Array(MAX_G)
  private hist: Array<{ t: number; g: Float64Array }> = []
  private waves: Wave[] = []
  private passed = 0
  private Sx = 0
  private Sy = 0
  private count = 0
  private E = new Float64Array(MAX_G * 2)
  private G = 5
  private m = 5
  private hw = 16 / 18
  private rot = 0
  private size = 0.04
  private lastEpi: [number, number] = [0, 0]
  private eU = new Float32Array(MAX_G * 2)
  private famU = new Float32Array(MAX_G)
  private colU = new Float32Array(12)

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    this.g = new EngineGL(gl, 'quasi')
    this.prog = this.g.prog(FS, VS)
    for (let j = 0; j < MAX_G; j++) {
      this.ph.push(Math.random() * TAU, Math.random() * TAU)
      this.om.push(0.55 + Math.random() * 0.9, 0.55 + Math.random() * 0.9)
    }
    this.vao = gl.createVertexArray()!
    this.buf = gl.createBuffer()!
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, INST * 4, 0)
    gl.vertexAttribDivisor(1, 1)
    gl.enableVertexAttribArray(2)
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, INST * 4, 16)
    gl.vertexAttribDivisor(2, 1)
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    this.blank = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.blank)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    gl.bindTexture(gl.TEXTURE_2D, null)
  }

  update(inputs: Record<string, number | number[]>): void {
    this.inputs = { ...inputs }
    if (this.evWave.fired(num(inputs, 'wave', 0))) this.randomWave()
  }

  setInput(name: string, value: number | number[]): void {
    this.inputs[name] = value
    if (name === 'wave' && typeof value === 'number' && this.evWave.fired(value)) this.randomWave()
  }

  feed(_audio: WebGLTexture | null, side: WebGLTexture | null): void {
    this.side = side
  }

  pointer(ev: SourcePointer): void {
    if (ev.phase !== 'down') return
    this.waveAt((ev.u - 0.5) * 2 * this.hw, ev.v - 0.5)
  }

  pointerHint(): string {
    return 'click : a flip wave from there'
  }

  status(): string {
    return `${this.count} tiles`
  }

  event(name: string, args: number[]): void {
    if (name !== 'wave') return
    if (args.length >= 2) this.waveAt((args[0] - 0.5) * 2 * this.hw, args[1] - 0.5)
    else this.randomWave()
  }

  private I(k: string, d: number): number {
    return num(this.inputs, k, d)
  }

  /** Frame point (frame heights, centered) → grid space. */
  private toQ(X: number, Y: number): [number, number] {
    const cs = Math.cos(-this.rot), sn = Math.sin(-this.rot)
    const s = Math.max(1e-4, this.size)
    const px = (cs * X - sn * Y) / s + this.camX
    const py = (sn * X + cs * Y) / s + this.camY
    const [cx, cy] = this.offsetC()
    const k = 2 / this.G
    return [(px - cx) * k, (py - cy) * k]
  }

  private waveAt(X: number, Y: number): void {
    const [x, y] = this.toQ(X, Y)
    // (a full set : the new one waits; dropping a ring halfway would jump the floor)
    if (this.waves.length >= 4) return
    this.waves.push({ x, y, t0: this.t })
    this.lastEpi = [X, Y]
    this.nextAuto = this.t + this.autoGap()
  }

  private randomWave(): void {
    this.waveAt((Math.random() - 0.5) * 1.4 * this.hw, (Math.random() - 0.5) * 0.7)
  }

  private autoGap(): number {
    const r = Math.max(0, this.I('waves', 0.25))
    return r > 0.001 ? (0.75 + Math.random() * 0.5) * (2 / r) : 1e9
  }

  /** The constant part of the dual map : V(q) ≈ (G/2) q + c. */
  private offsetC(): [number, number] {
    let cx = 0, cy = 0
    // (a wave gone by adds one to every count : an even fold's floor has moved by
    // S = Σ e_j under it, one band at a time, and the view's window follows)
    for (let j = 0; j < this.G; j++) {
      const v = this.gamma[j] + this.passed - 0.5
      cx += v * this.E[2 * j]
      cy += v * this.E[2 * j + 1]
    }
    return [cx, cy]
  }

  private waveParams(): [number, number] {
    const k = 2 / this.G
    // The bent lines must still cross each pair of families once : the shift's slope
    // has to stay under half the thinnest rhombus' sine (det(e_r, e_s) + (e_r - e_s) x
    // grad shift never reaching 0), or tiles overlap and holes open in the band. So the
    // band is never narrower than that (wider at high folds : thinner rhombi).
    let minDet = 1
    for (let j = 1; j < this.G; j++) minDet = Math.min(minDet, Math.abs(Math.sin((TAU * j) / this.m)))
    return [Math.max(0.05, this.I('waveSpeed', 6)) * k, Math.max(Math.max(0.1, this.I('waveWidth', 4)) * k, 1.9 / Math.max(0.05, minDet))]
  }

  /** How far the passing waves have shifted every offset at grid point q, time t. */
  private delta(qx: number, qy: number, t: number, ws: number, ww: number): number {
    // the waves gone by count whole (an even fold shifts the floor by Σ e_j each : it
    // stays where the wave left it, never jumps back)
    let v = this.passed
    for (const w of this.waves) {
      if (t < w.t0) continue
      const ex = qx - w.x, ey = qy - w.y
      // (the band starts just outside its center : a new wave grows from nothing)
      const d = Math.sqrt(ex * ex + ey * ey) - (t - w.t0) * ws + ww
      if (d <= -ww) v += 1
      else if (d < ww) {
        const x = (d + ww) / (2 * ww)
        v += 1 - x * x * (3 - 2 * x)
      }
    }
    return v
  }

  // The waves' shift sampled once a frame on a grid over the view (48 x 48, read
  // bilinear) : the crossings iterate on it by the dozen a tile, and summing every
  // wave at every step cost ~6 ms a frame at 9-fold. One field for every tile, so
  // the bent lines stay one arrangement.
  private fN = 48
  private field = new Float64Array(48 * 48)
  private fx0 = 0
  private fy0 = 0
  private fStep = 1
  private fT = -1
  private buildField(cx: number, cy: number, R: number, ws: number, ww: number): void {
    const N = this.fN
    this.fx0 = cx - R
    this.fy0 = cy - R
    this.fStep = (2 * R) / (N - 1)
    this.fT = this.t
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.field[j * N + i] = this.delta(this.fx0 + i * this.fStep, this.fy0 + j * this.fStep, this.t, ws, ww)
  }
  private fieldAt(qx: number, qy: number, tt: number, ws: number, ww: number): number {
    if (tt !== this.fT) return this.delta(qx, qy, tt, ws, ww)
    const N = this.fN
    const u = (qx - this.fx0) / this.fStep, v = (qy - this.fy0) / this.fStep
    if (!(u >= 0 && v >= 0 && u < N - 1 && v < N - 1)) return this.delta(qx, qy, tt, ws, ww)
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j
    const F = this.field, o = j * N + i
    return (F[o] * (1 - fu) + F[o + 1] * fu) * (1 - fv) + (F[o + N] * (1 - fu) + F[o + N + 1] * fu) * fv
  }

  private gammaAt(lag: number): Float64Array {
    if (lag <= 0) return this.gamma
    const tt = this.t - lag
    const h = this.hist
    for (let i = h.length - 1; i >= 0; i--) if (h[i].t <= tt) return h[i].g
    return h.length ? h[0].g : this.gamma
  }

  /** The tile vertex Σ K_j e_j for the crossing (r = kr, s = ks) under offsets gm
   *  and the wave shift at time tt; also returns the parity. */
  private vertex(r: number, s: number, kr: number, ks: number, gm: Float64Array, tt: number, hasW: boolean, ws: number, ww: number, out: number[]): void {
    const E = this.E, G = this.G
    const erx = E[2 * r], ery = E[2 * r + 1], esx = E[2 * s], esy = E[2 * s + 1]
    const det = erx * esy - ery * esx
    let dl = hasW ? this.fieldAt(this.camQx, this.camQy, tt, ws, ww) : this.passed
    let qx = 0, qy = 0
    // Under a wave the lines bend (each family shifted by the wave where it runs) :
    // the crossing of two bent lines is found by iterating to its fixed point, to
    // convergence, or neighbors disagree on a face and leave holes.
    const its = hasW ? 16 : 1
    for (let it = 0; it < its; it++) {
      const ar = kr - gm[r] - dl, as = ks - gm[s] - dl
      qx = (ar * esy - as * ery) / det
      qy = (as * erx - ar * esx) / det
      if (!hasW) break
      const nd = this.fieldAt(qx, qy, tt, ws, ww)
      if (Math.abs(nd - dl) < 1e-6) break
      // (damped after a few steps : on a thin rhombus the plain step can swing)
      dl = it < 5 ? nd : dl + (nd - dl) * 0.5
    }
    let vx = (kr - 1) * erx + (ks - 1) * esx
    let vy = (kr - 1) * ery + (ks - 1) * esy
    let par = kr + ks
    for (let j = 0; j < G; j++) {
      if (j === r || j === s) continue
      const x = qx * E[2 * j] + qy * E[2 * j + 1]
      const K = Math.floor(x + gm[j] + dl)
      this.Xs[j] = x
      this.Ks[j] = K
      vx += K * E[2 * j]
      vy += K * E[2 * j + 1]
      par += K
    }
    out[0] = vx
    out[1] = vy
    out[2] = par & 1
    out[3] = qx
    out[4] = qy
  }
  private Xs = new Float64Array(MAX_G)
  private Ks = new Float64Array(MAX_G)
  private camQx = 0
  private camQy = 0

  private build(dt: number): void {
    const I = (k: string, d: number): number => this.I(k, d)
    // the fold and the grid families
    const m = Math.max(3, Math.min(18, Math.round(I('symmetry', 5))))
    if (m !== this.m) {
      this.m = m
      this.waves.length = 0
      this.passed = 0
      this.hist.length = 0
    }
    const G = m % 2 ? m : m / 2
    this.G = G
    for (let j = 0; j < G; j++) {
      this.E[2 * j] = Math.cos((TAU * j) / m)
      this.E[2 * j + 1] = Math.sin((TAU * j) / m)
    }
    this.Sx = 0
    this.Sy = 0
    if (m % 2 === 0) for (let j = 0; j < G; j++) { this.Sx += this.E[2 * j]; this.Sy += this.E[2 * j + 1] }
    // the offsets : a fixed generic set, wandering on the drift clock, pushed by the bands
    this.gt += dt * Math.max(0, I('drift', 0.6))
    const wander = Math.max(0, I('wander', 0.5))
    const audio = Math.max(0, I('audio', 0))
    for (let j = 0; j < G; j++) {
      const b = audio > 0 ? audioBus.feature('band', Math.min(5, Math.floor((j * 6) / G))) : 0
      this.push[j] += (audio * b * 0.9 - this.push[j]) * Math.min(1, dt * 12)
      const base = 0.31 + 0.137 * Math.sin(j * 2.41 + 0.7)
      this.gamma[j] = base + wander * (0.45 * Math.sin(this.gt * 0.3 * this.om[2 * j] + this.ph[2 * j]) + 0.2 * Math.sin(this.gt * 0.77 * this.om[2 * j + 1] + this.ph[2 * j + 1])) + this.push[j]
    }
    const flashAmt = Math.max(0, I('flash', 0.6))
    if (flashAmt > 0) {
      this.hist.push({ t: this.t, g: Float64Array.from(this.gamma) })
      while (this.hist.length > 2 && this.hist[0].t < this.t - 1) this.hist.shift()
    }
    // the view
    const df = domeFill() > 0
    this.hw = df ? 0.5 : this.w / Math.max(1, this.h) / 2
    // A budget that holds : the crossings are found on the processor, about half a
    // microsecond a tile and family (twice that with the flash), so the tile count
    // is held under what keeps that near 2 ms a frame (5-fold : 3,600 tiles with the flash). Tiles a unit of area :
    // (2/G)² Σ |sin| over the pairs (each pair's crossings, one tile each).
    let dens = 0
    for (let r = 0; r < G; r++) for (let s2 = r + 1; s2 < G; s2++) dens += Math.abs(this.E[2 * r] * this.E[2 * s2 + 1] - this.E[2 * r + 1] * this.E[2 * s2])
    dens *= (2 / G) * (2 / G)
    const maxTiles = 40000 / (G * (I('flash', 0.6) > 0 ? 2.2 : 1))
    this.size = Math.max(0.006, I('size', 0.04), Math.sqrt((dens * 2 * this.hw) / maxTiles))
    const travel = I('travel', 0.5)
    const heading = I('heading', 0.3)
    this.camX += Math.cos(heading) * travel * dt
    this.camY += Math.sin(heading) * travel * dt
    this.spin += dt * I('spin', 0) * 0.5
    this.rot = I('rotate', 0) * Math.PI + this.spin
    const [cx, cy] = this.offsetC()
    const k2 = 2 / G
    const pcx = (this.camX - cx) * k2, pcy = (this.camY - cy) * k2
    this.camQx = pcx
    this.camQy = pcy
    const Rt = Math.hypot(this.hw, 0.5) / this.size + 2
    const Rq = Rt * k2 + 1.5
    // waves : gone once their back edge has left the view (kept a moment for the flash lag)
    const [ws, ww] = this.waveParams()
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]
      if ((this.t - 1 - w.t0) * ws - 2 * ww > Math.hypot(w.x - pcx, w.y - pcy) + Rq + 1) {
        this.waves.splice(i, 1)
        this.passed += 1
      }
    }
    const hasW = this.waves.length > 0
    if (hasW) this.buildField(pcx, pcy, Rq + this.waves.length + 2, ws, ww)
    else this.fT = -1
    const dc = hasW ? this.fieldAt(pcx, pcy, this.t, ws, ww) : this.passed
    // the flash : a tile whose vertex differed a moment ago just flipped (the
    // families' offsets of 0.1, 0.25 and 0.5 s ago, read at this crossing)
    const lags = flashAmt > 0 ? [0.1, 0.25, 0.5] : []
    const lagW = [0.45, 0.35, 0.2]
    const gl0 = lags.map((l) => this.gammaAt(l))
    const cosR = Math.cos(this.rot), sinR = Math.sin(this.rot)
    const lim = this.hw / this.size + 1.5, limY = 0.5 / this.size + 1.5
    // the view in grid space : a rectangle round pc (axes a1, a2), with room for
    // how far a tile sits from the plain dual map and for the waves' shift
    const a1x = cosR, a1y = -sinR, a2x = sinR, a2y = cosR
    // a tile sits within ~0.64 of the plain map, plus its own size; a wave on its way
    // moves an even fold's floor by up to S under it
    const mq = 0.7 + 2 / G + this.waves.length * Math.hypot(this.Sx, this.Sy) * k2
    const hx = (this.hw / this.size + 2) * k2 + mq, hy = (0.5 / this.size + 2) * k2 + mq
    // (with no wave the crossings along a line are exact : no slack)
    const slack = this.waves.length
    const out = [0, 0, 0, 0, 0]
    const E = this.E, gm = this.gamma, D = this.data, Ks = this.Ks, Xs = this.Xs
    let n = 0
    for (let r = 0; r < G && n < MAX_TILES; r++) {
      const erx = E[2 * r], ery = E[2 * r + 1]
      // the line family's direction and its lines' reach over the rectangle
      const dx = -ery, dy = erx
      const da1 = dx * a1x + dy * a1y, da2 = dx * a2x + dy * a2y
      const cr = pcx * erx + pcy * ery + gm[r] + dc
      const spanR = hx * Math.abs(erx * a1x + ery * a1y) + hy * Math.abs(erx * a2x + ery * a2y) + slack
      const r0 = Math.floor(cr - spanR), r1 = Math.ceil(cr + spanR)
      for (let s = r + 1; s < G && n < MAX_TILES; s++) {
        const esx = E[2 * s], esy = E[2 * s + 1]
        const det = erx * esy - ery * esx
        if (Math.abs(det) < 1e-6) continue
        const dd = s - r
        const type = Math.min(dd, G - dd) - 1
        for (let kr = r0; kr <= r1 && n < MAX_TILES; kr++) {
          // this line, q = q0 + λ d, clipped to the rectangle (slab by slab)
          const ar = kr - gm[r] - dc
          const q0x = ar * erx - pcx, q0y = ar * ery - pcy
          const u0 = q0x * a1x + q0y * a1y, v0 = q0x * a2x + q0y * a2y
          let lo = -1e9, hi = 1e9
          if (Math.abs(da1) > 1e-9) {
            const t1 = (-hx - u0) / da1, t2 = (hx - u0) / da1
            lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2))
          } else if (Math.abs(u0) > hx) continue
          if (Math.abs(da2) > 1e-9) {
            const t1 = (-hy - v0) / da2, t2 = (hy - v0) / da2
            lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2))
          } else if (Math.abs(v0) > hy) continue
          if (lo > hi) continue
          // the ks met along that stretch
          const ksAt = (l: number): number => (q0x + pcx + l * dx) * esx + (q0y + pcy + l * dy) * esy + gm[s] + dc
          const ka = ksAt(lo), kb = ksAt(hi)
          const s0 = Math.floor(Math.min(ka, kb) - slack), s1 = Math.ceil(Math.max(ka, kb) + slack)
          for (let ks = s0; ks <= s1; ks++) {
            this.vertex(r, s, kr, ks, gm, this.t, hasW, ws, ww, out)
            const bx = out[0] - this.camX, by = out[1] - this.camY
            const mx = bx + 0.5 * (erx + esx), my = by + 0.5 * (ery + esy)
            const fx = cosR * mx - sinR * my, fy = sinR * mx + cosR * my
            if (Math.abs(fx) > lim || Math.abs(fy) > limY) continue
            let flash = 0
            for (let li = 0; li < lags.length; li++) {
              const gL = gl0[li]
              const dlL = hasW ? this.delta(out[3], out[4], this.t - lags[li], ws, ww) : this.passed
              for (let j = 0; j < G; j++) {
                if (j === r || j === s) continue
                if (Math.floor(Xs[j] + gL[j] + dlL) !== Ks[j]) { flash += lagW[li]; break }
              }
            }
            const o = n * INST
            D[o] = bx
            D[o + 1] = by
            D[o + 2] = r
            D[o + 3] = s
            D[o + 4] = type
            D[o + 5] = out[2]
            D[o + 6] = flash
            D[o + 7] = hash4(r * 31 + s, kr, ks, 7)
            n++
            if (n >= MAX_TILES) break
          }
        }
      }
    }
    this.count = n
  }

  render(targetFbo: WebGLFramebuffer, clockSec: number): void {
    const g = this.g
    const gl = g.gl
    const dt = this.clock.tick(clockSec)
    this.t += dt
    const I = (k: string, d: number): number => this.I(k, d)
    // what starts a flip wave : the auto rate or the beat, the sound's hits
    const sync = Math.max(0, Math.min(5, Math.round(I('sync', 0))))
    if (sync > 0) {
      const div = SYNC_DIV[sync]
      const b0 = Math.floor(this.beats / div)
      this.beats += (dt * tempoBpm()) / 60
      if (Math.floor(this.beats / div) > b0) this.randomWave()
    } else if (this.t >= this.nextAuto) {
      if (I('waves', 0.25) > 0.001) this.randomWave()
      else this.nextAuto = this.t + 1
    }
    const hits = Math.max(0, I('hits', 0))
    if (hits > 0) {
      const tr = audioBus.feature('transient')
      if (tr > 0.95 && this.prevT <= 0.95 && Math.random() < hits) this.randomWave()
      this.prevT = tr
    }
    this.build(dt)
    const [gr, gg, gb] = col(this.inputs, 'ground', [0.02, 0.02, 0.025])
    const gA = Math.max(0, Math.min(1, I('groundOpacity', 1)))
    gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo)
    gl.viewport(0, 0, this.w, this.h)
    gl.clearColor(gr, gg, gb, gA)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (!this.prog.ok || this.count === 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * INST)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    const p = this.prog.use()
    const E = this.eU
    for (let j = 0; j < MAX_G * 2; j++) E[j] = j < this.G * 2 ? this.E[j] : 0
    gl.uniform2fv(p.u('uE[0]'), E)
    const pulse = Math.max(0, I('pulse', 0))
    const fam = this.famU
    for (let j = 0; j < MAX_G; j++) {
      const b = pulse > 0 && j < this.G ? audioBus.feature('band', Math.min(5, Math.floor((j * 6) / this.G))) : 0
      fam[j] = 1 + pulse * b * 3
    }
    gl.uniform1fv(p.u('uFam[0]'), fam)
    const cols = this.colU
    const defs: Array<[number, number, number]> = [[0.91, 0.71, 0.3], [0.16, 0.39, 0.77], [0.89, 0.34, 0.18], [0.17, 0.7, 0.64]]
    for (let i = 0; i < 4; i++) cols.set(col(this.inputs, `color${i + 1}`, defs[i]), i * 3)
    gl.uniform3fv(p.u('uC[0]'), cols)
    const [lr, lg, lb] = col(this.inputs, 'lineColor', [0.02, 0.02, 0.025])
    const [fr, fg, fb] = col(this.inputs, 'flashColor', [1, 0.97, 0.9])
    const hasSide = this.side ? 1 : 0
    p.f1('uRot', this.rot).f1('uSize', this.size).f1('uHW', this.hw).f1('RENDERH', this.h)
      .f2('RENDERSIZE', this.w, this.h)
      .f3('uLine', lr, lg, lb).f3('uGround', gr, gg, gb).f3('uFlash', fr, fg, fb)
      .f1('uGroundA', gA)
      .f1('uLineW', Math.max(0, I('line', 1.5)) * (this.h / 1080))
      .f1('uGap', Math.max(0, Math.min(0.8, I('gap', 0))))
      .f1('uShade', Math.max(0, Math.min(1, I('shade', 0.4))))
      .f1('uFlashAmt', Math.max(0, Math.min(1, I('flash', 0.6))))
      .f1('uVary', Math.max(0, Math.min(1, I('vary', 0.15))))
      .f1('uRings', Math.max(0, I('rings', 1.5)))
      .f2('uEpi', this.lastEpi[0], this.lastEpi[1])
      .i1('uDraw', Math.max(0, Math.min(2, Math.round(I('draw', 2)))))
      .i1('uColorBy', Math.max(0, Math.min(4, Math.round(I('colorBy', 0)))))
      .i1('uHasSide', hasSide)
      .i1('uSide', 0)
    g.bind(0, hasSide ? this.side : this.blank)
    gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo)
    gl.viewport(0, 0, this.w, this.h)
    gl.bindVertexArray(this.vao)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.count)
    g.done(1)
  }

  dispose(): void {
    const gl = this.g.gl
    gl.deleteBuffer(this.buf)
    gl.deleteVertexArray(this.vao)
    gl.deleteTexture(this.blank)
    this.g.dispose()
  }
}
