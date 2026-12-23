// Sonify engine (the S page's sound half). Owns the AudioContext + the single
// `soni` AudioWorklet (see soniWorklet.ts), the two image taps, the note
// quantizer tables, flow analysis, output-device routing (setSinkId) and the
// recording tap (a MediaStreamDestination the recorder can mix in).
//
// Data path per frame (App loop → engine.tick):
//   Compositor.readSonifyGrids(taps) → 96×96 RGBA per tap, one readback → luma Uint8Array →
//   transferred to the worklet (~9KB @ 30Hz per tap). The readback is
//   asynchronous, so a tap's grid is a frame or two behind the picture and the
//   first call after a voice switches on returns nothing (that tick is skipped,
//   same as a tap with no source yet). The FLOW voice's motion
//   field is computed HERE on the luma grids (block matching cur vs prev),
//   median-thresholded, converted to grain events with per-event random onset
//   dither across the frame interval (Pelletier), pitch quantized via the
//   active scale table, then posted to the worklet.

import { registerSonifyModBase, sonifyModValues } from '../engine/modulation'
import { soniBar, soniBeats } from './soniClock'
import { SONI_WORKLET_URL, SYNTH_ENGINE_URL } from './soniWorklet'
import { CollageVoice, type CollageSoundSet } from './collageVoice'
import type { AssembleSoundInfo } from '../engine/AssembleSource'
import { SPACE_MAX_CH, pictureToDirection } from '@shared/spatial'
import type { DomeConfig } from '@shared/dome'
import { defaultEq, normalizeEq, type SoniEq } from './eqMath'
import { CH_DEFAULT, InputPick, isDefaultPick, outputRoute, pickFits, type ChPick } from './channelPick'
import { AUDIO_FORMAT_DEFAULT, contextOptions, formatKey, latencyOf, type AudioFormat, type LatencyInfo } from './audioFormat'
import { SYNTH_DEPTH_PARAMS, SynthPlayer, defaultSynth, normalizeSynth, synthSound, type SynthCfg } from './synthPlay'
import { SIGNAL_DEPTH_PARAMS, defaultSignalPatch, normalizeSignalPatch, signalHit, signalModOf, signalPlayerCfg, type SignalRow } from './signalPlay'

export const GRID = 96
// Signal's grains play this long after their step : a fixed latency, longer
// than a frame (50 ms covers a 24 Hz display), so every grain keeps the
// clock's spacing whatever the frame times did.
const SIG_AHEAD = 0.05
const FLOW_BLOCK = 8 // grid px per flow block → 12×12 blocks
const FLOW_BLOCKS = GRID / FLOW_BLOCK

export type SoniEventMode = 'spatial' | 'motion' | 'blend'
// The eighteen scales of Berklee's scale reference (major, minor, harmonic
// minor, the seven modes, the major and minor pentatonics and blues, whole
// tone, the two diminished, chromatic). Major and ionian are the same notes,
// as are minor and aeolian : both names are kept (the key sequencer compares
// scales by their notes, see sameNotes). The ids are saved and sent over OSC
// (an int is an index here) : the first eight keep their places, new ones
// come after. 'pentatonic' is the MINOR pentatonic (its old id). Menus show
// SCALE_ORDER, with SCALE_LABEL.
export type SoniScale =
  | 'chromatic' | 'major' | 'minor' | 'pentatonic' | 'wholetone' | 'dorian' | 'phrygian' | 'lydian'
  | 'harmonicminor' | 'ionian' | 'mixolydian' | 'aeolian' | 'locrian'
  | 'majorpentatonic' | 'majorblues' | 'minorblues' | 'dimwh' | 'dimhw'
