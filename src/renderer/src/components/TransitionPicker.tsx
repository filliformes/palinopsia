// The scene transition picker (shared/transition.ts), beside the Morph time in
// the Transport : the button names the kind; a click opens the kinds, the
// angle / soft / rough / inward / pattern controls and the ready-made ones.
// The same panel serves a scene's own transition (the scene chip's right-click),
// with "follow the global one" on top. Every control is MIDI-learnable on the
// global one (transport:transition…), and OSC reaches it (/opsia/transition…).

import { useRef, useState } from 'react'
import { useStore } from '../store'
import {
  TRANSITION_KINDS, TRANSITION_LABEL, TRANSITION_HINT, TRANSITION_PATTERNS, TRANSITION_PRESETS,
  transitionUsesAngle, transitionUsesInward, describeTransition, sameTransition, sanitizeTransition, type Transition
} from '@shared/transition'
import { ContextMenu, type MenuItem } from './ContextMenu'
import { MidiLearnOverlay } from './MidiLearnOverlay'
import { TBTN, TBTN_IDLE_ON, TBTN_LIT } from './buttonStyles'

/** The controls of one transition (the global one, or a scene's). `learn` :
 *  the MIDI Learn overlays (the global one only). */
export function TransitionControls({
  t,
  onChange,
  learn,
  extra
}: {
  t: Transition
  onChange: (patch: Partial<Transition>) => void
  learn?: boolean
  extra?: JSX.Element
}): JSX.Element {
  const angleOn = transitionUsesAngle(t.kind)
  const inwardOn = transitionUsesInward(t.kind)
  const shaped = t.kind !== 'dissolve'
  const row = 'relative flex items-center gap-2 text-[10.5px]'
  const lab = 'w-12 shrink-0 font-mono text-[10px] text-muted'
  return (
    <div className="flex w-[17rem] flex-col gap-1.5 px-2 pb-1 pt-1.5" onPointerDown={(e) => e.stopPropagation()}>
      <div className="relative grid grid-cols-3 gap-1">
        {learn && <MidiLearnOverlay id="transport:transition" />}
        {TRANSITION_KINDS.map((k) => (
          <button
            key={k}
            onClick={() => onChange({ kind: k })}
            title={TRANSITION_HINT[k]}
            className={`rounded border px-1.5 py-0.5 text-[10.5px] ${t.kind === k ? 'border-accent bg-accent/20 text-accent' : 'border-border bg-panel2 text-text hover:border-accent/50'}`}
          >
            {TRANSITION_LABEL[k]}
          </button>
        ))}
      </div>
      <div className={`${row} ${angleOn ? '' : 'opacity-40'}`} title="The way it travels : 0° to the right, 90° up, -90° down. On the dome : where round the zenith it starts (the far side of the travel). Double-click : down">
        {learn && <MidiLearnOverlay id="transport:transAngle" />}
        <span className={lab}>angle</span>
        <input type="range" min={-180} max={180} step={1} value={t.angle} disabled={!angleOn}
          onChange={(e) => onChange({ angle: Number(e.target.value) })} onDoubleClick={() => onChange({ angle: -90 })}
          className="min-w-0 flex-1 accent-accent" />
        <span className="w-9 shrink-0 text-right font-mono text-[9.5px] text-muted">{Math.round(t.angle)}°</span>
      </div>
      <div className={`${row} ${shaped ? '' : 'opacity-40'}`} title="How wide the edge is (double-click : half)">
        {learn && <MidiLearnOverlay id="transport:transSoft" />}
        <span className={lab}>soft</span>
        <input type="range" min={0} max={1} step={0.01} value={t.soft} disabled={!shaped}
          onChange={(e) => onChange({ soft: Number(e.target.value) })} onDoubleClick={() => onChange({ soft: 0.5 })}
          className="min-w-0 flex-1 accent-accent" />
        <span className="w-9 shrink-0 text-right font-mono text-[9.5px] text-muted">{t.soft.toFixed(2)}</span>
      </div>
      <div className={`${row} ${shaped ? '' : 'opacity-40'}`} title="How torn and grainy the edge is : 0 a clean soft line (double-click : 0.4)">
        {learn && <MidiLearnOverlay id="transport:transRough" />}
        <span className={lab}>rough</span>
        <input type="range" min={0} max={1} step={0.01} value={t.rough} disabled={!shaped}
          onChange={(e) => onChange({ rough: Number(e.target.value) })} onDoubleClick={() => onChange({ rough: 0.4 })}
          className="min-w-0 flex-1 accent-accent" />
        <span className="w-9 shrink-0 text-right font-mono text-[9.5px] text-muted">{t.rough.toFixed(2)}</span>
      </div>
      <div className="flex items-center gap-2 text-[10.5px]">
        <label className={`flex items-center gap-1 ${inwardOn ? '' : 'opacity-40'}`} title="Iris, zoom, pattern, and scan on the dome : from the rim in, instead of from the middle out">
          <input type="checkbox" checked={t.inward} disabled={!inwardOn} onChange={(e) => onChange({ inward: e.target.checked })} />
          inward
        </label>
        <span className={`ml-auto font-mono text-[10px] text-muted ${t.kind === 'pattern' ? '' : 'opacity-40'}`}>pattern</span>
        <select
          className="input select-compact"
          style={{ fontSize: 10.5 }}
          value={t.pattern}
          disabled={t.kind !== 'pattern'}
          onChange={(e) => onChange({ pattern: e.target.value as Transition['pattern'] })}
          title="The figure the pattern transition comes through"
        >
          {TRANSITION_PATTERNS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </div>
      {extra}
      <div className="font-mono text-[9.5px] leading-snug text-muted">
        {shaped
          ? 'Over the Morph time : the picture on screen is kept, the new scene starts at once and takes over through the shape.'
          : TRANSITION_HINT.dissolve + '.'}
      </div>
    </div>
  )
}

/** The ready-made transitions as menu rows (the one in use marked). */
export function transitionPresetItems(cur: Transition | undefined, pick: (t: Transition) => void): MenuItem[] {
  return [
    { label: 'Ready-made', heading: true },
    ...TRANSITION_PRESETS.map((p) => ({
      label: `${sameTransition(cur, p.t) ? '● ' : ''}${p.name}`,
      title: describeTransition(p.t),
      onClick: () => pick({ ...p.t }),
      keepOpen: true
    }))
  ]
}

/** The Transport's transition button (beside MORPH). */
export function TransitionButton(): JSX.Element {
  const t = useStore((s) => s.transition)
  const setTransition = useStore((s) => s.setTransition)
  const themes = useStore((s) => s.themeTransitions)
  const setThemes = useStore((s) => s.setThemeTransitions)
  const ref = useRef<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState<{ x: number; y: number } | null>(null)
  const shaped = t.kind !== 'dissolve'
  return (
    <div className="relative flex shrink-0 items-center">
      <MidiLearnOverlay id="transport:transition" />
      <button
        ref={ref}
        onClick={(e) => setOpen(open ? null : { x: e.clientX, y: e.clientY })}
        className={`${TBTN} !px-1.5 !py-0.5 font-mono !text-[10px] ${shaped ? TBTN_LIT : TBTN_IDLE_ON}`}
        title={`Scene transition : ${describeTransition(t)}. How a scene recall, the sequencer, New, Generate and a session opened hand the picture over, over the Morph time (a scene can have its own : right-click its chip). Click to choose`}
      >
        {TRANSITION_LABEL[t.kind]}
      </button>
      {open && (
        <ContextMenu
          x={open.x}
          y={open.y}
          anchor={ref.current}
          header={<span className="px-2 font-mono text-[10px] text-muted">scene transition</span>}
          body={
            <TransitionControls
              t={t}
              onChange={setTransition}
              learn
              extra={
                <label className="flex items-center gap-1 text-[10.5px]" title="Generate hands over through the theme's own transition when it names one (off : this one)">
                  <input type="checkbox" checked={themes} onChange={(e) => setThemes(e.target.checked)} />
                  Generate : themes choose
                </label>
              }
            />
          }
          items={transitionPresetItems(t, (p) => setTransition(p))}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}

/** A scene's own transition (the scene chip's right-click → Transition…) :
 *  "follow the global one" or a transition of its own, for that scene's recall
 *  (and the sequencer's steps onto it). */
export function SceneTransitionMenu({ x, y, sceneId, onClose }: { x: number; y: number; sceneId: string; onClose: () => void }): JSX.Element | null {
  const scene = useStore((s) => s.scenes.find((sc) => sc.id === sceneId))
  const global = useStore((s) => s.transition)
  const setSceneTransition = useStore((s) => s.setSceneTransition)
  if (!scene) return null
  const own = sanitizeTransition(scene.transition)
  const shown = own ?? global
  return (
    <ContextMenu
      x={x}
      y={y}
      header={<span className="px-2 font-mono text-[10px] text-muted">{scene.name} : transition</span>}
      body={
        <TransitionControls
          t={shown}
          onChange={(patch) => setSceneTransition(sceneId, { ...shown, ...patch })}
          extra={
            <label className="flex items-center gap-1 text-[10.5px]" title="This scene hands over through the Transport's transition (unticked : through its own, set here)">
              <input type="checkbox" checked={!own} onChange={(e) => setSceneTransition(sceneId, e.target.checked ? null : { ...global })} />
              follow the global one ({describeTransition(global)})
            </label>
          }
        />
      }
      items={transitionPresetItems(own, (p) => setSceneTransition(sceneId, p))}
      onClose={onClose}
    />
  )
}

/** The scene menu's row naming a scene's transition. */
export function sceneTransitionLabel(raw: unknown): string {
  const t = sanitizeTransition(raw)
  return t ? `Transition : ${describeTransition(t)}…` : 'Transition : the global one…'
}
