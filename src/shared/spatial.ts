// Space : Palinopsia's sound placed on a speaker array, the way the picture is
// placed on a dome. Two ways out of the Sonify engine besides stereo :
//
//   speakers : Palinopsia pans every voice itself onto a speaker layout (VBAP,
//              with a span), up to the 32 channels one audio output can carry.
//   objects  : every voice leaves on its own channel(s), and its position goes
//              over OSC to an object renderer that owns the room : SpatGRIS (what
//              the SAT Satosphère runs for its 93.5 system) or anything that
//              speaks ADM-OSC. The renderer pans; Palinopsia says where.
//
// Directions follow SpatGRIS (its OSC and its speaker setups) : azimuth in
// degrees CLOCKWISE seen from above, 0 = front, 90 = the audience's right;
// elevation in degrees above the horizon (90 = the zenith). As a unit vector :
// x right, y front, z up. The domemaster's own convention (shared/dome.ts : the
// front at the bottom of the master, the audience's right on its right) gives
// the same azimuth, so a voice that follows the picture lands where its
// picture is.
//
// Written for Palinopsia from the published methods : VBAP (Pulkki 1997, vector
// base amplitude panning), its spread (MDAP, Pulkki 1999), the speaker hull as
// the convex hull of the speaker directions. The speaker-setup reader reads
// SpatGRIS's documented file format; no SpatGRIS code is used. This app is
// GPL-3.0-or-later too, but with a section 7 permission of its own (NDI,
// LICENSE-EXCEPTIONS.md) that SpatGRIS's code does not carry, so none of it
// can come in.

import type { DomeConfig } from './dome'

export type SpaceMode = 'stereo' | 'speakers' | 'objects'
export type SpaceProtocol = 'spatgris' | 'adm'

/** The most channels one Web Audio output carries (Chromium's limit). */
export const SPACE_MAX_CH = 32

/** The Sonify voices in the worklet's order (its voice index), then the FX tail. */
export const SPACE_VOICES = ['spectra', 'orbit', 'flow', 'events', 'raster', 'sstv', 'filter', 'chord', 'collage', 'signal', 'assemblage', 'synth'] as const
export type SpaceVoice = (typeof SPACE_VOICES)[number]
export const SPACE_FX = SPACE_VOICES.length // the FX tail's return : source 12 (after the Synth, 11)
export const SPACE_SOURCES = SPACE_VOICES.length + 1
/** Collage pieces as sources of their own : the Collage voice's films arrive on
 *  the worklet's input 1 as the stereo bus (channels 0-1) and up to this many
 *  mono piece groups (channels 2-31). Sources 13.. in the matrix. */
export const SPACE_PIECES = 30
export const SPACE_PIECE0 = SPACE_SOURCES
export const SPACE_SRC_ALL = SPACE_SOURCES + SPACE_PIECES

/** What a modulator, a Meta knob or OSC can move on a voice's place. `span`
 *  sets both spreads; az is an offset while the voice follows the picture. */
export type SpaceField = 'az' | 'el' | 'width' | 'span' | 'spin' | 'dist'
export const SPACE_FIELDS: SpaceField[] = ['az', 'el', 'width', 'span', 'spin', 'dist']
export const SPACE_FIELD_RANGE: Record<SpaceField, { min: number; max: number; def: number; label: string }> = {
  az: { min: -180, max: 180, def: 0, label: 'azimuth' },
  el: { min: -15, max: 90, def: 30, label: 'elevation' },
  width: { min: 0, max: 180, def: 60, label: 'width' },
  span: { min: 0, max: 1, def: 0.08, label: 'span' },
  spin: { min: -360, max: 360, def: 0, label: 'spin' },
  dist: { min: 0, max: 4, def: 1, label: 'distance' }
}
export type SpaceModParam = `space.${SpaceVoice}.${SpaceField}`
export const spaceModParam = (v: SpaceVoice, f: SpaceField): SpaceModParam => `space.${v}.${f}`
export function parseSpaceModParam(p: string): { voice: SpaceVoice; field: SpaceField } | null {
  const m = /^space\.([a-z]+)\.([a-z]+)$/.exec(p)
  if (!m) return null
  const voice = m[1] as SpaceVoice, field = m[2] as SpaceField
  return (SPACE_VOICES as readonly string[]).includes(voice) && SPACE_FIELDS.includes(field) ? { voice, field } : null
}
/** A place's value for a field (span reads the horizontal spread). */
export function placeField(p: VoicePlace, f: SpaceField): number {
  return f === 'span' ? p.hspan : p[f]
}
/** The patch that sets a field (span sets both spreads). */
export function placePatch(f: SpaceField, v: number): Partial<VoicePlace> {
  return f === 'span' ? { hspan: v, vspan: v } : f === 'az' ? { az: wrap180(v) } : { [f]: v }
}

export const SPACE_VOICE_LABEL: Record<SpaceVoice, string> = {
  spectra: 'Spectra', orbit: 'Orbit', flow: 'Flow', events: 'Events', raster: 'Raster',
  sstv: 'Transmission', filter: 'Filter', chord: 'Chord', collage: 'Collage', signal: 'Signal', assemblage: 'Assemblage',
  synth: 'Synth'
}

export interface Speaker {
  id: number // its output channel, 1-based (a SpatGRIS speaker number)
  az: number
  el: number
  gainDb: number
  sub: boolean // direct out only : a subwoofer (fed the low end, never panned to)
}
export interface SpeakerLayout {
  name: string
  speakers: Speaker[]
}

/** Where one voice sits. `follow` : where it plays in the picture, through the
 *  dome mapping (or the flat-picture arc when the dome is off). */