export const SONI_SCALES: SoniScale[] = [
  'chromatic', 'major', 'minor', 'pentatonic', 'wholetone', 'dorian', 'phrygian', 'lydian',
  'harmonicminor', 'ionian', 'mixolydian', 'aeolian', 'locrian',
  'majorpentatonic', 'majorblues', 'minorblues', 'dimwh', 'dimhw'
]
/** The menus' order : the reference's. */
export const SCALE_ORDER: SoniScale[] = [
  'major', 'minor', 'harmonicminor',
  'ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian',
  'majorpentatonic', 'pentatonic', 'majorblues', 'minorblues',
  'wholetone', 'dimwh', 'dimhw', 'chromatic'
]
export const SCALE_LABEL: Record<SoniScale, string> = {
  chromatic: 'chromatic', major: 'major', minor: 'minor', pentatonic: 'minor pentatonic',
  wholetone: 'whole tone', dorian: 'dorian', phrygian: 'phrygian', lydian: 'lydian',
  harmonicminor: 'harmonic minor', ionian: 'ionian', mixolydian: 'mixolydian', aeolian: 'aeolian',
  locrian: 'locrian', majorpentatonic: 'major pentatonic', majorblues: 'major blues',
  minorblues: 'minor blues', dimwh: 'diminished W-H', dimhw: 'diminished H-W'
}
export const SCALE_STEPS: Record<SoniScale, number[]> = {
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic: [0, 3, 5, 7, 10], // the minor pentatonic
  wholetone: [0, 2, 4, 6, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  harmonicminor: [0, 2, 3, 5, 7, 8, 11],
  ionian: [0, 2, 4, 5, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  majorpentatonic: [0, 2, 4, 7, 9],
  majorblues: [0, 2, 3, 4, 7, 9], // 1 2 b3 3 5 6
  minorblues: [0, 3, 5, 6, 7, 10], // 1 b3 4 b5 5 b7
  dimwh: [0, 2, 3, 5, 6, 8, 9, 11], // whole, half, ...
  dimhw: [0, 1, 3, 4, 6, 7, 9, 10] // half, whole, ...
}
/** Ten characters at most : the Sonify bar's menu, which a native select sizes
 *  to its longest option (the full names pushed the bar onto two rows; the old
 *  ids topped out at ten, "pentatonic"). */
export const SCALE_SHORT: Record<SoniScale, string> = {
  chromatic: 'chromatic', major: 'major', minor: 'minor', pentatonic: 'min pent', wholetone: 'wholetone',
  dorian: 'dorian', phrygian: 'phrygian', lydian: 'lydian', harmonicminor: 'harmonic', ionian: 'ionian',
  mixolydian: 'mixolydian', aeolian: 'aeolian', locrian: 'locrian', majorpentatonic: 'maj pent',
  majorblues: 'maj blues', minorblues: 'min blues', dimwh: 'dim W-H', dimhw: 'dim H-W'
}
/** Five characters at most : the key sequencer's chips and steps (M major, m minor). */
export const SCALE_ABBR: Record<SoniScale, string> = {
  chromatic: 'chr', major: 'maj', minor: 'min', pentatonic: 'm.pnt', wholetone: 'whole',
  dorian: 'dor', phrygian: 'phr', lydian: 'lyd', harmonicminor: 'h.min', ionian: 'ion',
  mixolydian: 'mix', aeolian: 'aeo', locrian: 'loc', majorpentatonic: 'M.pnt',
  majorblues: 'M.blu', minorblues: 'm.blu', dimwh: 'dimWH', dimhw: 'dimHW'
}
/** Two scales with the same notes (major and ionian, minor and aeolian). */
export const sameNotes = (a: SoniScale, b: SoniScale): boolean => a === b || SCALE_STEPS[a].join() === SCALE_STEPS[b].join()
/** A scale from a typed or sent name : its id or its label, any case, spaces
 *  and dashes ignored ("harmonic minor", "Diminished W-H", "minorpentatonic"). */
export function scaleFromName(text: string): SoniScale | null {
  const t = text.toLowerCase().replace(/[\s_-]/g, '')
  for (const s of SONI_SCALES) if (s === t || SCALE_LABEL[s].replace(/[\s_-]/g, '').toLowerCase() === t) return s
  if (t === 'diminishedwh' || t === 'wholehalf') return 'dimwh'
  if (t === 'diminishedhw' || t === 'halfwhole') return 'dimhw'
  return null
}

export interface SoniTap {
  kind: 'master' | 'layer'
  layer: number
}
export interface SoniConfig {
  on: boolean
  master: number
  sinkId: string
  // quantizer
  root: number // 0..11 (C..B)
  rootOct: number // 1..6 : the octave the root sits in (a global transpose; 3 = no shift)
  scale: SoniScale
  spectra: {
    on: boolean; tap: number; gain: number; pan: number
    sweepOn: boolean; sweepHz: number; sync: boolean; x: number
    // reading PATH (0 horizontal · 1 vertical · 2 radial · 3 spiral) + PACE
    // (0 = even sweep … breathing rubato : slow at the edges, rushing the middle).
    path: number; pace: number
    gamma: number; breath: number; loOct: number; hiOct: number; quantize: boolean
  }
  orbit: {
    on: boolean; tap: number; gain: number; pan: number
    note: number // MIDI-ish note number when quantized
    freq: number // free Hz when not
    quantize: boolean
    ratio: number; cx: number; cy: number; rx: number; ry: number
    drive: number; smooth: number
  }
  flow: {
    on: boolean; tap: number; gain: number; pan: number
    sense: number; density: number; dur: number; noise: number
    // colour → grain timbre : saturation brightens, hue tints (warm = sub-octave
    // body, cool = octave-up shimmer). 0 = the plain sine↔noise grain.
    colour: number
    loOct: number; hiOct: number; quantize: boolean
  }
  // Events (Aural-Mirror register) : edges / motion → discrete plucked notes.
  events: {
    on: boolean; tap: number; gain: number; pan: number
    mode: SoniEventMode // what fires a note : spatial edges, motion, or both
    sense: number // detection threshold (higher = more events)
    density: number // max events per instant
    decay: number // base note decay 0..1
    highs: number // 'highs decay sooner' amount 0..1
    wave: number // 0 sine · 1 triangle · 2 saw · 3 square
    loOct: number; hiOct: number; quantize: boolean
  }
  raster: {
    on: boolean; tap: number; gain: number; pan: number
    note: number; freq: number; quantize: boolean
    rx: number; ry: number; rw: number; rh: number; smooth: number; tone: number
  }
  sstv: {
    on: boolean; tap: number; gain: number; pan: number
    lineHz: number; sync: boolean; dev: number; syncLev: number
  }
  filter: {
    on: boolean; tap: number; gain: number; pan: number
    q: number; noise: number; lineIn: boolean
    // what the line-in is : an audio input (the default), or the Audio Layer
    lineFrom?: 'input' | 'layer'
    // 0 = free noise · up = a frozen stretch of noise replayed, ~400 ms (a
    // flutter) down to 5 ms (a buzz)
    loop: number
    sweepOn: boolean; sweepHz: number; x: number; gamma: number
    path: number; pace: number // reading path + breathing pace (see spectra)
    loOct: number; hiOct: number; quantize: boolean
  }
  // third-party: Aural Mirror (an inspiration, no code)
  // Chord bank (Aural Mirror's additive layer) : a few scale-tuned oscillators,
  // each following the brightness of a horizontal band → a sustained chord that
  // swells and fades with the image (sings even on a STILL frame).
  // SIGNAL : scan heads read the picture as bits on a clock, and every cell
  // they cross that is brighter than `thresh` fires one micro-grain. The
  // picture IS the pattern : nothing here is a stored rhythm.
  signal: {
    on: boolean; tap: number; gain: number; pan: number
    wave: number // 0 pip · 1 damped · 2 noise · 3 click · 4 fm · 5 square · 6 tri · 7 pink · 8 ping
    decay: number // 0..1 -> 0.2 ms .. 500 ms (the window, for pip and ping)
    tone: number // 0..1 the noise waves' lowpass
    fm: number // 0..1 FM depth (the fm wave)
    heads: number // 1..4 read heads, each on its own band of the bar
    rate: number // steps per second, or per beat when synced
    sync: boolean
    steps: number // positions in one sweep of a head (its resolution)
    spread: number // 0..1 : how far the heads' sweeps diverge (the polymeter)
    thresh: number // 0..1 : what brightness counts as a mark
    density: number // 0..1 : how many marks one head may fire per step
    path: number // 0 horizontal · 1 vertical · 2 radial · 3 spiral (as Spectra)
    loOct: number; hiOct: number
    snap: number // 0 free frequency .. 1 on the global scale
    // PLAY : who plays the grains. 'heads' : the read heads above (the scan of
    // marks on a clock). 'picture' : PICTURE PLAY, the picture's moving things
    // (found as the Synth finds them, signalPlay.ts), each hit shaped by the
    // eight patchbay rows; heads, steps, spread, thresh, density and path rest.
    play: 'heads' | 'picture'
    pmode: 'height' | 'keyboard' | 'radial' // where a thing's pitch comes from
    tie: boolean // false STRIKE : a thing ticks grains on the clock · true TIE : one held grain a thing
    sens: number // 0..1 how much movement counts as a thing
    picture: number // 0..1 every patchbay depth scaled
    patch: SignalRow[] // 8 rows : velocity, decay, tone, fm, wave, rate, pan, chance
  }
  chord: {
    on: boolean; tap: number; gain: number; pan: number
    voices: number // 3..16 notes, spread across the octave range
    loOct: number; hiOct: number
    gamma: number // brightness contrast
    spread: number // stereo fan across the bank
    attack: number; release: number // swell / fade seconds
    tone: number // 0 sine … 1 brighter (soft-clip harmonics)
    // WAVES (as the Collage's Ring bank) : a travelling sine of level across the
    // notes; rate 0..1 (free Hz, or a division when synced : 0 free · 1 straight
    // · 2 triplet · 3 dotted)
    waves: number; wavesRate: number; wavesSync: number
    // NOISE : a smooth pink noise blended in (0 = the plain chord), a band on
    // each note riding its swell and its waves; AIR = the band width, from a
    // narrow pitched breath (0) to a wide pink wash (1).
    noise: number; air: number
  }
  // Collage : the films of a Collage source heard all at once (collageVoice.ts).
  // Each piece pans by its place in the frame and rings through a harmonic
  // resonator tuned to the key/scale by its distance from the centre (centre =
  // loOct's root, the frame's edge = hiOct's top). No tap : it hears the films.
  collage: {
    on: boolean; gain: number; pan: number
    reso: number // 0 = the plain films · 1 = only the resonances
    ring: number // how sharply each resonator rings (Q)
    bright: number // weight of the 2nd and 3rd harmonics
    width: number // stereo spread (0 = all centre · 1 = the frame's width)
    // THE FILMS IN, before everything (a windy or hot recording) :
    inGain: number // dB, -24..+12 : the films' level into the resonators (and the voice)
    hp: number // Hz, 20..1000 : a high-pass on every film, 24 dB/oct (20 = off) : wind rumble
    lp: number // Hz, 1000..20000 : a low-pass (20000 = off) : crackle, hiss
    hpSlope: 12 | 24 // dB/oct of the high-pass (one Butterworth section, or two)
    lpSlope: 12 | 24 // dB/oct of the low-pass
    ringIn: number // dB, -24..+12 : how hard the films drive the Ring bank (its wet and its clip)
    comp: number // 0..1 : ONE leveler on all the films (0 = off) : the loud ones down, the quiet up
    loOct: number; hiOct: number
    // RING BANK : a 48-band resonant filterbank on the whole voice,
    // its bands on the key / scale over loOct..hiOct. bank = wet (0 = the plain
    // voice, as before); bankSend = add it on top instead of crossfading.
    bank: number; bankSend: boolean
    decay: number // ring time 12 ms .. 10 s
    choke: boolean // false SUSTAIN (shape before the ring) · true CHOKE (after)
    cutoff: number; peak: number
    slope: number // 0 low-pass · 0.5 band-pass · 1 high-pass
    tone: number; tilt: number // −1..1
    waves: number; wavesRate: number; wavesSync: number
    noise: number; noiseRate: number; noiseSync: number
    detune: number // band wobble + random walk, the two sides opposite (stereo)
    voicing: number // 0 Clean · 1 SEM · 2 MS-20 · 3 Steiner · 4 K35
  }
  // Assemblage : an edit's own sound, cut with the picture (a second
  // collageVoice.ts). Each cut plays its clip's ORIGINAL file from its in
  // point; the clip's place in the corpus map gives its note (the map's centre
  // = loOct's root, the edge = hiOct's top) and its pan. The Collage chain :
  // in, filters, comp, resonators, Ring bank; and a strike at every cut.
  assemblage: SoniConfig['collage'] & {
    accent: number // 0..1 : the resonators struck at every cut
    tape: boolean // a clip's speed changes its pitch (tape) instead of keeping it
    // 0..1 : how much the shot on screen shapes the tone, from its corpus
    // descriptors (detail -> harmonics, grain -> a broader ring, motion -> the
    // accent). 0 (the default) : the sliders alone.
    look?: number
  }
  // Shared FX tail (send/return) : the whole mix feeds an analog delay (ported from
  // Essaim) → the Nappe / Strates FDN reverb (written from the FDN literature).
  // `send` scales the input.
  fx: {
    send: number
    // BBD delay
    dlyMix: number; dlyTime: number; dlyFb: number; dlyTone: number; dlyMode: number
    // reverb (shared)
    rvMode: number; rvMix: number; rvSize: number; rvDecay: number; rvDamp: number
    rvPre: number; rvMod: number; rvModRate: number; rvWidth: number; rvLocut: number; rvFreeze: boolean
    rvDiff: number; rvLowDamp: number // Nappe
    rvCross: number; rvLowMult: number; rvHighMult: number // Strates
  }
  // The Synth (synthPlay.ts, synth.engine.js) : the moving things in the
  // picture play it, each one a voice; its place picks the note, its looks
  // shape the sound through the picture patchbay. Voice 11.
  synth: SynthCfg
  // Per-voice DJ filter for the mixer page (one per voice, BY INDEX :
  // spectra·orbit·flow·events·raster·sstv·filter·chord·collage·signal·
  // assemblage·synth). Signal is appended at 9 so a saved session's channels
  // stay on their voices; the UI shows it before Chord all the same. 0.5 =
  // bypass, <0.5 lowpass sweep, >0.5 highpass sweep. Volume is each voice's
  // own `gain`. A config saved with fewer entries keeps them (readers pad).
  mixFilter: number[]
  taps: [SoniTap, SoniTap]
  // The output EQ (eqMath.ts) : after everything, on the way to the speakers
  // only (recordings are taken before it), to tune the room.
  eq: SoniEq
}

export function defaultSoniConfig(): SoniConfig {
  return {
    on: false,
    master: 0.8,
    sinkId: '',
    root: 0,
    rootOct: 3,
    scale: 'minor',
    spectra: { on: true, tap: 0, gain: 0.5, pan: 0, sweepOn: true, sweepHz: 0.25, sync: false, x: 0.5, path: 0, pace: 0, gamma: 1.8, breath: 0, loOct: 2, hiOct: 7, quantize: true },
    orbit: { on: false, tap: 0, gain: 0.5, pan: 0, note: 45, freq: 110, quantize: true, ratio: 1, cx: 0.5, cy: 0.5, rx: 0.25, ry: 0.25, drive: 1, smooth: 0.5 },
    flow: { on: false, tap: 0, gain: 0.6, pan: 0, sense: 0.4, density: 0.5, dur: 0.09, noise: 0.15, colour: 0.6, loOct: 3, hiOct: 6, quantize: true },
    events: { on: false, tap: 0, gain: 0.6, pan: 0, mode: 'blend', sense: 0.5, density: 0.4, decay: 0.35, highs: 0.6, wave: 1, loOct: 3, hiOct: 6, quantize: true },
    raster: { on: false, tap: 0, gain: 0.4, pan: 0, note: 45, freq: 110, quantize: true, rx: 0.35, ry: 0.35, rw: 0.3, rh: 0.3, smooth: 0, tone: 0.6 },
    sstv: { on: false, tap: 0, gain: 0.4, pan: 0, lineHz: 12, sync: false, dev: 1, syncLev: 0.5 },
    filter: { on: false, tap: 0, gain: 0.6, pan: 0, q: 0.5, noise: 0.5, lineIn: false, loop: 0, sweepOn: false, sweepHz: 0.25, x: 0.5, gamma: 1.6, path: 0, pace: 0, loOct: 1, hiOct: 8, quantize: false },
    signal: { on: false, tap: 0, gain: 0.6, pan: 0, wave: 0, decay: 0.3, tone: 0.6, fm: 0.4, heads: 2, rate: 8, sync: false, steps: 16, spread: 0.5, thresh: 0.5, density: 0.35, path: 0, loOct: 4, hiOct: 8, snap: 1, play: 'heads', pmode: 'height', tie: false, sens: 0.5, picture: 0.8, patch: defaultSignalPatch() },
    chord: { on: false, tap: 0, gain: 0.6, pan: 0, voices: 7, loOct: 2, hiOct: 6, gamma: 1.6, spread: 0.6, attack: 0.4, release: 0.8, tone: 0.3, waves: 0, wavesRate: 0.4, wavesSync: 0, noise: 0, air: 0.4 },
    collage: {
      on: false, gain: 0.7, pan: 0, reso: 0.5, ring: 0.5, bright: 0.5, width: 1, inGain: 0, hp: 20, lp: 20000, hpSlope: 24, lpSlope: 24, ringIn: 0, comp: 0, loOct: 2, hiOct: 6,
      bank: 0, bankSend: false, decay: 0.5, choke: false, cutoff: 1, peak: 0, slope: 0, tone: 0, tilt: 0,
      waves: 0, wavesRate: 0.5, wavesSync: 0, noise: 0, noiseRate: 0.5, noiseSync: 0, detune: 0, voicing: 0
    },
    assemblage: {
      on: false, gain: 0.7, pan: 0, reso: 0.3, ring: 0.5, bright: 0.5, width: 0.8, inGain: 0, hp: 20, lp: 20000, hpSlope: 24, lpSlope: 24, ringIn: 0, comp: 0, loOct: 2, hiOct: 6,
      bank: 0, bankSend: false, decay: 0.5, choke: false, cutoff: 1, peak: 0, slope: 0, tone: 0, tilt: 0,
      waves: 0, wavesRate: 0.5, wavesSync: 0, noise: 0, noiseRate: 0.5, noiseSync: 0, detune: 0, voicing: 0,
      accent: 0.4, tape: true, look: 0
    },
    fx: {
      // on, low : a touch of room on everything from the first sound
      send: 0.05,
      dlyMix: 0.35, dlyTime: 0.3, dlyFb: 0.35, dlyTone: 0.5, dlyMode: 1,
      rvMode: 0, rvMix: 0.6, rvSize: 0.6, rvDecay: 0.6, rvDamp: 0.3, rvPre: 20, rvMod: 6, rvModRate: 0.5,
      rvWidth: 1, rvLocut: 220, rvFreeze: false, rvDiff: 0.85, rvLowDamp: 0.5,
      rvCross: 0.3, rvLowMult: 1, rvHighMult: 1
    },
    mixFilter: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
    taps: [{ kind: 'master', layer: 0 }, { kind: 'layer', layer: 0 }],
    eq: defaultEq(),
    // LAST : a session's export leaves it out while it is untouched (see
    // sessionSonify), so a session that never used the Synth saves the same
    // bytes it always did.
    synth: defaultSynth()
  }
}

const sameJson = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** A Sonify config as a session saves it : the Synth's block left out while
 *  it is the default (never touched), and the twelfth mixer channel (the
 *  Synth's) while it is at bypass, so a session that never used the Synth is
 *  saved byte for byte as before it existed. Loading fills them back in. */
export function sessionSonify(c: SoniConfig): SoniConfig {
  const out = { ...c } as Partial<SoniConfig>
  if (!c.synth || sameJson(normalizeSynth(c.synth), defaultSynth())) delete out.synth
  if (Array.isArray(c.mixFilter) && c.mixFilter.length === 12 && c.mixFilter[11] === 0.5) out.mixFilter = c.mixFilter.slice(0, 11)
  return out as SoniConfig
}

const noteFreq = (n: number): number => 440 * Math.pow(2, (n - 69) / 12)
/** The quantizer root, shifted by the global root-octave (a whole-instrument
 *  transpose in octaves; rootOct 3 = no shift). Used by every scale-table build. */
const effRoot = (cfg: SoniConfig): number => cfg.root + 12 * ((cfg.rootOct ?? 3) - 3)

// Simple scalar mod targets : param → [voice sub-config, field]. These map
// directly onto a config field (unlike the probe positions / pitches, which have
// custom handling). Drives withSonifyParam, the base getter, and the tick overlay,
// so adding a modulatable param is one line here (+ a DESC + a chip in the UI).
/** A note table read at `n` evenly spaced places (log-interpolated). */
function resampleNotes(src: Float32Array, n: number): Float32Array {
  const m = src.length, out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const p = n > 1 ? (i * (m - 1)) / (n - 1) : 0
    const k = Math.min(m - 1, Math.floor(p)), f = p - k
    const a = src[k], b = src[Math.min(m - 1, k + 1)]
    out[i] = a > 0 && b > 0 ? a * Math.pow(b / a, f) : a
  }
  return out
}

/** A resonator note table that slides to its next one over a key glide (the
 *  Collage and Assemblage pieces' notes : the worklet glides its own tables). */
class NoteGlide {
  notes: Float32Array = new Float32Array(0)
  private from: Float32Array | null = null
  private t0 = 0
  private dur = 0
  private cur = new Float32Array(0)

  /** A new table : it glides there over `glide` s from where the notes are now
   *  (0 : a jump). A table re-sent unchanged (any slider move re-sends it)
   *  leaves a glide running. */
  set(notes: Float32Array, glide: number): void {
    if (notes.length === this.notes.length && notes.every((f, i) => f === this.notes[i])) return
    if (glide > 0 && notes.length && this.notes.length) {
      // a scale of another length (minor's 7 notes to a pentatonic's 5) : the
      // notes now, read at each new note's place across the range, so they
      // glide like every other voice's (they jumped)
      const cur = this.now()
      this.from = cur.length === notes.length ? Float32Array.from(cur) : resampleNotes(cur, notes.length)
      this.t0 = performance.now()
      this.dur = glide * 1000
    } else this.from = null
    this.notes = notes
  }

  /** The notes now : the table, or mid-glide toward it. */
  now(): Float32Array {
    const from = this.from, to = this.notes
    if (!from) return to
    const u = (performance.now() - this.t0) / this.dur
    if (u >= 1 || from.length !== to.length) { this.from = null; return to }
    const e = u * u * (3 - 2 * u)
    if (this.cur.length !== to.length) this.cur = new Float32Array(to.length)
    for (let i = 0; i < to.length; i++) this.cur[i] = from[i] * Math.pow(to[i] / from[i], e)
    return this.cur
  }
}

/** Spectra synced : one sweep a bar. SSTV synced : one line a 16th note. */
const syncSweepHz = (bpm: number): number => bpm / 60 / 4
const syncLineHz = (bpm: number): number => (bpm / 60) * 4

const SONI_SIMPLE_MODS: Record<string, [keyof SoniConfig, string]> = {
  spectraGain: ['spectra', 'gain'], spectraGamma: ['spectra', 'gamma'], spectraSweep: ['spectra', 'sweepHz'], spectraBreath: ['spectra', 'breath'],
  orbitDrive: ['orbit', 'drive'], orbitSmooth: ['orbit', 'smooth'],
  flowDur: ['flow', 'dur'], flowColour: ['flow', 'colour'],
  eventsDecay: ['events', 'decay'],
  signalDecay: ['signal', 'decay'], signalTone: ['signal', 'tone'], signalFm: ['signal', 'fm'],
  signalRate: ['signal', 'rate'], signalSpread: ['signal', 'spread'], signalThresh: ['signal', 'thresh'],
  signalDensity: ['signal', 'density'], signalSnap: ['signal', 'snap'],
  rasterSmooth: ['raster', 'smooth'], rasterTone: ['raster', 'tone'],
  sstvLine: ['sstv', 'lineHz'], sstvDev: ['sstv', 'dev'],
  filterQ: ['filter', 'q'], filterSweep: ['filter', 'sweepHz'],
  chordTone: ['chord', 'tone'], chordSpread: ['chord', 'spread'], chordAttack: ['chord', 'attack'],
  collageReso: ['collage', 'reso'], collageRing: ['collage', 'ring'], collageWidth: ['collage', 'width'],
  asmReso: ['assemblage', 'reso'], asmRing: ['assemblage', 'ring'], asmWidth: ['assemblage', 'width'],
  asmAccent: ['assemblage', 'accent'], asmBank: ['assemblage', 'bank'],
  collageBank: ['collage', 'bank'], collageDecay: ['collage', 'decay'], collageCutoff: ['collage', 'cutoff'],
  collageWaves: ['collage', 'waves'], collageDetune: ['collage', 'detune'], chordWaves: ['chord', 'waves'],
  chordNoise: ['chord', 'noise'], chordAir: ['chord', 'air'],
  fxSend: ['fx', 'send'], fxReverb: ['fx', 'rvMix'], fxDelay: ['fx', 'dlyMix'],
  // the Synth : its sound (the worklet hands a change to the engine's
  // setConfig), its gain, and what the play side reads here (picture, sense)
  synthTimbre: ['synth', 'timbre'], synthHarmonics: ['synth', 'harmonics'], synthMorph: ['synth', 'morph'],
  synthCutoff: ['synth', 'cutoff'], synthReso: ['synth', 'reso'], synthDrive: ['synth', 'drive'],
  synthEnvAmt: ['synth', 'envAmt'], synthGlide: ['synth', 'glide'], synthDrift: ['synth', 'drift'],
  synthLevel: ['synth', 'level'], synthGain: ['synth', 'gain'],
  synthPicture: ['synth', 'picture'], synthSens: ['synth', 'sens'],
  // Signal's Picture Play : what its play side reads here
  signalSens: ['signal', 'sens'], signalPicture: ['signal', 'picture']
}
const freqNote = (f: number): number => 69 + 12 * Math.log2(Math.max(1, f) / 440)

/** All scale frequencies from octave lo..hi (root-relative), ascending. */
function scaleTable(root: number, scale: SoniScale, loOct: number, hiOct: number): Float32Array {
  const steps = SCALE_STEPS[scale]
  const out: number[] = []
  for (let oct = loOct; oct <= hiOct; oct++) {
    for (const s of steps) out.push(noteFreq(12 * (oct + 1) + root + s))
  }
  return new Float32Array(out)
}

/** The Spectra bank's 96 partial frequencies : quantized (rows land on scale
 *  notes, repeated as needed) or a free log spread across the same span. */
function spectraFreqs(cfg: SoniConfig, sr: number): Float32Array {
  const { loOct, hiOct, quantize } = cfg.spectra
  const out = new Float32Array(96)
  if (quantize) {
    const tab = scaleTable(effRoot(cfg), cfg.scale, loOct, hiOct)
    for (let i = 0; i < 96; i++) out[i] = tab[Math.min(tab.length - 1, Math.floor((i / 96) * tab.length))]
  } else {
    const lo = noteFreq(12 * (loOct + 1) + effRoot(cfg))
    const hi = noteFreq(12 * (hiOct + 1) + effRoot(cfg))
    // Cap the top partials just below Nyquist : a raised root octave + a high
    // hiOct can push the free spread past sr/2, where it folds back as inharmonic
    // aliasing. Only the high end is clamped; in-range partials are untouched.
    const nyq = sr * 0.49
    for (let i = 0; i < 96; i++) out[i] = Math.min(lo * Math.pow(hi / lo, i / 95), nyq)
  }
  return out
}

/** The Chord's note count now : a modulator's (whole notes), or the slider's. */
function chordCount(cfg: SoniConfig): number {
  const v = sonifyModValues.get('chordVoices')
  return v !== undefined && Number.isFinite(v)
    ? Math.max(2, Math.min(16, Math.round(v)))
    : Math.max(1, Math.min(16, cfg.chord.voices | 0))
}

/** The Chord bank's note frequencies : `voices` scale notes spread evenly from
 *  the lowest to the highest of the octave range (always scale-tuned). */
function chordFreqs(cfg: SoniConfig): Float32Array {
  const tab = scaleTable(effRoot(cfg), cfg.scale, cfg.chord.loOct, cfg.chord.hiOct)
  const N = chordCount(cfg)
  const out = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    out[i] = tab[Math.min(tab.length - 1, Math.round((i * (tab.length - 1)) / Math.max(1, N - 1)))]
  }
  return out
}

/** The Filter voice's 48 band-centre frequencies : quantized to the scale
 *  (a resonant harmonic wash) or a plain log spread 80Hz..8kHz. */
function filterFreqs(cfg: SoniConfig): Float32Array {
  const out = new Float32Array(48)
  if (cfg.filter.quantize) {
    const tab = scaleTable(effRoot(cfg), cfg.scale, cfg.filter.loOct, cfg.filter.hiOct)
    for (let i = 0; i < 48; i++) out[i] = tab[Math.min(tab.length - 1, Math.floor((i / 48) * tab.length))]
  } else {
    for (let i = 0; i < 48; i++) out[i] = 80 * Math.pow(100, i / 47)
  }
  return out
}

/** The Collage Ring bank's 48 band centres : evenly spread in pitch from the
 *  bottom of loOct to the top of hiOct (one per semitone over the default four
 *  octaves), each snapped to the nearest note of the scale. Notes
 *  shared by several bands are kept : they ring louder, which is the scale. */
export function ringFreqs(cfg: SoniConfig, part: { loOct: number; hiOct: number } = cfg.collage): Float32Array {
  const lo = part.loOct, hi = Math.max(part.loOct + 1, part.hiOct)
  const tab = scaleTable(effRoot(cfg), cfg.scale, lo, hi)
  const out = new Float32Array(48)
  if (!tab.length) return out.fill(220)
  const m0 = freqNote(tab[0]), m1 = freqNote(tab[tab.length - 1])
  for (let b = 0; b < 48; b++) {
    const f = noteFreq(m0 + ((m1 - m0) * b) / 47)
    let best = tab[0]
    for (const t of tab) if (Math.abs(Math.log(t / f)) < Math.abs(Math.log(best / f))) best = t
    out[b] = best
  }
  return out
}

/** Apply one sonify mod-param (REAL units, see SONIFY_MOD_DESCS) onto a config
 *  immutably — shared by the Meta-knob settle path and the OSC endpoints. */
export function withSonifyParam(c: SoniConfig, param: string, v: number): SoniConfig {
  const simple = SONI_SIMPLE_MODS[param]
  if (simple) {
    const [voice, field] = simple
    return { ...c, [voice]: { ...(c[voice] as Record<string, unknown>), [field]: v } } as SoniConfig
  }
  switch (param) {
    case 'spectraX': return { ...c, spectra: { ...c.spectra, x: v } }
    case 'filterX': return { ...c, filter: { ...c.filter, x: v } }
    case 'orbitX': return { ...c, orbit: { ...c.orbit, cx: v } }
    case 'orbitY': return { ...c, orbit: { ...c.orbit, cy: v } }
    case 'orbitR': return { ...c, orbit: { ...c.orbit, rx: v, ry: v } }
    case 'orbitPitch':
      return c.orbit.quantize
        ? { ...c, orbit: { ...c.orbit, note: Math.round(v) } }
        : { ...c, orbit: { ...c.orbit, freq: noteFreq(v) } }
    // the Chord's note count : whole notes only (a new count re-spreads the chord)
    case 'chordVoices': return { ...c, chord: { ...c.chord, voices: Math.max(2, Math.min(16, Math.round(v))) } }
    case 'rasterX': return { ...c, raster: { ...c.raster, rx: v } }
    case 'rasterY': return { ...c, raster: { ...c.raster, ry: v } }
    case 'rasterW': return { ...c, raster: { ...c.raster, rw: v } }
    case 'rasterH': return { ...c, raster: { ...c.raster, rh: v } }
    case 'rasterPitch':
      return c.raster.quantize
        ? { ...c, raster: { ...c.raster, note: Math.round(v) } }
        : { ...c, raster: { ...c.raster, freq: noteFreq(v) } }
    default: {
      // the Synth's patchbay depths (one per row)
      const row = (SYNTH_DEPTH_PARAMS as readonly string[]).indexOf(param)
      if (row >= 0) {
        const sy = normalizeSynth(c.synth)
        const patch = sy.patch.map((r, i) => (i === row ? { ...r, depth: Math.max(-1, Math.min(1, v)) } : r))
        return { ...c, synth: { ...sy, patch } }
      }
      // Signal's Picture Play depths (one per row)
      const sigRow = (SIGNAL_DEPTH_PARAMS as readonly string[]).indexOf(param)
      if (sigRow >= 0) {
        const patch = normalizeSignalPatch(c.signal.patch).map((r, i) => (i === sigRow ? { ...r, depth: Math.max(-1, Math.min(1, v)) } : r))
        return { ...c, signal: { ...c.signal, patch } }
      }
      return c
    }
  }
}

/** One sonify mod-param's value in a config (REAL units, the inverse of
 *  withSonifyParam) : the mod-matrix's base, and what a learned MIDI / OSC
 *  control answers. Undefined for a param the config does not hold. */
export function sonifyParamOf(c: SoniConfig, param: string): number | undefined {
  const simple = SONI_SIMPLE_MODS[param]
  if (simple) { const [voice, field] = simple; return (c[voice] as unknown as Record<string, number> | undefined)?.[field] }
  switch (param) {
    case 'spectraX': return c.spectra.x
    case 'filterX': return c.filter.x
    case 'orbitX': return c.orbit.cx
    case 'orbitY': return c.orbit.cy
    case 'orbitR': return c.orbit.rx
    case 'orbitPitch': return c.orbit.quantize ? c.orbit.note : freqNote(c.orbit.freq)
    case 'rasterX': return c.raster.rx
    case 'rasterY': return c.raster.ry
    case 'rasterW': return c.raster.rw
    case 'rasterH': return c.raster.rh
    case 'rasterPitch': return c.raster.quantize ? c.raster.note : freqNote(c.raster.freq)
    default: {
      const row = (SYNTH_DEPTH_PARAMS as readonly string[]).indexOf(param)
      if (row >= 0) return c.synth?.patch?.[row]?.depth
      const sigRow = (SIGNAL_DEPTH_PARAMS as readonly string[]).indexOf(param)
      return sigRow >= 0 ? c.signal?.patch?.[sigRow]?.depth : undefined
    }
  }
}

/** Where the scanning voices really are, from the worklet (~10 Hz) : positions
 *  0..1 and their effective rates (cycles/s, sync and modulation included), so
 *  the page's overlay draws what you hear. */
export interface SoniScan {
  recv: number // performance.now() when it arrived
  sp: number; spHz: number // Spectra sweep
  fi: number; fiHz: number // Filter sweep
  tv: number; tvHz: number // Transmission row
}

/** The headphone preview's level against the stereo mix : the HRTF sum of the
 *  virtual speakers around a voice ran 7.7 dB over it (peaks to 1.13 : the device
 *  clipped them). Measured on a Dome 25 with Orbit, Chord and the Collage. */
const PREVIEW_TRIM = 0.41

/** A preview panner at (az, el) on the unit sphere (SpatGRIS's convention : az
 *  clockwise from the front, el above the horizon; Web Audio : x right, y up,
 *  the listener facing -z). */
function placePanner(p: PannerNode, d: [number, number], t: number, now = false): void {
  const a = (d[0] * Math.PI) / 180, e = (d[1] * Math.PI) / 180
  const x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = -Math.cos(a) * Math.cos(e)
  if (now) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; return }
  p.positionX.setTargetAtTime(x, t, 0.03)
  p.positionY.setTargetAtTime(y, t, 0.03)
  p.positionZ.setTargetAtTime(z, t, 0.03)
}

