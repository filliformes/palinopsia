// A cloud of points on the GPU, for the engines that draw one from textures (Strata,
// the Point Cloud's file) : its places in an RGBA32F texture and its colors in an
// RGBA8 one, TEX_W points a row, the point i at (i % TEX_W, i / TEX_W). Sent a band of
// rows a frame : the points not sent yet have no alpha (a cleared texture), so a scan
// of millions fills in over a few frames, none of them late.

import type { Cloud } from './strataPlaces'

export const CLOUD_TEX_W = 2048
// The points sent a frame, in rows of CLOUD_TEX_W : 262,144 (4 MB of places, 1 MB of
// colors), so four million fill in over sixteen frames.
const BAND = 128

/** A data texture CLOUD_TEX_W wide (nearest, never flipped). */
export function cloudDataTex(gl: WebGL2RenderingContext, rows: number, data: Float32Array | Uint8Array | null, float: boolean): WebGLTexture {
  const t = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, CLOUD_TEX_W, rows, 0, gl.RGBA, gl.FLOAT, data as Float32Array | null)
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, CLOUD_TEX_W, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, data as Uint8Array | null)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.bindTexture(gl.TEXTURE_2D, null)
  return t
}

/** One cloud's places (times `scale`, w = 1) and colors, sent a band a frame. */
export class CloudTextures {
  readonly n: number
  readonly rows: number
  /** the rows sent so far */
  sent = 0
  readonly pos: WebGLTexture
  readonly col: WebGLTexture

  constructor(private gl: WebGL2RenderingContext, readonly src: Cloud, private scale: number) {
    this.n = src.n
    this.rows = Math.max(1, Math.ceil(src.n / CLOUD_TEX_W))
    this.pos = cloudDataTex(gl, this.rows, null, true)
    this.col = cloudDataTex(gl, this.rows, null, false)
  }

  /** Every point sent. */
  get done(): boolean {
    return this.sent >= this.rows
  }

  /** Send the next band (nothing once every row is there). */
  step(): void {
    if (this.done) return
    const gl = this.gl, c = this.src, k = this.scale
    const r = Math.min(BAND, this.rows - this.sent)
    const from = this.sent * CLOUD_TEX_W, to = Math.min(c.n, from + r * CLOUD_TEX_W)
    const pos = new Float32Array(CLOUD_TEX_W * r * 4)
    const colA = new Uint8Array(CLOUD_TEX_W * r * 4)
    for (let i = from, o = 0; i < to; i++, o += 4) {
      pos[o] = c.pos[i * 3] * k
      pos[o + 1] = c.pos[i * 3 + 1] * k
      pos[o + 2] = c.pos[i * 3 + 2] * k
      pos[o + 3] = 1
    }
    colA.set(c.col.subarray(from * 4, to * 4))
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.bindTexture(gl.TEXTURE_2D, this.pos)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, this.sent, CLOUD_TEX_W, r, gl.RGBA, gl.FLOAT, pos)
    gl.bindTexture(gl.TEXTURE_2D, this.col)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, this.sent, CLOUD_TEX_W, r, gl.RGBA, gl.UNSIGNED_BYTE, colA)
    gl.bindTexture(gl.TEXTURE_2D, null)
    this.sent += r
  }

  dispose(): void {
    this.gl.deleteTexture(this.pos)
    this.gl.deleteTexture(this.col)
  }
}
