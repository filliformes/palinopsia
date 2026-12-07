// SearchSelect : a native <select> replacement whose first element is a search
// field. Click it, type, hit Enter.
//
// The long pickers in this app (51 FX + 15 nodes, 32 generators, 76 Generate
// themes) are exactly the lists a native <select> handles worst: its type-ahead
// only matches from the first letter. Here the query filters, and it matches the
// entry's GROUP too, so "glitch" surfaces a whole family, while a subsequence
// match means "atct" still finds Autocutter.
//
// Grouping survives filtering rather than collapsing into a flat ranked list :
// which family an effect belongs to is half of what you read when browsing this
// vocabulary. Within a group the best matches rise, and groups are ordered by
// their best match, so the top row is always the strongest hit while the shape
// of the menu stays recognisable.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { effectiveZoom } from './uiZoom'
import { ownerWindow } from './ownerWindow'
import { depthMark, NEEDS, THREE_D_TITLE, TWO_HALF_D_TITLE } from '../shaders/isf/threeD'
import { isNew, NEW_TITLE } from '../shaders/isf/newMark'

export interface SearchOption {
  value: string
  label: string
  /** Optional group heading; also searched, so a family name finds its members. */
  group?: string
  title?: string
  /** Rendered before the label (the source picker's glyphs). */
  prefix?: string
  /** Concept tags searched alongside the name : the musician's vocabulary, so
   *  "reverb" / "bitcrush" / "delay" / "paint" surface the matching effects. */
  keywords?: string[]
  /** A small still before the label (my chains' : thumbs.ts). */
  thumb?: string
}

/** Match `q` against one option. Lower is better; null = no match.
 *  0 prefix · 1 word-start · 2 substring · 2 keyword-exact · 2.5 keyword-word ·
 *  3 group hit · 3.5 keyword-substring · 4 subsequence. The search-everything
 *  palette (Ctrl/Cmd+K) ranks with it too. */
export function searchScore(opt: Pick<SearchOption, 'label' | 'group' | 'keywords'>, q: string): number | null {
  if (!q) return 0
  const label = opt.label.toLowerCase()
  const group = (opt.group ?? '').toLowerCase()
  if (label.startsWith(q)) return 0
  if (label.split(/[\s\-/()]+/).some((w) => w.startsWith(q))) return 1
  if (label.includes(q)) return 2
  // Keyword tags : an exact tag ("reverb") ranks with a label substring; a tag
  // whose own words start with the query ranks just under; a mid-tag substring
  // ranks below the group hit but still surfaces the effect.
  if (opt.keywords) {
    let best: number | null = null
    for (const k of opt.keywords) {
      const kw = k.toLowerCase()
      if (kw === q) return 2
      // A tag word starts with the query ("rev" → "reverb"), OR the query is a
      // longer form of the tag ("bitcrusher" ⊃ "bitcrush", "equalizer" ⊃ "eq").
      if (kw.split(/[\s\-/()]+/).some((w) => w.startsWith(q)) || (kw.length >= 2 && q.startsWith(kw)))
        best = Math.min(best ?? 9, 2.5)
      else if (kw.includes(q)) best = Math.min(best ?? 9, 3.5)
    }
    if (best !== null && best <= 2.5) return best
    if (group.includes(q)) return 3
    if (best !== null) return best
  } else if (group.includes(q)) return 3
  // Subsequence : the query's letters appear in order.
  let i = 0
  for (const ch of label) if (ch === q[i]) i++
  return i === q.length ? 4 : null
}

/** The search also finds a marked piece by its mark ("3d", "2.5d", "new"). */
function markWord(o: SearchOption): SearchOption {
  const m = depthMark(o.value)
  const n = NEEDS[o.value]
  const fresh = isNew(o.value)
  if (!m && !n && !fresh) return o
  return { ...o, keywords: [...(o.keywords ?? []), ...(m ? [m.toLowerCase()] : []), ...(n ? [n.tag] : []), ...(fresh ? ['new'] : [])] }
}

/** The NEW pastille after a piece added in the coming release (newMark.ts) : a
 *  fixed warm yellow in every theme, so it never reads as the blue 3D mark. */