/** Space : one matrix for the worklet's second output (see SpaceBus there). */
export interface SpaceMsg {
  t: 'space'
  on: boolean
  nch: number // output channels used (≤ SPACE_MAX_CH)
  preview?: boolean // headphones : the channels rendered binaurally to stereo
  pieces?: number // Collage pieces as up to this many sources of their own
  gains?: Float32Array // (sources × 2 sides × SPACE_MAX_CH)
  subs?: number[] // 0-based channels fed the low end
  subGain?: number
  xover?: number // Hz
  lvl?: Float32Array // per source : its distance's level (1 at or inside the speakers)
  air?: Float32Array // per source : its distance's air low-pass, Hz (0 = none)
}

interface GridReader {
  readSonifyGrids: (taps: Array<{ kind: 'master' | 'layer'; layer: number } | null>, outs: Uint8Array[]) => boolean[]
  collageSounds?: () => CollageSoundSet[]
  assembleSounds?: () => Array<AssembleSoundInfo & { id: string; level: number }>
}

/** A clip's place when the corpus map isn't known : stable per clip. */
function hashPlace(id: string): [number, number] {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  const u = h >>> 0
  return [(u % 997) / 996, ((u >>> 10) % 991) / 990]
}

class SonifyEngine {
  private ctx: AudioContext | null = null
  private ctxReady: Promise<AudioContext> | null = null
  private node: AudioWorkletNode | null = null
  private recDest: MediaStreamAudioDestinationNode | null = null
  // The output EQ : its node (between the Sonify node and the speakers), the
  // spectrum before and after it, and its meters (after the input gain, and
  // what leaves). `eqSent` is the last config posted, so a frame posts nothing.
  private eqNode: AudioWorkletNode | null = null
  private anPre: AnalyserNode | null = null
  private anPost: AnalyserNode | null = null
  private eqSent = ''
  eqMeterIn = { l: { peak: 0, rms: 0 }, r: { peak: 0, rms: 0 } }
  eqMeterOut = { l: { peak: 0, rms: 0 }, r: { peak: 0, rms: 0 } }
  eqCeiling = false
  // The two compressors' deepest gain reduction over the last meter period, in
  // dB (-1 : bypassed) : the Collage comp (on the films' bus) and the glue.
  collageCompGr = -1
  asmCompGr = -1 // the Assemblage voice's comp, its deepest reduction (dB), -1 : bypassed
  glueGr = -1
  // THE SOUND BUS for recordings : a take holds Sonify's audio context open
  // (bus > 0) so its sound track lives for the whole take, Sonify on or off,
  // and a DXV3 take reads the sound as PCM through the tap.
  private bus = 0
  private warm = false // keepWarm : the context stays open between takes and plays
  // Self-healing (heal()) : a device error or a stalled clock rebuilds the context.
  private healing = false
  // a device that stays dead : the rebuilds space out (5, 10, 20 s), and the
  // count resets once the clock has run 30 s (every 5 s it rebuilt and logged)
  private healFails = 0
  private healNextAt = 0
  private healOkSince = 0
  private healAfterTake = false // a rebuild waits for the take holding the bus
  // the sample rate and buffer asked of the device (per computer)
  private fmt: AudioFormat = { ...AUDIO_FORMAT_DEFAULT }
  private ctxFmt = '' // the format the open context was made with
  private fmtAfterStart = false // a format change waits for the start under way
  private watchTimer = 0
  private lastClock = -1
  private tap: AudioWorkletNode | null = null
  private tapSink: GainNode | null = null
  private tapFlush: (() => void) | null = null
  private cfg: SoniConfig = defaultSoniConfig()
  private starting = false
  // the line-in's source and its channel pick, let go together
  private lineSrc: { disconnect: () => void } | null = null
  private lineRoute: InputPick | null = null
  // The input it opens : the Audio section's device and channels ('' : the default)
  private lineDev = { id: '', label: '', pick: { ...CH_DEFAULT } as ChPick }
  // Where the stereo output lands on the device (1+2 : as it always did)
  private outPick: ChPick = { ...CH_DEFAULT }
  private outNodes: AudioNode[] = []
  private lineStream: MediaStream | null = null
  private lineWanted = false
  private lineReq = 0 // the latest line-in request (an older one resolving late is dropped)
  // The line-in opens its input only once armed (runtime only, never saved) :
  // by its button or an installation's boot. A session, a scene, a preset or an
  // undo never opens the microphone by itself (the Audio Layer's rule).
  private lineArmed = false
  private lineForGood = false // an installation : no load lets it go
  private lineListeners = new Set<() => void>()
  private lastTick = 0
  private chordSentN = -1 // the Chord note count the worklet has
  private collageOffAt = 0 // the Collage voice fading out before it is released (ms)
  private bpm = 120 // the tempo, for the synced modulation rates (sent with the mod overlay)
  private lastFrameAt = [0, 0]
  private tapKey = ['', ''] // what each tap read last (a new source = no motion against the old)
  // The Collage voice : a native graph (players + per-piece resonators) into the
  // worklet's second input, alive while the voice is on.
  private collage: CollageVoice | null = null
  private collageNotes = new NoteGlide()
  // The Assemblage voice : a second CollageVoice on the worklet's fourth input.
  private asm: CollageVoice | null = null
  private asmNotes = new NoteGlide()
  private asmOffAt = 0
  private unitPlace: ((unitId: string) => [number, number] | null) | null = null
  /** What the Assemblage voice plays now (one piece per edit, at its clip's
   *  place on the Assemble map) : Space follows it. Empty while it is off. */
  assemblageSets: CollageSoundSet[] = []
  // Key glide (the key sequencer) : the next config's pitches slide over this
  // many seconds instead of jumping (one shot, see glideNext). The worklet glides
  // its own tables; the Collage and Assemblage resonators' notes glide here.
  private glideOnce = 0
  // luma grids per tap : cur + prev (for flow), plus the RGBA readback scratch
  // One RGBA grid per tap, filled by one readback for both; `rgba` is the one
  // being analyzed (blockColour reads it).
  private rgbaTap = [new Uint8Array(GRID * GRID * 4), new Uint8Array(GRID * GRID * 4)]
  private rgba = this.rgbaTap[0]
  private luma: Uint8Array[] = [new Uint8Array(GRID * GRID), new Uint8Array(GRID * GRID)]
  private lumaPrev: Uint8Array[] = [new Uint8Array(GRID * GRID), new Uint8Array(GRID * GRID)]
  private grainFreqs: Float32Array = new Float32Array(0)
  private eventFreqs: Float32Array = new Float32Array(0)
  private signalFreqs: Float32Array = new Float32Array(0)
  // Signal's step clock, in steps. A double, so it stays exact for weeks of
  // show time at any rate : no wrap to beat against the heads' sweep lengths.
  private sigClock = 0
  // Synced : the shared beat clock at the last scan (-1 : free, or just
  // switched on, so the next synced scan re-anchors on the bar).
  private sigBeats = -1
  // Each head's place on its own sweep. Kept per head rather than derived
  // from the clock, so a sweep length that changes (SPREAD under a modulator)
  // moves a head on from where it is instead of throwing it across the frame.
  private sigIdx = [0, 0, 0, 0]
  private sigRead = { x: 0, y: 0 } // scratch for the path geometry
  // Signal's PICTURE PLAY (signalPlay.ts) : its own SynthPlayer finds and
  // tracks the moving things on Signal's tap; `sigPpKey` what they were found on
  // (a change : every hold let go, the things forgotten). Per thing : the
  // quarter step it first played on (its STRIKE phase), its strike velocity,
  // and whether it holds a TIE grain in the worklet.
  private sigPlay = new SynthPlayer()
  private sigPpKey = ''
  private sigPpSent = false
  private sigPpStart = new Map<number, number>()
  private sigPpVel = new Map<number, number>()
  private sigPpHeld = new Set<number>()
  private salience = new Float32Array(GRID * GRID) // Events detection scratch
  // The Synth's players (synthPlay.ts) : the moving things, tracked, and the
  // notes they play. `synthTable` is the scale's notes over its range (a new
  // array only when the notes change : the players re-pitch on a new one);
  // `synthKey` what the players were found on (a change : all off, found again).
  private synthPlay = new SynthPlayer()
  private synthTable: Float32Array = new Float32Array(0)
  private synthKey = ''
  private synthSent = false // the worklet may have notes (an all-off is due when they stop)
  // The composition's frame (App) : its aspect, and the dome (radial pitch
  // reads the domemaster's zenith .. rim)
  private frame: { aspect: number; dome: DomeConfig | null } = { aspect: 16 / 9, dome: null }
  /** How many synth voices sound (the worklet's meter). */
  synthVoices = 0
  // live meter (UI reads these; written from the worklet's meter messages)
  meterPeak = 0
  meterLim = 1
  /** Per channel, after the limiter, over the last ~100 ms : peak and RMS (linear). */
  meterL = { peak: 0, rms: 0 }
  meterR = { peak: 0, rms: 0 }
  /** Sonify's own voices (after the master gain, before the Audio Layer joins
   *  and before the limiter) : the audio tab's meter beside the Sonify fader. */
  meterVoices = { peak: 0, rms: 0 }
  // live flow vectors for the overlay ([x01,y01,mag] × n)
  flowDots: Float32Array = new Float32Array(0)
  // live event onsets for the overlay ([x01,y01,mag] × n), fade painted by the UI
  eventDots: Float32Array = new Float32Array(0)
  // Signal, for the overlay : the marks fired this frame ([x01,y01,mag] × n) and
  // each head's read bar as it stands ([x0,y0,x1,y1] × heads).
  signalDots: Float32Array = new Float32Array(0)
  signalBars: Float32Array = new Float32Array(0)
  // effective probe values (base + modulation), for the page overlay
  liveProbes: Record<string, number> = {}
  scan: SoniScan | null = null
  /** Space (audio/space.ts) : each output channel's peak, while it plays. */
  spaceMeter: Float32Array | null = null
  // Space : the worklet's second output to the device instead of the stereo EQ
  // path, and the last matrix (re-sent to a rebuilt node).
  private spaceRoute = { on: false, nch: 0, preview: false }
  private spaceMsg: SpaceMsg | null = null
  // the headphone preview : output 1 split, each channel through an HRTF panner
  // at its speaker's (or object's) direction, summed to stereo
  private spacePreview: { split: ChannelSplitterNode; pans: Array<PannerNode | null>; sum: GainNode; trim: GainNode; lim: DynamicsCompressorNode } | null = null
  private previewDirs: Array<[number, number] | null> = []
  private previewKey = ''
  private previewLast: Array<[number, number] | null> = [] // the directions the panners were last sent
  // Every path to the speakers goes through this gain : a reroute (Space on / off,
  // the headphones, a channel count, a device) and Sonify switching off duck it
  // around the change. Rewired live, each was a click.
  private outG: GainNode | null = null
  private routeTimer = 0
  private routeChanges: Array<() => void> = []
  private groupsWanted = 0 // the Collage piece groups Space asked for (applied under the duck)
  // Space's Collage piece groups (0 : the voice is one pair)
  private collageGroups = 0
  // The Audio Layer (audio/audioLayer.ts) : its mix into the worklet's third
  // input, and whether it is playing (the engine then runs with Sonify off, its
  // voices silent, so the layer has the EQ, the limiter, Space and the takes).
  private extIn: AudioNode | null = null
  private extWanted = false
  // The Audio Layer as the Filter voice's line-in : its slots mixed to mono,
  // before the layer's volume and mute (muted, it can still play through the
  // filters), into input 0 instead of a microphone.
  private layerSend: AudioNode | null = null
  private layerSendTo: AudioNode | null = null
  private ctxListeners = new Set<(ctx: AudioContext) => void>()

  constructor() {
    // The mod-matrix swings around each param's BASE : the current config.
    registerSonifyModBase((param) => sonifyParamOf(this.cfg, param))
  }

  isRunning(): boolean { return !!this.node }

  /** The audio context (opened if needed) : the Audio Layer builds on it. */
  context(): Promise<AudioContext> {
    return this.ensureCtx()
  }

  /** Called with every new audio context (a heal rebuilds it) : whatever was
   *  built on the old one starts over on it. Returns the unsubscribe. */
  onContext(fn: (ctx: AudioContext) => void): () => void {
    this.ctxListeners.add(fn)
    return () => { this.ctxListeners.delete(fn) }
  }

  /** The Audio Layer's mix, joined after Sonify's master (null : none). */
  setExternalInput(n: AudioNode | null): void {
    if (n === this.extIn) return
    const old = this.extIn, node = this.node
    this.extIn = n
    if (old && node) { try { old.disconnect(node) } catch { /* not connected */ } }
    if (n && node) { try { n.connect(node, 0, 2) } catch (e) { console.warn('[sonify] audio layer input', e) } }
  }

  // Black (black.ts) : where the worklet's last stage is going, kept for a node
  // made later (which starts there, with no fade)
  private blackTo = 1
  /** Fade everything the worklet sends (Sonify, the Audio Layer : the speakers,
   *  Space, the recordings) to `to` (0 black, 1 back) over `ms`. */
  setBlack(to: number, ms: number): void {
    this.blackTo = to
    this.node?.port.postMessage({ t: 'black', to, ms })
  }

  /** The Audio Layer's send for the Filter voice's line-in (null : none). */
  setLayerSend(n: AudioNode | null): void {
    if (n === this.layerSend) return
    this.unlinkLayerSend()
    this.layerSend = n
    this.syncLayerLine()
  }

  private syncLayerLine(): void {
    const c = this.cfg
    const want = !!c.on && c.filter.on && c.filter.lineIn && c.filter.lineFrom === 'layer' && !!this.node && !!this.layerSend
    if (want && this.layerSendTo !== this.node) {
      this.unlinkLayerSend()
      try {
        this.layerSend!.connect(this.node!, 0, 0)
        this.layerSendTo = this.node
      } catch (e) { console.warn('[sonify] audio layer line-in', e) }
    } else if (!want) this.unlinkLayerSend()
  }

  private unlinkLayerSend(): void {
    if (this.layerSend && this.layerSendTo) { try { this.layerSend.disconnect(this.layerSendTo) } catch { /* not connected */ } }
    this.layerSendTo = null
  }

  /** The Audio Layer plays (or stops) : the engine runs for it, Sonify on or off. */
  setLayerWanted(on: boolean): void {
    if (on === this.extWanted) return
    this.extWanted = on
    if (on && !this.node) void this.start().then(() => { if (!this.cfg.on && !this.extWanted) this.stop() })
    else if (!on && this.node && !this.cfg.on) this.stop()
  }

  /** Is the Audio Layer holding the engine (the store asks before stopping it)? */
  layerWanted(): boolean {
    return this.extWanted
  }

  /** The Assemblage voice's live state for the page (edits heard, films). */
  asmStatus(): { sets: number; pieces: number; films: number } | null {
    return this.asm ? { ...this.asm.status } : null
  }

  /** Where a corpus unit sits on the Assemble map (0..1 both ways; null :
   *  unknown, a stable place per clip is used). The renderer sets it. */
  private unitLook: ((unitId: string) => { detail: number; grain: number; motion: number } | null) | null = null
  /** How a corpus unit looks (0..1 each), for the Assemblage voice's `look`. */
  setUnitLook(fn: ((unitId: string) => { detail: number; grain: number; motion: number } | null) | null): void {
    this.unitLook = fn
  }

  setUnitPlace(fn: ((unitId: string) => [number, number] | null) | null): void {
    this.unitPlace = fn
  }