export interface VoicePlace {
  follow: boolean
  az: number // degrees (fixed), or an offset added to the followed azimuth
  el: number // degrees (fixed); ignored while following
  width: number // degrees between the voice's left and right channels (its own stereo)
  hspan: number // 0..1 : spread around (1 = all the way round)
  vspan: number // 0..1 : spread up and down (1 = ±90°)
  spin: number // degrees per second, around the zenith
  dist: number // 0..4 : 1 = on the speakers; inside, wider (everywhere at 0); outside, quieter and duller
  traj?: Trajectory // a path it travels (absent : none)
}

/** A trajectory, after Spatif's (its matrix.c, Vincent's own; the shape list is
 *  the one SpatGRIS's ControlGRIS offers : the idea only, no code). The shape
 *  moves the voice's direction and distance from its place : its size is the
 *  voice's distance, it starts at the voice's azimuth (a circle goes round at the
 *  distance the voice is, from where it is); a drawn path is absolute : drawn on
 *  the Room map, it is a path over the dome, the voice going exactly where it
 *  was drawn (Spatif's is drawn on a floor plan; Palinopsia's map shows
 *  directions, so its path does too). The elevation shape moves its height between two values. One
 *  cycle lasts `dur` seconds, or beats of the shared clock; there and back makes
 *  a cycle one way; `cycles` (0 = forever) ends it; each cycle the shape turns by
 *  `dev` degrees; `damp` shrinks it to the center over the cycles. */
// third-party: ControlGRIS (the list of shapes : an idea, no code)
export const TRAJ_SHAPES = ['off', 'circle', 'ellipse', 'spiral-in', 'spiral-out', 'square', 'triangle', 'drawn'] as const
export type TrajShape = (typeof TRAJ_SHAPES)[number]
export const TRAJ_ELS = ['none', 'up-down', 'down-up'] as const
export type TrajEl = (typeof TRAJ_ELS)[number]
export const TRAJ_MAXPTS = 64
export interface Trajectory {
  shape: TrajShape
  ccw: boolean // counter-clockwise (seen from above)
  el: TrajEl
  elLo: number // degrees
  elHi: number
  dur: number // one cycle : seconds, or beats when `beats`
  beats: boolean
  back: boolean // there and back (a cycle is one way)
  cycles: number // 0 = forever
  dev: number // degrees the shape turns each cycle
  damp: boolean // with cycles : shrinks to the center over them
  path: number[] // drawn : x, y pairs on the Room map (x right, y front; radius 0 = the zenith, 1 = the horizon), up to TRAJ_MAXPTS points, the scene's turn and mirror undone
}
export function defaultTrajectory(): Trajectory {
  return { shape: 'off', ccw: false, el: 'none', elLo: 0, elHi: 60, dur: 8, beats: false, back: false, cycles: 0, dev: 0, damp: false, path: [] }
}
export const trajActive = (t: Trajectory | undefined): t is Trajectory =>
  !!t && ((t.shape !== 'off' && (t.shape !== 'drawn' || t.path.length >= 4)) || t.el !== 'none')

/** Where a closed polygon (corners on the unit circle) is at u of its length. */
function polygonAt(c: Array<[number, number]>, u: number): [number, number] {
  const n = c.length
  const len: number[] = []
  let tot = 0
  for (let k = 0; k < n; k++) { const a = c[k], b = c[(k + 1) % n]; len.push(Math.hypot(b[0] - a[0], b[1] - a[1])); tot += len[k] }
  let d = Math.max(0, Math.min(1, u)) * tot
  for (let k = 0; k < n; k++) {
    if (d <= len[k] || k === n - 1) {
      const f = len[k] > 1e-9 ? Math.max(0, Math.min(1, d / len[k])) : 0
      const a = c[k], b = c[(k + 1) % n]
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
    }
    d -= len[k]
  }
  return c[0]
}

/** The shape's point at phase u (0..1) of a cycle, on the plan (x right, y
 *  front) : relative to the voice's place (y = 1 its direction and distance), or
 *  absolute for a drawn path (on the Room map : radius 0 the zenith, 1 the
 *  horizon). Null : no shape. */
export function trajPoint(t: Trajectory, u: number): { x: number; y: number; abs: boolean } | null {
  u = Math.max(0, Math.min(1, u))
  const sgn = t.ccw ? -1 : 1 // azimuth grows clockwise
  switch (t.shape) {
    case 'circle': { const a = sgn * 2 * Math.PI * u; return { x: Math.sin(a), y: Math.cos(a), abs: false } }
    case 'ellipse': { const a = sgn * 2 * Math.PI * u; return { x: 0.5 * Math.sin(a), y: Math.cos(a), abs: false } } // long along its direction
    case 'spiral-in':
    case 'spiral-out': {
      const r = t.shape === 'spiral-in' ? 1 - u : u, a = sgn * 2 * Math.PI * 3 * u // three turns
      return { x: r * Math.sin(a), y: r * Math.cos(a), abs: false }
    }
    case 'square': {
      // corners at 45 degrees each side of its direction, starting halfway along
      // the side facing it (the side from the last corner to the first : Spatif
      // walks from u + 1/8, which starts a quarter turn on, at its side)
      const c: Array<[number, number]> = []
      for (let k = 0; k < 4; k++) { const a = sgn * (Math.PI / 4 + (k * Math.PI) / 2); c.push([Math.sin(a), Math.cos(a)]) }
      const v = u - 0.125 + 1
      const [x, y] = polygonAt(c, v - Math.floor(v))
      return { x, y, abs: false }
    }
    case 'triangle': {
      const c: Array<[number, number]> = []
      for (let k = 0; k < 3; k++) { const a = (sgn * k * 2 * Math.PI) / 3; c.push([Math.sin(a), Math.cos(a)]) }
      const [x, y] = polygonAt(c, u)
      return { x, y, abs: false }
    }
    case 'drawn': {
      const p = t.path, n = Math.floor(p.length / 2)
      if (n < 2) return null
      // an open path, walked from its first point to its last
      let tot = 0
      for (let k = 0; k + 1 < n; k++) tot += Math.hypot(p[k * 2 + 2] - p[k * 2], p[k * 2 + 3] - p[k * 2 + 1])
      let d = u * tot
      for (let k = 0; k + 1 < n; k++) {
        const l = Math.hypot(p[k * 2 + 2] - p[k * 2], p[k * 2 + 3] - p[k * 2 + 1])
        if (d <= l) { const f = l > 1e-9 ? d / l : 0; return { x: p[k * 2] + (p[k * 2 + 2] - p[k * 2]) * f, y: p[k * 2 + 1] + (p[k * 2 + 3] - p[k * 2 + 1]) * f, abs: true } }
        d -= l
      }
      return { x: p[n * 2 - 2], y: p[n * 2 - 1], abs: true }
    }
    default:
      return null
  }
}
/** The elevation shape at phase u : a triangle between elLo and elHi (null : none). */
export function trajEl(t: Trajectory, u: number): number | null {
  if (t.el === 'none') return null
  let tri = u < 0.5 ? 2 * u : 2 - 2 * u
  if (t.el === 'down-up') tri = 1 - tri
  return t.elLo + (t.elHi - t.elLo) * tri
}
/** Where a trajectory is after `elapsed` cycles (a count that only grows) : the
 *  phase in the cycle (there and back : every other cycle walked backwards), the
 *  turn so far, its dampening, and whether it is over. */
