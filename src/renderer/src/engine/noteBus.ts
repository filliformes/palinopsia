// The note bus : every MIDI note-on the instrument hears, for the engines that play
// notes themselves (the Stamp source drops one copy per note, its pitch and
// velocity shaping it). midi.ts pushes each note-on here as it arrives (not while
// MIDI Learn is on : learning swallows the controller, as for every other target);
// an engine reads the notes newer than the last one it saw, once a frame.
//
// Nothing here touches the store : a keyboard played fast (or a sequencer's
// stream of notes) costs one array write a note, never a store write
// (memory : the MIDI CC flood of 11-19). Live state, never saved.

export interface NoteOn {
  seq: number // increasing : a reader keeps the last one it took
  at: number // performance.now() when it arrived
  pitch: number // 0..127
  vel: number // 0..1
  channel: number // 0..15
}

const SIZE = 256
const ring: NoteOn[] = []
let seq = 0

export const noteBus = {
  /** A note-on (velocity 0..1). */
  push(pitch: number, vel: number, channel: number): void {
    seq++
    const n: NoteOn = { seq, at: performance.now(), pitch, vel: vel < 0 ? 0 : vel > 1 ? 1 : vel, channel }
    if (ring.length < SIZE) ring.push(n)
    else ring[(seq - 1) % SIZE] = n
  },
  /** The last note's number (a new reader starts there : it never replays the past). */
  last(): number {
    return seq
  },
  /** The notes after `since` that arrived within `maxAgeMs`, oldest first (a slot
   *  that was not drawn for a while never fires a burst of old notes). */
  since(since: number, maxAgeMs = 500): NoteOn[] {
    if (since >= seq) return []
    const now = performance.now()
    const out: NoteOn[] = []
    for (const n of ring) if (n.seq > since && now - n.at <= maxAgeMs) out.push(n)
    out.sort((a, b) => a.seq - b.seq)
    return out
  }
}
