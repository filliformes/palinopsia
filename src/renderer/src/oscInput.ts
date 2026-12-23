// Inbound OSC → store. This is how Pandore (or any OSC source) PLAYS the
// instrument. Mirrors the MIDI-CC pattern in midi.ts: a message arrives, we
// parse its `/opsia/...` address and drive the matching store action.
//
// Value convention (uniform, controller-friendly): every continuous control
// takes a NORMALIZED 0..1 float, scaled to the target's declared range. Enums
// (blend) take an int index or a 0..1 float mapped across the modes. Bools
// (mute/solo/feedback) are true at >= 0.5. Triggers (scene/randomize) fire on
// the rising edge. BPM is the one raw value. Addresses are 1-based (L1, Knob 1,
// Scene 1) to match the UI and the number-key scene shortcuts.
//
// Address map:
//   /opsia/layer{1..4}/opacity|speed|mix|trail        f 0..1
//   /opsia/layer{n}/harmony                           f 0..1 (0 B matched to A's hue · 0.5 untouched · 1 B on A's complement)
//   /opsia/layer{n}/blend|sourceblend                 i index | f 0..1
//   /opsia/layer{n}/mute|solo|feedback                >= 0.5
//   /opsia/layer{n}/vary                               trigger (that layer's Vary, at its own amount)
//   /opsia/layer{n}/randomblend                        trigger (that layer's blend dice)
//   /opsia/layer{n}/source/{A|B}                       s shaderId | name | "none"
//   /opsia/layer{n}/source/{A|B}/{input}              f 0..1 → range
//   /opsia/layer{n}/source/{A|B}/fx/{i}/{input}       f 0..1 → range
//   /opsia/layer{n}/source/{A|B}/preset               i n (1-based) | s name : recall one of the source's presets
//   /opsia/layer{n}/source/{A|B}/drop                  f x f y [f size] : Marbling, a drop at (x, y) (0..1, y up; size × the drop size, default 1)
//   /opsia/layer{n}/source/{A|B}/stamp                 f x f y [f size] [f hue] : Stamp, a copy at (x, y); /note f pitch [f velocity] : a note
//   /opsia/layer{n}/fx/{i}/{input}                    f 0..1 → range
//   …/fx/{i}/unit/{mix|blend|area|layer|x|y|radius|angle|position|from|to|softness|invert}
//                                                     any rack (source, layer, loop, master, bg, and
//                                                     /opsia/master/{vibe|context|finalizer}/unit/…) :
//                                                     the unit's dry/wet, blend and area (unitOsc)
//   /opsia/layer{n}/video[/{A|B}]/play|loop|grain     >= 0.5 (slotless form: first video slot)
//   /opsia/layer{n}/video[/{A|B}]/direction            i index | f 0..1 | s forward|reverse|pendulum
//   /opsia/layer{n}/video[/{A|B}]/speed                f 0..1 (log across 1/64x..128x)
//   /opsia/layer{n}/video[/{A|B}]/position             f 0..1 (one-shot seek within trim)
//   /opsia/layer{n}/video[/{A|B}]/in|out               f 0..1 (trim points)
//   /opsia/layer{n}/video[/{A|B}]/grainsize|grainspray|grainrev|grainjit  f 0..1
//   /opsia/layer{n}/video[/{A|B}]/grainsync            i index | f 0..1 | s free|1/16|1/8|1/4|1/2
//   /opsia/layer{n}/assemble[/{A|B}]/new|vary|reroll|next  trigger (bare, or >= 0.5) : a new edit / a sibling / the unlocked cuts again / cut now
//   /opsia/layer{n}/assemble[/{A|B}]/trigger           >= 0.5 : cut on triggers only;  …/beats f 0 (seconds) | 0.25..16 beats a cut
//   /opsia/layer{n}/assemble[/{A|B}]/pad x y           f f 0..1 : the map cursor (live, follow pad);  …/follow i | s output|layer|sound|pad;  …/followlayer i 1..
//   /opsia/layer{n}/assemble[/{A|B}]/mode              i index | f 0..1 | s walk|trajectory|live
//   /opsia/layer{n}/assemble[/{A|B}]/contrast|variety|cut  f 0..1 : the slot's own recipe
//   /opsia/layer{n}/assemble[/{A|B}]/play|loop         >= 0.5;  …/speed f 0..1 (log 1/16x..16x)
//   /opsia/layer{n}/coupling/mode                     i index | f 0..1 | s name
//   /opsia/layer{n}/coupling/amount|tightness         f 0..1
//   /opsia/layer{n}/coupling/feature                  i index | s name (level flux transient centroid band pitch noisiness) | f 0..1 (over the first six)
//   /opsia/layer{n}/coupling/band                     i 0..5 | f 0..1 (the band feature's band, 0 = the lowest)
//   /opsia/layer{n}/coupling/auto                     >= 0.5 (level-matching on; below : the raw feature)
//   /opsia/coupling                                    >= 0.5 (the master switch : every layer's coupling)
//   /opsia/master/fx/{i}/{input}                       f 0..1 → range
//   /opsia/master/vibe|context|finalizer/{input}       f 0..1 → range (color/point2D: N args)
//   /opsia/bg/opacity|depth (= shadow)                 f 0..1
//   /opsia/bg/speed                                     f 0..1 → 0..4× (0.0625 = the default 0.25×)
//   /opsia/bg/blend                                     0=blend · 1=group (>= 0.5)
//   /opsia/bg/randomize                                 trigger (the Background's own dice)
//   /opsia/bg/source                                    s shaderId | name | "none"
//   /opsia/bg/source/{input}                           f 0..1 → range (color/point2D: N args)
//   /opsia/bg/source/preset                            i n (1-based) | s name : recall one of its presets
//   /opsia/bg/source/drop                              f x f y [f size] : Marbling on the Background, a drop at (x, y)
//   /opsia/bg/source/stamp · note                     Stamp on the Background (as the layer one)
//   /opsia/bg/fx/{i}/{input}                           f 0..1 → range
//   /opsia/density|proximity                            f 0..1 (field macros)
//   /opsia/gesture                                      f 0..1 (Gesture ⇄ Texture)
//   /opsia/coalesce                                     f 0..1 (Dispersal ⇄ Coalescence)
//   /opsia/tonicity|shutter|drift|superflicker          f 0..1 (temperament, 0 = off)
//   (outbound only) /opsia/av/mark-signal f×32 · mark-level|centroid|flux f  : the
//   animated-sound loop: a scanline of the output sent to Pandore (§4.4).
//   /opsia/world                                        s id | name | i (1-based index)
//   /opsia/seq/run                                      >= 0.5 toggles the sequencer
//   /opsia/seq/skip                                     trigger (advance to next scene)
//   /opsia/seq/play                                     >= 0.5 the Seq transport plays its lanes, < 0.5 stops them all
//   /opsia/seq/rules                                    >= 0.5 runs the Body rule timeline, < 0.5 stops it
//   /opsia/sonify/on|master                             >= 0.5 | f 0..1
//   /opsia/sonify/root|scale                            i index | s name
//   /opsia/sonify/keyseq/on|next                        >= 0.5 (run · a key change now)
//   /opsia/sonify/keyseq/mode                           s name | i index (list circle affinity pivot picture)
//   /opsia/sonify/keyseq/glide|chance                   f 0..1 (glide over 0..4 s)
//   /opsia/sonify/keyseq/range · hold                   f 0..1 · f seconds (Picture : how far its colors reach, the shortest a key stays)
//   /opsia/sonify/keyseq/every · vary                   f seconds (0.25..300, free time) · f 0..1 (each wait drawn around Every)
//   /opsia/sonify/keyseq/keys                           s pool|list | i 0..1 (Picture : the pool, or its own written keys)
//   /opsia/sonify/{voice}/on|gain|pan + voice params    f 0..1 (see case below)
//   /opsia/sonify/glue/on|amount                        >= 0.5 | f 0..1 (the output glue, after the EQ)
//   /opsia/sonify/glue/voice                            s name | i index (clean warm punch bite slow)
//   /opsia/sonify/eq/preset                             s name | i n (a saved output EQ, 1-based; 0 / flat)
//   /opsia/macro/{1..16}                               f 0..1 (drives the Macro knob; the old /opsia/meta/{n} still works)
//   /opsia/macro/{1..16}/min|max                       f 0..1 (the knob's range : where a full turn lands)
//   /opsia/bpm                                          f 20..800 (raw)
//   /opsia/scene/{n}                                    trigger
//   /opsia/randomize[/{scope}]                          trigger (at the Transport's intensity)
//   /opsia/randomize/masterparams|macro|inspector|sonify|resolume|background  trigger (MIDI Learn's own; meta = macro)
//   /opsia/output/x|y|scale|rotate|spin|feather         f 0..1 (the output transform; 0.5 = none for x y scale rotate spin)
//   /opsia/output/slide|glide                           f 0..1 (slide : moves take 0..10 s to arrive; glide : land softly .. spring past and back)
//   /opsia/output/flipx|flipy                           >= 0.5
//   /opsia/output/edge                                  i index | f 0..1 | s black|repeat|mirror
//   /opsia/output/reset                                 trigger (back to the frame as it is)
//   /opsia/space/mode                                   i index | f 0..1 | s stereo|speakers|objects
//   /opsia/space/turn|glide                             f 0..1 (turn : -180..180, 0.5 = none; glide 0..2 s)
//   /opsia/space/mirror|headphones                      >= 0.5
//   /opsia/space/pieces                                 i count | f 0..1 (of 30) : Collage pieces as sources
//   /opsia/space/{voice}/az|el|width|span|spin|dist     f 0..1 over the field's range (az 0.5 = 0; dist 0..4, 0.25 = the speakers)
//   /opsia/space/{voice}/follow                         >= 0.5 (follow the picture, else fixed)
//   /opsia/space/{voice}/path                           i index | f 0..1 | s off|circle|ellipse|spiral-in|spiral-out|square|triangle|drawn
//   /opsia/space/{voice}/path/run                       trigger (its trajectory from the beginning)
//   /opsia/space/{voice}/path/ccw|beats|back            >= 0.5
//   /opsia/space/{voice}/path/height                    i index | f 0..1 | s none|up-down|down-up
//   /opsia/space/{voice}/path/time                      f 0..1 over 1..120 (seconds, or beats)
//   /opsia/panic                                        trigger (flush self-feeding buffers)
//   /opsia/mod/<n>/in · take f   (+ /note f)            a modulator slot's controller input / takeover, 0..1 (a note : velocity, 0 = off)
//   /opsia/transition                                   s name | i index | f 0..1 : the scene transition's kind (dissolve wipe iris slide zoom turn crumble scan pattern)
//   /opsia/transition/angle|soft|rough                  f 0..1 (angle -180..180°, 0.5 = 0)
//   /opsia/transition/inward                            >= 0.5
//   /opsia/transition/pattern                           s name | i index | f 0..1 (grain dots cells blinds)
//   /opsia/transition/preset                            s name | i n (a ready-made one, 1-based)
//   /opsia/black                                        >= 0.5 fades the whole show to black over the Morph time, < 0.5 back (no value : over)
//   /opsia/cue/mix f                                    0..1 : the cue fader (taken at the cue's end)
//   /opsia/cue/scene i                                  put scene i (1-based) on the cue (0 : nothing)
//   /opsia/cue/take · /next · /prev                     triggers : TAKE on the next bar, the scene after / before on the cue
//   /opsia/launch/quantize                              i index | f 0..1 | s off|beat|bar|bar2 : Launch on the beat
//   /opsia/pin/<what> [f]                               Persistent : >= 0.5 pins what the path names (its address after /opsia/), < 0.5 lets it go, no value turns it over
//   /opsia/pin/key s [f] · /opsia/pin/clear             any pin by its key · let every pin go (trigger)
//   /opsia/vary                                         trigger (the Transport's Vary, at its spread)
//   /opsia/touch x y [s]                                a tap on every Touch and Ripple (0..1, y up; s strength, default 1)
//   /opsia/touch/hold x y · /opsia/touch/up             a finger held there (drags as it moves) · let it go
//   /opsia/surface x y                                  two 0..1 floats : the Metasurface cursor
//   /opsia/surface/active {0|1}                         bool : enable the Metasurface
//   /opsia/surface/play {0|1}                           bool : auto-trace the drawn path
//   /opsia/surface/time {s}                             float : draw-path loop time (s, or ms if > 120)
//   /opsia/surface/jump {0..1}                          float : draw-path jump jitter (→ 0..100 %)
//   /opsia/surface/way {0|1|2}                          fwd · back · ping-pong
//   /opsia/surface/wiggle {0..1}                         float : smooth wobble (→ 0..100 %)
//   /opsia/surface/loop {0|1}                            bool : close the path into a loop

import { LIGHT_SHOWS } from './lights/lightShows'
import { CX_MOD_RANGE, type CxModField } from '@shared/complexOut'
import { resolumeLearn } from './resolume'
import { controlBus } from './engine/controlBus'
import { oscLearn } from './oscLearn'
import type { BlendMode, CouplingMode, AudioFeature, FxScope, OscInEvent, OscQueryLeaf } from '@shared/types'
import { LOOP_SYNCS, LOOP_SYNC_NAMES } from '@shared/types'
import { LOOP_DELAY_MAX_MS } from './engine/loopDelay'
import { BLEND_MODES, LOOP_BLENDS, BODY_FEATURES, BG_DEFAULT_SPEED, BG_SPEED_MAX } from '@shared/types'
import { BG_SOURCES } from './bgPresets'
import { bodyBus } from './engine/bodyIn'
import { videoKey, videoSeekRequests } from './engine/videoState'
import { AUDIO_LAYER } from './audio/audioLayer'
import { SONI_SCALES, scaleFromName, withSonifyParam, type SoniConfig } from './audio/sonify'
import { SYNTH_DESTS, SYNTH_ENGINES, SYNTH_FILTERS, SYNTH_GRIDS, SYNTH_MODES, SYNTH_SRCS, normalizeSynth, synthFromPatch, type SynthCfg, type SynthSrc } from './audio/synthPlay'
import { SIGNAL_DESTS, normalizeSignalPatch } from './audio/signalPlay'
import { SYNTH_PATCHES } from './audio/synthPatches'
import { KEY_MODES } from './audio/soniKeyModel'
import { GLUE_VOICES, defaultEq, normalizeEq, type SoniGlue } from './audio/eqMath'
import { eqPresets, type EqPreset } from './audio/eqPresets'
import { keySeqNext } from './audio/soniKeySeq'
import { spaceEngine } from './audio/space'
import { SONIFY_MOD_DESCS } from './engine/modulation'
import { colorOf, hsvaOf, PART_INDEX, PART_OF_WORD, PART_WORD, withPart } from './engine/colorParts'
import type { ColorChannel } from '@shared/types'
import { modTargetKey, useStore } from './store'
import { cutForSlot, rerollSlot } from './assemble/place'
import { requestCut } from './assemble/liveMatch'
import { CUT_BEATS, FOLLOW_KINDS } from '@shared/assemble'
import { cutFromT, tFromCut } from './assemble/match'
import { sendOsc, sendOscBatch, type OscArg } from './oscMonitor'
import { PRESETS_BY_ID, type ShaderPreset } from './shaders/isf/presets'
import { destsFor } from './oscDests'
import { aliasesFor, aliasValue } from './oscAliases'
import type { RandomizeScope } from './randomize'
import { setKnobTarget, commitKnob } from './metaSmooth'
import { fireLayerVary, firePanic, fireRandomizeScope, fireVariation } from './commands'
import { fireTrigger, randIntensity } from './midi'
import { OUT_EDGES, OUTX_MOD_RANGE, type OutXformField } from '@shared/outXform'
import { TRANSITION_KINDS, TRANSITION_PATTERNS, TRANSITION_PRESETS } from '@shared/transition'
import { GENERATORS, SHADER_BY_ID } from './shaders/isf'
import { inputsForShader } from './shaders/isf/inputs'
import { SPACE_FIELDS, SPACE_FIELD_RANGE, SPACE_PIECES, SPACE_VOICES, TRAJ_ELS, TRAJ_SHAPES, defaultTrajectory, placeField, placePatch, type SpaceField, type SpaceMode, type SpaceVoice } from '@shared/spatial'
import { audioBus, type AudioFeatureName } from './engine/audioIn'
import { visionBus, VISION_FEATURES } from './engine/visionIn'
import { sequencerSkip } from './engine/sequencer'
import { seqTransportPlay, seqTransportPlaying, seqTransportStop } from './engine/ruleSeq'
import { sourceEvent } from './pointerInput'
import { touchBus } from './engine/touchInput'
import { layerRackOf } from './layerRack'
import { stepCue } from './cue'
import { LAUNCH_QS } from './launch'
import { pinKeyFromPath, setPinned } from './pinAddress'
import { FX_UNIT_OSC, fxAreaFrom, fxBlendFrom, fxUnitDesc, fxUnitName } from './fxUnit'

type Args = OscInEvent['args']
// Sonify : the voices that read the picture (they have a tap), each voice's
// octave span [lo min, lo max, hi min, hi max], and the Orbit shapes in UI order.
const SONI_TAP_VOICES = { spectra: 1, orbit: 1, flow: 1, events: 1, raster: 1, sstv: 1, filter: 1, chord: 1, signal: 1, synth: 1 } as const
const SONI_OCT_SPAN: Record<string, [number, number, number, number] | undefined> = {
  spectra: [0, 4, 4, 8], flow: [1, 4, 4, 7], events: [1, 4, 4, 7], chord: [0, 4, 3, 8], collage: [0, 4, 3, 9], assemblage: [0, 4, 3, 9], filter: [0, 4, 4, 8],
  signal: [1, 6, 4, 9], synth: [0, 7, 1, 8]
}
const SYNTH_VOICE_MODES = ['poly', 'unison', 'mono'] as const
const ORBIT_RATIOS = [1, 2, 1.5, 1.3333333, 3]
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

/** Every argument as a number (non-numbers : NaN, which the engine ignores). */
function oscNums(args: Args): number[] {
  return args.map((a) => (typeof a.value === 'number' ? a.value : Number(a.value)))
}

function firstNum(args: Args): number {
  const a = args[0]
  if (!a) return 0
  // a NaN / Inf float is 0 : passed through, it latched Sonify voices to silence
  if (typeof a.value === 'number') return Number.isFinite(a.value) ? a.value : 0
  if (a.value === true || a.value === 'true') return 1
  if (a.value === false || a.value === 'false') return 0
  const n = Number(a.value)
  return Number.isFinite(n) ? n : 0
}
function firstStr(args: Args): string | null {
  const a = args[0]
  return a && typeof a.value === 'string' ? a.value : null
}

/** Resolve OSC args onto a shader input's declared range/type. float/long/bool
 *  take a single normalized 0..1 value; color takes 3–4 raw 0..1 args (or one =
 *  grayscale); point2D takes 2 normalized args scaled to each axis. null = skip. */
function resolveInputValue(shaderId: string, name: string, args: Args): number | number[] | null {
  const d = inputsForShader(shaderId).find((x) => x.name === name)
  if (!d) return null
  const norm = firstNum(args)
  if (d.type === 'float') {
    const min = typeof d.min === 'number' ? d.min : 0
    const max = typeof d.max === 'number' ? d.max : 1
    return min + clamp01(norm) * (max - min)
  }
  if (d.type === 'long') {
    const vals = d.values ?? []
    if (!vals.length) return null
    const i = Math.round(clamp01(norm) * (vals.length - 1))
    return vals[Math.max(0, Math.min(vals.length - 1, i))]
  }
  if (d.type === 'bool' || d.type === 'event') return norm >= 0.5 ? 1 : 0
  if (d.type === 'color') {
    const nums = args.map((a) => Number(a.value)).filter((x) => Number.isFinite(x))
    if (nums.length >= 3) return [nums[0], nums[1], nums[2], nums[3] ?? 1]
    return [norm, norm, norm, 1] // single value → grayscale
  }
  if (d.type === 'point2D') {
    const min = Array.isArray(d.min) ? d.min : [0, 0]
    const max = Array.isArray(d.max) ? d.max : [1, 1]
    const a0 = clamp01(Number(args[0]?.value) || 0)
    const a1 = clamp01(Number(args[1]?.value) || 0)
    return [min[0] + a0 * (max[0] - min[0]), min[1] + a1 * (max[1] - min[1])]
  }
  return null
}

/** A shader input's value from OSC, or one of a color's parts by name
 *  (/…/tint/hue 0.3) : one normalized number sets that part in the picker's own
 *  space (hue, saturation, brightness, alpha), the rest of the stored color held.
 *  Anything else after the input is ignored, as it always was. */
function resolveOrPart(shaderId: string, name: string, part: string | undefined, stored: unknown, args: Args): number | number[] | null {
  const ch = part ? PART_OF_WORD[part.toLowerCase()] : undefined
  const d = ch ? inputsForShader(shaderId).find((x) => x.name === name) : undefined
  if (!ch || d?.type !== 'color') return resolveInputValue(shaderId, name, args)
  return withPart(colorOf(stored, d.def), ch, clamp01(firstNum(args)))
}

/** A layer slot's stored inputs. */
function sourceInputs(li: number, slot: 'A' | 'B'): Record<string, number | number[]> | undefined {
  const l = useStore.getState().composition.layers[li]
  return (slot === 'A' ? l?.sourceA : l?.sourceB)?.inputs
}

/** One of a source's presets : by its 1-based number (rounded, so a scaled value
 *  lands on one) or by its name. */
function presetOf(shaderId: string, args: OscArg[]): ShaderPreset | null {
  const list = PRESETS_BY_ID[shaderId]
  if (!list?.length) return null
  const a0 = args[0]
  if (typeof a0?.value === 'string') {
    const n = String(a0.value).trim().toLowerCase()
    return list.find((p) => p.name.toLowerCase() === n) ?? null
  }
  const v = typeof a0?.value === 'number' ? a0.value : NaN
  if (!Number.isFinite(v)) return null
  return list[Math.max(1, Math.min(list.length, Math.round(v))) - 1]
}
/** True when every value of the preset is already what the slot holds : a controller
 *  repeating its switch state does not re-apply it, but the same preset sent after a
 *  hand edit, a shader swap or a session load does. */
