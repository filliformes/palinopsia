// EchoSource : the native Echo Lines generator (id 'gen-echolines'). One curve,
// copied many times with a time delay and stacked in depth, the hidden lines
// removed so the stack reads as a landscape of ridges : the sound's waveform, a
// line drawn with the pointer, noise, travelling waves, or a row of another
// layer's brightness, each moment pushed one copy further back.
//
// third-party: Hidden-line stacked curves (the classic plot; this walk is our own)
//
// - The curve's past is a ring of rows (512 samples × 512 rows, half float) on the
//   GPU, one row written every 1/60 s of the slot's own clock : DELAY is how many
//   rows apart two copies read, so the stack runs the same at any frame rate, and
//   freezes with the layer. The sound is read from the shared audio texture on
//   the GPU (no readback).
// - The picture is ONE pass : every pixel walks the copies from the front back
//   and stops at the first filled one (each copy is filled down to the frame's
//   foot), so lines behind a ridge are hidden exactly, with no geometry. A copy
//   that cannot reach the pixel's height is skipped without a texture read.
//   Lines keep their weight on slopes (the distance is taken across the curve, in
//   output pixels at 1080 rows : 4K and the dome draw the same weight).
// - The drawn line is a curve on the processor (512 values) the pointer sets
//   under its path and that relaxes back to flat at RELAX : it is added to every
//   source, so a drag carves a ridge that then travels back through the stack.

import { EngineGL, FS_HEAD, SlotClock, num, col, Edge, type Prog, type Target } from './organicGL'
import type { NativeGenerator, SourcePointer } from './nativeGenerators'
import { domeFill } from './domeSignal'
import { audioBus } from './audioIn'

const S = 512 // samples along the curve
const H = 512 // rows of past (8.5 s at 60 rows a second)
const RATE = 60
const MAX_COPIES = 128
// under dome fill : copies widened to reach the frame's sides, the stack spread up
// to the frame's top (the disc's far rim), so no part of the disc stays empty
const DOME_W = '1.1'
const DOME_P = '0.35'
const DOME_SPACING = 1.55

const WRITE_FS = `${FS_HEAD}
uniform sampler2D uAudio, uSide, uGest;
uniform int uSrc, uHasAudio, uHasSide, uPrefill;
uniform float uT, uDetail, uTaper, uRow, uSpeed;
out vec4 o;
float aud(int row, float x) {
  float fx = clamp(x, 0.0, 1.0) * 127.0;
  int i = int(floor(fx));
  float a = texelFetch(uAudio, ivec2(i, row), 0).r;
  float b = texelFetch(uAudio, ivec2(min(i + 1, 127), row), 0).r;
  return mix(a, b, fract(fx));
}
float gest(float x) {
  float fx = clamp(x, 0.0, 1.0) * ${S - 1}.0;
  int i = int(floor(fx));
  float a = texelFetch(uGest, ivec2(i, 0), 0).r;
  float b = texelFetch(uGest, ivec2(min(i + 1, ${S - 1}), 0), 0).r;
  return mix(a, b, fract(fx));
}
void main() {
  float x = (gl_FragCoord.x - 0.5) / ${S - 1}.0;
  // the first frame fills the whole past at once (each row its own moment) : the
  // stack is there from the first frame, not built up over seconds
  float t = uPrefill == 1 ? uT + (gl_FragCoord.y - 0.5 - ${H - 1}.0) / ${RATE}.0 * uSpeed : uT;
  float k = mix(0.6, 1.8, uDetail);
  float v = 0.0;
  if (uSrc == 0) {
    v = uHasAudio == 1 ? (aud(0, x) - 0.5) * 2.4 : 0.0;
  } else if (uSrc == 1) {
    v = uHasAudio == 1 ? aud(1, x) * 1.3 : 0.0;
  } else if (uSrc == 2) {
    // travelling wave packets under a bell
    float bq = (x - 0.5) / 0.22; // (squared by hand : pow of a negative is undefined in GLSL)
    float b = exp(-bq * bq);
    v = b * (0.55 * sin(10.0 * k * x - 1.7 * t) + 0.3 * sin(23.0 * k * x + 2.6 * t + 1.0) + 0.18 * sin(47.0 * k * x - 4.1 * t))
      + 0.04 * sin(5.0 * x + t);
  } else if (uSrc == 3) {
    // a few sharp pulses that rise and sink at their own places
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float c = 0.5 + 0.3 * sin(t * 0.37 * (fi + 1.0) + fi * 1.7);
      float a = pow(max(0.0, sin(t * 2.2 + fi * 1.9)), 4.0);
      float w = 0.032 / k;
      float q1 = (x - c) / w, q2 = (x - c - 0.05) / (w * 0.95);
      v += a * (1.1 * exp(-q1 * q1) - 0.35 * exp(-q2 * q2));
    }
  } else if (uSrc == 4) {
    vec2 p = vec2(x * 4.0 * k, t * 0.5);
    v = (og_vnoise(p) - 0.5) * 1.3 + (og_vnoise(vec2(x * 9.0 * k + 3.0, t * 0.9)) - 0.5) * 0.6 + (og_vnoise(vec2(x * 21.0 * k + 7.0, t * 1.7)) - 0.5) * 0.24;
    v *= 1.6;
  } else if (uSrc == 5) {
    if (uHasSide == 1) {
      vec3 c = texture(uSide, vec2(x, uRow)).rgb;
      v = dot(c, vec3(0.299, 0.587, 0.114)) * 1.4;
    }
  }
  v += gest(x);
  // the edges settle to the line
  float win = pow(max(sin(3.14159265 * x), 0.0), 1.5);
  v *= mix(1.0, win, uTaper);
  o = vec4(v, 0.0, 0.0, 1.0);
}`

