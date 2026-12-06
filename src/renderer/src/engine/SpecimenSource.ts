// SpecimenSource : the native Specimen generator (id 'gen-specimen'). A surface
// sampler : a picture of a surface (a scan, a phone photo of a texture, or a
// layer read live) is played the way a sampler plays a recorded sound.
//
// - The picture is the buffer. A WINDOW (its place and size, from a few
//   millimetres of the surface to the whole sheet) is the loop; how it fills the
//   frame : the window as the view, as tiles (plain or mirrored : a visible
//   micro-loop), as a WEAVE of soft patches (hex lattice, no repeat in sight) or
//   as GRAINS (patches born and dying, each picked around the window). TRAVEL is
//   the playhead : the window drifts, wanders, sweeps or hops across the picture.
// - Inside, the texture FLOWS along a velocity field that never changes in time :
//   along the surface's own grain (the structure tensor of the picture), down its
//   relief (from the picture's shading), round slow eddies (curl noise), and along
//   the arrows drawn on the preview. Two phases half a period apart, each reset
//   while it weighs nothing, so it flows forever with no smear; a painted MASK (or
//   the bright or dark parts) keeps the rest still : a cinemagraph from a still.
// - RELIEF lights the surface from its own shading, the light turning slowly.
// - DRIFT scales every automatic movement at once : 0 holds the window, the light
//   and the bank where the controls put them (the hand takes over), 1 lets them
//   wander twice as far.
// - The picture is evened first (divided by a much blurred copy of itself) : the
//   flash, the dark corners and the hand's shadow of a phone photo would show as
//   blotches once the picture is tiled or cut into grains.
// - Several pictures (a folder : the slot's modelPath + modelFiles, carried by the
//   session like a Model's files) are a bank : BANK picks one, NEXT SCAN ▸ steps,
//   CHANGE EVERY steps by itself, each change crossfaded.
//
// Blending overlapping patches by plain averaging washes out the contrast of the
// material : every blend here keeps the variance (mean + Σw(c−mean)/√Σw²).
//
// third-party: Mikkelsen hex tiling (the hexTri lattice, from Scan.fs)
// third-party: Histogram-preserving blending
// third-party: Advected textures
// third-party: Eulerian motion fields
// third-party: Curl-noise
// third-party: Structure tensor
// Written for Palinopsia.

import { EngineGL, FS_HEAD, SlotClock, num, Edge, type Prog, type Target } from './organicGL'
import type { NativeGenerator, SourcePointer } from './nativeGenerators'
import type { HandGestureLog } from '@shared/types'
import { domeFill } from './domeSignal'
import { tempoBpm } from './tempoSignal'
import { glGeneration } from './glGeneration'

/** The bundled surfaces shown with no picture of its own (ambientCG, CC0 : public/pbr). */
export const SPECIMEN_SAMPLES = ['Bark012', 'Gravel043', 'Rock064', 'Fabric030', 'Wood051', 'Ground054', 'Bricks104', 'Lava004'] as const
export const SPECIMEN_SAMPLE_LABELS = ['bark', 'gravel', 'rock', 'fabric', 'wood', 'ground', 'bricks', 'lava']

/** The longest side a picture is kept at (a 600 dpi A4 scan is about 7000). */
const MAX_SIDE = 5120
/** The longest side a picture goes up to the graphics card at (then scaled to MAX_SIDE there). */
const RAW_SIDE = 8192
/** The flow field's longest side (a picture) and a live layer's. */
const FIELD_SIDE = 512
const FIELD_SIDE_LIVE = 256
/** The drawn arrows and mask, in frame space : this many rows. */
const DRAW_ROWS = 90
/** The hand-drawn (never logged) strokes kept live at most. */
const LIVE_MAX = 48
/** A picture file Chromium can't decode is converted once (main : picture:playable). */
const NEEDS_CONVERT = /\.(tiff?|heic|heif)$/i

// FILL
const FILL_VIEW = 0
const FILL_TILES = 1
const FILL_MIRROR = 2
const FILL_WEAVE = 3
const FILL_GRAINS = 4
// TRAVEL
const TR_STILL = 0
const TR_DRIFT = 1
const TR_WANDER = 2
const TR_SWEEP = 3
const TR_HOP = 4
const HOP_BEATS = [0, 0.25, 0.5, 1, 2, 4, 8]
// DRAW (the pointer's tool)
const TOOL_ARROWS = 0
const TOOL_MASK = 1
const TOOL_ERASE = 2
// hand-made log kinds
const LOG_ARROW = 'spa'
const LOG_MASK = 'spm'

const VS_FS = `#version 300 es
in vec2 p; out vec2 vUV;
void main(){ vUV = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`

// The picture read through the straightening (a homography from the straight unit
// square to the source's texture coordinates) : the light, then the evened picture.
const MAP_GLSL = `
uniform sampler2D uSrc;
uniform mat3 uH;      // straight uv (v up) -> source uv
uniform float uFlip;  // 1 : the source's rows run down (a decoded file)
vec2 srcUV(vec2 uv) {
  vec3 q = uH * vec3(uv, 1.0);
  vec2 s = q.xy / max(abs(q.z), 1e-6) * sign(q.z);
  if (uFlip > 0.5) s.y = 1.0 - s.y;
  return s;
}
vec3 srcAt(vec2 uv) { return texture(uSrc, srcUV(uv)).rgb; }
`

// The light : each texel the mean of an 8x8 grid over the source area it covers.
const LIGHT_FS = `${FS_HEAD}
${MAP_GLSL}
in vec2 vUV; out vec4 o;
uniform vec2 uCell; // one light texel, in straight uv
void main() {
  vec3 s = vec3(0.0);
  for (int j = 0; j < 8; j++) for (int i = 0; i < 8; i++) {
    vec2 uv = vUV + (vec2(float(i), float(j)) / 7.0 - 0.5) * uCell * 1.6;
    s += srcAt(clamp(uv, 0.0, 1.0));
  }
  o = vec4(s / 64.0, 1.0);
}`

// The evened picture : divided by its own light, toward the picture's mean.
const EVEN_FS = `${FS_HEAD}
${MAP_GLSL}
in vec2 vUV; out vec4 o;
uniform sampler2D uLight;
uniform float uEven;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void main() {
  vec3 c = srcAt(vUV);
  float l = lum(texture(uLight, vUV).rgb);
  float m = lum(textureLod(uLight, vec2(0.5), 12.0).rgb);
  float k = mix(1.0, m / max(l, 0.02), uEven);
  o = vec4(clamp(c * k, 0.0, 1.0), 1.0);
}`

// The field, step 1 : height (the picture's brightness) and its gradient.
const GRAD_FS = `${FS_HEAD}
in vec2 vUV; out vec4 o;
uniform sampler2D uPic;
uniform float uLod;
uniform vec2 uTx; // one field texel
float lum(vec2 uv) { return dot(textureLod(uPic, uv, uLod).rgb, vec3(0.2126, 0.7152, 0.0722)); }
void main() {
  float h = lum(vUV);
  float gx = (lum(vUV + vec2(uTx.x, 0.0)) - lum(vUV - vec2(uTx.x, 0.0))) * 0.5;
  float gy = (lum(vUV + vec2(0.0, uTx.y)) - lum(vUV - vec2(0.0, uTx.y))) * 0.5;
  o = vec4(h, gx, gy, 1.0);
}`

// The field, step 2 : the structure tensor, smoothed, gives the grain's direction
// (across the strongest gradients : along the fibres, the scratches, the cracks)
// and how clearly there is one (coherence); the height smoothed for the downhill.
// Stored as the double angle (a direction with no sign), the height, the coherence.
const TENSOR_FS = `${FS_HEAD}
in vec2 vUV; out vec4 o;
uniform sampler2D uGrad;
uniform vec2 uTx;
void main() {
  float jxx = 0.0, jxy = 0.0, jyy = 0.0, h = 0.0, ws = 0.0;
  for (int j = -4; j <= 4; j++) for (int i = -4; i <= 4; i++) {
    float w = exp(-float(i * i + j * j) / 10.0);
    vec4 g = texture(uGrad, vUV + vec2(float(i), float(j)) * uTx);
    jxx += w * g.y * g.y; jxy += w * g.y * g.z; jyy += w * g.z * g.z; h += w * g.x; ws += w;
  }
  jxx /= ws; jxy /= ws; jyy /= ws; h /= ws;
  float d = jxx - jyy, e = 2.0 * jxy;
  float r = sqrt(d * d + e * e);
  float coh = r / max(jxx + jyy, 1e-7);
  // the gradient's double angle is (d, e); the grain runs across it : the opposite
  vec2 g2 = r > 1e-9 ? -vec2(d, e) / r : vec2(1.0, 0.0);
  o = vec4(g2, h, clamp(coh, 0.0, 1.0));
}`

