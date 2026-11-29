// Pins from outside : what an OSC path (/opsia/pin/…) or the agent names, as a
// pin key (persist.ts), and setting it. The paths follow the /opsia map, the
// value last :
//
//   /opsia/pin/layer1                  the whole layer
//   /opsia/pin/layer1/opacity          a layer control (opacity mix blend harmony speed)
//   /opsia/pin/layer1/source/A         the whole source slot
//   /opsia/pin/layer1/source/A/grow    one of its controls
//   /opsia/pin/layer1/fx/2             a whole effect (source/A/fx/1, loop/fx/1 too)
//   /opsia/pin/layer1/fx/2/amount      one of its controls
//   /opsia/pin/master/fx/1[/input]     the master's (the finishing units : vibe,
//   /opsia/pin/master/context[/input]  context, finalizer)
//   /opsia/pin/bg/opacity              the Background's opacity, speed, shadow
//   /opsia/pin/bg/source/<input>       its source's controls; bg/fx/1[/input]
//   /opsia/pin/macro/3                 a Macro knob, whole
//   /opsia/pin/mod/2                   a modulator card
//   /opsia/pin/sonify                  Sonify, its whole state
//   /opsia/pin/sonify/<param>          one Sonify control (its modulation name : spectraGain…)
//   /opsia/pin/key <key>               any pin by its key
//
// Effects count from 1 as everywhere on OSC (the master's without the finishing
// units). A number >= 0.5 makes it persistent, below lets it go, nothing turns
// it over.

import type { CompositionState, FxInstance, FxScope } from '@shared/types'
import { modTargetKey } from './modKey'
import { isPinKey, layerPin, modPin, slotPin, soniPin, SONIFY_PIN, unitPin } from './persist'
import { layerRackOf } from './layerRack'
import { SONIFY_MOD_DESCS } from './engine/modulation'
import { useStore } from './store'

const LAY_FIELDS = ['opacity', 'mix', 'blend', 'harmony', 'speed'] as const
const LOCKED: Record<string, string> = { vibe: 'fx-vibe', context: 'fx-context', finalizer: 'fx-finalizer' }

function rack(c: CompositionState, s: FxScope): FxInstance[] {
  if (s.kind === 'master') return c.master.filter((f) => !f.locked)
  if (s.kind === 'background') return c.background?.fx ?? []
  const l = c.layers[s.layer]
  return l ? layerRackOf(l, s.kind) : []
}

// an effect (or one of its controls) at `segs` : 'fx', <n>, [input]
function fxKey(c: CompositionState, scope: FxScope, segs: string[]): string | null {
  const n = parseInt(segs[1] ?? '', 10)
  const u = Number.isInteger(n) && n >= 1 ? rack(c, scope)[n - 1] : undefined
  if (!u) return null
  const input = segs.slice(2).join('/')
  return input ? modTargetKey({ kind: 'fx', scope, instId: u.id, input }) : unitPin(scope, u.id)
}

/** The pin key a path names (the part after /opsia/pin, split), null : none. */
export function pinKeyFromPath(segs: string[], c: CompositionState): string | null {
  let s = segs.filter(Boolean)
  const lm = s[0]?.match(/^layer([1-4])$/)
  if (lm) s = ['layer', lm[1], ...s.slice(1)]
  switch (s[0]) {
    case 'layer': {
      const li = parseInt(s[1] ?? '', 10) - 1
      if (!(li >= 0 && li < 4) || !c.layers[li]) return null
      const ctl = s[2]
      if (!ctl) return layerPin(li)
      if ((LAY_FIELDS as readonly string[]).includes(ctl) && s.length === 3) return `lay:${li}:${ctl}`
      if (ctl === 'fx') return fxKey(c, { kind: 'layer', layer: li }, s.slice(2))
      if (ctl === 'loop' && s[3] === 'fx') return fxKey(c, { kind: 'loop', layer: li }, s.slice(3))
      if (ctl === 'source') {
        const slot = s[3]?.toUpperCase()
        if (slot !== 'A' && slot !== 'B') return null
        if (s[4] === undefined) return slotPin(li, slot)
        if (s[4] === 'fx') return fxKey(c, { kind: slot === 'A' ? 'sourceA' : 'sourceB', layer: li }, s.slice(4))
        return modTargetKey({ kind: 'source', layer: li, slot, input: s.slice(4).join('/') })
      }
      return null
    }
    case 'master': {
      if (s[1] === 'fx') return fxKey(c, { kind: 'master' }, s.slice(1))
      const sid = LOCKED[s[1] ?? '']
      if (!sid) return null
      const u = c.master.find((f) => f.shaderId === sid)
      if (!u) return null
      const input = s.slice(2).join('/')
      return input ? modTargetKey({ kind: 'fx', scope: { kind: 'master' }, instId: u.id, input }) : unitPin({ kind: 'master' }, u.id)
    }
    case 'bg': {
      if (!c.background) return null
      if (s[1] === 'opacity' || s[1] === 'speed') return `bg:${s[1]}`
      if (s[1] === 'shadow' || s[1] === 'depth') return 'bg:depth'
      if (s[1] === 'fx') return fxKey(c, { kind: 'background' }, s.slice(1))
      if (s[1] === 'source' && s[2]) return modTargetKey({ kind: 'bgSource', input: s.slice(2).join('/') })
      return null
    }
    case 'macro':
    case 'meta': {
      const k = parseInt(s[1] ?? '', 10) - 1
      return k >= 0 && k < c.metaKnobs.length ? `meta:${k}` : null
    }
    case 'mod': {
      const n = parseInt(s[1] ?? '', 10) - 1
      return n >= 0 && n < c.modulators.length ? modPin(n) : null
    }
    case 'sonify': {
      if (!s[1]) return SONIFY_PIN
      const p = s.slice(1).join('.')
      return p in SONIFY_MOD_DESCS || p.startsWith('space.') ? soniPin(p) : null
    }
  }
  return null
}

/** Pin, unpin or turn over one key (one undo step, as the right-click). Returns
 *  whether it is pinned now. */
export function setPinned(key: string, on: boolean | 'toggle'): boolean {
  const st = useStore.getState()
  const has = st.pins.includes(key)
  // (a key no version knows, a typo on a controller : never added, it would pin
  // nothing yet sit in the list and the session; one already there can go)
  if (!has && !isPinKey(key)) return false
  const want = on === 'toggle' ? !has : on
  if (want !== has) st.togglePin(key)
  return want
}
