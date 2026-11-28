// Colorize's sixteen colors as one strip (fx/Colorize.fs, inputs c1 .. c16) :
// the table as cells, darks at the left, each a swatch to click and recolor,
// its M under it (a level's hue, saturation and brightness modulate as any
// color's), the levels LEVELS skips shown faded (fewer bands take their colors
// evenly through the table). Above it, a menu of the named tables
// (colorTables.ts) and two helpers : run the levels between the first and the
// last as an even ramp, and reverse the table.
// Each level can be made persistent (right-click), as every other control.

import { useEffect, useRef } from 'react'
import type { ModTarget } from '@shared/types'
import { modTargetKey, useStore } from '../store'
import { ColorModButton, useColorParts } from './AutoControls'
import { controlKey } from '../modKey'
import { liveColorValues } from '../engine/modulation'
import { registerLiveOverlay } from './liveOverlay'
import { PinZone } from './Pin'
import { COLOR_TABLES, COLORIZE_KEYS, tableName, tableOf, type RGB } from '../shaders/isf/colorTables'

type Values = Record<string, number | number[]>

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)
const hex = (c: RGB): string =>
  '#' + c.map((x) => Math.round(clamp01(x) * 255).toString(16).padStart(2, '0')).join('')

function LevelMod({ target, label }: { target: ModTarget; label: string }): JSX.Element {
  const { targets, bound } = useColorParts(target, true)
  return <ColorModButton targets={targets} bound={bound} label={label} />
}

export function ColorTableStrip({
  values,
  onChange,
  modTargetFor
}: {
  values: Values
  onChange: (name: string, value: number | number[]) => void
  modTargetFor: (input: string) => ModTarget
}): JSX.Element {
  const colors = tableOf(values)
  const n = Math.max(2, Math.min(16, Math.floor((typeof values.levels === 'number' ? values.levels : 16) + 0.5)))
  const named = tableName(values)
  // the levels read : n bands, taken evenly through the sixteen (Colorize.fs band())
  const used = new Set(Array.from({ length: n }, (_, k) => Math.floor((k * 15) / (n - 1) + 0.5)))
  const setAll = (cols: RGB[]): void => cols.forEach((c, i) => onChange(COLORIZE_KEYS[i], [c[0], c[1], c[2], 1]))

  // A driven level (a modulator or a Macro knob on one of its parts) : its swatch
  // follows the color played, one shared rAF (never React).
  const levelKeys = COLORIZE_KEYS.map((k) => modTargetKey(modTargetFor(k))).join()
  const driven = useStore((s) => {
    const keys = new Set(levelKeys.split(','))
    return (
      s.composition.modMatrix.some((a) => keys.has(controlKey(a.target))) ||
      s.composition.metaKnobs.some((k) => k.destinations.some((d) => keys.has(controlKey(d))))
    )
  })
  const swatchRefs = useRef<Array<HTMLLabelElement | null>>([])
  const baseRef = useRef(colors)
  baseRef.current = colors
  useEffect(() => {
    if (!driven) return
    const keys = levelKeys.split(',')
    let drawn = ''
    const stop = registerLiveOverlay({
      paint: () => {
        const cols = baseRef.current.map((c, i) => {
          const live = liveColorValues.get(keys[i])
          return live ? ([live[0], live[1], live[2]] as RGB) : c
        })
        const sig = cols.map(hex).join()
        if (sig === drawn) return
        drawn = sig
        cols.forEach((c, i) => {
          const el = swatchRefs.current[i]
          if (el) el.style.background = hex(c)
        })
      }
    })
    return () => {
      stop()
      baseRef.current.forEach((c, i) => {
        const el = swatchRefs.current[i]
        if (el) el.style.background = hex(c)
      })
    }
  }, [driven, levelKeys])

  return (
    <div className="flex flex-col gap-1 px-2 pb-1 pt-1.5">
      <div className="flex items-center gap-1.5">
        <span className="w-14 shrink-0 font-mono text-[9px] uppercase tracking-wide text-muted" title="The sixteen colors the picture is read through, darks at the left">table</span>
        <select
          className="input select-compact w-40 px-1 py-0.5 text-[11px]"
          value={named ?? ''}
          onChange={(e) => {
            const t = COLOR_TABLES.find((x) => x.name === e.target.value)
            if (t) setAll(t.colors)
          }}
          title="Put one of the named tables in (all sixteen levels)"
        >
          {!named && <option value="">(your own)</option>}
          {COLOR_TABLES.map((t) => (
            <option key={t.name} value={t.name}>{t.name}</option>
          ))}
        </select>
        <button
          className="rounded border border-border bg-panel2 px-1.5 font-mono text-[10px] leading-4 text-muted hover:text-text"
          onClick={() => {
            const a = colors[0], b = colors[15]
            setAll(colors.map((_, i) => a.map((x, j) => x + (b[j] - x) * (i / 15)) as RGB))
          }}
          title="Make the levels between the first and the last an even ramp between those two colors"
        >
          ramp
        </button>
        <button
          className="rounded border border-border bg-panel2 px-1.5 font-mono text-[10px] leading-4 text-muted hover:text-text"
          onClick={() => setAll(colors.map((_, i) => colors[15 - i]))}
          title="Reverse the table : the lights' colors go to the darks"
        >
          reverse
        </button>
      </div>
      {/* the sixteen levels */}
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}>
        {colors.map((c, i) => (
          <PinZone key={i} pin={modTargetKey(modTargetFor(COLORIZE_KEYS[i]))} label={`level ${i + 1}`}>
            <label
              ref={(el) => { swatchRefs.current[i] = el }}
              className={`relative h-[18px] cursor-pointer overflow-hidden rounded-sm border border-border hover:border-accent ${used.has(i) ? '' : 'opacity-30'}`}
              style={{ background: hex(c) }}
              title={`level ${i + 1}${i === 0 ? ' (darks)' : i === 15 ? ' (lights)' : ''} : ${hex(c)}${used.has(i) ? '' : ` (not read at ${n} levels)`} : click to pick its color`}
            >
              <input
                type="color"
                value={hex(c)}
                onChange={(e) => {
                  const h = e.target.value
                  const rgb = [1, 3, 5].map((o) => parseInt(h.slice(o, o + 2), 16) / 255)
                  onChange(COLORIZE_KEYS[i], [...rgb, 1])
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
          </PinZone>
        ))}
      </div>
      {/* each level's M, under it */}
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}>
        {COLORIZE_KEYS.map((k, i) => (
          <div key={k} className="flex justify-center">
            <LevelMod target={modTargetFor(k)} label={`level ${i + 1}`} />
          </div>
        ))}
      </div>
    </div>
  )
}