function presetAlreadyOn(values: Record<string, unknown>, inputs: Record<string, unknown> | undefined): boolean {
  if (!inputs) return false
  for (const [k, v] of Object.entries(values)) {
    const cur = inputs[k]
    if (cur === v) continue
    if (typeof v === 'object' && v !== null && JSON.stringify(cur) === JSON.stringify(v)) continue
    return false
  }
  return true
}

function sourceShaderId(li: number, slot: 'A' | 'B'): string | null {
  const l = useStore.getState().composition.layers[li]
  if (!l) return null
  const s = slot === 'A' ? l.sourceA : l.sourceB
  return s?.shaderId ?? null
}

/** An effect unit's own controls : /…/fx/{i}/unit/<word>. mix (its dry/wet,
 *  0..1), blend and area (a name, an integer index, or 0..1 over the menu),
 *  layer (1..4 as an integer, or 0..1), x · y · radius · angle · position · from ·
 *  to · softness (0..1 over their ranges), invert (>= 0.5). fxUnit.ts. */
function unitOsc(scope: FxScope, instId: string, word: string | undefined, args: Args): void {
  if (!word) return
  const st = useStore.getState()
  const w = word.toLowerCase()
  if (w === 'mix' || w === 'opacity') { st.setFxOpacity(scope, instId, clamp01(firstNum(args))); return }
  const key = FX_UNIT_OSC[w]
  if (!key) return
  const name = fxUnitName(key)
  const d = fxUnitDesc(name)
  if (!d) return
  const str = firstStr(args)
  let v: number | null = null
  if (str !== null) v = key === 'blend' ? fxBlendFrom(str) : key === 'area' ? fxAreaFrom(str) : null
  else if (d.type === 'float') v = d.min + clamp01(firstNum(args)) * (d.max - d.min)
  else if (d.type === 'bool') v = firstNum(args) >= 0.5 ? 1 : 0
  else {
    const vals = d.values ?? []
    const a = args[0]
    const n = Number(a?.value)
    if (!vals.length || !Number.isFinite(n)) return
    // an integer : its place in the menu (layer : 1..4); a float : 0..1 over it
    const idx = a?.type === 'i' ? (key === 'layer' ? Math.round(n) - 1 : Math.round(n)) : Math.round(clamp01(n) * (vals.length - 1))
    v = vals[Math.max(0, Math.min(vals.length - 1, idx))]
  }
  if (v !== null) st.setFxInput(scope, instId, name, v)
}

/** The FX unit at `i` (0-based) in a scope's rack : master excludes the locked
 *  finalizers (address those via /master/vibe · /master/context). */
function fxAt(scope: FxScope, i: number): { id: string; shaderId: string; inputs: Record<string, number | number[]> } | null {
  const c = useStore.getState().composition
  let arr
  if (scope.kind === 'master') arr = c.master.filter((f) => !f.locked)
  else if (scope.kind === 'background') arr = c.background?.fx ?? []
  else {
    const l = c.layers[scope.layer]
    if (!l) return null
    arr = layerRackOf(l, scope.kind)
  }
  const u = arr[i]
  return u && u.shaderId ? { id: u.id, shaderId: u.shaderId, inputs: u.inputs } : null
}

function resolveGenerator(str: string): string | null {
  const lc = str.trim().toLowerCase()
  if (lc === 'none' || lc === 'off' || lc === '') return null
  if (SHADER_BY_ID[str]) return str
  const g = GENERATORS.find((x) => x.id === str || x.name.toLowerCase() === lc)
  return g?.id ?? null
}

function blendFrom(args: Args): BlendMode | null {
  const a = args[0]
  if (!a) return null
  if (typeof a.value === 'string') {
    return (BLEND_MODES as readonly string[]).includes(a.value) ? (a.value as BlendMode) : null
  }
  const v = Number(a.value)
  const idx = a.type === 'i' ? Math.round(v) : Math.round(clamp01(v) * (BLEND_MODES.length - 1))
  return BLEND_MODES[Math.max(0, Math.min(BLEND_MODES.length - 1, idx))] ?? null
}

const COUPLING_MODES: readonly CouplingMode[] = ['off', 'lean', 'hocket', 'cut', 'gate', 'drift']
// noisiness last : the indices before it keep their meaning
const COUPLING_FEATURES: readonly AudioFeature[] = ['level', 'flux', 'transient', 'centroid', 'band', 'pitch', 'noisiness']
// what a 0..1 float spreads over : the six before noisiness, as it always did
const COUPLING_FLOAT_FEATURES = COUPLING_FEATURES.slice(0, 6)
// The audio features Pandore pushes as /opsia/audio/<name> (the bands apart),
// noisiness included : documented, it used to be dropped on arrival.
const OSC_AUDIO_FEATURES = ['level', 'flux', 'transient', 'centroid', 'pitch', 'noisiness'] as const

// Video transport enums + the transport's log speed range (mirrors the UI
// slider in VideoTransport.tsx : 1/64× .. 128×; it was left at 1/28 when the
// slider widened, so a controller's 0..1 and the slider disagreed).
const VIDEO_DIRECTIONS = ['forward', 'reverse', 'pendulum'] as const
const VSMIN = 1 / 64
// an Assemblage's speed : the Inspector's range
const ASM_SMIN = 1 / 16
const ASM_SMAX = 16
const ASM_MODES = ['walk', 'trajectory', 'live'] as const
const VSMAX = 128
const GRAIN_SYNCS = ['free', '1/16', '1/8', '1/4', '1/2'] as const
const GRAIN_SYNC_VALUES = [0, 0.25, 0.5, 1, 2] as const

/** Resolve an enum arg: a string name, an int index, or a 0..1 float mapped
 *  across the members. Returns null if nothing valid is present. */
function enumFrom<T extends string>(args: Args, members: readonly T[]): T | null {
  const a = args[0]
  if (!a) return null
  if (typeof a.value === 'string') {
    const lc = a.value.trim().toLowerCase()
    return (members as readonly string[]).includes(lc) ? (lc as T) : null
  }
  const v = Number(a.value)
  if (!Number.isFinite(v)) return null
  const idx = a.type === 'i' ? Math.round(v) : Math.round(clamp01(v) * (members.length - 1))
  return members[Math.max(0, Math.min(members.length - 1, idx))] ?? null
}

// Rising-edge tracking for trigger addresses (scene / randomize).
const edge = new Map<string, boolean>()
function rising(address: string, v: number): boolean {
  const now = v >= 0.5
  const was = edge.get(address) ?? false
  edge.set(address, now)
  return now && !was
}

/** Forget a trigger's last state : a press sent from elsewhere (the agent) must
 *  not swallow the controller's next one, nor its own next one. */
export function resetOscEdge(address: string): void {
  edge.delete(address)
}

