// AutoControls : themed controls generated from ISF INPUTS (brief §10.3).
// The dataFLOU Pool→auto-UI pattern applied to ISF: float→slider+number,
// bool→toggle, long→dropdown, color→swatch+alpha, point2D→XY pad, honouring
// each input's declared range and default. This is the simplexité payoff:
// the shader header IS the control surface.

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent
} from 'react'
import type { ColorChannel, CompositionState, ModAssignment, ModMode, ModTarget } from '@shared/types'
import type { IsfInputDesc } from '../shaders/isf/inputs'
import { registerLiveOverlay } from './liveOverlay'
import { useShallow } from 'zustand/react/shallow'
import { isToggleTarget, modTargetKey, targetAlive, useStore } from '../store'
import { learnFromMesh, useDataflouStatus, useMeshLearning, wireToFreeMacro } from '../dataflou'
import { BoundedNumberInput } from './BoundedNumberInput'
import { fracFor } from './numberBox'
import { showToast } from './Toast'
import { MAX_MOD_ASSIGNMENTS } from '@shared/types'
import { ModShapeEditor, ShapeToggle } from './ModShapeEditor'
import { PinZone } from './Pin'
import { partOf, withPartTarget } from '../modKey'
import { COLOR_PARTS, PART_WHERE, PART_WORD } from '../engine/colorParts'
import { liveColorValues } from '../engine/modulation'

/** The modulation matrix is full : say so (a click that does nothing reads as
 *  broken), and how to make room. */
export function warnModMatrixFull(): void {
  showToast(
    `Modulation is full (${MAX_MOD_ASSIGNMENTS} of ${MAX_MOD_ASSIGNMENTS} bindings) : clear one to bind this (right-click an M to clear it, or see Modulate).`,
    'warn',
    6000
  )
}

// Clicking an M button opens the mod-assign in the provider's side panel (the
// Inspector, or the Finishing column) via `onAssign`. `activeKey` highlights the
// M whose panel is open.
type BoundAssignment = { id: string; mod: number; depth: number; mode?: ModMode }
interface AssignCtx {
  onAssign?: (target: ModTarget, label: string) => void
  activeKey?: string | null
}
export const AssignContext = createContext<AssignCtx>({})

/** Assignments bound to one target (any modulator). useShallow so this
 *  fresh-array selector doesn't re-render every control on every store write. */
export function useBound(targetKey: string | null): BoundAssignment[] {
  return useStore(
    useShallow((s) =>
      targetKey ? s.composition.modMatrix.filter((a) => modTargetKey(a.target) === targetKey) : []
    )
  )
}

/** A Macro knob holds this control : while the knob moves (a drag, a glide,
 *  MIDI, OSC) the control's live value is in the shared map, so its slider or
 *  readout follows it like a modulated one (the store only settles at the end
 *  of the gesture). */
export function useOnMacro(targetKey: string | null | undefined): boolean {
  return useStore((s) => !!targetKey && s.composition.metaKnobs.some((k) => k.destinations.some((d) => modTargetKey(d) === targetKey)))
}

// The M pill. Toggles the provider's mod-assign side panel. Highlights when
// bound OR when its panel is active.
export function ModButton({
  target,
  bound,
  label
}: {
  target: ModTarget
  bound: BoundAssignment[]
  label: string
}): JSX.Element {
  const { onAssign, activeKey } = useContext(AssignContext)
  const key = modTargetKey(target)
  const isBound = bound.length > 0
  const active = activeKey === key
  // Right-click = kill switch: clear EVERY modulation on this parameter :
  // all direct M1–8 bindings and every Meta knob carrying it as a destination.
  function clearAll(): void {
    const st = useStore.getState()
    for (const b of bound) st.removeAssignment(b.id)
    st.composition.metaKnobs.forEach((k, i) => {
      if (k.destinations.some((d) => modTargetKey(d) === key)) st.toggleMetaDest(i, target)
    })
  }
  return (
    <button
      onClick={() => onAssign?.(target, label)}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation() // (the control's own menu, Persistent, is under it)
        clearAll()
      }}
      className={`shrink-0 rounded px-1 font-mono text-[9px] leading-4 transition-colors ${
        isBound
          ? 'bg-accent/20 text-accent ring-1 ring-accent'
          : active
            ? 'bg-accent2/25 text-accent2 ring-1 ring-accent2'
            : 'bg-panel3/60 text-muted hover:text-text'
      }`}
      title={`Modulate ${label} : right-click clears all its modulation`}
    >
      M{isBound ? bound.map((b) => b.mod + 1).join('·') : ''}
    </button>
  )
}

type Value = number | number[]

