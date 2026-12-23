// Assemble — the corpus model + descriptor math for the automatic editor.
//
// This is Mosaïque's model carried to video : a folder of films is segmented
// into UNITS (shots), each unit is reduced to a DESCRIPTOR VECTOR, the corpus
// becomes a point cloud where proximity = visual similarity, and an assemblage
// is a walk through that cloud. Diemo Schwarz's VIVO (the visual sibling of
// CataRT) is the closest prior art and uses the same descriptor family.
//
// This module is shared by BOTH processes on purpose :
//   · main   analyses the corpus (ffmpeg → 64² RGB strip → these functions)
//   · renderer scores candidates live and maps the vision bus onto the same axes
// so the corpus and the live image are always measured with ONE ruler.
//
// Every descriptor is normalized to roughly 0..1 over natural footage. They are
// z-scored against the corpus before matching, so the gains here only need to be
// in the right ballpark — they exist so a raw vector is human-readable in the UI.

/** The descriptor axes, in vector order. The first eight are deliberately the
 *  SAME quantities `engine/visionIn.ts` computes from the live output, so the
 *  composited image can be used as a matching target with no translation. */
// The axis set follows VIVO's table 1 (Fayet/Schwarz/Tiffon, JIM 2024) where
// it can : mean AND dispersion of the colour channels, sharpness and detail as
// SEPARATE axes (a high-detail frame can still be soft — their §3.1.6), and
// movement carrying direction, not only magnitude.
export const DESCRIPTORS = [
  'brightness', // mean luminance (VIVO LuminanceAvg)          dark ↔ bright
  'contrast', // RMS luminance spread (VIVO LuminanceVar)      flat ↔ punchy
  'motion', // mean frame-to-frame change                      still ↔ moving
  'edges', // mean Sobel magnitude (VIVO Sharpness)            soft ↔ crisp
  'entropy', // Shannon of the luma histogram (≈ Complexity)   simple ↔ complex
  'centroidX', // horizontal centre of the bright mass         left ↔ right
  'centroidY', // vertical centre of the bright mass           top ↔ bottom
  'warmth', // Dimopoulos–Winkler warmness (VIVO §3.1.4)       cool ↔ warm
  // ── below : corpus-only axes (no live counterpart in the vision bus) ──
  'green', // green↔magenta opponent balance                   magenta ↔ green
  'saturation', // mean chroma (VIVO SaturationAvg)            grey ↔ vivid
  'satVar', // chroma dispersion (VIVO SaturationVar)          even ↔ patchy
  'colorfulness', // Hasler–Süsstrunk metric                   drab ↔ colourful
  'texture', // spatial frequency (VIVO Detail)                smooth ↔ fine
  'grain', // Immerkær noise estimate                          clean ↔ noisy
  'burst', // variance of motion across the unit               steady ↔ bursty
  'flicker', // global luminance oscillation                   stable ↔ strobing
  'driftX', // signed horizontal drift of the bright mass      left ← → right
  'driftY', // signed vertical drift of the bright mass         up ← → down
  // ── below : the film's own SOUND (read from the original file, which keeps
  // its audio; a converted copy has none). Silent or soundless films read 0. ──
  'loudness', // mean RMS level, -60..0 dBFS                       quiet ↔ loud
  'soundBright', // energy-weighted spectral centroid (log Hz)     dull ↔ bright
  'soundChange', // mean positive spectral flux                    steady ↔ changing
  'soundHits' // onsets per second                                 smooth ↔ percussive
] as const

export type DescriptorName = (typeof DESCRIPTORS)[number]
export const DESC_N = DESCRIPTORS.length

/** The eight axes the live vision bus can supply (a prefix of DESCRIPTORS —
 *  the ordering above is chosen so this is simply the first LIVE_DESC_N). */
export const LIVE_DESC_N = 8

/** The picture's axes (everything before the sound ones). The map is drawn
 *  from these alone, so adding the sound axes left every corpus map where it
 *  was, and Sonify's Assemblage voice (which places clips by the map) too. */