const MAIN_FS = `${FS_HEAD}
in vec2 vUV; out vec4 o;
uniform sampler2D uPic;   // the evened picture, mipmapped, v up
uniform sampler2D uField; // double angle of the grain, height, coherence
uniform sampler2D uDraw;  // frame space : arrows (rg), painted mask (b)
uniform float uFa;        // the frame's width in frame heights
uniform vec2 uUnits;      // the picture's extent in units (its shorter side = 1)
uniform float uLod, uMeanLod;
uniform float uFieldTx;   // one field texel at the level the flow reads
uniform float uFieldLod;
uniform int uFill;
uniform float uS;         // the window's size, in units
uniform vec2 uC0, uC1;    // the window's centre (picture uv), before and after a hop
uniform float uCMix;
uniform float uTile, uSpread, uTurn, uSeed, uLife, uDens, uT;
uniform float uFlowOn, uAlong, uDown, uSwirl, uEddy, uSpeed, uLoop, uEvolve, uSwirlT;
uniform vec2 uHead;
uniform float uArrows, uHasPaint, uInvert;
uniform int uKey;
uniform float uRelief;
uniform vec3 uLight;
uniform float uSat, uGain, uContrast;
uniform int uShow;

const float TAU = 6.2831853;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// (the picture mirrored past its edges : a patch picked near one never smears it)
float mirror1(float x) { return 1.0 - abs(1.0 - mod(x, 2.0)); }
vec2 mirror2(vec2 uv) { return vec2(mirror1(uv.x), mirror1(uv.y)); }
vec3 pic(vec2 uv) { return textureLod(uPic, mirror2(uv), uLod).rgb; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// third-party: Mikkelsen hex tiling (the lattice and its blend weights, as Scan.fs)
void hexTri(vec2 st, out vec3 w, out vec2 v1, out vec2 v2, out vec2 v3) {
  vec2 skewed = mat2(1.0, 0.0, -0.57735027, 1.15470054) * (st * 3.4641016);
  vec2 base = floor(skewed);
  vec3 tmp = vec3(fract(skewed), 0.0);
  tmp.z = 1.0 - tmp.x - tmp.y;
  float s = step(0.0, -tmp.z);
  float s2 = 2.0 * s - 1.0;
  w = vec3(-tmp.z * s2, s - tmp.y * s2, s - tmp.x * s2);
  v1 = base + vec2(s, s);
  v2 = base + vec2(s, 1.0 - s);
  v3 = base + vec2(1.0 - s, s);
}
// a lattice vertex back in st (the skew undone)
vec2 hexPos(vec2 v) { return vec2(v.x + 0.5 * v.y, 0.8660254 * v.y) / 3.4641016; }

// The relief light on one sample : its brightness is its height.
float shade(vec2 uv, float a) {
  if (uRelief <= 0.0) return 1.0;
  // (read one level coarser, over two of its texels : a magnified picture's 8 x 8
  // JPEG blocks and its sensor noise lit as relief made a checkerboard, 12-05)
  float sl = uLod + 1.0;
  float e = exp2(sl) / float(textureSize(uPic, 0).y) * 2.0;
  float h = lum(textureLod(uPic, mirror2(uv), sl).rgb);
  float gx = (lum(textureLod(uPic, mirror2(uv + vec2(e / uUnits.x * uUnits.y, 0.0)), sl).rgb) - h) * 0.75;
  float gy = (lum(textureLod(uPic, mirror2(uv + vec2(0.0, e)), sl).rgb) - h) * 0.75;
  vec3 n = normalize(vec3(-rot(-a) * vec2(gx, gy) * 8.0 * uRelief, 1.0));
  float k = dot(n, uLight) / max(uLight.z, 0.08);
  return clamp(mix(1.0, k, min(1.0, uRelief * 1.4)), 0.0, 2.2);
}

// What a pixel of the frame shows of the picture, for a window centred at C :
// its colour (variance kept across the patches), and for the flow the picture
// place of its main patch and that patch's turn.
vec3 meanAt(vec2 C) { return textureLod(uPic, C, uMeanLod).rgb; }

vec2 toUV(vec2 C, vec2 q) { return C + q / uUnits; }

void geom(vec2 p, vec2 C, out vec2 puv, out float pa) {
  pa = 0.0;
  if (uFill == ${FILL_VIEW}) { puv = toUV(C, p * uS); return; }
  float Z = uS / uTile;
  if (uFill == ${FILL_TILES}) { puv = toUV(C, (fract(p / uTile) - 0.5) * uS); return; }
  if (uFill == ${FILL_MIRROR}) { puv = toUV(C, (abs(fract(p / uTile * 0.5) * 2.0 - 1.0) - 0.5) * uS); return; }
  if (uFill == ${FILL_WEAVE}) {
    vec2 st = p * 0.2886751 / uTile;
    vec3 w; vec2 v1, v2, v3;
    hexTri(st, w, v1, v2, v3);
    vec2 v = w.x > w.y ? (w.x > w.z ? v1 : v3) : (w.y > w.z ? v2 : v3);
    vec2 h = fract(sin(vec2(dot(v, vec2(12.9898, 78.233)), dot(v, vec2(39.3468, 11.135))) + uSeed) * 43758.5453);
    pa = (h.x - 0.5) * TAU * uTurn;
    vec2 cv = C + (h - 0.5) * uSpread * uS / uUnits;
    puv = toUV(cv, rot(pa) * ((st - hexPos(v)) / 0.2886751 * uTile) * Z);
    return;
  }
  // grains : the cell this pixel sits in
  float g = uTile / uDens;
  vec2 cell = floor(p / g);
  vec2 h = og_hash2(cell + uSeed);
  pa = (h.x - 0.5) * TAU * uTurn;
  vec2 cv = C + (h - 0.5) * uSpread * uS / uUnits;
  puv = toUV(cv, rot(pa) * (p - (cell + 0.5) * g) * Z);
}

vec3 fillAt(vec2 p, vec2 C) {
  vec3 m = meanAt(C);
  if (uFill == ${FILL_VIEW}) { vec2 uv = toUV(C, p * uS); return pic(uv) * shade(uv, 0.0); }
  if (uFill == ${FILL_TILES} || uFill == ${FILL_MIRROR}) {
    vec2 uv; float a; geom(p, C, uv, a);
    return pic(uv) * shade(uv, 0.0);
  }
  float Z = uS / uTile;
  if (uFill == ${FILL_WEAVE}) {
    vec2 st = p * 0.2886751 / uTile;
    vec3 w; vec2 v[3];
    hexTri(st, w, v[0], v[1], v[2]);
    w = pow(max(w, 0.0), vec3(5.0));
    w /= max(w.x + w.y + w.z, 1e-5);
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      vec2 h = fract(sin(vec2(dot(v[i], vec2(12.9898, 78.233)), dot(v[i], vec2(39.3468, 11.135))) + uSeed) * 43758.5453);
      float a = (h.x - 0.5) * TAU * uTurn;
      vec2 cv = C + (h - 0.5) * uSpread * uS / uUnits;
      vec2 uv = toUV(cv, rot(a) * ((st - hexPos(v[i])) / 0.2886751 * uTile) * Z);
      acc += w[i] * (pic(uv) * shade(uv, a) - m);
    }
    return m + acc / sqrt(max(dot(w, w), 1e-5));
  }
  // grains : born and dying, each a soft patch picked around the window
  float g = uTile / uDens;
  vec2 cell0 = floor(p / g);
  vec3 acc = vec3(0.0);
  float ws = 0.0, w2 = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 cell = cell0 + vec2(float(i), float(j));
    vec2 hc = og_hash2(cell * 1.31 + 7.7);
    float life = uLife * (0.6 + 0.8 * hc.y);
    float a = uT / life + hc.x;
    float k = mod(floor(a), 4096.0); // (wrapped : the hash stays exact after hours)
    float age = fract(a);
    vec2 hs = og_hash2(cell + vec2(k * 17.3, k * 3.1) + uSeed);
    vec2 ctr = (cell + 0.5 + (hs - 0.5) * 0.7) * g;
    float r = length(p - ctr) / (g * 1.15);
    float w = sin(3.14159265 * age) * (1.0 - smoothstep(0.35, 1.0, r));
    if (w <= 0.0) continue;
    vec2 hp = og_hash2(hs * 91.7 + 0.3);
    float ang = (hp.x - 0.5) * TAU * uTurn;
    vec2 cv = C + (hp - 0.5) * uSpread * uS / uUnits;
    vec2 uv = toUV(cv, rot(ang) * (p - ctr) * Z);
    acc += w * (pic(uv) * shade(uv, ang) - m);
    ws += w; w2 += w * w;
  }
  if (ws <= 1e-4) return m;
  // (normalised weights : Σŵ(c−m)/√Σŵ², the variance kept)
  return m + acc / sqrt(max(w2, 1e-8));
}

// the window, through a hop's crossfade
vec3 sampleAt(vec2 p) {
  if (uCMix <= 0.0) return fillAt(p, uC0);
  if (uCMix >= 1.0) return fillAt(p, uC1);
  vec3 a = fillAt(p, uC0), b = fillAt(p, uC1);
  vec3 m = mix(meanAt(uC0), meanAt(uC1), uCMix);
  float wa = 1.0 - uCMix, wb = uCMix;
  return m + ((a - m) * wa + (b - m) * wb) / sqrt(wa * wa + wb * wb);
}

// The velocity field (frame heights a second), never changing in time. Read from
// the picture as one continuous sheet under the frame (not patch by patch : the
// motion would tear at every patch's border) and at a coarse level, so it bends
// slowly compared with how far the surface travels in a loop (else it writhes).
vec2 sheetUV(vec2 p) {
  vec2 C = uCMix > 0.5 ? uC1 : uC0;
  float Z = uFill == ${FILL_VIEW} ? uS : uS / uTile;
  vec2 q = C + p * Z / uUnits;
  return mirror2(q);
}
vec2 flowAt(vec2 p, vec2 fuv, out float still) {
  vec2 puv = sheetUV(p);
  vec4 fd = textureLod(uField, puv, uFieldLod);
  // along the grain : its sign taken toward the heading
  float th = 0.5 * atan(fd.y, fd.x);
  vec2 gd = vec2(cos(th), sin(th));
  float al = dot(gd, uHead);
  if (al < 0.0) gd = -gd;
  vec2 v = uAlong * gd * fd.w * smoothstep(0.05, 0.45, abs(al));
  // down the relief
  float e = uFieldTx;
  vec2 gr = vec2(textureLod(uField, puv + vec2(e, 0.0), uFieldLod).z - textureLod(uField, puv - vec2(e, 0.0), uFieldLod).z,
                 textureLod(uField, puv + vec2(0.0, e), uFieldLod).z - textureLod(uField, puv - vec2(0.0, e), uFieldLod).z);
  // (as fast as the slope is steep, never a constant speed : on a field this coarse a
  // basin pulled the whole picture toward its bottom at full speed, and the samples
  // fanned out of one point in black and white streaks, 12-05)
  float gl = length(gr);
  if (gl > 1e-5) v += uDown * -gr / gl * min(1.0, gl * 6.0);
  // round slow eddies
  vec3 n = og_noised(p / uEddy + uSwirlT * vec2(0.31, 0.17));
  // (gentle : strong eddies turned every surface into a slow fatty liquid, 12-06)
  v += uSwirl * vec2(n.z, -n.y) * 0.7;
  // the arrows drawn : near them they take over
  vec4 d = texture(uDraw, fuv);
  float la = length(d.xy);
  if (la > 1e-4) v = mix(v, d.xy / la, clamp(la * uArrows, 0.0, 1.0));
  // what stays still : the painted mask, the bright or dark parts
  float m = 1.0;
  if (uHasPaint > 0.5) m = d.z;
  if (uKey == 1 || uKey == 2) {
    // (the picture's brightness, blurred : a mask that follows every speck would shimmer)
    vec2 kuv; float ka;
    geom(p, uCMix > 0.5 ? uC1 : uC0, kuv, ka);
    float l = lum(textureLod(uPic, mirror2(kuv), uLod + 3.0).rgb);
    m *= uKey == 1 ? smoothstep(0.35, 0.7, l) : 1.0 - smoothstep(0.3, 0.65, l);
  }
  if (uInvert > 0.5) m = 1.0 - m;
  still = m;
  return v * uSpeed * m;
}

void main() {
  vec2 p = vec2((vUV.x - 0.5) * uFa, vUV.y - 0.5);
  vec3 c;
  vec2 F = vec2(0.0);
  float mk = 1.0;
  if (uFlowOn > 0.5) {
    F = flowAt(p, vUV, mk);
    // two phases half a loop apart, each one reset while it weighs nothing
    float tt = uT / uLoop;
    float f0 = fract(tt), f1 = fract(tt + 0.5);
    float k0 = mod(floor(tt), 4096.0), k1 = mod(floor(tt + 0.5), 4096.0);
    float moving = clamp(length(F) * 40.0, 0.0, 1.0);
    vec2 j0 = (og_hash2(vec2(k0, 1.7)) - 0.5) * uEvolve * 0.3 * moving;
    vec2 j1 = (og_hash2(vec2(k1, 5.3)) - 0.5) * uEvolve * 0.3 * moving;
    vec3 c0 = sampleAt(p - F * f0 * uLoop + j0);
    vec3 c1 = sampleAt(p - F * f1 * uLoop + j1);
    float w0 = 1.0 - abs(2.0 * f0 - 1.0), w1 = 1.0 - w0;
    vec3 m = uCMix > 0.5 ? meanAt(uC1) : meanAt(uC0);
    c = m + ((c0 - m) * w0 + (c1 - m) * w1) / sqrt(max(w0 * w0 + w1 * w1, 1e-5));
  } else {
    c = sampleAt(p);
  }
  if (uShow == 1) {
    // the relief : its height in grays (for Terrain, the Point Cloud)
    c = vec3(lum(c));
  } else if (uShow == 2) {
    // the flow : its direction as the hue, its speed as the light
    vec2 Fv = uFlowOn > 0.5 ? F : flowAt(p, vUV, mk);
    float a = atan(Fv.y, Fv.x) / TAU + 0.5;
    vec3 hue = clamp(abs(fract(a + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
    c = mix(vec3(lum(c)) * 0.25, hue, clamp(length(Fv) * 12.0, 0.0, 0.9));
  } else if (uShow == 3) {
    // what moves : the still parts dimmed
    if (uFlowOn <= 0.5) flowAt(p, vUV, mk);
    c = mix(c * 0.25, c, mk);
  }
  c = (c - 0.5) * uContrast + 0.5;
  c = mix(vec3(lum(c)), c, uSat);
  o = vec4(clamp(c * uGain, 0.0, 1.0), 1.0);
}`

