// Palinopsia : the shell. Mounts the WebGL2 Compositor onto the output-preview
// canvas and runs the frame loop; hosts the four layer strips, the transport,
// and the theme picker. The heavy engine lives here in the renderer (brief §3);
// main is pure IO. Panels/regions follow brief §10 : this is the Phase-0
// skeleton: preview + layers + transport, ready for the ISF runtime (Phase 1),
// the FX racks (Phase 3), the auto-UI (Phase 4), and modulation (Phase 5).

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { canHostFx } from './fxScopes'
import { Compositor } from './engine/Compositor'
import { nativeWarmer, nativeGeneratorFactory } from './engine/nativeGenerators'
import { hiveEncoder } from './hiveEncoder'
import { audioBus, LAYER_INPUT } from './engine/audioIn'
import { CH_DEFAULT, InputPick, outputRoute, probeOutputChannels } from './audio/channelPick'
import { feelOffRest } from './feelState'
import { applyCoupling } from './engine/coupling'
import { applyProximity, applyFieldMacros } from './engine/field'
import { clearFrameVals } from './engine/frameVals'
import { applyTonicity, applyDrift, applyFlowInterrupt, shutterHold, shutterClear } from './engine/temperament'
import { applyFlicker } from './engine/flicker'
import { applyFrameWeave, resetFrameWeave } from './engine/frameWeave'
import { setPainting } from './engine/frameWatch'
import { pushMarkSignal } from './engine/markSignal'
import { installOscMonitor, sendOsc as sendOscMsg } from './oscMonitor'
import { destsFor, feedbackWanted } from './oscDests'
import { applyMetaGlides, applyModulation, flushFireEdges, modEngine, setFireTrigger } from './engine/modulation'
import { fireCount, modulatedFire } from './fireButtons'
import { isDiceTimed, setDiceTimed } from './diceTimed'
import { onSessionLoaded } from './sessionEvents'
import { modPin } from './persist'
import { visionBus } from './engine/visionIn'
import { depthEngine } from './engine/depthEstimate'
import { pictureDepth } from './engine/pictureDepth'
import { currentFps, currentSkips, formatHz, tickFrame, tickSkip } from './perf'
import { videoSeekRequests } from './engine/videoState'
import { outputRecorder, encoderAccepts, warmUpRecorder } from './recorder'
import { captureOnce, gpuCapture, gpuShare, ndiCap } from './engine/gpuCapture'
import StreamRelay from './workers/streamRelay?worker&inline'
import { setPointerHost, attachPreviewPointer } from './pointerInput'
import PreviewPointerOverlay from './components/PreviewPointerOverlay'
import { sonifyEngine } from './audio/sonify'
import { spaceEngine } from './audio/space'
import { fireSelectedRandomize, registerPanic, firePanic, fireFreeze, isFrozen, registerRecordToggle, registerNewSession, registerOpenSession, registerOpenSessionPath, registerShowPanels } from './commands'
import { Toaster, showToast, usePictureToastDock } from './components/Toast'
import { PictureCapsule } from './components/PictureCapsule'
import { glassEnabled, setGlassEnabled, useGlass, useSliderLens, type GlassShape } from './glass'
import { ShortcutHelp } from './components/ShortcutHelp'
import { SearchEverything, toggleSearch } from './components/SearchEverything'
import { onCaptureError } from './engine/CaptureSource'
import { personStatus } from './engine/personMask'
import { syncLiveMatchers } from './assemble/liveMatch'
import { loadCorpusAtLaunch } from './assemble/corpus'
import { GRID } from '@shared/assemble'
import { tickSequencer } from './engine/sequencer'
import { tickSonifySeq } from './audio/soniSeq'
import { tickKeySeq } from './audio/soniKeySeq'
import { ruleSeqPlayhead, seqTransportPlay, seqTransportStop, tickRuleSeq } from './engine/ruleSeq'
import { soniBeats, soniClockTick } from './audio/soniClock'
import { cancelLaunches, pendingLaunches, tickLaunch } from './launch'
import { tickThumbs } from './thumbs'
import { cueComposition } from './cue'
import { idleTest, tickIdle } from './idleReturn'
// (test builds : what waits for the beat, and the beat clock)
const launchTest = { pending: pendingLaunches, cancel: cancelLaunches, beats: () => soniBeats() }
import { linkBeats, linkPlay, linkQuantum, linkSettings, linkShared, setLinkPlaying, setLinkSettings, tickLink } from './link'
import { applyWorldAmount, setWorldAmountBase } from './engine/worldAmount'
import { Collapsible } from './components/Collapsible'
import { FxAddSelect, FxChips } from './components/FxRackPanel'
import { SearchSelect } from './components/SearchSelect'
import { FinishingTouches, FinishingToggle } from './components/FinishingTouches'
import { Inspector } from './components/Inspector'
import { LayerPanel } from './components/LayerPanel'
import { MixerPanel } from './components/MixerPanel'
import { FeelPanel } from './components/FeelPanel'
import { MetaBar } from './components/MetaBar'
import { MidiLearnOverlay } from './components/MidiLearnOverlay'
import { BlackButton } from './components/BlackButton'
import { MorphSweep } from './components/MorphSweep'
import { noteMorphSweep } from './morphSweep'
import { SupportButton } from './components/SupportButton'
import { ModulationPanel } from './components/ModulationPanel'
import { OscPanel } from './components/OscPanel'
import { AudioPanel } from './components/AudioPanel'
import { LearnScopeSwitch, MidiPanel } from './components/MidiPanel'
import { PerformancePanel } from './components/PerformancePanel'
import { PictureReadout } from './components/PictureReadout'
import { DepthMenu } from './components/DepthMenu'
import { AssemblePanel } from './components/AssemblePanel'
import { BackgroundPanel } from './components/BackgroundPanel'
import { OutputPage } from './components/OutputPage'
import { DomeViewer, DomeViewerPage } from './components/DomeViewer'
import { PageWindow } from './components/PageWindow'
import { SonifyPage } from './components/SonifyPage'
import { WorldPage } from './components/WorldPage'
import { SequencePage } from './components/SequencePage'
import { BodyPage } from './components/BodyPage'
import { ResolumePage } from './components/ResolumePage'
import { ResolumeSection } from './components/ResolumeSection'
import { DataflouSection } from './components/DataflouSection'
import { LinkSection } from './components/LinkSection'
import { AgentBadge, McpSection } from './components/McpSection'
import { InputDot, monStats } from './components/AudioMonitor'
import { initAgent } from './mcp/agent'
import { registerOutputCanvas } from './engine/outputCanvas'
import { placeAssemblage, unitLook, unitPlace } from './assemble/place'
import { markUserShadersReady, registerUserShader, takeShaderReloads, userShadersReady } from './shaders/userShaders'
import { SourceEditor } from './components/SourceEditor'
import { applyResolume } from './resolume'
import { initDataflou, applyDataflou, dataflouWantsVision } from './dataflou'
import { domeCam, domeFrame } from './engine/domeView'
import { ndiRate, NDI_MAX_EDGE, type NdiStatus } from '@shared/ndi'
import { bodyTracker } from './engine/bodyTracker'
import { roomTracker } from './engine/roomTracker'
import { bodyBus } from './engine/bodyIn'
import { perfMeter } from './engine/perfMeter'
import { bumpGlGeneration } from './engine/glGeneration'
import type { BodyGesture } from '@shared/types'
import type { CompositionState } from '@shared/types'
import { SceneBank } from './components/SceneBank'
import { SurfacePad, SurfaceOnToggle } from './components/SurfacePad'
import { initOscInput, applyOscListen, applyOscOutput, initOscQueryStream, routeOsc } from './oscInput'
import { morphedComposition, consumeSceneChange, consumeTransition, noteMorphSync, consumeLayerSwaps, relayEnvelopes, relaySoundEnvelopes, morphDebug, sceneChangeWaiting, takePrefetches, morphBusy } from './morph'
import { blackLevel } from './black'

import { surfaceComposition, nearestSurfaceScene, tracePath, newPlayhead } from './surface'
import { keepPersistent } from './persist'
import { liveLight } from './lightPath'
import { useFlash } from './components/useFlash'
import { DiceButton } from './components/DiceButton'
import { Transport } from './components/Transport'
import { SessionLoader, GenerateMenu } from './components/TopBarMenus'
import { AskModal, ConfirmModal, SaveChangesModal } from './components/PromptModal'
import { addSessionAsScenes, registerScenesAsker } from './sessionScenes'
import { leaveSession, markClean, markDirty, registerSessionAsker, type LeaveChoice } from './sessionGuard'
import { recentSessions } from './recentSessions'
import { baseName, droppedPaths, isFileDrag, openDroppedSession, setSessionDropOpener } from './components/fileDrop'
import { ContextMenu as RecentMenu, MenuHost, type MenuItem } from './components/ContextMenu'
import { favoriteSessions, MAX_FAVORITES } from './favoriteSessions'
import { MediaBanner, SessionMediaDialog, openSessionMedia } from './components/SessionMedia'
import { sessionMedia } from './sessionMedia'
import type { AutosaveEntry } from '@shared/types'
import { initMidi, fireTrigger, midi, pickupHints, dropContinuous } from './midi'
import { FX_SHADERS, GENERATORS, NATIVE_NODES, SHADER_BY_ID, shaderSourceById } from './shaders/isf'
import { inputsForShader } from './shaders/isf/inputs'
import { MASTER_PRESETS } from './shaders/isf/masterPresets'
import { lastActionChain } from './actions'
import { MY_CHAINS, chainByKey, chainPlaying, userChainKey, useUserChains } from './userChains'
import { MyChainDialogs, MyChainsMenu } from './components/MyChains'
import { PRESETS_BY_ID } from './shaders/isf/presets'

// ── Vibe Palette (P / Shift+P) & Context (C / Shift+C) shortcuts ───────
// Cursors into each finalizer's preset list, kept at module scope so they
// survive re-renders and advance across Shift presses.
let vibePresetIndex = -1
let contextPresetIndex = -1
// Tracks the last-applied depth mode so the render loop only re-fills the depth
// map on a change (synth bowl / clear), rather than every frame.
let depthModePrev = ''
// The first engine of this window was built (its layer-1 safety net is spent).
let firstEngineBuilt = false
let lastStreamOn = false
// what the output window was last sent (compared value by value : a string
// built every frame to spot a change)
const lastWarp = { on: false, grid: false, feather: -1, sharp: false, corners: new Float64Array(8).fill(NaN) }
let lastWarpSent = 0
// A per-frame tick's error, logged once every few seconds (not 30 times a second).
const loggedAt = new Map<string, number>()
function logOnce(what: string, e: unknown): void {
  const t = performance.now()
  if (t - (loggedAt.get(what) ?? -1e9) < 5000) return
  loggedAt.set(what, t)
  console.error(`[${what}]`, e)
}
let lastDepthSample = 0 // throttles the depth-estimator frame readback (~11 Hz)
let depthStatusShown = '' // the depth engine state last told (a toast when it is missing or fails)
let lastVisionSample = 0 // throttles the vision-bus readback (~30 Hz)

// Reveal a Finishing Touches sub-section: switch the right column to the
// Finishing view and expand the relevant sub-row.
function revealFinishing(sub: 'ft-vibe' | 'ft-context'): void {
  const st = useStore.getState()
  st.setRightView('finishing')
  if (st.collapsed[sub] ?? true) st.toggleSection(sub)
}

function openVibeInInspector(): void {
  revealFinishing('ft-vibe')
}

function cycleVibePreset(): void {
  const st = useStore.getState()
  const vibe = st.composition.master.find((f) => f.shaderId === 'fx-vibe')
  if (!vibe) return
  const presets = PRESETS_BY_ID['fx-vibe'] ?? []
  if (presets.length === 0) return
  vibePresetIndex = (vibePresetIndex + 1) % presets.length
  const p = presets[vibePresetIndex]
  for (const [k, v] of Object.entries(p.values)) {
    st.setFxInput({ kind: 'master' }, vibe.id, k, v)
  }
  st.setVibePresetName(p.name)
  revealFinishing('ft-vibe')
}

function openContextInInspector(): void {
  revealFinishing('ft-context')
}

function cycleContextPreset(): void {
  const st = useStore.getState()
  const ctx = st.composition.master.find((f) => f.shaderId === 'fx-context')
  if (!ctx) return
  const presets = PRESETS_BY_ID['fx-context'] ?? []
  if (presets.length === 0) return
  contextPresetIndex = (contextPresetIndex + 1) % presets.length
  const p = presets[contextPresetIndex]
  for (const [k, v] of Object.entries(p.values)) {
    st.setFxInput({ kind: 'master' }, ctx.id, k, v)
  }
  revealFinishing('ft-context')
}
import { initUndo, redo, runSilently, undo, undoDepth, useUndoState } from './undo'
import { THEME_ORDER, useStore, type ThemeName } from './store'
import { commitKnob, metaGlideComposition, metaGlides, setKnobImmediate } from './metaSmooth'
import { clipAudio } from './engine/clipAudio'
import { setMediaSink } from './engine/mediaSink'
import { videoKey, videoPlayheads } from './engine/videoState'
import { pathFromMediaUrl } from './components/videoImport'
import { AUDIO_LAYER, audioLayer } from './audio/audioLayer'
import { eqPresets } from './audio/eqPresets'
import { AudioLayerPanel } from './components/AudioLayerPanel'
import { randomizeInputs, DICE_SOURCES, DICE_FX_IDS } from './randomize'
import { lightRuntime } from './lights/lightRuntime'
import { cxRuntime } from './complex/cxWindows'
import { loadLive as complexWasLive } from './complex/cxSaved'
import { ComplexOutputPage } from './components/ComplexOutputPage'
import { LightsPage } from './components/LightsPage'

let lightsFaulted = false // the lights' tick threw once : logged once

// Sonify's Assemblage voice : a clip's place on the Assemble map (its note, its pan)
sonifyEngine.setUnitPlace(unitPlace)
sonifyEngine.setUnitLook(unitLook)

// An audio modulator listening to a slot's clip reads its file and its playhead
// here : the playhead the engine publishes each frame, the ORIGINAL file (a
// converted video plays from a cache copy that has no sound).
// "AU all" : the Audio Layer's whole sound, analysed live; and the audio tab's
// input set to the Audio Layer reads its analyser.
clipAudio.setMixReader((name, band) => audioLayer.mixFeature(name, band))
audioBus.setLayerSource((dt) => audioLayer.analyseNow(dt))
clipAudio.setPlayheads((layer, slot) => {
  if (layer === AUDIO_LAYER) return audioLayer.playhead(slot)
  const ph = videoPlayheads.get(videoKey(layer, slot))
  if (!ph) return null
  const L = useStore.getState().composition.layers[layer]
  const s = slot === 'A' ? L?.sourceA : L?.sourceB
  if (!s || (s.kind !== 'video' && s.kind !== 'audio')) return null
  const path = s.mediaPath ?? pathFromMediaUrl(s.mediaId) ?? ''
  return path ? { path, time: ph.time } : null
})
// The layers' sound (an audio player, a film with its volume up) plays on
// Sonify's output device.
setMediaSink(useStore.getState().sonify.sinkId ?? '')
useStore.subscribe((st) => setMediaSink(st.sonify.sinkId ?? ''))
// The channels picked in the audio tab (per computer) : the input it listens
// to (the Filter's line-in opens the same device and channels while the tab
// listens to that input), the main output's and the monitor's.
{
  const push = (st: ReturnType<typeof useStore.getState>): void => {
    audioBus.setInChannels(st.audioInCh)
    audioBus.setMonitorChannels(st.audioMonitorCh)
    sonifyEngine.setOutChannels(st.soniOutCh)
    // the sample rate and buffer : Sonify starts over on a new context; the
    // input takes it on its next open (reopened below)
    sonifyEngine.setEngineFormat(st.audioFormat)
    audioBus.setFormat(st.audioFormat)
    // the device and channels only while the tab listens to a device (its menus
    // show then); else the default input on 1+2 (a hidden pick never applies)
    const dev = st.audioEnabled && (st.audioSource === 'local' || st.audioSource === 'both') && st.audioDeviceId !== LAYER_INPUT
    sonifyEngine.setLineInput(dev ? st.audioDeviceId ?? '' : '', dev ? st.audioDeviceLabel ?? '' : '', dev ? st.audioInCh : CH_DEFAULT)
  }
  push(useStore.getState())
  useStore.subscribe(push)
}
// The World amount is the session's : whatever sets it (the fader, New, Open,
// Generate, an undo, OSC) reaches the engine.
setWorldAmountBase(useStore.getState().worldAmount)
useStore.subscribe((s, p) => { if (s.worldAmount !== p.worldAmount) setWorldAmountBase(s.worldAmount) })
// The Synth's radial pitch reads the composition's frame and the dome.
{
  const frame = (st: ReturnType<typeof useStore.getState>): void => sonifyEngine.setFrame(st.compW / Math.max(1, st.compH), st.dome ?? null)
  frame(useStore.getState())
  useStore.subscribe(frame)
}
// The Audio Layer follows its state (the store can't import it : it imports
// Sonify's engine, which the store imports first).
audioLayer.sync(useStore.getState().audioLayer, useStore.getState().audioLayerArmed)
useStore.subscribe((st, prev) => {
  if (st.audioLayer !== prev.audioLayer || st.audioLayerArmed !== prev.audioLayerArmed) audioLayer.sync(st.audioLayer, st.audioLayerArmed)
})

// The global REC pill : visible in the top bar while a take is rolling, so you
// can leave the Output page and tweak live. Click ■ to stop + save the take.
// Stop the running take and confirm WHERE it saved. The Output page shows its
// own banner, but the common path — start there, return, stop from the REC pill
// or the keyboard — had no confirmation at all; this toast fills that gap.
function stopRecordingWithToast(): void {
  void outputRecorder.stop().then((path) => {
    const why = outputRecorder.lastError
    if (path && !why) showToast('Recording saved · ' + (path.split(/[\\/]/).pop() ?? path))
    else if (path) showToast(`Recording stopped : ${why}. Kept what was captured · ${path.split(/[\\/]/).pop() ?? path}`, 'warn', 7000)
    else showToast(`Recording stopped${why ? ` : ${why}` : ''}. Nothing was saved.`, 'warn', 7000)
  })
}

function RecPill(): JSX.Element | null {
  const recording = useStore((s) => s.recording)
  const since = useStore((s) => s.recordingSince)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!recording) return
    const id = window.setInterval(() => tick((t) => t + 1), 500)
    return () => window.clearInterval(id)
  }, [recording])
  if (!recording) return null
  const sec = Math.max(0, (performance.now() - since) / 1000)
  const mm = Math.floor(sec / 60)
  const ss = String(Math.floor(sec % 60)).padStart(2, '0')
  return (
    <button
      onClick={stopRecordingWithToast}
      className="flex shrink-0 items-center gap-1.5 rounded border border-red-500/60 bg-red-500/15 px-2 py-1 font-mono text-[11px] text-red-400 transition-colors hover:bg-red-500/30"
      title="Recording the output (keeps rolling while you tweak) : click to stop + save"
    >
      <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
      REC {mm}:{ss} ■
    </button>
  )
}


// fireSelectedRandomize lives in commands.ts now : the R shortcut, the
// Transport button and a learned MIDI pad all fire the same implementation.

