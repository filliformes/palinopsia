// BrushSource : the native Living Brushes generator (id 'gen-brushes'). Painting
// where every stroke keeps living : each one replays its own gesture forever,
// with the timing it was drawn with (slow where the hand was slow, quick where it
// flicked), drawing itself again, holding, then lifting off from where it began.
// Loops run free or land on the beat. The paint is a color, or another layer's
// picture : the strokes become a window onto a film, or carry its colors along.
//
// - The strokes are a list on the CPU (capped : the oldest lifts away when a new
//   one comes) : each one's points (where, when, how far along) live in one row of
//   a float texture, uploaded only where they grew. Nothing is baked, so a frame
//   costs the strokes that show, never what was drawn before.
// - Every frame each stroke is drawn as bristles (instanced : one quad per bristle
//   per segment of the part that shows now, from gl_InstanceID), wisps or
//   crosshatching. A per-bristle depth keeps a bristle from painting over itself
//   where its segments meet, so a translucent bristle has no beads at its joints,
//   while newer strokes still lay over older ones (paint over paint, never added
//   light : the brushes stay matte).
// - Who draws : the mouse on the preview and a pinching hand (pointerInput.ts),
//   a wanderer, the moving things of the layer picked as SIDECHAIN, the people the
//   Room tracker follows (their wrists), or a pen moved by modulators (PEN X / Y).
// - A mouse stroke is one undo step, kept in the slot's hand-made log (handOps),
//   so a session and its scenes reopen the same living strokes; the others are
//   live, like Marbling's automatic drops.
//
// third-party: Lustr.es (the idea only : strokes that keep living and looping)

import { EngineGL, FS_HEAD, VS, SlotClock, Edge, num, col, type Prog, type Target } from './organicGL'
import type { NativeGenerator, SourcePointer } from './nativeGenerators'
import type { HandGestureLog } from '@shared/types'
import { domeFill } from './domeSignal'
import { tempoBpm } from './tempoSignal'
import { GridReadback } from './gridReadback'
import { roomTracker, roomMirror } from './roomTracker'
import { SynthPlayer, defaultSynth } from '../audio/synthPlay'

const MAXS = 64 // stroke rows (the COUNT knob keeps at most 48 alive, the rest lift away)
const PTS = 1024 // points a stroke can hold (about four frame heights of path)
const MIN_STEP = 0.004 // frame heights between two kept points
const HAND_MAX_S = 40 // a mouse stroke stops recording past this (its drag still ends it)
// Instances a frame (quads) and pixels painted a frame (about 40 screens of 2048² :
// past either, the bristles thin out (a sparser brush) and the hatching spaces out,
// every stroke alike, so the heaviest page on the dome keeps its frame rate.
const BUDGET = 1_200_000
const FILL = 170e6
const DEPTH_STEPS = 8192 // depth slots : 64 per stroke rank
const GRID = 96
const LIFE_WRAP = 8192 // seconds of sway : float32 keeps a millisecond up there

export const BRUSHES = ['bristle', 'wisp', 'crosshatch']