function route(address: string, args: Args, host = ''): void {
  // Resolume's own OSC output (its addresses start /composition) feeds the
  // mapper's LEARN mode : wiggle a control in Resolume and it becomes a column.
  if (address.startsWith('/composition')) {
    resolumeLearn(address, args)
    return
  }
  let segs = address.split('/').filter(Boolean)
  // Any other address is a controller's own : OSC Learn learns it (Learn on)
  // or plays what it was learned on (oscLearn.ts). /opsia/… never goes there,
  // so a learned address can never replace or hide a built-in one.
  if (segs[0] !== 'opsia') {
    // An alias (the map table) plays its /opsia address, scaled; a learned
    // mapping of the same address still plays too.
    const al = aliasesFor(address)
    if (al) {
      for (const a of al) {
        const raw = args[a.arg]
        const v = typeof raw?.value === 'number' ? raw.value : raw?.value === true ? 1 : raw?.value === false ? 0 : NaN
        if (Number.isFinite(v)) route(a.target, [{ type: 'f', value: aliasValue(a, v) }], host)
      }
    }
    oscLearn.handle(address, args, host)
    return
  }
  oscLearn.flush() // (what learned controls played before this message lands first)
  const st = useStore.getState()
  const n = firstNum(args)

  // Layer addressing : /opsia/layer1/… (the number inside the segment). The old
  // /opsia/layer/1/… form is normalized to the same shape for back-compat.
  const lm = segs[1]?.match(/^layer([1-9])$/)
  if (lm) segs = [segs[0], 'layer', lm[1], ...segs.slice(2)]

  switch (segs[1]) {
    case 'layer': {
      const li = parseInt(segs[2], 10) - 1
      if (!(li >= 0 && li < 4)) return
      const ctl = segs[3]

      // That layer's Vary button : a variant at its own amount (rising edge).
      if (ctl === 'vary') {
        if (rising(address, n)) fireLayerVary(li)
        return
      }
      // Its blend dice : a random mode its picture can carry (rising edge; timed
      // to Morph as the dice is)
      if (ctl === 'randomblend') {
        if (rising(address, n)) fireTrigger(`rand:blend:${li}`)
        return
      }

      if (ctl === 'source') {
        const slot: 'A' | 'B' = segs[4] === 'B' ? 'B' : 'A'
        if (segs[5] === undefined) {
          const str = firstStr(args)
          if (str === null) return
          // "none" empties it; a name it does not know leaves it as it is (it
          // used to empty the slot, a typo blanking the layer mid-show)
          const lc = str.trim().toLowerCase()
          if (lc === 'none' || lc === 'off' || lc === '') { st.setSourceShader(li, slot, null); return }
          // "loop 2" / "loop:2" : the Loop source, layer 2's picture
          const lp = lc.match(/^loop\s*:?\s*(\d)$/)
          if (lp) { st.setSourceLoop(li, slot, Number(lp[1]) - 1); return }
          const id = resolveGenerator(str)
          if (id) st.setSourceShader(li, slot, id)
          return
        }
        if (segs[5] === 'fx') {
          const fi = parseInt(segs[6], 10) - 1
          const input = segs[7]
          if (!input || fi < 0) return
          const scope: FxScope = { kind: slot === 'A' ? 'sourceA' : 'sourceB', layer: li }
          const u = fxAt(scope, fi)
          if (!u) return
          if (input === 'unit') { unitOsc(scope, u.id, segs[8], args); return }
          const v = resolveOrPart(u.shaderId, input, segs[8], u.inputs[input], args)
          if (v !== null) st.setFxInput(scope, u.id, input, v)
          return
        }
        const input = segs[5]
        const sid = sourceShaderId(li, slot)
        if (!sid) return
        // one of the source's presets, by its number or its name (only on a change :
        // a controller that repeats its switches' state does not re-apply it)
        if (input === 'preset' && segs[6] === undefined) {
          const p = presetOf(sid, args)
          const l = st.composition.layers[li]
          const cur = (slot === 'A' ? l?.sourceA : l?.sourceB)?.inputs
          if (p && !presetAlreadyOn(p.values, cur)) {
            for (const [k, v] of Object.entries(p.values)) st.setSourceInput(li, slot, k, v)
          }
          return
        }
        // The Text source's words : /opsia/layerN/source/A/text "hello" (only while
        // the slot plays Text; the same words again change nothing)
        if (input === 'text' && segs[6] === undefined) {
          const words = firstStr(args)
          const cur = st.composition.layers[li]?.[slot === 'A' ? 'sourceA' : 'sourceB']
          if (words !== null && (sid === 'gen-text' || sid === 'gen-scratchwords') && cur?.text !== words) st.setSourceText(li, slot, words)
          return
        }
        // Marbling : a drop at a place (two numbers or more; one number is the plain trigger)
        if (input === 'drop' && args.length >= 2 && sourceEvent({ layer: li, slot }, 'drop', oscNums(args))) return
        // Stamp : a copy at a place (x y [size] [hue]), or a note (pitch [velocity])
        if (input === 'stamp' && args.length >= 2 && sid === 'gen-stamp' && sourceEvent({ layer: li, slot }, 'stamp', oscNums(args))) return
        if (input === 'note' && segs[6] === undefined && sid === 'gen-stamp') { sourceEvent({ layer: li, slot }, 'note', oscNums(args)); return }
        const v = resolveOrPart(sid, input, segs[6], sourceInputs(li, slot)?.[input], args)
        if (v !== null) st.setSourceInput(li, slot, input, v)
        return
      }

      // The Loop rack's effects : /opsia/layerN/loop/fx/{i}/{input}
      if (ctl === 'loop' && segs[4] === 'fx') {
        const fi = parseInt(segs[5], 10) - 1
        const input = segs[6]
        if (!input || fi < 0) return
        const scope: FxScope = { kind: 'loop', layer: li }
        const u = fxAt(scope, fi)
        if (!u) return
        if (input === 'unit') { unitOsc(scope, u.id, segs[7], args); return }
        const v = resolveOrPart(u.shaderId, input, segs[7], u.inputs[input], args)
        if (v !== null) st.setFxInput(scope, u.id, input, v)
        return
      }

      if (ctl === 'fx') {
        const fi = parseInt(segs[4], 10) - 1
        const input = segs[5]
        if (!input || fi < 0) return
        const scope: FxScope = { kind: 'layer', layer: li }
        const u = fxAt(scope, fi)
        if (!u) return
        if (input === 'unit') { unitOsc(scope, u.id, segs[6], args); return }
        const v = resolveOrPart(u.shaderId, input, segs[6], u.inputs[input], args)
        if (v !== null) st.setFxInput(scope, u.id, input, v)
        return
      }

      // An Assemblage : /opsia/layerN/assemble[/{A|B}]/{ctl}. Without an
      // explicit slot the message lands on the layer's first Assemblage.
      if (ctl === 'assemble') {
        const layer = st.composition.layers[li]
        if (!layer) return
        let slot: 'A' | 'B' | null
        let which = segs[4]
        if (which === 'A' || which === 'B') {
          slot = which
          which = segs[5]
        } else {
          slot = layer.sourceA?.kind === 'assemble' ? 'A' : layer.sourceB?.kind === 'assemble' ? 'B' : null
        }
        if (!slot || !which) return
        const s = slot === 'A' ? layer.sourceA : layer.sourceB
        if (s?.kind !== 'assemble') return
        switch (which) {
          case 'new':
          case 'vary':
            // a trigger : a bare message, or a value >= 0.5 (a button's press, not its release)
            if (args.length && n < 0.5) return
            void cutForSlot(li, slot, which === 'vary')
            return
          case 'next':
            // a trigger : cut to the next clip now
            if (args.length && n < 0.5) return
            requestCut(li, slot)
            return
          case 'trigger': st.setVideoPlayback(li, slot, { asmTriggerOnly: n >= 0.5 }); return
          case 'pad': {
            // x y (0..1 each) : the map cursor a live edit following the pad cuts toward
            const x = Number(args[0]?.value)
            const y = Number(args[1]?.value)
            if (!Number.isFinite(x) || !Number.isFinite(y)) return
            st.setVideoPlayback(li, slot, { asmPad: [clamp01(x), clamp01(y)] })
            return
          }
          case 'follow': {
            const f = enumFrom(args, FOLLOW_KINDS)
            if (f) st.setSlotAssembleRecipe(li, slot, { follow: f })
            return
          }
          case 'followlayer':
            // 1-based, as the layer addresses
            if (Number.isFinite(n) && n >= 1) st.setSlotAssembleRecipe(li, slot, { followLayer: Math.round(n) - 1 })
            return
          case 'beats': {
            // 0 = off (seconds), else the beats of a cut : the nearest of 0.25 .. 16
            const v = args.length && Number.isFinite(n) ? n : 0
            const list = [0, ...CUT_BEATS] as number[]
            const pick = list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), 0)
            st.setSlotAssembleRecipe(li, slot, { cutBeats: pick })
            return
          }
          case 'reroll':
            // the cuts that are not locked, new dice (a trigger, as new / vary)
            if (args.length && n < 0.5) return
            void rerollSlot(li, slot)
            return
          case 'mode': {
            const m = enumFrom(args, ASM_MODES)
            if (m) st.setSlotAssembleRecipe(li, slot, { mode: m })
            return
          }
          case 'contrast': st.setSlotAssembleRecipe(li, slot, { contrast: clamp01(n) }); return
          case 'variety': st.setSlotAssembleRecipe(li, slot, { variety: clamp01(n) }); return
          case 'cut': st.setSlotAssembleRecipe(li, slot, { baseCut: cutFromT(clamp01(n)) }); return
          case 'play': st.setVideoPlayback(li, slot, { videoPlaying: n >= 0.5 }); return
          case 'loop': st.setVideoPlayback(li, slot, { videoLoop: n >= 0.5 }); return
          case 'speed':
            // 0..1 across the Inspector's log range (1/16× .. 16×)
            st.setVideoPlayback(li, slot, { videoSpeed: ASM_SMIN * Math.pow(ASM_SMAX / ASM_SMIN, clamp01(n)) })
            return
        }
        return
      }

      // Video transport : /opsia/layerN/video[/{A|B}]/{ctl}. Without an explicit
      // slot the message lands on the layer's first video slot (A, then B).
      if (ctl === 'video') {
        const layer = st.composition.layers[li]
        if (!layer) return
        let slot: 'A' | 'B' | null
        let which = segs[4]
        if (which === 'A' || which === 'B') {
          slot = which
          which = segs[5]
        } else {
          const playable = (k?: string): boolean => k === 'video' || k === 'audio'
          slot = playable(layer.sourceA?.kind) ? 'A' : playable(layer.sourceB?.kind) ? 'B' : null
        }
        if (!slot || !which) return
        const s = slot === 'A' ? layer.sourceA : layer.sourceB
        if (s?.kind !== 'video' && s?.kind !== 'audio') return
        switch (which) {
          case 'play': st.setVideoPlayback(li, slot, { videoPlaying: n >= 0.5 }); return
          case 'volume':
            // a film's own sound, or the audio file's volume (0..1)
            if (s.kind === 'audio') st.setSourceInput(li, slot, 'volume', Math.max(0, Math.min(1, n)))
            else st.setVideoPlayback(li, slot, { videoVolume: Math.max(0, Math.min(1, n)) })
            return
          case 'loop': st.setVideoPlayback(li, slot, { videoLoop: n >= 0.5 }); return
          case 'ignoreglobal': st.setVideoPlayback(li, slot, { ignoreGlobalSpeed: n >= 0.5 }); return
          case 'direction': {
            const d = enumFrom(args, VIDEO_DIRECTIONS)
            if (d) st.setVideoPlayback(li, slot, { videoDirection: d })
            return
          }
          case 'speed':
            // 0..1 across the transport's log range (1/64× .. 128×).
            st.setVideoPlayback(li, slot, { videoSpeed: VSMIN * Math.pow(VSMAX / VSMIN, clamp01(n)) })
            return
          case 'position':
            // One-shot seek within the trim : drained by the render loop into
            // the same consumed-per-frame seam the playhead modulators use.
            videoSeekRequests.set(videoKey(li, slot), clamp01(n))
            return
          case 'in':
            st.setVideoPlayback(li, slot, { videoIn: Math.min(clamp01(n), (s.videoOut ?? 1) - 0.01) })
            return
          case 'out':
            st.setVideoPlayback(li, slot, { videoOut: Math.max(clamp01(n), (s.videoIn ?? 0) + 0.01) })
            return
          case 'grain': st.setVideoPlayback(li, slot, { grainOn: n >= 0.5 }); return
          case 'grainsize': st.setVideoPlayback(li, slot, { grainSize: 0.05 + clamp01(n) * 0.95 }); return
          case 'grainspray': st.setVideoPlayback(li, slot, { grainSpray: clamp01(n) }); return
          case 'grainrev': st.setVideoPlayback(li, slot, { grainReverse: clamp01(n) }); return
          case 'grainjit': st.setVideoPlayback(li, slot, { grainJitter: clamp01(n) }); return
          case 'grainsync': {
            const g = enumFrom(args, GRAIN_SYNCS)
            if (g) st.setVideoPlayback(li, slot, { grainSync: GRAIN_SYNC_VALUES[GRAIN_SYNCS.indexOf(g)] })
            return
          }
        }
        return
      }

      if (ctl === 'coupling') {
        const which = segs[4]
        if (which === 'mode') {
          const m = enumFrom(args, COUPLING_MODES)
          if (m) st.patchLayer(li, { coupling: { ...st.composition.layers[li].coupling, mode: m } })
        } else if (which === 'feature') {
          // an index or a name reaches all seven; a 0..1 float spreads over the
          // six there were before noisiness, so the floats a controller or a
          // saved scene sends keep the feature they always chose
          const byIndex = args[0]?.type === 'i' || typeof args[0]?.value === 'string'
          const feat = enumFrom(args, byIndex ? COUPLING_FEATURES : COUPLING_FLOAT_FEATURES)
          if (feat) st.patchLayer(li, { coupling: { ...st.composition.layers[li].coupling, feature: feat } })
        } else if (which === 'amount' || which === 'tightness') {
          st.patchLayer(li, { coupling: { ...st.composition.layers[li].coupling, [which]: clamp01(n) } })
        } else if (which === 'band') {
          // an int is the band itself; a 0..1 float spreads over the six
          const band = Number.isInteger(n) && n >= 1 ? Math.min(5, n) : Math.round(clamp01(n) * 5)
          st.patchLayer(li, { coupling: { ...st.composition.layers[li].coupling, band } })
        } else if (which === 'auto') {
          // level-matching : on is the field's absence (the default)
          st.patchLayer(li, { coupling: { ...st.composition.layers[li].coupling, auto: n >= 0.5 ? undefined : false } })
        }
        return
      }

      switch (ctl) {
        case 'opacity': st.setOpacity(li, clamp01(n)); return
        case 'mix': st.setSourceMix(li, clamp01(n)); return
        case 'harmony': st.setHarmony(li, clamp01(n) * 2 - 1); return
        case 'trail': st.setFeedbackAmount(li, clamp01(n)); return
        case 'speed': st.setLayerSpeed(li, clamp01(n) * 20); return
        case 'blend': { const b = blendFrom(args); if (b) st.setBlend(li, b); return }
        case 'sourceblend': { const b = blendFrom(args); if (b) st.setSourceBlend(li, b); return }
        case 'mute': st.patchLayer(li, { mute: n >= 0.5 }); return
        case 'solo': st.patchLayer(li, { solo: n >= 0.5 }); return
        case 'feedback': st.patchLayer(li, { feedback: n >= 0.5 }); return
        case 'loopblend': { const m = enumFrom(args, LOOP_BLENDS); if (m) st.setLoopBlend(li, m); return }
        // the loop's delay : 0..1 (squared, as the slider) or milliseconds above 1
        case 'loopdelay': st.setLoopDelay(li, n > 1 ? n : n * n * LOOP_DELAY_MAX_MS); return
        case 'loopsync': { const m = enumFrom(args, LOOP_SYNC_NAMES); if (m) st.setLoopSync(li, LOOP_SYNCS[LOOP_SYNC_NAMES.indexOf(m)]); return }
        default: return
      }
    }

    case 'master': {
      if (segs[2] === 'fx') {
        const fi = parseInt(segs[3], 10) - 1
        const input = segs[4]
        if (!input || fi < 0) return
        const scope: FxScope = { kind: 'master' }
        const u = fxAt(scope, fi)
        if (!u) return
        if (input === 'unit') { unitOsc(scope, u.id, segs[5], args); return }
        const v = resolveOrPart(u.shaderId, input, segs[5], u.inputs[input], args)
        if (v !== null) st.setFxInput(scope, u.id, input, v)
        return
      }
      if (segs[2] === 'vibe' || segs[2] === 'context' || segs[2] === 'finalizer') {
        const shaderId =
          segs[2] === 'vibe' ? 'fx-vibe' : segs[2] === 'context' ? 'fx-context' : 'fx-finalizer'
        const input = segs[3]
        if (!input) return
        const u = st.composition.master.find((f) => f.shaderId === shaderId)
        if (!u) return
        if (input === 'unit') { unitOsc({ kind: 'master' }, u.id, segs[4], args); return }
        const v = resolveOrPart(shaderId, input, segs[4], u.inputs[input], args)
        if (v !== null) st.setFxInput({ kind: 'master' }, u.id, input, v)
        return
      }
      return
    }

    case 'bg': {
      const ctl = segs[2]
      if (ctl === 'opacity') { st.setBackgroundOpacity(clamp01(n)); return }
      if (ctl === 'speed') { st.setBackgroundSpeed(clamp01(n) * BG_SPEED_MAX); return }
      if (ctl === 'depth' || ctl === 'shadow') { st.setBackgroundDepth(clamp01(n)); return }
      if (ctl === 'blend') { st.setBackgroundBlendMode(n >= 0.5 ? 'isolate' : 'blend'); return }
      if (ctl === 'randomize') { if (rising(address, n)) fireTrigger('rand:bg'); return } // (its dice : timed as it is)
      if (ctl === 'source') {
        if (segs[3] === undefined) {
          const str = firstStr(args)
          if (str === null) return
          // "none" empties it; otherwise only a ground the Background can play
          // (an effect, a figure or an unknown name used to clear it)
          const lc = str.trim().toLowerCase()
          if (lc === 'none' || lc === 'off' || lc === '') { st.setBackgroundSource(null); return }
          const g = BG_SOURCES.find((x) => x.id === str || x.name.toLowerCase() === lc)
          if (g) st.setBackgroundSource(g.id)
          return
        }
        const sid = st.composition.background?.source?.shaderId
        if (!sid) return
        if (segs[3] === 'preset' && segs[4] === undefined) {
          const p = presetOf(sid, args)
          if (p && !presetAlreadyOn(p.values, st.composition.background?.source?.inputs)) {
            for (const [k, v] of Object.entries(p.values)) st.setBackgroundInput(k, v)
          }
          return
        }
        if (segs[3] === 'drop' && args.length >= 2 && sourceEvent('bg', 'drop', oscNums(args))) return
        if (segs[3] === 'stamp' && args.length >= 2 && sid === 'gen-stamp' && sourceEvent('bg', 'stamp', oscNums(args))) return
        if (segs[3] === 'note' && segs[4] === undefined && sid === 'gen-stamp') { sourceEvent('bg', 'note', oscNums(args)); return }
        const v = resolveOrPart(sid, segs[3], segs[4], st.composition.background?.source?.inputs[segs[3]], args)
        if (v !== null) st.setBackgroundInput(segs[3], v)
        return
      }
      if (ctl === 'fx') {
        const fi = parseInt(segs[3], 10) - 1
        const input = segs[4]
        if (!input || fi < 0) return
        const scope: FxScope = { kind: 'background' }
        const u = fxAt(scope, fi)
        if (!u) return
        if (input === 'unit') { unitOsc(scope, u.id, segs[5], args); return }
        const v = resolveOrPart(u.shaderId, input, segs[5], u.inputs[input], args)
        if (v !== null) st.setFxInput(scope, u.id, input, v)
        return
      }
      return
    }

    // Global field macros (0.5 = deadzone) and Proximity : each a single 0..1.
    case 'density': st.setDensity(clamp01(n)); return
    case 'coupling': st.setCouplingOn(n >= 0.5); return
    case 'gesture': st.setGestureTexture(clamp01(n)); return
    case 'coalesce': st.setCoalesce(clamp01(n)); return
    case 'proximity':
      // /opsia/proximity/follow ≥ 0.5 : Proximity follows the sound (its ◑)
      if (segs[2] === 'follow') { st.setProximityAudio(n >= 0.5); return }
      st.setProximity(clamp01(n)); return
    case 'tonicity': st.setTonicity(clamp01(n)); return
    case 'shutter': st.setShutter(clamp01(n)); return
    // Wander (its old name Drift still answers)
    case 'wander':
    case 'drift': st.setDrift(clamp01(n)); return
    case 'flow': st.setFlow(clamp01(n)); return
    case 'superflicker': st.setSuperFlicker(clamp01(n)); return

    case 'world': {
      // /opsia/world/amount f 0..1 : how much of the World's mood is on
      if (segs[2] === 'amount') { st.setWorldAmount(clamp01(n)); return }
      // /opsia/world/apply : the World in use applied again (after hand edits), on
      // a press or a bare message
      if (segs[2] === 'apply') { if (!args.length || rising(address, n)) st.setWorld(st.world); return }
      // Only a CHANGE applies a World : a controller that keeps sending its state
      // would otherwise restart the morph on every message (each apply morphs the
      // whole composition over the Morph time). /opsia/world/apply re-applies.
      const str = firstStr(args)
      if (str !== null) {
        const w = st.worlds.find((x) => x.id === str || x.name.toLowerCase() === str.trim().toLowerCase())
        if (w && w.id !== st.world) st.setWorld(w.id)
        return
      }
      const idx = Math.round(n) - 1 // 1-based index into the worlds bank
      const w = st.worlds[idx]
      if (w && w.id !== st.world) st.setWorld(w.id)
      return
    }

    case 'seq': {
      if (segs[2] === 'run') {
        // Level control: >= 0.5 runs, < 0.5 stops (toggle only when it differs).
        if ((n >= 0.5) !== st.sequence.running) st.toggleSequenceRunning()
        return
      }
      if (segs[2] === 'skip') {
        if (!rising(address, n)) return
        sequencerSkip() // advance now (respects transition + variation)
        return
      }
      // the Seq page's transport (every lane it starts) and the rule timeline
      if (segs[2] === 'play') {
        if (n >= 0.5) { if (!seqTransportPlaying()) seqTransportPlay() }
        else seqTransportStop()
        return
      }
      if (segs[2] === 'rules') {
        if ((n >= 0.5) !== st.ruleSeqOn) st.setRuleSeqOn(n >= 0.5)
        return
      }
      return
    }

    // The Macro knobs : /opsia/macro/{n}, and /opsia/meta/{n}, the name they
    // had before v1.3.2 (controllers mapped then keep working, both ways).
    case 'macro':
    case 'meta': {
      const k = parseInt(segs[2], 10) - 1
      if (!(k >= 0 && k < st.composition.metaKnobs.length)) return
      // its range : /opsia/macro/{n}/min, /max
      if (segs[3] === 'min' || segs[3] === 'max') {
        if (!Number.isFinite(n)) return
        st.updateMetaKnob(k, { [segs[3]]: clamp01(n) })
        // the destinations follow at once, the knob at rest or not (as the bar
        // and the typed boxes do); a modulator on the knob already rewrites them
        const key = modTargetKey({ kind: 'meta', knob: k })
        if (!st.composition.modMatrix.some((a) => modTargetKey(a.target) === key)) commitKnob(k)
        return
      }
      setKnobTarget(k, clamp01(n), st.composition.metaKnobs[k]?.smoothMs ?? 10)
      return
    }

    case 'bpm':
      if (Number.isFinite(n)) st.setBpm(n) // setBpm clamps 20..800; guard NaN
      return

    // Audio features from Pandore (the audio brain). These bypass the store —
    // they feed the audio bus straight, read per-frame by `audio` modulators.
    //   /opsia/audio/{level|flux|transient|centroid|pitch|noisiness}   f 0..1
    //   /opsia/audio/band/{1..6}                                       f 0..1
    case 'audio': {
      const feat = segs[2]
      if (feat === 'band') {
        const bi = parseInt(segs[3], 10) - 1
        if (bi >= 0) audioBus.setOscFeature('band', clamp01(n), bi)
        return
      }
      if ((OSC_AUDIO_FEATURES as readonly string[]).includes(feat)) {
        audioBus.setOscFeature(feat as AudioFeatureName, clamp01(n))
      }
      return
    }

    case 'sonify': {
      // The sound half over OSC. All continuous params take 0..1 (the usual
      // convention); probe/pitch params map over the same spans the mod-matrix
      // uses (SONIFY_MOD_DESCS), so OSC and modulation agree.
      const c = st.sonify
      const apply = (next: SoniConfig): void => st.setSonify(next)
      const probe = (param: string): void => {
        const d = SONIFY_MOD_DESCS[param]
        if (d) apply(withSonifyParam(c, param, d.min + clamp01(n) * (d.max - d.min)))
      }
      // Index params (rootoct·path·voices·delaymode) advertise RAW ranges, so an
      // integer arg is a raw index and a float is 0..1 normalized across [lo..hi].
      // Disambiguated by the OSC type tag (like enumFrom) so a raw `1` is never
      // mistaken for a normalized 1.
      const idx = (lo: number, hi: number): number => {
        const v = args[0]?.type === 'i' ? Math.round(n) : Math.round(lo + clamp01(n) * (hi - lo))
        return Math.max(lo, Math.min(hi, v))
      }
      const g = segs[2]
      if (g === 'on') { apply({ ...c, on: n >= 0.5 }); return }
      if (g === 'master') { apply({ ...c, master: clamp01(n) }); return }
      if (g === 'root') {
        const names = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'] as const
        const r = enumFrom(args, names)
        if (r) apply({ ...c, root: names.indexOf(r) })
        return
      }
      if (g === 'scale') {
        // a name ("harmonic minor", "dimwh") or an index (the ids' order : the
        // first eight as they always were, the ten new ones after)
        const sc = typeof args[0]?.value === 'string' ? scaleFromName(String(args[0].value)) : enumFrom(args, SONI_SCALES)
        if (sc) apply({ ...c, scale: sc })
        return
      }
      if (g === 'rootoct' || g === 'octave') {
        apply({ ...c, rootOct: idx(1, 6) })
        return
      }
      const ctl = segs[3]
      if (!ctl) return
      // /opsia/sonify/keyseq/* : the key sequencer (root / scale over time)
      if (g === 'keyseq') {
        const st = useStore.getState()
        if (ctl === 'on') st.setSoniKeySeqOn(n >= 0.5)
        else if (ctl === 'next') { if (n >= 0.5) keySeqNext() }
        else if (ctl === 'mode') { const m = enumFrom(args, KEY_MODES); if (m) st.setSoniKeySeq({ mode: m }) }
        else if (ctl === 'glide') st.setSoniKeySeq({ glide: clamp01(n) * 4 })
        else if (ctl === 'chance') st.setSoniKeySeq({ chance: clamp01(n) })
        else if (ctl === 'range') st.setSoniKeySeq({ picRange: clamp01(n) })
        else if (ctl === 'hold') st.setSoniKeySeq({ picHold: Math.max(0, Math.min(60, n)) })
        else if (ctl === 'every') st.setSoniKeySeq({ freeMs: Math.round(Math.max(0.25, Math.min(300, n)) * 1000) })
        else if (ctl === 'vary') st.setSoniKeySeq({ freeVary: clamp01(n) })
        else if (ctl === 'keys') { const k = enumFrom(args, ['pool', 'list'] as const); if (k) st.setSoniKeySeq({ picKeys: k }) }
        return
      }
      // /opsia/sonify/eq/preset <name | n> : recall a saved output EQ (1-based in
      // the menu's order; 0 or "flat" : flat). The bypass switch and the glue stay.
      if (g === 'eq' && ctl === 'preset') {
        const eq = normalizeEq(c.eq)
        const a0 = args[0]
        if (!a0) return
        const list = eqPresets.list()
        let p: EqPreset | undefined
        if (typeof a0.value === 'string') {
          const nm = a0.value.trim()
          if (nm.toLowerCase() === 'flat') { apply({ ...c, eq: { ...defaultEq(), on: eq.on, glue: eq.glue } }); return }
          p = eqPresets.get(nm) ?? list.find((x) => x.name.toLowerCase() === nm.toLowerCase())
        } else {
          const i = Math.round(Number(a0.value))
          if (i === 0) { apply({ ...c, eq: { ...defaultEq(), on: eq.on, glue: eq.glue } }); return }
          p = list[i - 1]
        }
        if (p) apply({ ...c, eq: eqPresets.applied(eq, p) })
        return
      }
      // /opsia/sonify/glue/* : the compressor after the output EQ
      if (g === 'glue') {
        const eq = normalizeEq(c.eq)
        const G = (p: Partial<SoniGlue>): void => apply({ ...c, eq: { ...eq, glue: { ...eq.glue, ...p } } })
        if (ctl === 'on') G({ on: n >= 0.5 })
        else if (ctl === 'amount') G({ amount: clamp01(n) })
        else if (ctl === 'voice') { const v = enumFrom(args, GLUE_VOICES); if (v) G({ voice: v }) }
        return
      }
      // /opsia/sonify/tap/a|b : what each image tap reads (0 master · 1..4 a layer)
      if (g === 'tap') {
        const t = ctl === 'b' ? 1 : 0
        const v = idx(0, 4)
        const taps = [...c.taps] as SoniConfig['taps']
        taps[t] = v === 0 ? { kind: 'master', layer: 0 } : { kind: 'layer', layer: v - 1 }
        apply({ ...c, taps })
        return
      }
      const V = <K extends 'spectra' | 'orbit' | 'flow' | 'events' | 'raster' | 'sstv' | 'filter' | 'chord' | 'collage' | 'signal' | 'assemblage' | 'synth' | 'fx'>(
        k: K, patch: Partial<SoniConfig[K]>
      ): void => apply({ ...c, [k]: { ...c[k], ...patch } })
      // Every voice that reads the picture : which tap it listens to (0 A · 1 B).
      if (ctl === 'tap' && g in SONI_TAP_VOICES) { V(g as 'spectra', { tap: idx(0, 1) }); return }
      // Octave ranges : a raw octave (int) or 0..1 across the voice's span; the
      // low end always stays below the high end.
      const oct = SONI_OCT_SPAN[g]
      if (oct && (ctl === 'looct' || ctl === 'hioct')) {
        const vc = c[g as 'spectra'] as { loOct: number; hiOct: number }
        if (ctl === 'looct') V(g as 'spectra', { loOct: Math.min(idx(oct[0], oct[1]), vc.hiOct - 1) })
        else V(g as 'spectra', { hiOct: Math.max(idx(oct[2], oct[3]), vc.loOct + 1) })
        return
      }
      switch (g) {
        case 'spectra':
          if (ctl === 'on') V('spectra', { on: n >= 0.5 })
          else if (ctl === 'gain') V('spectra', { gain: clamp01(n) })
          else if (ctl === 'pan') V('spectra', { pan: clamp01(n) * 2 - 1 })
          else if (ctl === 'sweep') V('spectra', { sweepOn: n >= 0.5 })
          else if (ctl === 'rate') V('spectra', { sweepHz: 0.02 * Math.pow(4 / 0.02, clamp01(n)), sync: false })
          else if (ctl === 'sync') V('spectra', { sync: n >= 0.5 })
          else if (ctl === 'x') probe('spectraX')
          else if (ctl === 'contrast') V('spectra', { gamma: 0.5 + clamp01(n) * 3.5 })
          else if (ctl === 'breath') V('spectra', { breath: clamp01(n) })
          else if (ctl === 'path') V('spectra', { path: idx(0, 3) })
          else if (ctl === 'breathe' || ctl === 'pace') V('spectra', { pace: clamp01(n) * 0.95 })
          else if (ctl === 'quantize') V('spectra', { quantize: n >= 0.5 })
          return
        case 'orbit':
          if (ctl === 'on') V('orbit', { on: n >= 0.5 })
          else if (ctl === 'gain') V('orbit', { gain: clamp01(n) })
          else if (ctl === 'pan') V('orbit', { pan: clamp01(n) * 2 - 1 })
          else if (ctl === 'pitch') probe('orbitPitch')
          else if (ctl === 'x') probe('orbitX')
          else if (ctl === 'y') probe('orbitY')
          else if (ctl === 'r') probe('orbitR')
          else if (ctl === 'drive') V('orbit', { drive: 0.2 + clamp01(n) * 3.8 })
          else if (ctl === 'smooth') V('orbit', { smooth: clamp01(n) })
          else if (ctl === 'shape') V('orbit', { ratio: ORBIT_RATIOS[idx(0, ORBIT_RATIOS.length - 1)] })
          else if (ctl === 'quantize') V('orbit', { quantize: n >= 0.5 })
          return
        case 'flow':
          if (ctl === 'on') V('flow', { on: n >= 0.5 })
          else if (ctl === 'gain') V('flow', { gain: clamp01(n) })
          else if (ctl === 'pan') V('flow', { pan: clamp01(n) * 2 - 1 })
          else if (ctl === 'sense') V('flow', { sense: clamp01(n) })
          else if (ctl === 'density') V('flow', { density: clamp01(n) })
          else if (ctl === 'grain') V('flow', { dur: 0.02 + clamp01(n) * 0.38 })
          else if (ctl === 'breath') V('flow', { noise: clamp01(n) })
          else if (ctl === 'colour' || ctl === 'color') V('flow', { colour: clamp01(n) })
          else if (ctl === 'quantize') V('flow', { quantize: n >= 0.5 })
          return
        case 'events':
          if (ctl === 'on') V('events', { on: n >= 0.5 })
          else if (ctl === 'gain') V('events', { gain: clamp01(n) })
          else if (ctl === 'pan') V('events', { pan: clamp01(n) * 2 - 1 })
          else if (ctl === 'mode') V('events', { mode: n >= 1.5 ? 'blend' : n >= 0.5 ? 'motion' : 'spatial' })
          else if (ctl === 'sense') V('events', { sense: clamp01(n) })
          else if (ctl === 'density') V('events', { density: clamp01(n) })
          else if (ctl === 'decay') V('events', { decay: clamp01(n) })
          else if (ctl === 'highs') V('events', { highs: clamp01(n) })
          else if (ctl === 'wave') V('events', { wave: Math.round(clamp01(n) * 3) })
          else if (ctl === 'quantize') V('events', { quantize: n >= 0.5 })
          return
        case 'signal': {
          // Same conventions as the other voices : continuous 0..1, an enum an
          // index or 0..1 across its choices, a switch on at 0.5 and above.
          // `rate` spans whatever the clock allows : steps per beat when synced
          // (0.25..16), steps per second when free (0.25..64).
          const sg = c.signal
          if (ctl === 'on') V('signal', { on: n >= 0.5 })
          else if (ctl === 'gain') V('signal', { gain: clamp01(n) })
          else if (ctl === 'pan') V('signal', { pan: clamp01(n) * 2 - 1 })
          // The enums go through idx() : an integer argument is the index, a
          // float is 0..1 across the choices. OSCQuery advertises them as
          // integers, so a controller that binds from it sends the index.
          else if (ctl === 'wave') V('signal', { wave: idx(0, 8) })
          else if (ctl === 'decay') V('signal', { decay: clamp01(n) })
          else if (ctl === 'tone') V('signal', { tone: clamp01(n) })
          else if (ctl === 'fm') V('signal', { fm: clamp01(n) })
          else if (ctl === 'heads') V('signal', { heads: idx(1, 4) })
          else if (ctl === 'rate') V('signal', { rate: 0.25 + clamp01(n) * (sg.sync ? 15.75 : 63.75) })
          else if (ctl === 'sync') {
            // as the page's button does : the rate carries over from steps a
            // second to steps a beat (and back) instead of jumping to a new pace
            const on = n >= 0.5
            if (on !== sg.sync) V('signal', { sync: on, rate: on ? Math.min(16, Math.max(1, Math.round(sg.rate / 2))) : Math.min(64, sg.rate * 2) })
          }
          else if (ctl === 'steps') V('signal', { steps: [8, 12, 16, 24, 32, 48, 64, 96][idx(0, 7)] })
          else if (ctl === 'spread') V('signal', { spread: clamp01(n) })
          else if (ctl === 'thresh') V('signal', { thresh: clamp01(n) })
          else if (ctl === 'density') V('signal', { density: clamp01(n) })
          else if (ctl === 'path') V('signal', { path: idx(0, 3) })
          else if (ctl === 'snap') V('signal', { snap: clamp01(n) })
          // PICTURE PLAY (signalPlay.ts) : who plays (heads | picture, or 0 / 1),
          // the pitch's place (height keyboard radial), STRIKE / TIE (tie >= 0.5),
          // sense, PICTURE, and a patchbay row as the Synth's :
          // /patch/<destination>/source (its name or index) and /depth (0..1 : -1..+1)
          else if (ctl === 'play' || ctl === 'pmode' || (ctl === 'patch' && segs[5] === 'source')) {
            const a0 = args[0]
            const list: readonly string[] = ctl === 'play' ? ['heads', 'picture'] : ctl === 'pmode' ? ['height', 'keyboard', 'radial'] : SYNTH_SRCS
            const v = typeof a0?.value === 'string' ? a0.value.trim().toLowerCase() : list[idx(0, list.length - 1)]
            if (!v || !list.includes(v)) return
            if (ctl === 'play') V('signal', { play: v as 'heads' | 'picture' })
            else if (ctl === 'pmode') V('signal', { pmode: v as 'height' | 'keyboard' | 'radial' })
            else {
              const di = (SIGNAL_DESTS as readonly string[]).indexOf(segs[4] ?? '')
              if (di < 0) return
              const rows = normalizeSignalPatch(sg.patch)
              V('signal', { patch: rows.map((r, i) => (i === di ? { ...r, src: v as SynthSrc } : r)) })
            }
          }
          else if (ctl === 'patch' && segs[5] === 'depth') {
            const di = (SIGNAL_DESTS as readonly string[]).indexOf(segs[4] ?? '')
            if (di < 0) return
            const rows = normalizeSignalPatch(sg.patch)
            V('signal', { patch: rows.map((r, i) => (i === di ? { ...r, depth: clamp01(n) * 2 - 1 } : r)) })
          }
          else if (ctl === 'tie') V('signal', { tie: n >= 0.5 })
          else if (ctl === 'sens') V('signal', { sens: clamp01(n) })
          else if (ctl === 'picture') V('signal', { picture: clamp01(n) })
          return
        }
        case 'raster':
          if (ctl === 'on') V('raster', { on: n >= 0.5 })
          else if (ctl === 'gain') V('raster', { gain: clamp01(n) })
          else if (ctl === 'pan') V('raster', { pan: clamp01(n) * 2 - 1 })
          else if (ctl === 'pitch') probe('rasterPitch')
          else if (ctl === 'x') probe('rasterX')
          else if (ctl === 'y') probe('rasterY')
          else if (ctl === 'w') probe('rasterW')
          else if (ctl === 'h') probe('rasterH')
          else if (ctl === 'smooth') V('raster', { smooth: clamp01(n) })
          else if (ctl === 'tone') V('raster', { tone: clamp01(n) })
          else if (ctl === 'quantize') V('raster', { quantize: n >= 0.5 })
          return
        case 'sstv':
          if (ctl === 'on') V('sstv', { on: n >= 0.5 })
          else if (ctl === 'gain') V('sstv', { gain: clamp01(n) })
          else if (ctl === 'pan') V('sstv', { pan: clamp01(n) * 2 - 1 })
          else if (ctl === 'lines') V('sstv', { lineHz: 1 + clamp01(n) * 59, sync: false })
          else if (ctl === 'sync') V('sstv', { sync: n >= 0.5 })
          else if (ctl === 'transpose') V('sstv', { dev: 0.25 + clamp01(n) * 1.75 })
          else if (ctl === 'tick') V('sstv', { syncLev: clamp01(n) })
          return
        case 'filter':
          if (ctl === 'on') V('filter', { on: n >= 0.5 })
          else if (ctl === 'gain') V('filter', { gain: clamp01(n) })
          else if (ctl === 'pan') V('filter', { pan: clamp01(n) * 2 - 1 })
          else if (ctl === 'sweep') V('filter', { sweepOn: n >= 0.5 })
          else if (ctl === 'rate') V('filter', { sweepHz: 0.02 * Math.pow(4 / 0.02, clamp01(n)) })
          else if (ctl === 'x') probe('filterX')
          else if (ctl === 'resonance') V('filter', { q: clamp01(n) })
          else if (ctl === 'noise') V('filter', { noise: clamp01(n) })
          else if (ctl === 'loop') V('filter', { loop: clamp01(n) })
          else if (ctl === 'contrast') V('filter', { gamma: 0.5 + clamp01(n) * 3.5 })
          else if (ctl === 'linein') V('filter', { lineIn: n >= 0.5 })
          else if (ctl === 'linefrom') { const f = enumFrom(args, ['input', 'layer'] as const); if (f) V('filter', { lineFrom: f }) }
          else if (ctl === 'path') V('filter', { path: idx(0, 3) })
          else if (ctl === 'breathe' || ctl === 'pace') V('filter', { pace: clamp01(n) * 0.95 })
          else if (ctl === 'quantize') V('filter', { quantize: n >= 0.5 })
          return
        case 'chord':
          if (ctl === 'on') V('chord', { on: n >= 0.5 })
          else if (ctl === 'gain') V('chord', { gain: clamp01(n) })
          else if (ctl === 'pan') V('chord', { pan: clamp01(n) * 2 - 1 })
          else if (ctl === 'voices') V('chord', { voices: idx(2, 16) })
          else if (ctl === 'swell' || ctl === 'attack') V('chord', { attack: 0.02 + clamp01(n) * 2.98 })
          else if (ctl === 'fade' || ctl === 'release') V('chord', { release: 0.05 + clamp01(n) * 5.95 })
          else if (ctl === 'contrast') V('chord', { gamma: 0.5 + clamp01(n) * 3.5 })
          else if (ctl === 'tone') V('chord', { tone: clamp01(n) })
          else if (ctl === 'spread') V('chord', { spread: clamp01(n) })
          else if (ctl === 'waves') V('chord', { waves: clamp01(n) })
          else if (ctl === 'wavesrate') V('chord', { wavesRate: clamp01(n) })
          else if (ctl === 'wavessync') V('chord', { wavesSync: idx(0, 3) })
          else if (ctl === 'noise') V('chord', { noise: clamp01(n) })
          else if (ctl === 'air') V('chord', { air: clamp01(n) })
          return
        // the Assemblage voice takes the Collage's controls, + accent and tape
        case 'collage':
        case 'assemblage': {
          const fv = g as 'collage' | 'assemblage'
          if (fv === 'assemblage' && ctl === 'accent') { V('assemblage', { accent: clamp01(n) }); return }
          if (fv === 'assemblage' && ctl === 'look') { V('assemblage', { look: clamp01(n) }); return }
          if (fv === 'assemblage' && ctl === 'tape') { V('assemblage', { tape: n >= 0.5 }); return }
          if (ctl === 'on') V(fv, { on: n >= 0.5 })
          else if (ctl === 'gain') V(fv, { gain: clamp01(n) })
          else if (ctl === 'pan') V(fv, { pan: clamp01(n) * 2 - 1 })
          else if (ctl === 'resonance' || ctl === 'reso') V(fv, { reso: clamp01(n) })
          else if (ctl === 'ring') V(fv, { ring: clamp01(n) })
          else if (ctl === 'harmonics' || ctl === 'bright') V(fv, { bright: clamp01(n) })
          else if (ctl === 'width') V(fv, { width: clamp01(n) })
          // the films in : level, high-pass, low-pass, and how hard they drive the Ring bank
          else if (ctl === 'input') V(fv, { inGain: -24 + clamp01(n) * 36 })
          else if (ctl === 'hp') V(fv, { hp: Math.round(20 * Math.pow(50, clamp01(n))) })
          else if (ctl === 'lp') V(fv, { lp: Math.round(1000 * Math.pow(20, clamp01(n))) })
          else if (ctl === 'ringin') V(fv, { ringIn: -24 + clamp01(n) * 36 })
          else if (ctl === 'comp') V(fv, { comp: clamp01(n) })
          // a filter's slope : 12 or 24 (an int as it is; a float, >= 0.5 = 24)
          else if (ctl === 'hpslope' || ctl === 'lpslope') {
            const v = args[0]?.type === 'i' ? (n >= 18 ? 24 : 12) : n >= 0.5 ? 24 : 12
            V(fv, ctl === 'hpslope' ? { hpSlope: v } : { lpSlope: v })
          }
          // the Ring bank
          else if (ctl === 'bank' || ctl === 'wet') V(fv, { bank: clamp01(n) })
          else if (ctl === 'send') V(fv, { bankSend: n >= 0.5 })
          else if (ctl === 'decay') V(fv, { decay: clamp01(n) })
          else if (ctl === 'choke') V(fv, { choke: n >= 0.5 })
          else if (ctl === 'cutoff') V(fv, { cutoff: clamp01(n) })
          else if (ctl === 'peak') V(fv, { peak: clamp01(n) })
          else if (ctl === 'slope') V(fv, { slope: clamp01(n) })
          else if (ctl === 'tone') V(fv, { tone: clamp01(n) * 2 - 1 })
          else if (ctl === 'tilt') V(fv, { tilt: clamp01(n) * 2 - 1 })
          else if (ctl === 'waves') V(fv, { waves: clamp01(n) })
          else if (ctl === 'wavesrate') V(fv, { wavesRate: clamp01(n) })
          else if (ctl === 'wavessync') V(fv, { wavesSync: idx(0, 3) })
          else if (ctl === 'noise') V(fv, { noise: clamp01(n) })
          else if (ctl === 'noiserate') V(fv, { noiseRate: clamp01(n) })
          else if (ctl === 'noisesync') V(fv, { noiseSync: idx(0, 3) })
          else if (ctl === 'detune') V(fv, { detune: clamp01(n) })
          else if (ctl === 'voicing') V(fv, { voicing: idx(0, 4) })
          return
        }
        // /opsia/sonify/synth/* : the Synth (the moving things play it). The
        // usual conventions; an enum takes its name, its index (int) or 0..1;
        // a patchbay row is /patch/<destination>/source and /depth (0..1 :
        // -1..+1, 0.5 the middle).
        case 'synth': {
          const sy = normalizeSynth(c.synth)
          const S = (p: Partial<SynthCfg>): void => V('synth', p)
          const pickOf = <T extends string>(list: readonly T[]): T | null => {
            const a0 = args[0]
            if (typeof a0?.value === 'string') { const v = a0.value.trim().toLowerCase() as T; return list.includes(v) ? v : null }
            return list[idx(0, list.length - 1)] ?? null
          }
          if (ctl === 'on') S({ on: n >= 0.5 })
          else if (ctl === 'gain') S({ gain: clamp01(n) })
          else if (ctl === 'pan') S({ pan: clamp01(n) * 2 - 1 })
          else if (ctl === 'engine') { const v = pickOf(SYNTH_ENGINES); if (v) S({ engine: v }) }
          else if (ctl === 'voices') { const v = pickOf(SYNTH_VOICE_MODES); if (v) S({ voices: v }) }
          else if (ctl === 'filter') { const v = pickOf(SYNTH_FILTERS); if (v) S({ filter: v }) }
          else if (ctl === 'mode') { const v = pickOf(SYNTH_MODES); if (v) S({ mode: v }) }
          else if (ctl === 'grid') { const v = pickOf(SYNTH_GRIDS); if (v) S({ grid: v }) }
          else if (ctl === 'chorus') { const v = pickOf(['off', 'i', 'ii'] as const); if (v) S({ chorus: (['off', 'i', 'ii'] as const).indexOf(v) as 0 | 1 | 2 }) }
          else if (ctl === 'bars') S({ bars: ([1, 2, 4] as const)[idx(0, 2)] })
          else if (ctl === 'slide') S({ slide: n >= 0.5 })
          else if (ctl === 'envamt') S({ envAmt: clamp01(n) * 2 - 1 })
          else if (ctl === 'preset') {
            // a factory sound by name or 1-based number : the sound only (the
            // read, the patchbay and the voice's gain / pan stay), its name shown
            // in the Sound menu
            const a0 = args[0]
            const p = typeof a0?.value === 'string'
              ? SYNTH_PATCHES.find((x) => x.name.toLowerCase() === String(a0.value).trim().toLowerCase())
              : SYNTH_PATCHES[Math.round(n) - 1]
            if (p) S(synthFromPatch(p))
          }
          else if (ctl === 'patch') {
            const di = (SYNTH_DESTS as readonly string[]).indexOf(segs[4] ?? '')
            if (di < 0) return
            const row = sy.patch[di]
            let next = row
            if (segs[5] === 'source') { const v = pickOf(SYNTH_SRCS); if (v) next = { ...row, src: v } }
            else if (segs[5] === 'depth') next = { ...row, depth: clamp01(n) * 2 - 1 }
            if (next !== row) S({ patch: sy.patch.map((r, i) => (i === di ? next : r)) })
          }
          else if ((['timbre', 'harmonics', 'morph', 'cutoff', 'reso', 'drive', 'hpf', 'fmode', 'attack', 'decay', 'sustain', 'release', 'glide', 'drift', 'level', 'sens', 'picture'] as const).includes(ctl as 'timbre')) {
            S({ [ctl]: clamp01(n) } as Partial<SynthCfg>)
          }
          else if (ctl === 'resonance') S({ reso: clamp01(n) })
          return
        }
        case 'fx':
          // shared reverb / delay tail
          if (ctl === 'send') V('fx', { send: clamp01(n) })
          else if (ctl === 'delaytime' || ctl === 'dlytime') V('fx', { dlyTime: 0.02 * Math.pow(2 / 0.02, clamp01(n)) })
          else if (ctl === 'delayfb' || ctl === 'feedback') V('fx', { dlyFb: clamp01(n) * 0.95 })
          else if (ctl === 'delaytone') V('fx', { dlyTone: clamp01(n) })
          else if (ctl === 'delaymix') V('fx', { dlyMix: clamp01(n) })
          else if (ctl === 'delaymode') V('fx', { dlyMode: idx(0, 2) })
          else if (ctl === 'reverbmode' || ctl === 'rvmode') V('fx', { rvMode: n >= 0.5 ? 1 : 0 })
          else if (ctl === 'reverbmix' || ctl === 'rvmix') V('fx', { rvMix: clamp01(n) })
          else if (ctl === 'size') V('fx', { rvSize: clamp01(n) })
          else if (ctl === 'decay') V('fx', { rvDecay: clamp01(n) })
          else if (ctl === 'damp') V('fx', { rvDamp: clamp01(n) })
          else if (ctl === 'predelay') V('fx', { rvPre: clamp01(n) * 200 })
          else if (ctl === 'shimmer' || ctl === 'mod') V('fx', { rvMod: clamp01(n) * 40 })
          else if (ctl === 'modrate') V('fx', { rvModRate: 0.01 + clamp01(n) * 7.99 })
          else if (ctl === 'width') V('fx', { rvWidth: clamp01(n) })
          else if (ctl === 'locut') V('fx', { rvLocut: 20 * Math.pow(100, clamp01(n)) })
          else if (ctl === 'freeze') V('fx', { rvFreeze: n >= 0.5 })
          else if (ctl === 'diffusion') V('fx', { rvDiff: clamp01(n) })
          else if (ctl === 'lowdamp') V('fx', { rvLowDamp: clamp01(n) })
          else if (ctl === 'crossover') V('fx', { rvCross: clamp01(n) })
          else if (ctl === 'lowmult') V('fx', { rvLowMult: 0.05 + clamp01(n) * 3.95 })
          else if (ctl === 'highmult') V('fx', { rvHighMult: 0.05 + clamp01(n) * 3.95 })
          return
      }
      return
    }
    // A Body rule on or off, by its place in the Body page's list (1-based) :
    //   /opsia/body/rule/{n}/active   >= 0.5 on, below off (float, int or bool)
    //   /opsia/body/rule/{n}/toggle   trigger : on, or off when it is on
    case 'body': {
      if (segs[2] !== 'rule') return
      const r = st.bodyControl.rules[parseInt(segs[3], 10) - 1]
      if (!r) return // validate BEFORE rising() so unknown addresses can't grow the edge map
      if (segs[4] === 'active') st.setBodyRuleActive(r.id, n >= 0.5, 'osc')
      else if (segs[4] === 'toggle' && rising(address, n)) st.setBodyRuleActive(r.id, 'toggle', 'osc')
      return
    }

    case 'scene': {
      const idx = segs[2] !== undefined ? parseInt(segs[2], 10) - 1 : Math.round(n) - 1
      if (idx < 0) return
      const sc = st.scenes[idx]
      if (!sc) return // validate BEFORE rising() so unknown addresses can't grow the edge map
      // A dedicated /scene/{n} address is a trigger : fire on the rising edge.
      if (segs[2] !== undefined && !rising(address, n)) return
      st.recallScene(sc.id)
      return
    }

    case 'randomize': {
      const scope = segs[2] ?? 'all'
      const valid = [
        'all',
        'sources',
        'sourceparams',
        'sourcefx',
        'sourcefxonly',
        'layerfxonly',
        'layer',
        'master',
        'finishing',
        'modulators'
      ]
      // The randomizes that are not scopes of the Transport's dice : MIDI Learn's
      // own triggers, so OSC, dataflou and MIDI fire exactly the same action.
      const other: Record<string, string> = {
        masterparams: 'rand:master',
        macro: 'rand:meta',
        meta: 'rand:meta', // the Macro knobs' old name
        inspector: 'rand:inspector',
        sonify: 'rand:sonify',
        resolume: 'rand:resolume',
        background: 'rand:bg'
      }
      if (other[scope]) {
        if (rising(address, n)) fireTrigger(other[scope])
        return
      }
      if (!valid.includes(scope)) return // ignore unknown scopes (don't track their edge)
      if (!rising(address, n)) return
      st.bumpRandPulse() // the Randomize button blinks however it was fired
      // at the Transport's intensity, like the dice and MIDI (and timed to Morph
      // as its button is : diceTimed.ts)
      fireRandomizeScope(scope as RandomizeScope, randIntensity())
      return
    }

    case 'audiolayer': {
      // The Audio Layer : /opsia/audiolayer/{volume|mix|mute} and
      // /opsia/audiolayer/{A|B}/{ctl}. Volumes are gains (0..2, 1 = as it
      // comes), pan -1..1, the rest the video transport's conventions.
      const al = st.audioLayer
      const a = segs[2]
      if (a === 'volume') { st.patchAudioLayer({ volume: Math.max(0, Math.min(2, n)) }); return }
      if (a === 'mix') { st.patchAudioLayer({ mix: clamp01(n) }); return }
      if (a === 'mute') { st.patchAudioLayer({ mute: n >= 0.5 }); return }
      if (a === 'play') {
        // a start on the rising edge only (a held 1, a fader streaming over 0.5,
        // restarted both files every message); under 0.5 pauses, on the change
        const was = edge.get(address)
        if (rising(address, n)) st.playAudioLayer(true)
        else if (n < 0.5 && was !== false) st.playAudioLayer(false)
        return
      }
      if (a !== 'A' && a !== 'B') return
      const sl = a
      const x = al[sl]
      if (!x) return
      switch (segs[3]) {
        case 'volume': st.patchAudioLayerSlot(sl, { volume: Math.max(0, Math.min(2, n)) }); return
        case 'pan': st.patchAudioLayerSlot(sl, { pan: Math.max(-1, Math.min(1, n)) }); return
        case 'mute': st.patchAudioLayerSlot(sl, { mute: n >= 0.5 }); return
      }
      if (x.kind !== 'file') return
      switch (segs[3]) {
        case 'play': st.patchAudioLayerSlot(sl, { videoPlaying: n >= 0.5 }); return
        case 'loop': st.patchAudioLayerSlot(sl, { videoLoop: n >= 0.5 }); return
        case 'ignoreglobal': st.patchAudioLayerSlot(sl, { ignoreGlobalSpeed: n >= 0.5 }); return
        case 'keeppitch': st.patchAudioLayerSlot(sl, { keepPitch: n >= 0.5 }); return
        case 'speed': st.patchAudioLayerSlot(sl, { videoSpeed: VSMIN * Math.pow(VSMAX / VSMIN, clamp01(n)) }); return
        case 'position': videoSeekRequests.set(videoKey(AUDIO_LAYER, sl), clamp01(n)); return
        case 'in': st.patchAudioLayerSlot(sl, { videoIn: Math.min(clamp01(n), (x.videoOut ?? 1) - 0.01) }); return
        case 'out': st.patchAudioLayerSlot(sl, { videoOut: Math.max(clamp01(n), (x.videoIn ?? 0) + 0.01) }); return
      }
      return
    }

    case 'space': {
      // Space : where Sonify's voices sit in the room (shared/spatial.ts)
      const a = segs[2]
      if (a === 'mode') {
        const m = enumFrom(args, ['stereo', 'speakers', 'objects'] as readonly SpaceMode[])
        if (m) st.setSpace({ mode: m })
        return
      }
      if (a === 'turn') { st.setSpace({ rotate: -180 + clamp01(n) * 360 }); return }
      if (a === 'glide') { st.setSpace({ glide: clamp01(n) * 2 }); return }
      if (a === 'mirror') { st.setSpace({ mirror: n >= 0.5 }); return }
      if (a === 'headphones') { st.setSpace({ preview: n >= 0.5 }); return }
      if (a === 'pieces') {
        st.setSpace({ pieces: args[0]?.type === 'i' ? Math.round(n) : Math.round(clamp01(n) * SPACE_PIECES) })
        return
      }
      if ((SPACE_VOICES as readonly string[]).includes(a)) {
        const voice = a as SpaceVoice
        const f = segs[3]
        if (f === 'follow') { st.setSpaceVoice(voice, { follow: n >= 0.5 }); return }
        if (f === 'path') {
          // its trajectory
          const t = st.space.voices[voice].traj ?? defaultTrajectory()
          const vi = SPACE_VOICES.indexOf(voice)
          const sub = segs[4]
          if (!sub) {
            const s = enumFrom(args, TRAJ_SHAPES)
            if (s && (s !== 'drawn' || t.path.length >= 4)) { st.setSpaceVoice(voice, { traj: { ...t, shape: s } }); spaceEngine.restartTrajectory(vi) }
          } else if (sub === 'run') spaceEngine.restartTrajectory(vi)
          else if (sub === 'ccw' || sub === 'beats' || sub === 'back') st.setSpaceVoice(voice, { traj: { ...t, [sub]: n >= 0.5 } })
          else if (sub === 'height') { const e = enumFrom(args, TRAJ_ELS); if (e) st.setSpaceVoice(voice, { traj: { ...t, el: e } }) }
          else if (sub === 'time') st.setSpaceVoice(voice, { traj: { ...t, dur: 1 + clamp01(n) * 119 } })
          return
        }
        if ((SPACE_FIELDS as string[]).includes(f)) {
          const r = SPACE_FIELD_RANGE[f as SpaceField]
          st.setSpaceVoice(voice, placePatch(f as SpaceField, r.min + clamp01(n) * (r.max - r.min)))
        }
      }
      return
    }

    case 'output': {
      // The output transform : the whole frame moved as one picture.
      const ctl = segs[2]
      const sliders: Record<string, OutXformField> = {
        x: 'offsetX', y: 'offsetY', scale: 'scale', rotate: 'rotate', spin: 'spin', feather: 'feather', slide: 'slide', glide: 'glide'
      }
      const f = sliders[ctl]
      if (f) {
        const r = OUTX_MOD_RANGE[f]
        st.setOutXform({ [f]: r.min + clamp01(n) * (r.max - r.min) })
        return
      }
      if (ctl === 'flipx') { st.setOutXform({ flipX: n >= 0.5 }); return }
      if (ctl === 'flipy') { st.setOutXform({ flipY: n >= 0.5 }); return }
      if (ctl === 'edge') {
        const e = enumFrom(args, OUT_EDGES)
        if (e) st.setOutXform({ edge: e })
        return
      }
      if (ctl === 'reset') { if (rising(address, n)) st.resetOutXform(); return }
      return
    }

    case 'vary': {
      // The Transport's Vary : a variant of the whole scene at its spread (rising
      // edge, so a held value fires once).
      if (segs[2] !== undefined || !rising(address, n)) return
      fireVariation()
      return
    }

    case 'mod': {
      // A modulator slot's controller input played straight in, no learning
      // (Pandore, dataFLOU) : /opsia/mod/<n>/in f, the Controller type's, and
      // /opsia/mod/<n>/take f, a takeover; /…/note f plays a note (its
      // velocity 0..1, 0 = off) as the input's envelope.
      const mi = parseInt(segs[2] ?? '', 10) - 1
      const which = segs[3]
      if (!(mi >= 0 && mi < 8) || (which !== 'in' && which !== 'take')) return
      const key = `${which}:${mi}`
      if (segs[4] === 'note') controlBus.note(key, n > 0, n)
      else controlBus.set(key, n)
      return
    }

    case 'lights': {
      // The Lights page : /opsia/lights/master · speed (0..1 : ×0..4) · black (a
      // value, or none to turn it over) · on · scene (its number, or its name) ·
      // save (a light scene of what shows now) · show (a show's name or id) ·
      // fade (0..1 : 0..20 s) · group/<its number or name> (its fader, 0..1) ·
      // go · back (the light cues) · cues (following on, a value or none to turn it over).
      const k = segs[2]
      if (k === 'master') st.setLightsMaster({ brightness: Math.max(0, Math.min(1, n)) })
      else if (k === 'speed') st.setLightsMaster({ speed: Math.max(0, Math.min(1, n)) * 4 })
      else if (k === 'brightness') st.setLightsMaster({ gain: Math.max(0, Math.min(1, n)) * 2 })
      else if (k === 'saturation') st.setLightsMaster({ saturation: Math.max(0, Math.min(1, n)) * 2 })
      else if (k === 'contrast') st.setLightsMaster({ contrast: Math.max(0, Math.min(1, n)) * 2 })
      else if (k === 'fade') st.setLightsMaster({ fadeSec: Math.max(0, Math.min(1, n)) * 20 })
      else if (k === 'blacktime') st.setLightsMaster({ blackSec: Math.max(0, Math.min(1, n)) * 20 })
      else if (k === 'black') st.setLightsBlack(args.length ? n >= 0.5 : !st.lightsBlack)
      else if (k === 'on') st.setLightRig({ on: args.length ? n >= 0.5 : !st.lightRig.on })
      // (triggers : a button sending 1 then 0 fires once)
      else if (k === 'save') { if (!args.length || rising(address, n)) st.saveLightScene() }
      else if (k === 'go') { if (!args.length || rising(address, n)) st.goLightCue(1) }
      else if (k === 'back') { if (!args.length || rising(address, n)) st.goLightCue(-1) }
      else if (k === 'cues') st.setLightCueRun(args.length ? n >= 0.5 : !st.lightCueRun)
      else if (k === 'scene') {
        const s = firstStr(args)
        const list = st.lightsSession.scenes
        const sc = s ? list.find((x) => x.name.toLowerCase() === s.trim().toLowerCase()) : list[Math.round(n) - 1]
        if (sc) st.recallLightScene(sc.id)
      } else if (k === 'group') {
        const raw = segs[3] ?? ''
        let key = raw
        try { key = decodeURIComponent(raw) } catch { /* a stray % : as typed */ }
        key = key.trim().toLowerCase()
        const list = st.lightRig.groups
        const g = /^\d+$/.test(key) ? list[Number(key) - 1] : list.find((x) => x.name.toLowerCase() === key || x.name.toLowerCase().replace(/\s+/g, '-') === key)
        if (g && args.length) st.setLightGroupLevel(g.id, Math.max(0, Math.min(1, n)))
      } else if (k === 'show') {
        const s = (firstStr(args) ?? '').trim().toLowerCase()
        const sh = LIGHT_SHOWS.find((x) => x.id === s || x.name.toLowerCase() === s)
        if (sh) st.applyLightShow(sh.id)
      }
      return
    }

    case 'complex': {
      // Complex Output : /opsia/complex/live (a value, or none to turn it over) ·
      // screen/<number or name>/brightness (0..1 : 0..2) · on ·
      // screen/<..>/slice/<number on that screen, or name>/opacity · on ·
      // slice/<its number in the whole setup, or name>/opacity · on
      const k = segs[2]
      if (k === 'live') { st.setComplexLive(args.length ? n >= 0.5 : !st.complexLive); return }
      const named = <T extends { name: string }>(list: T[], raw: string | undefined): T | undefined => {
        let key = raw ?? ''
        try { key = decodeURIComponent(key) } catch { /* a stray % : as typed */ }
        key = key.trim().toLowerCase()
        return /^\d+$/.test(key) ? list[Number(key) - 1] : list.find((x) => x.name.toLowerCase() === key || x.name.toLowerCase().replace(/\s+/g, '-') === key)
      }
      const put = (who: string, field: CxModField, now: boolean): void => {
        if (field === 'on') st.setComplexValue(who, 'on', args.length ? (n >= 0.5 ? 1 : 0) : now ? 0 : 1)
        else if (args.length) st.setComplexValue(who, field, Math.max(0, Math.min(1, n)) * CX_MOD_RANGE[field].max)
      }
      const screens = st.complexOut.screens
      if (k === 'screen') {
        const sc = named(screens, segs[3])
        if (!sc) return
        if (segs[4] === 'brightness' || segs[4] === 'on') put(sc.id, segs[4], sc.on)
        else if (segs[4] === 'slice') {
          const l = named(sc.slices, segs[5])
          if (l && (segs[6] === 'opacity' || segs[6] === 'on')) put(l.id, segs[6], l.on)
        }
      } else if (k === 'slice') {
        const l = named(screens.flatMap((s) => s.slices), segs[3])
        if (l && (segs[4] === 'opacity' || segs[4] === 'on')) put(l.id, segs[4], l.on)
      }
      return
    }

    case 'cue': {
      // The cue (cue.ts) : the fader, which scene is on it, TAKE, step
      const f = segs[2]
      if (f === 'mix') st.setCueMix(clamp01(n))
      else if (f === 'scene') {
        const i = Math.round(n) - 1
        if (i < 0) st.armCue(null)
        else if (st.scenes[i]) st.armCue(st.scenes[i].id)
      } else if ((f === 'take' || f === 'next' || f === 'prev') && rising(address, n)) {
        if (f === 'take') st.takeCue()
        else stepCue(f === 'next' ? 1 : -1)
      }
      return
    }

    case 'transition': {
      // The scene transition (shared/transition.ts) : what the next scene recall,
      // New, Generate or session hands over through, over the Morph time.
      const ctl = segs[2]
      if (ctl === undefined) {
        const k = enumFrom(args, TRANSITION_KINDS)
        if (k) st.setTransition({ kind: k })
      } else if (ctl === 'angle') st.setTransition({ angle: Math.round(-180 + clamp01(n) * 360) })
      else if (ctl === 'soft') st.setTransition({ soft: clamp01(n) })
      else if (ctl === 'rough') st.setTransition({ rough: clamp01(n) })
      else if (ctl === 'inward') st.setTransition({ inward: n >= 0.5 })
      else if (ctl === 'pattern') {
        const p = enumFrom(args, TRANSITION_PATTERNS)
        if (p) st.setTransition({ pattern: p })
      } else if (ctl === 'preset') {
        const a = args[0]
        const p = a && typeof a.value === 'string'
          ? TRANSITION_PRESETS.find((x) => x.name.toLowerCase() === String(a.value).trim().toLowerCase())
          : TRANSITION_PRESETS[Math.round(n) - 1]
        if (p) st.setTransition({ ...p.t })
      }
      return
    }

    case 'launch': {
      // Launch on the beat : what a recall waits for
      if (segs[2] !== 'quantize') return
      const q = enumFrom(args, LAUNCH_QS)
      if (q) st.setLaunchQ(q)
      return
    }

    case 'pin': {
      // Persistent from outside (pinAddress.ts) : /opsia/pin/<what> 1 keeps it
      // through scenes, the dice and Generate, 0 lets it go, no value turns it
      // over; /opsia/pin/key <key> [0|1] any pin by its key; /opsia/pin/clear
      // lets every one go (a rising edge).
      if (segs[2] === 'clear') {
        if (rising(address, n)) st.clearPins()
        return
      }
      let key: string | null
      let vals = args
      if (segs[2] === 'key') {
        key = firstStr(args)
        vals = args.filter((a) => typeof a?.value !== 'string')
      } else key = pinKeyFromPath(segs.slice(2), st.composition)
      if (!key) return
      const v = vals.length ? (typeof vals[0]?.value === 'number' ? vals[0].value : vals[0]?.value === true ? 1 : 0) : NaN
      setPinned(key, Number.isFinite(v) ? v >= 0.5 : 'toggle')
      return
    }

    case 'black': {
      // Black : the whole show to black over the Morph time (>= 0.5) or back. A
      // value, not a trigger : a controller's toggle stays in step with it (a
      // message with no value turns it over).
      st.setBlack(args.length ? n >= 0.5 : 'toggle')
      return
    }

    case 'panic': {
      // The remote panic flush : drop every self-feeding buffer (same as key 0 /
      // the ⚡ Flush button). A rising-edge trigger, so a held value fires once.
      if (!rising(address, n)) return
      firePanic()
      return
    }

    case 'touch': {
      // Touch and Ripple, every one in the composition : `/opsia/touch x y [s]` a tap
      // at (x, y) (0..1, y up : a shockwave, a stone in the water; s the strength,
      // 1 = the effect's own), `/opsia/touch/hold x y` a finger held there (it
      // drags, swirls, wades as it moves; it lets go 3 s after the last one :
      // touchInput.HOLD_TIMEOUT_MS), `/opsia/touch/up` lets it go.
      const v = oscNums(args)
      if (segs[2] === 'up') { touchBus.release(); return }
      if (segs[2] === 'hold') {
        if (v.length >= 2 && Number.isFinite(v[0]) && Number.isFinite(v[1])) touchBus.holdAt(v[0], v[1])
        else if (v.length === 1 && !(v[0] >= 0.5)) touchBus.release()
        return
      }
      if (segs[2] === undefined && v.length >= 2 && Number.isFinite(v[0]) && Number.isFinite(v[1])) touchBus.tap(v[0], v[1], Number.isFinite(v[2]) ? v[2] : 1)
      return
    }
    case 'surface': {
      // The Metasurface cursor (Pandore's Trill Square plays it). `/opsia/surface x y`
      // are two 0..1 floats on the plane, and sending them turns the surface ON;
      // `/opsia/surface/active {0|1}` toggles it explicitly.
      if (segs[2] === 'active') {
        st.setSurfaceActive(n >= 0.5)
        return
      }
      // Draw sequencer transport (auto-trace the drawn path).
      if (segs[2] === 'play') {
        st.setSurfacePlay(n >= 0.5)
        return
      }
      if (segs[2] === 'time') {
        // Seconds if it looks like a small number, else milliseconds.
        st.setSurfaceTimeMs(n <= 120 ? n * 1000 : n)
        return
      }
      if (segs[2] === 'jump') {
        // 0..1 fraction (OSC norm) → percent.
        st.setSurfaceJump(n <= 1 ? n * 100 : n)
        return
      }
      if (segs[2] === 'wiggle') {
        st.setSurfaceWiggle(n <= 1 ? n * 100 : n)
        return
      }
      if (segs[2] === 'loop') {
        st.setSurfaceClosed(n >= 0.5)
        return
      }
      if (segs[2] === 'way') {
        st.setSurfaceWay(n >= 1.5 ? 'pingpong' : n >= 0.5 ? 'backward' : 'forward')
        return
      }
      const xa = args[0]
      const ya = args[1]
      const gx = xa && typeof xa.value === 'number' ? xa.value : n
      const gy = ya && typeof ya.value === 'number' ? ya.value : gx
      st.setSurfaceXY(clamp01(gx), clamp01(gy))
      if (!st.surface.active) st.setSurfaceActive(true)
      return
    }

    default:
      return
  }
}