// Small status pip : when embodied control is live it shows a pulsing red
// "camera on" dot (a privacy tell) and doubles as a shortcut to the Body page.
// Only over the full-page views (Sonify, Output, World, Sequence, Resolume),
// which hide the toolbar, in their lower right corner : on the main view the
// toolbar's lit Body button is the tell (the pip covered its tap-tempo end).
function BodyPip(): JSX.Element | null {
  const enabled = useStore((s) => s.bodyControl.enabled)
  const pageOpen = useStore((s) => s.bodyPageOpen)
  const overPage = useStore((s) => (s.sonifyPageOpen && !s.sonifyPageWindow) || (s.outputPageOpen && !s.outputPageWindow) || s.worldPageOpen || (s.sequencePageOpen && !s.sequencePageWindow) || s.resolumePageOpen || s.sourceEditorOpen || s.lightsPageOpen)
  const setPage = useStore((s) => s.setBodyPageOpen)
  const [live, setLive] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const id = window.setInterval(() => {
      const b = bodyBus.status()
      setLive(b.hands || b.pose || b.face)
    }, 300)
    return () => window.clearInterval(id)
  }, [enabled])
  if (!enabled || pageOpen || !overPage) return null
  return (
    <button
      onClick={() => setPage(true)}
      title="Embodied control is live (camera on). Click for the Body page (B)."
      className="fixed bottom-2 right-2 z-[60] flex items-center gap-1.5 rounded-full border border-border bg-panel/90 px-2.5 py-1 font-mono text-[10px] text-muted shadow-lg backdrop-blur hover:text-text"
    >
      <span className={`h-2 w-2 rounded-full ${live ? 'animate-pulse bg-red-500' : 'bg-yellow-500'}`} />
      BODY
    </button>
  )
}