export const VISUAL_DESC_N = 18
/** The sound axes : DESCRIPTORS[VISUAL_DESC_N ..]. */
export const SOUND_DESC_N = DESC_N - VISUAL_DESC_N

/** Human labels for the weight sliders. */
export const DESC_LABELS: Record<DescriptorName, string> = {
  brightness: 'brightness',
  contrast: 'contrast',
  motion: 'motion',
  edges: 'detail',
  entropy: 'complexity',
  centroidX: 'weight ↔',
  centroidY: 'weight ↕',
  warmth: 'warmth',
  green: 'green/magenta',
  saturation: 'saturation',
  satVar: 'colour patchiness',
  colorfulness: 'colourfulness',
  texture: 'texture',
  grain: 'grain',
  burst: 'burstiness',
  flicker: 'flicker',
  driftX: 'drift ↔',
  driftY: 'drift ↕',
  loudness: 'loudness',
  soundBright: 'sound brightness',
  soundChange: 'sound change',
  soundHits: 'sound hits'
}

/** One analysed segment of one file : the atom the editor assembles. */
export interface AssembleUnit {
  id: string
  file: string // absolute path on disk : the PLAYABLE file (a converted copy when the codec needs one)
  fileName: string
  // The ORIGINAL file (absolute), when `file` is a converted copy or not : what
  // a session's media make again, relink and collect. Absent in older corpora
  // (then the corpus folder + fileName).
  src?: string
  start: number // seconds into the file
  dur: number // seconds
  fileDur: number // the whole file's length, so in-points can be clamped
  desc: number[] // DESC_N raw descriptor values over the whole unit
  // Descriptors of the unit's first and last third. Schödl's transition rule
  // (Video Textures eq. 2) scores a cut by comparing the SUCCESSOR of the
  // outgoing frame to the incoming one — "transition from i to j whenever the
  // successor of i is similar to j". At shot scale that is tail(i) vs head(j),
  // not the two shot averages : a clip that starts dark and ends bright joins
  // very differently at its two ends, and the mean hides exactly that.
  head: number[]
  tail: number[]
  thumb: string // base64 THUMB²·RGB — drawn via ImageData, no decoder needed
}

// ── The generated edit ───────────────────────────────────────────────────

/** One entry of the edit decision list : play `file` from `inSec` for `durSec`
 *  of SCREEN time at `speed`. Screen time and source time differ whenever the
 *  speed curve is not 1 — that's the point of the two curves. */
export interface AssembleClip {
  unitId: string
  file: string
  fileName: string
  // The ORIGINAL file (absolute) : what Sonify's Assemblage voice plays (a
  // converted copy has no sound) and what a session's media make again, relink
  // and collect. Absent in edits made before it existed (then the corpus
  // folder + fileName).
  src?: string
  inSec: number
  durSec: number
  speed: number
  // Kept when the edit is re-rolled (the Inspector's timeline : click a cut).
  locked?: boolean
  // How this clip comes IN (absent : a hard cut) : a dissolve or a glitch
  // from the clip before, over `joinSec` screen seconds ending at the cut.
  join?: JoinKind
  joinSec?: number
  // How it plays INSIDE its shot (absent : straight through) : held on a frame
  // after its first third, there and back (the way back stepped frame by
  // frame : Chromium plays no negative rate), or a stutter of its opening.
  play?: InsideKind
  // Its length in BEATS, when the recipe cuts in beats : the player then cuts
  // on the shared beat clock (Ableton Link's while it is on), whatever the
  // tempo has become since.
  beats?: number
}

/** How a clip plays inside its shot, other than straight through. */
export type InsideKind = 'freeze' | 'bounce' | 'stutter'
/** The recipe's choice : none (the default), one of them, or a mix. */
export type InsideMode = 'none' | InsideKind | 'mixed'
export const INSIDE_MODES: InsideMode[] = ['none', 'freeze', 'bounce', 'stutter', 'mixed']

