// StampSource : the native Stamp generator (id 'gen-stamp'). Each note, sound
// hit, beat, OSC message, click or pinch drops ONE copy of something at a place :
// a shape of its own, or another layer's picture (live : a clip keeps playing in
// every copy; frozen : the picture of that moment, kept), or a picture file. The
// copies pile up until CLEAR, or past the CAP the oldest leave, or each fades
// after its LIFE; they can drift, fall (and land), spin and shrink.
//
// How it draws : every copy is one instance of a quad (thousands in one draw, at
// most two : the copies live in a ring). A copy's whole motion is decided when it
// lands (its speed, its fall, its spin, how it shrinks) and drawn from its age in
// the vertex shader, so nothing is stepped per copy on the processor and moving a
// knob never jolts the copies already down (it shapes the next ones). The copies
// are drawn premultiplied, oldest first, into the slot's own picture, which is
// reused while nothing moves (a still pile of 4,000 costs one copy pass a frame).
// A frozen copy's picture is grabbed into a texture array when it lands (shared by
// the copies of the same moment); the oldest grabs are reused, and the copies
// that showed them leave with them.
//
// Under the dome's full-dome fill the view is kept square (a copy stays round on
// the dome), and a fall goes outward from the zenith toward the horizon (the
// radial gravity of the falling sources), landing short of the rim.
//
// third-party: Video Painter (the idea only : one visual dropped per note, piling up
// until cleared; THIRD_PARTY_NOTICES.md Part 6). Written for Palinopsia.

import { EngineGL, SlotClock, num, col, Edge, type Prog, type Target } from './organicGL'
import type { NativeGenerator, SourcePointer } from './nativeGenerators'
import { domeFill } from './domeSignal'
import { tempoBpm } from './tempoSignal'
import { audioBus } from './audioIn'
import { visionBus } from './visionIn'
import { bodyBus } from './bodyIn'
import { noteBus } from './noteBus'
import { glGeneration } from './glGeneration'

/** The most copies at once (the cap's top). */
export const STAMP_MAX = 4096
const FLOATS = 24 // per copy : six vec4
const STRIDE = FLOATS * 4
/** How long a copy takes to leave (cleared, past the cap, its picture reused). */
const LEAVE_SEC = 0.35
// the clock goes to the GPU as float32 : past this it is moved back by this much, with
// every copy's birth and leave times, so after hours the motion never steps
const T_REBASE = 1024
/** Frozen copies landing this close together share one grab of the picture. */
const GRAB_GAP_MS = 83
/** At most this many copies land in one frame (a burst of notes, a fast drag) :
 *  the rest wait for the next frames. */
const PER_FRAME = 64

const SYNC_BEATS = [0, 0.125, 0.25, 0.5, 1, 2, 4]

/** Columns of the heap the falling copies pile on, and how high it can grow (frame heights). */
const HEAP_COLS = 64
const HEAP_MAX = 0.6

// source of a copy's picture (the PICTURE menu)
const SRC_SHAPE = 0
const SRC_LIVE = 1
const SRC_FROZEN = 2
const SRC_FILE = 3

// where a copy lands (the PLACE menu)
const PLACE_POINTER = 0
const PLACE_RANDOM = 1
const PLACE_KEYS = 2
const PLACE_SPIRAL = 3
const PLACE_GRID = 4
const PLACE_HAND = 5
const PLACE_BRIGHT = 6

