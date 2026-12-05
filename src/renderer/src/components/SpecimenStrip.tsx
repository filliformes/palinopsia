// The Specimen source's file row in the Inspector : the picture it samples, or a
// folder of them (the scan bank : the first picture is the slot's file, the others
// ride beside it in modelFiles, as a Model's textures do), open one or forget it.
// The session carries the files and the session media check finds them when they
// move.

import { useRef } from 'react'
import { useStore } from '../store'
import { showToast } from './Toast'
import type { ModelTarget } from './ModelStrip'

export const SPECIMEN_ACCEPT = '.png,.jpg,.jpeg,.webp,.bmp,.gif,.tif,.tiff,.heic,.heif'
export const SPECIMEN_EXT = /\.(png|jpe?g|webp|bmp|gif|tiff?|heic|heif)$/i

const baseOf = (p: string): string => p.split(/[\\/]/).filter(Boolean).pop() ?? p

/** A folder of pictures as Specimen's bank (null : none in it). */
export async function specimenBankFromFolder(dir: string): Promise<{ path: string; name: string; files: string[] } | null> {
  const r = await window.api.videoListFolder(dir, 'picture')
  if (!r.ok || !r.files.length) return null
  const [first, ...rest] = r.files
  return { path: first.path, name: `${baseOf(dir)} (${r.files.length})`, files: rest.map((f) => f.path) }
}

export function SpecimenStrip({ target, path, name, files }: { target: ModelTarget; path?: string; name?: string; files?: string[] }): JSX.Element {
  const input = useRef<HTMLInputElement | null>(null)
  const set = useStore.getState().setSourceModel
  const pick = (f: File): void => {
    let p = ''
    try { p = window.api.getMediaPath(f) } catch { /* unavailable */ }
    if (!p) { showToast(`${f.name} : Specimen reads pictures on disk (this one has no path)`, 'warn', 5000); return }
    if (!SPECIMEN_EXT.test(p)) { showToast(`${f.name} : a picture (PNG, JPEG, WebP, TIFF, HEIC…)`, 'warn', 5000); return }
    set(target, { path: p, name: f.name, files: [] })
  }
  const folder = async (): Promise<void> => {
    const dir = await window.api.mediaPickFolder('A folder of scans or photos (the bank)')
    if (!dir) return
    const bank = await specimenBankFromFolder(dir)
    if (!bank) { showToast(`${baseOf(dir)} : no picture in this folder`, 'warn', 5000); return }
    set(target, bank)
  }
  const n = path ? 1 + (files?.length ?? 0) : 0
  return (
    <div className="flex items-center gap-2 border-b border-border bg-panel2/40 px-2 py-1">
      <span className="shrink-0 font-mono text-[9px] uppercase tracking-wide text-muted">picture</span>
      <input
        ref={input}
        type="file"
        accept={SPECIMEN_ACCEPT}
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
        title="Open a picture of a surface : a scan or a photo (PNG, JPEG, WebP, and TIFF or HEIC, converted once)."
      >
        open…
      </button>
      <button
        className="btn shrink-0 text-[11px]"
        onClick={() => void folder()}
        title="Open a folder of pictures as the bank : BANK picks one, NEXT SCAN ▸ steps, CHANGE EVERY steps by itself."
      >
        folder…
      </button>
      <span className="min-w-0 flex-1 truncate text-[11px] text-fg" title={path || undefined}>
        {path ? (n > 1 ? `${name || baseOf(path)} · ${n} pictures` : name || baseOf(path)) : <span className="text-muted">no picture : a sample surface</span>}
      </span>
      {path && (
        <button className="btn shrink-0 text-[11px]" onClick={() => set(target, null)} title="Forget the picture (and the bank) : back to the sample surface">
          ×
        </button>
      )}
    </div>
  )
}
