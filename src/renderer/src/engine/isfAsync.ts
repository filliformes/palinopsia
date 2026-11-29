// isfAsync : ISF shaders compiled in the BACKGROUND, so a scene change never
// stops the picture.
//
// The stock runtime compiles and links in its constructor and asks for the link
// status right away. On ANGLE (Windows → D3D11) that status call waits for the
// whole compile, and for the driver's own work behind it : measured 2026-11-29
// on an RTX 4070, a scene recall of the owner's Mouvement_Jam2 froze the frame
// 400 to 1700 ms, EVEN on programs the launch warm-up had put in the GPU
// program cache (the trace : one `LoadTaskD3D::load`, a cache HIT, taking
// 250-850 ms in the driver, and the render loop waiting on it through
// getProgramParameter). The per-frame compile budget cannot help : the first
// compile of a frame always goes through, and one is enough to freeze it.
//
// KHR_parallel_shader_compile lets a program link on the GPU process's worker
// threads while the frames go on : the engine asks COMPLETION_STATUS_KHR (never
// blocks, ~0.1 ms) once a frame, and only builds the ISF renderer around the
// program once it is done. Measured : six real compiles took 381 ms in the
// background while the frames stayed under 18 ms (412 ms of frozen frame the
// old way).
//
// Two ways in :
//   · take() : a layer / rack / background wants this shader. A ready renderer
//     if there is one (built from a finished compile), else undefined (the
//     compile is started, the caller keeps what it plays and asks again next
//     frame), or null when the source does not compile (logged once, as before).
//   · start() through Compositor.prefetch : a composition about to play (a
//     scene recalled, a Randomize, a cue armed) : its shaders start compiling
//     before anyone asks, so by the time the morph / transition wants them they
//     are there.
// Without the extension (an old driver), the engine compiles on the spot, as before.
//
// Two traps the measurements showed (trace : Program::MainLinkLoadEvent::wait) :
//   · ANY program whose link status is asked while background loads run waits
//     for the driver behind them : the runtime's own paint-to-screen program,
//     linked again in every renderer's constructor, waited 240-330 ms behind a
//     scene's loads. So every renderer shares ONE paint program, linked once
//     with the engine, and the natives that link their own (native sources and
//     nodes) wait for the loader to be idle (busy()) before they are made;
//   · twenty compiles at once queue in the driver all the same : at most
//     MAX_IN_FLIGHT run, the rest wait their turn here (a requested one first);
//   · a NEW program's first draw still costs the GPU process 200-600 ms in the
//     driver (traced : untraced work inside a WebGL flush on CrGpuMain), even
//     when its link was a cache hit. So a disposed renderer's program comes back
//     here, linked and already drawn (the bridge's cleanup), and the next
//     renderer of that shader is built around it : no new driver work. The
//     launch warm-up's programs stay this way too, so a shader's first use in a
//     show is a reuse. At most POOLED_PER_ID kept per shader.

import { Renderer as ISFRenderer, Parser as ISFParser } from 'interactive-shader-format'
import { glGeneration } from './glGeneration'
import { canLink, noteLink } from './linkGate'

interface ParsedIsf {
  valid: boolean
  error?: unknown
  fragmentShader: string
  vertexShader: string
}

interface Compile {
  v: WebGLShader
  f: WebGLShader
  p: WebGLProgram
  parser: ParsedIsf | null // null : a kept program (parse the source again to build)
  at: number // started (ms)
  kept?: boolean // a program handed back by a disposed renderer (see the header)
  linkedAt?: number // when the link was seen complete
}

interface Entry {
  source: string
  queued: number // compiles asked for, waiting for a free place (MAX_IN_FLIGHT)
  compiles: Compile[] // linking (or linked, not built yet)
  ready: Array<{ r: ISFRenderer; at: number }> // built, nobody has taken them yet
  failed: boolean // the source does not compile : take() answers null
  live: number // renderers of this shader handed out and not disposed yet
}

