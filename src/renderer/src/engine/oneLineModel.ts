// One Line's model : a picture turned into dots placed by its tone, and one
// closed tour through all of them, kept from update to update. Pure (no DOM, no
// GL) : the worker runs it (workers/oneLineWorker.ts), and the source runs a small
// rough start of it on the main thread so its very first frame already draws.
//
// third-party: Weighted Voronoi stippling (Secord 2002)
// third-party: TSP Art (Kaplan and Bosch 2005)
//
// 1. The dots : weighted Voronoi stippling as Adrian Secord published it (NPAR
//    2002) : the dots start where the tone is (sampled from the picture's density),
//    then each moves to the centroid of its Voronoi region weighted by the density
//    (Lloyd's relaxation, Lloyd 1982), so they spread evenly through each tone and
//    gather where it is dense. Here the regions are found on a pixel grid (each
//    pixel to its nearest dot through a spatial hash), and a dot moves only part
//    of the way each update (STABILITY) : a moving picture carries its dots along.
//    A dot left with no density at all (the picture moved away) is placed again
//    where the tone is.
// 2. The line : one closed tour through every dot, as in TSP Art (Kaplan and Bosch,
//    Bridges 2005) : a nearest-neighbour tour, then 2-opt (Croes 1958) : two edges
//    that cross are swapped for the two that do not, until no swap shortens it.
//    Kept between updates : the dots move a little, the same tour is repaired by a
//    few 2-opt moves (STABILITY caps how many a update), a new or replaced dot is
//    put in where it costs least. So the line stays the same line from one update
//    to the next instead of being drawn anew.

// ── The built-in pictures ───────────────────────────────────────────────────
// Brightness 0..1 at (x, y) in frame heights from the frame's center (x right,
// y down), at time t (seconds of their own clock); -1 off the subject (left as
// paper even when the dots go to the dark parts). They move slowly, so the line
// keeps drawing itself even with no other layer to read.

export const PICTURE_NAMES = ['moon', 'face', 'figure', 'spiral', 'ripples'] as const

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)
const hyp = Math.hypot
const CRATERS: Array<[number, number, number]> = [[-0.3, -0.2, 0.2], [0.25, 0.3, 0.13], [-0.1, 0.48, 0.1], [0.32, -0.38, 0.15], [-0.5, 0.22, 0.09], [0.05, -0.05, 0.07]]

function moon(x: number, y: number, t: number): number {
  const dx = x / 0.42, dy = y / 0.42
  const q = dx * dx + dy * dy
  if (q > 1) return -1
  const nz = Math.sqrt(1 - q)
  // the light swings slowly between a crescent and a gibbous moon
  const ph = 1.0 + 0.55 * Math.sin(t * 0.17)
  const lx = -Math.sin(ph), lz = Math.cos(ph)
  let lam = Math.max(0, lx * dx - 0.3 * dy + lz * nz)
  let cr = 1
  for (const [a, b, r] of CRATERS) {
    const d = hyp(dx - a, dy - b) / r
    if (d < 1) cr *= 0.2 + 0.8 * d * d * d
    else if (d < 1.3) cr *= 1.25
  }
  return clamp01(Math.pow(lam, 0.85) * cr)
}

function face(x: number, y: number, t: number): number {
  const nod = 0.012 * Math.sin(t * 0.31)
  y -= nod
  const ex = x / 0.3, ey = y / 0.42
  const q = ex * ex + ey * ey
  if (q >= 1) return -1
  const nz = Math.sqrt(1 - q)
  const U = x / 1.25, V = y / 1.25
  const sw = 0.5 + 0.3 * Math.sin(t * 0.23)
  let val = 0.12 + 0.88 * Math.max(0, -sw * ex - 0.3 * ey + 0.81 * nz)
  const g = (x0: number, y0: number, sx: number, sy: number): number => Math.exp(-(((U - x0) / sx) ** 2 + ((V - y0) / sy) ** 2))
  val *= 1 - 0.97 * g(-0.095, -0.03, 0.048, 0.024) - 0.97 * g(0.095, -0.03, 0.048, 0.024)
  val += 0.5 * g(-0.095, -0.03, 0.075, 0.05) * (1 - g(-0.095, -0.03, 0.05, 0.026)) + 0.35 * g(0.095, -0.03, 0.075, 0.05) * (1 - g(0.095, -0.03, 0.05, 0.026))
  val *= 1 - 0.85 * g(-0.095, -0.1, 0.065, 0.012) - 0.85 * g(0.095, -0.1, 0.065, 0.012)
  val *= 1 - 0.7 * g(0.03, 0.085, 0.02, 0.045)
  val += 0.35 * g(-0.012, 0.05, 0.013, 0.055)
  val *= 1 - 0.95 * g(0, 0.18, 0.08, 0.013)
  val += 0.2 * g(0, 0.205, 0.06, 0.02)
  if (ey < -0.62) val *= 0.3 + 0.25 * Math.sin((x + 0.8) * 180) * Math.sin((y + 0.5) * 40)
  return clamp01(val)
}