/** Play one /opsia address as if it came in over OSC (the dataflou bridge). */
export function routeOsc(address: string, args: Args): void {
  try {
    route(address, args)
  } catch {
    // an unmapped or malformed message must never break the caller
  }
}

/** Subscribe to inbound OSC and apply it (and keep the OSCQuery tree in step
 *  with the structure). Returns an unsubscribe fn. */
export function initOscInput(): () => void {
  const off = window.api.onOscReceived((batch) => {
    const muted = useStore.getState().oscMuted
    for (const m of batch) {
      // a muted sender (the connections view) : seen there, never played
      if (muted.length && (muted.includes(`${m.host ?? '?'}:${m.port}`) || muted.includes(m.host ?? '?'))) continue
      try {
        route(m.address, m.args, m.host)
      } catch {
        // One malformed/unmapped message must never break the rest of the batch.
      }
    }
  })
  const offShape = watchOscQueryShape()
  oscLearn.start()
  return () => {
    off()
    offShape()
    oscLearn.stop()
  }
}

/** Push (start=true) or clear (start=false) the listener + OSCQuery for the
 *  current store config, then reflect the result back into the store. */
export async function applyOscListen(): Promise<void> {
  const st = useStore.getState()
  try {
    const res = await window.api.oscListen(st.oscPort, st.oscEnabled, st.oscMulticast)
    st.setOscConfig({ listening: res.listening, addresses: res.addresses })
    st.setOscMulticastStatus(res.multicast ?? null)
    if (res.listening) publishOscQuery()
  } catch {
    st.setOscConfig({ listening: false })
  }
}

