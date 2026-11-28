// Scene transitions : how a whole new picture takes over from the one on
// screen (a scene recall, the scene sequencer, New, Generate, a session opened).
// The default, `dissolve`, is the Morph as it always was : a live ease of every
// number when the two scenes share their structure, else the layer-by-layer
// relay (renderer/src/morph.ts). Every other kind is a HANDOVER : the frame on
// screen is kept, the new scene starts at once, and the new picture takes the
// screen from the kept one over the Morph time through a shape
// (renderer/src/engine/transition.ts). Edges are always soft and roughened : a
// hard TV wipe is not this instrument's look.
//
// On the full dome (fill) every kind is round and centered : the zenith is the
// middle, wipes sweep round it, pieces fall outward down the walls, scan lines
// are rings.
//
// One global choice (the Transport, saved with the session and remembered on
// this computer) and an optional one per scene (it wins for that scene's
// recall). Absent = follow the global one, so older sessions play as before.

export type TransitionKind = 'dissolve' | 'wipe' | 'iris' | 'slide' | 'zoom' | 'turn' | 'crumble' | 'scan' | 'pattern'
export type TransitionPattern = 'grain' | 'dots' | 'cells' | 'blinds'

export interface Transition {
  kind: TransitionKind
  // The way it travels, degrees : 0 = to the right, 90 = up, -90 = down (the
  // default : a wipe runs down the frame, pieces fall down). On the dome : the
  // azimuth a sweep starts from (0 = the front).
  angle: number
  soft: number // 0..1 : how wide the edge is
  rough: number // 0..1 : how torn, grainy the edge is (0 = a clean soft line)
  inward: boolean // iris, zoom, scan on the dome, pattern : from the rim in, instead of from the middle out
  pattern: TransitionPattern // the pattern kind's figure
}

export const TRANSITION_KINDS: TransitionKind[] = ['dissolve', 'wipe', 'iris', 'slide', 'zoom', 'turn', 'crumble', 'scan', 'pattern']
export const TRANSITION_PATTERNS: TransitionPattern[] = ['grain', 'dots', 'cells', 'blinds']

export const TRANSITION_LABEL: Record<TransitionKind, string> = {
  dissolve: 'dissolve',
  wipe: 'wipe',
  iris: 'iris',
  slide: 'slide',
  zoom: 'zoom',
  turn: 'turn',
  crumble: 'crumble',
  scan: 'scan',
  pattern: 'pattern'
}

export const TRANSITION_HINT: Record<TransitionKind, string> = {
  dissolve: 'The Morph as ever : every number eases when the two scenes share their structure, else the layers hand over one by one, live',
  wipe: 'A soft, torn edge travels across the frame (on the dome : opens round the zenith from the angle)',
  iris: 'A round opening grows from the middle (or closes in from the rim); on the dome, from the zenith',
  slide: 'The picture on screen is pushed out and the new one slides in behind it (on the dome : turned round the zenith)',
  zoom: 'Flies through the picture on screen into the new one (inward : backs out of it)',
  turn: 'The picture on screen turns away as the new one turns in, about the middle (the zenith on the dome)',
  crumble: 'The picture on screen breaks into torn pieces that fall away in turn (outward, down the walls, on the dome)',
  scan: 'The new picture is taken over line by line, interlaced, a smear running ahead of the front (rings on the dome)',
  pattern: 'The new picture comes through a pattern : grain, growing dots, cells or blinds'
}

export const TRANSITION_DEFAULT: Transition = { kind: 'dissolve', angle: -90, soft: 0.5, rough: 0.4, inward: false, pattern: 'grain' }

/** Does this kind use the angle? (the picker greys the rest out) */
export const transitionUsesAngle = (k: TransitionKind): boolean =>
  k === 'wipe' || k === 'slide' || k === 'turn' || k === 'crumble' || k === 'scan' || k === 'pattern'
/** Does this kind read inward? */
export const transitionUsesInward = (k: TransitionKind): boolean =>
  k === 'iris' || k === 'zoom' || k === 'scan' || k === 'pattern'

