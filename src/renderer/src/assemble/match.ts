// Assemble — unit selection, the corpus map, and the time curves.
//
// The selection model is CataRT's, ported : every candidate unit is scored by a
// TARGET COST (how far it sits from the point we want in descriptor space) plus
// a CONCATENATION COST (how the join with the previous clip reads). Greedy
// nearest-neighbour rather than a Viterbi path — the same trade Schwarz made
// moving from Caterpillar to CataRT, and for the same reason: in 'live' mode the
// target isn't known in advance, so global optimisation has nothing to optimise.
//
// The similarity↔contrast dial is the one twist. Rather than always minimising
// the concatenation cost, it names a DESIRED join distance : 0 asks for the
// nearest neighbour (clips morph into each other), 1 asks for the farthest
// (every cut is a slap), and the middle asks for a mid-distance neighbour.

import {
  DESC_N,
  LIVE_DESC_N,
  VISUAL_DESC_N,
  clipSrcOf,
  fitWeights,
  distance,
  zscore,
  type AssembleClip,
  type AssembleCorpus,
  type AssembleParams,
  type AssembleUnit,
  type CurveShape,
  type JoinKind,
  type InsideKind,
  TRAJ_PATH_MAX,
  cleanForm
} from '@shared/assemble'
import { tempoBpm } from '../engine/tempoSignal'

/**
 * Pick one candidate by Boltzmann sampling over cost — Schödl's eq. (2),
 * `P_ij ∝ exp(−D_{i+1,j}/σ)`, normalised over the row.
 *
 * `variety` is σ, expressed relative to the corpus's own distance scale so it
 * means the same thing on any folder. Schödl: "smaller values of σ emphasize
 * just the very best transitions, while larger values allow for greater variety
 * at the cost of poorer transitions." A top-k uniform draw (what this used to
 * do) is wrong for the same reason: it makes the best and the k-th best
 * candidate equally likely, so a clear winner gets diluted by also-rans.
 */
export function boltzmannPick(
  scored: Array<{ i: number; cost: number }>,
  sigma: number,
  rnd: number
): number {
  if (!scored.length) return -1
  let best = scored[0]
  for (const s of scored) if (s.cost < best.cost) best = s;
  if (sigma <= 1e-6) return best.i // σ→0 : always the single best transition
  // Offsetting by the minimum before exp() is the standard softmax
  // stabilisation — it cancels in the normalisation and stops exp() underflow
  // from making every weight zero.
  let total = 0
  const w = new Array<number>(scored.length)
  for (let k = 0; k < scored.length; k++) {
    w[k] = Math.exp(-(scored[k].cost - best.cost) / sigma)
    total += w[k]
  }
  if (!(total > 0)) return best.i
  let r = rnd * total
  for (let k = 0; k < scored.length; k++) {
    r -= w[k]
    if (r <= 0) return scored[k].i
  }
  return best.i
}

// ── Seeded RNG ───────────────────────────────────────────────────────────
// Generation must be reproducible : an assemblage saves its seed, and Variation
// is nothing more than the same recipe re-rolled at a neighbouring seed.
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ── Time curves ──────────────────────────────────────────────────────────

/** Evaluate a curve shape at sequence position t (0..1) → 0..1. */
export function curveAt(shape: CurveShape, t: number, rnd = 0): number {
  const x = t < 0 ? 0 : t > 1 ? 1 : t
  switch (shape) {
    case 'rise':
      return x
    case 'fall':
      return 1 - x
    case 'accel':
      return x * x // slow start, late rush
    case 'decel':
      return 1 - (1 - x) * (1 - x)
    case 'arch':
      return Math.sin(x * Math.PI) // out and back
    case 'valley':
      return 1 - Math.sin(x * Math.PI)
    case 'scurve':
      return x * x * (3 - 2 * x)
    case 'step':
      return x < 0.5 ? 0 : 1
    case 'random':
      return rnd
    case 'flat':
    default:
      return 0.5
  }
}

/**
 * Turn a curve reading into a multiplier. Neutral (0.5) is always 1×; `amount`
 * opens the range symmetrically in octaves, so the curve dilates and compresses
 * time by the same factor either side of neutral.
 */
export function curveMul(shape: CurveShape, t: number, amount: number, rnd = 0): number {
  const c = curveAt(shape, t, rnd)
  return Math.pow(2, (c - 0.5) * 2 * amount * 3) // ±3 octaves at amount 1
}