/** Normalize a shader input's stored raw value back to the 0..1 the OSC layer
 *  speaks (inverse of resolveInputValue) : for advertisement + outbound feedback. */
function inputNorm(shaderId: string, name: string, raw: number | number[] | undefined): number {
  const d = inputsForShader(shaderId).find((x) => x.name === name)
  if (!d) return 0
  const v = typeof raw === 'number' ? raw : Array.isArray(raw) ? Number(raw[0]) : 0
  if (d.type === 'float') {
    const min = typeof d.min === 'number' ? d.min : 0
    const max = typeof d.max === 'number' ? d.max : 1
    return max > min ? clamp01((v - min) / (max - min)) : 0
  }
  if (d.type === 'long') {
    const vals = d.values ?? []
    const i = vals.indexOf(v)
    return vals.length > 1 ? Math.max(0, i) / (vals.length - 1) : 0
  }
  if (d.type === 'bool' || d.type === 'event') return v >= 0.5 ? 1 : 0
  return clamp01(v)
}

// One advertised / streamable control. `stream:false` marks inbound-only sensors
// (audio) and pure triggers (seq/skip) that outbound feedback must NOT echo.
interface Leaf {
  path: string
  min: number
  max: number
  value: number
  desc: string
  stream: boolean
  int?: boolean // an index : advertised and sent as an OSC int, read raw
  // An older name of the same control, never advertised : outbound feedback
  // sends it too, and the Resolume mapper's rows still read it (a controller
  // laid out on /opsia/meta/{n} keeps its feedback).
  alias?: string
}

/** Enumerate every OSC-addressable control with its CURRENT value. Shared by
 *  OSCQuery advertisement (structure) and outbound feedback (diff-and-send), so
 *  the two can never drift apart. */