/** A join between two clips, other than the hard cut. */
export type JoinKind = 'dissolve' | 'glitch'
/** The recipe's join : every cut hard (the default), all dissolves, all
 *  glitches, or chosen by the join's own distance (near shots melt, far ones
 *  glitch, the rest cut). */
export type JoinMode = 'cut' | 'dissolve' | 'glitch' | 'distance'
export const JOIN_MODES: JoinMode[] = ['cut', 'dissolve', 'glitch', 'distance']

/** A clip's (or a unit's) ORIGINAL file : `file` itself when it has the
 *  original's name, else the corpus folder + the name (a converted copy lives
 *  in the cache; the original sits in the folder the corpus was read from). */
export function originalPathOf(file: string, fileName: string, folder: string | null | undefined): string {
  const base = file.split(/[\\/]/).pop() ?? ''
  if (!folder || !fileName || base === fileName) return file
  const sep = folder.includes('\\') ? '\\' : '/'
  return folder.replace(/[\\/]+$/, '') + sep + fileName
}

/** The `src` a clip cut from `unit` carries (only when it plays a copy). */
export function clipSrcOf(unit: { file: string; fileName: string }, folder: string): { src?: string } {
  const src = originalPathOf(unit.file, unit.fileName, folder)
  return src !== unit.file ? { src } : {}
}

export type CurveShape =
  | 'flat'
  | 'rise'
  | 'fall'
  | 'accel'
  | 'decel'
  | 'arch'
  | 'valley'
  | 'scurve'
  | 'step'
  | 'random'

export const CURVE_SHAPES: CurveShape[] = [
  'flat',
  'rise',
  'fall',
  'accel',
  'decel',
  'arch',
  'valley',
  'scurve',
  'step',
  'random'
]

/** What live mode follows. */
export type FollowKind = 'output' | 'layer' | 'sound' | 'pad'
export const FOLLOW_KINDS: FollowKind[] = ['output', 'layer', 'sound', 'pad']

/** A trajectory's shape on the map. */
export type TrajShapeA = 'line' | 'drawn' | 'circle'
export const TRAJ_SHAPES_A: TrajShapeA[] = ['line', 'drawn', 'circle']
export const TRAJ_PATH_MAX = 64

/** The beat values the tab offers for a cut in beats. */
export const CUT_BEATS = [0.25, 0.5, 1, 2, 4, 8, 16] as const
export const fmtBeats = (b: number): string => (b < 1 ? `1/${Math.round(1 / b)} beat` : b >= 4 && b % 4 === 0 ? `${b / 4} bar${b === 4 ? '' : 's'}` : `${b} beat${b === 1 ? '' : 's'}`)

/** A form string as the generator reads it : A to D only, at most 8 letters
 *  ('' : no form). Spaces, dashes and other letters are dropped. */
export function cleanForm(f: string | undefined): string {
  return (f ?? '').toUpperCase().replace(/[^A-D]/g, '').slice(0, 8)
}
/** Forms offered in the tab (any other can be typed). */
export const FORM_PRESETS = ['', 'ABA', 'AABA', 'ABAB', 'ABACA', 'ABCBA', 'AAB', 'ABCD'] as const

/** How the next clip is chosen. */
export type MatchMode = 'walk' | 'trajectory' | 'live'

/** The recipe. Everything needed to regenerate an assemblage from a corpus —
 *  so a saved assemblage is a few hundred bytes, and Variation is just a
 *  re-roll of the same recipe at a new seed. */
