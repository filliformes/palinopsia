// A model or a scan from a file made into a cloud of points (the Point Cloud's "a file") :
// its vertices, and where a mesh has fewer than the budget, points laid at random over
// its surface (each triangle by its area), so a low-poly model still gives a dense,
// even cloud. Each point takes the file's color there (its vertex colors, its texture
// under the point : strataPlaces.ts pointColors, as Strata shows a file). Centered and
// sized to fit (fitCloud), in a shuffled order (the first N an even sample of it), up
// to the budget. Made in a worker (workers/strataWorker.ts) : seeded, so the same file
// gives the same cloud every time. Written for Palinopsia : plain uniform sampling of
// triangles (the square-root barycentric rule), no code taken.

import { fitCloud, pointColors, rng, shuffleCloud, type Cloud, type MeshColors } from './strataPlaces'

export interface MeshSurface extends MeshColors {
  /** Triangles; null for a point cloud. */
  idx: Uint32Array | null
}

export interface FilePoints {
  cloud: Cloud
  /** The fitted surface's area (the farthest point at 1) : how far apart its points
   *  lie; null for a file of points (no surface known). */
  area: number | null
}

const triArea = (p: Float32Array, a: number, b: number, c: number): number => {
  const ax = p[b * 3] - p[a * 3], ay = p[b * 3 + 1] - p[a * 3 + 1], az = p[b * 3 + 2] - p[a * 3 + 2]
  const bx = p[c * 3] - p[a * 3], by = p[c * 3 + 1] - p[a * 3 + 1], bz = p[c * 3 + 2] - p[a * 3 + 2]
  const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx
  return 0.5 * Math.sqrt(x * x + y * y + z * z)
}

export function meshPoints(m: MeshSurface, budget: number): FilePoints {
  const n = Math.floor(m.pos.length / 3)
  const idx = m.idx && m.idx.length >= 3 ? m.idx : null
  const nT = idx ? Math.floor(idx.length / 3) : 0
  const R = rng((n * 2654435761) ^ (nT * 40503) ^ 0x9e37)
  const hasUv = !!(m.uv && m.uv.length >= n * 2)

  // the surface, by area (a running sum : a triangle is drawn by a binary search)
  let rawArea = 0
  let cdf: Float64Array | null = null
  if (idx) {
    cdf = new Float64Array(nT)
    for (let t = 0; t < nT; t++) {
      rawArea += triArea(m.pos, idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2])
      cdf[t] = rawArea
    }
  }

  // which vertices (all of them, or an even draw of `budget` of them), then the samples
  const keep = Math.min(n, budget)
  let pick: Uint32Array | null = null
  if (keep < n) {
    pick = new Uint32Array(n)
    for (let i = 0; i < n; i++) pick[i] = i
    for (let i = 0; i < keep; i++) {
      const j = i + Math.floor(R() * (n - i))
      const t = pick[i]; pick[i] = pick[j]; pick[j] = t
    }
  }
  const extra = cdf && rawArea > 0 ? Math.max(0, budget - keep) : 0
  const total = keep + extra
  const pos = new Float32Array(total * 3)
  const col = new Uint8Array(total * 4)
  const uv = hasUv ? new Float32Array(total * 2) : null
  for (let k = 0; k < keep; k++) {
    const i = pick ? pick[k] : k
    pos[k * 3] = m.pos[i * 3]; pos[k * 3 + 1] = m.pos[i * 3 + 1]; pos[k * 3 + 2] = m.pos[i * 3 + 2]
    col[k * 4] = m.col[i * 4]; col[k * 4 + 1] = m.col[i * 4 + 1]; col[k * 4 + 2] = m.col[i * 4 + 2]; col[k * 4 + 3] = m.col[i * 4 + 3]
    if (uv) { uv[k * 2] = m.uv![i * 2]; uv[k * 2 + 1] = m.uv![i * 2 + 1] }
  }
  for (let k = keep; k < total; k++) {
    const x = R() * rawArea
    let lo = 0, hi = nT - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cdf![mid] < x) lo = mid + 1
      else hi = mid
    }
    const a = idx![lo * 3], b = idx![lo * 3 + 1], c = idx![lo * 3 + 2]
    // a point even over the triangle : (1 - s) a + s (1 - r2) b + s r2 c, s = sqrt(r1)
    const s = Math.sqrt(R()), r2 = R()
    const wa = 1 - s, wb = s * (1 - r2), wc = s * r2
    for (let d = 0; d < 3; d++) pos[k * 3 + d] = wa * m.pos[a * 3 + d] + wb * m.pos[b * 3 + d] + wc * m.pos[c * 3 + d]
    for (let d = 0; d < 4; d++) col[k * 4 + d] = Math.round(wa * m.col[a * 4 + d] + wb * m.col[b * 4 + d] + wc * m.col[c * 4 + d])
    if (uv) for (let d = 0; d < 2; d++) uv[k * 2 + d] = wa * m.uv![a * 2 + d] + wb * m.uv![b * 2 + d] + wc * m.uv![c * 2 + d]
  }

  const colors = pointColors({ pos, uv, col, hasColor: m.hasColor, texture: m.texture })
  const fitted = fitCloud({ pos, col: colors, n: total })
  // the fit is a move and one scale : the area scales by its square (the boxes' sizes)
  let area: number | null = null
  if (cdf && rawArea > 0 && total > 1) {
    const span = (p: Float32Array): number => {
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
      for (let i = 0; i < total * 3; i += 3) {
        const x = p[i], y = p[i + 1], z = p[i + 2]
        if (x < x0) x0 = x; if (x > x1) x1 = x
        if (y < y0) y0 = y; if (y > y1) y1 = y
        if (z < z0) z0 = z; if (z > z1) z1 = z
      }
      return Math.hypot(x1 - x0, y1 - y0, z1 - z0)
    }
    const a = span(pos), b = span(fitted.pos)
    if (a > 0) area = rawArea * (b / a) ** 2
  }
  return { cloud: shuffleCloud(fitted), area }
}
