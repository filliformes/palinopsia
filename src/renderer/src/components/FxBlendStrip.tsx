// An effect unit's BLEND and AREA (fxUnit.ts) : one slim line under its header.
// At the default (normal, whole frame) it is the two menus alone; an area brings
// its few controls onto the same line (they wrap when the Inspector is narrow).
// Each is a control like any other : M to modulate, a Macro knob, pinnable,
// double-click to reset, its OSC address /opsia/.../fx/{i}/unit/<word>.
// Compact on purpose : every label is as wide as its word and every menu as
// wide as its longest choice (Vincent, 12-06 : "its brightness" was clipped);
// the sliders share what is left, so an area's whole set fits on one line
// in a normal Inspector and wraps only when it is narrow.

import type { FxBlendArea, ModTarget } from '@shared/types'
import { useLayoutEffect, useRef } from 'react'
import { Control } from './AutoControls'
import { blendAreaText, fxUnitControls, fxUnitValues } from '../fxUnit'

export function FxBlendStrip({
  ba,
  onChange,
  modTargetFor
}: {
  ba: FxBlendArea | undefined
  onChange: (name: string, value: number | number[]) => void
  modTargetFor?: (inputName: string) => ModTarget
}): JSX.Element {
  const values = fxUnitValues(ba)
  const set = blendAreaText(ba)
  const ref = useRef<HTMLDivElement | null>(null)
  const areaNow = Math.round(ba?.area ?? 0)
  // every menu as wide as its longest choice, measured in its own font by a
  // hidden span beside it (a canvas resolves a CSS font list such as
  // ui-monospace to another face, narrower, and clipped 'its brightness'),
  // plus its padding, its border and its arrow
  useLayoutEffect(() => {
    if (!ref.current) return
    for (const sel of ref.current.querySelectorAll('select')) {
      const cs = getComputedStyle(sel)
      const probe = document.createElement('span')
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:-9999px;top:0'
      probe.style.font = cs.font
      probe.style.letterSpacing = cs.letterSpacing
      sel.parentElement?.appendChild(probe)
      let text = 0
      for (const o of sel.options) { probe.textContent = o.text; text = Math.max(text, probe.getBoundingClientRect().width) }
      probe.remove()
      // (the span is measured on screen, CSS zoom included; the width is set in CSS px)
      const zoom = sel.getBoundingClientRect().width / Math.max(1, sel.offsetWidth)
      const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth)
      sel.style.width = `${Math.ceil(text / (zoom || 1) + pad + 18)}px`
    }
  }, [areaNow])
  return (
    <div
      ref={ref}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-panel2/40 px-2 py-1 [&_[data-dense-label]]:!w-auto [&_[data-dense-label]]:!overflow-visible"
      data-insp-blend
    >
      <span
        className={`shrink-0 font-mono text-[9px] uppercase tracking-wide ${set ? 'text-accent2' : 'text-muted'}`}
        title={
          'How this effect lands on what came in, and where it applies. Normal over the whole frame is the effect as it always was (and costs nothing).' +
          (set ? ` Now : ${set}.` : '')
        }
      >
        blend · area
      </span>
      {fxUnitControls(ba).map((inp) => (
        <div
          key={inp.name}
          // a menu and a switch keep their size; a slider shares the room left,
          // never so narrow it cannot be dragged, nor stretched across a whole line
          className={inp.type === 'float' ? 'min-w-[8.25rem] max-w-[15rem] flex-1 basis-36' : 'shrink-0 [&_select]:!flex-none'}
        >
          <Control inp={inp} value={values[inp.name]} onChange={onChange} modTargetFor={modTargetFor} dense />
        </div>
      ))}
    </div>
  )
}
