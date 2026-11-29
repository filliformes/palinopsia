// Performance tab (right of Connect) : the whole instrument's load at a
// glance. Three readings :
//   · Top line : host totals from main's sampler (FPS and the display's refresh
//     rate, guard skips, frame ms, whole-GPU util/VRAM, app CPU/RAM). The GPU
//     fields come from whichever driver query the host answers, else "-".
//   · CPU frame budget : measured ms/frame per section (engine/perfMeter). This
//     is the CPU-side toll (dispatch + readbacks + audio / MediaPipe work) ;
//     WebGL doesn't expose per-section GPU time, so that's not claimed here.
//   · Memory (estimated) : VRAM per group computed from the app's own
//     allocations (render size, feedback buffers, source textures, trackers).
//   · Active subsystems : what's on and its count.

import { useEffect, useState } from 'react'
import type { PerfStats } from '@shared/types'
import { perfMeter } from '../engine/perfMeter'
import { currentFps, currentSkips, formatHz } from '../perf'
import { useStore } from '../store'
import { SIGNAL_FLOW_URL } from '@shared/links'
import { setGlassEnabled, setMotionEnabled, useGlassEnabled, useMotionEnabled } from '../glass'
import { GpuSandboxToggle } from './GpuSandboxToggle'

const MB = 1024 * 1024

// CPU stages measured in the render loop + the MediaPipe loop, in display order.
const CPU_ROWS: Array<{ key: string; label: string; desc: string }> = [
  { key: 'render', label: 'Render (GPU dispatch)', desc: 'CPU time spent issuing the whole composition’s GPU draw calls this frame : every layer, source, FX rack, feedback, master + finishing, warp. This is the dispatch cost; the GPU then executes the work (its share shows in the whole-GPU % up top).' },
  { key: 'gpuwait', label: 'GPU wait', desc: 'Time this window sits idle waiting for the GPU to hand back a small picture it already drew : the Sonify taps, and the vision, depth, light and mark reads (whole frames are Frame capture). It is not work done here : the GPU is still busy with what came before. High means the GPU is full (see the GPU % up top); a lower render scale or fewer heavy effects bring it down. Taken out of the rows below, so each of them shows only its own work.' },
  { key: 'capture', label: 'Frame capture', desc: 'Collecting whole finished frames for the recording, NDI, Spout, the projector stream and the dome preview : the wait for the GPU to finish them plus copying each one out (about 33 MB a frame at 4K). Grows with the resolution and with how many of these are on. Taken out of the rows below, like GPU wait.' },
  { key: 'output', label: 'Output stream', desc: 'Reading the finished frame back and posting it to the output / projector window. Only non-zero while an output window is open ; grows with resolution.' },
  { key: 'vision', label: 'Vision return', desc: 'Downsampling the composited image and reducing it to features (brightness, motion, edges…) that drive `vision` / `homeostat` modulators and stream out over OSC. Only runs when something reads them.' },
  { key: 'depth', label: 'Depth engine', desc: 'Reading a small frame back for the depth model and taking in its map (~11 Hz); the model itself runs on its own thread, on the graphics card. Only with depth : AI (read by Parallax, Pulfrich and the depth focus of Luma Blur; its menu heads the picture section below).' },
  { key: 'lights', label: 'Lights', desc: 'The Lights page : reading back the pictures its fixtures sample, making the DMX frame and sending it (Enttec USB Pro, Art-Net, sACN, WLED). Only with fixtures and the lights on (or the page open) ; throttled to the rig fps.' },
  { key: 'mark', label: 'Mark signal', desc: 'Reading one line of the image and sending it over OSC as the drawn optical soundtrack (/opsia/av/mark-*). Only while MARK is on in the OSC OUT box ; about 30 times a second.' },
  { key: 'sonify', label: 'Sonify', desc: 'Sampling the image taps that feed the Sonify sound engine (image → sound). The voices themselves run on the audio thread.' },
  { key: 'audio', label: 'Audio ingest', desc: 'Analyzing the audio input into level / flux / transient / bands / pitch for audio-reactivity (plus the denoiser + monitor graph).' },
  { key: 'modulation', label: 'Modulation', desc: 'Ticking the 8 modulator slots + Macro knobs and applying the mod-matrix onto the composition. Cheap, but always running : this is the row you saw flicker before.' },
  { key: 'mediapipe', label: 'Embodied (MediaPipe)', desc: 'Hand / Pose / Face landmark detection on the embodied-control camera. The detection runs on its own thread, so this row is only what it costs the picture : handing each camera frame over (a fraction of a millisecond). On a machine where that thread cannot start, the detection runs here instead (Face is the heaviest).' },
  { key: 'motionfield', label: 'Motion field (camera)', desc: 'Optical flow on a 64×48 copy of each new camera frame (Body page : Motion) : the swipe / approach / turn / stillness features. About a millisecond per camera frame.' }
]
const VRAM_DESC: Record<string, string> = {
  'Composition core': 'The base render buffers at the current resolution : ping-pong, present, background and master. Scales directly with composition size × render scale : the biggest single driver.',
  'Layer buffers': 'Per-active-layer intermediate framebuffers at render resolution (source composite + FX scratch).',
  'Feedback buffers': 'Full-resolution 16-bit ping-pong buffers for each layer with feedback (trails). The heaviest per-layer cost : ~2× a normal buffer, per feedback layer.',
  'Source textures': 'Decoded textures for video / capture / HIVE / Assemble sources. Nominal estimate (the app can’t always read a clip’s exact resolution).',
  'Collage pool': 'The pool of clips a Collage source decodes simultaneously. Nominal estimate ; a big 4K pool is the heaviest item.',
  'Embodied (MediaPipe)': 'GPU memory for the active hand / pose / face models.'
}