const COPY_VS = `#version 300 es
layout(location = 0) in vec4 a0; // x y size rot
layout(location = 1) in vec4 a1; // birth life vx vy
layout(location = 2) in vec4 a2; // fall spin shrink seed
layout(location = 3) in vec4 a3; // r g b alpha
layout(location = 4) in vec4 a4; // src layer aspect shape
layout(location = 5) in vec4 a5; // leave pop rest -
uniform float uT;
uniform float uHw;
uniform float uDome;
uniform float uFloor;
uniform float uShow; // > 0 : the showcase copy (centered and large, at this opacity)
out vec2 vP;
out vec2 vUV;
flat out vec4 vCol;
flat out vec4 vSrc; // src layer shape seed
flat out vec2 vHalf;
const vec2 CORNER[6] = vec2[6](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(1.0, 1.0), vec2(-1.0, -1.0), vec2(1.0, 1.0), vec2(-1.0, 1.0));
void main() {
  vec2 c = CORNER[gl_VertexID];
  float age = max(0.0, uT - a1.x);
  float life = a1.y;
  // leaving (cleared, past the cap) : a short fade
  float leave = a5.x < 1e8 ? 1.0 - clamp((uT - a5.x) / ${LEAVE_SEC.toFixed(2)}, 0.0, 1.0) : 1.0;
  float alpha = a3.w * leave;
  // a life : held, then faded over its last third
  if (life > 0.0) alpha *= 1.0 - smoothstep(life * 0.66, life, age);
  // the pop : it grows in with a little overshoot
  float grow = 1.0;
  if (a5.y > 0.0) {
    float k = clamp(age / a5.y, 0.0, 1.0);
    float k1 = k - 1.0;
    grow = 1.0 + 2.2 * k1 * k1 * k1 + 1.2 * k1 * k1;
  }
  float L = life > 0.0 ? life : 8.0;
  float size = a0.z * grow * max(0.0, 1.0 - a2.z * age / L);
  vec2 p = a0.xy + a1.zw * age;
  float fall = 0.5 * a2.x * age * age;
  if (uDome > 0.5) {
    // outward from the zenith (the frame's centre) toward the horizon
    float r0 = length(a0.xy);
    vec2 dir = r0 > 1e-4 ? a0.xy / r0 : vec2(cos(a2.w * 6.2832), sin(a2.w * 6.2832));
    vec2 q = p + dir * fall;
    if (uFloor > 0.5) {
      float rmax = max(0.05, 0.45 - size * 0.3 - a5.z);
      if (length(q) > rmax && a2.x > 0.0) q = normalize(q) * rmax;
      if (a2.x < 0.0 && dot(q, dir) < 0.0) q -= dir * dot(q, dir);
    }
    p = q;
  } else {
    p.y -= fall;
    if (uFloor > 0.5) {
      // (REST : how high the heap under it stood when it landed : copies pile on copies)
      if (a2.x > 0.0) p.y = max(p.y, -0.5 + size * 0.32 + a5.z);
      if (a2.x < 0.0) p.y = min(p.y, 0.5 - size * 0.32 - a5.z);
    }
  }
  float rot = a0.w + a2.y * age;
  if (uShow > 0.0) { p = vec2(0.0); size = 0.8; rot = 0.0; alpha = a3.w * leave * uShow; }
  // the copy keeps its picture's shape and the area of a square SIZE wide
  float asp = max(0.05, a4.z);
  vec2 hl = 0.5 * size * vec2(sqrt(asp), 1.0 / sqrt(asp));
  float cr = cos(rot), sr = sin(rot);
  vec2 off = c * hl;
  vec2 w = p + vec2(cr * off.x - sr * off.y, sr * off.x + cr * off.y);
  gl_Position = vec4(w.x / uHw, w.y * 2.0, 0.0, 1.0);
  if (alpha <= 0.0 || size <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // gone : off screen
  vP = c;
  vUV = c * 0.5 + 0.5;
  vCol = vec4(a3.rgb, alpha);
  vSrc = vec4(a4.x, a4.y, a4.w, a2.w);
  vHalf = hl;
}`

const COPY_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
precision highp sampler2DArray;
uniform sampler2D uSide;
uniform sampler2DArray uAtlas;
uniform sampler2D uImg;
uniform float uHaveSide;
uniform float uHaveImg;
uniform float uSoft;
uniform float uTint;
uniform int uBlend; // 0 over, 1 print (multiply), 2 lighten
in vec2 vP;
in vec2 vUV;
flat in vec4 vCol;
flat in vec4 vSrc;
flat in vec2 vHalf;
out vec4 o;
float sdf(int s, vec2 p, vec2 q, float seed) {
  if (s == 0) { vec2 d = abs(p) - 1.0; return max(d.x, d.y); }
  if (s == 1) return length(q) - 1.0;
  if (s == 2) return abs(length(q) - 0.76) - 0.24;
  if (s == 3) return (abs(q.x) + abs(q.y) - 1.0) * 0.7071;
  float a = atan(q.y, q.x);
  float r = length(q);
  if (s == 4) {
    // a five-pointed star
    float k = cos(floor(0.5 + a * 0.7958) * 1.2566 - a);
    float rr = mix(0.45, 1.0, pow(abs(k), 9.0));
    return (r - rr) * 0.6;
  }
  // a blob : a soft lobed outline of its own (the seed)
  float rr = 0.8 + 0.1 * sin(3.0 * a + seed * 6.2832) + 0.07 * sin(5.0 * a + seed * 17.0) + 0.04 * sin(2.0 * a + seed * 31.0);
  return (r - rr) * 0.85;
}
void main() {
  int src = int(vSrc.x + 0.5);
  int shape = int(vSrc.z + 0.5);
  // a picture's cut : the shapes fit its shorter side (round on a wide picture),
  // the square cut is the whole picture
  vec2 q = vP * vHalf / max(1e-5, min(vHalf.x, vHalf.y));
  float d = sdf(shape, vP, q, vSrc.w);
  float fw = max(fwidth(d), 1e-4);
  float band = max(fw, uSoft * 0.6);
  float edge = 1.0 - smoothstep(-band, fw, d);
  vec4 c = vec4(vCol.rgb, 1.0);
  if (src == ${SRC_LIVE} && uHaveSide > 0.5) c = texture(uSide, vUV);
  else if (src == ${SRC_FROZEN}) c = texture(uAtlas, vec3(vUV, vSrc.y));
  else if (src == ${SRC_FILE} && uHaveImg > 0.5) c = texture(uImg, vUV);
  if (src != ${SRC_SHAPE} && !(src == ${SRC_LIVE} && uHaveSide < 0.5) && !(src == ${SRC_FILE} && uHaveImg < 0.5)) {
    // TINT : the copy's color over the picture's light
    float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    c.rgb = mix(c.rgb, clamp(vCol.rgb * l * 1.5, 0.0, 1.0), uTint);
  }
  float a = clamp(c.a * edge * vCol.a, 0.0, 1.0);
  if (a <= 0.002) discard;
  if (uBlend == 1) o = vec4(mix(vec3(1.0), c.rgb, a), a); // multiplied into what is there
  else o = vec4(c.rgb * a, a);
}`

// a frozen copy's picture : the layer's frame boxed down into one tile
const GRAB_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uSide;
uniform vec2 uStep; // a tile texel in the picture's uv
in vec2 vUV;
out vec4 o;
void main() {
  vec4 s = vec4(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) s += texture(uSide, vUV + vec2(float(i), float(j)) * uStep * 0.33);
  o = s / 9.0;
}`