export function trajState(t: Trajectory, elapsed: number): { u: number; rot: number; damp: number; done: boolean } {
  let e = Math.max(0, elapsed)
  const done = t.cycles > 0 && e >= t.cycles
  if (done) e = t.cycles
  let cyc = Math.floor(e), u = e - cyc
  if (done) { cyc = t.cycles - 1; u = 1 } // held at the end of its last cycle
  const ph = t.back && cyc % 2 === 1 ? 1 - u : u
  const rot = wrap180((done ? t.cycles : cyc) * t.dev)
  const damp = t.damp && t.cycles > 0 ? Math.max(0, Math.min(1, 1 - e / t.cycles)) : 1
  return { u: ph, rot, damp, done }
}

export function sanitizeTrajectory(raw: unknown): Trajectory | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Partial<Trajectory>
  const d = defaultTrajectory()
  const path: number[] = []
  if (Array.isArray(r.path))
    for (let i = 0; i + 1 < r.path.length && path.length < TRAJ_MAXPTS * 2; i += 2) {
      const x = Number(r.path[i]), y = Number(r.path[i + 1])
      if (Number.isFinite(x) && Number.isFinite(y)) path.push(Math.max(-1.2, Math.min(1.2, x)), Math.max(-1.2, Math.min(1.2, y)))
    }
  return {
    shape: (TRAJ_SHAPES as readonly string[]).includes(r.shape as string) ? (r.shape as TrajShape) : d.shape,
    ccw: typeof r.ccw === 'boolean' ? r.ccw : d.ccw,
    el: (TRAJ_ELS as readonly string[]).includes(r.el as string) ? (r.el as TrajEl) : d.el,
    elLo: num(r.elLo, d.elLo, -15, 90),
    elHi: num(r.elHi, d.elHi, -15, 90),
    dur: num(r.dur, d.dur, 0.1, 600),
    beats: typeof r.beats === 'boolean' ? r.beats : d.beats,
    back: typeof r.back === 'boolean' ? r.back : d.back,
    cycles: Math.round(num(r.cycles, d.cycles, 0, 999)),
    dev: num(r.dev, d.dev, -180, 180),
    damp: typeof r.damp === 'boolean' ? r.damp : d.damp,
    path
  }
}

/** Distance (1 = the speakers' sphere), as Spatif renders it (its pan.c and
 *  render.c, Vincent's own) : outside, 6 dB quieter per doubling (1 / dist) and
 *  a low-pass for the air (Palinopsia's own curve : 20 kHz at the speakers,
 *  12.6 kHz at 2, 5 kHz at 4); inside, a wider spread, everywhere at the center. */
export function distanceGain(d: number): number {
  return d > 1 ? 1 / d : 1
}
/** The air's low-pass for a distance, Hz (0 : none, at or inside the speakers). */
export function distanceAirHz(d: number): number {
  if (!(d > 1)) return 0
  const fc = 20000 * Math.exp(-0.46 * (d - 1))
  return fc >= 18000 ? 0 : Math.max(3000, fc)
}
/** The least spread a distance gives (inside the speakers : 1 - dist). */
export function distanceSpread(d: number): number {
  return d < 1 ? 1 - Math.max(0, d) : 0
}

export interface SpaceConfig {
  mode: SpaceMode
  layoutKey: string // a built-in key, or 'file' for an imported setup
  layout: SpeakerLayout | null // the imported one (built-ins are made on the fly)
  firstChannel: number // 1-based : where Palinopsia's channels start on the output
  protocol: SpaceProtocol
  host: string // the renderer's IPv4 address
  port: number
  firstSource: number // SpatGRIS source / ADM object number of the first channel
  pairs: boolean // objects : each voice as a left/right pair of sources (else one mono source)
  rotate: number // degrees : turns the whole sound scene (line the sound's front up with the picture's)
  mirror: boolean // swaps left and right (a renderer or a room numbered the other way)
  flatWidth: number // dome off : the arc the flat picture spans in front, degrees
  flatLow: number // dome off : the elevation of the picture's bottom edge
  flatHigh: number // dome off : the elevation of its top edge
  subLevel: number // 0..1 : the low end sent to the subwoofers
  subXover: number // Hz
  glide: number // seconds : how softly a followed voice moves
  preview: boolean // headphones : the speakers (or objects) rendered binaurally to stereo
  pieces: number // 0 = off; else the Collage pieces as up to this many sources of their own
  voices: Record<SpaceVoice, VoicePlace>
}