const SHOW_FS = `${FS_HEAD}
uniform sampler2D uHist;
uniform float uHead, uDelay, uTilt, uSpacing, uAmp, uWidth, uShift, uLine, uFog, uHW, uFront, uGroundA, uAbs;
uniform int uCopies, uLook, uCount, uMirror, uDir, uFlow, uDome;
uniform vec3 uC[3];
uniform vec3 uLineC, uGround;
out vec4 o;
float sampleCurve(float u, float row) {
  return texture(uHist, vec2(u, (row + 0.5) / ${H}.0)).r;
}
void main() {
  vec2 P = vec2((gl_FragCoord.x / RENDERSIZE.x - 0.5) * 2.0 * uHW, gl_FragCoord.y / RENDERSIZE.y - 0.5);
  float pxH = RENDERSIZE.y;
  float dimRefl = 1.0;
  if (uMirror == 2 && P.y < uFront) { P.y = 2.0 * uFront - P.y; dimRefl = 0.55; }
  int M = uCopies;
  float last = max(1.0, float(M - 1));
  float tl = uTilt * 4.0;
  float sLast = 1.0 / (1.0 + tl);
  vec3 acc = vec3(0.0);
  float T = 1.0;
  for (int k = 0; k < ${MAX_COPIES}; k++) {
    if (k >= M) break;
    float z = float(k) / last;
    float s = 1.0 / (1.0 + tl * z);
    float depth = tl > 0.001 ? (1.0 - s) / max(1e-4, 1.0 - sLast) : z;
    float base = uFront + uSpacing * depth;
    float amp = uAmp * s;
    // a copy only reaches as high as its loudest point
    if (P.y > base + amp * 2.6 + uLine * 2.0 / pxH) continue;
    // on the dome every copy reaches across the frame (the fill spreads the frame's
    // sides round the rim : a copy narrower than the frame leaves black wedges), the
    // depth kept by a softer narrowing
    float wid = uWidth * 2.0 * uHW * (uDome == 1 ? ${DOME_W} * pow(s / sLast, ${DOME_P}) : s);
    float cx = uShift * z * uHW;
    float u = (P.x - cx) / wid + 0.5;
    if (u < 0.0 || u > 1.0) continue;
    float uu = uMirror == 1 ? 0.5 + abs(u - 0.5) : u;
    float age = uDir == 0 ? float(k) : float(M - 1 - k);
    float row = uHead - age * uDelay;
    float v = sampleCurve(uu, row);
    float du = 1.0 / ${S}.0;
    float slope = (sampleCurve(uu + du, row) - sampleCurve(uu - du, row)) / (2.0 * du) * amp / wid;
    if (uMirror == 1 && u < 0.5) slope = -slope;
    float cy = base + amp * v;
    float d = (P.y - cy) * pxH / sqrt(1.0 + slope * slope);
    float lw = uLine * (0.35 + 0.65 * s);
    // the copy's colors : by its place, or by the moment it carries (with the flow)
    float idx = uFlow == 1 ? floor((uAbs - age * uDelay) / max(1.0, uDelay)) : float(k);
    int ci = int(mod(idx, float(uCount)));
    vec3 cc = ci == 0 ? uC[0] : ci == 1 ? uC[1] : uC[2];
    vec3 fillC, lineC;
    if (uLook == 0) { fillC = cc; lineC = uLineC; }
    else if (uLook == 1) { fillC = uGround; lineC = cc; }
    else { fillC = mix(uGround, cc, 0.3); lineC = cc; }
    float fog = uFog * z;
    fillC = mix(fillC, uGround, fog);
    lineC = mix(lineC, uGround, fog);
    float lc = (uLine > 0.0) ? 1.0 - smoothstep(lw * 0.5 - 0.5, lw * 0.5 + 0.5, abs(d)) : 0.0;
    acc += T * lc * lineC;
    T *= 1.0 - lc;
    float fc = clamp(0.5 - d, 0.0, 1.0);
    acc += T * fc * fillC;
    T *= 1.0 - fc;
    if (T < 0.003) break;
  }
  float a = (1.0 - T) + T * uGroundA;
  vec3 c = acc + T * uGroundA * uGround;
  c = a > 1e-4 ? c / a : vec3(0.0);
  o = vec4(c * dimRefl, a);
}`

