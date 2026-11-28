// Embodied-control tracker : a dedicated low-res webcam → MediaPipe Hands + Pose
// → the body bus (engine/bodyIn.ts). Runs ONLY while enabled (a camera : opt-in).
// The models run in workers (engine/bodyWorker.ts), on the processor, one worker
// per model (a lane : hands · pose and silhouette · face) so they run side by side
// on separate cores : this thread only hands each new camera frame to the lanes
// that have a model, joins their results and turns the landmarks into features
// (process()). If a worker can't start, the models run here, on this loop, as
// they did before. MediaPipe loads the first time the camera starts, so the app
// costs nothing for it until the performer turns it on.
//
// Everything is self-hosted over opsia-asset:// (main/assets.ts) : no CDN, works
// offline and in a kiosk. Landmarks are reduced to normalised 0..1 features; the
// modulation engine smooths them. Face is a planned drop-in : add a FaceLandmarker
// beside these two and extend the feature derivation, nothing else changes.
// The Motion toggle adds the camera's motion field (engine/flowField.ts : optical
// flow on a 64×48 copy of each new camera frame, no model), for anything that
// moves in front of the camera, not only a body the models recognise.

import type { NormalizedLandmark, MPMask } from '@mediapipe/tasks-vision'
import type { BodyControlConfig, BodyFeature, BodyGesture } from '@shared/types'
import { bodyBus } from './bodyIn'
import { perfMeter } from './perfMeter'
import { FlowField, STILL, type FlowStats } from './flowField'
import { EffortReader, type EffortStats } from './effort'
import { createBodyWorker } from './bodyWorker'
import FlowWorker from '../workers/flowWorker?worker&inline'
import { roomTracker, setRoomMirror } from './roomTracker'
import { handShape, HandSlots, HandSmoother, PinchPointer, ShapeReader, rawLeftFor, type HandLabel, type HandShapeId, type HandSlot } from './handShape'
import { bodyPointer, setHandCursors, HAND_PID, type HandCursor } from '../pointerInput'

// opsia-asset:// URLs (served by main from the bundled resources/mediapipe dir).
const WASM_BASE = 'opsia-asset://local/wasm'
const HAND_MODEL = 'opsia-asset://local/models/hand_landmarker.task'
const POSE_MODEL = 'opsia-asset://local/models/pose_landmarker_lite.task'
const FACE_MODEL = 'opsia-asset://local/models/face_landmarker.task'
// MediaPipe's own CommonJS bundle, loaded by the tracking worker (bodyWorker.ts).
const BUNDLE_URL = 'opsia-asset://local/vision_bundle.js'

type MP = typeof import('@mediapipe/tasks-vision')
// The landmarker classes have private constructors, so derive the instance type
// from the static factory's return instead of InstanceType<>.
type Hands = Awaited<ReturnType<MP['HandLandmarker']['createFromOptions']>>
type Pose = Awaited<ReturnType<MP['PoseLandmarker']['createFromOptions']>>
type Face = Awaited<ReturnType<MP['FaceLandmarker']['createFromOptions']>>

/** Movement qualities as body-bus features. */
function effortFeatures(e: EffortStats): Partial<Record<BodyFeature, number>> {
  return {
    moveEnergy: e.energy, moveExpansion: e.expansion, moveFluidity: e.fluidity,
    moveSuddenness: e.suddenness, moveDirectness: e.directness, moveSymmetry: e.symmetry
  }
}

/** Motion-field stats as body-bus features. */
function flowFeatures(f: FlowStats): Partial<Record<BodyFeature, number>> {
  return {
    flowEnergy: f.energy, flowX: f.dirX, flowY: f.dirY, flowDivergence: f.divergence, flowCurl: f.curl,
    flowCoherence: f.coherence, flowCenterX: f.centroidX, flowCenterY: f.centroidY, flowArea: f.area
  }
}

const dist = (a: NormalizedLandmark, b: NormalizedLandmark): number =>
  Math.hypot(a.x - b.x, a.y - b.y)
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)

// The motion-field grid (a gray copy of each camera frame) : small enough to cost
// about a millisecond, fine enough to read a hand across a room.
const FLOW_W = 64
const FLOW_H = 48

// Pose landmark indices (BlazePose 33).
const NOSE = 0, L_SHO = 11, R_SHO = 12, L_HIP = 23, R_HIP = 24, L_WRI = 15, R_WRI = 16
// Hand landmark indices (21).
const WRIST = 0, THUMB = 4, INDEX = 8, PINKY = 20, INDEX_MCP = 5, PINKY_MCP = 17, MID_MCP = 9
// Face-mesh canonical indices (478) used for head pose from geometry.
const F_NOSE = 1, F_CHIN = 152, F_FORE = 10, F_LCHEEK = 234, F_RCHEEK = 454, F_LEYE = 33, F_REYE = 263

// Hand shapes (engine/handShape.ts) : each shape's gesture for the left and the
// right slot, and each slot's feature names.
const SHAPE_GESTURE: Record<HandShapeId, readonly [BodyGesture, BodyGesture]> = {
  fist: ['fistLeft', 'fistRight'], open: ['openLeft', 'openRight'], point: ['pointLeft', 'pointRight'],
  peace: ['peaceLeft', 'peaceRight'], thumbUp: ['thumbUpLeft', 'thumbUpRight'], thumbDown: ['thumbDownLeft', 'thumbDownRight'],
  ok: ['okLeft', 'okRight'], horns: ['hornsLeft', 'hornsRight'], call: ['callLeft', 'callRight'], gun: ['gunLeft', 'gunRight']
}
/** A shape's short name, for the camera preview's label. */
const SHAPE_LABEL: Record<HandShapeId, string> = {
  fist: 'fist', open: 'open', point: 'point', peace: 'peace', thumbUp: 'thumb up', thumbDown: 'thumb down',
  ok: 'ok', horns: 'horns', call: 'call', gun: 'gun'
}
interface ShapeKeys { curl: BodyFeature[]; pinch: BodyFeature[]; angle: BodyFeature; facing: BodyFeature; span: BodyFeature }
const SHAPE_KEYS: Record<HandSlot, ShapeKeys> = {
  left: {
    curl: ['handLeftCurlThumb', 'handLeftCurlIndex', 'handLeftCurlMiddle', 'handLeftCurlRing', 'handLeftCurlPinky'],
    pinch: ['handLeftPinchIndex', 'handLeftPinchMiddle', 'handLeftPinchRing', 'handLeftPinchPinky'],
    angle: 'handLeftAngle', facing: 'handLeftFacing', span: 'handLeftSpan'
  },
  right: {
    curl: ['handRightCurlThumb', 'handRightCurlIndex', 'handRightCurlMiddle', 'handRightCurlRing', 'handRightCurlPinky'],
    pinch: ['handRightPinchIndex', 'handRightPinchMiddle', 'handRightPinchRing', 'handRightPinchPinky'],
    angle: 'handRightAngle', facing: 'handRightFacing', span: 'handRightSpan'
  }
}
/** One hand slot's shape reading : its smoothing, its held shape, its last wrist. */
interface SlotShape { smoother: HandSmoother; reader: ShapeReader; had: boolean; wx: number; wy: number }
const slotShape = (): SlotShape => ({ smoother: new HandSmoother(), reader: new ShapeReader(), had: false, wx: 0, wy: 0 })

/** A tracking worker and what it runs : the hands, the pose (with the silhouette)
 *  or the face. Created the first time its model is asked for, kept while the
 *  camera runs (its models closed when not wanted), so a toggle is quick. */
type LaneKey = 'hands' | 'pose' | 'face'
const LANE_KEYS: readonly LaneKey[] = ['hands', 'pose', 'face']
interface Lane {
  key: LaneKey
  w: Worker
  ready: Promise<boolean>
  readyRes: (ok: boolean) => void
  waiters: Array<(ok: boolean) => void>
  models: boolean // it runs a model now : frames go to it
  ms: number // its detection time for the last frame
}

/** One tracked camera frame : from the worker, or the main-thread fallback. */
interface WorkerResult {
  ts: number
  camT: number
  newFrame: boolean
  hands: NormalizedLandmark[][]
  // MediaPipe's handedness for each hand (left / right as a mirrored picture's),
  // when it gave one
  handed?: Array<HandLabel | null>
  pose: NormalizedLandmark[] | null
  face: NormalizedLandmark[] | null
  blend: Array<{ categoryName: string; score: number }> | null
  // The silhouette (Silhouette on) : null = no change this frame (not asked).
  sil: { empty?: boolean; mask?: Uint8Array; w?: number; h?: number; zones?: number[]; cov?: number } | null
  ms: number
  error?: string
}

export interface BodyPreview {
  video: HTMLVideoElement | null
  hands: NormalizedLandmark[][] // per detected hand
  pose: NormalizedLandmark[] | null // one body
  face: NormalizedLandmark[] | null // one face mesh (478 pts)
  mirror: boolean
  // The shape each hand holds now, at its wrist (raw camera coordinates), for a
  // label on the preview : "L fist", "R peace".
  shapes: Array<{ x: number; y: number; label: string }>
  // "pinch = click" : where each hand points (raw camera coordinates, between
  // the thumb and index tips), lit while it pinches.
  pinches: Array<{ x: number; y: number; down: boolean }>
  // The Room tracker's people (raw camera coordinates : box, 17 COCO points with
  // their scores), the main one marked; empty with the Close tracker.
  people: Array<{ id: number; box: number[]; k: Float32Array; main: boolean }>
}

