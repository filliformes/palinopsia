// An effect unit's BLEND and AREA : how its result meets what came in, and where
// it applies. Every unit in every rack has them (source racks, layer, Loop,
// Background, Master FX, the finishing stages). They live on the unit
// (FxInstance.blendArea) beside its dry/wet, not in the shader's inputs : the
// shader never sees them. The engine combines dry and wet in ONE shared pass
// (Compositor FXMIX_FS, the layers' own blend math), and only when the unit
// asks for something other than normal over the whole frame : at the default
// it costs nothing (no pass, no texture read).
//
// To the rest of the app they read as inputs with reserved names (`__blend`,
// `__area`, `__x` ...), so the Inspector's controls, modulation, the Macro
// knobs, pins, OSC and the store's setFxInput all reach them through the paths
// every other control uses. No shader declares an input starting with "__".

import type { FxBlendArea, FxBlendKey, FxInstance } from '@shared/types'
import type { IsfInputDesc } from './shaders/isf/inputs'

/** The reserved input name of a key. */
export const fxUnitName = (k: FxBlendKey): string => `__${k}`

// The blend modes a unit can land with : the layers' per-pixel modes (the shader
// index of each in BLEND_GLSL), in the layers' menu order (= the index order,
// so a modulator sweeps them in the order the menu shows). Left out : the
// modes that read neighbors or a state field (weave, lumakey, consume), wrap
// (an 8-bit overflow : a strobe over a moving effect) and 50 add (a crossfade of
// its own). The compositor has no hue / color / luminosity modes.
// (the layers' list, in the layers' order : the code is what a session keeps)
export const FX_BLENDS: Array<{ code: number; name: string; label: string }> = [
  { code: 0, name: 'normal', label: 'normal' },
  { code: 19, name: '50add', label: '50 add' },
  { code: 1, name: 'add', label: 'add' },
  { code: 2, name: 'subtract', label: 'subtract' },
  { code: 3, name: 'multiply', label: 'multiply' },
  { code: 4, name: 'screen', label: 'screen' },
  { code: 5, name: 'overlay', label: 'overlay' },
  { code: 6, name: 'softlight', label: 'soft light' },
  { code: 7, name: 'hardlight', label: 'hard light' },
  { code: 8, name: 'darken', label: 'darken' },
  { code: 9, name: 'lighten', label: 'lighten' },
  { code: 10, name: 'difference', label: 'difference' },
  { code: 11, name: 'exclusion', label: 'exclusion' },
  { code: 12, name: 'dodge', label: 'dodge' },
  { code: 13, name: 'burn', label: 'burn' },
  { code: 14, name: 'wrap', label: 'wrap' },
  { code: 15, name: 'weave', label: 'weave' },
  { code: 16, name: 'lumakey', label: 'luma key' },
  { code: 17, name: 'consume', label: 'consume' },
  { code: 18, name: 'lightercolor', label: 'lighter color' }
]
const BLEND_CODES = new Set(FX_BLENDS.map((b) => b.code))

// The areas (stable codes : sessions keep the number).
export const AREA_WHOLE = 0
export const AREA_CIRCLE = 1
export const AREA_GRADIENT = 2
export const AREA_BRIGHT = 3
export const AREA_LAYER = 4
export const FX_AREAS: Array<{ code: number; name: string; label: string }> = [
  { code: AREA_WHOLE, name: 'whole', label: 'whole frame' },
  { code: AREA_CIRCLE, name: 'circle', label: 'circle' },
  { code: AREA_GRADIENT, name: 'gradient', label: 'gradient' },
  { code: AREA_BRIGHT, name: 'bright', label: 'its brightness' },
  { code: AREA_LAYER, name: 'layer', label: 'a layer' }
]

type Desc = Omit<IsfInputDesc, 'min' | 'max' | 'def'> & { key: FxBlendKey; min: number; max: number; def: number }
const d = (key: FxBlendKey, type: 'float' | 'long' | 'bool', label: string, min: number, max: number, def: number, hint: string, extra: Pick<IsfInputDesc, 'values' | 'labels' | 'display'> = {}): Desc =>
  ({ key, name: fxUnitName(key), type, label, min, max, def, hint, ...extra })

