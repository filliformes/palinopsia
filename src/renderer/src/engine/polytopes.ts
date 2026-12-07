// polytopes : the higher-dimensional objects Hyperspace draws, built once from
// their published coordinates (pure TS, no GL : testable in Node).
//
// third-party: Regular Polytopes (Coxeter)
// The regular polytopes and their vertex sets are as Coxeter lists them : the
// n-cube (measure polytope), the n-simplex, the cross-polytope, the 24-cell, the
// 600-cell (120 vertices, 720 edges) and the 120-cell (600 vertices, 1200 edges),
// with the golden ratio coordinates of the last two. The Clifford torus is the
// flat torus on the 3-sphere, (cos a, sin a, cos b, sin b) / sqrt 2.
//
// Each object lives in up to 6 dimensions (MAXD). Its vertices carry the AXES they
// use, so the dimension dial can grow it axis by axis : an axis' extent runs 0..1,
// and a vertex (or an edge) that needs a collapsed axis fades out with it, so a
// cube grows from a point (0D) to a segment, a square, a cube and on to 6D.

export const MAXD = 6

export interface Polytope {
  /** ambient dimensions it uses (cube family : 6; 4D objects : 4) */
  n: number
  /** vertices, MAXD numbers each, circumradius 1 */
  V: Float64Array
  nv: number
  /** edges : a, b, family (0..5) */
  E: Int32Array
  ne: number
  /** faces : vertex loops (squares, triangles, pentagons), at most 600 */
  F: number[][]
  /** per vertex : the axes it needs present (a bit mask; 0 : always there) */
  need: Int32Array
  /** the 4D objects : how far the w axis may flatten (it never collapses whole) */
  minW: number
}

const PHI = (1 + Math.sqrt(5)) / 2

function finish(n: number, pts: number[][], edgeLen: number | null, fam: (a: number[], b: number[], i: number, j: number) => number, need?: number[], edges?: [number, number][]): Polytope {
  const nv = pts.length
  // circumradius 1
  let R = 0
  for (const p of pts) R = Math.max(R, Math.hypot(...p))
  R = R || 1
  const V = new Float64Array(nv * MAXD)
  pts.forEach((p, i) => p.forEach((c, k) => (V[i * MAXD + k] = c / R)))
  let E: [number, number][]
  if (edges) E = edges
  else {
    E = []
    const L2 = (edgeLen! / R) ** 2
    for (let i = 0; i < nv; i++)
      for (let j = i + 1; j < nv; j++) {
        let d = 0
        for (let k = 0; k < MAXD; k++) d += (V[i * MAXD + k] - V[j * MAXD + k]) ** 2
        if (Math.abs(d - L2) < 1e-6) E.push([i, j])
      }
  }
  const Ei = new Int32Array(E.length * 3)
  E.forEach(([a, b], i) => {
    Ei[i * 3] = a
    Ei[i * 3 + 1] = b
    Ei[i * 3 + 2] = fam(pts[a], pts[b], a, b) % 6
  })
  return { n, V, nv, E: Ei, ne: E.length, F: [], need: new Int32Array(need ?? new Array(nv).fill(0)), minW: 0 }
}

/** the axis the edge runs along most */
function mainAxis(a: number[], b: number[]): number {
  let best = 0, m = -1
  for (let k = 0; k < a.length; k++) {
    const d = Math.abs(a[k] - b[k])
    if (d > m + 1e-9) { m = d; best = k }
  }
  return best
}

function neighbors(p: Polytope): number[][] {
  const nb: number[][] = Array.from({ length: p.nv }, () => [])
  for (let e = 0; e < p.ne; e++) {
    const a = p.E[e * 3], b = p.E[e * 3 + 1]
    nb[a].push(b)
    nb[b].push(a)
  }
  return nb
}

/** Triangles of the edge graph (the faces of a simplicial polytope). */
function triangles(p: Polytope, cap = 600): number[][] {
  const nb = neighbors(p).map((l) => new Set(l))
  const out: number[][] = []
  for (let a = 0; a < p.nv; a++)
    for (const b of nb[a]) {
      if (b <= a) continue
      for (const c of nb[b]) if (c > b && nb[a].has(c)) out.push([a, b, c])
    }
  return thin(out, cap)
}

