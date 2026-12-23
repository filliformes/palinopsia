// Assemble : the automatic experimental editor (right column tab).
//
// Mosaïque's workflow, carried to video : point it at a folder, let it segment
// and analyse every film into a point cloud, shape HOW clips should follow one
// another, then generate. The result is an edit decision list played live by an
// Assemble layer source, so it lands in the instrument like any other picture
// and takes the whole FX stack on top.

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CURVE_SHAPES,
  DESCRIPTORS,
  DESC_LABELS,
  VISUAL_DESC_N,
  TRAJ_SHAPES_A,
  FORM_PRESETS,
  JOIN_MODES,
  INSIDE_MODES,
  type InsideMode,
  CUT_BEATS,
  fmtBeats,
  type JoinMode,
  cleanForm,
  type Assemblage,
  type AssembleClip,
  type AssembleParams,
  type CurveShape,
  type MatchMode,
  type FollowKind,
  type TrajShapeA
} from '@shared/assemble'
import { curveAt, cutFromT, edlDuration, fmtCut, generate, resampleStroke, tFromCut, trajMapPoint } from '../assemble/match'
import { videoKey, videoPlayheads } from '../engine/videoState'
import { liveDescriptor } from '../assemble/liveMatch'
import { assemblageOfSlot, NEW_EDIT_NAME, sameFolder } from '../assemble/place'
import { useStore } from '../store'
import { ConfirmModal } from './PromptModal'
import { showToast } from './Toast'
import { DiceButton } from './DiceButton'
import { ASSEMBLE_VARY } from '../fireKeys'
import { analyzeCorpus } from '../assemble/corpus'

// Canvas can't read CSS variables : resolve the theme's accent ("r g b") once per draw.
const accentRgb = (): string =>
  `rgb(${(getComputedStyle(document.documentElement).getPropertyValue('--c-accent').trim() || '214 160 70').split(/\s+/).join(',')})`

