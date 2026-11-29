// AutomataSource : the native Automata generator (id 'gen-automata'), a page of an
// unknown script. A grid of glyphs (one big rune up to 12 x 8), each a mirrored
// cellular-automaton body with circuit traces grown out of it (automataGlyph.ts),
// re-written now and then : a glyph melts, dissolves into travelling dots, is
// scanned or regrown into the next one. An instrument, not a still : the rate,
// the beat, the sound's hits, a click or the NEW PAGE button write new glyphs;
// the bodies breathe, signals run along the traces, the sound swells them, and
// another layer's brightness can set how bold each glyph stands.
//
// How it draws : the glyphs' cells live in one R8 texture array (64 x 64 a
// layer, one layer a SLOT); the GPU smooths them (nearest, bilinear or a cubic
// B-spline) and cuts the shape at a threshold with an analytic edge, so a body
// stays crisp at any size, a 4096 dome included. The traces are anti-aliased
// capsules and discs (one instanced draw for every slot), the travelling dots
// one more. Everything is drawn premultiplied into the slot's own picture, then
// handed on in straight alpha.
//
// Never a black or held first frame : the page is written in the frame the
// source is created on (a time budget; the rest of the cells grow in over the
// next frames), and the prewarm builds and draws one page at launch
// (warmAutomata) so the programs are compiled and the code is warm before a
// scene or a dice brings it in.
//
// Under the dome's full-dome fill the view is kept square and the page stands
// back toward the zenith, clear of the bent rim.
//
// third-party: Cellular automata (the cave smoothing rule; THIRD_PARTY_NOTICES.md Part 6)
// third-party: Fast third-order texture filtering (the cubic B-spline from four bilinear taps)

import { EngineGL, SlotClock, num, col, Edge, Prog, type Target } from './organicGL'
import type { NativeGenerator, SourcePointer } from './nativeGenerators'
import { domeFill } from './domeSignal'
import { tempoBpm } from './tempoSignal'
import { audioBus } from './audioIn'
import { glGeneration } from './glGeneration'
import {
  makeGlyph, hash32, rng32, GRID_MAX, MAX_SEG, SEG_FLOATS, LATTICE,
  SYM_LR, SYM_QUAD, SYM_TURN2, SYM_TURN4, SYM_MIXED, type GlyphParams
} from './automataGlyph'

/** Slots : the glyphs on the page (old and new while they morph) and the history. */
const SLOTS = 224
const MAX_CELLS = 96
const MAX_HISTORY = 24
/** Travelling dots at once (a ring). */
const MAX_DOTS = 32768
const DOT_FLOATS = 12
// the clocks go to the GPU as float32 : the dots' clock is moved back past T_REBASE (the
// live dots' births with it), the beads' run wraps at RUN_WRAP (one tiny jump, hours apart)
const T_REBASE = 4096
const RUN_WRAP = 65536
const ITEM_FLOATS = 16
const MAX_ITEMS = MAX_CELLS + MAX_HISTORY + 2

// morph styles (the MORPH menu)
const M_CUT = 0
const M_MELT = 1
const M_DOTS = 2
const M_SCAN = 3
const M_GROW = 4

const SYNC_BEATS = [0, 0.25, 0.5, 1, 2, 4]

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)

// ── GLSL ─────────────────────────────────────────────────────────────────

const SIDE_GLSL = `
uniform sampler2D uSide;
uniform float uSideAmt;
uniform float uHw;
float sideAt(vec2 c, vec2 h) {
  if (uSideAmt <= 0.0) return 1.0;
  vec2 uv = vec2(c.x / (2.0 * uHw) + 0.5, c.y + 0.5);
  vec2 d = vec2(h.x / (2.0 * uHw), h.y) * 0.5;
  vec3 w = vec3(0.299, 0.587, 0.114);
  float s = dot(textureLod(uSide, uv, 0.0).rgb, w);
  s += dot(textureLod(uSide, uv + vec2(d.x, d.y), 0.0).rgb, w);
  s += dot(textureLod(uSide, uv + vec2(-d.x, d.y), 0.0).rgb, w);
  s += dot(textureLod(uSide, uv + vec2(d.x, -d.y), 0.0).rgb, w);
  s += dot(textureLod(uSide, uv + vec2(-d.x, -d.y), 0.0).rgb, w);
  return s / 5.0;
}`

const CORNERS = `const vec2 CORNER[6] = vec2[6](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(1.0, 1.0), vec2(-1.0, -1.0), vec2(1.0, 1.0), vec2(-1.0, 1.0));`

// One quad a glyph (a cell of the page, the history, the big one).
const ITEM_VS = `#version 300 es
precision highp float;
precision highp sampler2D;
layout(location = 0) in vec4 i0; // rect : center x y, half w h
layout(location = 1) in vec4 i1; // old slot, new slot, morph 0..1, style
layout(location = 2) in vec4 i2; // old cells across, new cells across, weight, alpha
layout(location = 3) in vec4 i3; // r g b -
uniform float uPx;
${SIDE_GLSL}
${CORNERS}
out vec2 vUV;
flat out vec4 vSl;
flat out vec4 vC;
flat out vec3 vCol;
void main() {
  vec2 c = CORNER[gl_VertexID];
  vec2 h = i0.zw;
  float ex = uPx * 1.5;
  vec2 w = i0.xy + c * (h + ex);
  vUV = (w - i0.xy) / (2.0 * h) + 0.5;
  float wt = i2.z;
  float a = i2.w;
  if (uSideAmt > 0.0) {
    float b = sideAt(i0.xy, h);
    wt += uSideAmt * (b - 0.5) * 1.4;
    a *= mix(1.0, smoothstep(0.03, 0.22, b), uSideAmt);
  }
  float th = clamp(0.5 - wt * 0.35, 0.06, 0.94);
  gl_Position = vec4(w.x / uHw, w.y * 2.0, 0.0, 1.0);
  if (a <= 0.0 || h.x <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vSl = i1;
  vC = vec4(i2.xy, th, a);
  vCol = i3.rgb;
}`

