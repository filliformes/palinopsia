// One Line's dots and tour, off the main thread (engine/OneLineSource.ts draws
// them; the model : engine/oneLineModel.ts). The source asks for an update a few
// times a second (RATE) : with the sidechain's brightness read small (or nothing :
// a built-in picture, drawn here at its own time), the dot count and the tone.
// Each update relaxes the dots a step toward the new picture, mends the tour
// around the dots that were added or placed anew, untangles it by a few 2-opt
// moves, and sends back every dot (by id, so the source can glide each one from
// where it was) and the tour.
//
// third-party: Weighted Voronoi stippling (Secord 2002)
// third-party: TSP Art (Kaplan and Bosch 2005)

import { Stipple, Tour, buildDensity, rng, type Tone } from '../engine/oneLineModel'

export interface OneLineSettings {
  n: number // dots
  picture: number // the built-in picture (also when the sidechain is dark)
  tone: Tone
  relax: number // 0..1 : Lloyd steps an update (how evenly the dots spread)
  stability: number // 0..1 : how little the dots and the tour may change an update
  aspect: number // the drawing's width over its height
}

export type ToWorker =
  | {
      t: 'go'
      s: OneLineSettings
      // the sidechain's luminance, rows top-down (null : the built-in picture)
      lum: Uint8Array | null
      gw: number
      gh: number
      picT: number
      // start again from scratch (DRAW IT NOW) : from the dot nearest (u, v), or anywhere
      redraw: { u: number; v: number } | null
      // the first dots the source drew itself (its rough start), kept as ids 0..
      seed?: { u: Float32Array; v: Float32Array; order: Int32Array }
    }

export type FromWorker = {
  t: 'tour'
  n: number
  u: Float32Array // by id, 0..1 across
  v: Float32Array // by id, 0..1 down
  d: Float32Array // by id, the tone under the dot 0..1
  born: Uint8Array // by id : placed anew this update, or moved to follow the tone (it grows out of the line)
  order: Int32Array // the tour, ids
  rebuilt: boolean // a tour made from scratch (DRAW IT NOW)
  fromPicture: boolean // the built-in picture was drawn (no sidechain, or a dark one)
  settled: boolean
  ms: number
}

const post = (m: FromWorker, tr?: Transferable[]): void => (self as unknown as Worker).postMessage(m, tr ?? [])

const rand = rng(((Math.random() * 1e9) | 0) + 1)
const st = new Stipple(rand)
const tour = new Tour(st)
let started = false

// The sidechain's own levels : its 5th to 95th percentile stretched over the whole
// range (followed over about a second), so a picture on a grey or dim ground (a
// dancer in a room, a soft generator) still gathers the line on its subject
// instead of spreading it evenly over the frame. A flat picture (under 0.1 of
// spread) is left as it is.
let lo = -1, hi = -1
function levels(lum: Uint8Array): Uint8Array {
  const h = new Uint32Array(256)
  for (let i = 0; i < lum.length; i++) h[lum[i]]++
  const n = lum.length
  let a = 0, b = 255, c = 0
  for (let v = 0; v < 256; v++) { c += h[v]; if (c >= n * 0.05) { a = v; break } }
  c = 0
  for (let v = 255; v >= 0; v--) { c += h[v]; if (c >= n * 0.05) { b = v; break } }
  if (lo < 0) { lo = a; hi = b } else { lo += (a - lo) * 0.15; hi += (b - hi) * 0.15 }
  const span = hi - lo
  if (span < 26) return lum
  const out = new Uint8Array(n)
  const k = 255 / span
  for (let i = 0; i < n; i++) out[i] = Math.max(0, Math.min(255, Math.round((lum[i] - lo) * k)))
  return out
}