interface SlotLike { kind: string; shaderId: string | null }
interface LayerLike { sourceA: SlotLike; sourceB: SlotLike | null; feedback: boolean; fx: unknown[] }

// Always returns the SAME groups in the SAME order (0 bytes when absent), so the
// panel never reflows as sources/feedback come and go : only the values move.
function estimateVram(renderPx: number, layers: LayerLike[], hands: boolean, pose: boolean, face: boolean): Array<{ name: string; bytes: number }> {
  const rgba8 = renderPx * 4, rgba16 = renderPx * 8
  const NOMINAL = 1920 * 1080 * 4 // an unmeasured source texture's rough footprint
  let layerBytes = 0, fbBytes = 0, srcBytes = 0, collage = 0
  for (const L of layers) {
    if (!L) continue
    const a = L.sourceA?.kind, b = L.sourceB?.kind
    const active = (a && a !== 'none') || (b && b !== 'none')
    if (!active) continue
    layerBytes += 2 * rgba8
    if (L.feedback) fbBytes += 2 * rgba16
    for (const slot of [L.sourceA, L.sourceB]) {
      if (!slot) continue
      if (slot.kind === 'video' || slot.kind === 'capture' || slot.kind === 'hive' || slot.kind === 'assemble') srcBytes += NOMINAL
      else if (slot.kind === 'audio') srcBytes += 4 * 1024 * 1024 // its waveform pyramid (about an hour of sound)
      else if (slot.kind === 'generator' && slot.shaderId === 'gen-collage') collage += 8 * NOMINAL // a decoded pool
    }
  }
  const nT = (hands ? 1 : 0) + (pose ? 1 : 0) + (face ? 1 : 0)
  return [
    { name: 'Composition core', bytes: 6 * rgba8 }, // base ping-pong + present + bg + master
    { name: 'Layer buffers', bytes: layerBytes },
    { name: 'Feedback buffers', bytes: fbBytes },
    { name: 'Source textures', bytes: srcBytes },
    { name: 'Collage pool', bytes: collage },
    { name: 'Embodied (MediaPipe)', bytes: nT ? (20 + 15 * nT) * MB : 0 }
  ]
}

function Bar({ frac, danger }: { frac: number; danger?: boolean }): JSX.Element {
  return (
    <div className="relative h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-panel3/60">
      <div className={`absolute inset-y-0 left-0 rounded-full ${danger ? 'bg-danger' : 'bg-accent'}`} style={{ width: `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%` }} />
    </div>
  )
}