/** Every key as a control (the auto-UI shape), in the order the Inspector shows them. */
export const FX_UNIT_DESCS: Desc[] = [
  d('blend', 'long', 'blend', 0, 18, 0,
    'How the effect lands on what came in : normal lays it over (with the dry/wet), the others combine the two the way the layer blends do (screen lightens, multiply darkens, difference turns where they differ).',
    { values: FX_BLENDS.map((b) => b.code), labels: FX_BLENDS.map((b) => b.label) }),
  d('area', 'long', 'area', 0, 4, 0,
    'Where the effect applies : the whole frame, inside a circle, along a gradient, where its own input is bright (or dark), or where another layer is bright. Outside, the picture passes untouched.',
    { values: FX_AREAS.map((a) => a.code), labels: FX_AREAS.map((a) => a.label) }),
  d('layer', 'long', 'layer', 0, 3, 0, 'The layer whose brightness says where the effect applies (a Silhouette source on it : the effect on the people only).',
    { values: [0, 1, 2, 3], labels: ['Layer 1', 'Layer 2', 'Layer 3', 'Layer 4'] }),
  // (x and y on the strip's one line; the names stay whole for M, OSC and pins)
  d('x', 'float', 'center x', 0, 1, 0.5, 'The circle\'s center, left to right.', { display: 'x' }),
  d('y', 'float', 'center y', 0, 1, 0.5, 'The circle\'s center, bottom to top.', { display: 'y' }),
  d('r', 'float', 'radius', 0, 1.5, 0.35, 'The circle\'s size, in picture heights : the effect ends there.'),
  d('angle', 'float', 'angle', 0, 360, 0, 'The way the gradient runs (degrees) : 0 the effect grows to the right, 90 upward.'),
  d('pos', 'float', 'position', 0, 1, 0.5, 'Where along the gradient the effect starts (its middle when soft).'),
  d('lo', 'float', 'from', 0, 1, 0.5, 'The darkest brightness that takes the effect.'),
  d('hi', 'float', 'to', 0, 1, 1, 'The brightest brightness that takes the effect.'),
  d('soft', 'float', 'softness', 0, 1, 0.25, 'How gently the area fades at its edge : 0 a hard edge, 1 a long falloff.'),
  d('inv', 'bool', 'invert', 0, 1, 0, 'Turn the area over : the effect applies everywhere but there.')
]
const BY_NAME = new Map(FX_UNIT_DESCS.map((x) => [x.name, x]))
const BY_KEY = new Map(FX_UNIT_DESCS.map((x) => [x.key, x]))

/** The control description of a reserved input name (undefined : an ordinary input). */
export function fxUnitDesc(name: string): Desc | undefined {
  return name.charCodeAt(0) === 95 ? BY_NAME.get(name) : undefined
}
export const isFxUnitInput = (name: string): boolean => !!fxUnitDesc(name)

/** Which keys the current area uses (the rest grey out of the Inspector). */
export function areaKeys(area: number): FxBlendKey[] {
  switch (area) {
    case AREA_CIRCLE: return ['x', 'y', 'r', 'soft', 'inv']
    case AREA_GRADIENT: return ['angle', 'pos', 'soft', 'inv']
    case AREA_BRIGHT: return ['lo', 'hi', 'soft', 'inv']
    case AREA_LAYER: return ['layer', 'lo', 'hi', 'soft', 'inv']
    default: return []
  }
}

/** The controls to show for a unit : blend, area, then what the area uses. */
export function fxUnitControls(ba: FxBlendArea | undefined): IsfInputDesc[] {
  const keys: FxBlendKey[] = ['blend', 'area', ...areaKeys(Math.round(ba?.area ?? 0))]
  return keys.map((k) => BY_KEY.get(k)!)
}

/** One key's value, clamped and snapped (an enum to one of its values). */
export function baValue(ba: FxBlendArea | undefined, k: FxBlendKey): number {
  const desc = BY_KEY.get(k)!
  const raw = ba?.[k]
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return desc.def
  if (k === 'blend') {
    const c = Math.round(raw)
    return BLEND_CODES.has(c) ? c : 0
  }
  if (desc.type === 'long') return Math.max(desc.min, Math.min(desc.max, Math.round(raw)))
  if (desc.type === 'bool') return raw >= 0.5 ? 1 : 0
  return Math.max(desc.min, Math.min(desc.max, raw))
}

/** A reserved input's stored value on a unit (its default when not set). */
export function fxUnitValue(inst: Pick<FxInstance, 'blendArea'>, name: string): number {
  const desc = fxUnitDesc(name)
  return desc ? baValue(inst.blendArea, desc.key) : 0
}

/** Every key's value, by reserved name : the values the Inspector's controls show. */
export function fxUnitValues(ba: FxBlendArea | undefined): Record<string, number> {
  const out: Record<string, number> = {}
  for (const x of FX_UNIT_DESCS) out[x.name] = baValue(ba, x.key)
  return out
}

/** The unit with one key set (a key back at its default is dropped, so a unit
 *  put back by hand reads as untouched; nothing left : no blendArea at all). */
export function withFxUnitValue<T extends FxInstance>(inst: T, name: string, value: number | number[]): T {
  const desc = fxUnitDesc(name)
  if (!desc) return inst
  const v = Array.isArray(value) ? Number(value[0]) : value
  if (!Number.isFinite(v)) return inst
  const next: FxBlendArea = { ...(inst.blendArea ?? {}) }
  next[desc.key] = v
  const clean = sanitizeBlendArea(next)
  const out = { ...inst }
  if (clean) out.blendArea = clean
  else delete out.blendArea
  return out
}

