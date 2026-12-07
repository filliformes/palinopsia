// Inspector : the auto-generated control panel (brief §10.3). Points at the
// current selection (a source slot or an FX unit), renders its ISF INPUTS as
// themed controls, and writes edits back through the store : the same path
// OSC and the modulators (Phase 5) use, so the engine follows automatically.

import type { FxInstance, ModTarget, SidechainRef, SourceSlot } from '@shared/types'
import { Blink } from './Blink'
import { FX_OPACITY_INPUT } from '@shared/types'
import { diceFxUnitValues, randomizeInputs } from '../randomize'
import { pinnedInputs, PIN_WORDS, slotPin } from '../persist'
import { usePinItems } from './Pin'
import { SHADER_BY_ID } from '../shaders/isf'
import { blurbFor } from '../shaders/isf/shaderBlurbs'
import { generatorBlurb } from '../shaders/isf/sourceBlurbs'
import { inputsForShader, defaultInputs } from '../shaders/isf/inputs'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { CollageStrip } from './CollageStrip'
import { StampStrip } from './StampStrip'
import { SpecimenStrip } from './SpecimenStrip'
import { ModelStrip, type ModelTarget } from './ModelStrip'
import { SilhouetteFxStrip, SilhouetteStrip } from './SilhouetteStrip'
import { ColorTableStrip } from './ColorTableStrip'
import { COLORIZE_KEYS } from '../shaders/isf/colorTables'
import { ContextMenu, type MenuItem } from './ContextMenu'
import { floatModTargets, hasModulationOn, useFxMenuItems } from './fxMenu'
import { fxArrayFor, modTargetKey, useStore, type FxScope } from '../store'
import { controlKey } from '../modKey'
import { AutoControls, AssignContext, AssignRow, ColorPartSwitch, ModButton, useBound, useOnMacro } from './AutoControls'
import { GroupedControls, CONTROL_GROUPS, groupDim } from './GroupedControls'
import { registerLiveOverlay } from './liveOverlay'
import { CapturePicker } from './CapturePicker'
import { AvfReadout, DevicePicker } from './DevicePicker'
import { NdiInReadout, NdiPicker } from './NdiPicker'
import { ShareInReadout, SharePicker } from './SharePicker'
import { shareInName, shareInSpec } from '@shared/shareIn'
import { PresetPicker } from './PresetPicker'
import { useFlash } from './useFlash'
import { SourceFraming } from './SourceFraming'
import { DepthOffNote, depthOffText } from './DepthMenu'
import { VideoTransport } from './VideoTransport'
import { AudioLayerInspector } from './AudioLayerPanel'
import { AssembleTransport } from './AssembleTransport'
import { MidiLearnOverlay } from './MidiLearnOverlay'
import { FxBlendStrip } from './FxBlendStrip'
import { registerInspectorRandomize } from '../commands'
import { TEXT_FONTS, textFontWeightRange } from '../textFonts'
import { applyVibeColor } from '../vibeColor'
import { layerRackOf } from '../layerRack'
import { DiceButton } from './DiceButton'
import { layerShowsObject } from '../modelSources'
import type { CompositionState } from '@shared/types'

// Point Cloud : its PICTURE is a file (its file row shows only then)
const pcOnFile = (s: SourceSlot): boolean => Math.round(Number(s.inputs.own ?? 0)) === 3

/** The Point Cloud's sidechain row : which depth raises the points (the engine's own
 *  choice, PointCloudSource.ts : a 3D object's own depth, else the depth AI, else
 *  brightness), or that the sidechain rests while the PICTURE is a file. */
function pointCloudDepthWord(s: SourceSlot, c: CompositionState, depthMode: string): string | null {
  if (pcOnFile(s)) return 'not read : the points come from the file'
  const ref = s.sidechain
  if (ref?.kind !== 'layer') return null
  const raise = Math.round(Number(s.inputs.raise ?? 0))
  if (raise === 1) return 'raised by its brightness'
  if (raise === 2) return 'raised by its darkness'
  if (layerShowsObject(c.layers[ref.layer])) return "depth : the model's own"
  return depthMode === 'ai' ? 'depth : the depth AI' : 'depth off : raised by brightness'
}

// Text source : grey the weight dial when the chosen face has a single weight
// (the engine clamps the weight into each face's real range).
function mergeDims(
  a: Record<string, string> | undefined,
  b: Record<string, string> | undefined
): Record<string, string> | undefined {
  return a || b ? { ...b, ...a } : undefined
}

function textDim(values: Record<string, number | number[]>): Record<string, string> | undefined {
  const idx = Math.round(typeof values.font === 'number' ? values.font : 1)
  const [lo, hi] = textFontWeightRange(idx)
  return lo === hi
    ? { weight: `${TEXT_FONTS[idx] ?? 'This font'} has a single weight : the weight dial has no effect.` }
    : undefined
}

const SCOPE_LABEL: Record<FxScope['kind'], string> = {
  master: 'master',
  background: 'background fx',
  layer: 'layer fx',
  sourceA: 'src A fx',
  sourceB: 'src B fx',
  loop: 'loop fx'
}

// The native nodes that read OTHER layers, and how each input is labelled. The
// three-input Matte has two. `none` says what the node does with nothing picked;
// `layerOnly` nodes can't sit outside a layer rack at all (canHostFx); `noSelf`
// leaves the node's own layer out of the menu (its last frame means nothing
// there); `off` says why the pick does nothing in the current state (greyed).
type NodeInput = {
  label: string
  hint: string
  none: string
  layerOnly?: boolean
  noSelf?: boolean
  off?: (v: Record<string, number | number[]>, modulated: ReadonlySet<string>) => string | undefined
}
const NODE_INPUTS: Record<string, NodeInput[]> = {
  'node-transfert': [{ label: 'sidechain', hint: 'its motion → this layer', none: 'none', layerOnly: true }],
  'node-convolve': [{ label: 'kernel', hint: 'its shape is stamped by bright pixels', none: 'none', layerOnly: true }],
  'node-mosaique': [{ label: 'corpus', hint: 'its tiles rebuild this layer', none: 'none', layerOnly: true }],
  'node-remap': [{ label: 'map', hint: 'its red/green say where each pixel reads', none: 'self' }],
  'node-lumablur': [{ label: 'control', hint: 'its brightness sets the blur width', none: 'self' }],
  'node-matte': [
    { label: 'input 2', hint: 'shown where the matte is dark', none: 'black' },
    { label: 'matte', hint: 'bright = this layer, dark = input 2', none: 'self' }
  ],
  'node-lookup': [{ label: 'palette', hint: 'a line across it is the color table', none: 'self' }],
  'node-fieldstore': [{ label: 'key from', hint: 'its brightness decides where the store is written (with key : sidechain)', none: 'self' }],
  'node-codecmosh': [{ label: 'motion from', hint: 'its movement paints this layer (with motion from sidechain on)', none: 'none' }],
  'node-inflate': [{ label: 'reflects', hint: 'the layer the metal reflects, or the glass bends', none: 'none' }],
  'node-reaction': [{ label: 'steered by', hint: 'its brightness or colors, its edges and its motion grow the pattern (this layer is what it shows)', none: 'self' }],
  'node-fluid': [{ label: 'moved by', hint: 'its motion and its light push the water (this layer is what the water carries)', none: 'self' }],
  'node-silhouette': [
    {
      label: 'fill',
      hint: 'its picture is drawn where the people are (mute it to see it only there)',
      none: 'none',
      noSelf: true,
      off: (v, mod) =>
        !mod.has('mode') && Math.round(Number(v.mode ?? 0)) === 1 ? 'The matte is white people on black : the fill is not drawn.' : undefined
    }
  ]
}