export default function App(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  // The preview's height when you set it (drag the bar under it; null : it takes
  // what the panels below leave, as it always did), and the big preview (V : the
  // panels under it folded away).
  const [previewH, setPreviewH] = useState<number | null>(() => {
    try { const n = Number(localStorage.getItem('opsia.previewH')); return Number.isFinite(n) && n >= 80 ? n : null } catch { return null }
  })
  const [bigPreview, setBigPreview] = useState(false)
  // a search pick (Ctrl/Cmd+K) reaching a control under the preview unfolds them
  useEffect(() => {
    registerShowPanels(() => setBigPreview(false))
    return () => registerShowPanels(null)
  }, [])
  // the last Assemble folder's corpus, from the cache, a few seconds after
  // launch : an Assemblage on a layer can be varied without opening the tab
  useEffect(() => loadCorpusAtLaunch(), [])
  const previewRef = useRef<HTMLDivElement | null>(null)
  usePictureToastDock(previewRef)
  useSliderLens()
  const previewColRef = useRef<HTMLElement | null>(null)
  const compositorRef = useRef<Compositor | null>(null)
  // the preview canvas as an input (Marbling's drops) : nothing happens unless a
  // source that takes the pointer is on the picture
  useEffect(() => {
    const cv = canvasRef.current
    return cv ? attachPreviewPointer(cv) : undefined
  }, [])
  // Metasurface : last-nearest scene index, so a structure jump (a new nearest)
  // crossfades instead of snapping. -1 = surface inactive / nothing placed.
  const surfaceNearest = useRef(-1)
  // Draw sequencer playback state (loop-local, off the store to avoid per-frame
  // React churn). phase wraps in [0,∞); jump* hold a random-teleport target
  // between refreshes; lastStoreT throttles the pad-cursor visual write.
  // Context's light path playhead (same model, its own phase).
  const lightSeq = useRef(newPlayhead())
  const surfaceSeq = useRef({
    phase: 0,
    lastT: 0,
    jumpActive: false,
    jumpTarget: 0.5,
    lastJumpT: 0,
    lastStoreT: 0
  })
  // Cursor-motion tracking for the structure crossfade : previous position + time
  // (to derive speed) and the last fade's start (to rate-limit re-fires). Hysteresis
  // + speed-aware duration keep boundary crossings smooth and stop jump from
  // machine-gunning 250 ms fades.
  const surfaceMove = useRef({ x: 0.5, y: 0.5, t: 0, lastFadeT: 0 })
  const theme = useStore((s) => s.theme)
  const setTheme = useStore((s) => s.setTheme)
  // MIDI Learn + Flush moved up to the top bar (World moved down to the Transport).
  const midiLearnMode = useStore((s) => s.midiLearnMode)
  const setMidiLearnMode = useStore((s) => s.setMidiLearnMode)
  const [flushFlashing, flushFlash] = useFlash()
  // The keyboard cheat-sheet (`?`). A ref shadows the state so the mount-once
  // keydown handler can read "is it open?" for the Esc path without a stale closure.
  const [helpOpen, setHelpOpen] = useState(false)
  const helpOpenRef = useRef(false)
  useEffect(() => {
    helpOpenRef.current = helpOpen
  }, [helpOpen])
  const name = useStore((s) => s.name)
  const setName = useStore((s) => s.setName)
  const uiZoom = useStore((s) => s.uiZoom)
  const setUiZoom = useStore((s) => s.setUiZoom)
  const rightView = useStore((s) => s.rightView)
  // The right column : exactly as wide as its seven tabs need on ONE line,
  // measured from the tab row itself (the system monospace differs per computer :
  // Consolas, Menlo...), unless the handle was dragged : that width is kept
  // (opsia.layersWidthSet). A double-click on the handle goes back to fitting.
  // 0 = fit. Widths saved before this (always written, dragged or not) fit again.
  const [layersWidth, setLayersWidth] = useState<number>(() => {
    if (localStorage.getItem('opsia.layersWidthSet') !== '1') return 0
    const saved = Number(localStorage.getItem('opsia.layersWidth'))
    return Number.isFinite(saved) && saved >= 240 ? saved : 0
  })
  const [fitWidth, setFitWidth] = useState(0)
  const columnWidth = layersWidth || fitWidth || 320
  const dragColumn = useCallback((w: number): void => {
    setLayersWidth(w)
    localStorage.setItem('opsia.layersWidth', String(w))
    localStorage.setItem('opsia.layersWidthSet', '1')
  }, [])
  const fitColumn = useCallback((): void => {
    setLayersWidth(0)
    localStorage.removeItem('opsia.layersWidthSet')
  }, [])

  // Crash recovery : on launch, if the previous run didn't shut down cleanly and
  // a rotating autosave snapshot exists, offer to restore the most recent one.
  // (main writes a `.running` sentinel + a 60s snapshot; without this prompt the
  // recovered work sat unreachable in <userData>/autosave.)
  const [crashEntry, setCrashEntry] = useState<AutosaveEntry | null>(null)
  // "Save changes?" (sessionGuard) : one pending question at a time.
  const [leaveAsk, setLeaveAsk] = useState<{ title: string; detail: string; done: (c: LeaveChoice) => void } | null>(null)
  useEffect(() => {
    registerSessionAsker(
      (title, detail) =>
        new Promise<LeaveChoice>((resolve) => {
          setLeaveAsk({ title, detail, done: (c) => { setLeaveAsk(null); resolve(c) } })
        })
    )
    // The fresh boot (a new random start) is nothing to ask about.
    const t = setTimeout(() => markClean(), 1200)
    return () => {
      registerSessionAsker(null)
      clearTimeout(t)
    }
  }, [])
  // "Add its scenes too?" (Add a session as scenes) : Yes / No.
  const [scenesAsk, setScenesAsk] = useState<{ title: string; detail: string; done: (yes: boolean) => void } | null>(null)
  useEffect(() => {
    registerScenesAsker(
      (title, detail) =>
        new Promise<boolean>((resolve) => {
          setScenesAsk({ title, detail, done: (yes) => { setScenesAsk(null); resolve(yes) } })
        })
    )
    return () => registerScenesAsker(null)
  }, [])
  useEffect(() => {
    let cancelled = false
    void window.api
      .autosaveCrashCheck()
      .then(async (res) => {
        if (cancelled || !res?.crashed || res.entries.length === 0) return
        // An installation never waits on a question : after a power cut or a
        // self-heal reload it just boots its session again.
        const k = await window.api.kioskConfig().catch(() => null)
        if (!cancelled && !k?.kiosk) setCrashEntry(res.entries[0])
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  // ── MIDI (Meta Controller CC learn + routing) ───────────────────────
  useEffect(() => {
    initMidi()
  }, [])

  // ── The agent connection (MCP) : off unless turned on in the Connect tab ──
  useEffect(() => initAgent(), [])

  // ── OSC input (Pandore plays the instrument) ────────────────────────
  useEffect(() => {
    const unsub = initOscInput()
    // Restore the saved listen state (starts the listener if it was on).
    void applyOscListen()
    // Restore outbound feedback (starts the diff-and-send loop if it was on).
    applyOscOutput()
    // Stream values to OSCQuery WS clients while any are attached.
    const unsubWs = initOscQueryStream()
    // Count (and, while a monitor is open, keep) what comes in.
    const unsubMon = installOscMonitor()
    return () => {
      unsub()
      unsubWs()
      unsubMon()
    }
  }, [])
  // Resolume mapper : its send loop runs whether or not the page is open.
  const resoEnabled = useStore((s) => s.resolume.enabled)
  const resoRate = useStore((s) => s.resolume.rateHz)
  useEffect(() => {
    applyResolume()
  }, [resoEnabled, resoRate])
  // The dataflou mesh : values in and out while the node runs (in main), and the
  // node itself started / renamed / stopped as the section's settings change.
  useEffect(() => initDataflou(), [])
  const dfEnabled = useStore((s) => s.dataflou.enabled)
  const dfLabel = useStore((s) => s.dataflou.label)
  const dfUniverse = useStore((s) => s.dataflou.universe)
  const dfScene = useStore((s) => !!s.dataflou.sceneRecall)
  // (joined : a stable string, so a new array with the same choices does nothing)
  const dfPublish = useStore((s) => s.dataflou.publish.join('\n'))
  useEffect(() => {
    void applyDataflou()
  }, [dfEnabled, dfLabel, dfUniverse, dfPublish, dfScene])

  // ── MIDI output : start/stop the clock as the output device or clock toggle
  //    changes (BPM is read live by the scheduler). Halt on teardown. ───────
  const midiOutputName = useStore((s) => s.midiOutputName)
  const midiClockOut = useStore((s) => s.midiClockOut)
  useEffect(() => {
    midi.applyOutputConfig()
  }, [midiOutputName, midiClockOut])
  useEffect(() => () => midi.haltClock(), [])

  // ── Output window : reset our flag if the user closes it directly ──────
  const outputActive = useStore((s) => s.outputActive)
  useEffect(() => {
    return window.api.onOutputClosed(() => useStore.getState().setOutputActive(false))
  }, [])

  // The pixel port to the output window (see main's MessageChannelMain), held by
  // a relay worker (workers/streamRelay.ts) so the cross-process copy of each
  // frame happens off the render thread. `streamInFlight` : frames handed to it
  // and not yet posted; past two, a frame is skipped instead of piling up.
  const streamRelayRef = useRef<Worker | null>(null)
  const streamInFlight = useRef(0)
  // NDI : the frame pipe to the sender (the preload), and when the last capture
  // was queued (the grid the rate steps on).
  const ndiPortRef = useRef<MessagePort | null>(null)
  const ndiLastKick = useRef(0)
  // The long-edge cap for the streamed frame : the output window reports its
  // native drawing-buffer size back over the port, and we stream at exactly that
  // — never larger (a 4K readback is 32MB/frame and memory-bound; the projector
  // can't show more than its own pixels anyway) nor upscaled-soft (a 1080p stream
  // on a 1440p panel). 1920 is a safe default for the first frames before the
  // output has reported in.
  const outCapRef = useRef({ w: 1920, h: 1920 })
  useEffect(() => {
    const onMsg = (e: MessageEvent): void => {
      if (e.data === 'opsia:pixelport' && e.ports[0]) {
        if (!streamRelayRef.current) {
          const relay = new StreamRelay()
          relay.onmessage = (m: MessageEvent): void => {
            const d = m.data as { t: string; data?: { type?: string; w?: number; h?: number } }
            if (d.t === 'sent') streamInFlight.current = Math.max(0, streamInFlight.current - 1)
            else if (d.t === 'out' && d.data?.type === 'outsize' && d.data.w && d.data.h) outCapRef.current = { w: d.data.w, h: d.data.h }
          }
          streamRelayRef.current = relay
        }
        streamInFlight.current = 0
        streamRelayRef.current.postMessage({ t: 'port', port: e.ports[0] }, [e.ports[0]])
      }
    }
    window.addEventListener('message', onMsg)
    // Ask the preload to hand over the port (handshake — order-independent).
    window.postMessage('opsia:want-pixelport', '*')
    return () => {
      window.removeEventListener('message', onMsg)
      streamRelayRef.current?.terminate()
      streamRelayRef.current = null
    }
  }, [])

  // ── NDI : push the config whenever it changes (on/off, name, groups,
  //    network) and mirror the status it streams back. The sender lives in this
  //    window's preload; frames reach it from the render loop, and come back
  //    (transferred, no copy) once NDI is done with them, to be refilled.
  const ndiCfg = useStore((s) => s.ndi)
  useEffect(() => {
    const merge = (st: NdiStatus): void => {
      useStore.getState().setNdiStatus({
        ...st, captured: ndiCap.last.captured, skipped: ndiCap.last.skipped, dropped: st.dropped + ndiCap.last.late,
        path: ndiCap.path, pathNote: ndiCap.note, latencyMs: Math.round(ndiCap.lat)
      })
    }
    void window.api.ndiConfigure(ndiCfg).then(merge).catch(() => {})
    if (!ndiCfg.enabled) {
      compositorRef.current?.captureRelease('ndi')
      gpuCapture.stop()
      ndiCap.reset()
    }
    // The sender's status, once a second, with what its captures came to here.
    return window.api.onNdiStatus((st) => {
      ndiCap.roll(performance.now())
      merge(st)
    })
  }, [ndiCfg])
  useEffect(() => {
    // The frame pipe to the sender : a private MessageChannel from the preload
    // (window messages would be deserialized by every listener in both worlds).
    const onMsg = (e: MessageEvent): void => {
      if (e.data?.t !== 'opsia:ndiport' || e.data.kind !== 'page' || !e.ports[0]) return
      try { ndiPortRef.current?.close() } catch { /* ignore */ }
      const port = e.ports[0]
      port.onmessage = (m: MessageEvent): void => {
        const d = m.data as { t?: string; buf?: ArrayBuffer } | null
        if (d?.t === 'return' && d.buf) compositorRef.current?.captureRecycle('ndi', d.buf)
      }
      ndiPortRef.current = port
    }
    window.addEventListener('message', onMsg)
    window.postMessage({ t: 'opsia:want-ndiport', kind: 'page' }, '*')
    return () => {
      window.removeEventListener('message', onMsg)
      try { ndiPortRef.current?.close() } catch { /* ignore */ }
      ndiPortRef.current = null
    }
  }, [])

  // ── Spout / Syphon : the frame pipe to the sender in this window's preload
  //    (private MessageChannel, transfers). Frames come from the render loop's
  //    'share' capture : the CLEAN picture (before keystone), like NDI's; buffers
  //    come back to be refilled. The main-process fallback gets them over IPC.
  const sharePortRef = useRef<MessagePort | null>(null)
  const shareTurn = useRef(1)
  useEffect(() => {
    const onMsg = (e: MessageEvent): void => {
      if (e.data?.t !== 'opsia:shareport' || e.data.kind !== 'page' || !e.ports[0]) return
      try { sharePortRef.current?.close() } catch { /* ignore */ }
      const port = e.ports[0]
      port.onmessage = (m: MessageEvent): void => {
        const d = m.data as { t?: string; buf?: ArrayBuffer } | null
        if (d?.t === 'return' && d.buf) compositorRef.current?.captureRecycle('share', d.buf)
      }
      sharePortRef.current = port
    }
    window.addEventListener('message', onMsg)
    window.postMessage({ t: 'opsia:want-shareport', kind: 'page' }, '*')
    return () => {
      window.removeEventListener('message', onMsg)
      try { sharePortRef.current?.close() } catch { /* ignore */ }
      sharePortRef.current = null
    }
  }, [])
  const ndiActive = useStore((s) => s.ndiActive)
  const shareActive = useStore((s) => s.shareActive)
  const outputPageOpen = useStore((s) => s.outputPageOpen)
  const lightsPageOpen = useStore((s) => s.lightsPageOpen)
  const outputPageWindow = useStore((s) => s.outputPageWindow)
  const complexPageOpen = useStore((s) => s.complexPageOpen)
  const complexPageWindow = useStore((s) => s.complexPageWindow)
  const domeViewWindow = useStore((s) => s.domeViewWindow)
  const sonifyPageOpen = useStore((s) => s.sonifyPageOpen)
  const sonifyPageWindow = useStore((s) => s.sonifyPageWindow)
  const renderScale = useStore((s) => s.renderScale)
  const compW = useStore((s) => s.compW)
  const compH = useStore((s) => s.compH)
  const worldPageOpen = useStore((s) => s.worldPageOpen)
  const sourceEditorOpen = useStore((s) => s.sourceEditorOpen)
  // Your own shaders (the Shaders folder) : entered at start, the menus list them;
  // Alt+E (Cmd+Option+E on a Mac; caught in the main process) opens the Source Editor.
  useEffect(() => {
    let alive = true
    void (window.api.shadersList?.() ?? Promise.resolve(null)).then((list) => {
      if (!alive) return
      if (Array.isArray(list)) {
        const st = useStore.getState()
        const infos = list.map((f) => registerUserShader(f.name, f.source))
        const sessionOnly = st.userShaders.filter((u) => u.fromSession && !infos.some((i) => i.id === u.id))
        st.setUserShaders([...infos, ...sessionOnly])
      }
      markUserShadersReady() // the installation boot loads its session now
    }, () => { if (alive) markUserShadersReady() })
    const off = window.api.onAppShortcut?.((n) => {
      if (n === 'sourceEditor') { const st = useStore.getState(); st.setSourceEditorOpen(!st.sourceEditorOpen) }
    })
    return () => { alive = false; off?.() }
  }, [])
  const sequencePageOpen = useStore((s) => s.sequencePageOpen)
  const sequencePageWindow = useStore((s) => s.sequencePageWindow)
  const bodyPageOpen = useStore((s) => s.bodyPageOpen)
  const bodyPageWindow = useStore((s) => s.bodyPageWindow)
  const resolumePageOpen = useStore((s) => s.resolumePageOpen)
  const domeOn = useStore((s) => s.dome.enabled)
  const domeRes = useStore((s) => s.dome.res)
  // The preview as the 3D dome (right-click it, or Shift+V) : only while the dome
  // is on. Under a page that covers the preview, the viewer rests.
  const previewDome = useStore((s) => s.previewDome)
  const preview3d = domeOn && previewDome
  const previewCovered = useStore(
    (s) =>
      (s.outputPageOpen && !s.outputPageWindow) || (s.complexPageOpen && !s.complexPageWindow) || s.lightsPageOpen ||
      (s.sonifyPageOpen && !s.sonifyPageWindow) || s.worldPageOpen || s.sourceEditorOpen ||
      (s.sequencePageOpen && !s.sequencePageWindow) || (s.bodyPageOpen && !s.bodyPageWindow) || s.resolumePageOpen
  )
  const [previewMenu, setPreviewMenu] = useState<{ x: number; y: number } | null>(null)
  useEffect(() => { if (!domeOn) setPreviewMenu(null) }, [domeOn])
  // Spout / Syphon off : release the capture's GPU buffers.
  useEffect(() => {
    if (shareActive) return
    compositorRef.current?.captureRelease('share')
    gpuShare.stop()
  }, [shareActive])

  // ── Embodied control : drive the MediaPipe tracker from the (machine-local)
  //    bodyControl config, and route discrete gestures to actions. The tracker
  //    opens the camera only when enabled (opt-in) ; a `body` modulator reads the
  //    bus directly (via the modulation engine), so continuous features need no
  //    wiring here. ───────
  const bodyControl = useStore((s) => s.bodyControl)
  useEffect(() => {
    void bodyTracker.setConfig(bodyControl)
  }, [bodyControl])
  useEffect(() => () => bodyTracker.stop(), []) // release the camera on unmount
  useEffect(() => {
    // Drain gesture onsets each frame and fire the user's rules (single gesture or
    // two-gesture combos). Each rule that fires runs its action (if any) AND, when
    // OSC out is on, sends an OSC bang to /body/<its osc name>. A rule may carry
    // only OSC (action 'none') to play the sound side without touching the picture.
    // Cheap when the tracker is off (the queue is empty). Reads config live, so
    // re-binding takes effect without re-subscribing.
    const COMBO_MS = 550 // how close two gestures must land to count as a combo
    const recent: Partial<Record<BodyGesture, number>> = {}
    // Exclusive combos hold a gesture's single action back this long, to see if a
    // combo consumes it first (then the single is suppressed).
    const pending: Array<{ g: BodyGesture; due: number }> = []
    const within = (t: number | undefined, now: number): boolean => t != null && t > 0 && now - t <= COMBO_MS
    const oscSafe = (s: string): string => (s || 'rule').replace(/[^A-Za-z0-9_]/g, '_')
    // (to every destination that takes the Body rules' OSC)
    const sendOsc = (addr: string): void => {
      for (const d of destsFor('body')) {
        try { void sendOscMsg(d.host, d.port, addr, [{ type: 'i', value: 1 }]) } catch { /* socket busy */ }
      }
    }
    type Rule = ReturnType<typeof useStore.getState>['bodyControl']['rules'][number]
    const fireRule = (r: Rule, oscOut: boolean): void => {
      bodyBus.fireRule(r.id)
      if (r.action && r.action !== 'none') fireTrigger(r.action)
      if (oscOut) sendOsc(`/body/${oscSafe(r.osc || r.name)}`)
    }
    const fireSingles = (g: BodyGesture, bc: ReturnType<typeof useStore.getState>['bodyControl']): void => {
      for (const r of bc.rules) {
        if (r.enabled && !r.g2 && r.g1 === g) fireRule(r, bc.oscOut)
      }
    }
    let raf = 0
    const tick = (): void => {
      raf = requestAnimationFrame(tick)
      const now = performance.now()
      const bc = useStore.getState().bodyControl
      // Fire any held-back singles whose look-ahead elapsed without a combo.
      for (let i = pending.length - 1; i >= 0; i--) {
        if (now >= pending[i].due) { fireSingles(pending[i].g, bc); pending.splice(i, 1) }
      }
      const gs = bodyBus.drainGestures()
      if (gs.length === 0) return
      // Gestures that belong to an enabled EXCLUSIVE combo : their singles wait.
      const excl = new Set<BodyGesture>()
      for (const r of bc.rules) {
        if (r.enabled && r.g2 && r.exclusive) { excl.add(r.g1); excl.add(r.g2) }
      }
      for (const g of gs) {
        let consumed = false // g just completed an exclusive combo → suppress its single
        for (const r of bc.rules) {
          if (!r.enabled || !r.g2) continue
          const hit = r.combo === 'then'
            ? (g === r.g2 && within(recent[r.g1], now))
            : ((g === r.g1 && within(recent[r.g2], now)) || (g === r.g2 && within(recent[r.g1], now)))
          if (!hit) continue
          fireRule(r, bc.oscOut)
          if (r.combo === 'then') recent[r.g1] = 0
          else { recent[r.g1] = 0; recent[r.g2] = 0 }
          if (r.exclusive) {
            consumed = true
            for (let i = pending.length - 1; i >= 0; i--) if (pending[i].g === r.g1 || pending[i].g === r.g2) pending.splice(i, 1)
          }
        }
        if (consumed) { /* single swallowed by the exclusive combo */ }
        else if (excl.has(g)) pending.push({ g, due: now + COMBO_MS })
        else fireSingles(g, bc)
        recent[g] = now
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  // ── Kiosk / installation mode : on launch (`--kiosk [--session=…] [--display=…]`)
  //    boot the given session and fullscreen the output on the chosen display.
  //    Renderer-crash self-heal is handled main-side. Runs once.
  //
  //    We deliberately do NOT minimize the operator window : it is the render
  //    SOURCE (it runs the WebGL engine and streams each finished frame to the
  //    output window over a MessagePort). A minimized window is document.hidden,
  //    which pauses its requestAnimationFrame — so minimizing it froze the stream
  //    and the projector went black. Left un-minimized it keeps painting behind
  //    the fullscreen output (occlusion throttling is already disabled via the
  //    command-line switches in main), so the output shows live frames. On a
  //    single display the fullscreen output covers the operator UI anyway. Escape
  //    with Esc / O (output window) or Ctrl+Shift+O (global). ───────
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const k = await window.api.kioskConfig().catch(() => null)
      if (cancelled || !k?.kiosk) return
      kioskMode = true // an installation never stops on a "Save changes?" dialog
      if (glassEnabled()) setGlassEnabled(false, false) // nobody is at its controls : the frames go to the picture
      if (k.sessionPath) {
        try {
          // your shaders first : the session's own versions of them stay its own
          // (loaded before, a file's version replaced the one it was saved with)
          await Promise.race([userShadersReady, new Promise((r) => setTimeout(r, 5000))])
          const s = await window.api.sessionLoad(k.sessionPath)
          if (s) {
            const st = useStore.getState()
            dropContinuous() // (a fader queued for the old session must not land in this one)
            st.loadSession(s)
            st.setSessionPath(k.sessionPath)
            // The installation plays its sound as it was saved : Sonify and its
            // step sequence come on with the picture (a normal load never starts it).
            if (s.sonifyOn) st.setSonify({ ...useStore.getState().sonify, on: true })
            if (s.soniSeqOn) st.setSoniSeqOn(true)
            if (s.soniKeySeqOn) st.setSoniKeySeqOn(true)
            if (s.ruleSeqOn) st.setRuleSeqOn(true)
            // and its scene auto-pilot, if it was running when saved (a load by
            // hand opens it paused)
            if (s.sequence?.running) st.setSequence({ enabled: true, running: true })
            // and its Audio Layer's live inputs open : an installation runs
            // unattended (a session opened by hand leaves them closed)
            st.armAudioLayer()
            markClean()
          }
        } catch { /* keep the fresh boot */ }
      }
      // the Filter voice's line-in too, for good (no one is there to open it
      // again after a scene or a sequencer step)
      sonifyEngine.armLineIn(true)
      await openKioskOutput(!!k.windowed)
    })()
    // The output closed without the exit hatch (a stray key, a crash it could not
    // survive) : main asks for it again a few seconds later.
    const off = window.api.onKioskReopenOutput(() => {
      void window.api.kioskConfig().then((k) => openKioskOutput(!!k?.windowed)).catch(() => {})
    })
    return () => {
      cancelled = true
      off()
    }
  }, [])

  // ── A reload (a crash self-heal, Ctrl+R) while an output window is open : it
  //    is still there, so stream to it again (main hands over a fresh frame link).
  useEffect(() => {
    void window.api.outputIsOpen().then((open) => {
      if (open) useStore.getState().setOutputActive(true)
    }).catch(() => {})
  }, [])

  // ── Installation exit : when the operator breaks out of a running install
  //    (Esc / O in the output, or Ctrl+Shift+O), tell them how to stop it
  //    launching again next time. ───────
  useEffect(() => {
    return window.api.onKioskExited(() => {
      useStore.setState({ complexLive: false }) // (its screens close; the next launch brings them back)
      showToast('Exited installation mode. Turn off "Enable on next restart" in Output → Installation to stop it launching again.', 'warn', 8000)
    })
  }, [])

  // ── HIVE output (sender) : start the HEVC encoder + TCP fan-out ───────
  const hiveOutActive = useStore((s) => s.hiveOutActive)
  const hiveOutPort = useStore((s) => s.hiveOutPort)
  useEffect(() => {
    if (!hiveOutActive) return
    let cancelled = false
    const canvas = canvasRef.current
    ;(async () => {
      const ok = canvas && (await hiveEncoder.start(canvas.width, canvas.height))
      if (cancelled) {
        hiveEncoder.stop()
        return
      }
      if (!ok) {
        // No WebCodecs HEVC encoder for this size on this host : say which, flip back.
        const big = !!canvas && canvas.width * canvas.height > 3840 * 2160
        showToast(
          big
            ? `HIVE can't encode ${canvas!.width}×${canvas!.height} here (the hardware encoder stops at 3840×2160) : lower the render size or turn the dome off`
            : 'HIVE output needs a hardware HEVC encoder : none on this machine',
          'warn',
          7000
        )
        useStore.getState().setHiveOutActive(false)
        return
      }
      await window.api.hiveOutStart(hiveOutPort)
    })()
    // New receivers connect → main asks for a keyframe so they can start.
    const unsub = window.api.onHiveForceKey(() => hiveEncoder.requestKeyFrame())
    return () => {
      cancelled = true
      unsub()
      hiveEncoder.stop()
      void window.api.hiveOutStop()
    }
  }, [hiveOutActive, hiveOutPort])

  // ── Audio ingest (Slab 1) : drive the audio bus from OSC + local input ─
  const audioEnabled = useStore((s) => s.audioEnabled)
  const audioSource = useStore((s) => s.audioSource)
  const audioDeviceId = useStore((s) => s.audioDeviceId)
  const audioDeviceLabel = useStore((s) => s.audioDeviceLabel)
  // (a new sample rate or buffer reopens the input on it)
  const audioFormatKey = useStore((s) => `${s.audioFormat.rate}:${s.audioFormat.frames}`)
  useEffect(() => {
    if (!audioEnabled) {
      audioBus.mode = 'off'
      audioBus.stopLocal()
      return
    }
    audioBus.mode = audioSource
    // The local Web Audio input runs when the source uses it (local or both).
    const wantLocal = audioSource === 'local' || audioSource === 'both'
    // (a device picked while the input runs reopens it : it used to wait for
    // the input to be switched off and on)
    const want = audioDeviceId ?? ''
    // (an open overtaken by another device or Audio off says nothing : the bus
    // let it go)
    let current = true
    if (wantLocal && (!audioBus.localActive || audioBus.requested !== want || (!audioBus.fromLayer && audioBus.openedFormat !== audioBus.formatWanted))) {
      void audioBus.startLocal(audioDeviceId, audioDeviceLabel).then((ok) => {
        if (!current) return
        // (said in Both too : there it fell back to nothing, silently)
        if (!ok) showToast('Could not open the audio input : check the device and the system\'s microphone permission', 'warn', 6000)
        else if (audioBus.opened === 'default')
          showToast(`The audio input you chose${audioDeviceLabel ? ` (${audioDeviceLabel})` : ''} is not here : listening to the default input`, 'warn', 6000)
        // found again by its name under a new id : remember that one
        else if (audioBus.requested !== want && audioBus.requested) useStore.getState().setAudioDeviceId(audioBus.requested, audioDeviceLabel)
      })
    } else if (!wantLocal) {
      audioBus.stopLocal()
    }
    return () => {
      current = false
      audioBus.mode = 'off'
    }
  }, [audioEnabled, audioSource, audioDeviceId, audioDeviceLabel, audioFormatKey])

  // ── Audio monitoring / passthrough : push the (machine-local) monitor config
  //    to the bus. It re-applies to a fresh input on its own (startLocal reads
  //    the stored state), so no re-open is needed on a device change. ───────
  const audioMonitor = useStore((s) => s.audioMonitor)
  const audioMonitorLevel = useStore((s) => s.audioMonitorLevel)
  const audioMonitorSink = useStore((s) => s.audioMonitorSink)
  useEffect(() => {
    audioBus.setMonitor(audioMonitor, audioMonitorLevel)
  }, [audioMonitor, audioMonitorLevel])
  useEffect(() => {
    audioBus.setMonitorSink(audioMonitorSink)
  }, [audioMonitorSink])
  // USB-noise denoiser : push on/off + the learned notch profile.
  const audioDenoise = useStore((s) => s.audioDenoise)
  const audioDenoiseNotches = useStore((s) => s.audioDenoiseNotches)
  useEffect(() => {
    audioBus.setDenoise(audioDenoise)
  }, [audioDenoise])
  useEffect(() => {
    audioBus.setNotches(audioDenoiseNotches)
  }, [audioDenoiseNotches])

  // ── Undo/redo (100 levels) + keyboard shortcuts ─────────────────────
  useEffect(() => {
    const unsub = initUndo()
    const onKey = (e: KeyboardEvent): void => {
      // Don't hijack typing in inputs for zoom keys; undo is safe globally.
      // Covers <input>, <textarea>, <select>, and any contentEditable region so
      // bare-letter shortcuts (p/c/m/o/… and 1–9) never eat a typed character.
      const el = e.target as HTMLElement | null
      const inField =
        el?.tagName === 'INPUT' ||
        el?.tagName === 'TEXTAREA' ||
        el?.tagName === 'SELECT' ||
        el?.isContentEditable === true
      // The Source Editor covers the app : its keys are its own (Esc closes it,
      // Ctrl/Cmd+S saves the shader), nothing under it fires.
      if (useStore.getState().sourceEditorOpen && e.key !== 'Escape') return
      // Ctrl/Cmd+K : search everything (a palette; again : close it). Even from
      // a field, like Ctrl+S. Bare K stays the Resolume mapper.
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        toggleSearch()
        return
      }
      // ? : the keyboard cheat-sheet (Shift+/ on most layouts). Toggles.
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key === '?') {
        e.preventDefault()
        setHelpOpen((o) => !o)
        return
      }
      // Bare 1–9: recall scenes (the playing-surface shortcut).
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && /^[1-9]$/.test(e.key)) {
        const st = useStore.getState()
        const scene = st.scenes[Number(e.key) - 1]
        if (scene) {
          e.preventDefault()
          st.recallScene(scene.id)
        }
        return
      }
      // Bare 0: PANIC FLUSH — empty every self-feeding buffer (feedback + stateful
      // native nodes) so a runaway feedback / stuck mosh recovers without a reload.
      // (Ctrl+0 is the separate UI-zoom reset, handled in the modifier block.)
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key === '0') {
        e.preventDefault()
        firePanic()
        flushFlash() // match the top-bar Flush button's click feedback
        showToast('Panic flush : buffers emptied', 'warn')
        return
      }
      // P: open the Vibe Palette in the Inspector · Shift+P: cycle its presets.
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 'p') {
        e.preventDefault()
        if (e.shiftKey) cycleVibePreset()
        else openVibeInInspector()
        return
      }
      // C: open Context in the Inspector · Shift+C: cycle its presets.
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 'c') {
        e.preventDefault()
        if (e.shiftKey) cycleContextPreset()
        else openContextInInspector()
        return
      }
      // Shift+V: the preview as the 3D dome (the dome on), and back to the flat master.
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 'v') {
        e.preventDefault()
        const st = useStore.getState()
        if (st.dome.enabled) st.setPreviewDome(!st.previewDome)
        else showToast('The 3D dome preview needs the dome on (Output, Fulldome or Ctrl+F)', 'warn')
        return
      }
      // V: the big preview (the panels under it folded away), and back.
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 'v') {
        e.preventDefault()
        setBigPreview((b) => !b)
        return
      }
      // M: swap the layer strips for the compact Mixer surface (and back).
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 'm') {
        e.preventDefault()
        useStore.getState().toggleMixerView()
        return
      }
      // Shift+O: Complex Output, in its own window (raised when it is open).
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        useStore.getState().setComplexPageOpen(true)
        return
      }
      // O: open/close the Output / Mapping view (in the app). While it is in its
      // own window, O brings that window up (it closes from its title bar or
      // its close button).
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        const st = useStore.getState()
        st.setOutputPageOpen(st.outputPageWindow || !st.outputPageOpen)
        return
      }
      // T: open/close the Lights page (DMX fixtures mapped on the picture).
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 't') {
        e.preventDefault()
        const st = useStore.getState()
        st.setLightsPageOpen(!st.lightsPageOpen)
        return
      }
      // W: open/close the World editor.
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 'w') {
        e.preventDefault()
        const st = useStore.getState()
        st.setWorldPageOpen(!st.worldPageOpen)
        return
      }
      // Q: open/close the Sequence (macro-form) page. While it is in its own
      // window, Q brings that window up.
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 'q') {
        e.preventDefault()
        const st = useStore.getState()
        st.setSequencePageOpen(st.sequencePageWindow || !st.sequencePageOpen)
        return
      }
      // S : the Sonify page (image-to-sound engine). While it is in its own
      // window, S brings that window up (as O does the Output page's).
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 's') {
        e.preventDefault()
        const st = useStore.getState()
        st.setSonifyPageOpen(st.sonifyPageWindow || !st.sonifyPageOpen)
        return
      }
      // K : the Resolume OSC mapper page.
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        const st = useStore.getState()
        st.setResolumePageOpen(!st.resolumePageOpen)
        return
      }
      // B : the Body page (embodied control : MediaPipe Hands + Pose). While it
      // is in its own window, B brings that window up.
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        const st = useStore.getState()
        st.setBodyPageOpen(st.bodyPageWindow || !st.bodyPageOpen)
        return
      }
      // Bare letters: view / panel shortcuts (guarded against typing in fields).
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !inField) {
        const k = e.key.toLowerCase()
        // L: toggle MIDI Learn from anywhere (any tab / full-page overlay), so
        // you can arm bindings without hunting for the top-bar button.
        if (k === 'l') {
          e.preventDefault()
          const st = useStore.getState()
          st.setMidiLearnMode(!st.midiLearnMode)
          return
        }
        // F: switch the right column to Finishing.
        if (k === 'f') {
          e.preventDefault()
          useStore.getState().setRightView('finishing')
          return
        }
        // G: switch the right column to Feel (the global macros).
        if (k === 'g') {
          e.preventDefault()
          useStore.getState().setRightView('feel')
          return
        }
        // E: show/hide the assemble (automatic editor) tab.
        if (k === 'e') {
          e.preventDefault()
          const st = useStore.getState()
          st.setRightView(st.rightView === 'assemble' ? 'layers' : 'assemble')
          return
        }
        // A: show/hide the Connect tab.
        if (k === 'a') {
          e.preventDefault()
          const st = useStore.getState()
          st.setRightView(st.rightView === 'io' ? 'layers' : 'io')
          return
        }
        // D / X / I: collapse-toggle the Modulation / Master-FX / Inspector panels.
        if (k === 'd') {
          e.preventDefault()
          useStore.getState().toggleSection('modulation')
          return
        }
        if (k === 'x') {
          e.preventDefault()
          useStore.getState().toggleSection('master')
          return
        }
        if (k === 'i') {
          e.preventDefault()
          useStore.getState().toggleSection('inspector')
          return
        }
        // R: fire the Transport's currently-selected Randomize.
        if (k === 'r') {
          e.preventDefault()
          fireSelectedRandomize()
          return
        }
        // H: freeze / hold the output (the same latch as the Transport ❄).
        if (k === 'h') {
          e.preventDefault()
          fireFreeze()
          return
        }
        // . : Black, the whole show to black over the Morph time (again : back),
        // the top bar's button (PowerPoint's own blackout key).
        if (k === '.') {
          e.preventDefault()
          useStore.getState().setBlack('toggle')
          return
        }
      }
      // Esc: close the cheat-sheet first if it's up (it sits above everything).
      if (e.key === 'Escape' && helpOpenRef.current) {
        e.preventDefault()
        setHelpOpen(false)
        return
      }
      // Esc: leave MIDI Learn mode first — it sits over every other surface.
      if (e.key === 'Escape' && useStore.getState().midiLearnMode) {
        e.preventDefault()
        useStore.getState().setMidiLearnMode(false)
        return
      }
      // Esc: close the VISUALLY topmost full-page overlay first — but NOT while a
      // text field is focused, so Escape cancels the field edit (World JSON, a
      // number input) instead of closing the page and discarding it. The overlays
      // render output → sonify → world → sequence, so sequence paints on top;
      // close them in that reverse (topmost-first) order.
      if (e.key === 'Escape' && !inField) {
        const st = useStore.getState()
        if (st.sourceEditorOpen) {
          e.preventDefault()
          st.setSourceEditorOpen(false)
          return
        }
        if (st.resolumePageOpen) {
          e.preventDefault()
          st.setResolumePageOpen(false)
          return
        }
        if (st.bodyPageOpen && !st.bodyPageWindow) {
          e.preventDefault()
          st.setBodyPageOpen(false)
          return
        }
        if (st.sequencePageOpen && !st.sequencePageWindow) {
          e.preventDefault()
          st.setSequencePageOpen(false)
          return
        }
        if (st.worldPageOpen) {
          e.preventDefault()
          st.setWorldPageOpen(false)
          return
        }
        if (st.sonifyPageOpen && !st.sonifyPageWindow) {
          e.preventDefault()
          st.setSonifyPageOpen(false)
          return
        }
        // (the Lights page sits over the Output page, under the others)
        if (st.lightsPageOpen) {
          e.preventDefault()
          st.setLightsPageOpen(false)
          return
        }
        if (st.complexPageOpen && !st.complexPageWindow) {
          e.preventDefault()
          st.setComplexPageOpen(false)
          return
        }
        if (st.outputPageOpen && !st.outputPageWindow) {
          e.preventDefault()
          st.setOutputPageOpen(false)
          return
        }
      }
      if (!(e.ctrlKey || e.metaKey)) return
      // Undo/redo apply to the app composition — but NOT while a text field is
      // focused, so Ctrl+Z there undoes the keystroke (native) instead of
      // reverting the last composition edit while the typo stays.
      if (!inField && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      } else if (!inField && e.key === 'y') {
        e.preventDefault()
        redo()
      } else if (e.key === 's' || e.key === 'S') {
        // Save the session in place (Save As the first time). Global : Ctrl/Cmd+S
        // is universally "save", so it fires even while an input is focused.
        // The Source Editor open : it saves the shader instead (its own key).
        if (useStore.getState().sourceEditorOpen) return
        e.preventDefault()
        void saveSession()
      } else if (!inField && (e.key === 'f' || e.key === 'F')) {
        // Fulldome output on / off (Output → Fulldome), from anywhere. A toast
        // says which : the whole output changes shape (a square domemaster).
        e.preventDefault()
        const st = useStore.getState()
        const on = !st.dome.enabled
        st.setDome({ enabled: on })
        showToast(on ? 'Fulldome on : the output is a domemaster' : 'Fulldome off : the output is flat again', 'ok', 2200)
      } else if (!inField && (e.key === '=' || e.key === '+')) {
        e.preventDefault()
        setUiZoom(useStore.getState().uiZoom + 0.05)
      } else if (!inField && e.key === '-') {
        e.preventDefault()
        setUiZoom(useStore.getState().uiZoom - 0.05)
      } else if (!inField && e.key === '0') {
        e.preventDefault()
        setUiZoom(1)
      }
    }
    window.addEventListener('keydown', onKey)
    // Ctrl + mousewheel zooms the whole UI (like the +/- buttons / Ctrl +/-),
    // matching dataFLOU. preventDefault stops the browser's own page zoom.
    const onWheel = (e: WheelEvent): void => {
      if (!e.ctrlKey) return
      e.preventDefault()
      setUiZoom(useStore.getState().uiZoom + (e.deltaY < 0 ? 0.05 : -0.05))
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      unsub()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', onWheel)
    }
  }, [setUiZoom])

  // Bumped when the GPU comes back after a driver reset : re-keys the engine
  // effect below, which rebuilds the Compositor on the restored context.
  const [glEpoch, setGlEpoch] = useState(0)

  // ── Engine: mount the Compositor + run the frame loop ───────────────
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    // GPU-loss recovery. A driver reset (Windows TDR — heavy sessions on two
    // displays can provoke it) kills EVERY WebGL context in the process : the
    // preview turns into Chromium's white failure surface and, without these
    // handlers, stays dead until the app restarts — loading another session
    // can't help because the dead context is the Compositor's, not the store's.
    // preventDefault() on `lost` is what tells the browser we want `restored`;
    // on `restored` we bump the epoch and this whole effect re-runs on a live
    // context. Engine-side buffers (feedback trails, Context) reset — after a
    // GPU crash that is the acceptable cost of coming back at all.
    let restoreFallback: number | null = null
    // This engine stops at the loss : drawing on a lost context does nothing, and
    // its last frames on the RESTORED one sprayed dead-object errors before the
    // rebuild replaced it. The rebuilt engine (glEpoch) runs its own loop.
    let halted = false
    const onLost = (e: Event): void => {
      e.preventDefault()
      halted = true
      bumpGlGeneration() // every per-context GL cache rebuilds (engine/glGeneration.ts)
      console.warn('[gl] context LOST (GPU reset) : awaiting restore')
      // If `restored` never fires (repeated crashes can blocklist the GPU),
      // force one rebuild attempt anyway : either the context is quietly back,
      // or the Compositor constructor throws and the existing catch surfaces
      // the WebGL-unavailable message instead of a silent white canvas.
      restoreFallback = window.setTimeout(() => setGlEpoch((n) => n + 1), 6000)
    }
    const onRestored = (): void => {
      // Again : anything built while the context was lost (the loop keeps going)
      // was built dead, yet carries the generation bumped at the loss.
      bumpGlGeneration()
      console.warn('[gl] context restored : rebuilding the engine')
      if (restoreFallback) window.clearTimeout(restoreFallback)
      setGlEpoch((n) => n + 1)
    }
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)
    const offGl = (): void => {
      if (restoreFallback) window.clearTimeout(restoreFallback)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
    }
    // Internal render resolution = 1920×1080 × renderScale (lo-fi ↔ 4K). The
    // canvas backing store IS the render res; CSS object-contain scales it to the
    // preview (pixelated upscale below 1× for the lo-fi look).
    canvas.width = Math.max(2, Math.round(compW * renderScale))
    canvas.height = Math.max(2, Math.round(compH * renderScale))
    let raf = 0
    let comp: Compositor | null = null
    try {
      comp = new Compositor(canvas, canvas.width, canvas.height)
      compositorRef.current = comp
      // Isolated test builds only (built with VITE_OPSIA_TEST=1) : hand the
      // store and the engine to a debugger. Compiled out of real builds.
      if (import.meta.env.VITE_OPSIA_TEST) Object.assign(window, { __store: useStore, __comp: comp, __midi: midi, __midiHints: pickupHints, __vision: visionBus, __body: bodyBus, __bodyTracker: bodyTracker, __room: roomTracker, __sonify: sonifyEngine, __space: spaceEngine, __rec: outputRecorder, __perf: perfMeter, __morph: morphDebug, __timed: { isDiceTimed, setDiceTimed, modulatedFire, fireCount }, __meta: { setKnobImmediate, commitKnob }, __undo: { runSilently, undo, depth: undoDepth }, __personStatus: personStatus, __modEngine: modEngine, __clipAudio: clipAudio, __audioLayer: audioLayer, __audioBus: audioBus, __eqPresets: eqPresets, __sessionMedia: sessionMedia, __link: { linkBeats, linkSettings, setLinkSettings, soniBeats, linkPlay, setLinkPlaying }, __asm: { placeAssemblage }, __depth: depthEngine, __ruleSeq: { ruleSeqPlayhead, seqTransportPlay, seqTransportStop }, __perfRates: { fps: currentFps, skips: () => currentSkips(performance.now()) }, __rand: { randomizeInputs, sources: () => DICE_SOURCES.map((g) => g.id), fx: DICE_FX_IDS }, __lights: lightRuntime, __cx: cxRuntime, __osc: routeOsc, __chan: { InputPick, outputRoute, probeOutputChannels }, __audioMon: monStats, __captureOnce: captureOnce, __gpuCapture: gpuCapture, __domeView: { cam: domeCam, frame: domeFrame }, __ndiCap: ndiCap, __launch: launchTest, __idle: idleTest, __registry: { sources: () => GENERATORS.map((g) => g.id), fx: () => [...FX_SHADERS, ...NATIVE_NODES].map((f) => f.id), canHost: canHostFx } })
      // Recording, NDI, Spout / Syphon, the projector and the dome simulator all
      // capture from the render loop (Compositor.captureKick) : a rebuilt engine
      // needs no re-attaching. A real-time recording finds it through this.
      outputRecorder.setEngine(() => compositorRef.current)
      // The fresh compositor's depth map is empty : force the depth mode to
      // re-apply next frame (else module-level depthModePrev still equals the
      // active mode and synth-depth Parallax silently goes flat after a rebuild).
      depthModePrev = ''
      // The `0` key + the Transport's flush button both fire panic through here.
      registerPanic(() => compositorRef.current?.panic())
      // clicking the preview : the sources that take the pointer (pointerInput.ts)
      setPointerHost(() => compositorRef.current)
      // The agent's snapshot and the Source Editor's live input read it here.
      registerOutputCanvas(() => canvas)
      // Warm the video encoder and the sound bus up, once, after the launch has
      // settled : the first take of a session no longer waits for them (see
      // warmUpRecorder).
      window.setTimeout(() => { if (!outputRecorder.active) void warmUpRecorder() }, 4000)
      // MIDI record toggle : start a fast (no-reencode) take or stop the running
      // one — the canvas + recorder live here, not in the store.
      registerRecordToggle(() => {
        if (useStore.getState().recording) stopRecordingWithToast()
        else if (canvasRef.current) {
          const cv = canvasRef.current
          const chosen = useStore.getState().recordPrefs.format
          // The chosen format, unless the video encoder refuses this size (the
          // dome master) : then DXV3, which records any size.
          void (chosen === 'dxv3' ? Promise.resolve(true) : encoderAccepts(cv.width, cv.height))
            .then((fits) => outputRecorder.start(cv, fits ? chosen : 'dxv3'))
            .then((ok) => {
              showToast(ok ? 'Recording started' : `Recording could not start${outputRecorder.lastError ? ` : ${outputRecorder.lastError}` : ''}`, ok ? 'ok' : 'warn')
            })
        }
      })
      // A live-capture slot that fails to start (denied permission, no device,
      // cancelled screen picker) used to render a silent black source. Surface why.
      onCaptureError((spec, errName) => {
        if (spec.startsWith('ndi:')) {
          showToast(`NDI input : no NDI runtime on this computer. Install it from Output → NDI; the source starts by itself once NDI is there.`, 'warn', 8000)
          return
        }
        if (errName === 'ShareUnavailable') {
          showToast(
            window.api.platform === 'darwin'
              ? 'Syphon input : the Syphon module is missing from this build. Rebuild it (sh native/syphon/build.sh) or use a release.'
              : window.api.platform === 'win32'
                ? 'Spout input : the Spout module in this build cannot receive. Rebuild it (native/spout) or use a release.'
                : 'Spout and Syphon inputs exist on Windows and macOS only.',
            'warn',
            8000
          )
          return
        }
        if (errName === 'AvfUnavailable') {
          showToast(
            window.api.platform === 'darwin'
              ? 'USB input : the module that captures it is missing from this build. Rebuild it (sh native/avcapture/build.sh) or use a release.'
              : 'USB input : an iPhone by USB is a Mac-only source.',
            'warn',
            8000
          )
          return
        }
        const src = spec.startsWith('device:')
          ? 'Live input'
          : spec === 'screen' || spec.startsWith('desktop:')
            ? 'Screen capture'
            : 'Webcam'
        const reason =
          errName === 'NotAllowedError'
            ? 'permission denied'
            : errName === 'NotFoundError' || errName === 'OverconstrainedError'
              ? 'no matching device found'
              : errName === 'NotReadableError'
                ? 'device busy / already in use'
                : errName === 'AbortError'
                  ? 'cancelled'
                  : errName
        showToast(`${src} couldn’t start : ${reason}`, 'warn', 5000)
      })
    } catch (e) {
      // WebGL2 unavailable : surface it rather than a blank canvas.
      console.error('[Compositor]', (e as Error).message)
      window.api.kioskGlFailed('control window') // an installation relaunches
      return
    }

    // A blank open is seeded random (store.seedRandomStart); point the Inspector
    // at layer 1's source so its controls are up. Safety net: if somehow empty
    // (no seed, no loaded session), drop the first generator in. At the first
    // engine only, and into a slot that holds nothing : a film, a camera, NDI,
    // HIVE or an edit has no shader id either, and every rebuild (the
    // composition's size, the render scale, the dome's square, a GPU reset)
    // swapped layer 1's film for Drift Field.
    {
      const st0 = useStore.getState()
      const a0 = st0.composition.layers[0].sourceA
      if (!firstEngineBuilt && (a0.kind === 'none' || (a0.kind === 'generator' && !a0.shaderId))) {
        st0.setSourceShader(0, 'A', GENERATORS[0].id)
      }
      firstEngineBuilt = true
      if (!st0.selection) st0.setSelection({ type: 'source', layer: 0, slot: 'A' })
    }

    const start = performance.now()
    // The projector's proportions (w / h; 0 : not known, the composition's own),
    // for the Finalizer shape after the warp. Asked of main once a second.
    let projAspect = 0
    let outReset = -1 // the output transform's last reset (zeroes the engine's spin angle)
    let projAskedAt = -1e9
    // Shader warm-up queue : every registry shader + native node, compiled ONE
    // per frame in the background (starting a beat after launch) and discarded.
    // Chromium's GPU program cache (memory + disk) keeps the results, so a
    // Randomize-All burst of ~20 loads hits the cache instead of stalling the
    // driver for seconds. Dedup because BG sources overlap the generators.
    // Native GENERATORS (Text / Parametric) are header-only ISF — no GLSL body
    // to compile — so warming them just spams GL errors. Native NODES compile
    // via their own constructors and stay in, and so do the native generators
    // that carry a warmer (nativeGenerators.ts WARMERS : a small engine drawn once), and
    // every native engine : made small, drawn once its programs have linked, disposed,
    // its linked programs kept for the first deal (organicGL.ts : a deal of a Brushes or
    // a Strata linked them all again, 1.2-1.6 s before it showed, measured 2026-11-29).
    const prewarmQueue = [
      ...new Set(
        [...GENERATORS.filter((g) => !g.native || nativeWarmer(g.id) || nativeGeneratorFactory(g.id)), ...FX_SHADERS, ...NATIVE_NODES].map((s) => s.id)
      )
    ]
    const prewarmTries = new Map<string, number>()
    let warmDrawsFrom = 0 // the registry is warm : the engine's other programs get drawn (since)
    let prefetched: CompositionState | null = null // the composition last prefetched
    const loop = (): void => {
      if (halted) return // the context was lost : the rebuilt engine takes over
      // The GPU is still two frames behind : skip this one (see gpuBacklogged).
      // Counted, because a skip returns before tickFrame() below and so cannot
      // appear in the FPS readout : the Performance tab reports skips/s next to
      // the frame rate, which is what tells a throttling guard from a display
      // that is simply running slower.
      if (comp) {
        const tSkip = performance.now()
        if (comp.gpuBacklogged(tSkip)) { tickSkip(tSkip); schedule(); return }
      }
      engineFrames++
      // The whole body is guarded: a shader that throws at load or draw time
      // must never kill the loop (that's a permanent freeze). Lose one frame,
      // keep scheduling : the offending layer simply doesn't render.
      try {
        const now = performance.now()
        const st = useStore.getState()
        // The store's composition is new (a recall, a Randomize, a dice, an
        // edit) : its new shaders start compiling in the background at once
        // (isfAsync.ts), so the morph finds them ready; a scene armed or
        // launching on the beat asks the same (morph.ts takePrefetches).
        if (st.composition !== prefetched) {
          prefetched = st.composition
          comp!.prefetch(prefetched, shaderSourceById)
        }
        for (const pc of takePrefetches()) comp!.prefetch(pc, shaderSourceById)
        // A session loaded / New at Morph 0 / a shaped transition : the OLD
        // picture plays on, live, until the new one's shaders have compiled in
        // the background, then the change begins (dissolve or shape). It used to
        // hold the last frame still all that time : the freeze before a change.
        // (A morph never freezes the picture : morph.ts eases or relays it live.)
        let holdFrom: CompositionState | null = null
        const waiting = sceneChangeWaiting()
        // (a shaped transition : the incoming scene gets renderers of its own, the
        // outgoing one keeps playing through the shape : Compositor.beginTransition)
        if (waiting?.shaped) comp!.prefetch(st.composition, shaderSourceById, true)
        if (waiting && waiting.from && !st.surface.active && now - waiting.since < SCENE_PREP_MAX_MS && !comp!.prefetchReady(st.composition, shaderSourceById, waiting.shaped)) {
          holdFrom = waiting.from
        } else {
          const sceneMs = consumeSceneChange()
          if (sceneMs !== null) {
            // a scene transition with a shape (morph.ts transitionTo), else the dissolve
            const tr = consumeTransition()
            if (tr) comp!.beginTransition(tr, sceneMs)
            else comp!.beginSceneChange(sceneMs)
          }
        }
        // Metasurface : when active, the engine renders a live Gaussian blend of the
        // placed scenes at the cursor (structure snaps to the nearest, numeric params
        // ease across the scenes that share it). A new nearest = a structure jump, so
        // dissolve it. Otherwise the Morph path (scene recall / Randomize easing).
        let c
        const surf = st.surface
        // Draw sequencer : when playing a recorded path, advance a phase in real
        // time and drive the cursor along the drawing (dataFLOU's Gesture model,
        // retargeted to the surface). way maps phase→playhead; jump% overlays
        // random teleports (a held sample-and-hold jitter). The blend still reads
        // sx/sy below, so playback and hand-dragging share one code path.
        let sx = surf.x
        let sy = surf.y
        if (surf.active && surf.play && surf.path.length >= 2) {
          const seq = surfaceSeq.current
          const s = tracePath(seq, surf, now)
          sx = s.x
          sy = s.y
          // Throttle the store write (pad-cursor visual) to ~25 Hz — the blend
          // itself runs off sx/sy every frame regardless.
          if (now - seq.lastStoreT >= 40) {
            seq.lastStoreT = now
            st.setSurfaceXY(sx, sy)
          }
        } else {
          surfaceSeq.current.lastT = 0
        }
        const placed = surf.active ? st.scenes.filter((s) => s.surface) : []
        if (surf.active && placed.length >= 2) {
          const ni = nearestSurfaceScene(placed, sx, sy)
          const mv = surfaceMove.current
          let cur = surfaceNearest.current
          // Hysteresis : hold the current structure until a NEW nearest is clearly
          // closer (a dead-band around the Voronoi seam), so tiny wobbles / sitting on
          // an edge / a jump landing barely across don't flip-flop the shaders. The
          // held index drives BOTH the base structure (below) and the crossfade, so
          // they always agree — the structure never pops without its dissolve.
          let commit = cur === -1 || cur >= placed.length
          if (!commit && ni !== cur) {
            const pn = placed[ni].surface ?? { x: 0.5, y: 0.5 }
            const pc = placed[cur].surface ?? { x: 0.5, y: 0.5 }
            const dn = Math.hypot(pn.x - sx, pn.y - sy)
            const dc = Math.hypot(pc.x - sx, pc.y - sy)
            if (dn < dc - 0.04) commit = true // 4 % dead-band
          }
          if (commit && ni !== cur) {
            // Speed-aware fade : a slow drag across a seam wants a long dissolve to hide
            // the shader swap; a fast sweep wants a short one. And never restart a fade
            // that's still running (rate-limit) — that's what made jump smear.
            const dtm = mv.t ? Math.max(1, now - mv.t) : 16
            const speed = Math.hypot(sx - mv.x, sy - mv.y) / dtm // units/ms
            const fadeMs = Math.round(Math.max(90, Math.min(420, 420 - speed * 12000)))
            if (cur !== -1 && now - mv.lastFadeT >= fadeMs * 0.6) {
              comp!.beginCrossfade(fadeMs)
              mv.lastFadeT = now
            }
            cur = ni
            surfaceNearest.current = ni
          }
          mv.x = sx
          mv.y = sy
          mv.t = now
          // (the scene pad blends scenes : what is persistent stays as it plays)
          c = keepPersistent(surfaceComposition(st.scenes, sx, sy, cur)!, st.composition, st.pins)
        } else {
          surfaceNearest.current = -1
          surfaceMove.current.t = 0
          if (holdFrom) c = holdFrom
          else {
            c = morphedComposition(now, st.composition)
            // the cue fader : a blend toward the cued scene, by hand (cue.ts)
            c = cueComposition(now, c, comp!) ?? c
          }
        }
        // With other apps on Ableton Link the tempo is the session's, whatever
        // the scene pad blends or a morph eases through
        if (linkShared()) c = { ...c, bpm: st.composition.bpm }
        // 1. Store → engine reconciliation (base values). One write path for
        //    everything: UI edits, session loads, OSC : the engine follows.
        //    Shader hot-swaps preserve feedback buffers (brief §1).
        comp!.setGlobalSpeed(st.globalSpeed)
        comp!.setWarp(st.warpEnabled ? st.warpCorners : null, st.warpGrid, st.warpFeather)
        // The Finalizer shape after the warp : the projector's corners and its
        // proportions (the output window's size, asked once a second; without
        // an output window, the composition's own).
        if (now - projAskedAt > 1000) {
          projAskedAt = now
          if (st.outputActive)
            void window.api
              .outputSize()
              .then((s) => { projAspect = s && s.w > 0 && s.h > 0 ? s.w / s.h : 0 })
              .catch(() => {})
          else projAspect = 0
        }
        comp!.setShapeWarp(st.warpEnabled && !st.dome.enabled ? st.warpCorners : null, projAspect)
        comp!.setDome(st.dome.enabled ? st.dome : null)
        comp!.setOutXform(st.outXform)
        if (st.outXformReset !== outReset) {
          outReset = st.outXformReset
          comp!.resetOutXformSpin()
        }
        comp!.setStrobeSafe(st.strobeSafe)
        // A New / Generate relay hands a layer played in a free slot over to its
        // own slot : swap the engine Layers first, so the sync finds it loaded.
        for (const [si, sj] of consumeLayerSwaps()) comp!.swapLayerSlots(si, sj)
        // your shaders saved again (the Source Editor) : their players reload
        for (const id of takeShaderReloads()) comp!.reloadShader(id)
        comp!.syncFromState(c, shaderSourceById)
        // A New / Generate relay fades each layer's new content in only once the
        // engine has compiled it : tell it what this sync left pending.
        noteMorphSync(comp!.loadsSettled(), now)
        // 1b. Assemble : hand any target-driven edit its matcher, so its next
        //     cut is chosen from the corpus by what the output looks like now.
        //     Cheap : a no-op unless the assemblage on a slot actually changed.
        syncLiveMatchers(comp!)
        // 2. Modulation: refresh the audio bus (OSC/local features), then tick
        //    the 8-slot engine and overlay the mod-matrix on top of the base
        //    values : straight into the Compositor, never through React.
        perfMeter.begin('audio'); audioBus.tick(now); perfMeter.end('audio')
        perfMeter.begin('modulation')
        tickLink(now)
        // (a MIDI clock followed, Link off : its beat, so the modulators synced
        // to the BPM lock onto the sender's bar as they do onto Link's)
        const linkNow = linkBeats(now) ?? midi.clockBeats(now)
        const modValues = modEngine.tick(now, c.modulators, c.bpm, linkNow)
        applyModulation(comp!, c, modValues, inputsForShader, st.modBypass)
        perfMeter.end('modulation')
        // 2a½. Meta-knob glides/drags : in-flight positions fan out to their
        //      destinations engine-side (zero store writes per frame; the
        //      final value commits to the store on settle).
        if (metaGlides.size) applyMetaGlides(comp!, metaGlideComposition(c), inputsForShader, metaGlides)
        // every driver of a layer's Vary, a dice or a Vary button has spoken :
        // fire the crossings, once
        flushFireEdges()
        // 2a⅝. Context's light tracing its drawn path (the Metasurface's draw
        //      sequencer over the light pad) : written engine-side each frame like
        //      a modulator; the pad's dot follows through liveLight.
        const ctxFx = c.master.find((f) => f.shaderId === 'fx-context')
        const lp = ctxFx?.lightPath
        if (ctxFx && lp && lp.play && lp.path.length >= 2) {
          const p = tracePath(lightSeq.current, lp, now)
          comp!.setFxInput({ kind: 'master' }, ctxFx.id, 'light', [p.x, p.y])
          liveLight.x = p.x
          liveLight.y = p.y
          liveLight.on = true
        } else {
          lightSeq.current.lastT = 0
          liveLight.on = false
        }
        // 2a¾. One-shot video seeks (OSC /video/position) : drained into the
        //      same consumed-per-frame seam the playhead modulators use, and
        //      kept for the output-window payload so the mirror seeks too.
        let videoSeeks: Array<[string, number]> | undefined
        if (videoSeekRequests.size) {
          videoSeeks = Array.from(videoSeekRequests)
          videoSeekRequests.clear()
          for (const [k, v] of videoSeeks) {
            const ci = k.indexOf(':')
            const li = Number(k.slice(0, ci))
            const sl = k.slice(ci + 1) === 'B' ? 'B' : 'A'
            if (li === AUDIO_LAYER) audioLayer.seek(sl, v)
            else comp!.layers[li]?.setVideoInput(sl, 'position', v)
          }
        }
        // 2b. Coupling: audio binds each layer's A/B balance (post-sync so it
        //     overrides the base mix).
        applyCoupling(comp!, c, now, st.couplingOn)
        // 2c. Proximity (Field macro): push the Context mood into a depth zone.
        //     From here on the passes share the per-frame write bus (frameVals) so
        //     co-engaged macros stack on the same param instead of clobbering.
        clearFrameVals()
        applyProximity(comp!, c, st.proximity, st.proximityAudio ? 0.6 : 0)
        // 2d. Macro-form sequencer: auto-advance scenes + Breathe/Arc overlay.
        //     The overlay writes master-FX values, layer mixes and freeze straight
        //     onto the compositor; its freeze is kept for the freeze decision below.
        let seqFreeze: boolean | null = null
        // the shared beat clock first : the auto-pilot's bars (below) and every
        // sequencer after it read this frame's beat, not the last frame's (a
        // step counted in bars landed two frames late)
        const beats = soniClockTick(now, c.bpm, linkBeats(now, false) ?? midi.clockBeats(now), linkQuantum())
        if (st.sequence.enabled) {
          const rec = {
            setFxInput: (scope: { kind: 'master' }, id: string, name: string, v: number): void => {
              comp!.setFxInput(scope, id, name, v)
            },
            layers: comp!.layers,
            setFreeze: (on: boolean): void => {
              comp!.setFreeze(on)
              seqFreeze = on
            }
          }
          tickSequencer(now, rec, c)
        }
        // Sonify sequencers : the step sequence evolves the sound, the key
        // sequence its root / scale, both on one Sonify beat clock (independent
        // of the scene sequencer above). No-ops unless started in the seq view.
        // With Ableton Link, on the beat as it sounds : the latency lead is the
        // picture's (a projector's delay), the sound does not wait for it.
        {
          tickSonifySeq(now, beats)
          tickKeySeq(now, beats)
          // and the Seq page's Body rule timeline, on the same bars
          tickRuleSeq()
          // presses waiting for the beat / bar (launch.ts) land on it
          tickLaunch(beats)
          // an installation's idle return (nobody seen for N minutes)
          tickIdle(now)
        }
        // 2e. Field macros: Density / Gesture⇄Texture / Coalesce (post-mod, 0.5 deadzone).
        applyFieldMacros(comp!, c, st.density, st.gestureTexture, st.coalesce)
        // 2e'. The World amount : the active World's mood blended from what it found.
        applyWorldAmount(comp!, c, st.worlds.find((w) => w.id === st.world))
        // 2f. Temperament: Tonicity (tonal audio → colour) + Drift
        //     (analog-instability wander). Shutter (stop-motion stepping) freezes
        //     the output on held frames.
        applyTonicity(comp!, c, st.tonicity)
        applyDrift(comp!, c, st.drift, now)
        // Flow ↔ Interruption : smooth/liquid ↔ stutter/decimate/blank. Its freeze
        // ORs into the shutter path.
        const flowRes = applyFlowInterrupt(comp!, c, st.flow, now)
        const flowActive = Math.abs(st.flow - 0.5) > 0.02
        let freeze = false
        if (st.shutter > 0.02) freeze = shutterHold(now, st.shutter)
        else if (seqFreeze !== null) freeze = seqFreeze // sequencer mono-freeze
        else shutterClear()
        freeze = freeze || (flowActive && flowRes.freeze) || isFrozen() // MIDI hold latch
        comp!.setFreeze(freeze)
        // 2g. Superimposition flicker (§5.2): cross-cut which layer shows on the
        //     drawn cadence : it re-rolls on the Cameraless draw ticks when that
        //     stage runs (so it lands on the drawn frames), else at the film rate.
        let flickerHot = -1
        if (st.superFlicker > 0.02) {
          const fin = c.master.find((f) => f.shaderId === 'fx-finalizer')?.inputs
          const filmOn = fin && Math.round(Number(fin.filmHold) || 0) > 0
          const rateFps = filmOn ? Number(fin!.filmRate) || 8 : 8
          flickerHot = applyFlicker(comp!, st.superFlicker, rateFps, now, comp!.filmTickSerial(), c.layers)
        }
        // 2h. Frame-Weave : temporal interlace, show ONE layer per frame stepping
        //     through the lattice. Runs whenever enabled (independent of the scene
        //     sequencer). Hard-mutes the non-chosen layers this frame; off, it
        //     rewinds to the first cell for the next time it's switched on.
        let weaveHot: number | undefined
        if (st.sequence.frameWeave?.enabled) weaveHot = applyFrameWeave(comp!, st.sequence.frameWeave, now)
        else resetFrameWeave()
        // 2i. New / Generate relay : each layer's hand-over envelope, applied last
        //     so no modulator or macro can override it.
        const relayEnv = relayEnvelopes()
        if (relayEnv) relayEnv.forEach((k, i) => { if (k < 0.999) comp!.scaleLayerOpacity(i, k) })
        // ...and its sound with it (an outgoing sound fades instead of being cut)
        // 2j. Black (black.ts) : the finished frame, and every layer's film and
        //     Audio slot with it, toward black over the Morph time (on the relay's).
        const relaySnd = relaySoundEnvelopes()
        const blk = blackLevel(now)
        comp!.setBlack(blk)
        for (let i = 0; i < st.composition.layers.length; i++) {
          const k = (relaySnd?.[i] ?? 1) * blk
          if (k < 0.999) comp!.scaleLayerSound(i, k)
        }
        cxRuntime.frame(comp!) // Complex Output : its windows draw from this frame
        // 3. Render the frame.
        perfMeter.begin('render'); comp!.render(now - start); perfMeter.end('render')
        // scene / chain stills : the async capture ring, a frame or two later
        tickThumbs(comp!, now)
        // Timer clock (the window doesn't paint) : wait for THIS render before
        // queueing the output captures below, so the GPU reads them back while
        // we prepare the next frame. Waiting after them instead made the CPU and
        // GPU take turns : projector + Spout minimized fell to ~17 fps (measured).
        const painting = !(timerMode || document.hidden)
        // The grid readbacks below submit their own work only when nothing else
        // will. Painting, the paint does it, and an extra submit can block on a
        // full command queue (see gridReadback.kick).
        comp!.paintingClock = painting
        // ...and no film gets a frame callback : they upload on this tick instead.
        setPainting(painting)
        if (!painting) comp!.finishFrame()
        // 3a. Outside consumers of the finished picture. Each one is a GPU
        //     conversion + an ASYNCHRONOUS readback (engine/frameCapture) : the
        //     loop never waits on the GPU, a frame arrives a frame or two later.
        //     The synchronous readbacks these replaced (projector, dome preview)
        //     stalled the whole pipeline on every frame they ran.
        //
        //     Projector window : the newest finished frame, at the size it asked
        //     for (bottom-up RGBA, as it draws), handed to the relay worker that
        //     posts it to the output window (the cross-process copy is its cost).
        const relay = streamRelayRef.current
        if (st.outputActive && relay) {
          perfMeter.begin('output')
          const fr = comp!.captureHarvest('stream', true)
          if (fr) {
            if (streamInFlight.current < 2) {
              relay.postMessage({ t: 'frame', w: fr.w, h: fr.h, buf: fr.buf }, [fr.buf])
              streamInFlight.current++
            } else {
              comp!.captureRecycle('stream', fr.buf) // the window is behind : skip
            }
          }
          // (the square domemaster is letterboxed there : its height is all that
          // shows; as wide as the screen, it was read back 2.5 to 3 times too big)
          const win = outCapRef.current
          comp!.captureKick('stream', 'rgba-up', st.dome.enabled ? Math.min(win.w, win.h) : Math.max(win.w, win.h))
          perfMeter.end('output')
        } else if (comp!.capturePending('stream') > 0 || lastStreamOn) {
          comp!.captureRelease('stream')
        }
        lastStreamOn = st.outputActive
        //     NDI, at its own rate. The fast path hands the canvas to a worker that
        //     converts it and passes it to the sender itself (engine/gpuCapture.ts);
        //     otherwise every finished frame in order goes to the sender (this
        //     window's preload, transferred), then the next capture is queued.
        const ndiPort = ndiPortRef.current
        if (st.ndi.enabled && st.ndiStatus.state === 'live' && ndiPort) {
          perfMeter.begin('ndi')
          const clean = comp!.cleanCanvas()
          const fast = clean ? gpuCapture.want(now) : 'no'
          const [fpsN, fpsD] = ndiRate(st.ndi.fps)
          if (fast !== 'no') {
            if (ndiCap.path !== 'gpu') comp!.captureRelease('ndi') // the slow path's buffers
            ndiCap.path = 'gpu'
            ndiCap.note = ''
          } else {
            ndiCap.path = 'slow'
            ndiCap.note = clean ? gpuCapture.why() : 'the keystone is on'
            for (let fr = comp!.captureHarvest('ndi'); fr; fr = comp!.captureHarvest('ndi')) {
              const fourcc = fr.format === 'uyvy' ? 'UYVY' : 'RGBX'
              ndiCap.captured++
              ndiPort.postMessage({ t: 'frame', w: fr.w, h: fr.h, fourcc, stride: fr.stride, fpsN, fpsD, buf: fr.buf }, [fr.buf])
            }
          }
          const interval = 1000 / st.ndi.fps
          const since = now - ndiLastKick.current
          if (since >= interval - 2) {
            // Step on the grid (last + interval, not "now") so the average rate is
            // exact; re-anchor only after falling more than two frames behind.
            ndiLastKick.current = since > interval * 2 ? now : ndiLastKick.current + interval
            const edge = st.ndi.maxSize > 0 ? Math.min(st.ndi.maxSize, NDI_MAX_EDGE) : NDI_MAX_EDGE
            const took = fast === 'no'
              ? comp!.captureKick('ndi', st.ndi.format, edge)
              : fast === 'wait' || gpuCapture.kick(clean!, {
                ...comp!.captureSizeFor(st.ndi.format, edge), format: st.ndi.format, fpsN, fpsD,
                // its time on the grid (what receivers pace on), and the real one
                tc: performance.timeOrigin + ndiLastKick.current, cap: performance.timeOrigin + performance.now()
              })
            if (!took) ndiCap.skipped++
          }
          perfMeter.end('ndi')
        }
        //     Spout / Syphon : the newest finished frame, every frame. Top-down
        //     when the addon takes it (no CPU flip), else GL order (it flips).
        if (st.shareActive) {
          perfMeter.begin('share')
          const route = st.shareRoute
          // Taken on the graphics card by a worker too, whenever the canvas is the
          // picture and the sender here takes it top-down (engine/gpuCapture.ts) :
          // read through the window, a 4096² master held the app at 17 fps.
          const clean = route.local && route.topDown ? comp!.cleanCanvas() : null
          const fast = clean ? gpuShare.want(now) : 'no'
          if (fast !== 'no') {
            if (comp!.capturePending('share') > 0) comp!.captureRelease('share')
            // Beside NDI at that size, every other frame : a viewer's picture must not
            // cost the dome its rate (measured : NDI 38 fps with both at 60).
            const beside = st.ndi.enabled && st.ndiStatus.state === 'live' && clean!.width * clean!.height > 8_300_000
            shareTurn.current = beside ? shareTurn.current ^ 1 : 1
            if (fast === 'ready' && shareTurn.current) {
              gpuShare.kick(clean!, { ...comp!.captureSizeFor('rgbx', 4096), format: 'rgbx', fpsN: 60, fpsD: 1, tc: 0, cap: performance.timeOrigin + performance.now() })
            }
          } else {
            const fr = comp!.captureHarvest('share', true)
            if (fr) {
              const topDown = fr.format === 'rgbx'
              if (route.local && sharePortRef.current) {
                sharePortRef.current.postMessage({ t: 'frame', w: fr.w, h: fr.h, topDown, buf: fr.buf }, [fr.buf])
              } else if (!topDown) {
                window.api.shareFrame(fr.w, fr.h, new Uint8Array(fr.buf))
                comp!.captureRecycle('share', fr.buf)
              }
            }
            comp!.captureKick('share', route.local && route.topDown ? 'rgbx' : 'rgba-up', 4096)
          }
          perfMeter.end('share')
        }
        //     Dome viewer : a new master is on the canvas. It takes it itself, card
        //     to card, when it is shown (components/DomeSim.tsx).
        if (st.dome.enabled) {
          domeFrame.serial++
          domeFrame.spin = comp!.domeParam('spin') ?? 0
        }
        //     A real-time (DXV3) recording captures on its own rate's grid.
        outputRecorder.tick(now)
        // 3b. Animated sound (§4.4): sample a scanline of the presented frame and
        //     send it to Pandore over OSC (the drawn optical track). Called every
        //     frame, on or off : the scanline is read asynchronously (see
        //     gridReadback.ts), so it collects a landed row each frame, and it
        //     drops what is still in flight when the signal is switched off.
        pushMarkSignal(comp!, now)
        // 3c. Return path (image → control): reduce the presented frame to vision
        //     features that drive `vision` modulators next frame + stream out over
        //     OSC. Gated to when something actually reads them (a vision modulator
        //     or outbound feedback), so the readback is skipped otherwise.
        //     Throttled to ~30Hz : the vision features don't need frame-rate
        //     freshness, and each sample is still a draw. The readback itself is
        //     asynchronous now (see gridReadback.ts), so the grid this returns is
        //     one or two frames old ; reading it synchronously instead drained the
        //     GPU pipeline and cost ~17ms of frame time on an integrated GPU,
        //     which was most of the cost of having the Performance tab open.
        //     Assemble's target-driven mode reads the SAME bus, so it has to be
        //     in this gate too : without it the matcher saw an all-defaults bus
        //     forever and "follow the live output" silently did nothing unless
        //     some unrelated vision modulator happened to be switched on.
        const assembleLive =
          st.assembleParams.mode === 'live' &&
          c.layers.some((l) => l.sourceA.kind === 'assemble' || l.sourceB?.kind === 'assemble')
        if (
          now - lastVisionSample > 33 &&
          (feedbackWanted() ||
            assembleLive ||
            // the Resolume mapper reading picture features
            (st.resolume.enabled && st.resolume.inputs.some((i) => i.source.startsWith('vision:'))) ||
            // a dataflou node listening to the picture
            dataflouWantsVision() ||
            // the Picture readout (Performance tab) while it is open
            visionBus.wanted() ||
            // the key sequencer reading the picture's color / cuts (and its
            // visual showing them while the Sonify page is open)
            (st.soniKeySeq.mode === 'picture' && (st.soniKeySeq.on || st.sonifyPageOpen)) ||
            c.modulators.some((m) => m.enabled && (m.type === 'vision' || m.type === 'homeostat')))
        ) {
          lastVisionSample = now
          // Assemble measures its corpus on a GRID² raster, so when it's driving
          // we sample at the same resolution — the scale-dependent axes (edges,
          // texture, grain) only compare meaningfully at a matched raster.
          perfMeter.begin('vision')
          const vs = comp!.visionSample(assembleLive ? GRID : 32)
          if (vs) visionBus.ingest(vs.grid, vs.size)
          perfMeter.end('vision')
        }
        // (the pieces' own depth model : released three seconds after the last piece
        // stopped asking, even when it never said it stopped)
        pictureDepth.idle(now)
        // 3d. Depth (2.5D) : keep the shared depth map current. Off = flat (Parallax
        //     passthrough); synth = a test bowl; estimate = the monocular model,
        //     fed a low-res frame, run async, its result EMA-smoothed into the map.
        if (st.depthMode !== depthModePrev) {
          depthModePrev = st.depthMode
          if (st.depthMode === 'synth') {
            comp!.setSyntheticDepth()
            // The synthetic bowl is static, so feed its mean + spread to the
            // vision bus once (matching the mean / sqrt(var)·3 the estimate path
            // reports) instead of leaving depth/depthSpread modulators pinned at
            // the 0.5 / 0 init default.
            visionBus.setDepth(0.3444, 0.7125)
          } else if (st.depthMode === 'off') {
            comp!.clearDepth()
            visionBus.setDepth(0.5, 0) // flat : no depth signal
          }
          // Out of AI : end the model's thread (frees its GPU memory); coming
          // back starts it again from the app's own files in a second or two.
          if (st.depthMode !== 'estimate') {
            depthEngine.release()
            depthStatusShown = ''
          }
        }
        if (st.depthMode === 'estimate') {
          // Throttle to the estimator's cadence (~11 Hz) : it cannot consume more,
          // and every sample is still a downsample draw. The frame is read at the
          // inference size (the depth menu's detail, the picture's own aspect).
          // The readback is asynchronous (see gridReadback.ts), so this hands the
          // estimator a frame from one or two frames back and the EMA absorbs it.
          // (a Model giving its real depth : the readers take that, the AI rests)
          if (now - lastDepthSample > 85 && !comp!.hasModelDepth()) {
            lastDepthSample = now
            perfMeter.begin('depth')
            depthEngine.res = st.depthRes
            const [iw, ih] = depthEngine.inputSize(comp!.w / comp!.h)
            const df = comp!.depthFrame(iw, ih)
            if (df) depthEngine.update(df.data, df.w, df.h, now)
            perfMeter.end('depth')
          }
          if (depthEngine.status !== depthStatusShown) {
            depthStatusShown = depthEngine.status
            if (depthEngine.status === 'missing' || depthEngine.status === 'failed') showToast(depthEngine.message, 'warn', 9000)
          }
          const dr = depthEngine.take()
          if (dr) {
            comp!.setDepth(dr.data, dr.w, dr.h, 0.35)
            // Depth → Vision bus : the image's SPACE as control (mean depth + the
            // near↔far spread), drivable into modulators + streamed over OSC.
            let s = 0
            for (let i = 0; i < dr.data.length; i++) s += dr.data[i]
            const mean = s / dr.data.length
            let v = 0
            for (let i = 0; i < dr.data.length; i++) { const e = dr.data[i] - mean; v += e * e }
            visionBus.setDepth(mean, Math.min(1, Math.sqrt(v / dr.data.length) * 3))
          }
        }
        // 3e. Lights (the Lights page) : the fixtures sample the picture (a
        //     readback collected the frame it lands, queued at the rig's fps),
        //     the engine makes the DMX frame, the Enttec Pros get it from here and
        //     the network outputs through main (lights/lightRuntime.ts).
        perfMeter.begin('lights')
        // (its own guard : a fault in the lights must not skip what follows it)
        try { lightRuntime.tick(comp!, now) } catch (e) { if (!lightsFaulted) { lightsFaulted = true; console.error('[lights] tick', e) } }
        perfMeter.end('lights')
        // 4. Output window : the keystone it applies to the streamed frame (it
        //    draws our pixels; this is all it still reads of the render state).
        //    Sent when it changes, and every half second for a window that just
        //    opened. (It used to get the WHOLE render state every frame, left
        //    from when it ran its own compositor : cloned and relayed for nothing.)
        if (st.outputActive) {
          const warpEnabled = st.warpEnabled && !st.dome.enabled // a domemaster is never keystoned
          // ...nor gridded by the Mapping section : left on from a projector setup,
          // its grid sat over the master on the output window with nothing in the
          // Fulldome section to take it off (the dome has its own, `grid on output`).
          const warpGrid = st.warpGrid && !st.dome.enabled
          // the feather belongs to the warp : left set, it faded the projector's
          // frame (and a domemaster's rim) with the warp off, unseen here
          const warpFeather = warpEnabled ? st.warpFeather : 0
          const lc = lastWarp.corners, wc = st.warpCorners
          const outSharp = st.outSharp
          let same = lastWarp.on === warpEnabled && lastWarp.grid === warpGrid && lastWarp.feather === warpFeather && lastWarp.sharp === outSharp && wc.length === 8
          for (let k = 0; same && k < 8; k++) same = lc[k] === wc[k]
          if (!same || now - lastWarpSent > 500) {
            lastWarp.on = warpEnabled
            lastWarp.grid = warpGrid
            lastWarp.feather = warpFeather
            lastWarp.sharp = outSharp
            for (let k = 0; k < 8; k++) lc[k] = wc[k] ?? NaN
            lastWarpSent = now
            window.api.outputFrame({ warpEnabled, warpCorners: wc, warpGrid, warpFeather, outSharp })
          }
        }
        // 5. HIVE output: encode the composite canvas to HEVC and fan it out to
        //    HIVE receivers (an OBS plugin, …). Frame-drops if backed up.
        if (st.hiveOutActive) hiveEncoder.encode(canvas, now * 1000)
        // 5b. Sonify : ship the image taps to the audio engine (~30Hz; no-op
        //     while the sound engine is off).
        // (each in its own guard : a throw skipped the meter's end, the shader
        // warm-up and the FPS meter, and flooded the log 30 times a second)
        perfMeter.begin('sonify')
        try { sonifyEngine.tick(comp!, now, c.bpm) } catch (e) { logOnce('sonify tick', e) }
        try { audioLayer.tick(st.globalSpeed) } catch (e) { logOnce('audio layer tick', e) }
        try { spaceEngine.tick(comp!, now) } catch (e) { logOnce('space tick', e) }
        perfMeter.end('sonify')
        // 6. Shader warm-up : one registry compile per frame, in the background,
        //    after launch settles. First-ever run pays the compiles here (a few
        //    seconds of background work); afterwards the GPU disk cache makes
        //    both this warm-up AND every Randomize burst near-instant.
        if (prewarmQueue.length && now - start > 1200) {
          const id = prewarmQueue.pop()!
          // (an ISF compiling in the background, or waiting for a quiet moment :
          // asked again next frame, never more than PREWARM_TRIES times)
          if (!comp!.prewarmShader(id, shaderSourceById(id))) {
            const n = (prewarmTries.get(id) ?? 0) + 1
            prewarmTries.set(id, n)
            if (n < PREWARM_TRIES) prewarmQueue.push(id)
          }
          if (!prewarmQueue.length) {
            comp!.prewarmTransition()
            warmDrawsFrom = now
          }
        } else if (warmDrawsFrom > 0) {
          // ...then every program the engine linked beside them and never drew
          // (the A/B mix, the node passes, the loop ring, a native's other looks) :
          // drawn once now, their driver work paid here and not on a deal's frame
          // (drawWarm.ts). A few milliseconds a frame, 15 s at most.
          if (comp!.prewarmDraws(6) === 0 || now - warmDrawsFrom > 15000) {
            warmDrawsFrom = 0
            console.info('[prewarm] shader registry warm')
          }
        }
        tickFrame(now) // feed the Output HUD's FPS meter
      } catch (e) {
        console.error('[render loop]', e)
      }
      perfMeter.frame() // roll this frame's per-section CPU timings
      try { comp?.markFrame() } catch { /* context lost */ }
      schedule()
    }
    // The clock : requestAnimationFrame while the window paints, a ~60 Hz timer
    // whenever it doesn't. A window that doesn't paint gets no rAF (hidden) or a
    // throttled ~1 Hz one (MINIMIZED : the page still reads as visible, since
    // main turns background throttling off), which dropped NDI to 1 fps, froze
    // the projector stream, Sonify and OSC out the moment the operator minimized
    // mid-show. So rather than guess the window state, a watchdog notices rAF
    // going quiet, hands the loop to the timer (the window is unthrottled in main,
    // so timers keep full rate), and keeps a probe rAF pending to hand it back
    // once rAF runs at a real rate again. The switch costs one ~150 ms frame.
    let timer = 0
    let watchdog = 0
    let probeRaf = 0
    let timerMode = false
    let lastProbe = 0
    const fromRaf = (): void => {
      window.clearTimeout(watchdog)
      loop()
    }
    const probe = (t: number): void => {
      // Two rAFs close together : the window paints again.
      if (t - lastProbe < 100) timerMode = false
      else probeRaf = requestAnimationFrame(probe)
      lastProbe = t
    }
    // Timer frames step on a 60 Hz grid : a bare 16 ms timeout lands on the
    // 15.6 ms Windows tick once the window is in the background (~32 Hz), too
    // close to a 30 fps NDI stream to pace it cleanly. And each one waits for
    // the GPU to finish its render (rAF does that by itself; see finishFrame,
    // called in the loop right after the render).
    let due = 0
    const schedule = (): void => {
      if (timerMode || document.hidden) {
        const t = performance.now()
        due = t - due > 100 ? t + 1000 / 60 : due + 1000 / 60
        timer = window.setTimeout(loop, Math.max(0, due - t))
        return
      }
      raf = requestAnimationFrame(fromRaf)
      watchdog = window.setTimeout(() => {
        cancelAnimationFrame(raf)
        timerMode = true
        lastProbe = -1e9
        probeRaf = requestAnimationFrame(probe)
        loop()
      }, 150)
    }
    schedule()
    // A modulator bound to a layer's VARY, a dice or a Vary button presses it
    // here : the engine detects the crossing, the button's own press makes the
    // change (timed to Morph or not, as its click). Silently, because an
    // auto-fire every LFO cycle would bury the 100-level undo history; no
    // faster than its floor (fireButtons.ts).
    setFireTrigger((key, every) => void modulatedFire(key, every))
    // A session loaded (Open, New, Generate...) : every steps modulator starts a
    // new run (its first pass, its A:B count from 1) and no FILL stays on, but a
    // card the session holds Persistent carries on (its run, its FILL).
    const offSessionSteps = onSessionLoaded(() => {
      const pins = useStore.getState().pins
      const pinned = (i: number): boolean => pins.includes(modPin(i))
      modEngine.restartRuns(pinned)
      modEngine.clearFills(pinned)
    })
    // The installation watchdog in main : the frame count, every 5 s.
    const aliveTimer = window.setInterval(() => window.api.appAlive(engineFrames), 5000)
    return () => {
      window.clearInterval(aliveTimer)
      offGl()
      onCaptureError(null)
      setFireTrigger(null)
      offSessionSteps()
      cancelAnimationFrame(raf)
      cancelAnimationFrame(probeRaf)
      window.clearTimeout(timer)
      window.clearTimeout(watchdog)
      // After a GPU reset the old context is dead : dispose would only spray
      // INVALID_OPERATION noise into the console on its way out.
      try {
        // Even after a loss : besides GL objects (their deletes then warn "not from
        // this context", harmless), it stops video decoders, audio and workers.
        comp?.dispose() // free all GL resources so a remount can't orphan them
      } catch {
        /* context already gone */
      }
      compositorRef.current = null
    }
    // Recreate the whole engine when the render resolution changes (renderScale
    // or the composition size) — or when the GPU comes back from a driver reset.
  }, [renderScale, compW, compH, glEpoch])

  // ── Save-before-quit handshake (main asks; we ack) ──────────────────
  useEffect(() => {
    const off = window.api.onAppBeforeClose(async () => {
      // A session file only changes when you save it (sessionGuard) : quitting
      // asks when something changed (Save / Don't save / Cancel); an
      // installation never asks and keeps a recovery copy.
      try {
        if (!kioskMode) await window.api.appCloseHold()
        if (!(await leaveSession('quitting', !kioskMode))) {
          await window.api.appCloseCancel()
          return
        }
      } catch {
        /* never block the quit on an error */
      }
      window.api.appCloseProceed()
    })
    return off
  }, [])

  // ── Push the live session to main for the 60s autosave loop ─────────
  useEffect(() => {
    // Serializing the whole session (every scene's composition, collage pools,
    // EDLs) on EVERY store write floods the IPC boundary — 25 Hz during surface
    // playback, one write per pointermove on a slider drag — though main only
    // writes the autosave to disk every 60s. Coalesce to a trailing push at most
    // ~once/second : crash recovery then loses at most the last second of work.
    // (It costs a frame : 20-28 ms for a big session, measured. So never while
    // a scene change or a Randomize is under way : it waits for the picture to
    // land, then for an idle moment.)
    let timer: ReturnType<typeof setTimeout> | null = null
    const push = (): void => {
      const st = useStore.getState()
      void window.api.setCurrentSession({ ...st.exportSession(), opsiaPath: st.sessionPath })
    }
    const later = (): void => {
      timer = setTimeout(() => {
        if (morphBusy()) { later(); return }
        const idle = (window as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
        if (idle) idle(() => { timer = null; push() }, { timeout: 2000 })
        else { timer = null; push() }
      }, 1000)
    }
    const schedule = (): void => {
      if (timer) return
      later()
    }
    push() // seed main with the current session immediately
    const unsub = useStore.subscribe(schedule)
    return () => {
      unsub()
      if (timer) clearTimeout(timer)
    }
  }, [])

  async function openSession(): Promise<void> {
    const res = await window.api.sessionOpen()
    if (res) {
      // Changes to the session being left : asked about (sessionGuard), never
      // saved silently.
      if (!(await leaveSession(`opening ${res.path.split(/[\\/]/).pop() ?? 'a session'}`))) return
      // Guard the load : loadSession is defensive, but a corrupt/foreign file
      // that slips past validation must not throw here and leave a half-applied
      // state.
      try {
        dropContinuous() // (a fader queued for the old session must not land in this one)
        useStore.getState().loadSession(res.session)
        useStore.getState().setSessionPath(res.path) // Save now overwrites this file
        markClean()
        recentSessions.touch(res.path)
        showToast(`Opened · ${res.path.split(/[\\/]/).pop() ?? 'session'}`)
      } catch (e) {
        console.error('[session] load failed:', (e as Error).message)
      }
    }
  }

  // Open a session by its path (a recent one, a favorite, a file dropped on the
  // window) : asked about the one being left, like Open. A file that is gone (or
  // not a session) leaves the recent list (a favorite stays, flagged : it was
  // starred on purpose). `interactive` false = a learned pad opening a favorite :
  // never a dialog mid-show (unsaved changes go to a recovery copy).
  async function openSessionPath(path: string, interactive = true): Promise<void> {
    const label = baseName(path)
    let session: unknown = null
    try { session = await window.api.sessionLoad(path) } catch { session = null }
    if (!session) {
      showToast(`Couldn't open ${label} : the file is gone or is not a session`, 'warn', 6000)
      recentSessions.remove(path)
      return
    }
    if (!(await leaveSession(`opening ${label}`, interactive))) return
    try {
      dropContinuous() // (a fader queued for the old session must not land in this one)
      useStore.getState().loadSession(session as Parameters<ReturnType<typeof useStore.getState>['loadSession']>[0])
      useStore.getState().setSessionPath(path)
      markClean()
      recentSessions.touch(path)
      showToast(`Opened · ${label}`)
    } catch (e) {
      console.error('[session] load failed:', (e as Error).message)
    }
  }
  const openPathRef = useRef(openSessionPath)
  openPathRef.current = openSessionPath

  // Files dropped anywhere on the window (not on a layer row or an Audio Layer
  // slot, which take their own) : a session opens; anything else says where it
  // goes. The page never navigates to a dropped file (main blocks that too).
  useEffect(() => {
    const over = (e: DragEvent): void => {
      if (!isFileDrag(e)) return
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
    }
    const drop = (e: DragEvent): void => {
      if (!isFileDrag(e)) return
      e.preventDefault()
      const items = droppedPaths(e)
      if (!items.length || openDroppedSession(items)) return
      showToast("Drop a film, a sound file or a folder on a layer's A or B row, a sound on an Audio Layer slot, or a session file anywhere", 'ok', 6000)
    }
    // a session file dropped on a layer row, an Audio Layer slot… opens too
    setSessionDropOpener((path) => void openPathRef.current(path))
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => {
      setSessionDropOpener(null)
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
    }
  }, [])

  // New session. The button asks about unsaved changes; a learned MIDI pad
  // (session:new) never stops the show : it keeps a recovery copy instead.
  async function doNewSession(interactive = true): Promise<void> {
    if (!(await leaveSession('starting a new session', interactive))) return
    useStore.getState().newSession()
    noteMorphSweep('session:new', useStore.getState().morphMs, 'picture') // (the button draws the Morph time)
    markClean()
    showToast('New session')
  }
  // Expose New / Open to the MIDI router so their dice-style buttons are learnable.
  useEffect(() => {
    registerNewSession(() => void doNewSession(false))
    registerOpenSession(() => void openSession())
    // a favorite by its place (act:fav:<n>) opens the way a recent one does
    registerOpenSessionPath((p, interactive) => openPathRef.current(p, interactive))
    return () => { registerNewSession(null); registerOpenSession(null); registerOpenSessionPath(null) }
  }, [])

  // One-shot blue flash on the Save button (dataFLOU's confirmation gesture) —
  // class re-add restarts the animation on every successful save.
  const saveBtnRef = useRef<HTMLButtonElement>(null)
  function flashSave(): void {
    const el = saveBtnRef.current
    if (!el) return
    el.classList.remove('flash-blue')
    void el.offsetWidth
    el.classList.add('flash-blue')
  }

  // Save As : always prompts; remembers the chosen path for later plain Saves.
  // The session takes the file's name (main writes it inside the file too).
  async function saveSessionAs(): Promise<boolean> {
    const st = useStore.getState()
    const path = await window.api.sessionSaveAs(st.exportSession(), st.sessionPath)
    if (path) {
      st.setSessionPath(path)
      st.setName(path.split(/[\\/]/).pop()?.replace(/\.opsia\.json$/i, '').replace(/\.json$/i, '') ?? st.name)
      markClean()
      recentSessions.touch(path)
    }
    return path != null
  }

  // Save : overwrites the current file in place (no dialog). Falls back to Save
  // As the first time (nothing saved/opened yet).
  async function saveSession(): Promise<void> {
    const st = useStore.getState()
    if (st.sessionPath) {
      await window.api.sessionSave(st.exportSession(), st.sessionPath)
      markClean()
      recentSessions.touch(st.sessionPath)
      flashSave()
    } else if (await saveSessionAs()) {
      // First-time save promotes Save As → Save; confirm that one too.
      flashSave()
    }
  }

  return (
    // CSS zoom scales the whole chrome; h-screen compensates by 1/zoom so
    // the layout still fills the window exactly.
    <div
      className="flex flex-col bg-bg font-app text-text"
      style={{ zoom: uiZoom, height: `calc(100vh / ${uiZoom})` }}
    >
      {/* ── Top bar ─────────────────────────────────────────────── */}
      {/* One line at any usual window size : the bar (a size container) gives up
          room in steps as it narrows (styles.css, "top bar"), wrapping only past
          the last one. */}
      <header className="topbar border-b border-border bg-panel">
      <div className="tb-row flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2 pr-6">
        <h1
          className="select-none font-mono text-[15px] font-semibold uppercase tracking-[0.2em]"
          // Restrained glitch signature on the title : a faint chromatic
          // aberration, never spectacle (brief §10).
          style={{ textShadow: '0.5px 0 rgb(var(--c-accent) / 0.5), -0.5px 0 rgb(var(--c-accent2) / 0.5)' }}
        >
          Palinopsia
        </h1>
        <input
          className="tb-name input w-28 text-[12px]"
          value={name}
          onChange={(e) => setName(e.target.value)}
          title="Session name"
        />
        <SessionLoader />
        <div className="flex items-center gap-1">
          <span className="relative inline-flex">
            <MidiLearnOverlay id="session:new" />
            <button
              className="btn relative text-[12px]"
              onClick={() => void doNewSession()}
              title="New blank session (undoable; the current session is saved first) · MIDI-learnable"
            >
              New
              <MorphSweep k="session:new" shape="edge" />
            </button>
          </span>
          <span className="relative inline-flex">
            <MidiLearnOverlay id="session:open" />
            <button className="btn rounded-r-none text-[12px]" onClick={openSession} title="Open a session from a file dialog (or drop a session file on the window) · MIDI-learnable">
              Open
            </button>
            <RecentButton onOpen={(p) => void openSessionPath(p)} />
          </span>
          <button
            ref={saveBtnRef}
            className="btn text-[12px]"
            onClick={saveSession}
            title="Save (Ctrl+S) : overwrites the current file (Save As the first time)"
          >
            Save
          </button>
          <button
            className="btn text-[12px]"
            onClick={() => void saveSessionAs()}
            title="Save As : choose a new file"
          >
            Save<span className="tb-long"> As</span>
          </button>
        </div>
        <GenerateMenu />
        {/* Right-side controls as one ml-auto group : they wrap together (still
            right-aligned) instead of the old flex-1 spacer stranding them on a
            half-empty second line. */}
        <div className="tb-group ml-auto flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {(() => {
          const sinks = [
            ndiActive && 'NDI',
            shareActive && (window.api.platform === 'darwin' ? 'Syphon' : 'Spout'),
            hiveOutActive && 'HIVE'
          ].filter(Boolean)
          return sinks.length > 0 ? (
            <span
              className="font-mono text-[10px] text-accent"
              title="External output active"
            >
              {sinks.join(' · ')}
            </span>
          ) : null
        })()}
        {/* MIDI Learn : moved up from the Transport (World moved down there).
            Blue while active — the app's MIDI-learn colour. */}
        <button
          onClick={() => setMidiLearnMode(!midiLearnMode)}
          className="btn text-[12px]"
          style={
            midiLearnMode
              ? { background: 'rgba(90, 150, 255, 0.6)', color: '#fff', borderColor: 'rgba(90, 150, 255, 1)' }
              : undefined
          }
          title={
            midiLearnMode
              ? 'Learn ON : click a highlighted control, then move a knob / hit a pad on a MIDI controller, or move a control on an OSC controller (any address outside /opsia), to bind it. Right-click a green one to clear. Click here (or press L / Esc) to exit.'
              : 'Learn (shortcut : L, from any tab) : map MIDI knobs and pads, and OSC controllers in their own addresses, to Macro knobs, transport controls, Vary / Randomize / Sonify and scenes.'
          }
        >
          Learn
        </button>
        {/* while it is on : where what it learns goes (this computer / this session) */}
        {midiLearnMode && <LearnScopeSwitch short />}
        <RecPill />
        <InputDot />
        <AgentBadge />
        <UndoButtons />
        <div className="flex items-center gap-0.5" title="UI zoom : Ctrl+= / Ctrl+- / Ctrl+0">
          <button className="btn px-1.5 text-[12px]" onClick={() => setUiZoom(uiZoom - 0.05)}>
            −
          </button>
          <span className="tb-zoompct w-9 text-center font-mono text-[10px] text-muted">
            {Math.round(uiZoom * 100)}%
          </span>
          <button className="btn px-1.5 text-[12px]" onClick={() => setUiZoom(uiZoom + 0.05)}>
            +
          </button>
        </div>
        {/* Theme : sizes to its widest entry (no fixed width). */}
        <select
          className="input select-compact shrink-0 text-[12px]"
          value={theme}
          onChange={(e) => setTheme(e.target.value as ThemeName)}
          title="Theme"
        >
          {THEME_ORDER.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        {/* Panic flush : moved up from the Transport, sits at the far right. */}
        <span className="relative flex shrink-0">
          <MidiLearnOverlay id="fire:flush" />
          <button
            onClick={() => {
              firePanic()
              flushFlash()
            }}
            className={`btn text-[12px] ${flushFlashing ? '!border-danger !text-danger' : ''}`}
            title="Panic flush (0) : empty every self-feeding buffer (feedback, and the datamosh / sediment / corrode / scanner / echo accumulators) so a runaway image recovers WITHOUT a reload. Parameters, modulators and the clock stay put."
          >
            ⚡ Flush
          </button>
        </span>
        {/* Black : the whole show to black over the Morph time, and back (black.ts). */}
        <BlackButton />
        {/* ☕ Buy Me a Coffee : quiet, last, absent until an address is set */}
        <SupportButton />
        </div>
      </div>
      </header>
      {/* files the session plays that are missing on this computer */}
      <MediaBanner />
      <SessionMediaDialog />

      {/* ── Body: preview + layer strips ────────────────────────── */}
      <main className="flex min-h-0 flex-1 gap-2 overflow-hidden p-3">
        {/* Output preview : the live composite, front and centre (brief §10.1) */}
        <section ref={previewColRef} className="flex min-w-0 flex-1 flex-col gap-2">
          <div
            ref={previewRef}
            className={`relative overflow-hidden rounded-md border border-border bg-black ${bigPreview ? 'min-h-0 flex-1' : previewH === null ? 'min-h-[160px] flex-1' : 'shrink-0'}`}
            // never past what the column holds (a smaller window, a bigger UI
            // zoom, another display) : the bar and some panels always stay below
            style={!bigPreview && previewH !== null ? { height: previewH, maxHeight: `calc(100% - ${PREVIEW_ROOM}px)` } : undefined}
            // the dome on : the flat master or the 3D dome
            onContextMenu={(e) => {
              if (!domeOn) return
              e.preventDefault()
              setPreviewMenu({ x: e.clientX, y: e.clientY })
            }}
          >
            <canvas
              ref={canvasRef}
              width={1920}
              height={1080}
              className="h-full w-full object-contain"
              // Subtle scanline signature over the preview (brief §10). Below 1×
              // the low-res backing store upscales with crisp pixels (lo-fi look).
              style={{
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgb(255 255 255 / 0.015) 0 1px, transparent 1px 3px)',
                imageRendering: renderScale < 1 ? 'pixelated' : 'auto'
              }}
            />
            {/* the 3D dome over the canvas, which keeps rendering the master under it
                (the viewer takes it off the card) */}
            {preview3d ? <DomeViewer compact covered={previewCovered} /> : <PreviewPointerOverlay canvasRef={canvasRef} />}
            <PictureCapsule
              big={bigPreview}
              onBig={() => setBigPreview((b) => !b)}
              output={domeOn ? `dome ${domeRes}²${preview3d ? ' · 3D' : ''}` : `${Math.round(compW * renderScale)}×${Math.round(compH * renderScale)}`}
              outputTitle={
                domeOn
                  ? `Dome : a ${domeRes}² master from a ${Math.round(compW * renderScale)}×${Math.round(compH * renderScale)} composition`
                  : `The output : ${Math.round(compW * renderScale)}×${Math.round(compH * renderScale)}`
              }
              fps={<FpsTag />}
            />
          </div>
          {!bigPreview && (
            <PreviewSizer
              previewRef={previewRef}
              colRef={previewColRef}
              onSize={(h) => setPreviewH(h)}
              onCommit={(h) => { try { if (h === null) localStorage.removeItem('opsia.previewH'); else localStorage.setItem('opsia.previewH', String(Math.round(h))) } catch { /* blocked */ } }}
              set={previewH !== null}
            />
          )}
          {/* the panels under the preview : they scroll when they don't fit (the
              preview keeps at least 160 px : a tall Inspector once squeezed it to
              nothing), and fill what's left once you size the preview */}
          <div className={bigPreview ? 'hidden' : previewH === null ? 'flex min-h-0 shrink flex-col gap-2 overflow-y-auto' : 'flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto'}>

          {/* Scene bank : recallable full-instrument states (brief §10.7) */}
          <Collapsible sectionKey="scenes" title="scenes">
            <SceneBank />
          </Collapsible>

          {/* Auto-generated control panel : the selection's ISF INPUTS
              rendered as themed controls (brief §10.3). */}
          <Collapsible sectionKey="inspector" title="inspector">
            <Inspector />
          </Collapsible>

          {/* Master FX rack : chips layout, zero blank space (brief §10.5);
              the warp/mapping stage joins it in Phase 8. */}
          <Collapsible sectionKey="master" title="master fx">
            <MasterRackStrip />
          </Collapsible>
          </div>
        </section>

        {/* Drag handle : the layers column is resizable */}
        <LayerColumnHandle onResize={dragColumn} onFit={fitColumn} width={columnWidth} />

        {/* Right column : three switchable views: Layers strips, the compact
            Mixer (M key), or the Finishing Touches finalizers stack. */}
        <aside
          className="flex shrink-0 flex-col gap-2 overflow-y-auto overflow-x-hidden pr-0.5"
          // The scrollbar's room is always kept : with it coming and going, the
          // width that fits the tabs flipped between two values (a render loop).
          style={{ width: columnWidth, scrollbarGutter: 'stable' }}
        >
          <RightViewTabs onNeed={setFitWidth} />
          {rightView === 'mixer' ? (
            <MixerPanel />
          ) : rightView === 'finishing' ? (
            <FinishingTouches />
          ) : rightView === 'feel' ? (
            <FeelPanel />
          ) : rightView === 'assemble' ? (
            <AssemblePanel />
          ) : rightView === 'io' ? (
            // Setup lives out of the way : Audio + MIDI + OSC as collapsible
            // sections (A toggles this tab).
            <>
              <AudioPanel />
              <MidiPanel />
              <OscPanel />
              <DataflouSection />
              <LinkSection />
              <ResolumeSection />
              <McpSection />
            </>
          ) : rightView === 'perf' ? (
            // The live load meter, on its own tab : it only meters while shown.
            // Under it, the Picture readout : every feature the picture reports,
            // with the depth engine's menu at its head (moved from the top bar in
            // v1.3.2 : it sits by the depth and relief it fills, and shows folded).
            <>
              <PerformancePanel />
              <Collapsible sectionKey="picture" title="picture" className="border-t border-border bg-panel px-3 py-1.5" extra={<span className="min-w-0 truncate font-mono text-[9px] normal-case text-muted/70">what the picture reports</span>} trail={<DepthMenu />}>
                <PictureReadout />
              </Collapsible>
            </>
          ) : (
            <>
              {/* The stack in its order, bottom to top : the Background (under
                  everything), then Layer 1 (on it) up to Layer 4 (on top). */}
              <BackgroundPanel />
              {[0, 1, 2, 3].map((i) => (
                <LayerPanel key={i} index={i} />
              ))}
              {/* The Audio Layer : the sound, over the picture's stack. */}
              <AudioLayerPanel />
              {/* Metasurface : the scene bank as a continuous 2D plane you play
                  by dragging (Bencina 2005). Collapsed by default. */}
              <Collapsible sectionKey="surface" title="surface" extra={<SurfaceOnToggle />}>
                <SurfacePad />
              </Collapsible>
            </>
          )}
        </aside>
      </main>

      {/* ── Modulation: 8-mod bank + capped matrix (brief §10.4) ── */}
      <ModulationPanel />

      {/* ── Macro Controller : 16 knobs (brief §6), shown by the Modulation
             row's MACRO button (hidden by default; the knobs play either way) ── */}
      <MetaBar />

      {/* Audio + MIDI + OSC + Link setup lives in the right column's Connect
          tab (A) : performance space stays for creation, setup out of the way. */}

      {/* ── Transport (BPM + Randomize) ───────────────────────────── */}
      <Transport />
      {previewMenu && domeOn && (
        <RecentMenu
          x={previewMenu.x}
          y={previewMenu.y}
          header="Preview"
          items={[
            {
              label: `${previewDome ? '✓' : '\u2003'} Show as the 3D dome`,
              onClick: () => useStore.getState().setPreviewDome(true),
              title: 'The preview becomes the dome viewer : the room at its real size, drag to look, the wheel zooms, seats at the top left, click it then WASD walks. Clicking or dragging on the picture (Marbling, Relief, Brushes, Stamp, Diffusion, Touch, Ripple…) and turning a 3D object (Model, Grid Mesh, Point Cloud) wait for the flat master. Shift+V'
            },
            {
              label: `${previewDome ? '\u2003' : '✓'} Show the flat master`,
              onClick: () => useStore.getState().setPreviewDome(false),
              title: 'The preview shows the domemaster itself : clicking and dragging on the picture play on the sources again. Shift+V'
            }
          ]}
          onClose={() => setPreviewMenu(null)}
        />
      )}

      {/* ── Output / Mapping page : full-screen takeover (canvas keeps
             rendering underneath so the live mirror + engine never stop) ── */}
      {outputPageOpen && !outputPageWindow && <OutputPage canvasRef={canvasRef} />}
      {lightsPageOpen && <LightsPage canvasRef={canvasRef} />}
      {sonifyPageOpen && !sonifyPageWindow && <SonifyPage canvasRef={canvasRef} />}
      {worldPageOpen && <WorldPage />}
      {sourceEditorOpen && <SourceEditor />}
      {sequencePageOpen && !sequencePageWindow && <SequencePage canvasRef={canvasRef} />}
      {bodyPageOpen && !bodyPageWindow && <BodyPage />}
      {resolumePageOpen && <ResolumePage />}
      {/* ...or each in a window of its own (its button's right-click menu) */}
      {complexPageOpen && (complexPageWindow ? <PageWindow page="complex"><ComplexOutputPage inWindow /></PageWindow> : <ComplexOutputPage />)}
      {outputPageOpen && outputPageWindow && (
        <PageWindow page="output">
          <OutputPage canvasRef={canvasRef} inWindow />
        </PageWindow>
      )}
      {domeViewWindow && (
        <PageWindow page="dome">
          <DomeViewerPage />
        </PageWindow>
      )}
      {bodyPageOpen && bodyPageWindow && (
        <PageWindow page="body">
          <BodyPage inWindow />
        </PageWindow>
      )}
      {sonifyPageOpen && sonifyPageWindow && (
        <PageWindow page="sonify">
          <SonifyPage canvasRef={canvasRef} inWindow />
        </PageWindow>
      )}
      {sequencePageOpen && sequencePageWindow && (
        <PageWindow page="sequence">
          <SequencePage canvasRef={canvasRef} inWindow />
        </PageWindow>
      )}
      <BodyPip />

      {/* Crash recovery : offer to restore the last autosave after an unclean exit. */}
      {crashEntry && (
        <ConfirmModal
          title={`Palinopsia didn't close cleanly last time. Restore your last autosave${
            crashEntry.name ? ` ("${crashEntry.name}")` : ''
          }?`}
          yesLabel="Restore"
          noLabel="Discard"
          onYes={() => {
            const entry = crashEntry
            setCrashEntry(null)
            void (async () => {
              try {
                const session = await window.api.autosaveLoad(entry.path)
                dropContinuous() // (a fader queued for the old session must not land in this one)
                useStore.getState().loadSession(session)
                // Re-link the file it came from, so Save goes back there (it
                // used to restore with no file, and the next switch wrote it
                // over whatever session shared its name). It differs from that
                // file, so leaving it asks.
                const from = (session as { opsiaPath?: string | null }).opsiaPath ?? null
                useStore.getState().setSessionPath(from)
                markDirty()
                if (from) showToast(`Restored · ${from.split(/[\\/]/).pop()} (Save puts it back in that file)`)
              } catch {
                /* best-effort : a corrupt snapshot just leaves the fresh boot in place */
              }
            })()
          }}
          onNo={() => setCrashEntry(null)}
        />
      )}
      {leaveAsk && <SaveChangesModal title={leaveAsk.title} detail={leaveAsk.detail} onChoose={leaveAsk.done} />}
      {scenesAsk && (
        <AskModal title={scenesAsk.title} detail={scenesAsk.detail} onYes={() => scenesAsk.done(true)} onNo={() => scenesAsk.done(false)} />
      )}
      {helpOpen && <ShortcutHelp onClose={() => setHelpOpen(false)} />}
      <SearchEverything />
      <Toaster />
      {/* every right-click menu opens here, over everything */}
      <MenuHost />
    </div>
  )
}

