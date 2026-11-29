// The key sequencer's card (Sonify seq view, under the effects sequencer) :
// play / dice / reset and the key now in its header, then the mode, the clock
// (rate, every with its M and vary, chance, glide), the optional Euclidean
// rhythm, the pool of keys the generative modes choose from and the chosen
// mode's own rows (List's keys, Picture's own keys). Folds to its header. Built
// from the Voices view's parts (sonifyUi.tsx). Engine : audio/soniKeySeq.ts.
// The Seq page shows the same sequencer as one of its lanes (`lane`) : the
// same rows in three columns (now, the clock, the keys), its header the lane's.
// One store : an edit in either shows in the other at once.

import { useEffect, useRef, type ReactNode } from 'react'
import type { SoniKeyMode, SoniKeySeq, SoniKeyStep, SonifyModParam } from '@shared/types'
import { modTargetKey, useStore } from '../store'
import { SCALE_ABBR, SCALE_LABEL, SCALE_ORDER } from '../audio/sonify'
import { NOTE_NAMES, KEY_MODES, euclidHit, everyToPos, isScale, posToEvery } from '../audio/soniKeyModel'
import { SONI_RATES, RATE_LABEL, soniBeats } from '../audio/soniClock'
import { keySeqNext, keySeqPhase, keySeqWaitMs } from '../audio/soniKeySeq'
import { Shell, Row, RangeRow, Stepper, IconBtn, Divider, Seg, Toggle, CardGrip, useCardSpace, chipBig, sonifyCovered, LiveNum, spaceGap } from './sonifyUi'
import { ownerWindow } from './ownerWindow'
import { KeySeqVisual } from './KeySeqVisual'
import { registerLiveOverlay } from './liveOverlay'

const EVERY_KEY = modTargetKey({ kind: 'sonify', param: 'keyEvery' })
const fmtMs = (ms: number): string => {
  if (ms >= 60000) {
    const s = Math.round(ms / 1000)
    return `${Math.floor(s / 60)}m${s % 60 ? String(s % 60).padStart(2, '0') : ''}`
  }
  return ms >= 1000 ? (ms / 1000).toFixed(ms >= 10000 ? 0 : 1) + 's' : Math.round(ms) + 'ms'
}
/** VARY's reach as shown : off, else the span of a wait in Everys (0.50–2.0×). */
const fmtVary = (v: number): string => {
  if (v <= 0.005) return 'off'
  const n = Math.pow(4, v)
  return `${(1 / n).toFixed(2)}–${n.toFixed(1)}×`
}

/** Written keys (List's, or Picture's own) : root, scale, octave each; the key
 *  playing ringed. */
function KeyRows({ steps, len, list, playing }: { steps: SoniKeyStep[]; len: number; list: 'steps' | 'picSteps'; playing: (i: number) => boolean }): JSX.Element {
  const setStep = useStore((s) => s.setSoniKeyStep)
  return (
    <>
      {steps.slice(0, len).map((st, i) => (
        <div key={i} className={`flex min-w-0 items-center gap-1.5 rounded px-0.5 py-0.5 ${playing(i) ? 'bg-accent/20 ring-1 ring-accent' : ''}`}>
          <span className="w-[52px] shrink-0 font-mono text-[9px] uppercase text-muted">key {i + 1}</span>
          <select className="input select-compact w-12 text-[10px]" value={st.root} onChange={(e) => setStep(i, { root: Number(e.target.value) }, list)} title="The root">
            {NOTE_NAMES.map((n, r) => <option key={n} value={r}>{n}</option>)}
          </select>
          <select className="input select-compact min-w-0 flex-1 text-[10px]" value={st.scale} onChange={(e) => setStep(i, { scale: e.target.value }, list)} title="The scale">
            {SCALE_ORDER.map((sc) => <option key={sc} value={sc}>{SCALE_LABEL[sc]}</option>)}
          </select>
          <Stepper value={st.oct} min={1} max={6} onChange={(v) => setStep(i, { oct: v }, list)} title="The root octave (3 = no shift) : the whole instrument moves up or down" />
        </div>
      ))}
    </>
  )
}


