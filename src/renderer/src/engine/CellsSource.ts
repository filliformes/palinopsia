// CellsSource : the native Dividing Cells generator (id 'gen-cells'). A mass of
// cells that feeds, splits and folds into coral, gut and brain forms, grown on the
// graphics card.
//
// third-party: Cellular Forms (Lomas 2014, the published model : written from the
// paper, no code taken)
//
// The model, as the paper states it : every cell is one particle linked to the cells
// it touches, the links forming a closed sheet (the surface of a ball at the start).
// Each step a cell moves part of the way toward three targets :
// - SPRING : the average of the places each link alone would push it to, at the
//   links' rest length;
// - PLANAR : the average of its linked cells (it flattens folds and bumps);
// - BULGE : along the sheet's normal, as far as its links in compression would push
//   it out (the cosine rule, averaged over the links);
// with no momentum (a very viscous medium), plus a REPULSION from every cell inside a
// reach that it is NOT linked to (without it the sheet passes through itself). Each
// cell keeps a food level : random amounts, or nutrient made where LIGHT from one
// direction reaches it and shared along the links. Past a threshold it splits : two
// opposite links make the plane of cleavage, the links on one side stay with the
// parent, the other side's go to the daughter, the two on the plane link to both, and
// parent and daughter link to each other.
//
// How it runs here (WebGL2, no compute) : the cells live in float textures (one texel
// a cell : place + food, state, three textures of twelve link indices kept IN RING
// ORDER round the cell, so the cleavage and the normal come straight from the order).
// One step :
//  1. HASH : the cells are scattered as points into a 1024² table by their voxel (the
//     reach's size), four layers deep by depth peeling (the smallest index wins each
//     layer), then packed into one RGBA texture.
//  2. UPDATE : the three targets, the repulsion over the 27 voxels round the cell, food
//     and nutrient; the normal and the cell's link count kept for the next passes.
//  3. SELECT : a cell past its threshold splits only if none of its linked cells that
//     also wants to has a higher draw this step (no two linked cells split at once, so
//     every ring is edited by one split at most per neighbor). It picks the cleavage
//     whose two cells have the fewest links.
//  4. COUNT : a reduction pyramid sums the splitting cells (and the mass's center and
//     size, read back a few frames later for the camera); each splitter finds its rank
//     by walking the pyramid, so its daughter takes the next free slot : n + rank.
//  5. TOPOLOGY : every cell rebuilds its ring from its neighbors' split records (the
//     parent keeps one side, a neighbor on the far side swaps the parent for the
//     daughter, the two on the plane take the daughter beside the parent); the
//     daughters are written by points scattered into their new slots.
// Nothing comes back to the processor except the count and the bounds, two texels,
// read a few frames late through a pixel buffer.
//
// MEMBRANE is the same model on a closed line instead of a sheet : each cell linked to
// the one before and the one after, a daughter born between a cell and the next. The
// line grows and folds like coral; KEEP FLAT holds it in its plane or lets it buckle.
//
// Drawn as lit balls (sphere impostors, the depth exact) or as a smooth sheet (discs
// along the cells' normals) in the shared multisampled buffer, lit by the same light
// that feeds them, with its shadow (a depth map along the light, which also tells the
// cells where the light reaches); or as an X-RAY : density added up through the whole
// mass, as the paper's second rendering does.
//
// Dome (full-dome fill) : stretched like any picture, the view kept square so the mass
// stays round, the camera standing back so it sits in the middle. Never re-projected.

import { EngineGL, SlotClock, Edge, num, col, type Prog, type Target } from './organicGL'
import type { NativeGenerator, SourcePointer } from './nativeGenerators'
import { domeFill } from './domeSignal'
import { acquireMsaa, msaaBuffer, releaseMsaa } from './sharedMsaa'
import { Onset } from './touchInput'
import { audioBus } from './audioIn'
import { glGeneration } from './glGeneration'

const TW = 1024 // the cell textures' width (one texel a cell)
const HASH_W = 1024 // the voxel table (1024 x 1024 buckets, 4 cells each)
const SHADOW = 1024 // the light's depth map
const REST = 1 // the links' rest length (the world's unit)
export const CELLS_MAX = 500_000
const SEED_SUB = 3 // the ball the sheet starts from : an icosphere, 642 cells
const RING_SEED = 64 // the line's first cells
const TAU = Math.PI * 2
const MAX_LEAN = 1.3963

type V3 = [number, number, number]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x)

