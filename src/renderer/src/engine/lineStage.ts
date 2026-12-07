// lineStage : the shared 3D line renderer of the line sources (Hyperspace,
// Folding Chain). An orbit camera, a batch of 3D segments drawn as anti-aliased
// screen-space capsules (one instance of a 4-vertex strip per segment), and the
// finishing they share : a glowing LINE look (added light) or a lit TUBE look
// (depth-tested cylinders with an ink outline), a wide glow (a quarter-size blur),
// trails (a decaying half-float memory), the picture of another layer coloring
// the lines, and the lines laid over the ground in straight alpha.
//
// - Widths are pixels at 1080 rows, scaled with the frame's height and never
//   under one pixel, anti-aliased over one pixel : the same lines on a 1080p
//   screen and on the 4096 dome master (crisp there, not blown up).
// - Segments meet with flat ends inside a polyline (an added glow must not pile up
//   into a bright bead at every joint); the true ends (a vertex, the chain's ends)
//   are round.
// - Under the full dome's FILL the view is kept square (round stays round) : the
//   sources stand their object back so it sits in the middle, clear of the rim.
// - Own VAO, own buffer (bufferSubData into a buffer that only grows), and every
//   cache rebuilt by its engine after a GPU reset (EngineGL lives per instance).

import { EngineGL, type Prog, type Target } from './organicGL'

export type V3 = [number, number, number]

/** An orbit camera round the origin : right, up, back and the eye, world units. */
export interface Cam {
  eye: V3
  r: V3
  u: V3
  b: V3
  /** focal length, in frame heights */
  f: number
  /** keep the view square (the dome's fill) */
  square: boolean
}

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

/** The camera at `dist` from the origin, turned `yaw` round the vertical and
 *  raised `pitch` (radians, kept short of straight up or down). */
export function orbitCam(yaw: number, pitch: number, dist: number, f: number, square: boolean): Cam {
  const p = Math.max(-1.45, Math.min(1.45, pitch))
  const eye: V3 = [dist * Math.cos(p) * Math.sin(yaw), dist * Math.sin(p), dist * Math.cos(p) * Math.cos(yaw)]
  const fw = norm([-eye[0], -eye[1], -eye[2]])
  const r = norm(cross(fw, [0, 1, 0]))
  const u = cross(r, fw)
  return { eye, r, u, b: [-fw[0], -fw[1], -fw[2]], f, square }
}

/** Project a world point to frame pixels (y up) and its depth; null behind the eye. */
export function projectPx(c: Cam, w: number, h: number, x: number, y: number, z: number): [number, number, number] | null {
  const vx = x - c.eye[0], vy = y - c.eye[1], vz = z - c.eye[2]
  const sx = vx * c.r[0] + vy * c.r[1] + vz * c.r[2]
  const sy = vx * c.u[0] + vy * c.u[1] + vz * c.u[2]
  const d = -(vx * c.b[0] + vy * c.b[1] + vz * c.b[2])
  if (d < 1e-3) return null
  const px = (sx * c.f) / d, py = (sy * c.f) / d
  return [((c.square ? px : (px * h) / w) + 0.5) * w, (py + 0.5) * h, d]
}

/** A palette : evenly spaced stops, read with wrap or clamp. */
export type Palette = readonly (readonly [number, number, number])[]
export function paletteAt(p: Palette, t: number, wrap = false): [number, number, number] {
  const n = p.length
  if (n === 1) return [p[0][0], p[0][1], p[0][2]]
  let x = wrap ? ((t % 1) + 1) % 1 * n : Math.max(0, Math.min(1, t)) * (n - 1)
  const i = Math.floor(x)
  x -= i
  const a = p[i % n], b = p[wrap ? (i + 1) % n : Math.min(n - 1, i + 1)]
  return [a[0] + (b[0] - a[0]) * x, a[1] + (b[1] - a[1]) * x, a[2] + (b[2] - a[2]) * x]
}

/** Turn a color round the hue wheel by `t` turns (a cheap rotation about grey). */
export function hueTurn(c: [number, number, number], t: number): [number, number, number] {
  if (Math.abs(t) < 1e-4) return c
  const a = t * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a)
  const k = 1 / 3, sq = Math.sqrt(k)
  const m0 = cs + (1 - cs) * k, m1 = k * (1 - cs) - sq * sn, m2 = k * (1 - cs) + sq * sn
  return [
    Math.max(0, c[0] * m0 + c[1] * m1 + c[2] * m2),
    Math.max(0, c[0] * m2 + c[1] * m0 + c[2] * m1),
    Math.max(0, c[0] * m1 + c[1] * m2 + c[2] * m0)
  ]
}

