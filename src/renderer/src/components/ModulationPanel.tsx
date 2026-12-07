// Modulation panel (brief §10.4): the 8-modulator bank + the capped
// mod-matrix. Each card: type, clock (free Hz / BPM division), the active
// type's key parameters, output curve, and a live meter. The meters are
// painted by ONE rAF loop writing DOM styles directly from modEngine.values :
// modulation never re-renders React at 60 Hz.

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { CompositionState, ModTarget } from '@shared/types'
import type { ArpMode, AudioFeature, BodyFeature, ControlInputConfig, LfoShape, ModulatorConfig, ModulatorType, MotionShape, PhysicsMotion, StepCond, StepsConfig, TakeoverConfig, VisionFeature } from '@shared/types'
import { BODY_FEATURE_GROUPS, FX_OPACITY_INPUT, MAX_MOD_ASSIGNMENTS, MOTION_SHAPES } from '@shared/types'
import { fxUnitDesc } from '../fxUnit'
import { DEFAULT_CONTROLLER, DEFAULT_TAKEOVER, DIVISIONS, modEngine } from '../engine/modulation'
import { MidiLearnOverlay } from './MidiLearnOverlay'
import { learnFromMesh, meshName, useDataflouStatus, useMeshLearning } from '../dataflou'
import { describeBinding } from '../midi'
import { CLUTCH_AT_DEFAULT, CLUTCH_BAND } from '../engine/bodyClutch'
import { condLabel, parseStepCond, randomStepPattern, STEP_MAX, STEP_PROBS, stepLength, stepsOf, SWING_MAX, SWING_MIN, type ParsedCond } from '../engine/stepSeq'
import { ContextMenu, type MenuItem } from './ContextMenu'
import { ownerWindow } from './ownerWindow'
import { commitNow, runSilently } from '../undo'
import { shapeActive } from '../engine/modShape'
import { DOME_MOD_RANGE } from '@shared/dome'
import { OUTX_MOD_RANGE } from '@shared/outXform'
import { LIGHT_MOD_RANGE } from '@shared/lights'
import { CX_MOD_RANGE, findSlice } from '@shared/complexOut'
import { auLabel } from '@shared/auMod'
import { AUDIO_BANDS, AUDIO_FEATURES, AUDIO_HZ_MAX, audioBus } from '../engine/audioIn'
import { setHzFocus } from './AudioMonitor'
import { VISION_FEATURES } from '../engine/visionIn'
import { SHADER_BY_ID } from '../shaders/isf'
import { modTargetKey, useStore } from '../store'
import { partOf } from '../modKey'
import { PART_WORD } from '../engine/colorParts'
import { useShallow } from 'zustand/react/shallow'
import type { ClipAudioSrc, EnvTrigger } from '@shared/types'
import { ENV_TRIGGER_DEFAULT, ENV_TRIGGER_FEATURES, TRIG_HOLD_MAX, TRIG_HOLD_MIN, takesTrigger, triggerActive } from '../engine/envTrigger'
import { BoundedNumberInput } from './BoundedNumberInput'
import { modulatorBlurb } from '../shaders/isf/sourceBlurbs'
import { usePin } from './Pin'
import { modPin, PIN_WORDS } from '../persist'
import { layerRackOf } from '../layerRack'
import { fireLabel } from '../fireKeys'

// The type menu, in families (a new type goes in the one it belongs to) :
// shapes in time, patterns on a clock, chance, gestures with a body of their
// own, and what follows the room (the sound, the picture, the performer).
const MOD_GROUPS: Array<{ label: string; title: string; types: ModulatorType[] }> = [
  { label: 'waves', title: 'Shapes in time : a repeating wave, a one-shot sweep, an envelope, the hours of the show', types: ['lfo', 'ramp', 'adsr', 'age'] },
  { label: 'rhythms', title: 'Patterns on a clock : a walk of levels, a drawn step sequence, euclidean pulses, a mutating loop, cells', types: ['arp', 'steps', 'euclid', 'turing', 'cellular'] },
  { label: 'random', title: 'Chance : random values, sample and hold, a glide, chaos', types: ['random', 'sh', 'slew', 'chaos'] },
  { label: 'gestures', title: 'Movement with a life of its own : drifting, traced, physical', types: ['organic', 'motion', 'physics'] },
  { label: 'listening', title: 'Follows the room : the sound, the picture, your body, a quality held steady', types: ['audio', 'vision', 'body', 'homeostat'] },
  { label: 'played', title: 'A control in your hands : a MIDI or OSC fader, knob or pad (any other type can also be taken over by one : its ✋)', types: ['controller'] }
]
const CELL_RULES = [30, 90, 110, 150]
const LFO_SHAPES: LfoShape[] = ['sine', 'triangle', 'square', 'sawtooth', 'rndStep', 'rndSmooth', 'spastic']
const ARP_MODES: ArpMode[] = ['up', 'down', 'upDown', 'random', 'drunk']
const PHYSICS_MOTIONS: PhysicsMotion[] = ['bounce', 'spring', 'riser']

// One explanation, shown wherever SLIP appears.
const SLIP_HELP =
  "SLIP : how far this modulator strays from its own pulse. The clock keeps ticking, but some " +
  "ticks simply do not fire, so events stay ON the beat while becoming impossible to " +
  "anticipate. That is what makes it read as a cross-rhythm rather than as sloppiness, and " +
  "why it still works when the clock is BPM-synced. 0 = dead regular; 0.5 is roughly the " +
  "feel of Spastic; high = long, uneven holds. Every modulator slips on its own clock."

