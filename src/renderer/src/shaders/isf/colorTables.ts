// Colorize's color tables : sixteen colors each, the table the picture's levels
// are read through (fx/Colorize.fs, its inputs c1 .. c16, darks first). Named for
// what they look like. Most climb from near-black to pale (the house ground and
// the brightness map read them as a ramp); a few alternate (for the wrap sum,
// the repeats and the contours, where neighbors are far apart in tone anyway).
// Kept matte : no table is a hue wheel (the rainbow map is on the reject list).
//
// Used by the Inspector's table strip (ColorTableStrip.tsx : pick a table, edit
// a level), the presets (presets.ts), the dice (randomize.ts) and Generate.

export type RGB = [number, number, number]

export interface ColorTable {
  name: string
  colors: RGB[] // 16
}

/** The input names of the sixteen levels, darks first. */
export const COLORIZE_KEYS: string[] = Array.from({ length: 16 }, (_, i) => `c${i + 1}`)

const hexRgb = (h: string): RGB => [1, 3, 5].map((o) => parseInt(h.slice(o, o + 2), 16) / 255) as RGB
const r3 = (x: number): number => Math.round(x * 1000) / 1000

/** Sixteen colors spread evenly through the given stops (sRGB, linear between). */
function through(...stops: string[]): RGB[] {
  const c = stops.map(hexRgb)
  return Array.from({ length: 16 }, (_, i) => {
    const t = (i / 15) * (c.length - 1)
    const k = Math.min(Math.floor(t), c.length - 2)
    const f = t - k
    return c[k].map((a, j) => r3(a + (c[k + 1][j] - a) * f)) as RGB
  })
}

/** Two ramps dealt in turn (even levels from the first, odd from the second). */
function interleave(a: RGB[], b: RGB[]): RGB[] {
  return a.map((c, i) => (i % 2 ? b[i] : c))
}

export const COLOR_TABLES: ColorTable[] = [
  { name: 'Ink to paper', colors: through('#07080c', '#16213a', '#2f4a63', '#7b7f6a', '#c9b48a', '#f1e9d6') },
  { name: 'Ember', colors: through('#060303', '#2a0705', '#6e1a08', '#b8470f', '#e9973a', '#fbe3a8') },
  { name: 'Sea glass', colors: through('#030607', '#0a2428', '#155552', '#3f8f7f', '#9dccb8', '#eef7ef') },
  { name: 'Bruise', colors: through('#050307', '#22102e', '#4b1f55', '#8a3f6e', '#d08f9c', '#f6e3e0') },
  { name: 'Copper', colors: through('#060403', '#2b170c', '#5e3216', '#a3622b', '#d8a35c', '#f5e2bb') },
  { name: 'Newsprint', colors: through('#0b0a09', '#3a3835', '#7b7873', '#bdb8ae', '#eee9de') },
  { name: 'Thermal', colors: through('#040309', '#1a1450', '#5a1a6a', '#a8325a', '#e2733a', '#f7d27a', '#fbf4d8') },
  { name: 'Moss', colors: through('#040503', '#16200d', '#33461c', '#6c7a37', '#b4b678', '#ecead0') },
  { name: 'Cyanotype', colors: through('#020814', '#0b2550', '#1f4f86', '#5d88b4', '#b7cfe2', '#f4f7f8') },
  { name: 'Dusk', colors: through('#05060f', '#1b1d3f', '#4a3463', '#8f5677', '#d98f86', '#f8dcc0') },
  { name: 'Chalk on slate', colors: through('#0c0f12', '#1d2329', '#323b43', '#4b555d', '#6b747a', '#dcdcd4') },
  {
    // Bands of a dark plum and a cold teal climbing together : every other level.
    name: 'Two inks',
    colors: interleave(through('#08050a', '#3c0f2a', '#8f2a4c', '#e2a2a8'), through('#03090a', '#0d3a40', '#2f7f7c', '#bfe5da'))
  },
  {
    // Oil on water : muted iridescence turning through the levels (a film's
    // colors, never a hue wheel), for the wrap sum.
    name: 'Oil on water',
    colors: through('#0a0812', '#1d3346', '#2f6a5e', '#8a8a3c', '#a4573f', '#5a3a6e', '#2d6a8a', '#c9c08a', '#f2e6cf')
  },
  {
    // Mostly dark with a bright level every fourth : thin lit bands.
    name: 'Night signal',
    colors: through('#040506', '#0b1014').map((c, i) => (i % 4 === 3 ? (i > 11 ? hexRgb('#f2f0e6') : hexRgb(['#3fb6b0', '#d9a441', '#c4566a'][(i - 3) / 4])) : c)) as RGB[]
  },
  {
    // A print's two inks on paper : pink and teal over warm white.
    name: 'Two-ink print',
    colors: through('#1a1418', '#3d2a3a', '#9a3c6a', '#e0559a', '#2f8f9a', '#8fd0cc', '#f3eee4')
  },
  {
    // A color negative's orange mask : darks rust, lights pale cyan.
    name: 'Negative stock',
    colors: through('#120604', '#4a1c0c', '#9a5a2a', '#c9a27a', '#a9c2c0', '#e4f2f2')
  }
]

/** A table by name (the first when the name is unknown). */
export function colorTable(name: string): ColorTable {
  return COLOR_TABLES.find((t) => t.name === name) ?? COLOR_TABLES[0]
}

/** A table as Colorize's inputs (c1 .. c16, alpha 1). */
export function tableInputs(name: string): Record<string, number[]> {
  const out: Record<string, number[]> = {}
  colorTable(name).colors.forEach((c, i) => { out[COLORIZE_KEYS[i]] = [c[0], c[1], c[2], 1] })
  return out
}

/** Colorize's other inputs at their defaults (fx/Colorize.fs). */
export const COLORIZE_DEFAULTS = { mapping: 0, depth: 1, levels: 16, soft: 0, rotate: 0, cycle: 0, turns: 3, settle: 0, rampSpace: 0 }

/** Every input of a Colorize : a named table, the defaults, and what is given. */
export function colorizeInputs(table: string, v: Partial<typeof COLORIZE_DEFAULTS> = {}): Record<string, number | number[]> {
  return { ...COLORIZE_DEFAULTS, ...v, ...tableInputs(table) }
}

/** The table a set of inputs holds now (any missing level from the first table). */
export function tableOf(v: Record<string, number | number[] | undefined>): RGB[] {
  const def = COLOR_TABLES[0].colors
  return COLORIZE_KEYS.map((k, i) => {
    const c = v[k]
    return Array.isArray(c) && c.length >= 3 ? [c[0], c[1], c[2]] : def[i]
  })
}

/** The name of the table these inputs hold, if it is one of the built-in ones. */
export function tableName(v: Record<string, number | number[] | undefined>): string | null {
  const cur = tableOf(v)
  const near = (a: RGB, b: RGB): boolean => a.every((x, j) => Math.abs(x - b[j]) < 1.5 / 255)
  return COLOR_TABLES.find((t) => t.colors.every((c, i) => near(c, cur[i])))?.name ?? null
}