const ITEM_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform sampler2DArray uCells;
uniform float uRound;
uniform int uLook;
uniform float uDots;
uniform float uDotSize;
uniform float uOutline;
in vec2 vUV;
flat in vec4 vSl;
flat in vec4 vC;
flat in vec3 vCol;
out vec4 o;
float tex(float L, vec2 g) { return texture(uCells, vec3(g / ${GRID_MAX.toFixed(1)}, L)).r; }
float near(float L, vec2 g) { return texelFetch(uCells, ivec3(ivec2(clamp(floor(g), 0.0, ${(GRID_MAX - 1).toFixed(1)})), int(L)), 0).r; }
// the cubic B-spline from four bilinear taps
float cubic(float L, vec2 g) {
  vec2 x = g - 0.5;
  vec2 i = floor(x);
  vec2 f = x - i;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 h0 = i - 0.5 + w1 / g0;
  vec2 h1 = i + 1.5 + w3 / g1;
  float a = tex(L, vec2(h0.x, h0.y)), b = tex(L, vec2(h1.x, h0.y));
  float c = tex(L, vec2(h0.x, h1.y)), d = tex(L, vec2(h1.x, h1.y));
  return g0.y * (g0.x * a + g1.x * b) + g1.y * (g0.x * c + g1.x * d);
}
float F(float L, float C, vec2 uv, vec2 duv) {
  if (L < 0.0) return 0.0;
  vec2 g = uv * C;
  vec2 dg = duv * C * 0.25;
  if (uRound < 0.5) {
    float n = 0.25 * (near(L, g + vec2(-dg.x, -dg.y)) + near(L, g + vec2(dg.x, -dg.y)) + near(L, g + vec2(-dg.x, dg.y)) + near(L, g + vec2(dg.x, dg.y)));
    return mix(n, tex(L, g), uRound * 2.0);
  }
  return mix(tex(L, g), cubic(L, g), uRound * 2.0 - 1.0);
}
// signed : > 0 inside the body, through the morph
float sdAt(vec2 uv, vec2 duv) {
  float e = vSl.z;
  float st = vSl.w;
  float th = vC.z;
  float f0 = F(vSl.x, vC.x, uv, duv);
  float f1 = F(vSl.y, vC.y, uv, duv);
  if (st < 1.5) return mix(f0, f1, smoothstep(0.0, 1.0, e)) - th;
  if (st < 2.5) return max(f0 - th - smoothstep(0.0, 0.14, e) * 0.8, f1 - th - (1.0 - smoothstep(0.86, 1.0, e)) * 0.8);
  if (st < 3.5) return (uv.y > 1.0 - e ? f1 : f0) - th;
  return e < 0.5 ? f0 - th - smoothstep(0.0, 0.5, e) * 0.6 : f1 - th - (1.0 - smoothstep(0.5, 1.0, e)) * 0.6;
}
void main() {
  vec2 duv = fwidth(vUV);
  float a;
  if (uLook == 2) {
    // a dot matrix : one square dot where the body covers its center
    vec2 q = vUV * uDots;
    vec2 cc = (floor(q) + 0.5) / uDots;
    float present = step(0.0, sdAt(cc, vec2(0.0)));
    vec2 l = fract(q) - 0.5;
    float hf = 0.5 * uDotSize;
    float r = hf * 0.3;
    float dd = length(max(abs(l) - (hf - r), 0.0)) - r;
    float px = max(fwidth(q.x), 1e-5);
    a = present * clamp(-dd / px + 0.5, 0.0, 1.0);
    if (any(lessThan(cc, vec2(0.0))) || any(greaterThan(cc, vec2(1.0)))) a = 0.0;
  } else {
    float f = sdAt(vUV, duv);
    float fw = max(fwidth(f), 1e-5);
    if (uLook == 1) a = clamp(uOutline - abs(f / fw) + 0.5, 0.0, 1.0);
    else a = clamp(f / fw + 0.5, 0.0, 1.0);
  }
  // the scan's line
  if (vSl.w > 2.5 && vSl.w < 3.5 && vSl.z > 0.0 && vSl.z < 1.0) {
    float ly = abs(vUV.y - (1.0 - vSl.z)) / max(duv.y, 1e-5);
    float inx = step(0.0, vUV.x) * step(vUV.x, 1.0);
    a = max(a, clamp(1.2 - ly, 0.0, 1.0) * 0.85 * inx);
  }
  a *= vC.w;
  o = vec4(vCol * a, a);
}`

// The traces : every slot's segments in one instanced draw (slot = instance / MAX_SEG).
const TRACE_VS = `#version 300 es
precision highp float;
precision highp sampler2D;
layout(location = 0) in vec4 t0; // a.xy b.xy (glyph-local, -0.5..0.5)
layout(location = 1) in vec4 t1; // grow from, grow to, width, kind
layout(location = 2) in vec4 t2; // length along from, to, trace length, seed
uniform highp sampler2D uSlots;
uniform float uPx;
uniform float uLine;
uniform float uPad;
uniform float uSignal;
uniform int uRow; // 0 : the slot's place; 3 : its big copy
${SIDE_GLSL}
${CORNERS}
out vec2 vP;
flat out vec4 vAB;
flat out vec4 vK; // kind, half width, pad radius, alpha
flat out vec4 vS; // s from, s to (shown), trace length, seed
flat out vec4 vX; // lattice step (world), -, -, -
flat out vec3 vCol;
void main() {
  int slot = gl_InstanceID / ${MAX_SEG};
  vec4 rect = texelFetch(uSlots, ivec2(slot, uRow), 0);
  vec4 st = texelFetch(uSlots, ivec2(slot, 1), 0);
  vec4 cl = texelFetch(uSlots, ivec2(slot, 2), 0);
  float kind = t1.w;
  float p = st.x;
  float alpha = st.y;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vK = vec4(-1.0);
  if (kind < -0.5 || alpha <= 0.0 || rect.z <= 0.0) return;
  if (uSideAmt > 0.0) alpha *= mix(1.0, smoothstep(0.03, 0.22, sideAt(rect.xy, rect.zw)), uSideAmt);
  float gs = 2.0 * min(rect.z, rect.w);
  // (thinner than the glyph's size on a big glyph : a trace stays a fine line)
  float hw = max(uLine * (gs * 0.0024 + 0.0011) * t1.z, uPx * 0.6);
  vec2 A = rect.xy + t0.xy * 2.0 * rect.zw;
  vec2 B = rect.xy + t0.zw * 2.0 * rect.zw;
  vec4 S = t2;
  float pr = 0.0;
  if (kind < 0.5) {
    float f = clamp((p - t1.x) / max(t1.y - t1.x, 1e-4), 0.0, 1.0);
    if (f <= 0.0) return;
    B = mix(A, B, f);
    S.y = mix(t2.x, t2.y, f);
  } else {
    float k = smoothstep(t1.x - 0.04, t1.x, p);
    if (k <= 0.0) return;
    pr = max(hw * (1.7 + uPad * 3.4) * k, uPx * 0.9);
  }
  float ext = max(max(hw * (uSignal > 0.0 ? 2.4 : 1.0), pr), uPx) + uPx * 1.5;
  vec2 c = CORNER[gl_VertexID];
  vec2 d = B - A;
  float L = length(d);
  vec2 dir = L > 1e-6 ? d / L : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 w = (A + B) * 0.5 + dir * c.x * (L * 0.5 + ext) + nrm * c.y * ext;
  gl_Position = vec4(w.x / uHw, w.y * 2.0, 0.0, 1.0);
  vP = w;
  vAB = vec4(A, B);
  vK = vec4(kind, hw, pr, alpha);
  vS = S;
  vX = vec4(gs / ${LATTICE.toFixed(1)}, 0.0, 0.0, 0.0);
  vCol = cl.rgb;
}`

const TRACE_FS = `#version 300 es
precision highp float;
uniform float uPx;
uniform float uRun; // how far the signals ran (the speed integrated on the CPU)
uniform float uSignal;
in vec2 vP;
flat in vec4 vAB;
flat in vec4 vK;
flat in vec4 vS;
flat in vec4 vX;
flat in vec3 vCol;
out vec4 o;
void main() {
  if (vK.x < -0.5) discard;
  vec2 A = vAB.xy, B = vAB.zw;
  float a;
  if (vK.x < 0.5) {
    vec2 ab = B - A;
    float l2 = max(dot(ab, ab), 1e-12);
    float t = clamp(dot(vP - A, ab) / l2, 0.0, 1.0);
    float d = length(vP - A - ab * t);
    a = clamp((vK.y - d) / uPx + 0.5, 0.0, 1.0);
    if (vS.w < uSignal && vS.z > 0.0) {
      // a signal running out along the trace, from the body to its pad
      float s = mix(vS.x, vS.y, t);
      float bead = fract(uRun / max(vS.z, 1.0) + vS.w) * vS.z;
      float ds = (s - bead) * vX.x;
      float r = vK.y * 2.2;
      float bd = length(vec2(ds, d));
      a = max(a, clamp((r - bd) / uPx + 0.5, 0.0, 1.0));
    }
  } else {
    float d = length(vP - A);
    if (vK.x < 1.5) a = clamp((vK.z - d) / uPx + 0.5, 0.0, 1.0);
    else a = clamp((vK.y * 1.1 - abs(d - vK.z * 0.78)) / uPx + 0.5, 0.0, 1.0);
  }
  a *= vK.w;
  if (a <= 0.0) discard;
  o = vec4(vCol * a, a);
}`

// The travelling dots of a DOTS morph.
const DOT_VS = `#version 300 es
precision highp float;
precision highp sampler2D;
layout(location = 0) in vec4 d0; // from xy, to xy (glyph-local)
layout(location = 1) in vec4 d1; // delay, bulge, slot, birth
layout(location = 2) in vec4 d2; // duration, pitch, -, -
uniform highp sampler2D uSlots;
uniform float uT;
uniform float uPx;
uniform float uDotSize;
uniform int uRow;
${SIDE_GLSL}
${CORNERS}
out vec2 vL;
flat out vec4 vK;
flat out vec3 vCol;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vK = vec4(0.0);
  float e = (uT - d1.w) / max(d2.x, 1e-3);
  if (e <= 0.0 || e >= 1.0) return;
  int slot = int(d1.z + 0.5);
  vec4 rect = texelFetch(uSlots, ivec2(slot, uRow), 0);
  vec4 st = texelFetch(uSlots, ivec2(slot, 1), 0);
  vec4 cl = texelFetch(uSlots, ivec2(slot, 2), 0);
  if (rect.z <= 0.0 || st.y <= 0.0) return;
  float lp = clamp((e - d1.x) / 0.62, 0.0, 1.0);
  float k = lp * lp * (3.0 - 2.0 * lp);
  vec2 a = d0.xy, b = d0.zw;
  vec2 ab = b - a;
  vec2 pos = mix(a, b, k) + vec2(-ab.y, ab.x) * d1.y * sin(3.14159 * k);
  float alpha = smoothstep(0.0, 0.08, e) * (1.0 - smoothstep(0.92, 1.0, e)) * st.y;
  if (uSideAmt > 0.0) alpha *= mix(1.0, smoothstep(0.03, 0.22, sideAt(rect.xy, rect.zw)), uSideAmt);
  vec2 h = 0.5 * uDotSize * d2.y * 2.0 * rect.zw + uPx;
  vec2 c = CORNER[gl_VertexID];
  vec2 w = rect.xy + pos * 2.0 * rect.zw + c * h;
  gl_Position = vec4(w.x / uHw, w.y * 2.0, 0.0, 1.0);
  vL = c * h;
  vK = vec4(h - uPx, alpha, 0.0);
  vCol = cl.rgb;
}`

const DOT_FS = `#version 300 es
precision highp float;
uniform float uPx;
in vec2 vL;
flat in vec4 vK;
flat in vec3 vCol;
out vec4 o;
void main() {
  vec2 hf = vK.xy;
  float r = min(hf.x, hf.y) * 0.3;
  float dd = length(max(abs(vL) - (hf - r), 0.0)) - r;
  float a = clamp(-dd / uPx + 0.5, 0.0, 1.0) * vK.z;
  if (a <= 0.0) discard;
  o = vec4(vCol * a, a);
}`

// the page (premultiplied) back to straight alpha
const SHOW_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uPic;
out vec4 o;
void main() {
  vec4 c = texelFetch(uPic, ivec2(gl_FragCoord.xy), 0);
  o = c.a > 0.0 ? vec4(c.rgb / c.a, c.a) : vec4(0.0);
}`