const clampN = (v: unknown, lo: number, hi: number, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d

/** A transition read from a file, a scene, OSC : anything missing takes the
 *  default; not an object at all = undefined (follow the global one). */
export function sanitizeTransition(raw: unknown): Transition | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const d = TRANSITION_DEFAULT
  return {
    kind: TRANSITION_KINDS.includes(r.kind as TransitionKind) ? (r.kind as TransitionKind) : d.kind,
    angle: clampN(r.angle, -180, 180, d.angle),
    soft: clampN(r.soft, 0, 1, d.soft),
    rough: clampN(r.rough, 0, 1, d.rough),
    inward: r.inward === true,
    pattern: TRANSITION_PATTERNS.includes(r.pattern as TransitionPattern) ? (r.pattern as TransitionPattern) : d.pattern
  }
}

export function sameTransition(a: Transition | undefined, b: Transition | undefined): boolean {
  if (!a || !b) return a === b
  return a.kind === b.kind && a.angle === b.angle && a.soft === b.soft && a.rough === b.rough && a.inward === b.inward && a.pattern === b.pattern
}

/** One-line description for a chip's tooltip. */
export function describeTransition(t: Transition): string {
  if (t.kind === 'dissolve') return 'dissolve'
  const bits: string[] = [TRANSITION_LABEL[t.kind]]
  if (t.kind === 'pattern') bits.push(t.pattern)
  if (transitionUsesAngle(t.kind)) bits.push(`${Math.round(t.angle)}°`)
  if (transitionUsesInward(t.kind) && t.inward) bits.push('inward')
  return bits.join(' · ')
}

// Ready-made transitions (the picker's list). Each sets every field.
export const TRANSITION_PRESETS: { name: string; t: Transition }[] = [
  { name: 'Dissolve', t: { ...TRANSITION_DEFAULT } },
  { name: 'Torn wipe down', t: { kind: 'wipe', angle: -90, soft: 0.45, rough: 0.7, inward: false, pattern: 'grain' } },
  { name: 'Soft wipe across', t: { kind: 'wipe', angle: 0, soft: 0.85, rough: 0.2, inward: false, pattern: 'grain' } },
  { name: 'Iris from the middle', t: { kind: 'iris', angle: -90, soft: 0.6, rough: 0.5, inward: false, pattern: 'grain' } },
  { name: 'Iris closing in', t: { kind: 'iris', angle: -90, soft: 0.5, rough: 0.35, inward: true, pattern: 'grain' } },
  { name: 'Push left', t: { kind: 'slide', angle: 180, soft: 0.3, rough: 0.25, inward: false, pattern: 'grain' } },
  { name: 'Push up', t: { kind: 'slide', angle: 90, soft: 0.3, rough: 0.25, inward: false, pattern: 'grain' } },
  { name: 'Fly through', t: { kind: 'zoom', angle: -90, soft: 0.6, rough: 0.5, inward: false, pattern: 'grain' } },
  { name: 'Back out', t: { kind: 'zoom', angle: -90, soft: 0.6, rough: 0.5, inward: true, pattern: 'grain' } },
  { name: 'Turn away', t: { kind: 'turn', angle: 0, soft: 0.6, rough: 0.45, inward: false, pattern: 'grain' } },
  { name: 'Crumble down', t: { kind: 'crumble', angle: -90, soft: 0.35, rough: 0.6, inward: false, pattern: 'grain' } },
  { name: 'Crumble sideways', t: { kind: 'crumble', angle: 0, soft: 0.35, rough: 0.8, inward: false, pattern: 'grain' } },
  { name: 'Scan down', t: { kind: 'scan', angle: -90, soft: 0.4, rough: 0.35, inward: false, pattern: 'grain' } },
  { name: 'Grain through', t: { kind: 'pattern', angle: -90, soft: 0.5, rough: 0.5, inward: false, pattern: 'grain' } },
  { name: 'Growing dots', t: { kind: 'pattern', angle: -90, soft: 0.4, rough: 0.3, inward: false, pattern: 'dots' } },
  { name: 'Cells', t: { kind: 'pattern', angle: 0, soft: 0.4, rough: 0.4, inward: false, pattern: 'cells' } },
  { name: 'Blinds', t: { kind: 'pattern', angle: -90, soft: 0.35, rough: 0.25, inward: false, pattern: 'blinds' } }
]