// Live FPS over the preview's bottom-right corner : mirrors the resolution tag
// on the left, same font. Samples the render-loop meter on a light interval.
// An installation (kiosk launch) : quitting never stops on a dialog.
let kioskMode = false
// Frames the engine has drawn (the installation watchdog's heartbeat).
let engineFrames = 0

/** Open an installation's output on its display (main finds it, by id or name). */
async function openKioskOutput(windowed: boolean): Promise<void> {
  // set up to come back on its screens : the Complex Output instead of the one window
  if (complexWasLive() && useStore.getState().complexOut.screens.length) {
    cxRuntime.unattended = true
    useStore.getState().setComplexLive(true)
    return
  }
  try {
    const id = await window.api.kioskTargetDisplay()
    await window.api.outputOpen(id, windowed)
    useStore.getState().setOutputActive(true)
  } catch {
    /* no display : the operator window stays */
  }
}

function FpsTag(): JSX.Element {
  const [fps, setFps] = useState(0)
  // The render rides the display's vsync, so this number cannot exceed the
  // refresh rate. Showing the rate beside it is the difference between "the
  // instrument is drawing every frame" and "the instrument is dropping half of
  // them", and this corner is where that gets read mid-performance. Polled
  // slowly : it only changes if the display mode does, or the window moves to
  // another screen.
  const [hz, setHz] = useState<number | null>(null)
  useEffect(() => {
    const id = window.setInterval(() => setFps(currentFps()), 400)
    const readHz = (): void => {
      window.api
        .displayHz()
        .then(setHz)
        .catch(() => {})
    }
    readHz()
    const hzId = window.setInterval(readHz, 2000)
    return () => {
      window.clearInterval(id)
      window.clearInterval(hzId)
    }
  }, [])
  const title =
    hz != null
      ? 'Composition frames per second, then the refresh rate of the display this window is on. The render is locked to that rate, so matching it means every frame is drawn.'
      : 'Composition frames per second (rolling average).'
  return (
    <span className="cursor-help" title={title}>
      {fps > 0
        ? `${Math.round(fps)} fps${hz != null ? ` / ${formatHz(hz)} Hz` : ''}`
        : '- fps'}
    </span>
  )
}

