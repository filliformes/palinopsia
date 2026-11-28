// The countdown ring of a press waiting for the beat (launch.ts) : a line runs
// round the button that fired it, clockwise from the top, and closes as the
// beat or bar it lands on comes (Black's line, BlackButton.tsx, drawn by the
// beat clock instead of a fixed time). Gone once it lands or is replaced.
// Put it inside a `relative` box : it covers the box's border.

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { launchProgress, onLaunchChange, pendingLaunch, pendingLaunches, type PendingLaunch } from '../launch'

/** The press of kind `k` waiting (for `tag` only, when given), re-read on every
 *  change of the queue. */
export function usePendingLaunch(k: string, tag?: string): PendingLaunch | null {
  return useSyncExternalStore(onLaunchChange, () => pendingLaunch(k, tag))
}

/** Every press waiting (the quantize menu's count). */
export function usePendingLaunches(): PendingLaunch[] {
  const snap = useRef<PendingLaunch[]>([])
  return useSyncExternalStore(onLaunchChange, () => {
    const now = pendingLaunches()
    const same = now.length === snap.current.length && now.every((p, i) => p === snap.current[i])
    if (!same) snap.current = now
    return snap.current
  })
}

export function LaunchRing({ k, tag, radius = 2 }: { k: string; tag?: string; radius?: number }): JSX.Element | null {
  const p = usePendingLaunch(k, tag)
  return p ? <Ring p={p} radius={radius} /> : null
}

function Ring({ p, radius }: { p: PendingLaunch; radius: number }): JSX.Element {
  const ref = useRef<SVGSVGElement>(null)
  const path = useRef<SVGPathElement>(null)
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  // the box in layout pixels (the UI zoom scales the line with it)
  useLayoutEffect(() => {
    const b = ref.current?.parentElement
    if (b) setBox({ w: b.offsetWidth, h: b.offsetHeight })
  }, [])
  // drawn by the beat clock, straight onto the path (no React per frame)
  useEffect(() => {
    let raf = 0
    const step = (): void => {
      const el = path.current
      if (el) el.style.strokeDashoffset = String(1 - launchProgress(p))
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [p])
  const w = box?.w ?? 0, h = box?.h ?? 0, s = 1, r = radius
  const d = box
    ? [
        `M ${w / 2} ${s}`, `H ${w - s - r}`, `A ${r} ${r} 0 0 1 ${w - s} ${s + r}`,
        `V ${h - s - r}`, `A ${r} ${r} 0 0 1 ${w - s - r} ${h - s}`,
        `H ${s + r}`, `A ${r} ${r} 0 0 1 ${s} ${h - s - r}`,
        `V ${s + r}`, `A ${r} ${r} 0 0 1 ${s + r} ${s}`, `H ${w / 2}`
      ].join(' ')
    : ''
  return (
    <svg ref={ref} aria-hidden className="pointer-events-none absolute overflow-visible" style={{ left: -1, top: -1 }} width={w} height={h}>
      <title>{`Waits for the ${p.at - p.from <= 1.01 ? 'beat' : 'bar'} : ${p.label}`}</title>
      {box && (
        <path
          ref={path}
          d={d}
          pathLength={1}
          fill="none"
          stroke="rgb(var(--c-accent2))"
          strokeWidth={2}
          strokeDasharray="1 1"
          style={{ strokeDashoffset: 1 - launchProgress(p) }}
        />
      )}
    </svg>
  )
}
