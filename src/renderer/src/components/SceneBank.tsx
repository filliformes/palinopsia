// Scene bank (brief §7, §10.7) : recallable full-instrument states.
// Chips: click = recall (undoable, hot-swap safe : feedback buffers survive),
// double-click = rename, × = delete, drag = rearrange. ⚄ saves a fresh
// Randomize-All AS a scene without touching the live state (the brief's
// randomize-into-scene). Keys 1–9 recall the first nine scenes.
// Each chip shows the scene's still (thumbs.ts; ▣ hides them). With Launch on
// the beat a recall waits for the beat or bar, its ring closing round the chip;
// Ctrl+click recalls at once. Shift+click (or right-click) cues a scene : the
// cue strip (CueStrip) scrubs toward it on one fader and takes it.

import { useLayoutEffect, useRef, useState, type DragEvent, type MouseEvent } from 'react'
import { useStore } from '../store'
import { ContextMenu } from './ContextMenu'
import { MidiLearnOverlay } from './MidiLearnOverlay'
import { describePin } from '../persist'
import { LaunchRing } from './LaunchRing'
import { MorphSweep } from './MorphSweep'
import { CueStrip } from './CueStrip'

const STILLS_KEY = 'opsia.sceneStills'
function stillsPref(): boolean {
  try { return localStorage.getItem(STILLS_KEY) !== '0' } catch { return true }
}
import { SceneTransitionMenu, sceneTransitionLabel } from './TransitionPicker'

// Step to the scene one slot before/after the active one (wrapping). A pad
// bound to scene:prev / scene:next fires this same path; with no active scene
// it recalls the first, and an empty bank is a no-op.
export function stepScene(dir: 1 | -1): void {
  const st = useStore.getState()
  const n = st.scenes.length
  if (n === 0) return
  const idx = st.scenes.findIndex((s) => s.id === st.activeSceneId)
  const next = idx < 0 ? st.scenes[0] : st.scenes[(idx + dir + n) % n]
  st.recallScene(next.id)
}

