// sharedProgram : ONE linked program per context and source pair, kept for the
// context's life and never freed with the object that asked for it.
//
// A stage made again mid-show (a film's grain, the Finalizer's film stages in a
// live transition's fresh scene : Compositor.detachScene) linked its program
// again and asked its status at once : on ANGLE / D3D that waits for the driver,
// behind any compile the engine runs in the background (isfAsync.ts), hundreds
// of ms of frozen frame. Shared, it links once (at the engine's start where it
// is warmed) and every later instance takes it as it is.

import { glGeneration } from './glGeneration'

const cache = new WeakMap<WebGL2RenderingContext, { gen: number; progs: Map<string, WebGLProgram> }>()

/** The program for this vertex + fragment source (attribute 0 bound to `attr`),
 *  linked once per context. Never delete it : it is shared. */
export function sharedProgram(gl: WebGL2RenderingContext, vs: string, fs: string, label: string, attr = 'p'): WebGLProgram {
  let c = cache.get(gl)
  // (a GPU reset kills every program while the context object lives on)
  if (!c || c.gen !== glGeneration()) {
    c = { gen: glGeneration(), progs: new Map() }
    cache.set(gl, c)
  }
  const key = attr + '\u0000' + vs + '\u0000' + fs
  const have = c.progs.get(key)
  if (have) return have
  const compile = (type: number, src: string): WebGLShader => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(`[${label}] compile:`, gl.getShaderInfoLog(s))
    return s
  }
  const p = gl.createProgram()!
  const v = compile(gl.VERTEX_SHADER, vs)
  const f = compile(gl.FRAGMENT_SHADER, fs)
  gl.attachShader(p, v)
  gl.attachShader(p, f)
  gl.bindAttribLocation(p, 0, attr)
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(`[${label}] link:`, gl.getProgramInfoLog(p))
  gl.deleteShader(v)
  gl.deleteShader(f)
  c.progs.set(key, p)
  return p
}