// ── The CUT dial ─────────────────────────────────────────────────────────
// Slider position 0 = natural (baseCut 0, shots keep their own lengths); the
// rest of the travel maps LOG from a leisurely 3 s down to a strobing 80 ms, so
// pushing right = faster cutting = more clips. Shared by the tab, the
// Inspector and the `cut` modulation target.
const CUT_MAX = 3
const CUT_MIN = 0.08
export const cutFromT = (t: number): number =>
  t <= 0.001 ? 0 : CUT_MAX * Math.pow(CUT_MIN / CUT_MAX, (Math.min(1, t) - 0.001) / 0.999)
export const tFromCut = (c: number): number =>
  c <= 0 ? 0 : 0.001 + (Math.log(c / CUT_MAX) / Math.log(CUT_MIN / CUT_MAX)) * 0.999
export const fmtCut = (s: number): string => (s <= 0 ? 'natural' : s < 1 ? `${Math.round(s * 1000)}ms` : `${s.toFixed(2)}s`)

// ── The corpus map (PCA) ─────────────────────────────────────────────────

/**
 * Project the corpus onto its two principal axes, normalized to 0..1, for the
 * scatter plot and for trajectory endpoints.
 *
 * Power iteration with deflation : ~30 lines, no dependency, and more than
 * adequate for a hand-designed ~15-dimensional descriptor space. (t-SNE/UMAP
 * earn their complexity on raw high-dimensional embeddings, not here.)
 */
export function corpusMap(
  units: AssembleUnit[],
  mean: number[],
  std: number[]
): { pos: Array<[number, number]>; axes: [number[], number[]] } {
  const n = units.length
  // The picture's axes only (see VISUAL_DESC_N) : the sound axes match, but
  // the map stays the picture's, as it was before they existed.
  const D = VISUAL_DESC_N
  const zs = units.map((u) => zscore(u.desc, mean, std).slice(0, D))
  const cov: number[][] = Array.from({ length: D }, () => new Array<number>(D).fill(0))
  for (const z of zs) {
    for (let i = 0; i < D; i++) for (let j = i; j < D; j++) cov[i][j] += z[i] * z[j];
  }
  for (let i = 0; i < D; i++) {
    for (let j = i; j < D; j++) {
      cov[i][j] /= Math.max(1, n)
      cov[j][i] = cov[i][j]
    }
  }

  const mulv = (m: number[][], v: number[]): number[] => {
    const out = new Array<number>(D).fill(0)
    for (let i = 0; i < D; i++) {
      let s = 0
      for (let j = 0; j < D; j++) s += m[i][j] * v[j];
      out[i] = s
    }
    return out
  }
  const norm = (v: number[]): number => Math.sqrt(v.reduce((s, x) => s + x * x, 0))

  // Project `v` off `against` and renormalise (Gram-Schmidt).
  const orthonormal = (v: number[], against: number[] | null): number[] => {
    let out = v
    if (against) {
      const d = out.reduce((s, x, i) => s + x * against[i], 0)
      out = out.map((x, i) => x - d * against[i])
    }
    const n2 = norm(out)
    return n2 > 1e-9 ? out.map((x) => x / n2) : out
  }

  const power = (
    m: number[][],
    against: number[] | null = null,
    iters = 80
  ): { vec: number[]; val: number } => {
    // A fixed non-degenerate start beats Math.random() here : the map must be
    // identical every time the same corpus is opened.
    let v = orthonormal(
      Array.from({ length: D }, (_, i) => Math.sin(i * 1.7 + 0.3)),
      against
    )
    let val = 0
    for (let k = 0; k < iters; k++) {
      // Re-orthogonalising each step keeps the 2nd component from drifting back
      // onto the 1st when λ1 ≈ λ2, and — critically — means the early-out below
      // returns a vector that is still perpendicular to it. Returning the raw
      // start vector instead (as this did) collapsed a rank-1 corpus's map onto
      // a diagonal line rather than spreading it along one axis.
      const w = orthonormal(mulv(m, v), against)
      const nv = norm(mulv(m, v))
      if (nv < 1e-9) return { vec: v, val: 0 }
      v = w
      val = nv
    }
    return { vec: v, val }
  }

  const p1 = power(cov)
  // Deflate the dominant component so the second iteration finds the next axis.
  const cov2 = cov.map((row, i) => row.map((x, j) => x - p1.val * p1.vec[i] * p1.vec[j]))
  const p2 = power(cov2, p1.vec)

  const raw = zs.map(
    (z) =>
      [
        z.reduce((s, x, i) => s + x * p1.vec[i], 0),
        z.reduce((s, x, i) => s + x * p2.vec[i], 0)
      ] as [number, number]
  )
  // Normalize to 0..1 with a small margin so points don't sit on the frame.
  const fit = (vals: number[]): ((v: number) => number) => {
    // reduce, not Math.min(...vals) : spreading one argument per unit blows the
    // call stack somewhere north of ~100k units.
    let lo = Infinity
    let hi = -Infinity
    for (const v of vals) {
      if (v < lo) lo = v
      if (v > hi) hi = v
    }
    const span = hi - lo
    return span > 1e-6 ? (v) => 0.04 + ((v - lo) / span) * 0.92 : () => 0.5
  }
  const fx = fit(raw.map((r) => r[0]))
  const fy = fit(raw.map((r) => r[1]))
  return { pos: raw.map((r) => [fx(r[0]), fy(r[1])] as [number, number]), axes: [p1.vec, p2.vec] }
}