/** A dancing figure : head, torso and limbs as rounded strokes, posed by a slow
 *  dance cycle (its limbs lit a little toward their middle, so they have form). */
interface Bone { ax: number; ay: number; bx: number; by: number; r: number }
let poseT = NaN
const bones: Bone[] = []
let headX = 0, headY = 0
function pose(t: number): void {
  if (t === poseT) return
  poseT = t
  bones.length = 0
  const ph = t * 1.7
  const s = Math.sin(ph), c2 = Math.sin(2 * ph)
  const hipX = 0.06 * s, hipY = 0.06 + 0.025 * c2
  const nkX = hipX + 0.05 * Math.sin(ph + 0.6), nkY = hipY - 0.3
  headX = nkX + 0.02 * Math.sin(ph + 1.2)
  headY = nkY - 0.085
  const B = (ax: number, ay: number, bx: number, by: number, r: number): void => { bones.push({ ax, ay, bx, by, r }) }
  B(hipX, hipY, nkX, nkY, 0.058)
  // arms : one raised and waving, the other swinging against it
  for (const side of [-1, 1]) {
    const shX = nkX + side * 0.06, shY = nkY + 0.025
    const up = side < 0 ? -2.3 + 0.7 * s : -0.6 - 0.9 * Math.sin(ph + 2.1)
    const a1 = side < 0 ? up : Math.PI - (Math.PI + up)
    const elX = shX + 0.15 * Math.cos(a1), elY = shY + 0.15 * Math.sin(a1)
    const a2 = a1 + side * (0.5 + 0.7 * Math.sin(ph * 1.3 + side))
    const wrX = elX + 0.14 * Math.cos(a2), wrY = elY + 0.14 * Math.sin(a2)
    B(shX, shY, elX, elY, 0.03)
    B(elX, elY, wrX, wrY, 0.025)
  }
  // legs : a step, the knees bending in turn
  for (const side of [-1, 1]) {
    const hx = hipX + side * 0.045
    const th = Math.PI / 2 + side * 0.12 + 0.38 * Math.sin(ph + (side > 0 ? Math.PI : 0))
    const knX = hx + 0.2 * Math.cos(th), knY = hipY + 0.2 * Math.sin(th)
    const sh = th - 0.25 - 0.45 * (1 + Math.sin(ph + (side > 0 ? Math.PI : 0) + 1.2))
    const ftX = knX + 0.19 * Math.cos(sh), ftY = knY + 0.19 * Math.sin(sh)
    B(hx, hipY, knX, knY, 0.038)
    B(knX, knY, ftX, ftY, 0.03)
  }
}
function figure(x: number, y: number, t: number): number {
  pose(t)
  let best = 0
  const hd = hyp(x - headX, y - headY) / 0.068
  if (hd < 1.25) best = Math.max(best, (0.55 + 0.45 * Math.max(0, 1 - hd)) * clamp01((1.25 - hd) * 4))
  for (const b of bones) {
    const vx = b.bx - b.ax, vy = b.by - b.ay
    const h = clamp01(((x - b.ax) * vx + (y - b.ay) * vy) / (vx * vx + vy * vy + 1e-9))
    const d = hyp(x - b.ax - vx * h, y - b.ay - vy * h) / b.r
    if (d < 1.25) best = Math.max(best, (0.5 + 0.5 * Math.max(0, 1 - d)) * clamp01((1.25 - d) * 4))
  }
  // the floor it dances on, a faint shadow
  const fl = ((x - 0.02) / 0.3) ** 2 + ((y - 0.465) / 0.03) ** 2
  if (fl < 1) best = Math.max(best, 0.22 * (1 - fl))
  return best > 0 ? best : -1
}

