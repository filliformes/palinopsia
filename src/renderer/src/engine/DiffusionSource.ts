// DiffusionSource : the native Diffusion generator (id 'gen-diffuse'). Colors carried
// on curves spread into a gradient : every curve holds a color on each of its two
// sides, and the picture between the curves is the smoothest field that takes those
// colors where the curves are (a diffusion curve image). The curves move, so the
// gradient lives.
//
// third-party: Diffusion curves (Orzan et al. 2008)
// third-party: Hash without Sine (the grain)
// third-party: mmeshy (the idea of the drawing tools : pencil, line, arc, circle)
// The idea is the diffusion curve of Alexandrina Orzan, Adrien Bousseau, Holger
// Winnemoller, Pascal Barla, Joelle Thollot and David Salesin, "Diffusion Curves: A
// Vector Representation for Smooth-Shaded Images", ACM Transactions on Graphics 27(3),
// article 92 (SIGGRAPH 2008) : a curve that parts the plane, with a color on each side,
// the colors in between filled in smoothly. This is our own code, written from the
// published method, not taken from any implementation. Where the paper solves a
// Poisson equation from the colors' jump across each curve, we hold the two colors on
// thin bands beside the curve and solve the Laplace equation from them, by a multigrid
// relaxation on the GPU. Two more departures, for the instrument : the ground pulls
// the field back (a screened equation : REACH says how far a color travels before the
// dark takes over), and the softness of the edges is one control for the whole
// picture (SOFTEN), where the paper sets the sharpness of each curve along it.
//
// Each frame :
// 1. the curves are drawn as thin two-sided bands into a constraint image (each band
//    pixel holds its side's color; everything else is free) : strokes drawn by hand
//    (pencil, line, arc, circle; by the mouse, logged and undone, or by a pinch,
//    live), curves that wander by themselves, the paths of the moving things in the
//    SIDECHAIN layer (the Synth's finder, its own instance), the outline of the people
//    in that layer (the Silhouette effect's finder, shared), or its contour levels;
// 2. the constraints are averaged down a pyramid (a pixel holds a color if any of
//    the four below it does), down to a few pixels across;
// 3. the coarsest level is relaxed many times from the ground, then each finer level
//    starts from the level above (bilinear) and is relaxed a few times (Jacobi, the
//    curves held), so the long gradients come from the small grids and the fine
//    detail from the large ones : a few ms at 1080p, the same at the dome's 2048²
//    (the solve has its own size, bounded by DETAIL);
// 4. the result follows itself over time (LINGER), is blurred by SOFTEN (its own
//    mip chain), and finished : DARKNESS, MATTE (less color, no glare), BANDS (steps)
//    and GRAIN, so it sits in the instrument's dark, matte world by default.

import { EngineGL, FS_HEAD, VS, SlotClock, Edge, num, col, type Prog, type Target } from './organicGL'
import type { NativeGenerator, SourcePointer } from './nativeGenerators'
import type { HandGestureLog } from '@shared/types'
import { audioBus } from './audioIn'
import { domeFill } from './domeSignal'
import { GridReadback } from './gridReadback'
import { SynthPlayer, defaultSynth } from '../audio/synthPlay'
import { silhouetteFinder, type FinderClient } from './silhouetteNode'

const STRIDE = 12 // a segment : a.xy b.xy | left rgb, half width | right rgb, (unused)
const MAX_SEGS = 65536 // (3 MB of instances : about a hundred pencil strokes across the frame)
const PENCIL_GAP = 0.0012 // frame heights : under one pixel of the finest solve (720 rows)
const GRID = 96 // the sidechain on a small grid, for the moving things
const ROWS = [360, 540, 720] // the solve's height, per DETAIL
const MIN_LEVEL = 8 // the pyramid stops when a level is this small
const TOP_ITERS = 64
const MID_ITERS = 12
const FINE_ITERS = 8
const LOG_V = 1 // the log entry's version (its first number)
const LIVE_MAX = 48 // pinch strokes kept (they are not logged)
const MIN_TRAIL_SEGS = 120 // the moving things' paths, fewer (unfaded) segments in all : the wanderers stand in
const FEED_EDGE = 384 // the people finder's read, long edge

export const DIFFUSE_TOOLS = ['pencil', 'line', 'arc', 'circle']