export class EchoSource implements NativeGenerator {
  private g: EngineGL
  private write: Prog
  private show: Prog
  private hist: Target | null = null
  private gestTex: WebGLTexture
  private blank: WebGLTexture
  private gest = new Float32Array(S)
  private gestDirty = true
  private inputs: Record<string, number | number[]> = {}
  private audio: WebGLTexture | null = null
  private side: WebGLTexture | null = null
  private clock = new SlotClock()
  private evClear = new Edge()
  private t = 0
  private acc = 0
  private head = 0 // rows written, ever (the ring index is head % H)
  private prevT = 0
  private last: { u: number; v: number } | null = null
  private hw = 16 / 18
  private colsU = new Float32Array(9)

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    this.g = new EngineGL(gl, 'echolines')
    this.write = this.g.prog(WRITE_FS)
    this.show = this.g.prog(SHOW_FS)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    this.gestTex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.gestTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, S, 1, 0, gl.RED, gl.FLOAT, this.gest)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.blank = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.blank)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]))
    gl.bindTexture(gl.TEXTURE_2D, null)
  }

  update(inputs: Record<string, number | number[]>): void {
    this.inputs = { ...inputs }
    if (this.evClear.fired(num(inputs, 'clear', 0))) this.flatten()
  }

  setInput(name: string, value: number | number[]): void {
    this.inputs[name] = value
    if (name === 'clear' && typeof value === 'number' && this.evClear.fired(value)) this.flatten()
  }

  feed(audio: WebGLTexture | null, side: WebGLTexture | null): void {
    this.audio = audio
    this.side = side
  }

  private I(k: string, d: number): number {
    return num(this.inputs, k, d)
  }

  private flatten(): void {
    this.gest.fill(0)
    this.gestDirty = true
    if (this.hist) {
      const gl = this.g.gl
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.hist.fbo)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    }
  }

  /** The front copy's frame : where a pointer lands on the curve. */
  private front(): { base: number; amp: number; wid: number; cx: number } {
    const sLast = 1 / (1 + Math.max(0, Math.min(1, this.I('tilt', 0.6))) * 4)
    const domeW = domeFill() > 0 ? Number(DOME_W) * Math.pow(1 / sLast, Number(DOME_P)) : 1
    return {
      base: this.frontLine(),
      amp: Math.max(0.001, this.I('amp', 0.22)),
      wid: Math.max(0.05, this.I('width', 0.94)) * 2 * this.hw * domeW,
      cx: 0
    }
  }

  private frontLine(): number {
    return -0.5 + Math.max(0, Math.min(1, this.I('baseline', 0.12)))
  }

  /** Lift the drawn curve toward `val` under a soft brush at u (0..1). */
  private brush(u: number, val: number, strength = 1): void {
    const r = 0.035
    const i0 = Math.max(0, Math.floor((u - 3 * r) * (S - 1)))
    const i1 = Math.min(S - 1, Math.ceil((u + 3 * r) * (S - 1)))
    for (let i = i0; i <= i1; i++) {
      const x = i / (S - 1)
      const k = Math.exp(-(((x - u) / r) ** 2)) * strength
      this.gest[i] += (val - this.gest[i]) * k
    }
    this.gestDirty = true
  }

  pointer(ev: SourcePointer): void {
    if (ev.phase === 'up' || ev.phase === 'cancel') {
      this.last = null
      return
    }
    const f = this.front()
    const X = (ev.u - 0.5) * 2 * this.hw
    const Y = ev.v - 0.5
    const u = (X - f.cx) / f.wid + 0.5
    const val = Math.max(-2, Math.min(2.5, (Y - f.base) / f.amp))
    if (u < -0.05 || u > 1.05) return
    let uc = Math.max(0, Math.min(1, u))
    // mirrored sides show the right half twice : a stroke on the left draws there too
    if (Math.round(this.I('mirror', 0)) === 1) uc = 0.5 + Math.abs(uc - 0.5)
    if (this.last && ev.phase === 'move') {
      // fill in between two pointer events : a fast drag stays one line
      const n = Math.max(1, Math.ceil(Math.abs(uc - this.last.u) * S * 0.5))
      for (let i = 1; i <= n; i++) {
        const a = i / n
        this.brush(this.last.u + (uc - this.last.u) * a, this.last.v + (val - this.last.v) * a, 0.6)
      }
    } else this.brush(uc, val, 0.8)
    this.last = { u: uc, v: val }
  }

  pointerHint(): string {
    return 'drag : draw into the line'
  }

  event(name: string): void {
    if (name === 'clear') this.flatten()
  }

  render(targetFbo: WebGLFramebuffer, clockSec: number): void {
    const g = this.g
    const gl = g.gl
    const dt = this.clock.tick(clockSec)
    const I = (k: string, d: number): number => this.I(k, d)
    this.hw = domeFill() > 0 ? 0.5 : this.w / Math.max(1, this.h) / 2
    if (!this.hist) {
      this.hist = g.target(S, H, { half: 'r', linear: true, repeat: true })
    }
    // the drawn line relaxes; the sound's hits drop a ridge somewhere
    const relax = Math.max(0, I('relax', 0.3))
    if (relax > 0 && dt > 0) {
      const k = Math.exp(-dt * relax * 3)
      let any = false
      for (let i = 0; i < S; i++) {
        if (this.gest[i] !== 0) {
          this.gest[i] *= k
          if (Math.abs(this.gest[i]) < 1e-4) this.gest[i] = 0
          any = true
        }
      }
      if (any) this.gestDirty = true
    }
    const hits = Math.max(0, I('hits', 0))
    if (hits > 0) {
      const tr = audioBus.feature('transient')
      if (tr > 0.95 && this.prevT <= 0.95) {
        this.brush(0.15 + Math.random() * 0.7, 0.6 + hits * 1.2 * Math.random(), 1)
      }
      this.prevT = tr
    }
    if (this.gestDirty) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      gl.bindTexture(gl.TEXTURE_2D, this.gestTex)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S, 1, gl.RED, gl.FLOAT, this.gest)
      gl.bindTexture(gl.TEXTURE_2D, null)
      this.gestDirty = false
    }
    if (!g.ok) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo)
      gl.viewport(0, 0, this.w, this.h)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return
    }
    // write the rows due on the slot's clock (none while frozen)
    const speed = I('speed', 1)
    this.acc += dt * RATE
    const due = Math.min(8, Math.floor(this.acc))
    this.acc -= Math.floor(this.acc)
    if (due > 0 || this.head === 0) {
      const w = this.write.use()
        .i1('uAudio', 0).i1('uSide', 1).i1('uGest', 2)
        .i1('uSrc', Math.max(0, Math.min(6, Math.round(I('source', 2)))))
        .i1('uHasAudio', this.audio ? 1 : 0).i1('uHasSide', this.side ? 1 : 0)
        .f1('uDetail', Math.max(0, Math.min(1, I('detail', 0.5))))
        .f1('uTaper', Math.max(0, Math.min(1, I('taper', 0.6))))
        .f1('uRow', Math.max(0, Math.min(1, I('row', 0.5))))
        .f1('uSpeed', speed)
        .f2('RENDERSIZE', S, H)
      g.bind(0, this.audio ?? this.blank)
      g.bind(1, this.side ?? this.blank)
      g.bind(2, this.gestTex)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.hist.fbo)
      gl.bindVertexArray(g.vao)
      if (this.head === 0) {
        w.i1('uPrefill', 1).f1('uT', this.t)
        gl.viewport(0, 0, S, H)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        this.head = H
      }
      w.i1('uPrefill', 0)
      for (let i = 0; i < due; i++) {
        this.t += (speed / RATE)
        w.f1('uT', this.t)
        const row = this.head % H
        gl.viewport(0, row, S, 1)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        this.head++
      }
    }
    // show
    const M = Math.max(2, Math.min(MAX_COPIES, Math.round(I('copies', 48))))
    const delay = Math.max(0.2, Math.min((H - 3) / Math.max(1, M - 1), I('delay', 0.06) * RATE))
    const cols = this.colsU
    const defs: Array<[number, number, number]> = [[1, 0.35, 0.31], [0.96, 0.9, 0.78], [0.16, 0.62, 0.56]]
    for (let i = 0; i < 3; i++) cols.set(col(this.inputs, `color${i + 1}`, defs[i]), i * 3)
    const [lr, lg, lb] = col(this.inputs, 'lineColor', [0, 0, 0])
    const [gr, gg, gb] = col(this.inputs, 'ground', [0, 0, 0])
    const p = this.show.use()
    gl.uniform3fv(p.u('uC[0]'), cols)
    const headRow = (this.head - 1) % H
    p.i1('uHist', 0)
      .f2('RENDERSIZE', this.w, this.h)
      // between the last two rows by the time since the last one : the stack glides
      // every frame instead of stepping a row at a time
      .f1('uHead', headRow - 1 + this.acc).f1('uAbs', this.head - 2 + this.acc)
      .f1('uDelay', delay)
      .f1('uTilt', Math.max(0, Math.min(1, I('tilt', 0.6))))
      .f1('uSpacing', Math.max(0, I('spacing', 0.55)) * (domeFill() > 0 ? DOME_SPACING : 1))
      .f1('uAmp', Math.max(0, I('amp', 0.22)))
      .f1('uWidth', Math.max(0.05, I('width', 0.94)))
      .f1('uShift', I('shift', 0))
      .f1('uLine', Math.max(0, I('line', 1.4)) * (this.h / 1080))
      .f1('uFog', Math.max(0, Math.min(1, I('fog', 0))))
      .f1('uHW', this.hw)
      .f1('uFront', this.frontLine())
      .f1('uGroundA', Math.max(0, Math.min(1, I('groundOpacity', 1))))
      .i1('uCopies', M)
      .i1('uLook', Math.max(0, Math.min(2, Math.round(I('look', 0)))))
      .i1('uCount', Math.max(1, Math.min(3, Math.round(I('count', 3)))))
      .i1('uMirror', Math.max(0, Math.min(2, Math.round(I('mirror', 0)))))
      .i1('uDir', Math.round(I('direction', 0)) === 1 ? 1 : 0)
      .i1('uFlow', Math.round(I('colorFlow', 0)) === 1 ? 1 : 0)
      .i1('uDome', domeFill() > 0 ? 1 : 0)
      .f3('uLineC', lr, lg, lb).f3('uGround', gr, gg, gb)
    g.bind(0, this.hist.tex)
    g.draw(targetFbo, this.w, this.h)
    g.done(3)
  }

  dispose(): void {
    const gl = this.g.gl
    this.g.freeTarget(this.hist)
    this.hist = null
    gl.deleteTexture(this.gestTex)
    gl.deleteTexture(this.blank)
    this.g.dispose()
  }
}