/** Keep at most `cap` faces, spread over the whole object. */
function thin(f: number[][], cap: number): number[][] {
  if (f.length <= cap) return f
  const out: number[][] = []
  const step = f.length / cap
  for (let i = 0; i < cap; i++) out.push(f[Math.floor(i * step)])
  return out
}

/** The n-cube, always built in 6D : the dial picks how many axes it spans. */
export function cube(): Polytope {
  const pts: number[][] = [], need: number[] = []
  for (let i = 0; i < 1 << MAXD; i++) {
    const v: number[] = []
    for (let k = 0; k < MAXD; k++) v.push(i >> k & 1 ? 1 : -1)
    pts.push(v)
    need.push(i)
  }
  const E: [number, number][] = []
  for (let i = 0; i < pts.length; i++) for (let k = 0; k < MAXD; k++) { const j = i ^ (1 << k); if (j > i) E.push([i, j]) }
  const p = finish(MAXD, pts, null, mainAxis, need, E)
  // its squares : two axes at a time
  const F: number[][] = []
  for (let i = 0; i < pts.length; i++)
    for (let j = 0; j < MAXD; j++)
      for (let k = j + 1; k < MAXD; k++)
        if (!(i >> j & 1) && !(i >> k & 1)) F.push([i, i | (1 << j), i | (1 << j) | (1 << k), i | (1 << k)])
  // (the lower axes first : the faces that show at 3D and 4D are all kept)
  F.sort((a, b) => Math.max(...a) - Math.max(...b))
  p.F = F.slice(0, 600)
  return p
}

/** The n-simplex in 6D (7 vertices), built axis by axis : vertex k needs axis k-1. */
export function simplex(): Polytope {
  const pts: number[][] = [new Array(MAXD).fill(0)]
  const need = [0]
  for (let k = 1; k <= MAXD; k++) {
    const c = new Array(MAXD).fill(0)
    for (const p of pts) for (let a = 0; a < MAXD; a++) c[a] += p[a] / pts.length
    let r2 = 0
    for (let a = 0; a < MAXD; a++) r2 += (c[a] - pts[0][a]) ** 2
    c[k - 1] = Math.sqrt(Math.max(0, 1 - r2))
    pts.push(c)
    need.push(1 << (k - 1))
  }
  // centered on the 3D tetrahedron's middle : the shape the eye knows sits still
  const mid = new Array(MAXD).fill(0)
  for (let i = 0; i < 4; i++) for (let a = 0; a < MAXD; a++) mid[a] += pts[i][a] / 4
  for (const p of pts) for (let a = 0; a < MAXD; a++) p[a] -= mid[a]
  const E: [number, number][] = []
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) E.push([i, j])
  const p = finish(MAXD, pts, null, (_a, _b, i, j) => Math.max(i, j), need, E)
  p.F = triangles(p)
  return p
}

/** The cross-polytope in 6D : +- each axis. */
export function cross(): Polytope {
  const pts: number[][] = [], need: number[] = []
  for (let k = 0; k < MAXD; k++)
    for (const s of [1, -1]) {
      const v = new Array(MAXD).fill(0)
      v[k] = s
      pts.push(v)
      need.push(1 << k)
    }
  const E: [number, number][] = []
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (i >> 1 !== j >> 1) E.push([i, j])
  const p = finish(MAXD, pts, null, (_a, _b, i, j) => ((i >> 1) + (j >> 1)) % 6, need, E)
  p.F = triangles(p)
  return p
}

function signs(v: number[]): number[][] {
  let out: number[][] = [[]]
  for (const c of v) out = out.flatMap((p) => (c === 0 ? [[...p, 0]] : [[...p, c], [...p, -c]]))
  return out
}
function perms4(v: number[], evenOnly: boolean): number[][] {
  const P: number[][] = []
  const idx = [0, 1, 2, 3]
  const rec = (a: number[], rest: number[]): void => {
    if (!rest.length) { P.push(a); return }
    for (let i = 0; i < rest.length; i++) rec([...a, rest[i]], rest.filter((_, j) => j !== i))
  }
  rec([], idx)
  const parity = (p: number[]): number => { let s = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (p[i] > p[j]) s++; return s & 1 }
  const out = new Map<string, number[]>()
  for (const p of P) {
    if (evenOnly && parity(p)) continue
    for (const s of signs(p.map((i) => v[i]))) out.set(s.map((x) => x.toFixed(6)).join(','), s)
  }
  return [...out.values()]
}
const pad = (v: number[]): number[] => [...v, 0, 0]