// ── The curves : two-sided bands into the constraint image ───────────────────
const BAND_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 iAB;
layout(location = 1) in vec4 iL;
layout(location = 2) in vec4 iR;
uniform vec2 uFrame;
out vec2 vP;
flat out vec4 vAB;
flat out vec4 vL;
flat out vec3 vR;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  float hw = iL.w;
  vec2 ba = iAB.zw - iAB.xy;
  float L = length(ba);
  vec2 dx = L > 1e-6 ? ba / L : vec2(1.0, 0.0);
  vec2 dy = vec2(-dx.y, dx.x);
  vec2 P = (iAB.xy + iAB.zw) * 0.5 + dx * c.x * (L * 0.5 + hw * 1.5) + dy * c.y * hw * 1.5;
  vP = P;
  vAB = iAB;
  vL = iL;
  vR = iR.rgb;
  gl_Position = vec4(P / uFrame * 2.0, 0.0, 1.0);
}`

const BAND_FS = `#version 300 es
precision highp float;
in vec2 vP;
flat in vec4 vAB;
flat in vec4 vL;
flat in vec3 vR;
out vec4 o;
void main() {
  vec2 a = vAB.xy, ba = vAB.zw - a, pa = vP - a;
  float ll = dot(ba, ba);
  float L = sqrt(ll);
  float hw = vL.w;
  float t = ll > 0.0 ? dot(pa, ba) / ll : 0.0;
  // a little past each end, so the joints of a bending curve leave no gap for the
  // colors to leak through
  float e = L > 0.0 ? hw / L : 0.0;
  if (t < -e || t > 1.0 + e) discard;
  vec2 tn = L > 0.0 ? ba / L : vec2(1.0, 0.0);
  float s = dot(pa, vec2(-tn.y, tn.x));
  if (abs(s) > hw) discard;
  o = vec4(s >= 0.0 ? vL.rgb : vR, 1.0);
}`

// The curves found in the picture (the people's outline, the contour levels), drawn at
// the solve's size : a pixel on the line takes its side's color, the rest is left free.
// The contour levels are cut in the picture's OWN brightness range (uLo..uHi, read off
// the sidechain : contour()), not in 0..1 : a dark or flat picture (a drift field at
// 0..0.13, a dye field at 0.51..0.57) crossed no fixed step at all, the solve fell to
// the ground and the frame went black (Contour Field : 3 generations in 45 fully black).
// PICTURE COLORS take the picture's own color down to a floor under the palette's : a
// darker one is raised toward it (at most 3x, its hue kept), a near-black one is the
// palette's (dark pictures painted their curves near black).
const PIC_FS = `${FS_HEAD}
uniform sampler2D uSide, uMask;
uniform float uMode, uLevels, uHw, uSides, uAlong, uShift, uPicture, uT, uHasMask, uLo, uHi;
uniform vec2 uRes;
uniform vec3 uPal[4];
in vec2 vUV;
out vec4 o;
vec3 ramp(float x) {
  x = mod(x, 4.0);
  int a = int(floor(x));
  float f = smoothstep(0.0, 1.0, fract(x));
  return mix(uPal[a], uPal[(a + 1) % 4], f);
}
// (premultiplied, as the small grid contour() reads the range from : the picture as seen)
vec3 seenAt(vec2 uv) { vec4 c = texture(uSide, uv); return c.rgb * clamp(c.a, 0.0, 1.0); }
float lumaAt(vec2 uv) {
  vec2 d = 1.5 / uRes;
  vec3 c = seenAt(uv + vec2(d.x, d.y)) + seenAt(uv - vec2(d.x, d.y))
         + seenAt(uv + vec2(d.x, -d.y)) + seenAt(uv + vec2(-d.x, d.y));
  return dot(c * 0.25, vec3(0.299, 0.587, 0.114));
}
vec3 picAt(vec2 uv) {
  vec2 d = 2.0 / uRes;
  vec4 c = texture(uSide, uv + d) + texture(uSide, uv - d) + texture(uSide, uv + vec2(d.x, -d.y)) + texture(uSide, uv + vec2(-d.x, d.y));
  return c.rgb * 0.25;
}
float maskAt(vec2 uv) { return texture(uMask, vec2(uv.x, 1.0 - uv.y)).r; }
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 painted(vec3 c, vec2 uv) {
  if (uPicture <= 0.0) return c;
  vec3 p = picAt(uv);
  float lp = lum(p), fl = 0.6 * lum(c);
  if (lp < fl) {
    vec3 up = p * min(fl / max(lp, 1e-3), 3.0);
    p = mix(c, up, clamp(lp * 3.0 / max(fl, 1e-3), 0.0, 1.0));
  }
  return mix(c, p, uPicture);
}
float stepAt(vec2 uv, float N) { return floor(clamp((lumaAt(uv) - uLo) / max(uHi - uLo, 1e-3), 0.0, 0.9999) * N); }
void main() {
  vec2 uv = vUV;
  vec2 px = uHw / uRes;
  if (uMode < 0.5) {
    // the people : the edge of their mask, inside one color, outside the other
    if (uHasMask < 0.5) discard;
    bool inside = maskAt(uv) > 0.5;
    bool edge = false;
    for (int i = 0; i < 8; i++) {
      float an = float(i) * 0.7853982;
      if ((maskAt(uv + vec2(cos(an), sin(an)) * px) > 0.5) != inside) edge = true;
    }
    if (!edge) discard;
    float u = og_vnoise(uv * 2.2 + vec2(uT * 0.03, -uT * 0.021)) * 2.0 + og_vnoise(uv * 5.1 - uT * 0.05) * 0.6;
    vec3 inner = ramp(uShift + uAlong * 2.0 * u);
    vec3 outer = mix(inner, ramp(uShift + 1.0 + uAlong * 2.0 * u), uSides);
    vec3 c = inside ? inner : outer;
    o = vec4(painted(c, uv), 1.0);
  } else {
    // the contour levels of the picture : where its brightness crosses a step
    float N = max(2.0, uLevels);
    float k = stepAt(uv, N);
    float kn = k;
    bool edge = false;
    for (int i = 0; i < 4; i++) {
      vec2 d = i == 0 ? vec2(px.x, 0.0) : i == 1 ? vec2(-px.x, 0.0) : i == 2 ? vec2(0.0, px.y) : vec2(0.0, -px.y);
      float kk = stepAt(uv + d, N);
      if (kk != k) { edge = true; kn = kk; }
    }
    if (!edge) discard;
    float stp = 0.6 + 1.4 * uAlong;
    vec3 own = ramp(uShift + k * stp);
    vec3 other = ramp(uShift + kn * stp);
    vec3 c = mix(mix(own, other, 0.5), own, uSides);
    o = vec4(painted(c, uv), 1.0);
  }
}`

// One level down : a pixel holds a color if any of the four under it does (their mean).
const DOWN_FS = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D uC;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy) * 2;
  ivec2 m = textureSize(uC, 0) - 1;
  vec3 s = vec3(0.0);
  float n = 0.0;
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
    vec4 v = texelFetch(uC, min(c + ivec2(x, y), m), 0);
    if (v.a > 0.5) { s += v.rgb; n += 1.0; }
  }
  o = n > 0.0 ? vec4(s / n, 1.0) : vec4(0.0);
}`

// A level's starting field : the level above, stretched (or the ground, at the top).
const INIT_FS = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D uC, uUp;
uniform vec4 uG;
uniform float uTop;
in vec2 vUV;
out vec4 o;
void main() {
  vec4 c = texelFetch(uC, ivec2(gl_FragCoord.xy), 0);
  if (c.a > 0.5) { o = vec4(c.rgb, 1.0); return; }
  o = uTop > 0.5 ? uG : texture(uUp, vUV);
}`

// One relaxation : each free pixel the mean of its four neighbours, pulled toward the
// ground by uK (the screening, scaled to this level's spacing); the curves held.
const RELAX_FS = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D uC, uU;
uniform vec4 uG;
uniform float uK;
out vec4 o;
vec4 at(ivec2 c) { return texelFetch(uU, clamp(c, ivec2(0), textureSize(uU, 0) - 1), 0); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 k = texelFetch(uC, c, 0);
  if (k.a > 0.5) { o = vec4(k.rgb, 1.0); return; }
  vec4 s = at(c + ivec2(1, 0)) + at(c - ivec2(1, 0)) + at(c + ivec2(0, 1)) + at(c - ivec2(0, 1));
  o = (s + uK * uG) / (4.0 + uK);
}`

// LINGER : the field follows itself over time.
const EMA_FS = `#version 300 es
precision highp float;
uniform sampler2D uNew, uOld;
uniform float uK;
in vec2 vUV;
out vec4 o;
void main() { o = mix(texture(uOld, vUV), texture(uNew, vUV), uK); }`

// The picture : SOFTEN, then the finish.
const SHOW_FS = `${FS_HEAD}
uniform sampler2D uM;
uniform float uLod, uDark, uMatte, uBands, uGrain, uT, uLift, uFill;
uniform vec2 uTexel;
in vec2 vUV;
out vec4 fragColor;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 d = uTexel * exp2(uLod) * 0.5;
  vec4 c = (textureLod(uM, vUV + d, uLod) + textureLod(uM, vUV - d, uLod)
          + textureLod(uM, vUV + vec2(d.x, -d.y), uLod) + textureLod(uM, vUV + vec2(-d.x, d.y), uLod)) * 0.25;
  float a = clamp(c.a, 0.0, 1.0);
  vec3 rgb = a > 1e-4 ? max(c.rgb / a, 0.0) : vec3(0.0);
  rgb *= uLift;
  // MATTE : less color and no glare (the highlights bend over, a paper's finish)
  float l = dot(rgb, vec3(0.299, 0.587, 0.114));
  rgb = mix(rgb, vec3(l), 0.5 * uMatte);
  vec3 over = max(rgb - 0.42, 0.0);
  rgb = rgb - over + over / (1.0 + uMatte * 3.0 * over);
  // DARKNESS : the whole field sinks toward the ground, the mids first
  rgb = pow(max(rgb, 0.0), vec3(1.0 + 0.7 * uDark)) * (1.0 - 0.35 * uDark);
  // GRAIN : a fine moving tooth (half as strong on the dome, where the frame is enlarged)
  vec2 gp = floor(gl_FragCoord.xy);
  // (the grain's frame count wrapped : the hash's input stays under ~1.4e4, where it
  // keeps its precision; unwrapped it passed 1e5 in a minute and the grain turned to
  // a pattern. 241 frames : the same tooth comes back every ten seconds)
  float g = hash(gp + mod(floor(uT * 24.0), 241.0) * vec2(17.0, 41.0)) - 0.5;
  float gk = uGrain * (uFill > 0.5 ? 0.5 : 1.0);
  // BANDS : the gradient in steps (the grain breaks them a little)
  if (uBands > 0.0) {
    float n = floor(mix(24.0, 3.0, uBands));
    rgb = floor(rgb * n + 0.5 + g * gk * 0.3) / n;
  }
  rgb *= 1.0 + g * gk * 0.32;
  rgb += g * gk * 0.012;
  fragColor = vec4(clamp(rgb, 0.0, 1.0), a);
}`