const MODE_INFO: Record<SoniKeyMode, { name: string; hint: string; icon: ReactNode }> = {
  list: {
    name: 'list',
    hint: 'List : the keys you write below, played forward, back and forth, or drifting at random',
    icon: <path d="M2 3h8M2 6h8M2 9h8" />
  },
  circle: {
    name: 'circle',
    hint: 'Circle : a walk on the circle of fifths, toward the sharps or the flats, sometimes a hop to the relative major or minor',
    icon: (<><circle cx="6" cy="6" r="4.2" /><circle cx="6" cy="1.8" r="0.9" fill="currentColor" /><circle cx="9.6" cy="3.9" r="0.6" fill="currentColor" /></>)
  },
  affinity: {
    name: 'affinity',
    hint: 'Affinity : the next key chosen by the notes it shares with this one, from smooth (many shared notes) to jarring (few)',
    icon: (<><circle cx="4.4" cy="6" r="3.2" /><circle cx="7.6" cy="6" r="3.2" /></>)
  },
  pivot: {
    name: 'pivot',
    hint: 'Pivot : the same notes on a new tonic (C major to D dorian), or the same tonic in a brighter or darker mode',
    icon: (<><path d="M9.6 6a3.6 3.6 0 1 1-1.05-2.55" /><path d="M8.9 1.7v2.1h-2.1" /><circle cx="6" cy="6" r="0.8" fill="currentColor" /></>)
  },
  picture: {
    name: 'picture',
    hint: 'Picture : the picture picks the key. Its color the root around the circle of fifths, its brightness the mood (bright lydian to dark phrygian)',
    icon: (<><rect x="1.5" y="2.5" width="9" height="7" rx="1" /><path d="M2.5 8.5l2.5-2.5 2 2 1.4-1.4 1.6 1.6" /></>)
  }
}

/** The card's dice and reset (its header; the Seq page's keys lane too). */
export function KeySeqDice(): JSX.Element {
  const mode = useStore((s) => s.soniKeySeq.mode)
  const picList = useStore((s) => s.soniKeySeq.mode === 'picture' && s.soniKeySeq.picKeys === 'list')
  const randomizeSteps = useStore((s) => s.randomizeSoniKeySteps)
  const reset = useStore((s) => s.resetSoniKeySeq)
  return (
    <>
      <IconBtn
        dice="dice:keyseq"
        steps
        onClick={() => (mode === 'list' ? randomizeSteps('steps') : picList ? randomizeSteps('picSteps') : keySeqNext(true))}
        title={mode === 'list' ? 'New keys for the list, drawn from the pool' : picList ? "New keys for the picture's list, drawn from the pool" : 'A fresh key from the pool now, and the walk forgets where it has been'}
      >🎲</IconBtn>
      <IconBtn onClick={reset} title="Reset the key sequencer to its defaults">↺</IconBtn>
    </>
  )
}

/** The key sequencer : composes the root, scale and octave of the whole Sonify
 *  instrument over time. */