interface PaintProgram {
  use: () => void
  getUniformLocation: (n: string) => WebGLUniformLocation | null
  constructor: { prototype: object }
}

// Built renderers / finished compiles nobody took this long are let go (a
// prefetched scene that was never recalled after all).
const UNCLAIMED_MS = 30_000
// At most this many finished compiles turned into renderers per frame (each
// build makes a few small synchronous GL calls).
const BUILDS_PER_TICK = 3
const BUILD_MS_PER_TICK = 4
// Compiles running at once (the rest queue here).
const MAX_IN_FLIGHT = 4
// A new program is first drawn this long after its link completed : drawn at
// once, its first frame waited on the GPU process for the driver's own work on
// it (200-900 ms, untraced, measured on Randomize spikes 2026-11-29).
export const SETTLE_MS = 250
// Programs kept per shader for reuse (see the header).
const POOLED_PER_ID = 2

type Tagged = ISFRenderer & {
  __opsiaIsfId?: string
  __opsiaIsfSource?: string
  gl?: WebGL2RenderingContext
  program?: { vShader?: WebGLShader; fShader?: WebGLShader; program?: WebGLProgram }
}

// One loader per context and GPU generation : an engine rebuilt on the same
// canvas (the dome on or off, a new composition size) keeps every warm program
// (a rebuild used to start cold : shaped transitions on the dome then stalled
// 0.4-1.2 s as each shader's first draw paid the driver again).
const loaders = new WeakMap<WebGL2RenderingContext, { gen: number; loader: IsfLoader }>()

export class IsfLoader {
  /** The loader for this context (made on first use; a new one after a GPU reset). */
  static forGL(gl: WebGL2RenderingContext): IsfLoader {
    const gen = glGeneration()
    const have = loaders.get(gl)
    if (have && have.gen === gen) return have.loader
    const loader = new IsfLoader(gl)
    loaders.set(gl, { gen, loader })
    return loader
  }

  private entries = new Map<string, Entry>()
  private ext: { COMPLETION_STATUS_KHR: number } | null
  // ids waiting for a place, in order (a requested one goes first)
  private order: string[] = []
  private inFlight = 0 // compiles issued and still linking (recounted at tick)
  private busyNow = false
  // the paint-to-screen program every renderer shares (see the header)
  private paint: PaintProgram | null = null
  // A renderer taken from here and disposed : its shader is no longer live, and
  // its program comes back for reuse (true : kept, the caller must not free it).
  private gen = glGeneration()
  private disposed = (r: ISFRenderer): boolean => {
    if (this.gen !== glGeneration()) return false // (a loader from before a GPU reset)
    const t = r as Tagged
    const id = t.__opsiaIsfId
    if (!id) return false
    t.__opsiaIsfId = undefined
    const e = this.entries.get(id)
    if (!e) return false
    if (e.live > 0) e.live--
    const pr = t.program
    if (t.gl !== this.gl || !pr?.program || !pr.vShader || !pr.fShader || t.__opsiaIsfSource !== e.source) return false
    if (e.compiles.filter((c) => c.kept).length >= POOLED_PER_ID) return false
    e.compiles.push({ v: pr.vShader, f: pr.fShader, p: pr.program, parser: null, at: performance.now(), kept: true })
    return true
  }

  constructor(private gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null
    onIsfDispose(this.disposed)
    if (this.ext) {
      try {
        gl.bindVertexArray(null)
        // (a renderer made only for its paint program, which is kept : nothing
        // else of it was built)
        this.paint = (new ISFRenderer(gl) as unknown as { paintProgram: PaintProgram }).paintProgram
      } catch (err) {
        console.warn('[ISF] background compiles off :', err)
        this.ext = null
      }
    }
  }

  /** True when compiles run in the background (the extension is there). */
  get background(): boolean {
    return !!this.ext
  }