export interface AssembleParams {
  mode: MatchMode
  contrast: number // 0 = nearest neighbour (morph), 1 = farthest (whiplash)
  weights: number[] // DESC_N per-axis matching weights
  duration: number // target output length, seconds
  loop: boolean
  // Base cut length in SECONDS; 0 = natural (each shot's own analysed length).
  // This is the pace control : the length curve then breathes AROUND it. At
  // 0.33s a 10-second loop is ~30 cuts — impossible before this existed,
  // because no curve shape means "short everywhere".
  baseCut: number
  lenShape: CurveShape // cut-length curve over the sequence
  lenAmount: number // 0 = even cuts, 1 = ±3 octaves
  spdShape: CurveShape // playback-speed curve over the sequence
  spdAmount: number
  trajFrom: [number, number] // trajectory endpoints, in map (PCA) space 0..1
  trajTo: [number, number]
  // The trajectory's shape (absent : 'line', A → B as before). 'drawn' follows
  // `trajPath`; 'circle' goes round the circle whose diameter is A–B, from A.
  trajShape?: TrajShapeA
  trajPath?: number[] // drawn : x, y pairs in map space, up to TRAJ_PATH_MAX points
  trajCycles?: number // how many times the edit travels the shape (absent : 1)
  trajBack?: boolean // there and back : every other cycle walked backwards
  // Cut in BEATS (absent or 0 : seconds, the CUT dial) : the base cut is this
  // many beats of the tempo, and every cut a whole number of beats (or of the
  // base, under a beat).
  cutBeats?: number
  // FORM : the edit as sections, a letter each ('ABA', 'AABA', 'ABACA'…; up
  // to 8, A to D; absent or one letter : a plain walk). A letter met again
  // plays its first section again, `formVary` of its cuts made anew (0 = the
  // same cuts, a true refrain).
  form?: string
  formVary?: number
  // LIVE mode follows (absent : 'output', the composited picture) : one layer
  // (`followLayer`, 0-based; its own post-FX picture), the sound coming in
  // (matched against the films' own sound), or a cursor on the map (the slot's
  // `asmPad`, playable like a pad).
  follow?: FollowKind
  followLayer?: number
  // INSIDE THE SHOT : how a share (`insideAmt`, 0..1) of the clips play (absent : none).
  inside?: InsideMode
  insideAmt?: number
  // JOINS : how clips meet (absent : 'cut', as before), over `joinLen` s.
  join?: JoinMode
  joinLen?: number
  noRepeat: number // how many recent units are excluded from candidacy
  variety: number // 0 = always the best match, 1 = loose sampling
}

/** A generated, nameable edit. */
export interface Assemblage {
  id: string
  name: string
  clips: AssembleClip[]
  seed: number
  params: AssembleParams
  folder: string
  createdAt: number
}

export function defaultAssembleParams(): AssembleParams {
  return {
    mode: 'walk',
    contrast: 0.25,
    // Colour, brightness and motion carry most of the perceptual weight by
    // default; the finer texture axes are available but start quiet.
    weights: DESCRIPTORS.map((d) =>
      d === 'brightness' || d === 'warmth' || d === 'motion'
        ? 1
        : d === 'contrast' || d === 'saturation' || d === 'edges'
          ? 0.6
          : d === 'centroidX' || d === 'centroidY'
            ? 0.2
            : (DESCRIPTORS as readonly string[]).indexOf(d) >= VISUAL_DESC_N
              ? 0 // the sound axes start silent : a recipe matches on the picture until you raise them
              : 0.35
    ),
    duration: 60,
    loop: true,
    baseCut: 0,
    lenShape: 'flat',
    lenAmount: 0.5,
    spdShape: 'flat',
    spdAmount: 0.4,
    trajFrom: [0.15, 0.5],
    trajTo: [0.85, 0.5],
    noRepeat: 8,
    variety: 0.3
  }
}

/**
 * A recipe's weights, always DESC_N long. A recipe saved before the sound axes
 * existed has 18 weights : the missing ones take the default (0 for the sound
 * axes), so an old recipe matches exactly as it did. (Before this, any length
 * other than DESC_N fell back to weight 1 on EVERY axis, which would have
 * quietly changed every saved recipe.)
 */
export function fitWeights(w: number[] | undefined): number[] {
  const def = defaultAssembleParams().weights
  if (!w || !w.length) return def
  return def.map((d, i) => (i < w.length && Number.isFinite(w[i]) ? w[i] : d))
}