// ── Trajectories ─────────────────────────────────────────────────────────

/** Where in its shape (0..1) the trajectory is at edit position `progress` :
 *  `trajCycles` times across the edit, every other one backwards with
 *  `trajBack`. At the defaults (1 cycle, one way) it is `progress` itself, so
 *  an older recipe walks its line exactly as it did. */
export function trajPhase(p: AssembleParams, progress: number): number {
  const n = Math.max(1, Math.min(32, Math.round(p.trajCycles ?? 1)))
  const e = Math.max(0, Math.min(1, progress)) * n
  let cyc = Math.floor(e)
  let u = e - cyc
  if (cyc >= n) {
    cyc = n - 1
    u = 1
  }
  return p.trajBack && cyc % 2 === 1 ? 1 - u : u
}

/** The shape's point at phase u, in map space (null : a drawn path too short
 *  to walk). Line : A → B. Circle : round the circle whose diameter is A–B,
 *  starting at A. Drawn : along the path, at u of its length. */
export function trajMapPoint(p: AssembleParams, u: number): [number, number] | null {
  u = Math.max(0, Math.min(1, u))
  const [ax, ay] = p.trajFrom
  const [bx, by] = p.trajTo
  const shape = p.trajShape ?? 'line'
  if (shape === 'circle') {
    const cx = (ax + bx) / 2
    const cy = (ay + by) / 2
    const r = Math.hypot(ax - cx, ay - cy)
    const a0 = Math.atan2(ay - cy, ax - cx)
    const a = a0 + u * Math.PI * 2
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
  }
  if (shape === 'drawn') {
    const q = p.trajPath ?? []
    const n = Math.floor(q.length / 2)
    if (n < 2) return null
    let tot = 0
    for (let k = 0; k + 1 < n; k++) tot += Math.hypot(q[k * 2 + 2] - q[k * 2], q[k * 2 + 3] - q[k * 2 + 1])
    let d = u * tot
    for (let k = 0; k + 1 < n; k++) {
      const l = Math.hypot(q[k * 2 + 2] - q[k * 2], q[k * 2 + 3] - q[k * 2 + 1])
      if (d <= l) {
        const f = l > 1e-9 ? d / l : 0
        return [q[k * 2] + (q[k * 2 + 2] - q[k * 2]) * f, q[k * 2 + 1] + (q[k * 2 + 3] - q[k * 2 + 1]) * f]
      }
      d -= l
    }
    return [q[n * 2 - 2], q[n * 2 - 1]]
  }
  return [ax + (bx - ax) * u, ay + (by - ay) * u]
}

/** A stroke drawn on the map, kept as at most TRAJ_PATH_MAX points evenly
 *  along its length (x, y pairs, 0..1). */
