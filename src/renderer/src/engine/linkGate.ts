// linkGate : how many of the engine's programs link at once.
//
// The background links (isfAsync.ts, organicGL Prog, NodeGL) leave the frame
// alone, but the driver makes the D3D shaders one at a time : with ten of ours
// queued (300-400 ms each in LoadTaskD3D), Chromium's OWN link for the
// interface (Skia, the GPU raster of the panels) waited behind all of them, on
// the GPU process's main thread : a 560 ms frozen frame on a Randomize, with no
// long task in the page (traced 2026-11-29 : RasterDecoderImpl::DoEndRaster ->
// Program::MainLinkLoadEvent::wait). So at most LINK_LIMIT of ours are linking
// at any time; the rest wait here and go as places free up (pump, once a frame).

const LINK_LIMIT = 1

interface Linking { gl: WebGL2RenderingContext; p: WebGLProgram; at: number }
// A place is given back after this long whatever happens (a program deleted
// while it linked answers no status at all : it must never hold its place).
const LINK_MAX_MS = 4000
const linking: Linking[] = []
const waiting: Array<() => void> = []
const exts = new WeakMap<WebGL2RenderingContext, { COMPLETION_STATUS_KHR: number } | null>()

function ext(gl: WebGL2RenderingContext): { COMPLETION_STATUS_KHR: number } | null {
  let x = exts.get(gl)
  if (x === undefined) {
    x = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null
    exts.set(gl, x)
  }
  return x
}

function prune(): void {
  for (let i = 0; i < linking.length; i++) {
    const { gl, p } = linking[i]
    const x = ext(gl)
    let done = true
    try {
      // (null : the program was deleted meanwhile, which counts as done)
      done = !x || gl.isContextLost() || gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR) !== false || performance.now() - linking[i].at > LINK_MAX_MS
    } catch { done = true }
    if (done) linking.splice(i--, 1)
  }
}

/** Is there a free place to link now? */
export function canLink(): boolean {
  if (linking.length < LINK_LIMIT) return true
  prune()
  return linking.length < LINK_LIMIT
}

/** A program was just given to linkProgram : it holds a place until linked. */
export function noteLink(gl: WebGL2RenderingContext, p: WebGLProgram): void {
  if (ext(gl)) linking.push({ gl, p, at: performance.now() })
}

/** Link now if there is a place, else when one frees up (`issue` runs then). */
export function queueLink(issue: () => void): void {
  if (!waiting.length && canLink()) issue()
  else waiting.push(issue)
}

/** Once a frame : what waits goes into the free places. */
export function pumpLinks(): void {
  if (!waiting.length) return
  while (waiting.length && canLink()) waiting.shift()!()
}

/** Programs of ours waiting for a place or linking (tests). */
export function linkGateDebug(): { linking: number; waiting: number } {
  return { linking: linking.length, waiting: waiting.length }
}