const place = (p: Partial<VoicePlace>): VoicePlace => ({ follow: true, az: 0, el: 30, width: 60, hspan: 0.08, vspan: 0.08, spin: 0, dist: 1, ...p })

export function defaultVoicePlaces(): Record<SpaceVoice, VoicePlace> {
  return {
    spectra: place({}),
    orbit: place({ hspan: 0.15, vspan: 0.15 }),
    flow: place({ width: 90 }),
    events: place({ width: 90 }),
    raster: place({}),
    sstv: place({ width: 120 }),
    filter: place({}),
    chord: place({ follow: false, el: 90, width: 120, hspan: 0.3, vspan: 0.3 }), // from above
    collage: place({ width: 120, hspan: 0.25, vspan: 0.2 }),
    signal: place({ width: 90 }),
    assemblage: place({ width: 120, hspan: 0.2, vspan: 0.15 }),
    // where its playing things are, weighted by how loud each one strikes
    synth: place({ width: 90 })
  }
}

export function defaultSpaceConfig(): SpaceConfig {
  return {
    mode: 'stereo',
    layoutKey: 'dome13',
    layout: null,
    firstChannel: 1,
    protocol: 'spatgris',
    host: '127.0.0.1',
    port: 18032,
    firstSource: 1,
    pairs: true,
    rotate: 0,
    mirror: false,
    flatWidth: 120,
    flatLow: 0,
    flatHigh: 45,
    subLevel: 0.5,
    subXover: 90,
    glide: 0.25,
    preview: false,
    pieces: 0,
    voices: defaultVoicePlaces()
  }
}

const num = (v: unknown, d: number, lo: number, hi: number): number => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d
}

export function sanitizeVoicePlaces(raw: unknown): Record<SpaceVoice, VoicePlace> {
  const d = defaultVoicePlaces()
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, Partial<VoicePlace>>
  const out = {} as Record<SpaceVoice, VoicePlace>
  for (const k of SPACE_VOICES) {
    const v = r[k] ?? {}
    const dv = d[k]
    out[k] = {
      follow: typeof v.follow === 'boolean' ? v.follow : dv.follow,
      az: num(v.az, dv.az, -180, 180),
      el: num(v.el, dv.el, -90, 90),
      width: num(v.width, dv.width, 0, 180),
      hspan: num(v.hspan, dv.hspan, 0, 1),
      vspan: num(v.vspan, dv.vspan, 0, 1),
      spin: num(v.spin, dv.spin, -360, 360),
      dist: num(v.dist, dv.dist, 0, 4)
    }
    const tj = sanitizeTrajectory(v.traj)
    if (tj) out[k].traj = tj
  }
  return out
}

function sanitizeLayout(raw: unknown): SpeakerLayout | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<SpeakerLayout>
  if (!Array.isArray(r.speakers)) return null
  const speakers: Speaker[] = []
  for (const s of r.speakers.slice(0, 256)) {
    if (!s || typeof s !== 'object') continue
    const id = Math.round(Number(s.id))
    if (!(id >= 1 && id <= 256)) continue
    speakers.push({ id, az: num(s.az, 0, -180, 180), el: num(s.el, 0, -90, 90), gainDb: num(s.gainDb, 0, -60, 12), sub: !!s.sub })
  }
  return speakers.length ? { name: typeof r.name === 'string' ? r.name.slice(0, 120) : 'imported', speakers } : null
}

/** A renderer's address the OSC sender takes : an IPv4 address (each part up
 *  to 255) or localhost. */
export function validSpaceHost(h: unknown): h is string {
  if (typeof h !== 'string') return false
  const t = h.trim()
  return t === 'localhost' || (/^(\d{1,3}\.){3}\d{1,3}$/.test(t) && t.split('.').every((p) => Number(p) <= 255))
}

export function sanitizeSpaceConfig(raw: unknown): SpaceConfig {
  const d = defaultSpaceConfig()
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<SpaceConfig>
  const layout = sanitizeLayout(r.layout)
  const key = typeof r.layoutKey === 'string' && (r.layoutKey === 'file' ? !!layout : r.layoutKey in BUILTIN_LAYOUTS) ? r.layoutKey : d.layoutKey
  return {
    mode: r.mode === 'speakers' || r.mode === 'objects' ? r.mode : 'stereo',
    layoutKey: key,
    layout,
    firstChannel: Math.round(num(r.firstChannel, d.firstChannel, 1, SPACE_MAX_CH)),
    protocol: r.protocol === 'adm' ? 'adm' : 'spatgris',
    host: validSpaceHost(r.host) ? r.host.trim() : d.host,
    port: Math.round(num(r.port, d.port, 1, 65535)),
    firstSource: Math.round(num(r.firstSource, d.firstSource, 1, 128)),
    pairs: typeof r.pairs === 'boolean' ? r.pairs : d.pairs,
    rotate: num(r.rotate, d.rotate, -180, 180),
    mirror: !!r.mirror,
    flatWidth: num(r.flatWidth, d.flatWidth, 10, 360),
    flatLow: num(r.flatLow, d.flatLow, -30, 90),
    flatHigh: num(r.flatHigh, d.flatHigh, -30, 90),
    subLevel: num(r.subLevel, d.subLevel, 0, 1),
    subXover: num(r.subXover, d.subXover, 40, 200),
    glide: num(r.glide, d.glide, 0, 2),
    preview: !!r.preview,
    pieces: Math.round(num(r.pieces, d.pieces, 0, SPACE_PIECES)),
    voices: sanitizeVoicePlaces(r.voices)
  }
}

// ── layouts ──────────────────────────────────────────────────────────────────

/** Rings of speakers, numbered from the lowest ring up, each ring clockwise
 *  from the speaker just left of the front (a front pair straddles 0°). */
