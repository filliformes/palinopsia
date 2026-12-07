// DiceButton : every dice in the app (⚄, 🎲, the Transport's Randomize). A click
// rolls it through rollDice (diceTimed.ts); a right-click opens its menu :
// "Randomize timed to Morph", then the menu the place around it already had
// (`menuItems` : a layer's, the Inspector header's, Sonify's bar), so the dice
// adds its row there instead of hiding that menu. Timed, it wears the success
// color and its tooltip says it fades over the Morph time.
//
// Every Vary button is one too (`word="Vary"`) : its row reads "Vary timed to
// Morph", the same switch and look.
//
// Modulate… (the next row) : a popover against the button (FireModPanel) binds
// modulators and Macro knobs that press it on each rise. Bound, the button wears
// a small badge (M2, K3 ...) and blinks each time a modulator presses it;
// nothing shows until a binding exists.
//
// A press timed to Morph draws its time on the button (MorphSweep.tsx, as
// Black's line) : a small dice a hand turning once clockwise from its center, a
// wide button (Randomize, Vary) a line round its edge.

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { fireCount, registerFireButton, subscribeFires } from '../fireButtons'
import { ContextMenu, type MenuItem } from './ContextMenu'
import { DICE_TIMED_STYLE, diceTimedItem, diceTimedNote, rollDice, useDiceTimed, type RollOpts, type TimedWord } from '../diceTimed'
import { useStore } from '../store'
import { FireModPanel } from './FireModPanel'
import { Blink } from './Blink'
import { MorphSweep } from './MorphSweep'
import { modTargetKey } from '../modKey'
import { fireLabel } from '../fireKeys'
import type { ModTarget } from '@shared/types'

const stop = (e: { stopPropagation: () => void }): void => e.stopPropagation()

export function DiceButton({
  diceKey,
  onRoll,
  title,
  className,
  style,
  children = '⚄',
  menuItems,
  menuHeader,
  opts,
  flashing,
  selfRolled,
  word = 'Randomize',
  disabled,
  modTarget
}: {
  /** The dice's id (its MIDI Learn id where it has one) : its own switch. */
  diceKey: string
  /** What the dice does. Gets the Morph time when timed (null otherwise). */
  onRoll: (timedMs: number | null) => void
  title: string
  className: string
  style?: CSSProperties
  children?: ReactNode
  /** The menu the dice's surroundings open on a right-click : shown under the
   *  dice's own row. */
  menuItems?: MenuItem[]
  menuHeader?: ReactNode
  opts?: RollOpts
  /** The dice's flash (useFlash) : its own colors win while it pulses. */
  flashing?: boolean
  /** `onRoll` goes through rollDice itself (the Transport's Randomize, whose
   *  every path shares fireRandomizeScope) : the button only calls it. */
  selfRolled?: boolean
  /** A dice (Randomize, the default) or a Vary : the menu row's and tooltip's word. */
  word?: TimedWord
  /** Greyed (nothing to roll : its right-click still opens). */
  disabled?: boolean
  /** What a modulator binds to (default : this button, `{ kind: 'fire', id }`;
   *  a layer's Vary keeps its own layer target). */
  modTarget?: ModTarget
}): JSX.Element {
  const timed = useDiceTimed(diceKey)
  const morphMs = useStore((s) => s.morphMs)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [modOpen, setModOpen] = useState(false)
  const btnRef = useRef<HTMLButtonElement | null>(null)
  const target: ModTarget = modTarget ?? { kind: 'fire', id: diceKey }
  const tkey = modTargetKey(target)
  // its bindings at rest : "M2", "M1·M4", "K3" (a string : one store compare)
  const badge = useStore((s) => {
    const m = s.composition.modMatrix.filter((a) => modTargetKey(a.target) === tkey).map((a) => `M${a.mod + 1}`)
    const k: string[] = []
    s.composition.metaKnobs.forEach((kn, i) => {
      if (kn.destinations.some((d) => modTargetKey(d) === tkey)) k.push(`K${i + 1}`)
    })
    return [...m, ...k].join('·')
  })
  // a modulator's presses : the blink
  const fires = useSyncExternalStore(subscribeFires, () => fireCount(diceKey))
  // (the surroundings' menu may carry the same row already : once is enough)
  // (another button's row stays : a layer's Vary keeps the layer dice's row)
  const more = (menuItems ?? []).filter((m) => !m.label.endsWith(`${word} timed to Morph`))
  // What a click does, for a modulator bound to this button (fireButtons.ts)
  const press = (): void => (selfRolled ? onRoll(null) : rollDice(diceKey, onRoll, opts))
  const pressRef = useRef(press)
  pressRef.current = press
  useEffect(() => registerFireButton(diceKey, () => pressRef.current()), [diceKey])
  return (
    <>
      <button
        ref={btnRef}
        onClick={press}
        disabled={disabled}
        onContextMenu={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setMenu({ x: e.clientX, y: e.clientY })
        }}
        className={className}
        // (positioned : the badge and the Morph line sit on it)
        style={{ ...(timed && !flashing ? { ...style, ...DICE_TIMED_STYLE } : style), ...(style?.position || /(^|\s)(absolute|fixed|sticky)(\s|$)/.test(className) ? {} : { position: 'relative' }) }}
        title={`${title}\n${diceTimedNote(diceKey, morphMs, word)}${badge ? `\nModulated (${badge}) : pressed on each rise. Right-click : Modulate…` : ''}`}
        data-dice={diceKey}
        data-dice-timed={timed ? '1' : '0'}
        data-dice-mod={badge || undefined}
      >
        {children}
        {badge && (
          <span className="pointer-events-none absolute -right-1.5 -top-1.5 z-10 rounded-full bg-accent px-[3px] font-mono text-[7.5px] font-bold leading-[10px] text-bg">
            {badge}
          </span>
        )}
        {badge && <Blink n={fires} color="accent2" />}
        {/* a press timed to Morph : its time, a hand turning (a dice) or a line round the edge */}
        <MorphSweep k={diceKey} />
      </button>
      {menu && (
        // (React events bubble out of the menu to where it was opened : a click
        // in it must not reach the panel around the dice)
        <span className="contents" onClick={stop} onMouseDown={stop} onContextMenu={stop}>
        <ContextMenu
          x={menu.x}
          y={menu.y}
          header={menuHeader}
          items={[
            diceTimedItem(diceKey, word),
            {
              label: badge ? `Modulate… (${badge})` : 'Modulate…',
              title: 'Bind a modulator or a Macro knob : it presses this button each time it rises past its middle',
              onClick: () => setModOpen(true)
            },
            ...(more.length ? [{ divider: true, label: '' }, ...more] : [])
          ]}
          onClose={() => setMenu(null)}
        />
        </span>
      )}
      {modOpen && (
        <span className="contents" onClick={stop} onMouseDown={stop} onContextMenu={stop}>
        <ContextMenu
          x={0}
          y={0}
          anchor={btnRef.current}
          header={`${fireLabel(diceKey)} : modulate (it fires on each rise)`}
          body={<FireModPanel target={target} buttonKey={diceKey} word={word} />}
          items={[]}
          onClose={() => setModOpen(false)}
        />
        </span>
      )}
    </>
  )
}