function enumerateLeaves(): Leaf[] {
  const st = useStore.getState()
  const out: Leaf[] = []
  const add = (path: string, min: number, max: number, value: number, desc: string, stream = true): void => {
    out.push({ path, min, max, value, desc, stream })
  }
  // An index (root octave, a path, a voice count...) : its raw range, as an int.
  // Advertised as a float, a client following the advertisement sent 4.0 for
  // octave 4, which the inbound side read as 0..1 normalized (octave 6).
  const addI = (path: string, min: number, max: number, value: number, desc: string): void => {
    out.push({ path, min, max, value: Math.round(value), desc, stream: true, int: true })
  }
  const fxVal = (sid: string, name: string): number => {
    const inst = st.composition.master.find((f) => f.shaderId === sid)
    return inputNorm(sid, name, inst?.inputs?.[name])
  }
  for (let n = 1; n <= 4; n++) {
    const l = st.composition.layers[n - 1]
    add(`/opsia/layer${n}/opacity`, 0, 1, l?.opacity ?? 1, 'Layer opacity')
    add(`/opsia/layer${n}/speed`, 0, 1, (l?.speed ?? 1) / 20, 'Layer speed (0..1 → 0..20×)')
    add(`/opsia/layer${n}/mix`, 0, 1, l?.sourceMix ?? 0.5, 'A/B source mix')
    add(`/opsia/layer${n}/harmony`, 0, 1, ((l?.harmony ?? 0) + 1) / 2, 'A/B harmony : 0 B matched to A, 0.5 untouched, 1 B on A\'s complement')
    add(`/opsia/layer${n}/trail`, 0, 1, l?.feedbackAmount ?? 0, 'Feedback trail amount')
    const bi = Math.max(0, BLEND_MODES.indexOf(l?.blend ?? 'normal'))
    add(`/opsia/layer${n}/blend`, 0, 1, bi / (BLEND_MODES.length - 1), 'Layer blend mode (index)')
    const si = Math.max(0, BLEND_MODES.indexOf(l?.sourceBlend ?? 'normal'))
    add(`/opsia/layer${n}/sourceblend`, 0, 1, si / (BLEND_MODES.length - 1), 'A/B blend mode (index)')
    add(`/opsia/layer${n}/mute`, 0, 1, l?.mute ? 1 : 0, 'Mute (>= 0.5)')
    add(`/opsia/layer${n}/solo`, 0, 1, l?.solo ? 1 : 0, 'Solo (>= 0.5)')
    add(`/opsia/layer${n}/feedback`, 0, 1, l?.feedback ? 1 : 0, 'Feedback on (>= 0.5)')
    const lbi = Math.max(0, LOOP_BLENDS.indexOf(l?.loopBlend ?? 'mix'))
    add(`/opsia/layer${n}/loopblend`, 0, 1, lbi / (LOOP_BLENDS.length - 1), 'How the returning picture meets the new frame (index: mix·add·screen·lighten·darken·multiply·difference·xor·key)')
    add(`/opsia/layer${n}/loopdelay`, 0, 1, Math.sqrt(Math.min(LOOP_DELAY_MAX_MS, l?.loopDelay ?? 0) / LOOP_DELAY_MAX_MS), 'The loop\'s delay (0..1 squared over 0..4000 ms; a number above 1 is milliseconds)')
    const lsi = Math.max(0, LOOP_SYNCS.indexOf(l?.loopSync ?? 0))
    add(`/opsia/layer${n}/loopsync`, 0, 1, lsi / (LOOP_SYNCS.length - 1), 'The loop\'s delay in beats (index: free·1/16·1/8·1/4·1/2·1 bar)')
    add(`/opsia/layer${n}/vary`, 0, 1, 0, 'Vary this layer : a variant at its own amount (trigger)', false)
    add(`/opsia/layer${n}/randomblend`, 0, 1, 0, 'A random blend mode its picture can carry over the layers below (trigger, like the blend dice on its strip)', false)
    const cm = Math.max(0, COUPLING_MODES.indexOf(l?.coupling?.mode ?? 'off'))
    add(`/opsia/layer${n}/coupling/mode`, 0, 1, cm / (COUPLING_MODES.length - 1), 'A/B coupling mode (index: off·lean·hocket·cut·gate·drift)')
    add(`/opsia/layer${n}/coupling/amount`, 0, 1, l?.coupling?.amount ?? 0.5, 'A/B coupling depth')
    add(`/opsia/layer${n}/coupling/tightness`, 0, 1, l?.coupling?.tightness ?? 0.7, 'A/B coupling tightness')
    // Feature and band are indexes, advertised and mirrored as ints : as 0..1
    // floats, a fader built from the advertisement pushed to the top sent 1.0,
    // band 1 (a whole number is the band), and the mirrored value came back as
    // another band; noisiness had no place among the floats.
    const cf = Math.max(0, COUPLING_FEATURES.indexOf(l?.coupling?.feature ?? 'transient'))
    addI(`/opsia/layer${n}/coupling/feature`, 0, COUPLING_FEATURES.length - 1, cf, 'A/B coupling audio feature : 0 level · 1 flux · 2 transient · 3 centroid · 4 band · 5 pitch · 6 noisiness')
    addI(`/opsia/layer${n}/coupling/band`, 0, 5, l?.coupling?.band ?? 0, 'A/B coupling : the band feature\'s band (0 lowest … 5 highest)')
    add(`/opsia/layer${n}/coupling/auto`, 0, 1, l?.coupling?.auto === false ? 0 : 1, 'A/B coupling level-matching : the feature heard against its recent range (>= 0.5 : on, below : the raw feature)')
    // Video transport : advertised (slot-explicit) only while the slot actually
    // holds a video. `position` is a one-shot seek — advertised for discovery
    // but never echoed outbound (the playhead flies at frame rate).
    for (const sl of ['A', 'B'] as const) {
      const s = sl === 'A' ? l?.sourceA : l?.sourceB
      if (s?.kind !== 'video' && s?.kind !== 'audio') continue
      const p = `/opsia/layer${n}/video/${sl}`
      add(`${p}/play`, 0, 1, (s.videoPlaying ?? true) ? 1 : 0, 'Video play (>= 0.5) / pause')
      add(`${p}/volume`, 0, 1, s.kind === 'audio' ? (typeof s.inputs.volume === 'number' ? s.inputs.volume : 0.8) : s.videoVolume ?? 0, 'The film\'s own sound, or the audio file\'s volume (0..1)')
      const di = Math.max(0, VIDEO_DIRECTIONS.indexOf((s.videoDirection ?? 'forward') as (typeof VIDEO_DIRECTIONS)[number]))
      add(`${p}/direction`, 0, 1, di / (VIDEO_DIRECTIONS.length - 1), 'Play mode (index: forward·reverse·pendulum)')
      add(`${p}/loop`, 0, 1, (s.videoLoop ?? true) ? 1 : 0, 'Loop between in/out (>= 0.5)')
      add(`${p}/ignoreglobal`, 0, 1, s.ignoreGlobalSpeed ? 1 : 0, 'Its own speed, whatever the global speed (>= 0.5)')
      const sp = Math.max(VSMIN, Math.min(VSMAX, s.videoSpeed ?? 1))
      add(`${p}/speed`, 0, 1, Math.log(sp / VSMIN) / Math.log(VSMAX / VSMIN), 'Clip speed (0..1 log across 1/64×..128×)')
      add(`${p}/position`, 0, 1, 0, 'One-shot seek (0..1 within the in/out trim)', false)
      add(`${p}/in`, 0, 1, s.videoIn ?? 0, 'Trim in point')
      add(`${p}/out`, 0, 1, s.videoOut ?? 1, 'Trim out point')
      add(`${p}/grain`, 0, 1, (s.grainOn ?? false) ? 1 : 0, 'Granulation on (>= 0.5)')
      add(`${p}/grainsize`, 0, 1, ((s.grainSize ?? 0.25) - 0.05) / 0.95, 'Grain length')
      add(`${p}/grainspray`, 0, 1, s.grainSpray ?? 0.15, 'Grain scatter around the playhead')
      add(`${p}/grainrev`, 0, 1, s.grainReverse ?? 0.25, 'Grain reverse probability')
      add(`${p}/grainjit`, 0, 1, s.grainJitter ?? 0.2, 'Per-grain speed jitter')
      const gi = Math.max(0, (GRAIN_SYNC_VALUES as readonly number[]).indexOf(s.grainSync ?? 0))
      add(`${p}/grainsync`, 0, 1, gi / (GRAIN_SYNC_VALUES.length - 1), 'Grain BPM sync (index: free·1/16·1/8·1/4·1/2)')
    }
    // An Assemblage : its transport and its own recipe, while the slot holds one.
    for (const sl of ['A', 'B'] as const) {
      const s = sl === 'A' ? l?.sourceA : l?.sourceB
      if (s?.kind !== 'assemble') continue
      const p = `/opsia/layer${n}/assemble/${sl}`
      const r = s.asmRecipe
      add(`${p}/new`, 0, 1, 0, 'A new edit from the corpus with this slot\'s recipe (trigger)', false)
      add(`${p}/vary`, 0, 1, 0, 'This edit\'s recipe, new dice (trigger)', false)
      add(`${p}/reroll`, 0, 1, 0, 'Re-roll every cut that is not locked (trigger)', false)
      add(`${p}/next`, 0, 1, 0, 'Cut to the next clip now (trigger)', false)
      add(`${p}/trigger`, 0, 1, s.asmTriggerOnly ? 1 : 0, 'Cut on triggers only (>= 0.5) : each clip plays on until …/next')
      add(`${p}/beats`, 0, 16, r?.cutBeats ?? 0, 'Cut in beats : 0 = off (seconds), else 0.25 0.5 1 2 4 8 16 beats a cut')
      addI(`${p}/follow`, 0, 3, Math.max(0, FOLLOW_KINDS.indexOf(r?.follow ?? 'output')), 'What live mode follows : 0 the output · 1 a layer · 2 the sound · 3 the map as a pad')
      addI(`${p}/followlayer`, 1, 8, (r?.followLayer ?? 0) + 1, 'The layer it follows (follow 1 : a layer), 1-based')
      addI(`${p}/mode`, 0, 2, Math.max(0, ASM_MODES.indexOf(r?.mode ?? 'walk')), 'The slot\'s matching mode : 0 free walk · 1 trajectory · 2 follow the live output')
      add(`${p}/contrast`, 0, 1, r?.contrast ?? 0.25, 'Similar (0, clips melt) ↔ contrast (1, every cut a slap) : the next cut in live mode, the next new / vary')
      add(`${p}/variety`, 0, 1, r?.variety ?? 0.3, 'Variety : 0 the single best match, higher looser')
      add(`${p}/cut`, 0, 1, tFromCut(r?.baseCut ?? 0), 'Base cut length : 0 natural (each shot its own), then 3 s down to 80 ms (log)')
      add(`${p}/play`, 0, 1, (s.videoPlaying ?? true) ? 1 : 0, 'Play (>= 0.5) / pause')
      add(`${p}/loop`, 0, 1, (s.videoLoop ?? true) ? 1 : 0, 'Loop the edit (>= 0.5)')
      const sp = Math.max(ASM_SMIN, Math.min(ASM_SMAX, s.videoSpeed ?? 1))
      add(`${p}/speed`, 0, 1, Math.log(sp / ASM_SMIN) / Math.log(ASM_SMAX / ASM_SMIN), 'Speed over the whole edit (0..1 log across 1/16×..16×)')
    }
  }
  for (let k = 1; k <= st.composition.metaKnobs.length; k++) {
    const knob = st.composition.metaKnobs[k - 1]
    const named = knob?.name && knob.name !== `Knob ${k}` ? ` : ${knob.name}` : ''
    add(`/opsia/macro/${k}`, 0, 1, knob?.value ?? 0, `Macro knob ${k}${named}`)
    out[out.length - 1].alias = `/opsia/meta/${k}`
    add(`/opsia/macro/${k}/min`, 0, 1, knob?.min ?? 0, `Macro knob ${k} : the bottom of its range`)
    add(`/opsia/macro/${k}/max`, 0, 1, knob?.max ?? 1, `Macro knob ${k} : the top of its range`)
  }
  // Sonify (the S page) : the core streamable set. Probe params normalize over
  // the same spans the mod-matrix uses.
  {
    const so = st.sonify
    add('/opsia/sonify/on', 0, 1, so.on ? 1 : 0, 'Sonify engine on (>= 0.5)')
    add('/opsia/sonify/master', 0, 1, so.master, 'Sonify master gain')
    add('/opsia/sonify/root', 0, 1, so.root / 11, 'Quantizer root (index over C..B)')
    addI('/opsia/sonify/rootoct', 1, 6, so.rootOct ?? 3, 'Root octave (global transpose)')
    const ks = st.soniKeySeq
    const gl = normalizeEq(so.eq).glue
    add('/opsia/sonify/glue/on', 0, 1, gl.on ? 1 : 0, 'Output glue on (the compressor after the EQ, >= 0.5)')
    add('/opsia/sonify/glue/amount', 0, 1, gl.amount, 'Output glue amount (threshold 0..-12 dB, ratio 1.5..4:1)')
    addI('/opsia/sonify/glue/voice', 0, GLUE_VOICES.length - 1, GLUE_VOICES.indexOf(gl.voice), 'Output glue voicing : 0 clean · 1 warm · 2 punch · 3 bite · 4 slow')
    add('/opsia/sonify/keyseq/on', 0, 1, ks.on ? 1 : 0, 'Key sequencer running (>= 0.5)')
    add('/opsia/sonify/keyseq/next', 0, 1, 0, 'Key sequencer : a key change now (>= 0.5)')
    addI('/opsia/sonify/keyseq/mode', 0, KEY_MODES.length - 1, KEY_MODES.indexOf(ks.mode), 'Key sequencer mode : 0 list · 1 circle · 2 affinity · 3 pivot · 4 picture')
    add('/opsia/sonify/keyseq/glide', 0, 1, ks.glide / 4, 'Key sequencer glide (0..4 s)')
    add('/opsia/sonify/keyseq/chance', 0, 1, ks.chance, 'Key sequencer chance of a change')
    add('/opsia/sonify/keyseq/range', 0, 1, ks.picRange ?? 1, "Key sequencer, Picture : 0 the color wheel as it is · 1 the piece's own range of colors and light")
    add('/opsia/sonify/keyseq/hold', 0, 60, ks.picHold, 'Key sequencer, Picture : the shortest a key stays, in seconds')
    add('/opsia/sonify/keyseq/every', 0.25, 300, ks.freeMs / 1000, 'Key sequencer, free time : how often a change may fall, in seconds')
    add('/opsia/sonify/keyseq/vary', 0, 1, ks.freeVary, 'Key sequencer, free time : each wait drawn between Every / 4^vary and Every x 4^vary')
    addI('/opsia/sonify/keyseq/keys', 0, 1, ks.picKeys === 'list' ? 1 : 0, 'Key sequencer, Picture : 0 the pool · 1 its own written keys')
    const tapIdx = (t: SoniConfig['taps'][number]): number => (t.kind === 'master' ? 0 : t.layer + 1)
    addI('/opsia/sonify/tap/a', 0, 4, tapIdx(so.taps[0]), 'Tap A reads : 0 master · 1..4 a layer')
    addI('/opsia/sonify/tap/b', 0, 4, tapIdx(so.taps[1]), 'Tap B reads : 0 master · 1..4 a layer')
    for (const v of Object.keys(SONI_TAP_VOICES) as Array<keyof typeof SONI_TAP_VOICES>) {
      addI(`/opsia/sonify/${v}/tap`, 0, 1, so[v].tap, `${v === 'sstv' ? 'Transmission' : v[0].toUpperCase() + v.slice(1)} listens to : 0 tap A · 1 tap B`)
    }
    for (const [v, sp] of Object.entries(SONI_OCT_SPAN)) {
      const vc = (so as unknown as Record<string, { loOct: number; hiOct: number }>)[v]
      if (!vc || !sp) continue
      const name = v[0].toUpperCase() + v.slice(1)
      addI(`/opsia/sonify/${v}/looct`, sp[0], sp[1], vc.loOct, `${name} lowest octave`)
      addI(`/opsia/sonify/${v}/hioct`, sp[2], sp[3], vc.hiOct, `${name} highest octave`)
    }
    add('/opsia/sonify/spectra/sync', 0, 1, so.spectra.sync ? 1 : 0, 'Spectra sweep synced to the tempo (one per bar)')
    addI('/opsia/sonify/orbit/shape', 0, ORBIT_RATIOS.length - 1, Math.max(0, ORBIT_RATIOS.findIndex((r) => Math.abs(r - so.orbit.ratio) < 1e-3)), 'Orbit shape : 0 circle · 1 1:2 · 2 2:3 · 3 3:4 · 4 1:3')
    add('/opsia/sonify/filter/loop', 0, 1, so.filter.loop ?? 0, 'Filter noise loop : 0 free noise · up = a frozen stretch replayed (flutter, then buzz)')
    const si = Math.max(0, SONI_SCALES.indexOf(so.scale))
    add('/opsia/sonify/scale', 0, 1, si / (SONI_SCALES.length - 1), `Quantizer scale : a name, or an index ${SONI_SCALES.map((s, i) => `${i} ${s}`).join(' · ')}`)
    const norm = (param: string, v: number): number => {
      const d = SONIFY_MOD_DESCS[param]
      return d ? Math.max(0, Math.min(1, (v - d.min) / (d.max - d.min))) : 0
    }
    add('/opsia/sonify/spectra/on', 0, 1, so.spectra.on ? 1 : 0, 'Spectra voice on')
    add('/opsia/sonify/spectra/gain', 0, 1, so.spectra.gain, 'Spectra gain')
    add('/opsia/sonify/spectra/x', 0, 1, norm('spectraX', so.spectra.x), 'Spectra scan column')
    add('/opsia/sonify/spectra/breath', 0, 1, so.spectra.breath ?? 0, 'Spectra sine-noise morph')
    addI('/opsia/sonify/spectra/path', 0, 3, so.spectra.path ?? 0, 'Spectra reading path : 0 horizontal · 1 vertical · 2 radial · 3 spiral')
    add('/opsia/sonify/spectra/breathe', 0, 1, (so.spectra.pace ?? 0) / 0.95, 'Spectra breathing sweep pace')
    add('/opsia/sonify/orbit/on', 0, 1, so.orbit.on ? 1 : 0, 'Orbit voice on')
    add('/opsia/sonify/orbit/gain', 0, 1, so.orbit.gain, 'Orbit gain')
    // Free-Hz mode : advertise the ACTUAL pitch by converting the live freq to a
    // note number (mirrors sonify's freqNote), instead of a constant 45.
    add('/opsia/sonify/orbit/pitch', 0, 1, norm('orbitPitch', so.orbit.quantize ? so.orbit.note : 69 + 12 * Math.log2(Math.max(1, so.orbit.freq) / 440)), 'Orbit pitch (note span)')
    add('/opsia/sonify/orbit/x', 0, 1, norm('orbitX', so.orbit.cx), 'Orbit center x')
    add('/opsia/sonify/orbit/y', 0, 1, norm('orbitY', so.orbit.cy), 'Orbit center y')
    add('/opsia/sonify/orbit/r', 0, 1, norm('orbitR', so.orbit.rx), 'Orbit radius')
    add('/opsia/sonify/flow/on', 0, 1, so.flow.on ? 1 : 0, 'Flow voice on')
    add('/opsia/sonify/flow/gain', 0, 1, so.flow.gain, 'Flow gain')
    add('/opsia/sonify/flow/colour', 0, 1, so.flow.colour ?? 0.6, 'Flow color → grain timbre')
    add('/opsia/sonify/chord/on', 0, 1, so.chord.on ? 1 : 0, 'Chord bank on')
    add('/opsia/sonify/chord/gain', 0, 1, so.chord.gain, 'Chord gain')
    addI('/opsia/sonify/chord/voices', 2, 16, so.chord.voices, 'Chord note count')
    add('/opsia/sonify/chord/swell', 0, 1, (so.chord.attack - 0.02) / 2.98, 'Chord attack (swell)')
    add('/opsia/sonify/chord/fade', 0, 1, (so.chord.release - 0.05) / 5.95, 'Chord release (fade)')
    add('/opsia/sonify/chord/tone', 0, 1, so.chord.tone, 'Chord tone (sine → bright)')
    add('/opsia/sonify/chord/spread', 0, 1, so.chord.spread, 'Chord stereo spread')
    const co = so.collage ?? { on: false, gain: 0.7, reso: 0.5, ring: 0.5, bright: 0.5, width: 1 }
    add('/opsia/sonify/collage/on', 0, 1, co.on ? 1 : 0, 'Collage voice on (the Collage films heard)')
    add('/opsia/sonify/collage/gain', 0, 1, co.gain, 'Collage gain')
    add('/opsia/sonify/collage/resonance', 0, 1, co.reso, 'Collage resonance (plain films ↔ tuned resonances)')
    add('/opsia/sonify/collage/ring', 0, 1, co.ring, 'Collage ring (resonator sharpness)')
    add('/opsia/sonify/collage/harmonics', 0, 1, co.bright, 'Collage harmonics (2nd + 3rd)')
    add('/opsia/sonify/collage/input', 0, 1, ((co.inGain ?? 0) + 24) / 36, 'Collage : the films in, -24..+12 dB (before the resonators)')
    add('/opsia/sonify/collage/hp', 0, 1, Math.log((co.hp ?? 20) / 20) / Math.log(50), 'Collage : the films high-pass, 20 Hz (off)..1 kHz, 24 dB/oct')
    add('/opsia/sonify/collage/lp', 0, 1, Math.log((co.lp ?? 20000) / 1000) / Math.log(20), 'Collage : the films low-pass, 1 kHz..20 kHz (off), 24 dB/oct')
    add('/opsia/sonify/collage/ringin', 0, 1, ((co.ringIn ?? 0) + 24) / 36, 'Collage : how hard the films drive the Ring bank, -24..+12 dB')
    add('/opsia/sonify/collage/comp', 0, 1, co.comp ?? 0, 'Collage : one compressor on all the films (0 = off), so they hold one level')
    add('/opsia/sonify/collage/hpslope', 0, 1, co.hpSlope === 12 ? 0 : 1, 'Collage : the high-pass slope, 12 or 24 dB/oct (int 12 / 24, or >= 0.5 = 24)')
    add('/opsia/sonify/collage/lpslope', 0, 1, co.lpSlope === 12 ? 0 : 1, 'Collage : the low-pass slope, 12 or 24 dB/oct (int 12 / 24, or >= 0.5 = 24)')
    add('/opsia/sonify/collage/width', 0, 1, co.width, 'Collage stereo width')
    add('/opsia/sonify/collage/bank', 0, 1, co.bank ?? 0, 'Collage ring bank wet (0 = the plain voice)')
    add('/opsia/sonify/collage/decay', 0, 1, co.decay ?? 0.5, 'Collage ring bank decay (12 ms .. 10 s)')
    add('/opsia/sonify/collage/cutoff', 0, 1, co.cutoff ?? 1, 'Collage ring bank cutoff')
    add('/opsia/sonify/collage/peak', 0, 1, co.peak ?? 0, 'Collage ring bank peak')
    add('/opsia/sonify/collage/slope', 0, 1, co.slope ?? 0, 'Collage ring bank slope : low-pass .. band-pass .. high-pass')
    add('/opsia/sonify/collage/waves', 0, 1, co.waves ?? 0, 'Collage ring bank waves')
    add('/opsia/sonify/collage/noise', 0, 1, co.noise ?? 0, 'Collage ring bank noise')
    add('/opsia/sonify/collage/detune', 0, 1, co.detune ?? 0, 'Collage ring bank detune')
    addI('/opsia/sonify/collage/voicing', 0, 4, co.voicing ?? 0, 'Collage ring bank voicing : 0 Clean · 1 SEM · 2 MS-20 · 3 Steiner · 4 K35')
    // the Assemblage takes the Collage's controls (one route), + accent and tape
    const as = so.assemblage ?? { on: false, gain: 0.7, reso: 0.3, ring: 0.5, bright: 0.5, width: 0.8, accent: 0.4, tape: true, comp: 0, bank: 0 }
    add('/opsia/sonify/assemblage/on', 0, 1, as.on ? 1 : 0, 'Assemblage voice on (an edit’s own sound, cut with the picture)')
    add('/opsia/sonify/assemblage/gain', 0, 1, as.gain, 'Assemblage gain')
    add('/opsia/sonify/assemblage/resonance', 0, 1, as.reso, 'Assemblage resonance (plain films ↔ tuned resonances)')
    add('/opsia/sonify/assemblage/ring', 0, 1, as.ring, 'Assemblage ring (resonator sharpness)')
    add('/opsia/sonify/assemblage/harmonics', 0, 1, as.bright, 'Assemblage harmonics (2nd + 3rd)')
    add('/opsia/sonify/assemblage/input', 0, 1, ((as.inGain ?? 0) + 24) / 36, 'Assemblage : the films in, -24..+12 dB (before the resonators)')
    add('/opsia/sonify/assemblage/hp', 0, 1, Math.log((as.hp ?? 20) / 20) / Math.log(50), 'Assemblage : the films high-pass, 20 Hz (off)..1 kHz, 24 dB/oct')
    add('/opsia/sonify/assemblage/lp', 0, 1, Math.log((as.lp ?? 20000) / 1000) / Math.log(20), 'Assemblage : the films low-pass, 1 kHz..20 kHz (off), 24 dB/oct')
    add('/opsia/sonify/assemblage/ringin', 0, 1, ((as.ringIn ?? 0) + 24) / 36, 'Assemblage : how hard the films drive the Ring bank, -24..+12 dB')
    add('/opsia/sonify/assemblage/comp', 0, 1, as.comp ?? 0, 'Assemblage : one compressor on the edit’s sound (0 = off)')
    add('/opsia/sonify/assemblage/hpslope', 0, 1, as.hpSlope === 12 ? 0 : 1, 'Assemblage : the high-pass slope, 12 or 24 dB/oct (int 12 / 24, or >= 0.5 = 24)')
    add('/opsia/sonify/assemblage/lpslope', 0, 1, as.lpSlope === 12 ? 0 : 1, 'Assemblage : the low-pass slope, 12 or 24 dB/oct (int 12 / 24, or >= 0.5 = 24)')
    add('/opsia/sonify/assemblage/width', 0, 1, as.width, 'Assemblage stereo width (pan by the clip’s place on the map)')
    add('/opsia/sonify/assemblage/accent', 0, 1, as.accent ?? 0.4, 'Assemblage cut accent (a strike of the resonators at every cut)')
    add('/opsia/sonify/assemblage/look', 0, 1, as.look ?? 0, 'How much the shot on screen shapes the Assemblage voice\'s tone (detail, grain, motion)')
    add('/opsia/sonify/assemblage/tape', 0, 1, as.tape === false ? 0 : 1, 'Assemblage pitch : tape (>= 0.5, speed changes the pitch) or keep')
    add('/opsia/sonify/assemblage/bank', 0, 1, as.bank ?? 0, 'Assemblage ring bank wet (0 = the plain voice)')
    add('/opsia/sonify/assemblage/decay', 0, 1, as.decay ?? 0.5, 'Assemblage ring bank decay (12 ms .. 10 s)')
    add('/opsia/sonify/assemblage/cutoff', 0, 1, as.cutoff ?? 1, 'Assemblage ring bank cutoff')
    add('/opsia/sonify/assemblage/peak', 0, 1, as.peak ?? 0, 'Assemblage ring bank peak')
    add('/opsia/sonify/assemblage/slope', 0, 1, as.slope ?? 0, 'Assemblage ring bank slope : low-pass .. band-pass .. high-pass')
    add('/opsia/sonify/assemblage/waves', 0, 1, as.waves ?? 0, 'Assemblage ring bank waves')
    add('/opsia/sonify/assemblage/noise', 0, 1, as.noise ?? 0, 'Assemblage ring bank noise')
    add('/opsia/sonify/assemblage/detune', 0, 1, as.detune ?? 0, 'Assemblage ring bank detune')
    addI('/opsia/sonify/assemblage/voicing', 0, 4, as.voicing ?? 0, 'Assemblage ring bank voicing : 0 Clean · 1 SEM · 2 MS-20 · 3 Steiner · 4 K35')
    add('/opsia/sonify/chord/waves', 0, 1, so.chord.waves ?? 0, 'Chord waves (a travelling level across the notes)')
    add('/opsia/sonify/chord/noise', 0, 1, so.chord.noise ?? 0, 'Chord noise (a pink noise band on every note)')
    add('/opsia/sonify/chord/air', 0, 1, so.chord.air ?? 0.4, 'Chord air (the noise bands, narrow to wide)')
    // shared reverb / delay tail
    add('/opsia/sonify/fx/send', 0, 1, so.fx.send, 'FX tail send (whole mix → delay/reverb)')
    add('/opsia/sonify/fx/delaytime', 0, 1, Math.log(so.fx.dlyTime / 0.02) / Math.log(2 / 0.02), 'Delay time')
    add('/opsia/sonify/fx/feedback', 0, 1, so.fx.dlyFb / 0.95, 'Delay feedback')
    add('/opsia/sonify/fx/delaytone', 0, 1, so.fx.dlyTone, 'Delay BBD tone')
    add('/opsia/sonify/fx/delaymix', 0, 1, so.fx.dlyMix, 'Delay level in the tail')
    addI('/opsia/sonify/fx/delaymode', 0, 2, so.fx.dlyMode, 'Delay routing : 0 mono · 1 stereo · 2 ping-pong')
    add('/opsia/sonify/fx/reverbmode', 0, 1, so.fx.rvMode, 'Reverb : 0 Nappe · 1 Strates')
    add('/opsia/sonify/fx/size', 0, 1, so.fx.rvSize, 'Reverb size')
    add('/opsia/sonify/fx/decay', 0, 1, so.fx.rvDecay, 'Reverb decay (RT60)')
    add('/opsia/sonify/fx/damp', 0, 1, so.fx.rvDamp, 'Reverb HF damping')
    add('/opsia/sonify/fx/predelay', 0, 1, so.fx.rvPre / 200, 'Reverb predelay')
    add('/opsia/sonify/fx/shimmer', 0, 1, so.fx.rvMod / 40, 'Reverb tail modulation')
    add('/opsia/sonify/fx/width', 0, 1, so.fx.rvWidth, 'Reverb stereo width')
    add('/opsia/sonify/fx/locut', 0, 1, Math.log(so.fx.rvLocut / 20) / Math.log(100), 'Reverb wet low-cut')
    add('/opsia/sonify/fx/freeze', 0, 1, so.fx.rvFreeze ? 1 : 0, 'Reverb infinite freeze')
    add('/opsia/sonify/fx/reverbmix', 0, 1, so.fx.rvMix, 'Reverb level in the tail')
    add('/opsia/sonify/events/on', 0, 1, so.events.on ? 1 : 0, 'Events voice on')
    add('/opsia/sonify/events/gain', 0, 1, so.events.gain, 'Events gain')
    addI('/opsia/sonify/events/mode', 0, 2, so.events.mode === 'blend' ? 2 : so.events.mode === 'motion' ? 1 : 0, 'Events trigger : 0 spatial · 1 motion · 2 blend')
    add('/opsia/sonify/events/density', 0, 1, so.events.density, 'Events per instant')
    add('/opsia/sonify/events/decay', 0, 1, so.events.decay, 'Event note decay')
    add('/opsia/sonify/signal/on', 0, 1, so.signal.on ? 1 : 0, 'Signal voice on')
    add('/opsia/sonify/signal/gain', 0, 1, so.signal.gain, 'Signal gain')
    addI('/opsia/sonify/signal/wave', 0, 8, so.signal.wave, 'Signal grain : 0 pip · 1 damped · 2 noise · 3 click · 4 fm · 5 square · 6 tri · 7 pink · 8 ping')
    add('/opsia/sonify/signal/decay', 0, 1, so.signal.decay, 'Signal grain length, 0.2 ms to 500 ms')
    add('/opsia/sonify/signal/tone', 0, 1, so.signal.tone, 'Signal noise brightness')
    add('/opsia/sonify/signal/fm', 0, 1, so.signal.fm, 'Signal fm depth')
    addI('/opsia/sonify/signal/heads', 1, 4, so.signal.heads, 'Signal read heads')
    addI('/opsia/sonify/signal/steps', 0, 7, Math.max(0, [8, 12, 16, 24, 32, 48, 64, 96].indexOf(so.signal.steps)), 'Signal steps per sweep : 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96')
    add('/opsia/sonify/signal/rate', 0, 1, Math.max(0, Math.min(1, (so.signal.rate - 0.25) / (so.signal.sync ? 15.75 : 63.75))), 'Signal steps per second, or per beat when synced')
    add('/opsia/sonify/signal/sync', 0, 1, so.signal.sync ? 1 : 0, 'Signal clock locked to the tempo')
    add('/opsia/sonify/signal/spread', 0, 1, so.signal.spread, 'Signal polymeter between the heads')
    add('/opsia/sonify/signal/thresh', 0, 1, so.signal.thresh, 'Signal : how bright a cell must be to fire')
    add('/opsia/sonify/signal/density', 0, 1, so.signal.density, 'Signal marks per head per step')
    addI('/opsia/sonify/signal/path', 0, 3, so.signal.path, 'Signal path : 0 horizontal · 1 vertical · 2 radial · 3 spiral')
    add('/opsia/sonify/signal/snap', 0, 1, so.signal.snap, 'Signal pitch : free frequency (0) to the scale (1)')
    // Signal's Picture Play : the moving things play it
    addI('/opsia/sonify/signal/play', 0, 1, so.signal.play === 'picture' ? 1 : 0, 'Signal : who plays the grains, 0 the read heads · 1 the moving things in the picture (or heads | picture)')
    addI('/opsia/sonify/signal/pmode', 0, 2, Math.max(0, ['height', 'keyboard', 'radial'].indexOf(so.signal.pmode ?? 'height')), 'Signal Picture Play pitch : 0 height · 1 keyboard · 2 radial (or its name)')
    add('/opsia/sonify/signal/tie', 0, 1, so.signal.tie ? 1 : 0, 'Signal Picture Play : STRIKE (ticks on the clock) or TIE (one held grain a thing, >= 0.5)')
    add('/opsia/sonify/signal/sens', 0, 1, so.signal.sens ?? 0.5, 'Signal Picture Play : how much movement counts as a thing')
    add('/opsia/sonify/signal/picture', 0, 1, so.signal.picture ?? 0.8, 'Signal Picture Play : every patchbay depth scaled')
    {
      const rows = normalizeSignalPatch(so.signal.patch)
      SIGNAL_DESTS.forEach((d, i) => {
        const row = rows[i]
        addI(`/opsia/sonify/signal/patch/${d}/source`, 0, SYNTH_SRCS.length - 1, SYNTH_SRCS.indexOf(row.src), `Signal patchbay ${d} : its source, ${SYNTH_SRCS.map((x, j) => `${j} ${x}`).join(' · ')} (or its name)`)
        add(`/opsia/sonify/signal/patch/${d}/depth`, 0, 1, (row.depth + 1) / 2, `Signal patchbay ${d} : its depth (0 : -1 · 0.5 : none · 1 : +1)`)
      })
    }
    // the Synth : the moving things in the picture play it
    {
      const sy = normalizeSynth(so.synth)
      add('/opsia/sonify/synth/on', 0, 1, sy.on ? 1 : 0, 'Synth voice on (the moving things in the picture play it)')
      add('/opsia/sonify/synth/gain', 0, 1, sy.gain, 'Synth gain')
      add('/opsia/sonify/synth/pan', 0, 1, (sy.pan + 1) / 2, 'Synth balance (0 left · 0.5 middle · 1 right)')
      addI('/opsia/sonify/synth/engine', 0, SYNTH_ENGINES.length - 1, SYNTH_ENGINES.indexOf(sy.engine), `Synth engine : ${SYNTH_ENGINES.map((e, i) => `${i} ${e}`).join(' · ')} (or its name)`)
      addI('/opsia/sonify/synth/voices', 0, 2, SYNTH_VOICE_MODES.indexOf(sy.voices), 'Synth voices : 0 poly (the 8 strongest things) · 1 unison · 2 mono')
      for (const k of ['timbre', 'harmonics', 'morph', 'cutoff', 'drive', 'hpf', 'fmode', 'attack', 'decay', 'sustain', 'release', 'glide', 'drift', 'level'] as const) {
        add(`/opsia/sonify/synth/${k}`, 0, 1, sy[k], `Synth ${k === 'hpf' ? 'high-pass' : k === 'fmode' ? 'morph filter mode (low-pass, band-pass, high-pass)' : k}`)
      }
      add('/opsia/sonify/synth/resonance', 0, 1, sy.reso, 'Synth resonance')
      add('/opsia/sonify/synth/envamt', 0, 1, (sy.envAmt + 1) / 2, 'Synth envelope on the cutoff (0 : -1 · 0.5 : none · 1 : +1)')
      addI('/opsia/sonify/synth/filter', 0, 2, SYNTH_FILTERS.indexOf(sy.filter), 'Synth filter : 0 ladder · 1 ms · 2 morph')
      addI('/opsia/sonify/synth/chorus', 0, 2, sy.chorus, 'Synth chorus : 0 off · 1 I · 2 II')
      addI('/opsia/sonify/synth/mode', 0, 3, SYNTH_MODES.indexOf(sy.mode), 'Synth pitch from : 0 height · 1 keyboard (left to right) · 2 radial (center to edge; the dome : zenith to rim) · 3 score (a playhead on the beat)')
      add('/opsia/sonify/synth/sens', 0, 1, sy.sens, 'Synth sense : how much movement counts as a thing')
      addI('/opsia/sonify/synth/grid', 0, 3, SYNTH_GRIDS.indexOf(sy.grid), 'Synth timing : 0 free · 1 on the 1/8 · 2 on the 1/16 · 3 on the 1/8 triplet')
      add('/opsia/sonify/synth/slide', 0, 1, sy.slide ? 1 : 0, 'Synth : steps (a new strike at each scale note, < 0.5) or slide (>= 0.5)')
      addI('/opsia/sonify/synth/bars', 0, 2, [1, 2, 4].indexOf(sy.bars), 'Synth score playhead length : 0 one bar · 1 two · 2 four')
      add('/opsia/sonify/synth/picture', 0, 1, sy.picture, 'Synth PICTURE : every patchbay depth scaled (0 = the picture only picks the notes)')
      add('/opsia/sonify/synth/preset', 0, Math.max(1, SYNTH_PATCHES.length), 0, 'Synth factory sound : its number (1-based) or its name (the sound only)', false)
      SYNTH_DESTS.forEach((d, i) => {
        const row = sy.patch[i]
        addI(`/opsia/sonify/synth/patch/${d}/source`, 0, SYNTH_SRCS.length - 1, SYNTH_SRCS.indexOf(row.src), `Synth patchbay ${d} : its source, ${SYNTH_SRCS.map((s, j) => `${j} ${s}`).join(' · ')} (or its name)`)
        add(`/opsia/sonify/synth/patch/${d}/depth`, 0, 1, (row.depth + 1) / 2, `Synth patchbay ${d} : its depth (0 : -1 · 0.5 : none · 1 : +1)`)
      })
    }
    add('/opsia/sonify/raster/on', 0, 1, so.raster.on ? 1 : 0, 'Raster voice on')
    add('/opsia/sonify/raster/gain', 0, 1, so.raster.gain, 'Raster gain')
    add('/opsia/sonify/raster/x', 0, 1, norm('rasterX', so.raster.rx), 'Raster rect x')
    add('/opsia/sonify/raster/y', 0, 1, norm('rasterY', so.raster.ry), 'Raster rect y')
    add('/opsia/sonify/raster/tone', 0, 1, so.raster.tone ?? 0.6, 'Raster tone lowpass')
    add('/opsia/sonify/sstv/on', 0, 1, so.sstv.on ? 1 : 0, 'Transmission voice on')
    add('/opsia/sonify/sstv/gain', 0, 1, so.sstv.gain, 'Transmission gain')
    add('/opsia/sonify/filter/on', 0, 1, so.filter.on ? 1 : 0, 'Filter voice on')
    add('/opsia/sonify/filter/gain', 0, 1, so.filter.gain, 'Filter gain')
    add('/opsia/sonify/filter/x', 0, 1, norm('filterX', so.filter.x), 'Filter scan column')
    addI('/opsia/sonify/filter/path', 0, 3, so.filter.path ?? 0, 'Filter reading path : 0 horizontal · 1 vertical · 2 radial · 3 spiral')
    add('/opsia/sonify/filter/breathe', 0, 1, (so.filter.pace ?? 0) / 0.95, 'Filter breathing sweep pace')
  }
  add('/opsia/bpm', 20, 800, st.composition.bpm, 'Tempo (raw BPM)')
  // Audio features Pandore PUSHES (consumed by `audio` modulators) : never echoed.
  for (const feat of OSC_AUDIO_FEATURES) {
    add(`/opsia/audio/${feat}`, 0, 1, 0, `Audio ${feat} (0..1)`, false)
  }
  for (let b = 1; b <= 6; b++) add(`/opsia/audio/band/${b}`, 0, 1, 0, `Audio band ${b} energy (0..1)`, false)
  // Vision features the PICTURE emits (the return path) : streamed OUT to Pandore
  // so the composited image plays the synths (echoed by the outbound diff loop).
  for (const vf of VISION_FEATURES) {
    add(`/opsia/vision/${vf}`, 0, 1, visionBus.feature(vf), `Vision ${vf} (0..1) : the composited picture as control`)
  }
  // Body features (the room : hands, pose, face, silhouette zones, the camera's
  // motion field), streamed OUT while the Body camera runs, so a synth can follow a
  // gesture or a crowd's motion directly (rules still fire /body/<name>).
  if (st.bodyControl.enabled) {
    for (const bf of BODY_FEATURES) {
      add(`/opsia/body/${bf}`, 0, 1, bodyBus.feature(bf), `Body ${bf} (0..1) : the room as control`)
    }
  }
  // Each Body rule on or off, by its place in the list (camera on or not : a
  // controller arms the rules before anyone walks in); fed back when it changes.
  st.bodyControl.rules.forEach((r, i) => {
    add(`/opsia/body/rule/${i + 1}/active`, 0, 1, r.enabled ? 1 : 0, `Body rule ${i + 1} (${r.name}) on (>= 0.5)`)
    add(`/opsia/body/rule/${i + 1}/toggle`, 0, 1, 0, `Body rule ${i + 1} on, or off when it is on (trigger)`, false)
  })
  // A color by its parts, one number each (the picker's space : /…/tint/hue).
  const addParts = (path: string, raw: unknown, def: unknown, desc: string, parts: ColorChannel[]): void => {
    const hsva = hsvaOf(colorOf(raw, def))
    for (const ch of parts) add(`${path}/${PART_WORD[ch]}`, 0, 1, hsva[PART_INDEX[ch]], `${desc} : its ${PART_WORD[ch]}`)
  }
  for (const [key, sid] of [['vibe', 'fx-vibe'], ['context', 'fx-context'], ['finalizer', 'fx-finalizer']] as const) {
    for (const d of inputsForShader(sid)) {
      // (the finishing stages read their colors' RGB : no alpha)
      if (d.type === 'color') {
        const inst = st.composition.master.find((f) => f.shaderId === sid)
        addParts(`/opsia/master/${key}/${d.name}`, inst?.inputs?.[d.name], d.def, `${key} · ${d.label}`, ['h', 's', 'v'])
        continue
      }
      if (d.type !== 'float') continue
      const min = typeof d.min === 'number' ? d.min : 0
      const max = typeof d.max === 'number' ? d.max : 1
      add(`/opsia/master/${key}/${d.name}`, 0, 1, fxVal(sid, d.name), `${key} · ${d.label} (0..1 → ${min}..${max})`)
    }
  }
  // Background layer.
  const bg = st.composition.background
  add('/opsia/bg/opacity', 0, 1, bg?.opacity ?? 0, 'Background opacity')
  add('/opsia/bg/speed', 0, 1, (bg?.speed ?? BG_DEFAULT_SPEED) / BG_SPEED_MAX, 'Background clock speed (0..1 → 0..4×; 0.0625 = 0.25×)')
  add('/opsia/bg/depth', 0, 1, bg?.depth ?? 0, 'Background shadow : the soft shadow the layers cast on it')
  add('/opsia/bg/blend', 0, 1, bg?.blendMode === 'isolate' ? 1 : 0, 'How the layers sit on the Background (0 = blend · 1 = group)')
  if (bg?.source?.shaderId) {
    const sid = bg.source.shaderId
    for (const d of inputsForShader(sid)) {
      if (d.type === 'color') {
        addParts(`/opsia/bg/source/${d.name}`, bg.source.inputs?.[d.name], d.def, `Background · ${d.label}`, ['h', 's', 'v', 'a'])
        continue
      }
      if (d.type !== 'float') continue
      add(`/opsia/bg/source/${d.name}`, 0, 1, inputNorm(sid, d.name, bg.source.inputs?.[d.name]), `Background · ${d.label}`)
    }
  }
  // Global field macros + Proximity (0.5 = deadzone).
  add('/opsia/density', 0, 1, st.density ?? 0.5, 'Density : sparse ⇄ dense (0.5 = rest)')
  add('/opsia/coupling', 0, 1, st.couplingOn ? 1 : 0, 'A/B coupling master switch (>= 0.5 : on)')
  add('/opsia/gesture', 0, 1, st.gestureTexture ?? 0.5, 'Gesture ⇄ Texture : crisp ⇄ surface (0.5 = rest)')
  add('/opsia/coalesce', 0, 1, st.coalesce ?? 0.5, 'Coalesce : grain ⇄ mass (0.5 = rest)')
  add('/opsia/proximity', 0, 1, st.proximity ?? 0.5, 'Proximity : far ⇄ close (0.5 = rest)')
  add('/opsia/proximity/follow', 0, 1, st.proximityAudio ? 1 : 0, 'Proximity follows the sound, its ◑ (>= 0.5 : on)')
  add('/opsia/tonicity', 0, 1, st.tonicity ?? 0, 'Tonicity : tonal sound brings color in, noise drains it (0 = off)')
  add('/opsia/shutter', 0, 1, st.shutter ?? 0, 'Shutter : stop-motion, 2 fps just past 0 to 24 fps at 1 (0 = off)')
  add('/opsia/wander', 0, 1, st.drift ?? 0, 'Wander : the grade sways on its own (0 = off; /opsia/drift too)')
  add('/opsia/drift', 0, 1, st.drift ?? 0, 'Wander, by its old name (a layout made for it keeps working)')
  add('/opsia/flow', 0, 1, st.flow ?? 0.5, 'Interruption ⇄ Flow : stutter ⇄ liquid (0.5 = rest)')
  add('/opsia/superflicker', 0, 1, st.superFlicker ?? 0, 'Superimposition : flicker between the layers, one at a time (0 = off)')
  // World selection (accepts a string id/name, or a 1-based index) + transport.
  const worldIdx = Math.max(1, st.worlds.findIndex((w) => w.id === st.world) + 1)
  add('/opsia/world', 1, Math.max(1, st.worlds.length), worldIdx, 'Active World (send an id/name string, or a 1-based index)')
  // Complex Output : each screen's and slice's controls, by number
  add('/opsia/complex/live', 0, 1, st.complexLive ? 1 : 0, 'Complex Output : its screens on (>= 0.5) or off')
  st.complexOut.screens.forEach((sc, i) => {
    const p = `/opsia/complex/screen/${i + 1}`
    add(`${p}/brightness`, 0, 1, sc.brightness / 2, `Complex Output, ${sc.name} : brightness (0.5 as it is)`)
    add(`${p}/on`, 0, 1, sc.on ? 1 : 0, `Complex Output, ${sc.name} : on / off`)
    sc.slices.forEach((l, k) => {
      add(`${p}/slice/${k + 1}/opacity`, 0, 1, l.opacity, `Complex Output, ${sc.name}, ${l.name} : opacity`)
      add(`${p}/slice/${k + 1}/on`, 0, 1, l.on ? 1 : 0, `Complex Output, ${sc.name}, ${l.name} : on / off`)
    })
  })
  add('/opsia/world/amount', 0, 1, st.worldAmount, 'World amount : 1 = all of the World, 0 = its push taken back off')
  add('/opsia/world/apply', 0, 1, 0, 'Apply the World in use again (trigger)', false)
  add('/opsia/seq/run', 0, 1, st.sequence.running ? 1 : 0, 'Sequencer running (>= 0.5)')
  add('/opsia/seq/skip', 0, 1, 0, 'Advance to the next scene (trigger)', false)
  add('/opsia/seq/play', 0, 1, seqTransportPlaying() ? 1 : 0, 'The Seq transport : >= 0.5 plays every lane it starts, < 0.5 stops them all')
  add('/opsia/seq/rules', 0, 1, st.ruleSeqOn ? 1 : 0, 'The Body rule timeline running (>= 0.5)')
  add('/opsia/panic', 0, 1, 0, 'Panic flush : drop every self-feeding buffer (trigger)', false)
  for (let i = 1; i <= 8; i++) {
    add(`/opsia/mod/${i}/in`, 0, 1, 0, `M${i}'s controller input (the Controller type) : a value 0..1`, false)
    add(`/opsia/mod/${i}/in/note`, 0, 1, 0, `M${i}'s controller input as a note : its velocity (0..1, 0 = off), played as the input's envelope`, false)
    add(`/opsia/mod/${i}/take`, 0, 1, 0, `M${i}'s takeover : a value 0..1 that takes the modulator over while it moves, then hands it back`, false)
    add(`/opsia/mod/${i}/take/note`, 0, 1, 0, `M${i}'s takeover as a note : its velocity (0..1, 0 = off) pulls the modulator over on the envelope`, false)
  }
  {
    const tr = st.transition
    add('/opsia/transition', 0, 1, TRANSITION_KINDS.indexOf(tr.kind) / (TRANSITION_KINDS.length - 1), 'Scene transition : its kind (dissolve · wipe · iris · slide · zoom · turn · crumble · scan · pattern; a name, an index or 0..1)')
    add('/opsia/transition/angle', 0, 1, (tr.angle + 180) / 360, 'Scene transition : the way it travels (-180..180°, 0.5 = to the right)')
    add('/opsia/transition/soft', 0, 1, tr.soft, 'Scene transition : how wide the edge is')
    add('/opsia/transition/rough', 0, 1, tr.rough, 'Scene transition : how torn the edge is')
    add('/opsia/transition/inward', 0, 1, tr.inward ? 1 : 0, 'Scene transition : from the rim in (>= 0.5)')
    add('/opsia/transition/pattern', 0, 1, TRANSITION_PATTERNS.indexOf(tr.pattern) / (TRANSITION_PATTERNS.length - 1), 'Scene transition : the pattern (grain · dots · cells · blinds)')
    // (an index : read raw, so advertised as an int, as addI's)
    out.push({ path: '/opsia/transition/preset', min: 1, max: TRANSITION_PRESETS.length, value: 0, desc: 'Scene transition : a ready-made one (1-based, or its name)', stream: false, int: true })
  }
  add('/opsia/black', 0, 1, st.black ? 1 : 0, 'Black : >= 0.5 fades the whole show (picture and sound) to black over the Morph time, < 0.5 brings it back')
  add('/opsia/cue/mix', 0, 1, st.cue.mix, 'The cue fader : from the scene playing toward the cued one (taken at the cue end; after a take the next cue sits at the other end)')
  addI('/opsia/cue/scene', 0, st.scenes.length, st.cue.sceneId ? st.scenes.findIndex((x) => x.id === st.cue.sceneId) + 1 : 0, 'The scene on the cue (1-based; 0 : none)')
  add('/opsia/cue/take', 0, 1, 0, 'TAKE : the cued scene on the next bar (or the Launch quantize), from where the fader left the picture (trigger)', false)
  add('/opsia/cue/next', 0, 1, 0, 'Cue the scene after (trigger)', false)
  add('/opsia/cue/prev', 0, 1, 0, 'Cue the scene before (trigger)', false)
  addI('/opsia/launch/quantize', 0, 3, Math.max(0, LAUNCH_QS.indexOf(st.launchQ)), 'Launch on the beat : 0 now, 1 beat, 2 bar, 3 two bars (or the words off, beat, bar, bar2)')
  // Persistent : the whole layers, Sonify and the modulator cards advertised
  // (every control pins by its own path under /opsia/pin : pinAddress.ts)
  const pinned = (k: string | null): number => (k && st.pins.includes(k) ? 1 : 0)
  for (let n = 1; n <= 4; n++) add(`/opsia/pin/layer${n}`, 0, 1, pinned(`layer:${n - 1}`), `Layer ${n} persistent (>= 0.5 : scenes, the dice and Generate leave it; < 0.5 lets it go; no value turns it over). Any control pins the same way at /opsia/pin/<its address after /opsia/>, e.g. /opsia/pin/layer1/opacity, /opsia/pin/layer1/fx/2/amount`)
  add('/opsia/pin/sonify', 0, 1, pinned('sonify'), 'Sonify persistent, its whole state (one control : /opsia/pin/sonify/<its modulation name>, e.g. spectraGain)')
  for (let n = 1; n <= st.composition.modulators.length; n++) add(`/opsia/pin/mod/${n}`, 0, 1, pinned(`mod:${n - 1}`), `Modulator ${n} persistent (its card)`)
  for (let n = 1; n <= st.composition.metaKnobs.length; n++) add(`/opsia/pin/macro/${n}`, 0, 1, pinned(`meta:${n - 1}`), `Macro knob ${n} persistent`)
  add('/opsia/pin/key', 0, 1, 0, 'Pin by its key (a string : layer:0, src:0:A, fxunit:master:<id>, soni:spectraGain...), then 1, 0 or nothing to turn it over', false)
  add('/opsia/pin/clear', 0, 1, 0, 'Let every pin go (trigger)', false)
  add('/opsia/vary', 0, 1, 0, 'Vary : a variant of the whole scene at the Transport spread (trigger)', false)
  for (const sc of ['sources', 'sourceparams', 'sourcefx', 'sourcefxonly', 'layerfxonly', 'layer', 'master', 'finishing', 'modulators', 'masterparams', 'macro', 'inspector', 'sonify', 'resolume', 'background'])
    add(`/opsia/randomize/${sc}`, 0, 1, 0, `Randomize ${sc} (trigger)`, false)
  {
    const ox = st.outXform
    const n01 = (f: OutXformField): number => (ox[f] - OUTX_MOD_RANGE[f].min) / (OUTX_MOD_RANGE[f].max - OUTX_MOD_RANGE[f].min)
    add('/opsia/output/x', 0, 1, n01('offsetX'), 'Output transform : offset x (0.5 = none)')
    add('/opsia/output/y', 0, 1, n01('offsetY'), 'Output transform : offset y (0.5 = none)')
    add('/opsia/output/scale', 0, 1, n01('scale'), 'Output transform : scale (0..2, 0.5 = 1)')
    add('/opsia/output/rotate', 0, 1, n01('rotate'), 'Output transform : rotate (0.5 = none)')
    add('/opsia/output/spin', 0, 1, n01('spin'), 'Output transform : spin speed (0.5 = still)')
    add('/opsia/output/feather', 0, 1, n01('feather'), 'Output transform : feathered edges')
    add('/opsia/output/slide', 0, 1, n01('slide'), 'Output transform : slide, the time a move takes to arrive (0..10 s, 0 = at once)')
    add('/opsia/output/glide', 0, 1, n01('glide'), 'Output transform : glide, how a move lands (0 softly .. 1 springing past and back)')
    add('/opsia/output/flipx', 0, 1, ox.flipX ? 1 : 0, 'Output transform : flip x (>= 0.5)')
    add('/opsia/output/flipy', 0, 1, ox.flipY ? 1 : 0, 'Output transform : flip y (>= 0.5)')
    add('/opsia/output/edge', 0, 1, OUT_EDGES.indexOf(ox.edge) / 2, 'Output transform : edge (black · repeat · mirror)')
    add('/opsia/output/reset', 0, 1, 0, 'Output transform : back to the frame as it is (trigger)', false)
  }
  {
    const al = st.audioLayer
    add('/opsia/audiolayer/volume', 0, 2, al.volume, 'The Audio Layer : its volume (a gain, 1 = as it comes)')
    add('/opsia/audiolayer/mix', 0, 1, al.mix, 'The Audio Layer : A to B (0.5 = both whole)')
    add('/opsia/audiolayer/mute', 0, 1, al.mute ? 1 : 0, 'The Audio Layer : mute (>= 0.5)')
    const filesPlay = (['A', 'B'] as const).some((sl) => al[sl]?.kind === 'file' && al[sl]?.videoPlaying !== false)
    // a start from the in points on its rising edge : never mirrored, or a
    // destination that sends its state back restarted both files mid-show
    add('/opsia/audiolayer/play', 0, 1, filesPlay ? 1 : 0, 'The Audio Layer : both files from their in points together (>= 0.5), or paused', false)
    for (const sl of ['A', 'B'] as const) {
      const x = al[sl]
      if (!x) continue
      const p = `/opsia/audiolayer/${sl}`
      add(`${p}/volume`, 0, 2, x.volume, `Audio Layer ${sl} : volume (a gain)`)
      add(`${p}/pan`, -1, 1, x.pan, `Audio Layer ${sl} : pan (-1 left .. 1 right)`)
      add(`${p}/mute`, 0, 1, x.mute ? 1 : 0, `Audio Layer ${sl} : mute (>= 0.5)`)
      if (x.kind !== 'file') continue
      add(`${p}/play`, 0, 1, (x.videoPlaying ?? true) ? 1 : 0, `Audio Layer ${sl} : play (>= 0.5) / pause`)
      add(`${p}/loop`, 0, 1, (x.videoLoop ?? true) ? 1 : 0, `Audio Layer ${sl} : loop between in/out (>= 0.5)`)
      add(`${p}/ignoreglobal`, 0, 1, x.ignoreGlobalSpeed ? 1 : 0, `Audio Layer ${sl} : its own speed, whatever the global speed (>= 0.5)`)
      add(`${p}/keeppitch`, 0, 1, x.keepPitch ? 1 : 0, `Audio Layer ${sl} : keep the pitch when the speed changes (>= 0.5)`)
      const sp = Math.max(VSMIN, Math.min(VSMAX, x.videoSpeed ?? 1))
      add(`${p}/speed`, 0, 1, Math.log(sp / VSMIN) / Math.log(VSMAX / VSMIN), `Audio Layer ${sl} : speed (0..1 log across 1/64x..128x; a sound plays 1/16x to 16x)`)
      add(`${p}/position`, 0, 1, 0, `Audio Layer ${sl} : one-shot seek (0..1 within the in/out trim)`, false)
      add(`${p}/in`, 0, 1, x.videoIn ?? 0, `Audio Layer ${sl} : trim in point`)
      add(`${p}/out`, 0, 1, x.videoOut ?? 1, `Audio Layer ${sl} : trim out point`)
    }
  }
  {
    const sp = st.space
    add('/opsia/space/mode', 0, 1, ['stereo', 'speakers', 'objects'].indexOf(sp.mode) / 2, 'Space : stereo · speakers · objects')
    add('/opsia/space/turn', 0, 1, (sp.rotate + 180) / 360, 'Space : turn the sound scene (0.5 = none)')
    add('/opsia/space/glide', 0, 1, sp.glide / 2, 'Space : glide of a following voice (0..2 s)')
    add('/opsia/space/mirror', 0, 1, sp.mirror ? 1 : 0, 'Space : swap left and right (>= 0.5)')
    add('/opsia/space/headphones', 0, 1, sp.preview ? 1 : 0, 'Space : hear the room on headphones (>= 0.5)')
    add('/opsia/space/pieces', 0, 1, sp.pieces / SPACE_PIECES, 'Space : Collage pieces as sources of their own (int count, or 0..1 of 30)')
    for (const v of SPACE_VOICES) {
      const pl = sp.voices[v]
      add(`/opsia/space/${v}/follow`, 0, 1, pl.follow ? 1 : 0, `Space : ${v} follows the picture (>= 0.5), else fixed`)
      const tj = pl.traj ?? defaultTrajectory()
      add(`/opsia/space/${v}/path`, 0, 1, TRAJ_SHAPES.indexOf(tj.shape) / (TRAJ_SHAPES.length - 1), `Space : ${v} trajectory (${TRAJ_SHAPES.join(' · ')})`)
      add(`/opsia/space/${v}/path/run`, 0, 1, 0, `Space : ${v} trajectory from its beginning (trigger)`, false)
      add(`/opsia/space/${v}/path/time`, 0, 1, (tj.dur - 1) / 119, `Space : ${v} trajectory, one cycle (1..120 seconds, or beats)`)
      add(`/opsia/space/${v}/path/height`, 0, 1, TRAJ_ELS.indexOf(tj.el) / (TRAJ_ELS.length - 1), `Space : ${v} trajectory's height (${TRAJ_ELS.join(' · ')})`)
      for (const b of ['ccw', 'beats', 'back'] as const) add(`/opsia/space/${v}/path/${b}`, 0, 1, tj[b] ? 1 : 0, `Space : ${v} trajectory ${b === 'ccw' ? 'counter-clockwise' : b === 'beats' ? 'timed in beats' : 'there and back'} (>= 0.5)`)
      for (const f of SPACE_FIELDS) {
        const r = SPACE_FIELD_RANGE[f]
        add(`/opsia/space/${v}/${f}`, 0, 1, (placeField(pl, f) - r.min) / (r.max - r.min), `Space : ${v} ${r.label} (${r.min}..${r.max})`)
      }
    }
  }
  add('/opsia/touch', 0, 1, 0.5, 'Touch and Ripple : a tap at x y (two 0..1 floats, y up; a third : its strength) on every one in the composition', false)
  add('/opsia/touch/hold', 0, 1, 0.5, 'Touch and Ripple : a finger held at x y (two 0..1 floats); it drags as it moves, lets go 3 s after the last one', false)
  add('/opsia/touch/up', 0, 1, 0, 'Touch and Ripple : let the held finger go (trigger)', false)
  add('/opsia/surface', 0, 1, st.surface.x, 'Metasurface cursor X (send x y together; turns it on)')
  add('/opsia/surface/active', 0, 1, st.surface.active ? 1 : 0, 'Enable the Metasurface (>= 0.5)')
  add('/opsia/surface/play', 0, 1, st.surface.play ? 1 : 0, 'Auto-trace the drawn path (>= 0.5)')
  add('/opsia/surface/time', 0, 60, st.surface.timeMs / 1000, 'Draw-path loop time (seconds, or ms if > 120)')
  add('/opsia/surface/jump', 0, 1, st.surface.jump / 100, 'Draw-path jump jitter (0..1 → 0..100 %)')
  add('/opsia/surface/way', 0, 2, st.surface.way === 'pingpong' ? 2 : st.surface.way === 'backward' ? 1 : 0, 'Draw-path direction : 0 fwd · 1 back · 2 ping-pong')
  add('/opsia/surface/wiggle', 0, 1, st.surface.wiggle / 100, 'Draw-path smooth wobble (0..1 → 0..100 %)')
  add('/opsia/surface/loop', 0, 1, st.surface.closed ? 1 : 0, 'Close the draw path into a loop (>= 0.5)')
  return out
}