/** A whole analysed folder. `mean`/`std` are the z-scoring statistics. */
export interface AssembleCorpus {
  folder: string
  units: AssembleUnit[]
  mean: number[]
  std: number[]
  files: number
  analyzedAt: number
  // Files the sweep could not read, with why (a stall, no video stream…) : the
  // tab lists them instead of leaving them out silently.
  skipped?: Array<{ file: string; why: string }>
  // Files left for later by a cache-only read (at launch) : new or changed
  // since the folder was last read. The tab's ↻ reads them.
  unread?: number
}

export interface AnalyzeProgress {
  file: string
  index: number
  total: number
  units: number
  done: boolean
  // How far into THIS file (0..1) : a long archive moves the bar too.
  frac?: number
}

/** Thumbnail edge, in pixels. Kept tiny : ~300 units × 32²·3 ≈ 900 KB base64. */
export const THUMB = 32

/** Analysis raster edge + sample rate. 64² @ 8 fps is enough to resolve a
 *  quarter-second shot and cheap enough to sweep a folder in seconds. */
export const GRID = 64
export const ANALYSIS_FPS = 8

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)

// ── Per-frame descriptors ────────────────────────────────────────────────
// All of these read one GRID×GRID RGB frame (Uint8Array, length GRID²·3).

/** Everything a single frame contributes, before temporal aggregation. Purely
 *  scalar : the luminance raster stays in the caller's scratch buffer, so a
 *  whole film's worth of these costs a few hundred KB, not hundreds of MB. */
export interface FrameStats {
  brightness: number
  contrast: number
  edges: number
  entropy: number
  centroidX: number
  centroidY: number
  warmth: number
  green: number
  saturation: number
  satVar: number
  colorfulness: number
  texture: number
  grain: number
}

/**
 * Per-pixel warmness, after Dimopoulos & Winkler as used by VIVO (§3.1.4).
 *
 * Hue decides warm (+1) or cold (−1); the vote is then weighted by S·V, so a
 * dark or desaturated pixel barely counts. This matters : a naive red-minus-
 * blue reading calls a black frame with a faint blue cast "cold" as loudly as
 * a saturated blue sky, which is not how the image reads.
 */
function pixelWarmth(r: number, g: number, b: number, mx: number, mn: number): number {
  const delta = mx - mn
  if (delta < 1e-6 || mx < 1e-6) return 0 // grey / black : no hue, no vote
  let h: number
  if (mx === r) h = 60 * (((g - b) / delta) % 6)
  else if (mx === g) h = 60 * ((b - r) / delta + 2)
  else h = 60 * ((r - g) / delta + 4)
  if (h < 0) h += 360
  const T = h > 75 && h < 285 ? -1 : 1
  const s = delta / mx
  return T * s * mx // θ = T(H)·S·V
}

/**
 * Reduce one GRID×GRID RGB frame to its spatial descriptors.
 *
 * `gray` is written into the caller's scratch buffer so consecutive frames can
 * be differenced without allocating — this runs a few thousand times per file.
 */
