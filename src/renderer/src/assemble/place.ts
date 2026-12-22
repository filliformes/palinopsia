// An assemblage placed from outside the Assemble tab : the layer menu's
// "Assemblage…" and the Inspector's new / vary. The latest saved edit, or a fresh
// one cut from the corpus in memory with the tab's recipe (the corpus is there
// once the tab has analyzed its folder this run).

import type { Assemblage, AssembleParams } from '@shared/assemble'
import type { SourceSlot } from '@shared/types'
import { generate, rerollEdit } from './match'
import { liveDescriptor } from './liveMatch'
import { placedAssemblage, useStore } from '../store'

/** What an edit is called until it is named. */
export const NEW_EDIT_NAME = 'new edit'

/** The same folder? (Windows and mac spell one folder with either slash, and a
 *  trailing one or not.) */
export function sameFolder(a: string | null | undefined, b: string | null | undefined): boolean {
  const n = (p: string | null | undefined): string => (p ?? '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
  return n(a) === n(b)
}

/** The edit an Assemble slot plays, as a whole Assemblage : the bank's, else the
 *  one placed this run (an unsaved cut keeps its seed, recipe and folder), else
 *  rebuilt from the slot alone (a session reopened after a restart : the seed is
 *  in the id, the recipe is unknown so the tab's current one stands in). Null
 *  for any other slot. */
export function assemblageOfSlot(slot: SourceSlot | null | undefined): Assemblage | null {
  if (!slot || slot.kind !== 'assemble' || !slot.mediaId || !slot.edl?.length) return null
  const st = useStore.getState()
  const known = st.assemblages.find((a) => a.id === slot.mediaId) ?? placedAssemblage(slot.mediaId)
  // the slot's own recipe wins : the Inspector edits it
  if (known) return slot.asmRecipe ? { ...known, params: slot.asmRecipe } : known
  const m = /^asm-([0-9a-z]+)-([0-9a-z]+)$/.exec(slot.mediaId)
  const seed = m ? parseInt(m[1], 36) >>> 0 : 0
  const at = m ? parseInt(m[2], 36) : NaN
  return {
    id: slot.mediaId,
    name: slot.mediaName || NEW_EDIT_NAME,
    clips: slot.edl,
    seed,
    params: { ...(slot.asmRecipe ?? st.assembleParams), loop: slot.videoLoop ?? (slot.asmRecipe ?? st.assembleParams).loop },
    folder: slot.mediaPath ?? '',
    createdAt: Number.isFinite(at) ? at : Date.now()
  }
}

/** A new edit from the corpus in memory (null without one, or when the recipe
 *  finds nothing). `params` : another recipe than the tab's (vary keeps the
 *  edit's own). */
export function freshAssemblage(seed = (Math.random() * 2 ** 32) >>> 0, name = NEW_EDIT_NAME, params?: AssembleParams): Assemblage | null {
  const st = useStore.getState()
  const corpus = st.assembleCorpus
  if (!corpus || !corpus.units.length) return null
  const p = params ?? st.assembleParams
  const clips = generate({ corpus, params: p, seed, map: st.assembleMap, liveTarget: p.mode === 'live' ? liveDescriptor() : null })
  if (!clips.length) return null
  return { id: `asm-${seed.toString(36)}-${Date.now().toString(36)}`, name, clips, seed, params: { ...p }, folder: corpus.folder, createdAt: Date.now() }
}

const folderName = (p: string): string => p.split(/[\\/]/).filter(Boolean).pop() || p

/**
 * new / vary on an Assemblage slot (the Inspector's buttons, OSC, a fire key).
 * new : a fresh edit with the SLOT's recipe (the tab's when the slot has none);
 * vary : this edit's own recipe, new dice. Returns what to tell the player
 * ({ ok: false } with why when nothing was cut).
 */
export function cutForSlot(layer: number, slot: 'A' | 'B', vary: boolean): { ok: boolean; msg?: string } {
  const st = useStore.getState()
  const l = st.composition.layers[layer]
  const sl = slot === 'A' ? l?.sourceA : l?.sourceB
  if (sl?.kind !== 'assemble') return { ok: false, msg: 'No Assemblage on that slot.' }
  const corpus = st.assembleCorpus
  if (!corpus) return { ok: false, msg: 'The corpus is not loaded : open the assemble tab (it reads its folder).' }
  if (!corpus.units.length) return { ok: false, msg: 'No usable video in the loaded folder : pick another one in the assemble tab.' }
  const edit = assemblageOfSlot(sl)
  // A sibling only comes from the edit's own folder : with another one loaded
  // the cut is a new edit, said so.
  const elsewhere = vary && !!edit && !sameFolder(edit.folder, corpus.folder)
  const a = vary && edit
    ? freshAssemblage((edit.seed + 1 + ((Math.random() * 1000) | 0)) >>> 0, elsewhere ? NEW_EDIT_NAME : edit.name, edit.params)
    : freshAssemblage(undefined, undefined, sl.asmRecipe ?? undefined)
  if (!a) return { ok: false, msg: 'The recipe found no clips : loosen the matching.' }
  st.setSourceAssemble(layer, slot, a)
  return elsewhere
    ? { ok: true, msg: `This edit comes from another folder : a new edit cut from ${folderName(corpus.folder)} instead.` }
    : { ok: true }
}

/**
 * Re-roll a slot's edit but for its locked cuts (`only` : just that cut, the
 * others kept : a swap). The result is a new, unsaved edit under the same
 * name, with the edit's own recipe, so the tab can save it over or beside the
 * old one.
 */
export function rerollSlot(layer: number, slot: 'A' | 'B', only?: number): { ok: boolean; msg?: string } {
  const st = useStore.getState()
  const l = st.composition.layers[layer]
  const sl = slot === 'A' ? l?.sourceA : l?.sourceB
  if (sl?.kind !== 'assemble' || !sl.edl?.length) return { ok: false, msg: 'No Assemblage on that slot.' }
  const corpus = st.assembleCorpus
  if (!corpus) return { ok: false, msg: 'The corpus is not loaded : open the assemble tab (it reads its folder).' }
  if (!corpus.units.length) return { ok: false, msg: 'No usable video in the loaded folder.' }
  const edit = assemblageOfSlot(sl)
  if (!edit) return { ok: false, msg: 'No Assemblage on that slot.' }
  // its cuts come from another folder : a re-roll would mix two folders' films
  if (!sameFolder(edit.folder, corpus.folder)) {
    return { ok: false, msg: `This edit was cut from ${folderName(edit.folder)} : load that folder in the assemble tab to re-roll it.` }
  }
  if (only === undefined && sl.edl.every((c) => c.locked)) return { ok: false, msg: 'Every cut is locked : unlock some to re-roll them.' }
  const seed = (Math.random() * 2 ** 32) >>> 0
  const clips = rerollEdit({
    corpus,
    params: edit.params,
    seed,
    map: st.assembleMap,
    liveTarget: edit.params.mode === 'live' ? liveDescriptor() : null,
    clips: sl.edl,
    ...(only !== undefined ? { only } : {})
  })
  st.setSourceAssemble(layer, slot, {
    ...edit,
    id: `asm-${seed.toString(36)}-${Date.now().toString(36)}`,
    clips,
    seed,
    createdAt: Date.now()
  })
  return { ok: true }
}

/** Lock or unlock cuts of a slot's edit (`i` : one cut, toggled; 'none' :
 *  unlock them all). The edit stays the same edit : only the marks change. */
export function setCutLocks(layer: number, slot: 'A' | 'B', i: number | 'none'): void {
  const st = useStore.getState()
  const l = st.composition.layers[layer]
  const sl = slot === 'A' ? l?.sourceA : l?.sourceB
  if (sl?.kind !== 'assemble' || !sl.edl?.length) return
  const edit = assemblageOfSlot(sl)
  if (!edit) return
  const clips = sl.edl.map((c, k) => {
    const lock = i === 'none' ? false : k === i ? !c.locked : !!c.locked
    if (lock === !!c.locked) return c
    const { locked: _drop, ...rest } = c
    return lock ? { ...rest, locked: true } : rest
  })
  st.setSourceAssemble(layer, slot, { ...edit, clips })
}

/** The menu's "Assemblage…" : the latest saved edit on this slot (else a fresh
 *  one), selected so the Inspector shows its controls. False when there is
 *  nothing to play yet (no saved edit, no corpus). */
export function placeAssemblage(layer: number, slot: 'A' | 'B'): boolean {
  const st = useStore.getState()
  const a = st.assemblages[0] ?? freshAssemblage()
  if (!a) return false
  st.setSourceAssemble(layer, slot, a)
  st.setSelection({ type: 'source', layer, slot })
  return true
}

// Where each corpus unit sits on the Assemble map, 0..1 both ways (the map's
// own bounds), for Sonify's Assemblage voice : its note and its pan. Rebuilt
// when the corpus or the map changes; null without one (a stable place is used).
let placeCache: { units: unknown; map: unknown; byId: Map<string, [number, number]> } | null = null
export function unitPlace(unitId: string): [number, number] | null {
  const st = useStore.getState()
  const corpus = st.assembleCorpus
  const map = st.assembleMap
  if (!corpus || !map?.length || map.length !== corpus.units.length) return null
  if (!placeCache || placeCache.units !== corpus.units || placeCache.map !== map) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const [x, y] of map) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    const sx = x1 > x0 ? 1 / (x1 - x0) : 0, sy = y1 > y0 ? 1 / (y1 - y0) : 0
    const byId = new Map<string, [number, number]>()
    corpus.units.forEach((u, i) => byId.set(u.id, [sx ? (map[i][0] - x0) * sx : 0.5, sy ? (map[i][1] - y0) * sy : 0.5]))
    placeCache = { units: corpus.units, map, byId }
  }
  return placeCache.byId.get(unitId) ?? null
}