export function resampleStroke(pts: Array<[number, number]>): number[] {
  if (pts.length < 2) return pts.flat()
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const tot = cum[cum.length - 1]
  if (tot < 1e-6) return [...pts[0], ...pts[0]]
  const n = Math.min(TRAJ_PATH_MAX, Math.max(2, pts.length))
  const out: number[] = []
  let j = 0
  for (let k = 0; k < n; k++) {
    const d = (k / (n - 1)) * tot
    while (j < pts.length - 2 && cum[j + 1] < d) j++
    const seg = cum[j + 1] - cum[j]
    const f = seg > 1e-9 ? (d - cum[j]) / seg : 0
    out.push(
      Math.max(0, Math.min(1, pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f)),
      Math.max(0, Math.min(1, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f))
    )
  }
  return out
}

// ── Generation ───────────────────────────────────────────────────────────

const MAX_CLIPS = 600

/**
 * The corpus's typical JOIN distance : the mean of `distance(tail_a, head_b)`
 * over a random sample of ordered pairs. This is the scale everything about
 * cutting is expressed in — the contrast dial asks for a fraction of it, and σ
 * is a multiple of it — so "similar" and "contrasting" mean the same thing
 * whether the corpus is thirty near-identical takes or a wild mixed bag.
 */
export function joinScale(
  zTail: number[][],
  zHead: number[][],
  w: number[],
  rng: () => number
): number {
  const n = zTail.length
  if (n < 2) return 1
  let s = 0
  const N = Math.min(400, n * 4)
  for (let k = 0; k < N; k++) {
    const a = (rng() * n) | 0
    let b = (rng() * n) | 0
    if (b === a) b = (a + 1) % n // a unit joined to itself is not a transition
    s += distance(zTail[a], zHead[b], w)
  }
  return Math.max(1e-3, (s / N) * 1.4)
}

export interface GenerateInput {
  corpus: AssembleCorpus
  params: AssembleParams
  seed: number
  /** PCA positions, so trajectory endpoints given in map space can be honoured. */
  map: Array<[number, number]>
  /** Live descriptor target (first LIVE_DESC_N axes) for 'live' mode; the
   *  generated edit then follows whatever the instrument was showing. */
  liveTarget?: number[] | null
  /** The tempo a cut in beats is measured in (absent : the transport's). */
  bpm?: number
}

/**
 * The chooser behind generate() and rerollEdit() : the corpus z-scored once,
 * the join scale, the trajectory's ends, the no-repeat window and the dice.
 * One per edit; `pick` chooses a unit, `clipAt` makes its clip.
 */
