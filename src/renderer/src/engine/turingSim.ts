// The multi-scale Turing simulation behind the Reaction source's second mode.
//
// third-party: Multi-scale Turing patterns (written here from the published method)
//
// The method is McCabe's (Bridges 2010) : ONE value per cell, -1..1. At each step,
// for each of several scales, an "activator" is the average over a small area
// around the cell and an "inhibitor" the average over a larger one; the scale
// whose two averages differ least (the least variation there) wins and fires :
// the value goes up by that scale's small amount if its activator is above its
// inhibitor, down otherwise. The whole field is then renormalized to -1..1 (no run
// away), on a torus (no edges). With a cyclic symmetry of order n, the activator
// and inhibitor at a cell are averaged with their counterparts turned by 1/n,
// 2/n ... of a full turn about the center; the fine and the coarse scales may
// take different orders.
//
// On the GPU : the averages are Gaussian blurs (an area average's spread, σ ≈ 0.6
// of its radius) done on a pyramid (each radius blurred at the coarsest level that
// still holds it, a separable pass of at most 25 taps), so a radius of a hundred
// cells costs what a radius of three does. The grid is 432 rows (the frame's
// aspect) whatever the output size : the pattern is the same at 1080p, 4K and on
// the dome, and the cost too. The renormalization reads the field's min and max by
// a 4x4 reduction down to one texel, on the GPU (no readback).

import { EngineGL, FS_HEAD, type Prog, type Target } from './organicGL'

export const TURING_ROWS = 432
const MAX_SCALES = 6
const MAX_LEVEL = 6

const HALF = { half: 'r' as const, linear: true, repeat: true }

const DOWN_FS = `${FS_HEAD}
uniform sampler2D uS;
uniform ivec2 uN; // source size
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy) * 2;
  float a = texelFetch(uS, ivec2(c.x % uN.x, c.y % uN.y), 0).r;
  float b = texelFetch(uS, ivec2((c.x + 1) % uN.x, c.y % uN.y), 0).r;
  float d = texelFetch(uS, ivec2(c.x % uN.x, (c.y + 1) % uN.y), 0).r;
  float e = texelFetch(uS, ivec2((c.x + 1) % uN.x, (c.y + 1) % uN.y), 0).r;
  o = vec4(0.25 * (a + b + d + e), 0.0, 0.0, 1.0);
}`

const BLUR_FS = `${FS_HEAD}
uniform sampler2D uS;
uniform ivec2 uN, uDir;
uniform float uSigma;
uniform int uK;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  float inv = -0.5 / (uSigma * uSigma);
  float sum = 0.0, wsum = 0.0;
  for (int i = -12; i <= 12; i++) {
    if (i < -uK || i > uK) continue;
    ivec2 q = c + uDir * i;
    q = ivec2((q.x % uN.x + uN.x) % uN.x, (q.y % uN.y + uN.y) % uN.y);
    float w = exp(float(i * i) * inv);
    sum += texelFetch(uS, q, 0).r * w;
    wsum += w;
  }
  o = vec4(sum / wsum, 0.0, 0.0, 1.0);
}`

