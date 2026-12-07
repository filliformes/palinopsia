// OutputPage : a full-screen "Output / Mapping" page that takes over the UI
// (opened from the toolbar). It carries a LIVE keystone editor (a mirror of the
// composite with draggable corner handles, so you warp and watch it move), the
// alignment grid, projector/2nd-display output, and the NDI / Spout / Syphon senders.

import { Blink } from './Blink'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject
} from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { AutostartStatus, DisplayInfo, KioskLaunchConfig, ModTarget, PerfStats, RecordingFolderInfo } from '@shared/types'
import { modTargetKey, useStore } from '../store'
import { AssignRow } from './AutoControls'
import { registerLiveOverlay } from './liveOverlay'
import { numberBoxCh, numberBoxChars } from './numberBox'
import { showToast } from './Toast'
import { currentFps, formatHz } from '../perf'
import { DomeRoutes, ndiDotClass, ndiLine, useNdiTrouble } from './OutputRoutes'
import { captureScreenshot, outputRecorder, recordingFormats, encoderAccepts, DXV_MAX_EDGE, type RecordingFormat } from '../recorder'
import { idleStatus } from '../idleReturn'
import { MidiLearnOverlay } from './MidiLearnOverlay'
import { DomeViewer, domeSeatChanged, takeDomeSeat, useDomeSeat } from './DomeViewer'
import { domeCam, DOME_EYES, type DomePosture } from '../engine/domeView'
import { DOME_RES, defaultDomeConfig, domeRoom, type DomeConfig, type DomeMode, type DomeModField } from '@shared/dome'
import { OUT_EDGES, type OutXformField } from '@shared/outXform'
import { GpuSandboxToggle } from './GpuSandboxToggle'
import { NDI_FPS, NDI_MAX_EDGE, NDI_REDIST_URL, NDI_LINUX_SDK_URL, type NdiConfig, type NdiInstallProgress } from '@shared/ndi'

const CORNER_LABELS = ['TL', 'TR', 'BR', 'BL']

