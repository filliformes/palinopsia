// Transitions, measured : does the picture keep moving when a scene is recalled,
// a Randomize lands, a layer's dice rolls? Runs in an ISOLATED test copy (never
// the user's app) and prints one line per trigger.
//
//   OPSIA_UNTHROTTLED=1 bash tools/test-build.sh 9557        (the copy, from this checkout)
//   node tools/transition-probe.cjs                          the copy's current session
//   node tools/transition-probe.cjs --session <file.opsia.json> --reps 4 --picture
//   bash tools/test-build.sh 9557 stop
//
// Options : --port 9557 · --reps 3 · --post 2200 (ms watched after each trigger)
//           --picture : also read the shown frame back each frame (a 48 px async
//           readback) to tell a held picture from a moving one. The readback
//           itself costs frame time : read the frame columns without it.
//           --paths recall,recall0,wipe,rand,rand0,dice (the default : all)
//           --sweep : FIRST USE of every source (on layer 2) and every effect (on
//           layer 1's rack) in the registry, one after the other, each watched for
//           --post ms (default 900 here) : the frame each one costs when it first
//           plays in this run. Run it on a fresh launch (after the warm-up).
//           --only <id,...> : the sweep on these ids only
//           --deep : the effects in every rack (source, layer, Loop, Background, Master)
//           --mix <n> : n Randomize / dice triggers in turn (Randomize at Morph 1 s, at
//           Morph 0, a layer's dice on L0, on L1), the way a show deals them : the
//           worst frame, how many went over 50 ms, and the programs each one LINKED
//           (links = a deal that relinked what the launch warm-up had made : the GPU
//           process waits on those loads, no long task in the page). Run it on a fresh
//           launch after the warm-up; target : worst under ~50 ms, links ~0.
//
// Columns : max = the longest frame (ms) from the trigger on, >20 / >33 = frames
// over 20 / 33 ms, long = long tasks (> 50 ms, PerformanceObserver), hold = how
// long the engine itself held a still frame (sceneHold / a freeze), still =
// (with --picture) the longest run of identical frames after the trigger (a
// static scene reads still too : compare with `before`, the same run before the
// trigger). Target (2026-11-29) : max under ~35 ms, long 0, hold 0-1 frame.
//
// Why : scene changes froze the picture three times in this app's life (the
// ANGLE deferred compile, the frozen crossfade snapshot, then link waits on cache
// hits : engine/isfAsync.ts). This is the check the next audit re-runs.

const fs = require('fs')
const argv = process.argv.slice(2)
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1] }
const has = (k) => argv.includes('--' + k)
const PORT = Number(opt('port', process.env.PORT || 9557))
const REPS = Number(opt('reps', 3))
const POST = Number(opt('post', 2200))
const PATHS = String(opt('paths', 'recall,recall0,wipe,rand,rand0,dice')).split(',')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// The in-page probe : rAF deltas, long tasks, engine holds, and (picture) a tiny
// async readback of the shown frame, mean abs difference to the one before.
const PROBE = `(() => {
  window.__transitionProbe = async (trigger, { pre = 700, post = 2200, edge = 0 } = {}) => {
    const frames = [], longs = [], held = [], caps = [], kicked = []
    const links0 = window.__tpLinks || 0
    let po = null
    try { po = new PerformanceObserver((l) => { for (const e of l.getEntries()) longs.push({ t: e.startTime, d: e.duration }) }); po.observe({ type: 'longtask' }) } catch {}
    let prev = null, tTrig = -1
    const t0 = performance.now()
    await new Promise((res) => {
      const f = () => {
        const now = performance.now()
        frames.push(now)
        const c = window.__comp
        if (c.sceneHold || (c.freezeActive && c.freezeCaptured)) held.push(now)
        if (edge > 0) {
          try {
            if (c.captureKick('tprobe', 'rgbx', edge)) kicked.push(now)
            let fr
            while ((fr = c.captureHarvest('tprobe'))) {
              const t = kicked.shift(), a = new Uint8Array(fr.buf), n = fr.w * 4
              const cur = new Uint8Array(fr.w * fr.rows * 4)
              for (let y = 0; y < fr.rows; y++) cur.set(a.subarray(y * fr.stride, y * fr.stride + n), y * n)
              let d = -1
              if (prev && prev.length === cur.length) { let s = 0; for (let i = 0; i < cur.length; i++) if ((i & 3) !== 3) s += Math.abs(cur[i] - prev[i]); d = s / ((cur.length * 3) / 4) }
              prev = cur
              caps.push({ t, d })
              c.captureRecycle('tprobe', fr.buf)
            }
          } catch {}
        }
        if (now - t0 < pre + post) requestAnimationFrame(f); else res()
      }
      requestAnimationFrame(f)
      setTimeout(() => { tTrig = performance.now(); try { trigger() } catch (e) { console.error('trigger', e) } }, pre)
    })
    po?.disconnect()
    try { window.__comp.captureRelease('tprobe') } catch {}
    const d = []
    for (let i = 1; i < frames.length; i++) d.push({ t: frames[i], d: frames[i] - frames[i - 1] })
    const after = d.filter((x) => x.t >= tTrig - 20)
    const still = (list) => { let best = 0, s = null; for (const c of list) { if (c.d < 0) continue; if (c.d <= 0.02) { if (s === null) s = c.t } else if (s !== null) { best = Math.max(best, c.t - s); s = null } } return Math.round(best) }
    const h = held.filter((t) => t >= tTrig - 20)
    const lt = longs.filter((l) => l.t + l.d >= tTrig - 20)
    return {
      max: Math.round(Math.max(0, ...after.map((x) => x.d))),
      o20: after.filter((x) => x.d > 20).length,
      o33: after.filter((x) => x.d > 33).length,
      long: lt.length,
      longMax: Math.round(Math.max(0, ...lt.map((l) => l.d))),
      hold: h.length ? Math.round(h[h.length - 1] - h[0] + 16) : 0,
      links: (window.__tpLinks || 0) - links0,
      still: edge > 0 ? still(caps.filter((c) => c.t >= tTrig)) : null,
      before: edge > 0 ? still(caps.filter((c) => c.t < tTrig)) : null
    }
  }
  // every program linked from here on is counted (a deal should link nothing new)
  if (!window.__tpLinkWrapped) {
    window.__tpLinkWrapped = true
    window.__tpLinks = 0
    const o = WebGL2RenderingContext.prototype.linkProgram
    WebGL2RenderingContext.prototype.linkProgram = function (p) {
      window.__tpLinks++
      // (--verbose : who linked it)
      if (window.__tpLinkLog) window.__tpLinkLog.push((new Error().stack || '').split('\\n').slice(2, 6).map((l) => l.trim().replace(/^at /, '').replace(/ \\(.*\\)$/, '')).join(' < '))
      return o.call(this, p)
    }
  }
  return 1
})()`

