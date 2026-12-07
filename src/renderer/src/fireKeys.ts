// The keys of the app's dice and Vary buttons, and what each is called. A key is
// the button's own id (its MIDI Learn id where it has one) : it names its "timed
// to Morph" switch (diceTimed.ts) and, as a modulation target of kind 'fire',
// the button a modulator presses. No imports : the engine and the panels read it.

/** The Transport's Randomize (its scopes, the R key, MIDI and OSC). */
export const TRANSPORT_DICE = 'fire:randomize'
/** The Transport's Vary (its button, MIDI pad, OSC, Ctrl+K, Body rules). */
export const TRANSPORT_VARY = 'fire:vary'
/** A layer's Vary (its key is the layer's Vary action, as MIDI Learn knows it). */
export const layerVaryKey = (layer: number): string => `act:layer:${layer}:vary`
/** The Assemble tab's Vary and the Inspector's vary of an Assemblage slot. */
export const ASSEMBLE_VARY = 'vary:assemble'
export const ASSEMBLE_EDIT_VARY = 'vary:assemble:edit'

const FINISHING: Record<string, string> = { 'fx-vibe': 'Vibe', 'fx-context': 'Context', 'fx-finalizer': 'Finalizer' }

/** What a dice or Vary button is called (the Modulate panel's rows). */
export function fireLabel(key: string): string {
  if (key === TRANSPORT_DICE) return 'Randomize'
  if (key === TRANSPORT_VARY) return 'Vary'
  if (key === ASSEMBLE_VARY) return 'Assemble vary'
  if (key === ASSEMBLE_EDIT_VARY) return 'Assemblage vary'
  let m = /^act:layer:(\d+):vary$/.exec(key)
  if (m) return `L${Number(m[1]) + 1} vary`
  m = /^rand:layer:(\d+)$/.exec(key)
  if (m) return `L${Number(m[1]) + 1} dice`
  m = /^rand:blend:(\d+)$/.exec(key)
  if (m) return `L${Number(m[1]) + 1} blend dice`
  if (key === 'rand:bg') return 'BG dice'
  if (key === 'rand:master') return 'Master FX dice'
  if (key === 'rand:meta') return 'Macro dice'
  if (key === 'rand:inspector') return 'Inspector dice'
  if (key === 'rand:sonify') return 'Sonify dice'
  if (key === 'rand:resolume') return 'Resolume dice'
  if (key === 'dice:soniseq') return 'Sonify seq dice'
  if (key.startsWith('dice:finishing:')) return `${FINISHING[key.slice(15)] ?? 'Finishing'} dice`
  if (key.startsWith('dice:sonify:')) return `Sonify ${key.slice(12)} dice`
  return key
}