function spiral(x: number, y: number, t: number): number {
  const r = hyp(x, y)
  const a = Math.atan2(y, x) + t * 0.25
  if (r > 0.46) return -1
  const s = 0.5 + 0.5 * Math.sin(3 * a + 11 * Math.log(r + 0.012))
  return s * s * Math.pow(clamp01(1 - r / 0.46), 0.5)
}

function ripples(x: number, y: number, t: number): number {
  const r1 = hyp(x + 0.22, y + 0.05), r2 = hyp(x - 0.24, y - 0.06)
  const w = (0.5 + 0.5 * Math.sin(38 * r1 - t * 2.2)) * (0.6 + 0.4 * Math.sin(34 * r2 - t * 1.9))
  const fall = Math.exp(-((x * x) / 0.3 + (y * y) / 0.14))
  if (fall < 0.08) return -1
  return clamp01(w * fall * 1.15)
}

const PICS = [moon, face, figure, spiral, ripples]
export function pictureAt(pic: number, x: number, y: number, t: number): number {
  return (PICS[Math.max(0, Math.min(PICS.length - 1, Math.round(pic)))] ?? moon)(x, y, t)
}

// ── The density ────────────────────────────────────────────────────────────

export interface Tone {
  contrast: number // the density's power (gamma) : above 1 the light parts take more
  cut: number // tones under it are left empty
  invert: boolean // the dots go to the dark parts
}

/** A grid's density (aw x ah, rows top-down) from a picture or a luminance grid
 *  (gw x gh, 0..255, rows top-down, sampled bilinearly). Returns its sum. */
export function buildDensity(
  rho: Float32Array, aw: number, ah: number, aspect: number, tone: Tone,
  src: { lum: Uint8Array; gw: number; gh: number } | null, pic: number, picT: number
): number {
  let sum = 0
  const cut = Math.max(0, Math.min(0.95, tone.cut)), k = 1 / (1 - cut)
  const gam = Math.max(0.1, tone.contrast)
  for (let j = 0; j < ah; j++) {
    const v = (j + 0.5) / ah
    for (let i = 0; i < aw; i++) {
      const u = (i + 0.5) / aw
      let l: number
      if (src) {
        const fx = u * src.gw - 0.5, fy = v * src.gh - 0.5
        const x0 = Math.max(0, Math.min(src.gw - 1, Math.floor(fx))), y0 = Math.max(0, Math.min(src.gh - 1, Math.floor(fy)))
        const x1 = Math.min(src.gw - 1, x0 + 1), y1 = Math.min(src.gh - 1, y0 + 1)
        const ax = clamp01(fx - x0), ay = clamp01(fy - y0)
        const L = src.lum
        const a = L[y0 * src.gw + x0] + (L[y0 * src.gw + x1] - L[y0 * src.gw + x0]) * ax
        const b = L[y1 * src.gw + x0] + (L[y1 * src.gw + x1] - L[y1 * src.gw + x0]) * ax
        l = (a + (b - a) * ay) / 255
      } else {
        l = pictureAt(pic, (u - 0.5) * aspect, v - 0.5, picT)
        if (l < 0) { rho[j * aw + i] = 0; continue }
      }
      if (tone.invert) l = 1 - l
      l = l <= cut ? 0 : Math.pow((l - cut) * k, gam)
      rho[j * aw + i] = l
      sum += l
    }
  }
  return sum
}

// ── A small seeded random ──────────────────────────────────────────────────

