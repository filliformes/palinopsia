// Assemble : the sound of a film, read for the corpus (main process).
//
// One ffmpeg pass decodes the ORIGINAL file's first audio stream to mono
// 11025 Hz float and streams it through here; nothing is kept but four numbers
// per analysis frame (1/ANALYSIS_FPS s, the picture's own frames), so a
// two-hour archive costs a few hundred KB, never its decoded audio. A file
// with no audio stream (or one ffmpeg cannot decode) simply has no sound :
// `null`, which the corpus reads as silence.
//
// The four values : the frame's RMS level, its spectral centroid, how much
// the spectrum rose (the mean rise, in dB, of 20 log-spaced bands from one
// 23 ms sub-frame to the next : the usual onset function, read in bands so a
// steady hiss stays steady) and how many onsets it holds, each picked from
// that rise against its own recent median, so a busy passage and a quiet one
// are each judged on their own terms. Written here from the textbook
// definitions; the FFT is a plain iterative radix-2.

import { spawn } from 'child_process'
import { ANALYSIS_FPS, type SoundFrames } from '@shared/assemble'
import { children, resolveFfmpeg } from './videoConvert'

const SR = 11025
const N = 512 // FFT size : 46 ms at 11025 Hz
const STEP = 256 // a sub-frame every 23 ms : fine enough to catch a click
const HOP = SR / ANALYSIS_FPS // samples per analysis frame (1378.125)
const STALL_MS = 90_000
// The spectrum is read in log-spaced bands (60 Hz .. Nyquist), not bin by bin :
// one bin of steady noise jumps by several dB from frame to frame, a band of
// many bins barely moves, so a hiss reads as steady and a hit as a hit.
const BANDS = 20
const DB_FLOOR = -90

// ── FFT (iterative radix-2, in place) ────────────────────────────────────
const bitrev = new Uint16Array(N)
for (let i = 0, j = 0; i < N; i++) {
  bitrev[i] = j
  let bit = N >> 1
  while (j & bit) {
    j ^= bit
    bit >>= 1
  }
  j |= bit
}
const cosT = new Float64Array(N / 2)
const sinT = new Float64Array(N / 2)
for (let i = 0; i < N / 2; i++) {
  cosT[i] = Math.cos((2 * Math.PI * i) / N)
  sinT[i] = -Math.sin((2 * Math.PI * i) / N)
}
const hann = new Float64Array(N)
for (let i = 0; i < N; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1))

// band edges, in bins : log-spaced, each at least one bin wide
const bandLo = new Uint16Array(BANDS)
const bandHi = new Uint16Array(BANDS)
{
  const f0 = 60
  const f1 = SR / 2
  let prev = Math.max(1, Math.round((f0 * N) / SR))
  for (let b = 0; b < BANDS; b++) {
    const hiF = f0 * Math.pow(f1 / f0, (b + 1) / BANDS)
    const hi = Math.min(N / 2, Math.max(prev + 1, Math.round((hiF * N) / SR)))
    bandLo[b] = prev
    bandHi[b] = hi
    prev = hi
  }
}

function fftPow(input: Float64Array, re: Float64Array, im: Float64Array, pow: Float64Array): void {
  for (let i = 0; i < N; i++) {
    re[bitrev[i]] = input[i] * hann[i]
    im[bitrev[i]] = 0
  }
  for (let size = 2; size <= N; size <<= 1) {
    const half = size >> 1
    const step = N / size
    for (let start = 0; start < N; start += size) {
      for (let k = 0; k < half; k++) {
        const c = cosT[k * step]
        const sn = sinT[k * step]
        const a = start + k
        const b = a + half
        const tr = re[b] * c - im[b] * sn
        const ti = re[b] * sn + im[b] * c
        re[b] = re[a] - tr
        im[b] = im[a] - ti
        re[a] += tr
        im[a] += ti
      }
    }
  }
  for (let k = 0; k < N / 2; k++) pow[k] = re[k] * re[k] + im[k] * im[k]
}

/** Per-analysis-frame sound features of a whole stream of mono samples.
 *  The spectrum is read every STEP samples (a sub-frame); onsets are picked
 *  at that rate, then everything is folded into the picture's 1/8 s frames.
 *  Exported for the offline check. */
export class SoundReader {
  private ring = new Float64Array(N)
  private ringAt = 0
  private seen = 0
  private sinceStep = 0
  private win = new Float64Array(N)
  private re = new Float64Array(N)
  private im = new Float64Array(N)
  private pow = new Float64Array(N / 2)
  private prevDb = new Float64Array(BANDS).fill(DB_FLOOR)
  private havePrev = false
  // per sub-frame
  private subEnd: number[] = [] // the sample it ends on
  private subE: number[] = [] // its energy (mean square of the STEP samples)
  private subCent: number[] = []
  private subRise: number[] = [] // mean positive band rise, dB
  private stepSq = 0

  push(x: number): void {
    this.ring[this.ringAt] = x
    this.ringAt = (this.ringAt + 1) % N
    this.stepSq += x * x
    this.seen++
    if (++this.sinceStep >= STEP) {
      this.sinceStep = 0
      this.subFrame()
    }
  }

