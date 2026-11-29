// automataGlyph : one glyph of the Automata source (engine/AutomataSource.ts), made
// on the processor. Pure code (no GL, no store) : testable in Node.
//
// A glyph is two things laid on one square :
//   - a BODY : a cave-style cellular automaton on a C x C grid (cells alive at
//     random, then a few smoothing steps where a dead cell is born with enough
//     live neighbours and a live one survives with enough), MIRRORED by its
//     symmetry so it reads like an insect, a rune, a letter of an unknown script;
//   - TRACES : thin lines grown out of the body's edge on a lattice, running
//     straight, bending by 45 or 90 degrees, often in parallel bundles, ending in
//     round pads, mirrored the same way; sometimes a frame around the whole.
// The engine uploads the cells (the GPU smooths them into round shapes at any
// size) and the traces as segments (drawn as anti-aliased capsules).
//
// third-party: Cellular automata (the cave smoothing rule; THIRD_PARTY_NOTICES.md
// Part 6). Written for Palinopsia from the published method.

/** The cells' texture side : every glyph's grid sits in a 64 x 64 layer. */
export const GRID_MAX = 64
/** The trace lattice : this many steps across a glyph. */
export const LATTICE = 26
/** Segments a glyph holds at most (lines, pads, its frame). */
export const MAX_SEG = 320
/** Floats per segment : three vec4 (see AutomataSource TRACE_VS). */
export const SEG_FLOATS = 12

// symmetry
export const SYM_NONE = 0
export const SYM_LR = 1
export const SYM_TB = 2
export const SYM_QUAD = 3
export const SYM_TURN2 = 4
export const SYM_TURN4 = 5
export const SYM_MIXED = 6

// segment kinds (the fourth float of the second vec4)
export const KIND_NONE = -1
export const KIND_LINE = 0
export const KIND_PAD = 1
export const KIND_RING = 2

export interface GlyphParams {
  /** cells across */
  C: number
  density: number
  birth: number
  survive: number
  steps: number
  margin: number
  split: number
  /** resolved : 0..5 (never mixed) */
  sym: number
  traces: number
  length: number
  bundle: number
  turns: number
  frame: number
}

export interface Glyph {
  C: number
  /** C x C, row 0 at the bottom, 1 = alive */
  cells: Uint8Array
  /** MAX_SEG x SEG_FLOATS, unused segments kind -1 */
  segs: Float32Array
  nseg: number
  alive: number
}

/** A small fast PRNG (mulberry32). */
export function rng32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** An integer hash of a few numbers. */
export function hash32(...n: number[]): number {
  let h = 0x811c9dc5
  for (const v of n) {
    h ^= Math.floor(v) >>> 0
    h = Math.imul(h, 0x01000193) >>> 0
    h ^= h >>> 13
    h = Math.imul(h, 0x5bd1e995) >>> 0
    h ^= h >>> 15
  }
  return h >>> 0
}

// ── The body ─────────────────────────────────────────────────────────────

/** Is cell (x, y) in the symmetry's own part (the rest are its images) ? */
function inDomain(sym: number, x: number, y: number, C: number): boolean {
  const h = C / 2
  switch (sym) {
    case SYM_LR: return x < h
    case SYM_TB: return y < h
    case SYM_QUAD:
    case SYM_TURN4: return x < h && y < h
    case SYM_TURN2: return x < h
    default: return true
  }
}

/** Copy the symmetry's own part onto its images. */
function symmetrize(g: Uint8Array, C: number, sym: number): void {
  if (sym === SYM_NONE) return
  const h = C / 2
  for (let y = 0; y < C; y++) {
    for (let x = 0; x < C; x++) {
      if (!inDomain(sym, x, y, C)) continue
      const v = g[y * C + x]
      const mx = C - 1 - x, my = C - 1 - y
      switch (sym) {
        case SYM_LR: g[y * C + mx] = v; break
        case SYM_TB: g[my * C + x] = v; break
        case SYM_QUAD: g[y * C + mx] = v; g[my * C + x] = v; g[my * C + mx] = v; break
        case SYM_TURN2: g[my * C + mx] = v; break
        case SYM_TURN4:
          // (u, v) -> (-v, u) : x' = C-1-y, y' = x ; twice ; three times
          g[x * C + (C - 1 - y)] = v
          g[my * C + mx] = v
          g[(C - 1 - x) * C + y] = v
          break
      }
      void h
    }
  }
}