export function rng(seed: number): () => number {
  let s = (seed >>> 0) || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ── The stipple ────────────────────────────────────────────────────────────

/** Dots in grid pixels (x right, y down), ids 0..n-1 (a smaller count drops the
 *  highest ids, a larger one adds new ids). */
export class Stipple {
  n = 0
  x = new Float32Array(0)
  y = new Float32Array(0)
  /** set for a dot placed anew this update (added, or the tone gone from all round it) */
  born = new Uint8Array(0)
  /** set for a dot that followed the tone to a new place this update (its place in
   *  the tour is found again; it glides there) */
  moved = new Uint8Array(0)
  aw = 1
  ah = 1
  rho = new Float32Array(0)
  cdf = new Float32Array(0)
  total = 0
  maxRho = 1
  // the spatial hash (rebuilt by hash())
  cs = 1
  gw = 1
  gh = 1
  head = new Int32Array(0)
  next = new Int32Array(0)
  // Lloyd's sums
  private sx = new Float64Array(0)
  private sy = new Float64Array(0)
  private sm = new Float64Array(0)
  constructor(public rand: () => number) {}

  private cap(n: number): void {
    if (this.x.length >= n) return
    const c = Math.max(n, Math.ceil(this.x.length * 1.5))
    const nx = new Float32Array(c), ny = new Float32Array(c)
    nx.set(this.x)
    ny.set(this.y)
    this.x = nx
    this.y = ny
    this.born = new Uint8Array(c)
    this.moved = new Uint8Array(c)
    this.next = new Int32Array(c)
    this.sx = new Float64Array(c)
    this.sy = new Float64Array(c)
    this.sm = new Float64Array(c)
  }

  /** A new density grid : the dots keep their place in the frame. */
  setGrid(aw: number, ah: number): void {
    if (aw !== this.aw || ah !== this.ah) {
      const kx = aw / this.aw, ky = ah / this.ah
      for (let i = 0; i < this.n; i++) { this.x[i] *= kx; this.y[i] *= ky }
      this.aw = aw
      this.ah = ah
    }
    if (this.rho.length !== aw * ah) {
      this.rho = new Float32Array(aw * ah)
      this.cdf = new Float32Array(aw * ah)
    }
  }

  /** After the density is written : its running sum, for placing dots by tone. */
  finishDensity(): void {
    let t = 0, mx = 0
    const r = this.rho, c = this.cdf
    for (let i = 0; i < r.length; i++) { t += r[i]; c[i] = t; if (r[i] > mx) mx = r[i] }
    this.total = t
    this.maxRho = mx > 0 ? mx : 1
  }

  /** A place drawn by the density (uniform when it is empty). */
  sample(out: { x: number; y: number }): void {
    if (this.total <= 0) {
      out.x = this.rand() * this.aw
      out.y = this.rand() * this.ah
      return
    }
    const r = this.rand() * this.total
    let lo = 0, hi = this.cdf.length - 1
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (this.cdf[m] < r) lo = m + 1
      else hi = m
    }
    out.x = (lo % this.aw) + this.rand()
    out.y = Math.floor(lo / this.aw) + this.rand()
  }

  densityAt(x: number, y: number): number {
    const i = Math.max(0, Math.min(this.aw - 1, x | 0)), j = Math.max(0, Math.min(this.ah - 1, y | 0))
    return this.rho[j * this.aw + i] / this.maxRho
  }

  /** The count : new dots placed by the tone (born), extra ones dropped. */
  resize(n: number): void {
    this.cap(n)
    const p = { x: 0, y: 0 }
    for (let i = this.n; i < n; i++) {
      this.sample(p)
      this.x[i] = p.x
      this.y[i] = p.y
      this.born[i] = 1
    }
    this.n = n
  }

  /** The spatial hash, its cell about one dot wide where the tone is. */
  hash(): void {
    let lit = 0
    for (let i = 0; i < this.rho.length; i++) if (this.rho[i] > 0.02 * this.maxRho) lit++
    this.cs = Math.max(1.2, Math.sqrt(Math.max(lit, this.n) / Math.max(1, this.n)))
    this.gw = Math.ceil(this.aw / this.cs) + 1
    this.gh = Math.ceil(this.ah / this.cs) + 1
    if (this.head.length < this.gw * this.gh) this.head = new Int32Array(this.gw * this.gh)
    this.head.fill(-1, 0, this.gw * this.gh)
    for (let k = 0; k < this.n; k++) {
      const c = this.cellOf(this.x[k], this.y[k])
      this.next[k] = this.head[c]
      this.head[c] = k
    }
  }

  cellOf(x: number, y: number): number {
    const gx = Math.max(0, Math.min(this.gw - 1, (x / this.cs) | 0))
    const gy = Math.max(0, Math.min(this.gh - 1, (y / this.cs) | 0))
    return gy * this.gw + gx
  }

  /** The nearest dot to (x, y) (-1 : none). `skip` : a dot to pass over. */
  nearest(x: number, y: number, skip = -1, accept?: (k: number) => boolean): number {
    const gx = Math.max(0, Math.min(this.gw - 1, (x / this.cs) | 0)), gy = Math.max(0, Math.min(this.gh - 1, (y / this.cs) | 0))
    let best = -1, bd = 1e30
    const R = Math.max(this.gw, this.gh)
    for (let r = 0; r < R; r++) {
      for (let yy = gy - r; yy <= gy + r; yy++) {
        if (yy < 0 || yy >= this.gh) continue
        const edge = yy === gy - r || yy === gy + r
        const step = edge || r === 0 ? 1 : 2 * r
        for (let xx = gx - r; xx <= gx + r; xx += step) {
          if (xx < 0 || xx >= this.gw) continue
          for (let k = this.head[yy * this.gw + xx]; k >= 0; k = this.next[k]) {
            if (k === skip || (accept && !accept(k))) continue
            const dx = this.x[k] - x, dy = this.y[k] - y
            const d = dx * dx + dy * dy
            if (d < bd) { bd = d; best = k }
          }
        }
      }
      if (best >= 0 && bd <= (r * this.cs) * (r * this.cs)) break
    }
    return best
  }

  /** One weighted Lloyd step (Secord) : each dot `step` of the way to its region's
   *  centroid; a dot whose region holds no tone is placed again by the tone (born). */
  relax(step: number): void {
    this.hash()
    const n = this.n, aw = this.aw, ah = this.ah
    const sx = this.sx, sy = this.sy, sm = this.sm
    sx.fill(0, 0, n); sy.fill(0, 0, n); sm.fill(0, 0, n)
    const floor = 1e-4 * this.maxRho
    for (let j = 0; j < ah; j++) {
      const y = j + 0.5
      for (let i = 0; i < aw; i++) {
        const w = this.rho[j * aw + i]
        if (w <= floor) continue
        const x = i + 0.5
        const k = this.nearest(x, y)
        if (k < 0) continue
        sx[k] += w * x
        sy[k] += w * y
        sm[k] += w
      }
    }
    const p = { x: 0, y: 0 }
    // a dot the tone left : to the nearest toned place close by (the picture moved a
    // little : the dot follows, the line stays where it was), placed anew only when
    // there is none within about a tenth of the frame
    const reach = Math.max(4, Math.round(Math.max(aw, ah) * 0.1))
    const lit = 0.04 * this.maxRho
    for (let k = 0; k < n; k++) {
      if (sm[k] > 0) {
        this.x[k] += (sx[k] / sm[k] - this.x[k]) * step
        this.y[k] += (sy[k] / sm[k] - this.y[k]) * step
      } else if (this.nearTone(this.x[k], this.y[k], reach, lit, p)) {
        this.x[k] = p.x
        this.y[k] = p.y
        this.moved[k] = 1
      } else {
        this.sample(p)
        this.x[k] = p.x
        this.y[k] = p.y
        this.born[k] = 1
      }
    }
  }

  /** The nearest pixel holding at least `lit` within `reach` pixels (rings of
   *  growing size), with a little jitter so dots pulled to one edge do not stack. */
  nearTone(x: number, y: number, reach: number, lit: number, out: { x: number; y: number }): boolean {
    const aw = this.aw, ah = this.ah, rho = this.rho
    const cx = Math.max(0, Math.min(aw - 1, x | 0)), cy = Math.max(0, Math.min(ah - 1, y | 0))
    // one of the toned pixels of the first ring that has any and the two beyond it,
    // at random (dots that left one edge together land spread along it and a
    // little inside, not on one point)
    let count = 0, pick = -1, until = reach
    for (let r = 1; r <= until; r++) {
      for (let yy = cy - r; yy <= cy + r; yy++) {
        if (yy < 0 || yy >= ah) continue
        const edge = yy === cy - r || yy === cy + r
        const st = edge ? 1 : 2 * r
        for (let xx = cx - r; xx <= cx + r; xx += st) {
          if (xx < 0 || xx >= aw) continue
          if (rho[yy * aw + xx] < lit) continue
          count++
          if (this.rand() * count < 1) pick = yy * aw + xx
        }
      }
      if (pick >= 0 && until === reach) until = Math.min(reach, r + 2)
    }
    if (pick < 0) return false
    out.x = (pick % aw) + this.rand()
    out.y = Math.floor(pick / aw) + this.rand()
    return true
  }
}

