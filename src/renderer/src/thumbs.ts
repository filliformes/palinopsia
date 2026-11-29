// Scene and chain stills : a small JPEG of the finished picture, taken through
// the compositor's ASYNC capture ring (engine/frameCapture.ts, consumer 'thumb')
// like the projector, NDI and the recorder : a frame or two later, never a
// synchronous read of the canvas (drawImage of a WebGL canvas waits for the
// GPU, the stall the output stage was rebuilt to avoid). The JPEG is encoded
// off the render thread's frame (OffscreenCanvas.convertToBlob). A still is
// ~4-8 KB as a data URL, kept with the scene in the session.
//
// No store import : the store asks (requestThumb), App's loop ticks it.

export const THUMB_EDGE = 160 // px, the long side

/** A still read from a file (a session, its scenes added) : a JPEG data URL of
 *  a still's size, else none (it is taken again the first time the scene plays). */
export function validThumb(v: unknown): string | undefined {
  return typeof v === 'string' && v.startsWith('data:image/jpeg;base64,') && v.length < 60000 ? v : undefined
}

interface Req {
  due: number // performance.now() it may be taken from (a recall's morph lands first)
  ok: () => boolean // still wanted at capture time (the scene still on screen, unchanged)
  done: (url: string) => void
}

interface ThumbComp {
  captureKick(name: string, format: 'rgba-up', maxEdge: number): boolean
  captureHarvest(name: string, latest?: boolean): { w: number; h: number; stride: number; buf: ArrayBuffer } | null
  captureRelease(name: string): void
}

const queue: Req[] = []
let kickedAt = 0 // a capture in flight since (0 : none)
let encoding = false

/** Take a still of the picture as it is `afterMs` from now (when `ok` still
 *  holds then), handed to `done` as a JPEG data URL. */
export function requestThumb(done: (url: string) => void, afterMs = 0, ok: () => boolean = () => true): void {
  queue.push({ due: performance.now() + Math.max(0, afterMs), ok, done })
}

/** Once a frame from App's loop, after the render. */
export function tickThumbs(comp: ThumbComp, now: number): void {
  if (!queue.length && !kickedAt) return
  if (encoding) return
  if (!kickedAt) {
    if (!queue.some((r) => r.due <= now)) return
    if (comp.captureKick('thumb', 'rgba-up', THUMB_EDGE)) kickedAt = now
    return
  }
  const fr = comp.captureHarvest('thumb', true)
  if (!fr) {
    // the GPU never gave it back (a lost context) : try again
    if (now - kickedAt > 2000) {
      comp.captureRelease('thumb')
      kickedAt = 0
    }
    return
  }
  comp.captureRelease('thumb') // (a one-off : its target and buffers go)
  kickedAt = 0
  const ready = queue.filter((r) => r.due <= now)
  for (const r of ready) queue.splice(queue.indexOf(r), 1)
  const want = ready.filter((r) => {
    try { return r.ok() } catch { return false }
  })
  if (!want.length) return
  encoding = true
  void encode(fr)
    .then((url) => {
      if (!url) return
      for (const r of want) {
        try { r.done(url) } catch (e) { console.warn('[thumbs]', e) }
      }
    })
    .catch((e) => console.warn('[thumbs] encode', e))
    .finally(() => { encoding = false })
}

/** Bottom-up RGBA rows → a top-down JPEG data URL. */
async function encode(fr: { w: number; h: number; stride: number; buf: ArrayBuffer }): Promise<string | null> {
  const { w, h } = fr
  if (w < 2 || h < 2 || typeof OffscreenCanvas === 'undefined') return null
  const src = new Uint8ClampedArray(fr.buf)
  const img = new ImageData(w, h)
  const row = w * 4
  for (let y = 0; y < h; y++) {
    const from = (h - 1 - y) * fr.stride
    img.data.set(src.subarray(from, from + row), y * row)
  }
  const cv = new OffscreenCanvas(w, h)
  const ctx = cv.getContext('2d')
  if (!ctx) return null
  ctx.putImageData(img, 0, 0)
  const blob = await cv.convertToBlob({ type: 'image/jpeg', quality: 0.72 })
  return await new Promise<string | null>((res) => {
    const fr2 = new FileReader()
    fr2.onload = () => res(typeof fr2.result === 'string' ? fr2.result : null)
    fr2.onerror = () => res(null)
    fr2.readAsDataURL(blob)
  })
}
