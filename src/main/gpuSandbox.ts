// Faster shader loading : an opt-in, per-computer setting that starts Chromium's
// GPU process WITHOUT its sandbox (`--disable-gpu-sandbox`). Off by default.
//
// Why : inside the GPU sandbox the NVIDIA driver builds each D3D shader slowly,
// even from a cache hit. Measured on the RTX 4070 laptop (11-29, commit 3238807) :
// the same program relinked in 1985 ms sandboxed against 6 ms unsandboxed, and a
// fresh launch's first 40 triggers (tools/transition-probe.cjs --mix 40) still had
// 2 over 50 ms sandboxed, 0 unsandboxed. The cost : the GPU process (the one that
// talks to the graphics driver) runs with the app's full rights, so a crafted file
// (a shader, a film, an image) hitting a driver bug would no longer be contained.
//
// The switch must be appended before the app is ready, so the file is read
// SYNCHRONOUSLY at startup (readGpuPrefs, called from index.ts's top level). It is
// a small file of its own in userData (gpu.json) : kiosk.json belongs to
// Installation mode, and this setting holds with Installation mode off too.
// Never reachable over OSC, MCP or dataflou : only the app's own window sets it.

import { app } from 'electron'
import { readFileSync, renameSync, writeFileSync } from 'fs'
import { join } from 'path'
import type { GpuPrefs } from '@shared/types'

const SWITCH = 'disable-gpu-sandbox'

function prefsPath(): string {
  return join(app.getPath('userData'), 'gpu.json')
}

/** The saved setting. A missing file, bad JSON or anything but `true` = off. */
export function readGpuPrefs(): GpuPrefs {
  try {
    const j = JSON.parse(readFileSync(prefsPath(), 'utf8')) as unknown
    return { fastShaders: !!j && typeof j === 'object' && (j as { fastShaders?: unknown }).fastShaders === true }
  } catch {
    return { fastShaders: false }
  }
}

/** Save it (written whole through a temporary file, so a crash mid-write never
 *  leaves half a file). Takes effect at the next launch. */
export function writeGpuPrefs(p: GpuPrefs): boolean {
  const file = prefsPath()
  try {
    writeFileSync(file + '.tmp', JSON.stringify({ fastShaders: p.fastShaders === true }))
    renameSync(file + '.tmp', file)
    return true
  } catch {
    return false
  }
}

/** Read the setting and, when on, turn the GPU sandbox off for this launch.
 *  Call once, before app ready. Returns whether the sandbox is off for this run
 *  (also true when the switch came on the command line). */
export function applyGpuPrefs(): boolean {
  if (readGpuPrefs().fastShaders) app.commandLine.appendSwitch(SWITCH)
  return app.commandLine.hasSwitch(SWITCH)
}
