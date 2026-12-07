// Master-chain presets : a library of whole-rack chains for the master bus. Applying
// one replaces the chain AND states its Vibe (the pinned mastering stage):
// the chain and the vibe are designed together; the vibe's settings merge
// onto the locked unit without replacing it.

import type { FxBlendArea, LayerState } from '@shared/types'
import { colorizeInputs } from './colorTables'

/** Which layer a node in a chain preset reads, resolved when the preset is
 *  applied : the lowest, the highest, or the second active layer. */
export type LayerPick = 'bottom' | 'top' | 'second'

/** The layers a chain's node can read : a source in A or B, not muted, lowest
 *  first. `reads` picks among them when a chain is applied (and a chain you
 *  save names a node's layer by its place among them). */
export function playingLayers(layers: LayerState[]): number[] {
  return layers
    .map((l, i) => (l.sourceA.kind !== 'none' || (l.sourceB && l.sourceB.kind !== 'none') ? i : -1))
    .filter((i) => i >= 0 && !layers[i].mute)
}

/** The layer a pick lands on (none : no layer plays). */
export function pickLayer(playing: number[], p: LayerPick): number | undefined {
  if (!playing.length) return undefined
  return p === 'bottom' ? playing[0] : p === 'top' ? playing[playing.length - 1] : (playing[1] ?? playing[playing.length - 1])
}

/** A layer as a pick, the way `pickLayer` reads it back (none : a third of
 *  four playing layers, or a layer that does not play, has no name). */
export function layerAsPick(playing: number[], layer: number): LayerPick | undefined {
  if (playing[0] === layer) return 'bottom'
  if (playing[playing.length - 1] === layer) return 'top'
  if (playing[1] === layer) return 'second'
  return undefined
}

export interface MasterPresetFx {
  shaderId: string
  inputs: Record<string, number | number[]>
  /** A node that reads another layer (Lookup, Matte, Remap, Transfert,
   *  Convolution, Mosaique) : which one. Without it the node reads nothing. */
  reads?: LayerPick
  /** Matte's second input (the matte itself). */
  reads2?: LayerPick
  /** Bypassed when applied (absent : on). Your own chains keep it. */
  enabled?: boolean
  /** Dry/wet (absent : fully wet). Your own chains keep it. */
  opacity?: number
  /** Its blend and area (fxUnit.ts; absent : normal over the whole frame). */
  blendArea?: FxBlendArea
}

export interface MasterPreset {
  name: string
  /** A heading in the chain presets menu (the classic chains have none). */
  group?: string
  fx: MasterPresetFx[]
  // Settings merged onto the pinned Vibe Palette.
  vibe: Record<string, number | number[]>
  // Settings merged onto the pinned Context (a dome-safe chain turns its
  // depth vignette off : it darkens the rim of a fisheye).
  context?: Record<string, number | number[]>
  /** My chains : a still of the picture when it was saved (thumbs.ts). */
  thumb?: string
}