  private subFrame(): void {
    for (let i = 0; i < N; i++) this.win[i] = this.ring[(this.ringAt + i) % N]
    fftPow(this.win, this.re, this.im, this.pow)
    let num = 0
    let den = 0
    for (let k = 1; k < N / 2; k++) {
      const m = Math.sqrt(this.pow[k])
      num += m * ((k * SR) / N)
      den += m
    }
    let rise = 0
    for (let b = 0; b < BANDS; b++) {
      let e = 0
      for (let k = bandLo[b]; k < bandHi[b]; k++) e += this.pow[k]
      const db = Math.max(DB_FLOOR, 10 * Math.log10(e / (bandHi[b] - bandLo[b]) + 1e-12))
      if (this.havePrev && db > this.prevDb[b]) rise += db - this.prevDb[b]
      this.prevDb[b] = db
    }
    this.subEnd.push(this.seen)
    this.subE.push(this.stepSq / STEP)
    this.subCent.push(den > 1e-9 ? num / den : 0)
    this.subRise.push(this.havePrev ? rise / BANDS : 0)
    this.stepSq = 0
    this.havePrev = true
  }

  /** The finished frames : sub-frames folded into analysis frames, onsets
   *  picked against their own neighbourhood. */
  finish(): SoundFrames {
    const ns = this.subE.length
    // onsets, at sub-frame rate (about 43 a second)
    const hit = new Uint8Array(ns)
    const W = 20 // ±0.5 s of context
    const tmp: number[] = []
    let last = -99
    for (let i = 1; i < ns; i++) {
      const r = this.subRise[i]
      if (r < 3 || this.subE[i] < 1e-5) continue // under 3 dB a band, or under -50 dBFS
      if (r < this.subRise[i - 1] || r < (this.subRise[i + 1] ?? 0)) continue // a local peak only
      tmp.length = 0
      for (let k = Math.max(0, i - W); k <= Math.min(ns - 1, i + W); k++) if (k !== i) tmp.push(this.subRise[k])
      tmp.sort((a, b) => a - b)
      const med = tmp.length ? tmp[tmp.length >> 1] : 0
      if (r > med * 2 + 2 && i - last >= 3) {
        hit[i] = 1
        last = i
      }
    }
    const nf = Math.max(0, Math.floor(this.seen / HOP + 0.75))
    const rms = new Float32Array(nf)
    const cent = new Float32Array(nf)
    const flux = new Float32Array(nf)
    const onset = new Uint8Array(nf)
    const cnt = new Uint16Array(nf)
    const ew = new Float64Array(nf)
    for (let i = 0; i < ns; i++) {
      const f = Math.min(nf - 1, Math.floor((this.subEnd[i] - 1) / HOP))
      if (f < 0) continue
      rms[f] += this.subE[i]
      cent[f] += this.subCent[i] * this.subE[i]
      ew[f] += this.subE[i]
      flux[f] += this.subRise[i]
      onset[f] = Math.min(255, onset[f] + hit[i])
      cnt[f]++
    }
    for (let f = 0; f < nf; f++) {
      const c = cnt[f] || 1
      rms[f] = Math.sqrt(rms[f] / c)
      cent[f] = ew[f] > 1e-12 ? cent[f] / ew[f] : 0
      flux[f] = flux[f] / c
    }
    return { rms, cent, flux, onset }
  }
}

/** The sound of `path` (its first audio stream), or null when it has none.
 *  Never rejects : a sound that can't be read is no sound. */
export function soundFrames(path: string): Promise<SoundFrames | null> {
  return new Promise((resolve) => {
    const bin = resolveFfmpeg()
    if (!bin) return resolve(null)
    const child = spawn(
      bin,
      ['-hide_banner', '-nostdin', '-i', path, '-map', '0:a:0?', '-vn', '-sn', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'],
      { windowsHide: true }
    )
    children.add(child)
    const reader = new SoundReader()
    let carry: Buffer = Buffer.alloc(0)
    let got = 0
    let guard: ReturnType<typeof setTimeout> | null = null
    const arm = (): void => {
      if (guard) clearTimeout(guard)
      guard = setTimeout(() => {
        try {
          child.kill()
        } catch {
          /* gone */
        }
      }, STALL_MS)
    }
    arm()
    child.stdout.on('data', (chunk: Buffer) => {
      arm()
      const buf: Buffer = carry.length ? Buffer.concat([carry, chunk]) : chunk
      const whole = buf.length - (buf.length % 4)
      for (let o = 0; o < whole; o += 4) {
        const x = buf.readFloatLE(o)
        reader.push(Number.isFinite(x) ? x : 0)
      }
      got += whole / 4
      carry = buf.subarray(whole)
    })
    child.stdout.on('error', () => {})
    child.stderr.on('data', () => {})
    child.stderr.on('error', () => {})
    let settled = false
    const done = (): void => {
      if (settled) return
      settled = true
      if (guard) clearTimeout(guard)
      children.delete(child)
      resolve(got > HOP ? reader.finish() : null)
    }
    child.on('error', done)
    child.on('close', done)
  })
}