// ── The tour ───────────────────────────────────────────────────────────────

const K = 8 // neighbours a dot looks at for a better join

export class Tour {
  n = 0
  order = new Int32Array(0) // the tour, dot ids in order
  pos = new Int32Array(0) // a dot's place in it
  nb = new Int32Array(0) // K nearest dots of each
  private queue = new Int32Array(0)
  private qHead = 0
  private qLen = 0
  private inQ = new Uint8Array(0)
  /** 2-opt passes left with no move found : the line is untangled */
  settled = false

  constructor(private st: Stipple) {}

  private dist(a: number, b: number): number {
    const x = this.st.x, y = this.st.y
    return Math.hypot(x[a] - x[b], y[a] - y[b])
  }

  private grow(n: number): void {
    if (this.pos.length < n) {
      const c = Math.ceil(n * 1.5)
      const o = new Int32Array(c)
      o.set(this.order.subarray(0, this.n))
      this.order = o
      this.pos = new Int32Array(c)
      this.nb = new Int32Array(c * K)
      this.queue = new Int32Array(c)
      this.inQ = new Uint8Array(c)
    }
  }

  private push(k: number): void {
    if (this.inQ[k]) return
    this.inQ[k] = 1
    this.queue[(this.qHead + this.qLen) % this.queue.length] = k
    this.qLen++
  }