  /** The Collage voice's live state for the page (walls heard, pieces, films). */
  collageStatus(): { sets: number; pieces: number; films: number } | null {
    return this.collage ? { ...this.collage.status } : null
  }

  /** The recorder mixes this stream's audio track into captures (null = off). */
  recordStream(): MediaStream | null { return this.recDest?.stream ?? null }

  /** The output EQ's spectrum, before (`post` false) or after it, into `out`
   *  (dB per bin, fftSize / 2 bins). False while Sonify is off. */
  eqSpectrum(post: boolean, out: Float32Array<ArrayBuffer>): { sampleRate: number; bins: number } | null {
    const a = post ? this.anPost : this.anPre
    if (!a || !this.ctx) return null
    if (out.length < a.frequencyBinCount) return null
    a.getFloatFrequencyData(out.subarray(0, a.frequencyBinCount))
    return { sampleRate: this.ctx.sampleRate, bins: a.frequencyBinCount }
  }

  /** The audio context, its worklet module and the recording destination,
   *  created once and shared by the sound and by a recording's sound bus. */
  private ensureCtx(): Promise<AudioContext> {
    if (this.ctxReady) return this.ctxReady
    this.ctxReady = (async (): Promise<AudioContext> => {
      const made = formatKey(this.fmt)
      const ctx = new AudioContext(contextOptions(this.fmt))
      try {
        // the Synth's engine first : the soni processor builds it from the
        // shared worklet scope (globalThis.OpsiaSynth). On its own catch : if
        // it fails, the rest of Sonify still starts (the Synth reports missing).
        try {
          await ctx.audioWorklet.addModule(SYNTH_ENGINE_URL)
        } catch (e) {
          console.warn('[sonify] the Synth engine did not load', e)
        }
        await ctx.audioWorklet.addModule(SONI_WORKLET_URL)
      } catch (e) {
        void ctx.close().catch(() => {}) // never leak a context (one per retry)
        this.ctxReady = null
        throw e
      }
      this.recDest = ctx.createMediaStreamDestination()
      // A constant silent source keeps the recording track delivering samples
      // while nothing plays : with no input it delivered NONE, and the video
      // recorder then waited for sound (a take with Sonify off saved nothing) or
      // closed the gaps up (the sound slid out of sync with the picture).
      const hush = ctx.createConstantSource()
      hush.offset.value = 0
      hush.connect(this.recDest)
      hush.start()
      this.ctxFmt = made
      this.ctx = ctx
      if (this.cfg.sinkId) this.applySink(this.cfg.sinkId)
      for (const fn of this.ctxListeners) { try { fn(ctx) } catch (e) { console.warn('[sonify] context listener', e) } }
      // An audio device error (an interface unplugged, the default output
      // switched, a driver hiccup) can leave the context closed, suspended or
      // silently stalled. Kept open for days now, it must heal by itself.
      ctx.addEventListener('error', () => void this.heal('the audio device reported an error'))
      ctx.addEventListener('statechange', () => {
        if (this.ctx !== ctx) return
        if (ctx.state === 'closed') void this.heal('the audio context closed')
        else if (ctx.state === 'suspended' && this.wanted()) window.setTimeout(() => {
          if (this.ctx === ctx && ctx.state === 'suspended') void this.heal('the audio context was suspended')
        }, 1500)
      })
      this.lastClock = -1
      window.clearInterval(this.watchTimer)
      this.watchTimer = window.setInterval(() => this.watch(), 5000)
      return ctx
    })()
    return this.ctxReady
  }

  /** Is the context supposed to be running (the sound, a take, or kept warm)? */
  private wanted(): boolean {
    return !!this.node || this.bus > 0 || this.warm || this.extWanted
  }

  /** Every 5 s : a running context whose clock no longer moves is stalled (a
   *  device can die without any event). */
  private watch(): void {
    const ctx = this.ctx
    if (!ctx || !this.wanted() || this.healing) return
    const t = ctx.currentTime
    const stalled = ctx.state === 'running' && this.lastClock >= 0 && t <= this.lastClock
    const now = performance.now()
    if (!stalled) {
      if (!this.healOkSince) this.healOkSince = now
      else if (now - this.healOkSince > 30000) this.healFails = 0
    } else {
      this.healOkSince = 0
      if (now >= this.healNextAt) void this.heal('the audio clock stopped')
    }
    this.lastClock = t
  }

  /** Bring the sound back after a device problem : resume first, and if the
   *  clock still does not run, rebuild the context and restart the sound on it.
   *  Never during a take (its sound track belongs to this context) : then once
   *  the take ends. */
  private async heal(why: string): Promise<void> {
    const ctx = this.ctx
    if (!ctx || this.healing || !this.wanted()) return
    this.healing = true
    try {
      console.warn('[sonify] audio trouble :', why)
      if (ctx.state !== 'closed') {
        await ctx.resume().catch(() => {})
        const t0 = ctx.currentTime
        await new Promise((r) => window.setTimeout(r, 400))
        if (this.ctx === ctx && ctx.state === 'running' && ctx.currentTime > t0) {
          console.warn('[sonify] the audio is back (resumed)')
          return
        }
      }
      if (this.ctx !== ctx) return // replaced meanwhile : nothing left to heal
      if (this.bus > 0) {
        this.healAfterTake = true
        return
      }
      this.healNextAt = performance.now() + 5000 * Math.pow(2, Math.min(2, this.healFails))
      this.healFails++
      await this.rebuild()
    } finally {
      this.healing = false
    }
  }

  /** A fresh context, and the sound restarted on it if it was playing. */
  private async rebuild(): Promise<void> {
    const wasOn = !!this.node || this.extWanted
    this.collage?.dispose()
    this.collage = null
    this.asm?.dispose()
    this.asm = null
    // the line-in starts over on the new context (kept, it stayed captured by
    // the dead one : the Filter voice nearly silent, the mic light on)
    this.lineSrc?.disconnect()
    this.lineSrc = null
    this.lineStream?.getTracks().forEach((t) => t.stop())
    this.lineStream = null
    this.lineWanted = false
    this.lineReq++
    this.outG = null
    try { this.node?.disconnect() } catch { /* gone */ }
    this.node = null
    window.clearInterval(this.watchTimer)
    this.closeCtx()
    try {
      if (wasOn) await this.start()
      else await this.ensureCtx()
      if (this.ctx && this.ctx.state !== 'running') await this.ctx.resume().catch(() => {})
      console.warn('[sonify] the audio is back (a new context)')
    } catch (e) {
      console.warn('[sonify] the audio could not come back yet', e)
    }
  }