// the pile (premultiplied) back to straight alpha
const SHOW_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uPic;
out vec4 o;
void main() {
  vec4 c = texelFetch(uPic, ivec2(gl_FragCoord.xy), 0);
  o = c.a > 0.0 ? vec4(c.rgb / c.a, c.a) : vec4(0.0);
}`

const DEFAULT_COLOR: [number, number, number] = [0.95, 0.55, 0.25]
const DEFAULT_GROUND = [0.02, 0.02, 0.025, 1]

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  let h = 0
  if (d > 1e-6) {
    if (mx === r) h = ((g - b) / d) % 6
    else if (mx === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h /= 6
    if (h < 0) h += 1
  }
  return [h, mx > 0 ? d / mx : 0, mx]
}
function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  h = ((h % 1) + 1) % 1
  const i = Math.floor(h * 6), f = h * 6 - i
  const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s)
  switch (i % 6) {
    case 0: return [v, t, p]
    case 1: return [q, v, p]
    case 2: return [p, v, t]
    case 3: return [p, q, v]
    case 4: return [t, p, v]
    default: return [v, p, q]
  }
}

/** One copy asked for (a note, a hit, a click…), placed and made when the frame draws. */
interface Ask {
  u?: number // a place of its own (a click, an OSC stamp), 0..1, v up
  v?: number
  pitch?: number // a note
  vel?: number // 0..1
  size?: number // a size factor (OSC)
  hue?: number // a hue turn (OSC), 0..1
}

export class StampSource implements NativeGenerator {
  private g: EngineGL
  private copy: Prog
  private grab: Prog
  private show: Prog
  private pic: Target | null = null
  private vao: WebGLVertexArrayObject
  private buf: WebGLBuffer
  private data = new Float32Array(STAMP_MAX * FLOATS)
  private dirtyLo = Infinity
  private dirtyHi = -1
  private head = 0 // the next copy (absolute count)
  private tail = 0 // the oldest copy still kept
  private leaving = 0 // copies below this index are leaving
  private lastMover = -1 // the newest copy that moves, fades or plays live
  private clock = new SlotClock()
  private t = 0
  private inputs: Record<string, number | number[]> = {}
  private side: WebGLTexture | null = null
  private asks: Ask[] = []
  private evStamp = new Edge()
  private evClear = new Edge()
  private prevT = 0
  private noteSeen = noteBus.last()
  private autoAcc = 0
  private firstCopy = false
  private beats = 0
  private spiralN = 0
  private gridN = 0
  private lastU = 0.5
  private lastV = 0.5
  private trailFrom: Map<number, { u: number; v: number }> = new Map()
  private hw = 16 / 18
  private drawnKey = ''
  // the heaps the falling (and rising) copies land on : how high they stand, in
  // columns across the frame (on the dome : sectors round the rim)
  private heap = new Float32Array(HEAP_COLS)
  private heapUp = new Float32Array(HEAP_COLS)
  // what each copy laid on a heap (its first column, how many, how much; 0 : none),
  // taken back off when it leaves : the heap stands as high as the copies still there
  private heapC0 = new Int16Array(STAMP_MAX)
  private heapN = new Int16Array(STAMP_MAX)
  private heapAdd = new Float32Array(STAMP_MAX)
  private drawnN = -1
  private forceDraw = true
  private visionKey = `stamp-${Math.random().toString(36).slice(2)}`
  private visionOn = false
  // frozen pictures : a texture array, made at the first frozen copy
  private atlas: WebGLTexture | null = null
  private atlasFbo: WebGLFramebuffer | null = null
  private tile = 256
  private layers = 0
  private nextLayer = 0
  private grabLayer = -1
  private grabAt = -1e9
  private lastFrozenAt = 0
  private blankArr: WebGLTexture
  private blank2d: WebGLTexture
  // a picture file
  private imgPath: string | null = null
  private img: WebGLTexture | null = null
  private imgAspect = 1
  private imgToken = 0
  private gen = glGeneration()

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    this.g = new EngineGL(gl, 'stamp')
    this.copy = this.g.prog(COPY_FS, COPY_VS)
    this.grab = this.g.prog(GRAB_FS)
    this.show = this.g.prog(SHOW_FS)
    this.buf = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW)
    // own vertex array (never the default one : the ISF runtime's)
    this.vao = gl.createVertexArray()!
    gl.bindVertexArray(this.vao)
    for (let k = 0; k < 6; k++) {
      gl.enableVertexAttribArray(k)
      gl.vertexAttribDivisor(k, 1)
    }
    this.pointAt(0)
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    // what an unused sampler reads (a 1x1 clear texel)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    this.blank2d = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.blank2d)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    gl.bindTexture(gl.TEXTURE_2D, null)
    this.blankArr = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.blankArr)
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null)
  }

  /** The six per-copy attributes, starting at copy slot `i` of the ring (the
   *  vertex array must be bound). */
  private pointAt(i: number): void {
    const gl = this.g.gl
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    for (let k = 0; k < 6; k++) gl.vertexAttribPointer(k, 4, gl.FLOAT, false, STRIDE, i * STRIDE + k * 16)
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

  file(path: string | null): void {
    if (path === this.imgPath) return
    this.imgPath = path
    const tok = ++this.imgToken
    if (this.img) { this.g.gl.deleteTexture(this.img); this.img = null }
    if (!path) return
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.onload = (): void => {
      if (tok !== this.imgToken || glGeneration() !== this.gen) return
      const gl = this.g.gl
      const tex = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true) // v up, as the copies read it
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.bindTexture(gl.TEXTURE_2D, null)
      this.img = tex
      this.imgAspect = im.naturalWidth / Math.max(1, im.naturalHeight)
      this.forceDraw = true
    }
    im.onerror = (): void => {
      if (tok === this.imgToken) console.warn('[stamp] could not read the picture file', path)
    }
    im.src = `opsia-media://local/${encodeURIComponent(path)}`
  }

  pointer(ev: SourcePointer): void {
    this.lastU = ev.u
    this.lastV = ev.v
    if (ev.phase === 'down') {
      this.asks.push({ u: ev.u, v: ev.v })
      this.trailFrom.set(ev.pid, { u: ev.u, v: ev.v })
    } else if (ev.phase === 'move') {
      const from = this.trailFrom.get(ev.pid)
      const gap = Math.max(0, num(this.inputs, 'trail', 0.06))
      if (!from || gap <= 0) return
      // a trail of copies along the drag, one every DRAG SPACING (frame heights)
      const dx = (ev.u - from.u) * this.hw * 2, dy = ev.v - from.v
      const d = Math.hypot(dx, dy)
      if (d < gap) return
      const n = Math.min(32, Math.floor(d / gap))
      for (let k = 1; k <= n; k++) {
        const f = (k * gap) / d
        this.asks.push({ u: from.u + (ev.u - from.u) * f, v: from.v + (ev.v - from.v) * f })
      }
      const f = (n * gap) / d
      this.trailFrom.set(ev.pid, { u: from.u + (ev.u - from.u) * f, v: from.v + (ev.v - from.v) * f })
    } else this.trailFrom.delete(ev.pid)
  }

  pointerHint(): string {
    return num(this.inputs, 'trail', 0.06) > 0 ? 'click : a copy · drag : a trail of copies' : 'click : a copy'
  }

  status(): string {
    const n = this.head - this.tail
    const fz = this.layers ? ` · ${Math.min(this.layers, this.nextLayer)} frozen pictures` : ''
    return `${n} cop${n === 1 ? 'y' : 'ies'}${fz}`
  }

  event(name: string, args: number[]): void {
    const f = (i: number): number | undefined => (Number.isFinite(args[i]) ? args[i] : undefined)
    if (name === 'stamp') {
      const u = f(0), v = f(1)
      this.asks.push(u !== undefined && v !== undefined ? { u, v, size: f(2), hue: f(3) } : {})
    } else if (name === 'note') {
      const p = f(0)
      // (a velocity as MIDI sends it, 1..127, or as OSC does, 0..1)
      const vv = f(1) ?? 1
      if (p !== undefined) this.asks.push({ pitch: Math.max(0, Math.min(127, p)), vel: clamp01(vv > 1 ? vv / 127 : vv) })
    } else if (name === 'clear') this.clear()
  }

  /** Every copy leaves (a short fade). */
  private clear(): void {
    for (let i = Math.max(this.tail, this.leaving); i < this.head; i++) this.leaveAt(i, this.t)
    this.leaving = this.head
    this.heap.fill(0)
    this.heapUp.fill(0)
    this.heapN.fill(0)
    this.forceDraw = true
  }

  /** The clock moved back by BY seconds, and the times of the copies kept with it. */
  private rebase(by: number): void {
    this.t -= by
    const d = this.data
    for (let i = this.tail; i < this.head; i++) {
      const s = (i % STAMP_MAX) * FLOATS
      d[s + 4] -= by
      if (d[s + 20] < 1e8) d[s + 20] -= by
    }
    if (this.head > this.tail) { this.dirtyLo = 0; this.dirtyHi = STAMP_MAX - 1 }
  }

  private leaveAt(i: number, when: number): void {
    const s = (i % STAMP_MAX) * FLOATS
    if (this.data[s + 20] < 1e8 && when > -1e8) return // already leaving
    this.data[s + 20] = when
    this.mark(i)
  }

  private mark(i: number): void {
    const s = i % STAMP_MAX
    if (s < this.dirtyLo) this.dirtyLo = s
    if (s > this.dirtyHi) this.dirtyHi = s
  }

  // ── Where a copy lands, what it looks like ──────────────────────────────

  private place(a: Ask): [number, number] {
    const I = this.inputs
    const mode = Math.round(num(I, 'place', PLACE_RANDOM))
    const r = Math.random
    if (a.u !== undefined && a.v !== undefined) return [a.u, a.v]
    switch (mode) {
      case PLACE_POINTER:
        return [this.lastU, this.lastV]
      case PLACE_KEYS: {
        // the notes across the frame, low at the left (C2 to C7); others at random
        const p = a.pitch
        const u = p === undefined ? 0.08 + 0.84 * r() : 0.06 + 0.88 * clamp01((p - 36) / 60)
        return [u, 0.5]
      }
      case PLACE_SPIRAL: {
        // a sunflower's seeds outward from the centre (golden angle), round and round
        const k = this.spiralN++ % 240
        const rad = 0.44 * Math.sqrt((k + 0.5) / 240)
        const th = k * 2.399963
        return [0.5 + (rad * Math.cos(th)) / (2 * this.hw), 0.5 + rad * Math.sin(th)]
      }
      case PLACE_GRID: {
        const rows = Math.max(1, Math.round(num(I, 'grid', 5)))
        const cols = Math.max(1, Math.round(rows * this.hw * 2))
        const k = this.gridN++ % (rows * cols)
        const cx = k % cols, cy = Math.floor(k / cols)
        return [(cx + 0.5) / cols, 1 - (cy + 0.5) / rows]
      }
      case PLACE_HAND: {
        if (bodyBus.hasData() && bodyBus.feature('handsPresent') > 0.5) {
          const right = bodyBus.inView('handRightX')
          return right ? [bodyBus.feature('handRightX'), bodyBus.feature('handRightHeight')] : [bodyBus.feature('handLeftX'), bodyBus.feature('handLeftHeight')]
        }
        return [this.lastU, this.lastV]
      }
      case PLACE_BRIGHT:
        if (visionBus.hasData()) return [visionBus.feature('centroidX'), 1 - visionBus.feature('centroidY')]
        return [0.5, 0.5]
      default: {
        // under the dome's fill : inside a disc round the zenith, clear of the bent rim
        if (domeFill() > 0) {
          const rad = 0.38 * Math.sqrt(r()), th = r() * Math.PI * 2
          return [0.5 + rad * Math.cos(th), 0.5 + rad * Math.sin(th)]
        }
        return [0.1 + 0.8 * r(), 0.1 + 0.8 * r()]
      }
    }
  }

  /** Make the copies asked for since the last frame. */
  private land(asks: Ask[]): void {
    const I = this.inputs
    const r = Math.random
    const pic = Math.round(num(I, 'picture', SRC_SHAPE))
    const shape = Math.round(num(I, 'shape', 1))
    const size = Math.max(0.005, num(I, 'size', 0.18))
    const sizeVary = clamp01(num(I, 'sizeVary', 0.4))
    const rot = num(I, 'rotate', 0) * Math.PI
    const rotVary = clamp01(num(I, 'rotVary', 0.3))
    const scatter = Math.max(0, num(I, 'scatter', 0.05))
    const hueVary = clamp01(num(I, 'hueVary', 0.15))
    const pitchTo = Math.round(num(I, 'pitchTo', 1))
    const velTo = Math.round(num(I, 'velTo', 3))
    const opacity = clamp01(num(I, 'opacity', 1))
    const life = Math.max(0, num(I, 'life', 0))
    const drift = Math.max(0, num(I, 'drift', 0))
    const fall = num(I, 'fall', 0)
    const spin = Math.max(0, num(I, 'spin', 0))
    const shrink = clamp01(num(I, 'shrink', 0))
    const pop = Math.max(0, num(I, 'pop', 0.3)) * 0.5
    const base = col(I, 'color', DEFAULT_COLOR)
    const hsv = rgbToHsv(base[0], base[1], base[2])
    const side = !!this.side
    // what the copies show (a live / frozen picture with no layer to read : the shape)
    let src = pic
    if ((pic === SRC_LIVE || pic === SRC_FROZEN) && !side) src = SRC_SHAPE
    if (pic === SRC_FILE && !this.img) src = SRC_SHAPE
    let layer = 0
    if (src === SRC_FROZEN) {
      layer = this.grabFrame()
      if (layer < 0) src = SRC_SHAPE
    }
    const aspect = src === SRC_SHAPE ? 1 : src === SRC_FILE ? this.imgAspect : (domeFill() > 0 ? 1 : this.w / Math.max(1, this.h))
    const moves = drift > 0 || Math.abs(fall) > 0 || spin > 0 || shrink > 0 || life > 0 || src === SRC_LIVE

    for (const a of asks) {
      // the hard limit : the oldest goes at once
      if (this.head - this.tail >= STAMP_MAX) this.unheap(this.tail++)
      const i = this.head++
      const s = (i % STAMP_MAX) * FLOATS
      const d = this.data
      const [u, v] = this.place(a)
      // scatter : around the place, nearer more often
      const sr = scatter * Math.sqrt(r()), sa = r() * Math.PI * 2
      let x = (u - 0.5) * 2 * this.hw + sr * Math.cos(sa)
      let y = v - 0.5 + sr * Math.sin(sa)
      x = Math.max(-this.hw * 1.1, Math.min(this.hw * 1.1, x))
      y = Math.max(-0.55, Math.min(0.55, y))
      const vel = a.vel ?? 1
      let sz = size * (1 + sizeVary * (r() * 2 - 1) * 0.8) * (a.size ?? 1)
      let alpha = opacity
      let hue = hsv[0] + hueVary * (r() - 0.5) + (a.hue ?? 0)
      if (a.pitch !== undefined) {
        if (pitchTo === 1) hue += (a.pitch % 12) / 12 // each note its own color round the wheel
        else if (pitchTo === 2) sz *= Math.pow(2, (60 - a.pitch) / 24) // low notes big, high small
        if (velTo === 1 || velTo === 3) sz *= 0.35 + 0.85 * vel
        if (velTo === 2 || velTo === 3) alpha *= 0.2 + 0.8 * vel
      } else if (a.vel !== undefined) {
        // a sound hit : how loud
        if (velTo === 1 || velTo === 3) sz *= 0.5 + 0.7 * vel
        if (velTo === 2 || velTo === 3) alpha *= 0.35 + 0.65 * vel
      }
      const [cr, cg, cb] = hsvToRgb(hue, hsv[1], hsv[2])
      const dv = drift * 0.3 * (0.4 + 0.6 * r()), da = r() * Math.PI * 2
      const sp = spin * Math.PI * (r() * 2 - 1)
      d[s] = x
      d[s + 1] = y
      d[s + 2] = Math.max(0.003, sz)
      d[s + 3] = rot + rotVary * Math.PI * (r() * 2 - 1)
      d[s + 4] = this.t
      d[s + 5] = life
      d[s + 6] = dv * Math.cos(da)
      d[s + 7] = dv * Math.sin(da)
      d[s + 8] = fall * 1.5 * (0.85 + 0.3 * r())
      d[s + 9] = sp
      d[s + 10] = shrink
      d[s + 11] = r()
      d[s + 12] = cr
      d[s + 13] = cg
      d[s + 14] = cb
      d[s + 15] = alpha
      d[s + 16] = src
      d[s + 17] = layer
      d[s + 18] = aspect
      d[s + 19] = shape
      d[s + 20] = 1e9
      d[s + 21] = pop
      this.heapN[i % STAMP_MAX] = 0
      d[s + 22] = d[s + 8] !== 0 && num(I, 'floor', 1) > 0.5 ? this.rest(i, x, y, d[s + 2], d[s + 8] > 0) : 0
      d[s + 23] = 0
      this.mark(i)
      if (moves) this.lastMover = i
    }
  }

  /** Where a falling copy will rest : on top of the heap under it (the columns its
   *  width covers), which it then raises. On the dome, the sector of the rim it
   *  falls toward. */
  private rest(i: number, x: number, y: number, size: number, down: boolean): number {
    const H = down ? this.heap : this.heapUp
    let c0: number, c1: number
    if (domeFill() > 0) {
      const a = (Math.atan2(y, x) / (Math.PI * 2) + 1) % 1
      const half = Math.max(0.5, (size * 0.5) / (0.45 * Math.PI * 2) * HEAP_COLS)
      c0 = Math.floor(a * HEAP_COLS - half)
      c1 = Math.ceil(a * HEAP_COLS + half)
    } else {
      const u = (x / (2 * this.hw) + 0.5) * HEAP_COLS
      const half = Math.max(0.5, ((size * 0.5) / (2 * this.hw)) * HEAP_COLS)
      c0 = Math.floor(u - half)
      c1 = Math.ceil(u + half)
    }
    c1 = Math.min(c1, c0 + HEAP_COLS)
    // it settles into the heap under it (the mean of the columns it covers : a
    // loose heap, not a wall); on a heap already full it sinks in somewhere inside
    let top = 0
    for (let c = c0; c < c1; c++) top += H[((c % HEAP_COLS) + HEAP_COLS) % HEAP_COLS]
    top /= Math.max(1, c1 - c0)
    if (top >= HEAP_MAX) return HEAP_MAX * (0.35 + 0.65 * Math.random())
    // a copy adds about its own area to the columns it covers (thinner where it is wide)
    const add = (size * 0.6 * size) / Math.max(size, ((c1 - c0) / HEAP_COLS) * (domeFill() > 0 ? 2.8 : 2 * this.hw))
    for (let c = c0; c < c1; c++) H[((c % HEAP_COLS) + HEAP_COLS) % HEAP_COLS] += add
    const r = i % STAMP_MAX
    this.heapC0[r] = (((c0 % HEAP_COLS) + HEAP_COLS) % HEAP_COLS) * (down ? 1 : -1) - (down ? 0 : 1)
    this.heapN[r] = c1 - c0
    this.heapAdd[r] = add
    return top
  }

  /** A copy leaves the ring : what it laid on its heap comes off. */
  private unheap(i: number): void {
    const r = i % STAMP_MAX
    const n = this.heapN[r]
    if (!n) return
    const down = this.heapC0[r] >= 0
    const H = down ? this.heap : this.heapUp
    const c0 = down ? this.heapC0[r] : -this.heapC0[r] - 1
    for (let c = c0; c < c0 + n; c++) {
      const k = c % HEAP_COLS
      H[k] = Math.max(0, H[k] - this.heapAdd[r])
    }
    this.heapN[r] = 0
  }

  /** The frozen picture for copies landing now : a fresh grab of the layer, or
   *  the last one when it is this recent. -1 : no layer to read. */
  private grabFrame(): number {
    const side = this.side
    if (!side) return -1
    const now = performance.now()
    this.lastFrozenAt = now
    if (this.grabLayer >= 0 && now - this.grabAt < GRAB_GAP_MS) return this.grabLayer
    const gl = this.g.gl
    if (!this.atlas) {
      // 96 MB : 384 pictures of 256² on a frame up to 1200 px tall, 160 of 384² above
      this.tile = this.h > 1200 ? 384 : 256
      this.layers = this.h > 1200 ? 160 : 384
      this.atlas = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas)
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, this.tile, this.tile, this.layers)
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, null)
      this.atlasFbo = gl.createFramebuffer()!
      this.nextLayer = 0
    }
    const k = this.nextLayer % this.layers
    // a reused picture : the copies that still show it leave with it, at once
    if (this.nextLayer >= this.layers) {
      for (let i = this.tail; i < this.head; i++) {
        const s = (i % STAMP_MAX) * FLOATS
        if (this.data[s + 16] === SRC_FROZEN && this.data[s + 17] === k) {
          this.data[s + 15] = 0
          this.mark(i)
        }
      }
    }
    this.nextLayer++
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.atlasFbo)
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.atlas, 0, k)
    this.grab.use().i1('uSide', 0).f2('uStep', 1 / this.tile, 1 / this.tile)
    this.g.bind(0, side)
    this.g.draw(this.atlasFbo, this.tile, this.tile)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    this.grabLayer = k
    this.grabAt = now
    return k
  }

  private freeAtlas(): void {
    const gl = this.g.gl
    if (this.atlas) gl.deleteTexture(this.atlas)
    if (this.atlasFbo) gl.deleteFramebuffer(this.atlasFbo)
    this.atlas = null
    this.atlasFbo = null
    this.layers = 0
    this.nextLayer = 0
    this.grabLayer = -1
  }

  // ── The frame ───────────────────────────────────────────────────────────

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
    const dt = this.clock.tick(clockSec)
    this.t += dt
    if (this.t > T_REBASE) this.rebase(T_REBASE)
    const hw = domeFill() > 0 ? 0.5 : this.w / Math.max(1, this.h) / 2
    if (hw !== this.hw) { this.hw = hw; this.forceDraw = true }

    // what stamps : the buttons (read now : modulation lands between update and render)
    if (this.evClear.fired(num(I, 'clear', 0))) this.clear()
    if (this.evStamp.fired(num(I, 'stamp', 0))) this.asks.push({})
    // the MIDI notes (any channel, or one)
    const notes = noteBus.since(this.noteSeen)
    if (notes.length) this.noteSeen = notes[notes.length - 1].seq
    if (num(I, 'notes', 1) > 0.5) {
      const ch = Math.round(num(I, 'channel', 0))
      for (const n of notes) if (ch === 0 || n.channel === ch - 1) this.asks.push({ pitch: n.pitch, vel: n.vel })
    }
    // the sound's onsets, by chance HITS
    const hits = clamp01(num(I, 'hits', 0))
    if (hits > 0) {
      const tr = audioBus.feature('transient')
      if (tr > 0.95 && this.prevT <= 0.95 && Math.random() < hits) this.asks.push({ vel: clamp01(audioBus.feature('level') * 1.6) })
      this.prevT = tr
    }
    // by themselves : a rate, or on the beat
    const auto = Math.max(0, num(I, 'auto', 2))
    const sync = Math.max(0, Math.min(SYNC_BEATS.length - 1, Math.round(num(I, 'sync', 0))))
    if (auto > 0) {
      // the first copy at once : a Stamp that comes in on a scene change showed
      // its bare ground for half a second (a dip in the handover)
      if (!this.firstCopy) { this.firstCopy = true; this.asks.push({}) }
      if (sync > 0) {
        const div = SYNC_BEATS[sync]
        const b0 = Math.floor(this.beats / div)
        this.beats += (dt * tempoBpm()) / 60
        const n = Math.min(4, Math.floor(this.beats / div) - b0)
        for (let k = 0; k < n; k++) this.asks.push({})
      } else {
        this.autoAcc += dt * auto
        const n = Math.min(8, Math.floor(this.autoAcc))
        this.autoAcc -= Math.floor(this.autoAcc)
        for (let k = 0; k < n; k++) this.asks.push({})
      }
    } else this.autoAcc = 0
    const wantVision = Math.round(num(I, 'place', PLACE_RANDOM)) === PLACE_BRIGHT
    if (wantVision !== this.visionOn) { this.visionOn = wantVision; visionBus.want(this.visionKey, wantVision) }

    if (!this.pic) this.pic = g.target(this.w, this.h, { float: false })

    // the copies of this frame
    let landed = false
    if (this.asks.length) {
      const now = this.asks.length > PER_FRAME ? this.asks.splice(0, PER_FRAME) : this.asks.splice(0)
      if (this.asks.length > 4 * PER_FRAME) this.asks.length = 4 * PER_FRAME // (never an endless backlog)
      this.land(now)
      landed = true
    }
    // past the cap the oldest leave (a short fade); then the ring lets go of the ones gone
    const cap = Math.max(1, Math.min(STAMP_MAX, Math.round(num(I, 'cap', 600))))
    if (this.leaving < this.tail) this.leaving = this.tail
    if (this.head - this.leaving > cap) {
      const to = this.head - cap
      for (let i = this.leaving; i < to; i++) this.leaveAt(i, this.t)
      this.leaving = to
    }
    while (this.tail < this.head) {
      const s = (this.tail % STAMP_MAX) * FLOATS
      const d = this.data
      const left = d[s + 20] < 1e8 && this.t - d[s + 20] > LEAVE_SEC
      const lived = d[s + 5] > 0 && this.t - d[s + 4] > d[s + 5]
      // (shrunk to nothing : SHRINK takes a copy to zero over its life, or 8 s with none,
      // as COPY_VS draws it; it stayed in the ring, counted and redrawn, until the cap)
      const shrunk = d[s + 10] > 0 && (this.t - d[s + 4]) * d[s + 10] >= (d[s + 5] > 0 ? d[s + 5] : 8)
      if (left || lived || shrunk || d[s + 15] <= 0) this.unheap(this.tail++)
      else break
    }
    if (this.tail > this.lastMover) this.lastMover = -1
    // an empty frame : the heaps are gone too
    if (this.tail === this.head) { this.heap.fill(0); this.heapUp.fill(0) }
    // frozen pictures unused for 10 s give their memory back
    if (this.atlas && performance.now() - this.lastFrozenAt > 10000) {
      let used = false
      for (let i = this.tail; i < this.head && !used; i++) used = this.data[(i % STAMP_MAX) * FLOATS + 16] === SRC_FROZEN
      if (!used) this.freeAtlas()
      else this.lastFrozenAt = performance.now()
    }

    // upload what changed
    if (this.dirtyHi >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
      gl.bufferSubData(gl.ARRAY_BUFFER, this.dirtyLo * STRIDE, this.data, this.dirtyLo * FLOATS, (this.dirtyHi - this.dirtyLo + 1) * FLOATS)
      gl.bindBuffer(gl.ARRAY_BUFFER, null)
      this.dirtyLo = Infinity
      this.dirtyHi = -1
    }

    // redraw the pile only when something moved, landed or changed
    const n = this.head - this.tail
    const gv = I.ground
    const ground = Array.isArray(gv) && gv.length >= 3 ? [gv[0], gv[1], gv[2], gv.length >= 4 ? gv[3] : 1] : DEFAULT_GROUND
    const ga = clamp01(ground[3])
    const showcase = clamp01(num(I, 'showcase', 0))
    const key = [ground.join(','), num(I, 'blend', 0), num(I, 'soft', 0.1), num(I, 'tint', 0), showcase, num(I, 'floor', 1), hw, this.side ? 1 : 0, this.img ? 1 : 0].join('|')
    const popping = n > 0 && this.t - this.data[((this.head - 1) % STAMP_MAX) * FLOATS + 4] < 0.6
    const moving = this.lastMover >= this.tail || this.leaving > this.tail || popping
    if (this.forceDraw || landed || moving || key !== this.drawnKey || n !== this.drawnN) {
      this.forceDraw = false
      this.drawnN = n
      this.drawnKey = key
      this.drawPile(n, [ground[0] * ga, ground[1] * ga, ground[2] * ga, ga], showcase)
    }
    this.show.use().i1('uPic', 0)
    g.bind(0, this.pic.tex)
    g.draw(targetFbo, this.w, this.h)
    g.done(3)
  }

  private drawPile(n: number, ground: number[], showcase: number): void {
    const g = this.g
    const gl = g.gl
    const I = this.inputs
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pic!.fbo)
    gl.viewport(0, 0, this.w, this.h)
    gl.clearColor(ground[0], ground[1], ground[2], ground[3])
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (n <= 0) return
    const blend = Math.max(0, Math.min(2, Math.round(num(I, 'blend', 0))))
    const p = this.copy.use()
    p.f1('uT', this.t).f1('uHw', this.hw).f1('uDome', domeFill() > 0 ? 1 : 0).f1('uFloor', num(I, 'floor', 1) > 0.5 ? 1 : 0)
    p.f1('uSoft', clamp01(num(I, 'soft', 0.1))).f1('uTint', clamp01(num(I, 'tint', 0)))
    p.f1('uHaveSide', this.side ? 1 : 0).f1('uHaveImg', this.img ? 1 : 0)
    gl.uniform1i(p.u('uBlend'), blend)
    p.i1('uSide', 0).i1('uAtlas', 1).i1('uImg', 2)
    g.bind(0, this.side ?? this.blank2d)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas ?? this.blankArr)
    g.bind(2, this.img ?? this.blank2d)
    gl.enable(gl.BLEND)
    if (blend === 1) {
      gl.blendEquation(gl.FUNC_ADD)
      gl.blendFuncSeparate(gl.ZERO, gl.SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    } else if (blend === 2) {
      gl.blendEquation(gl.MAX)
    } else {
      gl.blendEquation(gl.FUNC_ADD)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    }
    gl.bindVertexArray(this.vao)
    // the showcase : the newest copy, centered and large, under the pile
    if (showcase > 0) {
      this.pointAt((this.head - 1) % STAMP_MAX)
      p.f1('uShow', showcase)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1)
    }
    p.f1('uShow', 0)
    // the ring, oldest first : one draw, or two across its end
    const a = this.tail % STAMP_MAX
    const first = Math.min(n, STAMP_MAX - a)
    this.pointAt(a)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, first)
    if (n > first) {
      this.pointAt(0)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n - first)
    }
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFunc(gl.ONE, gl.ZERO)
    gl.disable(gl.BLEND)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null)
    gl.activeTexture(gl.TEXTURE0)
  }

  dispose(): void {
    const gl = this.g.gl
    if (this.visionOn) visionBus.want(this.visionKey, false)
    this.imgToken++
    this.g.freeTarget(this.pic)
    this.pic = null
    this.freeAtlas()
    if (this.img) gl.deleteTexture(this.img)
    gl.deleteTexture(this.blank2d)
    gl.deleteTexture(this.blankArr)
    // the buffer deleted inside our own vertex array, never the default one's
    gl.bindVertexArray(this.vao)
    gl.deleteBuffer(this.buf)
    gl.bindVertexArray(null)
    gl.deleteVertexArray(this.vao)
    this.g.dispose()
  }
}
