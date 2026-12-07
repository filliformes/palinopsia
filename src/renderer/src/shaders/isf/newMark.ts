// The NEW mark : a small pastille after the name of every source and effect added
// in the coming release, in the source and effect menus (SearchSelect), so what
// just arrived is easy to find. Typing "new" in those menus lists them alone, and
// the search-everything palette (Ctrl/Cmd+K) finds them by "new" too.
//
// One list per release. When a release is published, the NEXT one starts with an
// empty list : the pieces of the release before lose the mark and only the newly
// added ones carry it. The palinopsia skill's tools/newmark.cjs lists the ids added
// since the last tag, to check this list against.

/** The release these pieces arrive in (the tooltip says so). */
export const NEW_IN = 'v1.3.7'

/** Sources and effects (shader / node ids) added since the last published release. */
export const NEW_IDS: ReadonlySet<string> = new Set([
  // sources
  'gen-cells',
  'gen-oneline',
  'gen-quasi',
  'gen-echolines',
  'gen-specimen',
  'gen-hyperspace',
  'gen-foldchain',
  'thick-paint',
  'fingernail',
  'gen-scratchwords',
  'light-dots',
  // effects
  'fx-painted-frames'
])

export const isNew = (id: string | null | undefined): boolean => !!id && NEW_IDS.has(id)

export const NEW_TITLE = `New in ${NEW_IN}`
