// ScratchWordsSource : the native Scratched Words generator (id 'gen-scratchwords').
// Your words scratched into the film, drawing after drawing, the way a hand
// scratches letters into the emulsion with a pin : every drawing the letters are
// written again, never quite in the same place, so they boil. The scratch goes
// through the colored layers of the stock (yellow, then cyan, then clear light)
// as deep as DEPTH says, with a soft halo of light round each line.
//
// How it draws : on each new drawing the words are laid out on a 2D canvas (one
// letter at a time, each with its own small offset, turn and size), uploaded once
// (mipmapped : the halo is a blurred level of it) and scratched into the frame
// by one shader pass, every frame, over the background (black leader, clear
// film, dye painted on the film, or a SIDECHAIN layer's picture).
//
// Under the dome's full-dome fill the frame is kept square, so the words stay
// round on the dome.
//
// Written for Palinopsia; the technique (words scratched into painted film) is
// credited in THIRD_PARTY_NOTICES.md Part 6.

import { EngineGL, FS_HEAD, SlotClock, num, col, type Prog } from './organicGL'
import type { NativeGenerator } from './nativeGenerators'
import { domeFill } from './domeSignal'
import { audioBus } from './audioIn'

const DEFAULT_TEXT = 'LOOK\nAGAIN'

const FS = `${FS_HEAD}
in vec2 vUV; out vec4 o;
uniform sampler2D uMask, uSide;
uniform float uD, uTremble, uBreaks, uDepth, uGlow, uBg, uFlicker, uGrain, uHasSide, uSeed, uAspect, uCover;
uniform vec3 uLight, uDye;
// third-party: Hash without Sine
float sw_h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float sw_h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float sw_vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sw_h21(i), sw_h21(i + vec2(1.0, 0.0)), f.x), mix(sw_h21(i + vec2(0.0, 1.0)), sw_h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float sw_fbm(vec2 p) { return 0.5 * sw_vn(p) + 0.25 * sw_vn(p * 2.03 + 17.1) + 0.125 * sw_vn(p * 4.09 + 31.7); }
void main() {
  vec2 uv = vUV;
  float D = uD + uSeed * 37.0;
  vec2 fc = gl_FragCoord.xy;
  // the hand's shake : a fine jag along the strokes, a new one each drawing
  vec2 sh = vec2(sw_vn(uv * vec2(40.0, 9.0) + D), sw_vn(uv * vec2(9.0, 40.0) + D + 5.0)) - 0.5;
  vec2 q = uv + sh * uTremble * 0.004;
  float m = texture(uMask, q).r;
  // where the pin skipped : the scratch breaks off now and then
  float brk = mix(1.0, smoothstep(0.28, 0.5, sw_fbm(uv * vec2(14.0, 60.0) + D * 1.7)), uBreaks);
  // a scratch is never even : streaks along it where the pin dug deeper, and a
  // ragged edge where the emulsion chipped
  float rag = (sw_vn(fc * 0.45 + D * 7.0) - 0.5) * (0.15 + 0.35 * uBreaks);
  float core = smoothstep(0.35 + rag, 0.7 + rag, m) * brk;
  float streak = 0.7 + 0.3 * sw_vn(vec2(fc.x * 0.9, fc.y * 0.07) + D * 3.0) * sw_vn(vec2(fc.x * 0.07, fc.y * 0.9) + D * 5.0) * 2.0;
  core *= clamp(streak, 0.0, 1.0);
  // a soft light round the lines (a blurred level of the letters), thinner than them
  float halo = max(textureLod(uMask, q, 2.5).r - m * 0.8, 0.0) * uGlow * brk;
  // how deep : through the yellow layer, the cyan one, or to the clear base
  float dd = uDepth + (sw_vn(uv * 3.0 + D * 0.37) - 0.5) * 0.35;
  vec3 scratched = dd < 0.33 ? vec3(0.98, 0.84, 0.2) : dd < 0.66 ? vec3(0.25, 0.85, 0.95) : uLight;
  float gr = sw_vn(fc * 0.5 + D * 13.0);
  vec3 c;
  if (uBg < 0.5) {
    // black leader : the scratches are light
    c = vec3(0.012, 0.011, 0.013) + vec3(0.03) * gr * uGrain;
    c += scratched * halo * 0.6;
    c = mix(c, scratched, core);
  } else if (uBg < 1.5) {
    // clear film : a scratch scatters the light and prints dark
    c = uLight * (0.92 + 0.08 * gr * uGrain);
    c *= 1.0 - halo * 0.35;
    c = mix(c, vec3(0.06, 0.05, 0.045), core * 0.9);
  } else if (uBg < 2.5) {
    // dye painted on the film, the letters scratched down through it
    vec2 p = vec2(uv.x * uAspect, uv.y);
    float dye = 0.0;
    for (int i = 0; i < 6; i++) {
      float s = float(i) * 7.3 + D * 2.1;
      vec2 cc = vec2(sw_h11(s) * uAspect, sw_h11(s + 1.0));
      float k = length((p - cc) / (0.15 + 0.25 * sw_h11(s + 2.0))) + (sw_fbm(p * 4.0 + s) - 0.5) * 0.7;
      dye = max(dye, smoothstep(1.0, 0.6, k) * (0.5 + 0.5 * sw_h11(s + 3.0)));
    }
    dye = clamp(dye * uCover * 1.6, 0.0, 1.0);
    vec3 base = uLight * mix(vec3(1.0), uDye, dye) * (1.0 - 0.25 * dye * sw_vn(fc / 2.2 + D));
    c = base * (0.9 + 0.1 * gr * uGrain);
    c += halo * uLight * 0.25;
    c = mix(c, uLight * mix(vec3(1.0), scratched, 0.35), core);
  } else {
    // the picture (a SIDECHAIN layer), darkened like an emulsion, scratched through
    vec3 pic = uHasSide > 0.5 ? texture(uSide, uv).rgb : vec3(0.05);
    c = pic * mix(1.0, 0.45, uCover) + vec3(0.02) * gr * uGrain;
    c += scratched * halo * 0.5;
    c = mix(c, scratched, core);
  }
  c *= 1.0 + (sw_h11(D * 3.7) - 0.5) * 0.15 * uFlicker;
  vec2 w = uv - 0.5; c *= 1.0 - dot(w, w) * 0.3;
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`