// The step : unrolled over the scales (sampler arrays may not be indexed in a loop)
function stepFs(): string {
  let decl = ''
  let body = ''
  for (let k = 0; k < MAX_SCALES; k++) {
    decl += `uniform sampler2D uA${k}, uI${k};\n`
    body += `
  if (${k} < uCount) {
    float a = 0.0, b = 0.0;
    int n = uSym[${k}];
    for (int j = 0; j < 12; j++) {
      if (j >= n) break;
      vec2 q = rot(p, float(j) / float(n));
      a += texture(uA${k}, q / vec2(uN)).r;
      b += texture(uI${k}, q / vec2(uN)).r;
    }
    a /= float(n); b /= float(n);
    float d = a - b;
    if (abs(d) < best) { best = abs(d); amt = sign(d) * uStep[${k}] * bandBoost(${k}); }
  }`
  }
  return `${FS_HEAD}
uniform sampler2D uV, uAudio;
${decl}
uniform ivec2 uN;
uniform int uCount, uHasAudio;
uniform int uSym[${MAX_SCALES}];
uniform float uStep[${MAX_SCALES}];
uniform float uBands, uNoise, uSalt;
uniform vec4 uInj; // x, y (cells), radius (cells), amount
out vec4 o;
vec2 C;
vec2 rot(vec2 p, float f) {
  if (f == 0.0) return p;
  float a = f * 6.2831853;
  vec2 d = p - C;
  return C + vec2(cos(a) * d.x - sin(a) * d.y, sin(a) * d.x + cos(a) * d.y);
}
float bandBoost(int k) {
  if (uHasAudio == 0 || uBands <= 0.0) return 1.0;
  // the big scales hear the lows, the fine ones the highs
  float lo = float(k) / float(uCount), hi = float(k + 1) / float(uCount);
  float s = 0.0;
  for (int i = 0; i < 8; i++) {
    float x = mix(lo, hi, (float(i) + 0.5) / 8.0);
    s += texelFetch(uAudio, ivec2(int(x * 127.0), 1), 0).r;
  }
  return 1.0 + uBands * (s / 8.0) * 3.0;
}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 p = vec2(c) + 0.5;
  C = vec2(uN) * 0.5;
  float v = texelFetch(uV, c, 0).r;
  float best = 1e9, amt = 0.0;
${body}
  v += amt;
  if (uNoise > 0.0) v += (og_hash(p * 0.731 + uSalt) - 0.5) * uNoise;
  if (uInj.w != 0.0) {
    vec2 d = p - uInj.xy;
    d = d - vec2(uN) * floor(d / vec2(uN) + 0.5); // across the torus seam
    v += uInj.w * exp(-dot(d, d) / max(1.0, uInj.z * uInj.z));
  }
  o = vec4(v, 0.0, 0.0, 1.0);
}`
}

// min / max of a 4x4 block (the first pass reads the field : min = max = value)
const REDUCE_FS = `${FS_HEAD}
uniform sampler2D uS;
uniform ivec2 uN;
uniform int uFirst;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy) * 4;
  float mn = 1e9, mx = -1e9;
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
    ivec2 q = min(c + ivec2(x, y), uN - 1);
    vec4 t = texelFetch(uS, q, 0);
    float a = t.r, b = uFirst == 1 ? t.r : t.g;
    mn = min(mn, a); mx = max(mx, b);
  }
  o = vec4(mn, mx, 0.0, 1.0);
}`

const NORM_FS = `${FS_HEAD}
uniform sampler2D uU, uMM;
out vec4 o;
void main() {
  vec2 mm = texelFetch(uMM, ivec2(0), 0).rg;
  float u = texelFetch(uU, ivec2(gl_FragCoord.xy), 0).r;
  float span = mm.y - mm.x;
  o = vec4(span > 1e-5 ? (u - mm.x) * 2.0 / span - 1.0 : u, 0.0, 0.0, 1.0);
}`

const SEED_FS = `${FS_HEAD}
uniform float uSalt;
out vec4 o;
void main() {
  o = vec4(og_hash(gl_FragCoord.xy * 0.913 + uSalt) * 2.0 - 1.0, 0.0, 0.0, 1.0);
}`

export interface TuringParams {
  scales: number // 2..6
  size: number // the largest activator radius, a share of the frame height
  spread: number // each scale this much smaller than the one before
  inhibit: number // inhibitor radius over activator radius
  step: number // the largest scale's small amount
  symmetry: number // order for the coarse scales (1 = none)
  fineSymmetry: number // order for the fine half (0 = the same)
  noise: number // a whisper of noise each step : it never settles
  bands: number // each scale's step follows its band of the sound
  boost: number // every step bigger with the loudness (1 = as set)
}

interface Level { t: Target; tmp: Target }

export class TuringSim {
  private down: Prog
  private blur: Prog
  private stepP: Prog
  private reduce: Prog
  private norm: Prog
  private seedP: Prog
  private v: Target | null = null
  private u: Target | null = null
  private levels: Level[] = []
  private outs: Target[] = []
  private red: Target[] = []
  private acc = 0
  gw = 0
  gh = 0
  private needSeed = true
  private inj: Array<[number, number, number]> = []

  constructor(private g: EngineGL) {
    this.down = g.prog(DOWN_FS)
    this.blur = g.prog(BLUR_FS)
    this.stepP = g.prog(stepFs())
    this.reduce = g.prog(REDUCE_FS)
    this.norm = g.prog(NORM_FS)
    this.seedP = g.prog(SEED_FS)
  }

  get ok(): boolean {
    return this.down.ok && this.blur.ok && this.stepP.ok && this.reduce.ok && this.norm.ok && this.seedP.ok
  }