function makePicker({ corpus, params, seed, map, liveTarget, bpm }: GenerateInput) {
  const beatSec = 60 / Math.max(1, bpm ?? tempoBpm())
  const cutBeats = params.cutBeats && params.cutBeats > 0 ? params.cutBeats : 0
  const { units, mean, std } = corpus
  const rng = mulberry32(seed)
  const z = units.map((u) => zscore(u.desc, mean, std))
  // Join vectors : how each unit ENDS and how each unit BEGINS. Older caches
  // predate these, so fall back to the unit mean.
  const zTail = units.map((u) => zscore(u.tail ?? u.desc, mean, std))
  const zHead = units.map((u) => zscore(u.head ?? u.desc, mean, std))
  const w = fitWeights(params.weights)

  // Reference scale for both the contrast dial and σ. Schödl sets σ from the
  // average of the TRANSITION matrix D, so this must be sampled over actual
  // joins — tail of one unit against head of another — not over unit means.
  // (Measuring it on the means was a real bug: a corpus whose shots all average
  // alike but begin and end very differently would collapse the dial to zero.)
  const dRef = joinScale(zTail, zHead, w, rng)

  // Trajectory endpoints are given in MAP space; convert to a target by finding
  // the units nearest those points and using their descriptor vectors.
  const nearestZ = (pt: [number, number]): number[] => {
    let best = 0
    let bd = Infinity
    for (let i = 0; i < map.length; i++) {
      const d = (map[i][0] - pt[0]) ** 2 + (map[i][1] - pt[1]) ** 2
      if (d < bd) {
        bd = d
        best = i
      }
    }
    return z[best]
  }
  const shape = params.trajShape ?? 'line'
  const trajA = params.mode === 'trajectory' ? nearestZ(params.trajFrom) : null
  const trajB = params.mode === 'trajectory' ? nearestZ(params.trajTo) : null
  // A drawn path or a circle : the target at each point is a blend of the few
  // units nearest it on the map (inverse distance), so the walk follows the
  // shape smoothly instead of jumping from one nearest shot to the next.
  const blendAt = (pt: [number, number]): number[] => {
    const K = Math.min(4, map.length)
    const best: Array<{ i: number; d: number }> = []
    for (let i = 0; i < map.length; i++) {
      const d = (map[i][0] - pt[0]) ** 2 + (map[i][1] - pt[1]) ** 2
      if (best.length < K || d < best[best.length - 1].d) {
        best.push({ i, d })
        best.sort((a, b) => a.d - b.d)
        if (best.length > K) best.pop()
      }
    }
    const out = new Array<number>(DESC_N).fill(0)
    let tot = 0
    for (const b of best) {
      const wt = 1 / (Math.sqrt(b.d) + 0.01)
      tot += wt
      for (let k = 0; k < DESC_N; k++) out[k] += z[b.i][k] * wt
    }
    return tot > 0 ? out.map((x) => x / tot) : out
  }
  const recent: number[] = []
  const byId = new Map(units.map((u, i) => [u.id, i]))

  /** Choose a unit at sequence position `progress`, joining from `prev` (how
   *  the clip before it ENDS) and, when given, into `next` (how the clip after
   *  it BEGINS : a re-rolled cut lands on a kept one). -1 = nothing left. */
  const pick = (progress: number, prev: number[] | null, next: number[] | null = null, contrast: number = params.contrast): number => {
    // Where in descriptor space do we want to be at this moment?
    let target: number[] | null = null
    // Weights for the TARGET term only. In live mode the vision bus supplies
    // just the first LIVE_DESC_N axes, and leaving the rest at z=0 is NOT "no
    // pull" — z=0 is the corpus mean, so a distinctively grainy or bursty shot
    // gets penalised on axes the live target knows nothing about (and turning
    // its weight UP made it worse). Zero those weights instead.
    let tw = w
    if (params.mode === 'trajectory' && trajA && trajB) {
      const u = trajPhase(params, progress)
      if (shape === 'line') target = trajA.map((a, i) => a + (trajB[i] - a) * u)
      else {
        const pt = trajMapPoint(params, u)
        target = pt ? blendAt(pt) : trajA.map((a, i) => a + (trajB[i] - a) * u)
      }
    } else if (params.mode === 'live' && liveTarget && liveTarget.length) {
      target = new Array<number>(DESC_N).fill(0)
      const n = Math.min(liveTarget.length, LIVE_DESC_N)
      for (let i = 0; i < n; i++) target[i] = (liveTarget[i] - mean[i]) / std[i];
      tw = w.map((x, i) => (i < n ? x : 0))
    }

    const wantJoin = contrast * dRef
    for (let attempt = 0; attempt < 2; attempt++) {
      const scored: Array<{ i: number; cost: number }> = []
      for (let i = 0; i < units.length; i++) {
        if (recent.includes(i)) continue
        // Target cost : does this unit sit where we want to be in the space?
        const tc = target ? distance(z[i], target, tw) : 0
        // Concatenation cost : how does the cut itself read? Compares how the
        // previous clip ENDS to how this one BEGINS (Schödl's successor rule),
        // then measures that against the distance the contrast dial asked for.
        const cc = prev ? Math.abs(distance(zHead[i], prev, w) - wantJoin) : 0
        // ... and, before a kept cut, how this one ENDS against how that begins
        const nc = next ? Math.abs(distance(next, zTail[i], w) - wantJoin) : 0
        scored.push({ i, cost: tc + cc + nc })
      }
      // Boltzmann draw over the costs : σ from the variety dial, scaled by the
      // corpus's own distance spread (Schödl sets σ from the mean of D).
      const idx = scored.length ? boltzmannPick(scored, params.variety * dRef * 0.5, rng()) : -1
      if (idx >= 0) {
        recent.push(idx)
        while (recent.length > Math.min(params.noRepeat, Math.max(0, units.length - 2))) recent.shift();
        return idx
      }
      // Everything is inside the no-repeat window (a tiny corpus) : clear it
      // rather than stall, so a 5-unit folder still produces an edit.
      recent.length = 0
    }
    return -1
  }

  /** The clip unit `ui` plays at `progress` : its screen length from the
   *  length curve (or `fixedDur`), its rate from the speed curve. */
  const clipAt = (ui: number, progress: number): AssembleClip => {
    const u = units[ui]
    const lenMul = curveMul(params.lenShape, progress, params.lenAmount, rng())
    const spdMul = curveMul(params.spdShape, progress, params.spdAmount, rng())
    // Drawn unconditionally so a given seed replays identically whatever the
    // parameters (conditional draws would shift every later draw).
    const offsetDraw = rng()
    const speed = Math.min(8, Math.max(0.1, spdMul))
    // The CUT dial : 0 = the shot's own analysed length, else an absolute base
    // in seconds. The length curve breathes around whichever base is chosen.
    const base = cutBeats > 0 ? cutBeats * beatSec : params.baseCut > 0 ? params.baseCut : u.dur
    let durSec = Math.min(20, Math.max(0.05, base * lenMul))
    if (cutBeats > 0) {
      // whole beats (or whole cuts, under a beat) : the length curve then
      // gives multiples of the division
      const unit = cutBeats >= 1 ? 1 : cutBeats
      const b = Math.max(unit, Math.round((cutBeats * lenMul) / unit) * unit)
      durSec = Math.max(0.05, Math.min(Math.max(20, beatSec), b * beatSec))
    }
    // When the cut is shorter than the shot, start it at a seeded random
    // moment INSIDE the shot — thirty 0.3s cuts of the same few opening
    // frames would read as a stutter, not an edit. Then keep the in-point
    // inside the file even when speed eats source fast.
    const consumed = durSec * speed
    const slack = Math.max(0, u.dur - consumed)
    const inSec = Math.max(0, Math.min(u.start + offsetDraw * slack, Math.max(0, u.fileDur - consumed)))
    return { unitId: u.id, file: u.file, fileName: u.fileName, inSec, durSec, speed, ...(u.src ? { src: u.src } : clipSrcOf(u, corpus.folder)) }
  }

  /** How a clip already in an edit ends / begins (null : its unit is not in
   *  this corpus, so the join to it is left free). */
  const tailOf = (c: AssembleClip): number[] | null => {
    const i = byId.get(c.unitId)
    return i === undefined ? null : zTail[i]
  }
  const headOf = (c: AssembleClip): number[] | null => {
    const i = byId.get(c.unitId)
    return i === undefined ? null : zHead[i]
  }
  const remember = (c: AssembleClip): void => {
    const i = byId.get(c.unitId)
    if (i === undefined) return
    recent.push(i)
    while (recent.length > Math.min(params.noRepeat, Math.max(0, units.length - 2))) recent.shift();
  }
  /** A join's distance, relative to the corpus's typical one (1 = typical). */
  const joinD = (from: AssembleClip, to: AssembleClip): number | null => {
    const a = tailOf(from)
    const b = headOf(to)
    return a && b ? distance(b, a, w) / dRef : null
  }
  const pickWith = (progress: number, prev: number[] | null, contrast: number): number => pick(progress, prev, null, contrast)
  /** The finished edit : its joins, and each clip's length in beats when the
   *  recipe cuts in beats. */
  const finish = (clips: AssembleClip[]): AssembleClip[] => {
    let out = assignJoins(clips, params, joinD)
    const im = params.inside ?? 'none'
    const amt = Math.max(0, Math.min(1, params.insideAmt ?? 0.3))
    if (im !== 'none' && amt > 0) {
      // its own dice, so the edit's cuts stay what they are with or without it
      const ir = mulberry32((seed ^ 0x1b5e7) >>> 0)
      const kinds: InsideKind[] = ['freeze', 'bounce', 'stutter']
      out = out.map((c) => {
        const a = ir()
        const k = kinds[(ir() * 3) | 0]
        if (c.locked) return c
        const { play: _p, ...bare } = c
        // under ~0.2 s there is nothing to hold, bounce or stutter
        return a < amt && c.durSec >= 0.2 ? { ...bare, play: im === 'mixed' ? k : im } : bare
      })
    }
    if (!cutBeats) return out
    return out.map((c) => (c.locked && c.beats ? c : { ...c, beats: Math.round((c.durSec / beatSec) * 1000) / 1000 }))
  }
  return { pick, pickWith, clipAt, tailOf, headOf, remember, zTail, joinD, finish }
}