function step(m: Extract<ToWorker, { t: 'go' }>): void {
  const t0 = performance.now()
  const s = m.s
  const n = Math.max(16, Math.min(20000, Math.round(s.n)))
  const aspect = Math.max(0.25, Math.min(4, s.aspect))
  // the density grid : about ten pixels a dot, so each dot's region is measured
  const P = Math.min(110000, Math.max(16000, n * 9))
  const aw = Math.max(16, Math.round(Math.sqrt(P * aspect)))
  const ah = Math.max(16, Math.round(P / aw))
  st.setGrid(aw, ah)
  const src = m.lum && m.gw > 0 && m.gh > 0 ? { lum: levels(m.lum), gw: m.gw, gh: m.gh } : null
  let sum = buildDensity(st.rho, aw, ah, aspect, s.tone, src, s.picture, m.picT)
  let fromPicture = !src
  // never black : a sidechain with (almost) nothing to draw gives way to the picture
  if (src && sum < aw * ah * 0.004) {
    sum = buildDensity(st.rho, aw, ah, aspect, s.tone, null, s.picture, m.picT)
    fromPicture = true
  }
  // the tone too thin to hold anything (a cut over the whole picture) : even dots
  if (sum <= 0) st.rho.fill(1)
  st.finishDensity()

  const stab = Math.max(0, Math.min(1, s.stability))
  const relax = Math.max(0, Math.min(1, s.relax))
  let rebuilt = false
  let changed = 0 // dots placed anew or moved to follow the tone this update
  if (!started) {
    started = true
    // the source's rough start keeps its ids (the line it already drew stays)
    if (m.seed && m.seed.u.length > 0) {
      const k = Math.min(n, m.seed.u.length)
      st.resize(0)
      st.resize(k)
      for (let i = 0; i < k; i++) { st.x[i] = m.seed.u[i] * aw; st.y[i] = m.seed.v[i] * ah }
      st.hash()
      tour.n = 0
      tour.build(m.seed.order[0] ?? 0)
      st.born.fill(0)
      st.moved.fill(0)
      st.resize(n)
      st.relax(0.6)
      st.hash()
      const out = new Uint8Array(n)
      for (let i = 0; i < n; i++) out[i] = st.born[i] | st.moved[i]
      tour.mend(out)
    } else {
      st.resize(n)
      for (let i = 0; i < 6; i++) st.relax(1)
      st.born.fill(0, 0, n)
      st.hash()
      tour.build(0)
    }
  } else {
    st.born.fill(0)
    st.moved.fill(0)
    st.resize(n)
    // Lloyd steps : RELAX of them (0 : the dots only follow the picture's density
    // when they are placed), each a part of the way (STABILITY)
    const steps = Math.round(relax * 3)
    const part = 1 - 0.75 * stab
    for (let i = 0; i < steps; i++) st.relax(part)
    if (steps === 0) st.hash()
    if (m.redraw) {
      // DRAW IT NOW : the dots settle a few more steps, the tour from scratch
      for (let i = 0; i < 3; i++) st.relax(1)
      st.born.fill(0, 0, n)
      let start = (rand() * n) | 0
      if (m.redraw.u >= 0) {
        const k = st.nearest(m.redraw.u * aw, m.redraw.v * ah)
        if (k >= 0) start = k
      }
      tour.n = 0
      tour.build(start)
      // the line starts at the start : the tour turned so it is first
      const i0 = tour.pos[start]
      if (i0 > 0) {
        const o = tour.order.slice(0, tour.n)
        for (let i = 0; i < tour.n; i++) tour.order[i] = o[(i + i0) % tour.n]
        for (let i = 0; i < tour.n; i++) tour.pos[tour.order[i]] = i
      }
      rebuilt = true
    } else {
      // a dot placed anew or one that followed the tone away : its place in the
      // tour is found again (else it would draw a spoke back to where it was)
      const out = new Uint8Array(n)
      for (let i = 0; i < n; i++) { out[i] = st.born[i] | st.moved[i]; changed += out[i] }
      if (changed > 0 || tour.n !== n) tour.mend(out)
      else tour.moved()
    }
  }
  // 2-opt : unlimited at STABILITY 0, a few moves an update at 1 (the line keeps its
  // way through the dots and changes only where it must). A new tour untangles in
  // full, as far as the time allows (the rest in the next updates).
  // (and as many as the dots that changed place call for : a new picture is
  // untangled at once, whatever the stability)
  const cap = rebuilt ? 1e9 : Math.max(6, Math.round(n * (0.5 * Math.pow(1 - stab, 2) + 0.004)), changed * 3)
  tour.improve(cap, rebuilt ? 60 : 25)

  const N = st.n
  const u = new Float32Array(N), v = new Float32Array(N), d = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    u[i] = st.x[i] / aw
    v[i] = st.y[i] / ah
    d[i] = st.densityAt(st.x[i], st.y[i])
  }
  // (a dot that followed the tone away is drawn growing out of its new neighbours
  // on the line, like a new one : gliding from where it was, it drew a spoke)
  const born = new Uint8Array(N)
  for (let i = 0; i < N; i++) born[i] = st.born[i] | st.moved[i]
  const order = tour.order.slice(0, tour.n)
  post(
    { t: 'tour', n: N, u, v, d, born, order, rebuilt, fromPicture, settled: tour.settled, ms: performance.now() - t0 },
    [u.buffer, v.buffer, d.buffer, born.buffer, order.buffer]
  )
}

self.onmessage = (e: MessageEvent<ToWorker>): void => {
  const m = e.data
  if (m.t === 'go') step(m)
}