export function frameStats(
  rgb: Uint8Array,
  gray: Float32Array,
  size = GRID,
  // 3 for the analyser's packed RGB strip, 4 for an RGBA readback (the live
  // vision grid). Both sides MUST go through this one function or the "same
  // ruler" promise is a lie — see visionIn.descriptor().
  stride = 3
): FrameStats {
  const n = size * size
  let sum = 0
  let sumSq = 0
  let cx = 0
  let cy = 0
  let wsum = 0
  let rSum = 0
  let gSum = 0
  let bSum = 0
  let satSum = 0
  let satSq = 0
  let warmSum = 0
  // Hasler–Süsstrunk works on the two opponent channels rg and yb.
  let rgSum = 0
  let rgSq = 0
  let ybSum = 0
  let ybSq = 0
  const hist = new Array<number>(16).fill(0)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const p = i * stride
      const r = rgb[p] / 255
      const g = rgb[p + 1] / 255
      const b = rgb[p + 2] / 255
      const lum = r * 0.299 + g * 0.587 + b * 0.114
      gray[i] = lum
      sum += lum
      sumSq += lum * lum
      cx += lum * x
      cy += lum * y
      wsum += lum
      rSum += r
      gSum += g
      bSum += b
      const mx = r > g ? (r > b ? r : b) : g > b ? g : b
      const mn = r < g ? (r < b ? r : b) : g < b ? g : b
      const sat = mx > 1e-4 ? (mx - mn) / mx : 0
      satSum += sat
      satSq += sat * sat
      warmSum += pixelWarmth(r, g, b, mx, mn)
      const rg = r - g
      const yb = 0.5 * (r + g) - b
      rgSum += rg
      rgSq += rg * rg
      ybSum += yb
      ybSq += yb * yb
      hist[Math.min(15, (lum * 16) | 0)]++
    }
  }

  const mean = sum / n
  // RMS contrast (Peli) : more robust on natural frames than Michelson, which a
  // single specular highlight can pin to 1.
  const variance = Math.max(0, sumSq / n - mean * mean)
  const contrast = Math.sqrt(variance)

  // Shannon entropy of the 16-bin luma histogram, normalized by log2(16) = 4.
  let H = 0
  for (let k = 0; k < 16; k++) {
    const pk = hist[k] / n
    if (pk > 0) H -= pk * Math.log2(pk)
  }

  // Sobel gradient magnitude + first-difference spatial frequency + Immerkær
  // noise, all over the interior in one sweep (three 3×3 taps on the same rows).
  let edges = 0
  let sfRow = 0
  let sfCol = 0
  let noise = 0
  let ec = 0
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const i = y * size + x
      const tl = gray[i - size - 1]
      const tc = gray[i - size]
      const tr = gray[i - size + 1]
      const ml = gray[i - 1]
      const mc = gray[i]
      const mr = gray[i + 1]
      const bl = gray[i + size - 1]
      const bc = gray[i + size]
      const br = gray[i + size + 1]
      const gx = tr + 2 * mr + br - (tl + 2 * ml + bl)
      const gy = bl + 2 * bc + br - (tl + 2 * tc + tr)
      edges += Math.sqrt(gx * gx + gy * gy)
      const dr = mr - mc
      const dc = bc - mc
      sfRow += dr * dr
      sfCol += dc * dc
      // Immerkær's mask rejects real edges and responds to random noise.
      noise += Math.abs(tl - 2 * tc + tr - 2 * ml + 4 * mc - 2 * mr + bl - 2 * bc + br)
      ec++
    }
  }
  if (ec) {
    edges /= ec
    sfRow /= ec
    sfCol /= ec
    noise = (Math.sqrt(Math.PI / 2) * noise) / (6 * ec)
  }

  return {
    brightness: clamp01(mean),
    contrast: clamp01(contrast * 3),
    edges: clamp01(edges * 1.2),
    entropy: clamp01(H / 4),
    centroidX: wsum > 1e-4 ? clamp01(cx / wsum / (size - 1)) : 0.5,
    centroidY: wsum > 1e-4 ? clamp01(cy / wsum / (size - 1)) : 0.5,
    // Θ ∈ [−1,1] mapped onto the 0..1 the rest of the axes use. The gain of 2
    // is because natural footage rarely saturates the metric.
    warmth: clamp01(0.5 + (warmSum / n) * 2),
    green: clamp01(0.5 + (gSum - (rSum + bSum) * 0.5) / n),
    saturation: clamp01(satSum / n),
    satVar: clamp01(Math.sqrt(Math.max(0, satSq / n - (satSum / n) ** 2)) * 2.5),
    colorfulness: clamp01(
      (Math.sqrt(Math.max(0, rgSq / n - (rgSum / n) ** 2) + Math.max(0, ybSq / n - (ybSum / n) ** 2)) +
        0.3 * Math.hypot(rgSum / n, ybSum / n)) *
        2.2
    ),
    texture: clamp01(Math.sqrt(sfRow + sfCol) * 6),
    grain: clamp01(noise * 14)
  }
}

