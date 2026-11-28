// The word an event input's button shows : what pressing it does (CLEAR ▸,
// REGROW ▸, BREAK ▸, SAMPLE ▸...), never a bare FIRE ▸.
//
// Where the word comes from, first found :
//   1. the table below, for the built-ins whose LABEL is not the action
//      ("fire ▸" on a punch-in, "stone" on Ripple, "actant ▸" on Datamosh);
//   2. the header's own "ACTION" (an Opsia extension : your shaders name their
//      button with it, "ACTION": "drop");
//   3. the LABEL itself, its ▸ taken off ("regrow ▸" → REGROW);
//   4. FIRE, when the label says nothing more (an input named trig, labeled trig).
// Kept short : the button is 6rem wide in the Inspector's flow (about twelve
// letters), and a dense row gives it less.

const BY_SHADER: Record<string, Record<string, string>> = {
  // the punch-ins : held while fired, every slice / block / band at once
  'fx-slice-shuffle': { trig: 'shuffle' },
  'fx-mosh-blocks': { trig: 'mosh' },
  'fx-row-echo': { trig: 'hold' },
  'fx-byte-corrupt': { trig: 'corrupt' },
  'fx-databend': { trig: 'bend' },
  // one fault thrown now
  'node-faultline': { trig: 'fault' },
  // frozen patches dropped into the flow
  'node-datamosh': { actantTrig: 'drop' },
  // the mode's touch, once
  'node-touch': { fire: 'touch' },
  // a stone dropped in the water
  'node-ripple': { stone: 'drop' },
  // the Finalizer's film : a frame grabbed, a burst of dirt
  'fx-finalizer': { filmGrab: 'grab', filmBurst: 'burst' },
  // the sand poured again over the whole plate
  'gen-sandplate': { reseed: 'pour' }
}

// Words a label can carry that are not an action of their own.
const GENERIC = new Set(['', 'fire', 'trig', 'trigger', 'event', 'go', 'bang'])

const cap = (w: string): string => (w.length > 12 ? w.slice(0, 12) : w)

/** The button's word, upper case, without the ▸ (the button adds it). */
export function eventAction(shaderId: string, inp: { name: string; label: string; action?: unknown }): string {
  const fixed = BY_SHADER[shaderId]?.[inp.name]
  if (fixed) return cap(fixed.toUpperCase())
  const own = typeof inp.action === 'string' ? inp.action.replace(/▸/g, '').trim() : ''
  if (own) return cap(own.toUpperCase())
  const word = inp.label.replace(/▸/g, '').trim()
  return GENERIC.has(word.toLowerCase()) ? 'FIRE' : cap(word.toUpperCase())
}