export function SceneBank(): JSX.Element {
  const scenes = useStore((s) => s.scenes)
  const activeSceneId = useStore((s) => s.activeSceneId)
  const saveScene = useStore((s) => s.saveScene)
  const randomSceneIntoBank = useStore((s) => s.randomSceneIntoBank)
  const recallScene = useStore((s) => s.recallScene)
  const renameScene = useStore((s) => s.renameScene)
  const deleteScene = useStore((s) => s.deleteScene)
  const reorderScene = useStore((s) => s.reorderScene)
  const updateSceneFromLive = useStore((s) => s.updateSceneFromLive)
  const duplicateScene = useStore((s) => s.duplicateScene)
  const cueId = useStore((s) => s.cue.sceneId)
  const armCue = useStore((s) => s.armCue)
  useStore((s) => s.thumbsVersion) // (a still written onto a scene : drawn)
  const [stills, setStills] = useState(stillsPref)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; sceneId: string; name: string } | null>(
    null
  )
  const dragId = useRef<string | null>(null)
  // a scene's own transition (TransitionPicker.tsx)
  const [transMenu, setTransMenu] = useState<{ x: number; y: number; sceneId: string } | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const bankRef = useRef<HTMLDivElement>(null)
  const cueRef = useRef<HTMLDivElement>(null)
  // where the cue goes : beside the bank as a two-row column ('column') or as
  // one line ('line'), or as one line on a row of its own under it ('below')
  const [cueAt, setCueAt] = useState<'column' | 'line' | 'below'>('column')
  // each form's last measured size, the cue's own box (a guess until it has been
  // drawn once)
  const cueDims = useRef({ column: { w: 200, h: 59 }, line: { w: 366, h: 28 } })

  // The cue takes whichever place leaves the panel lowest, ties going to the
  // column, then the line beside : the chips' real widths laid out each way, in
  // the elements' own pixels (the same units under the UI zoom).
  useLayoutEffect(() => {
    const panel = panelRef.current
    const bank = bankRef.current
    const cueEl = cueRef.current
    if (!panel || !bank || !cueEl) return
    const decide = (): void => {
      // fractional sizes (offsetWidth rounds, and a row that fits by half a pixel
      // read as two), brought back to the elements' own pixels
      const z = panel.getBoundingClientRect().width / (panel.offsetWidth || 1) || 1
      const size = (el: Element): { w: number; h: number } => {
        const r = el.getBoundingClientRect()
        return { w: r.width / z, h: r.height / z }
      }
      const form = cueEl.dataset.form === 'column' ? 'column' : 'line'
      const own = cueEl.firstElementChild
      if (own instanceof HTMLElement) cueDims.current[form] = size(own)
      const cs = getComputedStyle(panel)
      const edges = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'] as const
      const inner = size(panel).w - edges.reduce((sum, k) => sum + parseFloat(cs[k]), 0)
      const items: { w: number; h: number }[] = []
      for (const el of bank.children) {
        if (!(el instanceof HTMLElement) || el.offsetWidth === 0) continue
        const pos = getComputedStyle(el).position
        if (pos !== 'absolute' && pos !== 'fixed') items.push(size(el))
      }
      if (!items.length) return
      const gap = 6 // gap-1.5
      const rowH = Math.max(...items.map((el) => el.h))
      const widest = Math.max(...items.map((el) => el.w))
      const height = (w: number): number => {
        if (w < widest) return Infinity
        let rows = 1
        let x = 0
        for (const el of items) {
          const iw = el.w
          if (x === 0) x = iw
          else if (x + gap + iw <= w + 0.01) x += gap + iw
          else {
            rows++
            x = iw
          }
        }
        return rows * rowH + (rows - 1) * gap
      }
      const { column, line } = cueDims.current
      // beside : gap-x-3 + its border-l pl-3; below : gap-y-1.5
      const beside = (d: { w: number; h: number }): number => Math.max(height(inner - d.w - 25), d.h)
      const options: [typeof cueAt, number][] = [
        ['column', beside(column)],
        ['line', beside(line)],
        ['below', height(inner) + 6 + line.h]
      ]
      let best = options[0]
      for (const o of options) if (o[1] < best[1] - 2) best = o
      setCueAt(best[0])
    }
    decide()
    const ro = new ResizeObserver(decide)
    ro.observe(panel)
    ro.observe(cueEl)
    return () => ro.disconnect()
  }, [scenes, stills, renamingId])

  function onDrop(e: DragEvent, beforeId: string | null): void {
    e.preventDefault()
    if (dragId.current) reorderScene(dragId.current, beforeId)
    dragId.current = null
  }

  // Click : recall (on the beat when Launch on the beat is set); Ctrl / Cmd :
  // at once; Shift : cue it (again : off the cue).
  function clickChip(e: MouseEvent, id: string): void {
    if (e.shiftKey) {
      if (id !== activeSceneId || cueId === id) armCue(cueId === id ? null : id)
      return
    }
    recallScene(id, e.ctrlKey || e.metaKey ? { now: true } : undefined)
  }

  // One framed panel, as the Master FX strip : the bank on the left, the cue on its
  // right, sized to its own controls (a narrow two-row column or one slim line,
  // whichever leaves the panel lowest : cueAt above), never a share of the width, so
  // the scenes get every other pixel; under the bank only when that is lower still
  // (a narrow window with many scenes). The bank's buttons stand in a block as tall as one still chip, the persistent count
  // a badge in it, so the first scenes start on the first row.
  const stacked = stills && scenes.length > 0
  return (
    <div ref={panelRef} className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-1.5 rounded-md border border-border bg-panel2/40 p-2">
    <div ref={bankRef} className={`flex min-w-0 flex-wrap items-center gap-1.5 ${cueAt === 'below' ? 'basis-full' : 'flex-1 basis-0'}`}>
      <span className={`flex shrink-0 gap-1 ${stacked ? 'flex-col items-start' : 'items-center'}`}>
      <span className="flex items-center gap-1">
      <button
        className="btn px-2 py-0.5 text-[11px]"
        onClick={saveScene}
        title="Save the current state as a scene"
      >
        + Scene
      </button>
      <button
        className="btn px-2 py-0.5 text-[11px]"
        onClick={randomSceneIntoBank}
        title="Randomize-into-scene : a fresh Randomize All saved to the bank without touching the live state"
      >
        ⚄ Random
      </button>
      </span>
      <span className="flex items-center gap-1">
      {scenes.length > 0 && (
        <button
          onClick={() => {
            const v = !stills
            setStills(v)
            try { localStorage.setItem(STILLS_KEY, v ? '1' : '0') } catch { /* blocked */ }
          }}
          className={`rounded border px-1.5 py-0.5 font-mono text-[11px] transition-colors ${stills ? 'border-accent/50 text-accent' : 'border-border text-muted hover:text-accent'}`}
          title={stills ? 'Stills on the scene chips : click to hide them (a lower scenes bar)' : 'Show the still of each scene on its chip'}
        >
          ▣
        </button>
      )}

      {/* Step chips : recall the previous / next scene (wrapping). Also learn
          hosts so a pad can page through the bank one slot at a time. */}
      <span className="relative flex shrink-0">
        <MidiLearnOverlay id="scene:prev" />
        <button
          onClick={() => stepScene(-1)}
          className="rounded border border-border bg-panel2 px-1.5 py-0.5 font-mono text-[11px] text-muted transition-colors hover:border-accent/50 hover:text-accent"
          title="Recall previous scene (MIDI-learnable)"
        >
          ‹
        </button>
      </span>
      <span className="relative flex shrink-0">
        <MidiLearnOverlay id="scene:next" />
        <button
          onClick={() => stepScene(1)}
          className="rounded border border-border bg-panel2 px-1.5 py-0.5 font-mono text-[11px] text-muted transition-colors hover:border-accent/50 hover:text-accent"
          title="Recall next scene (MIDI-learnable)"
        >
          ›
        </button>
      </span>
      <PinsChip />
      </span>
      </span>

      {scenes.map((scene, i) => (
        <span
          key={scene.id}
          draggable={renamingId !== scene.id}
          onDragStart={() => {
            dragId.current = scene.id
          }}
          // Dropped OUTSIDE any target : clear the pending id so a later
          // unrelated drop on the row can't reorder this stale scene.
          onDragEnd={() => {
            dragId.current = null
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => onDrop(e, scene.id)}
          onContextMenu={(e: MouseEvent) => {
            e.preventDefault()
            setMenu({ x: e.clientX, y: e.clientY, sceneId: scene.id, name: scene.name })
          }}
          className={`relative flex shrink-0 cursor-grab rounded border transition-colors ${stills ? 'flex-col items-stretch gap-0.5 p-0.5' : 'items-center gap-1 px-1.5 py-0.5'} ${
            activeSceneId === scene.id
              ? 'border-accent bg-accent/15 text-accent'
              : cueId === scene.id
                ? 'border-accent2 bg-accent2/10 text-accent2'
                : 'border-border bg-panel2 hover:border-accent/50'
          }`}
        >
          <LaunchRing k="scene" tag={scene.id} />
          {/* recalled : the Morph time, a line round the chip (MorphSweep.tsx) */}
          <MorphSweep k={`scene:${scene.id}`} shape="edge" />
          {stills && (
            <button
              onClick={(e) => clickChip(e, scene.id)}
              className="block overflow-hidden rounded-sm bg-black"
              style={{ width: 64, height: 36 }}
              title={chipTitle(scene.name, scene.from)}
              tabIndex={-1}
            >
              {scene.thumb ? (
                <img src={scene.thumb} alt="" draggable={false} className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center font-mono text-[8px] text-muted">no still yet</span>
              )}
            </button>
          )}
          <span className={`flex min-w-0 items-center gap-1 ${stills ? 'px-0.5' : ''}`}>
          {/* MIDI Learn : bindings are per SLOT (like the 1–9 keys), so a
              pad keeps recalling "slot 3" even after scenes are re-saved. */}
          <MidiLearnOverlay id={`scene:${i}`} />
          {i < 9 && (
            <span className="font-mono text-[9px] text-muted" title={`Key ${i + 1} recalls`}>
              {i + 1}
            </span>
          )}
          {renamingId === scene.id ? (
            <input
              autoFocus
              className="input w-24 px-1 py-0 text-[11px]"
              defaultValue={scene.name}
              onBlur={(e) => {
                renameScene(scene.id, e.target.value)
                setRenamingId(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                if (e.key === 'Escape') setRenamingId(null)
              }}
            />
          ) : (
            <button
              onClick={(e) => clickChip(e, scene.id)}
              onDoubleClick={() => setRenamingId(scene.id)}
              className={`${stills ? 'max-w-[44px]' : 'max-w-[140px]'} truncate text-left text-[11px]`}
              title={chipTitle(scene.name, scene.from)}
            >
              {scene.name}
            </button>
          )}
          <button
            onClick={() => deleteScene(scene.id)}
            className="ml-auto font-mono text-[10px] text-muted hover:text-danger"
            title="Delete scene"
          >
            ×
          </button>
          </span>
        </span>
      ))}

      {/* Tail drop zone : drag a chip past the end to move it last. */}
      {scenes.length > 1 && (
        <span
          className="h-5 w-6 rounded border border-dashed border-border/50"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => onDrop(e, null)}
          title="Drop here to move to the end"
        />
      )}

      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          header={menu.name}
          items={[
            {
              label: cueId === menu.sceneId ? 'Cued : take it off the cue' : 'Cue as the next scene (Shift+click)',
              onClick: () => armCue(cueId === menu.sceneId ? null : menu.sceneId),
              disabled: menu.sceneId === activeSceneId && cueId !== menu.sceneId
            },
            { label: 'Recall at once, not on the beat (Ctrl+click)', onClick: () => recallScene(menu.sceneId, { now: true }) },
            { divider: true, label: '' },
            {
              label: 'Save scene (overwrite with live state)',
              onClick: () => updateSceneFromLive(menu.sceneId)
            },
            { label: 'Duplicate scene', onClick: () => duplicateScene(menu.sceneId) },
            { label: 'Rename scene…', onClick: () => setRenamingId(menu.sceneId) },
            {
              label: sceneTransitionLabel(scenes.find((s) => s.id === menu.sceneId)?.transition),
              title: 'How the picture hands over when this scene is recalled : the global transition, or one of its own',
              onClick: () => setTransMenu({ x: menu.x, y: menu.y, sceneId: menu.sceneId })
            },
            { divider: true, label: '' },
            { label: 'Delete scene', onClick: () => deleteScene(menu.sceneId), danger: true }
          ]}
          onClose={() => setMenu(null)}
        />
      )}
      {transMenu && <SceneTransitionMenu {...transMenu} onClose={() => setTransMenu(null)} />}
    </div>
    {scenes.length > 1 && (
      <div
        ref={cueRef}
        data-form={cueAt === 'column' ? 'column' : 'line'}
        className={`ml-auto flex min-w-0 border-l border-border/60 pl-3 ${cueAt === 'below' ? '' : 'shrink-0'}`}
      >
        <CueStrip stacked={cueAt === 'column'} />
      </div>
    )}
    </div>
  )
}

