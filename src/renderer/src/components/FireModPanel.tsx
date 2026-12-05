// FireModPanel : a dice's or a Vary's modulation (right-click the button →
// Modulate…). A modulator presses the button each time it rises past its middle
// (modulation.ts flushFireEdges → fireButtons.ts), the way a click does : timed
// to Morph or not, as the button is. The panel shows the drive against the
// firing line, the timed-to-Morph state, the bindings (M1..M8, each with how
// often it may press, its shaping : combine, threshold, integrate) and the Macro
// knobs, and removes them all.

import { useEffect, useRef, useState } from 'react'
import type { ModTarget } from '@shared/types'
import { AssignRow } from './AutoControls'
import { modTargetKey } from '../modKey'
import { liveModValues } from '../engine/modulation'
import { fireCount, subscribeFires } from '../fireButtons'
import { setDiceTimed, useDiceTimed, type TimedWord } from '../diceTimed'
import { useStore } from '../store'
import { useShallow } from 'zustand/react/shallow'

export function FireModPanel({ target, buttonKey, word }: { target: ModTarget; buttonKey: string; word: TimedWord }): JSX.Element {
  const key = modTargetKey(target)
  const bound = useStore(useShallow((s) => s.composition.modMatrix.filter((a) => modTargetKey(a.target) === key)))
  const onMacro = useStore((s) => s.composition.metaKnobs.some((k) => k.destinations.some((d) => modTargetKey(d) === key)))
  const timed = useDiceTimed(buttonKey)
  const morphMs = useStore((s) => s.morphMs)
  const fillRef = useRef<HTMLDivElement | null>(null)
  const [fired, setFired] = useState(0)
  // the drive, live (the modulation path writes it each frame), straight to the DOM
  useEffect(() => {
    let raf = 0
    const tick = (): void => {
      const v = liveModValues.get(key)
      const el = fillRef.current
      if (el) el.style.width = `${Math.round(Math.max(0, Math.min(1, v ?? 0)) * 100)}%`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [key])
  // each press a modulator makes : the "fired" mark lights a moment
  useEffect(() => {
    let last = fireCount(buttonKey)
    let t: ReturnType<typeof setTimeout> | null = null
    const off = subscribeFires(() => {
      const n = fireCount(buttonKey)
      if (n === last) return
      last = n
      setFired((f) => f + 1)
      if (t) clearTimeout(t)
      t = setTimeout(() => setFired(0), 180)
    })
    return () => {
      off()
      if (t) clearTimeout(t)
    }
  }, [buttonKey])
  const removeAll = (): void => {
    const st = useStore.getState()
    st.composition.modMatrix.filter((a) => modTargetKey(a.target) === key).forEach((a) => st.removeAssignment(a.id))
    st.composition.metaKnobs.forEach((k, i) => {
      if (k.destinations.some((d) => modTargetKey(d) === key)) st.toggleMetaDest(i, target)
    })
  }
  const secs = (morphMs / 1000).toFixed(morphMs < 10000 ? 1 : 0)
  return (
    <div className="flex w-[318px] flex-col gap-1.5 px-2 pb-1 pt-1.5 text-[11px]" data-fire-mod={buttonKey}>
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="w-8 shrink-0 font-mono text-[9px] uppercase text-muted">drive</span>
        <div className="relative h-2.5 min-w-0 flex-1 overflow-hidden rounded bg-bg" title="What drives it now : it presses the button as this crosses the line going up (and waits for it to fall under 0.4)">
          <div ref={fillRef} className="absolute inset-y-0 left-0 bg-accent/55" style={{ width: '0%' }} />
          <div className="absolute inset-y-0 left-1/2 w-0.5 bg-accent2" />
        </div>
        <span className={`w-12 shrink-0 text-right font-mono text-[9px] ${fired ? 'text-accent2' : 'text-muted/50'}`}>▲ fired</span>
      </div>
      <button
        onClick={() => setDiceTimed(buttonKey, !timed)}
        className={`flex min-w-0 items-center gap-1.5 text-left ${timed ? 'text-success' : 'text-muted hover:text-text'}`}
        title={`Click : ${timed ? 'each press lands at once' : `each press fades in over the Morph time`} (the same switch as the right-click row ${word} timed to Morph)`}
      >
        <span className="w-8 shrink-0 font-mono text-[9px] uppercase text-muted">morph</span>
        {timed
          ? morphMs > 20
            ? `✓ timed to Morph : each press fades in over ${secs} s`
            : '✓ timed to Morph (Morph is 0 : it lands at once)'
          : '○ lands at once (click : timed to Morph)'}
      </button>
      <AssignRow target={target} bound={bound} trigger />
      <div className="flex items-center justify-between font-mono text-[9px] text-muted">
        <span>fires on each rise · its shaping : ⌇ on a row</span>
        <button
          onClick={removeAll}
          disabled={!bound.length && !onMacro}
          className="rounded px-1 text-danger hover:bg-danger/15 disabled:opacity-30"
          title="Remove every modulator and Macro knob from this button"
        >
          remove
        </button>
      </div>
    </div>
  )
}
