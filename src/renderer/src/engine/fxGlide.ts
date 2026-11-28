// Slide and glide on an effect (shared/glide.ts) : the effects listed here
// declare `slide` (seconds) and `glide` (0..1) inputs, and the rack moves the
// listed inputs toward what the store, a modulator, MIDI or OSC set, over the
// slide time, before each draw. The shader itself just reads its uniforms (they
// are on their way already). Slide 0 = the set values, as before.

import { makeGlider, glideStep, type Glider } from '@shared/glide'

const TAU = Math.PI * 2

export const FX_GLIDE: Record<string, { names: string[]; wrap: number[] }> = {
  // Transform : zoom, pos x / y, rotate (radians : the short way round)
  'fx-transform': { names: ['zoom', 'posX', 'posY', 'rotate'], wrap: [0, 0, 0, TAU] }
}

interface Uniforms { [name: string]: { value: unknown } | undefined }
interface Renderer { uniforms?: Uniforms; setValue: (n: string, v: number) => void }

export interface FxGlideState { g: Glider; at: number; target: number[] }

const num = (u: { value: unknown } | undefined, d: number): number => {
  const v = u?.value
  return typeof v === 'number' && Number.isFinite(v) ? v : d
}

/** Before a draw : move the unit's listed inputs along (its state rides on
 *  `holder.glide`, made on first use). Returns nothing; writes the renderer. */
export function glideFxUnit(holder: { glide?: FxGlideState }, isf: Renderer, spec: { names: string[]; wrap: number[] }): void {
  const u = isf.uniforms
  if (!u) return
  const now = performance.now()
  let st = holder.glide
  if (!st) st = holder.glide = { g: makeGlider(spec.names.length), at: now, target: new Array(spec.names.length).fill(0) }
  // a rack that did not run for a while (switched off, a muted layer) starts
  // again at its set values : no slow swoop from a stale place
  const dt = (now - st.at) / 1000
  st.at = now
  if (dt > 0.5) st.g.set = false
  for (let i = 0; i < spec.names.length; i++) st.target[i] = num(u[spec.names[i]], 0)
  const slide = num(u.slide, 0)
  const x = glideStep(st.g, st.target, slide, num(u.glide, 0), dt, spec.wrap)
  if (!(slide > 0.001)) return // the set values are already in place
  for (let i = 0; i < spec.names.length; i++) isf.setValue(spec.names[i], x[i])
}
