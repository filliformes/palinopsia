// Cue the next scene on one fader : a scene armed as the next one (its still
// shows as the cue), and a fader that takes the picture from the scene playing
// toward it and back, by hand (the fader, a MIDI / OSC control, a Macro knob,
// any modulator : ModTarget { kind: 'cue' }), never by a timer. At the top it is
// taken (it becomes the scene playing, at once, nothing jumps : the picture is
// already there); TAKE (store.takeCue) sends it on the next bar instead.
//
// One composition, as the Metasurface : the engine is fed a blend of the two
// (surface.ts blendComposition : every number eased across the parts the two
// share; the structure, the modulators and their bindings, from the nearer
// side, held with hysteresis around the middle and handed over under the
// compositor's short dissolve), so the GPU load stays one picture, never two.
//
// Two decks on one fader : after a take at the top, the next cue sits at the
// other end, so the fader rocks between the piece and the next one. A cue armed
// while the fader is away from the playing end waits until the fader comes back
// to it (no jump into a half-blend).
//
// A transition (another agent's scene transitions, morph.ts) plugs in at the two
// entry points this uses : the commit is store.recallScene(id, { now, ms: 0 }),
// TAKE is store.recallScene(id, { now, from }) through launch.ts; the blend is
// fed from App's loop where the Metasurface's is.
// third-party: Show control ideas (two pieces on one crossfader : an idea, no code)

import type { CompositionState } from '@shared/types'
import { normalizeComposition, useStore } from './store'
import { blendComposition } from './surface'
import { keepPersistent } from './persist'
import { setCueShownComposition, takeCueMix } from './engine/cueMod'

let armed: string | null = null // the cue the state below belongs to
let ready = true // the fader has been at the playing end since this cue was armed
let base: 0 | 1 = 0 // which side gives the structure : 0 the scene playing, 1 the cue
let lastFlip = 0
let committing = false
let cache: { src: CompositionState; norm: CompositionState; kept?: { live: CompositionState; pins: readonly string[]; c: CompositionState } } | null = null

/** How far the fader has gone toward the cue, 0..1 (the fader's position read
 *  from the end the cue sits at). */
export function cueAmount(mix: number, end: 0 | 1): number {
  return end === 1 ? mix : 1 - mix
}

/** The cue is armed, but the fader must come back to the playing end first. */
export const cueWaiting = (): boolean => !!armed && !ready

/** The composition the engine plays this frame while a cue is scrubbed (null :
 *  none, play `live` as it is). `live` : what would play without it (a morph in
 *  flight included). Called once a frame from App's loop. */
export function cueComposition(now: number, live: CompositionState, comp: { beginCrossfade(ms: number): void }): CompositionState | null {
  const st = useStore.getState()
  const { sceneId, end } = st.cue
  const mix = takeCueMix()
  const t = cueAmount(mix, end)
  if (sceneId !== armed) {
    armed = sceneId
    ready = t < 0.02
    base = 0
    cache = null
  }
  if (!sceneId) return done()
  const scene = st.scenes.find((s) => s.id === sceneId)
  if (!scene) {
    // its scene was deleted (or a Generate emptied the bank)
    queueMicrotask(() => { if (useStore.getState().cue.sceneId === sceneId) useStore.getState().armCue(null) })
    return done()
  }
  if (!ready) {
    if (t < 0.02) ready = true
    else return done()
  }
  if (t <= 0.001) {
    if (base !== 0) { base = 0; comp.beginCrossfade(240) }
    return done()
  }
  if (!cache || cache.src !== scene.composition) cache = { src: scene.composition, norm: normalizeComposition(scene.composition) }
  // (made again only when one of its three changed : it ran every frame the
  // fader was away from its end)
  if (!cache.kept || cache.kept.live !== live || cache.kept.pins !== st.pins) cache.kept = { live, pins: st.pins, c: keepPersistent(cache.norm, live, st.pins) }
  const cueComp = cache.kept.c
  // at the top : taken (the picture is already the cue's)
  if (t >= 0.995) {
    if (!committing) {
      committing = true
      queueMicrotask(() => {
        committing = false
        const s = useStore.getState()
        if (s.cue.sceneId !== sceneId) return
        s.recallScene(sceneId, { now: true, ms: 0 })
        useStore.setState((x) => ({ cue: { sceneId: null, mix: x.cue.mix, end: x.cue.end === 1 ? 0 : 1 } }))
      })
    }
    setCueShownComposition(cueComp)
    return cueComp
  }
  // the structure from the nearer side, held 4 % either side of the middle, and
  // handed over under a short dissolve (never two in a row too fast)
  const want: 0 | 1 = base === 0 ? (t > 0.54 ? 1 : 0) : t < 0.46 ? 0 : 1
  if (want !== base) {
    base = want
    if (now - lastFlip > 200) comp.beginCrossfade(320)
    lastFlip = now
  }
  const c = blendComposition(base === 1 ? cueComp : live, [
    { c: live, w: 1 - t },
    { c: cueComp, w: t }
  ])
  setCueShownComposition(c)
  return c
}

function done(): null {
  setCueShownComposition(null)
  return null
}

/** The scene `dir` steps from the cue (or from the one playing) armed as the
 *  cue (wraps; never the one playing). */
export function stepCue(dir: 1 | -1): void {
  const st = useStore.getState()
  const n = st.scenes.length
  if (n < 2) return
  const from = st.cue.sceneId ?? st.activeSceneId
  let i = st.scenes.findIndex((s) => s.id === from)
  for (let k = 0; k < n; k++) {
    i = i < 0 ? (dir > 0 ? 0 : n - 1) : (i + dir + n) % n
    if (st.scenes[i].id !== st.activeSceneId) break
  }
  st.armCue(st.scenes[i].id)
}