/** The 24-cell : the permutations of (+-1, +-1, 0, 0). */
export function cell24(): Polytope {
  const p = finish(4, perms4([1, 1, 0, 0], false).map(pad), Math.SQRT2, mainAxis)
  p.F = triangles(p)
  p.minW = 0.2
  return p
}

/** The 600-cell : 120 vertices, edges 1 / phi at circumradius 1. */
export function cell600(): Polytope {
  const v = [
    ...perms4([1, 0, 0, 0], false),
    ...signs([0.5, 0.5, 0.5, 0.5]),
    ...perms4([PHI / 2, 0.5, 1 / (2 * PHI), 0], true)
  ]
  const p = finish(4, v.map(pad), 1 / PHI, mainAxis)
  p.F = triangles(p)
  p.minW = 0.2
  return p
}

/** The 120-cell : 600 vertices, edges 3 - sqrt 5 at circumradius 2 sqrt 2. */
export function cell120(): Polytope {
  const s5 = Math.sqrt(5), p2 = PHI * PHI, pm = 1 / PHI, pm2 = pm * pm
  const v = [
    ...perms4([0, 0, 2, 2], false),
    ...perms4([1, 1, 1, s5], false),
    ...perms4([pm2, PHI, PHI, PHI], false),
    ...perms4([pm, pm, pm, p2], false),
    ...perms4([0, pm2, 1, p2], true),
    ...perms4([0, pm, PHI, s5], true),
    ...perms4([pm, 1, PHI, 2], true)
  ]
  const p = finish(4, v.map(pad), 3 - s5, mainAxis)
  // its pentagons : 5-cycles of the edge graph
  const nb = neighbors(p)
  const F: number[][] = []
  const seen = new Set<string>()
  for (let a = 0; a < p.nv && F.length < 720; a++) {
    const walk = (path: number[]): void => {
      const last = path[path.length - 1]
      if (path.length === 5) {
        if (nb[last].includes(a)) {
          const key = [...path].sort((x, y) => x - y).join(',')
          if (!seen.has(key)) { seen.add(key); F.push([...path]) }
        }
        return
      }
      for (const n of nb[last]) if (n > a && !path.includes(n)) walk([...path, n])
    }
    walk([a])
  }
  p.F = thin(F, 600)
  p.minW = 0.2
  return p
}

/** The Clifford torus : an m x m grid of points on the 3-sphere, joined along both circles. */
export function clifford(m = 24): Polytope {
  const pts: number[][] = []
  for (let i = 0; i < m; i++)
    for (let j = 0; j < m; j++) {
      const a = (i / m) * Math.PI * 2, b = (j / m) * Math.PI * 2
      pts.push(pad([Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]))
    }
  const E: [number, number][] = []
  const id = (i: number, j: number): number => ((i + m) % m) * m + ((j + m) % m)
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { E.push([id(i, j), id(i + 1, j)]); E.push([id(i, j), id(i, j + 1)]) }
  const p = finish(4, pts, null, (_a, _b, i, j) => (Math.abs(i - j) === 1 || Math.abs(i - j) === m - 1 ? 1 : 0), undefined, E)
  const F: number[][] = []
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) F.push([id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)])
  p.F = thin(F, 600)
  p.minW = 0.2
  return p
}

export const SHAPES = ['cube', 'simplex', 'cross', '24', '120', '600', 'torus'] as const
const cache = new Map<string, Polytope>()
/** A shape by its index in SHAPES (made once, kept). */
export function shapeOf(i: number): Polytope {
  const k = SHAPES[Math.max(0, Math.min(SHAPES.length - 1, i))]
  let p = cache.get(k)
  if (!p) {
    p = k === 'cube' ? cube() : k === 'simplex' ? simplex() : k === 'cross' ? cross() : k === '24' ? cell24() : k === '120' ? cell120() : k === '600' ? cell600() : clifford()
    cache.set(k, p)
  }
  return p
}