// The palettes : five stops, deep to light (sRGB).
const PALETTES: string[][] = [
  ['#4a1226', '#9c2d4b', '#d65a5b', '#ee9467', '#f8d0a4'], // flesh
  ['#05262b', '#0f5b5a', '#1f8d8a', '#5fd0c0', '#cff4e8'], // sea
  ['#352f28', '#786d5f', '#b7aa95', '#dfd4bf', '#f7f1e5'], // bone
  ['#1f3214', '#4a6e27', '#7fa23c', '#b6cc66', '#ecefb8'], // moss
  ['#1a0905', '#5a190b', '#ad3e19', '#e7892b', '#ffd47c'], // ember
  ['#090e1d', '#1c2a52', '#39508f', '#7c94c9', '#d9e2f4'], // ink
  ['#1c0e29', '#482462', '#894e9d', '#c98fc4', '#f3d8e9'] // orchid
]
const hex = (s: string): V3 => {
  const n = parseInt(s.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
const PAL_RGB = PALETTES.map((p) => p.map(hex))

// ── shaders ─────────────────────────────────────────────────────────────

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
ivec2 at(int i) { return ivec2(i & 1023, i >> 10); }
uint hashU(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float rnd(int i, int s) { return float(hashU(uint(i) * 1664525u + uint(s) * 1013904223u + 12345u) >> 8) / 16777216.0; }
uint vhash(ivec3 v) { return hashU(uint(v.x) * 73856093u ^ uint(v.y) * 19349663u ^ uint(v.z) * 83492791u) & 1048575u; }
`

// a cell's ring of links, in order (R[0..RN-1]; -1 past it)
const RING = `
uniform sampler2D uL0, uL1, uL2;
float R[12];
int RN;
void loadRing(int i) {
  vec4 a = texelFetch(uL0, at(i), 0), b = texelFetch(uL1, at(i), 0), c = texelFetch(uL2, at(i), 0);
  R[0] = a.x; R[1] = a.y; R[2] = a.z; R[3] = a.w;
  R[4] = b.x; R[5] = b.y; R[6] = b.z; R[7] = b.w;
  R[8] = c.x; R[9] = c.y; R[10] = c.z; R[11] = c.w;
  RN = 0;
  for (int k = 0; k < 12; k++) { if (R[k] < -0.5) break; RN++; }
}
int ri(int k) { return int(R[k] + 0.5); }
`

// 1. HASH : the cells as points into the voxel table, one layer a pass
const HASH_VS = `${HEAD}
uniform sampler2D uPos, uPrev, uMeta;
uniform float uRoi, uCap;
uniform int uLayer;
flat out float vI;
void main() {
  int i = gl_VertexID;
  int n = int(texelFetch(uMeta, ivec2(0, 0), 0).x + 0.5);
  gl_PointSize = 1.0;
  vI = float(i);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (i >= n) return;
  vec3 P = texelFetch(uPos, at(i), 0).xyz;
  uint h = vhash(ivec3(floor(P / uRoi)));
  ivec2 hc = ivec2(int(h & 1023u), int(h >> 10));
  if (uLayer > 0) {
    float prev = texelFetch(uPrev, hc, 0).x;
    if (prev < -0.5 || float(i) <= prev) return;
  }
  vec2 c = (vec2(hc) + 0.5) / 1024.0 * 2.0 - 1.0;
  gl_Position = vec4(c, float(i) / uCap * 2.0 - 1.0, 1.0);
}`
const HASH_FS = `#version 300 es
precision highp float;
flat in float vI;
out vec4 o;
void main() { o = vec4(vI); }`
const PACK_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uA, uB, uC, uD;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  o = vec4(texelFetch(uA, p, 0).x, texelFetch(uB, p, 0).x, texelFetch(uC, p, 0).x, texelFetch(uD, p, 0).x);
}`

// 2. UPDATE : forces, repulsion, food
const UPDATE_FS = `${HEAD}${RING}
uniform sampler2D uPos, uSt, uHash, uShadow, uSide, uMeta;
uniform int uMode, uFeed, uFrame, uThree, uHasSide;
uniform float uSpring, uPlanar, uBulge, uRepel, uRoi, uJit, uFlat, uRate, uShare, uBurst, uLevel, uDt;
uniform vec3 uShift;
uniform vec3 uLd, uLu, uLv;
uniform float uLS;
uniform vec3 uCam, uCR, uCU, uCF;
uniform float uFocal, uAspX;
layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oSt;
layout(location = 2) out vec4 oNrm;
bool linked(int j) {
  for (int k = 0; k < 12; k++) { if (k >= RN) break; if (ri(k) == j) return true; }
  return false;
}
void main() {
  ivec2 fc = ivec2(gl_FragCoord.xy);
  int i = fc.y * 1024 + fc.x;
  int n = int(texelFetch(uMeta, ivec2(0, 0), 0).x + 0.5);
  if (i >= n) { oPos = vec4(0.0); oSt = vec4(0.0); oNrm = vec4(0.0); return; }
  vec4 p4 = texelFetch(uPos, fc, 0);
  vec3 P = p4.xyz;
  float food = p4.w;
  vec4 st = texelFetch(uSt, fc, 0);
  loadRing(i);
  vec3 Lp[12];
  vec3 sumL = vec3(0.0), springT = vec3(0.0);
  float nutN = 0.0;
  for (int k = 0; k < 12; k++) {
    if (k >= RN) break;
    int j = ri(k);
    vec3 L = texelFetch(uPos, at(j), 0).xyz;
    Lp[k] = L;
    sumL += L;
    vec3 d = P - L;
    float len = length(d);
    springT += L + (len > 1e-6 ? d / len : vec3(0.0)) * ${REST.toFixed(1)};
    nutN += texelFetch(uSt, at(j), 0).x;
  }
  float fn = float(max(RN, 1));
  // the normal : the ring's turning (a sheet), or across the line in its plane
  vec3 N = vec3(0.0);
  if (uMode == 0) {
    for (int k = 0; k < 12; k++) {
      if (k >= RN) break;
      int k1 = k + 1 == RN ? 0 : k + 1;
      N += cross(Lp[k] - P, Lp[k1] - P);
    }
  } else if (RN >= 2) {
    vec3 t = Lp[1] - Lp[0];
    N = vec3(t.y, -t.x, 0.0);
  }
  float nl = length(N);
  N = nl > 1e-6 ? N / nl : vec3(0.0, 0.0, 1.0);
  vec3 planarT = RN > 0 ? sumL / fn : P;
  springT = RN > 0 ? springT / fn : P;
  // bulge : how far along the normal each link in compression would push the cell
  float bd = 0.0;
  for (int k = 0; k < 12; k++) {
    if (k >= RN) break;
    vec3 d = Lp[k] - P;
    float dn = dot(d, N);
    float q = ${REST.toFixed(1)} - dot(d, d) + dn * dn;
    if (q > 0.0) bd += sqrt(q) + dn;
  }
  vec3 bulgeT = P + (bd / fn) * N;
  vec3 dP = uSpring * (springT - P) + uPlanar * (planarT - P) + uBulge * (bulgeT - P);
  // repulsion from the cells inside the reach that are not linked
  vec3 off = vec3(0.0);
  float crowd = 0.0;
  ivec3 v0 = ivec3(floor(P / uRoi));
  float r2 = uRoi * uRoi;
  for (int dz = 0; dz < uThree; dz++)
  for (int dy = 0; dy < uThree; dy++)
  for (int dx = 0; dx < uThree; dx++) {
    ivec3 vv = v0 + ivec3(dx - 1, dy - 1, dz - 1);
    uint h = vhash(vv);
    vec4 s = texelFetch(uHash, ivec2(int(h & 1023u), int(h >> 10)), 0);
    for (int c = 0; c < 4; c++) {
      float fj = s[c];
      if (fj < -0.5) break;
      int j = int(fj + 0.5);
      if (j == i) continue;
      vec3 Pj = texelFetch(uPos, at(j), 0).xyz;
      if (ivec3(floor(Pj / uRoi)) != vv) continue;
      vec3 d = P - Pj;
      float d2 = dot(d, d);
      if (d2 >= r2 || d2 < 1e-10) continue;
      if (linked(j)) continue;
      off += (r2 - d2) / r2 * d * inversesqrt(d2);
      crowd += 1.0;
    }
  }
  dP += uRepel * off;
  dP += uJit * 0.06 * (vec3(rnd(i, uFrame * 3), rnd(i, uFrame * 3 + 1), rnd(i, uFrame * 3 + 2)) - 0.5);
  float dl = length(dP);
  if (dl > 0.35) dP *= 0.35 / dl;
  vec3 P2 = P + dP - uShift;
  if (uMode == 1) P2.z *= 1.0 - uFlat;
  // nutrient made here this step
  float prod = 0.0;
  if (uFeed == 0) prod = rnd(i, uFrame * 5 + 3);
  else if (uFeed == 1) {
    vec2 luv = vec2(dot(P, uLu), dot(P, uLv)) / uLS * 0.5 + 0.5;
    float dc = dot(P, -uLd);
    float ds = (texture(uShadow, luv).x * 2.0 - 1.0) * uLS;
    float lit = 1.0 - smoothstep(0.9, 1.9, dc - ds);
    float face = uMode == 0 ? max(0.0, dot(N, uLd)) : 0.35 + 0.65 * max(0.0, dot(N, uLd));
    // (a little everywhere, much where the light reaches : the lit side buds)
    prod = 0.12 + lit * face * 1.4;
  } else if (uFeed == 2) prod = 0.06 + uLevel * 2.0 * rnd(i, uFrame * 5 + 3);
  else {
    // (a trickle without a picture, so it never stands still)
    prod = 0.06;
    // the picture's brightness where the cell shows
    vec3 w = P - uCam;
    float vz = dot(w, uCF);
    if (uHasSide == 1 && vz > 0.05) {
      vec2 sc = vec2(dot(w, uCR) * uFocal / vz * uAspX, dot(w, uCU) * uFocal / vz);
      vec2 uv = sc * 0.5 + 0.5;
      if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
        vec3 c = texture(uSide, uv).rgb;
        prod += dot(c, vec3(0.299, 0.587, 0.114)) * 1.4;
      }
    }
  }
  float nut = mix(st.x, RN > 0 ? nutN / fn : st.x, uShare);
  nut = nut * 0.9 + prod * 0.1;
  food += uRate * (nut + uBurst * rnd(i, uFrame * 7 + 5));
  // concave (in a fold) : positive
  float curv = clamp(dot(planarT - P, N) * 2.0 + crowd * 0.08, -1.0, 1.0);
  oPos = vec4(P2, food);
  oSt = vec4(nut, st.y, st.z + uDt, mix(st.w, curv, 0.25));
  oNrm = vec4(N, float(RN));
}`

// 3. SELECT : who splits this step, and along which cleavage
const SELECT_FS = `${HEAD}${RING}
uniform sampler2D uPos, uNrm, uMeta;
uniform float uThresh;
uniform int uFrame, uMode;
out vec4 o;
float prio(int j) { return rnd(j, uFrame * 13 + 7); }
void main() {
  ivec2 fc = ivec2(gl_FragCoord.xy);
  int i = fc.y * 1024 + fc.x;
  int n = int(texelFetch(uMeta, ivec2(0, 0), 0).x + 0.5);
  o = vec4(0.0);
  if (i >= n) return;
  if (texelFetch(uPos, fc, 0).w < uThresh) return;
  loadRing(i);
  if (uMode == 0 && RN < 3) return;
  if (uMode == 1 && RN != 2) return;
  float pi = prio(i);
  for (int k = 0; k < 12; k++) {
    if (k >= RN) break;
    int j = ri(k);
    if (texelFetch(uPos, at(j), 0).w >= uThresh) {
      float pj = prio(j);
      if (pj > pi || (pj == pi && j > i)) return;
    }
  }
  if (uMode == 1) { o = vec4(1.0, 0.0, 1.0, 2.0); return; }
  int start = int(rnd(i, uFrame * 17 + 1) * float(RN));
  int best = -1;
  float bestC = 1e9;
  int half_ = RN / 2;
  for (int t = 0; t < 12; t++) {
    if (t >= RN) break;
    int a = (start + t) % RN;
    int b = (a + half_) % RN;
    float da = texelFetch(uNrm, at(ri(a)), 0).w;
    float db = texelFetch(uNrm, at(ri(b)), 0).w;
    if (da <= 9.5 && db <= 9.5 && da + db < bestC) { bestC = da + db; best = a; }
  }
  if (best < 0) return;
  o = vec4(1.0, float(best), float((best + half_) % RN), float(RN));
}`

// 4. COUNT : the reduction pyramid (A : splitters + the sum of places; B : the farthest)
const BASE_FS = `${HEAD}
uniform sampler2D uSel, uPos, uMeta, uSt;
uniform ivec2 uSrc;
layout(location = 0) out vec4 oA;
layout(location = 1) out vec4 oB;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); // (level 1 sits at the atlas's left edge)
  int n = int(texelFetch(uMeta, ivec2(0, 0), 0).x + 0.5);
  vec4 A = vec4(0.0), B = vec4(0.0);
  for (int k = 0; k < 4; k++) {
    ivec2 q = p * 2 + ivec2(k & 1, k >> 1);
    if (q.x >= uSrc.x || q.y >= uSrc.y) continue;
    int i = q.y * 1024 + q.x;
    if (i >= n) continue;
    vec3 P = texelFetch(uPos, q, 0).xyz;
    A += vec4(texelFetch(uSel, q, 0).x, P);
    B = max(B, vec4(length(P), texelFetch(uSt, q, 0).y, 0.0, 0.0));
  }
  oA = A;
  oB = B;
}`
const LEVEL_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uA, uB;
uniform ivec2 uSrcOff, uSrcSize, uDstOff;
layout(location = 0) out vec4 oA;
layout(location = 1) out vec4 oB;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) - uDstOff;
  vec4 A = vec4(0.0), B = vec4(0.0);
  for (int k = 0; k < 4; k++) {
    ivec2 q = p * 2 + ivec2(k & 1, k >> 1);
    if (q.x >= uSrcSize.x || q.y >= uSrcSize.y) continue;
    A += texelFetch(uA, q + uSrcOff, 0);
    B = max(B, texelFetch(uB, q + uSrcOff, 0));
  }
  oA = A;
  oB = B;
}`
// the count : n grows by the splitters, as far as the cap and the step's allowance
const META_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uMeta, uTopA, uTopB;
uniform ivec2 uTop;
uniform float uCap, uAllow;
out vec4 o;
void main() {
  vec4 m = texelFetch(uMeta, ivec2(0, 0), 0);
  vec4 A = texelFetch(uTopA, uTop, 0);
  vec4 B = texelFetch(uTopB, uTop, 0);
  float n = m.x;
  if (gl_FragCoord.x < 1.0) {
    float births = min(A.x, max(0.0, min(uAllow, uCap - n)));
    o = vec4(n + births, births, A.x, B.y);
  } else o = vec4(A.yzw / max(n, 1.0), B.x);
}`
// each splitter's rank among the splitters (the pyramid walked up) : its daughter's slot
const RANK_FS = `${HEAD}
uniform sampler2D uSel, uMeta, uAt0, uAt1;
uniform int uLevels;
uniform int uAtl[14];
uniform ivec2 uOff[14];
uniform ivec2 uSz[14];
out vec4 o;
float lv(int l, ivec2 q) {
  if (q.x >= uSz[l].x || q.y >= uSz[l].y) return 0.0;
  if (l == 0) return texelFetch(uSel, q, 0).x;
  return uAtl[l] == 0 ? texelFetch(uAt0, q + uOff[l], 0).x : texelFetch(uAt1, q + uOff[l], 0).x;
}
void main() {
  ivec2 fc = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uSel, fc, 0);
  o = vec4(-1.0, 0.0, 0.0, 0.0);
  if (s.x < 0.5) return;
  vec4 m = texelFetch(uMeta, ivec2(0, 0), 0);
  float births = m.y, nOld = m.x - m.y;
  float rank = 0.0;
  ivec2 q = fc;
  for (int l = 0; l < 14; l++) {
    if (l >= uLevels) break;
    ivec2 base = (q / 2) * 2;
    int c = (q.x & 1) + 2 * (q.y & 1);
    for (int k = 0; k < 3; k++) {
      if (k >= c) break;
      rank += lv(l, base + ivec2(k & 1, k >> 1));
    }
    q = q / 2;
  }
  if (rank + 0.5 > births) return;
  o = vec4(nOld + rank, s.y, s.z, s.w);
}`

// 5. TOPOLOGY : every cell's new ring (and a parent's new place)
const SPLITDIR = `
// which way the daughter goes : toward its side of the cleavage, in the sheet
vec3 splitDir(vec3 P, vec3 N, int a, int b) {
  vec3 dd = vec3(0.0);
  int span = (b - a + RN) % RN;
  for (int k = 0; k < 12; k++) {
    if (k >= RN) break;
    int rel = (k - a + RN) % RN;
    float s = rel == 0 || rel == span ? 0.0 : rel < span ? -1.0 : 1.0;
    dd += s * (texelFetch(uPos, at(ri(k)), 0).xyz - P);
  }
  dd -= N * dot(dd, N);
  if (dot(dd, dd) < 1e-8) dd = cross(N, texelFetch(uPos, at(ri(a)), 0).xyz - texelFetch(uPos, at(ri(b)), 0).xyz);
  float l = length(dd);
  return l > 1e-6 ? dd / l : vec3(1.0, 0.0, 0.0);
}
`
const TOPO_FS = `${HEAD}${RING}
uniform sampler2D uPos, uSt, uNrm, uDau, uMeta;
uniform int uMode, uFrame;
uniform float uThresh;
layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oSt;
layout(location = 2) out vec4 oL0;
layout(location = 3) out vec4 oL1;
layout(location = 4) out vec4 oL2;
${SPLITDIR}
float Q[12];
int QN;
void loadQ(int j) {
  vec4 a = texelFetch(uL0, at(j), 0), b = texelFetch(uL1, at(j), 0), c = texelFetch(uL2, at(j), 0);
  Q[0] = a.x; Q[1] = a.y; Q[2] = a.z; Q[3] = a.w;
  Q[4] = b.x; Q[5] = b.y; Q[6] = b.z; Q[7] = b.w;
  Q[8] = c.x; Q[9] = c.y; Q[10] = c.z; Q[11] = c.w;
  QN = 0;
  for (int k = 0; k < 12; k++) { if (Q[k] < -0.5) break; QN++; }
}
float O[12];
int M;
void main() {
  ivec2 fc = ivec2(gl_FragCoord.xy);
  int i = fc.y * 1024 + fc.x;
  vec4 m = texelFetch(uMeta, ivec2(0, 0), 0);
  int nOld = int(m.x - m.y + 0.5);
  if (i >= nOld) {
    oPos = vec4(0.0); oSt = vec4(0.0);
    oL0 = vec4(-1.0); oL1 = vec4(-1.0); oL2 = vec4(-1.0);
    return;
  }
  vec4 p4 = texelFetch(uPos, fc, 0);
  vec4 st = texelFetch(uSt, fc, 0);
  loadRing(i);
  for (int k = 0; k < 12; k++) O[k] = -1.0;
  M = 0;
  vec4 me = texelFetch(uDau, fc, 0);
  if (me.x > -0.5) {
    // I split : one side of the cleavage, then my daughter
    float d = me.x;
    int a = int(me.y + 0.5), b = int(me.z + 0.5);
    if (uMode == 1) {
      O[0] = R[0]; O[1] = d; M = 2;
    } else {
      bool on = true;
      for (int t = 0; t < 12; t++) {
        if (t >= RN) break;
        int k = (a + t) % RN;
        if (on && M < 11) { O[M] = R[k]; M++; }
        if (k == b) on = false;
      }
      O[M] = d; M++;
      vec3 N = texelFetch(uNrm, fc, 0).xyz;
      p4.xyz -= splitDir(p4.xyz, N, a, b) * 0.25;
    }
    p4.w = rnd(i, uFrame * 11 + 2) * 0.25 * uThresh;
    st.y += 1.0;
  } else {
    // (each entry gives one or two cells, written in place : no helper, no continue,
    // which ANGLE's translation once dropped silently)
    for (int e = 0; e < 12; e++) {
      if (e >= RN) break;
      int j = ri(e);
      vec4 rj = texelFetch(uDau, at(j), 0);
      float v1 = R[e], v2 = -1.0;
      if (rj.x > -0.5) {
        if (uMode == 1) {
          // my previous cell split : its daughter is now before me
          if (e == 0) v1 = rj.x;
        } else {
          loadQ(j);
          int r = -1;
          for (int k = 0; k < 12; k++) { if (k >= QN) break; if (r < 0 && int(Q[k] + 0.5) == i) r = k; }
          int a = int(rj.y + 0.5), b = int(rj.z + 0.5);
          if (r >= 0) {
            if (r == a || r == b) {
              // on the plane of cleavage : keep the parent, the daughter beside it
              float x = r == a ? Q[(a - 1 + QN) % QN] : Q[(b + 1) % QN];
              int en = e + 1 == RN ? 0 : e + 1;
              if (abs(R[en] - x) < 0.5) { v1 = R[e]; v2 = rj.x; }
              else { v1 = rj.x; v2 = R[e]; }
            } else if ((r - a + QN) % QN >= (b - a + QN) % QN) v1 = rj.x; // the daughter's side
          }
        }
      }
      if (M < 12) { O[M] = v1; M++; }
      if (v2 > -0.5 && M < 12) { O[M] = v2; M++; }
    }
  }
  oPos = p4;
  oSt = st;
  oL0 = vec4(O[0], O[1], O[2], O[3]);
  oL1 = vec4(O[4], O[5], O[6], O[7]);
  oL2 = vec4(O[8], O[9], O[10], O[11]);
}`
// the daughters, scattered as points into their new slots
const BIRTH_VS = `${HEAD}${RING}
uniform sampler2D uPos, uSt, uNrm, uDau, uMeta;
uniform int uMode, uFrame;
uniform float uThresh, uTexH;
flat out vec4 vPos, vSt, vL0, vL1, vL2;
${SPLITDIR}
void main() {
  int p = gl_VertexID;
  gl_PointSize = 1.0;
  gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
  vPos = vSt = vL0 = vL1 = vL2 = vec4(0.0);
  vec4 m = texelFetch(uMeta, ivec2(0, 0), 0);
  int nOld = int(m.x - m.y + 0.5);
  if (p >= nOld) return;
  vec4 rec = texelFetch(uDau, at(p), 0);
  if (rec.x < -0.5) return;
  int d = int(rec.x + 0.5);
  loadRing(p);
  vec4 p4 = texelFetch(uPos, at(p), 0);
  vec4 st = texelFetch(uSt, at(p), 0);
  float O[12];
  for (int k = 0; k < 12; k++) O[k] = -1.0;
  int M = 0;
  vec3 P = p4.xyz;
  if (uMode == 1) {
    O[0] = float(p); O[1] = R[1]; M = 2;
    P = 0.5 * (P + texelFetch(uPos, at(ri(1)), 0).xyz);
  } else {
    int a = int(rec.y + 0.5), b = int(rec.z + 0.5);
    for (int t = 0; t < 12; t++) {
      if (t >= RN) break;
      int k = (b + t) % RN;
      if (M < 11) { O[M] = R[k]; M++; }
      if (k == a) break;
    }
    O[M] = float(p); M++;
    vec3 N = texelFetch(uNrm, at(p), 0).xyz;
    P += splitDir(P, N, a, b) * 0.25;
  }
  vPos = vec4(P, rnd(d, uFrame * 11 + 3) * 0.25 * uThresh);
  vSt = vec4(st.x, st.y + 1.0, 0.0, st.w);
  vL0 = vec4(O[0], O[1], O[2], O[3]);
  vL1 = vec4(O[4], O[5], O[6], O[7]);
  vL2 = vec4(O[8], O[9], O[10], O[11]);
  ivec2 t = at(d);
  gl_Position = vec4((float(t.x) + 0.5) / 1024.0 * 2.0 - 1.0, (float(t.y) + 0.5) / uTexH * 2.0 - 1.0, 0.0, 1.0);
}`
const BIRTH_FS = `#version 300 es
precision highp float;
flat in vec4 vPos, vSt, vL0, vL1, vL2;
layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oSt;
layout(location = 2) out vec4 oL0;
layout(location = 3) out vec4 oL1;
layout(location = 4) out vec4 oL2;
void main() { oPos = vPos; oSt = vSt; oL0 = vL0; oL1 = vL1; oL2 = vL2; }`

// the light's depth map : every cell a disc seen from the light
const SHADOW_VS = `${HEAD}
uniform sampler2D uPos, uMeta;
uniform vec3 uLd, uLu, uLv;
uniform float uLS, uRad;
out vec2 vC;
out float vD;
void main() {
  int i = gl_InstanceID;
  int n = int(texelFetch(uMeta, ivec2(0, 0), 0).x + 0.5);
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vC = c;
  if (i >= n) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vD = 1.0; return; }
  vec3 P = texelFetch(uPos, at(i), 0).xyz + (uLu * c.x + uLv * c.y) * uRad;
  vD = dot(P, -uLd) / uLS;
  gl_Position = vec4(dot(P, uLu) / uLS, dot(P, uLv) / uLS, vD, 1.0);
}`
const SHADOW_FS = `#version 300 es
precision highp float;
uniform float uLS, uRad;
in vec2 vC;
in float vD;
out vec4 o;
void main() {
  float q = dot(vC, vC);
  if (q > 1.0) discard;
  gl_FragDepth = clamp((vD - sqrt(1.0 - q) * uRad / uLS) * 0.5 + 0.5, 0.0, 1.0);
  o = vec4(0.0);
}`

// the picture : balls (sphere impostors), a sheet (discs along the normals), or x-ray
const DRAW_VS = `${HEAD}
uniform sampler2D uPos, uSt, uNrm, uMeta, uSide;
uniform vec3 uCam, uCR, uCU, uCF;
uniform float uFocal, uAspX, uNear, uFar, uSize, uThrob, uGenMax;
uniform int uLook, uColorBy, uHasSide;
uniform vec3 uPal[5];
out vec3 vW;
out vec3 vC;
out vec3 vN;
out vec2 vLoc;
out float vR;
out vec3 vCol;
out float vCurv;
vec3 ramp(float t) {
  t = clamp(t, 0.0, 1.0) * 4.0;
  int k = int(min(floor(t), 3.0));
  return mix(uPal[k], uPal[k + 1], t - float(k));
}
void main() {
  int i = gl_InstanceID;
  int n = int(texelFetch(uMeta, ivec2(0, 0), 0).x + 0.5);
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vLoc = c;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vW = vC = vN = vCol = vec3(0.0); vR = 0.0; vCurv = 0.0;
  if (i >= n) return;
  vec4 p4 = texelFetch(uPos, at(i), 0);
  vec4 st = texelFetch(uSt, at(i), 0);
  vec3 N = texelFetch(uNrm, at(i), 0).xyz;
  vec3 P = p4.xyz;
  // a newborn swells into place
  float r = uSize * 0.62 * (0.55 + 0.45 * smoothstep(0.0, 0.6, st.z)) * (1.0 + uThrob);
  vec3 W;
  if (uLook == 1 && dot(N, N) > 0.5) {
    vec3 t1 = normalize(cross(N, abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 t2 = cross(N, t1);
    W = P + (t1 * c.x + t2 * c.y) * r * 2.1;
  } else {
    W = P + (uCR * c.x + uCU * c.y) * r * 1.35;
  }
  vec3 w = W - uCam;
  float vz = dot(w, uCF);
  if (vz < uNear) return;
  float d01 = (1.0 / uNear - 1.0 / vz) / (1.0 / uNear - 1.0 / uFar);
  gl_Position = vec4(dot(w, uCR) * uFocal * uAspX, dot(w, uCU) * uFocal, (d01 * 2.0 - 1.0) * vz, vz);
  vW = W; vC = P; vN = N; vR = r; vCurv = st.w;
  float t = uColorBy == 0 ? st.y / uGenMax : uColorBy == 1 ? st.x * 1.4 : uColorBy == 2 ? 1.0 - exp(-st.z / 40.0) : 0.0;
  // (the first cells a fifth up the palette : its deepest stop is nearly the ground)
  vCol = ramp(0.2 + 0.8 * t);
  if (uColorBy == 3 && uHasSide == 1) {
    vec3 cw = P - uCam;
    float cz = max(dot(cw, uCF), 0.05);
    vec2 uv = vec2(dot(cw, uCR) * uFocal / cz * uAspX, dot(cw, uCU) * uFocal / cz) * 0.5 + 0.5;
    vCol = texture(uSide, clamp(uv, 0.0, 1.0)).rgb;
  } else if (uColorBy == 3) vCol = ramp(0.2 + 0.8 * st.y / uGenMax);
}`
const DRAW_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uShadow;
uniform vec3 uCam, uCF, uLd, uLu, uLv, uLightCol;
uniform float uNear, uFar, uLS, uShadowK, uRim, uBias;
uniform int uLook, uMat;
in vec3 vW;
in vec3 vC;
in vec3 vN;
in vec2 vLoc;
in float vR;
in vec3 vCol;
in float vCurv;
out vec4 o;
float d01(float vz) { return (1.0 / uNear - 1.0 / vz) / (1.0 / uNear - 1.0 / uFar); }
float lightAt(vec3 X) {
  vec2 luv = vec2(dot(X, uLu), dot(X, uLv)) / uLS * 0.5 + 0.5;
  float dc = dot(X, -uLd);
  // (a 3x3 look, softened)
  float lit = 0.0;
  for (int k = 0; k < 9; k++) {
    vec2 q = luv + vec2(float(k % 3) - 1.0, float(k / 3) - 1.0) * (0.7 / ${SHADOW.toFixed(1)});
    float ds = (texture(uShadow, q).x * 2.0 - 1.0) * uLS;
    lit += 1.0 - smoothstep(0.35 + uBias, 1.2 + uBias, dc - ds);
  }
  return lit / 9.0;
}
void main() {
  vec3 X, N;
  float a = 1.0;
  if (uLook == 1 && dot(vN, vN) > 0.5) {
    float q = length(vLoc);
    a = clamp((1.0 - q) / max(fwidth(q), 1e-4) + 0.5, 0.0, 1.0);
    if (a <= 0.0) discard;
    X = vW;
    N = normalize(vN);
    if (dot(N, uCam - X) < 0.0) N = -N;
    // (each disc a shallow dome : the seams between them melt into one skin)
    vec3 t1 = normalize(cross(N, abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 t2 = cross(N, t1);
    N = normalize(N + (t1 * vLoc.x + t2 * vLoc.y) * 0.45);
    gl_FragDepth = gl_FragCoord.z;
  } else {
    vec3 rd = normalize(vW - uCam);
    vec3 oc = uCam - vC;
    float b = dot(oc, rd);
    float dist = sqrt(max(dot(oc, oc) - b * b, 0.0));
    a = clamp((vR - dist) / max(fwidth(dist), 1e-5) + 0.5, 0.0, 1.0);
    if (a <= 0.0) discard;
    float h = vR * vR - dist * dist;
    float t = -b - sqrt(max(h, 0.0));
    X = uCam + rd * t;
    N = normalize(X - vC);
    gl_FragDepth = clamp(d01(dot(X - uCam, uCF)), 0.0, 1.0);
  }
  vec3 V = normalize(uCam - X);
  float lit = mix(1.0, lightAt(X), uShadowK);
  float nd = dot(N, uLd);
  float ao = clamp(1.0 - max(vCurv, 0.0) * 0.9, 0.25, 1.0);
  vec3 H = normalize(uLd + V);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 c;
  if (uMat == 1) {
    // matte : a white clay lit from all round, the folds dark
    float diff = max(nd, 0.0);
    c = vCol * (0.42 * ao * ao + 0.7 * diff * lit * uLightCol);
  } else if (uMat == 2) {
    // glossy : wet, a sharp highlight and a bright rim
    float diff = max(nd, 0.0);
    float sp = pow(max(dot(N, H), 0.0), 70.0) * 1.3 * lit;
    c = vCol * (0.16 * ao + 0.85 * diff * lit * uLightCol) + sp * uLightCol + fres * uRim * 0.6 * vCol;
  } else {
    // wax : light wraps round, the shadow side glows warm through
    float diff = clamp((nd + 0.45) / 1.45, 0.0, 1.0);
    float sss = (1.0 - abs(nd)) * 0.35;
    float sp = pow(max(dot(N, H), 0.0), 18.0) * 0.18 * lit;
    c = vCol * (0.3 * ao + 1.15 * diff * mix(0.4, 1.0, lit) * uLightCol) + vCol * vCol * sss * ao + sp * uLightCol + fres * uRim * 0.5 * vCol;
  }
  // Alpha to coverage : the square root lands at a (PointCloudSource's note)
  float s = sqrt(a);
  o = vec4(clamp(c, 0.0, 1.0) * s, s);
}`
const XRAY_FS = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 uCam;
uniform float uXray;
in vec3 vW;
in vec3 vC;
in vec3 vN;
in vec2 vLoc;
in float vR;
in vec3 vCol;
in float vCurv;
out vec4 o;
void main() {
  vec3 rd = normalize(vW - uCam);
  vec3 oc = uCam - vC;
  float b = dot(oc, rd);
  float d2 = max(dot(oc, oc) - b * b, 0.0) / (vR * vR);
  if (d2 > 1.0) discard;
  // the ray's length through the ball : its density
  float w = sqrt(1.0 - d2) * uXray;
  o = vec4(vCol * w, w);
}`
// out : the cells over the ground and its glow, faded in and out by the cycle
const SHOW_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uPic;
uniform vec4 uGround;
uniform vec3 uGlowCol;
uniform float uGlow, uFade, uAsp, uXrayK;
uniform int uXray;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 c = texelFetch(uPic, p, 0);
  if (uXray == 1) {
    vec3 col = 1.0 - exp(-c.rgb * uXrayK);
    float a = 1.0 - exp(-c.a * uXrayK);
    c = vec4(col, max(a, max(col.r, max(col.g, col.b))));
  }
  c *= uFade;
  vec2 q = (gl_FragCoord.xy / vec2(textureSize(uPic, 0)) - 0.5) * vec2(uAsp, 1.0);
  float g = uGlow * exp(-dot(q, q) * 3.2);
  vec3 bg = uGround.rgb * uGround.a + uGlowCol * g;
  float ba = clamp(uGround.a + g, 0.0, 1.0);
  vec3 rgb = c.rgb + (1.0 - c.a) * bg;
  float al = c.a + (1.0 - c.a) * ba;
  o = vec4(al > 1e-4 ? clamp(rgb / al, 0.0, 1.0) : vec3(0.0), al);
}`

// ── the seed shapes ────────────────────────────────────────────────────

/** An icosphere's cells with their rings in order (counterclockwise seen from
 *  outside), scaled so the links average the rest length. */
function seedBall(sub: number): { pos: Float32Array; ring: number[][] } {
  const t = (1 + Math.sqrt(5)) / 2
  let V: V3[] = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => norm(v as V3))
  let F: [number, number, number][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
  ]
  for (let s = 0; s < sub; s++) {
    const mid = new Map<string, number>()
    const m = (a: number, b: number): number => {
      const k = a < b ? `${a}_${b}` : `${b}_${a}`
      let i = mid.get(k)
      if (i === undefined) {
        i = V.length
        V.push(norm([(V[a][0] + V[b][0]) / 2, (V[a][1] + V[b][1]) / 2, (V[a][2] + V[b][2]) / 2]))
        mid.set(k, i)
      }
      return i
    }
    const F2: [number, number, number][] = []
    for (const [a, b, c] of F) {
      const ab = m(a, b), bc = m(b, c), ca = m(c, a)
      F2.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca])
    }
    F = F2
  }
  // outward-facing triangles : (b-a)x(c-a) along a
  F = F.map(([a, b, c]) => {
    const n = cross([V[b][0] - V[a][0], V[b][1] - V[a][1], V[b][2] - V[a][2]], [V[c][0] - V[a][0], V[c][1] - V[a][1], V[c][2] - V[a][2]])
    return n[0] * V[a][0] + n[1] * V[a][1] + n[2] * V[a][2] >= 0 ? [a, b, c] : [a, c, b]
  })
  // rings : around v, each triangle (v, x, y) steps x -> y
  const next: Map<number, number>[] = V.map(() => new Map())
  for (const [a, b, c] of F) {
    next[a].set(b, c)
    next[b].set(c, a)
    next[c].set(a, b)
  }
  const ring = next.map((nx) => {
    const start = nx.keys().next().value as number
    const r = [start]
    let x = nx.get(start)!
    while (x !== start && r.length < 12) {
      r.push(x)
      x = nx.get(x)!
    }
    return r
  })
  let sum = 0, cnt = 0
  ring.forEach((r, i) => r.forEach((j) => {
    sum += Math.hypot(V[i][0] - V[j][0], V[i][1] - V[j][1], V[i][2] - V[j][2])
    cnt++
  }))
  const k = REST / (sum / cnt)
  const pos = new Float32Array(V.length * 4)
  V.forEach((v, i) => pos.set([v[0] * k, v[1] * k, v[2] * k, Math.random() * 0.6], i * 4))
  return { pos, ring }
}

/** A closed line of cells in the XY plane, counterclockwise : [prev, next]. */
function seedRing(m: number): { pos: Float32Array; ring: number[][] } {
  const rad = (m * REST) / TAU
  const pos = new Float32Array(m * 4)
  const ring: number[][] = []
  for (let i = 0; i < m; i++) {
    const a = (i / m) * TAU
    pos.set([Math.cos(a) * rad, Math.sin(a) * rad, 0, Math.random() * 0.6], i * 4)
    ring.push([(i - 1 + m) % m, (i + 1) % m])
  }
  return { pos, ring }
}

// ── the engine ─────────────────────────────────────────────────────────

interface Tex { tex: WebGLTexture; fbo: WebGLFramebuffer }

export class CellsSource implements NativeGenerator {
  // (uniform scratch, reused every frame)
  private atlU = new Int32Array(14)
  private offU = new Int32Array(28)
  private szU = new Int32Array(28)
  private palU = new Float32Array(15)
  private g: EngineGL
  private hashP: Prog
  private packP: Prog
  private updP: Prog
  private selP: Prog
  private baseP: Prog
  private levelP: Prog
  private metaP: Prog
  private rankP: Prog
  private topoP: Prog
  private birthP: Prog
  private shadowP: Prog
  private drawP: Prog
  private xrayP: Prog
  private showP: Prog
  private clock = new SlotClock()
  private inputs: Record<string, number | number[]> = {}
  private side: WebGLTexture | null = null
  private blankTex: WebGLTexture | null = null
  private reseedEdge = new Edge()
  private onset = new Onset()
  private gen = glGeneration()

  // the cell state, H rows of TW
  private H = 0
  private P: Tex[] = []
  private S: Tex[] = []
  private L: Tex[][] = [] // [set][0..2]
  private nrm: Tex | null = null
  private sel: Tex | null = null
  private dau: Tex | null = null
  private ps = 0
  private lk = 0
  private meta: Target[] = []
  private mi = 0
  // the pyramid : two atlases, A and B each
  private atA: Tex[] = []
  private atB: Tex[] = []
  private levels: { w: number; h: number; atl: number; ox: number }[] = []
  // the voxel table
  private hl: Tex[] = []
  private hpack: Tex | null = null
  private hdepth: WebGLRenderbuffer | null = null
  private hfbo: WebGLFramebuffer[] = []
  // the light's depth map
  private sTex: WebGLTexture | null = null
  private sFbo: WebGLFramebuffer | null = null
  // the picture
  private pic: Target | null = null
  private xr: Tex | null = null
  private fbos = new Map<string, WebGLFramebuffer>()
  // the readback of the count and bounds
  private pbo: WebGLBuffer | null = null
  private fence: WebGLSync | null = null
  private cumAtKick = 0
  private readBuf = new Float32Array(8)

  // what the processor knows
  private mode = 0
  private nUpper = 0
  private nRead = 0
  private cumBirths = 0
  private radius = 8
  private radSmooth = 8
  private maxGen = 0
  private genSmooth = 4
  private center: V3 = [0, 0, 0]
  // recentering : the mass's center comes back late, so each reading is applied once,
  // less what was already shifted since it was taken (else it overshoots and runs off)
  private shiftNext: V3 = [0, 0, 0]
  private shiftSum: V3 = [0, 0, 0]
  private shiftAtKick: V3 = [0, 0, 0]
  private frame = 0
  private acc = 0
  // (the first frame shows the seed at once : never a blank)
  private phase: 'grow' | 'hold' | 'out' | 'in' = 'grow'
  private phaseT = 0
  private fade = 1
  private stall = 0
  private lastN = 0
  private reseedAsked = false
  private seedN = 0
  // the camera's own turn and sway, the hits' throb
  private spinA = 0
  private swayA = Math.random() * TAU
  private swayB = Math.random() * TAU
  private throb = 0
  // the pointer moves the light (until the LIGHT control moves)
  private ptrLight: [number, number] | null = null
  private lightIn = ''
  private lightNow: [number, number] = [0.32, 0.88]
  // the camera the cells were last drawn with (the picture feed reads it)
  private camC: V3 = [0, 0, 40]
  private camR: V3 = [1, 0, 0]
  private camU: V3 = [0, 1, 0]
  private camF: V3 = [0, 0, -1]
  private camFocal = 2.4
  private camAspX = 1

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    gl.getExtension('EXT_color_buffer_float')
    const g = (this.g = new EngineGL(gl, 'cells'))
    this.hashP = g.prog(HASH_FS, HASH_VS)
    this.packP = g.prog(PACK_FS)
    this.updP = g.prog(UPDATE_FS)
    this.selP = g.prog(SELECT_FS)
    this.baseP = g.prog(BASE_FS)
    this.levelP = g.prog(LEVEL_FS)
    this.metaP = g.prog(META_FS)
    this.rankP = g.prog(RANK_FS)
    this.topoP = g.prog(TOPO_FS)
    this.birthP = g.prog(BIRTH_FS, BIRTH_VS)
    this.shadowP = g.prog(SHADOW_FS, SHADOW_VS)
    this.drawP = g.prog(DRAW_FS, DRAW_VS)
    this.xrayP = g.prog(XRAY_FS, DRAW_VS)
    this.showP = g.prog(SHOW_FS)
    acquireMsaa()
    // (64 rows to start : they grow with the mass, so a first use allocates little)
    this.alloc(64)
    this.reseed(0)
  }

  update(inputs: Record<string, number | number[]>): void {
    this.inputs = { ...inputs }
    if (this.reseedEdge.fired(num(inputs, 'reseed', 0))) this.reseedAsked = true
  }

  setInput(name: string, value: number | number[]): void {
    this.inputs[name] = value
    if (name === 'reseed' && typeof value === 'number' && this.reseedEdge.fired(value)) this.reseedAsked = true
  }

  feed(_audio: WebGLTexture | null, side: WebGLTexture | null): void {
    this.side = side
  }

  pointer(ev: SourcePointer): void {
    if (ev.phase === 'down' || ev.phase === 'move') this.ptrLight = [clamp(ev.u, 0, 1), clamp(ev.v, 0, 1)]
  }

  pointerHint(): string {
    return 'drag : move the light that feeds them'
  }

  status(): string {
    const n = this.nRead
    const k = n < 1000 ? String(n) : `${Math.round(n / 1000)}K`
    return `${k} cells${this.phase === 'hold' ? ' · full' : ''}`
  }

  event(name: string): void {
    if (name === 'reseed') this.reseedAsked = true
  }

  // ── buffers ──

  private tex(w: number, h: number, fmt: 'rgba32' | 'r32' | 'rgba16'): Tex {
    const gl = this.g.gl
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    if (fmt === 'rgba32') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null)
    else if (fmt === 'r32') gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w, h, 0, gl.RED, gl.FLOAT, null)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindTexture(gl.TEXTURE_2D, null)
    const fbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { tex, fbo }
  }

  private freeTex(t: Tex | null | undefined): void {
    if (!t) return
    this.g.gl.deleteFramebuffer(t.fbo)
    this.g.gl.deleteTexture(t.tex)
  }

  private clearTex(t: Tex, v: number): void {
    const gl = this.g.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo)
    gl.clearBufferfv(gl.COLOR, 0, [v, v, v, v])
  }

  /** One framebuffer over several textures (MRT), kept. */
  private mrt(key: string, texs: WebGLTexture[]): WebGLFramebuffer {
    let f = this.fbos.get(key)
    if (f) return f
    const gl = this.g.gl
    f = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    texs.forEach((t, k) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, gl.TEXTURE_2D, t, 0))
    gl.drawBuffers(texs.map((_, k) => gl.COLOR_ATTACHMENT0 + k))
    this.fbos.set(key, f)
    return f
  }

  /** The cell textures for `rows` rows (a power of two); the cells there are kept. */
  private alloc(rows: number): void {
    const g = this.g, gl = g.gl
    const H = rows
    const old = this.H ? { P: this.P, S: this.S, L: this.L, nrm: this.nrm, sel: this.sel, dau: this.dau, H: this.H } : null
    this.H = H
    this.P = [this.tex(TW, H, 'rgba32'), this.tex(TW, H, 'rgba32')]
    this.S = [this.tex(TW, H, 'rgba32'), this.tex(TW, H, 'rgba32')]
    this.L = [0, 1].map(() => [this.tex(TW, H, 'rgba32'), this.tex(TW, H, 'rgba32'), this.tex(TW, H, 'rgba32')])
    this.nrm = this.tex(TW, H, 'rgba16')
    this.sel = this.tex(TW, H, 'rgba32')
    this.dau = this.tex(TW, H, 'rgba32')
    for (const s of [0, 1]) for (const t of this.L[s]) this.clearTex(t, -1)
    for (const t of [...this.P, ...this.S, this.nrm, this.sel]) this.clearTex(t, 0)
    this.clearTex(this.dau, -1)
    if (old) {
      // the cells so far, copied into the new rows
      const copy = (a: Tex, b: Tex): void => {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.fbo)
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.fbo)
        gl.blitFramebuffer(0, 0, TW, old.H, 0, 0, TW, old.H, gl.COLOR_BUFFER_BIT, gl.NEAREST)
      }
      for (const s of [0, 1]) {
        copy(old.P[s], this.P[s])
        copy(old.S[s], this.S[s])
        for (let k = 0; k < 3; k++) copy(old.L[s][k], this.L[s][k])
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null)
      for (const t of [...old.P, ...old.S, ...old.L[0], ...old.L[1], old.nrm, old.sel, old.dau]) this.freeTex(t)
    }
    for (const f of this.fbos.values()) gl.deleteFramebuffer(f)
    this.fbos.clear()
    // the pyramid's levels, laid side by side in two atlases (odd levels, even levels)
    for (const t of [...this.atA, ...this.atB]) this.freeTex(t)
    this.levels = []
    let lw = TW, lh = H
    const ox = [0, 0]
    let l = 0
    while (lw > 1 || lh > 1) {
      lw = Math.max(1, Math.ceil(lw / 2))
      lh = Math.max(1, Math.ceil(lh / 2))
      const atl = l % 2
      this.levels.push({ w: lw, h: lh, atl, ox: ox[atl] })
      ox[atl] += lw
      l++
    }
    const aw = Math.max(ox[0], ox[1], 1)
    const ah = Math.max(1, H / 2)
    this.atA = [this.tex(aw, ah, 'rgba32'), this.tex(aw, ah, 'rgba32')]
    this.atB = [this.tex(aw, ah, 'rgba32'), this.tex(aw, ah, 'rgba32')]
    for (const t of [...this.atA, ...this.atB]) this.clearTex(t, 0)
    if (!this.meta.length) this.meta = [g.target(2, 1), g.target(2, 1)]
    if (!this.hl.length) {
      this.hl = [0, 1, 2, 3].map(() => this.tex(HASH_W, HASH_W, 'r32'))
      this.hpack = this.tex(HASH_W, HASH_W, 'rgba32')
      this.hdepth = gl.createRenderbuffer()!
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.hdepth)
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, HASH_W, HASH_W)
      gl.bindRenderbuffer(gl.RENDERBUFFER, null)
      this.hfbo = this.hl.map((t) => {
        const f = gl.createFramebuffer()!
        gl.bindFramebuffer(gl.FRAMEBUFFER, f)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.hdepth)
        return f
      })
      // the light's depth map
      this.sTex = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, this.sTex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT32F, SHADOW, SHADOW, 0, gl.DEPTH_COMPONENT, gl.FLOAT, null)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.bindTexture(gl.TEXTURE_2D, null)
      this.sFbo = gl.createFramebuffer()!
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sFbo)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sTex, 0)
      gl.drawBuffers([gl.NONE])
      gl.readBuffer(gl.NONE)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sFbo)
      gl.clearDepth(1)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      this.pbo = gl.createBuffer()!
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo)
      gl.bufferData(gl.PIXEL_PACK_BUFFER, 32, gl.STREAM_COPY)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  /** A new seed : a small ball of cells (a sheet), or a ring (the membrane). */
  private reseed(mode: number): void {
    const gl = this.g.gl
    this.mode = mode
    const seed = mode === 1 ? seedRing(RING_SEED) : seedBall(SEED_SUB)
    const n = seed.ring.length
    for (const s of [0, 1]) {
      for (const t of this.L[s]) this.clearTex(t, -1)
      this.clearTex(this.P[s], 0)
      this.clearTex(this.S[s], 0)
    }
    this.clearTex(this.nrm!, 0)
    this.clearTex(this.sel!, 0)
    this.clearTex(this.dau!, -1)
    for (const t of [...this.atA, ...this.atB]) this.clearTex(t, 0)
    const rows = Math.ceil(n / TW)
    const pos = new Float32Array(rows * TW * 4)
    pos.set(seed.pos)
    const st = new Float32Array(rows * TW * 4)
    for (let i = 0; i < n; i++) st.set([Math.random() * 0.5, 0, 2, 0], i * 4)
    const ls = [0, 1, 2].map(() => new Float32Array(rows * TW * 4).fill(-1))
    seed.ring.forEach((r, i) => r.forEach((j, k) => { ls[k >> 2][i * 4 + (k & 3)] = j }))
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    const up = (t: Tex, d: Float32Array): void => {
      gl.bindTexture(gl.TEXTURE_2D, t.tex)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TW, rows, gl.RGBA, gl.FLOAT, d)
    }
    for (const s of [0, 1]) {
      up(this.P[s], pos)
      up(this.S[s], st)
      for (let k = 0; k < 3; k++) up(this.L[s][k], ls[k])
    }
    // the count, and the bounds : the seed's
    let r = 0
    for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(seed.pos[i * 4], seed.pos[i * 4 + 1], seed.pos[i * 4 + 2]))
    for (const m of this.meta) {
      gl.bindTexture(gl.TEXTURE_2D, m.tex)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2, 1, gl.RGBA, gl.FLOAT, new Float32Array([n, 0, 0, 0, 0, 0, 0, r]))
    }
    gl.bindTexture(gl.TEXTURE_2D, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    if (this.fence) gl.deleteSync(this.fence)
    this.fence = null
    this.seedN = this.nUpper = this.nRead = this.lastN = n
    this.cumBirths = 0
    this.radius = this.radSmooth = Math.max(4, r)
    this.maxGen = 0
    this.genSmooth = 4
    this.center = [0, 0, 0]
    this.shiftNext = [0, 0, 0]
    this.shiftSum = [0, 0, 0]
    this.shiftAtKick = [0, 0, 0]
    this.stall = 0
  }

  private blank(): WebGLTexture {
    if (this.blankTex) return this.blankTex
    const gl = this.g.gl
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

  // ── the count, read back late ──

  private kickRead(): void {
    const gl = this.g.gl
    if (this.fence || !this.pbo) return
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.meta[this.mi].fbo)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo)
    gl.readPixels(0, 0, 2, 1, gl.RGBA, gl.FLOAT, 0)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    this.cumAtKick = this.cumBirths
    this.shiftAtKick = [...this.shiftSum]
  }

  private pollRead(): void {
    const gl = this.g.gl
    if (!this.fence) return
    // (the flush bit : an unflushed fence may never signal)
    const st = gl.clientWaitSync(this.fence, gl.SYNC_FLUSH_COMMANDS_BIT, 0)
    if (st !== gl.ALREADY_SIGNALED && st !== gl.CONDITION_SATISFIED) return
    gl.deleteSync(this.fence)
    this.fence = null
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo)
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.readBuf)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    const b = this.readBuf
    if (!Number.isFinite(b[0])) return
    this.nRead = Math.round(b[0])
    if (Number.isFinite(b[3])) this.maxGen = b[3]
    this.nUpper = Math.min(this.nUpper, this.nRead + (this.cumBirths - this.cumAtKick))
    if (Number.isFinite(b[4]) && Number.isFinite(b[7])) {
      this.center = [b[4], b[5], b[6]]
      const k = 0.5
      this.shiftNext = [0, 1, 2].map((a) => (b[4 + a] - (this.shiftSum[a] - this.shiftAtKick[a])) * k) as V3
      this.radius = Math.max(3, b[7])
    }
  }

  // ── one step of the model ──

  private step(I: Record<string, number | number[]>, cap: number, light: { d: V3; u: V3; v: V3; s: number }, burst: number, level: number, dt: number): void {
    const g = this.g, gl = g.gl
    const H = this.H
    const mode = this.mode
    // (at most 1.5 % more cells a step : faster than the springs settle, the sheet sprays)
    const allow = Math.max(48, Math.ceil(this.nUpper * 0.015))
    // (never below the cells there are : a lowered MAX CELLS stops the births, it
    // never cuts the rows the live cells sit in)
    const nAfter = this.nUpper + Math.max(0, Math.min(allow, cap - this.nUpper))
    const rows = Math.min(H, Math.max(1, Math.ceil(nAfter / TW)))
    // (the line keeps its folds apart wider than the sheet : tight curls otherwise)
    const roi = clamp(num(I, 'reach', 1.3), 0.8, 2) * REST * (mode === 1 ? 1.7 : 1)
    const meta = this.meta[this.mi].tex
    this.frame = (this.frame + 1) % 100000
    const f = this.frame
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)

    // 1. the voxel table : four layers by depth peeling, then packed
    gl.bindVertexArray(g.pointVao)
    this.hashP.use().i1('uPos', 0).i1('uPrev', 1).i1('uMeta', 2).f1('uRoi', roi).f1('uCap', CELLS_MAX + 1)
    g.bind(0, this.P[this.ps].tex)
    g.bind(2, meta)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LESS)
    gl.depthMask(true)
    for (let k = 0; k < 4; k++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.hfbo[k])
      gl.viewport(0, 0, HASH_W, HASH_W)
      gl.clearBufferfv(gl.COLOR, 0, [-1, -1, -1, -1])
      gl.clearDepth(1)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      g.bind(1, k > 0 ? this.hl[k - 1].tex : this.blank())
      this.hashP.i1('uLayer', k)
      gl.drawArrays(gl.POINTS, 0, this.nUpper)
    }
    gl.disable(gl.DEPTH_TEST)
    g.bind(1, null)
    this.packP.use().i1('uA', 0).i1('uB', 1).i1('uC', 2).i1('uD', 3)
    for (let k = 0; k < 4; k++) g.bind(k, this.hl[k].tex)
    g.draw(this.hpack!.fbo, HASH_W, HASH_W)

    // 2. the forces, the food
    const nxt = 1 - this.ps
    const updF = this.mrt(`u${nxt}`, [this.P[nxt].tex, this.S[nxt].tex, this.nrm!.tex])
    const side = this.side
    this.updP.use()
      .i1('uPos', 0).i1('uSt', 1).i1('uL0', 2).i1('uL1', 3).i1('uL2', 4).i1('uHash', 5).i1('uShadow', 6).i1('uSide', 7).i1('uMeta', 8)
      .i1('uMode', mode).i1('uFeed', Math.round(clamp(num(I, 'feed', 1), 0, 3))).i1('uFrame', f).i1('uThree', 3).i1('uHasSide', side ? 1 : 0)
      .f1('uSpring', clamp(num(I, 'spring', 0.35), 0, 1))
      .f1('uPlanar', clamp(num(I, 'planar', 0.12), 0, 1))
      // (in its plane the line's bulge blows it into one hollow loop : a fifth of it)
      .f1('uBulge', clamp(num(I, 'bulge', 0.2), 0, 1) * (mode === 1 ? 0.2 : 1))
      .f1('uRepel', clamp(num(I, 'repel', 0.5), 0, 1))
      .f1('uRoi', roi)
      .f1('uJit', clamp(num(I, 'jitter', 0.15), 0, 1))
      .f1('uFlat', mode === 1 ? clamp(num(I, 'flat', 1), 0, 1) : 0)
      .f1('uRate', 0.004 * (mode === 1 ? 0.6 : 1) * clamp(num(I, 'growth', 1), 0, 3))
      .f1('uShare', clamp(num(I, 'share', 0.3), 0, 1))
      .f1('uBurst', burst).f1('uLevel', level).f1('uDt', dt)
      .f3('uShift', ...this.shiftNext)
      .f3('uLd', ...light.d).f3('uLu', ...light.u).f3('uLv', ...light.v).f1('uLS', light.s)
      .f3('uCam', ...this.camC).f3('uCR', ...this.camR).f3('uCU', ...this.camU).f3('uCF', ...this.camF)
      .f1('uFocal', this.camFocal).f1('uAspX', this.camAspX)
    g.bind(0, this.P[this.ps].tex)
    g.bind(1, this.S[this.ps].tex)
    for (let k = 0; k < 3; k++) g.bind(2 + k, this.L[this.lk][k].tex)
    g.bind(5, this.hpack!.tex)
    g.bind(6, this.sTex)
    g.bind(7, side ?? this.blank())
    g.bind(8, meta)
    g.draw(updF, TW, rows)
    this.ps = nxt
    for (let k = 0; k < 3; k++) this.shiftSum[k] += this.shiftNext[k]
    this.shiftNext = [0, 0, 0]
    // Full : no cell can be born, so the split passes are skipped (at the cap every cell
    // is past its threshold and they ran at their dearest for nothing : 475K cells, 35 ->
    // 60 fps on the RTX 4070 laptop). The count pyramid still runs : the mass's center
    // and size come from it (recentering a stale center sends the mass off).
    const full = this.nUpper >= cap

    // 3. who splits
    const thresh = clamp(num(I, 'split', 1), 0.3, 3)
    if (!full) {
    this.selP.use().i1('uPos', 0).i1('uNrm', 1).i1('uMeta', 2).i1('uL0', 3).i1('uL1', 4).i1('uL2', 5)
      .f1('uThresh', thresh).i1('uFrame', f).i1('uMode', mode)
    g.bind(0, this.P[this.ps].tex)
    g.bind(1, this.nrm!.tex)
    g.bind(2, meta)
    for (let k = 0; k < 3; k++) g.bind(3 + k, this.L[this.lk][k].tex)
    for (let u = 6; u <= 8; u++) g.bind(u, null)
    g.draw(this.sel!.fbo, TW, rows)
    }

    // 4. the count : the pyramid, the new count, each splitter's slot
    const lv = this.levels
    let srcRows = rows
    for (let l = 0; l < lv.length; l++) {
      const L = lv[l]
      const r = Math.max(1, Math.ceil(srcRows / 2))
      const fb = this.mrt(`a${L.atl}`, [this.atA[L.atl].tex, this.atB[L.atl].tex])
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.viewport(L.ox, 0, L.w, Math.min(L.h, r))
      gl.bindVertexArray(g.vao)
      if (l === 0) {
        this.baseP.use().i1('uSel', 0).i1('uPos', 1).i1('uMeta', 2).i1('uSt', 3).i2('uSrc', TW, H)
        g.bind(0, this.sel!.tex)
        g.bind(1, this.P[this.ps].tex)
        g.bind(2, meta)
        g.bind(3, this.S[this.ps].tex)
      } else {
        const S = lv[l - 1]
        this.levelP.use().i1('uA', 0).i1('uB', 1)
          .i2('uSrcOff', S.ox, 0).i2('uSrcSize', S.w, S.h).i2('uDstOff', L.ox, 0)
        g.bind(0, this.atA[S.atl].tex)
        g.bind(1, this.atB[S.atl].tex)
        g.bind(2, null)
        g.bind(3, null)
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      srcRows = r
    }
    const top = lv[lv.length - 1]
    const mNext = 1 - this.mi
    this.metaP.use().i1('uMeta', 0).i1('uTopA', 1).i1('uTopB', 2).i2('uTop', top.ox, 0).f1('uCap', cap).f1('uAllow', full ? 0 : allow) // (full : the stale split flags count nothing)
    g.bind(0, meta)
    g.bind(1, this.atA[top.atl].tex)
    g.bind(2, this.atB[top.atl].tex)
    g.draw(this.meta[mNext].fbo, 2, 1)
    this.mi = mNext
    const meta2 = this.meta[this.mi].tex
    if (full) {
      for (let u = 8; u >= 0; u--) g.bind(u, null)
      return
    }
    this.cumBirths += nAfter - this.nUpper
    this.nUpper = nAfter
    const atl = this.atlU.fill(0), off = this.offU.fill(0), sz = this.szU.fill(0)
    sz[0] = TW
    sz[1] = H
    lv.forEach((L, k) => {
      if (k + 1 >= 14) return
      atl[k + 1] = L.atl
      off[(k + 1) * 2] = L.ox
      sz[(k + 1) * 2] = L.w
      sz[(k + 1) * 2 + 1] = L.h
    })
    const rp = this.rankP.use().i1('uSel', 0).i1('uMeta', 1).i1('uAt0', 2).i1('uAt1', 3).i1('uLevels', Math.min(14, lv.length))
    gl.uniform1iv(rp.u('uAtl'), atl)
    gl.uniform2iv(rp.u('uOff'), off)
    gl.uniform2iv(rp.u('uSz'), sz)
    g.bind(0, this.sel!.tex)
    g.bind(1, meta2)
    g.bind(2, this.atA[0].tex)
    g.bind(3, this.atA[1].tex)
    g.draw(this.dau!.fbo, TW, rows)

    // 5. the new rings, the parents' new places; then the daughters into their slots
    const pn = 1 - this.ps, ln = 1 - this.lk
    const topoF = this.mrt(`t${pn}${ln}`, [this.P[pn].tex, this.S[pn].tex, ...this.L[ln].map((t) => t.tex)])
    this.topoP.use().i1('uPos', 0).i1('uSt', 1).i1('uNrm', 2).i1('uDau', 3).i1('uMeta', 4).i1('uL0', 5).i1('uL1', 6).i1('uL2', 7)
      .i1('uMode', mode).i1('uFrame', f).f1('uThresh', thresh)
    g.bind(0, this.P[this.ps].tex)
    g.bind(1, this.S[this.ps].tex)
    g.bind(2, this.nrm!.tex)
    g.bind(3, this.dau!.tex)
    g.bind(4, meta2)
    for (let k = 0; k < 3; k++) g.bind(5 + k, this.L[this.lk][k].tex)
    g.draw(topoF, TW, rows)
    this.birthP.use().i1('uPos', 0).i1('uSt', 1).i1('uNrm', 2).i1('uDau', 3).i1('uMeta', 4).i1('uL0', 5).i1('uL1', 6).i1('uL2', 7)
      .i1('uMode', mode).i1('uFrame', f).f1('uThresh', thresh).f1('uTexH', H)
    gl.bindFramebuffer(gl.FRAMEBUFFER, topoF)
    gl.viewport(0, 0, TW, H)
    gl.bindVertexArray(g.pointVao)
    gl.drawArrays(gl.POINTS, 0, Math.min(this.nUpper, TW * H))
    gl.bindVertexArray(null)
    this.ps = pn
    this.lk = ln
    for (let u = 8; u >= 0; u--) g.bind(u, null)
  }

  /** The light's depth map, from the cells now. */
  private shadow(light: { d: V3; u: V3; v: V3; s: number }, rad: number): void {
    const g = this.g, gl = g.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sFbo)
    gl.viewport(0, 0, SHADOW, SHADOW)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LESS)
    gl.depthMask(true)
    gl.clearDepth(1)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    this.shadowP.use().i1('uPos', 0).i1('uMeta', 1)
      .f3('uLd', ...light.d).f3('uLu', ...light.u).f3('uLv', ...light.v).f1('uLS', light.s).f1('uRad', rad)
    g.bind(0, this.P[this.ps].tex)
    g.bind(1, this.meta[this.mi].tex)
    gl.bindVertexArray(g.pointVao)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nUpper)
    gl.bindVertexArray(null)
    gl.disable(gl.DEPTH_TEST)
  }

  render(targetFbo: WebGLFramebuffer, clockSec: number): void {
    const g = this.g
    const gl = g.gl
    if (!g.ok) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo)
      gl.viewport(0, 0, this.w, this.h)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return
    }
    if (this.gen !== glGeneration()) return // (a GPU reset : the slot is rebuilt)
    const I = this.inputs
    const dt = this.clock.tick(clockSec)
    const fill = domeFill() > 0
    const asp = this.w / Math.max(1, this.h)
    const viewAsp = fill ? 1 : asp
    this.pollRead()

    // ── the cycle : grow, hold when full, fade out, a new seed, fade in ──
    const form = Math.round(clamp(num(I, 'form', 0), 0, 1))
    const capK = clamp(num(I, 'maxCells', 150), 2, CELLS_MAX / 1000)
    const cap = Math.round(capK * 1000)
    // the rows grow ahead of the cells (copied over), never past the cap's
    const wantN = Math.min(cap, Math.ceil(this.nUpper * 1.3) + 8192)
    const needRows = Math.min(512, Math.pow(2, Math.ceil(Math.log2(Math.max(64, Math.ceil(wantN / TW))))))
    if (needRows > this.H) this.alloc(needRows)
    const holdS = clamp(num(I, 'hold', 10), 2, 60)
    const cycle = Math.round(clamp(num(I, 'cycle', 0), 0, 1))
    if (form !== this.mode && this.phase !== 'out') {
      this.phase = 'out'
      this.phaseT = 0
    }
    if (this.reseedAsked && this.phase !== 'out') {
      this.phase = 'out'
      this.phaseT = 0
    }
    this.reseedAsked = false
    this.phaseT += dt
    if (this.phase === 'in') {
      this.fade = Math.min(1, this.fade + dt / 0.9)
      if (this.fade >= 1) { this.phase = 'grow'; this.phaseT = 0 }
    } else if (this.phase === 'out') {
      this.fade = Math.max(0, this.fade - dt / 0.6)
      if (this.fade <= 0) {
        this.reseed(form)
        this.phase = 'in'
        this.phaseT = 0
      }
    } else {
      // full : the cap, or no new cell for a long while
      if (this.nRead !== this.lastN) { this.lastN = this.nRead; this.stall = 0 } else this.stall += dt
      const full = this.nRead >= cap * 0.985 || (this.stall > 12 && this.nRead > this.seedN * 4)
      if (this.phase === 'grow' && full) { this.phase = 'hold'; this.phaseT = 0 }
      if (this.phase === 'hold') {
        if (!full) this.phase = 'grow'
        else if (cycle === 0 && this.phaseT >= holdS) { this.phase = 'out'; this.phaseT = 0 }
      }
    }

    // ── the camera, orbiting the mass ──
    const spin = num(I, 'spin', 0.12)
    const sway = clamp(num(I, 'sway', 0.3), 0, 1)
    this.spinA = (this.spinA + spin * 0.35 * dt) % TAU
    this.swayA = (this.swayA + 0.21 * dt) % TAU
    this.swayB = (this.swayB + 0.13 * dt) % TAU
    const turn0 = num(I, 'turn', 0) * Math.PI
    const tilt0 = clamp(num(I, 'tilt', 0.15), -1, 1) * MAX_LEAN
    // (the light keeps its place in the world while the camera spins)
    const base = this.camBasis(turn0, tilt0, 0)
    const ring = this.mode === 1
    const yaw = turn0 + (ring ? 0 : this.spinA) + sway * 0.35 * Math.sin(this.swayA)
    const pitch = clamp(tilt0 + sway * 0.14 * Math.sin(this.swayB), -MAX_LEAN, MAX_LEAN)
    const cam = this.camBasis(yaw, pitch, ring ? this.spinA : 0)
    const focal = 2.4
    // (out quickly as it grows, back in slowly)
    this.radSmooth += (this.radius - this.radSmooth) * (1 - Math.exp(-dt / (this.radius > this.radSmooth ? 0.7 : 2.5)))
    const zoom = clamp(num(I, 'zoom', 1), 0.3, 3)
    const D = (this.radSmooth * focal * 1.18) / zoom * (fill ? 1.4 : 1) + 2
    const C: V3 = [cam.B[0] * D, cam.B[1] * D, cam.B[2] * D]
    const F: V3 = [-cam.B[0], -cam.B[1], -cam.B[2]]
    const aspX = 1 / viewAsp
    this.camC = C
    this.camR = cam.R
    this.camU = cam.U
    this.camF = F
    this.camFocal = focal
    this.camAspX = aspX

    // ── the light that feeds them : the LIGHT pad, or the pointer ──
    const lv = I.light
    const lpad: [number, number] = Array.isArray(lv) && lv.length >= 2 ? [clamp(lv[0], 0, 1), clamp(lv[1], 0, 1)] : [0.32, 0.88]
    const key = lpad.join(',')
    if (key !== this.lightIn) { this.lightIn = key; this.ptrLight = null }
    const want = this.ptrLight ?? lpad
    const kl = 1 - Math.exp(-dt / 0.25)
    this.lightNow = [this.lightNow[0] + (want[0] - this.lightNow[0]) * kl, this.lightNow[1] + (want[1] - this.lightNow[1]) * kl]
    const px = this.lightNow[0] * 2 - 1, py = this.lightNow[1] * 2 - 1
    const rho = Math.min(1.25, Math.hypot(px, py))
    const th = rho * 1.75 // (to 100 degrees off the view : from behind at the rim)
    const sx = rho > 1e-4 ? (Math.sin(th) * px) / rho : 0, sy = rho > 1e-4 ? (Math.sin(th) * py) / rho : 0, sz = Math.cos(th)
    const Ld = norm([base.R[0] * sx + base.U[0] * sy + base.B[0] * sz, base.R[1] * sx + base.U[1] * sy + base.B[1] * sz, base.R[2] * sx + base.U[2] * sy + base.B[2] * sz])
    const Lu = norm(cross(Ld, Math.abs(Ld[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]))
    const Lv = cross(Ld, Lu)
    const light = { d: Ld, u: Lu, v: Lv, s: this.radSmooth * 1.2 + 4 }

    // ── the sound : hits feed them and make them throb ──
    const hit = this.onset.hit()
    const hits = clamp(num(I, 'hits', 0.5), 0, 1)
    this.throb = Math.max(this.throb * Math.exp(-dt / 0.22), hit > 0 ? Math.min(1, hit) : 0)
    const level = audioBus.feature('level')

    // ── the steps : sixty a second of the slot's clock, none while frozen or fading ──
    const frozen = num(I, 'freeze', 0) > 0.5
    const live = !frozen && (this.phase === 'grow' || this.phase === 'hold' || this.phase === 'in')
    if (live) {
      // (a small mass runs two steps a frame : it costs little, and its first minute
      // would crawl; a large one runs one)
      const per = this.nUpper < 40000 ? 2 : 1
      this.acc = Math.min(this.acc + dt * 60 * per, per + 1)
      let burst = hit > 0 ? hits * 0.35 * hit : 0
      // full : the cap lets no one split, the sheet keeps settling
      while (this.acc >= 1) {
        this.acc -= 1
        // (never more cells than the rows hold : they grow next frame)
        this.step(I, Math.min(this.phase === 'hold' ? Math.min(cap, this.nRead) : cap, TW * this.H), light, burst, level, 1 / 60)
        burst = 0
      }
    }
    // (every frame, frozen too : the camera keeps framing the mass)
    this.kickRead()

    // ── the picture ──
    const size = clamp(num(I, 'size', 1), 0.4, 2)
    const look = Math.round(clamp(num(I, 'look', 0), 0, 1))
    const mat = Math.round(clamp(num(I, 'material', 0), 0, 3))
    const shadowK = clamp(num(I, 'shadow', 0.7), 0, 1)
    // (the same radius the cells are drawn at : the membrane's tube is fatter)
    if (shadowK > 0.001 || Math.round(num(I, 'feed', 1)) === 1) this.shadow(light, 0.62 * size * (this.mode === 1 ? 1.45 : 1))
    const pal = PAL_RGB[Math.round(clamp(num(I, 'palette', 0), 0, PAL_RGB.length - 1))]
    // (the youngest generation at the light end of the palette, the seed at the deep end)
    this.genSmooth += (Math.max(4, this.maxGen) - this.genSmooth) * (1 - Math.exp(-dt / 2))
    const genMax = this.genSmooth
    const near = 0.2, far = D + this.radSmooth * 3 + 20
    const xray = mat === 3
    const prog = xray ? this.xrayP : this.drawP
    const colorBy = Math.round(clamp(num(I, 'colorBy', 0), 0, 3))
    const throb = clamp(num(I, 'throb', 0.35), 0, 1) * this.throb * 0.35
    const ms = msaaBuffer(gl, this.w, this.h)
    if (xray) {
      if (!this.xr) this.xr = this.tex(this.w, this.h, 'rgba16')
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.xr.fbo)
      gl.viewport(0, 0, this.w, this.h)
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0])
      gl.enable(gl.BLEND)
      gl.blendEquation(gl.FUNC_ADD)
      gl.blendFunc(gl.ONE, gl.ONE)
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms.fbo)
      gl.viewport(0, 0, this.w, this.h)
      gl.colorMask(true, true, true, true)
      gl.depthMask(true)
      gl.clearColor(0, 0, 0, 0)
      gl.clearDepth(1)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LEQUAL)
      gl.disable(gl.BLEND)
      gl.disable(gl.STENCIL_TEST)
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    }
    gl.disable(gl.CULL_FACE)
    const p = prog.use()
      .i1('uPos', 0).i1('uSt', 1).i1('uNrm', 2).i1('uMeta', 3).i1('uSide', 4).i1('uShadow', 5)
      .f3('uCam', ...C).f3('uCR', ...cam.R).f3('uCU', ...cam.U).f3('uCF', ...F)
      .f1('uFocal', focal).f1('uAspX', aspX).f1('uNear', near).f1('uFar', far)
      .f1('uSize', size * (ring ? 1.45 : 1)).f1('uThrob', throb).f1('uGenMax', genMax)
      .i1('uLook', ring ? 0 : look).i1('uColorBy', colorBy).i1('uHasSide', this.side ? 1 : 0)
      .f3('uLd', ...Ld).f3('uLu', ...Lu).f3('uLv', ...Lv).f1('uLS', light.s)
      .f1('uShadowK', shadowK)// (a flat disc sits behind the ball the light map holds : banding)
      .f1('uBias', !ring && look === 1 ? 0.8 : 0)
      .f1('uRim', clamp(num(I, 'rim', 0.3), 0, 1)).i1('uMat', mat)
      .f3('uLightCol', 1.0, 0.97, 0.92)
      .f1('uXray', 0.22 * Math.min(1.5, Math.pow(150000 / Math.max(2000, this.nRead), 0.35)))
    const palF = this.palU.fill(0)
    pal.forEach((c, k) => palF.set(c, k * 3))
    gl.uniform3fv(p.u('uPal'), palF)
    g.bind(0, this.P[this.ps].tex)
    g.bind(1, this.S[this.ps].tex)
    g.bind(2, this.nrm!.tex)
    g.bind(3, this.meta[this.mi].tex)
    g.bind(4, this.side ?? this.blank())
    g.bind(5, this.sTex)
    gl.bindVertexArray(g.pointVao)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nUpper)
    gl.bindVertexArray(null)
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    if (!xray) {
      if (!this.pic) this.pic = g.target(this.w, this.h, { float: false })
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.fbo)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.pic.fbo)
      gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null)
    }
    const [gr, gg, gb] = col(I, 'ground', [0, 0, 0])
    const gv = I.ground
    const ga = Array.isArray(gv) && gv.length >= 4 ? clamp(gv[3], 0, 1) : 1
    const glowC = pal[1]
    this.showP.use().i1('uPic', 0).f4('uGround', gr, gg, gb, ga)
      .f3('uGlowCol', glowC[0], glowC[1], glowC[2]).f1('uGlow', clamp(num(I, 'glow', 0.35), 0, 1) * 0.6)
      .f1('uFade', this.fade).f1('uAsp', viewAsp).i1('uXray', xray ? 1 : 0).f1('uXrayK', 1.6)
    g.bind(0, xray ? this.xr!.tex : this.pic!.tex)
    g.draw(targetFbo, this.w, this.h)
    g.done(9)
  }

  /** The camera's axes at a turn and a lean (B : from the mass toward the camera),
   *  rolled round its view by `roll` (the membrane spins in its own plane). */
  private camBasis(yaw: number, pitch: number, roll: number): { R: V3; U: V3; B: V3 } {
    const B: V3 = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]
    const F: V3 = [-B[0], -B[1], -B[2]]
    let R = norm(cross(F, [0, 1, 0]))
    let U = cross(R, F)
    if (roll) {
      const c = Math.cos(roll), s = Math.sin(roll)
      const R2: V3 = [R[0] * c + U[0] * s, R[1] * c + U[1] * s, R[2] * c + U[2] * s]
      U = [U[0] * c - R[0] * s, U[1] * c - R[1] * s, U[2] * c - R[2] * s]
      R = R2
    }
    return { R, U, B }
  }

  dispose(): void {
    const g = this.g, gl = g.gl
    const alive = this.gen === glGeneration() && !gl.isContextLost()
    if (alive) {
      for (const t of [...this.P, ...this.S, ...this.L.flat(), this.nrm, this.sel, this.dau, ...this.atA, ...this.atB, ...this.hl, this.hpack, this.xr]) this.freeTex(t)
      for (const m of this.meta) g.freeTarget(m)
      g.freeTarget(this.pic)
      for (const f of this.fbos.values()) gl.deleteFramebuffer(f)
      for (const f of this.hfbo) gl.deleteFramebuffer(f)
      if (this.hdepth) gl.deleteRenderbuffer(this.hdepth)
      if (this.sFbo) gl.deleteFramebuffer(this.sFbo)
      if (this.sTex) gl.deleteTexture(this.sTex)
      if (this.pbo) gl.deleteBuffer(this.pbo)
      if (this.fence) gl.deleteSync(this.fence)
      if (this.blankTex) gl.deleteTexture(this.blankTex)
    }
    this.fbos.clear()
    this.pic = null
    this.xr = null
    g.dispose()
    releaseMsaa(gl)
  }
}