export function OutputPage({
  canvasRef,
  inWindow = false
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>
  /** Drawn in its own window (PageWindow.tsx), not over the instrument. */
  inWindow?: boolean
}): JSX.Element {
  const setOutputPageOpen = useStore((s) => s.setOutputPageOpen)
  const setOutputPageWindow = useStore((s) => s.setOutputPageWindow)
  // Fulldome : the master mapping + the dome viewer (its head is a module of its
  // own, engine/domeView.ts, so looking around never re-renders the page).
  const dome = useStore((s) => s.dome)
  const setDome = useStore((s) => s.setDome)
  const setDomeSim = useStore((s) => s.setDomeSim)
  const domeView = useStore((s) => s.domeView)
  const setDomeView = useStore((s) => s.setDomeView)
  const domeViewWindow = useStore((s) => s.domeViewWindow)
  const setDomeViewWindow = useStore((s) => s.setDomeViewWindow)
  const [domeExpanded, setDomeExpanded] = useState(false)
  // Pages that open over this one (in the app) : the viewer rests under them.
  const domeCovered = useStore(
    (s) => !inWindow && (s.lightsPageOpen || (s.sonifyPageOpen && !s.sonifyPageWindow) || s.worldPageOpen || s.sourceEditorOpen || (s.sequencePageOpen && !s.sequencePageWindow) || (s.bodyPageOpen && !s.bodyPageWindow) || s.resolumePageOpen)
  )

  const warpEnabled = useStore((s) => s.warpEnabled)
  const warpGrid = useStore((s) => s.warpGrid)
  const corners = useStore(useShallow((s) => s.warpCorners))
  const setWarpEnabled = useStore((s) => s.setWarpEnabled)
  const setWarpGrid = useStore((s) => s.setWarpGrid)
  const warpFeather = useStore((s) => s.warpFeather)
  const setWarpFeather = useStore((s) => s.setWarpFeather)
  const outSharp = useStore((s) => s.outSharp)
  const setOutSharp = useStore((s) => s.setOutSharp)
  const setWarpCorner = useStore((s) => s.setWarpCorner)
  const resetWarp = useStore((s) => s.resetWarp)
  const warpInSession = useStore((s) => s.warpInSession)
  const setWarpInSession = useStore((s) => s.setWarpInSession)

  const outputActive = useStore((s) => s.outputActive)
  const setOutputActive = useStore((s) => s.setOutputActive)
  const ndiActive = useStore((s) => s.ndiActive)
  const shareActive = useStore((s) => s.shareActive)
  const setShareActive = useStore((s) => s.setShareActive)
  const complexLive = useStore((s) => s.complexLive)
  const lightsOn = useStore((s) => s.lightRig.on && s.lightRig.fixtures.length > 0 && s.lightRig.outputs.some((o) => o.enabled))
  // Installation mode : a persisted "enable on next restart" launch config (main
  // owns kiosk.json). Load it once; toggling writes it back.
  const sessionPath = useStore((s) => s.sessionPath)
  const sessionName = useStore((s) => s.name)
  const [kioskLaunch, setKioskLaunch] = useState<KioskLaunchConfig & { enabled: boolean }>({
    enabled: false
  })
  const [autostart, setAutostartState] = useState<AutostartStatus>({ on: false, supported: true })
  useEffect(() => {
    window.api
      .kioskGetLaunch()
      .then((k) => setKioskLaunch({ ...k, enabled: !!k.enabled }))
      .catch(() => {})
    window.api.kioskAutostart().then(setAutostartState).catch(() => {})
  }, [])
  const saveKiosk = (partial: Partial<typeof kioskLaunch>): void => {
    const next = { ...kioskLaunch, ...partial }
    // The display's name too, to find it again if its id changes after a reboot.
    if ('display' in partial) {
      const d = displays.find((x) => x.id === next.display)
      next.displayLabel = d?.label
      next.displayWasPrimary = d ? d.isPrimary : undefined
    }
    setKioskLaunch(next)
    window.api
      .kioskSetLaunch(next)
      .then(() => window.api.kioskAutostart().then(setAutostartState))
      .catch(() => {})
  }
  const hiveOutActive = useStore((s) => s.hiveOutActive)
  const setHiveOutActive = useStore((s) => s.setHiveOutActive)
  const hiveOutPort = useStore((s) => s.hiveOutPort)
  const setHiveOutPort = useStore((s) => s.setHiveOutPort)
  // HIVE port : a controlled text field with a LOCAL draft so unrelated
  // re-renders (the 250 ms recording tick, a saved-flash) can't snap the field
  // back to the stored port mid-edit. Commit the parsed, in-range value on blur /
  // Enter; resync the draft from the store while the field isn't being edited.
  const [hivePortDraft, setHivePortDraft] = useState(String(hiveOutPort))
  const hivePortEditing = useRef(false)
  useEffect(() => {
    if (!hivePortEditing.current) setHivePortDraft(String(hiveOutPort))
  }, [hiveOutPort])
  const commitHivePort = (): void => {
    const n = Number(hivePortDraft)
    if (Number.isFinite(n) && n >= 1 && n <= 65535) setHiveOutPort(Math.round(n))
    else setHivePortDraft(String(hiveOutPort)) // out of range → revert to stored
  }
  const renderScale = useStore((s) => s.renderScale)
  const setRenderScale = useStore((s) => s.setRenderScale)
  const compW = useStore((s) => s.compW)
  const compH = useStore((s) => s.compH)
  const setCompSize = useStore((s) => s.setCompSize)
  // Resizable inspector width (persisted). A drag handle on its left edge; the
  // panel clips horizontally (overflow-x-hidden) so nothing ever spawns a
  // horizontal scrollbar : widen it instead.
  const [inspW, setInspW] = useState(() => {
    const v = Number(localStorage.getItem('opsia.outInspectorW'))
    return Number.isFinite(v) && v >= 240 && v <= 560 ? v : 300
  })
  const dragW = useRef<{ x: number; w: number } | null>(null)
  const strobeSafe = useStore((s) => s.strobeSafe)
  const setStrobeSafe = useStore((s) => s.setStrobeSafe)
  // Composition-size draft fields : editing them must NOT rebuild the engine on
  // every keystroke, so they're local and commit on apply / Enter / blur.
  const [draftW, setDraftW] = useState(String(compW))
  const [draftH, setDraftH] = useState(String(compH))
  useEffect(() => { setDraftW(String(compW)); setDraftH(String(compH)) }, [compW, compH])
  const applyCompSize = (): void => {
    const w = Number(draftW), h = Number(draftH)
    if (Number.isFinite(w) && Number.isFinite(h)) setCompSize(w, h)
  }
  const resW = Math.round(compW * renderScale)
  const resH = Math.round(compH * renderScale)
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
  const arDiv = gcd(compW, compH) || 1
  const aspectLabel = `${compW / arDiv}:${compH / arDiv}`

  const [displays, setDisplays] = useState<DisplayInfo[]>([])
  const [displayId, setDisplayId] = useState<number | null>(null)
  const [spanSel, setSpanSel] = useState<number[]>([])

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const padRef = useRef<HTMLDivElement | null>(null)
  const dragging = useRef<number | null>(null)

  // ── Recording + screenshot ──────────────────────────────────────────
  // The chosen format lives in the store (machine-local, the MIDI record toggle
  // uses it too). Encoder formats go through the hardware video encoder, which
  // refuses big frames (3840×2160 max on Windows : the 4096² dome master is too
  // big) : asked up front, those formats show greyed out at such a size, and a
  // take in one of them records as DXV3 instead, which takes any size.
  const [formats, setFormats] = useState<RecordingFormat[]>([])
  useEffect(() => { void recordingFormats().then(setFormats) }, [])
  const recordPrefs = useStore((s) => s.recordPrefs)
  const setRecordPrefs = useStore((s) => s.setRecordPrefs)
  const canvasW = dome.enabled ? dome.res : Math.round(compW * renderScale)
  const canvasH = dome.enabled ? dome.res : Math.round(compH * renderScale)
  const [encoderOk, setEncoderOk] = useState<boolean | null>(null)
  useEffect(() => {
    let live = true
    setEncoderOk(null)
    void encoderAccepts(canvasW, canvasH).then((ok) => { if (live) setEncoderOk(ok) })
    return () => { live = false }
  }, [canvasW, canvasH])
  const available = (f: RecordingFormat): boolean => f.kind === 'realtime' || encoderOk !== false
  const chosen = formats.find((f) => f.id === recordPrefs.format) ?? formats.find((f) => f.id === 'mp4-h264') ?? formats[0]
  const formatId = chosen && available(chosen) ? chosen.id : formats.some((f) => f.id === 'dxv3') ? 'dxv3' : ''
  const fellBack = !!chosen && formatId !== chosen.id
  // Where takes, screenshots and Assemble exports go (main owns the setting).
  const [recFolder, setRecFolder] = useState<RecordingFolderInfo | null>(null)
  useEffect(() => { void window.api.recordingFolder().then(setRecFolder).catch(() => {}) }, [])
  const chooseRecFolder = async (): Promise<void> => {
    const f = await window.api.recordingChooseFolder()
    setRecFolder(f)
    if (f.error) showToast(f.error, 'warn', 6000)
  }
  const resetRecFolder = async (): Promise<void> => setRecFolder(await window.api.recordingResetFolder())
  // The folder's last two parts : enough to recognise it, the rest is in the tooltip.
  const shortFolder = (p: string): string => {
    const parts = p.split(/[\\/]/).filter(Boolean)
    return parts.length > 2 ? `…${p.includes('\\') ? '\\' : '/'}${parts.slice(-2).join(p.includes('\\') ? '\\' : '/')}` : p
  }
  const recSize = formatId === 'dxv3'
    ? (() => { const k = Math.min(1, DXV_MAX_EDGE / Math.max(canvasW, canvasH)); return { w: Math.round(canvasW * k), h: Math.round(canvasH * k) } })()
    : { w: canvasW, h: canvasH }
  // The GLOBAL recorder : the take survives leaving this page (tweak live in
  // the main view; the top-bar REC pill shows and stops it).
  const recording = useStore((s) => s.recording)
  const recordingSince = useStore((s) => s.recordingSince)
  const [recElapsed, setRecElapsed] = useState(0) // seconds
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const savedTimer = useRef<number | null>(null)

  // Tick the recording timer while active (elapsed from the global start).
  useEffect(() => {
    if (!recording) return
    setRecElapsed((performance.now() - recordingSince) / 1000)
    const id = window.setInterval(() => setRecElapsed((performance.now() - recordingSince) / 1000), 250)
    return () => window.clearInterval(id)
  }, [recording, recordingSince])

  // Clear a pending "saved" flash on unmount so it can't fire on a dead component.
  useEffect(() => () => { if (savedTimer.current) window.clearTimeout(savedTimer.current) }, [])

  const flashSaved = (path: string | null, kind: string): void => {
    if (!path) return
    const name = path.split(/[\\/]/).pop() ?? path
    setSavedMsg(`${kind}: ${name}`)
    if (savedTimer.current) window.clearTimeout(savedTimer.current)
    savedTimer.current = window.setTimeout(() => setSavedMsg((m) => (m?.endsWith(name) ? null : m)), 4000)
  }

  const toggleRecord = async (): Promise<void> => {
    if (outputRecorder.active) {
      const path = await outputRecorder.stop()
      flashSaved(path, 'saved')
    } else {
      const canvas = canvasRef.current
      if (!canvas || !formatId) return
      const ok = await outputRecorder.start(canvas, formatId)
      if (!ok) {
        showToast(`Recording could not start${outputRecorder.lastError ? ` : ${outputRecorder.lastError}` : ''}`, 'warn', 7000)
      }
    }
  }

  const takeScreenshot = async (): Promise<void> => {
    const canvas = canvasRef.current
    if (!canvas) return
    flashSaved(await captureScreenshot(canvas), 'screenshot')
  }

  // Live mirror of the composite into the editor via canvas.captureStream. Not in
  // dome mode : capturing a 4K master cost ~40 fps; the dome viewer takes the
  // canvas itself, card to card (DomeSim.tsx).
  useEffect(() => {
    const canvas = canvasRef.current
    const video = videoRef.current
    if (!canvas || !video || dome.enabled) return
    let stream: MediaStream | null = null
    try {
      stream = canvas.captureStream(30)
      video.srcObject = stream
      void video.play().catch(() => {})
    } catch {
      /* captureStream unsupported : the editor still works without the preview */
    }
    return () => {
      stream?.getTracks().forEach((t) => t.stop())
      if (video) video.srcObject = null
    }
  }, [canvasRef, dome.enabled])

  // Re-enumerable : plug in a projector after opening the page and hit ⟳ rescan.
  const refreshDisplays = useCallback((): void => {
    window.api
      .outputDisplays()
      .then((ds) => {
        setDisplays(ds)
        const target = ds.find((d) => !d.isPrimary) ?? ds[0]
        setDisplayId((cur) => cur ?? target?.id ?? null)
      })
      .catch(() => setDisplays([]))
  }, [])
  useEffect(() => refreshDisplays(), [refreshDisplays])

  const posFromEvent = (e: ReactPointerEvent): [number, number] => {
    const el = padRef.current
    if (!el) return [0, 0]
    const r = el.getBoundingClientRect()
    return [
      Math.max(-0.5, Math.min(1.5, (e.clientX - r.left) / r.width)),
      Math.max(-0.5, Math.min(1.5, (e.clientY - r.top) / r.height))
    ]
  }

  const openOutput = async (windowed: boolean): Promise<void> => {
    if (displayId == null) return
    await window.api.outputOpen(displayId, windowed)
    setOutputActive(true)
  }
  const openSpan = async (): Promise<void> => {
    const ids = spanSel.length > 0 ? spanSel : displays.map((d) => d.id)
    if (ids.length === 0) return
    await window.api.outputOpenSpan(ids)
    setOutputActive(true)
  }
  const closeOutput = async (): Promise<void> => {
    await window.api.outputClose()
    setOutputActive(false)
  }
  // Spout (Windows) / Syphon (macOS) : the platform's texture-sharing sender.
  const shareKind = window.api.platform === 'win32' ? 'Spout' : window.api.platform === 'darwin' ? 'Syphon' : null
  const toggleShare = async (): Promise<void> => {
    const next = !shareActive
    const r = await window.api.shareSet(next)
    const ok = r.ok
    setShareActive(next && ok, { local: r.local, topDown: r.topDown })
    if (next && !ok) {
      showToast(
        `${shareKind} could not start : this build of Palinopsia has no ${shareKind} sender (native/${shareKind?.toLowerCase()} was not built)`,
        'warn',
        0 // sticky : a build problem shouldn't vanish on a timer
      )
    }
  }

  const btn = (on: boolean): string =>
    `rounded border px-3 py-1 font-mono text-[11px] transition-colors ${
      on
        ? 'border-accent bg-accent/15 text-accent'
        : 'border-border bg-panel3/70 text-muted hover:bg-panel3 hover:text-text'
    }`
  const pts = [0, 1, 2, 3].map((i) => `${corners[i * 2] * 100},${corners[i * 2 + 1] * 100}`).join(' ')

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-bg">
      {/* Header */}
      <header className="flex items-center gap-4 border-b border-border bg-panel px-4 py-2">
        <span className="font-mono text-[13px] font-semibold uppercase tracking-[0.2em]">
          Output · Mapping
        </span>
        {/* Lights : the DMX fixtures mapped on the picture (also T). Lit while
            they send. From the Output page's own window it opens in the app's. */}
        <button
          onClick={() => useStore.getState().setLightsPageOpen(true)}
          className={`rounded border px-3 py-1 font-mono text-[11px] font-semibold tracking-[0.15em] transition-colors ${
            lightsOn ? 'border-accent/60 bg-accent/15 text-accent' : 'border-border text-muted hover:text-accent'
          }`}
          title={`Lights : DMX fixtures (LED bars, spots, matrices) placed on the picture, with shows, light scenes and a console (T). Lit while they send.${inWindow ? ' It opens in the app window.' : ''}`}
        >
          {lightsOn ? '◉ LIGHTS' : 'LIGHTS'}
        </button>
        {/* Complex Output : several screens (also Shift+O), in a window of its own.
            Lit while its screens are on. */}
        <button
          onClick={() => useStore.getState().setComplexPageOpen(true)}
          className={`rounded border px-3 py-1 font-mono text-[11px] font-semibold tracking-[0.15em] transition-colors ${
            complexLive ? 'border-accent/60 bg-accent/15 text-accent' : 'border-border text-muted hover:text-accent'
          }`}
          title="Complex Output : several screens at once, with slices of the picture mapped, warped, masked and blended (Shift+O). Opens in its own window. Lit while its screens are on."
        >
          {complexLive ? '◉ COMPLEX OUTPUT' : 'COMPLEX OUTPUT'}
        </button>
        <div className="flex-1" />
        {/* In its own window (from the Output button's right-click menu) : back
            in over the instrument. */}
        {inWindow && (
          <button
            onClick={() => setOutputPageWindow(false)}
            className="rounded border border-border px-3 py-1 font-mono text-[11px] text-muted hover:text-accent"
            title="Put the Output page back over the instrument"
          >
            ⇲ back into the app
          </button>
        )}
        <button
          onClick={() => setOutputPageOpen(false)}
          className="rounded border border-border px-3 py-1 font-mono text-[11px] text-muted hover:text-accent"
        >
          {inWindow ? 'close' : '← back to instrument'}
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Live keystone editor + the resource HUD pinned beneath it */}
        <div className="flex min-w-0 flex-1 flex-col bg-black/40">
         <div className="flex min-h-0 flex-1 items-center justify-center p-6">
          <div
            ref={padRef}
            className={`relative w-full select-none rounded border border-border bg-black ${
              dome.enabled && !domeViewWindow && domeView === 'master' ? 'aspect-square max-w-3xl' : 'aspect-video max-w-5xl'
            }`}
            style={{ touchAction: 'none' }}
            onPointerMove={(e) => {
              if (dragging.current === null) return
              if (!warpEnabled) setWarpEnabled(true)
              const [x, y] = posFromEvent(e)
              setWarpCorner(dragging.current, x, y)
            }}
            onPointerUp={() => {
              dragging.current = null
            }}
            onPointerCancel={() => {
              dragging.current = null
            }}
          >
            {/* The mirror : the canvas stream. In dome mode the viewer shows the master
                instead; it stays mounted (just invisible) behind it. */}
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={`h-full w-full bg-black object-contain ${dome.enabled ? 'hidden' : ''}`}
            />
            {dome.enabled && !domeViewWindow && (
              <DomeViewer expanded={domeExpanded} setExpanded={setDomeExpanded} covered={domeCovered} />
            )}
            {dome.enabled && domeViewWindow && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 font-mono text-[11px] text-muted">
                The dome viewer is in its own window
                <button onClick={() => setDomeViewWindow(false)} className={btn(false)}>⇲ back here</button>
              </div>
            )}
            {/* Recording indicator : top-right, pulsing red dot + elapsed. */}
            {recording && (
              <div className="pointer-events-none absolute right-2 top-2 flex items-center gap-1.5 rounded bg-black/55 px-2 py-1 font-mono text-[11px] text-danger">
                <span className="h-2 w-2 animate-pulse rounded-full bg-danger" />
                REC {fmtClock(recElapsed)}
              </div>
            )}
            {savedMsg && (
              <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded bg-black/60 px-2 py-1 font-mono text-[10px] text-accent">
                {savedMsg}
              </div>
            )}
            {!dome.enabled && (<>
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <polygon
                points={pts}
                className="fill-none stroke-accent"
                strokeWidth={0.4}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {[0, 1, 2, 3].map((i) => (
              <button
                key={i}
                onPointerDown={(e) => {
                  dragging.current = i
                  ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
                }}
                onDoubleClick={() => {
                  const id = [
                    [0, 0],
                    [1, 0],
                    [1, 1],
                    [0, 1]
                  ][i]
                  setWarpCorner(i, id[0], id[1])
                }}
                className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 cursor-move rounded-full border-2 border-bg bg-accent"
                style={{ left: `${corners[i * 2] * 100}%`, top: `${corners[i * 2 + 1] * 100}%` }}
                title={`${CORNER_LABELS[i]} : drag to keystone · double-click to reset`}
              />
            ))}
            </>)}
          </div>
         </div>
         {/* Resource HUD : one line, spaced across, just under the output. */}
         <ResourceHud />
        </div>

        {/* Drag handle : resize the inspector. */}
        <div
          onPointerDown={(e) => {
            dragW.current = { x: e.clientX, w: inspW }
            ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!dragW.current) return
            setInspW(Math.max(240, Math.min(560, dragW.current.w + (dragW.current.x - e.clientX))))
          }}
          onPointerUp={() => {
            if (dragW.current) localStorage.setItem('opsia.outInspectorW', String(inspW))
            dragW.current = null
          }}
          className="w-1.5 shrink-0 cursor-col-resize bg-border/50 transition-colors hover:bg-accent/50"
          title="Drag to resize"
        />
        {/* Controls */}
        <aside
          style={{ width: inspW }}
          className="flex shrink-0 flex-col gap-2 overflow-y-auto overflow-x-hidden border-l border-border bg-panel p-2"
        >
          <Section
            title="Composition size"
            info="The composition's native pixel size and aspect : the whole engine renders at this shape (not just a crop). Widen it to span several projectors (e.g. 7680×2160 = two 4K projectors side by side). It is machine-local, not saved in the session, so a show file stays resolution-independent. Changing it rebuilds the engine (a brief flicker). Render scale below is a quality multiplier on top."
          >
            <div className="flex flex-wrap gap-1.5">
              {[
                ['1080p', 1920, 1080],
                ['1440p', 2560, 1440],
                ['4K UHD', 3840, 2160],
                ['2×1 · 3840×1080', 3840, 1080],
                ['3×1 · 5760×1080', 5760, 1080],
                ['2×1 · 7680×2160', 7680, 2160],
                ['dome 2048²', 2048, 2048],
                ['dome 2880²', 2880, 2880]
              ].map(([lbl, w, h]) => (
                <button
                  key={lbl as string}
                  onClick={() => setCompSize(w as number, h as number)}
                  className={btn(compW === w && compH === h)}
                  title={`${w}×${h}`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number" min={320} max={15360} step={1} value={draftW}
                onChange={(e) => setDraftW(e.target.value)}
                onBlur={applyCompSize}
                onKeyDown={(e) => { if (e.key === 'Enter') applyCompSize() }}
                className="input box-content text-right text-[11px] tabular-nums"
                style={{ width: numberBoxCh(numberBoxChars(320, 15360, true)) }}
                title="Composition width in pixels"
              />
              <span className="font-mono text-[11px] text-muted">×</span>
              <input
                type="number" min={240} max={8640} step={1} value={draftH}
                onChange={(e) => setDraftH(e.target.value)}
                onBlur={applyCompSize}
                onKeyDown={(e) => { if (e.key === 'Enter') applyCompSize() }}
                className="input box-content text-right text-[11px] tabular-nums"
                style={{ width: numberBoxCh(numberBoxChars(240, 8640, true)) }}
                title="Composition height in pixels"
              />
              <button onClick={applyCompSize} className={btn(false)} title="Apply the custom size (rebuilds the engine)">apply</button>
              <span className="ml-auto font-mono text-[10px] text-muted">{aspectLabel}</span>
            </div>
          </Section>

          <Section title="Render scale" info="A quality multiplier on the composition size : below 1× the engine renders coarser and upscales (a genuine lo-fi look, lighter on the GPU); above 1× it supersamples (heavier). The readout is the actual render resolution. Changing it rebuilds the engine.">

            <div className="flex items-center gap-2">
              <input
                type="range"
                min={0.1}
                max={2}
                step={0.05}
                value={renderScale}
                onChange={(e) => setRenderScale(Number(e.target.value))}
                onDoubleClick={() => setRenderScale(1)}
                className="min-w-0 flex-1 accent-accent"
                title={`Render resolution ${resW}×${resH} : the whole engine renders here, then scales to the display`}
              />
              <span className="w-24 shrink-0 text-right font-mono text-[11px] text-muted">
                {resW}×{resH}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                ['½ (lo-fi)', 0.5],
                ['¾', 0.75],
                ['1×', 1],
                ['1⅓×', 1.3333],
                ['2×', 2]
              ].map(([lbl, v]) => (
                <button
                  key={lbl as string}
                  onClick={() => setRenderScale(v as number)}
                  className={btn(Math.abs(renderScale - (v as number)) < 0.02)}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setOutSharp(!outSharp)}
                className={btn(outSharp)}
                title="The projector window enlarges the rendered frame through a sharper (cubic) filter instead of a bilinear blend : below 1× edges, grain and dust stay crisp on the projector. Only the enlargement changes, never the rendered frame or a recording; it costs next to nothing. Clamped, so a hard edge never rings"
              >
                sharp enlargement {outSharp ? 'on' : 'off'}
              </button>
            </div>
          </Section>

          <Section title="Mapping" info="Drag the corners over the live preview to keystone the image onto a projector. Turn grid on to align, off for the show. (Off in dome mode : a domemaster is mapped by the dome's own server.)">

            {dome.enabled && (
              <div className="mb-1.5 font-mono text-[10px] text-muted">
                off while the dome is on : warp and grid wait for a flat output (the dome has its own grid, in Fulldome)
              </div>
            )}
            <div className={`flex flex-wrap gap-1.5 ${dome.enabled ? 'opacity-40' : ''}`}>
              <button onClick={() => setWarpEnabled(!warpEnabled)} className={btn(warpEnabled)}>
                warp {warpEnabled ? 'on' : 'off'}
              </button>
              <button onClick={() => setWarpGrid(!warpGrid)} className={btn(warpGrid)}>
                grid
              </button>
              <button
                onClick={resetWarp}
                className="rounded border border-border px-3 py-1 font-mono text-[11px] text-muted hover:text-accent"
              >
                reset
              </button>
              <button
                onClick={() => setWarpInSession(!warpInSession)}
                className={btn(warpInSession)}
                title={
                  warpInSession
                    ? 'The warp is saved with the session and restored when a session that carries one is opened (one keystone per piece or per venue). Click to keep the warp to this computer.'
                    : 'The warp belongs to this computer (its projector) : sessions neither save nor change it. Click to save it with the session instead.'
                }
              >
                save with session
              </button>
            </div>
            <div className={dome.enabled ? 'opacity-40' : ''}>
              <DomeSlider
                label="feather"
                value={warpFeather}
                min={0}
                max={200}
                step={1}
                reset={0}
                unit="px"
                onChange={setWarpFeather}
                title="Softens the warped frame's edges into the black, over this many projector pixels. At 0 the edges are crisp, and still anti-aliased : a keystoned side no longer steps"
              />
            </div>
          </Section>

          <OutXformSection btn={btn} />

          <DomeSection dome={dome} setDome={setDome} setDomeSim={setDomeSim} btn={btn} view={domeView} setView={setDomeView} shareKind={shareKind} />

          <Section title="Fullscreen output">
            <div className="flex items-center gap-1">
              <select
                className="input select-compact min-w-0 flex-1 text-[11px]"
                value={displayId ?? ''}
                onChange={(e) => setDisplayId(Number(e.target.value))}
                disabled={outputActive}
              >
                {displays.length === 0 && <option value="">no displays</option>}
                {displays.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label} · {d.width}×{d.height}
                    {d.isPrimary ? ' (primary)' : ''}
                  </option>
                ))}
              </select>
              <button
                onClick={refreshDisplays}
                className="shrink-0 rounded border border-border px-1.5 py-0.5 font-mono text-[11px] text-muted hover:text-accent"
                title="Rescan for connected displays"
              >
                ⟳
              </button>
            </div>
            {outputActive ? (
              <button
                onClick={closeOutput}
                className="w-full rounded border border-danger/60 bg-danger/15 px-3 py-1 font-mono text-[11px] text-danger hover:bg-danger/25"
              >
                close output
              </button>
            ) : (
              <div className="flex gap-1.5">
                <button
                  onClick={() => openOutput(false)}
                  disabled={displayId == null}
                  className="flex-1 rounded border border-accent bg-accent/15 px-2 py-1 font-mono text-[11px] text-accent hover:bg-accent/25 disabled:opacity-40"
                  title="Borderless fullscreen on the chosen display (projector)"
                >
                  fullscreen ▶
                </button>
                <button
                  onClick={() => openOutput(true)}
                  disabled={displayId == null}
                  className="flex-1 rounded border border-accent bg-accent/15 px-2 py-1 font-mono text-[11px] text-accent hover:bg-accent/25 disabled:opacity-40"
                  title="A normal 1280×720 window : easy to Window-Capture in OBS"
                >
                  window ▶
                </button>
              </div>
            )}
            {!outputActive && displays.length >= 2 && (
              <div className="mt-1 flex flex-col gap-1 rounded border border-border/60 bg-panel3/30 p-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[9px] uppercase tracking-wide text-muted">span projectors</span>
                  <InfoDot text="One borderless window across several adjacent displays (each projector a separate monitor). Pick the displays to span, or span all. Set the composition size to the total pixels, e.g. two 4K projectors side by side → 7680×2160. Per-projector keystone / edge-blend is a later phase; this shows one wide composition across the row." />
                </div>
                <div className="flex flex-wrap gap-1">
                  {displays.map((d) => {
                    const on = spanSel.includes(d.id)
                    return (
                      <button
                        key={d.id}
                        onClick={() => setSpanSel((s) => (on ? s.filter((x) => x !== d.id) : [...s, d.id]))}
                        className={btn(on)}
                        title={`${d.width}×${d.height}${d.isPrimary ? ' · primary' : ''}`}
                      >
                        {d.label}
                      </button>
                    )
                  })}
                </div>
                <button
                  onClick={() => void openSpan()}
                  className="w-full rounded border border-accent bg-accent/15 px-2 py-1 font-mono text-[11px] text-accent hover:bg-accent/25"
                  title="Open one borderless output window across the selected displays (or all if none picked)"
                >
                  span {spanSel.length > 0 ? `${spanSel.length} display${spanSel.length > 1 ? 's' : ''}` : 'all displays'} ▶
                </button>
              </div>
            )}
          </Section>

          <Section title="Record" info="Clips + screenshots land in the Recorded folder next to the app, or wherever you point location… (remembered on this computer; if that folder can't be reached, takes go to Recorded). DXV3 (Resolume's codec) is compressed on the graphics card and written as it goes : any size (the 4096² dome included; bigger is scaled to 4096), constant frame rate, plays smoothly in Resolume with no conversion, with the Sonify sound as a PCM track when Sonify plays. The other formats are captured as a high-bitrate hardware H.264 master, then ffmpeg delivers the chosen one (ProRes / FFV1 / uncompressed included) : the hardware encoder takes up to 3840×2160, so they're grayed out above that. DXV3 records the clean picture (before keystone); the others record what the preview shows.">

            <select
              className="input select-compact w-full text-[11px]"
              value={formatId}
              onChange={(e) => setRecordPrefs({ format: e.target.value })}
              disabled={recording || formats.length === 0}
              title="Recording format"
            >
              {formats.length === 0 && <option value="">no encoder available</option>}
              {formats.map((f) => (
                <option key={f.id} value={f.id} disabled={!available(f)}>
                  {f.label}{available(f) ? '' : ` · not at ${canvasW}×${canvasH}`}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-muted">
              <span className="min-w-0 flex-1 truncate" title="The size and rate this take will record at">
                {recSize.w}×{recSize.h}
                {formatId === 'dxv3' ? ` · ${recordPrefs.fps} fps constant` : ' · up to 60 fps'}
              </span>
              {formatId === 'dxv3' && [30, 60].map((f) => (
                <button
                  key={f}
                  onClick={() => setRecordPrefs({ fps: f as 30 | 60 })}
                  disabled={recording}
                  className={`${btn(recordPrefs.fps === f)} !px-2 !py-0.5`}
                  title={`Record DXV3 at ${f} frames per second`}
                >
                  {f}
                </button>
              ))}
            </div>
            {fellBack && (
              <div className="font-mono text-[10px] text-yellow-300">
                {chosen!.label.split(' · ')[0]} can't record {canvasW}×{canvasH} here : this take records DXV3.
              </div>
            )}
            <div className="flex gap-1.5">
              <span className="relative flex flex-1">
                <MidiLearnOverlay id="fire:record" />
                <button
                  onClick={() => void toggleRecord()}
                  disabled={formats.length === 0}
                  className={`flex-1 rounded border px-2 py-1 font-mono text-[11px] transition-colors disabled:opacity-40 ${
                    recording
                      ? 'border-danger bg-danger/20 text-danger hover:bg-danger/30'
                      : 'border-accent bg-accent/15 text-accent hover:bg-accent/25'
                  }`}
                  title={recording ? 'Stop recording' : 'Record the output composition to the Recorded folder'}
                >
                  {recording ? '■ stop' : '● rec'}
                </button>
              </span>
              <button
                onClick={() => void takeScreenshot()}
                className="flex-1 rounded border border-border px-2 py-1 font-mono text-[11px] text-muted hover:text-accent"
                title="Save a PNG of the output at its current resolution, into the recording folder"
              >
                screenshot
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="shrink-0 font-mono text-[10px] text-muted">into</span>
              <button
                onClick={() => void window.api.recordingOpenFolder()}
                className="min-w-0 flex-1 truncate text-left font-mono text-[10px] text-text hover:text-accent"
                title={recFolder ? `${recFolder.path}\n(click to open it)` : ''}
              >
                {recFolder ? shortFolder(recFolder.path) : '…'}
              </button>
              <button
                onClick={() => void chooseRecFolder()}
                disabled={recording}
                className={`${btn(!!recFolder?.chosen)} !px-2 !py-0.5`}
                title="Choose where recordings, screenshots and Assemble exports go (remembered on this computer)"
              >
                location…
              </button>
              {recFolder?.chosen && (
                <button
                  onClick={() => void resetRecFolder()}
                  disabled={recording}
                  className="relative flex h-5 w-5 shrink-0 items-center justify-center rounded border border-muted/40 bg-panel3 font-mono text-[11px] leading-none text-muted transition-colors hover:border-accent/60 hover:text-accent disabled:opacity-40"
                  title={`Back to the default folder (${recFolder.defaultPath})`}
                >
                  ↺
                  <Blink />
                </button>
              )}
            </div>
            {recFolder && !recFolder.available && (
              <div className="font-mono text-[10px] text-yellow-300">
                {recFolder.chosen} can't be reached (an unplugged drive?) : takes go to the default folder.
              </div>
            )}
          </Section>

          <Section
            title="Spout / Syphon"
            info="Shares the output with another app on this same computer (a VJ, mapping or streaming app, OBS…) through the graphics card : no network, no delay. Spout on Windows, Syphon on macOS, both built into Palinopsia : nothing to install. Receivers list a source named Palinopsia. To another computer, use NDI."
            defaultCollapsed={!shareActive}
          >
            {shareKind ? (
              <div className="flex gap-1.5">
                <button onClick={() => void toggleShare()} className={`flex-1 ${btn(shareActive)}`}>
                  {shareKind} {shareActive ? 'on' : 'off'}
                </button>
              </div>
            ) : (
              <p className="font-mono text-[10px] leading-snug text-muted">
                Spout and Syphon exist on Windows and macOS only. Here, share the output with NDI.
              </p>
            )}
          </Section>

          <NdiSection btn={btn} defaultCollapsed={!ndiActive} />

          <Section
            title="HIVE (open network output)"
            info="HEVC over TCP, advertised on the LAN via mDNS: the open NDI alternative. Receive in OBS (HIVE plugin) or any HIVE client. Experimental: needs a hardware HEVC encoder."
            defaultCollapsed={!hiveOutActive}
          >

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setHiveOutActive(!hiveOutActive)}
                className={`flex-1 ${btn(hiveOutActive)}`}
              >
                HIVE {hiveOutActive ? 'on' : 'off'}
              </button>
              <label className="flex items-center gap-1 text-[11px] text-muted">
                port
                <input
                  type="number"
                  value={hivePortDraft}
                  disabled={hiveOutActive}
                  onFocus={() => { hivePortEditing.current = true }}
                  onChange={(e) => setHivePortDraft(e.target.value)}
                  onBlur={() => { hivePortEditing.current = false; commitHivePort() }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur()
                  }}
                  className="box-content rounded bg-panel px-1 py-0.5 text-right font-mono text-[11px] text-fg disabled:opacity-50"
                  style={{ width: numberBoxCh(numberBoxChars(1, 65535, true)) }}
                />
              </label>
            </div>
          </Section>

          <Section title="Flash safety" defaultCollapsed info="A safety net on the final image, after the common flash-safety guidance (no more than three flashes a second). It measures brightness in linear light, plus saturated red, over regions of the frame, and counts each region's flashes over the last second. A region that flashes faster than the limit (Shutter, Superimposition, Frame-Weave, film blanks, strobe-paced cuts…) is held to a gentle pulse until it stops; cuts, motion and everything else pass untouched. Mild is on by default; left there, it tightens to strong while the Fulldome output is on (a flash fills the whole view on a dome) and goes back to mild after. It lowers the risk; it can't promise that no harmful flash ever gets through.">

            <div className="flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={strobeSafe}
                onChange={(e) => setStrobeSafe(Number(e.target.value))}
                onDoubleClick={() => setStrobeSafe(0.35)}
                className="min-w-0 flex-1 accent-accent"
                title="Photosensitive-safety limiter : counts flashes per second and holds only the regions that strobe. Higher = fewer flashes pass before it holds, and a gentler pulse once it does. Applies to the preview AND every output."
              />
              <span className="w-24 shrink-0 text-right font-mono text-[11px] text-muted">
                {strobeSafe < 0.02 ? 'off' : `${Math.round(strobeSafe * 100)}%`}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                ['off', 0],
                ['mild', 0.35],
                ['strong', 0.7],
                ['max', 1]
              ].map(([lbl, v]) => (
                <button
                  key={lbl as string}
                  onClick={() => setStrobeSafe(v as number)}
                  className={btn(Math.abs(strobeSafe - (v as number)) < 0.02)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </Section>

          <Section
            title="Installation mode"
            info="Boot straight into a session, fullscreen on the chosen display (which covers the operator UI on a single screen), for unattended installs. It looks after itself : the screen never sleeps, a crash or a frozen picture reloads (the app relaunches after repeated failures), the output comes back if it closes and follows its projector when displays change, no dialog ever waits, and every problem goes to the log file. The projector mapping (keystone) is machine-local, so it is applied automatically. Exit a running install by holding Esc or O on the output for 1.5 s, or Ctrl+Shift+O anywhere. Takes effect on the NEXT app launch."
            defaultCollapsed={!kioskLaunch.enabled}
          >
            <button
              onClick={() =>
                saveKiosk({
                  enabled: !kioskLaunch.enabled,
                  // Capture the current session + display when arming.
                  sessionPath: kioskLaunch.enabled ? kioskLaunch.sessionPath : sessionPath ?? undefined,
                  display: kioskLaunch.display ?? displayId ?? undefined
                })
              }
              className={`w-full ${btn(kioskLaunch.enabled)}`}
            >
              {kioskLaunch.enabled ? 'ON at next restart' : 'Enable on next restart'}
            </button>
            {kioskLaunch.enabled && (
              <button
                onClick={() => {
                  window.api.kioskSetAutostart(!autostart.on).then(setAutostartState).catch(() => {})
                }}
                disabled={!autostart.supported}
                className={`w-full ${btn(autostart.on)} disabled:opacity-40`}
                title={
                  autostart.why ??
                  'Starts the installation when the computer starts (after a power cut too), and again if it ever quits by crashing. Turning Installation mode off removes it.'
                }
              >
                {autostart.on ? 'Starts with the computer' : 'Start with the computer'}
              </button>
            )}
            {kioskLaunch.enabled && !autostart.supported && autostart.why && (
              <p className="font-mono text-[10px] leading-snug text-muted">{autostart.why}</p>
            )}
            <label className="flex items-center justify-between gap-2 text-[11px] text-muted">
              session
              <span
                className="min-w-0 truncate font-mono text-text"
                title={kioskLaunch.sessionPath ?? sessionPath ?? 'no session saved'}
              >
                {kioskLaunch.sessionPath
                  ? kioskLaunch.sessionPath.split(/[\\/]/).pop()
                  : sessionPath
                    ? sessionName || 'current'
                    : 'save the session first'}
              </span>
            </label>
            <label className="flex items-center gap-2 text-[11px] text-muted">
              display
              <select
                value={kioskLaunch.display ?? ''}
                onChange={(e) => saveKiosk({ display: e.target.value === '' ? undefined : Number(e.target.value) })}
                className="input select-compact min-w-0 flex-1 text-[11px]"
              >
                <option value="">primary</option>
                {displays.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                    {d.isPrimary ? ' (primary)' : ''}
                  </option>
                ))}
              </select>
            </label>
            {kioskLaunch.enabled && (
              <button
                onClick={() => saveKiosk({ sessionPath: sessionPath ?? undefined })}
                disabled={!sessionPath}
                className="rounded border border-border bg-panel3/70 px-2 py-0.5 font-mono text-[10px] text-muted hover:text-accent disabled:opacity-40"
                title="Point Installation mode at the currently-open session file"
              >
                use current session ({sessionName || 'unsaved'})
              </button>
            )}
            <GpuSandboxToggle installation />
            <p className="mt-1 font-mono text-[10px] leading-snug text-muted">
              To exit a running install : hold{' '}
              <span className="text-text">Esc</span> or <span className="text-text">O</span> on the
              output for 1.5 s, or press <span className="text-text">Ctrl+Shift+O</span> anywhere.
              That returns to the operator UI, it does not disarm this toggle.
            </p>
            <IdleReturnBox />
          </Section>
        </aside>
      </div>
    </div>
  )
}

