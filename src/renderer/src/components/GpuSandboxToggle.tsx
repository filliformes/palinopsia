// Faster shader loading : the GPU sandbox off from the next launch (main/
// gpuSandbox.ts). One per-computer setting shown in two places, the Performance
// tab and the Output page's Installation section, kept in step through a small
// shared copy of main's answer. Never in a session, never over OSC / MCP /
// dataflou : main only takes it from this window, as a boolean.

import { useEffect, useSyncExternalStore } from 'react'
import type { GpuPrefsStatus } from '@shared/types'

let status: GpuPrefsStatus | null = null
let asked = false
const subs = new Set<() => void>()
function publish(s: GpuPrefsStatus | undefined | null): void {
  if (!s) return
  status = s
  subs.forEach((f) => f())
}
function subscribe(f: () => void): () => void {
  subs.add(f)
  return () => subs.delete(f)
}

const HINT =
  'Shaders load much faster, so scene changes, Randomize and new effects never hitch in the first minutes after a launch ' +
  '(measured on an NVIDIA laptop : a shader that took about 2 s to load inside the sandbox took a few milliseconds without it). ' +
  'The cost : the graphics process, the part of the app that talks to the graphics driver, runs without its sandbox, ' +
  'so a crafted file (a shader, a film, an image) that hit a bug in the graphics driver would no longer be contained. ' +
  'Off by default. Takes effect at the next launch. Remembered on this computer, never saved in a session.'

export function GpuSandboxToggle({ installation = false }: { installation?: boolean }): JSX.Element {
  const s = useSyncExternalStore(subscribe, () => status)
  useEffect(() => {
    if (asked) return
    asked = true
    window.api.gpuPrefs().then(publish).catch(() => { asked = false })
  }, [])
  const on = !!s?.fastShaders
  const pending = !!s && s.fastShaders !== s.active
  return (
    <div className="flex flex-col gap-0.5">
      <label
        className={`flex cursor-pointer items-center gap-1.5 font-mono text-[9px] ${on ? 'text-accent' : 'text-muted hover:text-text'}`}
        title={installation ? `${HINT} Recommended on your own show machines.` : HINT}
      >
        <input
          type="checkbox"
          checked={on}
          disabled={!s}
          onChange={(e) => window.api.gpuSetFastShaders(e.target.checked).then(publish).catch(() => {})}
          className="h-2.5 w-2.5 shrink-0 accent-accent"
        />
        faster shader loading (turns off the GPU sandbox)
      </label>
      {installation && (
        <span className="pl-4 font-mono text-[9px] leading-snug text-muted">recommended on your own show machines</span>
      )}
      {pending && (
        <span className="flex items-center gap-1.5 pl-4 font-mono text-[9px] text-accent2">
          {s?.canRelaunch ? 'restart to apply' : 'restart the app to apply'}
          {s?.canRelaunch && (
            <button
              type="button"
              onClick={() => { window.api.appRelaunch().catch(() => {}) }}
              className="rounded border border-accent2/60 px-1.5 py-0.5 text-[9px] text-accent2 hover:bg-accent2/10"
              title="Quit and start Palinopsia again now (asks to save your changes first)"
            >
              Restart
            </button>
          )}
        </span>
      )}
    </div>
  )
}