  /** Compiles under way or queued : a native about to link its own programs
   *  waits until this is false (it would wait behind ours, see the header). */
  busy(): boolean {
    return this.busyNow
  }

  private entry(id: string, source: string): Entry {
    let e = this.entries.get(id)
    let live = 0
    if (e && e.source !== source) {
      // the shader changed under the same id (the Source Editor) : drop the old work
      this.drop(e)
      live = e.live
      e = undefined
    }
    if (!e) {
      e = { source, queued: 0, compiles: [], ready: [], failed: false, live }
      this.entries.set(id, e)
    }
    return e
  }

  private drop(e: Entry): void {
    for (const c of e.compiles) this.free(c)
    e.compiles = []
    e.queued = 0
    for (const x of e.ready) {
      try { x.r.cleanup() } catch { /* context gone */ }
    }
    e.ready = []
  }

  private free(c: Compile): void {
    const gl = this.gl
    try {
      gl.deleteShader(c.v)
      gl.deleteShader(c.f)
      gl.deleteProgram(c.p)
    } catch { /* context gone */ }
  }

  /** Is a compile of `id` queued or running, or a renderer of it waiting? */
  has(id: string, source: string): boolean {
    const e = this.entries.get(id)
    return !!e && e.source === source && (e.queued > 0 || e.compiles.length > 0 || e.ready.length > 0 || e.failed)
  }

  /** Renderers of `id` on their way or waiting : queued, compiling, kept or
   *  built (a shaped transition's incoming scene needs its own, Compositor
   *  prefetch `fresh`); `done` : only those ready to be taken now. */
  spare(id: string, done = false): number {
    const e = this.entries.get(id)
    if (!e) return 0
    if (done) return e.ready.length + e.compiles.filter((c) => this.done(c)).length
    return e.queued + e.compiles.length + e.ready.length
  }

  /** Renderers of `id` playing in the engine (taken from here, not disposed). */
  liveCount(id: string): number {
    return this.entries.get(id)?.live ?? 0
  }

  /** Ask for one more renderer of `id`, compiled in the background : at once
   *  when there is a place, else queued (`first` : ahead of the prefetches). */
  start(id: string, source: string, now = performance.now(), first = false): void {
    const e = this.entry(id, source)
    if (e.failed) return
    this.busyNow = true
    if (this.inFlight < MAX_IN_FLIGHT && canLink()) {
      this.issue(id, e, now)
      return
    }
    e.queued++
    if (first) this.order.unshift(id)
    else this.order.push(id)
  }

  /** Compile now, without asking how it went (that is what would wait). */
  private issue(id: string, e: Entry, now: number): void {
    let parser: ParsedIsf
    try {
      const p = new ISFParser() as unknown as ParsedIsf & { parse: (f: string) => void }
      p.parse(e.source)
      parser = p
    } catch (err) {
      e.failed = true
      console.error('[ISF] threw while loading', id, err instanceof Error ? err.message : String(err))
      return
    }
    if (!parser.valid) {
      e.failed = true
      console.error('[ISF] load failed for', id, parser.error)
      return
    }
    const gl = this.gl
    const v = gl.createShader(gl.VERTEX_SHADER)
    const f = gl.createShader(gl.FRAGMENT_SHADER)
    const p = gl.createProgram()
    if (!v || !f || !p) return
    gl.shaderSource(v, parser.vertexShader)
    gl.compileShader(v)
    gl.shaderSource(f, parser.fragmentShader)
    gl.compileShader(f)
    gl.attachShader(p, v)
    gl.attachShader(p, f)
    gl.linkProgram(p)
    noteLink(gl, p)
    e.compiles.push({ v, f, p, parser, at: now })
    this.inFlight++
  }