export function AutoControls({
  inputs,
  values,
  onChange,
  modTargetFor,
  layout = 'wrap',
  dim,
  bare = false,
  rgbOnly = false
}: {
  inputs: IsfInputDesc[]
  values: Record<string, Value>
  onChange: (name: string, value: Value) => void
  // Inputs to show greyed out (they do nothing right now),
  // name → the reason (the row's tooltip).
  dim?: Record<string, string>
  // When provided, float controls grow an "M" button that binds a modulator
  // to this input (the capped mod-matrix, brief §6).
  modTargetFor?: (inputName: string) => ModTarget
  // 'wrap' (default): flex-wrap, height follows param count.
  // 'twoRow': a WIDTH-wrapping grid of fixed 11rem columns : few params sit on one
  //   row, many wrap DOWN into as many rows as the band's width needs (no
  //   horizontal scroll; the band scrolls vertically / is drag-resized to show
  //   the extra rows). Named twoRow for history; it's really auto-rows now.
  // 'vertical': one full-width control per row, stacked : for narrow tall panels
  //   (the Finishing Touches finalizers).
  layout?: 'wrap' | 'twoRow' | 'vertical'
  // Vertical : no padding of its own (it sits in a column that has it).
  bare?: boolean
  // The shader reads its colors' RGB only (the Finishing stages) : a color row
  // is its swatch and its hex value, no transparency slider doing nothing.
  rgbOnly?: boolean
}): JSX.Element {
  if (inputs.length === 0) {
    return <div className="p-2 text-[11px] text-muted">This shader exposes no controls.</div>
  }
  // posX + posY collapse into one "POS" cell with the two sliders side by side.
  // Not in the one-line rows (a column) : there they stay two rows of their own,
  // aligned with the rest and each with its M.
  const hasPosPair =
    layout !== 'vertical' && inputs.some((i) => i.name === 'posX') && inputs.some((i) => i.name === 'posY')
  // Context's `lightOrder` bool renders as a small PRE/POST toggle beside the
  // "light" label instead of its own control row.
  const hasLightOrder =
    inputs.some((i) => i.name === 'lightOrder') && inputs.some((i) => i.name === 'lightGlow')
  const visible = (arr: IsfInputDesc[]): IsfInputDesc[] =>
    arr.filter((i) => !(hasPosPair && i.name === 'posY') && !(hasLightOrder && i.name === 'lightOrder'))
  const renderControl = (inp: IsfInputDesc, dense = false): JSX.Element =>
    hasPosPair && inp.name === 'posX' ? (
      <PosPairControl key="pos" inputs={inputs} values={values} onChange={onChange} modTargetFor={modTargetFor} />
    ) : (
      <Control
        key={inp.name}
        inp={inp}
        value={values[inp.name]}
        onChange={onChange}
        modTargetFor={modTargetFor}
        dense={dense}
        rgbOnly={rgbOnly}
        labelExtra={
          hasLightOrder && inp.name === 'lightGlow' ? (
            <LightOrderToggle values={values} onChange={onChange} />
          ) : undefined
        }
      />
    )
  if (layout === 'vertical') {
    // Full-width controls stacked, one dense single-line row each (label · slider
    // · M · number) : `[&>*]:w-full` overrides each control's fixed w-44.
    return (
      <div className={`flex flex-col gap-0.5 [&>*]:w-full ${bare ? '' : 'px-2 py-1'}`}>
        {visible(inputs).map((inp) =>
          dim?.[inp.name] ? (
            <div key={inp.name} className="opacity-40 [&>*]:w-full" title={dim[inp.name]}>
              {renderControl(inp, true)}
            </div>
          ) : (
            renderControl(inp, true)
          )
        )}
      </div>
    )
  }
  if (layout === 'twoRow') {
    // XY pads (point2D) are tall : flowing them through the two-row grid
    // leaves a ragged column and dead space. Pull them out and stand them to
    // the RIGHT of the scalar controls, vertically centred.
    const pads = inputs.filter((i) => i.type === 'point2D')
    // COMPACT-flagged inputs (small toggles / tiny enums) stack together into
    // ONE cluster cell instead of a full cell each : tighter panels, no scroll.
    const compact = inputs.filter((i) => i.type !== 'point2D' && i.compact)
    const rest = inputs.filter((i) => i.type !== 'point2D' && !i.compact)
    const compactCell =
      compact.length > 0 ? (
        <CompactCluster key="compact" inputs={compact} values={values} onChange={onChange} modTargetFor={modTargetFor} />
      ) : null
    // Fixed-width controls (each its own 11rem) that WRAP by width, LEFT-justified so
    // the parameters stay compact and read left-to-right. They flow DOWN into rows as
    // the width narrows (never a sideways overflow). Vertical centering inside the band
    // (and the scroll when the rows overflow it) is the band wrapper's `m-auto`.
    return (
      <div className="flex items-center gap-5 p-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-start gap-x-5 gap-y-2.5">
          {visible(rest).map((inp) =>
            dim?.[inp.name] ? (
              <div key={inp.name} className="opacity-40" title={dim[inp.name]}>
                {renderControl(inp)}
              </div>
            ) : (
              renderControl(inp)
            )
          )}
          {compactCell}
        </div>
        {pads.length > 0 && (
          <div className="flex shrink-0 items-center gap-5">
            {pads.map((inp) => (
              <Control
                key={inp.name}
                inp={inp}
                value={values[inp.name]}
                onChange={onChange}
                modTargetFor={modTargetFor}
              />
            ))}
          </div>
        )}
      </div>
    )
  }
  // 'wrap' : items-start so every control's label sits on the same top line
  // (colours, sliders and enums have different heights; aligning tops keeps the
  // label row straight). XY pads are tall : in the flow, one stretched its whole
  // row and left the rest of it blank (Ramps' center). They stand at the RIGHT,
  // and the other controls wrap beside them (the twoRow rule).
  const flowPads = inputs.filter((i) => i.type === 'point2D')
  const flowRest = visible(inputs).filter((i) => i.type !== 'point2D')
  const cell = (inp: IsfInputDesc): JSX.Element =>
    dim?.[inp.name] ? (
      <div key={inp.name} className="opacity-40" title={dim[inp.name]}>
        {renderControl(inp)}
      </div>
    ) : (
      renderControl(inp)
    )
  if (!flowPads.length)
    return <div className="flex flex-wrap items-start gap-x-5 gap-y-2.5 p-2">{flowRest.map(cell)}</div>
  return (
    <div className="flex items-start gap-5 p-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-start gap-x-5 gap-y-2.5">{flowRest.map(cell)}</div>
      <div className="flex shrink-0 items-start gap-5">{flowPads.map(cell)}</div>
    </div>
  )
}

// posX + posY as two sliders on ONE line (a compact stand-in for an XY pad).
function PosPairControl({
  inputs,
  values,
  onChange,
  modTargetFor
}: {
  inputs: IsfInputDesc[]
  values: Record<string, Value>
  onChange: (name: string, value: Value) => void
  modTargetFor?: (inputName: string) => ModTarget
}): JSX.Element {
  const dx = inputs.find((i) => i.name === 'posX')
  const dy = inputs.find((i) => i.name === 'posY')
  const rng = (d?: IsfInputDesc): [number, number, number] => {
    const mn = typeof d?.min === 'number' ? d.min : -1
    const mx = typeof d?.max === 'number' ? d.max : 1
    const df = typeof d?.def === 'number' ? d.def : 0
    return [mn, mx, df]
  }
  const [minx, maxx, defx] = rng(dx)
  const [miny, maxy, defy] = rng(dy)
  const vx = typeof values.posX === 'number' ? values.posX : defx
  const vy = typeof values.posY === 'number' ? values.posY : defy
  // One row per axis: label · slider · number box (editable, like every float).
  const axis = (
    label: string,
    v: number,
    min: number,
    max: number,
    def: number,
    name: string
  ): JSX.Element => (
    <div className="flex min-w-0 items-center gap-1">
      <span className="w-3 shrink-0 font-mono text-[9px] text-muted">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={(max - min) / 200 || 0.01}
        value={v}
        onChange={(e) => onChange(name, Number(e.target.value))}
        onDoubleClick={() => onChange(name, def)}
        className="min-w-0 flex-1 accent-accent"
        title={`${name} ${v.toFixed(2)} : double-click to reset`}
      />
      <div className="shrink-0">
        <BoundedNumberInput
          value={v}
          min={min}
          max={max}
          onChange={(n) => onChange(name, n)}
          className="input px-1 py-0.5 text-right text-[11px]"
        />
      </div>
    </div>
  )
  // (each axis pins on its own : a right-click on its row)
  return (
    <div className="flex w-44 min-w-0 flex-col gap-0.5">
      <span className="font-mono text-[9px] uppercase tracking-wide text-muted">{dx?.label?.startsWith('shift') ? 'shift' : 'pos'}</span>
      <PinZone pin={pinOf(modTargetFor, 'posX')} label={dx?.label ?? 'posX'}>{axis('X', vx, minx, maxx, defx, 'posX')}</PinZone>
      <PinZone pin={pinOf(modTargetFor, 'posY')} label={dy?.label ?? 'posY'}>{axis('Y', vy, miny, maxy, defy, 'posY')}</PinZone>
    </div>
  )
}

// A control's pin key (null : no target, no Persistent menu).
function pinOf(modTargetFor: ((inputName: string) => ModTarget) | undefined, name: string): string | null {
  const t = modTargetFor?.(name)
  return t ? modTargetKey(t) : null
}

export function Control({
  inp,
  value,
  onChange,
  modTargetFor,
  dense = false,
  labelExtra,
  rgbOnly = false
}: {
  inp: IsfInputDesc
  value: Value | undefined
  onChange: (name: string, value: Value) => void
  modTargetFor?: (inputName: string) => ModTarget
  dense?: boolean
  labelExtra?: JSX.Element
  rgbOnly?: boolean
}): JSX.Element | null {
  const el = controlFor({ inp, value, onChange, modTargetFor, dense, labelExtra, rgbOnly })
  // Every control with a target can be pinned (a color or a pad too : the key is
  // the input's, whether or not the matrix can modulate it).
  const t = modTargetFor?.(inp.name)
  return el && t ? <PinZone pin={modTargetKey(t)} label={inp.label}>{el}</PinZone> : el
}

function controlFor({
  inp,
  value,
  onChange,
  modTargetFor,
  dense,
  labelExtra,
  rgbOnly
}: {
  inp: IsfInputDesc
  value: Value | undefined
  onChange: (name: string, value: Value) => void
  modTargetFor?: (inputName: string) => ModTarget
  dense: boolean
  labelExtra?: JSX.Element
  rgbOnly: boolean
}): JSX.Element | null {
  switch (inp.type) {
    case 'float':
      return <FloatControl inp={inp} value={value} onChange={onChange} modTargetFor={modTargetFor} dense={dense} labelExtra={labelExtra} />
    case 'bool':
    case 'event':
      return <BoolControl inp={inp} value={value} onChange={onChange} modTargetFor={modTargetFor} dense={dense} />
    case 'long':
      return <EnumControl inp={inp} value={value} onChange={onChange} modTargetFor={modTargetFor} dense={dense} />
    case 'color':
      return <ColorControl inp={inp} value={value} onChange={onChange} modTargetFor={modTargetFor} dense={dense} rgbOnly={rgbOnly} />
    case 'point2D':
      return <XYControl inp={inp} value={value} onChange={onChange} />
    default:
      return null
  }
}