class BodyTracker {
  private cfg: BodyControlConfig | null = null
  private video: HTMLVideoElement | null = null
  private stream: MediaStream | null = null
  private vision: MP | null = null
  private fileset: Awaited<ReturnType<MP['FilesetResolver']['forVisionTasks']>> | null = null
  private hands: Hands | null = null
  private pose: Pose | null = null
  private face: Face | null = null
  private poseSeg = false // whether the current pose landmarker outputs segmentation masks
  private zoneCov = new Array<number>(9).fill(0) // 3×3 silhouette zone coverage (row-major)
  private bodyCov = 0 // whole-frame silhouette coverage
  // Debounced presence edges (body / hands / face enter+leave the frame). `on` is
  // the committed state ; `cand`/`since` debounce a one-frame detection drop.
  private presState: Record<'body' | 'hands' | 'face', { on: boolean; cand: boolean; since: number }> = {
    body: { on: false, cand: false, since: 0 },
    hands: { on: false, cand: false, since: 0 },
    face: { on: false, cand: false, since: 0 }
  }
  private raf = 0
  private lastPassAt = 0 // the last pass that tracked (Hi-res keeps repeats to the display rate)
  private lastTs = -1
  private lastCamT = -1 // media time of the last camera frame tracked
  private lastLoopTs = 0 // performance.now() of the last tracked pass
  private prevPoseTs = 0 // … of the last pose, for bodyMotion's rate
  // Movement qualities (engine/effort.ts) : fed once per new camera frame.
  private effort = new EffortReader()
  private poseLostAt = 0 // when the pose was last lost (the reader resets after a second)
  private running = false
  private starting = false
  // Bumped on each start(); a start attempt bails after any await if this changed
  // or the camera was disabled, so a fast enable→disable can't leave a stream live.
  private startGen = 0
  // Serialises ensureLandmarkers() so two overlapping config changes can't both
  // recreate the pose landmarker (leaking one) or desync poseSeg vs silhouette.
  private ensureChain: Promise<void> = Promise.resolve()
  private err: string | null = null
  // The tracking workers (lanes) : MediaPipe off the main thread. useWorker drops
  // to false for the session when one can't start (the main-thread path takes over).
  private lanes: Partial<Record<LaneKey, Lane>> = {}
  private useWorker = true
  private inFlight = false // a frame is in the lanes : the next waits for all their results
  private inFlightAt = 0
  private inFlightTs = -1 // the frame in the lanes (its detectForVideo timestamp)
  // that frame's results as they come in, and the lanes still to answer
  private join: { ts: number; need: Set<LaneKey>; r: WorkerResult; err: boolean } | null = null
  private workerMs = 0 // the slowest lane's detection time for the last frame

  // Preview + gesture state.
  private latestHands: NormalizedLandmark[][] = []
  private latestPose: NormalizedLandmark[] | null = null
  private latestFace: NormalizedLandmark[] | null = null
  private prevPose: NormalizedLandmark[] | null = null
  // Which hand is which (handShape.ts), and each slot's shape reading.
  private handSlots = new HandSlots()
  private shape: Record<HandSlot, SlotShape> = { left: slotShape(), right: slotShape() }
  private latestShapes: BodyPreview['shapes'] = []
  // "pinch = click" : each slot's pinch point (smoothed, raw camera coordinates)
  // and its pointer state
  private pinchAt: Record<HandSlot, { x: number; y: number } | null> = { left: null, right: null }
  private pinchPtr: Record<HandSlot, PinchPointer> = { left: new PinchPointer(), right: new PinchPointer() }
  private latestPinches: BodyPreview['pinches'] = []
  private pinchDown = { left: false, right: false }
  private prevTwoHands: Array<{ x: number; y: number }> | null = null // last frame's two wrist positions (for cross)
  private clapArmed = true
  private handsUpArmed = true
  private mouthArmed = true
  private browArmed = true
  private winkLDown = false
  private winkRDown = false
  private cooldown: Partial<Record<BodyGesture, number>> = {}
  // Hysteresis-edge arming for the threshold gestures (lean / crouch / smile /
  // head turn…) : undefined = ready to fire, false = fired and not yet re-armed.
  private armed: Partial<Record<BodyGesture, boolean>> = {}
  private prevShoY = 0.5 // shoulder-midpoint height last pose frame (for jump)
  // Hold-duration state : when a pose's condition became true, and whether its
  // hold has already fired (so it fires once per hold, re-arming on release).
  private holdSince: Partial<Record<BodyGesture, number>> = {}
  private holdFired: Partial<Record<BodyGesture, boolean>> = {}
  // Motion field (the Motion toggle).
  // The field is computed in its own worker (workers/flowWorker.ts) : this thread
  // only scales each new camera frame down on the graphics card and hands it over.
  // The main-thread copy (flowField) is the fallback when that worker won't start.
  private flowField = new FlowField(FLOW_W, FLOW_H)
  private flowCtx: CanvasRenderingContext2D | null = null
  private flowGray = new Float32Array(FLOW_W * FLOW_H)
  private flowWorker: Worker | null = null
  private flowWorkerFailed = false
  private flowBusy = false // a frame is in the flow worker
  private flowBusyAt = 0
  private flowId = 0 // bumped on a reset : a result from before it is dropped
  private flowStats: FlowStats = { ...STILL }
  private flowLastVT = -1 // the camera frame last read (video.currentTime)
  private flowLastT = 0
  private flowOn = false
  private stillArmed = false // the room moved since the last stillness
  private stillSince = 0
  // The silhouette as an image (the Silhouette source) : the mask at half size,
  // 8-bit, row 0 at the top of the camera image; the version bumps per new mask.
  private silMask: Uint8Array | null = null
  private silW = 0
  private silH = 0
  private silVersion = 0
  private silEmpty = false // nobody in frame : the mask is all zero

  /** Bumped on every tracked frame : the Body page redraws its preview only when
   *  this, the Room's people or the camera frame changed. */
  version = 0

  status(): { running: boolean; error: string | null } {
    return { running: this.running, error: this.err }
  }

  /** Someone in front of the camera now (a body, hands or a face held for a
   *  quarter second, or a person the Room tracker follows); null while nothing
   *  is tracked (the camera off : the idle return never counts then). */
  someoneSeen(): boolean | null {
    if (!this.running || !this.cfg?.enabled) return null
    const p = this.presState
    return p.body.on || p.hands.on || p.face.on || (this.roomOn() && roomTracker.status().people > 0)
  }

  /** The Room tracker reads the pose (Pose on, tracker Room). */
  private roomOn(): boolean {
    const c = this.cfg
    return !!c && c.enabled && c.pose && c.tracker === 'room'
  }

  /** MediaPipe's pose : for the Close tracker's pose, or the silhouette's mask. */
  private mpPose(): boolean {
    const c = this.cfg
    return !!c && c.pose && c.tracker !== 'room'
  }

  /** The Room tracker runs exactly while it reads the pose and the camera runs. */
  private syncRoom(): void {
    if (this.running && this.roomOn()) roomTracker.start()
    else roomTracker.stop()
  }

  /** Where the models run, and the last frame's detection time there (tests). */
  thread(): { worker: boolean; ms: number; lanes: Partial<Record<LaneKey, number>> } {
    const lanes: Partial<Record<LaneKey, number>> = {}
    for (const k of LANE_KEYS) { const l = this.lanes[k]; if (l?.models) lanes[k] = l.ms }
    return { worker: this.useWorker && Object.keys(this.lanes).length > 0, ms: this.workerMs, lanes }
  }

  /** The latest silhouette as an image, for the Silhouette source : the mask (half
   *  size, 8-bit, top-down), the camera video, and the mirror setting. Null unless
   *  the camera runs with Silhouette on. Never starts the camera. */
  silhouette(): { mask: Uint8Array; w: number; h: number; version: number; video: HTMLVideoElement | null; mirror: boolean } | null {
    if (!this.running || !this.cfg?.silhouette || !this.silMask) return null
    return { mask: this.silMask, w: this.silW, h: this.silH, version: this.silVersion, video: this.video, mirror: this.cfg.mirror }
  }
  preview(): BodyPreview {
    const room = this.roomOn()
    const main = room ? roomTracker.main() : null
    return {
      video: this.video,
      hands: this.latestHands,
      // (the Room tracker's people are drawn from `people`, the main one with them)
      pose: room ? null : this.latestPose,
      people: room ? roomTracker.list().map((p) => ({ id: p.id, box: p.box, k: p.k, main: p === main })) : [],
      face: this.latestFace,
      mirror: this.cfg?.mirror ?? true,
      shapes: this.latestShapes,
      pinches: this.latestPinches
    }
  }

  /** The shape each hand slot holds now (null : none), for tests and the UI. */
  handShapes(): Record<HandSlot, HandShapeId | null> {
    return { left: this.shape.left.reader.current(), right: this.shape.right.reader.current() }
  }

  /** Cameras the browser exposes (labels appear once permission is granted). */
  async listCameras(): Promise<Array<{ id: string; label: string }>> {
    try {
      const devs = await navigator.mediaDevices.enumerateDevices()
      return devs
        .filter((d) => d.kind === 'videoinput')
        .map((d, i) => ({ id: d.deviceId, label: d.label || `Camera ${i + 1}` }))
    } catch {
      return []
    }
  }