// ── The programs : one set per context, shared by every Automata ─────────
// Compiling (and the blocking status reads) cost 30-90 ms a set : made once, by the
// launch prewarm (warmAutomata), a slot or a scene that brings the source in finds
// them ready and creates nothing but its buffers. Remade after a GPU reset (a new
// generation : the old objects are dead).

interface Progs {
  gen: number
  item: Prog
  trace: Prog
  dot: Prog
  show: Prog
}
const PROGS = new WeakMap<WebGL2RenderingContext, Progs>()

/** Every slot's segments as nothing (kind -1) : the trace buffer's first content,
 *  made once (3.4 MB, 3 ms to fill). */
let NONE: Float32Array | null = null
function noSegments(): Float32Array {
  if (!NONE) {
    NONE = new Float32Array(SLOTS * MAX_SEG * SEG_FLOATS)
    for (let i = 0; i < SLOTS * MAX_SEG; i++) NONE[i * SEG_FLOATS + 7] = -1
  }
  return NONE
}

function progsFor(gl: WebGL2RenderingContext): Progs {
  const gen = glGeneration()
  let p = PROGS.get(gl)
  if (!p || p.gen !== gen) {
    p = {
      gen,
      item: new Prog(gl, ITEM_FS, 'automata', ITEM_VS),
      trace: new Prog(gl, TRACE_FS, 'automata', TRACE_VS),
      dot: new Prog(gl, DOT_FS, 'automata', DOT_VS),
      show: new Prog(gl, SHOW_FS, 'automata')
    }
    PROGS.set(gl, p)
  }
  return p
}

// ── The page ─────────────────────────────────────────────────────────────

interface Cell {
  cur: number // slot shown (-1 : none yet)
  prev: number // slot it morphs from (-1)
  t0: number // morph start (engine seconds)
  dur: number
  style: number
  gen: number // how many times written
  gseed: number
  lastAt: number // last time a new glyph was asked (the flash cap)
  rx: number; ry: number; rhx: number; rhy: number // shown rect
  tx: number; ty: number; thx: number; thy: number // where it goes
  placed: boolean
  phase: number
  toHistory: boolean
  hue: number
}

interface Slot {
  used: boolean
  C: number
  cells: Uint8Array | null
}

interface HistEntry {
  slot: number
  id: number
}

interface Job {
  cell: number
  at: number
  fresh: boolean // a new glyph (else : the same seed again, other settings)
}

type Dot = [number, number]

/** Greedy nearest pairing on the dot matrix (N across) : every old dot goes to the
 *  nearest new place still free (searched ring by ring, a few rings, then any free
 *  one); the new places left over each take the nearest old dot. */
