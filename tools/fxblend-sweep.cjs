// Every effect unit's BLEND and AREA (renderer/src/fxUnit.ts), tested in an
// ISOLATED test copy (never the user's app). Prints a line per stage and writes
// report.json + contact sheets (PNG) into --out.
//
//   OPSIA_UNTHROTTLED=1 bash tools/test-build.sh 9561      (the copy, from this checkout)
//   PORT=9561 node <skill>/tools/waitwarm.cjs
//   node tools/fxblend-sweep.cjs --port 9561 --out <dir>
//   bash tools/test-build.sh 9561 stop
//
// Run it on a FRESH launch (the `first` stage measures the very first blend /
// area of the run). Stages (--stages a,b,... ; default all, in this order) :
//   first    the first blend and the first of each area after launch : the
//            longest frame around each (target under 50 ms)
//   sweep    EVERY effect id (all rack FX and every native node) on Layer 1's
//            rack AND on the Master FX (where canHostFx allows) :
//              default : two reads (the noise floor of the effect itself);
//              full    : normal over a circle that covers the whole frame (the
//                        new pass at its identity : must equal the default);
//              blends  : each blend mode (no black / NaN frame where the
//                        default is not, the frame changes);
//              areas   : circle, inverted circle, gradient, its brightness, a
//                        layer's brightness : OUTSIDE the area the picture must
//                        be the dry picture (the effect switched off), inside
//                        the wet one (the circle and the gradient are checked
//                        pixel by pixel, the others for errors and a change)
//   fps      every effect on both racks, default then difference + circle, at
//            1080p : frames a second over 1 s each
//   session  exportSession -> JSON -> New -> loadSession : every key back
//   undo     a blend set then undone : the unit back at its default
//   morph    two scenes, Morph 2 s : the numbers ease, the switches land halfway
//            (master rack : one live ease; layer rack : numbers only)
//   mod      an LFO on the circle's x and on the blend; a Macro knob on the radius;
//            the blend under a 10 Hz square : at most 3 switches a second drawn
//   osc      /opsia/layer1/fx/1/unit/... and /opsia/master/fx/1/unit/...
//   rand     Randomize All x20 (Morph 1 s, Flash safety at its default 0.35) :
//            the dice deal blends and areas to some units (dealBlendArea); the
//            engaged windows and the longest frame are reported (Randomize's own
//            compiles set the longest frame; compare with a run before the deal)
//   dome     the dome on (fisheye fill, 2048 square composition) : fps with a
//            circle on the master and on the layer, and a still
//   sheet    contact sheets : 6 effects x every blend, 6 effects x every area,
//            every effect default | screen in a circle (master and layer)
// --ref <file> compares each default frame with a frame saved from master's
// build (--save-ref <file>, run on a test copy of master) for the effects whose
// frame is deterministic (the same twice in one run, with Math.random seeded and
// the clocks set) : byte for byte.
// Options : --port 9561 · --out <dir> · --only id,id · --src drift-field
// · --stages ... · --ref f · --save-ref f · --ids f (the effect list, for a build
// without __registry.canHost)

const fs = require('fs')
const path = require('path')
const argv = process.argv.slice(2)
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1] }
const PORT = Number(opt('port', process.env.PORT || 9561))
const OUT = opt('out', path.join(require('os').tmpdir(), 'fxblend-sweep'))
const ONLY = opt('only', '') ? opt('only').split(',') : null
const SRC = opt('src', 'rgb-osc')
const STAGES = String(opt('stages', 'first,sweep,fps,session,undo,morph,mod,osc,rand,dome,sheet')).split(',')
const REF = opt('ref', null)
const SAVE_REF = opt('save-ref', null)
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function connect() {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()
  const t = list.find((p) => p.type === 'page' && !/#output|^about:/.test(p.url))
  if (!t) throw new Error('no control page on ' + PORT)
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0
  const pend = new Map()
  const errors = []
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data)
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return }
    if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || '').slice(0, 300))
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('ERR ' + m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300))
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'warning') {
      const txt = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ')
      if (/fxmix|compile|link/i.test(txt)) errors.push('WARN ' + txt.slice(0, 300))
    }
    if (m.method === 'Log.entryAdded' && (m.params.entry.level === 'error' || /WebGL/.test(m.params.entry.text || ''))) errors.push('LOG ' + (m.params.entry.text || '').slice(0, 300))
  })
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id
    pend.set(i, (m) => (m.error ? rej(new Error(method + ': ' + JSON.stringify(m.error))) : res(m.result)))
    ws.send(JSON.stringify({ id: i, method, params }))
  })
  await send('Runtime.enable')
  await send('Log.enable')
  return {
    errors,
    close: () => ws.close(),
    async ev(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout: 600000 })
      if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text))
      return r.result.value
    }
  }
}