async function connect() {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()
  const t = list.find((p) => p.type === 'page' && !/#output|^about:/.test(p.url))
  if (!t) throw new Error(`no test copy on port ${PORT}`)
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0
  const pend = new Map()
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } })
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, (m) => (m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result))); ws.send(JSON.stringify({ id: i, method, params })) })
  return {
    async ev(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
      return r.result.value
    },
    close: () => ws.close()
  }
}

;(async () => {
  const c = await connect()
  if (!(await c.ev('!!(window.__store && window.__comp)'))) throw new Error('not a test build (no window.__store / __comp)')
  await c.ev(PROBE)
  const sess = opt('session', null)
  if (sess) {
    await c.ev(`window.__probeSession = ${fs.readFileSync(sess, 'utf8')}; 1`)
    await c.ev('window.__store.getState().loadSession(window.__probeSession); 1')
    await sleep(9000)
  }
  const edge = has('picture') ? 48 : 0
  const S = (js) => c.ev(`(() => { const st = window.__store.getState(); ${js} })()`)
  const restore = await S('return { morph: st.morphMs, tr: st.transition.kind }')
  const ids = await S('return st.scenes.map((s) => s.id)')
  const rows = []
  const run = async (label, trig) => {
    const r = await c.ev(`window.__transitionProbe(() => { ${trig} }, { post: ${POST}, edge: ${edge} })`)
    rows.push({ label, ...r })
    console.log(label.padEnd(22), `max ${String(r.max).padStart(4)} ms  >20 ${String(r.o20).padStart(2)}  >33 ${String(r.o33).padStart(2)}  long ${r.long}${r.long ? ` (${r.longMax} ms)` : ''}  hold ${r.hold} ms  links ${r.links}` + (edge ? `  still ${r.still} ms (before ${r.before})` : ''))
    await sleep(500)
  }
  if (has('sweep')) {
    const only = opt('only', null)?.split(',')
    const reg = await c.ev('({ sources: window.__registry.sources(), fx: window.__registry.fx() })')
    const post = Number(opt('post', 900))
    const pick = (l) => (only ? l.filter((x) => only.includes(x)) : l)
    await S('st.setMorphMs(0); st.setStrobeSafe(0); return 1')
    const bad = []
    const sweep = async (label, trig, after) => {
      const r = await c.ev(`window.__transitionProbe(() => { ${trig} }, { pre: 300, post: ${post}, edge: 0 })`)
      if (after) await S(after)
      const line = `${label.padEnd(30)} max ${String(r.max).padStart(4)} ms  long ${r.long}${r.long ? ` (${r.longMax})` : ''}`
      if (r.max > 50 || r.long) { bad.push(line); console.log(line, ' <-') } else if (has('verbose')) console.log(line)
      rows.push({ label, ...r })
    }
    for (const id of pick(reg.sources)) await sweep(`source ${id}`, `window.__store.getState().setSourceShader(1, 'A', ${JSON.stringify(id)})`)
    await S("st.setSourceShader(1, 'A', null); return 1")
    // --deep : every effect in the other racks too (a source's own rack, the Loop
    // rack, the Background's and the Master's), where Randomize also deals them
    const scopes = has('deep')
      ? [['layer', "{ kind: 'layer', layer: 0 }", 'st.composition.layers[0].fx'], ['sourceA', "{ kind: 'sourceA', layer: 0 }", 'st.composition.layers[0].sourceAFx'],
         ['loop', "{ kind: 'loop', layer: 0 }", 'st.composition.layers[0].loopFx'], ['background', "{ kind: 'background' }", 'st.composition.background.fx'], ['master', "{ kind: 'master' }", 'st.composition.master']]
      : [['layer', "{ kind: 'layer', layer: 0 }", 'st.composition.layers[0].fx']]
    for (const [name, scope, list] of scopes) {
      for (const id of pick(reg.fx)) {
        await sweep(`fx ${id} (${name})`, `window.__store.getState().addFx(${scope}, ${JSON.stringify(id)})`,
          `const l = ${list} || []; const f = l.filter((x) => x.shaderId === ${JSON.stringify(id)} && !x.locked).at(-1); if (f) st.removeFx(${scope}, f.id); return 1`)
      }
    }
    console.log(`sweep : ${rows.length} first uses, ${bad.length} over 50 ms or with a long task; worst ${Math.max(...rows.map((r) => r.max))} ms`)
    await S(`st.setMorphMs(${restore.morph}); return 1`)
    c.close()
    process.exit(0)
  }
  if (opt('mix', null)) {
    const n = Number(opt('mix'))
    if (has('verbose')) await c.ev('window.__tpLinkLog = []; 1')
    const turns = [['rand', 1000, 'fire:randomize'], ['rand0', 0, 'fire:randomize'], ['dice L0', 1000, 'rand:layer:0'], ['dice L1', 1000, 'rand:layer:1']]
    for (let i = 0; i < n; i++) {
      const [label, ms, key] = turns[i % turns.length]
      await S(`st.setMorphMs(${ms}); return 1`)
      const r = await c.ev(`window.__transitionProbe(() => { document.querySelector('[data-dice="${key}"]')?.click() }, { pre: 500, post: ${POST}, edge: 0 })`)
      rows.push({ label, ...r })
      console.log(`${String(i).padStart(3)} ${label.padEnd(8)} max ${String(r.max).padStart(4)} ms  long ${r.long}${r.long ? ` (${r.longMax})` : ''}  links ${r.links}` + (r.max > 50 ? '  <-' : ''))
      if (has('verbose')) for (const l of await c.ev('window.__tpLinkLog.splice(0)')) console.log('      link ' + l)
      await sleep(400)
    }
    const mx = rows.map((r) => r.max).sort((a, b) => a - b)
    console.log(`mix : ${rows.length} triggers, worst ${mx.at(-1)} ms, median ${mx[mx.length >> 1]} ms, over 50 ms ${rows.filter((r) => r.max > 50).length}, long tasks ${rows.filter((r) => r.long).length}, programs linked ${rows.reduce((a, r) => a + r.links, 0)}`)
    await S(`st.setMorphMs(${restore.morph}); return 1`)
    if (opt('json', null)) fs.writeFileSync(opt('json'), JSON.stringify(rows, null, 1))
    c.close()
    process.exit(0)
  }
  const recall = (i) => `window.__store.getState().recallScene(${JSON.stringify(ids[i % ids.length])}, { now: true })`
  const click = (key) => `document.querySelector('[data-dice="${key}"]')?.click()`
  for (const p of PATHS) {
    if (p.startsWith('recall') || p === 'wipe') {
      if (ids.length < 2) { console.log(`${p} : the session has fewer than 2 scenes, skipped`); continue }
      await S(`st.setMorphMs(${p === 'recall0' ? 0 : 1000}); st.setTransition({ kind: '${p === 'wipe' ? 'wipe' : 'dissolve'}' }); return 1`)
      for (let i = 0; i < REPS; i++) await run(`${p} #${i}`, recall(i * 3 + 1))
    }
    if (p === 'rand' || p === 'rand0') {
      await S(`st.setMorphMs(${p === 'rand0' ? 0 : 1000}); return 1`)
      for (let i = 0; i < REPS; i++) await run(`${p} #${i}`, click('fire:randomize'))
    }
    if (p === 'dice') {
      await S('st.setMorphMs(1000); return 1')
      for (let i = 0; i < REPS; i++) await run(`dice L${i % 2} #${i}`, click(`rand:layer:${i % 2}`))
    }
  }
  await S(`st.setMorphMs(${restore.morph}); st.setTransition({ kind: '${restore.tr}' }); return 1`)
  if (opt('json', null)) fs.writeFileSync(opt('json'), JSON.stringify(rows, null, 1))
  const worst = Math.max(...rows.map((r) => r.max))
  console.log(`worst frame ${worst} ms over ${rows.length} triggers`)
  c.close()
  process.exit(0)
})().catch((e) => { console.error(e.message || e); process.exit(1) })
