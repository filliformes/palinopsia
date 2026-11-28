// Idle return (installations) : nobody seen for N minutes, and a chosen scene
// comes back, or the session as its file holds it, so a piece that drifted all
// evening opens fresh for the next visitor. Who is there comes from the Body
// tracker already running (the Close tracker's body / hands / face, the Room
// tracker's people : bodyTracker.someoneSeen); it NEVER starts the camera :
// with the tracker off, the clock does not run. Off by default (the session's
// idleReturn), so long durational drift stays possible. It also brings back the
// age clocks set to start again on an idle return (the `age` modulator).
// third-party: Show control ideas (an age clock and an idle reset : an idea, no code)

import { useStore } from './store'
import { bodyTracker } from './engine/bodyTracker'
import { modEngine } from './engine/modulation'
import { leaveSession, markClean } from './sessionGuard'
import { showToast } from './components/Toast'

let lastSeen = performance.now()
let fired = false
let tracking = false
// tests : someone (true), nobody (false), or the tracker (null)
let fake: boolean | null = null

/** Once a frame from App's loop. */
export function tickIdle(now: number): void {
  const ir = useStore.getState().idleReturn
  if (!ir?.on) {
    lastSeen = now
    fired = false
    tracking = false
    return
  }
  const seen = fake ?? bodyTracker.someoneSeen()
  tracking = seen !== null
  if (seen !== false) {
    // someone there, or nothing tracked : the clock stays at zero
    lastSeen = now
    fired = false
    return
  }
  if (fired || now - lastSeen < ir.minutes * 60000) return
  fired = true
  void bringBack()
}

async function bringBack(): Promise<void> {
  const st = useStore.getState()
  const ir = st.idleReturn
  if (!ir) return
  modEngine.restartAges(true)
  if (ir.to === 'session' && st.sessionPath) {
    const path = st.sessionPath
    // unsaved work goes to a recovery copy, never a question (nobody is there)
    if (!(await leaveSession('the idle return', false))) return
    const s = await window.api.sessionLoad(path).catch(() => null)
    if (!s) return
    const cur = useStore.getState()
    cur.loadSession(s)
    cur.setSessionPath(path)
    // an installation keeps its auto-pilot playing (a load pauses it)
    if (s.sequence?.running) cur.setSequence({ enabled: true, running: true })
    markClean()
    showToast('Idle return : the session as saved')
    return
  }
  const sc = st.scenes.find((x) => x.id === ir.sceneId) ?? st.scenes[0]
  if (!sc) return
  st.recallScene(sc.id)
  showToast(`Idle return : “${sc.name}”`)
}

/** For the Output page : whether the tracker reads the room, and how long
 *  nobody has been seen (ms). */
export function idleStatus(now = performance.now()): { tracking: boolean; idleMs: number; fired: boolean } {
  return { tracking, idleMs: tracking ? Math.max(0, now - lastSeen) : 0, fired }
}

/** Test builds : pretend someone is there (true), nobody (false), or read the
 *  tracker again (null); `ago` : nobody seen since that many ms. */
export const idleTest = {
  fake(v: boolean | null, ago = 0): void {
    fake = v
    if (ago > 0) lastSeen = performance.now() - ago
  },
  status: idleStatus
}
