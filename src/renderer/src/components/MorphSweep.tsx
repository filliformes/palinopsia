// The Morph time drawn on a button (morphSweep.ts) : Black's line
// (BlackButton.tsx) on every press that moves the show over the Morph time.
//   · a wide button (Randomize, Vary, a scene, New, Generate) : a line runs
//     clockwise round its edge from the middle of its top, as Black's does;
//   · a small one (a dice) : a hand from its center turns once clockwise from
//     twelve o'clock, the face it has swept faintly lit behind it.
// Each takes the press's time and is gone when the move has landed. Timed from
// the press, not the mount : the panel drawn again, it goes on where it was.
// Put it inside a positioned box (relative, absolute) : it covers the box.

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { morphSweep, morphSweepVersion, subscribeMorphSweeps, type Sweep } from '../morphSweep'

export function MorphSweep({ k, shape = 'auto' }: { k: string; shape?: 'auto' | 'edge' | 'hand' }): JSX.Element | null {
  useSyncExternalStore(subscribeMorphSweeps, morphSweepVersion)
  const s = morphSweep(k)
  if (!s || performance.now() - s.at >= s.ms) return null
  // a new line at each press (a press mid-way starts it over)
  return <Line key={s.at} s={s} shape={shape} />
}

interface Box {
  w: number
  h: number
  /** the border's left / top width (the line lies on it) */
  bl: number
  bt: number
  /** corner radii : top-left, top-right, bottom-right, bottom-left */
  r: [number, number, number, number]
}

// The box's edge as one path, clockwise from the middle of its top (Black's,
// BlackButton.tsx, with each corner its own radius : a button joined to its
// chevron keeps that side square), inset by `s` so it lies on the border.
function edgeOf(w: number, h: number, s: number, [tl, tr, br, bl]: Box['r']): string {
  const x0 = s, y0 = s, x1 = w - s, y1 = h - s
  const arc = (r: number, x: number, y: number): string => (r > 0 ? `A ${r} ${r} 0 0 1 ${x} ${y}` : `L ${x} ${y}`)
  return [
    `M ${w / 2} ${y0}`,
    `H ${x1 - tr}`, arc(tr, x1, y0 + tr),
    `V ${y1 - br}`, arc(br, x1 - br, y1),
    `H ${x0 + bl}`, arc(bl, x0, y1 - bl),
    `V ${y0 + tl}`, arc(tl, x0 + tl, y0),
    `H ${w / 2}`
  ].join(' ')
}

function Line({ s, shape }: { s: Sweep; shape: 'auto' | 'edge' | 'hand' }): JSX.Element | null {
  const ref = useRef<SVGSVGElement>(null)
  const [box, setBox] = useState<Box | null>(null)
  const [elapsed] = useState(() => Math.max(0, performance.now() - s.at))
  const [done, setDone] = useState(false)
  // the box's border box, in layout pixels (the UI zoom scales the line with it)
  useLayoutEffect(() => {
    const b = ref.current?.parentElement
    if (!b) return
    const cs = getComputedStyle(b)
    const px = (v: string): number => parseFloat(v) || 0
    setBox({ w: b.offsetWidth, h: b.offsetHeight, bl: px(cs.borderLeftWidth), bt: px(cs.borderTopWidth), r: [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => Math.min(px(v), 8)) as Box['r'] })
  }, [])
  if (done) return null
  const hand = box ? (shape === 'auto' ? box.w <= box.h * 1.6 : shape === 'hand') : false
  const ms = Math.round(s.ms)
  const delay = -Math.round(elapsed)
  const end = (): void => setDone(true)
  return (
    <svg
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute overflow-visible"
      style={{ left: -(box?.bl ?? 0), top: -(box?.bt ?? 0), zIndex: 1 }}
      width={box?.w ?? 0}
      height={box?.h ?? 0}
      data-morph-sweep={hand ? 'hand' : 'edge'}
    >
      {box && !hand && (
        <path
          d={edgeOf(box.w, box.h, Math.max(1, box.bl), box.r)}
          pathLength={1}
          fill="none"
          stroke="rgb(var(--c-text))"
          strokeWidth={2}
          strokeDasharray="1 1"
          style={{ strokeDashoffset: 1, animation: `black-fade-line ${ms}ms linear ${delay}ms forwards` }}
          onAnimationEnd={end}
        />
      )}
      {box && hand && <Hand box={box} ms={ms} delay={delay} onEnd={end} />}
    </svg>
  )
}

function Hand({ box, ms, delay, onEnd }: { box: Box; ms: number; delay: number; onEnd: () => void }): JSX.Element {
  const cx = box.w / 2, cy = box.h / 2
  const R = Math.max(2, Math.min(box.w, box.h) / 2 - 1.5)
  return (
    <>
      {/* the face swept so far : a dash of a circle as thick as its radius, from twelve */}
      <circle
        cx={cx}
        cy={cy}
        r={R / 2}
        transform={`rotate(-90 ${cx} ${cy})`}
        pathLength={1}
        fill="none"
        stroke="rgb(var(--c-text) / 0.16)"
        strokeWidth={R}
        strokeDasharray="1 1"
        style={{ strokeDashoffset: 1, animation: `black-fade-line ${ms}ms linear ${delay}ms forwards` }}
      />
      <line
        x1={cx}
        y1={cy}
        x2={cx}
        y2={cy - R}
        stroke="rgb(var(--c-text))"
        strokeWidth={1.5}
        strokeLinecap="round"
        style={{ transformOrigin: `${cx}px ${cy}px`, animation: `morph-hand ${ms}ms linear ${delay}ms forwards` }}
        onAnimationEnd={onEnd}
      />
      <circle cx={cx} cy={cy} r={1.2} fill="rgb(var(--c-text))" />
    </>
  )
}