function NewMark({ id }: { id: string }): JSX.Element | null {
  if (!isNew(id)) return null
  return (
    <span
      title={NEW_TITLE}
      className="ml-1.5 rounded-sm px-[3px] align-[1px] font-mono text-[8.5px] font-semibold leading-none"
      style={{ color: 'rgb(255 196 64)', background: 'rgb(255 196 64 / 0.14)', boxShadow: 'inset 0 0 0 1px rgb(255 196 64 / 0.45)' }}
    >
      NEW
    </span>
  )
}

/** The small blue 3D / 2.5D mark after a 3D piece's name (threeD.ts) : a fixed
 *  blue in every theme, the 2.5D one lighter (no fill, a dashed edge). */
function DepthMark({ id }: { id: string }): JSX.Element | null {
  const m = depthMark(id)
  if (!m) return null
  const full = m === '3D'
  return (
    <span
      title={full ? THREE_D_TITLE : TWO_HALF_D_TITLE}
      className="ml-1.5 rounded-sm px-[3px] align-[1px] font-mono text-[8.5px] font-semibold leading-none"
      style={{
        color: full ? 'rgb(56 182 255)' : 'rgb(56 182 255 / 0.85)',
        background: full ? 'rgb(56 182 255 / 0.14)' : 'transparent',
        boxShadow: full ? 'inset 0 0 0 1px rgb(56 182 255 / 0.45)' : undefined,
        outline: full ? undefined : '1px dashed rgb(56 182 255 / 0.5)',
        outlineOffset: full ? undefined : '-1px'
      }}
    >
      {m}
    </span>
  )
}

/** "needs films" / "needs camera" : a neutral grey tag (NEEDS, threeD.ts). */
function NeedsTag({ id }: { id: string }): JSX.Element | null {
  const n = NEEDS[id]
  if (!n) return null
  return (
    <span
      title={n.title}
      className="ml-1.5 rounded-sm border border-muted/40 px-[3px] align-[1px] font-mono text-[8.5px] leading-none text-muted"
    >
      {n.tag}
    </span>
  )
}