/** Every /opsia address with its live 0..1 value (the Resolume mapper's
 *  "Palinopsia OSC" inputs read these, so they speak exactly what OSC out says). */
export function oscLeafValues(): Map<string, number> {
  const m = new Map<string, number>()
  for (const l of enumerateLeaves()) {
    const v = l.max > l.min ? (l.value - l.min) / (l.max - l.min) : l.value
    m.set(l.path, v)
    if (l.alias) m.set(l.alias, v)
  }
  return m
}

/** The advertised address list (path + description), for pickers; `int` : an
 *  index, read raw from an OSC int (the agent's osc tool sends one there only). */
export function oscLeafList(): Array<{ path: string; desc: string; int?: boolean }> {
  return enumerateLeaves().map((l) => ({ path: l.path, desc: l.desc, ...(l.int ? { int: true } : {}) }))
}

// The advertised tree follows the structure : a source or an effect loaded
// brings its own leaves, and so do a video or an Audio Layer file, the Body
// camera, a World added. Looked at again (at most twice a second) after the
// store changes while OSC in listens, and re-sent when the leaf list itself
// changed; the values travel by feedback and the WS stream. It used to be
// published only when OSC in started.
let publishedShape = ''
let shapeTimer: ReturnType<typeof setTimeout> | null = null
const shapeOf = (leaves: Leaf[]): string => leaves.map((l) => `${l.path}|${l.int ? 'i' : 'f'}|${l.min}|${l.max}`).join('\n')