function rings(name: string, spec: Array<[count: number, el: number]>): SpeakerLayout {
  const speakers: Speaker[] = []
  let id = 1
  for (const [count, el] of spec) {
    const step = 360 / count
    for (let i = 0; i < count; i++) {
      const az = count === 1 ? 0 : wrap180(-step / 2 + i * step)
      speakers.push({ id: id++, az, el, gainDb: 0, sub: false })
    }
  }
  return { name, speakers }
}

export const BUILTIN_LAYOUTS: Record<string, { label: string; make: () => SpeakerLayout }> = {
  quad: { label: 'Quad (4)', make: () => rings('Quad', [[4, 0]]) },
  ring8: { label: 'Ring of 8', make: () => rings('Ring of 8', [[8, 0]]) },
  ring16: { label: 'Ring of 16', make: () => rings('Ring of 16', [[16, 0]]) },
  dome13: { label: 'Dome 8 + 4 + 1 (13)', make: () => rings('Dome 8 + 4 + 1', [[8, 0], [4, 45], [1, 90]]) },
  dome25: { label: 'Dome 12 + 8 + 4 + 1 (25)', make: () => rings('Dome 12 + 8 + 4 + 1', [[12, 0], [8, 30], [4, 60], [1, 90]]) },
  dome29: { label: 'Dome 16 + 8 + 4 + 1 (29)', make: () => rings('Dome 16 + 8 + 4 + 1', [[16, 0], [8, 30], [4, 60], [1, 90]]) }
}

/** The layout a config plays on. */
export function activeLayout(c: SpaceConfig): SpeakerLayout {
  if (c.layoutKey === 'file' && c.layout) return c.layout
  return (BUILTIN_LAYOUTS[c.layoutKey] ?? BUILTIN_LAYOUTS.dome13).make()
}

/** How many output channels a layout needs : its highest speaker number. */
export function layoutChannels(l: SpeakerLayout): number {
  let m = 0
  for (const s of l.speakers) if (s.id > m) m = s.id
  return m
}

/** A SpatGRIS speaker setup (the `SPEAKER_SETUP` XML its speaker-setup window
 *  saves and the venues publish), version 3 or 4. Version 3 : `<SPEAKER_n STATE
 *  GAIN DIRECT_OUT_ONLY>` with a `<POSITION X Y Z/>` inside. Version 4 : nested
 *  `<SPEAKER_GROUP CARTESIAN_POSITION="(x, y, z)">` holding `<SPEAKER
 *  SPEAKER_PATCH_ID IO_STATE GAIN DIRECT_OUT_ONLY CARTESIAN_POSITION>`, each
 *  position relative to the groups it is in. Both : x right, y front, z up;
 *  speaker n plays on output channel n. Muted speakers are left out. Returns
 *  null with a reason. (Version 4 read as Spatif reads it, from the published
 *  templates : a version 4 file used to say "no speakers in it".) */
export function parseSpatGrisSetup(xml: string, name = 'imported'): { layout: SpeakerLayout | null; error?: string } {
  if (!/<SPEAKER_SETUP\b/.test(xml)) return { layout: null, error: 'not a SpatGRIS speaker setup (no SPEAKER_SETUP element)' }
  xml = xml.replace(/<!--[\s\S]*?-->/g, '') // (a speaker commented out is not one)
  const speakers: Speaker[] = []
  const a = (s: string, k: string): string | null => {
    const mm = new RegExp(`\\b${k}\\s*=\\s*"([^"]*)"`).exec(s) ?? new RegExp(`\\b${k}\\s*=\\s*'([^']*)'`).exec(s)
    return mm ? mm[1] : null
  }
  const push = (id: number, x: number, y: number, z: number, state: string, gain: string | null, direct: string | null): void => {
    if (!(id >= 1 && id <= 256) || ![x, y, z].every(Number.isFinite)) return
    if (state.toLowerCase().includes('mute') || speakers.some((s) => s.id === id)) return
    const { az, el } = vecToAzEl(x, y, z)
    speakers.push({ id, az, el, gainDb: Number.isFinite(Number(gain)) && gain !== null ? Number(gain) : 0, sub: direct === '1' })
  }
  const xyz = (s: string | null): [number, number, number] | null => {
    const n = (s ?? '').replace(/[()]/g, ' ').split(/[\s,]+/).filter(Boolean).map(Number)
    return n.length === 3 && n.every(Number.isFinite) ? [n[0], n[1], n[2]] : null
  }
  // version 4 : walk the group and speaker tags in order (a value in quotes may hold a '>')
  const tag = /<(\/?)(SPEAKER_GROUP|SPEAKER)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g
  const stack: Array<[number, number, number]> = [[0, 0, 0]]
  let t: RegExpExecArray | null
  while ((t = tag.exec(xml))) {
    const [, close, kind, attrs] = t
    const top = stack[stack.length - 1]
    if (kind === 'SPEAKER_GROUP') {
      if (close) { if (stack.length > 1) stack.pop(); continue }
      if (attrs.trimEnd().endsWith('/')) continue // an empty group
      const o = xyz(a(attrs, 'CARTESIAN_POSITION')) ?? [0, 0, 0]
      stack.push([top[0] + o[0], top[1] + o[1], top[2] + o[2]])
    } else if (!close) {
      const p = xyz(a(attrs, 'CARTESIAN_POSITION'))
      const id = Number(a(attrs, 'SPEAKER_PATCH_ID'))
      if (p) push(id, top[0] + p[0], top[1] + p[1], top[2] + p[2], a(attrs, 'IO_STATE') ?? 'normal', a(attrs, 'GAIN'), a(attrs, 'DIRECT_OUT_ONLY'))
    }
  }
  // version 3
  const re = /<SPEAKER_(\d+)\b([^>]*)>([\s\S]*?)<\/SPEAKER_\1\s*>/g
  let m: RegExpExecArray | null
  while ((m = re.exec(xml))) {
    const id = Number(m[1])
    const attrs = m[2]
    const pos = /<POSITION\b([^>]*)\/?>/.exec(m[3])
    if (!pos || !(id >= 1 && id <= 256)) continue
    const x = Number(a(pos[1], 'X')), y = Number(a(pos[1], 'Y')), z = Number(a(pos[1], 'Z'))
    push(id, x, y, z, a(attrs, 'STATE') ?? 'normal', a(attrs, 'GAIN'), a(attrs, 'DIRECT_OUT_ONLY'))
  }
  if (!speakers.length) return { layout: null, error: 'no speakers in it' }
  speakers.sort((p, q) => p.id - q.id)
  return { layout: { name, speakers } }
}