// Idle return (idleReturn.ts) : nobody seen for N minutes brings back a scene,
// or the session as saved. Saved with the session, off by default; it reads the
// Body tracker when it runs and never starts the camera.
function IdleReturnBox(): JSX.Element {
  const ir = useStore((s) => s.idleReturn)
  const set = useStore((s) => s.setIdleReturn)
  const scenes = useStore((s) => s.scenes)
  const hasFile = useStore((s) => !!s.sessionPath)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!ir?.on) return
    const t = window.setInterval(() => tick((n) => n + 1), 1000)
    return () => window.clearInterval(t)
  }, [ir?.on])
  const on = !!ir?.on
  const st = idleStatus()
  const btn = (lit: boolean): string =>
    `rounded border px-3 py-1 font-mono text-[11px] transition-colors ${lit ? 'border-accent bg-accent/15 text-accent' : 'border-border bg-panel3/70 text-muted hover:bg-panel3 hover:text-text'}`
  const fmt = (ms: number): string => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`
  return (
    <div className="mt-1 flex flex-col gap-1 border-t border-border/40 pt-1.5">
      <div className="flex items-center gap-2">
        <button
          onClick={() => set({ on: !on })}
          className={`${btn(on)} flex-1`}
          title="Idle return : when the Body tracker has seen nobody (no body, hands or face; the Room tracker : no person) for the minutes set, a chosen scene comes back, or the session as its file holds it (unsaved changes go to a recovery copy first), so the piece opens fresh for the next visitor. It reads the tracker only while it runs (Body page) : it never starts the camera. Saved with the session. Off : long drift stays."
        >
          {on ? 'Idle return ON' : 'Idle return'}
        </button>
        <InfoDot text="Needs the Body page's tracking on (a camera you started). The age clock modulator (waves : age) counts the hours of the show; set its IDLE to start it again on each return." />
      </div>
      {on && ir && (
        <>
          <label className="flex items-center gap-2 text-[11px] text-muted">
            after
            <input
              type="number"
              min={0.5}
              max={240}
              step={0.5}
              value={ir.minutes}
              onChange={(e) => set({ minutes: Number(e.target.value) })}
              className="input w-16 text-[11px]"
              title="Minutes with nobody seen (0.5 to 240)"
            />
            min with nobody
          </label>
          <label className="flex items-center gap-2 text-[11px] text-muted">
            back to
            <select
              value={ir.to === 'session' ? '__session' : ir.sceneId}
              onChange={(e) => (e.target.value === '__session' ? set({ to: 'session' }) : set({ to: 'scene', sceneId: e.target.value }))}
              className="input select-compact min-w-0 flex-1 text-[11px]"
            >
              <option value="">{scenes.length ? `the first scene (${scenes[0].name})` : 'the first scene (none yet)'}</option>
              {scenes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
              <option value="__session" disabled={!hasFile}>
                the session as saved{hasFile ? '' : ' (save it first)'}
              </option>
            </select>
          </label>
          <p className="font-mono text-[10px] leading-snug text-muted">
            {!st.tracking ? 'Tracking off (Body page) : the clock waits.' : st.fired ? 'Returned : waits for someone to come.' : `Nobody seen for ${fmt(st.idleMs)} of ${fmt(ir.minutes * 60000)}.`}
          </p>
        </>
      )}
    </div>
  )
}

// A small "i" that reveals its explanation on hover (native title : never clips,
// never forces the inspector to scroll horizontally). Replaces the inline
// paragraphs that used to bulk up the panel.
function InfoDot({ text }: { text: string }): JSX.Element {
  return (
    <span
      title={text}
      className="flex h-3.5 w-3.5 shrink-0 cursor-help items-center justify-center rounded-full border border-border font-mono text-[8px] text-muted hover:border-accent hover:text-accent"
    >
      i
    </span>
  )
}

// A text field that commits on blur / Enter (so typing a name or an IP doesn't
// restart the NDI sender on every keystroke).
function CommitField({ value, onCommit, placeholder, title, mono }: {
  value: string; onCommit: (v: string) => void; placeholder?: string; title?: string; mono?: boolean
}): JSX.Element {
  const [draft, setDraft] = useState(value)
  const editing = useRef(false)
  useEffect(() => { if (!editing.current) setDraft(value) }, [value])
  return (
    <input
      className={`input min-w-0 flex-1 text-[11px] ${mono ? 'font-mono' : ''}`}
      value={draft}
      placeholder={placeholder}
      title={title}
      onFocus={() => { editing.current = true }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => { editing.current = false; if (draft !== value) onCommit(draft) }}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur() }}
    />
  )
}

// NDI : the network video link (the SAT's fulldome path : the artist's machine
// sends, their mapping server receives). Built in : the sender calls the NDI
// runtime directly (bundled with the app, or found on the machine).
function NdiSection({ btn, defaultCollapsed }: { btn: (on: boolean) => string; defaultCollapsed: boolean }): JSX.Element {
  const ndi = useStore((s) => s.ndi)
  const setNdi = useStore((s) => s.setNdi)
  const st = useStore((s) => s.ndiStatus)
  const set = (p: Partial<NdiConfig>): void => setNdi(p)
  const domeOn = useStore((s) => s.dome.enabled)
  const trouble = useNdiTrouble(ndi, st)
  const dot = ndiDotClass(ndi, st, trouble)
  const label = (fps: number): string => (Number.isInteger(fps) ? String(fps) : fps.toFixed(2))
  return (
    <Section
      title="NDI"
      defaultCollapsed={defaultCollapsed}
      info="NDI sends the output over the network to any NDI receiver : a mapping / media server (the SAT's fulldome servers take it live), a VJ app, OBS… It sends the CLEAN picture (before keystone), or the domemaster when the dome is on. It keeps its full rate when this window is minimized or covered. NDI stays on across restarts."
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <button onClick={() => set({ enabled: !ndi.enabled })} className={btn(ndi.enabled)}>
          NDI {ndi.enabled ? 'on' : 'off'}
        </button>
        <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
        <span
          className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted"
          title={st.message || (st.state === 'live' ? `${st.connections} NDI connection${st.connections === 1 ? '' : 's'} (a receiver often opens more than one)` : st.source)}
        >
          {ndiLine(ndi, st)}
        </span>
        {ndi.enabled && st.program && <span className="rounded bg-red-600 px-1.5 font-mono text-[9px] font-semibold text-white" title="Tally : a receiver has this source on program (on air)">ON AIR</span>}
        {ndi.enabled && !st.program && st.preview && <span className="rounded bg-green-700 px-1.5 font-mono text-[9px] font-semibold text-white" title="Tally : a receiver has this source on preview">PREVIEW</span>}
      </div>
      {ndi.enabled && st.state === 'live' && (
        <div className="font-mono text-[10px] text-text" title="The name receivers see on the network">
          ▸ {st.source}
        </div>
      )}
      {ndi.enabled && st.state === 'live' && (
        <div
          className="font-mono text-[10px] text-muted"
          title={`The last second. Captured : frames taken from the picture. Skipped : not taken, the graphics card had not finished the earlier ones. Late : taken, then dropped because NDI was still busy. Repeated : the last frame sent again, nothing new for half a second. ${st.path === 'slow' ? `Slow path : ${st.pathNote || 'no WebGPU'}` : 'Taken on the graphics card, off the window'} · NDI took up to ${st.sendMs} ms to accept a frame`}
        >
          captured {Math.round(st.captured)} · skipped {st.skipped} · late {st.dropped}{st.resent ? ` · repeated ${st.resent}` : ''}{st.latencyMs && st.path === 'gpu' ? ` · ${st.latencyMs} ms` : ''}{st.path === 'slow' ? ' · slow path' : ''}
        </div>
      )}
      {domeOn && ndi.enabled && (
        <div className="font-mono text-[10px] text-muted">
          Carries the domemaster. The fullscreen output is not needed for it.
        </div>
      )}
      {ndi.enabled && st.state === 'no-runtime' && <NdiRuntimeInstall />}
      {trouble && <div className="font-mono text-[10px] leading-snug text-yellow-400">{trouble}</div>}
      <label className="flex items-center gap-2" title="The source name. Receivers see it as MACHINE (name).">
        <span className="w-14 shrink-0 font-mono text-[10px] text-muted">name</span>
        <CommitField value={ndi.name} onCommit={(v) => set({ name: v })} placeholder="Palinopsia" />
      </label>
      <div className="flex flex-wrap items-center gap-1" title="Frame rate declared to receivers and paced by the sender">
        <span className="w-14 shrink-0 font-mono text-[10px] text-muted">rate</span>
        {NDI_FPS.map((f) => (
          <button key={f} onClick={() => set({ fps: f })} className={btn(ndi.fps === f)}>{label(f)}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1" title="Longest edge of the stream. Native follows the output (a 4096² dome master stays 4096²); NDI is capped at 4096.">
        <span className="w-14 shrink-0 font-mono text-[10px] text-muted">size</span>
        {[0, 4096, 3840, 2048, 1920, 1280].map((m) => (
          <button key={m} onClick={() => set({ maxSize: m })} className={btn(ndi.maxSize === m)}>
            {m === 0 ? `native (≤${NDI_MAX_EDGE})` : m}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <span className="w-14 shrink-0 font-mono text-[10px] text-muted">format</span>
        <button onClick={() => set({ format: 'uyvy' })} className={btn(ndi.format === 'uyvy')} title="4:2:2 YUV, NDI's own format : half the bytes, converted on the GPU (recommended)">UYVY</button>
        <button onClick={() => set({ format: 'rgbx' })} className={btn(ndi.format === 'rgbx')} title="Full 8-bit RGB : twice the bytes; NDI converts it itself">RGB</button>
      </div>
      <details className="rounded border border-border/60 bg-panel/40 px-1.5 py-1">
        <summary className="cursor-pointer font-mono text-[10px] text-muted">network (Discovery Server, network card, groups)</summary>
        <div className="mt-1.5 flex flex-col gap-1.5">
          <label className="flex items-center gap-2" title="NDI Discovery Server address(es), ip[:port], comma separated. Leave empty to use normal network discovery (mDNS). Venues with a dedicated NDI network often run one.">
            <span className="w-20 shrink-0 font-mono text-[10px] text-muted">discovery</span>
            <CommitField value={ndi.discovery} onCommit={(v) => set({ discovery: v })} placeholder="e.g. 10.10.30.2" mono />
          </label>
          <label className="flex items-center gap-2" title="Only send NDI through these local IP addresses (your network card on the venue's NDI network). Empty = all cards.">
            <span className="w-20 shrink-0 font-mono text-[10px] text-muted">network card</span>
            <CommitField value={ndi.adapter} onCommit={(v) => set({ adapter: v })} placeholder="this machine's IP on the NDI network" mono />
          </label>
          <label className="flex items-center gap-2" title="Extra IPs to announce the source to, for receivers on another subnet (comma separated).">
            <span className="w-20 shrink-0 font-mono text-[10px] text-muted">extra IPs</span>
            <CommitField value={ndi.extraIps} onCommit={(v) => set({ extraIps: v })} placeholder="receiver IPs on other subnets" mono />
          </label>
          <label className="flex items-center gap-2" title="NDI groups (comma separated). Empty = Public, what receivers see by default.">
            <span className="w-20 shrink-0 font-mono text-[10px] text-muted">groups</span>
            <CommitField value={ndi.groups} onCommit={(v) => set({ groups: v })} placeholder="Public" mono />
          </label>
          <span className="font-mono text-[9px] text-muted">These apply to Palinopsia's sender only (the machine's NDI settings are untouched). Changing them restarts the sender.</span>
        </div>
      </details>
      {st.runtime && (
        <div className="break-all font-mono text-[9px] leading-snug text-muted" title="The NDI library in use">
          runtime · NDI {st.version || '?'} · {st.runtime}
        </div>
      )}
      <div className="font-mono text-[9px] text-muted">
        NDI® is a registered trademark of Vizrt NDI AB ·{' '}
        <a href="https://ndi.video" target="_blank" rel="noreferrer" className="underline">ndi.video</a>
      </div>
    </Section>
  )
}

// A computer with no NDI at all : one click fetches NDI's official runtime
// installer (downloaded and signature-checked in main) and opens it. Nothing to
// switch afterwards : the sender keeps looking, and goes live on its own the
// moment the install finishes.
function NdiRuntimeInstall(): JSX.Element {
  const [p, setP] = useState<NdiInstallProgress | null>(null)
  useEffect(() => window.api.onNdiInstallProgress(setP), [])
  const platform = window.api.platform
  const redist = NDI_REDIST_URL[platform]
  const mb = (n = 0): string => (n / 1048576).toFixed(1)
  const install = (): void => {
    setP({ phase: 'download', received: 0, total: 0 })
    void window.api.ndiInstallRuntime().then((r) => { if (!r.ok) setP({ phase: 'error', message: r.message }) })
  }
  const box = 'flex flex-col gap-1.5 rounded border border-yellow-500/40 bg-yellow-500/10 p-1.5 font-mono text-[10px] leading-snug text-yellow-200'
  const link = (href: string, label: string): JSX.Element => (
    <a href={href} target="_blank" rel="noreferrer" className="underline">{label}</a>
  )
  if (!redist) {
    return (
      <div className={box}>
        <span>No NDI on this computer. Install libndi from the NDI SDK for Linux : NDI starts here by itself as soon as it is found.</span>
        {link(NDI_LINUX_SDK_URL, 'NDI SDK for Linux (ndi.video)')}
      </div>
    )
  }
  const phase = p?.phase
  return (
    <div className={box}>
      {!p && (
        <>
          <span>No NDI on this computer yet. Palinopsia can fetch NDI's free runtime (about 10 MB, from ndi.video) and open its installer. NDI starts here by itself once it is installed.</span>
          <button onClick={install} className="rounded border border-yellow-500/60 bg-yellow-500/15 px-2 py-1 text-[11px] text-yellow-100 hover:bg-yellow-500/25">
            install NDI runtime
          </button>
        </>
      )}
      {phase === 'download' && (
        <>
          <span>downloading NDI's runtime… {p!.total ? `${mb(p!.received)} / ${mb(p!.total)} MB` : `${mb(p!.received)} MB`}</span>
          <div className="h-1 overflow-hidden rounded bg-yellow-500/20">
            <div className="h-full bg-yellow-400 transition-[width]" style={{ width: `${p!.total ? Math.round((100 * (p!.received ?? 0)) / p!.total) : 5}%` }} />
          </div>
        </>
      )}
      {phase === 'verify' && <span>checking the installer's signature…</span>}
      {phase === 'open' && <span>opening NDI's installer…</span>}
      {phase === 'waiting' && (
        <span>Finish NDI's installer (it may ask for permission first). NDI starts here by itself as soon as it is installed.</span>
      )}
      {phase === 'error' && (
        <>
          <span className="text-red-300">{p!.message || 'the install did not go through'}</span>
          <button onClick={install} className="rounded border border-yellow-500/60 bg-yellow-500/15 px-2 py-1 text-[11px] text-yellow-100 hover:bg-yellow-500/25">
            try again
          </button>
        </>
      )}
      <span className="text-yellow-200/70">or {link(redist, 'download NDI yourself')} · also works : NDI Tools, or any app that ships NDI</span>
    </div>
  )
}

// One dome (or output-transform) slider. With `mod` (or `outx`) it also takes
// modulation, like a layer's controls : an M button opens the assign row
// (modulators and Meta knobs; right-click clears), and while bound the thumb
// follows the live value.
type DomeModProps = { mod?: DomeModField; outx?: OutXformField; openMod?: string | null; setOpenMod?: (f: string | null) => void }
function DomeSlider({ label, value, min, max, step, onChange, reset, unit = '', title, mod, outx, openMod, setOpenMod }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; reset?: number; unit?: string; title?: string
} & DomeModProps): JSX.Element {
  const modMatrix = useStore((s) => s.composition.modMatrix)
  const metaKnobs = useStore((s) => s.composition.metaKnobs)
  const target: ModTarget | null = mod ? { kind: 'dome', field: mod } : outx ? { kind: 'outx', field: outx } : null
  const slot = mod ?? outx
  const key = target ? modTargetKey(target) : ''
  const bound = target ? modMatrix.filter((a) => modTargetKey(a.target) === key) : []
  const onMeta = target ? metaKnobs.some((k) => k.destinations.some((d) => modTargetKey(d) === key)) : false
  const inputRef = useRef<HTMLInputElement | null>(null)
  useEffect(() => {
    const el = inputRef.current
    if (!key || !el || (!bound.length && !onMeta)) return
    return registerLiveOverlay({ el, key, format: (x) => String(x) })
  }, [key, bound.length, onMeta])
  const open = !!slot && openMod === slot
  // Modulated reads like every other modulated control : accent2 on the thumb and
  // the readout (a modulator row or a Meta knob aimed at it).
  const modulated = bound.length > 0 || onMeta
  return (
    <>
      <div className="flex items-center gap-2" title={title}>
        <span className="w-16 shrink-0 font-mono text-[10px] text-muted">{label}</span>
        <input
          ref={inputRef}
          type="range" min={min} max={max} step={step} value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          onDoubleClick={() => reset !== undefined && onChange(reset)}
          className={`min-w-0 flex-1 ${modulated ? 'accent-accent2' : 'accent-accent'}`}
        />
        <span className={`w-12 shrink-0 text-right font-mono text-[10px] ${modulated ? 'text-accent2' : 'text-text'}`}>{Math.round(value * 100) / 100}{unit}</span>
        {slot && (
          <button
            onClick={() => setOpenMod?.(open ? null : slot)}
            onContextMenu={(e) => {
              e.preventDefault()
              const st = useStore.getState()
              st.composition.modMatrix.filter((a) => modTargetKey(a.target) === key).forEach((a) => st.removeAssignment(a.id))
              st.composition.metaKnobs.forEach((k, i) => {
                if (k.destinations.some((d) => modTargetKey(d) === key)) st.toggleMetaDest(i, target!)
              })
            }}
            className={`shrink-0 rounded px-1 font-mono text-[9px] leading-4 transition-colors ${
              modulated
                ? 'bg-accent/20 text-accent ring-1 ring-accent'
                : open
                  ? 'bg-accent2/25 text-accent2 ring-1 ring-accent2'
                  : 'bg-panel3/60 text-muted hover:text-text'
            }`}
            title={`Modulate the ${label} : a modulator or a Macro knob moves it. Right-click clears its modulation.`}
          >
            M{bound.length ? bound.map((b) => b.mod + 1).join('·') : ''}
          </button>
        )}
      </div>
      {open && target && (
        <div className="pb-0.5">
          <AssignRow target={target} bound={bound} />
        </div>
      )}
    </>
  )
}

// Output transform : the whole finished frame moved as one picture on the flat
// output (the fulldome has its own mapping). Saved with the session; every slider
// takes a modulator or a Meta knob, and OSC and dataflou reach them all.
function OutXformSection({ btn }: { btn: (on: boolean) => string }): JSX.Element {
  const ox = useStore((s) => s.outXform)
  const setOx = useStore((s) => s.setOutXform)
  const reset = useStore((s) => s.resetOutXform)
  const domeOn = useStore((s) => s.dome.enabled)
  const [openMod, setOpenMod] = useState<string | null>(null)
  const mp = (f: OutXformField): DomeModProps => ({ outx: f, openMod, setOpenMod })
  return (
    <Section
      title="Output transform"
      defaultCollapsed
      actions={
        <button
          onClick={reset}
          className="relative flex h-5 w-5 shrink-0 items-center justify-center rounded border border-muted/40 bg-panel3 font-mono text-[11px] leading-none text-muted transition-colors hover:border-accent/60 hover:text-accent"
          title="Back to the frame as it is : no offset, scale 1, no rotation or spin, no feather, no flips"
        >
          ↺
          <Blink />
        </button>
      }
      info="Moves the whole finished frame as one picture, after everything (the Finalizer and its shape, the crossfade, the flash limiter) : slide it, scale it, turn it, keep it spinning, soften its edges, flip it. The preview, the projector, NDI, Spout, recording and stills all show it; the keystone warp still comes after. Saved with the session. While the fulldome is on, its own mapping moves the frame instead."
    >
      {domeOn && (
        <p className="font-mono text-[10px] text-muted">The fulldome is on : its own mapping moves the frame. These wait for the flat output.</p>
      )}
      <div className={`flex flex-col gap-1 ${domeOn ? 'pointer-events-none opacity-40' : ''}`}>
        <DomeSlider label="offset x" value={ox.offsetX} min={-1} max={1} step={0.005} reset={0} onChange={(v) => setOx({ offsetX: v })} title="Slide the frame sideways (1 = a whole frame width to the right)" {...mp('offsetX')} />
        <DomeSlider label="offset y" value={ox.offsetY} min={-1} max={1} step={0.005} reset={0} onChange={(v) => setOx({ offsetY: v })} title="Slide the frame up or down (1 = a whole frame height up)" {...mp('offsetY')} />
        <DomeSlider label="scale" value={ox.scale} min={0} max={2} step={0.005} reset={1} onChange={(v) => setOx({ scale: v })} title="1 = the frame as it is; below, it shrinks into the edge fill; above, it zooms in (up to 2)" {...mp('scale')} />
        <DomeSlider label="rotate" value={ox.rotate} min={-180} max={180} step={0.5} unit="°" reset={0} onChange={(v) => setOx({ rotate: v })} title="Turn the frame around its center" {...mp('rotate')} />
        <DomeSlider label="spin" value={ox.spin} min={-360} max={360} step={0.5} unit="°/s" reset={0} onChange={(v) => setOx({ spin: v })} title="Keep turning, degrees per second (changing it changes the speed from here on : the frame never jumps; ↺ brings it back upright)" {...mp('spin')} />
        <DomeSlider label="feather" value={ox.feather} min={0} max={0.2} step={0.005} reset={0} onChange={(v) => setOx({ feather: v })} title="Softens the frame's edges into the black (black edge only)" {...mp('feather')} />
        <DomeSlider label="slide" value={ox.slide} min={0} max={10} step={0.05} unit="s" reset={0} onChange={(v) => setOx({ slide: v })} title="The time a move takes to arrive : offset, scale, rotate and spin travel to a new value instead of jumping (from the sliders, a modulator, MIDI or OSC). 0 = at once" {...mp('slide')} />
        <DomeSlider label="glide" value={ox.glide} min={0} max={1} step={0.01} reset={0} onChange={(v) => setOx({ glide: v })} title="How a move lands : 0 slows softly into the mark, 1 springs past it and settles back (needs a slide)" {...mp('glide')} />
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button onClick={() => setOx({ flipX: !ox.flipX })} className={btn(ox.flipX)} title="Mirror the frame left to right">flip x</button>
          <button onClick={() => setOx({ flipY: !ox.flipY })} className={btn(ox.flipY)} title="Turn the frame upside down (mirror top to bottom)">flip y</button>
          <span className="ml-2 font-mono text-[10px] text-muted">edge</span>
          {OUT_EDGES.map((e) => (
            <button
              key={e}
              onClick={() => setOx({ edge: e })}
              className={btn(ox.edge === e)}
              title={
                e === 'black'
                  ? 'Black where the frame no longer reaches (feather softens into it)'
                  : e === 'repeat'
                    ? 'The frame repeats as tiles where it no longer reaches'
                    : 'The frame repeats mirrored, so the tiles meet without a seam'
              }
            >
              {e}
            </button>
          ))}
        </div>
      </div>
    </Section>
  )
}

// Fulldome : master on/off + resolution + aperture, the mapping mode and its
// controls, and the simulator's view. Port of the TD FulldomeSimulator's
// DomeConfig page, plus the mapping it never had.
function DomeSection({ dome, setDome, setDomeSim, btn, view, setView, shareKind }: {
  dome: DomeConfig
  setDome: (p: Partial<DomeConfig>) => void
  setDomeSim: (p: Partial<DomeConfig['sim']>) => void
  btn: (on: boolean) => string
  view: '3d' | 'master' | 'equirect'
  setView: (v: '3d' | 'master' | 'equirect') => void
  shareKind: string | null
}): JSX.Element {
  useDomeSeat((x) => x.v) // the head's eye height, posture
  const room = domeRoom(dome)
  const setEye = (v: number): void => {
    domeCam.eye = v
    // on the floor now, at that height
    if (domeCam.best) domeCam.y = v
    domeCam.best = false
    domeCam.move = 'walk'
    domeSeatChanged()
  }
  const [openMod, setOpenMod] = useState<string | null>(null)
  const mp = (f: DomeModField): DomeModProps => ({ mod: f, openMod, setOpenMod })
  // The panorama's own controls : the whole picture in panorama mode, and the
  // dimmed surround behind the screen in screen mode.
  const wrapControls = (
    <>
      <DomeSlider label="turns" value={dome.turns} min={1} max={6} step={0.25} reset={2} onChange={(v) => setDome({ turns: v })} title="How many times the picture goes around the dome (fewer = more horizontal stretch)" {...mp('turns')} />
      <DomeSlider label="top" value={dome.top} min={0} max={90} step={1} unit="°" reset={90} onChange={(v) => setDome({ top: v })} title="Elevation the picture's top edge reaches (90° = the zenith)" {...mp('top')} />
      <DomeSlider label="bottom" value={dome.bottom} min={-25} max={80} step={1} unit="°" reset={-15} onChange={(v) => setDome({ bottom: v })} title="Elevation of the picture's bottom edge (−15° = the rim of a 210° dome)" {...mp('bottom')} />
      <div className="flex flex-wrap items-center gap-1.5">
        <button onClick={() => setDome({ mirrorSeams: !dome.mirrorSeams })} className={btn(dome.mirrorSeams)} title="Alternate copies mirror, so repeats join without a seam">mirror seams</button>
        <span className="font-mono text-[10px] text-muted">zenith</span>
        {(['fade', 'stretch', 'black'] as const).map((c) => (
          <button key={c} onClick={() => setDome({ cap: c })} className={btn(dome.cap === c)} title="What fills the dome above the picture's top edge">{c}</button>
        ))}
      </div>
    </>
  )
  const MODES: Array<[DomeMode, string, string]> = [
    ['fisheye', 'full dome', 'The whole Palinopsia frame over the whole dome : its center at the zenith, its edges all around the rim. Fill uses every pixel and leaves no black inside the dome.'],
    ['wrap', 'panorama', 'The picture wraps around the room like a panorama : its width runs around you (repeated by turns), its height climbs from the rim to the zenith. Made for 360° rooms (the Satosphère).'],
    ['screen', 'screen', 'The picture hangs on the dome as a flat virtual screen, re-projected so it reads undistorted from the center : a giant cinema screen. Surround wraps it dimly behind so the dome is never black.']
  ]
  return (
    <Section
      title="Fulldome"
      defaultCollapsed
      actions={
        <button
          onClick={() => {
            // Every dome setting and the simulator back to their defaults; the
            // dome's on/off stays as it is (that is the output, not a setting).
            setDome({ ...defaultDomeConfig(), enabled: dome.enabled })
            takeDomeSeat('best')
          }}
          className="relative flex h-5 w-5 shrink-0 items-center justify-center rounded border border-muted/40 bg-panel3 font-mono text-[11px] leading-none text-muted transition-colors hover:border-accent/60 hover:text-accent"
          title="Reset the Fulldome settings to their defaults (mapping, resolution, aperture, simulator); dome on/off is kept"
        >
          ↺
          <Blink />
        </button>
      }
      info="Renders a square domemaster (equidistant fisheye, front at the bottom, the fulldome standard) from the flat composition. The master replaces the frame everywhere : the preview, the projector window, NDI, Spout, recording and stills. The SAT Satosphère takes 210°, 4096×4096 max, live over NDI. 4K is the ceiling : a live 8K master overloads the graphics card."
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <button onClick={() => setDome({ enabled: !dome.enabled })} className={btn(dome.enabled)}>
          dome {dome.enabled ? 'on' : 'off'}
        </button>
        {DOME_RES.map((r) => (
          <button key={r} onClick={() => setDome({ res: r })} className={btn(dome.res === r)} title={`${r}×${r} master${r === 4096 ? ' (Satosphère max)' : ''}`}>
            {r === 2048 ? '2K' : '4K'}
          </button>
        ))}
        <button
          onClick={() => {
            // The SAT Satosphère's own numbers (its fulldome guide) : an equidistant
            // fisheye of 210°, 4096 × 4096 at 60 fps, live over NDI; its 93.5
            // speakers are SpatGRIS's (Space : objects). The mapping fills the dome.
            const st = useStore.getState()
            setDome({ res: 4096, aperture: 210, mode: 'fisheye', fit: 'fill' })
            // A square composition : fill spreads the frame's width and height over
            // the same diameter, so a 16:9 one drew every circle as an oval
            // stretched front to back. Only while the dome is on (now, or when it
            // goes on) : turning it off gives this computer's own size back.
            st.squareCompForDome(2048, 2048)
            st.setNdi({ fps: 60, format: 'uyvy', maxSize: 0 })
            st.setSpace({ mode: 'objects', protocol: 'spatgris', port: 18032, firstSource: 1, firstChannel: 1, pairs: true })
            showToast(`Satosphère : 4096² · 210° · full dome · a 2048² square composition ${st.dome.enabled ? 'while the dome is on' : 'once the dome is on'} (your own size comes back when it goes off) · NDI 60 fps · Sonify as objects to SpatGRIS (port 18032 : set the address of the venue audio server in Sonify → space).`, 'ok', 8000)
          }}
          className={btn(false)}
          title="Set everything the SAT Satosphère asks for : a 210° equidistant domemaster at 4096², the whole picture over the whole dome from a square 2048² composition while the dome is on (round things stay round; your own size comes back when it goes off), NDI at 60 fps, and Sonify's voices as objects for the venue's SpatGRIS (its 93 speakers and 5 subwoofers). Dome on/off and NDI on/off stay yours."
        >
          Satosphère
        </button>
      </div>
      <DomeRoutes shareKind={shareKind} />
      <DomeSlider label="aperture" value={dome.aperture} min={180} max={230} step={1} unit="°" reset={210} onChange={(v) => setDome({ aperture: v })} title="The dome's field of view : 180° a hemisphere, 210° the Satosphère (the rim 15° below the horizon)" />
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono text-[10px] text-muted">mapping</span>
        {MODES.map(([m, l, t]) => (
          <button key={m} onClick={() => setDome({ mode: m })} className={btn(dome.mode === m)} title={t}>{l}</button>
        ))}
      </div>
      {dome.mode === 'wrap' && wrapControls}
      {dome.mode === 'screen' && (
        <>
          <DomeSlider label="azimuth" value={dome.azimuth} min={-180} max={180} step={1} unit="°" reset={0} onChange={(v) => setDome({ azimuth: v })} title="Where the screen hangs around the room (0 = front)" {...mp('azimuth')} />
          <DomeSlider label="elevation" value={dome.elevation} min={-20} max={90} step={1} unit="°" reset={25} onChange={(v) => setDome({ elevation: v })} title="How high the screen's center sits" {...mp('elevation')} />
          <DomeSlider label="width" value={dome.width} min={20} max={170} step={1} unit="°" reset={100} onChange={(v) => setDome({ width: v })} title="How much of the view the screen covers, horizontally" {...mp('width')} />
          <DomeSlider label="roll" value={dome.roll} min={-180} max={180} step={1} unit="°" reset={0} onChange={(v) => setDome({ roll: v })} {...mp('roll')} />
          <DomeSlider label="surround" value={dome.surround} min={0} max={1} step={0.01} reset={0.25} onChange={(v) => setDome({ surround: v })} title="The picture wrapped dimly around the room behind the screen (0 = a black dome around it)" {...mp('surround')} />
          {/* turns / top / bottom shape that surround, not the screen : shown under
              their own heading and only while there is a surround to shape */}
          {dome.surround > 0.001 && (
            <>
              <div className="font-mono text-[10px] text-muted" title="The surround is the panorama mapping, dimmed : these shape it">behind the screen</div>
              {wrapControls}
            </>
          )}
        </>
      )}
      {dome.mode === 'fisheye' && (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] text-muted">fit</span>
            {([
              ['fill', 'fill', 'The whole frame over the whole dome : nothing cropped, no black inside the circle (the frame is curved to the circle)'],
              ['cover', 'cover', 'The frame\'s height spans the dome; its sides are cropped'],
              ['contain', 'contain', 'The whole frame inside the dome, black around it']
            ] as const).map(([f, l, t]) => (
              <button key={f} onClick={() => setDome({ fit: f })} className={btn(dome.fit === f)} title={t}>{l}</button>
            ))}
          </div>
          <DomeSlider label="scale" value={dome.scale} min={0.2} max={3} step={0.01} reset={1} onChange={(v) => setDome({ scale: v })} {...mp('scale')} />
          <DomeSlider label="offset x" value={dome.offsetX} min={-1} max={1} step={0.01} reset={0} onChange={(v) => setDome({ offsetX: v })} title={dome.fit === 'fill' ? 'Move the picture’s center sideways : the whole dome stays covered and perfectly round, the picture gathers toward one side and spreads on the other' : 'Slide the frame sideways inside the dome'} {...mp('offsetX')} />
          <DomeSlider label="offset y" value={dome.offsetY} min={-1} max={1} step={0.01} reset={0} onChange={(v) => setDome({ offsetY: v })} title={dome.fit === 'fill' ? 'Move the picture’s center up or down : the whole dome stays covered and perfectly round, the picture gathers toward one side and spreads on the other' : 'Slide the frame up or down inside the dome'} {...mp('offsetY')} />
        </>
      )}
      <DomeSlider label="rotate" value={dome.rotate} min={-180} max={180} step={1} unit="°" reset={0} onChange={(v) => setDome({ rotate: v })} title="Turn the whole mapping around the dome" {...mp('rotate')} />
      <DomeSlider label="spin" value={dome.spin} min={-360} max={360} step={0.5} unit="°/s" reset={0} onChange={(v) => setDome({ spin: v })} title="Keep turning, degrees per second (changing it changes the speed from here on : the dome never jumps)" {...mp('spin')} />
      <DomeSlider label="feather" value={dome.feather} min={0} max={0.2} step={0.005} reset={0} onChange={(v) => setDome({ feather: v })} title="Softens the edges : the picture's own (the screen's border, the panorama's top and bottom, a cropped or contained frame) and the dome's rim" {...mp('feather')} />
      <div className="flex flex-wrap items-center gap-1.5">
        <button onClick={() => setDome({ grid: !dome.grid })} className={btn(dome.grid)} title="Burn an alignment grid into the OUTPUT (10° rings, 30° spokes, the horizon in cyan, the front in red) for projector setup">grid on output</button>
        <button onClick={() => setDome({ flipX: !dome.flipX })} className={btn(dome.flipX)} title="Mirror the master (some media servers expect it)">flip</button>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
        <span className="font-mono text-[10px] text-muted">viewer</span>
        <button onClick={() => setView('3d')} className={btn(view === '3d')} title="The master on a dome of real size : walk or fly in it (the seats are on the picture)">3D dome</button>
        <button onClick={() => setView('master')} className={btn(view === 'master')} title="The square domemaster as it is sent">master</button>
        <button onClick={() => setView('equirect')} className={btn(view === 'equirect')} title="The whole dome laid out flat (equirectangular) : the azimuth across with the front in the middle, the zenith at the top, the horizon halfway down. The seam behind the audience is at the two sides.">equirect</button>
      </div>
      {view === '3d' && (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] text-muted">room</span>
            {([
              ['sat210', 'Satosphère 210°', 'The SAT Satosphère at its real size : a sphere of 9.50 m radius, its center 2.56 m over the floor, the rim 15° below the horizon, 0.10 m over the floor'],
              ['sat180', '180°', 'The same sphere stopping at its center’s height : a hemisphere whose rim is 2.56 m over the floor (a 210° master is cut there)'],
              ['free', 'free', 'A dome of your own : its radius, how high its center is, and as open as the master (aperture)']
            ] as const).map(([r, l, t]) => (
              <button key={r} onClick={() => setDomeSim({ room: r })} className={btn(dome.sim.room === r)} title={t}>{l}</button>
            ))}
          </div>
          {dome.sim.room === 'free' && (
            <>
              <DomeSlider label="radius" value={dome.sim.radius} min={2} max={30} step={0.1} unit="m" reset={9.5} onChange={(v) => setDomeSim({ radius: v })} title="The screen's radius, meters" />
              <DomeSlider label="center" value={dome.sim.center} min={0} max={20} step={0.05} unit="m" reset={2.56} onChange={(v) => setDomeSim({ center: v })} title="How high the sphere's center is over the floor, meters" />
              {room.rimY < -0.005 && <p className="font-mono text-[10px] text-danger">the rim is {(-room.rimY).toFixed(2)} m under the floor</p>}
            </>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] text-muted">eye</span>
            {(Object.keys(DOME_EYES) as DomePosture[]).map((p) => (
              <button key={p} onClick={() => setEye(DOME_EYES[p])} className={btn(!domeCam.best && Math.abs(domeCam.eye - DOME_EYES[p]) < 0.005)} title={`The eye ${DOME_EYES[p]} m over the floor`}>{p}</button>
            ))}
          </div>
          <DomeSlider label="eye height" value={domeCam.eye} min={0.1} max={2.2} step={0.05} unit="m" reset={1.65} onChange={setEye} title="The eye's height over the floor while walking, meters (the best seat and flying are free of it)" />
          <DomeSlider label="tilt" value={dome.sim.tilt} min={-30} max={30} step={1} unit="°" reset={0} onChange={(v) => setDomeSim({ tilt: v })} title="Dome tilt (the TD simulator's default is −15° for a tilted planetarium; the Satosphère is level)" />
          {dome.sim.view === 'inside' && (
            <>
              <DomeSlider label="camera" value={dome.sim.fov} min={30} max={150} step={1} unit="°" reset={100} onChange={(v) => setDomeSim({ fov: v })} title="Camera field of view" />
              <DomeSlider label="back off" value={dome.sim.back} min={0} max={3} step={0.05} reset={0} onChange={(v) => setDomeSim({ back: v })} title="Back the camera away from the seat (0) until the whole inside of the dome is in view : the wall it passes through is hidden" />
            </>
          )}
          <DomeSlider label="template" value={dome.sim.template} min={0} max={1} step={0.01} reset={0.19} onChange={(v) => setDomeSim({ template: v })} title="Alignment template over the dome (preview only)" />
          <DomeSlider label="approx wash" value={dome.sim.wash} min={0} max={0.9} step={0.01} reset={0} onChange={(v) => setDomeSim({ wash: v })} title="Approximate, preview only, off at 0 : on a real dome the light of the bright parts bounces around and lifts the blacks. This is how white the screen is (0.3 to 0.5 for a usual dome coating), worked out as a matte sphere : no projectors, no hot spots." />
          <div className="flex flex-wrap items-center gap-1.5">
            <button onClick={() => setDomeSim({ readings: !dome.sim.readings })} className={btn(dome.sim.readings)} title="The numbers over the viewer (where you are, pixels per degree where you look, how fast the picture turns around you) and the floor plan">numbers + plan</button>
            <button onClick={() => setDomeSim({ marks: !dome.sim.marks })} className={btn(dome.sim.marks)} title="Mark the seam behind the audience (magenta) and the zenith (yellow), preview only">seam + zenith</button>
            <button onClick={() => setDomeSim({ sweet: !dome.sim.sweet })} className={btn(dome.sim.sweet)} title="The sweet spot : where an audience facing front naturally looks">sweet spot</button>
          </div>
          {dome.sim.sweet && (
            <>
              <DomeSlider label="sweet w" value={dome.sim.sweetW} min={10} max={360} step={1} unit="°" reset={90} onChange={(v) => setDomeSim({ sweetW: v })} />
              <DomeSlider label="sweet low" value={dome.sim.sweetLo} min={-20} max={90} step={1} unit="°" reset={10} onChange={(v) => setDomeSim({ sweetLo: v })} />
              <DomeSlider label="sweet high" value={dome.sim.sweetHi} min={-20} max={90} step={1} unit="°" reset={55} onChange={(v) => setDomeSim({ sweetHi: v })} />
            </>
          )}
        </>
      )}
    </Section>
  )
}

// A collapsible card. Distinct from the panel (its own border + bg-panel2), an
// optional info dot, and a `defaultCollapsed` so feature sections that are off
// by default open collapsed.
function Section({
  title,
  info,
  defaultCollapsed = false,
  actions,
  children
}: {
  title: string
  info?: string
  defaultCollapsed?: boolean
  /** Small header buttons, right-aligned before the info dot (e.g. a reset). */
  actions?: ReactNode
  children: ReactNode
}): JSX.Element {
  const [collapsed, setCollapsed] = useState(defaultCollapsed)
  return (
    <div className="rounded-md border border-border bg-panel2">
      <div className="flex items-center gap-1.5 px-2 py-1.5">
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          title={collapsed ? `Expand ${title}` : `Collapse ${title}`}
        >
          <span className={`font-mono text-[9px] text-muted transition-transform ${collapsed ? '' : 'rotate-90'}`}>▶</span>
          <span className="truncate font-mono text-[9px] uppercase tracking-wide text-muted">{title}</span>
        </button>
        {actions}
        {info && <InfoDot text={info} />}
      </div>
      {!collapsed && <div className="flex min-w-0 flex-col gap-2 px-2 pb-2">{children}</div>}
    </div>
  )
}

function fmtClock(sec: number): string {
  const s = Math.floor(sec)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// Floating realtime resource monitor (top-left of the preview). Polls main for
// Palinopsia's CPU/RAM + the GPU's VRAM/util + the display's refresh rate once a
// second; reads the renderer FPS meter every rAF. Pure DOM sampling, no store
// churn.
function ResourceHud(): JSX.Element {
  const [stats, setStats] = useState<PerfStats>({
    cpu: null,
    ram: null,
    vram: null,
    gpu: null,
    hz: null
  })
  const [fps, setFps] = useState(0)
  const hudRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let alive = true
    const poll = async (): Promise<void> => {
      try {
        const s = await window.api.perfStats()
        if (alive && s) setStats(s)
      } catch {
        /* ignore */
      }
    }
    void poll()
    const id = window.setInterval(() => void poll(), 1000)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [])

  useEffect(() => {
    // On the clock of the window it is in (the Output page can have its own,
    // which keeps running while the instrument is minimized).
    const view = hudRef.current?.ownerDocument.defaultView ?? window
    let raf = 0
    let last = 0
    const tick = (t: number): void => {
      if (t - last >= 250) {
        setFps(currentFps())
        last = t
      }
      raf = view.requestAnimationFrame(tick)
    }
    raf = view.requestAnimationFrame(tick)
    return () => view.cancelAnimationFrame(raf)
  }, [])

  const pct = (v: number | null): string => (v == null ? '-' : `${Math.round(v)}%`)
  const cell = (label: string, value: string, title?: string): JSX.Element => (
    <div className={`flex items-baseline gap-1.5 ${title ? 'cursor-help' : ''}`} title={title}>
      <span className="text-[10px] uppercase tracking-wide text-muted">{label}</span>
      <span className="tabular-nums text-[14px] text-text">{value}</span>
    </div>
  )
  // The render rides the display's vsync, so the frame rate cannot exceed the
  // refresh rate. Showing the rate beside it is what makes the number readable :
  // 24 of 24 is every frame drawn, and looks nothing like 24 of 60.
  const hz = stats.hz
  const fpsValue =
    fps > 0
      ? hz != null
        ? `${Math.round(fps)} / ${formatHz(hz)} Hz`
        : String(Math.round(fps))
      : '-'
  return (
    <div ref={hudRef} className="flex shrink-0 items-center justify-center gap-6 border-t border-border bg-panel/60 py-2 font-mono">
      {cell(
        'FPS',
        fpsValue,
        'Composition frames per second, then the refresh rate of the display this window is on. The render is locked to that refresh rate, so matching it means every frame is being drawn.'
      )}
      {cell('CPU', pct(stats.cpu))}
      {cell('RAM', pct(stats.ram))}
      {cell('VRAM', pct(stats.vram))}
      {cell('GPU', pct(stats.gpu))}
    </div>
  )
}
