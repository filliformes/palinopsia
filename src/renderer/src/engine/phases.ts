// Integrated phases : motion that follows a rate knob without jumping.
//
// A generator that animates with `TIME * rate` jumps whenever rate changes :
// the layer clock never resets, so at TIME = 1800 s a 0.01 nudge moves the
// picture 18 units at once, and an LFO or a Morph on rate turns the motion into
// strobing noise. The cure is to integrate : phase += rate · dt, frame by frame,
// so a new rate changes how fast the picture moves from here on, never where
// it is.
//
// A shader asks for one by declaring a plain uniform named PH_<something> :
//
//   uniform float PH_rate;            // ∫ rate dt
//   uniform float PH_speed_x_count;   // ∫ speed · count dt
//
// The name after PH_ lists the inputs whose PRODUCT is integrated, joined by
// `_x_` (constant factors belong in the shader : ∫ 3·rate = 3·∫ rate). A
// shader whose motion law is not a plain product registers its own integrand
// below, keyed by the full uniform name. The declaration must be one line,
// `uniform float PH_name;`, single-spaced, for the runtime's uniform scanner.
//
// A phase is uploaded as a float32 : after a day at a high rate it steps
// visibly. A shader that only uses the phase periodically can opt into a wrap :
//   uniform float PH_rate; // wrap 6.2831853
// keeps the value in [0, period) (the period must be one the shader's use of
// the phase repeats on : 1 for fract(), 2π for sin(), 4096 for a tiling noise).
//
// dt is the renderer's OWN clock (the layer / background / FX clock the
// Compositor stamps as TIME), so layer Speed, global speed, freeze and reverse
// all carry through. Each phase starts at a random offset so two layers
// running the same generator never move in lockstep.

import { tempoBpm } from './tempoSignal'

type Get = (name: string) => number

/** What an integrand reads for the frame's aspect (width / height, from RENDERSIZE). */
const ASPECT = '@aspect'

/** Integrands that are not a plain product of inputs, by uniform name. */
const INTEGRANDS: Record<string, (v: Get) => number> = {
  // Sync Osc : the scroll slows to a stop over the first half of `sync`.
  PH_syncScroll: (v) => v('rate') * (1 - smooth(0, 0.5, v('sync'))),
  // Differential : layer k turns at rate·(1 + k·(ratio − 1)), so it needs
  // ∫rate and ∫rate·(ratio − 1).
  PH_diffSpread: (v) => v('rate') * (v('ratio') - 1),
  // Scan : the material drifts along driftAngle, so the drift is a vector ;
  // turning the angle bends the path instead of swinging the whole offset.
  PH_scanDX: (v) => v('drift') * Math.cos(v('driftAngle')),
  PH_scanDY: (v) => v('drift') * Math.sin(v('driftAngle')),
  // Colony : one auto-regrow every `cycle` seconds (0 = off).
  PH_colonyCycle: (v) => (v('cycle') > 0.5 ? 1 / v('cycle') : 0),
  // Organic : the fire rises and the water flows faster with both rate and flow.
  PH_orgRise: (v) => v('rate') * (1.4 + v('rate')) * (0.5 + v('flow')),
  PH_orgFlow: (v) => v('rate') * (0.4 + v('flow')),
  PH_orgPuff: (v) => (v('rate') * 7.5) / Math.sqrt(Math.max(v('scale'), 0.5)),
  // Particle Drift : the field travels along `flow` at speed·count cells/s, a
  // vector (like Scan) : turning flow bends the path, changing speed or count
  // changes the pace, and none of them flings the accumulated offset.
  PH_pdriftX: (v) => v('speed') * v('count') * Math.cos(v('flow')),
  PH_pdriftY: (v) => v('speed') * v('count') * Math.sin(v('flow')),
  // Shatter : the grab clock (one grab per whole step), at `rate` Hz or on a
  // beat division of the transport tempo (sync 1 bar · 1/2 · 1/4 · 1/8 = ¼, ½,
  // 1, 2 grabs a beat, 4/4), never past 8 grabs a second (flash safety).
  PH_shatterGrab: (v) => {
    const s = Math.round(v('sync'))
    const hz = s > 0 ? (tempoBpm() / 60) * (SHATTER_PER_BEAT[s] ?? 1) : v('rate')
    return Math.min(Math.max(hz, 0), 8)
  },
  // Crawl : the clock each change is stamped with, and the palette index (one
  // cycle per `band` seconds of history, plus the `cycle` rotation, so at cycle 0
  // a stamped pixel keeps its color).
  PH_crawlClock: () => 1,
  PH_crawlIdx: (v) => 1 / Math.max(v('band'), 0.05) + v('cycle'),
  // Noise : the drift is a vector along `angle` (turning it bends the path); under
  // the full dome it turns the field round the zenith instead, its rim moving at
  // half the flat drift; the evolve clock counts free time (`evolve`), or beats of
  // the tempo with `sync` (a new field a bar · 1/2 · 1/4 · 1/8), never more than 3
  // a second (flash safety).
  PH_noiseDX: (v) => v('drift') * Math.cos(v('angle')),
  PH_noiseDY: (v) => v('drift') * Math.sin(v('angle')),
  // Fluctuations : the pairs' clock runs at speed over lifetime (a slot of it is
  // the longest a pair lives), so a longer lifetime slows every pair together.
  PH_fluctLife: (v) => v('speed') / Math.max(v('lifetime'), 0.1),
  // (seamless : the same drift across, in frame WIDTHS, wrapped at 1 : the shader
  // multiplies it by its nx whole cells across, so the wrap lands on the lattice's
  // own period; a 4096-cell wrap jumped the field by 4096 mod nx cells)
  PH_noiseSX: (v) => (v('drift') * Math.cos(v('angle'))) / Math.max(1, Math.round(v('scale') * v(ASPECT))),
  PH_noiseTurn: (v) => v('drift') / Math.max(v('scale'), 0.5),
  PH_noiseEvolve: (v) => {
    const s = Math.round(v('sync'))
    if (s <= 0) return v('evolve')
    return Math.min(Math.max((tempoBpm() / 60) * (SHATTER_PER_BEAT[s] ?? 1), 0), 3)
  },
  // Time Glitch : the damage clock (one step per whole unit), at `rate` Hz or on a
  // beat division of the tempo (sync 1 bar · 1/2 · 1/4 · 1/8 · 1/16), capped at
  // 16 steps a second.
  PH_timeGlitch: (v) => {
    const s = Math.round(v('sync'))
    const hz = s > 0 ? (tempoBpm() / 60) * (TIME_GLITCH_PER_BEAT[s] ?? 1) : v('rate')
    return Math.min(Math.max(hz, 0), 16)
  },
  // Break : the automatic hits, every `every` seconds (0 = none) or on the tempo
  // (sync 4 bars · 2 bars · 1 bar · 1/2 · 1/4), at most three a second : each hit
  // re-cracks the whole frame, and three whole-frame changes a second is the
  // flash rule (1/4 at 180 bpm and up, or every under 1/3 s, used to reach four).
  PH_breakAuto: (v) => {
    const s = Math.round(v('sync'))
    const every = v('every')
    const hz = s > 0 ? tempoBpm() / 60 / (BREAK_BEATS[s] ?? 4) : every > 0.05 ? 1 / every : 0
    return Math.min(Math.max(hz, 0), 3)
  }
}

