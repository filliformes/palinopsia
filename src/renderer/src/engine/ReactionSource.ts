// ReactionSource : the native Reaction generator (id 'reaction'). A Gray-Scott
// reaction-diffusion field : two virtual chemicals (U, V) react and diffuse,
// self-organising into drifting spots, stripes, labyrinths and splitting
// critters. Rebuilt natively (it was an ISF shader) for five reasons :
// - FULL PRECISION : the state lives in 32-bit floats. The ISF version kept it in
//   the runtime's 8-bit persistent buffer, which stalls the slow terms (feed adds
//   ~0.0004 a step, under one 8-bit level) and bands the pattern;
// - THE SAME SIZE AT ANY RESOLUTION : the grid follows the frame height (scale 0
//   = a 1080-row grid, 1 = 216 rows), so 4K and the 4096² dome show the pattern
//   1080p shows, at the same size in the frame;
// - FRAME-RATE INDEPENDENT : `rate` is simulated time per second (60 x rate grid
//   units), stepped in fixed sub-steps no larger than the stable step (1.0), so it
//   runs alike at 30, 60 or 144 fps, and rate can go past the old 1.2 cap;
// - SEAMLESS : the grid is a torus and the display samples it wrapped, so zoom
//   below 1 tiles it without a seam;
// - KNOBS NEVER WIPE IT : a scale change resamples the living pattern onto the new
//   grid instead of restarting it.
// Seeding keeps it alive : sparse blocks of V (the `seeding` knob) nucleate new
// critters and keep it off its frozen fixed point; `regrow ▸` clears to the empty
// U = 1 ground and sparks a fresh scatter. Lit as a surface by the organic relief
// light (relief, light angle), like the rest of the Organic family.
//
// MODE 1 (multi-scale turing, turingSim.ts) : another simulation on the same slot,
// several blur scales competing at every cell, so patterns nest inside patterns;
// a cyclic symmetry, palettes (three colors, height, two colors, contours, molten),
// a click pushes the field, the sound's bands drive the scales. Mode 0 is the
// Gray-Scott field, unchanged : sessions saved before the mode load as they were.

import { EngineGL, FS_HEAD, RELIEF, SlotClock, Edge, num, col, type Prog } from './organicGL'
import type { NativeGenerator } from './nativeGenerators'
// The simulation itself (step, resample, display copy) is shared with the
// Morphogen effect : reactionSim.ts.
import { ReactionSim } from './reactionSim'
import { TuringSim, TURING_ROWS } from './turingSim'
import type { SourcePointer } from './nativeGenerators'
import { audioBus } from './audioIn'

const SHOW_FS = `${FS_HEAD}
uniform sampler2D uV;
uniform float uZoom, uRot, uSharp, uRelief, uAngle, uReliefE;
uniform vec2 uPan;
uniform vec3 uTint;
out vec4 fragColor;
// The display framing : zoom / pan / rotate about the centre, wrapped (a torus).
vec2 reactUV(vec2 uv) {
  vec2 p = uv - 0.5;
  float a = uRot * 3.14159265;
  p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
  return p / max(0.05, uZoom) + uPan * 0.5 + 0.5;
}
float reactV(vec2 uv) {
  float v = texture(uV, reactUV(uv)).r; // REPEAT : the torus wraps in hardware
  return smoothstep(0.08, 0.35, pow(clamp(v, 0.0, 1.0), mix(1.0, 3.0, uSharp)));
}
float og_height(vec2 uv) { return reactV(uv); }
#define OG_RELIEF_E uReliefE
${RELIEF}
void main() {
  vec2 uv = gl_FragCoord.xy / RENDERSIZE;
  float v = reactV(uv);
  vec3 base = vec3(0.02, 0.02, 0.025);
  vec3 flatc = mix(base, uTint, v);
  // Lit : ridges in the tint, grooves a dark shade of it (not black), so the
  // light has a surface to model.
  vec3 alb = mix(uTint * 0.12 + base, uTint, v);
  vec3 c = mix(flatc, og_relief(uv, alb, v, uAngle, uRelief), smoothstep(0.0, 0.25, uRelief));
  fragColor = vec4(c, 1.0);
}`