/**
 * Mark how each clip comes in, from the recipe's join mode : none (hard cuts,
 * the default : the clips come back without a mark), all dissolves, all
 * glitches, or by the join's distance against the corpus's typical one (under
 * 0.55 a dissolve, over 0.95 a glitch, between them a cut). A join is never
 * longer than half of either clip. A locked clip keeps its own join.
 */
export function assignJoins(clips: AssembleClip[], params: AssembleParams, joinD: (a: AssembleClip, b: AssembleClip) => number | null): AssembleClip[] {
  const mode = params.join ?? 'cut'
  const len = Math.max(0.04, Math.min(2, params.joinLen ?? 0.4))
  return clips.map((c, i) => {
    if (c.locked) return c
    const { join: _j, joinSec: _s, ...bare } = c
    if (mode === 'cut' || i === 0) return bare
    const prev = clips[i - 1]
    let kind: JoinKind | null = mode === 'distance' ? null : mode
    if (mode === 'distance') {
      const d = joinD(prev, c)
      kind = d === null ? null : d < 0.55 ? 'dissolve' : d > 0.95 ? 'glitch' : null
    }
    if (!kind) return bare
    const sec = Math.min(len, c.durSec * 0.5, prev.durSec * 0.5)
    return sec >= 0.03 ? { ...bare, join: kind, joinSec: sec } : bare
  })
}

