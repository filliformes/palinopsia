// A Sonify dice timed to Morph (diceTimed.ts) : the store holds the new patch at
// once (the page shows where it goes, one undo step), while the ENGINE is fed a
// patch on its way there over the Morph time, about 30 times a second, the same
// way the picture's morph feeds the compositor.
//   · numbers ease (gains, probes, rates, the mixer's filters, the tail);
//   · a voice turned on rises from silence, one turned off fades to it;
//   · whole numbers (a tap, a mode, an octave) and every other switch (scale,
//     root, a waveform, a path) land at the middle, the pitch gliding there;
//   · the Synth's sound is one patch for its own engine : it lands at the middle
//     (only its level and pan ease), and the output EQ is the room's (left alone
//     by the dice anyway).
// Any other change to the sound (a slider, a scene, OSC, a sequencer step) ends
// the tween : setSonify then pushes its own patch, as always.

import type { SoniConfig } from './sonify'
import { sonifyEngine } from './sonify'

const PUSH_MS = 33 // ~30 a second : the worklet's own glides smooth the steps between

let tw: { from: SoniConfig; to: SoniConfig; start: number; ms: number; lastKey: string } | null = null
let timer: ReturnType<typeof setInterval> | null = null
// A timed dice is writing the store : setSonify leaves the engine to the tween.
let held = false

/** setSonify asks : skip this push (the tween about to start feeds the engine). */
export function soniPushHeld(): boolean {
  return held
}

/** Run `fn` (a dice writing the store's sound) without its push to the engine. */
export function holdSoniPush(fn: () => void): void {
  held = true
  try {
    fn()
  } finally {
    held = false
  }
}

/** Something else changed the sound : the tween stops where it is (setSonify's
 *  own push takes over). */
export function cancelSonifyTween(): void {
  tw = null
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

export function sonifyTweenActive(): boolean {
  return tw !== null
}

const ease = (k: number): number => k * k * (3 - 2 * k)
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

function mixVal(a: unknown, b: unknown, k: number): unknown {
  if (typeof a === 'number' && typeof b === 'number') {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return b
    // a whole number on both sides is an index (a tap, a mode, an octave) : it
    // switches; anything else eases
    if (Number.isInteger(a) && Number.isInteger(b)) return k < 0.5 ? a : b
    return a + (b - a) * k
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return k < 0.5 ? a : b
    return b.map((v, i) => mixVal(a[i], v, k))
  }
  if (isObj(a) && isObj(b)) {
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(b)) out[key] = key in a ? mixVal(a[key], b[key], k) : b[key]
    // a voice (a block with its own on and gain) : on rises from silence, off fades to it
    if (typeof a.on === 'boolean' && typeof b.on === 'boolean' && typeof a.gain === 'number' && typeof b.gain === 'number' && a.on !== b.on) {
      out.on = true
      out.gain = b.on ? b.gain * k : a.gain * (1 - k)
      if (k >= 1) out.on = b.on
    }
    return out
  }
  return k < 0.5 ? a : b
}

/** The patch the engine plays `k` (0..1, eased) of the way from `a` to `b`. */
export function mixSoni(a: SoniConfig, b: SoniConfig, k: number): SoniConfig {
  if (k >= 1) return b
  const out = mixVal(a, b, k) as SoniConfig
  // the master switch and the device stay as the store has them
  out.on = b.on
  out.sinkId = b.sinkId
  out.eq = b.eq
  // the Synth's sound : one patch, at the middle; its level and pan ease
  const sa = a.synth, sb = b.synth
  if (sa && sb) {
    const s = mixVal({ on: sa.on, gain: sa.gain, pan: sa.pan }, { on: sb.on, gain: sb.gain, pan: sb.pan }, k) as { on: boolean; gain: number; pan: number }
    out.synth = { ...(k < 0.5 ? sa : sb), on: s.on, gain: s.gain, pan: s.pan }
  }
  return out
}

// root, scale, octave : a change there glides the notes (the key sequencer's way)
const keyOf = (c: SoniConfig): string => `${c.root}|${c.scale}|${c.rootOct}`

function push(): void {
  const t = tw
  if (!t) return
  const u = (performance.now() - t.start) / t.ms
  const k = u >= 1 ? 1 : ease(Math.max(0, u))
  const cfg = mixSoni(t.from, t.to, k)
  const key = keyOf(cfg)
  if (key !== t.lastKey) {
    sonifyEngine.glideNext(Math.min(4, t.ms / 2000))
    t.lastKey = key
  }
  sonifyEngine.pushConfig(cfg)
  if (u >= 1) cancelSonifyTween()
}

/** Ease the engine from `from` to `to` (the store's new patch) over `ms`. */
export function beginSonifyTween(from: SoniConfig, to: SoniConfig, ms: number): void {
  // a tween already under way : the new one starts from where it is
  if (tw) {
    const u = (performance.now() - tw.start) / tw.ms
    from = mixSoni(tw.from, tw.to, u >= 1 ? 1 : ease(Math.max(0, u)))
  }
  cancelSonifyTween()
  tw = { from, to, start: performance.now(), ms: Math.max(1, ms), lastKey: keyOf(from) }
  push()
  timer = setInterval(push, PUSH_MS)
}