// The multi-scale Turing field shown : framed like the Gray-Scott one, a palette,
// lit by the same relief light.
const TURING_FS = `${FS_HEAD}
uniform sampler2D uF;
uniform float uZoom, uRot, uSharp, uRelief, uAngle, uReliefE;
uniform vec2 uPan;
uniform vec3 uTint, uMid, uLow;
uniform int uPal;
out vec4 fragColor;
vec2 reactUV(vec2 uv) {
  vec2 p = uv - 0.5;
  float a = uRot * 3.14159265;
  p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
  return p / max(0.05, uZoom) + uPan * 0.5 + 0.5;
}
float tv(vec2 uv) {
  float v = texture(uF, reactUV(uv)).r;
  return clamp(0.5 + 0.5 * v * mix(1.0, 3.0, uSharp * uSharp), 0.0, 1.0);
}
float og_height(vec2 uv) { return tv(uv); }
#define OG_RELIEF_E uReliefE
${RELIEF}
vec3 ramp3(float t) {
  t = smoothstep(0.0, 1.0, t);
  return t < 0.5 ? mix(uLow, uMid, t * 2.0) : mix(uMid, uTint, t * 2.0 - 1.0);
}
void main() {
  vec2 uv = gl_FragCoord.xy / RENDERSIZE;
  float t = tv(uv);
  vec3 alb;
  if (uPal == 1) alb = vec3(t);
  else if (uPal == 2) alb = mix(uLow, uTint, smoothstep(0.0, 1.0, t));
  else if (uPal == 3) {
    // contour bands : seven steps of the ramp, a dark line where they meet
    float s = t * 7.0;
    float lv = floor(s) / 6.0;
    float f = fract(s);
    float w = max(fwidth(s), 1e-4);
    float line = 1.0 - smoothstep(0.0, 1.5 * w, min(f, 1.0 - f));
    alb = mix(ramp3(lv), uLow * 0.5, line * 0.85);
  } else if (uPal == 4) {
    // molten : cooling crust in the hollows, white heat on the ridges
    alb = og_blackbody(mix(700.0, 6200.0, t * t)) * (0.06 + 1.05 * t * t);
  } else alb = ramp3(t);
  vec3 c = mix(alb, og_relief(uv, alb, t, uAngle, uRelief), smoothstep(0.0, 0.25, uRelief));
  fragColor = vec4(c, 1.0);
}`

export class ReactionSource implements NativeGenerator {
  private g: EngineGL
  private sim: ReactionSim
  private show: Prog
  private clock = new SlotClock()
  private regrow = new Edge()
  private pushEv = new Edge()
  private inputs: Record<string, number | number[]> = {}
  private turing: TuringSim
  private turingShow: Prog
  private audio: WebGLTexture | null = null
  private blank: WebGLTexture
  /** Only the multi-scale mode takes the pointer : a Gray-Scott Reaction leaves
   *  clicks to what lies under it (the cursor stays the arrow), as before. */
  pointer?: (ev: SourcePointer) => void