// Segmented switch at the top of the right column: Layers / Mixer / Finishing.
/** The right column's tabs. `onNeed` reports the column width (CSS px) that holds
 *  them on one line : the tabs' own widths and gaps plus whatever the column adds
 *  around the row (its padding, the scrollbar's kept room), converted out of the
 *  UI zoom by the column's rendered width over its CSS width. Measured once on
 *  mount and when the column resizes; a change under 2 px is ignored, so the
 *  resize it causes settles at once. */
const TAB_LENS: GlassShape = { bezel: 5, scale: 4 } // barely bends : the letters under it stay whole

function RightViewTabs({ onNeed }: { onNeed: (w: number | ((prev: number) => number)) => void }): JSX.Element {
  const rightView = useStore((s) => s.rightView)
  const setRightView = useStore((s) => s.setRightView)
  const rowRef = useRef<HTMLDivElement | null>(null)
  const lensRef = useRef<HTMLDivElement | null>(null)
  useGlass(lensRef, TAB_LENS)
  // the lens sits on the tab that is on, and slides when another one is
  useLayoutEffect(() => {
    const row = rowRef.current
    const lens = lensRef.current
    if (!row || !lens) return
    const place = (): void => {
      const tab = row.querySelector<HTMLElement>('[data-on="1"]')
      if (!tab) return
      lens.style.left = `${tab.offsetLeft - 1}px`
      lens.style.top = `${tab.offsetTop - 1}px`
      lens.style.width = `${tab.offsetWidth + 2}px`
      lens.style.height = `${tab.offsetHeight + 2}px`
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(row)
    void document.fonts?.ready.then(place)
    return () => ro.disconnect()
  }, [rightView])
  useLayoutEffect(() => {
    const row = rowRef.current
    const col = row?.parentElement
    if (!row || !col) return
    const measure = (): void => {
      // A hidden one-line copy of the row, as wide as its content : the tabs, their
      // gaps and the font's own rounding at this zoom, exactly as drawn.
      const probe = row.cloneNode(true) as HTMLElement
      probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;flex-wrap:nowrap;width:max-content'
      col.appendChild(probe)
      const tabs = probe.getBoundingClientRect().width
      probe.remove()
      const colW = col.getBoundingClientRect().width
      const cssW = parseFloat(col.style.width) || col.offsetWidth
      const k = colW / cssW // rendered px per CSS px (the UI zoom)
      if (!(k > 0)) return
      const need = Math.max(240, Math.min(560, Math.ceil((tabs + (colW - row.getBoundingClientRect().width)) / k) + 1))
      onNeed((prev) => (Math.abs(prev - need) <= 2 ? prev : need))
    }
    measure()
    // A scrollbar coming or going, the UI zoom, the window : measure again.
    const ro = new ResizeObserver(measure)
    ro.observe(col)
    void document.fonts?.ready.then(measure)
    return () => ro.disconnect()
  }, [onNeed])
  // the Feel dials off rest (a dot on its tab, listed in its hover)
  const feelOff = useStore((s) => feelOffRest(s).join(' · '))
  const tabs: Array<{
    id: 'layers' | 'mixer' | 'finishing' | 'feel' | 'io' | 'perf' | 'assemble'
    label: string
    title: string
  }> = [
    { id: 'layers', label: 'layers', title: 'The 4 layer strips' },
    { id: 'mixer', label: 'mixer', title: 'Compact opacity/speed/blend for all 4 layers (M)' },
    { id: 'finishing', label: 'finishing', title: 'Finishing Touches : Vibe Palette · Context · Finalizer' },
    {
      id: 'feel',
      label: 'feel',
      title: `Feel (G) : whole-picture dials over everything at once. They ride on top of your settings and save with the session (not the two strobes, Shutter and Superimposition, which New and Open turn off).${feelOff ? ` Not at rest : ${feelOff}` : ' All at rest.'}`
    },
    { id: 'io', label: 'connect', title: 'Connect (A) : the audio bus, MIDI (controller input + learned bindings + output), OSC input/OSCQuery, dataflou, Ableton Link, Resolume and the Agent, each a collapsible section' },
    {
      id: 'perf',
      label: 'performance',
      title: 'Performance : the whole instrument\'s live load (fps, GPU, VRAM, CPU per section, estimated memory, what is running)'
    },
    {
      id: 'assemble',
      label: 'assemble',
      title:
        'Assemble (E) : the automatic editor. Analyze a folder of video into a descriptor point cloud, then generate an edit from it'
    }
  ]
  return (
    <div ref={rowRef} className="tab-track relative flex shrink-0 flex-wrap items-center gap-0.5 px-[3px] py-[2px]">
      {tabs.map((t) => (
        <button
          key={t.id}
          data-on={rightView === t.id ? '1' : undefined}
          onClick={() => setRightView(t.id)}
          title={t.title}
          // no-sheen : the selected tab's glass is the sliding lens, the others are plain words
          className={`no-sheen relative rounded-full border border-transparent px-2 py-0.5 font-mono text-[9px] transition-colors ${
            rightView === t.id ? 'text-accent' : 'text-muted hover:text-text'
          }`}
        >
          {t.label}
          {/* a dial off rest : the dot says Feel is changing the picture. Laid over
              the tab's corner, so the tab never changes width and the glass lens
              never has to follow it. */}
          {t.id === 'feel' && (
            <span
              className={`pointer-events-none absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-accent transition-opacity duration-200 ${feelOff ? 'opacity-100' : 'opacity-0'}`}
            />
          )}
        </button>
      ))}
      <div ref={lensRef} className="glass-tab" />
    </div>
  )
}

function MasterRackStrip(): JSX.Element {
  const master = useStore((s) => s.composition.master)
  const applyMasterPreset = useStore((s) => s.applyMasterPreset)
  const randomizeMasterParams = useStore((s) => s.randomizeMasterParams)
  const toggleMasterChain = useStore((s) => s.toggleMasterChain)
  // The menu names the chain that plays : the one picked here or by an action
  // while it is still loaded, else a chain holding exactly these effects (yours
  // first), else one with the same effects (a scene, a Generate, the dice),
  // else nothing (userChains.ts chainPlaying).
  const [picked, setApplied] = useState('')
  const mine = useUserChains()
  const applied = chainPlaying(master.filter((f) => !f.locked), [picked, lastActionChain()])
  // right-click the strip : save the chain, rename or delete one of yours
  const [chainMenu, setChainMenu] = useState<{ x: number; y: number } | null>(null)
  const [flashing, flash] = useFlash()
  // Regular (user-added) FX wrap on the left; the three pinned finalizers
  // (Vibe / Context / Finalizer) stay clustered at the rightmost : clicking one
  // opens the Finishing view, not the shared Inspector.
  const rackFx = master.filter((f) => !f.locked)
  const lockedFx = master.filter((f) => f.locked)
  // The "chain" On/Off state : on when every user FX is enabled.
  const chainOn = rackFx.length > 0 && rackFx.every((f) => f.enabled)
  return (
    <>
    {/* A header line : the chain's controls (on, dice, presets, + fx, the two
        menus alike) and the finishing at its end; the effects underneath, across
        the whole width (a long chain runs under the finishing too). */}
    <div
      className={`flex min-w-0 flex-col gap-1.5 rounded-md border bg-panel2/40 p-2 transition-colors ${
        flashing ? 'animate-pulse border-danger ring-1 ring-danger' : 'border-border'
      }`}
      // (an effect's chip and + fx keep menus of their own; a menu open in the
      // window's menu host is not part of the strip)
      onContextMenu={(e) => {
        if (!e.currentTarget.contains(e.target as Node)) return
        e.preventDefault()
        setChainMenu({ x: e.clientX, y: e.clientY })
      }}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      <span className="relative inline-flex shrink-0">
        <MidiLearnOverlay id="master:chain" />
        <button
          onClick={toggleMasterChain}
          disabled={rackFx.length === 0}
          className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide transition-colors disabled:opacity-40 ${
            chainOn
              ? 'border-accent bg-accent/15 text-accent'
              : 'border-border text-muted hover:text-text'
          }`}
          title={
            rackFx.length === 0
              ? 'No master FX to toggle'
              : chainOn
                ? 'Master FX chain ON : click to bypass all (keeps Finishing Touches)'
                : 'Master FX chain OFF : click to enable all'
          }
        >
          chain {chainOn ? 'on' : 'off'}
        </button>
      </span>
      <span className="relative inline-flex shrink-0">
        <MidiLearnOverlay id="rand:master" />
        <DiceButton
          diceKey="rand:master"
          onRoll={() => {
            randomizeMasterParams()
            flash()
          }}
          flashing={flashing}
          className={`shrink-0 rounded border px-1 font-mono text-[10px] leading-4 transition-colors ${
            flashing
              ? 'animate-pulse border-danger bg-danger/25 text-danger'
              : 'border-accent/50 bg-accent/10 text-accent hover:bg-accent/20'
          }`}
          title="Randomize the master FX parameters (keeps the chain + your Vibe)"
        />
      </span>
      <SearchSelect
        className="w-32 shrink-0 text-[10px]"
        value={applied}
        placeholder="chain presets…"
        options={[
          ...mine.map((p) => ({
            value: userChainKey(p.name),
            label: p.name,
            group: MY_CHAINS,
            title: `One of your chains : ${p.fx.map((f) => SHADER_BY_ID[f.shaderId]?.name ?? f.shaderId).join(' · ')}`,
            ...(p.thumb ? { thumb: p.thumb } : {})
          })),
          ...MASTER_PRESETS.map((p) => ({ value: p.name, label: p.name, group: p.group }))
        ]}
        onChange={(v) => {
          const e = chainByKey(v)
          if (e) {
            applyMasterPreset(e.preset.fx, e.preset.vibe, e.preset.context)
            setApplied(v)
          }
        }}
        title="Master chain presets : replaces the chain and sets the Vibe accordingly. Right-click the strip to save the chain as one of yours"
      />
      <FxAddSelect scope={{ kind: 'master' }} className="w-32 shrink-0" />
      {/* Pinned finalizers : clustered at the rightmost, never wrapping apart.
          A global finishing on/off pill mirrors the one in the Finishing view. */}
      {lockedFx.length > 0 && (
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <FinishingToggle
            on={lockedFx.every((f) => f.enabled)}
            onClick={() => useStore.getState().toggleFinishing()}
          />
          <FxChips scope={{ kind: 'master' }} fx={lockedFx} nowrap />
        </div>
      )}
      </div>
      {/* The chain's effects : their own rows, wrapping across the full width. */}
      {rackFx.length > 0 && <FxChips scope={{ kind: 'master' }} fx={rackFx} />}
    </div>
    {chainMenu && <MyChainsMenu x={chainMenu.x} y={chainMenu.y} onClose={() => setChainMenu(null)} />}
    <MyChainDialogs onSaved={setApplied} />
    </>
  )
}

// A scene change plays the old picture on while its shaders compile in the
// background : never longer than this (then it goes, and the engine's own hold
// covers what is left). Measured : a recall's compiles land in 0.1-0.6 s.
const SCENE_PREP_MAX_MS = 1500
// A launch warm-up shader still compiling is asked again this many times.
const PREWARM_TRIES = 600

/** What a sized preview leaves under it in its column : the bar and a strip of
 *  the panels (px, in the column's own units). */
const PREVIEW_ROOM = 70

/** The bar under the preview : drag to size the preview (the panels below then
 *  scroll), double-click to let it take what the panels leave again. Pointer
 *  deltas go through the preview's own box, so the UI zoom (CSS zoom) is right. */
function PreviewSizer({
  previewRef,
  colRef,
  onSize,
  onCommit,
  set
}: {
  previewRef: React.RefObject<HTMLDivElement | null>
  colRef: React.RefObject<HTMLElement | null>
  onSize: (h: number | null) => void
  onCommit: (h: number | null) => void
  set: boolean
}): JSX.Element {
  const drag = useRef<{ y: number; h: number; k: number; max: number; id: number; last: number } | null>(null)
  return (
    <div
      className="group -my-1.5 flex h-3 shrink-0 cursor-row-resize items-center justify-center"
      style={{ touchAction: 'none' }}
      title={set ? 'Drag to size the preview · double-click : back to automatic' : 'Drag to size the preview (the panels below then scroll)'}
      onPointerDown={(e) => {
        const pv = previewRef.current, col = colRef.current
        if (!pv || !col) return
        const r = pv.getBoundingClientRect()
        const k = pv.offsetHeight > 0 ? r.height / pv.offsetHeight : 1
        drag.current = { y: e.clientY, h: pv.offsetHeight, k, max: Math.max(120, col.offsetHeight - PREVIEW_ROOM), id: e.pointerId, last: pv.offsetHeight }
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || e.pointerId !== d.id) return
        const h = Math.max(80, Math.min(d.max, d.h + (e.clientY - d.y) / d.k))
        d.last = h
        onSize(h)
      }}
      onPointerUp={(e) => {
        const d = drag.current
        if (!d || e.pointerId !== d.id) return
        drag.current = null
        onCommit(d.last)
      }}
      onDoubleClick={() => { onSize(null); onCommit(null) }}
    >
      <span className={`h-1 w-16 rounded-full transition-colors ${set ? 'bg-accent/50' : 'bg-border'} group-hover:bg-accent`} />
    </div>
  )
}

/** Open ▾ : your favorite sessions (starred, in the order you starred them),
 *  then the sessions opened or saved lately (× takes one off its list, ☆ stars
 *  a recent one). A favorite whose file is gone stays, flagged. */
function RecentButton({ onOpen }: { onOpen: (path: string) => void }): JSX.Element {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const sessionPath = useStore((s) => s.sessionPath)
  // the lists change while the menu is open (a star) : draw it again
  const [, redraw] = useState(0)
  useEffect(() => {
    if (!menu) return
    const bump = (): void => redraw((n) => n + 1)
    const a = favoriteSessions.subscribe(bump)
    const b = recentSessions.subscribe(bump)
    return () => { a(); b() }
  }, [menu])
  // which favorites' files are gone, looked at each time the menu opens
  const [missing, setMissing] = useState<Set<string>>(new Set())
  useEffect(() => {
    if (!menu) return
    const paths = favoriteSessions.list().map((f) => f.path)
    if (!paths.length) return
    let live = true
    window.api.mediaCheck(paths).then(
      (kinds) => { if (live) setMissing(new Set(paths.filter((p) => kinds[p] !== 'file'))) },
      () => { /* unknown : nothing flagged */ }
    )
    return () => { live = false }
  }, [menu])
  // another session's pictures as scenes of this one (the session stays)
  const addAsScenes = {
    label: 'Add a session as scenes…',
    title: 'Pick a session file : what it opens on becomes a scene here (its own scenes too, if you want them). This session stays open.',
    onClick: () => { setMenu(null); void addSessionAsScenes() }
  }
  const media = { label: 'Session media…', onClick: () => { setMenu(null); openSessionMedia() } }
  const list = menu ? recentSessions.list() : []
  const favs = menu ? favoriteSessions.list() : []
  // the same name twice : the folder tells them apart
  const label = (all: Array<{ name: string }>, p: string, name: string): string =>
    all.filter((r) => r.name === name).length > 1 ? `${name}  (${baseName(p.replace(/[\\/][^\\/]*$/, ''))})` : name
  const star = (path: string): void => {
    if (!favoriteSessions.toggle(path)) showToast(`The favorites are full (${MAX_FAVORITES}) : take one off first`, 'warn')
  }
  const isFav = favoriteSessions.has(sessionPath)
  const full = favs.length >= MAX_FAVORITES
  const favItems: MenuItem[] = [
    { label: 'Favorites', heading: true, title: 'Sessions you starred, in the order you starred them. A pad, a key or a body rule opens one by its place (FAVORITE 1, 2…)' },
    ...favs.map((f, i) => {
      const gone = missing.has(f.path)
      return {
        label: label(favs, f.path, f.name),
        hint: gone ? 'file missing' : undefined,
        title: gone
          ? `${f.path} is not there now (moved, renamed or on a drive not plugged in) : × takes it off the favorites`
          : `${f.path} · FAVORITE ${i + 1} as a trigger`,
        onClick: () => { setMenu(null); onOpen(f.path) },
        onDelete: () => favoriteSessions.remove(f.path),
        deleteTitle: `Take ${f.name} off the favorites (the file stays)`
      }
    }),
    sessionPath
      ? {
          label: isFav ? '★ Take this session off favorites' : '☆ Add this session to favorites',
          disabled: !isFav && full,
          title: !isFav && full ? `The favorites are full (${MAX_FAVORITES}) : take one off first` : sessionPath,
          keepOpen: true,
          onClick: () => star(sessionPath)
        }
      : { label: '☆ Add this session to favorites', disabled: true, title: 'Save the session first : a favorite is a session file' }
  ]
  const recentItems: MenuItem[] = list.length
    ? [
        { label: 'Recent', heading: true },
        ...list.map((r) => {
          const starred = favoriteSessions.has(r.path)
          return {
            label: label(list, r.path, r.name),
            title: r.path,
            onClick: () => { setMenu(null); onOpen(r.path) },
            onStar: () => star(r.path),
            starred,
            starTitle: starred ? `Take ${r.name} off the favorites` : `Add ${r.name} to the favorites`,
            onDelete: () => { recentSessions.remove(r.path); setMenu({ ...menu! }) },
            deleteTitle: `Take ${r.name} off the list (the file stays)`
          }
        }),
        { label: '', divider: true },
        { label: 'Clear the recent list', onClick: () => { recentSessions.clear(); setMenu(null) } }
      ]
    : [{ label: 'Recent', heading: true }, { label: 'No recent sessions yet', disabled: true }, { label: '', divider: true }]
  return (
    <>
      <button
        className="btn rounded-l-none border-l-0 px-1.5 text-[11px]"
        onClick={(e) => {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
          setMenu((m) => (m ? null : { x: r.left, y: r.bottom + 2 }))
        }}
        title="Favorite and recent sessions"
        aria-label="Favorite and recent sessions"
      >
        ▾
      </button>
      {menu && (
        <RecentMenu
          x={menu.x}
          y={menu.y}
          items={[...favItems, { label: '', divider: true }, ...recentItems, addAsScenes, media]}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  )
}

function UndoButtons(): JSX.Element {
  const state = useUndoState()
  return (
    <div className="flex items-center gap-0.5" title="Undo / Redo : Ctrl+Z / Ctrl+Shift+Z">
      <button className="btn px-1.5 text-[12px]" onClick={undo} disabled={!state.undo}>
        ↩
      </button>
      <button className="btn px-1.5 text-[12px]" onClick={redo} disabled={!state.redo}>
        ↪
      </button>
    </div>
  )
}

/** Thin draggable divider between the preview and the layers column. */
function LayerColumnHandle({
  width,
  onResize,
  onFit
}: {
  width: number
  onResize: (w: number) => void
  /** Back to fitting the tabs (double-click). */
  onFit: () => void
}): JSX.Element {
  const drag = useRef<{ startX: number; startW: number; pointerId: number } | null>(null)
  return (
    <div
      className="w-1 shrink-0 cursor-col-resize rounded bg-border/60 transition-colors hover:bg-accent/60"
      style={{ touchAction: 'none' }}
      title="Drag to resize the layers column · double-click to fit it to its tabs again"
      onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => {
        drag.current = { startX: e.clientX, startW: width, pointerId: e.pointerId }
        ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e: ReactPointerEvent<HTMLDivElement>) => {
        const d = drag.current
        if (!d || e.pointerId !== d.pointerId) return
        // Handle sits left of the column: dragging left widens it.
        const w = d.startW + (d.startX - e.clientX)
        onResize(Math.max(240, Math.min(560, w)))
      }}
      onPointerUp={() => {
        drag.current = null
      }}
      onPointerCancel={() => {
        drag.current = null
      }}
      onDoubleClick={onFit}
    />
  )
}
