// The cue strip, above the scene chips : two decks on one fader (cue.ts). The
// scene playing sits at one end of the fader, the cued one at the other, each
// with its still; moving the fader takes the picture toward the cue and back
// (by hand : the fader, a MIDI / OSC control, a Macro knob, its M), and at the
// cue's end the cue is taken. TAKE sends it on the next bar instead (or on the
// Launch quantize when one is set), morphing from where the fader left it.
// After a take at the top, the next cue sits at the other end.

import { useState } from 'react'
import type { ModTarget } from '@shared/types'
import { modTargetKey, useStore } from '../store'
import { AssignContext, AssignRow, ModButton, useBound } from './AutoControls'
import { MidiLearnOverlay } from './MidiLearnOverlay'
import { LaunchRing } from './LaunchRing'
import { cueAmount, cueWaiting, stepCue } from '../cue'

const CUE_TARGET: ModTarget = { kind: 'cue', field: 'mix' }

function Still({ url, label, dim }: { url?: string; label: string; dim?: boolean }): JSX.Element {
  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-sm border border-border bg-black ${dim ? 'opacity-50' : ''}`} style={{ width: 48, height: 27 }} title={label}>
      {url ? (
        <img src={url} alt="" draggable={false} className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center px-0.5 text-center font-mono text-[7px] leading-tight text-muted">{label}</span>
      )}
    </span>
  )
}

export function CueStrip(): JSX.Element {
  const cue = useStore((s) => s.cue)
  const scenes = useStore((s) => s.scenes)
  const activeId = useStore((s) => s.activeSceneId)
  const setMix = useStore((s) => s.setCueMix)
  const takeCue = useStore((s) => s.takeCue)
  const armCue = useStore((s) => s.armCue)
  useStore((s) => s.thumbsVersion)
  const key = modTargetKey(CUE_TARGET)
  const bound = useBound(key)
  const [open, setOpen] = useState(false)
  const cued = cue.sceneId ? scenes.find((s) => s.id === cue.sceneId) : undefined
  const playing = activeId ? scenes.find((s) => s.id === activeId) : undefined
  const t = cueAmount(cue.mix, cue.end)
  const wait = cued && cueWaiting()
  const now = <Still url={playing?.thumb} label={playing ? playing.name : 'what plays'} />
  const next = <Still url={cued?.thumb} label={cued ? cued.name : 'Shift+click a scene'} dim={!cued} />
  return (
    <AssignContext.Provider value={{ onAssign: () => setOpen((o) => !o), activeKey: open ? key : null }}>
      <div className="relative flex min-w-0 flex-wrap items-center gap-1.5">
        <span
          className="font-mono text-[9px] uppercase tracking-wide text-muted"
          title="The cue : Shift+click a scene (or right-click : Cue as the next scene) to put it on the cue. The fader takes the picture from the scene playing toward the cue and back, by hand (never on a timer) : at the cue's end it is taken. TAKE sends it on the next bar instead. After a take at the top, the next cue sits at the other end of the fader : two decks on one fader. Fader, TAKE and the arrows are MIDI / OSC learnable (/opsia/cue/...); the fader takes a Macro knob or a modulator (M)."
        >
          cue
        </span>
        <span className="relative flex">
          <MidiLearnOverlay id="cue:prev" />
          <button onClick={() => stepCue(-1)} className="rounded border border-border bg-panel2 px-1 py-0.5 font-mono text-[10px] text-muted hover:text-accent2" title="Cue the scene before (MIDI-learnable)">‹</button>
        </span>
        <span className="relative flex">
          <MidiLearnOverlay id="cue:next" />
          <button onClick={() => stepCue(1)} className="rounded border border-border bg-panel2 px-1 py-0.5 font-mono text-[10px] text-muted hover:text-accent2" title="Cue the scene after (MIDI-learnable)">›</button>
        </span>
        {cue.end === 1 ? now : next}
        <span className="relative flex">
          <MidiLearnOverlay id="cue:mix" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.001}
            value={cue.mix}
            onChange={(e) => setMix(Number(e.target.value))}
            className="w-28 min-w-0 accent-accent2"
            title={
              !cued
                ? 'The cue fader : cue a scene first (Shift+click its chip)'
                : wait
                  ? 'Bring the fader back to the end the scene playing sits at : the cue then follows it'
                  : `${Math.round(t * 100)} % of the way to “${cued.name}” : at the end it is taken`
            }
          />
        </span>
        {cue.end === 1 ? next : now}
        <ModButton target={CUE_TARGET} bound={bound} label="Cue fader" />
        <span className="relative flex">
          <MidiLearnOverlay id="fire:cuetake" />
          <button
            onClick={takeCue}
            disabled={!cued}
            className={`btn relative px-2 py-0.5 text-[11px] ${cued ? 'text-accent2' : 'opacity-40'}`}
            title={cued ? `TAKE : “${cued.name}” on the next bar (or the Launch quantize), from where the fader has brought the picture` : 'TAKE : cue a scene first'}
          >
            TAKE
            {cued && <LaunchRing k="scene" tag={cued.id} />}
          </button>
        </span>
        {cued && (
          <button onClick={() => armCue(null)} className="font-mono text-[10px] text-muted hover:text-danger" title="Take the scene off the cue">
            ×
          </button>
        )}
        {wait && <span className="font-mono text-[9px] text-accent2">fader to {cue.end === 1 ? 'the left' : 'the right'} first</span>}
        {open && (
          <div className="absolute right-0 top-full z-50 mt-1 w-[360px] rounded border border-border bg-panel p-2 shadow-lg">
            <AssignRow target={CUE_TARGET} bound={bound} />
          </div>
        )}
      </div>
    </AssignContext.Provider>
  )
}