  reseed(): void {
    this.needSeed = true
  }

  /** A push of the field at (u, v : 0..1 of the grid), up (+) or down (-). */
  inject(u: number, v: number, amount: number): void {
    if (this.inj.length < 16) this.inj.push([u, v, amount])
  }

  ensureGrid(w: number, h: number): void {
    const gh = TURING_ROWS
    const gw = Math.max(16, Math.round((gh * w) / Math.max(1, h)))
    if (gw === this.gw && gh === this.gh && this.v) return
    this.free()
    const g = this.g
    this.gw = gw
    this.gh = gh
    this.v = g.target(gw, gh, HALF)
    this.u = g.target(gw, gh, HALF)
    let lw = gw, lh = gh
    this.levels = [{ t: this.v, tmp: g.target(gw, gh, HALF) }]
    for (let L = 1; L <= MAX_LEVEL; L++) {
      lw = Math.max(1, Math.ceil(lw / 2))
      lh = Math.max(1, Math.ceil(lh / 2))
      this.levels.push({ t: g.target(lw, lh, HALF), tmp: g.target(lw, lh, HALF) })
    }
    let rw = gw, rh = gh
    while (rw > 1 || rh > 1) {
      rw = Math.max(1, Math.ceil(rw / 4))
      rh = Math.max(1, Math.ceil(rh / 4))
      this.red.push(g.target(rw, rh, { half: 'rgba' }))
    }
    this.needSeed = true
  }

  private free(): void {
    const g = this.g
    for (const l of this.levels) {
      if (l.t !== this.v) g.freeTarget(l.t)
      g.freeTarget(l.tmp)
    }
    for (const t of this.outs) g.freeTarget(t)
    for (const t of this.red) g.freeTarget(t)
    g.freeTarget(this.v)
    g.freeTarget(this.u)
    this.levels = []
    this.outs = []
    this.red = []
    this.v = this.u = null
  }

  /** Step on the slot's clock : `rate` 1 = 60 steps a second, at most 4 a frame. */
  run(dt: number, rate: number, p: TuringParams, audio: WebGLTexture | null, blank: WebGLTexture): void {
    if (!this.v || !this.ok) return
    if (this.needSeed) {
      this.seedP.use().f1('uSalt', Math.random() * 97).f2('RENDERSIZE', this.gw, this.gh)
      this.g.draw(this.v.fbo, this.gw, this.gh)
      this.needSeed = false
    }
    this.acc = Math.min(4, this.acc + dt * 60 * Math.max(0, rate))
    let n = Math.floor(this.acc)
    this.acc -= n
    // a push lands at once, but only while the slot's clock runs (frozen or at rate
    // 0 it waits : freeze holds every generator)
    if (this.inj.length && n === 0 && dt > 0 && rate > 0) n = 1
    for (let i = 0; i < n; i++) this.step(p, audio, blank)
  }