export const MASTER_PRESETS: MasterPreset[] = [
  {
    name: 'Clean Grade',
    fx: [{ shaderId: 'fx-grade', inputs: { contrast: 1.15, saturation: 1.05, brightness: 0.01, lift: 0.01 } }],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.3, splitTone: 0 }
  },
  {
    name: 'Cyanotype Print',
    fx: [
      { shaderId: 'fx-palette', inputs: { stops: 4, blend: 1, dither: 0.15, mixSrc: 0, colorA: [0.02, 0.03, 0.08, 1], colorB: [0.05, 0.15, 0.4, 1], colorC: [0.2, 0.5, 0.75, 1], colorD: [0.85, 0.92, 0.95, 1] } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.12, size: 1.8, chroma: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1, saturation: 0.95, gamma: 1, autoLevel: 0.25, splitTone: 0.2, shadowTint: [0.44, 0.47, 0.56, 1], highTint: [0.52, 0.53, 0.5, 1] }
  },
  {
    name: 'Newsprint',
    fx: [
      { shaderId: 'fx-threshold', inputs: { level: 0.5, soft: 0.15, invert: 0 } },
      { shaderId: 'fx-dither', inputs: { levels: 2, scale: 3, amount: 1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 0, lift: 0.04 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 0.9, gamma: 1, autoLevel: 0.5, splitTone: 0 }
  },
  {
    name: 'Broadcast 1986',
    fx: [
      { shaderId: 'fx-grain', inputs: { character: 2, amount: 0.2, size: 2, chroma: 0.5 } },
      { shaderId: 'fx-scanlines', inputs: { count: 400, darkness: 0.3, roll: 0.1 } },
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.008, angle: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1.1, gamma: 1, autoLevel: 0.2, splitTone: 0.25, shadowTint: [0.46, 0.48, 0.54, 1], highTint: [0.56, 0.52, 0.44, 1] }
  },
  {
    name: 'Soft Film',
    fx: [
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.15, size: 1.5, chroma: 0 } },
      { shaderId: 'fx-grade', inputs: { lift: 0.06, saturation: 0.85, contrast: 0.95 } },
      { shaderId: 'fx-streak', inputs: { reach: 0.02, angle: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 0.95, saturation: 0.9, gamma: 0.95, autoLevel: 0.15, splitTone: 0.3, shadowTint: [0.46, 0.49, 0.54, 1], highTint: [0.56, 0.53, 0.46, 1] }
  },
  {
    name: 'Hard Mosh',
    fx: [
      { shaderId: 'fx-mosh-blocks', inputs: { blocks: 24, amount: 0.2, chance: 0.4, rate: 0.6, freak: 0.3 } },
      { shaderId: 'fx-slice-shuffle', inputs: { slices: 24, amount: 0.15, chance: 0.4, rate: 0.5 } },
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.012, angle: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.15, saturation: 1.15, gamma: 1, autoLevel: 0.3, splitTone: 0 }
  },
  {
    name: 'Melt',
    fx: [
      { shaderId: 'fx-smear', inputs: { reach: 0.2, threshold: 0.35, angle: 4.7124 } },
      { shaderId: 'fx-displace', inputs: { amount: 0.05, scale: 3, rate: 0.2 } },
      { shaderId: 'fx-grade', inputs: { saturation: 0.8, contrast: 1.05 } }
    ],
    vibe: { mixSrc: 1, contrast: 1, saturation: 0.85, gamma: 1.1, autoLevel: 0.2, splitTone: 0 }
  },
  {
    name: 'Terminal',
    fx: [
      { shaderId: 'fx-palette', inputs: { stops: 3, blend: 1, dither: 0.2, mixSrc: 0, colorA: [0.02, 0.04, 0.02, 1], colorB: [0.15, 0.6, 0.25, 1], colorC: [0.75, 0.95, 0.7, 1] } },
      { shaderId: 'fx-scanlines', inputs: { count: 500, darkness: 0.25, roll: 0.02 } },
      { shaderId: 'fx-sharpen', inputs: { amount: 0.8 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1, gamma: 1, autoLevel: 0.4, splitTone: 0 }
  },
  {
    name: 'Thermal Cam',
    fx: [
      { shaderId: 'fx-palette', inputs: { stops: 5, blend: 1, dither: 0.12, mixSrc: 0, colorA: [0.02, 0.02, 0.06, 1], colorB: [0.25, 0.08, 0.3, 1], colorC: [0.65, 0.15, 0.2, 1], colorD: [0.9, 0.55, 0.2, 1], colorE: [0.95, 0.9, 0.75, 1] } },
      { shaderId: 'fx-pixelate', inputs: { cells: 160 } },
      { shaderId: 'fx-grain', inputs: { character: 0, amount: 0.1, size: 2, chroma: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1.05, gamma: 1, autoLevel: 0.5, splitTone: 0 }
  },
  {
    name: 'Dusty Projector',
    fx: [
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.25, size: 2, chroma: 0 } },
      { shaderId: 'fx-solarize', inputs: { level: 0.75, strength: 0.3, soft: 0.2 } },
      { shaderId: 'fx-streak', inputs: { reach: 0.03, angle: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 0.9, saturation: 0.8, gamma: 0.9, autoLevel: 0.1, splitTone: 0.35, shadowTint: [0.47, 0.47, 0.52, 1], highTint: [0.57, 0.54, 0.45, 1] }
  },
  {
    name: 'Xerox',
    fx: [
      { shaderId: 'fx-threshold', inputs: { level: 0.55, soft: 0.3, invert: 0 } },
      { shaderId: 'fx-grain', inputs: { character: 0, amount: 0.2, size: 2, chroma: 0 } },
      { shaderId: 'fx-sharpen', inputs: { amount: 1.2 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.25, saturation: 0.7, gamma: 1, autoLevel: 0.6, splitTone: 0 }
  },
  {
    name: 'Deep Fold',
    fx: [
      { shaderId: 'fx-fold', inputs: { vertical: 0, seam: 0.65, offset: 0.15 } },
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.01, angle: 1.5708 } },
      { shaderId: 'fx-grade', inputs: { brightness: -0.05, contrast: 1.15 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 0.95, gamma: 1, autoLevel: 0.2, splitTone: 0 }
  },
  {
    name: 'Night Bus',
    fx: [
      { shaderId: 'fx-grade', inputs: { brightness: -0.1, contrast: 1.3, saturation: 0.55, lift: 0.08 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.12, size: 1.5, chroma: 0 } },
      { shaderId: 'fx-scanlines', inputs: { count: 600, darkness: 0.1, roll: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.85, gamma: 1.15, autoLevel: 0.1, splitTone: 0.4, shadowTint: [0.44, 0.47, 0.56, 1], highTint: [0.55, 0.52, 0.46, 1] }
  },
  {
    name: 'Shatter',
    fx: [
      { shaderId: 'fx-slice-shuffle', inputs: { slices: 48, amount: 0.3, chance: 0.6, rate: 0.9 } },
      { shaderId: 'fx-mosh-blocks', inputs: { blocks: 32, amount: 0.25, chance: 0.4, rate: 0.7, freak: 0.4 } },
      { shaderId: 'fx-stutter', inputs: { rate: 8, chance: 0.5 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.2, saturation: 1.1, gamma: 1, autoLevel: 0.35, splitTone: 0 }
  },
  {
    name: 'Ghost Signal',
    fx: [
      { shaderId: 'fx-stutter', inputs: { rate: 5, chance: 0.35 } },
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.02, angle: 0 } },
      { shaderId: 'fx-grain', inputs: { character: 2, amount: 0.25, size: 2, chroma: 0.5 } }
    ],
    vibe: { mixSrc: 1, contrast: 0.95, saturation: 0.75, gamma: 1, autoLevel: 0.15, splitTone: 0.3, shadowTint: [0.45, 0.5, 0.53, 1], highTint: [0.53, 0.52, 0.5, 1] }
  },
  {
    name: 'Amber Monitor',
    fx: [
      { shaderId: 'fx-palette', inputs: { stops: 3, blend: 1, dither: 0.15, mixSrc: 0, colorA: [0.04, 0.02, 0.01, 1], colorB: [0.85, 0.55, 0.15, 1], colorC: [1, 0.92, 0.75, 1] } },
      { shaderId: 'fx-scanlines', inputs: { count: 450, darkness: 0.3, roll: 0 } },
      { shaderId: 'fx-sharpen', inputs: { amount: 0.6 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1.05, gamma: 1, autoLevel: 0.45, splitTone: 0 }
  },
  {
    name: 'Stencil Print',
    fx: [
      { shaderId: 'fx-posterize', inputs: { levels: 4, gamma: 1.1 } },
      { shaderId: 'fx-dither', inputs: { levels: 3, scale: 3, amount: 0.8 } },
      { shaderId: 'fx-palette', inputs: { stops: 4, blend: 1, dither: 0.1, mixSrc: 0, colorA: [0.04, 0.02, 0.02, 1], colorB: [0.35, 0.1, 0.08, 1], colorC: [0.7, 0.35, 0.15, 1], colorD: [0.9, 0.85, 0.7, 1] } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1.1, gamma: 1, autoLevel: 0.3, splitTone: 0 }
  },
  {
    name: 'Underwater',
    fx: [
      { shaderId: 'fx-displace', inputs: { amount: 0.04, scale: 2, rate: 0.1 } },
      { shaderId: 'fx-palette', inputs: { stops: 3, blend: 1, dither: 0, mixSrc: 0.15, colorA: [0.03, 0.1, 0.12, 1], colorB: [0.1, 0.45, 0.5, 1], colorC: [0.7, 0.9, 0.85, 1] } },
      { shaderId: 'fx-streak', inputs: { reach: 0.05, angle: 1.5708 } }
    ],
    vibe: { mixSrc: 1, contrast: 0.95, saturation: 0.9, gamma: 1.05, autoLevel: 0.2, splitTone: 0.3, shadowTint: [0.43, 0.5, 0.55, 1], highTint: [0.5, 0.54, 0.52, 1] }
  },
  {
    name: 'Concrete',
    fx: [
      { shaderId: 'fx-grade', inputs: { saturation: 0, contrast: 1.2, lift: 0.03 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.2, size: 2.5, chroma: 0 } },
      { shaderId: 'fx-edge', inputs: { gain: 1.2, blend: 0.25 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.15, saturation: 0.6, gamma: 1, autoLevel: 0.4, splitTone: 0.2, shadowTint: [0.47, 0.48, 0.51, 1], highTint: [0.53, 0.52, 0.49, 1] }
  },
  {
    name: 'Wrap Burn',
    fx: [
      { shaderId: 'fx-solarize', inputs: { level: 0.5, strength: 0.9, soft: 0.15 } },
      { shaderId: 'fx-palette', inputs: { stops: 3, blend: 1, dither: 0.2, mixSrc: 0, colorA: [0.03, 0.02, 0.05, 1], colorB: [0.4, 0.2, 0.55, 1], colorC: [0.95, 0.92, 0.98, 1] } },
      { shaderId: 'fx-grain', inputs: { character: 0, amount: 0.12, size: 1.5, chroma: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1.1, gamma: 0.95, autoLevel: 0.25, splitTone: 0 }
  },
  {
    name: 'Chiaroscuro',
    fx: [
      { shaderId: 'fx-grade', inputs: { contrast: 1.6, saturation: 0.6, brightness: -0.05, lift: 0 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.1, size: 1.5, chroma: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.4, saturation: 0.5, autoLevel: 0.3, splitTone: 0.3, shadowTint: [0.42, 0.44, 0.5, 1], highTint: [0.55, 0.52, 0.46, 1] }
  },
  {
    name: 'Sfumato',
    fx: [
      { shaderId: 'fx-streak', inputs: { reach: 0.03, angle: 1.5708 } },
      { shaderId: 'fx-grade', inputs: { contrast: 0.9, saturation: 0.85, lift: 0.05 } }
    ],
    vibe: { mixSrc: 1, contrast: 0.95, saturation: 0.85, gamma: 1.05, autoLevel: 0.15, splitTone: 0.25, shadowTint: [0.46, 0.48, 0.52, 1], highTint: [0.55, 0.52, 0.47, 1] }
  },
  {
    name: 'Pointillism',
    fx: [
      { shaderId: 'fx-pixelate', inputs: { cells: 220 } },
      { shaderId: 'fx-dither', inputs: { levels: 3, scale: 2, amount: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1.15, autoLevel: 0.2 }
  },
  {
    name: 'Daguerreotype',
    fx: [
      { shaderId: 'fx-grade', inputs: { saturation: 0, contrast: 1.3, lift: 0.03 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.12, size: 1.5, chroma: 0 } },
      { shaderId: 'fx-sharpen', inputs: { amount: 0.8 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.2, saturation: 0, gamma: 1.05, autoLevel: 0.4, splitTone: 0.3, shadowTint: [0.44, 0.46, 0.5, 1], highTint: [0.54, 0.52, 0.48, 1] }
  },
  {
    name: 'Solarisation',
    fx: [
      { shaderId: 'fx-solarize', inputs: { level: 0.55, strength: 0.85, soft: 0.12 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.15, saturation: 0.8 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 0.75, autoLevel: 0.25 }
  },
  {
    name: 'Photogram',
    fx: [
      { shaderId: 'fx-threshold', inputs: { level: 0.4, soft: 0.1, invert: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 0, autoLevel: 0.5 }
  },
  {
    name: 'Woodcut',
    fx: [
      { shaderId: 'fx-edge', inputs: { gain: 2.5, blend: 0.7 } },
      { shaderId: 'fx-threshold', inputs: { level: 0.5, soft: 0.05, invert: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.2, saturation: 0, autoLevel: 0.3 }
  },
  {
    name: 'Etching',
    fx: [
      { shaderId: 'fx-edge', inputs: { gain: 2, blend: 0.5 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.15, size: 2, chroma: 0 } },
      { shaderId: 'fx-colorizer', inputs: { gain: 1.2, bias: 0.05, fold: 0, mixSrc: 0, low: [0.08, 0.05, 0.03, 1], mid: [0.5, 0.38, 0.24, 1], high: [0.95, 0.9, 0.78, 1] } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1, autoLevel: 0.2 }
  },
  {
    name: 'Serigraphy',
    fx: [
      { shaderId: 'fx-posterize', inputs: { levels: 4, gamma: 1.1 } },
      { shaderId: 'fx-palette', inputs: { stops: 4, blend: 0.2, dither: 0.1, mixSrc: 0, colorA: [0.05, 0.05, 0.08, 1], colorB: [0.85, 0.2, 0.3, 1], colorC: [0.95, 0.8, 0.2, 1], colorD: [0.95, 0.95, 0.9, 1] } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1.1, autoLevel: 0.2 }
  },
  {
    name: 'Halftone',
    fx: [
      { shaderId: 'fx-posterize', inputs: { levels: 3, gamma: 1 } },
      { shaderId: 'fx-dither', inputs: { levels: 2, scale: 3, amount: 1 } },
      { shaderId: 'fx-sharpen', inputs: { amount: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.15, saturation: 1, autoLevel: 0.3 }
  },
  {
    name: 'Fresco',
    fx: [
      { shaderId: 'fx-grade', inputs: { saturation: 0.7, contrast: 0.95, lift: 0.06 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.18, size: 2.5, chroma: 0.5 } }
    ],
    vibe: { mixSrc: 1, contrast: 0.95, saturation: 0.8, gamma: 1.05, autoLevel: 0.15, splitTone: 0.35, shadowTint: [0.47, 0.46, 0.5, 1], highTint: [0.57, 0.53, 0.45, 1] }
  },
  {
    name: 'Impasto',
    fx: [
      { shaderId: 'fx-displace', inputs: { amount: 0.02, scale: 6, rate: 0.05 } },
      { shaderId: 'fx-sharpen', inputs: { amount: 1.5 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1.05, autoLevel: 0.2 }
  },
  {
    name: 'Collage',
    fx: [
      { shaderId: 'fx-slice-shuffle', inputs: { slices: 16, amount: 0.12, chance: 0.35, rate: 0.3 } },
      { shaderId: 'fx-mosh-blocks', inputs: { blocks: 16, amount: 0.15, chance: 0.3, rate: 0.4, freak: 0.2 } },
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.008, angle: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1.05, autoLevel: 0.2 }
  },
  {
    name: 'Photomontage',
    fx: [
      { shaderId: 'fx-mosh-blocks', inputs: { blocks: 12, amount: 0.2, chance: 0.25, rate: 0.3, freak: 0.35 } },
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.012, angle: 1.5708 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1, autoLevel: 0.2 }
  },
  {
    name: 'Glitch Art',
    fx: [
      { shaderId: 'fx-byte-corrupt', inputs: { depth: 6, scramble: 0.4, blocks: 12, rate: 0.4, chaos: 0.3 } },
      { shaderId: 'fx-slice-shuffle', inputs: { slices: 24, amount: 0.15, chance: 0.4, rate: 0.6 } },
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.015, angle: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1.1, autoLevel: 0.2 }
  },
  {
    name: 'Datamosh',
    fx: [
      { shaderId: 'fx-mosh-blocks', inputs: { blocks: 20, amount: 0.25, chance: 0.4, rate: 0.6, freak: 0.4 } },
      { shaderId: 'fx-smear', inputs: { reach: 0.12, threshold: 0.35, angle: 1.5708 } },
      { shaderId: 'fx-stutter', inputs: { rate: 6, chance: 0.4, bands: 1, jitter: 0, blackout: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1, autoLevel: 0.15 }
  },
  {
    name: 'Teletext',
    fx: [
      { shaderId: 'fx-pixelate', inputs: { cells: 80 } },
      { shaderId: 'fx-posterize', inputs: { levels: 3, gamma: 1 } },
      { shaderId: 'fx-palette', inputs: { stops: 4, blend: 0, dither: 0, mixSrc: 0, colorA: [0, 0, 0, 1], colorB: [0.1, 0.9, 0.9, 1], colorC: [0.95, 0.9, 0.15, 1], colorD: [0.95, 0.95, 0.95, 1] } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1.15, autoLevel: 0.2 }
  },
  {
    name: 'Kinetoscope',
    fx: [
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.2, size: 2, chroma: 0, parasites: 0.4 } },
      { shaderId: 'fx-scanlines', inputs: { count: 400, darkness: 0.2, roll: 0.05 } },
      { shaderId: 'fx-triangle-flicker', inputs: { rate: 6, depth: 0.2, hard: 0, swap: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.6, gamma: 1.05, autoLevel: 0.2, splitTone: 0.35, shadowTint: [0.46, 0.45, 0.5, 1], highTint: [0.58, 0.53, 0.44, 1] }
  },
  {
    name: 'Zoetrope',
    fx: [
      { shaderId: 'fx-triangle-flicker', inputs: { rate: 8, depth: 0.5, hard: 1, swap: 0 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.15, size: 2, chroma: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 0.85, autoLevel: 0.2 }
  },
  {
    name: 'Camera Obscura',
    fx: [
      { shaderId: 'fx-streak', inputs: { reach: 0.04, angle: 1.5708 } },
      { shaderId: 'fx-solarize', inputs: { level: 0.7, strength: 0.3, soft: 0.2 } }
    ],
    vibe: { mixSrc: 1, contrast: 0.95, saturation: 0.7, gamma: 1.1, autoLevel: 0.15 }
  },
  {
    name: 'Infrared Film',
    fx: [
      { shaderId: 'fx-palette', inputs: { stops: 4, blend: 1, dither: 0.1, mixSrc: 0.1, colorA: [0.05, 0.02, 0.08, 1], colorB: [0.5, 0.1, 0.4, 1], colorC: [0.9, 0.4, 0.5, 1], colorD: [1, 0.95, 0.9, 1] } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.12, size: 1.5, chroma: 0.5 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1.1, autoLevel: 0.2 }
  },
  {
    name: 'X-Ray',
    fx: [
      { shaderId: 'fx-colorizer', inputs: { gain: 1.4, bias: 0, fold: 0, mixSrc: 0, low: [0.9, 0.95, 1, 1], mid: [0.2, 0.4, 0.6, 1], high: [0.02, 0.03, 0.08, 1] } },
      { shaderId: 'fx-sharpen', inputs: { amount: 0.6 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.15, saturation: 0.9, autoLevel: 0.4 }
  },
  {
    name: 'Thermogram',
    fx: [
      { shaderId: 'fx-pixelate', inputs: { cells: 120 } },
      { shaderId: 'fx-colorizer', inputs: { gain: 1.3, bias: 0, fold: 0.2, mixSrc: 0, low: [0.02, 0.02, 0.1, 1], mid: [0.7, 0.15, 0.4, 1], high: [0.95, 0.9, 0.3, 1] } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1.1, autoLevel: 0.5 }
  },
  {
    name: 'Op Art',
    fx: [
      { shaderId: 'fx-displace', inputs: { amount: 0.03, scale: 8, rate: 0.1 } },
      { shaderId: 'fx-posterize', inputs: { levels: 2, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.3, saturation: 0, autoLevel: 0.3 }
  },
  {
    name: 'De Stijl',
    fx: [
      { shaderId: 'fx-posterize', inputs: { levels: 3, gamma: 1 } },
      { shaderId: 'fx-palette', inputs: { stops: 5, blend: 0, dither: 0, mixSrc: 0, colorA: [0.05, 0.05, 0.05, 1], colorB: [0.9, 0.15, 0.12, 1], colorC: [0.95, 0.85, 0.1, 1], colorD: [0.1, 0.3, 0.75, 1], colorE: [0.97, 0.97, 0.95, 1] } }
    ],
    vibe: { mixSrc: 1, contrast: 1.15, saturation: 1.2, autoLevel: 0.2 }
  },
  {
    name: 'Constructivism',
    fx: [
      { shaderId: 'fx-threshold', inputs: { level: 0.5, soft: 0.08, invert: 0 } },
      { shaderId: 'fx-palette', inputs: { stops: 3, blend: 0.3, dither: 0.1, mixSrc: 0, colorA: [0.05, 0.03, 0.03, 1], colorB: [0.8, 0.12, 0.1, 1], colorC: [0.95, 0.92, 0.88, 1] } }
    ],
    vibe: { mixSrc: 1, contrast: 1.2, saturation: 1.1, autoLevel: 0.3 }
  },
  {
    name: 'Futurism',
    fx: [
      { shaderId: 'fx-streak', inputs: { reach: 0.12, angle: 0 } },
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.01, angle: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1.05, autoLevel: 0.2 }
  },
  {
    name: 'Vorticism',
    fx: [
      { shaderId: 'fx-distort', inputs: { mode: 4, amount: 0.4, scale: 3, center: [0.5, 0.5], angle: 0, rate: 0 } },
      { shaderId: 'fx-edge', inputs: { gain: 1.5, blend: 0.4 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 0.9, autoLevel: 0.2 }
  },
  {
    name: 'Ukiyo-e',
    fx: [
      { shaderId: 'fx-edge', inputs: { gain: 1.5, blend: 0.25 } },
      { shaderId: 'fx-posterize', inputs: { levels: 5, gamma: 1.1 } },
      { shaderId: 'fx-palette', inputs: { stops: 4, blend: 0.6, dither: 0.05, mixSrc: 0.2, colorA: [0.08, 0.1, 0.14, 1], colorB: [0.3, 0.4, 0.45, 1], colorC: [0.75, 0.6, 0.5, 1], colorD: [0.95, 0.92, 0.85, 1] } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1, autoLevel: 0.2 }
  },
  {
    name: 'Demoscene',
    fx: [
      { shaderId: 'fx-feedback-zoom', inputs: { zoom: 1.03, twist: 0.03, amount: 0.6 } },
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.012, angle: 0 } },
      { shaderId: 'fx-palette', inputs: { stops: 4, blend: 1, dither: 0.1, mixSrc: 0.15, colorA: [0.02, 0.02, 0.08, 1], colorB: [0.2, 0.1, 0.6, 1], colorC: [0.7, 0.2, 0.6, 1], colorD: [0.95, 0.9, 0.95, 1] } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1.15, autoLevel: 0.2 }
  },

  // ── Compression & signal-decay chains (the datamosh research family) ──
  {
    name: 'Transcode Artifact',
    fx: [
      { shaderId: 'fx-compress', inputs: { block: 16, quality: 0.16, ring: 0.7, chroma: 0.8, grid: 0.12 } },
      { shaderId: 'fx-databend', inputs: { bands: 64, shift: 0.06, chance: 0.3, hold: 0.5, channel: 0.4, rate: 0.35 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 1.05, lift: 0.01 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.08, saturation: 1, gamma: 1, autoLevel: 0.2, splitTone: 0.15, shadowTint: [0.45, 0.48, 0.55, 1], highTint: [0.55, 0.53, 0.48, 1] }
  },
  {
    name: 'What the Codec Throws Away',
    fx: [
      { shaderId: 'fx-compress', inputs: { block: 8, quality: 0.3, ring: 0.5, chroma: 0.7, grid: 0, vary: 0.3, view: 1, gain: 5, under: 0.15, look: 1 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.08, saturation: 1, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Macroblock Bloom',
    fx: [
      { shaderId: 'fx-compress', inputs: { block: 24, quality: 0.28, ring: 0.5, chroma: 0.35, grid: 0.2 } },
      { shaderId: 'fx-difference-bloom', inputs: { gain: 3.5, spread: 0.02, keep: 0.25, tint: [0.5, 0.56, 0.72, 1] } },
      { shaderId: 'fx-grade', inputs: { brightness: -0.03, contrast: 1.1, saturation: 0.95 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.95, gamma: 1.05, autoLevel: 0.15, splitTone: 0.2, shadowTint: [0.44, 0.48, 0.56, 1], highTint: [0.53, 0.52, 0.5, 1] }
  },
  {
    name: 'Dropped Frames',
    fx: [
      { shaderId: 'fx-decay', inputs: { amount: 0.55, smear: 0.4, chroma: 0.5, blocks: 0.5, dropout: 0.4, jitter: 0.4 } },
      { shaderId: 'fx-mosh-blocks', inputs: { blocks: 20, amount: 0.2, chance: 0.35, rate: 0.5, freak: 0.3 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 0.9 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.9, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Vertical Hold',
    fx: [
      { shaderId: 'fx-sync-loss', inputs: { roll: 0.4, tear: 0.15, bands: 5, rate: 0.4 } },
      { shaderId: 'fx-tracking', inputs: { band: 0.15, position: 0.1, roll: 0.1, wobble: 0.08, noise: 0.5, rate: 0.4, freeze: 0.2, distort: 0.2, bleed: 0.3, bleedRange: 1.2 } },
      { shaderId: 'fx-scanlines', inputs: { count: 480, darkness: 0.25, roll: 0.05 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.85, gamma: 1.05, autoLevel: 0.15, splitTone: 0.3, shadowTint: [0.44, 0.48, 0.56, 1], highTint: [0.55, 0.52, 0.46, 1] }
  },
  {
    name: 'Tape Chewed',
    fx: [
      { shaderId: 'fx-tracking', inputs: { band: 0.25, position: 0.15, wobble: 0.12, noise: 0.7, rate: 0.5, freeze: 0.4, distort: 0.3, bleed: 0.4, bleedRange: 1.4 } },
      { shaderId: 'fx-grain', inputs: { character: 2, amount: 0.18, size: 2, chroma: 0.5 } }
    ],
    vibe: { mixSrc: 1, contrast: 1, saturation: 0.8, gamma: 1.05, autoLevel: 0.12, splitTone: 0.3, shadowTint: [0.45, 0.5, 0.53, 1], highTint: [0.56, 0.52, 0.45, 1] }
  },
  {
    name: 'Pixel Sorter',
    fx: [
      { shaderId: 'fx-pixelsort', inputs: { low: 0.2, high: 0.78, length: 0.35, vertical: 0, reverse: 0 } },
      { shaderId: 'fx-posterize', inputs: { levels: 5, gamma: 1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 1.05 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1.05, autoLevel: 0.2 }
  },
  {
    name: 'Sort & Bleed',
    fx: [
      { shaderId: 'fx-pixelsort', inputs: { low: 0.25, high: 0.8, length: 0.4, vertical: 1, reverse: 0 } },
      { shaderId: 'fx-rgb-shift', inputs: { offset: 0.02, scale: 0.03, angle: 1.5708, wobble: 0.2 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 1.1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1.1, autoLevel: 0.2 }
  },
  {
    name: 'Ghost Rows',
    fx: [
      { shaderId: 'fx-row-echo', inputs: { rows: 80, chance: 0.35, fade: 0.4, rate: 0.3 } },
      { shaderId: 'fx-light-trails', inputs: { decay: 0.94, drift: 0.005, angle: 1.5708 } },
      { shaderId: 'fx-grade', inputs: { brightness: -0.04, contrast: 1.15, saturation: 0.8 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 0.8, gamma: 1.05, autoLevel: 0.12, splitTone: 0.25, shadowTint: [0.45, 0.49, 0.55, 1], highTint: [0.54, 0.52, 0.48, 1] }
  },
  {
    name: 'Long Exposure',
    fx: [
      { shaderId: 'fx-light-trails', inputs: { decay: 0.98, drift: 0.002, angle: 1.5708 } },
      { shaderId: 'fx-grade', inputs: { lift: 0.05, contrast: 1.1, saturation: 0.9 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.9, gamma: 1.05, autoLevel: 0.1, splitTone: 0.2, shadowTint: [0.44, 0.48, 0.56, 1], highTint: [0.55, 0.53, 0.47, 1] }
  },
  {
    name: 'Rain of Data',
    fx: [
      { shaderId: 'fx-optical-rain', inputs: { amount: 0.6, rain: 0.5, streak: 0.6, columns: 260, disparity: 0.5, edges: 0.6 } },
      { shaderId: 'fx-grade', inputs: { brightness: -0.06, contrast: 1.2, saturation: 0.7 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 0.7, gamma: 1.1, autoLevel: 0.1, splitTone: 0.35, shadowTint: [0.43, 0.49, 0.56, 1], highTint: [0.52, 0.53, 0.5, 1] }
  },
  {
    name: 'Bad Antenna',
    fx: [
      { shaderId: 'fx-ringing', inputs: { gap: 0.012, intensity: 1, angle: 0 } },
      { shaderId: 'fx-tracking', inputs: { band: 0.1, position: 0.06, noise: 0.6, rate: 0.4, freeze: 0.25, distort: 0.15, bleed: 0.3, bleedRange: 1 } },
      { shaderId: 'fx-scanlines', inputs: { count: 520, darkness: 0.2, roll: 0.02 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 0.9, autoLevel: 0.15 }
  },
  {
    name: 'Time Smear',
    fx: [
      { shaderId: 'fx-wide-time', inputs: { width: 60, amount: 0.8, mode: 0, soften: 0.3, drift: 0.005, hue: 0 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 0.9, lift: 0.03 } }
    ],
    vibe: { mixSrc: 1, contrast: 1, saturation: 0.9, gamma: 1.05, autoLevel: 0.12 }
  },
  {
    name: 'Ceramic Tile',
    fx: [
      { shaderId: 'fx-mosaic', inputs: { grid: 0.5, size: 0.85, lumaSize: 0.5, soft: 0.1, shape: 1, gapMix: 0.3 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 1, lift: 0.02 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.08, saturation: 1, autoLevel: 0.2 }
  },
  {
    name: 'Grain Storm',
    fx: [
      { shaderId: 'fx-granular', inputs: { grain: 0.5, density: 0.85, scatter: 0.3, rotate: 0.2, smear: 0.3, rate: 0.6 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 0.75, lift: 0.02 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.75, gamma: 1, autoLevel: 0.15, splitTone: 0.25, shadowTint: [0.46, 0.48, 0.52, 1], highTint: [0.55, 0.52, 0.47, 1] }
  },
  {
    name: 'Cold Solder',
    fx: [
      { shaderId: 'fx-wavefold', inputs: { fold: 0.45, bias: 0.1, symmetry: 0.5, perChannel: 0, wet: 0.7 } },
      { shaderId: 'fx-edge', inputs: { gain: 1.4, blend: 0.3 } },
      { shaderId: 'fx-grade', inputs: { saturation: 0.35, contrast: 1.2, brightness: -0.03 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.15, saturation: 0.4, gamma: 1, autoLevel: 0.25, splitTone: 0.2, shadowTint: [0.45, 0.48, 0.53, 1], highTint: [0.54, 0.53, 0.49, 1] }
  },
  {
    name: 'Oscilloscope',
    fx: [
      { shaderId: 'fx-rutt', inputs: { lines: 90, amp: 0.1, width: 0.2, color: 0.4 } },
      { shaderId: 'fx-palette', inputs: { stops: 3, blend: 1, dither: 0.15, mixSrc: 0, colorA: [0.01, 0.03, 0.02, 1], colorB: [0.15, 0.65, 0.35, 1], colorC: [0.75, 0.98, 0.8, 1] } },
      { shaderId: 'fx-scanlines', inputs: { count: 500, darkness: 0.2, roll: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.1, saturation: 1, autoLevel: 0.35 }
  },
  {
    name: 'Afterimage',
    fx: [
      { shaderId: 'fx-phosphene', inputs: { sensitivity: 0.5, persistence: 0.7, strength: 0.6, complement: 1, threshold: 0.55 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 0.85, brightness: -0.02 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.85, gamma: 1.05, autoLevel: 0.12 }
  },
  {
    name: 'Slit Time',
    fx: [
      { shaderId: 'fx-slit-buffer', inputs: { rate: 0.3, width: 0.03, jitter: 0.2, jumps: 0.2, vertical: 0, direction: 0 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 0.95, lift: 0.02 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.95, autoLevel: 0.15 }
  },
  {
    name: 'Recursion',
    fx: [
      { shaderId: 'fx-transform', inputs: { zoom: 1.08, posX: 0, posY: 0, rotate: 0.04, wrap: 1, shape: 0 } },
      { shaderId: 'fx-feedback-zoom', inputs: { zoom: 1.03, twist: 0.02, amount: 0.5 } },
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.01, angle: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.08, saturation: 1, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Reduction',
    fx: [
      { shaderId: 'fx-abstraction', inputs: { amount: 0.5, disperse: 0.55, posterize: 0.5, desat: 0.45 } },
      { shaderId: 'fx-hue-rotate', inputs: { shift: 0.08, byLuma: 0.2 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 0.9, lift: 0.02 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.9, autoLevel: 0.18, splitTone: 0.2, shadowTint: [0.46, 0.48, 0.53, 1], highTint: [0.55, 0.52, 0.47, 1] }
  },
  {
    name: 'Composite Deck',
    fx: [
      { shaderId: 'fx-ntsc', inputs: { artifact: 0.4, carrier: 0.55, fringe: 0.45, interlace: 0.4, fieldHue: 0.15, fieldCrawl: 0.25 } },
      { shaderId: 'fx-grain', inputs: { character: 2, amount: 0.16, size: 2, chroma: 0.4 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 1.05, lift: 0.04 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1.05, gamma: 1, autoLevel: 0.18, splitTone: 0.25, shadowTint: [0.45, 0.48, 0.55, 1], highTint: [0.57, 0.52, 0.44, 1] }
  },
  {
    name: 'Contour Melt',
    fx: [
      { shaderId: 'node-melt', inputs: { amount: 0.6, width: 0.4, dir: 0.4, gate: 0.12 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.15, saturation: 0.85, lift: 0.05 } }
    ],
    vibe: { mixSrc: 1, contrast: 1, saturation: 0.85, gamma: 1, autoLevel: 0.2, splitTone: 0.2, shadowTint: [0.47, 0.49, 0.53, 1], highTint: [0.54, 0.52, 0.48, 1] }
  },
  {
    // Over any picture : the paint's own texture (Toile's strokes and line) on
    // top of a warm varnish, a little grain of the canvas.
    name: 'Oil on Canvas',
    group: 'Node recipes',
    fx: [
      { shaderId: 'node-toile', inputs: { radius: 0.45, sharp: 0.5, paint: 1, strokes: 0, line: 0.15, threshold: 0.5, mix: 0.7 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.08, saturation: 1.1, lift: 0.02 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.06, size: 1.4, chroma: 0 } }
    ],
    vibe: { contrast: 1.05, saturation: 1.05, gamma: 1, autoLevel: 0.15, splitTone: 0.25, shadowTint: [0.46, 0.46, 0.56, 1], highTint: [0.58, 0.52, 0.42, 1] }
  },
  {
    // The painter's two temperatures over any picture : warm lights, cool
    // shades, the colors deepened, a little grain of the canvas.
    name: 'Warm and Cool',
    fx: [
      { shaderId: 'fx-grade', inputs: { contrast: 1.12, saturation: 1.18, lift: 0.0 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.3, chroma: 0 } }
    ],
    vibe: { contrast: 1.06, saturation: 1.1, gamma: 1, autoLevel: 0.1, splitTone: 0.5, shadowTint: [0.3, 0.42, 0.7, 1], highTint: [0.75, 0.55, 0.3, 1] }
  },
  {
    name: 'Codec Rot',
    group: 'Node recipes',
    fx: [
      { shaderId: 'node-codecmosh', inputs: { cuts: 0.75, pulse: 0, refresh: 0.2, bloom: 0.45, drop: 0.05, quality: 0.35, size: 2, motionFrom: 0, mix: 1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 1.05, lift: 0.02 } }
    ],
    vibe: { contrast: 1.05, saturation: 1.05, gamma: 1, autoLevel: 0.15, splitTone: 0.15, shadowTint: [0.44, 0.48, 0.55, 1], highTint: [0.56, 0.52, 0.45, 1] }
  },
  {
    name: 'Keyframe Hunger',
    group: 'Node recipes',
    fx: [
      { shaderId: 'node-codecmosh', inputs: { cuts: 0.85, pulse: 0.25, refresh: 0, bloom: 0.2, drop: 0.15, quality: 0.12, size: 1, motionFrom: 0, mix: 1 } },
      { shaderId: 'fx-compress', inputs: { block: 16, quality: 0.3, ring: 0.4, chroma: 0.5, grid: 0.1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.15, saturation: 0.9, lift: 0.04 } }
    ],
    vibe: { contrast: 1.1, saturation: 0.9, gamma: 1, autoLevel: 0.2, splitTone: 0.2, shadowTint: [0.5, 0.47, 0.44, 1], highTint: [0.5, 0.52, 0.56, 1] }
  },
  {
    name: 'Liquid Mosh',
    fx: [
      { shaderId: 'node-datamosh', inputs: { mode: 0, motion: 1.2, block: 20, decay: 0.95, refresh: 0.02, moshGate: 0.4, edgeRepel: 0.5, resharp: 0.45, bleed: 0.3, autoBloom: 0.8 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 0.95, lift: 0.03 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.95, gamma: 1, autoLevel: 0.15, splitTone: 0.15, shadowTint: [0.46, 0.49, 0.54, 1], highTint: [0.55, 0.52, 0.46, 1] }
  },
  {
    name: 'Broken Broadcast',
    fx: [
      { shaderId: 'fx-ntsc', inputs: { artifact: 0.55, carrier: 0.7, fringe: 0.35, interlace: 0.7, fieldHue: -0.3, fieldCrawl: 0.5 } },
      { shaderId: 'fx-sync-loss', inputs: { roll: 0.2, tear: 0.08, bands: 4, rate: 0.35 } },
      { shaderId: 'fx-scanlines', inputs: { count: 420, darkness: 0.28, roll: 0.12 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.08, saturation: 1, gamma: 1, autoLevel: 0.2, splitTone: 0.2, shadowTint: [0.45, 0.47, 0.55, 1], highTint: [0.56, 0.53, 0.45, 1] }
  },
  {
    name: 'Melted Print',
    fx: [
      { shaderId: 'node-melt', inputs: { amount: 0.7, width: 0.5, dir: -0.4, gate: 0.1 } },
      { shaderId: 'fx-palette', inputs: { stops: 4, blend: 0.85, dither: 0.12, mixSrc: 0.2, colorA: [0.02, 0.02, 0.03, 1], colorB: [0.22, 0.14, 0.12, 1], colorC: [0.6, 0.42, 0.3, 1], colorD: [0.9, 0.86, 0.78, 1] } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.12, size: 1.6, chroma: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1, saturation: 0.9, gamma: 1, autoLevel: 0.2, splitTone: 0.3, shadowTint: [0.48, 0.47, 0.5, 1], highTint: [0.56, 0.52, 0.45, 1] }
  },
  // ── Time & memory : the native nodes that remember ─────────────────────
  {
    name: 'Echo Memory', group: 'Time & memory',
    fx: [
      { shaderId: 'node-reponse', inputs: { length: 12, decay: 0.6, attack: 0.1, gain: 1.0, stride: 2, mix: 0.7 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 0.9, lift: 0.02 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.9, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Sediment', group: 'Time & memory',
    fx: [
      { shaderId: 'node-sediment', inputs: { deposit: 0.5, decay: 0.7, resurface: 0.45, age: 0.3, interval: 6, stir: 0.25, mix: 0.85 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.1, size: 1.6, chroma: 0 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.85, gamma: 1.05, autoLevel: 0.15, splitTone: 0.2, shadowTint: [0.47, 0.47, 0.5, 1], highTint: [0.55, 0.52, 0.46, 1] }
  },
  {
    name: 'Time Map', group: 'Time & memory',
    fx: [
      { shaderId: 'node-chronoscan', inputs: { source: 2, reach: 0.7, angle: 1.5708, sweep: 0.15, curve: 1.2, stride: 2, mix: 0.85 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 0.95, lift: 0.02 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, autoLevel: 0.15 }
  },
  {
    name: 'Eternal Pair', group: 'Time & memory',
    fx: [
      { shaderId: 'node-eternalism', inputs: { mode: 0, gap: 6, rate: 6, interval: 0.3, detune: 0.2, tint: 0.3, mix: 0.8 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.1, size: 1.5, chroma: 0 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.9, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Ghost Complement', group: 'Time & memory',
    fx: [
      { shaderId: 'node-afterimage', inputs: { decay: 0.6, amount: 0.6, chroma: 0.8, dwell: 0.3, mix: 0.85 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 0.9, brightness: -0.02 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.9, gamma: 1.05, autoLevel: 0.12 }
  },
  {
    name: 'Low Frame Rate', group: 'Time & memory',
    fx: [
      { shaderId: 'node-decimate', inputs: { mode: 0, rate: 8, smooth: 0.2, mix: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.15, size: 1.8, chroma: 0 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.9, autoLevel: 0.15 }
  },
  {
    // Corrosion eats the picture over minutes; mix keeps it always legible.
    name: 'Oxidized', group: 'Time & memory',
    fx: [
      { shaderId: 'node-corrode', inputs: { bury: 0.5, spread: 0.5, eat: 0.6, tone: 0.4, crackle: 0.5, mix: 0.6 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 0.85, lift: 0.02 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.85, gamma: 1, autoLevel: 0.15, splitTone: 0.25, shadowTint: [0.46, 0.47, 0.5, 1], highTint: [0.57, 0.52, 0.44, 1] }
  },
  // Field Store on the whole picture : hard stamps that never fade, the whole
  // frame through a coarse 16-level store, strobed see-through echoes.
  // ── Stamps : chains for the Stamp source's copies (they keep its colors : mixSrc 1). ──
  {
    name: 'Ink Pad', group: 'Stamps',
    fx: [
      { shaderId: 'fx-riso', inputs: { inks: 2, screen: 0, cell: 2.5, contrast: 1.1, misreg: 0.3, drift: 0.1, starve: 0.25, tooth: 0.35, amount: 0.6 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Echoed Copies', group: 'Stamps',
    fx: [
      { shaderId: 'fx-motif', inputs: { copies: 2, offX: 0.08, offY: -0.05, rotate: 0.2, scale: 0.92, fade: 0.55, mode: 0, audio: 0 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.05, saturation: 1.05, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Halftone Stickers', group: 'Stamps',
    fx: [
      { shaderId: 'fx-halftone', inputs: { mode: 0, cell: 7, angle: 0.785, shape: 0, gain: 0.05, soft: 0.25, grit: 0.15, misreg: 0.1, amount: 0.5 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.04, saturation: 1.1, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  // ── Script : chains for the Automata source's glyphs (they keep its ink : mixSrc 1). ──
  {
    name: 'Afterglow Script', group: 'Script',
    fx: [
      { shaderId: 'fx-phosphene', inputs: { sensitivity: 0.5, persistence: 0.55, strength: 0.45, complement: 0, threshold: 0.5 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.05, saturation: 1, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Printed Glyphs', group: 'Script',
    fx: [
      { shaderId: 'fx-riso', inputs: { inks: 1, screen: 0, cell: 2, contrast: 1.15, misreg: 0.25, drift: 0.05, starve: 0.3, tooth: 0.4, amount: 0.55 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Split Signal', group: 'Script',
    fx: [
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.004, angle: 0 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.1, saturation: 1.05, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  // ── Line drawing : chains for the One Line source's pen line (they keep its
  // ink : mixSrc 1). ──
  {
    name: 'Afterglow Line', group: 'Line drawing',
    fx: [
      { shaderId: 'fx-phosphene', inputs: { sensitivity: 0.5, persistence: 0.6, strength: 0.5, complement: 0, threshold: 0.45 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.05, saturation: 1, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Printed Line', group: 'Line drawing',
    fx: [
      { shaderId: 'fx-riso', inputs: { inks: 1, screen: 0, cell: 2, contrast: 1.15, misreg: 0.3, drift: 0.05, starve: 0.25, tooth: 0.45, amount: 0.55 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Ghost Line', group: 'Line drawing',
    fx: [
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.08, saturation: 1, lift: 0, gamma: 0.95 } }
    ],
    context: { trails: 0.45, haze: 0, bloom: 0.08, depth: 0, lightGlow: 0, pbrTexture: 0 },
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  // ── Surfaces : chains for Specimen's sampled surfaces (they keep the picture's own
  // colors : mixSrc 1, no palette map; the depth vignette off, it would read as the
  // dark corners Specimen's EVEN took out). ──
  {
    name: 'Specimen Table', group: 'Surfaces',
    fx: [
      { shaderId: 'fx-perspective', inputs: { tilt: 0.55, turn: 0.12, roll: 0, lens: 0.55, zoom: 1.1, posX: 0, posY: 0, bend: 0, wave: 0, waves: 1.5, waveRate: 0, travel: 0, drift: 0.03, fog: 0.35, shade: 0.35, soften: 0.6, axis: 0, repeat: 1 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.06, saturation: 1, lift: 0.01, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 },
    context: { depth: 0 }
  },
  {
    name: 'Under Glass', group: 'Surfaces',
    fx: [
      { shaderId: 'fx-glass', inputs: { pattern: 1, scale: 26, angle: 0, depth: 0.22, dispersion: 0.25, frost: 0.05, shine: 0.3, seams: 0.15, lightAngle: 2.36, drift: 0, evolve: 0, tint: [0.96, 0.98, 1, 1] } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.04, saturation: 0.95, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 },
    context: { depth: 0 }
  },
  {
    name: 'Surface Memory', group: 'Surfaces',
    fx: [
      { shaderId: 'node-sediment', inputs: { deposit: 0.45, decay: 0.55, resurface: 0.4, age: 0.35, interval: 5, stir: 0.15, mix: 0.8 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.08, saturation: 0.9, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 },
    context: { depth: 0 }
  },
  {
    name: 'Field Print', group: 'Surfaces',
    fx: [
      { shaderId: 'fx-riso', inputs: { inks: 2, screen: 0, cell: 2.5, contrast: 1.15, misreg: 0.25, drift: 0.08, seed: 7, starve: 0.25, tooth: 0.4, amount: 0.55, paper: [0.95, 0.93, 0.88, 1] } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 },
    context: { depth: 0 }
  },
  // ── Marbled paper : chains for Marbling's flat paint (they keep its palette :
  // mixSrc 1, no palette map). ──
  {
    name: 'Endpaper', group: 'Marbled paper',
    fx: [
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.07, size: 1.5, chroma: 0, parasites: 0 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.04, saturation: 0.96, lift: 0.015, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Inked Edges', group: 'Marbled paper',
    fx: [
      { shaderId: 'fx-edge', inputs: { gain: 1.3, blend: 0.4, ink: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1.02, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Rippled Bath', group: 'Marbled paper',
    fx: [
      { shaderId: 'fx-displace', inputs: { amount: 0.008, scale: 3.5, rate: 0.12 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.06, saturation: 1.05, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Riso Print', group: 'Marbled paper',
    fx: [
      { shaderId: 'fx-dither', inputs: { levels: 4, scale: 2, amount: 0.55 } },
      { shaderId: 'fx-grain', inputs: { character: 0, amount: 0.06, size: 2, chroma: 0.1, parasites: 0 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0.01, contrast: 1.08, saturation: 0.9, lift: 0.03, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.1 }
  },
  // ── Drape : the whole picture on a cloth you grab ──
  {
    name: 'Hung Picture', group: 'Relief',
    fx: [
      { shaderId: 'node-drape', inputs: {mode: 0, size: 0.85, crumple: 0.25, gravity: 0.5, wind: 0.2, gust: 0.5, stiffness: 0.7, damping: 0.25, grab: 0.15, audio: 0, people: 0, material: 1, color: [0.03, 0.03, 0.035, 1], sheen: 0.6, folds: 0.6, lightAngle: 2.36, lightHeight: 0.55, tilt: 0.15, behind: 0} }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  {
    name: 'Picture in the Wind', group: 'Relief',
    fx: [
      { shaderId: 'node-drape', inputs: {mode: 1, size: 0.8, crumple: 0.1, gravity: 0.25, wind: 0.7, gust: 0.7, stiffness: 0.7, damping: 0.15, grab: 0.15, audio: 0, people: 0, material: 0, color: [0.08, 0.08, 0.09, 1], sheen: 0.5, folds: 0.6, lightAngle: 2.36, lightHeight: 0.55, tilt: 0.1, behind: 0} }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  {
    name: 'Foil Everything', group: 'Relief',
    fx: [
      { shaderId: 'node-inflate', inputs: { from: 1, threshold: 0.35, puff: 0.5, round: 0.9, volume: 0.5, material: 6, keep: 1, tint: [0.8, 0.82, 0.86, 1], gloss: 0.6, film: 0, filmThick: 0.3, shadow: 0.5, lightAngle: 2.36, lightHeight: 0.55, orbit: 0.3, flow: 0, flowSpeed: 0.3, bands: 3, split: 0.35, ripple: 0.3, rainbow: 0.4, flakes: 180, glint: 0.6, cavity: 0.35, mix: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  // ── Living Brushes : chains that flatter painted strokes ──
  {
    name: 'Wet Paint', group: 'Living Brushes',
    fx: [
      { shaderId: 'node-toile', inputs: { radius: 0.35, sharp: 0.6, paint: 1, strokes: 0, line: 0, threshold: 0.5, mix: 0.5 } },
      { shaderId: 'fx-grain', inputs: { character: 0, amount: 0.05, size: 2, chroma: 0.1, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  {
    name: 'Running Paint', group: 'Living Brushes',
    fx: [
      { shaderId: 'node-melt', inputs: { amount: 0.35, width: 0.3, dir: 0.4, gate: 0.15 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.06, saturation: 0.95, lift: 0.01, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  {
    name: 'Brush Print', group: 'Living Brushes',
    fx: [{ shaderId: 'fx-riso', inputs: {inks: 2, ink1: [0.78, 0.25, 0.18, 1], ink2: [0.12, 0.2, 0.42, 1], ink3: [1, 0.91, 0, 1], screen: 0, cell: 3, contrast: 1.1, misreg: 0.3, drift: 0.1, seed: 7, starve: 0.3, paper: [0.95, 0.93, 0.88, 1], tooth: 0.3, amount: 1} }],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  // ── Print : the whole picture printed ──
  {
    name: 'Newsprint', group: 'Relief',
    fx: [{ shaderId: 'fx-halftone', inputs: {mode: 0, cell: 7, angle: 0.785, shape: 0, gain: 0.08, soft: 0.2, grit: 0.3, misreg: 0.15, ink: [0.08, 0.08, 0.1, 1], ink2: [0.86, 0.24, 0.2, 1], paper: [0.95, 0.93, 0.88, 1], amount: 1} }],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'CMYK Press', group: 'Relief',
    fx: [{ shaderId: 'fx-halftone', inputs: {mode: 2, cell: 8, angle: 0.785, shape: 0, gain: 0.08, soft: 0.2, grit: 0.2, misreg: 0.3, ink: [0.08, 0.08, 0.1, 1], ink2: [0.86, 0.24, 0.2, 1], paper: [0.95, 0.93, 0.88, 1], amount: 1} }],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1.05, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Riso Zine', group: 'Relief',
    fx: [{ shaderId: 'fx-riso', inputs: {inks: 2, ink1: [1, 0.28, 0.55, 1], ink2: [0, 0.47, 0.75, 1], ink3: [1, 0.91, 0, 1], screen: 0, cell: 3, contrast: 1.1, misreg: 0.35, drift: 0.15, seed: 7, starve: 0.3, paper: [0.95, 0.93, 0.88, 1], tooth: 0.3, amount: 1} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Ink on Paper', group: 'Relief',
    fx: [{ shaderId: 'fx-dither', inputs: {levels: 2, scale: 2, amount: 1, pattern: 8, color: 2, ink: [0.07, 0.07, 0.09, 1], paper: [0.93, 0.91, 0.86, 1], angle: 0.785, boil: 0} }],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  // ── Gradient : chains for Diffusion (soft fields kept matte : grain, an afterimage, dots, a print) ──
  {
    name: 'Soft Dust', group: 'Gradient',
    fx: [{ shaderId: 'fx-grain', inputs: { character: 1, amount: 0.16, size: 1.6, chroma: 0, parasites: 0 } }],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 0.9, gamma: 1, autoLevel: 0, splitTone: 0.08 }
  },
  {
    name: 'Afterimage Field', group: 'Gradient',
    fx: [
      { shaderId: 'fx-phosphene', inputs: { sensitivity: 0.5, persistence: 0.72, strength: 0.45, complement: 1, threshold: 0.5 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.12, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.92, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  {
    name: 'Dots in the Dark', group: 'Gradient',
    fx: [{ shaderId: 'fx-halftone', inputs: {mode: 0, cell: 6, angle: 0.785, shape: 0, gain: 0.1, soft: 0.25, grit: 0.25, misreg: 0.1, ink: [0.86, 0.8, 0.7, 1], ink2: [0.62, 0.3, 0.22, 1], paper: [0.02, 0.02, 0.025, 1], amount: 0.85} }],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Even Ramp', group: 'Gradient',
    fx: [{ shaderId: 'fx-palette', inputs: { stops: 4, blend: 1, dither: 0.1, mixSrc: 0, colorA: [0.03, 0.04, 0.2, 1], colorB: [0.55, 0.12, 0.45, 1], colorC: [0.98, 0.55, 0.25, 1], colorD: [1, 0.95, 0.75, 1], colorE: [1, 1, 1, 1], cycle: 0, rampSpace: 1 } }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Round the Wheel', group: 'Gradient',
    fx: [{ shaderId: 'fx-colorizer', inputs: { gain: 1.1, bias: 0, fold: 0, mixSrc: 0, low: [0.08, 0.05, 0.35, 1], mid: [0.85, 0.2, 0.3, 1], high: [0.98, 0.9, 0.35, 1], invert: 0, rampSpace: 2 } }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Gradient Riso', group: 'Gradient',
    fx: [{ shaderId: 'fx-riso', inputs: {inks: 2, ink1: [0.62, 0.42, 0.22, 1], ink2: [0.16, 0.3, 0.42, 1], ink3: [1, 0.91, 0, 1], screen: 0, cell: 3, contrast: 1.15, misreg: 0.3, drift: 0.1, seed: 11, starve: 0.3, paper: [0.9, 0.88, 0.82, 1], tooth: 0.35, amount: 1} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  // ── Blend and area : effects that land in a blend mode, or only somewhere (fxUnit.ts) ──
  {
    name: 'Lines Over', group: 'Blend and area',
    fx: [{ shaderId: 'fx-edge', inputs: { gain: 1.6, blend: 1 }, blendArea: { blend: 4 } }],
    vibe: {}
  },
  {
    name: 'Printed Into', group: 'Blend and area',
    fx: [{ shaderId: 'fx-halftone', inputs: { cell: 8, angle: 0.785, gain: 0.08, soft: 0.2, grit: 0.2, misreg: 0.15, amount: 1 }, blendArea: { blend: 3 } }],
    vibe: {}
  },
  {
    name: 'Hot Center', group: 'Blend and area',
    fx: [{ shaderId: 'fx-hue-rotate', inputs: { shift: 0.5, byLuma: 0, rate: 0 }, blendArea: { area: 1, r: 0.5, soft: 0.8 } }],
    vibe: {}
  },
  {
    name: 'Sorted Highlights', group: 'Blend and area',
    fx: [{ shaderId: 'fx-pixelsort', inputs: { low: 0.25, high: 0.8, length: 0.3, angle: 0 }, blendArea: { area: 3, lo: 0.6, hi: 1, soft: 0.2 } }],
    vibe: {}
  },
  {
    name: 'Split Shadows', group: 'Blend and area',
    fx: [{ shaderId: 'fx-chroma-shift', inputs: { amount: 0.014, angle: 0 }, blendArea: { blend: 9, area: 3, lo: 0, hi: 0.35, soft: 0.2 } }],
    vibe: {}
  },
  {
    name: 'Half Poster', group: 'Blend and area',
    fx: [{ shaderId: 'fx-posterize', inputs: { levels: 4, gamma: 1 }, blendArea: { area: 2, angle: 0, pos: 0.5, soft: 0.35 } }],
    vibe: {}
  },
  // ── Cells : chains for Dividing Cells (a specimen under glass, an afterglow of growth, a print) ──
  {
    name: 'Specimen', group: 'Cells',
    fx: [{ shaderId: 'fx-grain', inputs: { character: 1, amount: 0.14, size: 1.4, chroma: 0, parasites: 0 } }],
    vibe: { mixSrc: 1, contrast: 1.06, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.08 },
    context: { bloom: 0.22, depth: 0.3 }
  },
  {
    name: 'Afterglow Growth', group: 'Cells',
    fx: [
      { shaderId: 'fx-phosphene', inputs: { sensitivity: 0.45, persistence: 0.8, strength: 0.3, complement: 0, threshold: 0.5 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.1, size: 1.4, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0.05 },
    context: { bloom: 0.3 }
  },
  {
    name: 'Cell Print', group: 'Cells',
    fx: [{ shaderId: 'fx-riso', inputs: {inks: 2, ink1: [0.78, 0.3, 0.34, 1], ink2: [0.12, 0.32, 0.4, 1], ink3: [1, 0.91, 0, 1], screen: 0, cell: 3, contrast: 1.12, misreg: 0.25, drift: 0.1, seed: 5, starve: 0.25, paper: [0.93, 0.9, 0.84, 1], tooth: 0.3, amount: 1} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Wet Tissue', group: 'Cells',
    fx: [{ shaderId: 'fx-grade', inputs: { contrast: 1.18, saturation: 1.1, brightness: 0, lift: 0.01 } }],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1.05, gamma: 0.95, autoLevel: 0, splitTone: 0.12 },
    context: { bloom: 0.35, haze: 0.08 }
  },
  // ── Landscape : chains for a Terrain (a land seen across, a map from above) ──
  {
    name: 'Survey Print', group: 'Landscape',
    fx: [{ shaderId: 'fx-riso', inputs: {inks: 2, ink1: [0.55, 0.32, 0.18, 1], ink2: [0.1, 0.4, 0.55, 1], ink3: [1, 0.91, 0, 1], screen: 0, cell: 3, contrast: 1.1, misreg: 0.25, drift: 0.1, seed: 7, starve: 0.25, paper: [0.95, 0.93, 0.88, 1], tooth: 0.3, amount: 1} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Aerial Film', group: 'Landscape',
    fx: [
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.08, saturation: 0.92, lift: 0.02, gamma: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.1, size: 1.3, chroma: 0, parasites: 0.15 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.12 }
  },
  {
    name: 'Night Flight', group: 'Landscape',
    fx: [
      { shaderId: 'fx-palette', inputs: { stops: 3, blend: 1, dither: 0.2, mixSrc: 0, colorA: [0.02, 0.04, 0.02, 1], colorB: [0.15, 0.6, 0.25, 1], colorC: [0.75, 0.95, 0.7, 1] } },
      { shaderId: 'fx-scanlines', inputs: { count: 500, darkness: 0.25, roll: 0.02 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Engraved Map', group: 'Landscape',
    fx: [{ shaderId: 'fx-dither', inputs: {levels: 2, scale: 2, amount: 1, pattern: 8, color: 2, ink: [0.07, 0.07, 0.09, 1], paper: [0.93, 0.91, 0.86, 1], angle: 0.785, boil: 0} }],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    // (for the sound as land : a sea chart, depths in ink blue)
    name: 'Sounding Chart', group: 'Landscape',
    fx: [
      { shaderId: 'fx-palette', inputs: { stops: 4, blend: 1, dither: 0.12, mixSrc: 0.2, colorA: [0.03, 0.07, 0.14, 1], colorB: [0.14, 0.33, 0.46, 1], colorC: [0.6, 0.74, 0.72, 1], colorD: [0.95, 0.91, 0.8, 1] } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.08, size: 1.4, chroma: 0, parasites: 0.1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    // (the hills just gone linger : the land's own memory of the sound)
    name: 'Long Memory', group: 'Landscape',
    fx: [
      { shaderId: 'node-afterimage', inputs: { decay: 0.7, amount: 0.45, chroma: 0.4, dwell: 0.35, mix: 0.8 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.06, saturation: 0.9, lift: 0.01, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.08 }
  },
  // ── Scan : chains for a Strata (points, links and cuts on black) ──
  {
    name: 'Site Blueprint', group: 'Scan',
    fx: [
      { shaderId: 'fx-palette', inputs: { stops: 3, blend: 1, dither: 0.12, mixSrc: 0.15, colorA: [0.02, 0.05, 0.12, 1], colorB: [0.2, 0.42, 0.62, 1], colorC: [0.92, 0.96, 0.98, 1] } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.07, size: 1.3, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Phosphor Survey', group: 'Scan',
    fx: [
      { shaderId: 'fx-light-trails', inputs: { decay: 0.88, drift: 0, angle: 1.5708, knee: 0.05 } },
      { shaderId: 'fx-colorizer', inputs: { gain: 1.15, bias: 0, fold: 0, mixSrc: 0.3, low: [0, 0.01, 0.01, 1], mid: [0.12, 0.5, 0.42, 1], high: [0.85, 1, 0.92, 1], invert: 0 } },
      { shaderId: 'fx-scanlines', inputs: { count: 540, darkness: 0.2, roll: 0.01 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Plate Print', group: 'Scan',
    fx: [{ shaderId: 'fx-riso', inputs: {inks: 2, ink1: [0.12, 0.2, 0.34, 1], ink2: [0.78, 0.36, 0.2, 1], ink3: [1, 0.91, 0, 1], screen: 0, cell: 3, contrast: 1.2, misreg: 0.3, drift: 0.1, seed: 11, starve: 0.3, paper: [0.94, 0.92, 0.87, 1], tooth: 0.35, amount: 1} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Torn Section', group: 'Scan',
    fx: [
      { shaderId: 'fx-rgb-shift', inputs: { offset: 0.004, scale: 0.008, angle: 0, wobble: 0.1, wobRate: 0.2 } },
      { shaderId: 'node-afterimage', inputs: { decay: 0.5, amount: 0.5, chroma: 0.5, dwell: 0.25, mix: 0.85 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.1, size: 1.3, chroma: 0, parasites: 0.15 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  // ── Objects : chains for a Model source, most of them reading its true depth ──
  {
    name: 'Object in Depth', group: 'Objects',
    fx: [
      { shaderId: 'node-parallax', inputs: { amount: 0.55, angle: 0, sway: 0.5, swayRate: 0.6, dof: 0.25, dofShape: 0, focus: 0.75, fog: 0.2, invert: 0, wet: 1.0 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.08, size: 1.2, chroma: 0, parasites: 0.1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0.04 }
  },
  {
    name: 'Pulfrich Object', group: 'Objects',
    fx: [
      { shaderId: 'node-pulfrich', inputs: { mode: 0, source: 1, delay: 6, curve: 1.0, zero: 0.3, separation: 0.55, desat: 0.3, swap: 0, mix: 1.0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Shallow Focus', group: 'Objects',
    fx: [
      { shaderId: 'node-lumablur', inputs: { control: 1, blackWidth: 22, whiteWidth: 0, gamma: 1.0, focus: 0.85, invert: 0, quality: 1, mix: 1.0 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.08, saturation: 1, lift: 0.02, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.98, gamma: 1, autoLevel: 0, splitTone: 0.06 }
  },
  {
    name: 'Object Trails', group: 'Objects',
    fx: [
      { shaderId: 'fx-light-trails', inputs: { decay: 0.95, drift: 0, angle: 1.5708, knee: 0 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.12, saturation: 1.05, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  // ── Mesh : chains for a Grid Mesh (its lines, shards and points on black) ──
  {
    name: 'Neon Stage', group: 'Mesh',
    fx: [
      { shaderId: 'fx-colorizer', inputs: { gain: 1.15, bias: 0, fold: 0, mixSrc: 0, low: [0, 0, 0, 1], mid: [0.75, 0.12, 0.6, 1], high: [1, 0.72, 0.8, 1], invert: 0 } },
      { shaderId: 'fx-light-trails', inputs: { decay: 0.9, drift: 0, angle: 1.5708, knee: 0.1 } },
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.005, angle: 0 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.07, size: 1.3, chroma: 0, parasites: 0 } }
    ],
    vibe: { contrast: 1.04, saturation: 1.05, gamma: 1, autoLevel: 0 }
  },
  {
    name: 'Scribble Glow', group: 'Mesh',
    fx: [
      { shaderId: 'fx-light-trails', inputs: { decay: 0.95, drift: 0, angle: 1.5708, knee: 0 } },
      { shaderId: 'fx-difference-bloom', inputs: { gain: 2.5, spread: 0.01, keep: 0.6, tint: [0.85, 0.9, 1, 1], hold: 0.1, soft: 0.3 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.08, saturation: 1.05, lift: 0, gamma: 1 } }
    ],
    vibe: { contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0 }
  },
  {
    name: 'Shard Afterimage', group: 'Mesh',
    fx: [
      { shaderId: 'node-afterimage', inputs: { decay: 0.55, amount: 0.55, chroma: 0.7, dwell: 0.2, mix: 0.9 } },
      { shaderId: 'fx-rgb-shift', inputs: { offset: 0.006, scale: 0.01, angle: 0, wobble: 0.15, wobRate: 0.3183 } }
    ],
    vibe: { contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0 }
  },
  {
    name: 'Mesh Print', group: 'Mesh',
    fx: [
      { shaderId: 'fx-halftone', inputs: { mode: 0, cell: 6, angle: 0.785, shape: 0, gain: 0.1, soft: 0.25, grit: 0.25, misreg: 0.2, ink: [0.08, 0.08, 0.12, 1], ink2: [0.86, 0.24, 0.2, 1], paper: [0.95, 0.93, 0.88, 1], amount: 1 } }
    ],
    vibe: { contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0 }
  },
  {
    name: 'Mesh in Depth', group: 'Mesh',
    fx: [
      { shaderId: 'node-parallax', inputs: { amount: 0.5, angle: 0, sway: 0.5, swayRate: 0.5, dof: 0.3, dofShape: 0, focus: 0.75, fog: 0.25, invert: 0, wet: 1.0 } },
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.004, angle: 0 } }
    ],
    vibe: { contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0 }
  },
  // ── Glitch : time broken, the pane broken, the picture keyed ──
  {
    name: 'Glitched Memory', group: 'Glitch',
    fx: [
      { shaderId: 'fx-time-glitch', inputs: { time: 0.6, mode: 1, drift: 0.15, chaos: 0.35, rate: 6, sync: 0, blocks: 14, shift: 0.4, split: 0.3, crush: 0.25, inside: 0.7, after: 0.3, burstLen: 0.8, audio: 0, amount: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.08, size: 1.5, chroma: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Rotten Trails', group: 'Glitch',
    fx: [
      { shaderId: 'fx-time-glitch', inputs: { time: 0.75, mode: 1, drift: 0.3, chaos: 0.5, rate: 8, sync: 0, blocks: 24, shift: 0.6, split: 0.4, crush: 0.6, inside: 0.85, after: 0.35, burstLen: 0.8, audio: 0, amount: 1 } },
      { shaderId: 'fx-compress', inputs: { block: 8, quality: 0.45, ring: 0.3, chroma: 0.5, grid: 0, vary: 0.2 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.06, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  {
    name: 'Smashed Screen', group: 'Glitch',
    fx: [{ shaderId: 'fx-break', inputs: { every: 5, sync: 0, after: 2, time: 2.2, force: 0.6, shards: 15, rings: 5, wander: 0.5, broken: 0.35, tilt: 0.7, refract: 0.4, bevel: 0.55, light: 2.3, behind: 0.2, scatter: 0.5, amount: 1, hitX: 0.5, hitY: 0.5 } }],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Healing Glass', group: 'Glitch',
    fx: [
      { shaderId: 'fx-break', inputs: { every: 4, sync: 0, after: 3, time: 2, force: 0.45, shards: 14, rings: 4, wander: 0.5, broken: 0.3, tilt: 0.6, refract: 0.5, bevel: 0.6, light: 2.3, behind: 0.35, scatter: 0.5, amount: 1, hitX: 0.5, hitY: 0.5 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 0.95, lift: 0.01 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  {
    name: 'Outlines Only', group: 'Glitch',
    fx: [
      { shaderId: 'fx-key', inputs: { mode: 2, color: [0.1, 0.72, 0.28, 1], channel: 0, tolerance: 0.18, softness: 0.22, despill: 0, choke: 0.2, feather: 0.15, invert: 0, showMatte: 0, amount: 1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 1.05, lift: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Color Isolate', group: 'Glitch',
    fx: [{ shaderId: 'fx-key', inputs: { mode: 1, color: [0.1, 0.72, 0.28, 1], channel: 0, tolerance: 0.3, softness: 0.15, despill: 0, choke: 0.1, feather: 0.15, invert: 0, showMatte: 0, amount: 1 } }],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1.1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  // ── Glass : the whole picture behind a pane ──
  {
    name: 'Behind Fluted Glass', group: 'Relief',
    fx: [{ shaderId: 'fx-glass', inputs: {pattern: 0, scale: 16, angle: 0, depth: 0.5, dispersion: 0.35, frost: 0.1, shine: 0.35, seams: 0.3, lightAngle: 2.36, tint: [0.94, 0.97, 1, 1], drift: 0} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  {
    name: 'Lens Wall', group: 'Relief',
    fx: [{ shaderId: 'fx-glass', inputs: {pattern: 7, scale: 18, angle: 0, depth: 0.45, dispersion: 0.4, frost: 0.05, shine: 0.35, seams: 0.45, lightAngle: 2.36, tint: [0.94, 0.97, 1, 1], drift: 0, evolve: 0.2, columns: 8, rows: 5, squircle: 4, gap: 0.08, magnify: 1.6, lensVary: 0.25} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.97, gamma: 1, autoLevel: 0, splitTone: 0.04 }
  },
  {
    name: 'Rainy Window', group: 'Relief',
    fx: [{ shaderId: 'fx-rain-pane', inputs: {drops: 0.6, size: 0.45, slide: 0.35, trails: 0.6, fog: 0.5, bend: 0.6, shine: 0.4, tint: [0.9, 0.94, 1, 1]} }],
    vibe: { mixSrc: 1, contrast: 1.0, saturation: 0.85, gamma: 1.02, autoLevel: 0, splitTone: 0.12 }
  },
  // ── Touch and water : the whole picture pushed by the hand, or under water ──
  {
    name: 'Touch the Picture', group: 'Touch and water',
    fx: [{ shaderId: 'node-touch', inputs: {mode: 3, size: 0.18, strength: 0.6, follow: 0.75, fade: 0.35, spring: 0.35, soft: 0.25, speed: 0.45, width: 0.5, fireAt: 0, audio: 0, people: 0, wander: 0, press: 0, point: [0.5, 0.5], shade: 0.3, split: 0, mix: 1} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Shockwave on the Kick', group: 'Touch and water',
    fx: [
      { shaderId: 'node-touch', inputs: {mode: 0, size: 0.2, strength: 0.8, follow: 1, fade: 0.35, spring: 0.35, soft: 0.25, speed: 0.6, width: 0.45, fireAt: 0, audio: 0.85, people: 0, wander: 0, press: 0, point: [0.5, 0.5], shade: 0.4, split: 0.2, mix: 1} },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.06, saturation: 1, lift: 0.01, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Jelly Picture', group: 'Touch and water',
    fx: [{ shaderId: 'node-touch', inputs: {mode: 3, size: 0.25, strength: 0.7, follow: 0.6, fade: 0.4, spring: 0.9, soft: 0.3, speed: 0.45, width: 0.5, fireAt: 0, audio: 0, people: 0, wander: 0, press: 0, point: [0.5, 0.5], shade: 0.35, split: 0, mix: 1} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1.02, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'A Hand of Its Own', group: 'Touch and water',
    fx: [{ shaderId: 'node-touch', inputs: {mode: 3, size: 0.22, strength: 0.55, follow: 0.4, fade: 0.3, spring: 0.55, soft: 0.3, speed: 0.45, width: 0.5, fireAt: 0, audio: 0, people: 0, wander: 0.7, press: 0, point: [0.5, 0.5], shade: 0.3, split: 0, mix: 1} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.98, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  // the picture melts only where it was warmed (Gooey's heat)
  {
    name: 'Warm to the Touch', group: 'Touch and water',
    fx: [{ shaderId: 'node-gooey', inputs: { blur: 0.62, threshold: 0.34, softness: 0.06, fill: 0, key: 0, outside: 0, invert: 0, mix: 1, mode: 1, hand: 1, people: 0, hits: 0, wander: 0, size: 0.1, rise: 0.25, hold: 0.6, decay: 2.5, dissolve: 0.25, halo: [1, 0.45, 0.12, 1], haloWidth: 0.3 } }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Wax in the Room', group: 'Touch and water',
    fx: [
      { shaderId: 'node-gooey', inputs: { blur: 0.55, threshold: 0.32, softness: 0.08, fill: 1, key: 1, outside: 0.2, invert: 0, mix: 1, mode: 1, hand: 1, people: 1, hits: 0.6, wander: 0.5, size: 0.14, rise: 0.6, hold: 1.5, decay: 5, dissolve: 0.15, halo: [1, 0.78, 0.35, 1], haloWidth: 0.25 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.05, saturation: 1, lift: 0.01, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0.06 }
  },
  {
    name: 'Through the Water', group: 'Touch and water',
    fx: [{ shaderId: 'node-ripple', inputs: {rain: 0.25, dropSize: 0.35, audio: 0, motion: 0.25, people: 0, wander: 0, stoneAt: 0, follow: 0.8, press: 0, point: [0.5, 0.5], speed: 0.4, calm: 0.35, edges: 0, refract: 0.5, split: 0.15, shade: 0.35, lightAngle: 2.36, tint: [0.55, 0.68, 0.72, 1], deep: 0.1, mix: 1, byBand: 0, bandSpread: 0.35, bandColor: 0.5, lowColor: [0.95, 0.55, 0.25, 1], midColor: [0.45, 0.85, 0.6, 1], highColor: [0.65, 0.7, 1, 1]} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.96, gamma: 1, autoLevel: 0, splitTone: 0.06 }
  },
  {
    name: 'Drops on the Kick', group: 'Touch and water',
    fx: [{ shaderId: 'node-ripple', inputs: {rain: 0.05, dropSize: 0.35, audio: 0.9, motion: 0.25, people: 0, wander: 0, stoneAt: 0, follow: 0.8, press: 0, point: [0.5, 0.5], speed: 0.5, calm: 0.3, edges: 0, refract: 0.6, split: 0.15, shade: 0.4, lightAngle: 2.36, tint: [0.55, 0.68, 0.72, 1], deep: 0.1, mix: 1, byBand: 0, bandSpread: 0.35, bandColor: 0.5, lowColor: [0.95, 0.55, 0.25, 1], midColor: [0.45, 0.85, 0.6, 1], highColor: [0.65, 0.7, 1, 1]} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.96, gamma: 1, autoLevel: 0, splitTone: 0.06 }
  },
  {
    name: 'Downpour', group: 'Touch and water',
    fx: [
      { shaderId: 'node-ripple', inputs: {rain: 0.85, dropSize: 0.2, audio: 0, motion: 0.25, people: 0, wander: 0, stoneAt: 0, follow: 0.8, press: 0, point: [0.5, 0.5], speed: 0.45, calm: 0.55, edges: 0, refract: 0.45, split: 0.15, shade: 0.3, lightAngle: 2.36, tint: [0.55, 0.68, 0.72, 1], deep: 0.1, mix: 1, byBand: 0, bandSpread: 0.35, bandColor: 0.5, lowColor: [0.95, 0.55, 0.25, 1], midColor: [0.45, 0.85, 0.6, 1], highColor: [0.65, 0.7, 1, 1]} },
      { shaderId: 'fx-grade', inputs: { brightness: -0.02, contrast: 1.04, saturation: 0.88, lift: 0.02, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.0, saturation: 0.9, gamma: 1.02, autoLevel: 0, splitTone: 0.12 }
  },
  {
    name: 'Water You Touch', group: 'Touch and water',
    fx: [
      { shaderId: 'node-ripple', inputs: {rain: 0, dropSize: 0.35, audio: 0, motion: 0, people: 0, wander: 0, stoneAt: 0, follow: 0.8, press: 0, point: [0.5, 0.5], speed: 0.4, calm: 0.2, edges: 0, refract: 0.6, split: 0.15, shade: 0.35, lightAngle: 2.36, tint: [0.55, 0.68, 0.72, 1], deep: 0.1, mix: 1, byBand: 0, bandSpread: 0.35, bandColor: 0.5, lowColor: [0.95, 0.55, 0.25, 1], midColor: [0.45, 0.85, 0.6, 1], highColor: [0.65, 0.7, 1, 1]} },
      { shaderId: 'node-touch', inputs: {mode: 4, size: 0.2, strength: 0.6, follow: 0.55, fade: 0.4, spring: 0.35, soft: 0.25, speed: 0.45, width: 0.5, fireAt: 0, audio: 0, people: 0, wander: 0, press: 0, point: [0.5, 0.5], shade: 0.15, split: 0.1, mix: 1} }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.96, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  // ── Slick : crude oil over the picture ──
  {
    name: 'Black Tide', group: 'Slick',
    fx: [
      { shaderId: 'node-slick', inputs: {seep: 0, size: 0.45, beat: 0, audio: 0, spillAt: 2, press: 0, point: [0.5, 0.5], tide: 0.6, tideFrom: 0, coverage: 0, spread: 0.45, fingers: 0.7, current: 0.2, motion: 0, drips: 0.1, recede: 0, thickness: 0.6, opacity: 1, sheen: 0.7, gloss: 0.75, relief: 0.4, color: [0.035, 0.026, 0.02, 1], lightAngle: 2.36, lightHeight: 0.5, stain: 0.3, mix: 1} },
      { shaderId: 'fx-grade', inputs: { brightness: -0.01, contrast: 1.06, saturation: 0.85, lift: 0.0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.06 }
  },
  {
    name: 'Contamination', group: 'Slick',
    fx: [{ shaderId: 'node-slick', inputs: {seep: 0.35, size: 0.45, beat: 0, audio: 0, spillAt: 2, press: 0, point: [0.5, 0.5], tide: 0, tideFrom: 0, coverage: 0, spread: 0.4, fingers: 0.55, current: 0.2, motion: 0, drips: 0.3, recede: 0, thickness: 0.6, opacity: 1, sheen: 0.7, gloss: 0.75, relief: 0.4, color: [0.035, 0.026, 0.02, 1], lightAngle: 2.36, lightHeight: 0.5, stain: 0.3, mix: 1} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.96, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  {
    name: 'Petrol Sheen', group: 'Slick',
    fx: [{ shaderId: 'node-slick', inputs: {seep: 0.6, size: 0.3, beat: 0, audio: 0, spillAt: 2, press: 0, point: [0.5, 0.5], tide: 0, tideFrom: 0, coverage: 0, spread: 0.55, fingers: 0.55, current: 0.35, motion: 0, drips: 0, recede: 0, thickness: 0.05, opacity: 1, sheen: 1, gloss: 0.5, relief: 0.4, color: [0.035, 0.026, 0.02, 1], lightAngle: 2.36, lightHeight: 0.5, stain: 0, mix: 1} }],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1.02, gamma: 1, autoLevel: 0, splitTone: 0.04 }
  },
  {
    name: 'Spills on the Kick', group: 'Slick',
    fx: [{ shaderId: 'node-slick', inputs: {seep: 0, size: 0.35, beat: 0, audio: 0.9, spillAt: 2, press: 0, point: [0.5, 0.5], tide: 0, tideFrom: 0, coverage: 0, spread: 0.45, fingers: 0.55, current: 0.2, motion: 0, drips: 0.3, recede: 0, thickness: 0.6, opacity: 1, sheen: 0.7, gloss: 0.75, relief: 0.4, color: [0.035, 0.026, 0.02, 1], lightAngle: 2.36, lightHeight: 0.5, stain: 0.3, mix: 1} }],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.96, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  {
    name: 'Oil and Recovery', group: 'Slick',
    fx: [
      { shaderId: 'node-slick', inputs: {seep: 0.45, size: 0.45, beat: 0, audio: 0, spillAt: 2, press: 0, point: [0.5, 0.5], tide: 0, tideFrom: 0, coverage: 0, spread: 0.45, fingers: 0.55, current: 0.2, motion: 0, drips: 0.3, recede: 0.35, thickness: 0.6, opacity: 1, sheen: 0.7, gloss: 0.75, relief: 0.4, color: [0.035, 0.026, 0.02, 1], lightAngle: 2.36, lightHeight: 0.5, stain: 0.6, mix: 1} },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.04, saturation: 0.9, lift: 0.01, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.06 }
  },
  // ── Relief : volume and film over the whole picture ──
  {
    name: 'Chrome Everything', group: 'Relief',
    fx: [
      { shaderId: 'node-inflate', inputs: { from: 1, threshold: 0.35, puff: 0.55, round: 0.9, volume: 0.5, material: 3, keep: 1, tint: [0.8, 0.82, 0.86, 1], gloss: 0.6, film: 0, filmThick: 0.3, shadow: 0.5, lightAngle: 2.36, lightHeight: 0.55, orbit: 0.1, flow: 0, flowSpeed: 0.3, bands: 3, split: 0.35, ripple: 0.3, mix: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Flowing Picture', group: 'Relief',
    fx: [
      { shaderId: 'node-inflate', inputs: { from: 1, threshold: 0.35, puff: 0.6, round: 0.95, volume: 0.5, material: 3, keep: 1, tint: [0.8, 0.82, 0.86, 1], gloss: 0.6, film: 0, filmThick: 0.3, shadow: 0.4, lightAngle: 2.36, lightHeight: 0.55, orbit: 0.05, flow: 1, flowSpeed: 0.25, bands: 2.5, split: 0.4, ripple: 0.35, mix: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Oil on Everything', group: 'Relief',
    fx: [
      { shaderId: 'fx-thinfilm', inputs: { thickness: 0.32, follow: 0.6, swirl: 0.4, scale: 2.5, rate: 0.12, lean: 0.3, ior: 1.45, keep: 0.75, amount: 0.9 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1.05, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Soap Picture', group: 'Relief',
    fx: [
      { shaderId: 'node-inflate', inputs: { from: 1, threshold: 0.4, puff: 0.5, round: 1, volume: 0.45, material: 4, keep: 1, tint: [0.8, 0.82, 0.86, 1], gloss: 0.7, film: 0, filmThick: 0.28, shadow: 0.25, lightAngle: 2.36, lightHeight: 0.6, orbit: 0.05, flow: 0, flowSpeed: 0.3, bands: 3, split: 0.35, ripple: 0.3, mix: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Studio Relief', group: 'Relief',
    fx: [
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.1, saturation: 1, lift: 0, gamma: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.025, size: 1.2, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  // ── Fur : chains for a coat under the lamp (they keep its colors : mixSrc 1). ──
  {
    name: 'Studio Hide', group: 'Fur',
    fx: [
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.14, saturation: 1.02, lift: 0, gamma: 0.96 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.03, size: 1.2, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Flash Photo', group: 'Fur',
    fx: [
      { shaderId: 'fx-grade', inputs: { brightness: 0.02, contrast: 1.3, saturation: 1.08, lift: 0, gamma: 0.9 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.4, chroma: 0.05, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.06, saturation: 1.02, gamma: 1, autoLevel: 0, splitTone: 0.08 }
  },
  {
    name: 'Faded Rug', group: 'Fur',
    fx: [
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 0.92, saturation: 0.72, lift: 0.03, gamma: 1.05 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.08, size: 1.8, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1, saturation: 0.9, gamma: 1, autoLevel: 0, splitTone: 0.15 }
  },
  // ── Sand plate : chains for sand on metal (they keep its colors : mixSrc 1, and
  // no bloom : a white grain that glows stops being a grain). ──
  {
    name: 'Macro Plate', group: 'Sand plate',
    fx: [
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.12, saturation: 0.9, lift: 0, gamma: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.2, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Blueprint', group: 'Sand plate',
    fx: [
      { shaderId: 'fx-palette', inputs: { stops: 3, blend: 1, dither: 0.05, mixSrc: 0, colorA: [0.02, 0.07, 0.2, 1], colorB: [0.12, 0.3, 0.55, 1], colorC: [0.9, 0.95, 1, 1] } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.035, size: 1.4, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Wet Print', group: 'Sand plate',
    fx: [
      { shaderId: 'fx-solarize', inputs: { level: 0.72, strength: 0.28, soft: 0.25 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.08, saturation: 0.8, lift: 0.012, gamma: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.07, size: 1.6, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.9, gamma: 1, autoLevel: 0, splitTone: 0.12 }
  },
  // ── Depth : a plane through the depth (Depth Scan), slices, and chains for a
  // Point Cloud (they keep its colors : mixSrc 1). ──
  {
    name: 'Depth Sweep', group: 'Depth',
    fx: [
      { shaderId: 'node-depthscan', inputs: {mode: 0, reads: 0, flip: 0, period: 4, sync: 0, direction: 0, position: 0.5, width: 0.08, trail: 0.3, brighten: 1, tint: 0.35, glow: [0.93, 0.88, 0.78, 1], line: 0.5, enlarge: 0.3, rest: 0.2, sliceAt: 0.6, sliceWidth: 0.3, softness: 0.05, outside: 0, dim: 0.15, invert: 0, wet: 1} },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.06, saturation: 1, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Sonar', group: 'Depth',
    fx: [
      { shaderId: 'node-depthscan', inputs: {mode: 0, reads: 0, flip: 0, period: 3, sync: 0, direction: 1, position: 0.5, width: 0.04, trail: 0.7, brighten: 1.6, tint: 0.8, glow: [0.55, 0.95, 0.85, 1], line: 0.9, enlarge: 0.3, rest: 0.85, sliceAt: 0.6, sliceWidth: 0.3, softness: 0.05, outside: 0, dim: 0.15, invert: 0, wet: 1} },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.04, size: 1.3, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.05 }
  },
  {
    name: 'Plane on the Bar', group: 'Depth',
    fx: [
      { shaderId: 'node-depthscan', inputs: {mode: 0, reads: 0, flip: 0, period: 4, sync: 3, direction: 2, position: 0.5, width: 0.1, trail: 0.3, brighten: 1, tint: 0.35, glow: [0.93, 0.88, 0.78, 1], line: 0.5, enlarge: 0.3, rest: 0.4, sliceAt: 0.6, sliceWidth: 0.3, softness: 0.05, outside: 0, dim: 0.15, invert: 0, wet: 1} },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.08, saturation: 1, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Depth Contours', group: 'Depth',
    fx: [
      { shaderId: 'node-depthscan', inputs: {mode: 0, reads: 0, flip: 0, period: 7, sync: 0, direction: 2, position: 0.5, width: 0.03, trail: 0, brighten: 0, tint: 0, glow: [0.93, 0.88, 0.78, 1], line: 1, enlarge: 0, rest: 0.15, sliceAt: 0.6, sliceWidth: 0.3, softness: 0.05, outside: 0, dim: 0.15, invert: 0, wet: 1} },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.04, saturation: 0.9, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.06 }
  },
  {
    name: 'Only the Near', group: 'Depth',
    fx: [
      { shaderId: 'node-depthscan', inputs: {mode: 1, reads: 0, flip: 0, period: 4, sync: 0, direction: 0, position: 0.5, width: 0.08, trail: 0.3, brighten: 1, tint: 0.35, glow: [0.93, 0.88, 0.78, 1], line: 0.5, enlarge: 0.3, rest: 0.2, sliceAt: 0.78, sliceWidth: 0.44, softness: 0.07, outside: 1, dim: 0.08, invert: 0, wet: 1} },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.1, saturation: 1, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Ember Front', group: 'Depth',
    fx: [
      { shaderId: 'node-depthscan', inputs: {mode: 0, reads: 0, flip: 0, period: 4, sync: 0, direction: 0, position: 0.5, width: 0.06, trail: 0.8, brighten: 1.4, tint: 0.7, glow: [1, 0.55, 0.2, 1], line: 0.5, enlarge: 0.6, rest: 0.5, sliceAt: 0.6, sliceWidth: 0.3, softness: 0.05, outside: 0, dim: 0.15, invert: 0, wet: 1} },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.3, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1.02, gamma: 1, autoLevel: 0, splitTone: 0.1 }
  },
  {
    name: 'Night Points', group: 'Depth',
    fx: [
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.14, saturation: 1.02, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Points Under a Scan', group: 'Depth',
    fx: [
      { shaderId: 'node-depthscan', inputs: {mode: 0, reads: 1, flip: 0, period: 6, sync: 0, direction: 0, position: 0.5, width: 0.1, trail: 0.5, brighten: 1.2, tint: 0.25, glow: [0.93, 0.88, 0.78, 1], line: 0, enlarge: 0.5, rest: 0.1, sliceAt: 0.6, sliceWidth: 0.3, softness: 0.05, outside: 0, dim: 0.15, invert: 0, wet: 1} },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.08, saturation: 1, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Hard Memory', group: 'Frame Store',
    fx: [
      { shaderId: 'node-fieldstore', inputs: { mode: 0, show: 0, key: 0, threshold: 0.6, invert: 0, clock: 1, every: 4, size: 2, bits: 4, slideX: 0, slideY: 0, hue: 0.08, drift: 0.05, keep: 0, mix: 1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.08, saturation: 0.95, lift: 0.01 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Sixteen Levels', group: 'Frame Store',
    fx: [
      { shaderId: 'node-fieldstore', inputs: { mode: 4, show: 0, key: 5, threshold: 0.5, invert: 0, clock: 0, every: 5, size: 2, bits: 4, slideX: 0, slideY: 0, hue: 0.08, drift: 0.05, keep: 0, mix: 1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 1.05, lift: 0.0 } }
    ],
    vibe: { contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0.1 }
  },
  {
    name: 'Strobe Ghost', group: 'Frame Store',
    fx: [
      { shaderId: 'node-fieldstore', inputs: { mode: 2, show: 0, key: 0, threshold: 0.35, invert: 0, clock: 1, every: 8, size: 2, bits: 4, slideX: 0, slideY: 0, hue: 0.08, drift: 0.05, keep: 0, mix: 1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 0.9, lift: 0.02 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.9, gamma: 1, autoLevel: 0.15, splitTone: 0.15, shadowTint: [0.45, 0.48, 0.55, 1], highTint: [0.56, 0.52, 0.46, 1] }
  },
  {
    name: 'Slow Loop', group: 'Time & memory',
    fx: [
      { shaderId: 'node-feedback', inputs: { feedback: 0.7, gain: 1.0, zoom: 0.01, rotate: 0.01, driftX: 0, driftY: 0, warp: 0.4, hue: 0.02 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 0.95 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, gamma: 1, autoLevel: 0.2 }
  },

  // ── Node recipes : Faultline and the layer-reading nodes ───────────────
  // A node that reads a layer is pointed at an active one when the preset is
  // applied (`reads` : the bottom, top or second layer in the stack).
  {
    name: 'Fault Lines', group: 'Node recipes',
    fx: [
      { shaderId: 'node-faultline', inputs: { type: 0, rate: 2, dirt: 0.5, depth: 0.6, hold: 0.08 } },
      { shaderId: 'fx-scanlines', inputs: { count: 480, darkness: 0.15, roll: 0 } }
    ],
    vibe: { contrast: 1.08, saturation: 0.9, autoLevel: 0.15 }
  },
  {
    name: 'Gooey', group: 'Node recipes',
    fx: [
      { shaderId: 'node-gooey', inputs: { blur: 0.45, threshold: 0.35, softness: 0.08, fill: 1, key: 1, outside: 0.15, invert: 0, mix: 0.9 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 1 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, autoLevel: 0.2 }
  },
  {
    name: 'Luma Focus', group: 'Node recipes',
    fx: [
      { shaderId: 'node-lumablur', inputs: { control: 0, blackWidth: 0, whiteWidth: 24, gamma: 1, focus: 0.5, invert: 0, quality: 1, mix: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.08, size: 1.5, chroma: 0 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, gamma: 1.05, autoLevel: 0.12 }
  },
  {
    name: 'Live Palette', group: 'Node recipes',
    fx: [
      { shaderId: 'node-lookup', reads: 'top', inputs: { index: 0, axis: 2, position: 0.4, band: 0.3, offset: 0, cycles: 1, gamma: 1, mirror: 0, mix: 0.85 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 1 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, autoLevel: 0.2 }
  },
  {
    name: 'Layer Matte', group: 'Node recipes',
    fx: [
      { shaderId: 'node-matte', reads: 'bottom', reads2: 'top', inputs: { channel: 0, low: 0.2, high: 0.8, invert: 0, swap: 0, empty: 0, mix: 1 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, autoLevel: 0.2 }
  },
  {
    name: 'Remapped', group: 'Node recipes',
    fx: [
      { shaderId: 'node-remap', reads: 'second', inputs: { mode: 1, amount: 0.3, scale: 0.8, offsetX: 0, offsetY: 0, extend: 2, swap: 0, mix: 1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 0.95 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, autoLevel: 0.15 }
  },
  {
    name: 'Imprint', group: 'Node recipes',
    fx: [
      { shaderId: 'node-transfert', reads: 'top', inputs: { mode: 1, amount: 0.35, inertie: 0.6, flowScale: 1, flowBlur: 8, magnitudeGamma: 1, channelSpread: 0, taps: 12, falloff: 0.5, invert: 0, bidirectional: 0, flowRes: 1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 0.95 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, autoLevel: 0.15 }
  },
  {
    name: 'Stamp', group: 'Node recipes',
    fx: [
      { shaderId: 'node-convolve', reads: 'top', inputs: { scale: 0.6, taps: 7, threshold: 0.15, kernelGamma: 1.2, boost: 0.2, gain: 1.1, mix: 0.6, additive: 1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 0.95, brightness: -0.02 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, autoLevel: 0.15 }
  },
  {
    name: 'Live Mosaic', group: 'Node recipes',
    fx: [
      { shaderId: 'node-mosaique', reads: 'bottom', inputs: { tile: 26, corpus: 2, structure: 0.5, orient: 2, correct: 0.6, melt: 0.35, stick: 0.7, jitter: 0.1, shape: 2, irregular: 0.6, drift: 0.1, gain: 1, mix: 0.9 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, autoLevel: 0.2 }
  },
  {
    name: 'Wake', group: 'Node recipes',
    fx: [
      { shaderId: 'node-ibfv', inputs: { flow: 0.5, inject: 0.15, scale: 0.5, field: 0.5, motion: 0.5, swirl: 0.5, mix: 0.7 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 0.9 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.9, autoLevel: 0.15 }
  },
  {
    name: 'Painterly', group: 'Node recipes',
    fx: [
      { shaderId: 'node-toile', inputs: { radius: 0.5, sharp: 0.5, paint: 1, strokes: 0, line: 0.3, threshold: 0.5, mix: 0.9 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.08, size: 1.8, chroma: 0 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, autoLevel: 0.15 }
  },

  // ── Store : frame-store tricks (Shatter, Crawl, Store Zoom). No mixSrc : a
  //    Generate scene keeps its palette mapping. ──
  {
    name: 'Store · Shatter', group: 'Frame Store',
    fx: [
      { shaderId: 'fx-shatter', inputs: { rate: 1.5, sync: 0, pattern: 0, scale: 3, density: 0.5, flip: 0, slide: 0, wet: 1 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.05, saturation: 0.95, lift: 0.01, gamma: 1 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Store · Catch-up', group: 'Frame Store',
    fx: [
      { shaderId: 'fx-shatter', inputs: { rate: 2, sync: 0, pattern: 7, scale: 3, density: 0.45, flip: 0, slide: 0, wet: 1 } },
      { shaderId: 'fx-store-zoom', inputs: { zoom: 1, stretch: 0, magnify: 1, mirror: 0, panX: 0, panY: 0, scrollX: 0, scrollY: 0, lines: 256, wide: 1.5, wet: 1 } }
    ],
    vibe: { contrast: 1.08, saturation: 0.9, gamma: 1, autoLevel: 0.2 }
  },
  {
    name: 'Store · Trail Crawl', group: 'Frame Store',
    fx: [
      { shaderId: 'fx-crawl', inputs: { threshold: 0.08, fade: 8, ground: 0, wet: 1, band: 1, cycle: 0.1, steps: 8, palette: 0, stops: 4, colorA: [0.03, 0.03, 0.04, 1], colorB: [0.12, 0.2, 0.28, 1], colorC: [0.78, 0.5, 0.22, 1], colorD: [0.94, 0.9, 0.8, 1], colorE: [1, 1, 1, 1] } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.08, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Store · Crawl Mosaic', group: 'Frame Store',
    fx: [
      { shaderId: 'fx-crawl', inputs: { threshold: 0.08, fade: 8, ground: 0, wet: 1, band: 0.8, cycle: 0.12, steps: 8, palette: 1, stops: 4, colorA: [0.03, 0.03, 0.04, 1], colorB: [0.12, 0.2, 0.28, 1], colorC: [0.78, 0.5, 0.22, 1], colorD: [0.94, 0.9, 0.8, 1], colorE: [1, 1, 1, 1] } },
      { shaderId: 'fx-store-zoom', inputs: { zoom: 3.3, stretch: 0, magnify: 0, mirror: 0, panX: 0, panY: 0, scrollX: 0, scrollY: 0, lines: 200, wide: 1.5, wet: 1 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.2 }
  },
  {
    name: 'Store · Uneven Zoom', group: 'Frame Store',
    fx: [
      { shaderId: 'fx-store-zoom', inputs: { zoom: 2.6, stretch: 0, magnify: 1, mirror: 0, panX: 0, panY: 0, scrollX: 0, scrollY: 0, lines: 256, wide: 1.5, wet: 1 } },
      { shaderId: 'fx-posterize', inputs: { levels: 16, gamma: 1 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.2 }
  },
  {
    name: 'Store · Mirror Scroll', group: 'Frame Store',
    fx: [
      { shaderId: 'fx-store-zoom', inputs: { zoom: 1.4, stretch: 0, magnify: 1, mirror: 1, panX: 0.3, panY: 0, scrollX: 0, scrollY: 0.04, lines: 256, wide: 1.5, wet: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.08, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, gamma: 1, autoLevel: 0.2 }
  },

  // ── Early Digital : the looks of the first digital video instruments (a 4-bit
  //    store, a color table, a key that writes), rebuilt from Colorize and the
  //    frame-store effects and named for what they look like. The table is the
  //    palette here : the Vibe leaves the picture's colors alone (mixSrc 1), or
  //    it would map them again through its own stops. ──
  {
    name: 'Iridescent Bands', group: 'Early Digital',
    fx: [
      { shaderId: 'fx-colorize', inputs: colorizeInputs('Oil on water', { mapping: 5 }) },
      { shaderId: 'fx-store-zoom', inputs: { zoom: 1, stretch: 0, magnify: 1, mirror: 0, panX: 0, panY: 0, scrollX: 0, scrollY: 0, lines: 256, wide: 1.5, wet: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0.1 }
  },
  {
    name: 'Four-Bit Video', group: 'Early Digital',
    fx: [
      { shaderId: 'fx-store-zoom', inputs: { zoom: 1, stretch: 0, magnify: 1, mirror: 0, panX: 0, panY: 0, scrollX: 0, scrollY: 0, lines: 256, wide: 1.5, wet: 1 } },
      { shaderId: 'fx-colorize', inputs: colorizeInputs('Newsprint', { mapping: 4 }) }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1.05, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Level Lines', group: 'Early Digital',
    fx: [
      { shaderId: 'fx-colorize', inputs: colorizeInputs('Ember', { mapping: 6, levels: 10 }) },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.06, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 0.95, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Ghost in Negative', group: 'Early Digital',
    fx: [
      { shaderId: 'node-fieldstore', inputs: { mode: 2, show: 0, key: 0, threshold: 0.4, invert: 0, clock: 1, every: 6, size: 2, bits: 4, slideX: 0, slideY: 0, hue: 0.08, drift: 0.05, keep: 0, mix: 1 } },
      { shaderId: 'fx-colorize', inputs: colorizeInputs('Cyanotype', { depth: -0.7 }) }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.95, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Doppelganger', group: 'Early Digital',
    fx: [
      { shaderId: 'node-fieldstore', inputs: { mode: 3, show: 0, key: 0, threshold: 0.5, invert: 0, clock: 1, every: 12, size: 2, bits: 4, slideX: 0.25, slideY: 0, hue: 0.08, drift: 0.05, keep: 0, mix: 1 } },
      { shaderId: 'fx-colorize', inputs: colorizeInputs('Copper', { mapping: 2, depth: 0.8, soft: 0.5 }) }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 0.95, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Patterned Glass', group: 'Early Digital',
    fx: [
      { shaderId: 'fx-store-zoom', inputs: { zoom: 4, stretch: 0, magnify: 0, mirror: 0, panX: 0, panY: 0, scrollX: 0, scrollY: 0, lines: 256, wide: 1.5, wet: 0.5 } },
      { shaderId: 'fx-colorize', inputs: colorizeInputs('Sea glass', { mapping: 3, depth: 0.85, soft: 0.4 }) }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0.1 }
  },
  {
    name: 'Overlap Mirror', group: 'Early Digital',
    fx: [
      { shaderId: 'fx-store-zoom', inputs: { zoom: 1, stretch: 0, magnify: 1, mirror: 1, panX: 0.25, panY: 0, scrollX: 0, scrollY: 0, lines: 360, wide: 1.2, wet: 0.5 } },
      { shaderId: 'fx-colorize', inputs: colorizeInputs('Dusk', { depth: 0.6, soft: 0.3 }) }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 0.95, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Cycling Stamps', group: 'Early Digital',
    fx: [
      { shaderId: 'node-fieldstore', inputs: { mode: 1, show: 0, key: 0, threshold: 0.45, invert: 0, clock: 1, every: 6, size: 2, bits: 4, slideX: 0, slideY: 0, hue: 0.08, drift: 0.05, keep: 0, mix: 1 } },
      { shaderId: 'fx-colorize', inputs: colorizeInputs('Night signal', { mapping: 7, turns: 2, cycle: 1 }) }
    ],
    vibe: { mixSrc: 1, contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Banded Negative', group: 'Early Digital',
    fx: [
      { shaderId: 'fx-colorize', inputs: colorizeInputs('Two inks', { mapping: 7, depth: -0.8, turns: 4 }) },
      { shaderId: 'fx-store-zoom', inputs: { zoom: 1, stretch: 0, magnify: 1, mirror: 0, panX: 0, panY: 0, scrollX: 0, scrollY: 0, lines: 256, wide: 1.5, wet: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0.1 }
  },

  // ── Dome : safe under a fisheye. No vignette (Context's depth darkens the
  //    rim, where a dome audience looks), nothing that frames the edges. ──
  {
    name: 'Dome · Clean', group: 'Dome',
    fx: [{ shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 1, lift: 0.01 } }],
    vibe: { contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.25 },
    context: { depth: 0 }
  },
  {
    name: 'Dome · Pool', group: 'Dome',
    fx: [{ shaderId: 'node-ripple', inputs: {rain: 0.05, dropSize: 0.35, audio: 0.9, motion: 0.25, people: 0, wander: 0, stoneAt: 0, follow: 0.8, press: 0, point: [0.5, 0.5], speed: 0.5, calm: 0.3, edges: 0, refract: 0.6, split: 0.15, shade: 0.4, lightAngle: 2.36, tint: [0.55, 0.68, 0.72, 1], deep: 0.1, mix: 1, byBand: 0, bandSpread: 0.35, bandColor: 0.5, lowColor: [0.95, 0.55, 0.25, 1], midColor: [0.45, 0.85, 0.6, 1], highColor: [0.65, 0.7, 1, 1]} }],
    vibe: { contrast: 1.03, saturation: 0.96, gamma: 1, autoLevel: 0.15 },
    context: { depth: 0 }
  },
  {
    name: 'Dome · Film', group: 'Dome',
    fx: [
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.14, size: 1.6, chroma: 0 } },
      { shaderId: 'fx-grade', inputs: { lift: 0.04, saturation: 0.9, contrast: 1 } }
    ],
    vibe: { contrast: 1, saturation: 0.9, gamma: 1, autoLevel: 0.15, splitTone: 0.25, shadowTint: [0.46, 0.48, 0.53, 1], highTint: [0.56, 0.53, 0.46, 1] },
    context: { depth: 0 }
  },
  {
    name: 'Dome · Drift', group: 'Dome',
    fx: [
      { shaderId: 'fx-light-trails', inputs: { decay: 0.96, drift: 0.002, angle: 1.5708 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 0.95, lift: 0.02 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, gamma: 1.05, autoLevel: 0.12 },
    context: { depth: 0, trails: 0.15 }
  },
  {
    name: 'Dome · Glow', group: 'Dome',
    fx: [{ shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 1, brightness: -0.02 } }],
    vibe: { contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.15 },
    context: { depth: 0, bloom: 0.25, lightGlow: 0.12 }
  },
  {
    name: 'Dome · Memory', group: 'Dome',
    fx: [
      { shaderId: 'node-sediment', inputs: { deposit: 0.45, decay: 0.75, resurface: 0.4, age: 0.3, interval: 8, stir: 0.3, mix: 0.8 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 0.9 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.9, gamma: 1.05, autoLevel: 0.15 },
    context: { depth: 0 }
  },
  {
    // echoes falling in toward the zenith (a ring, a halo : anything round in the middle)
    name: 'Dome · Halo', group: 'Dome',
    fx: [
      { shaderId: 'fx-feedback-zoom', inputs: { zoom: 0.985, twist: 0, amount: 0.5, center: [0.5, 0.5], drift: 0, edge: 1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 1, lift: 0 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.15 },
    context: { depth: 0, bloom: 0.22, lightGlow: 0.08 }
  },
  {
    name: 'Dome · Sky', group: 'Dome',
    fx: [
      { shaderId: 'fx-hue-rotate', inputs: { shift: 0, byLuma: 0, rate: 0.01 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 0.95, lift: 0.02 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, gamma: 1, autoLevel: 0.15 },
    context: { depth: 0, haze: 0.1 }
  },
  // ── Space : the picture laid on a plane in space (Perspective), and the
  // chains that flatter points of light (Lattice, Lowercase). No mixSrc : a
  // Generate scene keeps its palette mapping.
  // Sound : chains that flatter a waveform (the Import Audio source, Parametric).
  {
    name: 'Sound · Phosphor', group: 'Sound',
    fx: [
      { shaderId: 'fx-light-trails', inputs: { decay: 0.93, drift: 0, angle: 1.5708, knee: 0.1 } },
      { shaderId: 'fx-crt-screen', inputs: { curve: 0.12, aberration: 0.006, scanline: 0.35, vignette: 0.45, corner: 0.05, lines: 540, moire: 0.6 } }
    ],
    vibe: { contrast: 1.1, saturation: 1.05, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Sound · Tape Floor', group: 'Sound',
    fx: [
      { shaderId: 'fx-perspective', inputs: { tilt: 0.62, turn: 0, roll: 0, lens: 0.6, zoom: 1.15, posX: 0, posY: 0, axis: 0, bend: 0, wave: 0, waves: 1.5, waveRate: 0, repeat: 1, travel: 0, drift: 0, fog: 0.45, shade: 0, soften: 0.6 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.08, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.2 }
  },
  {
    name: 'Sound · Relief', group: 'Sound',
    fx: [
      { shaderId: 'fx-rutt', inputs: { lines: 90, amp: 0.12, width: 0.22, color: 0.7, relief: 1 } }
    ],
    vibe: { contrast: 1.1, saturation: 1, gamma: 1, autoLevel: 0.15 }
  },
  {
    // the water reads the music : lows wide in the middle, highs small outside, each ring its band's color
    name: 'Sound · Band Water', group: 'Sound',
    fx: [{ shaderId: 'node-ripple', inputs: {rain: 0, dropSize: 0.35, audio: 0.9, motion: 0.15, people: 0, wander: 0, stoneAt: 0, follow: 0.8, press: 0, point: [0.5, 0.5], speed: 0.5, calm: 0.3, edges: 0, refract: 0.6, split: 0.15, shade: 0.4, lightAngle: 2.36, tint: [0.55, 0.68, 0.72, 1], deep: 0.1, mix: 1, byBand: 1, bandSpread: 0.35, bandColor: 0.55, lowColor: [0.95, 0.55, 0.25, 1], midColor: [0.45, 0.85, 0.6, 1], highColor: [0.65, 0.7, 1, 1]} }],
    vibe: { contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0.15 },
    context: { depth: 0 }
  },
  {
    // the Parametric ring's echoes travel outward, ring after ring (the center held still)
    name: 'Sound · Ring Echo', group: 'Sound',
    fx: [
      { shaderId: 'fx-feedback-zoom', inputs: { zoom: 1.025, twist: 0, amount: 0.55, center: [0.5, 0.5], drift: 0, edge: 1 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.08, saturation: 1, lift: 0 } }
    ],
    vibe: { contrast: 1.08, saturation: 1, gamma: 1, autoLevel: 0.15 },
    context: { depth: 0, bloom: 0.2 }
  },
  {
    // Hyperspace / Folding Chain : the lines leave an afterimage and a soft streak
    name: 'Line Afterimage', group: 'Space',
    fx: [
      { shaderId: 'fx-phosphene', inputs: { sensitivity: 0.5, persistence: 0.55, strength: 0.45, complement: 0, threshold: 0.5 } },
      { shaderId: 'fx-streak', inputs: { reach: 0.015, angle: 0, smoothing: 0.5 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1.05, gamma: 1, autoLevel: 0, splitTone: 0 },
    context: { depth: 0, bloom: 0.15 }
  },
  {
    name: 'Prism Lines', group: 'Space',
    fx: [
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.006, angle: 0 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.2, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 },
    context: { depth: 0, bloom: 0.2 }
  },
  {
    name: 'Painted Frames', group: 'Painted film',
    fx: [
      { shaderId: 'fx-painted-frames', inputs: { rate: 12, change: 1, cover: 0.35, blots: 0.5, size: 0.5, density: 0.6, rims: 0.55, smear: 0.35, dyes: 0, dye: [0.78, 0.16, 0.1, 1], leader: 0, dust: 0.35, mirror: 0, closedEye: 0, pressed: 0, stepPrint: 0, rests: 0, audio: 0, seed: 0, amount: 1, brushX: 0.5, brushY: 0.5 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.08, size: 1.4, chroma: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Painted · Veil', group: 'Painted film',
    fx: [{ shaderId: 'fx-painted-frames', inputs: { rate: 8, change: 0.4, cover: 0.12, blots: 0.35, size: 0.7, density: 0.35, rims: 0.4, smear: 0.5, dyes: 0, dye: [0.78, 0.16, 0.1, 1], leader: 0, dust: 0.2, mirror: 0, closedEye: 0, pressed: 0, stepPrint: 0, rests: 0, audio: 0, seed: 0, amount: 0.85, brushX: 0.5, brushY: 0.5 } }],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Painted · Black Leader', group: 'Painted film',
    fx: [
      { shaderId: 'fx-painted-frames', inputs: { rate: 12, change: 1, cover: 0.92, blots: 0.7, size: 0.45, density: 0.7, rims: 0.65, smear: 0.3, dyes: 2, dye: [0.78, 0.16, 0.1, 1], leader: 1, dust: 0.5, mirror: 0, closedEye: 0, pressed: 0, stepPrint: 0, rests: 0, audio: 0, seed: 0, amount: 1, brushX: 0.5, brushY: 0.5 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.1, size: 1.6, chroma: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Painted · Step Printed', group: 'Painted film',
    fx: [{ shaderId: 'fx-painted-frames', inputs: { rate: 6, change: 0.5, cover: 0.5, blots: 0.6, size: 0.6, density: 0.55, rims: 0.6, smear: 0.4, dyes: 3, dye: [0.78, 0.16, 0.1, 1], leader: 0, dust: 0.25, mirror: 0, closedEye: 0, pressed: 0, stepPrint: 1, rests: 0, audio: 0, seed: 0, amount: 1, brushX: 0.5, brushY: 0.5 } }],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Painted · Eyes Closed', group: 'Painted film',
    fx: [{ shaderId: 'fx-painted-frames', inputs: { rate: 8, change: 0.6, cover: 0.35, blots: 0.45, size: 0.6, density: 0.5, rims: 0.45, smear: 0.4, dyes: 2, dye: [0.78, 0.16, 0.1, 1], leader: 0, dust: 0.15, mirror: 0.3, closedEye: 0.55, pressed: 0, stepPrint: 0, rests: 0, audio: 0, seed: 0, amount: 1, brushX: 0.5, brushY: 0.5 } }],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 },
    context: { depth: 0, bloom: 0.25 }
  },
  {
    name: 'Droste Spiral', group: 'Space',
    fx: [
      { shaderId: 'fx-droste', inputs: { scale: 5, strands: 1, arms: 1, zoom: 0.1, spin: 0, twist: 0, depth: 0, shape: 0, edge: 0, cx: 0.5, cy: 0.5, amount: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.07, size: 1.4, chroma: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Frames in Frames', group: 'Space',
    fx: [{ shaderId: 'fx-droste', inputs: { scale: 3, strands: 0, arms: 1, zoom: 0.08, spin: 0, twist: 0, depth: 0, shape: 0, edge: 0.6, cx: 0.5, cy: 0.5, amount: 1 } }],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Space · Floor', group: 'Space',
    fx: [
      { shaderId: 'fx-perspective', inputs: { tilt: 0.55, turn: 0, roll: 0, lens: 0.6, zoom: 1.2, posX: 0, posY: 0, axis: 0, bend: 0, wave: 0, waves: 1.5, waveRate: 0, repeat: 1, travel: 0, drift: 0, fog: 0.35, shade: 0, soften: 0.6 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.05, saturation: 1, lift: 0.01 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.2 }
  },
  {
    name: 'Space · Corridor', group: 'Space',
    fx: [
      { shaderId: 'fx-perspective', inputs: { tilt: 0, turn: 0.6, roll: 0, lens: 0.7, zoom: 1, posX: -0.2, posY: 0, axis: 0, bend: 0, wave: 0, waves: 1.5, waveRate: 0, repeat: 1, travel: 0, drift: 0, fog: 0.4, shade: 0.2, soften: 0.6 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, gamma: 1, autoLevel: 0.2 }
  },
  {
    name: 'Space · Ribbon', group: 'Space',
    fx: [
      { shaderId: 'fx-perspective', inputs: { tilt: 0.1, turn: 0.45, roll: 0, lens: 0.65, zoom: 0.9, posX: 0, posY: 0, axis: 0, bend: 0.15, wave: 0.45, waves: 1.2, waveRate: 0.08, repeat: 0, travel: 0, drift: 0, fog: 0.3, shade: 0.4, soften: 0.6 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Space · Horizon', group: 'Space',
    fx: [
      { shaderId: 'fx-perspective', inputs: { tilt: 0.85, turn: 0, roll: 0, lens: 0.8, zoom: 1, posX: 0, posY: -0.2, axis: 0, bend: 0, wave: 0, waves: 1.5, waveRate: 0, repeat: 1, travel: 0.06, drift: 0, fog: 0.7, shade: 0, soften: 0.8 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.1, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, gamma: 1.05, autoLevel: 0.2 }
  },
  {
    name: 'Space · Curved Screen', group: 'Space',
    fx: [
      { shaderId: 'fx-perspective', inputs: { tilt: 0, turn: 0, roll: 0, lens: 0.6, zoom: 0.85, posX: 0, posY: 0, axis: 0, bend: 0.6, wave: 0, waves: 1.5, waveRate: 0, repeat: 0, travel: 0, drift: 0, fog: 0, shade: 0.35, soften: 0.5 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Space · Data Wall', group: 'Space',
    fx: [
      { shaderId: 'fx-threshold', inputs: { level: 0.45, soft: 0.06, invert: 0, alphaOut: 0 } },
      { shaderId: 'fx-perspective', inputs: { tilt: 0.05, turn: 0.55, roll: 0, lens: 0.7, zoom: 0.95, posX: 0, posY: 0, axis: 0, bend: 0, wave: 0.3, waves: 1.1, waveRate: 0.04, repeat: 0, travel: 0, drift: 0, fog: 0.25, shade: 0.3, soften: 0.7 } }
    ],
    vibe: { contrast: 1.1, saturation: 0.9, gamma: 1, autoLevel: 0.2 }
  },
  {
    name: 'Space · Halftone Floor', group: 'Space',
    fx: [
      { shaderId: 'fx-pixelmask', inputs: { pattern: 2, scale: 4, amount: 1, invert: 0 } },
      { shaderId: 'fx-perspective', inputs: { tilt: 0.6, turn: 0, roll: 0, lens: 0.65, zoom: 1.1, posX: 0, posY: 0, axis: 0, bend: 0, wave: 0, waves: 1.5, waveRate: 0, repeat: 1, travel: 0, drift: 0, fog: 0.45, shade: 0, soften: 0.7 } }
    ],
    vibe: { contrast: 1.1, saturation: 1, gamma: 1, autoLevel: 0.3 }
  },
  {
    name: 'Space · Scan Relief', group: 'Space',
    fx: [
      { shaderId: 'fx-rutt', inputs: { lines: 90, amp: 0.1, width: 0.2, color: 0.6, relief: 1 } },
      { shaderId: 'fx-perspective', inputs: { tilt: 0.5, turn: 0, roll: 0, lens: 0.6, zoom: 1.1, posX: 0, posY: 0, axis: 0, bend: 0, wave: 0, waves: 1.5, waveRate: 0, repeat: 1, travel: 0, drift: 0, fog: 0.4, shade: 0, soften: 0.7 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0.25 }
  },
  {
    name: 'Space · Starlight', group: 'Space',
    fx: [
      { shaderId: 'fx-light-trails', inputs: { decay: 0.9, drift: 0, angle: 1.5708, knee: 0.5 } },
      { shaderId: 'fx-grade', inputs: { contrast: 1.1, saturation: 0.95, lift: 0 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, gamma: 1, autoLevel: 0.15 }
  },
  // ── People : the Silhouette effect finds the people in the whole picture (a
  // film, a camera, a stream) and treats them apart from where they stand.
  // The picture stays (over / hole) : these leave Vibe's palette map alone. ──
  {
    name: 'Shadow Play', group: 'People',
    fx: [
      { shaderId: 'node-silhouette', inputs: { mode: 2, people: 2, detail: 1, smooth: 0.25, sync: 0, threshold: 0.5, softness: 0.05, color: [0.04, 0.035, 0.04, 1], trail: 0.2, trailColor: [1, 1, 1, 1], over: 1, mix: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.1, size: 1.6, chroma: 0, parasites: 0 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.12, saturation: 0.85, lift: 0.02, gamma: 1 } }
    ],
    vibe: { contrast: 1.05, saturation: 0.95, gamma: 1, autoLevel: 0.15 }
  },
  {
    name: 'Ghost Dancer', group: 'People',
    fx: [
      { shaderId: 'node-silhouette', inputs: { mode: 0, people: 2, detail: 1, smooth: 0.3, sync: 0, threshold: 0.5, softness: 0.1, color: [0.95, 0.92, 0.85, 1], trail: 0.8, trailColor: [1, 1, 1, 1], over: 1, mix: 1 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.08, saturation: 0.9, lift: 0.01, gamma: 1 } }
    ],
    vibe: { contrast: 1.04, saturation: 0.95, gamma: 1, autoLevel: 0.15 },
    context: { bloom: 0.15 }
  },
  {
    name: 'Absence', group: 'People',
    fx: [
      { shaderId: 'node-silhouette', inputs: { mode: 3, people: 2, detail: 1, smooth: 0.3, sync: 0, threshold: 0.45, softness: 0.12, color: [0.95, 0.92, 0.85, 1], trail: 0.45, trailColor: [1, 1, 1, 1], over: 0, mix: 1 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.05, saturation: 0.8, lift: 0.03, gamma: 1 } }
    ],
    vibe: { contrast: 1.02, saturation: 0.9, gamma: 1, autoLevel: 0.1 }
  },
  {
    name: 'Glass Bodies', group: 'People',
    fx: [
      { shaderId: 'node-silhouette', inputs: { mode: 2, people: 2, detail: 1, smooth: 0.35, sync: 0, threshold: 0.5, softness: 0.18, color: [0.45, 0.7, 0.95, 0.55], trail: 0.35, trailColor: [1, 1, 1, 1], over: 1, mix: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.06, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0.1 },
    context: { bloom: 0.2 }
  },
  // ── Field effects : Morphogen grows the program, Current carries it (they keep its
  // colors : mixSrc 1; the Steered / Stirred chains read the top layer, a Noise there
  // makes the best field). ──
  {
    name: 'Grown Picture', group: 'Field effects',
    fx: [
      { shaderId: 'node-reaction', inputs: { look: 0, amount: 0.8, mix: 1, steer: 0, bias: 0.6, feed: 0.0456, kill: 0.0635, plant: 0.5, plantFrom: 0, seed: 0.15, follow: 0.6, scale: 0.45, rate: 2, sharp: 0.5, ink: [0.12, 0.11, 0.1, 1], relief: 0.5, lightAngle: 2.36 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.04, size: 1.3, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Coral Print', group: 'Field effects',
    fx: [
      { shaderId: 'node-reaction', inputs: { look: 1, amount: 0.9, mix: 1, steer: 0, bias: 0.4, feed: 0.0545, kill: 0.062, plant: 0.5, plantFrom: 0, seed: 0.15, follow: 0.6, scale: 0.4, rate: 2, sharp: 0.5, ink: [0.86, 0.8, 0.7, 1], relief: 0.6, lightAngle: 2.36 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.08, saturation: 0.92, lift: 0.01, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.1 }
  },
  {
    name: 'Carved Program', group: 'Field effects',
    fx: [
      { shaderId: 'node-reaction', inputs: { look: 2, amount: 0.7, mix: 1, steer: 0, bias: 0.8, feed: 0.0456, kill: 0.0635, plant: 0.6, plantFrom: 0, seed: 0.15, follow: 0.6, scale: 0.4, rate: 2, sharp: 0.5, ink: [0.12, 0.11, 0.1, 1], relief: 0.5, lightAngle: 2 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.1, saturation: 1, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Ink Water', group: 'Field effects',
    fx: [
      { shaderId: 'node-fluid', inputs: { motion: 0.6, rise: 0, churn: 0.45, swirl: 0.7, viscosity: 0.2, memory: 0.9, keep: 0.1, mix: 1, detail: 0.5, rate: 1 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.06, saturation: 0.96, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Smoke Program', group: 'Field effects',
    fx: [
      { shaderId: 'node-fluid', inputs: { motion: 0.6, rise: 0.6, churn: 0.2, swirl: 0.6, viscosity: 0.2, memory: 0.7, keep: 0.3, mix: 1, detail: 0.5, rate: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 0.95, gamma: 1, autoLevel: 0, splitTone: 0.08 }
  },
  {
    name: 'Wet Growth', group: 'Field effects',
    fx: [
      { shaderId: 'node-fluid', inputs: { motion: 0.6, rise: 0, churn: 0.3, swirl: 0.5, viscosity: 0.2, memory: 0.7, keep: 0.5, mix: 0.8, detail: 0.5, rate: 1 } },
      { shaderId: 'node-reaction', inputs: { look: 0, amount: 0.7, mix: 1, steer: 0, bias: 0.6, feed: 0.0456, kill: 0.0635, plant: 0.6, plantFrom: 0, seed: 0.15, follow: 0.8, scale: 0.5, rate: 2, sharp: 0.5, ink: [0.12, 0.11, 0.1, 1], relief: 0.5, lightAngle: 2.36 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Steered Growth', group: 'Field effects',
    fx: [
      { shaderId: 'node-reaction', reads: 'top', inputs: { look: 0, amount: 0.85, mix: 1, steer: 0, bias: 0.9, feed: 0.0456, kill: 0.0635, plant: 0.7, plantFrom: 2, seed: 0.15, follow: 0.7, scale: 0.45, rate: 2, sharp: 0.5, ink: [0.12, 0.11, 0.1, 1], relief: 0.5, lightAngle: 2.36 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.04, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Stirred by the Top', group: 'Field effects',
    fx: [
      { shaderId: 'node-fluid', reads: 'top', inputs: { motion: 1, rise: 0.3, churn: 0.2, swirl: 0.5, viscosity: 0.2, memory: 0.75, keep: 0.3, mix: 1, detail: 0.5, rate: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    name: 'Outline', group: 'People',
    fx: [
      { shaderId: 'node-silhouette', inputs: { mode: 1, people: 2, detail: 1, smooth: 0.2, sync: 0, threshold: 0.5, softness: 0.03, color: [0.95, 0.92, 0.85, 1], trail: 0.3, trailColor: [0.9, 0.45, 0.2, 1], over: 0, mix: 1 } },
      { shaderId: 'fx-edge', inputs: { gain: 2, blend: 1, ink: 0 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.2, saturation: 1, lift: 0, gamma: 1 } }
    ],
    vibe: { contrast: 1.05, saturation: 1, gamma: 1, autoLevel: 0 }
  },
  // ── Vacuum : chains for Fluctuations, the quantum vacuum (they keep its colors :
  // mixSrc 1; no bloom : the sparks stay sharp points, the dark stays matte). ──
  {
    // the pairs leave their tracks behind, like a cloud chamber's
    name: 'Cloud Chamber', group: 'Vacuum',
    fx: [
      { shaderId: 'fx-wide-time', inputs: { width: 14, amount: 0.7, mode: 1, soften: 0.15, drift: 0, hue: 0, motionBlur: 1, frameBlend: 1, preserve: 0.6 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.1, saturation: 0.9, lift: 0, gamma: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.04, size: 1.2, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.03, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    // each bright pair burns its complement into the eye a moment after it dies
    name: 'Afterglow', group: 'Vacuum',
    fx: [
      { shaderId: 'fx-phosphene', inputs: { sensitivity: 0.6, persistence: 0.7, strength: 0.45, complement: 1, threshold: 0.5 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.05, saturation: 1.05, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    // the colors split a little apart, like light through glass, on a cool dark
    name: 'Dispersion', group: 'Vacuum',
    fx: [
      { shaderId: 'fx-chroma-shift', inputs: { amount: 0.0035, angle: 0.8 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.12, saturation: 1.1, lift: 0, gamma: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.035, size: 1.3, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0.25, shadowTint: [0.16, 0.22, 0.42, 1], highTint: [0.62, 0.56, 0.48, 1] }
  },
  // ── Tilings : chains for Quasicrystal Tiling (they keep its colors : mixSrc 1). ──
  {
    // the floor laid on a plane going away, fog at its far edge
    name: 'Tiled Floor', group: 'Tilings',
    fx: [
      { shaderId: 'fx-perspective', inputs: { tilt: 0.62, turn: 0, roll: 0, lens: 0.6, zoom: 1.15, posX: 0, posY: 0, axis: 0, bend: 0, wave: 0, waves: 1.5, waveRate: 0, repeat: 1, travel: 0, drift: 0, fog: 0.45, shade: 0.2, soften: 0.6 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.05, saturation: 1, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    // every tile a glazed ceramic, the light raking across the floor
    name: 'Glazed Tiles', group: 'Tilings',
    fx: [
      { shaderId: 'node-inflate', inputs: { from: 1, threshold: 0.2, puff: 0.35, round: 0.7, volume: 0.35, material: 0, keep: 1, tint: [0.9, 0.9, 0.88, 1], gloss: 0.75, film: 0, filmThick: 0.3, shadow: 0.45, lightAngle: 2.36, lightHeight: 0.55, orbit: 0.2, flow: 0, flowSpeed: 0.3, bands: 3, split: 0.35, ripple: 0.3, rainbow: 0.4, flakes: 180, glint: 0.6, cavity: 0.3, mix: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    // a two-ink print of the floor, a little off register
    name: 'Printed Tiles', group: 'Tilings',
    fx: [
      { shaderId: 'fx-riso', inputs: { inks: 2, screen: 0, cell: 2.5, contrast: 1.1, misreg: 0.3, drift: 0.1, starve: 0.25, tooth: 0.35, amount: 0.6 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    // the flips burn their complement into the eye a moment after
    name: 'Flip Afterglow', group: 'Tilings',
    fx: [
      { shaderId: 'fx-phosphene', inputs: { sensitivity: 0.55, persistence: 0.6, strength: 0.4, complement: 1, threshold: 0.5 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.05, saturation: 1.05, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  // ── Ridges : chains for Echo Lines (they keep its flat colors : mixSrc 1). ──
  {
    // the lines glow a little on a black screen, the far ones softer
    name: 'Ridge Glow', group: 'Ridges',
    fx: [
      { shaderId: 'fx-light-trails', inputs: { decay: 0.8, drift: 0.002, angle: 1.5708 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.08, saturation: 1, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    // the stack on a tube : scanlines, a curved glass
    name: 'Ridge Monitor', group: 'Ridges',
    fx: [
      { shaderId: 'fx-crt-screen', inputs: { curve: 0.12, aberration: 0.004, scanline: 0.3, vignette: 0.4, corner: 0.05, lines: 540, moire: 0.4 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    // the bands as a screen print
    name: 'Printed Ridges', group: 'Ridges',
    fx: [
      { shaderId: 'fx-riso', inputs: { inks: 2, screen: 0, cell: 2, contrast: 1.15, misreg: 0.25, drift: 0.05, starve: 0.3, tooth: 0.4, amount: 0.55 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.05, size: 1.5, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  // ── Nested : chains for the Reaction's multi-scale turing mode. ──
  {
    // the pattern as a shell under oil-slick light
    name: 'Iridescent Shell', group: 'Nested',
    fx: [
      { shaderId: 'fx-thinfilm', inputs: { thickness: 0.32, follow: 0.6, swirl: 0.4, scale: 2.5, rate: 0.12, lean: 0.3, ior: 1.45, keep: 0.75, amount: 0.7 } },
      { shaderId: 'fx-grade', inputs: { brightness: 0, contrast: 1.04, saturation: 1, lift: 0, gamma: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    // the lace inflated into soft metal
    name: 'Cast Lace', group: 'Nested',
    fx: [
      { shaderId: 'node-inflate', inputs: { from: 1, threshold: 0.4, puff: 0.5, round: 0.9, volume: 0.5, material: 6, keep: 1, tint: [0.8, 0.82, 0.86, 1], gloss: 0.6, film: 0, filmThick: 0.3, shadow: 0.5, lightAngle: 2.36, lightHeight: 0.55, orbit: 0.3, flow: 0, flowSpeed: 0.3, bands: 3, split: 0.35, ripple: 0.3, rainbow: 0.4, flakes: 180, glint: 0.6, cavity: 0.35, mix: 1 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  },
  {
    // the field read as a map : posterized steps, a fine grain
    name: 'Survey Map', group: 'Nested',
    fx: [
      { shaderId: 'fx-posterize', inputs: { levels: 7, gamma: 1 } },
      { shaderId: 'fx-grain', inputs: { character: 1, amount: 0.04, size: 1.2, chroma: 0, parasites: 0 } }
    ],
    vibe: { mixSrc: 1, contrast: 1.02, saturation: 1, gamma: 1, autoLevel: 0, splitTone: 0 }
  }
]