export function Inspector(): JSX.Element {
  const selection = useStore((s) => s.selection)
  const composition = useStore((s) => s.composition)
  const depthMode = useStore((s) => s.depthMode)
  const setSourceInput = useStore((s) => s.setSourceInput)
  const setSourceText = useStore((s) => s.setSourceText)
  const setSourceSidechain = useStore((s) => s.setSourceSidechain)
  const setBackgroundInput = useStore((s) => s.setBackgroundInput)
  const setFxInput = useStore((s) => s.setFxInput)
  const setFxSidechain = useStore((s) => s.setFxSidechain)
  const setFxOpacity = useStore((s) => s.setFxOpacity)
  const vibePresetName = useStore((s) => s.vibePresetName)
  const setVibePresetName = useStore((s) => s.setVibePresetName)
  const setSourceCapture = useStore((s) => s.setSourceCapture)
  const randomizeModulation = useStore((s) => s.randomizeModulation)
  const [flashing, flash] = useFlash()
  const [switchCapture, setSwitchCapture] = useState(false)
  const [switchDevice, setSwitchDevice] = useState(false)
  const [switchNdi, setSwitchNdi] = useState(false)
  const [switchShare, setSwitchShare] = useState(false)
  // The mod-assign side panel: which parameter's M was clicked (null = closed),
  // and its draggable width (persisted).
  const [assign, setAssign] = useState<{ target: ModTarget; label: string } | null>(null)
  const [assignW, setAssignW] = useState(() => {
    const n = Number(localStorage.getItem('opsia.assignPanelW'))
    return Number.isFinite(n) && n >= 150 ? n : 224
  })
  // Resizable FX-controls band (drag the handle under it; persisted).
  const [fxH, setFxH] = useState(() => {
    const n = Number(localStorage.getItem('opsia.inspectorH'))
    return Number.isFinite(n) && n >= 96 ? n : 136
  })
  const resize = useRef<{ startX: number; startW: number; last: number } | null>(null)
  // The FX-controls band measures its own content so it can auto-fit (see the
  // auto-fit RULE below).
  const fxContentRef = useRef<HTMLDivElement>(null)
  // The FX dry/wet opacity slider tracks its live modulated value (like every
  // other modulated control), so a bound opacity visibly moves in the header.
  const fxOpaRef = useRef<HTMLInputElement | null>(null)
  // Close the panel whenever the selection moves to a different shader/unit.
  const selKey =
    selection?.type === 'source'
      ? `s:${selection.layer}:${selection.slot}`
      : selection?.type === 'fx'
        ? `f:${selection.instId}`
        : selection?.type === 'background'
          ? 'bg'
          : 'none'
  useEffect(() => setAssign(null), [selKey])

  // RULE : the FX-controls band ALWAYS auto-fits its parameters. Never blank space
  // over a few, never a hidden/scrolled row when there are many. On every selection
  // change (and on any reflow : a width change re-flows the wrapped controls) we
  // measure the natural content height and size the band to it, clamped to a
  // screen-sensible range (below the cap it fits exactly; above it, it scrolls). The
  // drag handle still lets you override the height until the next selection.
  useLayoutEffect(() => {
    const el = fxContentRef.current
    if (!el) return
    const fit = (): void => {
      const min = 44
      const max = Math.max(240, Math.min(560, Math.round(window.innerHeight * 0.55)))
      const h = el.scrollHeight
      if (h > 0) setFxH(Math.max(min, Math.min(max, h + 6)))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [selKey])

  let title = ''
  let context = ''
  let shaderId: string | null = null
  let values: Record<string, number | number[]> = {}
  let onChange: (name: string, value: number | number[]) => void = () => {}
  let modTargetFor: ((inputName: string) => ModTarget) | undefined
  // For FX selections: the dry/wet control shown above the shader's own params.
  let fxOpacity: { value: number; set: (v: number) => void } | null = null
  // an effect unit's blend and area (fxUnit.ts) : the strip under its header
  let fxBA: { ba: FxInstance['blendArea']; locked: boolean } | null = null
  // For a video source (no ISF controls) : the clip name shown in a small panel.
  let videoName: string | null = null
  // For a native node that reads other layers : one picker per input (Matte has two).
  let nodeSidechains: (NodeInput & {
    ref: SidechainRef | null
    hostLayer: number
    set: (r: SidechainRef | null) => void
  })[] = []
  // For the native Text source: the string field + the glyph-fill sidechain.
  // A plain sidechain row for a SOURCE that reads another layer but has nothing
  // else to configure. Text cannot be reused for this : its strip carries a text
  // box and calls its picker "fill", which is Text's own idea, not a sidechain.
  let sideCfg: { ref: SidechainRef | null; setRef: (r: SidechainRef | null) => void; hostLayer: number; hint: string; note?: string | null } | null = null
  let textCfg: {
    text: string
    setText: (t: string) => void
    ref: SidechainRef | null
    setRef: (r: SidechainRef | null) => void
    hostLayer: number
    /** (Scratched Words : no fill picker; its picture comes by the SIDECHAIN row) */
    noFill?: boolean
    tip?: string
  } | null = null
  let collageCfg: {
    target: { kind: 'layer'; layer: number; slot: 'A' | 'B' } | { kind: 'background' }
    folder: string
    pool: import('@shared/collage').CollageClip[]
    edls: import('@shared/collage').CollageEdl[]
  } | null = null
  // A Model : its file, what was read, its skin layer.
  let modelCfg: { target: ModelTarget; slot: SourceSlot; setSide: ((r: SidechainRef | null) => void) | null; hostLayer: number } | null = null
  let stampCfg: { target: ModelTarget; slot: SourceSlot } | null = null
  let specimenCfg: { target: ModelTarget; slot: SourceSlot } | null = null
  // An Import Audio slot : its transport (the video's, in audio mode) under its look.
  let audioCfg: { layer: number; slot: 'A' | 'B'; state: SourceSlot } | null = null
  // The FX the header is showing, if any : right-clicking its title offers the
  // same copy/paste menu as right-clicking its chip in the rack.
  const fxHere: { scope: FxScope; instId: string } | null =
    selection?.type === 'fx' ? { scope: selection.scope, instId: selection.instId } : null
  const [headerMenu, setHeaderMenu] = useState<{ x: number; y: number } | null>(null)
  // Hooks run unconditionally : the fallback scope is never used, because the
  // menu only renders when fxHere is set.
  const headerUnit = fxHere ? fxArrayFor(composition, fxHere.scope).find((f) => f.id === fxHere.instId) : undefined
  const headerMenuItems = useFxMenuItems(
    fxHere?.scope ?? { kind: 'master' },
    fxHere?.instId ?? null,
    headerUnit?.shaderId,
    () => setHeaderMenu(null),
    !!headerUnit?.locked
  )
  // ...and a source's : its whole slot persistent, as on its card in the layer
  const srcPinItems = usePinItems(
    selection?.type === 'source' ? slotPin(selection.layer, selection.slot) : null,
    selection?.type === 'source' ? `L${selection.layer + 1} ${selection.slot}, the whole source` : '',
    PIN_WORDS.slot
  )
  // "Randomize the inspected unit" (the ⚄ header button) as a learnable MIDI
  // action : register a thunk that a bound pad (rand:inspector) fires. Reset to a
  // no-op here every render, then set to the real action below once a valid unit
  // is resolved, so a pad never randomizes a stale selection (or when nothing
  // is selected, since this component early-returns before that assignment).
  const inspRandRef = useRef<() => void>(() => {})
  useEffect(() => {
    registerInspectorRandomize(() => inspRandRef.current())
    return () => registerInspectorRandomize(null)
  }, [])
  inspRandRef.current = () => {}

  if (selection?.type === 'source') {
    const layer = composition.layers[selection.layer]
    const slot: SourceSlot | null =
      selection.slot === 'A' ? (layer?.sourceA ?? null) : (layer?.sourceB ?? null)
    if (slot?.shaderId) {
      shaderId = slot.shaderId
      values = slot.inputs
      title = SHADER_BY_ID[slot.shaderId]?.name ?? slot.shaderId
      context = `layer ${selection.layer + 1} · src ${selection.slot}`
      const { layer: li, slot: sl } = selection
      onChange = (n, v) => setSourceInput(li, sl, n, v)
      modTargetFor = (input) => ({ kind: 'source', layer: li, slot: sl, input })
      if (slot.shaderId === 'gen-collage') {
        collageCfg = {
          target: { kind: 'layer', layer: li, slot: sl },
          folder: slot.collageFolder ?? '',
          pool: slot.collagePool ?? [],
          edls: slot.collageEdls ?? []
        }
      }
      if (slot.shaderId === 'lowercase' || slot.shaderId === 'gen-lattice' || slot.shaderId === 'gen-sandplate' || slot.shaderId === 'gen-fur' || slot.shaderId === 'gen-relief' || slot.shaderId === 'gen-diffuse' || slot.shaderId === 'gen-cells' || slot.shaderId === 'gen-brushes' || slot.shaderId === 'gen-pointcloud' || slot.shaderId === 'gen-terrain' || slot.shaderId === 'gen-gridmesh' || slot.shaderId === 'gen-strata' || slot.shaderId === 'gen-stamp' || slot.shaderId === 'gen-automata' || slot.shaderId === 'gen-oneline' || slot.shaderId === 'gen-quasi' || slot.shaderId === 'gen-echolines' || slot.shaderId === 'gen-specimen' || slot.shaderId === 'gen-hyperspace' || slot.shaderId === 'gen-foldchain' || slot.shaderId === 'gen-scratchwords' || slot.shaderId === 'light-dots') {
        sideCfg = {
          ref: slot.sidechain ?? null,
          setRef: (r) => setSourceSidechain(li, sl, r),
          hostLayer: li,
          note: slot.shaderId === 'gen-pointcloud' ? pointCloudDepthWord(slot, composition, depthMode) : null,
          hint:
            slot.shaderId === 'light-dots'
              ? "The layer whose lights the dots take on COLORS : THE PICTURE'S LIGHTS (each dot its color, lit only where it is bright), and that shows dimly behind them by PICTURE BEHIND. Mute that layer to see it only here. None = warm dots."
              : slot.shaderId === 'gen-scratchwords'
              ? 'The picture the words are scratched into when GROUND is the picture : the layer shows darkened like an emulsion and the letters cut through it. Mute that layer to see it only here. None = dark film.'
              : slot.shaderId === 'gen-oneline'
              ? 'The picture the line draws, by SIDECHAIN : its light parts gather the dots (DOTS IN THE DARK : its dark parts), and one line runs through them all, following it as it moves (a film, the camera, Text, another source). Mute that layer to see only the drawing. None, or a dark layer = its own picture.'
              : slot.shaderId === 'gen-quasi'
              ? 'A layer whose picture colors the tiles when COLOR BY is sidechain mosaic : each rhombus takes the color under its center, so the picture comes back as a quasicrystal mosaic. None = the four colors.'
              : slot.shaderId === 'gen-echolines'
              ? 'A layer one ROW of which becomes the curve when SOURCE is sidechain row : its brightness along that row, copied back into the stack, so the picture passes through as a landscape. None = a flat line.'
              : slot.shaderId === 'gen-specimen'
              ? 'The layer Specimen samples when READ is another layer : read live, the way a picture is (evened, straightened by the corners, windowed, flowing). Mute that layer to see it only through Specimen. None = its picture.'
              : slot.shaderId === 'gen-hyperspace' || slot.shaderId === 'gen-foldchain'
              ? 'A layer whose colors the lines take where they cross it, by SIDECHAIN COLORS (0 : their own palette). None = the palette only.'
              : slot.shaderId === 'gen-automata'
              ? 'A layer whose brightness behind each glyph sets how bold it stands, by SIDECHAIN : raise the sidechain control and the page becomes that picture written in glyphs (dark : none). None = the page on its own.'
              : slot.shaderId === 'gen-stamp'
              ? 'The layer the copies show, by SIDECHAIN, when PICTURE is a live layer (each copy plays it as it plays : a clip keeps running in every copy) or a frozen layer (each copy keeps the picture of the moment it landed). Mute that layer to see it only in the copies. None = shapes.'
              : slot.shaderId === 'gen-gridmesh'
              ? 'The layer the mesh wears as its SKIN : wrapped by its grid (the noise tears it with the shape) or projected from the front. Raise SKIN to see it. None = its own color.'
              : slot.shaderId === 'gen-terrain'
              ? "The layer raised into the land, by SIDECHAIN : its brightness, darkness or depth (with depth: AI on, the model reads this layer itself, not the whole frame) is the height, and its colors color the land as far as PICTURE TO RAMP says. None = the land of its own."
              : slot.shaderId === 'gen-strata'
              ? "The layer Strata lifts into points when its CLOUD is THE PICTURE : each point takes its color, raised by its depth (with depth: AI on) or its brightness. None = one of Strata's own places."
              : slot.shaderId === 'gen-pointcloud'
              ? "The layer the cloud lifts into points, by SIDECHAIN : each point takes its color, and its depth or its brightness raises them. Its depth : when the layer shows a Model or a Grid Mesh, the object's own exact depth (no AI); otherwise, with depth: AI on, the depth model reads this layer itself, not the whole frame. None = the cloud's own picture. Not read while PICTURE is a file."
              : slot.shaderId === 'gen-cells'
              ? 'The layer Dividing Cells reads, by SIDECHAIN : with FEED FROM picture, each cell gathers food from its brightness where the cell shows; with COLOR BY picture, the cells take its colors there. None = no picture : a picture feed gives nothing, picture colors fall back to the generations.'
              : slot.shaderId === 'gen-diffuse'
              ? 'The layer Diffusion finds its curves in, by SIDECHAIN (curves from) : the outline of its people, the paths of its moving things, or its contour levels; PICTURE COLORS gives those curves its colors. None = only the drawn and wandering curves.'
              : slot.shaderId === 'gen-relief'
              ? 'A layer Relief reads, by SIDECHAIN : its colors in the strokes, reflected in the metal, or bent through the relief as through glass. Its moving things or its outlines can also draw the strokes (draws itself).'
              : slot.shaderId === 'gen-brushes'
              ? 'A layer Living Brushes reads, by SIDECHAIN : with PAINT on the picture the strokes become a window onto it (or carry its colors along), and with DRAWS on moving things, its moving things paint the strokes. None = the five colors.'
              : slot.shaderId === 'gen-fur'
              ? 'A layer the coat reads, by SIDECHAIN : its colors on the hairs, or the hair growing only where it is bright, so letters or a silhouette come out furry.'
              : slot.shaderId === 'gen-sandplate'
              ? 'A layer whose colors the sand takes, by SIDECHAIN : the lines become a window onto that picture, drawn in grains.'
              : slot.shaderId === 'lowercase'
              ? "A layer this source reads, one sample per cell, as that cell's density : the picture arrives as a field of lit and unlit cells rather than a copy of itself. Raise the sidechain control to hear it. None = the source's own density."
              : 'A layer this source reads where each point appears : on a plane its brightness lifts the dots, so the picture stands up out of the field as the camera sees it; in a volume it lights and grows the points. Raise the sidechain control to use it. None = the field on its own.'
        }
      }
      if (slot.kind === 'audio') audioCfg = { layer: li, slot: sl, state: slot }
      if (slot.shaderId === 'gen-stamp') stampCfg = { target: { kind: 'layer', layer: li, slot: sl }, slot }
      if (slot.shaderId === 'gen-specimen') specimenCfg = { target: { kind: 'layer', layer: li, slot: sl }, slot }
      if (slot.shaderId === 'gen-model' || slot.shaderId === 'gen-strata' || (slot.shaderId === 'gen-pointcloud' && pcOnFile(slot))) {
        // (the Model's skin is picked in its strip; Strata's and the Point Cloud's picture
        // in the SIDECHAIN row; the Point Cloud's file only while its PICTURE is a file)
        modelCfg = { target: { kind: 'layer', layer: li, slot: sl }, slot, setSide: slot.shaderId === 'gen-model' ? (r) => setSourceSidechain(li, sl, r) : null, hostLayer: li }
      }
      if (slot.shaderId === 'gen-text') {
        textCfg = {
          text: slot.text ?? 'OPSIA',
          setText: (t) => setSourceText(li, sl, t),
          ref: slot.sidechain ?? null,
          setRef: (r) => setSourceSidechain(li, sl, r),
          hostLayer: li
        }
      }
      if (slot.shaderId === 'gen-scratchwords') {
        textCfg = {
          text: slot.text ?? '',
          setText: (t) => setSourceText(li, sl, t),
          ref: null,
          setRef: () => {},
          hostLayer: li,
          noFill: true,
          tip: 'The words scratched into the film. Type \\n for a new line. SHOW picks how they come : all at once, a line, a word, or letter by letter. Empty = LOOK AGAIN.'
        }
      }
    } else if (
      slot?.kind === 'video' ||
      slot?.kind === 'capture' ||
      slot?.kind === 'hive' ||
      slot?.kind === 'assemble'
    ) {
      videoName = slot.mediaName || slot.kind
      context = `layer ${selection.layer + 1} · src ${selection.slot}`
    }
  } else if (selection?.type === 'background') {
    // The Background slab's SOURCE params (its FX go through the fx branch).
    const bg = composition.background
    if (bg?.source.shaderId) {
      shaderId = bg.source.shaderId
      values = bg.source.inputs
      title = SHADER_BY_ID[bg.source.shaderId]?.name ?? bg.source.shaderId
      context = 'background'
      onChange = (n, v) => setBackgroundInput(n, v)
      modTargetFor = (input) => ({ kind: 'bgSource', input })
      // (the slab reads no other layer : no skin there)
      if (bg.source.shaderId === 'gen-model' || bg.source.shaderId === 'gen-strata' || (bg.source.shaderId === 'gen-pointcloud' && pcOnFile(bg.source))) modelCfg = { target: { kind: 'background' }, slot: bg.source, setSide: null, hostLayer: -1 }
      if (bg.source.shaderId === 'gen-stamp') stampCfg = { target: { kind: 'background' }, slot: bg.source }
      if (bg.source.shaderId === 'gen-specimen') specimenCfg = { target: { kind: 'background' }, slot: bg.source }
      if (bg.source.shaderId === 'gen-collage') {
        collageCfg = {
          target: { kind: 'background' },
          folder: bg.source.collageFolder ?? '',
          pool: bg.source.collagePool ?? [],
          edls: bg.source.collageEdls ?? []
        }
      }
    }
  } else if (selection?.type === 'fx') {
    const { scope, instId } = selection
    let arr: FxInstance[] = []
    if (scope.kind === 'master') arr = composition.master
    else if (scope.kind === 'background') arr = composition.background?.fx ?? []
    else {
      const layer = composition.layers[scope.layer]
      if (layer) {
        arr = layerRackOf(layer, scope.kind)
      }
    }
    const inst = arr.find((f) => f.id === instId)
    if (inst?.shaderId) {
      shaderId = inst.shaderId
      values = inst.inputs
      fxOpacity = { value: inst.opacity ?? 1, set: (v) => setFxOpacity(scope, instId, v) }
      fxBA = { ba: inst.blendArea, locked: !!inst.locked }
      title = SHADER_BY_ID[inst.shaderId]?.name ?? inst.shaderId
      context =
        scope.kind === 'master' || scope.kind === 'background'
          ? SCOPE_LABEL[scope.kind]
          : `layer ${scope.layer + 1} · ${SCOPE_LABEL[scope.kind]}`
      onChange = (n, v) => setFxInput(scope, instId, n, v)
      modTargetFor = (input) => ({ kind: 'fx', scope, instId, input })
      // Only the nodes that READ another layer get pickers; the self-contained
      // nodes ignore a sidechain, so showing one for them is misleading.
      const roles = NODE_INPUTS[inst.shaderId]
      if (roles && (scope.kind === 'layer' || scope.kind === 'loop' || !roles[0].layerOnly)) {
        const sc = scope
        const hostLayer = 'layer' in scope ? scope.layer : -1
        nodeSidechains = roles.map((role, i) => ({
          ...role,
          ref: (i === 0 ? inst.sidechain : inst.sidechain2) ?? null,
          hostLayer,
          set: (r: SidechainRef | null) => setFxSidechain(sc, instId, r, i === 0 ? 1 : 2)
        }))
      }
    }
  }

  // Per-FX dry/wet opacity as a modulation target : rides the fx plumbing via a
  // sentinel input name, so its M pill opens the same mod-assign side panel as
  // any other FX parameter. useBound is a hook, so it must run before any early
  // return below (it no-ops on a null key when no FX is selected).
  const fxOpaTarget: ModTarget | null = fxOpacity && modTargetFor ? modTargetFor(FX_OPACITY_INPUT) : null
  // The inputs a modulator or a Meta knob drives : the grey-out rules never take
  // one of those as off (its base can sit at 0 while it moves). A joined string,
  // so the store selector stays stable between frames.
  const modNames = useStore((s) => {
    const tf = modTargetFor
    if (!shaderId || !tf) return ''
    const keys = new Set<string>()
    // (a color's part counts for its color : controlKey)
    for (const a of s.composition.modMatrix) keys.add(controlKey(a.target))
    for (const k of s.composition.metaKnobs) for (const d of k.destinations) keys.add(controlKey(d))
    if (!keys.size) return ''
    return inputsForShader(shaderId)
      .filter((i) => keys.has(modTargetKey(tf(i.name))))
      .map((i) => i.name)
      .join(',')
  })
  const modulated = useMemo(() => new Set(modNames ? modNames.split(',') : []), [modNames])
  // A piece that reads the shared depth map (Parallax, Pulfrich keyed on depth,
  // Luma Blur's depth focus) : what it does while the depth engine is off. The
  // note itself shows only while depth is off (DepthOffNote reads the store).
  // (a Point Cloud on a 3D object's own depth, or on a file, needs no depth engine)
  const pcNoAi = shaderId === 'gen-pointcloud' && selection?.type === 'source' && (() => {
    const s = selection.slot === 'A' ? composition.layers[selection.layer]?.sourceA : composition.layers[selection.layer]?.sourceB
    return !!s && (pcOnFile(s) || (s.sidechain?.kind === 'layer' && layerShowsObject(composition.layers[s.sidechain.layer])))
  })()
  const depthNote = (selection?.type === 'fx' || selection?.type === 'source') && shaderId && !pcNoAi ? depthOffText(shaderId, values, modulated) : null
  const fxOpaBound = useBound(fxOpaTarget ? modTargetKey(fxOpaTarget) : null)
  // One shared assign-context value : the header's FX-opacity pill and the body's
  // parameter pills both toggle the same side panel (`assign`).
  const assignCtxValue = {
    activeKey: assign ? modTargetKey(assign.target) : null,
    onAssign: (target: ModTarget, label: string): void =>
      setAssign((cur) =>
        cur && modTargetKey(cur.target) === modTargetKey(target) ? null : { target, label }
      )
  }
  const fxOpaKey = fxOpaTarget ? modTargetKey(fxOpaTarget) : null
  const fxOpaModulated = fxOpaBound.length > 0
  const fxOpaMacro = useOnMacro(fxOpaKey)
  useEffect(() => {
    const el = fxOpaRef.current
    if (!(fxOpaModulated || fxOpaMacro) || !fxOpaKey || !el) return
    return registerLiveOverlay({ el, key: fxOpaKey, format: (x) => String(x) })
  }, [fxOpaModulated, fxOpaMacro, fxOpaKey])

  // A stable identity for the preset picker : distinct per selected FX unit /
  // source slot / background, so it never bleeds an applied name between two
  // same-shader units.
  const presetKey =
    selection?.type === 'fx'
      ? `fx:${JSON.stringify(selection.scope)}:${selection.instId}`
      : selection?.type === 'source'
        ? `src:${selection.layer}:${selection.slot}`
        : selection?.type === 'background'
          ? 'bg'
          : String(shaderId)

  // Plain-English hover-help on the title : an FX blurb or, when a
  // generator source is selected, a source blurb.
  const blurb =
    blurbFor(shaderId) ??
    (selection?.type === 'source' || selection?.type === 'background'
      ? generatorBlurb(shaderId)
      : undefined)

  if (!shaderId) {
    if (selection?.type === 'audio') return <AudioLayerInspector slot={selection.slot} />
    if (videoName && selection?.type === 'source') {
      const vslot =
        selection.slot === 'A'
          ? composition.layers[selection.layer]?.sourceA
          : composition.layers[selection.layer]?.sourceB
      const isCap = vslot?.kind === 'capture'
      const isHive = vslot?.kind === 'hive'
      const capId = vslot?.mediaId ?? ''
      const isNdi = capId.startsWith('ndi:')
      const shareName = isCap ? shareInName(capId) : null
      const isShare = shareName !== null
      const isDevice = capId.startsWith('device:') || isNdi || isShare
      const isScreen = isCap && !isDevice && capId !== 'webcam'
      const isAsm = vslot?.kind === 'assemble'
      const icon = isAsm
        ? '🎬'
        : isHive
          ? '📡'
          : !isCap
            ? '🎞'
            : isShare
              ? '⧉'
            : isDevice
              ? '🎥'
              : capId === 'webcam'
                ? '📷'
                : '🖥'
      return (
        <div className="rounded-md border border-border bg-panel">
          <div className="flex items-start gap-2 px-3 py-2">
            <span className="whitespace-nowrap text-[12px] font-semibold">
              {icon} {videoName}
            </span>
            <span className="whitespace-nowrap pt-0.5 font-mono text-[9px] uppercase tracking-wide text-muted">
              {context}
            </span>
            {isScreen && (
              <button
                onClick={() => setSwitchCapture(true)}
                className="shrink-0 rounded border border-accent/50 bg-accent/10 px-2 py-0.5 font-mono text-[10px] text-accent transition-colors hover:bg-accent/20"
                title="Choose a different screen or window to capture"
              >
                🖥 Switch window
              </button>
            )}
            {isDevice && (
              <button
                onClick={() => (isNdi ? setSwitchNdi(true) : isShare ? setSwitchShare(true) : setSwitchDevice(true))}
                className="shrink-0 rounded border border-accent/50 bg-accent/10 px-2 py-0.5 font-mono text-[10px] text-accent transition-colors hover:bg-accent/20"
                title="Choose a different live input device"
              >
                🎥 Switch input
              </button>
            )}
            {isAsm ? (
              <button
                onClick={() => useStore.getState().setRightView('assemble')}
                className="ml-auto shrink-0 rounded border border-accent/50 bg-accent/10 px-2 py-0.5 font-mono text-[10px] text-accent transition-colors hover:bg-accent/20"
                title="Open the assemble tab on this slot : its corpus, the recipe, every saved edit, export"
              >
                assemble tab ▸
              </button>
            ) : (
              <p className="ml-auto max-w-[50%] text-right text-[10px] leading-tight text-muted">
                {isCap ? 'Live capture source' : 'Video source'}. Add FX to this
                source&apos;s rack to synthify it (posterize · dither · key ·
                chroma-shift · feedback).
              </p>
            )}
          </div>
          {isNdi && <NdiInReadout name={capId.slice(4)} />}
          {isShare && <ShareInReadout name={shareName} />}
          {capId.startsWith('device:avf:') && <AvfReadout id={capId.slice('device:avf:'.length)} />}
          {switchCapture && (
            <CapturePicker
              onPick={(spec, name) => {
                setSourceCapture(selection.layer, selection.slot, spec, name)
                setSwitchCapture(false)
              }}
              onCancel={() => setSwitchCapture(false)}
            />
          )}
          {switchShare && (
            <SharePicker
              onPick={(name) => {
                setSourceCapture(selection.layer, selection.slot, shareInSpec(name, window.api.platform), name)
                setSwitchShare(false)
              }}
              onCancel={() => setSwitchShare(false)}
            />
          )}
          {switchNdi && (
            <NdiPicker
              onPick={(name) => {
                setSourceCapture(selection.layer, selection.slot, `ndi:${name}`, name)
                setSwitchNdi(false)
              }}
              onCancel={() => setSwitchNdi(false)}
            />
          )}
          {switchDevice && (
            <DevicePicker
              onPick={(id, name) => {
                setSourceCapture(selection.layer, selection.slot, `device:${id}`, name)
                setSwitchDevice(false)
              }}
              onCancel={() => setSwitchDevice(false)}
            />
          )}
          {vslot?.kind === 'video' && (
            <VideoTransport layer={selection.layer} slot={selection.slot} state={vslot} />
          )}
          {vslot?.kind === 'assemble' && (
            <AssembleTransport layer={selection.layer} slot={selection.slot} state={vslot} />
          )}
          {vslot && (
            <SourceFraming layer={selection.layer} slot={selection.slot} state={vslot} />
          )}
        </div>
      )
    }
    // A Loop source has no controls of its own : say what it plays and where to work it
    const loopSlot = selection?.type === 'source' ? composition.layers[selection.layer]?.[selection.slot === 'A' ? 'sourceA' : 'sourceB'] : null
    if (selection?.type === 'source' && loopSlot?.kind === 'feedback') {
      const from = loopSlot.feedbackLayer ?? selection.layer
      return (
        <div className="rounded-md border border-border bg-panel p-3 text-[11px] text-muted">
          <div className="mb-1 font-mono text-[11px] text-text">
            ↻ Loop · L{from + 1}&apos;s picture <span className="text-muted">· layer {selection.layer + 1} · src {selection.slot}</span>
          </div>
          {from >= selection.layer
            ? `Layer ${from + 1}'s last frame comes back into this slot : its effects, the A·B mix, the layer FX and the layer's own feedback run again on every pass. Pick another layer in the source menu.`
            : `Layer ${from + 1}'s picture as it is this frame : it is below, so it is a copy, not a loop (unless that layer reads this one back). Pick another layer in the source menu.`}
        </div>
      )
    }
    return (
      <div className="rounded-md border border-border bg-panel p-3 text-[11px] text-muted">
        Select a source or an FX to edit its controls.
      </div>
    )
  }

  // The Vibe's preset name is shared with P/Shift+P (controlled picker).
  const isVibe = shaderId === 'fx-vibe'
  const isContext = shaderId === 'fx-context'
  // Now that a real unit is resolved, point the learnable thunk at it.
  inspRandRef.current = () => {
    if (!shaderId) return
    // an effect's blend and area are dealt too (diceFxUnitValues; a pinned
    // finishing stage keeps its plain blend, brightness-critical)
    const next = { ...randomizeInputs(shaderId, values), ...(fxBA && !fxBA.locked ? diceFxUnitValues() : {}) }
    const held = pinnedInputs(modTargetFor, useStore.getState().pins) // (a dice : the pinned ones stay)
    for (const [k, v] of Object.entries(next)) if (!held(k)) onChange(k, v)
    if (isVibe) setVibePresetName(null)
    flash()
  }

  // Header right-click menu : an FX gets copy/paste + modulation (useFxMenuItems);
  // a source its pin entries (Persistent source); a source/background "Randomize
  // modulation" only when it already carries modulation. No items ⇒ no menu
  // (right-click does nothing).
  const isSourceSel = selection?.type === 'source' || selection?.type === 'background'
  const srcModCands =
    isSourceSel && modTargetFor ? floatModTargets(shaderId, modTargetFor) : []
  const srcMenuItems: MenuItem[] = [
    ...srcPinItems,
    ...(hasModulationOn(composition.modMatrix, srcModCands)
      ? [
          ...(srcPinItems.length ? [{ label: '', divider: true }] : []),
          {
            label: 'Randomize modulation',
            onClick: () => {
              randomizeModulation(srcModCands, false)
              setHeaderMenu(null)
            }
          }
        ]
      : [])
  ]
  const menuItems = fxHere ? headerMenuItems : srcMenuItems
  const menuOpenable = fxHere ? true : srcMenuItems.length > 0

  return (
    <div
      className={`rounded-md border bg-panel transition-colors ${
        flashing ? 'animate-pulse border-accent ring-1 ring-accent' : 'border-border'
      }`}
    >
      <div
        className="flex items-center gap-2 border-b border-border px-2 py-1"
        onContextMenu={(e) => {
          if (!menuOpenable) return
          e.preventDefault()
          setHeaderMenu({ x: e.clientX, y: e.clientY })
        }}
      >
        {headerMenu && menuOpenable && (
          <ContextMenu
            x={headerMenu.x}
            y={headerMenu.y}
            header={title}
            items={menuItems}
            onClose={() => setHeaderMenu(null)}
          />
        )}
        <span
          className={`text-[12px] font-semibold ${
            blurb ? 'cursor-help underline decoration-dotted decoration-muted underline-offset-4' : ''
          }`}
          title={blurb}
        >
          {title}
        </span>
        <span className="font-mono text-[9px] uppercase tracking-wide text-muted">{context}</span>
        <div className="flex-1" />
        {/* Per-FX dry/wet opacity : centered, sized like a normal control. */}
        {fxOpacity && (
          <div className="flex shrink-0 items-center gap-1.5" title={`FX dry/wet : ${fxOpacity.value.toFixed(2)}`} data-ctl={fxOpaKey ?? undefined}>
            <span className="font-mono text-[9px] uppercase text-muted">opacity</span>
            <input
              ref={fxOpaRef}
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={fxOpacity.value}
              onChange={(e) => fxOpacity!.set(Number(e.target.value))}
              onDoubleClick={() => fxOpacity!.set(1)}
              className={`w-24 ${fxOpaBound.length ? 'accent-accent2' : 'accent-accent'}`}
            />
            <span className="w-7 text-right font-mono text-[10px] text-muted">
              {fxOpacity.value.toFixed(2)}
            </span>
            {fxOpaTarget && (
              <AssignContext.Provider value={assignCtxValue}>
                <ModButton target={fxOpaTarget} bound={fxOpaBound} label="FX opacity" />
              </AssignContext.Provider>
            )}
          </div>
        )}
        <div className="flex-1" />
        {isContext && (
          <button
            onClick={() => {
              // Pull the Vibe Palette's signature colour into the key light so
              // the whole frame reads as one lit space.
              applyVibeColor(composition.master, onChange)
            }}
            className="shrink-0 rounded border border-accent2/50 bg-accent2/10 px-1.5 py-0.5 font-mono text-[10px] text-accent2 transition-colors hover:bg-accent2/20"
            title="Light the scene in the Vibe Palette's main color (the one it is painting with now, at full brightness; a light that is off is turned up) : an instant unified look"
          >
            Vibe Color
          </button>
        )}
        <button
          onClick={() => {
            // Back to the factory state : every parameter to its DEFAULT, the
            // same values a freshly-added unit shows.
            const def = defaultInputs(shaderId)
            for (const [k, v] of Object.entries(def)) onChange(k, v)
            if (isVibe) setVibePresetName(null)
          }}
          className="relative shrink-0 rounded border border-border bg-panel2/60 px-1.5 py-0.5 font-mono text-[10px] text-muted transition-colors hover:border-fg/40 hover:text-fg"
          title="Reset this effect to its default state (every parameter to its default value)"
        >
          ↺
          <Blink />
        </button>
        <span className="relative inline-flex shrink-0">
          <MidiLearnOverlay id="rand:inspector" />
          <DiceButton
            diceKey="rand:inspector"
            onRoll={() => inspRandRef.current()}
            menuItems={menuOpenable ? menuItems : undefined}
            menuHeader={title}
            flashing={flashing}
            className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
              flashing
                ? 'animate-pulse border-accent bg-accent/25 text-accent'
                : 'border-accent/50 bg-accent/10 text-accent hover:bg-accent/20'
            }`}
            title="Randomize this shader's parameters (curated ranges) · MIDI-learnable"
          />
        </span>
        {/* key resets the picker's applied-name when the selection moves. Keyed
            on the selection's IDENTITY (an FX instId, or the source/bg slot) so
            two units of the same shader in one rack don't share a picker. */}
        <PresetPicker
          key={presetKey}
          shaderId={shaderId}
          values={values}
          onChange={onChange}
          appliedName={isVibe ? vibePresetName : undefined}
          onApplied={isVibe ? setVibePresetName : undefined}
        />
      </div>
      {/* Native Silhouette source : camera status + the explicit turn-on. */}
      {shaderId === 'gen-silhouette' && <SilhouetteStrip />}
      {shaderId === 'node-silhouette' && <SilhouetteFxStrip />}
      {/* Colorize : its sixteen colors as one strip (they stay out of the columns) */}
      {shaderId === 'fx-colorize' && modTargetFor && (
        <ColorTableStrip values={values} onChange={onChange} modTargetFor={modTargetFor} />
      )}
      {audioCfg && <VideoTransport layer={audioCfg.layer} slot={audioCfg.slot} state={audioCfg.state} audio />}
      {/* Native Collage source : the folder / assemblage picker strip. */}
      {collageCfg && (
        <CollageStrip
          target={collageCfg.target}
          folder={collageCfg.folder}
          pool={collageCfg.pool}
          edls={collageCfg.edls}
        />
      )}
      {modelCfg && (
        <ModelStrip
          target={modelCfg.target}
          path={modelCfg.slot.modelPath}
          name={modelCfg.slot.modelName}
          files={modelCfg.slot.modelFiles}
          side={modelCfg.slot.sidechain ?? null}
          setSide={modelCfg.setSide}
          hostLayer={modelCfg.hostLayer}
          scan={modelCfg.slot.shaderId === 'gen-strata'}
          points={modelCfg.slot.shaderId === 'gen-pointcloud'}
          onFile={
            modelCfg.slot.shaderId === 'gen-strata'
              ? Math.round(Number(modelCfg.slot.inputs.cloud ?? 0)) === 5
              : modelCfg.slot.shaderId === 'gen-pointcloud'
                ? pcOnFile(modelCfg.slot)
                : Math.round(Number(modelCfg.slot.inputs.shape ?? 14)) === 15
          }
        />
      )}
      {textCfg && (
        <div className="flex items-center gap-2 border-b border-border bg-panel2/40 px-2 py-1">
          <span className="shrink-0 font-mono text-[9px] uppercase tracking-wide text-muted">text</span>
          <input
            className="input min-w-0 flex-1 px-2 py-0.5 text-[12px]"
            value={textCfg.text}
            onChange={(e) => textCfg!.setText(e.target.value)}
            placeholder={'Your text : \\n for a new line'}
            title={textCfg.tip ?? 'Type \\n for a new line. With lines = one at a time, each line is a cue that NEXT LINE ▸ steps through.'}
            spellCheck={false}
          />
          {!textCfg.noFill && (<>
          <span
            className="shrink-0 font-mono text-[9px] uppercase tracking-wide text-accent2"
            title="A layer whose picture FILLS the letters (they become a matte over it, fixed to the screen). Solid color = no layer."
          >
            fill
          </span>
          <select
            className="input select-compact text-[11px]"
            value={textCfg.ref?.kind === 'layer' ? `layer:${textCfg.ref.layer}` : ''}
            onChange={(e) => {
              const v = e.target.value
              textCfg!.setRef(v.startsWith('layer:') ? { kind: 'layer', layer: Number(v.slice(6)) } : null)
            }}
          >
            <option value="">solid color</option>
            {[0, 1, 2, 3].map((li) => (
              <option key={li} value={`layer:${li}`}>
                Layer {li + 1}
                {li === textCfg!.hostLayer ? ' (self)' : ''}
              </option>
            ))}
          </select>
          </>)}
        </div>
      )}
      {specimenCfg && <SpecimenStrip target={specimenCfg.target} path={specimenCfg.slot.modelPath} name={specimenCfg.slot.modelName} files={specimenCfg.slot.modelFiles} />}
      {stampCfg && (
        <StampStrip target={stampCfg.target} path={stampCfg.slot.modelPath} name={stampCfg.slot.modelName} onFile={Math.round(Number(stampCfg.slot.inputs.picture ?? 0)) === 3} />
      )}
      {sideCfg && (
        <div className="flex items-center gap-2 border-b border-border bg-panel2/40 px-2 py-1">
          <span
            className="shrink-0 font-mono text-[9px] uppercase tracking-wide text-accent2"
            title={sideCfg.hint}
          >
            sidechain
          </span>
          <select
            className="input select-compact text-[11px]"
            value={sideCfg.ref?.kind === 'layer' ? `layer:${sideCfg.ref.layer}` : ''}
            onChange={(e) => {
              const v = e.target.value
              sideCfg!.setRef(v.startsWith('layer:') ? { kind: 'layer', layer: Number(v.slice(6)) } : null)
            }}
          >
            <option value="">none</option>
            {[0, 1, 2, 3].map((li) => (
              <option key={li} value={`layer:${li}`}>
                Layer {li + 1}
                {li === sideCfg!.hostLayer ? ' (self)' : ''}
              </option>
            ))}
          </select>
          {sideCfg.note && <span className="min-w-0 truncate font-mono text-[9px] text-muted" title={sideCfg.hint}>{sideCfg.note}</span>}
        </div>
      )}
      {/* Native node inputs : the other layer(s) this node reads. */}
      {nodeSidechains.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border bg-panel2/40 px-2 py-1">
          {nodeSidechains.map((sc) => {
            const off = sc.off?.(values, modulated)
            return (
              <div key={sc.label} className={`flex items-center gap-2${off ? ' opacity-50' : ''}`} title={off}>
                <span className="font-mono text-[9px] uppercase tracking-wide text-accent2" title={off ?? sc.hint}>
                  {sc.label}
                </span>
                <select
                  className="input select-compact text-[11px]"
                  value={sc.ref?.kind === 'layer' ? `layer:${sc.ref.layer}` : ''}
                  onChange={(e) => {
                    const v = e.target.value
                    sc.set(v.startsWith('layer:') ? { kind: 'layer', layer: Number(v.slice(6)) } : null)
                  }}
                >
                  <option value="">{sc.none}</option>
                  {[0, 1, 2, 3]
                    .filter((li) => !sc.noSelf || li !== sc.hostLayer || (sc.ref?.kind === 'layer' && sc.ref.layer === li))
                    .map((li) => (
                      <option key={li} value={`layer:${li}`}>
                        Layer {li + 1}
                        {li === sc.hostLayer ? ' (self)' : ''}
                      </option>
                    ))}
                </select>
                <span className="font-mono text-[9px] text-muted">{off ?? sc.hint}</span>
              </div>
            )
          })}
          {/* (Luma Blur : the depth-off line joins this row, no row of its own) */}
          {depthNote && <DepthOffNote text={depthNote} inline />}
        </div>
      )}
      {/* Parallax, Pulfrich : with depth off, what they do and the turn-on. */}
      {depthNote && nodeSidechains.length === 0 && <DepthOffNote text={depthNote} />}
      {/* Sources (≤8 params) fit their content : wrap onto as few rows as
          needed (usually one), no fixed height, no horizontal scroll. FX can be
          deep, so they keep the fixed two-row grid that flows into columns. */}
      {/* Controls on the left; the mod-assign panel slides in on the right,
          under the header's dice/presets, when an M is clicked. */}
      <AssignContext.Provider value={assignCtxValue}>
        <div className="flex min-w-0 items-stretch">
          <div className="min-w-0 flex-1">
            {selection?.type === 'source' || selection?.type === 'background' ? (
              <div className="min-h-[3.25rem]">
                {CONTROL_GROUPS[shaderId] ? (
                  // Many parameters : sorted into titled columns.
                  <GroupedControls
                    groups={CONTROL_GROUPS[shaderId]}
                    inputs={inputsForShader(shaderId)}
                    values={values}
                    onChange={onChange}
                    modTargetFor={modTargetFor}
                    dim={shaderId === 'gen-text' ? mergeDims(textDim(values), groupDim(shaderId, values, modulated)) : groupDim(shaderId, values, modulated, { side: !!sideCfg?.ref })}
                  />
                ) : (
                  <AutoControls
                    inputs={inputsForShader(shaderId)}
                    values={values}
                    onChange={onChange}
                    modTargetFor={modTargetFor}
                    dim={shaderId === 'gen-text' ? textDim(values) : groupDim(shaderId, values, modulated, { side: !!sideCfg?.ref })}
                    layout="wrap"
                  />
                )}
              </div>
            ) : (
              <>
              {fxBA && <FxBlendStrip ba={fxBA.ba} onChange={onChange} modTargetFor={modTargetFor} />}
              <div style={{ height: fxH }} className="flex overflow-x-hidden overflow-y-auto">
                {/* The band auto-fits this content (see the auto-fit RULE); m-auto
                    still centers the controls in the rare case the band is capped
                    below the content and has to scroll. */}
                <div className="m-auto w-full">
                  {/* A plain block that tightly wraps the controls : its height is
                      exactly the content, so measuring it (auto-fit RULE) is immune
                      to the parent's flex stretch. */}
                  <div ref={fxContentRef}>
                    {CONTROL_GROUPS[shaderId] ? (
                      // Many parameters : sorted into titled columns, like the sources.
                      <GroupedControls
                        groups={CONTROL_GROUPS[shaderId]}
                        inputs={shaderId === 'fx-colorize' ? inputsForShader(shaderId).filter((i) => !COLORIZE_KEYS.includes(i.name)) : inputsForShader(shaderId)}
                        values={values}
                        onChange={onChange}
                        modTargetFor={modTargetFor}
                        dim={groupDim(shaderId, values, modulated, { side: !!nodeSidechains[0]?.ref })}
                      />
                    ) : (
                      <AutoControls
                        inputs={inputsForShader(shaderId)}
                        values={values}
                        onChange={onChange}
                        modTargetFor={modTargetFor}
                        dim={groupDim(shaderId, values, modulated, { side: !!nodeSidechains[0]?.ref })}
                        layout="twoRow"
                      />
                    )}
                  </div>
                </div>
              </div>
              {/* Drag to resize the controls band (persisted). */}
              <div
                className="h-1 cursor-row-resize bg-border/50 transition-colors hover:bg-accent/60"
                style={{ touchAction: 'none' }}
                onPointerDown={(e) => {
                  const startY = e.clientY
                  const startH = fxH
                  const el = e.target as HTMLElement
                  el.setPointerCapture(e.pointerId)
                  const move = (ev: PointerEvent): void => {
                    const h = Math.max(44, Math.min(560, startH + (ev.clientY - startY)))
                    setFxH(h)
                    localStorage.setItem('opsia.inspectorH', String(h))
                  }
                  const up = (): void => {
                    el.removeEventListener('pointermove', move)
                    el.removeEventListener('pointerup', up)
                    el.removeEventListener('pointercancel', up)
                  }
                  el.addEventListener('pointermove', move)
                  el.addEventListener('pointerup', up)
                  el.addEventListener('pointercancel', up)
                }}
                title="Drag to resize the Inspector"
              />
              </>
            )}
          </div>
          {assign && (
            <>
              {/* Drag the left edge to resize the panel (it's on the right, so
                  dragging left widens it). */}
              <div
                className="w-1 shrink-0 cursor-col-resize bg-border/60 transition-colors hover:bg-accent/60"
                style={{ touchAction: 'none' }}
                onPointerDown={(e) => {
                  resize.current = { startX: e.clientX, startW: assignW, last: assignW }
                  ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
                }}
                onPointerMove={(e) => {
                  const r = resize.current
                  if (!r) return
                  const w = Math.max(160, Math.min(460, r.startW + (r.startX - e.clientX)))
                  r.last = w
                  setAssignW(w)
                }}
                onPointerUp={(e) => {
                  if (resize.current) {
                    localStorage.setItem('opsia.assignPanelW', String(resize.current.last))
                    resize.current = null
                    ;(e.target as HTMLElement).releasePointerCapture(e.pointerId)
                  }
                }}
                onPointerCancel={(e) => {
                  if (resize.current) {
                    localStorage.setItem('opsia.assignPanelW', String(resize.current.last))
                    resize.current = null
                    ;(e.target as HTMLElement).releasePointerCapture(e.pointerId)
                  }
                }}
                title="Drag to resize the Modulate panel"
              />
              <AssignPanel
                width={assignW}
                target={assign.target}
                label={assign.label}
                onClose={() => setAssign(null)}
                onPick={(target) => setAssign({ target, label: assign.label })}
              />
            </>
          )}
        </div>
      </AssignContext.Provider>
    </div>
  )
}

// The mod-assign side panel : replaces the old floating popover. Sits at the
// right of the controls band (under the header's dice/presets), names the
// parameter it modulates, and hosts the M1–8 / Meta binding row (a color : which
// of its parts, above it).
function AssignPanel({
  target,
  label,
  onClose,
  onPick,
  width
}: {
  target: ModTarget
  label: string
  onClose: () => void
  onPick: (target: ModTarget) => void
  width: number
}): JSX.Element {
  const key = modTargetKey(target)
  const bound = useStore(
    useShallow((s) => s.composition.modMatrix.filter((a) => modTargetKey(a.target) === key))
  )
  return (
    <div
      className="flex shrink-0 flex-col border-l border-border bg-panel2/40"
      style={{ width }}
    >
      <div className="flex items-center gap-2 border-b border-border py-1 pl-3.5 pr-2">
        <span className="font-mono text-[9px] uppercase tracking-wide text-accent2">modulate</span>
        <span className="min-w-0 flex-1 truncate text-[11px] font-semibold" title={label}>
          {label}
        </span>
        <button
          onClick={onClose}
          className="shrink-0 font-mono text-[11px] text-muted hover:text-text"
          title="Close"
        >
          ✕
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto py-2 pl-3 pr-1.5">
        <ColorPartSwitch target={target} onPick={onPick} />
        <AssignRow target={target} bound={bound} />
      </div>
    </div>
  )
}