  private step(p: TuringParams, audio: WebGLTexture | null, blank: WebGLTexture): void {
    const g = this.g
    const gl = g.gl
    const gw = this.gw, gh = this.gh
    const ns = Math.max(2, Math.min(MAX_SCALES, Math.round(p.scales)))
    // the scales, the largest first
    const big = Math.max(0.6, p.size * gh)
    const sp = Math.max(1.2, p.spread)
    const inh = Math.max(1.1, p.inhibit)
    const act: number[] = [], inhib: number[] = []
    for (let k = 0; k < ns; k++) {
      act.push(Math.max(0.6, big / Math.pow(sp, k)))
      inhib.push(Math.max(0.9, (big / Math.pow(sp, k)) * inh))
    }
    // the pyramid (only as deep as the biggest blur needs)
    const maxR = Math.max(...inhib)
    const deepest = Math.min(MAX_LEVEL, Math.max(0, Math.floor(Math.log2(Math.max(1, (0.6 * maxR) / 1.6)))))
    for (let L = 1; L <= deepest; L++) {
      const s = this.levels[L - 1].t, d = this.levels[L].t
      this.down.use().i1('uS', 0).i2('uN', s.w, s.h).f2('RENDERSIZE', d.w, d.h)
      g.bind(0, s.tex)
      g.draw(d.fbo, d.w, d.h)
    }
    // each radius blurred once (an inhibitor often is the next activator)
    const radii: number[] = []
    const idx = (r: number): number => {
      for (let i = 0; i < radii.length; i++) if (Math.abs(radii[i] - r) < 0.05 * r) return i
      radii.push(r)
      return radii.length - 1
    }
    const ai = act.map(idx), ii = inhib.map(idx)
    for (let i = 0; i < radii.length; i++) {
      const sigma = 0.6 * radii[i]
      const L = Math.min(deepest, Math.max(0, Math.floor(Math.log2(Math.max(1, sigma / 1.6)))))
      const lv = this.levels[L]
      const sc = gw / lv.t.w
      const sL = Math.sqrt(Math.max(0.16, sigma * sigma - (sc * sc - 1) / 12)) / sc
      const K = Math.min(12, Math.max(1, Math.ceil(2.6 * sL)))
      let out = this.outs[i]
      if (!out || out.w !== lv.t.w || out.h !== lv.t.h) {
        g.freeTarget(out)
        out = this.outs[i] = g.target(lv.t.w, lv.t.h, HALF)
      }
      const b = this.blur.use().i1('uS', 0).i2('uN', lv.t.w, lv.t.h).f1('uSigma', sL).i1('uK', K).f2('RENDERSIZE', lv.t.w, lv.t.h)
      b.i2('uDir', 1, 0)
      g.bind(0, lv.t.tex)
      g.draw(lv.tmp.fbo, lv.t.w, lv.t.h)
      b.i2('uDir', 0, 1)
      g.bind(0, lv.tmp.tex)
      g.draw(out.fbo, out.w, out.h)
    }
    // the step
    const sym = Math.max(1, Math.min(12, Math.round(p.symmetry)))
    const fine = Math.round(p.fineSymmetry) > 0 ? Math.max(1, Math.min(12, Math.round(p.fineSymmetry))) : sym
    const syms = new Int32Array(MAX_SCALES)
    const steps = new Float32Array(MAX_SCALES)
    for (let k = 0; k < MAX_SCALES; k++) {
      const f = ns > 1 ? Math.min(1, k / (ns - 1)) : 0
      syms[k] = k < ns && f > 0.5 ? fine : sym
      steps[k] = p.step * (1 - 0.75 * f) * Math.max(0, p.boost)
    }
    const st = this.stepP.use()
    gl.uniform1iv(st.u('uSym[0]'), syms)
    gl.uniform1fv(st.u('uStep[0]'), steps)
    const inj = this.inj.shift()
    st.i1('uV', 0).i1('uAudio', 1).i1('uCount', ns).i1('uHasAudio', audio ? 1 : 0)
      .f1('uBands', Math.max(0, p.bands)).f1('uNoise', Math.max(0, p.noise) * 0.02).f1('uSalt', Math.random() * 61)
      .i2('uN', gw, gh).f2('RENDERSIZE', gw, gh)
    if (inj) st.f4('uInj', inj[0] * gw, inj[1] * gh, Math.max(3, big * 0.45), inj[2])
    else st.f4('uInj', 0, 0, 1, 0)
    g.bind(0, this.v!.tex)
    g.bind(1, audio ?? blank)
    for (let k = 0; k < MAX_SCALES; k++) {
      const kk = Math.min(k, ns - 1)
      st.i1(`uA${k}`, 2 + 2 * k).i1(`uI${k}`, 3 + 2 * k)
      g.bind(2 + 2 * k, this.outs[ai[kk]].tex)
      g.bind(3 + 2 * k, this.outs[ii[kk]].tex)
    }
    g.draw(this.u!.fbo, gw, gh)
    // min / max, then back to -1..1
    let src: Target = this.u!
    let first = 1
    for (const r of this.red) {
      this.reduce.use().i1('uS', 0).i2('uN', src.w, src.h).i1('uFirst', first).f2('RENDERSIZE', r.w, r.h)
      g.bind(0, src.tex)
      g.draw(r.fbo, r.w, r.h)
      src = r
      first = 0
    }
    this.norm.use().i1('uU', 0).i1('uMM', 1).f2('RENDERSIZE', gw, gh)
    g.bind(0, this.u!.tex)
    g.bind(1, src.tex)
    g.draw(this.v!.fbo, gw, gh)
  }

  /** The field, -1..1, filtered and wrapped (R16F). */
  field(): WebGLTexture | null {
    return this.v?.tex ?? null
  }

  dispose(): void {
    this.free()
  }
}
