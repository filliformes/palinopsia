// ISF shader registry. Sources are imported as raw strings (Vite `?raw`) so
// the ISF runtime can parse each one's JSON header + GLSL at load time. This
// curated seed set IS the instrument's voice (brief §1, §5): glitch /
// generative / digital-arts : never kaleidoscope, plasma, or audio-bloom.
//
// `curated` is each shader's AESTHETIC sub-range per input : what Randomize
// draws from (brief §7). Declared MIN/MAX is the legal range; curated is the
// tasteful one. This table is where the instrument's taste lives: it keeps
// randomization in the glitch register and out of kaleidoscope soup.

import { NEEDS } from './threeD'
import driftField from './DriftField.fs?raw'
import organic from './Organic.fs?raw'
import { TEXT_FONTS } from '../../textFonts'
import slabs from './Slabs.fs?raw'
import contour from './Contour.fs?raw'
import cloudStudy from './CloudStudy.fs?raw'
import thickPaint from './ThickPaint.fs?raw'
import fingernail from './Fingernail.fs?raw'
import lightDots from './LightDots.fs?raw'
import oilCloud from './OilCloud.fs?raw'
import fluctuations from './Fluctuations.fs?raw'
import gridDrift from './GridDrift.fs?raw'
import tenPrint from './TenPrint.fs?raw'
import particleDrift from './ParticleDrift.fs?raw'
import interference from './Interference.fs?raw'
import columnScan from './ColumnScan.fs?raw'
import ash from './Ash.fs?raw'
import murmuration from './Murmuration.fs?raw'
import filaments from './Filaments.fs?raw'
import erosion from './Erosion.fs?raw'
import membrane from './Membrane.fs?raw'
import swell from './Swell.fs?raw'
import congeal from './Congeal.fs?raw'
import slitScan from './SlitScan.fs?raw'
import ramps from './Ramps.fs?raw'
import noise from './Noise.fs?raw'
import rgbOsc from './RgbOsc.fs?raw'
import recurse from './Recurse.fs?raw'
import shapes from './Shapes.fs?raw'
import opArt from './OpArt.fs?raw'
import directMarks from './DirectMarks.fs?raw'
import lowercase from './Lowercase.fs?raw'
import dyeField from './DyeField.fs?raw'
import colony from './Colony.fs?raw'
import ground from './Ground.fs?raw'
import scan from './Scan.fs?raw'
import organicLib from './lib/organic.glsl?raw'
import organicRelief from './lib/organicRelief.glsl?raw'
import analogParasites from './lib/analogParasites.glsl?raw'
import domeLib from './lib/dome.glsl?raw'
import finalGrain from './lib/finalGrain.glsl?raw'
import blobLib from './lib/blob.glsl?raw'
import oklabLib from './lib/oklab.glsl?raw'
import metamorph from './Metamorph.fs?raw'
import syncOsc from './SyncOsc.fs?raw'
import differential from './Differential.fs?raw'
import solidColor from './SolidColor.fs?raw'
import posterize from './fx/Posterize.fs?raw'
import dither from './fx/Dither.fs?raw'
import halftone from './fx/Halftone.fs?raw'
import riso from './fx/Riso.fs?raw'
import chromaShift from './fx/ChromaShift.fs?raw'
import pixelate from './fx/Pixelate.fs?raw'
import displace from './fx/Displace.fs?raw'
import scanlines from './fx/Scanlines.fs?raw'
import edge from './fx/Edge.fs?raw'
import grade from './fx/Grade.fs?raw'
import sliceShuffle from './fx/SliceShuffle.fs?raw'
import smear from './fx/Smear.fs?raw'
import palette from './fx/Palette.fs?raw'
import threshold from './fx/Threshold.fs?raw'
import solarize from './fx/Solarize.fs?raw'
import thinFilm from './fx/ThinFilm.fs?raw'
import glass from './fx/Glass.fs?raw'
import rainPane from './fx/RainPane.fs?raw'
import moshBlocks from './fx/MoshBlocks.fs?raw'
import grain from './fx/Grain.fs?raw'
import streak from './fx/Streak.fs?raw'
import sharpen from './fx/Sharpen.fs?raw'
import fold from './fx/Fold.fs?raw'
import transform from './fx/Transform.fs?raw'
import ntsc from './fx/NTSC.fs?raw'
import stutter from './fx/Stutter.fs?raw'
import slitBuffer from './fx/SlitBuffer.fs?raw'
import differenceBloom from './fx/DifferenceBloom.fs?raw'
import triangleFlicker from './fx/TriangleFlicker.fs?raw'
import colorizer from './fx/Colorizer.fs?raw'
import colorize from './fx/Colorize.fs?raw'
import wavefold from './fx/Wavefold.fs?raw'
import rutt from './fx/Rutt.fs?raw'
import crtScreen from './fx/CrtScreen.fs?raw'
import pixelmask from './fx/Pixelmask.fs?raw'
import lightTrails from './fx/LightTrails.fs?raw'
import wideTime from './fx/WideTime.fs?raw'
import hueRotate from './fx/HueRotate.fs?raw'
import rgbShift from './fx/RgbShift.fs?raw'
import granular from './fx/Granular.fs?raw'
import tiles from './fx/Tiles.fs?raw'
import syncLoss from './fx/SyncLoss.fs?raw'
import rowEcho from './fx/RowEcho.fs?raw'
import byteCorrupt from './fx/ByteCorrupt.fs?raw'
import ringing from './fx/Ringing.fs?raw'
import tracking from './fx/Tracking.fs?raw'
import motif from './fx/Motif.fs?raw'
import decay from './fx/Decay.fs?raw'
import opticalRain from './fx/OpticalRain.fs?raw'
import phosphene from './fx/Phosphene.fs?raw'
import abstraction from './fx/Abstraction.fs?raw'
import compress from './fx/Compress.fs?raw'
import databend from './fx/Databend.fs?raw'
import pixelSort from './fx/PixelSort.fs?raw'
import feedbackZoom from './fx/FeedbackZoom.fs?raw'
import forceLines from './fx/ForceLines.fs?raw'
import aperture from './fx/Aperture.fs?raw'
import distort from './fx/Distort.fs?raw'
import perspective from './fx/Perspective.fs?raw'
import shatter from './fx/Shatter.fs?raw'
import crawl from './fx/Crawl.fs?raw'
import storeZoom from './fx/StoreZoom.fs?raw'
import timeGlitch from './fx/TimeGlitch.fs?raw'
import breakFx from './fx/Break.fs?raw'
import keyFx from './fx/Key.fs?raw'
import droste from './fx/Droste.fs?raw'
import paintedFrames from './fx/PaintedFrames.fs?raw'
import vibe from './fx/Vibe.fs?raw'
import context from './fx/Context.fs?raw'
import finalizer from './fx/Finalizer.fs?raw'

export interface IsfShader {
  id: string
  name: string
  category: 'Generator' | 'FX'
  source: string
  /** Randomize's aesthetic sub-range per float input (tighter than MIN/MAX). */
  curated?: Record<string, [number, number]>
  /** Native convolution node (`node-*`): run by a TS class, not the ISF runtime.
   *  `source` is a header-only stub so the auto-UI/presets/randomize still parse
   *  its INPUTS. Excluded from the Randomize FX pool (needs a sidechain). */
  native?: boolean
  user?: boolean // one of yours (the Source Editor), entered at run time
  /** A native GENERATOR that needs nothing from the user (no text, film pool or
   *  camera) : it stays in Randomize's source pool like an ISF generator. */
  dice?: boolean
  /** An ISF effect that takes the preview pointer (pointerInput.ts) : a click or
   *  a pinch sets the inputs `x` / `y` (frame 0..1, y up) and, with `fire`, pulses
   *  that event; `drag` keeps following while held. Natives take it their own way. */
  pointer?: { x: string; y: string; fire?: string; drag?: boolean; hint: string }
}

// ── Native convolution nodes (visual-convolution spec) ──────────────────
// Registered like shaders (header-only source ⇒ auto-UI + modulation + presets +
// randomize) but the engine runs a TS class and hands it a sidechain texture.
// Kept OUT of FX_SHADERS (the Randomize pool) : added to the picker + lookups.
export const NATIVE_NODES: IsfShader[] = [
  {
    id: 'node-transfert',
    name: 'Transfert',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Transfert : imprint another layer's MOVEMENT onto this one (optical-flow transfer). DISPLACE warps this layer by the sidechain's flow; TRAIL BLUR is a flow-steered line blur (motion blur painted by another layer's gesture). The flow is measured the same at every flow resolution and glides the same at any frame rate; the layer's transparency is kept. Pick the sidechain in the Inspector.",
      "CATEGORIES": ["FX", "Convolution"],
      "INPUTS": [
        { "NAME": "mode", "TYPE": "long", "VALUES": [0,1], "LABELS": ["displace","trail blur"], "DEFAULT": 0, "LABEL": "mode" },
        { "NAME": "amount", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.35, "LABEL": "amount" },
        { "NAME": "inertie", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "inertia" },
        { "NAME": "flowScale", "TYPE": "float", "MIN": 0.25, "MAX": 4.0, "DEFAULT": 1.0, "LABEL": "flow gain" },
        { "NAME": "flowBlur", "TYPE": "float", "MIN": 0.0, "MAX": 24.0, "DEFAULT": 8.0, "LABEL": "flow blur" },
        { "NAME": "magnitudeGamma", "TYPE": "float", "MIN": 0.25, "MAX": 4.0, "DEFAULT": 1.0, "LABEL": "motion curve" },
        { "NAME": "channelSpread", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "chroma pull" },
        { "NAME": "taps", "TYPE": "float", "MIN": 2.0, "MAX": 24.0, "DEFAULT": 12.0, "LABEL": "taps" },
        { "NAME": "falloff", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "falloff" },
        { "NAME": "invert", "TYPE": "bool", "DEFAULT": false, "LABEL": "invert", "COMPACT": true },
        { "NAME": "bidirectional", "TYPE": "bool", "DEFAULT": true, "LABEL": "both ways", "COMPACT": true },
        { "NAME": "flowRes", "TYPE": "long", "VALUES": [0,1,2], "LABELS": ["128","256","512"], "DEFAULT": 1, "LABEL": "flow res", "COMPACT": true }
      ]
    }*/`,
    curated: {
      amount: [0.15, 0.6],
      inertie: [0.3, 0.85],
      flowScale: [0.6, 2.0],
      flowBlur: [4, 14],
      magnitudeGamma: [0.6, 1.6],
      channelSpread: [0, 0.4],
      taps: [8, 18],
      falloff: [0.2, 0.8]
    }
  },
  {
    // Module 1 : Convolution (ConvolveSpatial). The sidechain frame is the
    // KERNEL (point-spread function): every host pixel stamps a scaled copy of
    // it : transfers glare shape / texture / energy. Native (engine/convNodes).
    id: 'node-convolve',
    name: 'Convolution',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Convolution : treat another layer as a convolution kernel (impulse response). Every bright pixel of this layer stamps a scaled copy of the sidechain's shape, transferring its glare / texture / energy signature (a convolution bloom, run forward). Pick the kernel layer in the Inspector; an empty kernel layer leaves this one untouched. Direct kernel path; a live sidechain = an animated impulse response. With the HIGHLIGHT GATE up, only hot pixels stamp, and in mix mode the result can only brighten the layer.",
      "CATEGORIES": ["FX", "Convolution"],
      "INPUTS": [
        { "NAME": "scale", "TYPE": "float", "MIN": 0.05, "MAX": 2.0, "DEFAULT": 0.8, "LABEL": "spread" },
        { "NAME": "taps", "TYPE": "float", "MIN": 3.0, "MAX": 12.0, "DEFAULT": 7.0, "LABEL": "kernel res" },
        { "NAME": "threshold", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.1, "LABEL": "kernel thresh" },
        { "NAME": "kernelGamma", "TYPE": "float", "MIN": 0.25, "MAX": 4.0, "DEFAULT": 1.0, "LABEL": "kernel gamma" },
        { "NAME": "boost", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "highlight gate" },
        { "NAME": "gain", "TYPE": "float", "MIN": 0.0, "MAX": 3.0, "DEFAULT": 1.0, "LABEL": "wet gain" },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "mix" },
        { "NAME": "additive", "TYPE": "bool", "DEFAULT": false, "LABEL": "additive", "COMPACT": true }
      ]
    }*/`,
    curated: {
      scale: [0.3, 1.2], taps: [5, 10], threshold: [0.05, 0.4], kernelGamma: [0.6, 2.0],
      boost: [0, 0.6], gain: [0.6, 1.8], mix: [0.4, 0.9]
    }
  },
  {
    // Mosaïque (MosaiqueNode) : spatial concatenative synthesis. The sidechain
    // frame is a live corpus of tiles; each host patch is replaced by the tile
    // whose color + structure match best (nearest-neighbor, orientation search,
    // gain/bias re-tint, seam melt, temporal stickiness). Native (engine/convNodes).
    id: 'node-mosaique',
    name: 'Mosaïque',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Mosaïque : rebuild this layer as a live mosaic of another. The frame is cut into square patches; each is replaced by the corpus tile (from the sidechain layer) whose color + structure match best. Tiles flip/rotate and re-tint to fit, seams melt, and matches hold across frames so it doesn't boil. Spatial concatenation, Assemble's sibling on the other axis. The layer's transparency is kept. Pick the corpus layer in the Inspector.",
      "CATEGORIES": ["FX", "Convolution"],
      "INPUTS": [
        { "NAME": "tile", "TYPE": "float", "MIN": 4.0, "MAX": 64.0, "DEFAULT": 24.0, "LABEL": "tile count" },
        { "NAME": "corpus", "TYPE": "long", "VALUES": [0,1,2,3], "LABELS": ["64","256","576","1024"], "DEFAULT": 1, "LABEL": "corpus" },
        { "NAME": "structure", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.40, "LABEL": "structure" },
        { "NAME": "orient", "TYPE": "long", "VALUES": [0,1,2], "LABELS": ["off","flip","rotate"], "DEFAULT": 1, "LABEL": "orient" },
        { "NAME": "correct", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.50, "LABEL": "recolor" },
        { "NAME": "melt", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.30, "LABEL": "melt" },
        { "NAME": "stick", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.60, "LABEL": "stick" },
        { "NAME": "jitter", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.10, "LABEL": "jitter" },
        { "NAME": "shape", "TYPE": "long", "VALUES": [0,1,2,3], "LABELS": ["grid","brick","voronoi","warp"], "DEFAULT": 2, "LABEL": "shape" },
        { "NAME": "irregular", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "irregular" },
        { "NAME": "drift", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "drift" },
        { "NAME": "gain", "TYPE": "float", "MIN": 0.0, "MAX": 3.0, "DEFAULT": 1.0, "LABEL": "gain" },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.85, "LABEL": "mix" }
      ]
    }*/`,
    curated: {
      tile: [10, 40], structure: [0.2, 0.7], correct: [0.3, 0.8],
      melt: [0.1, 0.6], stick: [0.4, 0.85], jitter: [0, 0.35],
      irregular: [0.2, 0.8], drift: [0, 0.5], gain: [0.8, 1.4], mix: [0.5, 1.0]
    }
  },
  {
    // Module 3 : Réponse (temporal frame-echo convolution). Convolves the host
    // layer's OWN recent time-history against a shaped envelope : rhythmic
    // pulsing trails / temporal smear. Native (engine/convNodes). No sidechain.
    id: 'node-reponse',
    name: 'Réponse',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Réponse : temporal convolution: the live frame and up to 15 past frames summed through a shaped envelope (attack onset × decay tail, reversible). Trails that pulse with a captured rhythm : a convolution-reverb for image. GAIN brightens or dims the echo. STRIDE keeps one past frame every N frames (of 60 Hz), stretching the same 16 taps over seconds, stepped. Uses the layer's own history (no sidechain).",
      "CATEGORIES": ["FX", "Feedback", "Convolution"],
      "INPUTS": [
        { "NAME": "length", "TYPE": "float", "MIN": 2.0, "MAX": 16.0, "DEFAULT": 10.0, "LABEL": "length" },
        { "NAME": "decay", "TYPE": "float", "MIN": 0.05, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "decay" },
        { "NAME": "attack", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.1, "LABEL": "attack" },
        { "NAME": "gain", "TYPE": "float", "MIN": 0.0, "MAX": 2.0, "DEFAULT": 1.0, "LABEL": "echo gain" },
        { "NAME": "reverse", "TYPE": "bool", "DEFAULT": false, "LABEL": "reverse", "COMPACT": true },
        { "NAME": "stride", "TYPE": "float", "MIN": 1.0, "MAX": 8.0, "DEFAULT": 1.0, "LABEL": "stride (frames)" },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "mix" }
      ]
    }*/`,
    curated: {
      length: [6, 16], decay: [0.2, 0.9], attack: [0, 0.4], gain: [0.7, 1.3], stride: [1, 3], mix: [0.4, 0.9]
    }
  },
  {
    // Feedback engine : a video-feedback loop (edge-of-chaos). Samples its own
    // last output through a drifting-pivot transform + self-displacement, mixes
    // the layer signal, held bounded by a built-in AGC + noise floor. Native
    // (engine/convNodes FeedbackNode). No sidechain : feeds on the layer.
    id: 'node-feedback',
    name: 'Feedback',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Feedback : a video-feedback engine. The layer's own last frame is re-sampled through a drifting off-center transform (zoom/rotate/drift) plus a self-displacement that boils the image organically, then mixed with the live layer : trails, tunnels-that-wander, reaction-diffusion textures. A built-in AGC (it holds the loop at the brightness of the live layer, so a near-black ground stays near-black) + noise floor keep it at the edge of chaos, neither dying out nor running away. ADD glows with headroom (bright live areas leave less room for the loop). COUPLE runs a SECOND buffer under a diverged transform and cross-mixes it in → emergent behavior no single loop shows. RGB DELAY shears the delay-echo channels in time; ROUTE feeds that echo back into the loop or forward onto the output only. PLACEMENT sits the spatial process on the recirculating buffer (feedback : a wandering tunnel) or on the incoming live image (painting : the source is smeared into a still accumulator). The KEYER gates on luma (key black/white) or chroma (key desat/chroma : saturation), so only the keyed region re-enters the loop; SAT DRIFT bleaches trails toward gray or intensifies them toward neon a little more each repeat. CLEAR restarts the loop from the live frame. Trails, spin and hue keep their speed at any frame rate and hold still on a frozen layer; a transparent layer's trails stay transparent around them. Off-center + small transforms keep it matte, not a radial mandala.",
      "CATEGORIES": ["FX", "Feedback"],
      "INPUTS": [
        { "NAME": "feedback", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.85, "LABEL": "feedback" },
        { "NAME": "couple", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "couple (2nd buffer)" },
        { "NAME": "couple2", "TYPE": "float", "MIN": 0.0, "MAX": 2.0, "DEFAULT": 1.3, "LABEL": "divergence" },
        { "NAME": "gain", "TYPE": "float", "MIN": 0.2, "MAX": 1.6, "DEFAULT": 1.0, "LABEL": "gain (exciter)" },
        { "NAME": "zoom", "TYPE": "float", "MIN": -0.1, "MAX": 0.1, "DEFAULT": 0.01, "LABEL": "zoom" },
        { "NAME": "rotate", "TYPE": "float", "MIN": -0.2, "MAX": 0.2, "DEFAULT": 0.0, "LABEL": "rotate" },
        { "NAME": "driftX", "TYPE": "float", "MIN": -0.05, "MAX": 0.05, "DEFAULT": 0.0, "LABEL": "drift x" },
        { "NAME": "driftY", "TYPE": "float", "MIN": -0.05, "MAX": 0.05, "DEFAULT": 0.0, "LABEL": "drift y" },
        { "NAME": "pivot", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "pivot drift" },
        { "NAME": "warp", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "self-warp" },
        { "NAME": "hue", "TYPE": "float", "MIN": -0.2, "MAX": 0.2, "DEFAULT": 0.0, "LABEL": "hue cycle" },
        { "NAME": "hueCurve", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "hue nonlinearity" },
        { "NAME": "sat", "TYPE": "float", "MIN": -0.15, "MAX": 0.15, "DEFAULT": 0.0, "LABEL": "sat drift" },
        { "NAME": "blur", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.2, "LABEL": "softness" },
        { "NAME": "delay", "TYPE": "float", "MIN": 0.0, "MAX": 15.0, "DEFAULT": 0.0, "LABEL": "delay frames" },
        { "NAME": "delayMix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "delay echo" },
        { "NAME": "rgbDelay", "TYPE": "float", "MIN": 0.0, "MAX": 8.0, "DEFAULT": 0.0, "LABEL": "rgb delay (shear)" },
        { "NAME": "route", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["feedback", "feedforward"], "DEFAULT": 0, "LABEL": "echo route" },
        { "NAME": "placement", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["feedback", "painting"], "DEFAULT": 0, "LABEL": "process placement" },
        { "NAME": "blend", "TYPE": "long", "VALUES": [0, 1, 2, 3, 4], "LABELS": ["mix", "add", "screen", "difference", "lighten"], "DEFAULT": 0, "LABEL": "source blend" },
        { "NAME": "keyMode", "TYPE": "long", "VALUES": [0, 1, 2, 3, 4], "LABELS": ["off", "key black", "key white", "key desat", "key chroma"], "DEFAULT": 0, "LABEL": "keyer" },
        { "NAME": "keyThresh", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "key threshold" },
        { "NAME": "keySoft", "TYPE": "float", "MIN": 0.001, "MAX": 0.5, "DEFAULT": 0.1, "LABEL": "key softness" },
        { "NAME": "border", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "key border" },
        { "NAME": "borderHue", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "border hue" },
        { "NAME": "agc", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "auto-gain (safety)" },
        { "NAME": "noise", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.15, "LABEL": "noise floor" },
        { "NAME": "clear", "TYPE": "event", "DEFAULT": false, "LABEL": "clear ▸" }
      ]
    }*/`,
    curated: {
      feedback: [0.6, 0.95], gain: [0.9, 1.08], zoom: [-0.05, 0.05], rotate: [-0.08, 0.08],
      driftX: [-0.02, 0.02], driftY: [-0.02, 0.02], pivot: [0.2, 0.8], warp: [0.2, 0.8],
      hue: [-0.08, 0.08], hueCurve: [0, 0.6], sat: [-0.1, 0.1], blur: [0.05, 0.5], delay: [2, 12], delayMix: [0.2, 0.6],
      couple: [0, 0.6], couple2: [0.6, 1.6], rgbDelay: [0, 4],
      keyThresh: [0.3, 0.6], keySoft: [0.02, 0.2], border: [0, 0.5], agc: [0.3, 0.8], noise: [0.05, 0.4]
    }
  },
  {
    // Datamosh engine : the real codec-mosh look faked in real time (engine/
    // convNodes DatamoshNode). Optical flow → per-macroblock vectors → advected
    // accumulator. No sidechain needed (feeds on the layer); with one + "motion
    // transfer" on, another layer's MOTION moshes this layer's texture.
    id: 'node-datamosh',
    name: 'Datamosh',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Datamosh : the codec 'moshing' look, real-time and codec-free. The layer's own motion (optical flow, quantized to macroblocks) advects a feedback buffer every frame, so the picture keeps SLIDING along movement : the P-frame smear. Turn REFRESH (the I-frame) down and a new scene's motion drags the PREVIOUS scene's texture around : figures melt into and emerge from the image (the bloom). RESIDUAL re-injects live texture (the mosh↔mush line); RESEED snaps whole blocks back so it never fully mushes. STICKY slides each block as a crisp tile (real datamosh tearing); MELT is a softer smear. ACTANTS are sparse sticky patches that a trigger drops into the picture, drifting along the flow as autonomous frozen blocks, then fading away. MANIFEST reveals the live frame only where there's motion, so a new source completes itself out of the retained frame instead of cutting. MOSH GATE holds only the moving parts (+) or only the still ones (−); EDGE REPEL steers the smear along content edges; RE-SHARP crisps the softened result back up. With a sidechain layer + 'motion transfer' on, that layer's MOVEMENT moshes THIS layer's texture. The smear lingers the same time at any frame rate, macroblocks keep their size at every render resolution, and a transparent layer moshes its transparency too.",
      "CATEGORIES": ["FX", "Codec", "Glitch", "Feedback"],
      "INPUTS": [
        { "NAME": "mode", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["melt", "sticky", "fluid"], "DEFAULT": 1, "LABEL": "mode" },
        { "NAME": "motion", "TYPE": "float", "MIN": 0.0, "MAX": 4.0, "DEFAULT": 1.0, "LABEL": "motion" },
        { "NAME": "swirl", "TYPE": "float", "MIN": -1.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "flow swirl" },
        { "NAME": "flowInvert", "TYPE": "bool", "DEFAULT": false, "LABEL": "flow invert", "COMPACT": true },
        { "NAME": "block", "TYPE": "float", "MIN": 2.0, "MAX": 64.0, "DEFAULT": 16.0, "LABEL": "block size" },
        { "NAME": "decay", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.92, "LABEL": "persistence" },
        { "NAME": "refresh", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.06, "LABEL": "refresh (I-frame)" },
        { "NAME": "residual", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.15, "LABEL": "residual" },
        { "NAME": "reseed", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.1, "LABEL": "reseed" },
        { "NAME": "manifest", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "manifest" },
        { "NAME": "thresh", "TYPE": "float", "MIN": 0.0, "MAX": 0.1, "DEFAULT": 0.012, "LABEL": "motion floor" },
        { "NAME": "moshGate", "TYPE": "float", "MIN": -1.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "mosh gate" },
        { "NAME": "edgeRepel", "TYPE": "float", "MIN": -1.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "edge repel" },
        { "NAME": "resharp", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "re-sharpen" },
        { "NAME": "bleed", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.2, "LABEL": "chroma bleed" },
        { "NAME": "autoBloom", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.7, "LABEL": "auto-bloom (cuts)" },
        { "NAME": "cutSense", "TYPE": "float", "MIN": 0.02, "MAX": 1.0, "DEFAULT": 0.35, "LABEL": "cut sensitivity" },
        { "NAME": "pulse", "TYPE": "float", "MIN": 0.0, "MAX": 8.0, "DEFAULT": 0.0, "LABEL": "bloom rate (Hz)" },
        { "NAME": "trig", "TYPE": "event", "DEFAULT": false, "LABEL": "bloom ▸" },
        { "NAME": "actant", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "actants" },
        { "NAME": "actantLife", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "actant life" },
        { "NAME": "actantRate", "TYPE": "float", "MIN": 0.0, "MAX": 8.0, "DEFAULT": 0.0, "LABEL": "actant rate (Hz)" },
        { "NAME": "actantTrig", "TYPE": "event", "DEFAULT": false, "LABEL": "actant ▸" },
        { "NAME": "sidechainFlow", "TYPE": "bool", "DEFAULT": false, "LABEL": "motion transfer", "COMPACT": true },
        { "NAME": "flowRes", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["128", "256", "512"], "DEFAULT": 1, "LABEL": "flow res", "COMPACT": true }
      ]
    }*/`,
    curated: {
      motion: [0.5, 2.0],
      swirl: [-0.4, 0.4],
      block: [8, 32],
      decay: [0.85, 0.97],
      refresh: [0.0, 0.15],
      residual: [0.05, 0.35],
      reseed: [0.0, 0.35],
      manifest: [0.0, 0.6],
      moshGate: [-0.8, 0.8],
      edgeRepel: [-0.5, 0.5],
      resharp: [0.0, 0.5],
      actant: [0.0, 0.8],
      actantLife: [0.3, 0.8],
      actantRate: [0.0, 2.0],
      thresh: [0.005, 0.03],
      bleed: [0, 0.5],
      autoBloom: [0.4, 1.0],
      cutSense: [0.2, 0.5],
      pulse: [0, 2]
    }
  },
  {
    id: 'node-scanner',
    name: 'Scanner',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Scanner : a flatbed-scanner slit-scan. A scan head sweeps the frame; the line it crosses is CAPTURED from the live signal at that instant and held until the head passes again. Because each line is grabbed at a different moment, anything MOVING during the sweep smears and tears across the scanlines : the classic 'moved the photo mid-scan' glitch, live. LOOP scans continuously; ONE-SHOT does a single pass on a trigger then holds the frozen document. DRAG shears the capture (the paper sliding under the head), WOBBLE adds a hand-wave (a different one every pass), JITTER/TEAR rip lines, CHANNEL SPLIT misregisters the CCD's RGB, AUDIO offsets each captured line by the sound's waveform (the scan records it like an oscilloscope). TRIGGER (scan ▸) starts a fresh pass on its rising edge : fire it from the button, over OSC, or by binding a modulator (a square LFO / sample&hold / audio edge) with M for rhythmic live re-scans. Works on any rack.",
      "CATEGORIES": ["FX", "Time", "Scan", "Glitch"],
      "INPUTS": [
        { "NAME": "mode", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["loop", "one-shot"], "DEFAULT": 0, "LABEL": "mode" },
        { "NAME": "axis", "TYPE": "long", "VALUES": [0, 1, 2, 3], "LABELS": ["down", "up", "right", "left"], "DEFAULT": 0, "LABEL": "direction" },
        { "NAME": "scanRate", "TYPE": "float", "MIN": 0.02, "MAX": 4.0, "DEFAULT": 0.4, "LABEL": "scan rate" },
        { "NAME": "drag", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "drag" },
        { "NAME": "wobble", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.2, "LABEL": "wobble" },
        { "NAME": "jitter", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.15, "LABEL": "line jitter" },
        { "NAME": "tear", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "rip size" },
        { "NAME": "rgb", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.2, "LABEL": "channel split" },
        { "NAME": "bar", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.25, "LABEL": "scan bar" },
        { "NAME": "audio", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "audio wave" },
        { "NAME": "trig", "TYPE": "event", "DEFAULT": false, "LABEL": "scan ▸" }
      ]
    }*/`,
    curated: {
      mode: [0, 0], // never dice into one-shot : it freezes the layer after one pass
      audio: [0, 0.4],
      scanRate: [0.1, 1.5],
      drag: [0.1, 0.7],
      wobble: [0, 0.5],
      jitter: [0, 0.5],
      tear: [0, 0.6],
      rgb: [0, 0.5],
      bar: [0.1, 0.4]
    }
  },
  {
    id: 'node-autocutter',
    name: 'Autocutter',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Autocutter : a cut-up collage. The frame is recursively split (binary space partition) into ragged rectangles, then the pieces are SHUFFLED among their slots and optionally rotated, so the picture is chopped and rearranged. The scramble LAYOUT holds still while the live video keeps playing inside every piece, so it stays kinetic. CUTS sets how many pieces, ROTATE how many are turned, SLIP nudges each piece's source, SEAMS draws dark cuts between pieces, MIX blends back toward the original. CONTOUR bends the cuts into uneven, curved tear-lines (the pieces still tessellate perfectly : no gaps, ever); TORN PAPER tears the cuts like a torn-magazine collage : along each tear one piece lies over the other, so only its ragged edge shows the white core of the paper (a hairline, then deep bites), with loose fibers and a soft shadow on what lies below; the frame's own edges stay clean cuts. Both re-tear on every cut, and both run past 1 into genuinely shredded territory. MASK peels pieces away one by one (transparent holes : lower layers show through); at full mask a single seeded piece survives, and every cut ▸ elects a new one, so the last shape keeps changing. SHAPE picks the piece geometry : CUT-UP is the recursive rectangles, MOSAIC is irregular Voronoi polygons (a denser, more organic mosaic). Every other control behaves the same in both. TRIGGER (cut ▸) makes a fresh cut on its rising edge (button / OSC / a modulator via M); AUTO RATE (Hz) re-cuts on its own for hands-free live rhythm, and CROSSFADE (seconds) dissolves the old layout into the new one on each auto/trigger re-cut instead of snapping (at most 0.9 of the re-cut period, so a fade always finishes). Modulating ROTATE only turns pieces : it never reshuffles the mask. Works on any rack.",
      "CATEGORIES": ["FX", "Glitch"],
      "INPUTS": [
        { "NAME": "shape", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["cut-up", "mosaic"], "DEFAULT": 0, "LABEL": "shape" },
        { "NAME": "cuts", "TYPE": "float", "MIN": 2.0, "MAX": 64.0, "DEFAULT": 20.0, "LABEL": "cuts" },
        { "NAME": "rotate", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "rotate" },
        { "NAME": "slip", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "slip" },
        { "NAME": "gap", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.15, "LABEL": "seams" },
        { "NAME": "contour", "TYPE": "float", "MIN": 0.0, "MAX": 2.0, "DEFAULT": 0.0, "LABEL": "contour" },
        { "NAME": "curve", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "curve length" },
        { "NAME": "torn", "TYPE": "float", "MIN": 0.0, "MAX": 2.0, "DEFAULT": 0.0, "LABEL": "torn paper" },
        { "NAME": "mask", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "mask" },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" },
        { "NAME": "rate", "TYPE": "float", "MIN": 0.0, "MAX": 8.0, "DEFAULT": 0.0, "LABEL": "auto cut (Hz)" },
        { "NAME": "xfade", "TYPE": "float", "MIN": 0.0, "MAX": 4.0, "DEFAULT": 0.0, "LABEL": "crossfade (s)" },
        { "NAME": "trig", "TYPE": "event", "DEFAULT": false, "LABEL": "cut ▸" }
      ]
    }*/`,
    curated: {
      cuts: [6, 40],
      rotate: [0, 0.6],
      slip: [0, 0.3],
      gap: [0, 0.4],
      contour: [0.3, 1.5],
      curve: [0.1, 0.9],
      torn: [0.2, 1.4],
      mask: [0, 0.85],
      mix: [0.7, 1.0],
      rate: [0, 2],
      xfade: [0, 1.5]
    }
  },
  {
    id: 'node-chronoscan',
    name: 'Chronoscan',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Chronoscan : per-pixel time displacement. The node keeps a ring of the last 32 frames (one every STRIDE frames of 60 Hz); a CONTROL field then sets, for every pixel, how far into that history it reads, so each region of the picture lives in a DIFFERENT PRESENT. SOURCE picks the control: SLIT-SCAN sweeps a moving gradient (the classic scanner smear, at an angle you set, drifting at SWEEP; SWEEP SHAPE saw wraps with a hard time seam, ping-pong folds back and forth with none), LUMA lets the image's own brightness choose each region's age (bright = further back), or SIDECHAIN uses another layer's brightness as the clock. REACH sets how far back the oldest regions go, CURVE bends the time distribution, INVERT flips it, SMOOTH cross-fades between frames. The present is the live, full-resolution picture; the past is stored at quarter resolution, so it goes soft as it recedes. The temporal twin of the convolution nodes : it convolves TIME. Works on any rack.",
      "CATEGORIES": ["FX", "Time", "Scan"],
      "INPUTS": [
        { "NAME": "source", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["luma (self)", "luma (sidechain)", "slit-scan"], "DEFAULT": 2, "LABEL": "control" },
        { "NAME": "reach", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "time reach" },
        { "NAME": "angle", "TYPE": "float", "MIN": 0.0, "MAX": 6.2832, "DEFAULT": 0.0, "LABEL": "scan angle" },
        { "NAME": "sweep", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.15, "LABEL": "sweep speed" },
        { "NAME": "sweepMode", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["saw", "ping-pong"], "DEFAULT": 0, "LABEL": "sweep shape" },
        { "NAME": "curve", "TYPE": "float", "MIN": 0.2, "MAX": 3.0, "DEFAULT": 1.0, "LABEL": "time curve" },
        { "NAME": "invert", "TYPE": "bool", "DEFAULT": false, "LABEL": "invert", "COMPACT": true },
        { "NAME": "smooth", "TYPE": "bool", "DEFAULT": true, "LABEL": "smooth", "COMPACT": true },
        { "NAME": "stride", "TYPE": "float", "MIN": 1.0, "MAX": 8.0, "DEFAULT": 1.0, "LABEL": "stride (frames)" },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: {
      reach: [0.3, 1.0],
      angle: [0, 6.2832],
      sweep: [0, 0.4],
      curve: [0.5, 2.0],
      stride: [1, 3],
      mix: [0.6, 1.0]
    }
  },
  {
    id: 'node-sediment',
    name: 'Sediment',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Sediment : long-term image memory (the app's namesake made literal). It keeps a decaying long-exposure ACCUMULATOR, where the brightest traces of the past sink slowly back to black over seconds to MINUTES (DECAY), plus a sparse KEYFRAME store that snapshots the picture every few seconds (INTERVAL), so minutes of the past stay recallable. AGE sweeps from the recent accumulator to the oldest keyframe; RESURFACE bleeds that memory back into the live image (via BLEND: screen · lighten · under, where the memory shows only in the dark and empty parts of the live picture · difference); STIR drifts the memory so it SEDIMENTS rather than sitting as a frozen loop; DEPOSIT sets how strongly the present is laid down; SNAP stores a keyframe right now, a moment marked to resurface later. The piece can resurface what it looked like ten minutes ago. Works on any rack.",
      "CATEGORIES": ["FX", "Time", "Feedback"],
      "INPUTS": [
        { "NAME": "deposit", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "deposit" },
        { "NAME": "decay", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "persistence" },
        { "NAME": "resurface", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "resurface" },
        { "NAME": "age", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "age" },
        { "NAME": "interval", "TYPE": "float", "MIN": 0.5, "MAX": 30.0, "DEFAULT": 4.0, "LABEL": "keyframe (s)" },
        { "NAME": "stir", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.2, "LABEL": "stir" },
        { "NAME": "blend", "TYPE": "long", "VALUES": [0, 1, 2, 3], "LABELS": ["screen", "lighten", "under", "difference"], "DEFAULT": 0, "LABEL": "blend" },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" },
        { "NAME": "snap", "TYPE": "event", "DEFAULT": false, "LABEL": "snapshot ▸" }
      ]
    }*/`,
    curated: {
      deposit: [0.3, 0.8],
      decay: [0.4, 0.85],
      resurface: [0.2, 0.7],
      age: [0, 0.6],
      interval: [2, 12],
      stir: [0, 0.5],
      mix: [0.6, 1.0]
    }
  },
  {
    id: 'node-parallax',
    name: 'Parallax',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Parallax : real depth from the shared depth map. Near features shift more than far ones as an animated camera SWAY drifts the view (at SWAY RATE), with depth-of-field blur around a FOCUS plane (BLUR SHAPE : a four-way ghosted cross, or a smooth lens disc) and a FOG that sinks the planes beyond the focus depth toward black (aerial recession). It reads the depth the Depth engine fills : set Depth in the header (SYNTH for a test bowl, AI for estimated depth on video/capture). With Depth off (or MIX 0) it is an exact passthrough. Works on any rack; best on the MASTER chain (depth of the whole picture).",
      "CATEGORIES": ["FX", "Distortion", "Depth"],
      "INPUTS": [
        { "NAME": "amount", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "parallax" },
        { "NAME": "angle",  "TYPE": "float", "MIN": 0.0, "MAX": 6.2832, "DEFAULT": 0.0, "LABEL": "angle" },
        { "NAME": "sway",   "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "sway" },
        { "NAME": "swayRate", "TYPE": "float", "MIN": 0.0, "MAX": 4.0, "DEFAULT": 1.0, "LABEL": "sway rate" },
        { "NAME": "dof",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "depth blur" },
        { "NAME": "dofShape", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["cross", "disc"], "DEFAULT": 0, "LABEL": "blur shape" },
        { "NAME": "focus",  "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "focus" },
        { "NAME": "fog",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "depth fog" },
        { "NAME": "invert", "TYPE": "bool", "DEFAULT": false, "LABEL": "flip depth", "COMPACT": true },
        { "NAME": "wet",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: { amount: [0.1, 0.6], angle: [0, 6.2832], sway: [0, 0.6], swayRate: [0.4, 2], dof: [0, 0.5], focus: [0.3, 0.7], fog: [0, 0.5], wet: [0.6, 1] }
  },
  {
    // Native (engine/depthScanNode.ts) : a plane sweeping through the depth, and
    // the depth slice. Reads the shared depth map, brightness while it is off.
    id: 'node-depthscan',
    name: 'Depth Scan',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Depth Scan : a plane sweeps through the picture's depth and lights what it crosses : brighter (BRIGHTEN), toward the GLOW color (TINT), swollen over its own edge (ENLARGE), with a crisp contour where the plane meets the picture (LINE) and a fading wake (TRAIL). It runs near to far, far to near, back and forth or BY HAND, once a PERIOD or on the beat (SYNC); REST dims what it is not crossing. SLICE keeps only a band of depth (SLICE AT, SLICE WIDTH, SOFTNESS) and makes the rest transparent (the layers below show through), dimmed, black, or a white-on-black MATTE for the Matte node; SCAN IN SLICE runs the plane inside the band. With the depth engine on AI, the depth model reads the very picture entering the effect (not the whole frame, which holds the effect's own result); with depth off, or DEPTH FROM set so, the picture's brightness stands in (bright = near), or its darkness. Best on the Master FX or on a layer whose picture has depth.",
      "CATEGORIES": ["FX", "Optical", "Depth"],
      "INPUTS": [
        { "NAME": "mode", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["scan", "slice", "scan in slice"], "DEFAULT": 0, "LABEL": "mode" },
        { "NAME": "reads", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["depth", "brightness", "darkness"], "DEFAULT": 0, "LABEL": "depth from" },
        { "NAME": "flip", "TYPE": "bool", "DEFAULT": false, "LABEL": "flip depth", "COMPACT": true },
        { "NAME": "period", "TYPE": "float", "MIN": 0.25, "MAX": 30.0, "DEFAULT": 4.0, "LABEL": "period (s)" },
        { "NAME": "sync", "TYPE": "long", "VALUES": [0, 1, 2, 3, 4, 5], "LABELS": ["free", "beat", "2 beats", "bar", "2 bars", "4 bars"], "DEFAULT": 0, "LABEL": "sync" },
        { "NAME": "direction", "TYPE": "long", "VALUES": [0, 1, 2, 3], "LABELS": ["near to far", "far to near", "back and forth", "by hand"], "DEFAULT": 0, "LABEL": "direction" },
        { "NAME": "position", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "by hand at" },
        { "NAME": "restart", "TYPE": "event", "LABEL": "restart ▸" },
        { "NAME": "width", "TYPE": "float", "MIN": 0.005, "MAX": 0.6, "DEFAULT": 0.08, "LABEL": "width" },
        { "NAME": "trail", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "trail" },
        { "NAME": "brighten", "TYPE": "float", "MIN": 0.0, "MAX": 3.0, "DEFAULT": 1.0, "LABEL": "brighten" },
        { "NAME": "tint", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.35, "LABEL": "tint" },
        { "NAME": "glow", "TYPE": "color", "DEFAULT": [0.93, 0.88, 0.78, 1.0], "LABEL": "glow color" },
        { "NAME": "line", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "line" },
        { "NAME": "enlarge", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "enlarge" },
        { "NAME": "rest", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.2, "LABEL": "dim the rest" },
        { "NAME": "sliceAt", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "slice at" },
        { "NAME": "sliceWidth", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "slice width" },
        { "NAME": "softness", "TYPE": "float", "MIN": 0.0, "MAX": 0.5, "DEFAULT": 0.05, "LABEL": "softness" },
        { "NAME": "outside", "TYPE": "long", "VALUES": [0, 1, 2, 3], "LABELS": ["transparent", "dimmed", "black", "matte"], "DEFAULT": 0, "LABEL": "outside" },
        { "NAME": "dim", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.15, "LABEL": "dimmed to" },
        { "NAME": "invert", "TYPE": "bool", "DEFAULT": false, "LABEL": "keep outside", "COMPACT": true },
        { "NAME": "wet", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    // The dice keeps to the scan (a blind slice can empty the layer) and to a
    // light hand on the rest.
    curated: {
      mode: [0, 0], reads: [0, 0], period: [2, 10], sync: [0, 0], direction: [0, 2], position: [0.5, 0.5], width: [0.04, 0.16], trail: [0, 0.6],
      brighten: [0.5, 1.6], tint: [0.1, 0.6], line: [0.2, 0.8], enlarge: [0, 0.5], rest: [0, 0.3],
      sliceAt: [0.4, 0.8], sliceWidth: [0.2, 0.5], softness: [0.02, 0.1], outside: [0, 0], dim: [0.1, 0.3], wet: [0.7, 1]
    }
  },
  {
    id: 'node-eternalism',
    name: 'Eternalism',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Eternalism : persistence of vision made a signal path (the app's namesake). Keeps a short ring of recent frames and reads two temporal taps. HOLD alternates the newest frame and the one a GAP before it across a BLACK shutter interval at RATE : an unfrozen slice of time, a micro-motion going nowhere (sub-fusion rates shimmer; higher rates fuse). FREEZE stops the ring so the same pair holds for good. DRIFT (phase-drift twins) superimposes two delayed copies whose delay slowly BEATS in and out of lock (coherent → double-exposed → coherent), the second copy a touch larger with an amber TINT, exactly superimposed at lock. Matte, near-black, no bloom; the shutter empties a transparent layer instead of blacking it. Layer / source / master.",
      "CATEGORIES": ["FX", "Time", "Feedback"],
      "INPUTS": [
        { "NAME": "mode", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["hold", "drift"], "DEFAULT": 0, "LABEL": "mode" },
        { "NAME": "gap", "TYPE": "float", "MIN": 1.0, "MAX": 14.0, "DEFAULT": 4.0, "LABEL": "gap (frames)" },
        { "NAME": "rate", "TYPE": "float", "MIN": 0.5, "MAX": 20.0, "DEFAULT": 6.0, "LABEL": "flicker (Hz)" },
        { "NAME": "interval", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "black interval" },
        { "NAME": "detune", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.12, "LABEL": "detune" },
        { "NAME": "tint", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "twin tint" },
        { "NAME": "freeze", "TYPE": "bool", "DEFAULT": false, "LABEL": "freeze pair", "COMPACT": true },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: { gap: [2, 10], rate: [3, 12], interval: [0.1, 0.5], detune: [0.05, 0.4], tint: [0.1, 0.5], freeze: [0, 0], mix: [0.6, 1] }
  },
  {
    id: 'node-afterimage',
    name: 'Afterimage',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Afterimage : Goethe's complement. A bright form, once removed, leaves a ghost in its place (the eye emits the negative/complementary color). Keeps a slowly decaying brightness high-water of recent frames; where a bright form has DEPARTED a spot, the ghost appears at once and fades over PERSISTENCE. CHROMA sweeps the ghost from a dark subtraction (0, the pure Goethe darkening) to its complementary COLOR (1, a red form leaves a cyan trace). GHOST sets its strength. DWELL makes the eye adapt slowly, so a flash leaves a faint ghost and a long stare the full one. The ghost also falls where the layer is transparent, darkening what lies below. The literal meaning of Palinopsia. Matte, near-black. Layer / source / master.",
      "CATEGORIES": ["FX", "Time", "Color"],
      "INPUTS": [
        { "NAME": "decay", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "persistence" },
        { "NAME": "amount", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "ghost" },
        { "NAME": "chroma", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "dark ↔ color" },
        { "NAME": "dwell", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "dwell (adapt)" },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: { decay: [0.3, 0.8], amount: [0.3, 0.8], chroma: [0, 1], dwell: [0, 0.6], mix: [0.6, 1] }
  },
  {
    id: 'node-melt',
    name: 'Melt',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Melt : a seam-local dissolve that CREEPS. It reads the picture's own light/dark edges and keeps dissolving its OWN previous frame back in, pulled from one side of each edge, so the boundaries between forms soften and walk outward, the image melting at its contours : the bright side bleeds out (CREEP > 0) or the dark side eats in (< 0), a few pixels a second, and the melted front holds for a while before it fades. Unlike Datamosh (motion-driven, whole-frame) this is edge-driven and self-feeding, a structural melt that keeps going on a still picture. MELT sets the seam dissolve and how long the melt holds, BAND WIDTH how far from an edge it can reach, GATE which edges qualify, CREEP the direction and speed (0 = a static edge-ghost that only trails motion), MIX the blend over the live frame. Melted forms spill into transparent areas too. Layer / source / master.",
      "CATEGORIES": ["FX", "Feedback", "Distortion"],
      "INPUTS": [
        { "NAME": "amount", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "melt" },
        { "NAME": "width", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "band width" },
        { "NAME": "dir", "TYPE": "float", "MIN": -1.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "creep" },
        { "NAME": "gate", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.15, "LABEL": "edge gate" },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: { amount: [0.3, 0.8], width: [0.1, 0.5], dir: [-0.6, 0.6], gate: [0.05, 0.35], mix: [0.6, 1] }
  },
  {
    id: 'node-faultline',
    name: 'Faultline',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Faultline : a dirty vision-mixer. A clock (RATE, or a beat division of the tempo with SYNC) and a probability (DIRT) fire momentary STRUCTURAL faults at the output, and the picture is COMPLETELY CLEAN between them. It is the same skip-law as SLIP, moved from a single parameter to the whole blend. Each fire is one discrete fault of the chosen TYPE : DROPOUT (the signal loses lock in horizontal streaks that sweep the frame and collapse toward black), CUT (the mixer holds the frame grabbed at the fire instant : a hard cut to a still the live picture snaps back from), TIMEBASE (a head-switch knock : blocks of scanlines shear sideways and blank to black where they slide off, the field rolls, a torn band along the switch line), or NOISE (a band of switching static sweeps the cut point); or ROULETTE, a fresh pick each fire. DEPTH is severity, HOLD the length of each fault, TRIG fires one by hand / OSC / a modulator. Best on the master rack (the whole program glitches like circuit-bent kit), but works on any rack.",
      "CATEGORIES": ["FX", "Glitch"],
      "INPUTS": [
        { "NAME": "type", "TYPE": "long", "VALUES": [0, 1, 2, 3, 4], "LABELS": ["dropout", "cut", "timebase", "noise", "roulette"], "DEFAULT": 4, "LABEL": "fault" },
        { "NAME": "rate", "TYPE": "float", "MIN": 0.0, "MAX": 12.0, "DEFAULT": 2.0, "LABEL": "rate (Hz)" },
        { "NAME": "sync", "TYPE": "long", "VALUES": [0, 1, 2, 3], "LABELS": ["free (rate)", "1/4", "1/8", "1/16"], "DEFAULT": 0, "LABEL": "sync", "COMPACT": true },
        { "NAME": "dirt", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "dirt" },
        { "NAME": "depth", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "depth" },
        { "NAME": "hold", "TYPE": "float", "MIN": 0.02, "MAX": 0.5, "DEFAULT": 0.08, "LABEL": "hold (s)" },
        { "NAME": "trig", "TYPE": "event", "DEFAULT": false, "LABEL": "fire ▸" }
      ]
    }*/`,
    curated: { rate: [0.5, 6], sync: [0, 0], dirt: [0.2, 0.9], depth: [0.3, 0.9], hold: [0.03, 0.2] }
  },
  {
    id: 'node-ibfv',
    name: 'Sillage',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Sillage : advected-noise feedback (IBFV, van Wijk 2002). A dye buffer is dragged each frame along a FLOW field and blended with fresh filtered noise, so the noise stretches into flow-aligned filaments (a line-integral / LIC look) and DECAYS INTO STRUCTURE instead of blowing to neon : a wake of dye trailing the motion, reading as material, not glow. The field is a divergence-free CURL-noise base (FIELD : always flowing, so even a still image streams) plus the image's own OPTICAL FLOW (MOTION : its movement advects the dye). Steer it anywhere : WIND pushes the whole wake in the ANGLE direction, and SWIRL spins it about the SWIRL X / Y point (a spiral either way). FLOW is how far the dye travels (streak length), INJECTION how fast fresh noise replaces it (short trails ↔ long smears), GRAIN the noise size, SCAN how fast the grain slides sideways (1 = the classic horizontal tape-like streaks; 0 = it pulses in place, with no built-in direction), DARK GROUND keeps the noise off the black parts of the picture, DYE tints the wake by the image so it reads as the picture's own material, SPEED the churn rate, MIX the blend over the live frame, CLEAR restarts the wake from the live frame. The wake keeps the layer's transparency and streams into it. Self-contained : any rack.",
      "CATEGORIES": ["FX", "Feedback", "Flow"],
      "INPUTS": [
        { "NAME": "flow", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "streak length" },
        { "NAME": "inject", "TYPE": "float", "MIN": 0.02, "MAX": 0.6, "DEFAULT": 0.12, "LABEL": "injection" },
        { "NAME": "scale", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "grain" },
        { "NAME": "scan", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "sideways grain" },
        { "NAME": "field", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "field (curl)" },
        { "NAME": "motion", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "motion (optical)" },
        { "NAME": "angle", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "wind angle" },
        { "NAME": "push", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "wind" },
        { "NAME": "swirl", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "swirl" },
        { "NAME": "swirlX", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "swirl x" },
        { "NAME": "swirlY", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "swirl y" },
        { "NAME": "ground", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "dark ground" },
        { "NAME": "dye", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "dye (tint)" },
        { "NAME": "speed", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "speed" },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.8, "LABEL": "mix" },
        { "NAME": "clear", "TYPE": "event", "DEFAULT": false, "LABEL": "clear ▸" }
      ]
    }*/`,
    curated: {
      flow: [0.2, 0.8], inject: [0.05, 0.3], scale: [0.2, 0.8], scan: [0, 1], field: [0.2, 0.9],
      motion: [0.2, 0.9], angle: [0.0, 1.0], push: [0.0, 0.6], swirl: [0.2, 0.8],
      swirlX: [0.3, 0.7], swirlY: [0.3, 0.7], ground: [0, 1],
      dye: [0.3, 0.9], speed: [0.2, 0.8], mix: [0.5, 1.0]
    }
  },
  // ── Field effects : the Organic sources' own simulations, fed and steered by
  // the picture (engine/morphogenNode.ts, engine/currentNode.ts). Self-contained :
  // a sidechain only takes over the steering.
  {
    id: 'node-reaction',
    name: 'Morphogen',
    category: 'FX',
    native: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        "Morphogen : reaction-diffusion grown by the picture. The Reaction source's own simulation runs on its own grid (the pattern keeps its size at 1080p, 4K and on the dome) and the picture feeds it : its brightness (or its warm and cool colors, PATTERNS BY) pushes FEED and KILL apart, so its darks and its lights grow different species (DARK / LIGHT sets how far, and which way), and it PLANTS new growth along its edges, where it moves, or in its lights. FOLLOW MOTION carries the living pattern along the picture's own movement. The pattern comes back in a LOOK : THROUGH (the picture seen through the pattern), INK (the pattern drawn over it in the ink color), EMBOSS (the picture carved by it), MATTE (the layer shows only where it grows) or WARP (the picture bent along its slopes); AMOUNT is how strong. SPARKS are the source's sparse random seeds, PATTERN SIZE and RATE as in the source, RELIEF lights it. A STEERED BY layer picked in the Inspector (a Noise, a film) does the steering while this layer is what it shows. REGROW starts over. Any rack.",
      CATEGORIES: ['FX', 'Organic', 'Texture'],
      INPUTS: [
        { NAME: 'look', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['through', 'ink', 'emboss', 'matte', 'warp'], DEFAULT: 0, LABEL: 'look' },
        { NAME: 'amount', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.8, LABEL: 'amount' },
        { NAME: 'mix', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 1.0, LABEL: 'mix' },
        { NAME: 'steer', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['brightness', 'color', 'nothing'], DEFAULT: 0, LABEL: 'patterns by' },
        { NAME: 'bias', TYPE: 'float', MIN: -1.0, MAX: 1.0, DEFAULT: 0.6, LABEL: 'dark / light' },
        { NAME: 'feed', TYPE: 'float', MIN: 0.008, MAX: 0.09, DEFAULT: 0.0456, LABEL: 'feed' },
        { NAME: 'kill', TYPE: 'float', MIN: 0.03, MAX: 0.07, DEFAULT: 0.0635, LABEL: 'kill' },
        { NAME: 'plant', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.5, LABEL: 'plant' },
        { NAME: 'plantFrom', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['edges', 'motion', 'lights'], DEFAULT: 0, LABEL: 'plant from' },
        { NAME: 'seed', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.15, LABEL: 'sparks' },
        { NAME: 'follow', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.6, LABEL: 'follow motion' },
        { NAME: 'scale', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.45, LABEL: 'pattern size' },
        { NAME: 'rate', TYPE: 'float', MIN: 0.0, MAX: 4.0, DEFAULT: 2.0, LABEL: 'rate' },
        { NAME: 'sharp', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.5, LABEL: 'sharpness' },
        { NAME: 'ink', TYPE: 'color', DEFAULT: [0.12, 0.11, 0.1, 1.0] },
        { NAME: 'relief', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.5, LABEL: 'relief' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0.0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'reseed', TYPE: 'event', LABEL: 'regrow ▸' }
      ]
    })}*/`,
    curated: {
      amount: [0.5, 1], mix: [0.7, 1], bias: [-0.9, 0.9], feed: [0.03, 0.055], kill: [0.057, 0.065], plant: [0.2, 0.8],
      seed: [0.05, 0.4], follow: [0.3, 0.9], scale: [0.25, 0.75], rate: [1.2, 3], sharp: [0.3, 0.8], relief: [0.3, 0.8], lightAngle: [0, 6.2832]
    }
  },
  {
    id: 'node-fluid',
    name: 'Current',
    category: 'FX',
    native: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        "Current : a real fluid that carries the picture. The Fluid source's own solver runs on its own grid (the water keeps its size and speed at 1080p, 4K and on the dome) and the picture is the dye it carries. Where the picture MOVES, the water is dragged along with it, so a dancer or a pan stirs it; LIGHT RISES lifts the bright parts like warm smoke (below 0 they sink; under the full dome they rise to the zenith); CHURN is the water's own restlessness, so a still picture or a generator still gets curled and smeared; SWIRL keeps the eddies spinning, VISCOSITY thickens it. MEMORY is how long the water keeps carrying the old picture before the live one refreshes it (short smears to long marbled drifts), KEEP STILL lets the sharp live picture through where the water is still, MIX the blend. DETAIL is the grid (fine curls or broad flows), RATE how fast it all goes. A sidechain layer can move the water (its motion and its light) while this layer is what it carries. STIR gives it a sudden turn, CLEAR starts from still water. Any rack.",
      CATEGORIES: ['FX', 'Organic', 'Distortion'],
      INPUTS: [
        { NAME: 'motion', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.6, LABEL: 'motion' },
        { NAME: 'rise', TYPE: 'float', MIN: -1.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'light rises' },
        { NAME: 'churn', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.35, LABEL: 'churn' },
        { NAME: 'swirl', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.5, LABEL: 'swirl' },
        { NAME: 'viscosity', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.2, LABEL: 'viscosity' },
        { NAME: 'memory', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.6, LABEL: 'memory' },
        { NAME: 'keep', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.4, LABEL: 'keep still' },
        { NAME: 'mix', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 1.0, LABEL: 'mix' },
        { NAME: 'detail', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.5, LABEL: 'detail' },
        { NAME: 'rate', TYPE: 'float', MIN: 0.0, MAX: 2.0, DEFAULT: 1.0, LABEL: 'rate' },
        { NAME: 'stir', TYPE: 'event', LABEL: 'stir ▸' },
        { NAME: 'clear', TYPE: 'event', LABEL: 'clear ▸' }
      ]
    })}*/`,
    curated: {
      motion: [0.3, 0.9], rise: [-0.4, 0.6], churn: [0.15, 0.6], swirl: [0.25, 0.8], viscosity: [0.05, 0.4],
      memory: [0.35, 0.85], keep: [0.1, 0.6], mix: [0.7, 1], detail: [0.3, 0.7], rate: [0.6, 1.3]
    }
  },
  {
    id: 'node-toile',
    name: 'Toile',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Toile : a painterly reworking that follows the image's own structure (an anisotropic Kuwahara filter) with optional coherent line-work (flow-XDoG). A structure tensor finds the local orientation, and the picture is smoothed into strokes that run ALONG its contours, so forms flatten into paint instead of a uniform blur. BRUSH is the stroke size (the same share of the frame at any output size), FLATTEN how hard it flattens (edge-preserving ↔ painterly), PAINT how far toward the painting, STROKES the texture of the paint (CRISP : hard-edged, blocky dabs; SMOOTH : soft, blended strokes). LINE inks the contours : a difference-of-gaussians measured across each edge and smoothed along it draws clean outlines that follow the structure (LINE EDGE picks how strong an edge must be). MIX blends over the live frame. Paint spreads into transparent areas without dark fringes. The real « Peint » + « Griffé » as a rack FX; a spatial filter (no feedback). Any rack.",
      "CATEGORIES": ["FX", "Stylize"],
      "INPUTS": [
        { "NAME": "radius", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "brush" },
        { "NAME": "sharp", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "flatten" },
        { "NAME": "paint", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "paint" },
        { "NAME": "strokes", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["crisp", "smooth"], "DEFAULT": 0, "LABEL": "strokes", "COMPACT": true },
        { "NAME": "line", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "line (ink)" },
        { "NAME": "threshold", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "line edge" },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: {
      radius: [0.3, 0.9], sharp: [0.3, 0.9], paint: [0.6, 1.0],
      line: [0.0, 0.7], threshold: [0.3, 0.7], mix: [0.6, 1.0]
    }
  },
  // ── Sidechain recipes (v1.2.0) : classic compositing moves as native nodes.
  // Each reads an optional sidechain layer and falls back to the host itself,
  // so all five run in any rack (engine/convNodes RemapNode … LookupNode).
  {
    id: 'node-remap',
    name: 'Remap',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Remap : the sidechain layer's red and green channels become the coordinates each pixel of this layer reads from. ABSOLUTE uses them as the position itself (red = x, green = y); OFFSET displaces from where the pixel already is, around mid-gray. SCALE and the OFFSET X/Y reshape the map, EXTEND picks what lies past the edge (hold / repeat / mirror), SWAP makes this layer the map and the sidechain the picture. Where the map is transparent the picture stays in place, and moved shapes keep their own transparency. No sidechain = the layer remaps itself.",
      "CATEGORIES": ["FX", "Distortion"],
      "INPUTS": [
        { "NAME": "mode", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["absolute", "offset"], "DEFAULT": 0, "LABEL": "mode" },
        { "NAME": "amount", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "amount" },
        { "NAME": "scale", "TYPE": "float", "MIN": 0.0, "MAX": 4.0, "DEFAULT": 1.0, "LABEL": "scale" },
        { "NAME": "offsetX", "TYPE": "float", "MIN": -1.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "offset x" },
        { "NAME": "offsetY", "TYPE": "float", "MIN": -1.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "offset y" },
        { "NAME": "extend", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["hold", "repeat", "mirror"], "DEFAULT": 2, "LABEL": "extend" },
        { "NAME": "swap", "TYPE": "bool", "DEFAULT": false, "LABEL": "swap roles", "COMPACT": true },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: { amount: [0.2, 0.8], scale: [0.4, 1.6], offsetX: [-0.2, 0.2], offsetY: [-0.2, 0.2], mix: [0.5, 1] }
  },
  {
    id: 'node-lumablur',
    name: 'Luma Blur',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Luma Blur : a blur whose width changes across the picture, set by a control image's brightness. BLACK WIDTH is the blur where the control is dark, WHITE WIDTH where it is bright (in pixels at 1080p). The control is the sidechain layer, or this layer's own brightness when none is picked. CONTROL = depth focus reads the shared depth map instead : FOCUS picks the plane that stays sharp and everything nearer or farther melts, a depth-of-field blur (with Depth off it falls back to brightness). QUALITY : FAST and FINE use a few sparse taps, so wide blurs keep stepped ghost copies of edges; SMOOTH melts them into an even blur. The look is the same at 4K and on the dome as at 1080p. MIX blends over the live frame. Any rack.",
      "CATEGORIES": ["FX", "Blur"],
      "INPUTS": [
        { "NAME": "control", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["brightness", "depth focus"], "DEFAULT": 0, "LABEL": "control" },
        { "NAME": "blackWidth", "TYPE": "float", "MIN": 0.0, "MAX": 96.0, "DEFAULT": 0.0, "LABEL": "black width" },
        { "NAME": "whiteWidth", "TYPE": "float", "MIN": 0.0, "MAX": 96.0, "DEFAULT": 24.0, "LABEL": "white width" },
        { "NAME": "gamma", "TYPE": "float", "MIN": 0.25, "MAX": 4.0, "DEFAULT": 1.0, "LABEL": "control curve" },
        { "NAME": "focus", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "focus (depth)" },
        { "NAME": "invert", "TYPE": "bool", "DEFAULT": false, "LABEL": "invert", "COMPACT": true },
        { "NAME": "quality", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["fast", "fine", "smooth"], "DEFAULT": 1, "LABEL": "quality", "COMPACT": true },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: { blackWidth: [0, 6], whiteWidth: [8, 40], gamma: [0.6, 1.8], focus: [0.3, 0.7], mix: [0.7, 1] }
  },
  {
    id: 'node-gooey',
    name: 'Gooey',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Gooey : the blur-then-threshold recipe. The picture is blurred, then cut at a brightness level, so shapes that sit close together melt into soft single blobs (metaballs). BLUR sets how far shapes reach for each other, LEVEL where the edge falls, SOFTNESS how hard it is. FILL shows the crisp source, the blurred color pushed to full strength, or a white matte; OUTSIDE keeps some of the source around the blobs. On a transparent layer the blobs bridge the gaps too, filled with the blurred color. MELT WHERE IT IS WARM (heat) : only the places your hand on the preview (the mouse, a pinch), the Room's people, its own wandering hand or the sound's hits have warmed melt; the heat climbs over RISE, holds HOLD seconds and cools over DECAY, DISSOLVE thins hot shapes away, and the HALO paints the melting rim. Any rack.",
      "CATEGORIES": ["FX", "Stylize"],
      "INPUTS": [
        { "NAME": "blur", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.35, "LABEL": "blur" },
        { "NAME": "threshold", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "level" },
        { "NAME": "softness", "TYPE": "float", "MIN": 0.0, "MAX": 0.5, "DEFAULT": 0.06, "LABEL": "softness" },
        { "NAME": "fill", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["source", "blurred color", "matte"], "DEFAULT": 0, "LABEL": "fill" },
        { "NAME": "key", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["luma", "brightest channel"], "DEFAULT": 0, "LABEL": "key", "COMPACT": true },
        { "NAME": "outside", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "outside" },
        { "NAME": "invert", "TYPE": "bool", "DEFAULT": false, "LABEL": "invert", "COMPACT": true },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" },
        { "NAME": "mode", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["everywhere", "where it is warm"], "DEFAULT": 0, "LABEL": "melt" },
        { "NAME": "hand", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "hand" },
        { "NAME": "people", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "people" },
        { "NAME": "hits", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "sound hits" },
        { "NAME": "wander", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "by itself" },
        { "NAME": "size", "TYPE": "float", "MIN": 0.01, "MAX": 0.5, "DEFAULT": 0.1, "LABEL": "heat size" },
        { "NAME": "rise", "TYPE": "float", "MIN": 0.0, "MAX": 5.0, "DEFAULT": 0.3, "LABEL": "rise (s)" },
        { "NAME": "hold", "TYPE": "float", "MIN": 0.0, "MAX": 20.0, "DEFAULT": 0.5, "LABEL": "hold (s)" },
        { "NAME": "decay", "TYPE": "float", "MIN": 0.05, "MAX": 30.0, "DEFAULT": 2.5, "LABEL": "decay (s)" },
        { "NAME": "dissolve", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "dissolve" },
        { "NAME": "halo", "TYPE": "color", "DEFAULT": [1.0, 0.45, 0.12, 1.0], "LABEL": "halo" },
        { "NAME": "haloWidth", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "halo width" },
        { "NAME": "clear", "TYPE": "event", "DEFAULT": false, "LABEL": "cool ▸" }
      ]
    }*/`,
    curated: { blur: [0.2, 0.6], threshold: [0.25, 0.6], softness: [0.02, 0.15], outside: [0, 0.3], mix: [0.7, 1], mode: [0, 0], size: [0.05, 0.2], rise: [0.15, 1.2], hold: [0.2, 3], decay: [1, 6], dissolve: [0, 0.6], haloWidth: [0.1, 0.5] }
  },
  {
    id: 'node-matte',
    name: 'Matte',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Matte (three inputs) : this layer shows where the matte is bright, input 2 where it is dark, each with its own transparency (text keyed over video keeps the video around the letters). Pick input 2 and the matte in the Inspector (both are other layers). CHANNEL picks what the matte is read from; LOW and HIGH are levels on it, to choke or soften the edge (LOW above HIGH inverts the ramp). SWAP exchanges this layer and input 2. No matte = this layer's own brightness keys it; no input 2 = black, or with EMPTY = transparent, a cut-out that shows the layers below.",
      "CATEGORIES": ["FX", "Utility"],
      "INPUTS": [
        { "NAME": "channel", "TYPE": "long", "VALUES": [0, 1, 2, 3, 4], "LABELS": ["luma", "red", "green", "blue", "alpha"], "DEFAULT": 0, "LABEL": "matte channel" },
        { "NAME": "low", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "low" },
        { "NAME": "high", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "high" },
        { "NAME": "invert", "TYPE": "bool", "DEFAULT": false, "LABEL": "invert", "COMPACT": true },
        { "NAME": "swap", "TYPE": "bool", "DEFAULT": false, "LABEL": "swap 1 and 2", "COMPACT": true },
        { "NAME": "empty", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["black", "transparent"], "DEFAULT": 0, "LABEL": "no input 2", "COMPACT": true },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: { low: [0, 0.3], high: [0.6, 1], empty: [0, 0], mix: [0.7, 1] }
  },
  {
    id: 'node-lookup',
    name: 'Lookup',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Lookup (a color table with a LIVE palette) : this layer is recolored through a line drawn across another layer, so its moving colors become the color table. INDEX reads the brightness, each channel on its own, or the hue (grays and near-blacks keep their own color). AXIS and POSITION place the line on the palette layer (the diagonal slides across the frame), BAND averages a stripe around it (calmer colors from a busy palette), OFFSET cycles the table and CYCLES repeats it (MIRROR folds instead of wrapping). No sidechain, or an empty palette layer = the layer is its own palette.",
      "CATEGORIES": ["FX", "Color"],
      "INPUTS": [
        { "NAME": "index", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["brightness", "per channel", "hue"], "DEFAULT": 0, "LABEL": "index" },
        { "NAME": "axis", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["horizontal", "vertical", "diagonal"], "DEFAULT": 0, "LABEL": "axis" },
        { "NAME": "position", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "position" },
        { "NAME": "band", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.2, "LABEL": "band" },
        { "NAME": "offset", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "offset" },
        { "NAME": "cycles", "TYPE": "float", "MIN": 0.25, "MAX": 4.0, "DEFAULT": 1.0, "LABEL": "cycles" },
        { "NAME": "gamma", "TYPE": "float", "MIN": 0.25, "MAX": 4.0, "DEFAULT": 1.0, "LABEL": "index curve" },
        { "NAME": "mirror", "TYPE": "bool", "DEFAULT": false, "LABEL": "mirror", "COMPACT": true },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: { position: [0.2, 0.8], band: [0.1, 0.6], offset: [0, 1], cycles: [0.5, 2], gamma: [0.7, 1.5], mix: [0.6, 1] }
  },
  {
    id: 'node-pulfrich',
    name: 'Pulfrich',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Pulfrich : monocular 3D from a temporal eye-delay. One eye reads a slightly DELAYED image (a dark filter slows its neural response) so lateral motion becomes stereo depth. The delay is read per-pixel from a frame ring, keyed by the shared DEPTH map (or the luminance), so near / bright planes lag more; ZERO PLANE sets the key that gets no delay, so planes beyond it lag in one eye and planes before it in the other (in front of and behind the screen). The disparity is TEMPORAL, not spatial : a still picture shows no color fringes (only DESAT tints it); depth blooms only on lateral motion. ANAGLYPH gives a red/cyan pair for glasses (DESAT curbs retinal rivalry, DISPARITY widens the split); FREE is a glasses-free parallax slide, gated by motion. A matte companion to the Anaglyph stage. Layer / source / master; the key falls back to luminance when Depth is off.",
      "CATEGORIES": ["FX", "Optical", "Depth", "Time"],
      "INPUTS": [
        { "NAME": "mode", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["anaglyph", "free"], "DEFAULT": 0, "LABEL": "mode" },
        { "NAME": "source", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["luminance", "depth map"], "DEFAULT": 1, "LABEL": "key" },
        { "NAME": "delay", "TYPE": "float", "MIN": 1.0, "MAX": 14.0, "DEFAULT": 5.0, "LABEL": "eye delay (frames)" },
        { "NAME": "curve", "TYPE": "float", "MIN": 0.2, "MAX": 3.0, "DEFAULT": 1.0, "LABEL": "depth curve" },
        { "NAME": "zero", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "zero plane" },
        { "NAME": "separation", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "disparity" },
        { "NAME": "desat", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "desaturate" },
        { "NAME": "swap", "TYPE": "bool", "DEFAULT": false, "LABEL": "swap eyes", "COMPACT": true },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: { delay: [3, 10], curve: [0.6, 1.8], zero: [0, 0.5], separation: [0.2, 0.7], desat: [0.2, 0.7], mix: [0.6, 1] }
  },
  {
    id: 'node-corrode',
    name: 'Corrode',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Corrode : durational corrosion that only ever GROWS (buried / weathered : the entropy family). A blotch field seeds new corrosion as the integrated level rises and the corroded zones creep outward, so the picture is eaten away over minutes and never recovers until you EXHUME (reset ▸). BURY RATE is the time to full corrosion, from about an hour (0) through about 8 minutes (0.5) to a minute (1); CREEP how far the fronts travel over that time. EAT sets how deeply corroded zones are removed; EAT TO stains them (TONE : leader-dark to sepia) or dissolves them into transparency, showing the layers below; CRACKLE adds reticulation (cracked-émulsion) lines. On the Master rack it weathers the whole set. Matte, near-black. Layer / source / master.",
      "CATEGORIES": ["FX", "Time", "Cameraless"],
      "INPUTS": [
        { "NAME": "bury", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "bury rate" },
        { "NAME": "spread", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "creep" },
        { "NAME": "eat", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.7, "LABEL": "eat" },
        { "NAME": "eatTo", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["stain", "transparent"], "DEFAULT": 0, "LABEL": "eat to", "COMPACT": true },
        { "NAME": "tone", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "dark ↔ sepia" },
        { "NAME": "crackle", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "reticulation" },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" },
        { "NAME": "reset", "TYPE": "event", "DEFAULT": false, "LABEL": "exhume ▸" }
      ]
    }*/`,
    curated: { bury: [0.2, 0.7], spread: [0.2, 0.7], eat: [0.4, 0.9], eatTo: [0, 0], tone: [0.1, 0.6], crackle: [0.2, 0.7], mix: [0.6, 1] }
  },
  {
    id: 'node-decimate',
    name: 'Decimate',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Decimate / Time-Lapse : sample-and-hold at a chosen rate. It grabs a fresh frame only every so often and HOLDS it between grabs, so the picture steps through time : the time-lapse / stutter register the smooth 60fps engine erases. TWEEN crossfades the last two grabs (0 = a hard snap, 1 = a continuous tween across the whole interval → slow-motion). CLOCK mode samples at RATE, or on a beat division of the tempo with SYNC; HOLD mode freezes and only re-samples on the trigger (its tween still lasts one RATE interval). The signature move : two rates of the SAME source across A and B (control vs lapse). Keeps the layer's transparency. Matte, no bloom. Layer / source / master.",
      "CATEGORIES": ["FX", "Time"],
      "INPUTS": [
        { "NAME": "mode", "TYPE": "long", "VALUES": [0, 1], "LABELS": ["clock", "hold"], "DEFAULT": 0, "LABEL": "mode" },
        { "NAME": "rate", "TYPE": "float", "MIN": 0.2, "MAX": 20.0, "DEFAULT": 6.0, "LABEL": "rate (Hz)" },
        { "NAME": "sync", "TYPE": "long", "VALUES": [0, 1, 2, 3], "LABELS": ["free (rate)", "1/4", "1/8", "1/16"], "DEFAULT": 0, "LABEL": "sync", "COMPACT": true },
        { "NAME": "smooth", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "tween" },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" },
        { "NAME": "trig", "TYPE": "event", "DEFAULT": false, "LABEL": "sample ▸" }
      ]
    }*/`,
    curated: { rate: [1, 12], sync: [0, 0], smooth: [0, 0.6], mix: [0.7, 1] }
  },
  // ── Field Store : a key-gated store that never fades (engine/fieldStore.ts) ──
  {
    id: 'node-fieldstore',
    name: 'Field Store',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Field Store : a key-gated store that never fades. One low-resolution store (64 to 512 square, stretched over the frame : wide pixels on a 16:9 picture) holds a copy of the picture. Live video is written into it ONLY where a 1-bit KEY lets it through (brightness, edges, motion, a sidechain layer's brightness, the layer's transparency, or none), on a capture CLOCK (every frame, every N frames, bursts, on the beat, or only on grab ▸), and nothing in it ever decays : a moving figure leaves HARD stamps of itself, not a soft trail. MODE picks what is written and what is shown. TRAIL : the keyed parts stamped, the live figure in front of its copies. COLOR TRAIL : the stamps in one flat ink that steps with every grab. GHOST : the stamps at half over the live picture. CATCH-UP : the whole frame grabbed, the keyed figure running ahead of it. MOSAIC : the store over the picture (live at store resolution, frozen where the key fails). REVEAL : the store alone, so what passes the key paints the picture in out of nothing. PROTECT : the keyed parts are never written and show what was there before (a figure vanishes). ACQUIRE : each cell written once, by the first thing through. SHOW overrides the display. DEPTH floors each channel to 2^bits levels. SLIDE moves the store's address (a velocity, wrapping around the edges), so stamps drift off in lattices. CLEAR ▸ crumbles the store away. SURVIVE SCENE CHANGES hands the store to the next scene's Field Store.",
      "CATEGORIES": ["FX", "Frame Store", "Time", "Feedback"],
      "INPUTS": [
        { "NAME": "mode", "TYPE": "long", "VALUES": [0, 1, 2, 3, 4, 5, 6, 7], "LABELS": ["trail", "color trail", "ghost", "catch-up", "mosaic", "reveal", "protect", "acquire"], "DEFAULT": 0, "LABEL": "mode" },
        { "NAME": "show", "TYPE": "long", "VALUES": [0, 1, 2, 3, 4, 5], "LABELS": ["by mode", "over", "under", "instead", "double", "inside"], "DEFAULT": 0, "LABEL": "show" },
        { "NAME": "key", "TYPE": "long", "VALUES": [0, 1, 2, 3, 4, 5], "LABELS": ["brightness", "edges", "motion", "sidechain", "transparency", "none (all)"], "DEFAULT": 0, "LABEL": "key" },
        { "NAME": "threshold", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "key level" },
        { "NAME": "invert", "TYPE": "bool", "DEFAULT": false, "LABEL": "invert key", "COMPACT": true },
        { "NAME": "clock", "TYPE": "long", "VALUES": [0, 1, 2, 3, 4, 5, 6, 7], "LABELS": ["every frame", "every N frames", "bursts", "every bar", "1/4", "1/8", "1/16", "hold (grab ▸)"], "DEFAULT": 1, "LABEL": "capture" },
        { "NAME": "every", "TYPE": "float", "MIN": 1.0, "MAX": 30.0, "DEFAULT": 5.0, "INTEGER": true, "LABEL": "N frames" },
        { "NAME": "grab", "TYPE": "event", "DEFAULT": false, "LABEL": "grab ▸" },
        { "NAME": "clear", "TYPE": "event", "DEFAULT": false, "LABEL": "clear ▸" },
        { "NAME": "size", "TYPE": "long", "VALUES": [0, 1, 2, 3], "LABELS": ["64 (huge blocks)", "128", "256", "512 (fine)"], "DEFAULT": 2, "LABEL": "store size" },
        { "NAME": "bits", "TYPE": "long", "VALUES": [2, 3, 4, 5, 6, 8], "LABELS": ["2 bits", "3 bits", "4 bits", "5 bits", "6 bits", "8 bits"], "DEFAULT": 4, "LABEL": "depth" },
        { "NAME": "slideX", "TYPE": "float", "MIN": -1.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "slide X" },
        { "NAME": "slideY", "TYPE": "float", "MIN": -1.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "slide Y" },
        { "NAME": "hue", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.08, "LABEL": "ink hue" },
        { "NAME": "drift", "TYPE": "float", "MIN": -0.5, "MAX": 0.5, "DEFAULT": 0.05, "LABEL": "ink step" },
        { "NAME": "keep", "TYPE": "bool", "DEFAULT": false, "LABEL": "survive scene changes", "COMPACT": true },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: {
      mode: [0, 7],
      show: [0, 0], // the mode's own display : a dice never splits the pair
      key: [0, 2], // brightness, edges, motion (sidechain and none need a hand)
      threshold: [0.3, 0.7],
      invert: [0, 0],
      clock: [0, 6], // never dice into hold : it would stop writing
      every: [2, 10],
      size: [1, 3],
      bits: [3, 6],
      slideX: [-0.3, 0.3],
      slideY: [-0.3, 0.3],
      hue: [0, 1],
      drift: [-0.15, 0.15],
      keep: [0, 0],
      mix: [0.8, 1]
    }
  },
  {
    id: 'node-codecmosh',
    name: 'Codec Mosh',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Codec Mosh : the real datamosh. The picture goes through an actual H.264 video encoder and decoder (the graphics card's own), and the stream between them is broken on purpose. At a cut (or mosh ▸) the new picture's keyframe is withheld : the new motion drags the OLD picture around, and only the blocks the encoder repaints let the new one through, until a clean keyframe comes back (refresh, clean ▸). BLOOM repeats each motion frame so the smear compounds; DROP loses some, so the next ones land on the wrong picture. MOTION FROM SIDECHAIN paints another layer's movement onto this one. BLOCKS is the size it is encoded at (the smaller, the bigger the blocks on screen), QUALITY starves or feeds it. It runs a few frames behind its input, and each Codec Mosh uses one of the graphics card's encoders.",
      "CATEGORIES": ["FX", "Codec", "Glitch"],
      "INPUTS": [
        { "NAME": "mosh", "TYPE": "event", "DEFAULT": false, "LABEL": "mosh ▸" },
        { "NAME": "clean", "TYPE": "event", "DEFAULT": false, "LABEL": "clean ▸" },
        { "NAME": "cuts", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "mosh on cuts" },
        { "NAME": "pulse", "TYPE": "float", "MIN": 0.0, "MAX": 8.0, "DEFAULT": 0.0, "LABEL": "mosh rate (Hz)" },
        { "NAME": "refresh", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.35, "LABEL": "refresh" },
        { "NAME": "bloom", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "bloom" },
        { "NAME": "drop", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "drop" },
        { "NAME": "quality", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.55, "LABEL": "quality" },
        { "NAME": "size", "TYPE": "long", "VALUES": [0, 1, 2, 3], "LABELS": ["fine", "medium", "coarse", "huge"], "DEFAULT": 1, "LABEL": "blocks" },
        { "NAME": "motionFrom", "TYPE": "bool", "DEFAULT": false, "LABEL": "motion from sidechain", "COMPACT": true },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    curated: { cuts: [0.3, 0.9], pulse: [0, 1], refresh: [0.1, 0.6], bloom: [0, 0.6], drop: [0, 0.3], quality: [0.25, 0.75], size: [0, 3], mix: [0.8, 1] }
  },
  {
    // Native (engine/drapeNode.ts) : a Verlet cloth printed with the picture, grabbed on
    // the preview (the mouse, a Body pinch), pushed by the wind, the sound, the Room.
    id: 'node-drape',
    name: 'Drape',
    category: 'FX',
    native: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Drape : whatever enters is printed on a sheet of cloth you can grab. Drag it on the preview (or pinch it with the Body page\'s pinch = click) and let it fall. HANG pins its top edge (a curtain, a banner), FLAG one side (in the wind), FLOAT none (a sheet drifting in the air, always coming back). The wind pushes on the folds and comes in gusts, the sound\'s hits poke it, the Room\'s people press into it where they stand. Printed on cloth, satin, plastic, chrome or holographic foil, its folds shaded; around it, nothing (BEHIND brings the picture back there).',
      CATEGORIES: ['FX', 'Distortion', 'Live'],
      INPUTS: [
        { NAME: 'inputImage', TYPE: 'image' },
        { NAME: 'mode', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['hang', 'flag', 'float'], DEFAULT: 0, LABEL: 'mode' },
        { NAME: 'size', TYPE: 'float', MIN: 0.3, MAX: 1.3, DEFAULT: 0.9, LABEL: 'size' },
        { NAME: 'crumple', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'crumple' },
        { NAME: 'gravity', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'gravity' },
        { NAME: 'wind', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'wind' },
        { NAME: 'gust', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'gusts' },
        { NAME: 'stiffness', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.7, LABEL: 'stiffness' },
        { NAME: 'damping', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'damping' },
        { NAME: 'grab', TYPE: 'float', MIN: 0.03, MAX: 0.5, DEFAULT: 0.15, LABEL: 'grab size' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sound pokes' },
        { NAME: 'people', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'people press' },
        { NAME: 'material', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['cloth', 'satin', 'plastic', 'chrome', 'foil'], DEFAULT: 0, LABEL: 'material' },
        { NAME: 'color', TYPE: 'color', DEFAULT: [0.08, 0.08, 0.09, 1], LABEL: 'cloth color' },
        { NAME: 'sheen', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'sheen' },
        { NAME: 'folds', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'fold shadow' },
        { NAME: 'rainbow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'foil rainbow' },
        { NAME: 'flakes', TYPE: 'float', MIN: 20, MAX: 400, DEFAULT: 220, LABEL: 'foil flakes' },
        { NAME: 'glint', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'foil glints' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'lightHeight', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.55, LABEL: 'light height' },
        { NAME: 'tilt', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.15, LABEL: 'view tilt' },
        { NAME: 'behind', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'behind' },
        { NAME: 'poke', TYPE: 'event', LABEL: 'poke' },
        { NAME: 'reset', TYPE: 'event', LABEL: 'reset' }
      ]
    })}*/`,
    curated: { mode: [0, 2], size: [0.7, 1.05], crumple: [0.1, 0.6], gravity: [0.3, 0.7], wind: [0.1, 0.6], gust: [0.3, 0.8], stiffness: [0.5, 0.9], damping: [0.15, 0.4], grab: [0.1, 0.25], audio: [0, 0.4], people: [0, 0], material: [0, 1], sheen: [0.3, 0.8], folds: [0.4, 0.8], lightAngle: [0, 6.2832], lightHeight: [0.35, 0.75], tilt: [-0.1, 0.35], behind: [0, 0], rainbow: [0, 0.6], flakes: [140, 320], glint: [0.2, 0.8] }
  },
  {
    // Native (engine/touchNode.ts) : a displacement field the hand pushes (the mouse,
    // every pinching hand, the Room's people, OSC, its own point), relaxed by a spring.
    id: 'node-touch',
    name: 'Touch',
    category: 'FX',
    native: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Touch : makes any picture touchable. Lay a hand on the preview (the mouse, or pinch with the Body page\'s pinch = click) and the picture answers : RINGS a shockwave bursting from the touch and traveling out (drag for a wake of rings), SPREAD pushed away from the hand, SWIRL twisted round it, DRAG carried along with it, LENS a lens under it, ATTRACT pulled in. FOLLOW is how closely the touch keeps up with the hand (low trails behind it, elastic), FADE how fast the picture comes back, SPRING whether it creeps back or wobbles like jelly, SOFT how wide the push spreads. FIRE does the mode\'s touch once at the center, the point or a random place (a pad, a modulator, an OSC message); SOUND HITS fire it on every onset (a shockwave on the kick). The Room\'s people push where they stand, BY ITSELF its own hand wanders through the picture; PRESS holds the point down (move it with a modulator). SHADE darkens what the push bunches up and lightens what it stretches. On the dome it works on the dome itself : rings stay round to the rim.',
      CATEGORIES: ['FX', 'Distortion', 'Live'],
      INPUTS: [
        { NAME: 'inputImage', TYPE: 'image' },
        { NAME: 'mode', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['rings', 'spread', 'swirl', 'drag', 'lens', 'attract'], DEFAULT: 3, LABEL: 'mode' },
        { NAME: 'size', TYPE: 'float', MIN: 0.02, MAX: 0.8, DEFAULT: 0.18, LABEL: 'size' },
        { NAME: 'strength', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'strength' },
        { NAME: 'follow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.75, LABEL: 'follow' },
        { NAME: 'fade', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'fade' },
        { NAME: 'spring', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'spring' },
        { NAME: 'soft', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'soft' },
        { NAME: 'speed', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.45, LABEL: 'ring speed' },
        { NAME: 'width', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'ring width' },
        { NAME: 'fire', TYPE: 'event', LABEL: 'fire' },
        { NAME: 'fireAt', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['center', 'the point', 'anywhere'], DEFAULT: 0, LABEL: 'fire at' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sound hits' },
        { NAME: 'people', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'people push' },
        { NAME: 'wander', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'by itself' },
        { NAME: 'press', TYPE: 'bool', DEFAULT: false, LABEL: 'press the point', COMPACT: true },
        { NAME: 'point', TYPE: 'point2D', MIN: [0, 0], MAX: [1, 1], DEFAULT: [0.5, 0.5], LABEL: 'point' },
        { NAME: 'shade', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'shade' },
        { NAME: 'split', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'color split' },
        { NAME: 'mix', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'mix' },
        { NAME: 'clear', TYPE: 'event', LABEL: 'clear' }
      ]
    })}*/`,
    curated: { mode: [0, 5], size: [0.1, 0.35], strength: [0.4, 0.8], follow: [0.5, 1], fade: [0.2, 0.6], spring: [0.1, 0.7], soft: [0.1, 0.5], speed: [0.3, 0.7], width: [0.2, 0.6], fireAt: [0, 2], audio: [0, 0], people: [0, 0], wander: [0.3, 0.8], press: [0, 0], shade: [0.15, 0.5], split: [0, 0.3], mix: [1, 1] }
  },
  {
    // Native (engine/rippleNode.ts) : a wave height field the picture is seen through;
    // rain, the sound's hits, the hand, the Room and the picture's own motion stir it.
    id: 'node-ripple',
    name: 'Ripple',
    category: 'FX',
    native: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Ripple : the picture seen through water. RAIN drops at random places, SOUND HITS drop a stone on every onset (on the kick), STONE drops one now at the center, the point or a random place, ITS OWN MOTION lets what changes in the picture stir the water, and the hand plays it (click : a stone, drag : a finger trailing through the water; or pinch with the Body page\'s pinch = click). The Room\'s people wade where they stand, BY ITSELF a finger of its own trails slowly through the water. HITS BY BAND splits the hits of the sound in three : the lows drop wide stones near the middle (or the point), the mids between, the highs small stones further out, BAND SPREAD how far each scatters from its place, BAND COLORS how much each ring carries the color of its band (LOW, MID, HIGH COLOR) as it travels. The rings travel at WAVE SPEED and die away by CALM; the frame\'s edges are the pool\'s walls (REFLECT) or a soft shore (ABSORB). REFRACTION is how much the water bends the picture, COLOR SPLIT how far its colors part, CREST LIGHT the matte light on the crests, WATER COLOR and DEPTH the tint in the troughs. On the dome the water lies on the dome itself and its rim is the wall : rings come back from all round.',
      CATEGORIES: ['FX', 'Distortion', 'Live'],
      INPUTS: [
        { NAME: 'inputImage', TYPE: 'image' },
        { NAME: 'rain', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'rain' },
        { NAME: 'dropSize', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'drop size' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sound hits' },
        { NAME: 'motion', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'its own motion' },
        { NAME: 'people', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'people wade' },
        { NAME: 'wander', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'by itself' },
        { NAME: 'stone', TYPE: 'event', LABEL: 'stone' },
        { NAME: 'stoneAt', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['center', 'the point', 'anywhere'], DEFAULT: 0, LABEL: 'stone at' },
        { NAME: 'follow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.8, LABEL: 'follow' },
        { NAME: 'press', TYPE: 'bool', DEFAULT: false, LABEL: 'press the point', COMPACT: true },
        { NAME: 'point', TYPE: 'point2D', MIN: [0, 0], MAX: [1, 1], DEFAULT: [0.5, 0.5], LABEL: 'point' },
        { NAME: 'speed', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'wave speed' },
        { NAME: 'calm', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'calm' },
        { NAME: 'edges', TYPE: 'long', VALUES: [0, 1], LABELS: ['reflect', 'absorb'], DEFAULT: 0, LABEL: 'edges' },
        { NAME: 'refract', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'refraction' },
        { NAME: 'split', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'color split' },
        { NAME: 'shade', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'crest light' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'tint', TYPE: 'color', DEFAULT: [0.55, 0.68, 0.72, 1], LABEL: 'water color' },
        { NAME: 'deep', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.1, LABEL: 'water depth' },
        { NAME: 'mix', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'mix' },
        { NAME: 'still', TYPE: 'event', LABEL: 'still' },
        { NAME: 'byBand', TYPE: 'bool', DEFAULT: false, LABEL: 'hits by band', COMPACT: true },
        { NAME: 'bandSpread', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'band spread' },
        { NAME: 'bandColor', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'band colors' },
        { NAME: 'lowColor', TYPE: 'color', DEFAULT: [0.95, 0.55, 0.25, 1], LABEL: 'low color' },
        { NAME: 'midColor', TYPE: 'color', DEFAULT: [0.45, 0.85, 0.6, 1], LABEL: 'mid color' },
        { NAME: 'highColor', TYPE: 'color', DEFAULT: [0.65, 0.7, 1, 1], LABEL: 'high color' }
      ]
    })}*/`,
    curated: { byBand: [0, 0], bandSpread: [0.2, 0.6], bandColor: [0.3, 0.7], rain: [0.1, 0.5], dropSize: [0.2, 0.6], audio: [0, 0], motion: [0, 0.5], people: [0, 0], wander: [0, 0.5], stoneAt: [0, 2], follow: [0.6, 1], press: [0, 0], speed: [0.25, 0.6], calm: [0.2, 0.55], edges: [0, 1], refract: [0.35, 0.75], split: [0, 0.35], shade: [0.2, 0.5], lightAngle: [0, 6.2832], deep: [0, 0.3], mix: [1, 1] }
  },
  {
    // Native (engine/slickNode.ts) : a crude oil thickness field spreading over the
    // picture; spills, the beat, the sound, a tide and coverage bring it, it drips and recedes.
    id: 'node-slick',
    name: 'Slick',
    category: 'FX',
    native: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Slick : crude oil spreading over the picture. Whatever plays is slowly covered by a black, heavy, viscous slick, with the petrol rainbow only at its thin edges. The oil SPILLS where you click on the preview (hold : it pours, drag : a trail; or pinch with the Body page\'s pinch = click), on the BEAT, on the sound\'s HITS, on the SPILL trigger (at the center, the point or anywhere), and SEEPS up by itself now and then. It SPREADS as a thick film : thick oil runs, a thin film hardly moves and its edge comes to rest; FINGERS lets lobes run ahead at the front, a slow CURRENT and the picture\'s own MOTION carry it, DRIPS lets thick oil run down in streaks. TIDE brings one big slick in from the edge you choose, as far as it says; COVERAGE draws the slick over that share of the picture, to ride a piece from clean to coated (lowered, what it brought ebbs away; spills stay). RECEDE evaporates it, the thin film first, leaving a STAIN; CLEAN wipes it. The look follows the thickness : a silvery sheen at the very edge, the rainbow (SHEEN), a dark metallic film, brown patches, then the crude itself (its COLOR), near-black and wet, its GLOSS lit from the light you set, the picture under it only as RELIEF. THICKNESS : how much of the slick reads as crude rather than sheen; OPACITY : how much the crude hides. On the dome the oil lies on the dome itself, round all the way down, and drips run outward to the rim.',
      CATEGORIES: ['FX', 'Organic', 'Live'],
      INPUTS: [
        { NAME: 'inputImage', TYPE: 'image' },
        { NAME: 'seep', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'seeps by itself' },
        { NAME: 'size', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.45, LABEL: 'spill size' },
        { NAME: 'beat', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['off', '1 beat', '2 beats', '1 bar', '2 bars', '4 bars'], DEFAULT: 0, LABEL: 'spill on the beat' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sound hits' },
        { NAME: 'spill', TYPE: 'event', LABEL: 'spill' },
        { NAME: 'spillAt', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['center', 'the point', 'anywhere'], DEFAULT: 2, LABEL: 'spill at' },
        { NAME: 'press', TYPE: 'bool', DEFAULT: false, LABEL: 'pour at the point', COMPACT: true },
        { NAME: 'point', TYPE: 'point2D', MIN: [0, 0], MAX: [1, 1], DEFAULT: [0.5, 0.5], LABEL: 'point' },
        { NAME: 'tide', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'tide' },
        { NAME: 'tideFrom', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['bottom', 'top', 'left', 'right', 'all round'], DEFAULT: 0, LABEL: 'tide from' },
        { NAME: 'coverage', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'coverage' },
        { NAME: 'spread', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'spread' },
        { NAME: 'fingers', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.55, LABEL: 'fingers' },
        { NAME: 'current', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.2, LABEL: 'current' },
        { NAME: 'motion', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'its own motion' },
        { NAME: 'drips', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'drips' },
        { NAME: 'recede', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'recede' },
        { NAME: 'clean', TYPE: 'event', LABEL: 'clean' },
        { NAME: 'thickness', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'thickness' },
        { NAME: 'opacity', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'opacity' },
        { NAME: 'sheen', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.7, LABEL: 'sheen' },
        { NAME: 'gloss', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.75, LABEL: 'gloss' },
        { NAME: 'relief', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'picture as relief' },
        { NAME: 'color', TYPE: 'color', DEFAULT: [0.035, 0.026, 0.02, 1], LABEL: 'crude color' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'lightHeight', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'light height' },
        { NAME: 'stain', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'stain' },
        { NAME: 'mix', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'mix' }
      ]
    })}*/`,
    curated: { seep: [0.2, 0.5], size: [0.3, 0.6], beat: [0, 0], audio: [0, 0], spillAt: [0, 2], press: [0, 0], tide: [0, 0], tideFrom: [0, 4], coverage: [0, 0], spread: [0.25, 0.6], fingers: [0.35, 0.8], current: [0.1, 0.4], motion: [0, 0.3], drips: [0, 0.5], recede: [0.2, 0.5], thickness: [0.4, 0.8], opacity: [0.85, 1], sheen: [0.5, 0.9], gloss: [0.55, 0.9], relief: [0.3, 0.7], lightAngle: [0, 6.2832], lightHeight: [0.3, 0.7], stain: [0.15, 0.45], mix: [1, 1] }
  },
  {
    // Native (engine/inflateNode.ts) : a jump flood turns the layer's shape into a height,
    // lit with Relief's materials.
    id: 'node-inflate',
    name: 'Inflate',
    category: 'FX',
    native: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Inflate : blows the layer up into volume. Its shape (its alpha, what is bright, or what is dark) gets a real height, rounded in from its edges, and that height is lit as clay, molded plastic, polished metal, chrome, soap film, glass or holographic foil (its RAINBOW : 0 is silver; its FLAKES and the GLINTS that fire as the light moves), live, whatever the layer is doing. CAVITY darkens the creases between swellings. A line of text, a logo or a silhouette comes out as liquid chrome. Pick a SIDECHAIN and the metal reflects that layer, the glass bends it.',
      CATEGORIES: ['FX', 'Stylize'],
      INPUTS: [
        { NAME: 'inputImage', TYPE: 'image' },
        { NAME: 'from', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['its alpha', 'what is bright', 'what is dark'], DEFAULT: 1, LABEL: 'shape from' },
        { NAME: 'threshold', TYPE: 'float', MIN: 0.02, MAX: 0.98, DEFAULT: 0.4, LABEL: 'threshold' },
        { NAME: 'puff', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'puff' },
        { NAME: 'round', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.85, LABEL: 'round' },
        { NAME: 'volume', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'volume' },
        { NAME: 'material', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6], LABELS: ['clay', 'plastic', 'metal', 'chrome', 'soap film', 'glass', 'foil'], DEFAULT: 3, LABEL: 'material' },
        { NAME: 'keep', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'keep colors' },
        { NAME: 'tint', TYPE: 'color', DEFAULT: [0.8, 0.82, 0.86, 1], LABEL: 'tint' },
        { NAME: 'gloss', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'gloss' },
        { NAME: 'film', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'oil film' },
        { NAME: 'filmThick', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'film thickness' },
        { NAME: 'shadow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'shadow' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'lightHeight', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.55, LABEL: 'light height' },
        { NAME: 'flow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'flowing' },
        { NAME: 'flowSpeed', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.3, LABEL: 'flow speed' },
        { NAME: 'bands', TYPE: 'float', MIN: 1, MAX: 12, DEFAULT: 3, LABEL: 'bands' },
        { NAME: 'split', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'color split' },
        { NAME: 'ripple', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'ripple' },
        { NAME: 'orbit', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.1, LABEL: 'light orbit' },
        { NAME: 'rainbow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'foil rainbow' },
        { NAME: 'flakes', TYPE: 'float', MIN: 20, MAX: 400, DEFAULT: 220, LABEL: 'foil flakes' },
        { NAME: 'glint', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'foil glints' },
        { NAME: 'cavity', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'cavity' },
        { NAME: 'dispersion', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'glass color split' },
        { NAME: 'rim', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'glass rim' },
        { NAME: 'mix', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'mix' }
      ]
    })}*/`,
    curated: { flow: [0, 1], flowSpeed: [-0.5, 0.5], bands: [1.5, 5], split: [0, 0.7], ripple: [0, 0.6], from: [1, 1], threshold: [0.25, 0.6], puff: [0.2, 0.6], round: [0.5, 1], volume: [0.35, 0.8], material: [0, 5], keep: [0.5, 1], gloss: [0.4, 0.9], film: [0, 0.5], filmThick: [0.1, 0.6], shadow: [0.3, 0.7], lightAngle: [0, 6.2832], lightHeight: [0.35, 0.75], orbit: [-0.2, 0.2], mix: [1, 1], rainbow: [0, 0.6], flakes: [140, 320], glint: [0.2, 0.8], cavity: [0, 0.6], dispersion: [0, 0.7], rim: [0, 0.6] }
  },
  {
    // Native (engine/silhouetteNode.ts) : the Silhouette source's looks on any
    // picture, its people found by the body model in a worker shared by every
    // Silhouette effect.
    id: 'node-silhouette',
    name: 'Silhouette',
    category: 'FX',
    native: true,
    source: `/*{
      "DESCRIPTION": "Silhouette : finds the people in whatever picture it is dropped on (a film, a camera layer, an NDI input) and cuts them out, the Silhouette source's looks on any picture. CUTOUT shows the picture where the people are and nothing elsewhere, MATTE white people on black (to key another layer, or feed a Matte node), SHADOW a flat colored figure, HOLE the picture with the people taken out. FILL (picked in the Inspector) puts another layer's picture where the people are, seen through a window shaped like them : CUTOUT the fill alone, HOLE the picture around and the fill inside, SHADOW the fill tinted by the shadow color; SHADE lays the figure's own light and shadow over it so the body stays readable (mute the fill layer to see it only in the people). PEOPLE is how many it looks for (up to 4, united), DETAIL the size the picture is read at, SMOOTH how the mask follows over time, THRESHOLD and SOFTNESS shape the edge, TRAIL leaves fading echoes, OVER lays the result over the picture. The body model runs beside the picture (up to 30 looks a second), so the mask trails a fast move by a few frames; HOLD TO THE MASK holds the picture back by that much instead, so the cut fits. On a frame with nobody it does nothing.",
      "CATEGORIES": ["FX", "Utility", "Key", "Live"],
      "INPUTS": [
        { "NAME": "mode", "TYPE": "long", "VALUES": [0, 1, 2, 3], "LABELS": ["cutout", "matte", "shadow", "hole"], "DEFAULT": 0, "LABEL": "mode" },
        { "NAME": "people", "TYPE": "long", "VALUES": [1, 2, 3, 4], "LABELS": ["1", "2", "3", "4"], "DEFAULT": 2, "LABEL": "people", "COMPACT": true },
        { "NAME": "detail", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["low", "normal", "high"], "DEFAULT": 1, "LABEL": "detail", "COMPACT": true },
        { "NAME": "smooth", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.25, "LABEL": "smooth" },
        { "NAME": "sync", "TYPE": "bool", "DEFAULT": false, "LABEL": "hold to the mask", "COMPACT": true },
        { "NAME": "threshold", "TYPE": "float", "MIN": 0.05, "MAX": 0.95, "DEFAULT": 0.5, "LABEL": "threshold" },
        { "NAME": "softness", "TYPE": "float", "MIN": 0.0, "MAX": 0.5, "DEFAULT": 0.08, "LABEL": "softness" },
        { "NAME": "color", "TYPE": "color", "DEFAULT": [0.95, 0.92, 0.85, 1.0], "LABEL": "shadow color" },
        { "NAME": "shade", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "shade" },
        { "NAME": "trail", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "trail" },
        { "NAME": "trailColor", "TYPE": "color", "DEFAULT": [1.0, 1.0, 1.0, 1.0], "LABEL": "trail color" },
        { "NAME": "over", "TYPE": "bool", "DEFAULT": false, "LABEL": "over the picture", "COMPACT": true },
        { "NAME": "mix", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" }
      ]
    }*/`,
    // the dice never touch the model's own settings (people, detail : a rebuild)
    curated: { people: [2, 2], detail: [1, 1], smooth: [0.1, 0.5], threshold: [0.4, 0.6], softness: [0.04, 0.2], shade: [0.3, 0.8], trail: [0, 0.6], mix: [0.8, 1] }
  }
]

// ── The Organic toolkit ───────────────────────────────────────────────
// Organic sources opt in with withOrganic(src) : the shared GLSL library
// (lib/organic.glsl : sine-free hashes, gradient noise with derivatives, exact
// Voronoi borders, blackbody colour) goes right after the ISF header, and the
// relief lighting (lib/organicRelief.glsl) at the shader's "// @og-relief" line,
// after it has defined og_height(uv). The header is untouched, so inputs,
// presets and the Inspector see the shader exactly as written.
function withOrganic(src: string): string {
  const end = src.indexOf('}*/')
  if (end < 0) return src
  const out = src.slice(0, end + 3) + '\n' + organicLib + src.slice(end + 3)
  return out.replace('// @og-relief', organicRelief)
}
// The CRT / VHS parasites (lib/analogParasites.glsl) shared by the Finalizer and
// the Grain FX, inserted at their "// @parasites" line (after hash21 / vnoise).
function withParasites(src: string): string {
  return src.replace('// @parasites', analogParasites)
}
// Relief + light angle, on every lit organic source (dice keep them tasteful).
const RELIEF_CURATED = { relief: [0.3, 0.8] as [number, number], lightAngle: [0, 6.2832] as [number, number] }

export const GENERATORS: IsfShader[] = [
  {
    id: 'drift-field',
    name: 'Drift Field',
    category: 'Generator',
    source: driftField,
    curated: {
      rate: [0.05, 0.4],
      scale: [1.2, 5],
      warp: [0.2, 1.0],
      steps: [3, 9],
      contrast: [0.9, 1.6],
      split: [0, 0.5],
      // A tilt, not a spin : the horizontal strata are the signature.
      angle: [-0.6, 0.6]
    }
  },
  {
    id: 'slabs',
    name: 'Slabs',
    category: 'Generator',
    source: slabs,
    curated: {
      rate: [0.1, 0.6],
      bands: [8, 48],
      density: [0.15, 0.6],
      jitter: [0.1, 0.7],
      drift: [0, 0.6],
      accent: [0, 0.5],
      chaos: [0, 0.2],
      nonlinear: [0, 0.7],
      audioScatter: [0, 0.5],
      audioLight: [0, 0.6]
    }
  },
  {
    // A ray-marched cloud at half resolution, repainted at full resolution in
    // thick oil (strokes along the forms, a mixed palette, impasto, canvas).
    id: 'cloud-study',
    name: 'Cloud Study',
    category: 'Generator',
    source: cloudStudy,
    curated: {
      coverage: [0.4, 0.7], scale: [0.6, 1.6], detail: [0.3, 0.8], drift: [-0.25, 0.25], evolve: [0.05, 0.35],
      horizon: [0.3, 0.9], sun: [-0.8, 0.8], sunHeight: [0.1, 0.6], glow: [0.2, 0.8], shadow: [0.4, 0.9],
      brush: [0.3, 0.8], mixing: [0.2, 0.7], impasto: [0.3, 0.8], canvas: [0.1, 0.45], audio: [0, 0]
    }
  },
  {
    // Paint laid thick on the film, a new painting per drawing, then lit
    // through or off its surface; a drag moves the light.
    id: 'thick-paint',
    name: 'Thick Paint',
    category: 'Generator',
    source: thickPaint,
    pointer: { x: 'lightX', y: 'lightY', drag: true, hint: 'click or drag : move the light' },
    curated: {
      rate: [3, 10], melt: [0, 0.6], strokes: [4, 10], size: [0.3, 0.8], thickness: [0.4, 0.9], bristles: [0.3, 0.9],
      knife: [0, 0.6], mixing: [0.1, 0.6], swirl: [0, 0.4], stars: [0, 0.3], glyphs: [0, 0], lightX: [0.2, 0.8], lightY: [0.4, 0.9],
      wander: [0, 0.5], gloss: [0.2, 0.8], under: [0.1, 0.6], magnify: [1, 1.5], flicker: [0.1, 0.5], audio: [0, 0], seed: [0, 1]
    }
  },
  {
    // Marks gouged into the emulsion with a fingernail, spit-softened; they
    // gather round the hand, which a drag on the preview moves.
    id: 'fingernail',
    name: 'Fingernail',
    category: 'Generator',
    source: fingernail,
    pointer: { x: 'handX', y: 'handY', drag: true, hint: 'click or drag : where the fingernail works' },
    curated: {
      rate: [6, 18], marks: [5, 16], span: [0.25, 0.7], width: [0.25, 0.75], curve: [0.2, 0.7], spread: [0.3, 0.8],
      direction: [0, 0.6], wet: [0.2, 0.8], chips: [0.1, 0.6], keep: [0, 0.5], grain: [0.2, 0.6], drift: [0.1, 0.6],
      handX: [0.3, 0.7], handY: [0.3, 0.7], audio: [0, 0], seed: [0, 1]
    }
  },
  {
    // Out-of-focus dots of light swelling and shrinking toward the frame's edges;
    // they can take the colors of a SIDECHAIN layer's highlights.
    id: 'light-dots',
    name: 'Light Dots',
    category: 'Generator',
    source: lightDots,
    curated: {
      dots: [0.3, 0.8], edge: [0.4, 0.9], size: [0.1, 0.24], sizes: [0.3, 0.9], swell: [0.4, 0.9], life: [0.3, 0.8], drift: [0, 0.4],
      speed: [0.5, 1.5], distort: [0, 0.35], focus: [0.6, 1], rim: [0.3, 0.9], fringe: [0.2, 0.8], rings: [0, 0.5], glow: [0.1, 0.5], brightness: [0.8, 1.2],
      behind: [0, 0], audio: [0, 0], seed: [0, 1]
    }
  },
  {
    // Native (engine/ScratchWordsSource.ts) : the slot's words laid out on a 2D
    // canvas once a drawing, every letter a little off its place, then scratched
    // into the film by one pass. Its words ride on the slot's text, like Text's.
    id: 'gen-scratchwords',
    name: 'Scratched Words',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Scratched Words : your words scratched into the film with a pin, written again on every drawing so the letters boil. Type them in the text box (\n for a new line). SHOW : all at once, a line, a word, or written letter by letter. PLACE : in the middle, scattered, or down the strip. The scratch goes through the stock\'s colored layers as deep as DEPTH says (yellow, cyan, then clear light), with a soft halo, and breaks where the pin skipped. GROUND : black leader, clear film (the letters print dark), dye painted on the film, or a SIDECHAIN layer\'s picture.',
      CATEGORIES: ['Generator', 'Painterly'],
      INPUTS: [
        { NAME: 'rate', TYPE: 'float', MIN: 0.25, MAX: 24, DEFAULT: 8, LABEL: 'drawings / s' },
        { NAME: 'show', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['all', 'a line', 'a word', 'letter by letter'], DEFAULT: 0, LABEL: 'show' },
        { NAME: 'place', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['middle', 'scattered', 'down the strip'], DEFAULT: 0, LABEL: 'place' },
        { NAME: 'size', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'size' },
        { NAME: 'hand', TYPE: 'long', VALUES: [0, 1], LABELS: ['plain', 'serif'], DEFAULT: 0, LABEL: 'letters' },
        { NAME: 'nail', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'pin width' },
        { NAME: 'jitter', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'boil' },
        { NAME: 'lean', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.15, LABEL: 'lean' },
        { NAME: 'tremble', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'hand shake' },
        { NAME: 'breaks', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'breaks' },
        { NAME: 'depth', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.8, LABEL: 'depth' },
        { NAME: 'glow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'halo' },
        { NAME: 'ground', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['black leader', 'clear film', 'painted dye', 'the picture'], DEFAULT: 0, LABEL: 'ground' },
        { NAME: 'cover', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'dye / darkening' },
        { NAME: 'dye', TYPE: 'color', DEFAULT: [0.75, 0.2, 0.12, 1], LABEL: 'dye color' },
        { NAME: 'light', TYPE: 'color', DEFAULT: [0.95, 0.93, 0.88, 1], LABEL: 'light' },
        { NAME: 'flicker', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'flicker' },
        { NAME: 'grain', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'grain' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sound redraws' },
        { NAME: 'seed', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'seed' }
      ]
    })}*/`,
    // The words, how they come and the ground are the player's : never dealt.
    curated: {
      rate: [4, 14], size: [0.3, 0.7], nail: [0.05, 0.45], jitter: [0.15, 0.6], lean: [-0.3, 0.4], tremble: [0.1, 0.5],
      breaks: [0.1, 0.6], depth: [0.3, 1], glow: [0.2, 0.8], cover: [0.3, 0.8], flicker: [0.1, 0.6], grain: [0.2, 0.6], audio: [0, 0], seed: [0, 1]
    }
  },
  {
    // One billowing mass of cloud, ray-marched at half resolution and lit in
    // two temperatures, repainted at full resolution in oil strokes.
    id: 'oil-cloud',
    name: 'Oil Cloud',
    category: 'Generator',
    source: oilCloud,
    curated: {
      grow: [0.35, 0.85], density: [0.45, 0.9], density2: [0.25, 0.8], rotation: [-0.25, 0.25], zoom: [0.3, 0.7],
      light: [-0.8, 0.8], evolve: [0.05, 0.35], swirl: [0.2, 0.8], brush: [0.15, 0.55], mixing: [0.3, 0.8],
      impasto: [0.3, 0.7], audio: [0, 0]
    }
  },
  {
    // The quantum vacuum : a foam of zero-point waves, virtual pairs living
    // their short loops, two Casimir plates to bring in (written from the physics).
    id: 'gen-fluctuations',
    name: 'Fluctuations',
    category: 'Generator',
    source: fluctuations,
    // the dice keep the plates out and the sound off (both by hand), the gap and
    // the angle where the plates read, the lifetime and the speed calm
    curated: {
      energy: [0.3, 0.75], scale: [0.25, 0.75], uncertainty: [0, 0.8], speed: [0.3, 1.1], pairs: [0.2, 0.65],
      lifetime: [0.6, 1.6], plates: [0, 0], gap: [0.15, 0.4], angle: [0, 3.1416], pull: [0, 0], glow: [0.05, 0.45],
      depth: [0.3, 0.8], audio: [0, 0]
    }
  },
  {
    id: 'contour',
    name: 'Contour',
    category: 'Generator',
    source: contour,
    curated: {
      rate: [0.03, 0.3],
      scale: [1, 5],
      levels: [5, 20],
      width: [0.05, 0.3],
      warp: [0.15, 1.1],
      fill: [0, 0.5],
      major: [0, 10],
      audioSwell: [0, 0.5]
    }
  },
  {
    id: 'grid-drift',
    name: 'Grid Drift',
    category: 'Generator',
    source: gridDrift,
    curated: {
      audioScatter: [0, 0.5],
      cells: [5, 24],
      rate: [0.05, 0.4],
      breathe: [0.1, 0.7],
      slip: [0.05, 0.6],
      lineW: [0.02, 0.12],
      density: [0, 0.35]
    }
  },
  {
    // Ten Print : the one-line maze program as a generator (diagonals or
    // quarter-circle arcs). Reseed is an EVENT (bind M to fire it from an audio
    // modulator : the re-deal-on-transient gesture); audioScatter rides the
    // shared audio texture per cell.
    id: 'ten-print',
    name: 'Ten Print',
    category: 'Generator',
    source: tenPrint,
    curated: {
      cells: [10, 44],
      thickness: [0.05, 0.28],
      bias: [0.3, 0.7],
      flip: [0, 2.5],
      audioScatter: [0, 0.6],
      accent: [0, 0.4],
      style: [0, 1]
    }
  },
  {
    id: 'particle-drift',
    name: 'Particle Drift',
    category: 'Generator',
    source: particleDrift,
    curated: {
      count: [6, 28],
      speed: [0.1, 1.2],
      flow: [0, 6.2832],
      size: [0.04, 0.2],
      trail: [0.1, 1.6],
      jitter: [0.2, 0.9],
      vary: [0.3, 0.9],
      fade: [0, 0.8],
      density: [0.35, 1],
      audioPulse: [0, 0.6],
      // low : the dice mostly keep round points, sometimes a soft wobble
      irregular: [0, 0.4],
      evolve: [0, 0.4]
    }
  },
  {
    id: 'interference',
    name: 'Interference',
    category: 'Generator',
    source: interference,
    // detune + skew stay small : big values tip into op-art vibration.
    curated: {
      freq: [15, 80],
      detune: [0.005, 0.08],
      angle: [0, 6.2832],
      skew: [0.03, 0.4],
      rate: [0.03, 0.4],
      contrast: [0.9, 2.2]
    }
  },
  {
    id: 'column-scan',
    name: 'Column Scan',
    category: 'Generator',
    source: columnScan,
    curated: {
      lines: [20, 80],
      amp: [0.015, 0.1],
      scale: [1, 5],
      rate: [0.05, 0.5],
      width: [0.06, 0.35],
      audio: [0, 0.5]
    }
  },
  {
    id: 'ash',
    name: 'Ash',
    category: 'Generator',
    source: ash,
    curated: {
      count: [10, 45],
      speed: [0.05, 0.8],
      physics: [0, 0.85],
      size: [0.04, 0.2],
      wander: [0.15, 0.8],
      flicker: [0.1, 0.7],
      accent: [0.05, 0.6],
      audioScatter: [0, 0.5],
      // low : the dice mostly keep round flecks, sometimes a soft wobble
      irregular: [0, 0.4],
      evolve: [0, 0.4]
    }
  },
  {
    id: 'murmuration',
    name: 'Murmuration',
    category: 'Generator',
    source: murmuration,
    curated: { count: [14, 45], speed: [0.2, 1.5], cohesion: [0.4, 0.95], size: [0.04, 0.15], stretch: [0.2, 1.1], heading: [0, 6.2832], veer: [0, 0.8], audioScatter: [0, 0.5] }
  },
  {
    id: 'filaments',
    name: 'Filaments',
    category: 'Generator',
    source: filaments,
    curated: { strands: [6, 28], rate: [0.1, 1], sway: [0.2, 0.8], width: [0.08, 0.4], lean: [-0.5, 0.5], audioScatter: [0, 0.5], audioSway: [0, 0.6] }
  },
  {
    id: 'erosion',
    name: 'Erosion',
    category: 'Generator',
    source: withOrganic(erosion),
    curated: { rate: [0.05, 1], scale: [1.5, 5], streaks: [2, 9], carve: [0.3, 0.9], sediment: [0.15, 0.6], ...RELIEF_CURATED }
  },
  {
    id: 'membrane',
    name: 'Membrane',
    category: 'Generator',
    source: withOrganic(membrane),
    curated: { rate: [0.05, 0.6], mass: [0.3, 0.65], warp: [0.3, 1.2], softness: [0.04, 0.3], veins: [0.1, 0.7], ...RELIEF_CURATED }
  },
  {
    // Native (engine/MyceliumSource.ts) : a colony that grows from hyphal tips.
    // Same id and inputs as the ISF version it replaces (sessions keep).
    id: 'mycelium',
    name: 'Mycelium',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Mycelium : a fungal colony that really grows. Hyphal tips run out from a few spores, branching, bending toward fresh ground and fusing into the network where they meet it; the threads use up the ground around them, so the colony advances as a front over a patchy soil and stalls when it has eaten it, then slowly dissolves and a new colony starts elsewhere. RATE paces the growth and the life cycle, SCALE how fine the network (higher = finer), WIDTH the threads, DENSITY how much it branches (and how many spores), FRONT how much brighter the young growing edge is than the old threads. RELIEF raises the threads off the ground under one low raking light at LIGHT ANGLE. REGROW ▸ starts a new colony now.',
      CATEGORIES: ['Generator', 'Organic'],
      INPUTS: [
        { NAME: 'rate', TYPE: 'float', MIN: 0, MAX: 20, DEFAULT: 0.25, LABEL: 'rate' },
        { NAME: 'scale', TYPE: 'float', MIN: 1, MAX: 10, DEFAULT: 4, LABEL: 'scale' },
        { NAME: 'width', TYPE: 'float', MIN: 0.02, MAX: 0.5, DEFAULT: 0.12, LABEL: 'width' },
        { NAME: 'density', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'density' },
        { NAME: 'front', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'front' },
        { NAME: 'tint', TYPE: 'color', DEFAULT: [0.85, 0.82, 0.7, 1], LABEL: 'threads' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0.018, 0.016, 0.014, 1], LABEL: 'ground' },
        { NAME: 'relief', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'relief' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'reseed', TYPE: 'event', LABEL: 'regrow ▸' }
      ]
    })}*/`,
    curated: { rate: [0.1, 0.8], scale: [2.5, 8], width: [0.06, 0.3], density: [0.3, 0.85], front: [0.15, 0.7], ...RELIEF_CURATED }
  },
  {
    id: 'swell',
    name: 'Swell',
    category: 'Generator',
    source: withOrganic(swell),
    curated: { rate: [0.2, 1.4], scale: [2, 8], chop: [0.15, 0.8], direction: [0, 6.2832], spread: [0.15, 0.7], lightAngle: [0, 6.2832] }
  },
  {
    id: 'congeal',
    name: 'Congeal',
    category: 'Generator',
    source: congeal,
    curated: { rate: [0.15, 1.2], decay: [0.9, 0.99], warp: [0.15, 0.8], seed: [0.15, 0.6], scale: [1, 5], audioSeed: [0, 0.5] }
  },
  {
    id: 'slit-scan',
    name: 'Slit Scan',
    category: 'Generator',
    source: slitScan,
    curated: { rate: [0.2, 1.5], span: [3, 20], freq: [3, 20], bands: [3, 14] }
  },
  {
    id: 'ramps',
    name: 'Ramps',
    category: 'Generator',
    source: ramps,
    curated: { freq: [1, 6], steps: [1, 16], rate: [-0.8, 0.8], angle: [0, 6.2832] }
  },
  {
    id: 'noise',
    name: 'Noise',
    category: 'Generator',
    source: noise,
    // matte, never plasma : a dice keeps the contrast and the bands tasteful, never
    // the focus (blur is set by hand), the map, the key or the seamless repeat
    curated: {
      scale: [2, 14], octaves: [2, 6], rough: [0.35, 0.65], seed: [0, 1], contrast: [1, 2.6], level: [-0.25, 0.2],
      steps: [1, 6], focus: [0, 0], drift: [0.03, 0.4], angle: [0, 6.2832], evolve: [0.03, 0.3], glide: [0.3, 1]
    }
  },
  {
    id: 'rgb-osc',
    name: 'RGB Oscillators',
    category: 'Generator',
    source: rgbOsc,
    curated: { freq: [2, 20], spread: [0.05, 0.6], symmetry: [0, 1], angle: [0, 6.2832], rate: [0.05, 1.5], level: [0.5, 0.95], chroma: [0.4, 1], audioFM: [0, 0.5] }
  },
  {
    id: 'recurse',
    name: 'Recurse',
    category: 'Generator',
    source: recurse,
    curated: { iterations: [4, 9], scale: [0.68, 0.9], angle: [-0.9, 0.9], drift: [0.05, 0.35], driftAngle: [-3.1416, 3.1416], width: [0.02, 0.12], rate: [0.05, 1], audio: [0, 0.6] }
  },
  {
    id: 'shapes',
    name: 'Shapes',
    category: 'Generator',
    source: shapes,
    curated: { count: [1, 12], size: [0.2, 0.85], soft: [0.02, 0.3], rate: [0.05, 1.2], density: [0.45, 1], spin: [0, 1], audioScatter: [0, 0.5], invert: [0, 0] }
  },
  {
    id: 'op-art',
    name: 'Op-Art',
    category: 'Generator',
    source: opArt,
    curated: { scale: [8, 48], warp: [0.15, 0.8], rate: [0.05, 1.2], angle: [-1.6, 1.6], contrast: [0.5, 1], audio: [0, 0.5] }
  },
  {
    id: 'direct-marks',
    name: 'Direct Marks',
    category: 'Generator',
    source: directMarks,
    curated: { density: [8, 60], weight: [0.1, 0.42], gate: [0.35, 1], jitter: [0.1, 0.6], rate: [0.3, 4], angle: [0, 3.14], boil: [0, 0.5], fps: [6, 18], seed: [0, 1], audio: [0, 0.4] }
  },
  {
    // Machine-cut marks on a stepped clock, filmed rather than displayed. `flip` is the only control here that can strobe, so its
    // curated range stops well short of its legal max (the dice must never hand
    // anyone a seizure risk; the app's flash limiter is the second line).
    id: 'lowercase',
    name: 'Lowercase',
    category: 'Generator',
    source: lowercase,
    curated: {
      cells: [6, 40], density: [0.25, 0.8], split: [0.2, 1], rate: [1.5, 40],
      quant: [1, 16], gate: [0.6, 1], hold: [1, 10], jump: [0, 0.7], scroll: [0, 1],
      shear: [0, 0.35], flip: [0, 0.12], smear: [0, 0.5], halo: [0.05, 0.4],
      accentAmt: [0, 0.6], accentEvery: [3, 9], seed: [0, 1], audio: [0, 0.4],
      // the sidechain is a choice made with a layer in mind : never dealt
      side: [0, 0]
    }
  },
  {
    id: 'dye-field',
    name: 'Dye Field',
    category: 'Generator',
    source: withOrganic(dyeField),
    curated: { rate: [0.15, 1.5], scale: [2.5, 7], warp: [0.3, 0.9], pool: [0.2, 0.8], density: [0.35, 0.8], grain: [0.15, 0.6], relief: [0.15, 0.5], lightAngle: [0, 6.2832] }
  },
  {
    // Native (engine/ReactionSource.ts) : full-precision Gray-Scott on its own
    // float grid. Same inputs as the ISF version it replaces (sessions keep), plus
    // regrow; rate runs past the old 1.2 cap.
    id: 'reaction',
    name: 'Reaction',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        "Reaction : a Gray-Scott reaction-diffusion field. Two virtual chemicals react and diffuse, self-organizing into drifting spots, stripes, labyrinths and splitting 'critters'. FEED and KILL are the two exciters (small moves change the species), SEEDING keeps it alive with sparse new critters, SCALE sets the size of the pattern in the frame (the same at 1080p, 4K and on the dome), RATE how fast it lives (the same at any frame rate). Full-precision state on a seamless torus : zoom out and it tiles without a seam. RELIEF lights it as a surface (coral, brain coral, skin) under one low raking light at LIGHT ANGLE; 0 = the flat print. REGROW ▸ starts over from a fresh scatter. MODE multi-scale turing runs another simulation instead : several blur SCALES compete at every point (each a short-reach activator against a longer-reach inhibitor, INHIBITOR REACH times wider; SCALE RATIO apart; PATTERN SIZE is the largest), the one whose two averages differ least moves the value by its STEP, so patterns nest inside patterns and keep morphing (SEEDING keeps a whisper of noise in it). SYMMETRY turns it about the center (1 = none; FINE SYMMETRY gives the fine scales their own order); PALETTE : three colors (LOW, MIDDLE, the tint on top), height (gray, to feed a relief), two colors, contours, molten. A click or a drag pushes it up there (Shift : down), PUSH ▸ somewhere; AUDIO makes every step bigger with the loudness, BANDS TO SCALES lets each scale follow its band (lows the big ones).",
      CATEGORIES: ['Generator', 'Organic'],
      INPUTS: [
        { NAME: 'mode', TYPE: 'long', VALUES: [0, 1], LABELS: ['gray-scott', 'multi-scale turing'], DEFAULT: 0, LABEL: 'mode' },
        { NAME: 'feed', TYPE: 'float', MIN: 0.008, MAX: 0.09, DEFAULT: 0.037, LABEL: 'feed' },
        { NAME: 'kill', TYPE: 'float', MIN: 0.03, MAX: 0.07, DEFAULT: 0.06, LABEL: 'kill' },
        { NAME: 'rate', TYPE: 'float', MIN: 0.0, MAX: 3.0, DEFAULT: 1.0, LABEL: 'rate' },
        { NAME: 'scale', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.4, LABEL: 'pattern size' },
        { NAME: 'seed', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.3, LABEL: 'seeding' },
        { NAME: 'sharp', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.5, LABEL: 'sharpness' },
        { NAME: 'zoom', TYPE: 'float', MIN: 0.25, MAX: 4.0, DEFAULT: 1.0, LABEL: 'zoom' },
        { NAME: 'panX', TYPE: 'float', MIN: -1.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'pan x' },
        { NAME: 'panY', TYPE: 'float', MIN: -1.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'pan y' },
        { NAME: 'rotate', TYPE: 'float', MIN: -1.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'rotate' },
        { NAME: 'tint', TYPE: 'color', DEFAULT: [0.75, 0.78, 0.72, 1.0] },
        { NAME: 'relief', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.5, LABEL: 'relief' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0.0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'scales', TYPE: 'float', MIN: 2, MAX: 6, DEFAULT: 5, INTEGER: true, LABEL: 'scales' },
        { NAME: 'spread', TYPE: 'float', MIN: 1.3, MAX: 3, DEFAULT: 2, LABEL: 'scale ratio' },
        { NAME: 'inhibit', TYPE: 'float', MIN: 1.2, MAX: 4, DEFAULT: 2, LABEL: 'inhibitor reach' },
        { NAME: 'step', TYPE: 'float', MIN: 0.005, MAX: 0.12, DEFAULT: 0.04, LABEL: 'step' },
        { NAME: 'symmetry', TYPE: 'float', MIN: 1, MAX: 12, DEFAULT: 1, INTEGER: true, LABEL: 'symmetry' },
        { NAME: 'fineSymmetry', TYPE: 'float', MIN: 0, MAX: 12, DEFAULT: 0, INTEGER: true, LABEL: 'fine symmetry' },
        { NAME: 'palette', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['three colors', 'height', 'two colors', 'contours', 'molten'], DEFAULT: 0, LABEL: 'palette' },
        { NAME: 'color2', TYPE: 'color', DEFAULT: [0.77, 0.25, 0.35, 1.0], LABEL: 'middle' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0.055, 0.08, 0.17, 1.0], LABEL: 'low' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'audio' },
        { NAME: 'audioBands', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'bands to scales' },
        { NAME: 'reseed', TYPE: 'event', LABEL: 'regrow ▸' },
        { NAME: 'push', TYPE: 'event', LABEL: 'push ▸' }
      ]
    })}*/`,
    // The multi-scale mode is dealt too (its scales, symmetry and palette); its
    // listening is staging.
    curated: {
      mode: [0, 1], feed: [0.02, 0.06], kill: [0.045, 0.065], rate: [0.6, 1.2], scale: [0.2, 0.8], seed: [0.15, 0.6], sharp: [0.2, 0.8], zoom: [0.6, 2.2], panX: [-0.5, 0.5], panY: [-0.5, 0.5], rotate: [-0.5, 0.5], ...RELIEF_CURATED,
      scales: [3, 6], spread: [1.6, 2.6], inhibit: [1.6, 2.8], step: [0.02, 0.07], symmetry: [1, 9], fineSymmetry: [0, 6], palette: [0, 4], audio: [0, 0], audioBands: [0, 0]
    }
  },
  {
    id: 'colony',
    name: 'Colony',
    category: 'Generator',
    source: withOrganic(colony),
    // regrow-every stays off under the dice (a deliberate performance choice).
    curated: { growth: [0.2, 0.6], colonies: [0.2, 0.7], grain: [240, 480], bare: [0.2, 0.6], maturing: [0.3, 0.7], palette: [0, 0.6], cycle: [0, 0], ...RELIEF_CURATED }
  },
  {
    id: 'ground',
    name: 'Ground',
    category: 'Generator',
    source: withOrganic(ground),
    curated: { scale: [0.6, 1.8], drying: [-1, 1], wander: [0, 0.8], roughness: [0.2, 0.8], palette: [0, 0.8], ...RELIEF_CURATED }
  },
  {
    id: 'scan',
    name: 'Scan',
    category: 'Generator',
    source: withOrganic(scan),
    curated: { scale: [0.8, 3], tiling: [1, 1], drift: [0, 0.15], rotate: [-0.5, 0.5], weather: [0, 0.6], colour: [0.6, 1], ...RELIEF_CURATED }
  },
  {
    id: 'metamorph',
    name: 'Metamorph',
    category: 'Generator',
    source: metamorph,
    curated: { rate: [0.05, 0.35], size: [0.15, 0.45], wobble: [0.2, 0.8], complexity: [0.2, 0.8], drift: [0.2, 0.7], inner: [0.1, 0.6] }
  },
  {
    id: 'sync-osc',
    name: 'Sync Osc',
    category: 'Generator',
    source: syncOsc,
    // sync stays under 0.4 : above the middle the lines freeze (a still dice roll).
    curated: { freq: [3, 40], shape: [0, 1], sync: [0, 0.4], rate: [0.05, 1.5], angle: [0, 6.2832], audioFM: [0, 0.5] }
  },
  {
    id: 'differential',
    name: 'Differential',
    category: 'Generator',
    source: differential,
    curated: {
      count: [2, 6],
      ratio: [1.5, 3],
      rate: [0.1, 2],
      freq: [1.5, 8],
      thickness: [0.05, 0.3],
      lines: [3, 12],
      skew: [0.1, 0.7],
      angle: [0, 6.2832],
      audio: [0, 0.6]
    }
  },
  {
    id: 'solid-color',
    name: 'Solid Color',
    category: 'Generator',
    source: solidColor,
    curated: { angle: [0, 6.2832], midpoint: [0.3, 0.7], dither: [0.3, 0.7] }
  },
  {
    id: 'organic',
    name: 'Organic',
    category: 'Generator',
    source: withOrganic(organic),
    curated: {
      rate: [0.15, 1.1],
      scale: [1.2, 5],
      detail: [0.3, 0.9],
      flow: [0.25, 0.85],
      swirl: [0.2, 0.8],
      depth: [0.2, 0.8],
      embers: [0.2, 0.7],
      vary: [0, 0.7],
      contrast: [0.8, 1.5]
    }
  },
  {
    // Native Text generator (TextSource.ts) : typography as a source, glyphs
    // fillable by a sidechain layer (the convolution move). Header-only source:
    // the auto-UI/presets parse INPUTS; the engine runs the TS class. Font
    // VALUES/LABELS come from TEXT_FONTS in textFonts.ts.
    id: 'gen-text',
    name: 'Text',
    category: 'Generator',
    native: true,
    // Header generated from TEXT_FONTS so the picker always matches the
    // registry (and the bundled @font-face set) : one source of truth.
    source: `/*${JSON.stringify({
      DESCRIPTION:
        "Text : typography as a source. Type in the Inspector (\\n for a new line); pick a font, size, weight and letter-spacing; place it with angle and position. LINES shows every line at once, or one at a time stepped by NEXT LINE ▸ (lyric or word cues). CRAWL runs it like a ticker, DRIFT lets each letter wander, REVEAL types it on. A fill layer can show through the letters (they become a matte over that layer's picture) : no fill = solid color.",
      CATEGORIES: ['Generator'],
      INPUTS: [
        { NAME: 'font', TYPE: 'long', VALUES: TEXT_FONTS.map((_, i) => i), LABELS: TEXT_FONTS, DEFAULT: 1, LABEL: 'font' },
        { NAME: 'size', TYPE: 'float', MIN: 0.02, MAX: 1.0, DEFAULT: 0.25, LABEL: 'size' },
        { NAME: 'weight', TYPE: 'float', MIN: 100.0, MAX: 900.0, DEFAULT: 700.0, LABEL: 'weight' },
        { NAME: 'spacing', TYPE: 'float', MIN: -0.15, MAX: 0.8, DEFAULT: 0.0, LABEL: 'spacing' },
        { NAME: 'stretch', TYPE: 'float', MIN: 0.25, MAX: 4.0, DEFAULT: 1.0, LABEL: 'vertical stretch' },
        { NAME: 'angle', TYPE: 'float', MIN: -3.1416, MAX: 3.1416, DEFAULT: 0.0, LABEL: 'angle' },
        { NAME: 'posX', TYPE: 'float', MIN: -1.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'pos x' },
        { NAME: 'posY', TYPE: 'float', MIN: -1.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'pos y' },
        { NAME: 'scroll', TYPE: 'float', MIN: -1.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'crawl' },
        { NAME: 'fit', TYPE: 'bool', DEFAULT: false, LABEL: 'shrink to fit' },
        { NAME: 'drift', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'letter drift' },
        { NAME: 'reveal', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 1.0, LABEL: 'reveal' },
        { NAME: 'lines', TYPE: 'long', VALUES: [0, 1], LABELS: ['all', 'one at a time'], DEFAULT: 0, LABEL: 'lines' },
        { NAME: 'line', TYPE: 'event', LABEL: 'next line ▸' },
        { NAME: 'color', TYPE: 'color', DEFAULT: [1.0, 1.0, 1.0, 1.0] }
      ]
    })}*/`,
    curated: {
      size: [0.1, 0.5],
      weight: [300, 900],
      spacing: [0, 0.3],
      stretch: [0.7, 2.2],
      angle: [-0.6, 0.6],
      posX: [-0.4, 0.4],
      posY: [-0.4, 0.4],
      drift: [0, 0.4]
    }
  },
  {
    // Collage : the Autocutter's cut-up with a different FILM in every piece.
    // NATIVE (engine/CollageSource.ts) : it owns a pool of video decks and
    // composites them through the Autocutter's own partition, so the whole wall
    // is ONE layer and the usual rack / blend / finishing stack rides on top.
    // The folder lives on the slot (collageFolder / collagePool), not here.
    id: 'gen-collage',
    name: 'Collage',
    category: 'Generator',
    native: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        "Collage : a wall of films cut up like torn paper. Pick a folder in the Inspector and every piece of the cut-up plays a different clip, cover-cropped to its own shape, so portrait, landscape and 4K mix freely. feed switches between that folder and a selection of saved assemblages : with assemblages, every piece plays one of your little edits, cutting on its own. films is how many play at once, up to 100 (more cuts than films is fine : the extra pieces show the same film at another crop). window (hold) is 0 to play each whole film on a loop (no seeking at all, the smoothest setting), or a length in seconds to loop a short window of it instead. churn sets how many pieces switch film on their own fast clock, from all holding to every piece its own little montage. speed spread (vary) gives every piece its own playback speed around speed; freeze stops the whole wall on the current frame. deal re-deals the wall, auto deal (rate) does it on a clock, and crossfade (xfade) dissolves each deal into the next instead of snapping. shape picks the piece geometry : CUT-UP is recursive rectangles, MOSAIC is irregular polygon shards, TORN is ragged scraps of torn paper, tilted and piled over each other, SHAPED is rounded abstract cut-outs, piled the same way. stack lifts the pieces off the flat sheet into a pile : each one grows past its cut and lies at its own height, the higher ones over the lower with a shadow that lengthens with the drop. warp bends the pieces, each shape its own way and every piece a little differently : the cut-up bows and its pieces bulge, pinch or swirl their films, mosaic borders curve, torn scraps curl, shaped cut-outs swirl or bend into crescents. contour, curve length, torn paper and mask are the Autocutter's dials; contour mode chooses whether contour warps the film inside each piece (WARPED) or only frays the cut edges while the picture stays straight (NORMAL). The layer Speed and the global speed scale the whole wall, films and clocks alike.",
      CATEGORIES: ['Generator'],
      INPUTS: [
        { NAME: 'cuts', TYPE: 'float', MIN: 2.0, MAX: 64.0, DEFAULT: 12.0, LABEL: 'cuts', INTEGER: true },
        { NAME: 'shape', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['cut-up', 'mosaic', 'torn', 'shaped'], DEFAULT: 0, LABEL: 'shape' },
        { NAME: 'stack', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'stack' },
        { NAME: 'warp', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'warp' },
        { NAME: 'feed', TYPE: 'long', VALUES: [0, 1], LABELS: ['folder', 'assemblages'], DEFAULT: 0, LABEL: 'feed' },
        { NAME: 'films', TYPE: 'float', MIN: 1.0, MAX: 100.0, DEFAULT: 12.0, LABEL: 'films', INTEGER: true },
        { NAME: 'hold', TYPE: 'float', MIN: 0.0, MAX: 30.0, DEFAULT: 0.0, LABEL: 'window (s)' },
        { NAME: 'churn', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'churn' },
        { NAME: 'speed', TYPE: 'float', MIN: 0.1, MAX: 4.0, DEFAULT: 1.0, LABEL: 'speed' },
        { NAME: 'vary', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'speed spread' },
        { NAME: 'freeze', TYPE: 'bool', DEFAULT: false, LABEL: 'freeze' },
        { NAME: 'zoom', TYPE: 'float', MIN: 1.0, MAX: 3.0, DEFAULT: 1.05, LABEL: 'zoom' },
        { NAME: 'rotate', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'rotate' },
        { NAME: 'gap', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'seams' },
        { NAME: 'contour', TYPE: 'float', MIN: 0.0, MAX: 2.0, DEFAULT: 0.0, LABEL: 'contour' },
        { NAME: 'curve', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.3, LABEL: 'curve length' },
        { NAME: 'contourMode', TYPE: 'long', VALUES: [0, 1], LABELS: ['normal', 'warped'], DEFAULT: 1, LABEL: 'contour mode' },
        { NAME: 'torn', TYPE: 'float', MIN: 0.0, MAX: 2.0, DEFAULT: 0.0, LABEL: 'torn paper' },
        { NAME: 'mask', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'mask' },
        { NAME: 'fxFirst', TYPE: 'bool', DEFAULT: false, LABEL: 'FX before shapes' },
        { NAME: 'rate', TYPE: 'float', MIN: 0.0, MAX: 60.0, DEFAULT: 0.0, LABEL: 'auto deal (s)' },
        { NAME: 'xfade', TYPE: 'float', MIN: 0.0, MAX: 4.0, DEFAULT: 0.0, LABEL: 'crossfade (s)' },
        { NAME: 'deal', TYPE: 'event', LABEL: 'deal' }
      ]
    })}*/`,
    curated: {
      cuts: [4, 24],
      films: [4, 20],
      hold: [0, 10],
      churn: [0, 0.6],
      speed: [0.5, 1.6],
      vary: [0, 0.6],
      freeze: [0, 0], // never dice a stopped wall
      fxFirst: [0, 0], // a structural choice : yours, not the dice's
      zoom: [1, 1.4],
      rotate: [0, 0.35],
      stack: [0, 0.6],
      warp: [0, 0.5],
      gap: [0, 0.4],
      contour: [0.3, 1.5],
      curve: [0.1, 0.9],
      torn: [0.2, 1.4],
      mask: [0, 0.5],
      rate: [0, 20],
      xfade: [0, 1.5]
    }
  },
  {
    // Parametric : the audio-buffer→texture generator (the parametric
    // diegesis; a test-pattern raster). NATIVE (engine/ParametricSource.ts). Reads
    // the local audio bus's spectrum/waveform, the six OSC bands when only OSC
    // audio runs, a procedural signal when there is no audio.
    id: 'gen-parametric',
    name: 'Parametric',
    category: 'Generator',
    native: true,
    dice: true, // (a procedural signal without audio : needs nothing; measured 11-08)
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Parametric : a literal audio→image reading (a test-pattern raster). Draws the audio as a hard raster, a waveform trace, spectrum bars or a scrolling spectrogram, on a log frequency axis (bass left, treble right), or as a RING : the spectrum bent round a circle, bass at the bottom round to treble, each band a bar standing outward (RING RADIUS, RING THICKNESS, RING MIRROR for both halves bass to treble; SCAN SPEED turns it); on the dome it stays round, in the middle, above the horizon. Local audio input gives the real spectrum and wave; OSC audio gives its six bands; with no audio it runs a test signal. Abstract by design : a raster/waveform/spectrogram, never an oscilloscope.',
      CATEGORIES: ['Generator'],
      INPUTS: [
        { NAME: 'mode', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['raster', 'waveform', 'bars', 'spectrogram', 'ring'], DEFAULT: 0, LABEL: 'mode' },
        { NAME: 'gain', TYPE: 'float', MIN: 0.0, MAX: 4.0, DEFAULT: 1.2, LABEL: 'gain' },
        { NAME: 'scale', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.4, LABEL: 'scale (per mode)' },
        { NAME: 'scan', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.3, LABEL: 'scan speed' },
        { NAME: 'mono', TYPE: 'bool', DEFAULT: true, LABEL: 'mono (white)' },
        { NAME: 'color', TYPE: 'color', DEFAULT: [0.6, 0.85, 1.0, 1.0] },
        { NAME: 'radius', TYPE: 'float', MIN: 0.02, MAX: 0.4, DEFAULT: 0.2, LABEL: 'ring radius' },
        { NAME: 'thickness', TYPE: 'float', MIN: 0.02, MAX: 0.4, DEFAULT: 0.18, LABEL: 'ring thickness' },
        { NAME: 'mirror', TYPE: 'bool', DEFAULT: false, LABEL: 'ring mirror', COMPACT: true }
      ]
    })}*/`,
    curated: { gain: [0.6, 2.0], scale: [0.1, 0.8], scan: [0.1, 0.7], radius: [0.1, 0.26], thickness: [0.08, 0.2] }
  },
  {
    // Native neural cellular automaton (engine/NcaSource.ts) : a texture learnt
    // from a CC0 scan (tools/nca), grown from nothing, alive, healing.
    id: 'gen-nca',
    name: 'Grown',
    category: 'Generator',
    native: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Grown : a texture that grows itself. A neural cellular automaton trained on a real scan (lava, mossy rock, bark) : every cell of a grid runs the same tiny learned rule on its neighbors, and from an empty grid the texture of the photo emerges, stays alive (never frozen, never looping) and heals where it is damaged. CELLS sets how fine the grid (fewer = bigger features, softer), SPEED the steps per second, DAMAGE ▸ tears a hole that grows back, REGROW ▸ starts from nothing. Bind them to M or the audio for a texture that breathes with the sound.',
      CATEGORIES: ['Generator', 'Organic'],
      INPUTS: [
        { NAME: 'texture', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['lava', 'mossy rock', 'bark'], DEFAULT: 0, LABEL: 'texture' },
        { NAME: 'cells', TYPE: 'float', MIN: 64, MAX: 400, DEFAULT: 216, LABEL: 'cells' },
        { NAME: 'speed', TYPE: 'float', MIN: 0, MAX: 480, DEFAULT: 90, LABEL: 'speed (steps/s)' },
        { NAME: 'drift', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'drift' },
        { NAME: 'colour', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'saturation' },
        { NAME: 'bright', TYPE: 'float', MIN: 0.2, MAX: 1.5, DEFAULT: 1, LABEL: 'brightness' },
        { NAME: 'damage', TYPE: 'event', LABEL: 'damage ▸' },
        { NAME: 'reseed', TYPE: 'event', LABEL: 'regrow ▸' }
      ]
    })}*/`,
    curated: { cells: [140, 320], speed: [60, 160], drift: [0, 0], colour: [0.8, 1], bright: [0.9, 1.1] }
  },
  {
    // Native (engine/VeinsSource.ts) : Runions' space colonization.
    id: 'gen-veins',
    name: 'Veins',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        "Veins : leaf veins and roots grown by the model botanists use to reproduce real leaves (space colonization). A leaf blade grows from its margin and its fresh tissue releases growth signals; each signal pulls the nearest vein, veins branch toward fresh signals and a signal goes when a vein reaches it. OPEN leaves only branch (ginkgo, many ferns); CLOSED leaves reconnect into loops (most leaves); ROOTS grow down from a collar through the soil. The pipe model sets the widths : a vein carries all the veins it feeds, so the midrib is thick and the veinlets hair-thin. DENSITY sets the vein spacing (and the root collars), THICKNESS the widths, RATE the growth; when the leaf is grown it holds, fades and a new one grows (CYCLE), or REGROW ▸.",
      CATEGORIES: ['Generator', 'Organic'],
      INPUTS: [
        { NAME: 'kind', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['leaf, open', 'leaf, closed', 'roots'], DEFAULT: 1, LABEL: 'kind' },
        { NAME: 'density', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'density' },
        { NAME: 'thickness', TYPE: 'float', MIN: 0.2, MAX: 3, DEFAULT: 1, LABEL: 'thickness' },
        { NAME: 'rate', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 1, LABEL: 'rate' },
        { NAME: 'cycle', TYPE: 'bool', DEFAULT: true, LABEL: 'cycle' },
        { NAME: 'veinColor', TYPE: 'color', DEFAULT: [0.86, 0.9, 0.62, 1], LABEL: 'veins' },
        { NAME: 'blade', TYPE: 'color', DEFAULT: [0.12, 0.26, 0.1, 1], LABEL: 'blade' },
        { NAME: 'bladeAmt', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.7, LABEL: 'blade amount' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0.012, 0.014, 0.012, 1], LABEL: 'ground' },
        { NAME: 'relief', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'relief' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'reseed', TYPE: 'event', LABEL: 'regrow ▸' }
      ]
    })}*/`,
    curated: { density: [0.3, 0.75], thickness: [0.7, 1.6], rate: [0.7, 1.6], bladeAmt: [0.4, 0.9], ...RELIEF_CURATED }
  },
  {
    // Native (engine/PhysarumSource.ts) : Jones' Physarum agents.
    id: 'gen-physarum',
    name: 'Slime Mold',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        "Slime Mold : the transport network of Physarum polycephalum, grown live by hundreds of thousands of agents. Each senses the chemical trail ahead-left, ahead and ahead-right, turns toward the strongest, steps and lays more trail; the trail spreads and evaporates. From those rules alone the slime builds a living network of veins that thicken where traffic is heavy, prune where it isn't, and reroute when disturbed. SENSOR is how far ahead it smells (wider meshes), SENSOR ANGLE and TURN shape the veins (wide angles : cells and foam, narrow : long cords), DECAY and DIFFUSE how long the trail lasts and blurs, AGENTS how many. SHAPE seeds them scattered, as a disc (contracting into veins) or a ring. REGROW ▸ starts over.",
      CATEGORIES: ['Generator', 'Organic'],
      INPUTS: [
        { NAME: 'agents', TYPE: 'float', MIN: 0.05, MAX: 1, DEFAULT: 0.5, LABEL: 'agents' },
        { NAME: 'sensor', TYPE: 'float', MIN: 2, MAX: 40, DEFAULT: 9, LABEL: 'sensor' },
        { NAME: 'sensorAngle', TYPE: 'float', MIN: 5, MAX: 90, DEFAULT: 22.5, LABEL: 'sensor angle' },
        { NAME: 'turn', TYPE: 'float', MIN: 5, MAX: 90, DEFAULT: 45, LABEL: 'turn' },
        { NAME: 'speed', TYPE: 'float', MIN: 0.2, MAX: 3, DEFAULT: 1, LABEL: 'speed' },
        { NAME: 'wobble', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'wobble' },
        { NAME: 'deposit', TYPE: 'float', MIN: 0.05, MAX: 2, DEFAULT: 0.5, LABEL: 'deposit' },
        { NAME: 'decay', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'decay' },
        { NAME: 'diffuse', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'diffuse' },
        { NAME: 'rate', TYPE: 'float', MIN: 0, MAX: 3, DEFAULT: 1, LABEL: 'rate' },
        { NAME: 'scale', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'pattern size' },
        { NAME: 'zoom', TYPE: 'float', MIN: 0.25, MAX: 4, DEFAULT: 1, LABEL: 'zoom' },
        { NAME: 'shape', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['scattered', 'disc', 'ring'], DEFAULT: 0, LABEL: 'shape' },
        { NAME: 'tint', TYPE: 'color', DEFAULT: [0.95, 0.82, 0.32, 1], LABEL: 'slime' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0.012, 0.012, 0.01, 1], LABEL: 'ground' },
        { NAME: 'contrast', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'contrast' },
        { NAME: 'glow', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 0.5, LABEL: 'glow' },
        { NAME: 'relief', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'relief' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'reseed', TYPE: 'event', LABEL: 'regrow ▸' }
      ]
    })}*/`,
    curated: { agents: [0.3, 0.8], sensor: [5, 20], sensorAngle: [15, 60], turn: [15, 50], speed: [0.6, 1.6], wobble: [0, 0.4], deposit: [0.3, 1], decay: [0.2, 0.7], diffuse: [0.2, 0.8], rate: [0.7, 1.4], scale: [0.2, 0.7], zoom: [1, 1], contrast: [0.35, 0.75], glow: [0.2, 0.9], ...RELIEF_CURATED }
  },
  {
    // Native (engine/FluidSource.ts) : stable fluids on the GPU, ink / smoke / fire.
    id: 'gen-fluid',
    name: 'Fluid',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Fluid : a real fluid, solved live (stable fluids). INK : two inks dropped into still water, pushed by wandering nozzles, blooming, folding and threading the way ink does in a glass. SMOKE : hot plumes rising from vents on the floor, rolling into eddies and breaking into wisps as they cool. FIRE : the same hot gas burning, colored by its temperature (deep red to yellow-white), puffing as the hot column necks off, soot rising dark above. FLOW is how hard the sources push, SWIRL keeps the eddies spinning, BUOYANCY how hot gas lifts (ink sinks below 0), FADE how fast it clears, DETAIL the grid. STIR ▸ turns the water, CLEAR ▸ empties it.',
      CATEGORIES: ['Generator', 'Organic'],
      INPUTS: [
        { NAME: 'kind', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['ink', 'smoke', 'fire'], DEFAULT: 0, LABEL: 'kind' },
        { NAME: 'flow', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 0.6, LABEL: 'flow' },
        { NAME: 'sources', TYPE: 'float', MIN: 1, MAX: 6, DEFAULT: 2, LABEL: 'sources' },
        { NAME: 'size', TYPE: 'float', MIN: 0.2, MAX: 2.5, DEFAULT: 1, LABEL: 'source size' },
        { NAME: 'wander', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'wander' },
        { NAME: 'swirl', TYPE: 'float', MIN: 0, MAX: 1.5, DEFAULT: 0.5, LABEL: 'swirl' },
        { NAME: 'buoyancy', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.4, LABEL: 'buoyancy' },
        { NAME: 'viscosity', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.2, LABEL: 'viscosity' },
        { NAME: 'fade', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'fade' },
        { NAME: 'rate', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 1, LABEL: 'rate' },
        { NAME: 'detail', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'detail' },
        { NAME: 'colorA', TYPE: 'color', DEFAULT: [0.86, 0.9, 0.95, 1], LABEL: 'ink / smoke' },
        { NAME: 'colorB', TYPE: 'color', DEFAULT: [0.95, 0.45, 0.18, 1], LABEL: 'second ink' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0.015, 0.018, 0.024, 1], LABEL: 'ground' },
        { NAME: 'glow', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 1, LABEL: 'fire glow' },
        { NAME: 'relief', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'relief' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'stir', TYPE: 'event', LABEL: 'stir ▸' },
        { NAME: 'clear', TYPE: 'event', LABEL: 'clear ▸' }
      ]
    })}*/`,
    curated: { flow: [0.4, 1.2], sources: [1, 4], size: [0.6, 1.6], wander: [0.2, 0.9], swirl: [0.3, 1], buoyancy: [0.1, 0.8], viscosity: [0, 0.4], fade: [0.15, 0.6], rate: [0.7, 1.3], detail: [0.35, 0.65], glow: [0.8, 1.3], ...RELIEF_CURATED }
  },
  {
    // The body silhouette as a picture : the Body camera's segmentation mask,
    // drawn as a cutout, a matte, a shadow or a hole (engine/SilhouetteSource.ts).
    id: 'gen-silhouette',
    name: 'Silhouette',
    category: 'Generator',
    native: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Silhouette : the body in front of the Body camera, cut out of the room. CUTOUT shows the camera where the body is and nothing elsewhere (background removal), MATTE a white body on black (to key another layer, or feed a Matte node), SHADOW a flat colored silhouette, HOLE the room with the body taken out. THRESHOLD and SOFTNESS shape the edge, TRAIL leaves fading echoes of the body behind it. Needs the Body camera with Silhouette on; it never turns the camera on by itself.',
      CATEGORIES: ['Generator', 'Live'],
      INPUTS: [
        { NAME: 'mode', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['cutout', 'matte', 'shadow', 'hole'], DEFAULT: 0, LABEL: 'mode' },
        { NAME: 'threshold', TYPE: 'float', MIN: 0.05, MAX: 0.95, DEFAULT: 0.5, LABEL: 'threshold' },
        { NAME: 'softness', TYPE: 'float', MIN: 0.0, MAX: 0.5, DEFAULT: 0.08, LABEL: 'softness' },
        { NAME: 'trail', TYPE: 'float', MIN: 0.0, MAX: 1.0, DEFAULT: 0.0, LABEL: 'trail' },
        { NAME: 'color', TYPE: 'color', DEFAULT: [0.95, 0.92, 0.85, 1.0], LABEL: 'shadow color' },
        { NAME: 'trailColor', TYPE: 'color', DEFAULT: [1.0, 1.0, 1.0, 1.0], LABEL: 'trail color' },
        { NAME: 'fit', TYPE: 'long', VALUES: [0, 1], LABELS: ['cover', 'contain'], DEFAULT: 0, LABEL: 'fit' }
      ]
    })}*/`,
    curated: { threshold: [0.4, 0.6], softness: [0.04, 0.2], trail: [0, 0.6] }
  },
  {
    // Native (engine/LatticeSource.ts) : instanced capsules from gl_InstanceID, MAX
    // blended into a coverage map, laid over the ground in straight alpha.
    id: 'gen-lattice',
    name: 'Lattice',
    category: 'Generator',
    native: true,
    dice: true, // (needs nothing; 60 fps on its dice draws, measured 11-08)
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Lattice : a lattice of points in space, seen through a moving camera. FORM lays them on a PLANE (a floor of dots seen from above), fills a VOLUME with them (a room of stars), lines a TUNNEL with them (flown down forever), or spreads them over a SPHERE, a TORUS or a spiral GALAXY the camera circles (FLY turns those, HEIGHT is the distance). COUNT is how many per side, SIZE how big, VARY lets a few grow large and bright, JITTER loosens the grid into a scatter. TILT, TURN, HEIGHT and LENS frame the camera, FLY carries it forward, SPIN turns it. Where the camera looks, a WELL sinks the plane into a funnel (in a volume it pulls the points into a knot), over REACH; RIPPLE rings out from it (RINGS of them, travelling at PACE), SWELL heaves the surface, AUDIO lifts it with the spectrum (bass at the heart), SIDECHAIN with another layer’s brightness. STREAK draws each point as the trail of the camera’s motion, FOG fades the distance. IRREGULAR turns every point into a shape of its own (ink drops, seeds, pollen, torn paper, slivers), EVOLVE morphs and tumbles them. Never additive : overlapping dots never pile up into a glow.',
      CATEGORIES: ['Generator', 'Geometry'],
      INPUTS: [
        { NAME: 'form', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['plane', 'volume', 'tunnel', 'sphere', 'torus', 'galaxy'], DEFAULT: 0, LABEL: 'form' },
        { NAME: 'count', TYPE: 'float', MIN: 16, MAX: 256, DEFAULT: 200, LABEL: 'count' },
        { NAME: 'size', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'size' },
        { NAME: 'vary', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.2, LABEL: 'vary' },
        { NAME: 'jitter', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'jitter' },
        { NAME: 'irregular', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'irregular' },
        { NAME: 'evolve', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'evolve' },
        { NAME: 'tilt', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.45, LABEL: 'tilt' },
        { NAME: 'turn', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'turn' },
        { NAME: 'height', TYPE: 'float', MIN: 0.3, MAX: 30, DEFAULT: 10, LABEL: 'height' },
        { NAME: 'lens', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'lens' },
        { NAME: 'fly', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.15, LABEL: 'fly' },
        { NAME: 'spin', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'spin' },
        { NAME: 'well', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'well' },
        { NAME: 'reach', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'reach' },
        { NAME: 'ripple', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'ripple' },
        { NAME: 'rings', TYPE: 'float', MIN: 0.25, MAX: 12, DEFAULT: 3, LABEL: 'rings' },
        { NAME: 'pace', TYPE: 'float', MIN: -2, MAX: 2, DEFAULT: 0.3, LABEL: 'pace' },
        { NAME: 'swell', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'swell' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'audio' },
        { NAME: 'side', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sidechain' },
        { NAME: 'streak', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'streak' },
        { NAME: 'fog', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'fog' },
        { NAME: 'ink', TYPE: 'color', DEFAULT: [0.92, 0.94, 0.95, 1.0], LABEL: 'ink' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0.02, 0.02, 0.025, 1.0], LABEL: 'ground' }
      ]
    })}*/`,
    // The sidechain is a choice made with a layer in mind : never dealt.
    curated: {
      count: [90, 220], size: [0.15, 0.6], vary: [0, 0.6], jitter: [0, 0.35], tilt: [0.15, 0.7], turn: [-1, 1],
      height: [4, 18], lens: [0.35, 0.8], fly: [-0.3, 0.3], spin: [-0.08, 0.08], well: [0, 0.8], reach: [0.15, 0.6],
      ripple: [0, 0.6], rings: [1.5, 6], pace: [-0.6, 0.6], swell: [0, 0.5], audio: [0, 0.4], side: [0, 0],
      streak: [0, 0.4], fog: [0.2, 0.6], irregular: [0, 0.35], evolve: [0, 0.4]
    }
  },
  {
    // Native (engine/MarbleSource.ts, model engine/marbleModel.ts, stepped in
    // workers/marbleWorker.ts) : drops as outlines, stencil-filled flat.
    // Painterly : paint floated on water and laid on paper, a painted matter.
    id: 'gen-marble',
    name: 'Marbling',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Marbling : drops of paint on water, flat colors with crisp edges. Each drop pushes the paint already there into rings and lobes around it, and the more paint on the water, the smaller each new drop spreads (CROWDING). EVOLVE carries it all on slow currents (CURRENTS is their size), with a slow COMB raked across now and then (its SPACING and ANGLE) and a SWIRL drifting over the water : at 0 the water is still and the picture holds. AUTO drops land by themselves (a rate, or on the beat with SYNC), AUDIO drops them on the sound’s onsets, DROP SIZE and SIZE SPREAD shape them, SPREAD TIME is how long one takes to open. Past the POINTS BUDGET the oldest drops dissolve into the water, so it runs for hours. Six colors and the WATER (its alpha lets the layers below through), taken in turn or at random. Click the preview to play on it (CLICK TOOL) : a drop, hold to pour, drag for a trail; a stylus or a comb; a swirl. What you do by hand is kept in the session.',
      CATEGORIES: ['Generator', 'Painterly'],
      INPUTS: [
        { NAME: 'evolve', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'evolve' },
        { NAME: 'currents', TYPE: 'float', MIN: 0.3, MAX: 3, DEFAULT: 1, LABEL: 'currents' },
        { NAME: 'comb', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'comb' },
        { NAME: 'spacing', TYPE: 'float', MIN: 0.02, MAX: 0.3, DEFAULT: 0.08, LABEL: 'comb spacing' },
        { NAME: 'angle', TYPE: 'float', MIN: -1.5708, MAX: 1.5708, DEFAULT: 0, LABEL: 'comb angle' },
        { NAME: 'swirl', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.2, LABEL: 'swirl' },
        { NAME: 'auto', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 0.5, LABEL: 'auto drops' },
        { NAME: 'sync', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['free', '1/4', '1/2', 'beat', '2 beats', 'bar'], DEFAULT: 0, LABEL: 'sync' },
        { NAME: 'size', TYPE: 'float', MIN: 0.05, MAX: 1, DEFAULT: 0.45, LABEL: 'drop size' },
        { NAME: 'vary', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'size spread' },
        { NAME: 'crowding', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'crowding' },
        { NAME: 'spreadTime', TYPE: 'float', MIN: 0.1, MAX: 3, DEFAULT: 0.6, LABEL: 'spread time' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'audio' },
        { NAME: 'budget', TYPE: 'float', MIN: 10, MAX: 150, DEFAULT: 60, LABEL: 'points budget' },
        { NAME: 'color1', TYPE: 'color', DEFAULT: [0.12, 0.17, 0.37, 1], LABEL: 'color 1' },
        { NAME: 'color2', TYPE: 'color', DEFAULT: [0.82, 0.58, 0.2, 1], LABEL: 'color 2' },
        { NAME: 'color3', TYPE: 'color', DEFAULT: [0.72, 0.27, 0.36, 1], LABEL: 'color 3' },
        { NAME: 'color4', TYPE: 'color', DEFAULT: [0.94, 0.9, 0.81, 1], LABEL: 'color 4' },
        { NAME: 'color5', TYPE: 'color', DEFAULT: [0.1, 0.1, 0.11, 1], LABEL: 'color 5' },
        { NAME: 'color6', TYPE: 'color', DEFAULT: [0.37, 0.43, 0.28, 1], LABEL: 'color 6' },
        { NAME: 'water', TYPE: 'color', DEFAULT: [0.95, 0.94, 0.91, 1], LABEL: 'water' },
        { NAME: 'count', TYPE: 'long', VALUES: [2, 3, 4, 5, 6], LABELS: ['2', '3', '4', '5', '6'], DEFAULT: 6, LABEL: 'colors' },
        { NAME: 'order', TYPE: 'long', VALUES: [0, 1], LABELS: ['in turn', 'random'], DEFAULT: 0, LABEL: 'order' },
        { NAME: 'tool', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['drops', 'comb', 'swirl'], DEFAULT: 0, LABEL: 'click tool' },
        { NAME: 'sprinkleN', TYPE: 'float', MIN: 4, MAX: 64, DEFAULT: 24, LABEL: 'sprinkle count' },
        { NAME: 'drop', TYPE: 'event', LABEL: 'drop ▸' },
        { NAME: 'sprinkle', TYPE: 'event', LABEL: 'sprinkle ▸' },
        { NAME: 'clear', TYPE: 'event', LABEL: 'clear ▸' }
      ]
    })}*/`,
    // The points budget is the machine's, the click tool and the beat sync are
    // staging : never dealt. The palette rolls through its presets, not the dice.
    curated: {
      evolve: [0.15, 0.6], currents: [0.6, 1.8], comb: [0, 0.5], spacing: [0.04, 0.14], angle: [-1.5708, 1.5708], swirl: [0, 0.5],
      auto: [0.25, 1.4], sync: [0, 0], size: [0.25, 0.7], vary: [0.2, 0.7], crowding: [0.4, 0.9], spreadTime: [0.35, 1.2],
      audio: [0, 0.4], budget: [60, 60], count: [4, 6], order: [0, 1], tool: [0, 0], sprinkleN: [16, 40]
    }
  },
  {
    // Native (engine/AutomataSource.ts + automataGlyph.ts) : a page of an unknown
    // script. Each glyph a mirrored cellular-automaton body with circuit traces,
    // written on the processor, smoothed and cut sharp on the GPU at any size.
    id: 'gen-automata',
    name: 'Automata',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        "Automata : a page of an unknown script. Every glyph is a cellular automaton grown from a random seed and smoothed a few steps (a dead cell is born with BIRTH live neighbours, a live one survives with SURVIVAL), then mirrored by its SYMMETRY, so it reads like an insect, a rune, a letter. Thin circuit TRACES grow out of its edge, bending by 45 or 90 degrees, in parallel bundles, ending in round pads; some glyphs get a FRAME. New glyphs come by the RATE or the beat, on the sound's hits, a click on a glyph, or NEW PAGE, each MORPHING from the last : a melt, travelling dots, a scan, a regrowth. VARY makes every glyph its own (or a gradient down the rows or across the columns). SIDECHAIN : another layer's brightness sets how bold each glyph stands. SCRIPT is the seed : the same script and settings write the same page.",
      CATEGORIES: ['Generator', 'Geometry'],
      INPUTS: [
        { NAME: 'cols', TYPE: 'float', MIN: 1, MAX: 12, DEFAULT: 7, INTEGER: true, LABEL: 'columns' },
        { NAME: 'rows', TYPE: 'float', MIN: 1, MAX: 8, DEFAULT: 4, INTEGER: true, LABEL: 'rows' },
        { NAME: 'layout', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['page', 'page + history', 'big + page'], DEFAULT: 0, LABEL: 'layout' },
        { NAME: 'spacing', TYPE: 'float', MIN: 0, MAX: 0.7, DEFAULT: 0.18, LABEL: 'spacing' },
        { NAME: 'stretch', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'fill the cell' },
        { NAME: 'symmetry', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6], LABELS: ['none', 'mirror', 'mirror up-down', 'four-way mirror', 'half turn', 'quarter turns', 'mixed'], DEFAULT: 6, LABEL: 'symmetry' },
        { NAME: 'detail', TYPE: 'float', MIN: 16, MAX: 64, DEFAULT: 52, INTEGER: true, LABEL: 'cells across' },
        { NAME: 'density', TYPE: 'float', MIN: 0.2, MAX: 0.8, DEFAULT: 0.5, LABEL: 'density' },
        { NAME: 'birth', TYPE: 'float', MIN: 1, MAX: 8, DEFAULT: 5, INTEGER: true, LABEL: 'birth' },
        { NAME: 'survive', TYPE: 'float', MIN: 1, MAX: 8, DEFAULT: 4, INTEGER: true, LABEL: 'survival' },
        { NAME: 'steps', TYPE: 'float', MIN: 0, MAX: 10, DEFAULT: 2, INTEGER: true, LABEL: 'smoothing' },
        { NAME: 'margin', TYPE: 'float', MIN: 0, MAX: 0.4, DEFAULT: 0.1, LABEL: 'margin' },
        { NAME: 'split', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'split' },
        { NAME: 'round', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.8, LABEL: 'edges' },
        { NAME: 'weight', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'boldness' },
        { NAME: 'traces', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'traces' },
        { NAME: 'length', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'trace length' },
        { NAME: 'bundle', TYPE: 'float', MIN: 1, MAX: 4, DEFAULT: 2, INTEGER: true, LABEL: 'parallel' },
        { NAME: 'turns', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'bends' },
        { NAME: 'pad', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'pad size' },
        { NAME: 'line', TYPE: 'float', MIN: 0.2, MAX: 3, DEFAULT: 1, LABEL: 'line weight' },
        { NAME: 'frame', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.12, LABEL: 'frames' },
        { NAME: 'signal', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'signals' },
        { NAME: 'look', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['solid', 'outline', 'dot matrix'], DEFAULT: 0, LABEL: 'look' },
        { NAME: 'dots', TYPE: 'float', MIN: 8, MAX: 64, DEFAULT: 28, INTEGER: true, LABEL: 'dots across' },
        { NAME: 'dotSize', TYPE: 'float', MIN: 0.2, MAX: 1, DEFAULT: 0.75, LABEL: 'dot size' },
        { NAME: 'rate', TYPE: 'float', MIN: 0, MAX: 6, DEFAULT: 0.6, LABEL: 'new glyphs / s' },
        { NAME: 'sync', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['free', '16th', '8th', 'beat', '2 beats', 'bar'], DEFAULT: 0, LABEL: 'sync' },
        { NAME: 'order', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['random', 'reading', 'wave'], DEFAULT: 0, LABEL: 'order' },
        { NAME: 'morph', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['cut', 'melt', 'dots', 'scan', 'regrow'], DEFAULT: 1, LABEL: 'morph' },
        { NAME: 'morphTime', TYPE: 'float', MIN: 0.06, MAX: 4, DEFAULT: 0.9, LABEL: 'morph time' },
        { NAME: 'breathe', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'breathe' },
        { NAME: 'vary', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'vary' },
        { NAME: 'varyBy', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['each glyph', 'down the rows', 'across the columns'], DEFAULT: 0, LABEL: 'vary by' },
        { NAME: 'hits', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'hits' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'audio' },
        { NAME: 'side', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sidechain' },
        { NAME: 'ink', TYPE: 'color', DEFAULT: [1, 1, 1, 1], LABEL: 'ink' },
        { NAME: 'paper', TYPE: 'color', DEFAULT: [0, 0, 0, 1], LABEL: 'paper' },
        { NAME: 'ground', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'paper opacity' },
        { NAME: 'invert', TYPE: 'bool', DEFAULT: false, LABEL: 'invert' },
        { NAME: 'hue', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'hue spread' },
        { NAME: 'seed', TYPE: 'float', MIN: 0, MAX: 9999, DEFAULT: 1, INTEGER: true, LABEL: 'script' },
        { NAME: 'newPage', TYPE: 'event', LABEL: 'new page ▸' },
        { NAME: 'newGlyph', TYPE: 'event', LABEL: 'new glyph ▸' }
      ]
    })}*/`,
    // The grid, its layout, the sync and the listening are staging : never dealt (the
    // dice changes the page's character, not its place on screen). A cut morph is
    // never dealt (a quick flip, page after page, reads as flicker).
    curated: {
      cols: [7, 7], rows: [4, 4], layout: [0, 0], spacing: [0.1, 0.3], stretch: [0, 0.3], symmetry: [0, 6],
      detail: [36, 60], density: [0.44, 0.55], birth: [4, 5], survive: [3, 4], steps: [1, 3], margin: [0.06, 0.16], split: [0, 0.6],
      round: [0.3, 1], weight: [-0.3, 0.3], traces: [0.2, 0.9], length: [0.2, 0.8], bundle: [1, 3], turns: [0.2, 0.8], pad: [0.2, 0.8],
      line: [0.7, 1.6], frame: [0, 0.4], signal: [0, 0.6], look: [0, 2], dots: [20, 40], dotSize: [0.55, 0.9],
      rate: [0.2, 1.5], sync: [0, 0], order: [0, 2], morph: [1, 4], morphTime: [0.5, 1.6], breathe: [0, 0.5], vary: [0.2, 0.8], varyBy: [0, 2],
      hits: [0, 0], audio: [0, 0], side: [0, 0], ground: [1, 1], hue: [0, 0], seed: [0, 9999]
    }
  },
  {
    // Native (engine/OneLineSource.ts, model engine/oneLineModel.ts, run in
    // workers/oneLineWorker.ts) : dots by the picture's tone, one tour through them.
    id: 'gen-oneline',
    name: 'One Line',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        "One Line : a picture redrawn as one continuous pen line that never lifts, trembling a little like a hand-drawn animation. The picture is another layer by SIDECHAIN (a film, the camera, Text, another source : a dancer becomes a live drawing), or its OWN PICTURE (a moon, a face, a dancing figure, a spiral, ripples) when there is none or that layer is dark. DOTS are placed where the picture is light (DOTS IN THE DARK : where it is dark), spread evenly through each tone (EVEN SPREAD), then one closed line visits every dot by a short way. The line is kept from update to update : the dots glide, the line is mended where the picture moved, STABILITY caps how much may change at once (low : the line reorganizes freely). LINE WEIGHT, WEIGHT BY TONE (thicker where the picture is dense), SMOOTH (straight between the dots or a curve through them), TREMBLE and BOIL RATE (how far and how often each dot shakes). DRAWN is how much of the line shows from its start, TRAVEL moves that start along the line; DRAW IT NOW (or a click on the preview, from there) plans the line anew and writes it on over DRAW TIME. The sound can tremble it, draw it (silence : the line pulls back) and redraw it on its hits.",
      CATEGORIES: ['Generator', 'Painterly'],
      INPUTS: [
        { NAME: 'picture', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['moon', 'face', 'dancing figure', 'spiral', 'ripples'], DEFAULT: 0, LABEL: 'own picture' },
        { NAME: 'motion', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 0.5, LABEL: 'picture motion' },
        { NAME: 'contrast', TYPE: 'float', MIN: 0.3, MAX: 3, DEFAULT: 1.4, LABEL: 'contrast' },
        { NAME: 'cut', TYPE: 'float', MIN: 0, MAX: 0.8, DEFAULT: 0.04, LABEL: 'threshold' },
        { NAME: 'invert', TYPE: 'bool', DEFAULT: false, LABEL: 'dots in the dark' },
        { NAME: 'dots', TYPE: 'float', MIN: 200, MAX: 12000, DEFAULT: 2600, INTEGER: true, LABEL: 'dots' },
        { NAME: 'relax', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'even spread' },
        { NAME: 'stability', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'stability' },
        { NAME: 'rate', TYPE: 'float', MIN: 2, MAX: 12, DEFAULT: 8, LABEL: 'updates / s' },
        { NAME: 'weight', TYPE: 'float', MIN: 0.3, MAX: 8, DEFAULT: 1.4, LABEL: 'line weight' },
        { NAME: 'byDark', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'weight by tone' },
        { NAME: 'smooth', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'smooth' },
        { NAME: 'dotSize', TYPE: 'float', MIN: 0, MAX: 8, DEFAULT: 0, LABEL: 'dot size' },
        { NAME: 'tremble', TYPE: 'float', MIN: 0, MAX: 6, DEFAULT: 1, LABEL: 'tremble' },
        { NAME: 'boil', TYPE: 'float', MIN: 2, MAX: 24, DEFAULT: 9, LABEL: 'boil rate' },
        { NAME: 'amount', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'drawn' },
        { NAME: 'travel', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'travel' },
        { NAME: 'drawTime', TYPE: 'float', MIN: 0.5, MAX: 30, DEFAULT: 6, LABEL: 'draw time' },
        { NAME: 'redraw', TYPE: 'event', LABEL: 'draw it now ▸' },
        { NAME: 'hits', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'redraw on hits' },
        { NAME: 'audioTremble', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sound trembles' },
        { NAME: 'audioDraw', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sound draws' },
        { NAME: 'paper', TYPE: 'color', DEFAULT: [0.03, 0.028, 0.026, 1], LABEL: 'paper' },
        { NAME: 'ink', TYPE: 'color', DEFAULT: [0.95, 0.92, 0.84, 0.95], LABEL: 'ink' },
        { NAME: 'ink2', TYPE: 'color', DEFAULT: [0.92, 0.48, 0.32, 0.95], LABEL: 'second ink' },
        { NAME: 'gradient', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'ink gradient' },
        { NAME: 'pen', TYPE: 'color', DEFAULT: [1, 0.42, 0.33, 1], LABEL: 'pen' }
      ]
    })}*/`,
    // The listening, the write-on and its travel are staging : never dealt (a dice
    // must not hide the line). The dot size stays the line's (dots are a preset look).
    curated: {
      picture: [0, 4], motion: [0.3, 1], contrast: [1, 2], cut: [0, 0.1], dots: [1400, 5000], relax: [0.3, 0.8],
      stability: [0.4, 0.9], rate: [6, 10], weight: [0.9, 2.4], byDark: [0, 0.7], smooth: [0.3, 1], dotSize: [0, 0],
      tremble: [0.4, 2.2], boil: [6, 12], amount: [1, 1], travel: [0, 0], drawTime: [3, 10], hits: [0, 0],
      audioTremble: [0, 0], audioDraw: [0, 0], gradient: [0, 0.6]
    }
  },
  {
    // Native (engine/QuasiSource.ts) : de Bruijn's multigrid dual, the crossings
    // found on the processor for the view only, one instanced rhombus a tile.
    id: 'gen-quasi',
    name: 'Quasicrystal Tiling',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        "Quasicrystal Tiling : an endless floor of rhombi that never repeats. SYMMETRY sets the fold (5 is the classic, 7, 8, 12, any from 3 to 18). It is built from families of parallel lines, one per direction, each shifted by its own offset : every crossing becomes one tile. The offsets WANDER on the DRIFT clock, so patches of tiles flip while the order holds (FLIP FLASH lights the ones that just flipped). A FLIP WAVE shifts every offset as a ring passes : by itself (AUTO WAVES), on the beat (WAVE SYNC), on the sound's hits (HITS), from a click on the preview or WAVE ▸. TILE SIZE, ROTATE, SPIN, TRAVEL and HEADING move the view. COLOR BY tile type, orientation, distance (rings from the last wave), a SIDECHAIN layer's picture (a mosaic) or two-tone; DRAW fills, outlines or both, LINE WEIGHT in pixels at 1080p, GAP between tiles. AUDIO : the sound's bands push one line family each; PULSE : they thicken their family's edges.",
      CATEGORIES: ['Generator', 'Geometry'],
      INPUTS: [
        { NAME: 'symmetry', TYPE: 'float', MIN: 3, MAX: 18, DEFAULT: 5, INTEGER: true, LABEL: 'symmetry' },
        { NAME: 'size', TYPE: 'float', MIN: 0.012, MAX: 0.15, DEFAULT: 0.04, LABEL: 'tile size' },
        { NAME: 'wander', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'offset wander' },
        { NAME: 'drift', TYPE: 'float', MIN: 0, MAX: 3, DEFAULT: 0.6, LABEL: 'drift' },
        { NAME: 'flash', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'flip flash' },
        { NAME: 'rotate', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'rotate' },
        { NAME: 'spin', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'spin' },
        { NAME: 'travel', TYPE: 'float', MIN: 0, MAX: 8, DEFAULT: 0.5, LABEL: 'travel' },
        { NAME: 'heading', TYPE: 'float', MIN: -3.1416, MAX: 3.1416, DEFAULT: 0.3, LABEL: 'heading' },
        { NAME: 'waves', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'auto waves' },
        { NAME: 'sync', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['free', '16th', '8th', 'beat', '2 beats', 'bar'], DEFAULT: 0, LABEL: 'wave sync' },
        { NAME: 'waveSpeed', TYPE: 'float', MIN: 0.5, MAX: 30, DEFAULT: 6, LABEL: 'wave speed' },
        { NAME: 'waveWidth', TYPE: 'float', MIN: 0.5, MAX: 12, DEFAULT: 4, LABEL: 'wave width' },
        { NAME: 'hits', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'hits' },
        { NAME: 'draw', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['fills', 'outlines', 'both'], DEFAULT: 2, LABEL: 'draw' },
        { NAME: 'colorBy', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['tile type', 'orientation', 'distance', 'sidechain mosaic', 'two-tone'], DEFAULT: 0, LABEL: 'color by' },
        { NAME: 'line', TYPE: 'float', MIN: 0, MAX: 8, DEFAULT: 1.5, LABEL: 'line weight' },
        { NAME: 'gap', TYPE: 'float', MIN: 0, MAX: 0.6, DEFAULT: 0, LABEL: 'gap' },
        { NAME: 'shade', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'two-tone shade' },
        { NAME: 'vary', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'vary' },
        { NAME: 'rings', TYPE: 'float', MIN: 0.2, MAX: 8, DEFAULT: 1.5, LABEL: 'rings' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'audio' },
        { NAME: 'pulse', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'pulse' },
        { NAME: 'color1', TYPE: 'color', DEFAULT: [0.91, 0.71, 0.3, 1], LABEL: 'color 1' },
        { NAME: 'color2', TYPE: 'color', DEFAULT: [0.16, 0.39, 0.77, 1], LABEL: 'color 2' },
        { NAME: 'color3', TYPE: 'color', DEFAULT: [0.89, 0.34, 0.18, 1], LABEL: 'color 3' },
        { NAME: 'color4', TYPE: 'color', DEFAULT: [0.17, 0.7, 0.64, 1], LABEL: 'color 4' },
        { NAME: 'lineColor', TYPE: 'color', DEFAULT: [0.02, 0.02, 0.025, 1], LABEL: 'line color' },
        { NAME: 'flashColor', TYPE: 'color', DEFAULT: [1, 0.97, 0.9, 1], LABEL: 'flash color' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0.02, 0.02, 0.025, 1], LABEL: 'ground' },
        { NAME: 'groundOpacity', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'ground opacity' },
        { NAME: 'wave', TYPE: 'event', LABEL: 'wave ▸' }
      ]
    })}*/`,
    // The fold, the size and the wave clock are dealt within taste; the beat sync,
    // the listening and the ground are staging : never dealt. The palette rolls
    // through the presets, not the dice; the dice keeps the fills (a lit ground,
    // randomize.ts LIT_GROUND).
    curated: {
      symmetry: [5, 12], size: [0.025, 0.07], wander: [0.3, 0.8], drift: [0.3, 1.2], flash: [0.3, 0.8], rotate: [-1, 1], spin: [-0.15, 0.15],
      travel: [0.2, 1.5], heading: [-3.1416, 3.1416], waves: [0.15, 0.5], sync: [0, 0], waveSpeed: [3, 10], waveWidth: [2, 6], hits: [0, 0],
      draw: [2, 2], colorBy: [0, 4], line: [0.8, 3], gap: [0, 0.15], shade: [0.2, 0.6], vary: [0, 0.3], rings: [0.8, 3], audio: [0, 0], pulse: [0, 0], groundOpacity: [1, 1]
    }
  },
  {
    // Native (engine/EchoSource.ts) : a ring of the curve's past on the GPU, the
    // stack drawn in one pass with its hidden lines removed per pixel.
    id: 'gen-echolines',
    name: 'Echo Lines',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        "Echo Lines : one curve, copied many times with a time delay and stacked in depth, the lines behind each ridge hidden, so the stack reads as a landscape. The curve is the SOURCE : the sound's waveform or its spectrum, travelling waves, sharp pulses, noise, one row of a SIDECHAIN layer's brightness (ROW), or only what you draw. Drag on the preview to draw into the line : the ridge you draw then travels back through the copies and relaxes (RELAX). COPIES and DELAY (seconds between two copies) set how much of the past the stack holds; DEPTH, PERSPECTIVE and FRONT LINE place it, WIDTH and AMPLITUDE size the curve, DRIFT SIDEWAYS shears it. LOOK : bands (each copy filled with a flat color, lines in the line color), lines (the copies hide each other, lines in color) or tinted; COLORS cycles 1 to 3 colors, still or WITH THE FLOW. MIRROR the sides or reflect the stack; FADE INTO DEPTH. HITS : the sound's hits raise a ridge. FLATTEN ▸ clears the past.",
      CATEGORIES: ['Generator', 'Geometry'],
      INPUTS: [
        { NAME: 'source', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6], LABELS: ['waveform', 'spectrum', 'waves', 'pulses', 'noise', 'sidechain row', 'drawn only'], DEFAULT: 2, LABEL: 'source' },
        { NAME: 'copies', TYPE: 'float', MIN: 4, MAX: 128, DEFAULT: 48, INTEGER: true, LABEL: 'copies' },
        { NAME: 'delay', TYPE: 'float', MIN: 0.005, MAX: 0.25, DEFAULT: 0.06, LABEL: 'delay (s)' },
        { NAME: 'speed', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 1, LABEL: 'speed' },
        { NAME: 'detail', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'detail' },
        { NAME: 'taper', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'edge taper' },
        { NAME: 'row', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'row' },
        { NAME: 'amp', TYPE: 'float', MIN: 0, MAX: 0.6, DEFAULT: 0.22, LABEL: 'amplitude' },
        { NAME: 'spacing', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.55, LABEL: 'depth' },
        { NAME: 'tilt', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'perspective' },
        { NAME: 'baseline', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.12, LABEL: 'front line' },
        { NAME: 'width', TYPE: 'float', MIN: 0.2, MAX: 1.6, DEFAULT: 0.94, LABEL: 'width' },
        { NAME: 'shift', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'drift sideways' },
        { NAME: 'line', TYPE: 'float', MIN: 0, MAX: 6, DEFAULT: 1.4, LABEL: 'line weight' },
        { NAME: 'look', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['bands', 'lines', 'tinted'], DEFAULT: 0, LABEL: 'look' },
        { NAME: 'count', TYPE: 'long', VALUES: [1, 2, 3], LABELS: ['1', '2', '3'], DEFAULT: 3, LABEL: 'colors' },
        { NAME: 'colorFlow', TYPE: 'long', VALUES: [0, 1], LABELS: ['still', 'with the flow'], DEFAULT: 0, LABEL: 'colors move' },
        { NAME: 'mirror', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['off', 'sides', 'reflection'], DEFAULT: 0, LABEL: 'mirror' },
        { NAME: 'direction', TYPE: 'long', VALUES: [0, 1], LABELS: ['new in front', 'new at the back'], DEFAULT: 0, LABEL: 'direction' },
        { NAME: 'fog', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'fade into depth' },
        { NAME: 'relax', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'relax' },
        { NAME: 'hits', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'hits' },
        { NAME: 'color1', TYPE: 'color', DEFAULT: [1, 0.35, 0.31, 1], LABEL: 'color 1' },
        { NAME: 'color2', TYPE: 'color', DEFAULT: [0.96, 0.9, 0.78, 1], LABEL: 'color 2' },
        { NAME: 'color3', TYPE: 'color', DEFAULT: [0.16, 0.62, 0.56, 1], LABEL: 'color 3' },
        { NAME: 'lineColor', TYPE: 'color', DEFAULT: [0, 0, 0, 1], LABEL: 'line color' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0, 0, 0, 1], LABEL: 'ground' },
        { NAME: 'groundOpacity', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'ground opacity' },
        { NAME: 'clear', TYPE: 'event', LABEL: 'flatten ▸' }
      ]
    })}*/`,
    // The source is dealt among the ones that move by themselves (never the sound,
    // the sidechain or the drawn line : a dealt layer would lie flat); the
    // listening and the ground are staging.
    curated: {
      source: [2, 4], copies: [24, 90], delay: [0.02, 0.12], speed: [0.5, 1.5], detail: [0.2, 0.8], taper: [0.3, 0.9], row: [0.5, 0.5],
      amp: [0.12, 0.3], spacing: [0.35, 0.7], tilt: [0.3, 0.9], baseline: [0.06, 0.2], width: [0.7, 1.2], shift: [-0.3, 0.3], line: [0.8, 2.2],
      look: [0, 2], count: [1, 3], colorFlow: [0, 1], mirror: [0, 1], direction: [0, 0], fog: [0, 0.5], relax: [0.3, 0.3], hits: [0, 0], groundOpacity: [1, 1]
    }
  },
  {
    // Native (engine/HyperspaceSource.ts + polytopes.ts + lineStage.ts) : objects
    // of four, five and six dimensions turning in every plane, projected to 3D and
    // drawn as glowing lines or lit tubes.
    id: 'gen-hyperspace',
    name: 'Hyperspace',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Hyperspace : objects of four, five and six dimensions, turning in every plane of their space at once and projected down to 3D, then to the screen. The SHAPE is the n-cube, the n-simplex, the cross-polytope, the 24-cell, the 120-cell, the 600-cell or a Clifford torus. DIMENSION is a dial : the cube grows from a segment (1) to a square, a cube, the tesseract (4), the 5-cube and the 6-cube, the new corners sliding out of the old ones. Each plane turns at its own speed (XY to WV, SIXTH for the five planes of the sixth axis), SPIN scales them all and the sound can drive them (AUDIO : one band per plane). TURN INSIDE OUT turns it a quarter turn through w (the tesseract\'s inner cube comes outside), on the button, the beat or the sound\'s hits; dragging on the preview turns it in x-w and y-w. PROJECTION : a perspective from 4D (LENS), the stereographic one (the edges BENT onto the sphere come out as circles) or a flat drop. Edges, vertices and faces, glowing lines or lit tubes, colored by edge direction, by depth in w or in the room, with trails and echoes. SIDECHAIN : another layer colors the lines.',
      CATEGORIES: ['Generator', 'Geometry'],
      INPUTS: [
        { NAME: 'shape', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6], LABELS: ['n-cube', 'n-simplex', 'cross-polytope', '24-cell', '120-cell', '600-cell', 'Clifford torus'], DEFAULT: 0, LABEL: 'shape' },
        { NAME: 'dimension', TYPE: 'float', MIN: 1, MAX: 6, DEFAULT: 4, LABEL: 'dimension' },
        { NAME: 'project', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['perspective', 'stereographic', 'flat'], DEFAULT: 0, LABEL: 'projection' },
        { NAME: 'lens', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'lens (n-D)' },
        { NAME: 'bend', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'bend' },
        { NAME: 'turn', TYPE: 'event', LABEL: 'turn inside out ▸' },
        { NAME: 'turnPlane', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['x-w', 'y-w', 'z-w', 'w-v'], DEFAULT: 0, LABEL: 'turn plane' },
        { NAME: 'turnTime', TYPE: 'float', MIN: 0.1, MAX: 4, DEFAULT: 1.2, LABEL: 'turn time (s)' },
        { NAME: 'turnSync', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['off', 'beat', '2 beats', 'bar', '2 bars', '4 bars'], DEFAULT: 0, LABEL: 'turn on' },
        { NAME: 'hits', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'hits turn it' },
        { NAME: 'spin', TYPE: 'float', MIN: 0, MAX: 3, DEFAULT: 1, LABEL: 'spin' },
        { NAME: 'xy', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'x-y' },
        { NAME: 'xz', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.15, LABEL: 'x-z' },
        { NAME: 'yz', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'y-z' },
        { NAME: 'xw', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.35, LABEL: 'x-w' },
        { NAME: 'yw', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.2, LABEL: 'y-w' },
        { NAME: 'zw', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.25, LABEL: 'z-w' },
        { NAME: 'xv', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.15, LABEL: 'x-v' },
        { NAME: 'yv', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'y-v' },
        { NAME: 'zv', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.1, LABEL: 'z-v' },
        { NAME: 'wv', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.2, LABEL: 'w-v' },
        { NAME: 'sixth', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.15, LABEL: 'sixth axis' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sound turns' },
        { NAME: 'pulse', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sound swells' },
        { NAME: 'edges', TYPE: 'float', MIN: 0, MAX: 1.5, DEFAULT: 1, LABEL: 'edges' },
        { NAME: 'vertices', TYPE: 'float', MIN: 0, MAX: 1.5, DEFAULT: 0.6, LABEL: 'vertices' },
        { NAME: 'faces', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'faces' },
        { NAME: 'look', TYPE: 'long', VALUES: [0, 1], LABELS: ['glowing lines', 'lit tubes'], DEFAULT: 0, LABEL: 'look' },
        { NAME: 'width', TYPE: 'float', MIN: 0.3, MAX: 6, DEFAULT: 1.2, LABEL: 'line width' },
        { NAME: 'dot', TYPE: 'float', MIN: 0.5, MAX: 8, DEFAULT: 2.2, LABEL: 'vertex size' },
        { NAME: 'glow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'glow' },
        { NAME: 'colorBy', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['edge direction', 'depth in w', 'depth in the room', 'one color'], DEFAULT: 0, LABEL: 'color by' },
        { NAME: 'palette', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7], LABELS: ['neon', 'ice', 'ember', 'phosphor', 'spectrum', 'white', 'dusk', 'sea'], DEFAULT: 0, LABEL: 'palette' },
        { NAME: 'hue', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'hue turn' },
        { NAME: 'fade', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'far fade' },
        { NAME: 'trail', TYPE: 'float', MIN: 0, MAX: 0.98, DEFAULT: 0, LABEL: 'trails' },
        { NAME: 'echo', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 0, INTEGER: true, LABEL: 'echoes' },
        { NAME: 'echoGap', TYPE: 'float', MIN: 0.02, MAX: 1, DEFAULT: 0.3, LABEL: 'echo gap (s)' },
        { NAME: 'zoom', TYPE: 'float', MIN: 0.3, MAX: 3, DEFAULT: 1, LABEL: 'zoom' },
        { NAME: 'tilt', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.25, LABEL: 'tilt' },
        { NAME: 'orbit', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'orbit' },
        { NAME: 'side', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sidechain colors' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0, 0, 0, 1], LABEL: 'ground' }
      ]
    })}*/`,
    // The turn's triggers (the beat, the hits), the sound and the sidechain are
    // staging : never dealt. The ground stays near-black (randomize.ts).
    curated: {
      shape: [0, 6], dimension: [2.6, 5.4], project: [0, 1], lens: [0.25, 0.8], bend: [0, 0.8], turnPlane: [0, 3], turnTime: [0.6, 2], turnSync: [0, 0],
      hits: [0, 0], spin: [0.4, 1.6], xy: [-0.3, 0.3], xz: [-0.4, 0.4], yz: [-0.3, 0.3], xw: [-0.7, 0.7], yw: [-0.5, 0.5], zw: [-0.5, 0.5],
      xv: [-0.4, 0.4], yv: [-0.4, 0.4], zv: [-0.4, 0.4], wv: [-0.5, 0.5], sixth: [-0.4, 0.4], audio: [0, 0], pulse: [0, 0],
      edges: [0.7, 1.3], vertices: [0, 1], faces: [0, 0.5], look: [0, 1], width: [0.7, 2.4], dot: [1.2, 3.5], glow: [0.2, 0.8],
      colorBy: [0, 3], palette: [0, 7], hue: [0, 1], fade: [0.2, 0.8], trail: [0, 0.6], echo: [0, 2], echoGap: [0.1, 0.5],
      zoom: [0.8, 1.4], tilt: [-0.4, 0.5], orbit: [-0.3, 0.3], side: [0, 0]
    }
  },
  {
    // Native (engine/FoldingChainSource.ts + hilbert.ts + lineStage.ts) : one long
    // bead-spring chain stepped on the processor, drawn as a smooth curve.
    id: 'gen-foldchain',
    name: 'Folding Chain',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Folding Chain : one long luminous thread in 3D, a chain of beads that coils, tangles and condenses into a compact knot, then unfolds again. Each bead is held to its neighbors (BEND stiffness), no two overlap, and HEAT shakes them all. FOLD picks how it condenses : CRUMPLE (beads that touch stick, a tangled globule), FRACTAL GLOBULE (each stretch of the chain gathers into its own territory of a dense, knot-free ball, after the folded genome) or LOOPS (loop extruders reel it in from both sides into rosettes). It folds and unfolds on the CYCLE, on the beat, or on FOLD and UNFOLD, over EASE seconds; CONDENSE sets how far. Red ACTIVE stretches slide along it and flare with the sound (one band each) and on its hits; FLARE SWEEP sends one down the whole chain. The sound\'s level can heat it. Drag on the preview to pull the chain. Drawn as glowing lines or lit tubes, the colors running along it in BANDS. SIDECHAIN : another layer colors the thread.',
      CATEGORIES: ['Generator', 'Geometry'],
      INPUTS: [
        { NAME: 'beads', TYPE: 'float', MIN: 128, MAX: 4096, DEFAULT: 1536, INTEGER: true, LABEL: 'beads' },
        { NAME: 'foldMode', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['crumple', 'fractal globule', 'loops'], DEFAULT: 1, LABEL: 'fold' },
        { NAME: 'condense', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.9, LABEL: 'condense' },
        { NAME: 'cycle', TYPE: 'float', MIN: 0, MAX: 120, DEFAULT: 30, LABEL: 'cycle (s)' },
        { NAME: 'beatFold', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['off', 'beat', '2 beats', 'bar', '2 bars', '4 bars'], DEFAULT: 0, LABEL: 'fold on' },
        { NAME: 'ease', TYPE: 'float', MIN: 0.2, MAX: 20, DEFAULT: 6, LABEL: 'ease (s)' },
        { NAME: 'fold', TYPE: 'event', LABEL: 'fold ▸' },
        { NAME: 'unfold', TYPE: 'event', LABEL: 'unfold ▸' },
        { NAME: 'reseed', TYPE: 'event', LABEL: 'new chain ▸' },
        { NAME: 'stiffness', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'bend' },
        { NAME: 'heat', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'heat' },
        { NAME: 'audioHeat', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sound heats' },
        { NAME: 'speed', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 1, LABEL: 'speed' },
        { NAME: 'pull', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'pointer pull' },
        { NAME: 'active', TYPE: 'float', MIN: 0, MAX: 12, DEFAULT: 3, INTEGER: true, LABEL: 'active stretches' },
        { NAME: 'activeLen', TYPE: 'float', MIN: 0.005, MAX: 0.3, DEFAULT: 0.04, LABEL: 'stretch length' },
        { NAME: 'activeSpeed', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 0.4, LABEL: 'stretch slide' },
        { NAME: 'flare', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'flare' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sound flares' },
        { NAME: 'hits', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'hits flare' },
        { NAME: 'sweep', TYPE: 'event', LABEL: 'flare sweep ▸' },
        { NAME: 'activeColor', TYPE: 'color', DEFAULT: [1, 0.23, 0.16, 1], LABEL: 'active color' },
        { NAME: 'look', TYPE: 'long', VALUES: [0, 1], LABELS: ['glowing line', 'lit tube'], DEFAULT: 1, LABEL: 'look' },
        { NAME: 'width', TYPE: 'float', MIN: 0.3, MAX: 8, DEFAULT: 2.4, LABEL: 'width' },
        { NAME: 'smooth', TYPE: 'float', MIN: 1, MAX: 4, DEFAULT: 3, INTEGER: true, LABEL: 'smoothness' },
        { NAME: 'glow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'glow' },
        { NAME: 'brightness', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 1, LABEL: 'brightness' },
        { NAME: 'palette', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7], LABELS: ['neon', 'ice', 'ember', 'phosphor', 'spectrum', 'white', 'dusk', 'sea'], DEFAULT: 7, LABEL: 'palette' },
        { NAME: 'bands', TYPE: 'float', MIN: 1, MAX: 12, DEFAULT: 3, LABEL: 'color bands' },
        { NAME: 'hue', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'hue turn' },
        { NAME: 'fade', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'far fade' },
        { NAME: 'trail', TYPE: 'float', MIN: 0, MAX: 0.98, DEFAULT: 0, LABEL: 'trails' },
        { NAME: 'zoom', TYPE: 'float', MIN: 0.3, MAX: 3, DEFAULT: 1, LABEL: 'zoom' },
        { NAME: 'tilt', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.2, LABEL: 'tilt' },
        { NAME: 'orbit', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.15, LABEL: 'orbit' },
        { NAME: 'side', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sidechain colors' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0, 0, 0, 1], LABEL: 'ground' }
      ]
    })}*/`,
    // The bead count, the triggers and the sound are staging : never dealt.
    curated: {
      beads: [1024, 2048], foldMode: [0, 2], condense: [0.7, 1], cycle: [16, 50], beatFold: [0, 0], ease: [3, 9], stiffness: [0.1, 0.7],
      heat: [0.1, 0.5], audioHeat: [0, 0], speed: [0.7, 1.3], pull: [0.6, 0.6], active: [0, 6], activeLen: [0.015, 0.08], activeSpeed: [0.1, 0.8],
      flare: [0.3, 0.8], audio: [0, 0], hits: [0, 0], look: [0, 1], width: [0.8, 3.5], smooth: [2, 3], glow: [0.2, 0.7], brightness: [0.8, 1.3],
      palette: [0, 7], bands: [1, 6], hue: [0, 1], fade: [0.2, 0.7], trail: [0, 0.4], zoom: [0.9, 1.3], tilt: [-0.4, 0.5], orbit: [-0.3, 0.3], side: [0, 0]
    }
  },
  {
    // Native (engine/StampSource.ts) : one copy per note, hit, beat, click or OSC
    // message, every copy an instance of one quad drawn from its age (thousands in
    // one draw); a frozen copy's picture grabbed into a texture array as it lands.
    id: 'gen-stamp',
    name: 'Stamp',
    category: 'Generator',
    native: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Stamp : every note drops one copy. A MIDI note, a hit of the sound (HITS), the beat or a rate (AUTO, SYNC), a click or a pinch on the preview, an OSC message or STAMP ▸ each lays one copy at a PLACE : where you clicked, at random, across the frame by pitch (keys), in a spiral, on a grid, at the hand, or at the bright spot of the picture, SCATTERed around it. A copy is a SHAPE of its own color, or another layer’s picture (the SIDECHAIN row : a clip, a Model, any source), LIVE (it keeps playing in every copy) or FROZEN (the picture of that moment), or a picture file. Pitch turns its color round the wheel or sizes it, velocity sizes it and sets its opacity; SIZE, ROTATE and their spreads vary each one. The copies pile up until CLEAR ▸, past the CAP the oldest leave, or each fades after its LIFE; DRIFT, FALL (landing on the floor), SPIN and SHRINK move them. SHOWCASE also shows the newest one centered and large. PRINT multiplies the copies into the ground like rubber stamps on paper.',
      CATEGORIES: ['Generator'],
      INPUTS: [
        { NAME: 'stamp', TYPE: 'event', LABEL: 'stamp ▸' },
        { NAME: 'clear', TYPE: 'event', LABEL: 'clear ▸' },
        { NAME: 'notes', TYPE: 'bool', DEFAULT: true, LABEL: 'MIDI notes' },
        { NAME: 'channel', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], LABELS: ['any', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16'], DEFAULT: 0, LABEL: 'note channel' },
        { NAME: 'hits', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sound hits' },
        { NAME: 'auto', TYPE: 'float', MIN: 0, MAX: 12, DEFAULT: 2, LABEL: 'auto stamps' },
        { NAME: 'sync', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6], LABELS: ['free', '1/8', '1/4', '1/2', 'beat', '2 beats', 'bar'], DEFAULT: 0, LABEL: 'sync' },
        { NAME: 'trail', TYPE: 'float', MIN: 0, MAX: 0.3, DEFAULT: 0.06, LABEL: 'drag spacing' },
        { NAME: 'place', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6], LABELS: ['the pointer', 'random', 'keys', 'spiral', 'grid', 'the hand', 'bright spot'], DEFAULT: 1, LABEL: 'place' },
        { NAME: 'scatter', TYPE: 'float', MIN: 0, MAX: 0.5, DEFAULT: 0.05, LABEL: 'scatter' },
        { NAME: 'grid', TYPE: 'float', MIN: 1, MAX: 16, DEFAULT: 5, LABEL: 'grid rows', INTEGER: true },
        { NAME: 'picture', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['a shape', 'live layer', 'frozen layer', 'picture file'], DEFAULT: 0, LABEL: 'picture' },
        { NAME: 'shape', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['square / whole', 'disc', 'ring', 'diamond', 'star', 'blob'], DEFAULT: 1, LABEL: 'shape' },
        { NAME: 'size', TYPE: 'float', MIN: 0.01, MAX: 1, DEFAULT: 0.18, LABEL: 'size' },
        { NAME: 'sizeVary', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'size spread' },
        { NAME: 'rotate', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'rotate' },
        { NAME: 'rotVary', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'rotate spread' },
        { NAME: 'soft', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.1, LABEL: 'soft edge' },
        { NAME: 'pop', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'pop' },
        { NAME: 'color', TYPE: 'color', DEFAULT: [0.95, 0.55, 0.25, 1.0], LABEL: 'color' },
        { NAME: 'hueVary', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'hue spread' },
        { NAME: 'tint', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'tint' },
        { NAME: 'pitchTo', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['nothing', 'hue', 'size'], DEFAULT: 1, LABEL: 'pitch to' },
        { NAME: 'velTo', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['nothing', 'size', 'opacity', 'size and opacity'], DEFAULT: 3, LABEL: 'velocity to' },
        { NAME: 'opacity', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'opacity' },
        { NAME: 'blend', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['over', 'print', 'lighten'], DEFAULT: 0, LABEL: 'blend' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0.02, 0.02, 0.025, 1.0], LABEL: 'ground' },
        { NAME: 'cap', TYPE: 'float', MIN: 10, MAX: 4000, DEFAULT: 600, LABEL: 'cap', INTEGER: true },
        { NAME: 'life', TYPE: 'float', MIN: 0, MAX: 60, DEFAULT: 0, LABEL: 'life (s)' },
        { NAME: 'drift', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'drift' },
        { NAME: 'fall', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'fall' },
        { NAME: 'floor', TYPE: 'bool', DEFAULT: true, LABEL: 'land' },
        { NAME: 'spin', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'spin' },
        { NAME: 'shrink', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'shrink' },
        { NAME: 'showcase', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'showcase' }
      ]
    })}*/`,
    // What stamps (notes, channel, the drag), the picture it copies and the cap are
    // staging : never dealt. The sidechain is a choice made with a layer in mind.
    curated: {
      channel: [0, 0], hits: [0, 0.5], auto: [0.5, 4], sync: [0, 0], trail: [0.03, 0.1], place: [1, 6], scatter: [0, 0.2], grid: [3, 8],
      picture: [0, 0], shape: [0, 5], size: [0.06, 0.35], sizeVary: [0.1, 0.7], rotate: [-1, 1], rotVary: [0, 0.6], soft: [0, 0.4], pop: [0.1, 0.6],
      hueVary: [0, 0.5], tint: [0, 0.6], pitchTo: [0, 2], velTo: [0, 3], opacity: [0.7, 1], blend: [0, 0], cap: [300, 1200], life: [0, 20],
      drift: [0, 0.4], fall: [-0.3, 0.5], spin: [0, 0.3], shrink: [0, 0.5], showcase: [0, 0]
    }
  },
  {
    // Native (engine/SpecimenSource.ts) : a surface sampler. A picture of a surface
    // (a scan, a phone photo, or another layer) played as a sampler plays a sound :
    // a window (the loop) filling the frame as the view, tiles, a weave or grains,
    // travelling across the picture; the texture flowing along its own grain, down
    // its relief, round slow eddies and the arrows drawn, a painted mask keeping the
    // rest still; lit from its own relief. DRIFT scales every automatic movement.
    id: 'gen-specimen',
    name: 'Specimen',
    category: 'Generator',
    native: true,
    dice: true, // (its sample surfaces need no picture : a lit ground, measured 12-05)
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Specimen : a surface played like a sample. Open a picture (a scan, a phone photo of a wall, bark, fabric, paper; with none, a sample surface) or a folder of them (the BANK), or READ another layer. EVEN takes out the flash, the dark corners and the shadow of the hand, and the four CORNERS straighten a photo taken at an angle. A WINDOW of it (its place and SIZE, from a few millimetres of the surface to the whole sheet) is the loop, and FILL says how it covers the frame : the window itself, as TILES (plain or mirrored : a visible micro-loop), as a WEAVE of soft patches with no repeat in sight, or as GRAINS that are born and die, each picked around the window (SPREAD) and turned (TURN). TRAVEL is the playhead : the window drifts, wanders, sweeps or hops to another place (every HOP seconds or in time with the beat), BREATHE swells and shrinks it. Inside, the surface FLOWS : ALONG its own grain (its fibres, scratches, cracks), DOWNHILL on its relief, round slow EDDIES (SWIRL), and along the arrows you draw on the preview; it loops every LOOP seconds with no smear, and EVOLVE moves where each loop starts. Paint a MASK on the preview (or keep the bright or the dark parts still) and only that part moves : a cinemagraph made from a still. RELIEF lights the surface from its own shading, the light turning slowly (ORBIT). DRIFT scales every automatic movement at once : at 0 everything holds where you put it, at 1 it wanders twice as far. SHOW the relief in grays to raise it in Terrain or the Point Cloud.',
      CATEGORIES: ['Generator', 'Organic'],
      INPUTS: [
        { NAME: 'read', TYPE: 'long', VALUES: [0, 1], LABELS: ['its picture', 'another layer'], DEFAULT: 0, LABEL: 'read' },
        { NAME: 'sample', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7], LABELS: ['bark', 'gravel', 'rock', 'fabric', 'wood', 'ground', 'bricks', 'lava'], DEFAULT: 0, LABEL: 'sample surface' },
        { NAME: 'scan', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'bank' },
        { NAME: 'next', TYPE: 'event', LABEL: 'next scan ▸' },
        { NAME: 'every', TYPE: 'float', MIN: 0, MAX: 120, DEFAULT: 0, LABEL: 'change every (s)' },
        { NAME: 'fade', TYPE: 'float', MIN: 0, MAX: 8, DEFAULT: 1.5, LABEL: 'fade (s)' },
        { NAME: 'even', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'even the light' },
        { NAME: 'cornerTL', TYPE: 'point2D', MIN: [0, 0], MAX: [1, 1], DEFAULT: [0, 1], LABEL: 'corner top left' },
        { NAME: 'cornerTR', TYPE: 'point2D', MIN: [0, 0], MAX: [1, 1], DEFAULT: [1, 1], LABEL: 'corner top right' },
        { NAME: 'cornerBR', TYPE: 'point2D', MIN: [0, 0], MAX: [1, 1], DEFAULT: [1, 0], LABEL: 'corner bottom right' },
        { NAME: 'cornerBL', TYPE: 'point2D', MIN: [0, 0], MAX: [1, 1], DEFAULT: [0, 0], LABEL: 'corner bottom left' },
        { NAME: 'winX', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'window x' },
        { NAME: 'winY', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'window y' },
        { NAME: 'size', TYPE: 'float', MIN: 0.005, MAX: 1, DEFAULT: 0.25, LABEL: 'window size' },
        { NAME: 'fill', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['the window', 'tiles', 'mirrored tiles', 'weave', 'grains'], DEFAULT: 3, LABEL: 'fill' },
        { NAME: 'tile', TYPE: 'float', MIN: 0.03, MAX: 4, DEFAULT: 0.5, LABEL: 'tile size' },
        { NAME: 'spread', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 0.6, LABEL: 'spread' },
        { NAME: 'turn', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'turn' },
        { NAME: 'life', TYPE: 'float', MIN: 0.2, MAX: 60, DEFAULT: 4, LABEL: 'grain life (s)' },
        { NAME: 'density', TYPE: 'float', MIN: 0.3, MAX: 4, DEFAULT: 1, LABEL: 'grain density' },
        { NAME: 'seed', TYPE: 'float', MIN: 0, MAX: 9999, DEFAULT: 1, LABEL: 'seed', INTEGER: true },
        { NAME: 'reshuffle', TYPE: 'event', LABEL: 'reshuffle ▸' },
        { NAME: 'travel', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['still', 'drift', 'wander', 'sweep', 'hop'], DEFAULT: 2, LABEL: 'travel' },
        { NAME: 'pace', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'pace' },
        { NAME: 'heading', TYPE: 'float', MIN: -3.1416, MAX: 3.1416, DEFAULT: 0.6, LABEL: 'heading' },
        { NAME: 'hop', TYPE: 'float', MIN: 0.2, MAX: 30, DEFAULT: 4, LABEL: 'hop every (s)' },
        { NAME: 'sync', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6], LABELS: ['free', '1/16', '1/8', 'beat', '2 beats', 'bar', '2 bars'], DEFAULT: 0, LABEL: 'hop sync' },
        { NAME: 'breathe', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'breathe' },
        { NAME: 'drift', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'drift' },
        { NAME: 'flow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'flow' },
        { NAME: 'speed', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'flow speed' },
        { NAME: 'loop', TYPE: 'float', MIN: 0.5, MAX: 30, DEFAULT: 4, LABEL: 'loop (s)' },
        { NAME: 'along', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'along the grain' },
        { NAME: 'downhill', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'downhill' },
        { NAME: 'swirl', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.2, LABEL: 'swirl' },
        { NAME: 'eddy', TYPE: 'float', MIN: 0.03, MAX: 2, DEFAULT: 0.35, LABEL: 'eddy size' },
        { NAME: 'evolve', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'evolve' },
        { NAME: 'draw', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['arrows', 'paint the mask', 'erase the mask'], DEFAULT: 0, LABEL: 'the pointer draws' },
        { NAME: 'brush', TYPE: 'float', MIN: 0.005, MAX: 0.5, DEFAULT: 0.08, LABEL: 'mask brush' },
        { NAME: 'reach', TYPE: 'float', MIN: 0.02, MAX: 0.6, DEFAULT: 0.12, LABEL: 'arrow reach' },
        { NAME: 'arrows', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'arrows' },
        { NAME: 'mask', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['painted only', 'bright parts move', 'dark parts move'], DEFAULT: 0, LABEL: 'what moves' },
        { NAME: 'invert', TYPE: 'bool', DEFAULT: false, LABEL: 'invert the mask' },
        { NAME: 'undo', TYPE: 'event', LABEL: 'undo stroke ▸' },
        { NAME: 'clear', TYPE: 'event', LABEL: 'clear drawing ▸' },
        { NAME: 'relief', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'relief' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: -3.1416, MAX: 3.1416, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'lightHeight', TYPE: 'float', MIN: 0.05, MAX: 1.5, DEFAULT: 0.6, LABEL: 'light height' },
        { NAME: 'orbit', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'light orbit' },
        { NAME: 'show', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['the picture', 'relief (grays)', 'the flow', 'what moves'], DEFAULT: 0, LABEL: 'show' },
        { NAME: 'saturation', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 1, LABEL: 'saturation' },
        { NAME: 'brightness', TYPE: 'float', MIN: 0, MAX: 3, DEFAULT: 1, LABEL: 'brightness' },
        { NAME: 'contrast', TYPE: 'float', MIN: 0, MAX: 3, DEFAULT: 1, LABEL: 'contrast' }
      ]
    })}*/`,
    // The picture, its corners, the bank and what the pointer draws are staging :
    // never dealt. Show stays the picture.
    curated: {
      read: [0, 0], sample: [0, 7], scan: [0, 0], every: [0, 0], fade: [1, 3], even: [0.4, 0.8],
      winX: [0.25, 0.75], winY: [0.25, 0.75], size: [0.05, 0.5], fill: [0, 4], tile: [0.2, 1.2], spread: [0.2, 1.5], turn: [0, 0.5],
      life: [2, 10], density: [0.7, 1.8], seed: [0, 9999], travel: [0, 4], pace: [0.1, 0.6], heading: [-3.1416, 3.1416], hop: [2, 10], sync: [0, 0],
      breathe: [0, 0.4], drift: [0.3, 0.8], flow: [0.15, 0.7], speed: [0.1, 0.5], loop: [2, 6], along: [0.2, 1], downhill: [0, 0.5], swirl: [0, 0.4],
      eddy: [0.15, 0.8], evolve: [0.1, 0.6], draw: [0, 0], brush: [0.08, 0.08], reach: [0.12, 0.12], arrows: [1, 1], mask: [0, 0],
      relief: [0, 0.7], lightAngle: [-3.1416, 3.1416], lightHeight: [0.3, 0.9], orbit: [0, 0.4], show: [0, 0], saturation: [0.7, 1.3], brightness: [0.9, 1.2], contrast: [0.9, 1.3]
    }
  },
  {
    // Native (engine/SandPlateSource.ts) : a million grains on a vibrating plate's
    // field, resting where it stands still; the sound picks the modes and shakes it.
    id: 'gen-sandplate',
    name: 'Sand Plate',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Sand Plate : sand on a vibrating metal plate. A grain bounces where the plate moves and rests where it stands still, so the sand gathers along the still lines of the note it rings at, and when the note changes it dances off to the new figure. ORDER is how many cells across; TONES how many modes ring at once; WARP the imperfection that makes the lines loop and wander. SHAKE narrows the lines and throws the loose grains about; silence lets everything rest. AUDIO lets the loudest frequencies pick the figure, redrawn on the next accent, and the level shake the plate. SURFACE changes what the sand lies on and how it behaves on it. ROTATION turns the plate either way, and spun fast it throws the sand outward. Click on the preview and the plate rings; drag : a finger through the sand.',
      CATEGORIES: ['Generator', 'Organic'],
      INPUTS: [
        { NAME: 'order', TYPE: 'float', MIN: 2, MAX: 40, DEFAULT: 12, LABEL: 'order' },
        { NAME: 'tones', TYPE: 'long', VALUES: [1, 2, 3, 4, 5], LABELS: ['1', '2', '3', '4', '5'], DEFAULT: 3, LABEL: 'tones' },
        { NAME: 'warp', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.45, LABEL: 'warp' },
        { NAME: 'wander', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.1, LABEL: 'wander' },
        { NAME: 'every', TYPE: 'float', MIN: 0, MAX: 30, DEFAULT: 8, LABEL: 'redraw every' },
        { NAME: 'sync', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['free', 'beat', '2 beats', 'bar', '2 bars', '4 bars'], DEFAULT: 0, LABEL: 'sync' },
        { NAME: 'glide', TYPE: 'float', MIN: 0.02, MAX: 4, DEFAULT: 0.6, LABEL: 'glide' },
        { NAME: 'redraw', TYPE: 'event', LABEL: 'redraw ▸' },
        { NAME: 'drive', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'shake' },
        { NAME: 'width', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.58, LABEL: 'line width' },
        { NAME: 'scatter', TYPE: 'float', MIN: 0, MAX: 0.3, DEFAULT: 0.006, LABEL: 'strays' },
        { NAME: 'uneven', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'uneven' },
        { NAME: 'tilt', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.05, LABEL: 'tilt' },
        { NAME: 'tiltAngle', TYPE: 'float', MIN: -3.1416, MAX: 3.1416, DEFAULT: 0, LABEL: 'tilt angle' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'audio' },
        { NAME: 'grains', TYPE: 'float', MIN: 0.02, MAX: 1, DEFAULT: 0.8, LABEL: 'grains (M)' },
        { NAME: 'grainSize', TYPE: 'float', MIN: 0.3, MAX: 3, DEFAULT: 0.85, LABEL: 'grain size' },
        { NAME: 'sparkle', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'sparkle' },
        { NAME: 'pour', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.05, LABEL: 'pour' },
        { NAME: 'finger', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'finger' },
        { NAME: 'sand', TYPE: 'color', DEFAULT: [0.84, 0.86, 0.92, 1], LABEL: 'sand' },
        { NAME: 'side', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sidechain' },
        { NAME: 'reseed', TYPE: 'event', LABEL: 'pour all ▸' },
        { NAME: 'surface', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6], LABELS: ['black steel', 'spun metal', 'rust', 'slate', 'black glass', 'paper', 'felt'], DEFAULT: 0, LABEL: 'surface' },
        { NAME: 'shape', TYPE: 'long', VALUES: [0, 1], LABELS: ['square', 'round'], DEFAULT: 0, LABEL: 'shape' },
        { NAME: 'rotate', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'rotation' },
        { NAME: 'plate', TYPE: 'color', DEFAULT: [0.032, 0.038, 0.062, 1], LABEL: 'plate color' },
        { NAME: 'ground', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'plate opacity' },
        { NAME: 'sheen', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'sheen' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' }
      ]
    })}*/`,
    // Grains, the sync, the plate's shape and its spin are staging, never dealt. A surface
    // and its colors are chosen together (the presets).
    curated: {
      order: [6, 22], tones: [1, 4], warp: [0.1, 0.6], wander: [0, 0.3], every: [4, 14], sync: [0, 0], glide: [0.3, 1.5],
      drive: [0.3, 0.8], width: [0.25, 0.65], scatter: [0.002, 0.04], uneven: [0.1, 0.6], tilt: [0, 0.3], tiltAngle: [-3.1416, 3.1416],
      audio: [0, 0], grains: [0.8, 0.8], grainSize: [0.7, 1.2], sparkle: [0.2, 0.7], pour: [0, 0.2], finger: [0.3, 0.6],
      side: [0, 0], surface: [0, 0], shape: [0, 0], rotate: [0, 0], ground: [1, 1], sheen: [0.2, 0.6], lightAngle: [0, 6.2832]
    }
  },
  {
    // Native (engine/FurSource.ts) : a coat of real strands under a studio lamp, combed
    // by the pointers, healing back, rippled by the wind and the sound.
    id: 'gen-fur',
    name: 'Fur',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Fur : a field of real hairs under a studio lamp, hundreds of thousands of them, that you can brush. Drag on the preview : the nap lies the way you combed it, your marks showing as on velvet, and heals back over HEAL seconds. A click parts it. WIND keeps it breathing; AUDIO sends the mids through it as gusts and lets the accents re-part the whole coat. MARKS draws spots, stripes or patches; SIDECHAIN colors the coat from another layer, or grows the hair only where that layer is bright, so letters or a silhouette come out furry.',
      CATEGORIES: ['Generator', 'Organic'],
      INPUTS: [
        { NAME: 'length', TYPE: 'float', MIN: 0.01, MAX: 0.2, DEFAULT: 0.05, LABEL: 'length' },
        { NAME: 'density', TYPE: 'float', MIN: 0.02, MAX: 1, DEFAULT: 0.5, LABEL: 'hairs' },
        { NAME: 'thickness', TYPE: 'float', MIN: 0.3, MAX: 3, DEFAULT: 1, LABEL: 'thickness' },
        { NAME: 'clump', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'clump' },
        { NAME: 'curl', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'curl' },
        { NAME: 'wild', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'wild' },
        { NAME: 'flow', TYPE: 'float', MIN: -3.1416, MAX: 3.1416, DEFAULT: -1.5708, LABEL: 'grows toward' },
        { NAME: 'lie', TYPE: 'float', MIN: 0, MAX: 0.95, DEFAULT: 0.7, LABEL: 'lies flat' },
        { NAME: 'whorl', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'whorls' },
        { NAME: 'scale', TYPE: 'float', MIN: 0.2, MAX: 5, DEFAULT: 1.4, LABEL: 'whorl size' },
        { NAME: 'drift', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.05, LABEL: 'drift' },
        { NAME: 'repart', TYPE: 'event', LABEL: 're-part ▸' },
        { NAME: 'brush', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'brush size' },
        { NAME: 'hold', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.8, LABEL: 'brush firmness' },
        { NAME: 'heal', TYPE: 'float', MIN: 0.5, MAX: 60, DEFAULT: 15, LABEL: 'heal' },
        { NAME: 'groom', TYPE: 'event', LABEL: 'groom ▸' },
        { NAME: 'wind', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.12, LABEL: 'wind' },
        { NAME: 'gust', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'gust' },
        { NAME: 'spring', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'spring' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'audio' },
        { NAME: 'audioPart', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'hits re-part' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'lightHeight', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.55, LABEL: 'light height' },
        { NAME: 'tip', TYPE: 'color', DEFAULT: [0.55, 0.37, 0.22, 1], LABEL: 'tips' },
        { NAME: 'root', TYPE: 'color', DEFAULT: [0.1, 0.055, 0.03, 1], LABEL: 'roots' },
        { NAME: 'skin', TYPE: 'color', DEFAULT: [0.02, 0.012, 0.008, 1], LABEL: 'skin' },
        { NAME: 'marks', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['none', 'spots', 'stripes', 'patches'], DEFAULT: 0, LABEL: 'marks' },
        { NAME: 'markColor', TYPE: 'color', DEFAULT: [0.03, 0.022, 0.018, 1], LABEL: 'mark color' },
        { NAME: 'markScale', TYPE: 'float', MIN: 1, MAX: 20, DEFAULT: 6, LABEL: 'mark size' },
        { NAME: 'shine', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'shine' },
        { NAME: 'gloss', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.45, LABEL: 'gloss' },
        { NAME: 'side', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sidechain' },
        { NAME: 'sideUse', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['color', 'grows on it', 'both'], DEFAULT: 0, LABEL: 'sidechain as' },
        { NAME: 'ground', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'skin opacity' }
      ]
    })}*/`,
    // The hairs are the machine's, the brush and the sidechain are staging : never
    // dealt. The coat's colors roll through its presets.
    curated: {
      length: [0.025, 0.09], density: [0.5, 0.5], thickness: [0.8, 1.4], clump: [0.2, 0.7], curl: [0, 0.4], wild: [0.1, 0.5],
      flow: [-3.1416, 3.1416], lie: [0.45, 0.85], whorl: [0.05, 0.5], scale: [0.6, 3], drift: [0, 0.2], brush: [0.4, 0.4], hold: [0.8, 0.8], heal: [15, 15],
      wind: [0.05, 0.3], gust: [0, 0], spring: [0.3, 0.7], audio: [0, 0], audioPart: [0.5, 0.5], lightAngle: [0, 6.2832], lightHeight: [0.35, 0.75],
      marks: [0, 0], markScale: [3, 10], shine: [0.3, 0.7], gloss: [0.25, 0.7], side: [0, 0], sideUse: [0, 0], ground: [1, 1]
    }
  },
  {
    // Native (engine/PointCloudSource.ts) : a picture lifted into space as points,
    // raised by its depth or brightness (a Model's or Grid Mesh's own depth when the
    // sidechain shows one), or a 3D file's points; orbited, splashed, blown and parted.
    // A file rides on the slot (modelPath), as the Model's does.
    id: 'gen-pointcloud',
    name: 'Point Cloud',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Point Cloud : a picture lifted into space. The layer picked as SIDECHAIN (or a picture of its own : a globe, dunes, rings on water) becomes up to 640,000 points, each with the color of the picture where it sits, raised toward you by the picture\'s depth (the depth model reading that picture, with depth: AI on; when that layer shows a Model or a Grid Mesh, the object\'s own exact depth instead, with no AI) or by its brightness, and seen through an orbiting camera (TURN, TILT, DISTANCE, SWAY, SPIN). PICTURE : A FILE turns a 3D model or a scan into the points (glTF, OBJ, STL, PLY, LAS / LAZ, XYZ / PTS : its vertices, and points over its surface where the mesh is sparse, in its own colors), centered and framed; drag on it to turn it, the wheel to bring it nearer. Every point keeps its place as the picture changes : STIPPLE thins the dark parts out, SETTLE smooths the relief. SPLASH throws the points out on the sound\'s hits or the beat and GATHERS them back; WIND blows them away past a line across the picture, where they form again; drag on the preview (or pinch, or the Room\'s people) and they part round the hand. SCAN sweeps a plane through the depth that lights the points it crosses.',
      CATEGORIES: ['Generator', 'Geometry'],
      INPUTS: [
        { NAME: 'own', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['globe', 'dunes', 'rings', 'a file'], DEFAULT: 0, LABEL: 'picture' },
        { NAME: 'raise', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['depth', 'brightness', 'darkness'], DEFAULT: 0, LABEL: 'raised by' },
        { NAME: 'depth', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'depth' },
        { NAME: 'settle', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 0.3, LABEL: 'settle (s)' },
        { NAME: 'stipple', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'stipple' },
        { NAME: 'gain', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 1, LABEL: 'brightness' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0, 0, 0, 1], LABEL: 'ground' },
        { NAME: 'density', TYPE: 'float', MIN: 0.02, MAX: 1, DEFAULT: 0.5, LABEL: 'points' },
        { NAME: 'size', TYPE: 'float', MIN: 0.1, MAX: 4, DEFAULT: 1, LABEL: 'size' },
        { NAME: 'shape', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['square', 'round', 'soft'], DEFAULT: 1, LABEL: 'shape' },
        { NAME: 'jitter', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'jitter' },
        { NAME: 'fog', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'fog' },
        { NAME: 'scan', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'scan' },
        { NAME: 'scanPeriod', TYPE: 'float', MIN: 1, MAX: 30, DEFAULT: 8, LABEL: 'scan period (s)' },
        { NAME: 'scanSync', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['free', 'beat', '2 beats', 'bar', '2 bars', '4 bars'], DEFAULT: 0, LABEL: 'scan sync' },
        { NAME: 'turn', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'turn' },
        { NAME: 'tilt', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'tilt' },
        { NAME: 'distance', TYPE: 'float', MIN: 0.3, MAX: 4, DEFAULT: 1.1, LABEL: 'distance' },
        { NAME: 'lens', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'lens' },
        { NAME: 'sway', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'sway' },
        { NAME: 'swayRate', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 0.3, LABEL: 'sway rate' },
        { NAME: 'spin', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'spin' },
        { NAME: 'part', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'hand parts' },
        { NAME: 'partSize', TYPE: 'float', MIN: 0.02, MAX: 0.6, DEFAULT: 0.15, LABEL: 'hand size' },
        { NAME: 'people', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'room people' },
        { NAME: 'splash', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'splash' },
        { NAME: 'splashOn', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['hits', 'beat', '2 beats', 'bar', '2 bars', 'trigger only'], DEFAULT: 0, LABEL: 'splash on' },
        { NAME: 'throw', TYPE: 'float', MIN: 0.02, MAX: 1.5, DEFAULT: 0.35, LABEL: 'how far' },
        { NAME: 'gather', TYPE: 'float', MIN: 0.3, MAX: 8, DEFAULT: 2, LABEL: 'gather (s)' },
        { NAME: 'burst', TYPE: 'event', LABEL: 'splash ▸' },
        { NAME: 'wind', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'wind' },
        { NAME: 'windAt', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.3, LABEL: 'line at' },
        { NAME: 'windAngle', TYPE: 'float', MIN: -3.1416, MAX: 3.1416, DEFAULT: 0, LABEL: 'line angle' },
        { NAME: 'windSpeed', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'gusts' }
      ]
    })}*/`,
    // The camera stays near the front for the dice (a turned cloud reads as noise
    // without the picture it stood for); the hand, the people and the sync are staging.
    // The dice never pick A FILE (own 3) : a file is opened by hand.
    curated: {
      own: [0, 2], raise: [0, 1], depth: [0.3, 0.8], settle: [0.2, 0.6], stipple: [0.1, 0.5], gain: [0.9, 1.3],
      density: [0.4, 0.8], size: [0.7, 1.4], shape: [0, 2], jitter: [0.3, 0.9], fog: [0.1, 0.5], scan: [0, 0.5], scanPeriod: [4, 12], scanSync: [0, 0],
      turn: [-0.15, 0.15], tilt: [-0.2, 0.3], distance: [0.9, 1.4], lens: [0.3, 0.7], sway: [0.2, 0.6], swayRate: [0.15, 0.5], spin: [0, 0],
      part: [0.6, 0.6], partSize: [0.15, 0.15], people: [0, 0], splash: [0.2, 0.6], splashOn: [0, 0], throw: [0.2, 0.5], gather: [1.2, 3],
      wind: [0, 0], windAt: [0.3, 0.3], windAngle: [0, 0], windSpeed: [0.3, 0.3]
    }
  },
  {
    // Native (engine/TerrainSource.ts) : a picture raised into a lit, solid landscape
    // seen across, terraced, shadowed, hazed, flown over.
    id: 'gen-terrain',
    name: 'Terrain',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Terrain : a picture raised into a solid landscape and seen across. The layer picked as SIDECHAIN (or a land of its own : rolling hills, ridges, dunes, a crater, islands) becomes the height of the land, raised by its brightness, its darkness or its depth (the depth model reading that picture, with depth: AI on). Or THE SOUND : the spectrum heard now is laid down as a strip of land at your feet (bass to the left, treble to the right, the loud bands rising into hills) and moves away toward the horizon as new ones come, at SOUND SPEED, the land SURGING forward on the hits. SMOOTH rounds it, PEAKS draws summits up out of a mass, ROCK breaks it into ridges; TERRACES cut it into steps with CONTOUR lines on them, the topographic look; its colors come from the picture, a ramp by height (earth, snow peaks, topo map, night, desert, lava, paper) or both. A sun casts shadows across it, the haze thickens toward the horizon, a lake can fill it to a level and mirror the hills, and OIL ON THE WATER spreads a black slick over the lake, the petrol rainbow at its edges, lapping at the shores. The camera looks from grazing to straight down, turns, rises, and FLIES forward over an endless field (the picture mirrored, repeated, or one island on a plain). Drag on the preview (or pinch, or the Room\'s people) : the land is pressed down, raised or spread apart under the hand, and heals back.',
      CATEGORIES: ['Generator', 'Geometry'],
      INPUTS: [
        { NAME: 'own', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['rolling hills', 'ridges', 'dunes', 'crater', 'islands'], DEFAULT: 1, LABEL: 'own land' },
        { NAME: 'raise', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['depth', 'brightness', 'darkness', 'the sound'], DEFAULT: 1, LABEL: 'raised by' },
        { NAME: 'soundSpeed', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'sound speed' },
        { NAME: 'soundGain', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 1.5, LABEL: 'sound gain' },
        { NAME: 'surge', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'surge on hits' },
        { NAME: 'height', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'height' },
        { NAME: 'smooth', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'smooth' },
        { NAME: 'peaks', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'peaks' },
        { NAME: 'rough', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'rock' },
        { NAME: 'settle', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 0.3, LABEL: 'settle (s)' },
        { NAME: 'scale', TYPE: 'float', MIN: 0.3, MAX: 3, DEFAULT: 1, LABEL: 'land scale' },
        { NAME: 'evolve', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.1, LABEL: 'evolve' },
        { NAME: 'terraces', TYPE: 'float', MIN: 0, MAX: 40, DEFAULT: 12, LABEL: 'terraces' },
        { NAME: 'sharp', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.8, LABEL: 'sharpness' },
        { NAME: 'contours', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'contour lines' },
        { NAME: 'lineWidth', TYPE: 'float', MIN: 0.5, MAX: 4, DEFAULT: 1.2, LABEL: 'line width' },
        { NAME: 'lineColor', TYPE: 'color', DEFAULT: [0.24, 0.15, 0.09, 1], LABEL: 'line color' },
        { NAME: 'palette', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6], LABELS: ['earth', 'snow peaks', 'topo map', 'night', 'desert', 'lava', 'paper'], DEFAULT: 0, LABEL: 'ramp' },
        { NAME: 'colorMix', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'picture to ramp' },
        { NAME: 'sunAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'sun angle' },
        { NAME: 'sunHeight', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'sun height' },
        { NAME: 'shadows', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.8, LABEL: 'shadows' },
        { NAME: 'ambient', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'ambient' },
        { NAME: 'sunColor', TYPE: 'color', DEFAULT: [1, 0.93, 0.8, 1], LABEL: 'sun color' },
        { NAME: 'shadowColor', TYPE: 'color', DEFAULT: [0.32, 0.38, 0.55, 1], LABEL: 'shadow color' },
        { NAME: 'fog', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'haze' },
        { NAME: 'haze', TYPE: 'color', DEFAULT: [0.74, 0.78, 0.84, 1], LABEL: 'horizon' },
        { NAME: 'sky', TYPE: 'color', DEFAULT: [0.32, 0.45, 0.66, 1], LABEL: 'sky' },
        { NAME: 'skyOp', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'sky opacity' },
        { NAME: 'water', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'water level' },
        { NAME: 'waterColor', TYPE: 'color', DEFAULT: [0.06, 0.18, 0.22, 1], LABEL: 'water color' },
        { NAME: 'mirror', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'reflection' },
        { NAME: 'ripple', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'ripples' },
        { NAME: 'slick', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'oil on the water' },
        { NAME: 'slickSpread', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'slick spread' },
        { NAME: 'tilt', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'tilt' },
        { NAME: 'turn', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'turn' },
        { NAME: 'camHeight', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'camera height' },
        { NAME: 'distance', TYPE: 'float', MIN: 0.3, MAX: 3, DEFAULT: 1.2, LABEL: 'distance' },
        { NAME: 'lens', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'lens' },
        { NAME: 'fly', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'fly' },
        { NAME: 'spin', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'spin' },
        { NAME: 'sway', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'sway' },
        { NAME: 'swayRate', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 0.3, LABEL: 'sway rate' },
        { NAME: 'edges', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['mirrored', 'repeated', 'island'], DEFAULT: 0, LABEL: 'beyond the edge' },
        { NAME: 'hand', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['presses', 'raises', 'spreads'], DEFAULT: 0, LABEL: 'the hand' },
        { NAME: 'handAmount', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'hand strength' },
        { NAME: 'handSize', TYPE: 'float', MIN: 0.02, MAX: 0.6, DEFAULT: 0.12, LABEL: 'hand size' },
        { NAME: 'heal', TYPE: 'float', MIN: 0.2, MAX: 60, DEFAULT: 6, LABEL: 'heal (s)' },
        { NAME: 'people', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'room people' },
        { NAME: 'restore', TYPE: 'event', LABEL: 'restore ▸' }
      ]
    })}*/`,
    // The camera stays above the land for the dice (a buried or upside-down view reads as
    // noise); the hand, the people, the flight and the edge of the field are staging.
    curated: {
      own: [0, 4], raise: [1, 1], soundSpeed: [0.15, 0.5], soundGain: [1.2, 2], surge: [0.2, 0.6], height: [0.35, 0.75], smooth: [0.15, 0.5], peaks: [0, 0.4], rough: [0, 0.4], settle: [0.2, 0.6], scale: [0.7, 1.6], evolve: [0, 0.2],
      terraces: [0, 24], sharp: [0.5, 1], contours: [0, 0.8], lineWidth: [0.8, 1.8], palette: [0, 6], colorMix: [0.3, 1],
      sunAngle: [0, 6.2832], sunHeight: [0.12, 0.6], shadows: [0.5, 1], ambient: [0.2, 0.45], fog: [0.15, 0.5], skyOp: [1, 1],
      water: [0, 0], mirror: [0.4, 0.8], ripple: [0.1, 0.5],
      tilt: [0.12, 0.55], turn: [-0.25, 0.25], camHeight: [0.05, 0.35], distance: [0.9, 1.6], lens: [0.35, 0.65], fly: [0, 0], spin: [0, 0],
      sway: [0.15, 0.5], swayRate: [0.15, 0.5], edges: [0, 0], hand: [0, 0], handAmount: [0.6, 0.6], handSize: [0.12, 0.12], heal: [6, 6], people: [0, 0]
    }
  },
  {
    // Native (engine/ReliefSource.ts, materials engine/reliefShade.ts) : strokes with real
    // height in clay, metal, plastic, ink and soap film, relit every frame.
    id: 'gen-relief',
    name: 'Relief',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Relief : a drawing in materials with real volume. Every stroke has height : strokes FUSE into each other, STACK on top, PRESS into what is there or cut it away, and when the light turns the whole drawing is lit again. Draw on the preview, or let it draw itself : DRAW wanders, builds with a compass, follows the moving things or the outlines of the layer picked as SIDECHAIN. Nine brushes : plasticine, molten metal, carved metal, recycled-plastic chips, fused drops, ribbed metal, ink, soap film, holographic foil (its RAINBOW, FLAKES and GLINTS). CAVITY darkens the creases where strokes meet. SINK and MELT let what is drawn fade and run, so the page never fills. SIDECHAIN also puts another layer in the material : its colors, its reflection in the metal, or seen through the relief as through glass.',
      CATEGORIES: ['Generator', 'Painterly'],
      INPUTS: [
        { NAME: 'draw', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['by hand', 'wander', 'compass', 'moving things', 'outlines'], DEFAULT: 1, LABEL: 'draws itself' },
        { NAME: 'rate', TYPE: 'float', MIN: 0, MAX: 3, DEFAULT: 0.8, LABEL: 'how many' },
        { NAME: 'speed', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'speed' },
        { NAME: 'curve', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.45, LABEL: 'curve' },
        { NAME: 'length', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.55, LABEL: 'stroke length' },
        { NAME: 'sens', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.8, LABEL: 'sense' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'audio' },
        { NAME: 'sink', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.1, LABEL: 'sink' },
        { NAME: 'melt', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'melt' },
        { NAME: 'stroke', TYPE: 'event', LABEL: 'stroke ▸' },
        { NAME: 'clear', TYPE: 'event', LABEL: 'clear ▸' },
        { NAME: 'brush', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7, 8], LABELS: ['plasticine', 'molten metal', 'carved metal', 'chips', 'fused drops', 'ribbed metal', 'ink', 'soap film', 'foil'], DEFAULT: 1, LABEL: 'brush' },
        { NAME: 'mode', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['raise', 'stack', 'plate', 'press', 'erase'], DEFAULT: 0, LABEL: 'mode' },
        { NAME: 'size', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.45, LABEL: 'size' },
        { NAME: 'convex', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.7, LABEL: 'convexity' },
        { NAME: 'chaos', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'chaos' },
        { NAME: 'rough', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.1, LABEL: 'edge roughness' },
        { NAME: 'fuse', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'fuse' },
        { NAME: 'ribs', TYPE: 'long', VALUES: [1, 2, 3, 4, 5, 6, 7, 8], LABELS: ['1', '2', '3', '4', '5', '6', '7', '8'], DEFAULT: 4, LABEL: 'ribs' },
        { NAME: 'dash', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'dashes' },
        { NAME: 'broken', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'broken ink' },
        { NAME: 'mirror', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['off', 'across', 'down', 'both', 'around'], DEFAULT: 0, LABEL: 'mirror' },
        { NAME: 'fold', TYPE: 'float', MIN: 2, MAX: 32, DEFAULT: 6, LABEL: 'around' },
        { NAME: 'relief', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'volume' },
        { NAME: 'gloss', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'gloss' },
        { NAME: 'grain', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'grain' },
        { NAME: 'dents', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'dents' },
        { NAME: 'bevel', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'bevel' },
        { NAME: 'shadow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'shadow' },
        { NAME: 'edge', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'edge glow' },
        { NAME: 'edgeColor', TYPE: 'color', DEFAULT: [1, 0.72, 0.42, 1], LABEL: 'glow color' },
        { NAME: 'film', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'oil film' },
        { NAME: 'filmThick', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'film thickness' },
        { NAME: 'colorPick', TYPE: 'long', VALUES: [1, 2, 3, 4, 5, 6], LABELS: ['color 1', 'color 2', 'color 3', 'color 4', 'color 5', 'any'], DEFAULT: 1, LABEL: 'draws in' },
        { NAME: 'color1', TYPE: 'color', DEFAULT: [0.78, 0.8, 0.84, 1], LABEL: 'color 1' },
        { NAME: 'color2', TYPE: 'color', DEFAULT: [0.85, 0.32, 0.18, 1], LABEL: 'color 2' },
        { NAME: 'color3', TYPE: 'color', DEFAULT: [0.16, 0.34, 0.72, 1], LABEL: 'color 3' },
        { NAME: 'color4', TYPE: 'color', DEFAULT: [0.92, 0.72, 0.2, 1], LABEL: 'color 4' },
        { NAME: 'color5', TYPE: 'color', DEFAULT: [0.08, 0.08, 0.1, 1], LABEL: 'color 5' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0.035, 0.035, 0.04, 1], LABEL: 'ground' },
        { NAME: 'groundOp', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'ground opacity' },
        { NAME: 'side', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sidechain' },
        { NAME: 'sideUse', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['its colors', 'reflected', 'glass'], DEFAULT: 0, LABEL: 'sidechain as' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'lightHeight', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'light height' },
        { NAME: 'flow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'flowing' },
        { NAME: 'flowSpeed', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.3, LABEL: 'flow speed' },
        { NAME: 'bands', TYPE: 'float', MIN: 1, MAX: 12, DEFAULT: 3, LABEL: 'bands' },
        { NAME: 'split', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'color split' },
        { NAME: 'ripple', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'ripple' },
        { NAME: 'orbit', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.1, LABEL: 'light orbit' },
        { NAME: 'follow', TYPE: 'long', VALUES: [0, 1], LABELS: ['its own', 'Context light path'], DEFAULT: 0, LABEL: 'light from' },
        { NAME: 'rainbow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'foil rainbow' },
        { NAME: 'flakes', TYPE: 'float', MIN: 20, MAX: 400, DEFAULT: 220, LABEL: 'foil flakes' },
        { NAME: 'glint', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'foil glints' },
        { NAME: 'cavity', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'cavity' },
        { NAME: 'dispersion', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'glass color split' },
        { NAME: 'rim', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'glass rim' }
      ]
    })}*/`,
    // Who draws, the sidechain and the mirrors are staging : never dealt. The colors
    // roll through its presets.
    curated: {
      flow: [0, 1], flowSpeed: [-0.5, 0.5], bands: [1.5, 5], split: [0, 0.7], ripple: [0, 0.6],
      draw: [1, 1], rate: [0.5, 1.6], speed: [0.25, 0.6], curve: [0.2, 0.7], length: [0.35, 0.8], audio: [0, 0], sink: [0.05, 0.2], melt: [0, 0],
      rainbow: [0, 0.6], flakes: [140, 320], glint: [0.2, 0.8], cavity: [0, 0.6], dispersion: [0, 0.7], rim: [0, 0.6],
      brush: [0, 8], mode: [0, 0], size: [0.25, 0.65], convex: [0.5, 1], chaos: [0, 0.4], rough: [0, 0.3], fuse: [0.3, 0.9], ribs: [2, 8], dash: [0, 0], broken: [0, 0.3],
      mirror: [0, 0], fold: [6, 6], relief: [0.35, 0.8], gloss: [0.4, 0.9], grain: [0, 0.4], dents: [0, 0.4], bevel: [0.1, 0.5], shadow: [0.4, 0.8], edge: [0, 0], film: [0, 0],
      filmThick: [0.1, 0.6], colorPick: [1, 6], groundOp: [1, 1], side: [0, 0], sideUse: [0, 0], lightAngle: [0, 6.2832], lightHeight: [0.3, 0.7], orbit: [-0.2, 0.2], follow: [0, 0]
    }
  },
  {
    // Native (engine/BrushSource.ts) : strokes that keep living, each one replaying
    // its own gesture, painted in a color or in another layer's picture.
    id: 'gen-brushes',
    name: 'Living Brushes',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Living Brushes : painting where every stroke keeps living. Each stroke replays its own gesture forever, with the timing it was drawn with : it draws itself again, HOLDs, lifts off from where it began, RESTs, and starts over (or goes BACK AND FORTH, or STAYs and only breathes). SYNC lands every loop on the beat or the bar. Paint on the preview with the mouse or a pinching hand, or let it paint : DRAWS wanders, follows the moving things of the layer picked as SIDECHAIN, the people the Room tracker follows (their wrists), or a PEN that modulators move (PEN X, PEN Y). Three brushes : BRISTLE (a loaded brush, its hairs running DRY into streaks), WISP (fine hairs that fan out and curl behind the head) and CROSSHATCH (ticks laid along the stroke). PAINT is a color, the SIDECHAIN picture (the strokes become a window onto it) or that picture CARRIED (each bristle drags the color it was loaded with). COUNT keeps that many strokes alive : the oldest lifts away. With GROUND OPACITY at 0 the strokes stand on transparency, so a Matte on another layer can read them as a painted mask.',
      CATEGORIES: ['Generator', 'Painterly'],
      INPUTS: [
        { NAME: 'draw', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['by hand', 'wander', 'moving things', 'people', 'pen'], DEFAULT: 1, LABEL: 'draws' },
        { NAME: 'rate', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.45, LABEL: 'how often' },
        { NAME: 'pace', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'pace' },
        { NAME: 'curve', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.45, LABEL: 'curve' },
        { NAME: 'length', TYPE: 'float', MIN: 0.3, MAX: 20, DEFAULT: 3, LABEL: 'stroke length (s)' },
        { NAME: 'sens', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.8, LABEL: 'sense' },
        { NAME: 'pen', TYPE: 'bool', DEFAULT: true, LABEL: 'pen down' },
        { NAME: 'penX', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'pen x' },
        { NAME: 'penY', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'pen y' },
        { NAME: 'stroke', TYPE: 'event', LABEL: 'stroke ▸' },
        { NAME: 'undo', TYPE: 'event', LABEL: 'undo stroke ▸' },
        { NAME: 'clear', TYPE: 'event', LABEL: 'clear ▸' },
        { NAME: 'replay', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['loop', 'back and forth', 'stay'], DEFAULT: 0, LABEL: 'replay' },
        { NAME: 'speed', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 1, LABEL: 'replay speed' },
        { NAME: 'tail', TYPE: 'float', MIN: 0.05, MAX: 1, DEFAULT: 1, LABEL: 'tail' },
        { NAME: 'hold', TYPE: 'float', MIN: 0, MAX: 8, DEFAULT: 0.6, LABEL: 'hold (s)' },
        { NAME: 'rest', TYPE: 'float', MIN: 0, MAX: 8, DEFAULT: 0.4, LABEL: 'rest (s)' },
        { NAME: 'sync', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['free', 'beat', 'bar'], DEFAULT: 0, LABEL: 'sync' },
        { NAME: 'count', TYPE: 'float', MIN: 1, MAX: 48, DEFAULT: 24, LABEL: 'strokes alive', INTEGER: true },
        { NAME: 'freeze', TYPE: 'bool', DEFAULT: false, LABEL: 'freeze' },
        { NAME: 'brush', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['bristle', 'wisp', 'crosshatch', 'any'], DEFAULT: 0, LABEL: 'brush' },
        { NAME: 'size', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'size' },
        { NAME: 'density', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'density' },
        { NAME: 'dry', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'dry brush' },
        { NAME: 'sway', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'sway' },
        { NAME: 'spread', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'wisp spread' },
        { NAME: 'hatch', TYPE: 'long', VALUES: [0, 1], LABELS: ['one angle', 'across the stroke'], DEFAULT: 0, LABEL: 'hatching' },
        { NAME: 'angle', TYPE: 'float', MIN: 0, MAX: 3.1416, DEFAULT: 0.785, LABEL: 'hatch angle' },
        { NAME: 'paint', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['its colors', 'the picture', 'the picture carried'], DEFAULT: 0, LABEL: 'paint' },
        { NAME: 'colorPick', TYPE: 'long', VALUES: [1, 2, 3, 4, 5, 6, 7], LABELS: ['color 1', 'color 2', 'color 3', 'color 4', 'color 5', 'any', 'in turn'], DEFAULT: 7, LABEL: 'paints in' },
        { NAME: 'color1', TYPE: 'color', DEFAULT: [0.92, 0.88, 0.8, 1], LABEL: 'color 1' },
        { NAME: 'color2', TYPE: 'color', DEFAULT: [0.78, 0.33, 0.2, 1], LABEL: 'color 2' },
        { NAME: 'color3', TYPE: 'color', DEFAULT: [0.18, 0.3, 0.55, 1], LABEL: 'color 3' },
        { NAME: 'color4', TYPE: 'color', DEFAULT: [0.85, 0.66, 0.28, 1], LABEL: 'color 4' },
        { NAME: 'color5', TYPE: 'color', DEFAULT: [0.48, 0.52, 0.56, 1], LABEL: 'color 5' },
        { NAME: 'opacity', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.85, LABEL: 'paint opacity' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0.04, 0.04, 0.045, 1], LABEL: 'ground' },
        { NAME: 'groundOp', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'ground opacity' }
      ]
    })}*/`,
    // Who draws, the pen, the sidechain paint and the freeze are staging : never dealt.
    // The colors roll through its presets.
    curated: {
      draw: [1, 1], rate: [0.3, 0.75], pace: [0.25, 0.6], curve: [0.25, 0.7], length: [1.5, 5], sens: [0.6, 0.9],
      pen: [1, 1], penX: [0.5, 0.5], penY: [0.5, 0.5],
      replay: [0, 1], speed: [0.6, 1.5], tail: [0.4, 1], hold: [0.2, 1.5], rest: [0.1, 1], sync: [0, 0], count: [12, 32], freeze: [0, 0],
      brush: [0, 3], size: [0.2, 0.55], density: [0.3, 0.8], dry: [0.05, 0.5], sway: [0.15, 0.6], spread: [0.2, 0.8], hatch: [0, 1], angle: [0.4, 1.2],
      paint: [0, 0], colorPick: [6, 7], opacity: [0.7, 0.95], groundOp: [1, 1]
    }
  },
  {
    // Native (engine/DiffusionSource.ts) : colors carried on curves, each with a color on
    // each side, spread into a gradient by a multigrid relaxation every frame.
    // third-party: Diffusion curves (Orzan et al. 2008)
    id: 'gen-diffuse',
    name: 'Diffusion',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Diffusion : colors carried on curves spread into a gradient. Every curve holds a color on each of its two sides (TWO SIDES : the same color both ways, a soft line, or two colors meeting at an edge), and the picture between the curves is the smoothest field that takes those colors, solved again every frame, so it moves as the curves move. Draw them on the preview (TOOL : pencil, line, arc, circle; by the mouse, one undo step each, or by a pinch), and CURVES FROM adds curves of its own : curves that WANDER, the outline of the PEOPLE in the layer picked as SIDECHAIN (found as the Silhouette effect finds them), the paths its MOVING THINGS leave, or its CONTOUR levels (until the people or the moving things give curves, the wandering ones stand in). REACH says how far a color travels before the dark ground takes it back; SOFTEN blurs the edges, LINGER lets the field follow its curves slowly. DARKNESS, MATTE (less color, no glare), BANDS (the gradient in steps) and GRAIN keep it in a dark, matte world.',
      CATEGORIES: ['Generator', 'Painterly'],
      INPUTS: [
        { NAME: 'curves', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['my strokes', 'wander', 'people', 'moving things', 'contours'], DEFAULT: 1, LABEL: 'curves from' },
        { NAME: 'count', TYPE: 'float', MIN: 1, MAX: 10, DEFAULT: 4, INTEGER: true, LABEL: 'how many' },
        { NAME: 'speed', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'speed' },
        { NAME: 'drift', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'strokes drift' },
        { NAME: 'people', TYPE: 'long', VALUES: [1, 2, 3, 4], LABELS: ['1', '2', '3', '4'], DEFAULT: 2, LABEL: 'people' },
        { NAME: 'sens', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.9, LABEL: 'sense' },
        { NAME: 'trail', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'path length' },
        { NAME: 'levels', TYPE: 'float', MIN: 2, MAX: 12, DEFAULT: 5, INTEGER: true, LABEL: 'contour levels' },
        { NAME: 'picture', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'picture colors' },
        { NAME: 'tool', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['pencil', 'line', 'arc', 'circle'], DEFAULT: 0, LABEL: 'tool' },
        { NAME: 'width', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.1, LABEL: 'line width' },
        { NAME: 'bend', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.5, LABEL: 'arc bend' },
        { NAME: 'colorPick', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['in turn', 'color 1', 'color 2', 'color 3', 'color 4'], DEFAULT: 0, LABEL: 'draws in' },
        { NAME: 'clear', TYPE: 'event', LABEL: 'clear ▸' },
        { NAME: 'reseed', TYPE: 'event', LABEL: 'new curves ▸' },
        { NAME: 'color1', TYPE: 'color', DEFAULT: [0.62, 0.5, 0.36, 1], LABEL: 'color 1' },
        { NAME: 'color2', TYPE: 'color', DEFAULT: [0.22, 0.3, 0.36, 1], LABEL: 'color 2' },
        { NAME: 'color3', TYPE: 'color', DEFAULT: [0.46, 0.2, 0.17, 1], LABEL: 'color 3' },
        { NAME: 'color4', TYPE: 'color', DEFAULT: [0.38, 0.43, 0.36, 1], LABEL: 'color 4' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0.018, 0.018, 0.022, 1], LABEL: 'ground' },
        { NAME: 'groundOp', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'ground opacity' },
        { NAME: 'sides', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.55, LABEL: 'two sides' },
        { NAME: 'along', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'along the curve' },
        { NAME: 'breathe', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'colors wander' },
        { NAME: 'reach', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.55, LABEL: 'reach' },
        { NAME: 'soften', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'soften' },
        { NAME: 'linger', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.2, LABEL: 'linger' },
        { NAME: 'detail', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['low', 'normal', 'high'], DEFAULT: 1, LABEL: 'detail' },
        { NAME: 'darkness', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'darkness' },
        { NAME: 'matte', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'matte' },
        { NAME: 'bands', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'bands' },
        { NAME: 'grain', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.25, LABEL: 'grain' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'audio' }
      ]
    })}*/`,
    // Where the curves come from and the drawing tools are staging : never dealt. The
    // colors roll through its presets.
    curated: {
      curves: [1, 1], count: [3, 6], speed: [0.15, 0.45], drift: [0.1, 0.4], people: [2, 2], sens: [0.9, 0.9], trail: [0.4, 0.4], levels: [5, 5], picture: [0, 0],
      tool: [0, 0], width: [0.05, 0.25], bend: [0.5, 0.5], colorPick: [0, 0], groundOp: [1, 1],
      sides: [0.3, 0.85], along: [0.2, 0.7], breathe: [0.05, 0.3], reach: [0.4, 0.7], soften: [0.05, 0.35], linger: [0.1, 0.4], detail: [1, 1],
      darkness: [0.15, 0.45], matte: [0.35, 0.75], bands: [0, 0], grain: [0.15, 0.4], audio: [0, 0]
    }
  },
  {
    // Native (engine/CellsSource.ts) : a mass of cells that feeds, splits and folds, grown
    // on the graphics card : cells linked into a sheet (or a line), spring / planar / bulge
    // forces, repulsion, food from light, chance, sound or a picture, splitting past a
    // threshold with the daughter taking one side's links.
    // third-party: Cellular Forms (Lomas 2014)
    id: 'gen-cells',
    name: 'Dividing Cells',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Dividing Cells : a mass of cells that feeds, splits and folds into coral, gut and brain forms. Each cell is linked to the cells it touches, in a closed sheet (MASS) or a closed line (MEMBRANE). Every moment each one moves part of the way toward its links\' rest length (SPRING), the flat place among them (PLANAR) and out along the sheet where its links are squeezed (BULGE), and is pushed off by any cell inside REACH it is not linked to (REPEL). Each cell gathers food (FEED FROM : by chance, from the LIGHT that reaches it, from the sound, or from the brightness of the layer picked as SIDECHAIN where the cell shows) and shares it along its links (SHARE FOOD); past SPLIT AT it splits in two, the daughter taking the links on one side. Fed by the light, the mass buds toward it : drag on the preview to move the light, or set LIGHT. The sound\'s hits feed every cell at once (HITS FEED) and make them throb. When it reaches MAX CELLS it holds, then fades and starts again from a small seed (WHEN FULL), or keeps settling. Drawn as lit balls or a smooth sheet in the same light, with its shadow, or as an X-RAY of the whole mass; the camera orbits it.',
      CATEGORIES: ['Generator', 'Organic'],
      INPUTS: [
        { NAME: 'form', TYPE: 'long', VALUES: [0, 1], LABELS: ['mass', 'membrane'], DEFAULT: 0, LABEL: 'form' },
        { NAME: 'feed', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['chance', 'light', 'sound', 'picture'], DEFAULT: 1, LABEL: 'feed from' },
        { NAME: 'growth', TYPE: 'float', MIN: 0, MAX: 3, DEFAULT: 1, LABEL: 'growth' },
        { NAME: 'split', TYPE: 'float', MIN: 0.3, MAX: 3, DEFAULT: 1, LABEL: 'split at' },
        { NAME: 'share', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'share food' },
        { NAME: 'hits', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'hits feed' },
        { NAME: 'maxCells', TYPE: 'float', MIN: 2, MAX: 500, DEFAULT: 150, INTEGER: true, LABEL: 'max cells (K)' },
        { NAME: 'cycle', TYPE: 'long', VALUES: [0, 1], LABELS: ['start again', 'hold'], DEFAULT: 0, LABEL: 'when full' },
        { NAME: 'hold', TYPE: 'float', MIN: 2, MAX: 60, DEFAULT: 10, LABEL: 'hold (s)' },
        { NAME: 'freeze', TYPE: 'bool', DEFAULT: false, LABEL: 'freeze' },
        { NAME: 'reseed', TYPE: 'event', LABEL: 'new seed ▸' },
        { NAME: 'spring', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'spring' },
        { NAME: 'planar', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.12, LABEL: 'planar' },
        { NAME: 'bulge', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.2, LABEL: 'bulge' },
        { NAME: 'repel', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'repel' },
        { NAME: 'reach', TYPE: 'float', MIN: 0.8, MAX: 2, DEFAULT: 1.3, LABEL: 'reach' },
        { NAME: 'jitter', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.15, LABEL: 'jitter' },
        { NAME: 'flat', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'keep flat' },
        { NAME: 'light', TYPE: 'point2D', DEFAULT: [0.32, 0.88], MIN: [0, 0], MAX: [1, 1], LABEL: 'light' },
        { NAME: 'shadow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.7, LABEL: 'shadow' },
        { NAME: 'look', TYPE: 'long', VALUES: [0, 1], LABELS: ['balls', 'sheet'], DEFAULT: 0, LABEL: 'cells as' },
        { NAME: 'material', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['wax', 'clay', 'wet', 'x-ray'], DEFAULT: 0, LABEL: 'material' },
        { NAME: 'palette', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6], LABELS: ['flesh', 'sea', 'bone', 'moss', 'ember', 'ink', 'orchid'], DEFAULT: 0, LABEL: 'palette' },
        { NAME: 'colorBy', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['generation', 'food', 'age', 'picture'], DEFAULT: 0, LABEL: 'color by' },
        { NAME: 'size', TYPE: 'float', MIN: 0.4, MAX: 2, DEFAULT: 1, LABEL: 'cell size' },
        { NAME: 'rim', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'rim light' },
        { NAME: 'throb', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'throb on hits' },
        { NAME: 'glow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'back glow' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0, 0, 0, 1], LABEL: 'ground' },
        { NAME: 'turn', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'turn' },
        { NAME: 'tilt', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.15, LABEL: 'tilt' },
        { NAME: 'zoom', TYPE: 'float', MIN: 0.3, MAX: 3, DEFAULT: 1, LABEL: 'zoom' },
        { NAME: 'spin', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.12, LABEL: 'spin' },
        { NAME: 'sway', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'sway' }
      ]
    })}*/`,
    // The dice keep it in reach of 60 fps and in its organic range; the form, the feed and
    // what happens when full are staging (its presets move them). The palette and the
    // ground roll through its presets.
    curated: {
      form: [0, 1], feed: [0, 1], growth: [0.8, 1.6], split: [0.8, 1.3], share: [0.05, 0.5], hits: [0.3, 0.7], maxCells: [30, 120], cycle: [0, 0], hold: [6, 14],
      spring: [0.25, 0.5], planar: [0.05, 0.2], bulge: [0.1, 0.35], repel: [0.35, 0.7], reach: [1.1, 1.5], jitter: [0.05, 0.3], flat: [0.7, 1],
      shadow: [0.4, 0.85], look: [0, 1], material: [0, 2], colorBy: [0, 2], size: [0.85, 1.2], rim: [0.15, 0.5], throb: [0.2, 0.5], glow: [0.2, 0.5],
      turn: [-0.3, 0.3], tilt: [-0.1, 0.35], zoom: [0.85, 1.2], spin: [-0.2, 0.2], sway: [0.15, 0.5]
    }
  },
  {
    // Native (engine/ModelSource.ts, meshes engine/modelMesh.ts, files engine/modelParse.ts
    // read in workers/modelWorker.ts) : a 3D object, built in or from a file, lit in the
    // materials Relief and Inflate share. The file rides on the slot (modelPath).
    id: 'gen-model',
    name: 'Model',
    category: 'Generator',
    native: true,
    dice: true, // (a built-in shape needs no file)
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Model : a 3D object turning in front of a camera. SHAPE picks one of fifteen built in (sphere, torus, cylinders, cubes, plane, disc, cone, capsule, the five regular solids, a knot) or the FILE opened in the Inspector or dropped on the layer (glTF / GLB, OBJ, STL, PLY). LOOK draws it solid, as a wireframe, as its edges (creases, open borders and its outline), as points, or solid with its edges. MATERIAL : clay, plastic, metal, brushed metal, chrome, glass, soap film, foil, a lit sphere (MATCAP), flat color, or its normals. TURN, TILT, ROLL set it, SPIN turns it, DISTANCE and FIELD OF VIEW frame it, X and Y move it. WOBBLE bends its surface, AUDIO swells it with the bass and roughens it with the mids. PICTURE puts the layer picked as SKIN on it : wrapped round it, projected on it from the front, reflected in it, or as its lit sphere. The ground lets the layers below show through (its opacity). TRUE DEPTH hands its real depth to Parallax, Pulfrich and Luma Blur in place of the depth AI. SHATTER breaks it into its triangles and gathers them back : on the ONSETS of the sound, on the BEAT (1 beat to 2 bars), on the SHATTER trigger, or held by hand (BROKEN, to modulate for slow dissolves). THROW, SCATTER, SHARD SPIN, GATHER, GRAVITY and DRIFT shape the flight, CRUMBLE lets the shards go one after another, DUST shrinks a share of them into points past DUST AT. CRUDE COAT covers it in crude oil over whatever it is made of : black and wet where thick, the material beneath under the petrol rainbow where the coat thins (its lumps, its edges), CRUDE DRIPS running down it.',
      CATEGORIES: ['Generator', 'Geometry'],
      INPUTS: [
        { NAME: 'shape', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], LABELS: ['sphere', 'torus', 'cylinder', 'open cylinder', 'cube', 'open cube', 'plane', 'disc', 'cone', 'capsule', 'tetrahedron', 'octahedron', 'dodecahedron', 'icosahedron', 'knot', 'file'], DEFAULT: 14, LABEL: 'shape' },
        { NAME: 'segments', TYPE: 'float', MIN: 3, MAX: 128, DEFAULT: 48, LABEL: 'segments' },
        { NAME: 'thickness', TYPE: 'float', MIN: 0.05, MAX: 0.9, DEFAULT: 0.35, LABEL: 'tube' },
        { NAME: 'style', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['solid', 'wireframe', 'edges', 'points', 'solid + edges'], DEFAULT: 0, LABEL: 'look' },
        { NAME: 'material', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], LABELS: ['clay', 'plastic', 'metal', 'brushed metal', 'chrome', 'glass', 'soap film', 'foil', 'matcap', 'flat', 'normals'], DEFAULT: 4, LABEL: 'material' },
        { NAME: 'matcap', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['pearl', 'red wax', 'jade', 'bronze', 'toon'], DEFAULT: 0, LABEL: 'matcap' },
        { NAME: 'color', TYPE: 'color', DEFAULT: [0.78, 0.74, 0.7, 1], LABEL: 'color' },
        { NAME: 'fileColor', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 1, LABEL: 'file colors' },
        { NAME: 'gloss', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'gloss' },
        { NAME: 'cavity', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'cavity' },
        { NAME: 'facets', TYPE: 'bool', DEFAULT: false, LABEL: 'facets' },
        { NAME: 'film', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'oil film' },
        { NAME: 'filmThick', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'film thickness' },
        { NAME: 'flow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'flowing' },
        { NAME: 'flowSpeed', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.3, LABEL: 'flow speed' },
        { NAME: 'rainbow', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.7, LABEL: 'foil rainbow' },
        { NAME: 'flakes', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'foil flakes' },
        { NAME: 'glint', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'foil glints' },
        { NAME: 'crude', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'crude coat' },
        { NAME: 'crudeDrips', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'crude drips' },
        { NAME: 'crudeSheen', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.7, LABEL: 'crude sheen' },
        { NAME: 'turn', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'turn' },
        { NAME: 'tilt', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.1, LABEL: 'tilt' },
        { NAME: 'roll', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'roll' },
        { NAME: 'spin', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.15, LABEL: 'spin' },
        { NAME: 'spinAxis', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['upright', 'across', 'toward you', 'tumble'], DEFAULT: 0, LABEL: 'spins' },
        { NAME: 'distance', TYPE: 'float', MIN: 1.2, MAX: 12, DEFAULT: 4, LABEL: 'distance' },
        { NAME: 'lens', TYPE: 'float', MIN: 10, MAX: 110, DEFAULT: 35, LABEL: 'field of view' },
        { NAME: 'posX', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'x' },
        { NAME: 'posY', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'y' },
        { NAME: 'scale', TYPE: 'float', MIN: 0.1, MAX: 3, DEFAULT: 1, LABEL: 'size' },
        { NAME: 'wobble', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'wobble' },
        { NAME: 'wobbleSize', TYPE: 'float', MIN: 0.3, MAX: 6, DEFAULT: 1.5, LABEL: 'wobble size' },
        { NAME: 'wobbleSpeed', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'wobble speed' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'audio' },
        { NAME: 'lightAngle', TYPE: 'float', MIN: 0, MAX: 6.2832, DEFAULT: 2.36, LABEL: 'light angle' },
        { NAME: 'lightHeight', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.55, LABEL: 'light height' },
        { NAME: 'light', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 1, LABEL: 'light' },
        { NAME: 'ambient', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.2, LABEL: 'ambient' },
        { NAME: 'skin', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'picture' },
        { NAME: 'skinMode', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['wrapped', 'projected', 'reflected', 'as matcap'], DEFAULT: 0, LABEL: 'picture as' },
        { NAME: 'tile', TYPE: 'float', MIN: 0.25, MAX: 8, DEFAULT: 1, LABEL: 'repeat' },
        { NAME: 'scroll', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'scroll' },
        { NAME: 'lineColor', TYPE: 'color', DEFAULT: [0.92, 0.94, 0.95, 1], LABEL: 'line color' },
        { NAME: 'lineWidth', TYPE: 'float', MIN: 0.5, MAX: 6, DEFAULT: 1.2, LABEL: 'line width' },
        { NAME: 'edgeAngle', TYPE: 'float', MIN: 5, MAX: 90, DEFAULT: 30, LABEL: 'crease angle' },
        { NAME: 'hidden', TYPE: 'bool', DEFAULT: false, LABEL: 'hide far lines' },
        { NAME: 'pointSize', TYPE: 'float', MIN: 0.5, MAX: 12, DEFAULT: 2.5, LABEL: 'point size' },
        { NAME: 'fog', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'fog' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0.02, 0.02, 0.025, 1], LABEL: 'ground' },
        { NAME: 'groundOp', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'ground opacity' },
        { NAME: 'depthOut', TYPE: 'bool', DEFAULT: true, LABEL: 'true depth' },
        { NAME: 'breakOn', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['by hand', 'onsets', 'beat', '2 beats', 'bar', '2 bars'], DEFAULT: 0, LABEL: 'break on' },
        { NAME: 'shatter', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.7, LABEL: 'shatter' },
        { NAME: 'broken', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'broken' },
        { NAME: 'throw', TYPE: 'float', MIN: 0, MAX: 3, DEFAULT: 0.8, LABEL: 'throw' },
        { NAME: 'scatter', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'scatter' },
        { NAME: 'shardSpin', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.4, LABEL: 'shard spin' },
        { NAME: 'gather', TYPE: 'float', MIN: 0.2, MAX: 8, DEFAULT: 1.5, LABEL: 'gather (s)' },
        { NAME: 'gravity', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.2, LABEL: 'gravity' },
        { NAME: 'drift', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.2, LABEL: 'drift' },
        { NAME: 'crumble', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'crumble' },
        { NAME: 'dust', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'dust' },
        { NAME: 'dustAt', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'dust at' },
        { NAME: 'dustSize', TYPE: 'float', MIN: 0.5, MAX: 6, DEFAULT: 1.5, LABEL: 'dust size' },
        { NAME: 'shatterNow', TYPE: 'event', LABEL: 'shatter ▸' }
      ]
    })}*/`,
    // The file and the picture are choices made with them in mind, the ground, the
    // depth and the line width are staging : never dealt. The dice turn the shape among
    // the built-in ones only (never to "file"), and the colors roll through the presets.
    curated: {
      shape: [0, 14], segments: [24, 72], thickness: [0.2, 0.55], style: [0, 4], material: [0, 10], matcap: [0, 4], fileColor: [1, 1],
      gloss: [0.3, 0.8], cavity: [0.1, 0.6], film: [0, 0.4], filmThick: [0.2, 0.7], flow: [0, 0.6], flowSpeed: [-0.4, 0.4],
      rainbow: [0.4, 0.9], flakes: [0.3, 0.7], glint: [0.2, 0.7], turn: [-1, 1], tilt: [-0.3, 0.4], roll: [-0.2, 0.2],
      spin: [-0.35, 0.35], spinAxis: [0, 3], distance: [3.2, 5.5], lens: [25, 50], posX: [0, 0], posY: [0, 0], scale: [0.8, 1.2],
      wobble: [0, 0.4], wobbleSize: [0.8, 2.5], wobbleSpeed: [0.1, 0.5], audio: [0, 0], lightAngle: [0, 6.2832], lightHeight: [0.35, 0.75],
      light: [0.8, 1.3], ambient: [0.1, 0.35], skin: [0, 0], skinMode: [0, 0], tile: [1, 1], scroll: [0, 0],
      lineWidth: [1.2, 1.2], edgeAngle: [20, 45], pointSize: [1.5, 4], fog: [0, 0.5], groundOp: [0, 0],
      breakOn: [0, 0], shatter: [0.4, 0.9], broken: [0, 0], throw: [0.3, 1.5], scatter: [0.1, 0.6], shardSpin: [0.1, 0.8],
      gather: [0.8, 3], gravity: [-0.3, 0.6], drift: [0, 0.5], crumble: [0, 0.8], dust: [0, 0.6], dustAt: [0.3, 0.8], dustSize: [1, 2.5]
    }
  },
  {
    // Native (engine/GridMeshSource.ts, the grid and its noise engine/gridMesh.ts) : a
    // shape made as a grid of vertices, deformed by a still noise field it turns
    // through, drawn in a classic draw mode read in the grid's own order. Made first to
    // play the OCTOCOSME visuals (their shards, scribbles and slivers); its first eight
    // presets are that show's looks and stay first (OSC recalls them by number).
    id: 'gen-gridmesh',
    name: 'Grid Mesh',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Grid Mesh : a shape made as a GRID of vertices (X × Y), deformed by a still NOISE field it turns through, and drawn in one of twelve DRAW MODES. The surface modes (tri grid, quad grid) follow the grid; the others read each ROW of the grid as a list and join it as that mode joins any list : a line strip draws each row as a line (rings on a cone seen end on, stripes on a plane), a fan or a polygon throws slivers from the first point of each row, quads and quad strips cut it into shards. The round shapes have their axis toward the camera. The noise is a field on its own small grid, brought to 0..1 and scaled by NOISE GAIN, multiplied into the shape on that grid (vertices repeat or drop : the steps) and crossfaded back by DEFORM (past 1, beyond the noisy shape). The shape spins inside the still field, so the deformation changes as it turns. FRONT and BACK draw each side filled, as lines or as points. AUDIO swells the deformation with the sound, HITS move the noise to a new place on each onset. Another layer can be its SKIN (wrapped by the grid, so it tears with the shape, or projected from the front), and TRUE DEPTH hands its real depth to the depth effects. Two lights over a choice of matte, toon and shiny materials; BLEND AS sets how its own pieces pile up over a transparent ground (normal, add, screen, lighten, exclusion, or the two raw blend factors). Its first eight presets are the OCTOCOSME looks.',
      CATEGORIES: ['Generator', 'Geometry'],
      INPUTS: [
        { NAME: 'shape', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], LABELS: ['sphere', 'torus', 'cylinder', 'open cylinder', 'cube', 'open cube', 'plane', 'circle', 'cone', 'capsule'], DEFAULT: 9, LABEL: 'shape' },
        { NAME: 'dimX', TYPE: 'float', MIN: 2, MAX: 128, DEFAULT: 40, LABEL: 'grid x' },
        { NAME: 'dimY', TYPE: 'float', MIN: 2, MAX: 128, DEFAULT: 40, LABEL: 'grid y' },
        // third-party: Grid Mesh draw-mode names
        { NAME: 'drawMode', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], LABELS: ['tri grid', 'quad grid', 'points', 'lines', 'line strip', 'line loop', 'triangles', 'tri fan', 'tri strip', 'quads', 'quad strip', 'polygon'], DEFAULT: 0, LABEL: 'draw mode' },
        { NAME: 'polyFront', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['filled', 'lines', 'points'], DEFAULT: 0, LABEL: 'front' },
        { NAME: 'polyBack', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['filled', 'lines', 'points'], DEFAULT: 0, LABEL: 'back' },
        { NAME: 'lineWidth', TYPE: 'float', MIN: 1, MAX: 12, DEFAULT: 1, LABEL: 'line width' },
        { NAME: 'pointSize', TYPE: 'float', MIN: 1, MAX: 100, DEFAULT: 4, LABEL: 'point size' },
        { NAME: 'noiseBasis', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17], LABELS: ['saw', 'distance', 'sine', 'cell', 'checker', 'distorted', 'gradient', 'simplex', 'voronoi', 'value (cubic)', 'value (convolution)', 'sparse convolution', 'fractal mono', 'fractal hetero', 'multifractal', 'hybrid multifractal', 'ridged multifractal', 'turbulence'], DEFAULT: 6, LABEL: 'noise' },
        { NAME: 'noiseBlend', TYPE: 'float', MIN: -2, MAX: 6, DEFAULT: 1.5, LABEL: 'deform' },
        { NAME: 'noiseScale', TYPE: 'float', MIN: 0.01, MAX: 10, DEFAULT: 0.9, LABEL: 'noise scale' },
        { NAME: 'noiseSize', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 1.8, LABEL: 'noise gain' },
        { NAME: 'noiseGrid', TYPE: 'float', MIN: 2, MAX: 64, DEFAULT: 20, LABEL: 'noise grid' },
        { NAME: 'noiseX', TYPE: 'float', MIN: -10, MAX: 10, DEFAULT: 0, LABEL: 'noise x' },
        { NAME: 'noiseY', TYPE: 'float', MIN: -10, MAX: 10, DEFAULT: 0, LABEL: 'noise y' },
        { NAME: 'noiseZ', TYPE: 'float', MIN: -10, MAX: 10, DEFAULT: 0, LABEL: 'noise z' },
        { NAME: 'noiseFlip', TYPE: 'bool', DEFAULT: false, LABEL: 'mirror noise' },
        { NAME: 'noiseStill', TYPE: 'bool', DEFAULT: true, LABEL: 'turns in noise' },
        { NAME: 'noiseColor', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'noise in color' },
        { NAME: 'autoNormals', TYPE: 'bool', DEFAULT: true, LABEL: 'surface normals' },
        { NAME: 'audio', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'audio' },
        { NAME: 'hits', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'hits' },
        { NAME: 'spinAxes', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7], LABELS: ['still', 'y', 'z', 'x + y', 'all ×2', 'all', 'x + z', 'y + z'], DEFAULT: 5, LABEL: 'spin axes' },
        { NAME: 'spinSpeed', TYPE: 'float', MIN: -180, MAX: 180, DEFAULT: 10, LABEL: 'spin speed' },
        { NAME: 'shapeRotX', TYPE: 'float', MIN: -180, MAX: 180, DEFAULT: 0, LABEL: 'shape x°' },
        { NAME: 'shapeRotY', TYPE: 'float', MIN: -180, MAX: 180, DEFAULT: 0, LABEL: 'shape y°' },
        { NAME: 'shapeRotZ', TYPE: 'float', MIN: -180, MAX: 180, DEFAULT: 0, LABEL: 'shape z°' },
        { NAME: 'scaleX', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 1, LABEL: 'stretch x' },
        { NAME: 'scaleY', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 1, LABEL: 'stretch y' },
        { NAME: 'scaleZ', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 1, LABEL: 'stretch z' },
        { NAME: 'size', TYPE: 'float', MIN: 0.05, MAX: 6, DEFAULT: 1.2, LABEL: 'size' },
        { NAME: 'tilt', TYPE: 'float', MIN: -180, MAX: 180, DEFAULT: 0, LABEL: 'tilt°' },
        { NAME: 'turn', TYPE: 'float', MIN: -180, MAX: 180, DEFAULT: 0, LABEL: 'turn°' },
        { NAME: 'roll', TYPE: 'float', MIN: -180, MAX: 180, DEFAULT: 0, LABEL: 'roll°' },
        { NAME: 'posX', TYPE: 'float', MIN: -8, MAX: 8, DEFAULT: 0, LABEL: 'x' },
        { NAME: 'posY', TYPE: 'float', MIN: -8, MAX: 8, DEFAULT: 0, LABEL: 'y' },
        { NAME: 'distance', TYPE: 'float', MIN: 1, MAX: 60, DEFAULT: 22, LABEL: 'distance' },
        { NAME: 'lens', TYPE: 'float', MIN: 2, MAX: 120, DEFAULT: 15, LABEL: 'field of view' },
        { NAME: 'skin', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'skin' },
        { NAME: 'skinMode', TYPE: 'long', VALUES: [0, 1], LABELS: ['wrapped', 'from the front'], DEFAULT: 0, LABEL: 'skin as' },
        { NAME: 'tile', TYPE: 'float', MIN: 0.25, MAX: 8, DEFAULT: 1, LABEL: 'skin tile' },
        { NAME: 'scroll', TYPE: 'float', MIN: -2, MAX: 2, DEFAULT: 0, LABEL: 'skin scroll' },
        { NAME: 'color', TYPE: 'color', DEFAULT: [1, 1, 1, 1], LABEL: 'color' },
        { NAME: 'lighting', TYPE: 'bool', DEFAULT: true, LABEL: 'lit' },
        { NAME: 'diffuseModel', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['matte', 'rough matte', 'toon', 'dark rim'], DEFAULT: 0, LABEL: 'diffuse' },
        { NAME: 'specularModel', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['soft', 'sharp', 'toon', 'satin', 'glaze'], DEFAULT: 0, LABEL: 'shine' },
        { NAME: 'specularColor', TYPE: 'color', DEFAULT: [0, 0, 0, 1], LABEL: 'specular color' },
        { NAME: 'shininess', TYPE: 'float', MIN: 0, MAX: 64, DEFAULT: 2, LABEL: 'shininess' },
        { NAME: 'emission', TYPE: 'color', DEFAULT: [0, 0, 0, 1], LABEL: 'emission' },
        { NAME: 'ambientColor', TYPE: 'color', DEFAULT: [0, 0, 0, 1], LABEL: 'ambient color' },
        { NAME: 'roughness', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'roughness' },
        { NAME: 'darkness', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 0.5, LABEL: 'darkness' },
        { NAME: 'toonDiffSize', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'toon size' },
        { NAME: 'toonDiffSmooth', TYPE: 'float', MIN: 0, MAX: 5, DEFAULT: 0.05, LABEL: 'toon softness' },
        { NAME: 'toonSpecSize', TYPE: 'float', MIN: 0, MAX: 5, DEFAULT: 0.5, LABEL: 'toon spot size' },
        { NAME: 'toonSpecSmooth', TYPE: 'float', MIN: 0, MAX: 5, DEFAULT: 0.05, LABEL: 'toon spot edge' },
        { NAME: 'light1Color', TYPE: 'color', DEFAULT: [1, 1, 1, 1], LABEL: 'light 1' },
        { NAME: 'light1Az', TYPE: 'float', MIN: -180, MAX: 180, DEFAULT: 30, LABEL: 'light 1 around' },
        { NAME: 'light1El', TYPE: 'float', MIN: -90, MAX: 90, DEFAULT: 30, LABEL: 'light 1 height' },
        { NAME: 'light2Color', TYPE: 'color', DEFAULT: [0.2, 0.25, 0.4, 1], LABEL: 'light 2' },
        { NAME: 'light2Az', TYPE: 'float', MIN: -180, MAX: 180, DEFAULT: -60, LABEL: 'light 2 around' },
        { NAME: 'light2El', TYPE: 'float', MIN: -90, MAX: 90, DEFAULT: 10, LABEL: 'light 2 height' },
        { NAME: 'ambient', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.2, LABEL: 'ambient' },
        { NAME: 'blendOn', TYPE: 'bool', DEFAULT: true, LABEL: 'blend pieces' },
        { NAME: 'blendMode', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['factors', 'normal', 'add', 'screen', 'lighten', 'exclusion'], DEFAULT: 0, LABEL: 'blend as' },
        { NAME: 'blendSrc', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], LABELS: ['zero', 'one', 'dest color', 'source color', '1 − dest color', '1 − source color', 'source alpha', '1 − source alpha', 'dest alpha', '1 − dest alpha', 'alpha saturate'], DEFAULT: 6, LABEL: 'source factor' },
        { NAME: 'blendDst', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], LABELS: ['zero', 'one', 'dest color', 'source color', '1 − dest color', '1 − source color', 'source alpha', '1 − source alpha', 'dest alpha', '1 − dest alpha', 'alpha saturate'], DEFAULT: 7, LABEL: 'dest factor' },
        { NAME: 'depthTest', TYPE: 'bool', DEFAULT: true, LABEL: 'depth test' },
        { NAME: 'depthOut', TYPE: 'bool', DEFAULT: false, LABEL: 'true depth' },
        { NAME: 'level', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 1, LABEL: 'level' }
      ]
    })}*/`,
    // The dice play the shape, its grid, the draw mode, the noise, the material and the
    // plain blends (exclusion, which cancels where pieces cross, by hand only : it drew
    // most of the dim rolls). The camera, the place, the lights, the raw blend factors, the level,
    // the skin, the sound and the depth are staging : never dealt (a collapsed span keeps
    // the value; the light and glow colors are skipped in randomize.ts). Measured 11-18 :
    // before this, 19 of 24 rolls drew black (the mesh dealt off frame or 60 away, a zero
    // blend factor, the level near 0).
    curated: {
      shape: [0, 9], dimX: [6, 60], dimY: [6, 60], drawMode: [0, 11], polyFront: [0, 2], polyBack: [0, 2], lineWidth: [1.2, 4], pointSize: [2.5, 10],
      noiseBasis: [0, 17], noiseBlend: [0, 3], noiseScale: [0.05, 4], noiseSize: [1.2, 2], noiseGrid: [10, 30], noiseColor: [0, 0.6], autoNormals: [1, 1],
      audio: [0, 0], hits: [0, 0],
      spinAxes: [1, 7], spinSpeed: [-30, 30], scaleX: [0.6, 1.6], scaleY: [0.6, 1.6], scaleZ: [0.6, 1.6], size: [1.2, 2],
      posX: [0, 0], posY: [0, 0], distance: [22, 22], lens: [15, 15], skin: [0, 0], skinMode: [0, 0], tile: [1, 1], scroll: [0, 0],
      lighting: [1, 1], shininess: [1, 12], diffuseModel: [0, 3], specularModel: [0, 4], ambient: [0.3, 0.5], darkness: [0.2, 0.8],
      light1Az: [30, 30], light1El: [30, 30], light2Az: [-60, -60], light2El: [10, 10],
      blendOn: [1, 1], blendMode: [1, 4], blendSrc: [6, 6], blendDst: [7, 7], depthTest: [1, 1], depthOut: [0, 0], level: [1, 1]
    }
  },
  {
    // Native (engine/StrataSource.ts) : a place as a scanner sees it, a cloud of
    // points taken apart and put back together by the sound.
    id: 'gen-strata',
    name: 'Strata',
    category: 'Generator',
    native: true,
    dice: true,
    source: `/*${JSON.stringify({
      DESCRIPTION:
        'Strata : a place as a scanner sees it, a cloud of points, taken apart and put back together by the sound. The CLOUD is one of four places it carries (a colonnade ruin, a grove, a cliff in layers, a nebula), a scan or a model you open (PLY, LAS, LAZ, XYZ, PTS, OBJ, glTF, STL : a phone\'s LiDAR, photogrammetry, survey and science data), or the layer picked as SIDECHAIN lifted by its depth or brightness. STATE runs from NATURAL (the points in their own colors) to STRUCTURAL (the INK color, finer points, the LINKS between neighbors as thin lines). SECTIONS cut planes through it along an axis, lighting what they cross and dimming the rest; they SWEEP, free or on the beat. On the sound\'s hits (or the beat, or the trigger) the cloud BREAKS into blocks that jump along an axis, HOLD, and are put back over REBUILD seconds, in STEPS or smoothly, a broken block showing its structure (REVEAL); a hit can also CUT the whole picture to the other state for a moment. ERODE takes points away (from the top, the bottom, one side), VOXEL snaps them into blocks, and PANELS split the frame into two to four views : from other angles, in the other state, or cut along other axes.',
      CATEGORIES: ['Generator', 'Geometry'],
      INPUTS: [
        { NAME: 'cloud', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['colonnade', 'grove', 'cliff', 'nebula', 'the picture', 'a file'], DEFAULT: 0, LABEL: 'cloud' },
        { NAME: 'raise', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['depth', 'brightness', 'darkness'], DEFAULT: 0, LABEL: 'raised by' },
        { NAME: 'depth', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'depth' },
        { NAME: 'settle', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 0.3, LABEL: 'settle (s)' },
        { NAME: 'density', TYPE: 'float', MIN: 0.02, MAX: 1, DEFAULT: 0.6, LABEL: 'points' },
        { NAME: 'size', TYPE: 'float', MIN: 0.1, MAX: 4, DEFAULT: 1, LABEL: 'size' },
        { NAME: 'shape', TYPE: 'long', VALUES: [0, 1], LABELS: ['square', 'round'], DEFAULT: 1, LABEL: 'shape' },
        { NAME: 'state', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'structural' },
        { NAME: 'ink', TYPE: 'color', DEFAULT: [0.92, 0.94, 0.96, 1], LABEL: 'ink' },
        { NAME: 'ground', TYPE: 'color', DEFAULT: [0, 0, 0, 1], LABEL: 'ground' },
        { NAME: 'gain', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 1, LABEL: 'brightness' },
        { NAME: 'fog', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'fog' },
        { NAME: 'links', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'links' },
        { NAME: 'voxel', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'voxel' },
        { NAME: 'erode', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'erode' },
        { NAME: 'erodeFrom', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['anywhere', 'the top', 'the bottom', 'one side'], DEFAULT: 1, LABEL: 'erode from' },
        { NAME: 'sections', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'sections' },
        { NAME: 'axis', TYPE: 'long', VALUES: [0, 1, 2, 3, 4], LABELS: ['across', 'height', 'depth', 'around', 'from the eye'], DEFAULT: 1, LABEL: 'cut along' },
        { NAME: 'slices', TYPE: 'float', MIN: 1, MAX: 40, DEFAULT: 6, LABEL: 'cuts' },
        { NAME: 'thick', TYPE: 'float', MIN: 0.01, MAX: 0.9, DEFAULT: 0.15, LABEL: 'cut width' },
        { NAME: 'between', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.35, LABEL: 'between' },
        { NAME: 'sweep', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.2, LABEL: 'sweep' },
        { NAME: 'sweepSync', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['free', 'beat', '2 beats', 'bar', '2 bars', '4 bars'], DEFAULT: 0, LABEL: 'sweep sync' },
        { NAME: 'break', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'break' },
        { NAME: 'breakOn', TYPE: 'long', VALUES: [0, 1, 2, 3, 4, 5], LABELS: ['hits', 'beat', '2 beats', 'bar', '2 bars', 'trigger only'], DEFAULT: 0, LABEL: 'break on' },
        { NAME: 'breakAxis', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['across', 'height', 'depth', 'each block its own'], DEFAULT: 0, LABEL: 'break along' },
        { NAME: 'blocks', TYPE: 'float', MIN: 0.02, MAX: 0.6, DEFAULT: 0.12, LABEL: 'block size' },
        { NAME: 'share', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'blocks moved' },
        { NAME: 'hold', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 0.15, LABEL: 'hold (s)' },
        { NAME: 'rebuild', TYPE: 'float', MIN: 0.05, MAX: 8, DEFAULT: 1.5, LABEL: 'rebuild (s)' },
        { NAME: 'steps', TYPE: 'float', MIN: 0, MAX: 16, DEFAULT: 4, LABEL: 'rebuild steps' },
        { NAME: 'reveal', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.6, LABEL: 'reveal' },
        { NAME: 'cut', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0, LABEL: 'cut on a hit' },
        { NAME: 'cutHold', TYPE: 'float', MIN: 0.03, MAX: 3, DEFAULT: 0.25, LABEL: 'cut length (s)' },
        { NAME: 'burst', TYPE: 'event', LABEL: 'break ▸' },
        { NAME: 'panels', TYPE: 'long', VALUES: [1, 2, 3, 4], LABELS: ['1', '2', '3', '4'], DEFAULT: 1, LABEL: 'panels' },
        { NAME: 'panelMode', TYPE: 'long', VALUES: [0, 1, 2, 3], LABELS: ['other angles', 'other state', 'other cuts', 'all three'], DEFAULT: 0, LABEL: 'panels show' },
        { NAME: 'spread', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'angle apart' },
        { NAME: 'gap', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'gap' },
        { NAME: 'turn', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0, LABEL: 'turn' },
        { NAME: 'tilt', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.12, LABEL: 'tilt' },
        { NAME: 'distance', TYPE: 'float', MIN: 0.3, MAX: 4, DEFAULT: 0.95, LABEL: 'distance' },
        { NAME: 'lens', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.5, LABEL: 'lens' },
        { NAME: 'sway', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.3, LABEL: 'sway' },
        { NAME: 'swayRate', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 0.3, LABEL: 'sway rate' },
        { NAME: 'spin', TYPE: 'float', MIN: -1, MAX: 1, DEFAULT: 0.08, LABEL: 'spin' }
      ]
    })}*/`,
    // The dice keep a place (a file or the picture is the player's choice) and a
    // camera that still reads it; panels and cuts on the hit are staging.
    curated: {
      cloud: [0, 3], raise: [0, 1], depth: [0.3, 0.7], settle: [0.2, 0.5], density: [0.4, 0.9], size: [0.6, 1.6], shape: [0, 1],
      state: [0, 1], gain: [0.9, 1.3], fog: [0.1, 0.5], links: [0, 0.6], voxel: [0, 0.3], erode: [0, 0.3], erodeFrom: [0, 3],
      sections: [0, 0.8], axis: [0, 4], slices: [3, 14], thick: [0.06, 0.3], between: [0.1, 0.5], sweep: [-0.4, 0.4], sweepSync: [0, 0],
      break: [0.3, 0.8], breakOn: [0, 0], breakAxis: [0, 3], blocks: [0.06, 0.25], share: [0.3, 0.7], hold: [0.05, 0.4], rebuild: [0.6, 3], steps: [0, 8], reveal: [0.3, 1],
      cut: [0, 0.3], cutHold: [0.1, 0.4], panels: [1, 1], panelMode: [0, 0], spread: [0.5, 0.5], gap: [0.3, 0.3],
      turn: [-0.3, 0.3], tilt: [0, 0.3], distance: [0.6, 1.1], lens: [0.3, 0.7], sway: [0.2, 0.5], swayRate: [0.15, 0.5], spin: [-0.15, 0.15]
    }
  }
]

// The glitch/digital-arts FX vocabulary (brief §5).
export const FX_SHADERS: IsfShader[] = [
  {
    id: 'fx-posterize', name: 'Posterize', category: 'FX', source: posterize,
    curated: { levels: [3, 10], gamma: [0.8, 1.4] }
  },
  {
    id: 'fx-dither', name: 'Dither', category: 'FX', source: dither,
    curated: { levels: [2, 5], scale: [1, 4], amount: [0.6, 1], pattern: [0, 8], color: [0, 2], angle: [0, 3.1416], boil: [0, 0.3] }
  },
  {
    id: 'fx-halftone', name: 'Halftone', category: 'FX', source: halftone,
    curated: { mode: [0, 3], cell: [5, 18], angle: [0, 1.5708], shape: [0, 4], gain: [-0.1, 0.25], soft: [0.05, 0.45], grit: [0, 0.5], misreg: [0, 0.4], amount: [0.85, 1] }
  },
  {
    id: 'fx-riso', name: 'Riso', category: 'FX', source: riso,
    curated: { inks: [2, 3], screen: [0, 2], cell: [2, 6], contrast: [0.9, 1.4], misreg: [0.1, 0.6], drift: [0, 0.4], seed: [0, 100], starve: [0.1, 0.5], tooth: [0.1, 0.5], amount: [0.85, 1] }
  },
  {
    id: 'fx-chroma-shift', name: 'Chroma Shift', category: 'FX', source: chromaShift,
    curated: { amount: [0.002, 0.02], angle: [0, 6.2832] }
  },
  {
    id: 'fx-pixelate', name: 'Pixelate', category: 'FX', source: pixelate,
    curated: { cells: [40, 240], average: [0, 0.6] }
  },
  {
    id: 'fx-displace', name: 'Displace', category: 'FX', source: displace,
    curated: { amount: [0.01, 0.08], scale: [1.5, 8], rate: [0.05, 0.5] }
  },
  {
    id: 'fx-scanlines', name: 'Scanlines', category: 'FX', source: scanlines,
    curated: { count: [200, 900], darkness: [0.1, 0.5], roll: [0, 0.3], moire: [0, 1] }
  },
  {
    id: 'fx-edge', name: 'Edge', category: 'FX', source: edge,
    curated: { gain: [1, 3], blend: [0.3, 1] }
  },
  {
    id: 'fx-grade', name: 'Grade', category: 'FX', source: grade,
    curated: { brightness: [-0.15, 0.15], contrast: [0.8, 1.6], saturation: [0.3, 1.3], lift: [0, 0.08], gamma: [0.8, 1.25] }
  },
  {
    id: 'fx-slice-shuffle', name: 'Slice Shuffle', category: 'FX', source: sliceShuffle,
    curated: { slices: [8, 64], amount: [0.02, 0.25], chance: [0.1, 0.5], rate: [0.1, 0.7], audio: [0, 0.5] }
  },
  {
    id: 'fx-smear', name: 'Smear', category: 'FX', source: smear,
    curated: { reach: [0.02, 0.2], threshold: [0.25, 0.7], angle: [0, 6.2832], smoothing: [0, 1] }
  },
  {
    id: 'fx-palette', name: 'Palette', category: 'FX', source: palette,
    // cycle pinned : a dice never starts the color cycling (Palette closes
    // many randomized master racks).
    curated: { stops: [2, 5], blend: [0, 1], dither: [0, 0.6], mixSrc: [0, 0.4], cycle: [0, 0] }
  },
  {
    id: 'fx-threshold', name: 'Threshold', category: 'FX', source: threshold,
    // Curated level sits LOW: the seed generators live near black, and a
    // mid threshold gates them entirely to black (the Randomize-black bug).
    // invert / alpha key pinned off : on a near-black source an inverted roll
    // whites out the frame, and an alpha-key roll carves it empty.
    curated: { level: [0.08, 0.35], soft: [0.05, 0.3], invert: [0, 0], alphaOut: [0, 0] }
  },
  {
    id: 'fx-solarize', name: 'Solarize', category: 'FX', source: solarize,
    curated: { level: [0.4, 0.8], strength: [0.5, 1], soft: [0.04, 0.3] }
  },
  {
    id: 'fx-glass', name: 'Glass', category: 'FX', source: glass,
    curated: { pattern: [0, 7], scale: [8, 40], angle: [0, 0], depth: [0.25, 0.7], dispersion: [0, 0.6], frost: [0, 0.4], shine: [0.15, 0.55], seams: [0.1, 0.5], lightAngle: [0, 6.2832], drift: [0, 0], evolve: [0, 0.6], columns: [4, 16], rows: [3, 10], squircle: [2.5, 6], gap: [0.03, 0.2], magnify: [1.2, 2.4], lensVary: [0, 0.5] }
  },
  {
    id: 'fx-rain-pane', name: 'Rain on Glass', category: 'FX', source: rainPane,
    curated: { drops: [0.3, 0.8], size: [0.25, 0.7], slide: [0.15, 0.6], trails: [0.3, 0.9], fog: [0.2, 0.7], bend: [0.4, 0.8], shine: [0.2, 0.6] }
  },
  {
    id: 'fx-thinfilm', name: 'Thin Film', category: 'FX', source: thinFilm,
    curated: { thickness: [0.1, 0.6], follow: [0.2, 0.8], swirl: [0.1, 0.6], scale: [1, 5], rate: [0.05, 0.3], lean: [0, 0.6], ior: [1.25, 1.6], keep: [0.3, 0.9], amount: [0.7, 1] }
  },
  {
    id: 'fx-mosh-blocks', name: 'Mosh Blocks', category: 'FX', source: moshBlocks,
    curated: { blocks: [10, 48], amount: [0.05, 0.3], chance: [0.1, 0.5], rate: [0.1, 0.8], freak: [0, 0.5], audio: [0, 0.5] }
  },
  {
    id: 'fx-grain', name: 'Grain', category: 'FX', source: withParasites(grain),
    curated: { amount: [0.05, 0.35], size: [1, 3], chroma: [0, 0.6], parasites: [0.05, 0.5] }
  },
  {
    id: 'fx-streak', name: 'Streak', category: 'FX', source: streak,
    curated: { reach: [0.02, 0.15], angle: [0, 6.2832], smoothing: [0, 1] }
  },
  {
    id: 'fx-sharpen', name: 'Sharpen', category: 'FX', source: sharpen,
    curated: { amount: [0.3, 2] }
  },
  {
    id: 'fx-fold', name: 'Fold', category: 'FX', source: fold,
    // Seam kept off-centre : a centred fold is the symmetry the brief refuses.
    curated: { seam: [0.55, 0.8], offset: [-0.3, 0.3] }
  },
  {
    id: 'fx-transform', name: 'Transform', category: 'FX', source: transform,
    // crop rolls a SHALLOW bite (≤0.2 per edge) : Randomize / Vary reframe with
    // it, but four edges at their max still leave a generous 0.6×0.6 centre, so
    // a dice never chops the frame to slivers. shape and cutout are never rolled.
    curated: {
      zoom: [0.7, 1.6], posX: [-0.3, 0.3], posY: [-0.3, 0.3], rotate: [-0.6, 0.6], shape: [0, 0],
      cropUp: [0, 0.2], cropDown: [0, 0.2], cropLeft: [0, 0.2], cropRight: [0, 0.2], cutout: [0, 0],
      // slide and glide are how you play it : never rolled
      slide: [0, 0], glide: [0, 0]
    }
  },
  {
    id: 'fx-stutter', name: 'Stutter', category: 'FX', source: stutter,
    curated: { rate: [2, 12], chance: [0.2, 0.7], bands: [1, 12], jitter: [0, 0.8], blackout: [0, 0.5] }
  },
  {
    id: 'fx-sync-loss', name: 'Sync Loss', category: 'FX', source: syncLoss,
    curated: { roll: [0.05, 0.8], tear: [0.02, 0.25], bands: [2, 8], rate: [0.1, 0.7] }
  },
  {
    id: 'fx-ntsc', name: 'NTSC', category: 'FX', source: ntsc,
    curated: { artifact: [0.1, 0.6], carrier: [0, 0.9], fringe: [0.05, 0.4], interlace: [0.1, 0.6], fieldHue: [-0.5, 0.5], fieldCrawl: [0, 0.4] }
  },
  {
    id: 'fx-row-echo', name: 'Row Echo', category: 'FX', source: rowEcho,
    curated: { rows: [20, 140], chance: [0.1, 0.6], fade: [0.1, 0.8], rate: [0.1, 0.7], audio: [0, 0.5] }
  },
  {
    id: 'fx-byte-corrupt', name: 'Byte Corrupt', category: 'FX', source: byteCorrupt,
    curated: { depth: [3, 10], scramble: [0.15, 0.7], blocks: [4, 32], warpByte: [0, 0.6], rate: [0.1, 0.7], chaos: [0, 0.6], audio: [0, 0.5] }
  },
  {
    id: 'fx-ringing', name: 'Ringing', category: 'FX', source: ringing,
    curated: { gap: [0.003, 0.02], intensity: [0.3, 1.3], angle: [0, 6.2832] }
  },
  {
    id: 'fx-tracking', name: 'Tracking', category: 'FX', source: tracking,
    curated: {
      band: [0.05, 0.25], position: [0, 1], roll: [0, 0.6], wobble: [0.01, 0.1],
      noise: [0.2, 0.8], rate: [0.2, 0.8], freeze: [0, 0.6], distort: [0, 0.4],
      bleed: [0, 0.5], bleedRange: [0.4, 1.4]
    }
  },
  {
    id: 'fx-motif', name: 'Motif', category: 'FX', source: motif,
    curated: {
      offX: [-0.3, 0.3], offY: [-0.25, 0.25], rotate: [-1.2, 1.2],
      scale: [0.75, 1.15], fade: [0.4, 0.8], audio: [0, 0.4]
    }
  },
  {
    id: 'fx-feedback-zoom', name: 'Feedback Zoom', category: 'FX', source: feedbackZoom,
    // center is never rolled (RANDOMIZE_SKIP) : drift makes it wander instead.
    curated: { zoom: [0.95, 1.08], twist: [-0.08, 0.08], amount: [0.35, 0.85], drift: [0.1, 0.6], edge: [0, 1] }
  },
  {
    id: 'fx-force-lines', name: 'Force Lines', category: 'FX', source: forceLines,
    curated: { lines: [4, 16], shift: [0.005, 0.04], edge: [0.2, 0.8], gate: [0.3, 0.8], amount: [0.6, 1], slide: [0, 2], rate: [0, 0.3], vary: [0, 0.8], audio: [0, 0.5] }
  },
  {
    id: 'fx-aperture', name: 'Aperture', category: 'FX', source: aperture,
    curated: { size: [0.3, 0.9], soft: [0.05, 0.3], flicker: [0, 0.5], rate: [4, 16], couple: [0.2, 0.8], amount: [0.7, 1] }
  },
  {
    id: 'fx-distort', name: 'Distort', category: 'FX', source: distort,
    curated: { amount: [0.1, 0.6], scale: [1, 12], angle: [0, 6.2832], rate: [0.1, 2], audio: [0, 0.5] }
  },
  {
    // A dice leans the plane gently and always tiles it (never ONCE, which can
    // leave the frame mostly empty) : within these ranges the horizon stays out
    // of the frame, so a roll reframes the picture in depth and never opens a hole.
    id: 'fx-perspective', name: 'Perspective', category: 'FX', source: perspective,
    curated: {
      tilt: [-0.15, 0.55], turn: [-0.45, 0.45], roll: [-0.08, 0.08], lens: [0.3, 0.8], zoom: [1, 1.6],
      posX: [-0.2, 0.2], posY: [-0.2, 0.2], bend: [-0.3, 0.3], wave: [0, 0.25], waves: [0.5, 3],
      waveRate: [-0.4, 0.4], repeat: [1, 2], travel: [-0.15, 0.15], drift: [-0.1, 0.1], fog: [0, 0.4],
      shade: [0, 0.5], soften: [0.4, 0.9]
    }
  },
  {
    id: 'fx-slit-buffer', name: 'Slit Buffer', category: 'FX', source: slitBuffer,
    curated: { rate: [0.05, 1], width: [0.01, 0.1], jitter: [0, 0.7], jumps: [0, 0.6], angle: [-0.5, 0.5] }
  },
  {
    id: 'fx-difference-bloom', name: 'Difference Bloom', category: 'FX', source: differenceBloom,
    // (keep from 0.25 : a motion key dealt onto a slow source left the layer black,
    // 3 dice draws of 3 on Membrane; a ghost of the picture now stays behind the glow)
    curated: { gain: [1.5, 6], spread: [0.004, 0.03], keep: [0.25, 0.6], hold: [0.05, 0.4], soft: [0, 1] }
  },
  {
    id: 'fx-triangle-flicker', name: 'Triangle Flicker', category: 'FX', source: triangleFlicker,
    curated: { rate: [1, 12], depth: [0.2, 0.9], hard: [0, 1], swap: [0, 0.6] }
  },
  {
    id: 'fx-colorizer', name: 'Tritone', category: 'FX', source: colorizer,
    // fold reaches 1 now that it only folds the over/under-range (it used to
    // crossfade to the negative, flat at 0.5). invert is never rolled.
    curated: { gain: [0.5, 2.5], bias: [-0.4, 0.4], fold: [0, 1], mixSrc: [0.15, 0.4], invert: [0, 0] }
  },
  {
    // The 16-level color table. The dice keep depth on the positive side (the
    // negative turns a dark ground pale and the blends under it bleach : by hand)
    // and never turn the table (rotate, cycle : a turned table puts a pale color
    // on black, the same bleach; measured 11-28, 48 draws on Swell, Shapes and
    // Murmuration : with them, black shares of 0.8 went to 0 under any blend).
    id: 'fx-colorize', name: 'Colorize', category: 'FX', source: colorize,
    curated: { depth: [0.6, 1], levels: [6, 16], soft: [0, 0.5], rotate: [0, 0], cycle: [0, 0], turns: [2, 5], settle: [0, 0.3] }
  },
  {
    id: 'fx-wavefold', name: 'Wavefold', category: 'FX', source: wavefold,
    curated: { fold: [0.1, 0.8], bias: [-0.3, 0.3], symmetry: [0, 1], wet: [0.4, 1], invert: [0, 0] }
  },
  {
    id: 'fx-rutt', name: 'Rutt', category: 'FX', source: rutt,
    curated: { lines: [40, 160], amp: [0.03, 0.2], width: [0.08, 0.4], color: [0, 1], relief: [0, 1] }
  },
  {
    id: 'fx-crt-screen', name: 'CRT Screen', category: 'FX', source: crtScreen,
    curated: { curve: [0.05, 0.4], aberration: [0.002, 0.02], scanline: [0.1, 0.5], vignette: [0.15, 0.7], corner: [0.02, 0.12], lines: [300, 540], moire: [0, 1] }
  },
  {
    id: 'fx-pixelmask', name: 'Pixelmask', category: 'FX', source: pixelmask,
    curated: { scale: [1.5, 8], amount: [0.3, 0.9] }
  },
  {
    id: 'fx-light-trails', name: 'Light Trails', category: 'FX', source: lightTrails,
    curated: { decay: [0.9, 0.99], drift: [0, 0.012], angle: [0, 6.2832], knee: [0, 0.5] }
  },
  {
    id: 'fx-decay', name: 'Decay', category: 'FX', source: decay,
    curated: { amount: [0.3, 0.8], smear: [0.1, 0.55], chroma: [0.2, 0.75], blocks: [0.1, 0.6], dropout: [0, 0.4], jitter: [0.1, 0.6], headSwitch: [0, 0.7] }
  },
  {
    id: 'fx-abstraction', name: 'Abstraction', category: 'FX', source: abstraction,
    curated: { amount: [0.25, 0.85], disperse: [0.3, 0.9], posterize: [0.2, 0.8], desat: [0.2, 0.8], rate: [0.05, 0.4], coherence: [0, 1] }
  },
  {
    id: 'fx-wide-time', name: 'Wide Time', category: 'FX', source: wideTime,
    curated: {
      width: [12, 140], amount: [0.6, 1], mode: [0, 1],
      soften: [0, 0.4], drift: [-0.006, 0.006], hue: [-0.03, 0.03],
      preserve: [0.3, 0.8]
    }
  },
  {
    id: 'fx-hue-rotate', name: 'Hue Rotate', category: 'FX', source: hueRotate,
    // rate pinned : a dice never sets the whole picture cycling on its own.
    curated: { shift: [0, 1], byLuma: [-0.6, 0.6], rate: [0, 0] }
  },
  {
    id: 'fx-rgb-shift', name: 'RGB Shift', category: 'FX', source: rgbShift,
    curated: { offset: [0.003, 0.04], scale: [0, 0.06], angle: [0, 6.2832], wobble: [0, 0.7], wobRate: [0.15, 0.8] }
  },
  {
    id: 'fx-granular', name: 'Granular', category: 'FX', source: granular,
    curated: { grain: [0.2, 0.8], density: [0.5, 1], scatter: [0, 0.5], rotate: [0, 0.5], smear: [0, 0.6], rate: [0.1, 3], stagger: [0, 1], sizeVar: [0, 0.6], edges: [0, 1], audio: [0, 0.5] }
  },
  {
    // Historically id 'fx-mosaic' (kept stable for saved sessions/presets); the
    // display name is now Tiles, since Mosaïque (node-mosaique) is the concatenative one.
    id: 'fx-mosaic', name: 'Tiles', category: 'FX', source: tiles,
    curated: { grid: [0.2, 0.7], size: [0.5, 1], lumaSize: [0.2, 0.9], soft: [0.02, 0.2], gapMix: [0, 0.4], average: [0, 1], audio: [0, 0.5] }
  },
  {
    id: 'fx-optical-rain', name: 'Optical Rain', category: 'FX', source: opticalRain,
    curated: { amount: [0.3, 0.9], rain: [0.15, 0.7], streak: [0.2, 0.8], columns: [90, 400], disparity: [0.3, 0.9], edges: [0.3, 0.9] }
  },
  {
    id: 'fx-phosphene', name: 'Phosphene', category: 'FX', source: phosphene,
    curated: { sensitivity: [0.3, 0.8], persistence: [0.4, 0.85], strength: [0.35, 0.8], complement: [0.6, 1], threshold: [0.4, 0.7] }
  },
  // ── Frame-store tricks : a stencil over a re-grabbed still, colors by write
  // age, the store's address counters. Their staging switches (sync, flip, the
  // ground, the mirror, the scroll) stay by hand : RANDOMIZE_SKIP in randomize.ts.
  {
    id: 'fx-shatter', name: 'Shatter', category: 'FX', source: shatter,
    curated: { rate: [0.6, 3], pattern: [0, 7], scale: [1, 8], density: [0.35, 0.65], slide: [-1, 1], wet: [0.75, 1] }
  },
  {
    id: 'fx-crawl', name: 'Crawl', category: 'FX', source: crawl,
    curated: { threshold: [0.05, 0.18], fade: [3, 15], wet: [0.6, 1], band: [0.3, 2], cycle: [-0.15, 0.15], steps: [4, 12], stops: [3, 5] }
  },
  {
    id: 'fx-store-zoom', name: 'Store Zoom', category: 'FX', source: storeZoom,
    curated: { zoom: [1, 3.5], stretch: [-0.4, 0.4], magnify: [0, 1], panX: [-0.3, 0.3], panY: [-0.3, 0.3], lines: [128, 400], wide: [1, 1.7], wet: [0.8, 1] }
  },
  {
    id: 'fx-compress', name: 'Compress', category: 'FX', source: compress,
    curated: { block: [6, 16], quality: [0.1, 0.5], ring: [0.2, 0.7], chroma: [0.3, 0.9], grid: [0, 0.3], vary: [0, 0.6], view: [0, 0], gain: [3, 10], under: [0.1, 0.4] }
  },
  {
    id: 'fx-databend', name: 'Databend', category: 'FX', source: databend,
    curated: { bands: [16, 90], shift: [0.03, 0.25], chance: [0.15, 0.5], hold: [0.2, 0.6], channel: [0.2, 0.7], rate: [0.2, 0.7], audio: [0, 0.5] }
  },
  {
    id: 'fx-pixelsort', name: 'Pixel Sort', category: 'FX', source: pixelSort,
    // angle pinned : a dice keeps the classic axis-aligned sort (tilt by hand).
    curated: { low: [0.1, 0.4], high: [0.6, 0.9], length: [0.1, 0.4], angle: [0, 0] }
  },
  // ── Time Glitch, Break, Key, Droste (11-11) ──
  {
    // the tempo sync and the audio are staging : by hand
    id: 'fx-time-glitch', name: 'Time Glitch', category: 'FX', source: timeGlitch,
    curated: {
      time: [0.35, 0.85], mode: [0, 2], drift: [-0.3, 0.4], chaos: [0.2, 0.6], rate: [2, 10], sync: [0, 0],
      blocks: [8, 32], shift: [0.15, 0.7], split: [0.1, 0.6], crush: [0, 0.5], inside: [0.4, 0.9], after: [0.1, 0.5],
      burstLen: [0.4, 1.5], audio: [0, 0], amount: [0.85, 1]
    }
  },
  {
    // A dice never holds a picture broken (hold) : drift, fall or heal, every few
    // seconds, near the middle. Click the preview to break it where you point.
    // EVERY stays past the longest run TIME allows (a fall ends 1.15 x time + 0.5 s
    // after its hit : 3.4 s at 2.5), so an automatic hit never snaps a half-fallen
    // frame whole in one frame.
    id: 'fx-break', name: 'Break', category: 'FX', source: breakFx,
    pointer: { x: 'hitX', y: 'hitY', fire: 'impact', hint: 'click : break the picture here' },
    curated: {
      every: [3.5, 8], sync: [0, 0], after: [1, 3], time: [1, 2.5], force: [0.3, 0.7], shards: [8, 20], rings: [3, 6],
      wander: [0.3, 0.8], broken: [0.2, 0.5], tilt: [0.3, 0.8], refract: [0.2, 0.6], bevel: [0.3, 0.8],
      light: [0, 6.2832], behind: [0, 0.5], scatter: [0.2, 0.7], amount: [1, 1], hitX: [0.35, 0.65], hitY: [0.35, 0.65]
    }
  },
  {
    // Kept out of every dice (randomize.ts HAND_FX) : a key is a staging choice.
    id: 'fx-key', name: 'Key', category: 'FX', source: keyFx,
    curated: { mode: [0, 0], tolerance: [0.2, 0.4], softness: [0.08, 0.25], despill: [0.4, 0.8], choke: [0, 0.3], feather: [0.05, 0.3], amount: [1, 1] }
  },
  {
    // Kept out of every dice (randomize.ts HAND_FX) : the whole frame folded into
    // a spiral reads as a deliberate move, not a texture. Click the preview to
    // set its center.
    id: 'fx-droste', name: 'Droste', category: 'FX', source: droste,
    pointer: { x: 'cx', y: 'cy', drag: true, hint: 'click or drag : the center of the spiral' },
    curated: { scale: [3, 9], strands: [-2, 2], arms: [1, 2], zoom: [-0.3, 0.3], spin: [-0.05, 0.05], twist: [-0.5, 0.5], depth: [0, 1], shape: [0, 1], edge: [0, 0.4], cx: [0.4, 0.6], cy: [0.4, 0.6], amount: [1, 1] }
  },
  {
    // Dye painted on the film, a new painting each drawing. The dice keep it a
    // veil over the picture (cover under the leader), never a strobe : CHANGE and
    // DRAWINGS stay in the shimmer, RESTS never dealt (a rest is a staging choice).
    // Click or drag the preview : a blot of your own where you paint.
    id: 'fx-painted-frames', name: 'Painted Frames', category: 'FX', source: paintedFrames,
    pointer: { x: 'brushX', y: 'brushY', fire: 'dab', drag: true, hint: 'click or drag : paint on the film' },
    curated: {
      rate: [6, 16], change: [0.3, 1], cover: [0.1, 0.5], blots: [0.2, 0.8], size: [0.25, 0.75], density: [0.4, 0.8], rims: [0.3, 0.8],
      smear: [0.1, 0.6], dust: [0, 0.5], mirror: [0, 0], closedEye: [0, 0], pressed: [0, 0], rests: [0, 0],
      audio: [0, 0], seed: [0, 1], amount: [0.8, 1], brushX: [0.5, 0.5], brushY: [0.5, 0.5]
    }
  }
  // PHASE 9 (post-MVP experiment): Cross-FM : a source that takes ANOTHER
  // layer's frame as a video-rate FM input (an A→B→C→A cross-oscillator
  // feedback). Needs engine plumbing (a second image input bound to a layer
  // buffer), so it waits with WebGPU (brief §15.1). Not built here.
]

// The Vibe mastering stage : pinned to the master rack's end (store-locked),
// deliberately NOT in FX_SHADERS so racks and Randomize can't add a second.
export const VIBE_SHADER: IsfShader = {
  id: 'fx-vibe',
  name: 'Vibe Palette',
  category: 'FX',
  source: vibe,
  // Tasteful dice : no over-sharpened, dither-noisy or bleached rolls, and the
  // palette always shows (mixSrc 1 would hide it).
  curated: {
    sharpen: [0, 0.5],
    dither: [0, 0.35],
    saturation: [0.6, 1.4],
    splitTone: [0, 0.5],
    mixSrc: [0, 0.7],
    chroma: [0.25, 0.8]
  }
}

// The Context depth finalizer : pinned AFTER Vibe, also store-locked and kept
// out of FX_SHADERS. Curated ranges keep the Inspector dice tasteful.
export const CONTEXT_SHADER: IsfShader = {
  id: 'fx-context',
  name: 'Context',
  category: 'FX',
  source: context,
  curated: {
    trails: [0, 0.6],
    blur: [0, 0.4],
    bloom: [0.1, 0.7],
    depth: [0.1, 0.7],
    haze: [0, 0.5],
    lightGlow: [0, 0.6],
    lightSize: [0.3, 0.9]
  }
}

// The Finalizer : the last always-on master stage after Context (grade + grain
// + sharpen). Store-locked, kept out of FX_SHADERS.
export const FINALIZER_SHADER: IsfShader = {
  id: 'fx-finalizer',
  name: 'Finalizer',
  category: 'FX',
  source: withParasites(finalizer),
  curated: {
    black: [0, 0.15],
    white: [0.85, 1],
    gamma: [0.8, 1.3],
    rGain: [0.85, 1.15],
    gGain: [0.85, 1.15],
    bGain: [0.85, 1.15],
    sharpen: [0, 0.6],
    grain: [0, 0.3],
    grainSize: [1, 2.5],
    chroma: [0, 0.4],
    parasites: [0, 0.3],
    // The output shaper is a deliberate compositional move : never randomized.
    outShape: [0, 0],
    outFeather: [0, 0],
    outBgSource: [0, 0]
  }
}

// The Import Audio source's look (engine/AudioSource.ts) : a slot of kind
// 'audio' carries this id, so the Inspector, presets, modulation and OSC reach
// its inputs. Not in GENERATORS : it needs a file, never a dice or a theme.
export const AUDIO_SOURCE_SHADER: IsfShader = {
  id: 'gen-audio',
  name: 'Audio',
  category: 'Generator',
  native: true,
  source: `/*${JSON.stringify({
    DESCRIPTION:
      'Audio : a sound file played in the layer like a film (play, loop, the in / out trim, speed, the playhead scrubbed or modulated), the layer showing its waveform. VIEW : the whole file, the loop, or a window scrolling past the playhead. STYLE : filled, outlined or bars. The part already played is lit, the rest dimmed. It plays on Sonify\'s output device; its sound, read at the playhead, can drive any audio modulator (FROM).',
    CATEGORIES: ['Generator'],
    INPUTS: [
      { NAME: 'view', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['whole', 'loop', 'scroll'], DEFAULT: 0, LABEL: 'view' },
      { NAME: 'window', TYPE: 'float', MIN: 0.25, MAX: 30, DEFAULT: 4, LABEL: 'scroll window (s)' },
      { NAME: 'style', TYPE: 'long', VALUES: [0, 1, 2], LABELS: ['filled', 'outline', 'bars'], DEFAULT: 0, LABEL: 'style' },
      { NAME: 'amp', TYPE: 'float', MIN: 0.25, MAX: 4, DEFAULT: 1, LABEL: 'height' },
      { NAME: 'dim', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.55, LABEL: 'unplayed dim' },
      { NAME: 'playhead', TYPE: 'bool', DEFAULT: true, LABEL: 'playhead' },
      { NAME: 'color', TYPE: 'color', DEFAULT: [0.95, 0.75, 0.35, 1.0], LABEL: 'color' },
      { NAME: 'ground', TYPE: 'color', DEFAULT: [0.0, 0.0, 0.0, 1.0], LABEL: 'ground' },
      { NAME: 'volume', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0.8, LABEL: 'volume' },
      { NAME: 'keepPitch', TYPE: 'bool', DEFAULT: false, LABEL: 'keep pitch' }
    ]
  })}*/`,
  curated: { amp: [0.7, 2.2], dim: [0.3, 0.8], window: [1.5, 10] }
}

export const ALL_SHADERS: IsfShader[] = [
  AUDIO_SOURCE_SHADER,
  ...GENERATORS,
  ...FX_SHADERS,
  ...NATIVE_NODES,
  VIBE_SHADER,
  CONTEXT_SHADER,
  FINALIZER_SHADER
]

// Shared GLSL at a shader's include line, whatever its list : "// @dome"
// (lib/dome.glsl : turns and falls on the dome's disc under full-dome fill) and
// "// @grain" (lib/finalGrain.glsl : the Finalizer's grain, which the dome stage
// also draws after the mapping) and "// @blob" (lib/blob.glsl : the organic
// outlines of the point sources' IRREGULAR) and "// @oklab" (lib/oklab.glsl :
// color ramps blended in OKLab / OKLCH). The header is untouched.
for (const s of ALL_SHADERS) {
  if (s.source.includes('// @oklab')) s.source = s.source.replace('// @oklab', oklabLib)
  if (s.source.includes('// @dome')) s.source = s.source.replace('// @dome', domeLib)
  if (s.source.includes('// @blob')) s.source = s.source.replace('// @blob', blobLib)
  if (s.source.includes('// @grain')) s.source = s.source.replace('// @grain', finalGrain)
}

export const SHADER_BY_ID: Record<string, IsfShader> = Object.fromEntries(
  ALL_SHADERS.map((s) => [s.id, s])
)

// ── Menu ordering ─────────────────────────────────────────────────────
// Sources list alphabetically; FX group by their sub-category (from the ISF
// header CATEGORIES), colour first. These drive the pickers only : the raw
// arrays keep their authoring order for Randomize's pools.

export const GENERATORS_ALPHA: IsfShader[] = [...GENERATORS].sort((a, b) =>
  a.name.localeCompare(b.name)
)

// A shader's CATEGORIES, read once : the pickers sort every generator into its
// section on each render, and a regex over the whole shader source (54 of them,
// in 9 menus, 60 times a second while MIDI faders move) cost about a fifth of the
// frame (profiled 11-19). The sources never change after load.
const CATS = new WeakMap<IsfShader, string>()
function categoriesOf(sh: IsfShader): string {
  let c = CATS.get(sh)
  if (c === undefined) {
    c = sh.source.match(/"CATEGORIES"\s*:\s*\[([^\]]*)\]/)?.[1] ?? ''
    CATS.set(sh, c)
  }
  return c
}

/** Generators tagged "Organic" in their ISF CATEGORIES : their own section in
 *  the source picker (living matter : reaction, growth, water, fire, ground). */
export function isOrganicSource(sh: IsfShader): boolean {
  return categoriesOf(sh).includes('"Organic"')
}

/** Generators tagged "Analog" : the analog video-synthesis lineage (oscillators,
 *  ramps, scan processing, beating line fields), their own section in the picker. */
export function isAnalogSource(sh: IsfShader): boolean {
  return categoriesOf(sh).includes('"Analog"')
}

/** Generators tagged "Live" : sources that read the room. (The Body camera's
 *  silhouette is one, but NEEDS puts it under "needs material" first.) */
export function isLiveSource(sh: IsfShader): boolean {
  return categoriesOf(sh).includes('"Live"')
}

/** Generators tagged "Painterly" : painted matter (Oil Cloud, Cloud Study). */
export function isPaintedSource(sh: IsfShader): boolean {
  return categoriesOf(sh).includes('"Painterly"')
}

/** Generators tagged "Geometry" (and not analog video) : lines, grids, dots,
 *  patterns and shapes. */
export function isGeometrySource(sh: IsfShader): boolean {
  return categoriesOf(sh).includes('"Geometry"')
}

export type SourceSection = 'live' | 'needs material' | 'organic' | 'painted' | 'analog' | 'geometry' | 'generators'

/** A generator's section in the source pickers. */
export function sourceSection(sh: IsfShader): SourceSection {
  // the sources that show nothing without films or the camera, together (threeD.ts NEEDS)
  if (NEEDS[sh.id]) return 'needs material'
  return isLiveSource(sh)
    ? 'live'
    : isOrganicSource(sh)
      ? 'organic'
      : isPaintedSource(sh)
        ? 'painted'
        : isAnalogSource(sh)
          ? 'analog'
          : isGeometrySource(sh)
            ? 'geometry'
            : 'generators'
}

/** The icon a source shows in the pickers, beside the camera and capture
 *  entries it lists with (only the Live ones have one). */
export function sourceIcon(id: string): string | undefined {
  return id === 'gen-silhouette' ? '👤 ' : undefined
}

/** Generators in picker order : living matter, painted matter, analog video,
 *  geometry, then every other generator, alphabetical within each section. */
// (sorted once per list : the pickers ask on every render, and the lists are fixed)
const ORDERED = new WeakMap<IsfShader[], IsfShader[]>()
export function inPickerOrder(list: IsfShader[]): IsfShader[] {
  const hit = ORDERED.get(list)
  if (hit) return hit
  const rank: Record<SourceSection, number> = { live: -2, 'needs material': -1, organic: 0, painted: 1, analog: 2, geometry: 3, generators: 4 }
  const out = [...list].sort(
    (a, b) => rank[sourceSection(a)] - rank[sourceSection(b)] || a.name.localeCompare(b.name)
  )
  ORDERED.set(list, out)
  return out
}

// A shader's display group = its first CATEGORIES tag that isn't the top-level
// "FX" (Color, Glitch, Distortion, …).
function fxGroup(sh: IsfShader): string {
  const m = sh.source.match(/"CATEGORIES"\s*:\s*\[([^\]]*)\]/)
  if (!m) return 'Other'
  // (quotes and outer spaces off : a group may be two words, "Frame Store")
  const cats = m[1].split(',').map((x) => x.replace(/["']/g, '').trim())
  return cats.find((c) => c && c !== 'FX') ?? 'Other'
}

/** FX bucketed by sub-category : groups AND shaders alphabetical (matching the
 *  alphabetical sources list), so any new group (e.g. Convolution) slots in. */
export const FX_GROUPS: Array<{ group: string; shaders: IsfShader[] }> = (() => {
  const buckets = new Map<string, IsfShader[]>()
  // Native convolution nodes appear in the picker alongside FX (their own group).
  for (const sh of [...FX_SHADERS, ...NATIVE_NODES]) {
    const g = fxGroup(sh)
    if (!buckets.has(g)) buckets.set(g, [])
    buckets.get(g)!.push(sh)
  }
  return [...buckets.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([group, shaders]) => ({
      group,
      shaders: [...shaders].sort((x, y) => x.name.localeCompare(y.name))
    }))
})()

/** Source lookup the engine's syncFromState consumes. */
export function shaderSourceById(id: string): string | null {
  return SHADER_BY_ID[id]?.source ?? null
}

/** Randomize's range for one input: curated if present, else declared. */
export function curatedRange(
  shaderId: string,
  input: string,
  declared: [number, number]
): [number, number] {
  return SHADER_BY_ID[shaderId]?.curated?.[input] ?? declared
}
