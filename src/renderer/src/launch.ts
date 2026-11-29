// Launch on the beat : a press that would change the piece at once (a scene
// recalled, the Master FX chain stepped, a layer's next source, its A↔B
// crossfade, Generate, the cue's TAKE) waits for the next beat, bar or two bars
// of the shared beat clock (audio/soniClock.ts : the composition's BPM, Ableton
// Link's bars while it is on, a MIDI clock followed), then runs as it always
// did (its morph starts there). 'off' : at once, as before.
//
// One waiting press per kind (`key`) : a second scene pressed before the bar
// replaces the first, as on a clip launcher; different kinds wait side by side
// and land together. What fired them shows a ring that closes as the beat comes
// (LaunchRing.tsx). No store import (the store calls in), so it stays a leaf.
// third-party: Show control ideas (launch quantization as clip launchers have it : an idea, no code)

import type { LaunchQuantize } from '@shared/types'
import { soniBar, soniBeats } from './audio/soniClock'

export const LAUNCH_QS: LaunchQuantize[] = ['off', 'beat', 'bar', 'bar2']
export const LAUNCH_Q_LABEL: Record<LaunchQuantize, string> = { off: 'now', beat: 'beat', bar: 'bar', bar2: '2 bars' }
export const isLaunchQ = (v: unknown): v is LaunchQuantize => typeof v === 'string' && (LAUNCH_QS as string[]).includes(v)

export interface PendingLaunch {
  key: string // the kind : 'scene', 'chain', 'gen', 'layer:<i>:src', 'layer:<i>:ab'
  tag: string // what exactly (a scene id, a theme id…) : the ring finds its button by it
  label: string // in words, for the tooltips
  from: number // the beat it was pressed on
  at: number // the beat it lands on
  unit: number // the step it was quantized to, in beats
  run: () => void
}

const pending = new Map<string, PendingLaunch>()
const listeners = new Set<() => void>()
let inLaunch = false
// A press this close after a boundary (in beats) still lands on it : the bar
// heard a hair before the hand reached the pad.
const GRACE = 0.08

function notify(): void {
  for (const fn of listeners) {
    try { fn() } catch (e) { console.warn('[launch] listener', e) }
  }
}

/** The quantize step in beats (a bar is Link's while it is on, else 4). */
export function launchUnit(q: LaunchQuantize): number {
  return q === 'beat' ? 1 : q === 'bar' ? soniBar() : q === 'bar2' ? 2 * soniBar() : 0
}

/** The beat a press now lands on, for a step of `unit` beats. */
function landing(beats: number, unit: number): number {
  const into = beats - Math.floor(beats / unit) * unit
  if (into < GRACE) return beats // just past the boundary : now
  return Math.ceil(beats / unit - 1e-9) * unit
}

/** Run `run` on the next `q` boundary (at once when `q` is 'off', when a queued
 *  press is running, or when the boundary is now). Replaces a press of the same
 *  `key` still waiting. */
export function launchOnBeat(q: LaunchQuantize, key: string, tag: string, label: string, run: () => void): void {
  const unit = launchUnit(q)
  if (unit <= 0 || inLaunch) {
    pending.delete(key)
    runNow(run)
    return
  }
  const now = soniBeats()
  const at = landing(now, unit)
  if (at <= now) {
    pending.delete(key)
    runNow(run)
    notify()
    return
  }
  pending.set(key, { key, tag, label, from: now, at, unit, run })
  notify()
}

/** A press landing now (on the boundary, or with nothing to wait for) runs as
 *  a queued one does, flagged : the store action it calls back (recallScene,
 *  fireAction) must not queue it again. Without the flag a press inside the
 *  grace (or at the clock's first beat, 0) queued itself, landed at once, and
 *  called itself again until the stack ran out. */
function runNow(run: () => void): void {
  const was = inLaunch
  inLaunch = true
  try { run() } finally { inLaunch = was }
}

/** True while a queued press runs : its own store action must not queue it
 *  again (the gate in recallScene, Generate…). */
export const launching = (): boolean => inLaunch

/** Once a frame from App's loop, after the beat clock's tick : the presses
 *  whose beat has come run, in the order they were pressed. */
export function tickLaunch(beats = soniBeats()): void {
  if (!pending.size) return
  let fired = false
  for (const p of [...pending.values()]) {
    // the count went back (a Sonify sequencer started alone puts it at 0, Link
    // came on or off) : the press waits for the next boundary on the new count
    if (beats < p.from - 0.01) {
      p.from = beats
      p.at = Math.max(beats + 1e-3, Math.ceil(beats / p.unit - 1e-9) * p.unit)
      fired = true
      continue
    }
    if (beats < p.at - 1e-6) continue
    pending.delete(p.key)
    inLaunch = true
    try { p.run() } catch (e) { console.error('[launch]', e) } finally { inLaunch = false }
    fired = true
  }
  if (fired) notify()
}

/** What waits now. */
export function pendingLaunches(): PendingLaunch[] {
  return [...pending.values()]
}

/** The press of kind `key` waiting (optionally : only for `tag`). */
export function pendingLaunch(key: string, tag?: string): PendingLaunch | null {
  const p = pending.get(key)
  return p && (tag === undefined || p.tag === tag) ? p : null
}

/** How far a waiting press is to its beat, 0 (just pressed) .. 1 (landing). */
export function launchProgress(p: PendingLaunch, beats = soniBeats()): number {
  const span = p.at - p.from
  return span <= 0 ? 1 : Math.max(0, Math.min(1, (beats - p.from) / span))
}

/** Drop what waits (all, or one kind) : a session replaced, the menu's cancel. */
export function cancelLaunches(key?: string): void {
  if (key === undefined) {
    if (!pending.size) return
    pending.clear()
  } else if (!pending.delete(key)) return
  notify()
}

export function onLaunchChange(fn: () => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
