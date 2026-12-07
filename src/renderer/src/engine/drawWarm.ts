// drawWarm : every program the engine has linked gets drawn once at launch.
//
// On a FRESH launch, 1-8 of the first 40 Randomize / dice deals froze the
// picture 0.2-2.4 s with nothing linked of ours (measured 2026-11-29, RTX 4070,
// test copy, `tools/transition-probe.cjs --mix 40` : 5, 5, 6 and 8 over 50 ms on
// four launches), while a warm run of the same app stayed under 50 ms. A trace
// showed a 782 ms WebGL flush on the GPU process's main thread with nothing
// inside it, and a first-draw log (every program's first drawArrays, wrapped on
// the prototype) put the spikes on programs drawn for the FIRST time : the
// driver finishes a program's shaders on its first draw, on that thread. The
// launch warm-up drew every registry shader, but not the programs the engine
// makes beside them : the layer A/B mix, the Reagent and group passes, the loop
// delay ring, Parametric, the node passes (Toile, Melt, Datamosh's flow steps),
// a native's other looks... linked at engine start, first drawn in the middle of
// a show.
//
// So the engine's context counts the programs linked on it and the ones drawn,
// and `drawUndrawn` draws each program that was linked and never drawn once,
// into a private 8x8 target, at the end of the launch warm-up. Uniforms keep
// their values (a draw sets none); nothing reaches the picture.

interface Track {
  pending: Set<WebGLProgram> // linked, never drawn
  cur: WebGLProgram | null
}

const tracks = new WeakMap<WebGL2RenderingContext, Track>()

/** Count the programs linked and drawn on `gl` from now on (once per context;
 *  call it before anything links a program on it). */
export function trackDraws(gl: WebGL2RenderingContext): void {
  if (tracks.has(gl)) return
  const t: Track = { pending: new Set(), cur: null }
  tracks.set(gl, t)
  // (wrapped on the CONTEXT, not the prototype : only the engine's context, and
  // before makeRedirectableGL caches its bound methods. Each call goes on to the
  // prototype's method as it is THEN, so a debugger's later wrap still sees it.)
  const P = WebGL2RenderingContext.prototype
  gl.linkProgram = (p: WebGLProgram) => { t.pending.add(p); P.linkProgram.call(gl, p) }
  gl.deleteProgram = (p: WebGLProgram | null) => { if (p) t.pending.delete(p); P.deleteProgram.call(gl, p) }
  gl.useProgram = (p: WebGLProgram | null) => { t.cur = p; P.useProgram.call(gl, p) }
  const seen = (): void => { if (t.cur && t.pending.size) t.pending.delete(t.cur) }
  gl.drawArrays = (m: number, f: number, n: number) => { seen(); P.drawArrays.call(gl, m, f, n) }
  gl.drawElements = (m: number, n: number, ty: number, o: number) => { seen(); P.drawElements.call(gl, m, n, ty, o) }
  gl.drawArraysInstanced = (m: number, f: number, n: number, k: number) => { seen(); P.drawArraysInstanced.call(gl, m, f, n, k) }
  gl.drawElementsInstanced = (m: number, n: number, ty: number, o: number, k: number) => { seen(); P.drawElementsInstanced.call(gl, m, n, ty, o, k) }
  gl.drawRangeElements = (m: number, s: number, e: number, n: number, ty: number, o: number) => { seen(); P.drawRangeElements.call(gl, m, s, e, n, ty, o) }
}

/** Programs linked on `gl` and never drawn (0 when nothing is tracked). */
export function undrawnCount(gl: WebGL2RenderingContext): number {
  return tracks.get(gl)?.pending.size ?? 0
}

// texture units emptied around the warm draws (the engine binds within 0-15)
const UNITS = 16

let target: { gl: WebGL2RenderingContext; fbo: WebGLFramebuffer; tex: WebGLTexture; vao: WebGLVertexArrayObject } | null = null

/** Draw each program linked and never drawn once, into a private 8x8 target,
 *  for up to `budgetMs`. A program still linking is left for a later call.
 *  Returns how many are still waiting (linking, or past the budget). */
export function drawUndrawn(gl: WebGL2RenderingContext, budgetMs: number): number {
  const t = tracks.get(gl)
  if (!t || !t.pending.size || gl.isContextLost()) return 0
  if (!target || target.gl !== gl) {
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 8, 8, 0, gl.RGBA, gl.HALF_FLOAT, null)
    gl.bindTexture(gl.TEXTURE_2D, null)
    const fbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    // its own VAO (attribute 0 a full-screen triangle; the rest read their
    // defaults) : the ISF runtime's state lives in the default VAO
    const vao = gl.createVertexArray()!
    gl.bindVertexArray(vao)
    const buf = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindVertexArray(null)
    target = { gl, fbo, tex, vao }
  }
  const x = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null
  const t0 = performance.now()
  const caps = [gl.BLEND, gl.SCISSOR_TEST, gl.CULL_FACE, gl.RASTERIZER_DISCARD].filter((c) => gl.isEnabled(c))
  for (const c of caps) gl.disable(c)
  // the texture units emptied while it draws, then given back as they were : a
  // texture left bound on a unit would make a program's other sampler type
  // refuse the draw (and a unit set up once and relied on must come back)
  const unit = gl.getParameter(gl.ACTIVE_TEXTURE) as number
  const binds: Array<[number, number, WebGLTexture]> = []
  for (let u = 0; u < UNITS; u++) {
    gl.activeTexture(gl.TEXTURE0 + u)
    for (const [kind, q] of [[gl.TEXTURE_2D, gl.TEXTURE_BINDING_2D], [gl.TEXTURE_2D_ARRAY, gl.TEXTURE_BINDING_2D_ARRAY], [gl.TEXTURE_3D, gl.TEXTURE_BINDING_3D], [gl.TEXTURE_CUBE_MAP, gl.TEXTURE_BINDING_CUBE_MAP]]) {
      const b = gl.getParameter(q) as WebGLTexture | null
      if (b) { binds.push([u, kind, b]); gl.bindTexture(kind, null) }
    }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo)
  gl.viewport(0, 0, 8, 8)
  gl.bindVertexArray(target.vao)
  let drew = 0
  for (const p of [...t.pending]) {
    if (performance.now() - t0 > budgetMs) break
    // (still linking : asking LINK_STATUS now would wait for it)
    if (x && gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR) === false) continue
    t.pending.delete(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) continue
    gl.useProgram(p)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    drew++
  }
  gl.useProgram(null)
  gl.bindVertexArray(null)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  for (const [u, kind, b] of binds) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(kind, b) }
  gl.activeTexture(unit)
  for (const c of caps) gl.enable(c)
  // a program whose outputs did not fit this target refused its draw : that
  // error stays here, not in the next reader's getError
  if (drew) for (let k = 0; k < 8 && gl.getError() !== gl.NO_ERROR; k++) { /* drained */ }
  return t.pending.size
}