  constructor(gl: WebGL2RenderingContext, private w: number, private h: number) {
    this.g = new EngineGL(gl, 'reaction')
    this.sim = new ReactionSim(this.g)
    this.show = this.g.prog(SHOW_FS)
    // made with the engine (linked in the background) : switching the mode on
    // in a show never waits on a link
    this.turing = new TuringSim(this.g)
    this.turingShow = this.g.prog(TURING_FS)
    this.blank = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.blank)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1))
    gl.bindTexture(gl.TEXTURE_2D, null)
  }

  private mode(): number {
    return Math.round(num(this.inputs, 'mode', 0)) === 1 ? 1 : 0
  }

  private regrowNow(): void {
    if (this.mode() === 1) this.turing.reseed()
    else this.sim.regrow()
  }

  /** A burst somewhere : the multi-scale field pushed up at a random spot. */
  private pushRandom(): void {
    this.turing.inject(0.15 + Math.random() * 0.7, 0.15 + Math.random() * 0.7, 1.6)
  }

  update(inputs: Record<string, number | number[]>): void {
    this.inputs = { ...inputs }
    if (this.regrow.fired(num(inputs, 'reseed', 0))) this.regrowNow()
    if (this.pushEv.fired(num(inputs, 'push', 0)) && this.mode() === 1) this.pushRandom()
  }

  setInput(name: string, value: number | number[]): void {
    this.inputs[name] = value
    if (name === 'reseed' && typeof value === 'number' && this.regrow.fired(value)) this.regrowNow()
    if (name === 'push' && typeof value === 'number' && this.pushEv.fired(value) && this.mode() === 1) this.pushRandom()
  }

  feed(audio: WebGLTexture | null): void {
    this.audio = audio
  }

  private onPointer = (ev: SourcePointer): void => {
    if (ev.phase !== 'down' && ev.phase !== 'move') return
    if (ev.phase === 'move' && Math.random() < 0.5) return
    // the frame point back through the display's zoom / rotate / pan onto the grid
    const zoom = Math.max(0.05, num(this.inputs, 'zoom', 1))
    const a = -num(this.inputs, 'rotate', 0) * Math.PI
    const px = ev.u - 0.5, py = ev.v - 0.5
    const rx = Math.cos(a) * px - Math.sin(a) * py, ry = Math.sin(a) * px + Math.cos(a) * py
    const gu = rx / zoom + num(this.inputs, 'panX', 0) * 0.5 + 0.5
    const gv = ry / zoom + num(this.inputs, 'panY', 0) * 0.5 + 0.5
    const amt = ev.shift || ev.alt ? -1.6 : 1.6
    this.turing.inject(gu - Math.floor(gu), gv - Math.floor(gv), ev.phase === 'move' ? amt * 0.6 : amt)
  }

  pointerHint(): string {
    return 'click or drag : push the pattern up (Shift : down)'
  }

  render(targetFbo: WebGLFramebuffer, clockSec: number): void {
    const g = this.g
    const gl = g.gl
    const mode = this.mode()
    this.pointer = mode === 1 ? this.onPointer : undefined
    if (mode === 1) {
      this.renderTuring(targetFbo, clockSec)
      return
    }
    if (!this.simOk()) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo)
      gl.viewport(0, 0, this.w, this.h)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return
    }
    const scale = Math.max(0, Math.min(1, num(this.inputs, 'scale', 0.4)))
    const sim = this.sim
    sim.ensureGrid(this.w, this.h, scale)
    const dt = this.clock.tick(clockSec)
    sim.run(dt, Math.max(0, num(this.inputs, 'rate', 1)), {
      feed: num(this.inputs, 'feed', 0.037),
      kill: num(this.inputs, 'kill', 0.06),
      seed: num(this.inputs, 'seed', 0.3),
      scale
    })
    // Present : the V field, framed and lit. The relief's difference step spans
    // about one grid cell on screen, so the normals read the pattern, not the
    // bilinear facets between cells.
    const vis = sim.extract()
    const [tr, tg, tb] = col(this.inputs, 'tint', [0.75, 0.78, 0.72])
    this.show.use()
      .i1('uV', 0)
      .f2('RENDERSIZE', this.w, this.h)
      .f1('uZoom', num(this.inputs, 'zoom', 1)).f1('uRot', num(this.inputs, 'rotate', 0))
      .f2('uPan', num(this.inputs, 'panX', 0), num(this.inputs, 'panY', 0))
      .f1('uSharp', num(this.inputs, 'sharp', 0.5))
      .f1('uRelief', num(this.inputs, 'relief', 0.5)).f1('uAngle', num(this.inputs, 'lightAngle', 2.36))
      .f1('uReliefE', Math.max(1.5, Math.min(10, (this.h / sim.gh) * Math.max(1, num(this.inputs, 'zoom', 1)))))
      .f3('uTint', tr, tg, tb)
    g.bind(0, vis)
    g.draw(targetFbo, this.w, this.h)
    g.done(1)
  }

  /** The Gray-Scott programs (the multi-scale ones link on their own time and
   *  never hold this mode back). */
  private simOk(): boolean {
    return this.show.ok && this.sim.ok
  }

  private renderTuring(targetFbo: WebGLFramebuffer, clockSec: number): void {
    const g = this.g
    const gl = g.gl
    const I = (k: string, d: number): number => num(this.inputs, k, d)
    const dt = this.clock.tick(clockSec)
    const t = this.turing
    if (!t.ok || !this.turingShow.ok) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo)
      gl.viewport(0, 0, this.w, this.h)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return
    }
    t.ensureGrid(this.w, this.h)
    const loud = I('audio', 0) > 0 ? audioBus.feature('level') : 0
    t.run(dt, Math.max(0, I('rate', 1)), {
      scales: I('scales', 5),
      size: 0.03 + 0.22 * Math.max(0, Math.min(1, I('scale', 0.4))),
      spread: I('spread', 2),
      inhibit: I('inhibit', 2),
      step: I('step', 0.04),
      symmetry: I('symmetry', 1),
      fineSymmetry: I('fineSymmetry', 0),
      noise: I('seed', 0.3),
      bands: I('audioBands', 0),
      boost: 1 + I('audio', 0) * loud * 3
    }, this.audio, this.blank)
    const [tr, tg, tb] = col(this.inputs, 'tint', [0.75, 0.78, 0.72])
    const [mr, mg, mb] = col(this.inputs, 'color2', [0.77, 0.25, 0.35])
    const [lr, lg, lb] = col(this.inputs, 'ground', [0.055, 0.08, 0.17])
    this.turingShow.use()
      .i1('uF', 0)
      .f2('RENDERSIZE', this.w, this.h)
      .f1('uZoom', I('zoom', 1)).f1('uRot', I('rotate', 0))
      .f2('uPan', I('panX', 0), I('panY', 0))
      .f1('uSharp', I('sharp', 0.5))
      .f1('uRelief', I('relief', 0.5)).f1('uAngle', I('lightAngle', 2.36))
      .f1('uReliefE', Math.max(1.5, Math.min(10, (this.h / TURING_ROWS) * Math.max(1, I('zoom', 1)))))
      .f3('uTint', tr, tg, tb).f3('uMid', mr, mg, mb).f3('uLow', lr, lg, lb)
      .i1('uPal', Math.max(0, Math.min(4, Math.round(I('palette', 0)))))
    g.bind(0, t.field())
    g.draw(targetFbo, this.w, this.h)
    g.done(14)
  }

  dispose(): void {
    this.sim.dispose()
    this.turing.dispose()
    this.g.gl.deleteTexture(this.blank)
    this.g.dispose()
  }
}
