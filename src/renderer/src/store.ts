// Zustand store : the renderer's single source of truth.
// Holds the theme (design system lifted from dataFLOU) and the live
// CompositionState (four layers + master rack + transport). The Compositor
// engine reads this on each frame; OSC / modulators mutate it through the
// same actions the UI uses, so there's one path for every parameter change.

import { create } from 'zustand'
import type {
  BackgroundState,
  BlendMode,
  CompositionState,
  FxBlendArea,
  FxInstance,
  FxScope,
  LayerCoupling,
  LayerMask,
  LayerState,
  ModAssignment,
  ModMode,
  ModShape,
  ModTarget,
  ModulatorConfig,
  SceneEntry,
  SceneTags,
  SequenceState,
  Session,
  SoniSeq,
  SoniSeqStep,
  SoniSeqRate,
  SoniKeySeq,
  SoniKeyStep,
  SidechainRef,
  SourceSlot,
  World, LightPath } from '@shared/types'
import type { MetaKnobState, MidiBinding, BodyControlConfig, BodyRuleSource, AudioLayerSlot, AudioLayerState, HandGestureLog } from '@shared/types'
import { parsePick, pickKey, type ChPick } from './audio/channelPick'
import { formatKey, parseFormat, type AudioFormat } from './audio/audioFormat'
import type { MappingScope, OscAlias, OscBinding, SessionMappings } from '@shared/types'
import { sanitizeMidiMap, sanitizeOscMap, sessionMappingsOut } from './mappingModel'
import type { Assemblage, AssembleCorpus, AssembleParams } from '@shared/assemble'
import type { IdleReturn, LaunchQuantize, RuleTimeline, SeqLanes } from '@shared/types'
import { loadRuleTimeline, makeDefaultSeqLanes, sanitizeRuleTimeline, sanitizeSeqLanes } from './engine/ruleSeqModel'
import type { ResolumeMap, ResoOutput, ResoInput, ResoCell, ResoSession } from '@shared/resolume'
import { DF_DEFAULT_CONFIG, cleanPublish, cleanSessionWires, type DfConfig, type DfSessionWire } from '@shared/dataflou'
import { loadOscDests, makeDest, saveOscDests, type OscDest } from './oscDests'
import { cleanAlias, loadOscAliases, saveOscAliases } from './oscAliases'
import { LOOP_BLENDS, LOOP_SYNCS, type LoopBlend } from '@shared/types'
import { LOOP_DELAY_MAX_MS } from './engine/loopDelay'
import { isLayerRackKind, LAYER_RACK_PROP, layerRackOf } from './layerRack'
import { LOOP_RECIPE_BY_ID, LOOP_START } from './loopRecipes'
import { defaultResolumeMap, resoCatalogue, RESO_SNAPSHOTS } from '@shared/resolume'
import type { DomeConfig } from '@shared/dome'
import type { NdiConfig, NdiStatus } from '@shared/ndi'
import { sanitizeNdiConfig, idleNdiStatus } from '@shared/ndi'
import { DOME_MOD_RANGE, sanitizeDome } from '@shared/dome'
import { OUT_IDENTITY, OUTX_MOD_RANGE, sanitizeOutXform, type OutXform } from '@shared/outXform'
import {
  GROUP_PREFIX,
  GROUP_TUNE_DEFAULT,
  LIGHT_MOD_RANGE,
  LOOK_DEFAULT as LIGHT_LOOK_DEFAULT,
  profilePatch,
  sanitizeGroupTune,
  sanitizeProfile,
  type GroupTune,
  SESSION_DEFAULT as LIGHTS_SESSION_DEFAULT,
  sanitizeFixture,
  sanitizeLightsSession,
  sanitizeLook,
  sanitizeMaster as sanitizeLightsMaster,
  sanitizeOutput,
  sanitizeRig,
  sanitizeTune,
  type LightFixture,
  type LightKind,
  type LightLook,
  type LightProfile,
  type LightOutput,
  type LightOutputKind,
  type LightRig,
  type LightsMaster,
  type LightsSession,
  type LightTune
} from '@shared/lights'
import { addressedInOrder, chainOf, lightsFromLine, duplicate, kindPatch, loadSetupName, loadSetups, persistSetupName, persistSetups, readSetup, withProfile, type LightSetup, lightBaseValue, loadRig, newFixture, newOutput, persistRig, rowOf } from './lights/lightStore'
import { showLooks } from './lights/lightShows'
import { CX_MOD_RANGE, cxBaseValue, cxSetValue, sanitizeSetup, type CxModField, type CxSetup } from '@shared/complexOut'
import { loadInSession, loadSetup, saveInSession, saveLive, saveSetup } from './complex/cxSaved'
import { auBaseOf, auFileField, auSpan, auTargetAlive } from '@shared/auMod'
import { defaultVoicePlaces, sanitizeSpaceConfig, sanitizeVoicePlaces, validSpaceHost, type SpaceConfig, type SpaceVoice, type VoicePlace } from '@shared/spatial'
import { defaultInputs, inputsForShader } from './shaders/isf/inputs'
import { SHADER_BY_ID } from './shaders/isf'
import { PRESETS_BY_ID } from './shaders/isf/presets'
import { pickLayer, playingLayers, type LayerPick } from './shaders/isf/masterPresets'
import { canHostFx } from './fxScopes'
import { modTargetKey, partOf } from './modKey'
import { colorOf, hsvaOf, PART_INDEX } from './engine/colorParts'
import { graftPins, isPinnedTarget, keepPersistent, keepPinnedUnits, keepSonifyPins, layerPin, movePins, sameDeep, slotPin, SONIFY_PIN } from './persist'
import { defaultAssembleParams, fitWeights } from '@shared/assemble'
import { corpusMap } from './assemble/match'
import { BLEND_MODES, BODY_PAGE_FRAME, COMPLEX_PAGE_FRAME, DEFAULT_LAYER_VARY, FX_OPACITY_INPUT, MAX_MOD_ASSIGNMENTS, META_KNOB_COUNT, META_MAX_DESTS, OUTPUT_PAGE_FRAME, SEQUENCE_PAGE_FRAME, SONIFY_PAGE_FRAME } from '@shared/types'
import { DEFAULT_TAKEOVER, makeDefaultModulator, makeDefaultModulators, modEngine } from './engine/modulation'
import { sanitizeModShape } from './engine/modShape'
import { sanitizeEnvTrigger } from './engine/envTrigger'
import { sanitizeBodyMod } from './engine/bodyClutch'
import { samePattern, sanitizeSteps } from './engine/stepSeq'
import { DEPTH_RES_DEFAULT, DEPTH_RES_STEPS } from './engine/depthEstimate'
import { beginSceneMorph, beginRelayMorph, cancelMorph, requestPrefetch, requestSceneChange, sceneMorphWith, transitionTo } from './morph'
import { cancelSonifyTween, soniPushHeld } from './audio/soniTween'
import { sanitizeTransition, TRANSITION_DEFAULT, type Transition } from '@shared/transition'
import { DEFAULT_LIGHT_PATH } from './lightPath'
import { autoSurfacePos } from './surface'
import { defaultSoniConfig, sessionSonify, sonifyEngine, type SoniConfig } from './audio/sonify'
import { noteSpaceSceneGlide, sceneSpaceOf } from './audio/spaceScene'
import { audioLayer, defaultAudioLayer, NOT_ARMED, sanitizeAudioLayer, type AudioLayerArmed } from './audio/audioLayer'
import { emitSessionLoaded } from './sessionEvents'
import { noteMorphSweep } from './morphSweep'
import { tempoEdited } from './tempoEvents'
import { playEdited } from './playEvents'
import { fadeBlack } from './black'
import { cancelLaunches, isLaunchQ, launchOnBeat, launching } from './launch'
import { requestThumb, validThumb } from './thumbs'
import { cueShownComposition, setCueMixBase } from './engine/cueMod'
import { controlBus, controlKeyOf } from './engine/controlBus'
import { registerUserShader, remapShaderIds, userShaderId, userShaderIdsIn, type UserShaderInfo } from './shaders/userShaders'
import { makeDefaultKeySeq, sanitizeKeySeq } from './audio/soniKeyModel'
import { isSoniRate } from './audio/soniClock'
import { resetCouplingState } from './engine/coupling'
import {
  adoptLegacyWorldMod, applyWorldToComposition, BUILTIN_WORLDS, cloneWorld, deriveSceneTags, dropWorldKeys, isWorldRow,
  sanitizeWorld, sanitizeWorldBase, sansBlur, worldFromComposition, worldModIndex, worldRouteSkip
} from './worlds'
import { setWorldAmountBase } from './engine/worldAmount'
import { showToast } from './components/Toast'
import { fxUnitDesc, fxUnitValue, isFxUnitInput, withFxUnitValue } from './fxUnit'

// User worlds (builtin === false) persist to localStorage; built-ins ship in code.
export function saveUserWorlds(worlds: World[]): void {
  try {
    localStorage.setItem('opsia.userWorlds', JSON.stringify(worlds.filter((w) => !w.builtin)))
  } catch {
    /* quota / serialization : non-fatal */
  }
}
// A stored user world goes through sanitizeWorld (numbers finite and in range,
// the coupling and the audio routing well formed) : a World edited into nonsense
// can never break the page or the picture, at this launch or the next. One that
// is not a World at all (no id), or reuses a built-in's id, is dropped.
function loadWorlds(): World[] {
  try {
    const u = JSON.parse(localStorage.getItem('opsia.userWorlds') || '[]')
    const out = [...BUILTIN_WORLDS]
    for (const raw of Array.isArray(u) ? u : []) {
      const w = sanitizeWorld(raw)
      if (w && !out.some((x) => x.id === w.id)) out.push({ ...w, builtin: false })
    }
    return out
  } catch {
    return [...BUILTIN_WORLDS]
  }
}
// Add a World to the bank if its id isn't already present (session/scene
// restore of a world this install doesn't have), sanitized first. Persists
// user worlds.
function ensureWorld(worlds: World[], w: World | null | undefined): World[] {
  const clean = sanitizeWorld(w)
  if (!clean || worlds.some((x) => x.id === clean.id)) return worlds
  const merged = [...worlds, { ...clean, builtin: false }]
  saveUserWorlds(merged)
  return merged
}
// The World a session or scene names, when the bank has it (else the one active).
function worldIdIn(worlds: World[], w: World | null | undefined, cur: string): string {
  return w && typeof w.id === 'string' && worlds.some((x) => x.id === w.id) ? w.id : cur
}
// The user changes the World's modulator, or one of its bindings : from then on
// it is theirs, and no World takes it back or deletes it.
function releaseWorldMod(mods: ModulatorConfig[], i: number): ModulatorConfig[] {
  if (!mods[i]?.fromWorld) return mods
  return mods.map((m, j) => {
    if (j !== i) return m
    const { worldRows: _rows, ...rest } = m
    return { ...rest, fromWorld: false }
  })
}
// ...the modulator a binding rides, when that one is the World's.
function releaseWorldModOfRow(c: CompositionState, id: string): ModulatorConfig[] {
  const a = c.modMatrix.find((x) => x.id === id)
  return a ? releaseWorldMod(c.modulators, a.mod) : c.modulators
}
function uniqueWorldName(worlds: World[], base: string): string {
  const names = new Set(worlds.map((w) => w.name))
  if (!names.has(base)) return base
  for (let i = 2; i < 999; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`
  return `${base} ${Date.now()}`
}
import {
  collectFloatTargets,
  dealBlendArea,
  randomMetaKnobs,
  randomizeBackground,
  randomizeComposition,
  randomizeInputs,
  jitterLayer,
  randomizeRack,
  loopFromRecipe,
  randomizeSingleLayer,
  randomLayerBlend,
  seedRandomStart,
  themedMotion,
  varyComposition,
  type RandomizeScope
} from './randomize'
import { BG_DEFAULT_SPEED, BG_SPEED_MAX, BG_SOURCES } from './bgPresets'
import { GEN_INIT, THEME_BY_ID, motionFor, type Theme } from './themes'
import { takesModelFile, takesSourceFile } from './modelSources'

export type { FxScope }

// ── Themes (lifted from dataFLOU; palettes live in styles.css) ────────
export type ThemeName =
  | 'nature'
  | 'studio'
  | 'warm'
  | 'graphite'
  | 'cream'
  | 'paper'
  | 'dark'
  | 'light'
  | 'pastel'
  | 'reaper'
  | 'smooth'
  | 'hydra'
  | 'darkside'
  | 'solaris'
  | 'flame'
  | 'analog'

export const THEME_ORDER: ThemeName[] = [
  'studio',
  'warm',
  'graphite',
  'nature',
  'cream',
  'paper',
  'dark',
  'hydra',
  'darkside',
  'solaris',
  'flame',
  'analog',
  'smooth',
  'reaper',
  'pastel',
  'light'
]

// Themes that opt into the bespoke "rich" UI surface (console-readout
// numerics, etc.). Consumed by BoundedNumberInput.
export const RICH_THEMES: ReadonlySet<ThemeName> = new Set<ThemeName>(['nature', 'cream'])
export function isRichTheme(t: ThemeName): boolean {
  return RICH_THEMES.has(t)
}

// Palinopsia's default: near-black canvas, one accent : restraint as
// identity (brief §1). Studio is the neutral matte surface the
// instrument ships on out of the box.
const DEFAULT_THEME: ThemeName = 'studio'

// Old theme ids renamed over time : migrate rather than silently dropping whoever
// had one selected back to the default. ('studio-dark'→'studio', 'paper-light'→'paper',
// 'warm-charcoal'→'warm'.)
export function migrateThemeName(raw: string | null | undefined): ThemeName | null {
  if (!raw) return null
  const map: Record<string, ThemeName> = {
    'warm-charcoal': 'warm',
    'studio-dark': 'studio',
    'paper-light': 'paper'
  }
  return (map[raw] ?? raw) as ThemeName
}

function loadTheme(): ThemeName {
  const saved = migrateThemeName(localStorage.getItem('opsia.theme'))
  return saved && THEME_ORDER.includes(saved) ? saved : DEFAULT_THEME
}

function applyTheme(t: ThemeName): void {
  document.documentElement.setAttribute('data-theme', t)
}

// ── Composition factory ───────────────────────────────────────────────
// ── Resolume mapper helpers ─────────────────────────────────────────────
// Fields that stay editable while the mapping is locked : sending on/off, the
// destination and rate, and the scene-follow switch are performance controls.
const RESO_LOCK_FREE = new Set(['enabled', 'host', 'port', 'rateHz', 'locked', 'sceneColumns', 'columnOffset'])
const RESO_DEFAULT_ROWS = (): string[] => [
  'mod:1', 'mod:2', 'mod:3', 'mod:4', 'mod:5', 'mod:6', 'mod:7', 'mod:8',
  'vision:brightness', 'vision:motion', 'vision:contrast', 'vision:edges', 'vision:warmth', 'vision:hue',
  'audio:level', 'audio:transient', 'audio:centroid', 'audio:noisiness'
]
function freshInput(source: string): ResoInput {
  return { id: Math.random().toString(36).slice(2, 10), source, smooth: 0.15, gain: 1 }
}
function sanitizeResolume(raw: unknown): ResolumeMap {
  const d = defaultResolumeMap()
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<ResolumeMap>
  const arr = <T,>(v: unknown, fb: T[]): T[] => (Array.isArray(v) ? (v as T[]) : fb)
  const snaps = arr<ResoCell[] | null>(r.snapshots, d.snapshots)
  return {
    ...d,
    ...r,
    host: typeof r.host === 'string' && r.host ? r.host : d.host,
    port: Number.isFinite(r.port) ? Math.max(1, Math.min(65535, Number(r.port))) : d.port,
    rateHz: Number.isFinite(r.rateHz) ? Math.max(1, Math.min(120, Number(r.rateHz))) : d.rateHz,
    inputs: arr<ResoInput>(r.inputs, []),
    outputs: arr<ResoOutput>(r.outputs, []),
    cells: arr<ResoCell>(r.cells, []),
    folded: arr<string>(r.folded, []),
    snapshots: Array.from({ length: RESO_SNAPSHOTS }, (_, i) => snaps[i] ?? null),
    session: r.session ?? null
  }
}
// The dataflou mesh section : on/off, this node's name and universe (per
// machine, like OSC). The node itself runs in main (src/main/dataflou).
function loadDataflou(): DfConfig {
  try {
    const raw = localStorage.getItem('opsia.dataflou')
    if (raw) {
      const j = JSON.parse(raw) as Partial<DfConfig>
      return {
        enabled: !!j.enabled,
        label: typeof j.label === 'string' && j.label.trim() ? j.label.slice(0, 32) : DF_DEFAULT_CONFIG.label,
        universe: typeof j.universe === 'string' && j.universe.trim() ? j.universe.slice(0, 32) : DF_DEFAULT_CONFIG.universe,
        // What the node publishes. Before v3 every parameter was on the mesh,
        // the actions on a second node : from v3 one node, the Macro knobs alone
        // until more is chosen (the section's publish list).
        publish: (j as { v?: number }).v === 3 ? cleanPublish(j.publish) : [...DF_DEFAULT_CONFIG.publish],
        // (and what its saved wires play, the first time the node runs : the
        // update must not cut a wire)
        ...((j as { v?: number }).v !== 3 || j.migrate ? { migrate: true } : {}),
        ...(j.sceneRecall === true ? { sceneRecall: true } : {})
      }
    }
  } catch {
    /* fall through to the defaults */
  }
  return { ...DF_DEFAULT_CONFIG }
}
function loadResolume(): ResolumeMap {
  try {
    const raw = localStorage.getItem('opsia.resolume')
    if (raw) return sanitizeResolume(JSON.parse(raw))
  } catch {
    /* fall through to a fresh mapping */
  }
  return { ...defaultResolumeMap(), inputs: RESO_DEFAULT_ROWS().map(freshInput) }
}
/** Recording choices, per machine (like the NDI config) : the delivery format
 *  and the frame rate a real-time format records at. */
export interface RecordPrefs {
  format: string
  fps: 30 | 60
}
function loadRecordPrefs(): RecordPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem('opsia.record') ?? 'null') as Partial<RecordPrefs> | null
    return { format: typeof raw?.format === 'string' ? raw.format : 'mp4-h264', fps: raw?.fps === 60 ? 60 : 30 }
  } catch {
    return { format: 'mp4-h264', fps: 30 }
  }
}
function loadNdi(): NdiConfig {
  try {
    const raw = localStorage.getItem('opsia.ndi')
    if (raw) return sanitizeNdiConfig(JSON.parse(raw))
  } catch {
    /* defaults */
  }
  return sanitizeNdiConfig(null)
}
function loadSpace(): SpaceConfig {
  try {
    const raw = localStorage.getItem('opsia.space')
    if (raw) return sanitizeSpaceConfig(JSON.parse(raw))
  } catch {
    /* defaults */
  }
  return sanitizeSpaceConfig(null)
}
// Saved a moment after the last change : OSC and the sliders move it often.
let spaceSave = 0
function persistSpace(c: SpaceConfig): SpaceConfig {
  window.clearTimeout(spaceSave)
  spaceSave = window.setTimeout(() => {
    try { localStorage.setItem('opsia.space', JSON.stringify(c)) } catch { /* quota */ }
  }, 300)
  return c
}
// Flash safety's default (mild), and the tighter one the dome takes while the
// performer has left it there (strong : setDome).
const STROBE_SAFE_DEFAULT = 0.35
const STROBE_SAFE_DOME = 0.7
function loadDome(): DomeConfig {
  try {
    const raw = localStorage.getItem('opsia.dome')
    // The mapping is remembered; the dome itself always starts OFF, and so does
    // its alignment grid (a setup aid : never left burned into a show).
    if (raw) return { ...sanitizeDome(JSON.parse(raw)), enabled: false, grid: false }
  } catch {
    /* fresh defaults */
  }
  return sanitizeDome(null)
}
function persistDome(d: DomeConfig): DomeConfig {
  try {
    localStorage.setItem('opsia.dome', JSON.stringify(d))
  } catch {
    /* ignore quota */
  }
  return d
}
function persistResolume(r: ResolumeMap): ResolumeMap {
  try {
    localStorage.setItem('opsia.resolume', JSON.stringify(r))
  } catch {
    /* a full quota must never break an edit */
  }
  return r
}

const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2)

function emptySlot(): SourceSlot {
  return { kind: 'none', shaderId: null, inputs: {} }
}

function makeLayer(sourceShaderId: string | null = null): LayerState {
  return {
    id: uid(),
    sourceA: sourceShaderId
      ? { kind: 'generator', shaderId: sourceShaderId, inputs: {} }
      : emptySlot(),
    sourceB: null,
    sourceAFx: [],
    sourceBFx: [],
    fx: [],
    loopFx: [],
    blend: 'add',
    opacity: 1,
    mute: false,
    solo: false,
    feedback: false,
    feedbackAmount: 0.6,
    sourceMix: 0.5,
    sourceBlend: 'normal',
    harmony: 0,
    speed: 1,
    coupling: { mode: 'off', amount: 0.5, tightness: 0.7, feature: 'transient' },
    mask: makeDefaultMask()
  }
}

/** Default per-layer mask : off (mode 0). */
export function makeDefaultMask(): LayerMask {
  return {
    mode: 0, invert: false, soft: 0.1,
    lumaLo: 0.2, lumaHi: 1.0,
    angle: 0, pos: 0.5,
    cx: 0.5, cy: 0.5, size: 0.4, aspect: 1, round: 1
  }
}

// The always-on master Vibe Palette (pinned last in the master rack): the
// color-MASTERING stage : palette map + built-in saturation / contrast /
// gamma / sharpen. Default: black background, white recoloring, neutral tone.
export function makeVibePalette(): FxInstance {
  return {
    id: uid(),
    shaderId: 'fx-vibe',
    enabled: true,
    locked: true,
    inputs: {
      stops: 2,
      blend: 1,
      dither: 0,
      mixSrc: 0.5,
      autoLevel: 0,
      saturation: 1,
      contrast: 1,
      gamma: 1,
      sharpen: 0,
      splitTone: 0,
      colorA: [0.0, 0.0, 0.0, 1],
      colorB: [1.0, 1.0, 1.0, 1]
    }
  }
}

// The always-on Context depth finalizer : pinned AFTER the Vibe Palette at the
// very end of the master rack. Adds trails, bloom, a key light, haze and a
// depth vignette. Defaults are a gentle, lifelike amount (not a passthrough).
export function makeContext(): FxInstance {
  return {
    id: uid(),
    shaderId: 'fx-context',
    enabled: true,
    locked: true,
    // Loads on the "Clean" preset : a near-passthrough whisper of depth, not
    // an intense default (turn it up or pick a preset via C / Shift+C).
    inputs: {
      trails: 0,
      blur: 0,
      bloom: 0.1,
      depth: 0.12,
      haze: 0,
      atmosphere: [0.5, 0.58, 0.72, 1],
      lightGlow: 0,
      lightSize: 0.5,
      lightColor: [1.0, 0.92, 0.8, 1],
      light: [0.5, 0.55]
    }
  }
}

// The always-on Finalizer : the last master stage after Context. A final
// grade (levels) + sharpen + physically-modelled grain over the whole output.
// Neutral at defaults (a whisper of film grain, everything else identity).
export function makeFinalizer(): FxInstance {
  return {
    id: uid(),
    shaderId: 'fx-finalizer',
    enabled: true,
    locked: true,
    inputs: {
      black: 0,
      white: 1,
      gamma: 1,
      rGain: 1,
      gGain: 1,
      bGain: 1,
      alpha: 1,
      sharpen: 0,
      character: 1,
      grain: 0.06,
      grainSize: 1.5,
      chroma: 0,
      parasites: 0.1,
      // Present on every finalizer made since film damage stopped needing Film
      // Hold : the marker normalizeComposition's one-time migration looks for.
      filmGauge: 1
    }
  }
}

// The Cameraless / direct-film input names on the Finalizer. Removing these keys
// drops the finalizer back to a clean grade (they fall to their neutral ISF
// defaults : hold off, no dust / scratch). Used by New to open a
// blank slate even when the active World is a direct-film mode : Griffé / Peint
// / Pressé inject filmHold + dust via applyWorldToComposition, which is what
// used to make a New session open with drawn-film "rectangles" over the picture.
const FINALIZER_FILM_KEYS = [
  'filmHold', 'filmRate', 'filmJitter', 'filmBoil', 'filmFlutter',
  'filmBlank', 'filmBlankMode', 'filmDust', 'filmScratch', 'filmGauge', 'filmDirt',
  'filmGranule', 'filmSplice'
] as const

export function clearFinalizerFilm(c: CompositionState): CompositionState {
  const film = new Set<string>(FINALIZER_FILM_KEYS)
  // The World's film goes with it : nothing of it is left for the World amount to fade.
  return {
    ...dropWorldKeys(c, film),
    master: (c.master ?? []).map((f) =>
      f.shaderId === 'fx-finalizer'
        ? { ...f, inputs: { ...Object.fromEntries(Object.entries(f.inputs).filter(([k]) => !film.has(k))), filmGauge: 1 } }
        : f
    )
  }
}

// ── A camera's mirror, per camera, on this computer ──
// A camera opens in the SELFIE view (turned left to right : raise your left arm,
// it shows on the left of the screen), as a performer in front of it expects;
// the picture as a camera sends it is the other way round. The mirror chosen in
// a camera's framing is kept for THAT camera (by its name) and used every time it
// is opened again here : a capture card or a camera filming the stage is set to
// off once. Screens and NDI are left alone (never mirrored by default).
const CAMERA_MIRROR_KEY = 'opsia.cameraMirror'
type Mirror = 'off' | 'x' | 'y' | 'xy'
function cameraKeyOf(spec: string, name: string): string | null {
  if (spec === 'webcam') return 'webcam'
  if (spec.startsWith('device:') && !spec.startsWith('device:avf:')) return `device:${name || spec.slice(7)}`
  if (spec.startsWith('device:avf:')) return spec
  return null
}
function cameraMirror(spec: string, name: string): Mirror | null {
  const k = cameraKeyOf(spec, name)
  if (!k) return null
  try {
    const v = (JSON.parse(localStorage.getItem(CAMERA_MIRROR_KEY) ?? '{}') as Record<string, Mirror>)[k]
    if (v === 'x' || v === 'y' || v === 'xy' || v === 'off') return v
  } catch {
    /* storage blocked : the default */
  }
  return 'x' // the selfie view
}
function rememberCameraMirror(spec: string, name: string, m: Mirror): void {
  const k = cameraKeyOf(spec, name)
  if (!k) return
  try {
    const all = JSON.parse(localStorage.getItem(CAMERA_MIRROR_KEY) ?? '{}') as Record<string, Mirror>
    all[k] = m
    localStorage.setItem(CAMERA_MIRROR_KEY, JSON.stringify(all))
  } catch {
    /* storage blocked : this time only */
  }
}

export function makeDefaultMetaKnobs(): MetaKnobState[] {
  return Array.from({ length: META_KNOB_COUNT }, (_, i) => ({
    name: `Knob ${i + 1}`,
    value: 0,
    smoothMs: 10, // masks MIDI's 1/127 steps without perceptible lag
    curve: 'linear' as const,
    midiCc: null,
    destinations: []
  }))
}

// A random NON-WHITE solid ground : varied hue, moderate saturation/value so a
// fresh session always opens on a different tinted backdrop (never pure white).
function randomBgColor(): [number, number, number, number] {
  const h = Math.random()
  const s = 0.35 + Math.random() * 0.5 // 0.35..0.85
  const v = 0.28 + Math.random() * 0.44 // 0.28..0.72 : never washes to white
  const i = Math.floor(h * 6), f = h * 6 - i
  const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s)
  const rgb =
    i % 6 === 0 ? [v, t, p] :
    i % 6 === 1 ? [q, v, p] :
    i % 6 === 2 ? [p, v, t] :
    i % 6 === 3 ? [p, q, v] :
    i % 6 === 4 ? [t, p, v] : [v, p, q]
  return [rgb[0], rgb[1], rgb[2], 1]
}

// The Background slab's default : a solid ground (a canvas to build on / key
// against), a RANDOM non-white colour each new session. Old sessions with no
// background normalize to the BLANK (off) one so loading them isn't washed out.
export function makeDefaultBackground(): BackgroundState {
  return {
    source: { kind: 'generator', shaderId: 'solid-color', inputs: { gradient: 0, color: randomBgColor() } },
    fx: [],
    opacity: 1,
    speed: BG_DEFAULT_SPEED,
    depth: 0
  }
}
export function makeBlankBackground(): BackgroundState {
  return { source: emptySlot(), fx: [], opacity: 1, speed: BG_DEFAULT_SPEED, depth: 0 }
}

// A persisted field-macro value (0.5 neutral default).
// Debounced macro persistence : OSC streams the field/temperament macros at
// message rate, and a synchronous localStorage write per message blocks the
// renderer thread. The live value hits the store immediately; the disk write
// trails by 250ms of quiet.
const persistTimers = new Map<string, ReturnType<typeof setTimeout>>()
let sonifyPersistTimer: ReturnType<typeof setTimeout> | null = null
function persistSonify(cfg: SoniConfig): void {
  if (sonifyPersistTimer) clearTimeout(sonifyPersistTimer)
  sonifyPersistTimer = setTimeout(() => {
    sonifyPersistTimer = null
    try {
      localStorage.setItem('opsia.sonify', JSON.stringify({ ...cfg, on: false }))
    } catch {
      // Quota : the patch still works this session, it just won't survive a restart.
      console.warn('[sonify] could not persist the config (quota)')
    }
  }, 250)
}

function makeDefaultSoniSeq(): SoniSeq {
  return {
    on: false,
    stepMs: 1000,
    len: 8,
    cur: 0,
    mode: 'forward',
    bounceDecay: 60,
    bias: 0,
    edge: 'wrap',
    steps: Array.from({ length: 16 }, () => ({
      voices: [false, false, false, false, false, false, false, false, false, false, false, false],
      preset: ''
    }))
  }
}
let soniSeqPersistTimer: ReturnType<typeof setTimeout> | null = null
function persistSoniSeq(sq: SoniSeq): void {
  if (soniSeqPersistTimer) clearTimeout(soniSeqPersistTimer)
  soniSeqPersistTimer = setTimeout(() => {
    soniSeqPersistTimer = null
    try {
      // Runtime toggles (on/cur) never persist : the sequence opens paused at 0.
      localStorage.setItem('opsia.soniSeq', JSON.stringify({ ...sq, on: false, cur: 0 }))
    } catch {
      console.warn('[soniSeq] could not persist (quota)')
    }
  }, 250)
}
/** A scene's places for the voices, as the room's new state (null : the scene
 *  has none, or Sonify is persistent : the room stays as it is). The room
 *  glides there over `ms` (spaceScene.ts). */
function sceneSpaceIn(s: { space: SpaceConfig; pins: string[] }, scene: SceneEntry, ms: number): SpaceConfig | null {
  if (!scene.space || typeof scene.space !== 'object' || s.pins.includes(SONIFY_PIN)) return null
  noteSpaceSceneGlide(s.space.voices, ms)
  return persistSpace({ ...s.space, voices: sanitizeVoicePlaces(scene.space) })
}
/** The voices' places as a session saves them : the Synth's left out while it
 *  is its default (a session that never used it saves what it always did). */
function sessionSpaceVoices(v: Record<SpaceVoice, VoicePlace>): Record<SpaceVoice, VoicePlace> {
  const d = defaultVoicePlaces().synth
  const s = v.synth
  if (!s || s.traj || (Object.keys(d) as Array<keyof VoicePlace>).some((k) => s[k] !== d[k])) return v
  const out = { ...v } as Partial<Record<SpaceVoice, VoicePlace>>
  delete out.synth
  return out as Record<SpaceVoice, VoicePlace>
}
function sanitizeSoniSeq(raw: unknown, fallback: SoniSeq): SoniSeq {
  if (!raw || typeof raw !== 'object') return fallback
  const d = makeDefaultSoniSeq()
  const s = raw as Partial<SoniSeq>
  const steps = Array.isArray(s.steps)
    ? d.steps.map((ds, i) => {
        const st = s.steps![i] as Partial<SoniSeqStep> | undefined
        return {
          // 8 = saved before the Collage voice, 9 before Signal : padded, the
          // newer voices stay off in those steps.
          // 10 before the Assemblage voice, 11 before the Synth.
          voices: Array.isArray(st?.voices) && st!.voices.length >= 8 && st!.voices.length <= 12
            ? [...st!.voices.map(Boolean), false, false, false, false].slice(0, 12)
            : ds.voices,
          preset: typeof st?.preset === 'string' ? st!.preset : ''
        }
      })
    : fallback.steps
  return {
    on: false, // never auto-run on load
    cur: 0,
    rate: isSoniRate(s.rate) ? s.rate : 'free',
    stepMs: typeof s.stepMs === 'number' ? Math.max(30, Math.min(20000, s.stepMs)) : fallback.stepMs,
    len: typeof s.len === 'number' ? Math.max(2, Math.min(16, s.len | 0)) : fallback.len,
    mode: s.mode === 'bounce' || s.mode === 'drift' ? s.mode : 'forward',
    bounceDecay: typeof s.bounceDecay === 'number' ? Math.max(0, Math.min(100, s.bounceDecay)) : fallback.bounceDecay,
    bias: typeof s.bias === 'number' ? Math.max(-100, Math.min(100, s.bias)) : fallback.bias,
    edge: s.edge === 'reflect' ? 'reflect' : 'wrap',
    steps
  }
}
// The key sequencer (root / scale over time) : the same machine-local memory
// as the step sequence, saved stopped.
let soniKeySeqPersistTimer: ReturnType<typeof setTimeout> | null = null
function persistSoniKeySeq(ks: SoniKeySeq): void {
  if (soniKeySeqPersistTimer) clearTimeout(soniKeySeqPersistTimer)
  soniKeySeqPersistTimer = setTimeout(() => {
    soniKeySeqPersistTimer = null
    try {
      localStorage.setItem('opsia.soniKeySeq', JSON.stringify({ ...ks, on: false }))
    } catch {
      console.warn('[soniKeySeq] could not persist (quota)')
    }
  }, 250)
}
function loadSoniKeySeq(): SoniKeySeq {
  try {
    const raw = localStorage.getItem('opsia.soniKeySeq')
    return raw ? sanitizeKeySeq(JSON.parse(raw), makeDefaultKeySeq()) : makeDefaultKeySeq()
  } catch {
    return makeDefaultKeySeq()
  }
}

function loadSoniSeq(): SoniSeq {
  try {
    const raw = localStorage.getItem('opsia.soniSeq')
    return raw ? sanitizeSoniSeq(JSON.parse(raw), makeDefaultSoniSeq()) : makeDefaultSoniSeq()
  } catch {
    return makeDefaultSoniSeq()
  }
}

// Machine-local MIDI Learn bindings (everything except the Meta knobs' CCs,
// which travel with the session). Malformed entries are dropped, not fatal.
function loadMidiMap(): Record<string, MidiBinding> {
  try {
    // (the same reading a session's mappings get : bend / pressure kinds and
    // the pickup choice kept, anything malformed dropped)
    const out = sanitizeMidiMap(JSON.parse(localStorage.getItem('opsia.midiMap') || '{}'))
    // (the Body rules load from their own key : read their ids from it)
    let rules: Array<{ id: string }> = []
    try {
      const saved = JSON.parse(localStorage.getItem('opsia.bodyControl') || '{}')
      if (Array.isArray(saved.rules)) rules = saved.rules
    } catch { /* no rules : their mappings go */ }
    return dropRuleBindings(out, rules, false)
  } catch {
    return {}
  }
}

// The session's own mappings, from a session file (none in an older file).
function sessionMapsFrom(m: SessionMappings | undefined): {
  sessionMidiMap: Record<string, MidiBinding>
  sessionOscMap: Record<string, OscBinding>
  sessionOscAliases: OscAlias[]
  sessionDfWires: DfSessionWire[]
} {
  const aliases = Array.isArray(m?.aliases) ? m!.aliases.map(cleanAlias).filter((a): a is OscAlias => !!a).slice(0, 256) : []
  return { sessionMidiMap: sanitizeMidiMap(m?.midi), sessionOscMap: sanitizeOscMap(m?.osc), sessionOscAliases: aliases, sessionDfWires: cleanSessionWires(m?.dataflou) }
}

// The MIDI (or OSC) mappings of Body rules that are not there any more (a rule
// box's `rule:<id>`, an action's `act:rule:<id>:…`) : dropped, the map saved
// again (`save` : its localStorage key). The same map when nothing goes. Rules
// are keyed by their id, never their place, so deleting or moving another rule
// never re-targets one. (The session's own mappings keep theirs : a rule not on
// this computer reads "(gone)" there and does nothing.)
function dropRuleBindings<B>(
  map: Record<string, B>,
  rules: ReadonlyArray<{ id: string }>,
  save: string | false = 'opsia.midiMap'
): Record<string, B> {
  const ids = new Set(rules.map((r) => r.id))
  const stale = Object.keys(map).filter((k) => {
    const m = /^(?:rule|act:rule):([^:]+)/.exec(k)
    return !!m && !ids.has(m[1])
  })
  if (!stale.length) return map
  const out = { ...map }
  for (const k of stale) delete out[k]
  if (save) {
    try {
      localStorage.setItem(save, JSON.stringify(out))
    } catch {
      /* quota : the next binding saves it */
    }
  }
  return out
}

// This computer's OSC Learn mappings (the MIDI map's twin, its own key).
function loadOscMap(): Record<string, OscBinding> {
  try {
    const out = sanitizeOscMap(JSON.parse(localStorage.getItem('opsia.oscMap') || '{}'))
    let rules: Array<{ id: string }> = []
    try {
      const saved = JSON.parse(localStorage.getItem('opsia.bodyControl') || '{}')
      if (Array.isArray(saved.rules)) rules = saved.rules
    } catch { /* no rules : their mappings go */ }
    return dropRuleBindings(out, rules, false)
  } catch {
    return {}
  }
}

function saveMap(key: string, map: object): void {
  try {
    localStorage.setItem(key, JSON.stringify(map))
  } catch {
    /* quota : the mappings just won't survive the restart */
  }
}

/** A stored list of short strings (per computer). */
function loadStrList(key: string, max: number): string[] {
  try {
    const a = JSON.parse(localStorage.getItem(key) || '[]') as unknown[]
    return Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 64).slice(0, max) : []
  } catch {
    return []
  }
}

// Where Palinopsia sends : loaded once (oscDests.ts), the first one mirrored below.
const initialOscDests = loadOscDests()

// The reply port of each OSC controller (by its IP), per computer.
function loadOscReplies(): Record<string, { port: number; on: boolean }> {
  try {
    const raw = JSON.parse(localStorage.getItem('opsia.oscReplies') || '{}') as Record<string, { port?: unknown; on?: unknown }>
    const out: Record<string, { port: number; on: boolean }> = {}
    for (const [host, r] of Object.entries(raw ?? {})) {
      const port = Number(r?.port)
      if (host.length <= 64 && Number.isInteger(port) && port >= 0 && port <= 65535) out[host] = { port, on: r?.on !== false }
    }
    return out
  } catch {
    return {}
  }
}

// The last on / off of each Body rule and who made it (setBodyRuleActive) :
// not saved, not reactive. The rule sequencer to come reads it to show a hand's
// override until its next block edge.
const bodyRuleChanges = new Map<string, { on: boolean; source: BodyRuleSource; at: number }>()
export function bodyRuleLastChange(id: string): { on: boolean; source: BodyRuleSource; at: number } | null {
  return bodyRuleChanges.get(id) ?? null
}

/** The FX chain an FX scope names. */
function fxChainOf(st: { composition: CompositionState }, s: FxScope): FxInstance[] | undefined {
  return s.kind === 'master'
    ? st.composition.master
    : s.kind === 'background'
      ? st.composition.background?.fx
      : st.composition.layers[s.layer] && layerRackOf(st.composition.layers[s.layer], s.kind)
}

/** The ISF input a mod target drives : its shader, the stored inputs and the
 *  input name. null for targets that are not an ISF input (Meta knobs, layer
 *  params, video slots, an FX's dry/wet, Sonify). */
function shaderInputOf(
  st: { composition: CompositionState },
  t: ModTarget
): { shaderId: string; inputs: Record<string, number | number[]> | undefined; input: string } | null {
  if (t.kind === 'source') {
    const l = st.composition.layers[t.layer]
    const slot = t.slot === 'A' ? l?.sourceA : l?.sourceB
    return slot?.shaderId ? { shaderId: slot.shaderId, inputs: slot.inputs, input: t.input } : null
  }
  if (t.kind === 'bgSource') {
    const src = st.composition.background?.source
    return src?.shaderId ? { shaderId: src.shaderId, inputs: src.inputs, input: t.input } : null
  }
  if (t.kind === 'fx') {
    if (t.input === FX_OPACITY_INPUT) return null
    const inst = fxChainOf(st, t.scope)?.find((f) => f.id === t.instId)
    if (!inst?.shaderId) return null
    // (its blend and area : the unit's own, read like an input)
    if (isFxUnitInput(t.input)) return { shaderId: inst.shaderId, inputs: { [t.input]: fxUnitValue(inst, t.input) }, input: t.input }
    return { shaderId: inst.shaderId, inputs: inst.inputs, input: t.input }
  }
  return null
}

/** True when a mod target is an on/off toggle (a bool or event input) : both
 *  modulation modes drive a toggle by the same law, so the mul/rep chip shows
 *  a fixed label for it. */
export function isToggleTarget(st: { composition: CompositionState }, t: ModTarget): boolean {
  if (t.kind === 'cx') return t.field === 'on'
  try {
    const r = shaderInputOf(st, t)
    if (!r) return false
    const ty = (fxUnitDesc(r.input) ?? inputsForShader(r.shaderId).find((x) => x.name === r.input))?.type
    return ty === 'bool' || ty === 'event'
  } catch {
    return false
  }
}

/** Normalized (0..1) CURRENT base of a mod target, for assignMod's automatic
 *  mode choice. 0.5 (→ multiply) wherever the base can't be resolved. */
function baseNormForTarget(st: { composition: CompositionState; dome?: DomeConfig; outXform?: OutXform; worldAmount?: number; audioLayer?: AudioLayerState; lightRig?: LightRig; lightsSession?: LightsSession; complexOut?: CxSetup; cue?: { mix: number } }, t: ModTarget): number {
  try {
    if (t.kind === 'meta') return st.composition.metaKnobs[t.knob]?.value ?? 0.5
    if (t.kind === 'cx') {
      if (t.field === 'on') return 0 // a toggle : Replace (it follows the modulator's upper half)
      const b = st.complexOut ? cxBaseValue(st.complexOut, t.who, t.field) : null
      if (b === null) return 0.5
      const r = CX_MOD_RANGE[t.field]
      return (b - r.min) / (r.max - r.min)
    }
    if (t.kind === 'light') {
      const b = st.lightRig && st.lightsSession ? lightBaseValue(st.lightRig, st.lightsSession, t.fixture, t.field) : null
      if (b === null) return 0.5
      const r = LIGHT_MOD_RANGE[t.field]
      return (b - r.min) / (r.max - r.min)
    }
    if (t.kind === 'au') {
      // A pan at the center, a playhead (a place : a multiple of it means
      // little) : Replace, a swing a binding is heard at at once.
      if (t.field === 'playhead') return 0
      const al = st.audioLayer
      const b = al ? auBaseOf(al, t) : null
      if (b === null) return 0.5
      if (t.field === 'pan') return Math.abs(b)
      const r = auSpan(t.field)
      return (b - r.min) / (r.max - r.min)
    }
    if (t.kind === 'dome') {
      if (!st.dome) return 0.5
      const r = DOME_MOD_RANGE[t.field]
      return (st.dome[t.field] - r.min) / (r.max - r.min)
    }
    if (t.kind === 'world') return st.worldAmount ?? 1
    if (t.kind === 'cue') return st.cue?.mix ?? 0
    if (t.kind === 'outx') {
      if (!st.outXform) return 0.5
      const r = OUTX_MOD_RANGE[t.field]
      return (st.outXform[t.field] - r.min) / (r.max - r.min)
    }
    if (t.kind === 'bg') {
      const b = st.composition.background
      if (!b) return 0.5
      return t.field === 'opacity' ? b.opacity : t.field === 'speed' ? (b.speed ?? BG_DEFAULT_SPEED) / BG_SPEED_MAX : (b.depth ?? 0)
    }
    if (t.kind === 'layer') {
      const l = st.composition.layers[t.layer]
      if (!l) return 0.5
      if (t.field === 'opacity') return l.opacity
      if (t.field === 'mix') return l.sourceMix
      const i = BLEND_MODES.indexOf(l.blend)
      return BLEND_MODES.length > 1 ? Math.max(0, i) / (BLEND_MODES.length - 1) : 0.5
    }
    // FX dry/wet opacity is a compositor property, not an ISF input : its base
    // is the unit's opacity (default 1), so a full-wet FX defaults to Multiply.
    if (t.kind === 'fx' && t.input === FX_OPACITY_INPUT) {
      return fxChainOf(st, t.scope)?.find((f) => f.id === t.instId)?.opacity ?? 1
    }
    // video slots, Sonify etc : neutral, keep multiply (their defaults are non-zero)
    const r = shaderInputOf(st, t)
    if (!r) return 0.5
    const d = fxUnitDesc(r.input) ?? inputsForShader(r.shaderId).find((x) => x.name === r.input)
    if (!d) return 0.5
    const raw = r.inputs?.[r.input]
    // A color's part, where the picker shows it. The hue gets Replace : it swings
    // round its place (a multiple of a hue only pulls it toward red).
    const ch = partOf(t)
    if (ch) {
      if (d.type !== 'color' || ch === 'h') return 0
      return hsvaOf(colorOf(raw, d.def))[PART_INDEX[ch]]
    }
    // A toggle : its state. An enum : its place among its values (one sitting on
    // its FIRST value under Multiply could never leave it).
    if (d.type === 'bool' || d.type === 'event') {
      const on = typeof raw === 'number' ? raw : typeof d.def === 'number' ? d.def : 0
      return on >= 0.5 ? 1 : 0
    }
    if (d.type === 'long' && d.values && d.values.length > 1) {
      const lo = Math.min(...d.values)
      const hi = Math.max(...d.values)
      const cur = typeof raw === 'number' ? raw : typeof d.def === 'number' ? d.def : lo
      return hi > lo ? (cur - lo) / (hi - lo) : 0.5
    }
    if (d.type !== 'float' || typeof d.min !== 'number' || typeof d.max !== 'number' || d.max === d.min)
      return 0.5
    const v = typeof raw === 'number' ? raw : typeof d.def === 'number' ? d.def : d.min
    return (v - d.min) / (d.max - d.min)
  } catch {
    return 0.5
  }
}

// The edit bank lives in a file (main : assemble-edits.json in userData), the
// window's localStorage only until that file is first read : an edit list is
// small, a long bank of them is not, and localStorage has a quota. While the
// file has not been read yet, writes wait, so a save at launch can't overwrite
// a bank the file holds with the few edits this window had.
let bankFromFile = false
function persistAssemblages(list: Assemblage[]): void {
  if (!bankFromFile || !window.api?.assembleBankWrite) {
    try {
      localStorage.setItem('opsia.assemblages', JSON.stringify(list))
    } catch {
      console.warn('[assemble] could not persist the assemblage bank (quota)')
    }
    return
  }
  void window.api.assembleBankWrite(list).then((ok) => {
    if (ok) localStorage.removeItem('opsia.assemblages')
  })
}

/** At launch : the bank from its file. The first time (no file), the edits
 *  localStorage held move into it; after that the file is the bank. */
export async function loadAssemblageBank(): Promise<void> {
  if (!window.api?.assembleBankRead) return
  const fromFile = await window.api.assembleBankRead().catch(() => null)
  bankFromFile = true
  const st = useStore.getState()
  if (fromFile) {
    // edits saved in this window before the file was read join it (newest first)
    const known = new Set(fromFile.map((a) => a.id))
    const extra = st.assemblages.filter((a) => !known.has(a.id))
    const merged = [...extra, ...fromFile].slice(0, BANK_MAX)
    useStore.setState({ assemblages: merged })
    if (extra.length) persistAssemblages(merged)
    else localStorage.removeItem('opsia.assemblages')
  } else if (st.assemblages.length) persistAssemblages(st.assemblages)
}
/** How many edits the bank keeps (it was 60 while it lived in localStorage). */
const BANK_MAX = 200

// Every edit put on a slot this run, saved or not (newest last, a few dozen) :
// the slot only carries the edit's clips, so an edit cut from the Inspector is
// found here again with its seed, recipe and folder (the assemble tab saves,
// varies and exports it). Not persisted : after a restart the slot's own fields
// are all there is (place.ts : assemblageOfSlot).
const placedEdits = new Map<string, Assemblage>()
function rememberPlacedEdit(a: Assemblage): void {
  placedEdits.delete(a.id)
  placedEdits.set(a.id, a)
  while (placedEdits.size > 24) placedEdits.delete(placedEdits.keys().next().value as string)
}
/** An edit placed on a slot this run (saved or not), by id. */
export function placedAssemblage(id: string | null | undefined): Assemblage | null {
  return (id && placedEdits.get(id)) || null
}

function persistMacro(key: string, v: number): void {
  const t = persistTimers.get(key)
  if (t) clearTimeout(t)
  persistTimers.set(
    key,
    setTimeout(() => {
      try {
        localStorage.setItem(key, String(v))
      } catch {
        // Quota : the live value already hit the store; only its persistence is lost.
        console.warn(`[macro] could not persist ${key} (quota)`)
      }
    }, 250)
  )
}

// The Feel macros belong to the session (Session.feel) : each starts neutral,
// New resets them, a Generate sets them for the session it makes, a session
// brings its own back. They used to live on this computer (localStorage), so a
// Generate's Density went on dimming the upper layers of every session after.
type FeelMacros = NonNullable<Session['feel']>
export const FEEL_NEUTRAL: Required<FeelMacros> = { density: 0.5, gestureTexture: 0.5, coalesce: 0.5, tonicity: 0, drift: 0, flow: 0.5, proximity: 0.5, proximityAudio: false }
function sanitizeFeel(f: unknown): Required<FeelMacros> {
  const o = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>
  const v = (k: Exclude<keyof FeelMacros, 'proximityAudio'>): number => {
    const n = Number(o[k])
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : FEEL_NEUTRAL[k]
  }
  return {
    density: v('density'), gestureTexture: v('gestureTexture'), coalesce: v('coalesce'), tonicity: v('tonicity'), drift: v('drift'), flow: v('flow'),
    proximity: v('proximity'), proximityAudio: o.proximityAudio === true
  }
}
// (the keys they were kept under on this computer : gone, so none comes back;
// Proximity, its ◑ and the World amount joined the session in v1.3.4)
for (const k of ['opsia.density', 'opsia.gestureTexture', 'opsia.coalesce', 'opsia.tonicity', 'opsia.drift', 'opsia.flow', 'opsia.proximity', 'opsia.proximityAudio', 'opsia.worldAmount']) {
  try { localStorage.removeItem(k) } catch { /* private storage */ }
}

// Default macro-form sequencer: off, seconds clock, gentle dwell, subtle
// variation. S3/S4 fields ship inert (see docs/opsia-sequencer-spec.md).
/** An age clock's block from a file, checked (an older file : the default). */
function sanitizeAge(v: unknown, d: ModulatorConfig['age']): ModulatorConfig['age'] {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<ModulatorConfig['age']>
  const h = Number(o.hours)
  return {
    hours: Number.isFinite(h) ? Math.max(0.05, Math.min(72, h)) : d.hours,
    end: o.end === 'loop' || o.end === 'bounce' ? o.end : 'hold',
    idle: !!o.idle
  }
}

export const DEFAULT_IDLE_RETURN: IdleReturn = { on: false, minutes: 10, to: 'scene', sceneId: '' }
/** An idle return from a file or a patch, every field checked. */
export function sanitizeIdleReturn(v: unknown): IdleReturn {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<IdleReturn>
  const m = Number(o.minutes)
  return {
    on: !!o.on,
    minutes: Number.isFinite(m) ? Math.max(0.5, Math.min(240, m)) : DEFAULT_IDLE_RETURN.minutes,
    to: o.to === 'session' ? 'session' : 'scene',
    sceneId: typeof o.sceneId === 'string' ? o.sceneId : ''
  }
}

export function makeDefaultSequence(): SequenceState {
  return {
    enabled: false,
    running: false,
    dwell: 8,
    dwellJitter: 0.2,
    transition: 'morph',
    crossfadeMs: 1200,
    mode: 'weighted',
    noRepeat: 2,
    variation: 0.15,
    breathe: { amount: 0, periodSec: 30 },
    arc: { enabled: false, lengthSec: 120 },
    burial: { enabled: false, lengthSec: 180, depth: 0.7 },
    longTake: { enabled: false, lengthSec: 240, depth: 0.5 },
    frameWeave: { enabled: false, rate: 24, cells: [0, 1, 2, 3] },
    cadenceEvery: 0,
    ruptureChance: 0,
    monomediaChance: 0,
    monomediaStyle: 'black',
    audioAdvance: 'off'
  }
}

export function makeDefaultComposition(): CompositionState {
  return {
    // Blank baseline : a fresh open is randomized on top via seedRandomStart().
    layers: [makeLayer(), makeLayer(), makeLayer(), makeLayer()],
    background: makeDefaultBackground(),
    master: [makeVibePalette(), makeContext(), makeFinalizer()],
    bpm: 120,
    modulators: makeDefaultModulators(),
    modMatrix: [],
    metaKnobs: makeDefaultMetaKnobs()
  }
}

// Generate's Init (themes.ts GEN_INIT) : the blankest session. Four empty
// layers (the bottom one normal, the others as a new layer is), no effects, the
// Background off, the finish set to leave the picture as it is (the Vibe on the
// source's own colors, no bloom, depth, grain or dust), no bindings, the Macro
// knobs bare; and eight plain modulators, each a different motion, running so
// their meters move, bound to nothing (M on a control binds one).
const INIT_MODS: Array<Partial<ModulatorConfig>> = [
  { type: 'lfo', shape: 'sine', rateHz: 0.2 }, // a slow wave
  { type: 'lfo', shape: 'triangle', rateHz: 0.5 },
  { type: 'lfo', shape: 'square', rateHz: 0.5 }, // on / off
  { type: 'lfo', shape: 'sawtooth', rateHz: 0.25 }, // a rise, a drop
  { type: 'random', rateHz: 1 }, // a new level each second
  { type: 'lfo', shape: 'rndSmooth', rateHz: 0.5 }, // random, gliding
  { type: 'adsr' }, // an envelope, looping
  { type: 'ramp', ramp: { rampMs: 8000, curvePct: 0, mode: 'loop' } } // a slow climb
]
export function makeInitComposition(bpm: number): CompositionState {
  const c = makeDefaultComposition()
  const master = c.master.map((f) => {
    if (f.shaderId === 'fx-vibe') return { ...f, inputs: { ...f.inputs, mixSrc: 1 } }
    if (f.shaderId === 'fx-context') return { ...f, inputs: { ...f.inputs, bloom: 0, depth: 0 } }
    if (f.shaderId === 'fx-finalizer') return { ...f, inputs: { ...f.inputs, grain: 0, parasites: 0 } }
    return f
  })
  return {
    ...c,
    bpm,
    layers: c.layers.map((l, i) => (i === 0 ? { ...l, blend: 'normal' as const } : l)),
    master,
    modulators: c.modulators.map((m, i) => ({ ...m, ...INIT_MODS[i], enabled: true, sync: 'free' as const, curve: 'linear' as const }))
  }
}

// An Assemblage slot saved before the slot kept its corpus folder (mediaPath) :
// the bank's saved edit of that id knows it. The folder holds the clips'
// originals, with their sound (Sonify's Assemblage voice; a converted copy has
// none). The bank is machine-local : without that edit in it, the clips that
// play from a copy stay silent, as before.
function withAssembleFolder(sl: SourceSlot): SourceSlot {
  if (sl.kind !== 'assemble' || sl.mediaPath || !sl.mediaId) return sl
  let bank: Assemblage[]
  try {
    bank = useStore.getState().assemblages
  } catch {
    return sl // (called before the store exists)
  }
  const folder = bank.find((a) => a.id === sl.mediaId)?.folder
  return folder ? { ...sl, mediaPath: folder } : sl
}

// Shader ids renamed since a file could hold them : the old id plays its heir
// (Impasto became Cloud Study : what was saved in between holds 'impasto').
const SHADER_ALIASES: Record<string, string> = { impasto: 'cloud-study' }
const SHADER_ALIAS_MAP = new Map(Object.entries(SHADER_ALIASES))
function aliasSlot<T extends SourceSlot | null | undefined>(sl: T): T {
  const to = sl?.shaderId ? SHADER_ALIASES[sl.shaderId] : undefined
  return to ? ({ ...sl, shaderId: to } as T) : sl
}
/** A stored preset bank with the renamed shader ids replaced (read once). */
function aliasShaderIds<T>(v: T): T {
  const j = JSON.stringify(v) ?? ''
  return [...SHADER_ALIAS_MAP.keys()].some((id) => j.includes(`"${id}"`)) ? remapShaderIds(v, SHADER_ALIAS_MAP) : v
}
/** The per-shader preset bank (keyed by shader id) under the renamed ids. */
function aliasPresetKeys<T>(bank: Record<string, T[]>): Record<string, T[]> {
  if (!bank || typeof bank !== 'object') return bank
  for (const [from, to] of SHADER_ALIAS_MAP) {
    if (!Array.isArray(bank[from])) continue
    bank[to] = [...(Array.isArray(bank[to]) ? bank[to] : []), ...bank[from]]
    delete bank[from]
  }
  return bank
}

// Inputs a shader no longer has (Stutter's punch-in fire) : a binding on one is
// a dead row that still counts toward the caps, and the unit being there keeps
// it alive for the "drop dead rows" rescue. They go on load.
const REMOVED_INPUTS: Record<string, readonly string[]> = { 'fx-stutter': ['trig'] }
const REMOVED_NAMES = new Set(Object.values(REMOVED_INPUTS).flat())
function dropRemovedInputs(c: CompositionState): CompositionState {
  const maybe = (t: ModTarget): boolean => t.kind === 'fx' && REMOVED_NAMES.has(t.input)
  if (!c.modMatrix.some((a) => maybe(a.target)) && !c.metaKnobs.some((k) => k.destinations.some(maybe))) return c
  return dropTargets(c, (t) => {
    if (t.kind !== 'fx' || !REMOVED_NAMES.has(t.input)) return false
    const sid = fxArrayFor(c, t.scope).find((f) => f.id === t.instId)?.shaderId
    return !!sid && !!REMOVED_INPUTS[sid]?.includes(t.input)
  })
}

// The gate hair is gone (the Finalizer's filmHair) : an older session's value
// goes, and with it its modulation rows, its Meta destinations and what a World
// left of it to fade (no dead rows).
function withoutGateHair(c: CompositionState): CompositionState {
  const fin = new Set((c.master ?? []).filter((f) => f.shaderId === 'fx-finalizer').map((f) => f.id))
  const hit = (t: ModTarget | undefined): boolean => !!t && t.kind === 'fx' && t.input === 'filmHair' && fin.has(t.instId)
  const drop = <T>(r: Record<string, T> | undefined): Record<string, T> | undefined => {
    if (!r || typeof r !== 'object' || !('filmHair' in r)) return r
    const { filmHair: _gone, ...rest } = r
    return rest
  }
  return {
    ...c,
    master: c.master?.map((f) => (fin.has(f.id) && f.inputs && 'filmHair' in f.inputs ? { ...f, inputs: drop(f.inputs)! } : f)),
    modMatrix: c.modMatrix?.filter((a) => !hit(a.target)),
    metaKnobs: c.metaKnobs?.map((k) => (k?.destinations?.some(hit) ? { ...k, destinations: k.destinations.filter((t) => !hit(t)) } : k)),
    worldBase: drop(c.worldBase),
    worldShift: drop(c.worldShift)
  }
}

// A slot's hand-made log (Marbling's gestures) : capped, the oldest leaving
// first, so a show that runs for hours keeps a session file of a sane size.
export const HAND_LOG_MAX = 2000
const HAND_LOG_NUMBERS = 200000

/** Marbling's `clear ▸` empties the water, and with it the hand-made log (one
 *  undo step brings both back). */
function withClearedHandOps(src: SourceSlot, name: string, value: number | number[], prev?: number | number[]): SourceSlot {
  // Living Brushes' `undo stroke ▸` takes back the last stroke drawn by hand (one undo
  // step, like Ctrl+Z), on the rising edge only
  if (name === 'undo' && (src.shaderId === 'gen-brushes' || src.shaderId === 'gen-specimen') && src.handOps?.length) {
    if (!(typeof value === 'number' && value >= 0.5) || (typeof prev === 'number' && prev >= 0.5)) return src
    return { ...src, handOps: src.handOps.slice(0, -1) }
  }
  if (name !== 'clear' || (src.shaderId !== 'gen-marble' && src.shaderId !== 'gen-relief' && src.shaderId !== 'gen-brushes' && src.shaderId !== 'gen-diffuse' && src.shaderId !== 'gen-specimen') || !src.handOps?.length) return src
  if (!(typeof value === 'number' && value >= 0.5)) return src
  return { ...src, handOps: [] }
}

// Migrate a composition loaded from disk (or a recalled scene) up to the current
// schema : backfill new layer/background/master/modulator/metaKnob fields so an
// older session — or a scene inside one — can never hand the engine an undefined
// slab or a locked-tail that's missing the Vibe → Context → Finalizer stages.
// Idempotent : safe to run on an already-current composition.
export function normalizeComposition(c: CompositionState): CompositionState {
  c = withoutGateHair(c)
  return dropRemovedInputs({
    ...c,
    // a hand-edited session with no BPM (or null) : the default, not a NaN tempo
    bpm: Number.isFinite(c.bpm) ? c.bpm : 120,
    // Older sessions have no Background slab : normalize to the blank (off) one;
    // an older slab gets the fields it lacks (a missing speed ran the clock at 0).
    background: c.background
      ? {
          ...makeBlankBackground(),
          ...c.background,
          source: aliasSlot(c.background.source) ?? emptySlot(),
          fx: Array.isArray(c.background.fx) ? c.background.fx : [],
          opacity: typeof c.background.opacity === 'number' ? c.background.opacity : 1,
          speed: typeof c.background.speed === 'number' ? c.background.speed : BG_DEFAULT_SPEED,
          depth: typeof c.background.depth === 'number' ? c.background.depth : 0
        }
      : makeBlankBackground(),
    // Normalize layers from older session files : new fields get defaults.
    layers: c.layers.map((l) => ({
      ...l,
      ...(l.sourceA ? { sourceA: withAssembleFolder(aliasSlot(l.sourceA)) } : {}),
      ...(l.sourceB ? { sourceB: withAssembleFolder(aliasSlot(l.sourceB)) } : {}),
      feedbackAmount: l.feedbackAmount ?? 0.6,
      sourceMix: l.sourceMix ?? 0.5,
      sourceBlend: l.sourceBlend ?? 'normal',
      // -1 match … 0 untouched … 1 clash (sessions before 1.3 hold 0..1 : the same side)
      harmony: Number.isFinite(l.harmony) ? Math.max(-1, Math.min(1, l.harmony)) : 0,
      speed: l.speed ?? 1,
      sourceAFx: l.sourceAFx ?? [],
      sourceBFx: l.sourceBFx ?? [],
      fx: l.fx ?? [],
      loopFx: l.loopFx ?? [],
      ...(l.loopBlend && !LOOP_BLENDS.includes(l.loopBlend) ? { loopBlend: undefined } : {}),
      ...(l.loopDelay !== undefined && !(Number.isFinite(l.loopDelay) && l.loopDelay >= 0) ? { loopDelay: undefined } : {}),
      ...(l.loopSync !== undefined && !LOOP_SYNCS.includes(l.loopSync) ? { loopSync: undefined } : {}),
      coupling: l.coupling ?? { mode: 'off', amount: 0.5, tightness: 0.7, feature: 'transient' },
      mask: { ...makeDefaultMask(), ...(l.mask ?? {}) }
    })),
    // The Vibe Palette then the Context finalizer must exist and sit last, in
    // that order. Older sessions get them appended; a session whose locked unit
    // was the plain Palette migrates to fx-vibe (colors carry, mastering neutral).
    master: (() => {
      const m = (c.master ?? []).map((f) =>
        f.locked && f.shaderId === 'fx-palette'
          ? { ...makeVibePalette(), id: f.id, inputs: { ...makeVibePalette().inputs, ...f.inputs } }
          : f
      )
      const find = (id: string): FxInstance | undefined => m.find((f) => f.shaderId === id)
      const vibe = find('fx-vibe') ?? makeVibePalette()
      const context = find('fx-context') ?? makeContext()
      let finalizer = find('fx-finalizer') ?? makeFinalizer()
      // Film damage no longer waits for Film Hold. A finalizer saved before that
      // (no filmGauge key) with the hold off carried dust / scratch values nobody
      // could see (Randomize used to roll them) : drop those once, and stamp
      // filmGauge so a newer session is never migrated again.
      if (!('filmGauge' in finalizer.inputs)) {
        const fi = finalizer.inputs
        const holdOn = Math.round(Number(fi.filmHold) || 0) > 0
        finalizer = { ...finalizer, inputs: { ...fi, ...(holdOn ? {} : { filmDust: 0, filmScratch: 0 }), filmGauge: 1 } }
      }
      const rest = m.filter(
        (f) => f.shaderId !== 'fx-vibe' && f.shaderId !== 'fx-context' && f.shaderId !== 'fx-finalizer'
      )
      return [...rest, vibe, context, finalizer]
    })(),
    // Always 8 slots : a short array pads with disabled defaults (worlds.ts writes
    // the World's modulator slot directly, which would else punch holes), a long
    // one truncates, and each stored slot field-MERGES onto the default so a new
    // block (e.g. `audio`) can't read undefined. The steps block is checked
    // whole (its 16-long arrays, its conditions) : a merge alone would keep a
    // broken one.
    modulators: (() => {
      const m = c.modulators ?? []
      return makeDefaultModulators().map((d, i) => {
        const x = { ...d, ...(m[i] ?? {}) }
        // (the body block's clutch checked; the rest of it passes as it was;
        // the controller's and a takeover's merged onto their defaults)
        return {
          ...x, steps: sanitizeSteps(x.steps), body: sanitizeBodyMod(x.body, d.body),
          controller: { ...d.controller, ...(x.controller ?? {}) },
          age: sanitizeAge(x.age, d.age),
          ...(x.takeover ? { takeover: { ...DEFAULT_TAKEOVER, ...x.takeover } } : {}),
          // an envelope's trigger (sound / another slot) : checked whole, or none
          trigger: sanitizeEnvTrigger(x.trigger, i),
          // a mesh input (dataflou) : whole, or none
          mesh: x.mesh && typeof x.mesh.sku === 'string' && typeof x.mesh.path === 'string' ? { sku: x.mesh.sku, path: x.mesh.path, label: String(x.mesh.label ?? x.mesh.path).slice(0, 40) } : undefined
        }
      })
    })(),
    // a binding's shaping, checked (a hand-edited file, an older or newer one)
    modMatrix: (c.modMatrix ?? []).map((a) => {
      // a trigger's re-fire floor : a number of ms (250..60000), or none
      if (a.every !== undefined && !(typeof a.every === 'number' && Number.isFinite(a.every))) {
        const { every: _bad, ...ok } = a
        a = ok
      } else if (a.every !== undefined) a = { ...a, every: Math.max(250, Math.min(60000, a.every)) }
      if (!a.shape) return a
      const shape = sanitizeModShape(a.shape, a.mod)
      const { shape: _old, ...rest } = a
      return shape ? { ...rest, shape } : rest
    }),
    // The mood a World found and what it changed : numbers only (a session file
    // can carry anything).
    worldBase: sanitizeWorldBase(c.worldBase),
    worldShift: sanitizeWorldBase(c.worldShift, true),
    // 16 knobs now : older 32-knob sessions truncate; short arrays pad. Field-
    // MERGE each stored knob onto the default so a knob predating a field (e.g.
    // `destinations`) can't leave it undefined.
    metaKnobs: (() => {
      const k = c.metaKnobs ?? []
      // a range outside 0..1 (or not a number) : the full range
      const r = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : undefined)
      return makeDefaultMetaKnobs().map((d, i) => {
        const m = { ...d, ...(k[i] ?? {}) }
        const min = r(m.min), max = r(m.max)
        delete m.min; delete m.max
        return { ...m, ...(min !== undefined && min !== 0 ? { min } : {}), ...(max !== undefined && max !== 1 ? { max } : {}) }
      })
    })()
  })
}

// The Collage folder last picked on this computer : a Film Wall theme reuses it
// (a session's own collage wins). Machine-local, like the Assemble bank.
type CollageClips = { folder: string; pool: import('@shared/collage').CollageClip[] }
function rememberCollage(folder: string, pool: CollageClips['pool']): void {
  if (!pool.length) return
  try {
    localStorage.setItem('opsia.lastCollage', JSON.stringify({ folder, pool }))
  } catch {
    /* storage full or blocked : Generate just won't remember it */
  }
}
function rememberedCollage(): CollageClips | null {
  try {
    const v = JSON.parse(localStorage.getItem('opsia.lastCollage') ?? 'null')
    return v && Array.isArray(v.pool) && v.pool.length ? v : null
  } catch {
    return null
  }
}
function sessionCollage(c: CompositionState): CollageClips | null {
  const slots = [...c.layers.flatMap((l) => [l.sourceA, l.sourceB]), c.background?.source]
  for (const sl of slots) {
    if (sl?.shaderId === 'gen-collage' && sl.collagePool?.length)
      return { folder: sl.collageFolder ?? '', pool: sl.collagePool }
  }
  return null
}
/** Clips a Film Wall theme can play : the session's collage, else the last folder. */
export function collageClipsFor(c: CompositionState): CollageClips | null {
  return sessionCollage(c) ?? rememberedCollage()
}

// Native nodes that read another layer (their sidechain) : Generate hands each one
// an active layer other than its own.
const THEME_READS_LAYER = new Set([
  'node-transfert', 'node-convolve', 'node-mosaique', 'node-remap', 'node-matte', 'node-lookup'
])

// ── Generate : build a whole composition from a theme recipe (themes.ts) ──
// Draws WITHIN the theme's pools so the result reads unmistakably as the theme,
// with variety from which sources/FX land and their curated params. The World +
// macros + temperament are applied by the generateTheme action on top of this.
function buildThemeComposition(theme: Theme, clips: CollageClips | null): CompositionState {
  const R = Math.random
  const rr = (lo: number, hi: number): number => lo + R() * (hi - lo)
  const pickOf = <T>(a: readonly T[]): T => a[Math.floor(R() * a.length)]
  const nActive = theme.layers[0] + Math.floor(R() * (theme.layers[1] - theme.layers[0] + 1))
  // Another active layer than `i` (for the nodes and Text fills that read one).
  const otherLayer = (i: number): number | null => {
    const o: number[] = []
    for (let j = 0; j < nActive; j++) if (j !== i) o.push(j)
    return o.length ? pickOf(o) : null
  }
  // A shader's inputs : curated random draws, then the theme's own picks.
  const pickedInputs = (id: string): Record<string, number | number[]> => {
    const inputs = randomizeInputs(id, {})
    const named = theme.presets?.[id]
    const name = named?.length ? pickOf(named) : null
    const preset = name ? PRESETS_BY_ID[id]?.find((p) => p.name === name) : undefined
    if (preset) Object.assign(inputs, preset.values)
    const picks = theme.pickInputs?.[id]
    if (picks) for (const k in picks) if (picks[k].length) inputs[k] = pickOf(picks[k])
    return inputs
  }
  // A node that reads another layer is handed one, or dropped when the scene has
  // no other layer (Lookup alone falls back to reading itself, its own palette).
  // A theme may name the layer (`reads` : the Silhouette's fill), never its own.
  const themeFx = (id: string, layerIdx: number): FxInstance | null => {
    const fx: FxInstance = { id: uid(), shaderId: id, enabled: true, inputs: pickedInputs(id) }
    const named = theme.reads?.[id]
    if (named !== undefined) {
      if (named !== layerIdx && named >= 0 && named < nActive) fx.sidechain = { kind: 'layer', layer: named }
      else if (THEME_READS_LAYER.has(id)) return null
    } else if (THEME_READS_LAYER.has(id)) {
      const j = otherLayer(layerIdx)
      if (j === null) return id === 'node-lookup' ? fx : null
      fx.sidechain = { kind: 'layer', layer: j }
      // Matte's matte is a THIRD layer when there is one (input 2 keyed by itself
      // is no key at all).
      if (id === 'node-matte') {
        const k = [...Array(nActive).keys()].filter((x) => x !== layerIdx && x !== j)
        fx.sidechain2 = { kind: 'layer', layer: k.length ? pickOf(k) : j }
      }
    }
    return fx
  }
  const buildRack = (pool: string[], max: number, layerIdx: number): FxInstance[] => {
    if (!pool.length || max <= 0) return []
    const n = 1 + Math.floor(R() * max)
    const avail = [...pool]
    const out: FxInstance[] = []
    for (let i = 0; i < n && avail.length; i++) {
      const fx = themeFx(avail.splice(Math.floor(R() * avail.length), 1)[0], layerIdx)
      if (fx) out.push(fx)
    }
    return out
  }
  // One to three lines from the theme's words (Text steps them with `next line`).
  const pickLines = (words: string[] | undefined): string => {
    const pool = words?.length ? [...words] : ['AFTER', 'IMAGE']
    const n = Math.min(pool.length, 1 + Math.floor(R() * 3))
    const out: string[] = []
    for (let k = 0; k < n; k++) out.push(pool.splice(Math.floor(R() * pool.length), 1)[0])
    return out.join('\n')
  }
  // With no clips yet, a Collage stands in with painted sources (Generate says so).
  const playable = (pool: string[]): string[] =>
    clips || !pool.includes('gen-collage')
      ? pool
      : [...pool.filter((id) => id !== 'gen-collage'), 'organic', 'dye-field', 'swell']
  const makeSlot = (i: number, pool: string[]): SourceSlot => {
    const id = pickOf(pool)
    // 'loop:<n>' : a Loop source, layer n's picture (a theme's two monitors facing)
    const lp = /^loop:(\d)$/.exec(id)
    if (lp) {
      const from = Number(lp[1])
      return { kind: 'feedback', shaderId: null, inputs: {}, feedbackLayer: from, mediaId: `layer:${from}`, mediaName: `L${from + 1}'s picture` }
    }
    const inputs = pickedInputs(id)
    // Colony above another layer grows on a transparent ground (lichen on the rock).
    if (id === 'colony' && i > 0) inputs.ground = 1
    const slot: SourceSlot = { kind: 'generator', shaderId: id, inputs }
    if (id === 'gen-collage' && clips) {
      slot.collageFolder = clips.folder
      slot.collagePool = clips.pool
    }
    // (a new empty log is a blank page : Generate over a Relief starts a new drawing)
    if (id === 'gen-relief' || id === 'gen-brushes' || id === 'gen-diffuse' || id === 'gen-specimen') slot.handOps = []
    if (id === 'gen-text') {
      slot.text = pickLines(theme.words)
      // Half the time another layer fills the letters : the type becomes a window.
      const j = otherLayer(i)
      if (j !== null && R() < 0.5) slot.sidechain = { kind: 'layer', layer: j }
    }
    // (Scratched Words scratches the theme's words too)
    if (id === 'gen-scratchwords') slot.text = pickLines(theme.words)
    // a source a theme says reads a layer (the fur growing on the letters below it)
    const reads = theme.reads?.[id]
    if (reads !== undefined && reads !== i) slot.sidechain = { kind: 'layer', layer: reads }
    return slot
  }
  const layers: LayerState[] = Array.from({ length: 4 }, (_, i) => {
    const l = makeLayer()
    if (i >= nActive) {
      l.sourceA = emptySlot()
      return l // an inactive (empty) upper layer
    }
    const pool = playable(theme.stack?.[i]?.length ? theme.stack[i] : theme.sources)
    l.sourceA = makeSlot(i, pool)
    const poolB = theme.stackB?.[i]
    if (poolB?.length || R() < theme.useB) {
      l.sourceB = makeSlot(i, playable(poolB?.length ? poolB : theme.sources))
      l.sourceMix = rr(0.3, 0.7)
      l.sourceBlend = pickOf(theme.mixBlends ?? (['normal', 'screen', 'difference', 'multiply'] as BlendMode[]))
      l.harmony = rr(-0.4, 0.5) // matched … clashing (abHarmony.ts)
    }
    l.sourceAFx = R() < 0.4 ? buildRack(theme.layerFx, 1, i) : []
    l.fx = buildRack(theme.layerFx, 2, i)
    if (theme.nativeNodes?.length && i >= (theme.nativeFrom ?? 0) && R() < (theme.nativeChance ?? 0.4)) {
      const node = themeFx(pickOf(theme.nativeNodes), i)
      if (node) l.fx.push(node)
    }
    // The effect this layer cannot do without closes its rack, after everything
    // drawn by chance (a Perspective lays the whole treated picture on its plane).
    const must = theme.stackFx?.[i]
    if (must?.length) {
      // (an entry may be a short chain, 'a+b' : it closes the rack in that order)
      for (const id of pickOf(must).split('+')) {
        const fx = themeFx(id, i)
        if (fx) l.fx = [...l.fx.filter((f) => f.shaderId !== fx.shaderId), fx]
      }
    }
    l.blend = i === 0 ? 'normal' : pickOf(theme.blends)
    l.opacity = i === 0 ? 1 : rr(0.65, 1)
    if (theme.muted?.includes(i)) l.mute = true // seen only through what reads it
    l.feedback = R() < theme.feedback
    l.feedbackAmount = rr(0.4, 0.75)
    // a loop of the theme's : effects that compound inside the feedback
    // (a menu-only recipe, dice: false, is never dealt here either)
    const dealable = (theme.loops ?? []).filter((id) => LOOP_RECIPE_BY_ID[id] && LOOP_RECIPE_BY_ID[id].dice !== false)
    const loop = l.feedback && dealable.length && R() < (theme.loopChance ?? 0.6) ? LOOP_RECIPE_BY_ID[pickOf(dealable)] : undefined
    if (loop) Object.assign(l, loopFromRecipe(loop))
    l.speed = rr(0.6, 1.6)
    return l
  })

  // Background : a legal bg source from the theme's pool (falls back to a drift).
  // (never a Collage : Generate has no films for the ground, it played an empty wall)
  const bgPool = (theme.bgSources?.length ? theme.bgSources : theme.sources).filter((id) =>
    id !== 'gen-collage' && BG_SOURCES.some((g) => g.id === id)
  )
  const bgId = bgPool.length ? pickOf(bgPool) : 'drift-field'
  // In GROUP : Layer 1 lands opaque and 'normal', so in blend mode the themed
  // ground was hidden behind it; grouped, it shows through the layers' dark and
  // transparent parts and the theme's ground is part of the picture.
  const background: BackgroundState = {
    source: { kind: 'generator', shaderId: bgId, inputs: randomizeInputs(bgId, {}) },
    fx: [],
    opacity: theme.bgOpacity ?? 1,
    speed: BG_DEFAULT_SPEED,
    depth: rr(0, 0.35),
    blendMode: 'isolate'
  }
  // (a Scratched Words ground scratches the theme's words too, not its default)
  if (bgId === 'gen-scratchwords') background.source.text = pickLines(theme.words)

  // Vibe palette carries the theme's colours (the strongest theme signal).
  // BRIGHTNESS SAFETY : force a near-black darkest stop AND a legible brightest
  // stop so the palette always spans a full tonal range : no generated session
  // can crush to black or wash out, while the theme's hue + sparseness (its mood)
  // are untouched. A mild auto-levels stretch is the net for dark/flat sources.
  const lum = (c: number[]): number => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
  const pcols = theme.palette.slice(0, 5).map((c) => c.slice())
  if (pcols.length) {
    let di = 0, bi = 0
    for (let i = 1; i < pcols.length; i++) {
      if (lum(pcols[i]) < lum(pcols[di])) di = i
      if (lum(pcols[i]) > lum(pcols[bi])) bi = i
    }
    const dL = lum(pcols[di])
    if (dL > 0.14) {
      const s = 0.06 / Math.max(dL, 0.05)
      pcols[di] = [pcols[di][0] * s, pcols[di][1] * s, pcols[di][2] * s, pcols[di][3] ?? 1]
    }
    const bL = lum(pcols[bi])
    if (bL < 0.6) {
      const s = 0.6 / Math.max(bL, 0.05)
      pcols[bi] = [
        Math.min(1, pcols[bi][0] * s),
        Math.min(1, pcols[bi][1] * s),
        Math.min(1, pcols[bi][2] * s),
        pcols[bi][3] ?? 1
      ]
    }
  }
  const pkeys = ['colorA', 'colorB', 'colorC', 'colorD', 'colorE']
  const vibeInputs: Record<string, number | number[]> = {
    stops: Math.min(5, Math.max(2, pcols.length)),
    blend: 1,
    dither: rr(0, 0.25),
    mixSrc: rr(0.12, 0.4),
    autoLevel: 0.4, // mild dynamic-range normalise : never a dead-black frame
    saturation: rr(0.85, 1.15),
    contrast: rr(0.95, 1.2),
    gamma: rr(0.9, 1.1)
  }
  pcols.forEach((c, i) => (vibeInputs[pkeys[i]] = c))
  if (theme.vibe) Object.assign(vibeInputs, theme.vibe)
  const vibe = makeVibePalette()
  vibe.inputs = { ...vibe.inputs, ...vibeInputs }
  const context = makeContext()
  const finalizer = makeFinalizer()
  if (theme.finalizer) finalizer.inputs = { ...finalizer.inputs, ...theme.finalizer }

  // Motion : the theme's recipe binds a few modulators across the layers, so the
  // scene moves the way the theme would (a still scene read as a dead Generate).
  return themedMotion(
    {
      layers,
      background,
      master: [vibe, context, finalizer],
      bpm: 120,
      modulators: makeDefaultModulators(),
      modMatrix: [],
      metaKnobs: makeDefaultMetaKnobs()
    },
    motionFor(theme)
  )
}

// What the Inspector's auto-UI is pointed at: a source slot or an FX unit
// (brief §10.3 : "selecting any source or FX renders its ISF INPUTS").
export type Selection =
  | { type: 'source'; layer: number; slot: 'A' | 'B' }
  | { type: 'fx'; scope: FxScope; instId: string }
  | { type: 'background' } // the Background slab's source params
  | { type: 'audio'; slot: 'A' | 'B' } // an Audio Layer slot (the layers tab, under L4)
  | null

// modTargetKey (a mod target's stable identity) lives in modKey.ts, so the
// modules the store imports (persist.ts) can use it too; the store re-exports it.
export { modTargetKey }

// ── Store ─────────────────────────────────────────────────────────────
interface StoreState {
  theme: ThemeName
  setTheme: (t: ThemeName) => void

  name: string
  setName: (n: string) => void

  composition: CompositionState
  // Layer parameter actions : the Compositor reads composition each frame,
  // so these double as the OSC / modulator write path.
  setBlend: (layer: number, mode: BlendMode) => void
  setOpacity: (layer: number, v: number) => void
  toggleMute: (layer: number) => void
  toggleSolo: (layer: number) => void
  toggleFeedback: (layer: number) => void
  setFeedbackAmount: (layer: number, v: number) => void
  setLoopBlend: (layer: number, mode: LoopBlend) => void
  /** A ready loop (loopRecipes.ts) on this layer : its Loop rack, its blend and
   *  its amount, feedback on. One undo step; the loop's pinned effects stay. */
  applyLoopRecipe: (layer: number, recipeId: string) => void
  /** The loop's delay in milliseconds (0 : the last frame comes back). */
  setLoopDelay: (layer: number, ms: number) => void
  /** The loop's delay in beats on the tempo (a LOOP_SYNCS value; 0 : free, the ms). */
  setLoopSync: (layer: number, beats: number) => void
  /** A Loop source : this slot plays layer `from`'s picture (its last frame when
   *  it is this layer or one above : a loop). The slot's rack stays. */
  setSourceLoop: (layer: number, slot: 'A' | 'B', from: number) => void
  setSourceMix: (layer: number, v: number) => void
  setHarmony: (layer: number, v: number) => void
  setCoupling: (layer: number, partial: Partial<LayerCoupling>) => void
  setSourceBlend: (layer: number, mode: BlendMode) => void
  setLayerMask: (layer: number, partial: Partial<LayerMask>) => void
  setSourceShader: (layer: number, slot: 'A' | 'B', shaderId: string | null) => void
  // Point a slot at an imported video clip (kind:'video'). mediaId is the clip's
  // object URL; mediaName is shown in the picker.
  setSourceVideo: (layer: number, slot: 'A' | 'B', mediaId: string, mediaName: string, mediaPath?: string) => void
  // Point a slot at an imported sound file (kind:'audio', its waveform drawn).
  setSourceAudio: (layer: number, slot: 'A' | 'B', mediaId: string, mediaName: string, mediaPath: string) => void
  /** Swap ONLY the clip path/name on a video slot (the smooth-scrub transcode),
   *  preserving transport (play/dir/speed/loop/in-out/grain), FX, and modulation. */
  swapVideoSource: (
    layer: number,
    slot: 'A' | 'B',
    mediaId: string,
    mediaName: string,
    opts?: { mediaPath?: string; resetTrim?: boolean }
  ) => void
  // Point a slot at a live capture source. `spec` is 'webcam', 'screen', or
  // 'desktop:<sourceId>' for a specific window/screen; `name` labels it.
  setSourceCapture: (layer: number, slot: 'A' | 'B', spec: string, name: string) => void
  // Point a slot at a live HIVE stream (host:port).
  setSourceHive: (layer: number, slot: 'A' | 'B', host: string, port: number, name?: string) => void
  // Native Text source (gen-text): the string + the glyph-fill sidechain.
  setSourceText: (layer: number, slot: 'A' | 'B', text: string) => void
  setSourceSidechain: (layer: number, slot: 'A' | 'B', ref: SidechainRef | null) => void
  // Native Collage source (gen-collage): the scanned folder + its clip pool.
  setCollagePool: (
    layer: number,
    slot: 'A' | 'B',
    folder: string,
    pool: import('@shared/collage').CollageClip[]
  ) => void
  // Collage `feed: assemblages` : the saved edits used as pieces (copied out of
  // the bank, so the session no longer depends on it).
  setCollageEdls: (
    layer: number,
    slot: 'A' | 'B',
    edls: import('@shared/collage').CollageEdl[]
  ) => void
  // The same two, for a Collage sitting on the Background slab.
  setBgCollagePool: (folder: string, pool: import('@shared/collage').CollageClip[]) => void
  setBgCollageEdls: (edls: import('@shared/collage').CollageEdl[]) => void
  // Native Model source (gen-model) : its file, its name and the files beside it that
  // it reads (null : back to the built-in shape). A file shows at once (shape on file).
  setSourceModel: (
    target: { kind: 'layer'; layer: number; slot: 'A' | 'B' } | { kind: 'background' },
    file: { path: string; name: string; files: string[] } | null
  ) => void

  // ── Background slab : the ground under the four layers ───────────────
  setBackgroundSource: (shaderId: string | null) => void
  setBackgroundInput: (name: string, value: number | number[]) => void
  setBackgroundOpacity: (v: number) => void
  setBackgroundSpeed: (v: number) => void
  setBackgroundDepth: (v: number) => void
  setBackgroundBlendMode: (m: 'blend' | 'isolate') => void
  randomizeBg: () => void
  /** Empty the Background : no source, no rack, default opacity / speed / shadow / mode. */
  initBackground: () => void // the background's own dice (global Randomize skips it)
  // Apply a materialized background (built-in preset via bgPresetToState, or a
  // user preset's saved state). FX get fresh instance ids.
  applyBgPreset: (bg: BackgroundState) => void
  // User background presets : app-persistent, like layer presets.
  bgPresets: Array<{ id: string; name: string; bg: BackgroundState }>
  saveBgPreset: (name: string) => void
  deleteBgPreset: (id: string) => void
  // Patch a video slot's transport (play/speed/reverse/loop/in/out).
  setVideoPlayback: (
    layer: number,
    slot: 'A' | 'B',
    patch: Partial<
      Pick<
        SourceSlot,
        | 'videoPlaying' | 'videoSpeed' | 'videoDirection' | 'videoLoop' | 'videoIn' | 'videoOut' | 'videoVolume' | 'ignoreGlobalSpeed'
        | 'grainOn' | 'grainSize' | 'grainSpray' | 'grainReverse' | 'grainJitter' | 'grainSync'
        | 'asmTriggerOnly' | 'asmPad'
      >
    >
  ) => void
  // Framing (zoom/pan/crop) for a video OR capture slot.
  setSourceTransform: (
    layer: number,
    slot: 'A' | 'B',
    patch: Partial<
      Pick<
        SourceSlot,
        | 'zoom' | 'panX' | 'panY' | 'cropL' | 'cropR' | 'cropT' | 'cropB'
        | 'fit' | 'feather' | 'mirror' | 'person' | 'personCount' | 'personBlur' | 'personSoft'
      >
    >
  ) => void
  setLayerSpeed: (layer: number, v: number) => void
  // Replace the master chain; the chain's vibe settings merge onto the
  // pinned Vibe Palette (which stays pinned, keeps identity + enable state).
  applyMasterPreset: (
    fx: import('./shaders/isf/masterPresets').MasterPresetFx[],
    vibe?: Record<string, number | number[]>,
    context?: Record<string, number | number[]>
  ) => void
  // Layer lifecycle (context menu): reset to factory / structural randomize.
  initLayer: (layer: number) => void
  randomizeLayer: (layer: number) => void
  /** The layer's blend dice : a random mode its ground can carry (randomLayerBlend). */
  randomizeBlend: (layer: number) => void
  /** Re-roll ONE of a layer's racks (source A, source B, or the layer's own),
   *  leaving its sources and the other racks untouched. */
  randomizeLayerFx: (layer: number, which: 'A' | 'B' | 'layer') => void
  /** Nudge ONE layer around where it sits : the per-layer Vary. */
  varyLayer: (layer: number) => void
  setLayerVary: (layer: number, amount: number) => void
  // Layer presets : whole-layer states (sources + all racks), app-persistent.
  layerPresets: Array<{ id: string; name: string; layer: LayerState }>
  saveLayerPreset: (layer: number, name: string) => void
  applyLayerPreset: (layer: number, presetId: string) => void
  deleteLayerPreset: (presetId: string) => void
  // Volatile layer clipboard : copy one layer's whole state, paste onto another.
  copiedLayer: LayerState | null
  /** The layer it was copied from (a Loop source on itself stays a loop when pasted). */
  copiedLayerFrom: number
  copyLayer: (layer: number) => void
  pasteLayer: (layer: number) => void
  // Right-side panel view : Layers strips, the compact Mixer (M key), or the
  // Finishing Touches (Vibe/Context/Finalizer) stack. All three occupy the same
  // column; a small tab row switches between them.
  rightView: 'layers' | 'mixer' | 'finishing' | 'feel' | 'io' | 'perf' | 'assemble'
  setRightView: (v: 'layers' | 'mixer' | 'finishing' | 'feel' | 'io' | 'perf' | 'assemble') => void
  // Back-compat: the M key still toggles the Mixer on/off against Layers.
  toggleMixerView: () => void
  mixerPresets: Array<{
    id: string
    name: string
    // the A/B part (mix, its mode, harmony, coupling) since 1.3 : older mixes
    // leave it as it is
    layers: Array<{
      opacity: number
      speed: number
      blend: BlendMode
      sourceMix?: number
      sourceBlend?: BlendMode
      harmony?: number
      coupling?: LayerCoupling
    }>
  }>
  saveMixerPreset: (name: string) => void
  applyMixerPreset: (presetId: string) => void
  deleteMixerPreset: (presetId: string) => void
  setSourceInput: (
    layer: number,
    slot: 'A' | 'B',
    name: string,
    value: number | number[]
  ) => void
  /** A gesture made by hand on a source's picture (Marbling) joins its slot's
   *  log. Returns false when the slot no longer plays that source. Trims the
   *  oldest past HAND_LOG_MAX (true in `trimmed`). */
  appendHandOp: (target: { layer: number; slot: 'A' | 'B' } | 'bg', shaderId: string, entry: HandGestureLog) => { ok: boolean; trimmed: boolean }
  patchLayer: (layer: number, partial: Partial<LayerState>) => void

  // FX racks (Phase 3) : one action surface for all four rack scopes.
  addFx: (scope: FxScope, shaderId: string) => void
  removeFx: (scope: FxScope, instId: string) => void
  toggleFx: (scope: FxScope, instId: string) => void
  // On/Off for the whole master chain : all non-locked master FX at once.
  toggleMasterChain: () => void
  /** On/Off for one rack's whole chain (a source's effects) : all off if every
   *  unit is on, else all on. Locked units are left alone. */
  toggleRackChain: (scope: FxScope) => void
  setFxOpacity: (scope: FxScope, instId: string, v: number) => void
  moveFx: (scope: FxScope, instId: string, dir: -1 | 1) => void
  // Drag-and-drop reorder: place instId before beforeId (null = end of chain).
  reorderFx: (scope: FxScope, instId: string, beforeId: string | null) => void
  setFxInput: (scope: FxScope, instId: string, name: string, value: number | number[]) => void
  /** Replace every input of one FX unit at once (one undo step) : the Finishing "default". */
  setFxInputs: (scope: FxScope, instId: string, inputs: Record<string, number | number[]>) => void
  // FX clipboard : copy a unit, then either overwrite another unit of the SAME
  // shader with its settings, or drop a fresh copy into any rack that can host
  // it. Transient — like `rightView`, it is not part of a Session.
  fxClipboard: { shaderId: string; name: string; inputs: Record<string, number | number[]>; opacity: number; sidechain: SidechainRef | null; sidechain2: SidechainRef | null; blendArea?: FxBlendArea } | null
  /** How many times each Vary has fired : index 0..3 the layers, 4 the global
   *  one. A button keys a one-shot blink on its count, so every fire is seen,
   *  however it was fired (a click, a modulator, MIDI, OSC). Transient : not in
   *  the composition, so it never enters undo or a session. */
  varyPulse: number[]
  /** How many times the global Randomize has fired (button, R key, MIDI pad) :
   *  the button blinks on it. Transient, like varyPulse. */
  randPulse: number
  bumpRandPulse: () => void
  copyFx: (scope: FxScope, instId: string) => void
  /** Overwrite one unit's settings from the clipboard. Same shader only. */
  pasteFxSettings: (scope: FxScope, instId: string) => void
  /** Add a fresh copy to a rack, after `afterId` (null = end of chain). */
  pasteFxAsNew: (scope: FxScope, afterId: string | null) => void
  // One FX unit into ANOTHER rack : the right-click "Copy to…" rows and the
  // cross-rack drag. Copy = a fresh unit (its own id, no modulation); move = the
  // same unit, its modulation following it. Both insert before `beforeId` (else
  // at the end), never past the pinned finalizers, and refuse (false) where the
  // target rack can't host the shader (canHostFx).
  copyFxTo: (from: FxScope, instId: string, to: FxScope, beforeId?: string | null) => boolean
  moveFxTo: (from: FxScope, instId: string, to: FxScope, beforeId?: string | null) => boolean
  // Native convolution nodes: choose the sidechain (impulse) source. `which` 2
  // sets the second input of a three-input node (the Matte's matte).
  setFxSidechain: (scope: FxScope, instId: string, ref: SidechainRef | null, which?: 1 | 2) => void

  // Randomize (brief §7) : scoped draws from curated aesthetic ranges.
  // `intensity` 1 = full structural re-roll; <1 = a walk from the current scene.
  randomize: (scope: RandomizeScope, intensity?: number) => void
  // Variation : a baseline-anchored variant of the whole scene (structure fixed,
  // continuous values nudged by `amount` 0..1). Baseline captured on first press.
  variationBaseline: CompositionState | null
  applyVariation: (amount: number) => void
  // Re-roll each Meta knob's destinations (up to 8) + value : a fresh macro
  // surface (fired by 'Randomize Meta Knobs'; the smoother applies it).
  randomizeMetaBank: () => void
  // Randomize the master chain's FX PARAMETERS in place (keep the chain,
  // keep the Vibe) : the ⚄ next to the Master title.
  randomizeMasterParams: () => void

  // Name of the Vibe palette currently applied (P/Shift+P + the picker share
  // it so the Inspector always shows what's on). Transient UI, not persisted.
  vibePresetName: string | null
  setVibePresetName: (n: string | null) => void

  // Meta Controller (Phase 5) : 16 macro knobs.
  midiLearn: number | null // knob index armed for CC learn
  setMidiLearn: (i: number | null) => void

  // Global MIDI Learn (dataFLOU's Ableton-style mode) : the toolbar button
  // arms it, blue overlays appear on every learnable control, click one and
  // move a MIDI control to bind (green = already bound). Bindings other than
  // the Meta knobs' CCs (those live in the session's metaKnobs) are machine-
  // local : they persist in localStorage, keyed by a stable target id
  // ('scene:0', 'transport:morph', 'fire:vary', …).
  midiLearnMode: boolean
  midiLearnTarget: string | null
  setMidiLearnMode: (on: boolean) => void
  setMidiLearnTarget: (t: string | null) => void
  midiMap: Record<string, MidiBinding>
  // `scope` : where the mapping goes (this computer by default, as before)
  setMidiBinding: (id: string, b: MidiBinding | null, scope?: MappingScope) => void
  /** Learn armed from a modulator card's own button : Learn goes off again once
   *  that input is learned (null : the ordinary, staying Learn). */
  learnOnce: string | null
  /** Learn one modulator input (mod:in:<slot> / mod:take:<slot>) : Learn on,
   *  that input armed, off again when a control is learned onto it. */
  learnModInput: (id: string) => void
  /** Forget a modulator input's control, in both scopes, MIDI and OSC. */
  forgetModInput: (id: string) => void
  // OSC Learn : the same targets, played by OSC messages outside /opsia
  // (oscLearn.ts). This computer's, in localStorage like the MIDI map.
  oscMap: Record<string, OscBinding>
  setOscBinding: (id: string, b: OscBinding | null, scope?: MappingScope) => void
  // The session's own mappings (Learn into : this session) : saved in the
  // session file, brought by a load, emptied by New, kept by Generate (the
  // same piece, a new look), never touched by scenes. On an input they use,
  // they silence this computer's mappings (mappings.ts).
  sessionMidiMap: Record<string, MidiBinding>
  sessionOscMap: Record<string, OscBinding>
  // Where Learn puts what it learns (shown beside MIDI Learn while it is on).
  // Per computer, this computer by default.
  learnScope: MappingScope
  setLearnScope: (scope: MappingScope) => void
  // One mapping to the other scope (an existing one there is replaced).
  moveMapping: (kind: 'midi' | 'osc', id: string, to: MappingScope) => void
  // This computer's mappings all into the session / the session's copied here.
  moveAllMappingsToSession: () => void
  copySessionMappingsToComputer: () => void
  // Everything learned on one control : MIDI and OSC, both scopes (the learn
  // overlay's right-click; a Macro knob's own CC too).
  clearMappings: (id: string) => void
  // Learned OSC controls answer their controller (by its IP) on its reply
  // port : off until a port is set; `on` false turns one controller off.
  oscReplies: Record<string, { port: number; on: boolean }>
  setOscReply: (host: string, patch: Partial<{ port: number; on: boolean }> | null) => void
  // Which MIDI input feeds the app ('' = all inputs). Machine-local.
  midiInputName: string
  setMidiInputName: (name: string) => void
  // MIDI OUTPUT (e.g. to an Ableton Move over USB). Machine-local, not in a session.
  //   midiOutputName : the chosen output port ('' = none)
  //   midiClockOut   : send MIDI clock (24 PPQN) + Start/Stop at the app BPM
  //   midiThru       : forward incoming MIDI to the output (Opsia as a router)
  midiOutputName: string
  setMidiOutputName: (name: string) => void
  midiClockOut: boolean
  setMidiClockOut: (on: boolean) => void
  midiThru: boolean
  setMidiThru: (on: boolean) => void
  // MIDI clock IN (this computer's) : the BPM follows the clock on the MIDI
  // input, the Seq transport its Start / Continue / Stop (midi.ts, midiClockIn.ts).
  midiClockIn: boolean
  setMidiClockIn: (on: boolean) => void
  // What a fader or knob learned from now on starts as : pickup (it waits to
  // reach the value) or jump (false : it takes the value at once, as before).
  midiPickupDefault: boolean
  setMidiPickupDefault: (on: boolean) => void
  updateMetaKnob: (i: number, partial: Partial<MetaKnobState>) => void
  setMetaValue: (i: number, v: number) => void
  // Toggle a destination on a knob (capped at META_MAX_DESTS).
  toggleMetaDest: (i: number, target: ModTarget) => void

  // Modulation (Phase 5) : the 8-slot bank + the capped matrix.
  updateModulator: (i: number, partial: Partial<ModulatorConfig>) => void
  // Upserts by (mod, target): re-assigning the same pair updates its depth.
  // Returns false when the cap would be exceeded (legibility = simplexité).
  assignMod: (mod: number, target: ModTarget, depth: number, mode?: ModMode) => boolean
  // Random modulation over a set of candidate parameter targets. Always re-rolls
  // (source + depth) any EXISTING assignment on those targets; when `addNew`, also
  // seeds random assignments onto a subset of the still-unassigned ones (respecting
  // the cap). The Inspector/rack right-click menus drive this : "Assign and
  // randomize modulation" passes addNew=true, "Randomize modulation" passes false.
  randomizeModulation: (candidates: ModTarget[], addNew: boolean) => boolean
  removeAssignment: (id: string) => void
  setAssignmentDepth: (id: string, depth: number) => void
  /** A trigger binding's re-fire floor in ms (a dice, a Vary); undefined : the default. */
  setAssignmentEvery: (id: string, ms: number | undefined) => void
  toggleAssignmentMuted: (id: string) => void
  setAssignmentMode: (id: string, mode: ModMode) => void
  // The binding's shaping (combine, threshold, integrate) : a patch over what it
  // has; a field set to undefined goes, and an all-off shape is none.
  setAssignmentShape: (id: string, patch: Partial<ModShape>) => void

  // The currently-selected source/FX whose ISF INPUTS the auto-UI renders.
  selection: Selection
  setSelection: (s: Selection) => void

  // UI chrome (persisted to localStorage, not to sessions).
  uiZoom: number
  setUiZoom: (z: number) => void
  // Projection warp (keystone / corner-pin) : per-machine output alignment,
  // persisted to localStorage (not part of a scene). Corners are 8 normalized
  // numbers: TL, TR, BR, BL (x,y each), 0..1 in output space.
  warpEnabled: boolean
  warpGrid: boolean
  warpCorners: number[]
  setWarpEnabled: (on: boolean) => void
  setWarpGrid: (on: boolean) => void
  /** Output pixels the warped frame's edge fades over (0 : crisp, anti-aliased). */
  warpFeather: number
  setWarpFeather: (px: number) => void
  /** The projector window enlarges the frame through a cubic, not bilinear :
   *  per machine (it follows the render scale and the projector), off by default. */
  outSharp: boolean
  setOutSharp: (on: boolean) => void
  setWarpCorner: (corner: number, x: number, y: number) => void
  resetWarp: () => void
  // The warp travels with the session : saved into it, restored from it. A
  // per-computer choice (persisted) : off, the warp stays this computer's.
  warpInSession: boolean
  setWarpInSession: (on: boolean) => void
  // The warp on screen came from the open session (Mapping : save with session).
  // Its edits then belong to that session and never touch this computer's own
  // warp (kept in localStorage), which comes back with a session that has none,
  // with New, or when the option is turned off. Transient.
  warpFromSession: boolean
  // Fullscreen output window (projector) is open + mirroring. Transient.
  outputActive: boolean
  setOutputActive: (on: boolean) => void
  // NDI output : machine-local config (persisted, so NDI comes back on its own
  // after a restart at the venue) + the live status streamed from the NDI process.
  // `ndiActive` mirrors ndi.enabled for the places that only need on/off.
  ndi: NdiConfig
  setNdi: (patch: Partial<NdiConfig>) => void
  ndiStatus: NdiStatus
  setNdiStatus: (s: NdiStatus) => void
  ndiActive: boolean
  // Spout (Windows) / Syphon (macOS), native addons. Transient. `shareRoute` :
  // where the sender runs (the preload = fast; main = the fallback) and whether
  // it takes top-down frames (no CPU flip).
  shareActive: boolean
  shareRoute: { local: boolean; topDown: boolean }
  setShareActive: (on: boolean, route?: { local: boolean; topDown: boolean }) => void
  // Light output (ArtNet/DMX · WLED). Machine-local (venue-specific), persisted.
  // ── Lights (the Lights page, key T : shared/lights.ts, lights/) ──
  /** The room : fixtures, their patch, the outputs (this computer). */
  lightRig: LightRig
  setLightRig: (patch: Partial<LightRig>) => void
  addLightFixture: (kind: LightKind) => string
  updateLightFixture: (id: string, patch: Partial<LightFixture>) => void
  removeLightFixture: (id: string) => void
  duplicateLightFixture: (id: string) => string | null
  addLightOutput: (kind: LightOutputKind) => string
  updateLightOutput: (id: string, patch: Partial<LightOutput>) => void
  removeLightOutput: (id: string) => void
  /** The piece : what each fixture shows, the masters, the light scenes (the session). */
  lightsSession: LightsSession
  setLightLook: (id: string, patch: Partial<LightLook>) => void
  setLightLooks: (ids: string[], patch: Partial<LightLook>) => void
  setLightTune: (id: string, patch: Partial<LightTune>) => void
  setLightsMaster: (patch: Partial<LightsMaster>) => void
  saveLightScene: () => void
  recallLightScene: (id: string) => void
  renameLightScene: (id: string, name: string) => void
  deleteLightScene: (id: string) => void
  applyLightShow: (id: string, ids?: string[]) => void
  /** Bumped when the look should fade in (a light scene, a show) : the engine fades. */
  lightFadeEpoch: number
  lightsBlack: boolean
  setLightsBlack: (on: boolean) => void
  lightsPageOpen: boolean
  setLightsPageOpen: (on: boolean) => void
  lightSel: string | null
  setLightSel: (id: string | null) => void
  /** Every fixture picked on the map or in the list (the selected one among them) :
   *  a look, a tuning or a show goes to all of them; Shift / Ctrl + click adds. */
  lightPicked: string[]
  /** The light scenes as cues : the one in now, when it went (performance.now()),
   *  whether the cues follow on by themselves, and the fade the last one took. */
  lightCue: string | null
  lightCueAt: number
  lightCueRun: boolean
  lightFadeSec: number | null
  goLightCue: (dir: 1 | -1) => void
  setLightCueRun: (on: boolean) => void
  updateLightScene: (id: string, patch: { fade?: number | null; follow?: number; link?: string | null }) => void
  /** The test pattern : when it started (performance.now()), null : off. */
  lightTest: number | null
  setLightTest: (on: boolean) => void
  /** Every light on an output readdressed one after the other (the patch view). */
  autoAddressLights: (out: string) => void
  /** A row of `n` of a light across the picture (or down it), addressed in turn. */
  addLightRow: (id: string, n: number, dir: 'across' | 'down') => void
  /** `n` lights of one kind in a chain : on the Enttec output (made if none), in a
   *  row, addressed one after the other (the Set up guide). */
  addLightChain: (profile: LightProfile, n: number) => void
  /** Lights on the map for what answered on the line (RDM), at their own addresses. */
  addLightsFromLine: (out: string, devs: Array<{ name: string; address: number; profile: LightProfile }>) => void
  /** Several lights changed in one go (a drag of the picked ones : one write). */
  updateLightFixtures: (list: Array<[string, Partial<LightFixture>]>) => void
  setLightKind: (id: string, kind: LightKind) => void
  /** Light setups : the rig and what the lights show, by name, on this computer
   *  (and as files). Loading one replaces both and leaves the picture alone; the
   *  setup it replaces is kept under its own name first, so nothing is lost. */
  lightSetups: LightSetup[]
  lightSetupName: string
  saveLightSetup: (name: string) => void
  loadLightSetup: (name: string) => void
  deleteLightSetup: (name: string) => void
  applyLightSetup: (setup: LightSetup) => void
  currentLightSetup: (name?: string) => LightSetup
  toggleLightPick: (id: string) => void
  setLightPicked: (ids: string[]) => void
  addLightGroup: (members: string[], name?: string) => string
  updateLightGroup: (id: string, patch: { name?: string; members?: string[] }) => void
  removeLightGroup: (id: string) => void
  setLightGroupLevel: (id: string, v: number) => void
  setLightGroupTune: (id: string, patch: Partial<GroupTune>) => void
  setLightTunes: (ids: string[], patch: Partial<LightTune>) => void
  /** A profile's channels on these fixtures (its kind and size with them). */
  applyLightProfile: (ids: string[], profile: LightProfile) => void
  addLightProfiles: (list: LightProfile[]) => void
  removeLightProfile: (id: string) => void
  lightIdentify: string | null
  identifyLight: (id: string | null) => void
  // Embodied control (MediaPipe Hands + Pose). Machine-local (a webcam is
  // machine-bound, like warp), persisted, NOT part of a session. The tracker
  // (engine/bodyTracker.ts) follows this; a `body` modulator reads the bus.
  bodyControl: BodyControlConfig
  setBodyControl: (partial: Partial<BodyControlConfig>) => void
  /** One Body rule on or off ('toggle' : flipped). The ONE write every route
   *  takes : its box, MIDI (a note toggles, a CC sets), the act:rule:* actions,
   *  OSC, later the rule sequencer. A rule not there (deleted) is left alone;
   *  it fires nothing (an inactive rule's gestures still show in the monitor). */
  setBodyRuleActive: (id: string, on: boolean | 'toggle', source: BodyRuleSource) => void
  // The full-page Body view (B). Transient.
  bodyPageOpen: boolean
  setBodyPageOpen: (on: boolean) => void
  // ...in its own window (PageWindow.tsx), asked for from the Body button's
  // right-click menu. Only while it is open, as the Output page's.
  bodyPageWindow: boolean
  setBodyPageWindow: (on: boolean) => void
  // Resolume OSC mapper : Palinopsia signals (rows) × Resolume addresses
  // (columns). Travels with the session; also kept in localStorage so it
  // survives a restart before the session is saved. Every edit is refused while
  // `locked` (recalling a snapshot is a performance move and still works).
  resolume: ResolumeMap
  // The dataflou mesh : Palinopsia as a node (on/off, name, universe).
  dataflou: DfConfig
  setDataflou: (patch: Partial<DfConfig>) => void
  // Fulldome output (Output page) : the domemaster mapping + the simulator view.
  // Kept in localStorage (the venue) AND saved with the session (the piece).
  dome: DomeConfig
  setDome: (patch: Partial<DomeConfig>) => void
  // The output transform : the whole frame moved as one picture (flat output).
  // Saved with the session; New and older files start at identity.
  outXform: OutXform
  setOutXform: (patch: Partial<OutXform>) => void
  // Bumped by a reset : the engine zeroes its spin angle when it changes.
  outXformReset: number
  resetOutXform: () => void
  // Space (shared/spatial.ts) : Sonify on a speaker array or as objects for a
  // renderer. The venue part is this computer's (localStorage); the voices'
  // places travel with the session.
  space: SpaceConfig
  setSpace: (patch: Partial<SpaceConfig>) => void
  setSpaceVoice: (voice: SpaceVoice, patch: Partial<VoicePlace>) => void
  setDomeSim: (patch: Partial<DomeConfig['sim']>) => void
  // The dome viewer (DomeViewer.tsx) : what it shows, and whether it is alone in a
  // window of its own rather than on the Output page. Transient.
  domeView: '3d' | 'master' | 'equirect'
  setDomeView: (v: '3d' | 'master' | 'equirect') => void
  domeViewWindow: boolean
  setDomeViewWindow: (on: boolean) => void
  /** The main window's preview shown as the 3D dome viewer while the dome is on
   *  (right-click the preview, or Shift+V). Per computer (`opsia.previewDome`),
   *  never in a session; with the dome off the preview is the flat picture. */
  previewDome: boolean
  setPreviewDome: (on: boolean) => void
  resolumePageOpen: boolean
  setResolumePageOpen: (on: boolean) => void
  setResolume: (patch: Partial<ResolumeMap>) => void
  /** Adopt a parsed composition : its catalogue becomes the columns. Existing
   *  connections survive wherever their address still exists. */
  resoLoadSession: (session: ResoSession) => void
  resoToggleCell: (inputId: string, outputId: string) => void
  resoSetCellAmount: (inputId: string, outputId: string, amount: number) => void
  resoAddInput: (source: string) => void
  resoRemoveInput: (id: string) => void
  resoUpdateInput: (id: string, patch: Partial<ResoInput>) => void
  resoMoveInput: (id: string, dir: -1 | 1) => void
  resoAddOutput: (o: Omit<ResoOutput, 'id'>) => void
  resoRemoveOutput: (id: string) => void
  resoUpdateOutput: (id: string, patch: Partial<ResoOutput>) => void
  resoToggleFold: (group: string) => void
  resoClearCells: () => void
  /** Roll the pins : a fresh random set of connections. Returns how many, or −1
   *  when there is nothing to wire (no rows or no eligible columns, or locked). */
  resoRandomize: () => number
  /** store = true writes the current connections into the slot; false recalls it. */
  resoSnapshot: (slot: number, store: boolean) => void
  // HIVE output (open NDI-alternative). hiveOutActive is transient; port persists.
  hiveOutActive: boolean
  setHiveOutActive: (on: boolean) => void
  hiveOutPort: number
  setHiveOutPort: (p: number) => void
  // Audio ingest (Slab 1) : enable is transient; source/device persist.
  audioEnabled: boolean
  setAudioEnabled: (on: boolean) => void
  audioSource: 'both' | 'osc' | 'local'
  setAudioSource: (s: 'both' | 'osc' | 'local') => void
  audioDeviceId: string | null
  /** The chosen input's name, to find it again when its id changed (another
   *  build of the app, the interface in another port). */
  audioDeviceLabel: string | null
  setAudioDeviceId: (id: string | null, label?: string | null) => void
  // Monitoring / passthrough : hear the local input through an output device
  // while it also drives reactivity. Machine-local (venue rig), persisted.
  audioMonitor: boolean
  setAudioMonitor: (on: boolean) => void
  audioMonitorLevel: number
  setAudioMonitorLevel: (v: number) => void
  audioMonitorSink: string // output device id ('' = system default)
  setAudioMonitorSink: (id: string) => void
  // Which channels of each device (a pair or one, mono) : the input it listens
  // to, the main output (Sonify and the Audio Layer) and the monitor's output.
  // Per computer, like the devices.
  audioInCh: ChPick
  setAudioInCh: (p: ChPick) => void
  soniOutCh: ChPick
  setSoniOutCh: (p: ChPick) => void
  audioMonitorCh: ChPick
  setAudioMonitorCh: (p: ChPick) => void
  // The audio engine's sample rate and buffer (per computer; 0 : the device's
  // rate / the automatic lowest buffer)
  audioFormat: AudioFormat
  setAudioFormat: (f: AudioFormat) => void
  // USB-noise denoiser : adaptive notch filter. On/off + the learned notch
  // frequencies (Hz). Machine-local (the noise is per-rig), persisted.
  audioDenoise: boolean
  setAudioDenoise: (on: boolean) => void
  audioDenoiseNotches: Array<{ f: number; q: number }>
  setAudioDenoiseNotches: (notches: Array<{ f: number; q: number }>) => void
  // The Mixer's master switch : every layer's A/B coupling at once (the audio
  // tab's "coupling" button is the same switch). On at launch : a show that
  // paused it doesn't silently lose its coupling the next day. Transient.
  couplingOn: boolean
  setCouplingOn: (on: boolean) => void
  // Proximity (Field macro) : 0 far/vista · 0.5 neutral · 1 close/personal.
  // Pushes the Context mood; optional audio (brightness) drive. Persisted.
  proximity: number
  setProximity: (v: number) => void
  proximityAudio: boolean
  setProximityAudio: (on: boolean) => void
  // Field macros : global spatial-material controls (0.5 = neutral deadzone).
  density: number
  setDensity: (v: number) => void
  gestureTexture: number
  setGestureTexture: (v: number) => void
  coalesce: number
  setCoalesce: (v: number) => void
  // Temperament controls (0 = off). Tonicity: tonal audio → colour,
  // noise → mono (§3.10). Shutter: stop-motion frame-stepping (§1.7). Drift: slow
  // analog-instability wander + rare accidents over the grade (§1.8).
  tonicity: number
  setTonicity: (v: number) => void
  shutter: number
  setShutter: (v: number) => void
  drift: number
  setDrift: (v: number) => void
  // Flow ↔ Interruption (bipolar, 0.5 = neutral) : Flow softens toward a liquid,
  // continuous image; Interruption stutters (frame-holds / breakup / blank stabs).
  flow: number
  setFlow: (v: number) => void
  // Superimposition flicker (Cameraless §5.2 : 0 = off) + animated-sound loop
  // (§4.4 : samples a scanline of the output and sends it to Pandore over OSC).
  superFlicker: number
  setSuperFlicker: (v: number) => void
  markSignalEnabled: boolean
  markSignalY: number
  setMarkSignal: (partial: Partial<{ enabled: boolean; y: number }>) => void
  // World / diegesis : a bank of editable presets (built-ins + user worlds).
  // Selecting one biases the composition; the World page (W) edits/creates them.
  worlds: World[]
  world: string // active world id
  setWorld: (id: string) => void
  // How much of the active World's mood is on (engine/worldAmount.ts) : 0..1,
  // per machine like the field macros. Modulatable, OSC /opsia/world/amount.
  worldAmount: number
  setWorldAmount: (v: number) => void
  // A built-in edited this session back to how it ships.
  resetWorld: (id: string) => void
  // An edited built-in kept as a user World of its own (a unique name), the
  // built-in put back as it ships; the active one hands over to the copy with
  // nothing re-applied. Returns the copy's id.
  saveWorldAsMine: (id: string) => string
  // The composition's coupling / Context mood / film / audio routing into a
  // World : a built-in gets a new user World; returns the World edited.
  takeWorldFromComposition: (id: string) => string
  addWorld: (fromId?: string) => string // clone → new user world; returns its id
  updateWorld: (id: string, partial: Partial<World>) => void
  deleteWorld: (id: string) => void
  renameWorld: (id: string, name: string) => void
  worldPageOpen: boolean
  setWorldPageOpen: (on: boolean) => void
  // The full-page Output / Mapping view is showing. Transient.
  outputPageOpen: boolean
  setOutputPageOpen: (on: boolean) => void
  // ...in its own window rather than over the instrument (PageWindow.tsx),
  // asked for from the Output button's right-click menu. Only while it is open :
  // the page always opens in the app otherwise.
  outputPageWindow: boolean
  setOutputPageWindow: (on: boolean) => void
  // ── Complex Output (shared/complexOut.ts, complex/) : the screens and their
  // slices. This computer's, like the keystone; a session brings its own only when
  // "with session" is on (then its edits are the session's, as with the keystone).
  complexOut: CxSetup
  setComplexOut: (next: CxSetup | ((s: CxSetup) => CxSetup)) => void
  /** one control of it (OSC, MIDI, a Macro knob let go) */
  setComplexValue: (who: string, field: CxModField, v: number) => void
  /** the screens are open. Never on by itself but in an installation. */
  complexLive: boolean
  setComplexLive: (on: boolean) => void
  complexInSession: boolean
  setComplexInSession: (on: boolean) => void
  complexFromSession: boolean
  complexPageOpen: boolean
  setComplexPageOpen: (on: boolean) => void
  /** in its window (false : no window could open, it shows over the instrument) */
  complexPageWindow: boolean
  setComplexPageWindow: (on: boolean) => void
  // Global modulation mute (transient) : freezes every modulator output.
  modBypass: boolean
  toggleModBypass: () => void
  // Meta: show the last four knobs (13–16) as two XY performance pads (default on).
  metaXYPads: boolean
  toggleMetaXYPads: () => void
  // The Macro knobs row (the MACRO button at the Modulation row's right end) :
  // shown or not, per machine (`opsia.macroBar`), hidden by default. Hiding is
  // a view only : the knobs keep playing (modulation, MIDI, OSC, Generate).
  macroBar: boolean
  setMacroBar: (on: boolean) => void
  renderScale: number
  setRenderScale: (v: number) => void
  // The composition's native resolution (machine-local : the output rig's size,
  // NOT part of a session, so a show file stays resolution-independent). The
  // engine renders at compW × compH × renderScale. Default 1920×1080 ; set wider
  // for multi-projector spans (e.g. 7680×2160). renderScale is the quality dial.
  compW: number
  compH: number
  setCompSize: (w: number, h: number) => void
  // The Satosphère button : a w × h composition while the dome is on (now, or
  // when it goes on), this computer's own size back when it goes off.
  squareCompForDome: (w: number, h: number) => void
  // Strobe-safety limiter (photosensitive) : 0 = off, higher = tighter flash cap.
  strobeSafe: number
  setStrobeSafe: (v: number) => void
  // While the dome holds Flash safety at its tighter default : the level to give
  // back when the dome turns off (null : the level is yours). Never persisted.
  strobeSafeDomeBack: number | null
  // Sonify (the S page) : the image-to-sound engine's whole config. Persisted
  // to localStorage (per-machine, like OSC config), pushed to the engine on
  // every write : one write path, same as everything else.
  sonifyPageOpen: boolean
  setSonifyPageOpen: (on: boolean) => void
  // ...in its own window (PageWindow.tsx), asked for from the Sonify button's
  // right-click menu. Only while it is open, as the Output page's.
  sonifyPageWindow: boolean
  setSonifyPageWindow: (on: boolean) => void
  // The Source Editor (Alt+E) : a full-page takeover. Transient.
  sourceEditorOpen: boolean
  setSourceEditorOpen: (on: boolean) => void
  // Your own shaders (the Source Editor) : what the menus list as "my shaders"
  // (the sources themselves are in SHADER_BY_ID, shaders/userShaders.ts).
  userShaders: UserShaderInfo[]
  setUserShaders: (list: UserShaderInfo[]) => void
  upsertUserShader: (info: UserShaderInfo) => void
  removeUserShader: (id: string) => void
  // Live recording state (set by the global recorder) : drives the REC pill.
  recording: boolean
  recordingSince: number
  setRecording: (on: boolean) => void
  // The chosen recording format + rate (machine-local; the MIDI record toggle
  // uses them too).
  recordPrefs: RecordPrefs
  setRecordPrefs: (patch: Partial<RecordPrefs>) => void
  sonify: SoniConfig
  setSonify: (next: SoniConfig) => void
  // The Audio Layer (the layers tab, under L4) : two slots, a sound file or a
  // live input each, mixed into Sonify's output (saved with the session).
  audioLayer: AudioLayerState
  // Which live slots are open : runtime only, never saved, so loading a session,
  // an undo or New never opens a microphone by itself (like the camera). Picking
  // an input opens it, so does its open button, and an installation's boot.
  audioLayerArmed: AudioLayerArmed
  /** Open a live slot's input or NDI source (no slot : every such slot, an
   *  installation's boot). */
  armAudioLayer: (slot?: 'A' | 'B') => void
  /** A file into a slot. `keep` keeps the slot's transport, volume and pan (the
   *  clip row stepping through a folder); else a fresh slot (its volume kept). */
  setAudioLayerFile: (slot: 'A' | 'B', mediaId: string, mediaName: string, mediaPath: string, keep?: boolean) => void
  /** A live input into a slot ('' : the default device), opened : the
   *  performer's pick. Its channels stay on the same device (another one : 1+2);
   *  the same input picked again opens it anew. */
  setAudioLayerLive: (slot: 'A' | 'B', deviceId: string, deviceLabel: string) => void
  /** An NDI® source's sound into a slot, opened (the performer's pick); the same
   *  source picked again opens it anew. */
  setAudioLayerNdi: (slot: 'A' | 'B', name: string) => void
  patchAudioLayerSlot: (slot: 'A' | 'B', patch: Partial<AudioLayerSlot>) => void
  clearAudioLayerSlot: (slot: 'A' | 'B') => void
  patchAudioLayer: (patch: Partial<Pick<AudioLayerState, 'mix' | 'volume' | 'mute'>>) => void
  /** Both file slots : true = from their in points, together (a synced start);
   *  false = paused. */
  playAudioLayer: (on: boolean) => void
  // Sonify step sequencer (Mixer page) : evolves the sound over time.
  soniSeq: SoniSeq
  setSoniSeqOn: (on: boolean) => void
  setSoniSeqRate: (rate: SoniSeqRate) => void
  setSoniSeqStepMs: (ms: number) => void
  setSoniSeqLen: (n: number) => void
  toggleSoniSeqVoice: (step: number, voice: number) => void
  setSoniSeqStepPreset: (step: number, preset: string) => void
  clearSoniSeqStep: (step: number) => void
  setSoniSeqCur: (i: number) => void
  setSoniSeqMode: (mode: SoniSeq['mode']) => void
  setSoniSeqBounceDecay: (v: number) => void
  setSoniSeqBias: (v: number) => void
  setSoniSeqEdge: (edge: SoniSeq['edge']) => void
  randomizeSoniSeq: () => void
  resetSoniSeq: () => void
  // The key sequencer (Sonify seq view) : root / scale over time.
  soniKeySeq: SoniKeySeq
  soniKeyCur: number // runtime : the List step playing (-1 = none)
  setSoniKeySeq: (patch: Partial<SoniKeySeq>) => void
  setSoniKeySeqOn: (on: boolean) => void
  /** A written key : List's (steps) or Picture's own (picSteps). */
  setSoniKeyStep: (i: number, patch: Partial<SoniKeyStep>, list?: 'steps' | 'picSteps') => void
  setSoniKeyCur: (i: number) => void
  randomizeSoniKeySteps: (list?: 'steps' | 'picSteps') => void
  resetSoniKeySeq: () => void

  // ── Assemble : the corpus-based automatic editor ──────────────────────
  // The corpus is machine-local and derived (re-analysing is near-instant from
  // the on-disk cache), so only the FOLDER, the recipe and the saved
  // assemblages persist. `map` holds the PCA layout, recomputed with the corpus.
  assembleFolder: string
  assembleCorpus: AssembleCorpus | null
  assembleMap: Array<[number, number]>
  assembleParams: AssembleParams
  assemblages: Assemblage[]
  /** Non-null while a sweep or an export is running (drives the progress bar). */
  assembleBusy: { label: string; pct: number } | null
  setAssembleCorpus: (folder: string, c: AssembleCorpus | null) => void
  setAssembleParams: (p: Partial<AssembleParams>) => void
  setAssembleBusy: (b: { label: string; pct: number } | null) => void
  /** Read the corpus folder's subfolders too (machine-local, like the folder). */
  assembleRecursive: boolean
  setAssembleRecursive: (on: boolean) => void
  saveAssemblage: (a: Assemblage) => void
  deleteAssemblage: (id: string) => void
  /** Put an assemblage on a layer as a source (the edit rides on the slot). */
  setSourceAssemble: (layer: number, slot: 'A' | 'B', a: Assemblage) => void
  /** Change an Assemblage slot's own recipe (live mode follows it at once;
   *  new / vary cut with it). Undoable like any slot edit. */
  setSlotAssembleRecipe: (layer: number, slot: 'A' | 'B', patch: Partial<AssembleParams>) => void

  // Depth engine mode (2.5D) : off · synthetic test bowl · AI monocular estimate.
  depthMode: 'off' | 'synth' | 'estimate'
  setDepthMode: (m: 'off' | 'synth' | 'estimate') => void
  /** AI depth detail : the inference size, long side in px (per machine). */
  depthRes: number
  setDepthRes: (px: number) => void
  collapsed: Record<string, boolean>
  toggleSection: (key: string) => void
  setCollapsed: (key: string, collapsed: boolean) => void
  // Finishing view: exclusively open one finalizer sub-section (Vibe / Context /
  // Finalizer), collapsing the other two : or collapse it if already open.
  showFinishingSub: (shaderId: string) => void

  // Global tempo : drives BPM-synced modulator clocks; OSC-controllable.
  setBpm: (bpm: number) => void
  // Global time multiplier (1/64×…64×, 1 = realtime) : scales every visual clock.
  globalSpeed: number
  setGlobalSpeed: (x: number) => void
  // Scene/Randomize morph time in ms (0…30000, 100 = quick) : crossfade, not snap.
  morphMs: number
  setMorphMs: (ms: number) => void
  /** Launch on the beat (launch.ts) : what a scene recall, a chain step, a
   *  layer's next source, its A↔B and Generate wait for. Saved with the
   *  session and on this computer, like the Morph time. */
  launchQ: LaunchQuantize
  setLaunchQ: (q: LaunchQuantize) => void
  // Scene transitions (shared/transition.ts) : the shape a scene recall, the
  // sequencer, New, Generate and a session opened hand the picture over
  // through, over the Morph time. Dissolve = the Morph as ever. Saved with the
  // session and remembered on this computer, like the Morph time. A scene's own
  // (SceneEntry.transition) wins for that scene.
  transition: Transition
  setTransition: (patch: Partial<Transition>) => void
  // Generate takes the theme's own transition when it names one (off : the
  // global one; this computer's, never in a session)
  themeTransitions: boolean
  setThemeTransitions: (on: boolean) => void
  // A scene's own transition (null : follows the global one)
  setSceneTransition: (id: string, t: Transition | null) => void
  // The Transport's Vary amount (0.01..1) and Randomize amount (0.02..1) :
  // this computer's (localStorage), never in a session, like Speed and Morph.
  varyAmt: number
  setVaryAmt: (v: number) => void
  randIntensity: number
  setRandIntensity: (v: number) => void

  // OSC input config (persisted to localStorage). `enabled`/`port` are the
  // user's intent; `listening`/`addresses` reflect the main-process result.
  oscEnabled: boolean
  oscPort: number
  oscListening: boolean
  oscAddresses: string[]
  setOscConfig: (partial: Partial<{ enabled: boolean; port: number; listening: boolean; addresses: string[] }>) => void

  // Outbound OSC feedback (state mirror → Pandore). `enabled`/`host`/`port` are
  // the user's intent; the loop lives in oscInput.ts (applyOscOutput).
  oscOutEnabled: boolean
  oscOutHost: string
  oscOutPort: number
  oscOutIntervalMs: number
  setOscOutConfig: (partial: Partial<{ enabled: boolean; host: string; port: number; intervalMs: number }>) => void
  // Where Palinopsia sends (oscDests.ts) : several destinations, each its own
  // content. oscOutHost/Port mirror the first one (older readers, MCP tools).
  oscDests: OscDest[]
  setOscDests: (list: OscDest[]) => void
  // OSC in : multicast groups joined beside the port (per computer), and what the
  // last listen made of them; senders muted in the connections view (host:port,
  // or a whole host), heard and shown but never played
  oscMulticast: string[]
  setOscMulticast: (groups: string[]) => void
  oscMulticastStatus: { joined: string[]; failed: Array<{ group: string; error: string }>; on?: Record<string, string[]> } | null
  setOscMulticastStatus: (s: { joined: string[]; failed: Array<{ group: string; error: string }>; on?: Record<string, string[]> } | null) => void
  oscMuted: string[]
  toggleOscMuted: (key: string) => void
  // OSC aliases (oscAliases.ts) : controller addresses played onto /opsia ones
  oscAliases: OscAlias[]
  setOscAliases: (list: OscAlias[]) => void
  /** The session's own aliases (saved with it; on an address and value they take
   *  the place of this computer's). */
  sessionOscAliases: OscAlias[]
  setSessionOscAliases: (list: OscAlias[]) => void
  /** The session's own dataflou wires (saved with it; on their destination and
   *  source they take the place of this computer's). Main holds the node : the
   *  list goes there whenever it changes, and comes back when a wire of it is
   *  unwired or reshaped on the mesh. */
  sessionDfWires: DfSessionWire[]
  setSessionDfWires: (list: DfSessionWire[]) => void

  // User shader presets : app-persistent (localStorage), per shader id.
  userShaderPresets: Record<string, Array<{ name: string; values: Record<string, number | number[]> }>>
  addUserShaderPreset: (shaderId: string, name: string, values: Record<string, number | number[]>) => void
  deleteUserShaderPreset: (shaderId: string, name: string) => void

  // Scenes (Phase 6) : recallable full-instrument states, drag-arranged.
  scenes: SceneEntry[]
  activeSceneId: string | null
  saveScene: () => void
  /** Persistence : what scenes, Randomize, Variation, Generate, a World and the
   *  mix presets leave alone (persist.ts keys : a control's mod-target key,
   *  'lay:<i>:speed', 'layer:<i>'). Saved with the session, never in a scene. */
  pins: string[]
  togglePin: (key: string) => void
  unpin: (key: string) => void
  clearPins: () => void
  /** Write what plays now for this pin into every scene (one undo step). */
  setInEveryScene: (key: string, label: string) => void
  /** Sonify as it is now, written into every scene (Sonify's right-click). */
  setSonifyInEveryScene: () => void
  // Overwrite an existing scene with the current live state.
  updateSceneFromLive: (id: string) => void
  duplicateScene: (id: string) => void
  // Save a Randomize-All result as a scene WITHOUT touching the live state
  // (the brief's randomize-into-scene).
  randomSceneIntoBank: () => void
  /** `now` : at once, whatever the quantize (the cue's commit, the Agent);
   *  `from` : the morph starts from this picture (the cue's blend), not the
   *  composition; `ms` : over this, not the Morph time. */
  recallScene: (id: string, opts?: { now?: boolean; from?: CompositionState; ms?: number }) => void
  /** A scene's still (thumbs.ts) : never an undo step, never "changed". */
  setSceneThumb: (id: string, url: string) => void
  thumbsVersion: number
  /** The cue (cue.ts) : a scene armed as the next one, and the fader that
   *  scrubs toward it (0..1; `end` : the fader's end the cue sits at, 1 or 0 :
   *  after a take at the top the next cue sits at the other end, so the
   *  fader rocks between two decks). Runtime, never in a session. */
  cue: { sceneId: string | null; mix: number; end: 0 | 1 }
  armCue: (id: string | null) => void
  setCueMix: (v: number) => void
  /** TAKE : the cued scene, on the next bar (or the quantize), morphing from
   *  where the fader has brought the picture. */
  takeCue: () => void
  /** Idle return (installations, cue.ts tickIdle). Null : off. */
  idleReturn: IdleReturn | null
  setIdleReturn: (patch: Partial<IdleReturn> | null) => void
  renameScene: (id: string, name: string) => void
  deleteScene: (id: string) => void
  reorderScene: (id: string, beforeId: string | null) => void
  // Scene relation tags (macro-form sequencer). ensureSceneTags fills derived
  // defaults if a scene has none; setSceneTags edits them.
  ensureSceneTags: (id: string) => void
  setSceneTags: (id: string, patch: Partial<SceneTags>) => void

  // Metasurface : a continuous 2D scene-space. When active, the render loop feeds
  // the engine a Gaussian blend of the placed scenes at the cursor (surface.ts),
  // instead of the live composition. `x`/`y` are 0..1 on the plane.
  // The draw sequencer (path/timeMs/way/jump) persists with the session; the
  // live cursor (x/y), active + play toggles stay runtime. The render loop
  // advances the playhead and drives x/y along `path` when `play` is on.
  surface: {
    active: boolean
    x: number
    y: number
    path: { x: number; y: number }[]
    play: boolean
    timeMs: number
    way: 'forward' | 'backward' | 'pingpong'
    jump: number
    wiggle: number
    closed: boolean
  }
  setSurfaceActive: (active: boolean) => void
  setSurfaceXY: (x: number, y: number) => void
  setSurfacePath: (path: { x: number; y: number }[]) => void
  setSurfacePlay: (play: boolean) => void
  setSurfaceTimeMs: (ms: number) => void
  setSurfaceWay: (way: 'forward' | 'backward' | 'pingpong') => void
  setSurfaceJump: (pct: number) => void
  setSurfaceWiggle: (pct: number) => void
  setSurfaceClosed: (closed: boolean) => void
  // Context's light draw sequencer (on the Context unit : travels with sessions,
  // scenes and undo). A partial patch over the current (or default) path.
  setContextLightPath: (patch: Partial<LightPath>) => void
  setScenePos: (id: string, x: number, y: number) => void
  // Auto-place any scenes without a surface position (a sunflower spread).
  autoPlaceScenes: (force?: boolean) => void

  // Generative scene / relation sequencer (macro-form). Session-scoped.
  sequence: SequenceState
  setSequence: (patch: Partial<SequenceState>) => void
  toggleSequenceRunning: () => void
  // Recall a scene the SEQUENCER way: morph over `crossfadeMs` (0 = cut), with an
  // optional per-recall variation. Used by engine/sequencer.ts (wrapped silently
  // so auto-advances don't flood undo). Not for manual use.
  sequenceTo: (id: string, variation: number, crossfadeMs: number) => void
  sequencePageOpen: boolean
  setSequencePageOpen: (on: boolean) => void
  // ...in its own window (PageWindow.tsx), asked for from the Seq button's
  // right-click menu. Only while it is open, as the Output page's.
  sequencePageWindow: boolean
  setSequencePageWindow: (on: boolean) => void
  // The Seq page's lanes : which ones its transport starts (session-scoped),
  // and the Body rule timeline (kept on this machine beside the rules it plays,
  // engine/ruleSeqModel.ts; runs on the shared beat clock, engine/ruleSeq.ts).
  seqLanes: SeqLanes
  setSeqLaneArm: (lane: keyof SeqLanes['arm'], on: boolean) => void
  ruleSeq: RuleTimeline
  /** Every edit of the timeline (one undo step each : a drag writes once, on release). */
  setRuleSeq: (patch: Partial<RuleTimeline>) => void
  ruleSeqOn: boolean
  /** Run / stop the rule timeline on purpose (its play, the transport, MIDI, OSC). */
  setRuleSeqOn: (on: boolean) => void
  /** Black (black.ts) : the whole show faded to black over the Morph time. A live
   *  state : never saved, never in a session or a scene. */
  black: boolean
  setBlack: (on: boolean | 'toggle') => void
  /** The fade under way (or the last) : when it began (performance.now) and how
   *  long it takes, the Morph time at the press (the button draws it). */
  blackFadeAt: number
  blackFadeMs: number

  // Session round-tripping
  newSession: () => void
  /** Generate : replace the live session with a fresh one built from a theme. */
  generateTheme: (themeId: string) => void
  /** Generate's Init : the blankest session to start from (makeInitComposition). */
  generateInit: () => void
  loadSession: (s: Session) => void
  exportSession: () => Session
  // Path of the file this session is saved to (from Save As / Open) : enables a
  // plain Save that overwrites in place. Null after New (never saved yet).
  sessionPath: string | null
  setSessionPath: (p: string | null) => void

  // Finishing Touches : the three pinned finalizers (Vibe · Context · Finalizer)
  // as one bank: toggle bypasses/enables all three at once.
  toggleFinishing: () => void
}

/** A new pulse array with one counter advanced : a fresh array, so the one
 *  button subscribed to that index sees a change and replays its blink. */
// Each layer's Vary anchor (see varyLayer) : the layer before its first fire,
// and the variant we last made from it. Runtime only, never saved or undone.
const layerVaryBase: (LayerState | null)[] = []
const layerVaryLast: (LayerState | null)[] = []

function bumpPulse(p: number[] | undefined, i: number): number[] {
  const next = (p && p.length >= 5 ? p : [0, 0, 0, 0, 0]).slice()
  next[i] = (next[i] ?? 0) + 1
  return next
}

function updateLayer(
  layers: LayerState[],
  i: number,
  fn: (l: LayerState) => LayerState
): LayerState[] {
  return layers.map((l, idx) => (idx === i ? fn(l) : l))
}

/** Drop every modulation + Meta destination pointing at one source slot.
 *
 *  Targets address a slot by LAYER + SLOT + INPUT NAME, never by the shader that
 *  happens to occupy it. So without this, swapping a source leaves the old
 *  bindings driving whatever the NEW source declares under the same name — an
 *  LFO patched to one generator's `rate` silently seizes the next source's
 *  `rate`, and a Meta knob left on `mask` blanks a freshly-placed Collage.
 *  Invisible, and impossible to reason about. Replacing what is in a slot
 *  replaces the instrument, so its patching goes with it.
 *
 *  Only for INTERACTIVE swaps : session loads, scene recalls and Randomize write
 *  a whole composition whose matrix already matches its sources. */
function dropSlotTargets(
  c: CompositionState,
  layer: number,
  slot: 'A' | 'B',
  prev: SourceSlot | null,
  alsoDropSourceFx = false
): CompositionState {
  const next = (slot === 'A' ? c.layers[layer]?.sourceA : c.layers[layer]?.sourceB) ?? null
  if (sameSource(prev, next)) return c // re-picking what is already there
  // `alsoDropSourceFx` : the video/capture/hive/assemble swaps EMPTY the slot's
  // source-FX rack, so a modulator/Meta target pointing into that rack would be
  // left dangling (counts against MAX_MOD_ASSIGNMENTS, clutters the panel). The
  // generator swap keeps its rack, so it does not pass the flag.
  const fxKind = slot === 'A' ? 'sourceA' : 'sourceB'
  return dropTargets(
    c,
    (t) =>
      (t.kind === 'source' && t.layer === layer && t.slot === slot) ||
      (alsoDropSourceFx &&
        t.kind === 'fx' &&
        t.scope.kind === fxKind &&
        (t.scope as { layer: number }).layer === layer)
  )
}

/** A hand swap of a slot : its patching goes (dropSlotTargets), and so do its
 *  pinned inputs (persist.ts holds a slot's input by name : kept, the pin would
 *  hold the next source's input of the same name at every recall after). The
 *  whole slot's pin ('src:<i>:<A|B>') stays : it is the slot that is pinned, so
 *  the new source is the one it holds. */
function swapSlot(
  s: { pins: string[] },
  c: CompositionState,
  layer: number,
  slot: 'A' | 'B',
  prev: SourceSlot | null,
  alsoDropSourceFx = false
): { composition: CompositionState; pins: string[] } {
  const composition = dropSlotTargets(c, layer, slot, prev, alsoDropSourceFx)
  if (!s.pins.length || sameSource(prev, slotOf(c, layer, slot))) return { composition, pins: s.pins }
  const head = `src:${layer}:${slot}:`
  const pins = s.pins.filter((k) => !k.startsWith(head))
  return { composition, pins: pins.length === s.pins.length ? s.pins : pins }
}

/** The same, for the Background slab's source (addressed by input name alone). */
function dropBgTargets(c: CompositionState, prev: SourceSlot | null): CompositionState {
  if (sameSource(prev, c.background?.source ?? null)) return c
  return dropTargets(c, (t) => t.kind === 'bgSource')
}

/** An Audio Layer slot emptied by hand, or a file turned into another source :
 *  the bindings on what it no longer has go (`fileOnly` : its transport's;
 *  volume and pan go on with the slot). Else dead rows, eating the cap. */
export function dropAuSlotTargets(c: CompositionState, slot: 'A' | 'B', fileOnly = false): CompositionState {
  return dropTargets(c, (t) => t.kind === 'au' && t.slot === slot && (!fileOnly || auFileField(t.field)))
}

/** Same instrument in the slot? Identity is kind + shader + media, not inputs. */
function sameSource(a: SourceSlot | null, b: SourceSlot | null): boolean {
  if (!a || !b) return a === b
  return a.kind === b.kind && a.shaderId === b.shaderId && (a.mediaId ?? null) === (b.mediaId ?? null)
}

/** Whether a modulation target still points at something : an effect instance
 *  that is still in its rack, a source slot that still holds a source. Anything
 *  else (layer controls, Meta, Sonify, the Background's and the dome's own
 *  controls) always exists. */
/** This computer's warp feather (localStorage), in output pixels. */
function storedWarpFeather(): number {
  const n = Number(localStorage.getItem('opsia.warpFeather'))
  return Number.isFinite(n) ? Math.max(0, Math.min(WARP_FEATHER_MAX, n)) : 0
}
const WARP_FEATHER_MAX = 200
let featherSave = 0

/** Back to this computer's own warp (localStorage) after a session's. */
function restoreMachineWarp(
  set: (p: Partial<{ warpCorners: number[]; warpEnabled: boolean; warpFeather: number; warpFromSession: boolean }>) => void,
  get: () => { warpFromSession: boolean }
): void {
  if (!get().warpFromSession) return
  let corners = [0, 0, 1, 0, 1, 1, 0, 1]
  try {
    const s = JSON.parse(localStorage.getItem('opsia.warpCorners') ?? '')
    if (Array.isArray(s) && s.length === 8 && s.every((v) => typeof v === 'number')) corners = s
  } catch {
    /* none stored : the identity */
  }
  set({ warpCorners: corners, warpEnabled: localStorage.getItem('opsia.warpEnabled') === '1', warpFeather: storedWarpFeather(), warpFromSession: false })
}

/** `al` : the Audio Layer, outside the composition (a binding on an empty slot,
 *  or on a live input's transport, is dead); without it, alive. */
export function targetAlive(c: CompositionState, t: ModTarget, al?: AudioLayerState): boolean {
  if (t.kind === 'au') return !al || auTargetAlive(al, t)
  // a Complex Output control : alive while its screen or slice is in the setup
  if (t.kind === 'cx') return cxBaseValue(useStore.getState().complexOut, t.who, t.field) !== null
  // a light's slider : alive while its light (or its group) is in the rig
  if (t.kind === 'light') {
    if (t.fixture === '') return true
    const rig = useStore.getState().lightRig
    return t.fixture.startsWith(GROUP_PREFIX) ? rig.groups.some((g) => GROUP_PREFIX + g.id === t.fixture) : rig.fixtures.some((f) => f.id === t.fixture)
  }
  if (t.kind === 'fx') {
    const s = t.scope
    const arr =
      s.kind === 'master'
        ? c.master
        : s.kind === 'background'
          ? c.background?.fx
          : c.layers[s.layer] && layerRackOf(c.layers[s.layer], s.kind)
    return !!arr?.some((f) => f.id === t.instId)
  }
  if (t.kind === 'source') {
    const L = c.layers[t.layer]
    const slot = t.slot === 'A' ? L?.sourceA : L?.sourceB
    // An emptied slot is { kind: 'none' } (slot A always exists).
    return !!slot && slot.kind !== 'none'
  }
  if (t.kind === 'bgSource') return !!c.background?.source
  return true
}

function dropTargets(
  c: CompositionState,
  hits: (t: ModTarget) => boolean
): CompositionState {
  const modMatrix = c.modMatrix.filter((a) => !hits(a.target))
  const metaKnobs = c.metaKnobs.map((k) =>
    k.destinations.some(hits) ? { ...k, destinations: k.destinations.filter((t) => !hits(t)) } : k
  )
  const knobsChanged = metaKnobs.some((k, i) => k !== c.metaKnobs[i])
  if (modMatrix.length === c.modMatrix.length && !knobsChanged) return c
  return { ...c, modMatrix, metaKnobs }
}

/** Prune mod / Meta targets orphaned when a WHOLE layer is replaced (initLayer /
 *  randomizeLayer / applyLayerPreset / pasteLayer). Source-kind rows would else
 *  seize the new source's same-named inputs, and layer-scoped fx rows dangle
 *  once fresh FX instance ids are minted — dead rows that eat the assignment
 *  cap. Mirrors dropSlotTargets / removeFx for the whole-layer replace case. */
function dropLayerTargets(c: CompositionState, layer: number): CompositionState {
  return dropTargets(
    c,
    (t) =>
      (t.kind === 'source' && t.layer === layer) ||
      (t.kind === 'fx' &&
        isLayerRackKind(t.scope.kind) &&
        (t.scope as { layer: number }).layer === layer)
  )
}

// Persistence (persist.ts) : an arriving composition with the pins held from
// the one playing now. Every bulk write goes through it.
const keep = (s: { composition: CompositionState; pins: string[] }, c: CompositionState): CompositionState =>
  withLiveCcs(keepPersistent(c, s.composition, s.pins), s.composition)

// A Macro knob's MIDI CC is the controller in your hands, not a part of the
// picture : it stays as it is now through a scene, a Generate, a World, the dice.
// (Each scene stores a whole composition : a scene saved before a Learn brought
// back its knobs without the CC, and the controller stopped playing them.)
function withLiveCcs(c: CompositionState, live: CompositionState): CompositionState {
  const same = (a: MetaKnobState['midiCc'], b: MetaKnobState['midiCc']): boolean =>
    (a?.channel ?? -1) === (b?.channel ?? -1) && (a?.number ?? -1) === (b?.number ?? -1) && !!a?.pickup === !!b?.pickup
  if (c.metaKnobs.every((k, i) => same(k.midiCc, live.metaKnobs[i]?.midiCc ?? null))) return c
  return { ...c, metaKnobs: c.metaKnobs.map((k, i) => (same(k.midiCc, live.metaKnobs[i]?.midiCc ?? null) ? k : { ...k, midiCc: live.metaKnobs[i]?.midiCc ?? null })) }
}

// A scene recall, the scene sequencer or the dice that REPLACE a steps card's
// pattern (its length, values, rests or conditions) start that card's passes
// anew : its next step 1 is pass 1, the clock untouched (first and A:B count
// from the new pattern). The same pattern recalled keeps the run. Called after
// the morph forked its ghosts : the outgoing pattern carries on there.
function notePatterns(prev: ModulatorConfig[], next: ModulatorConfig[]): void {
  for (let i = 0; i < 8; i++) {
    const a = prev[i]
    const b = next[i]
    if (a?.type === 'steps' && b?.type === 'steps' && !samePattern(a.steps, b.steps)) modEngine.newPasses(i)
  }
}

// A whole-layer change by a menu (init, dice, a preset, paste) on a pinned
// layer : nothing, and it says why.
function layerHeld(s: { pins: string[] }, layer: number, quiet = false): boolean {
  if (!s.pins.includes(layerPin(layer))) return false
  if (!quiet) showToast(`L${layer + 1} is persistent : unpin it first (right-click the layer)`, 'warn', 4200)
  return true
}

/** The slot a swap is about to overwrite. */
function slotOf(c: CompositionState, layer: number, slot: 'A' | 'B'): SourceSlot | null {
  return (slot === 'A' ? c.layers[layer]?.sourceA : c.layers[layer]?.sourceB) ?? null
}

/** The same rack ? */
export function sameFxScope(a: FxScope, b: FxScope): boolean {
  if (a.kind !== b.kind) return false
  if (a.kind === 'master' || a.kind === 'background') return true
  return (a as { layer: number }).layer === (b as { layer: number }).layer
}

/** Insert a unit before `beforeId` (else at the end), never past the pinned
 *  finalizers, which must stay last. */
function insertFx(fx: FxInstance[], unit: FxInstance, beforeId: string | null | undefined): FxInstance[] {
  const next = [...fx]
  const lockedAt = next.findIndex((f) => f.locked)
  let at = beforeId ? next.findIndex((f) => f.id === beforeId) : -1
  if (at < 0) at = lockedAt >= 0 ? lockedAt : next.length
  if (lockedAt >= 0 && at > lockedAt) at = lockedAt
  next.splice(at, 0, unit)
  return next
}

/** Read the FX array a scope addresses. The Inspector, the copy/paste actions
 *  and anything else that needs "which rack is this" share one resolver. */
export function fxArrayFor(c: CompositionState, scope: FxScope): FxInstance[] {
  if (scope.kind === 'master') return c.master
  if (scope.kind === 'background') return c.background?.fx ?? []
  const l = c.layers[scope.layer]
  if (!l) return []
  return layerRackOf(l, scope.kind)
}

/** updateLayer, but returns a whole CompositionState (one layer rewritten). */
function updateLayer2(
  c: CompositionState,
  i: number,
  fn: (l: LayerState) => LayerState
): CompositionState {
  return { ...c, layers: updateLayer(c.layers, i, fn) }
}

// Rewrite the FX array addressed by `scope` through `fn`, immutably.
function updateFxArray(
  c: CompositionState,
  scope: FxScope,
  fn: (fx: FxInstance[]) => FxInstance[]
): CompositionState {
  if (scope.kind === 'master') return { ...c, master: fn(c.master) }
  if (scope.kind === 'background') {
    const bg = c.background ?? makeDefaultBackground()
    return { ...c, background: { ...bg, fx: fn(bg.fx) } }
  }
  return {
    ...c,
    layers: updateLayer(c.layers, scope.layer, (l) => {
      return { ...l, [LAYER_RACK_PROP[scope.kind]]: fn(layerRackOf(l, scope.kind)) }
    })
  }
}

/** Some inputs of one FX unit set, immutably (the pointer's live writes, undo.ts
 *  writeLive : the same change made to the store and to the undo baseline). */
export function withFxInputs(
  c: CompositionState,
  scope: FxScope,
  instId: string,
  inputs: Record<string, number | number[]>
): CompositionState {
  return updateFxArray(c, scope, (fx) => fx.map((f) => (f.id === instId ? { ...f, inputs: { ...f.inputs, ...inputs } } : f)))
}

// Startup: seed a random one-layer scene, then apply the active World so the
// composition matches the World selector on a cold launch (else it'd say e.g.
// "Musical" while the layers are uncoupled).
const startWorlds = loadWorlds()
const startWorld =
  startWorlds.find((w) => w.id === (localStorage.getItem('opsia.world') || 'synthetic')) ??
  startWorlds[0]
// Like New (see newSession) : a cold launch is a clean slate, so strip the
// Finalizer's film stage even when the persisted World is a direct-film mode —
// else every start under Griffé/Peint/Pressé re-installs drawn-film dust over
// the picture. A loaded/opened session keeps its own film (that path is
// user-authored work); only this fresh scaffold is forced clean.
const startComposition = clearFinalizerFilm(
  applyWorldToComposition(seedRandomStart(makeDefaultComposition()), startWorld)
)

// A persisted number, or NaN when the key was never written. Number(null) is 0,
// which passes most range checks : a fresh install then started Flow at 0
// instead of its neutral 0.5, Morph at 0 ms, the monitor muted and Flash
// safety off. Every default below relies on a missing key reading as NaN.
function lsNum(key: string): number {
  const raw = localStorage.getItem(key)
  return raw === null ? NaN : Number(raw)
}

// The Satosphère button's square composition (Output → dome). Once ARMED it
// squares the composition while the dome is on and gives this computer's own
// size back when the dome goes off, but only when the composition is still that
// square (a size picked since stays). A size picked while the dome is on disarms
// it. Machine-local like the size itself; the dome always starts off, so a
// square left from the last run is given back at launch (and comes again with
// the dome).
interface DomeSquare {
  w: number
  h: number
  prev?: [number, number] // the size it replaced, while it is in force
}
function loadDomeSquare(): DomeSquare | null {
  try {
    const r = JSON.parse(localStorage.getItem('opsia.domeSquare') ?? 'null') as DomeSquare | null
    if (r && Number.isFinite(r.w) && Number.isFinite(r.h)) {
      const p = Array.isArray(r.prev) && r.prev.length === 2 && r.prev.every(Number.isFinite) ? r.prev : undefined
      return { w: r.w, h: r.h, prev: p }
    }
  } catch {
    /* none */
  }
  return null
}
function persistDomeSquare(d: DomeSquare | null): void {
  try {
    if (d) localStorage.setItem('opsia.domeSquare', JSON.stringify(d))
    else localStorage.removeItem('opsia.domeSquare')
  } catch {
    /* quota : the size just won't come back by itself */
  }
}
type CompSizeSet = (p: { compW: number; compH: number }) => void
function writeCompSize(set: CompSizeSet, w: number, h: number): void {
  localStorage.setItem('opsia.compW', String(w))
  localStorage.setItem('opsia.compH', String(h))
  set({ compW: w, compH: h })
}
/** The dome went on (or the button was pressed with it on) : the armed square
 *  replaces the composition's size, which is kept to give back. */
function enterDomeSquare(st: { compW: number; compH: number }, set: CompSizeSet): void {
  const d = loadDomeSquare()
  if (!d || (st.compW === d.w && st.compH === d.h)) return // nothing armed, or square already
  persistDomeSquare({ w: d.w, h: d.h, prev: d.prev ?? [st.compW, st.compH] })
  writeCompSize(set, d.w, d.h)
}
/** The dome went off : the size the square replaced comes back, if the
 *  composition is still that square. It stays armed for the next time. */
function leaveDomeSquare(st: { compW: number; compH: number }, set: CompSizeSet): void {
  const d = loadDomeSquare()
  if (!d?.prev) return
  if (st.compW === d.w && st.compH === d.h) writeCompSize(set, d.prev[0], d.prev[1])
  persistDomeSquare({ w: d.w, h: d.h })
}
;(function giveBackDomeSquareAtLaunch(): void {
  // the control window only : the projector window loads this same bundle
  // (#output), and opening it mid-show must not touch the size
  if (typeof window === 'undefined' || window.location.hash.replace('#', '') === 'output') return
  const d = loadDomeSquare()
  if (!d?.prev) return
  if (lsNum('opsia.compW') === d.w && lsNum('opsia.compH') === d.h) {
    localStorage.setItem('opsia.compW', String(d.prev[0]))
    localStorage.setItem('opsia.compH', String(d.prev[1]))
  }
  persistDomeSquare({ w: d.w, h: d.h })
})()

// A modulator input has one control (one input per slot) : learning a MIDI one
// drops the OSC one in the same scope, and the other way round.
function dropOtherKind(s: StoreState, id: string, kind: 'midi' | 'osc', scope: MappingScope): Partial<StoreState> {
  if (kind === 'osc') {
    if (scope === 'session') {
      if (!s.sessionOscMap[id]) return {}
      const sessionOscMap = { ...s.sessionOscMap }
      delete sessionOscMap[id]
      return { sessionOscMap }
    }
    if (!s.oscMap[id]) return {}
    const oscMap = { ...s.oscMap }
    delete oscMap[id]
    saveMap('opsia.oscMap', oscMap)
    return { oscMap }
  }
  if (scope === 'session') {
    if (!s.sessionMidiMap[id]) return {}
    const sessionMidiMap = { ...s.sessionMidiMap }
    delete sessionMidiMap[id]
    return { sessionMidiMap }
  }
  if (!s.midiMap[id]) return {}
  const midiMap = { ...s.midiMap }
  delete midiMap[id]
  try { localStorage.setItem('opsia.midiMap', JSON.stringify(midiMap)) } catch { /* quota */ }
  return { midiMap }
}

export const useStore = create<StoreState>((set, get) => ({
  theme: loadTheme(),
  setTheme: (t) => {
    applyTheme(t)
    localStorage.setItem('opsia.theme', t)
    set({ theme: t })
  },

  name: 'Untitled',
  setName: (n) => set({ name: n }),

  sessionPath: null,
  setSessionPath: (p) => set({ sessionPath: p }),

  // A cold launch opens on a fresh random one-layer scene with the active World
  // applied (overridden if an autosave/session loads over it in App).
  composition: startComposition,

  setBlend: (layer, mode) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({ ...l, blend: mode }))
      }
    })),
  setOpacity: (layer, v) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...l,
          opacity: Math.max(0, Math.min(1, v))
        }))
      }
    })),
  toggleMute: (layer) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({ ...l, mute: !l.mute }))
      }
    })),
  toggleSolo: (layer) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({ ...l, solo: !l.solo }))
      }
    })),
  toggleFeedback: (layer) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...l,
          feedback: !l.feedback
        }))
      }
    })),
  setSourceBlend: (layer, mode) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...l,
          sourceBlend: mode
        }))
      }
    })),
  setLayerMask: (layer, partial) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...l,
          mask: { ...(l.mask ?? makeDefaultMask()), ...partial }
        }))
      }
    })),

  initLayer: (layer) =>
    set((s) => {
      if (layerHeld(s, layer)) return {}
      // Fresh factory layer : keeps its identity (id), but its source + FX are
      // replaced, so its mod/Meta patching goes with it (dropLayerTargets).
      const composition = {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...makeLayer(),
          id: l.id
        }))
      }
      return { composition: keep(s, dropLayerTargets(composition, layer)) }
    }),
  randomizeLayer: (layer) =>
    set((s) => {
      if (layerHeld(s, layer)) return {}
      const composition = {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => randomizeSingleLayer(l))
      }
      // (its pinned effects stay in their racks : keepPinnedUnits)
      return {
        composition: keep(s, keepPinnedUnits(dropLayerTargets(composition, layer), s.composition, s.pins)),
        variationBaseline: null
      }
    }),

  randomizeBlend: (layer) =>
    set((s) => {
      if (layerHeld(s, layer)) return {}
      const blend = randomLayerBlend(s.composition.layers, layer)
      if (!blend || blend === s.composition.layers[layer]?.blend) return {}
      // (a persistent blend stays : keep)
      const composition = keep(s, { ...s.composition, layers: updateLayer(s.composition.layers, layer, (l) => ({ ...l, blend })) })
      return { composition }
    }),

  varyLayer: (layer) =>
    set((s) => {
      const cur = s.composition.layers[layer]
      if (!cur || layerHeld(s, layer, true)) return {} // (a modulator may fire it : quietly)
      // Anchored like the global Vary : every fire is a fresh variant at the
      // amount's distance from the layer as it was BEFORE the first fire, so a
      // modulator firing it all night circles your settings. Jittering the last
      // result instead was a random walk : an hour of an LFO left the layer
      // anywhere. A layer that changed since our last variant (an edit, a recall)
      // anchors again on what it is now.
      const base = layerVaryLast[layer] === cur && layerVaryBase[layer] ? layerVaryBase[layer]! : cur
      const next = jitterLayer(base, cur.varyAmount ?? DEFAULT_LAYER_VARY)
      // the amount is the layer's own setting, never part of the variant
      next.varyAmount = cur.varyAmount
      // No target pruning : a jitter moves values, it never removes a unit, so
      // every modulation row still points at something that exists.
      const composition = keep(s, { ...s.composition, layers: updateLayer(s.composition.layers, layer, () => next) })
      layerVaryBase[layer] = base
      // the layer as it lands (a pin on it holds a value : the next fire must
      // still know this one as ours, or it anchors anew on every variant)
      layerVaryLast[layer] = composition.layers[layer]
      return { composition, varyPulse: bumpPulse(s.varyPulse, layer) }
    }),
  setLayerVary: (layer, amount) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...l,
          varyAmount: Math.max(0, Math.min(1, amount))
        }))
      }
    })),

  randomizeLayerFx: (layer, which) =>
    set((s) => {
      const cur = s.composition.layers[layer]
      if (!cur || layerHeld(s, layer)) return {}
      // a rack on an empty source would process nothing (OSC, a stale menu)
      const src = which === 'A' ? cur.sourceA : which === 'B' ? cur.sourceB : null
      if (which !== 'layer' && (!src || src.kind === 'none')) return {}
      // a persistent source keeps its rack whole : nothing to deal
      if (which !== 'layer' && s.pins.includes(slotPin(layer, which))) {
        showToast(`L${layer + 1} ${which} is persistent : unpin it first (right-click the source)`, 'warn', 4200)
        return {}
      }
      const old = which === 'A' ? cur.sourceAFx : which === 'B' ? cur.sourceBFx : cur.fx
      const next = randomizeRack(which)
      // the pinned effects stay where they sit, the rest is dealt around them
      const composition = keepPinnedUnits(
        {
          ...s.composition,
          layers: updateLayer(s.composition.layers, layer, (l) =>
            which === 'A'
              ? { ...l, sourceAFx: next }
              : which === 'B'
                ? { ...l, sourceBFx: next }
                : { ...l, fx: next }
          )
        },
        s.composition,
        s.pins
      )
      const dealt = new Set(fxArrayFor(composition, which === 'A' ? { kind: 'sourceA', layer } : which === 'B' ? { kind: 'sourceB', layer } : { kind: 'layer', layer }).map((f) => f.id))
      const gone = new Set((old ?? []).filter((f) => !f.locked && !dealt.has(f.id)).map((f) => f.id))
      // Only the units that actually went : a rack dice must not clear the
      // modulation aimed at the layer's sources or at its other two racks.
      // New effects are a new starting point, as a structural randomize is :
      // the next global Vary anchors on them rather than dealing the old rack
      // back from its baseline.
      return {
        composition: keep(s, dropTargets(composition, (t) => t.kind === 'fx' && gone.has(t.instId))),
        variationBaseline: null
      }
    }),

  layerPresets: (() => {
    try {
      return aliasShaderIds(JSON.parse(localStorage.getItem('opsia.layerPresets') ?? '[]'))
    } catch {
      return []
    }
  })(),
  saveLayerPreset: (layer, name) =>
    set((s) => {
      const l = s.composition.layers[layer]
      if (!l) return s
      const layerPresets = [
        ...s.layerPresets,
        { id: uid(), name: name.trim() || `Layer preset ${s.layerPresets.length + 1}`, layer: l }
      ]
      localStorage.setItem('opsia.layerPresets', JSON.stringify(layerPresets))
      return { layerPresets }
    }),
  applyLayerPreset: (layer, presetId) =>
    set((s) => {
      const p = s.layerPresets.find((x) => x.id === presetId)
      if (!p || layerHeld(s, layer)) return s
      const composition = {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...p.layer,
          // Fresh FX instance ids so mod-matrix entries from another life
          // of this preset can't alias; keep the target layer's identity.
          id: l.id,
          sourceAFx: p.layer.sourceAFx.map((f) => ({ ...f, id: uid() })),
          sourceBFx: p.layer.sourceBFx.map((f) => ({ ...f, id: uid() })),
          fx: p.layer.fx.map((f) => ({ ...f, id: uid() })),
          loopFx: (p.layer.loopFx ?? []).map((f) => ({ ...f, id: uid() }))
        }))
      }
      // The layer's instrument is replaced : drop its now-orphaned patching
      // (source rows would seize the preset's inputs, fx rows dangle on old ids).
      return { composition: keep(s, dropLayerTargets(composition, layer)) }
    }),
  deleteLayerPreset: (presetId) =>
    set((s) => {
      const layerPresets = s.layerPresets.filter((x) => x.id !== presetId)
      localStorage.setItem('opsia.layerPresets', JSON.stringify(layerPresets))
      return { layerPresets }
    }),

  copiedLayer: null,
  copiedLayerFrom: -1,
  copyLayer: (layer) =>
    set((s) => {
      const l = s.composition.layers[layer]
      if (!l) return s
      // Deep snapshot so later edits to the source layer don't mutate the copy.
      return { copiedLayer: structuredClone(l), copiedLayerFrom: layer }
    }),
  pasteLayer: (layer) =>
    set((s) => {
      const src = s.copiedLayer
      if (!src || layerHeld(s, layer)) return s
      // a Loop source on its own layer reads the layer it is pasted on (else a copy, not a loop)
      const from = s.copiedLayerFrom
      const reLoop = (sl: SourceSlot | null): SourceSlot | null =>
        sl && sl.kind === 'feedback' && sl.feedbackLayer === from && from !== layer
          ? { ...sl, feedbackLayer: layer, mediaId: `layer:${layer}`, mediaName: `L${layer + 1}'s picture` }
          : sl
      const composition = {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...structuredClone(src),
          // Keep the target's identity; fresh FX ids so the mod-matrix can't
          // alias between the copied layer and this one (same as presets).
          id: l.id,
          sourceA: reLoop(structuredClone(src.sourceA)) as SourceSlot,
          sourceB: reLoop(src.sourceB ? structuredClone(src.sourceB) : null),
          sourceAFx: src.sourceAFx.map((f) => ({ ...f, id: uid() })),
          sourceBFx: src.sourceBFx.map((f) => ({ ...f, id: uid() })),
          fx: src.fx.map((f) => ({ ...f, id: uid() })),
          loopFx: (src.loopFx ?? []).map((f) => ({ ...f, id: uid() }))
        }))
      }
      // Pasting replaces this layer's instrument : drop its orphaned patching.
      return { composition: keep(s, dropLayerTargets(composition, layer)) }
    }),

  rightView: 'layers',
  setRightView: (v) => set({ rightView: v }),
  toggleMixerView: () =>
    set((s) => {
      const next = s.rightView === 'mixer' ? 'layers' : 'mixer'
      return { rightView: next }
    }),
  mixerPresets: (() => {
    try {
      return JSON.parse(localStorage.getItem('opsia.mixerPresets') ?? '[]')
    } catch {
      return []
    }
  })(),
  saveMixerPreset: (name) =>
    set((s) => {
      const layers = s.composition.layers.map((l) => ({
        opacity: l.opacity,
        speed: l.speed,
        blend: l.blend,
        sourceMix: l.sourceMix,
        sourceBlend: l.sourceBlend,
        harmony: l.harmony,
        // auto written out : a preset carries level-matching on as well as off
        coupling: { ...l.coupling, auto: l.coupling.auto !== false }
      }))
      const mixerPresets = [
        ...s.mixerPresets,
        { id: uid(), name: name.trim() || `Mix ${s.mixerPresets.length + 1}`, layers }
      ]
      localStorage.setItem('opsia.mixerPresets', JSON.stringify(mixerPresets))
      return { mixerPresets }
    }),
  applyMixerPreset: (presetId) =>
    set((s) => {
      const p = s.mixerPresets.find((x) => x.id === presetId)
      if (!p) return s
      return {
        composition: keep(s, {
          ...s.composition,
          layers: s.composition.layers.map((l, i) => {
            const m = p.layers[i]
            if (!m) return l
            return {
              ...l,
              opacity: m.opacity,
              speed: m.speed,
              blend: m.blend,
              ...(typeof m.sourceMix === 'number' ? { sourceMix: m.sourceMix } : {}),
              ...(m.sourceBlend ? { sourceBlend: m.sourceBlend } : {}),
              ...(typeof m.harmony === 'number' ? { harmony: Math.max(-1, Math.min(1, m.harmony)) } : {}),
              // (auto : on is the field's absence; a mix saved before it keeps the layer's)
              ...(m.coupling ? { coupling: { ...l.coupling, ...m.coupling, auto: (m.coupling.auto ?? l.coupling.auto) === false ? false : undefined } } : {})
            }
          })
        })
      }
    }),
  deleteMixerPreset: (presetId) =>
    set((s) => {
      const mixerPresets = s.mixerPresets.filter((x) => x.id !== presetId)
      localStorage.setItem('opsia.mixerPresets', JSON.stringify(mixerPresets))
      return { mixerPresets }
    }),

  setFeedbackAmount: (layer, v) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...l,
          feedbackAmount: Math.max(0, Math.min(1, v))
        }))
      }
    })),
  setLoopBlend: (layer, mode) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...l,
          loopBlend: LOOP_BLENDS.includes(mode) ? mode : 'mix'
        }))
      }
    })),
  setLoopDelay: (layer, ms) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...l,
          loopDelay: Number.isFinite(ms) ? Math.max(0, Math.min(LOOP_DELAY_MAX_MS, Math.round(ms))) : 0
        }))
      }
    })),
  setLoopSync: (layer, beats) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({ ...l, loopSync: LOOP_SYNCS.includes(beats) ? beats : 0 }))
      }
    })),
  setSourceLoop: (layer, slot, from) =>
    set((s) => {
      const n = s.composition.layers.length
      if (!Number.isInteger(from) || from < 0 || from >= n) return {}
      const lp: SourceSlot = { kind: 'feedback', shaderId: null, inputs: {}, feedbackLayer: from, mediaId: `layer:${from}`, mediaName: `L${from + 1}'s picture` }
      return {
        ...swapSlot(
          s,
          {
            ...s.composition,
            layers: updateLayer(s.composition.layers, layer, (l) => (slot === 'A' ? { ...l, sourceA: lp } : { ...l, sourceB: lp }))
          },
          layer,
          slot,
          slotOf(s.composition, layer, slot)
        ),
        selection: { type: 'source', layer, slot }
      }
    }),
  applyLoopRecipe: (layer, recipeId) =>
    set((s) => {
      const r = LOOP_RECIPE_BY_ID[recipeId]
      const cur = s.composition.layers[layer]
      if (!r || !cur || layerHeld(s, layer)) return {}
      const old = cur.loopFx ?? []
      const next: FxInstance[] = r.fx.map((f) => ({ id: uid(), shaderId: f.shaderId, enabled: true, inputs: { ...f.inputs }, ...(f.opacity !== undefined ? { opacity: f.opacity } : {}) }))
      const composition = keepPinnedUnits(
        {
          ...s.composition,
          layers: updateLayer(s.composition.layers, layer, (l) => ({ ...l, loopFx: next, loopBlend: r.blend, feedback: true, feedbackAmount: r.amount, loopDelay: r.delay ?? 0, loopSync: r.sync ?? 0 }))
        },
        s.composition,
        s.pins
      )
      const dealt = new Set(fxArrayFor(composition, { kind: 'loop', layer }).map((f) => f.id))
      const gone = new Set(old.filter((f) => !dealt.has(f.id)).map((f) => f.id))
      return { composition: keep(s, dropTargets(composition, (t) => t.kind === 'fx' && gone.has(t.instId))) }
    }),
  setSourceShader: (layer, slot, shaderId) =>
    set((s) => {
      // Re-picking the SAME generator that is already in the slot is a no-op :
      // rebuilding it with inputs:{} would wipe a dialled-in patch and (over
      // OSC, which re-sends /source every tick) make the slot un-editable.
      const cur = slotOf(s.composition, layer, slot)
      if (shaderId && cur && cur.kind === 'generator' && cur.shaderId === shaderId) {
        return { selection: { type: 'source' as const, layer, slot } }
      }
      return {
      ...swapSlot(
        s,
        {
          ...s.composition,
          layers: updateLayer(s.composition.layers, layer, (l) => {
            // null shader ⇒ the slot goes back to 'none' (empty layer). A clean
            // slot : no stale mediaId/mediaName carried over from a prior video.
            const kind = shaderId ? ('generator' as const) : ('none' as const)
            const next = { kind, shaderId, inputs: {} }
            if (slot === 'A') return { ...l, sourceA: next }
            return { ...l, sourceB: next }
          })
        },
        layer,
        slot,
        slotOf(s.composition, layer, slot)
      ),
      // Picking a source lands its controls in the Inspector immediately.
      selection: shaderId ? { type: 'source', layer, slot } : s.selection
      }
    }),
  setSourceVideo: (layer, slot, mediaId, mediaName, mediaPath) =>
    set((s) => ({
      ...swapSlot(
        s,
        {
          ...s.composition,
          layers: updateLayer(s.composition.layers, layer, (l) => {
            const vid = {
              kind: 'video' as const,
              shaderId: null,
              inputs: {},
              mediaId,
              mediaName,
              ...(mediaPath ? { mediaPath } : {}),
              videoPlaying: true,
              videoSpeed: 1,
              videoDirection: 'forward' as const,
              videoLoop: true,
              videoIn: 0,
              videoOut: 1,
              // A film plays at its own speed (× its layer's) whatever the global
              // speed, unless asked. Written on the slot, so a session saved
              // before, where the field is missing, still follows the global
              // speed as it always did.
              ignoreGlobalSpeed: true
            }
            // Clear the slot's inherited source FX : a freshly imported clip must
            // not land under a random-scene's hold/freeze/key rack (which would
            // read as "the video won't play"). The user adds FX deliberately after.
            if (slot === 'A') return { ...l, sourceA: vid, sourceAFx: [] }
            return { ...l, sourceB: vid, sourceBFx: [] }
          })
        },
        layer,
        slot,
        slotOf(s.composition, layer, slot),
        true
      ),
      selection: { type: 'source', layer, slot }
    })),
  setSourceAudio: (layer, slot, mediaId, mediaName, mediaPath) =>
    set((s) => ({
      ...swapSlot(
        s,
        {
          ...s.composition,
          layers: updateLayer(s.composition.layers, layer, (l) => {
            const au = {
              kind: 'audio' as const,
              shaderId: 'gen-audio',
              inputs: defaultInputs('gen-audio'),
              mediaId,
              mediaName,
              mediaPath,
              videoPlaying: true,
              videoSpeed: 1,
              videoLoop: true,
              videoIn: 0,
              videoOut: 1
            }
            if (slot === 'A') return { ...l, sourceA: au, sourceAFx: [] }
            return { ...l, sourceB: au, sourceBFx: [] }
          })
        },
        layer,
        slot,
        slotOf(s.composition, layer, slot),
        true
      ),
      selection: { type: 'source', layer, slot }
    })),
  swapVideoSource: (layer, slot, mediaId, mediaName, opts) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => {
          const cur = slot === 'A' ? l.sourceA : l.sourceB
          if (!cur || (cur.kind !== 'video' && cur.kind !== 'audio')) return l
          // Another clip keeps the transport (speed, direction, loop, grain); its
          // trim starts whole, since the old in/out belonged to another length.
          const vid = {
            ...cur,
            mediaId,
            mediaName,
            ...(opts?.mediaPath ? { mediaPath: opts.mediaPath } : {}),
            ...(opts?.resetTrim ? { videoIn: 0, videoOut: 1 } : {})
          }
          return slot === 'A' ? { ...l, sourceA: vid } : { ...l, sourceB: vid }
        })
      }
    })),
  setSourceCapture: (layer, slot, spec, name) =>
    set((s) => ({
      ...swapSlot(
        s,
        {
          ...s.composition,
          layers: updateLayer(s.composition.layers, layer, (l) => {
            const cap = {
              kind: 'capture' as const,
              shaderId: null,
              inputs: {},
              mediaId: spec,
              mediaName: name,
              // the way this camera was last turned on this computer (set once)
              ...((m) => (m ? { mirror: m } : {}))(cameraMirror(spec, name))
            }
            if (slot === 'A') return { ...l, sourceA: cap, sourceAFx: [] }
            return { ...l, sourceB: cap, sourceBFx: [] }
          })
        },
        layer,
        slot,
        slotOf(s.composition, layer, slot),
        true
      ),
      selection: { type: 'source', layer, slot }
    })),
  setSourceHive: (layer, slot, host, port, name) =>
    set((s) => ({
      ...swapSlot(
        s,
        {
          ...s.composition,
          layers: updateLayer(s.composition.layers, layer, (l) => {
            const hv = {
              kind: 'hive' as const,
              shaderId: null,
              inputs: {},
              mediaId: `${host}:${port}`,
              mediaName: `HIVE ${name || `${host}:${port}`}`,
              ...(name ? { hiveName: name } : {})
            }
            if (slot === 'A') return { ...l, sourceA: hv, sourceAFx: [] }
            return { ...l, sourceB: hv, sourceBFx: [] }
          })
        },
        layer,
        slot,
        slotOf(s.composition, layer, slot),
        true
      ),
      selection: { type: 'source', layer, slot }
    })),
  setSourceText: (layer, slot, words) => {
    // (OSC and the Agent reach this : a few thousand characters is a page of text;
    // more would ride through every undo step and the session for nothing)
    const text = String(words).slice(0, 4000)
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => {
          const cur = slot === 'A' ? l.sourceA : l.sourceB
          if (!cur || (cur.shaderId !== 'gen-text' && cur.shaderId !== 'gen-scratchwords')) return l
          const next = { ...cur, text }
          return slot === 'A' ? { ...l, sourceA: next } : { ...l, sourceB: next }
        })
      }
    }))
  },
  setCollagePool: (layer, slot, folder, pool) =>
    set((s) => {
      rememberCollage(folder, pool)
      const cur = slot === 'A' ? s.composition.layers[layer]?.sourceA : s.composition.layers[layer]?.sourceB
      if (!cur || cur.shaderId !== 'gen-collage') return s
      return {
        composition: updateLayer2(s.composition, layer, (l) => {
          const c2 = slot === 'A' ? l.sourceA : l.sourceB
          const next = { ...c2!, collageFolder: folder, collagePool: pool }
          return slot === 'A' ? { ...l, sourceA: next } : { ...l, sourceB: next }
        })
      }
    }),
  setCollageEdls: (layer, slot, edls) =>
    set((s) => {
      const cur = slot === 'A' ? s.composition.layers[layer]?.sourceA : s.composition.layers[layer]?.sourceB
      if (!cur || cur.shaderId !== 'gen-collage') return s
      return {
        composition: updateLayer2(s.composition, layer, (l) => {
          const c2 = slot === 'A' ? l.sourceA : l.sourceB
          const next = { ...c2!, collageEdls: edls }
          return slot === 'A' ? { ...l, sourceA: next } : { ...l, sourceB: next }
        })
      }
    }),
  setSourceModel: (target, file) =>
    set((s) => {
      const FILE = 15 // the shape menu's last entry (modelMesh.ts SHAPE_FILE)
      const withFile = (cur: SourceSlot): SourceSlot => {
        if (cur.shaderId === 'gen-specimen') {
          // Specimen : a picture (and the pictures beside it : the scan bank) makes it
          // read the file again, not a layer; forgotten, back to its sample surface
          const next: SourceSlot = { ...cur, inputs: { ...cur.inputs, ...(file ? { read: 0 } : {}) } }
          if (file) {
            next.modelPath = file.path
            next.modelName = file.name
            next.modelFiles = file.files
          } else {
            delete next.modelPath
            delete next.modelName
            delete next.modelFiles
          }
          return next
        }
        if (cur.shaderId === 'gen-stamp') {
          // Stamp : a picture file sets its PICTURE to the file; forgotten, back to shapes
          const STAMP_FILE = 3 // (StampSource.ts SRC_FILE)
          const pic = cur.inputs.picture
          const next: SourceSlot = { ...cur, inputs: { ...cur.inputs, picture: file ? STAMP_FILE : pic === STAMP_FILE ? 0 : (pic ?? 0) } }
          if (file) {
            next.modelPath = file.path
            next.modelName = file.name
            next.modelFiles = file.files
          } else {
            delete next.modelPath
            delete next.modelName
            delete next.modelFiles
          }
          return next
        }
        if (cur.shaderId === 'gen-pointcloud') {
          // Point Cloud : a file sets its PICTURE to the file; forgotten, back to its globe
          const PC_FILE = 3 // (PointCloudSource.ts POINTCLOUD_OWN_FILE)
          const own = cur.inputs.own
          const next: SourceSlot = { ...cur, inputs: { ...cur.inputs, own: file ? PC_FILE : own === PC_FILE ? 0 : (own ?? 0) } }
          if (file) {
            next.modelPath = file.path
            next.modelName = file.name
            next.modelFiles = file.files
          } else {
            delete next.modelPath
            delete next.modelName
            delete next.modelFiles
          }
          return next
        }
        if (cur.shaderId === 'gen-strata') {
          // Strata : a file sets its CLOUD to the file; forgotten, back to its first place
          const STRATA_FILE = 5
          const next: SourceSlot = { ...cur, inputs: { ...cur.inputs, cloud: file ? STRATA_FILE : cur.inputs.cloud === STRATA_FILE ? 0 : (cur.inputs.cloud ?? 0) } }
          if (file) {
            next.modelPath = file.path
            next.modelName = file.name
            next.modelFiles = file.files
          } else {
            delete next.modelPath
            delete next.modelName
            delete next.modelFiles
          }
          return next
        }
        const shape = cur.inputs.shape
        const next: SourceSlot = {
          ...cur,
          inputs: { ...cur.inputs, shape: file ? FILE : shape === FILE ? 14 : (shape ?? 14) }
        }
        // A file arriving on a built-in shape starts in plastic : its own colors show
        // (chrome, the default, reflects the studio instead) and a layer worn as its
        // skin reads plainly. A file swapped for another keeps the material chosen.
        const PLASTIC = 1
        if (file && shape !== FILE) next.inputs = { ...next.inputs, material: PLASTIC }
        if (file) {
          next.modelPath = file.path
          next.modelName = file.name
          next.modelFiles = file.files
        } else {
          delete next.modelPath
          delete next.modelName
          delete next.modelFiles
        }
        return next
      }
      if (target.kind === 'background') {
        const bg = s.composition.background
        if (!bg || !takesSourceFile(bg.source.shaderId)) return s
        return { composition: { ...s.composition, background: { ...bg, source: withFile(bg.source) } } }
      }
      const cur = target.slot === 'A' ? s.composition.layers[target.layer]?.sourceA : s.composition.layers[target.layer]?.sourceB
      if (!cur || !takesSourceFile(cur.shaderId)) return s
      return {
        composition: updateLayer2(s.composition, target.layer, (l) =>
          target.slot === 'A' ? { ...l, sourceA: withFile(l.sourceA) } : { ...l, sourceB: withFile(l.sourceB!) }
        )
      }
    }),
  setBgCollagePool: (folder, pool) =>
    set((s) => {
      rememberCollage(folder, pool)
      const bg = s.composition.background ?? makeDefaultBackground()
      if (bg.source.shaderId !== 'gen-collage') return s
      return {
        composition: {
          ...s.composition,
          background: { ...bg, source: { ...bg.source, collageFolder: folder, collagePool: pool } }
        }
      }
    }),
  setBgCollageEdls: (edls) =>
    set((s) => {
      const bg = s.composition.background ?? makeDefaultBackground()
      if (bg.source.shaderId !== 'gen-collage') return s
      return {
        composition: {
          ...s.composition,
          background: { ...bg, source: { ...bg.source, collageEdls: edls } }
        }
      }
    }),
  setSourceSidechain: (layer, slot, ref) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => {
          const cur = slot === 'A' ? l.sourceA : l.sourceB
          if (!cur) return l
          const next = { ...cur, sidechain: ref }
          return slot === 'A' ? { ...l, sourceA: next } : { ...l, sourceB: next }
        })
      }
    })),
  // ── Background slab ────────────────────────────────────────────────
  setBackgroundSource: (shaderId) =>
    set((s) => {
      const bg = s.composition.background ?? makeDefaultBackground()
      const source: SourceSlot = shaderId
        ? { kind: 'generator', shaderId, inputs: {} }
        : emptySlot()
      // another source : its pinned inputs go with its patching (swapSlot)
      const pins = sameSource(bg.source ?? null, source) ? s.pins : s.pins.filter((k) => !k.startsWith('bgsrc:'))
      return {
        composition: dropBgTargets(
          { ...s.composition, background: { ...bg, source } },
          bg.source ?? null
        ),
        pins: pins.length === s.pins.length ? s.pins : pins,
        selection: shaderId ? { type: 'background' } : s.selection
      }
    }),
  setBackgroundInput: (name, value) =>
    set((s) => {
      const bg = s.composition.background ?? makeDefaultBackground()
      return {
        composition: {
          ...s.composition,
          background: { ...bg, source: withClearedHandOps({ ...bg.source, inputs: { ...bg.source.inputs, [name]: value } }, name, value, bg.source.inputs[name]) }
        }
      }
    }),
  setBackgroundOpacity: (v) =>
    set((s) => {
      const bg = s.composition.background ?? makeDefaultBackground()
      return { composition: { ...s.composition, background: { ...bg, opacity: Math.max(0, Math.min(1, v)) } } }
    }),
  setBackgroundSpeed: (v) =>
    set((s) => {
      const bg = s.composition.background ?? makeDefaultBackground()
      return { composition: { ...s.composition, background: { ...bg, speed: Math.max(0, Math.min(BG_SPEED_MAX, v)) } } }
    }),
  setBackgroundDepth: (v) =>
    set((s) => {
      const bg = s.composition.background ?? makeDefaultBackground()
      return { composition: { ...s.composition, background: { ...bg, depth: Math.max(0, Math.min(1, v)) } } }
    }),
  setBackgroundBlendMode: (m) =>
    set((s) => {
      const bg = s.composition.background ?? makeDefaultBackground()
      return { composition: { ...s.composition, background: { ...bg, blendMode: m } } }
    }),
  randomizeBg: () =>
    set((s) => {
      const prev = s.composition.background
      const background = randomizeBackground(prev)
      // The rack is new (fresh ids) and the source may be : drop the rows aimed at
      // the old ones (bg-fx rows dangled on dead ids and ate the 12-row cap; a
      // source row seized the new source's input of the same name).
      const c = dropBgTargets({ ...s.composition, background }, prev?.source ?? null)
      // (its pinned effects stay in the rack, with their rows : keepPinnedUnits)
      return {
        composition: keep(s, keepPinnedUnits(dropTargets(c, (t) => t.kind === 'fx' && t.scope.kind === 'background'), s.composition, s.pins))
      }
    }),
  initBackground: () =>
    set((s) => {
      // Back to an empty ground : no source, no rack, the default opacity, clock,
      // shadow and mode, and no modulation left on the old source or rack.
      // (a pinned opacity, clock or shadow stays : like Init on a layer)
      const c = { ...s.composition, background: makeBlankBackground() }
      return {
        composition: keep(s, dropTargets(c, (t) => t.kind === 'bgSource' || (t.kind === 'fx' && t.scope.kind === 'background'))),
        selection: s.selection?.type === 'background' ? null : s.selection
      }
    }),
  applyBgPreset: (bg) =>
    set((s) => {
      const composition = {
        ...s.composition,
        background: {
          ...bg,
          source: { ...bg.source, inputs: { ...bg.source.inputs } },
          fx: bg.fx.map((f) => ({ ...f, id: uid(), inputs: { ...f.inputs } }))
        }
      }
      // The background source + FX are replaced (fresh ids) : drop mod/Meta rows
      // scoped to it — bg-fx rows would dangle on old ids, a bgSource row would
      // seize the preset's inputs.
      return {
        composition: keep(
          s,
          dropTargets(composition, (t) => t.kind === 'bgSource' || (t.kind === 'fx' && t.scope.kind === 'background'))
        ),
        selection: { type: 'background' }
      }
    }),
  bgPresets: (() => {
    try {
      return aliasShaderIds(JSON.parse(localStorage.getItem('opsia.bgPresets') ?? '[]'))
    } catch {
      return []
    }
  })(),
  saveBgPreset: (name) =>
    set((s) => {
      const bg = s.composition.background
      if (!bg || !bg.source.shaderId) return s
      const bgPresets = [
        ...s.bgPresets,
        { id: uid(), name: name.trim() || `Background ${s.bgPresets.length + 1}`, bg: structuredClone(bg) }
      ]
      localStorage.setItem('opsia.bgPresets', JSON.stringify(bgPresets))
      return { bgPresets }
    }),
  deleteBgPreset: (id) =>
    set((s) => {
      const bgPresets = s.bgPresets.filter((x) => x.id !== id)
      localStorage.setItem('opsia.bgPresets', JSON.stringify(bgPresets))
      return { bgPresets }
    }),

  setVideoPlayback: (layer, slot, patch) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => {
          const cur = slot === 'A' ? l.sourceA : l.sourceB
          // Assemble and audio slots share the play/loop/speed fields with video.
          if (!cur || (cur.kind !== 'video' && cur.kind !== 'assemble' && cur.kind !== 'audio')) return l
          const next = { ...cur, ...patch }
          return slot === 'A' ? { ...l, sourceA: next } : { ...l, sourceB: next }
        })
      }
    })),
  setSourceTransform: (layer, slot, patch) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => {
          const cur = slot === 'A' ? l.sourceA : l.sourceB
          // Every source drawn through the framing blit (People itself stays
          // video / capture only : Compositor.setFraming).
          if (!cur || (cur.kind !== 'video' && cur.kind !== 'capture' && cur.kind !== 'assemble' && cur.kind !== 'hive')) return l
          const next = { ...cur, ...patch }
          // a camera's mirror is remembered for that camera, on this computer
          if (patch.mirror && cur.kind === 'capture') rememberCameraMirror(cur.mediaId ?? '', cur.mediaName ?? '', patch.mirror)
          return slot === 'A' ? { ...l, sourceA: next } : { ...l, sourceB: next }
        })
      }
    })),
  setLayerSpeed: (layer, v) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...l,
          speed: Math.max(0, Math.min(20, v))
        }))
      }
    })),
  setBpm: (bpm) => {
    set((s) => ({
      composition: { ...s.composition, bpm: Math.max(20, Math.min(800, bpm)) }
    }))
    tempoEdited(get().composition.bpm)
  },
  // Performance dials : persisted to localStorage so a plain restart (which
  // seeds a fresh session, not the last one) keeps the feel set for a show, and
  // round-tripped through the session file so saved sessions carry it too.
  globalSpeed: (() => {
    const v = lsNum('opsia.globalSpeed')
    return Number.isFinite(v) && v > 0 ? Math.max(1 / 64, Math.min(64, v)) : 1
  })(),
  setGlobalSpeed: (x) => {
    const v = Math.max(1 / 64, Math.min(64, x))
    localStorage.setItem('opsia.globalSpeed', String(v))
    set({ globalSpeed: v })
  },
  morphMs: (() => {
    const v = lsNum('opsia.morphMs')
    return Number.isFinite(v) && v >= 0 ? Math.max(0, Math.min(30000, v)) : 1000
  })(),
  setMorphMs: (ms) => {
    const v = Math.max(0, Math.min(30000, ms))
    localStorage.setItem('opsia.morphMs', String(v))
    set({ morphMs: v })
  },
  launchQ: (() => {
    const v = localStorage.getItem('opsia.launchQ')
    return isLaunchQ(v) ? v : 'off'
  })(),
  setLaunchQ: (q) => {
    if (!isLaunchQ(q)) return
    localStorage.setItem('opsia.launchQ', q)
    set({ launchQ: q })
    if (q === 'off') cancelLaunches() // (what waited lands now? no : it is dropped, the menu says so)
  },
  transition: (() => {
    try { return sanitizeTransition(JSON.parse(localStorage.getItem('opsia.transition') || 'null')) ?? { ...TRANSITION_DEFAULT } } catch { return { ...TRANSITION_DEFAULT } }
  })(),
  setTransition: (patch) => {
    const t = sanitizeTransition({ ...get().transition, ...patch }) ?? { ...TRANSITION_DEFAULT }
    try { localStorage.setItem('opsia.transition', JSON.stringify(t)) } catch { /* private window */ }
    set({ transition: t })
  },
  themeTransitions: (() => { try { return localStorage.getItem('opsia.themeTransitions') === '1' } catch { return false } })(),
  setThemeTransitions: (on) => {
    try { localStorage.setItem('opsia.themeTransitions', on ? '1' : '0') } catch { /* private window */ }
    set({ themeTransitions: on })
  },
  setSceneTransition: (id, t) =>
    set((s) => ({
      scenes: s.scenes.map((x) => {
        if (x.id !== id) return x
        const { transition: _old, ...rest } = x
        const clean = t ? sanitizeTransition(t) : undefined
        return clean ? { ...rest, transition: clean } : rest
      })
    })),
  varyAmt: (() => {
    const v = lsNum('opsia.varAmount')
    return Number.isFinite(v) && v > 0 ? Math.max(0.01, Math.min(1, v)) : 0.3
  })(),
  setVaryAmt: (x) => {
    const v = Math.max(0.01, Math.min(1, Number.isFinite(x) ? x : 0.3))
    localStorage.setItem('opsia.varAmount', String(v))
    set({ varyAmt: v })
  },
  randIntensity: (() => {
    const v = lsNum('opsia.randIntensity')
    return Number.isFinite(v) && v > 0 ? Math.max(0.02, Math.min(1, v)) : 1
  })(),
  setRandIntensity: (x) => {
    const v = Math.max(0.02, Math.min(1, Number.isFinite(x) ? x : 1))
    localStorage.setItem('opsia.randIntensity', String(v))
    set({ randIntensity: v })
  },
  applyMasterPreset: (fx, vibe, context) =>
    set((s) => {
      // Locked finalizers (Vibe, then Context) survive a chain preset; the
      // preset's vibe values land on the Vibe unit, its context values (a
      // dome-safe chain's vignette off) on Context.
      const locked = s.composition.master
        .filter((f) => f.locked)
        .map((f) =>
          vibe && f.shaderId === 'fx-vibe'
            ? { ...f, inputs: { ...f.inputs, ...vibe } }
            : context && f.shaderId === 'fx-context'
              ? { ...f, inputs: { ...f.inputs, ...context } }
              : f
        )
      // A node that reads another layer is pointed at an active one (lowest,
      // highest or second); with no active layer it is left reading nothing.
      const active = playingLayers(s.composition.layers)
      const resolve = (p?: LayerPick): SidechainRef | undefined => {
        const i = p ? pickLayer(active, p) : undefined
        return i === undefined ? undefined : { kind: 'layer', layer: i }
      }
      // (your own chains also carry each effect's on / off and dry / wet)
      const units: FxInstance[] = fx.map((f) => ({
        id: uid(),
        shaderId: f.shaderId,
        enabled: f.enabled ?? true,
        ...(f.opacity !== undefined ? { opacity: f.opacity } : {}),
        ...(f.blendArea ? { blendArea: { ...f.blendArea } } : {}),
        inputs: { ...f.inputs },
        ...(f.reads && resolve(f.reads) ? { sidechain: resolve(f.reads) } : {}),
        ...(f.reads2 && resolve(f.reads2) ? { sidechain2: resolve(f.reads2) } : {})
      }))
      const master = [...units, ...locked]
      // The non-locked chain is replaced (fresh ids), so drop master-fx mod/Meta
      // rows that no longer resolve — but the locked finalizers keep their ids,
      // so a modulator on the Vibe/Context survives the preset.
      const liveIds = new Set(master.map((f) => f.id))
      const composition = dropTargets(
        { ...s.composition, master },
        (t) => t.kind === 'fx' && t.scope.kind === 'master' && !liveIds.has(t.instId)
      )
      // A chain preset sets its own vibe : no longer a named palette.
      return { composition: keep(s, composition), vibePresetName: vibe ? null : s.vibePresetName }
    }),
  setSourceInput: (layer, slot, name, value) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => {
          if (slot === 'A')
            return {
              ...l,
              sourceA: withClearedHandOps({ ...l.sourceA, inputs: { ...l.sourceA.inputs, [name]: value } }, name, value, l.sourceA.inputs[name])
            }
          if (!l.sourceB) return l
          return {
            ...l,
            sourceB: withClearedHandOps({ ...l.sourceB, inputs: { ...l.sourceB.inputs, [name]: value } }, name, value, l.sourceB.inputs[name])
          }
        })
      }
    })),
  appendHandOp: (target, shaderId, entry) => {
    let ok = false
    let trimmed = false
    const add = (src: SourceSlot): SourceSlot => {
      if (src.kind !== 'generator' || src.shaderId !== shaderId) return src
      ok = true
      const log = [...(src.handOps ?? []), entry]
      // the cap : the oldest gestures leave the log (their paint stays on the
      // water until the points budget dissolves it)
      let n = 0
      for (const g of log) n += g.ev.length
      while (log.length > 1 && (log.length > HAND_LOG_MAX || n > HAND_LOG_NUMBERS)) {
        n -= log.shift()!.ev.length
        trimmed = true
      }
      return { ...src, handOps: log }
    }
    set((s) => {
      if (target === 'bg') {
        const bg = s.composition.background
        if (!bg) return {}
        return { composition: { ...s.composition, background: { ...bg, source: add(bg.source) } } }
      }
      return {
        composition: {
          ...s.composition,
          layers: updateLayer(s.composition.layers, target.layer, (l) =>
            target.slot === 'A' ? { ...l, sourceA: add(l.sourceA) } : l.sourceB ? { ...l, sourceB: add(l.sourceB) } : l
          )
        }
      }
    })
    return { ok, trimmed }
  },
  patchLayer: (layer, partial) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({ ...l, ...partial }))
      }
    })),
  setSourceMix: (layer, v) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...l,
          sourceMix: Math.max(0, Math.min(1, v))
        }))
      }
    })),

  setHarmony: (layer, v) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...l,
          harmony: Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0))
        }))
      }
    })),

  setCoupling: (layer, partial) =>
    set((s) => ({
      composition: {
        ...s.composition,
        layers: updateLayer(s.composition.layers, layer, (l) => ({
          ...l,
          coupling: { ...l.coupling, ...partial }
        }))
      }
    })),

  addFx: (scope, shaderId) =>
    set((s) => {
      const instId = uid()
      return {
        composition: updateFxArray(s.composition, scope, (fx) => {
          // Locked units (the Vibe Palette) stay last : insert before them.
          const lockedAt = fx.findIndex((f) => f.locked)
          // in a loop an effect compounds on every pass : it starts gentle
          const start = scope.kind === 'loop' ? LOOP_START[shaderId] : undefined
          const unit = { id: instId, shaderId, enabled: true, inputs: start ? { ...start } : {} }
          if (lockedAt < 0) return [...fx, unit]
          const next = [...fx]
          next.splice(lockedAt, 0, unit)
          return next
        }),
        // Land the Inspector on the fresh unit : its controls are the next
        // thing the player reaches for.
        selection: { type: 'fx', scope, instId }
      }
    }),
  fxClipboard: null,
  varyPulse: [0, 0, 0, 0, 0],
  randPulse: 0,
  bumpRandPulse: () => set((s) => ({ randPulse: s.randPulse + 1 })),
  copyFx: (scope, instId) => {
    const inst = fxArrayFor(get().composition, scope).find((f) => f.id === instId)
    if (!inst?.shaderId) return
    set({
      fxClipboard: {
        shaderId: inst.shaderId,
        name: SHADER_BY_ID[inst.shaderId]?.name ?? inst.shaderId,
        // A deep-enough copy : point2D/colour inputs are arrays, and sharing
        // them would make the clipboard alias the live unit.
        inputs: Object.fromEntries(
          Object.entries(inst.inputs).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v])
        ),
        opacity: inst.opacity ?? 1,
        sidechain: inst.sidechain ?? null,
        sidechain2: inst.sidechain2 ?? null,
        // its blend and area travel with its settings
        ...(inst.blendArea ? { blendArea: { ...inst.blendArea } } : {})
      }
    })
  },
  pasteFxSettings: (scope, instId) =>
    set((s) => {
      const clip = s.fxClipboard
      if (!clip) return s
      const target = fxArrayFor(s.composition, scope).find((f) => f.id === instId)
      // Settings are per-shader : a Blur's inputs mean nothing to a Datamosh.
      if (!target || target.shaderId !== clip.shaderId) return s
      return {
        composition: updateFxArray(s.composition, scope, (fx) =>
          fx.map((f) =>
            f.id === instId
              ? {
                  ...f,
                  inputs: Object.fromEntries(
                    Object.entries(clip.inputs).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v])
                  ),
                  opacity: clip.opacity,
                  // Every rack resolves a layer sidechain (they all get the node
                  // context), and canHostFx already kept layer-only nodes out.
                  sidechain: clip.sidechain,
                  sidechain2: clip.sidechain2,
                  blendArea: clip.blendArea ? { ...clip.blendArea } : undefined
                }
              : f
          )
        )
      }
    }),
  pasteFxAsNew: (scope, afterId) =>
    set((s) => {
      const clip = s.fxClipboard
      if (!clip || !canHostFx(scope, clip.shaderId)) return s
      const instId = uid()
      return {
        composition: updateFxArray(s.composition, scope, (fx) => {
          const unit: FxInstance = {
            id: instId,
            shaderId: clip.shaderId,
            enabled: true,
            inputs: Object.fromEntries(
              Object.entries(clip.inputs).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v])
            ),
            opacity: clip.opacity,
            sidechain: clip.sidechain,
            sidechain2: clip.sidechain2,
            ...(clip.blendArea ? { blendArea: { ...clip.blendArea } } : {})
          }
          const next = [...fx]
          // Drop it right after the unit that was right-clicked, so a paste
          // lands where the player is looking — but never past the pinned
          // finalizers, which must stay last.
          const lockedAt = next.findIndex((f) => f.locked)
          const anchor = afterId ? next.findIndex((f) => f.id === afterId) : -1
          let at = anchor >= 0 ? anchor + 1 : lockedAt >= 0 ? lockedAt : next.length
          if (lockedAt >= 0 && at > lockedAt) at = lockedAt
          next.splice(at, 0, unit)
          return next
        }),
        selection: { type: 'fx', scope, instId }
      }
    }),
  removeFx: (scope, instId) =>
    set((s) => {
      const composition = updateFxArray(s.composition, scope, (fx) =>
        fx.filter((f) => f.id !== instId || f.locked)
      )
      // Drop any modulation / Meta target that pointed at the removed unit, else
      // it lingers as a dead matrix row (counting against the assignment cap)
      // that renders nothing and can't be found to delete.
      return { composition: dropTargets(composition, (t) => t.kind === 'fx' && t.instId === instId) }
    }),
  toggleFx: (scope, instId) =>
    set((s) => ({
      // Locked units stay pinned and unremovable, but CAN be bypassed —
      // turning the Vibe off is a legitimate look.
      composition: updateFxArray(s.composition, scope, (fx) =>
        fx.map((f) => (f.id === instId ? { ...f, enabled: !f.enabled } : f))
      )
    })),
  toggleRackChain: (scope) =>
    set((s) => ({
      composition: updateFxArray(s.composition, scope, (fx) => {
        const regular = fx.filter((f) => !f.locked)
        const target = !(regular.length > 0 && regular.every((f) => f.enabled))
        return fx.map((f) => (f.locked ? f : { ...f, enabled: target }))
      })
    })),
  toggleMasterChain: () =>
    set((s) => {
      // The "chain" On/Off : flips ALL user-added master FX (never the pinned
      // Finishing Touches finalizers). On if every non-locked unit is enabled;
      // one click turns them all off, another turns them all back on.
      const regular = s.composition.master.filter((f) => !f.locked)
      const target = !(regular.length > 0 && regular.every((f) => f.enabled))
      return {
        composition: {
          ...s.composition,
          master: s.composition.master.map((f) => (f.locked ? f : { ...f, enabled: target }))
        }
      }
    }),
  toggleFinishing: () =>
    set((s) => {
      // Bypass / enable the three pinned finalizers as one bank. Off if ANY is on
      // (so a single click always turns the whole thing off).
      const finalizers = s.composition.master.filter((f) => f.locked)
      const target = !finalizers.some((f) => f.enabled)
      return {
        composition: {
          ...s.composition,
          master: s.composition.master.map((f) => (f.locked ? { ...f, enabled: target } : f))
        }
      }
    }),
  setFxOpacity: (scope, instId, v) =>
    set((s) => ({
      composition: updateFxArray(s.composition, scope, (fx) =>
        fx.map((f) => (f.id === instId ? { ...f, opacity: Math.max(0, Math.min(1, v)) } : f))
      )
    })),
  copyFxTo: (from, instId, to, beforeId = null) => {
    const s = get()
    const unit = fxArrayFor(s.composition, from).find((f) => f.id === instId)
    if (!unit || unit.locked || !canHostFx(to, unit.shaderId)) return false
    const copy: FxInstance = {
      ...unit,
      id: uid(),
      inputs: Object.fromEntries(Object.entries(unit.inputs).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v])),
      lightPath: undefined
    }
    set({ composition: updateFxArray(s.composition, to, (fx) => insertFx(fx, copy, beforeId)) })
    return true
  },
  moveFxTo: (from, instId, to, beforeId = null) => {
    if (sameFxScope(from, to)) {
      get().reorderFx(from, instId, beforeId)
      return true
    }
    const s = get()
    const unit = fxArrayFor(s.composition, from).find((f) => f.id === instId)
    if (!unit || unit.locked || !canHostFx(to, unit.shaderId)) return false
    let c = updateFxArray(s.composition, from, (fx) => fx.filter((f) => f.id !== instId))
    c = updateFxArray(c, to, (fx) => insertFx(fx, unit, beforeId))
    // Its modulation and Meta destinations follow it (same id, new rack).
    const hit = (t: ModTarget): boolean => t.kind === 'fx' && t.instId === instId && sameFxScope(t.scope, from)
    const moveT = (t: ModTarget): ModTarget => (hit(t) && t.kind === 'fx' ? { ...t, scope: to } : t)
    c = {
      ...c,
      modMatrix: c.modMatrix.map((a) => (hit(a.target) ? { ...a, target: moveT(a.target) } : a)),
      metaKnobs: c.metaKnobs.map((k) => (k.destinations.some(hit) ? { ...k, destinations: k.destinations.map(moveT) } : k))
    }
    const sel = s.selection
    set({
      composition: c,
      // (a pinned effect stays pinned in its new rack)
      pins: movePins(s.pins, from, to, instId),
      selection: sel && sel.type === 'fx' && sel.instId === instId ? { type: 'fx', scope: to, instId } : sel
    })
    return true
  },
  moveFx: (scope, instId, dir) =>
    set((s) => ({
      composition: updateFxArray(s.composition, scope, (fx) => {
        const i = fx.findIndex((f) => f.id === instId)
        const j = i + dir
        if (i < 0 || j < 0 || j >= fx.length) return fx
        if (fx[i].locked || fx[j].locked) return fx // pinned stays pinned
        const next = [...fx]
        ;[next[i], next[j]] = [next[j], next[i]]
        return next
      })
    })),
  reorderFx: (scope, instId, beforeId) =>
    set((s) => ({
      composition: updateFxArray(s.composition, scope, (fx) => {
        const moving = fx.find((f) => f.id === instId)
        if (!moving || moving.locked || instId === beforeId) return fx
        const rest = fx.filter((f) => f.id !== instId)
        // null target = end of chain, but always before any locked unit.
        let idx = beforeId ? rest.findIndex((f) => f.id === beforeId) : rest.length
        if (idx < 0) return fx
        const lockedAt = rest.findIndex((f) => f.locked)
        if (lockedAt >= 0 && idx > lockedAt) idx = lockedAt
        const next = [...rest]
        next.splice(idx, 0, moving)
        return next
      })
    })),
  setFxInput: (scope, instId, name, value) =>
    set((s) => ({
      composition: updateFxArray(s.composition, scope, (fx) =>
        fx.map((f) =>
          f.id !== instId
            ? f
            // (its blend and area : on the unit, never in the shader's inputs)
            : isFxUnitInput(name)
              ? withFxUnitValue(f, name, value)
              : { ...f, inputs: { ...f.inputs, [name]: value } }
        )
      )
    })),
  setFxInputs: (scope, instId, inputs) =>
    set((s) => ({
      composition: updateFxArray(s.composition, scope, (fx) =>
        fx.map((f) => (f.id === instId ? { ...f, inputs: { ...inputs } } : f))
      )
    })),
  setFxSidechain: (scope, instId, ref, which = 1) =>
    set((s) => ({
      composition: updateFxArray(s.composition, scope, (fx) =>
        fx.map((f) => (f.id === instId ? (which === 2 ? { ...f, sidechain2: ref } : { ...f, sidechain: ref }) : f))
      )
    })),

  randomize: (scope, intensity = 1) =>
    set((s) => {
      // (the pinned effects stay in the racks it deals : keepPinnedUnits)
      const composition = keep(s, keepPinnedUnits(randomizeComposition(s.composition, scope, intensity), s.composition, s.pins))
      beginSceneMorph(s.composition, composition, s.morphMs, performance.now()) // morph to the new draw
      notePatterns(s.composition.modulators, composition.modulators)
      // A structural randomize is a fresh starting point : drop the Variation
      // baseline so the next Variation press anchors on this new scene.
      return { composition, variationBaseline: null }
    }),

  // ── Variation (baseline-anchored) ─────────────────────────────────────
  // The first press captures the current scene as a baseline; every press
  // yields a fresh variant at the slider's distance FROM that baseline (same
  // structure, continuous values nudged). recall / randomize / new / load reset
  // the baseline so it re-anchors on whatever scene you land on next.
  variationBaseline: null,
  applyVariation: (amount) =>
    set((s) => {
      const base = s.variationBaseline ?? s.composition
      const composition = keep(s, varyComposition(base, amount))
      beginSceneMorph(s.composition, composition, s.morphMs, performance.now())
      return { composition, variationBaseline: base, varyPulse: bumpPulse(s.varyPulse, 4) }
    }),

  randomizeMetaBank: () =>
    set((s) => {
      // (randomize.ts : distinct destinations, never a seed or the pinned finalizers,
      // a position inside every destination's curated range)
      const metaKnobs = randomMetaKnobs(s.composition)
      return { composition: keep(s, { ...s.composition, metaKnobs }) }
    }),
  vibePresetName: null,
  setVibePresetName: (n) => set({ vibePresetName: n }),

  randomizeMasterParams: () =>
    set((s) => ({
      composition: keep(s, {
        ...s.composition,
        // Keep the chain and the pinned Vibe; re-roll every other unit's
        // inputs within curated ranges.
        master: s.composition.master.map((f) => {
          if (!f.shaderId || f.locked) return f
          // (its blend and area dealt again a third of the time : dealBlendArea)
          if (Math.random() >= 0.33) return { ...f, inputs: randomizeInputs(f.shaderId, f.inputs) }
          const { blendArea: _old, ...rest } = f
          const ba = dealBlendArea()
          return { ...rest, ...(ba ? { blendArea: ba } : {}), inputs: randomizeInputs(f.shaderId, f.inputs) }
        })
      })
    })),

  midiLearn: null,
  setMidiLearn: (i) => set({ midiLearn: i }),

  midiLearnMode: false,
  midiLearnTarget: null,
  // Turning OFF also drops the pending target (cancelling); turning ON never
  // clears bindings — it's a browse/bind mode, not a reset.
  setMidiLearnMode: (on) =>
    set(on ? { midiLearnMode: true } : { midiLearnMode: false, midiLearnTarget: null, learnOnce: null }),
  setMidiLearnTarget: (t) => set({ midiLearnTarget: t }),
  midiMap: loadMidiMap(),
  setMidiBinding: (id, b, scope = 'computer') =>
    set((s) => {
      // a modulator input has ONE control : learning one drops the OSC one
      const mod = controlKeyOf(id)
      const one = mod && b ? dropOtherKind(s, id, 'osc', scope) : {}
      if (mod && !b) controlBus.clear(mod)
      const done = b && s.learnOnce === id ? { midiLearnMode: false, midiLearnTarget: null, learnOnce: null } : {}
      if (scope === 'session') {
        const sessionMidiMap = { ...s.sessionMidiMap }
        if (b) sessionMidiMap[id] = b
        else delete sessionMidiMap[id]
        return { sessionMidiMap, ...one, ...done }
      }
      const midiMap = { ...s.midiMap }
      if (b) midiMap[id] = b
      else delete midiMap[id]
      try {
        localStorage.setItem('opsia.midiMap', JSON.stringify(midiMap))
      } catch {
        /* quota — bindings just won't survive the restart */
      }
      return { midiMap, ...one, ...done }
    }),
  learnOnce: null,
  // (learn once only when Learn was off : a Learn already on stays on after the binding)
  learnModInput: (id) => set((s) => ({ midiLearnMode: true, midiLearnTarget: id, learnOnce: s.midiLearnMode && !s.learnOnce ? null : id })),
  forgetModInput: (id) => {
    const st = get()
    for (const scope of ['computer', 'session'] as const) {
      st.setMidiBinding(id, null, scope)
      st.setOscBinding(id, null, scope)
    }
  },
  oscMap: loadOscMap(),
  setOscBinding: (id, b, scope = 'computer') =>
    set((s) => {
      const mod = controlKeyOf(id)
      const one = mod && b ? dropOtherKind(s, id, 'midi', scope) : {}
      if (mod && !b) controlBus.clear(mod)
      const done = b && s.learnOnce === id ? { midiLearnMode: false, midiLearnTarget: null, learnOnce: null } : {}
      if (scope === 'session') {
        const sessionOscMap = { ...s.sessionOscMap }
        if (b) sessionOscMap[id] = b
        else delete sessionOscMap[id]
        return { sessionOscMap, ...one, ...done }
      }
      const oscMap = { ...s.oscMap }
      if (b) oscMap[id] = b
      else delete oscMap[id]
      saveMap('opsia.oscMap', oscMap)
      return { oscMap, ...one, ...done }
    }),
  sessionMidiMap: {},
  sessionOscMap: {},
  learnScope: localStorage.getItem('opsia.learnScope') === 'session' ? 'session' : 'computer',
  setLearnScope: (scope) => {
    localStorage.setItem('opsia.learnScope', scope)
    set({ learnScope: scope })
  },
  moveMapping: (kind, id, to) => {
    const s = get()
    if (kind === 'midi') {
      const b = (to === 'session' ? s.midiMap : s.sessionMidiMap)[id]
      if (!b) return
      s.setMidiBinding(id, b, to)
      s.setMidiBinding(id, null, to === 'session' ? 'computer' : 'session')
    } else {
      const b = (to === 'session' ? s.oscMap : s.sessionOscMap)[id]
      if (!b) return
      s.setOscBinding(id, b, to)
      s.setOscBinding(id, null, to === 'session' ? 'computer' : 'session')
    }
  },
  moveAllMappingsToSession: () => {
    set((s) => {
      saveMap('opsia.midiMap', {})
      saveMap('opsia.oscMap', {})
      return {
        sessionMidiMap: { ...s.sessionMidiMap, ...s.midiMap },
        sessionOscMap: { ...s.sessionOscMap, ...s.oscMap },
        midiMap: {},
        oscMap: {}
      }
    })
  },
  copySessionMappingsToComputer: () => {
    set((s) => {
      const midiMap = { ...s.midiMap, ...s.sessionMidiMap }
      const oscMap = { ...s.oscMap, ...s.sessionOscMap }
      saveMap('opsia.midiMap', midiMap)
      saveMap('opsia.oscMap', oscMap)
      return { midiMap, oscMap }
    })
  },
  clearMappings: (id) => {
    const s = get()
    if (id.startsWith('meta:') && s.composition.metaKnobs[Number(id.slice(5))]?.midiCc) s.updateMetaKnob(Number(id.slice(5)), { midiCc: null })
    if (s.midiMap[id]) s.setMidiBinding(id, null, 'computer')
    if (s.sessionMidiMap[id]) s.setMidiBinding(id, null, 'session')
    if (s.oscMap[id]) s.setOscBinding(id, null, 'computer')
    if (s.sessionOscMap[id]) s.setOscBinding(id, null, 'session')
  },
  oscReplies: loadOscReplies(),
  setOscReply: (host, patch) =>
    set((s) => {
      const oscReplies = { ...s.oscReplies }
      if (patch === null) delete oscReplies[host]
      else oscReplies[host] = { ...(oscReplies[host] ?? { port: 0, on: true }), ...patch }
      saveMap('opsia.oscReplies', oscReplies)
      return { oscReplies }
    }),
  midiInputName: localStorage.getItem('opsia.midiInput') ?? '',
  setMidiInputName: (name) => {
    localStorage.setItem('opsia.midiInput', name)
    set({ midiInputName: name })
  },
  midiOutputName: localStorage.getItem('opsia.midiOutput') ?? '',
  setMidiOutputName: (name) => {
    localStorage.setItem('opsia.midiOutput', name)
    set({ midiOutputName: name })
  },
  midiClockOut: localStorage.getItem('opsia.midiClockOut') === '1',
  setMidiClockOut: (on) => {
    localStorage.setItem('opsia.midiClockOut', on ? '1' : '0')
    set({ midiClockOut: on })
    playEdited('clock', on)
  },
  midiThru: localStorage.getItem('opsia.midiThru') === '1',
  setMidiThru: (on) => {
    localStorage.setItem('opsia.midiThru', on ? '1' : '0')
    set({ midiThru: on })
  },
  midiClockIn: localStorage.getItem('opsia.midiClockIn') === '1',
  setMidiClockIn: (on) => {
    localStorage.setItem('opsia.midiClockIn', on ? '1' : '0')
    set({ midiClockIn: on })
  },
  midiPickupDefault: localStorage.getItem('opsia.midiPickup') === '1',
  setMidiPickupDefault: (on) => {
    localStorage.setItem('opsia.midiPickup', on ? '1' : '0')
    set({ midiPickupDefault: on })
  },
  updateMetaKnob: (i, partial) =>
    set((s) => ({
      composition: {
        ...s.composition,
        metaKnobs: s.composition.metaKnobs.map((k, idx) =>
          idx === i ? { ...k, ...partial } : k
        )
      }
    })),
  setMetaValue: (i, v) =>
    set((s) => ({
      composition: {
        ...s.composition,
        metaKnobs: s.composition.metaKnobs.map((k, idx) =>
          idx === i ? { ...k, value: Math.max(0, Math.min(1, v)) } : k
        )
      }
    })),
  toggleMetaDest: (i, target) =>
    set((s) => {
      const key = modTargetKey(target)
      return {
        composition: {
          ...s.composition,
          metaKnobs: s.composition.metaKnobs.map((k, idx) => {
            if (idx !== i) return k
            const has = k.destinations.some((d) => modTargetKey(d) === key)
            if (has) {
              return {
                ...k,
                destinations: k.destinations.filter((d) => modTargetKey(d) !== key)
              }
            }
            if (k.destinations.length >= META_MAX_DESTS) return k // capped
            return { ...k, destinations: [...k.destinations, target] }
          })
        }
      }
    }),

  updateModulator: (i, partial) =>
    set((s) => ({
      composition: {
        ...s.composition,
        // a World's modulator you change is yours from then on
        modulators: releaseWorldMod(s.composition.modulators, i).map((m, idx) =>
          idx === i ? { ...m, ...partial } : m
        )
      }
    })),
  assignMod: (mod, target, depth, mode) => {
    // No explicit mode → choose from the target's CURRENT base. Multiply is the
    // right default for riding a set level (VCA), but its law base·(1−a+a·mod)
    // is a guaranteed NO-OP on a zero base — bind an LFO to a param sitting at
    // 0 (a fresh FX's torn/contour/mask, any zeroed slider) and nothing can
    // ever happen, which reads as "modulation is broken". Near-zero bases get
    // Replace (bipolar swing around base : immediately audible); the chip can
    // still flip it after. A Sonify parameter swings around its place (a probe's
    // position, a pitch, a time : a multiple of them means little, and many sit
    // at 0), as its own assign panel always bound them.
    mode = mode ?? (target.kind === 'sonify' || baseNormForTarget(get(), target) < 0.05 ? 'replace' : 'multiply')
    const key = modTargetKey(target)
    // Check existence + cap AND append inside ONE set() updater : otherwise two
    // assignMod calls in the same tick (an OSC burst) both pass a stale cap
    // check and exceed MAX_MOD_ASSIGNMENTS.
    let result = true
    set((st) => {
      const existing = st.composition.modMatrix.find(
        (a) => a.mod === mod && modTargetKey(a.target) === key
      )
      // A binding on the World's modulator, changed or added : the modulator is
      // yours from then on (a World never takes it back).
      const modulators = releaseWorldMod(st.composition.modulators, mod)
      if (existing) {
        return {
          composition: {
            ...st.composition,
            modulators,
            modMatrix: st.composition.modMatrix.map((a) =>
              a.id === existing.id ? { ...a, depth } : a
            )
          }
        }
      }
      // Full : first let go of DEAD bindings (an effect removed, a source
      // emptied) : they still count against the cap, and a matrix full of them
      // read as "modulation stopped working" (nothing happened on a click).
      let matrix = st.composition.modMatrix
      if (matrix.length >= MAX_MOD_ASSIGNMENTS) matrix = matrix.filter((a) => targetAlive(st.composition, a.target, st.audioLayer))
      if (matrix.length >= MAX_MOD_ASSIGNMENTS) {
        result = false
        return {}
      }
      // New bindings default to Multiply (VCA scaling of the base).
      const entry: ModAssignment = { id: uid(), mod, target, depth, mode }
      return {
        composition: { ...st.composition, modulators, modMatrix: [...matrix, entry] }
      }
    })
    return result
  },
  randomizeModulation: (candidatesIn, addNew) => {
    // a persistent control keeps its modulation as it is
    const pins = get().pins
    const candidates = candidatesIn.filter((t) => !isPinnedTarget(t, pins))
    if (!candidates.length) return true
    let ok = true
    set((st) => {
      const c = st.composition
      // Eligible SOURCES : the ENABLED modulators (what's actually running); fall
      // back to all 8 slots when none are enabled, so the action is never a no-op.
      // The World's own modulator and its bindings are left alone (like Randomize).
      const wm = worldModIndex(c)
      const on = c.modulators.map((m, i) => (m.enabled && i !== wm ? i : -1)).filter((i) => i >= 0)
      const mods = on.length ? on : c.modulators.map((_, i) => i).filter((i) => i !== wm)
      if (!mods.length) return {}
      const pickMod = (): number => mods[Math.floor(Math.random() * mods.length)]
      // Depth : a musical magnitude with an occasional inversion (both modes read
      // |depth| as the amount; a negative depth inverts the signal).
      const pickDepth = (): number => (0.4 + Math.random() * 0.6) * (Math.random() < 0.28 ? -1 : 1)
      const candKeys = new Set(candidates.map(modTargetKey))

      let changed = false
      // (a) re-roll every existing assignment sitting on one of these targets.
      let matrix = c.modMatrix.map((a) => {
        if (!candKeys.has(modTargetKey(a.target)) || isWorldRow(c, a)) return a
        changed = true
        return { ...a, mod: pickMod(), depth: pickDepth() }
      })

      // (b) optionally seed a random subset of the still-unassigned candidates.
      // Full : dead bindings go first (as in assignMod); still full, the caller says so.
      if (addNew && matrix.length >= MAX_MOD_ASSIGNMENTS) {
        const alive = matrix.filter((a) => targetAlive(c, a.target, st.audioLayer))
        if (alive.length < matrix.length) { matrix = alive; changed = true }
      }
      if (addNew) {
        const assigned = new Set(matrix.map((a) => modTargetKey(a.target)))
        const open = candidates.filter((t) => !assigned.has(modTargetKey(t)))
        for (let i = open.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          const tmp = open[i]; open[i] = open[j]; open[j] = tmp
        }
        const budget = MAX_MOD_ASSIGNMENTS - matrix.length
        const want = Math.max(1, Math.round(open.length * 0.6))
        const k = Math.min(open.length, Math.max(0, budget), 6, want)
        if (open.length > 0 && budget <= 0) ok = false
        for (let i = 0; i < k; i++) {
          const target = open[i]
          const mode: ModMode = baseNormForTarget(st, target) < 0.05 ? 'replace' : 'multiply'
          matrix = [...matrix, { id: uid(), mod: pickMod(), depth: pickDepth(), target, mode }]
          changed = true
        }
      }
      return changed ? { composition: { ...c, modMatrix: matrix } } : {}
    })
    return ok
  },
  // A World's binding removed by hand : the World forgets it (its modulator stays
  // the World's, to clear or re-route at the next apply). Muted, re-scaled or
  // switched : the modulator is yours from then on.
  removeAssignment: (id) =>
    set((s) => ({
      composition: {
        ...s.composition,
        modulators: s.composition.modulators.some((m) => m.fromWorld && Array.isArray(m.worldRows) && m.worldRows.includes(id))
          ? s.composition.modulators.map((m) =>
              m.fromWorld && Array.isArray(m.worldRows) && m.worldRows.includes(id) ? { ...m, worldRows: m.worldRows.filter((r) => r !== id) } : m
            )
          : s.composition.modulators,
        modMatrix: s.composition.modMatrix.filter((a) => a.id !== id)
      }
    })),
  toggleAssignmentMuted: (id) =>
    set((s) => ({
      composition: {
        ...s.composition,
        modulators: releaseWorldModOfRow(s.composition, id),
        modMatrix: s.composition.modMatrix.map((a) => (a.id === id ? { ...a, muted: !a.muted } : a))
      }
    })),
  setAssignmentDepth: (id, depth) =>
    set((s) => ({
      composition: {
        ...s.composition,
        modulators: releaseWorldModOfRow(s.composition, id),
        modMatrix: s.composition.modMatrix.map((a) =>
          a.id === id ? { ...a, depth: Math.max(-10, Math.min(10, depth)) } : a
        )
      }
    })),
  setAssignmentEvery: (id, ms) =>
    set((s) => ({
      composition: {
        ...s.composition,
        modMatrix: s.composition.modMatrix.map((a) => {
          if (a.id !== id) return a
          if (ms === undefined || !Number.isFinite(ms)) {
            const { every: _e, ...rest } = a
            return rest
          }
          return { ...a, every: Math.max(250, Math.min(60000, Math.round(ms))) }
        })
      }
    })),
  setAssignmentMode: (id, mode) =>
    set((s) => ({
      composition: {
        ...s.composition,
        modulators: releaseWorldModOfRow(s.composition, id),
        modMatrix: s.composition.modMatrix.map((a) => (a.id === id ? { ...a, mode } : a))
      }
    })),
  setAssignmentShape: (id, patch) =>
    set((s) => ({
      composition: {
        ...s.composition,
        modulators: releaseWorldModOfRow(s.composition, id),
        modMatrix: s.composition.modMatrix.map((a) => {
          if (a.id !== id) return a
          const merged: Record<string, unknown> = { ...(a.shape ?? {}), ...patch }
          for (const k of Object.keys(merged)) if (merged[k] === undefined) delete merged[k]
          const shape = sanitizeModShape(merged, a.mod)
          const { shape: _old, ...rest } = a
          return shape ? { ...rest, shape } : rest
        })
      }
    })),

  selection: null,
  setSelection: (sel) =>
    set((s) => {
      // Selecting anything (source / FX / Vibe / Context) opens the Inspector
      // so its controls are immediately visible.
      if (!sel || !s.collapsed['inspector']) return { selection: sel }
      const collapsed = { ...s.collapsed, inspector: false }
      localStorage.setItem('opsia.collapsed', JSON.stringify(collapsed))
      return { selection: sel, collapsed }
    }),

  uiZoom: (() => {
    const z = lsNum('opsia.uiZoom')
    return Number.isFinite(z) && z >= 0.6 && z <= 1.6 ? z : 1
  })(),
  setUiZoom: (z) => {
    const clamped = Math.max(0.6, Math.min(1.6, Math.round(z * 20) / 20))
    localStorage.setItem('opsia.uiZoom', String(clamped))
    set({ uiZoom: clamped })
  },

  warpEnabled: localStorage.getItem('opsia.warpEnabled') === '1',
  warpGrid: false,
  warpCorners: (() => {
    try {
      const s = JSON.parse(localStorage.getItem('opsia.warpCorners') ?? '')
      if (Array.isArray(s) && s.length === 8 && s.every((n) => typeof n === 'number')) return s
    } catch {
      /* fall through */
    }
    return [0, 0, 1, 0, 1, 1, 0, 1] // identity: TL, TR, BR, BL
  })(),
  setWarpEnabled: (on) => {
    if (!get().warpFromSession) localStorage.setItem('opsia.warpEnabled', on ? '1' : '0')
    set({ warpEnabled: on })
  },
  setWarpGrid: (on) => set({ warpGrid: on }),
  warpFeather: storedWarpFeather(),
  setWarpFeather: (px) => {
    const v = Math.max(0, Math.min(WARP_FEATHER_MAX, Number.isFinite(px) ? px : 0))
    // written once the slider rests, and a full storage never stops the slider
    if (!get().warpFromSession) {
      window.clearTimeout(featherSave)
      featherSave = window.setTimeout(() => {
        try { localStorage.setItem('opsia.warpFeather', String(v)) } catch { /* quota */ }
      }, 300)
    }
    set({ warpFeather: v })
  },
  outSharp: (() => { try { return localStorage.getItem('opsia.outSharp') === '1' } catch { return false } })(),
  setOutSharp: (on) => {
    try { localStorage.setItem('opsia.outSharp', on ? '1' : '0') } catch { /* quota */ }
    set({ outSharp: on })
  },
  setWarpCorner: (corner, x, y) =>
    set((s) => {
      const c = [...s.warpCorners]
      c[corner * 2] = Math.max(-0.5, Math.min(1.5, x))
      c[corner * 2 + 1] = Math.max(-0.5, Math.min(1.5, y))
      if (!s.warpFromSession) localStorage.setItem('opsia.warpCorners', JSON.stringify(c))
      return { warpCorners: c }
    }),
  resetWarp: () => {
    const c = [0, 0, 1, 0, 1, 1, 0, 1]
    if (!get().warpFromSession) localStorage.setItem('opsia.warpCorners', JSON.stringify(c))
    set({ warpCorners: c })
  },
  warpInSession: localStorage.getItem('opsia.warpInSession') === '1',
  setWarpInSession: (on) => {
    localStorage.setItem('opsia.warpInSession', on ? '1' : '0')
    set({ warpInSession: on })
    if (!on) restoreMachineWarp(set, get)
  },
  warpFromSession: false,
  outputActive: false,
  setOutputActive: (on) => set({ outputActive: on }),
  audioEnabled: false,
  setAudioEnabled: (on) => set({ audioEnabled: on }),
  audioSource: (localStorage.getItem('opsia.audioSource') as 'both' | 'osc' | 'local') || 'both',
  setAudioSource: (s) => {
    localStorage.setItem('opsia.audioSource', s)
    set({ audioSource: s })
  },
  audioDeviceId: localStorage.getItem('opsia.audioDeviceId') || null,
  audioDeviceLabel: localStorage.getItem('opsia.audioDeviceLabel') || null,
  setAudioDeviceId: (id, label) => {
    const name = id ? label ?? null : null
    if (id) localStorage.setItem('opsia.audioDeviceId', id)
    else localStorage.removeItem('opsia.audioDeviceId')
    if (name) localStorage.setItem('opsia.audioDeviceLabel', name)
    else localStorage.removeItem('opsia.audioDeviceLabel')
    set({ audioDeviceId: id, audioDeviceLabel: name })
  },
  audioMonitor: localStorage.getItem('opsia.audioMonitor') === '1',
  setAudioMonitor: (on) => {
    localStorage.setItem('opsia.audioMonitor', on ? '1' : '0')
    set({ audioMonitor: on })
  },
  audioMonitorLevel: (() => {
    const n = lsNum('opsia.audioMonitorLevel')
    return Number.isFinite(n) && n >= 0 && n <= 1 ? n : 0.8
  })(),
  setAudioMonitorLevel: (v) => {
    const lvl = Math.max(0, Math.min(1, v))
    localStorage.setItem('opsia.audioMonitorLevel', String(lvl))
    set({ audioMonitorLevel: lvl })
  },
  audioMonitorSink: localStorage.getItem('opsia.audioMonitorSink') || '',
  setAudioMonitorSink: (id) => {
    localStorage.setItem('opsia.audioMonitorSink', id)
    set({ audioMonitorSink: id })
  },
  audioInCh: parsePick(localStorage.getItem('opsia.audioInCh')),
  setAudioInCh: (p) => {
    localStorage.setItem('opsia.audioInCh', pickKey(p))
    set({ audioInCh: p })
  },
  soniOutCh: parsePick(localStorage.getItem('opsia.soniOutCh')),
  setSoniOutCh: (p) => {
    localStorage.setItem('opsia.soniOutCh', pickKey(p))
    set({ soniOutCh: p })
  },
  audioMonitorCh: parsePick(localStorage.getItem('opsia.audioMonitorCh')),
  setAudioMonitorCh: (p) => {
    localStorage.setItem('opsia.audioMonitorCh', pickKey(p))
    set({ audioMonitorCh: p })
  },
  audioFormat: parseFormat(localStorage.getItem('opsia.audioFormat')),
  setAudioFormat: (f) => {
    localStorage.setItem('opsia.audioFormat', formatKey(f))
    set({ audioFormat: f })
  },
  audioDenoise: localStorage.getItem('opsia.audioDenoise') === '1',
  setAudioDenoise: (on) => {
    localStorage.setItem('opsia.audioDenoise', on ? '1' : '0')
    set({ audioDenoise: on })
  },
  audioDenoiseNotches: (() => {
    try {
      const a = JSON.parse(localStorage.getItem('opsia.audioDenoiseNotches') || '[]')
      if (!Array.isArray(a)) return []
      // Migrate the pre-comb format (a bare number[] of freqs) to {f, q}.
      return a.map((x) => (typeof x === 'number' ? { f: x, q: 20 } : x)).filter((x) => x && Number.isFinite(x.f))
    } catch { return [] }
  })(),
  setAudioDenoiseNotches: (notches) => {
    localStorage.setItem('opsia.audioDenoiseNotches', JSON.stringify(notches))
    set({ audioDenoiseNotches: notches })
  },
  couplingOn: true,
  setCouplingOn: (on) => set({ couplingOn: on }),
  // Proximity and its ◑ are the session's (Session.feel), like the other Feel
  // dials : neutral at launch, undoable, New resets them.
  proximity: FEEL_NEUTRAL.proximity,
  setProximity: (v) => set({ proximity: v }),
  proximityAudio: FEEL_NEUTRAL.proximityAudio,
  setProximityAudio: (on) => set({ proximityAudio: on }),
  // Field macros (Slab 2c): each 0.5 = neutral deadzone. density (sparse↔dense),
  // gestureTexture (gesture↔texture motion character), coalesce (grain↔mass).
  // The Feel macros are the session's (FEEL_NEUTRAL, Session.feel) : neutral at launch.
  density: FEEL_NEUTRAL.density,
  setDensity: (v) => set({ density: v }),
  gestureTexture: FEEL_NEUTRAL.gestureTexture,
  setGestureTexture: (v) => set({ gestureTexture: v }),
  coalesce: FEEL_NEUTRAL.coalesce,
  setCoalesce: (v) => set({ coalesce: v }),
  // Temperament controls rest at 0 (off), not the 0.5 deadzone of the field macros.
  tonicity: FEEL_NEUTRAL.tonicity,
  setTonicity: (v) => set({ tonicity: v }),
  // Shutter + Superimposition are strobe-like performance effects : always start
  // at 0 on load (they never persist a lingering strobe across sessions/reloads).
  shutter: 0,
  setShutter: (v) => set({ shutter: v }),
  drift: FEEL_NEUTRAL.drift,
  setDrift: (v) => set({ drift: v }),
  // Flow ↔ Interruption is bipolar : rests at 0.5 (neutral).
  flow: FEEL_NEUTRAL.flow,
  setFlow: (v) => set({ flow: v }),
  superFlicker: 0,
  setSuperFlicker: (v) => set({ superFlicker: v }),
  markSignalEnabled: localStorage.getItem('opsia.markSignalEnabled') === '1',
  markSignalY: (() => { const v = lsNum('opsia.markSignalY'); return Number.isFinite(v) ? v : 0.5 })(),
  setMarkSignal: (partial) =>
    set((s) => {
      if (partial.enabled !== undefined) localStorage.setItem('opsia.markSignalEnabled', partial.enabled ? '1' : '0')
      if (partial.y !== undefined) localStorage.setItem('opsia.markSignalY', String(partial.y))
      return { markSignalEnabled: partial.enabled ?? s.markSignalEnabled, markSignalY: partial.y ?? s.markSignalY }
    }),
  worlds: startWorlds,
  world: startWorld.id,
  setWorld: (id) => {
    const s = get()
    const w = s.worlds.find((x) => x.id === id) ?? s.worlds[0]
    localStorage.setItem('opsia.world', w.id)
    // Applying a World biases the current composition (undoable), over the
    // MORPH time like a scene recall. The coupling lands at once (its mode is a
    // switch : morphed, every layer would hand over through a crossfade), so
    // only the mood and the film ease.
    const prev = s.worlds.find((x) => x.id === s.world)
    const composition = keep(s, applyWorldToComposition(s.composition, w, prev))
    beginSceneMorph(s.composition, composition, s.morphMs, performance.now(), { couplingFromTarget: true })
    set({ world: w.id, composition })
    // A routing that could not go in says so, wherever the World was picked
    // (here, the top bar, OSC, MIDI) : a full matrix never fails silently.
    const skip = worldRouteSkip(s.composition, w)
    if (skip) showToast(`World ${w.name} : audio routing skipped, ${skip}`, 'warn', 5200)
  },
  // The World amount is the session's (Session.worldAmount) : 1 at launch, New
  // and Generate, undoable. The engine reads it through setWorldAmountBase (a
  // subscription in App keeps them together).
  worldAmount: 1,
  setWorldAmount: (v) => {
    const a = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 1))
    setWorldAmountBase(a)
    set({ worldAmount: a })
  },
  resetWorld: (id) =>
    set((s) => {
      const o = BUILTIN_WORLDS.find((x) => x.id === id)
      if (!o) return {}
      const edited = s.worlds.find((w) => w.id === id)
      const worlds = s.worlds.map((w) => (w.id === id ? structuredClone(o) : w))
      saveUserWorlds(worlds)
      const fresh = worlds.find((w) => w.id === id)!
      // (through the gate, like any World : what you pinned stays)
      return s.world === id ? { worlds, composition: keep(s, applyWorldToComposition(s.composition, fresh, edited)) } : { worlds }
    }),
  saveWorldAsMine: (id) => {
    const s = get()
    const w = s.worlds.find((x) => x.id === id)
    const o = BUILTIN_WORLDS.find((x) => x.id === id)
    if (!w || !o) return id
    // A name of its own (OSC picks a World by name).
    const nw = cloneWorld(w, uniqueWorldName(s.worlds, `${w.name.replace(/ copy$/, '')} (mine)`))
    const worlds = [...s.worlds.map((x) => (x.id === id ? structuredClone(o) : x)), nw]
    saveUserWorlds(worlds)
    if (s.world !== id) {
      set({ worlds })
      return nw.id
    }
    // The active one : the copy takes its place as it is (nothing re-applied, so
    // the picture stays where it is) and the built-in goes back as it ships.
    localStorage.setItem('opsia.world', nw.id)
    set({ worlds, world: nw.id })
    return nw.id
  },
  takeWorldFromComposition: (id) => {
    const s = get()
    const w = s.worlds.find((x) => x.id === id)
    if (!w) return id
    const got = worldFromComposition(s.composition)
    // (through the same check as any World : a session can carry odd values)
    if (w.builtin) {
      const taken = { ...cloneWorld(w, uniqueWorldName(s.worlds, `${w.name} (taken)`)), ...got }
      const nw = sanitizeWorld(taken) ?? taken
      const worlds = [...s.worlds, nw]
      saveUserWorlds(worlds)
      set({ worlds })
      return nw.id
    }
    const worlds = s.worlds.map((x) => (x.id === id ? sanitizeWorld({ ...x, ...got }) ?? x : x))
    saveUserWorlds(worlds)
    set({ worlds })
    return id
  },
  addWorld: (fromId) => {
    const s = get()
    const src = s.worlds.find((x) => x.id === (fromId ?? s.world)) ?? BUILTIN_WORLDS[0]
    const nw = cloneWorld(src, uniqueWorldName(s.worlds, `${src.name} copy`))
    const worlds = [...s.worlds, nw]
    saveUserWorlds(worlds)
    set({ worlds })
    return nw.id
  },
  updateWorld: (id, partial) =>
    set((s) => {
      const before = s.worlds.find((w) => w.id === id)
      if (!before) return {}
      // Whatever the edit, the World stays one the page and the picture can use.
      const edited = sanitizeWorld({ ...before, ...partial, id, builtin: before.builtin }) ?? before
      const worlds = s.worlds.map((w) => (w.id === id ? edited : w))
      saveUserWorlds(worlds)
      // If the edited world is the active one, re-apply it live : what it sets
      // (a new name or description changes nothing on screen).
      const sets = (['coupling', 'context', 'finalizer', 'autoMod', 'layers'] as const).some((k) => k in partial)
      return s.world === id && sets
        ? { worlds, composition: keep(s, applyWorldToComposition(s.composition, edited, before)) } // (what you pinned stays)
        : { worlds }
    }),
  deleteWorld: (id) =>
    set((s) => {
      const w = s.worlds.find((x) => x.id === id)
      if (!w || w.builtin) return {} // built-ins can't be deleted
      const worlds = s.worlds.filter((x) => x.id !== id)
      saveUserWorlds(worlds)
      if (s.world !== id) return { worlds }
      // Deleting the ACTIVE world → fall back to Synthetic and apply it so the
      // composition matches the selector (else it'd keep the deleted bias).
      localStorage.setItem('opsia.world', 'synthetic')
      const syn = worlds.find((x) => x.id === 'synthetic') ?? worlds[0]
      return { worlds, world: 'synthetic', composition: keep(s, applyWorldToComposition(s.composition, syn, w)) }
    }),
  renameWorld: (id, name) => get().updateWorld(id, { name }),
  worldPageOpen: false,
  setWorldPageOpen: (on) => set({ worldPageOpen: on }),
  ndi: loadNdi(),
  setNdi: (patch) =>
    set((s) => {
      const ndi = sanitizeNdiConfig({ ...s.ndi, ...patch })
      try { localStorage.setItem('opsia.ndi', JSON.stringify(ndi)) } catch { /* quota */ }
      return { ndi, ndiActive: ndi.enabled }
    }),
  ndiStatus: idleNdiStatus(),
  setNdiStatus: (ndiStatus) => set({ ndiStatus }),
  ndiActive: loadNdi().enabled,
  shareActive: false,
  shareRoute: { local: false, topDown: false },
  setShareActive: (on, route) => set({ shareActive: on, shareRoute: on && route ? route : { local: false, topDown: false } }),
  lightRig: loadRig(),
  setLightRig: (patch) => set((s) => ({ lightRig: persistRig(sanitizeRig({ ...s.lightRig, ...patch })) })),
  addLightFixture: (kind) => {
    if (get().lightRig.fixtures.length >= 256) return get().lightSel ?? ''
    const f = newFixture(get().lightRig, kind)
    set((s) => ({ lightRig: persistRig({ ...s.lightRig, fixtures: [...s.lightRig.fixtures, f] }), lightSel: f.id, lightPicked: [f.id] }))
    return f.id
  },
  updateLightFixtures: (list) =>
    set((s) => {
      const by = new Map(list)
      return { lightRig: persistRig({ ...s.lightRig, fixtures: s.lightRig.fixtures.map((f) => (by.has(f.id) ? sanitizeFixture({ ...f, ...by.get(f.id), id: f.id }) : f)) }) }
    }),
  setLightKind: (id, kind) =>
    set((s) => ({ lightRig: persistRig({ ...s.lightRig, fixtures: s.lightRig.fixtures.map((f) => (f.id === id ? sanitizeFixture({ ...f, ...kindPatch(f, kind), id: f.id }) : f)) }) })),
  lightSetups: loadSetups(),
  lightSetupName: loadSetupName(),
  currentLightSetup: (name) => ({ name: (name ?? get().lightSetupName) || 'Setup', rig: get().lightRig, lights: get().lightsSession }),
  saveLightSetup: (name) =>
    set((s) => {
      const n = name.trim().slice(0, 60) || 'Setup'
      const entry: LightSetup = { name: n, rig: s.lightRig, lights: s.lightsSession }
      return { lightSetups: persistSetups([...s.lightSetups.filter((x) => x.name !== n), entry].slice(-64)), lightSetupName: persistSetupName(n) }
    }),
  loadLightSetup: (name) => {
    const st = get().lightSetups.find((x) => x.name === name)
    if (st) get().applyLightSetup(st)
  },
  deleteLightSetup: (name) => set((s) => ({ lightSetups: persistSetups(s.lightSetups.filter((x) => x.name !== name)), lightSetupName: s.lightSetupName === name ? persistSetupName('') : s.lightSetupName })),
  applyLightSetup: (setup) =>
    set((s) => {
      const next = readSetup(setup, setup.name)
      if (!next) return s
      // the one it replaces is kept first, under its name (or as "before <name>")
      let list = s.lightSetups
      if (s.lightRig.fixtures.length && s.lightSetupName !== next.name) {
        const keep = s.lightSetupName || `before ${next.name}`
        list = [...list.filter((x) => x.name !== keep), { name: keep, rig: s.lightRig, lights: s.lightsSession }]
      }
      list = persistSetups([...list.filter((x) => x.name !== next.name), next].slice(-64))
      return {
        lightSetups: list,
        lightSetupName: persistSetupName(next.name),
        lightRig: persistRig(next.rig),
        lightsSession: next.lights,
        lightSel: null, lightPicked: [], lightCue: null, lightCueRun: false, lightFadeSec: null, lightTest: null, lightIdentify: null,
        lightFadeEpoch: s.lightFadeEpoch + 1
      }
    }),
  updateLightFixture: (id, patch) =>
    set((s) => ({
      lightRig: persistRig({
        ...s.lightRig,
        fixtures: s.lightRig.fixtures.map((f) => (f.id === id ? sanitizeFixture({ ...f, ...patch, id: f.id }) : f))
      })
    })),
  removeLightFixture: (id) =>
    set((s) => {
      const looks = { ...s.lightsSession.looks }
      delete looks[id]
      // its modulation goes with it (a row left aimed at nothing eats the cap)
      const gone = (t: ModTarget): boolean => t.kind === 'light' && t.fixture === id
      const modMatrix = s.composition.modMatrix.filter((a) => !gone(a.target))
      const metaKnobs = s.composition.metaKnobs.map((k) => (k.destinations.some(gone) ? { ...k, destinations: k.destinations.filter((d) => !gone(d)) } : k))
      const pruned = modMatrix.length !== s.composition.modMatrix.length || metaKnobs.some((k, i) => k !== s.composition.metaKnobs[i])
      return {
        composition: pruned ? { ...s.composition, modMatrix, metaKnobs } : s.composition,
        lightRig: persistRig({
          ...s.lightRig,
          fixtures: s.lightRig.fixtures.filter((f) => f.id !== id),
          groups: s.lightRig.groups.map((g) => (g.members.includes(id) ? { ...g, members: g.members.filter((m) => m !== id) } : g))
        }),
        lightsSession: { ...s.lightsSession, looks },
        lightSel: s.lightSel === id ? null : s.lightSel,
        lightPicked: s.lightPicked.filter((x) => x !== id)
      }
    }),
  duplicateLightFixture: (id) => {
    const s = get()
    const f = s.lightRig.fixtures.find((x) => x.id === id)
    if (!f) return null
    const d = duplicate(s.lightRig, f)
    const look = s.lightsSession.looks[id]
    set({
      lightRig: persistRig({ ...s.lightRig, fixtures: [...s.lightRig.fixtures, d] }),
      lightsSession: look ? { ...s.lightsSession, looks: { ...s.lightsSession.looks, [d.id]: look } } : s.lightsSession,
      lightSel: d.id,
      lightPicked: [d.id]
    })
    return d.id
  },
  addLightOutput: (kind) => {
    const o = newOutput(get().lightRig, kind)
    set((s) => ({
      lightRig: persistRig({
        ...s.lightRig,
        outputs: [...s.lightRig.outputs, o],
        // the first output : the fixtures waiting for one are patched to it
        fixtures: s.lightRig.outputs.length ? s.lightRig.fixtures : s.lightRig.fixtures.map((f) => (f.out ? f : { ...f, out: o.id }))
      })
    }))
    return o.id
  },
  updateLightOutput: (id, patch) =>
    set((s) => ({
      lightRig: persistRig({ ...s.lightRig, outputs: s.lightRig.outputs.map((o) => (o.id === id ? sanitizeOutput({ ...o, ...patch, id: o.id }) : o)) })
    })),
  removeLightOutput: (id) =>
    set((s) => ({
      lightRig: persistRig({
        ...s.lightRig,
        outputs: s.lightRig.outputs.filter((o) => o.id !== id),
        fixtures: s.lightRig.fixtures.map((f) => (f.out === id ? { ...f, out: '' } : f))
      })
    })),
  lightsSession: { ...LIGHTS_SESSION_DEFAULT },
  setLightLook: (id, patch) => get().setLightLooks([id], patch),
  setLightLooks: (ids, patch) =>
    set((s) => {
      const looks = { ...s.lightsSession.looks }
      for (const id of ids) {
        const cur = looks[id] ?? LIGHT_LOOK_DEFAULT
        looks[id] = sanitizeLook({ ...cur, ...patch, gradient: patch.gradient ? { ...cur.gradient, ...patch.gradient } : cur.gradient })
      }
      return { lightsSession: { ...s.lightsSession, looks } }
    }),
  setLightTune: (id, patch) =>
    set((s) => {
      const f = s.lightRig.fixtures.find((x) => x.id === id)
      if (!f) return s
      if (s.lightRig.tuneScope === 'look') {
        const cur = s.lightsSession.tunes?.[id] ?? f.tune
        return { lightsSession: { ...s.lightsSession, tunes: { ...(s.lightsSession.tunes ?? {}), [id]: sanitizeTune({ ...cur, ...patch }) } } }
      }
      return {
        lightRig: persistRig({ ...s.lightRig, fixtures: s.lightRig.fixtures.map((x) => (x.id === id ? { ...x, tune: sanitizeTune({ ...x.tune, ...patch }) } : x)) })
      }
    }),
  setLightsMaster: (patch) => set((s) => ({ lightsSession: { ...s.lightsSession, master: sanitizeLightsMaster({ ...s.lightsSession.master, ...patch }) } })),
  saveLightScene: () =>
    set((s) => {
      const L = s.lightsSession
      // (an id of its own even when several are saved in one millisecond : a script, OSC)
      let sid = `ls${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`
      while (L.scenes.some((x) => x.id === sid)) sid += 'x'
      const scene = {
        id: sid,
        name: `Cue ${L.scenes.length + 1}`,
        looks: { ...L.looks, ...Object.fromEntries(s.lightRig.fixtures.map((f) => [f.id, L.looks[f.id] ?? LIGHT_LOOK_DEFAULT])) },
        // (every master the console shows, every group's grade and, when the tuning
        // travels with the look, every light's : a neutral one comes back neutral)
        master: { brightness: L.master.brightness, speed: L.master.speed, gain: L.master.gain, saturation: L.master.saturation, contrast: L.master.contrast },
        groups: { ...(L.groups ?? {}), ...Object.fromEntries(s.lightRig.groups.map((g) => [g.id, L.groups?.[g.id] ?? 1])) },
        groupTunes: { ...(L.groupTunes ?? {}), ...Object.fromEntries(s.lightRig.groups.map((g) => [g.id, L.groupTunes?.[g.id] ?? GROUP_TUNE_DEFAULT])) },
        ...(s.lightRig.tuneScope === 'look' ? { tunes: { ...(L.tunes ?? {}), ...Object.fromEntries(s.lightRig.fixtures.map((f) => [f.id, L.tunes?.[f.id] ?? f.tune])) } } : {})
      }
      return { lightsSession: { ...L, scenes: [...L.scenes, scene] } }
    }),
  recallLightScene: (id) =>
    set((s) => {
      const L = s.lightsSession
      const sc = L.scenes.find((x) => x.id === id)
      if (!sc) return s
      return {
        lightsSession: {
          ...L,
          // (a fixture the scene does not know keeps its look)
          looks: { ...L.looks, ...sc.looks },
          master: sc.master ? { ...L.master, ...sc.master } : L.master,
          ...(sc.groups ? { groups: { ...(L.groups ?? {}), ...sc.groups } } : {}),
          ...(sc.groupTunes ? { groupTunes: { ...(L.groupTunes ?? {}), ...sc.groupTunes } } : {}),
          ...(sc.tunes && s.lightRig.tuneScope === 'look' ? { tunes: { ...(L.tunes ?? {}), ...sc.tunes } } : {})
        },
        lightFadeEpoch: s.lightFadeEpoch + 1,
        lightFadeSec: sc.fade ?? null,
        lightCue: sc.id,
        lightCueAt: performance.now()
      }
    }),
  renameLightScene: (id, name) =>
    set((s) => ({ lightsSession: { ...s.lightsSession, scenes: s.lightsSession.scenes.map((x) => (x.id === id ? { ...x, name: name.slice(0, 40) || x.name } : x)) } })),
  deleteLightScene: (id) => {
    const s = get()
    const at = s.lightsSession.scenes.findIndex((x) => x.id === id)
    const inPlay = s.lightCue === id
    set((q) => ({ lightsSession: { ...q.lightsSession, scenes: q.lightsSession.scenes.filter((x) => x.id !== id) }, lightCue: q.lightCue === id ? null : q.lightCue }))
    // (the cue in play deleted while they follow on : the one after it goes, or
    // following stops when nothing is left to follow)
    if (inPlay && s.lightCueRun) {
      const list = get().lightsSession.scenes
      if (list.length && list.some((c) => (c.follow ?? 0) > 0)) get().recallLightScene(list[Math.max(0, at) % list.length].id)
      else set({ lightCueRun: false })
    }
  },
  applyLightShow: (id, ids) =>
    set((s) => {
      const layers = s.composition.layers.map((l, i) => ((l.sourceA.shaderId || l.sourceA.kind !== 'none' || l.sourceB) && !l.mute ? i : -1)).filter((i) => i >= 0)
      // (to some : the selection, its patterns laid over those lights alone)
      const on = ids && ids.length ? s.lightRig.fixtures.filter((f) => ids.includes(f.id)) : s.lightRig.fixtures
      const looks = showLooks(id, on, s.lightsSession.looks, layers)
      if (!looks) return s
      return { lightsSession: { ...s.lightsSession, looks }, lightFadeEpoch: s.lightFadeEpoch + 1, lightFadeSec: null }
    }),
  lightFadeEpoch: 0,
  lightsBlack: false,
  setLightsBlack: (on) => set({ lightsBlack: on }),
  lightsPageOpen: false,
  // (closing it ends the test and an identify : they have no off switch elsewhere)
  setLightsPageOpen: (on) => set(on ? { lightsPageOpen: true } : { lightsPageOpen: false, lightTest: null, lightIdentify: null }),
  lightSel: null,
  setLightSel: (id) => set({ lightSel: id, lightPicked: id ? [id] : [] }),
  lightPicked: [],
  lightCue: null,
  lightCueAt: 0,
  lightCueRun: false,
  lightFadeSec: null,
  goLightCue: (dir) => {
    const s = get()
    const list = s.lightsSession.scenes
    if (!list.length) return
    const cur = list.findIndex((x) => x.id === s.lightCue)
    const next = cur < 0 ? (dir > 0 ? 0 : list.length - 1) : (cur + dir + list.length) % list.length
    s.recallLightScene(list[next].id)
  },
  setLightCueRun: (on) => {
    if (on === get().lightCueRun) return
    // (nothing to follow : no cue hands over by itself)
    if (on && !get().lightsSession.scenes.some((c) => (c.follow ?? 0) > 0)) return
    // (the cue in now counts its follow time from here, not from when it came in)
    set({ lightCueRun: on, ...(on ? { lightCueAt: performance.now() } : {}) })
    // (playing from nothing : the first cue goes)
    if (on && !get().lightsSession.scenes.some((x) => x.id === get().lightCue)) get().goLightCue(1)
  },
  updateLightScene: (id, patch) =>
    set((s) => ({
      lightsSession: {
        ...s.lightsSession,
        scenes: s.lightsSession.scenes.map((x) => {
          if (x.id !== id) return x
          const n = { ...x }
          if (patch.fade !== undefined) { if (patch.fade === null) delete n.fade; else n.fade = Math.max(0, Math.min(60, patch.fade)) }
          if (patch.follow !== undefined) n.follow = Math.max(0, Math.min(3600, patch.follow))
          if (patch.link !== undefined) { if (!patch.link) delete n.link; else n.link = patch.link }
          return n
        })
      }
    })),
  lightTest: null,
  setLightTest: (on) => set({ lightTest: on ? performance.now() : null }),
  autoAddressLights: (out) =>
    set((s) => {
      const done = new Map(addressedInOrder(s.lightRig, out).map((f) => [f.id, f]))
      return { lightRig: persistRig({ ...s.lightRig, fixtures: s.lightRig.fixtures.map((f) => done.get(f.id) ?? f) }) }
    }),
  addLightsFromLine: (out, devs) =>
    set((s) => ({ lightRig: persistRig(sanitizeRig(lightsFromLine(s.lightRig, out, devs.map((d) => ({ ...d, profile: sanitizeProfile(d.profile) }))))), lightSel: null, lightPicked: [] })),
  addLightChain: (profile, n) =>
    set((s) => ({ lightRig: persistRig(sanitizeRig(chainOf(s.lightRig, sanitizeProfile(profile), n))), lightSel: null, lightPicked: [] })),
  addLightRow: (id, n, dir) =>
    set((s) => {
      const f = s.lightRig.fixtures.find((x) => x.id === id)
      if (!f) return s
      const row = rowOf(s.lightRig, f, n, dir)
      const byId = new Map(row.map((x) => [x.id, x]))
      const fixtures = [...s.lightRig.fixtures.map((x) => byId.get(x.id) ?? x), ...row.filter((x) => !s.lightRig.fixtures.some((q) => q.id === x.id))]
      const look = s.lightsSession.looks[id]
      const looks = { ...s.lightsSession.looks }
      if (look) for (const x of row) looks[x.id] = look
      return { lightRig: persistRig({ ...s.lightRig, fixtures }), lightsSession: { ...s.lightsSession, looks }, lightPicked: row.map((x) => x.id), lightSel: id }
    }),
  toggleLightPick: (id) =>
    set((s) => {
      if (s.lightPicked.includes(id)) {
        const picked = s.lightPicked.filter((x) => x !== id)
        return { lightPicked: picked, lightSel: s.lightSel === id ? picked[picked.length - 1] ?? null : s.lightSel }
      }
      return { lightPicked: [...s.lightPicked, id], lightSel: id }
    }),
  setLightPicked: (ids) => set((s) => {
    const live = ids.filter((id) => s.lightRig.fixtures.some((f) => f.id === id))
    return { lightPicked: live, lightSel: live.includes(s.lightSel ?? '') ? s.lightSel : live[0] ?? null }
  }),
  addLightGroup: (members, name) => {
    const id = `g${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`
    set((s) => ({
      lightRig: persistRig({
        ...s.lightRig,
        groups: [...s.lightRig.groups, { id, name: (name || `Group ${s.lightRig.groups.length + 1}`).slice(0, 40), members: members.filter((m) => s.lightRig.fixtures.some((f) => f.id === m)) }]
      })
    }))
    return id
  },
  updateLightGroup: (id, patch) =>
    set((s) => ({
      lightRig: persistRig({
        ...s.lightRig,
        groups: s.lightRig.groups.map((g) => (g.id === id ? { ...g, ...(patch.name !== undefined ? { name: patch.name.slice(0, 40) || g.name } : {}), ...(patch.members ? { members: patch.members.filter((m) => s.lightRig.fixtures.some((f) => f.id === m)) } : {}) } : g))
      })
    })),
  removeLightGroup: (id) =>
    set((s) => {
      // its fader's modulation goes with it
      const gone = (t: ModTarget): boolean => t.kind === 'light' && t.fixture === GROUP_PREFIX + id
      const modMatrix = s.composition.modMatrix.filter((a) => !gone(a.target))
      const metaKnobs = s.composition.metaKnobs.map((k) => (k.destinations.some(gone) ? { ...k, destinations: k.destinations.filter((d) => !gone(d)) } : k))
      const groups = { ...(s.lightsSession.groups ?? {}) }
      delete groups[id]
      const pruned = modMatrix.length !== s.composition.modMatrix.length || metaKnobs.some((k, i) => k !== s.composition.metaKnobs[i])
      return {
        composition: pruned ? { ...s.composition, modMatrix, metaKnobs } : s.composition,
        lightRig: persistRig({ ...s.lightRig, groups: s.lightRig.groups.filter((g) => g.id !== id) }),
        lightsSession: { ...s.lightsSession, groups }
      }
    }),
  setLightGroupLevel: (id, v) =>
    set((s) => ({ lightsSession: { ...s.lightsSession, groups: { ...(s.lightsSession.groups ?? {}), [id]: Math.max(0, Math.min(1, Number.isFinite(v) ? v : 1)) } } })),
  setLightGroupTune: (id, patch) =>
    set((s) => ({ lightsSession: { ...s.lightsSession, groupTunes: { ...(s.lightsSession.groupTunes ?? {}), [id]: sanitizeGroupTune({ ...(s.lightsSession.groupTunes?.[id] ?? {}), ...patch }) } } })),
  setLightTunes: (ids, patch) => {
    for (const id of ids) get().setLightTune(id, patch)
  },
  applyLightProfile: (ids, profile) =>
    set((s) => {
      const p = sanitizeProfile(profile)
      const fixtures = s.lightRig.fixtures.map((f) => (ids.includes(f.id) ? withProfile(f, p) : f))
      return { lightRig: persistRig({ ...s.lightRig, fixtures }) }
    }),
  addLightProfiles: (list) =>
    set((s) => {
      const add = list.map((p, i) => sanitizeProfile(p, i))
      const keep = s.lightRig.profiles.filter((p) => !add.some((a) => a.id === p.id))
      return { lightRig: persistRig({ ...s.lightRig, profiles: [...keep, ...add].slice(-128) }) }
    }),
  // (the lights that had it keep their channels, as their own)
  removeLightProfile: (id) => set((s) => ({ lightRig: persistRig({ ...s.lightRig, profiles: s.lightRig.profiles.filter((p) => p.id !== id), fixtures: s.lightRig.fixtures.map((f) => (f.profile === id ? { ...f, profile: '' } : f)) }) })),
  lightIdentify: null,
  identifyLight: (id) => set({ lightIdentify: id }),
  bodyControl: (() => {
    const def: BodyControlConfig = {
      enabled: false, deviceId: null, hands: true, pose: true, face: false, silhouette: false, flow: false, mirror: true, hiRes: false,
      sensitivity: 0.5, gestureSensitivity: {}, holdMs: 1200, oscOut: false,
      // Actions are shared trigger ids (engine/midi.ts). Face + hold gestures
      // default to unbound : blink / brow move involuntarily, and holds are
      // deliberate, so the performer opts each in.
      gestures: {
        pinchLeft: 'scene:prev', pinchRight: 'scene:next', clap: 'fire:randomize', cross: 'fire:flush',
        handsUp: 'fire:freeze', leanLeft: 'none', leanRight: 'none', crouch: 'none', jump: 'none',
        armsCross: 'none', tPose: 'none', raiseLeft: 'none', raiseRight: 'none',
        mouthPop: 'none', browRaise: 'none', winkLeft: 'none', winkRight: 'none',
        smile: 'none', frown: 'none', browFurrow: 'none', squint: 'none', cheekPuff: 'none', kiss: 'none',
        jawLeft: 'none', jawRight: 'none', mouthLeft: 'none', mouthRight: 'none', tongueOut: 'none', blinkBoth: 'none',
        headLeft: 'none', headRight: 'none', headUp: 'none', headDown: 'none', tiltLeft: 'none', tiltRight: 'none',
        holdHandsUp: 'none', holdPinchLeft: 'none', holdPinchRight: 'none', holdArmsWide: 'none', holdMouthOpen: 'none'
      },
      rules: []
    }
    // Migrate the pre-unification action names (before gestures shared the MIDI
    // trigger vocabulary) so an existing config keeps working.
    const LEGACY: Record<string, string> = {
      scenePrev: 'scene:prev', sceneNext: 'scene:next', randomize: 'fire:randomize', panic: 'fire:flush', freeze: 'fire:freeze'
    }
    try {
      const saved = JSON.parse(localStorage.getItem('opsia.bodyControl') || '{}')
      const savedGestures: Record<string, string> = saved.gestures || {}
      const migrated: Record<string, string> = {}
      for (const k in savedGestures) migrated[k] = LEGACY[savedGestures[k]] ?? savedGestures[k]
      // enabled is never restored : a camera must be re-armed each launch (opt-in),
      // so the app never grabs the webcam on its own at boot.
      return {
        ...def, ...saved, enabled: false,
        gestures: { ...def.gestures, ...migrated },
        rules: Array.isArray(saved.rules) ? saved.rules : []
      }
    } catch { return def }
  })(),
  setBodyControl: (partial) =>
    set((s) => {
      const bodyControl = { ...s.bodyControl, ...partial }
      localStorage.setItem('opsia.bodyControl', JSON.stringify(bodyControl))
      // a deleted rule takes this computer's MIDI and OSC mappings with it
      const midiMap = partial.rules ? dropRuleBindings(s.midiMap, bodyControl.rules) : s.midiMap
      const oscMap = partial.rules ? dropRuleBindings(s.oscMap, bodyControl.rules, 'opsia.oscMap') : s.oscMap
      // pushed to the tracker by an App effect watching it
      return {
        bodyControl,
        ...(midiMap === s.midiMap ? {} : { midiMap }),
        ...(oscMap === s.oscMap ? {} : { oscMap })
      }
    }),
  setBodyRuleActive: (id, on, source) => {
    const rules = get().bodyControl.rules
    const r = rules.find((x) => x.id === id)
    if (!r) return
    const next = on === 'toggle' ? !r.enabled : on
    // (a knob held above half keeps sending : no write when nothing changes)
    if (next === r.enabled) return
    bodyRuleChanges.set(id, { on: next, source, at: performance.now() })
    get().setBodyControl({ rules: rules.map((x) => (x.id === id ? { ...x, enabled: next } : x)) })
  },
  bodyPageOpen: false,
  setBodyPageOpen: (on) => {
    // Already open in its window : bring that window up instead.
    if (on && get().bodyPageOpen && get().bodyPageWindow) void window.api.pageWindowFocus(BODY_PAGE_FRAME).catch(() => {})
    // closed (in the app or its window) : the next time, it opens in the app
    set(on ? { bodyPageOpen: true } : { bodyPageOpen: false, bodyPageWindow: false })
  },
  bodyPageWindow: false,
  setBodyPageWindow: (on) => set({ bodyPageWindow: on }),
  resolume: loadResolume(),
  dataflou: loadDataflou(),
  setDataflou: (patch) =>
    set((s) => {
      const dataflou = { ...s.dataflou, ...patch }
      try {
        localStorage.setItem('opsia.dataflou', JSON.stringify({ ...dataflou, v: 3 }))
      } catch {
        /* a full quota must never break an edit */
      }
      return { dataflou }
    }),
  dome: loadDome(),
  setDome: (patch) => {
    const was = get().dome.enabled
    // Turning the dome off puts its alignment grid away : the next time it is
    // on, the grid is off until you ask for it.
    const off = patch.enabled === false && was
    set((s) => ({ dome: persistDome(sanitizeDome({ ...s.dome, ...patch, ...(off ? { grid: false } : {}) })) }))
    const on = get().dome.enabled
    // the Satosphère square (if armed) comes with the dome and goes with it
    if (on && !was) enterDomeSquare(get(), set)
    else if (!on && was) leaveDomeSquare(get(), set)
    // Flash safety : a flash fills the whole field of view on a dome. Left at its
    // default (mild), it tightens to strong while the dome is on and gives mild
    // back when the dome goes off; a level set by hand (any other, or one picked
    // while the dome is on) stays yours.
    const fs = get()
    if (on && !was && Math.abs(fs.strobeSafe - STROBE_SAFE_DEFAULT) < 0.005) {
      set({ strobeSafe: STROBE_SAFE_DOME, strobeSafeDomeBack: fs.strobeSafe })
    } else if (!on && was && fs.strobeSafeDomeBack !== null) {
      set({ strobeSafe: fs.strobeSafeDomeBack, strobeSafeDomeBack: null })
    }
  },
  outXform: OUT_IDENTITY,
  setOutXform: (patch) => set((s) => ({ outXform: sanitizeOutXform({ ...s.outXform, ...patch }) })),
  outXformReset: 0,
  // (the slide and glide stay : with a slide, the frame travels home)
  resetOutXform: () => set((s) => ({ outXform: { ...OUT_IDENTITY, slide: s.outXform.slide, glide: s.outXform.glide }, outXformReset: s.outXformReset + 1 })),
  space: loadSpace(),
  // (a refused host, from OSC or the page, leaves the one before : it fell back
  // to the default and the positions went to this computer)
  setSpace: (patch) =>
    set((s) => ({
      space: persistSpace(sanitizeSpaceConfig({ ...s.space, ...patch, ...('host' in patch && !validSpaceHost(patch.host) ? { host: s.space.host } : {}) }))
    })),
  setSpaceVoice: (voice, patch) =>
    set((s) => ({
      space: persistSpace(sanitizeSpaceConfig({ ...s.space, voices: { ...s.space.voices, [voice]: { ...s.space.voices[voice], ...patch } } }))
    })),
  setDomeSim: (patch) => set((s) => ({ dome: persistDome(sanitizeDome({ ...s.dome, sim: { ...s.dome.sim, ...patch } })) })),
  domeView: '3d',
  setDomeView: (domeView) => set({ domeView }),
  domeViewWindow: false,
  setDomeViewWindow: (on) => set({ domeViewWindow: on }),
  previewDome: (() => { try { return localStorage.getItem('opsia.previewDome') === '1' } catch { return false } })(),
  setPreviewDome: (on) => {
    try { localStorage.setItem('opsia.previewDome', on ? '1' : '0') } catch { /* private storage : this run only */ }
    set({ previewDome: on })
  },
  resolumePageOpen: false,
  setResolumePageOpen: (on) => set({ resolumePageOpen: on }),
  setResolume: (patch) =>
    set((s) => {
      // While locked only the transport-ish fields may change.
      if (s.resolume.locked && Object.keys(patch).some((k) => !RESO_LOCK_FREE.has(k))) return s
      return { resolume: persistResolume({ ...s.resolume, ...patch }) }
    }),
  resoLoadSession: (session) =>
    set((s) => {
      const r = s.resolume
      if (r.locked) return s
      // Keep hand-added / learned columns, and any column whose address the new
      // composition still has (so its connections and shaping survive a reload).
      const byAddr = new Map(r.outputs.map((o) => [o.address, o]))
      const fresh: ResoOutput[] = resoCatalogue(session).map((o) => byAddr.get(o.address) ?? { ...o, id: uid() })
      const known = new Set(fresh.map((o) => o.address))
      const kept = r.outputs.filter((o) => !known.has(o.address) && (o.group === 'Learned' || o.group === 'Custom'))
      const outputs = [...fresh, ...kept]
      const ids = new Set(outputs.map((o) => o.id))
      const inputs = r.inputs.length ? r.inputs : RESO_DEFAULT_ROWS().map(freshInput)
      // A big set folds everything but the composition, selected clip and any
      // group that already carries a connection, so the matrix opens readable.
      const busy = new Set(r.cells.map((c) => outputs.find((o) => o.id === c.o)?.group).filter(Boolean) as string[])
      const groups = [...new Set(outputs.map((o) => o.group))]
      const folded = groups.filter((g) => g !== 'Composition' && g !== 'Selected clip' && !busy.has(g))
      return {
        resolume: persistResolume({
          ...r,
          session,
          outputs,
          inputs,
          folded,
          cells: r.cells.filter((c) => ids.has(c.o)),
          snapshots: r.snapshots.map((sn) => (sn ? sn.filter((c) => ids.has(c.o)) : sn))
        })
      }
    }),
  resoRandomize: () => {
    const r = get().resolume
    if (r.locked || !r.inputs.length) return -1
    // A dice wires continuous controls and switches only : never a trigger (it
    // would launch clips and columns at random) nor the composition master (it
    // would black the whole output out). The unfolded groups first : the pins
    // land where you can see them.
    const ok = r.outputs.filter((o) => o.kind !== 'trigger' && o.address !== '/composition/master')
    const open = ok.filter((o) => !r.folded.includes(o.group))
    const pool = open.length ? open : ok
    if (!pool.length) return -1
    const cells: typeof r.cells = []
    for (const inp of r.inputs) {
      const n = Math.random() < 0.35 ? 0 : Math.random() < 0.7 ? 1 : 2
      const used = new Set<string>()
      for (let k = 0; k < n && used.size < pool.length; k++) {
        const o = pool[Math.floor(Math.random() * pool.length)]
        if (used.has(o.id)) continue
        used.add(o.id)
        cells.push({ i: inp.id, o: o.id, amount: Math.round((0.4 + Math.random() * 0.6) * 100) / 100 })
      }
    }
    set({ resolume: persistResolume({ ...r, cells }) })
    return cells.length
  },
  resoToggleCell: (i, o) =>
    set((s) => {
      const r = s.resolume
      if (r.locked) return s
      const has = r.cells.some((c) => c.i === i && c.o === o)
      const cells = has ? r.cells.filter((c) => !(c.i === i && c.o === o)) : [...r.cells, { i, o, amount: 1 }]
      return { resolume: persistResolume({ ...r, cells }) }
    }),
  resoSetCellAmount: (i, o, amount) =>
    set((s) => {
      const r = s.resolume
      if (r.locked) return s
      const a = Math.max(0.05, Math.min(1, amount))
      return { resolume: persistResolume({ ...r, cells: r.cells.map((c) => (c.i === i && c.o === o ? { ...c, amount: a } : c)) }) }
    }),
  resoAddInput: (source) =>
    set((s) => {
      const r = s.resolume
      if (r.locked) return s
      return { resolume: persistResolume({ ...r, inputs: [...r.inputs, freshInput(source)] }) }
    }),
  resoRemoveInput: (id) =>
    set((s) => {
      const r = s.resolume
      if (r.locked) return s
      return {
        resolume: persistResolume({
          ...r,
          inputs: r.inputs.filter((x) => x.id !== id),
          cells: r.cells.filter((c) => c.i !== id),
          snapshots: r.snapshots.map((sn) => (sn ? sn.filter((c) => c.i !== id) : sn))
        })
      }
    }),
  resoUpdateInput: (id, patch) =>
    set((s) => {
      const r = s.resolume
      if (r.locked) return s
      return { resolume: persistResolume({ ...r, inputs: r.inputs.map((x) => (x.id === id ? { ...x, ...patch, id } : x)) }) }
    }),
  resoMoveInput: (id, dir) =>
    set((s) => {
      const r = s.resolume
      if (r.locked) return s
      const i = r.inputs.findIndex((x) => x.id === id)
      const j = i + dir
      if (i < 0 || j < 0 || j >= r.inputs.length) return s
      const inputs = [...r.inputs]
      ;[inputs[i], inputs[j]] = [inputs[j], inputs[i]]
      return { resolume: persistResolume({ ...r, inputs }) }
    }),
  resoAddOutput: (o) =>
    set((s) => {
      const r = s.resolume
      if (r.locked || r.outputs.some((x) => x.address === o.address)) return s
      return {
        resolume: persistResolume({ ...r, outputs: [...r.outputs, { ...o, id: uid() }], folded: r.folded.filter((g) => g !== o.group) })
      }
    }),
  resoRemoveOutput: (id) =>
    set((s) => {
      const r = s.resolume
      if (r.locked) return s
      return {
        resolume: persistResolume({
          ...r,
          outputs: r.outputs.filter((x) => x.id !== id),
          cells: r.cells.filter((c) => c.o !== id),
          snapshots: r.snapshots.map((sn) => (sn ? sn.filter((c) => c.o !== id) : sn))
        })
      }
    }),
  resoUpdateOutput: (id, patch) =>
    set((s) => {
      const r = s.resolume
      if (r.locked) return s
      return { resolume: persistResolume({ ...r, outputs: r.outputs.map((x) => (x.id === id ? { ...x, ...patch, id } : x)) }) }
    }),
  resoToggleFold: (group) =>
    set((s) => {
      const r = s.resolume
      const folded = r.folded.includes(group) ? r.folded.filter((g) => g !== group) : [...r.folded, group]
      return { resolume: persistResolume({ ...r, folded }) }
    }),
  resoClearCells: () =>
    set((s) => {
      const r = s.resolume
      if (r.locked) return s
      return { resolume: persistResolume({ ...r, cells: [] }) }
    }),
  resoSnapshot: (slot, store) =>
    set((s) => {
      const r = s.resolume
      if (slot < 0 || slot >= RESO_SNAPSHOTS) return s
      if (store) {
        if (r.locked) return s
        const snapshots = [...r.snapshots]
        snapshots[slot] = r.cells.map((c) => ({ ...c }))
        return { resolume: persistResolume({ ...r, snapshots }) }
      }
      const sn = r.snapshots[slot]
      if (!sn) return s
      return { resolume: persistResolume({ ...r, cells: sn.map((c) => ({ ...c })) }) }
    }),
  hiveOutActive: false,
  setHiveOutActive: (on) => set({ hiveOutActive: on }),
  hiveOutPort: lsNum('opsia.hiveOutPort') || 51842,
  setHiveOutPort: (p) => {
    localStorage.setItem('opsia.hiveOutPort', String(p))
    set({ hiveOutPort: p })
  },
  outputPageOpen: false,
  setOutputPageOpen: (on) => {
    // Already open in its window : bring that window up instead.
    if (on && get().outputPageOpen && get().outputPageWindow) void window.api.pageWindowFocus(OUTPUT_PAGE_FRAME).catch(() => {})
    // closed (in the app or its window) : the next time, it opens in the app
    set(on ? { outputPageOpen: true } : { outputPageOpen: false, outputPageWindow: false })
  },
  outputPageWindow: false,
  setOutputPageWindow: (on) => set({ outputPageWindow: on }),
  complexOut: loadSetup(),
  setComplexOut: (next) => {
    const cur = get().complexOut
    const s = typeof next === 'function' ? next(cur) : next
    if (s === cur) return
    if (!get().complexFromSession) saveSetup(s)
    set({ complexOut: s })
  },
  setComplexValue: (who, field, v) => get().setComplexOut((s) => cxSetValue(s, who, field, v)),
  complexLive: false,
  setComplexLive: (on) => {
    saveLive(on)
    set({ complexLive: on })
  },
  complexInSession: loadInSession(),
  setComplexInSession: (on) => {
    saveInSession(on)
    set({ complexInSession: on })
    if (!on && get().complexFromSession) set({ complexOut: loadSetup(), complexFromSession: false })
  },
  complexFromSession: false,
  complexPageOpen: false,
  setComplexPageOpen: (on) => {
    if (on && get().complexPageOpen) void window.api.pageWindowFocus(COMPLEX_PAGE_FRAME).catch(() => {})
    set(on ? { complexPageOpen: true } : { complexPageOpen: false, complexPageWindow: true })
  },
  complexPageWindow: true,
  setComplexPageWindow: (on) => set({ complexPageWindow: on }),

  // Global modulation mute (transient) : one click freezes every modulator's
  // output so all sliders revert to their base values. Not persisted — a live
  // "hold everything still" that the render loop honours (and mirrors to output).
  modBypass: false,
  toggleModBypass: () => set((s) => ({ modBypass: !s.modBypass })),
  metaXYPads: localStorage.getItem('opsia.metaXYPads') !== '0', // default on
  toggleMetaXYPads: () =>
    set((s) => {
      const v = !s.metaXYPads
      localStorage.setItem('opsia.metaXYPads', v ? '1' : '0')
      return { metaXYPads: v }
    }),
  macroBar: (() => { try { return localStorage.getItem('opsia.macroBar') === '1' } catch { return false } })(),
  setMacroBar: (on) =>
    set((s) => {
      try { localStorage.setItem('opsia.macroBar', on ? '1' : '0') } catch { /* private storage : this run only */ }
      // Shown means the knobs, not a folded title : showing the row unfolds it.
      if (!on || !s.collapsed['meta']) return { macroBar: on }
      const collapsed = { ...s.collapsed, meta: false }
      localStorage.setItem('opsia.collapsed', JSON.stringify(collapsed))
      return { macroBar: on, collapsed }
    }),

  // Internal render scale: multiplies the 1920×1080 base. <1 = lo-fi (coarser
  // everything, upscaled to the display); 1 = 1080p; 2 = 4K (3840×2160). The App
  // engine recreates the compositor at this resolution when it changes.
  renderScale: (() => {
    const n = lsNum('opsia.renderScale')
    return Number.isFinite(n) && n >= 0.1 && n <= 2 ? n : 1
  })(),
  setRenderScale: (v) => {
    const s = Math.max(0.1, Math.min(2, v))
    localStorage.setItem('opsia.renderScale', String(s))
    set({ renderScale: s })
  },
  compW: (() => {
    const n = lsNum('opsia.compW')
    return Number.isFinite(n) && n >= 320 && n <= 15360 ? n : 1920
  })(),
  compH: (() => {
    const n = lsNum('opsia.compH')
    return Number.isFinite(n) && n >= 240 && n <= 8640 ? n : 1080
  })(),
  setCompSize: (w, h) => {
    const cw = Math.max(320, Math.min(15360, Math.round(w)))
    const ch = Math.max(240, Math.min(8640, Math.round(h)))
    // A size picked while the dome is on is the one wanted there : the armed
    // square stands down (and gives nothing back when the dome goes off).
    const sq = loadDomeSquare()
    if (sq && get().dome.enabled && (cw !== sq.w || ch !== sq.h)) persistDomeSquare(null)
    localStorage.setItem('opsia.compW', String(cw))
    localStorage.setItem('opsia.compH', String(ch))
    set({ compW: cw, compH: ch })
  },
  squareCompForDome: (w, h) => {
    const cw = Math.max(320, Math.min(15360, Math.round(w)))
    const ch = Math.max(240, Math.min(8640, Math.round(h)))
    persistDomeSquare({ w: cw, h: ch, prev: loadDomeSquare()?.prev })
    if (get().dome.enabled) enterDomeSquare(get(), set)
  },
  // Flash safety : mild ON by default (0.35) : it barely touches normal content
  // (only >~17% full-field mean-luminance jumps get damped) but nets real strobes.
  strobeSafe: (() => {
    const n = lsNum('opsia.strobeSafe')
    return Number.isFinite(n) && n >= 0 && n <= 1 ? n : STROBE_SAFE_DEFAULT
  })(),
  setStrobeSafe: (v) => {
    const s = Math.max(0, Math.min(1, v))
    localStorage.setItem('opsia.strobeSafe', String(s))
    // by hand : the dome's tighter default (if in force) gives nothing back
    set({ strobeSafe: s, strobeSafeDomeBack: null })
  },
  strobeSafeDomeBack: null,
  sonifyPageOpen: false,
  setSonifyPageOpen: (on) => {
    // Already open in its window : bring that window up instead.
    if (on && get().sonifyPageOpen && get().sonifyPageWindow) void window.api.pageWindowFocus(SONIFY_PAGE_FRAME).catch(() => {})
    // closed (in the app or its window) : the next time, it opens in the app
    set(on ? { sonifyPageOpen: true } : { sonifyPageOpen: false, sonifyPageWindow: false })
  },
  sonifyPageWindow: false,
  setSonifyPageWindow: (on) => set({ sonifyPageWindow: on }),
  sourceEditorOpen: false,
  setSourceEditorOpen: (on) => set({ sourceEditorOpen: on }),
  userShaders: [],
  setUserShaders: (list) => set({ userShaders: [...list].sort((a, b) => a.name.localeCompare(b.name)) }),
  upsertUserShader: (info) =>
    set((s) => ({
      userShaders: [...s.userShaders.filter((u) => u.id !== info.id), info].sort((a, b) => a.name.localeCompare(b.name))
    })),
  removeUserShader: (id) => set((s) => ({ userShaders: s.userShaders.filter((u) => u.id !== id) })),
  recording: false,
  recordingSince: 0,
  setRecording: (on) => set({ recording: on, recordingSince: on ? performance.now() : 0 }),
  recordPrefs: loadRecordPrefs(),
  setRecordPrefs: (patch) =>
    set((st) => {
      const recordPrefs = { ...st.recordPrefs, ...patch }
      try { localStorage.setItem('opsia.record', JSON.stringify(recordPrefs)) } catch { /* quota */ }
      return { recordPrefs }
    }),
  sonify: (() => {
    try {
      const raw = localStorage.getItem('opsia.sonify')
      if (raw) return { ...defaultSoniConfig(), ...JSON.parse(raw), on: false } as SoniConfig
    } catch { /* fall through to defaults */ }
    return defaultSoniConfig()
  })(),
  setSonify: (next) => {
    // A preset / scene / session saved before a voice existed has no block for
    // it, and one saved before a field existed lacks that field : merge every
    // voice with its default, so the page and the engine never read a missing
    // voice or a missing field. The Collage once needed this on its own; with
    // Signal it is general, so the next voice needs nothing here. Arrays (the
    // taps, the mixer filters) are kept as saved : their own readers pad them.
    {
      const d = defaultSoniConfig()
      const filled = { ...d, ...next } as unknown as Record<string, unknown>
      const dd = d as unknown as Record<string, unknown>
      const nn = next as unknown as Record<string, unknown>
      for (const k of Object.keys(dd)) {
        const dv = dd[k]
        if (dv && typeof dv === 'object' && !Array.isArray(dv)) {
          const nv = nn[k]
          filled[k] = { ...(dv as object), ...(nv && typeof nv === 'object' ? (nv as object) : {}) }
        }
      }
      next = filled as unknown as SoniConfig
    }
    persistSonify(next)
    // (a dice timed to Morph feeds the engine its way there : audio/soniTween.ts;
    // any other change ends that tween, a start or a stop too : the tween's patch
    // would otherwise keep the on / off it was rolled with, a Sonify turned on
    // during a Morph left silent)
    if (!soniPushHeld()) cancelSonifyTween()
    // The engine starts asynchronously : read the state again once it has, so
    // an off that arrived meanwhile (a double tap, a momentary OSC button) stops
    // it instead of leaving it running under a page that says "sound off".
    // (The Audio Layer keeps the engine running with Sonify off : its voices
    // then fall silent and the layer plays on through the same output.)
    if (next.on && !sonifyEngine.isRunning())
      void sonifyEngine.start().then(() => {
        const s = useStore.getState().sonify
        if (s.on || sonifyEngine.layerWanted()) sonifyEngine.pushConfig(s)
        else sonifyEngine.stop()
      })
    else if (!next.on && sonifyEngine.isRunning() && !sonifyEngine.layerWanted()) sonifyEngine.stop()
    else if (!soniPushHeld()) sonifyEngine.pushConfig(next)
    set({ sonify: next })
  },

  audioLayer: defaultAudioLayer(),
  audioLayerArmed: NOT_ARMED,
  armAudioLayer: (slot) =>
    set((s) => {
      const armed = { ...s.audioLayerArmed }
      for (const sl of slot ? [slot] : (['A', 'B'] as const)) {
        const k = s.audioLayer[sl]?.kind
        if (k === 'live' || k === 'ndi') armed[sl] = true
      }
      return { audioLayerArmed: armed }
    }),
  setAudioLayerFile: (slot, mediaId, mediaName, mediaPath, keep) =>
    set((s) => {
      const prev = s.audioLayer[slot]
      const base: AudioLayerSlot = keep && prev?.kind === 'file'
        ? { ...prev, videoIn: 0, videoOut: 1 }
        : { kind: 'file', volume: prev?.kind === 'file' ? prev.volume : 0.8, pan: prev?.pan ?? 0, videoPlaying: true, videoLoop: true, videoSpeed: 1 }
      return {
        audioLayer: { ...s.audioLayer, [slot]: { ...base, kind: 'file', mediaId, mediaName, mediaPath } },
        audioLayerArmed: { ...s.audioLayerArmed, [slot]: false },
        selection: { type: 'audio', slot }
      }
    }),
  setAudioLayerLive: (slot, deviceId, deviceLabel) => {
    const was = get()
    const old = was.audioLayer[slot]
    const sameDevice = old?.kind === 'live' && (old.deviceId ?? '') === (deviceId || '')
    // the same input picked again (lost, or it would not open) : opened anew
    const again = sameDevice && was.audioLayerArmed[slot]
    set((s) => {
      const prev = s.audioLayer[slot]
      const next: AudioLayerSlot = prev?.kind === 'live'
        ? {
            ...prev,
            deviceId: deviceId || undefined,
            deviceLabel: deviceLabel || (sameDevice ? prev.deviceLabel : undefined),
            // another device's channels are not this one's
            ...(sameDevice ? {} : { chL: 0, chR: 1 })
          }
        : { kind: 'live', deviceId: deviceId || undefined, deviceLabel: deviceLabel || undefined, chL: 0, chR: 1, volume: 1, pan: prev?.pan ?? 0 }
      return {
        audioLayer: { ...s.audioLayer, [slot]: next },
        audioLayerArmed: { ...s.audioLayerArmed, [slot]: true },
        selection: { type: 'audio', slot },
        // (a file's transport modulation, on a live input : dead rows)
        composition: prev?.kind === 'file' ? dropAuSlotTargets(s.composition, slot, true) : s.composition
      }
    })
    if (again) audioLayer.reopen(slot)
  },
  setAudioLayerNdi: (slot, name) => {
    const was = get()
    const old = was.audioLayer[slot]
    const same = old?.kind === 'ndi' && old.ndiName === name
    // the same source picked again (lost, or it would not open) : opened anew
    const again = same && was.audioLayerArmed[slot]
    set((s) => {
      const prev = s.audioLayer[slot]
      const next: AudioLayerSlot = prev?.kind === 'ndi' && prev.ndiName === name
        ? prev
        : { kind: 'ndi', ndiName: name, chL: 0, chR: 1, volume: prev && prev.kind !== 'file' ? prev.volume : 1, pan: prev?.pan ?? 0 }
      return {
        audioLayer: { ...s.audioLayer, [slot]: next },
        // a file slot's transport modulation goes with the file (volume / pan stay)
        composition: prev?.kind === 'file' ? dropAuSlotTargets(s.composition, slot, true) : s.composition,
        audioLayerArmed: { ...s.audioLayerArmed, [slot]: true },
        selection: { type: 'audio', slot }
      }
    })
    if (again) audioLayer.reopen(slot)
  },
  patchAudioLayerSlot: (slot, patch) =>
    set((s) => {
      const cur = s.audioLayer[slot]
      if (!cur) return {}
      return { audioLayer: { ...s.audioLayer, [slot]: { ...cur, ...patch, kind: cur.kind } } }
    }),
  clearAudioLayerSlot: (slot) =>
    set((s) => ({
      audioLayer: { ...s.audioLayer, [slot]: null },
      audioLayerArmed: { ...s.audioLayerArmed, [slot]: false },
      // its modulation goes with it (a binding on an empty slot is a dead row)
      composition: dropAuSlotTargets(s.composition, slot),
      selection: s.selection?.type === 'audio' && s.selection.slot === slot ? null : s.selection
    })),
  patchAudioLayer: (patch) => set((s) => ({ audioLayer: { ...s.audioLayer, ...patch } })),
  playAudioLayer: (on) => {
    // cued first, so no frame starts one before the other is ready; paused, a
    // start still cueing never comes
    if (on) audioLayer.syncStart()
    else audioLayer.cancelSync()
    set((s) => {
      const al = { ...s.audioLayer }
      for (const sl of ['A', 'B'] as const) {
        const x = al[sl]
        if (x?.kind === 'file') al[sl] = { ...x, videoPlaying: on }
      }
      return { audioLayer: al }
    })
  },

  soniSeq: loadSoniSeq(),
  setSoniSeqOn: (on) => {
    set((s) => {
      const soniSeq = { ...s.soniSeq, on, cur: on ? s.soniSeq.cur : 0 }
      persistSoniSeq(soniSeq)
      return { soniSeq }
    })
    playEdited('soniSeq', on)
  },
  setSoniSeqRate: (rate) =>
    set((s) => {
      const soniSeq = { ...s.soniSeq, rate }
      persistSoniSeq(soniSeq)
      return { soniSeq }
    }),
  setSoniSeqStepMs: (ms) =>
    set((s) => {
      const soniSeq = { ...s.soniSeq, stepMs: Math.max(30, Math.min(20000, ms)) }
      persistSoniSeq(soniSeq)
      return { soniSeq }
    }),
  setSoniSeqLen: (n) =>
    set((s) => {
      const len = Math.max(2, Math.min(16, n | 0))
      const soniSeq = { ...s.soniSeq, len, cur: s.soniSeq.cur % len }
      persistSoniSeq(soniSeq)
      return { soniSeq }
    }),
  toggleSoniSeqVoice: (step, voice) =>
    set((s) => {
      const steps = s.soniSeq.steps.map((st, i) =>
        i === step ? { ...st, voices: [...st.voices, false, false, false, false].slice(0, 12).map((v, vi) => (vi === voice ? !v : v)) } : st
      )
      const soniSeq = { ...s.soniSeq, steps }
      persistSoniSeq(soniSeq)
      return { soniSeq }
    }),
  setSoniSeqStepPreset: (step, preset) =>
    set((s) => {
      const steps = s.soniSeq.steps.map((st, i) => (i === step ? { ...st, preset } : st))
      const soniSeq = { ...s.soniSeq, steps }
      persistSoniSeq(soniSeq)
      return { soniSeq }
    }),
  clearSoniSeqStep: (step) =>
    set((s) => {
      const steps = s.soniSeq.steps.map((st, i) =>
        i === step ? { voices: [false, false, false, false, false, false, false, false, false, false, false], preset: '' } : st
      )
      const soniSeq = { ...s.soniSeq, steps }
      persistSoniSeq(soniSeq)
      return { soniSeq }
    }),
  resetSoniSeq: () => {
    const soniSeq = makeDefaultSoniSeq()
    persistSoniSeq(soniSeq)
    set({ soniSeq })
  },
  // Runtime-only : the sequencer tick writes the current step (never persisted).
  setSoniSeqCur: (i) => set((s) => ({ soniSeq: { ...s.soniSeq, cur: i } })),
  setSoniSeqMode: (mode) =>
    set((s) => {
      const soniSeq = { ...s.soniSeq, mode }
      persistSoniSeq(soniSeq)
      return { soniSeq }
    }),
  setSoniSeqBounceDecay: (v) =>
    set((s) => {
      const soniSeq = { ...s.soniSeq, bounceDecay: Math.max(0, Math.min(100, v)) }
      persistSoniSeq(soniSeq)
      return { soniSeq }
    }),
  setSoniSeqBias: (v) =>
    set((s) => {
      const soniSeq = { ...s.soniSeq, bias: Math.max(-100, Math.min(100, v)) }
      persistSoniSeq(soniSeq)
      return { soniSeq }
    }),
  setSoniSeqEdge: (edge) =>
    set((s) => {
      const soniSeq = { ...s.soniSeq, edge }
      persistSoniSeq(soniSeq)
      return { soniSeq }
    }),
  randomizeSoniSeq: () =>
    set((s) => {
      // Re-roll each active step to 1–3 voices on (a fresh rhythmic pattern).
      // Preset steps keep their preset (its voice mask is unused there anyway).
      const steps = s.soniSeq.steps.map((st, i) => {
        if (i >= s.soniSeq.len) return st
        const voices = [false, false, false, false, false, false, false, false, false, false]
        const n = 1 + Math.floor(Math.random() * 3)
        let placed = 0
        let guard = 0
        while (placed < n && guard++ < 40) {
          const v = Math.floor(Math.random() * 10)
          if (!voices[v]) {
            voices[v] = true
            placed++
          }
        }
        return { ...st, voices }
      })
      const soniSeq = { ...s.soniSeq, steps }
      persistSoniSeq(soniSeq)
      return { soniSeq }
    }),

  soniKeySeq: loadSoniKeySeq(),
  soniKeyCur: -1,
  setSoniKeySeq: (patch) =>
    set((s) => {
      // Every patch through the same validation as a load (ranges, a pool never
      // empty), keeping the running state.
      const soniKeySeq = { ...sanitizeKeySeq({ ...s.soniKeySeq, ...patch }, s.soniKeySeq), on: s.soniKeySeq.on }
      persistSoniKeySeq(soniKeySeq)
      return { soniKeySeq }
    }),
  setSoniKeySeqOn: (on) => {
    set((s) => ({ soniKeySeq: { ...s.soniKeySeq, on } }))
    playEdited('keySeq', on)
  },
  setSoniKeyStep: (i, patch, list = 'steps') =>
    set((s) => {
      const steps = s.soniKeySeq[list].map((st, j) => (j === i ? { ...st, ...patch } : st))
      const soniKeySeq = { ...sanitizeKeySeq({ ...s.soniKeySeq, [list]: steps }, s.soniKeySeq), on: s.soniKeySeq.on }
      persistSoniKeySeq(soniKeySeq)
      return { soniKeySeq }
    }),
  setSoniKeyCur: (i) => set({ soniKeyCur: i }),
  randomizeSoniKeySteps: (list = 'steps') =>
    set((s) => {
      // Fresh keys for the List (or Picture's own keys) from the pool (roots +
      // scales), octaves kept.
      const ks = s.soniKeySeq
      const roots = ks.poolRoots.map((on, i) => (on ? i : -1)).filter((i) => i >= 0)
      const scales = ks.poolScales.length ? ks.poolScales : ['major', 'minor']
      const steps = ks[list].map((st) => ({
        ...st,
        root: roots.length ? roots[Math.floor(Math.random() * roots.length)] : Math.floor(Math.random() * 12),
        scale: scales[Math.floor(Math.random() * scales.length)]
      }))
      const soniKeySeq = { ...ks, [list]: steps }
      persistSoniKeySeq(soniKeySeq)
      return { soniKeySeq }
    }),
  resetSoniKeySeq: () => {
    const soniKeySeq = { ...makeDefaultKeySeq(), on: get().soniKeySeq.on }
    persistSoniKeySeq(soniKeySeq)
    set({ soniKeySeq })
  },

  // ── Assemble ──────────────────────────────────────────────────────────
  assembleFolder: localStorage.getItem('opsia.assembleFolder') ?? '',
  assembleCorpus: null,
  assembleMap: [],
  assembleParams: (() => {
    try {
      const raw = localStorage.getItem('opsia.assembleParams')
      if (raw) {
        const p = { ...defaultAssembleParams(), ...JSON.parse(raw) } as AssembleParams
        // a recipe saved before the sound axes : its weights padded (sound at 0)
        return { ...p, weights: fitWeights(p.weights) }
      }
    } catch {
      /* fall through to defaults */
    }
    return defaultAssembleParams()
  })(),
  assemblages: (() => {
    try {
      return JSON.parse(localStorage.getItem('opsia.assemblages') || '[]') as Assemblage[]
    } catch {
      return []
    }
  })(),
  assembleBusy: null,
  setAssembleCorpus: (folder, c) => {
    localStorage.setItem('opsia.assembleFolder', folder)
    // The map is derived from the corpus : compute it once here rather than in
    // every render of the scatter plot.
    const map = c && c.units.length ? corpusMap(c.units, c.mean, c.std).pos : []
    set({ assembleFolder: folder, assembleCorpus: c, assembleMap: map })
  },
  setAssembleParams: (p) =>
    set((s) => {
      const assembleParams = { ...s.assembleParams, ...p }
      try {
        localStorage.setItem('opsia.assembleParams', JSON.stringify(assembleParams))
      } catch {
        /* quota : the recipe just won't survive a restart */
      }
      return { assembleParams }
    }),
  setAssembleBusy: (b) => set({ assembleBusy: b }),
  assembleRecursive: localStorage.getItem('opsia.assembleRecursive') === '1',
  setAssembleRecursive: (on) => {
    localStorage.setItem('opsia.assembleRecursive', on ? '1' : '0')
    set({ assembleRecursive: on })
  },
  saveAssemblage: (a) =>
    set((s) => {
      const assemblages = [a, ...s.assemblages.filter((x) => x.id !== a.id)].slice(0, BANK_MAX)
      persistAssemblages(assemblages)
      return { assemblages }
    }),
  deleteAssemblage: (id) =>
    set((s) => {
      const assemblages = s.assemblages.filter((x) => x.id !== id)
      persistAssemblages(assemblages)
      return { assemblages }
    }),
  setSourceAssemble: (layer, slot, a) =>
    set((s) => {
      rememberPlacedEdit(a)
      const prev = slotOf(s.composition, layer, slot)
      const slotKey = slot === 'A' ? 'sourceA' : 'sourceB'
      // Already an assemblage here (new / vary / another edit) : only the EDIT
      // changes. The slot keeps its framing, speed and transport, its FX rack
      // and its modulation : it is the same instrument playing another cut.
      // The same edit again (saved under a name) : only its name changes, and
      // the selection stays where it is.
      if (prev?.kind === 'assemble') {
        const same = prev.mediaId === a.id
        return {
          composition: {
            ...s.composition,
            layers: s.composition.layers.map((l, i) =>
              i !== layer
                ? l
                : {
                    ...l,
                    [slotKey]: {
                      ...prev,
                      mediaId: a.id,
                      mediaName: a.name,
                      mediaPath: a.folder,
                      edl: a.clips,
                      asmRecipe: { ...a.params },
                      videoLoop: same ? prev.videoLoop : a.params.loop
                    }
                  }
            )
          },
          selection: same ? s.selection : { type: 'source' as const, layer, slot }
        }
      }
      return {
        ...swapSlot(
          s,
          {
            ...s.composition,
            layers: s.composition.layers.map((l, i) =>
              i !== layer
                ? l
                : {
                    ...l,
                    [slotKey]: {
                      kind: 'assemble' as const,
                      shaderId: null,
                      inputs: {},
                      mediaId: a.id,
                      mediaName: a.name,
                      // the corpus folder : the clips' original files, with their sound
                      // (Sonify's Assemblage voice; a converted copy has none)
                      mediaPath: a.folder,
                      edl: a.clips,
                      asmRecipe: { ...a.params },
                      videoPlaying: true,
                      videoLoop: a.params.loop
                    },
                    // A source swap clears that slot's FX rack, matching video/capture.
                    [slot === 'A' ? 'sourceAFx' : 'sourceBFx']: []
                  }
            )
          },
          layer,
          slot,
          prev,
          true
        ),
        selection: { type: 'source' as const, layer, slot }
      }
    }),

  setSlotAssembleRecipe: (layer, slot, patch) =>
    set((s) => {
      const cur = slotOf(s.composition, layer, slot)
      if (cur?.kind !== 'assemble') return {}
      const known = s.assemblages.find((x) => x.id === cur.mediaId) ?? placedAssemblage(cur.mediaId)
      const base = cur.asmRecipe ?? known?.params ?? s.assembleParams
      const asmRecipe = { ...base, ...patch, weights: fitWeights(patch.weights ?? base.weights) }
      const slotKey = slot === 'A' ? 'sourceA' : 'sourceB'
      return {
        composition: {
          ...s.composition,
          layers: s.composition.layers.map((l, i) => (i !== layer ? l : { ...l, [slotKey]: { ...cur, asmRecipe } }))
        }
      }
    }),

  depthMode: ((): 'off' | 'synth' | 'estimate' => {
    const m = localStorage.getItem('opsia.depthMode')
    return m === 'synth' || m === 'estimate' ? m : 'off'
  })(),
  setDepthMode: (m) => {
    localStorage.setItem('opsia.depthMode', m)
    set({ depthMode: m })
  },
  depthRes: ((): number => {
    const v = lsNum('opsia.depthRes')
    return (DEPTH_RES_STEPS as readonly number[]).includes(v) ? v : DEPTH_RES_DEFAULT
  })(),
  setDepthRes: (px) => {
    if (!(DEPTH_RES_STEPS as readonly number[]).includes(px)) return
    localStorage.setItem('opsia.depthRes', String(px))
    set({ depthRes: px })
  },

  oscEnabled: localStorage.getItem('opsia.oscEnabled') === '1',
  oscPort: (() => {
    const p = lsNum('opsia.oscPort')
    return Number.isInteger(p) && p >= 1 && p <= 65535 ? p : 9000
  })(),
  oscListening: false,
  oscAddresses: [],
  setOscConfig: (partial) =>
    set((s) => {
      if (partial.enabled !== undefined)
        localStorage.setItem('opsia.oscEnabled', partial.enabled ? '1' : '0')
      if (partial.port !== undefined) localStorage.setItem('opsia.oscPort', String(partial.port))
      return {
        oscEnabled: partial.enabled ?? s.oscEnabled,
        oscPort: partial.port ?? s.oscPort,
        oscListening: partial.listening ?? s.oscListening,
        oscAddresses: partial.addresses ?? s.oscAddresses
      }
    }),

  oscOutEnabled: localStorage.getItem('opsia.oscOutEnabled') === '1',
  // (the first destination's, for the readers of the single address)
  oscOutHost: initialOscDests[0]?.host ?? '127.0.0.1',
  oscOutPort: initialOscDests[0]?.port ?? 9001,
  oscOutIntervalMs: (() => {
    const m = lsNum('opsia.oscOutIntervalMs')
    return Number.isFinite(m) && m >= 40 && m <= 1000 ? m : 100
  })(),
  setOscOutConfig: (partial) =>
    set((s) => {
      if (partial.enabled !== undefined)
        localStorage.setItem('opsia.oscOutEnabled', partial.enabled ? '1' : '0')
      if (partial.intervalMs !== undefined)
        localStorage.setItem('opsia.oscOutIntervalMs', String(partial.intervalMs))
      // a host or port (the MCP tools, an older call) : the first destination's
      let oscDests = s.oscDests
      if (partial.host !== undefined || partial.port !== undefined) {
        const first = oscDests[0] ?? makeDest()
        oscDests = [{ ...first, host: partial.host ?? first.host, port: partial.port ?? first.port }, ...oscDests.slice(1)]
        saveOscDests(oscDests)
      }
      return {
        oscOutEnabled: partial.enabled ?? s.oscOutEnabled,
        oscOutHost: oscDests[0]?.host ?? s.oscOutHost,
        oscOutPort: oscDests[0]?.port ?? s.oscOutPort,
        oscOutIntervalMs: partial.intervalMs ?? s.oscOutIntervalMs,
        oscDests
      }
    }),
  oscDests: initialOscDests,
  oscMulticast: loadStrList('opsia.oscMulticast', 8),
  setOscMulticast: (groups) =>
    set(() => {
      const oscMulticast = [...new Set(groups.map((g) => g.trim()).filter(Boolean))].slice(0, 8)
      try { localStorage.setItem('opsia.oscMulticast', JSON.stringify(oscMulticast)) } catch { /* quota */ }
      return { oscMulticast }
    }),
  oscMulticastStatus: null,
  setOscMulticastStatus: (oscMulticastStatus) => set({ oscMulticastStatus }),
  oscMuted: loadStrList('opsia.oscMuted', 64),
  toggleOscMuted: (key) =>
    set((s) => {
      const oscMuted = s.oscMuted.includes(key) ? s.oscMuted.filter((k) => k !== key) : [...s.oscMuted, key].slice(-64)
      try { localStorage.setItem('opsia.oscMuted', JSON.stringify(oscMuted)) } catch { /* quota */ }
      return { oscMuted }
    }),
  oscAliases: loadOscAliases(),
  sessionOscAliases: [],
  setSessionOscAliases: (list) => set({ sessionOscAliases: list.map(cleanAlias).filter((a): a is OscAlias => !!a).slice(0, 256) }),
  sessionDfWires: [],
  setSessionDfWires: (list) =>
    set((s) => {
      const next = cleanSessionWires(list)
      return JSON.stringify(next) === JSON.stringify(s.sessionDfWires) ? {} : { sessionDfWires: next }
    }),
  setOscAliases: (list) =>
    set(() => {
      const oscAliases = list.slice(0, 256)
      saveOscAliases(oscAliases)
      return { oscAliases }
    }),
  setOscDests: (list) =>
    set(() => {
      const oscDests = list.slice(0, 16)
      saveOscDests(oscDests)
      return { oscDests, oscOutHost: oscDests[0]?.host ?? '127.0.0.1', oscOutPort: oscDests[0]?.port ?? 9001 }
    }),
  collapsed: (() => {
    // Fresh-load layout: Meta and Modulation start collapsed (deep controls,
    // opened on demand); Master FX and Inspector stay open (always in play).
    // The three Finishing-Touches sub-sections start collapsed too : seeded so
    // toggleSection works from a defined value (and existing sessions inherit it).
    const FT: Record<string, boolean> = { 'ft-vibe': true, 'ft-context': true, 'ft-finalizer': true }
    const DEFAULT_COLLAPSED: Record<string, boolean> = {
      meta: true,
      modulation: true,
      output: true,
      surface: true,
      ...FT
    }
    try {
      const saved = localStorage.getItem('opsia.collapsed')
      if (saved) return { output: true, ...FT, ...(JSON.parse(saved) as Record<string, boolean>) }
      return DEFAULT_COLLAPSED
    } catch {
      return DEFAULT_COLLAPSED
    }
  })(),
  toggleSection: (key) =>
    set((s) => {
      const collapsed = { ...s.collapsed, [key]: !s.collapsed[key] }
      localStorage.setItem('opsia.collapsed', JSON.stringify(collapsed))
      return { collapsed }
    }),
  setCollapsed: (key, v) =>
    set((s) => {
      const collapsed = { ...s.collapsed, [key]: v }
      localStorage.setItem('opsia.collapsed', JSON.stringify(collapsed))
      return { collapsed }
    }),

  showFinishingSub: (shaderId) =>
    set((s) => {
      const sub = `ft-${shaderId.replace('fx-', '')}`
      // Second click on an already-open sub (while Finishing is showing) closes it.
      const isOpen = s.rightView === 'finishing' && !(s.collapsed[sub] ?? true)
      const collapsed = {
        ...s.collapsed,
        'ft-vibe': true,
        'ft-context': true,
        'ft-finalizer': true,
        [sub]: isOpen // open ⇒ collapse; closed ⇒ expand (the others stay collapsed)
      }
      localStorage.setItem('opsia.collapsed', JSON.stringify(collapsed))
      return { collapsed, rightView: 'finishing' }
    }),

  userShaderPresets: (() => {
    try {
      return aliasPresetKeys(JSON.parse(localStorage.getItem('opsia.userShaderPresets') ?? '{}'))
    } catch {
      return {}
    }
  })(),
  addUserShaderPreset: (shaderId, name, values) =>
    set((s) => {
      const list = s.userShaderPresets[shaderId] ?? []
      const clean = name.trim()
      if (!clean) return s
      // Same name replaces (update-in-place semantics).
      const userShaderPresets = {
        ...s.userShaderPresets,
        [shaderId]: [...list.filter((p) => p.name !== clean), { name: clean, values }]
      }
      localStorage.setItem('opsia.userShaderPresets', JSON.stringify(userShaderPresets))
      return { userShaderPresets }
    }),
  deleteUserShaderPreset: (shaderId, name) =>
    set((s) => {
      const userShaderPresets = {
        ...s.userShaderPresets,
        [shaderId]: (s.userShaderPresets[shaderId] ?? []).filter((p) => p.name !== name)
      }
      localStorage.setItem('opsia.userShaderPresets', JSON.stringify(userShaderPresets))
      return { userShaderPresets }
    }),

  scenes: [],
  activeSceneId: null,
  updateSceneFromLive: (id) => {
    requestThumb((url) => get().setSceneThumb(id, url))
    set((s) => ({
      // Overwrite the WHOLE live scene — composition + World + sound patch — the
      // same trio saveScene captures. Refreshing only the composition used to
      // leave the recalled scene's old World label + Sonify behind.
      scenes: s.scenes.map((x) =>
        x.id === id
          ? {
              ...x,
              composition: s.composition,
              world: s.worlds.find((w) => w.id === s.world) ?? null,
              sonify: { ...s.sonify, on: false, sinkId: '' },
              space: sceneSpaceOf(s.space.voices)
            }
          : x
      )
    }))
  },
  duplicateScene: (id) =>
    set((s) => {
      const i = s.scenes.findIndex((x) => x.id === id)
      if (i < 0) return s
      const copy = { ...s.scenes[i], id: uid(), name: `${s.scenes[i].name} copy` }
      const scenes = [...s.scenes]
      scenes.splice(i + 1, 0, copy)
      return { scenes }
    }),
  saveScene: () => {
    const id = uid()
    requestThumb((url) => get().setSceneThumb(id, url))
    set((s) => ({
      scenes: [
        ...s.scenes,
        {
          id,
          name: `Scene ${s.scenes.length + 1}`,
          // Compositions are immutable : the snapshot is a reference.
          composition: s.composition,
          world: s.worlds.find((w) => w.id === s.world) ?? null,
          // The sound patch travels with the scene (on/sink stay machine-local;
          // the Synth's parts only once touched, as in a session file).
          sonify: sessionSonify({ ...s.sonify, on: false, sinkId: '' }),
          // where the voices sit in the room (Space), the venue's setup left out
          space: sceneSpaceOf(s.space.voices)
        }
      ]
    }))
  },
  randomSceneIntoBank: () =>
    set((s) => ({
      scenes: [
        ...s.scenes,
        {
          id: uid(),
          name: `Random ${s.scenes.length + 1}`,
          composition: randomizeComposition(s.composition, 'all')
        }
      ]
    })),
  recallScene: (id, opts) => {
    const s0 = get()
    const sc0 = s0.scenes.find((x) => x.id === id)
    if (!sc0) return
    // Launch on the beat : the press waits for the next beat / bar (launch.ts),
    // then comes back here (launching() : at once)
    if (!opts?.now && s0.launchQ !== 'off' && !launching()) {
      requestPrefetch(sc0.composition) // (its shaders compile while the beat comes)
      launchOnBeat(s0.launchQ, 'scene', id, `scene “${sc0.name}”`, () => get().recallScene(id, opts))
      return
    }
    cancelLaunches('scene') // (a press at once replaces one still waiting)
    // a scene with no still yet (an older session) : its picture once the morph
    // has landed, if it is still the one on screen, untouched
    if (!sc0.thumb) {
      const ms = (opts?.ms ?? s0.morphMs) + 700
      let landed: CompositionState | null = null
      requestThumb((url) => get().setSceneThumb(id, url), ms, () => {
        const st = get()
        return st.activeSceneId === id && st.composition === landed && st.cue.mix < 0.001
      })
      queueMicrotask(() => { landed = get().composition })
    }
    // the scene armed as the cue is the one now playing : nothing left to cue
    if (s0.cue.sceneId === id) set({ cue: { ...s0.cue, sceneId: null } })
    set((s) => {
      const scene = s.scenes.find((x) => x.id === id)
      if (!scene) return s
      // Goes through the composition write path: undoable, hot-swap-safe
      // (the engine reconciles; feedback buffers survive the recall). The
      // engine morphs to it over morphMs, live (App loop reads morph.ts).
      // Normalize defensively (idempotent) : a scene may predate a schema field.
      const composition = keep(s, normalizeComposition(scene.composition))
      // (through the scene's own transition, else the global one : morph.ts; the cue's
      // commit passes ms 0, a cut; TAKE passes the blend on screen as `from`)
      sceneMorphWith(sanitizeTransition(scene.transition) ?? s.transition, opts?.from ?? s.composition, composition, opts?.ms ?? s.morphMs, performance.now())
      noteMorphSweep(`scene:${id}`, opts?.ms ?? s.morphMs, 'picture') // (its chip draws the Morph time)
      notePatterns(s.composition.modulators, composition.modulators)
      resetCouplingState(true) // a stale cut mustn't seed the recalled scene (a drift keeps its momentum : the recall eases)
      // Restore the scene's World for the selector label (composition already
      // carries its baked effect); add it to the bank if this install lacks it.
      const worlds = ensureWorld(s.worlds, scene.world)
      const world = worldIdIn(worlds, scene.world, s.world)
      if (world !== s.world) localStorage.setItem('opsia.world', world)
      // Normalize defensively (idempotent) : a scene may predate a schema field.
      // Recall the scene's sound patch too (keep the local on-state + device),
      // unless Sonify is persistent (its right-click : persist.ts SONIFY_PIN).
      if (scene.sonify && !s.pins.includes(SONIFY_PIN)) {
        const cur = s.sonify
        // (and the room's EQ and glue : they tune the room, not the patch, like presets)
        // (its persistent controls as they are : persist.ts keepSonifyPins)
        const next = keepSonifyPins({ ...defaultSoniConfig(), ...(scene.sonify as Partial<SoniConfig>), on: cur.on, sinkId: cur.sinkId, eq: cur.eq } as SoniConfig, cur, s.pins)
        queueMicrotask(() => { sonifyEngine.loadingSound(); useStore.getState().setSonify(next) })
      }
      // and where its voices sit in the room, gliding there over the same time
      const space = sceneSpaceIn(s, scene, opts?.ms ?? s.morphMs)
      // a light cue tied to this scene goes with it
      queueMicrotask(() => {
        const st = useStore.getState()
        const cue = st.lightsSession.scenes.find((c) => c.link === id)
        if (cue) st.recallLightScene(cue.id)
      })
      return { composition, activeSceneId: id, worlds, world, variationBaseline: null, ...(space ? { space } : {}) }
    })
  },
  thumbsVersion: 0,
  setSceneThumb: (id, url) => {
    const sc = get().scenes.find((x) => x.id === id)
    if (!sc) return
    // A still is no edit : written onto the scene in place (the undo history's
    // copies of this scene get it too, and no undo step is made of it), the
    // chips told by the version.
    ;(sc as SceneEntry).thumb = url
    set((s) => ({ thumbsVersion: s.thumbsVersion + 1 }))
  },
  cue: { sceneId: null, mix: 0, end: 1 },
  armCue: (id) => {
    const s = get()
    if (id !== null && !s.scenes.some((x) => x.id === id)) return
    // (its shaders compile in the background now, ready for the fader or TAKE)
    if (id !== null) requestPrefetch(s.scenes.find((x) => x.id === id)?.composition)
    set({ cue: { ...s.cue, sceneId: id } })
  },
  setCueMix: (v) => {
    const mix = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0))
    setCueMixBase(mix)
    set((s) => ({ cue: { ...s.cue, mix } }))
  },
  takeCue: () => {
    const s = get()
    const id = s.cue.sceneId
    const sc = id ? s.scenes.find((x) => x.id === id) : null
    if (!sc) return
    // TAKE lands on the bar : the quantize when it is set, else the next bar
    launchOnBeat(s.launchQ === 'off' ? 'bar' : s.launchQ, 'scene', sc.id, `take “${sc.name}”`, () => {
      const st = get()
      if (st.cue.sceneId !== sc.id) return
      // from the picture the fader shows now, so nothing jumps back first
      const from = cueShownComposition()
      st.recallScene(sc.id, { now: true, ...(from ? { from } : {}) })
    })
  },
  idleReturn: null,
  setIdleReturn: (patch) =>
    set((s) => ({
      idleReturn:
        patch === null
          ? null
          : sanitizeIdleReturn({ ...(s.idleReturn ?? DEFAULT_IDLE_RETURN), ...patch })
    })),
  renameScene: (id, name) =>
    set((s) => ({
      scenes: s.scenes.map((x) => (x.id === id ? { ...x, name: name.trim() || x.name } : x))
    })),
  deleteScene: (id) =>
    set((s) => ({
      scenes: s.scenes.filter((x) => x.id !== id),
      activeSceneId: s.activeSceneId === id ? null : s.activeSceneId
    })),
  pins: [],
  togglePin: (key) =>
    set((s) => {
      const on = !s.pins.includes(key)
      const pins = on ? [...s.pins, key] : s.pins.filter((k) => k !== key)
      // a World's modulator made persistent is yours from then on (no World takes it back)
      const m = on ? /^mod:(\d+)$/.exec(key) : null
      const modulators = m ? releaseWorldMod(s.composition.modulators, Number(m[1])) : s.composition.modulators
      return modulators === s.composition.modulators ? { pins } : { pins, composition: { ...s.composition, modulators } }
    }),
  unpin: (key) => set((s) => ({ pins: s.pins.filter((k) => k !== key) })),
  clearPins: () => set({ pins: [] }),
  setInEveryScene: (key, label) => {
    const s = get()
    if (!s.scenes.length) {
      showToast('No scenes yet : save one first', 'warn', 3500)
      return
    }
    // one Sonify control : its value into each scene's Sonify (a scene saved
    // without one leaves Sonify as it is at its recall : nothing to set there),
    // its modulation rows into each scene's composition
    if (key.startsWith('soni:')) {
      let set1 = 0, already1 = 0, none = 0
      const scenes1 = s.scenes.map((sc) => {
        const { comp } = graftPins(sc.composition, s.composition, [key])
        const rows = comp === sc.composition || sameDeep(comp, sc.composition) ? sc.composition : comp
        if (!sc.sonify) {
          none++
          return rows === sc.composition ? sc : { ...sc, composition: rows }
        }
        const sonify = keepSonifyPins(sc.sonify as SoniConfig, s.sonify, [key])
        if (sonify === sc.sonify && rows === sc.composition) { already1++; return sc }
        set1++
        return { ...sc, sonify, composition: rows }
      })
      if (set1) set({ scenes: scenes1 })
      const many1 = (k: number): string => `${k} scene${k === 1 ? '' : 's'}`
      showToast(
        set1
          ? `${label} : set in ${set1} of ${many1(s.scenes.length)}${already1 ? `, ${already1} already had it` : ''}${none ? `, ${none} saved without a Sonify` : ''}. Ctrl+Z undoes.`
          : none === s.scenes.length ? `${label} : no scene was saved with a Sonify` : `${label} : every scene already has it`,
        set1 ? 'ok' : 'warn',
        5200
      )
      return
    }
    // the pin's own graft, one scene at a time : the same rule as a recall. A
    // scene whose modulation is full would lose rows of its own for good to make
    // room : it is left as it is, and the toast says so.
    let changed = 0, already = 0, lack = 0, full = 0
    const scenes = s.scenes.map((sc) => {
      const { comp, applied, cut } = graftPins(sc.composition, s.composition, [key])
      if (!applied.has(key)) { lack++; return sc }
      if (comp === sc.composition || sameDeep(comp, sc.composition)) { already++; return sc }
      if (cut) { full++; return sc }
      changed++
      return { ...sc, composition: comp }
    })
    if (changed) set({ scenes })
    const n = s.scenes.length
    const many = (k: number): string => `${k} scene${k === 1 ? '' : 's'}`
    const fullWords = `${many(full)} left as ${full === 1 ? 'it is' : 'they are'} (modulation full : free a row there first)`
    showToast(
      changed
        ? `${label} : set in ${changed} of ${many(n)}${already ? `, ${already} already had it` : ''}${lack ? `, ${lack} without it (another source or effect there)` : ''}${full ? `, ${fullWords}` : ''}. Ctrl+Z undoes.`
        : full
          ? `${label} : ${fullWords}${already ? `, ${already} already had it` : ''}`
          : lack === n
            ? `${label} : no scene has it (another source or effect there)`
            : `${label} : every scene already has it`,
      changed ? 'ok' : 'warn',
      5200
    )
  },
  setSonifyInEveryScene: () => {
    const s = get()
    if (!s.scenes.length) {
      showToast('No scenes yet : save one first', 'warn', 3500)
      return
    }
    // (as a scene saves it : never its on-state or its device)
    const sonify = { ...s.sonify, on: false, sinkId: '' }
    let changed = 0
    const scenes = s.scenes.map((sc) => {
      if (sc.sonify && sameDeep(sc.sonify, sonify)) return sc
      changed++
      return { ...sc, sonify }
    })
    if (changed) set({ scenes })
    const many = (k: number): string => `${k} scene${k === 1 ? '' : 's'}`
    showToast(changed ? `Sonify : set in ${changed} of ${many(s.scenes.length)}. Ctrl+Z undoes.` : 'Sonify : every scene already has it', changed ? 'ok' : 'warn', 4200)
  },
  surface: { active: false, x: 0.5, y: 0.5, path: [], play: false, timeMs: 8000, way: 'forward', jump: 0, wiggle: 0, closed: false },
  setSurfaceActive: (active) =>
    set((s) => {
      // On first activation, give every not-yet-placed scene a plane position.
      if (active && s.scenes.some((x) => !x.surface)) {
        const scenes = s.scenes.map((x, i) => (x.surface ? x : { ...x, surface: autoSurfacePos(i, s.scenes.length) }))
        return { surface: { ...s.surface, active }, scenes }
      }
      return { surface: { ...s.surface, active } }
    }),
  setSurfaceXY: (x, y) =>
    set((s) => ({ surface: { ...s.surface, x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) } })),
  setSurfacePath: (path) =>
    set((s) => ({ surface: { ...s.surface, path } })),
  setSurfacePlay: (play) =>
    // Playing the drawn path only makes sense with the surface live : turning
    // play on turns the surface on too (and places any un-placed scenes).
    set((s) => {
      if (play && !s.surface.active && s.scenes.some((x) => !x.surface)) {
        const scenes = s.scenes.map((x, i) => (x.surface ? x : { ...x, surface: autoSurfacePos(i, s.scenes.length) }))
        return { surface: { ...s.surface, play, active: true }, scenes }
      }
      return { surface: { ...s.surface, play, active: play ? true : s.surface.active } }
    }),
  setSurfaceTimeMs: (ms) =>
    set((s) => ({ surface: { ...s.surface, timeMs: Math.max(100, Math.min(120000, ms)) } })),
  setSurfaceWay: (way) => set((s) => ({ surface: { ...s.surface, way } })),
  setSurfaceJump: (pct) =>
    set((s) => ({ surface: { ...s.surface, jump: Math.max(0, Math.min(100, pct)) } })),
  setSurfaceWiggle: (pct) =>
    set((s) => ({ surface: { ...s.surface, wiggle: Math.max(0, Math.min(100, pct)) } })),
  setSurfaceClosed: (closed) => set((s) => ({ surface: { ...s.surface, closed } })),
  setContextLightPath: (patch) =>
    set((s) => ({
      composition: {
        ...s.composition,
        master: s.composition.master.map((f) => {
          if (f.shaderId !== 'fx-context') return f
          const cur = { ...DEFAULT_LIGHT_PATH, ...(f.lightPath ?? {}), ...patch }
          return {
            ...f,
            lightPath: {
              ...cur,
              timeMs: Math.max(200, Math.min(60000, cur.timeMs)),
              jump: Math.max(0, Math.min(100, cur.jump)),
              wiggle: Math.max(0, Math.min(100, cur.wiggle))
            }
          }
        })
      }
    })),
  setScenePos: (id, x, y) =>
    set((s) => ({
      scenes: s.scenes.map((sc) =>
        sc.id === id ? { ...sc, surface: { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) } } : sc
      )
    })),
  autoPlaceScenes: (force) =>
    set((s) => ({
      scenes: s.scenes.map((x, i) => (!force && x.surface ? x : { ...x, surface: autoSurfacePos(i, s.scenes.length) }))
    })),
  reorderScene: (id, beforeId) =>
    set((s) => {
      const moving = s.scenes.find((x) => x.id === id)
      if (!moving || id === beforeId) return s
      const rest = s.scenes.filter((x) => x.id !== id)
      const idx = beforeId ? rest.findIndex((x) => x.id === beforeId) : rest.length
      if (idx < 0) return s
      const next = [...rest]
      next.splice(idx, 0, moving)
      return { scenes: next }
    }),
  ensureSceneTags: (id) =>
    set((s) => {
      const scene = s.scenes.find((x) => x.id === id)
      if (!scene || scene.tags) return s
      const tags = deriveSceneTags(scene)
      return { scenes: s.scenes.map((x) => (x.id === id ? { ...x, tags } : x)) }
    }),
  setSceneTags: (id, patch) =>
    set((s) => ({
      scenes: s.scenes.map((x) =>
        x.id === id ? { ...x, tags: { ...(x.tags ?? deriveSceneTags(x)), ...patch } } : x
      )
    })),

  sequence: makeDefaultSequence(),
  setSequence: (patch) => set((s) => ({ sequence: { ...s.sequence, ...patch } })),
  toggleSequenceRunning: () => {
    set((s) => ({ sequence: { ...s.sequence, enabled: true, running: !s.sequence.running } }))
    playEdited('scenes', get().sequence.running)
  },
  sequenceTo: (id, variation, crossfadeMs) => {
    let sound = null as SoniConfig | null
    let went = false
    set((s) => {
      const scene = s.scenes.find((x) => x.id === id)
      if (!scene) return s
      resetCouplingState(true)
      // Subtle per-recall variation → long sets never loop verbatim. Normalized
      // like recallScene (idempotent) so an old-shape scene can't skip migration.
      const composition = keep(
        s,
        normalizeComposition(variation > 0 ? varyComposition(scene.composition, variation) : scene.composition)
      )
      sceneMorphWith(sanitizeTransition(scene.transition) ?? s.transition, s.composition, composition, Math.max(0, crossfadeMs), performance.now())
      notePatterns(s.composition.modulators, composition.modulators)
      const worlds = ensureWorld(s.worlds, scene.world)
      const world = worldIdIn(worlds, scene.world, s.world)
      if (world !== s.world) localStorage.setItem('opsia.world', world)
      // Recall the scene's sound patch too (keep the local on-state + device) —
      // a sequencer-driven set played every scene with the wrong (frozen) sound
      // (not while Sonify is persistent : persist.ts SONIFY_PIN).
      if (scene.sonify && !s.pins.includes(SONIFY_PIN)) {
        const cur = s.sonify
        // (and the room's EQ and glue : they tune the room, not the patch, like presets)
        sound = keepSonifyPins({ ...defaultSoniConfig(), ...(scene.sonify as Partial<SoniConfig>), on: cur.on, sinkId: cur.sinkId, eq: cur.eq } as SoniConfig, cur, s.pins)
      }
      const space = sceneSpaceIn(s, scene, Math.max(0, crossfadeMs))
      went = true
      return { composition, activeSceneId: id, worlds, world, variationBaseline: null, ...(space ? { space } : {}) }
    })
    // The sound lands inside this same call, after the composition : the
    // sequencer runs it silently (runSilently), and a microtask landed after
    // that had closed, so every step with a sound patch was an undo step.
    if (sound) {
      sonifyEngine.loadingSound() // (a line-in closed now stays closed : sonify.ts)
      get().setSonify(sound)
    }
    // a light cue tied to this scene goes with it (here too, as recallScene does :
    // inside this call, so the sequencer's silence covers it)
    if (went) {
      const cue = get().lightsSession.scenes.find((c) => c.link === id)
      if (cue) get().recallLightScene(cue.id)
    }
  },
  sequencePageOpen: false,
  setSequencePageOpen: (on) => {
    // Already open in its window : bring that window up instead.
    if (on && get().sequencePageOpen && get().sequencePageWindow) void window.api.pageWindowFocus(SEQUENCE_PAGE_FRAME).catch(() => {})
    // closed (in the app or its window) : the next time, it opens in the app
    set(on ? { sequencePageOpen: true } : { sequencePageOpen: false, sequencePageWindow: false })
  },
  sequencePageWindow: false,
  setSequencePageWindow: (on) => set({ sequencePageWindow: on }),
  seqLanes: makeDefaultSeqLanes(),
  setSeqLaneArm: (lane, on) => set((s) => ({ seqLanes: { ...s.seqLanes, arm: { ...s.seqLanes.arm, [lane]: on } } })),
  // (saved by engine/ruleSeq.ts whenever it changes : an edit, an undo, a rule gone)
  ruleSeq: loadRuleTimeline(),
  setRuleSeq: (patch) => set((s) => ({ ruleSeq: sanitizeRuleTimeline({ ...s.ruleSeq, ...patch }) })),
  ruleSeqOn: false,
  setRuleSeqOn: (on) => {
    if (on === get().ruleSeqOn) return
    set({ ruleSeqOn: on })
    playEdited('rules', on)
  },
  black: false,
  blackFadeAt: 0,
  blackFadeMs: 0,
  setBlack: (on) => {
    const next = on === 'toggle' ? !get().black : on
    if (next === get().black) return
    const ms = get().morphMs
    set({ black: next, blackFadeAt: performance.now(), blackFadeMs: ms })
    fadeBlack(next, ms)
  },

  newSession: () => {
    // A blank slate. Goes through the normal composition write path, so it
    // lands in undo history : an accidental New is one Ctrl+Z away.
    set((s) => {
      resetCouplingState()
      // New session resets the section layout too: Meta/Modulation collapsed,
      // Master FX/Inspector open. Persist so it survives the next reload.
      const collapsed = { ...s.collapsed, meta: true, modulation: true, master: false, inspector: false }
      localStorage.setItem('opsia.collapsed', JSON.stringify(collapsed))
      // New = a fresh random one-layer scene (not a blank canvas), with the
      // active World applied so the World selector matches the layers' coupling
      // (else it'd read e.g. "Musical" over factory-uncoupled layers).
      const activeWorld = s.worlds.find((w) => w.id === s.world) ?? null
      // A New session carries no warp : this computer's own comes back.
      restoreMachineWarp(set, get)
      if (get().complexFromSession) set({ complexOut: loadSetup(), complexFromSession: false })
      const fresh = seedRandomStart(makeDefaultComposition())
      // NEW is a clean slate. Even under a direct-film World (Griffé/Peint/Pressé),
      // strip the Finalizer's film stage back off so a New session never opens with
      // drawn-film artifacts — film is still one World-pick away from the selector.
      const built = clearFinalizerFilm(activeWorld ? applyWorldToComposition(fresh, activeWorld) : fresh)
      // Morph into it over the Morph time (layer by layer, live : morph.ts relay);
      // at 0, a clean cut once the new one has compiled. (The Audio Layer fades
      // out over it too.)
      transitionTo(s.transition, s.morphMs, () => {
        if (s.morphMs > 20) beginRelayMorph(s.composition, built, s.morphMs, performance.now())
        else {
          cancelMorph()
          requestSceneChange(0)
        }
      })
      if (s.morphMs > 20) audioLayer.releaseOver(s.morphMs)
      return {
        name: 'Untitled',
        composition: built,
        ...FEEL_NEUTRAL, // the Feel macros start neutral (they are the session's)
        // the strobes off : a session never keeps them, so one left on would
        // stop-motion or flicker the next session
        shutter: 0,
        superFlicker: 0,
        worldAmount: 1,
        pins: [], // New is a clean slate : nothing persistent
        selection: { type: 'source', layer: 0, slot: 'A' },
        scenes: [],
        activeSceneId: null,
        vibePresetName: null,
        variationBaseline: null,
        sequence: makeDefaultSequence(), // empty bank → stop the auto-pilot
        seqLanes: makeDefaultSeqLanes(),
        idleReturn: null,
        cue: { sceneId: null, mix: 0, end: 1 },
        sessionPath: null, // New = no file yet; next Save prompts for one.
        // A fresh slate : the frame where it belongs, the voices where they start.
        outXform: OUT_IDENTITY,
        outXformReset: s.outXformReset + 1,
        lightsSession: { ...LIGHTS_SESSION_DEFAULT },
        lightFadeEpoch: s.lightFadeEpoch + 1,
        lightCue: null, lightCueRun: false, lightFadeSec: null,
        space: persistSpace({ ...s.space, voices: defaultVoicePlaces() }),
        // and an empty Audio Layer (a live input it had closes)
        audioLayer: defaultAudioLayer(),
        audioLayerArmed: NOT_ARMED,
        // no mappings of its own (this computer's keep playing)
        sessionMidiMap: {},
        sessionOscMap: {},
        sessionOscAliases: [],
        sessionDfWires: [],
        // Reset the draw-sequencer gesture (else a stale path exports into the
        // new session and reactivates once two scenes are placed).
        surface: { active: false, x: 0.5, y: 0.5, path: [], play: false, timeMs: 8000, way: 'forward', jump: 0, wiggle: 0, closed: false },
        collapsed
      }
    })
    // what wants to know (the session's media status) hears a new one came in
    emitSessionLoaded()
  },
  generateInit: () => {
    // As Generate does (a fresh, unsaved session, the Morph time's relay, undoable,
    // pins and the session's mappings ride), with nothing drawn : no World is
    // applied (each adds a mood and an audio modulator); its label reads
    // Incongruent, the World of uncoupled layers, which these are.
    const prevMods = get().composition.modulators
    set((s) => {
      resetCouplingState()
      const comp = keep(s, makeInitComposition(s.composition.bpm))
      transitionTo(s.transition, s.morphMs, () => {
        if (s.morphMs > 20) beginRelayMorph(s.composition, comp, s.morphMs, performance.now())
        else {
          cancelMorph()
          requestSceneChange(0)
        }
      })
      if (s.morphMs > 20) audioLayer.releaseOver(s.morphMs)
      const world = s.worlds.some((w) => w.id === 'incongruent') ? 'incongruent' : s.world
      if (world !== s.world) localStorage.setItem('opsia.world', world)
      return {
        name: GEN_INIT.name,
        composition: comp,
        world,
        selection: { type: 'source', layer: 0, slot: 'A' },
        scenes: [],
        activeSceneId: null,
        vibePresetName: null,
        variationBaseline: null,
        sequence: makeDefaultSequence(),
        sessionPath: null,
        audioLayer: defaultAudioLayer(),
        audioLayerArmed: NOT_ARMED,
        surface: { active: false, x: 0.5, y: 0.5, path: [], play: false, timeMs: 8000, way: 'forward', jump: 0, wiggle: 0, closed: false },
        ...FEEL_NEUTRAL,
        shutter: 0,
        superFlicker: 0,
        worldAmount: 1
      }
    })
    notePatterns(prevMods, get().composition.modulators)
    emitSessionLoaded()
  },
  generateTheme: (themeId) => {
    // Generate : a fresh, unsaved session built to a theme recipe (themes.ts).
    // Full diegetic scene : visuals + the theme's World (coupling + Context mood +
    // audio routing) + field-macro / temperament biases. Undoable (morph write path).
    if (!THEME_BY_ID[themeId]) return
    const prevMods = get().composition.modulators
    set((s) => {
      const theme = THEME_BY_ID[themeId]
      if (!theme) return s
      resetCouplingState()
      let comp = buildThemeComposition(theme, collageClipsFor(s.composition))
      const world = s.worlds.find((w) => w.id === theme.world) ?? null
      const worlds = ensureWorld(s.worlds, world)
      // The theme's Context and Finalizer overrides win over the World's (a Film
      // Wall's damage survives the World resetting the film stage). They go on
      // before the World too, so the mood the World finds (the World amount at
      // 0) is the theme's own; a key the theme sets stays the theme's, out of the
      // World amount's reach.
      const ctxOver = theme.context ? sansBlur(theme.context) : {}
      const finOver = theme.finalizer ?? {}
      const withTheme = (c: CompositionState): CompositionState => ({
        ...c,
        master: c.master.map((f) =>
          f.shaderId === 'fx-context'
            ? { ...f, inputs: { ...f.inputs, ...ctxOver } }
            : f.shaderId === 'fx-finalizer'
              ? { ...f, inputs: { ...f.inputs, ...finOver } }
              : f
        )
      })
      comp = withTheme(comp)
      if (world) comp = dropWorldKeys(withTheme(applyWorldToComposition(comp, world)), [...Object.keys(ctxOver), ...Object.keys(finOver)])
      // Morph into it over the Morph time (layer by layer, live : morph.ts relay);
      // at 0, a clean cut once the new one has compiled.
      comp = keep(s, comp) // what you pinned rides through a Generate too
      // (the Audio Layer fades out over the Morph time too)
      // (a theme that names its own transition plays it when Generate is set to)
      const themeT = s.themeTransitions && theme.transition ? sanitizeTransition({ ...TRANSITION_DEFAULT, ...theme.transition }) : undefined
      transitionTo(themeT ?? s.transition, s.morphMs, () => {
        if (s.morphMs > 20) beginRelayMorph(s.composition, comp, s.morphMs, performance.now())
        else {
          cancelMorph()
          requestSceneChange(0)
        }
      })
      if (s.morphMs > 20) audioLayer.releaseOver(s.morphMs)
      // (its Feel macros are set below : the generated session's own, saved with it)
      if (world) localStorage.setItem('opsia.world', theme.world)
      return {
        name: theme.name,
        composition: comp,
        world: world ? theme.world : s.world,
        worlds,
        selection: { type: 'source', layer: 0, slot: 'A' },
        scenes: [],
        activeSceneId: null,
        vibePresetName: null,
        variationBaseline: null,
        sequence: makeDefaultSequence(),
        sessionPath: null, // Generate = unsaved; Ctrl+S keeps it.
        // An empty Audio Layer, as New (a live input it had closes); the theme
        // brings no sound of its own there.
        audioLayer: defaultAudioLayer(),
        audioLayerArmed: NOT_ARMED,
        // (the session's own MIDI / OSC mappings stay : the same piece, a new look)
        // Reset the draw-sequencer gesture (as newSession does) so a stale path
        // can't export into the generated session and reactivate.
        surface: { active: false, x: 0.5, y: 0.5, path: [], play: false, timeMs: 8000, way: 'forward', jump: 0, wiggle: 0, closed: false },
        density: theme.density,
        gestureTexture: theme.gestureTexture,
        coalesce: theme.coalesce,
        tonicity: theme.tonicity,
        drift: theme.drift,
        flow: theme.flow,
        proximity: FEEL_NEUTRAL.proximity,
        proximityAudio: FEEL_NEUTRAL.proximityAudio,
        // the strobes stay off : a theme never turns them on (a session does not
        // keep them, so the look would not come back when it is opened again)
        shutter: 0,
        superFlicker: 0,
        worldAmount: 1
      }
    })
    // a new session (it may reuse the Collage films of the one before) : its
    // media status starts over
    notePatterns(prevMods, get().composition.modulators)
    emitSessionLoaded()
  },
  loadSession: (s) => {
    // session.ts only checks version + objectness, so a malformed-but-v1 file can
    // still reach here. normalizeComposition dereferences s.composition.layers, and
    // the savedTheme block below mutates the theme/localStorage BEFORE that throw —
    // a half-applied load. Guard the shape at the TOP and bail as a clean no-op.
    if (!s.composition || !Array.isArray(s.composition.layers)) {
      console.warn('[session] ignored a malformed session (missing composition.layers)')
      return
    }
    // Your own shaders it plays, from the session itself : entered before the
    // composition syncs (adoptSessionShaders).
    const remap = adoptSessionShaders(s.userShaders)
    if (remap.size) s = { ...s, composition: remapShaderIds(s.composition, remap), scenes: s.scenes ? remapShaderIds(s.scenes, remap) : s.scenes }
    // Another session over the Morph time, layer by layer and live (morph.ts
    // relay : each new layer fades in once compiled, the old ones out). At Morph
    // 0 : hold the last frame until the new one is ready, then dissolve.
    const before = get()
    const prevMods = before.composition.modulators
    // A session from before a World flagged its modulator : its slot 8 is
    // recognized once, here (adoptLegacyWorldMod), never again after.
    const incoming = adoptLegacyWorldMod(normalizeComposition(s.composition))
    transitionTo(before.transition, before.morphMs, () => {
      if (before.morphMs > 20) beginRelayMorph(before.composition, incoming, before.morphMs, performance.now())
      else {
        cancelMorph()
        requestSceneChange()
      }
    })
    resetCouplingState()
    // Restore the session's World (self-contained → add to bank if missing).
    const cur = get()
    const worlds = ensureWorld(cur.worlds, s.world)
    const world = worldIdIn(worlds, s.world, cur.world)
    if (world !== cur.world) localStorage.setItem('opsia.world', world)
    // Theme travels with the self-contained session (like world + sequencer).
    // Older files without a saved theme keep the current one.
    const savedTheme = migrateThemeName((s.ui as { theme?: ThemeName } | undefined)?.theme)
    if (savedTheme) {
      applyTheme(savedTheme)
      localStorage.setItem('opsia.theme', savedTheme)
    }
    set({
      name: s.name,
      // the session's Feel macros (an older file : neutral)
      ...sanitizeFeel(s.feel),
      // the strobes off (a session never keeps them : as New and Generate)
      shutter: 0,
      superFlicker: 0,
      // how much of its World is on (an older file : all of it)
      worldAmount: typeof s.worldAmount === 'number' && Number.isFinite(s.worldAmount) ? Math.max(0, Math.min(1, s.worldAmount)) : 1,
      theme: savedTheme ?? cur.theme,
      worlds,
      world,
      // Scenes migrate too : recalling one must never push an un-normalized
      // composition (missing Background slab / finalizer tail) live.
      // (its still checked : a JPEG data URL of a still's size, else taken again)
      scenes: (s.scenes ?? []).map((sc) => {
        const { thumb, ...rest } = sc
        const t = validThumb(thumb)
        return { ...rest, ...(t ? { thumb: t } : {}), composition: adoptLegacyWorldMod(normalizeComposition(sc.composition)) }
      }),
      activeSceneId: null,
      // what the session holds persistent (none in an older file)
      // (a pin on the gone gate hair holds nothing : dropped)
      pins: Array.isArray(s.pins) ? [...new Set(s.pins.filter((k): k is string => typeof k === 'string' && !/^fx:master:[^:]+:filmHair$/.test(k)))] : [],
      // its own MIDI / OSC mappings, in place of the last session's (none in
      // an older file); this computer's stay as they are
      ...sessionMapsFrom(s.mappings),
      variationBaseline: null,
      // The old selection can dangle onto an FX unit the loaded session lacks, and
      // the old palette name no longer describes it : reset both (as newSession does).
      selection: { type: 'source', layer: 0, slot: 'A' },
      vibePresetName: null,
      // The sequencer travels with the session, paused : a saved running
      // auto-pilot starts again only when an installation boots it (App's kiosk
      // boot), never on a load by hand.
      sequence: { ...makeDefaultSequence(), ...(s.sequence ?? {}), running: false },
      // launch on the beat : the session's (an older file : this computer's)
      launchQ: isLaunchQ(s.launchQ) ? s.launchQ : cur.launchQ,
      idleReturn: s.idleReturn ? sanitizeIdleReturn(s.idleReturn) : null,
      cue: { sceneId: null, mix: 0, end: 1 },
      // which lanes the Seq transport starts (an older file : all of them); the
      // rule timeline stops, like the key sequence (an installation starts it
      // again), and stays the machine's
      seqLanes: sanitizeSeqLanes(s.seqLanes),
      ruleSeqOn: false,
      // Performance dials travel with the session; an older file without them
      // keeps the current (localStorage-restored) values rather than resetting.
      globalSpeed: typeof s.globalSpeed === 'number' ? Math.max(1 / 64, Math.min(64, s.globalSpeed)) : cur.globalSpeed,
      morphMs: typeof s.morphMs === 'number' ? Math.max(0, Math.min(30000, s.morphMs)) : cur.morphMs,
      // (the session's transition; an older file keeps the current one)
      transition: sanitizeTransition(s.transition) ?? cur.transition,
      // The Sonify step sequence travels with the session (opens paused at 0),
      // the key sequence too (stopped); an older file keeps the current one.
      soniSeq: sanitizeSoniSeq(s.soniSeq, cur.soniSeq),
      soniKeySeq: s.soniKeySeq ? sanitizeKeySeq(s.soniKeySeq, cur.soniKeySeq) : { ...cur.soniKeySeq, on: false },
      // The drawn surface gesture + timing travel too; the live cursor / active
      // / play toggles reset (a session opens paused at the plane centre).
      surface: {
        active: false,
        x: 0.5,
        y: 0.5,
        play: false,
        path: Array.isArray(s.surface?.path) ? s.surface!.path : [],
        timeMs: typeof s.surface?.timeMs === 'number' ? s.surface!.timeMs : 8000,
        way: s.surface?.way ?? 'forward',
        jump: typeof s.surface?.jump === 'number' ? s.surface!.jump : 0,
        wiggle: typeof s.surface?.wiggle === 'number' ? s.surface!.wiggle : 0,
        closed: !!s.surface?.closed
      },
      composition: incoming
    })
    // Keep the performance-dial localStorage in sync with the loaded session so a
    // later restart preserves the loaded feel, not the previously-set one.
    localStorage.setItem('opsia.globalSpeed', String(get().globalSpeed))
    localStorage.setItem('opsia.morphMs', String(get().morphMs))
    localStorage.setItem('opsia.launchQ', get().launchQ)
    cancelLaunches() // (a press waiting for the bar belonged to the session gone)
    setCueMixBase(0)
    try { localStorage.setItem('opsia.transition', JSON.stringify(get().transition)) } catch { /* private window */ }
    persistSoniSeq(get().soniSeq)
    persistSoniKeySeq(get().soniKeySeq)
    // The Resolume mapping is per session : a session that carries one brings it
    // back (with its lock); an older file without one keeps the current mapping.
    if (s.resolume && typeof s.resolume === 'object') {
      set({ resolume: persistResolume(sanitizeResolume(s.resolume)) })
    }
    // A piece made for the dome brings its dome mapping back; older sessions
    // keep whatever the machine had. On/off stays yours, so does the alignment
    // grid : a setup aid of this room, never the piece's (a session saved while
    // aligning would burn it into the show).
    // (a file from before the viewer had a room says nothing about it : yours stays)
    if (s.dome && typeof s.dome === 'object') {
      const { room, radius, center, marks, wash, readings } = get().dome.sim
      const sim = { room, radius, center, marks, wash, readings, ...((s.dome.sim ?? {}) as Partial<DomeConfig['sim']>) }
      set({ dome: persistDome({ ...sanitizeDome({ ...s.dome, sim }), enabled: get().dome.enabled, grid: get().dome.grid }) })
    }
    // The output transform is the piece's : its own, or none (an older file must
    // not open turned the way the last piece was left).
    set({ outXform: sanitizeOutXform(s.outXform ?? null), outXformReset: get().outXformReset + 1 })
    // The lights' look is the piece's (an older file : every light follows the picture).
    set((st) => ({ lightsSession: sanitizeLightsSession(s.lights ?? null), lightFadeEpoch: st.lightFadeEpoch + 1, lightCue: null, lightCueRun: false, lightFadeSec: null }))
    // Where the voices sit is the piece's too (an older file : where they start).
    set({ space: persistSpace({ ...get().space, voices: sanitizeVoicePlaces(s.spaceVoices ?? null) }) })
    // So is the Audio Layer's sound (an older file : none). Its live inputs come
    // back closed (their device and channels kept) : a session never opens a
    // microphone by itself (an installation's boot opens them).
    set((st) => ({
      audioLayer: sanitizeAudioLayer(s.audioLayer ?? null),
      audioLayerArmed: NOT_ARMED,
      selection: st.selection?.type === 'audio' ? null : st.selection
    }))
    // The projector warp, when the session carries one AND this computer lets
    // sessions bring theirs (Output → Mapping : save with the session). It is the
    // session's : this computer's own warp stays stored and comes back with a
    // session that carries none.
    const sw = s.warp
    if (
      get().warpInSession && sw && Array.isArray(sw.corners) && sw.corners.length === 8 &&
      sw.corners.every((v) => typeof v === 'number' && Number.isFinite(v))
    ) {
      const corners = sw.corners.map((v) => Math.max(-0.5, Math.min(1.5, v)))
      const feather = typeof sw.feather === 'number' && Number.isFinite(sw.feather) ? Math.max(0, Math.min(WARP_FEATHER_MAX, sw.feather)) : 0
      set({ warpCorners: corners, warpEnabled: !!sw.enabled, warpFeather: feather, warpFromSession: true })
    } else {
      restoreMachineWarp(set, get)
    }
    // Its Complex Output setup, on the same terms.
    if (get().complexInSession && s.complexOut) set({ complexOut: sanitizeSetup(s.complexOut), complexFromSession: true })
    else if (get().complexFromSession) set({ complexOut: loadSetup(), complexFromSession: false })
    // The session's sound patch (post-set so setSonify's engine push sees it).
    if (s.sonify) {
      const curSoni = get().sonify
      // a session saved before the output EQ existed keeps this room's (it
      // brought back a flat EQ with the glue off)
      const hasEq = !!(s.sonify as Partial<SoniConfig>).eq
      sonifyEngine.loadingSound() // (a closed line-in stays closed)
      get().setSonify({
        ...defaultSoniConfig(),
        ...(s.sonify as Partial<SoniConfig>),
        on: curSoni.on,
        sinkId: curSoni.sinkId,
        ...(hasEq ? {} : { eq: curSoni.eq })
      } as SoniConfig)
    }
    // what wants to know (the session's media check) hears it loaded
    notePatterns(prevMods, get().composition.modulators)
    emitSessionLoaded()
  },
  exportSession: () => {
    const s = get()
    return {
      version: 1,
      name: s.name,
      composition: s.composition,
      scenes: s.scenes,
      ...(s.pins.length ? { pins: s.pins } : {}),
      feel: { density: s.density, gestureTexture: s.gestureTexture, coalesce: s.coalesce, tonicity: s.tonicity, drift: s.drift, flow: s.flow, proximity: s.proximity, proximityAudio: s.proximityAudio },
      ...(s.worldAmount < 0.999 ? { worldAmount: s.worldAmount } : {}),
      world: s.worlds.find((w) => w.id === s.world) ?? null,
      sequence: s.sequence,
      // (the Synth's parts left out while they were never touched : a session
      // that never used the Synth saves the same bytes as before it existed)
      sonify: sessionSonify({ ...s.sonify, on: false, sinkId: '' }),
      soniSeq: {
        ...s.soniSeq, on: false, cur: 0,
        steps: s.soniSeq.steps.map((st) => (st.voices.length === 12 && !st.voices[11] ? { ...st, voices: st.voices.slice(0, 11) } : st))
      },
      sonifyOn: s.sonify.on,
      soniSeqOn: s.soniSeq.on,
      soniKeySeq: { ...s.soniKeySeq, on: false },
      soniKeySeqOn: s.soniKeySeq.on,
      seqLanes: s.seqLanes,
      ruleSeqOn: s.ruleSeqOn,
      globalSpeed: s.globalSpeed,
      morphMs: s.morphMs,
      launchQ: s.launchQ,
      ...(s.idleReturn ? { idleReturn: s.idleReturn } : {}),
      transition: s.transition,
      // The drawn gesture + its timing travel with the session; the live cursor,
      // active + play toggles are runtime and reset on load.
      surface: {
        path: s.surface.path,
        timeMs: s.surface.timeMs,
        way: s.surface.way,
        jump: s.surface.jump,
        wiggle: s.surface.wiggle,
        closed: s.surface.closed
      },
      resolume: s.resolume,
      dome: { ...s.dome, grid: false }, // (the alignment grid is the room's, not the piece's)
      outXform: s.outXform,
      // the lights' look, its scenes and masters (the rig itself is this computer's)
      lights: s.lightsSession,
      spaceVoices: sessionSpaceVoices(s.space.voices),
      // your own shaders it plays (the composition, the scenes), with their source
      userShaders: (() => {
        const ids = userShaderIdsIn(s.composition)
        userShaderIdsIn(s.scenes, ids)
        if (!ids.size) return undefined
        const out: Record<string, { name: string; source: string; category: 'Generator' | 'FX' }> = {}
        for (const id of ids) {
          const d = SHADER_BY_ID[id]
          if (d) out[id] = { name: d.name, source: d.source, category: d.category === 'FX' ? 'FX' : 'Generator' }
        }
        return out
      })(),
      audioLayer: s.audioLayer,
      ...(s.warpInSession ? { warp: { enabled: s.warpEnabled, corners: [...s.warpCorners], feather: s.warpFeather } } : {}),
      ...(s.complexInSession ? { complexOut: s.complexOut } : {}),
      // its own MIDI / OSC mappings, only when it has some (a session without
      // any is written as before, byte for byte)
      ...((m) => (m ? { mappings: m } : {}))(sessionMappingsOut(s.sessionMidiMap, s.sessionOscMap, s.sessionOscAliases, s.sessionDfWires)),
      ui: { theme: s.theme }
    }
  }
}))

/** A session file's own shaders (Source Editor), entered so it plays them :
 *  on load, and when its scenes are added to the session on screen (`only` :
 *  just the ids those scenes play). One you also have, but different : yours
 *  stays as it is (your file, your menus) and the session plays its own
 *  version, entered as "<name> (session)" under its own id. Returns the ids to
 *  rename in the session (remapShaderIds). */
export function adoptSessionShaders(list: Session['userShaders'], only?: Set<string>): Map<string, string> {
  const remap = new Map<string, string>()
  if (!list || typeof list !== 'object') return remap
  const get = useStore.getState
  for (const [sid, u] of Object.entries(list)) {
    if (only && !only.has(sid)) continue
    if (!u || typeof u.name !== 'string' || typeof u.source !== 'string') continue
    const id = userShaderId(u.name)
    const mine = get().userShaders.find((x) => x.id === id && !x.fromSession)
    if (mine && SHADER_BY_ID[id] && SHADER_BY_ID[id].source !== u.source) {
      // never over one of yours already called "<name> (session)" (saved
      // from an earlier load) : the next free "(session 2)", "(session 3)"…
      let alt = `${u.name} (session)`
      let same = ''
      for (let n = 2; n < 100; n++) {
        const aid = userShaderId(alt)
        if (!get().userShaders.some((x) => x.id === aid && !x.fromSession)) break
        if (SHADER_BY_ID[aid]?.source === u.source) { same = aid; break } // yours already is it
        alt = `${u.name} (session ${n})`
      }
      if (same) { remap.set(sid, same); continue }
      const info = registerUserShader(alt, u.source, true)
      get().upsertUserShader(info)
      remap.set(sid, info.id)
      continue
    }
    const info = registerUserShader(u.name, u.source, !mine)
    get().upsertUserShader(mine ? { ...info, fromSession: false } : info)
    if (info.id !== sid) remap.set(sid, info.id)
  }
  return remap
}

// Apply the persisted theme on module load so first paint is themed.
applyTheme(useStore.getState().theme)

// Hand the restored Sonify settings to the engine at boot (it only stores them
// while sound is off) : modulation swings around the engine's copy, which was
// the factory default until the first Sonify edit.
sonifyEngine.pushConfig(useStore.getState().sonify)
