// Strata's clouds, asked of their worker (workers/strataWorker.ts) and kept : the four
// places once made, a file's cloud as long as its mesh is (modelLoad.ts forgets those no
// slot shows). Shared by every slot that shows the same one. The Point Cloud's file
// clouds (its vertices and points over its surface : meshPoints.ts) are asked here too.

import StrataWorker from '../workers/strataWorker?worker&inline'
import type { FromStrataWorker, ToStrataWorker } from '../workers/strataWorker'
import type { MeshData } from './modelMesh'
import type { DrawCloud } from './strataPlaces'

/** A cloud, 'making' (in the worker now), or why it could not be made. */
export type CloudState = DrawCloud | 'making' | { error: string }
/** A file's points for the Point Cloud (`area` : its fitted surface's, null for points). */
export type PointsState = { cloud: DrawCloud; area: number | null } | 'making' | { error: string }
type Done = { cloud: DrawCloud; area: number | null } | { error: string }

class StrataClouds {
  private worker: Worker | null = null
  private places = new Map<number, CloudState>()
  private placeErrAt = new Map<number, number>()
  private meshes = new WeakMap<MeshData, CloudState>()
  private filePoints = new WeakMap<MeshData, PointsState>()
  private waiting = new Map<number, (s: Done) => void>()
  private nextId = 1

  private ask(msg: ToStrataWorker, put: (s: Done) => void): void {
    this.waiting.set(msg.id, put)
    if (!this.worker) {
      const w = new StrataWorker()
      w.onmessage = (e: MessageEvent<FromStrataWorker>): void => {
        const m = e.data
        const f = this.waiting.get(m.id)
        this.waiting.delete(m.id)
        f?.(m.t === 'done' ? { cloud: m.cloud, area: m.area ?? null } : { error: m.message })
        // (nothing left to make : its thread and its memory go)
        if (!this.waiting.size) { this.worker?.terminate(); this.worker = null }
      }
      w.onerror = (e: ErrorEvent): void => {
        e.preventDefault()
        const all = [...this.waiting.values()]
        this.waiting.clear()
        this.worker?.terminate()
        this.worker = null
        console.error('[strata] clouds:', e.message)
        for (const f of all) f({ error: 'the cloud could not be made' })
      }
      this.worker = w
    }
    try {
      this.worker.postMessage(msg)
    } catch (e) {
      this.waiting.delete(msg.id)
      throw e
    }
  }

  /** One of the four places (strataPlaces.ts PLACE_NAMES). */
  place(i: number): CloudState {
    const cur = this.places.get(i)
    // (a place is made by our own code : its only failure is the worker going down, for
    // a file's huge scan made beside it. Asked again a few seconds later, never kept
    // as an error for the rest of the show)
    if (cur && !(typeof cur === 'object' && 'error' in cur && performance.now() - (this.placeErrAt.get(i) ?? 0) > 3000)) return cur
    this.places.set(i, 'making')
    this.ask({ t: 'place', id: this.nextId++, place: i }, (s) => {
      if ('error' in s) this.placeErrAt.set(i, performance.now())
      this.places.set(i, 'error' in s ? s : s.cloud)
    })
    return 'making'
  }

  /** A place already made, the wanted one first (a fresh Strata's placeholder while
   *  its own place lays out), or null. */
  madePlace(want: number): DrawCloud | null {
    const ok = (c: CloudState | undefined): DrawCloud | null => (c && c !== 'making' && !('error' in c) ? c : null)
    const w = ok(this.places.get(want))
    if (w) return w
    for (const c of this.places.values()) { const m = ok(c); if (m) return m }
    return null
  }

  /** A model's vertices or a scan's points. */
  mesh(m: MeshData): CloudState {
    const cur = this.meshes.get(m)
    if (cur) return cur
    this.meshes.set(m, 'making')
    // (the texture coordinates only where a texture reads them : the rest is copied over)
    const tex = m.info.hasTex ? m.texture : null
    const put = (s: Done): void => { this.meshes.set(m, 'error' in s ? s : s.cloud) }
    const send = (t: ImageBitmap | null): void =>
      this.ask({ t: 'mesh', id: this.nextId++, mesh: { pos: m.pos, uv: t ? m.uv : null, col: m.col, hasColor: m.info.hasColor, texture: t } }, put)
    try {
      send(tex)
    } catch (e) {
      // (a texture closed meanwhile cannot be copied over : the vertex colors alone)
      if (tex) send(null)
      else put({ error: (e as Error).message })
    }
    return this.meshes.get(m)!
  }

  /** A model's vertices and points laid over its surface, or a scan's points, up to
   *  `budget` (the Point Cloud's "a file"). */
  points(m: MeshData, budget: number): PointsState {
    const cur = this.filePoints.get(m)
    if (cur) return cur
    this.filePoints.set(m, 'making')
    const tex = m.info.hasTex ? m.texture : null
    const put = (s: Done): void => { this.filePoints.set(m, s) }
    const send = (t: ImageBitmap | null): void =>
      this.ask({ t: 'points', id: this.nextId++, budget, mesh: { pos: m.pos, idx: m.idx, uv: t ? m.uv : null, col: m.col, hasColor: m.info.hasColor, texture: t } }, put)
    try {
      send(tex)
    } catch (e) {
      if (tex) send(null)
      else put({ error: (e as Error).message })
    }
    return this.filePoints.get(m)!
  }

  shutdown(): void {
    this.worker?.terminate()
    this.worker = null
    this.waiting.clear()
    this.places.clear()
  }
}

export const strataClouds = new StrataClouds()

// A hot update re-runs this module as a new copy : end the old copy's thread
// (dev only, compiled out of builds).
if (import.meta.hot) {
  const g = globalThis as { __opsiaStrata?: StrataClouds }
  g.__opsiaStrata?.shutdown()
  g.__opsiaStrata = strataClouds
}