  async setConfig(cfg: BodyControlConfig): Promise<void> {
    const was = this.cfg
    this.cfg = cfg
    if (cfg.enabled && !this.running && !this.starting) {
      await this.start()
    } else if (!cfg.enabled && (this.running || this.starting)) {
      this.stop()
    } else if (cfg.enabled && this.running && was && was.deviceId !== cfg.deviceId) {
      // Camera changed : restart the stream on the new device.
      this.stop()
      await this.start()
    } else if (cfg.enabled && this.running && was && (was.hands !== cfg.hands || was.pose !== cfg.pose || was.face !== cfg.face || was.silhouette !== cfg.silhouette || (was.tracker ?? 'close') !== (cfg.tracker ?? 'close'))) {
      // Hands / Pose / Face / Silhouette toggled live : create or close the affected
      // landmarker only (no camera flicker). mirror + sensitivity are read per-frame.
      if (this.useWorker) {
        if (!(await this.configureLanes())) this.workerFailed()
      } else await this.ensureLandmarkers()
    }
    this.syncRoom()
  }

  // ── The tracking workers (bodyWorker.ts), one lane per model ───────────────
  /** Does this lane have a model to run under the config ? */
  private laneWanted(k: LaneKey): boolean {
    const c = this.cfg
    if (!c) return false
    return k === 'hands' ? !!c.hands : k === 'pose' ? this.mpPose() || !!c.silhouette : !!c.face
  }

  /** The detector toggles one lane gets : its own model, nothing else. */
  private laneCfg(k: LaneKey): { hands: boolean; pose: boolean; face: boolean; silhouette: boolean } {
    const c = this.cfg
    return {
      hands: k === 'hands' && !!c?.hands,
      pose: k === 'pose' && this.mpPose(),
      face: k === 'face' && !!c?.face,
      silhouette: k === 'pose' && !!c?.silhouette
    }
  }

  /** A new lane : its worker, loading MediaPipe. Null when no worker can start. */
  private makeLane(k: LaneKey): Lane | null {
    let w: Worker
    try {
      w = createBodyWorker()
    } catch (e) {
      console.warn('[body] no tracking worker : on the main thread', e)
      return null
    }
    let readyRes: (ok: boolean) => void = () => {}
    const ready = new Promise<boolean>((res) => { readyRes = res })
    const lane: Lane = { key: k, w, ready, readyRes, waiters: [], models: false, ms: 0 }
    w.onmessage = (e: MessageEvent): void => this.onLane(lane, e.data)
    w.onerror = (e: ErrorEvent): void => {
      console.warn(`[body] tracking worker (${k}) error :`, e.message)
      this.workerFailed()
    }
    w.postMessage({ t: 'init', urls: { bundle: BUNDLE_URL, wasm: WASM_BASE, hand: HAND_MODEL, pose: POSE_MODEL, face: FACE_MODEL } })
    this.lanes[k] = lane
    return lane
  }

  /** Start the lanes the config needs (each loads MediaPipe once), give every lane
   *  its toggles, and resolve once they all built their landmarkers. False when one
   *  can't (the tracker then runs on the main thread, as before). */
  private async configureLanes(): Promise<boolean> {
    if (!this.cfg) return false
    const oks = await Promise.all(
      LANE_KEYS.map(async (k) => {
        const want = this.laneWanted(k)
        const lane = this.lanes[k] ?? (want ? this.makeLane(k) : null)
        if (!lane) return !want
        const ready = await Promise.race([lane.ready, new Promise<boolean>((res) => window.setTimeout(() => res(false), 30000))])
        if (!ready || this.lanes[k] !== lane) return false
        const ok = await new Promise<boolean>((res) => {
          lane.waiters.push(res)
          lane.w.postMessage({ t: 'config', cfg: this.laneCfg(k) })
        })
        lane.models = ok && this.laneWanted(k)
        return ok
      })
    )
    return oks.every(Boolean)
  }

  private onLane(lane: Lane, m: { t: string; msg?: string } & Partial<WorkerResult>): void {
    if (this.lanes[lane.key] !== lane) return // a lane already let go
    if (m.t === 'ready') {
      lane.readyRes(true)
    } else if (m.t === 'configured') {
      const ws = lane.waiters
      lane.waiters = []
      ws.forEach((r) => r(true))
    } else if (m.t === 'error') {
      // Loading or building a model failed : the waiters fall back to the main
      // thread. (A frame's own hiccup comes back as a result with `error`.)
      console.warn(`[body] tracking worker (${lane.key}) :`, m.msg)
      if (this.join?.need.has(lane.key)) { this.inFlight = false; this.join = null }
      lane.readyRes(false)
      const ws = lane.waiters
      lane.waiters = []
      ws.forEach((r) => r(false))
    } else if (m.t === 'result') {
      const r = m as WorkerResult
      const j = this.join
      if (!j || r.ts !== j.ts || !j.need.has(lane.key)) return // a frame from before a stop
      j.need.delete(lane.key)
      lane.ms = r.ms
      if (r.error) j.err = true // a transient GL / graph hiccup : this frame only
      else if (lane.key === 'hands') { j.r.hands = r.hands; j.r.handed = r.handed }
      else if (lane.key === 'pose') { j.r.pose = r.pose; j.r.sil = r.sil }
      else { j.r.face = r.face; j.r.blend = r.blend }
      j.r.ms = Math.max(j.r.ms, r.ms)
      if (j.need.size) return
      // every lane answered : one frame, as one result
      this.join = null
      this.inFlight = false
      if (!this.running || !this.cfg) return
      this.workerMs = j.r.ms
      if (j.err) return
      this.process(j.r, null)
    }
  }

  /** Let every lane go (their workers end). */
  private dropLanes(): void {
    for (const k of LANE_KEYS) {
      const l = this.lanes[k]
      if (!l) continue
      try { l.w.terminate() } catch { /* gone */ }
      l.readyRes(false)
      const ws = l.waiters
      l.waiters = []
      ws.forEach((r) => r(false))
    }
    this.lanes = {}
    this.join = null
    this.inFlight = false
  }

  /** A worker died or would not start : the tracker carries on, on the main
   *  thread (the path the workers replaced), for the rest of the session. */
  private workerFailed(): void {
    if (!this.useWorker) return
    this.useWorker = false
    this.dropLanes()
    if (this.running) void this.startInline()
  }

  /** MediaPipe on the main thread (the fallback). */
  private async startInline(): Promise<void> {
    if (!this.vision) this.vision = (await import('@mediapipe/tasks-vision')) as MP
    if (!this.fileset) this.fileset = await this.vision.FilesetResolver.forVisionTasks(WASM_BASE)
    await this.ensureLandmarkers()
  }

  /** Create the landmarkers the config asks for, close the ones it doesn't. Serialised
   *  through a promise chain so concurrent config changes can't both recreate a
   *  landmarker (never awaited by the caller of setConfig, so they can overlap). */
  private ensureLandmarkers(): Promise<void> {
    this.ensureChain = this.ensureChain.catch(() => {}).then(() => this.doEnsureLandmarkers())
    return this.ensureChain
  }