function watchOscQueryShape(): () => void {
  const unsub = useStore.subscribe(() => {
    if (shapeTimer || !useStore.getState().oscListening) return
    shapeTimer = setTimeout(() => {
      shapeTimer = null
      if (useStore.getState().oscListening && shapeOf(enumerateLeaves()) !== publishedShape) publishOscQuery()
    }, 500)
  })
  return () => {
    unsub()
    if (shapeTimer) clearTimeout(shapeTimer)
    shapeTimer = null
  }
}

/** Enumerate the address space and hand it to the OSCQuery server. */
export function publishOscQuery(): void {
  const leaves = enumerateLeaves()
  publishedShape = shapeOf(leaves)
  const nodes: OscQueryLeaf[] = leaves.map((n) => ({
    full_path: n.path,
    type: n.int ? 'i' : 'f',
    range: { min: n.min, max: n.max },
    value: n.value,
    description: n.desc,
    // /opsia/vision/* is outbound-only (the picture reports it; there is no
    // inbound route), so advertise it read-only instead of as a writable float.
    // Audio leaves stay writable — Pandore PUSHES those in.
    ...(n.path.startsWith('/opsia/vision/') ? { access: 1 } : {})
  }))
  window.api.oscQueryPublish(nodes)
}

// ── Outbound feedback ────────────────────────────────────────────────
// When enabled, we periodically diff the streamable leaves against what we last
// sent and push only the CHANGED ones to Pandore : so its UI mirrors ours (a
// modulator sweeping opacity, a scene recall, a hand on a slider). Symmetric
// with the inbound map: same `/opsia/...` addresses, same 0..1 convention.

// One memory per destination (host:port) : each receiver gets everything it has
// not seen yet, so a destination added later syncs from scratch on its own.
const lastSent = new Map<string, Map<string, number>>()
let feedbackTimer: ReturnType<typeof setInterval> | null = null
const EPS = 0.0015 // ~1/650 : below the noise floor of a modulator at rest

function pushFeedback(): void {
  const dests = destsFor('feedback')
  if (!dests.length) return
  const leaves = enumerateLeaves() // once a tick, for every destination
  for (const d of dests) {
    const key = `${d.host}:${d.port}`
    let mem = lastSent.get(key)
    if (!mem) lastSent.set(key, (mem = new Map()))
    const msgs: Array<{ address: string; args: OscArg[] }> = []
    let fresh = 0
    for (const leaf of leaves) {
      if (!leaf.stream) continue
      if (d.prefixes.length && !d.prefixes.some((p) => leaf.path.startsWith(p))) continue
      const prev = mem.get(leaf.path)
      if (prev !== undefined && Math.abs(prev - leaf.value) < EPS) continue
      // Cap the burst on the very first pass (nothing cached) so we don't flood.
      // Record as "sent" only AFTER it is sent : a capped leaf cached here would be
      // skipped forever (prev matches value on every later tick).
      if (prev === undefined && fresh > 96) continue
      if (prev === undefined) fresh++
      const arg: OscArg = leaf.int ? { type: 'i', value: Math.round(leaf.value) } : { type: 'f', value: leaf.value }
      msgs.push({ address: leaf.path, args: [arg] })
      if (leaf.alias) msgs.push({ address: leaf.alias, args: [arg] })
      mem.set(leaf.path, leaf.value)
    }
    if (msgs.length) sendOscBatch(d.host, d.port, msgs)
  }
  // forget destinations that are gone (their next return starts from scratch)
  if (lastSent.size > dests.length) for (const k of [...lastSent.keys()]) if (!dests.some((d) => `${d.host}:${d.port}` === k)) lastSent.delete(k)
}

/** Start/stop the outbound feedback loop to match the store's oscOut config. */
export function applyOscOutput(): void {
  const st = useStore.getState()
  if (feedbackTimer) {
    clearInterval(feedbackTimer)
    feedbackTimer = null
  }
  lastSent.clear() // force a full resend on (re)start so every receiver syncs from scratch
  if (st.oscOutEnabled) {
    feedbackTimer = setInterval(pushFeedback, Math.max(40, st.oscOutIntervalMs || 100))
  }
}

// ── OSCQuery WebSocket value-stream ──────────────────────────────────
// Same diff-and-send idea as outbound feedback, but the transport is the
// OSCQuery WS (for web / no-UDP clients) and it runs ONLY while a client is
// attached : the main process flips wsActive via onOscQueryWsActive.

const wsLastSent = new Map<string, number>()
let wsTimer: ReturnType<typeof setInterval> | null = null

function pushWsValues(): void {
  const updates: Array<{ path: string; value: number }> = []
  for (const leaf of enumerateLeaves()) {
    if (!leaf.stream) continue
    const prev = wsLastSent.get(leaf.path)
    if (prev !== undefined && Math.abs(prev - leaf.value) < EPS) continue
    wsLastSent.set(leaf.path, leaf.value)
    updates.push({ path: leaf.path, value: leaf.value })
  }
  if (updates.length) window.api.oscQueryValues(updates)
}

/** Subscribe to WS-client presence and run the value-stream only when attached. */
export function initOscQueryStream(): () => void {
  return window.api.onOscQueryWsActive((active) => {
    if (wsTimer) {
      clearInterval(wsTimer)
      wsTimer = null
    }
    wsLastSent.clear() // a fresh client gets a full snapshot on its first tick
    if (active) wsTimer = setInterval(pushWsValues, 100)
  })
}