export function PerformancePanel(): JSX.Element {
  const glassOn = useGlassEnabled()
  const motionOn = useMotionEnabled()
  // Reactive state for the VRAM estimate + active list.
  const compW = useStore((s) => s.compW)
  const compH = useStore((s) => s.compH)
  const renderScale = useStore((s) => s.renderScale)
  const layers = useStore((s) => s.composition.layers) as unknown as LayerLike[]
  const master = useStore((s) => s.composition.master)
  const lightsOn = useStore((s) => s.lightRig.on && s.lightRig.fixtures.length > 0)
  const body = useStore((s) => s.bodyControl)
  const ndi = useStore((s) => s.ndiActive)
  const spout = useStore((s) => s.shareActive)
  const hiveOut = useStore((s) => s.hiveOutActive)
  const sonify = useStore((s) => s.sonify)
  const audioEnabled = useStore((s) => s.audioEnabled)
  const audioMonitor = useStore((s) => s.audioMonitor)
  const audioDenoise = useStore((s) => s.audioDenoise)
  const midiOut = useStore((s) => s.midiOutputName)
  const midiClock = useStore((s) => s.midiClockOut)
  const surfaceActive = useStore((s) => s.surface.active)
  const depthMode = useStore((s) => s.depthMode)
  const recording = useStore((s) => s.recording)

  const [stats, setStats] = useState<PerfStats>({ cpu: null, ram: null, vram: null, gpu: null, hz: null })
  const [fps, setFps] = useState(0)
  const [skips, setSkips] = useState(0)
  const [cpu, setCpu] = useState<Record<string, number>>({})

  // Its own tab : mounted (and metering) only while shown.
  useEffect(() => {
    const fast = window.setInterval(() => { setFps(currentFps()); setSkips(currentSkips(performance.now())); setCpu(perfMeter.read()) }, 250)
    const slow = window.setInterval(() => { window.api.perfStats().then(setStats).catch(() => {}) }, 800)
    window.api.perfStats().then(setStats).catch(() => {})
    return () => { window.clearInterval(fast); window.clearInterval(slow) }
  }, [])

  const renderW = Math.round(compW * renderScale)
  const renderH = Math.round(compH * renderScale)
  const vram = estimateVram(renderW * renderH, layers, body.hands && body.enabled, body.pose && body.enabled, body.face && body.enabled)
  const vramTotal = vram.reduce((s, g) => s + g.bytes, 0)
  const vramMax = Math.max(vramTotal, ...vram.map((g) => g.bytes), 1)
  const cpuMeasured = CPU_ROWS.reduce((s, r) => s + (cpu[r.key] ?? 0), 0)

  const fxCount = (Array.isArray(master) ? master.length : 0)
  const nFeedback = layers.filter((L) => L?.feedback).length
  const srcCount = (kind: string): number => layers.reduce((n, L) => n + (L?.sourceA?.kind === kind ? 1 : 0) + (L?.sourceB?.kind === kind ? 1 : 0), 0)
  const collageCount = layers.reduce((n, L) => n + ([L?.sourceA, L?.sourceB].filter((s) => s?.kind === 'generator' && s?.shaderId === 'gen-collage').length), 0)
  const soniVoices = ['spectra', 'orbit', 'flow', 'events', 'raster', 'sstv', 'filter', 'chord', 'collage', 'signal', 'assemblage', 'synth'].filter((k) => (sonify as unknown as Record<string, { on?: boolean }>)[k]?.on).length

  const chip = (on: boolean, label: string, title: string): JSX.Element => (
    <span
      title={`${title}${on ? '' : ' (off)'}`}
      className={`cursor-help rounded px-1.5 py-0.5 font-mono text-[9px] ${on ? 'bg-accent/20 text-accent' : 'bg-panel2/60 text-muted/60'}`}
    >
      {label}
    </span>
  )
  const pct = (v: number | null): string => (v == null ? '-' : `${Math.round(v)}%`)
  // The render loop is vsync-locked, so the frame rate's ceiling is the display's
  // refresh rate, not 60. Judging it against a fixed 60 called a perfect 24-of-24
  // on a 24 Hz display a fault and sent a whole debugging session after it. Short
  // of a reading, fall back to the old fixed threshold.
  const hz = stats.hz
  const hzLabel = hz == null ? '' : ` / ${formatHz(hz)} Hz`
  const fpsLow = fps > 0 && (hz != null ? fps < hz * 0.85 : fps < 40)
  // One frame's worth of time on THIS display, which is what the per-section
  // bars below are measured against. A 60 Hz constant made every bar read short
  // on a 50 Hz display and long on a 120 Hz one.
  const budget = hz != null ? 1000 / hz : 1000 / 60

  return (
    <div className="flex min-w-0 flex-col gap-1.5 border-t border-border bg-panel px-3 py-1.5 text-[11px]">
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex shrink-0 cursor-help items-center gap-1.5" title="Live processing load, per section. Hover any row, number or chip for what it measures.">
          <span className="font-mono text-[10px] uppercase tracking-wide text-muted">Performance</span>
        </span>
        {/* Where each of these costs sits in the instrument : the site's signal flow
            map, in the browser (http(s) links never open inside the app). */}
        <a
          href={SIGNAL_FLOW_URL}
          target="_blank"
          rel="noreferrer"
          className="min-w-0 truncate font-mono text-[9px] text-muted hover:text-accent"
          title="The signal flow map : how a signal moves through Palinopsia and comes back. Every input, the control plane, the picture path, the sound, every output and feedback loop, and the order of one frame, so you can see where each row below sits. Opens in your browser."
        >
          signal flow ↗
        </a>
        <div className="flex-1" />
        <span className={`cursor-help font-mono text-[9px] ${fpsLow ? 'text-danger' : 'text-accent'}`} title="Frames per second of the composition render (rolling average), followed by the refresh rate of the display this window is on. The render is locked to that refresh rate, so matching it means every frame is being drawn : 24 fps on a 24 Hz display is not a dropped frame. Red below 85% of the refresh rate.">{fps ? `${Math.round(fps)} fps${hzLabel}` : '-'}</span>
        <span className={`cursor-help font-mono text-[9px] ${skips >= 1 ? 'text-danger' : 'text-muted'}`} title="Frames per second the loop gave up on because the GPU had not finished the frame from two frames back. These are dropped before the frame counter runs, so they never show up in the figure to the left. A steady count here means the backlog guard is throttling the render ; near zero means the frame rate above is the display's own pace.">skips <span className={skips >= 1 ? '' : 'text-text'}>{skips >= 0.1 ? skips.toFixed(1) : '0'}</span>/s</span>
      </div>

      <>
          {/* Top line : host totals. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded bg-panel2/40 px-2 py-1 font-mono text-[9px] text-muted">
            <span className="cursor-help" title={`Milliseconds per rendered frame (1000 ÷ FPS). ${hz != null ? `This display gives the render ${(1000 / hz).toFixed(1)} ms per frame ; above that you are dropping frames.` : 'Compare it against 1000 ÷ the display’s refresh rate : above that you are dropping frames.'}`}>frame <span className="text-text">{fps ? (1000 / fps).toFixed(1) : '-'}</span> ms</span>
            <span className="cursor-help" title="Whole-GPU utilization, percent, read from the graphics driver. Shows “-” where the driver reports no figure.">GPU <span className="text-text">{pct(stats.gpu)}</span></span>
            <span className="cursor-help" title="Whole-GPU memory in use, percent of what the GPU can address. Where the GPU shares system memory there is no separate pool, so this is the driver’s share of total memory. This is the real number the estimated VRAM breakdown below approximates.">VRAM <span className="text-text">{pct(stats.vram)}</span></span>
            <span className="cursor-help" title="Palinopsia’s own CPU usage across all its processes, as a percent of one core (so it can exceed 100% on multi-core work).">CPU <span className="text-text">{pct(stats.cpu)}</span></span>
            <span className="cursor-help" title="Palinopsia’s RAM footprint as a percent of total system memory.">RAM <span className="text-text">{pct(stats.ram)}</span></span>
          </div>

          {/* CPU frame budget : measured ms/frame per section. */}
          <div className="flex flex-col gap-0.5">
            <div className="flex cursor-help items-baseline justify-between font-mono text-[8px] uppercase tracking-wide text-muted" title={`CPU milliseconds spent per frame, measured per section (JS dispatch + readbacks + audio / MediaPipe work). The right-hand figure is the sum of the measured sections against one frame's worth of time on this display${hz != null ? `, ${budget.toFixed(1)} ms at ${formatHz(hz)} Hz` : ''}. Hover any row for what it covers.`}>
              <span>CPU per frame (ms)</span>
              <span>measured {cpuMeasured.toFixed(1)} / {budget.toFixed(1)} ms</span>
            </div>
            {CPU_ROWS.map((r) => {
              const ms = cpu[r.key] ?? 0
              // Always rendered (fixed layout : idle rows show 0.00, never vanish).
              return (
                <div key={r.key} className="flex cursor-help items-center gap-1.5" title={`${r.label} : ${r.desc}`}>
                  <span className="w-32 shrink-0 truncate font-mono text-[9px] text-muted">{r.label}</span>
                  <Bar frac={ms / budget} danger={ms > budget} />
                  <span className="w-14 shrink-0 text-right font-mono text-[9px] text-text">{ms.toFixed(2)} ms</span>
                </div>
              )
            })}
          </div>

          {/* Memory : estimated VRAM per group. */}
          <div className="flex flex-col gap-0.5">
            <div className="flex cursor-help items-baseline justify-between font-mono text-[8px] uppercase tracking-wide text-muted" title="Estimated GPU video memory, in megabytes, computed from the app’s own allocations (render size dominates and is accurate ; source textures are nominal). The right-hand figure is the total and the current render resolution. Hover any row for what it covers.">
              <span>VRAM (estimated)</span>
              <span>~{(vramTotal / MB).toFixed(0)} MB · {renderW}×{renderH}</span>
            </div>
            {vram.map((g) => (
              <div key={g.name} className="flex cursor-help items-center gap-1.5" title={`${g.name} : ${VRAM_DESC[g.name] ?? ''}`}>
                <span className="w-32 shrink-0 truncate font-mono text-[9px] text-muted">{g.name}</span>
                <Bar frac={g.bytes / vramMax} />
                <span className="w-14 shrink-0 text-right font-mono text-[9px] text-text">{(g.bytes / MB).toFixed(0)} MB</span>
              </div>
            ))}
          </div>

          {/* Active subsystems. */}
          {/* Fixed chip set : every chip always rendered (greyed when off), so the
              grid never reflows : only the highlight state changes. */}
          <div className="cursor-help font-mono text-[8px] uppercase tracking-wide text-muted" title="Status of every subsystem : highlighted = on, gray = off. These are indicators, not buttons : hover one for what it is and its footprint.">Active subsystems</div>
          <div className="flex flex-wrap gap-1 pt-0.5">
            {layers.map((L, i) => chip(Boolean(L && ((L.sourceA?.kind && L.sourceA.kind !== 'none') || (L.sourceB?.kind && L.sourceB.kind !== 'none'))), `L${i + 1}${L?.feedback ? '↺' : ''}`, `Layer ${i + 1} : lit when it carries a source. ↺ = feedback (trails) on, which adds a full-res buffer + extra passes.`))}
            {chip(nFeedback > 0, `feedback ${nFeedback}`, 'How many layers have feedback (trails) enabled. Each one is the heaviest per-layer VRAM + GPU cost.')}
            {chip(srcCount('video') > 0, `video ${srcCount('video')}`, 'Active video-clip sources across all layers. Each is a decoder + a texture ; several 4K clips is a top RAM cost.')}
            {chip(collageCount > 0, `collage ${collageCount}`, 'Collage sources active. A Collage decodes a POOL of clips simultaneously : the heaviest single memory item.')}
            {chip(srcCount('capture') > 0, `capture ${srcCount('capture')}`, 'Webcam / screen-capture sources active (a MediaStream → texture each).')}
            {chip(srcCount('hive') > 0, 'HIVE in', 'A HIVE live-in source is active (HEVC network stream decoded into a layer).')}
            {chip(fxCount > 0, `master FX ${fxCount}`, 'Effects in the master FX rack (stacked full-frame passes applied to the whole composition).')}
            {chip(depthMode !== 'off', 'depth', 'The Depth engine is on (synth = a test bowl; AI = the depth model reads the picture ~11 Hz on its own thread, from files shipped with the app ; feeds Parallax, Pulfrich, Luma Blur). Its menu heads the picture section below.')}
            {chip(surfaceActive, 'metasurface', 'The Metasurface is active : it renders a live blend of the placed scenes at the cursor, multiplying render cost by the blended count.')}
            {chip(ndi, 'NDI', 'NDI output is on : the full frame is read back and sent over the network each frame.')}
            {chip(spout, window.api.platform === 'darwin' ? 'Syphon' : 'Spout', 'Texture sharing is on : the frame is shared with other apps on this computer each frame.')}
            {chip(hiveOut, 'HIVE out', 'HIVE output is on : the frame is HEVC-encoded and fanned out over TCP.')}
            {chip(lightsOn, 'lights', 'The lights are on : the fixtures sample the picture and DMX goes out (the Lights page, T).')}
            {chip(sonify.on, `Sonify ${soniVoices}v`, 'The Sonify sound engine (image → sound) is on. The number is how many voices are active.')}
            {chip(audioEnabled, 'audio', 'Audio ingest is on (analyzing an input for reactivity).')}
            {chip(audioMonitor, 'monitor', 'Input monitoring / passthrough is on (you hear the input through the output).')}
            {chip(audioDenoise, 'denoise', 'The USB-noise denoiser is on (the learned notch filter).')}
            {chip(body.enabled, `body ${[body.hands && 'H', body.pose && 'P', body.face && 'F'].filter(Boolean).join('') || '-'}`, 'Embodied control is on. H / P / F = which trackers run (Hands / Pose / Face). Face is the heaviest.')}
            {chip(!!midiOut && midiClock, 'MIDI clock', 'Opsia is sending MIDI clock + transport to the selected output device (e.g. the Move).')}
            {chip(recording, 'REC', 'A recording is in progress (the output is being encoded to disk : heavy CPU in the main process).')}
          </div>
          <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setGlassEnabled(!glassOn)}
            className={`self-start rounded border px-1.5 py-0.5 font-mono text-[9px] ${glassOn ? 'border-accent/60 text-accent' : 'border-border text-muted hover:text-text'}`}
            title="The glass on the interface : the capsules in the preview's corners, the tab's lens, a held slider's lens, the search and the messages. It takes the composition 2 or 3 frames a second on a busy picture. It is never in the outputs or recordings. Off : plain dark chips. Remembered on this computer."
          >
            interface glass : {glassOn ? 'on' : 'off'}
          </button>
          <button
            type="button"
            onClick={() => setMotionEnabled(!motionOn)}
            className={`self-start rounded border px-1.5 py-0.5 font-mono text-[9px] ${motionOn ? 'border-accent/60 text-accent' : 'border-border text-muted hover:text-text'}`}
            title="The interface's small animations : a held slider's line bends toward your hand and rings when you let go, and a scene's name scrambles into place. Off : neither. Remembered on this computer."
          >
            interface motion : {motionOn ? 'on' : 'off'}
          </button>
          </div>
          <GpuSandboxToggle />
          <p className="font-mono text-[8px] leading-tight text-muted">
            Hover any label, number or chip for what it measures. CPU is measured per section (ms/frame) ; VRAM is estimated from the app’s allocations (render size dominates) ; the whole-GPU and VRAM percentages are read from the graphics driver, and show “-” where it reports no figure. The chips are status indicators, not buttons.
          </p>
        </>
    </div>
  )
}