// ── the in-page library (window.__fxb) ───────────────────────────────────────
const LIB = String.raw`(() => {
  const S = () => window.__store.getState()
  const C = () => window.__comp
  const raf = () => new Promise((r) => requestAnimationFrame(() => r(performance.now())))
  const frames = async (n) => { for (let i = 0; i < n; i++) await raf() }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const W = 192, H = 108
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const cx = cv.getContext('2d', { willReadFrequently: true })
  const read = () => { cx.imageSmoothingEnabled = false; cx.clearRect(0, 0, W, H); cx.drawImage(C().canvas, 0, 0, W, H); return cx.getImageData(0, 0, W, H).data.slice() }
  const thumb = (w = 192, h = 108) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(C().canvas, 0, 0, w, h); return c }
  const stats = (px) => {
    let s = 0, mx = 0, black = 0, bad = 0, h = 2166136261
    for (let i = 0; i < px.length; i += 4) {
      const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
      s += l; if (l > mx) mx = l; if (l < 4) black++
      h = Math.imul(h ^ px[i], 16777619); h = Math.imul(h ^ px[i + 1], 16777619); h = Math.imul(h ^ px[i + 2], 16777619)
    }
    const n = px.length / 4
    return { mean: s / n / 255, max: mx / 255, black: black / n, hash: (h >>> 0).toString(16) }
  }
  // mean / max abs difference (0..255 units) over the pixels \`where(x, y)\` keeps
  const diff = (a, b, where) => {
    let s = 0, mx = 0, n = 0
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (where && !where(x / (W - 1), 1 - y / (H - 1))) continue
      const i = (y * W + x) * 4
      for (let k = 0; k < 3; k++) { const d = Math.abs(a[i + k] - b[i + k]); s += d; if (d > mx) mx = d }
      n += 3
    }
    return { mean: n ? s / n : 0, max: mx, n: n / 3 }
  }
  const scopeOf = (rack) => (rack === 'master' ? { kind: 'master' } : { kind: 'layer', layer: 0 })
  const rackObj = (rack) => (rack === 'master' ? C().masterRack : C().layers[0].rackLayer)
  const chain = (rack) => (rack === 'master' ? S().composition.master : S().composition.layers[0].fx)
  // a seeded Math.random (the phases' start offsets, the nodes' seeds) for a deterministic first draw
  let realRandom = Math.random
  const seed = (n) => { let a = n >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
  const unseed = () => { Math.random = realRandom }
  const clean = async (srcId) => {
    const s = S()
    s.setMorphMs(0); s.setStrobeSafe(0)
    s.newSession(); await frames(15)
    for (let li = 0; li < 4; li++) S().initLayer(li)
    for (const f of S().composition.master.filter((f) => !f.locked)) S().removeFx({ kind: 'master' }, f.id)
    for (const f of S().composition.background?.fx ?? []) S().removeFx({ kind: 'background' }, f.id)
    if (S().composition.master.some((f) => f.locked && f.enabled)) S().toggleFinishing()
    S().setBackgroundOpacity(0)
    window.__store.setState((st) => ({ couplingOn: false, composition: { ...st.composition, modMatrix: [], modulators: st.composition.modulators.map((m) => ({ ...m, enabled: false })), metaKnobs: st.composition.metaKnobs.map((k) => ({ ...k, destinations: [] })) } }))
    S().setLayerMask(0, { mode: 0 })
    S().setSourceShader(0, 'A', srcId)
    S().setOpacity(0, 1)
    S().setLayerSpeed(0, 0)
    S().setGlobalSpeed(1 / 64) // (the master's clock : as still as it goes)
    await frames(30)
  }
  // add a unit and wait for the engine to have it ready (compiled / linked)
  const addUnit = async (rack, id) => {
    const scope = scopeOf(rack)
    const before = new Set(chain(rack).map((f) => f.id))
    S().addFx(scope, id)
    const inst = chain(rack).find((f) => !before.has(f.id))
    if (!inst) return null
    const t0 = performance.now()
    for (;;) {
      await raf()
      const u = rackObj(rack).index.get(inst.id)
      if (u && (u.isf || u.node) && !u.engines) break
      if (performance.now() - t0 > 6000) return { id: inst.id, ready: false }
    }
    return { id: inst.id, ready: true }
  }
  const removeUnits = (rack) => { for (const f of chain(rack).filter((f) => !f.locked)) S().removeFx(scopeOf(rack), f.id) }
  const setBA = (rack, instId, patch) => { for (const [k, v] of Object.entries(patch)) S().setFxInput(scopeOf(rack), instId, '__' + k, v) }
  const clearBA = (rack, instId) => {
    window.__store.setState((st) => {
      const map = (fx) => fx.map((f) => (f.id === instId ? (({ blendArea, ...r }) => r)(f) : f))
      const c = st.composition
      return { composition: rack === 'master' ? { ...c, master: map(c.master) } : { ...c, layers: c.layers.map((l, i) => (i === 0 ? { ...l, fx: map(l.fx) } : l)) } }
    })
  }
  const fps = async (ms) => {
    const t = []
    const t0 = performance.now()
    while (performance.now() - t0 < ms) t.push(await raf())
    const d = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b)
    return { fps: (t.length - 1) / ((t.at(-1) - t[0]) / 1000), p95: d[Math.floor(d.length * 0.95)] ?? 0, max: d.at(-1) ?? 0 }
  }
  // the longest frame from now over ms, while \`act\` runs right after the first frame
  const watch = async (act, ms = 1200) => {
    const t = [await raf()]
    act()
    const t0 = performance.now()
    while (performance.now() - t0 < ms) t.push(await raf())
    let mx = 0; for (let i = 1; i < t.length; i++) mx = Math.max(mx, t[i] - t[i - 1])
    return Math.round(mx * 10) / 10
  }
  window.__fxb = { S, C, raf, frames, sleep, read, thumb, stats, diff, scopeOf, rackObj, chain, seed, unseed, clean, addUnit, removeUnits, setBA, clearBA, fps, watch, W, H }
  return true
})()`

const FX_BLENDS = [0, 19, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18] // the layers' list and order
const BLEND_NAME = { 0: 'normal', 1: 'add', 2: 'subtract', 3: 'multiply', 4: 'screen', 5: 'overlay', 6: 'soft light', 7: 'hard light', 8: 'darken', 9: 'lighten', 10: 'difference', 11: 'exclusion', 12: 'dodge', 13: 'burn', 14: 'wrap', 15: 'weave', 16: 'luma key', 17: 'consume', 18: 'lighter color', 19: '50 add' }

