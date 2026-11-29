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
//   · prefetch() : a composition about to play (a scene recalled, a Randomize, a
//     cue armed) : its shaders start compiling before anyone asks, so by the
//     time the morph / transition wants them they are there.
// Without the extension (an old driver), take() compiles on the spot, as before.

import { Renderer as ISFRenderer, Parser as ISFParser } from 'interactive-shader-format'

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
  parser: ParsedIsf
  at: number // started (ms)
}

interface Entry {
  source: string
  compiles: Compile[] // linking (or linked, not built yet)
  ready: Array<{ r: ISFRenderer; at: number }> // built, nobody has taken them yet
  failed: boolean // the source does not compile : take() answers null
  live: number // renderers of this shader handed out and not disposed yet
}

// Built renderers / finished compiles nobody took this long are let go (a
// prefetched scene that was never recalled after all).
const UNCLAIMED_MS = 30_000
// At most this many finished compiles turned into renderers per frame (each
// build makes a few small synchronous GL calls).
const BUILDS_PER_TICK = 3
const BUILD_MS_PER_TICK = 4

type Tagged = ISFRenderer & { __opsiaIsfId?: string }

export class IsfLoader {
  private entries = new Map<string, Entry>()
  private ext: { COMPLETION_STATUS_KHR: number } | null
  // A renderer taken from here and disposed : its shader is no longer live.
  private disposed = (r: ISFRenderer): void => {
    const id = (r as Tagged).__opsiaIsfId
    if (!id) return
    ;(r as Tagged).__opsiaIsfId = undefined
    const e = this.entries.get(id)
    if (e && e.live > 0) e.live--
  }

  constructor(private gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null
    onIsfDispose(this.disposed)
  }

  /** True when compiles run in the background (the extension is there). */
  get background(): boolean {
    return !!this.ext
  }

  private entry(id: string, source: string): Entry {
    let e = this.entries.get(id)
    if (e && e.source !== source) {
      // the shader changed under the same id (the Source Editor) : drop the old work
      this.drop(e)
      e = undefined
    }
    if (!e) {
      e = { source, compiles: [], ready: [], failed: false, live: 0 }
      this.entries.set(id, e)
    }
    return e
  }

