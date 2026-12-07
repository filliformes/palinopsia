// Generate : the "visual themes", each a RECIPE the generator obeys so every
// result reads unmistakably as its theme (not free Randomize). A theme declares
// a tight source pool, an FX pool, a blend bias, a Vibe palette, a diegetic World
// (coupling + Context mood + audio routing), and field-macro / temperament biases.
// The builder (store.generateTheme) draws WITHIN these, so pressing Generate again
// re-rolls a fresh variation of the SAME aesthetic.
//
// Rooted in the app's inspirations : edge-of-chaos video feedback, synchresis as
// coupling, cameraless / direct film, analog video synthesis, datamosh / glitch,
// reaction-diffusion, and the afterimage. Every theme stays inside the house
// guardrails : matte / near-black, one accent, never kaleidoscope / plasma /
// psychedelia (even the "trippy"-sounding names are read in the matte register).

import type { BlendMode, LfoShape, ModulatorType } from '@shared/types'

/** RGBA in 0..1. Palettes run darkest → lightest (colorA is the near-black base). */
type Rgba = [number, number, number, number]

export interface Theme {
  id: string
  name: string
  family: string
  blurb: string
  /** The scene transition Generate hands over through when the transition
   *  picker's "themes choose" is on (shared/transition.ts; missing fields default). */
  transition?: Partial<import('@shared/transition').Transition>
  /** A built-in World id : sets coupling, Context mood, audio routing. */
  world: string
  /** 2–5 Vibe palette stops (dark → light) : the strongest theme signal. */
  palette: Rgba[]
  /** Extra Vibe input overrides (splitTone / saturation / contrast / tints…). */
  vibe?: Record<string, number | number[]>
  /** Generator ids the theme draws sources from. */
  sources: string[]
  /** Background source pool (defaults to `sources` filtered to legal bg sources). */
  bgSources?: string[]
  /** FX ids for the per-layer FX racks. */
  layerFx: string[]
  /** Native node ids occasionally added to a layer (node-feedback / node-reponse…). */
  nativeNodes?: string[]
  /** Per-layer probability the signature native node is added (default 0.4). */
  nativeChance?: number
  /** Preferred layer blend modes (the bottom layer is always `normal`). */
  blends: BlendMode[]
  /** Active layer count range [min, max]. */
  layers: [number, number]
  /** Chance a layer gets a B source (0..1). */
  useB: number
  /** Chance a layer runs its own feedback (0..1). */
  feedback: number
  /** Loop recipes (loopRecipes.ts) a layer that feeds back may run : its Loop
   *  rack, its blend and its amount. */
  loops?: string[]
  /** Chance a layer that feeds back takes one of `loops` (default 0.6). */
  loopChance?: number
  // Field macros (0.5 neutral) + temperament (0 off) targets.
  density: number
  gestureTexture: number
  coalesce: number
  tonicity: number
  drift: number
  /** Flow ↔ Interruption (bipolar, 0.5 = neutral) : liquid ↔ stutter. */
  flow: number
  /** Context finalizer overrides, on before the World (the mood it finds) and
   *  again after it (theme wins). */
  context?: Record<string, number | number[]>
  /** Finalizer overrides (grain character / grade leanings). */
  finalizer?: Record<string, number | number[]>
  /** Per-layer source pools, bottom layer first, overriding `sources` on those
   *  layers (rock under lichen, paper under the burn). */
  stack?: string[][]
  /** Per-layer source B pools, bottom layer first : a layer with one always gets
   *  a B from it ('loop:<n>' : the Loop source, layer n's picture). */
  stackB?: string[][]
  /** Per-layer effects, bottom layer first, that CLOSE that layer's rack (one
   *  drawn from each pool) : the effect a theme cannot do without, e.g. the
   *  Perspective that lays a line field on a plane. Kept out of `layerFx`, whose
   *  draws are by chance. An entry may be a short chain joined by '+'
   *  ('node-fieldstore+fx-colorize'), closing the rack in that order. */
  stackFx?: string[][]
  /** Per node id : the layer it reads (bottom first, its sidechain), instead of
   *  a random other active one (or none : the Silhouette's FILL is that layer). */
  reads?: Record<string, number>
  /** Layers that land muted (bottom first) : seen only through a node that reads
   *  them (a muted layer still renders while another unit reads it). */
  muted?: number[]
  /** Value draws per source, effect or node : one of the listed values (a single
   *  value is fixed). */
  pickInputs?: Record<string, Record<string, number[]>>
  /** Per source : one of these of its own presets (shaders/isf/presets.ts, by
   *  name), applied before pickInputs : a palette the dice would not roll. */
  presets?: Record<string, string[]>
  /** Lines a Text source draws from (one to three, stepped with `next line`). */
  words?: string[]
  /** A/B source-mix modes (default normal / screen / difference / multiply). */
  mixBlends?: BlendMode[]
  /** Lowest layer a native node lands on (1 = never the bottom : the node reads
   *  the layers under it). */
  nativeFrom?: number
  /** Plays the user's clips (Collage) : stands in with painted sources, and says
   *  so, until a Collage folder has been picked on this computer. */
  needsClips?: boolean
  /** The Background's opacity (default 1). A theme whose layers sit on a dark
   *  ground of their own lowers it : in group mode the Background shows through
   *  every dark part of the layers, and points of light on a mottled ground stop
   *  reading as points of light. */
  bgOpacity?: number
  /** How the scene moves : overrides the family's motion recipe. */
  motion?: Partial<MotionRecipe>
}

/** How a generated scene moves : the modulators Generate enables and binds. */
export interface MotionRecipe {
  /** How many modulators [min, max] (0 = a still scene, the sources move alone). */
  mods: [number, number]
  /** Modulator types drawn from. */
  types: ModulatorType[]
  /** LFO shapes drawn from. */
  shapes: LfoShape[]
  /** Free-running rate range, Hz. */
  rate: [number, number]
  /** Chance a modulator locks to the tempo instead. */
  bpm: number
  /** Depth range of each binding. */
  depth: [number, number]
  /** Inputs never bound (a RegExp source matched against the input name), on top
   *  of the ones no theme may sweep (randomize.ts MOTION_SKIP) : what re-deals
   *  or re-tiles the whole picture when it moves. */
  skip?: string
}

// Each family's way of moving : slow breathing for living matter and cinema,
// stepped and on the beat for glitch and data, drawn cadences for film.
const MOTION_DEFAULT: MotionRecipe = {
  mods: [2, 3], types: ['lfo', 'sh', 'chaos'], shapes: ['sine', 'triangle', 'rndSmooth'],
  rate: [0.05, 1], bpm: 0.4, depth: [0.25, 0.55]
}
const SLOW: MotionRecipe = {
  mods: [1, 2], types: ['lfo', 'slew'], shapes: ['sine', 'rndSmooth'],
  rate: [0.01, 0.06], bpm: 0, depth: [0.15, 0.35]
}
const STEPPED: MotionRecipe = {
  mods: [2, 4], types: ['sh', 'euclid', 'turing', 'arp', 'steps', 'random', 'lfo'], shapes: ['square', 'rndStep', 'spastic'],
  rate: [0.3, 3], bpm: 0.7, depth: [0.3, 0.7]
}
const FAMILY_MOTION: Record<string, MotionRecipe> = {
  'Analog Video Synthesis': {
    mods: [2, 4], types: ['lfo', 'lfo', 'slew', 'chaos'], shapes: ['sine', 'triangle', 'sawtooth', 'rndSmooth'],
    rate: [0.04, 0.5], bpm: 0.25, depth: [0.25, 0.6]
  },
  'Glitch / Datamosh': STEPPED,
  'Datamosh & Compression': { ...STEPPED, rate: [0.15, 2], bpm: 0.5 },
  'Cameraless / Direct Film': {
    mods: [2, 3], types: ['sh', 'euclid', 'steps', 'random', 'lfo'], shapes: ['rndStep', 'square', 'triangle'],
    rate: [0.2, 2], bpm: 0.5, depth: [0.3, 0.65]
  },
  'Optical / Op-Art': {
    mods: [2, 3], types: ['lfo', 'lfo', 'turing'], shapes: ['sine', 'triangle'],
    rate: [0.03, 0.3], bpm: 0.35, depth: [0.2, 0.5]
  },
  'Organic / Reaction-Diffusion': {
    mods: [1, 3], types: ['lfo', 'slew', 'chaos'], shapes: ['sine', 'rndSmooth'],
    rate: [0.01, 0.12], bpm: 0, depth: [0.2, 0.45]
  },
  'Living Surfaces': { ...SLOW, rate: [0.005, 0.05] },
  'Data / Parametric': {
    mods: [2, 4], types: ['arp', 'euclid', 'turing', 'steps', 'sh'], shapes: ['square', 'rndStep'],
    rate: [0.25, 2], bpm: 0.8, depth: [0.3, 0.65]
  },
  'Feedback / Afterimage': {
    mods: [1, 3], types: ['lfo', 'chaos', 'slew'], shapes: ['sine', 'triangle', 'rndSmooth'],
    rate: [0.02, 0.25], bpm: 0.2, depth: [0.2, 0.5]
  },
  'Cinematic / Atmospheric': SLOW,
  'Retro Screen': {
    mods: [2, 3], types: ['sh', 'lfo', 'turing', 'steps'], shapes: ['square', 'triangle', 'rndStep'],
    rate: [0.1, 1.2], bpm: 0.5, depth: [0.25, 0.55]
  },
  'Minimal / Structural': {
    mods: [1, 2], types: ['lfo', 'euclid'], shapes: ['sine', 'triangle'],
    rate: [0.02, 0.15], bpm: 0.3, depth: [0.15, 0.4]
  },
  Dome: { ...SLOW, rate: [0.008, 0.05] },
  'Film Wall': {
    mods: [2, 3], types: ['sh', 'euclid', 'steps', 'lfo'], shapes: ['rndStep', 'square', 'triangle'],
    rate: [0.1, 1], bpm: 0.5, depth: [0.25, 0.55]
  },
  'Node Workshop': { ...MOTION_DEFAULT, rate: [0.03, 0.6], bpm: 0.35 },
  // Points and planes in space : a slow camera, nothing that jolts the view.
  Space: {
    mods: [1, 2], types: ['lfo', 'slew', 'lfo'], shapes: ['sine', 'triangle', 'rndSmooth'],
    rate: [0.01, 0.08], bpm: 0.15, depth: [0.15, 0.35],
    // a moving count / cells re-deals every point, a moving repeat re-tiles the
    // plane; side and audio do nothing until a layer or a sound is routed in
    skip: '^(count|cells|repeat|side|audio)$'
  },
  // Each study isolates one Feel macro : nothing else may move.
  'Feel Studies': { ...MOTION_DEFAULT, mods: [0, 0] },
  // The frame-store looks (Field Store, Shatter, Crawl, Store Zoom) : grabs on a
  // clock, so stepped motion leaning on the beat (each theme here pins its own).
  'Frame Store': { ...STEPPED, rate: [0.15, 1.5], bpm: 0.6 },
  // The early digital looks : stepped and on the beat, slower than Frame Store.
  // Never the depth (a swing through zero flips the whole frame to its negative :
  // a strobe), nor what re-cuts the table, the store or the slit when it moves.
  'Early Digital': {
    ...STEPPED, rate: [0.1, 1], bpm: 0.6, depth: [0.25, 0.55],
    skip: '^(depth|levels|turns|settle|every|lines|wide|width|threshold)$'
  }
}

/** The motion recipe a theme generates with : its family's, bent by the theme. */
export function motionFor(t: Theme): MotionRecipe {
  return { ...(FAMILY_MOTION[t.family] ?? MOTION_DEFAULT), ...(t.motion ?? {}) }
}

// ── Palette atoms (matte, near-black grounds + disciplined accents) ─────
const K: Rgba = [0.02, 0.02, 0.025, 1] // the near-black base almost every theme opens on
// Terrain's motion : never the choices (its own land, what raises it, the ramp, the edge of
// the field), the flight, the water (a lake appearing from 0) or the hand.
const SKIP_TERRAIN = '^(own|raise|edges|palette|hand|handAmount|handSize|heal|people|restore|fly|spin|settle|evolve|scale|water|skyOp|camHeight|bloom|lift|haze)$'
// Strata's motion : never the choices (which cloud, what breaks it and when, the panels), nor
// what would wear the place away unasked (erode, voxel).
const SKIP_STRATA = '^(cloud|raise|shape|voxel|erode|erodeFrom|axis|sweepSync|breakOn|breakAxis|blocks|steps|hold|rebuild|cut|cutHold|panels|panelMode|gap|spread|slices|gain|distance|burst|bloom|lift|haze)$'
const INK: Rgba = [0.015, 0.015, 0.02, 1]
const PAPER: Rgba = [0.9, 0.88, 0.83, 1]
const WHITE: Rgba = [0.95, 0.95, 0.95, 1]

// Defaults merged into every theme so each entry only states what it bends.
type ThemeIn = Partial<Theme> &
  Pick<Theme, 'id' | 'name' | 'family' | 'blurb' | 'world' | 'palette' | 'sources' | 'layerFx'>
const DEF = {
  blends: ['screen', 'add', 'lighten'] as BlendMode[],
  layers: [2, 3] as [number, number],
  useB: 0.25,
  feedback: 0.2,
  density: 0.5,
  gestureTexture: 0.5,
  coalesce: 0.5,
  tonicity: 0,
  drift: 0,
  flow: 0.5
}
const mk = (t: ThemeIn): Theme => ({ ...DEF, ...t })

// What the Grid Mesh themes' motion never binds : what re-cuts or re-deals the whole
// mesh in one frame when it moves (its shape, its grid, its draw mode, its noise's
// kind and grid, the menus and switches), the noise field's place and size (each move
// works the whole field out again : 6 ms a frame for the fractal ones, measured 11-18),
// the camera and place it is framed by, and the sound, the skin and the depth a theme
// sets on purpose. It breathes by DEFORM, its spin, its own turn, stretch and size.
const GRID_MESH_STILL = '^(shape|dimX|dimY|drawMode|polyFront|polyBack|noiseBasis|noiseGrid|noiseScale|noiseSize|noiseX|noiseY|noiseZ|noiseFlip|noiseStill|autoNormals|spinAxes|skin|skinMode|tile|blendOn|blendMode|blendSrc|blendDst|depthTest|depthOut|lighting|diffuseModel|specularModel|audio|hits|lens|distance|posX|posY|level|bloom|lift|haze)$'