  private wakeAll(): void {
    this.qHead = 0
    this.qLen = 0
    this.inQ.fill(0)
    for (let i = 0; i < this.n; i++) this.push(this.order[i])
    this.settled = false
  }

  /** A nearest-neighbour tour from scratch, starting at dot `start`. Needs the
   *  stipple's hash (relax() or hash()). */
  build(start: number): void {
    const st = this.st, n = st.n
    this.grow(n)
    this.n = n
    if (n === 0) return
    // the hash's cells as lists a dot can leave in one step (doubly linked), and
    // a count per cell, so a search through an emptied area skips it at once
    const cells = st.gw * st.gh
    const first = new Int32Array(cells).fill(-1), cnt = new Int32Array(cells)
    const nxt = new Int32Array(n).fill(-1), prv = new Int32Array(n).fill(-1), cellOf = new Int32Array(n)
    for (let k = 0; k < n; k++) {
      const c = st.cellOf(st.x[k], st.y[k])
      cellOf[k] = c
      nxt[k] = first[c]
      if (first[c] >= 0) prv[first[c]] = k
      first[c] = k
      cnt[c]++
    }
    const take = (k: number): void => {
      const c = cellOf[k]
      if (prv[k] >= 0) nxt[prv[k]] = nxt[k]
      else first[c] = nxt[k]
      if (nxt[k] >= 0) prv[nxt[k]] = prv[k]
      cnt[c]--
    }
    // rows of cells still holding a dot, so a far search skips empty rows
    let cur = Math.max(0, Math.min(n - 1, start))
    take(cur)
    this.order[0] = cur
    const R = Math.max(st.gw, st.gh)
    for (let s = 1; s < n; s++) {
      const x0 = st.x[cur], y0 = st.y[cur]
      const gx = Math.max(0, Math.min(st.gw - 1, (x0 / st.cs) | 0)), gy = Math.max(0, Math.min(st.gh - 1, (y0 / st.cs) | 0))
      let best = -1, bd = 1e30
      for (let r = 0; r < R; r++) {
        for (let yy = gy - r; yy <= gy + r; yy++) {
          if (yy < 0 || yy >= st.gh) continue
          const edge = yy === gy - r || yy === gy + r
          const step = edge || r === 0 ? 1 : 2 * r
          for (let xx = gx - r; xx <= gx + r; xx += step) {
            if (xx < 0 || xx >= st.gw) continue
            const c = yy * st.gw + xx
            if (!cnt[c]) continue
            for (let k = first[c]; k >= 0; k = nxt[k]) {
              const d = (st.x[k] - x0) ** 2 + (st.y[k] - y0) ** 2
              if (d < bd) { bd = d; best = k }
            }
          }
        }
        if (best >= 0 && bd <= (r * st.cs) * (r * st.cs)) break
      }
      if (best < 0) break
      take(best)
      this.order[s] = best
      cur = best
    }
    for (let i = 0; i < n; i++) this.pos[this.order[i]] = i
    this.neighbours()
    this.wakeAll()
  }