// ── directions ───────────────────────────────────────────────────────────────

const D2R = Math.PI / 180
export const wrap180 = (a: number): number => ((((a + 180) % 360) + 360) % 360) - 180

export function azElToVec(az: number, el: number): [number, number, number] {
  const a = az * D2R, e = el * D2R
  return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)]
}
export function vecToAzEl(x: number, y: number, z: number): { az: number; el: number } {
  const r = Math.hypot(x, y, z) || 1
  const el = Math.asin(Math.max(-1, Math.min(1, z / r))) / D2R
  const az = Math.hypot(x, y) < 1e-9 ? 0 : Math.atan2(x, y) / D2R
  return { az: wrap180(az), el }
}

/** Where a point of the flat picture (x, y in 0..1, y DOWN from the top, the
 *  Sonify convention) lands in the room : through the dome mapping when the
 *  dome is on (the inverse of engine/dome.ts, mode by mode), else on the arc
 *  the flat picture spans in front. `spinDeg` : the dome stage's spin phase. */
export function pictureToDirection(
  x: number,
  yDown: number,
  dome: DomeConfig | null,
  aspect: number,
  spinDeg: number,
  flat: { width: number; low: number; high: number }
): { az: number; el: number } {
  const px = Math.max(0, Math.min(1, x))
  const py = 1 - Math.max(0, Math.min(1, yDown)) // GL : 0 at the bottom
  if (!dome || !dome.enabled) {
    return { az: (px - 0.5) * flat.width, el: flat.low + py * (flat.high - flat.low) }
  }
  const rot = dome.rotate + spinDeg
  if (dome.mode === 'wrap') {
    // the copy that sits on the front at rotation 0 (it turns with the spin)
    const top = Math.max(dome.top, dome.bottom + 1)
    return { az: wrap180((px - 0.5) * (360 / Math.max(1, dome.turns)) + rot), el: dome.bottom + py * (top - dome.bottom) }
  }
  if (dome.mode === 'screen') {
    const a = (dome.azimuth + rot) * D2R, e = dome.elevation * D2R
    // dome.ts's basis : x right, y up, z = −front
    const C: V3 = [Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)]
    const upRef: V3 = Math.abs(C[1]) > 0.995 ? [Math.sin(a), 0, -Math.cos(a)] : [0, 1, 0]
    let R = norm(cross(C, upRef))
    let U = norm(cross(R, C))
    const ro = dome.roll * D2R
    if (ro !== 0) {
      const c = Math.cos(ro), s = Math.sin(ro)
      const R2: V3 = [R[0] * c + U[0] * s, R[1] * c + U[1] * s, R[2] * c + U[2] * s]
      U = [U[0] * c - R[0] * s, U[1] * c - R[1] * s, U[2] * c - R[2] * s]
      R = R2
    }
    const hw = Math.tan((Math.min(170, dome.width) * D2R) / 2)
    const hh = hw / Math.max(0.1, aspect)
    const sx = px * 2 - 1, sy = py * 2 - 1
    const D = norm([C[0] + sx * hw * R[0] + sy * hh * U[0], C[1] + sx * hw * R[1] + sy * hh * U[1], C[2] + sx * hw * R[2] + sy * hh * U[2]])
    return { az: wrap180(Math.atan2(D[0], -D[2]) / D2R), el: Math.asin(Math.max(-1, Math.min(1, D[1]))) / D2R }
  }
  // full dome (fisheye) : the frame → the master circle, as dome.ts reads it back
  let qx: number, qy: number
  if (dome.fit === 'fill') {
    const dx = px * 2 - 1, dy = py * 2 - 1 // square → disc (Fong's elliptical grid)
    qx = dx * Math.sqrt(Math.max(0, 1 - (dy * dy) / 2))
    qy = dy * Math.sqrt(Math.max(0, 1 - (dx * dx) / 2))
  } else if (dome.fit === 'cover') {
    qx = (px - 0.5) * 2 * aspect
    qy = (py - 0.5) * 2
  } else {
    const k = Math.sqrt(1 + aspect * aspect)
    qx = ((px - 0.5) * 2 * aspect) / k
    qy = ((py - 0.5) * 2) / k
  }
  let tx: number, ty: number
  if (dome.fit === 'fill') {
    // dome.ts (fill) : z = rot(q) / scale, then the disc automorphism
    // w = (z − a) / (1 − conj(a)·z), the frame point at discToSquare(w). Back :
    // z = (w + a) / (1 + conj(a)·w), q = rot⁻¹(z · scale). `a` : the offset
    // square onto the 0.9 disc, exactly as the shader maps it.
    const ox = Math.max(-1, Math.min(1, dome.offsetX)), oy = Math.max(-1, Math.min(1, dome.offsetY))
    const ax = 0.9 * ox * Math.sqrt(1 - 0.5 * oy * oy), ay = 0.9 * oy * Math.sqrt(1 - 0.5 * ox * ox)
    const nx = qx + ax, ny = qy + ay
    const dx = 1 + ax * qx + ay * qy, dy = ax * qy - ay * qx // |d| ≥ 1 − 0.9 : never 0
    const dd = dx * dx + dy * dy
    tx = ((nx * dx + ny * dy) / dd) * dome.scale
    ty = ((ny * dx - nx * dy) / dd) * dome.scale
  } else {
    // dome.ts : qq = rot(q) / scale − offset  →  q = rot⁻¹((qq + offset) · scale)
    tx = (qx + dome.offsetX) * dome.scale
    ty = (qy + dome.offsetY) * dome.scale
  }
  const c = Math.cos(rot * D2R), s = Math.sin(rot * D2R)
  const mx = c * tx + s * ty, my = -s * tx + c * ty
  const r = Math.min(1, Math.hypot(mx, my)) // past the rim : on the rim
  const theta = (r * dome.aperture) / 2 // degrees from the zenith (equidistant)
  const az = r < 1e-6 ? 0 : Math.atan2(mx, -my) / D2R // 0 = front (the master's bottom)
  return { az: wrap180(az), el: 90 - theta }
}