export function ModulationPanel(): JSX.Element {
  const modulators = useStore((s) => s.composition.modulators)
  const collapsed = useStore((s) => !!s.collapsed['modulation'])
  const toggleSection = useStore((s) => s.toggleSection)
  const modBypass = useStore((s) => s.modBypass)
  const toggleModBypass = useStore((s) => s.toggleModBypass)
  const used = useStore((s) => s.composition.modMatrix.length)
  return (
    <div className="flex min-w-0 flex-col gap-2 border-t border-border bg-panel px-3 py-1.5">
      <div className="flex items-center gap-3">
        <button
          onClick={() => toggleSection('modulation')}
          className="flex shrink-0 items-center gap-1.5"
          title={collapsed ? 'Expand modulation' : 'Collapse modulation'}
        >
          <span
            className={`font-mono text-[9px] text-muted transition-transform ${collapsed ? '' : 'rotate-90'}`}
          >
            ▶
          </span>
          {/* the bindings in use under the name, so the bindings themselves
              start at the left edge of the row, like the other live sections */}
          <span className="flex flex-col items-start leading-none">
            <span className="font-mono text-[10px] uppercase tracking-wide text-muted">
              Modulation
            </span>
            <span
              className={`mt-0.5 font-mono text-[9px] ${used >= MAX_MOD_ASSIGNMENTS ? 'text-danger' : 'text-muted/80'}`}
              title={`${used} of the ${MAX_MOD_ASSIGNMENTS} modulation bindings in use`}
            >
              {used}/{MAX_MOD_ASSIGNMENTS}
            </span>
          </span>
        </button>
        <MatrixSummary />
        {/* Right end of the title row : ACTIVE, one click freezes every
            modulator so all sliders revert to their base (a live "hold
            everything still"), then MACRO, the Macro knobs row shown or not. */}
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <button
            onClick={toggleModBypass}
            className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide transition-colors ${
              modBypass
                ? 'bg-danger/20 text-danger ring-1 ring-danger'
                : 'bg-panel3/60 text-muted hover:text-accent'
            }`}
            title={
              modBypass
                ? 'Modulation muted : every modulator output is frozen and all controls sit at their base values. Click to resume modulation.'
                : 'Mute all modulation : freeze every modulator in one click (controls revert to their base values).'
            }
          >
            {modBypass ? '⊘ muted' : 'active'}
          </button>
          <MacroToggle />
        </div>
      </div>
      {!collapsed && (
        // Eight equal columns across the full width : every card the same
        // size, so the section's shape never changes as types are swapped.
        <div className="grid min-w-0 grid-cols-8 gap-2 pb-1">
          {modulators.map((_, i) => (
            <ModCard key={i} index={i} />
          ))}
        </div>
      )}
    </div>
  )
}

// What moves the Macro knobs on its own : knobs a modulator drives (while
// modulation is live), knobs on a MIDI CC or a learned OSC control, pads that
// fire a knob action and Body rules that do. /opsia OSC and dataflou are not
// counted (nothing to read ahead).
function macroDrivers(s: ReturnType<typeof useStore.getState>): { mod: number; cc: number; pads: number; rules: number } {
  const isKnobAction = (id: string): boolean => id.startsWith('act:meta:') || id === 'rand:meta'
  const modKnobs = new Set<number>()
  if (!s.modBypass) for (const a of s.composition.modMatrix) if (a.target.kind === 'meta' && !a.muted) modKnobs.add(a.target.knob)
  const body = s.bodyControl
  return {
    mod: modKnobs.size,
    cc: s.composition.metaKnobs.filter((k, i) => k.midiCc || s.oscMap[`meta:${i}`] || s.sessionOscMap[`meta:${i}`]).length,
    pads: [s.midiMap, s.sessionMidiMap, s.oscMap, s.sessionOscMap].reduce((n, m) => n + Object.keys(m).filter(isKnobAction).length, 0),
    rules: body.enabled ? body.rules.filter((r) => r.enabled && isKnobAction(r.action)).length : 0
  }
}

// MACRO : shows or hides the Macro knobs row under this one (per machine, off
// by default : most of the time it is not played). Hidden, the knobs keep
// playing; a small dot says something moves them, so nothing moves unseen.
function MacroToggle(): JSX.Element {
  const shown = useStore((s) => s.macroBar)
  const setMacroBar = useStore((s) => s.setMacroBar)
  const d = useStore(useShallow(macroDrivers))
  const why = [
    d.mod && `${d.mod} knob${d.mod > 1 ? 's' : ''} on a modulator`,
    d.cc && `${d.cc} on a MIDI CC or an OSC control`,
    d.pads && `${d.pads} pad${d.pads > 1 ? 's' : ''} (MIDI or OSC)`,
    d.rules && `${d.rules} Body rule${d.rules > 1 ? 's' : ''}`
  ].filter(Boolean)
  const live = !shown && why.length > 0
  return (
    <button
      onClick={() => setMacroBar(!shown)}
      className={`relative shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide transition-colors ${
        shown
          ? 'bg-accent/20 text-accent ring-1 ring-accent'
          : 'bg-panel3/60 text-muted hover:text-accent'
      }`}
      title={
        shown
          ? 'Macro knobs shown : click to hide the row (the knobs keep playing).'
          : `Show the Macro knobs : the row of 16 knobs under this one. Hidden, they keep playing${
              live ? ` (${why.join(', ')})` : ''
            }.`
      }
    >
      macro
      {live && (
        <span className="pointer-events-none absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-accent2" />
      )}
    </button>
  )
}

// ── One modulator card ────────────────────────────────────────────────
function ModCard({ index }: { index: number }): JSX.Element {
  const m = useStore((s) => s.composition.modulators[index])
  const update = useStore((s) => s.updateModulator)
  // How many matrix targets this modulator drives : a glance at what's wired.
  const drives = useStore((s) => s.composition.modMatrix.filter((a) => a.mod === index).length)
  // the card persistent (right-click) : its configuration rides every scene,
  // dice and Generate; a gold border, a gold name
  const pin = usePin(modPin(index), `M${index + 1}`, PIN_WORDS.mod)
  // the card's other side : its takeover (✋), in the same silhouette
  const [takeView, setTakeView] = useState(false)
  const takeSide = takeView && m.type !== 'controller'
  // an envelope's other side : what fires it (↯), in the same silhouette
  const [trigView, setTrigView] = useState(false)
  const trigSide = trigView && !takeSide && takesTrigger(m.type)

  return (
    // Fixed height + min-w-0 so all eight cards are identical regardless of
    // type : the section keeps one silhouette as types are swapped. Sized for
    // the tallest type (euclid : 4 param rows + the BPM division select); the
    // params region below scrolls as a safety net so nothing ever crosses the
    // border even at large UI zoom.
    <div
      className={`flex h-40 min-w-0 flex-col gap-1 rounded border p-1.5 transition-colors ${
        m.enabled ? 'border-accent/60 bg-panel2' : 'border-border bg-panel2/40'
      }`}
      style={pin.pinned ? { borderColor: 'rgb(var(--c-pin) / 0.8)' } : undefined}
      onContextMenu={pin.onContextMenu}
    >
      {pin.menu}
      <div className="flex shrink-0 items-center gap-1">
        <button
          onClick={() => update(index, { enabled: !m.enabled })}
          className={`h-2.5 w-2.5 shrink-0 rounded-full transition-colors ${
            m.enabled ? 'bg-accent' : 'bg-panel3'
          }`}
          title={m.enabled ? 'On : click to disable' : 'Off : click to enable'}
        />
        <span
          className="font-mono text-[10px]"
          style={{ color: pin.pinned ? 'rgb(var(--c-pin))' : 'rgb(var(--c-muted))' }}
          title={pin.pinned ? 'Persistent : no scene, dice or Generate changes this modulator (right-click to unpin)' : 'Right-click : make this modulator persistent'}
        >
          M{index + 1}
        </span>
        {drives > 0 && (
          <span
            className="shrink-0 font-mono text-[9px] leading-4 text-accent"
            title={`Drives ${drives} parameter${drives === 1 ? '' : 's'} in the matrix`}
          >
            →{drives}
          </span>
        )}
        {m.fromWorld && (
          <span
            className="shrink-0 font-mono text-[9px] text-accent2"
            title="Installed by the World's audio routing : set it in the World editor (W). Randomize leaves it alone. Change it or its bindings here and it becomes yours."
          >
            ⊛
          </span>
        )}
        <select
          className="input select-compact min-w-0 flex-1 text-[10px]"
          value={m.type}
          onChange={(e) => update(index, { type: e.target.value as ModulatorType })}
          title={
            modulatorBlurb(m.type) ??
            'The modulator type : what kind of moving signal this slot produces. Bind it to parameters with their M button.'
          }
        >
          {MOD_GROUPS.map((g) => (
            <optgroup key={g.label} label={g.label} title={g.title}>
              {g.types.map((t) => (
                <option key={t} value={t} title={modulatorBlurb(t)}>
                  {t}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {m.type !== 'controller' && <TakeButton index={index} open={takeSide} onToggle={() => { setTakeView(!takeView); setTrigView(false) }} />}
        {takesTrigger(m.type) && (
          <TrigButton index={index} open={trigSide} active={triggerActive(m.trigger, m.type)}
            onToggle={() => { setTrigView(!trigSide); setTakeView(false) }} />
        )}
        <button
          onClick={() => modEngine.retrigger(index)}
          className="shrink-0 rounded bg-panel3/60 px-1 font-mono text-[9px] text-muted hover:text-accent"
          title="Retrigger : re-sync this modulator to NOW. A running LFO / Euclid / Turing / Cellular / arp snaps back to the start of its cycle (line it up on a downbeat), Steps back to step 1 of a new run (a BPM-synced Steps card with Ableton Link enabled stays on the shared count, so its first pass starts at its next step 1), and Ramp / ADSR / Riser restart from zero (an envelope can also fire on its own from the sound or another modulator : its ↯). Modulators that run on their own clock (Random / S&H / Slew / Chaos) or follow a signal (Audio / Vision) don't move."
        >
          ⟳
        </button>
      </div>

      {/* live meter */}
      <Meter index={index} />

      {/* clock : everything except ramp/adsr/audio is clock-driven
          (audio is driven by the signal itself) */}
      {!takeSide && m.type !== 'ramp' && m.type !== 'adsr' && m.type !== 'age' && m.type !== 'audio' && m.type !== 'vision' && m.type !== 'body' && m.type !== 'homeostat' && m.type !== 'controller' && (
        <div className="flex min-w-0 shrink-0 items-center gap-1">
          <button
            onClick={() => update(index, { sync: m.sync === 'bpm' ? 'free' : 'bpm' })}
            className={`shrink-0 rounded px-1 py-0.5 font-mono text-[9px] ${
              m.sync === 'bpm' ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'
            }`}
            title="Clock: free Hz or BPM-synced division"
          >
            {m.sync === 'bpm' ? 'BPM' : 'HZ'}
          </button>
          {m.sync === 'bpm' ? (
            <select
              className="input select-compact min-w-0 flex-1 text-[10px]"
              value={m.divisionIdx}
              onChange={(e) => update(index, { divisionIdx: Number(e.target.value) })}
              title="Note division : the modulator's rate as a fraction of the beat (locked to BPM)."
            >
              {DIVISIONS.map((d, i) => (
                <option key={d.label} value={i}>
                  {d.label}
                </option>
              ))}
            </select>
          ) : (
            <>
              <input
                type="range"
                min={-2}
                max={1.699}
                step={0.01}
                value={Math.log10(Math.max(0.01, m.rateHz))}
                onChange={(e) => update(index, { rateHz: Math.pow(10, Number(e.target.value)) })}
                className="min-w-0 flex-1 accent-accent"
                title={`Rate: ${m.rateHz.toFixed(2)} Hz (log)`}
              />
              <BoundedNumberInput
                value={m.rateHz}
                min={0.01}
                max={50}
                maxFrac={2}
                onChange={(v) => update(index, { rateHz: v })}
                className="input shrink-0 px-0.5 py-0.5 text-right text-[9px]"
              />
            </>
          )}
          {/* Slew's target-pick mode rides the rate line to save a row. */}
          {m.type === 'slew' && (
            <button
              onClick={() => update(index, { slew: { ...m.slew, randomTarget: !m.slew.randomTarget } })}
              className={`shrink-0 rounded px-1 py-0.5 font-mono text-[9px] ${
                m.slew.randomTarget
                  ? 'bg-accent/20 text-accent ring-1 ring-accent'
                  : 'bg-panel3/60 text-muted'
              }`}
              title="Random target : slew toward a fresh random value each step (vs. alternating)"
            >
              RND
            </button>
          )}
          {/* S&H's smooth flag rides the rate line too, for the same reason. */}
          {m.type === 'sh' && (
            <button
              onClick={() => update(index, { sh: { ...m.sh, smooth: !m.sh.smooth } })}
              className={`shrink-0 rounded px-1 py-0.5 font-mono text-[9px] ${
                m.sh.smooth
                  ? 'bg-accent/20 text-accent ring-1 ring-accent'
                  : 'bg-panel3/60 text-muted'
              }`}
              title="Smooth : glide between held samples instead of stepping"
            >
              SMTH
            </button>
          )}
          {/* Steps' FILL rides the rate line too : the card's one performance button. */}
          {m.type === 'steps' && <FillButton index={index} />}
        </div>
      )}

      {/* type-specific params (output shaping lives on the Macro knobs, not
          here : modulators emit their raw signal). Bounded + scrollable so a
          param-heavy type (euclid) can never spill past the card border. */}
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
        {takeSide ? <InputRows index={index} which="take" /> : trigSide ? <TriggerRows index={index} /> : <TypeParams index={index} />}
      </div>
    </div>
  )
}

function TypeParams({ index }: { index: number }): JSX.Element | null {
  const m = useStore((s) => s.composition.modulators[index])
  const update = useStore((s) => s.updateModulator)

  switch (m.type) {
    case 'lfo':
      return (
        <>
          <Row label="SHAPE">
            <select
              className="input select-compact min-w-0 flex-1 text-[10px]"
              value={m.shape}
              title="LFO waveform : the shape of the repeating wave."
              onChange={(e) => update(index, { shape: e.target.value as LfoShape })}
            >
              {LFO_SHAPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Row>
          {(m.shape === 'rndStep' || m.shape === 'rndSmooth') && (
            <SliderRow label="SLIP" value={m.slip ?? 0} min={0} max={1}
              title={SLIP_HELP}
              onChange={(v) => update(index, { slip: v })} />
          )}
          {m.shape === 'spastic' && (
            <Row label="THROW">
              <select
                className="input select-compact min-w-0 flex-1 text-[10px]"
                value={m.spasticMode ?? 'binary'}
                title="What Spastic throws each cycle : binary snaps between the two extremes; float lands anywhere in between."
                onChange={(e) =>
                  update(index, { spasticMode: e.target.value as 'binary' | 'float' })
                }
              >
                <option value="binary">binary</option>
                <option value="float">float</option>
              </select>
            </Row>
          )}
          {m.shape === 'spastic' && <SpasticHoldRow index={index} />}
        </>
      )
    case 'ramp':
      return (
        <>
          <SliderRow label="MS" value={m.ramp.rampMs} min={50} max={120000} log integer
            title="Ramp time : how long the sweep takes, in milliseconds (log track)."

            onChange={(v) => update(index, { ramp: { ...m.ramp, rampMs: v } })} />
          <SliderRow label="CURVE%" value={m.ramp.curvePct} min={-100} max={100} step={1} integer
            title="Ramp shape : negative eases in, positive eases out, 0 is linear."

            onChange={(v) => update(index, { ramp: { ...m.ramp, curvePct: v } })} />
          <Row label="MODE">
            <select
              className="input select-compact min-w-0 flex-1 text-[10px]"
              value={m.ramp.mode}
              title="Ramp direction : normal (rise once), inverted (fall once), or loop (repeat)."
              onChange={(e) =>
                update(index, { ramp: { ...m.ramp, mode: e.target.value as 'normal' | 'inverted' | 'loop' } })
              }
            >
              <option value="loop">loop</option>
              <option value="normal">one-shot</option>
              <option value="inverted">inverted</option>
            </select>
          </Row>
        </>
      )
    case 'age':
      return (
        <>
          <SliderRow label="HOURS" value={m.age.hours} min={0.05} max={72} log step={0.05}
            title="Age clock : how many hours of the show it takes to go from 0 to 1 (log track). It starts when the app starts, and again on ⟳."
            onChange={(v) => update(index, { age: { ...m.age, hours: Math.round(v * 100) / 100 } })} />
          <Row label="THEN">
            <select
              className="input select-compact min-w-0 flex-1 text-[10px]"
              value={m.age.end}
              title="After the hours : hold at 1, start again from 0, or come back down and up again."
              onChange={(e) => update(index, { age: { ...m.age, end: e.target.value as 'hold' | 'loop' | 'bounce' } })}
            >
              <option value="hold">hold</option>
              <option value="loop">again</option>
              <option value="bounce">back down</option>
            </select>
          </Row>
          <Row label="IDLE">
            <button
              onClick={() => update(index, { age: { ...m.age, idle: !m.age.idle } })}
              className={`min-w-0 flex-1 rounded px-1 py-0.5 text-left font-mono text-[9px] ${m.age.idle ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
              title="On : an installation's idle return (Output page, Installation mode : nobody seen for a while) starts this clock again from 0. Off : it keeps counting the whole show."
            >
              {m.age.idle ? 'starts again on idle' : 'counts the whole show'}
            </button>
          </Row>
        </>
      )
    case 'adsr':
      // a/d/s/r are little duration sliders (2×2); SUS level + LOOP share a row.
      return (
        <>
          {/* Tighter than the card's own gap-1 : four rows plus SUS have to
              live inside the fixed h-36 silhouette. */}
          <div className="flex min-w-0 flex-col gap-0.5">
            <MiniSlider label="A" name="Attack time" value={m.adsr.attackMs} min={0} max={30000}
              onChange={(v) => update(index, { adsr: { ...m.adsr, attackMs: v } })} />
            <MiniSlider label="D" name="Decay time" value={m.adsr.decayMs} min={0} max={30000}
              onChange={(v) => update(index, { adsr: { ...m.adsr, decayMs: v } })} />
            <MiniSlider label="S" name="Sustain time" value={m.adsr.sustainMs} min={0} max={60000}
              onChange={(v) => update(index, { adsr: { ...m.adsr, sustainMs: v } })} />
            <MiniSlider label="R" name="Release time" value={m.adsr.releaseMs} min={0} max={30000}
              onChange={(v) => update(index, { adsr: { ...m.adsr, releaseMs: v } })} />
          </div>
          <div className="flex min-w-0 items-center gap-1" title="Sustain level : the height the envelope holds at, not a duration.">
            <span
              className="w-10 shrink-0 cursor-help font-mono text-[9px] text-muted underline decoration-dotted underline-offset-2"
              title="Sustain level : the height the envelope holds at, not a duration."
            >
              SUS
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={m.adsr.sustainLevel}
              onChange={(e) => update(index, { adsr: { ...m.adsr, sustainLevel: Number(e.target.value) } })}
              className="min-w-0 flex-1 accent-accent"
              title={'Sustain level : the height the envelope holds at, not a duration.'}
            />
            <BoundedNumberInput
              value={Math.round(m.adsr.sustainLevel * 100) / 100}
              min={0}
              max={1}
              onChange={(v) => update(index, { adsr: { ...m.adsr, sustainLevel: v } })}
              className="input shrink-0 px-0.5 py-0.5 text-right text-[9px]"
            />
            <button
              onClick={() => update(index, { adsr: { ...m.adsr, loop: !m.adsr.loop } })}
              className={`shrink-0 rounded px-1 py-0.5 font-mono text-[9px] ${
                m.adsr.loop
                  ? 'bg-accent/20 text-accent ring-1 ring-accent'
                  : 'bg-panel3/60 text-muted'
              }`}
              title="Loop the envelope"
            >
              LOOP
            </button>
          </div>
        </>
      )
    case 'arp':
      return (
        <>
          <SliderRow label="STEPS" value={m.arp.steps} min={2} max={16} step={1} integer
            title="How many evenly spaced levels the register walks."
            onChange={(v) => update(index, { arp: { ...m.arp, steps: Math.round(v) } })} />
          <Row label="MODE">
            <select
              className="input select-compact min-w-0 flex-1 text-[10px]"
              value={m.arp.mode}
              title="Step order : how the arpeggiator walks its steps (up / down / up-down / random / drunk)."
              onChange={(e) => update(index, { arp: { ...m.arp, mode: e.target.value as ArpMode } })}
            >
              {ARP_MODES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </Row>
          <SliderRow label="SLIP" value={m.slip ?? 0} min={0} max={1}
            title={SLIP_HELP}
            onChange={(v) => update(index, { slip: v })} />
        </>
      )
    case 'random':
      return (
        <>
          <SliderRow label="SLIP" value={m.slip ?? 0} min={0} max={1}
            title={SLIP_HELP}
            onChange={(v) => update(index, { slip: v })} />
          <SliderRow label="DIST" value={m.random.distribution} min={0} max={1}
            title="Distribution : 0.5 uniform · >0.5 center-hug · <0.5 edge-weight"
            onChange={(v) => update(index, { random: { distribution: v } })} />
        </>
      )
    case 'sh':
      // SMTH lives on the rate line (see the clock row) : only PROB/DIST here.
      return (
        <>
          <SliderRow label="PROB" value={m.sh.probability} min={0} max={1}
            title="Chance a clock draws a fresh sample : below 1 locks patterns"
            onChange={(v) => update(index, { sh: { ...m.sh, probability: v } })} />
          <SliderRow label="DIST" value={m.sh.distribution} min={0} max={1}
            title="Distribution : 0.5 = uniform random · <0.5 favors the extremes · >0.5 hugs the center"
            onChange={(v) => update(index, { sh: { ...m.sh, distribution: v } })} />
        </>
      )
    case 'slew':
      // RND lives on the rate line (see the clock row) : only RISE/FALL here.
      return (
        <>
          <SliderRow label="RISE" value={m.slew.riseMs} min={1} max={10000} log integer
            title="Rise time : how long it takes to climb to a new target (log track)."

            onChange={(v) => update(index, { slew: { ...m.slew, riseMs: v } })} />
          <SliderRow label="FALL" value={m.slew.fallMs} min={1} max={10000} log integer
            title="Fall time : how long it takes to drop to a new target (log track)."

            onChange={(v) => update(index, { slew: { ...m.slew, fallMs: v } })} />
        </>
      )
    case 'chaos':
      return (
        <>
          <SliderRow label="SLIP" value={m.slip ?? 0} min={0} max={1}
            title={SLIP_HELP}
            onChange={(v) => update(index, { slip: v })} />
          <SliderRow label="R" value={m.chaos.r} min={3.4} max={4} step={0.005}
            title="Logistic-map r : toward 4 = wilder"
            onChange={(v) => update(index, { chaos: { r: v } })} />
        </>
      )
    case 'euclid':
      return (
        // Tighter than the card's own gap-1 (as ADSR) : four rows under the
        // BPM division select overflowed the fixed card by 1 px.
        <div className="flex min-w-0 flex-col gap-0.5">
          <SliderRow label="STEPS" value={m.euclid.steps} min={2} max={32} step={1} integer
            title="Euclidean : total steps the pattern spans."
            onChange={(v) => update(index, { euclid: { ...m.euclid, steps: Math.round(v), pulses: Math.min(m.euclid.pulses, Math.round(v)) } })} />
          <SliderRow label="PULSES" value={m.euclid.pulses} min={0} max={m.euclid.steps} step={1} integer
            title="How many onsets, spread as evenly as possible across the steps (a gate on each)."
            onChange={(v) => update(index, { euclid: { ...m.euclid, pulses: Math.round(v) } })} />
          <SliderRow label="DECAY" value={m.euclid.decay ?? 0.35} min={0} max={1}
            title="Release each pulse fades over : 0 = a hard on/off gate · up = a soft pluck/swell that rides between beats."
            onChange={(v) => update(index, { euclid: { ...m.euclid, decay: v } })} />
          <SliderRow label="SLIP" value={m.slip ?? 0} min={0} max={1}
            title={SLIP_HELP}
            onChange={(v) => update(index, { slip: v })} />
        </div>
      )
    case 'turing':
      return (
        <>
          <SliderRow label="LENGTH" value={m.turing.length} min={2} max={16} step={1} integer
            title="Shift-register length : how many steps before the sequence loops."
            onChange={(v) => update(index, { turing: { ...m.turing, length: Math.round(v) } })} />
          <SliderRow label="MUTATE" value={m.turing.mutate} min={0} max={1}
            title="Chance a step rewrites the loop : 0 = locked forever · 1 = never repeats."
            onChange={(v) => update(index, { turing: { ...m.turing, mutate: v } })} />
          <SliderRow label="SLIP" value={m.slip ?? 0} min={0} max={1}
            title={SLIP_HELP}
            onChange={(v) => update(index, { slip: v })} />
        </>
      )
    case 'cellular':
      return (
        <>
          <Row label="RULE">
            <select
              className="input select-compact min-w-0 flex-1 text-[10px]"
              value={m.cellular.rule}
              title="Wolfram rule : 30 chaotic · 90 fractal (Sierpiński) · 110 complex · 150 additive."
              onChange={(e) => update(index, { cellular: { ...m.cellular, rule: Number(e.target.value) } })}
            >
              {CELL_RULES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </Row>
          <SliderRow label="CELLS" value={m.cellular.cells} min={8} max={48} step={1} integer
            title="Automaton width : the output is the fraction of live cells."
            onChange={(v) => update(index, { cellular: { ...m.cellular, cells: Math.round(v) } })} />
          <SliderRow label="SLIP" value={m.slip ?? 0} min={0} max={1}
            title={SLIP_HELP}
            onChange={(v) => update(index, { slip: v })} />
        </>
      )
    case 'steps':
      return <StepsParams index={index} />
    case 'audio': {
      const a = m.audio ?? { feature: 'level' as AudioFeature, band: 0, smooth: 0.2 }
      return (
        <>
          <Row label="FEAT">
            <select
              className="input select-compact min-w-0 flex-1 text-[10px]"
              value={a.feature}
              title="Which audio feature this modulator follows (level, flux, transient, centroid, band, pitch)."
              onChange={(e) => update(index, { audio: { ...a, feature: e.target.value as AudioFeature } })}
            >
              {AUDIO_FEATURES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            {/* which of the six bands, on the same row (the card holds one row less
                than band + HZ + FROM would take) */}
            {a.feature === 'band' && (
              <BoundedNumberInput value={a.band + 1} min={1} max={AUDIO_BANDS} integer
                onChange={(v) => update(index, { audio: { ...a, band: Math.round(v) - 1 } })}
                className="input w-7 shrink-0 px-1 py-0.5 text-right text-[10px]"
                title={`Which of the ${AUDIO_BANDS} bands (1 : the lows … ${AUDIO_BANDS} : the highs)`} />
            )}
          </Row>
          <SliderRow label="SMOOTH" value={a.smooth} min={0} max={0.99}
            title="One-pole smoothing : 0 snaps to the signal, →1 glides"
            onChange={(v) => update(index, { audio: { ...a, smooth: v } })} />
          <HzRow lo={a.lo ?? 0} hi={a.hi ?? AUDIO_HZ_MAX} clip={!!a.src}
            onChange={(lo, hi) => update(index, { audio: { ...a, lo, hi } })} />
          <ClipFromRow value={a.src} onChange={(src) => update(index, { audio: { ...a, src, ch: undefined } })} ch={a.ch} onCh={(ch) => update(index, { audio: { ...a, src: undefined, ch } })} />
        </>
      )
    }
    case 'vision': {
      const vc = m.vision ?? { feature: 'brightness' as VisionFeature, smooth: 0.3 }
      return (
        <>
          <Row label="READ">
            <select
              className="input select-compact min-w-0 flex-1 text-[10px]"
              value={vc.feature}
              title="Which picture feature this modulator follows : the composited image played back as control (brightness, contrast, motion, edge-density, entropy, bright-mass X/Y, warmth). The return path : the picture drives parameters, and streams out over OSC (/opsia/vision/*)."
              onChange={(e) => update(index, { vision: { ...vc, feature: e.target.value as VisionFeature } })}
            >
              {VISION_FEATURES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </Row>
          <SliderRow label="SMOOTH" value={vc.smooth} min={0} max={0.99}
            title="One-pole smoothing of the picture feature : 0 snaps, →1 glides"
            onChange={(v) => update(index, { vision: { ...vc, smooth: v } })} />
        </>
      )
    }
    case 'body': {
      const bc = m.body ?? { feature: 'handRightHeight' as BodyFeature, smooth: 0.3 }
      return (
        <>
          <div className="flex min-w-0 items-center gap-1">
            <select
              className="input select-compact min-w-0 flex-1 text-[10px]"
              value={bc.feature}
              title="Which body feature this modulator follows : the live camera of the performer (hand height / side / openness, a hand's shape : finger curls, pinches, roll, facing, span; hands apart, whole-body motion, lean, arm span, stance, hands-up, the face, the silhouette zones, the motion field). Turn embodied control on and pick a camera on the Body page (B)."
              onChange={(e) => update(index, { body: { ...bc, feature: e.target.value as BodyFeature } })}
            >
              {BODY_FEATURE_GROUPS.map((g) => (
                <optgroup key={g.title} label={g.title}>
                  {g.keys.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <SliderRow label="SMOOTH" value={bc.smooth} min={0} max={0.99}
            title="One-pole smoothing of the body feature : 0 snaps, →1 glides"
            onChange={(v) => update(index, { body: { ...bc, smooth: v } })} />
          <BodyClutchRows index={index} bc={bc} onChange={(body) => update(index, { body })} />
        </>
      )
    }
    case 'controller':
      return <InputRows index={index} which="in" />
    case 'homeostat': {
      const h = m.homeostat ?? { feature: 'edges' as VisionFeature, setpoint: 0.5, gain: 0.4, adapt: 0.3 }
      return (
        <>
          <Row label="WATCH">
            <select
              className="input select-compact min-w-0 flex-1 text-[10px]"
              value={h.feature}
              title="Which picture feature the controller regulates : it watches this and pushes the bound param to hold it steady. edges/motion/contrast ≈ energy. A negative-feedback loop → parks the rig at edge-of-chaos. It regulates around a self-adapting baseline, so features that sit high or low still give full range."
              onChange={(e) => update(index, { homeostat: { ...h, feature: e.target.value as VisionFeature } })}
            >
              {VISION_FEATURES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </Row>
          <SliderRow label="SET" value={h.setpoint} min={0} max={1}
            title="Setpoint, relative to the baseline : 0.5 = hold the feature where it's been; above/below biases it higher/lower. Bind in REPLACE mode; the depth's sign sets which way it pushes (flip it if the loop runs to a rail)."
            onChange={(v) => update(index, { homeostat: { ...h, setpoint: v } })} />
          <SliderRow label="GAIN" value={h.gain} min={0} max={1}
            title="Grip : how tightly it holds the feature. One knob for both sensitivity (how much a small swing fills the range) and drive strength. Turn UP when the feature barely moves (e.g. edges stays near the top); too high hunts/oscillates."
            onChange={(v) => update(index, { homeostat: { ...h, gain: v } })} />
          <SliderRow label="ADAPT" value={h.adapt} min={0} max={1}
            title="How fast the baseline re-centers : LOW holds a fixed level (absolute-ish); HIGH only fights quick swings and lets slow drift through. Raise it if the loop keeps pinning a rail."
            onChange={(v) => update(index, { homeostat: { ...h, adapt: v } })} />
        </>
      )
    }
    case 'organic': {
      const o = m.organic ?? { variation: 0.5 }
      return (
        <SliderRow label="VARY" value={o.variation} min={0} max={1}
          title="Irregularity : 0 near-periodic · →1 wanders (never repeats)"
          onChange={(v) => update(index, { organic: { variation: v } })} />
      )
    }
    case 'physics': {
      const p = m.physics ?? { motion: 'bounce' as PhysicsMotion, damping: 0.5 }
      return (
        <>
          <Row label="MOTION">
            <select
              className="input select-compact min-w-0 flex-1 text-[10px]"
              value={p.motion}
              title="Physics model : bounce (a ball), spring (damped oscillation), or riser (accelerating ramp)."
              onChange={(e) => update(index, { physics: { ...p, motion: e.target.value as PhysicsMotion } })}
            >
              {PHYSICS_MOTIONS.map((mo) => (
                <option key={mo} value={mo}>
                  {mo}
                </option>
              ))}
            </select>
          </Row>
          <SliderRow label="DAMP" value={p.damping} min={0} max={1}
            title="Damping : bounce restitution / spring settle"
            onChange={(v) => update(index, { physics: { ...p, damping: v } })} />
        </>
      )
    }
    case 'motion': {
      const mt = m.motion ?? { shape: 'oscillation' as MotionShape }
      return (
        <Row label="SHAPE">
          <select
            className="input select-compact min-w-0 flex-1 text-[10px]"
            value={mt.shape}
            onChange={(e) => update(index, { motion: { shape: e.target.value as MotionShape } })}
            title="Named motion archetype / force behavior : a characteristic trajectory"
          >
            {MOTION_SHAPES.map((sh) => (
              <option key={sh} value={sh}>
                {sh}
              </option>
            ))}
          </select>
        </Row>
      )
    }
    default:
      return null
  }
}

// ── Steps : the 16-step strip, its condition menu, FILL ───────────────
const STEPS_LEN_HELP =
  'LENGTH : how many of the 16 steps play before the pattern starts again (1 to 16). The steps ' +
  'past it keep their values, dimmed, so a shorter pattern can grow back. Right-click a step : ' +
  'the pattern ends there.'
const STEPS_SWING_HELP =
  'SWING : every second step (2, 4, 6...) lands late, for a looser groove. 50 % is straight; ' +
  '75 % pushes it half a step late, as far as it goes, so it never reaches the step after it. ' +
  'On the Hz clock, the BPM divisions and with Ableton Link alike.'
const STEPS_GLIDE_HELP =
  'GLIDE : how much of a step the output takes to slide to the next value. 0 = hard steps; ' +
  '1 = it slides the whole step long, a continuous line through the values.'

function StepsParams({ index }: { index: number }): JSX.Element {
  const m = useStore((s) => s.composition.modulators[index])
  const update = useStore((s) => s.updateModulator)
  const sc = stepsOf(m)
  const set = (patch: Partial<StepsConfig>): void => update(index, { steps: { ...sc, ...patch } })
  const len = stepLength(sc)
  const swing = Math.round(sc.swing)
  const label = 'shrink-0 cursor-help font-mono text-[9px] text-muted underline decoration-dotted underline-offset-2'
  return (
    <>
      <StepStrip index={index} />
      {/* length and swing share a row (two-digit boxes, each as wide as its own
          range : numberBox.ts) so the swing slider keeps its travel at zoom 1;
          glide has the full row under it */}
      <div className="flex min-w-0 shrink-0 items-center gap-1">
        <span className={label} title={STEPS_LEN_HELP}>
          LEN
        </span>
        <BoundedNumberInput
          value={len}
          min={1}
          max={STEP_MAX}
          integer
          onChange={(v) => set({ length: Math.round(v) })}
          className="input shrink-0 px-0.5 py-0.5 text-right text-[9px]"
          title={STEPS_LEN_HELP}
        />
        <span className={`${label} ml-0.5`} title={STEPS_SWING_HELP}>
          SWG
        </span>
        <input
          type="range"
          min={SWING_MIN}
          max={SWING_MAX}
          step={1}
          value={swing}
          onChange={(e) => set({ swing: Number(e.target.value) })}
          className="min-w-0 flex-1 accent-accent"
          title={`${STEPS_SWING_HELP} Now ${swing} %.`}
        />
        <BoundedNumberInput
          value={swing}
          min={SWING_MIN}
          max={SWING_MAX}
          integer
          onChange={(v) => set({ swing: v })}
          className="input shrink-0 px-0.5 py-0.5 text-right text-[9px]"
          title={`${STEPS_SWING_HELP} Now ${swing} %.`}
        />
      </div>
      <SliderRow label="GLIDE" value={sc.glide} min={0} max={1}
        title={STEPS_GLIDE_HELP}
        onChange={(v) => set({ glide: v })} />
    </>
  )
}

// A press that moves less than this (px) is a click (play / rest); past it the
// press draws.
const STEP_DEAD_PX = 3

type StripMenu = { x: number; y: number; step: number; view: 'main' | 'prob' | 'ab' }

function stepTitle(i: number, v: number, on: boolean, c: ParsedCond, past: boolean): string {
  const what = on
    ? `${v.toFixed(2)}, ${c.kind === 'always' ? 'plays every time' : `plays ${condLabel(c)}`}`
    : `a rest (its ${v.toFixed(2)} kept)`
  return (
    `Step ${i + 1}${past ? ' (past the length)' : ''} : ${what}. Drag up or down to draw ` +
    '(across the steps to draw several), click : play or rest, right-click : when it plays, ' +
    'the length, what a silent step does, randomize.'
  )
}

// Under each step, what its condition is, at a glance : a chance fills its
// share of the mark, a pass of every few lights its slot of them; FILL marks in
// the accent (solid : only in a fill, faint : only outside one), first in the
// text color (solid : only the first time, faint : every time but).
function StepMark({ c }: { c: ParsedCond }): JSX.Element {
  const base = 'h-[2px] shrink-0 rounded-[1px]'
  switch (c.kind) {
    case 'prob':
      return (
        <div className={`${base} bg-accent2/25`}>
          <div className="h-full rounded-[1px] bg-accent2" style={{ width: `${c.p}%` }} />
        </div>
      )
    case 'ab': {
      const a = ((c.a - 1) / c.b) * 100
      const b = (c.a / c.b) * 100
      const dim = 'rgb(var(--c-accent2) / 0.25)'
      return (
        <div
          className={base}
          style={{ background: `linear-gradient(to right, ${dim} ${a}%, rgb(var(--c-accent2)) ${a}% ${b}%, ${dim} ${b}%)` }}
        />
      )
    }
    case 'fill':
      return <div className={`${base} bg-accent`} />
    case 'notFill':
      return <div className={`${base} bg-accent/35`} />
    case 'first':
      return <div className={`${base} bg-text/80`} />
    case 'notFirst':
      return <div className={`${base} bg-text/30`} />
    default:
      return <div className={base} />
  }
}

// A:B in a grid : one row per B (of 2 ... of 8), A across it.
function AbGrid({ cur, onPick }: { cur: ParsedCond; onPick: (a: number, b: number) => void }): JSX.Element {
  return (
    <div className="flex flex-col gap-0.5 px-3 py-1.5">
      {[2, 3, 4, 5, 6, 7, 8].map((b) => (
        <div key={b} className="flex items-center gap-0.5">
          <span className="w-9 shrink-0 font-mono text-[9px] text-muted">of {b}</span>
          {Array.from({ length: b }, (_, j) => j + 1).map((a) => {
            const sel = cur.kind === 'ab' && cur.a === a && cur.b === b
            return (
              <button
                key={a}
                onClick={() => onPick(a, b)}
                className={`h-4 w-4 shrink-0 rounded-sm font-mono text-[9px] leading-4 transition-colors ${
                  sel ? 'bg-accent/25 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted hover:bg-accent/15 hover:text-accent'
                }`}
                title={`${a}:${b} : plays on pass ${a} of every ${b}`}
              >
                {a}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function StepStrip({ index }: { index: number }): JSX.Element {
  const m = useStore((s) => s.composition.modulators[index])
  const update = useStore((s) => s.updateModulator)
  const sc = stepsOf(m)
  const len = stepLength(sc)
  const boxRef = useRef<HTMLDivElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null) // step 1's bar track : the height values are drawn against
  const colRefs = useRef<Array<HTMLDivElement | null>>([])
  const [menu, setMenu] = useState<StripMenu | null>(null)
  const gesture = useRef<{ id: number; x0: number; y0: number; step: number; drawing: boolean; before: number[]; lastX: number; lastY: number } | null>(null)

  // What is in the store now (a gesture writes onto that, never onto an older render)
  const live = (): StepsConfig => stepsOf(useStore.getState().composition.modulators[index])
  const write = (next: StepsConfig): void => update(index, { steps: next })

  // The playhead : one rAF writing a data attribute straight to the DOM (no
  // re-render at frame rate, like the meter) : "hit" when the step played,
  // "miss" when it came and stayed silent.
  useEffect(() => {
    const win = ownerWindow(boxRef.current)
    let raf = 0
    let shown = ''
    const paint = (): void => {
      const mm = useStore.getState().composition.modulators[index]
      const v = modEngine.stepView(index)
      const playing = !!mm?.enabled && mm.type === 'steps' && !!v?.run && !v.due
      const key = playing && v ? `${v.idx}:${v.fired ? 'hit' : 'miss'}` : ''
      if (key !== shown) {
        shown = key
        colRefs.current.forEach((el, i) => {
          if (!el) return
          if (playing && v && i === v.idx) el.dataset.play = v.fired ? 'hit' : 'miss'
          else delete el.dataset.play
        })
      }
      raf = win.requestAnimationFrame(paint)
    }
    raf = win.requestAnimationFrame(paint)
    return () => win.cancelAnimationFrame(raf)
  }, [index])

  // Pointer → step and value through the boxes on screen (the UI zoom is a CSS
  // zoom : client pixels and layout pixels differ, the boxes already agree).
  const stepAtX = (clientX: number): number => {
    const r = boxRef.current!.getBoundingClientRect()
    return Math.max(0, Math.min(STEP_MAX - 1, Math.floor(((clientX - r.left) / Math.max(1, r.width)) * STEP_MAX)))
  }
  const valueAtY = (clientY: number): number => {
    const r = (trackRef.current ?? boxRef.current!).getBoundingClientRect()
    const v = 1 - (clientY - r.top) / Math.max(1, r.height)
    return Math.round(Math.max(0, Math.min(1, v)) * 100) / 100
  }

  const onDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    gesture.current = {
      id: e.pointerId, x0: e.clientX, y0: e.clientY, step: stepAtX(e.clientX), drawing: false,
      before: live().values.slice(), lastX: e.clientX, lastY: e.clientY
    }
  }
  const onMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    // (the button came up somewhere this window never heard of)
    if ((e.buttons & 1) === 0) return finish()
    if (!g.drawing) {
      if (Math.abs(e.clientX - g.x0) < STEP_DEAD_PX && Math.abs(e.clientY - g.y0) < STEP_DEAD_PX) return
      g.drawing = true
    }
    // Every step the pointer crossed since the last move takes the stroke's
    // height where it crossed that step's middle (a fast sweep skips none).
    const cur = live()
    const values = cur.values.slice()
    const r = boxRef.current!.getBoundingClientRect()
    const a = stepAtX(g.lastX)
    const b = stepAtX(e.clientX)
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
      if (i === b) {
        values[i] = valueAtY(e.clientY)
        continue
      }
      const cx = r.left + ((i + 0.5) / STEP_MAX) * r.width
      const t = Math.max(0, Math.min(1, (cx - g.lastX) / (e.clientX - g.lastX || 1)))
      values[i] = valueAtY(g.lastY + (e.clientY - g.lastY) * t)
    }
    g.lastX = e.clientX
    g.lastY = e.clientY
    // live while drawing (the engine plays the stroke as it goes), but silently :
    // the stroke becomes ONE undo step when it ends, however long it pauses
    if (values.some((v, i) => v !== cur.values[i])) runSilently(() => write({ ...cur, values }))
  }
  const endStroke = (g: NonNullable<typeof gesture.current>): void => {
    const after = live()
    if (after.values.every((v, i) => v === g.before[i])) return
    // back to before the stroke without a step, then the stroke as one edit,
    // closed at once
    runSilently(() => write({ ...after, values: g.before }))
    write(after)
    commitNow()
  }
  // A stroke ends whatever ends it : the button let go, the capture lost (a
  // switch to another window, a notification taking the focus : the mouse's
  // release then lands elsewhere), a move with no button down, the window
  // losing the focus, the card going away. A drawn stroke is still ONE undo step.
  const finish = (): void => {
    const g = gesture.current
    if (!g) return
    gesture.current = null
    if (g.drawing) endStroke(g)
  }
  const finishRef = useRef(finish)
  finishRef.current = finish
  useEffect(() => {
    const win = ownerWindow(boxRef.current)
    const blur = (): void => finishRef.current()
    win.addEventListener('blur', blur)
    return () => {
      win.removeEventListener('blur', blur)
      finishRef.current()
    }
  }, [])
  const onUp = (e: React.PointerEvent<HTMLDivElement>): void => {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* already released */
    }
    if (g.drawing) return endStroke(g)
    // a click : the step plays or rests
    const cur = live()
    const on = cur.on.slice()
    on[g.step] = !on[g.step]
    write({ ...cur, on })
  }
  const onCancel = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (gesture.current?.id === e.pointerId) finish()
  }
  const onContext = (e: React.MouseEvent<HTMLDivElement>): void => {
    e.preventDefault()
    e.stopPropagation() // (the card's own menu, Persistent, is under it)
    setMenu({ x: e.clientX, y: e.clientY, step: stepAtX(e.clientX), view: 'main' })
  }

  let menuEl: ReactNode = null
  if (menu) {
    const k = menu.step
    const cur = parseStepCond(sc.cond[k])
    const close = (): void => setMenu(null)
    const view = (v: StripMenu['view']) => (): void => setMenu({ ...menu, view: v })
    const tick = (b: boolean): string => (b ? '✓ ' : '')
    const setCond = (c: StepCond): void => {
      const s = live()
      const cond = s.cond.slice()
      cond[k] = c
      write({ ...s, cond })
    }
    let header = `Step ${k + 1} · ${condLabel(cur)}`
    let body: ReactNode = undefined
    let items: MenuItem[]
    if (menu.view === 'prob') {
      header = `Step ${k + 1} · plays by chance`
      items = [
        { label: '‹ back', keepOpen: true, onClick: view('main') },
        { label: '', divider: true },
        ...STEP_PROBS.map((p): MenuItem => ({
          label: `${tick(cur.kind === 'prob' && cur.p === p)}${p} % of the time`,
          onClick: () => setCond(`p${p}` as StepCond)
        }))
      ]
    } else if (menu.view === 'ab') {
      header = `Step ${k + 1} · on pass A of every B`
      body = (
        <AbGrid
          cur={cur}
          onPick={(a, b) => {
            setCond(`${a}:${b}` as StepCond)
            close()
          }}
        />
      )
      items = [
        { label: '', divider: true },
        { label: '‹ back', keepOpen: true, onClick: view('main') }
      ]
    } else {
      const on = !!sc.on[k]
      const anyCond = sc.cond.some((c) => parseStepCond(c).kind !== 'always')
      items = [
        { label: `${tick(cur.kind === 'always')}always`, onClick: () => setCond('always'), title: 'Plays every time round' },
        {
          label: `${tick(cur.kind === 'prob')}by chance${cur.kind === 'prob' ? ` (${cur.p} %)` : ''} ▸`,
          keepOpen: true,
          onClick: view('prob'),
          title: 'Plays only some of the time, drawn anew each time round : the rhythm stays on the grid, some of its steps drop out'
        },
        {
          label: `${tick(cur.kind === 'ab')}on some passes${cur.kind === 'ab' ? ` (${cur.a}:${cur.b})` : ''} ▸`,
          keepOpen: true,
          onClick: view('ab'),
          title: 'Plays on one pass of every few through the pattern (1:2 the first of every two, 2:4 the second of every four...), counted from the start, so a short pattern becomes a longer phrase'
        },
        { label: `${tick(cur.kind === 'fill')}only in a fill`, onClick: () => setCond('fill'), title: 'Plays only while FILL is on' },
        { label: `${tick(cur.kind === 'notFill')}only outside a fill`, onClick: () => setCond('!fill'), title: 'Falls silent while FILL is on' },
        {
          label: `${tick(cur.kind === 'first')}only the first time through`,
          onClick: () => setCond('first'),
          title: 'Plays on the first pass only. A run starts when the card is turned on, retriggered, a session loads (a Persistent card carries on) or Ableton Link starts playing (a BPM-synced card, on the bar); a scene or the dice bringing another pattern count the passes anew from its next step 1. A run joining mid-pattern counts from its first step 1'
        },
        { label: `${tick(cur.kind === 'notFirst')}every time but the first`, onClick: () => setCond('!first'), title: 'Silent on the first pass, then plays every time' },
        { label: '', divider: true },
        {
          label: on ? 'make it a rest' : 'make it play',
          onClick: () => {
            const s = live()
            const o = s.on.slice()
            o[k] = !o[k]
            write({ ...s, on: o })
          }
        },
        {
          label: `the pattern ends here (${k + 1} step${k ? 's' : ''})`,
          disabled: len === k + 1,
          onClick: () => write({ ...live(), length: k + 1 })
        },
        { label: '', divider: true },
        {
          label: `${tick(sc.rest !== 'zero')}a silent step holds the value`,
          onClick: () => write({ ...live(), rest: 'hold' }),
          title: 'A rest, or a step whose condition is not met, leaves the output where the last step put it'
        },
        {
          label: `${tick(sc.rest === 'zero')}a silent step drops to 0`,
          onClick: () => write({ ...live(), rest: 'zero' }),
          title: 'A rest, or a step whose condition is not met, sends the output to 0 (through the glide)'
        },
        { label: '', divider: true },
        {
          label: 'clear all conditions',
          disabled: !anyCond,
          onClick: () => write({ ...live(), cond: new Array<StepCond>(STEP_MAX).fill('always') })
        },
        {
          label: 'randomize the pattern',
          onClick: () => write({ ...live(), ...randomStepPattern() }),
          title: 'New values, a few rests and a few conditions; the length, swing and glide stay'
        }
      ]
    }
    menuEl = <ContextMenu x={menu.x} y={menu.y} header={header} body={body} items={items} onClose={close} />
  }

  return (
    <>
      <div
        ref={boxRef}
        className="flex min-h-[24px] min-w-0 flex-1 cursor-ns-resize touch-none select-none gap-px"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onLostPointerCapture={onCancel}
        onContextMenu={onContext}
      >
        {Array.from({ length: STEP_MAX }, (_, i) => {
          const v = Math.max(0, Math.min(1, Number(sc.values[i]) || 0))
          const on = !!sc.on[i]
          const c = parseStepCond(sc.cond[i])
          return (
            <div
              key={i}
              ref={(el) => {
                colRefs.current[i] = el
              }}
              className={`group flex min-w-0 flex-1 flex-col gap-px ${i >= len ? 'opacity-30' : ''}`}
              title={stepTitle(i, v, on, c, i >= len)}
            >
              <div
                ref={i === 0 ? trackRef : undefined}
                className="relative min-h-0 flex-1 overflow-hidden rounded-[1px] bg-panel3/40 group-data-[play=hit]:bg-panel3 group-data-[play=miss]:bg-panel3/80 group-data-[play=hit]:ring-1 group-data-[play=hit]:ring-inset group-data-[play=hit]:ring-text/50 group-data-[play=miss]:ring-1 group-data-[play=miss]:ring-inset group-data-[play=miss]:ring-muted/60"
              >
                <div
                  className={`absolute inset-x-0 bottom-0 ${on ? 'bg-accent/55 group-data-[play=hit]:bg-accent' : 'border border-muted/70'}`}
                  style={{ height: on ? `max(1px, ${v * 100}%)` : `${v * 100}%` }}
                />
              </div>
              <StepMark c={c} />
            </div>
          )
        })}
      </div>
      {menuEl && (
        <span
          className="contents"
          onContextMenu={(e) => {
            e.preventDefault()
            e.stopPropagation()
          }}
        >
          {menuEl}
        </span>
      )}
    </>
  )
}

// FILL : held = on while pressed (the drum-machine way), Shift-click = kept on
// until the next Shift-click. Lit while on; solid while kept on.
function FillButton({ index }: { index: number }): JSX.Element {
  const on = useSyncExternalStore(modEngine.onFill, () => modEngine.fill(index))
  const latched = useSyncExternalStore(modEngine.onFill, () => modEngine.fillLatched(index))
  const release = (): void => modEngine.setFillHeld(index, false)
  const ref = useRef<HTMLButtonElement | null>(null)
  // a held FILL never sticks : let go when the window loses the focus (the
  // release lands elsewhere) or the button goes away (the card changed type)
  useEffect(() => {
    const win = ownerWindow(ref.current)
    const blur = (): void => modEngine.setFillHeld(index, false)
    win.addEventListener('blur', blur)
    return () => {
      win.removeEventListener('blur', blur)
      modEngine.setFillHeld(index, false)
    }
  }, [index])
  return (
    <button
      ref={ref}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        if (e.shiftKey) return modEngine.setFillLatch(index, !modEngine.fillLatched(index))
        e.currentTarget.setPointerCapture(e.pointerId)
        modEngine.setFillHeld(index, true)
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      className={`shrink-0 touch-none rounded px-1 py-0.5 font-mono text-[9px] ${
        latched
          ? 'bg-accent text-bg ring-1 ring-accent'
          : on
            ? 'bg-accent/20 text-accent ring-1 ring-accent'
            : 'bg-panel3/60 text-muted hover:text-accent'
      }`}
      title={
        'FILL : hold it down and the steps set to play only in a fill come in, while those set to ' +
        'play only outside one fall silent. Shift-click keeps it on (Shift-click again to let it go). ' +
        `A Body rule or a MIDI pad can switch it too (MOD ${index + 1} fill on/off).${latched ? ' Kept on now.' : ''}`
      }
    >
      FILL
    </button>
  )
}

// ── Small row helpers ─────────────────────────────────────────────────
// Where an audio modulator listens : the audio input (the audio tab), or a
// layer slot's clip, a film's soundtrack or an audio file, read at its playhead.
// The clips a modulator can listen to, one key each : `<layer>:<slot>:<kind>:<name>`.
function useClipSlots(): string[] {
  return useStore(
    useShallow((s) => [
      ...s.composition.layers.flatMap((l, li) =>
        (['A', 'B'] as const).flatMap((sl) => {
          const x = sl === 'A' ? l.sourceA : l.sourceB
          return x && (x.kind === 'video' || x.kind === 'audio') ? [`${li}:${sl}:${x.kind}:${x.mediaName ?? ''}`] : []
        })
      ),
      // the Audio Layer : its whole sound (live input included), then its files
      // (a live input alone has no file to read at a playhead)
      ...(s.audioLayer.A || s.audioLayer.B ? ['-1:all:mix:the whole layer'] : []),
      ...(['A', 'B'] as const).flatMap((sl) => {
        const x = s.audioLayer[sl]
        return x?.kind === 'file' ? [`-1:${sl}:audio:${x.mediaName ?? ''}`] : []
      })
    ])
  )
}
const clipWhere = (l: number, s: string): string => (l < 0 ? `AU ${s}` : `L${l + 1}${s}`)
const clipLabel = (k: string): string => {
  const [l, s, kind, ...name] = k.split(':')
  return `${clipWhere(Number(l), s)} ${kind === 'mix' ? '🎚' : kind === 'audio' ? '🔊' : '🎞'} ${name.join(':') || kind}`
}

function ClipFromRow({ value, onChange, ch, onCh }: { value: ClipAudioSrc | undefined; onChange: (v: ClipAudioSrc | undefined) => void; ch?: number; onCh?: (ch: number | undefined) => void }): JSX.Element {
  const slots = useClipSlots()
  const where = clipWhere
  // the input's STEMS : its channel pairs and each channel alone (a multichannel device)
  const stems = onCh ? audioBus.stemChoices() : []
  const cur = value ? `${value.layer}:${value.slot}` : ch ? `ch:${ch}` : ''
  const known = !value || slots.some((k) => k.startsWith(cur + ':'))
  const stemKnown = !ch || stems.some((x) => x.code === ch)
  return (
    <Row label="FROM" title="Where it listens : the audio input (the audio tab, as its channel menu picks it); one STEM of that input, its own channels apart (IN 3+4, IN 5 : each layer can hear its own track, or its own voice of a patch, sent to separate outputs of a multichannel device); the sound of a film or an audio file on a layer or on the Audio Layer (AU A / B), read where its playhead is (at any speed, reversed or scrubbed; a stopped clip is silent); or the Audio Layer's whole sound (AU all : both slots mixed, a live input too, after their volumes, analysed as it plays)">
      <select
        className="input select-compact min-w-0 flex-1 text-[10px]"
        value={cur}
        onChange={(e) => {
          const v = e.target.value
          // (one update a pick : the caller clears the other field itself)
          if (!v) return onCh ? onCh(undefined) : onChange(undefined)
          if (v.startsWith('ch:')) return onCh?.(Number(v.slice(3)))
          const [l, s] = v.split(':')
          onChange({ layer: Number(l), slot: s === 'B' ? 'B' : s === 'all' ? 'all' : 'A' })
        }}
      >
        <option value="">audio input</option>
        {stems.map((x) => (
          <option key={x.code} value={`ch:${x.code}`}>
            {`input · ${x.label}`}
          </option>
        ))}
        {!stemKnown && ch && <option value={`ch:${ch}`}>{`input · ${stemLabel(ch)} (not on this device now)`}</option>}
        {slots.map((k) => {
          const [l, s] = k.split(':')
          return (
            <option key={k} value={`${l}:${s}`}>
              {clipLabel(k)}
            </option>
          )
        })}
        {!known && value && <option value={cur}>{`${where(value.layer, value.slot)} (no clip there now)`}</option>}
      </select>
    </Row>
  )
}

/** A stem's name, whether or not the device has it now. */
const stemLabel = (code: number): string => (code > 100 ? `IN ${code - 100}` : `IN ${2 * code - 1}+${2 * code}`)

// ── An envelope's trigger (engine/envTrigger.ts) : the card's ↯ side ──
const TRIG_HELP =
  'FIRE : what starts this envelope besides its ⟳, a MIDI pad or an action. card only : those alone. ' +
  'sound : a feature of the sound rising past the line (AT), read in a frequency band (HZ) : a kick in 40 to 120 Hz fires it, ' +
  'hats far above leave it alone. It listens to the audio input (the audio tab), or to a clip on a layer or on the Audio Layer, ' +
  'as an audio modulator would. A modulator (M1 to M8) : that slot\'s output rising past the line. ' +
  'Each fire is the card\'s own retrigger : the envelope starts again from zero.'
const TRIG_FEAT_HELP =
  'What it listens to : level (how loud, in the band : a kick, a voice), transient (a hit : each onset, sharp), flux (how fast the spectrum changes), ' +
  'band (one of the six bands, cut to the HZ band), centroid (where the energy sits inside the band), pitch, noisiness.'
const TRIG_HOLD_HELP =
  'HOLD : after a fire, how long it ignores the next one (ms). A kick\'s two bumps, a stuttering onset fire once; ' +
  'a hit inside the hold is dropped, never played late.'
const trigAtHelp = (rearm: number, at: number): string =>
  `AT : it fires when the signal rises past the right mark (${at.toFixed(2)}), then waits until it falls under the left one ` +
  `(${rearm.toFixed(2)}) before it can fire again : a sustained loud sound fires once, a level wobbling round the line never chatters. ` +
  'The bar under the marks is the signal now. Drag either mark; double-click : 0.40 and 0.60.'

// The side's two menus with 2 px less padding above and below than the other
// menus (same font) : the five rows of the sound fill the silhouette with ~8 px
// to spare (at the usual padding they ran 0.4 px over and a scrollbar showed).
const TRIG_SELECT = { paddingTop: 2, paddingBottom: 2 }

/** The header's ↯ (ramp, adsr) : the card's trigger side and back. Lit : it
 *  fires on its own (the sound or another slot); it flashes at each fire. */
function TrigButton({ index, open, active, onToggle }: { index: number; open: boolean; active: boolean; onToggle: () => void }): JSX.Element {
  const ref = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (!active) return
    const win = ownerWindow(ref.current)
    let raf = 0
    let lit = false
    const paint = (): void => {
      const v = modEngine.trigView(index)
      const on = !!v && win.performance.now() - v.firedAt < 140
      if (on !== lit && ref.current) {
        lit = on
        ref.current.style.backgroundColor = on ? 'rgb(var(--c-accent2))' : ''
        ref.current.style.color = on ? 'rgb(var(--c-bg))' : ''
      }
      raf = win.requestAnimationFrame(paint)
    }
    raf = win.requestAnimationFrame(paint)
    return () => win.cancelAnimationFrame(raf)
  }, [index, active])
  return (
    <button
      ref={ref}
      onClick={onToggle}
      className={`shrink-0 rounded px-1 font-mono text-[9px] ${open ? 'bg-accent2/20 text-accent2 ring-1 ring-accent2' : active ? 'bg-accent2/15 text-accent2' : 'bg-panel3/60 text-muted hover:text-accent'}`}
      title={`Fire : what starts this envelope on its own, the sound (a kick in a band, a hit) or another modulator crossing a line${active ? ' · on now (it flashes at each fire)' : ' · now : its ⟳, a MIDI pad or an action only'}. Click : ${open ? 'back to its own settings' : 'what fires it'}`}
    >
      ↯
    </button>
  )
}

function TriggerRows({ index }: { index: number }): JSX.Element {
  const m = useStore((s) => s.composition.modulators[index])
  const types = useStore(useShallow((s) => s.composition.modulators.map((x) => x.type)))
  const update = useStore((s) => s.updateModulator)
  const clips = useClipSlots()
  const t: EnvTrigger = { ...ENV_TRIGGER_DEFAULT, ...(m.trigger ?? {}) }
  if (t.slot === index) t.slot = (index + 1) % 8
  const set = (p: Partial<EnvTrigger>): void => update(index, { trigger: { ...t, ...p } })
  const cur = t.from === 'card' ? 'card' : t.from === 'slot' ? `slot:${t.slot}` : t.src ? `clip:${t.src.layer}:${t.src.slot}` : t.ch ? `ch:${t.ch}` : 'sound'
  const stems = audioBus.stemChoices()
  const stemKnown = !t.ch || stems.some((x) => x.code === t.ch)
  const clipCur = t.src ? `${t.src.layer}:${t.src.slot}` : ''
  const clipKnown = !t.src || clips.some((k) => k.startsWith(clipCur + ':'))
  // Tighter than the card's own gap-1 (as the ADSR rows) : the sound's five
  // rows fill the fixed silhouette exactly.
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <Row label="FIRE" title={TRIG_HELP}>
        <select
          className="input select-compact min-w-0 flex-1 text-[10px]"
          value={cur}
          title={TRIG_HELP}
          style={TRIG_SELECT}
          onChange={(e) => {
            const v = e.target.value
            if (v === 'card') return set({ from: 'card' })
            if (v === 'sound') return set({ from: 'sound', src: undefined, ch: undefined })
            const [k, a, b] = v.split(':')
            if (k === 'slot') return set({ from: 'slot', slot: Number(a) })
            if (k === 'ch') return set({ from: 'sound', src: undefined, ch: Number(a) })
            set({ from: 'sound', ch: undefined, src: { layer: Number(a), slot: b === 'B' ? 'B' : b === 'all' ? 'all' : 'A' } })
          }}
        >
          <option value="card">card only</option>
          <optgroup label="the sound">
            <option value="sound">audio input</option>
            {stems.map((x) => <option key={x.code} value={`ch:${x.code}`}>{`input · ${x.label}`}</option>)}
            {!stemKnown && t.ch && <option value={cur}>{`input · ${stemLabel(t.ch)} (not on this device now)`}</option>}
            {clips.map((k) => {
              const [l, sl] = k.split(':')
              return <option key={k} value={`clip:${l}:${sl}`}>{clipLabel(k)}</option>
            })}
            {!clipKnown && t.src && <option value={cur}>{`${clipWhere(t.src.layer, t.src.slot)} (no clip there now)`}</option>}
          </optgroup>
          <optgroup label="a modulator">
            {Array.from({ length: 8 }, (_, j) => j).filter((j) => j !== index).map((j) => (
              <option key={j} value={`slot:${j}`}>{`M${j + 1} (${types[j] ?? '?'})`}</option>
            ))}
          </optgroup>
        </select>
      </Row>
      {t.from === 'card' ? (
        <div className="min-w-0 px-0.5 font-mono text-[9px] leading-snug text-muted" title={TRIG_HELP}>
          Fired by its ⟳, a MIDI pad or an action. Pick the sound or a modulator to fire it on its own.
        </div>
      ) : (
        <>
          {t.from === 'sound' && (
            <Row label="FEAT" title={TRIG_FEAT_HELP}>
              <select
                className="input select-compact min-w-0 flex-1 text-[10px]"
                value={t.feature}
                title={TRIG_FEAT_HELP}
                style={TRIG_SELECT}
                onChange={(e) => set({ feature: e.target.value as AudioFeature })}
              >
                {ENV_TRIGGER_FEATURES.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
              {t.feature === 'band' && (
                <BoundedNumberInput value={t.band + 1} min={1} max={AUDIO_BANDS} integer
                  onChange={(v) => set({ band: Math.round(v) - 1 })}
                  className="input w-7 shrink-0 px-1 py-0.5 text-right text-[10px]"
                  title={`Which of the ${AUDIO_BANDS} bands (1 : the lows … ${AUDIO_BANDS} : the highs)`} />
              )}
            </Row>
          )}
          <LevelRow index={index} rearm={t.rearm} at={t.at} onChange={(rearm, at) => set({ rearm, at })} />
          {t.from === 'sound' && (
            <HzRow lo={t.lo} hi={t.hi} clip={!!t.src} onChange={(lo, hi) => set({ lo, hi })} />
          )}
          <SliderRow label="HOLD" value={Math.max(TRIG_HOLD_MIN, t.holdMs)} min={TRIG_HOLD_MIN} max={TRIG_HOLD_MAX} log integer
            title={TRIG_HOLD_HELP}
            onChange={(v) => set({ holdMs: v })} />
        </>
      )}
    </div>
  )
}

// The trigger's line and its re-arm, two marks on one track (0..1), the signal
// live under them : the hysteresis in one row.
function LevelRow({ index, rearm, at, onChange }: { index: number; rearm: number; at: number; onChange: (rearm: number, at: number) => void }): JSX.Element {
  const track = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const drag = useRef<'lo' | 'hi' | null>(null)
  const title = trigAtHelp(rearm, at)
  // the signal now, painted straight into the bar (no React at 60 Hz)
  useEffect(() => {
    const win = ownerWindow(track.current)
    let raf = 0
    const paint = (): void => {
      const v = modEngine.trigView(index)
      if (bar.current) bar.current.style.width = `${Math.max(0, Math.min(1, v?.value ?? 0)) * 100}%`
      raf = win.requestAnimationFrame(paint)
    }
    raf = win.requestAnimationFrame(paint)
    return () => win.cancelAnimationFrame(raf)
  }, [index])
  const pos = (clientX: number): number => {
    const r = track.current?.getBoundingClientRect()
    return r && r.width > 0 ? Math.max(0, Math.min(1, (clientX - r.left) / r.width)) : 0
  }
  const r2 = (v: number): number => Math.round(v * 100) / 100
  const move = (which: 'lo' | 'hi', p: number): void => {
    if (which === 'lo') onChange(r2(Math.min(p, at)), at)
    else { const a = Math.max(0.01, r2(p)); onChange(Math.min(rearm, a), a) }
  }
  const key = (which: 'lo' | 'hi') => (e: React.KeyboardEvent): void => {
    const step = e.shiftKey ? 0.1 : 0.01
    const p = which === 'lo' ? rearm : at
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); move(which, Math.max(0, p - step)) }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); move(which, Math.min(1, p + step)) }
  }
  const thumb = 'absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none focus-visible:ring-1 focus-visible:ring-accent'
  return (
    <Row label="AT" title={title}>
      <div
        className="h-3.5 min-w-0 flex-1 cursor-pointer touch-none select-none px-[5px]"
        title={title}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          const p = pos(e.clientX)
          const which = Math.abs(p - rearm) < Math.abs(p - at) || (rearm === at && p < at) ? 'lo' : 'hi'
          drag.current = which
          e.currentTarget.setPointerCapture(e.pointerId)
          move(which, p)
        }}
        onPointerMove={(e) => { if (drag.current) move(drag.current, pos(e.clientX)) }}
        onPointerUp={() => { drag.current = null }}
        onPointerCancel={() => { drag.current = null }}
        onLostPointerCapture={() => { drag.current = null }}
        onDoubleClick={() => onChange(ENV_TRIGGER_DEFAULT.rearm, ENV_TRIGGER_DEFAULT.at)}
      >
        <div ref={track} className="relative h-full w-full">
          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-border" />
          {/* the signal now */}
          <div ref={bar} className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-accent2/70" style={{ width: '0%' }} />
          {/* the dead band between the two marks */}
          <div className="absolute top-1/2 h-[3px] -translate-y-1/2 border-y border-accent/60" style={{ left: `${rearm * 100}%`, width: `${Math.max(0, at - rearm) * 100}%` }} />
          <div role="slider" tabIndex={0} aria-label="Arms again under" aria-valuemin={0} aria-valuemax={1} aria-valuenow={rearm}
            className={`${thumb} border border-accent bg-panel2`} style={{ left: `${rearm * 100}%` }} onKeyDown={key('lo')} />
          <div role="slider" tabIndex={0} aria-label="Fires past" aria-valuemin={0} aria-valuemax={1} aria-valuenow={at}
            className={`${thumb} bg-accent`} style={{ left: `${at * 100}%` }} onKeyDown={key('hi')} />
        </div>
      </div>
      <span className="ml-0.5 w-[50px] shrink-0 whitespace-nowrap text-right font-mono text-[9px] tabular-nums text-text" title={title}>
        {rearm.toFixed(2).replace(/^0/, '')}–{at.toFixed(2).replace(/^0/, '')}
      </span>
    </Row>
  )
}

// ── Body : the clutch (engine/bodyClutch.ts) ──────────────────────────
const CLUTCH_HELP =
  'CLUTCH : a second body feature that decides when this modulator follows its own. While the ' +
  'clutch reads past its threshold, it follows; otherwise it holds the last value it had, and ' +
  'every parameter it drives holds with it. Out of view (that hand, the face or the body gone, ' +
  'or the camera off) it holds too, so losing the hand never moves anything. A grab glides in ' +
  'from the held value to the hand. Say it follows handLeftX with the clutch on handLeftOpen : ' +
  'open the hand to grab the fader and sweep, close it to let go. Off : it always follows.'
const clutchAtHelp = (inv: boolean, at: number): string =>
  `Threshold : it follows while the clutch reads ${inv ? 'below' : 'above'} ${at.toFixed(2)}. ` +
  `It grabs past ${inv ? Math.max(0, at - CLUTCH_BAND).toFixed(2) : Math.min(1, at + CLUTCH_BAND).toFixed(2)} ` +
  `and lets go past ${inv ? Math.min(1, at + CLUTCH_BAND).toFixed(2) : Math.max(0, at - CLUTCH_BAND).toFixed(2)} ` +
  `(a dead band of ${CLUTCH_BAND.toFixed(2)} each side), so a reading wobbling around it never flickers.`

function BodyClutchRows({ index, bc, onChange }: {
  index: number
  bc: ModulatorConfig['body']
  onChange: (b: ModulatorConfig['body']) => void
}): JSX.Element {
  const at = bc.clutchAt ?? CLUTCH_AT_DEFAULT
  const inv = !!bc.clutchInvert
  const atHelp = clutchAtHelp(inv, at)
  return (
    <>
      <Row label="CLUTCH" title={CLUTCH_HELP}>
        <select
          className="input select-compact min-w-0 flex-1 text-[10px]"
          value={bc.clutch ?? ''}
          title={`${CLUTCH_HELP} Alt+click a feature's → on the Body page (B) to set it here.`}
          onChange={(e) => {
            const v = e.target.value as BodyFeature | ''
            const { clutch: _old, ...rest } = bc
            onChange(v ? { ...rest, clutch: v } : rest)
          }}
        >
          <option value="">off</option>
          {BODY_FEATURE_GROUPS.map((g) => (
            <optgroup key={g.title} label={g.title}>
              {g.keys.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {bc.clutch && <ClutchDot index={index} />}
      </Row>
      {bc.clutch && (
        <div className="flex min-w-0 items-center gap-1" title={atHelp}>
          <button
            onClick={() => onChange({ ...bc, clutchInvert: !inv })}
            className={`w-10 shrink-0 rounded px-0.5 py-0.5 font-mono text-[9px] ${
              inv ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted hover:text-accent'
            }`}
            title={
              inv
                ? 'BELOW : it follows while the clutch reads under the threshold (say while the hand is closed). Click : follow while above.'
                : 'ABOVE : it follows while the clutch reads over the threshold (say while the hand is open). Click : follow while below.'
            }
          >
            {inv ? 'BELOW' : 'ABOVE'}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={at}
            onChange={(e) => onChange({ ...bc, clutchAt: Number(e.target.value) })}
            className="min-w-0 flex-1 accent-accent"
            title={atHelp}
          />
          <BoundedNumberInput
            value={at}
            min={0}
            max={1}
            maxFrac={2}
            onChange={(v) => onChange({ ...bc, clutchAt: v })}
            className="input shrink-0 px-0.5 py-0.5 text-right text-[9px]"
            title={atHelp}
          />
        </div>
      )}
    </>
  )
}

// The clutch's state, painted from the engine each frame (no React render) :
// filled = following (grabbed), a ring = held, a faint ring = held because its
// part of the body is out of view. The card's meter dims while it holds.
const CLUTCH_DOT = [
  { bg: 'transparent', ring: 'rgb(var(--c-muted) / 0.4)', title: 'Clutch : the card is off' },
  { bg: 'rgb(var(--c-accent))', ring: 'rgb(var(--c-accent))', title: 'Following : the clutch is engaged, the value follows the feature' },
  { bg: 'transparent', ring: 'rgb(var(--c-text) / 0.75)', title: 'Held : the clutch is let go, the value stays where it was' },
  { bg: 'transparent', ring: 'rgb(var(--c-muted) / 0.45)', title: 'Held : the clutch’s hand (or face, or body) is out of view, or the body camera is off' }
]
function ClutchDot({ index }: { index: number }): JSX.Element {
  const ref = useRef<HTMLSpanElement | null>(null)
  useEffect(() => {
    let raf = 0
    let shown = -1
    const paint = (): void => {
      const el = ref.current
      const st = modEngine.clutchState(index)
      if (el && st !== shown) {
        shown = st
        const d = CLUTCH_DOT[st] ?? CLUTCH_DOT[0]
        el.style.background = d.bg
        el.style.boxShadow = `inset 0 0 0 1.5px ${d.ring}`
        el.title = d.title
        el.dataset.clutch = String(st)
      }
      raf = requestAnimationFrame(paint)
    }
    raf = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(raf)
  }, [index])
  return <span ref={ref} className="h-2 w-2 shrink-0 rounded-full" />
}

// ── Controllers (engine/controlBus.ts) : the Controller type's input, a takeover ──

/** What is learned on a modulator input, said short ('' : nothing) :
 *  "<midi|osc|note>|<what>". The session's mapping first (it wins on its input). */
function learnedOn(s: ReturnType<typeof useStore.getState>, id: string): string {
  const sm = s.sessionMidiMap[id], so = s.sessionOscMap[id]
  const mb = sm ?? s.midiMap[id], ob = so ?? s.oscMap[id]
  if (mb) return `${mb.kind === 'note' ? 'note' : 'midi'}|${describeBinding(mb)}${sm ? ' · session' : ''}`
  if (ob) return `osc|${ob.address}${ob.arg > 0 ? ` #${ob.arg + 1}` : ''}${so ? ' · session' : ''}`
  return ''
}

/** The header's ✋ : a takeover of this modulator by a control. Lit : one is
 *  learned; click : the card's takeover side (and back). Learn (L) on it
 *  learns the control straight away. */
function TakeButton({ index, open, onToggle }: { index: number; open: boolean; onToggle: () => void }): JSX.Element {
  const id = `mod:take:${index}`
  const learned = useStore((s) => learnedOn(s, id))
  return (
    <span className="relative flex shrink-0">
      <MidiLearnOverlay id={id} />
      <button
        onClick={onToggle}
        className={`shrink-0 rounded px-1 font-mono text-[9px] ${open ? 'bg-accent2/20 text-accent2 ring-1 ring-accent2' : learned ? 'bg-accent2/15 text-accent2' : 'bg-panel3/60 text-muted hover:text-accent'}`}
        title={`Takeover : a MIDI or OSC control takes this modulator over while you play it, then hands it back to its own motion (every parameter bound to it follows)${learned ? ` · now : ${learned.slice(learned.indexOf('|') + 1)}` : ' · none learned yet'}. Click : ${open ? 'back to its own settings' : 'its takeover settings'}`}
      >
        ✋
      </button>
    </span>
  )
}

/** A modulator input's rows : the control learned on it (learn · forget), then
 *  how it plays. A fader : smoothing (and, for a takeover, how long it holds
 *  after your hand stops and how long the glide back takes). A note : its
 *  envelope (attack, release) and whether its velocity counts. */
function InputRows({ index, which }: { index: number; which: 'in' | 'take' }): JSX.Element {
  const m = useStore((s) => s.composition.modulators[index])
  const update = useStore((s) => s.updateModulator)
  const id = `mod:${which}:${index}`
  const learned = useStore((s) => learnedOn(s, id))
  const armed = useStore((s) => s.midiLearnMode && s.midiLearnTarget === id)
  const kind = learned ? learned.slice(0, learned.indexOf('|')) : ''
  const what = learned ? learned.slice(learned.indexOf('|') + 1) : ''
  const take = which === 'take'
  const c: ControlInputConfig | TakeoverConfig = take ? { ...DEFAULT_TAKEOVER, ...(m.takeover ?? {}) } : { ...DEFAULT_CONTROLLER, ...(m.controller ?? {}) }
  const set = (p: Partial<TakeoverConfig>): void =>
    take ? update(index, { takeover: { ...(c as TakeoverConfig), ...p } }) : update(index, { controller: { ...c, ...p } })
  const note = kind === 'note'
  const st = useStore.getState
  // the Controller's own input can be a value of another dataflou node
  const mesh = take ? undefined : m.mesh
  const meshOn = useDataflouStatus().running
  const meshLearn = useMeshLearning() === `mod:${index}`
  return (
    <>
      <Row label={take ? 'TAKE' : 'INPUT'} title={take
        ? 'The control that takes this modulator over : learn, then move a fader, a knob or hit a pad (MIDI or OSC). Also /opsia/mod/' + (index + 1) + '/take'
        : 'The control this modulator is : learn, then move a fader, a knob or hit a pad (MIDI or OSC). Also /opsia/mod/' + (index + 1) + '/in'}>
        <span className="relative flex min-w-0 flex-1">
          <MidiLearnOverlay id={id} />
          {mesh ? (
            <span className="min-w-0 flex-1 truncate font-mono text-[9px] text-accent2" title={`Played by the dataflou mesh : ${mesh.path} on another node${learned ? ` · also ${what}` : ''}`}>
              ◈ {mesh.label}
            </span>
          ) : (
            <span className={`min-w-0 flex-1 truncate font-mono text-[9px] ${armed || meshLearn ? 'text-accent2' : learned ? 'text-accent' : 'text-muted'}`} title={learned ? what : 'none learned yet'}>
              {armed ? 'move a control…' : meshLearn ? 'move it on the mesh…' : learned ? what : 'none'}
            </span>
          )}
        </span>
        {!take && meshOn && !mesh && (
          <button
            onClick={() =>
              void learnFromMesh(`mod:${index}`).then((r) => {
                if (r) update(index, { mesh: { sku: r.sku, path: r.path, label: meshName(r.path, r.label) } })
              })
            }
            className={`shrink-0 rounded px-1 font-mono text-[9px] ${meshLearn ? 'animate-pulse bg-accent2/20 text-accent2 ring-1 ring-accent2' : 'bg-panel3/60 text-muted hover:text-accent2'}`}
            title={meshLearn ? 'Listening to the dataflou mesh : move the thing (click : stop)' : 'Learn from the dataflou mesh : move something on another node (a glove axis) and it plays this modulator'}
          >
            ◈
          </button>
        )}
        {mesh && (
          <button onClick={() => update(index, { mesh: undefined })} className="shrink-0 px-0.5 font-mono text-[9px] text-muted hover:text-danger" title="Forget the mesh value">
            ✕
          </button>
        )}
        {!mesh && (
        <button
          onClick={() => (armed ? (st().learnOnce ? st().setMidiLearnMode(false) : st().setMidiLearnTarget(null)) : st().learnModInput(id))}
          className={`shrink-0 rounded px-1 font-mono text-[9px] ${armed ? 'bg-accent2/20 text-accent2 ring-1 ring-accent2' : 'bg-panel3/60 text-muted hover:text-accent'}`}
          title={armed ? 'Listening : move a control (click : stop)' : 'Learn : move a control, MIDI or OSC, and it is this input (where Learn into points : this computer or this session)'}
        >
          {armed ? '…' : 'learn'}
        </button>
        )}
        {learned && !mesh && (
          <button onClick={() => st().forgetModInput(id)} className="shrink-0 px-0.5 font-mono text-[9px] text-muted hover:text-danger" title="Forget this control">
            ✕
          </button>
        )}
      </Row>
      {note ? (
        <>
          <MiniSlider label="A" name="Attack : how fast a hit rises" value={c.attackMs} min={0} max={10000} onChange={(v) => set({ attackMs: v })} />
          <MiniSlider label="R" name={take ? 'Release : how long it takes to hand back' : 'Release : how long it falls after the note ends'} value={c.releaseMs} min={0} max={20000} onChange={(v) => set({ releaseMs: v })} />
          <Row label="VEL" title="On : how hard you hit sets how far it goes. Off : always all the way">
            <button
              onClick={() => set({ velocity: !c.velocity })}
              className={`rounded px-1 py-0.5 font-mono text-[9px] ${c.velocity ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'}`}
            >
              {c.velocity ? 'velocity' : 'full'}
            </button>
          </Row>
        </>
      ) : (
        <>
          {take && (
            <>
              <SliderRow label="HOLD" value={(c as TakeoverConfig).holdMs} min={100} max={20000} log integer
                title="How long the control keeps the modulator after your hand stops (ms)"
                onChange={(v) => set({ holdMs: v })} />
              <SliderRow label="BACK" value={(c as TakeoverConfig).backMs} min={50} max={30000} log integer
                title="Then, how long the glide back to the modulator's own motion takes (ms)"
                onChange={(v) => set({ backMs: v })} />
            </>
          )}
          <SliderRow label="SMOOTH" value={c.smooth} min={0} max={0.99}
            title="Softens the control's steps : 0 follows at once, →1 glides"
            onChange={(v) => set({ smooth: v })} />
        </>
      )}
    </>
  )
}

function Row({
  label,
  title,
  children
}: {
  label: string
  title?: string
  children: ReactNode
}): JSX.Element {
  return (
    <div className="flex min-w-0 items-center gap-1" title={title}>
      <span
        className={`w-10 shrink-0 font-mono text-[9px] text-muted ${
          title ? 'cursor-help underline decoration-dotted underline-offset-2' : ''
        }`}
        title={title}
      >
        {label}
      </span>
      {children}
    </div>
  )
}

// The audio modulator's frequency band : it listens only between LO and HI (Hz).
// 0 to 20000 is the whole sound. Read on the live spectrum (the audio input, or
// the Audio Layer when the audio tab listens to it); a clip's sound carries
// features only, so the band waits while FROM is a clip.
const HZ_HELP =
  'The frequency band it listens to, in Hz : every feature (level, flux, transient, centroid, band, pitch, noisiness) is read only between these two. ' +
  '0 to 20000 is the whole sound. A kick : 40 to 120; a voice : 200 to 3000; hats : 6000 to 16000. Centroid reads where the energy sits inside the band. ' +
  'With OSC as the source there is no spectrum : the band is ignored and the whole sound is read.'
// The track is logarithmic, 20 Hz to 20 kHz (each octave the same length : a linear
// track gave the lows, where kicks and voices live, a few pixels); its far left is 0.
const HZ_LO = 20
const hzToPos = (hz: number): number => (hz <= HZ_LO ? 0 : Math.log(hz / HZ_LO) / Math.log(AUDIO_HZ_MAX / HZ_LO))
const posToHz = (p: number): number => (p <= 0.002 ? 0 : Math.round(HZ_LO * Math.pow(AUDIO_HZ_MAX / HZ_LO, Math.min(1, p))))
// 40 · 160 · 2.5k · 16k : short enough to sit beside the track
const hzLabel = (hz: number): string =>
  hz < 1000 ? String(Math.round(hz)) : hz < 10000 ? `${(hz / 1000).toFixed(1).replace(/\.0$/, '')}k` : `${Math.round(hz / 1000)}k`

function HzRow({ lo, hi, clip, onChange }: { lo: number; hi: number; clip: boolean; onChange: (lo: number, hi: number) => void }): JSX.Element {
  const title = clip ? `${HZ_HELP} Not while it listens to a clip (FROM) : a clip's sound has no spectrum to cut.` : HZ_HELP
  const track = useRef<HTMLDivElement>(null)
  const drag = useRef<'lo' | 'hi' | null>(null)
  const pLo = hzToPos(lo), pHi = hzToPos(hi)
  // under the pointer, focused or dragged : its band is drawn on the audio tab's
  // spectrum (a bracket), kept up to date as it moves
  const hot = useRef(false)
  useEffect(() => { if (hot.current && !clip) setHzFocus({ lo, hi }) })
  useEffect(() => () => { if (hot.current) setHzFocus(null) }, [])
  const heat = (on: boolean): void => {
    if (on === hot.current) return
    hot.current = on
    setHzFocus(on && !clip ? { lo, hi } : null)
  }
  // the pointer's place on the track, 0..1 (the rect, not the device pixels : the UI
  // zoom is CSS zoom)
  const at = (clientX: number): number => {
    const r = track.current?.getBoundingClientRect()
    return r && r.width > 0 ? Math.max(0, Math.min(1, (clientX - r.left) / r.width)) : 0
  }
  const move = (which: 'lo' | 'hi', p: number): void => {
    const hz = posToHz(p)
    if (which === 'lo') onChange(Math.min(hz, hi), hi)
    else onChange(lo, Math.max(hz, lo))
  }
  const key = (which: 'lo' | 'hi') => (e: React.KeyboardEvent): void => {
    const step = e.shiftKey ? 0.1 : 0.02
    const p = which === 'lo' ? pLo : pHi
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); move(which, Math.max(0, p - step)) }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); move(which, Math.min(1, p + step)) }
  }
  const thumb = 'absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent outline-none focus-visible:ring-1 focus-visible:ring-accent'
  return (
    <Row label="HZ" title={title}>
      <div className="contents" onPointerEnter={() => heat(true)} onPointerLeave={() => { if (!drag.current) heat(false) }}
        onFocus={() => heat(true)} onBlur={() => heat(false)}>
      {/* the thumbs travel on an inner track inset by half a thumb, so neither end
          spills over the readout */}
      <div
        className={`h-3.5 min-w-0 flex-1 touch-none select-none px-[5px] ${clip ? 'pointer-events-none opacity-40' : 'cursor-pointer'}`}
        title={`${title} Drag either end; double-click : the whole sound (0 to 20000).`}
        onPointerDown={(e) => {
          if (clip || e.button !== 0) return
          const p = at(e.clientX)
          // the nearer thumb (between them, the nearer one; on one spot, the side moved toward)
          const which = Math.abs(p - pLo) < Math.abs(p - pHi) || (pLo === pHi && p < pLo) ? 'lo' : 'hi'
          drag.current = which
          e.currentTarget.setPointerCapture(e.pointerId)
          move(which, p)
        }}
        onPointerMove={(e) => { if (drag.current) move(drag.current, at(e.clientX)) }}
        onPointerUp={(e) => { drag.current = null; if (!e.currentTarget.matches(':hover')) heat(false) }}
        onPointerCancel={() => { drag.current = null; heat(false) }}
        onDoubleClick={() => { if (!clip) onChange(0, AUDIO_HZ_MAX) }}
      >
        <div ref={track} className="relative h-full w-full">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-border" />
        <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-accent/70" style={{ left: `${pLo * 100}%`, width: `${Math.max(0, pHi - pLo) * 100}%` }} />
        <div role="slider" tabIndex={clip ? -1 : 0} aria-label="Lowest frequency" aria-valuemin={0} aria-valuemax={AUDIO_HZ_MAX} aria-valuenow={Math.round(lo)}
          className={thumb} style={{ left: `${pLo * 100}%` }} onKeyDown={key('lo')} />
        <div role="slider" tabIndex={clip ? -1 : 0} aria-label="Highest frequency" aria-valuemin={0} aria-valuemax={AUDIO_HZ_MAX} aria-valuenow={Math.round(hi)}
          className={thumb} style={{ left: `${pHi * 100}%` }} onKeyDown={key('hi')} />
        </div>
      </div>
      <span className={`ml-0.5 w-[50px] shrink-0 whitespace-nowrap text-right font-mono text-[9px] tabular-nums ${clip ? 'text-muted/50' : 'text-text'}`}
        title={`${Math.round(lo)} to ${Math.round(hi)} Hz`}>
        {hzLabel(lo)}–{hzLabel(hi)}
      </span>
      </div>
    </Row>
  )
}

function NumRow({
  label, value, min, max, integer, onChange
}: {
  label: string; value: number; min: number; max: number; integer?: boolean
  onChange: (v: number) => void
}): JSX.Element {
  return (
    <Row label={label}>
      <BoundedNumberInput
        value={value}
        min={min}
        max={max}
        integer={integer}
        onChange={onChange}
        className="input ml-auto px-1 py-0.5 text-right text-[10px]"
      />
    </Row>
  )
}

// One ADSR segment : hair-thin label, slider, editable readout. These used to
// sit TWO-UP, which left the slider narrower than its own thumb and effectively
// undraggable. One per row gives it real travel, and four rows fit because an
// envelope card carries no clock row. The value is STORED in ms and shown in
// SECONDS: five digits of milliseconds will not fit beside a slider, and
// seconds is the readable unit for an envelope anyway.
function MiniSlider({
  label, name, value, min, max, onChange
}: {
  label: string; name: string; value: number; min: number; max: number
  onChange: (v: number) => void
}): JSX.Element {
  const help = name + ' : ' + (value / 1000).toFixed(2) + ' s'
  return (
    <div className="flex min-w-0 items-center gap-1" title={help}>
      <span className="w-2.5 shrink-0 cursor-help font-mono text-[9px] text-muted" title={help}>
        {label}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 flex-1 accent-accent"
        title={help}
      />
      {/* Four characters at most (the box is as wide as that) : two decimals
          under 10 s (maxFrac drops trailing zeros, so 0.55 s reads "0.55", not
          "0.6"), one from 10 s ("12.5"), read per value. A raw ms/1000 would read
          "1.073"; the row's tooltip keeps the exact figure. */}
      <BoundedNumberInput
        value={value / 1000}
        min={min / 1000}
        max={max / 1000}
        maxFrac={secondsFrac}
        onChange={(v) => onChange(Math.round(v * 1000))}
        className="input shrink-0 px-0.5 py-0.5 text-right text-[9px]"
      />
    </div>
  )
}

// An envelope time's decimals, in seconds : two under 10 s, one from 10 s.
const secondsFrac = (s: number): number => (s >= 10 ? 1 : 2)

// Spastic's HOLD : 0 (the far left) = off, it stays up until the next throw;
// else a log track over 5 ms … 10 s.
const HOLD_MIN = 5
const HOLD_MAX = 10000
function SpasticHoldRow({ index }: { index: number }): JSX.Element {
  const m = useStore((s) => s.composition.modulators[index])
  const update = useStore((s) => s.updateModulator)
  const ms = Math.max(0, m.spasticHold ?? 0)
  const pos = ms <= 0 ? 0 : Math.max(0.001, Math.min(1, Math.log(Math.max(HOLD_MIN, ms) / HOLD_MIN) / Math.log(HOLD_MAX / HOLD_MIN)))
  const title =
    'HOLD : how long each throw stays up before it drops straight back to the bottom, in ' +
    'milliseconds. The rate then only sets WHEN it may rise (once in a while, as the coin ' +
    'decides); the time up is this. 0 (far left) = off : it stays up until the next throw.'
  return (
    <Row label="HOLD" title={title}>
      <input
        type="range" min={0} max={1} step={0.001} value={pos}
        onChange={(e) => {
          const p = Number(e.target.value)
          update(index, { spasticHold: p <= 0 ? 0 : Math.round(HOLD_MIN * Math.pow(HOLD_MAX / HOLD_MIN, p)) })
        }}
        className="min-w-0 flex-1 accent-accent"
        title={title}
      />
      <BoundedNumberInput
        value={ms}
        min={0}
        max={HOLD_MAX}
        integer
        onChange={(v) => update(index, { spasticHold: v })}
        className="input shrink-0 px-0.5 py-0.5 text-right text-[9px]"
      />
    </Row>
  )
}

function SliderRow({
  label, value, min, max, step = 0.01, title, integer, log, onChange
}: {
  label: string; value: number; min: number; max: number; step?: number; title?: string
  integer?: boolean
  // Log track : a linear slider over 50…120000 ms puts everything usable in the
  // first 2% of its travel. The readout box stays linear either way.
  log?: boolean
  onChange: (v: number) => void
}): JSX.Element {
  const useLog = !!log && min > 0
  const toPos = (v: number): number => (useLog ? Math.log10(Math.max(min, v)) : v)
  const emit = (p: number): void => {
    const v = useLog ? Math.pow(10, p) : p
    onChange(integer ? Math.round(v) : v)
  }
  return (
    <Row label={label} title={title}>
      <input
        type="range"
        min={toPos(min)}
        max={toPos(max)}
        step={useLog ? 0.001 : step}
        value={toPos(value)}
        onChange={(e) => emit(Number(e.target.value))}
        className="min-w-0 flex-1 accent-accent"
        title={title}
      />
      {/* Every slider carries an editable numeric readout, shown to at most
          three decimals so a slider landing on 0.079577… doesn't clip. */}
      <BoundedNumberInput
        value={value}
        min={min}
        max={max}
        integer={integer}
        maxFrac={3}
        onChange={onChange}
        className="input shrink-0 px-0.5 py-0.5 text-right text-[9px]"
      />
    </Row>
  )
}


// ── Live meter : one rAF per meter, direct style writes ───────────────
function Meter({ index }: { index: number }): JSX.Element {
  const barRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    let raf = 0
    let dim = false
    const paint = (): void => {
      const el = barRef.current
      if (el) {
        el.style.width = `${Math.round(modEngine.values[index] * 100)}%`
        // a body card's clutch let go : the bar dims while the value holds
        const held = modEngine.clutchState(index) >= 2
        if (held !== dim) {
          dim = held
          el.style.opacity = held ? '0.35' : ''
        }
      }
      raf = requestAnimationFrame(paint)
    }
    raf = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(raf)
  }, [index])
  return (
    <div className="h-1 w-full shrink-0 overflow-hidden rounded bg-panel3/50">
      <div ref={barRef} className="h-full bg-accent/80" style={{ width: '0%' }} />
    </div>
  )
}

// What a binding's shaping does, in a few words (the chip's tooltip).
function shapeSummary(s: import('@shared/types').ModShape): string {
  const ops: Record<string, string> = { add: '+', sub: '−', mul: '×', min: 'min', max: 'max' }
  const parts: string[] = []
  if (s.with?.length && s.op) parts.push(`combined ${ops[s.op]} ${s.with.map((m) => `M${m + 1}`).join(', ')}`)
  if ((s.threshold ?? 0) > 0) parts.push(`threshold ${s.threshold!.toFixed(2)} (${s.thresholdMode === 'gate' ? 'gate' : 'cut'})`)
  if (s.integrate === 'flow') parts.push(`integrated (flow ${s.rate ?? 0.25}/s, ${s.ends === 'wrap' ? 'wrap' : 'bounce'})`)
  if (s.integrate === 'step') parts.push(`integrated (a notch of ${s.step ?? 0.125} per hit, ${s.ends === 'wrap' ? 'wrap' : 'bounce'})`)
  return `Shaped : ${parts.join(' · ')}`
}

/** A modulation or Macro destination in a few words (the chips of the Modulation
 *  and Macro rows). */
export function describeModTarget(t: ModTarget, composition: CompositionState): string {
  // a color's part : its word after the color (tint hue)
  const ch = partOf(t)
  const part = ch ? ` ${PART_WORD[ch]}` : ''
  if (t.kind === 'source') return `L${t.layer + 1}·${t.slot} ${t.input}${part}`
  if (t.kind === 'bgSource') return `BG ${t.input}${part}`
  if (t.kind === 'meta') {
    const name = composition.metaKnobs[t.knob]?.name ?? `Knob ${t.knob + 1}`
    return `MACRO K${t.knob + 1} (${name})`
  }
  if (t.kind === 'sonify') return t.param.startsWith('space.') ? `SPACE ${t.param.slice(6).replace('.', ' ')}` : `SONIFY ${t.param}`
  if (t.kind === 'layer') {
    // `vary` is a trigger, so it is named as one : the row fires on a
    // crossing rather than holding a value, which the panel should not hide.
    const f = t.field === 'mix' ? 'A/B mix' : t.field === 'harmony' ? 'A/B hue' : t.field === 'vary' ? 'vary ▸' : t.field
    return `L${t.layer + 1} ${f}`
  }
  if (t.kind === 'bg') return `BG ${t.field === 'depth' ? 'shadow' : t.field}`
  if (t.kind === 'fire') return `${fireLabel(t.id)} ▸`
  if (t.kind === 'dome') return `Dome ${DOME_MOD_RANGE[t.field].label}`
  if (t.kind === 'outx') return `Output ${OUTX_MOD_RANGE[t.field].label}`
  if (t.kind === 'world') return 'World amount'
  if (t.kind === 'cue') return 'Cue fader'
  if (t.kind === 'au') return auLabel(t)
  if (t.kind === 'cx') {
    const s = useStore.getState().complexOut
    return `${(findSlice(s, t.who)?.slice ?? s.screens.find((x) => x.id === t.who))?.name ?? 'Screen (gone)'} ${CX_MOD_RANGE[t.field].label}`
  }
  if (t.kind === 'light') {
    const rig = useStore.getState().lightRig
    if (t.fixture.startsWith('grp:')) {
      const g = rig.groups.find((x) => `grp:${x.id}` === t.fixture)
      return `${g ? g.name : 'Group'} fader`
    }
    const f = t.fixture ? rig.fixtures.find((x) => x.id === t.fixture) : null
    return `${t.fixture ? (f ? f.name : 'Light') : 'Lights'} ${LIGHT_MOD_RANGE[t.field].label}`
  }
  const inst =
    t.scope.kind === 'master'
      ? composition.master.find((f) => f.id === t.instId)
      : t.scope.kind === 'background'
        ? composition.background?.fx.find((f) => f.id === t.instId)
        : (composition.layers[t.scope.layer] ? layerRackOf(composition.layers[t.scope.layer], t.scope.kind) : undefined)?.find((f) => f.id === t.instId)
  const fxName = inst?.shaderId ? (SHADER_BY_ID[inst.shaderId]?.name ?? '?') : '?'
  const where =
    t.scope.kind === 'master' ? 'MST' : t.scope.kind === 'background' ? 'BG' : `L${t.scope.layer + 1}${t.scope.kind === 'loop' ? ' loop' : ''}`
  const inputLabel = t.input === FX_OPACITY_INPUT ? 'opacity' : fxUnitDesc(t.input)?.label ?? t.input
  return `${where}·${fxName} ${inputLabel}${part}`
}

// ── Matrix summary : every assignment, with depth + remove ────────────
function MatrixSummary(): JSX.Element {
  const matrix = useStore((s) => s.composition.modMatrix)
  const composition = useStore((s) => s.composition)
  const describe = (a: (typeof matrix)[number]): string => describeModTarget(a.target, composition)
  const removeAssignment = useStore((s) => s.removeAssignment)
  const setAssignmentDepth = useStore((s) => s.setAssignmentDepth)
  const toggleAssignmentMuted = useStore((s) => s.toggleAssignmentMuted)


  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
      {matrix.map((a) => (
        <span
          key={a.id}
          onClick={() => toggleAssignmentMuted(a.id)}
          className={`flex cursor-pointer items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] transition-opacity ${
            a.muted ? 'border-border/50 bg-panel2/40 opacity-50' : 'border-border bg-panel2 hover:border-accent/50'
          }`}
          title={a.muted ? `${describe(a)} : off. Click to turn it on.` : `${describe(a)} : click to turn it off (depth and binding are kept)`}
        >
          <span className={a.muted ? 'text-muted' : 'text-accent'}>M{a.mod + 1}</span>
          {shapeActive(a.shape) && (
            <span className="text-accent2" title={shapeSummary(a.shape!)}>⌇</span>
          )}
          <span className={`max-w-[160px] truncate text-muted ${a.muted ? 'line-through' : ''}`}>
            {describe(a)}
          </span>
          <input
            type="range"
            min={-10}
            max={10}
            step={0.05}
            value={a.depth}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setAssignmentDepth(a.id, Number(e.target.value))}
            onDoubleClick={(e) => {
              e.stopPropagation()
              setAssignmentDepth(a.id, 0.5)
            }}
            className="w-14 accent-accent"
            title={`Depth ${a.depth.toFixed(2)} (bipolar). Double-click : 0.5`}
          />
          <button
            onClick={(e) => {
              e.stopPropagation()
              removeAssignment(a.id)
            }}
            className="text-muted hover:text-danger"
            title="Remove assignment"
          >
            ×
          </button>
        </span>
      ))}
    </div>
  )
}