  /** Has this compile finished linking? Never waits. */
  private done(c: Compile, settle = true): boolean {
    if (c.kept || !this.ext) return true
    if (c.linkedAt === undefined) {
      if (!this.gl.getProgramParameter(c.p, this.ext.COMPLETION_STATUS_KHR)) return false
      c.linkedAt = performance.now()
    }
    // (and a moment more : the driver finishes its own work on a new program in
    // the background, and a first draw right away waited for it, see SETTLE_MS)
    return !settle || performance.now() - c.linkedAt >= SETTLE_MS
  }

  /** Every compile of `id` asked for so far has finished (or a renderer waits). */
  settled(id: string): boolean {
    const e = this.entries.get(id)
    if (!e) return false
    if (e.failed || e.ready.length) return true
    return !e.queued && e.compiles.length > 0 && e.compiles.every((c) => this.done(c))
  }

  /** A renderer of `id` ready to play : undefined while it compiles (asked for
   *  here, ahead of the prefetches, if nothing is under way; `canStart` : the
   *  frame's budget), null when the source does not compile. */
  take(id: string, source: string, canStart: () => boolean = () => true, settle = true): ISFRenderer | null | undefined {
    const e = this.entry(id, source)
    if (e.failed) return null
    let r = e.ready.shift()?.r
    if (!r) {
      const i = e.compiles.findIndex((c) => this.done(c, settle))
      if (i >= 0) {
        const [c] = e.compiles.splice(i, 1)
        r = this.build(id, e, c) ?? undefined
        if (!r) return e.failed ? null : undefined
      }
    }
    if (r) {
      e.live++
      ;(r as Tagged).__opsiaIsfId = id
      ;(r as Tagged).__opsiaIsfSource = e.source
      return r
    }
    if (!e.compiles.length && !e.queued && canStart()) this.start(id, source, performance.now(), true)
    else if (e.queued) {
      // wanted now : ahead of the prefetches still queued
      const at = this.order.indexOf(id)
      if (at > 0) { this.order.splice(at, 1); this.order.unshift(id) }
    }
    return e.failed ? null : undefined
  }

  /** Turn a finished compile into an ISF renderer around its program (the
   *  runtime's own setup, minus the compile). Null : it did not compile. */
  private build(id: string, e: Entry, c: Compile): ISFRenderer | null {
    const gl = this.gl
    if (!c.parser) {
      // a kept program : the runtime's model is made again from the source
      try {
        const p = new ISFParser() as unknown as ParsedIsf & { parse: (f: string) => void }
        p.parse(e.source)
        if (!p.valid) throw new Error('parse')
        c.parser = p
      } catch {
        this.free(c)
        return null
      }
    }
    if (!c.kept && !gl.getProgramParameter(c.p, gl.LINK_STATUS)) {
      const log = gl.getShaderInfoLog(c.f) || gl.getProgramInfoLog(c.p) || 'link'
      console.error('[ISF] load failed for', id, log)
      this.free(c)
      e.failed = true
      return null
    }
    try {
      // The runtime wires each program's quad into the bound VAO : the default
      // one, as for every ISF renderer (see isfTextureBridge's cleanup notes).
      gl.bindVertexArray(null)
      // The shared paint program instead of linking one more (see the header) :
      // a stand-in whose cleanup frees nothing.
      const paint = this.paint!
      const proto = (ISFRenderer as unknown as { prototype: { setupPaintToScreen: () => void } }).prototype
      const own = proto.setupPaintToScreen
      proto.setupPaintToScreen = function (this: { paintProgram: unknown }): void {
        this.paintProgram = { use: () => paint.use(), getUniformLocation: (n: string) => paint.getUniformLocation(n), cleanup: () => {}, bindVertices: () => {} }
      }
      let r: ISFRenderer & Record<string, unknown>
      try {
        r = new ISFRenderer(gl) as ISFRenderer & Record<string, unknown>
      } finally {
        proto.setupPaintToScreen = own
      }
      const prog = Object.assign(Object.create(paint.constructor.prototype), {
        gl, vShader: c.v, fShader: c.f, program: c.p, locations: {}
      }) as { bindVertices: () => void }
      // the runtime's setupGL, with the program already linked
      r.setupGL = function (this: { program: unknown; generatePersistentBuffers: () => void }): void {
        this.program = prog
        prog.bindVertices()
        this.generatePersistentBuffers()
      }
      const parser = c.parser
      ;(r as unknown as { sourceChanged: (f: string, v: string, m: ParsedIsf) => void }).sourceChanged(parser.fragmentShader, parser.vertexShader, parser)
      delete r.setupGL
      if (!r.valid) {
        console.error('[ISF] load failed for', id, r.error)
        try { r.cleanup() } catch { /* half-built */ }
        e.failed = true
        return null
      }
      return r
    } catch (err) {
      console.error('[ISF] threw while loading', id, err instanceof Error ? err.message : String(err))
      this.free(c)
      e.failed = true
      return null
    }
  }