type V3 = [number, number, number]
function cross(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
function norm(a: V3): V3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

// ── VBAP ─────────────────────────────────────────────────────────────────────

/** A speaker layout ready to pan onto : its panned (non-sub) speakers as unit
 *  vectors and the triangles (or pairs, for a flat ring) between them, each with
 *  its inverted base. */
export interface Vbap {
  speakers: Speaker[] // the panned speakers (subs left out), in `gains` order
  dim: 2 | 3
  sets: Int16Array // 3 (or 2) speaker indices per set; an index ≥ speakers.length is the virtual nadir
  inv: Float64Array // 9 (or 4) per set : the inverted base
}

const EPS = 1e-6

export function buildVbap(layout: SpeakerLayout): Vbap {
  const sp = layout.speakers.filter((s) => !s.sub)
  const v = sp.map((s) => azElToVec(s.az, s.el))
  const flat = v.every((p) => Math.abs(p[2]) < 0.05)
  if (sp.length < 2) return { speakers: sp, dim: 2, sets: new Int16Array(0), inv: new Float64Array(0) }
  if (flat || sp.length < 3) {
    // a ring : neighbours by azimuth, 2D bases on the horizontal plane
    const order = sp.map((s, i) => ({ i, az: s.az })).sort((p, q) => p.az - q.az)
    const sets: number[] = []
    const inv: number[] = []
    for (let k = 0; k < order.length; k++) {
      const i = order[k].i, j = order[(k + 1) % order.length].i
      if (i === j) continue
      const a = [Math.sin(sp[i].az * D2R), Math.cos(sp[i].az * D2R)]
      const b = [Math.sin(sp[j].az * D2R), Math.cos(sp[j].az * D2R)]
      const det = a[0] * b[1] - a[1] * b[0]
      if (Math.abs(det) < 1e-9) continue // opposite or coincident : no base
      sets.push(i, j)
      // rows a, b ; g = p · M⁻¹
      inv.push(b[1] / det, -a[1] / det, -b[0] / det, a[0] / det)
    }
    return { speakers: sp, dim: 2, sets: Int16Array.from(sets), inv: Float64Array.from(inv) }
  }
  // 3D : the convex hull of the directions, closed underneath by a virtual
  // speaker at the nadir when nothing is below the horizon (a dome), so a
  // voice under the horizon lands on the lowest ring instead of nowhere.
  const pts: V3[] = v.map((p) => [p[0], p[1], p[2]] as V3)
  if (!pts.some((p) => p[2] < -0.1)) pts.push([0, 0, -1])
  const tris = convexHull(pts)
  const sets: number[] = []
  const inv: number[] = []
  for (const [i, j, k] of tris) {
    const m = invert3(pts[i], pts[j], pts[k])
    if (!m) continue
    sets.push(i, j, k)
    inv.push(...m)
  }
  return { speakers: sp, dim: 3, sets: Int16Array.from(sets), inv: Float64Array.from(inv) }
}

/** Rows a, b, c → the inverse of [a; b; c] (so g = p · inv), or null. */
function invert3(a: V3, b: V3, c: V3): number[] | null {
  const det = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])
  if (Math.abs(det) < 1e-9) return null
  const id = 1 / det
  return [
    (b[1] * c[2] - b[2] * c[1]) * id, (a[2] * c[1] - a[1] * c[2]) * id, (a[1] * b[2] - a[2] * b[1]) * id,
    (b[2] * c[0] - b[0] * c[2]) * id, (a[0] * c[2] - a[2] * c[0]) * id, (a[2] * b[0] - a[0] * b[2]) * id,
    (b[0] * c[1] - b[1] * c[0]) * id, (a[1] * c[0] - a[0] * c[1]) * id, (a[0] * b[1] - a[1] * b[0]) * id
  ]
}

/** Triangles of the convex hull of points on (or near) the unit sphere. Brute
 *  force over triplets (a setup is at most a couple of hundred speakers, done
 *  once); a face with more than three points on it (a square of four speakers)
 *  is fanned once instead of counted four times. */