function makeCells(p: GlyphParams, rnd: () => number): Uint8Array {
  const C = p.C
  const h = C / 2
  const m = Math.max(2, Math.round(p.margin * C))
  let a = new Uint8Array(C * C)
  let b = new Uint8Array(C * C)
  // the split : a gap along the mirror axes, so the glyph comes apart in two or four
  const splitW = p.split * 0.22
  const axisX = p.sym === SYM_LR || p.sym === SYM_QUAD || p.sym === SYM_TURN2 || p.sym === SYM_TURN4
  const axisY = p.sym === SYM_TB || p.sym === SYM_QUAD || p.sym === SYM_TURN4
  for (let y = 0; y < C; y++) {
    for (let x = 0; x < C; x++) {
      if (!inDomain(p.sym, x, y, C)) continue
      if (x < m || y < m || x >= C - m || y >= C - m) continue
      const u = (x + 0.5 - h) / h, v = (y + 0.5 - h) / h
      // denser in the middle, thinner toward the edge : the body floats in its square
      let prob = p.density * (1.08 - 0.3 * (u * u + v * v))
      if (axisX && Math.abs(u) < splitW) prob *= 1 - p.split * 0.9
      if (axisY && Math.abs(v) < splitW) prob *= 1 - p.split * 0.9
      a[y * C + x] = rnd() < prob ? 1 : 0
    }
  }
  symmetrize(a, C, p.sym)
  const birth = Math.round(p.birth)
  const survive = Math.round(p.survive)
  for (let s = 0; s < Math.round(p.steps); s++) {
    for (let y = 0; y < C; y++) {
      for (let x = 0; x < C; x++) {
        let n = 0
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy
          if (yy < 0 || yy >= C) continue
          const row = yy * C
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue
            const xx = x + dx
            if (xx < 0 || xx >= C) continue
            n += a[row + xx]
          }
        }
        const i = y * C + x
        const alive = a[i] ? n >= survive : n >= birth
        b[i] = alive && x >= m && y >= m && x < C - m && y < C - m ? 1 : 0
      }
    }
    symmetrize(b, C, p.sym)
    const t = a
    a = b
    b = t
  }
  return a
}

// ── The traces ───────────────────────────────────────────────────────────

const DIRS: Array<[number, number]> = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]

/** The lattice node is in the symmetry's own part (strictly : its images never touch it). */
function latDomain(sym: number, x: number, y: number): boolean {
  const c = LATTICE / 2
  switch (sym) {
    case SYM_LR: return x < c
    case SYM_TB: return y < c
    case SYM_QUAD:
    case SYM_TURN4: return x < c && y < c
    case SYM_TURN2: return x < c
    default: return true
  }
}

/** The symmetry's images of a glyph-local point (x, y in -0.5..0.5, y up). */
function images(sym: number): Array<(x: number, y: number) => [number, number]> {
  const id = (x: number, y: number): [number, number] => [x, y]
  switch (sym) {
    case SYM_LR: return [id, (x, y) => [-x, y]]
    case SYM_TB: return [id, (x, y) => [x, -y]]
    case SYM_QUAD: return [id, (x, y) => [-x, y], (x, y) => [x, -y], (x, y) => [-x, -y]]
    case SYM_TURN2: return [id, (x, y) => [-x, -y]]
    case SYM_TURN4: return [id, (x, y) => [-y, x], (x, y) => [-x, -y], (x, y) => [y, -x]]
    default: return [id]
  }
}

interface Path {
  pts: Array<[number, number]> // lattice coordinates
}

class SegWriter {
  n = 0
  constructor(readonly out: Float32Array) {}
  full(): boolean {
    return this.n >= MAX_SEG
  }
  push(ax: number, ay: number, bx: number, by: number, l0: number, l1: number, wmul: number, kind: number, s0: number, s1: number, tlen: number, seed: number): void {
    if (this.n >= MAX_SEG) return
    const o = this.n * SEG_FLOATS
    const d = this.out
    d[o] = ax; d[o + 1] = ay; d[o + 2] = bx; d[o + 3] = by
    d[o + 4] = l0; d[o + 5] = l1; d[o + 6] = wmul; d[o + 7] = kind
    d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = tlen; d[o + 11] = seed
    this.n++
  }
}

/** Emit a lattice polyline (and its pad) with every image of the symmetry. Growth
 *  runs 0..1 along it; `s` is the length along it in lattice steps (the signal). */
function emitPath(w: SegWriter, pts: Array<[number, number]>, sym: number, wmul: number, pad: number, seed: number, l0Base = 0, lSpan = 1): void {
  if (pts.length < 2) return
  let total = 0
  const lens: number[] = [0]
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    lens.push(total)
  }
  if (total <= 0) return
  const L = LATTICE
  for (const im of images(sym)) {
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = im(pts[i - 1][0] / L - 0.5, pts[i - 1][1] / L - 0.5)
      const [bx, by] = im(pts[i][0] / L - 0.5, pts[i][1] / L - 0.5)
      w.push(ax, ay, bx, by, l0Base + (lens[i - 1] / total) * lSpan, l0Base + (lens[i] / total) * lSpan, wmul, KIND_LINE, lens[i - 1], lens[i], total, seed)
    }
    if (pad > 0) {
      const e = pts[pts.length - 1]
      const [px, py] = im(e[0] / L - 0.5, e[1] / L - 0.5)
      w.push(px, py, px, py, l0Base + lSpan, l0Base + lSpan, 1, pad > 1.5 ? KIND_RING : KIND_PAD, total, total, total, seed)
    }
  }
}

