import { ndiConfigure, ndiOnStatus, ndiInFind, ndiInOpen, ndiInClose, ndiAudioOpen, ndiAudioClose } from './ndi'
import { avfList, avfOpen, avfClose, avfStatus } from './avcapture'
import { shareLocal } from './share'
import { shareInList, shareInOpen, shareInClose, shareInFrame, shareInStatus } from './shareIn'
import './recWriter' // real-time DXV3 recording : the file writer
import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type {
  ExposedApi,
  HiveAU,
  HiveStatus,
  OutputWarp,
  OscInEvent,
  Session
} from '@shared/types'
import type { McpCall } from '@shared/mcpTools'
import type { CollageScanResult } from '@shared/collage'

const api: ExposedApi = {
  // ── Session I/O ──────────────────────────────────────────────────
  sessionSaveAs: (s: Session, currentPath?: string | null) => ipcRenderer.invoke('session:saveAs', s, currentPath ?? null),
  sessionSave: (s: Session, path: string) => ipcRenderer.invoke('session:saveTo', s, path),
  sessionOpen: () => ipcRenderer.invoke('session:open'),
  sessionList: () => ipcRenderer.invoke('session:list'),
  sessionFolders: () => ipcRenderer.invoke('session:folders'),
  sessionFolderAdd: () => ipcRenderer.invoke('session:folderAdd'),
  sessionFolderRemove: (folder: string) => ipcRenderer.invoke('session:folderRemove', folder),
  sessionKeepRecovery: (s: Session) => ipcRenderer.invoke('session:keepRecovery', s),
  sessionOpenVersion: (path: string) => ipcRenderer.invoke('session:openVersion', path),
  sessionVersionCount: (path: string) => ipcRenderer.invoke('session:versionCount', path),
  sessionLoad: (path: string) => ipcRenderer.invoke('session:load', path),
  sessionWarm: (path: string) => ipcRenderer.invoke('session:warm', path),
  pathKind: (path: string) => ipcRenderer.invoke('path:kind', path),
  // ── Your own shaders (the Source Editor, src/main/userShaders.ts) ──
  shadersList: () => ipcRenderer.invoke('shaders:list'),
  shadersSave: (name: string, source: string) => ipcRenderer.invoke('shaders:save', name, source),
  shadersDelete: (name: string) => ipcRenderer.invoke('shaders:delete', name),
  shadersOpenFile: () => ipcRenderer.invoke('shaders:openFile'),
  shadersReveal: () => ipcRenderer.invoke('shaders:reveal'),
  mcpConfigure: (enabled: boolean, port: number) => ipcRenderer.invoke('mcp:configure', enabled, port),
  mcpResult: (id: number, result: unknown) => ipcRenderer.send('mcp:result', id, result),
  onMcpCall: (cb: (call: McpCall) => void) => {
    const h = (_e: Electron.IpcRendererEvent, c: McpCall): void => cb(c)
    ipcRenderer.on('mcp:call', h)
    return () => { ipcRenderer.off('mcp:call', h) }
  },
  onMcpClient: (cb: (name: string) => void) => {
    const h = (_e: Electron.IpcRendererEvent, n: string): void => cb(n)
    ipcRenderer.on('mcp:client', h)
    return () => { ipcRenderer.off('mcp:client', h) }
  },
  onAppShortcut: (cb: (name: string) => void) => {
    const h = (_e: Electron.IpcRendererEvent, n: string): void => cb(n)
    ipcRenderer.on('app:shortcut', h)
    return () => { ipcRenderer.off('app:shortcut', h) }
  },
  mediaCheck: (paths: string[]) => ipcRenderer.invoke('media:check', paths),
  mediaFind: (root: string, wants: string[]) => ipcRenderer.invoke('media:find', root, wants),
  mediaPickFolder: (title: string) => ipcRenderer.invoke('media:pickFolder', title),
  mediaCollect: (sessionPath: string, items: Array<{ src: string; dest: string }>) => ipcRenderer.invoke('media:collect', sessionPath, items),
  onMediaCollectProgress: (fn: (p: { done: number; total: number; bytes: number }) => void) => {
    const h = (_e: unknown, p: { done: number; total: number; bytes: number }): void => fn(p)
    ipcRenderer.on('media:collectProgress', h)
    return () => { ipcRenderer.removeListener('media:collectProgress', h) }
  },

  // ── Autosave / crash recovery ────────────────────────────────────
  autosaveCrashCheck: () => ipcRenderer.invoke('autosave:crashCheck'),
  autosaveList: () => ipcRenderer.invoke('autosave:list'),
  autosaveLoad: (path: string) => ipcRenderer.invoke('autosave:load', path),
  setCurrentSession: (s) => ipcRenderer.invoke('session:setCurrent', s),

  // ── OSC control plane ────────────────────────────────────────────
  oscSend: (ip, port, address, args) =>
    ipcRenderer.invoke('osc:send', ip, port, address, args),
  oscSendBatch: (ip, port, msgs) => ipcRenderer.send('osc:sendBatch', ip, port, msgs),

  // ── OSC input (Pandore → instrument) ─────────────────────────────
  oscListen: (port, enabled, multicast) => ipcRenderer.invoke('osc:listen', port, enabled, multicast ?? []),
  onOscReceived: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, batch: OscInEvent[]): void => cb(batch)
    ipcRenderer.on('osc:received', h)
    return () => ipcRenderer.off('osc:received', h)
  },
  oscQueryPublish: (nodes) => ipcRenderer.invoke('oscquery:publish', nodes),
  oscQueryValues: (updates) => ipcRenderer.send('oscquery:values', updates),

  // ── dataflou mesh ────────────────────────────────────────────────
  dataflouConfigure: (cfg) => ipcRenderer.invoke('dataflou:configure', cfg),
  dataflouActions: (list) => ipcRenderer.send('dataflou:actions', list),
  dataflouVisualizer: (open) => ipcRenderer.invoke('dataflou:visualizer', open),
  dataflouStatus: () => ipcRenderer.invoke('dataflou:status'),
  dataflouIo: () => ipcRenderer.invoke('dataflou:io'),
  dataflouWatch: (list) => ipcRenderer.send('dataflou:watch', list),
  dataflouListen: (list) => ipcRenderer.send('dataflou:listen', list),
  dataflouLearn: (op) => ipcRenderer.invoke('dataflou:learn', op),
  dataflouWireOpt: (a) => ipcRenderer.invoke('dataflou:wireOpt', a),
  dataflouLocate: (a) => ipcRenderer.invoke('dataflou:locate', a),
  dataflouIdentify: () => ipcRenderer.send('dataflou:identify'),
  onDataflouLocate: (cb) => {
    const h = (_e: unknown, l: { path: string; on: boolean }): void => cb(l)
    ipcRenderer.on('dataflou:locate', h)
    return () => ipcRenderer.off('dataflou:locate', h)
  },
  onDataflouScene: (cb) => {
    const h = (_e: unknown, slot: number): void => cb(slot)
    ipcRenderer.on('dataflou:scene', h)
    return () => ipcRenderer.off('dataflou:scene', h)
  },
  onDataflouRemote: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, b: Parameters<typeof cb>[0]): void => cb(b)
    ipcRenderer.on('dataflou:remote', h)
    return () => ipcRenderer.off('dataflou:remote', h)
  },
  dataflouValues: (values) => ipcRenderer.send('dataflou:values', values),
  dataflouBind: (b) => ipcRenderer.invoke('dataflou:bind', b),
  dataflouForget: (sku) => ipcRenderer.invoke('dataflou:forget', sku),
  dataflouSession: (list) => ipcRenderer.send('dataflou:session', list),
  dataflouWireScope: (a) => ipcRenderer.invoke('dataflou:wireScope', a),
  onDataflouSessionWires: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, l: Parameters<typeof cb>[0]): void => cb(l)
    ipcRenderer.on('dataflou:sessionWires', h)
    return () => ipcRenderer.off('dataflou:sessionWires', h)
  },
  onDataflouStatus: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, s: Parameters<typeof cb>[0]): void => cb(s)
    ipcRenderer.on('dataflou:status', h)
    return () => ipcRenderer.off('dataflou:status', h)
  },
  onDataflouIn: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, b: Parameters<typeof cb>[0]): void => cb(b)
    ipcRenderer.on('dataflou:in', h)
    return () => ipcRenderer.off('dataflou:in', h)
  },
  onDataflouUniverse: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, name: string): void => cb(name)
    ipcRenderer.on('dataflou:universe', h)
    return () => ipcRenderer.off('dataflou:universe', h)
  },

  // ── Ableton Link ─────────────────────────────────────────────────
  linkConfigure: (cfg) => ipcRenderer.invoke('link:configure', cfg),
  linkState: () => ipcRenderer.invoke('link:state'),
  linkSetTempo: (bpm) => ipcRenderer.send('link:tempo', bpm),
  linkSetPlaying: (on) => ipcRenderer.send('link:play', on),
  onLinkState: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, s: Parameters<typeof cb>[0]): void => cb(s)
    ipcRenderer.on('link:state', h)
    return () => ipcRenderer.off('link:state', h)
  },
  onOscQueryWsActive: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, active: boolean): void => cb(active)
    ipcRenderer.on('oscquery:ws-active', h)
    return () => ipcRenderer.off('oscquery:ws-active', h)
  },

  // ── Media ────────────────────────────────────────────────────────
  // Resolve a picked <input type=file> File to its absolute path (Electron 33
  // removed File.path). The renderer turns this into an opsia-media:// URL.
  getMediaPath: (file: File) => webUtils.getPathForFile(file),
  captureListSources: () => ipcRenderer.invoke('capture:listSources'),
  captureScreenAccess: () => ipcRenderer.invoke('capture:screenAccess'),
  captureOpenScreenSettings: () => ipcRenderer.invoke('capture:openScreenSettings'),
  // Codec probe + ffmpeg conversion (DXV3 / HAP / ProRes… → all-intra H.264 cache).
  videoProbe: (path: string) => ipcRenderer.invoke('video:probe', path),
  videoConvert: (path: string) => ipcRenderer.invoke('video:convert', path),
  videoCacheDir: () => ipcRenderer.invoke('video:cacheDir') as Promise<string>,
  videoListFolder: (dir: string, kind?: 'audio' | 'picture') => ipcRenderer.invoke('video:listFolder', dir, kind),
  videoKeyframes: (path: string) => ipcRenderer.invoke('video:keyframes', path),
  onVideoConvertProgress: (cb: (p: { path: string; pct: number }) => void) => {
    const h = (_e: Electron.IpcRendererEvent, p: { path: string; pct: number }): void => cb(p)
    ipcRenderer.on('video:convertProgress', h)
    return () => ipcRenderer.off('video:convertProgress', h)
  },

  // ── Assemble (corpus analysis + edit export) ─────────────────────
  assemblePickFolder: () => ipcRenderer.invoke('assemble:pickFolder'),
  assembleBankRead: () => ipcRenderer.invoke('assemble:bankRead'),
  assembleBankWrite: (list: unknown[]) => ipcRenderer.invoke('assemble:bankWrite', list),
  assembleAnalyze: (folder: string, opts?: { minUnit?: number; maxUnit?: number; sensitivity?: number; recursive?: boolean; cacheOnly?: boolean }) =>
    ipcRenderer.invoke('assemble:analyze', folder, opts),
  onAssembleProgress: (cb: (p: import('@shared/assemble').AnalyzeProgress) => void) => {
    const h = (_e: Electron.IpcRendererEvent, p: import('@shared/assemble').AnalyzeProgress): void => cb(p)
    ipcRenderer.on('assemble:progress', h)
    return () => ipcRenderer.off('assemble:progress', h)
  },
  assembleExport: (clips: import('@shared/assemble').AssembleClip[], name: string) =>
    ipcRenderer.invoke('assemble:export', clips, name),
  onAssembleExportProgress: (cb: (p: { pct: number }) => void) => {
    const h = (_e: Electron.IpcRendererEvent, p: { pct: number }): void => cb(p)
    ipcRenderer.on('assemble:exportProgress', h)
    return () => ipcRenderer.off('assemble:exportProgress', h)
  },

  // ── Collage (folder → playable clip pool) ────────────────────────
  collagePickFolder: () => ipcRenderer.invoke('collage:pickFolder'),
  collageScan: (folder: string) => ipcRenderer.invoke('collage:scan', folder),
  collageOptimise: (folder: string) => ipcRenderer.invoke('collage:optimise', folder),
  collageAudio: (path: string) => ipcRenderer.invoke('collage:audio', path),
  audioAnalysis: (path: string) => ipcRenderer.invoke('audio:analysis', path),
  audioPlayable: (path: string, force?: boolean) => ipcRenderer.invoke('audio:playable', path, force),
  // Specimen : a picture the renderer can decode (the file, or a PNG copy of a TIFF / HEIC)
  picturePlayable: (path: string) => ipcRenderer.invoke('picture:playable', path),
  onCollageProgress: (cb: (p: { done: number; total: number; file: string }) => void) => {
    const h = (_e: Electron.IpcRendererEvent, p: { done: number; total: number; file: string }): void => cb(p)
    ipcRenderer.on('collage:progress', h)
    return () => ipcRenderer.off('collage:progress', h)
  },

  // ── Resolume mapper (.avc composition reader) ─────────────────────
  resolumePick: () => ipcRenderer.invoke('resolume:pick'),
  resolumeParse: (path: string) => ipcRenderer.invoke('resolume:parse', path),

  // ── Output window (2nd display) ──────────────────────────────────
  outputDisplays: () => ipcRenderer.invoke('output:displays'),
  outputOpen: (displayId: number, windowed = false) =>
    ipcRenderer.invoke('output:open', displayId, windowed),
  outputOpenSpan: (displayIds: number[]) => ipcRenderer.invoke('output:openSpan', displayIds),
  outputIsOpen: () => ipcRenderer.invoke('output:isOpen'),
  outputSize: () => ipcRenderer.invoke('output:size'),
  outputClose: () => ipcRenderer.invoke('output:close'),
  pageWindowFocus: (frame: string) => ipcRenderer.invoke('pageWindow:focus', frame),
  outputEscMode: () => ipcRenderer.invoke('output:escMode'),
  outputEscape: () => ipcRenderer.invoke('output:escape'),
  onOutputClosed: (cb: () => void) => {
    const h = (): void => cb()
    ipcRenderer.on('output:closed', h)
    return () => ipcRenderer.off('output:closed', h)
  },
  // Control → output window: push the per-frame render state (composition +
  // modulation + warp + clock) so the output renders it natively (pixel-perfect).
  outputFrame: (frame: OutputWarp) => ipcRenderer.send('output:frame', frame),
  onOutputFrame: (cb: (frame: OutputWarp) => void) => {
    const h = (_e: Electron.IpcRendererEvent, frame: OutputWarp): void => cb(frame)
    ipcRenderer.on('output:frame', h)
    return () => ipcRenderer.off('output:frame', h)
  },

  // ── HIVE live-in ─────────────────────────────────────────────────
  hiveConnect: (id: string, host: string, port: number, name?: string | null) =>
    ipcRenderer.send('hive:connect', id, host, port, name ?? null),
  hiveBrowse: () => ipcRenderer.invoke('hive:browse'),
  hiveDisconnect: (id: string) => ipcRenderer.send('hive:disconnect', id),
  onHiveAU: (cb: (au: HiveAU) => void) => {
    const h = (_e: Electron.IpcRendererEvent, au: HiveAU): void => cb(au)
    ipcRenderer.on('hive:au', h)
    return () => ipcRenderer.off('hive:au', h)
  },
  onHiveStatus: (cb: (s: HiveStatus) => void) => {
    const h = (_e: Electron.IpcRendererEvent, s: HiveStatus): void => cb(s)
    ipcRenderer.on('hive:status', h)
    return () => ipcRenderer.off('hive:status', h)
  },
  // HIVE output (sender).
  hiveOutStart: (port: number) => ipcRenderer.invoke('hiveout:start', port),
  hiveOutStop: () => ipcRenderer.invoke('hiveout:stop'),
  hiveSendChunk: (key: boolean, data: Uint8Array) => ipcRenderer.send('hiveout:chunk', key, data),
  onHiveForceKey: (cb: () => void) => {
    const h = (): void => cb()
    ipcRenderer.on('hive:forceKey', h)
    return () => ipcRenderer.off('hive:forceKey', h)
  },

  // ── External output (NDI · Spout / Syphon) ────────────────────────
  // NDI : the sender runs HERE (src/preload/ndi.ts); frames arrive over a
  // private MessageChannel (transferred), not through this bridge (it copies).
  ndiConfigure: (cfg: import('@shared/ndi').NdiConfig) => ndiConfigure(cfg),
  onNdiStatus: (cb: (s: import('@shared/ndi').NdiStatus) => void) => ndiOnStatus(cb),
  // NDI input : receivers run here too; frames reach the page over their own port.
  ndiInFind: (waitMs?: number) => ndiInFind(waitMs),
  ndiInOpen: (name: string) => ndiInOpen(name),
  ndiInClose: (name: string) => ndiInClose(name),
  // NDI audio in (an Audio Layer slot) : its receiver runs here too; the sound
  // goes over a port handed to the slot's AudioWorklet (never through the page).
  ndiAudioOpen: (id: string, name: string, rate: number, token: string) => ndiAudioOpen(id, name, rate, token),
  ndiAudioClose: (id: string, token: string) => ndiAudioClose(id, token),
  // USB input (macOS) : an iPhone by USB and the other cameras Chromium cannot
  // list, captured here (src/preload/avcapture.ts); frames reach the page over
  // their own port, like NDI's.
  avfList: () => avfList(),
  avfOpen: (id: string) => avfOpen(id),
  avfClose: (id: string) => avfClose(id),
  avfStatus: (id: string) => avfStatus(id),
  // Spout / Syphon input : another program's picture on this computer, received
  // here (src/preload/shareIn.ts). shareInFrame hands the page the newest frame
  // as a VideoFrame over a shared GPU texture (no copy); the copy route's frames
  // reach it over their own port, like NDI's.
  shareInList: () => shareInList(),
  shareInOpen: (name: string) => shareInOpen(name),
  shareInClose: (name: string) => shareInClose(name),
  shareInFrame: (name: string) => shareInFrame(name),
  shareInStatus: (name: string) => shareInStatus(name),
  ndiInstallRuntime: () => ipcRenderer.invoke('ndi:installRuntime'),
  onNdiInstallProgress: (cb: (p: import('@shared/ndi').NdiInstallProgress) => void) => {
    const h = (_e: Electron.IpcRendererEvent, p: import('@shared/ndi').NdiInstallProgress): void => cb(p)
    ipcRenderer.on('ndi:install-progress', h)
    return () => ipcRenderer.off('ndi:install-progress', h)
  },
  // 'win32' | 'darwin' | 'linux' : picks Spout or Syphon, and the NDI installer.
  platform: process.platform as string,
  // Spout / Syphon : the sender runs HERE when its addon loads (src/preload/share.ts,
  // frames by transfer), else in main (frames over IPC : slow at 4K).
  shareSet: async (on: boolean) => {
    const local = shareLocal(on)
    if (!on) {
      await ipcRenderer.invoke('share:set', false)
      return { ok: true, local: false, topDown: false }
    }
    if (local.ok) return { ok: true, local: true, topDown: local.topDown }
    const ok = (await ipcRenderer.invoke('share:set', true)) as boolean
    return { ok, local: false, topDown: false, error: local.error }
  },
  shareFrame: (w: number, h: number, pixels: Uint8Array) => ipcRenderer.send('share:frame', w, h, pixels),

  // ── Light output (ArtNet/DMX · WLED) ─────────────────────────────
  lightDmx: (packets: unknown) => ipcRenderer.send('light:dmx', packets),
  lightDiscover: () => ipcRenderer.invoke('light:discover'),
  lightSetupSave: (text: string, name: string) => ipcRenderer.invoke('light:setupSave', text, name),
  lightSetupOpen: () => ipcRenderer.invoke('light:setupOpen'),
  complexDisplays: () => ipcRenderer.invoke('complex:displays'),
  complexPrepare: (id: string, cfg: unknown) => ipcRenderer.invoke('complex:prepare', id, cfg),
  complexBounds: (id: string) => ipcRenderer.invoke('complex:bounds', id),
  complexIdentify: (names: Record<string, string>) => ipcRenderer.invoke('complex:identify', names),
  complexSave: (text: string, name: string) => ipcRenderer.invoke('complex:save', text, name),
  complexOpen: (kind: 'setup' | 'xml') => ipcRenderer.invoke('complex:open', kind),
  complexFocusControls: () => ipcRenderer.invoke('complex:focusControls'),
  onComplexDisplays: (cb: () => void) => {
    const h = (): void => cb()
    ipcRenderer.on('complex:displaysChanged', h)
    return () => ipcRenderer.off('complex:displaysChanged', h)
  },

  // ── Kiosk / installation mode ────────────────────────────────────
  kioskConfig: () => ipcRenderer.invoke('kiosk:config'),
  kioskActive: () => ipcRenderer.invoke('kiosk:active'),
  kioskGetLaunch: () => ipcRenderer.invoke('kiosk:getLaunch'),
  kioskSetLaunch: (cfg: unknown) => ipcRenderer.invoke('kiosk:setLaunch', cfg),
  minimizeMain: () => ipcRenderer.send('app:minimizeMain'),
  kioskExit: () => ipcRenderer.invoke('kiosk:exit'),
  onKioskExited: (cb: () => void) => {
    const h = (): void => cb()
    ipcRenderer.on('kiosk:exited', h)
    return () => ipcRenderer.off('kiosk:exited', h)
  },
  kioskTargetDisplay: () => ipcRenderer.invoke('kiosk:targetDisplay'),
  kioskAutostart: () => ipcRenderer.invoke('kiosk:autostart'),
  kioskSetAutostart: (on: boolean) => ipcRenderer.invoke('kiosk:setAutostart', on),
  gpuPrefs: () => ipcRenderer.invoke('gpu:prefs'),
  gpuSetFastShaders: (on: boolean) => ipcRenderer.invoke('gpu:setFastShaders', on),
  appRelaunch: () => ipcRenderer.invoke('app:relaunch'),
  kioskGlFailed: (where: string) => ipcRenderer.send('kiosk:glFailed', where),
  appAlive: (frames: number) => ipcRenderer.send('app:alive', frames),
  onKioskReopenOutput: (cb: () => void) => {
    const h = (): void => cb()
    ipcRenderer.on('kiosk:reopenOutput', h)
    return () => ipcRenderer.off('kiosk:reopenOutput', h)
  },

  // ── Resource HUD + recording ─────────────────────────────────────
  perfStats: () => ipcRenderer.invoke('perf:stats'),
  displayHz: () => ipcRenderer.invoke('display:hz'),
  recordingFormats: () => ipcRenderer.invoke('recording:formats'),
  recordingFolder: () => ipcRenderer.invoke('recording:folder'),
  recordingChooseFolder: () => ipcRenderer.invoke('recording:chooseFolder'),
  recordingResetFolder: () => ipcRenderer.invoke('recording:resetFolder'),
  recordingOpenFolder: () => ipcRenderer.invoke('recording:openFolder'),
  recordingStart: (ext: string, codec: string) => ipcRenderer.invoke('recording:start', ext, codec),
  recordingChunk: (data: Uint8Array) => ipcRenderer.send('recording:chunk', data),
  recordingStop: (formatId: string, withSound = true) => ipcRenderer.invoke('recording:stop', formatId, withSound),
  saveScreenshot: (data: Uint8Array) => ipcRenderer.invoke('screenshot:save', data),

  // ── App lifecycle ────────────────────────────────────────────────
  appCloseProceed: () => ipcRenderer.invoke('app:close-proceed'),
  appCloseHold: () => ipcRenderer.invoke('app:close-hold'),
  appCloseCancel: () => ipcRenderer.invoke('app:close-cancel'),
  onAppBeforeClose: (cb) => {
    const h = (): void => cb()
    ipcRenderer.on('app:before-close', h)
    return () => ipcRenderer.off('app:before-close', h)
  }
}

// The composited-frame stream uses a direct renderer↔renderer MessagePort
// (zero-copy transfer). Ports can't cross the contextBridge, so relay the one
// main hands us into the page's main world via window.postMessage — the
// standard Electron pattern under contextIsolation. A HANDSHAKE avoids the
// delivery race : the port can arrive from main before OR after React mounts
// its listener, so we hold it until the page asks (a port is neutered once
// transferred, so it must be posted exactly once, to a ready listener).
let pendingPorts: readonly MessagePort[] | null = null
let pageWantsPort = false
const deliverPort = (): void => {
  if (pageWantsPort && pendingPorts) {
    window.postMessage('opsia:pixelport', '*', pendingPorts as unknown as Transferable[])
    pendingPorts = null
  }
}
ipcRenderer.on('output:pixelport', (e) => {
  pendingPorts = e.ports
  deliverPort()
})
window.addEventListener('message', (ev) => {
  if (ev.data === 'opsia:want-pixelport') {
    pageWantsPort = true
    deliverPort()
  }
})

contextBridge.exposeInMainWorld('api', api)

declare global {
  interface Window {
    api: ExposedApi
  }
}