// The sidechain read small (moving things, and the people finder : upright, over black).
const PACK_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uFlip;
in vec2 vUV;
out vec4 o;
vec3 tap(vec2 uv) { vec4 c = texture(uTex, uv); return c.rgb * clamp(c.a, 0.0, 1.0); }
void main() {
  vec2 uv = uFlip > 0.5 ? vec2(vUV.x, 1.0 - vUV.y) : vUV;
  vec3 c = tap(uv - uStep) + tap(uv + uStep) + tap(uv + vec2(uStep.x, -uStep.y)) + tap(uv + vec2(-uStep.x, uStep.y));
  o = vec4(clamp(c * 0.25, 0.0, 1.0), 1.0);
}`

/** A curve : points in frame units (x ±aspect/2, y ±0.5), and how it is colored. */
interface Curve {
  pts: Float32Array
  closed: boolean
  base: number // where on the palette it starts (0..4, the four colors in a ring)
  hw: number // the band's half width, frame heights
  seed: number
  fade?: Float32Array // 0..1 a point (a moving thing's tail dissolves)
  id?: number // the log entry that holds it (a drawn stroke)
  color?: Float32Array // the picture's color a point (moving things, PICTURE on)
}

interface Drawing { tool: number; base: number; hw: number; bend: number; pts: number[]; live: boolean; commit?: (e: HandGestureLog) => void }

interface Wanderer { seed: number; kind: number; base: number; ph: number; hx: number; hy: number }

interface Trail { pts: number[]; t: number[]; col: number[]; base: number; gone: number }

interface Level { w: number; h: number; C: Target; U: [Target, Target] }

const DEF_PAL: Array<[number, number, number]> = [[0.62, 0.5, 0.36], [0.22, 0.3, 0.36], [0.46, 0.2, 0.17], [0.38, 0.43, 0.36]]

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)

/** A stroke's points out of its tool : the pencil's own (smoothed), a line, an arc
 *  bowed by BEND, a circle (closed). */
function shapePoints(tool: number, raw: number[], bend: number): { pts: Float32Array; closed: boolean } | null {
  if (raw.length < 4) return null
  const x0 = raw[0], y0 = raw[1]
  const x1 = raw[raw.length - 2], y1 = raw[raw.length - 1]
  if (tool === 0) {
    // pencil : two rounds of corner cutting (a hand's jitter gone, its line kept)
    let p = raw.slice()
    if (p.length < 6) return { pts: Float32Array.from(p), closed: false }
    for (let r = 0; r < 2; r++) {
      const q: number[] = [p[0], p[1]]
      for (let i = 0; i + 3 < p.length; i += 2) {
        const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3]
        q.push(ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25, ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75)
      }
      q.push(p[p.length - 2], p[p.length - 1])
      p = q
      if (p.length > 4000) break
    }
    // (the cutting leaves points 0.6 of a solve pixel apart : the curve is kept with points
    // at least PENCIL_GAP apart, so a stroke across the frame's height takes about 570
    // segments, not 1,140 : about twenty of those filled the old 24,000 and every
    // stroke after them, the one being drawn first, was left out of the picture)
    const out: number[] = [p[0], p[1]]
    for (let i = 2; i + 1 < p.length - 2; i += 2) {
      if (Math.hypot(p[i] - out[out.length - 2], p[i + 1] - out[out.length - 1]) >= PENCIL_GAP) out.push(p[i], p[i + 1])
    }
    out.push(p[p.length - 2], p[p.length - 1])
    return { pts: Float32Array.from(out), closed: false }
  }
  const L = Math.hypot(x1 - x0, y1 - y0)
  if (tool === 3) {
    // circle : the press is its center, the release its radius
    if (L < 0.004) return null
    const n = Math.max(24, Math.min(160, Math.round(L * 400)))
    const out = new Float32Array(n * 2)
    const a0 = Math.atan2(y1 - y0, x1 - x0)
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2
      out[i * 2] = x0 + Math.cos(a) * L
      out[i * 2 + 1] = y0 + Math.sin(a) * L
    }
    return { pts: out, closed: true }
  }
  if (L < 0.004) return null
  const n = Math.max(8, Math.min(96, Math.round(L * 120)))
  const out = new Float32Array((n + 1) * 2)
  // (a line keeps points along it : DRIFT bends it like the rest)
  const nx = -(y1 - y0) / L, ny = (x1 - x0) / L
  const sag = tool === 2 ? bend * 0.5 * L : 0
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const s = tool === 2 ? Math.sin(t * Math.PI) * sag : 0
    out[i * 2] = x0 + (x1 - x0) * t + nx * s
    out[i * 2 + 1] = y0 + (y1 - y0) * t + ny * s
  }
  return { pts: out, closed: false }
}

/** A fingerprint of a read frame : the same picture again is not looked at twice. */
function fingerprint(g: Uint8Array): number {
  let h = 2166136261
  for (let i = 0; i < g.length; i += 97) h = Math.imul(h ^ g[i], 16777619)
  return h >>> 0
}

export class DiffusionSource implements NativeGenerator {
  private g: EngineGL
  private bandP: Prog
  private picP: Prog
  private downP: Prog
  private initP: Prog
  private relaxP: Prog
  private emaP: Prog
  private showP: Prog
  private packP: Prog
  private bandVao: WebGLVertexArrayObject
  private bandBuf: WebGLBuffer
  private inst = new Float32Array(MAX_SEGS * STRIDE)
  private nInst = 0
  private levels: Level[] = []
  private rows = 0
  private M: [WebGLTexture, WebGLTexture] | null = null
  private MF: [WebGLFramebuffer, WebGLFramebuffer] | null = null
  private mLevels = 1
  private mi = 0
  private mFresh = true
  private blankTex: WebGLTexture | null = null
  private clock = new SlotClock()
  private inputs: Record<string, number | number[]> = {}
  private side: WebGLTexture | null = null
  private clearE = new Edge()
  private seedE = new Edge()
  private cleared = false
  private reseedNow = false
  private frame: [number, number] = [1, 1]
  private T = 0 // the curves' own time (SPEED integrated)
  private shift = 0 // the palette's wander (BREATHE integrated)
  private grainT = 0
  private rngS = Math.floor(Math.random() * 2147483646) + 1
  // drawn
  private logged: Curve[] = []
  private pending: Curve[] = [] // drawn and committed, until the log brings them back
  private live: Curve[] = [] // pinch strokes (not logged)
  private drawing = new Map<number, Drawing>()
  private rawOps: readonly HandGestureLog[] | undefined = undefined
  private pendingOps: readonly HandGestureLog[] | null = null
  private logN = 0
  private turn = 0 // the next stroke's color, in turn
  // wandering
  private wanderers: Wanderer[] = []
  // moving things
  private player = new SynthPlayer()
  private read: GridReadback | null = null
  private cur = new Uint8Array(GRID * GRID)
  private prev = new Uint8Array(GRID * GRID)
  private rgba = new Uint8Array(GRID * GRID * 4)
  private haveGrid = false
  private lastGridAt = 0
  private trails = new Map<number, Trail>()
  // people
  private client: FinderClient | null = null
  private pread: GridReadback | null = null
  private maskTex: WebGLTexture | null = null
  private maskW = 0
  private maskH = 0
  private hasMask = false
  private nextPollAt = 0
  private lastHash = -1
  private sameLooks = 0
  private hasResult = false
  private foundAt = -1e9 // when the picture last gave curves (people, moving things, contours)
  // the contours' brightness range, read off the sidechain (contour())
  private lvLo = 0
  private lvHi = 1
  private lvFresh = true
  private lvOk = false
  private lvHist = new Uint32Array(256)

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    gl.getExtension('EXT_color_buffer_float')
    const g = (this.g = new EngineGL(gl, 'diffusion'))
    this.bandP = g.prog(BAND_FS, BAND_VS)
    this.picP = g.prog(PIC_FS)
    this.downP = g.prog(DOWN_FS)
    this.initP = g.prog(INIT_FS)
    this.relaxP = g.prog(RELAX_FS)
    this.emaP = g.prog(EMA_FS)
    this.showP = g.prog(SHOW_FS)
    this.packP = g.prog(PACK_FS, VS)
    this.bandVao = gl.createVertexArray()!
    gl.bindVertexArray(this.bandVao)
    this.bandBuf = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bandBuf)
    gl.bufferData(gl.ARRAY_BUFFER, this.inst.byteLength, gl.DYNAMIC_DRAW)
    const b = STRIDE * 4
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, b, 0); gl.vertexAttribDivisor(0, 1)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, b, 16); gl.vertexAttribDivisor(1, 1)
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, b, 32); gl.vertexAttribDivisor(2, 1)
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
  }

  private rand(): number {
    this.rngS = (this.rngS * 16807) % 2147483647
    return (this.rngS - 1) / 2147483646
  }

  // ── Inputs ────────────────────────────────────────────────────────────────
  update(inputs: Record<string, number | number[]>): void {
    this.inputs = { ...inputs }
    if (this.clearE.fired(num(inputs, 'clear', 0))) this.cleared = true
    if (this.seedE.fired(num(inputs, 'reseed', 0))) this.reseedNow = true
  }

  setInput(name: string, value: number | number[]): void {
    this.inputs[name] = value
    if (typeof value !== 'number') return
    if (name === 'clear' && this.clearE.fired(value)) this.cleared = true
    if (name === 'reseed' && this.seedE.fired(value)) this.reseedNow = true
  }

  feed(_audio: WebGLTexture | null, side: WebGLTexture | null): void {
    this.side = side
  }

  handOps(ops: readonly HandGestureLog[] | undefined): void {
    if (ops === this.rawOps) return
    this.rawOps = ops
    this.pendingOps = ops ?? []
  }

  event(name: string): void {
    if (name === 'clear') this.cleared = true
    else if (name === 'reseed') this.reseedNow = true
  }

  private tool(): number {
    return Math.max(0, Math.min(3, Math.round(num(this.inputs, 'tool', 0))))
  }

  pointerHint(): string {
    return `drag : draw a ${DIFFUSE_TOOLS[this.tool()]} of color`
  }

  status(): string {
    const n = this.logged.length + this.pending.length + this.live.length
    return `${n} stroke${n === 1 ? '' : 's'}`
  }

  // ── Drawing ───────────────────────────────────────────────────────────────
  private halfWidth(): number {
    const wd = clamp01(num(this.inputs, 'width', 0.1))
    return 0.05 * wd * wd
  }

  private nextBase(): number {
    const pick = Math.round(num(this.inputs, 'colorPick', 0))
    if (pick >= 1 && pick <= 4) return pick - 1
    const b = this.turn % 4
    this.turn++
    return b
  }

  pointer(ev: SourcePointer): void {
    const x = (ev.u - 0.5) * this.frame[0], y = (ev.v - 0.5) * this.frame[1]
    if (ev.phase === 'down') {
      this.drawing.set(ev.pid, {
        tool: this.tool(), base: this.nextBase(), hw: this.halfWidth(), bend: Math.max(-1, Math.min(1, num(this.inputs, 'bend', 0.5))),
        pts: [x, y], live: !ev.commit, commit: ev.commit
      })
      return
    }
    const d = this.drawing.get(ev.pid)
    if (!d) return
    if (ev.phase === 'move') {
      if (d.tool === 0) {
        const lx = d.pts[d.pts.length - 2], ly = d.pts[d.pts.length - 1]
        if (Math.hypot(x - lx, y - ly) > 0.0035 && d.pts.length < 4000) d.pts.push(x, y)
      } else {
        d.pts.length = 2
        d.pts.push(x, y)
      }
      return
    }
    this.drawing.delete(ev.pid)
    if (ev.phase === 'cancel') return
    // (the release carries where the press was : the last move is the end)
    const sh = shapePoints(d.tool, d.pts, d.bend)
    if (!sh) return
    const c: Curve = { pts: sh.pts, closed: sh.closed, base: d.base, hw: d.hw, seed: this.rand() * 40 }
    if (d.live || !d.commit) {
      this.live.push(c)
      while (this.live.length > LIVE_MAX) this.live.shift()
      return
    }
    // logged : the tool, the colors and the width it was drawn with, then its points
    // (a pencil's points thinned to what it needs)
    this.logN++
    c.id = this.logN
    const ev2: number[] = [LOG_V, d.tool, d.base, d.hw, d.bend, Math.round(c.seed * 1000) / 1000]
    const keep = d.tool === 0 ? d.pts : d.pts.slice(0, 2).concat(d.pts.slice(-2))
    for (const v of keep) ev2.push(Math.round(v * 10000) / 10000)
    this.pending.push(c)
    d.commit({ k: 'stroke', id: this.logN, ev: ev2 })
  }

  /** A log from the session (or an undo, or our own stroke coming back) : the drawn
   *  curves rebuilt from it (only points : cheap whatever its length). */
  private replay(ops: readonly HandGestureLog[]): void {
    const curves: Curve[] = []
    const ids = new Set<number>()
    let maxId = 0
    for (const op of ops) {
      if (op.k !== 'stroke' || op.ev.length < 10 || op.ev[0] !== LOG_V) continue
      const e = op.ev
      ids.add(op.id)
      maxId = Math.max(maxId, op.id)
      // (a session file is read as it is : one number that is not a number would carry
      // NaN into the relaxation, and the whole field with it)
      const pts = e.slice(6)
      if (!pts.every(Number.isFinite)) continue
      const fin = (x: number, d: number): number => (Number.isFinite(x) ? x : d)
      const sh = shapePoints(Math.round(fin(e[1], 0)), pts, fin(e[4], 0.5))
      if (!sh) continue
      curves.push({ pts: sh.pts, closed: sh.closed, base: fin(e[2], 0), hw: Math.max(0, Math.min(0.05, fin(e[3], 0.0005))), seed: fin(e[5], 0), id: op.id })
    }
    this.logged = curves
    this.pending = this.pending.filter((c) => !ids.has(c.id ?? -1) && (c.id ?? 0) > maxId)
    this.logN = Math.max(this.logN, maxId)
    // a new empty log (Generate's blank page) : the live strokes go too
    if (!ops.length && this.rawOps !== undefined) { this.live = []; this.pending = [] }
  }

  // ── Wandering curves ──────────────────────────────────────────────────────
  private wanderStep(): void {
    const want = Math.max(0, Math.min(10, Math.round(num(this.inputs, 'count', 4))))
    if (this.reseedNow) this.wanderers.length = 0
    while (this.wanderers.length < want) {
      const n = this.wanderers.length
      // each its own home, spread round the middle (golden angle), so a few never bunch up
      const a = n * 2.39996 + this.rand() * 0.6, r = n === 0 ? 0.05 : 0.14 + 0.1 * this.rand()
      this.wanderers.push({ seed: this.rand() * 40, kind: n % 3, base: n % 4, ph: this.rand() * 6.283, hx: Math.cos(a) * r, hy: Math.sin(a) * r })
    }
    if (this.wanderers.length > want) this.wanderers.length = want
  }

  private wanderCurve(w: Wanderer): Curve {
    const T = this.T, s = w.seed
    const fx = this.frame[0]
    // (kept in the middle : on the dome the frame's edge is the bent rim)
    const reach = domeFill() > 0 ? 0.22 : 0.3
    const home = domeFill() > 0 ? 0.7 : 1
    const cx = w.hx * fx * home + Math.sin(T * 0.13 + s) * reach * fx * 0.5 + Math.sin(T * 0.071 + s * 2.1) * 0.05
    const cy = w.hy * home + Math.cos(T * 0.11 + s * 1.7) * reach * 0.5
    const r = 0.1 + 0.1 * (0.5 + 0.5 * Math.sin(s * 3.3)) + 0.03 * Math.sin(T * 0.23 + s)
    let pts: Float32Array
    let closed = false
    if (w.kind === 0) {
      // a soft loop, breathing
      const n = 64
      pts = new Float32Array(n * 2)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2
        const rr = r * (1 + 0.3 * Math.sin(2 * a + T * 0.37 + s) + 0.16 * Math.sin(3 * a - T * 0.29 + s * 2.3))
        pts[i * 2] = cx + Math.cos(a) * rr
        pts[i * 2 + 1] = cy + Math.sin(a) * rr
      }
      closed = true
    } else if (w.kind === 1) {
      // an arc, turning
      const n = 48
      pts = new Float32Array(n * 2)
      const a0 = T * 0.09 + s * 2, span = Math.PI * (0.7 + 0.5 * (0.5 + 0.5 * Math.sin(s * 5.1 + T * 0.05)))
      const R = r * 1.6
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / (n - 1)) * span
        pts[i * 2] = cx + Math.cos(a) * R
        pts[i * 2 + 1] = cy + Math.sin(a) * R
      }
    } else {
      // a line with a slow bow in it
      const n = 40
      pts = new Float32Array(n * 2)
      const ang = s * 1.3 + T * 0.05
      const dx = Math.cos(ang), dy = Math.sin(ang)
      const L = 0.22 + 0.1 * Math.sin(s * 2.7)
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1) * 2 - 1
        const bow = Math.sin((t + 1) * Math.PI * 0.5) * 0.07 * Math.sin(T * 0.31 + s)
        pts[i * 2] = cx + dx * t * L - dy * bow
        pts[i * 2 + 1] = cy + dy * t * L + dx * bow
      }
    }
    return { pts, closed, base: w.base, hw: this.halfWidth(), seed: s }
  }

  // ── The sidechain, read small ─────────────────────────────────────────────
  private readSide(nowMs: number): boolean {
    const g = this.g, gl = g.gl
    if (!this.side) return false
    if (!this.read) this.read = new GridReadback(gl)
    const got = this.read.takeLatest()
    if (got) {
      this.prev.set(this.cur)
      for (let y = 0; y < GRID; y++) {
        const src = (GRID - 1 - y) * GRID * 4
        const dst = y * GRID
        for (let x = 0; x < GRID; x++) {
          const i = src + x * 4
          this.cur[dst + x] = (got.grid[i] * 77 + got.grid[i + 1] * 150 + got.grid[i + 2] * 29) >> 8
        }
      }
      this.rgba.set(got.grid)
      if (!this.haveGrid) this.prev.set(this.cur)
      this.haveGrid = true
    }
    if (nowMs - this.lastGridAt > 30) {
      this.lastGridAt = nowMs
      this.packP.use().f2('uStep', 0.25 / GRID, 0.25 / GRID).f1('uFlip', 0)
      this.read.kick(GRID, GRID, this.side, this.packP.p, this.packP.u('uTex'), g.vao, false)
    }
    return !!got
  }

  /** The contour levels' range : the sidechain's own brightness, 5th to 95th
   *  percentile of the small grid, followed over about a second (the level lines
   *  never jump), widened to at least 0.04. Measured on Contour Field before : its
   *  sidechains spanned 0..0.13 (a drift field), 0.51..0.57 (a dye field) or less,
   *  inside one fixed step of four to seven, and drew no line. A picture flatter than
   *  0.015 gives no contours : the wandering curves stand in (render()). */
  private contour(dt: number, nowMs: number): void {
    if (!this.side) { this.lvOk = false; return }
    if (!this.readSide(nowMs)) return
    const H = this.lvHist
    H.fill(0)
    const n = GRID * GRID
    for (let i = 0; i < n; i++) H[this.cur[i]]++
    let acc = 0, lo = -1, hi = 255
    for (let v = 0; v < 256; v++) {
      acc += H[v]
      if (lo < 0 && acc >= n * 0.05) lo = v
      if (acc >= n * 0.95) { hi = v; break }
    }
    let a = lo / 255, b = hi / 255
    this.lvOk = b - a >= 0.015
    if (!this.lvOk) return
    this.foundAt = nowMs
    const MIN = 0.04
    if (b - a < MIN) {
      const m = Math.min(1 - MIN / 2, Math.max(MIN / 2, (a + b) / 2))
      a = m - MIN / 2
      b = m + MIN / 2
    }
    // (a range that left the one followed altogether, a new picture : taken at once)
    const k = this.lvFresh || a > this.lvHi || b < this.lvLo ? 1 : 1 - Math.exp(-Math.max(0, dt) / 1.2)
    this.lvFresh = false
    this.lvLo += (a - this.lvLo) * k
    this.lvHi += (b - this.lvHi) * k
  }

  /** The moving things of the sidechain layer : each one leaves a path, a curve that
   *  dissolves from its tail (the Synth's finder and tracker, its own instance). */
  private thingsStep(dt: number, nowMs: number): void {
    const life = 0.3 + 5.7 * Math.pow(clamp01(num(this.inputs, 'trail', 0.4)), 1.5)
    const fresh = this.readSide(nowMs)
    if (fresh) {
      const cfg = { ...defaultSynth(), on: true, sens: clamp01(num(this.inputs, 'sens', 0.9)), grid: 'free' as const, voices: 'poly' as const, slide: false }
      const table = new Float32Array([110, 220, 440, 880])
      this.player.step({
        cur: this.cur, prev: this.prev, rgba: this.rgba, fresh: false, dt: Math.max(dt, 1 / 60), nowMs, cfg, table,
        aspect: this.frame[0] / this.frame[1], radial: (x, y) => Math.hypot(x - 0.5, y - 0.5) * 2, beats: 0, bpm: 120, bar: 4, mod: () => undefined
      })
      const seen = new Set<number>()
      for (const t of this.player.playingThings('height', (x, y) => Math.hypot(x - 0.5, y - 0.5) * 2)) {
        seen.add(t.id)
        const x = (t.x - 0.5) * this.frame[0], y = (0.5 - t.y) * this.frame[1]
        let tr = this.trails.get(t.id)
        if (!tr) { tr = { pts: [], t: [], col: [], base: (t.id * 1.618) % 4, gone: -1 }; this.trails.set(t.id, tr) }
        tr.gone = -1
        const n = tr.pts.length
        if (n === 0 || Math.hypot(x - tr.pts[n - 2], y - tr.pts[n - 1]) > 0.004) {
          tr.pts.push(x, y)
          tr.t.push(this.T)
          const gx = Math.max(0, Math.min(GRID - 1, Math.round(t.x * (GRID - 1))))
          const gy = Math.max(0, Math.min(GRID - 1, Math.round((1 - t.y) * (GRID - 1))))
          const i = (gy * GRID + gx) * 4
          tr.col.push(this.rgba[i] / 255, this.rgba[i + 1] / 255, this.rgba[i + 2] / 255)
        }
      }
      for (const [id, tr] of this.trails) if (!seen.has(id) && tr.gone < 0) tr.gone = this.T
    }
    // the paths' tails go
    for (const [id, tr] of this.trails) {
      let drop = 0
      while (drop < tr.t.length && this.T - tr.t[drop] > life) drop++
      if (drop) { tr.pts.splice(0, drop * 2); tr.t.splice(0, drop); tr.col.splice(0, drop * 3) }
      if (tr.t.length < 2 && (tr.gone >= 0 || tr.t.length === 0)) this.trails.delete(id)
    }
  }

  private trailCurves(): Curve[] {
    const life = 0.3 + 5.7 * Math.pow(clamp01(num(this.inputs, 'trail', 0.4)), 1.5)
    const out: Curve[] = []
    const hw = this.halfWidth()
    for (const [id, tr] of this.trails) {
      const n = tr.t.length
      if (n < 2) continue
      const fade = new Float32Array(n)
      for (let i = 0; i < n; i++) fade[i] = clamp01(1 - (this.T - tr.t[i]) / life) * clamp01((this.T - tr.t[0]) * 4 + 0.25)
      out.push({ pts: Float32Array.from(tr.pts), closed: false, base: tr.base, hw, seed: id * 0.37, fade, color: Float32Array.from(tr.col) })
    }
    return out
  }

  // ── The people in the sidechain layer (the Silhouette effect's finder) ────
  private peopleStep(now: number): void {
    const gl = this.g.gl
    if (!this.side) { this.hasMask = false; return }
    const c = this.client ?? (this.client = silhouetteFinder.join())
    c.people = Math.max(1, Math.min(4, Math.round(num(this.inputs, 'people', 2))))
    const cw = this.w, ch = this.h
    const fw = cw >= ch ? FEED_EDGE : Math.max(16, Math.round((FEED_EDGE * cw) / ch))
    const fh = cw >= ch ? Math.max(16, Math.round((FEED_EDGE * ch) / cw)) : FEED_EDGE
    if (!this.pread) this.pread = new GridReadback(gl, 3)
    const read = this.pread
    if (silhouetteFinder.mayPost(c, now, now >= this.nextPollAt)) {
      const got = read.takeLatest()
      if (got && got.w === fw && got.h === fh) {
        const hsh = fingerprint(got.grid)
        this.sameLooks = this.hasResult && hsh === this.lastHash ? this.sameLooks + 1 : 0
        if (this.sameLooks >= 3) {
          this.nextPollAt = now + 150
          c.served = now
        } else {
          this.lastHash = hsh
          silhouetteFinder.post(c, new ImageData(new Uint8ClampedArray(got.grid), fw, fh), now)
          this.nextPollAt = now + 1000 / 30 - 4
        }
      }
    }
    // the newest look : the mask
    const r = c.result
    if (r) {
      c.result = null
      this.hasResult = true
      if (!r.mask) this.hasMask = false
      else {
        if (!this.maskTex) {
          const t = gl.createTexture()!
          gl.bindTexture(gl.TEXTURE_2D, t)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
          this.maskTex = t
        }
        gl.bindTexture(gl.TEXTURE_2D, this.maskTex)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
        if (r.w !== this.maskW || r.h !== this.maskH) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, r.w, r.h, 0, gl.RED, gl.UNSIGNED_BYTE, r.mask)
          this.maskW = r.w
          this.maskH = r.h
        } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, r.w, r.h, gl.RED, gl.UNSIGNED_BYTE, r.mask)
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
        gl.bindTexture(gl.TEXTURE_2D, null)
        this.hasMask = true
      }
    }
    if (!silhouetteFinder.running) return // no readback before the model can take it
    if (read.full) read.dropInFlight()
    this.packP.use().f2('uStep', 0.25 / fw, 0.25 / fh).f1('uFlip', 1)
    read.kick(fw, fh, this.side, this.packP.p, this.packP.u('uTex'), this.g.vao, false)
  }

  // ── The solve ─────────────────────────────────────────────────────────────
  private ensure(rows: number): void {
    if (this.levels.length && this.rows === rows && this.M) return
    const g = this.g, gl = g.gl
    this.freeLevels()
    this.rows = rows
    let lh = rows
    let lw = Math.max(8, Math.round((rows * this.w) / Math.max(1, this.h)))
    for (;;) {
      this.levels.push({ w: lw, h: lh, C: g.target(lw, lh, { half: 'rgba' }), U: [g.target(lw, lh, { half: 'rgba', linear: true }), g.target(lw, lh, { half: 'rgba', linear: true })] })
      if (Math.min(lw, lh) <= MIN_LEVEL) break
      lw = Math.ceil(lw / 2)
      lh = Math.ceil(lh / 2)
    }
    const L0 = this.levels[0]
    this.mLevels = Math.floor(Math.log2(Math.max(L0.w, L0.h))) + 1
    const mk = (): [WebGLTexture, WebGLFramebuffer] => {
      const t = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texStorage2D(gl.TEXTURE_2D, this.mLevels, gl.RGBA16F, L0.w, L0.h)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      const f = gl.createFramebuffer()!
      gl.bindFramebuffer(gl.FRAMEBUFFER, f)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.bindTexture(gl.TEXTURE_2D, null)
      return [t, f]
    }
    const a = mk(), b = mk()
    this.M = [a[0], b[0]]
    this.MF = [a[1], b[1]]
    this.mFresh = true
  }

  private freeLevels(): void {
    const g = this.g, gl = g.gl
    for (const L of this.levels) { g.freeTarget(L.C); g.freeTarget(L.U[0]); g.freeTarget(L.U[1]) }
    this.levels = []
    if (this.M) for (const t of this.M) gl.deleteTexture(t)
    if (this.MF) for (const f of this.MF) gl.deleteFramebuffer(f)
    this.M = null
    this.MF = null
  }

  private blank(): WebGLTexture {
    if (this.blankTex) return this.blankTex
    const gl = this.g.gl
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]))
    gl.bindTexture(gl.TEXTURE_2D, null)
    this.blankTex = t
    return t
  }

  /** The palette ring (as the shaders' ramp()). */
  private ramp(pal: number[], x: number, out: number[], o: number): void {
    x = ((x % 4) + 4) % 4
    const a = Math.floor(x), f0 = x - a
    const f = f0 * f0 * (3 - 2 * f0)
    const b = (a + 1) % 4
    for (let k = 0; k < 3; k++) out[o + k] = pal[a * 3 + k] * (1 - f) + pal[b * 3 + k] * f
  }

  /** A curve's segments into the instance buffer, colored, swaying by DRIFT. */
  private emit(c: Curve, pal: number[], ground: number[], drift: number, sides: number, along: number, picture: number, px: number): void {
    const P = c.pts
    const n = P.length >> 1
    if (n < 2) return
    const hw = Math.max(1.25 * px, c.hw)
    const T = this.T
    const segs = c.closed ? n : n - 1
    const tmp = [0, 0, 0, 0, 0, 0]
    const at = (i: number): [number, number] => {
      const x = P[i * 2], y = P[i * 2 + 1]
      if (drift <= 0) return [x, y]
      const s = c.seed
      return [x + drift * 0.03 * Math.sin(y * 3.1 + T * 0.37 + s), y + drift * 0.03 * Math.cos(x * 2.7 + T * 0.29 + s * 1.3)]
    }
    let [ax, ay] = at(0)
    for (let i = 0; i < segs; i++) {
      if (this.nInst >= MAX_SEGS) return
      const j = (i + 1) % n
      const [bx, by] = at(j)
      const u0 = (i + 0.5) / segs
      // (round a closed curve and back : no seam where it meets itself)
      const u = c.closed ? 1 - Math.abs(2 * u0 - 1) : u0
      const x = this.shift + c.base + along * 2 * u
      this.ramp(pal, x, tmp, 0)
      this.ramp(pal, x + 1, tmp, 3)
      let lr = tmp[0], lg = tmp[1], lb = tmp[2]
      let rr = lr + (tmp[3] - lr) * sides, rg = lg + (tmp[4] - lg) * sides, rb = lb + (tmp[5] - lb) * sides
      if (c.color && picture > 0) {
        const k = i * 3
        let pr = c.color[k], pg = c.color[k + 1], pb = c.color[k + 2]
        // the picture's color down to a floor under the palette's (as PIC_FS painted())
        const lp = pr * 0.299 + pg * 0.587 + pb * 0.114
        const fl = 0.6 * (lr * 0.299 + lg * 0.587 + lb * 0.114)
        if (lp < fl) {
          const up = Math.min(fl / Math.max(lp, 1e-3), 3)
          const w = Math.min(1, (lp * 3) / Math.max(fl, 1e-3))
          pr = lr + (pr * up - lr) * w; pg = lg + (pg * up - lg) * w; pb = lb + (pb * up - lb) * w
        }
        lr += (pr - lr) * picture; lg += (pg - lg) * picture; lb += (pb - lb) * picture
        rr += (pr - rr) * picture; rg += (pg - rg) * picture; rb += (pb - rb) * picture
      }
      if (c.fade) {
        const f = (c.fade[i] + c.fade[j]) * 0.5
        lr = ground[0] + (lr - ground[0]) * f; lg = ground[1] + (lg - ground[1]) * f; lb = ground[2] + (lb - ground[2]) * f
        rr = ground[0] + (rr - ground[0]) * f; rg = ground[1] + (rg - ground[1]) * f; rb = ground[2] + (rb - ground[2]) * f
      }
      const o = this.nInst * STRIDE
      const I = this.inst
      I[o] = ax; I[o + 1] = ay; I[o + 2] = bx; I[o + 3] = by
      I[o + 4] = lr; I[o + 5] = lg; I[o + 6] = lb; I[o + 7] = hw
      I[o + 8] = rr; I[o + 9] = rg; I[o + 10] = rb; I[o + 11] = 0
      this.nInst++
      ax = bx; ay = by
    }
  }

  render(targetFbo: WebGLFramebuffer, clockSec: number): void {
    const g = this.g
    const gl = g.gl
    if (!g.ok) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo)
      gl.viewport(0, 0, this.w, this.h)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return
    }
    const I = this.inputs
    const fill = domeFill() > 0
    this.frame = [fill ? 1 : this.w / Math.max(1, this.h), 1]
    const rows = ROWS[Math.max(0, Math.min(2, Math.round(num(I, 'detail', 1))))]
    // (never more rows than the picture has)
    this.ensure(Math.min(rows, this.h))
    const dt = this.clock.tick(clockSec)
    const nowMs = performance.now()
    if (this.pendingOps) { const o = this.pendingOps; this.pendingOps = null; this.replay(o) }
    if (this.cleared) {
      this.cleared = false
      this.live = []
      this.pending = []
      this.trails.clear()
    }
    const speed = 0.05 + 1.4 * Math.pow(clamp01(num(I, 'speed', 0.3)), 1.5)
    this.T += dt * speed
    if (this.T >= 100000) {
      // (wrapped : the paths' point times with it, or their tails would stay a day)
      this.T -= 100000
      for (const tr of this.trails.values()) for (let i = 0; i < tr.t.length; i++) tr.t[i] -= 100000
    }
    this.shift = (this.shift + dt * 0.25 * Math.pow(clamp01(num(I, 'breathe', 0.15)), 1.5)) % 4
    this.grainT = (this.grainT + dt) % 1000

    // ── the curves ──
    const mode = Math.max(0, Math.min(4, Math.round(num(I, 'curves', 1))))
    this.wanderStep()
    this.reseedNow = false
    if (mode === 3 && dt > 0) this.thingsStep(dt, nowMs)
    else if (mode !== 3 && this.trails.size) this.trails.clear()
    if (mode === 2) this.peopleStep(nowMs)
    if (mode === 4) this.contour(dt, nowMs)
    else this.lvFresh = true

    const pal: number[] = []
    for (let i = 0; i < 4; i++) pal.push(...col(I, `color${i + 1}`, DEF_PAL[i]))
    const gr = col(I, 'ground', [0.018, 0.018, 0.022])
    const ga = clamp01(num(I, 'groundOp', 1))
    const sides = clamp01(num(I, 'sides', 0.55))
    const along = clamp01(num(I, 'along', 0.4))
    const picture = clamp01(num(I, 'picture', 0))
    const drift = clamp01(num(I, 'drift', 0.25))
    const lift = 1 + 0.8 * clamp01(num(I, 'audio', 0)) * audioBus.feature('level')
    const L0 = this.levels[0]
    const px = 1 / L0.h
    this.nInst = 0
    const trails = mode === 3 ? this.trailCurves() : []
    // (the paths count once they give a field something to hold, by how much of
    // them is not yet dissolved : seven short new trails, 48 segments in all, or
    // ten mostly faded ones (curves at 0.06 brightness) left Gradient Wake a black
    // frame)
    let trailSegs = 0
    for (const c of trails) {
      const n = c.pts.length >> 1
      if (!c.fade) { trailSegs += Math.max(0, n - 1); continue }
      for (let i = 1; i < n; i++) trailSegs += (c.fade[i - 1] + c.fade[i]) * 0.5
    }
    if ((mode === 2 && this.hasMask) || (trails.length >= 2 && trailSegs >= MIN_TRAIL_SEGS)) this.foundAt = nowMs
    // until the picture gives curves (no sidechain, nobody found, nothing moving for
    // 2 s, a single path, a picture too flat for contours), the wandering curves stand
    // in : never a dead black frame
    const standIn = (mode === 2 || mode === 3 || mode === 4) && nowMs - this.foundAt > 2000
    if (mode === 1 || standIn) for (const w of this.wanderers) this.emit(this.wanderCurve(w), pal, gr, 0, sides, along, picture, px)
    for (const c of trails) this.emit(c, pal, gr, 0, sides, along, picture, px)
    for (const c of this.logged) this.emit(c, pal, gr, drift, sides, along, 0, px)
    for (const c of this.pending) this.emit(c, pal, gr, drift, sides, along, 0, px)
    for (const c of this.live) this.emit(c, pal, gr, drift, sides, along, 0, px)
    for (const d of this.drawing.values()) {
      const sh = shapePoints(d.tool, d.tool === 0 ? d.pts : d.pts.length >= 4 ? d.pts : [], d.bend)
      if (sh) this.emit({ pts: sh.pts, closed: sh.closed, base: d.base, hw: d.hw, seed: 0 }, pal, gr, 0, sides, along, 0, px)
    }

    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    // the constraint image : nothing fixed, then the picture's curves, then the drawn ones
    gl.bindFramebuffer(gl.FRAMEBUFFER, L0.C.fbo)
    gl.viewport(0, 0, L0.w, L0.h)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const palF = new Float32Array(pal)
    const bandHwPx = Math.max(1.25, this.halfWidth() / px)
    if ((mode === 2 && this.hasMask) || (mode === 4 && this.side && this.lvOk)) {
      const p = this.picP
      p.use().i1('uSide', 0).i1('uMask', 1).f2('RENDERSIZE', L0.w, L0.h).f2('uRes', L0.w, L0.h)
        .f1('uMode', mode === 2 ? 0 : 1).f1('uLevels', Math.round(Math.max(2, Math.min(12, num(I, 'levels', 5)))))
        .f1('uHw', bandHwPx).f1('uSides', sides).f1('uAlong', along).f1('uShift', this.shift).f1('uPicture', picture)
        .f1('uT', this.T).f1('uHasMask', this.hasMask ? 1 : 0).f1('uLo', this.lvLo).f1('uHi', this.lvHi)
      gl.uniform3fv(p.u('uPal'), palF)
      g.bind(0, this.side ?? this.blank())
      g.bind(1, this.maskTex ?? this.blank())
      g.draw(L0.C.fbo, L0.w, L0.h)
    }
    if (this.nInst > 0) {
      gl.bindVertexArray(this.bandVao)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bandBuf)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.inst, 0, this.nInst * STRIDE)
      gl.bindBuffer(gl.ARRAY_BUFFER, null)
      this.bandP.use().f2('uFrame', this.frame[0], this.frame[1])
      gl.bindFramebuffer(gl.FRAMEBUFFER, L0.C.fbo)
      gl.viewport(0, 0, L0.w, L0.h)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nInst)
      gl.bindVertexArray(null)
    }
    // the pyramid of constraints
    this.downP.use().i1('uC', 0)
    for (let i = 1; i < this.levels.length; i++) {
      g.bind(0, this.levels[i - 1].C.tex)
      g.draw(this.levels[i].C.fbo, this.levels[i].w, this.levels[i].h)
    }
    // the ground the field falls back to (premultiplied), and how hard it pulls :
    // REACH is how far a color travels, in frame heights
    const G: [number, number, number, number] = [gr[0] * ga, gr[1] * ga, gr[2] * ga, ga]
    const reach = clamp01(num(I, 'reach', 0.55))
    const ell = reach >= 0.995 ? 0 : 0.02 * Math.pow(60, reach)
    const k0 = ell > 0 ? (px / ell) * (px / ell) : 0
    // coarse to fine
    let below: Target | null = null
    for (let i = this.levels.length - 1; i >= 0; i--) {
      const Lv = this.levels[i]
      this.initP.use().i1('uC', 0).i1('uUp', 1).f4('uG', G[0], G[1], G[2], G[3]).f1('uTop', below ? 0 : 1)
      g.bind(0, Lv.C.tex)
      g.bind(1, below ? below.tex : this.blank())
      g.draw(Lv.U[0].fbo, Lv.w, Lv.h)
      g.bind(1, null)
      const iters = i === this.levels.length - 1 ? TOP_ITERS : i === 0 ? FINE_ITERS : MID_ITERS
      const k = k0 * Math.pow(4, i)
      this.relaxP.use().i1('uC', 0).i1('uU', 1).f4('uG', G[0], G[1], G[2], G[3]).f1('uK', k)
      let u = 0
      for (let it = 0; it < iters; it++) {
        g.bind(1, Lv.U[u].tex)
        g.draw(Lv.U[1 - u].fbo, Lv.w, Lv.h)
        u = 1 - u
      }
      g.bind(1, null)
      below = Lv.U[u]
    }
    // LINGER : the field follows itself (a first frame takes it whole)
    const linger = clamp01(num(I, 'linger', 0.2))
    const tau = 2.5 * linger * linger
    const kEma = this.mFresh || tau < 0.005 ? 1 : 1 - Math.exp(-dt / tau)
    const nm = 1 - this.mi
    this.emaP.use().i1('uNew', 0).i1('uOld', 1).f1('uK', dt > 0 ? kEma : 1)
    g.bind(0, below!.tex)
    g.bind(1, this.M![this.mi])
    g.draw(this.MF![nm], L0.w, L0.h)
    g.bind(1, null)
    this.mi = nm
    this.mFresh = false
    gl.bindTexture(gl.TEXTURE_2D, this.M![this.mi])
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.bindTexture(gl.TEXTURE_2D, null)
    // the picture
    const soften = clamp01(num(I, 'soften', 0.15))
    const lod = Math.min(this.mLevels - 1, soften * soften * 6)
    this.showP.use().i1('uM', 0).f2('RENDERSIZE', this.w, this.h).f2('uTexel', 1 / L0.w, 1 / L0.h)
      .f1('uLod', lod).f1('uDark', clamp01(num(I, 'darkness', 0.25))).f1('uMatte', clamp01(num(I, 'matte', 0.5)))
      .f1('uBands', clamp01(num(I, 'bands', 0))).f1('uGrain', clamp01(num(I, 'grain', 0.25))).f1('uT', this.grainT)
      .f1('uLift', lift).f1('uFill', fill ? 1 : 0)
    g.bind(0, this.M![this.mi])
    g.draw(targetFbo, this.w, this.h)
    g.done(2)
  }

  dispose(): void {
    const g = this.g, gl = g.gl
    this.freeLevels()
    if (this.blankTex) gl.deleteTexture(this.blankTex)
    this.blankTex = null
    if (this.maskTex) gl.deleteTexture(this.maskTex)
    this.maskTex = null
    this.read?.dispose()
    this.read = null
    this.pread?.dispose()
    this.pread = null
    if (this.client) silhouetteFinder.leave(this.client)
    this.client = null
    gl.bindVertexArray(this.bandVao)
    gl.deleteBuffer(this.bandBuf)
    gl.bindVertexArray(null)
    gl.deleteVertexArray(this.bandVao)
    g.dispose()
  }
}