const fmt = (s: number): string =>
  s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${s.toFixed(1)}s`

export function AssemblePanel(): JSX.Element {
  const folder = useStore((s) => s.assembleFolder)
  const corpus = useStore((s) => s.assembleCorpus)
  const map = useStore((s) => s.assembleMap)
  const params = useStore((s) => s.assembleParams)
  const setParams = useStore((s) => s.setAssembleParams)
  const recursive = useStore((s) => s.assembleRecursive)
  const setRecursive = useStore((s) => s.setAssembleRecursive)
  const busy = useStore((s) => s.assembleBusy)
  const setBusy = useStore((s) => s.setAssembleBusy)
  const assemblages = useStore((s) => s.assemblages)
  const saveAssemblage = useStore((s) => s.saveAssemblage)
  const deleteAssemblage = useStore((s) => s.deleteAssemblage)
  const setSourceAssemble = useStore((s) => s.setSourceAssemble)
  const selection = useStore((s) => s.selection)

  // The edit currently on the bench : generated but not necessarily saved.
  const [draft, setDraft] = useState<Assemblage | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const [showWeights, setShowWeights] = useState(false)

  // Where a generated / recalled assemblage lands. Follows the selection when
  // one is a source, so "select a slot, hit generate" does the obvious thing.
  const target =
    selection?.type === 'source' ? { layer: selection.layer, slot: selection.slot } : { layer: 0, slot: 'A' as const }

  // The bench follows the edit the target slot plays : one cut from the
  // Inspector (new / vary, or the menu) lands here too, so it can be named,
  // saved, varied and exported like one generated here.
  const slotEditId = useStore((s) => {
    const l = s.composition.layers[target.layer]
    const sl = target.slot === 'A' ? l?.sourceA : l?.sourceB
    return sl?.kind === 'assemble' ? (sl.mediaId ?? null) : null
  })
  // the clips the target slot plays (its locks included) : the map draws them
  const slotClips = useStore((s) => {
    const l = s.composition.layers[target.layer]
    const sl = target.slot === 'A' ? l?.sourceA : l?.sourceB
    return sl?.kind === 'assemble' ? (sl.edl ?? null) : null
  })
  useEffect(() => {
    if (!slotEditId || draft?.id === slotEditId) return
    const l = useStore.getState().composition.layers[target.layer]
    const a = assemblageOfSlot(target.slot === 'A' ? l?.sourceA : l?.sourceB)
    if (!a) return
    setDraft(a)
    setName(a.name === NEW_EDIT_NAME ? '' : a.name)
    setErr('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotEditId])

  // ── Corpus ────────────────────────────────────────────────────────────
  async function pickFolder(): Promise<void> {
    const f = await window.api.assemblePickFolder()
    if (f) void analyze(f)
  }

  async function analyze(f: string): Promise<void> {
    setErr('')
    const e = await analyzeCorpus(f)
    if (e) setErr(e)
  }

  // Re-open the last corpus on first visit : the on-disk cache makes this near
  // instant, so the tab is never empty just because the app restarted. (It is
  // usually read already : the app reads it from the cache after launch.)
  const tried = useRef(false)
  useEffect(() => {
    if (tried.current || corpus || !folder || busy) return
    tried.current = true
    void analyze(folder)
  }, [folder, corpus, busy])

  // ── Generate / vary ───────────────────────────────────────────────────
  function build(seed: number, label?: string): Assemblage | null {
    if (!corpus || !corpus.units.length) {
      setErr('Analyze a folder first.')
      return null
    }
    const clips = generate({
      corpus,
      params,
      seed,
      map,
      liveTarget: params.mode === 'live' ? liveDescriptor() : null
    })
    if (!clips.length) {
      setErr('The corpus produced no clips : try loosening the matching.')
      return null
    }
    const a: Assemblage = {
      id: `asm-${seed.toString(36)}-${Date.now().toString(36)}`,
      // Never blank : the Inspector and the layer list show it.
      name: label || name.trim() || NEW_EDIT_NAME,
      clips,
      seed,
      params: { ...params },
      folder: corpus.folder,
      createdAt: Date.now()
    }
    setErr('')
    setDraft(a)
    // Put it straight on the target slot : you want to SEE it immediately.
    setSourceAssemble(target.layer, target.slot, a)
    return a
  }

  const doGenerate = (): void => void build((Math.random() * 2 ** 32) >>> 0)
  // Variation keeps the recipe and re-rolls the dice, exactly like the
  // instrument's Vary button : same intent, new siblings.
  const doVary = (): void => {
    if (!draft) return void doGenerate()
    // A sibling only comes from the edit's own folder : with another one loaded
    // the cut is a new edit (it does not take the old name), and says so.
    const elsewhere = !!corpus && !sameFolder(draft.folder, corpus.folder)
    if (elsewhere) setName('')
    const a = build((draft.seed + 1 + ((Math.random() * 1000) | 0)) >>> 0, elsewhere ? NEW_EDIT_NAME : draft.name)
    if (a && elsewhere) showToast('That edit comes from another folder : this is a new edit cut from the loaded one.', 'ok', 5000)
  }

  // Into the bank under the typed name; the slot playing it takes the name too
  // (the Inspector and the layer list show it).
  function saveDraft(): void {
    if (!draft || !name.trim()) return
    const a = { ...draft, name: name.trim() }
    saveAssemblage(a)
    setDraft(a)
    if (slotEditId === a.id) setSourceAssemble(target.layer, target.slot, a)
  }

  async function doExport(): Promise<void> {
    if (!draft) return
    setBusy({ label: 'rendering…', pct: 0 })
    const off = window.api.onAssembleExportProgress((p) => setBusy({ label: 'rendering…', pct: p.pct }))
    try {
      const r = await window.api.assembleExport(draft.clips, draft.name || 'assemblage')
      setErr(r.ok ? `saved → ${r.path}` : (r.error ?? 'export failed'))
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      off()
      setBusy(null)
    }
  }

  const units = corpus?.units.length ?? 0
  const nLayers = useStore((s) => s.composition.layers.length)
  const nLayerList = Array.from({ length: nLayers }, (_, i) => i)

  return (
    <div className="flex min-w-0 flex-col gap-2 text-[11px]">
      {/* ── Corpus ── */}
      <Box title="corpus">
        <div className="flex min-w-0 items-center gap-1.5">
          <button className="btn shrink-0 px-2 py-0.5 text-[11px]" onClick={pickFolder} disabled={!!busy}>
            folder…
          </button>
          <span className="min-w-0 flex-1 truncate font-mono text-[9px] text-muted" title={folder}>
            {folder || 'no folder chosen'}
          </span>
          {!!folder && (
            <button
              className="shrink-0 font-mono text-[10px] text-muted hover:text-accent"
              onClick={() => void analyze(folder)}
              disabled={!!busy}
              title="Re-analyze (picks up new or changed files)"
            >
              ↻
            </button>
          )}
        </div>
        {busy && (
          <div className="flex min-w-0 items-center gap-1.5">
            <div className="h-1 min-w-0 flex-1 overflow-hidden rounded bg-panel3">
              <div className="h-full bg-accent transition-all" style={{ width: `${busy.pct}%` }} />
            </div>
            <span className="shrink-0 truncate font-mono text-[9px] text-muted">{busy.label}</span>
          </div>
        )}
        {!!units && !busy && (
          <div className="font-mono text-[9px] text-muted">
            <span className="text-accent">{units}</span> units from{' '}
            <span className="text-text">{corpus?.files}</span> file{corpus?.files === 1 ? '' : 's'} ·{' '}
            {fmt(corpus?.units.reduce((s, u) => s + u.dur, 0) ?? 0)} of material
          </div>
        )}
        <label
          className="flex cursor-pointer items-center gap-1.5 self-start font-mono text-[9px] text-muted hover:text-text"
          title="Read the folder's subfolders too (up to six levels; hidden folders and links to folders are left out). Takes effect at the next read : ↻"
        >
          <input type="checkbox" checked={recursive} onChange={(e) => setRecursive(e.target.checked)} disabled={!!busy} />
          include subfolders
        </label>
        {!!corpus?.unread && !busy && (
          <button
            className="self-start font-mono text-[9px] text-accent2 hover:text-accent"
            onClick={() => void analyze(folder)}
            title="Read at launch from the cache only : these files are new or changed since, and wait to be analysed"
          >
            {corpus.unread} new file{corpus.unread === 1 ? '' : 's'} not read yet : ↻ read {corpus.unread === 1 ? 'it' : 'them'}
          </button>
        )}
        {!!corpus?.skipped?.length && !busy && (
          <div
            className="font-mono text-[9px] text-danger"
            title={corpus.skipped.map((k) => `${k.file} : ${k.why}`).join('\n')}
          >
            {corpus.skipped.length} file{corpus.skipped.length === 1 ? '' : 's'} could not be read (point here for which and why)
          </div>
        )}
        {!!err && <div className="break-words font-mono text-[9px] text-danger">{err}</div>}
      </Box>

      {/* ── The map ── */}
      {units > 0 && <CorpusMap edit={slotClips ?? draft?.clips ?? null} layer={target.layer} slot={target.slot} />}

      {/* ── Matching ── */}
      <Box title="matching">
        <div className="flex min-w-0 items-center gap-1">
          <span className="w-12 shrink-0 font-mono text-[9px] uppercase text-muted">mode</span>
          <select
            className="input select-compact min-w-0 flex-1 px-1 py-0.5 text-[11px]"
            value={params.mode}
            onChange={(e) => setParams({ mode: e.target.value as MatchMode })}
            title={
              params.mode === 'walk'
                ? 'Free walk : each clip is chosen relative to the last one only'
                : params.mode === 'trajectory'
                  ? 'Trajectory : the sequence travels the path drawn on the map'
                  : 'Live : the edit chases the composited image, re-matching at every cut'
            }
          >
            <option value="walk">free walk</option>
            <option value="trajectory">trajectory across the map</option>
            <option value="live">follow the live output</option>
          </select>
        </div>
        {params.mode === 'live' && (
          <div className="flex min-w-0 items-center gap-1">
            <span className="w-12 shrink-0 font-mono text-[9px] uppercase text-muted">follows</span>
            <select
              className="input select-compact min-w-0 flex-1 px-1 py-0.5 text-[10px]"
              value={params.follow ?? 'output'}
              onChange={(e) => setParams({ follow: e.target.value as FollowKind })}
              title="What live mode follows : the composited output (it sees itself too), one layer's own picture, the sound coming in (matched against the films' own sound), or a cursor on the map below, played like a pad"
            >
              <option value="output">the output</option>
              <option value="layer">a layer</option>
              <option value="sound">the sound</option>
              <option value="pad">the map, as a pad</option>
            </select>
            {params.follow === 'layer' && (
              <select
                className="input select-compact w-14 shrink-0 px-1 py-0.5 text-[10px]"
                value={params.followLayer ?? 0}
                onChange={(e) => setParams({ followLayer: Number(e.target.value) })}
                title="The layer whose picture it follows (its own, after its effects); not the one it plays on"
              >
                {nLayerList.map((i) => (
                  <option key={i} value={i} disabled={i === target.layer}>
                    L{i + 1}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        {params.mode === 'trajectory' && (
          <div className="flex min-w-0 items-center gap-1">
            <span className="w-12 shrink-0 font-mono text-[9px] uppercase text-muted">path</span>
            <select
              className="input select-compact min-w-0 flex-1 px-1 py-0.5 text-[10px]"
              value={params.trajShape ?? 'line'}
              onChange={(e) => setParams({ trajShape: e.target.value as TrajShapeA })}
              title="line : A to B · drawn : a path you draw on the map · circle : round the circle whose diameter is A to B, from A"
            >
              {TRAJ_SHAPES_A.map((t) => (
                <option key={t} value={t}>
                  {t === 'drawn' && !(params.trajPath && params.trajPath.length >= 4) ? 'drawn (draw it on the map)' : t}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={32}
              step={1}
              value={params.trajCycles ?? 1}
              onChange={(e) => setParams({ trajCycles: Math.max(1, Math.min(32, Math.round(Number(e.target.value) || 1))) })}
              className="input w-10 shrink-0 px-1 py-0.5 text-[10px]"
              title="How many times the edit travels the path, from its start to its end"
            />
            <span className="shrink-0 font-mono text-[9px] text-muted">×</span>
            <button
              onClick={() => setParams({ trajBack: !params.trajBack })}
              className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] ${
                params.trajBack ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'
              }`}
              title="There and back : every other time along the path is walked backwards"
            >
              ⇄
            </button>
          </div>
        )}

        <Slider
          label="similar ↔ contrast"
          value={params.contrast}
          onChange={(v) => setParams({ contrast: v })}
          fmt={(v) => (v < 0.12 ? 'morph' : v > 0.85 ? 'whiplash' : `${Math.round(v * 100)}%`)}
          title="0 = each cut lands on the nearest neighbor (clips melt into each other) · 1 = the farthest (every cut is a slap)"
        />
        <Slider
          label="variety"
          value={params.variety}
          onChange={(v) => setParams({ variety: v })}
          title="0 always takes the single best match (and repeats itself); higher samples loosely among the good ones"
        />

        <button
          className="self-start font-mono text-[9px] uppercase text-muted hover:text-accent"
          onClick={() => setShowWeights((o) => !o)}
        >
          {showWeights ? '▾' : '▸'} what counts as similar
        </button>
        {showWeights && (
          <div className="flex flex-col gap-px rounded border border-border bg-panel2/40 p-1.5">
            {DESCRIPTORS.map((d, i) => (
              <div key={d} className="contents">
              {i === VISUAL_DESC_N && (
                <div
                  className="mt-1 font-mono text-[9px] uppercase text-muted"
                  title="The film's own sound, read from the original file at analysis. At 0 (the default) a recipe matches on the picture alone"
                >
                  sound
                </div>
              )}
              <Slider
                tiny
                label={DESC_LABELS[d]}
                value={params.weights[i] ?? 0}
                onChange={(v) => {
                  const weights = [...params.weights]
                  weights[i] = v
                  setParams({ weights })
                }}
                title={
                  i < 8
                    ? `${DESC_LABELS[d]} : also readable from the live output, so it works in follow mode`
                    : i >= VISUAL_DESC_N
                      ? `${DESC_LABELS[d]} : the film's own sound (0 = ignored). A film without sound reads as silence`
                      : `${DESC_LABELS[d]} : corpus only`
                }
              />
              </div>
            ))}
          </div>
        )}
      </Box>

      {/* ── Time ── */}
      <Box title="time">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="w-12 shrink-0 font-mono text-[9px] uppercase text-muted">length</span>
          <input
            type="range"
            min={5}
            max={600}
            step={5}
            value={params.duration}
            onChange={(e) => setParams({ duration: Number(e.target.value) })}
            className="min-w-0 flex-1 accent-accent"
          />
          <span className="w-10 shrink-0 text-right font-mono text-[9px] text-muted">{fmt(params.duration)}</span>
          <button
            onClick={() => setParams({ loop: !params.loop })}
            className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] ${
              params.loop ? 'bg-accent/20 text-accent ring-1 ring-accent' : 'bg-panel3/60 text-muted'
            }`}
            title="Loop the assemblage when it reaches the end"
          >
            loop
          </button>
        </div>

        {/* CUT : the pace dial. Natural = each shot's own analysed length;
            pushing right shortens EVERY cut toward a fixed base, which is how
            you get thirty clips into a ten-second loop (≈0.33s). The curve
            below then breathes around this base. */}
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="w-[86px] shrink-0 font-mono text-[9px] text-muted">cut</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={tFromCut(params.baseCut)}
            onChange={(e) => setParams({ baseCut: cutFromT(Number(e.target.value)) })}
            onDoubleClick={() => setParams({ baseCut: 0 })}
            className="min-w-0 flex-1 accent-accent"
            title={
              params.baseCut > 0
                ? `Base cut ${fmtCut(params.baseCut)} : ~${Math.max(1, Math.round(params.duration / params.baseCut))} clips at ${fmt(params.duration)}. Double-click for natural.`
                : 'Natural : each clip keeps its shot’s own length. Push right for a fixed, faster cutting pace (more clips per second).'
            }
          />
          <span className="w-11 shrink-0 text-right font-mono text-[9px] text-muted">
            {params.cutBeats ? '(beats)' : params.baseCut > 0 ? fmtCut(params.baseCut) : 'natural'}
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="w-[86px] shrink-0 font-mono text-[9px] text-muted">cut in beats</span>
          <select
            className="input select-compact min-w-0 flex-1 px-1 py-0.5 text-[10px]"
            value={params.cutBeats ?? 0}
            onChange={(e) => setParams({ cutBeats: Number(e.target.value) })}
            title="Cut in beats of the tempo instead of seconds (it replaces the cut dial) : every cut a whole number of beats, the length curve giving multiples, and the edit plays on the shared beat clock (Ableton Link's while it is on), whatever the tempo does after"
          >
            <option value={0}>off (seconds)</option>
            {CUT_BEATS.map((b) => (
              <option key={b} value={b}>
                {fmtBeats(b)}
              </option>
            ))}
          </select>
        </div>
        {/* FORM : sections by letter; a letter met again plays its section again */}
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="w-[86px] shrink-0 font-mono text-[9px] text-muted">form</span>
          <select
            className="input select-compact min-w-0 flex-1 px-1 py-0.5 text-[10px]"
            value={(FORM_PRESETS as readonly string[]).includes(cleanForm(params.form)) ? cleanForm(params.form) : '__own__'}
            onChange={(e) => e.target.value !== '__own__' && setParams({ form: e.target.value })}
            title="The edit as sections, one letter each, of equal length. A letter met again plays its section again : a refrain. None : a plain walk"
          >
            {FORM_PRESETS.map((f) => (
              <option key={f} value={f}>
                {f ? f.split('').join(' ') : 'none (a walk)'}
              </option>
            ))}
            {!(FORM_PRESETS as readonly string[]).includes(cleanForm(params.form)) && (
              <option value="__own__">{cleanForm(params.form).split('').join(' ')}</option>
            )}
          </select>
          <input
            className="input w-16 shrink-0 px-1 py-0.5 font-mono text-[10px]"
            value={params.form ?? ''}
            placeholder="ABAC…"
            onChange={(e) => setParams({ form: e.target.value.toUpperCase().replace(/[^A-D]/g, '').slice(0, 8) })}
            title="Type your own form : A to D, up to 8 letters"
          />
        </div>
        {cleanForm(params.form).length >= 2 && (
          <Slider
            label="on return"
            value={params.formVary ?? 0}
            onChange={(v) => setParams({ formVary: v })}
            fmt={(v) => (v < 0.01 ? 'same' : `${Math.round(v * 100)}% new`)}
            title="When a section comes back : 0 plays the same cuts again (a true refrain), higher makes that share of its cuts anew"
          />
        )}
        {/* INSIDE THE SHOT : how some clips play within their shot. */}
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="w-[86px] shrink-0 font-mono text-[9px] text-muted">inside the shot</span>
          <select
            className="input select-compact min-w-0 flex-1 px-1 py-0.5 text-[10px]"
            value={params.inside ?? 'none'}
            onChange={(e) => setParams({ inside: e.target.value as InsideMode })}
            title="How some clips play inside their shot : freeze (held on a frame after its first third), boomerang (there and back; the way back steps frame by frame), stutter (its opening, again and again), or a mix. Export plays them straight"
          >
            {INSIDE_MODES.map((m) => (
              <option key={m} value={m}>
                {m === 'none' ? 'straight through' : m === 'bounce' ? 'boomerang' : m}
              </option>
            ))}
          </select>
          {(params.inside ?? 'none') !== 'none' && (
            <>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={params.insideAmt ?? 0.3}
                onChange={(e) => setParams({ insideAmt: Number(e.target.value) })}
                className="w-16 shrink-0 accent-accent2"
                title="How many of the clips play that way"
              />
              <span className="w-9 shrink-0 text-right font-mono text-[9px] text-muted">{Math.round((params.insideAmt ?? 0.3) * 100)}%</span>
            </>
          )}
        </div>
        {/* JOINS : how clips meet. Hard cuts stay the default. */}
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="w-[86px] shrink-0 font-mono text-[9px] text-muted">join</span>
          <select
            className="input select-compact min-w-0 flex-1 px-1 py-0.5 text-[10px]"
            value={params.join ?? 'cut'}
            onChange={(e) => setParams({ join: e.target.value as JoinMode })}
            title="How clips meet : hard cut (the default), dissolve, glitch (the frame tears into blocks that turn over), or by distance (near shots dissolve, far ones glitch, the rest cut). Export renders hard cuts"
          >
            {JOIN_MODES.map((j) => (
              <option key={j} value={j}>
                {j === 'cut' ? 'hard cut' : j === 'distance' ? 'by distance' : j}
              </option>
            ))}
          </select>
          {(params.join ?? 'cut') !== 'cut' && (
            <>
              <input
                type="range"
                min={0.04}
                max={2}
                step={0.01}
                value={params.joinLen ?? 0.4}
                onChange={(e) => setParams({ joinLen: Number(e.target.value) })}
                className="w-16 shrink-0 accent-accent2"
                title="How long a join lasts (never more than half of either clip)"
              />
              <span className="w-9 shrink-0 text-right font-mono text-[9px] text-muted">{fmtCut(params.joinLen ?? 0.4)}</span>
            </>
          )}
        </div>
        <Curve
          label="cut length"
          shape={params.lenShape}
          amount={params.lenAmount}
          onShape={(lenShape) => setParams({ lenShape })}
          onAmount={(lenAmount) => setParams({ lenAmount })}
          hint="How the cut length evolves across the sequence, relative to the CUT base above. Rise = cuts get slower; accel = a late rush."
        />
        <Curve
          label="speed"
          shape={params.spdShape}
          amount={params.spdAmount}
          onShape={(spdShape) => setParams({ spdShape })}
          onAmount={(spdAmount) => setParams({ spdAmount })}
          hint="Playback rate of each clip, across the sequence. Independent of cut length : cross the two for slow-motion stutter."
        />
      </Box>

      {/* ── Generate ── */}
      <Box title="assemblage">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            className="shrink-0 rounded border border-accent/60 bg-accent/10 px-2.5 py-1 text-[11.5px] font-semibold text-accent transition-colors hover:bg-accent/20 disabled:opacity-40"
            onClick={doGenerate}
            disabled={!units || !!busy}
            title={`Build an edit and put it on layer ${target.layer + 1} source ${target.slot}`}
          >
            Generate
          </button>
          {/* (right-click : Vary timed to Morph, the new edit crossing over) */}
          <DiceButton
            diceKey={ASSEMBLE_VARY}
            word="Vary"
            className="shrink-0 rounded border border-accent2/60 bg-accent2/10 px-2.5 py-1 text-[11.5px] font-semibold text-accent2 transition-colors hover:bg-accent2/20 disabled:opacity-40"
            onRoll={() => doVary()}
            disabled={!units || !!busy}
            title="The recipe above, new dice : a sibling of this edit (the Inspector's vary keeps the edit's own recipe)"
          >
            Vary
          </DiceButton>
          <span className="min-w-0 flex-1 truncate text-right font-mono text-[9px] text-muted">
            {draft
              ? `${draft.clips.length} clips · ${fmt(edlDuration(draft.clips))} → L${target.layer + 1}${target.slot}`
              : `→ layer ${target.layer + 1} · src ${target.slot}`}
          </span>
        </div>

        {draft && (
          <>
            <EdlStrip clips={draft.clips} />
            <div className="flex min-w-0 items-center gap-1.5">
              <input
                className="input min-w-0 flex-1 px-1 py-0.5 text-[11px]"
                placeholder="name this assemblage…"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && name.trim()) saveDraft()
                }}
              />
              <button
                className="btn shrink-0 px-2 py-0.5 text-[11px]"
                disabled={!name.trim()}
                onClick={saveDraft}
                title="Keep this edit in the bank"
              >
                save
              </button>
              <button
                className="btn shrink-0 px-2 py-0.5 text-[11px]"
                onClick={() => void doExport()}
                disabled={!!busy}
                title="Render this edit to a video file in Recorded/ (ffmpeg)"
              >
                export…
              </button>
            </div>
          </>
        )}
      </Box>

      {/* ── Bank ── */}
      {assemblages.length > 0 && (
        <Box title={`saved (${assemblages.length})`}>
          <div className="flex flex-col gap-px">
            {assemblages.map((a) => (
              <div key={a.id} className="flex min-w-0 items-center gap-1.5 rounded bg-panel2/40 px-1.5 py-0.5">
                <button
                  className="min-w-0 flex-1 truncate text-left text-[11px] hover:text-accent"
                  onClick={() => {
                    setDraft(a)
                    setName(a.name)
                    setSourceAssemble(target.layer, target.slot, a)
                  }}
                  title={`Put "${a.name}" on layer ${target.layer + 1} src ${target.slot} · ${a.clips.length} clips`}
                >
                  {a.name}
                </button>
                <span className="shrink-0 font-mono text-[9px] text-muted">{fmt(edlDuration(a.clips))}</span>
                <button
                  className="shrink-0 font-mono text-[10px] text-muted hover:text-danger"
                  onClick={() => setDeleteTarget({ id: a.id, name: a.name })}
                  title="Delete"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          {deleteTarget && (
            <ConfirmModal
              title={`Delete the assemblage "${deleteTarget.name}"? Regenerating it re-analyses the whole folder.`}
              onYes={() => {
                deleteAssemblage(deleteTarget.id)
                setDeleteTarget(null)
              }}
              onNo={() => setDeleteTarget(null)}
            />
          )}
        </Box>
      )}
    </div>
  )
}

// ── Pieces ────────────────────────────────────────────────────────────────

function Box({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded border border-border bg-panel2/30 p-2">
      <span className="font-mono text-[9px] uppercase tracking-wide text-muted">{title}</span>
      {children}
    </div>
  )
}

function Slider({
  label,
  value,
  onChange,
  title,
  fmt: f,
  tiny
}: {
  label: string
  value: number
  onChange: (v: number) => void
  title?: string
  fmt?: (v: number) => string
  tiny?: boolean
}): JSX.Element {
  return (
    <div className="flex min-w-0 items-center gap-1.5" title={title}>
      <span
        className={`shrink-0 font-mono text-[9px] text-muted ${tiny ? 'w-[74px]' : 'w-[86px]'}`}
      >
        {label}
      </span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 flex-1 accent-accent"
      />
      <span className="w-9 shrink-0 text-right font-mono text-[9px] text-muted">
        {f ? f(value) : value.toFixed(2)}
      </span>
    </div>
  )
}

/** Curve chooser with a live sparkline of its shape. */
function Curve({
  label,
  shape,
  amount,
  onShape,
  onAmount,
  hint
}: {
  label: string
  shape: CurveShape
  amount: number
  onShape: (s: CurveShape) => void
  onAmount: (a: number) => void
  hint: string
}): JSX.Element {
  const pts: string[] = []
  for (let i = 0; i <= 28; i++) {
    const t = i / 28
    // Draw the amount-scaled deviation from neutral, so amount 0 is a flat line
    // whatever the shape, which is exactly what it does to the edit.
    const c = 0.5 + (curveAt(shape, t, 0.5) - 0.5) * amount
    pts.push(`${(t * 60).toFixed(1)},${(14 - c * 12).toFixed(1)}`)
  }
  return (
    <div className="flex min-w-0 items-center gap-1.5" title={hint}>
      <span className="w-[86px] shrink-0 font-mono text-[9px] text-muted">{label}</span>
      <svg width={60} height={16} className="shrink-0 rounded bg-panel3/50">
        <polyline points={pts.join(' ')} fill="none" stroke="rgb(var(--c-accent))" strokeWidth={1.2} />
      </svg>
      <select
        className="input select-compact min-w-0 flex-1 px-1 py-0.5 text-[9px]"
        value={shape}
        onChange={(e) => onShape(e.target.value as CurveShape)}
      >
        {CURVE_SHAPES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={amount}
        onChange={(e) => onAmount(Number(e.target.value))}
        className="w-12 shrink-0 accent-accent2"
        title={`Depth ${Math.round(amount * 100)}% (±${(amount * 3).toFixed(1)} octaves)`}
      />
    </div>
  )
}

/** The generated edit as a proportional strip : each block one clip, width its
 *  screen time, tint its speed. Reads the rhythm of the edit at a glance. */
function EdlStrip({ clips }: { clips: import('@shared/assemble').AssembleClip[] }): JSX.Element {
  const total = edlDuration(clips) || 1
  return (
    <div className="flex h-4 w-full overflow-hidden rounded border border-border">
      {clips.slice(0, 220).map((c, i) => {
        // Slow clips read cool, fast clips read hot.
        const h = c.speed <= 1 ? 200 - (1 - c.speed) * 40 : 40 - Math.min(1, (c.speed - 1) / 7) * 40
        return (
          <div
            key={i}
            style={{
              width: `${(c.durSec / total) * 100}%`,
              background: `hsl(${h} 55% ${38 + (i % 2) * 8}%)`
            }}
            title={`${i + 1}. ${c.fileName} @${c.inSec.toFixed(1)}s · ${c.durSec.toFixed(2)}s · ${c.speed.toFixed(2)}×`}
          />
        )
      })}
    </div>
  )
}

/**
 * The corpus as a point cloud (the first two principal components of the
 * z-scored descriptors). Neighbours here look alike; that is the whole premise.
 * In trajectory mode the shape is drawn over it : drag A / B (a line, a
 * circle), or draw a path with the pointer. The edit on the target slot is
 * drawn as its walk through the cloud, and the shot playing now is ringed.
 */
function CorpusMap({ edit, layer, slot }: { edit: AssembleClip[] | null; layer: number; slot: 'A' | 'B' }): JSX.Element {
  const corpus = useStore((s) => s.assembleCorpus)
  const map = useStore((s) => s.assembleMap)
  const params = useStore((s) => s.assembleParams)
  const setParams = useStore((s) => s.setAssembleParams)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const liveRef = useRef<HTMLCanvasElement | null>(null)
  const [hover, setHover] = useState<number>(-1)
  const [w, setW] = useState(240)
  const drag = useRef<'from' | 'to' | 'draw' | 'pad' | null>(null)
  const stroke = useRef<Array<[number, number]>>([])
  const [, redraw] = useState(0)

  const H = 132
  const shape = params.trajShape ?? 'line'
  // The map as a pad : the target slot's live edit follows its cursor
  const setPlayback = useStore((s) => s.setVideoPlayback)
  const slotPad = useStore((s) => {
    const l = s.composition.layers[layer]
    const sl = slot === 'A' ? l?.sourceA : l?.sourceB
    if (sl?.kind !== 'assemble') return null
    const r = sl.asmRecipe ?? params
    return r.mode === 'live' && r.follow === 'pad' ? (sl.asmPad ?? ([0.5, 0.5] as [number, number])) : null
  })
  const padOn = !!slotPad
  const setPad = (x: number, y: number): void => setPlayback(layer, slot, { asmPad: [x, y] })

  // unit id -> its place on the map, for the edit's walk and the playing shot
  const placeOf = useMemo(() => {
    const m = new Map<string, [number, number]>()
    if (corpus) corpus.units.forEach((u, i) => map[i] && m.set(u.id, map[i]))
    return m
  }, [corpus, map])

  // The right column is user-resizable, and the backing store is sized from
  // clientWidth : without this the old bitmap just stretches (oval dots, blur).
  useEffect(() => {
    const cv = canvasRef.current
    if (!cv || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setW(cv.clientWidth || 240))
    ro.observe(cv)
    setW(cv.clientWidth || 240)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const cv = canvasRef.current
    if (!cv || !corpus) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    cv.width = w * dpr
    cv.height = H * dpr
    const g = cv.getContext('2d')
    if (!g) return
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, w, H)

    for (let i = 0; i < map.length; i++) {
      const u = corpus.units[i]
      if (!u) continue
      const [mx, my] = map[i]
      // Tint each point by its own look : hue from warmth, lightness from
      // brightness, so the cloud reads as the corpus, not as abstract dots.
      const warm = u.desc[7] ?? 0.5
      const bright = u.desc[0] ?? 0.5
      g.fillStyle = `hsl(${200 - warm * 190} ${25 + (u.desc[9] ?? 0) * 55}% ${22 + bright * 55}%)`
      g.beginPath()
      g.arc(mx * w, my * H, i === hover ? 4 : 2, 0, Math.PI * 2)
      g.fill()
    }

    // the edit's walk : each cut's shot, in order
    if (edit && edit.length > 1) {
      g.strokeStyle = 'rgba(255,255,255,0.22)'
      g.lineWidth = 1
      g.beginPath()
      let started = false
      for (const c of edit.slice(0, 600)) {
        const p = placeOf.get(c.unitId)
        if (!p) continue
        if (!started) g.moveTo(p[0] * w, p[1] * H)
        else g.lineTo(p[0] * w, p[1] * H)
        started = true
      }
      g.stroke()
      g.fillStyle = 'rgba(255,255,255,0.7)'
      for (const c of edit.slice(0, 600)) {
        const p = placeOf.get(c.unitId)
        if (!p || !c.locked) continue
        g.fillRect(p[0] * w - 2, p[1] * H - 2, 4, 4) // a locked cut : a small square
      }
    }

    if (params.mode === 'trajectory') {
      const acc = accentRgb()
      g.strokeStyle = 'rgba(255,255,255,0.55)'
      g.lineWidth = 1
      g.setLineDash([3, 3])
      g.beginPath()
      const live = drag.current === 'draw' ? stroke.current : null
      if (live && live.length > 1) {
        live.forEach(([x, y], k) => (k ? g.lineTo(x * w, y * H) : g.moveTo(x * w, y * H)))
      } else {
        for (let k = 0; k <= 96; k++) {
          const pt = trajMapPoint(params, k / 96)
          if (!pt) break
          if (k) g.lineTo(pt[0] * w, pt[1] * H)
          else g.moveTo(pt[0] * w, pt[1] * H)
        }
      }
      g.stroke()
      g.setLineDash([])
      if (shape !== 'drawn') {
        for (const [p, label] of [
          [params.trajFrom, 'A'],
          [params.trajTo, 'B']
        ] as const) {
          g.fillStyle = acc
          g.beginPath()
          g.arc(p[0] * w, p[1] * H, 5, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = '#000'
          g.font = '8px monospace'
          g.textAlign = 'center'
          g.textBaseline = 'middle'
          g.fillText(label, p[0] * w, p[1] * H)
        }
      } else {
        const st = trajMapPoint(params, 0)
        if (st && !live) {
          g.fillStyle = acc
          g.beginPath()
          g.arc(st[0] * w, st[1] * H, 3.5, 0, Math.PI * 2)
          g.fill()
        }
      }
    }
    if (slotPad) {
      const acc = accentRgb()
      g.strokeStyle = acc
      g.lineWidth = 1.5
      g.beginPath()
      g.arc(slotPad[0] * w, slotPad[1] * H, 7, 0, Math.PI * 2)
      g.moveTo(slotPad[0] * w - 11, slotPad[1] * H)
      g.lineTo(slotPad[0] * w + 11, slotPad[1] * H)
      g.moveTo(slotPad[0] * w, slotPad[1] * H - 11)
      g.lineTo(slotPad[0] * w, slotPad[1] * H + 11)
      g.stroke()
    }
  }, [corpus, map, hover, w, params, shape, edit, placeOf, slotPad])

  // The shot playing now, ringed : read the slot's playhead every frame and
  // paint a small overlay, never through React (as the transports do).
  const editRef = useRef(edit)
  editRef.current = edit
  useEffect(() => {
    let raf = 0
    let lastIdx = -2
    const key = videoKey(layer, slot)
    const tick = (): void => {
      const cv = liveRef.current
      const cs = editRef.current
      const ph = videoPlayheads.get(key)
      let idx = -1
      if (cs && cs.length && ph && ph.duration > 0) {
        let acc = 0
        idx = cs.length - 1
        for (let i = 0; i < cs.length; i++) {
          if (acc + cs[i].durSec > ph.time) {
            idx = i
            break
          }
          acc += cs[i].durSec
        }
      }
      if (cv && idx !== lastIdx) {
        lastIdx = idx
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const ww = cv.clientWidth || 240
        if (cv.width !== ww * dpr) cv.width = ww * dpr
        if (cv.height !== H * dpr) cv.height = H * dpr
        const g = cv.getContext('2d')
        if (g) {
          g.setTransform(dpr, 0, 0, dpr, 0, 0)
          g.clearRect(0, 0, ww, H)
          const p = idx >= 0 && cs ? placeOf.get(cs[idx].unitId) : undefined
          if (p) {
            g.strokeStyle = accentRgb()
            g.lineWidth = 1.5
            g.beginPath()
            g.arc(p[0] * ww, p[1] * H, 6, 0, Math.PI * 2)
            g.stroke()
          }
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [layer, slot, placeOf])

  const at = (e: React.PointerEvent): [number, number] => {
    const r = (e.target as HTMLCanvasElement).getBoundingClientRect()
    return [
      Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))
    ]
  }
  const nearest = (x: number, y: number): number => {
    let best = -1
    let bd = 0.0025 // ~5% of the box : don't snap from across the map
    for (let i = 0; i < map.length; i++) {
      const d = (map[i][0] - x) ** 2 + (map[i][1] - y) ** 2
      if (d < bd) {
        bd = d
        best = i
      }
    }
    return best
  }

  const hovered = hover >= 0 ? corpus?.units[hover] : null

  return (
    <div className="relative flex min-w-0 flex-col gap-1 rounded border border-border bg-panel2/30 p-2">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[9px] uppercase tracking-wide text-muted">map</span>
        <span className="font-mono text-[8px] text-muted">
          {padOn
            ? `a pad : L${layer + 1}${slot} cuts toward the cursor`
            : params.mode !== 'trajectory'
            ? 'neighbors look alike'
            : shape === 'drawn'
              ? 'draw the path'
              : 'drag A / B to set the path'}
        </span>
      </div>
      <div className="relative w-full" style={{ height: H }}>
        <canvas
          ref={canvasRef}
          style={{ height: H, touchAction: 'none' }}
          className="absolute inset-0 w-full cursor-crosshair rounded bg-panel"
          onPointerDown={(e) => {
            if (padOn) {
              const [x, y] = at(e)
              ;(e.target as HTMLCanvasElement).setPointerCapture(e.pointerId)
              drag.current = 'pad'
              setPad(x, y)
              return
            }
            if (params.mode !== 'trajectory') return
            const [x, y] = at(e)
            ;(e.target as HTMLCanvasElement).setPointerCapture(e.pointerId)
            if (shape === 'drawn') {
              drag.current = 'draw'
              stroke.current = [[x, y]]
              redraw((n) => n + 1)
              return
            }
            const da = (params.trajFrom[0] - x) ** 2 + (params.trajFrom[1] - y) ** 2
            const db = (params.trajTo[0] - x) ** 2 + (params.trajTo[1] - y) ** 2
            drag.current = da < db ? 'from' : 'to'
            setParams(drag.current === 'from' ? { trajFrom: [x, y] } : { trajTo: [x, y] })
          }}
          onPointerMove={(e) => {
            const [x, y] = at(e)
            if (drag.current === 'pad') {
              setPad(x, y)
            } else if (drag.current === 'draw') {
              const last = stroke.current[stroke.current.length - 1]
              if (!last || Math.hypot(x - last[0], y - last[1]) > 0.006) {
                stroke.current.push([x, y])
                redraw((n) => n + 1)
              }
            } else if (drag.current) {
              setParams(drag.current === 'from' ? { trajFrom: [x, y] } : { trajTo: [x, y] })
            } else {
              setHover(nearest(x, y))
            }
          }}
          onPointerUp={(e) => {
            if (drag.current === 'draw') {
              const pts = stroke.current
              stroke.current = []
              // a tap is not a path : keep the one there was
              if (pts.length >= 2) setParams({ trajPath: resampleStroke(pts) })
              redraw((n) => n + 1)
            }
            drag.current = null
            try {
              ;(e.target as HTMLCanvasElement).releasePointerCapture(e.pointerId)
            } catch {
              /* ignore */
            }
          }}
          onPointerLeave={() => setHover(-1)}
        />
        <canvas ref={liveRef} style={{ height: H }} className="pointer-events-none absolute inset-0 w-full" />
      </div>
      {hovered && (
        <div className="pointer-events-none absolute right-3 top-7 flex items-center gap-1.5 rounded border border-border bg-panel px-1 py-1 shadow-lg">
          <Thumb b64={hovered.thumb} />
          <span className="max-w-[110px] truncate font-mono text-[8px] text-muted">
            {hovered.fileName}
            <br />
            {hovered.start.toFixed(1)}s · {hovered.dur.toFixed(1)}s
          </span>
        </div>
      )}
    </div>
  )
}

/** Draw a base64 raw-RGB chip. No decoder involved : the analyzer already gave
 *  us pixels, so this is just a putImageData. */
function Thumb({ b64, size = 34 }: { b64: string; size?: number }): JSX.Element {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const g = cv.getContext('2d')
    if (!g) return
    try {
      const bin = atob(b64)
      const edge = Math.round(Math.sqrt(bin.length / 3))
      const img = g.createImageData(edge, edge)
      for (let i = 0; i < edge * edge; i++) {
        img.data[i * 4] = bin.charCodeAt(i * 3)
        img.data[i * 4 + 1] = bin.charCodeAt(i * 3 + 1)
        img.data[i * 4 + 2] = bin.charCodeAt(i * 3 + 2)
        img.data[i * 4 + 3] = 255
      }
      cv.width = edge
      cv.height = edge
      g.putImageData(img, 0, 0)
    } catch {
      /* a malformed thumb just stays blank */
    }
  }, [b64])
  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size, imageRendering: 'pixelated' }}
      className="shrink-0 rounded-sm"
    />
  )
}