function labelEl(inp: IsfInputDesc): JSX.Element {
  // Clamp to ONE line (ellipsis + full text in the tooltip) so a long label like
  // "manifest (motion reveal)" can't wrap to two lines and shove its slider down
  // out of alignment with the rest of the row : every control keeps one label line.
  return (
    <span
      className="line-clamp-1 min-w-0 font-mono text-[9px] uppercase tracking-wide text-muted"
      title={inp.hint ?? inp.label}
    >
      {inp.display ?? inp.label}
    </span>
  )
}

// (the decimals a box shows for its range : numberBox.ts, read from here too)
export { fracFor }

// The dense (one-line) rows' label : fixed width so every row's control lines up.
function denseLabel(inp: IsfInputDesc): JSX.Element {
  return (
    <span
      className="w-24 shrink-0 truncate font-mono text-[9px] uppercase tracking-wide text-muted"
      data-dense-label
      title={inp.hint ?? inp.label}
    >
      {inp.display ?? inp.label}
    </span>
  )
}

// ── float → slider + number (+ optional mod-assign) ──────────────────
function FloatControl({
  inp,
  value,
  onChange,
  modTargetFor,
  dense = false,
  labelExtra
}: {
  inp: IsfInputDesc
  value: Value | undefined
  onChange: (name: string, value: Value) => void
  modTargetFor?: (inputName: string) => ModTarget
  dense?: boolean
  labelExtra?: JSX.Element
}): JSX.Element {
  const min = typeof inp.min === 'number' ? inp.min : 0
  const max = typeof inp.max === 'number' ? inp.max : 1
  const def = typeof inp.def === 'number' ? inp.def : min
  const raw = typeof value === 'number' ? value : def
  const v = inp.integer ? Math.round(raw) : raw
  const step = inp.integer ? 1 : (max - min) / 200 || 0.005
  // The box shows as many decimals as the range needs (a randomized 4.316481…
  // clipped in it) : the stored value keeps all of them.
  const frac = fracFor(max - min)
  const target = modTargetFor?.(inp.name)
  const targetKey = target ? modTargetKey(target) : null
  const bound = useBound(targetKey)
  const isModulated = bound.length > 0
  const onMacro = useOnMacro(targetKey)

  // A MODULATED slider's thumb shows the live value, not the base. Grabbing it
  // used to set the base to wherever the modulator happened to be (and, in
  // Multiply mode, ratchet it down a little with every grab). Now a drag (or an
  // arrow key) moves the base by how far the thumb moves, from where it was
  // grabbed; on release the slider lets go of the focus, so the thumb follows
  // the modulator again (it froze while focused).
  const grab = useRef<{ base: number; shown: number } | null>(null)
  const onGrab = (e: { currentTarget: HTMLInputElement }): void => {
    grab.current = isModulated ? { base: v, shown: Number(e.currentTarget.value) } : null
  }
  const onSlide = (e: { currentTarget: HTMLInputElement }): void => {
    const x = Number(e.currentTarget.value)
    const g = grab.current
    let next = g && isModulated ? g.base + (x - g.shown) : x
    next = Math.max(min, Math.min(max, next))
    onChange(inp.name, inp.integer ? Math.round(next) : next)
  }
  const onLetGo = (e: { currentTarget: HTMLInputElement }): void => {
    grab.current = null
    if (isModulated) e.currentTarget.blur()
  }
  const slideProps = {
    onPointerDown: onGrab,
    onKeyDown: (e: { currentTarget: HTMLInputElement }) => { if (!grab.current) onGrab(e) },
    onChange: onSlide,
    onPointerUp: onLetGo,
    onKeyUp: (e: { currentTarget: HTMLInputElement }) => { grab.current = null; void e }
  }

  // Modulated sliders MOVE with the live value (dataFLOU behaviour): one rAF
  // writes the thumb position straight to the DOM : React keeps rendering the
  // BASE value; the live overlay never causes re-renders. Paused while the
  // user is dragging this slider.
  const sliderRef = useRef<HTMLInputElement | null>(null)
  useEffect(() => {
    const el = sliderRef.current
    if (!(isModulated || onMacro) || !targetKey || !el) return
    return registerLiveOverlay({ el, key: targetKey, format: (x) => String(x) })
  }, [isModulated, onMacro, targetKey])

  // Dense single-line layout (Finishing view): label · slider · M · number,
  // all on one row so the stack takes minimal vertical space.
  if (dense) {
    return (
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-1.5">
          {denseLabel(inp)}
          {labelExtra}
          <input
            ref={sliderRef}
            type="range"
            min={min}
            max={max}
            step={step}
            value={v}
            {...slideProps}
            onDoubleClick={() => onChange(inp.name, def)}
            className={`min-w-0 flex-1 ${isModulated ? 'accent-accent2' : 'accent-accent'}`}
            title={
              (inp.hint ? inp.hint + ' · ' : '') +
              (isModulated
                ? `${inp.label} : modulated (a drag moves the base by as much as you move it)`
                : `${inp.label} : double-click to reset (${def})`)
            }
          />
          {target && <ModButton target={target} bound={bound} label={inp.label} />}
          <div className="shrink-0">
            <BoundedNumberInput
              value={v}
              min={min}
              max={max}
              onChange={(n) => onChange(inp.name, inp.integer ? Math.round(n) : n)}
              integer={!!inp.integer}
              maxFrac={frac}
              liveKey={isModulated || onMacro ? (targetKey ?? undefined) : undefined}
              className="input px-1 py-0.5 text-right text-[11px]"
            />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex w-44 min-w-0 flex-col gap-0.5">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1">
          {labelEl(inp)}
          {labelExtra}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {target && <ModButton target={target} bound={bound} label={inp.label} />}
          <div className="shrink-0">
            <BoundedNumberInput
              value={v}
              min={min}
              max={max}
              onChange={(n) => onChange(inp.name, inp.integer ? Math.round(n) : n)}
              integer={!!inp.integer}
              maxFrac={frac}
              liveKey={isModulated || onMacro ? (targetKey ?? undefined) : undefined}
              className="input px-1 py-0.5 text-right text-[11px]"
            />
          </div>
        </div>
      </div>
      <input
        ref={sliderRef}
        type="range"
        min={min}
        max={max}
        step={step}
        value={v}
        {...slideProps}
        onDoubleClick={() => onChange(inp.name, def)}
        className={`min-w-0 ${isModulated ? 'accent-accent2' : 'accent-accent'}`}
        title={
          (inp.hint ? inp.hint + ' · ' : '') +
          (isModulated
            ? `${inp.label} : modulated (moving with the live value; a drag moves the base by as much as you move it)`
            : `${inp.label} : double-click to reset (${def})`)
        }
      />
    </div>
  )
}

// Inline binding row: modulators M1–8 (with depth) and Meta knobs K1–K16.
// Exported : MetaBar reuses it for binding modulators TO knobs (hideMeta).
// A trigger binding's re-fire floor on a slider : the left end is "auto" (the
// Morph time for a timed button, at least 0.5 s), then 0.25 s .. 16 s in log.
const EVERY_MIN = 250
const EVERY_OCT = 6 // 250 ms · 2^6 = 16 s
const everyToPos = (ms: number | undefined): number => (ms === undefined ? 0 : Math.max(0.02, Math.min(1, Math.log2(ms / EVERY_MIN) / EVERY_OCT)))
const posToEvery = (p: number): number | undefined => (p < 0.015 ? undefined : Math.round(EVERY_MIN * Math.pow(2, p * EVERY_OCT)))
const fmtEvery = (ms: number | undefined): string => (ms === undefined ? 'auto' : ms < 10000 ? `${(ms / 1000).toFixed(2)} s` : `${(ms / 1000).toFixed(1)} s`)

export function AssignRow({
  target,
  bound,
  hideMeta = false,
  trigger = false
}: {
  target: ModTarget
  bound: Array<{ id: string; mod: number; depth: number; mode?: ModMode; every?: number }>
  hideMeta?: boolean
  /** A button (a dice, a Vary) : each binding fires it on a rise, so its row
   *  sets how often it may (every) instead of a depth. */
  trigger?: boolean
}): JSX.Element {
  const setAssignmentEvery = useStore((s) => s.setAssignmentEvery)
  const assignMod = useStore((s) => s.assignMod)
  const removeAssignment = useStore((s) => s.removeAssignment)
  const setAssignmentDepth = useStore((s) => s.setAssignmentDepth)
  const setAssignmentMode = useStore((s) => s.setAssignmentMode)
  const toggleMetaDest = useStore((s) => s.toggleMetaDest)
  const targetKey = modTargetKey(target)
  // A toggle runs one law in both modes (modulation.ts toggleFromMod) : no chip.
  const toggle = useStore((s) => isToggleTarget(s, target))
  // Which Meta knobs already carry this input as a destination. useShallow so
  // this fresh boolean-array selector doesn't re-render on every store change.
  const metaBound = useStore(
    useShallow((s) =>
      s.composition.metaKnobs.map((k) =>
        k.destinations.some((d) => modTargetKey(d) === targetKey)
      )
    )
  )
  // Live bindings only : a dead one (its effect removed) is cleared to make room.
  const used = useStore((s) => s.composition.modMatrix.filter((a) => targetAlive(s.composition, a.target, s.audioLayer)).length)
  const full = used >= MAX_MOD_ASSIGNMENTS
  // the binding whose shaping is open under its row (one at a time)
  const [shapeOpen, setShapeOpen] = useState<string | null>(null)
  // learn from the mesh : on the dataflou mesh, move something; it plays this
  // control through a free Macro knob (range, curve, capsules)
  const meshOn = useDataflouStatus().running
  const meshLearn = useMeshLearning() === `ctl:${targetKey}`
  return (
    <div className="flex flex-col gap-1 rounded border border-border bg-panel2/60 p-1">
      <div className="flex min-w-0 items-center gap-1">
        <span className="w-8 shrink-0 font-mono text-[9px] uppercase text-muted">mod</span>
        {/* Buttons share the row's width evenly so the panel stays inside its
            margins at ANY width (main side panel, popover, Finishing column). */}
        <div className="flex min-w-0 flex-1 gap-0.5">
          {Array.from({ length: 8 }, (_, i) => {
            const existing = bound.find((b) => b.mod === i)
            return (
              <button
                key={i}
                onClick={() => {
                  if (existing) removeAssignment(existing.id)
                  // Cap reached (the matrix stays legible by design) : say so.
                  else if (!assignMod(i, target, 0.5)) warnModMatrixFull()
                }}
                className={`min-w-0 flex-1 rounded px-0.5 py-0.5 font-mono text-[9px] transition-colors ${
                  existing
                    ? 'bg-accent/25 text-accent ring-1 ring-accent'
                    : full
                      ? 'bg-panel3/30 text-muted/50'
                      : 'bg-panel3/60 text-muted hover:text-text'
                }`}
                title={
                  existing
                    ? `Unbind M${i + 1}`
                    : full
                      ? `Modulation is full (${used} of ${MAX_MOD_ASSIGNMENTS}) : clear a binding first`
                      : `Bind M${i + 1}`
                }
              >
                {i + 1}
              </button>
            )
          })}
        </div>
      </div>
      {bound.map((b) => {
        const mode: ModMode = b.mode ?? 'replace'
        const mult = mode === 'multiply'
        return (
          <div key={b.id} className="flex flex-col gap-1">
          <div className="flex items-center gap-1">
            <span className="w-8 shrink-0 font-mono text-[9px] text-accent">M{b.mod + 1}</span>
            {trigger ? (
              <>
                <span className="shrink-0 font-mono text-[9px] uppercase text-muted" title="The fastest this binding presses the button">every</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.005}
                  value={everyToPos(b.every)}
                  onChange={(e) => setAssignmentEvery(b.id, posToEvery(Number(e.target.value)))}
                  onDoubleClick={() => setAssignmentEvery(b.id, undefined)}
                  className="min-w-0 flex-1 accent-accent"
                  title="At most one press every … : left end = auto (the Morph time for a button timed to Morph, at least 0.5 s). Never under 0.5 s (a Vary timed to Morph : 0.25 s), so a modulated dice never strobes. Double-click : auto"
                />
                <span className="w-12 shrink-0 text-right font-mono text-[9px] tabular-nums text-text">{fmtEvery(b.every)}</span>
              </>
            ) : (<>
            {/* Mode: Multiply (scale the base : default) ↔ Replace (swing over it).
                A toggle has one law, so it shows a fixed label instead. */}
            {toggle ? (
              <span
                className="shrink-0 cursor-help rounded bg-panel3/60 px-1 py-0.5 font-mono text-[9px] uppercase text-muted"
                title="Toggle : at depth 1 it follows the modulator (on while it is in its upper half). Less depth leans toward the stored state : stored off, it switches on only near the peaks; stored on, it switches off only near the troughs. Negative depth inverts the modulator."
              >
                tgl
              </span>
            ) : (
              <button
                onClick={() => setAssignmentMode(b.id, mult ? 'replace' : 'multiply')}
                className={`shrink-0 rounded px-1 py-0.5 font-mono text-[9px] uppercase transition-colors ${
                  mult
                    ? 'bg-accent/20 text-accent ring-1 ring-accent'
                    : 'bg-accent2/20 text-accent2 ring-1 ring-accent2'
                }`}
                title={
                  mult
                    ? 'Multiply : the modulator scales the base value (|depth| = amount). Click for Replace.'
                    : 'Replace : the modulator swings the value around the base. Click for Multiply.'
                }
              >
                {mult ? 'mul' : 'rep'}
              </button>
            )}
            <input
              type="range"
              min={-10}
              max={10}
              step={0.01}
              value={b.depth}
              onChange={(e) => setAssignmentDepth(b.id, Number(e.target.value))}
              // Back to 0.5, the depth a new binding starts at (like every slider's double-click).
              onDoubleClick={() => setAssignmentDepth(b.id, 0.5)}
              className={`min-w-0 flex-1 ${mult ? 'accent-accent' : 'accent-accent2'}`}
              title={
                mult
                  ? `Amount ${b.depth.toFixed(2)} : how deeply the modulator scales the base (− inverts). Double-click : 0.5`
                  : `Depth ${b.depth.toFixed(2)} : bipolar swing around the base value. Double-click : 0.5`
              }
            />
            {/* The slider gave no readout of the depth : a bipolar ±10 box, so
                you can see and set it exactly. As wide as "-9.99" : the flex-1
                slider keeps the rest, the row its current size. */}
            <BoundedNumberInput
              value={b.depth}
              min={-10}
              max={10}
              maxFrac={2}
              onChange={(v) => setAssignmentDepth(b.id, v)}
              className="input shrink-0 px-1 py-0.5 text-right text-[9px]"
            />
            </>)}
            {/* the binding's shaping : combine, threshold, integrate */}
            <ShapeToggle id={b.id} open={shapeOpen === b.id} onToggle={() => setShapeOpen(shapeOpen === b.id ? null : b.id)} />
          </div>
          {shapeOpen === b.id && <ModShapeEditor id={b.id} />}
          </div>
        )
      })}
      {/* Macro knobs : K1..K16; a knob drives this input absolutely through
          its curve over the input's declared range (up to 8 dests/knob).
          EXACTLY two rows, row-major: K1–K9 then K10–K16 (with the MOD line
          above, the whole panel is the fixed three-row shape). */}
      {!hideMeta && (
        <div className="flex min-w-0 items-start gap-1">
          <span className="flex w-8 shrink-0 flex-col gap-0.5 pt-0.5">
            <span className="font-mono text-[9px] uppercase text-muted">macro</span>
            {meshOn && (
              <button
                onClick={() =>
                  void learnFromMesh(`ctl:${targetKey}`).then((r) => {
                    if (r) void wireToFreeMacro(r, target)
                  })
                }
                className={`rounded px-0.5 font-mono text-[9px] leading-4 ${meshLearn ? 'animate-pulse bg-accent2/25 text-accent2 ring-1 ring-accent2' : 'bg-panel3/60 text-muted hover:text-accent2'}`}
                title={meshLearn
                  ? 'Listening to the dataflou mesh : move the thing (a glove, a fader on another node). Click : stop'
                  : 'Learn from the dataflou mesh : click, then move something on another node; the value that moves the most plays this control through a free Macro knob (its range, curve and capsules)'}
              >
                {meshLearn ? '…' : '◈'}
              </button>
            )}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {[metaBound.slice(0, 9), metaBound.slice(9)].map((row, r) => (
              <div key={r} className="flex min-w-0 gap-0.5">
                {row.map((on, j) => {
                  const i = r * 9 + j
                  return (
                    <button
                      key={i}
                      onClick={() => toggleMetaDest(i, target)}
                      className={`min-w-0 flex-1 rounded px-0.5 py-0.5 font-mono text-[9px] transition-colors ${
                        on
                          ? 'bg-accent2/25 text-accent2 ring-1 ring-accent2'
                          : 'bg-panel3/60 text-muted hover:text-text'
                      }`}
                      title={`${on ? 'Unbind' : 'Bind'} Macro knob ${i + 1}`}
                    >
                      K{i + 1}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ── COMPACT cluster : small toggles / tiny enums stacked in one cell ──
// Inputs flagged "COMPACT": true land here: label left, a tiny control right,
// one line each. Keeps utility switches (invert · bidir · flow res) from
// spending a full grid cell apiece.
function CompactCluster({
  inputs,
  values,
  onChange,
  modTargetFor
}: {
  inputs: IsfInputDesc[]
  values: Record<string, Value>
  onChange: (name: string, value: Value) => void
  modTargetFor?: (inputName: string) => ModTarget
}): JSX.Element {
  const row = (inp: IsfInputDesc): JSX.Element => {
    const def = typeof inp.def === 'number' ? inp.def : 0
    const raw = values[inp.name]
    const v = typeof raw === 'number' ? raw : def
    if (inp.type === 'long') {
      // As wide as its longest choice (a select with no width of its own takes
      // that of its widest option, here plus the chevron's room) : a fixed
      // 48 px cut "smooth" and "brightest channel" (Luma Blur, Gooey...).
      return (
        <div className="flex items-center justify-between gap-2">
          {labelEl(inp)}
          <select
            className="input select-compact max-w-full shrink-0 !py-0 !pl-1 !pr-4 text-[10px]"
            value={v}
            onChange={(e) => onChange(inp.name, Number(e.target.value))}
            title={inp.label}
          >
            {(inp.values ?? []).map((val, i) => (
              <option key={val} value={val}>
                {inp.labels?.[i] ?? val}
              </option>
            ))}
          </select>
        </div>
      )
    }
    const on = v >= 0.5
    return (
      <div className="flex items-center justify-between gap-2">
        {labelEl(inp)}
        <button
          onClick={() => onChange(inp.name, on ? 0 : 1)}
          className={`shrink-0 rounded px-1.5 py-0 font-mono text-[9px] leading-4 transition-colors ${
            on ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel2 text-muted hover:text-text'
          }`}
          title={inp.label}
        >
          {on ? 'ON' : 'OFF'}
        </button>
      </div>
    )
  }
  // (each row pins on its own : a right-click on it)
  return (
    <div className="flex w-44 min-w-0 flex-col gap-1">
      {inputs.map((inp) => (
        <PinZone key={inp.name} pin={pinOf(modTargetFor, inp.name)} label={inp.label}>
          {row(inp)}
        </PinZone>
      ))}
    </div>
  )
}

// Context's Light PRE/POST toggle : a tiny chip beside the "light" label that
// flips the `lightOrder` bool. POST (default) adds the key light after haze +
// vignette (+ any hard master FX below) so it always reads; PRE is the old order
// (before them, so they can wash / darken it).
function LightOrderToggle({
  values,
  onChange
}: {
  values: Record<string, Value>
  onChange: (name: string, value: Value) => void
}): JSX.Element {
  const post = (typeof values.lightOrder === 'number' ? values.lightOrder : 1) >= 0.5
  return (
    <button
      onClick={() => onChange('lightOrder', post ? 0 : 1)}
      className={`shrink-0 rounded px-1 font-mono text-[9px] leading-4 uppercase transition-colors ${
        post
          ? 'bg-accent/20 text-accent ring-1 ring-accent'
          : 'bg-accent2/20 text-accent2 ring-1 ring-accent2'
      }`}
      title={
        post
          ? 'Light POST : light added after haze + vignette (and any hard master FX below), so it always reads. Click for PRE.'
          : 'Light PRE : light added before haze + vignette, which can wash / darken it (the old order). Click for POST.'
      }
    >
      {post ? 'POST' : 'PRE'}
    </button>
  )
}

// A label row with an optional M pill on the right (enum / bool controls).
function LabelRow({
  inp,
  modTargetFor
}: {
  inp: IsfInputDesc
  modTargetFor?: (inputName: string) => ModTarget
}): JSX.Element {
  const target = modTargetFor?.(inp.name)
  const bound = useBound(target ? modTargetKey(target) : null)
  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      {labelEl(inp)}
      {target && <ModButton target={target} bound={bound} label={inp.label} />}
    </div>
  )
}

// ── bool → toggle chip (+ optional mod-assign) ───────────────────────
function BoolControl({
  inp,
  value,
  onChange,
  modTargetFor,
  dense = false
}: {
  inp: IsfInputDesc
  value: Value | undefined
  onChange: (name: string, value: Value) => void
  modTargetFor?: (inputName: string) => ModTarget
  dense?: boolean
}): JSX.Element {
  const def = typeof inp.def === 'number' ? inp.def : 0
  // An `event` input is a MOMENTARY trigger : press pulses it 1 → 0 so the engine
  // sees a rising edge (fire) then re-arms. Bind M to drive it from a modulator
  // (a square LFO / sample&hold / audio edge) or fire it over OSC for live use.
  // Hold the deferred 1 → 0 reset in a ref and cancel it when this control
  // unmounts or its shader/slot changes : the `inp` descriptor is cached per
  // shader (inputsForShader), so it only changes on a real swap. Without this a
  // reset armed on shader A but landing after a swap would plant a stray
  // `name → 0` on whatever shader now occupies the slot.
  const fireTimer = useRef<number | null>(null)
  useEffect(
    () => () => {
      if (fireTimer.current !== null) {
        window.clearTimeout(fireTimer.current)
        fireTimer.current = null
      }
    },
    [inp]
  )
  // A modulated toggle looks modulated (accent2, like a modulated slider) and
  // shows its LIVE state as the modulator flips it : the shared overlay repaints
  // the button each frame (React keeps rendering the stored state).
  const target = modTargetFor?.(inp.name)
  const targetKey = target ? modTargetKey(target) : null
  const isModulated = useBound(targetKey).length > 0
  const onMacro = useOnMacro(targetKey)
  const btnRef = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    const el = btnRef.current
    if (!(isModulated || onMacro) || !targetKey || !el) return
    let last: boolean | null = null
    return registerLiveOverlay({
      key: targetKey,
      apply: (v) => {
        const live = v >= 0.5
        if (live === last) return
        last = live
        el.textContent = live ? 'ON' : 'OFF'
        el.classList.toggle('bg-accent2/25', live)
        el.classList.toggle('text-accent2', live)
        el.classList.toggle('ring-accent2', live)
        el.classList.toggle('bg-panel2', !live)
        el.classList.toggle('text-accent2/70', !live)
        el.classList.toggle('ring-accent2/40', !live)
      }
    })
  }, [isModulated, onMacro, targetKey])
  if (inp.type === 'event' && dense) {
    return (
      <div className="flex min-w-0 items-center gap-1.5">
        {denseLabel(inp)}
        <button
          onPointerDown={() => {
            if (fireTimer.current !== null) window.clearTimeout(fireTimer.current)
            onChange(inp.name, 1)
            fireTimer.current = window.setTimeout(() => {
              onChange(inp.name, 0)
              fireTimer.current = null
            }, 140)
          }}
          className="rounded bg-panel2 px-2 py-0 font-mono text-[10px] text-accent ring-1 ring-accent/40 transition-colors hover:bg-accent/20 active:bg-accent/50"
          title={inp.hint ?? `${inp.label} : ${(inp.action ?? 'fire').toLowerCase()} now (momentary trigger; bind M for rhythmic auto-fire)`}
        >
          {inp.action ?? 'FIRE'} ▸
        </button>
        <div className="flex-1" />
        {target && <DenseMod target={target} label={inp.label} />}
      </div>
    )
  }
  if (inp.type === 'event') {
    return (
      <div className="flex w-24 min-w-0 flex-col items-start gap-0.5">
        <LabelRow inp={inp} modTargetFor={modTargetFor} />
        <button
          onPointerDown={() => {
            if (fireTimer.current !== null) window.clearTimeout(fireTimer.current)
            onChange(inp.name, 1)
            fireTimer.current = window.setTimeout(() => {
              onChange(inp.name, 0)
              fireTimer.current = null
            }, 140)
          }}
          className="w-full truncate rounded bg-panel2 px-2 py-0.5 font-mono text-[10px] text-accent ring-1 ring-accent/40 transition-colors hover:bg-accent/20 active:bg-accent/50"
          title={inp.hint ?? `${inp.label} : ${(inp.action ?? 'fire').toLowerCase()} now (momentary trigger; bind M for rhythmic auto-fire)`}
        >
          {inp.action ?? 'FIRE'} ▸
        </button>
      </div>
    )
  }
  const on = (typeof value === 'number' ? value : def) >= 0.5
  const look = (state: boolean, modulated: boolean): string =>
    modulated
      ? state
        ? 'bg-accent2/25 text-accent2 ring-1 ring-accent2'
        : 'bg-panel2 text-accent2/70 ring-1 ring-accent2/40'
      : state
        ? 'bg-accent/20 text-accent ring-1 ring-accent'
        : 'bg-panel2 text-muted hover:text-text'
  const pad = dense ? 'px-2 py-0' : 'px-2 py-0.5'
  const title = isModulated
    ? `${inp.label} : modulated (showing the live state; a click sets the stored one)`
    : (inp.hint ?? inp.label)
  const button = (
    <button
      ref={btnRef}
      onClick={() => onChange(inp.name, on ? 0 : 1)}
      className={`rounded ${pad} font-mono text-[10px] transition-colors ${look(on, isModulated)}`}
      title={title}
    >
      {on ? 'ON' : 'OFF'}
    </button>
  )
  if (dense) {
    const target = modTargetFor?.(inp.name)
    return (
      <div className="flex min-w-0 items-center gap-1.5">
        {denseLabel(inp)}
        {button}
        <div className="flex-1" />
        {target && <DenseMod target={target} label={inp.label} />}
      </div>
    )
  }
  return (
    <div className="flex w-24 min-w-0 flex-col items-start gap-0.5">
      <LabelRow inp={inp} modTargetFor={modTargetFor} />
      {button}
    </div>
  )
}

function DenseMod({ target, label }: { target: ModTarget; label: string }): JSX.Element {
  const bound = useBound(modTargetKey(target))
  return <ModButton target={target} bound={bound} label={label} />
}

// ── long → dropdown (+ optional mod-assign) ──────────────────────────
function EnumControl({
  inp,
  value,
  onChange,
  modTargetFor,
  dense = false
}: {
  inp: IsfInputDesc
  value: Value | undefined
  onChange: (name: string, value: Value) => void
  modTargetFor?: (inputName: string) => ModTarget
  dense?: boolean
}): JSX.Element {
  const def = typeof inp.def === 'number' ? inp.def : 0
  const v = typeof value === 'number' ? value : def
  const values = inp.values ?? []
  const labels = inp.labels ?? values.map(String)
  const target = modTargetFor?.(inp.name)
  const targetKey = target ? modTargetKey(target) : null
  const bound = useBound(targetKey)
  const isModulated = bound.length > 0
  const onMacro = useOnMacro(targetKey)
  // A modulated dropdown tracks the LIVE selection (the engine snaps enums to
  // declared values, so the live value always matches an <option>) and turns
  // accent2 like modulated sliders. React keeps rendering the BASE value; the
  // shared overlay repaints the DOM selection each rAF, skipped while focused.
  const selRef = useRef<HTMLSelectElement | null>(null)
  useEffect(() => {
    const el = selRef.current
    if (!(isModulated || onMacro) || !targetKey || !el) return
    return registerLiveOverlay({ el, key: targetKey, format: (x) => String(Math.round(x)) })
  }, [isModulated, onMacro, targetKey])
  if (dense) {
    return (
      <div className="flex min-w-0 items-center gap-1.5">
        {denseLabel(inp)}
        <select
          ref={selRef}
          className={`input h-[18px] min-w-0 flex-1 !py-0 !pl-1.5 !pr-1 !text-[10px] leading-none ${isModulated ? '!border-accent2 !text-accent2' : ''}`}
          value={v}
          onChange={(e) => onChange(inp.name, Number(e.target.value))}
          title={
            isModulated
              ? `${inp.label} : modulated (showing the live selection; picking sets the base)`
              : (inp.hint ?? inp.label)
          }
        >
          {values.map((val, i) => (
            <option key={val} value={val}>
              {labels[i] ?? val}
            </option>
          ))}
        </select>
        {target && <ModButton target={target} bound={bound} label={inp.label} />}
      </div>
    )
  }
  return (
    <div className="flex w-44 min-w-0 flex-col gap-0.5">
      <LabelRow inp={inp} modTargetFor={modTargetFor} />
      <select
        ref={selRef}
        className={`input text-[11px] ${isModulated ? '!border-accent2 !text-accent2' : ''}`}
        value={v}
        onChange={(e) => onChange(inp.name, Number(e.target.value))}
        title={
          isModulated
            ? `${inp.label} : modulated (showing the live selection; picking sets the base)`
            : (inp.hint ?? inp.label)
        }
      >
        {values.map((val, i) => (
          <option key={val} value={val}>
            {labels[i] ?? val}
          </option>
        ))}
      </select>
    </div>
  )
}

// ── long → a compact dropdown for a section header (no label row) ─────
// The switch that turns a whole Finishing section on / off or picks its mode
// (3D stereo, film hold, output shape…) : same live-overlay + M as EnumControl.
export function EnumSwitch({
  inp,
  value,
  onChange,
  modTargetFor
}: {
  inp: IsfInputDesc
  value: Value | undefined
  onChange: (name: string, value: Value) => void
  modTargetFor?: (inputName: string) => ModTarget
}): JSX.Element {
  const def = typeof inp.def === 'number' ? inp.def : 0
  const v = typeof value === 'number' ? value : def
  const values = inp.values ?? []
  const labels = inp.labels ?? values.map(String)
  const target = modTargetFor?.(inp.name)
  const targetKey = target ? modTargetKey(target) : null
  const bound = useBound(targetKey)
  const isModulated = bound.length > 0
  const onMacro = useOnMacro(targetKey)
  const selRef = useRef<HTMLSelectElement | null>(null)
  useEffect(() => {
    const el = selRef.current
    if (!(isModulated || onMacro) || !targetKey || !el) return
    return registerLiveOverlay({ el, key: targetKey, format: (x) => String(Math.round(x)) })
  }, [isModulated, onMacro, targetKey])
  return (
    <span className="flex min-w-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <select
        ref={selRef}
        className={`input h-[18px] max-w-[9rem] !py-0 !pl-1.5 !pr-1 !text-[10px] leading-none ${isModulated ? '!border-accent2 !text-accent2' : ''}`}
        value={v}
        onChange={(e) => onChange(inp.name, Number(e.target.value))}
        title={(inp.hint ?? inp.label) + (isModulated ? ' (modulated : picking sets the base)' : '')}
      >
        {values.map((val, i) => (
          <option key={val} value={val}>
            {labels[i] ?? val}
          </option>
        ))}
      </select>
      {target && <ModButton target={target} bound={bound} label={inp.label} />}
    </span>
  )
}

// ── color : hex helpers ──────────────────────────────────────────────
function toHex(c: number[]): string {
  const h = (x: number): string =>
    Math.round(Math.max(0, Math.min(1, x)) * 255)
      .toString(16)
      .padStart(2, '0')
  return `#${h(c[0])}${h(c[1])}${h(c[2])}`
}

function fromHex(hex: string, alpha: number): number[] {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  return [r, g, b, alpha]
}

// ── color → swatch + alpha, its parts modulatable ───────────────────
// The swatch opens the color picker : its pad (saturation across, brightness
// up) and its slider (the hue). Those parts, and alpha, are modulated like any
// float, in the picker's own space (engine/colorParts.ts) : ONE M beside the
// swatch, the Modulate panel picks the part (ColorPartSwitch). A driven color's
// swatch paints the color it plays (its border in the modulated color), the
// alpha thumb its live alpha.

/** The Finishing stages read their colors' RGB only (FinishingSections' rgbOnly) :
 *  no alpha part there. */
const RGB_ONLY_SHADERS = new Set(['fx-vibe', 'fx-context', 'fx-finalizer'])
const RGB_PARTS: ColorChannel[] = ['h', 's', 'v']

function rgbOnlyTarget(c: CompositionState, t: ModTarget): boolean {
  if (t.kind !== 'fx' || t.scope.kind !== 'master') return false
  const sid = c.master.find((f) => f.id === t.instId)?.shaderId
  return !!sid && RGB_ONLY_SHADERS.has(sid)
}

/** A color control's part targets, the bindings on them and whether anything
 *  drives them (a modulator, or a Meta knob carrying one). */
export function useColorParts(
  base: ModTarget | undefined,
  rgbOnly: boolean
): { targets: ModTarget[]; bound: ModAssignment[]; driven: boolean } {
  const baseKey = base ? modTargetKey(base) : ''
  const targets = useMemo(
    () => (base ? (rgbOnly ? RGB_PARTS : COLOR_PARTS).flatMap((ch) => withPartTarget(base, ch) ?? []) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseKey, rgbOnly]
  )
  const keys = useMemo(() => new Set(targets.map(modTargetKey)), [targets])
  const bound = useStore(
    useShallow((s) => (keys.size ? s.composition.modMatrix.filter((a) => keys.has(modTargetKey(a.target))) : []))
  )
  const knobbed = useStore(
    (s) => keys.size > 0 && s.composition.metaKnobs.some((k) => k.destinations.some((d) => keys.has(modTargetKey(d))))
  )
  return { targets, bound, driven: bound.length > 0 || knobbed }
}

/** The M of a color : one for all its parts. A click opens the Modulate panel on
 *  the part already bound (else the hue), and closes it from any of them; lit
 *  while a part is bound; a right-click clears all of them. */
export function ColorModButton({
  targets,
  bound,
  label
}: {
  targets: ModTarget[]
  bound: ModAssignment[]
  label: string
}): JSX.Element {
  const { onAssign, activeKey } = useContext(AssignContext)
  const keys = targets.map(modTargetKey)
  const open = targets.find((_, i) => keys[i] === activeKey)
  const first = targets.find((_, i) => bound.some((a) => modTargetKey(a.target) === keys[i]))
  const isBound = bound.length > 0
  const mods = [...new Set(bound.map((a) => a.mod + 1))].sort((a, b) => a - b)
  const now = targets
    .map((t, i) => {
      const on = bound.filter((a) => modTargetKey(a.target) === keys[i]).map((a) => `M${a.mod + 1}`)
      const ch = partOf(t)
      return on.length && ch ? `${PART_WORD[ch]} ${on.join(' ')}` : ''
    })
    .filter(Boolean)
    .join(', ')
  function clearAll(): void {
    const st = useStore.getState()
    for (const b of bound) st.removeAssignment(b.id)
    const ks = new Set(keys)
    st.composition.metaKnobs.forEach((k, i) => {
      for (const d of k.destinations) if (ks.has(modTargetKey(d))) useStore.getState().toggleMetaDest(i, d)
    })
  }
  return (
    <button
      onClick={() => onAssign?.(open ?? first ?? targets[0], label)}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation() // (the control's own menu, Persistent, is under it)
        clearAll()
      }}
      className={`shrink-0 rounded px-1 font-mono text-[9px] leading-4 transition-colors ${
        isBound
          ? 'bg-accent/20 text-accent ring-1 ring-accent'
          : open
            ? 'bg-accent2/25 text-accent2 ring-1 ring-accent2'
            : 'bg-panel3/60 text-muted hover:text-text'
      }`}
      title={`Modulate ${label} : its hue (the picker's color slider), saturation and brightness (its pad, across and up)${targets.length > 3 ? ' or alpha' : ''}${now ? ` (now : ${now})` : ''}. Right-click clears all its modulation`}
    >
      M{isBound ? mods.join('·') : ''}
    </button>
  )
}

/** The Modulate panel's part switch, when it modulates a color : hue,
 *  saturation, brightness (and alpha), each lit while something drives it, and
 *  where the picker shows the one open. */
export function ColorPartSwitch({
  target,
  onPick
}: {
  target: ModTarget
  onPick: (t: ModTarget) => void
}): JSX.Element | null {
  const ch = partOf(target)
  const noAlpha = useStore((s) => rgbOnlyTarget(s.composition, target))
  const chs = noAlpha ? RGB_PARTS : COLOR_PARTS
  const lit = useStore(
    useShallow((s) =>
      chs.map((c) => {
        const t = withPartTarget(target, c)
        const k = t ? modTargetKey(t) : ''
        return (
          s.composition.modMatrix.some((a) => modTargetKey(a.target) === k) ||
          s.composition.metaKnobs.some((kn) => kn.destinations.some((d) => modTargetKey(d) === k))
        )
      })
    )
  )
  if (!ch) return null
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <div className="flex min-w-0 gap-0.5">
        {chs.map((c, i) => (
          <button
            key={c}
            onClick={() => {
              const t = withPartTarget(target, c)
              if (t && c !== ch) onPick(t)
            }}
            className={`min-w-0 flex-auto truncate rounded px-1 py-0.5 font-mono text-[9px] transition-colors ${
              lit[i] ? 'bg-accent/20 text-accent' : c === ch ? 'bg-accent2/25 text-accent2' : 'bg-panel3/60 text-muted hover:text-text'
            } ${c === ch ? 'ring-1 ring-accent2' : ''}`}
            title={`${PART_WORD[c]} : ${PART_WHERE[c]}${lit[i] ? ' (modulated)' : ''}`}
          >
            {PART_WORD[c]}
          </button>
        ))}
      </div>
      <span className="truncate font-mono text-[9px] text-muted">{PART_WHERE[ch]}</span>
    </div>
  )
}

/** A readout's text, written into React's own text node (replacing the node
 *  would leave React updating a detached one). */
function setText(el: HTMLElement | null, s: string): void {
  const n = el?.firstChild
  if (n && n.nodeType === 3 && n.nodeValue !== s) n.nodeValue = s
}

function ColorControl({
  inp,
  value,
  onChange,
  modTargetFor,
  dense = false,
  rgbOnly = false
}: {
  inp: IsfInputDesc
  value: Value | undefined
  onChange: (name: string, value: Value) => void
  modTargetFor?: (inputName: string) => ModTarget
  dense?: boolean
  rgbOnly?: boolean
}): JSX.Element {
  const def = Array.isArray(inp.def) ? inp.def : [1, 1, 1, 1]
  const v = Array.isArray(value) && value.length >= 3 ? value : def
  const alpha = v[3] ?? 1
  const base = modTargetFor?.(inp.name)
  const { targets, bound, driven } = useColorParts(base, rgbOnly)
  const colorKey = base ? modTargetKey(base) : null
  const alphaKey = targets[3] ? modTargetKey(targets[3]) : null
  const alphaBound = !!alphaKey && bound.some((a) => modTargetKey(a.target) === alphaKey)
  const swatchRef = useRef<HTMLInputElement | null>(null)
  const hexRef = useRef<HTMLSpanElement | null>(null)
  const alphaRef = useRef<HTMLInputElement | null>(null)
  const alphaTextRef = useRef<HTMLSpanElement | null>(null)
  // the stored color, for the frames nothing plays it and for the picker
  const baseRef = useRef({ hex: toHex(v), alpha })
  baseRef.current = { hex: toHex(v), alpha }

  // A driven color's swatch (and hex, and alpha) shows what it plays, one shared
  // rAF writing the DOM (never React). Not while the picker or the slider has
  // the focus : the picker edits the STORED color (the swatch is set back to it
  // as it opens), the modulation goes on over whatever is picked.
  useEffect(() => {
    const sw = swatchRef.current
    if (!driven || !colorKey || !sw) return
    const paint = (): void => {
      const live = liveColorValues.get(colorKey)
      const hex = live ? toHex(live) : baseRef.current.hex
      const doc = sw.ownerDocument
      if (doc.activeElement !== sw && sw.value !== hex) sw.value = hex
      setText(hexRef.current, hex)
      const a = live ? live[3] : baseRef.current.alpha
      const al = alphaRef.current
      if (al && doc.activeElement !== al && al.value !== String(a)) al.value = String(a)
      setText(alphaTextRef.current, a.toFixed(2))
    }
    const stop = registerLiveOverlay({ paint, view: sw.ownerDocument.defaultView ?? undefined })
    return () => {
      stop()
      sw.value = baseRef.current.hex
      setText(hexRef.current, baseRef.current.hex)
      if (alphaRef.current) alphaRef.current.value = String(baseRef.current.alpha)
      setText(alphaTextRef.current, baseRef.current.alpha.toFixed(2))
    }
  }, [driven, colorKey])

  const toBase = (e: { currentTarget: HTMLInputElement }): void => {
    if (driven) e.currentTarget.value = baseRef.current.hex
  }
  const swatchProps = {
    ref: swatchRef,
    type: 'color',
    value: toHex(v),
    onPointerDown: toBase,
    onFocus: toBase,
    onChange: (e: { target: HTMLInputElement }) => onChange(inp.name, fromHex(e.target.value, alpha))
  }
  const swatchEdge = driven ? 'border-accent2' : 'border-border'
  // the alpha slider grabbed while modulated : from the stored alpha, let go after
  const alphaProps = {
    ref: alphaRef,
    type: 'range',
    min: 0,
    max: 1,
    step: 0.01,
    value: alpha,
    onPointerDown: (e: { currentTarget: HTMLInputElement }) => {
      if (driven) e.currentTarget.value = String(baseRef.current.alpha)
    },
    onPointerUp: (e: { currentTarget: HTMLInputElement }) => {
      if (driven) e.currentTarget.blur()
    },
    onChange: (e: { target: HTMLInputElement }) => onChange(inp.name, [v[0], v[1], v[2], Number(e.target.value)]),
    className: `min-w-0 flex-1 ${alphaBound ? 'accent-accent2' : 'accent-accent'}`
  }
  const mod = targets.length ? <ColorModButton targets={targets} bound={bound} label={inp.label} /> : null
  // (laid out as a float's row : its M in the M column, the hex in the value column)
  if (dense && rgbOnly) {
    return (
      <div className="flex min-w-0 items-center gap-1.5">
        {denseLabel(inp)}
        <input
          {...swatchProps}
          className={`h-4 w-10 shrink-0 cursor-pointer rounded border bg-panel2 ${swatchEdge}`}
          title={`${inp.label} : ${toHex(v)} : click to pick`}
        />
        <div className="min-w-0 flex-1" />
        {mod}
        <span ref={hexRef} className="w-12 shrink-0 text-right font-mono text-[10px] text-muted">{toHex(v)}</span>
      </div>
    )
  }
  if (dense) {
    return (
      <div className="flex min-w-0 items-center gap-1.5">
        {denseLabel(inp)}
        <input
          {...swatchProps}
          className={`h-4 w-8 shrink-0 cursor-pointer rounded border bg-panel2 ${swatchEdge}`}
          title={`${inp.label} : RGB`}
        />
        <input {...alphaProps} title={`${inp.label} : alpha ${alpha.toFixed(2)}`} />
        {mod}
        <span ref={alphaTextRef} className="w-12 shrink-0 text-right font-mono text-[10px] text-muted">{alpha.toFixed(2)}</span>
      </div>
    )
  }
  return (
    <div className="flex w-44 min-w-0 flex-col gap-0.5">
      <div className="flex min-w-0 items-center justify-between gap-2">
        {labelEl(inp)}
        {mod}
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <input
          {...swatchProps}
          // (20 px, not 24 : with its M the label line grew 4, the cell stays a float's height)
          className={`h-5 w-9 shrink-0 cursor-pointer rounded border bg-panel2 ${swatchEdge}`}
          title={`${inp.label} : RGB`}
        />
        <input {...alphaProps} title="Alpha" />
      </div>
    </div>
  )
}

// ── point2D → XY pad ─────────────────────────────────────────────────
export function XYControl({
  inp,
  value,
  onChange
}: {
  inp: IsfInputDesc
  value: Value | undefined
  onChange: (name: string, value: Value) => void
}): JSX.Element {
  const min = Array.isArray(inp.min) ? inp.min : [0, 0]
  const max = Array.isArray(inp.max) ? inp.max : [1, 1]
  const def = Array.isArray(inp.def) ? inp.def : [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2]
  const v = Array.isArray(value) && value.length >= 2 ? value : def
  const nx = (v[0] - min[0]) / (max[0] - min[0] || 1)
  const ny = (v[1] - min[1]) / (max[1] - min[1] || 1)
  const padRef = useRef<HTMLDivElement | null>(null)
  const dragging = useRef(false)

  function setFromPointer(e: ReactPointerEvent): void {
    const el = padRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const px = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
    // Screen y grows downward; ISF point space grows upward.
    const py = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height))
    onChange(inp.name, [min[0] + px * (max[0] - min[0]), min[1] + py * (max[1] - min[1])])
  }

  return (
    <div className="flex flex-col gap-0.5">
      {labelEl(inp)}
      <div
        ref={padRef}
        className="relative h-20 w-20 cursor-crosshair rounded border border-border bg-panel2"
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          dragging.current = true
          ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
          setFromPointer(e)
        }}
        onPointerMove={(e) => {
          if (dragging.current) setFromPointer(e)
        }}
        onPointerUp={() => {
          dragging.current = false
        }}
        onPointerCancel={() => {
          dragging.current = false
        }}
        onDoubleClick={() => onChange(inp.name, def)}
        title={`${inp.label} : drag · double-click to reset`}
      >
        <div
          className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-accent"
          style={{ left: `${nx * 100}%`, bottom: `${ny * 100}%` }}
        />
      </div>
    </div>
  )
}
