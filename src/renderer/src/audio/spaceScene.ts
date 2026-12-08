// A scene's places for Sonify's voices arriving (a recall, the scene sequencer) :
// the store notes where the voices were and over how long the change glides, and
// the Space engine (space.ts) eases the room across it. A module of its own so
// the store never imports the engine (the engine imports the store).

import type { SpaceVoice, VoicePlace } from '@shared/spatial'

export const spaceSceneGlide: { from: Record<SpaceVoice, VoicePlace> | null; ms: number; t0: number } = { from: null, ms: 0, t0: 0 }

/** The voices leave `from` and arrive at the store's places over `ms` (0 : at once). */
export function noteSpaceSceneGlide(from: Record<SpaceVoice, VoicePlace>, ms: number): void {
  spaceSceneGlide.from = ms > 0 ? from : null
  spaceSceneGlide.ms = Math.max(0, ms)
  spaceSceneGlide.t0 = performance.now()
}

/** The voices' places as a scene keeps them (a copy : the scene never shares
 *  objects with the live state). */
export function sceneSpaceOf(v: Record<SpaceVoice, VoicePlace>): Record<SpaceVoice, VoicePlace> {
  return JSON.parse(JSON.stringify(v)) as Record<SpaceVoice, VoicePlace>
}