/** Offset a polyline sideways by `d` lattice steps (mitred corners). */
function offsetPath(pts: Array<[number, number]>, d: number): Array<[number, number]> {
  const n = pts.length
  const out: Array<[number, number]> = []
  const nrm = (i: number): [number, number] => {
    const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1]
    const l = Math.hypot(dx, dy) || 1
    return [-dy / l, dx / l]
  }
  for (let i = 0; i < n; i++) {
    let m: [number, number]
    if (i === 0) m = nrm(0)
    else if (i === n - 1) m = nrm(n - 2)
    else {
      const a = nrm(i - 1), b = nrm(i)
      const sx = a[0] + b[0], sy = a[1] + b[1]
      const l = Math.hypot(sx, sy) || 1
      const mx = sx / l, my = sy / l
      const k = Math.max(0.5, mx * a[0] + my * a[1])
      m = [mx / k, my / k]
    }
    out.push([pts[i][0] + m[0] * d, pts[i][1] + m[1] * d])
  }
  return out
}

function makeTraces(p: GlyphParams, cells: Uint8Array, rnd: () => number, w: SegWriter): void {
  const C = p.C
  const L = LATTICE
  const c = L / 2
  const framed = rnd() < p.frame
  const lo = framed ? 2.5 : 1
  const hi = L - lo
  const occ = new Uint8Array((L + 1) * (L + 1))
  const free = (x: number, y: number): boolean => x >= lo && y >= lo && x <= hi && y <= hi && latDomain(p.sym, x, y) && !occ[y * (L + 1) + x]
  const mark = (x: number, y: number, r: number): void => {
    for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) if (xx >= 0 && yy >= 0 && xx <= L && yy <= L) occ[yy * (L + 1) + xx] = 1
  }
  // the body's edge in the symmetry's own part : where traces leave from
  const starts: Array<[number, number]> = []
  for (let y = 1; y < C - 1; y++) {
    for (let x = 1; x < C - 1; x++) {
      const i = y * C + x
      if (!cells[i]) continue
      if (cells[i - 1] && cells[i + 1] && cells[i - C] && cells[i + C]) continue
      const lx = Math.round(((x + 0.5) / C) * L), ly = Math.round(((y + 0.5) / C) * L)
      if (latDomain(p.sym, lx, ly)) starts.push([lx, ly])
    }
  }
  const images = p.sym === SYM_QUAD || p.sym === SYM_TURN4 ? 4 : p.sym === SYM_NONE ? 1 : 2
  const want = Math.round(p.traces * (images >= 4 ? 4 : images === 2 ? 6 : 10) * (0.6 + rnd() * 0.8))
  const bundle = Math.max(1, Math.min(4, Math.round(p.bundle)))
  let made = 0
  for (let tries = 0; made < want && tries < want * 6 && starts.length && !w.full(); tries++) {
    const s = starts[Math.floor(rnd() * starts.length)]
    let [x, y] = s
    if (occ[y * (L + 1) + x]) continue
    // leave outward, mostly straight across or up and down
    const ox = x - c, oy = y - c
    let ang = Math.atan2(oy, ox)
    if (rnd() < 0.65) ang = Math.round(ang / (Math.PI / 2)) * (Math.PI / 2)
    let d = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8
    const budget = Math.round(4 + p.length * (8 + rnd() * 18))
    const pts: Array<[number, number]> = [[x, y]]
    let run = 0
    let seg = 2 + Math.floor(rnd() * 4)
    let steps = 0
    const visited: Array<[number, number]> = [[x, y]]
    while (steps < budget) {
      // bend now and then, never back toward the middle
      if (run >= seg && rnd() < p.turns) {
        const sgn = rnd() < 0.5 ? 1 : -1
        const by = rnd() < 0.75 ? 1 : 2
        const nd = (((d + sgn * by) % 8) + 8) % 8
        const ux = x - c, uy = y - c
        const ul = Math.hypot(ux, uy) || 1
        const dot = (DIRS[nd][0] * ux + DIRS[nd][1] * uy) / (ul * Math.hypot(DIRS[nd][0], DIRS[nd][1]))
        if (dot > -0.35) {
          d = nd
          pts.push([x, y])
          run = 0
          seg = 2 + Math.floor(rnd() * 5)
        }
      }
      let nx = x + DIRS[d][0], ny = y + DIRS[d][1]
      if (!free(nx, ny)) {
        // blocked : try a bend either way, else stop here
        let ok = false
        for (const t of rnd() < 0.5 ? [1, -1, 2, -2] : [-1, 1, -2, 2]) {
          const nd = (((d + t) % 8) + 8) % 8
          const tx = x + DIRS[nd][0], ty = y + DIRS[nd][1]
          if (free(tx, ty)) {
            d = nd
            pts.push([x, y])
            run = 0
            nx = tx
            ny = ty
            ok = true
            break
          }
        }
        if (!ok) break
      }
      x = nx
      y = ny
      visited.push([x, y])
      run++
      steps++
    }
    if (steps < 2) continue
    pts.push([x, y])
    // drop repeated corners
    const clean: Array<[number, number]> = [pts[0]]
    for (let i = 1; i < pts.length; i++) {
      const q = clean[clean.length - 1]
      if (q[0] !== pts[i][0] || q[1] !== pts[i][1]) clean.push(pts[i])
    }
    if (clean.length < 2) continue
    for (const v of visited) mark(v[0], v[1], bundle > 1 ? bundle : 0)
    const seed = rnd()
    const pad = rnd() < 0.22 ? 2 : 1
    emitPath(w, clean, p.sym, 1, pad, seed)
    // the bundle : parallel lines beside it, each with its pad
    const side = rnd() < 0.5 ? 1 : -1
    for (let k = 1; k < bundle; k++) {
      const off = offsetPath(clean, side * k * 0.95)
      let inside = true
      for (const q of off) {
        const qx = Math.round(q[0]), qy = Math.round(q[1])
        if (q[0] < lo - 0.2 || q[1] < lo - 0.2 || q[0] > hi + 0.2 || q[1] > hi + 0.2 || !latDomain(p.sym, qx, qy)) { inside = false; break }
      }
      if (inside) emitPath(w, off, p.sym, 1, 1, rnd())
    }
    made++
  }
  if (framed) makeFrame(p, rnd, w)
}

