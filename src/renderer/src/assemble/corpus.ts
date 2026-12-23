// The Assemble corpus, read from its folder : one sweep at a time, from the
// tab, the Inspector or at launch. The on-disk cache makes a folder already
// read near instant, so the corpus of the last folder is read again shortly
// after launch : an Assemblage's new / vary work without opening the tab.

import { useStore } from '../store'

let running: Promise<string | null> | null = null

/** Analyse `folder` into the corpus (with its subfolders when the tab says
 *  so). Resolves to an error message, or null when it went through. A sweep
 *  already running is joined rather than started twice. */
export function analyzeCorpus(folder: string, cacheOnly = false): Promise<string | null> {
  if (running) return running
  const st = useStore.getState()
  st.setAssembleBusy({ label: 'scanning…', pct: 0 })
  const off = window.api.onAssembleProgress((p) => {
    const within = p.frac !== undefined && p.frac > 0 && p.frac < 1 ? ` ${Math.round(p.frac * 100)}%` : ''
    useStore.getState().setAssembleBusy({
      label: p.done ? 'finishing…' : `${p.file}${within} (${p.index + 1}/${p.total}) · ${p.units} units`,
      // the files done, plus how far into this one : a long archive moves the bar too
      pct: p.total ? Math.round(((p.index + (p.done ? 0 : (p.frac ?? 0))) / p.total) * 100) : 0
    })
  })
  running = (async (): Promise<string | null> => {
    try {
      const r = await window.api.assembleAnalyze(folder, { recursive: useStore.getState().assembleRecursive, cacheOnly })
      if (!r.ok || !r.corpus) return r.error ?? 'analysis failed'
      useStore.getState().setAssembleCorpus(folder, r.corpus)
      return r.corpus.units.length ? null : 'No usable video found in that folder.'
    } catch (e) {
      return (e as Error).message
    } finally {
      off()
      useStore.getState().setAssembleBusy(null)
      running = null
    }
  })()
  return running
}

/** Once, a few seconds after launch : the last folder's corpus, read again
 *  from the cache ONLY (no analysis, no conversion : a new file waits for the
 *  tab's ↻), so the edits on the layers can be varied straight away. */
let launched = false
export function loadCorpusAtLaunch(delayMs = 4000): void {
  if (launched) return
  launched = true
  setTimeout(() => {
    const st = useStore.getState()
    if (st.assembleCorpus || !st.assembleFolder || st.assembleBusy) return
    void analyzeCorpus(st.assembleFolder, true).then((e) => {
      if (e) console.warn('[assemble] the corpus at launch :', e)
    })
  }, delayMs)
}