/** A stored blendArea made safe (finite, in range, defaults dropped); undefined
 *  when everything is at its default. For sessions, chains and pastes. */
export function sanitizeBlendArea(x: unknown): FxBlendArea | undefined {
  if (!x || typeof x !== 'object') return undefined
  const src = x as Record<string, unknown>
  const out: FxBlendArea = {}
  let any = false
  for (const desc of FX_UNIT_DESCS) {
    const raw = src[desc.key]
    if (typeof raw !== 'number' || !Number.isFinite(raw)) continue
    const v = baValue({ [desc.key]: raw }, desc.key)
    if (v === desc.def) continue
    out[desc.key] = v
    any = true
  }
  return any ? out : undefined
}

/** Two blendAreas alike (every key's value). */
export function sameBlendArea(a: FxBlendArea | undefined, b: FxBlendArea | undefined): boolean {
  if (a === b) return true
  return FX_UNIT_DESCS.every((x) => baValue(a, x.key) === baValue(b, x.key))
}

/** Normal over the whole frame : the unit as it always was (the engine's free path). */
export function isPlainBlendArea(ba: FxBlendArea | undefined): boolean {
  return !ba || (baValue(ba, 'blend') === 0 && baValue(ba, 'area') === 0)
}

/** A morph between two units' blend and area : the numbers ease, the switches
 *  (blend, area, layer, invert) land halfway, as every morph's switches do. */
export function lerpBlendArea(a: FxBlendArea | undefined, b: FxBlendArea | undefined, k: number): FxBlendArea | undefined {
  if (k >= 1 || a === b) return b
  if (!a && !b) return undefined
  const out: FxBlendArea = {}
  for (const desc of FX_UNIT_DESCS) {
    const va = baValue(a, desc.key)
    const vb = baValue(b, desc.key)
    out[desc.key] = desc.type === 'float' ? va + (vb - va) * k : k < 0.5 ? va : vb
  }
  return out
}

/** The switches of a unit's blend and area, as text ('' at the default) : what a
 *  morph treats as structure on a layer (it hands over by crossfade). */
export function baSwitchKey(ba: FxBlendArea | undefined): string {
  if (!ba) return ''
  const b = baValue(ba, 'blend'), a = baValue(ba, 'area'), l = baValue(ba, 'layer'), i = baValue(ba, 'inv')
  return b || a || l || i ? `[${b},${a},${l},${i}]` : ''
}

/** The Metasurface's weighted blend : the numbers by weight, the switches the base's. */
export function blendBlendArea(base: FxBlendArea | undefined, rows: Array<{ ba: FxBlendArea | undefined; w: number }>): FxBlendArea | undefined {
  const tw = rows.reduce((s, r) => s + r.w, 0)
  if (!rows.length || tw <= 0) return base
  if (!base && rows.every((r) => !r.ba)) return undefined
  const out: FxBlendArea = {}
  for (const desc of FX_UNIT_DESCS) {
    out[desc.key] = desc.type === 'float'
      ? rows.reduce((s, r) => s + baValue(r.ba, desc.key) * r.w, 0) / tw
      : baValue(base, desc.key)
  }
  return out
}

/** A short readout of a unit's blend and area ("screen · circle"), '' at the default. */
export function blendAreaText(ba: FxBlendArea | undefined): string {
  if (isPlainBlendArea(ba)) return ''
  const b = FX_BLENDS.find((x) => x.code === baValue(ba, 'blend'))?.label ?? 'normal'
  const a = baValue(ba, 'area')
  const al = FX_AREAS.find((x) => x.code === a)?.label ?? ''
  return a === AREA_WHOLE ? b : `${b} · ${al}${baValue(ba, 'inv') ? ' (inverted)' : ''}`
}

/** A blend or area by its name, its label or its number (OSC). */
export function fxBlendFrom(word: string): number | null {
  const w = word.trim().toLowerCase().replace(/\s+/g, '')
  const hit = FX_BLENDS.find((b) => b.name === w || b.label.replace(/\s+/g, '') === w)
  return hit ? hit.code : null
}
export function fxAreaFrom(word: string): number | null {
  const w = word.trim().toLowerCase().replace(/\s+/g, '')
  const hit = FX_AREAS.find((a) => a.name === w || a.label.replace(/\s+/g, '') === w)
  return hit ? hit.code : null
}

// The OSC words for each key : /opsia/.../fx/{i}/unit/<word>
export const FX_UNIT_OSC: Record<string, FxBlendKey> = {
  blend: 'blend', area: 'area', layer: 'layer', x: 'x', y: 'y', radius: 'r', angle: 'angle',
  position: 'pos', from: 'lo', to: 'hi', softness: 'soft', invert: 'inv'
}