/** A picture made ready : the evened picture (mipmapped), its field, its size in units. */
interface Pic {
  light: Target
  F: WebGLTexture
  Ffbo: WebGLFramebuffer
  fw: number
  fh: number
  field: Target
  grad: Target
  units: [number, number]
  key: string
}

/** A picture's decoded pixels, waiting for the GL (`keep` : a cached sample's, never closed). */
interface Decoded {
  bmp: ImageBitmap
  key: string
  tok: number
  keep?: boolean
  /** A big picture cut in bands of rows (made off the render thread), uploaded a few a frame. */
  bands?: ImageBitmap[]
}

/** A big picture going up to the GL band by band (one frame cost about 140 ms
 *  for a 5120 x 3413 picture uploaded whole : measured 12-05). */
interface Upload {
  raw: WebGLTexture
  w: number
  h: number
  bands: ImageBitmap[]
  next: number
  y: number
  key: string
  tok: number
  mips: boolean
  /** made this frame : its first band waits for the next (the storage alone is a cost) */
  fresh: boolean
}
/** Pixels a band holds (about 4 MB) and the upload time a frame may spend. */
const BAND_PIXELS = 1 << 20
const UPLOAD_MS = 5

// The first band ever sent up (a picture's rows into a texture's storage) cost one
// frame 140 ms in the graphics driver on a fresh launch, and never again (12-05) :
// the launch warm-up's Specimen sends up a tiny one, the same way, once per context.
const bandWarmed = new WeakMap<WebGL2RenderingContext, number>()
function warmBandUpload(gl: WebGL2RenderingContext): void {
  if (bandWarmed.get(gl) === glGeneration()) return
  bandWarmed.set(gl, glGeneration())
  try {
    const oc = new OffscreenCanvas(16, 16)
    const x = oc.getContext('2d', { willReadFrequently: true })
    if (!x) return
    x.fillStyle = '#777'
    x.fillRect(0, 0, 16, 16)
    const b = oc.transferToImageBitmap()
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 16, 32)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 16, 16, 16, gl.RGBA, gl.UNSIGNED_BYTE, b)
    gl.bindTexture(gl.TEXTURE_2D, null)
    gl.deleteTexture(t)
    b.close()
  } catch {
    /* best effort */
  }
}

const fract = (x: number): number => x - Math.floor(x)

// The sample surfaces, decoded once for the whole app (the first Specimen made, the
// launch warm-up's, starts all eight) : a new Specimen shows its sample on its very
// first frame instead of a black one while a fetch and a decode run.
const sampleCache = new Map<string, { bmp: ImageBitmap | null; p: Promise<ImageBitmap | null> }>()
function sampleBitmap(id: string): { bmp: ImageBitmap | null; p: Promise<ImageBitmap | null> } {
  let e = sampleCache.get(id)
  if (!e) {
    const ent: { bmp: ImageBitmap | null; p: Promise<ImageBitmap | null> } = { bmp: null, p: Promise.resolve(null) }
    ent.p = (async () => {
      try {
        const res = await fetch(new URL(`pbr/${id}/color.jpg`, document.baseURI).href)
        if (!res.ok) return null
        ent.bmp = await createImageBitmap(await res.blob())
        return ent.bmp
      } catch {
        return null
      }
    })()
    sampleCache.set(id, ent)
    e = ent
  }
  return e
}