const SEG_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aA;   // end 0 (world), its brightness
layout(location = 1) in vec4 aB;   // end 1 (world), its brightness
layout(location = 2) in vec4 aC;   // end 0's color, the width (x the base width)
layout(location = 3) in vec4 aD;   // end 1's color, round ends (1 : start, 2 : end)
uniform vec3 uEye, uRight, uUp, uBack;
uniform float uF;
uniform vec2 uRes;
uniform int uSquare;
uniform float uW;        // the base half-width, pixels
uniform float uPersp;    // 0 : every line as wide; 1 : wider near, thinner far
uniform float uRefD;     // the depth where a line has its base width
uniform float uHaloK;    // the near glow's reach, in half-widths (0 : none)
uniform float uFade;     // the far side dims (0 : none)
uniform float uNear, uFar;
uniform float uOutline;  // the tube's ink outline, pixels
uniform highp int uTube;       // 1 : lit tubes (their joints tucked), 0 : lines
out vec2 vL;
out float vLen, vRad;
flat out int vCaps;
out vec3 vC0, vC1;
out float vB0, vB1;
out float vZ;
vec3 toView(vec3 p) { vec3 v = p - uEye; return vec3(dot(v, uRight), dot(v, uUp), dot(v, uBack)); }
vec2 toPx(vec3 v) {
  vec2 s = v.xy * uF / max(-v.z, 1e-4);
  return (vec2(uSquare == 1 ? s.x : s.x * uRes.y / uRes.x, s.y) + 0.5) * uRes;
}
void main() {
  vec3 v0 = toView(aA.xyz), v1 = toView(aB.xyz);
  float d0 = -v0.z, d1 = -v1.z;
  float zn = 0.02;
  if (d0 < zn && d1 < zn) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // a segment crossing the eye's plane is cut at it
  if (d0 < zn) v0 = mix(v0, v1, (zn - d0) / (d1 - d0));
  if (d1 < zn) v1 = mix(v1, v0, (zn - d1) / (d0 - d1));
  d0 = -v0.z; d1 = -v1.z;
  vec2 p0 = toPx(v0), p1 = toPx(v1);
  float dm = 0.5 * (d0 + d1);
  float rad = uW * aC.w * mix(1.0, clamp(uRefD / dm, 0.25, 4.0), uPersp);
  // never wider than 3 % of the frame's height : a tube seen from close up keeps the
  // fill (and the GPU) in bounds (the chain's knot at zoom 3 filled the dome with
  // tubes 200 px wide, every layer of them shaded)
  rad = min(rad, uRes.y * 0.03 * max(1.0, aC.w));
  float b0 = aA.w, b1 = aB.w;
  if (rad < 0.5) { b0 *= rad / 0.5; b1 *= rad / 0.5; rad = 0.5; }
  // the far side dims : by depth past the reference
  float f0 = 1.0 - uFade * clamp((d0 - uNear) / max(uFar - uNear, 1e-3), 0.0, 1.0);
  float f1 = 1.0 - uFade * clamp((d1 - uNear) / max(uFar - uNear, 1e-3), 0.0, 1.0);
  vec2 sg = p1 - p0;
  float L = length(sg);
  vec2 dir = L > 1e-3 ? sg / L : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float ex = rad * max(1.0, uHaloK) + uOutline + 1.0;
  // along the segment the quad reaches past an end only as far as that end needs :
  // a round end (and every joint of a tube : round, the depth test sorting the
  // overlap) its whole reach, a joint inside a line a pixel (lines meet flat, so an
  // added glow never piles up at a joint). Callers keep tube pieces long next to
  // their width (the Folding Chain thins its curve's steps for fat tubes).
  int caps = int(aD.w + 0.5);
  float e0 = uTube == 1 || (caps & 1) == 1 ? ex : 1.0, e1 = uTube == 1 || (caps & 2) == 2 ? ex : 1.0;
  int vid = gl_VertexID;
  float a = (vid & 1) == 0 ? -e0 : L + e1;
  float b = (vid & 2) == 0 ? -ex : ex;
  vec2 px = p0 + dir * a + nrm * b;
  vL = vec2(a, b);
  vLen = L;
  vRad = rad;
  vCaps = int(aD.w + 0.5);
  vC0 = aC.rgb; vC1 = aD.rgb;
  vB0 = b0 * f0; vB1 = b1 * f1;
  float t = clamp(a / max(L, 1e-4), 0.0, 1.0);
  vZ = clamp((mix(d0, d1, t) - uNear) / max(uFar - uNear, 1e-3), 0.0, 1.0);
  gl_Position = vec4(px / uRes * 2.0 - 1.0, vZ * 2.0 - 1.0, 1.0);
}`

const SEG_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vL;
in float vLen, vRad;
flat in int vCaps;
in vec3 vC0, vC1;
in float vB0, vB1;
in float vZ;
uniform highp int uTube;
uniform float uHalo;     // the near glow's strength
uniform float uHaloK;
uniform float uOutline;
uniform vec3 uInk;       // the tube's outline
uniform float uSide;     // the other layer's colors on the lines
uniform sampler2D uSideTex;
uniform vec2 uRes;
uniform float uDepthK;   // the tube's roundness in depth
out vec4 o;
void main() {
  float x = vL.x, y = vL.y;
  float t = clamp(x / max(vLen, 1e-4), 0.0, 1.0);
  // (a tube is round at every joint : the depth test hides the overlap)
  bool r0 = uTube == 1 || (vCaps & 1) == 1, r1 = uTube == 1 || (vCaps & 2) == 2;
  // distance : across inside the segment; past a round end, to the end point;
  // past a flat end, across only, cut off at the end (a joint)
  float along = 0.0, cut = 1.0;
  if (x < 0.0) { if (r0) along = -x; else cut = clamp(x + 0.5, 0.0, 1.0); }
  else if (x > vLen) { if (r1) along = x - vLen; else cut = clamp(vLen - x + 0.5, 0.0, 1.0); }
  float d = length(vec2(along, y));
  vec3 col = mix(vC0, vC1, t) * mix(vB0, vB1, t);
  if (uSide > 0.0) {
    vec3 s = texture(uSideTex, gl_FragCoord.xy / uRes).rgb;
    float lum = max(dot(mix(vC0, vC1, t), vec3(0.3333)), 0.05);
    col = mix(col, s * 1.4 * mix(vB0, vB1, t) * (0.5 + 0.5 * min(1.0, lum * 2.0)), uSide);
  }
  if (uTube == 0) {
    float core = clamp(vRad - d + 0.5, 0.0, 1.0);
    float q = d / max(vRad * uHaloK * 0.5, 1e-3);
    float halo = uHaloK > 0.0 ? uHalo * 0.22 * exp(-q * q) : 0.0;
    float k = (core + halo) * cut;
    if (k < 1e-4) discard;
    gl_FragDepth = vZ;
    o = vec4(col * k, core * cut);
  } else {
    float R = vRad + uOutline;
    float cov = clamp(R - d + 0.5, 0.0, 1.0) * cut;
    if (cov < 0.5) discard;
    float s = clamp(y / vRad, -1.0, 1.0);
    float n = sqrt(max(0.0, 1.0 - s * s));
    // lit from the upper left, in front : a diffuse round body, a soft sheen
    vec3 N = vec3(0.0, s, n);
    float diff = 0.28 + 0.72 * max(0.0, dot(N, normalize(vec3(-0.3, 0.55, 0.78))));
    float spec = pow(max(0.0, dot(N, normalize(vec3(-0.2, 0.45, 0.87)))), 24.0);
    // (a tube's own color brightened at most 1.4 times : past that it reads as white)
    float bt = mix(vB0, vB1, t);
    vec3 c = col * (min(bt, 1.4) / max(bt, 1e-4)) * diff * 0.85 + vec3(spec) * 0.4 * min(bt, 1.4);
    // the outline runs along the sides only : no ring at every joint of the curve
    float rim = smoothstep(vRad - 0.25, vRad + 0.75, abs(y));
    c = mix(c, uInk, rim);
    gl_FragDepth = clamp(vZ - n * uDepthK, 0.0, 1.0);
    o = vec4(c, 1.0);
  }
}`