  /** Each dot's K nearest (from the stipple's hash). */
  neighbours(): void {
    const st = this.st, n = st.n, x = st.x, y = st.y
    const bi = new Int32Array(K), bd = new Float32Array(K)
    for (let a = 0; a < n; a++) {
      let m = 0
      const gx = Math.max(0, Math.min(st.gw - 1, (x[a] / st.cs) | 0)), gy = Math.max(0, Math.min(st.gh - 1, (y[a] / st.cs) | 0))
      for (let ring = 1; ring <= 3 && m < K; ring++) {
        m = 0
        for (let yy = gy - ring; yy <= gy + ring; yy++) {
          if (yy < 0 || yy >= st.gh) continue
          for (let xx = gx - ring; xx <= gx + ring; xx++) {
            if (xx < 0 || xx >= st.gw) continue
            for (let k = st.head[yy * st.gw + xx]; k >= 0; k = st.next[k]) {
              if (k === a) continue
              const d = (x[k] - x[a]) ** 2 + (y[k] - y[a]) ** 2
              if (m < K) {
                let j = m++
                while (j > 0 && bd[j - 1] > d) { bd[j] = bd[j - 1]; bi[j] = bi[j - 1]; j-- }
                bd[j] = d; bi[j] = k
              } else if (d < bd[K - 1]) {
                let j = K - 1
                while (j > 0 && bd[j - 1] > d) { bd[j] = bd[j - 1]; bi[j] = bi[j - 1]; j-- }
                bd[j] = d; bi[j] = k
              }
            }
          }
        }
      }
      const o = a * K
      for (let j = 0; j < K; j++) this.nb[o + j] = j < m ? bi[j] : -1
    }
  }

  /** Dots dropped (ids >= the new count) and dots placed anew (born) : out of the
   *  tour, then each born dot put in where it costs least, beside one of its
   *  nearest dots already in the tour. Needs the hash. */
  mend(born: Uint8Array): void {
    const st = this.st, n = st.n
    this.grow(n)
    const keep: number[] = []
    for (let i = 0; i < this.n; i++) {
      const k = this.order[i]
      if (k < n && !born[k]) keep.push(k)
    }
    const kept = new Uint8Array(n)
    for (const k of keep) kept[k] = 1
    // (ids added beyond the old count are born too)
    const add: number[] = []
    for (let k = 0; k < n; k++) if (!kept[k]) add.push(k)
    if (keep.length < 3) {
      this.n = 0
      this.build(add[0] ?? 0)
      return
    }
    const kpos = new Int32Array(n).fill(-1)
    for (let i = 0; i < keep.length; i++) kpos[keep[i]] = i
    const L = keep.length
    const after: number[][] = new Array(L)
    const accept = (k: number): boolean => kpos[k] >= 0
    const x = st.x, y = st.y
    const d = (a: number, b: number): number => Math.hypot(x[a] - x[b], y[a] - y[b])
    for (const p of add) {
      // the nearest kept dot, and the cheaper of its two joins
      const c = st.nearest(x[p], y[p], p, accept)
      if (c < 0) continue
      const ci = kpos[c]
      const nx = keep[(ci + 1) % L], pv = keep[(ci - 1 + L) % L]
      const costN = d(c, p) + d(p, nx) - d(c, nx)
      const costP = d(pv, p) + d(p, c) - d(pv, c)
      const at = costN <= costP ? ci : (ci - 1 + L) % L
      ;(after[at] ??= []).push(p)
    }
    let w = 0
    for (let i = 0; i < L; i++) {
      const a = keep[i]
      this.order[w++] = a
      const list = after[i]
      if (list) {
        // several after one dot : nearest to it first
        if (list.length > 1) list.sort((p, q) => d(a, p) - d(a, q))
        for (const p of list) this.order[w++] = p
      }
    }
    this.n = w
    for (let i = 0; i < w; i++) this.pos[this.order[i]] = i
    this.neighbours()
    // the joins near what changed are looked at first, then the whole line
    this.wakeAll()
  }

  /** The dots moved (relaxed) : the joins are looked at again. */
  moved(): void {
    this.neighbours()
    this.wakeAll()
  }

  /** Reverse the tour from place i to place j (forward, wrapping), the shorter
   *  way round (reversing the rest is the same closed tour). */
  private reverse(i: number, j: number): void {
    const n = this.n
    let len = ((j - i + n) % n) + 1
    if (len * 2 > n) {
      const ni = (j + 1) % n, nj = (i - 1 + n) % n
      i = ni
      j = nj
      len = n - len
    }
    const o = this.order, pos = this.pos
    for (let k = 0; k < len >> 1; k++) {
      const a = (i + k) % n, b = (j - k + n) % n
      const t = o[a]
      o[a] = o[b]
      o[b] = t
      pos[o[a]] = a
      pos[o[b]] = b
    }
  }