function convexHull(p: V3[]): Array<[number, number, number]> {
  const n = p.length
  const seen = new Set<string>()
  const out: Array<[number, number, number]> = []
  const tol = 1e-7
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        const nrm = cross(sub(p[j], p[i]), sub(p[k], p[i]))
        const ln = Math.hypot(nrm[0], nrm[1], nrm[2])
        if (ln < 1e-9) continue
        const nn: V3 = [nrm[0] / ln, nrm[1] / ln, nrm[2] / ln]
        const d = dot(nn, p[i])
        let pos = false, neg = false
        const on: number[] = []
        for (let q = 0; q < n; q++) {
          const sd = dot(nn, p[q]) - d
          if (sd > tol) pos = true
          else if (sd < -tol) neg = true
          else on.push(q)
          if (pos && neg) break
        }
        if (pos && neg) continue
        const key = on.join(',')
        if (seen.has(key)) continue
        seen.add(key)
        if (on.length === 3) { out.push([on[0], on[1], on[2]]); continue }
        // fan a polygon : order its points by angle around their centre
        const cx = on.reduce((s, q) => s + p[q][0], 0) / on.length
        const cy = on.reduce((s, q) => s + p[q][1], 0) / on.length
        const cz = on.reduce((s, q) => s + p[q][2], 0) / on.length
        const u = norm(sub(p[on[0]], [cx, cy, cz]))
        const w = cross(nn, u)
        const ord = on
          .map((q) => { const r = sub(p[q], [cx, cy, cz]); return { q, a: Math.atan2(dot(r, w), dot(r, u)) } })
          .sort((x, y) => x.a - y.a)
          .map((o) => o.q)
        for (let t = 1; t + 1 < ord.length; t++) out.push([ord[0], ord[t], ord[t + 1]])
      }
  return out
}
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** Amplitude gains for one direction, added into `out` (one per panned speaker),
 *  scaled by `w`. Unnormalised sum : the caller normalises the power once. */
function addPoint(v: Vbap, az: number, el: number, w: number, out: Float64Array): void {
  const n = v.speakers.length
  if (n === 0) return
  if (n === 1) { out[0] += w; return }
  const p = azElToVec(az, el)
  let best = -1, bestMin = -Infinity
  const g = [0, 0, 0]
  const stride = v.dim
  const sets = v.sets.length / stride
  for (let t = 0; t < sets; t++) {
    const o = t * stride * stride
    let g0: number, g1: number, g2 = 0
    if (v.dim === 2) {
      const len = Math.hypot(p[0], p[1]) || 1
      const x = p[0] / len, y = p[1] / len
      g0 = x * v.inv[o] + y * v.inv[o + 2]
      g1 = x * v.inv[o + 1] + y * v.inv[o + 3]
    } else {
      g0 = p[0] * v.inv[o] + p[1] * v.inv[o + 3] + p[2] * v.inv[o + 6]
      g1 = p[0] * v.inv[o + 1] + p[1] * v.inv[o + 4] + p[2] * v.inv[o + 7]
      g2 = p[0] * v.inv[o + 2] + p[1] * v.inv[o + 5] + p[2] * v.inv[o + 8]
    }
    const mn = v.dim === 2 ? Math.min(g0, g1) : Math.min(g0, g1, g2)
    if (mn > bestMin) { bestMin = mn; best = t; g[0] = g0; g[1] = g1; g[2] = g2 }
    if (mn >= -EPS) break
  }
  // no base at all (two opposite speakers) : the nearest one
  if (best < 0) { out[nearestSpeaker(v, p)] += w; return }
  const idx = best * stride
  let pw = 0
  const real = [false, false, false]
  for (let k = 0; k < stride; k++) {
    const s = v.sets[idx + k]
    const gk = Math.max(0, g[k])
    if (s < n) { real[k] = true; pw += gk * gk }
  }
  // the virtual nadir's share is dropped and the rest brought back to unit power
  if (pw > 1e-12) {
    const norm = 1 / Math.sqrt(pw)
    for (let k = 0; k < stride; k++) if (real[k]) out[v.sets[idx + k]] += Math.max(0, g[k]) * norm * w
    return
  }
  // Outside every speaker pair or triangle (an imported setup with a gap of 180°
  // or more, every speaker on one side) : the nearest speaker, never silence.
  out[nearestSpeaker(v, p)] += w
}

function nearestSpeaker(v: Vbap, p: number[]): number {
  let near = 0, dot = -Infinity
  for (let i = 0; i < v.speakers.length; i++) {
    const q = azElToVec(v.speakers[i].az, v.speakers[i].el)
    const d = q[0] * p[0] + q[1] * p[1] + q[2] * p[2]
    if (d > dot) { dot = d; near = i }
  }
  return near
}

/** The gains for a voice at (az, el) spread by (hspan, vspan) : one per panned
 *  speaker, unit power. A span is many points (MDAP) summed : the source
 *  becomes a patch of the dome instead of a point. */
export function spaceGains(v: Vbap, az: number, el: number, hspan: number, vspan: number, out: Float64Array): void {
  out.fill(0)
  if (hspan < 0.005 && vspan < 0.005) {
    addPoint(v, az, el, 1, out)
  } else {
    const ha = hspan * 180, va = vspan * 90
    // Each point counts for the patch of the sphere it stands for : near a full
    // turn the two edge columns close in on each other behind (at all the way
    // round they are ONE place, which took twice its share : the speaker
    // behind got double, and "everywhere" leaned back), so they share it; a row
    // near a pole stands for less of the sphere (cos of its height), and at the
    // pole its five points are one (a fifth each).
    const sep = 360 - 2 * ha, step = ha / 2
    const edgeW = step > 0 && sep < step ? 0.5 + (0.5 * Math.max(0, sep)) / step : 1
    for (const fe of [-1, -0.5, 0, 0.5, 1]) {
      const e = Math.max(-90, Math.min(90, el + fe * va))
      const rowW = Math.max(0.2, Math.cos((e * Math.PI) / 180))
      for (const fa of [-1, -0.5, 0, 0.5, 1])
        addPoint(v, wrap180(az + fa * ha), e, rowW * (fa === -1 || fa === 1 ? edgeW : 1), out)
    }
  }
  let pw = 0
  for (let i = 0; i < out.length; i++) pw += out[i] * out[i]
  if (pw > 1e-12) {
    const k = 1 / Math.sqrt(pw)
    for (let i = 0; i < out.length; i++) out[i] *= k
  }
}