/** Mean absolute luminance difference between two frames : the motion proxy
 *  and the shot-cut signal both read this. */
export function frameDiff(a: Float32Array, b: Float32Array): number {
  let d = 0
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]);
  return d / a.length
}

// ── Temporal aggregation ─────────────────────────────────────────────────

/** Fold a run of per-frame stats (plus the motion signal between them) into
 *  one unit-level descriptor vector. Spatial axes are averaged; the temporal
 *  axes (motion / burst / flicker) come from the sequence itself. */
export function aggregate(frames: FrameStats[], diffs: number[]): number[] {
  const v = new Array<number>(DESC_N).fill(0);
  if (frames.length === 0) return v
  const avg = (pick: (f: FrameStats) => number): number =>
    frames.reduce((s, f) => s + pick(f), 0) / frames.length

  const motionMean = diffs.length ? diffs.reduce((s, d) => s + d, 0) / diffs.length : 0
  const motionVar = diffs.length
    ? Math.sqrt(diffs.reduce((s, d) => s + (d - motionMean) ** 2, 0) / diffs.length)
    : 0
  // Flicker : how much GLOBAL brightness oscillates frame to frame — distinct
  // from motion, which is spatial change. A strobe scores high here and a pan
  // scores zero.
  let flicker = 0
  for (let i = 1; i < frames.length; i++) flicker += Math.abs(frames[i].brightness - frames[i - 1].brightness);
  flicker = frames.length > 1 ? flicker / (frames.length - 1) : 0

  // Signed drift of the bright mass. Motion MAGNITUDE alone cannot tell a
  // left-to-right swing from a right-to-left one — precisely the ambiguity
  // Schödl illustrates with the pendulum (Video Textures §3.1). They rejected
  // optical flow as brittle; the centroid we already compute gives the same
  // disambiguation for free, and a shot that pans one way will not now be
  // matched to one panning the other.
  let dx = 0
  let dy = 0
  for (let i = 1; i < frames.length; i++) {
    dx += frames[i].centroidX - frames[i - 1].centroidX
    dy += frames[i].centroidY - frames[i - 1].centroidY
  }
  const nd = Math.max(1, frames.length - 1)

  v[0] = avg((f) => f.brightness)
  v[1] = avg((f) => f.contrast)
  v[2] = clamp01(motionMean * 5)
  v[3] = avg((f) => f.edges)
  v[4] = avg((f) => f.entropy)
  v[5] = avg((f) => f.centroidX)
  v[6] = avg((f) => f.centroidY)
  v[7] = avg((f) => f.warmth)
  v[8] = avg((f) => f.green)
  v[9] = avg((f) => f.saturation)
  v[10] = avg((f) => f.satVar)
  v[11] = avg((f) => f.colorfulness)
  v[12] = avg((f) => f.texture)
  v[13] = avg((f) => f.grain)
  v[14] = clamp01(motionVar * 12)
  v[15] = clamp01(flicker * 14)
  // Gain 6, not 12 : dx/nd is the centroid shift PER ANALYSIS FRAME (8 fps), so
  // at 12 anything faster than about two-thirds of a frame-width per second
  // pinned the axis at 0 or 1 — i.e. most real pans saturated and stopped
  // discriminating, on exactly the footage the axis was added for.
  v[16] = clamp01(0.5 + (dx / nd) * 6)
  v[17] = clamp01(0.5 + (dy / nd) * 6)
  return v
}

// ── The sound axes ───────────────────────────────────────────────────────

/** A film's sound, one row per ANALYSIS frame (the picture's 1/8 s), so a
 *  unit's sound is read over exactly the frames its picture is. */
export interface SoundFrames {
  rms: Float32Array // linear RMS of the frame's samples
  cent: Float32Array // spectral centroid, Hz
  flux: Float32Array // how much the spectrum rose : the mean positive rise of 20 log bands, dB per 23 ms
  onset: Uint8Array // how many onsets start in the frame
}