  /** 2-opt with neighbour lists, from the queue of dots to look at. At most
   *  `maxMoves` swaps (STABILITY) and `ms` milliseconds. Returns the swaps made. */
  improve(maxMoves: number, ms: number): number {
    const n = this.n
    if (n < 5) { this.settled = true; return 0 }
    const t0 = performance.now()
    const o = this.order, pos = this.pos, nb = this.nb
    let moves = 0, looked = 0
    // a long edge (a jump across a gap) gets every dot within its length as a
    // candidate, not only the 8 nearest : a crossing between two long jumps is
    // otherwise never seen from any of its four ends
    let total = 0
    for (let i = 0; i < n; i++) total += this.dist(o[i], o[(i + 1) % n])
    const long = (total / n) * 2.5
    while (this.qLen > 0 && moves < maxMoves) {
      const a = this.queue[this.qHead]
      this.qHead = (this.qHead + 1) % this.queue.length
      this.qLen--
      this.inQ[a] = 0
      const pa = pos[a]
      let done = false
      // succ : a b ... c d  ->  a c ... b d
      {
        const b = o[(pa + 1) % n]
        const dab = this.dist(a, b)
        for (let j = 0; j < K && !done; j++) {
          const c = nb[a * K + j]
          if (c < 0 || c >= n) continue
          const dac = this.dist(a, c)
          if (dac >= dab) break
          const pc = pos[c]
          const d = o[(pc + 1) % n]
          if (c === b || d === a) continue
          if (dab + this.dist(c, d) - dac - this.dist(b, d) > 1e-6) {
            this.reverse((pa + 1) % n, pc)
            this.push(a); this.push(b); this.push(c); this.push(d)
            done = true
          }
        }
      }
      // pred : b a ... d c  ->  b d ... a c
      if (!done) {
        const b = o[(pa - 1 + n) % n]
        const dab = this.dist(a, b)
        for (let j = 0; j < K && !done; j++) {
          const c = nb[a * K + j]
          if (c < 0 || c >= n) continue
          const dac = this.dist(a, c)
          if (dac >= dab) break
          const pc = pos[c]
          const d = o[(pc - 1 + n) % n]
          if (c === b || d === a) continue
          if (dab + this.dist(c, d) - dac - this.dist(b, d) > 1e-6) {
            this.reverse(pos[a], pos[d])
            this.push(a); this.push(b); this.push(c); this.push(d)
            done = true
          }
        }
      }
      if (!done) done = this.longMove(a, long)
      if (done) moves++
      if ((++looked & 63) === 0 && performance.now() - t0 > ms) break
    }
    this.settled = this.qLen === 0
    return moves
  }

  /** 2-opt from `a` against every dot near it (the hash, up to 6 cells round),
   *  for a join longer than `long`. */
  private longMove(a: number, long: number): boolean {
    const st = this.st, n = this.n, o = this.order, pos = this.pos
    const pa = pos[a]
    for (const dir of [1, -1]) {
      const b = o[(pa + dir + n) % n]
      const dab = this.dist(a, b)
      if (dab <= long) continue
      const R = Math.min(6, Math.ceil(dab / st.cs))
      const gx = Math.max(0, Math.min(st.gw - 1, (st.x[a] / st.cs) | 0)), gy = Math.max(0, Math.min(st.gh - 1, (st.y[a] / st.cs) | 0))
      for (let yy = Math.max(0, gy - R); yy <= Math.min(st.gh - 1, gy + R); yy++) {
        for (let xx = Math.max(0, gx - R); xx <= Math.min(st.gw - 1, gx + R); xx++) {
          for (let c = st.head[yy * st.gw + xx]; c >= 0; c = st.next[c]) {
            if (c === a || c === b || c >= n) continue
            const dac = this.dist(a, c)
            if (dac >= dab) continue
            const pc = pos[c]
            const d = o[(pc + dir + n) % n]
            if (d === a) continue
            if (dab + this.dist(c, d) - dac - this.dist(b, d) > 1e-6) {
              if (dir > 0) this.reverse((pa + 1) % n, pc)
              else this.reverse(pa, pos[d])
              this.push(a); this.push(b); this.push(c); this.push(d)
              return true
            }
          }
        }
      }
    }
    return false
  }
}
