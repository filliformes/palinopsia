// The quantize menu beside the Morph time : what a scene recall, a chain step,
// a layer's next source, its A↔B crossfade, Generate and the cue's TAKE wait
// for (launch.ts) : now (as before), the next beat, bar or two bars of the
// shared beat clock. While something waits, the box shows how many, and its
// ring closes as the soonest one lands; a right-click drops what waits.

import { useState, type MouseEvent } from 'react'
import { useStore } from '../store'
import { LAUNCH_Q_LABEL, LAUNCH_QS, cancelLaunches } from '../launch'
import { LaunchRing, usePendingLaunches } from './LaunchRing'
import { ContextMenu } from './ContextMenu'
import { MidiLearnOverlay } from './MidiLearnOverlay'
import type { LaunchQuantize } from '@shared/types'

export function LaunchQMenu(): JSX.Element {
  const q = useStore((s) => s.launchQ)
  const setQ = useStore((s) => s.setLaunchQ)
  const waiting = usePendingLaunches()
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const first = waiting.length ? waiting.reduce((a, b) => (b.at < a.at ? b : a)) : null
  return (
    <div className="relative flex min-w-0 items-center gap-1">
      <MidiLearnOverlay id="transport:launchq" />
      <span
        className="font-mono text-[10px] text-muted"
        title="Launch on the beat : a scene recall, a chain step, a layer's next source, its A↔B crossfade, Generate and the cue's TAKE wait for the next beat, bar or two bars of the tempo (Ableton Link's bar while it is enabled, a MIDI clock followed), then morph from there. now : at once, as before. Right-click : drop what waits."
      >
        LAND
      </span>
      <span
        className="relative flex"
        onContextMenu={(e: MouseEvent) => {
          e.preventDefault()
          setMenu({ x: e.clientX, y: e.clientY })
        }}
      >
        <select
          className={`input select-compact w-[4.6rem] text-[10px] ${q !== 'off' ? '!border-accent2/70 text-accent2' : ''}`}
          value={q}
          onChange={(e) => setQ(e.target.value as LaunchQuantize)}
          title={
            waiting.length
              ? `Waiting for the beat : ${waiting.map((w) => w.label).join(' · ')} (right-click : drop)`
              : `Launches land ${q === 'off' ? 'at once' : `on the next ${LAUNCH_Q_LABEL[q]}`}`
          }
        >
          {LAUNCH_QS.map((v) => (
            <option key={v} value={v}>
              {LAUNCH_Q_LABEL[v]}
            </option>
          ))}
        </select>
        {first && <LaunchRing k={first.key} />}
        {waiting.length > 1 && (
          <span className="pointer-events-none absolute -right-1 -top-1.5 rounded bg-accent2 px-0.5 font-mono text-[8px] leading-tight text-black">{waiting.length}</span>
        )}
      </span>
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          header="Launch on the beat"
          items={[
            ...waiting.map((w) => ({ label: `${w.label} : waits`, disabled: true })),
            { label: waiting.length ? 'Drop what waits' : 'Nothing waits', disabled: !waiting.length, onClick: () => cancelLaunches() }
          ]}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  )
}