/** Write the sound axes of frames [fa, fb) into `v` (a DESC_N vector). No
 *  sound (null, or frames past the end of the audio) reads as silence : 0. */
export function aggregateSound(v: number[], snd: SoundFrames | null, fa: number, fb: number): number[] {
  const b = VISUAL_DESC_N
  v[b] = v[b + 1] = v[b + 2] = v[b + 3] = 0
  if (!snd || fb <= fa) return v
  let loud = 0
  let cw = 0
  let cSum = 0
  let flux = 0
  let hits = 0
  const n = fb - fa
  for (let k = fa; k < fb; k++) {
    if (k >= snd.rms.length) continue
    const r = snd.rms[k]
    const db = r > 1e-6 ? 20 * Math.log10(r) : -120
    loud += clamp01((db + 60) / 60)
    // centroid, log-scaled 80 Hz..5 kHz, weighted by energy so a quiet frame's
    // noise floor does not decide how bright the passage sounds
    const e = r * r
    if (snd.cent[k] > 0) {
      cSum += e * clamp01(Math.log2(snd.cent[k] / 80) / Math.log2(5000 / 80))
      cw += e
    }
    flux += snd.flux[k]
    hits += snd.onset[k]
  }
  v[b] = loud / n
  v[b + 1] = cw > 1e-12 ? cSum / cw : 0
  // mean rise in dB per 23 ms : a steady tone ~0.5, steady hiss ~1.6, speech
  // or a busy beat 5 and up; 8 dB = full
  v[b + 2] = clamp01(flux / n / 8)
  // onsets per second over the unit (8 analysis frames a second), 6/s = full
  v[b + 3] = clamp01((hits / (n / ANALYSIS_FPS)) / 6)
  return v
}

// ── Corpus statistics + scoring ──────────────────────────────────────────

/** Per-axis mean and standard deviation over the corpus. Matching runs on
 *  z-scores so a wide-ranging axis can't drown a narrow one. */
export function corpusStats(units: AssembleUnit[]): { mean: number[]; std: number[] } {
  const mean = new Array<number>(DESC_N).fill(0)
  // NOTE: this MUST start at 0 — it is the sum-of-squares accumulator. Seeding
  // it with the degenerate-axis sentinel (1) inflates every variance by 1/N,
  // which is negligible on a big corpus but wrecks a small one: on 10 units an
  // axis with σ=0.03 came out at 0.32, ten times too wide, so its z-scores
  // collapsed and its weight slider went inert.
  const std = new Array<number>(DESC_N).fill(0)
  if (!units.length) return { mean, std: std.map(() => 1) }
  for (const u of units) for (let d = 0; d < DESC_N; d++) mean[d] += u.desc[d] ?? 0;
  for (let d = 0; d < DESC_N; d++) mean[d] /= units.length;
  for (const u of units) {
    for (let d = 0; d < DESC_N; d++) {
      const dv = (u.desc[d] ?? 0) - mean[d]
      std[d] += dv * dv
    }
  }
  // A degenerate axis (every unit identical) gets std 1 so it contributes 0
  // distance instead of dividing by ~0 and exploding.
  for (let d = 0; d < DESC_N; d++) {
    std[d] = Math.sqrt(std[d] / units.length)
    if (!(std[d] > 1e-4)) std[d] = 1
  }
  return { mean, std }
}

export function zscore(desc: number[], mean: number[], std: number[]): number[] {
  const z = new Array<number>(DESC_N)
  for (let d = 0; d < DESC_N; d++) z[d] = ((desc[d] ?? 0) - mean[d]) / std[d];
  return z
}

/** Weighted Euclidean distance in z-scored descriptor space. */
export function distance(a: number[], b: number[], w: number[]): number {
  let s = 0
  for (let d = 0; d < DESC_N; d++) {
    const wd = w[d]
    if (wd <= 0) continue
    const dv = (a[d] - b[d]) * wd
    s += dv * dv
  }
  return Math.sqrt(s)
}