function pairDots(a: Dot[], b: Dot[], N: number): Array<[Dot, Dot]> {
  const cell = (p: Dot): [number, number] => [Math.min(N - 1, Math.max(0, Math.floor((p[0] + 0.5) * N))), Math.min(N - 1, Math.max(0, Math.floor((p[1] + 0.5) * N)))]
  const grid = new Int32Array(N * N).fill(-1)
  b.forEach((q, i) => { const [x, y] = cell(q); grid[y * N + x] = i })
  const used = new Uint8Array(b.length)
  const out: Array<[Dot, Dot]> = []
  const order = a.map((_, i) => i)
  for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [order[k], order[j]] = [order[j], order[k]] }
  let freeScan = 0
  for (const i of order) {
    const [cx, cy] = cell(a[i])
    let hit = -1
    for (let r = 0; r <= 10 && hit < 0; r++) {
      for (let dy = -r; dy <= r && hit < 0; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
        const x = cx + dx, y = cy + dy
        if (x < 0 || y < 0 || x >= N || y >= N) continue
        const j = grid[y * N + x]
        if (j >= 0 && !used[j]) { hit = j; break }
      }
    }
    if (hit < 0) { while (freeScan < b.length && used[freeScan]) freeScan++; hit = freeScan < b.length ? freeScan : Math.floor(Math.random() * b.length) }
    used[hit] = 1
    out.push([a[i], b[hit]])
  }
  // places no old dot reached : split off the nearest old dot
  for (let j = 0; j < b.length; j++) {
    if (used[j]) continue
    let best = 0, bd = 1e9
    for (let i = 0; i < a.length; i++) { const d = (a[i][0] - b[j][0]) ** 2 + (a[i][1] - b[j][1]) ** 2; if (d < bd) { bd = d; best = i } }
    out.push([a[best], b[j]])
  }
  return out
}

function hueShift(rgb: [number, number, number], h: number): [number, number, number] {
  if (Math.abs(h) < 1e-4) return rgb
  // rotation about the gray axis
  const c = Math.cos(h * 6.2832), s = Math.sin(h * 6.2832)
  const k = 1 / 3, sq = Math.sqrt(1 / 3)
  const m = (a: number, b: number, d: number): number => a * (c + (1 - c) * k) + b * ((1 - c) * k - sq * s) + d * ((1 - c) * k + sq * s)
  const [r, g, b] = rgb
  return [clamp01(m(r, g, b)), clamp01(m(g, b, r)), clamp01(m(b, r, g))]
}