/**
 * Build the edit decision list.
 *
 * Clips are chosen one at a time; each is given a screen duration from the
 * length curve and a playback rate from the speed curve. The two are
 * independent by design — a clip can be held long AND run fast, which is where
 * the interesting time-dilation lives.
 */
export function generate(input: GenerateInput): AssembleClip[] {
  const { corpus, params } = input
  if (!corpus.units.length) return []
  const form = cleanForm(params.form)
  const P = makePicker(input)
  if (form.length >= 2) return P.finish(generateForm(input, form, P))
  const clips: AssembleClip[] = []
  let prev: number[] | null = null
  let t = 0
  const total = Math.max(1, params.duration)

  while (t < total && clips.length < MAX_CLIPS) {
    const progress = t / total
    const ui = P.pick(progress, prev)
    if (ui < 0) break
    const c = P.clipAt(ui, progress)
    clips.push(c)
    t += c.durSec
    prev = P.zTail[ui] // the next join is measured from how THIS clip ends
  }
  // No silent caps : if the clip ceiling stopped us short of the requested
  // length, say so rather than quietly returning a shorter edit.
  if (clips.length >= MAX_CLIPS && t < total * 0.95) {
    console.warn(
      `[assemble] hit the ${MAX_CLIPS}-clip ceiling at ${t.toFixed(1)}s of a ` +
        `${total}s target : the corpus's units are very short. Raise the cut-length ` +
        `curve or the segmentation's minimum unit for a longer edit.`
    )
  }
  // Trim the last clip so the edit lands ON the requested duration instead of
  // overshooting it by up to a whole clip (which could be 20s).
  const last = clips[clips.length - 1]
  if (last && t > total) {
    const over = t - total
    if (last.durSec - over >= 0.08) last.durSec = last.durSec - over
  }
  return P.finish(clips)
}

/**
 * An edit with a FORM : the length cut into equal sections, one per letter.
 * A letter's first section is a walk of its own (it opens with a contrasting
 * join, so a new section reads as one); a letter met again plays that section
 * again, cut for cut, but for `formVary` of its cuts, chosen anew in their
 * place and at their length. The recipe's curves and trajectory still run over
 * the whole edit.
 */