export function SearchSelect({
  value,
  options,
  onChange,
  placeholder = 'select…',
  className = '',
  title,
  resetAfterPick = false,
  menuWidth = 232
}: {
  value: string
  options: SearchOption[]
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  title?: string
  /** Action pickers ("+ fx") always show the placeholder, never the last pick. */
  resetAfterPick?: boolean
  menuWidth?: number
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const uiZoom = useStore((s) => s.uiZoom)
  const [q, setQ] = useState('')
  const [cursor, setCursor] = useState(0)
  const [rect, setRect] = useState<{ left: number; top: number; below: boolean } | null>(null)
  const btnRef = useRef<HTMLButtonElement | null>(null)
  const popRef = useRef<HTMLDivElement | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const query = q.trim().toLowerCase()
  const groups = useMemo(() => {
    const scored = options
      // "new" lists the NEW pieces alone (no other name that merely holds those letters)
      .map((o, i) => ({ o, i, s: query === 'new' ? (isNew(o.value) ? 0 : null) : searchScore(markWord(o), query) }))
      .filter((x): x is { o: SearchOption; i: number; s: number } => x.s !== null)
    const byGroup = new Map<string, { o: SearchOption; i: number; s: number }[]>()
    for (const x of scored) {
      const g = x.o.group ?? ''
      const arr = byGroup.get(g)
      if (arr) arr.push(x)
      else byGroup.set(g, [x])
    }
    return [...byGroup.entries()]
      .map(([g, items]) => ({
        group: g,
        best: Math.min(...items.map((x) => x.s)),
        items: items.sort((a, b) => a.s - b.s || a.i - b.i)
      }))
      .sort((a, b) => a.best - b.best)
  }, [options, query])

  const flat = useMemo(() => groups.flatMap((g) => g.items.map((x) => x.o)), [groups])

  useEffect(() => setCursor(0), [query])

  // Anchor in VIEWPORT space : the racks live inside scrollable, clipping
  // columns where an absolutely-positioned menu gets cut off. The viewport of
  // the window the button is in (a page can have a window of its own : Body).
  useLayoutEffect(() => {
    if (!open) return
    const view = ownerWindow(btnRef.current)
    const place = (): void => {
      const btn = btnRef.current
      const b = btn?.getBoundingClientRect()
      if (!btn || !b) return
      // Viewport pixels → the zoomed chrome's own pixels (see uiZoom.ts).
      const z = effectiveZoom(btn)
      const room = view.innerHeight - b.bottom
      setRect({
        left: Math.max(4, Math.min(b.left, view.innerWidth - menuWidth * z - 4)) / z,
        top: (room > 260 * z ? b.bottom + 2 : b.top - 2) / z,
        below: room > 260 * z
      })
    }
    place()
    view.addEventListener('scroll', place, true)
    view.addEventListener('resize', place)
    return () => {
      view.removeEventListener('scroll', place, true)
      view.removeEventListener('resize', place)
    }
    // uiZoom : zooming the UI moves the button without any resize or scroll
    // event, so re-anchor on it too.
  }, [open, menuWidth, uiZoom])

  useEffect(() => {
    if (!open) return
    const view = ownerWindow(btnRef.current) // (its own window's clicks)
    const down = (e: globalThis.MouseEvent): void => {
      const t = e.target as Node
      if (!popRef.current?.contains(t) && !btnRef.current?.contains(t)) setOpen(false)
    }
    view.addEventListener('mousedown', down)
    return () => view.removeEventListener('mousedown', down)
  }, [open])

  // Keep the highlighted row visible while arrowing through a long list.
  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector('[data-cursor="1"]')?.scrollIntoView({ block: 'nearest' })
  }, [open, cursor])

  const pick = (v: string): void => {
    onChange(v)
    setOpen(false)
    setQ('')
  }

  const current = options.find((o) => o.value === value)
  const shown = resetAfterPick
    ? placeholder
    : current
      ? `${current.prefix ?? ''}${current.label}`
      : placeholder

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        title={title}
        onClick={(e) => {
          e.stopPropagation()
          setQ('')
          setOpen((o) => !o)
        }}
        className={`input select-compact truncate text-left ${className}`}
      >
        {shown}
      </button>
      {open && rect && (
        <div
          ref={popRef}
          style={{
            left: rect.left,
            ...(rect.below ? { top: rect.top } : { bottom: ownerWindow(btnRef.current).innerHeight / effectiveZoom(btnRef.current) - rect.top }),
            width: menuWidth
          }}
          className="fixed z-50 flex max-h-[17rem] flex-col overflow-hidden rounded border border-border bg-panel2 shadow-lg"
          onClick={(e) => e.stopPropagation()}
          // Keep the search input focused when clicking the popup's chrome (group
          // headings, padding). Otherwise focus falls to <body> and the app's
          // bare-key shortcuts (R, S, 1-9, Esc) fire while you type : its guard
          // is `target.tagName === 'INPUT'`. Options handle their own click, so
          // this only preventDefaults the non-interactive regions.
          onMouseDown={(e) => {
            if (e.target !== inputRef.current) e.preventDefault()
          }}
        >
          <input
            ref={inputRef}
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="search…"
            spellCheck={false}
            className="input m-1 shrink-0 px-2 py-1 text-[11px]"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setCursor((c) => Math.min(c + 1, flat.length - 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setCursor((c) => Math.max(c - 1, 0))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                if (flat[cursor]) pick(flat[cursor].value)
              } else if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation() // don't also close the page behind us
                setOpen(false)
              }
            }}
          />
          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto pb-1">
            {flat.length === 0 && <div className="px-3 py-2 text-[11px] text-muted">no match</div>}
            {groups.map((g) => (
              <div key={g.group || '_'}>
                {g.group && (
                  <div className="px-2 pb-0.5 pt-1 font-mono text-[9px] uppercase tracking-wide text-muted">
                    {g.group}
                  </div>
                )}
                {g.items.map(({ o }) => {
                  const idx = flat.indexOf(o)
                  return (
                    <button
                      key={o.value}
                      type="button"
                      data-cursor={idx === cursor ? '1' : '0'}
                      title={o.title}
                      onMouseEnter={() => setCursor(idx)}
                      onClick={() => pick(o.value)}
                      className={`block w-full truncate px-3 py-0.5 text-left text-[11px] transition-colors ${
                        idx === cursor ? 'bg-accent/15 text-accent' : 'hover:text-accent'
                      } ${o.value === value && !resetAfterPick ? 'text-accent' : ''}`}
                    >
                      {o.thumb && <img src={o.thumb} alt="" draggable={false} className="mr-1.5 inline-block h-[18px] w-8 rounded-sm object-cover align-middle" />}
                      {o.prefix}
                      {o.label}
                      <DepthMark id={o.value} />
                      <NewMark id={o.value} />
                      <NeedsTag id={o.value} />
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