export class AutomataSource implements NativeGenerator {
  private g: EngineGL
  private itemP: Prog
  private traceP: Prog
  private dotP: Prog
  private show: Prog
  private cellTex: WebGLTexture
  private slotTex: WebGLTexture
  private blank: WebGLTexture
  private itemBuf: WebGLBuffer
  private itemVao: WebGLVertexArrayObject
  private segBuf: WebGLBuffer
  private segVao: WebGLVertexArrayObject
  private dotBuf: WebGLBuffer
  private dotVao: WebGLVertexArrayObject
  private items = new Float32Array(MAX_ITEMS * ITEM_FLOATS)
  private slotData = new Float32Array(SLOTS * 4 * 4)
  private dots = new Float32Array(MAX_DOTS * DOT_FLOATS)
  private dotHead = 0 // the next free dot (absolute)
  private dotTail = 0 // the oldest dot still flying
  private dotRanges: Array<{ start: number; end: number; until: number }> = []
  private dotDirty: Array<[number, number]> = []
  private pic: Target | null = null
  private clock = new SlotClock()
  private t = 0
  private tBase = 0 // the dots' GPU clock is t - tBase
  private run = 0
  private inputs: Record<string, number | number[]> = {}
  private side: WebGLTexture | null = null
  private slots: Slot[] = []
  private freeSlots: number[] = []
  private cells: Cell[] = []
  private history: HistEntry[] = []
  private histPushed = 0
  private histShown = 0
  private jobs: Job[] = []
  private paramKey = ''
  private seedKey = -1
  private evPage = new Edge()
  private evOne = new Edge()
  private acc = 0
  private beats = 0
  private prevT = 0
  private readPos = 0
  private focusCell = 0
  private firstFrame = true
  private dt = 1 / 60
  private hw = 16 / 18
  private scratch = new Uint8Array(GRID_MAX * GRID_MAX)
  private segScratch = new Float32Array(MAX_SEG * SEG_FLOATS)
  private gen = glGeneration()

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    this.g = new EngineGL(gl, 'automata')
    const P = progsFor(gl)
    this.itemP = P.item
    this.traceP = P.trace
    this.dotP = P.dot
    this.show = P.show
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    // the glyphs' cells : one layer a slot
    this.cellTex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.cellTex)
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R8, GRID_MAX, GRID_MAX, SLOTS)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
    // each slot's place, state and color (rows 0..3), every frame
    this.slotTex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.slotTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, SLOTS, 4, 0, gl.RGBA, gl.FLOAT, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.bindTexture(gl.TEXTURE_2D, null)
    this.blank = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.blank)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    gl.bindTexture(gl.TEXTURE_2D, null)
    // own vertex arrays (never the default one : the ISF runtime's)
    const vaoFor = (buf: WebGLBuffer, bytes: number, n: number): WebGLVertexArrayObject => {
      const vao = gl.createVertexArray()!
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW)
      for (let k = 0; k < n; k++) {
        gl.enableVertexAttribArray(k)
        gl.vertexAttribPointer(k, 4, gl.FLOAT, false, n * 16, k * 16)
        gl.vertexAttribDivisor(k, 1)
      }
      gl.bindVertexArray(null)
      gl.bindBuffer(gl.ARRAY_BUFFER, null)
      return vao
    }
    this.itemBuf = gl.createBuffer()!
    this.itemVao = vaoFor(this.itemBuf, this.items.byteLength, 4)
    this.segBuf = gl.createBuffer()!
    this.segVao = vaoFor(this.segBuf, SLOTS * MAX_SEG * SEG_FLOATS * 4, 3)
    // every segment starts as nothing (kind -1)
    const none = noSegments()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.segBuf)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, none)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    this.dotBuf = gl.createBuffer()!
    this.dotVao = vaoFor(this.dotBuf, this.dots.byteLength, 3)
    for (let i = 0; i < SLOTS; i++) {
      this.slots.push({ used: false, C: 0, cells: null })
      this.freeSlots.push(SLOTS - 1 - i)
    }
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
    if (ev.phase !== 'down') return
    const x = (ev.u - 0.5) * 2 * this.hw, y = ev.v - 0.5
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i]
      if (Math.abs(x - c.rx) <= c.rhx * 1.1 && Math.abs(y - c.ry) <= c.rhy * 1.1) {
        this.ask(i, 0, true)
        return
      }
    }
  }

  pointerHint(): string {
    return 'click a glyph : a new one'
  }

  status(): string {
    return `${this.cells.length} glyph${this.cells.length === 1 ? '' : 's'}`
  }

  event(name: string): void {
    if (name === 'page') this.newPage()
    else if (name === 'glyph') this.newOne()
  }

  // ── Settings ──────────────────────────────────────────────────────────

  private I(k: string, d: number): number {
    return num(this.inputs, k, d)
  }

  /** The glyph settings for one cell (its variation laid on the page's). */
  private paramsFor(i: number, gseed: number): GlyphParams {
    const I = (k: string, d: number): number => this.I(k, d)
    const cols = this.cols()
    const rows = this.rows()
    const vary = clamp01(I('vary', 0.5))
    const by = Math.round(I('varyBy', 0))
    const r = rng32(hash32(gseed, 991))
    // -1..1 : by chance, down the rows, or across the columns
    const col = i % cols, row = Math.floor(i / cols)
    const pick = (): number => {
      if (by === 1) return rows > 1 ? (row / (rows - 1)) * 2 - 1 + (r() - 0.5) * 0.3 : r() * 2 - 1
      if (by === 2) return cols > 1 ? (col / (cols - 1)) * 2 - 1 + (r() - 0.5) * 0.3 : r() * 2 - 1
      return r() * 2 - 1
    }
    const v1 = pick() * vary, v2 = (r() * 2 - 1) * vary, v3 = pick() * vary, v4 = (r() * 2 - 1) * vary
    let sym = Math.round(I('symmetry', SYM_MIXED))
    if (sym >= SYM_MIXED) {
      const m = r()
      sym = m < 0.38 ? SYM_LR : m < 0.8 ? SYM_QUAD : m < 0.9 ? SYM_TURN2 : SYM_TURN4
    }
    return {
      C: Math.round(I('detail', 52)),
      density: Math.max(0.15, Math.min(0.85, I('density', 0.5) + v1 * 0.08)),
      birth: Math.max(1, Math.min(8, I('birth', 5) + (v2 > 0.6 ? 1 : v2 < -0.6 ? -1 : 0))),
      survive: Math.max(1, Math.min(8, I('survive', 4))),
      steps: Math.max(0, Math.min(10, I('steps', 2))),
      margin: Math.max(0, Math.min(0.4, I('margin', 0.1))),
      split: clamp01(I('split', 0.25) + v4 * 0.3),
      sym,
      traces: clamp01(I('traces', 0.5) * (1 + v3 * 0.8)),
      length: clamp01(I('length', 0.5) + v2 * 0.2),
      bundle: Math.max(1, Math.min(4, I('bundle', 2))),
      turns: clamp01(I('turns', 0.5)),
      frame: clamp01(I('frame', 0.12) * (1 + v4 * 0.6))
    }
  }

  private cols(): number {
    return Math.max(1, Math.min(12, Math.round(this.I('cols', 7))))
  }
  private rows(): number {
    return Math.max(1, Math.min(8, Math.round(this.I('rows', 4))))
  }

  /** What makes the glyphs : a change asks every cell again (same seeds). */
  private genKey(): string {
    const k = ['detail', 'density', 'birth', 'survive', 'steps', 'margin', 'split', 'symmetry', 'traces', 'length', 'bundle', 'turns', 'frame', 'vary', 'varyBy']
    return k.map((n) => {
      const v = this.I(n, 0)
      return Math.round(v * 200) / 200
    }).join('|')
  }

  // ── Slots ─────────────────────────────────────────────────────────────

  private allocSlot(): number {
    const s = this.freeSlots.pop()
    if (s === undefined) return -1
    this.slots[s].used = true
    return s
  }

  private freeSlot(s: number): void {
    if (s < 0 || !this.slots[s].used) return
    this.slots[s].used = false
    this.slots[s].cells = null
    this.freeSlots.push(s)
  }

  /** Write a glyph into a slot : its cells into the texture layer, its segments into
   *  the slot's part of the trace buffer. */
  private writeSlot(s: number, p: GlyphParams, seed: number): void {
    const gl = this.g.gl
    const gly = makeGlyph(p, seed, this.segScratch)
    const C = gly.C
    const buf = this.scratch
    buf.fill(0)
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) buf[y * GRID_MAX + x] = gly.cells[y * C + x] ? 255 : 0
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.cellTex)
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, s, GRID_MAX, GRID_MAX, 1, gl.RED, gl.UNSIGNED_BYTE, buf)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.segBuf)
    gl.bufferSubData(gl.ARRAY_BUFFER, s * MAX_SEG * SEG_FLOATS * 4, gly.segs)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    this.slots[s].C = C
    this.slots[s].cells = gly.cells
  }

  // ── Asking for glyphs ─────────────────────────────────────────────────

  /** Ask cell `i` for a new glyph (or the same again, other settings) after `delay` s. */
  private ask(i: number, delay: number, fresh: boolean): void {
    if (i < 0 || i >= this.cells.length) return
    if (this.jobs.some((j) => j.cell === i && j.fresh === fresh)) return
    this.jobs.push({ cell: i, at: this.t + delay, fresh })
  }

  /** The least interval between two new glyphs in one cell : a morph runs out, and
   *  no cell ever flips faster than about three times a second (Flash safety). */
  private minGap(): number {
    return Math.max(0.36, this.morphTime() * 1.05)
  }

  private morphTime(): number {
    return Math.max(0.06, Math.min(4, this.I('morphTime', 0.9)))
  }

  private idle(i: number): boolean {
    const c = this.cells[i]
    return !!c && c.prev < 0 && this.t - c.lastAt >= this.minGap() && !this.jobs.some((j) => j.cell === i)
  }

  /** The next cell to write, in the ORDER's way; -1 when none is free. */
  private nextCell(): number {
    const n = this.cells.length
    if (!n) return -1
    const order = Math.round(this.I('order', 0))
    if (order === 1 || order === 2) {
      // reading order, or a diagonal wave : waits for its cell
      const seq = order === 1 ? (k: number): number => k : this.waveOrder()
      const i = seq(this.readPos % n)
      if (!this.idle(i)) return -1
      this.readPos = (this.readPos + 1) % n
      return i
    }
    const start = Math.floor(Math.random() * n)
    for (let k = 0; k < n; k++) {
      const i = (start + k) % n
      if (this.idle(i)) return i
    }
    return -1
  }

  private waveCache: { n: number; cols: number; order: number[] } | null = null
  private waveOrder(): (k: number) => number {
    const n = this.cells.length, cols = this.cols()
    if (!this.waveCache || this.waveCache.n !== n || this.waveCache.cols !== cols) {
      const idx = [...Array(n).keys()]
      idx.sort((a, b) => (a % cols) + Math.floor(a / cols) - ((b % cols) + Math.floor(b / cols)) || a - b)
      this.waveCache = { n, cols, order: idx }
    }
    const o = this.waveCache.order
    return (k) => o[k % o.length]
  }

  private newOne(): void {
    const i = this.nextCell()
    if (i >= 0) this.ask(i, 0, true)
  }

  /** Every glyph anew, one after the other over about the morph time (never the
   *  whole page in one frame). */
  private newPage(): void {
    const n = this.cells.length
    const span = Math.max(0.6, this.morphTime())
    const order = Math.round(this.I('order', 0))
    const seq = order === 2 ? this.waveOrder() : (k: number): number => k
    const perm = [...Array(n).keys()]
    if (order === 0) for (let k = n - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [perm[k], perm[j]] = [perm[j], perm[k]] }
    for (let k = 0; k < n; k++) {
      const i = order === 0 ? perm[k] : seq(k)
      const c = this.cells[i]
      const wait = Math.max(0, c.lastAt + this.minGap() - this.t)
      this.ask(i, wait + (n > 1 ? (k / (n - 1)) * span : 0), true)
    }
  }

  // ── The frame ─────────────────────────────────────────────────────────

  private layout(): void {
    const cols = this.cols(), rows = this.rows()
    const lay = Math.round(this.I('layout', 0))
    const hw = this.hw
    const S = domeFill() > 0 ? 0.68 : 1
    const mx = 0.05, my = 0.05
    let x0 = -hw + mx, x1 = hw - mx, y0 = -0.5 + my, y1 = 0.5 - my
    // the history strip under the page
    const histOn = lay === 1
    const hsH = 0.12
    if (histOn) y0 += hsH + 0.03
    // the big glyph on the left
    const focusOn = lay === 2
    let fx = 0, fy = 0, fh = 0
    if (focusOn) {
      const side = Math.min(y1 - y0, (x1 - x0) * 0.48)
      fh = side / 2
      fx = x0 + fh
      fy = (y0 + y1) / 2
      x0 += side + 0.05
    }
    const W = x1 - x0, H = y1 - y0
    const cw = W / cols, ch = H / rows
    const sp = Math.max(0, Math.min(0.7, this.I('spacing', 0.18)))
    const stretch = clamp01(this.I('stretch', 0))
    const g = 0.5 * Math.min(cw, ch) * (1 - sp)
    const hx = g + (0.5 * cw * (1 - sp) - g) * stretch
    const hy = g + (0.5 * ch * (1 - sp) - g) * stretch
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i]
      const cx = x0 + (i % cols + 0.5) * cw
      const cy = y1 - (Math.floor(i / cols) + 0.5) * ch
      c.tx = cx * S; c.ty = cy * S; c.thx = hx * S; c.thy = hy * S
    }
    this.focusRect = focusOn ? [fx * S, fy * S, fh * 0.9 * S, fh * 0.9 * S] : null
    // history : the newest on the left, sliding right as more come
    if (histOn) {
      const pitch = hsH * 1.08
      const nH = Math.max(4, Math.min(MAX_HISTORY, Math.floor((hw - mx) * 2 / pitch)))
      this.histRect = { x0: -hw + mx, y: -0.5 + my + hsH / 2, pitch, half: hsH * 0.42, n: nH, S }
    } else this.histRect = null
  }
  private focusRect: [number, number, number, number] | null = null
  private histRect: { x0: number; y: number; pitch: number; half: number; n: number; S: number } | null = null

  private resize(): void {
    const n = this.cols() * this.rows()
    while (this.cells.length > n) {
      const c = this.cells.pop()!
      this.freeSlot(c.cur)
      this.freeSlot(c.prev)
    }
    this.jobs = this.jobs.filter((j) => j.cell < n)
    while (this.cells.length < n) {
      const i = this.cells.length
      this.cells.push({
        cur: -1, prev: -1, t0: -1e9, dur: 0.5, style: M_GROW, gen: 0, gseed: 0, lastAt: -1e9,
        rx: 0, ry: 0, rhx: 0, rhy: 0, tx: 0, ty: 0, thx: 0, thy: 0, placed: false,
        phase: (hash32(i, 4441) % 1000) / 1000, toHistory: false, hue: 0
      })
      this.jobs.push({ cell: i, at: this.t, fresh: false })
    }
    this.readPos %= Math.max(1, n)
  }

  /** Write the glyphs the jobs ask for, within a time budget. */
  private runJobs(budgetMs: number): void {
    if (!this.jobs.length) return
    const start = performance.now()
    const seed = Math.round(this.I('seed', 1))
    this.jobs.sort((a, b) => a.at - b.at)
    const keep: Job[] = []
    for (const j of this.jobs) {
      if (j.at > this.t || performance.now() - start > budgetMs || j.cell >= this.cells.length) { keep.push(j); continue }
      const c = this.cells[j.cell]
      if (c.prev >= 0) { keep.push(j); continue } // still morphing : after it
      if (j.fresh && this.t - c.lastAt < this.minGap()) { keep.push(j); continue } // (clicks too : never a strobe)
      const s = this.allocSlot()
      if (s < 0) { keep.push(j); continue }
      if (j.fresh) c.gen++
      c.gseed = hash32(seed, j.cell, c.gen)
      this.writeSlot(s, this.paramsFor(j.cell, c.gseed), c.gseed)
      const fresh = j.fresh
      const first = c.cur < 0
      // an interrupted morph : its old glyph goes now
      if (c.prev >= 0) { this.freeSlot(c.prev); c.prev = -1 }
      c.prev = c.cur
      c.cur = s
      c.t0 = this.t
      if (first && this.firstFrame) {
        // the page written in the frame it appears : no morph from nothing
        c.dur = 0
        c.style = M_MELT
      } else if (first) {
        c.dur = 0.5
        c.style = M_GROW
      } else if (fresh) {
        c.style = Math.max(0, Math.min(4, Math.round(this.I('morph', M_MELT))))
        c.dur = c.style === M_CUT ? 0.06 : this.morphTime()
        c.lastAt = this.t
        if (c.style === M_DOTS) this.launchDots(c, c.prev, s)
        this.focusCell = j.cell
      } else {
        // the same glyph under other settings : a short melt
        c.style = M_MELT
        c.dur = 0.3
      }
      c.toHistory = fresh && !first
    }
    this.jobs = keep
  }

  /** The DOTS morph : dots sampled from the old glyph fly to the new one's. */
  private launchDots(c: Cell, from: number, to: number): void {
    const A = this.slots[from]?.cells, B = this.slots[to]?.cells
    if (!A || !B) return
    const N = Math.max(8, Math.min(64, Math.round(this.I('dots', 28))))
    const sample = (cells: Uint8Array, C: number): Array<[number, number]> => {
      const out: Array<[number, number]> = []
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const gx = Math.floor(((x + 0.5) / N) * C), gy = Math.floor(((y + 0.5) / N) * C)
        if (cells[gy * C + gx]) out.push([(x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5])
      }
      return out
    }
    const a = sample(A, this.slots[from].C), b = sample(B, this.slots[to].C)
    if (!a.length || !b.length) return
    // each old dot flies to the nearest new place still free (the matrix reflows
    // into the new shape; paired round the center, the dots crossed in a shapeless
    // swarm); the new places left over are reached by the nearest old dots (splits)
    const pairs = pairDots(a, b, N)
    const M = Math.min(1600, pairs.length)
    if (M > MAX_DOTS - (this.dotHead - this.dotTail)) return
    const dur = this.morphTime()
    const start = this.dotHead
    for (let k = 0; k < M; k++) {
      const [p, q] = pairs[Math.floor((k * pairs.length) / M)]
      const o = ((this.dotHead++) % MAX_DOTS) * DOT_FLOATS
      const d = this.dots
      d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = q[0]; d[o + 3] = q[1]
      d[o + 4] = Math.random() * 0.3; d[o + 5] = (Math.random() - 0.5) * 0.25; d[o + 6] = to; d[o + 7] = this.t - this.tBase
      d[o + 8] = dur; d[o + 9] = 1 / N; d[o + 10] = 0; d[o + 11] = 0
    }
    this.dotRanges.push({ start, end: this.dotHead, until: this.t + dur })
    this.dotDirty.push([start, this.dotHead])
  }

  private pushHistory(slot: number): void {
    if (!this.histRect) { this.freeSlot(slot); return }
    this.history.unshift({ slot, id: this.histPushed++ })
    while (this.history.length > MAX_HISTORY) this.freeSlot(this.history.pop()!.slot)
  }

  render(targetFbo: WebGLFramebuffer, clockSec: number): void {
    const g = this.g
    const gl = g.gl
    if (this.gen !== glGeneration() || !this.itemP.ok || !this.traceP.ok || !this.dotP.ok || !this.show.ok) {
      // a GPU reset (this engine is rebuilt with the compositor) or a failed compile
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo)
      gl.viewport(0, 0, this.w, this.h)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return
    }
    const dt = this.clock.tick(clockSec)
    this.dt = dt
    this.t += dt
    if (this.t - this.tBase > T_REBASE) {
      this.tBase += T_REBASE
      for (let i = this.dotTail; i < this.dotHead; i++) this.dots[(i % MAX_DOTS) * DOT_FLOATS + 7] -= T_REBASE
      if (this.dotHead > this.dotTail) this.dotDirty.push([this.dotTail, this.dotHead])
    }
    const hw = domeFill() > 0 ? 0.5 : this.w / Math.max(1, this.h) / 2
    this.hw = hw

    // the script : a new seed rewrites the page
    const seed = Math.round(this.I('seed', 1))
    if (seed !== this.seedKey) {
      const had = this.seedKey >= 0
      this.seedKey = seed
      for (const c of this.cells) c.gen = 0
      if (had) for (let i = 0; i < this.cells.length; i++) this.ask(i, (i / Math.max(1, this.cells.length)) * 0.5, false)
    }
    this.resize()
    this.layout()
    const key = this.genKey()
    if (key !== this.paramKey) {
      const had = this.paramKey !== ''
      this.paramKey = key
      if (had) for (let i = 0; i < this.cells.length; i++) this.ask(i, 0, false)
    }

    // what writes new glyphs : the buttons, the rate or the beat, the sound's hits
    if (this.evPage.fired(this.I('newPage', 0))) this.newPage()
    if (this.evOne.fired(this.I('newGlyph', 0))) this.newOne()
    const rate = Math.max(0, Math.min(6, this.I('rate', 0.6)))
    const sync = Math.max(0, Math.min(SYNC_BEATS.length - 1, Math.round(this.I('sync', 0))))
    if (sync > 0 && rate > 0) {
      const div = SYNC_BEATS[sync]
      const b0 = Math.floor(this.beats / div)
      this.beats += (dt * tempoBpm()) / 60
      const n = Math.min(2, Math.floor(this.beats / div) - b0)
      for (let k = 0; k < n; k++) this.newOne()
    } else if (rate > 0) {
      this.acc = Math.min(2, this.acc + dt * rate)
      while (this.acc >= 1) {
        const i = this.nextCell()
        if (i < 0) break
        this.ask(i, 0, true)
        this.acc -= 1
      }
    } else this.acc = 0
    const hits = clamp01(this.I('hits', 0))
    if (hits > 0) {
      const tr = audioBus.feature('transient')
      if (tr > 0.95 && this.prevT <= 0.95 && Math.random() < hits) this.newOne()
      this.prevT = tr
    }

    // (the first frame writes what 6 ms allow, the rest of the page grows in after)
    this.runJobs(this.firstFrame ? 6 : 3)
    this.firstFrame = false

    // morphs ending : the old glyph to the history, or away
    for (const c of this.cells) {
      if (c.prev >= 0 && this.t - c.t0 >= c.dur) {
        if (c.toHistory) this.pushHistory(c.prev)
        else this.freeSlot(c.prev)
        c.prev = -1
      }
      // the shown place eases toward its place (a grid change slides, never jumps)
      const k = c.placed ? 1 - Math.exp(-dt / 0.12) : 1
      c.placed = true
      c.rx += (c.tx - c.rx) * k; c.ry += (c.ty - c.ry) * k
      c.rhx += (c.thx - c.rhx) * k; c.rhy += (c.thy - c.rhy) * k
    }
    while (this.dotRanges.length && this.dotRanges[0].until < this.t) {
      this.dotTail = this.dotRanges.shift()!.end
    }
    if (!this.dotRanges.length) this.dotTail = this.dotHead

    this.draw(targetFbo)
  }

  private draw(targetFbo: WebGLFramebuffer): void {
    const g = this.g
    const gl = g.gl
    const I = (k: string, d: number): number => this.I(k, d)
    let ink = col(this.inputs, 'ink', [1, 1, 1])
    let paper = col(this.inputs, 'paper', [0, 0, 0])
    if (I('invert', 0) > 0.5) [ink, paper] = [paper, ink]
    const ga = clamp01(I('ground', 1))
    const hueAmt = clamp01(I('hue', 0))
    const breathe = clamp01(I('breathe', 0.3))
    const audio = clamp01(I('audio', 0))
    const level = audio > 0 ? audioBus.feature('level') : 0
    const weight = Math.max(-1, Math.min(1, I('weight', 0))) + audio * level * 0.9
    const sd = this.slotData
    sd.fill(0)
    const setSlot = (s: number, rect: number[], presence: number, alpha: number, rgb: [number, number, number]): void => {
      if (s < 0) return
      sd[(0 * SLOTS + s) * 4] = rect[0]; sd[(0 * SLOTS + s) * 4 + 1] = rect[1]; sd[(0 * SLOTS + s) * 4 + 2] = rect[2]; sd[(0 * SLOTS + s) * 4 + 3] = rect[3]
      sd[(1 * SLOTS + s) * 4] = presence; sd[(1 * SLOTS + s) * 4 + 1] = alpha
      sd[(2 * SLOTS + s) * 4] = rgb[0]; sd[(2 * SLOTS + s) * 4 + 1] = rgb[1]; sd[(2 * SLOTS + s) * 4 + 2] = rgb[2]
    }
    const setFocus = (s: number, rect: number[]): void => {
      if (s < 0) return
      for (let k = 0; k < 4; k++) sd[(3 * SLOTS + s) * 4 + k] = rect[k]
    }
    const items = this.items
    let n = 0
    const pushItem = (rect: number[], s0: number, s1: number, e: number, style: number, wt: number, alpha: number, rgb: [number, number, number]): void => {
      if (n >= MAX_ITEMS) return
      const o = n * ITEM_FLOATS
      items[o] = rect[0]; items[o + 1] = rect[1]; items[o + 2] = rect[2]; items[o + 3] = rect[3]
      items[o + 4] = s0; items[o + 5] = s1; items[o + 6] = e; items[o + 7] = style
      items[o + 8] = s0 >= 0 ? this.slots[s0].C : 1; items[o + 9] = s1 >= 0 ? this.slots[s1].C : 1; items[o + 10] = wt; items[o + 11] = alpha
      items[o + 12] = rgb[0]; items[o + 13] = rgb[1]; items[o + 14] = rgb[2]; items[o + 15] = 0
      n++
    }
    const presence = (c: Cell, e: number): [number, number] => {
      // the old glyph's traces draw back in first, the new one's grow out after its body
      if (c.dur <= 0) return [0, 1]
      return [1 - clamp01(e / 0.35), clamp01((e - 0.35) / 0.65)]
    }
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i]
      if (c.cur < 0) continue
      const e = c.dur > 0 ? clamp01((this.t - c.t0) / c.dur) : 1
      const rect = [c.rx, c.ry, c.rhx, c.rhy]
      const hv = ((hash32(c.gseed, 5) % 1000) / 1000 - 0.5) * hueAmt
      const rgb = hueShift(ink, hv)
      const wt = weight + breathe * 0.18 * Math.sin((this.t * (0.35 + c.phase * 0.3) + c.phase) * 6.2832)
      const [pOld, pNew] = presence(c, e)
      const s0 = c.prev
      pushItem(rect, s0, c.cur, c.dur > 0 ? e : 1, c.dur > 0 ? c.style : M_MELT, wt, 1, rgb)
      setSlot(c.cur, rect, s0 >= 0 || c.dur > 0 ? pNew : 1, 1, rgb)
      if (s0 >= 0) setSlot(s0, rect, pOld, 1, rgb)
    }
    // the big one : the glyph last written, its own copy of the morph
    if (this.focusRect && this.cells.length) {
      const c = this.cells[Math.min(this.focusCell, this.cells.length - 1)]
      if (c.cur >= 0) {
        const e = c.dur > 0 ? clamp01((this.t - c.t0) / c.dur) : 1
        const hv = ((hash32(c.gseed, 5) % 1000) / 1000 - 0.5) * hueAmt
        pushItem(this.focusRect, c.prev, c.cur, c.prev >= 0 ? e : 1, c.prev >= 0 ? c.style : M_MELT, weight, 1, hueShift(ink, hv))
        setFocus(c.cur, this.focusRect)
        setFocus(c.prev, this.focusRect)
      }
    }
    // the history strip
    if (this.histRect) {
      const H = this.histRect
      this.histShown += (this.histPushed - this.histShown) * (1 - Math.exp(-this.dt / 0.18))
      for (const hEnt of this.history) {
        const pos = this.histShown - 1 - hEnt.id
        if (pos > H.n + 0.5) continue
        const fade = clamp01(Math.min(pos + 1, H.n - pos))
        const rect = [(H.x0 + (pos + 0.5) * H.pitch) * H.S, H.y * H.S, H.half * H.S, H.half * H.S]
        pushItem(rect, -1, hEnt.slot, 1, M_MELT, weight, fade, ink)
        setSlot(hEnt.slot, rect, 1, fade, ink)
      }
      // gone off the end : freed
      while (this.history.length && this.histShown - 1 - this.history[this.history.length - 1].id > H.n + 0.6) this.freeSlot(this.history.pop()!.slot)
    }

    // uploads
    gl.bindTexture(gl.TEXTURE_2D, this.slotTex)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SLOTS, 4, gl.RGBA, gl.FLOAT, sd)
    gl.bindTexture(gl.TEXTURE_2D, null)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.itemBuf)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, items, 0, n * ITEM_FLOATS)
    if (this.dotDirty.length) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf)
      for (const [a, b] of this.dotDirty) {
        for (let i = a; i < b; ) {
          const r = i % MAX_DOTS
          const cnt = Math.min(b - i, MAX_DOTS - r)
          gl.bufferSubData(gl.ARRAY_BUFFER, r * DOT_FLOATS * 4, this.dots, r * DOT_FLOATS, cnt * DOT_FLOATS)
          i += cnt
        }
      }
      this.dotDirty = []
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null)

    if (!this.pic) this.pic = g.target(this.w, this.h, { float: false })
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pic.fbo)
    gl.viewport(0, 0, this.w, this.h)
    gl.clearColor(paper[0] * ga, paper[1] * ga, paper[2] * ga, ga)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    const px = 1 / Math.max(1, this.h)
    const sideAmt = this.side ? clamp01(I('side', 0)) : 0
    const line = Math.max(0.2, Math.min(3, I('line', 1)))
    const look = Math.max(0, Math.min(2, Math.round(I('look', 0))))
    const dotsN = Math.max(8, Math.min(64, Math.round(I('dots', 28))))
    const dotSize = Math.max(0.2, Math.min(1, I('dotSize', 0.75)))
    const common = (p: Prog): void => {
      p.f1('uHw', this.hw).f1('uPx', px).f1('uSideAmt', sideAmt).i1('uSide', 0)
    }
    g.bind(0, this.side ?? this.blank)
    // bodies
    if (n > 0) {
      const p = this.itemP.use()
      common(p)
      p.f1('uRound', clamp01(I('round', 0.8))).i1('uLook', look).f1('uDots', dotsN).f1('uDotSize', dotSize)
      p.f1('uOutline', Math.max(0.6, line * 0.9 * Math.max(1, this.h / 1080))).i1('uCells', 1)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.cellTex)
      gl.bindVertexArray(this.itemVao)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, null)
      gl.activeTexture(gl.TEXTURE0)
    }
    // traces (their place, then the big copy's)
    const signal = clamp01(I('signal', 0.25))
    {
      const p = this.traceP.use()
      common(p)
      // (integrated : uT x a speed that follows the sound jumped the beads every frame)
      this.run = (this.run + this.dt * (2.2 + audio * level * 8)) % RUN_WRAP
      p.f1('uLine', line).f1('uPad', clamp01(I('pad', 0.5))).f1('uSignal', signal).f1('uRun', this.run).i1('uSlots', 2)
      g.bind(2, this.slotTex)
      gl.bindVertexArray(this.segVao)
      p.i1('uRow', 0)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, SLOTS * MAX_SEG)
      if (this.focusRect) {
        p.i1('uRow', 3)
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, SLOTS * MAX_SEG)
      }
    }
    // travelling dots
    const live = this.dotHead - this.dotTail
    if (live > 0) {
      const p = this.dotP.use()
      common(p)
      p.f1('uT', this.t - this.tBase).f1('uDotSize', dotSize).i1('uSlots', 2)
      gl.bindVertexArray(this.dotVao)
      const rows = this.focusRect ? [0, 3] : [0]
      for (const row of rows) {
        p.i1('uRow', row)
        // the ring : its live part, in one or two runs
        const a = this.dotTail % MAX_DOTS
        const first = Math.min(live, MAX_DOTS - a)
        this.dotsAt(a)
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, first)
        if (live > first) {
          this.dotsAt(0)
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, live - first)
        }
      }
    }
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    gl.disable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ZERO)
    // straight alpha out
    this.show.use().i1('uPic', 0)
    g.bind(0, this.pic.tex)
    g.draw(targetFbo, this.w, this.h)
    g.done(3)
  }

  /** Point the dot attributes at ring slot `i` (the dots' vertex array bound). */
  private dotsAt(i: number): void {
    const gl = this.g.gl
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf)
    for (let k = 0; k < 3; k++) gl.vertexAttribPointer(k, 4, gl.FLOAT, false, DOT_FLOATS * 4, i * DOT_FLOATS * 4 + k * 16)
  }

  dispose(): void {
    const gl = this.g.gl
    this.g.freeTarget(this.pic)
    this.pic = null
    gl.deleteTexture(this.cellTex)
    gl.deleteTexture(this.slotTex)
    gl.deleteTexture(this.blank)
    // the buffers deleted inside our own vertex arrays, never the default one's
    for (const [vao, buf] of [[this.itemVao, this.itemBuf], [this.segVao, this.segBuf], [this.dotVao, this.dotBuf]] as const) {
      gl.bindVertexArray(vao)
      gl.deleteBuffer(buf)
      gl.bindVertexArray(null)
      gl.deleteVertexArray(vao)
    }
    this.g.dispose()
  }
}

/** The prewarm (App's queue, Compositor.prewarmShader) : one small page built and
 *  drawn at launch, so the programs are compiled by a real draw (ANGLE compiles at
 *  the first draw) and the glyph code is warm before a scene brings the source in. */
export function warmAutomata(gl: WebGL2RenderingContext, fbo: WebGLFramebuffer): void {
  const src = new AutomataSource(gl, 64, 36)
  src.update({ morph: M_DOTS, layout: 2, look: 0 })
  src.render(fbo, 0)
  src.update({ morph: M_DOTS, layout: 2, look: 2 })
  src.event('glyph')
  src.render(fbo, 0.5)
  src.render(fbo, 1)
  src.dispose()
}