  /** Once a frame : the queue into the free places, finished compiles become
   *  renderers (a few per frame), and work nobody claimed is let go. */
  tick(now: number): void {
    const t0 = performance.now()
    let flying = 0
    for (const e of this.entries.values()) for (const c of e.compiles) if (!c.kept && !this.done(c)) flying++
    this.inFlight = flying
    while (this.inFlight < MAX_IN_FLIGHT && this.order.length && canLink()) {
      const id = this.order.shift()!
      const e = this.entries.get(id)
      if (!e || e.queued <= 0) continue
      e.queued--
      this.issue(id, e, now)
    }
    this.busyNow = this.inFlight > 0 || this.order.length > 0
    let built = 0
    for (const [id, e] of this.entries) {
      for (let i = 0; i < e.compiles.length && built < BUILDS_PER_TICK && performance.now() - t0 < BUILD_MS_PER_TICK; i++) {
        const c = e.compiles[i]
        if (c.kept || !this.done(c)) continue // (a kept program waits for a taker as it is)
        e.compiles.splice(i--, 1)
        const r = this.build(id, e, c)
        if (r) e.ready.push({ r, at: now })
        built++
      }
      for (let i = 0; i < e.ready.length; i++) {
        if (now - e.ready[i].at < UNCLAIMED_MS) continue
        try { e.ready[i].r.cleanup() } catch { /* context gone */ }
        e.ready.splice(i--, 1)
      }
      for (let i = 0; i < e.compiles.length; i++) {
        if (e.compiles[i].kept || now - e.compiles[i].at < UNCLAIMED_MS) continue
        this.free(e.compiles[i])
        e.compiles.splice(i--, 1)
      }
      if (!e.queued && !e.compiles.length && !e.ready.length && !e.live && !e.failed) this.entries.delete(id)
    }
  }

  /** The engine is going away : free everything still waiting. */
  dispose(): void {
    offIsfDispose(this.disposed)
    for (const e of this.entries.values()) this.drop(e)
    this.entries.clear()
    this.order = []
  }

  /** Test builds : what the loader is doing. */
  debug(): { inFlight: number; queued: number; ready: number; entries: number } {
    let ready = 0
    for (const e of this.entries.values()) ready += e.ready.length
    return { inFlight: this.inFlight, queued: this.order.length, ready, entries: this.entries.size }
  }
}

// Renderer disposals, told by the texture bridge's cleanup() (a real disposal,
// not the runtime's setupGL clearing the previous source).
const disposeHooks = new Set<(r: ISFRenderer) => boolean>()
function onIsfDispose(fn: (r: ISFRenderer) => boolean): void {
  disposeHooks.add(fn)
}
function offIsfDispose(fn: (r: ISFRenderer) => boolean): void {
  disposeHooks.delete(fn)
}
/** isfTextureBridge : a renderer was disposed. True : a loader kept its program
 *  (the bridge must not free it). */
export function isfDisposed(r: ISFRenderer): boolean {
  let kept = false
  for (const fn of disposeHooks) if (fn(r)) kept = true
  return kept
}