const SHATTER_PER_BEAT = [0, 0.25, 0.5, 1, 2]
const TIME_GLITCH_PER_BEAT = [0, 0.25, 0.5, 1, 2, 4]
const BREAK_BEATS = [0, 16, 8, 4, 2, 1]

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

interface PhaseState {
  uniforms: object
  names: string[]
  fns: Array<(v: Get) => number>
  wrap: number[] // 0 = never wrap
  val: number[]
  lastT: number
}

interface PhaseHost {
  uniforms?: Record<string, { value?: unknown }>
  fragmentShader?: string
  setValue: (name: string, value: number) => void
  __opsiaPh?: PhaseState | null
}

function integrandFor(name: string): ((v: Get) => number) | null {
  const custom = INTEGRANDS[name]
  if (custom) return custom
  const parts = name.slice(3).split('_x_').filter(Boolean)
  if (!parts.length) return null
  return (v) => {
    let p = 1
    for (const k of parts) p *= v(k)
    return p
  }
}

/** Advance every PH_ uniform of a renderer to its clock's time `t` (seconds).
 *  Called from the patched setDateUniforms, once per draw. */
export function tickPhases(r: PhaseHost, t: number): void {
  const u = r.uniforms
  if (!u) return
  let st = r.__opsiaPh
  if (st === undefined || (st && st.uniforms !== u)) {
    const names = Object.keys(u).filter((k) => k.startsWith('PH_'))
    if (!names.length) { r.__opsiaPh = null; return }
    const fns: Array<(v: Get) => number> = []
    const kept: string[] = []
    for (const n of names) {
      const f = integrandFor(n)
      if (f) { kept.push(n); fns.push(f) }
    }
    const src = r.fragmentShader ?? ''
    const wrap = kept.map((n) => {
      const m = src.match(new RegExp('uniform float ' + n + ';[ \\t]*//[ \\t]*wrap[ \\t]+([0-9.eE+-]+)'))
      const w = m ? Number(m[1]) : 0
      return Number.isFinite(w) && w > 0 ? w : 0
    })
    st = { uniforms: u, names: kept, fns, wrap, val: kept.map((_, i) => (wrap[i] ? Math.random() * wrap[i] : Math.random() * 64)), lastT: t }
    r.__opsiaPh = st
  }
  if (!st) return
  // A clock that jumps (a session load, a reset) must not fling the phase : a
  // gap is taken as at most a quarter second of motion at the current rate.
  const dt = Math.max(-0.25, Math.min(0.25, t - st.lastT))
  st.lastT = t
  const get: Get = (k) => {
    if (k === ASPECT) {
      const r = u.RENDERSIZE?.value as ArrayLike<number> | undefined
      return r && r[0] > 0 && r[1] > 0 ? r[0] / r[1] : 16 / 9
    }
    const x = u[k]?.value
    return typeof x === 'number' ? x : typeof x === 'boolean' ? (x ? 1 : 0) : 0
  }
  for (let i = 0; i < st.names.length; i++) {
    let v = st.val[i] + dt * st.fns[i](get)
    const w = st.wrap[i]
    if (w) v = ((v % w) + w) % w
    st.val[i] = v
    r.setValue(st.names[i], v)
  }
}