function generateForm(input: GenerateInput, form: string, P: ReturnType<typeof makePicker>): AssembleClip[] {
  const { params } = input
  const rng = mulberry32((input.seed ^ 0x5f0e11) >>> 0)
  const total = Math.max(1, params.duration)
  const secLen = total / form.length
  const vary = Math.max(0, Math.min(1, params.formVary ?? 0))
  const first = new Map<string, AssembleClip[]>()
  const out: AssembleClip[] = []
  let prev: number[] | null = null
  let t = 0
  for (let s = 0; s < form.length && out.length < MAX_CLIPS; s++) {
    const letter = form[s]
    const t0 = s * secLen
    const seen = first.get(letter)
    if (seen) {
      // the refrain : the same cuts, some made anew
      for (const c0 of seen) {
        if (out.length >= MAX_CLIPS) break
        const progress = t / total
        let c: AssembleClip = { ...c0 }
        if (vary > 0 && rng() < vary) {
          const ui = P.pick(progress, prev)
          if (ui >= 0) {
            const n = P.clipAt(ui, progress)
            n.durSec = c0.durSec
            const u = input.corpus.units[ui]
            n.inSec = Math.max(0, Math.min(n.inSec, Math.max(0, u.fileDur - n.durSec * n.speed)))
            c = n
          }
        } else P.remember(c)
        delete c.locked
        out.push(c)
        t += c.durSec
        prev = P.tailOf(c)
      }
      continue
    }
    // a new section : its own walk, opening on a contrasting join
    const sec: AssembleClip[] = []
    const end = t0 + secLen
    let opening = s > 0
    while (t < end - 0.04 && out.length < MAX_CLIPS) {
      const progress = t / total
      const ui: number = opening ? P.pickWith(progress, prev, Math.max(params.contrast, 0.8)) : P.pick(progress, prev)
      opening = false
      if (ui < 0) break
      const c = P.clipAt(ui, progress)
      if (t + c.durSec > end) {
        const left = end - t
        if (left >= 0.08) c.durSec = left
        else if (sec.length) {
          sec[sec.length - 1].durSec += left
          t = end
          break
        }
      }
      sec.push(c)
      out.push(c)
      t += c.durSec
      prev = P.zTail[ui]
    }
    first.set(letter, sec)
  }
  return out
}

/**
 * Re-roll an edit but for its LOCKED cuts : every run of unlocked cuts is cut
 * again into the same stretch of screen time, joining from the kept cut before
 * it and into the kept cut after it, so the cuts you liked stay where they are
 * and the new ones meet them as the recipe asks. `only` re-rolls that one cut
 * and keeps all the others (a swap). Locked cuts come back unchanged, lock
 * included; the new ones are unlocked. Same seed, same result.
 */
export function rerollEdit(input: GenerateInput & { clips: AssembleClip[]; only?: number }): AssembleClip[] {
  const { corpus, clips } = input
  if (!corpus.units.length || !clips.length) return clips.slice()
  const keep = (i: number): boolean => (input.only !== undefined ? i !== input.only : !!clips[i].locked)
  if (clips.every((_, i) => keep(i))) return clips.slice()
  const P = makePicker(input)
  const total = edlDuration(clips) || 1
  // a cut's usual length under this recipe : the base cut, or the corpus's
  // median shot
  const durs = corpus.units.map((u) => u.dur).sort((a, b) => a - b)
  const typicalCut = input.params.baseCut > 0 ? input.params.baseCut : durs[durs.length >> 1] || 1
  const out: AssembleClip[] = []
  let t = 0
  let i = 0
  while (i < clips.length) {
    if (keep(i)) {
      out.push(clips[i])
      P.remember(clips[i])
      t += clips[i].durSec
      i++
      continue
    }
    // a run of cuts to make again : [i, j)
    let j = i
    let span = 0
    while (j < clips.length && !keep(j)) span += clips[j++].durSec
    const prevClip = out[out.length - 1]
    let prev = prevClip ? P.tailOf(prevClip) : null
    const nextHead = j < clips.length ? P.headOf(clips[j]) : null
    const runStart = out.length
    let filled = 0
    // a single cut keeps its length (a swap); a run is cut afresh by the recipe
    const single = j - i === 1
    while (filled < span - 0.04 && out.length - runStart < MAX_CLIPS) {
      const progress = (t + filled) / total
      const left = span - filled
      // the cut that likely ends the run (what is left fits about one cut)
      // also joins into the kept cut after it
      const last = single || left < typicalCut * 1.5
      const ui = P.pick(progress, prev, last ? nextHead : null)
      if (ui < 0) break
      const c = P.clipAt(ui, progress)
      if (single) c.durSec = span
      if (c.durSec > left) c.durSec = left
      if (c.durSec < 0.05 && out.length > runStart) {
        out[out.length - 1].durSec += c.durSec
        filled = span
        break
      }
      // the source must hold the cut at its rate
      const u = corpus.units[ui]
      c.inSec = Math.max(0, Math.min(c.inSec, Math.max(0, u.fileDur - c.durSec * c.speed)))
      out.push(c)
      filled += c.durSec
      prev = P.zTail[ui]
    }
    t += span
    i = j
  }
  return P.finish(out)
}

/** Total screen time of an edit. */
export const edlDuration = (clips: AssembleClip[]): number =>
  clips.reduce((s, c) => s + c.durSec, 0)
