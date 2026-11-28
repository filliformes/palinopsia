// The Stamp source's file row in the Inspector : the picture file its copies can
// show (PICTURE : picture file), open one or forget it. The file rides on the slot
// (modelPath / modelName, as a Model's file does) so the session carries it and the
// session media check finds it when it moves.

import { useRef } from 'react'
import { useStore } from '../store'
import { showToast } from './Toast'
import type { ModelTarget } from './ModelStrip'

export const PICTURE_ACCEPT = '.png,.jpg,.jpeg,.webp'
const PICTURE_EXT = /\.(png|jpe?g|webp)$/i

const baseOf = (p: string): string => p.split(/[\\/]/).filter(Boolean).pop() ?? p

export function StampStrip({ target, path, name, onFile }: { target: ModelTarget; path?: string; name?: string; onFile: boolean }): JSX.Element {
  const input = useRef<HTMLInputElement | null>(null)
  const pick = (f: File): void => {
    let p = ''
    try { p = window.api.getMediaPath(f) } catch { /* unavailable */ }
    if (!p) { showToast(`${f.name} : the Stamp reads pictures on disk (this one has no path)`, 'warn', 5000); return }
    if (!PICTURE_EXT.test(p)) { showToast(`${f.name} : a PNG, JPEG or WebP picture`, 'warn', 5000); return }
    useStore.getState().setSourceModel(target, { path: p, name: f.name, files: [] })
  }
  return (
    <div className="flex items-center gap-2 border-b border-border bg-panel2/40 px-2 py-1">
      <span className="shrink-0 font-mono text-[9px] uppercase tracking-wide text-muted">picture</span>
      <input
        ref={input}
        type="file"
        accept={PICTURE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) pick(f)
        }}
      />
      <button
        className="btn shrink-0 text-[11px]"
        onClick={() => input.current?.click()}
        title="Open a picture for the copies : PNG (its transparency kept), JPEG or WebP. PICTURE turns to picture file. The copies already down keep what they showed."
      >
        open…
      </button>
      <span className={`min-w-0 flex-1 truncate text-[11px] ${onFile ? 'text-fg' : 'text-muted'}`} title={path || undefined}>
        {path ? (name || baseOf(path)) + (onFile ? '' : ' (PICTURE is not the file now)') : <span className="text-muted">no picture file</span>}
      </span>
      {path && (
        <button className="btn shrink-0 text-[11px]" onClick={() => useStore.getState().setSourceModel(target, null)} title="Forget the picture : the copies are shapes again">
          ×
        </button>
      )}
    </div>
  )
}