// faces : flat translucent triangles under the lines
const TRI_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aP;
layout(location = 1) in vec4 aC;
uniform vec3 uEye, uRight, uUp, uBack;
uniform float uF;
uniform vec2 uRes;
uniform int uSquare;
uniform float uFade, uNear, uFar;
out vec4 vC;
void main() {
  vec3 v = aP - uEye;
  vec3 q = vec3(dot(v, uRight), dot(v, uUp), dot(v, uBack));
  float d = max(-q.z, 0.02);
  vec2 s = q.xy * uF / d;
  vec2 px = (vec2(uSquare == 1 ? s.x : s.x * uRes.y / uRes.x, s.y) + 0.5) * uRes;
  float z = clamp((d - uNear) / max(uFar - uNear, 1e-3), 0.0, 1.0);
  vC = aC * (1.0 - uFade * z);
  gl_Position = vec4(px / uRes * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
  if (-q.z < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`
const TRI_FS = `#version 300 es
precision highp float;
in vec4 vC;
out vec4 o;
void main() { o = vec4(vC.rgb * vC.a, vC.a * 0.5); }`

// quarter-size glow : a box-filtered copy, then a wide two-pass blur
const DOWN_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uTexel;
in vec2 vUV;
out vec4 o;
void main() {
  vec4 s = texture(uSrc, vUV + uTexel * vec2(-1.0, -1.0)) + texture(uSrc, vUV + uTexel * vec2(1.0, -1.0))
         + texture(uSrc, vUV + uTexel * vec2(-1.0, 1.0)) + texture(uSrc, vUV + uTexel * vec2(1.0, 1.0));
  o = s * 0.25;
}`
const BLUR_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uStep;
in vec2 vUV;
out vec4 o;
void main() {
  vec4 s = texture(uSrc, vUV) * 0.2270270;
  s += (texture(uSrc, vUV + uStep * 1.3846154) + texture(uSrc, vUV - uStep * 1.3846154)) * 0.3162162;
  s += (texture(uSrc, vUV + uStep * 3.2307692) + texture(uSrc, vUV - uStep * 3.2307692)) * 0.0702703;
  o = s;
}`
// trails : the memory fades, the new lines are added
const TRAIL_FS = `#version 300 es
precision highp float;
uniform sampler2D uOld, uNew;
uniform float uKeep;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 a = texelFetch(uOld, p, 0) * uKeep;
  vec4 b = texelFetch(uNew, p, 0);
  // the brighter of the fading memory and the new lines, never their sum : a trail
  // like a phosphor's, that cannot pile up into a white screen however long it is
  // (summed, a trail of 0.98 held 50 copies : the dome gate's heaviest settings went
  // white). The last half level goes : no ghost that never leaves the 8-bit picture.
  o.rgb = max(max(a.rgb - vec3(0.5 / 255.0), vec3(0.0)), b.rgb);
  o.a = max(a.a - 0.5 / 255.0, b.a);
}`
const SHOW_FS = `#version 300 es
precision highp float;
uniform sampler2D uLine, uBloom;
uniform float uGlow, uGain;
uniform vec4 uGround;
uniform int uHasBloom;
in vec2 vUV;
out vec4 o;
vec3 soft(vec3 c) {
  // linear to 0.8, then rolled off toward 1 : bright crossings glow, never clip hard
  return mix(c, 0.8 + 0.2 * (1.0 - exp(-(c - 0.8) / 0.2)), step(0.8, c));
}
void main() {
  vec4 L = texelFetch(uLine, ivec2(gl_FragCoord.xy), 0);
  vec3 c = L.rgb * uGain;
  c = soft(max(c, vec3(0.0)));
  // the wide glow lights the dark round the lines, never pushes a lit field to white
  // (screened over it : a knot that fills the frame keeps its shapes)
  if (uHasBloom == 1) c += texture(uBloom, vUV).rgb * uGlow * 1.6 * (1.0 - min(c, vec3(1.0)));
  float a = clamp(max(L.a, max(c.r, max(c.g, c.b))), 0.0, 1.0);
  // straight alpha : the light over the ground, divided back out (no dark fringe
  // on a transparent ground)
  vec3 lit = a > 0.0 ? c / a : vec3(0.0);
  float ao = a + uGround.a * (1.0 - a);
  vec3 rgb = (lit * a + uGround.rgb * uGround.a * (1.0 - a)) / max(ao, 1e-4);
  o = vec4(clamp(rgb, 0.0, 1.0), ao);
}`

export const SEG_FLOATS = 16

export interface StageLook {
  /** 0 : glowing lines (added light), 1 : lit tubes */
  tube: boolean
  /** base half-width, pixels at 1080 rows */
  width: number
  /** 0..1 : wider near, thinner far */
  persp: number
  /** the depth where lines have their base width, and the near / far of the fade */
  refD: number
  near: number
  far: number
  fade: number
  /** the near glow round each line (0..1) and the wide glow (0..1) */
  halo: number
  glow: number
  /** 0..1 : trails (0 : none) */
  trail: number
  /** 0..1 : the other layer's colors on the lines */
  side: number
  ground: readonly number[]
  ink: V3
  gain: number
}

export class LineStage {
  private vao: WebGLVertexArrayObject
  private buf: WebGLBuffer
  private cap = 0
  data: Float32Array
  count = 0
  private seg: Prog
  private down: Prog
  private blur: Prog
  private trailP: Prog
  private show: Prog
  private line: Target | null = null
  private depth: WebGLRenderbuffer | null = null
  private mem: [Target, Target] | null = null
  private memLive = false
  private q: [Target, Target] | null = null
  private blankTex: WebGLTexture | null = null
  private side: WebGLTexture | null = null
  private tri: Prog
  private triVao: WebGLVertexArrayObject
  private triBuf: WebGLBuffer
  private triCap = 0
  tris = new Float32Array(7 * 3 * 256)
  triCount = 0 // vertices

  constructor(private g: EngineGL, private w: number, private h: number, initial = 4096) {
    const gl = g.gl
    this.seg = g.prog(SEG_FS, SEG_VS)
    this.down = g.prog(DOWN_FS)
    this.blur = g.prog(BLUR_FS)
    this.trailP = g.prog(TRAIL_FS)
    this.show = g.prog(SHOW_FS)
    this.tri = g.prog(TRI_FS, TRI_VS)
    this.triVao = gl.createVertexArray()!
    this.triBuf = gl.createBuffer()!
    gl.bindVertexArray(this.triVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.triBuf)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12)
    gl.bindVertexArray(null)
    this.vao = gl.createVertexArray()!
    this.buf = gl.createBuffer()!
    this.data = new Float32Array(initial * SEG_FLOATS)
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, SEG_FLOATS * 4, i * 16)
      gl.vertexAttribDivisor(i, 1)
    }
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
  }

  /** Room for `n` more segments (the array only grows). */
  reserve(n: number): void {
    const need = (this.count + n) * SEG_FLOATS
    if (need <= this.data.length) return
    const next = new Float32Array(Math.max(need, this.data.length * 2))
    next.set(this.data.subarray(0, this.count * SEG_FLOATS))
    this.data = next
  }

  begin(): void {
    this.count = 0
    this.triCount = 0
  }

  /** One vertex of a face triangle (three in a row make one) : world, color, alpha. */
  vert(x: number, y: number, z: number, r: number, gg: number, b: number, a: number): void {
    if ((this.triCount + 1) * 7 > this.tris.length) {
      const next = new Float32Array(this.tris.length * 2)
      next.set(this.tris)
      this.tris = next
    }
    const d = this.tris, o = this.triCount * 7
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = r; d[o + 4] = gg; d[o + 5] = b; d[o + 6] = a
    this.triCount++
  }

  /** One segment : its two ends (world), their brightness and colors, its width
   *  (x the base) and round ends (1 : the start, 2 : the end, 3 : both). */
  push(
    x0: number, y0: number, z0: number, b0: number,
    x1: number, y1: number, z1: number, b1: number,
    r0: number, g0: number, bl0: number, wk: number,
    r1: number, g1: number, bl1: number, caps: number
  ): void {
    if ((this.count + 1) * SEG_FLOATS > this.data.length) this.reserve(Math.max(1024, this.count))
    const d = this.data, o = this.count * SEG_FLOATS
    d[o] = x0; d[o + 1] = y0; d[o + 2] = z0; d[o + 3] = b0
    d[o + 4] = x1; d[o + 5] = y1; d[o + 6] = z1; d[o + 7] = b1
    d[o + 8] = r0; d[o + 9] = g0; d[o + 10] = bl0; d[o + 11] = wk
    d[o + 12] = r1; d[o + 13] = g1; d[o + 14] = bl1; d[o + 15] = caps
    this.count++
  }

  feedSide(tex: WebGLTexture | null): void {
    this.side = tex
  }

  private blank(): WebGLTexture {
    if (this.blankTex) return this.blankTex
    const gl = this.g.gl
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.bindTexture(gl.TEXTURE_2D, null)
    this.blankTex = t
    return t
  }

  /** Draw the batch through the camera, then finish it into `target`. */
  render(target: WebGLFramebuffer, cam: Cam, look: StageLook, dt: number): void {
    const g = this.g, gl = g.gl, w = this.w, h = this.h
    if (!this.line) {
      this.line = g.target(w, h, { half: 'rgba', linear: true })
      this.depth = gl.createRenderbuffer()!
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth)
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h)
      gl.bindRenderbuffer(gl.RENDERBUFFER, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.line.fbo)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    }
    // the segments
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    const bytes = this.count * SEG_FLOATS * 4
    if (bytes > this.cap) {
      this.cap = Math.max(bytes, this.data.byteLength)
      gl.bufferData(gl.ARRAY_BUFFER, this.cap, gl.DYNAMIC_DRAW)
    }
    if (this.count) gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * SEG_FLOATS)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)

    const k = h / 1080
    const halfW = Math.max(0.5, look.width * k)
    const haloK = look.tube ? 0 : look.halo > 0.001 ? 3.2 : 0
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.line.fbo)
    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 0)
    gl.clearDepth(1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const side = this.side && look.side > 0.001
    if (this.triCount >= 3) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.triBuf)
      const tb = this.triCount * 28
      if (tb > this.triCap) {
        this.triCap = Math.max(tb, this.tris.byteLength)
        gl.bufferData(gl.ARRAY_BUFFER, this.triCap, gl.DYNAMIC_DRAW)
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.tris, 0, this.triCount * 7)
      gl.bindBuffer(gl.ARRAY_BUFFER, null)
      this.tri.use()
        .f3('uEye', ...cam.eye).f3('uRight', ...cam.r).f3('uUp', ...cam.u).f3('uBack', ...cam.b)
        .f1('uF', cam.f).f2('uRes', w, h).i1('uSquare', cam.square ? 1 : 0)
        .f1('uFade', look.fade).f1('uNear', look.near).f1('uFar', look.far)
      gl.enable(gl.BLEND)
      gl.blendEquation(gl.FUNC_ADD)
      gl.blendFunc(gl.ONE, gl.ONE)
      gl.bindVertexArray(this.triVao)
      gl.drawArrays(gl.TRIANGLES, 0, this.triCount - (this.triCount % 3))
      gl.disable(gl.BLEND)
      gl.bindVertexArray(null)
    }
    this.seg.use()
      .f3('uEye', ...cam.eye).f3('uRight', ...cam.r).f3('uUp', ...cam.u).f3('uBack', ...cam.b)
      .f1('uF', cam.f).f2('uRes', w, h).i1('uSquare', cam.square ? 1 : 0)
      .f1('uW', halfW).f1('uPersp', look.persp).f1('uRefD', look.refD)
      .f1('uHaloK', haloK).f1('uHalo', look.halo).f1('uFade', look.fade)
      .f1('uNear', look.near).f1('uFar', look.far)
      .f1('uOutline', look.tube ? Math.max(0.75, 1.1 * k) : 0)
      .f3('uInk', ...look.ink).i1('uTube', look.tube ? 1 : 0)
      .f1('uSide', side ? look.side : 0).i1('uSideTex', 0)
      .f1('uDepthK', 0.004)
    g.bind(0, side ? this.side : this.blank())
    gl.bindVertexArray(this.vao)
    if (look.tube) {
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LESS)
      gl.depthMask(true)
    } else {
      gl.enable(gl.BLEND)
      gl.blendEquation(gl.FUNC_ADD)
      gl.blendFunc(gl.ONE, gl.ONE)
    }
    if (this.count) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count)
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    gl.bindVertexArray(null)

    // trails
    let shown: Target = this.line
    if (look.trail > 0.001) {
      if (!this.mem) {
        this.mem = [g.target(w, h, { half: 'rgba', linear: true }), g.target(w, h, { half: 'rgba', linear: true })]
        this.memLive = false
      }
      // the memory keeps `trail` of itself over a 60th of a second, whatever the rate
      // (frozen : the memory holds as it is : the pass would still take its last half
      // level off every frame and the trail would fade away under the freeze)
      if (!(this.memLive && dt <= 0)) {
        const keep = this.memLive ? Math.pow(Math.min(0.985, look.trail), Math.max(0, dt) * 60) : 0
        this.trailP.use().i1('uOld', 0).i1('uNew', 1).f1('uKeep', keep)
        g.bind(0, this.mem[0].tex)
        g.bind(1, this.line.tex)
        g.draw(this.mem[1].fbo, w, h)
        this.mem = [this.mem[1], this.mem[0]]
        this.memLive = true
      }
      shown = this.mem[0]
    } else if (this.mem) {
      g.freeTarget(this.mem[0])
      g.freeTarget(this.mem[1])
      this.mem = null
    }

    // the wide glow, at a quarter of the size
    const glow = look.glow > 0.001
    if (glow) {
      const qw = Math.max(8, Math.round(w / 4)), qh = Math.max(8, Math.round(h / 4))
      if (!this.q) this.q = [g.target(qw, qh, { half: 'rgba', linear: true }), g.target(qw, qh, { half: 'rgba', linear: true })]
      this.down.use().i1('uSrc', 0).f2('uTexel', 1 / w, 1 / h)
      g.bind(0, shown.tex)
      g.draw(this.q[0].fbo, qw, qh)
      for (const s of [1, 2.2]) {
        this.blur.use().i1('uSrc', 0).f2('uStep', s / qw, 0)
        g.bind(0, this.q[0].tex)
        g.draw(this.q[1].fbo, qw, qh)
        this.blur.use().i1('uSrc', 0).f2('uStep', 0, s / qh)
        g.bind(0, this.q[1].tex)
        g.draw(this.q[0].fbo, qw, qh)
      }
    }
    const gr = look.ground
    this.show.use().i1('uLine', 0).i1('uBloom', 1).f1('uGlow', look.glow).f1('uGain', look.gain)
      .i1('uHasBloom', glow ? 1 : 0)
      .f4('uGround', gr[0] ?? 0, gr[1] ?? 0, gr[2] ?? 0, gr[3] ?? 1)
    g.bind(0, shown.tex)
    g.bind(1, glow && this.q ? this.q[0].tex : this.blank())
    g.draw(target, w, h)
    g.done(2)
  }

  /** Forget the trails (a new chain, a clear). */
  clearTrails(): void {
    this.memLive = false
  }

  dispose(): void {
    const g = this.g, gl = g.gl
    g.freeTarget(this.line)
    this.line = null
    if (this.depth) gl.deleteRenderbuffer(this.depth)
    this.depth = null
    if (this.mem) { g.freeTarget(this.mem[0]); g.freeTarget(this.mem[1]) }
    this.mem = null
    if (this.q) { g.freeTarget(this.q[0]); g.freeTarget(this.q[1]) }
    this.q = null
    if (this.blankTex) gl.deleteTexture(this.blankTex)
    this.blankTex = null
    gl.deleteBuffer(this.buf)
    gl.deleteVertexArray(this.vao)
    gl.deleteBuffer(this.triBuf)
    gl.deleteVertexArray(this.triVao)
  }
}

const hex = (s: string): [number, number, number] => {
  const n = parseInt(s.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
/** The line sources' palettes (the PALETTE menus list them in this order). */
export const PALETTES: Palette[] = [
  ['#3ec8ff', '#ff4fa3', '#ffd04a', '#7cff8e', '#ff8a3d', '#b38cff'].map(hex), // neon
  ['#a9d6ff', '#5fb4ff', '#e8f6ff', '#3c7dd9', '#9ee8ff', '#ffffff'].map(hex), // ice
  ['#ff3b2a', '#ff8a3d', '#ffd04a', '#ff5f6d', '#c4301c', '#ffe1a8'].map(hex), // ember
  ['#4dff8a', '#2bd46a', '#b9ffcf', '#19a35a', '#7cff8e', '#e6ffe9'].map(hex), // phosphor
  ['#ff4d4d', '#ffb84d', '#e6ff4d', '#4dff88', '#4dc3ff', '#a64dff'].map(hex), // spectrum
  ['#ffffff', '#e8f0ff', '#fff3e0', '#f0f0f0', '#dfe9ff', '#ffffff'].map(hex), // white
  ['#ff6fa8', '#8a55c4', '#2bb3a3', '#ffb36b', '#5a6bff', '#f2e9d8'].map(hex), // dusk
  ['#1f8d8a', '#5fd0c0', '#a9d6ff', '#2a63c4', '#e1fff8', '#3bceac'].map(hex) // sea
]
export const PALETTE_LABELS = ['neon', 'ice', 'ember', 'phosphor', 'spectrum', 'white', 'dusk', 'sea']