async function main() {
  const c = await connect()
  if (!(await c.ev('!!(window.__store && window.__comp)'))) throw new Error('not a test build')
  await c.ev(LIB)
  const gpu = await c.ev(`(() => { const gl = window.__comp.gl; const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?' })()`)
  console.log('GPU :', gpu)
  const report = { gpu, port: PORT, src: SRC, stages: {}, errors: [] }
  const errMark = () => c.errors.length
  const errSince = (m) => c.errors.slice(m)

  // the effect list : every rack FX and native node, with where each may sit
  let list
  if (opt('ids', null)) list = JSON.parse(fs.readFileSync(opt('ids'), 'utf8'))
  else {
    list = await c.ev(`(() => { const r = window.__registry; return r.fx().map((id) => ({ id, layer: r.canHost ? r.canHost({ kind: 'layer', layer: 0 }, id) : true, master: r.canHost ? r.canHost({ kind: 'master' }, id) : true })) })()`)
    fs.writeFileSync(path.join(OUT, 'ids.json'), JSON.stringify(list))
  }
  if (ONLY) list = list.filter((x) => ONLY.includes(x.id))
  const racks = []
  for (const x of list) for (const rack of ['layer', 'master']) if (x[rack]) racks.push({ id: x.id, rack })
  console.log(`${list.length} effects, ${racks.length} effect x rack pairs`)
  await c.ev(`window.__fxSwitchMs = 0, true`) // (the sweep switches every frame; the guard is tested in 'mod')

  // ── first use after launch ──
  if (STAGES.includes('first')) {
    const m = errMark()
    const r = await c.ev(`(async () => {
      const { clean, addUnit, setBA, watch, frames } = window.__fxb
      window.__fxSwitchMs = undefined
      await clean(${JSON.stringify(SRC)})
      const u = await addUnit('layer', 'fx-hue-rotate')
      await frames(30)
      const out = {}
      out.blend = await watch(() => setBA('layer', u.id, { blend: 4 }))
      out.circle = await watch(() => setBA('layer', u.id, { area: 1 }))
      out.gradient = await watch(() => setBA('layer', u.id, { area: 2 }))
      out.bright = await watch(() => setBA('layer', u.id, { area: 3 }))
      out.layer = await watch(() => setBA('layer', u.id, { area: 4, layer: 1 }))
      const v = await addUnit('master', 'fx-edge')
      await frames(30)
      out.masterDifference = await watch(() => setBA('master', v.id, { blend: 10, area: 1 }))
      window.__fxSwitchMs = 0
      return out
    })()`)
    const worst = Math.max(...Object.values(r))
    report.stages.first = { ...r, worst, errors: errSince(m) }
    console.log(`first : longest frame around each first use (ms) ${JSON.stringify(r)} -> worst ${worst} ${worst < 50 ? 'PASS' : 'FAIL'}`)
  }

  // ── every effect, every blend, every area ──
  const sheetPick = ['fx-hue-rotate', 'fx-edge', 'fx-pixelsort', 'node-feedback', 'fx-halftone', 'node-toile']
  if (STAGES.includes('sweep')) {
    const rows = []
    const ref = REF ? JSON.parse(fs.readFileSync(REF, 'utf8')) : null
    const saved = {}
    await c.ev(`window.__fxb.clean(${JSON.stringify(SRC)})`)
    // a second layer, unseen (opacity 0), for the "a layer" area : round shapes on black
    await c.ev(`(async () => { const { S, frames } = window.__fxb; S().setSourceShader(1, 'A', 'shapes'); S().setOpacity(1, 0); S().setLayerSpeed(1, 0); await frames(20); return true })()`)
    // the source drawn and still (it compiles in the background) : two reads alike
    await c.ev(`(async () => { const { read, diff, frames } = window.__fxb; for (let k = 0; k < 60; k++) { const a = read(); await frames(10); if (diff(a, read()).max === 0 && a.some((v, i) => (i & 3) !== 3 && v > 8)) return k } return -1 })()`)
    let n = 0
    for (const { id, rack } of racks) {
      n++
      const m = errMark()
      const r = await c.ev(`(async () => {
        const F = window.__fxb
        const { S, C, read, stats, diff, frames, addUnit, removeUnits, setBA, clearBA, seed, unseed, scopeOf } = F
        const rack = ${JSON.stringify(rack)}, id = ${JSON.stringify(id)}
        removeUnits('layer'); removeUnits('master')
        // the clocks set (before the dry picture : the source reads its layer's clock)
        C().layers[0].clockSec = 10; C().masterClockSec = 10
        await frames(4)
        const dry = read()
        // Math.random seeded : a first draw that repeats (deterministic effects)
        C().layers[0].clockSec = 10; C().masterClockSec = 10
        seed(1234)
        const u = await addUnit(rack, id)
        await frames(8)
        unseed()
        if (!u) return { id, rack, error: 'not added' }
        const out = { id, rack, ready: u.ready }
        const A = read(); await frames(2); const A2 = read()
        out.def = stats(A)
        out.noise = diff(A, A2).max
        out.noiseMean = diff(A, A2).mean
        out.wetVsDry = diff(A, dry).mean
        // again : remove, add, same seed and clocks (is its frame deterministic ?)
        removeUnits(rack); await frames(3)
        C().layers[0].clockSec = 10; C().masterClockSec = 10
        seed(1234)
        const u2 = await addUnit(rack, id)
        await frames(8)
        unseed()
        const B = read()
        out.det = stats(B).hash === out.def.hash
        // full cover, normal : the new pass at its identity
        setBA(rack, u2.id, { area: 1, r: 1.5, soft: 0 })
        await frames(3)
        const Fc = read()
        await frames(2)
        const B2 = read()
        out.fullVsDef = diff(Fc, B2).max
        out.fullVsDefMean = diff(Fc, B2).mean
        clearBA(rack, u2.id); await frames(2)
        const D0 = read()
        // every blend over the whole frame
        out.blends = {}
        for (const b of ${JSON.stringify(FX_BLENDS.slice(1))}) {
          setBA(rack, u2.id, { blend: b })
          await frames(3)
          const P = read(), st = stats(P)
          out.blends[b] = { mean: +st.mean.toFixed(3), black: +st.black.toFixed(3), changed: +diff(P, D0).mean.toFixed(2) }
        }
        clearBA(rack, u2.id); await frames(3)
        const wet = read()
        // the areas (normal)
        const R = 0.3, cxp = 0.5, cyp = 0.5, asp = C().w / C().h
        const inC = (x, y, k) => Math.hypot((x - cxp) * asp, y - cyp) < R * k
        out.areas = {}
        setBA(rack, u2.id, { area: 1, x: cxp, y: cyp, r: R, soft: 0 })
        await frames(3)
        let P = read()
        out.areas.circle = { outsideVsDry: diff(P, dry, (x, y) => !inC(x, y, 1.08)).max, insideVsWet: diff(P, wet, (x, y) => inC(x, y, 0.92)).mean, wetMoves: diff(wet, read(), (x, y) => inC(x, y, 0.92)).mean }
        setBA(rack, u2.id, { inv: 1 }); await frames(3); P = read()
        out.areas.circleInv = { insideVsDry: diff(P, dry, (x, y) => inC(x, y, 0.92)).max, outsideVsWet: diff(P, wet, (x, y) => !inC(x, y, 1.08)).mean }
        setBA(rack, u2.id, { inv: 0, area: 2, angle: 0, pos: 0.5, soft: 0 }); await frames(3); P = read()
        out.areas.gradient = { leftVsDry: diff(P, dry, (x) => x < 0.47).max, rightVsWet: diff(P, wet, (x) => x > 0.53).mean }
        setBA(rack, u2.id, { area: 3, lo: 0.5, hi: 1, soft: 0.25 }); await frames(3); P = read()
        out.areas.bright = { changed: +diff(P, dry).mean.toFixed(2), mean: +stats(P).mean.toFixed(3) }
        setBA(rack, u2.id, { area: 4, layer: 1, lo: 0.5, hi: 1, soft: 0.25 }); await frames(3); P = read()
        out.areas.layer = { changed: +diff(P, dry).mean.toFixed(2), mean: +stats(P).mean.toFixed(3) }
        // the area under a blend : the layer's shapes, screen
        setBA(rack, u2.id, { blend: 4 }); await frames(3)
        out.areas.layerScreen = +stats(read()).mean.toFixed(3)
        removeUnits(rack)
        await frames(2)
        return out
      })()`)
      r.errors = errSince(m)
      if (SAVE_REF) saved[`${rack}:${id}`] = { hash: r.def?.hash, det: r.det }
      if (ref) {
        const rr = ref[`${rack}:${id}`]
        r.refDet = !!rr?.det && !!r.det
        r.refSame = rr ? rr.hash === r.def?.hash : null
      }
      rows.push(r)
      if (n % 20 === 0) console.log(`  sweep ${n}/${racks.length}`)
    }
    if (SAVE_REF) fs.writeFileSync(SAVE_REF, JSON.stringify(saved))
    // verdicts
    const tol = 3 // 8-bit units : a half-float round trip
    const issues = []
    for (const r of rows) {
      if (r.error) { issues.push(`${r.rack}:${r.id} ${r.error}`); continue }
      if (!r.ready) issues.push(`${r.rack}:${r.id} not ready in 6 s`)
      if (r.errors.length) issues.push(`${r.rack}:${r.id} console : ${r.errors[0]}`)
      // the full-cover pass equals the default within the effect's own frame-to-frame noise
      // (deterministic : within the 8-bit round trip; moving : its mean within the effect's own frame-to-frame change)
      if (r.det ? r.fullVsDef > tol : r.fullVsDefMean > r.noiseMean * 1.5 + 0.5) r.fullFlag = true
      const a = r.areas
      if (a.circle.outsideVsDry > tol) issues.push(`${r.rack}:${r.id} circle : outside differs from the dry picture (${a.circle.outsideVsDry})`)
      if (a.circleInv.insideVsDry > tol) issues.push(`${r.rack}:${r.id} inverted circle : inside differs from the dry picture (${a.circleInv.insideVsDry})`)
      if (a.gradient.leftVsDry > tol) issues.push(`${r.rack}:${r.id} gradient : the left differs from the dry picture (${a.gradient.leftVsDry})`)
      for (const [b, s] of Object.entries(r.blends)) if (s.black > 0.999 && r.def.black < 0.98 && !['2', '8', '10', '11', '3', '13'].includes(b)) issues.push(`${r.rack}:${r.id} blend ${BLEND_NAME[b]} : a black frame`)
    }
    const det = rows.filter((r) => r.det)
    const refRows = rows.filter((r) => r.refDet)
    const s = {
      pairs: rows.length,
      blendStates: rows.length * (FX_BLENDS.length - 1),
      areaStates: rows.length * 6,
      deterministic: det.length,
      refCompared: refRows.length,
      refIdentical: refRows.filter((r) => r.refSame).length,
      fullCoverOverNoise: rows.filter((r) => r.fullFlag).map((r) => `${r.rack}:${r.id} (max ${r.fullVsDef} mean ${r.fullVsDefMean.toFixed(2)} vs noise ${r.noise} / ${r.noiseMean.toFixed(2)})`),
      issues
    }
    report.stages.sweep = { summary: s, rows }
    console.log(`sweep : ${s.pairs} effect x rack pairs, ${s.blendStates} blend states, ${s.areaStates} area states; deterministic ${s.deterministic}${ref ? `, vs master : ${s.refIdentical} of ${s.refCompared} byte-identical` : ''}; full-cover over noise ${s.fullCoverOverNoise.length}; issues ${issues.length}`)
    for (const i of issues.slice(0, 30)) console.log('   ! ' + i)
    for (const i of s.fullCoverOverNoise.slice(0, 15)) console.log('   ~ full cover ' + i)
  }

  // ── fps per effect at 1080p ──
  if (STAGES.includes('fps')) {
    await c.ev(`(async () => { const { S, clean, frames } = window.__fxb; await clean(${JSON.stringify(SRC)}); S().setLayerSpeed(0, 1); S().setGlobalSpeed(1); await frames(10); return true })()`)
    const size = await c.ev(`[window.__comp.w, window.__comp.h]`)
    const rows = []
    for (const { id, rack } of racks) {
      const r = await c.ev(`(async () => {
        const { addUnit, removeUnits, setBA, frames, fps } = window.__fxb
        removeUnits('layer'); removeUnits('master'); await frames(3)
        const u = await addUnit(${JSON.stringify(rack)}, ${JSON.stringify(id)})
        if (!u) return null
        await frames(20)
        const a = await fps(1000)
        setBA(${JSON.stringify(rack)}, u.id, { blend: 10, area: 1, r: 0.4 })
        await frames(10)
        const b = await fps(1000)
        return { id: ${JSON.stringify(id)}, rack: ${JSON.stringify(rack)}, def: a, ba: b }
      })()`)
      if (r) rows.push(r)
    }
    await c.ev(`(() => { window.__fxb.removeUnits('layer'); window.__fxb.removeUnits('master'); return true })()`)
    const low = rows.filter((r) => r.ba.fps < 58)
    const cost = rows.map((r) => r.def.fps - r.ba.fps)
    report.stages.fps = { size, rows, under58: low.map((r) => `${r.rack}:${r.id} ${r.def.fps.toFixed(1)} -> ${r.ba.fps.toFixed(1)}`) }
    console.log(`fps : ${size.join('x')}, ${rows.length} pairs; with blend + circle under 58 fps : ${low.length} (${low.filter((r) => r.def.fps >= 58).length} of them at 58+ by default); median cost ${cost.sort((a, b) => a - b)[cost.length >> 1].toFixed(2)} fps`)
    for (const l of report.stages.fps.under58.slice(0, 20)) console.log('   ' + l)
  }

  // ── session round trip ──
  if (STAGES.includes('session')) {
    const r = await c.ev(`(async () => {
      const { S, clean, addUnit, setBA, frames } = window.__fxb
      await clean(${JSON.stringify(SRC)})
      const a = await addUnit('layer', 'fx-hue-rotate')
      const b = await addUnit('master', 'fx-edge')
      setBA('layer', a.id, { blend: 4, area: 1, x: 0.3, y: 0.7, r: 0.25, soft: 0.6, inv: 1 })
      setBA('master', b.id, { blend: 10, area: 4, layer: 2, lo: 0.2, hi: 0.8 })
      await frames(3)
      const want = [S().composition.layers[0].fx[0].blendArea, S().composition.master.find((f) => f.shaderId === 'fx-edge').blendArea]
      const json = JSON.stringify(S().exportSession())
      S().newSession(); await frames(10)
      S().loadSession(JSON.parse(json)); await window.__fxb.sleep(2500)
      const got = [S().composition.layers[0].fx.find((f) => f.shaderId === 'fx-hue-rotate')?.blendArea, S().composition.master.find((f) => f.shaderId === 'fx-edge')?.blendArea]
      // an old session : a unit with no blendArea at all stays without one
      const old = JSON.parse(json)
      for (const f of old.composition.master) delete f.blendArea
      for (const f of old.composition.layers[0].fx) delete f.blendArea
      S().loadSession(old); await window.__fxb.sleep(2500) // (a session opens by a dissolve once its shaders are ready)
      const oldOk = S().composition.layers[0].fx.every((f) => !f.blendArea) && S().composition.master.every((f) => !f.blendArea)
      const eng = window.__comp.layers[0].rackLayer.units.map((u) => [u.shownBlend, u.shownArea])
      return { want, got, same: JSON.stringify(want) === JSON.stringify(got), oldOk, engineDefault: eng.every(([b, a]) => b === 0 && a === 0) }
    })()`)
    report.stages.session = r
    console.log(`session : round trip ${r.same ? 'PASS' : 'FAIL ' + JSON.stringify(r)}; an old session loads with no blend / area ${r.oldOk && r.engineDefault ? 'PASS' : 'FAIL'}`)
  }

  // ── undo ──
  if (STAGES.includes('undo')) {
    const r = await c.ev(`(async () => {
      const { S, clean, addUnit, setBA, sleep } = window.__fxb
      await clean(${JSON.stringify(SRC)})
      const a = await addUnit('layer', 'fx-hue-rotate')
      await sleep(1500)
      setBA('layer', a.id, { blend: 3 })
      await sleep(1500)
      setBA('layer', a.id, { area: 2, angle: 45 })
      await sleep(1500)
      const before = JSON.stringify(S().composition.layers[0].fx[0].blendArea)
      window.__undo.undo(); await sleep(300)
      const one = JSON.stringify(S().composition.layers[0].fx[0]?.blendArea ?? null)
      window.__undo.undo(); await sleep(300)
      const two = JSON.stringify(S().composition.layers[0].fx[0]?.blendArea ?? null)
      return { before, one, two }
    })()`)
    const ok = r.one === JSON.stringify({ blend: 3 }) && r.two === 'null'
    report.stages.undo = { ...r, ok }
    console.log(`undo : ${r.before} -> ${r.one} -> ${r.two} ${ok ? 'PASS' : 'FAIL'}`)
  }

  // ── morph ──
  if (STAGES.includes('morph')) {
    const r = await c.ev(`(async () => {
      const { S, C, clean, addUnit, setBA, frames, raf } = window.__fxb
      window.__fxSwitchMs = undefined
      await clean(${JSON.stringify(SRC)})
      const m = await addUnit('master', 'fx-hue-rotate')
      const l = await addUnit('layer', 'fx-edge')
      setBA('master', m.id, { area: 1, x: 0.2, r: 0.3 })
      setBA('layer', l.id, { area: 1, x: 0.2 })
      await frames(5)
      S().saveScene(); const a = S().scenes.at(-1).id
      setBA('master', m.id, { blend: 4, x: 0.8, r: 0.6 })
      setBA('layer', l.id, { x: 0.8 })
      await frames(5)
      S().saveScene(); const b = S().scenes.at(-1).id
      S().recallScene(a, { now: true, ms: 0 }); await frames(40)
      S().setMorphMs(2000)
      const t0 = performance.now()
      S().recallScene(b, { now: true })
      const samples = []
      while (performance.now() - t0 < 2600) {
        const t = await raf()
        const um = C().masterRack.index.get(m.id), ul = C().layers[0].rackLayer.index.get(l.id)
        samples.push([Math.round(t - t0), um ? +um.ba.x.toFixed(3) : null, um ? um.shownBlend : null, ul ? +ul.ba.x.toFixed(3) : null])
      }
      S().setMorphMs(0)
      window.__fxSwitchMs = 0
      return samples
    })()`)
    const mid = r.filter((s) => s[1] !== null && s[1] > 0.25 && s[1] < 0.75)
    const sw = r.find((s) => s[2] === 4)
    const lmid = r.filter((s) => s[3] !== null && s[3] > 0.25 && s[3] < 0.75)
    const ok = mid.length > 10 && sw && sw[0] > 700 && sw[0] < 1400 && lmid.length > 10
    report.stages.morph = { ok, masterEasedFrames: mid.length, blendSwitchAtMs: sw?.[0], layerEasedFrames: lmid.length, samples: r }
    console.log(`morph : master x eased over ${mid.length} frames, its blend switched at ${sw?.[0]} ms of 2000; layer x eased over ${lmid.length} frames ${ok ? 'PASS' : 'FAIL'}`)
  }

  // ── modulation, Macro, the switch guard ──
  if (STAGES.includes('mod')) {
    const r = await c.ev(`(async () => {
      const { S, C, clean, addUnit, setBA, frames, raf, sleep } = window.__fxb
      window.__fxSwitchMs = undefined
      await clean(${JSON.stringify(SRC)})
      const m = await addUnit('master', 'fx-edge')
      setBA('master', m.id, { area: 1 })
      const tX = { kind: 'fx', scope: { kind: 'master' }, instId: m.id, input: '__x' }
      const tB = { kind: 'fx', scope: { kind: 'master' }, instId: m.id, input: '__blend' }
      const tR = { kind: 'fx', scope: { kind: 'master' }, instId: m.id, input: '__r' }
      // slot 0 : a 1 Hz sine on x; slot 1 : a 10 Hz square on the blend
      window.__store.setState((st) => ({ composition: { ...st.composition, modulators: st.composition.modulators.map((mm, i) => i === 0 ? { ...mm, enabled: true, type: 'lfo', rateHz: 1, sync: 'free', shape: 'sine' } : i === 1 ? { ...mm, enabled: true, type: 'lfo', rateHz: 10, sync: 'free', shape: 'square' } : mm) } }))
      const okX = S().assignMod(0, tX, 1)
      await frames(5)
      const xs = []
      for (let i = 0; i < 60; i++) { await raf(); xs.push(C().masterRack.index.get(m.id).ba.x) }
      const baseX = S().composition.master.find((f) => f.id === m.id).blendArea?.x ?? 0.5
      const okB = S().assignMod(1, tB, 1)
      await frames(5)
      // drawn blend over 2 s : how many switches
      let sw = 0, last = C().masterRack.index.get(m.id).shownBlend, raw = 0, lastRaw = C().masterRack.index.get(m.id).ba.blend
      const t0 = performance.now()
      while (performance.now() - t0 < 2000) {
        await raf()
        const u = C().masterRack.index.get(m.id)
        if (u.shownBlend !== last) { sw++; last = u.shownBlend }
        if (u.ba.blend !== lastRaw) { raw++; lastRaw = u.ba.blend }
      }
      // Macro knob 0 on the radius
      S().toggleMetaDest(0, tR)
      window.__meta.setKnobImmediate(0, 0.9)
      await frames(5)
      const r1 = C().masterRack.index.get(m.id).ba.r
      window.__meta.setKnobImmediate(0, 0.1)
      await frames(5)
      const r2 = C().masterRack.index.get(m.id).ba.r
      window.__meta.commitKnob(0)
      const flash = C().strobeDebug()
      window.__fxSwitchMs = 0
      return { okX, okB, xMin: Math.min(...xs), xMax: Math.max(...xs), baseX, switchesDrawn: sw / 2, switchesAsked: raw / 2, r1, r2 }
    })()`)
    const ok = r.okX && r.okB && r.xMax - r.xMin > 0.2 && r.switchesDrawn <= 3.01 && r.switchesAsked > 6 && r.r1 > r.r2 + 0.5
    report.stages.mod = { ...r, ok }
    console.log(`mod : LFO on x ${r.xMin.toFixed(2)}..${r.xMax.toFixed(2)} (base ${r.baseX}); blend under a 10 Hz square asked ${r.switchesAsked}/s, drawn ${r.switchesDrawn}/s; Macro on the radius ${r.r1.toFixed(2)} / ${r.r2.toFixed(2)} ${ok ? 'PASS' : 'FAIL'}`)
  }

  // ── OSC ──
  if (STAGES.includes('osc')) {
    const r = await c.ev(`(async () => {
      const { S, clean, addUnit, frames } = window.__fxb
      await clean(${JSON.stringify(SRC)})
      const a = await addUnit('layer', 'fx-hue-rotate')
      const b = await addUnit('master', 'fx-edge')
      const o = window.__osc
      o('/opsia/layer1/fx/1/unit/blend', [{ type: 's', value: 'screen' }])
      o('/opsia/layer1/fx/1/unit/area', [{ type: 'i', value: 1 }])
      o('/opsia/layer1/fx/1/unit/radius', [{ type: 'f', value: 0.5 }])
      o('/opsia/layer1/fx/1/unit/invert', [{ type: 'f', value: 1 }])
      o('/opsia/layer1/fx/1/unit/mix', [{ type: 'f', value: 0.4 }])
      o('/opsia/master/fx/1/unit/blend', [{ type: 'f', value: 1 }])
      o('/opsia/master/fx/1/unit/area', [{ type: 's', value: 'layer' }])
      o('/opsia/master/fx/1/unit/layer', [{ type: 'i', value: 3 }])
      o('/opsia/master/context/unit/area', [{ type: 's', value: 'gradient' }])
      o('/opsia/master/context/unit/angle', [{ type: 'f', value: 0.25 }])
      await frames(3)
      const l = S().composition.layers[0].fx[0], m = S().composition.master.find((f) => f.id === b.id), cx = S().composition.master.find((f) => f.shaderId === 'fx-context')
      return { layer: l.blendArea, opacity: l.opacity, master: m.blendArea, context: cx.blendArea }
    })()`)
    const ok = r.layer?.blend === 4 && r.layer?.area === 1 && Math.abs(r.layer?.r - 0.75) < 1e-6 && r.layer?.inv === 1 && Math.abs(r.opacity - 0.4) < 1e-6 &&
      r.master?.blend === 18 && r.master?.area === 4 && r.master?.layer === 2 && r.context?.area === 2 && Math.abs(r.context?.angle - 90) < 1e-6
    report.stages.osc = { ...r, ok }
    console.log(`osc : ${ok ? 'PASS' : 'FAIL ' + JSON.stringify(r)}`)
  }

  // ── Randomize x20 ──
  if (STAGES.includes('rand')) {
    const r = await c.ev(`(async () => {
      const { S, C, clean, addUnit, setBA, sleep, raf } = window.__fxb
      window.__fxSwitchMs = undefined
      await clean(${JSON.stringify(SRC)})
      if (!S().composition.master.some((f) => f.locked && f.enabled)) S().toggleFinishing()
      S().setGlobalSpeed(1); S().setLayerSpeed(0, 1)
      S().setStrobeSafe(0.35)
      S().setMorphMs(1000)
      let maxWin = 0, dealtSet = 0, frames = 0, longest = 0; const per = []
      for (let i = 0; i < 20; i++) {
        S().randomize('all')
        const t0 = performance.now(); let prev = t0, worst = 0
        while (performance.now() - t0 < 1500) {
          const t = await raf(); worst = Math.max(worst, t - prev); longest = Math.max(longest, t - prev); prev = t; frames++
          if (frames % 6 === 0) { const d = C().strobeDebug(); if (d) maxWin = Math.max(maxWin, d.windows) }
        }
        const c = S().composition
        const all = [...c.master, ...(c.background?.fx ?? []), ...c.layers.flatMap((l) => [...l.fx, ...l.sourceAFx, ...l.sourceBFx, ...(l.loopFx ?? [])])]
        dealtSet += all.filter((f) => f.blendArea).length
        per.push(Math.round(worst))
      }
      S().setMorphMs(0); S().setStrobeSafe(0)
      window.__fxSwitchMs = 0
      return { presses: 20, maxEngagedWindows: maxWin, unitsWithBlendArea: dealtSet, longestFrame: Math.round(longest), perPress: per }
    })()`)
    const ok = r.unitsWithBlendArea > 0
    report.stages.rand = { ...r, ok }
    console.log(`rand : 20 presses, units dealt a blend or an area : ${r.unitsWithBlendArea}, flash safety engaged windows (max) ${r.maxEngagedWindows}, longest frame ${r.longestFrame} ms (per press ${r.perPress.join(' ')}) ${ok ? 'PASS' : 'CHECK'}`)
  }

  // ── the dome ──
  if (STAGES.includes('dome')) {
    const r = await c.ev(`(async () => {
      const { S, C, clean, addUnit, setBA, frames, fps, thumb } = window.__fxb
      await clean(${JSON.stringify(SRC)})
      S().setLayerSpeed(0, 1); S().setGlobalSpeed(1)
      const prev = S().dome
      S().setDome({ enabled: true, mode: 'fisheye', fit: 'fill', res: 2048 })
      await frames(90)
      const a = await addUnit('layer', 'fx-hue-rotate'), b = await addUnit('master', 'fx-edge')
      await frames(20)
      const f0 = await fps(1500)
      setBA('layer', a.id, { blend: 4, area: 1, r: 0.35, soft: 0.4 })
      setBA('master', b.id, { blend: 10, area: 2, angle: 30 })
      await frames(30)
      const f1 = await fps(1500)
      const png = thumb(512, 512).toDataURL('image/png')
      const size = [C().canvas.width, C().canvas.height]
      S().setDome({ ...prev, enabled: false })
      await frames(60)
      return { size, f0, f1, png }
    })()`)
    fs.writeFileSync(path.join(OUT, 'dome.png'), Buffer.from(r.png.split(',')[1], 'base64'))
    delete r.png
    report.stages.dome = r
    console.log(`dome : master ${r.size.join('x')}, default ${r.f0.fps.toFixed(1)} fps (p95 ${r.f0.p95.toFixed(1)}), with screen in a circle + difference along a gradient ${r.f1.fps.toFixed(1)} fps (p95 ${r.f1.p95.toFixed(1)}) -> dome.png`)
  }

  // ── contact sheets ──
  if (STAGES.includes('sheet')) {
    const sheets = await c.ev(`(async () => {
      const { S, clean, addUnit, removeUnits, setBA, frames, thumb } = window.__fxb
      await clean(${JSON.stringify(SRC)})
      S().setSourceShader(1, 'A', 'shapes'); S().setOpacity(1, 0); S().setLayerSpeed(1, 0)
      await frames(20)
      const TW = 192, TH = 108, LAB = 14
      const sheet = (rows, cols, cells) => {
        const c = document.createElement('canvas'); c.width = 110 + cols.length * (TW + 4); c.height = 20 + rows.length * (TH + LAB + 4)
        const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height); g.font = '11px monospace'; g.fillStyle = '#ddd'
        cols.forEach((t, j) => g.fillText(t, 110 + j * (TW + 4), 14))
        rows.forEach((t, i) => { g.fillStyle = '#ddd'; g.fillText(t.slice(0, 15), 2, 20 + i * (TH + LAB + 4) + TH / 2) })
        for (const [i, j, img] of cells) g.drawImage(img, 110 + j * (TW + 4), 20 + i * (TH + LAB + 4))
        return c.toDataURL('image/png')
      }
      const pick = ${JSON.stringify(sheetPick)}
      const blends = ${JSON.stringify(FX_BLENDS)}, names = ${JSON.stringify(FX_BLENDS.map((b) => BLEND_NAME[b]))}
      const out = {}
      for (const rack of ['layer', 'master']) {
        // blends
        let cells = []
        for (let i = 0; i < pick.length; i++) {
          removeUnits('layer'); removeUnits('master'); await frames(2)
          const u = await addUnit(rack, pick[i]); if (!u) continue
          await frames(10)
          for (let j = 0; j < blends.length; j++) { setBA(rack, u.id, { blend: blends[j] }); await frames(3); cells.push([i, j, thumb()]) }
        }
        out['blends-' + rack] = sheet(pick, names, cells)
        // areas
        const areas = [['dry', null], ['whole', {}], ['circle', { area: 1, r: 0.3, soft: 0.3 }], ['circle inv', { area: 1, r: 0.3, soft: 0.3, inv: 1 }], ['gradient 30', { area: 2, angle: 30, pos: 0.5, soft: 0.3 }], ['its bright', { area: 3, lo: 0.5, hi: 1, soft: 0.25 }], ['its dark', { area: 3, lo: 0, hi: 0.4, soft: 0.25 }], ['layer 2', { area: 4, layer: 1, lo: 0.5, hi: 1, soft: 0.25 }], ['layer 2 screen', { area: 4, layer: 1, blend: 4 }]]
        cells = []
        for (let i = 0; i < pick.length; i++) {
          removeUnits('layer'); removeUnits('master'); await frames(2)
          cells.push([i, 0, (await frames(3), thumb())])
          const u = await addUnit(rack, pick[i]); if (!u) continue
          await frames(10)
          for (let j = 1; j < areas.length; j++) {
            window.__store.setState((st) => { const map = (fx) => fx.map((f) => (f.id === u.id ? (({ blendArea, ...r }) => r)(f) : f)); const c = st.composition; return { composition: rack === 'master' ? { ...c, master: map(c.master) } : { ...c, layers: c.layers.map((l, k) => (k === 0 ? { ...l, fx: map(l.fx) } : l)) } } })
            setBA(rack, u.id, areas[j][1]); await frames(3); cells.push([i, j, thumb()])
          }
        }
        out['areas-' + rack] = sheet(pick, areas.map((a) => a[0]), cells)
      }
      // every effect : default | screen inside a circle (layer rack, then master)
      const ids = window.__registry.fx()
      for (const rack of ['layer', 'master']) {
        const can = (id) => !window.__registry.canHost || window.__registry.canHost(rack === 'master' ? { kind: 'master' } : { kind: 'layer', layer: 0 }, id)
        const use = ids.filter(can)
        const per = 8
        const rows = Math.ceil(use.length / per)
        const c = document.createElement('canvas'); c.width = per * 2 * 100 + per * 6; c.height = rows * 70
        const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height); g.font = '10px monospace'
        for (let k = 0; k < use.length; k++) {
          removeUnits('layer'); removeUnits('master'); await frames(2)
          const u = await addUnit(rack, use[k]); if (!u) continue
          await frames(8)
          const x = (k % per) * 206, y = Math.floor(k / per) * 70
          g.drawImage(thumb(100, 56), x, y + 12)
          setBA(rack, u.id, { blend: 4, area: 1, r: 0.32, soft: 0.3 }); await frames(3)
          g.drawImage(thumb(100, 56), x + 101, y + 12)
          g.fillStyle = '#ddd'; g.fillText(use[k].replace(/^(fx|node)-/, ''), x + 2, y + 10)
        }
        out['every-' + rack] = c.toDataURL('image/png')
      }
      removeUnits('layer'); removeUnits('master')
      return out
    })()`)
    for (const [k, v] of Object.entries(sheets)) fs.writeFileSync(path.join(OUT, `sheet-${k}.png`), Buffer.from(v.split(',')[1], 'base64'))
    console.log(`sheets : ${Object.keys(sheets).map((k) => `sheet-${k}.png`).join(', ')}`)
  }

  report.errors = c.errors
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1))
  console.log(`console errors over the whole run : ${c.errors.length}${c.errors.length ? ' : ' + c.errors.slice(0, 5).join(' | ') : ''}`)
  console.log('report : ' + path.join(OUT, 'report.json'))
  c.close()
  process.exit(0)
}
main().catch((e) => { console.error(e); process.exit(1) })
