// Video ingest conversion : ffmpeg-backed support for the codecs Chromium can't
// play — DXV3 (Resolume), HAP / HAP Alpha / HAP Q, ProRes, DNxHD… On import the
// renderer PROBES a file; if its codec needs conversion, CONVERT transcodes it
// once into an ALL-INTRA H.264 cache file (every frame a keyframe), which:
//   - plays in the existing <video> pipeline,
//   - scrubs / reverses smoothly (the all-intra fix), and
//   - gives the coming FrameStore (WebCodecs) perfect per-frame random access
//     for the modulatable playhead + video granulation.
// The cache lives in userData/video-cache keyed by path+size+mtime, so a clip
// converts once and is found instantly on every later import / session load.
//
// ffmpeg is resolved from (in order): the OPSIA_FFMPEG env var, the optional
// `ffmpeg-static` package (if installed), then `ffmpeg` on PATH.
// third-party: FFmpeg (the ffmpeg-static binary)

import { app, ipcMain } from 'electron'
import { spawn, type ChildProcess } from 'child_process'
import { createHash } from 'crypto'
import { existsSync, mkdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'fs'
import { join } from 'path'

// In-flight converts keyed by CACHE path : a second request for the same clip
// (source A+B on one file, warm sweep vs foreground import, multi-layer session
// load) awaits the same promise instead of spawning a second ffmpeg writing the
// same file (which corrupts the cache).
const inflight = new Map<string, Promise<{ ok: boolean; path?: string; cached?: boolean; error?: string }>>()
// Live ffmpeg children, killed on app quit so a long transcode never orphans.
// Exported so the Assemble analyser's streaming ffmpeg joins the same reaping.
export const children = new Set<ChildProcess>()
export function killAllConverts(): void {
  for (const c of children) {
    try { c.kill() } catch { /* already gone */ }
  }
  children.clear()
}

let ffmpegPath: string | null | undefined // undefined = not probed yet

export function resolveFfmpeg(): string | null {
  if (ffmpegPath !== undefined) return ffmpegPath
  if (process.env.OPSIA_FFMPEG && existsSync(process.env.OPSIA_FFMPEG)) {
    ffmpegPath = process.env.OPSIA_FFMPEG
    return ffmpegPath
  }
  try {
    // Optional dependency : present when `npm i ffmpeg-static` has been run.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    let p = require('ffmpeg-static') as string | null
    // Packaged app : the binary lives in the asarUnpack'd copy (an exe can't be
    // spawned from inside app.asar) — electron-builder.yml unpacks ffmpeg-static.
    if (p) p = p.replace('app.asar', 'app.asar.unpacked')
    if (p && existsSync(p)) {
      ffmpegPath = p
      return ffmpegPath
    }
  } catch {
    /* not installed : fall through to PATH */
  }
  ffmpegPath = 'ffmpeg' // trust PATH; a failed spawn reports cleanly below
  return ffmpegPath
}

/** Run ffmpeg, resolving with its stderr text (ffmpeg logs info to stderr). */
/** `timeoutMs` : killed past it (a file on an offline share or a cloud
 *  placeholder can hang ffmpeg for ever). */
function runFfmpeg(args: string[], onStderr?: (chunk: string) => void, timeoutMs = 0): Promise<{ code: number; err: string }> {
  return new Promise((resolve, reject) => {
    const bin = resolveFfmpeg()
    if (!bin) return reject(new Error('ffmpeg not found'))
    const child = spawn(bin, args, { windowsHide: true })
    children.add(child)
    const timer = timeoutMs > 0 ? setTimeout(() => { try { child.kill() } catch { /* gone */ } }, timeoutMs) : null
    let err = ''
    // An EPIPE on either pipe (most likely when killAllConverts reaps this
    // child on quit, mid-scan) arrives as an unhandled 'error' event, which
    // THROWS in main and takes the app with it.
    child.stdout?.on('error', () => {})
    child.stderr.on('error', () => {})
    child.stderr.on('data', (d: Buffer) => {
      const s = d.toString()
      err += s
      if (err.length > 65536) err = err.slice(-32768)
      onStderr?.(s)
    })
    child.on('error', (e) => { if (timer) clearTimeout(timer); children.delete(child); reject(e) })
    child.on('close', (code) => { if (timer) clearTimeout(timer); children.delete(child); resolve({ code: code ?? -1, err }) })
  })
}

// ── Keyframe index ───────────────────────────────────────────────────────
// A seek that lands EXACTLY on a keyframe decodes one frame; anywhere else it
// decodes from the previous keyframe forward : on heavy long-GOP footage that is
// 0.5-3 s per seek (measured), which freezes fast-forward and reverse. The
// player uses this index to step keyframe to keyframe when its seeks are slow.
// ffmpeg decodes only the keyframes (-skip_frame nokey), showinfo prints each
// one's time. Cached per file (path + size + mtime); deduped while running.
const kfCache = new Map<string, number[]>()
const kfInflight = new Map<string, Promise<number[] | null>>()
const KF_MAX = 50000
const KF_TIMEOUT_MS = 120000

export function keyframeTimes(path: string): Promise<number[] | null> {
  let key: string
  try {
    const st = statSync(path)
    key = `${path}|${st.size}|${st.mtimeMs}`
  } catch {
    return Promise.resolve(null)
  }
  const hit = kfCache.get(key)
  if (hit) return Promise.resolve(hit)
  const running = kfInflight.get(key)
  if (running) return running
  const job = new Promise<number[] | null>((resolve) => {
    const bin = resolveFfmpeg()
    if (!bin) return resolve(null)
    const child = spawn(
      bin,
      ['-hide_banner', '-nostats', '-skip_frame', 'nokey', '-i', path, '-map', '0:v:0', '-an', '-vf', 'showinfo', '-f', 'null', '-'],
      { windowsHide: true }
    )
    children.add(child)
    const times: number[] = []
    let buf = ''
    const timer = setTimeout(() => {
      try { child.kill() } catch { /* gone */ }
    }, KF_TIMEOUT_MS)
    child.stdout?.on('error', () => {})
    child.stderr.on('error', () => {})
    child.stderr.on('data', (d: Buffer) => {
      buf += d.toString()
      const lines = buf.split(/\r?\n/)
      buf = lines.pop() ?? ''
      for (const l of lines) {
        const m = l.match(/pts_time:\s*(-?[\d.]+)/)
        if (m && times.length < KF_MAX) times.push(Number(m[1]))
      }
    })
    const done = (ok: boolean): void => {
      clearTimeout(timer)
      children.delete(child)
      kfInflight.delete(key)
      if (!ok || times.length === 0) return resolve(null)
      const sorted = Array.from(new Set(times.filter(Number.isFinite))).sort((a, b) => a - b)
      kfCache.set(key, sorted)
      resolve(sorted)
    }
    child.on('error', () => done(false))
    child.on('close', (code) => done(code === 0))
  })
  kfInflight.set(key, job)
  return job
}

const parseClock = (s: string): number => {
  const m = s.match(/(\d+):(\d+):(\d+(?:\.\d+)?)/)
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0
}

// Codecs Chromium's <video> cannot decode : convert these. (h264/hevc/vp8/vp9/
// av1 in mp4/webm play natively and are left untouched.)
const CONVERT_CODECS = /\b(dxv[0-9]*|hap|prores|dnxhd|mpeg2video|mpeg1video|mpeg4|msmpeg4v?[0-9]*|wmv[0-9]|vc1|h263|mjpeg|cfhd|qtrle|rawvideo)\b/i
// Containers Chromium's stock pipeline doesn't open, whatever the codec inside.
const CONVERT_CONTAINERS = /\.(avi|mxf|mpg|mpeg|m2v)$/i

export interface VideoProbeResult {
  ok: boolean
  codec: string | null
  durationSec: number
  width: number
  height: number
  needsConvert: boolean
  ffmpegAvailable: boolean
  error?: string
}

export async function probe(path: string): Promise<VideoProbeResult> {
  try {
    // `ffmpeg -i <file>` exits non-zero (no output requested) but prints the
    // stream info we need on stderr : codec name + duration + frame size.
    const { err } = await runFfmpeg(['-hide_banner', '-i', path])
    const codec = err.match(/Video:\s*([a-z0-9_]+)/i)?.[1]?.toLowerCase() ?? null
    const durationSec = parseClock(err.match(/Duration:\s*([\d:.]+)/)?.[1] ?? '')
    // Frame size, from the Video: line only : the first `<W>x<H>` field after
    // the pixel format. Anchoring on `Video:` keeps an audio or data stream out
    // of it, and the `[SAR 1:1 DAR 16:9]` that follows on the same line is a
    // pair of RATIOS, not a size — the lazy match stops before it.
    const dim = err.match(/Video:.*?,\s*(\d+)x(\d+)/)
    return {
      ok: codec !== null,
      codec,
      durationSec,
      width: dim ? Number(dim[1]) : 0,
      height: dim ? Number(dim[2]) : 0,
      needsConvert: codec !== null && (CONVERT_CODECS.test(codec) || CONVERT_CONTAINERS.test(path)),
      ffmpegAvailable: true
    }
  } catch (e) {
    // ffmpeg missing entirely : the renderer falls back to trying <video> as-is.
    return { ok: false, codec: null, durationSec: 0, width: 0, height: 0, needsConvert: false, ffmpegAvailable: false, error: (e as Error).message }
  }
}

/** Cache path for one source, under one ENCODE PROFILE. The profile joins both
 *  the identity hash and the file name, because the same source can be cached
 *  under more than one encode : without it, a clip already bridged by
 *  convertToCache (full-res, crf 16) would be found on disk by the Collage
 *  optimiser and handed back as if it were the lean 720p file it asked for.
 *  No profile = the original naming, whose files already exist on disk. */
/** The all-intra cache directory (userData/video-cache). Clips that live here are
 *  already every-frame-keyframe H.264, so they scrub / reverse smoothly. */
export function videoCacheDir(): string {
  return join(app.getPath('userData'), 'video-cache')
}

/** Is this file already an all-intra cache clip (⇒ smooth reverse already)? */
export function isCachedVideo(path: string): boolean {
  try {
    const dir = videoCacheDir()
    return path.startsWith(dir) || decodeURIComponent(path).startsWith(dir)
  } catch {
    return false
  }
}

function cachePathFor(src: string, profile?: { tag: string; suffix: string }): string {
  const st = statSync(src)
  const key = createHash('sha1')
    .update(`${src}|${st.size}|${st.mtimeMs}${profile ? `|${profile.tag}` : ''}`)
    .digest('hex')
    .slice(0, 20)
  const dir = videoCacheDir()
  mkdirSync(dir, { recursive: true })
  return join(dir, `${key}${profile?.suffix ?? ''}.mp4`)
}

/** Is `path` already in the all-intra cache (no ffmpeg needed to play it)? */
export function isConverted(path: string): boolean {
  try {
    const out = cachePathFor(path)
    return existsSync(out) && statSync(out).size > 0
  } catch {
    return false
  }
}

/** Convert one clip into the all-intra cache. ATOMIC (writes to .tmp, renames on
 *  success, unlinks on failure — a truncated cache file is never trusted) and
 *  DEDUPED (concurrent requests for the same clip share one ffmpeg). */
export function convertToCache(
  path: string,
  onProgress?: (pct: number) => void
): Promise<{ ok: boolean; path?: string; cached?: boolean; error?: string }> {
  let out: string
  try {
    out = cachePathFor(path)
  } catch (e) {
    return Promise.resolve({ ok: false, error: (e as Error).message })
  }
  if (existsSync(out) && statSync(out).size > 0) return Promise.resolve({ ok: true, path: out, cached: true })
  const running = inflight.get(out)
  if (running) return running
  const job = (async (): Promise<{ ok: boolean; path?: string; cached?: boolean; error?: string }> => {
    const tmp = `${out}.tmp`
    try {
      const p = await probe(path)
      if (!p.ffmpegAvailable) {
        return { ok: false, error: 'ffmpeg not found : set OPSIA_FFMPEG, install ffmpeg-static, or add ffmpeg to PATH' }
      }
      const dur = Math.max(p.durationSec, 0.001)
      const { code } = await runFfmpeg(
        [
          '-hide_banner', '-y', '-i', path,
          '-an', // clips are visual sources : no audio track in the cache
          '-c:v', 'libx264', '-g', '1', '-bf', '0', // ALL-INTRA : every frame a keyframe
          '-crf', '16', '-preset', 'fast', '-pix_fmt', 'yuv420p',
          '-movflags', '+faststart',
          '-f', 'mp4', tmp
        ],
        (chunk) => {
          const t = chunk.match(/time=([\d:.]+)/)?.[1]
          if (t) onProgress?.(Math.min(0.99, parseClock(t) / dur))
        }
      )
      if (code !== 0 || !existsSync(tmp) || statSync(tmp).size === 0) {
        try { if (existsSync(tmp)) unlinkSync(tmp) } catch { /* best effort */ }
        return { ok: false, error: `ffmpeg exited ${code}` }
      }
      renameSync(tmp, out) // atomic on the same volume : cache is whole or absent
      onProgress?.(1)
      return { ok: true, path: out, cached: false }
    } catch (e) {
      try { if (existsSync(tmp)) unlinkSync(tmp) } catch { /* best effort */ }
      return { ok: false, error: (e as Error).message }
    } finally {
      inflight.delete(out)
    }
  })()
  inflight.set(out, job)
  return job
}

// The Collage optimise profile. The wall SEEKS constantly — every window loop,
// every churn re-roll, every cut of an assemblage-fed piece — and on a long-GOP
// file each seek has to decode forward from the previous keyframe, which stutters
// a wall of 50 pieces. convertToCache above only bridges the codecs Chromium
// cannot decode AT ALL, so ordinary long-GOP H.264 / HEVC — exactly the case that
// stutters — passes through untouched. This profile converts EVERYTHING, and
// downscales while it is at it : a piece in a 50-cut wall is drawn into a
// 384–640 px square of an array layer, so every pixel above 720p is decoded and
// then thrown away. crf 20 rather than 16 : all-intra at 30 fps is already fat,
// and the pieces are seen postage-stamp sized.
const COLLAGE_PROFILE = { tag: 'collage720', suffix: '.c720' }

/** Force-convert one clip into the lean, seek-friendly Collage cache (720p max,
 *  30 fps, all-intra H.264, no audio) whatever its source codec. Same atomic +
 *  deduped contract as convertToCache, and a separate cache name (see
 *  cachePathFor) so the two encodes never stand in for each other. */
/** The optimised cache file for `src`, if one has already been made. Lets a
 *  plain re-scan KEEP an earlier optimise pass instead of silently reverting the
 *  pool to the original long-GOP files — the user would have no way to tell that
 *  their smooth wall had just been undone by a ↻. */
export function collageCacheFor(src: string): string | null {
  try {
    const out = cachePathFor(src, COLLAGE_PROFILE)
    return existsSync(out) && statSync(out).size > 0 ? out : null
  } catch {
    return null // unreadable source : the caller's probe will report it
  }
}

export function convertForCollage(
  path: string,
  onProgress?: (pct: number) => void
): Promise<{ ok: boolean; path?: string; cached?: boolean; error?: string }> {
  let out: string
  try {
    out = cachePathFor(path, COLLAGE_PROFILE)
  } catch (e) {
    return Promise.resolve({ ok: false, error: (e as Error).message })
  }
  if (existsSync(out) && statSync(out).size > 0) return Promise.resolve({ ok: true, path: out, cached: true })
  const running = inflight.get(out)
  if (running) return running
  const job = (async (): Promise<{ ok: boolean; path?: string; cached?: boolean; error?: string }> => {
    const tmp = `${out}.tmp`
    try {
      const p = await probe(path)
      if (!p.ffmpegAvailable) {
        return { ok: false, error: 'ffmpeg not found : set OPSIA_FFMPEG, install ffmpeg-static, or add ffmpeg to PATH' }
      }
      const dur = Math.max(p.durationSec, 0.001)
      const { code } = await runFfmpeg(
        [
          '-hide_banner', '-y', '-i', path,
          '-an', // clips are visual sources : no audio track in the cache
          // min(720,ih) so a 480p clip stays 480p instead of being blown up into
          // pixels it never had (an upscale would only make the decode dearer),
          // and trunc(…/2)*2 keeps the height EVEN, which yuv420p demands and an
          // odd-height source would otherwise break on. The single quotes are
          // ffmpeg's own : they keep the comma inside min() out of the filter
          // separator.
          '-vf', "scale=-2:'trunc(min(720,ih)/2)*2',fps=30",
          '-c:v', 'libx264', '-g', '1', '-bf', '0', // ALL-INTRA : every seek lands on a keyframe
          '-crf', '20', '-preset', 'fast', '-pix_fmt', 'yuv420p',
          '-movflags', '+faststart',
          '-f', 'mp4', tmp
        ],
        (chunk) => {
          const t = chunk.match(/time=([\d:.]+)/)?.[1]
          if (t) onProgress?.(Math.min(0.99, parseClock(t) / dur))
        }
      )
      if (code !== 0 || !existsSync(tmp) || statSync(tmp).size === 0) {
        try { if (existsSync(tmp)) unlinkSync(tmp) } catch { /* best effort */ }
        return { ok: false, error: `ffmpeg exited ${code}` }
      }
      renameSync(tmp, out) // atomic on the same volume : cache is whole or absent
      onProgress?.(1)
      return { ok: true, path: out, cached: false }
    } catch (e) {
      try { if (existsSync(tmp)) unlinkSync(tmp) } catch { /* best effort */ }
      return { ok: false, error: (e as Error).message }
    } finally {
      inflight.delete(out)
    }
  })()
  inflight.set(out, job)
  return job
}

// ── The Collage voice's sound files ─────────────────────────────────────────
// Sonify's Collage voice hears every film's ORIGINAL file (the Collage caches
// carry no sound), through an <audio> element. An element playing a video file
// still reads the whole file to get at its sound : an iPhone original runs 15 to
// 36 Mbit/s for 0.15 of audio, so ten pieces had the main process streaming up
// to 360 Mbit/s of picture nobody decoded (measured on an installation's pool of
// 1080p and 4K iPhone clips). Each original gets an audio-only copy instead :
// its first audio track, stream-copied when it is AAC (no re-encode : a 30 s
// clip takes a fraction of a second), AAC 192k otherwise. Same timeline as the
// original, so the voice holds it to the film exactly as before. A file with
// no sound gets an empty `.a.none` marker, so it is never probed again.
const AUDIO_TAG = 'audio1'

function audioPathsFor(src: string): { out: string; none: string } {
  const st = statSync(src)
  const key = createHash('sha1').update(`${src}|${st.size}|${st.mtimeMs}|${AUDIO_TAG}`).digest('hex').slice(0, 20)
  const dir = videoCacheDir()
  mkdirSync(dir, { recursive: true })
  return { out: join(dir, `${key}.a.m4a`), none: join(dir, `${key}.a.none`) }
}

const audioInflight = new Map<string, Promise<{ ok: boolean; path?: string; silent?: boolean; error?: string }>>()

/** The audio-only copy of `src` for the Collage voice : made once, then found. */
const AUDIO_PROBE_MS = 60000
const AUDIO_COPY_MS = 600000 // an hour-long film's sound re-encoded, with room to spare
export function audioForCollage(src: string): Promise<{ ok: boolean; path?: string; silent?: boolean; error?: string }> {
  let paths: { out: string; none: string }
  try {
    paths = audioPathsFor(src)
  } catch (e) {
    return Promise.resolve({ ok: false, error: (e as Error).message })
  }
  const { out, none } = paths
  if (existsSync(out) && statSync(out).size > 0) return Promise.resolve({ ok: true, path: out })
  if (existsSync(none)) return Promise.resolve({ ok: true, silent: true })
  const running = audioInflight.get(out)
  if (running) return running
  const job = (async (): Promise<{ ok: boolean; path?: string; silent?: boolean; error?: string }> => {
    const tmp = `${out}.tmp`
    try {
      // (each run bounded : a hung probe held the one-at-a-time queue, and every
      // film after it, for ever)
      const { err } = await runFfmpeg(['-hide_banner', '-i', src], undefined, AUDIO_PROBE_MS)
      const codec = err.match(/Stream #\d+:\d+[^\n]*?: Audio:\s*([a-z0-9_]+)/i)?.[1]?.toLowerCase() ?? null
      if (!codec) {
        // silent only when ffmpeg did read the file (could not open it : no
        // marker, so the next time asks again)
        if (!/Input #0/.test(err)) return { ok: false, error: 'could not read the file' }
        writeFileSync(none, '')
        return { ok: true, silent: true }
      }
      const { code } = await runFfmpeg([
        '-hide_banner', '-y', '-i', src,
        '-map', '0:a:0', '-vn', '-sn', '-dn',
        ...(codec === 'aac' ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '192k']),
        '-movflags', '+faststart', '-f', 'mp4', tmp
      ], undefined, AUDIO_COPY_MS)
      if (code !== 0 || !existsSync(tmp) || statSync(tmp).size === 0) {
        try { if (existsSync(tmp)) unlinkSync(tmp) } catch { /* best effort */ }
        return { ok: false, error: `ffmpeg exited ${code}` }
      }
      renameSync(tmp, out)
      return { ok: true, path: out }
    } catch (e) {
      try { if (existsSync(tmp)) unlinkSync(tmp) } catch { /* best effort */ }
      return { ok: false, error: (e as Error).message }
    } finally {
      audioInflight.delete(out)
    }
  })()
  audioInflight.set(out, job)
  return job
}

// Warm every video file sitting next to a loaded session : probe each one and
// pre-convert the exotic codecs (DXV/HAP/ProRes…) into the all-intra cache in the
// BACKGROUND, sequentially (one ffmpeg at a time : no CPU spike), so by the time
// the performer reaches for a clip it imports instantly. Fire-and-forget.
const VIDEO_EXTS = /\.(mp4|m4v|mov|dxv|webm|mkv|avi|mpg|mpeg|mxf|m2v)$/i
export const AUDIO_EXTS = /\.(wav|mp3|flac|ogg|oga|opus|aac|m4a|aif|aiff|wma|caf)$/i
// Pictures (Specimen's scan bank) : what the renderer decodes itself, and what is
// converted once to a PNG copy (a scanner's TIFF, a phone's HEIC).
export const PICTURE_EXTS = /\.(png|jpe?g|webp|bmp|gif|tiff?|heic|heif)$/i
const NATIVE_PICTURE = /\.(png|jpe?g|webp|bmp|gif)$/i
const pictureInflight = new Map<string, Promise<{ ok: boolean; path?: string; error?: string }>>()

/** A picture the renderer can decode : the file itself, or its PNG copy, made
 *  once in the cache (keyed by path, size and date, like the video copies). */
export function pictureForSpecimen(src: string): Promise<{ ok: boolean; path?: string; error?: string }> {
  if (NATIVE_PICTURE.test(src)) return Promise.resolve({ ok: true, path: src })
  if (!PICTURE_EXTS.test(src)) return Promise.resolve({ ok: false, error: 'not a picture' })
  let out: string
  try {
    const st = statSync(src)
    const key = createHash('sha1').update(`${src}|${st.size}|${st.mtimeMs}|pic1`).digest('hex').slice(0, 20)
    const dir = videoCacheDir()
    mkdirSync(dir, { recursive: true })
    out = join(dir, `${key}.p.png`)
  } catch (e) {
    return Promise.resolve({ ok: false, error: (e as Error).message })
  }
  if (existsSync(out) && statSync(out).size > 0) return Promise.resolve({ ok: true, path: out })
  const running = pictureInflight.get(out)
  if (running) return running
  const job = (async (): Promise<{ ok: boolean; path?: string; error?: string }> => {
    const tmp = `${out}.tmp.png`
    try {
      // the first picture of the file (a multi-page TIFF : its first page), 8 bits
      const { code, err } = await runFfmpeg(['-hide_banner', '-y', '-i', src, '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'image2', '-c:v', 'png', tmp], undefined, 120000)
      if (code !== 0 || !existsSync(tmp) || statSync(tmp).size === 0) {
        try { if (existsSync(tmp)) unlinkSync(tmp) } catch { /* best effort */ }
        const why = err.split('\n').filter((l) => /error|invalid|unsupported/i.test(l)).slice(-1)[0]
        return { ok: false, error: why ? why.trim() : `ffmpeg exited ${code}` }
      }
      renameSync(tmp, out)
      return { ok: true, path: out }
    } catch (e) {
      try { if (existsSync(tmp)) unlinkSync(tmp) } catch { /* best effort */ }
      return { ok: false, error: (e as Error).message }
    } finally {
      pictureInflight.delete(out)
    }
  })()
  pictureInflight.set(out, job)
  return job
}
// what the player decodes itself; anything else (AIFF, WMA, CAF) plays from an
// audio-only copy made once by ffmpeg (audioForCollage)
const NATIVE_AUDIO = /\.(wav|mp3|flac|ogg|oga|opus|aac|m4a)$/i
let warming = false
let warmingDir: string | null = null
// Folders requested while a sweep is in flight : queued (deduped) to run after,
// so loading session A then quickly session B (a different folder) still warms B.
const pendingWarm = new Set<string>()
export async function warmVideoFolder(dir: string): Promise<void> {
  if (warming) {
    if (dir !== warmingDir) pendingWarm.add(dir) // queue it, don't drop it
    return
  }
  warming = true
  warmingDir = dir
  try {
    const { readdirSync } = await import('fs')
    const files = readdirSync(dir)
      .filter((f) => VIDEO_EXTS.test(f))
      .map((f) => join(dir, f))
    for (const f of files) {
      try {
        const p = await probe(f)
        if (!p.ffmpegAvailable) return // no ffmpeg : nothing to warm
        if (!p.needsConvert) continue
        const res = await convertToCache(f) // deduped + atomic (shared with imports)
        if (res.ok && !res.cached) console.log(`[video] warmed ${f}`)
      } catch {
        /* one bad file must not stop the sweep */
      }
    }
  } catch {
    /* unreadable dir : ignore */
  } finally {
    warming = false
    warmingDir = null
    // Drain one queued folder (fire-and-forget); it re-enters and drains the next.
    const next = pendingWarm.values().next().value
    if (next !== undefined) { pendingWarm.delete(next); void warmVideoFolder(next) }
  }
}

export function registerVideoConvert(): void {
  // The Import Audio source and the Audio Layer : the file it plays. `force` : the
  // player refused it (an odd codec in a common container, ALAC in an m4a) : the
  // copy. A film plays its soundtrack, from the same audio-only copy as the
  // Collage voice's.
  ipcMain.handle('audio:playable', async (_e, path: string, force?: boolean) => {
    if (typeof path !== 'string') return { ok: false, error: 'not a sound file' }
    const film = VIDEO_EXTS.test(path)
    if (!film && !AUDIO_EXTS.test(path)) return { ok: false, error: 'not a sound file' }
    if (!force && !film && NATIVE_AUDIO.test(path)) return { ok: true, path }
    const r = await audioForCollage(path)
    return r.ok && r.path
      ? { ok: true, path: r.path }
      : { ok: false, error: r.error ?? (r.silent ? (film ? 'the film has no sound' : 'no sound in the file') : 'no copy') }
  })
  // A sound's analysis for the audio modulators and the audio player (made once,
  // cached; audioAnalysis.ts).
  // Specimen's pictures : the file, or a PNG copy of a TIFF / HEIC.
  ipcMain.handle('picture:playable', async (_e, path: string) => {
    if (typeof path !== 'string') return { ok: false, error: 'not a picture' }
    return pictureForSpecimen(path)
  })
  ipcMain.handle('audio:analysis', async (_e, path: string) => {
    try {
      const { analyseAudio } = await import('./audioAnalysis')
      return await analyseAudio(path)
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  })
  ipcMain.handle('video:probe', async (_e, path: string) => {
    try {
      return await probe(path)
    } catch (e) {
      return { ok: false, codec: null, durationSec: 0, width: 0, height: 0, needsConvert: false, ffmpegAvailable: false, error: (e as Error).message }
    }
  })

  ipcMain.handle('video:convert', async (e, path: string) => {
    try {
      // Already an all-intra cache clip → idempotent, no re-encode. Makes the
      // "smooth scrub" button safe to press on any clip.
      if (isCachedVideo(path)) return { ok: true, path, cached: true }
      const sender = e.sender
      return await convertToCache(path, (pct) => {
        if (!sender.isDestroyed()) sender.send('video:convertProgress', { path, pct })
      })
    } catch (err2) {
      return { ok: false, error: (err2 as Error).message }
    }
  })

  ipcMain.handle('video:cacheDir', () => videoCacheDir())
  ipcMain.handle('video:keyframes', async (_e, path: string) => {
    try {
      return await keyframeTimes(path)
    } catch {
      return null
    }
  })

  // The videos beside a clip (the Inspector's folder browser) : one folder, top
  // level, hidden files skipped (a Mac's `._name.mp4` stubs), natural order (so
  // 2 sorts before 10). Warms the folder's non-Chromium codecs in the background
  // so the next clip is ready by the time it's picked.
  ipcMain.handle('video:listFolder', async (_e, dir: string, kind?: string) => {
    try {
      const { readdirSync, statSync: st } = await import('fs')
      const exts = kind === 'audio' ? AUDIO_EXTS : kind === 'picture' ? PICTURE_EXTS : VIDEO_EXTS
      const files = readdirSync(dir)
        .filter((f) => !f.startsWith('.') && exts.test(f))
        .filter((f) => {
          try { return st(join(dir, f)).isFile() } catch { return false }
        })
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
        .map((name) => ({ name, path: join(dir, name) }))
      if (kind !== 'audio' && kind !== 'picture') void warmVideoFolder(dir)
      return { ok: true, files }
    } catch (err) {
      return { ok: false, files: [], error: (err as Error).message }
    }
  })
}