/** A surface made on the spot (256 px of mottled stone, warm greys), shown only while
 *  neither the picture nor its sample is decoded yet : never a black first frame. */
let procPixels: Uint8Array | null = null
function proceduralSurface(): Uint8Array {
  if (procPixels) return procPixels
  const N = 256
  const out = new Uint8Array(N * N * 4)
  const hs = (x: number, y: number, s: number): number => fract(Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453)
  // tiling value noise (period p cells)
  const vn = (x: number, y: number, p: number, s: number): number => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
    const a = hs(ix % p, iy % p, s), b = hs((ix + 1) % p, iy % p, s), c = hs(ix % p, (iy + 1) % p, s), d = hs((ix + 1) % p, (iy + 1) % p, s)
    return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy
  }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      let v = 0, amp = 0.5, tot = 0
      for (let o = 0, p = 4; o < 5; o++, p *= 2) {
        v += amp * vn((i / N) * p, (j / N) * p, p, o)
        tot += amp
        amp *= 0.55
      }
      v /= tot
      const warm = vn((i / N) * 3, (j / N) * 3, 3, 9)
      const fleck = hs(i, j, 3) > 0.985 ? 0.25 : hs(i, j, 5) < 0.02 ? -0.2 : 0
      const l = Math.min(1, Math.max(0, 0.18 + 0.55 * v + fleck))
      const o4 = (j * N + i) * 4
      out[o4] = Math.round(255 * l * (0.98 + 0.1 * warm))
      out[o4 + 1] = Math.round(255 * l * (0.93 + 0.04 * warm))
      out[o4 + 2] = Math.round(255 * l * (0.86 - 0.04 * warm))
      out[o4 + 3] = 255
    }
  }
  procPixels = out
  return out
}

interface Stroke {
  kind: string
  ev: number[]
  id: number
}

/** The homography from the unit square (corners BL, BR, TR, TL, v up) to the quad. */
export function squareToQuad(q: [number, number][]): number[] {
  const [x0, y0] = q[0], [x1, y1] = q[1], [x2, y2] = q[2], [x3, y3] = q[3]
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3
  let a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number
  const den = dx1 * dy2 - dx2 * dy1
  if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) {
    a = x1 - x0; b = x2 - x1; c = x0; d = y1 - y0; e = y2 - y1; f = y0; g = 0; h = 0
  } else if (Math.abs(den) < 1e-12) {
    return [1, 0, 0, 0, 1, 0, 0, 0, 1]
  } else {
    g = (dx3 * dy2 - dx2 * dy3) / den
    h = (dx1 * dy3 - dx3 * dy1) / den
    a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; c = x0
    d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; f = y0
  }
  // column-major mat3 for GLSL : (a d g) (b e h) (c f 1)
  return [a, d, g, b, e, h, c, f, 1]
}

const DEF_CORNERS: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]]
const pt = (v: number | number[] | undefined, d: [number, number]): [number, number] =>
  Array.isArray(v) && v.length >= 2 && Number.isFinite(v[0]) && Number.isFinite(v[1]) ? [Math.min(1, Math.max(0, v[0])), Math.min(1, Math.max(0, v[1]))] : d
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x))
const hash1 = (n: number): number => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453)

/** Smooth 1D value noise, -1..1. */
function vnoise(x: number, seed: number): number {
  const i = Math.floor(x), f = x - i
  const u = f * f * (3 - 2 * f)
  return (hash1(i + seed) * (1 - u) + hash1(i + 1 + seed) * u) * 2 - 1
}

export class SpecimenSource implements NativeGenerator {
  private g: EngineGL
  private pLight: Prog
  private pEven: Prog
  private pGrad: Prog
  private pTensor: Prog
  private pMain: Prog
  private inputs: Record<string, number | number[]> = {}
  private clock = new SlotClock()
  private t = 0
  private readonly gen = glGeneration()
  private gone = false