/** A frame around the glyph : a rectangle or an octagon, sometimes doubled, grown
 *  from the top middle down both sides at once. */
function makeFrame(p: GlyphParams, rnd: () => number, w: SegWriter): void {
  const oct = rnd() < 0.5
  const loops = rnd() < 0.5 ? 2 : 1
  const L = LATTICE
  for (let k = 0; k < loops; k++) {
    const h = L / 2 - 0.9 - k * 0.85
    const ch = oct ? h * 0.32 : 0
    const c = L / 2
    // the right half, top middle to bottom middle (lattice coordinates)
    const half: Array<[number, number]> = oct
      ? [[c, c + h], [c + h - ch, c + h], [c + h, c + h - ch], [c + h, c - h + ch], [c + h - ch, c - h], [c, c - h]]
      : [[c, c + h], [c + h, c + h], [c + h, c - h], [c, c - h]]
    const seed = rnd()
    // (as two mirrored halves : SYM_LR whatever the body's symmetry)
    emitPath(w, half, SYM_LR, 0.85, 0, seed, 0.15, 0.85)
    if (k === 0 && rnd() < 0.7) {
      // pads on the corners, inward stubs
      const corners = oct ? [half[1], half[2], half[3], half[4]] : [half[1], half[2]]
      for (const q of corners) {
        const sx = q[0] + (q[0] > c ? -1.6 : 1.6), sy = q[1] + (q[1] > c ? -1.6 : 1.6)
        emitPath(w, [[q[0], q[1]], [sx, sy]], SYM_LR, 0.85, 1, rnd(), 0.6, 0.4)
      }
    }
  }
  void p
}

/** Make one glyph. `seed` decides everything : the same seed and settings make the
 *  same glyph. */
export function makeGlyph(params: GlyphParams, seed: number, out?: Float32Array): Glyph {
  const p = { ...params, C: Math.max(8, Math.min(GRID_MAX, Math.round(params.C / 2) * 2)) }
  const segs = out ?? new Float32Array(MAX_SEG * SEG_FLOATS)
  let cells: Uint8Array = new Uint8Array(0)
  let alive = 0
  // never an empty glyph : a sparse draw tries again, denser
  for (let k = 0; k < 4; k++) {
    const rnd = rng32(hash32(seed, k))
    cells = makeCells({ ...p, density: Math.min(0.9, p.density + k * 0.07) }, rnd)
    alive = 0
    for (let i = 0; i < cells.length; i++) alive += cells[i]
    if (alive >= cells.length * 0.035) break
  }
  const rnd = rng32(hash32(seed, 77))
  const w = new SegWriter(segs)
  makeTraces(p, cells, rnd, w)
  for (let i = w.n; i < MAX_SEG; i++) segs[i * SEG_FLOATS + 7] = KIND_NONE
  return { C: p.C, cells, segs, nseg: w.n, alive }
}