  /** Needs `fileset` + `vision` (set in start()). GPU first, CPU fallback. Never
   *  throws (a total load failure sets `err`), so the chain above can't reject. */
  private async doEnsureLandmarkers(): Promise<void> {
    const vision = this.vision, fileset = this.fileset, cfg = this.cfg
    if (!vision || !fileset || !cfg) return
    try {
    if (cfg.hands && !this.hands) {
      this.hands = await vision.HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: HAND_MODEL, delegate: 'GPU' },
        runningMode: 'VIDEO', numHands: 2
      }).catch(() => vision.HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: HAND_MODEL, delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 2
      }))
    } else if (!cfg.hands && this.hands) {
      try { this.hands.close() } catch { /* gone */ }
      this.hands = null
      this.latestHands = []
    }
    // Pose runs when Pose OR Silhouette is on (the silhouette rides the same
    // landmarker with segmentation masks enabled). Recreate if the segmentation
    // flag flips, since it is a create-time option.
    const poseNeeded = this.mpPose() || cfg.silhouette
    const wantSeg = cfg.silhouette
    if (poseNeeded && (!this.pose || this.poseSeg !== wantSeg)) {
      if (this.pose) { try { this.pose.close() } catch { /* gone */ } this.pose = null }
      const mk = (delegate: 'GPU' | 'CPU'): Promise<Pose> => vision.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: POSE_MODEL, delegate },
        runningMode: 'VIDEO', numPoses: 1, outputSegmentationMasks: wantSeg
      })
      this.pose = await mk('GPU').catch(() => mk('CPU'))
      this.poseSeg = wantSeg
    } else if (!poseNeeded && this.pose) {
      try { this.pose.close() } catch { /* gone */ }
      this.pose = null
      this.latestPose = null
      this.poseSeg = false
      this.zoneCov.fill(0); this.bodyCov = 0
    }
    if (cfg.face && !this.face) {
      // Blendshapes are the control gold (jawOpen, smile, brow, blink…) : ask for
      // them. Head pose is derived from mesh geometry (no transform matrix needed).
      this.face = await vision.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'GPU' },
        runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true
      }).catch(() => vision.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'CPU' },
        runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true
      }))
    } else if (!cfg.face && this.face) {
      try { this.face.close() } catch { /* gone */ }
      this.face = null
      this.latestFace = null
    }
    } catch (e) {
      this.err = (e as Error).message || 'model load failed'
    }
  }

  private async start(): Promise<void> {
    if (this.starting || this.running || !this.cfg?.enabled) return
    const gen = ++this.startGen
    this.starting = true
    this.err = null
    // True once the user turned the camera off, or a newer start() superseded us,
    // at any await point : we must then release whatever we acquired and stop.
    const stale = (): boolean => gen !== this.startGen || !this.cfg?.enabled
    let stream: MediaStream | null = null
    const releaseStream = (): void => {
      stream?.getTracks().forEach((t) => t.stop())
      if (this.stream === stream) { this.stream = null; if (this.video) { this.video.srcObject = null; this.video = null } }
    }
    try {
      // 1) Dedicated low-res webcam (480p is plenty for landmarks, cheap to run).
      const deviceId = this.cfg.deviceId
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' })
        },
        audio: false
      })
      if (stale()) { releaseStream(); return }
      const video = document.createElement('video')
      video.autoplay = true
      video.muted = true
      video.playsInline = true
      video.srcObject = stream
      await video.play().catch(() => {})
      if (stale()) { releaseStream(); return }
      this.stream = stream
      this.video = video

      // 2) MediaPipe : self-hosted wasm/models (offline), in the tracking worker
      //    (off the main thread). The worker keeps the module + fileset, so Hands /
      //    Pose can be toggled live without reloading. When it can't start, the
      //    models load here instead (lazy import), as they always did.
      const viaWorker = this.useWorker && (await this.configureLanes())
      if (this.useWorker && !viaWorker) this.workerFailed()
      if (stale()) { if (gen === this.startGen) this.stop(); else releaseStream(); return }
      if (!viaWorker) await this.startInline()
      if (stale()) { if (gen === this.startGen) this.stop(); else releaseStream(); return }

      this.running = true
      this.syncRoom()
      this.loop()
    } catch (e) {
      this.err = (e as Error).message || 'camera / model load failed'
      releaseStream()
      this.stop()
    } finally {
      // Only the newest attempt owns `starting` ; an old, superseded one must not
      // clear it out from under the start() that replaced it.
      if (gen === this.startGen) this.starting = false
    }
  }

  /** Stop for good (a dev hot update replacing this tracker : end of file). */
  dispose(): void {
    this.cfg = null
    this.stop()
    this.dropLanes()
    try { this.flowWorker?.terminate() } catch { /* gone */ }
    this.flowWorker = null
  }

  stop(): void {
    this.releasePinches()
    this.startGen++ // invalidate any start() still resolving its awaits
    this.running = false
    this.starting = false
    if (this.raf) window.clearTimeout(this.raf)
    this.raf = 0
    this.lastTs = -1
    roomTracker.stop()
    try { this.hands?.close() } catch { /* already gone */ }
    try { this.pose?.close() } catch { /* already gone */ }
    try { this.face?.close() } catch { /* already gone */ }
    this.hands = null
    this.pose = null
    this.face = null
    for (const k of LANE_KEYS) {
      const l = this.lanes[k]
      if (!l) continue
      l.w.postMessage({ t: 'stop' })
      l.models = false
    }
    this.join = null
    this.inFlight = false
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    if (this.video) {
      this.video.srcObject = null
      this.video = null
    }
    this.latestHands = []
    this.latestPose = null
    this.latestFace = null
    this.prevPose = null
    this.handsGone()
    this.handSlots.reset()
    for (const ch of ['body', 'hands', 'face'] as const) this.presState[ch] = { on: false, cand: false, since: 0 }
    bodyBus.setLive(false, false, false)
    this.resetFlow()
    this.silMask = null
    this.lastCamT = -1
    this.lastLoopTs = 0
    this.prevPoseTs = 0
    this.effort.resetAll() // a new camera, a new room : calibrate the jitter again
    this.poseLostAt = 0
  }

  private loop = (): void => {
    if (!this.running) return
    // On a timer, not the window's frames : tracking follows the camera, and a
    // window that doesn't paint (covered, minimized, the output over it on the
    // same screen) gets one animation frame a second, so the tracking fell to
    // one a second (measured). The app's windows are never throttled
    // (backgroundThrottling off), so this stays at ~250 passes a second; each
    // only looks whether the camera has a new frame.
    this.raf = window.setTimeout(this.loop, 4)
    const video = this.video
    const cfg = this.cfg
    if (!video || !cfg || video.readyState < 2) return
    // Track once per NEW camera frame : the camera runs ~30 fps and this loop at
    // the display rate, so tracking every pass runs the models twice (or more) on
    // the same picture. Hi-res tracking does run them on every display frame.
    // (A MediaStream video's currentTime steps once per camera frame.)
    const camT = video.currentTime
    const newFrame = camT !== this.lastCamT
    if (!newFrame && !cfg.hiRes) return
    // Hi-res : a repeated picture at most at the display's rate (the loop's own
    // timer runs faster)
    const passAt = performance.now()
    if (!newFrame && passAt - this.lastPassAt < 16) return
    this.lastPassAt = passAt
    // The Room tracker takes each new camera frame in its own thread (it skips one
    // while the last is still in its model); its people join the next result.
    if (newFrame && this.roomOn()) roomTracker.push(video)
    // the lanes with a model now (none : only the motion field and the Room run)
    const lanes = this.useWorker ? LANE_KEYS.map((k) => this.lanes[k]).filter((l): l is Lane => !!l && l.models) : null
    // One frame in the lanes at a time : while they work, a new camera frame skips
    // the models (the motion field, no model, still reads it). A result lost for
    // two seconds (a hung worker) frees the slot.
    if (lanes && this.inFlight && performance.now() - this.inFlightAt < 2000) {
      if (newFrame) {
        this.lastCamT = camT
        const f = this.readFlow(video, cfg)
        if (f) bodyBus.update(f)
      }
      return
    }
    this.lastCamT = camT
    // detectForVideo needs strictly increasing timestamps (ms).
    let ts = performance.now()
    if (ts <= this.lastTs) ts = this.lastTs + 1
    this.lastTs = ts

    // Motion field : the camera's optical flow, on each NEW camera frame. Read
    // first : it needs no body in frame (a crowd, a curtain, a hand all move).
    const flowOut = this.readFlow(video, cfg)

    if (lanes) {
      if (!lanes.length) {
        // No model : the frame goes straight to the features (the presence, the
        // Room tracker's people, the motion field).
        this.process({ ts, camT, newFrame, hands: [], handed: [], pose: null, face: null, blend: null, sil: null, ms: 0 }, flowOut)
        return
      }
      // Each lane tracks its own copy of this frame, side by side; their results
      // are joined and come back through process(). Only the copies cost this
      // thread anything.
      this.inFlight = true
      this.inFlightAt = performance.now()
      this.inFlightTs = ts
      const join = { ts, need: new Set(lanes.map((l) => l.key)), err: false, r: { ts, camT, newFrame, hands: [], handed: [], pose: null, face: null, blend: null, sil: null, ms: 0 } as WorkerResult }
      this.join = join
      const t0 = performance.now()
      const mirror = cfg.mirror
      for (const lane of lanes) {
        const silhouette = lane.key === 'pose' && !!cfg.silhouette
        createImageBitmap(video).then((bitmap) => {
          if (!this.running || this.lanes[lane.key] !== lane || this.join !== join) { bitmap.close(); return }
          lane.w.postMessage({ t: 'frame', bitmap, ts, camT, newFrame, silhouette, mirror }, [bitmap])
        }).catch(() => { if (this.join === join) { this.join = null; this.inFlight = false } })
      }
      perfMeter.add('mediapipe', performance.now() - t0) // Performance panel
      if (flowOut) bodyBus.update(flowOut)
      return
    }

    let blendshapes: Array<{ categoryName: string; score: number }> | null = null
    let hands: NormalizedLandmark[][] = []
    let handed: Array<HandLabel | null> = []
    let pose: NormalizedLandmark[] | null = null
    let face: NormalizedLandmark[] | null = null
    const mpT0 = performance.now()
    try {
      if (this.hands) {
        const hr = this.hands.detectForVideo(video, ts)
        hands = hr.landmarks ?? []
        const hd = hr.handedness ?? []
        handed = hands.map((_, i) => {
          const c = hd[i]?.[0]
          return c ? { name: c.categoryName, score: c.score } : null
        })
      }
      if (this.pose) {
        const pr = this.pose.detectForVideo(video, ts)
        pose = pr.landmarks?.[0] ?? null
        // Silhouette : read the segmentation mask into 3×3 zone coverage, then free it.
        const masks = pr.segmentationMasks ?? []
        if (cfg.silhouette) this.readMaskZones(masks[0] ?? null, cfg.mirror)
        // Free every mask not read above : the model keeps making them for a moment
        // after Silhouette is switched off (until it is rebuilt), and each one holds
        // a GPU buffer until closed.
        for (let i = cfg.silhouette ? 1 : 0; i < masks.length; i++) {
          try { masks[i].close() } catch { /* already freed */ }
        }
      }
      if (this.face) {
        const fr = this.face.detectForVideo(video, ts)
        face = fr.faceLandmarks?.[0] ?? null
        blendshapes = fr.faceBlendshapes?.[0]?.categories ?? null
      }
    } catch {
      // A transient GL/graph hiccup : skip this frame, keep the loop alive.
      return
    }
    const ms = performance.now() - mpT0
    perfMeter.add('mediapipe', ms) // Performance panel
    this.process({ ts, camT, newFrame, hands, handed, pose, face, blend: blendshapes, sil: null, ms }, flowOut)
  }

  /** One tracked frame (the worker's result, or the main thread's) → features,
   *  gestures and presence on the body bus. */
  private process(r: WorkerResult, flowOut: Partial<Record<BodyFeature, number>> | null): void {
    const cfg = this.cfg
    if (!cfg) return
    this.version++
    // The Room tracker reads the pose : its main person stands in for MediaPipe's.
    const room = this.roomOn()
    if (room) {
      r = { ...r, pose: roomTracker.mainPose() }
      for (const g of roomTracker.takeEvents()) this.emit(g)
    }
    const ts = r.ts
    const dtLoop = this.lastLoopTs ? Math.min(0.1, Math.max(0, ts - this.lastLoopTs) / 1000) : 1 / 60
    this.lastLoopTs = ts
    if (r.sil) this.applySil(r.sil)
    this.latestHands = r.hands
    this.latestPose = r.pose
    this.latestFace = r.face
    const blendshapes = r.blend

    const hasHands = this.latestHands.length > 0
    const hasPose = !!this.latestPose
    const hasFace = !!this.latestFace
    bodyBus.setLive(hasHands, hasPose, hasFace)

    // Presence edges : fire enter/leave before any early-return, so a leave still
    // fires on the frame the body vanishes. Only the enabled detectors count.
    if (this.cfg?.pose || this.cfg?.silhouette) this.presenceEdge('body', ts, hasPose, 'bodyEnter', 'bodyLeave')
    if (this.cfg?.hands) this.presenceEdge('hands', ts, hasHands, 'handsEnter', 'handsLeave')
    if (this.cfg?.face) this.presenceEdge('face', ts, hasFace, 'faceEnter', 'faceLeave')

    // A hold whose detector isn't present this frame must reset, or a vanished
    // hand / body leaves it half-counted and it fires spuriously on return.
    if (!hasHands) { this.hold('holdPinchLeft', false); this.hold('holdPinchRight', false); this.handsGone() }
    if (!hasPose) { this.hold('holdHandsUp', false); this.hold('holdArmsWide', false) }
    if (!hasFace) this.hold('holdMouthOpen', false)

    if (!hasHands && !hasPose && !hasFace) {
      // Nobody in frame : relax toward neutral so params don't stick, and drop the
      // previous pose so `jump` can't false-fire off a stale frame on re-entry.
      // (0.06 per pass at 60 passes a second, whatever the tracking rate.)
      bodyBus.relax(1 - Math.pow(0.94, dtLoop * 60))
      this.poseLost(ts)
      bodyBus.update({ bodyPresent: 0, handsPresent: 0, facePresent: 0 })
      if (flowOut) bodyBus.update(flowOut) // the motion field needs nobody in frame
      this.prevPose = null
      return
    }

    const mirror = cfg.mirror
    const out: Partial<Record<BodyFeature, number>> = {
      bodyPresent: hasPose ? 1 : 0,
      handsPresent: hasHands ? 1 : 0,
      facePresent: hasFace ? 1 : 0
    }
    if (hasHands) this.deriveHands(this.latestHands, r.handed ?? [], mirror, out, cfg, ts)
    else this.pinchPointers(null, null, mirror, cfg, ts)
    if (hasPose) {
      this.derivePose(this.latestPose as NormalizedLandmark[], mirror, out, cfg, ts)
      this.poseLostAt = 0
      // Movement qualities : derivatives, so only real camera frames (with the
      // frame's own media time), never a repeated picture.
      if (r.newFrame) {
        const e = this.effort.push(this.latestPose as NormalizedLandmark[], r.camT, this.camAspect(), this.sens('impulse'), this.sens('freeze'))
        if (e.impulse) this.emit('impulse')
        if (e.freeze) this.emit('freeze')
      }
      Object.assign(out, effortFeatures(this.effort.current()))
    } else {
      this.poseLost(ts)
    }
    if (hasFace) this.deriveFace(this.latestFace as NormalizedLandmark[], blendshapes, mirror, out, cfg)
    if (room) { setRoomMirror(mirror); Object.assign(out, roomTracker.features(mirror)) }
    if (cfg.silhouette) this.deriveSilhouette(out, cfg)
    if (flowOut) Object.assign(out, flowOut)
    bodyBus.update(out)
    this.prevPose = this.latestPose
  }

  /** The camera's width over its height (landmarks are normalised per axis). */
  private camAspect(): number {
    const video = this.video
    return video && video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 4 / 3
  }

  /** No hand in view : each slot's shape starts over when a hand comes back. */
  private handsGone(): void {
    for (const k of ['left', 'right'] as const) {
      const st = this.shape[k]
      st.reader.reset()
      st.smoother.reset()
      st.had = false
    }
    this.latestShapes = []
  }

  /** The pose is gone : after a second, the movement qualities start over (a
   *  one-frame dropout only holds them). */
  private poseLost(ts: number): void {
    if (!this.poseLostAt) this.poseLostAt = ts
    else if (ts - this.poseLostAt > 1000) this.effort.reset()
  }

  // ── Motion field → flow features + swipe / approach / turn / stillness ─
  /** The camera's motion field as body features (null while Motion is off). A new
   *  flow is computed only on a NEW camera frame : the camera runs ~30 fps, this
   *  loop at the display rate, and a repeated frame would read as a sudden stop. */
  private readFlow(video: HTMLVideoElement, cfg: BodyControlConfig): Partial<Record<BodyFeature, number>> | null {
    if (!cfg.flow) {
      if (this.flowOn) {
        // Turned off : hand the features back at rest rather than frozen mid-move.
        this.resetFlow()
        bodyBus.update(flowFeatures(STILL))
      }
      return null
    }
    this.flowOn = true
    const vt = video.currentTime
    if (vt !== this.flowLastVT && this.flowInWorker(video, cfg)) {
      this.flowLastVT = vt
    } else if (vt !== this.flowLastVT) {
      this.flowLastVT = vt
      if (!this.flowCtx) {
        const c = document.createElement('canvas')
        c.width = FLOW_W
        c.height = FLOW_H
        this.flowCtx = c.getContext('2d', { willReadFrequently: true })
      }
      const ctx = this.flowCtx
      if (ctx) {
        const t0 = performance.now()
        ctx.drawImage(video, 0, 0, FLOW_W, FLOW_H)
        const d = ctx.getImageData(0, 0, FLOW_W, FLOW_H).data
        const g = this.flowGray
        for (let i = 0, p = 0; i < g.length; i++, p += 4) g[i] = (d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114) / 255
        const now = performance.now()
        const dt = this.flowLastT ? (now - this.flowLastT) / 1000 : 1 / 30
        this.flowLastT = now
        this.flowStats = this.flowField.push(g, dt, false, cfg.mirror)
        this.flowGestures(this.flowStats)
        perfMeter.add('motionfield', performance.now() - t0)
      }
    }
    return flowFeatures(this.flowStats)
  }

  /** Hand this camera frame to the flow worker (scaled to the grid on the card,
   *  so its readback is 64 × 48). False : no worker, compute it here. A frame
   *  arriving while the last is still in the worker is skipped (true). */
  private flowInWorker(video: HTMLVideoElement, cfg: BodyControlConfig): boolean {
    if (this.flowWorkerFailed) return false
    if (!this.flowWorker) {
      try {
        const w = new FlowWorker()
        w.onmessage = (e: MessageEvent): void => {
          const m = e.data as { t: string; stats: FlowStats; id: number; ms: number }
          if (m.t !== 'flow') return
          this.flowBusy = false
          if (m.id !== this.flowId || !this.flowOn || !this.running) return
          this.flowStats = m.stats
          this.flowGestures(m.stats)
          perfMeter.add('motionfield', m.ms)
        }
        w.onerror = (): void => {
          this.flowWorkerFailed = true
          this.flowBusy = false
          try { w.terminate() } catch { /* gone */ }
          this.flowWorker = null
        }
        this.flowWorker = w
      } catch {
        this.flowWorkerFailed = true
        return false
      }
    }
    if (this.flowBusy && performance.now() - this.flowBusyAt < 1000) return true
    const now = performance.now()
    const dt = this.flowLastT ? Math.min(0.2, (now - this.flowLastT) / 1000) : 1 / 30
    this.flowLastT = now
    this.flowBusy = true
    this.flowBusyAt = now
    const id = this.flowId
    const w = this.flowWorker
    const mirror = cfg.mirror
    createImageBitmap(video, { resizeWidth: FLOW_W, resizeHeight: FLOW_H, resizeQuality: 'low' }).then((bitmap) => {
      if (id !== this.flowId || this.flowWorker !== w || !w) { bitmap.close(); this.flowBusy = false; return }
      w.postMessage({ t: 'frame', bitmap, dt, mirror, id }, [bitmap])
    }).catch(() => { this.flowBusy = false })
    return true
  }

  private resetFlow(): void {
    this.flowId++
    this.flowBusy = false
    this.flowWorker?.postMessage({ t: 'reset' })
    this.flowField.reset()
    this.flowStats = { ...STILL }
    this.flowLastVT = -1
    this.flowLastT = 0
    this.flowOn = false
    this.stillArmed = false
    this.stillSince = 0
  }

  /** Discrete gestures from the motion field. A swipe needs the motion to be
   *  COHERENT (the frame moving one way), so a dance doesn't fire them; approach
   *  / withdraw / turn read the spreading and turning of the field; stillness
   *  fires once when a room that was moving holds still for ~0.8 s. */
  private flowGestures(f: FlowStats): void {
    const hi = (g: BodyGesture): number => 0.6 - this.sens(g) * 0.2 // 0.5 at the default sensitivity
    const sx = (f.dirX - 0.5) * 2 * f.coherence
    const sy = (f.dirY - 0.5) * 2 * f.coherence
    this.edgeHys('swipeRight', sx, hi('swipeRight'), 0.15)
    this.edgeHys('swipeLeft', -sx, hi('swipeLeft'), 0.15)
    this.edgeHys('swipeUp', sy, hi('swipeUp'), 0.15)
    this.edgeHys('swipeDown', -sy, hi('swipeDown'), 0.15)
    const dv = (f.divergence - 0.5) * 2
    const cu = (f.curl - 0.5) * 2
    this.edgeHys('approach', dv, hi('approach'), 0.15)
    this.edgeHys('withdraw', -dv, hi('withdraw'), 0.15)
    this.edgeHys('spinCW', cu, hi('spinCW'), 0.15)
    this.edgeHys('spinCCW', -cu, hi('spinCCW'), 0.15)
    if (f.energy > 0.25) {
      this.stillArmed = true
      this.stillSince = 0
    } else if (this.stillArmed && f.energy < 0.04 + this.sens('stillness') * 0.04) {
      const now = performance.now()
      if (!this.stillSince) this.stillSince = now
      else if (now - this.stillSince > 800) {
        this.emit('stillness')
        this.stillArmed = false
        this.stillSince = 0
      }
    } else {
      this.stillSince = 0
    }
  }

  // ── Hands → features + pinch gestures ──────────────────────────────────
  private deriveHands(
    handsLm: NormalizedLandmark[][],
    handed: ReadonlyArray<HandLabel | null>,
    mirror: boolean,
    out: Partial<Record<BodyFeature, number>>,
    cfg: BodyControlConfig,
    ts: number
  ): void {
    const mx = (x: number): number => (mirror ? 1 - x : x)
    // Hands to the left / right SLOTS (handShape.ts HandSlots) : two hands by where
    // they are on screen, after mirroring so "left" is the performer's left in a
    // selfie view (robust vs handedness labels); one hand keeps the side it had,
    // else goes to its own side by its handedness (a lone right hand is the right).
    const aspect = this.camAspect()
    const slots = this.handSlots.assign(handsLm.map((lm) => lm[WRIST]), handed, mirror, aspect, ts)
    const left = slots.left >= 0 ? handsLm[slots.left] : null
    const right = slots.right >= 0 ? handsLm[slots.right] : null
    bodyBus.setHandSides(!!left, !!right) // (a body modulator's clutch holds while its hand is away)
    this.deriveShapes(left, right, mirror, aspect, out, cfg, ts)

    const openness = (lm: NormalizedLandmark[]): number => {
      const palm = dist(lm[INDEX_MCP], lm[PINKY_MCP]) || 1e-3
      // Fingertip spread relative to knuckle width : fist ~1, open hand ~2.5+.
      const spread = dist(lm[INDEX], lm[PINKY]) / palm
      return clamp01((spread - 0.6) / 2.0)
    }
    const pinchAmt = (lm: NormalizedLandmark[]): number => {
      const size = dist(lm[WRIST], lm[MID_MCP]) || 1e-3
      return dist(lm[THUMB], lm[INDEX]) / size // small = pinched
    }

    if (left) {
      out.handLeftHeight = 1 - left[WRIST].y
      out.handLeftX = mx(left[WRIST].x)
      out.handLeftOpen = openness(left)
    }
    if (right) {
      out.handRightHeight = 1 - right[WRIST].y
      out.handRightX = mx(right[WRIST].x)
      out.handRightOpen = openness(right)
    }
    // Two-hand relations.
    if (left && right) {
      out.handsApart = clamp01(dist(left[WRIST], right[WRIST]) / 0.8)
      out.handsHeight = 1 - (left[WRIST].y + right[WRIST].y) / 2
    } else {
      const only = left ?? right
      if (only) out.handsHeight = 1 - only[WRIST].y
    }

    // Pinch gestures (per slot). sensitivity raises the trigger distance.
    const pinchL = left ? pinchAmt(left) < 0.35 + this.sens('pinchLeft') * 0.35 : false
    const pinchR = right ? pinchAmt(right) < 0.35 + this.sens('pinchRight') * 0.35 : false
    this.pinchGate('left', pinchL)
    this.pinchGate('right', pinchR)
    this.pinchPointers(left ? pinchAmt(left) : null, right ? pinchAmt(right) : null, mirror, cfg, ts)
    this.hold('holdPinchLeft', pinchL)
    this.hold('holdPinchRight', pinchR)

    // Clap : two wrists collapse together. Fire on the crossing, re-arm apart.
    if (left && right) {
      const apart = dist(left[WRIST], right[WRIST])
      const clapThresh = 0.14 - this.sens('clap') * 0.05
      if (apart < clapThresh && this.clapArmed) {
        this.emit('clap')
        this.clapArmed = false
      } else if (apart > clapThresh * 2) {
        this.clapArmed = true
      }
      // Cross : the two hands swap sides. left/right are re-sorted by screen x every
      // frame, so the labels never show the swap — match this frame's leftmost hand
      // to last frame's two hands, and if it is nearest the one that was on the
      // RIGHT, they just crossed. (emit()'s cooldown debounces the crossing frames.)
      const pt = this.prevTwoHands, aL = left[WRIST]
      if (pt && Math.hypot(aL.x - pt[1].x, aL.y - pt[1].y) < Math.hypot(aL.x - pt[0].x, aL.y - pt[0].y)) this.emit('cross')
      this.prevTwoHands = [{ x: aL.x, y: aL.y }, { x: right[WRIST].x, y: right[WRIST].y }]
    } else {
      this.prevTwoHands = null
    }
  }

  /** "pinch = click" : each hand's pinch as a pointer on the picture
   *  (pointerInput.ts), at the point between its thumb and index tips, the
   *  camera's frame laid straight onto the composition (mirrored with Mirror). */
  private pinchPointers(amtL: number | null, amtR: number | null, mirror: boolean, cfg: BodyControlConfig, ts: number): void {
    const on = !!cfg.pinchPointer
    const cursors: HandCursor[] = []
    const raw: BodyPreview['pinches'] = []
    for (const s of ['left', 'right'] as const) {
      const amt = s === 'left' ? amtL : amtR
      const pp = this.pinchPtr[s]
      const pid = HAND_PID + (s === 'left' ? 0 : 1)
      const at = this.pinchAt[s]
      if (!on || amt === null || !at) {
        if (pp.reset()) bodyPointer(pid, 'up', 0, 0)
        continue
      }
      const u = mirror ? 1 - at.x : at.x
      const v = 1 - at.y
      const ev = pp.push(amt, 0.35 + this.sens(s === 'left' ? 'pinchLeft' : 'pinchRight') * 0.35, ts)
      if (ev === 'down') bodyPointer(pid, 'down', u, v)
      else if (ev === 'up') bodyPointer(pid, 'up', u, v)
      else if (pp.down) bodyPointer(pid, 'move', u, v)
      cursors.push({ pid, u, v, down: pp.down })
      raw.push({ x: at.x, y: at.y, down: pp.down })
    }
    setHandCursors(cursors)
    this.latestPinches = raw
  }

  /** Every pinching hand lets go (the camera stopped, the toggle went off). */
  private releasePinches(): void {
    for (const s of ['left', 'right'] as const) if (this.pinchPtr[s].reset()) bodyPointer(HAND_PID + (s === 'left' ? 0 : 1), 'up', 0, 0)
    setHandCursors([])
    this.latestPinches = []
  }

  private pinchGate(slot: 'left' | 'right', down: boolean): void {
    if (down && !this.pinchDown[slot]) this.emit(slot === 'left' ? 'pinchLeft' : 'pinchRight')
    this.pinchDown[slot] = down
  }

  // ── Hand shapes → curls, pinches, roll, facing, span + shape gestures ──
  /** Each slot's hand through its smoothing into handShape() (handShape.ts) : the
   *  shape features, and a held shape (fist, peace...) firing its gesture once. */
  private deriveShapes(
    left: NormalizedLandmark[] | null,
    right: NormalizedLandmark[] | null,
    mirror: boolean,
    aspect: number,
    out: Partial<Record<BodyFeature, number>>,
    cfg: BodyControlConfig,
    ts: number
  ): void {
    // A new shape must hold an eighth of the hold time (0.15 s at the default
    // 1.2 s) before it fires : long enough not to flicker, short enough to play.
    const settle = Math.min(400, Math.max(60, (cfg.holdMs ?? 1200) / 8))
    const shapes: BodyPreview['shapes'] = []
    for (const s of ['left', 'right'] as const) {
      const lm = s === 'left' ? left : right
      const st = this.shape[s]
      this.pinchAt[s] = null
      if (!lm) {
        if (st.had) { st.reader.reset(); st.smoother.reset(); st.had = false }
        continue
      }
      // A hand new to this slot (or another hand : the wrist jumped) starts afresh.
      const w = lm[WRIST]
      if (st.had && Math.hypot((w.x - st.wx) * aspect, w.y - st.wy) > 0.3) { st.reader.reset(); st.smoother.reset() }
      st.had = true
      st.wx = w.x
      st.wy = w.y
      const sm = st.smoother.push(lm, ts, aspect)
      // the pinch point (thumb tip 4, index tip 8), smoothed with the shape's landmarks
      if (sm.length >= 9) this.pinchAt[s] = { x: (sm[4].x + sm[8].x) / 2, y: (sm[4].y + sm[8].y) / 2 }
      const f = handShape(sm, { aspect, mirror, rawLeft: rawLeftFor(s, mirror) })
      if (!f) continue
      const K = SHAPE_KEYS[s]
      for (let i = 0; i < 5; i++) out[K.curl[i]] = f.curl[i]
      for (let i = 0; i < 4; i++) out[K.pinch[i]] = f.pinch[i]
      // The roll holds its last value while the fingers point at the camera.
      if (f.axisSure > 0.2) out[K.angle] = f.angle
      out[K.facing] = f.facing
      out[K.span] = f.span
      const si = s === 'left' ? 0 : 1
      const fired = st.reader.push(f, ts, settle, (id) => this.sens(SHAPE_GESTURE[id][si]))
      if (fired) this.emit(SHAPE_GESTURE[fired][si])
      const cur = st.reader.current()
      if (cur) shapes.push({ x: w.x, y: w.y, label: `${s === 'left' ? 'L' : 'R'} ${SHAPE_LABEL[cur]}` })
    }
    this.latestShapes = shapes
  }

  // ── Pose → features + hands-up gesture ─────────────────────────────────
  private derivePose(
    lm: NormalizedLandmark[],
    mirror: boolean,
    out: Partial<Record<BodyFeature, number>>,
    cfg: BodyControlConfig,
    ts: number
  ): void {
    const mx = (x: number): number => (mirror ? 1 - x : x)
    const shoMid = { x: (lm[L_SHO].x + lm[R_SHO].x) / 2, y: (lm[L_SHO].y + lm[R_SHO].y) / 2 }
    const hipMid = { x: (lm[L_HIP].x + lm[R_HIP].x) / 2, y: (lm[L_HIP].y + lm[R_HIP].y) / 2 }
    const shoulderW = Math.abs(lm[L_SHO].x - lm[R_SHO].x) || 1e-3

    // Overall left/right placement + torso lean. bodyLean is a DELTA (shoulders vs
    // hips), so mirror flips its sign — applying the position mirror `mx` to it
    // (which is 1 - delta) would pin it near 1 in the default selfie view.
    out.weightLR = clamp01(mx((shoMid.x + hipMid.x) / 2))
    out.bodyLean = clamp01(0.5 + (mirror ? -1 : 1) * (shoMid.x - hipMid.x) * 3)
    // Shoulder-line tilt : one shoulder higher than the other.
    const tilt = (lm[L_SHO].y - lm[R_SHO].y) * (mirror ? -1 : 1)
    out.bodySway = clamp01(0.5 + tilt * 4)
    // Arm span : wrist-to-wrist over shoulder width.
    out.armSpan = clamp01((dist(lm[L_WRI], lm[R_WRI]) / shoulderW - 0.4) / 3.0)
    // Stance : shoulders high in frame = tall, dropped = crouched.
    out.bodyHeight = clamp01(1 - shoMid.y)
    // Hands above the head.
    const meanWristY = (lm[L_WRI].y + lm[R_WRI].y) / 2
    const headUnit = Math.abs(shoMid.y - lm[NOSE].y) * 2 || 0.15
    const up = clamp01((lm[NOSE].y - meanWristY) / headUnit + 0.15)
    out.handsUp = up

    // Motion energy : mean landmark displacement since the previous pose, as a
    // RATE (per second, scaled to read as it always did at 60 passes a second),
    // so it feels the same whether tracking runs per camera frame or hi-res.
    if (this.prevPose && this.prevPose.length === lm.length && this.prevPoseTs) {
      let m = 0
      for (let i = 0; i < lm.length; i++) m += Math.hypot(lm[i].x - this.prevPose[i].x, lm[i].y - this.prevPose[i].y)
      const dt = Math.max(1 / 240, (ts - this.prevPoseTs) / 1000)
      out.bodyMotion = clamp01(((m / lm.length) / dt) * 0.2)
    }
    this.prevPoseTs = ts

    // Hands-up gesture : cross a raised threshold, re-arm when lowered.
    const upThresh = 0.7 - this.sens('handsUp') * 0.15
    if (up > upThresh && this.handsUpArmed) {
      this.emit('handsUp')
      this.handsUpArmed = false
    } else if (up < upThresh * 0.6) {
      this.handsUpArmed = true
    }
    // Hold-duration poses (fire after being held holdMs).
    this.hold('holdHandsUp', up > 0.6)
    this.hold('holdArmsWide', (out.armSpan ?? 0) > 0.65)

    // ── Discrete pose gestures (rising edge + hysteresis) ──
    const lean = out.bodyLean ?? 0.5
    this.edgeHys('leanLeft', 1 - lean, 0.72 - this.sens('leanLeft') * 0.1, 0.58)
    this.edgeHys('leanRight', lean, 0.72 - this.sens('leanRight') * 0.1, 0.58)
    this.edgeHys('crouch', 1 - (out.bodyHeight ?? 0.5), 0.68 - this.sens('crouch') * 0.1, 0.55)
    // Jump : a fast upward move of the shoulder line since the previous frame.
    if (this.prevPose) this.edgeHys('jump', this.prevShoY - shoMid.y, 0.035 - this.sens('jump') * 0.015, 0.008)
    this.prevShoY = shoMid.y
    // Arms crossed : each wrist on the opposite side of the body midline from its
    // own shoulder, and the wrists close together (mirror-invariant).
    const midX = (shoMid.x + hipMid.x) / 2
    const crossed = (lm[L_WRI].x - midX) * (lm[L_SHO].x - midX) < 0 &&
      (lm[R_WRI].x - midX) * (lm[R_SHO].x - midX) < 0 &&
      dist(lm[L_WRI], lm[R_WRI]) < shoulderW * 1.4
    this.edgeHys('armsCross', crossed ? 1 : 0, 0.5, 0.5)
    // T-pose : arms spread wide at shoulder height.
    const tpose = (out.armSpan ?? 0) > 0.6 &&
      Math.abs(lm[L_WRI].y - lm[L_SHO].y) < 0.12 && Math.abs(lm[R_WRI].y - lm[R_SHO].y) < 0.12
    this.edgeHys('tPose', tpose ? 1 : 0, 0.5, 0.5)
    // Single-hand raise above the head (subject-relative L / R).
    this.edgeHys('raiseLeft', lm[NOSE].y - lm[L_WRI].y, 0.05, 0.0)
    this.edgeHys('raiseRight', lm[NOSE].y - lm[R_WRI].y, 0.05, 0.0)
  }

  // ── Face → blendshape features + head pose + face gestures ─────────────
  private deriveFace(
    lm: NormalizedLandmark[],
    blend: Array<{ categoryName: string; score: number }> | null,
    mirror: boolean,
    out: Partial<Record<BodyFeature, number>>,
    cfg: BodyControlConfig
  ): void {
    const mx = (x: number): number => (mirror ? 1 - x : x)
    // Blendshape scores are already 0..1 and named (ARKit set). Sum by name so a
    // missing shape reads 0 rather than throwing.
    const bs: Record<string, number> = {}
    if (blend) for (const c of blend) bs[c.categoryName] = c.score
    const g = (n: string): number => bs[n] ?? 0

    const blinkL = g('eyeBlinkLeft'), blinkR = g('eyeBlinkRight')
    out.faceJawOpen = clamp01(g('jawOpen'))
    out.faceSmile = clamp01((g('mouthSmileLeft') + g('mouthSmileRight')) / 2 * 1.3)
    out.faceBrowUp = clamp01((g('browInnerUp') + g('browOuterUpLeft') + g('browOuterUpRight')) / 3 * 1.4)
    out.faceBlink = clamp01((blinkL + blinkR) / 2)
    out.faceMouthPucker = clamp01(g('mouthPucker'))

    // Head pose from mesh geometry (no transform matrix needed).
    const nose = lm[F_NOSE], chin = lm[F_CHIN], fore = lm[F_FORE]
    const lc = lm[F_LCHEEK], rc = lm[F_RCHEEK], le = lm[F_LEYE], re = lm[F_REYE]
    if (nose && chin && fore && lc && rc && le && re) {
      const faceW = Math.abs(mx(rc.x) - mx(lc.x)) || 1e-3
      const faceH = Math.abs(chin.y - fore.y) || 1e-3
      out.faceHeadYaw = clamp01(0.5 + ((mx(nose.x) - (mx(lc.x) + mx(rc.x)) / 2) / faceW) * 1.8)
      const eyeMidY = (le.y + re.y) / 2
      out.faceHeadPitch = clamp01(0.5 - ((nose.y - eyeMidY) / faceH - 0.15) * 2.2)
      const dx = mx(re.x) - mx(le.x), dy = re.y - le.y
      out.faceHeadRoll = clamp01(0.5 + Math.atan2(dy, dx) / (Math.PI / 3))
    }

    // Gestures. Blendshape thresholds scaled by sensitivity. Wink handedness is
    // subject-relative (MediaPipe's eyeBlinkLeft is the person's own left eye),
    // so it stays intuitive regardless of mirror.
    const jawT = 0.55 - this.sens('mouthPop') * 0.2
    if ((out.faceJawOpen ?? 0) > jawT && this.mouthArmed) { this.emit('mouthPop'); this.mouthArmed = false }
    else if ((out.faceJawOpen ?? 0) < jawT * 0.5) this.mouthArmed = true
    const browT = 0.5 - this.sens('browRaise') * 0.2
    if ((out.faceBrowUp ?? 0) > browT && this.browArmed) { this.emit('browRaise'); this.browArmed = false }
    else if ((out.faceBrowUp ?? 0) < browT * 0.5) this.browArmed = true
    const winkHi = 0.5, winkLo = 0.25
    const wl = blinkL > winkHi && blinkR < winkLo
    const wr = blinkR > winkHi && blinkL < winkLo
    if (wl && !this.winkLDown) this.emit('winkLeft')
    if (wr && !this.winkRDown) this.emit('winkRight')
    this.winkLDown = wl
    this.winkRDown = wr
    // Hold : mouth open sustained.
    this.hold('holdMouthOpen', (out.faceJawOpen ?? 0) > 0.5)

    // ── Expression gestures (blendshape thresholds, edge + hysteresis) ──
    const sm = out.faceSmile ?? 0
    this.edgeHys('smile', sm, 0.5 - this.sens('smile') * 0.15, 0.3)
    this.edgeHys('frown', (g('mouthFrownLeft') + g('mouthFrownRight')) / 2, 0.4 - this.sens('frown') * 0.12, 0.2)
    this.edgeHys('browFurrow', (g('browDownLeft') + g('browDownRight')) / 2, 0.42 - this.sens('browFurrow') * 0.12, 0.22)
    this.edgeHys('squint', (g('eyeSquintLeft') + g('eyeSquintRight')) / 2, 0.5 - this.sens('squint') * 0.15, 0.3)
    this.edgeHys('cheekPuff', g('cheekPuff'), 0.4 - this.sens('cheekPuff') * 0.12, 0.2)
    this.edgeHys('kiss', g('mouthPucker'), 0.55 - this.sens('kiss') * 0.15, 0.3) // lips pursed
    this.edgeHys('jawLeft', g('jawLeft'), 0.4 - this.sens('jawLeft') * 0.12, 0.2)
    this.edgeHys('jawRight', g('jawRight'), 0.4 - this.sens('jawRight') * 0.12, 0.2)
    this.edgeHys('mouthLeft', g('mouthLeft'), 0.4 - this.sens('mouthLeft') * 0.12, 0.2)
    this.edgeHys('mouthRight', g('mouthRight'), 0.4 - this.sens('mouthRight') * 0.12, 0.2)
    this.edgeHys('tongueOut', g('tongueOut'), 0.3 - this.sens('tongueOut') * 0.1, 0.15)
    this.edgeHys('blinkBoth', (blinkL + blinkR) / 2, 0.55, 0.2) // both eyes (fires on hard blinks)
    // ── Head-pose gestures (from the yaw/pitch/roll features, mirror-aware) ──
    const yaw = out.faceHeadYaw ?? 0.5, pitch = out.faceHeadPitch ?? 0.5, roll = out.faceHeadRoll ?? 0.5
    this.edgeHys('headLeft', 1 - yaw, 0.72 - this.sens('headLeft') * 0.1, 0.58)
    this.edgeHys('headRight', yaw, 0.72 - this.sens('headRight') * 0.1, 0.58)
    this.edgeHys('headUp', pitch, 0.72 - this.sens('headUp') * 0.1, 0.58)
    this.edgeHys('headDown', 1 - pitch, 0.72 - this.sens('headDown') * 0.1, 0.58)
    this.edgeHys('tiltLeft', 1 - roll, 0.7 - this.sens('tiltLeft') * 0.1, 0.58)
    this.edgeHys('tiltRight', roll, 0.7 - this.sens('tiltRight') * 0.1, 0.58)
  }

  // ── Silhouette → 3×3 zone coverage (segmentation mask) ─────────────────
  // Read the pose confidence mask (0..1 person probability) into 9 zone means +
  // a whole-frame mean, sampling on a stride grid so it stays cheap. The mask is
  // owned by MediaPipe and MUST be closed after reading to free its GPU buffer.
  /** The worker's silhouette (bodyWorker.ts maskOut) into the state readMaskZones
   *  keeps on the main-thread path. */
  private applySil(sil: NonNullable<WorkerResult['sil']>): void {
    if (sil.empty || !sil.mask || !sil.w || !sil.h) {
      this.zoneCov.fill(0); this.bodyCov = 0
      if (this.silEmpty && this.silMask) return
      if (!this.silMask) { this.silMask = new Uint8Array(1); this.silW = 1; this.silH = 1 }
      this.silMask.fill(0)
      this.silVersion++
      this.silEmpty = true
      return
    }
    this.silMask = sil.mask
    this.silW = sil.w
    this.silH = sil.h
    this.silVersion++
    this.silEmpty = false
    const z = sil.zones ?? []
    for (let i = 0; i < 9; i++) this.zoneCov[i] = clamp01(z[i] ?? 0)
    this.bodyCov = clamp01(sil.cov ?? 0)
  }

  private readMaskZones(mask: MPMask | null, mirror: boolean): void {
    // Nobody in frame : an empty silhouette, not the last body frozen in place (the
    // source's trail fades it out).
    const empty = (): void => {
      this.zoneCov.fill(0); this.bodyCov = 0
      if (this.silEmpty && this.silMask) return
      if (!this.silMask) { this.silMask = new Uint8Array(1); this.silW = 1; this.silH = 1 }
      this.silMask.fill(0)
      this.silVersion++
      this.silEmpty = true
    }
    if (!mask) { empty(); return }
    let arr: Float32Array | null = null
    const w = mask.width, h = mask.height
    try { arr = mask.getAsFloat32Array() } catch { arr = null }
    try { mask.close() } catch { /* already freed */ }
    if (!arr || !w || !h) { empty(); return }
    // Keep a half-size 8-bit copy for the Silhouette source (the compositor
    // uploads it : MediaPipe's own GPU mask lives in another GL context).
    const hw = w >> 1, hh = h >> 1
    if (!this.silMask || this.silW !== hw || this.silH !== hh) {
      this.silMask = new Uint8Array(hw * hh)
      this.silW = hw
      this.silH = hh
    }
    for (let y = 0; y < hh; y++) {
      const src = 2 * y * w, dst = y * hw
      for (let x = 0; x < hw; x++) {
        const v = arr[src + 2 * x]
        this.silMask[dst + x] = v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0
      }
    }
    this.silVersion++
    this.silEmpty = false
    const sums = [0, 0, 0, 0, 0, 0, 0, 0, 0]
    const counts = [0, 0, 0, 0, 0, 0, 0, 0, 0]
    let total = 0, n = 0
    const stepX = Math.max(1, Math.floor(w / 96))
    const stepY = Math.max(1, Math.floor(h / 96))
    for (let y = 0; y < h; y += stepY) {
      const row = y * 3 < h ? 0 : y * 3 < h * 2 ? 1 : 2
      const base = y * w
      for (let x = 0; x < w; x += stepX) {
        let col = x * 3 < w ? 0 : x * 3 < w * 2 ? 1 : 2
        if (mirror) col = 2 - col
        const v = arr[base + x]
        const zi = row * 3 + col
        sums[zi] += v; counts[zi]++
        total += v; n++
      }
    }
    for (let i = 0; i < 9; i++) this.zoneCov[i] = counts[i] ? clamp01(sums[i] / counts[i]) : 0
    this.bodyCov = n ? clamp01(total / n) : 0
  }

  private static ZONE_FEATURES: BodyFeature[] = ['zoneTL', 'zoneTC', 'zoneTR', 'zoneML', 'zoneMC', 'zoneMR', 'zoneBL', 'zoneBC', 'zoneBR']
  private static ZONE_GESTURES: BodyGesture[] = ['coverTL', 'coverTC', 'coverTR', 'coverML', 'coverMC', 'coverMR', 'coverBL', 'coverBC', 'coverBR']
  private deriveSilhouette(out: Partial<Record<BodyFeature, number>>, cfg: BodyControlConfig): void {
    for (let i = 0; i < 9; i++) out[BodyTracker.ZONE_FEATURES[i]] = this.zoneCov[i]
    out.bodyCover = this.bodyCov
    // Occlusion onsets : the body's shadow covers a zone past a threshold, re-arm
    // when it clears. sensitivity lowers the trigger threshold (per-zone override).
    for (let i = 0; i < 9; i++) {
      const gz = BodyTracker.ZONE_GESTURES[i]
      this.edgeHys(gz, this.zoneCov[i], 0.45 - this.sens(gz) * 0.15, 0.2)
    }
  }

  /** Effective sensitivity for one gesture : its per-gesture override (set from a
   *  single-gesture rule's slider on the Body page), else the global slider. */
  private sens(g: BodyGesture): number {
    return this.cfg?.gestureSensitivity?.[g] ?? this.cfg?.sensitivity ?? 0.5
  }

  /** Fire an enter / leave gesture when a channel's presence flips and holds the
   *  new state for ~250ms (so a one-frame detection dropout can't false-trigger). */
  private presenceEdge(ch: 'body' | 'hands' | 'face', now: number, cur: boolean, enterG: BodyGesture, leaveG: BodyGesture): void {
    const st = this.presState[ch]
    if (cur !== st.cand) { st.cand = cur; st.since = now }
    else if (cur !== st.on && now - st.since >= 250) { st.on = cur; this.emit(cur ? enterG : leaveG) }
  }

  private emit(g: BodyGesture): void {
    const now = performance.now()
    if (now - (this.cooldown[g] ?? 0) < 350) return // debounce : no retrigger bursts
    this.cooldown[g] = now
    bodyBus.fireGesture(g)
  }

  /** Rising-edge trigger with hysteresis : fire once when `value` crosses `hi`,
   *  re-arm when it drops below `lo`. Powers the many threshold gestures. */
  private edgeHys(g: BodyGesture, value: number, hi: number, lo: number): void {
    if (value > hi) { if (this.armed[g] !== false) { this.emit(g); this.armed[g] = false } }
    else if (value < lo) this.armed[g] = true
  }

  /** Sustained-pose trigger : fire `g` once after its condition has been true for
   *  the configured hold time, then re-arm when the condition drops. */
  private hold(g: BodyGesture, active: boolean): void {
    if (active) {
      const since = this.holdSince[g]
      if (since == null) { this.holdSince[g] = performance.now(); return }
      const holdMs = this.cfg?.holdMs ?? 1200
      if (!this.holdFired[g] && performance.now() - since >= holdMs) {
        this.holdFired[g] = true
        this.emit(g)
      }
    } else {
      this.holdSince[g] = undefined
      this.holdFired[g] = false
    }
  }
}

export const bodyTracker = new BodyTracker()

// Dev only : a hot update re-runs this module and makes a new tracker ; the
// previous one kept its camera and its tracking loop running beside the new one
// (two trackers on one camera : lag, and the camera driver's "Failed to reserve
// output capture buffer"). The new tracker stops the old one. Compiled out of a
// real build.
if (import.meta.hot) {
  const g = globalThis as { __opsiaBodyTracker?: BodyTracker }
  g.__opsiaBodyTracker?.dispose()
  g.__opsiaBodyTracker = bodyTracker
}