  async start(): Promise<void> {
    if (this.node || this.starting) return
    this.starting = true
    try {
      const ctx = await this.ensureCtx()
      // Input 0 : the Filter voice's line-in. Input 1 : the Collage voice's films.
      // Input 2 : the Audio Layer. Output 0 : the stereo mix. Output 1 : Space
      // (the voices placed on speakers or sent as objects), only connected while
      // Space is on.
      // Input 3 : the Assemblage voice's films.
      const node = new AudioWorkletNode(ctx, 'soni', { numberOfInputs: 4, numberOfOutputs: 2, outputChannelCount: [2, SPACE_MAX_CH] })
      node.port.onmessage = (e): void => {
        const m = e.data
        if (m?.t === 'meter') {
          this.meterPeak = m.peak
          this.meterLim = m.lim
          if (typeof m.rmsL === 'number') {
            this.meterL = { peak: m.pkL, rms: m.rmsL }
            this.meterR = { peak: m.pkR, rms: m.rmsR }
          }
          if (typeof m.rmsV === 'number') this.meterVoices = { peak: m.pkV, rms: m.rmsV }
          if (m.scan) this.scan = { ...m.scan, recv: performance.now() }
          this.spaceMeter = m.spk ?? null
          this.collageCompGr = typeof m.lvGr === 'number' ? m.lvGr : -1
          this.asmCompGr = typeof m.lv2Gr === 'number' ? m.lv2Gr : -1
          this.synthVoices = typeof m.syn === 'number' ? m.syn : 0
        } else if (m?.t === 'synth-missing') console.warn('[sonify] the Synth engine did not load : the Synth stays silent')
      }
      // To the speakers through the output EQ; the recordings (recDest, the DXV3
      // tap) take the sound before it : the EQ tunes the room, not the take.
      const eq = new AudioWorkletNode(ctx, 'soni-eq', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] })
      eq.port.onmessage = (e): void => {
        const m = e.data
        if (m?.t !== 'eqm') return
        this.eqMeterIn = { l: { peak: m.inL[0], rms: m.inL[1] }, r: { peak: m.inR[0], rms: m.inR[1] } }
        this.eqMeterOut = { l: { peak: m.outL[0], rms: m.outL[1] }, r: { peak: m.outR[0], rms: m.outR[1] } }
        this.eqCeiling = !!m.ceil
        this.glueGr = typeof m.gr === 'number' ? m.gr : -1
      }
      const outG = ctx.createGain()
      outG.connect(ctx.destination)
      this.outG = outG
      node.connect(eq).connect(outG)
      // The spectrum the EQ page draws, before and after it (native FFTs, read
      // only while the page asks).
      const an = (): AnalyserNode => { const a = ctx.createAnalyser(); a.fftSize = 8192; a.smoothingTimeConstant = 0.8; return a }
      this.anPre = an()
      this.anPost = an()
      node.connect(this.anPre)
      eq.connect(this.anPost)
      this.eqNode = eq
      this.eqSent = ''
      if (this.recDest) node.connect(this.recDest)
      if (this.tap) node.connect(this.tap)
      if (this.extIn) { try { this.extIn.connect(node, 0, 2) } catch (e) { console.warn('[sonify] audio layer input', e) } }
      this.node = node
      // a fresh engine has no notes : the Synth's things start over on it
      this.synthPlay.reset()
      this.synthSent = false
      this.synthKey = ''
      this.sigPpForget()
      this.pushConfig(this.cfg)
      if (this.spaceMsg) node.port.postMessage(this.spaceMsg)
      if (this.blackTo < 1) node.port.postMessage({ t: 'black', to: this.blackTo, ms: 0 })
      this.applySpaceRoute()
      if (ctx.state !== 'running') await ctx.resume()
    } catch (e) {
      console.error('[sonify] start failed', e)
      this.stop(true)
    } finally {
      this.starting = false
      if (this.fmtAfterStart) {
        this.fmtAfterStart = false
        this.applyFormat()
      }
    }
  }

  /** A recording holds the sound bus for its take : the context (and its sound
   *  track) stays alive while Sonify comes and goes. Returns the track's stream. */
  async holdRecordBus(): Promise<MediaStream | null> {
    this.bus++
    try {
      const ctx = await this.ensureCtx()
      if (ctx.state !== 'running') await ctx.resume().catch(() => {})
      // Wait (up to a second) for the audio clock to actually run : a recorder
      // started on a context that hasn't produced samples yet waits for them,
      // and a short first take after launch came out empty.
      const t0 = ctx.currentTime
      const until = performance.now() + 1000
      while (ctx.currentTime <= t0 + 0.05 && performance.now() < until) await new Promise((r) => window.setTimeout(r, 20))
      return this.recDest?.stream ?? null
    } catch (e) {
      console.warn('[sonify] no sound bus for the recording', e)
      this.bus = Math.max(0, this.bus - 1)
      return null
    }
  }

  /** The take ended : let the context go if the sound is off too (unless it is
   *  kept warm). */
  releaseRecordBus(): void {
    this.bus = Math.max(0, this.bus - 1)
    if (this.bus === 0 && this.healAfterTake) {
      this.healAfterTake = false
      void this.rebuild()
      return
    }
    if (this.bus === 0 && !this.node && !this.starting && !this.warm) this.closeCtx()
  }

  /** Open the audio context now and keep it running for the rest of the session,
   *  silent while nothing plays, instead of closing it whenever the sound and the
   *  recordings stop. A sound card left idle for a few seconds goes to sleep, and
   *  waking it held the audio clock still for up to 3 s (measured, Electron 44) :
   *  every take after a pause started a second late, and Sonify was slow to
   *  sound. Opened with no output device the clock starts in 0.26 s, but routing
   *  it to the speakers mid-take stalls it for that long instead, and the take's
   *  sound would slide out of sync : so the card is simply kept awake. */
  async keepWarm(): Promise<void> {
    this.warm = true
    try {
      const ctx = await this.ensureCtx()
      if (ctx.state !== 'running') await ctx.resume().catch(() => {})
    } catch (e) {
      this.warm = false
      console.warn('[sonify] could not open the audio context', e)
    }
  }

  /** The bus's sample rate (0 = no bus). */
  get busRate(): number {
    return this.ctx?.sampleRate ?? 0
  }

  /** Start sending the sound as 16-bit stereo PCM chunks (a DXV3 take). */
  startTap(onPcm: (pcm: ArrayBuffer) => void): boolean {
    const ctx = this.ctx
    if (!ctx) return false
    try {
      if (!this.tap) {
        this.tap = new AudioWorkletNode(ctx, 'soni-tap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] })
        // Kept pulled by the graph (a node nothing listens to may not run).
        this.tapSink = ctx.createGain()
        this.tapSink.gain.value = 0
        this.tap.connect(this.tapSink).connect(ctx.destination)
        if (this.node) this.node.connect(this.tap)
      }
      this.tap.port.onmessage = (e): void => {
        const m = e.data as { t: string; buf: ArrayBuffer; last?: boolean }
        if (m?.t !== 'pcm') return
        if (m.buf.byteLength) onPcm(m.buf)
        if (m.last) { this.tapFlush?.(); this.tapFlush = null }
      }
      this.tap.port.postMessage({ t: 'tap', on: true })
      return true
    } catch (e) {
      console.warn('[sonify] recording tap', e)
      return false
    }
  }

  /** Stop the tap; resolves once its last chunk has been handed over. */
  stopTap(): Promise<void> {
    const tap = this.tap
    if (!tap) return Promise.resolve()
    return new Promise<void>((res) => {
      const t = window.setTimeout(() => { this.tapFlush = null; res() }, 500)
      this.tapFlush = (): void => { window.clearTimeout(t); res() }
      tap.port.postMessage({ t: 'tap', on: false })
    })
  }

  private closeCtx(): void {
    window.clearInterval(this.watchTimer)
    try { this.tap?.disconnect(); this.tapSink?.disconnect() } catch { /* already gone */ }
    this.tap = null
    this.tapSink = null
    this.recDest = null
    void this.ctx?.close().catch(() => {})
    this.ctx = null
    this.ctxReady = null
  }

  /** Silence and release everything for good (a dev hot update replacing this
   *  engine : see the end of this file). */
  shutdown(): void {
    this.warm = false
    this.bus = 0
    this.healAfterTake = false
    this.stop(true)
    this.closeCtx()
  }

  /** Sonify off : the sound fades out (the output gain, 15 ms), then the engine
   *  ends 50 ms later (ending at once cut it mid-wave : a click every time).
   *  `now` (a dev hot update, a failed start) tears it down at once. */
  stop(now = false): void {
    const collage = this.collage, asm = this.asm, lineSrc = this.lineSrc, lineStream = this.lineStream
    const node = this.node, eqNode = this.eqNode, anPre = this.anPre, anPost = this.anPost, outG = this.outG, ctx = this.ctx
    const ext = this.extIn
    const ls = this.layerSend, lsTo = this.layerSendTo
    this.layerSendTo = null
    this.collage = null
    this.asm = null
    this.lineSrc = null
    this.lineStream = null
    // forget the line-in : the next start must open it again (it used to think
    // it was still open and the Filter voice came back nearly silent)
    this.lineWanted = false
    this.lineReq++
    this.node = null
    this.eqNode = null
    this.outG = null
    window.clearTimeout(this.routeTimer)
    this.routeTimer = 0
    this.routeChanges = []
    collage?.silence()
    asm?.silence()
    const teardown = (): void => {
      collage?.dispose()
      asm?.dispose()
      lineSrc?.disconnect()
      lineStream?.getTracks().forEach((t) => t.stop())
      // End both processors, not only disconnect them : the context stays open
      // between takes, and a disconnected worklet kept running (the whole last
      // config, every voice, in the audio thread) and kept posting its meters
      // over the next engine's (the glue's reading flickered to "off").
      for (const n of [node, eqNode]) {
        if (!n) continue
        n.port.onmessage = null
        try { n.port.postMessage({ t: 'end' }) } catch { /* gone */ }
      }
      try { node?.disconnect(); eqNode?.disconnect(); anPre?.disconnect(); anPost?.disconnect(); outG?.disconnect() } catch { /* gone */ }
      if (ext && node) { try { ext.disconnect(node) } catch { /* not connected */ } }
      if (ls && lsTo) { try { ls.disconnect(lsTo) } catch { /* not connected */ } }
      // A recording holding the sound bus keeps the context (and its sound
      // track) alive; it plays silence until the sound comes back. (Not if
      // Sonify was switched back on meanwhile : it plays on this context.)
      if (this.ctx === ctx && !this.node && !this.starting && this.bus === 0 && !this.warm) this.closeCtx()
    }
    if (outG && ctx && !now && ctx.state === 'running') {
      const t = ctx.currentTime + 0.005
      try { outG.gain.cancelAndHoldAtTime(t) } catch { /* nothing to hold */ }
      outG.gain.setTargetAtTime(0, t, 0.004)
      window.setTimeout(teardown, 50)
    } else teardown()
    this.collageCompGr = -1
    this.asmCompGr = -1
    this.glueGr = -1
    this.anPre = null
    this.anPost = null
    this.eqSent = ''
    this.eqMeterIn = { l: { peak: 0, rms: 0 }, r: { peak: 0, rms: 0 } }
    this.eqMeterOut = { l: { peak: 0, rms: 0 }, r: { peak: 0, rms: 0 } }
    this.meterPeak = 0
    this.meterL = { peak: 0, rms: 0 }
    this.meterR = { peak: 0, rms: 0 }
    this.meterVoices = { peak: 0, rms: 0 }
    this.flowDots = new Float32Array(0)
    this.scan = null
  }

  private applySink(sinkId: string): void {
    const ctx = this.ctx as (AudioContext & { setSinkId?: (id: string) => Promise<void> }) | null
    if (ctx?.setSinkId)
      ctx
        .setSinkId(sinkId)
        .then(() => this.reroute(() => this.applySpaceRoute())) // another device : another channel count
        .catch((e) => console.warn('[sonify] setSinkId', e))
  }

  /** Duck the output (15 ms), make the change, bring it back : a live rewire of
   *  the paths to the speakers clicked. */
  private reroute(change: () => void): void {
    const ctx = this.ctx, g = this.outG
    if (!ctx || !g || ctx.state !== 'running') { change(); return }
    this.routeChanges.push(change)
    if (this.routeTimer) return // a duck already running : this change joins it
    const t = ctx.currentTime + 0.005
    try { g.gain.cancelAndHoldAtTime(t) } catch { /* nothing to hold */ }
    g.gain.setTargetAtTime(0, t, 0.004)
    this.routeTimer = window.setTimeout(() => {
      this.routeTimer = 0
      const all = this.routeChanges
      this.routeChanges = []
      for (const c of all) { try { c() } catch (e) { console.warn('[sonify] reroute', e) } }
      if (this.outG !== g) return
      const t2 = ctx.currentTime + 0.005
      try { g.gain.cancelAndHoldAtTime(t2) } catch { /* nothing to hold */ }
      g.gain.setTargetAtTime(1, t2, 0.01)
    }, 50)
  }

  /** Space : the worklet's matrix (see soni.worklet.js SpaceBus) and whether its
   *  second output feeds the device (`nch` channels, discrete) instead of the
   *  stereo path through the EQ. The recordings keep the stereo mix either way. */
  setSpace(msg: SpaceMsg): void {
    this.spaceMsg = msg
    const on = msg.on && msg.nch > 0
    const preview = on && !!msg.preview
    const pieces = on ? msg.pieces ?? 0 : 0
    const route = on !== this.spaceRoute.on || preview !== this.spaceRoute.preview || (on && msg.nch !== this.spaceRoute.nch)
    if (route || pieces !== this.groupsWanted) {
      // the route, the worklet's switch and the Collage's piece groups change
      // together, under the duck (the piece groups rewired live clicked too)
      if (route) this.spaceRoute = { on, nch: msg.nch, preview }
      this.groupsWanted = pieces
      this.reroute(() => {
        if (this.spaceMsg) this.node?.port.postMessage(this.spaceMsg)
        if (route) this.applySpaceRoute()
        this.setCollageGroups(this.groupsWanted)
      })
    } else this.node?.port.postMessage(msg)
    if (!on) this.spaceMeter = null
  }

  /** The headphone preview's directions, one per output channel (az, el in
   *  degrees, SpatGRIS's convention; null : nothing on that channel). */
  setSpacePreviewDirs(dirs: Array<[number, number] | null>): void {
    this.previewDirs = dirs
    const key = dirs.map((d) => (d ? 1 : 0)).join('')
    const pv = this.spacePreview
    if (!pv || key !== this.previewKey) {
      this.previewKey = key
      // a new set of virtual speakers : rebuilt under the duck too (rebuilt live,
      // right after the headphones came on, it ticked)
      if (this.spaceRoute.preview) this.reroute(() => this.applySpaceRoute())
      return
    }
    // only the directions that moved (a fixed speaker was re-automated 30 times a
    // second, three events per panner)
    const t = this.ctx?.currentTime ?? 0
    dirs.forEach((d, i) => {
      const p = pv.pans[i], last = this.previewLast[i]
      if (!d || !p || (last && last[0] === d[0] && last[1] === d[1])) return
      placePanner(p, d, t)
      this.previewLast[i] = [d[0], d[1]]
    })
  }

  /** Space : sound the Collage pieces as up to `n` sources of their own. */
  setCollageGroups(n: number): void {
    this.collageGroups = n
    this.collage?.setGroups(n)
  }

  /** Where each Collage piece group sounds from : (x, y, weight) × groups, in
   *  the pieces' own frame coordinates (null : no Collage voice). */
  collageGroupPos(): Float32Array | null {
    return this.collage?.groupPos ?? null
  }

  /** The sample rate and buffer asked of the device : a new one starts the
   *  sound over on a fresh context (after the take, while one records). */
  setEngineFormat(f: AudioFormat): void {
    if (formatKey(f) === formatKey(this.fmt)) return
    this.fmt = { ...f }
    if (!this.ctx) {
      // a context still opening, on the format before : once it is up, start
      // over on this one (the change was dropped and the menu lied)
      const opening = this.ctxReady
      if (opening) void opening.then(() => { if (this.ctxReady === opening) this.applyFormat() }).catch(() => {})
      return
    }
    this.applyFormat()
  }

  // The open context on another format than the one asked : a fresh context
  // (after the take holding the bus; after a start under way)
  private applyFormat(): void {
    if (!this.ctx || formatKey(this.fmt) === this.ctxFmt) return
    if (this.starting) { this.fmtAfterStart = true; return }
    if (this.bus > 0) { this.healAfterTake = true; return }
    void this.rebuild()
  }

  /** What the device really gives (null : no audio context open). */
  latencyInfo(): LatencyInfo | null {
    return latencyOf(this.ctx)
  }

  /** Space places the channels itself (on speakers, or heard on headphones). */
  get spaceOn(): boolean {
    return this.spaceRoute.on
  }

  /** Where the stereo output lands on the device : a pair, or summed onto one
   *  channel (Space, when on, places the channels itself). */
  setOutChannels(p: ChPick): void {
    if (p.l === this.outPick.l && p.r === this.outPick.r) return
    this.outPick = { ...p }
    if (this.ctx && this.node && this.outG) this.reroute(() => this.applySpaceRoute())
  }

  /** The input the Filter's line-in opens : the Audio section's device ('' :
   *  the default input) and its channels. An open line-in follows at once. */
  setLineInput(id: string, label: string, pick: ChPick): void {
    const d = this.lineDev
    const devChanged = d.id !== id
    this.lineDev = { id, label, pick: { ...pick } }
    if (!devChanged) { this.lineRoute?.set(pick); return }
    if (this.lineWanted) {
      // open again on the new device
      this.lineWanted = false
      this.syncLineIn(true)
    }
  }

  /** The most channels the output device takes (Web Audio stops at 32). */
  outputChannels(): number {
    return Math.min(SPACE_MAX_CH, this.ctx?.destination.maxChannelCount ?? 2)
  }

  private applySpaceRoute(): void {
    const ctx = this.ctx, node = this.node, out = this.outG
    if (!ctx || !node || !out) return
    const dst = ctx.destination
    try { node.disconnect(out) } catch { /* not connected */ }
    try { this.eqNode?.disconnect(out) } catch { /* not connected */ }
    // the channel pick's nodes go; the output gain feeds the device again below
    // (nodes of an older context, Sonify started again : nothing to unwire)
    if (this.outNodes.length && this.outNodes[0].context !== ctx) this.outNodes = []
    if (this.outNodes.length) {
      try { out.disconnect() } catch { /* not connected */ }
      for (const x of this.outNodes) { try { x.disconnect() } catch { /* gone */ } }
      this.outNodes = []
      out.connect(dst)
    }
    this.previewLast = []
    // the output gain carries the channels as the device takes them
    const layout = (n: number, discrete: boolean): void => {
      for (const x of [dst, out] as AudioNode[]) {
        x.channelCount = n
        x.channelCountMode = 'explicit'
        x.channelInterpretation = discrete ? 'discrete' : 'speakers'
      }
    }
    const old = this.spacePreview
    if (old) {
      try { node.disconnect(old.split) } catch { /* not connected */ }
      try { old.split.disconnect(); old.pans.forEach((p) => p?.disconnect()); old.sum.disconnect(); old.trim.disconnect(); old.lim.disconnect() } catch { /* gone */ }
      this.spacePreview = null
    }
    try {
      if (this.spaceRoute.on && this.spaceRoute.preview) {
        // headphones : every channel at its place, heard through the HRTF
        layout(Math.min(2, dst.maxChannelCount), false)
        const n = Math.max(1, Math.min(this.spaceRoute.nch, SPACE_MAX_CH))
        const split = ctx.createChannelSplitter(n)
        const sum = ctx.createGain()
        const pans: Array<PannerNode | null> = []
        const t = ctx.currentTime
        for (let i = 0; i < n; i++) {
          const d = this.previewDirs[i]
          if (!d) { pans.push(null); continue }
          const p = ctx.createPanner()
          p.panningModel = 'HRTF'
          p.distanceModel = 'inverse'
          p.refDistance = 1
          p.rolloffFactor = 0
          placePanner(p, d, t, true)
          split.connect(p, i)
          p.connect(sum)
          pans.push(p)
        }
        node.connect(split, 1)
        // The virtual speakers near a voice add up almost in phase at the ears, so
        // the binaural sum runs hotter than the stereo mix (and nothing held it :
        // the engine's limiter sits before the panners). Trimmed to the stereo
        // mix's level, then a limiter, before the device clips it.
        const trim = ctx.createGain()
        trim.gain.value = PREVIEW_TRIM
        const lim = ctx.createDynamicsCompressor()
        lim.threshold.value = -3 // its makeup and finite ratio : a -1.5 threshold let peaks near 0 dBFS through
        lim.knee.value = 0
        lim.ratio.value = 20
        lim.attack.value = 0.002
        lim.release.value = 0.15
        sum.connect(trim).connect(lim).connect(out)
        this.spacePreview = { split, pans, sum, trim, lim }
      } else if (this.spaceRoute.on) {
        layout(Math.max(1, Math.min(this.spaceRoute.nch, dst.maxChannelCount, SPACE_MAX_CH)), true)
        node.connect(out, 1)
      } else if (isDefaultPick(this.outPick) || !pickFits(this.outPick, dst.maxChannelCount)) {
        // 1+2 (also for a pick this device does not have : plain stereo, not its
        // sides squeezed onto its last channel)
        layout(Math.min(2, dst.maxChannelCount), false)
        this.eqNode?.connect(out)
      } else {
        // the stereo onto the picked channels of the device (outputs 3+4 of an
        // interface), or summed onto one : the output gain stays stereo, the
        // device takes all its channels. Only the gain is set here : the device's
        // own count is left as outputRoute wants it (a change of it restarts the
        // device, and 2 then n restarted it twice on every start, mid-take too)
        out.channelCount = Math.min(2, dst.maxChannelCount)
        out.channelCountMode = 'explicit'
        out.channelInterpretation = 'speakers'
        try { out.disconnect() } catch { /* not connected */ }
        const r = outputRoute(ctx, dst, this.outPick)
        out.connect(r.input)
        this.eqNode?.connect(out)
        // (the first node is what the output gain feeds : kept to unwire it)
        this.outNodes = r.nodes
      }
    } catch (e) {
      console.warn('[sonify] space route', e)
      this.eqNode?.connect(out)
    }
  }

  /** The next pushConfig's pitch change slides over `sec` seconds (the key
   *  sequencer sets it around its own key change, then clears it). */
  glideNext(sec: number): void {
    this.glideOnce = Math.max(0, Math.min(8, sec || 0))
  }

  pushConfig(cfg: SoniConfig): void {
    // The output EQ, when it changed (its own node, its own message).
    if (this.eqNode) {
      const eq = normalizeEq(cfg.eq)
      const key = JSON.stringify(eq)
      if (key !== this.eqSent) {
        this.eqSent = key
        this.eqNode.port.postMessage({ t: 'eq', eq })
      }
    }
    // Deep-fill against the defaults so no voice — or voice FIELD — is ever
    // missing (old localStorage / sessions / scenes / presets saved before a
    // voice or param existed). A partial config used to silence the whole engine
    // (a missing voice threw; a missing field went NaN).
    const d = defaultSoniConfig()
    cfg = {
      ...d, ...cfg,
      spectra: { ...d.spectra, ...cfg.spectra },
      orbit: { ...d.orbit, ...cfg.orbit },
      flow: { ...d.flow, ...cfg.flow },
      events: { ...d.events, ...cfg.events },
      raster: { ...d.raster, ...cfg.raster },
      sstv: { ...d.sstv, ...cfg.sstv },
      filter: { ...d.filter, ...cfg.filter },
      signal: {
        ...d.signal, ...cfg.signal,
        play: cfg.signal?.play === 'picture' ? 'picture' : 'heads',
        pmode: cfg.signal?.pmode === 'keyboard' || cfg.signal?.pmode === 'radial' ? cfg.signal.pmode : 'height',
        tie: !!cfg.signal?.tie,
        patch: normalizeSignalPatch(cfg.signal?.patch)
      },
      chord: { ...d.chord, ...cfg.chord },
      collage: { ...d.collage, ...cfg.collage },
      assemblage: { ...d.assemblage, ...cfg.assemblage },
      fx: { ...d.fx, ...cfg.fx },
      synth: normalizeSynth(cfg.synth),
      // Older presets/scenes carried 7 (pre-Chord), 8 (pre-Collage), 9
      // (pre-Signal), 10 (pre-Assemblage) or 11 (pre-Synth) entries : keep
      // their filter positions and pad the newer channels to bypass (0.5)
      // instead of discarding the whole array. Any other shape → default.
      mixFilter:
        Array.isArray(cfg.mixFilter) && cfg.mixFilter.length >= 7 && cfg.mixFilter.length <= 12
          ? [...cfg.mixFilter, 0.5, 0.5, 0.5, 0.5, 0.5].slice(0, 12)
          : d.mixFilter
    }
    const sinkChanged = cfg.sinkId !== this.cfg.sinkId
    this.cfg = cfg
    const glide = this.glideOnce
    this.glideOnce = 0
    // (before the node check : picked while Sonify was off, on a context kept
    // warm, the device was never applied and Sonify came back on the old one)
    if (sinkChanged) this.applySink(cfg.sinkId)
    if (!this.node) return
    // grain pitch table for the flow voice
    this.grainFreqs = cfg.flow.quantize
      ? scaleTable(effRoot(cfg), cfg.scale, cfg.flow.loOct, cfg.flow.hiOct)
      : new Float32Array(0)
    // the Collage resonators' notes : centre = the lowest, the frame's edge = the
    // highest. A glide starts from where they are now.
    this.collageNotes.set(scaleTable(effRoot(cfg), cfg.scale, cfg.collage.loOct, Math.max(cfg.collage.loOct + 1, cfg.collage.hiOct)), glide)
    // the Assemblage resonators' notes : the map's centre = the lowest (they
    // glide too : they jumped while the Collage's slid)
    this.asmNotes.set(scaleTable(effRoot(cfg), cfg.scale, cfg.assemblage.loOct, Math.max(cfg.assemblage.loOct + 1, cfg.assemblage.hiOct)), glide)
    // Signal's scale table. Built whatever `snap` says : snap BLENDS the free
    // frequency with this one, so the quantized end must always exist.
    {
      const tab = scaleTable(effRoot(cfg), cfg.scale, cfg.signal.loOct, cfg.signal.hiOct)
      if (tab.length !== this.signalFreqs.length || tab.some((f, i) => f !== this.signalFreqs[i])) this.signalFreqs = tab
    }
    // note pitch table for the events voice
    this.eventFreqs = cfg.events.quantize
      ? scaleTable(effRoot(cfg), cfg.scale, cfg.events.loOct, cfg.events.hiOct)
      : new Float32Array(0)
    // the Synth's notes : a new array only when they change (the players then
    // move every playing note to the same place on the new scale, slid there)
    {
      const tab = scaleTable(effRoot(cfg), cfg.scale, cfg.synth.loOct, cfg.synth.hiOct)
      if (tab.length !== this.synthTable.length || tab.some((f, i) => f !== this.synthTable[i])) this.synthTable = tab
    }
    // Sonify off, the engine running for the Audio Layer : every voice silent.
    const live = !!cfg.on
    this.node.port.postMessage({
      t: 'cfg',
      cfg: {
        master: cfg.master,
        spectra: {
          on: live && cfg.spectra.on, tap: cfg.spectra.tap, gain: cfg.spectra.gain, pan: cfg.spectra.pan,
          sweepOn: cfg.spectra.sweepOn, sweepHz: cfg.spectra.sync ? syncSweepHz(this.bpm) : cfg.spectra.sweepHz, x: cfg.spectra.x, gamma: cfg.spectra.gamma,
          breath: cfg.spectra.breath ?? 0, path: cfg.spectra.path ?? 0, pace: cfg.spectra.pace ?? 0
        },
        orbit: {
          on: live && cfg.orbit.on, tap: cfg.orbit.tap, gain: cfg.orbit.gain, pan: cfg.orbit.pan,
          freq: cfg.orbit.quantize
            ? (this.snapNote(cfg.orbit.note))
            : cfg.orbit.freq,
          ratio: cfg.orbit.ratio, cx: cfg.orbit.cx, cy: cfg.orbit.cy, rx: cfg.orbit.rx, ry: cfg.orbit.ry,
          drive: cfg.orbit.drive, smooth: cfg.orbit.smooth
        },
        flow: {
          on: live && cfg.flow.on, tap: cfg.flow.tap, gain: cfg.flow.gain, pan: cfg.flow.pan,
          dur: cfg.flow.dur, noise: cfg.flow.noise, colour: cfg.flow.colour ?? 0
        },
        events: {
          on: live && cfg.events.on, gain: cfg.events.gain, pan: cfg.events.pan,
          wave: cfg.events.wave, decay: cfg.events.decay, highs: cfg.events.highs
        },
        raster: {
          on: live && cfg.raster.on, tap: cfg.raster.tap, gain: cfg.raster.gain, pan: cfg.raster.pan,
          freq: cfg.raster.quantize ? this.snapNote(cfg.raster.note) : cfg.raster.freq,
          rx: cfg.raster.rx, ry: cfg.raster.ry, rw: cfg.raster.rw, rh: cfg.raster.rh,
          smooth: cfg.raster.smooth, tone: cfg.raster.tone ?? 0.6
        },
        sstv: {
          on: live && cfg.sstv.on, tap: cfg.sstv.tap, gain: cfg.sstv.gain, pan: cfg.sstv.pan,
          lineHz: cfg.sstv.sync ? syncLineHz(this.bpm) : cfg.sstv.lineHz, dev: cfg.sstv.dev, syncLev: cfg.sstv.syncLev
        },
        filter: {
          on: live && cfg.filter.on, tap: cfg.filter.tap, gain: cfg.filter.gain, pan: cfg.filter.pan,
          q: cfg.filter.q, noise: cfg.filter.lineIn ? cfg.filter.noise * 0.25 : cfg.filter.noise,
          sweepOn: cfg.filter.sweepOn, sweepHz: cfg.filter.sweepHz, x: cfg.filter.x, gamma: cfg.filter.gamma,
          path: cfg.filter.path ?? 0, pace: cfg.filter.pace ?? 0, loop: cfg.filter.loop ?? 0
        },
        signal: {
          on: live && cfg.signal.on, gain: cfg.signal.gain, pan: cfg.signal.pan,
          wave: cfg.signal.wave, decay: cfg.signal.decay, tone: cfg.signal.tone, fm: cfg.signal.fm
        },
        chord: {
          on: live && cfg.chord.on, tap: cfg.chord.tap, gain: cfg.chord.gain, pan: cfg.chord.pan,
          gamma: cfg.chord.gamma, spread: cfg.chord.spread, attack: cfg.chord.attack,
          release: cfg.chord.release, tone: cfg.chord.tone,
          waves: cfg.chord.waves, wavesRate: cfg.chord.wavesRate, wavesSync: cfg.chord.wavesSync,
          noise: cfg.chord.noise, air: cfg.chord.air
        },
        collage: {
          on: live && cfg.collage.on, gain: cfg.collage.gain, pan: cfg.collage.pan,
          bank: cfg.collage.bank, bankSend: cfg.collage.bankSend, decay: cfg.collage.decay, choke: cfg.collage.choke,
          cutoff: cfg.collage.cutoff, peak: cfg.collage.peak, slope: cfg.collage.slope, tone: cfg.collage.tone,
          tilt: cfg.collage.tilt, waves: cfg.collage.waves, wavesRate: cfg.collage.wavesRate, wavesSync: cfg.collage.wavesSync,
          noise: cfg.collage.noise, noiseRate: cfg.collage.noiseRate, noiseSync: cfg.collage.noiseSync,
          detune: cfg.collage.detune, voicing: cfg.collage.voicing, ringIn: cfg.collage.ringIn ?? 0,
          comp: cfg.collage.comp ?? 0
        },
        assemblage: {
          on: live && cfg.assemblage.on, gain: cfg.assemblage.gain, pan: cfg.assemblage.pan,
          bank: cfg.assemblage.bank, bankSend: cfg.assemblage.bankSend, decay: cfg.assemblage.decay, choke: cfg.assemblage.choke,
          cutoff: cfg.assemblage.cutoff, peak: cfg.assemblage.peak, slope: cfg.assemblage.slope, tone: cfg.assemblage.tone,
          tilt: cfg.assemblage.tilt, waves: cfg.assemblage.waves, wavesRate: cfg.assemblage.wavesRate, wavesSync: cfg.assemblage.wavesSync,
          noise: cfg.assemblage.noise, noiseRate: cfg.assemblage.noiseRate, noiseSync: cfg.assemblage.noiseSync,
          detune: cfg.assemblage.detune, voicing: cfg.assemblage.voicing, ringIn: cfg.assemblage.ringIn ?? 0,
          comp: cfg.assemblage.comp ?? 0
        },
        // the Synth : its voice fields and the engine's static sound (the
        // worklet hands the sound to the engine's setConfig when it changes)
        synth: { on: live && cfg.synth.on, gain: cfg.synth.gain, pan: cfg.synth.pan, ...synthSound(cfg.synth) },
        fx: { ...cfg.fx },
        mixFilter: cfg.mixFilter
      },
      spectraFreqs: spectraFreqs(cfg, this.ctx?.sampleRate ?? 48000),
      filterFreqs: filterFreqs(cfg),
      chordFreqs: chordFreqs(cfg),
      ringFreqs: ringFreqs(cfg),
      asmRingFreqs: ringFreqs(cfg, cfg.assemblage),
      glide
    })
    this.chordSentN = chordCount(cfg)
    // The config replaced the worklet's whole state, modulation included :
    // put the modulated values straight back (waiting for the next tick left a
    // modulated pitch or probe snapping to its base for up to 50 ms on every
    // slider move, OSC message and sequencer step).
    if (cfg.on) this.postMod()
    // the line-in : a microphone / interface (once armed), or the Audio Layer
    this.syncLineIn(this.lineArmed && this.micWanted(cfg))
    this.syncLayerLine()
  }

  /** The Filter voice plays the microphone / interface (Sonify on). */
  private micWanted(cfg: SoniConfig): boolean {
    return !!cfg.on && cfg.filter.on && cfg.filter.lineIn && cfg.filter.lineFrom !== 'layer'
  }

  /** The line-in may open its input : its button (the performer's own act) or
   *  an installation's boot (`forGood` : no load lets it go). It opens now if
   *  the Filter voice plays it. */
  armLineIn(forGood = false): void {
    if (forGood) this.lineForGood = true
    if (!this.lineArmed) {
      this.lineArmed = true
      for (const fn of this.lineListeners) fn()
    }
    if (this.node) this.syncLineIn(this.micWanted(this.cfg))
  }

  /** A whole sound is about to load (a session, a scene, a preset or a
   *  sequencer step's, an undo) : an open line-in stays open through it, a
   *  closed one stays closed (its button opens it again). */
  loadingSound(): void {
    if (!this.lineArmed || this.lineWanted || this.lineForGood) return
    this.lineArmed = false
    for (const fn of this.lineListeners) fn()
  }

  /** May the line-in open its input (the page lights its button by it)? */
  lineInArmed(): boolean { return this.lineArmed }

  onLineArm(fn: () => void): () => void {
    this.lineListeners.add(fn)
    return () => { this.lineListeners.delete(fn) }
  }

  /** Open/close the line-in tap for the Filter voice (mic/line via WebRTC). */
  private syncLineIn(want: boolean): void {
    if (want === this.lineWanted) return
    this.lineWanted = want
    const req = ++this.lineReq
    if (!want) {
      this.lineSrc?.disconnect()
      this.lineSrc = null
      this.lineStream?.getTracks().forEach((t) => t.stop())
      this.lineStream = null
      return
    }
    const ctx = this.ctx
    if (!ctx || !this.node) return
    // the Audio section's input (by its id, else by its name, else the default),
    // every channel it gives so the picked ones can be taken
    const audio: MediaTrackConstraints = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 32 } }
    const dev = this.lineDev
    const md = navigator.mediaDevices
    const open = async (): Promise<MediaStream> => {
      if (!dev.id) return md.getUserMedia({ audio })
      try {
        return await md.getUserMedia({ audio: { ...audio, deviceId: { exact: dev.id } } })
      } catch {
        const same = dev.label ? (await md.enumerateDevices()).find((d) => d.kind === 'audioinput' && d.label === dev.label) : undefined
        return md.getUserMedia({ audio: same ? { ...audio, deviceId: { exact: same.deviceId } } : audio })
      }
    }
    open()
      .then((stream) => {
        if (req !== this.lineReq || !this.lineWanted || !this.ctx || !this.node) { stream.getTracks().forEach((t) => t.stop()); return }
        // never two mics summed into the Filter : anything still open goes first
        this.lineSrc?.disconnect()
        this.lineStream?.getTracks().forEach((t) => t.stop())
        this.lineStream = stream
        const raw = this.ctx.createMediaStreamSource(stream)
        const n = Math.max(1, Math.min(32, stream.getAudioTracks()[0]?.getSettings().channelCount ?? 2))
        const route = new InputPick(this.ctx, raw, n, this.lineDev.pick)
        // the Filter plays one channel (the worklet reads input 0's first) : the
        // pair summed to mono, so both its sides are heard ((L + R) / 2; a mono
        // pick, the same channel on both, comes through as it is)
        const mono = this.ctx.createGain()
        mono.channelCount = 1
        mono.channelCountMode = 'explicit'
        mono.channelInterpretation = 'speakers'
        route.out.connect(mono)
        mono.connect(this.node)
        this.lineRoute = route
        this.lineSrc = { disconnect: () => { try { raw.disconnect(); mono.disconnect() } catch { /* gone */ } route.dispose(); if (this.lineRoute === route) this.lineRoute = null } }
      })
      .catch((e) => console.warn('[sonify] line-in unavailable, noise only', e))
  }

  /** Snap the orbit's note number onto the active scale, return Hz. Includes the
   *  global root-octave transpose (the octave half of effRoot) so Orbit/Raster
   *  ride the root octave with every other voice (rootOct 3 = no shift). */
  private snapNote(note: number): number {
    const steps = SCALE_STEPS[this.cfg.scale]
    const rel = ((note - this.cfg.root) % 12 + 12) % 12
    let best = steps[0], bd = 99
    for (const s of steps) { const d = Math.abs(s - rel); if (d < bd) { bd = d; best = s } }
    return noteFreq(note - rel + best + 12 * ((this.cfg.rootOct ?? 3) - 3))
  }

  /** Probe modulation overlay : ship the EFFECTIVE probe values (base +
   *  whatever the mod-matrix / Meta knobs wrote this frame), every tick and
   *  right after every config. Always sent, so releasing a modulator reverts to
   *  the base cleanly. Guarded so a modulation hiccup can NEVER stop the
   *  grid-send (which would silence every voice : they all read the same taps). */
  private postMod(): void {
    const node = this.node
    if (!node) return
    try {
      const mv = sonifyModValues
      const g = (k: string, base: number): number => mv.get(k) ?? base
      const c = this.cfg
      const oPitch = mv.get('orbitPitch')
      const rPitch = mv.get('rasterPitch')
      const m = {
        spectra: { x: g('spectraX', c.spectra.x) },
        filter: { x: g('filterX', c.filter.x) },
        orbit: {
          cx: g('orbitX', c.orbit.cx), cy: g('orbitY', c.orbit.cy),
          rx: g('orbitR', c.orbit.rx), ry: g('orbitR', c.orbit.ry),
          freq: oPitch !== undefined
            ? (c.orbit.quantize ? this.snapNote(Math.round(oPitch)) : noteFreq(oPitch))
            : (c.orbit.quantize ? this.snapNote(c.orbit.note) : c.orbit.freq)
        },
        raster: {
          rx: g('rasterX', c.raster.rx), ry: g('rasterY', c.raster.ry),
          rw: g('rasterW', c.raster.rw), rh: g('rasterH', c.raster.rh),
          freq: rPitch !== undefined
            ? (c.raster.quantize ? this.snapNote(Math.round(rPitch)) : noteFreq(rPitch))
            : (c.raster.quantize ? this.snapNote(c.raster.note) : c.raster.freq)
        }
      }
      // Simple scalar mods : always send the EFFECTIVE value (mod or base), so
      // releasing a modulator reverts cleanly. The worklet merges these onto its
      // live cfg (voice renders read them per-block; fx re-applies, see applyFx).
      const mm = m as unknown as Record<string, Record<string, number>>
      for (const param in SONI_SIMPLE_MODS) {
        const [voice, field] = SONI_SIMPLE_MODS[param]
        const vc = c[voice] as unknown as Record<string, number> | undefined
        const base = vc ? vc[field] : undefined
        if (typeof base !== 'number') continue // defensive : partial config → skip
        ;(mm[voice] ??= {})[field] = g(param, base)
      }
      // Synced rates follow the tempo here, every tick (tap tempo, an OSC tempo
      // stream). They used to be written into the config and the whole config
      // pushed at every tempo step (30 a second from a tempo stream), and the
      // user's own rate was lost to the last synced one.
      if (c.spectra.sync) (mm.spectra ??= {}).sweepHz = syncSweepHz(this.bpm)
      if (c.sstv.sync) (mm.sstv ??= {}).lineHz = syncLineHz(this.bpm)
      node.port.postMessage({ t: 'mod', m, bpm: this.bpm })
      // A modulator on the Chord's note count : its notes again when it moves
      // (and back to the slider's when the modulator lets go).
      const cn = chordCount(c)
      if (cn !== this.chordSentN) {
        this.chordSentN = cn
        node.port.postMessage({ t: 'chord', freqs: chordFreqs(c) })
      }
      this.liveProbes = {
        spectraX: m.spectra.x, filterX: m.filter.x,
        orbitX: m.orbit.cx, orbitY: m.orbit.cy, orbitR: m.orbit.rx, orbitRY: m.orbit.ry,
        rasterX: m.raster.rx, rasterY: m.raster.ry, rasterW: m.raster.rw, rasterH: m.raster.rh
      }
    } catch (e) {
      console.error('[sonify] mod overlay skipped', e)
    }
  }

  /** Per-frame pump : read the active taps from the compositor, ship grids to
   *  the worklet, run flow analysis. Call from the App loop AFTER render().
   *  Throttled to ~30Hz. */
  tick(comp: GridReader, nowMs: number, bpm: number): void {
    this.bpm = bpm > 0 ? bpm : 120
    const node = this.node
    if (!node || !this.cfg.on) {
      if (node) {
        // Sonify off, the Audio Layer holding the engine : the films fade out as
        // a voice switched off does, then go (released at once, they were cut
        // while the worklet's voice gate was still closing : a click)
        if (this.collage) {
          if (!this.collageOffAt) { this.collage.silence(); this.collageOffAt = nowMs }
          else if (nowMs - this.collageOffAt > 80) { this.collage.dispose(); this.collage = null; this.collageOffAt = 0 }
        }
        if (this.asm) {
          if (!this.asmOffAt) { this.asm.silence(); this.asmOffAt = nowMs }
          else if (nowMs - this.asmOffAt > 80) { this.asm.dispose(); this.asm = null; this.asmOffAt = 0 }
        }
      } else {
        if (this.collage) { this.collage.dispose(); this.collage = null }
        if (this.asm) { this.asm.dispose(); this.asm = null }
        this.collageOffAt = 0
        this.asmOffAt = 0
      }
      this.assemblageSets = []
      this.synthStop()
      this.sigPpStop()
      return
    }
    // ~30 Hz. (33 against a two-frame period of 33.3 ms at 60 Hz let frame
    // jitter skip to every third frame : an uneven 24..30 Hz.)
    if (nowMs - this.lastTick < 30) return
    const dt = Math.min(0.1, (nowMs - this.lastTick) / 1000)
    this.lastTick = nowMs

    // Collage voice : follow every Collage wall's films and pieces. Off = the
    // whole graph goes (its players stop decoding).
    try {
      if (this.cfg.collage.on && this.ctx) {
        this.collageOffAt = 0
        if (!this.collage) {
          this.collage = new CollageVoice(this.ctx)
          this.collage.out.connect(node, 0, 1) // the bus on 0-1, Space's piece groups on 2..
          this.collage.setGroups(this.collageGroups)
        }
        const mv = sonifyModValues
        const c = this.cfg.collage
        this.collage.update(comp.collageSounds?.() ?? [], {
          reso: mv.get('collageReso') ?? c.reso,
          ring: mv.get('collageRing') ?? c.ring,
          bright: c.bright,
          width: mv.get('collageWidth') ?? c.width,
          inGain: Math.pow(10, (c.inGain ?? 0) / 20),
          hp: c.hp ?? 20,
          lp: c.lp ?? 20000,
          hpSlope: c.hpSlope === 12 ? 12 : 24,
          lpSlope: c.lpSlope === 12 ? 12 : 24
        }, this.collageNotes.now())
      } else if (this.collage) {
        // fade it out, then release it (at once, the films stopped mid-wave)
        if (!this.collageOffAt) { this.collage.silence(); this.collageOffAt = nowMs }
        else if (nowMs - this.collageOffAt > 80) { this.collage.dispose(); this.collage = null; this.collageOffAt = 0 }
      }
    } catch (e) {
      // by name : the log file printed a DOMException as [object DOMException]
      const err = e as Error
      console.warn('[sonify] collage voice', err?.name ? `${err.name}: ${err.message}\n${String(err.stack ?? '').split('\n').slice(1, 4).join('\n')}` : e)
    }

    // Assemblage voice : each Assemblage on a layer, one piece whose film is the
    // clip on screen (a cut = a crossfade to the next clip's original file),
    // placed by its corpus unit on the Assemble map.
    try {
      const a = this.cfg.assemblage
      this.assemblageSets = []
      if (a.on && this.ctx) {
        this.asmOffAt = 0
        if (!this.asm) {
          this.asm = new CollageVoice(this.ctx)
          this.asm.out.connect(node, 0, 3)
        }
        const mv = sonifyModValues
        const rows = comp.assembleSounds?.() ?? []
        // (`files` : the edit's originals, their audio copies made ahead of the cuts;
        // `next` : the clip the edit cuts to next, its player loaded ahead)
        const sets: CollageSoundSet[] = rows.map((r) => {
          const [x, y] = this.unitPlace?.(r.unitId) ?? hashPlace(r.unitId)
          return {
            id: r.id, level: r.level, aspect: 1, pieces: [{ x, y, deck: 0, keep: 1 }],
            decks: [{ el: r.el, path: r.path, next: r.next }], cut: r.cut, files: r.files
          }
        })
        this.assemblageSets = sets
        // the shot on screen shapes the tone (`look`) : the first edit's clip
        const lk = Math.max(0, Math.min(1, a.look ?? 0))
        const lu = lk > 0 && rows[0] ? this.unitLook?.(rows[0].unitId) ?? null : null
        const mixL = (base: number, v: number | undefined): number => (lu && v !== undefined ? base + (v - base) * lk : base)
        this.asm.update(sets, {
          reso: mv.get('asmReso') ?? a.reso,
          ring: mixL(mv.get('asmRing') ?? a.ring, lu ? 1 - lu.grain : undefined),
          bright: mixL(a.bright, lu?.detail),
          width: mv.get('asmWidth') ?? a.width,
          inGain: Math.pow(10, (a.inGain ?? 0) / 20),
          hp: a.hp ?? 20,
          lp: a.lp ?? 20000,
          hpSlope: a.hpSlope === 12 ? 12 : 24,
          lpSlope: a.lpSlope === 12 ? 12 : 24,
          accent: mixL(mv.get('asmAccent') ?? a.accent, lu?.motion),
          tape: a.tape
        }, this.asmNotes.now())
      } else if (this.asm) {
        if (!this.asmOffAt) { this.asm.silence(); this.asmOffAt = nowMs }
        else if (nowMs - this.asmOffAt > 80) { this.asm.dispose(); this.asm = null; this.asmOffAt = 0 }
      }
    } catch (e) {
      const err = e as Error
      console.warn('[sonify] assemblage voice', err?.name ? `${err.name}: ${err.message}` : e)
    }

    // (the synced Spectra sweep and SSTV line rate follow the tempo in postMod)
    this.postMod()

    const need = [false, false]
    if (this.cfg.spectra.on) need[this.cfg.spectra.tap] = true
    if (this.cfg.orbit.on) need[this.cfg.orbit.tap] = true
    if (this.cfg.flow.on) need[this.cfg.flow.tap] = true
    if (this.cfg.events.on) need[this.cfg.events.tap] = true
    if (this.cfg.raster.on) need[this.cfg.raster.tap] = true
    if (this.cfg.sstv.on) need[this.cfg.sstv.tap] = true
    if (this.cfg.filter.on) need[this.cfg.filter.tap] = true
    if (this.cfg.chord.on) need[this.cfg.chord.tap] = true
    // Signal reads the picture too. Missing here, its tap was read only when
    // ANOTHER voice happened to claim it : alone, Signal never scanned at all.
    // The Synth : its things are found on its tap's grids. Off, or found on
    // something else now (another tap or source, another read mode, another
    // voice count) : every note off, the things forgotten.
    const sy = this.cfg.synth
    if (sy.on) {
      need[sy.tap] = true
      const tp = this.cfg.taps[sy.tap]
      const key = `${sy.tap}:${tp.kind}:${tp.layer}:${sy.mode}:${sy.voices}`
      if (key !== this.synthKey) { this.synthStop(); this.synthKey = key }
    } else this.synthStop()
    const sgc = this.cfg.signal
    if (sgc.on && sgc.play === 'picture') {
      // Picture Play : found on something else now (another tap or source,
      // another read, STRIKE ↔ TIE) : every hold let go, the things forgotten
      const tp = this.cfg.taps[sgc.tap]
      const key = `${sgc.tap}:${tp.kind}:${tp.layer}:${sgc.pmode}:${sgc.tie ? 1 : 0}`
      if (key !== this.sigPpKey) { this.sigPpStop(); this.sigPpKey = key }
    } else this.sigPpStop()
    if (this.cfg.signal.on) need[this.cfg.signal.tap] = true
    else if (this.sigBeats !== -1 || this.signalDots.length || this.signalBars.length) {
      // off : no marks left on the overlay for the next switch-on to show
      // before its first step, and a synced clock re-anchors on the bar then
      this.sigBeats = -1
      this.signalDots = new Float32Array(0)
      this.signalBars = new Float32Array(0)
    }

    // Both taps in one read (Compositor.readSonifyGrids).
    const got = comp.readSonifyGrids([need[0] ? this.cfg.taps[0] : null, need[1] ? this.cfg.taps[1] : null], this.rgbaTap)
    for (let t = 0; t < 2; t++) {
      if (!need[t] || !got[t]) continue
      const tap = this.cfg.taps[t]
      const rgba = this.rgbaTap[t]
      this.rgba = rgba
      // RGBA → luma (Rec.601), flipped vertically (GL reads bottom-up; the
      // worklet expects row 0 = image TOP so y maps naturally).
      const prev = this.lumaPrev[t]
      const cur = this.luma[t]
      // A tap that wasn't read last tick (a voice just switched on, Sonify just
      // started) or now reads another source has no real previous frame : the
      // motion against it was a one-frame splash of grains and notes.
      const key = `${tap.kind}:${tap.layer}`
      const fresh = this.lastFrameAt[t] === 0 || nowMs - this.lastFrameAt[t] > 150 || key !== this.tapKey[t]
      this.tapKey[t] = key
      prev.set(cur)
      for (let y = 0; y < GRID; y++) {
        const src = (GRID - 1 - y) * GRID * 4
        const dst = y * GRID
        for (let x = 0; x < GRID; x++) {
          const i = src + x * 4
          cur[dst + x] = (this.rgba[i] * 77 + this.rgba[i + 1] * 150 + this.rgba[i + 2] * 29) >> 8
        }
      }
      if (fresh) prev.set(cur)
      const frameDt = this.lastFrameAt[t] > 0 ? Math.min(0.1, (nowMs - this.lastFrameAt[t]) / 1000) : 0.033
      this.lastFrameAt[t] = nowMs
      // Transfer a copy (the live buffer stays ours)
      const copy = new Uint8Array(cur)
      node.port.postMessage({ t: 'grid', tap: t, dt: frameDt, data: copy }, [copy.buffer])

      if (this.cfg.flow.on && this.cfg.flow.tap === t) this.analyzeFlow(t, dt)
      if (this.cfg.events.on && this.cfg.events.tap === t) this.analyzeEvents(t, frameDt)
      if (this.cfg.signal.on && this.cfg.signal.tap === t) {
        if (this.cfg.signal.play === 'picture') this.analyzeSignalPicture(t, frameDt, nowMs, fresh)
        else this.analyzeSignal(t, frameDt)
      }
      if (sy.on && sy.tap === t) this.analyzeSynth(t, frameDt, nowMs, fresh)
    }
  }

  /** The composition's frame : its aspect, and the dome when it is on (the
   *  Synth's radial pitch reads the domemaster : the zenith low, the rim high). */
  setFrame(aspect: number, dome: DomeConfig | null): void {
    if (Number.isFinite(aspect) && aspect > 0) this.frame.aspect = aspect
    this.frame.dome = dome && dome.enabled ? dome : null
  }

  /** Radial pitch : 0 at the centre, 1 at the edge. On a full dome the
   *  domemaster's centre is the zenith and its rim the edge of the aperture
   *  (pictureToDirection maps the frame point as the dome does); flat, the
   *  aspect-true distance from the middle, the corners the edge (the Collage
   *  voice's rule). */
  private radialOf = (x: number, y: number): number => {
    const d = this.frame.dome
    if (d && d.mode === 'fisheye') {
      const dir = pictureToDirection(x, y, d, this.frame.aspect, 0, { width: 360, low: 0, high: 90 })
      return Math.max(0, Math.min(1, (90 - dir.el) / Math.max(1, d.aperture / 2)))
    }
    const a = this.frame.aspect
    const dx = (x - 0.5) * a, dy = y - 0.5
    return Math.min(1, Math.hypot(dx, dy) / Math.hypot(0.5 * a, 0.5))
  }

  /** The Synth's players on this tap's grids (synthPlay.ts) : the moving things,
   *  their notes and their patchbay mods, sent to the worklet in one message. */
  private analyzeSynth(t: number, frameDt: number, nowMs: number, fresh: boolean): void {
    const node = this.node
    if (!node) return
    const sm = sonifyModValues.get('synthSens')
    const synthSensMod = sm !== undefined && Number.isFinite(sm) ? Math.max(0, Math.min(1, sm)) : undefined
    const out = this.synthPlay.step({
      cur: this.luma[t], prev: this.lumaPrev[t], rgba: this.rgbaTap[t], fresh,
      // (a modulator on the sense has to reach the finder : the player reads the
      // sense off the config, and only its depths through `mod`)
      dt: frameDt, nowMs, cfg: synthSensMod === undefined ? this.cfg.synth : { ...this.cfg.synth, sens: synthSensMod }, table: this.synthTable,
      aspect: this.frame.aspect, radial: this.radialOf,
      // (the beat clock was counted at the frame's start : carried on to now,
      // a render of a few ms ago would put every grid onset that much late)
      beats: soniBeats() + (Math.max(0, performance.now() - nowMs) * this.bpm) / 60000, bpm: this.bpm, bar: soniBar(),
      mod: (p) => sonifyModValues.get(p)
    })
    if (!out.ev.length && !out.mods.length) return
    this.synthSent = true
    // a grid onset at its audio time (the delay counted from the message's
    // arrival drifted by the few ms the message took; the context's own clock
    // here moves in steps of its device buffer, ~10 ms : its output timestamp,
    // carried to now, plus the latency between the processing and the output)
    const ctx = this.ctx
    if (ctx && out.ev.some((e) => e.at > 0)) {
      const ts = ctx.getOutputTimestamp()
      const audioNow = typeof ts.contextTime === 'number' && typeof ts.performanceTime === 'number' && ts.performanceTime > 0
        ? ts.contextTime + (performance.now() - ts.performanceTime) / 1000 + (ctx.baseLatency || 0) + (ctx.outputLatency || 0)
        : ctx.currentTime
      for (const e of out.ev) if (e.at > 0) e.when = audioNow + e.at
    }
    node.port.postMessage({ t: 'synth', ev: out.ev, mods: out.mods })
  }

  /** Every Synth note off, the things forgotten (the Synth off, Sonify off, or
   *  the things now found on something else). */
  private synthStop(): void {
    if (!this.synthSent && !this.synthPlay.active) return
    this.synthSent = false
    this.synthPlay.reset()
    this.synthKey = ''
    this.node?.port.postMessage({ t: 'synth', off: true })
  }

  /** What the Synth plays now, for the mirror : per thing [x, y, vel, slot,
   *  midi note, playing] (stride 6), and the score playhead (-1 : none). */
  synthView(): { dots: Float32Array; n: number; scoreX: number; stats: { ms: number; blobs: number; tracks: number; playing: number } } {
    const p = this.synthPlay
    return { dots: p.dots, n: this.cfg.synth.on && this.cfg.on ? p.nDots : 0, scoreX: this.cfg.synth.on && this.cfg.on ? p.scoreX : -1, stats: p.stats }
  }

  /** Detect edge / motion peaks on the 96×96 luma grid → discrete note events.
   *  Mode picks the salience field: SPATIAL = a Sobel edge magnitude (strokes /
   *  contours, fires even on a still), MOTION = frame-difference (only what moves),
   *  BLEND = both summed (a MOVING edge is the strongest, so it dominates). One
   *  peak per coarse block spreads the notes; the strongest N (density) fire, pitch
   *  from height (top = high), velocity from salience, pan from x. Onset-dithered. */
  private analyzeEvents(t: number, frameDt: number): void {
    const cur = this.luma[t], prev = this.lumaPrev[t]
    const ev = this.cfg.events
    const sal = this.salience
    const spatial = ev.mode !== 'motion'
    const motion = ev.mode !== 'spatial'
    // Salience per cell. Interior only for the Sobel; borders stay 0.
    sal.fill(0)
    for (let y = 1; y < GRID - 1; y++) {
      const r0 = (y - 1) * GRID, r1 = y * GRID, r2 = (y + 1) * GRID
      for (let x = 1; x < GRID - 1; x++) {
        let s = 0
        if (spatial) {
          const gx =
            cur[r0 + x + 1] + 2 * cur[r1 + x + 1] + cur[r2 + x + 1] -
            (cur[r0 + x - 1] + 2 * cur[r1 + x - 1] + cur[r2 + x - 1])
          const gy =
            cur[r2 + x - 1] + 2 * cur[r2 + x] + cur[r2 + x + 1] -
            (cur[r0 + x - 1] + 2 * cur[r0 + x] + cur[r0 + x + 1])
          s += (Math.abs(gx) + Math.abs(gy)) * 0.25 // 0..~255
        }
        if (motion) s += Math.abs(cur[r1 + x] - prev[r1 + x])
        sal[r1 + x] = s
      }
    }
    // One peak per FLOW_BLOCK cell → spread events across the frame; threshold by
    // sense (high sense = low bar = a busier rain), keep the strongest `density`.
    const thresh = 10 + (1 - ev.sense) * 70
    const maxEv = Math.max(1, Math.round(2 + ev.density * 16))
    type C = { x: number; y: number; mag: number }
    const cands: C[] = []
    for (let by = 0; by < FLOW_BLOCKS; by++) {
      for (let bx = 0; bx < FLOW_BLOCKS; bx++) {
        let best = 0, bxi = 0, byi = 0
        const ox = bx * FLOW_BLOCK, oy = by * FLOW_BLOCK
        for (let y = 0; y < FLOW_BLOCK; y++) {
          const row = (oy + y) * GRID + ox
          for (let x = 0; x < FLOW_BLOCK; x++) {
            const v = sal[row + x]
            if (v > best) { best = v; bxi = ox + x; byi = oy + y }
          }
        }
        if (best > thresh) cands.push({ x: (bxi + 0.5) / GRID, y: (byi + 0.5) / GRID, mag: Math.min(1, best / 200) })
      }
    }
    cands.sort((a, b) => b.mag - a.mag)
    const chosen = cands.slice(0, maxEv)
    const dots = new Float32Array(chosen.length * 3)
    chosen.forEach((c, i) => { dots[i * 3] = c.x; dots[i * 3 + 1] = c.y; dots[i * 3 + 2] = c.mag })
    this.eventDots = dots
    if (!chosen.length || !this.node) return
    // events : [tOffset, freq, amp, pan] — onset dithered across the frame gap
    const out = new Float32Array(chosen.length * 4)
    const lo = ev.loOct, hi = ev.hiOct
    for (let i = 0; i < chosen.length; i++) {
      const c = chosen[i]
      let freq: number
      if (ev.quantize && this.eventFreqs.length) {
        const idx = Math.min(this.eventFreqs.length - 1, Math.floor((1 - c.y) * this.eventFreqs.length))
        freq = this.eventFreqs[idx]
      } else {
        const f0 = noteFreq(12 * (lo + 1) + effRoot(this.cfg)), f1 = noteFreq(12 * (hi + 1) + effRoot(this.cfg))
        freq = f0 * Math.pow(f1 / f0, 1 - c.y)
      }
      out[i * 4] = Math.random() * frameDt
      out[i * 4 + 1] = freq
      out[i * 4 + 2] = 0.3 + c.mag * 0.7
      out[i * 4 + 3] = c.x
    }
    this.node.port.postMessage({ t: 'events', events: out }, [out.buffer])
  }

  /** The read point of a path, the same geometry the worklet's scanXY gives
   *  Spectra and Filter, so a path means the same thing in every voice : `pos`
   *  is the place along the travel (0..1), `pp` the place across it. */
  private signalPoint(path: number, pos: number, pp: number): void {
    const o = this.sigRead
    if (path === 1) { o.x = pp; o.y = pos }
    else if (path === 2) { const a = pos * Math.PI * 2, r = pp * 0.48; o.x = 0.5 + r * Math.cos(a); o.y = 0.5 + r * Math.sin(a) }
    else if (path === 3) { const a = pos * Math.PI * 2 + pp * Math.PI * 5, r = pp * 0.48; o.x = 0.5 + r * Math.cos(a); o.y = 0.5 + r * Math.sin(a) }
    else { o.x = pos; o.y = 1 - pp }
  }

  /** SIGNAL : read heads walk the picture on a clock and every cell they cross
   *  that is bright enough fires one micro-grain. The picture is the pattern,
   *  which is the whole difference from the instrument this voice comes from :
   *  that one had to invent its rhythms (Morse, primes, Rule 30, breakbeats);
   *  here they are whatever the image holds, so a field of machine marks plays
   *  as a stream of data.
   *
   *  Heads share one step clock but not one sweep length : head h's sweep is
   *  `steps` scaled toward 12/16, 10/16 or 7/16 by SPREAD, so they drift out of
   *  phase and back. That is the polymeter, taken from the image instead of
   *  from four separate sequencers. Each head reads its own band across the
   *  bar; the place along the bar is the pitch.
   *
   *  Onsets are timed to the step, not dithered : this voice is a grid, and the
   *  spacing between two marks is the clock's. Every grain plays SIG_AHEAD
   *  after its step. Played one scan window late instead (as it first was), the
   *  latency was the window itself, and the windows follow the picture's frame
   *  times and the readback : every uneven frame moved the grains. */
  private analyzeSignal(t: number, frameDt: number): void {
    const sg = this.cfg.signal
    const lum = this.luma[t]
    // The EFFECTIVE values : a modulator on rate, threshold or density has to
    // reach the scan, and the overlay only ships values to the worklet.
    const mv = sonifyModValues
    const eff = (k: string, base: number): number => {
      const v = mv.get(k) ?? base
      return Number.isFinite(v) ? v : base
    }
    const rate = eff('signalRate', sg.rate)
    const spread = Math.max(0, Math.min(1, eff('signalSpread', sg.spread)))
    const thresh = eff('signalThresh', sg.thresh)
    const density = eff('signalDensity', sg.density)
    const r = sg.sync ? Math.max(0.25, Math.min(16, rate)) : Math.max(0.25, Math.min(64, rate))
    const bps = Math.max(1, this.bpm) / 60
    const sps = sg.sync ? bps * r : r
    const H = Math.max(1, Math.min(4, Math.round(sg.heads)))
    const steps = Math.max(2, Math.min(96, Math.round(sg.steps)))
    // The polymeter set : one sweep at `steps`, the others pulled toward 12, 10
    // and 7 sixteenths of it as SPREAD rises. At spread 0 they read in unison.
    const RATIOS = [1, 0.75, 0.625, 0.4375]
    const lens: number[] = []
    for (let h = 0; h < H; h++) lens.push(Math.max(2, Math.round(steps * (1 + (RATIOS[h] - 1) * spread))))
    const idx = this.sigIdx
    for (let h = 0; h < 4; h++) if (!(idx[h] >= 0)) idx[h] = 0

    const { c0, c1, anchored } = this.signalClock(sg.sync, r, frameDt)
    // switched on, or just synced : the heads on the bar
    if (anchored) for (let h = 0; h < 4; h++) { const L = lens[h] ?? lens[0]; idx[h] = ((Math.floor(c1) % L) + L) % L }

    const reads = Math.max(4, Math.round(24 / H)) // cells sampled along one head's band
    // Each read is the brightest point of its whole cell on the 96 grid, not
    // the cell's center : a mark thinner than the gap between two steps (a bar
    // of a Lowercase barcode) fell between the read points and never fired.
    // The ring paths sweep a longer arc at the rim, so they sample more along.
    const path = sg.path | 0
    const along = Math.max(1, Math.min(12, Math.ceil((GRID * (path >= 2 ? 3 : 1)) / steps)))
    const across = Math.max(1, Math.min(6, Math.ceil(GRID / (reads * H))))
    const perStep = 1 + Math.round(Math.max(0, Math.min(1, density)) * 7)
    const thr = Math.max(1, Math.min(254, thresh * 255))
    const tbl = this.signalFreqs
    // SNAP's two ends span the same notes : the free spread runs from the
    // table's lowest note to its highest, not to the next octave's root.
    const root = effRoot(this.cfg)
    const f0 = tbl.length ? tbl[0] : noteFreq(12 * (sg.loOct + 1) + root)
    const f1 = tbl.length > 1 ? tbl[tbl.length - 1] : noteFreq(12 * (sg.hiOct + 1) + root)
    const snap = Math.max(0, Math.min(1, eff('signalSnap', sg.snap)))

    const onsets: number[] = []
    const dots: number[] = []
    type C = { pp: number; v: number; x: number; y: number }
    const cand: C[] = []
    let stepped = false
    // every step whose boundary falls inside this window (a long stall plays
    // its last steps, never a pile of them at once)
    const kLast = Math.floor(c1)
    for (let k = Math.max(Math.floor(c0) + 1, kLast - 31); k <= kLast; k++) {
      stepped = true
      const tOff = Math.max(0, SIG_AHEAD - (c1 - k) / sps)
      for (let h = 0; h < H; h++) {
        const len = lens[h]
        idx[h] = (idx[h] + 1) % len
        // a head sharing the first one's sweep length falls back in step with
        // it at the top of the sweep (after SPREAD came back to 0, say)
        if (h > 0 && len === lens[0] && idx[0] === 0) idx[h] = 0
        const i0 = idx[h]
        cand.length = 0
        for (let rr = 0; rr < reads; rr++) {
          let best = -1, bx = 0, by = 0
          for (let a = 0; a < along; a++) {
            const pos = (i0 + (a + 0.5) / along) / len
            for (let b = 0; b < across; b++) {
              const pp = (h + (rr + (b + 0.5) / across) / reads) / H
              this.signalPoint(path, pos, pp)
              const gx = Math.min(GRID - 1, Math.max(0, Math.floor(this.sigRead.x * GRID)))
              const gy = Math.min(GRID - 1, Math.max(0, Math.floor(this.sigRead.y * GRID)))
              const v = lum[gy * GRID + gx]
              if (v > best) { best = v; bx = this.sigRead.x; by = this.sigRead.y }
            }
          }
          if (best > thr) cand.push({ pp: (h + (rr + 0.5) / reads) / H, v: best, x: bx, y: by })
        }
        // the brightest marks first, as many as DENSITY allows
        cand.sort((a, b) => b.v - a.v)
        const m = Math.min(perStep, cand.length)
        for (let i = 0; i < m; i++) {
          const c = cand[i]
          const free = f0 * Math.pow(f1 / f0, c.pp)
          const q = tbl.length ? tbl[Math.min(tbl.length - 1, Math.floor(c.pp * tbl.length))] : free
          // SNAP blends the two in log frequency, so its middle is microtonal
          // rather than a crossfade between two notes
          const freq = Math.exp(Math.log(free) * (1 - snap) + Math.log(q) * snap)
          const amp = 0.35 + 0.65 * ((c.v - thr) / Math.max(1, 255 - thr))
          if (!Number.isFinite(freq) || !Number.isFinite(amp)) continue
          onsets.push(tOff, freq, amp, Math.max(0, Math.min(1, c.x)))
          dots.push(c.x, c.y, amp)
        }
      }
    }

    // the read bars where they stand now, for the overlay
    const bars = new Float32Array(H * 4)
    for (let h = 0; h < H; h++) {
      const pos = (Math.min(idx[h], lens[h] - 1) + 0.5) / lens[h]
      this.signalPoint(path, pos, h / H)
      bars[h * 4] = this.sigRead.x; bars[h * 4 + 1] = this.sigRead.y
      this.signalPoint(path, pos, (h + 1) / H)
      bars[h * 4 + 2] = this.sigRead.x; bars[h * 4 + 3] = this.sigRead.y
    }
    this.signalBars = bars
    // The marks HOLD until the next step, like a Lowercase deal : most frames
    // fall between two steps (12 a second against a 60 Hz loop), and clearing
    // them every frame left each square on screen for one frame, unseen. A
    // step that fires nothing still clears them, so a dark frame reads dark.
    if (stepped) this.signalDots = new Float32Array(dots)
    if (!onsets.length || !this.node) return
    const out = new Float32Array(onsets)
    this.node.port.postMessage({ t: 'signal', events: out }, [out.buffer])
  }

  /** Signal's step clock, advanced over this frame : `c0` → `c1` in steps
   *  (`r` steps a second, or a beat when synced). Synced, the clock runs on the
   *  beat clock both Sonify sequencers share, not on this tap's frame times, and
   *  its steps are pulled onto the beat's own grid (step n at beat n / rate) :
   *  four steps a beat are sixteenths in time with the sequencers instead of
   *  drifting against them. The pull is gentle, so a modulated rate bends the
   *  grid rather than jumping it. `anchored` : just switched on or synced, the
   *  clock set on the beat grid and nothing to fire this frame (rather than a
   *  burst of the steps between the old clock and the new one). */
  private signalClock(sync: boolean, r: number, frameDt: number): { c0: number; c1: number; sps: number; anchored: boolean } {
    const bps = Math.max(1, this.bpm) / 60
    const sps = sync ? bps * r : r
    let c0 = Number.isFinite(this.sigClock) ? this.sigClock : 0
    let c1: number
    let anchored = false
    if (sync) {
      const beats = soniBeats()
      if (this.sigBeats < 0) {
        c0 = c1 = beats * r
        anchored = true
      } else {
        c1 = c0 + Math.max(0, Math.min(bps * 0.1, beats - this.sigBeats)) * r
        let e = beats * r - c1
        e -= Math.round(e)
        c1 += e * 0.25
        if (c1 < c0) c1 = c0
      }
      this.sigBeats = beats
    } else {
      this.sigBeats = -1
      c1 = c0 + sps * frameDt
    }
    this.sigClock = c1
    return { c0, c1, sps, anchored }
  }

  /** Signal's PICTURE PLAY : the picture's moving things play Signal's grains
   *  (signalPlay.ts). Its own SynthPlayer finds and tracks them on this tap, as
   *  the Synth's does, and gives each its pitch (where it is, as PMODE reads it,
   *  on the scale; SNAP blends in the free frequency) and its patchbay mods;
   *  every hit then takes the voice's knobs moved by the thing's rows (decay,
   *  tone, fm, wave, pan) and the strike's velocity.
   *  STRIKE : each thing ticks on Signal's clock, from the quarter step it first
   *  played on, every 1, 2, 4, 8 or 16 quarter steps (its rate row : four times
   *  the clock .. a quarter of it), each tick played by its chance row; free, a
   *  thing that appears also strikes at once. TIE : one grain held a thing, struck
   *  again at each new scale note it crosses, let go when it stops; its pitch,
   *  level, pan, tone and fm follow it every frame. */
  private analyzeSignalPicture(t: number, frameDt: number, nowMs: number, fresh: boolean): void {
    const node = this.node
    const sg = this.cfg.signal
    const mv = sonifyModValues
    const eff = (k: string, base: number): number => {
      const v = mv.get(k) ?? base
      return Number.isFinite(v) ? v : base
    }
    const pcfg = signalPlayerCfg({ ...sg, sens: eff('signalSens', sg.sens) })
    const tbl = this.signalFreqs
    const out = this.sigPlay.step({
      cur: this.luma[t], prev: this.lumaPrev[t], rgba: this.rgbaTap[t], fresh,
      dt: frameDt, nowMs, cfg: pcfg, table: tbl,
      aspect: this.frame.aspect, radial: this.radialOf,
      beats: soniBeats(), bpm: this.bpm, bar: soniBar(),
      // (its depths and PICTURE by their own params : the Synth's modulators
      // never reach them)
      mod: (p) => {
        const own = signalModOf(p)
        return own ? mv.get(own) : undefined
      }
    })
    const knobs = { decay: eff('signalDecay', sg.decay), tone: eff('signalTone', sg.tone), fm: eff('signalFm', sg.fm), wave: sg.wave }
    // (a row with a source plays at any depth, 0 the middle : a modulated depth
    // crosses 0 without a jump; no source : the hit sits where the thing is)
    const panRow = pcfg.patch[6].src !== 'none'
    // the pitch : the thing's scale note, SNAP blending in the free frequency
    // at its place (as a read head's mark : the table's lowest .. highest note)
    const root = effRoot(this.cfg)
    const f0 = tbl.length ? tbl[0] : noteFreq(12 * (sg.loOct + 1) + root)
    const f1 = tbl.length > 1 ? tbl[tbl.length - 1] : noteFreq(12 * (sg.hiOct + 1) + root)
    const snap = Math.max(0, Math.min(1, eff('signalSnap', sg.snap)))
    const pitch = (place: number, hz: number): number => {
      const free = f0 * Math.pow(f1 / f0, place)
      const q = hz > 0 ? hz : free
      return Math.exp(Math.log(free) * (1 - snap) + Math.log(q) * snap)
    }
    const things = this.sigPlay.playingThings(pcfg.mode, this.radialOf)
    const byId = new Map(things.map((th) => [th.id, th]))
    const modsOf = new Map(out.mods.map((m) => [m.id, m.m]))
    // the strikes (k 0) of this tick : a new thing, or a new scale note
    const struck = new Map<number, number>()
    for (const e of out.ev) if (e.k === 0) struck.set(e.id, e.vel)
    const gone: number[] = []
    for (const e of out.ev) if (e.k === 1) gone.push(e.id)

    const events: number[] = []
    const dots: number[] = []
    const hit = (id: number, tOff: number, vel: number, hold: boolean): void => {
      const th = byId.get(id)
      if (!th) return
      const h = signalHit(knobs, modsOf.get(id) ?? out.ev.find((e) => e.id === id && e.m)?.m, th, panRow)
      const freq = pitch(th.place, th.hz)
      const amp = Math.max(0, Math.min(1, vel))
      if (!Number.isFinite(freq) || !Number.isFinite(amp)) return
      events.push(tOff, freq, amp, h.pan, h.wave, h.decay, h.tone, h.fm, hold ? id : -1)
      dots.push(th.x, th.y, amp)
    }

    let stepped = false
    const off: number[] = []
    if (sg.tie) {
      // TIE : a strike lets the thing's held grain go and holds a new one
      for (const id of gone) { if (this.sigPpHeld.delete(id)) off.push(id); this.sigPpVel.delete(id) }
      for (const [id, vel] of struck) {
        if (this.sigPpHeld.has(id)) off.push(id)
        this.sigPpVel.set(id, vel)
        this.sigPpHeld.add(id)
        hit(id, 0, vel, true)
      }
      stepped = true
    } else {
      // STRIKE : quarter steps of Signal's clock
      const rate = eff('signalRate', sg.rate)
      const r = sg.sync ? Math.max(0.25, Math.min(16, rate)) : Math.max(0.25, Math.min(64, rate))
      const { c0, c1, sps, anchored } = this.signalClock(sg.sync, r, frameDt)
      const q0 = Math.floor(c0 * 4), q1 = Math.floor(c1 * 4)
      for (const id of gone) { this.sigPpStart.delete(id); this.sigPpVel.delete(id) }
      for (const [id, vel] of struck) {
        this.sigPpVel.set(id, vel)
        if (!this.sigPpStart.has(id)) {
          // a thing that appears : its phase from the next quarter step; free,
          // it also strikes at once (synced, it waits for the grid)
          this.sigPpStart.set(id, q1 + 1)
          if (!sg.sync) hit(id, 0, vel, false)
        }
      }
      if (!anchored) {
        for (let q = Math.max(q0 + 1, q1 - 15); q <= q1; q++) {
          stepped = true
          const tOff = Math.max(0, SIG_AHEAD - (c1 * 4 - q) / (sps * 4))
          for (const th of things) {
            const st = this.sigPpStart.get(th.id)
            if (st === undefined || q < st) continue
            const h = signalHit(knobs, modsOf.get(th.id), th, panRow)
            // the rate row : 4x .. 1/4x the clock, a power of two (on the grid)
            const per = Math.max(1, Math.round(4 / h.rate))
            if ((q - st) % per !== 0) continue
            if (h.chance < 1 && Math.random() >= h.chance) continue
            const vel = (this.sigPpVel.get(th.id) ?? 0.7) * h.level
            hit(th.id, tOff, vel, false)
          }
        }
      }
    }

    // TIE : every held grain follows its thing (pitch, level, pan, tone, fm)
    const set: number[] = []
    if (sg.tie) {
      for (const id of this.sigPpHeld) {
        const th = byId.get(id)
        if (!th) continue
        const h = signalHit(knobs, modsOf.get(id), th, panRow)
        set.push(id, pitch(th.place, th.hz), Math.max(0, Math.min(1, (this.sigPpVel.get(id) ?? 0.7) * h.level)), h.pan, h.tone, h.fm)
        dots.push(th.x, th.y, Math.max(0, Math.min(1, this.sigPpVel.get(id) ?? 0.7)))
      }
    }
    this.signalBars = new Float32Array(0)
    if (stepped || dots.length) this.signalDots = new Float32Array(dots)
    if (!node || (!events.length && !off.length && !set.length)) return
    this.sigPpSent = true
    node.port.postMessage({
      t: 'sigpp',
      events: events.length ? new Float32Array(events) : undefined,
      off: off.length ? off : undefined,
      set: set.length ? new Float32Array(set) : undefined
    })
  }

  /** Picture Play's things forgotten (a fresh engine : no holds left there). */
  private sigPpForget(): void {
    this.sigPlay.reset()
    this.sigPpKey = ''
    this.sigPpSent = false
    this.sigPpStart.clear()
    this.sigPpVel.clear()
    this.sigPpHeld.clear()
  }

  /** Every Picture Play hold let go, the things forgotten (Signal off, back to
   *  the read heads, Sonify off, or the things now found on something else). */
  private sigPpStop(): void {
    if (!this.sigPpSent && !this.sigPlay.active && !this.sigPpHeld.size) return
    const had = this.sigPpSent || this.sigPpHeld.size > 0
    this.sigPpForget()
    if (had) this.node?.port.postMessage({ t: 'sigpp', all: true })
  }

  /** Block-matching motion field on the 96×96 luma grids → grain events. */
  private analyzeFlow(t: number, frameDt: number): void {
    const cur = this.luma[t], prev = this.lumaPrev[t]
    const fl = this.cfg.flow
    const thresh = 6 + (1 - fl.sense) * 30 // mean |diff| per block, 0..255
    const maxEv = Math.max(2, Math.round(4 + fl.density * 20))
    type V = { x: number; y: number; mag: number; bx: number; by: number }
    const vecs: V[] = []
    for (let by = 0; by < FLOW_BLOCKS; by++) {
      for (let bx = 0; bx < FLOW_BLOCKS; bx++) {
        let diff = 0
        const ox = bx * FLOW_BLOCK, oy = by * FLOW_BLOCK
        for (let y = 0; y < FLOW_BLOCK; y += 2) {
          const row = (oy + y) * GRID + ox
          for (let x = 0; x < FLOW_BLOCK; x += 2) {
            diff += Math.abs(cur[row + x] - prev[row + x])
          }
        }
        diff /= (FLOW_BLOCK * FLOW_BLOCK) / 4
        if (diff > thresh) {
          vecs.push({ x: (bx + 0.5) / FLOW_BLOCKS, y: (by + 0.5) / FLOW_BLOCKS, mag: Math.min(1, diff / 80), bx, by })
        }
      }
    }
    // keep the strongest N (outlier discipline : a global cut, not per-vector
    // neighborhood — enough at this resolution)
    vecs.sort((a, b) => b.mag - a.mag)
    const chosen = vecs.slice(0, maxEv)
    // overlay dots for the UI
    const dots = new Float32Array(chosen.length * 3)
    chosen.forEach((v, i) => { dots[i * 3] = v.x; dots[i * 3 + 1] = v.y; dots[i * 3 + 2] = v.mag })
    this.flowDots = dots
    if (!chosen.length || !this.node) return
    // events : [tOffset, freq, amp, pan, bright, warm] — onset dithered across
    // the frame gap. bright/warm come from the block's average COLOUR (see below).
    const ev = new Float32Array(chosen.length * 6)
    const lo = fl.loOct, hi = fl.hiOct
    for (let i = 0; i < chosen.length; i++) {
      const v = chosen[i]
      let freq: number
      if (fl.quantize && this.grainFreqs.length) {
        const idx = Math.min(this.grainFreqs.length - 1, Math.floor((1 - v.y) * this.grainFreqs.length))
        freq = this.grainFreqs[idx]
      } else {
        const f0 = noteFreq(12 * (lo + 1) + effRoot(this.cfg)), f1 = noteFreq(12 * (hi + 1) + effRoot(this.cfg))
        freq = f0 * Math.pow(f1 / f0, 1 - v.y)
      }
      const col = this.blockColour(v.bx, v.by) // { bright, warm } from avg RGB
      ev[i * 6] = Math.random() * frameDt // Pelletier's onset dither
      ev[i * 6 + 1] = freq
      ev[i * 6 + 2] = 0.25 + v.mag * 0.75
      ev[i * 6 + 3] = v.x // 0 = left … 1 = right
      ev[i * 6 + 4] = col.bright
      ev[i * 6 + 5] = col.warm
    }
    this.node.port.postMessage({ t: 'flow', events: ev }, [ev.buffer])
  }

  /** Average colour of one flow block (from the raw RGBA readback, y-flipped to
   *  match the luma grid) → grain timbre : `bright` (saturation × value, brightens
   *  the grain) and `warm` (−1 cool … +1 warm, from hue, scaled by saturation). */
  private blockColour(bx: number, by: number): { bright: number; warm: number } {
    const ox = bx * FLOW_BLOCK, oy = by * FLOW_BLOCK
    let R = 0, G = 0, B = 0, cnt = 0
    for (let yy = 0; yy < FLOW_BLOCK; yy += 2) {
      const ry = GRID - 1 - (oy + yy) // rgba is bottom-up; luma row 0 = top
      const base = ry * GRID * 4
      for (let xx = 0; xx < FLOW_BLOCK; xx += 2) {
        const i = base + (ox + xx) * 4
        R += this.rgba[i]; G += this.rgba[i + 1]; B += this.rgba[i + 2]; cnt++
      }
    }
    if (cnt === 0) return { bright: 0, warm: 0 }
    R /= cnt; G /= cnt; B /= cnt
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn
    const sat = mx <= 0 ? 0 : d / mx
    const val = mx / 255
    let hue = 0
    if (d > 0) {
      if (mx === R) hue = ((G - B) / d) % 6
      else if (mx === G) hue = (B - R) / d + 2
      else hue = (R - G) / d + 4
      hue /= 6
      if (hue < 0) hue += 1
    }
    return { bright: sat * (0.4 + 0.6 * val), warm: Math.cos(hue * 6.283185307179586) * sat }
  }
}

export const sonifyEngine = new SonifyEngine()

// Dev only (`npm run dev`) : a hot update re-runs this module and makes a new
// engine, while the previous one, its audio context kept open (keepWarm), played
// on with nothing left to turn it off : Sonify off, the sound still going. The
// new engine shuts the old one down. Compiled out of a real build.
if (import.meta.hot) {
  const g = globalThis as { __opsiaSonify?: SonifyEngine }
  g.__opsiaSonify?.shutdown()
  g.__opsiaSonify = sonifyEngine
}