function chipTitle(name: string, from?: string): string {
  return `Recall "${name}"${from ? ` (from ${from})` : ''} : double-click to rename · Shift+click : cue it as the next scene · Ctrl+click : at once, not on the beat`
}

// What is persistent (persist.ts) : how many (a small badge in the bank's button
// block, the word in its tooltip : a "N persistent" chip cost the scenes a row),
// and the list (each one in words,
// dimmed when it is not in the picture now, × unpins it). Only while there is
// something pinned : a right-click on a control, an effect, a source, a
// modulator card or a layer pins it.
function PinsChip(): JSX.Element | null {
  const count = useStore((s) => s.pins.length)
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  if (!count) {
    if (at) setAt(null) // (the last one unpinned from the list : it must not open again by itself)
    return null
  }
  return (
    <>
      <button
        onClick={(e: MouseEvent) => setAt({ x: e.clientX, y: e.clientY })}
        className="rounded border px-1.5 py-0.5 font-mono text-[11px] transition-colors hover:bg-panel3/60"
        style={{ borderColor: 'rgb(var(--c-pin) / 0.6)', color: 'rgb(var(--c-pin))' }}
        title={`${count} persistent : what no scene, Randomize, Variation, Generate or World changes. Click for the list (right-click a control, an effect, a source, a modulator or a layer to pin or unpin it)`}
        aria-label={`${count} persistent`}
      >
        ◆ {count}
      </button>
      {at && <PinsList x={at.x} y={at.y} onClose={() => setAt(null)} />}
    </>
  )
}

// The list itself : it follows the composition only while it is open (closed,
// a slider drag no longer describes every pin on every frame).
function PinsList({ x, y, onClose }: { x: number; y: number; onClose: () => void }): JSX.Element {
  const pins = useStore((s) => s.pins)
  const composition = useStore((s) => s.composition)
  const unpin = useStore((s) => s.unpin)
  const clearPins = useStore((s) => s.clearPins)
  const items = pins.map((k) => {
    const d = describePin(k, composition)
    return {
      label: d.here ? d.label : `${d.label} (not in the picture now)`,
      disabled: !d.here,
      onDelete: () => unpin(k),
      deleteTitle: 'Unpin'
    }
  })
  return (
    <ContextMenu
      x={x}
      y={y}
      header="Persistent : scenes and dice leave these alone"
      items={[...items, { divider: true, label: '' }, { label: 'Unpin everything', danger: true, onClick: clearPins }]}
      onClose={onClose}
    />
  )
}
