// An effect unit's BLEND and AREA (fxUnit.ts) : one slim line under its header.
// At the default (normal, whole frame) it is the two menus alone; an area brings
// its few controls onto the same line (they wrap when the Inspector is narrow).
// Each is a control like any other : M to modulate, a Macro knob, pinnable,
// double-click to reset, its OSC address /opsia/.../fx/{i}/unit/<word>.

import type { FxBlendArea, ModTarget } from '@shared/types'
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
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border bg-panel2/40 px-2 py-1" data-insp-blend>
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
        <div key={inp.name} className="w-52 min-w-0">
          <Control inp={inp} value={values[inp.name]} onChange={onChange} modTargetFor={modTargetFor} dense />
        </div>
      ))}
    </div>
  )
}