  // pictures : the one shown, the one it fades from, the one loading
  private cur: Pic | null = null
  private prev: Pic | null = null
  private fade = 1
  private fadeSec = 1.5
  private wantKey = ''
  private loadTok = 0
  private decoded: Decoded | null = null
  private upload: Upload | null = null
  private failed = new Set<string>()
  // the bank (the slot's file and the files beside it)
  private path: string | null = null
  private files: string[] = []
  private bankStep = 0
  private everyClock = 0
  // a live layer
  private side: WebGLTexture | null = null
  private live: Pic | null = null
  private liveRaw: { w: number; h: number } | null = null
  private cornerKey = ''
  private pendKey = ''
  private pendAt = 0
  private wall = (): number => performance.now() / 1000
  // the window's travel
  private trPhase = 0
  private trWander = 0
  private hopFrom: [number, number] = [0.5, 0.5]
  private hopTo: [number, number] = [0.5, 0.5]
  private hopOffset: [number, number] = [0, 0]
  private hopMix = 1
  private hopClock = 0
  private beats = 0
  private hopCount = 0
  private breathePhase = 0
  private lightPhase = 0
  private swirlT = 0
  private seedOffset = 0
  // the drawing (frame space)
  private drawTex: WebGLTexture
  private drawW = 0
  private drawH = DRAW_ROWS
  private drawDirty = true
  private hasPaint = false
  private ops: readonly HandGestureLog[] | undefined
  private liveStrokes: Stroke[] = []
  private pointers = new Map<number, { s: Stroke; commit?: (e: HandGestureLog) => void }>()
  private builtFa = 0
  private builtReach = -1
  // event edges
  private nextE = new Edge()
  private clearE = new Edge()
  private shuffleE = new Edge()

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    this.g = new EngineGL(gl, 'specimen')
    this.pLight = this.g.prog(LIGHT_FS, VS_FS)
    this.pEven = this.g.prog(EVEN_FS, VS_FS)
    this.pGrad = this.g.prog(GRAD_FS, VS_FS)
    this.pTensor = this.g.prog(TENSOR_FS, VS_FS)
    this.pMain = this.g.prog(MAIN_FS, VS_FS)
    this.drawTex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.drawTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array([0, 0, 1, 0]))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindTexture(gl.TEXTURE_2D, null)
    // (all eight samples decoded in the background, once : any preset's sample is
    // ready by the time a scene or a dice brings it)
    for (const id of SPECIMEN_SAMPLES) sampleBitmap(id)
    warmBandUpload(gl)
  }

  // ── inputs, events ──────────────────────────────────────────────────────────

  update(inputs: Record<string, number | number[]>): void {
    this.inputs = { ...inputs }
    this.edges(inputs)
  }

  setInput(name: string, value: number | number[]): void {
    this.inputs[name] = value
    if (typeof value === 'number' && (name === 'next' || name === 'clear' || name === 'reshuffle')) this.edges({ [name]: value })
  }

  private edges(I: Record<string, number | number[]>): void {
    if ('next' in I && this.nextE.fired(num(I, 'next', 0))) this.bankStep++
    if ('clear' in I && this.clearE.fired(num(I, 'clear', 0))) {
      this.liveStrokes = []
      this.drawDirty = true
    }
    if ('reshuffle' in I && this.shuffleE.fired(num(I, 'reshuffle', 0))) this.seedOffset += 1 + Math.floor(Math.random() * 97)
  }

  event(name: string): void {
    if (name === 'next') this.bankStep++
    else if (name === 'clear') { this.liveStrokes = []; this.drawDirty = true }
    else if (name === 'reshuffle') this.seedOffset += 1 + Math.floor(Math.random() * 97)
  }

  feed(_audio: WebGLTexture | null, side: WebGLTexture | null): void {
    this.side = side
  }

  file(path: string | null, files?: readonly string[]): void {
    this.path = path
    const list = (files ?? []).filter((f) => typeof f === 'string' && f && f !== path)
    this.files = list
  }

  handOps(ops: readonly HandGestureLog[] | undefined): void {
    if (ops === this.ops) return
    this.ops = ops
    this.drawDirty = true
  }

  // ── the pointer : arrows and the mask drawn on the preview ──────────────────

  pointer(ev: SourcePointer): void {
    const tool = Math.round(num(this.inputs, 'draw', TOOL_ARROWS))
    if (ev.phase === 'down') {
      const s: Stroke =
        tool === TOOL_ARROWS
          ? { kind: LOG_ARROW, ev: [ev.u, ev.v], id: 1 + Math.floor(Math.random() * 1e9) }
          : { kind: LOG_MASK, ev: [tool === TOOL_ERASE ? 0 : 1, clamp(num(this.inputs, 'brush', 0.08), 0.005, 0.5), ev.u, ev.v], id: 1 + Math.floor(Math.random() * 1e9) }
      this.pointers.set(ev.pid, { s, commit: ev.commit })
      this.liveStrokes.push(s)
      // a hand's strokes (Body Pinch) stay live, never logged : keep the last 48 (a
      // whole show of pinches piled up, redrawn on every move, the arrows taking over)
      if (this.liveStrokes.length > LIVE_MAX) {
        const busy = new Set([...this.pointers.values()].map((p) => p.s))
        const k = this.liveStrokes.findIndex((x) => !busy.has(x))
        if (k >= 0) this.liveStrokes.splice(k, 1)
      }
      this.drawDirty = true
      return
    }
    const cur = this.pointers.get(ev.pid)
    if (!cur) return
    if (ev.phase === 'move') {
      const e = cur.s.ev
      const lu = e[e.length - 2], lv = e[e.length - 1]
      if (Math.hypot((ev.u - lu) * (this.w / Math.max(1, this.h)), ev.v - lv) < 0.006) return
      if (e.length < 4000) {
        e.push(ev.u, ev.v)
        this.drawDirty = true
      }
      return
    }
    // up / cancel : a mouse stroke joins the slot's log (one undo step); a hand's stays live
    this.pointers.delete(ev.pid)
    if (ev.phase === 'cancel') {
      this.liveStrokes = this.liveStrokes.filter((s) => s !== cur.s)
      this.drawDirty = true
      return
    }
    if (cur.commit) {
      // (a click with no drag draws no arrow : it is dropped, not kept live forever,
      // where it counted as a stroke and turned the flow on)
      this.liveStrokes = this.liveStrokes.filter((s) => s !== cur.s)
      if (cur.s.ev.length >= 4) cur.commit({ k: cur.s.kind, id: cur.s.id, ev: cur.s.ev.map((x) => Math.round(x * 10000) / 10000) })
      this.drawDirty = true
    }
  }

  pointerHint(): string {
    const tool = Math.round(num(this.inputs, 'draw', TOOL_ARROWS))
    if (tool === TOOL_MASK) return 'drag : paint what moves (the rest stays still)'
    if (tool === TOOL_ERASE) return 'drag : erase from what moves'
    return 'drag : draw an arrow, the surface flows along it'
  }

  status(): string {
    const n = (this.path ? 1 : 0) + this.files.length
    const k = this.strokes().length
    const what = n > 1 ? `${n} pictures in the bank` : n === 1 ? 'one picture' : 'a sample surface'
    return k ? `${what} · ${k} stroke${k > 1 ? 's' : ''} drawn` : what
  }

  private strokes(): Stroke[] {
    const out: Stroke[] = []
    for (const op of this.ops ?? []) {
      if ((op.k === LOG_ARROW || op.k === LOG_MASK) && Array.isArray(op.ev)) out.push({ kind: op.k, ev: op.ev, id: op.id })
    }
    return out.concat(this.liveStrokes)
  }

  /** The arrows and the mask, rasterised in frame space (only when they change). */
  private buildDraw(fa: number): void {
    const reach = clamp(num(this.inputs, 'reach', 0.12), 0.02, 0.6)
    if (!this.drawDirty && Math.abs(fa - this.builtFa) < 1e-3 && Math.abs(reach - this.builtReach) < 1e-4) return
    this.drawDirty = false
    this.builtFa = fa
    this.builtReach = reach
    const H = DRAW_ROWS, W = Math.max(8, Math.round(H * fa))
    const ax = new Float32Array(W * H), ay = new Float32Array(W * H), sw = new Float32Array(W * H), mk = new Float32Array(W * H)
    let paint = false
    const tx = (i: number): number => ((i + 0.5) / W - 0.5) * fa
    const ty = (j: number): number => (j + 0.5) / H - 0.5
    for (const s of this.strokes()) {
      if (s.kind === LOG_ARROW) {
        for (let k = 0; k + 3 < s.ev.length; k += 2) {
          const x0 = (s.ev[k] - 0.5) * fa, y0 = s.ev[k + 1] - 0.5
          const x1 = (s.ev[k + 2] - 0.5) * fa, y1 = s.ev[k + 3] - 0.5
          const dx = x1 - x0, dy = y1 - y0
          const len = Math.hypot(dx, dy)
          if (len < 1e-6) continue
          const ux = dx / len, uy = dy / len
          const R = reach * 2.5
          const i0 = Math.max(0, Math.floor(((Math.min(x0, x1) - R) / fa + 0.5) * W))
          const i1 = Math.min(W - 1, Math.ceil(((Math.max(x0, x1) + R) / fa + 0.5) * W))
          const j0 = Math.max(0, Math.floor((Math.min(y0, y1) - R + 0.5) * H))
          const j1 = Math.min(H - 1, Math.ceil((Math.max(y0, y1) + R + 0.5) * H))
          for (let j = j0; j <= j1; j++) {
            const py = ty(j)
            for (let i = i0; i <= i1; i++) {
              const px = tx(i)
              const t = clamp(((px - x0) * dx + (py - y0) * dy) / (len * len), 0, 1)
              const d = Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t))
              const w = Math.exp(-(d * d) / (reach * reach))
              const o = j * W + i
              ax[o] += ux * w
              ay[o] += uy * w
              sw[o] += w
            }
          }
        }
      } else if (s.kind === LOG_MASK && s.ev.length >= 4) {
        paint = true
        const add = s.ev[0] >= 0.5
        const r = clamp(s.ev[1], 0.005, 0.5)
        // (each step a capsule from the point before : a quick drag spaced its dabs
        // wide apart and the mask's edge came out scalloped)
        for (let k = 2; k + 1 < s.ev.length; k += 2) {
          const cx = (s.ev[k] - 0.5) * fa, cy = s.ev[k + 1] - 0.5
          const px0 = k >= 4 ? (s.ev[k - 2] - 0.5) * fa : cx, py0 = k >= 4 ? s.ev[k - 1] - 0.5 : cy
          const sx = cx - px0, sy = cy - py0, sl2 = sx * sx + sy * sy
          const i0 = Math.max(0, Math.floor(((Math.min(cx, px0) - r) / fa + 0.5) * W)), i1 = Math.min(W - 1, Math.ceil(((Math.max(cx, px0) + r) / fa + 0.5) * W))
          const j0 = Math.max(0, Math.floor((Math.min(cy, py0) - r + 0.5) * H)), j1 = Math.min(H - 1, Math.ceil((Math.max(cy, py0) + r + 0.5) * H))
          for (let j = j0; j <= j1; j++) {
            for (let i = i0; i <= i1; i++) {
              const t = sl2 > 1e-12 ? clamp(((tx(i) - px0) * sx + (ty(j) - py0) * sy) / sl2, 0, 1) : 1
              const d = Math.hypot(tx(i) - (px0 + sx * t), ty(j) - (py0 + sy * t))
              if (d >= r) continue
              const x = clamp((r - d) / (r * 0.5), 0, 1)
              const kk = x * x * (3 - 2 * x)
              const o = j * W + i
              mk[o] = add ? Math.max(mk[o], kk) : Math.min(mk[o], 1 - kk)
            }
          }
        }
      }
    }
    const data = new Float32Array(W * H * 4)
    for (let o = 0; o < W * H; o++) {
      const s = sw[o]
      const k = s > 1e-6 ? Math.min(1, s) / s : 0
      data[o * 4] = ax[o] * k
      data[o * 4 + 1] = ay[o] * k
      data[o * 4 + 2] = mk[o]
      data[o * 4 + 3] = 0
    }
    const gl = this.g.gl
    gl.bindTexture(gl.TEXTURE_2D, this.drawTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.FLOAT, data)
    gl.bindTexture(gl.TEXTURE_2D, null)
    this.drawW = W
    this.drawH = H
    this.hasPaint = paint
  }

  // ── pictures ────────────────────────────────────────────────────────────────

  /** What should show : a file of the bank, or a bundled sample. */
  private wanted(): { key: string; url: () => Promise<string | null>; sample?: string } {
    const bank = this.path ? [this.path, ...this.files] : []
    if (bank.length) {
      const n = bank.length
      const base = Math.min(n - 1, Math.floor(clamp(num(this.inputs, 'scan', 0), 0, 1) * n))
      const i = (((base + this.bankStep) % n) + n) % n
      const p = bank[i]
      return {
        key: 'file:' + p,
        url: async () => {
          let q = p
          if (NEEDS_CONVERT.test(p)) {
            try {
              const r = await window.api.picturePlayable(p)
              if (!r?.ok || !r.path) {
                console.warn('[specimen] could not convert', p, r?.error)
                return null
              }
              q = r.path
            } catch {
              return null
            }
          }
          return `opsia-media://local/${encodeURIComponent(q)}`
        }
      }
    }
    const id = this.sampleId()
    return { key: 'sample:' + id, url: async () => null, sample: id }
  }

  private sampleId(): string {
    return SPECIMEN_SAMPLES[clamp(Math.round(num(this.inputs, 'sample', 0)), 0, SPECIMEN_SAMPLES.length - 1)]
  }

  private requestLoad(key: string, url: () => Promise<string | null>, sample?: string): void {
    this.wantKey = key
    const tok = ++this.loadTok
    void (async () => {
      try {
        if (sample) {
          // a sample : decoded once for the app, shared (never closed)
          const b = await sampleBitmap(sample).p
          if (tok !== this.loadTok || this.gone) return
          if (!b) { this.failed.add(key); return }
          this.dropDecoded()
          this.decoded = { bmp: b, key, tok, keep: true }
          return
        }
        const u = await url()
        if (!u || tok !== this.loadTok || this.gone) {
          if (!u) this.failed.add(key)
          return
        }
        const res = await fetch(u)
        if (!res.ok) throw new Error(`${res.status}`)
        const blob = await res.blob()
        // (EXIF orientation applied : a phone photo stands the way it was held)
        let bmp = await createImageBitmap(blob)
        const gl = this.g.gl
        // Up to RAW_SIDE it goes up as decoded and the graphics card scales it to
        // MAX_SIDE (build) : a decoded picture scaled by the browser was scaled only at
        // its first upload, in the driver, 125-147 ms of one frame (12-05). Past that (a
        // huge scan) the browser scales it to RAW_SIDE, that one frame paid.
        const cap = Math.min(RAW_SIDE, (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) || 4096)
        const long = Math.max(bmp.width, bmp.height)
        if (long > cap) {
          const k = cap / long
          const small = await createImageBitmap(blob, { resizeWidth: Math.max(1, Math.round(bmp.width * k)), resizeHeight: Math.max(1, Math.round(bmp.height * k)), resizeQuality: 'high' })
          bmp.close()
          bmp = small
        }
        if (tok !== this.loadTok || this.gone) { bmp.close(); return }
        // a big one in bands of rows, cut off the render thread (uploaded a few a frame)
        let bands: ImageBitmap[] | undefined
        if (bmp.width * bmp.height > BAND_PIXELS * 2) {
          const bh = Math.max(16, Math.floor(BAND_PIXELS / bmp.width))
          const ys: number[] = []
          for (let y = 0; y < bmp.height; y += bh) ys.push(y)
          bands = await Promise.all(ys.map((y) => createImageBitmap(bmp, 0, y, bmp.width, Math.min(bh, bmp.height - y))))
          if (tok !== this.loadTok || this.gone) { for (const b of bands) b.close(); bmp.close(); return }
        }
        this.dropDecoded()
        this.decoded = { bmp, key, tok, bands }
      } catch (e) {
        if (tok === this.loadTok) {
          this.failed.add(key)
          console.warn('[specimen] could not read the picture', key, e)
        }
      }
    })()
  }

  private corners(): [number, number][] {
    return [pt(this.inputs.cornerBL, DEF_CORNERS[0]), pt(this.inputs.cornerBR, DEF_CORNERS[1]), pt(this.inputs.cornerTR, DEF_CORNERS[2]), pt(this.inputs.cornerTL, DEF_CORNERS[3])]
  }

  /** The straightened picture's size, from the source's size and the corners. */
  private straightSize(sw: number, sh: number, q: [number, number][], cap: number): [number, number] {
    const dist = (a: [number, number], b: [number, number]): number => Math.hypot((a[0] - b[0]) * sw, (a[1] - b[1]) * sh)
    const wpx = Math.max(8, (dist(q[0], q[1]) + dist(q[3], q[2])) / 2)
    const hpx = Math.max(8, (dist(q[0], q[3]) + dist(q[1], q[2])) / 2)
    const k = Math.min(1, cap / Math.max(wpx, hpx))
    return [Math.max(8, Math.round(wpx * k)), Math.max(8, Math.round(hpx * k))]
  }

  /** Make (or remake) a picture from a source texture : the light, the evened
   *  picture with its mipmaps, the flow field. */
  private build(src: WebGLTexture, sw: number, sh: number, flip: boolean, into: Pic | null, key: string, fieldSide: number): Pic | null {
    const gl = this.g.gl
    if (!this.pLight.ok || !this.pEven.ok || !this.pGrad.ok || !this.pTensor.ok) return into
    const q = this.corners()
    const H = squareToQuad(q)
    const [fw, fh] = this.straightSize(sw, sh, q, Math.min(MAX_SIDE, Math.max(sw, sh)))
    // the light : about 64 texels on the long side
    const lk = 64 / Math.max(fw, fh)
    const lw = Math.max(2, Math.round(fw * lk)), lh = Math.max(2, Math.round(fh * lk))
    let pic = into
    if (pic && (pic.fw !== fw || pic.fh !== fh)) {
      this.freePic(pic)
      pic = null
    }
    if (!pic) {
      const F = this.mipTarget(fw, fh)
      const ar = fw / fh
      const fx = ar >= 1 ? fieldSide : Math.max(16, Math.round(fieldSide * ar))
      const fy = ar >= 1 ? Math.max(16, Math.round(fieldSide / ar)) : fieldSide
      const grad = this.g.target(fx, fy, { half: 'rgba', linear: true })
      const field = this.g.target(fx, fy, { half: 'rgba', linear: true })
      pic = { light: this.mipTarget(lw, lh), F: F.tex, Ffbo: F.fbo, fw, fh, field, grad, units: ar >= 1 ? [ar, 1] : [1, 1 / ar], key }
    }
    const light = pic.light
    this.pLight.use().i1('uSrc', 0).f1('uFlip', flip ? 1 : 0).f2('uCell', 1 / lw, 1 / lh)
    gl.uniformMatrix3fv(this.pLight.u('uH'), false, H)
    this.g.bind(0, src)
    this.g.draw(light.fbo, lw, lh)
    gl.bindTexture(gl.TEXTURE_2D, light.tex)
    gl.generateMipmap(gl.TEXTURE_2D)
    // the evened picture
    pic.key = key
    this.pEven.use().i1('uSrc', 0).i1('uLight', 1).f1('uFlip', flip ? 1 : 0).f1('uEven', clamp(num(this.inputs, 'even', 0.6), 0, 1))
    gl.uniformMatrix3fv(this.pEven.u('uH'), false, H)
    this.g.bind(0, src)
    this.g.bind(1, light.tex)
    this.g.draw(pic.Ffbo, fw, fh)
    gl.bindTexture(gl.TEXTURE_2D, pic.F)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.bindTexture(gl.TEXTURE_2D, null)
    // the field
    const gw = pic.grad.w, gh = pic.grad.h
    this.pGrad.use().i1('uPic', 0).f1('uLod', Math.max(0, Math.log2(fw / gw))).f2('uTx', 1 / gw, 1 / gh)
    this.g.bind(0, pic.F)
    this.g.draw(pic.grad.fbo, gw, gh)
    this.pTensor.use().i1('uGrad', 0).f2('uTx', 1 / gw, 1 / gh)
    this.g.bind(0, pic.grad.tex)
    this.g.draw(pic.field.fbo, gw, gh)
    // (its mipmaps : the flow reads it at a level as coarse as its travel needs)
    gl.bindTexture(gl.TEXTURE_2D, pic.field.tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.bindTexture(gl.TEXTURE_2D, null)
    this.g.done(2)
    return pic
  }

  private mipTarget(w: number, h: number): Target {
    const gl = this.g.gl
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    const levels = Math.floor(Math.log2(Math.max(w, h))) + 1
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, w, h)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindTexture(gl.TEXTURE_2D, null)
    const fbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { tex, fbo, w, h }
  }

  private freePic(p: Pic | null): void {
    if (!p) return
    this.g.gl.deleteFramebuffer(p.Ffbo)
    this.g.gl.deleteTexture(p.F)
    this.g.freeTarget(p.light)
    this.g.freeTarget(p.field)
    this.g.freeTarget(p.grad)
  }

  /** A decoded picture onto the GL : uploaded, made, its upload freed. */
  private takeDecoded(): void {
    const d = this.decoded
    if (!d || !this.pLight.ok || !this.pEven.ok || !this.pGrad.ok || !this.pTensor.ok) return
    this.decoded = null
    if (d.tok !== this.loadTok) { this.closeDecoded(d); return }
    const sw = d.bmp.width, sh = d.bmp.height
    if (d.bands) {
      // a big one : its texture made now, the rows sent up a few bands a frame
      this.dropUpload()
      const gl = this.g.gl
      const raw = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, raw)
      // (larger than it is kept at : mipmapped, so the scaling down reads it smoothly)
      const levels = Math.max(sw, sh) > MAX_SIDE ? Math.floor(Math.log2(Math.max(sw, sh))) + 1 : 1
      gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, sw, sh)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.bindTexture(gl.TEXTURE_2D, null)
      d.bmp.close()
      this.upload = { raw, w: sw, h: sh, bands: d.bands, next: 0, y: 0, key: d.key, tok: d.tok, mips: levels > 1, fresh: true }
      return
    }
    const made = this.makeFrom(d.bmp, sw, sh, d.key)
    if (!d.keep) d.bmp.close()
    if (!made) return
    this.adopt(made)
  }

  /** A big picture's next bands up (UPLOAD_MS a frame, one band at least); the
   *  picture made from it the frame after its last band. */
  private stepUpload(): void {
    const u = this.upload
    if (!u) return
    if (u.tok !== this.loadTok) { this.dropUpload(); return }
    if (u.fresh) { u.fresh = false; return }
    const gl = this.g.gl
    if (u.next >= u.bands.length) {
      if (u.mips) {
        // (its mipmaps a frame of their own, the picture made the next)
        gl.bindTexture(gl.TEXTURE_2D, u.raw)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.bindTexture(gl.TEXTURE_2D, null)
        u.mips = false
        return
      }
      this.upload = null
      const made = this.build(u.raw, u.w, u.h, true, null, u.key, FIELD_SIDE)
      gl.deleteTexture(u.raw)
      if (made) this.adopt(made)
      return
    }
    const t0 = performance.now()
    gl.bindTexture(gl.TEXTURE_2D, u.raw)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    while (u.next < u.bands.length) {
      const b = u.bands[u.next++]
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, u.y, b.width, b.height, gl.RGBA, gl.UNSIGNED_BYTE, b)
      u.y += b.height
      b.close()
      if (performance.now() - t0 > UPLOAD_MS) break
    }
    gl.bindTexture(gl.TEXTURE_2D, null)
  }

  private dropUpload(): void {
    const u = this.upload
    if (!u) return
    this.upload = null
    for (let i = u.next; i < u.bands.length; i++) u.bands[i].close()
    if (glGeneration() === this.gen) this.g.gl.deleteTexture(u.raw)
  }

  private closeDecoded(d: Decoded): void {
    if (!d.keep) d.bmp.close()
    for (const b of d.bands ?? []) b.close()
  }

  private dropDecoded(): void {
    if (this.decoded) this.closeDecoded(this.decoded)
    this.decoded = null
  }

  /** A picture made from pixels (a decoded file, or the made-up surface). */
  private makeFrom(px: ImageBitmap | Uint8Array, sw: number, sh: number, key: string): Pic | null {
    const gl = this.g.gl
    const raw = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, raw)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    if (px instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, px)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, px)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindTexture(gl.TEXTURE_2D, null)
    const made = this.build(raw, sw, sh, true, null, key, FIELD_SIDE)
    gl.deleteTexture(raw)
    return made
  }

  /** With nothing made yet, something to show THIS frame : the sample if it is
   *  decoded (the very picture wanted, or a stand-in while a file loads), else a
   *  surface made on the spot. The wanted picture fades in over it when it comes. */
  private placeholder(want: { key: string; sample?: string }): void {
    if (this.cur || !this.pLight.ok || !this.pEven.ok || !this.pGrad.ok || !this.pTensor.ok) return
    const id = want.sample ?? this.sampleId()
    const b = sampleBitmap(id).bmp
    let made: Pic | null
    if (b) {
      const key = 'sample:' + id
      made = this.makeFrom(b, b.width, b.height, key)
      if (made && want.key === key) {
        // it IS the picture wanted : the load under way is not needed
        this.loadTok++
        this.dropDecoded()
        this.dropUpload()
        this.wantKey = key
      }
    } else {
      made = this.makeFrom(proceduralSurface(), 256, 256, 'made')
    }
    if (made) this.adopt(made)
  }

  private adopt(made: Pic): void {
    // the one showing fades out under the new one
    if (this.cur) {
      this.freePic(this.prev)
      this.prev = this.cur
      this.fade = 0
    } else {
      this.fade = 1
    }
    this.cur = made
    this.cornerKey = JSON.stringify(this.corners()) + '|' + num(this.inputs, 'even', 0.6).toFixed(2)
    this.pendKey = this.cornerKey
  }

  // ── the frame ───────────────────────────────────────────────────────────────

  render(targetFbo: WebGLFramebuffer, clockSec: number): void {
    if (this.gone || glGeneration() !== this.gen) return
    const gl = this.g.gl
    const I = this.inputs
    const dt = this.clock.tick(clockSec)
    this.t += dt
    const drift = clamp(num(I, 'drift', 0.5), 0, 1) * 2

    // the picture : a live layer, or the bank (or a sample)
    const readLayer = Math.round(num(I, 'read', 0)) === 1 && !!this.side
    let pic: Pic | null
    if (readLayer) {
      pic = this.buildLive()
    } else {
      // the bank : CHANGE EVERY steps it by itself (held while DRIFT is 0)
      const every = num(I, 'every', 0)
      if (every > 0 && drift > 0 && (this.path ? 1 + this.files.length : 0) > 1) {
        this.everyClock += dt
        if (this.everyClock >= every) { this.everyClock = 0; this.bankStep++ }
      }
      const want = this.wanted()
      if (want.key !== this.wantKey && !this.failed.has(want.key)) this.requestLoad(want.key, want.url, want.sample)
      this.takeDecoded()
      this.stepUpload()
      this.placeholder(want)
      // EVEN or the corners changed : the picture is made again from its file,
      // once they have held still for a moment (not on every step of a drag)
      const ck = JSON.stringify(this.corners()) + '|' + num(I, 'even', 0.6).toFixed(2)
      if (this.cur && ck !== this.cornerKey) {
        if (ck !== this.pendKey) { this.pendKey = ck; this.pendAt = this.wall() }
        else if (this.wall() - this.pendAt > 0.3) {
          this.cornerKey = ck
          this.failed.delete(this.cur.key)
          this.wantKey = ''
        }
      }
      this.fadeSec = Math.max(0, num(I, 'fade', 1.5))
      if (this.fade < 1) {
        this.fade = this.fadeSec > 0 ? Math.min(1, this.fade + dt / this.fadeSec) : 1
        if (this.fade >= 1) { this.freePic(this.prev); this.prev = null }
      }
      pic = this.cur
    }
    if (!pic || !this.pMain.ok) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo)
      gl.viewport(0, 0, this.w, this.h)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return
    }

    const fa = domeFill() > 0 ? 1 : this.w / Math.max(1, this.h)
    this.buildDraw(fa)
    const centres = this.travel(dt, drift)

    if (!readLayer && this.prev && this.fade < 1) {
      this.drawMain(targetFbo, this.prev, centres, fa, 1)
      this.drawMain(targetFbo, pic, centres, fa, this.fade)
    } else {
      this.drawMain(targetFbo, pic, centres, fa, 1)
    }
    this.g.done(3)
  }

  /** A layer read live : made every frame at the composition's size. */
  private buildLive(): Pic | null {
    const fieldSide = FIELD_SIDE_LIVE
    if (this.live && (this.liveRaw?.w !== this.w || this.liveRaw?.h !== this.h)) { this.freePic(this.live); this.live = null }
    this.live = this.build(this.side!, this.w, this.h, false, this.live, 'live', fieldSide)
    this.liveRaw = { w: this.w, h: this.h }
    return this.live
  }

  /** The window's centre (picture uv) this frame : before and after a hop, and the mix. */
  private travel(dt: number, drift: number): { c0: [number, number]; c1: [number, number]; mix: number; size: number } {
    const I = this.inputs
    const mode = Math.round(num(I, 'travel', TR_WANDER))
    const pace = clamp(num(I, 'pace', 0.3), 0, 1)
    const head = num(I, 'heading', 0.6)
    const hx = Math.cos(head), hy = Math.sin(head)
    const base: [number, number] = [clamp(num(I, 'winX', 0.5), 0, 1), clamp(num(I, 'winY', 0.5), 0, 1)]
    const speed = pace * 0.04 * drift
    this.trPhase += dt * speed
    this.trWander += dt * pace * 0.12 * drift
    // the window breathes
    this.breathePhase += dt * 0.11
    const breathe = clamp(num(I, 'breathe', 0), 0, 1) * Math.min(1, drift)
    const size = clamp(num(I, 'size', 0.25), 0.005, 1) * (1 + 0.45 * breathe * Math.sin(this.breathePhase * Math.PI * 2))
    let c: [number, number] = [...base]
    if (mode === TR_DRIFT) {
      c = [base[0] + hx * this.trPhase, base[1] + hy * this.trPhase]
      // folded back into the picture (it bounces off the edges)
      c = [1 - Math.abs(fract(c[0] * 0.5) * 2 - 1), 1 - Math.abs(fract(c[1] * 0.5) * 2 - 1)]
    } else if (mode === TR_WANDER) {
      const a = 0.32 * Math.min(1, drift)
      c = [base[0] + a * vnoise(this.trWander, 3.1) * 0.7 + a * 0.3 * vnoise(this.trWander * 2.3, 9.7), base[1] + a * vnoise(this.trWander, 17.3) * 0.7 + a * 0.3 * vnoise(this.trWander * 2.1, 5.9)]
    } else if (mode === TR_SWEEP) {
      const s = Math.sin(this.trPhase * Math.PI * 2 * 0.8) * 0.4 * Math.min(1, drift)
      c = [base[0] + hx * s, base[1] + hy * s]
    }
    // HOP : jumps to another place, now and then, crossfaded
    let c0 = c, c1 = c, mix = 0
    if (mode === TR_HOP) {
      const sync = clamp(Math.round(num(I, 'sync', 0)), 0, HOP_BEATS.length - 1)
      let fire = false
      if (drift > 0) {
        if (sync > 0) {
          this.beats += (dt * tempoBpm()) / 60
          const n = Math.floor(this.beats / HOP_BEATS[sync])
          if (n !== this.hopCount) { this.hopCount = n; fire = true }
        } else {
          this.hopClock += dt
          if (this.hopClock >= Math.max(0.1, num(I, 'hop', 4))) { this.hopClock = 0; fire = true }
        }
      }
      if (fire) {
        this.hopFrom = [...this.hopOffset]
        const r = 0.45 * Math.min(1, drift)
        this.hopTo = [(Math.random() * 2 - 1) * r, (Math.random() * 2 - 1) * r]
        this.hopOffset = this.hopTo
        this.hopMix = 0
      }
      const period = sync > 0 ? (HOP_BEATS[sync] * 60) / Math.max(20, tempoBpm()) : Math.max(0.1, num(I, 'hop', 4))
      const xf = Math.min(1.2, period * 0.35)
      if (this.hopMix < 1) this.hopMix = xf > 0 ? Math.min(1, this.hopMix + dt / xf) : 1
      c0 = [base[0] + this.hopFrom[0], base[1] + this.hopFrom[1]]
      c1 = [base[0] + this.hopTo[0], base[1] + this.hopTo[1]]
      mix = this.hopMix
    }
    return { c0, c1, mix, size }
  }

  private drawMain(targetFbo: WebGLFramebuffer, pic: Pic, tv: { c0: [number, number]; c1: [number, number]; mix: number; size: number }, fa: number, alpha: number): void {
    const gl = this.g.gl
    const I = this.inputs
    const fill = clamp(Math.round(num(I, 'fill', FILL_WEAVE)), 0, 4)
    const units = pic.units
    // (the window never larger than the picture : shown as the view, it is the frame's shape)
    const S = Math.min(tv.size, fill === FILL_VIEW ? Math.min(units[0] / fa, units[1]) : Math.min(units[0], units[1]))
    // keep the window (and the patches round it) inside the picture
    const inside = (c: [number, number]): [number, number] => {
      const mx = Math.min(0.5, (S * (fill === FILL_VIEW ? fa : 1) * 0.5) / units[0])
      const my = Math.min(0.5, (S * 0.5) / units[1])
      return [clamp(c[0], mx, 1 - mx), clamp(c[1], my, 1 - my)]
    }
    const c0 = inside(tv.c0), c1 = inside(tv.c1)
    const tile = clamp(num(I, 'tile', 0.5), 0.03, 4)
    // picture units a frame height shows, and the mip level it reads
    const Z = fill === FILL_VIEW ? S : S / tile
    const texPerUnit = Math.min(pic.fw, pic.fh)
    const lod = Math.max(0, Math.log2(Math.max(1e-6, (Z * texPerUnit) / Math.max(1, this.h))) - 0.35)
    const meanLod = Math.max(0, Math.log2(Math.max(1, S * texPerUnit)))
    const drift = clamp(num(I, 'drift', 0.5), 0, 1) * 2
    const la = num(I, 'lightAngle', 2.36) + this.lightPhaseNow(drift)
    const lh = clamp(num(I, 'lightHeight', 0.6), 0.05, 1.5)
    const L = [Math.cos(la) * Math.cos(lh), Math.sin(la) * Math.cos(lh), Math.sin(lh)]
    const flow = clamp(num(I, 'flow', 0.5), 0, 1)
    const arrows = clamp(num(I, 'arrows', 1), 0, 1)
    const head = num(I, 'heading', 0.6)
    const show = clamp(Math.round(num(I, 'show', 0)), 0, 3)
    const flowOn = (flow > 0 || (arrows > 0 && this.strokes().some((s) => s.kind === LOG_ARROW && s.ev.length >= 4))) && num(I, 'speed', 0.3) > 0
    const p = this.pMain.use()
    p.i1('uPic', 0).i1('uField', 1).i1('uDraw', 2)
    p.f1('uFa', fa).f2('uUnits', units[0], units[1]).f1('uLod', lod).f1('uMeanLod', meanLod)
    // the field read with about 4 texels a frame height (a texel = 1/4 of the frame)
    const fieldPerFrame = (Z * pic.field.h) / units[1]
    const fieldLod = Math.max(0, Math.min(Math.log2(Math.max(pic.field.w, pic.field.h)), Math.log2(Math.max(1, fieldPerFrame / 4))))
    p.f1('uFieldLod', fieldLod).f1('uFieldTx', Math.pow(2, fieldLod) / pic.field.w)
    p.i1('uFill', fill).f1('uS', S).f2('uC0', c0[0], c0[1]).f2('uC1', c1[0], c1[1]).f1('uCMix', tv.mix)
    p.f1('uTile', tile).f1('uSpread', clamp(num(I, 'spread', 0.6), 0, 4)).f1('uTurn', clamp(num(I, 'turn', 0.15), 0, 1))
    p.f1('uSeed', num(I, 'seed', 1) * 0.6180339 + this.seedOffset * 1.7).f1('uLife', clamp(num(I, 'life', 4), 0.2, 60)).f1('uDens', clamp(num(I, 'density', 1), 0.3, 4))
    p.f1('uT', this.t)
    p.f1('uFlowOn', flowOn ? 1 : 0).f1('uAlong', clamp(num(I, 'along', 0.6), 0, 1) * flow).f1('uDown', clamp(num(I, 'downhill', 0.3), 0, 1) * flow).f1('uSwirl', clamp(num(I, 'swirl', 0.2), 0, 1) * flow)
    p.f1('uEddy', clamp(num(I, 'eddy', 0.35), 0.03, 2)).f1('uSpeed', clamp(num(I, 'speed', 0.3), 0, 1) * 0.035).f1('uLoop', clamp(num(I, 'loop', 6), 0.5, 30))
    p.f1('uEvolve', clamp(num(I, 'evolve', 0.3), 0, 1)).f1('uSwirlT', this.swirlT)
    p.f2('uHead', Math.cos(head), Math.sin(head)).f1('uArrows', arrows).f1('uHasPaint', this.hasPaint ? 1 : 0).f1('uInvert', num(I, 'invert', 0) >= 0.5 ? 1 : 0)
    p.i1('uKey', clamp(Math.round(num(I, 'mask', 0)), 0, 2))
    p.f1('uRelief', clamp(num(I, 'relief', 0.3), 0, 1)).f3('uLight', L[0], L[1], L[2])
    p.f1('uSat', clamp(num(I, 'saturation', 1), 0, 2)).f1('uGain', clamp(num(I, 'brightness', 1), 0, 3)).f1('uContrast', clamp(num(I, 'contrast', 1), 0, 3))
    p.i1('uShow', show)
    this.g.bind(0, pic.F)
    this.g.bind(1, pic.field.tex)
    this.g.bind(2, this.drawTex)
    if (alpha < 1) {
      gl.enable(gl.BLEND)
      gl.blendColor(0, 0, 0, alpha)
      gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA)
    }
    this.g.draw(targetFbo, this.w, this.h)
    if (alpha < 1) gl.disable(gl.BLEND)
  }

  private lightClock = -1
  /** The light's turn so far (advanced once a frame, whatever the draws). */
  private lightPhaseNow(drift: number): number {
    if (this.lightClock !== this.t) {
      const dt = this.lightClock < 0 ? 0 : Math.max(0, this.t - this.lightClock)
      this.lightClock = this.t
      this.lightPhase += dt * clamp(num(this.inputs, 'orbit', 0.15), 0, 1) * 0.6 * drift
      this.swirlT += dt * clamp(num(this.inputs, 'evolve', 0.3), 0, 1) * 0.08 * drift
    }
    return this.lightPhase
  }

  dispose(): void {
    if (this.gone) return
    this.gone = true
    this.loadTok++
    this.dropDecoded()
    this.dropUpload()
    if (glGeneration() === this.gen) {
      this.freePic(this.cur)
      this.freePic(this.prev)
      this.freePic(this.live)
      this.g.gl.deleteTexture(this.drawTex)
      this.g.dispose()
    }
    this.cur = this.prev = this.live = null
  }
}