/** How the words come : all at once, a line per drawing, a word, or letter by letter. */
const SHOW_ALL = 0
const SHOW_LINE = 1
const SHOW_WORD = 2
const SHOW_LETTERS = 3

export class ScratchWordsSource implements NativeGenerator {
  private g: EngineGL
  private prog: Prog
  private inputs: Record<string, number | number[]> = {}
  private clock = new SlotClock()
  private phase = 0
  private drawn = -1
  private words = DEFAULT_TEXT
  private wordsDirty = true
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private mask: WebGLTexture
  private side: WebGLTexture | null = null
  private cw = 0
  private ch = 0

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    this.g = new EngineGL(gl, 'scratchwords')
    this.prog = this.g.prog(FS)
    this.canvas = document.createElement('canvas')
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: false })!
    this.mask = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.mask)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindTexture(gl.TEXTURE_2D, null)
  }

  update(inputs: Record<string, number | number[]>): void {
    this.inputs = inputs
  }

  setInput(name: string, value: number | number[]): void {
    this.inputs = { ...this.inputs, [name]: value }
  }

  /** The slot's words (its text field; `\n` typed or a real new line breaks a line). */
  text(s: string): void {
    const t = (s && s.trim() ? s : DEFAULT_TEXT).replace(/\\n/g, '\n')
    if (t !== this.words) {
      this.words = t
      this.wordsDirty = true
    }
  }

  feed(_audio: WebGLTexture | null, side: WebGLTexture | null): void {
    this.side = side
  }

  private I(k: string, d: number): number {
    return num(this.inputs, k, d)
  }

  /** Lay one drawing's letters out on the canvas and upload it. */
  private write(D: number): void {
    const gl = this.g.gl
    const dome = domeFill() > 0
    const A = dome ? 1 : this.w / Math.max(1, this.h)
    const ch = 768
    const cw = Math.min(2048, Math.round(ch * A))
    if (cw !== this.cw || ch !== this.ch) {
      this.canvas.width = cw
      this.canvas.height = ch
      this.cw = cw
      this.ch = ch
    }
    const ctx = this.ctx
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, cw, ch)
    const seed = this.I('seed', 0) * 101
    let n = D * 17.13 + seed
    const rnd = (): number => {
      n = (n * 9301 + 49297) % 233280
      return n / 233280
    }
    // which words this drawing
    const lines = this.words.split('\n').map((l) => l.trim()).filter((l) => l.length)
    if (!lines.length) lines.push('LOOK')
    const show = Math.round(this.I('show', SHOW_ALL))
    let put: string[]
    if (show === SHOW_LINE) put = [lines[D % lines.length]]
    else if (show === SHOW_WORD) {
      const ws = lines.join(' ').split(/\s+/).filter((x) => x)
      put = [ws[D % ws.length]]
    } else if (show === SHOW_LETTERS) {
      // written out one letter a drawing, held a moment, then written again
      const all = lines.join('\n')
      const total = all.replace(/\n/g, '').length
      const k = D % (total + 6)
      let left = Math.min(k + 1, total)
      put = []
      for (const l of lines) {
        if (left <= 0) break
        put.push(l.slice(0, left))
        left -= l.length
      }
    } else put = lines
    const size = this.I('size', 0.5)
    const jitter = this.I('jitter', 0.35)
    const weight = Math.round(100 + 800 * Math.max(0, Math.min(1, this.I('nail', 0.15))))
    const lean = this.I('lean', 0.15)
    const place = Math.round(this.I('place', 0))
    const font = (px: number): string => `${Math.min(900, weight)} ${px}px ${this.I('hand', 0) > 0.5 ? 'Georgia, "Times New Roman", serif' : '"Segoe UI", "Helvetica Neue", Arial, sans-serif'}`
    // the biggest size the lines fit at, scaled by SIZE
    let px = ch * (0.12 + 0.5 * size) / Math.max(1, put.length) * (place === 2 ? 0.6 : 1)
    ctx.font = font(100)
    const widest = Math.max(...put.map((l) => ctx.measureText(l).width / 100), 0.01)
    if (place !== 2) px = Math.min(px, (cw * 0.9) / widest)
    px = Math.max(10, px)
    ctx.font = font(px)
    ctx.fillStyle = '#fff'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    const lh = px * 1.15
    const draw = (s: string, x0: number, y0: number, along: 'x' | 'y'): void => {
      // letter by letter, each a little off its place
      const ws = [...s].map((c) => ctx.measureText(c).width)
      const total = ws.reduce((a, b) => a + b, 0)
      let x = along === 'x' ? x0 - total / 2 : x0
      let y = along === 'y' ? y0 - (s.length * lh * 0.9) / 2 : y0
      for (let i = 0; i < s.length; i++) {
        const cwid = along === 'x' ? ws[i] : 0
        const jx = (rnd() - 0.5) * jitter * px * 0.25
        const jy = (rnd() - 0.5) * jitter * px * 0.25
        const r = (rnd() - 0.5) * jitter * 0.5 - lean * 0.3
        const sc = 1 + (rnd() - 0.5) * jitter * 0.35
        ctx.save()
        ctx.translate(x + cwid / 2 + jx, y + jy)
        ctx.rotate(r)
        ctx.scale(sc, sc)
        ctx.fillText(s[i], 0, 0)
        ctx.restore()
        if (along === 'x') x += ws[i]
        else y += lh * 0.9
      }
    }
    if (place === 1) {
      // scattered : each line somewhere else on every drawing
      for (const l of put) draw(l, cw * (0.2 + 0.6 * rnd()), ch * (0.15 + 0.7 * rnd()), 'x')
    } else if (place === 2) {
      // down the strip : the letters one under another, as along a film's length
      const cols = put.length
      put.forEach((l, i) => draw(l, cw * (0.5 + (i - (cols - 1) / 2) * 0.12), ch * 0.5, 'y'))
    } else {
      const y0 = ch / 2 - ((put.length - 1) * lh) / 2
      put.forEach((l, i) => draw(l, cw / 2, y0 + i * lh, 'x'))
    }
    gl.bindTexture(gl.TEXTURE_2D, this.mask)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.bindTexture(gl.TEXTURE_2D, null)
  }

  render(targetFbo: WebGLFramebuffer, clockSec: number): void {
    const g = this.g
    const gl = g.gl
    const dt = this.clock.tick(clockSec)
    const rate = Math.max(0.25, Math.min(24, this.I('rate', 8)))
    this.phase += dt * rate
    // the sound's hits bring the next drawing at once
    const aud = this.I('audio', 0)
    if (aud > 0 && audioBus.feature('transient') > 0.95 && Math.random() < aud * 0.5) this.phase = Math.floor(this.phase) + 1
    const D = Math.floor(this.phase) % 100000
    if (D !== this.drawn || this.wordsDirty) {
      this.write(D)
      this.drawn = D
      this.wordsDirty = false
    }
    if (!this.prog.ok) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo)
      gl.viewport(0, 0, this.w, this.h)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return
    }
    const p = this.prog.use()
    const dome = domeFill() > 0
    gl.uniform2f(p.u('RENDERSIZE'), this.w, this.h)
    gl.uniform1f(p.u('uD'), D)
    gl.uniform1f(p.u('uTremble'), this.I('tremble', 0.3))
    gl.uniform1f(p.u('uBreaks'), this.I('breaks', 0.35))
    gl.uniform1f(p.u('uDepth'), this.I('depth', 0.8))
    gl.uniform1f(p.u('uGlow'), this.I('glow', 0.5))
    gl.uniform1f(p.u('uBg'), Math.round(this.I('ground', 0)))
    gl.uniform1f(p.u('uFlicker'), this.I('flicker', 0.4))
    gl.uniform1f(p.u('uGrain'), this.I('grain', 0.4))
    gl.uniform1f(p.u('uCover'), this.I('cover', 0.5))
    gl.uniform1f(p.u('uSeed'), this.I('seed', 0))
    gl.uniform1f(p.u('uAspect'), dome ? 1 : this.w / Math.max(1, this.h))
    gl.uniform1f(p.u('uHasSide'), this.side ? 1 : 0)
    gl.uniform3fv(p.u('uLight'), col(this.inputs, 'light', [0.95, 0.93, 0.88]))
    gl.uniform3fv(p.u('uDye'), col(this.inputs, 'dye', [0.75, 0.2, 0.12]))
    gl.uniform1i(p.u('uMask'), 0)
    gl.uniform1i(p.u('uSide'), 1)
    g.bind(0, this.mask)
    g.bind(1, this.side)
    g.draw(targetFbo, this.w, this.h)
    g.done(2)
  }

  dispose(): void {
    this.g.gl.deleteTexture(this.mask)
    this.g.dispose()
  }
}