export function SonifyKeySequencer({ onWidth, chip, assignBox, lane = false }: {
  onWidth?: (dx: number, done: boolean) => void
  /** Sonify's M chip for a parameter, and the binding row it opens (SonifyPage). */
  chip?: (p: SonifyModParam) => JSX.Element
  assignBox?: (...ps: SonifyModParam[]) => JSX.Element | null
  /** Drawn as the Seq page's keys lane : three columns, no header of its own. */
  lane?: boolean
}): JSX.Element {
  const [space, setSpace, resetSpace] = useCardSpace('key')
  // (the lane folds with its lane, never with the card)
  const folded = useStore((s) => !lane && !!s.collapsed['soni-keyseq'])
  const toggleSection = useStore((s) => s.toggleSection)
  // EVERY swung by a modulator : its thumb follows (its readout too, LiveNum)
  const everyModulated = useStore((s) => s.composition.modMatrix.some((a) => a.target.kind === 'sonify' && a.target.param === 'keyEvery'))
  const everyMacro = useStore((s) => s.composition.metaKnobs.some((k) => k.destinations.some((d) => d.kind === 'sonify' && d.param === 'keyEvery')))
  const everyRef = useRef<HTMLInputElement | null>(null)
  useEffect(() => {
    if (!(everyModulated || everyMacro) || !everyRef.current) return
    return registerLiveOverlay({ el: everyRef.current, key: EVERY_KEY, format: (x) => String(x) })
  }, [everyModulated, everyMacro, folded])
  const ks = useStore((s) => s.soniKeySeq)
  const set = useStore((s) => s.setSoniKeySeq)
  const setOn = useStore((s) => s.setSoniKeySeqOn)
  const curStep = useStore((s) => s.soniKeyCur)
  const root = useStore((s) => s.sonify.root)
  const scale = useStore((s) => s.sonify.scale)
  const oct = useStore((s) => s.sonify.rootOct ?? 3)

  // The clock's progress toward the next change (a thin bar under the key), and
  // in free time the wait running (EVERY as modulated, times VARY's draw).
  const barRef = useRef<HTMLDivElement | null>(null)
  const waitRef = useRef<HTMLSpanElement | null>(null)
  useEffect(() => {
    // (on the frames of the window it is in : the Sonify page may have its own)
    const view = ownerWindow(barRef.current ?? waitRef.current)
    let id = 0
    const f = (): void => {
      id = view.requestAnimationFrame(f)
      if (sonifyCovered(barRef.current ?? waitRef.current)) return
      const p = keySeqPhase(performance.now(), soniBeats())
      if (barRef.current) barRef.current.style.width = p < 0 ? '0%' : `${(p * 100).toFixed(1)}%`
      if (waitRef.current) {
        const w = keySeqWaitMs()
        const t = w > 0 ? fmtMs(w) : ''
        if (waitRef.current.textContent !== t) waitRef.current.textContent = t
      }
    }
    id = view.requestAnimationFrame(f)
    return () => view.cancelAnimationFrame(id)
  }, [folded])

  const p = (patch: Partial<SoniKeySeq>): void => set(patch)
  const picList = ks.mode === 'picture' && ks.picKeys === 'list'
  // the pool : what the generative modes choose from (not List, nor Picture on its own keys)
  const generative = ks.mode !== 'list' && !picList
  const onCuts = ks.mode === 'picture' && ks.picSource === 'cuts'
  const toggleScale = (sc: string): void => {
    const has = ks.poolScales.includes(sc)
    if (has && ks.poolScales.length === 1) return // a pool always keeps one scale
    p({ poolScales: has ? ks.poolScales.filter((x) => x !== sc) : [...ks.poolScales, sc] })
  }
  const toggleRoot = (i: number): void => {
    const roots = ks.poolRoots.map((on, j) => (j === i ? !on : on))
    if (!roots.some(Boolean)) return // and one root
    p({ poolRoots: roots })
  }

  // now : the key, the mode, the mode as it thinks
  const nowRows = (
    <>
      <Row label="key" hint="The key every Sonify voice plays in now (root, scale, octave). The thin bar fills toward the next change.">
        {/* the scale's name (not its id), cut short before the bar is squeezed */}
        <span className="min-w-0 shrink truncate font-mono text-[10px] text-accent" title={`${NOTE_NAMES[root]} ${isScale(scale) ? SCALE_LABEL[scale] : scale}, octave ${oct}`}>{NOTE_NAMES[root]} {isScale(scale) ? SCALE_LABEL[scale] : scale} <span className="text-muted">· oct {oct}</span></span>
        <span className="h-[3px] min-w-[32px] flex-1 overflow-hidden rounded bg-panel3/60">
          <span ref={barRef} className="block h-full bg-accent2" style={{ width: '0%' }} />
        </span>
        {ks.rate === 'free' && !onCuts && (ks.freeVary > 0 || everyModulated) && (
          <span ref={waitRef} className="w-9 shrink-0 text-right font-mono text-[9px] text-accent2" title="This wait : Every as a modulator has it now, times the draw of vary" />
        )}
      </Row>
      {/* the five modes, the card's full width (a tab strip) */}
      <div className="grid grid-cols-5 gap-1" title="How the next key is chosen">
        {KEY_MODES.map((m) => (
          <button
            key={m} onClick={() => p({ mode: m })} title={MODE_INFO[m].hint}
            className={`${chipBig(ks.mode === m).replace('text-[9px]', 'text-[8px]')} flex min-w-0 flex-col items-center gap-1 px-0 py-1.5`}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">{MODE_INFO[m].icon}</svg>
            <span className="max-w-full truncate">{MODE_INFO[m].name}</span>
          </button>
        ))}
      </div>

      {/* each mode drawn as it thinks (in the Seq page's lane, kept low : the
          lane's column is wider than the card) */}
      {lane ? (
        <div className="[&_svg]:max-h-[170px]">
          <KeySeqVisual />
        </div>
      ) : (
        <KeySeqVisual />
      )}
    </>
  )
  // the clock
  const clockRows = (
    <>
      <Row label="rate" hint={onCuts ? 'Picture on cuts : the scene cuts set the time, not a clock' : 'How often a change may fall : beats or bars of the composition tempo (in phase with the effects sequencer), or free time'}>
        <select
          className="input select-compact min-w-0 flex-1 text-[10px]" value={ks.rate} disabled={onCuts}
          onChange={(e) => p({ rate: e.target.value as SoniKeySeq['rate'] })}
          title="How often a change may fall"
        >
          {SONI_RATES.map((r) => <option key={r} value={r}>{RATE_LABEL[r]}</option>)}
        </select>
      </Row>
      {ks.rate === 'free' && !onCuts && (
        <>
          <Row label="every" hint="How often a change may fall, in free time (250 ms to 5 min). Its M binds a modulator or a Macro knob : the time between changes then moves with it">
            <input
              ref={everyRef}
              type="range" min={0} max={1} step={0.002} value={everyToPos(ks.freeMs)}
              onChange={(e) => p({ freeMs: Math.round(posToEvery(Number(e.target.value))) })}
              onDoubleClick={() => p({ freeMs: 5000 })}
              className={`min-w-0 flex-1 ${everyModulated ? 'accent-accent2' : 'accent-accent'}`}
              title={`Every ${fmtMs(ks.freeMs)} (double-click : 5 s)${everyModulated ? ' : modulated (drag sets the base)' : ''}`}
            />
            <LiveNum liveKey={EVERY_KEY} value={everyToPos(ks.freeMs)} fmt={(v) => fmtMs(posToEvery(v))} className={`w-12 shrink-0 text-right font-mono text-[9px] ${everyModulated ? 'text-accent2' : 'text-muted'}`} />
            {chip?.('keyEvery')}
          </Row>
          {assignBox?.('keyEvery')}
          <RangeRow
            label="vary" value={ks.freeVary} min={0} max={1} step={0.01} neutral={0} onChange={(v) => p({ freeVary: v })}
            shown={fmtVary(ks.freeVary)}
            title="Each wait drawn at random around Every, between Every divided and multiplied by this (as many shorter waits as longer ones) : the changes stop falling at a steady pace. Off = always Every"
          />
        </>
      )}
      <RangeRow
        label="chance" value={ks.chance} min={0} max={1} step={0.01} neutral={1} onChange={(v) => p({ chance: v })}
        shown={`${Math.round(ks.chance * 100)}%`}
        title="The odds a change falls when the clock allows one : below 100% the key sometimes stays, and the changes stop sounding like a metronome"
      />
      <RangeRow
        label="glide" value={ks.glide} min={0} max={4} step={0.05} neutral={1} onChange={(v) => p({ glide: v })}
        shown={ks.glide > 0 ? `${ks.glide.toFixed(ks.glide < 1 ? 2 : 1)}s` : 'jump'}
        title="The pitches slide to the new key over this time (every voice : Spectra, Chord, Filter, the Ring bank, Orbit, Raster, the Collage resonators). 0 = they jump at once"
      />
      <Row label="euclid" hint="The changes fall on a Euclidean rhythm of the clock's ticks (pulses spread as evenly as they can over the steps) instead of on every tick">
        <Toggle on={ks.euclid} onClick={() => p({ euclid: !ks.euclid })} disabled={onCuts}>{ks.euclid ? 'on' : 'off'}</Toggle>
        {ks.euclid && (
          <>
            <Stepper value={ks.ePulses} min={1} max={ks.eSteps} onChange={(v) => p({ ePulses: v })} title="Pulses : how many of the steps carry a change" />
            <span className="font-mono text-[9px] text-muted">/</span>
            <Stepper value={ks.eSteps} min={2} max={16} onChange={(v) => p({ eSteps: v, ePulses: Math.min(ks.ePulses, v) })} title="Steps : the length of the rhythm, in clock ticks" />
            <Stepper value={ks.eRot} min={0} max={ks.eSteps - 1} onChange={(v) => p({ eRot: v })} title="Rotation : the same pattern starting later" suffix="↻" />
          </>
        )}
      </Row>
      {ks.euclid && (
        <Row label="" hint="The rhythm : a filled dot is a tick a change may fall on">
          <span className="flex flex-wrap items-center gap-[3px]">
            {Array.from({ length: ks.eSteps }, (_, i) => (
              <span key={i} className={`h-1.5 w-1.5 rounded-full ${euclidHit(i, ks.ePulses, ks.eSteps, ks.eRot) ? 'bg-accent' : 'bg-panel3'}`} />
            ))}
          </span>
        </Row>
      )}

    </>
  )
  // the pool : the keys the generative modes may choose (List plays its own,
  // Picture its own when it reads a list)
  const poolRows = generative ? (
    <>
      <Row label="roots" hint="The roots the sequencer may choose (List plays its own keys)">
        <div className="grid min-w-0 flex-1 grid-cols-6 gap-1">
          {NOTE_NAMES.map((n, i) => (
            <button key={n} onClick={() => toggleRoot(i)} className={`${chipBig(ks.poolRoots[i])} px-0`}>{n}</button>
          ))}
        </div>
      </Row>
      <Row label="scales" hint="The scales the sequencer may choose">
        {/* as many columns as keep a name whole ("dimWH" spilled past a 25 px chip) */}
        <div className="grid min-w-0 flex-1 grid-cols-[repeat(auto-fill,minmax(32px,1fr))] gap-1">
          {SCALE_ORDER.map((sc) => (
            <button key={sc} onClick={() => toggleScale(sc)} title={SCALE_LABEL[sc]} className={`${chipBig(ks.poolScales.includes(sc))} px-0`}>{SCALE_ABBR[sc]}</button>
          ))}
        </div>
      </Row>
    </>
  ) : null
  // the mode's own rows
  const modeRows = (
    <>
      {ks.mode === 'list' && (
        <>
          <Row label="order" hint="How the list is played">
            <Seg
              options={['forward', 'bounce', 'drift'] as const} value={ks.order} onChange={(o) => p({ order: o })}
              title={(o) => (o === 'forward' ? 'Play the keys in order, looping' : o === 'bounce' ? 'There and back : to the last key, then back to the first' : 'A random walk across the keys (bias leans it forward or back)')}
            />
            <Stepper value={ks.len} min={1} max={8} onChange={(v) => p({ len: v })} title="How many keys the list plays" />
          </Row>
          {ks.order === 'drift' && (
            <RangeRow label="bias" value={ks.bias} min={-100} max={100} step={1} neutral={0} onChange={(v) => p({ bias: v })} shown={ks.bias > 0 ? `+${ks.bias}` : `${ks.bias}`} title="The walk's lean : − toward earlier keys, + toward later ones, 0 = an even wander" />
          )}
          <KeyRows steps={ks.steps} len={ks.len} list="steps" playing={(i) => ks.on && curStep === i} />
        </>
      )}
      {ks.mode === 'circle' && (
        <>
          <RangeRow
            label="lean" value={ks.circBias} min={-1} max={1} step={0.01} neutral={0} onChange={(v) => p({ circBias: v })}
            shown={ks.circBias === 0 ? 'even' : ks.circBias > 0 ? `#${Math.round(ks.circBias * 100)}` : `b${Math.round(-ks.circBias * 100)}`}
            title="Which way the walk leans on the circle of fifths : toward the flats (F, Bb, Eb…) or the sharps (G, D, A…). Leaning, it keeps travelling; even, it wanders around home"
          />
          <Row label="leap" hint="The most fifths one change may move (1 = to a neighbor key, the smoothest)">
            <Seg options={[1, 2, 3] as const} value={ks.circLeap as 1 | 2 | 3} onChange={(n) => p({ circLeap: n })} title={(n) => `Up to ${n} fifth${n > 1 ? 's' : ''} per change`} />
          </Row>
          <RangeRow
            label="relative" value={ks.circRel} min={0} max={1} step={0.01} neutral={0.25} onChange={(v) => p({ circRel: v })}
            shown={`${Math.round(ks.circRel * 100)}%`}
            title="The odds of a hop to the relative major or minor instead (C major to A minor : the same notes, another home)"
          />
        </>
      )}
      {ks.mode === 'affinity' && (
        <>
          <RangeRow
            label="feel" value={ks.affSmooth} min={-100} max={100} step={1} neutral={50} onChange={(v) => p({ affSmooth: v })}
            shown={ks.affSmooth > 0 ? `+${ks.affSmooth}` : `${ks.affSmooth}`}
            title="Smooth (+) : the next key shares most of its notes with this one (a gentle move). Jarring (−) : as few as it can (a jolt). 0 = any key of the pool alike"
          />
          <Row label="memory" hint="What the walk remembers">
            <Toggle on={ks.affNoRepeat} onClick={() => p({ affNoRepeat: !ks.affNoRepeat })} title="Never return to one of the last few keys">no repeat</Toggle>
            <Toggle on={ks.affTour} onClick={() => p({ affTour: !ks.affTour })} title="Tour : visit every key of the pool once before any comes back">tour</Toggle>
          </Row>
        </>
      )}
      {ks.mode === 'pivot' && (
        <>
          <Row label="pivot" hint="What stays the same">
            <Seg
              options={['modes', 'tonic'] as const} value={ks.pivKind} onChange={(v) => p({ pivKind: v })}
              label={(v) => (v === 'modes' ? 'same notes' : 'same tonic')}
              title={(v) => (v === 'modes' ? 'The same notes, a new tonic : C major, D dorian, E phrygian, F lydian, A minor (from a major, minor or modal key; others keep their tonic)' : 'The same tonic, a new mode : C lydian, C major, C dorian, C minor, C phrygian…')}
            />
          </Row>
          <Row label="way" hint="Which way it pivots">
            <Seg
              options={['up', 'down', 'random'] as const} value={ks.pivDir} onChange={(d) => p({ pivDir: d })}
              label={(d) => (ks.pivKind === 'tonic' && d !== 'random' ? (d === 'up' ? 'brighter' : 'darker') : d)}
              title={(d) => (d === 'random' ? 'Any other one' : ks.pivKind === 'modes' ? `To the next degree ${d}` : d === 'up' ? 'Brighter each time' : 'Darker each time')}
            />
          </Row>
        </>
      )}
      {ks.mode === 'picture' && (
        <>
          <Row label="keys" hint="What the picture chooses from : the pool (every root ticked with every scale ticked), or only the keys you write below">
            <Seg
              options={['pool', 'list'] as const} value={ks.picKeys} onChange={(v) => p({ picKeys: v })}
              title={(v) => (v === 'pool' ? "The pool : the picture's color picks a root among the roots ticked, its light a mood among the scales ticked" : 'A list : only the keys written below. Its color picks the one whose root sits nearest on the circle of fifths, its light the one whose mood fits (the list\'s moods spread from bright to dark)')}
            />
            {picList && <Stepper value={ks.picLen} min={1} max={8} onChange={(v) => p({ picLen: v })} title="How many keys the picture chooses from" />}
          </Row>
          {picList && <KeyRows steps={ks.picSteps} len={ks.picLen} list="picSteps" playing={(i) => ks.on && ks.picSteps[i].root === root && ks.picSteps[i].scale === scale && ks.picSteps[i].oct === oct} />}
          <Row label="reads" hint="When the picture is read">
            <Seg
              options={['color', 'cuts'] as const} value={ks.picSource} onChange={(v) => p({ picSource: v })}
              title={(v) => (v === 'color' ? "On the clock : the picture's color and brightness choose the key (a gray picture keeps its root)" : 'At each scene cut (the whole picture changing at once), a new key read off the new picture')}
            />
          </Row>
          <RangeRow
            label="range" value={ks.picRange ?? 1} min={0} max={1} step={0.01} neutral={1} onChange={(v) => p({ picRange: v })}
            shown={`${Math.round((ks.picRange ?? 1) * 100)}%`} title="How far the picture's colors and light reach : 0 = the color wheel and the light as they are (a warm piece stays on the warm roots), 100 % = the piece's own range of colors and light, remembered over the last 40 s or so, spread over every root and every mood : a still picture stays, a shift of color walks the circle, a new palette moves far"
          />
          <RangeRow
            label="hold" value={ks.picHold} min={0} max={60} step={0.5} neutral={8} onChange={(v) => p({ picHold: v })}
            shown={`${ks.picHold}s`} title="The shortest a key stays : a busy picture cannot change it more often than this"
          />
        </>
      )}
    </>
  )
  const homeRow = (
    <Row label="home" hint="On stop, go back to the key it started from (or the last key you set by hand while it ran). Off : it stays where it is. A key set by hand while it runs becomes its home.">
      <Toggle on={ks.returnHome} onClick={() => p({ returnHome: !ks.returnHome })}>
        {ks.returnHome ? '↩ back home on stop' : 'stays on stop'}
      </Toggle>
    </Row>
  )

  // The Seq page's keys lane : the same rows in three columns (now, the clock,
  // the keys), the header the lane's own
  if (lane) {
    const gap = spaceGap(space)
    return (
      <div className="grid grid-cols-3 gap-x-6">
        <div className="flex min-w-0 flex-col" style={{ gap }}>{nowRows}</div>
        <div className="flex min-w-0 flex-col" style={{ gap }}>{clockRows}</div>
        <div className="flex min-w-0 flex-col" style={{ gap }}>
          {poolRows}
          {poolRows && <Divider />}
          {modeRows}
          <Divider />
          {homeRow}
        </div>
      </div>
    )
  }

  return (
    <Shell
      collapsed={folded}
      onCollapse={() => toggleSection('soni-keyseq')}
      title="Key sequencer"
      hint="Composes the root, scale and octave of every Sonify voice over time, on the composition tempo (in phase with the effects sequencer) or free time. The Seq page shows it too, as a lane : an edit in either shows in both."
      on={ks.on}
      onToggle={() => setOn(!ks.on)}
      toggleText={['■ stop', '▶ play']}
      toggleTitle="Play / stop the key sequencer : it changes the root, scale and octave of every Sonify voice over time"
      midiId="fire:keyseq"
      open
      roomy
      space={space}
      foot={onWidth ? <CardGrip space={space} onSpace={setSpace} onReset={resetSpace} onWidth={onWidth} /> : undefined}
      right={<KeySeqDice />}
    >
      {nowRows}
      <Divider />
      {clockRows}
      {poolRows && (
        <>
          <Divider />
          {poolRows}
        </>
      )}
      <Divider />
      {modeRows}
      <Divider />
      {homeRow}
    </Shell>
  )
}