  private drop(e: Entry): void {
    for (const c of e.compiles) this.free(c)
    e.compiles = []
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

  /** Is a compile of `id` running or a renderer of it waiting to be taken? */
  has(id: string, source: string): boolean {
    const e = this.entries.get(id)
    return !!e && e.source === source && (e.compiles.length > 0 || e.ready.length > 0 || e.failed)
  }

  /** Renderers of `id` playing in the engine (taken from here, not disposed). */
  liveCount(id: string): number {
    return this.entries.get(id)?.live ?? 0
  }

  /** Begin compiling `id` in the background (one more renderer of it). False
   *  when the source does not parse (then take() answers null). */
  start(id: string, source: string, now = performance.now()): boolean {
    const e = this.entry(id, source)
    if (e.failed) return false
    let parser: ParsedIsf
    try {
      const p = new ISFParser() as unknown as ParsedIsf & { parse: (f: string) => void }
      p.parse(source)
      parser = p
    } catch (err) {
      e.failed = true
      console.error('[ISF] threw while loading', id, err instanceof Error ? err.message : String(err))
      return false
    }
    if (!parser.valid) {
      e.failed = true
      console.error('[ISF] load failed for', id, parser.error)
      return false
    }
    const gl = this.gl
    const v = gl.createShader(gl.VERTEX_SHADER)
    const f = gl.createShader(gl.FRAGMENT_SHADER)
    const p = gl.createProgram()
    if (!v || !f || !p) return false
    gl.shaderSource(v, parser.vertexShader)
    gl.compileShader(v)
    gl.shaderSource(f, parser.fragmentShader)
    gl.compileShader(f)
    gl.attachShader(p, v)
    gl.attachShader(p, f)
    gl.linkProgram(p) // no status asked here : that is what would wait
    e.compiles.push({ v, f, p, parser, at: now })
    return true
  }

  /** Has this compile finished linking? Never waits. */
  private done(c: Compile): boolean {
    return !this.ext || !!this.gl.getProgramParameter(c.p, this.ext.COMPLETION_STATUS_KHR)
  }

  /** Every compile of `id` started so far has finished (or there is a renderer). */
  settled(id: string): boolean {
    const e = this.entries.get(id)
    if (!e) return false
    if (e.failed || e.ready.length) return true
    return e.compiles.length > 0 && e.compiles.every((c) => this.done(c))
  }

  /** A renderer of `id` ready to play : undefined while it compiles (started
   *  here if nothing is under way), null when the source does not compile. */
  take(id: string, source: string, canStart: () => boolean = () => true): ISFRenderer | null | undefined {
    const e = this.entry(id, source)
    if (e.failed) return null
    let r = e.ready.shift()?.r
    if (!r) {
      const i = e.compiles.findIndex((c) => this.done(c))
      if (i >= 0) {
        const [c] = e.compiles.splice(i, 1)
        r = this.build(id, e, c) ?? undefined
        if (!r) return e.failed ? null : undefined
      }
    }
    if (r) {
      e.live++
      ;(r as Tagged).__opsiaIsfId = id
      return r
    }
    if (!e.compiles.length && canStart()) this.start(id, source)
    return e.failed ? null : undefined
  }

  /** Turn a finished compile into an ISF renderer around its program (the
   *  runtime's own setup, minus the compile). Null : it did not compile. */
  private build(id: string, e: Entry, c: Compile): ISFRenderer | null {
    const gl = this.gl
    if (!gl.getProgramParameter(c.p, gl.LINK_STATUS)) {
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
      const r = new ISFRenderer(gl) as ISFRenderer & Record<string, unknown>
      const paint = r.paintProgram as { constructor: { prototype: object } }
      const prog = Object.assign(Object.create(paint.constructor.prototype), {
        gl, vShader: c.v, fShader: c.f, program: c.p, locations: {}
      }) as { bindVertices: () => void }
      // the runtime's setupGL, with the program already linked
      r.setupGL = function (this: { program: unknown; generatePersistentBuffers: () => void }): void {
        this.program = prog
        prog.bindVertices()
        this.generatePersistentBuffers()
      }
      ;(r as unknown as { sourceChanged: (f: string, v: string, m: ParsedIsf) => void }).sourceChanged(c.parser.fragmentShader, c.parser.vertexShader, c.parser)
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

  /** Once a frame : finished prefetches become renderers (a few per frame), and
   *  work nobody claimed is let go. */
  tick(now: number): void {
    const t0 = performance.now()
    let built = 0
    for (const [id, e] of this.entries) {
      if (built < BUILDS_PER_TICK && performance.now() - t0 < BUILD_MS_PER_TICK) {
        for (let i = 0; i < e.compiles.length && built < BUILDS_PER_TICK; i++) {
          const c = e.compiles[i]
          if (!this.done(c)) continue
          e.compiles.splice(i--, 1)
          const r = this.build(id, e, c)
          if (r) e.ready.push({ r, at: now })
          built++
        }
      }
      for (let i = 0; i < e.ready.length; i++) {
        if (now - e.ready[i].at < UNCLAIMED_MS) continue
        try { e.ready[i].r.cleanup() } catch { /* context gone */ }
        e.ready.splice(i--, 1)
      }
      for (let i = 0; i < e.compiles.length; i++) {
        if (now - e.compiles[i].at < UNCLAIMED_MS) continue
        this.free(e.compiles[i])
        e.compiles.splice(i--, 1)
      }
      if (!e.compiles.length && !e.ready.length && !e.live && !e.failed) this.entries.delete(id)
    }
  }

  /** The engine is going away : free everything still waiting. */
  dispose(): void {
    offIsfDispose(this.disposed)
    for (const e of this.entries.values()) this.drop(e)
    this.entries.clear()
  }
}

// Renderer disposals, told by the texture bridge's cleanup() (a real disposal,
// not the runtime's setupGL clearing the previous source).
const disposeHooks = new Set<(r: ISFRenderer) => void>()
function onIsfDispose(fn: (r: ISFRenderer) => void): void {
  disposeHooks.add(fn)
}
function offIsfDispose(fn: (r: ISFRenderer) => void): void {
  disposeHooks.delete(fn)
}
/** isfTextureBridge : a renderer was disposed. */
export function isfDisposed(r: ISFRenderer): void {
  for (const fn of disposeHooks) fn(r)
}