export const THEMES: Theme[] = [
  // ── Analog Video Synthesis ────────────────────────────────────────────
  mk({
    id: 'cathode-ray', name: 'Cathode Ray', family: 'Analog Video Synthesis',
    transition: { kind: 'scan', angle: -90, soft: 0.35, rough: 0.3 },
    blurb: 'Phosphor tube : RGB oscillators run through a scan processor and a CRT surface.',
    world: 'synthetic',
    palette: [K, [0.05, 0.35, 0.12, 1], [0.6, 1.0, 0.5, 1]],
    sources: ['rgb-osc', 'sync-osc', 'ramps', 'slit-scan', 'interference'],
    layerFx: ['fx-rutt', 'fx-crt-screen', 'fx-scanlines', 'fx-colorizer'],
    blends: ['add', 'screen'], layers: [2, 3], drift: 0.2, coalesce: 0.4,
    finalizer: { grain: 0.12, character: 2 }
  }),
  mk({
    id: 'scan-processor', name: 'Scan Processor', family: 'Analog Video Synthesis',
    loops: ['scan-relief'],
    blurb: 'Voltage ramps coloured by a CV colorizer and pushed into relief.',
    world: 'parametric',
    palette: [K, [0.4, 0.1, 0.5, 1], [1.0, 0.5, 0.1, 1], [0.9, 0.95, 0.4, 1]],
    sources: ['ramps', 'sync-osc', 'differential', 'column-scan', 'slit-scan'],
    layerFx: ['fx-colorizer', 'fx-rutt', 'fx-posterize', 'fx-wavefold'],
    blends: ['screen', 'add'], gestureTexture: 0.35, coalesce: 0.4
  }),
  mk({
    id: 'noise-matte', name: 'Noise Matte', family: 'Analog Video Synthesis',
    blurb: 'Raw noise shaped into mattes : banded, cracked and keyed, colored by a voltage colorizer and stacked.',
    world: 'parametric',
    palette: [K, [0.16, 0.16, 0.2, 1], [0.6, 0.62, 0.7, 1], [0.92, 0.9, 0.84, 1]],
    sources: ['noise', 'ramps'],
    stack: [['noise'], ['noise', 'ramps']],
    presets: { noise: ['Soft hills', 'Bands', 'Two tone', 'Cracks', 'Ridges', 'Key mask', 'Cells'] },
    layerFx: ['fx-colorizer', 'fx-posterize', 'fx-grade'],
    blends: ['multiply', 'difference', 'screen', 'overlay'], layers: [2, 3], useB: 0.2, feedback: 0.1, drift: 0.2,
    motion: { skip: '^(kind|seed|steps|focus)$' }
  }),
  mk({
    id: 'wobbulator', name: 'Wobbulator', family: 'Analog Video Synthesis',
    loops: ['melt', 'swirl'],
    blurb: 'One oscillator folded back through a wandering feedback loop.',
    world: 'musical',
    palette: [K, [0.1, 0.2, 0.45, 1], [0.7, 0.85, 1.0, 1]],
    sources: ['sync-osc', 'rgb-osc', 'slit-scan'],
    layerFx: ['fx-rgb-shift', 'fx-distort', 'fx-colorizer'],
    nativeNodes: ['node-feedback'], blends: ['add', 'screen'], feedback: 0.6, drift: 0.35
  }),
  mk({
    id: 'phosphor-burn', name: 'Phosphor Burn', family: 'Analog Video Synthesis',
    loops: ['rise', 'echo-key'],
    blurb: 'Amber afterglow burnt into the tube : oscillators + phosphene + trails.',
    world: 'sublimated',
    palette: [K, [0.35, 0.18, 0.02, 1], [1.0, 0.7, 0.2, 1]],
    sources: ['rgb-osc', 'organic', 'sync-osc'],
    layerFx: ['fx-phosphene', 'fx-light-trails', 'fx-scanlines'],
    blends: ['screen', 'lighten'], feedback: 0.4, density: 0.4, drift: 0.25
  }),
  mk({
    id: 'raw-feedback', name: 'Raw Feedback', family: 'Analog Video Synthesis',
    loops: ['spiral', 'tunnel', 'swirl', 'xor-bloom'],
    blurb: 'A camera pointed at its own monitor : the feedback engine at the edge of chaos.',
    world: 'synthetic',
    palette: [K, [0.06, 0.14, 0.16, 1], [0.55, 0.75, 0.72, 1]],
    sources: ['organic', 'solid-color', 'dye-field', 'congeal'],
    layerFx: ['fx-grade'],
    nativeNodes: ['node-feedback'], blends: ['screen', 'add'], feedback: 0.7,
    layers: [1, 2], drift: 0.4, coalesce: 0.55
  }),

  // ── Glitch / Datamosh ─────────────────────────────────────────────────
  mk({
    id: 'datamosh', name: 'Datamosh', family: 'Glitch / Datamosh',
    blurb: 'Macroblocks smear and bit-crush : the classic p-frame bloom, matte.',
    world: 'parametric',
    palette: [K, [0.2, 0.05, 0.28, 1], [0.85, 0.3, 0.45, 1], [0.9, 0.9, 0.85, 1]],
    sources: ['slabs', 'drift-field', 'grid-drift'],
    layerFx: ['fx-mosh-blocks', 'fx-byte-corrupt', 'fx-slice-shuffle', 'fx-pixelate'],
    blends: ['difference', 'screen'], gestureTexture: 0.65, coalesce: 0.3, density: 0.6
  }),
  mk({
    id: 'signal-loss', name: 'Signal Loss', family: 'Glitch / Datamosh',
    loops: ['tear-drift', 'band-slip'],
    blurb: 'The picture climbs, catches and tears : sync roll + tracking + line holds.',
    world: 'incongruent',
    palette: [K, [0.12, 0.14, 0.16, 1], [0.75, 0.78, 0.72, 1]],
    sources: ['column-scan', 'slabs', 'contour'],
    layerFx: ['fx-sync-loss', 'fx-tracking', 'fx-row-echo', 'fx-scanlines'],
    blends: ['screen', 'lighten'], coalesce: 0.35, drift: 0.3,
    nativeNodes: ['node-faultline']
  }),
  mk({
    id: 'compression-ghost', name: 'Compression Ghost', family: 'Glitch / Datamosh',
    blurb: 'Structure haunted by its own edges : DCT ringing, byte crush, blocks.',
    world: 'parametric',
    palette: [K, [0.14, 0.16, 0.2, 1], [0.7, 0.72, 0.78, 1]],
    sources: ['contour', 'interference', 'grid-drift'],
    layerFx: ['fx-ringing', 'fx-byte-corrupt', 'fx-pixelate', 'fx-posterize'],
    blends: ['screen', 'difference'], gestureTexture: 0.6
  }),
  mk({
    id: 'kernel-panic', name: 'Kernel Panic', family: 'Glitch / Datamosh',
    blurb: 'Hard, high-contrast data damage : corruption + mosh + stutter.',
    world: 'incongruent',
    palette: [INK, [0.9, 0.1, 0.1, 1], [0.95, 0.95, 0.95, 1]],
    sources: ['shapes', 'slabs', 'op-art'],
    layerFx: ['fx-byte-corrupt', 'fx-mosh-blocks', 'fx-stutter', 'fx-threshold'],
    blends: ['difference', 'exclusion'], gestureTexture: 0.7, coalesce: 0.25, flow: 0.3, density: 0.5,
    nativeNodes: ['node-decimate']
  }),
  mk({
    id: 'dropout', name: 'Dropout', family: 'Glitch / Datamosh',
    loops: ['band-slip', 'tear-drift'],
    blurb: 'A worn tape dub : generation-loss chroma bleed, jitter and dropout lines.',
    world: 'presse',
    palette: [K, [0.28, 0.2, 0.12, 1], [0.82, 0.72, 0.55, 1]],
    sources: ['organic', 'drift-field', 'swell'],
    layerFx: ['fx-decay', 'fx-tracking', 'fx-grain', 'fx-granular'],
    blends: ['screen', 'lighten'], coalesce: 0.45, drift: 0.3
  }),
  mk({
    id: 'p-frame', name: 'P-Frame', family: 'Glitch / Datamosh',
    blurb: 'The real codec mosh : motion smears forward, I-frames bloom and reset.',
    world: 'parametric',
    palette: [K, [0.18, 0.06, 0.26, 1], [0.85, 0.35, 0.5, 1], [0.9, 0.9, 0.85, 1]],
    sources: ['drift-field', 'slabs', 'grid-drift'],
    layerFx: ['fx-pixelate'],
    nativeNodes: ['node-datamosh'], nativeChance: 0.9,
    blends: ['screen', 'difference'], gestureTexture: 0.6, coalesce: 0.3, density: 0.6
  }),
  mk({
    id: 'slit-scan', name: 'Slit-Scan', family: 'Glitch / Datamosh',
    transition: { kind: 'scan', angle: 0, soft: 0.4, rough: 0.5 },
    blurb: 'A moving read-head smears time along one axis : the scanner’s streak.',
    world: 'synthetic',
    palette: [K, [0.1, 0.14, 0.2, 1], [0.68, 0.78, 0.82, 1]],
    sources: ['column-scan', 'contour', 'drift-field'],
    layerFx: ['fx-scanlines', 'fx-slit-buffer'],
    nativeNodes: ['node-scanner'], nativeChance: 0.9,
    blends: ['screen', 'lighten'], drift: 0.35, coalesce: 0.3
  }),
  mk({
    id: 'cut-up', name: 'Cut-Up', family: 'Glitch / Datamosh',
    loops: ['torn-echo', 'bar-grab', 'beat-stutter'],
    blurb: 'The frame diced into cells that jump and re-shuffle on the beat : a live collage.',
    world: 'incongruent',
    palette: [INK, [0.14, 0.16, 0.2, 1], [0.9, 0.9, 0.88, 1]],
    sources: ['slabs', 'shapes', 'op-art'],
    layerFx: ['fx-slice-shuffle', 'fx-threshold'],
    nativeNodes: ['node-autocutter'], nativeChance: 0.9,
    blends: ['difference', 'exclusion'], gestureTexture: 0.6, coalesce: 0.25
  }),
  mk({
    id: 'chronoscan', name: 'Chronoscan', family: 'Glitch / Datamosh',
    blurb: 'Every pixel reads from its own moment : the picture drips through a time-map.',
    world: 'synthetic',
    palette: [K, [0.12, 0.1, 0.2, 1], [0.7, 0.72, 0.85, 1]],
    sources: ['interference', 'contour', 'organic'],
    layerFx: ['fx-wide-time', 'fx-slit-buffer'],
    nativeNodes: ['node-chronoscan'], nativeChance: 0.9,
    blends: ['screen', 'add'], drift: 0.4, coalesce: 0.3
  }),
  mk({
    id: 'glitched-memory', name: 'Glitched Memory', family: 'Glitch / Datamosh',
    blurb: 'Time smeared and broken inside its own memory : trails dragged, torn and crushed, then glitched again on the way out.',
    world: 'parametric',
    palette: [K, [0.16, 0.08, 0.24, 1], [0.78, 0.36, 0.42, 1], [0.92, 0.9, 0.84, 1]],
    sources: ['murmuration', 'particle-drift', 'drift-field', 'slabs', 'filaments', 'shapes'],
    layerFx: ['fx-grade', 'fx-chroma-shift', 'fx-posterize'],
    stackFx: [['fx-time-glitch'], ['fx-time-glitch']],
    presets: { 'fx-time-glitch': ['Lit memory', 'Smeared memory', 'Light painting gone wrong', 'Codec rot', 'Torn tape', 'Breathing outward'] },
    blends: ['screen', 'lighten', 'difference'], layers: [1, 2], useB: 0.15, feedback: 0, gestureTexture: 0.6, coalesce: 0.3,
    motion: { ...STEPPED, skip: '^(sync|blocks|audio|mode)$' }
  }),
  mk({
    id: 'broken-glass', name: 'Broken Glass', family: 'Glitch / Datamosh',
    transition: { kind: 'crumble', angle: -90, soft: 0.3, rough: 0.8 },
    blurb: 'A pane over the picture, hit again and again : cracks race out, the shards tilt into the light, fall or heal.',
    world: 'synthetic',
    palette: [K, [0.12, 0.14, 0.18, 1], [0.6, 0.66, 0.72, 1], [0.94, 0.94, 0.92, 1]],
    sources: ['organic', 'op-art', 'congeal', 'interference', 'dye-field'],
    stack: [['dye-field', 'drift-field', 'swell', 'membrane'], ['organic', 'op-art', 'congeal', 'interference', 'slabs']],
    stackFx: [[], ['fx-break']],
    presets: { 'fx-break': ['Pane', 'Falling glass', 'Drifting shards', 'Every bar', 'Heavy stone', 'Ice', 'Smash on the half note'] },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, coalesce: 0.35,
    motion: { mods: [1, 2], skip: '^(every|sync|after|shards|rings|time|hitX|hitY|scatter)$' }
  }),

  mk({
    id: 'glitch-loop', name: 'Glitch Loop', family: 'Glitch / Datamosh',
    blurb: 'The damage goes round the loop : tears, slips, sorted drips and frozen bands that every pass remembers and smears further.',
    world: 'synthetic',
    // (a lifted middle : on Incongruent and a dark second stop, two draws in three sat at 0.09)
    palette: [K, [0.24, 0.2, 0.28, 1], [0.86, 0.52, 0.4, 1], [0.92, 0.9, 0.84, 1]],
    // (full-frame sources : the loop has something to tear everywhere)
    sources: ['swell', 'drift-field', 'dye-field', 'congeal'],
    loops: ['tear-drift', 'band-slip', 'sort-drip', 'freeze-bands', 'slice-drag', 'torn-echo', 'beat-stutter', 'step-spiral'],
    loopChance: 1,
    layerFx: ['fx-chroma-shift', 'fx-scanlines'],
    blends: ['screen', 'lighten'], feedback: 1, layers: [1, 2], gestureTexture: 0.6, coalesce: 0.35, drift: 0.3
  }),

  // ── Cameraless / Direct Film ──────────────────────────────────────────
  mk({
    id: 'hand-painted', name: 'Hand-Painted', family: 'Cameraless / Direct Film',
    blurb: 'Dye painted straight onto the emulsion : subtractive pigment, boiling.',
    world: 'peint',
    palette: [K, [0.5, 0.1, 0.35, 1], [0.1, 0.4, 0.55, 1], [0.9, 0.85, 0.5, 1]],
    sources: ['dye-field', 'organic', 'membrane'],
    layerFx: ['fx-grain', 'fx-hue-rotate', 'fx-wide-time', 'fx-abstraction', 'fx-painted-frames'],
    blends: ['multiply', 'screen', 'darken'], density: 0.6, gestureTexture: 0.6, drift: 0.25,
    finalizer: { grain: 0.18, character: 1 },
    nativeNodes: ['node-toile', 'node-lookup']
  }),
  mk({
    id: 'dyed-film', name: 'Dyed Film', family: 'Cameraless / Direct Film',
    blurb: 'A new painting on every frame : pools of dye with dried rims and dust, shimmering over the picture.',
    world: 'peint',
    palette: [K, [0.55, 0.12, 0.08, 1], [0.85, 0.6, 0.2, 1], [0.15, 0.3, 0.5, 1]],
    sources: ['dye-field', 'organic', 'swell', 'shapes', 'slabs'],
    layerFx: ['fx-grain', 'fx-grade'],
    stackFx: [['fx-painted-frames']],
    presets: { 'fx-painted-frames': ['Honey and blood', 'A veil', 'Cobalt and moss', 'Boiling', "The picture's own", 'Mirror roll', 'Eyes closed', 'Pressed leaves'] },
    blends: ['screen', 'normal', 'multiply'], layers: [1, 2], feedback: 0,
    finalizer: { grain: 0.15, character: 1 },
    motion: { skip: '^(dyes|leader|stepPrint|seed|brushX|brushY)$' }
  }),
  mk({
    id: 'thick-paint', name: 'Thick Paint', family: 'Cameraless / Direct Film',
    blurb: 'Paint laid thick on the film, a new painting each drawing, the projector light glowing through it.',
    world: 'peint',
    palette: [K, [0.78, 0.08, 0.04, 1], [0.96, 0.45, 0.06, 1], [0.98, 0.82, 0.25, 1]],
    sources: ['thick-paint'],
    stack: [['thick-paint'], ['thick-paint', 'dye-field']],
    presets: { 'thick-paint': ['Fire through the film', 'Galaxy', 'Night glaze', 'Body glyphs', 'Scope, squeezed', 'One color, wet', 'Under the microscope'] },
    layerFx: ['fx-grain', 'fx-grade'],
    blends: ['normal', 'screen'], layers: [1, 2], useB: 0.2, feedback: 0,
    finalizer: { grain: 0.14, character: 1 },
    motion: { skip: '^(paints|format|light|seed|magnify|strokes)$' }
  }),
  mk({
    id: 'paint-in-light', name: 'Paint in the Light', family: 'Cameraless / Direct Film',
    blurb: 'The same thick paint lit from the side : ridges, bristle grooves and wet gloss, the light wandering over them.',
    world: 'peint',
    palette: [K, [0.25, 0.05, 0.18, 1], [0.15, 0.32, 0.85, 1], [0.92, 0.95, 1, 1]],
    sources: ['thick-paint'],
    stack: [['thick-paint']],
    presets: { 'thick-paint': ['Raking light', 'Knife work', 'Large film, rephotographed', 'Galaxy', 'Sounding'] },
    layerFx: ['fx-grade', 'fx-grain'],
    blends: ['normal', 'screen', 'lighten'], layers: [1, 2], useB: 0.15, feedback: 0,
    finalizer: { grain: 0.1, character: 1 },
    motion: { skip: '^(paints|format|light|seed|magnify|strokes)$' }
  }),
  mk({
    id: 'fingernail-film', name: 'Fingernail Film', family: 'Cameraless / Direct Film',
    blurb: 'Marks gouged into black film with a fingernail and spit, printed twice, gathering where your hand is.',
    world: 'griffe',
    palette: [INK, [0.9, 0.93, 0.97, 1]],
    sources: ['fingernail'],
    stack: [['fingernail'], ['fingernail', 'direct-marks']],
    presets: { fingernail: ['Black, printed twice', 'Worked strip', 'One gesture', 'Spit and smear', 'Twice, then once', 'Faint and few'] },
    layerFx: ['fx-grain', 'fx-aperture'],
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.1, feedback: 0.15,
    finalizer: { grain: 0.16, character: 1 },
    motion: { skip: '^(printed|emulsion|seed|handX|handY)$' }
  }),
  mk({
    id: 'dots-of-light', name: 'Dots of Light', family: 'Cameraless / Direct Film',
    blurb: 'Dots of light out of focus swelling and shrinking at the edges of a dark frame, stepped like projected film.',
    world: 'sublimated',
    palette: [INK, [1, 0.55, 0.15, 1], [1, 0.3, 0.4, 1]],
    sources: ['light-dots'],
    stack: [['light-dots'], ['light-dots']],
    presets: { 'light-dots': ['At the edges', 'Swelling and shrinking', '18 frames a second', 'Six blades', 'Five blades, warm', "Cat's eye", 'Onion rings', 'Quiet', 'Pin-points'] },
    layerFx: ['fx-grain'],
    blends: ['screen', 'add', 'lighten'], layers: [1, 2], useB: 0.1, feedback: 0.1,
    finalizer: { grain: 0.1, character: 1 },
    motion: { skip: '^(frames|aperture|colors|seed|speed)$' }
  }),
  mk({
    id: 'the-pictures-lights', name: "The Picture's Lights", family: 'Cameraless / Direct Film',
    blurb: 'The highlights of a picture below turned into dots of light out of focus, the picture itself only a glimmer behind them.',
    world: 'sublimated',
    palette: [K, [1, 0.8, 0.5, 1]],
    sources: ['light-dots'],
    // the picture below, seen through its lights
    stack: [['dye-field', 'organic', 'thick-paint', 'swell'], ['light-dots']],
    muted: [0],
    reads: { 'light-dots': 0 },
    presets: { 'light-dots': ["The picture's lights"] },
    pickInputs: { 'light-dots': { colors: [5], behind: [0.1, 0.25, 0.4], edge: [0.1, 0.25], dots: [0.8, 0.95] } },
    layerFx: ['fx-grain'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0,
    finalizer: { grain: 0.1, character: 1 },
    motion: { skip: '^(frames|aperture|colors|seed|paints|format|light|magnify)$' }
  }),
  mk({
    id: 'scratched-words', name: 'Scratched Words', family: 'Cameraless / Direct Film',
    blurb: 'Words scratched into black film with a pin, written again on every drawing so they boil, over marks gouged beside them.',
    world: 'griffe',
    palette: [INK, [0.95, 0.93, 0.88, 1]],
    sources: ['gen-scratchwords'],
    stack: [['gen-scratchwords'], ['fingernail', 'direct-marks']],
    bgSources: ['fingernail', 'direct-marks'],
    words: ['LOOK', 'AGAIN', 'SEE', 'LIGHT', 'HERE', 'NOW', 'STILL', 'BREATHE', 'EYE', 'AFTER'],
    presets: { 'gen-scratchwords': ['Black leader, white words', 'Boiling', 'Word by word', 'Writing itself', 'Down the strip', 'Faint and broken', 'Serif, slow'], fingernail: ['Faint and few', 'Black, printed twice'] },
    layerFx: ['fx-grain', 'fx-aperture'],
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.1, feedback: 0.1,
    finalizer: { grain: 0.16, character: 1 },
    motion: { skip: '^(show|place|ground|hand|seed|printed|emulsion|handX|handY)$' }
  }),
  mk({
    id: 'words-in-the-picture', name: 'Words in the Picture', family: 'Cameraless / Direct Film',
    blurb: 'Words scratched through a darkened picture below them, the lines cutting down to the light.',
    world: 'griffe',
    palette: [K, [0.95, 0.78, 0.15, 1], [0.15, 0.75, 0.85, 1], [0.95, 0.93, 0.88, 1]],
    sources: ['gen-scratchwords'],
    // the picture below, seen only darkened and scratched through
    stack: [['dye-field', 'thick-paint', 'organic'], ['gen-scratchwords']],
    muted: [0],
    reads: { 'gen-scratchwords': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    words: ['HERE', 'THERE', 'NOW', 'AFTER', 'LOOK', 'WHAT', 'REMAINS', 'LIGHT'],
    presets: { 'gen-scratchwords': ['Into the picture'] },
    pickInputs: { 'gen-scratchwords': { ground: [3], cover: [0.45, 0.6, 0.75], depth: [0.4, 0.8, 1] } },
    layerFx: ['fx-grain'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0,
    finalizer: { grain: 0.12, character: 1 },
    motion: { skip: '^(show|place|ground|hand|seed|paints|format|light|magnify)$' }
  }),
  mk({
    id: 'scratched-stock', name: 'Scratched Stock', family: 'Cameraless / Direct Film',
    blurb: 'Color film scratched down through its layers : yellow, cyan and clear lines building up on a dark strip.',
    world: 'griffe',
    palette: [K, [0.95, 0.78, 0.15, 1], [0.15, 0.75, 0.85, 1]],
    sources: ['fingernail'],
    stack: [['fingernail']],
    presets: { fingernail: ['Color stock', 'On the beat', 'Long arcs', 'Fast jabs'] },
    pickInputs: { fingernail: { emulsion: [2] } },
    layerFx: ['fx-grain', 'fx-grade'],
    blends: ['screen', 'add'], layers: [1, 2], useB: 0.1, feedback: 0.2,
    finalizer: { grain: 0.14, character: 1 },
    motion: { skip: '^(printed|emulsion|seed|handX|handY)$' }
  }),
  mk({
    id: 'scratch-film', name: 'Scratch Film', family: 'Cameraless / Direct Film',
    blurb: 'Ink and scratches on black leader : hard-edged marks on the beat.',
    world: 'griffe',
    palette: [INK, [0.9, 0.9, 0.86, 1]],
    sources: ['direct-marks', 'shapes'],
    layerFx: ['fx-grain', 'fx-decay', 'fx-streak', 'fx-aperture', 'fx-triangle-flicker'],
    blends: ['screen', 'lighten', 'lumakey'], useB: 0.15, coalesce: 0.3
  }),
  mk({
    id: 'emulsion', name: 'Emulsion', family: 'Cameraless / Direct Film',
    blurb: 'Warm film stock : clumped photochemical grain over drifting dye.',
    world: 'peint',
    palette: [K, [0.3, 0.14, 0.06, 1], [0.9, 0.78, 0.55, 1]],
    sources: ['dye-field', 'organic', 'swell'],
    layerFx: ['fx-grain', 'fx-light-trails', 'fx-grade', 'fx-solarize', 'fx-aperture'],
    blends: ['screen', 'lighten'], feedback: 0.3, drift: 0.3,
    finalizer: { grain: 0.2, grainSize: 2, character: 0 }
  }),
  mk({
    id: 'frame-by-frame', name: 'Frame by Frame', family: 'Cameraless / Direct Film',
    blurb: 'Stop-motion animation : marks that jump on a drawn cadence.',
    world: 'griffe',
    palette: [INK, [0.85, 0.2, 0.15, 1], [0.92, 0.9, 0.82, 1]],
    sources: ['direct-marks', 'shapes', 'op-art'],
    layerFx: ['fx-grain', 'fx-stutter', 'fx-aperture', 'fx-triangle-flicker'],
    blends: ['screen', 'difference'], coalesce: 0.3,
    nativeNodes: ['node-decimate']
  }),
  mk({
    id: 'boiling-line', name: 'Boiling Line', family: 'Cameraless / Direct Film',
    blurb: 'A trembling hand-drawn line : marks that boil and smear over time.',
    world: 'peint',
    palette: [K, [0.1, 0.35, 0.4, 1], [0.85, 0.88, 0.8, 1]],
    sources: ['direct-marks', 'filaments', 'contour'],
    layerFx: ['fx-wide-time', 'fx-displace', 'fx-grain', 'fx-force-lines'],
    blends: ['screen', 'lighten'], drift: 0.4, gestureTexture: 0.6,
    nativeNodes: ['node-toile']
  }),

  // ── Optical / Op-Art ──────────────────────────────────────────────────
  mk({
    id: 'moire', name: 'Moiré', family: 'Optical / Op-Art',
    blurb: 'Two line fields beating : black-and-white vibration, matte not op-art soup.',
    world: 'parametric',
    palette: [INK, WHITE],
    sources: ['interference', 'op-art', 'differential'],
    layerFx: ['fx-sharpen', 'fx-posterize'],
    blends: ['difference', 'screen', 'weave', 'lightercolor'], useB: 0.4, gestureTexture: 0.55, coalesce: 0.35,
    nativeNodes: ['node-remap'], mixBlends: ['difference', 'weave']
  }),
  mk({
    id: 'op-field', name: 'Op Field', family: 'Optical / Op-Art',
    blurb: 'Hard monochrome geometry with illusory motion.',
    world: 'parametric',
    palette: [INK, [0.95, 0.93, 0.88, 1]],
    sources: ['op-art', 'grid-drift', 'shapes', 'ten-print'],
    layerFx: ['fx-fold', 'fx-sharpen', 'fx-edge', 'fx-motif'],
    blends: ['difference', 'screen', 'lightercolor'], useB: 0.3, gestureTexture: 0.5
  }),
  mk({
    id: 'anaglyph', name: 'Anaglyph', family: 'Optical / Op-Art',
    blurb: 'Red/cyan depth : optical rain shattered off a stereoscopic membrane.',
    world: 'incongruent',
    palette: [K, [0.8, 0.1, 0.15, 1], [0.1, 0.7, 0.75, 1]],
    sources: ['op-art', 'interference', 'differential'],
    layerFx: ['fx-optical-rain', 'fx-rgb-shift', 'fx-edge'],
    blends: ['screen', 'add'], gestureTexture: 0.55, drift: 0.2
  }),
  mk({
    id: 'standing-wave', name: 'Standing Wave', family: 'Optical / Op-Art',
    blurb: 'Nested rhythms beating in and out of phase : pulsing topographic bands.',
    world: 'musical',
    palette: [K, [0.1, 0.25, 0.4, 1], [0.7, 0.85, 0.95, 1]],
    sources: ['differential', 'contour', 'interference'],
    layerFx: ['fx-posterize', 'fx-sharpen', 'fx-hue-rotate', 'fx-force-lines'],
    blends: ['screen', 'add'], gestureTexture: 0.45
  }),
  mk({
    id: 'herringbone', name: 'Herringbone', family: 'Optical / Op-Art',
    blurb: 'Tight woven grays haunted by ringing echoes.',
    world: 'parametric',
    palette: [INK, [0.2, 0.2, 0.22, 1], [0.8, 0.8, 0.78, 1]],
    sources: ['op-art', 'interference'],
    layerFx: ['fx-ringing', 'fx-sharpen', 'fx-posterize'],
    blends: ['difference', 'overlay', 'weave'], useB: 0.35,
    mixBlends: ['weave', 'difference']
  }),
  mk({
    id: 'endless-spiral', name: 'Endless Spiral', family: 'Optical / Op-Art',
    transition: { kind: 'turn', angle: 0, soft: 0.6, rough: 0.45 },
    blurb: 'A pattern wound into itself forever : a spiral of the whole frame, flying inward without end.',
    world: 'parametric',
    palette: [INK, [0.18, 0.18, 0.2, 1], [0.84, 0.82, 0.78, 1]],
    sources: ['op-art', 'interference', 'shapes', 'ten-print', 'slabs'],
    layerFx: ['fx-posterize', 'fx-grade'],
    stackFx: [['fx-droste']],
    presets: { 'fx-droste': ['Spiral', 'Two strands', 'Nested frames', 'Round window', 'Framed', 'Wound backward'] },
    blends: ['difference', 'screen'], layers: [1, 1], useB: 0.25, feedback: 0,
    motion: { skip: '^(strands|arms|shape|cx|cy)$' }
  }),

  // ── Organic / Reaction-Diffusion ──────────────────────────────────────
  mk({
    id: 'critters', name: 'Critters', family: 'Organic / Reaction-Diffusion',
    blurb: 'Gray-Scott spots split and crawl : matte biological texture.',
    world: 'sublimated',
    palette: [K, [0.06, 0.2, 0.18, 1], [0.7, 0.85, 0.7, 1]],
    sources: ['reaction', 'membrane', 'mycelium'],
    layerFx: ['fx-sharpen', 'fx-hue-rotate', 'fx-grade'],
    blends: ['screen', 'lighten', 'consume'], density: 0.6, coalesce: 0.6, drift: 0.2,
    nativeNodes: ['node-gooey'], mixBlends: ['consume', 'screen']
  }),
  mk({
    id: 'mycelial', name: 'Mycelial', family: 'Organic / Reaction-Diffusion',
    blurb: 'A hair-thin branching network growing and dissolving.',
    world: 'musical',
    palette: [K, [0.24, 0.16, 0.08, 1], [0.85, 0.8, 0.62, 1]],
    sources: ['mycelium', 'filaments', 'erosion'],
    layerFx: ['fx-sharpen', 'fx-edge', 'fx-grain'],
    blends: ['screen', 'lighten'], density: 0.55, drift: 0.25
  }),
  mk({
    id: 'murmuration', name: 'Murmuration', family: 'Organic / Reaction-Diffusion',
    blurb: 'A flock of dots steered by one turning wind : density waves over black.',
    world: 'musical',
    palette: [K, [0.1, 0.12, 0.2, 1], [0.75, 0.78, 0.85, 1]],
    sources: ['murmuration', 'particle-drift', 'ash'],
    // the drifting points and the ash sometimes turn organic : drops, seeds, torn flecks
    pickInputs: {
      'particle-drift': { irregular: [0, 0.35, 0.6, 0.8], evolve: [0.15, 0.3] },
      ash: { irregular: [0, 0.35, 0.6], evolve: [0.2, 0.35] }
    },
    layerFx: ['fx-light-trails', 'fx-streak', 'fx-difference-bloom'],
    blends: ['screen', 'add'], density: 0.55, feedback: 0.3, drift: 0.25,
    nativeNodes: ['node-ibfv', 'node-gooey', 'node-convolve']
  }),
  mk({
    id: 'tide', name: 'Tide', family: 'Organic / Reaction-Diffusion',
    blurb: 'Cold open water : wave trains beating, dye pooling, smeared over time.',
    world: 'sublimated',
    palette: [K, [0.05, 0.16, 0.24, 1], [0.6, 0.78, 0.82, 1]],
    sources: ['swell', 'dye-field', 'membrane'],
    layerFx: ['fx-wide-time', 'fx-grade', 'fx-hue-rotate'],
    blends: ['screen', 'lighten'], feedback: 0.4, drift: 0.35, density: 0.45,
    nativeNodes: ['node-ibfv']
  }),
  mk({
    id: 'ember', name: 'Ember', family: 'Organic / Reaction-Diffusion',
    blurb: 'Turbulent flames licking upward through an ember→orange ramp.',
    world: 'sublimated',
    palette: [K, [0.4, 0.08, 0.02, 1], [1.0, 0.55, 0.12, 1], [1.0, 0.9, 0.5, 1]],
    sources: ['organic', 'erosion', 'dye-field'],
    layerFx: ['fx-light-trails', 'fx-grain', 'fx-grade'],
    blends: ['screen', 'lighten'], feedback: 0.45, density: 0.4, drift: 0.3
  }),
  // The field effects : the picture grows the pattern, the water carries the picture.
  mk({
    id: 'grown-over', name: 'Grown Over', family: 'Organic / Reaction-Diffusion',
    blurb: 'A moving picture overgrown by reaction-diffusion : its darks and lights grow their own patterns, out of its edges, along its motion.',
    world: 'sublimated',
    palette: [K, [0.12, 0.14, 0.1, 1], [0.78, 0.8, 0.7, 1]],
    sources: ['organic', 'swell', 'dye-field', 'congeal', 'op-art', 'shapes'],
    stackFx: [['node-reaction']],
    presets: { 'node-reaction': ['Grown through', 'Edges grow', 'Carved', 'Warm and cool', 'Motion bloom'] },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.25, feedback: 0, density: 0.55, coalesce: 0.55, drift: 0.2,
    vibe: { mixSrc: 1 },
    motion: { skip: '^(look|steer|plantFrom|scale|sharp)$' }
  }),
  mk({
    id: 'coral-print', name: 'Coral Print', family: 'Organic / Reaction-Diffusion',
    blurb: 'Coral, mazes and spots printed over the picture in bone or ink, where its lights and edges ask for them.',
    world: 'sublimated',
    palette: [K, [0.24, 0.18, 0.14, 1], [0.88, 0.82, 0.72, 1]],
    sources: ['organic', 'dye-field', 'swell', 'ground', 'membrane'],
    stackFx: [['node-reaction']],
    presets: { 'node-reaction': ['Coral print', 'Ink maze', 'Lights bloom', 'Spotted matte'] },
    layerFx: ['fx-grade', 'fx-grain'],
    blends: ['normal', 'screen'], layers: [1, 2], useB: 0.2, feedback: 0, density: 0.5, drift: 0.15,
    vibe: { mixSrc: 1 },
    motion: { skip: '^(look|steer|plantFrom|scale|sharp)$' }
  }),
  mk({
    id: 'ink-current', name: 'Ink Current', family: 'Organic / Reaction-Diffusion',
    blurb: 'The picture poured into moving water : stirred where it moves, curled and marbled by a current of its own.',
    world: 'sublimated',
    palette: [K, [0.08, 0.12, 0.18, 1], [0.7, 0.76, 0.8, 1]],
    sources: ['op-art', 'shapes', 'organic', 'ten-print', 'congeal', 'interference'],
    stackFx: [['node-fluid']],
    presets: { 'node-fluid': ['Marbled', 'Stirred', 'Fine curls', 'Broad tide', 'Storm'] },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten', 'normal'], layers: [1, 2], useB: 0.2, feedback: 0, density: 0.5, drift: 0.25,
    vibe: { mixSrc: 1 },
    motion: { skip: '^(detail)$' }
  }),
  mk({
    id: 'rising-smoke', name: 'Rising Smoke', family: 'Organic / Reaction-Diffusion',
    blurb: 'Light that rises as smoke : the bright parts of the picture lift, curl and thin out, the dark ones settle.',
    world: 'sublimated',
    palette: [K, [0.14, 0.12, 0.12, 1], [0.82, 0.78, 0.74, 1]],
    sources: ['particle-drift', 'ash', 'filaments', 'shapes', 'organic'],
    stackFx: [['node-fluid']],
    presets: { 'node-fluid': ['Smoke rise', 'Sinking ink', 'Slow syrup'] },
    layerFx: ['fx-grade', 'fx-grain'],
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.15, feedback: 0, density: 0.45, drift: 0.3,
    vibe: { mixSrc: 1 },
    motion: { skip: '^(detail)$' }
  }),

  // Dividing Cells (engine/CellsSource.ts) : one mass alone on its dark ground (the Vibe at
  // source mix 1 keeps its palette; no haze : it veils the cells). The motion breathes the
  // forces and the light, never what re-seeds or re-deals the mass.
  mk({
    id: 'budding-mass', name: 'Budding Mass', family: 'Organic / Reaction-Diffusion',
    blurb: 'A ball of cells feeds on the light and buds toward it, splitting and folding until it is full, then starts again from a small seed.',
    world: 'parametric',
    palette: [K, [0.36, 0.12, 0.18, 1], [0.95, 0.75, 0.6, 1]],
    sources: ['gen-cells'],
    presets: { 'gen-cells': ['Budding toward the light', 'Moss bud', 'Bone sponge'] },
    pickInputs: { 'fx-grain': { character: [1], amount: [0.05, 0.08, 0.11], parasites: [0], chroma: [0] } },
    layerFx: ['fx-grain'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    bgOpacity: 0,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.12, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, skip: '^(form|feed|maxCells|cycle|hold|freeze|look|material|palette|colorBy|split|share|reach|jitter|flat|size|turn|zoom|hits|growth|bloom|haze|lift|brightness|contrast|gamma)$' }
  }),
  mk({
    id: 'coral-membrane', name: 'Coral Membrane', family: 'Organic / Reaction-Diffusion',
    blurb: 'One closed line of cells grows longer than its room and folds on itself like coral, flat as a drawing or ruffled into the depth.',
    world: 'parametric',
    palette: [K, [0.06, 0.3, 0.3, 1], [0.7, 0.92, 0.86, 1]],
    sources: ['gen-cells'],
    presets: { 'gen-cells': ['Coral membrane', 'Ruffled coral', 'Lilac x-ray line'] },
    pickInputs: { 'fx-grain': { character: [1], amount: [0.05, 0.08, 0.11], parasites: [0], chroma: [0] } },
    layerFx: ['fx-grain'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    bgOpacity: 0,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.12, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, skip: '^(form|feed|maxCells|cycle|hold|freeze|look|material|palette|colorBy|split|share|reach|jitter|flat|size|turn|zoom|hits|growth|bloom|haze|lift|brightness|contrast|gamma)$' }
  }),
  mk({
    id: 'brain-folds', name: 'Brain Folds', family: 'Organic / Reaction-Diffusion',
    blurb: 'Every cell fed alike : the growing sheet has nowhere to go but inward, and folds into a brain, a gut, an x-ray of tissue.',
    world: 'parametric',
    palette: [K, [0.3, 0.27, 0.24, 1], [0.95, 0.92, 0.86, 1]],
    sources: ['gen-cells'],
    presets: { 'gen-cells': ['Brain folds', 'Gut', 'X-ray tissue'] },
    pickInputs: { 'fx-grain': { character: [1], amount: [0.05, 0.08, 0.11], parasites: [0], chroma: [0] } },
    layerFx: ['fx-grain'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    bgOpacity: 0,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.12, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, skip: '^(form|feed|maxCells|cycle|hold|freeze|look|material|palette|colorBy|split|share|reach|jitter|flat|size|turn|zoom|hits|growth|bloom|haze|lift|brightness|contrast|gamma)$' }
  }),
  mk({
    id: 'grown-on-the-beat', name: 'Grown on the Beat', family: 'Organic / Reaction-Diffusion',
    blurb: 'A mass of cells that grows only while the sound plays : each hit feeds every cell at once and the mass throbs and buds in spurts.',
    world: 'parametric',
    palette: [K, [0.4, 0.1, 0.05, 1], [1, 0.8, 0.45, 1]],
    sources: ['gen-cells'],
    presets: { 'gen-cells': ['Ember on the beat'] },
    pickInputs: { 'fx-grain': { character: [1], amount: [0.05, 0.08, 0.11], parasites: [0], chroma: [0] }, 'gen-cells': { hits: [0.7, 0.9, 1], throb: [0.5, 0.7] } },
    layerFx: ['fx-grain'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    bgOpacity: 0,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.12, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, skip: '^(form|feed|maxCells|cycle|hold|freeze|look|material|palette|colorBy|split|share|reach|jitter|flat|size|turn|zoom|hits|growth|bloom|haze|lift|brightness|contrast|gamma)$' }
  }),

  // ── Data / Parametric ─────────────────────────────────────────────────
  mk({
    id: 'datastream', name: 'Datastream', family: 'Data / Parametric',
    blurb: 'The audio buffer read as a hard monochrome raster, crushed and pixelated.',
    world: 'parametric',
    palette: [INK, [0.7, 0.75, 0.8, 1]],
    sources: ['gen-parametric', 'slabs', 'column-scan'],
    bgSources: ['slabs', 'grid-drift', 'ramps'],
    layerFx: ['fx-pixelate', 'fx-posterize', 'fx-dither'],
    blends: ['screen', 'add'], gestureTexture: 0.4, coalesce: 0.3, tonicity: 0.4
  }),
  mk({
    id: 'spectrogram', name: 'Spectrogram', family: 'Data / Parametric',
    blurb: 'A scrolling spectral read under a scanline grille.',
    world: 'parametric',
    palette: [K, [0.15, 0.05, 0.35, 1], [0.9, 0.3, 0.4, 1], [0.95, 0.9, 0.5, 1]],
    sources: ['gen-parametric', 'slit-scan', 'column-scan'],
    bgSources: ['ramps', 'grid-drift'],
    layerFx: ['fx-scanlines', 'fx-colorizer', 'fx-posterize'],
    blends: ['screen', 'add'], tonicity: 0.5, coalesce: 0.4
  }),
  mk({
    id: 'test-pattern', name: 'Test Pattern', family: 'Data / Parametric',
    blurb: 'Calibration bars and shapes, dithered : the broadcast test card.',
    world: 'parametric',
    palette: [K, [0.85, 0.2, 0.2, 1], [0.2, 0.7, 0.8, 1], [0.92, 0.9, 0.85, 1]],
    sources: ['ramps', 'shapes', 'slabs'],
    layerFx: ['fx-dither', 'fx-posterize', 'fx-scanlines'],
    blends: ['normal', 'screen'], useB: 0.2, coalesce: 0.35, gestureTexture: 0.4,
    nativeNodes: ['node-matte'], nativeChance: 0.3
  }),
  mk({
    id: 'barcode', name: 'Barcode', family: 'Data / Parametric',
    blurb: 'Stark black-and-white bands, quantised and scanned.',
    world: 'parametric',
    palette: [INK, WHITE],
    sources: ['slabs', 'column-scan', 'grid-drift'],
    layerFx: ['fx-posterize', 'fx-threshold', 'fx-pixelate'],
    blends: ['screen', 'difference'], coalesce: 0.3, gestureTexture: 0.45, density: 0.6
  }),
  mk({
    id: 'raster-field', name: 'Raster Field', family: 'Data / Parametric',
    blurb: 'A cool data grid drifting under a raster read.',
    world: 'parametric',
    palette: [K, [0.06, 0.16, 0.22, 1], [0.55, 0.8, 0.85, 1]],
    sources: ['gen-parametric', 'grid-drift', 'drift-field'],
    bgSources: ['grid-drift', 'drift-field'],
    layerFx: ['fx-pixelate', 'fx-dither', 'fx-posterize'],
    blends: ['screen', 'add'], coalesce: 0.35, tonicity: 0.3
  }),

  // ── Feedback / Afterimage ─────────────────────────────────────────────
  mk({
    id: 'palinopsia', name: 'Palinopsia', family: 'Feedback / Afterimage',
    loops: ['melt', 'drip', 'rise'],
    blurb: 'The namesake : a bright stimulus burns a complementary ghost that lingers.',
    world: 'sublimated',
    palette: [K, [0.18, 0.05, 0.28, 1], [0.5, 0.85, 0.75, 1]],
    sources: ['organic', 'shapes', 'dye-field'],
    layerFx: ['fx-phosphene', 'fx-wide-time', 'fx-feedback-zoom', 'fx-difference-bloom'],
    nativeNodes: ['node-feedback'], blends: ['screen', 'lighten'], feedback: 0.5, drift: 0.35, density: 0.4
  }),
  mk({
    id: 'tunnel', name: 'Tunnel', family: 'Feedback / Afterimage',
    transition: { kind: 'zoom', soft: 0.6, rough: 0.5 },
    loops: ['tunnel', 'echo-key', 'rise', 'beat-echo'],
    blurb: 'A feedback tunnel that wanders off-centre : never a fixed mandala.',
    world: 'musical',
    palette: [K, [0.1, 0.14, 0.3, 1], [0.7, 0.8, 1.0, 1]],
    sources: ['shapes', 'op-art', 'organic'],
    layerFx: ['fx-feedback-zoom', 'fx-hue-rotate'],
    nativeNodes: ['node-feedback'], blends: ['screen', 'add'], feedback: 0.6, drift: 0.5, layers: [1, 2]
  }),
  mk({
    id: 'monitor-loop', name: 'Monitor Loop', family: 'Feedback / Afterimage',
    loops: ['spiral', 'tunnel', 'echo-key', 'swirl', 'rise', 'melt'], loopChance: 1,
    blurb: 'A camera at its own monitor with effects in the loop : each pass turns, shrinks or melts the last.',
    world: 'synthetic',
    palette: [K, [0.07, 0.1, 0.16, 1], [0.62, 0.72, 0.82, 1]],
    sources: ['organic', 'shapes', 'particle-drift', 'congeal', 'filaments'],
    layerFx: ['fx-grade', 'fx-sharpen'],
    blends: ['screen', 'lighten'], feedback: 1, layers: [1, 2], drift: 0.4, coalesce: 0.5
  }),
  mk({
    id: 'drapery', name: 'Drapery', family: 'Living Surfaces',
    blurb: 'A picture hung on cloth in a draft : curtains, banners and sheets that sway, crease and catch the light.',
    world: 'sublimated',
    palette: [K, [0.1, 0.08, 0.1, 1], [0.78, 0.7, 0.66, 1]],
    sources: ['organic', 'congeal', 'dye-field', 'filaments', 'shapes'],
    stackFx: [['node-drape']],
    presets: { 'node-drape': ['Curtain', 'Satin curtain', 'Black cloth', 'Banner', 'Bedsheet', 'Flag'] },
    pickInputs: { 'node-drape': { behind: [0], people: [0] } },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], useB: 0.3, feedback: 0, layers: [1, 1], drift: 0.3, coalesce: 0.5, bgOpacity: 0.6
  }),
  mk({
    id: 'contamination', name: 'Contamination', family: 'Living Surfaces',
    blurb: 'Something living, a growth, a coat, a sky, slowly covered by crude oil : it spills, spreads and smothers it, black and wet, a petrol rainbow at its edges. Click the preview to spill more.',
    world: 'sublimated',
    palette: [K, [0.12, 0.1, 0.07, 1], [0.86, 0.82, 0.72, 1]],
    sources: ['gen-veins', 'colony', 'gen-fur', 'cloud-study', 'gen-nca', 'organic'],
    stackFx: [['node-slick']],
    presets: { 'node-slick': ['Spill', 'Coated forest', 'Tide coming in', 'Running down', 'Recovery', 'Brown crude'] },
    pickInputs: { 'node-slick': { press: [0], motion: [0], audio: [0] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, drift: 0.2, density: 0.5,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0 },
    // (the slow motion may ride the coverage : the picture goes under and comes back)
    motion: { ...SLOW, skip: '^(mix|opacity|size|thickness|lightHeight)$' }
  }),
  mk({
    id: 'black-tide', name: 'Black Tide', family: 'Cinematic / Atmospheric',
    blurb: 'A coast under a low sun, a black slick spreading on the water and lapping at the shore; or a sky the oil creeps in on from an edge.',
    world: 'sublimated',
    palette: [K, [0.1, 0.11, 0.13, 1], [0.78, 0.8, 0.82, 1]],
    sources: ['gen-terrain', 'cloud-study', 'swell'],
    stack: [['gen-terrain', 'cloud-study', 'swell']],
    stackFx: [['node-slick']],
    presets: { 'gen-terrain': ['Oil on the lake', 'Black coast'], 'node-slick': ['Tide coming in', 'Black tide all round', 'Rainbow sheen only', 'Spill'] },
    pickInputs: { 'gen-terrain': { people: [0], fly: [0, 0.04, 0.08] }, 'node-slick': { press: [0], audio: [0], seep: [0, 0.2], tide: [0.3, 0.45, 0.6] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, drift: 0.15, density: 0.45,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0 },
    motion: { ...SLOW, skip: '^(mix|opacity|size|coverage|thickness|water|height|lens|tilt|camHeight|distance)$' }
  }),
  mk({
    id: 'crude-idol', name: 'Crude Idol', family: 'Objects',
    blurb: 'An object turning slowly, coated in crude : black and wet, the petrol rainbow where the coat thins, oil running down it.',
    world: 'parametric',
    palette: [K, [0.14, 0.12, 0.1, 1], [0.9, 0.86, 0.8, 1]],
    sources: ['gen-model'],
    stack: [['swell', 'dye-field', 'membrane', 'cloud-study'], ['gen-model']],
    presets: { 'gen-model': ['Crude knot', 'Half drowned', 'Dripping crude'] },
    pickInputs: { 'gen-model': { groundOp: [0], depthOut: [1], spin: [0.05, 0.08, 0.12], crude: [0.6, 0.8, 1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, drift: 0.15, density: 0.5,
    vibe: { mixSrc: 1 },
    // (no depth haze : its far side would wash the crude pale)
    context: { trails: 0, haze: 0, bloom: 0, depth: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(shape|style|material|matcap|segments|thickness|spinAxis|skinMode|skin|depthOut|hidden|facets|broken|breakOn|groundOp|ground|lineColor|fileColor|tile|lens|audio|bloom|lift|haze)$' }
  }),
  mk({
    id: 'pond', name: 'Pond', family: 'Living Surfaces',
    blurb: 'The picture under water : rain rings it, what moves in it stirs it, a hand trails through it.',
    world: 'sublimated',
    palette: [K, [0.06, 0.1, 0.12, 1], [0.62, 0.74, 0.76, 1]],
    sources: ['dye-field', 'organic', 'op-art', 'membrane', 'swell'],
    stackFx: [['node-ripple']],
    presets: { 'node-ripple': ['Pond', 'Downpour', 'Moving water', 'Bath', 'Ink water', 'Mercury pool', 'Boat wake'] },
    pickInputs: { 'node-ripple': { people: [0], audio: [0], refract: [0.6, 0.7, 0.8] } },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], useB: 0.3, feedback: 0, layers: [1, 1], drift: 0.3, coalesce: 0.5, bgOpacity: 0.6
  }),
  mk({
    id: 'a-hand-in-it', name: 'A Hand in It', family: 'Living Surfaces',
    blurb: 'An unseen hand moves through the picture : it drags it, rings it, swirls it, and the picture springs back behind it. Lay your own on the preview.',
    world: 'synthetic',
    palette: [K, [0.1, 0.09, 0.08, 1], [0.8, 0.74, 0.66, 1]],
    sources: ['op-art', 'organic', 'dye-field', 'ramps', 'congeal'],
    stackFx: [['node-touch']],
    presets: { 'node-touch': ['Ghost hand', 'Wake of rings', 'Drifting lens'] },
    pickInputs: { 'node-touch': { wander: [0.5, 0.7, 0.9], people: [0], audio: [0] } },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], useB: 0.25, feedback: 0, layers: [1, 1], drift: 0.25, coalesce: 0.5, bgOpacity: 0.6
  }),
  // Specimen : a sampled surface (its sample surfaces until you open your own scans).
  // Its picture fills the frame, so one layer, no Background (in group mode it would
  // tint the surface), the picture's own colors (mixSrc 1), no vignette (EVEN took
  // the dark corners out). The motion never sweeps what re-deals the patches or
  // jumps the window (fill, seed, travel, the picture, the drawing).
  mk({
    id: 'field-specimens', name: 'Field Specimens', family: 'Living Surfaces',
    blurb: 'Surfaces gathered outside, bark, gravel, cloth, wood, lava, played like samples : a window of each woven into soft patches or cut into grains, slowly flowing along its own grain. Open your own scans or photos in its row.',
    world: 'sublimated',
    palette: [K, [0.24, 0.2, 0.16, 1], [0.86, 0.8, 0.7, 1]],
    sources: ['gen-specimen'],
    stack: [['gen-specimen']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-specimen': ['Living wall', 'Grain cloud', 'Eddies', 'Slow river'] },
    // (the lit samples, woven or cut into grains : mirrored tiles read as a
    // kaleidoscope, the dark wood magnified as a brown blur; measured 12-05)
    pickInputs: { 'gen-specimen': { sample: [0, 1, 2, 3, 5, 7], fill: [0, 3, 3, 4], size: [0.15, 0.25, 0.35], relief: [0.2, 0.3, 0.45] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.2,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(read|sample|scan|next|every|fade|even|fill|seed|reshuffle|travel|sync|draw|mask|invert|undo|clear|show|tile|life|hop|loop|arrows|brush|reach|bloom|lift|haze)$' }
  }),
  mk({
    id: 'raking-light', name: 'Raking Light', family: 'Living Surfaces',
    blurb: 'A surface under a low lamp that turns slowly round it : every bump, grain and crack casts its own shadow and catches the light in turn.',
    world: 'sublimated',
    palette: [K, [0.18, 0.16, 0.14, 1], [0.9, 0.84, 0.74, 1]],
    sources: ['gen-specimen'],
    stack: [['gen-specimen']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-specimen': ['Raking light'] },
    // (the window itself, never woven, the lamp not too low : turned patches of a lit
    // surface became starbursts of black and white streaks, the bark under a grazing
    // lamp black and white stripes; seen 12-05)
    pickInputs: { 'gen-specimen': { sample: [1, 2, 5, 6], fill: [0], size: [0.3, 0.45, 0.6], relief: [0.45, 0.55, 0.65], lightHeight: [0.4, 0.5], orbit: [0.3, 0.5] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.2,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(read|sample|scan|next|every|fade|even|fill|seed|reshuffle|travel|sync|draw|mask|invert|undo|clear|show|tile|life|hop|loop|arrows|brush|reach|bloom|lift|haze)$' }
  }),
  mk({
    id: 'sampled-layer', name: 'Sampled Layer', family: 'Living Surfaces',
    blurb: 'A moving picture below, unseen, read by a surface sampler as if it were a scan : a window of it tiled, woven or cut into grains that drift and flow.',
    world: 'parametric',
    palette: [K, [0.2, 0.18, 0.2, 1], [0.84, 0.8, 0.86, 1]],
    sources: ['gen-specimen'],
    // the picture, muted : seen only through Specimen reading it (lit, textured
    // sources : Organic, a Dye Field still pooling and Cloud Study's night skies read
    // as dark slabs, Op-Art's fine lines evened out to a flat gray; 17 generations
    // measured, 12-05)
    stack: [['scan', 'ground'], ['gen-specimen']],
    muted: [0],
    reads: { 'gen-specimen': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-specimen': ['Living wall', 'Grain cloud', 'Eddies'] },
    pickInputs: { 'gen-specimen': { read: [1], even: [0.2, 0.4], size: [0.3, 0.5], fill: [0, 3, 4] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.2,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(read|sample|scan|next|every|fade|even|fill|seed|reshuffle|travel|sync|draw|mask|invert|undo|clear|show|tile|life|hop|loop|arrows|brush|reach|bloom|lift|haze)$' }
  }),
  mk({
    id: 'wax-light', name: 'Wax Light', family: 'Living Surfaces',
    blurb: 'A picture that melts only where it is warmed : a slow hand wanders through it, the sound warms it, the people in the room thaw it, and it sets again behind them. Lay your own hand on the preview.',
    world: 'sublimated',
    palette: [K, [0.3, 0.14, 0.08, 1], [0.95, 0.7, 0.4, 1]],
    sources: ['shapes', 'organic', 'op-art', 'dye-field', 'congeal'],
    stackFx: [['node-gooey']],
    presets: { 'node-gooey': ['Wax by itself', 'Cold rim', 'Warm hand'] },
    pickInputs: { 'node-gooey': { mode: [1], wander: [0.6, 0.8, 0.9], people: [0], hits: [0, 0.4] } },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], useB: 0.25, feedback: 0, layers: [1, 1], drift: 0.25, coalesce: 0.5, bgOpacity: 0.6
  }),
  mk({
    id: 'lens-wall', name: 'Lens Wall', family: 'Living Surfaces',
    blurb: 'The world seen through a wall of lenses : rows of squircle glass, each enlarging its own piece, the colors splitting at every rim.',
    world: 'sublimated',
    palette: [[0.03, 0.035, 0.04, 1], [0.2, 0.28, 0.34, 1], [0.86, 0.84, 0.78, 1]],
    sources: ['organic', 'dye-field', 'op-art', 'drift-field', 'filaments'],
    stackFx: [['fx-glass']],
    presets: { 'fx-glass': ['Lens grid', 'Bubble wrap', 'Loupes', 'Glass bricks', 'Breathing lenses'] },
    pickInputs: { 'fx-glass': { pattern: [7] } },
    layerFx: [],
    blends: ['screen', 'normal'], layers: [1, 2], useB: 0.4, feedback: 0, density: 0.45, drift: 0.2
  }),
  mk({
    id: 'even-light', name: 'Even Light', family: 'Living Surfaces',
    blurb: 'Soft fields mapped through ramps blended the way the eye sees them : no gray dip in the middle, the hue turning round the wheel at full strength.',
    world: 'synthetic',
    palette: [[0.03, 0.04, 0.2, 1], [0.55, 0.12, 0.45, 1], [0.98, 0.55, 0.25, 1]],
    sources: ['organic', 'dye-field', 'congeal', 'drift-field', 'swell'],
    stackFx: [['fx-palette', 'fx-colorizer']],
    presets: { 'fx-palette': ['Even ramp (OKLab)', 'Round the wheel (OKLCH)'], 'fx-colorizer': ['Even tritone (OKLab)', 'Wheel tritone (OKLCH)'] },
    pickInputs: { 'fx-palette': { rampSpace: [1, 2], blend: [1] }, 'fx-colorizer': { rampSpace: [1, 2] } },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], useB: 0.3, feedback: 0, layers: [1, 1], drift: 0.25, bgOpacity: 0.6
  }),
  mk({
    id: 'cross-loop', name: 'Cross Loop', family: 'Feedback / Afterimage',
    blurb: 'Two monitors facing each other : each layer plays the other\'s picture, smaller and turned, frames inside frames.',
    world: 'synthetic',
    palette: [K, [0.08, 0.09, 0.14, 1], [0.66, 0.7, 0.78, 1]],
    // (full-frame sources : a sparse one on black hides the nesting; no rack
    // effect that compounds, a grade run again on every pass climbs to white)
    sources: ['organic', 'congeal', 'shapes', 'filaments', 'dye-field'],
    stack: [['organic', 'congeal', 'shapes', 'filaments', 'dye-field'], ['loop:0']],
    stackB: [['loop:1'], []],
    stackFx: [[], ['fx-transform']],
    pickInputs: { 'fx-transform': { zoom: [0.62, 0.7, 0.78], rotate: [0.12, -0.18, 0.3, -0.07], posX: [0.04, -0.06, 0.08], wrap: [0] } },
    mixBlends: ['normal', 'screen'],
    layerFx: [],
    blends: ['screen', 'lighten'], useB: 0, feedback: 0.3, layers: [2, 2], drift: 0.35, coalesce: 0.5
  }),
  mk({
    id: 'echo-chamber', name: 'Echo Chamber', family: 'Feedback / Afterimage',
    loops: ['echo-key', 'tunnel', 'drip', 'slow-echo', 'beat-echo'],
    blurb: 'Trails that pulse with a captured rhythm : temporal convolution echoes.',
    world: 'sublimated',
    palette: [K, [0.12, 0.18, 0.22, 1], [0.7, 0.82, 0.8, 1]],
    sources: ['particle-drift', 'murmuration', 'organic'],
    layerFx: ['fx-wide-time', 'fx-light-trails', 'fx-granular'],
    nativeNodes: ['node-reponse'], blends: ['screen', 'add'], feedback: 0.4, drift: 0.3
  }),
  mk({
    id: 'persistence', name: 'Persistence', family: 'Feedback / Afterimage',
    loops: ['echo-key', 'melt', 'drip'],
    blurb: 'Long-exposure light painting : the brightest pixels smear and decay.',
    world: 'sublimated',
    palette: [K, [0.3, 0.16, 0.04, 1], [1.0, 0.85, 0.5, 1]],
    sources: ['particle-drift', 'ash', 'filaments', 'congeal'],
    layerFx: ['fx-light-trails', 'fx-decay', 'fx-phosphene', 'fx-smear'],
    blends: ['screen', 'lighten'], feedback: 0.5, drift: 0.3, flow: 0.66, density: 0.4
  }),
  mk({
    id: 'recursion', name: 'Recursion', family: 'Feedback / Afterimage',
    loops: ['tunnel', 'echo-key'],
    blurb: 'A shape cascading inward through an off-centre zoom : a spiral, not a kaleidoscope.',
    world: 'musical',
    palette: [K, [0.16, 0.06, 0.2, 1], [0.8, 0.75, 0.9, 1]],
    sources: ['recurse', 'shapes', 'op-art'],
    layerFx: ['fx-feedback-zoom', 'fx-hue-rotate', 'fx-sharpen', 'fx-motif'],
    blends: ['screen', 'add'], feedback: 0.4, drift: 0.35
  }),
  mk({
    id: 'eternalism', name: 'Eternalism', family: 'Feedback / Afterimage',
    blurb: 'An unfrozen slice of time : two frames a gap apart, held across a black shutter.',
    world: 'sublimated',
    palette: [K, [0.1, 0.12, 0.16, 1], [0.8, 0.82, 0.85, 1]],
    sources: ['organic', 'shapes', 'op-art'],
    layerFx: ['fx-wide-time'],
    nativeNodes: ['node-eternalism'], nativeChance: 0.85,
    blends: ['screen', 'lighten'], drift: 0.2, density: 0.4
  }),
  mk({
    id: 'phase-drift', name: 'Phase Drift', family: 'Feedback / Afterimage',
    blurb: 'Two delayed twins beating in and out of lock : coherent, doubled, coherent.',
    world: 'musical',
    palette: [K, [0.22, 0.14, 0.06, 1], [0.9, 0.78, 0.55, 1]],
    sources: ['particle-drift', 'organic', 'murmuration'],
    layerFx: ['fx-wide-time', 'fx-light-trails'],
    nativeNodes: ['node-eternalism'], nativeChance: 0.85,
    blends: ['screen', 'add'], drift: 0.4, density: 0.4
  }),
  mk({
    id: 'complement', name: 'Complement', family: 'Feedback / Afterimage',
    blurb: 'A bright form, once removed, leaves its complementary ghost : Goethe’s afterimage.',
    world: 'sublimated',
    palette: [K, [0.24, 0.05, 0.14, 1], [0.4, 0.85, 0.82, 1]],
    sources: ['shapes', 'op-art', 'dye-field', 'metamorph'],
    layerFx: ['fx-phosphene', 'fx-decay', 'fx-solarize'],
    nativeNodes: ['node-afterimage'], nativeChance: 0.85,
    blends: ['screen', 'lighten'], drift: 0.25, density: 0.35
  }),
  mk({
    id: 'sediment', name: 'Sediment', family: 'Feedback / Afterimage',
    blurb: 'Long mineral memory : the image settles in layers that never quite wash out.',
    world: 'sublimated',
    palette: [K, [0.16, 0.14, 0.1, 1], [0.72, 0.66, 0.52, 1]],
    sources: ['contour', 'drift-field', 'organic'],
    layerFx: ['fx-decay', 'fx-grain'],
    nativeNodes: ['node-sediment'], nativeChance: 0.85,
    blends: ['screen', 'darken'], feedback: 0.4, drift: 0.2, gestureTexture: 0.55
  }),
  // Field Store : persistence without decay. Hard stamps kept in a coarse store,
  // never fading; no layer feedback and no Context trails (they would soften the
  // stamps back into the usual trail).
  mk({
    id: 'field-store', name: 'Field Store', family: 'Frame Store',
    motion: FAMILY_MOTION['Feedback / Afterimage'], // moves as it did in Feedback / Afterimage
    blurb: 'Hard stamps that never fade : moving forms leave crisp copies of themselves in a coarse store, kept until wiped.',
    world: 'parametric',
    context: { trails: 0, haze: 0 },
    palette: [K, [0.08, 0.16, 0.2, 1], [0.85, 0.62, 0.3, 1], [0.92, 0.9, 0.84, 1]],
    sources: ['particle-drift', 'murmuration', 'shapes', 'ash', 'filaments', 'drift-field'],
    layerFx: ['fx-grade', 'fx-posterize'],
    stackFx: [['node-fieldstore'], ['node-fieldstore']],
    pickInputs: {
      'node-fieldstore': {
        mode: [0, 0, 1, 2, 3], show: [0], key: [0, 0, 1], threshold: [0.35, 0.45, 0.55], invert: [0],
        clock: [1, 1, 2, 4], every: [3, 4, 6, 8], size: [1, 2, 2], bits: [3, 4, 4],
        slideX: [0, 0, 0.22, -0.22], slideY: [0, 0, 0.16, -0.16], keep: [0], mix: [1]
      }
    },
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.15, feedback: 0, drift: 0.2, density: 0.45
  }),
  mk({
    id: 'revealed', name: 'Revealed', family: 'Frame Store',
    motion: FAMILY_MOTION['Feedback / Afterimage'], // moves as it did in Feedback / Afterimage
    blurb: 'Only what moves is written : the picture assembles out of the dark where motion passed, and stays.',
    world: 'monomedia',
    context: { trails: 0, haze: 0 },
    palette: [INK, [0.14, 0.12, 0.1, 1], [0.7, 0.66, 0.58, 1], [0.93, 0.9, 0.84, 1]],
    // sources that keep moving : the motion key writes nothing over a still one.
    // The bottom layer is always Particle Drift (it wrote a clear picture in every
    // test; a lone Filaments could stay faint), and the key level stays under one
    // 4-bit step (the key reads a one-level change as 0.2) : at 0.25-0.32 a single
    // Ash or Shapes layer wrote nothing, 3 generations in 8 were black (10-21).
    // A and B never multiply : two sparse sources on black multiply to black.
    sources: ['murmuration', 'particle-drift', 'shapes', 'filaments'],
    stack: [['particle-drift']],
    mixBlends: ['screen', 'lighten', 'difference'],
    layerFx: ['fx-grade'],
    stackFx: [['node-fieldstore'], ['node-fieldstore']],
    pickInputs: {
      'node-fieldstore': {
        mode: [5, 5, 7], show: [0], key: [2], threshold: [0.12, 0.15, 0.18], invert: [0],
        clock: [0, 0, 1], every: [2, 3], size: [2, 2, 3], bits: [4, 5],
        slideX: [0], slideY: [0, 0, 0.12], keep: [0], mix: [1]
      }
    },
    bgOpacity: 0,
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.2, feedback: 0, drift: 0.15, density: 0.5
  }),
  mk({
    id: 'pulfrich', name: 'Pulfrich', family: 'Feedback / Afterimage',
    blurb: 'Lateral motion tips into depth : a red/cyan stereo pair born from a temporal eye-delay.',
    world: 'sublimated',
    palette: [K, [0.24, 0.06, 0.1, 1], [0.3, 0.72, 0.78, 1]],
    sources: ['murmuration', 'particle-drift', 'drift-field'],
    layerFx: ['fx-wide-time'],
    nativeNodes: ['node-pulfrich'], nativeChance: 0.85,
    blends: ['screen', 'add'], drift: 0.45, density: 0.4
  }),

  // ── Cinematic / Atmospheric ───────────────────────────────────────────
  mk({
    id: 'noir', name: 'Noir', family: 'Cinematic / Atmospheric',
    blurb: 'Deep-black high-contrast monochrome with heavy grain.',
    world: 'monomedia',
    palette: [INK, [0.5, 0.5, 0.52, 1], [0.95, 0.95, 0.95, 1]],
    sources: ['organic', 'membrane', 'solid-color'],
    layerFx: ['fx-grade', 'fx-grain', 'fx-threshold', 'fx-solarize'],
    blends: ['screen', 'multiply'], coalesce: 0.55, density: 0.35,
    vibe: { saturation: 0.15, contrast: 1.3 }, finalizer: { grain: 0.2, black: 0.03 }
  }),
  mk({
    id: 'oil-cloud', name: 'Oil Cloud', family: 'Space',
    blurb: 'One billowing cloud turning in the dark, ray-traced and painted in oil, warm toward the light, cool in its folds.',
    world: 'synthetic',
    context: { haze: 0, bloom: 0.12, trails: 0 },
    palette: [K, [0.1, 0.3, 0.95, 1], [1.0, 0.78, 0.3, 1]],
    sources: ['oil-cloud'],
    stack: [['oil-cloud']],
    bgSources: ['solid-color'], bgOpacity: 0,
    pickInputs: {
      'oil-cloud': {
        grow: [0.45, 0.6, 0.75], density: [0.55, 0.7, 0.85], density2: [0.35, 0.5, 0.7], rotation: [0.06, 0.12, -0.1],
        zoom: [0.35, 0.45, 0.55], light: [-0.4, 0.25, 0.5], evolve: [0.1, 0.2], swirl: [0.35, 0.5, 0.7],
        brush: [0.2, 0.3, 0.45], mixing: [0.35, 0.5, 0.7], impasto: [0.4, 0.55], audio: [0]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['normal', 'lighten'], layers: [1, 1], useB: 0, feedback: 0, density: 0.4
  }),
  // ── The quantum vacuum (Fluctuations) : a matte dark foam, the pairs as sharp
  // points, never bloom or haze over it : the Monomedia World (no sound bound to
  // the haze; Synthetic's swept haze greyed the dark to a flat 0.15-0.2, measured)
  // and no motion on the grade's lift. Its motion never sweeps the palette (a
  // color jump), the sound or the pull.
  mk({
    id: 'quantum-vacuum', name: 'Quantum Vacuum', family: 'Space',
    blurb: 'Empty space, never quite empty : a dark foam of trembling waves, pairs of particles flickering out of it and annihilating.',
    world: 'monomedia',
    context: { haze: 0, bloom: 0, trails: 0, depth: 0 },
    palette: [K, [0.16, 0.2, 0.36, 1], [1.0, 0.8, 0.5, 1]],
    sources: ['gen-fluctuations'],
    stack: [['gen-fluctuations']],
    bgSources: ['solid-color'], bgOpacity: 0,
    pickInputs: {
      'gen-fluctuations': {
        energy: [0.4, 0.5, 0.6], scale: [0.35, 0.45, 0.6], uncertainty: [0.1, 0.25, 0.4], speed: [0.4, 0.6, 0.8],
        pairs: [0.3, 0.4, 0.55], lifetime: [0.8, 1, 1.3], plates: [0], pull: [0], palette: [0, 0, 1, 3, 4],
        glow: [0.1, 0.2, 0.3], depth: [0.4, 0.55, 0.7], audio: [0]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.4,
    vibe: { mixSrc: 1 },
    motion: { skip: '^(palette|audio|pull|plates|ground|lift)$' }
  }),
  mk({
    id: 'casimir', name: 'Casimir', family: 'Space',
    blurb: 'Two plates in the quantum vacuum : between them only the waves that fit can live, the foam calms, and the plates are drawn together.',
    world: 'monomedia',
    context: { haze: 0, bloom: 0, trails: 0, depth: 0 },
    palette: [K, [0.4, 0.42, 0.48, 1], [0.86, 0.87, 0.9, 1]],
    sources: ['gen-fluctuations'],
    stack: [['gen-fluctuations']],
    bgSources: ['solid-color'], bgOpacity: 0,
    pickInputs: {
      'gen-fluctuations': {
        energy: [0.45, 0.55, 0.65], scale: [0.4, 0.5, 0.6], uncertainty: [0.1, 0.2, 0.35], speed: [0.5, 0.7],
        pairs: [0.3, 0.45], lifetime: [0.8, 1], plates: [1], gap: [0.16, 0.22, 0.3], angle: [0, 0, 1.5708, 0.5],
        pull: [0, 0.25, 0.4], palette: [0, 3, 4, 5, 6], glow: [0.1, 0.2], depth: [0.3, 0.45], audio: [0]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.4,
    vibe: { mixSrc: 1 },
    motion: { skip: '^(palette|audio|pull|plates|ground|angle|lift)$' }
  }),
  mk({
    id: 'cloud-chamber', name: 'Cloud Chamber', family: 'Space',
    blurb: 'The vacuum seen through its tracks : every pair that flickers out of it leaves a trail that lingers and fades.',
    world: 'monomedia',
    context: { haze: 0, bloom: 0, trails: 0, depth: 0 },
    palette: [K, [0.2, 0.3, 0.4, 1], [0.92, 0.96, 1.0, 1]],
    sources: ['gen-fluctuations'],
    stack: [['gen-fluctuations']],
    stackFx: [['fx-wide-time']],
    bgSources: ['solid-color'], bgOpacity: 0,
    pickInputs: {
      'gen-fluctuations': {
        energy: [0.3, 0.4], scale: [0.5, 0.65], uncertainty: [0, 0.15], speed: [0.5, 0.7], pairs: [0.55, 0.7],
        lifetime: [1.2, 1.6], plates: [0], pull: [0], palette: [3, 5, 0], glow: [0.15, 0.3], depth: [0.2, 0.35], audio: [0]
      },
      'fx-wide-time': { width: [10, 14, 20], amount: [0.6, 0.75], mode: [1], soften: [0.1, 0.2], drift: [0], hue: [0], preserve: [0.6] }
    },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.4,
    vibe: { mixSrc: 1 },
    motion: { skip: '^(palette|audio|pull|plates|ground|width|mode|lift)$' }
  }),
  mk({
    id: 'oil-sky', name: 'Oil Sky', family: 'Cinematic / Atmospheric',
    blurb: 'A cloudscape painted in thick oil, the sun low behind it, the paint catching the light.',
    world: 'synthetic',
    context: { haze: 0, bloom: 0.08, trails: 0 },
    palette: [K, [0.3, 0.32, 0.45, 1], [1.0, 0.86, 0.66, 1]],
    sources: ['cloud-study'],
    stack: [['cloud-study']],
    bgSources: ['solid-color'], bgOpacity: 0,
    pickInputs: {
      'cloud-study': {
        coverage: [0.45, 0.55, 0.65], scale: [0.8, 1, 1.4], detail: [0.4, 0.6, 0.8], drift: [0.08, 0.15, -0.1],
        evolve: [0.1, 0.2], horizon: [0.45, 0.65, 0.8], sun: [-0.4, 0.25, 0.5], sunHeight: [0.15, 0.3, 0.45],
        glow: [0.4, 0.6], shadow: [0.55, 0.75], brush: [0.4, 0.6, 0.8], mixing: [0.25, 0.45, 0.65],
        impasto: [0.4, 0.6, 0.8], canvas: [0.15, 0.3], audio: [0]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['normal', 'lighten'], layers: [1, 1], useB: 0, feedback: 0, density: 0.4
  }),
  mk({
    id: 'aerial', name: 'Aerial', family: 'Cinematic / Atmospheric',
    blurb: 'Misty distance : drifting bands seated in atmospheric haze and depth.',
    world: 'sublimated',
    palette: [K, [0.14, 0.2, 0.26, 1], [0.72, 0.8, 0.86, 1]],
    sources: ['drift-field', 'contour', 'swell'],
    layerFx: ['fx-grade', 'fx-hue-rotate'],
    blends: ['screen', 'lighten'], density: 0.35, drift: 0.3,
    context: { haze: 0.24, depth: 0.42, bloom: 0.2 },
    nativeNodes: ['node-lumablur']
  }),
  mk({
    id: 'bloom', name: 'Bloom', family: 'Cinematic / Atmospheric',
    blurb: 'Soft glowing highlights over a slow organic ground.',
    world: 'sublimated',
    palette: [K, [0.3, 0.1, 0.28, 1], [1.0, 0.8, 0.7, 1]],
    sources: ['organic', 'dye-field', 'membrane'],
    layerFx: ['fx-grade', 'fx-light-trails'],
    blends: ['screen', 'lighten'], feedback: 0.3, density: 0.35,
    context: { bloom: 0.32, lightGlow: 0.18, depth: 0.3, trails: 0.2 }
  }),
  mk({
    id: 'fog', name: 'Fog', family: 'Cinematic / Atmospheric',
    blurb: 'A soft gray volume : one breathing mass under haze and blur.',
    world: 'sublimated',
    palette: [K, [0.16, 0.18, 0.2, 1], [0.66, 0.68, 0.7, 1]],
    sources: ['membrane', 'swell', 'drift-field'],
    layerFx: ['fx-grade', 'fx-streak'],
    blends: ['screen', 'lighten'], density: 0.3, drift: 0.35,
    context: { haze: 0.26, depth: 0.4 },
    nativeNodes: ['node-lumablur']
  }),
  mk({
    id: 'nocturne', name: 'Nocturne', family: 'Cinematic / Atmospheric',
    blurb: 'Near-black blue : dye pooling deep in space.',
    world: 'sublimated',
    palette: [INK, [0.04, 0.08, 0.2, 1], [0.4, 0.55, 0.85, 1]],
    sources: ['dye-field', 'membrane', 'organic'],
    layerFx: ['fx-grade', 'fx-wide-time'],
    blends: ['screen', 'lighten'], feedback: 0.3, density: 0.3,
    context: { depth: 0.45, trails: 0.24, bloom: 0.14 }
  }),

  // ── Retro Screen ──────────────────────────────────────────────────────
  mk({
    id: 'arcade', name: 'Arcade', family: 'Retro Screen',
    blurb: 'Chunky primaries through a shadow mask : the cabinet CRT.',
    world: 'parametric',
    palette: [INK, [0.9, 0.15, 0.2, 1], [0.15, 0.6, 0.9, 1], [0.95, 0.9, 0.3, 1]],
    sources: ['shapes', 'grid-drift', 'op-art'],
    layerFx: ['fx-pixelate', 'fx-posterize', 'fx-pixelmask', 'fx-crt-screen', 'fx-mosaic'],
    blends: ['screen', 'add', 'lightercolor'], useB: 0.2, coalesce: 0.3, gestureTexture: 0.4
  }),
  mk({
    id: 'broadcast', name: 'Broadcast', family: 'Retro Screen',
    blurb: 'A tuned-in TV signal : tracking wobble, tear bands, scanlines over a soft image.',
    world: 'incongruent',
    palette: [K, [0.16, 0.16, 0.18, 1], [0.78, 0.78, 0.74, 1]],
    // Softer, image-like sources : VHS treatment flatters photographic content,
    // not hard geometry (the old slabs/drift read as ugly under tracking noise).
    sources: ['organic', 'swell', 'dye-field', 'membrane'],
    layerFx: ['fx-tracking', 'fx-sync-loss', 'fx-scanlines', 'fx-chroma-shift'],
    blends: ['screen', 'lighten'], coalesce: 0.45, drift: 0.3, feedback: 0.25
  }),
  mk({
    id: 'terminal', name: 'Terminal', family: 'Retro Screen',
    blurb: 'A phosphor-green console : raster text-glow under scanlines.',
    world: 'parametric',
    palette: [INK, [0.05, 0.3, 0.1, 1], [0.4, 1.0, 0.5, 1]],
    sources: ['gen-parametric', 'column-scan', 'ramps', 'ten-print', 'gen-text'],
    bgSources: ['grid-drift', 'ramps'],
    layerFx: ['fx-scanlines', 'fx-crt-screen', 'fx-posterize'],
    blends: ['screen', 'add', 'lumakey'], tonicity: 0.4, coalesce: 0.35, gestureTexture: 0.4,
    words: ['READY.', 'NO CARRIER', 'SIGNAL', 'RUN', 'CONNECT', 'LOAD', '> _'], mixBlends: ['lumakey', 'screen']
  }),
  mk({
    id: 'teletext', name: 'Teletext', family: 'Retro Screen',
    blurb: 'Blocky primaries on black : the limited-palette information screen.',
    world: 'parametric',
    palette: [INK, [0.9, 0.2, 0.2, 1], [0.2, 0.8, 0.4, 1], [0.95, 0.9, 0.3, 1]],
    sources: ['shapes', 'slabs', 'grid-drift', 'gen-text'],
    layerFx: ['fx-posterize', 'fx-palette', 'fx-pixelate', 'fx-mosaic'],
    blends: ['normal', 'screen', 'lumakey'], useB: 0.15, coalesce: 0.3,
    words: ['P100', 'INDEX', 'NEWS', 'WEATHER', 'SUBTITLES', 'PAGE 888']
  }),
  mk({
    id: 'dead-channel', name: 'Dead Channel', family: 'Retro Screen',
    blurb: 'Static snow with a ghost of a signal : analog noise and tracking.',
    world: 'presse',
    palette: [INK, [0.3, 0.3, 0.32, 1], [0.85, 0.85, 0.85, 1]],
    sources: ['drift-field', 'organic', 'ash'],
    layerFx: ['fx-grain', 'fx-tracking', 'fx-scanlines'],
    blends: ['screen', 'lighten'], coalesce: 0.4, drift: 0.35,
    finalizer: { grain: 0.24, character: 3, parasites: 0.25 }
  }),

  // ── Minimal / Structural ──────────────────────────────────────────────
  mk({
    id: 'constructivist', name: 'Constructivist', family: 'Minimal / Structural',
    blurb: 'Bold geometric abstraction : diagonal bars and shapes in red, blue, black and cream.',
    world: 'monomedia',
    palette: [INK, [0.82, 0.12, 0.09, 1], [0.13, 0.28, 0.52, 1], [0.93, 0.9, 0.83, 1]],
    sources: ['shapes', 'slabs', 'differential', 'gen-text'],
    layerFx: ['fx-transform', 'fx-posterize', 'fx-sharpen', 'fx-motif'],
    blends: ['normal', 'multiply', 'screen', 'lightercolor'], useB: 0.3, layers: [2, 3],
    density: 0.4, coalesce: 0.35, gestureTexture: 0.4, drift: 0.12,
    vibe: { saturation: 1.2, contrast: 1.15, mixSrc: 0.15 },
    words: ['FORM', 'LINE', 'MASS', 'WORK', 'BUILD', 'SIGNAL'], nativeNodes: ['node-matte'], nativeChance: 0.35
  }),
  mk({
    id: 'grid', name: 'Grid', family: 'Minimal / Structural',
    blurb: 'Architectural grays : a breathing grid, quantised.',
    world: 'parametric',
    palette: [K, [0.2, 0.22, 0.24, 1], [0.78, 0.8, 0.82, 1]],
    sources: ['grid-drift', 'column-scan', 'contour', 'ten-print'],
    layerFx: ['fx-pixelate', 'fx-posterize', 'fx-sharpen', 'fx-mosaic'],
    blends: ['screen', 'normal'], density: 0.4, coalesce: 0.4
  }),
  mk({
    id: 'contour-map', name: 'Contour Map', family: 'Minimal / Structural',
    blurb: 'Topographic line-work : marching contours and beating rhythms.',
    world: 'musical',
    palette: [K, [0.12, 0.2, 0.18, 1], [0.7, 0.82, 0.72, 1]],
    sources: ['contour', 'differential', 'erosion'],
    layerFx: ['fx-sharpen', 'fx-edge', 'fx-posterize', 'fx-force-lines'],
    blends: ['screen', 'add'], density: 0.4, drift: 0.2
  }),
  mk({
    id: 'monolith', name: 'Monolith', family: 'Minimal / Structural',
    blurb: 'A single form standing in graded space : one lit silhouette against the dark.',
    // Textured sources (never a flat solid) so the form always reads : a lit mass
    // clipped into a silhouette, seated by the depth vignette.
    world: 'monomedia',
    palette: [INK, [0.16, 0.16, 0.19, 1], [0.72, 0.72, 0.78, 1]],
    sources: ['membrane', 'organic', 'shapes', 'metamorph'],
    layerFx: ['fx-transform', 'fx-grade', 'fx-abstraction'],
    blends: ['normal', 'lighten'], useB: 0.15, layers: [1, 2], density: 0.35,
    context: { depth: 0.45, bloom: 0.14 }
  }),
  mk({
    id: 'silence', name: 'Silence', family: 'Minimal / Structural',
    blurb: 'Near-empty and meditative : a faint field breathing in the dark.',
    world: 'monomedia',
    palette: [INK, [0.08, 0.09, 0.11, 1], [0.4, 0.42, 0.46, 1]],
    sources: ['solid-color', 'drift-field', 'membrane'],
    layerFx: ['fx-grain', 'fx-grade'],
    blends: ['screen', 'lighten'], useB: 0.1, layers: [1, 2], density: 0.25, drift: 0.2,
    context: { depth: 0.4, haze: 0.14, trails: 0.16 }
  }),
  mk({
    id: 'cut-by-color', name: 'Cut by Color', family: 'Minimal / Structural',
    blurb: 'One layer keyed over another : only its colors, its outlines or its lights left standing on the ground below.',
    world: 'monomedia',
    palette: [INK, [0.14, 0.15, 0.18, 1], [0.86, 0.84, 0.8, 1]],
    sources: ['op-art', 'interference', 'shapes', 'slabs', 'organic'],
    stack: [['dye-field', 'swell', 'drift-field', 'membrane'], ['op-art', 'interference', 'shapes', 'slabs', 'organic', 'congeal']],
    stackFx: [[], ['fx-key']],
    presets: { 'fx-key': ['Colors on gray', 'Only the vivid', 'Outlines', 'Bold outlines', 'Brightness as alpha', 'Black cut out'] },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.35,
    motion: { skip: '^(mode|channel|invert|showMatte|color)$' }
  }),

  // ── Datamosh & Compression (from the glitch research) ─────────────────
  mk({
    id: 'codec-rot', name: 'Codec Rot', family: 'Datamosh & Compression',
    blurb: 'A real video codec starved of keyframes : every change drags the last picture through the next.',
    world: 'presse',
    palette: [K, [0.12, 0.3, 0.42, 1], [0.6, 0.18, 0.3, 1], [0.92, 0.86, 0.62, 1]],
    sources: ['organic', 'shapes', 'murmuration', 'swell', 'dye-field'],
    layerFx: ['fx-grade', 'fx-chroma-shift'],
    nativeNodes: ['node-codecmosh'], nativeChance: 0.85,
    pickInputs: { 'node-codecmosh': { pulse: [0.25, 0.5, 1], refresh: [0, 0.15, 0.3], size: [1, 2, 3] } },
    blends: ['screen', 'lighten', 'difference'], layers: [1, 2], feedback: 0.2, drift: 0.3, density: 0.4
  }),
  mk({
    id: 'what-is-lost', name: 'What Is Lost', family: 'Datamosh & Compression',
    blurb: 'Only what the compression throws away : the picture goes dark where it is flat, and its edges, textures and starved colors glow.',
    world: 'presse',
    palette: [K, [0.4, 0.08, 0.05, 1], [0.95, 0.75, 0.3, 1]],
    sources: ['op-art', 'organic', 'shapes', 'ten-print', 'dye-field'],
    stackFx: [['fx-compress']],
    presets: { 'fx-compress': ['What is lost', 'Loss heat', 'Forensic white'] },
    pickInputs: { 'fx-compress': { view: [1], under: [0.15, 0.25, 0.35] } },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 1], useB: 0.3, feedback: 0, drift: 0.3, density: 0.45
  }),
  mk({
    id: 'melt', name: 'Melt', family: 'Datamosh & Compression',
    loops: ['melt'],
    blurb: 'The datamosh bloom : new motion drags the old texture, figures melt into a soup of colour.',
    world: 'sublimated',
    palette: [K, [0.4, 0.08, 0.35, 1], [0.1, 0.5, 0.55, 1], [0.95, 0.8, 0.5, 1]],
    sources: ['organic', 'dye-field', 'swell', 'membrane'],
    layerFx: ['fx-grade', 'fx-chroma-shift', 'fx-smear'],
    nativeNodes: ['node-datamosh'], nativeChance: 0.9,
    blends: ['screen', 'lighten'], layers: [1, 2], feedback: 0.2, drift: 0.3, density: 0.4
  }),
  mk({
    id: 'monster-movie', name: 'Monster Movie', family: 'Datamosh & Compression',
    blurb: 'Monsters emerging from and dissolving into pixellated colour : the moshed swirl.',
    world: 'musical',
    palette: [K, [0.5, 0.12, 0.1, 1], [0.1, 0.3, 0.6, 1], [0.9, 0.85, 0.4, 1]],
    sources: ['organic', 'shapes', 'murmuration', 'dye-field'],
    layerFx: ['fx-hue-rotate', 'fx-grade'],
    nativeNodes: ['node-datamosh'], nativeChance: 0.7,
    blends: ['screen', 'difference'], layers: [2, 2], feedback: 0.3, drift: 0.3, gestureTexture: 0.6
  }),
  mk({
    id: 'pure-motion', name: 'Pure Motion', family: 'Datamosh & Compression',
    blurb: 'Movement divorced from what-is-moving : flows, streaks and cascades with no fixed image.',
    world: 'incongruent',
    palette: [INK, [0.15, 0.16, 0.2, 1], [0.7, 0.75, 0.82, 1]],
    sources: ['murmuration', 'particle-drift', 'filaments', 'swell'],
    layerFx: ['fx-streak', 'fx-grade'],
    nativeNodes: ['node-datamosh'], nativeChance: 0.9,
    blends: ['screen', 'lighten'], layers: [1, 2], feedback: 0.3, drift: 0.35, density: 0.4
  }),
  mk({
    id: 'macroblock', name: 'Macroblock', family: 'Datamosh & Compression',
    blurb: 'The quantisation aesthetic : the image crushed into blocks of averaged colour, banded and ringing.',
    world: 'parametric',
    palette: [K, [0.2, 0.06, 0.28, 1], [0.85, 0.35, 0.4, 1], [0.9, 0.9, 0.82, 1]],
    sources: ['drift-field', 'slabs', 'shapes', 'organic'],
    layerFx: ['fx-compress', 'fx-pixelate', 'fx-posterize'],
    blends: ['screen', 'difference'], gestureTexture: 0.55, coalesce: 0.3, density: 0.55,
    nativeNodes: ['node-mosaique'], nativeChance: 0.45
  }),
  mk({
    id: 'transcode', name: 'Transcode', family: 'Datamosh & Compression',
    blurb: 'Recompressed to death : block crush over byte-bent bands, colour out of registration.',
    world: 'parametric',
    palette: [K, [0.14, 0.15, 0.2, 1], [0.8, 0.4, 0.35, 1], [0.85, 0.85, 0.78, 1]],
    sources: ['organic', 'drift-field', 'swell'],
    layerFx: ['fx-compress', 'fx-databend', 'fx-chroma-shift'],
    blends: ['screen', 'lighten'], coalesce: 0.35, drift: 0.25
  }),
  mk({
    id: 'databent', name: 'Databent', family: 'Datamosh & Compression',
    loops: ['band-slip', 'tear-drift', 'slice-drag'],
    blurb: 'Editing the stream, not the picture : bands tear and hold, channels drift, the signal breaks.',
    world: 'incongruent',
    palette: [K, [0.16, 0.16, 0.18, 1], [0.78, 0.78, 0.72, 1]],
    sources: ['slabs', 'column-scan', 'organic', 'drift-field'],
    layerFx: ['fx-databend', 'fx-sync-loss', 'fx-row-echo'],
    blends: ['screen', 'lighten'], coalesce: 0.35, drift: 0.3,
    nativeNodes: ['node-faultline']
  }),
  mk({
    id: 'pixel-sort', name: 'Pixel Sort', family: 'Datamosh & Compression',
    loops: ['sort-drip'],
    blurb: 'Brightness pulled into clean monotone streaks : the sorted-pixel light-leak.',
    world: 'sublimated',
    palette: [K, [0.3, 0.12, 0.28, 1], [1.0, 0.75, 0.55, 1]],
    sources: ['organic', 'dye-field', 'drift-field', 'swell'],
    layerFx: ['fx-pixelsort', 'fx-grade', 'fx-hue-rotate', 'fx-smear'],
    blends: ['screen', 'lighten'], feedback: 0.2, drift: 0.25, density: 0.4
  }),
  mk({
    id: 'bitrate-starve', name: 'Bitrate Starve', family: 'Datamosh & Compression',
    blurb: 'Running out of bitrate : the picture collapses into moshed, block-crushed matter.',
    world: 'presse',
    palette: [INK, [0.24, 0.14, 0.08, 1], [0.82, 0.7, 0.5, 1]],
    sources: ['organic', 'swell', 'dye-field'],
    layerFx: ['fx-compress', 'fx-grade'],
    nativeNodes: ['node-datamosh', 'node-codecmosh'], nativeChance: 0.9,
    blends: ['screen', 'lighten'], layers: [1, 2], feedback: 0.3, drift: 0.35, coalesce: 0.4, density: 0.4
  }),
  mk({
    id: 'discorrelated', name: 'Discorrelated', family: 'Datamosh & Compression',
    blurb: 'Two images decorrelate and smear into each other : moshed layers bleeding together.',
    world: 'incongruent',
    palette: [K, [0.4, 0.1, 0.3, 1], [0.1, 0.45, 0.55, 1], [0.9, 0.82, 0.5, 1]],
    sources: ['organic', 'shapes', 'dye-field', 'murmuration'],
    layerFx: ['fx-grade', 'fx-chroma-shift'],
    nativeNodes: ['node-datamosh', 'node-transfert', 'node-codecmosh'], nativeChance: 0.7,
    blends: ['screen', 'difference', 'consume'], layers: [2, 2], useB: 0.4, feedback: 0.25, drift: 0.3,
    mixBlends: ['consume', 'screen', 'difference']
  }),

  // ── Living Surfaces : the surfaces that grow, crack and rust ──────────
  // Real photographed materials and grown matter keep their own color : the Vibe
  // only tints them (a high source mix), the palette sets the mood of the light.
  mk({
    id: 'lichen', name: 'Lichen', family: 'Living Surfaces',
    blurb: 'Lichen spreading over rock and concrete, crusts cracking as they age.',
    world: 'sublimated',
    palette: [K, [0.16, 0.2, 0.14, 1], [0.7, 0.74, 0.6, 1]],
    sources: ['scan', 'colony'],
    stack: [['scan', 'ground'], ['colony']],
    pickInputs: { scan: { material: [11, 12, 18, 19] }, ground: { kind: [2] }, colony: { kind: [0] } },
    layerFx: ['fx-grade', 'fx-grain'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.15,
    vibe: { mixSrc: 0.8 }
  }),
  mk({
    id: 'rust', name: 'Rust', family: 'Living Surfaces',
    blurb: 'Rust blooming over worn steel : pits, flakes and a slow corrosion eating the picture.',
    world: 'sublimated',
    palette: [K, [0.3, 0.12, 0.05, 1], [0.8, 0.52, 0.32, 1]],
    sources: ['scan', 'colony'],
    stack: [['scan'], ['colony']],
    pickInputs: { scan: { material: [23, 24] }, colony: { kind: [3] } },
    layerFx: ['fx-grade', 'fx-grain'],
    nativeNodes: ['node-corrode'], nativeChance: 0.45,
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, drift: 0.15,
    vibe: { mixSrc: 0.8 }
  }),
  mk({
    id: 'mold-culture', name: 'Mold Culture', family: 'Living Surfaces',
    blurb: 'Colonies of mold on agar, sporulating in rings and stopping short of each other.',
    world: 'sublimated',
    palette: [K, [0.2, 0.22, 0.16, 1], [0.82, 0.8, 0.68, 1]],
    sources: ['colony'],
    pickInputs: { colony: { kind: [1] } },
    layerFx: ['fx-grade', 'fx-sharpen'],
    nativeNodes: ['node-lumablur'],
    blends: ['normal', 'multiply'], layers: [1, 2], useB: 0, feedback: 0, density: 0.45,
    vibe: { mixSrc: 0.75 }
  }),
  mk({
    id: 'burning-paper', name: 'Burning Paper', family: 'Living Surfaces',
    transition: { kind: 'pattern', pattern: 'grain', angle: 90, soft: 0.35, rough: 0.8 },
    blurb: 'Paper catching and charring from its edges : the burn front glows, then turns to ash.',
    world: 'sublimated',
    palette: [K, [0.35, 0.1, 0.03, 1], [0.95, 0.72, 0.4, 1]],
    sources: ['scan', 'colony'],
    stack: [['scan'], ['colony']],
    pickInputs: { scan: { material: [1, 2, 3, 4] }, colony: { kind: [2] } },
    layerFx: ['fx-grade', 'fx-grain', 'fx-light-trails'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, drift: 0.2,
    vibe: { mixSrc: 0.65 }
  }),
  // Marbling : paint floating on water, kept in its own palette (a preset, the
  // Vibe at source mix 1) and a crisp World (little haze or trails : flat
  // color and sharp edges are the look). Its slow motion never sweeps what
  // re-deals or reloads it.
  // Living Brushes : strokes that keep replaying their gestures, on a dark page or on
  // paper; a crisp World (no trails or haze : the strokes' own life is the motion).
  mk({
    id: 'living-strokes', name: 'Living Strokes', family: 'Living Surfaces',
    blurb: 'Brush strokes that keep living : each one draws itself again with the timing it was painted with, holds, lifts off and comes back, bristles, wisps or hatching. Drag on the preview to add your own.',
    world: 'parametric',
    palette: [[0.03, 0.03, 0.035, 1], [0.5, 0.36, 0.26, 1], [0.92, 0.88, 0.8, 1]],
    sources: ['gen-brushes'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-brushes': ['Ink sketch', 'Dry oils', 'Smoke wisps', 'Night hatching', 'On the bar', 'Back and forth', 'Traveling worms'] },
    pickInputs: { 'gen-brushes': { rate: [0.6, 0.7, 0.8] }, 'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(draw|pen|penX|penY|brush|paint|colorPick|hatch|sync|replay|count|freeze|groundOp|ground|stroke|undo|clear|bloom|lift|haze|brightness|contrast|gamma)$' }
  }),
  mk({
    id: 'painted-film', name: 'Painted Film', family: 'Living Surfaces',
    blurb: 'A moving picture seen only through living brush strokes : each stroke is a window onto it, or carries its colors along as it replays itself.',
    world: 'parametric',
    palette: [[0.02, 0.02, 0.025, 1], [0.4, 0.3, 0.24, 1], [0.9, 0.84, 0.74, 1]],
    sources: ['gen-brushes'],
    // the picture below, seen only through the strokes that paint with it
    stack: [['cloud-study', 'rgb-osc', 'gen-fluid'], ['gen-brushes']],
    muted: [0],
    reads: { 'gen-brushes': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-brushes': ['Window onto the film', 'Carried colors'] },
    pickInputs: { 'gen-brushes': { rate: [0.5, 0.65, 0.8], count: [28, 36, 44] }, 'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(draw|pen|penX|penY|brush|paint|colorPick|hatch|sync|replay|count|freeze|groundOp|ground|stroke|undo|clear|bloom|lift|haze|brightness|contrast|gamma)$' }
  }),
  mk({
    id: 'hatched-paper', name: 'Hatched Paper', family: 'Living Surfaces',
    blurb: 'Ink on paper that never dries : hatching and calligraphic strokes drawing and lifting themselves, as a pen plotter that keeps changing its mind.',
    world: 'parametric',
    palette: [[0.86, 0.83, 0.76, 1], [0.3, 0.27, 0.24, 1], [0.08, 0.08, 0.09, 1]],
    sources: ['gen-brushes'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-brushes': ['Ink hatching', 'Calligraphy'] },
    pickInputs: { 'gen-brushes': { angle: [0.6, 0.785, 1.1] }, 'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(draw|pen|penX|penY|brush|paint|colorPick|hatch|sync|replay|count|freeze|groundOp|ground|stroke|undo|clear|bloom|lift|haze|brightness|contrast|gamma)$' }
  }),
  // Diffusion : colors carried on curves spread into a soft field, kept dark and matte (its
  // presets, the Vibe at source mix 1, a World with no haze : the gradient is the air).
  mk({
    id: 'soft-field', name: 'Soft Field', family: 'Living Surfaces',
    blurb: 'Curves carrying a color on each side drift through the dark, and the colors spread between them into one slow, matte gradient.',
    world: 'parametric',
    palette: [[0.018, 0.018, 0.022, 1], [0.3, 0.3, 0.32, 1], [0.62, 0.5, 0.36, 1]],
    sources: ['gen-diffuse'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: {'gen-diffuse': ['Ash and ochre', 'Slate dusk', 'Oxblood', 'Moss', 'Bruise', 'Slow breath', 'Wide field', 'Banded', 'Hard edges']},
    pickInputs: { 'fx-grade': { brightness: [0], contrast: [1.02, 1.08], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    blends: ['normal'],
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(curves|tool|colorPick|detail|people|levels|groundOp|bands|picture|audio|count|sens|trail|width|bend|bloom|lift|haze|brightness|contrast|gamma)$' }
  }),
  mk({
    id: 'contour-field', name: 'Contour Field', family: 'Living Surfaces',
    blurb: 'A moving field you never see, cut into its brightness levels; each level line carries two colors that spread into a soft, shifting map.',
    world: 'parametric',
    palette: [[0.018, 0.018, 0.022, 1], [0.3, 0.3, 0.32, 1], [0.62, 0.5, 0.36, 1]],
    sources: ['gen-diffuse'],
    stack: [['gen-diffuse'], ['drift-field', 'swell', 'dye-field']],
    reads: { 'gen-diffuse': 1 },
    muted: [1],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: {'gen-diffuse': ['Contours', 'Picture contours']},
    // (darkness and the layer Grade's exposure are never swept : the motion took
    // darkness to 0.6 and the frame to 0.07, and a Grade's brightness swung by
    // ±0.6 blacked the whole layer; the same Grade guard on every Diffusion and
    // Living Brushes theme)
    pickInputs: { 'gen-diffuse': { curves: [4], levels: [4, 5, 6, 7] }, 'fx-grade': { brightness: [0], contrast: [1.02, 1.08], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    blends: ['normal'],
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(curves|tool|colorPick|detail|people|levels|groundOp|bands|picture|audio|count|sens|trail|width|bend|bloom|lift|haze|darkness|brightness|contrast|gamma)$' }
  }),
  mk({
    id: 'gradient-wake', name: 'Gradient Wake', family: 'Living Surfaces',
    blurb: 'Drifting particles you never see leave paths of color behind it, and the paths spread into a soft field that dissolves from their tails.',
    world: 'parametric',
    palette: [[0.018, 0.018, 0.022, 1], [0.3, 0.3, 0.32, 1], [0.62, 0.5, 0.36, 1]],
    sources: ['gen-diffuse'],
    stack: [['gen-diffuse'], ['particle-drift']],
    reads: { 'gen-diffuse': 1 },
    muted: [1],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: {'gen-diffuse': ['Paths of light']},
    pickInputs: { 'gen-diffuse': { curves: [3], sens: [1], trail: [0.6, 0.75], reach: [0.68, 0.8], darkness: [0.05, 0.15], width: [0.2, 0.3] }, 'particle-drift': { count: [24, 32], speed: [1.2, 2], size: [0.12, 0.2] }, 'fx-grade': { brightness: [0], contrast: [1.02, 1.08], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    blends: ['normal'],
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(curves|tool|colorPick|detail|people|levels|groundOp|bands|picture|audio|count|sens|trail|width|bend|bloom|lift|haze|brightness|contrast|gamma)$' }
  }),
  mk({
    id: 'liquid-metal', name: 'Liquid Metal', family: 'Living Surfaces',
    blurb: "Strokes of molten chrome writing themselves on a dark page, fusing where they cross, and when the lamp goes round every reflection slides along them.",
    world: 'parametric',
    palette: [[0.02, 0.02, 0.025, 1], [0.3, 0.32, 0.36, 1], [0.92, 0.94, 0.98, 1]],
    sources: ['gen-relief'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: {'gen-relief': ['Liquid chrome', 'Flowing chrome', 'Prism flow', 'Slow mercury', 'Fused drops', 'Oil slick', 'Melting']},
    pickInputs: { 'gen-relief': { orbit: [0.1, 0.2, -0.15], rate: [0.6, 0.9, 1.2] }, 'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(rough|chaos|dents|grain|flow|bands|draw|mode|brush|mirror|fold|follow|colorPick|sideUse|side|groundOp|audio|ribs|material|from|bloom|lift|haze)$' }
  }),
  mk({
    id: 'mercury', name: 'Mercury', family: 'Living Surfaces',
    blurb: 'Strokes of liquid metal with bands of light running along them by themselves, sometimes split into a prism along their edges.',
    world: 'parametric',
    palette: [[0.015, 0.015, 0.02, 1], [0.3, 0.32, 0.38, 1], [0.95, 0.96, 1, 1]],
    sources: ['gen-relief'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: {'gen-relief': ['Flowing chrome', 'Prism flow', 'Liquid gold', 'Slow mercury', 'Racing bands']},
    pickInputs: { 'gen-relief': { rate: [0.6, 0.9, 1.2] }, 'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(rough|chaos|dents|grain|flow|bands|draw|mode|brush|mirror|fold|follow|colorPick|sideUse|side|groundOp|audio|ribs|material|from|bloom|lift|haze)$' }
  }),
  mk({
    id: 'clay-studio', name: 'Clay Studio', family: 'Living Surfaces',
    blurb: "Rolls of modeling clay and molded plastic laid on a pale table by an unseen hand, under one soft lamp.",
    world: 'parametric',
    palette: [[0.08, 0.07, 0.06, 1], [0.5, 0.35, 0.25, 1], [0.92, 0.88, 0.8, 1]],
    sources: ['gen-relief'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: {'gen-relief': ['Modeling clay', 'Recycled plastic']},
    pickInputs: { 'gen-relief': { orbit: [0.03, 0.06], rate: [0.7, 1] }, 'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(flow|bands|draw|mode|brush|mirror|fold|follow|colorPick|sideUse|side|groundOp|audio|ribs|material|from|bloom|lift|haze)$' }
  }),
  mk({
    id: 'engraver', name: 'Engraver', family: 'Living Surfaces',
    blurb: "Ribbed brass and carved steel, line upon line, or a mirror turning them into an ornament.",
    world: 'parametric',
    palette: [[0.02, 0.018, 0.015, 1], [0.35, 0.25, 0.12, 1], [0.9, 0.72, 0.38, 1]],
    sources: ['gen-relief'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: {'gen-relief': ['Ribbed brass', 'Carved steel', 'Mandala']},
    pickInputs: { 'gen-relief': { orbit: [0.08, 0.15], ribs: [4, 6, 8] }, 'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(flow|bands|draw|mode|brush|mirror|fold|follow|colorPick|sideUse|side|groundOp|audio|ribs|material|from|bloom|lift|haze)$' }
  }),
  mk({
    id: 'geometer', name: 'Geometer', family: 'Living Surfaces',
    blurb: "A compass at work : circles and rules drawn one by one in gold, each standing on the places the last one made, turning under the lamp.",
    world: 'parametric',
    palette: [[0.02, 0.02, 0.03, 1], [0.35, 0.28, 0.14, 1], [0.92, 0.76, 0.42, 1]],
    sources: ['gen-relief'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: {'gen-relief': ['Compass']},
    pickInputs: { 'gen-relief': { orbit: [0.1, 0.18, -0.12], speed: [0.45, 0.6, 0.75], size: [0.16, 0.22, 0.28] }, 'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(flow|bands|draw|mode|brush|mirror|fold|follow|colorPick|sideUse|side|groundOp|audio|ribs|material|from|bloom|lift|haze)$' }
  }),
  mk({
    id: 'soap-skin', name: 'Soap Skin', family: 'Living Surfaces',
    blurb: "Bubbles of soap film drawn across the dark, their thin-film colors running as they thicken and thin.",
    world: 'parametric',
    palette: [[0.01, 0.01, 0.015, 1], [0.2, 0.15, 0.3, 1], [0.8, 0.9, 0.85, 1]],
    sources: ['gen-relief'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: {'gen-relief': ['Soap film']},
    pickInputs: { 'gen-relief': { filmThick: [0.15, 0.25, 0.35], orbit: [0.05, 0.12] }, 'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(flow|bands|draw|mode|brush|mirror|fold|follow|colorPick|sideUse|side|groundOp|audio|ribs|material|from|bloom|lift|haze)$' }
  }),
  mk({
    id: 'chrome-type', name: 'Chrome Type', family: 'Living Surfaces',
    blurb: "Words blown up into liquid chrome, soap or candy, live, the lamp sliding round them.",
    world: 'parametric',
    palette: [[0.02, 0.02, 0.025, 1], [0.3, 0.3, 0.34, 1], [0.92, 0.92, 0.96, 1]],
    sources: ['gen-text'],
    stackFx: [['node-inflate']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: {'node-inflate': ['Liquid chrome', 'Flowing chrome', 'Prism letters', 'Molten gold', 'Soft chrome', 'Gold', 'Soap letters', 'Oil-slick chrome']},
    // (from their alpha : a dark or colored letter is below any brightness threshold)
    pickInputs: { 'node-inflate': { from: [0], threshold: [0.5] }, 'gen-text': { size: [0.25, 0.33, 0.42], posX: [-0.08, 0, 0.08], posY: [-0.08, 0, 0.08], angle: [-0.12, 0, 0.12], drift: [0, 0.04, 0.08] }, 'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(flow|bands|draw|mode|brush|mirror|fold|follow|colorPick|sideUse|side|groundOp|audio|ribs|material|from|bloom|lift|haze)$' }
  }),
  mk({
    id: 'holo-foil', name: 'Holo Foil', family: 'Living Surfaces',
    blurb: 'Words and shapes pressed in holographic foil : silver that turns to color at an angle, flakes that flash as the lamp goes round.',
    world: 'parametric',
    palette: [[0.02, 0.02, 0.025, 1], [0.32, 0.32, 0.36, 1], [0.94, 0.94, 0.97, 1]],
    sources: ['gen-text', 'shapes', 'organic'],
    stackFx: [['node-inflate']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'node-inflate': ['Silver foil', 'Holo foil'] },
    pickInputs: { 'node-inflate': { from: [0, 1], threshold: [0.45], orbit: [0.25, 0.4, -0.3] }, 'gen-text': { size: [0.25, 0.33, 0.42], posX: [-0.08, 0, 0.08], posY: [-0.08, 0, 0.08], angle: [-0.12, 0, 0.12], drift: [0, 0.04] } },
    layerFx: [],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(flow|bands|draw|mode|brush|mirror|fold|follow|colorPick|sideUse|side|groundOp|audio|ribs|material|from|bloom|lift|haze)$' }
  }),
  mk({
    id: 'print-shop', name: 'Print Shop', family: 'Living Surfaces',
    blurb: 'The picture run off a press : newsprint dots, CMYK slipping out of register, riso inks starved on the drum, a dithered ink on paper.',
    world: 'parametric',
    palette: [[0.08, 0.08, 0.1, 1], [0.5, 0.48, 0.45, 1], [0.95, 0.93, 0.88, 1]],
    sources: ['organic', 'shapes', 'congeal', 'filaments', 'dye-field', 'gen-text'],
    stackFx: [['fx-halftone', 'fx-riso', 'fx-dither']],
    presets: { 'fx-halftone': ['Newsprint', 'CMYK', 'Cheap CMYK', 'Two inks', 'Line screen', 'Comic'], 'fx-riso': ['Pink and blue', 'Three inks', 'Teal and orange', 'Black and red', 'Riso dots', 'Worn drum'], 'fx-dither': ['Ink on paper', 'Diffused print', 'Line engraving', 'Cross-hatch', 'Blueprint'] },
    layerFx: [],
    blends: ['normal', 'multiply'], layers: [1, 1], useB: 0.4, feedback: 0, density: 0.5, drift: 0.15,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 }
  }),
  mk({
    id: 'glasshouse', name: 'Glasshouse', family: 'Living Surfaces',
    blurb: 'A soft world seen through glass : fluted, reeded, cathedral or rained on, the color split at every edge.',
    world: 'sublimated',
    palette: [[0.03, 0.035, 0.04, 1], [0.24, 0.3, 0.32, 1], [0.82, 0.86, 0.84, 1]],
    sources: ['organic', 'dye-field', 'congeal', 'filaments', 'drift-field'],
    stackFx: [['fx-glass', 'fx-rain-pane']],
    presets: { 'fx-glass': ['Fluted', 'Fluted, lying down', 'Reeded', 'Cathedral', 'Hammered', 'Shower door'], 'fx-rain-pane': ['Window rain', 'Drizzle', 'Night window'] },
    layerFx: [],
    blends: ['screen', 'normal'], layers: [1, 2], useB: 0.4, feedback: 0, density: 0.45, drift: 0.2
  }),
  mk({
    id: 'oil-on-water', name: 'Oil on Water', family: 'Living Surfaces',
    blurb: "A slick of thin film over a slow dark ground : every thickness its own color, drifting in currents.",
    world: 'parametric',
    palette: [[0.02, 0.02, 0.03, 1], [0.25, 0.2, 0.35, 1], [0.7, 0.85, 0.8, 1]],
    sources: ['ground', 'contour', 'differential', 'drift-field'],
    stackFx: [['fx-thinfilm']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: {'fx-thinfilm': ['Oil slick', 'Petrol puddle', 'Soap bubble', 'Racing']},
    // (keep low : the film's own light, the ground only thickens it, however dark it is)
    pickInputs: { 'fx-thinfilm': { keep: [0, 0.15, 0.3], swirl: [0.45, 0.6, 0.8], follow: [0.3, 0.5, 0.7] }, 'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [1], lift: [0], gamma: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(flow|bands|draw|mode|brush|mirror|fold|follow|colorPick|sideUse|side|groundOp|audio|ribs|material|from|bloom|lift|haze)$' }
  }),
  mk({
    id: 'pelt', name: 'Pelt', family: 'Living Surfaces',
    blurb: 'A coat of real hairs under a studio lamp, breathing in a slow wind. Drag on the preview to comb it : your marks show as on velvet, then heal.',
    world: 'parametric',
    palette: [[0.04, 0.03, 0.02, 1], [0.3, 0.2, 0.12, 1], [0.8, 0.65, 0.5, 1]],
    sources: ['gen-fur'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-fur': ['Brown coat', 'Mink', 'Silver fox', 'Black bear', 'Highland', 'Velvet', 'Plush', 'Moss', 'Sheep', 'Wet otter'] },
    pickInputs: {
      'gen-fur': { wind: [0.08, 0.14, 0.22] },
      'fx-grain': { character: [1], amount: [0.02, 0.04], parasites: [0], chroma: [0] },
      'fx-grade': { brightness: [0], contrast: [1.06, 1.14], saturation: [1], lift: [0], gamma: [0.95, 1] }
    },
    layerFx: ['fx-grade', 'fx-grain'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(density|brush|hold|heal|flow|marks|side|sideUse|ground|audio|audioPart|bloom|lift|haze)$' }
  }),
  mk({
    id: 'big-cat', name: 'Big Cat', family: 'Living Surfaces',
    blurb: 'Spots and stripes in a living coat : a tiger, a leopard, a zebra, the marks parting and rippling with the hair as the wind goes through.',
    world: 'parametric',
    palette: [[0.03, 0.02, 0.015, 1], [0.6, 0.35, 0.12, 1], [0.95, 0.8, 0.5, 1]],
    sources: ['gen-fur'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-fur': ['Tiger', 'Leopard', 'Zebra'] },
    pickInputs: {
      'gen-fur': { wind: [0.12, 0.2, 0.3], whorl: [0.1, 0.25, 0.4], markScale: [4, 6, 8, 10] },
      'fx-grade': { brightness: [0], contrast: [1.08, 1.16], saturation: [1, 1.05], lift: [0], gamma: [1] }
    },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(density|brush|hold|heal|flow|marks|side|sideUse|ground|audio|audioPart|bloom|lift|haze)$' }
  }),
  mk({
    id: 'gale', name: 'Gale', family: 'Living Surfaces',
    blurb: 'The sound as wind : its mids send gusts running through a long coat, and the hits re-part the whole of it.',
    world: 'parametric',
    palette: [[0.03, 0.03, 0.03, 1], [0.3, 0.3, 0.32, 1], [0.85, 0.85, 0.88, 1]],
    sources: ['gen-fur'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-fur': ['Hears the room'] },
    pickInputs: {
      'gen-fur': { audio: [0.7, 0.85, 1], length: [0.06, 0.09, 0.13], wind: [0.1, 0.2], spring: [0.6, 0.8] },
      'fx-grade': { brightness: [0], contrast: [1.06, 1.12], saturation: [1], lift: [0], gamma: [1] }
    },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(density|brush|hold|heal|flow|marks|side|sideUse|ground|audio|audioPart|bloom|lift|haze)$' }
  }),
  mk({
    id: 'furred-letters', name: 'Furred Letters', family: 'Living Surfaces',
    blurb: 'Words grown in fur : the hair only grows where the letters below are bright, on a dark ground, breathing in the wind. Drag to comb them.',
    world: 'parametric',
    palette: [[0.01, 0.01, 0.01, 1], [0.4, 0.28, 0.2, 1], [0.9, 0.8, 0.7, 1]],
    sources: ['gen-fur'],
    // the letters below, seen only through the fur that grows on them
    stack: [['gen-text'], ['gen-fur']],
    muted: [0],
    reads: { 'gen-fur': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-fur': ['Grown on a layer'] },
    pickInputs: {
      'gen-text': { size: [0.4, 0.55, 0.7] },
      'gen-fur': { length: [0.02, 0.03, 0.045], lie: [0.5, 0.65], wind: [0.08, 0.15] },
      'fx-grade': { brightness: [0], contrast: [1.05, 1.1], saturation: [1], lift: [0], gamma: [1] }
    },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(density|brush|hold|heal|flow|marks|side|sideUse|ground|audio|audioPart|bloom|lift|haze)$' }
  }),
  mk({
    id: 'singing-plate', name: 'Singing Plate', family: 'Living Surfaces',
    blurb: 'Sand on a vibrating plate : the grains gather on the still lines of the note it rings at, and dance off to a new figure every few seconds.',
    world: 'parametric',
    palette: [[0.02, 0.02, 0.03, 1], [0.3, 0.3, 0.32, 1], [0.95, 0.95, 0.92, 1]],
    sources: ['gen-sandplate'],
    // (the plate is the whole picture : nothing shows through it)
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-sandplate': ['Steel plate', 'Spun brass', 'Rusted sheet', 'Salt on slate', 'Black mirror', 'Felt table', 'Soot on paper', 'Fine mesh', 'Dunes'] },
    pickInputs: {
      'gen-sandplate': { every: [5, 8, 12], order: [9, 12, 15, 18], glide: [0.5, 0.8, 1.2] },
      'fx-grain': { character: [1], amount: [0.03, 0.05], parasites: [0], chroma: [0] },
      'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [0.95, 1], lift: [0], gamma: [1] }
    },
    layerFx: ['fx-grade', 'fx-grain'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(grains|grainSize|sync|surface|shape|rotate|every|audio|side|ground|bloom|lift|haze)$' }
  }),
  mk({
    id: 'listening-plate', name: 'Listening Plate', family: 'Living Surfaces',
    blurb: 'A plate that hears : the loudest frequencies pick the figure, redrawn on the next accent, and the level shakes the sand. In silence everything rests.',
    world: 'parametric',
    palette: [[0.02, 0.02, 0.03, 1], [0.25, 0.25, 0.28, 1], [0.95, 0.95, 0.92, 1]],
    sources: ['gen-sandplate'],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-sandplate': ['Listening'] },
    pickInputs: {
      'gen-sandplate': { audio: [0.7, 0.85, 1], surface: [0, 3, 4], order: [9, 12, 16] },
      'fx-grade': { brightness: [0], contrast: [1.04, 1.1], saturation: [1], lift: [0], gamma: [1] }
    },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(grains|grainSize|sync|surface|shape|rotate|every|audio|side|ground|bloom|lift|haze)$' }
  }),
  mk({
    id: 'sand-over', name: 'Sand Over', family: 'Living Surfaces',
    blurb: 'Only the sand, standing on a moving picture below : the plate gone, its lines drawn in white grains over whatever plays under them.',
    world: 'parametric',
    palette: [[0.03, 0.03, 0.04, 1], [0.3, 0.32, 0.35, 1], [0.95, 0.95, 0.92, 1]],
    sources: ['gen-sandplate', 'contour', 'differential', 'slabs', 'ground'],
    // (the picture below, the sand on top, always)
    stack: [['contour', 'differential', 'slabs', 'ground'], ['gen-sandplate']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-sandplate': ['Steel plate', 'Salt on slate', 'Fine mesh'] },
    pickInputs: {
      'gen-sandplate': { ground: [0], order: [12, 18, 24], every: [6, 10] },
      'fx-grade': { brightness: [0], contrast: [1, 1.06], saturation: [0.9, 1], lift: [0], gamma: [1] }
    },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(grains|grainSize|sync|surface|shape|rotate|every|audio|side|ground|bloom|lift|haze)$' }
  }),
  // ── Hyperspace : objects of four, five and six dimensions ──
  mk({
    id: 'tesseract-room', name: 'Tesseract Room', family: 'Space',
    blurb: 'A hypercube turning through the fourth dimension, its inner cube coming out on the bar.',
    world: 'synthetic',
    context: { haze: 0, bloom: 0.08, trails: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    palette: [K, [0.18, 0.2, 0.26, 1], [0.94, 0.95, 0.97, 1]],
    sources: ['gen-hyperspace'],
    stack: [['gen-hyperspace']],
    bgSources: ['solid-color'], bgOpacity: 0,
    presets: { 'gen-hyperspace': ['Tesseract', 'Inside out on the bar', 'Between dimensions', 'Five-cube cathedral', 'Six-cube', 'Shadow of a hypercube'] },
    layerFx: [],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.45,
    vibe: { mixSrc: 1 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(shape|project|look|colorBy|palette|turnPlane|turnSync|echo|hits|audio|pulse|side|ground|dimension)$' }
  }),
  mk({
    id: 'polytope-shells', name: 'Polytope Shells', family: 'Space',
    blurb: 'The 120-cell, the 600-cell and a Clifford torus seen from the sphere : nested shells of circles, turning through one another.',
    world: 'synthetic',
    context: { haze: 0, bloom: 0.1, trails: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    palette: [K, [0.18, 0.2, 0.26, 1], [0.94, 0.95, 0.97, 1]],
    sources: ['gen-hyperspace'],
    stack: [['gen-hyperspace']],
    bgSources: ['solid-color'], bgOpacity: 0,
    presets: { 'gen-hyperspace': ['Stereographic 120-cell', '600-cell bloom', 'Clifford torus', 'Tubes of the 24-cell', 'Cross-polytope prism', 'Simplex echoes'] },
    layerFx: [],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.45,
    vibe: { mixSrc: 1 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(shape|project|look|colorBy|palette|turnPlane|turnSync|echo|hits|audio|pulse|side|ground|dimension)$' }
  }),
  // ── Folding Chain : one thread condensing into a knot ──
  mk({
    id: 'folding-genome', name: 'Folding Genome', family: 'Space',
    blurb: 'One long thread condensing into a dense ball where every stretch keeps its own territory, red stretches flaring, then unfolding again.',
    world: 'synthetic',
    context: { haze: 0, bloom: 0.06, trails: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    palette: [K, [0.18, 0.2, 0.26, 1], [0.94, 0.95, 0.97, 1]],
    sources: ['gen-foldchain'],
    stack: [['gen-foldchain']],
    bgSources: ['solid-color'], bgOpacity: 0,
    presets: { 'gen-foldchain': ['Fractal globule', 'Territories', 'Loop rosettes', 'Breathing on two bars', 'Slow unfolding', 'Dense knot'] },
    layerFx: [],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.45,
    vibe: { mixSrc: 1 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(beads|foldMode|look|palette|beatFold|cycle|smooth|active|hits|audio|audioHeat|side|ground|speed|ease)$' }
  }),
  mk({
    id: 'living-thread', name: 'Living Thread', family: 'Space',
    blurb: 'A glowing thread crumpling and loosening in the dark, its active stretches flaring like signals running along it.',
    world: 'synthetic',
    context: { haze: 0, bloom: 0.1, trails: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    palette: [K, [0.18, 0.2, 0.26, 1], [0.94, 0.95, 0.97, 1]],
    sources: ['gen-foldchain'],
    stack: [['gen-foldchain']],
    bgSources: ['solid-color'], bgOpacity: 0,
    presets: { 'gen-foldchain': ['Glowing thread', 'Crumpled ember', 'White thread', 'Phosphor coil', 'Neon wire', 'Listening chain'] },
    layerFx: [],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.45,
    vibe: { mixSrc: 1 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(beads|foldMode|look|palette|beatFold|cycle|smooth|active|hits|audio|audioHeat|side|ground|speed|ease)$' }
  }),
  // ── Automata : a page of an unknown script ──
  mk({
    id: 'alien-script', name: 'Alien Script', family: 'Minimal / Structural',
    blurb: 'A page of an unknown alphabet : mirrored glyphs like insects or runes, circuit traces running out of them to round pads, rewritten one after the other.',
    world: 'parametric',
    palette: [K, [0.3, 0.3, 0.32, 1], [0.95, 0.95, 0.95, 1]],
    sources: ['gen-automata'],
    stack: [['gen-automata']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-automata': ['Alien page', 'Circuit insects', 'Typewriter', 'Rune history', 'Swarm sheet', 'Gradient script', 'Signal board', 'Pixel runes'] },
    // glyphs keep coming by themselves
    pickInputs: { 'gen-automata': { rate: [0.4, 0.8, 1.2] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.05, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(cols|rows|layout|detail|seed|sync|order|morph|look|symmetry|varyBy|hits|audio|side|ground|invert|stretch|bloom|lift|haze)$' }
  }),
  mk({
    id: 'rune-morph', name: 'Rune Morph', family: 'Minimal / Structural',
    blurb: 'One glyph at a time, large, breaking into a dot matrix whose points fly to the next shape, or the page beside the newest one.',
    world: 'parametric',
    palette: [K, [0.3, 0.3, 0.32, 1], [0.95, 0.95, 0.95, 1]],
    sources: ['gen-automata'],
    stack: [['gen-automata']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-automata': ['Single rune', 'Dot-matrix morph', 'Listening glyphs'] },
    pickInputs: { 'gen-automata': { morph: [2], rate: [0.3, 0.5, 0.8] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0.15, haze: 0, bloom: 0.08, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(cols|rows|layout|detail|seed|sync|order|morph|look|symmetry|varyBy|hits|audio|side|ground|invert|stretch|bloom|lift|haze)$' }
  }),
  mk({
    id: 'written-picture', name: 'Written Picture', family: 'Feedback / Afterimage',
    blurb: 'A moving picture below, unseen, read back as a page of glyphs : where it is bright the glyphs stand bold, where it is dark the page is empty.',
    world: 'parametric',
    palette: [K, [0.3, 0.3, 0.32, 1], [0.95, 0.95, 0.95, 1]],
    sources: ['gen-automata'],
    // the picture, muted : seen only through the glyphs (lit pictures, or the page stays empty)
    stack: [['cloud-study', 'op-art', 'scan'], ['gen-automata']],
    muted: [0],
    reads: { 'gen-automata': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-automata': ['Alien page', 'Swarm sheet', 'Typewriter'] },
    pickInputs: { 'gen-automata': { side: [1], cols: [10, 12], rows: [6, 8], rate: [0.8, 1.5] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(cols|rows|layout|detail|seed|sync|order|morph|look|symmetry|varyBy|hits|audio|side|ground|invert|stretch|bloom|lift|haze)$' }
  }),
  // ── One Line : a picture as one continuous pen line ──
  mk({
    id: 'one-line', name: 'One Line', family: 'Minimal / Structural',
    blurb: 'A picture drawn as one pen line that never lifts and trembles like a hand-drawn film : a moon whose light turns, a face, a dancing figure, a spiral, ripples.',
    world: 'parametric',
    palette: [K, [0.3, 0.3, 0.32, 1], [0.95, 0.92, 0.84, 1]],
    sources: ['gen-oneline'],
    stack: [['gen-oneline']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-oneline': ['Moonline', 'Pen portrait', 'Dancing line', 'Plotter', 'Chalk spiral', 'Neon ripples', 'Fine thread', 'Stipple and thread'] },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    // (no dither : it breaks a thin line into dashes)
    vibe: { mixSrc: 1, dither: 0 },
    context: { trails: 0, haze: 0, bloom: 0.04, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(picture|dots|invert|rate|hits|audioTremble|audioDraw|amount|travel|drawTime|cut|stability|contrast|dotSize|bloom|lift|haze)$' }
  }),
  mk({
    id: 'line-dancer', name: 'Line Dancer', family: 'Feedback / Afterimage',
    blurb: 'A moving picture below, unseen, redrawn live as one trembling pen line : drifting shapes, a billowing cloud, followed as they move.',
    world: 'parametric',
    palette: [K, [0.3, 0.3, 0.32, 1], [0.95, 0.92, 0.84, 1]],
    sources: ['gen-oneline'],
    // the picture, muted : seen only through the line (lit pictures with form)
    // (subjects on a dark ground : a full-frame texture would spread the line evenly)
    stack: [['shapes', 'oil-cloud'], ['gen-oneline']],
    muted: [0],
    reads: { 'gen-oneline': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-oneline': ['Moonline', 'Dancing line', 'Fine thread', 'Neon ripples', 'Scribble storm'] },
    // more dots : a moving picture needs them to read
    pickInputs: { 'gen-oneline': { dots: [3200, 4500, 6000], stability: [0.5, 0.7], cut: [0.15, 0.25] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    // (no dither : it breaks a thin line into dashes)
    vibe: { mixSrc: 1, dither: 0 },
    context: { trails: 0.12, haze: 0, bloom: 0.04, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(picture|dots|invert|rate|hits|audioTremble|audioDraw|amount|travel|drawTime|cut|stability|contrast|dotSize|bloom|lift|haze)$' }
  }),
  mk({
    id: 'listening-line', name: 'Listening Line', family: 'Minimal / Structural',
    blurb: 'One pen line that listens : the sound draws it out and pulls it back, shakes it, and on a hit plans it anew and writes it on again.',
    world: 'parametric',
    palette: [K, [0.3, 0.3, 0.32, 1], [0.95, 0.92, 0.84, 1]],
    sources: ['gen-oneline'],
    stack: [['gen-oneline']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-oneline': ['Listening line', 'Crawling pen', 'Heavy ink', 'Pen portrait'] },
    pickInputs: { 'gen-oneline': { audioTremble: [0.3, 0.6], hits: [0.2, 0.4], audioDraw: [0.35, 0.5] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    // (no dither : it breaks a thin line into dashes)
    vibe: { mixSrc: 1, dither: 0 },
    context: { trails: 0.1, haze: 0, bloom: 0.04, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(picture|dots|invert|rate|hits|audioTremble|audioDraw|amount|travel|drawTime|cut|stability|contrast|dotSize|bloom|lift|haze)$' }
  }),
  // ── Quasicrystal Tiling : the endless rhombus floor ──
  mk({
    id: 'penrose-floor', name: 'Penrose Floor', family: 'Optical / Op-Art',
    blurb: 'An endless floor of colored rhombi that never repeats : patches flip while the order holds, and now and then a wave of flips crosses it.',
    world: 'parametric',
    palette: [K, [0.3, 0.3, 0.32, 1], [0.95, 0.95, 0.95, 1]],
    sources: ['gen-quasi'],
    stack: [['gen-quasi']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-quasi': ['Penrose floor', 'Eightfold tiles', 'Twelvefold mosaic', 'Ceramic gaps', 'Drifting crystal', 'Rings of flips'] },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.04, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { mods: [1, 2], rate: [0.01, 0.05], skip: '^(symmetry|draw|colorBy|sync|hits|audio|pulse|groundOpacity|gap|bloom|lift|haze)$' }
  }),
  mk({
    id: 'flip-lines', name: 'Flip Lines', family: 'Minimal / Structural',
    blurb: 'A quasicrystal drawn in lines only, on a dark ground : the tiles that flip light up as the order shifts.',
    world: 'parametric',
    palette: [K, [0.3, 0.3, 0.32, 1], [0.95, 0.95, 0.95, 1]],
    sources: ['gen-quasi'],
    stack: [['gen-quasi']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-quasi': ['Blueprint', 'Gold leaf lines', 'Seventeen'] },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0.1, haze: 0, bloom: 0.08, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { mods: [1, 2], rate: [0.01, 0.05], skip: '^(symmetry|draw|colorBy|sync|hits|audio|pulse|groundOpacity|gap|bloom|lift|haze)$' }
  }),
  mk({
    id: 'quasi-mosaic', name: 'Quasicrystal Mosaic', family: 'Feedback / Afterimage',
    blurb: 'A moving picture below, unseen, read back as a mosaic of rhombi that never repeats : each tile takes the color under it.',
    world: 'parametric',
    palette: [K, [0.3, 0.3, 0.32, 1], [0.95, 0.95, 0.95, 1]],
    sources: ['gen-quasi'],
    // the picture, muted : seen only through the tiles
    // (lit, colored pictures : a dark one leaves a dark mosaic)
    stack: [['cloud-study', 'op-art', 'solid-color'], ['gen-quasi']],
    muted: [0],
    reads: { 'gen-quasi': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-quasi': ['Mosaic window'] },
    pickInputs: { 'gen-quasi': { colorBy: [3], size: [0.018, 0.025, 0.035] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { mods: [1, 2], rate: [0.01, 0.05], skip: '^(symmetry|draw|colorBy|sync|hits|audio|pulse|groundOpacity|gap|bloom|lift|haze)$' }
  }),
  // ── Echo Lines : one curve stacked into a landscape ──
  mk({
    id: 'echo-ridges', name: 'Echo Ridges', family: 'Data / Parametric',
    blurb: 'One moving curve copied back into the distance with a time delay, the hidden lines removed : ridges of flat color or white lines on black.',
    world: 'parametric',
    palette: [K, [0.3, 0.3, 0.32, 1], [0.95, 0.95, 0.95, 1]],
    sources: ['gen-echolines'],
    stack: [['gen-echolines']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-echolines': ['Three bands', 'Pulse ridges', 'Noise mountains', 'Sideways drift', 'Flowing colors', 'Butterfly'] },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.04, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { mods: [1, 2], rate: [0.01, 0.06], skip: '^(source|copies|look|count|colorFlow|mirror|direction|hits|row|groundOpacity|bloom|lift|haze)$' }
  }),
  mk({
    id: 'picture-ridges', name: 'Picture Ridges', family: 'Feedback / Afterimage',
    blurb: 'One row of a moving picture, unseen, becomes a line that travels back into a landscape : the picture passes through as ridges.',
    world: 'parametric',
    palette: [K, [0.3, 0.3, 0.32, 1], [0.95, 0.95, 0.95, 1]],
    sources: ['gen-echolines'],
    // (pictures lit across the frame : a dark row is a flat line)
    stack: [['cloud-study', 'op-art', 'noise'], ['gen-echolines']],
    muted: [0],
    reads: { 'gen-echolines': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-echolines': ['Picture rows'] },
    pickInputs: { 'gen-echolines': { source: [5], row: [0.35, 0.5, 0.65], look: [0, 1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.03, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { mods: [1, 2], rate: [0.01, 0.05], skip: '^(source|copies|look|count|colorFlow|mirror|direction|hits|row|groundOpacity|bloom|lift|haze)$' }
  }),
  mk({
    id: 'line-sea', name: 'Line Sea', family: 'Cinematic / Atmospheric',
    blurb: 'Waves of copied lines fading into the distance, reflected under a horizon or mirrored like wings.',
    world: 'sublimated',
    palette: [K, [0.1, 0.14, 0.22, 1], [0.85, 0.9, 0.95, 1]],
    sources: ['gen-echolines'],
    stack: [['gen-echolines']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-echolines': ['Mirror sea', 'Butterfly', 'Noise mountains'] },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0.1, haze: 0.05, bloom: 0.06, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { mods: [1, 2], rate: [0.008, 0.04], skip: '^(source|copies|look|count|colorFlow|mirror|direction|hits|row|groundOpacity|bloom|lift|haze)$' }
  }),
  // ── Reaction, multi-scale turing : patterns inside patterns ──
  mk({
    id: 'diatoms', name: 'Diatoms', family: 'Organic / Reaction-Diffusion',
    blurb: 'Several scales of pattern competing at every point, turned about the center : shells and snowflakes like tiny algae under a microscope.',
    world: 'sublimated',
    palette: [K, [0.2, 0.12, 0.16, 1], [0.95, 0.85, 0.7, 1]],
    sources: ['reaction'],
    stack: [['reaction']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { reaction: ['Diatom', 'Ninefold shell', 'Snowflake'] },
    pickInputs: { reaction: { mode: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.04, depth: 0.1, lightGlow: 0, pbrTexture: 0 },
    motion: { skip: '^(mode|scales|symmetry|fineSymmetry|palette|feed|kill|audio|audioBands|bloom|lift|haze)$' }
  }),
  mk({
    id: 'molten-land', name: 'Molten Land', family: 'Organic / Reaction-Diffusion',
    blurb: 'Patterns nested in patterns, lit as land : a crust cooling in the hollows and white heat on the ridges, always on the move.',
    world: 'sublimated',
    palette: [K, [0.3, 0.08, 0.02, 1], [1, 0.85, 0.5, 1]],
    sources: ['reaction'],
    stack: [['reaction']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { reaction: ['Molten ground', 'Boiling'] },
    pickInputs: { reaction: { mode: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.12, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { skip: '^(mode|scales|symmetry|fineSymmetry|palette|feed|kill|audio|audioBands|bloom|lift|haze)$' }
  }),
  mk({
    id: 'nested-patterns', name: 'Nested Patterns', family: 'Organic / Reaction-Diffusion',
    blurb: 'A field where every scale has its say : big forms carrying a finer lace, read as a microscope image, a contour map or a two-color lace.',
    world: 'sublimated',
    palette: [K, [0.2, 0.2, 0.22, 1], [0.95, 0.95, 0.93, 1]],
    sources: ['reaction'],
    stack: [['reaction']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { reaction: ['Microscope', 'Contour map', 'Two-color lace', 'Listening lace'] },
    pickInputs: { reaction: { mode: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.03, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { skip: '^(mode|scales|symmetry|fineSymmetry|palette|feed|kill|audio|audioBands|bloom|lift|haze)$' }
  }),
  // ── Stamp : one copy a note, piling up ──
  mk({
    id: 'stamp-rain', name: 'Stamp Rain', family: 'Minimal / Structural',
    blurb: 'Copies landing one by one, on their own or on every note you play : confetti, a keyboard of falling diamonds, a spiral blooming, snow piling up on the floor.',
    world: 'musical',
    palette: [K, [0.3, 0.22, 0.18, 1], [0.95, 0.6, 0.3, 1]],
    sources: ['gen-stamp'],
    stack: [['gen-stamp']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-stamp': ['Confetti keys', 'Keyboard rain', 'Spiral bloom', 'Lighten stars', 'Snow pile', 'Rising rings'] },
    // copies keep landing by themselves (a played keyboard adds its own)
    pickInputs: { 'gen-stamp': { auto: [2, 3, 4], notes: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.05, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(notes|channel|hits|auto|sync|trail|place|grid|picture|shape|cap|life|floor|blend|pitchTo|velTo|showcase|opacity|ground|bloom|lift|haze)$' }
  }),
  mk({
    id: 'rubber-stamps', name: 'Rubber Stamps', family: 'Minimal / Structural',
    blurb: 'Ink stamped onto paper, copy after copy, each a little off and a little lighter or darker : stars, blobs and diamonds printed into each other. Click or drag on the preview to print by hand.',
    world: 'parametric',
    palette: [[0.93, 0.9, 0.84, 1], [0.62, 0.12, 0.12, 1], [0.12, 0.22, 0.45, 1]],
    sources: ['gen-stamp'],
    stack: [['gen-stamp']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-stamp': ['Rubber stamps', 'Hand prints'] },
    pickInputs: {
      // (scattered by themselves : Hand prints lands where you click, all on one spot otherwise)
      'gen-stamp': { auto: [1, 1.5, 2.5], shape: [1, 3, 4, 5], place: [1, 3], trail: [0.04] },
      'fx-grain': { character: [1], amount: [0.04, 0.06], parasites: [0], chroma: [0] }
    },
    layerFx: ['fx-grain'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    // flat ink stays flat : no depth shading, no glow
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(notes|channel|hits|auto|sync|trail|place|grid|picture|shape|cap|life|floor|blend|pitchTo|velTo|showcase|opacity|ground|bloom|lift|haze)$' }
  }),
  mk({
    id: 'frozen-moments', name: 'Frozen Moments', family: 'Feedback / Afterimage',
    blurb: 'A moving picture below, unseen, kept only as copies : every beat or note freezes a moment of it into a print that piles up, the newest one shown large behind the others, or a grid of copies that all keep playing.',
    world: 'parametric',
    palette: [K, [0.3, 0.26, 0.22, 1], [0.92, 0.86, 0.78, 1]],
    sources: ['gen-stamp'],
    // the picture, muted : seen only as the copies it becomes
    // (lit pictures : a copy of a dark one is a dark patch on the dark ground)
    stack: [['cloud-study', 'op-art', 'scan'], ['gen-stamp']],
    muted: [0],
    reads: { 'gen-stamp': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-stamp': ['Frozen moments', 'Beat showcase', 'Live grid'] },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(notes|channel|hits|auto|sync|trail|place|grid|picture|shape|cap|life|floor|blend|pitchTo|velTo|showcase|opacity|ground|bloom|lift|haze)$' }
  }),
  mk({
    id: 'marbled-paper', name: 'Marbled Paper', family: 'Living Surfaces',
    blurb: 'Paint floating on water : drops push the older ones into rings and lobes, slow currents comb them into a marbled sheet.',
    world: 'parametric',
    palette: [[0.1, 0.1, 0.12, 1], [0.45, 0.35, 0.3, 1], [0.95, 0.93, 0.88, 1]],
    sources: ['gen-marble'],
    // (the Background : a plain one, never a second Marbling under the paint's
    // water, and out of sight : in group mode it tinted the black paint)
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-marble': ['Classic bath', 'Tulip', 'Combed stone', 'Whirlpool', 'Tide', 'Rain', 'Ink rings', 'Big pours'] },
    // drops keep landing (a big pour's slow rate would leave the page bare), and
    // the grain is a fine film grain : a scanline grain streaks flat paint
    pickInputs: {
      'gen-marble': { auto: [0.8, 1.2, 1.6] },
      'fx-grain': { character: [1], amount: [0.04, 0.06, 0.08], parasites: [0], chroma: [0] },
      'fx-grade': { brightness: [0], contrast: [1, 1.06], saturation: [0.95, 1.05], lift: [0, 0.015], gamma: [1] }
    },
    layerFx: ['fx-grade', 'fx-grain'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    // no depth shading, no colored light glow : flat paint stays flat
    context: { trails: 0, haze: 0, bloom: 0.04, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.04], skip: '^(budget|count|order|tool|sync|sprinkleN|audio|auto|bloom|lift|haze)$' }
  }),
  mk({
    id: 'night-bath', name: 'Night Bath', family: 'Living Surfaces',
    blurb: 'Bright inks floating on dark water, carried by slow currents and swirls, the bath rippling under them.',
    world: 'parametric',
    palette: [[0.02, 0.02, 0.03, 1], [0.3, 0.2, 0.35, 1], [0.95, 0.85, 0.6, 1]],
    sources: ['gen-marble'],
    // the Background stays out of it : in group mode it shows through every dark
    // part of the layers (the dark water came out the palette's purple)
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-marble': ['Night water'] },
    pickInputs: {
      // small drops and a strong crowding law : the dark water keeps showing between them
      'gen-marble': { evolve: [0.25, 0.32, 0.4], swirl: [0.15, 0.25, 0.35], comb: [0, 0.1, 0.2], auto: [0.6, 0.9], currents: [0.9, 1.2, 1.6], order: [0, 1], size: [0.25, 0.32], crowding: [0.9, 1], sprinkleN: [12, 16], budget: [80] },
      'fx-displace': { amount: [0.004, 0.007], scale: [3, 4.5], rate: [0.08, 0.14] },
      'fx-grade': { brightness: [0], contrast: [1.05, 1.12], saturation: [1, 1.1], lift: [0], gamma: [1] }
    },
    layerFx: ['fx-grade'],
    stackFx: [['fx-displace']],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.06, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.04], skip: '^(budget|count|order|tool|sync|sprinkleN|audio|auto|bloom|lift|haze)$' }
  }),
  mk({
    id: 'dry-earth', name: 'Dry Earth', family: 'Living Surfaces',
    blurb: 'Mud cracking as it dries, sand ripples migrating with the wind, lit low from the side.',
    world: 'sublimated',
    palette: [K, [0.24, 0.17, 0.1, 1], [0.8, 0.7, 0.54, 1]],
    sources: ['ground'],
    pickInputs: { ground: { kind: [0, 1] } },
    layerFx: ['fx-grade', 'fx-grain'],
    nativeNodes: ['node-lumablur'], nativeChance: 0.3,
    blends: ['normal', 'multiply'], layers: [1, 1], useB: 0.25, feedback: 0, drift: 0.15,
    mixBlends: ['multiply', 'lumakey'],
    vibe: { mixSrc: 0.75 }
  }),
  mk({
    id: 'grown', name: 'Grown', family: 'Living Surfaces',
    blurb: 'A texture that grows itself from nothing and heals where it is damaged : lava, moss, bark.',
    world: 'sublimated',
    palette: [K, [0.22, 0.14, 0.08, 1], [0.85, 0.72, 0.52, 1]],
    sources: ['gen-nca'],
    stack: [['gen-nca'], ['colony']],
    pickInputs: { colony: { kind: [0, 1] } },
    layerFx: ['fx-grade', 'fx-grain'],
    blends: ['normal'], layers: [1, 2], useB: 0, feedback: 0, drift: 0.15,
    vibe: { mixSrc: 0.8 }
  }),

  // ── Objects : the Model source, a 3D object, over a picture or wearing one ──
  mk({
    id: 'chrome-idol', name: 'Chrome Idol', family: 'Objects',
    blurb: 'A mirror object turning slowly over a painted ground, reflecting a studio that turns with the light.',
    world: 'synthetic',
    palette: [K, [0.16, 0.14, 0.13, 1], [0.85, 0.82, 0.78, 1]],
    sources: ['gen-model'],
    stack: [['swell', 'dye-field', 'membrane'], ['gen-model']],
    presets: { 'gen-model': ['Chrome knot', 'Liquid capsule', 'Foil dodecahedron'] },
    pickInputs: { 'gen-model': { groundOp: [0], depthOut: [1], spin: [0.08, 0.12, 0.18] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    context: { trails: 0, haze: 0.05, bloom: 0.12, depth: 0.2 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(shape|style|material|matcap|segments|thickness|spinAxis|skinMode|skin|depthOut|hidden|facets|broken|breakOn|groundOp|ground|lineColor|fileColor|tile|lens|audio|bloom|lift|haze)$' }
  }),
  mk({
    id: 'object-in-points', name: 'Object in Points', family: 'Objects',
    blurb: 'A turning object, unseen, rebuilt as a cloud of points standing on its own exact depth : grains of its colors in the dark, thrown out on the hits and gathered back.',
    world: 'synthetic',
    palette: [K, [0.2, 0.17, 0.15, 1], [0.9, 0.86, 0.8, 1]],
    sources: ['gen-model', 'gen-pointcloud'],
    // the object, muted : seen only as the points it becomes (the cloud asks for its
    // depth itself, TRUE DEPTH off)
    stack: [['gen-model'], ['gen-pointcloud']],
    muted: [0],
    reads: { 'gen-pointcloud': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-model': ['Chrome knot', 'Clay capsule', 'Red wax torus'], 'gen-pointcloud': ['Model in points', 'Sculpted relief'] },
    pickInputs: {
      'gen-model': { groundOp: [0], depthOut: [0], spin: [0.08, 0.12, 0.16], fog: [0] },
      'gen-pointcloud': { own: [0], raise: [0], people: [0], splashOn: [0], gain: [1.1, 1.2, 1.3], distance: [0.7, 0.78, 0.85], turn: [-0.1, 0, 0.1] }
    },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0.08, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(shape|style|material|matcap|segments|thickness|spinAxis|skinMode|skin|depthOut|hidden|facets|broken|breakOn|groundOp|ground|lineColor|fileColor|tile|lens|audio|own|raise|density|jitter|splashOn|scanSync|part|partSize|people|burst|bloom|lift|haze)$' }
  }),
  mk({
    id: 'wire-study', name: 'Wire Study', family: 'Objects',
    blurb: 'Shapes drawn in fine light : their wireframes and their edges, turning and leaving a trace on the dark.',
    world: 'parametric',
    palette: [K, [0.1, 0.12, 0.16, 1], [0.8, 0.88, 0.95, 1]],
    sources: ['gen-model'],
    presets: { 'gen-model': ['Wire sphere', 'Blueprint'] },
    pickInputs: { 'gen-model': { style: [1, 2], shape: [0, 1, 4, 12, 13, 14], groundOp: [0], lineWidth: [1, 1.4, 2] } },
    layerFx: ['fx-light-trails', 'fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0, feedback: 0.3, density: 0.45, drift: 0.1,
    context: { trails: 0.2, haze: 0, bloom: 0.15, depth: 0 },
    motion: { ...SLOW, rate: [0.01, 0.05], skip: '^(shape|style|material|matcap|segments|thickness|spinAxis|skinMode|skin|depthOut|hidden|facets|broken|breakOn|groundOp|ground|lineColor|fileColor|tile|lens|audio|bloom|lift|haze)$' }
  }),
  mk({
    id: 'second-skin', name: 'Second Skin', family: 'Objects',
    blurb: 'An object wearing the picture of the layer under it : wrapped round it, projected on it, reflected in it or read as its lit sphere.',
    world: 'synthetic',
    palette: [K, [0.25, 0.18, 0.3, 1], [0.9, 0.8, 0.7, 1]],
    sources: ['gen-model'],
    // the picture below, seen only on the object that wears it
    stack: [['drift-field', 'dye-field', 'op-art', 'swell', 'membrane'], ['gen-model']],
    muted: [0],
    reads: { 'gen-model': 0 },
    presets: { 'gen-model': ['Picture sphere'] },
    pickInputs: { 'gen-model': { shape: [0, 1, 9, 14], skinMode: [0, 1, 2, 3], skin: [1], groundOp: [0] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    context: { trails: 0, haze: 0, bloom: 0.1, depth: 0.2 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(shape|style|material|matcap|segments|thickness|spinAxis|skinMode|skin|depthOut|hidden|facets|broken|breakOn|groundOp|ground|lineColor|fileColor|tile|lens|audio|bloom|lift|haze)$' }
  }),
  mk({
    id: 'glass-object', name: 'Glass Object', family: 'Objects',
    blurb: 'A glass solid turning in front of a picture, bending it through its faces, the colors split at its edges.',
    world: 'sublimated',
    palette: [K, [0.12, 0.16, 0.2, 1], [0.8, 0.9, 0.95, 1]],
    sources: ['gen-model'],
    stack: [['op-art', 'drift-field', 'swell', 'dye-field'], ['gen-model']],
    reads: { 'gen-model': 0 },
    presets: { 'gen-model': ['Glass icosahedron'] },
    pickInputs: { 'gen-model': { shape: [13, 12, 11, 0, 1], skin: [1], skinMode: [0], groundOp: [0] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    context: { trails: 0, haze: 0, bloom: 0.15, depth: 0.15 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(shape|style|material|matcap|segments|thickness|spinAxis|skinMode|skin|depthOut|hidden|facets|broken|breakOn|groundOp|ground|lineColor|fileColor|tile|lens|audio|bloom|lift|haze)$' }
  }),
  mk({
    id: 'point-cloud', name: 'Point Cloud', family: 'Objects',
    blurb: 'Shapes made only of their points, lit beads tumbling slowly, their trails glowing behind them.',
    world: 'musical',
    palette: [K, [0.18, 0.12, 0.08, 1], [0.95, 0.75, 0.45, 1]],
    sources: ['gen-model'],
    presets: { 'gen-model': ['Points torus'] },
    pickInputs: { 'gen-model': { shape: [0, 1, 9, 13, 14], segments: [64, 96, 128], pointSize: [2, 3, 4], groundOp: [0] } },
    layerFx: ['fx-light-trails', 'fx-grade'],
    blends: ['screen', 'add'], layers: [1, 2], useB: 0, feedback: 0.2, density: 0.45, drift: 0.1,
    context: { trails: 0.15, haze: 0, bloom: 0.2, depth: 0 },
    motion: { ...SLOW, rate: [0.01, 0.04], skip: '^(shape|style|material|matcap|segments|thickness|spinAxis|skinMode|skin|depthOut|hidden|facets|broken|breakOn|groundOp|ground|lineColor|fileColor|tile|lens|audio|bloom|lift|haze)$' }
  }),
  mk({
    id: 'fragments', name: 'Fragments', family: 'Objects',
    blurb: 'An object breaking into its triangles on the beat and on the sound, the shards flung out, some of them turned to dust, then gathered back.',
    world: 'musical',
    palette: [K, [0.14, 0.12, 0.12, 1], [0.9, 0.86, 0.8, 1]],
    sources: ['gen-model'],
    stack: [['swell', 'dye-field', 'membrane', 'drift-field'], ['gen-model']],
    presets: { 'gen-model': ['Beat shatter', 'Dust on the bar', 'Shards on the kick', 'Breathing glass'] },
    pickInputs: { 'gen-model': { groundOp: [0], depthOut: [1], posX: [0], posY: [0], spin: [0.06, 0.1, 0.15] } },
    stackFx: [[], ['fx-light-trails']],
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    context: { trails: 0.1, haze: 0, bloom: 0.15, depth: 0.15 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(shape|style|material|matcap|segments|thickness|spinAxis|skinMode|skin|depthOut|hidden|facets|broken|breakOn|shatter|dust|dustAt|posX|posY|groundOp|ground|lineColor|fileColor|tile|lens|audio|bloom|lift|haze)$' }
  }),
  mk({
    id: 'true-depth', name: 'True Depth', family: 'Objects',
    blurb: 'An object whose real depth drives the depth effects : parallax that sways it in space, or a Pulfrich lag that makes it stand out.',
    world: 'synthetic',
    palette: [K, [0.14, 0.14, 0.15, 1], [0.82, 0.8, 0.76, 1]],
    sources: ['gen-model'],
    stack: [['gen-model']],
    stackFx: [['node-parallax', 'node-pulfrich']],
    presets: { 'gen-model': ['Deep knot', 'Clay capsule', 'Chrome knot', 'Red wax torus'], 'node-parallax': ['Big parallax'], 'node-pulfrich': ['Anaglyph depth'] },
    pickInputs: { 'gen-model': { depthOut: [1], groundOp: [1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    context: { trails: 0, haze: 0, bloom: 0.1, depth: 0 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: '^(shape|style|material|matcap|segments|thickness|spinAxis|skinMode|skin|depthOut|hidden|facets|broken|breakOn|groundOp|ground|lineColor|fileColor|tile|lens|audio|bloom|lift|haze)$' }
  }),

  // ── Objects, the Grid Mesh : a shape on its grid, torn by its noise, scribbled,
  // shattered, worn or played by the sound ──
  mk({
    id: 'mesh-scribbles', name: 'Mesh Scribbles', family: 'Objects',
    blurb: 'A shape read row by row as lines : rings, ribbons and wires turning through a still noise that tears them, leaving light behind.',
    world: 'parametric',
    palette: [K, [0.12, 0.1, 0.16, 1], [0.9, 0.82, 0.7, 1]],
    sources: ['gen-gridmesh'],
    presets: { 'gen-gridmesh': ['Ribbon scribble', 'Cone rings', 'Wire cage'] },
    // (every Grid Mesh it deals draws lines : a cage of its triangles or its rows as strips)
    pickInputs: { 'gen-gridmesh': { drawMode: [0, 4, 5], polyFront: [1], polyBack: [1], lineWidth: [1.2, 1.8, 2.4], noiseColor: [0, 0.2] } },
    stackFx: [['fx-light-trails']],
    layerFx: ['fx-grade', 'fx-chroma-shift'],
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0, feedback: 0, density: 0.45, drift: 0.1,
    context: { trails: 0.15, haze: 0, bloom: 0.15, depth: 0 },
    motion: { ...SLOW, rate: [0.01, 0.05], skip: GRID_MESH_STILL }
  }),
  mk({
    id: 'shard-garden', name: 'Shard Garden', family: 'Objects',
    transition: { kind: 'crumble', angle: 0, soft: 0.35, rough: 0.6 },
    blurb: 'Shapes cut into shards, slivers and steps by their noise, breathing in and out of pieces over a slow painted ground.',
    world: 'synthetic',
    palette: [K, [0.16, 0.12, 0.2, 1], [0.88, 0.84, 0.92, 1]],
    sources: ['gen-gridmesh'],
    stack: [['swell', 'dye-field', 'membrane', 'drift-field'], ['gen-gridmesh']],
    presets: { 'gen-gridmesh': ['Shard burst', 'Glass slivers', 'Stepped capsule', 'Noise blossom', 'Deep shards'] },
    pickInputs: { 'gen-gridmesh': { size: [1.1, 1.3, 1.5] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    context: { trails: 0.05, haze: 0, bloom: 0.12, depth: 0.15 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: GRID_MESH_STILL }
  }),
  mk({
    id: 'torn-skin', name: 'Torn Skin', family: 'Objects',
    blurb: 'A shape wearing the picture of the layer under it, laid on by its grid, so the picture tears and smears as the noise tears the shape.',
    world: 'synthetic',
    palette: [K, [0.22, 0.16, 0.26, 1], [0.9, 0.82, 0.74, 1]],
    sources: ['gen-gridmesh'],
    // the picture below, seen only on the mesh that wears it
    stack: [['drift-field', 'dye-field', 'op-art', 'swell'], ['gen-gridmesh']],
    muted: [0],
    reads: { 'gen-gridmesh': 0 },
    presets: { 'gen-gridmesh': ['Worn skin'] },
    pickInputs: { 'gen-gridmesh': { shape: [0, 1, 6, 9], skin: [1], skinMode: [0, 0, 1], noiseBlend: [0.8, 1.2, 1.8], size: [1.2, 1.5], ambient: [0.5] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    context: { trails: 0, haze: 0, bloom: 0.1, depth: 0.15 },
    motion: { ...SLOW, rate: [0.005, 0.03], skip: GRID_MESH_STILL }
  }),
  mk({
    id: 'sounding-mesh', name: 'Sounding Mesh', family: 'Objects',
    blurb: 'A shape the sound plays : the loud parts tear it open, each hit throws its noise somewhere new, the quiet lets it close.',
    world: 'musical',
    palette: [K, [0.1, 0.14, 0.2, 1], [0.8, 0.92, 1, 1]],
    sources: ['gen-gridmesh'],
    presets: { 'gen-gridmesh': ['Sound blossom'] },
    pickInputs: { 'gen-gridmesh': { shape: [0, 1, 9], drawMode: [0, 1, 9, 10], audio: [0.6, 0.8, 1], hits: [0.3, 0.5, 0.8] } },
    stackFx: [['fx-light-trails', 'node-afterimage']],
    layerFx: ['fx-grade'],
    blends: ['screen', 'add'], layers: [1, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    context: { trails: 0.1, haze: 0, bloom: 0.15, depth: 0 },
    motion: { ...SLOW, rate: [0.01, 0.04], skip: GRID_MESH_STILL }
  }),

  // ── Dome : made for a fulldome. No vignette (it darkens the rim, where a dome
  // audience looks), nothing that frames the edges, slow motion overhead. ──
  mk({
    id: 'dome-aurora', name: 'Aurora', family: 'Dome',
    blurb: 'Slow curtains of colored light across the whole sky.',
    world: 'sublimated',
    palette: [K, [0.04, 0.18, 0.14, 1], [0.3, 0.75, 0.55, 1], [0.7, 0.55, 0.85, 1]],
    sources: ['dye-field', 'swell', 'membrane'],
    layerFx: ['fx-light-trails', 'fx-grade', 'fx-hue-rotate'],
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.2, feedback: 0.3, drift: 0.2, density: 0.4,
    context: { depth: 0, haze: 0.1, bloom: 0.18 }
  }),
  mk({
    id: 'dome-pool', name: 'Pool Overhead', family: 'Dome',
    transition: { kind: 'iris', soft: 0.6, rough: 0.5 },
    blurb: 'The sky as the surface of a pool seen from below : rings travel to the rim and come back from all round.',
    world: 'sublimated',
    palette: [K, [0.04, 0.1, 0.13, 1], [0.5, 0.7, 0.75, 1]],
    sources: ['dye-field', 'swell', 'membrane', 'op-art'],
    stackFx: [['node-ripple']],
    presets: { 'node-ripple': ['Pond', 'Bath', 'Boat wake', 'Mercury pool'] },
    pickInputs: { 'node-ripple': { people: [0], audio: [0], edges: [0] } },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 1], useB: 0.2, feedback: 0, drift: 0.2, density: 0.45,
    context: { depth: 0 }
  }),
  mk({
    id: 'dome-canopy', name: 'Canopy', family: 'Dome',
    blurb: 'Branching threads growing overhead, like looking up through a forest.',
    world: 'musical',
    palette: [K, [0.08, 0.14, 0.08, 1], [0.6, 0.72, 0.5, 1]],
    sources: ['mycelium', 'filaments'],
    layerFx: ['fx-grade', 'fx-light-trails'],
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0, drift: 0.2, density: 0.45,
    context: { depth: 0, haze: 0.12 }
  }),
  mk({
    id: 'dome-flock', name: 'Flock Overhead', family: 'Dome',
    blurb: 'A murmuration wheeling across the whole sky, its trails fading behind it.',
    world: 'musical',
    palette: [K, [0.1, 0.12, 0.18, 1], [0.78, 0.8, 0.86, 1]],
    sources: ['murmuration', 'particle-drift'],
    layerFx: ['fx-light-trails', 'fx-grade'],
    nativeNodes: ['node-ibfv'], nativeChance: 0.3,
    blends: ['screen', 'add'], layers: [1, 2], useB: 0, feedback: 0.3, density: 0.45,
    context: { depth: 0 }
  }),
  mk({
    id: 'dome-strata', name: 'Strata', family: 'Dome',
    blurb: 'A ceiling of layered rock lit low from one side : the dome as a cave.',
    world: 'sublimated',
    palette: [K, [0.2, 0.16, 0.12, 1], [0.76, 0.68, 0.56, 1]],
    sources: ['scan', 'ground'],
    stack: [['scan']],
    pickInputs: { ground: { kind: [2] }, scan: { material: [11, 12, 19] } },
    layerFx: ['fx-grade', 'fx-grain'],
    blends: ['normal', 'multiply'], layers: [1, 1], useB: 0.3, mixBlends: ['multiply', 'lumakey'], feedback: 0,
    vibe: { mixSrc: 0.55 },
    context: { depth: 0 }
  }),
  mk({
    id: 'dome-deep-water', name: 'Deep Water', family: 'Dome',
    blurb: 'Looking up at the surface from below : caustics and swell over the whole dome.',
    world: 'sublimated',
    palette: [K, [0.03, 0.1, 0.18, 1], [0.35, 0.7, 0.8, 1]],
    sources: ['organic', 'swell'],
    pickInputs: { organic: { mode: [1] } },
    layerFx: ['fx-grade', 'fx-light-trails'],
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.2, drift: 0.2, density: 0.4,
    context: { depth: 0, haze: 0.08 }
  }),
  mk({
    id: 'dome-object', name: 'Object Overhead', family: 'Dome',
    blurb: 'One object turning at the zenith, round and in the middle of the sky, a slow wash of color around it.',
    world: 'sublimated',
    palette: [K, [0.08, 0.1, 0.16, 1], [0.8, 0.82, 0.9, 1]],
    sources: ['gen-model'],
    stack: [['swell', 'dye-field', 'membrane'], ['gen-model']],
    presets: { 'gen-model': ['Chrome knot', 'Foil dodecahedron', 'Soap bubble', 'Normals tumble'] },
    pickInputs: { 'gen-model': { groundOp: [0], posX: [0], posY: [0], spin: [0.05, 0.08, 0.12] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, drift: 0.2, density: 0.4,
    context: { depth: 0, haze: 0.05, bloom: 0.12 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(shape|style|material|matcap|segments|thickness|spinAxis|skinMode|skin|depthOut|hidden|facets|broken|breakOn|groundOp|ground|lineColor|fileColor|tile|lens|audio|bloom|lift|haze)$' }
  }),
  mk({
    id: 'spectrum-ring', name: 'Spectrum Ring', family: 'Dome',
    blurb: 'The sound drawn as a ring at the zenith, bass in front round to treble, over a slow wash of color.',
    world: 'parametric',
    palette: [K, [0.05, 0.08, 0.14, 1], [0.6, 0.85, 1, 1]],
    sources: ['gen-parametric'],
    stack: [['membrane', 'dye-field', 'drift-field'], ['gen-parametric']],
    bgSources: ['membrane', 'dye-field', 'drift-field'],
    presets: { 'gen-parametric': ['Ring', 'Ring mirror', 'Ring spokes', 'Ring halo', 'Ring sun', 'Ring overhead'] },
    pickInputs: { 'gen-parametric': { mode: [4] } },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [2, 2], useB: 0, feedback: 0, drift: 0.2, density: 0.4, bgOpacity: 0.6,
    context: { depth: 0, bloom: 0.18 },
    // (a moving bar count re-bins the ring every step : it stays as dealt)
    motion: { ...SLOW, rate: [0.01, 0.05], skip: '^(scale)$' }
  }),

  // ── Film Wall : your own films (a Collage folder), cut, graded, damaged ──
  mk({
    id: 'film-wall', name: 'Film Wall', family: 'Film Wall',
    transition: { kind: 'slide', angle: 180, soft: 0.3, rough: 0.25 },
    blurb: 'A wall of your films cut up like torn paper, every piece its own clip, graded and grained.',
    world: 'monomedia',
    palette: [K, [0.2, 0.18, 0.16, 1], [0.86, 0.82, 0.74, 1]],
    sources: ['gen-collage'], needsClips: true,
    pickInputs: { 'gen-collage': { feed: [0], shape: [0, 1, 2] } },
    layerFx: ['fx-grade', 'fx-grain'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0,
    vibe: { mixSrc: 0.8 },
    finalizer: { grain: 0.1, filmDust: 0.2, filmScratch: 0.15, filmGauge: 1 }
  }),
  mk({
    id: 'paste-up', name: 'Paste-Up', family: 'Film Wall',
    blurb: 'Your films cut out and piled at different heights, the higher pieces casting soft shadows on the ones beneath.',
    world: 'monomedia',
    palette: [K, [0.24, 0.2, 0.17, 1], [0.92, 0.88, 0.8, 1]],
    sources: ['gen-collage'], needsClips: true,
    pickInputs: { 'gen-collage': { feed: [0], shape: [0, 1, 2, 2, 3, 3], stack: [0.45, 0.65, 0.85], warp: [0, 0, 0.3], cuts: [8, 12, 16, 20], gap: [0] } },
    layerFx: ['fx-grade', 'fx-grain'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0,
    vibe: { mixSrc: 0.8 },
    finalizer: { grain: 0.08 }
  }),
  mk({
    id: 'contact-sheet', name: 'Contact Sheet', family: 'Film Wall',
    transition: { kind: 'pattern', pattern: 'cells', angle: 0, soft: 0.4, rough: 0.4 },
    blurb: 'Many small films at once, cut into a tight grid of frames, nearly gray.',
    world: 'monomedia',
    palette: [INK, [0.3, 0.3, 0.3, 1], [0.9, 0.9, 0.88, 1]],
    sources: ['gen-collage'], needsClips: true,
    pickInputs: { 'gen-collage': { feed: [0], shape: [0], stack: [0], warp: [0], cuts: [24, 32, 40], films: [16, 24] } },
    layerFx: ['fx-grade', 'fx-sharpen'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0,
    vibe: { mixSrc: 0.7, saturation: 0.6 }
  }),
  mk({
    id: 'nitrate', name: 'Nitrate', family: 'Film Wall',
    blurb: 'Old nitrate stock decomposing : amber, scratched, slowly eaten by corrosion.',
    world: 'monomedia',
    palette: [K, [0.28, 0.16, 0.06, 1], [0.9, 0.74, 0.46, 1]],
    sources: ['gen-collage'], needsClips: true,
    pickInputs: { 'gen-collage': { feed: [0] } },
    layerFx: ['fx-grain', 'fx-solarize', 'fx-grade'],
    nativeNodes: ['node-corrode'], nativeChance: 0.6,
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0,
    vibe: { mixSrc: 0.45 },
    finalizer: { grain: 0.18, filmDust: 0.45, filmScratch: 0.45, filmGauge: 0, filmDirt: 1 }
  }),
  mk({
    id: 'projection-booth', name: 'Projection Booth', family: 'Film Wall',
    blurb: 'Your films through a projector gate : the iris breathes, dust and scratches ride the frame.',
    world: 'monomedia',
    palette: [K, [0.22, 0.18, 0.12, 1], [0.92, 0.86, 0.72, 1]],
    sources: ['gen-collage'], needsClips: true,
    pickInputs: { 'gen-collage': { feed: [0], stack: [0], cuts: [2, 3, 4] } },
    layerFx: ['fx-aperture', 'fx-grain'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0,
    vibe: { mixSrc: 0.75 },
    finalizer: { filmDust: 0.3, filmScratch: 0.25, filmGauge: 1 }
  }),
  // The people in your films : the Silhouette effect closes the film layer's
  // rack (stackFx), so it reads the films as graded. Big pieces (2-4 cuts) keep
  // the figures whole; the mask's edge and the deal never move (motion skip).
  mk({
    id: 'cut-out', name: 'Cut Out', family: 'Film Wall',
    blurb: 'The people in your films cut out of their rooms and set over a painted ground.',
    world: 'monomedia',
    palette: [K, [0.16, 0.12, 0.2, 1], [0.86, 0.8, 0.72, 1]],
    sources: ['gen-collage'], needsClips: true,
    stack: [['dye-field', 'drift-field', 'oil-cloud', 'swell'], ['gen-collage']],
    stackFx: [[], ['node-silhouette']],
    presets: { 'node-silhouette': ['Cutout', 'Feathered', 'Echoes', 'Fitted cutout'] },
    pickInputs: { 'gen-collage': { feed: [0], cuts: [2, 3], shape: [0, 1], stack: [0], gap: [0], mask: [0] }, 'node-silhouette': { sync: [1] } },
    layerFx: ['fx-grade'],
    bgSources: ['drift-field'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0,
    vibe: { mixSrc: 0.6 },
    motion: { skip: '^(threshold|smooth|cuts|films)$' }
  }),
  mk({
    id: 'shadow-theatre', name: 'Shadow Theatre', family: 'Film Wall',
    blurb: 'Your films with their people blacked out into flat shadows, like figures behind a lit screen.',
    world: 'monomedia',
    palette: [K, [0.3, 0.22, 0.14, 1], [0.95, 0.88, 0.72, 1]],
    sources: ['gen-collage'], needsClips: true,
    stackFx: [['node-silhouette']],
    presets: { 'node-silhouette': ['Shadow puppet'] },
    pickInputs: { 'gen-collage': { feed: [0], cuts: [2, 3, 4], shape: [0, 1], stack: [0], mask: [0] }, 'node-silhouette': { trail: [0, 0.25, 0.45] } },
    layerFx: ['fx-grade', 'fx-grain'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0,
    vibe: { mixSrc: 0.7 },
    finalizer: { grain: 0.1 },
    motion: { skip: '^(threshold|smooth|cuts|films)$' }
  }),
  mk({
    id: 'absent', name: 'Absent', family: 'Film Wall',
    blurb: 'Your films with the people taken out : rooms that remember who passed through, the echoes fading.',
    world: 'monomedia',
    palette: [INK, [0.2, 0.2, 0.22, 1], [0.82, 0.82, 0.8, 1]],
    sources: ['gen-collage'], needsClips: true,
    stackFx: [['node-silhouette']],
    presets: { 'node-silhouette': ['Absence', 'Slow vanish'] },
    pickInputs: { 'gen-collage': { feed: [0], cuts: [2, 3], shape: [0, 1], stack: [0], mask: [0] } },
    layerFx: ['fx-grade', 'fx-grain'],
    bgOpacity: 0.5,
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0,
    vibe: { mixSrc: 0.8, saturation: 0.7 },
    motion: { skip: '^(threshold|smooth|cuts|films)$' }
  }),
  // The people in your films made of another picture : the films on the bottom
  // layer (opaque), a luminous field on the layer above, MUTED (seen only through
  // them), as the Silhouette's FILL (reads). Hole presets keep their rooms, the
  // cutout sets them on the ground, the shade keeps their own light on the field.
  // Diffusion around the people of your films : their outline carries two colors that
  // spread into a gradient floating over the films (its ground let go).
  mk({
    id: 'aura', name: 'Aura', family: 'Film Wall',
    blurb: 'The people in your films ringed by a soft field of color : their outline carries a color inside and one outside, and both spread as they move.',
    world: 'monomedia',
    palette: [K, [0.22, 0.3, 0.36, 1], [0.62, 0.5, 0.36, 1]],
    sources: ['gen-collage'], needsClips: true,
    stack: [['gen-collage'], ['gen-diffuse']],
    reads: { 'gen-diffuse': 0 },
    presets: { 'gen-diffuse': ['Around the dancer'] },
    pickInputs: { 'gen-collage': { feed: [0], cuts: [2, 3], shape: [0, 1], stack: [0], gap: [0], mask: [0] }, 'gen-diffuse': { curves: [2], groundOp: [0, 0.35] } },
    layerFx: ['fx-grade'],
    bgSources: ['drift-field'],
    bgOpacity: 0,
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0,
    vibe: { mixSrc: 0.8 },
    motion: { skip: '^(curves|tool|colorPick|detail|people|levels|groundOp|picture|cuts|films|threshold|smooth|brightness|contrast|gamma)$' }
  }),
  mk({
    id: 'inhabited', name: 'Inhabited', family: 'Film Wall',
    blurb: 'The people in your films made of a moving painted field, their own light still on them.',
    world: 'monomedia',
    palette: [K, [0.08, 0.15, 0.2, 1], [0.92, 0.86, 0.76, 1]],
    sources: ['gen-collage'], needsClips: true,
    // luminous, moving fills that read inside a body (caustics, fire, dye, sea, stripes)
    stack: [['gen-collage'], ['organic', 'organic', 'dye-field', 'swell', 'op-art']],
    stackFx: [['node-silhouette'], []],
    reads: { 'node-silhouette': 1 },
    muted: [1],
    presets: {
      'node-silhouette': ['Bodies of light', 'Made of film', 'Stained figure', 'Wake'],
      organic: ['Caustic pool', 'Lagoon', 'Wildfire', 'Hearth', 'Embers']
    },
    pickInputs: { 'gen-collage': { feed: [0], cuts: [2, 3], shape: [0, 1], stack: [0], gap: [0], mask: [0] } },
    layerFx: ['fx-grade'],
    bgSources: ['drift-field'],
    bgOpacity: 0.45, // a dark floor : the cutout's bodies of light stand on it
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0,
    vibe: { mixSrc: 0.8 },
    motion: { skip: '^(threshold|smooth|cuts|films)$' }
  }),
  mk({
    id: 'afterimages', name: 'Afterimages', family: 'Film Wall',
    blurb: 'Every move the people in your films make leaves a ghost of them over the picture.',
    world: 'monomedia',
    palette: [K, [0.12, 0.16, 0.24, 1], [0.8, 0.88, 0.95, 1]],
    sources: ['gen-collage'], needsClips: true,
    stackFx: [['node-silhouette']],
    presets: { 'node-silhouette': ['Ghosts over', 'Glass figure'] },
    pickInputs: { 'gen-collage': { feed: [0], cuts: [2, 3, 4], shape: [0, 1], stack: [0], mask: [0] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0,
    vibe: { mixSrc: 0.75 },
    context: { bloom: 0.15 },
    motion: { skip: '^(threshold|smooth|cuts|films)$' }
  }),

  // ── Node Workshop : one recipe node per theme, placed where it reads the
  // layers it needs ──
  mk({
    id: 'workshop-gooey', name: 'Gooey Blobs', family: 'Node Workshop',
    blurb: 'Blur, then cut : shapes that come close melt into soft single blobs.',
    world: 'synthetic',
    palette: [K, [0.18, 0.1, 0.28, 1], [0.85, 0.78, 0.9, 1]],
    // Solid forms lit from the first frame : sparse points (or a reaction still
    // seeding) blur away below the cut and leave black, and so does inverted goo.
    sources: ['shapes', 'metamorph', 'dye-field'],
    stack: [['shapes', 'dye-field']],
    pickInputs: { 'node-gooey': { threshold: [0.18, 0.24, 0.3], blur: [0.4, 0.5], fill: [1, 2], outside: [0.2, 0.3], invert: [0], mix: [1] } },
    layerFx: ['fx-grade'],
    nativeNodes: ['node-gooey'], nativeChance: 0.95,
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.2
  }),
  mk({
    id: 'workshop-palette', name: 'Borrowed Palette', family: 'Node Workshop',
    blurb: 'Line-work recolored through a live palette read off the moving layer below it.',
    world: 'parametric',
    palette: [K, [0.14, 0.16, 0.2, 1], [0.82, 0.84, 0.86, 1]],
    sources: ['contour', 'op-art', 'differential'],
    stack: [['dye-field', 'organic', 'swell'], ['contour', 'op-art', 'differential']],
    layerFx: ['fx-grade'],
    nativeNodes: ['node-lookup'], nativeChance: 0.95, nativeFrom: 1,
    blends: ['normal', 'screen', 'lightercolor'], layers: [2, 2], useB: 0
  }),
  mk({
    id: 'workshop-matte', name: 'Layer Matte', family: 'Node Workshop',
    blurb: 'Three layers keyed into one : a matte decides where each picture shows.',
    world: 'incongruent',
    palette: [K, [0.24, 0.1, 0.12, 1], [0.12, 0.4, 0.46, 1], [0.9, 0.86, 0.78, 1]],
    sources: ['shapes', 'op-art', 'organic'],
    stack: [['organic', 'dye-field', 'swell'], ['op-art', 'interference', 'ramps'], ['shapes', 'gen-text']],
    words: ['HERE', 'THERE', 'NOW', 'AFTER'],
    layerFx: ['fx-grade'],
    nativeNodes: ['node-matte'], nativeChance: 0.95, nativeFrom: 2,
    blends: ['normal'], layers: [3, 3], useB: 0
  }),
  mk({
    id: 'workshop-remap', name: 'Displaced', family: 'Node Workshop',
    blurb: 'A picture pushed around by the brightness of another : one layer remaps the other.',
    world: 'parametric',
    palette: [K, [0.16, 0.08, 0.2, 1], [0.8, 0.6, 0.4, 1]],
    sources: ['dye-field', 'organic'],
    stack: [['op-art', 'interference', 'ramps'], ['dye-field', 'organic', 'swell']],
    layerFx: ['fx-grade'],
    nativeNodes: ['node-remap'], nativeChance: 0.95, nativeFrom: 1,
    blends: ['normal', 'screen'], layers: [2, 2], useB: 0
  }),
  mk({
    id: 'workshop-noise-garden', name: 'Noise Garden', family: 'Node Workshop',
    blurb: 'A hidden noise field steers reaction-diffusion over a picture : where the noise is light one pattern grows, where it is dark another.',
    world: 'sublimated',
    palette: [K, [0.12, 0.14, 0.12, 1], [0.8, 0.8, 0.72, 1]],
    sources: ['organic', 'swell', 'dye-field', 'op-art'],
    stack: [['noise'], ['organic', 'swell', 'dye-field', 'op-art']],
    presets: { noise: ['Soft hills', 'Bands', 'Cells', 'Marble'], 'node-reaction': ['Grown through', 'Lights bloom', 'Carved'] },
    stackFx: [[], ['node-reaction']],
    reads: { 'node-reaction': 0 },
    muted: [0],
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0,
    vibe: { mixSrc: 1 },
    motion: { skip: '^(look|steer|plantFrom|scale|sharp|kind|seed|steps|focus)$' }
  }),
  mk({
    id: 'workshop-noise-water', name: 'Noise Water', family: 'Node Workshop',
    blurb: 'A picture carried by water that a hidden, slowly turning noise field keeps stirring.',
    world: 'sublimated',
    palette: [K, [0.08, 0.1, 0.14, 1], [0.74, 0.76, 0.8, 1]],
    sources: ['op-art', 'shapes', 'ten-print', 'organic'],
    stack: [['noise'], ['op-art', 'shapes', 'ten-print', 'organic']],
    presets: { noise: ['Soft hills', 'Clouds', 'Beat fields'], 'node-fluid': ['Marbled', 'Stirred', 'Fine curls'] },
    pickInputs: { noise: { drift: [0.3, 0.5, 0.8], evolve: [0.2, 0.4] }, 'node-fluid': { motion: [0.9, 1], rise: [0.3, 0.6] } },
    stackFx: [[], ['node-fluid']],
    reads: { 'node-fluid': 0 },
    muted: [0],
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0,
    vibe: { mixSrc: 1 },
    motion: { skip: '^(detail|kind|seed|steps|focus)$' }
  }),
  mk({
    id: 'workshop-focus', name: 'Focus Pull', family: 'Node Workshop',
    blurb: 'A blur that follows the light : bright parts soften, dark detail stays sharp.',
    world: 'sublimated',
    palette: [K, [0.1, 0.12, 0.16, 1], [0.8, 0.8, 0.76, 1]],
    sources: ['particle-drift', 'shapes', 'ash', 'murmuration'],
    layerFx: ['fx-grade'],
    nativeNodes: ['node-lumablur'], nativeChance: 0.95,
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.2
  }),
  mk({
    id: 'workshop-fault', name: 'Fault Line', family: 'Node Workshop',
    blurb: 'A dirty vision mixer : a clean picture, then a sudden fault on the beat (a dropout, a held cut, a torn line).',
    world: 'incongruent',
    palette: [K, [0.14, 0.14, 0.16, 1], [0.8, 0.78, 0.72, 1]],
    sources: ['slabs', 'column-scan', 'contour'],
    layerFx: ['fx-grade', 'fx-scanlines'],
    nativeNodes: ['node-faultline'], nativeChance: 0.95,
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.2
  }),

  // ── New effect showcases (borrowed ideas) ──────────────────────────────
  mk({
    id: 'composite-signal', name: 'Composite Signal', family: 'Retro Screen',
    blurb: 'One crowded composite line : colour crawls off the edges and the two scan fields shiver apart.',
    world: 'incongruent',
    palette: [K, [0.1, 0.14, 0.18, 1], [0.7, 0.55, 0.4, 1], [0.85, 0.88, 0.82, 1]],
    sources: ['slabs', 'column-scan', 'rgb-osc'],
    layerFx: ['fx-ntsc', 'fx-scanlines', 'fx-tracking'],
    blends: ['screen', 'add'], layers: [2, 3], coalesce: 0.4, drift: 0.2,
    finalizer: { grain: 0.14, character: 2 }
  }),
  mk({
    id: 'meltwater', name: 'Meltwater', family: 'Feedback / Afterimage',
    loops: ['melt', 'drip'],
    blurb: 'The picture softens only at its own edges and the seams slowly walk : contours dissolving in place.',
    world: 'sublimated',
    palette: [K, [0.08, 0.14, 0.16, 1], [0.5, 0.68, 0.66, 1]],
    sources: ['organic', 'dye-field', 'membrane'],
    layerFx: ['fx-grade'],
    nativeNodes: ['node-melt'], nativeChance: 0.7,
    blends: ['screen', 'lighten'], layers: [1, 2], feedback: 0.3, density: 0.4, coalesce: 0.55, drift: 0.2
  }),
  mk({
    id: 'liquid-mosh', name: 'Liquid Mosh', family: 'Datamosh & Compression',
    blurb: 'Motion advects the frame like a fluid : the gate holds the movers, edges repel the smear into swirls.',
    world: 'parametric',
    palette: [K, [0.16, 0.06, 0.24, 1], [0.7, 0.35, 0.5, 1], [0.9, 0.88, 0.85, 1]],
    sources: ['slabs', 'grid-drift', 'drift-field'],
    layerFx: ['fx-grade'],
    nativeNodes: ['node-datamosh'], nativeChance: 0.7,
    blends: ['screen', 'difference'], layers: [2, 3], gestureTexture: 0.6, coalesce: 0.35, density: 0.55
  }),
  // Frame-store tricks : each closes the bottom layer's rack (stackFx) over
  // sources that MOVE (Shatter and Crawl show nothing on a still picture).
  mk({
    id: 'shatter', name: 'Shatter', family: 'Frame Store',
    motion: FAMILY_MOTION['Glitch / Datamosh'], // moves as it did in Glitch / Datamosh
    blurb: 'Only what moves breaks into pattern : a still grabbed again and again, switched with the live picture by a fine checker.',
    world: 'parametric',
    palette: [K, [0.14, 0.16, 0.2, 1], [0.82, 0.84, 0.8, 1]],
    sources: ['murmuration', 'particle-drift', 'shapes', 'organic', 'swell'],
    layerFx: ['fx-grade', 'fx-posterize', 'fx-chroma-shift'],
    stackFx: [['fx-shatter'], ['fx-shatter']],
    pickInputs: {
      'fx-shatter': { pattern: [0, 0, 1, 2, 4, 5, 7], rate: [0.8, 1.5, 2.5], density: [0.5], scale: [2, 3, 4, 6], flip: [0, 0, 2], wet: [1] }
    },
    blends: ['screen', 'lighten', 'difference'], layers: [1, 2], useB: 0.15, gestureTexture: 0.6, coalesce: 0.35
  }),
  mk({
    id: 'trail-crawl', name: 'Trail Crawl', family: 'Frame Store',
    motion: FAMILY_MOTION['Feedback / Afterimage'], // moves as it did in Feedback / Afterimage
    blurb: 'Motion paints its own history : every place colored by when something last passed, the bands crawling slowly along the path.',
    world: 'sublimated',
    palette: [K, [0.12, 0.2, 0.28, 1], [0.78, 0.5, 0.22, 1], [0.94, 0.9, 0.8, 1]],
    sources: ['murmuration', 'particle-drift', 'filaments', 'shapes', 'organic'],
    layerFx: ['fx-grade', 'fx-grain'],
    stackFx: [['fx-crawl']],
    pickInputs: {
      'fx-crawl': { palette: [0, 0, 1], band: [0.5, 1, 1.5], cycle: [0.06, 0.1, -0.08], steps: [6, 8, 12], fade: [6, 10, 15], ground: [0], wet: [1] }
    },
    blends: ['screen', 'lighten'], layers: [1, 2], feedback: 0.1, density: 0.4, drift: 0.2
  }),
  mk({
    id: 'store-zoom', name: 'Store Zoom', family: 'Frame Store',
    blurb: 'A low-resolution frame store read through its counters : uneven zoom blocks, wide pixels, a pan that wraps around.',
    world: 'parametric',
    palette: [INK, [0.2, 0.22, 0.3, 1], [0.85, 0.55, 0.3, 1], [0.95, 0.92, 0.85, 1]],
    sources: ['op-art', 'ten-print', 'shapes', 'slabs', 'grid-drift', 'lowercase'],
    layerFx: ['fx-posterize', 'fx-palette', 'fx-scanlines'],
    stackFx: [['fx-store-zoom']],
    pickInputs: {
      'fx-store-zoom': { zoom: [1, 1.6, 2.4, 3.3], magnify: [0, 1, 1], lines: [128, 192, 256], wide: [1.5], stretch: [0, 0, 0.4, -0.4], wet: [1] }
    },
    blends: ['screen', 'add', 'lightercolor'], layers: [2, 3], useB: 0.2, coalesce: 0.3, gestureTexture: 0.4,
    motion: { ...FAMILY_MOTION['Retro Screen'], skip: '^(wide|lines)$' } // moves as it did in Retro Screen
  }),

  // ── Early Digital : the first digital video instruments' looks (a 4-bit store,
  // a color table, a key that writes), from Colorize and the frame-store effects.
  // The table is the palette : the Vibe leaves its colors alone (mixSrc 1). Each
  // closes the bottom layer's rack with its effect (or a short chain, a+b).
  mk({
    id: 'iridescent-bands', name: 'Iridescent Bands', family: 'Early Digital',
    blurb: 'Smooth gradients through a sixteen-color table whose channel sums wrap : thin iridescent bands, like oil on a puddle.',
    world: 'parametric',
    vibe: { mixSrc: 1 },
    palette: [K, [0.18, 0.4, 0.37, 1], [0.64, 0.34, 0.25, 1], [0.95, 0.9, 0.81, 1]],
    sources: ['swell', 'interference', 'drift-field', 'organic', 'ramps'],
    layerFx: ['fx-grade', 'fx-store-zoom'],
    stackFx: [['fx-colorize']],
    presets: { 'fx-colorize': ['Oil on water'] },
    pickInputs: { 'fx-colorize': { mapping: [5], depth: [1], soft: [0, 0, 0.35], cycle: [0, 0, 0.25, -0.25], levels: [12, 16, 16], settle: [0] } },
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.2, feedback: 0, coalesce: 0.4
  }),
  mk({
    id: 'color-cycling', name: 'Color Cycling', family: 'Early Digital',
    blurb: 'The color table turns on its own : bands of color flow through the tones of a still gradient, the oldest animation trick there is.',
    world: 'parametric',
    vibe: { mixSrc: 1 },
    palette: [K, [0.29, 0.2, 0.39, 1], [0.85, 0.56, 0.53, 1], [0.97, 0.86, 0.75, 1]],
    sources: ['swell', 'ramps', 'interference', 'op-art', 'drift-field'],
    layerFx: ['fx-grade'],
    stackFx: [['fx-colorize']],
    presets: { 'fx-colorize': ['Color cycling', 'Signal lines', 'Thermal steps', 'Banded negative'] },
    pickInputs: { 'fx-colorize': { cycle: [0.8, 1.2, -1, 1.6], depth: [1], settle: [0] } },
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.15, feedback: 0, gestureTexture: 0.4
  }),
  mk({
    id: 'level-lines', name: 'Level Lines', family: 'Early Digital',
    blurb: 'A line wherever the tone crosses a level, each in its own color, over the picture : a survey map drawn by brightness.',
    world: 'parametric',
    vibe: { mixSrc: 1 },
    palette: [K, [0.43, 0.1, 0.03, 1], [0.91, 0.59, 0.23, 1], [0.98, 0.89, 0.66, 1]],
    sources: ['swell', 'organic', 'drift-field', 'interference', 'erosion'],
    layerFx: ['fx-grade'],
    stackFx: [['fx-colorize']],
    presets: { 'fx-colorize': ['Survey contours'] },
    pickInputs: { 'fx-colorize': { mapping: [6], levels: [8, 10, 12, 14], cycle: [0, 0, 0.3], depth: [1], settle: [0] } },
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.15, feedback: 0, density: 0.45
  }),
  mk({
    id: 'ghost-in-negative', name: 'Ghost in Negative', family: 'Early Digital',
    blurb: 'Copies of the moving forms grabbed every few frames and shown at half over the live picture, all of it in negative : a persistence of vision.',
    world: 'monomedia',
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0 },
    palette: [INK, [0.12, 0.31, 0.53, 1], [0.72, 0.81, 0.89, 1], [0.96, 0.97, 0.97, 1]],
    sources: ['murmuration', 'particle-drift', 'shapes', 'filaments', 'organic'],
    layerFx: ['fx-grade'],
    stackFx: [['node-fieldstore+fx-colorize']],
    presets: { 'node-fieldstore': ['Strobe ghost', 'Persistence'], 'fx-colorize': ['Negative ink', 'Banded negative'] },
    pickInputs: { 'fx-colorize': { depth: [-0.6, -0.8, -1], cycle: [0], settle: [0] } },
    // the negative lights the ground : an upper layer multiplies or darkens it
    blends: ['multiply', 'darken'], layers: [1, 2], useB: 0.1, feedback: 0, drift: 0.15
  }),
  mk({
    id: 'doppelganger', name: 'Doppelganger', family: 'Early Digital',
    blurb: 'The live figure in front of a copy of itself that keeps sliding away and catching up, tinted by a copper table.',
    world: 'parametric',
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0 },
    palette: [K, [0.37, 0.2, 0.09, 1], [0.85, 0.64, 0.36, 1], [0.96, 0.89, 0.73, 1]],
    // (no Shapes : its sparse dots over black came out 82 % black)
    sources: ['murmuration', 'particle-drift', 'organic', 'filaments'],
    layerFx: ['fx-grade'],
    stackFx: [['node-fieldstore+fx-colorize']],
    presets: { 'node-fieldstore': ['Doppelganger'], 'fx-colorize': ['Tinted film', 'Through glass'] },
    pickInputs: {
      'node-fieldstore': { slideX: [0.25, -0.25, 0.18, -0.18], slideY: [0, 0, 0.12, -0.12], every: [10, 12, 16] },
      'fx-colorize': { depth: [0.7, 0.85, 1], settle: [0] }
    },
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.1, feedback: 0
  }),
  mk({
    id: 'patterned-glass', name: 'Patterned Glass', family: 'Early Digital',
    blurb: 'The picture double-exposed with its own coarse blocks and seen through colored glass : soft pixels.',
    world: 'sublimated',
    vibe: { mixSrc: 1 },
    palette: [K, [0.08, 0.33, 0.32, 1], [0.62, 0.8, 0.72, 1], [0.93, 0.97, 0.94, 1]],
    sources: ['organic', 'swell', 'murmuration', 'shapes', 'drift-field'],
    layerFx: ['fx-grade'],
    stackFx: [['fx-store-zoom+fx-colorize']],
    presets: { 'fx-store-zoom': ['Soft pixels'], 'fx-colorize': ['Through glass'] },
    pickInputs: { 'fx-store-zoom': { zoom: [3, 4, 5.5], wet: [0.45, 0.55] }, 'fx-colorize': { settle: [0] } },
    blends: ['screen', 'lighten'], layers: [1, 2], useB: 0.2, feedback: 0, coalesce: 0.6
  }),
  mk({
    id: 'four-bit-video', name: 'Four-Bit Video', family: 'Early Digital',
    blurb: 'A low-resolution store with sixteen levels a channel : wide pixels, uneven zoom blocks and gradients broken into colored steps.',
    world: 'synthetic',
    vibe: { mixSrc: 1 },
    palette: [K, [0.25, 0.24, 0.22, 1], [0.74, 0.72, 0.68, 1], [0.93, 0.91, 0.87, 1]],
    sources: ['shapes', 'organic', 'murmuration', 'swell', 'op-art', 'ten-print'],
    layerFx: ['fx-grade', 'fx-scanlines'],
    stackFx: [['fx-store-zoom+fx-colorize']],
    presets: { 'fx-store-zoom': ['Store look', 'Uneven zoom', 'Wide pixels'], 'fx-colorize': ['Newsprint'] },
    pickInputs: { 'fx-colorize': { mapping: [4], levels: [16], settle: [0] } },
    blends: ['screen', 'lighten', 'difference'], layers: [1, 2], useB: 0.15, feedback: 0
  }),
  mk({
    id: 'wipe-bands', name: 'Wipe Bands', family: 'Early Digital',
    blurb: 'A slit sweeps across a gradient whose color table keeps turning : the colors are painted in time, band after band.',
    world: 'parametric',
    vibe: { mixSrc: 1 },
    palette: [K, [0.18, 0.29, 0.39, 1], [0.79, 0.71, 0.54, 1], [0.95, 0.91, 0.84, 1]],
    sources: ['solid-color'],
    stack: [['solid-color']],
    layerFx: ['fx-grade'],
    stackFx: [['fx-colorize+fx-slit-buffer']],
    presets: { 'fx-colorize': ['Sixteen levels', 'Thermal steps', 'Color cycling', 'Five levels'] },
    pickInputs: {
      'solid-color': { gradient: [1] },
      'fx-colorize': { mapping: [0, 0, 7], cycle: [1, 1.5, -1.2], depth: [1], settle: [0] },
      'fx-slit-buffer': { rate: [0.15, 0.25, 0.4], width: [0.02, 0.04], jitter: [0], jumps: [0], vertical: [0, 1], direction: [0, 2], angle: [0] }
    },
    blends: ['screen'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5
  }),

  // ── Space : points in space (Lattice) and line fields laid on planes
  // (Lowercase through Perspective). White on near-black, one cool shade.
  mk({
    id: 'gravity-well', name: 'Gravity Well', family: 'Space',
    blurb: 'A floor of dots sinking into a funnel where you look, rings travelling out from it.',
    world: 'synthetic',
    palette: [K, [0.22, 0.25, 0.3, 1], [0.92, 0.94, 0.96, 1]],
    sources: ['gen-lattice'],
    stack: [['gen-lattice']],
    bgSources: ['drift-field'], bgOpacity: 0.2,
    pickInputs: {
      'gen-lattice': {
        form: [0], well: [0.6, 0.75, 0.85], ripple: [0.3, 0.45, 0.6], rings: [2, 3, 4], reach: [0.3, 0.35, 0.45],
        tilt: [0.3, 0.38, 0.45], height: [8, 10, 12], fly: [0], spin: [0.01, 0.02, -0.015], pace: [0.25, 0.35],
        swell: [0], audio: [0], streak: [0], jitter: [0], vary: [0, 0.1], count: [180, 220], size: [0.25, 0.32],
        fog: [0.25, 0.35], lens: [0.6, 0.7]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 1], useB: 0, feedback: 0, density: 0.45, coalesce: 0.45
  }),
  mk({
    id: 'starfield', name: 'Starfield', family: 'Space',
    blurb: 'Flying through a room of scattered stars, the near ones streaking past.',
    // synthetic, not sublimated : that World's haze, bloom and trails washed the
    // small stars into a grey veil (mean 42-62, no black left, measured)
    world: 'synthetic',
    context: { haze: 0, bloom: 0.06, trails: 0 },
    palette: [K, [0.18, 0.2, 0.26, 1], [0.94, 0.95, 0.97, 1]],
    sources: ['gen-lattice'],
    stack: [['gen-lattice']],
    bgSources: ['drift-field'], bgOpacity: 0.2,
    pickInputs: {
      'gen-lattice': {
        form: [1], fly: [0.2, 0.35, 0.5], streak: [0.2, 0.35, 0.5], jitter: [0.4, 0.55, 0.7], vary: [0.4, 0.6],
        tilt: [0, 0.05, -0.05], turn: [0, 0.5, -0.5], spin: [0, 0.01], well: [0], ripple: [0], swell: [0], audio: [0],
        count: [160, 200], size: [0.35, 0.45], fog: [0.35, 0.45], lens: [0.6, 0.7]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 1], useB: 0, feedback: 0, density: 0.45
  }),
  // ── The picture lifted into points (Point Cloud) and swept by depth (Depth Scan) ──
  mk({
    id: 'lifted-picture', name: 'Lifted Picture', family: 'Space',
    blurb: 'A picture below, unseen, lifted into a cloud of points standing on its depth, the camera drifting round it. Drag on the preview : the points part under your hand.',
    world: 'parametric',
    palette: [K, [0.3, 0.26, 0.2, 1], [0.92, 0.88, 0.8, 1]],
    sources: ['gen-pointcloud'],
    // the picture, muted : seen only as the points it becomes
    stack: [['scan', 'erosion', 'gen-marble', 'cloud-study'], ['gen-pointcloud']],
    muted: [0],
    reads: { 'gen-pointcloud': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-pointcloud': ['Lifted', 'Floor', 'Orbit', 'Bas-relief', 'Scanned', 'Brightness relief'] },
    pickInputs: { 'gen-pointcloud': { people: [0], splashOn: [0], gain: [1.1, 1.2, 1.35] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(own|raise|density|shape|jitter|ground|splashOn|scanSync|part|partSize|people|burst|bloom|lift|haze)$' }
  }),
  mk({
    id: 'sand-on-the-beat', name: 'Sand on the Beat', family: 'Space',
    blurb: 'A figure of sand floating in the dark : it bursts out on the beat and gathers back, grain by grain, to where it was.',
    world: 'synthetic',
    palette: [K, [0.36, 0.26, 0.16, 1], [0.96, 0.86, 0.68, 1]],
    sources: ['gen-pointcloud'],
    stack: [['gen-pointcloud']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-pointcloud': ['Sand on the beat', 'Burst on the bar', 'Dust', 'Rings'] },
    pickInputs: { 'gen-pointcloud': { people: [0], own: [0, 1, 2], gain: [1.1, 1.25, 1.4] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(own|raise|density|shape|jitter|ground|splash|splashOn|throw|gather|scanSync|part|partSize|people|burst|bloom|lift|haze)$' }
  }),
  mk({
    id: 'wearing-away', name: 'Wearing Away', family: 'Space',
    blurb: 'A picture made of points, coming apart on the wind past a line : the grains leave, thin out and form again.',
    world: 'parametric',
    palette: [K, [0.3, 0.24, 0.2, 1], [0.9, 0.84, 0.74, 1]],
    sources: ['gen-pointcloud'],
    stack: [['scan', 'erosion', 'gen-marble', 'cloud-study'], ['gen-pointcloud']],
    muted: [0],
    reads: { 'gen-pointcloud': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-pointcloud': ['Wearing away', 'Dunes in the wind'] },
    pickInputs: { 'gen-pointcloud': { people: [0], windAngle: [0, 3.1416, 1.5708], windAt: [-0.2, 0, 0.25], gain: [1.1, 1.25] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(own|raise|density|shape|jitter|ground|splashOn|scanSync|part|partSize|people|burst|windAngle|bloom|lift|haze)$' }
  }),
  // ── A picture raised into a landscape (Terrain) ──
  mk({
    id: 'raised-land', name: 'Raised Land', family: 'Space',
    blurb: 'A picture below, unseen, raised into a landscape : its bright parts stand as mountains, terraced and lit by a low sun, the camera drifting over them. Drag on the preview : the land gives under your hand.',
    world: 'parametric',
    palette: [K, [0.3, 0.28, 0.24, 1], [0.9, 0.86, 0.78, 1]],
    sources: ['gen-terrain'],
    // the picture, muted : seen only as the land it becomes
    stack: [['scan', 'erosion', 'gen-marble', 'cloud-study'], ['gen-terrain']],
    muted: [0],
    reads: { 'gen-terrain': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-terrain': ['Figure as mountains', 'Flying over the picture', 'Topo map', 'Terraced hillside'] },
    pickInputs: { 'gen-terrain': { people: [0], raise: [1], fly: [0, 0.12, 0.25] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: SKIP_TERRAIN }
  }),
  mk({
    id: 'endless-land', name: 'Endless Land', family: 'Cinematic / Atmospheric',
    blurb: 'Flying low over a land that never ends : ridges, snow, dunes, islands or lava, a sun low in the haze.',
    world: 'synthetic',
    palette: [K, [0.32, 0.3, 0.28, 1], [0.86, 0.84, 0.8, 1]],
    sources: ['gen-terrain'],
    stack: [['gen-terrain']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-terrain': ['Ridges', 'Snow peaks', 'Desert dunes', 'Islands', 'Lava fields', 'Night valley', 'Moon crater'] },
    pickInputs: { 'gen-terrain': { people: [0], fly: [0.1, 0.18, 0.28] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: SKIP_TERRAIN }
  }),
  mk({
    id: 'survey-map', name: 'Survey Map', family: 'Minimal / Structural',
    blurb: 'A land seen from above as a survey map or a model cut from card : flat steps, a contour line on each, the shadows of a low lamp.',
    world: 'parametric',
    palette: [K, [0.5, 0.46, 0.4, 1], [0.94, 0.92, 0.88, 1]],
    sources: ['gen-terrain'],
    stack: [['gen-terrain']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-terrain': ['Topo map', 'Paper model', 'Terraced hillside'] },
    pickInputs: { 'gen-terrain': { people: [0], fly: [0], tilt: [0.55, 0.75, 0.9] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: SKIP_TERRAIN }
  }),
  // ── The sound laid down as land (Terrain raised by the sound) ──
  mk({
    id: 'sounding-land', name: 'Sounding Land', family: 'Space',
    blurb: 'The sound becomes a country : each moment of the spectrum laid at your feet as a strip of hills, drifting away to the horizon, the land jumping forward on the hits.',
    world: 'parametric',
    palette: [K, [0.36, 0.34, 0.28, 1], [0.92, 0.88, 0.78, 1]],
    sources: ['gen-terrain'],
    stack: [['gen-terrain']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-terrain': ['The sound as land', 'Spectrum survey'] },
    pickInputs: { 'gen-terrain': { people: [0], raise: [3], fly: [0], palette: [0, 2, 4], contours: [0, 0.35, 0.7], soundSpeed: [0.2, 0.35, 0.5], surge: [0.3, 0.5, 0.8], terraces: [0, 0, 14], rough: [0, 0.15] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: SKIP_TERRAIN }
  }),
  mk({
    id: 'night-sounding', name: 'Night Sounding', family: 'Data / Parametric',
    blurb: 'The spectrum as a chart in the dark : terraces and thin contour lines of what was just heard, flowing away under a low moon.',
    world: 'parametric',
    palette: [K, [0.1, 0.14, 0.24, 1], [0.66, 0.76, 0.92, 1]],
    sources: ['gen-terrain'],
    stack: [['gen-terrain']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-terrain': ['Night sounding'] },
    pickInputs: { 'gen-terrain': { people: [0], raise: [3], fly: [0], terraces: [12, 18, 26], contours: [0.8, 1], soundGain: [1.4, 1.8], ambient: [0.7, 0.85], sunHeight: [0.35, 0.5], height: [0.6, 0.7] }, 'fx-grade': { brightness: [0.02, 0.05], contrast: [1], lift: [0.02], gamma: [1, 1.1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: SKIP_TERRAIN }
  }),
  // ── A place scanned, taken apart and put back (Strata) ──
  mk({
    id: 'scanned-place', name: 'Scanned Place', family: 'Space',
    blurb: 'A ruin, a grove or a cloud of gas as a scanner sees it, in its own colors, the camera drifting round it; the hits break it into blocks and it puts itself back.',
    world: 'parametric',
    palette: [K, [0.3, 0.27, 0.23, 1], [0.88, 0.85, 0.78, 1]],
    sources: ['gen-strata'],
    stack: [['gen-strata']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-strata': ['Ruin', 'Grove in slices', 'Nebula', 'Eroded cliff'] },
    pickInputs: { 'gen-strata': { state: [0.1, 0.25, 0.4], spin: [-0.1, 0.06, 0.1] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: SKIP_STRATA }
  }),
  mk({
    id: 'taken-apart', name: 'Taken Apart', family: 'Data / Parametric',
    blurb: 'A place cut by sweeping sections and broken into blocks on the beat, its structure showing where it is open, put back in hard steps.',
    world: 'musical',
    palette: [K, [0.2, 0.22, 0.25, 1], [0.9, 0.93, 0.96, 1]],
    sources: ['gen-strata'],
    stack: [['gen-strata']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-strata': ['Strata on the beat', 'Hard cuts', 'Survey'] },
    pickInputs: { 'gen-strata': { cloud: [0, 0, 1, 2], break: [0.6, 0.8, 1], breakOn: [1, 2, 3], reveal: [0.6, 1], cut: [0, 0.3], links: [0.3, 0.6] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.01, 0.05], skip: SKIP_STRATA }
  }),
  mk({
    id: 'three-views', name: 'Three Views', family: 'Minimal / Structural',
    blurb: 'One scanned place in panels side by side, like the plates of a survey : other angles, other cuts, its colors beside its drawing.',
    world: 'parametric',
    palette: [K, [0.4, 0.4, 0.4, 1], [0.94, 0.94, 0.92, 1]],
    sources: ['gen-strata'],
    stack: [['gen-strata']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-strata': ['Triptych', 'Data sky', 'White plan'] },
    pickInputs: { 'gen-strata': { panels: [2, 3, 3, 4], panelMode: [0, 1, 3], links: [0.4, 0.7] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: SKIP_STRATA }
  }),
  mk({
    id: 'excavation', name: 'Excavation', family: 'Space',
    blurb: 'A picture lifted off the wall as a scan : its points raised by their light, webbed by thin lines, opened in slices that travel through its depth.',
    world: 'parametric',
    palette: [K, [0.28, 0.24, 0.2, 1], [0.9, 0.84, 0.74, 1]],
    sources: ['gen-strata'],
    // the picture, muted : seen only as the cloud it becomes
    stack: [['scan', 'erosion', 'gen-marble', 'cloud-study'], ['gen-strata']],
    muted: [0],
    reads: { 'gen-strata': 0 },
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'gen-strata': ['Lifted picture'] },
    pickInputs: { 'gen-strata': { cloud: [4], raise: [1, 2], depth: [0.5, 0.8], state: [0.1, 0.25], sections: [0, 0.3, 0.5], gain: [1.2, 1.4], links: [0.2, 0.5], tilt: [0.15, 0.3] } },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [2, 2], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: SKIP_STRATA.replace('spread|', 'spread|spin|') }
  }),
  mk({
    id: 'depth-sweep', name: 'Depth Sweep', family: 'Space',
    blurb: 'A plane of light passing through the depth of a picture, near to far, lighting what it crosses with a contour where it meets it.',
    world: 'parametric',
    palette: [K, [0.26, 0.24, 0.22, 1], [0.94, 0.9, 0.82, 1]],
    sources: ['scan', 'erosion', 'cloud-study', 'gen-marble', 'oil-cloud', 'ground'],
    stackFx: [['node-depthscan']],
    bgSources: ['solid-color'],
    bgOpacity: 0,
    presets: { 'node-depthscan': ['Sweep', 'Sonar', 'Ember front', 'Contour only', 'On the bar', 'Brightness isolines'] },
    layerFx: ['fx-grade'],
    blends: ['normal'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, drift: 0.1,
    vibe: { mixSrc: 1 },
    context: { trails: 0, haze: 0, bloom: 0, depth: 0, lightGlow: 0, pbrTexture: 0 },
    motion: { ...SLOW, rate: [0.005, 0.02], skip: '^(mode|reads|flip|sync|direction|outside|invert|restart|bloom|lift|haze)$' }
  }),
  mk({
    id: 'warp-tunnel', name: 'Warp Tunnel', family: 'Space',
    blurb: 'Down an endless tube of dots, the walls streaming past, rings pulsing along it.',
    world: 'synthetic',
    context: { haze: 0, bloom: 0.08, trails: 0 },
    palette: [K, [0.2, 0.22, 0.28, 1], [0.93, 0.95, 0.97, 1]],
    sources: ['gen-lattice'],
    stack: [['gen-lattice']],
    bgSources: ['drift-field'], bgOpacity: 0.15,
    pickInputs: {
      'gen-lattice': {
        form: [2], fly: [0.3, 0.5, 0.8], streak: [0.3, 0.5, 0.7], height: [7, 9, 11], tilt: [0], turn: [0, 0.1, -0.1],
        ripple: [0, 0.3, 0.5], rings: [3, 4, 6], pace: [0.4, 0.6], well: [0, 0.4], reach: [0.3, 0.45], swell: [0, 0.2],
        jitter: [0, 0.15], vary: [0.1, 0.3], count: [180, 220], size: [0.28, 0.35], fog: [0.4, 0.5], lens: [0.7, 0.8],
        spin: [0], audio: [0], side: [0]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 1], useB: 0, feedback: 0, density: 0.45
  }),
  mk({
    id: 'orbit', name: 'Orbit', family: 'Space',
    blurb: 'Circling a single figure of dots : a turning globe, a ring rolling through itself, a wheeling galaxy.',
    world: 'synthetic',
    context: { haze: 0, bloom: 0.06, trails: 0 },
    palette: [K, [0.2, 0.23, 0.28, 1], [0.93, 0.95, 0.97, 1]],
    sources: ['gen-lattice'],
    stack: [['gen-lattice']],
    bgSources: ['drift-field'], bgOpacity: 0.15,
    pickInputs: {
      'gen-lattice': {
        form: [3, 4, 5], fly: [0.1, 0.2, 0.3], spin: [0, 0.02, -0.02], tilt: [0.15, 0.35, 0.55], turn: [0, 0.5, -0.5],
        height: [8, 10, 12], well: [0, 0.5, 0.7], reach: [0.25, 0.4], ripple: [0, 0.4], rings: [3, 4], pace: [0.4, 0.6],
        swell: [0, 0.2], jitter: [0, 0.2], vary: [0.2, 0.5], count: [180, 220], size: [0.3, 0.4], fog: [0.35, 0.5],
        lens: [0.55, 0.65], streak: [0], audio: [0], side: [0],
        // now and then a figure of organic points (seeds, pollen) instead of dots
        irregular: [0, 0, 0.4, 0.7], evolve: [0.15, 0.3]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 1], useB: 0, feedback: 0, density: 0.45
  }),
  mk({
    id: 'crystal-room', name: 'Crystal Room', family: 'Space',
    blurb: 'Inside a perfect lattice of points : every row runs to its vanishing point.',
    world: 'synthetic',
    palette: [K, [0.2, 0.23, 0.28, 1], [0.93, 0.95, 0.97, 1]],
    sources: ['gen-lattice'],
    stack: [['gen-lattice']],
    bgSources: ['drift-field'], bgOpacity: 0.2,
    pickInputs: {
      'gen-lattice': {
        form: [1], jitter: [0], vary: [0, 0.2], fly: [0.05, 0.1], spin: [0.02, 0.03, -0.02], tilt: [0.05, 0.1, -0.05],
        turn: [0, 0.15, -0.15], count: [140, 160, 180], well: [0], ripple: [0], swell: [0], audio: [0], streak: [0],
        fog: [0.3, 0.4], size: [0.3, 0.4], lens: [0.65, 0.75], irregular: [0]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 1], useB: 0, feedback: 0, density: 0.45
  }),
  mk({
    id: 'dot-sea', name: 'Dot Sea', family: 'Space',
    transition: { kind: 'pattern', pattern: 'dots', angle: -90, soft: 0.4, rough: 0.3 },
    blurb: 'Skimming low over a heaving sea of points that runs to a misty horizon.',
    world: 'sublimated',
    palette: [K, [0.16, 0.22, 0.28, 1], [0.86, 0.92, 0.96, 1]],
    sources: ['gen-lattice'],
    stack: [['gen-lattice']],
    bgSources: ['drift-field'], bgOpacity: 0.2,
    pickInputs: {
      'gen-lattice': {
        form: [0], swell: [0.5, 0.6, 0.7], tilt: [0.15, 0.2, 0.25], height: [3, 5, 6], fly: [0.08, 0.12, 0.18],
        well: [0], ripple: [0], spin: [0], audio: [0], streak: [0, 0.15], count: [200, 240], size: [0.25, 0.3],
        fog: [0.45, 0.55], vary: [0, 0.1], jitter: [0], lens: [0.65, 0.75]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 1], useB: 0, feedback: 0, density: 0.45, coalesce: 0.55
  }),
  mk({
    id: 'spectral-floor', name: 'Spectral Floor', family: 'Space',
    blurb: 'A floor of dots the sound lifts in rings : bass at the heart, treble at the rim.',
    world: 'musical',
    palette: [K, [0.2, 0.18, 0.28, 1], [0.9, 0.92, 0.96, 1]],
    sources: ['gen-lattice'],
    stack: [['gen-lattice']],
    bgSources: ['drift-field'], bgOpacity: 0.2,
    pickInputs: {
      'gen-lattice': {
        form: [0], audio: [0.6, 0.8, 1], well: [0.1, 0.2], ripple: [0, 0.1], tilt: [0.35, 0.45], height: [8, 10],
        spin: [0.01, 0.015], fly: [0], swell: [0], streak: [0], jitter: [0], vary: [0], count: [180, 220],
        size: [0.28, 0.32], fog: [0.3], lens: [0.6, 0.7], reach: [0.4, 0.5]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 1], useB: 0, feedback: 0, density: 0.45, tonicity: 0.2
  }),
  mk({
    id: 'line-wall', name: 'Line Wall', family: 'Space',
    blurb: 'A ribbon of machine-cut lines turned away into space, rippling as it goes.',
    world: 'parametric',
    palette: [INK, [0.3, 0.32, 0.35, 1], [0.95, 0.95, 0.95, 1]],
    sources: ['lowercase'],
    stack: [['lowercase']],
    stackFx: [['fx-perspective']],
    bgSources: ['drift-field'], bgOpacity: 0.2,
    pickInputs: {
      lowercase: {
        figure: [2, 8], cells: [36, 48, 60], density: [0.85, 1], split: [0, 0.1], rate: [2, 4], quant: [1, 2],
        hold: [2, 4], jump: [0], scroll: [0, 1], shear: [0], flip: [0], smear: [0, 0.1], halo: [0.05, 0.1], accentAmt: [0]
      },
      'fx-perspective': {
        repeat: [0], turn: [0.45, 0.55, 0.65, -0.55], tilt: [0, 0.1], wave: [0.2, 0.35, 0.5], waves: [1, 1.3],
        waveRate: [0.03, 0.06, -0.04], zoom: [0.85, 0.95], shade: [0.3, 0.45], fog: [0.2, 0.3], lens: [0.6, 0.7],
        bend: [0, 0.1], roll: [0], posX: [0], posY: [0], axis: [0], travel: [0], drift: [0, 0.03], soften: [0.7]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5, coalesce: 0.4
  }),
  mk({
    id: 'crossing', name: 'Crossing', family: 'Space',
    blurb: 'Hard white bars leaning every way and crossing, cut and held on a stepped clock.',
    world: 'parametric',
    palette: [INK, WHITE],
    sources: ['lowercase'],
    stack: [['lowercase'], ['lowercase']],
    bgSources: ['drift-field'], bgOpacity: 0.2,
    pickInputs: {
      lowercase: {
        figure: [8], split: [0.6, 0.75, 0.9], cells: [20, 30, 40], density: [0.55, 0.7], rate: [1.5, 3, 5],
        quant: [1, 2], hold: [1, 2, 4], smear: [0, 0.15], halo: [0.08, 0.15], jump: [0], scroll: [0], shear: [0],
        flip: [0], accentAmt: [0]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten', 'difference'], layers: [1, 2], useB: 0, feedback: 0, density: 0.5,
    motion: { mods: [1, 2], types: ['euclid', 'steps', 'sh', 'lfo'], shapes: ['square', 'rndStep'], rate: [0.2, 1.5], bpm: 0.6, depth: [0.25, 0.5] }
  }),
  mk({
    id: 'data-floor', name: 'Data Floor', family: 'Space',
    blurb: 'A data matrix laid out as a floor to the horizon, sliding toward you.',
    world: 'parametric',
    palette: [K, [0.12, 0.2, 0.24, 1], [0.85, 0.92, 0.94, 1]],
    sources: ['lowercase'],
    stack: [['lowercase']],
    stackFx: [['fx-perspective']],
    bgSources: ['drift-field'], bgOpacity: 0.2,
    pickInputs: {
      lowercase: { figure: [0, 1, 5], cells: [18, 24, 32], density: [0.5, 0.65], flip: [0], shear: [0, 0.1] },
      'fx-perspective': {
        repeat: [1, 2], tilt: [0.55, 0.7, 0.8], turn: [-0.15, 0, 0.15], fog: [0.4, 0.5, 0.6], lens: [0.6, 0.75],
        travel: [0.03, 0.06], drift: [0], wave: [0], bend: [0], roll: [0], zoom: [1, 1.2], posX: [0], posY: [0, 0.15],
        shade: [0], soften: [0.7, 0.8], waves: [1.5], waveRate: [0], axis: [0]
      }
    },
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [1, 1], useB: 0, feedback: 0, density: 0.5
  }),

  // ── Feel Studies : one theme per macro (open Feel · G, then sweep the named
  // macro). Each isolates ONE macro : clean content, every OTHER macro neutral.
  mk({
    id: 'test-density', name: 'Density', family: 'Feel Studies',
    blurb: 'STUDY · Four stacked layers. Sweep DENSITY in Feel (G) : left fades the upper layers out (sparse), right fills them in (dense).',
    world: 'synthetic',
    palette: [K, [0.5, 0.3, 0.6, 1], [0.3, 0.6, 0.55, 1], [0.85, 0.8, 0.4, 1]],
    sources: ['shapes', 'op-art', 'grid-drift', 'contour', 'murmuration'],
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [4, 4], useB: 0
  }),
  mk({
    id: 'test-gesture', name: 'Gesture ⇄ Texture', family: 'Feel Studies',
    blurb: 'STUDY · A moving, textured field. Sweep G↔T : left = gesture (crisp, sharpened motion), right = texture (internalised churn / trails).',
    world: 'musical',
    palette: [K, [0.14, 0.16, 0.2, 1], [0.75, 0.8, 0.85, 1]],
    sources: ['murmuration', 'particle-drift'],
    layerFx: ['fx-grade'],
    blends: ['screen'], layers: [2, 2], useB: 0
  }),
  mk({
    id: 'test-coalesce', name: 'Coalesce', family: 'Feel Studies',
    blurb: 'STUDY · A detailed field. Sweep COALESCE : left breaks it into grain / dither, right gathers it into flat fields of the palette colors.',
    world: 'synthetic',
    palette: [K, [0.2, 0.22, 0.26, 1], [0.85, 0.85, 0.8, 1]],
    sources: ['op-art', 'interference', 'contour'],
    layerFx: ['fx-grade'],
    blends: ['screen'], layers: [1, 2], useB: 0
  }),
  mk({
    id: 'test-tonicity', name: 'Tonicity', family: 'Feel Studies',
    blurb: 'STUDY · NEEDS Audio on. A colourful field. Sweep TONICITY : tonal/harmonic audio pulls colour in, noise pulls toward black-and-white.',
    world: 'peint',
    palette: [K, [0.7, 0.15, 0.4, 1], [0.15, 0.55, 0.7, 1], [0.9, 0.8, 0.3, 1]],
    sources: ['dye-field', 'organic'],
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [2, 2], useB: 0, tonicity: 0.7
  }),
  mk({
    id: 'test-shutter', name: 'Shutter', family: 'Feel Studies',
    blurb: 'STUDY · Fast motion. Sweep SHUTTER : the whole frame stop-motion-steps. Just past off is the choppiest (2 fps), the right end the smoothest (24 fps).',
    world: 'synthetic',
    palette: [K, [0.16, 0.18, 0.22, 1], [0.8, 0.82, 0.86, 1]],
    sources: ['murmuration', 'particle-drift', 'swell'],
    layerFx: ['fx-grade'],
    blends: ['screen'], layers: [2, 2], useB: 0
  }),
  mk({
    id: 'test-drift', name: 'Wander', family: 'Feel Studies',
    blurb: 'STUDY · A calm graded image. Sweep WANDER : the grade slowly wanders (gamma / RGB) with rare analog accidents. Watch over ~10s.',
    world: 'sublimated',
    palette: [K, [0.3, 0.16, 0.12, 1], [0.85, 0.75, 0.6, 1]],
    sources: ['organic', 'membrane'],
    layerFx: ['fx-grade'],
    blends: ['screen'], layers: [1, 1], useB: 0, drift: 0.6
  }),
  mk({
    id: 'test-flow', name: 'Flow ⇄ Interruption', family: 'Feel Studies',
    blurb: 'STUDY · Moving content. Sweep FLOW : left (interruption) stutters (frame-holds, breakup, blank stabs); right (flow) runs liquid : trails, still sharp.',
    world: 'incongruent',
    palette: [K, [0.18, 0.14, 0.24, 1], [0.75, 0.78, 0.85, 1]],
    sources: ['particle-drift', 'murmuration'],
    layerFx: ['fx-grade'],
    blends: ['screen'], layers: [2, 2], useB: 0
  }),
  mk({
    id: 'test-super', name: 'Superimposition', family: 'Feel Studies',
    blurb: 'STUDY · Three distinct layers. Sweep SUPERIMPOSITION : a hypnagogic strobe cross-cuts which single layer shows each drawn frame.',
    world: 'synthetic',
    palette: [K, [0.5, 0.3, 0.2, 1], [0.2, 0.5, 0.6, 1], [0.85, 0.85, 0.5, 1]],
    sources: ['shapes', 'op-art', 'contour', 'grid-drift'],
    layerFx: ['fx-grade'],
    blends: ['screen', 'lighten'], layers: [3, 3], useB: 0
  })

]

/** Generate's first entry : not a theme (nothing is drawn at random) but the
 *  blankest session to start from : four empty layers, no effects, a finish
 *  that leaves the picture as it is, and eight plain modulators running and
 *  bound to nothing (store.ts makeInitComposition, generateInit). */
export const GEN_INIT = {
  id: 'init',
  name: 'Init',
  group: 'Start',
  blurb: 'A blank session to start from : four empty layers, no effects, the picture left as it is, and eight plain modulators running and bound to nothing (slow sine, triangle, square, saw, random steps, smooth random, envelope, ramp). Pick a source on layer 1, then M on any control binds a modulator.'
}

/** Themes grouped by family, in declaration order : drives the dropdown's optgroups. */
export const THEME_FAMILIES: Array<{ family: string; themes: Theme[] }> = (() => {
  const order: string[] = []
  const byFamily = new Map<string, Theme[]>()
  for (const t of THEMES) {
    if (!byFamily.has(t.family)) {
      byFamily.set(t.family, [])
      order.push(t.family)
    }
    byFamily.get(t.family)!.push(t)
  }
  return order.map((family) => ({ family, themes: byFamily.get(family)! }))
})()

export const THEME_BY_ID: Record<string, Theme> = Object.fromEntries(THEMES.map((t) => [t.id, t]))
// Two themes with one id : the later one shadows the earlier in Generate (it
// happened 12-06, Painted Film and Raking Light twice over). Said loudly in dev.
if (import.meta.env?.DEV && Object.keys(THEME_BY_ID).length !== THEMES.length) {
  const seen = new Set<string>()
  console.error('[themes] duplicate ids :', THEMES.map((t) => t.id).filter((id) => seen.has(id) || !seen.add(id)))
}