// ── Bristles and wisps : one quad per bristle per segment ─────────────────────
const LINE_VS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uPath;
uniform int uRow, uLast, uK0, uSegs, uStride, uB, uBn, uWisp;
uniform vec4 uWin;   // time at the tail, at the head; arc at the tail, at the head
uniform vec4 uInfo;  // -, whole arc, size, seed
uniform vec4 uLook;  // -, alpha, depth base, -
uniform vec3 uColor;
uniform vec2 uStart, uFrame;
uniform float uT, uSway, uSpread, uPx;
out vec2 vP;
flat out vec4 vAB;
flat out vec4 vR;
flat out vec4 vCut;
flat out vec4 vS;
flat out vec4 vC;
flat out vec2 vCarry;
flat out float vDepth;
// third-party: Hash without Sine
float hsh(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
vec4 pt(int k) { return texelFetch(uPath, ivec2(clamp(k, 0, uLast), uRow), 0); }
vec2 at(vec4 q) { return (q.xy - 0.5) * uFrame; }
void cull() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
void main() {
  // (a wide bristle steps over several points : its quads would overlap many times over)
  int seg = uK0 + (gl_InstanceID % uSegs) * uStride;
  int nx = min(seg + uStride, uLast);
  int b = gl_InstanceID / uSegs;
  vec4 p0 = pt(seg), p1 = pt(nx);
  float dtS = max(p1.z - p0.z, 1e-6);
  float a0 = clamp((uWin.x - p0.z) / dtS, 0.0, 1.0), a1 = clamp((uWin.y - p0.z) / dtS, 0.0, 1.0);
  if (seg >= uLast || p1.z < uWin.x || p0.z > uWin.y || a1 <= a0) { cull(); return; }
  vec2 P0 = at(p0), P1 = at(p1);
  vec2 d0 = P1 - at(pt(seg - uStride)), d1 = at(pt(nx + uStride)) - P0;
  vec2 n0 = normalize(vec2(-d0.y, d0.x) + 1e-9), n1 = normalize(vec2(-d1.y, d1.x) + 1e-9);
  float s0 = mix(p0.w, p1.w, a0), s1 = mix(p0.w, p1.w, a1);
  vec2 A = mix(P0, P1, a0), B = mix(P0, P1, a1);
  vec2 nA = normalize(mix(n0, n1, a0)), nB = normalize(mix(n0, n1, a1));
  float size = uInfo.z, S = max(uInfo.y, 1e-4), seed = uInfo.w;
  float fb = float(b);
  float h1 = hsh(fb * 7.31 + seed * 13.7), h2 = hsh(fb * 3.17 + seed * 5.3 + 1.0), h3 = hsh(fb * 11.9 + seed * 2.9 + 2.0);
  float off = ((fb + 0.5) / float(uB)) * 2.0 - 1.0 + (h1 - 0.5) * 1.4 / float(uB);
  float win = max(uWin.w - uWin.z, 1e-4);
  float la, lb, ra, rb, alpha;
  if (uWisp == 0) {
    // a brush : it lands narrow and lifts a little narrower, its bristles wave slowly
    float tA = (0.45 + 0.55 * smoothstep(0.0, size * 2.0, s0)) * (0.55 + 0.45 * smoothstep(0.0, size * 3.0, S - s0));
    float tB = (0.45 + 0.55 * smoothstep(0.0, size * 2.0, s1)) * (0.55 + 0.45 * smoothstep(0.0, size * 3.0, S - s1));
    float k = 1.3 / max(size, 0.004);
    float wa = uSway * size * 0.16 * sin(s0 * k + uT * (0.9 + h2) + h1 * 6.283);
    float wb = uSway * size * 0.16 * sin(s1 * k + uT * (0.9 + h2) + h1 * 6.283);
    la = off * size * 0.5 * tA + wa;
    lb = off * size * 0.5 * tB + wb;
    float rr = max(0.6 * uPx, size / float(uBn) * (0.6 + 0.7 * h2));
    ra = rr * (0.55 + 0.45 * tA);
    rb = rr * (0.55 + 0.45 * tB);
    alpha = 0.45 + 0.5 * h3;
  } else {
    // a wisp : fine hairs that fan out and curl behind the head, thinner and fainter
    // the farther behind they are
    float ba = max(0.0, uWin.w - s0), bb = max(0.0, uWin.w - s1);
    float kw = 16.0 + 10.0 * h2;
    float wsa = (0.12 * size + 0.22 * ba) * uSway * sin(s0 * kw - uT * (1.6 + h1) + h3 * 6.283);
    float wsb = (0.12 * size + 0.22 * bb) * uSway * sin(s1 * kw - uT * (1.6 + h1) + h3 * 6.283);
    la = off * (size * 0.32 + uSpread * ba * 0.45) + wsa;
    lb = off * (size * 0.32 + uSpread * bb * 0.45) + wsb;
    float rr = max(0.7 * uPx, size * 0.05 * (0.6 + 0.8 * h2));
    ra = rr * (1.0 - 0.7 * clamp(ba / win, 0.0, 1.0));
    rb = rr * (1.0 - 0.7 * clamp(bb / win, 0.0, 1.0));
    alpha = (0.55 + 0.4 * h3) * (1.0 - 0.7 * clamp((ba + bb) * 0.5 / win, 0.0, 1.0));
  }
  A += nA * la;
  B += nB * lb;
  // the tail of what shows fades in, the head is fresh paint
  float sm = (s0 + s1) * 0.5;
  alpha *= smoothstep(uWin.z, uWin.z + max(0.08 * win, size * 0.6), sm) * uLook.y;
  if (alpha <= 0.003) { cull(); return; }
  vec2 c = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  float R = max(ra, rb) + 1.5 * uPx;
  vec2 ba2 = B - A;
  float L = length(ba2);
  vec2 dx = L > 1e-6 ? ba2 / L : vec2(1.0, 0.0);
  vec2 dy = vec2(-dx.y, dx.x);
  vec2 P = (A + B) * 0.5 + dx * c.x * (L * 0.5 + R) + dy * c.y * R;
  vP = P;
  vAB = vec4(A, B);
  // two segments meet on one line (the joint's own normal) : each keeps its side of it,
  // so a translucent bristle is painted once at its joints (no beads, no seams)
  vR = vec4(ra, rb, a0 <= 0.0 && seg > 0 ? 1.0 : 0.0, a1 >= 1.0 && nx < uLast ? 1.0 : 0.0);
  vCut = vec4(nA.y, -nA.x, nB.y, -nB.x);
  vS = vec4(s0, s1, h1 * 40.0 + seed, S);
  vC = vec4(uColor * (0.9 + 0.2 * h2), alpha);
  vCarry = uStart + (nA * la) / uFrame;
  vDepth = uLook.z - fb / ${DEPTH_STEPS}.0;
  gl_Position = vec4(P / uFrame * 2.0, 0.0, 1.0);
}`

// ── Crosshatching : ticks laid along the stroke as the head passes ────────────
const HATCH_VS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uPath;
uniform int uRow, uLast, uJ0;
uniform vec4 uWin, uInfo, uLook;
uniform vec3 uColor;
uniform vec2 uStart, uFrame;
uniform float uT, uSway, uPx, uGap, uAngle, uAcross, uDry;
out vec2 vP;
flat out vec4 vAB;
flat out vec4 vR;
flat out vec4 vCut;
flat out vec4 vS;
flat out vec4 vC;
flat out vec2 vCarry;
flat out float vDepth;
// third-party: Hash without Sine
float hsh(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
vec4 pt(int k) { return texelFetch(uPath, ivec2(clamp(k, 0, uLast), uRow), 0); }
void cull() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
void main() {
  int fam = gl_InstanceID % 2;
  int j = uJ0 + gl_InstanceID / 2;
  float size = uInfo.z, S = uInfo.y, seed = uInfo.w;
  float fj = float(j) + float(fam) * 0.5;
  float h1 = hsh(fj * 7.31 + seed * 13.7), h2 = hsh(fj * 3.17 + seed * 5.3 + 1.0), h3 = hsh(fj * 11.9 + seed * 2.9 + 2.0);
  float sj = (fj + 0.5 + (h1 - 0.5) * 0.35) * uGap;
  if (sj < uWin.z || sj > uWin.w || sj > S || h3 < uDry * 0.6) { cull(); return; }
  // the point at that arc : a search along the row (arc only grows)
  int lo = 0, hi = uLast;
  for (int i = 0; i < 11; i++) {
    if (hi - lo <= 1) break;
    int mid = (lo + hi) / 2;
    if (pt(mid).w <= sj) lo = mid; else hi = mid;
  }
  vec4 q0 = pt(lo), q1 = pt(hi);
  float f = clamp((sj - q0.w) / max(q1.w - q0.w, 1e-7), 0.0, 1.0);
  vec2 Pq = (mix(q0.xy, q1.xy, f) - 0.5) * uFrame;
  float t = mix(q0.z, q1.z, f);
  vec2 tg = (q1.xy - q0.xy) * uFrame;
  float ta = atan(tg.y, tg.x + 1e-9);
  // ticks at one angle (and its square for the cross) or turned to the stroke
  float ang = uAcross > 0.5 ? ta + (fam == 0 ? 0.785 : -0.785) : uAngle + float(fam) * 1.5708;
  ang += (h2 - 0.5) * 0.2 + uSway * 0.12 * sin(uT * 2.1 + fj * 1.7);
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 nrm = vec2(-tg.y, tg.x) / max(length(tg), 1e-7);
  float Lh = size * (0.85 + 0.3 * h1);
  vec2 C = Pq + nrm * (h3 - 0.5) * size * 0.35 + uSway * size * 0.04 * vec2(sin(uT * 1.3 + fj), cos(uT * 1.1 + fj * 0.7));
  // a tick is drawn in a moment as the head goes by
  float grow = clamp((uWin.y - t) / 0.12, 0.0, 1.0);
  vec2 A = C - dir * Lh, B = A + dir * 2.0 * Lh * max(grow, 0.02);
  float r = max(0.6 * uPx, size * 0.045 * (0.7 + 0.6 * h2));
  float win = max(uWin.w - uWin.z, 1e-4);
  float alpha = (0.6 + 0.35 * h2) * smoothstep(uWin.z, uWin.z + max(0.08 * win, size * 0.6), sj) * uLook.y;
  vec2 c = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  float R = r + 1.5 * uPx;
  vec2 ba = B - A;
  float L = length(ba);
  vec2 dx = L > 1e-6 ? ba / L : dir;
  vec2 dy = vec2(-dx.y, dx.x);
  vec2 P = (A + B) * 0.5 + dx * c.x * (L * 0.5 + R) + dy * c.y * R;
  vP = P;
  vAB = vec4(A, B);
  vR = vec4(r, r, 0.0, 0.0);
  vCut = vec4(0.0);
  vS = vec4(sj, sj, h1 * 40.0 + seed, S);
  vC = vec4(uColor * (0.9 + 0.2 * h1), alpha);
  vCarry = uStart + (C - Pq) / uFrame;
  vDepth = uLook.z - float(fam) / ${DEPTH_STEPS}.0;
  gl_Position = vec4(P / uFrame * 2.0, 0.0, 1.0);
}`

// One fragment program for all three : a soft capsule, dry-brush breaks along the
// arc, the paint from the color or the picture.
const PAINT_FS = `${FS_HEAD}
uniform sampler2D uSide;
uniform float uPaint, uHasSide, uDry, uPx;
in vec2 vP;
flat in vec4 vAB;
flat in vec4 vR;
flat in vec4 vCut;
flat in vec4 vS;
flat in vec4 vC;
flat in vec2 vCarry;
flat in float vDepth;
out vec4 o;
void main() {
  vec2 a = vAB.xy, ba = vAB.zw - a;
  if (vR.z > 0.5 && dot(vP - a, vCut.xy) < 0.0) discard;
  if (vR.w > 0.5 && dot(vP - vAB.zw, vCut.zw) >= 0.0) discard;
  float ll = dot(ba, ba);
  float t = ll > 0.0 ? clamp(dot(vP - a, ba) / ll, 0.0, 1.0) : 0.0;
  float r = mix(vR.x, vR.y, t);
  float d = length(vP - a - ba * t);
  float cov = clamp((r - d) / uPx + 0.5, 0.0, 1.0);
  if (cov <= 0.01) discard;
  if (uDry > 0.0) {
    // the brush runs dry along the stroke : its bristles break into streaks
    float s = mix(vS.x, vS.y, t);
    float nz = og_vnoise(vec2(s * 46.0, vS.z));
    if (nz < uDry * (0.2 + 0.75 * clamp(s / max(vS.w, 1e-4), 0.0, 1.0))) discard;
  }
  vec3 c = vC.rgb;
  if (uHasSide > 0.5 && uPaint > 0.5) {
    vec2 uv = uPaint < 1.5 ? gl_FragCoord.xy / RENDERSIZE : clamp(vCarry, 0.0, 1.0);
    c = textureLod(uSide, uv, 0.0).rgb;
  }
  float al = cov * vC.a;
  // (a stronger cover of the same bristle may still pass : never a weaker one)
  gl_FragDepth = clamp(vDepth - cov * 0.45 / ${DEPTH_STEPS}.0, 0.0, 1.0);
  o = vec4(c * al, al);
}`

// The strokes (premultiplied) over the ground, straight alpha out.
const SHOW_FS = `${FS_HEAD}
uniform sampler2D uP;
uniform vec3 uGround;
uniform float uGroundA;
out vec4 fragColor;
void main() {
  vec4 p = texelFetch(uP, ivec2(gl_FragCoord.xy), 0);
  float a = p.a + uGroundA * (1.0 - p.a);
  vec3 c = p.rgb + uGround * uGroundA * (1.0 - p.a);
  fragColor = a > 0.0005 ? vec4(c / a, a) : vec4(0.0);
}`

const COPY_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
in vec2 vUV;
out vec4 o;
void main() { o = texture(uTex, vUV); }`

interface Stroke {
  row: number
  pts: Float32Array // u, v, t, s per point
  n: number
  up0: number // first point not uploaded yet
  brush: number
  color: number
  size: number
  seed: number
  start: [number, number]
  drawing: boolean
  ph: number // where its loop is now (stroke seconds)
  b0: number // the beat its synced loop counts from (NaN : not yet)
  born: number // creation order
  fade: number // 1 while it lives, toward 0 as it lifts away
  guest?: boolean // painted for a fresh page that nothing draws yet : gives way to the first strokes
  logId: number
  log: number[] | null
  commit?: (e: HandGestureLog) => void
  t0: number // the layer clock when it began
  last: [number, number, number] // the last point kept
  pend: [number, number, number] | null // the newest point not kept (too close)
  cap: number // seconds it may record
}

interface Walker { x: number; y: number; a: number; vary: number; left: number; gap: number; stroke: Stroke | null }

export class BrushSource implements NativeGenerator {
  private g: EngineGL
  private lineP: Prog
  private hatchP: Prog
  private showP: Prog
  private copyP: Prog
  private path: WebGLTexture
  private P: Target | null = null
  private depth: WebGLRenderbuffer | null = null
  private clock = new SlotClock()
  private inputs: Record<string, number | number[]> = {}
  private side: WebGLTexture | null = null
  private blankTex: WebGLTexture | null = null
  private clearE = new Edge()
  private strokeE = new Edge()
  private undoE = new Edge()
  private frame: [number, number] = [16 / 9, 1]
  private strokes: Stroke[] = []
  private freeRows: number[] = []
  private bornN = 0
  private now = 0 // the layer clock (s)
  private life = 0 // the living clock (sway), integrated; wrapped at LIFE_WRAP
  private beats = 0 // integrated beats (sync)
  private pointers = new Map<number, Stroke>()
  private walkers: Walker[] = []
  private things = new Map<number, Stroke>()
  private people = new Map<number, Stroke>()
  private pen: Stroke | null = null
  private player = new SynthPlayer()
  private read: GridReadback | null = null
  private cur = new Uint8Array(GRID * GRID)
  private prev = new Uint8Array(GRID * GRID)
  private rgba = new Uint8Array(GRID * GRID * 4)
  private haveGrid = false
  private lastGridAt = 0
  private rngS = Math.floor(Math.random() * 2147483646) + 1
  private seedN = Math.random() * 40
  private turn = 0
  private rawOps: readonly HandGestureLog[] | undefined = undefined
  private pendingOps: readonly HandGestureLog[] | null = null
  /** Log ids this engine has seen (shown, or lifted away by the cap). */
  private known = new Set<number>()
  private cleared = false
  private undoNow = false
  private strokeNow = false
  private seedNow = true // (a fresh engine : its first frame)
  private fresh = true // (its very first frame : a page for every DRAWS, not only wander)
  private seeding = false

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    const g = (this.g = new EngineGL(gl, 'brushes'))
    this.lineP = g.prog(PAINT_FS, LINE_VS)
    this.hatchP = g.prog(PAINT_FS, HATCH_VS)
    this.showP = g.prog(SHOW_FS)
    this.copyP = g.prog(COPY_FS, VS)
    for (let i = MAXS - 1; i >= 0; i--) this.freeRows.push(i)
    const t = (this.path = gl.createTexture()!)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, PTS, MAXS, 0, gl.RGBA, gl.FLOAT, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindTexture(gl.TEXTURE_2D, null)
  }

  private rand(): number {
    this.rngS = (this.rngS * 16807) % 2147483647
    return (this.rngS - 1) / 2147483646
  }

  // ── Inputs ────────────────────────────────────────────────────────────────
  update(inputs: Record<string, number | number[]>): void {
    this.inputs = { ...inputs }
    this.edges(inputs)
  }

  setInput(name: string, value: number | number[]): void {
    this.inputs[name] = value
    if (typeof value === 'number' && (name === 'clear' || name === 'stroke' || name === 'undo')) this.edges({ [name]: value })
  }

  private edges(I: Record<string, number | number[]>): void {
    if ('clear' in I && this.clearE.fired(num(I, 'clear', 0))) this.cleared = true
    if ('stroke' in I && this.strokeE.fired(num(I, 'stroke', 0))) this.strokeNow = true
    if ('undo' in I && this.undoE.fired(num(I, 'undo', 0))) {
      // a mouse stroke is taken back by the store (its log loses it, one undo step);
      // with none drawn by hand, the newest of the others goes
      if (!this.rawOps?.length) this.undoNow = true
    }
  }

  feed(_audio: WebGLTexture | null, side: WebGLTexture | null): void {
    this.side = side
  }

  handOps(ops: readonly HandGestureLog[] | undefined): void {
    if (ops === this.rawOps) return
    // (a new empty log over an empty one, not just none : Generate's blank page; a log
    // emptied by an undo or CLEAR only takes its own strokes away)
    const blank = ops !== undefined && ops.length === 0 && this.rawOps !== undefined && this.rawOps.length === 0
    this.rawOps = ops
    this.pendingOps = ops ?? []
    if (blank) { this.cleared = true; this.seedNow = true }
  }

  private I(k: string, d: number, lo = 0, hi = 1): number {
    return Math.max(lo, Math.min(hi, num(this.inputs, k, d)))
  }

  // ── Strokes ───────────────────────────────────────────────────────────────
  private brushOf(): number {
    const b = Math.round(num(this.inputs, 'brush', 0))
    return b >= 0 && b < BRUSHES.length ? b : Math.floor(this.rand() * BRUSHES.length)
  }

  private colorOf(): number {
    const n = Math.round(num(this.inputs, 'colorPick', 7))
    if (n >= 1 && n <= 5) return n - 1
    if (n === 7) return (this.turn = (this.turn + 1) % 5)
    return Math.floor(this.rand() * 5)
  }

  private sizeOf(scale = 1): number {
    return (0.01 + 0.11 * Math.pow(this.I('size', 0.35), 1.4)) * scale
  }

  private aliveCount(): number {
    let n = 0
    for (const s of this.strokes) if (s.fade >= 1) n++
    return n
  }

  /** A row for a new stroke : a free one, else the oldest stroke's. */
  private takeRow(): number {
    if (!this.freeRows.length) {
      const old = this.strokes.find((s) => !s.drawing) ?? this.strokes[0]
      this.drop(old)
    }
    return this.freeRows.pop()!
  }

  private drop(s: Stroke | undefined): void {
    if (!s) return
    const i = this.strokes.indexOf(s)
    if (i < 0) return
    this.strokes.splice(i, 1)
    this.freeRows.push(s.row)
    for (const m of [this.pointers, this.things, this.people]) for (const [k, v] of m) if (v === s) m.delete(k)
    if (this.pen === s) this.pen = null
    for (const w of this.walkers) if (w.stroke === s) w.stroke = null
  }

  private begin(u: number, v: number, opts: { log?: boolean; commit?: (e: HandGestureLog) => void; cap?: number; brush?: number; color?: number; size?: number; seed?: number } = {}): Stroke {
    this.seedN = (this.seedN + 0.61803) % 40
    const st: Stroke = {
      row: this.takeRow(), pts: new Float32Array(PTS * 4), n: 0, up0: 0,
      brush: opts.brush ?? this.brushOf(), color: opts.color ?? this.colorOf(), size: opts.size ?? this.sizeOf(), seed: opts.seed ?? this.seedN,
      start: [u, v], drawing: true, ph: 0, b0: NaN, born: this.bornN++, fade: 1,
      logId: opts.log ? 1 + Math.floor(Math.random() * 1e9) : 0, log: opts.log ? [] : null, commit: opts.commit,
      t0: this.now, last: [u, v, 0], pend: null, cap: opts.cap ?? HAND_MAX_S
    }
    if (st.log) st.log.push(1, st.brush, st.color, round(st.size, 5), round(st.seed, 4))
    this.strokes.push(st)
    this.keep(st, u, v, 0)
    // a stroke really drawn : one of the fresh page's guests lifts away
    if (!this.seeding) {
      const gst = this.strokes.find((s) => s.guest && s.fade >= 1)
      if (gst) gst.fade = 0.999
    }
    // the cap : the oldest living stroke lifts away
    const max = Math.round(this.I('count', 24, 1, 48))
    while (this.aliveCount() > max) {
      const old = this.strokes.find((s) => s.fade >= 1 && !s.drawing)
      if (!old) break
      old.fade = 0.999
    }
    return st
  }

  private keep(st: Stroke, u: number, v: number, t: number): void {
    if (st.n >= PTS) return
    const o = st.n * 4
    let s = 0
    if (st.n > 0) {
      const p = st.pts
      s = p[o - 1] + Math.hypot((u - p[o - 4]) * this.frame[0], (v - p[o - 3]) * this.frame[1])
    }
    st.pts[o] = u; st.pts[o + 1] = v; st.pts[o + 2] = t; st.pts[o + 3] = s
    st.n++
    st.last = [u, v, t]
    if (st.log) st.log.push(round(t, 3), round(u, 4), round(v, 4))
  }

  /** A new point of a stroke being drawn (t : its seconds since it began). Kept when
   *  it went far enough; a pause before a move keeps its moment, so the replay waits
   *  where the hand waited. */
  private add(st: Stroke, u: number, v: number, t: number): void {
    if (!st.drawing || st.n >= PTS) return
    const [lu, lv, lt] = st.last
    const d = Math.hypot((u - lu) * this.frame[0], (v - lv) * this.frame[1])
    if (d < MIN_STEP) { st.pend = [u, v, t]; return }
    if (st.pend && st.pend[2] - lt > 0.06 && st.n < PTS - 1) this.keep(st, st.pend[0], st.pend[1], st.pend[2])
    st.pend = null
    this.keep(st, u, v, Math.max(t, st.last[2] + 1e-3))
  }

  private end(st: Stroke): void {
    if (!st.drawing) return
    if (st.pend && st.n < PTS) this.keep(st, st.pend[0], st.pend[1], Math.max(st.pend[2], st.last[2] + 1e-3))
    st.pend = null
    st.drawing = false
    if (st.n < 2) {
      // a dab : a short press of the brush where it was clicked
      const [u, v] = st.start
      this.keep(st, u + (0.6 * st.size) / this.frame[0], v, Math.max(0.08, st.last[2] + 0.08))
    }
    st.ph = this.dur(st)
    if (st.log && st.commit) {
      this.known.add(st.logId)
      st.commit({ k: 'brush', id: st.logId, ev: st.log })
    }
    st.log = null
    st.commit = undefined
  }

  private dur(st: Stroke): number {
    return st.n ? Math.max(0.05, st.pts[(st.n - 1) * 4 + 2]) : 0.05
  }

  pointer(ev: SourcePointer): void {
    const u = ev.u, v = ev.v
    if (ev.phase === 'down') {
      const old = this.pointers.get(ev.pid)
      if (old) this.end(old)
      this.pointers.set(ev.pid, this.begin(u, v, { log: !!ev.commit, commit: ev.commit }))
    } else if (ev.phase === 'move') {
      const st = this.pointers.get(ev.pid)
      if (st) {
        const t = this.now - st.t0
        if (t > st.cap) { this.end(st); this.pointers.delete(ev.pid) } else this.add(st, u, v, t)
      }
    } else {
      const st = this.pointers.get(ev.pid)
      if (st) { this.end(st); this.pointers.delete(ev.pid) }
    }
  }

  pointerHint(): string {
    const b = Math.round(num(this.inputs, 'brush', 0))
    return `drag : paint a ${b >= 0 && b < 3 ? BRUSHES[b] : 'brush'} stroke that keeps living`
  }

  status(): string {
    const n = this.strokes.length
    return `${n} stroke${n === 1 ? '' : 's'} alive`
  }

  event(name: string): void {
    if (name === 'clear') this.cleared = true
    else if (name === 'stroke') this.strokeNow = true
    else if (name === 'undo') this.undoNow = true
  }

  /** A log from the session (or an undo) : the strokes it gained join, the ones it
   *  lost go. Only the changes : what lives on keeps its loop. */
  private syncLog(ops: readonly HandGestureLog[]): void {
    const ids = new Set<number>()
    for (const o of ops) if (o.k === 'brush') ids.add(o.id)
    for (const id of [...this.known]) {
      if (ids.has(id)) continue
      this.known.delete(id)
      this.drop(this.strokes.find((s) => s.logId === id))
    }
    // (a session of more strokes than COUNT reopens its newest)
    const max = Math.round(this.I('count', 24, 1, 48))
    const fresh = ops.filter((o) => o.k === 'brush' && !this.known.has(o.id))
    for (const o of fresh.slice(-max)) this.replayOne(o)
    for (const o of fresh) this.known.add(o.id)
  }

  private replayOne(op: HandGestureLog): void {
    const e = op.ev
    if (e.length < 8 || e[0] !== 1) return
    // (a session file is read as it is : a stroke with a number that is not one is left out)
    if (!e.every(Number.isFinite)) return
    const st = this.begin(e[5 + 1], e[5 + 2], { brush: clampInt(e[1], 0, 2), color: clampInt(e[2], 0, 4), size: Math.max(0.002, Math.min(0.2, e[3])), seed: e[4] })
    st.logId = op.id
    st.n = 0
    for (let i = 5; i + 2 < e.length && st.n < PTS; i += 3) {
      const o = st.n * 4
      const u = e[i + 1], v = e[i + 2]
      const s = st.n > 0 ? st.pts[o - 1] + Math.hypot((u - st.pts[o - 4]) * this.frame[0], (v - st.pts[o - 3]) * this.frame[1]) : 0
      st.pts[o] = u; st.pts[o + 1] = v; st.pts[o + 2] = e[i]; st.pts[o + 3] = s
      st.n++
    }
    st.drawing = false
    st.up0 = 0
    // each reopens at its own moment of its loop (they were drawn one after another)
    st.ph = (fract(st.seed * 7.13) * this.cycle(st))
  }

  /** Seconds of one whole loop at the knobs now. */
  private cycle(st: Stroke): number {
    const D = this.dur(st)
    const replay = Math.round(num(this.inputs, 'replay', 0))
    const hold = this.I('hold', 0.6, 0, 8), rest = this.I('rest', 0.4, 0, 8)
    if (replay === 2) return D
    if (replay === 1) return 2 * D + hold + rest
    return D + hold + this.I('tail', 1, 0.05, 1) * D + rest
  }

  /** What shows of a stroke now : [time at its tail, time at its head]. */
  private windowOf(st: Stroke): [number, number] {
    const D = this.dur(st)
    if (st.drawing) return [0, st.last[2]]
    const replay = Math.round(num(this.inputs, 'replay', 0))
    if (replay === 2) return [0, D]
    const tail = this.I('tail', 1, 0.05, 1) * D
    const hold = this.I('hold', 0.6, 0, 8)
    const c = st.ph
    if (replay === 1) {
      // there and back : the head goes out, holds, comes back
      const head = c <= D ? c : c <= D + hold ? D : Math.max(0, D - (c - D - hold))
      return [head - tail, head]
    }
    const head = Math.min(c, D)
    const from = c <= D + hold ? head - tail : Math.min(D, c - hold - tail)
    return [from, head]
  }

  // ── It draws itself ─────────────────────────────────────────────────────────
  private spawnWalker(): Walker {
    const m = 0.38
    return { x: 0.5 + (this.rand() * 2 - 1) * m, y: 0.5 + (this.rand() * 2 - 1) * m, a: this.rand() * 6.283, vary: this.rand() * 40, left: 0, gap: this.rand() * 0.6, stroke: null }
  }

  private wander(dt: number): void {
    const rate = this.I('rate', 0.45)
    const pace = 0.06 + 0.9 * Math.pow(this.I('pace', 0.4), 1.4)
    const curve = this.I('curve', 0.45)
    const len = this.I('length', 3, 0.3, 20)
    const want = rate <= 0 ? 0 : rate < 0.6 ? 1 : rate < 0.85 ? 2 : 3
    while (this.walkers.length < want) this.walkers.push(this.spawnWalker())
    while (this.walkers.length > want) { const w = this.walkers.pop()!; if (w.stroke) this.end(w.stroke) }
    const fa = this.frame[0]
    for (const w of this.walkers) {
      if (!w.stroke) {
        w.gap -= dt
        if (w.gap > 0) continue
        Object.assign(w, this.spawnWalker())
        w.left = len * (0.6 + 0.8 * this.rand())
        w.stroke = this.begin(w.x, w.y, { cap: len * 2 })
        continue
      }
      this.walk(w, dt, pace, curve, fa)
      this.add(w.stroke, w.x, w.y, this.now - w.stroke.t0)
      w.left -= dt
      if (w.left <= 0 || w.stroke.n >= PTS) {
        this.end(w.stroke)
        w.stroke = null
        // the next stroke after a breath (RATE : how often)
        w.gap = (0.25 + 7 * Math.pow(1 - rate, 2)) * (0.6 + 0.8 * this.rand())
        // (a page with almost nothing on it fills quickly, then breathes at RATE)
        if (this.aliveCount() < 5) w.gap *= 0.25
      }
    }
  }

  /** A gesture : a curving sweep, turned back at the frame's edges. */
  private walk(w: Walker, dt: number, pace: number, curve: number, fa: number): void {
    w.vary += dt
    w.a += (Math.sin(w.vary * 1.3) + Math.sin(w.vary * 0.57 + 1.7)) * curve * dt * 3.2
    const nx = w.x + (Math.cos(w.a) * pace * dt) / fa, ny = w.y + Math.sin(w.a) * pace * dt
    if (nx < 0.06 || nx > 0.94 || ny < 0.06 || ny > 0.94) w.a += dt * 7
    w.x = Math.max(0.02, Math.min(0.98, nx))
    w.y = Math.max(0.02, Math.min(0.98, ny))
  }

  /** A blank page under the wanderer starts with a third of its strokes already
   *  painted, each somewhere in its loop (a Generate or a fresh pick shows a living
   *  page at once instead of filling for a minute). */
  private seedPage(guest = false): void {
    this.seeding = true
    const pace = 0.06 + 0.9 * Math.pow(this.I('pace', 0.4), 1.4)
    const curve = this.I('curve', 0.45)
    const len = this.I('length', 3, 0.3, 20)
    const n = Math.round(this.I('count', 24, 1, 48) / 3)
    const fa = this.frame[0]
    for (let i = 0; i < n; i++) {
      const w = this.spawnWalker()
      const st = this.begin(w.x, w.y)
      const L = len * (0.6 + 0.8 * this.rand())
      for (let t = 1 / 30; t <= L && st.n < PTS; t += 1 / 30) {
        this.walk(w, 1 / 30, pace, curve, fa)
        this.add(st, w.x, w.y, t)
      }
      this.end(st)
      st.ph = this.rand() * this.cycle(st)
      if (guest) st.guest = true
    }
    this.seeding = false
  }

  /** A stroke that follows a pen (`key` : who holds it) : begins, grows, ends at
   *  LENGTH and goes on as the next one. */
  private follow(map: Map<number, Stroke>, seen: Set<number>, key: number, u: number, v: number): void {
    seen.add(key)
    const len = this.I('length', 3, 0.3, 20)
    let st = map.get(key)
    if (st && (this.now - st.t0 > len || st.n >= PTS)) { this.end(st); st = undefined }
    if (!st) { map.set(key, this.begin(u, v, { cap: len * 2 })); return }
    this.add(st, u, v, this.now - st.t0)
  }

  private closeUnseen(map: Map<number, Stroke>, seen: Set<number>): void {
    for (const [k, st] of map) if (!seen.has(k)) { this.end(st); map.delete(k) }
  }

  /** The other layer on a small grid (two frames old : it never waits on the GPU). */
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
      this.read.kick(GRID, GRID, this.side, this.copyP.p, this.copyP.u('uTex'), g.vao, false)
    }
    return !!got
  }

  /** The moving things of the other layer : each one paints its own stroke (the
   *  Synth's finder and tracker, its own instance, with no sound to play). */
  private thingsStep(dt: number, nowMs: number): void {
    if (!this.readSide(nowMs)) return
    const cfg = { ...defaultSynth(), on: true, sens: this.I('sens', 0.8), grid: 'free' as const, voices: 'poly' as const, slide: false }
    const table = new Float32Array([110, 220, 440, 880])
    this.player.step({
      cur: this.cur, prev: this.prev, rgba: this.rgba, fresh: false, dt: Math.max(dt, 1 / 60), nowMs, cfg, table,
      aspect: this.w / Math.max(1, this.h), radial: (x, y) => Math.hypot(x - 0.5, y - 0.5) * 2, beats: 0, bpm: 120, bar: 4, mod: () => undefined
    })
    const seen = new Set<number>()
    for (const t of this.player.playingThings('height', (x, y) => Math.hypot(x - 0.5, y - 0.5) * 2)) this.follow(this.things, seen, t.id, t.x, 1 - t.y)
    this.closeUnseen(this.things, seen)
  }

  /** The people the Room tracker follows : each wrist paints. */
  private peopleStep(): void {
    const seen = new Set<number>()
    if (roomTracker.running()) {
      const mir = roomMirror()
      for (const p of roomTracker.list()) {
        for (const [side, k] of [[0, 9], [1, 10]] as const) {
          if (p.k[k * 3 + 2] < 0.3) continue
          const x = p.k[k * 3], y = p.k[k * 3 + 1]
          this.follow(this.people, seen, p.id * 2 + side, mir ? 1 - x : x, 1 - y)
        }
      }
    }
    this.closeUnseen(this.people, seen)
  }

  /** The pen : PEN X / PEN Y (modulators move it) paint while PEN is on. */
  private penStep(): void {
    const on = num(this.inputs, 'pen', 1) >= 0.5
    const u = this.I('penX', 0.5), v = this.I('penY', 0.5)
    if (on) {
      const len = this.I('length', 3, 0.3, 20)
      if (this.pen && (this.now - this.pen.t0 > len || this.pen.n >= PTS)) { this.end(this.pen); this.pen = null }
      if (!this.pen) this.pen = this.begin(u, v, { cap: len * 2 })
      else this.add(this.pen, u, v, this.now - this.pen.t0)
    } else if (this.pen) { this.end(this.pen); this.pen = null }
  }

  /** STROKE ▸ : one gesture now, a quick sweep. */
  private oneStroke(): void {
    const w = this.spawnWalker()
    const st = this.begin(w.x, w.y)
    const n = 18 + Math.floor(this.rand() * 18)
    const pace = 0.5 + this.rand() * 0.5
    for (let i = 1; i <= n; i++) {
      w.a += (this.rand() - 0.5) * 0.5
      w.x = Math.max(0.02, Math.min(0.98, w.x + (Math.cos(w.a) * pace * 0.03) / this.frame[0]))
      w.y = Math.max(0.02, Math.min(0.98, w.y + Math.sin(w.a) * pace * 0.03))
      this.add(st, w.x, w.y, i * 0.03)
    }
    this.end(st)
  }

  // ── GL ──────────────────────────────────────────────────────────────────────
  private blank(): WebGLTexture {
    const gl = this.g.gl
    if (this.blankTex) return this.blankTex
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.bindTexture(gl.TEXTURE_2D, null)
    this.blankTex = t
    return t
  }

  private ensure(): void {
    if (this.P) return
    const g = this.g, gl = g.gl
    this.P = g.target(this.w, this.h, { float: false })
    this.depth = gl.createRenderbuffer()!
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, this.w, this.h)
    gl.bindRenderbuffer(gl.RENDERBUFFER, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.P.fbo)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  /** The new points of every stroke into its row (only what grew). */
  private upload(): void {
    const gl = this.g.gl
    let bound = false
    for (const st of this.strokes) {
      if (st.up0 >= st.n) continue
      if (!bound) {
        gl.bindTexture(gl.TEXTURE_2D, this.path)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
        bound = true
      }
      // (from the point before : its arc may have been kept before the next was known)
      const a = Math.max(0, st.up0 - 1)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, a, st.row, st.n - a, 1, gl.RGBA, gl.FLOAT, st.pts, a * 4)
      st.up0 = st.n
    }
    if (bound) gl.bindTexture(gl.TEXTURE_2D, null)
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
    this.ensure()
    // (under the dome's fill the view is square : round dabs stay round on the dome)
    this.frame = [domeFill() > 0 ? 1 : this.w / Math.max(1, this.h), 1]
    const dt = this.clock.tick(clockSec)
    this.now += dt
    const nowMs = performance.now()
    const frozen = num(this.inputs, 'freeze', 0) >= 0.5
    const speed = this.I('speed', 1, 0, 4)
    if (!frozen) {
      // (it goes to the GPU as float32 : wrapped so it never grows coarse. The sway's
      // speeds are per-stroke and share no period, so the wrap is one tiny jolt every
      // LIFE_WRAP seconds of sway, over two hours at the default speed)
      this.life = (this.life + dt * speed) % LIFE_WRAP
      this.beats += (dt * speed * tempoBpm()) / 60
    }

    if (this.cleared) {
      this.cleared = false
      for (const st of [...this.strokes]) this.drop(st)
      this.pointers.clear()
      for (const w of this.walkers) w.stroke = null
    }
    if (this.pendingOps) { const o = this.pendingOps; this.pendingOps = null; this.syncLog(o) }
    if (this.seedNow) {
      this.seedNow = false
      // (a fresh pick that the hand, the things, the people or the pen have not reached
      // yet showed only its ground : it starts on a page of guests, each lifting away as
      // a stroke of theirs begins; a CLEAR or Generate's blank page stays blank)
      const fresh = this.fresh
      this.fresh = false
      if (!this.strokes.length) {
        if (Math.round(num(this.inputs, 'draw', 1)) === 1) this.seedPage()
        else if (fresh) this.seedPage(true)
      }
    }
    if (this.undoNow) {
      this.undoNow = false
      let last: Stroke | null = null
      for (const s of this.strokes) if (!s.logId && s.fade >= 1 && (!last || s.born > last.born)) last = s
      if (last) last.fade = 0.999
    }

    // ── who draws ──
    const draw = Math.round(num(this.inputs, 'draw', 1))
    if (dt > 0) {
      if (draw === 1) this.wander(dt)
      else if (this.walkers.length) { for (const w of this.walkers) if (w.stroke) this.end(w.stroke); this.walkers.length = 0 }
      if (draw === 2) this.thingsStep(dt, nowMs)
      else if (this.things.size) this.closeUnseen(this.things, new Set())
      if (draw === 3) this.peopleStep()
      else if (this.people.size) this.closeUnseen(this.people, new Set())
      if (draw === 4) this.penStep()
      else if (this.pen) { this.end(this.pen); this.pen = null }
    }
    if (this.strokeNow) { this.strokeNow = false; this.oneStroke() }

    // ── the loops ──
    const sync = Math.round(num(this.inputs, 'sync', 0))
    const unit = sync === 2 ? 4 : 1
    const beatSec = 60 / Math.max(1, tempoBpm())
    for (const st of [...this.strokes]) {
      if (st.fade < 1) {
        st.fade -= dt * 2
        if (st.fade <= 0) { this.drop(st); continue }
      }
      if (st.drawing || frozen) continue
      const C = Math.max(0.05, this.cycle(st))
      const D = this.dur(st)
      if (sync > 0) {
        // the loop takes a whole number of beats (or bars), and its drawing ends on one
        if (!Number.isFinite(st.b0)) st.b0 = Math.ceil((this.beats + 1e-6) / unit) * unit
        const N = Math.max(unit, Math.round(C / (beatSec * unit)) * unit)
        st.ph = this.beats < st.b0 ? D : (D + fract((this.beats - st.b0) / N) * C) % C
      } else {
        st.b0 = NaN
        st.ph = (st.ph + dt * speed) % C
      }
    }

    this.upload()

    // ── the paint ──
    const P = this.P!
    gl.bindFramebuffer(gl.FRAMEBUFFER, P.fbo)
    gl.viewport(0, 0, this.w, this.h)
    gl.clearColor(0, 0, 0, 0)
    gl.clearDepth(1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LESS)
    gl.depthMask(true)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.bindVertexArray(g.pointVao)
    g.bind(0, this.path)
    g.bind(1, this.side ?? this.blank())

    const I = this.inputs
    const DEF: Array<[number, number, number]> = [[0.92, 0.88, 0.8], [0.78, 0.33, 0.2], [0.18, 0.3, 0.55], [0.85, 0.66, 0.28], [0.48, 0.52, 0.56]]
    const pal = DEF.map((d, i) => col(I, `color${i + 1}`, d))
    const opacity = this.I('opacity', 0.85)
    const density = this.I('density', 0.5)
    const dry = this.I('dry', 0.25)
    const sway = this.I('sway', 0.35)
    const px = 1 / this.h
    const paint = this.side ? Math.round(num(I, 'paint', 0)) : 0
    const hatchAcross = Math.round(num(I, 'hatch', 0)) === 1 ? 1 : 0
    const angle = this.I('angle', 0.785, 0, 3.1416)

    // what shows of each stroke, how many quads and pixels it takes (the budgets thin it)
    type Job = { st: Stroke; tA: number; tB: number; sA: number; sB: number; k0: number; k1: number; B: number; stride: number }
    const jobs: Job[] = []
    let total = 0, fill = 0
    for (const st of this.strokes) {
      if (st.n < 2) continue
      const [tA, tB] = this.windowOf(st)
      if (tB <= tA) continue
      const k0 = Math.max(0, findT(st, tA) - 1), k1 = Math.min(st.n - 1, findT(st, tB) + 1)
      if (k1 <= k0) continue
      const sA = arcAt(st, tA), sB = arcAt(st, tB)
      const B = st.brush === 0 ? Math.round(6 + density * 34) : st.brush === 1 ? Math.round(3 + density * 9) : 2
      const S = st.pts[(st.n - 1) * 4 + 3]
      const segPx = Math.max(0.5, (S / Math.max(1, st.n - 1)) * this.h)
      let stride = 1, quads: number, area: number
      if (st.brush === 2) {
        quads = (Math.ceil((sB - sA) / this.gap(st, density)) + 2) * 2
        const R = st.size * 0.045 * this.h + 1.5
        area = (2 * st.size * this.h + 2 * R) * 2 * R
      } else {
        const R = (st.brush === 0 ? (st.size / B) * 0.95 : st.size * 0.05) * this.h + 1.5
        if (st.brush === 0) stride = Math.max(1, Math.min(8, Math.round((1.5 * R) / segPx)))
        quads = Math.ceil((k1 - k0) / stride) * B
        area = (segPx * stride + 2 * R) * 2 * R
      }
      jobs.push({ st, tA, tB, sA, sB, k0, k1, B, stride })
      total += quads
      fill += quads * area
    }
    const thin = Math.min(1, BUDGET / Math.max(1, total), FILL / Math.max(1, fill))

    const line = this.lineP, hatch = this.hatchP
    const common = (p: Prog): void => {
      p.use().i1('uPath', 0).i1('uSide', 1).f2('RENDERSIZE', this.w, this.h).f2('uFrame', this.frame[0], this.frame[1])
        .f1('uT', this.life).f1('uSway', sway).f1('uPx', px).f1('uDry', dry).f1('uPaint', paint).f1('uHasSide', this.side ? 1 : 0)
    }
    common(line)
    line.f1('uSpread', this.I('spread', 0.5))
    common(hatch)
    hatch.f1('uAngle', angle).f1('uAcross', hatchAcross)
    let cur: Prog | null = null
    for (let r = 0; r < jobs.length; r++) {
      const j = jobs[r], st = j.st
      const p = st.brush === 2 ? hatch : line
      if (p !== cur) { p.use(); cur = p }
      const c = pal[st.color] ?? pal[0]
      const S = st.pts[(st.n - 1) * 4 + 3]
      const depthBase = 1 - (r * 64 + 64) / DEPTH_STEPS
      p.i1('uRow', st.row).i1('uLast', st.n - 1)
        .f4('uWin', j.tA, j.tB, j.sA, j.sB).f4('uInfo', 0, S, st.size, st.seed)
        .f4('uLook', 0, opacity * Math.max(0, Math.min(1, st.fade)), depthBase, 0)
        .f3('uColor', c[0], c[1], c[2]).f2('uStart', st.start[0], st.start[1])
      if (st.brush === 2) {
        const gap = this.gap(st, density) / thin
        const j0 = Math.max(0, Math.floor(j.sA / gap) - 1)
        const n = Math.ceil((j.sB - j.sA) / gap) + 3
        p.i1('uJ0', j0).f1('uGap', gap)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n * 2)
      } else {
        const B = Math.max(st.brush === 0 ? 3 : 2, Math.round(j.B * thin))
        const segs = Math.ceil((j.k1 - j.k0) / j.stride)
        p.i1('uK0', j.k0).i1('uSegs', segs).i1('uStride', j.stride).i1('uB', B).i1('uBn', j.B).i1('uWisp', st.brush === 1 ? 1 : 0)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, segs * B)
      }
    }
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    gl.bindVertexArray(null)

    // ── over the ground ──
    const [gr, gg, gb] = col(I, 'ground', [0.04, 0.04, 0.045])
    this.showP.use().i1('uP', 0).f2('RENDERSIZE', this.w, this.h).f3('uGround', gr, gg, gb).f1('uGroundA', this.I('groundOp', 1))
    g.bind(0, P.tex)
    g.bind(1, null)
    g.draw(targetFbo, this.w, this.h)
    g.done(2)
  }

  /** Crosshatch : the arc between two ticks. */
  private gap(st: Stroke, density: number): number {
    return Math.max(1.5 / this.h, st.size * (1.1 - 0.85 * density) * 0.5)
  }

  dispose(): void {
    const g = this.g, gl = g.gl
    g.freeTarget(this.P)
    this.P = null
    if (this.depth) gl.deleteRenderbuffer(this.depth)
    this.depth = null
    gl.deleteTexture(this.path)
    if (this.blankTex) gl.deleteTexture(this.blankTex)
    this.blankTex = null
    this.read?.dispose()
    this.read = null
    g.dispose()
  }
}

// ── helpers ───────────────────────────────────────────────────────────────────
const round = (x: number, d: number): number => { const k = 10 ** d; return Math.round(x * k) / k }
const fract = (x: number): number => x - Math.floor(x)
const clampInt = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(Number.isFinite(x) ? x : lo)))

/** The last point at or before time t (its index). */
function findT(st: Stroke, t: number): number {
  const p = st.pts
  let lo = 0, hi = st.n - 1
  if (t <= p[2]) return 0
  if (t >= p[hi * 4 + 2]) return hi
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1
    if (p[m * 4 + 2] <= t) lo = m
    else hi = m
  }
  return lo
}

/** How far along the stroke it is at time t. */
function arcAt(st: Stroke, t: number): number {
  const p = st.pts
  const k = findT(st, t)
  if (k >= st.n - 1) return p[(st.n - 1) * 4 + 3]
  const t0 = p[k * 4 + 2], t1 = p[k * 4 + 6]
  const f = t1 > t0 ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 0
  return p[k * 4 + 3] + (p[k * 4 + 7] - p[k * 4 + 3]) * f
}
