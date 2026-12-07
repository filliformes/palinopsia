// The keyboard cheat-sheet (opened with `?`). This app keys nearly its whole
// alphabet; without one place to see them the bindings are invisible. Kept in
// sync BY HAND with App's global onKey handler : when a shortcut changes there,
// change it here. Closes on backdrop click or Esc (App owns the Esc path).

import { SOURCE_EDITOR_KEY } from '../shaders/userShaders'

const GROUPS: Array<{ title: string; rows: Array<[string, string]> }> = [
  {
    title: 'Full-page views',
    rows: [
      ['O', 'Output / mapping (in its own window : brings it up)'],
      ['⇧O', 'Complex Output, in its own window : several screens, slices, warps, masks, soft edges'],
      ['T', 'Lights : DMX lights on the picture, shows, cues, the console (on the map : arrows move the selected light, Delete removes it (press again to remove several), Ctrl+D duplicates it)'],
      ['W', 'World editor'],
      ['Q', 'Sequence : the scenes, the Sonify keys and the Body rule timeline (in its own window : brings it up)'],
      ['S', 'Sonify (image → sound; in its own window : brings it up)'],
      ['B', 'Body (embodied control; in its own window : brings it up)'],
      ['K', 'Resolume OSC mapper'],
      [SOURCE_EDITOR_KEY, 'Source Editor : write a shader, or a copy of any one, as your own (again : close it)']
    ]
  },
  {
    title: 'Right column & panels',
    rows: [
      ['M', 'Mixer ↔ Layers'],
      ['F', 'Finishing'],
      ['G', 'Feel : whole-picture dials'],
      ['E', 'Assemble tab (again : back to the layers)'],
      ['A', 'Connect tab : audio · MIDI · OSC · dataflou · Ableton Link · Resolume · Agent (again : back to the layers)'],
      ['D', 'Fold Modulation'],
      ['X', 'Fold Master FX'],
      ['I', 'Fold Inspector'],
      ['V', 'Big preview : fold the panels under it (and back)'],
      ['⇧V', 'The dome on : the preview as the 3D dome viewer, or the flat master (right-click the preview : the same)'],
      ['Click the preview', 'Play on a source or effect that takes a click (Thick Paint : click or drag moves the light · Fingernail : click or drag moves the hand · Marbling : a drop · hold : pour · drag : a trail, its comb tool : drag a stylus, ⇧-drag a five-tine comb · Relief : drag to draw · Living Brushes : drag paints a stroke that keeps replaying itself · Diffusion : drag draws its tool’s curve of color · Stamp : click lays a copy, drag a trail · Automata : click a glyph for a new one · Quasicrystal Tiling : click sends a flip wave · Echo Lines : drag draws a ridge into the line · Reaction (multi-scale turing) : click or drag pushes the pattern, ⇧ down · Fur : drag to comb, click to part · Sand Plate : click rings it, drag a finger through the sand · Drape : grab the cloth, let go and it falls · Touch : push, swirl, drag or magnify the picture, a shockwave in rings · Ripple : click a stone, drag a finger through the water · Slick : click spills oil, drag pours · Terrain : press the land down · Point Cloud : the points part under your hand · Dividing Cells : drag moves the light that feeds them · Break : a click breaks the picture there · Droste : click or drag puts the spiral’s center · Painted Frames : click or drag paints on the film) · Body’s Pinch = click : a pinch does the same'],
      ['Drag / wheel on a 3D object', 'Model, Grid Mesh, a Point Cloud of a file : drag turns the one under the cursor any way · wheel over it : nearer or farther (each drag, each run of notches : one undo step) · a preset or ↺ puts it back']
    ]
  },
  {
    title: 'Inspector focus',
    rows: [
      ['P', 'Vibe Palette  ·  ⇧P cycles presets'],
      ['C', 'Context  ·  ⇧C cycles presets']
    ]
  },
  {
    title: 'Performance',
    rows: [
      ['1–9', 'Recall scene'],
      ['0', 'Panic flush (empty feedback buffers)'],
      ['R', 'Randomize (Transport’s current mode)'],
      ['Right-click ⚄', 'Any dice : Randomize timed to Morph (green : it fades in over the Morph time)'],
      ['Right-click Vary', 'Any Vary : Vary timed to Morph (green : the variant fades in over the Morph time)'],
      ['Right-click ⚄ / Vary → Modulate…', 'A modulator or Macro knob presses it on each rise (badge M2; at most twice a second for a dice)'],
      ['H', 'Freeze / hold the output'],
      ['.', 'Black : the whole show (picture and sound) to black over the Morph time  ·  again : back'],
      ['L', 'Learn on / off : MIDI and OSC controllers'],
      ['Esc', 'Close this sheet, then the top page (the Source Editor first) · exit Learn'],
      ['Esc on the output', 'Close a fullscreen output over the controls, else back to them (an installation : hold Esc or O 1.5 s)'],
      ['Ctrl ⇧O', 'Leave an installation, from any window']
    ]
  },
  {
    title: 'Session & zoom',
    rows: [
      ['?', 'This sheet (again : close it)'],
      ['Ctrl K', 'Search everything : sources, effects, parameters, presets, themes, pages, commands (again : close it)'],
      ['Ctrl S', 'Save session'],
      ['Ctrl F', 'Fulldome output on / off'],
      ['Ctrl Z', 'Undo  ·  Ctrl ⇧Z / Ctrl Y redo'],
      ['Ctrl + / −', 'Zoom UI  ·  Ctrl 0 resets'],
      ['Ctrl wheel', 'Zoom UI']
    ]
  },
  {
    title: 'In the Source Editor',
    rows: [
      ['Ctrl S', 'Save the shader (one that plays changes live)'],
      ['Esc', 'Close it (outside the code)'],
      ['Ctrl F', 'Find and replace in the code'],
      ['Ctrl Z', 'Undo in the code  ·  Ctrl ⇧Z redo'],
      ['Ctrl /', 'Comment the line on / off'],
      ['Tab', 'Indent  ·  ⇧Tab unindent'],
      ['Alt ↑ / ↓', 'Move the line']
    ]
  },
  {
    title: 'In the dome viewer (the Output page’s or the preview as the dome, once clicked)',
    rows: [
      ['W A S D / ↑ ↓ ← →', 'Walk or fly  ·  ⇧ runs'],
      ['E / Q', 'Up / down while flying'],
      ['F', 'Walk / fly'],
      ['R', 'The best seat (the center of the sphere)'],
      ['Esc', 'Leave the expanded view, or let the keyboard go']
    ]
  },
  {
    title: 'In Complex Output’s Map (⇧O)',
    rows: [
      ['↑ ↓ ← →', 'Move the slice or the picked points by 1 pixel  ·  ⇧ 10  ·  Alt 0.1'],
      ['Space drag / middle drag', 'Pan the view (the wheel zooms)'],
      ['Ctrl D · Ctrl A', 'Duplicate the slice · pick all its points'],
      ['Delete', 'Remove what is in hand'],
      ['Enter · Backspace · Esc', 'While drawing a polygon or a mask : close it · take back the last point · drop it'],
      ['Esc', 'Let go of the points, then the mask, then the slice']
    ]
  },
  {
    title: 'In the search (Ctrl K)',
    rows: [
      ['↑ ↓', 'Choose  ·  PgUp / PgDn by eight'],
      ['Tab', 'The next kind (sources, effects, parameters…)  ·  ⇧Tab the one before'],
      ['Enter', 'Pick it : a source goes in the selected slot, an effect in the selected rack, a parameter is shown and flashed'],
      ['Esc', 'Close it  ·  with the field empty, your recent picks come first']
    ]
  },
  {
    title: 'In the World editor',
    rows: [
      ['↑ ↓ ← →', 'Step through the Worlds'],
      ['Enter', 'Apply the selected World (double-click one too)']
    ]
  },
  {
    title: 'Mouse',
    rows: [
      ['Double-click', 'A slider, fader or knob : back to its default'],
      ['Right-click a control', 'Persistent · Set in every scene (a Sonify slider too; a whole layer, effect chip, source card or modulator card : right-click it)'],
      ['Right-click an M', 'Clear all the modulation on that control'],
      ['Ctrl / Alt drag an effect', 'Copy it into another rack (a plain drag moves it)'],
      ['⇧ drag a knob', 'Finer (Macro knobs, the Mixer)'],
      ['Right-click Output', 'Watch the Output in a window · the Output page in a window'],
      ['Right-click Body, Seq or Sonify', 'The page in a window of its own'],
      ['Right-click the Master FX', 'Save the chain as one of yours (my chains) · rename or delete them'],
      ['Right-click Load', 'Add the picked session as scenes · its earlier versions · link a folder of sessions'],
      ['A scene chip', 'Click : recall (on the beat when LAND is set) · Ctrl+click : at once · ⇧-click : put it on the cue (its fader and TAKE beside the scenes) · right-click : its own transition, save, duplicate, rename'],
      ['A steps card', 'Drag : draw the bars · click : rest / play · right-click a step : its condition · hold FILL (⇧-click : keep it on)'],
      ['The rule timeline (Seq)', 'Drag a rule onto its row or draw : a block · drag it to move, its ends to resize (⇧ : finer) · Alt-drag : a copy · double-click or Enter : exact · Delete : remove · Ctrl wheel : zoom']
    ]
  },
  {
    title: 'In Sonify & the audio tab',
    rows: [
      ['⇧ drag a slider', 'Finer : a tenth of the speed'],
      ['Click a value', "Type it (the Collage's levels and filters, the Ring cutoff, the Strates crossover : 4250, 4.2k, -6)"],
      ['Drag a Space number', 'Up / down to change it (⇧ : finer) · drag a voice on the Room map to place it'],
      ['Drag an EQ point', 'The output EQ (audio tab) : frequency across, gain up and down · wheel over it : Q · double-click : band on / off, or a new bell · Delete : band off · Esc : close']
    ]
  }
]

export function ShortcutHelp({ onClose }: { onClose: () => void }): JSX.Element {
  return (
    <div
      className="fixed inset-0 z-[210] flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-[640px] max-w-[92vw] overflow-y-auto rounded-lg border border-border bg-panel p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-mono text-[13px] uppercase tracking-wide text-text">Keyboard shortcuts</h2>
          <button
            onClick={onClose}
            className="rounded px-1.5 py-0.5 font-mono text-[12px] leading-none text-muted transition-colors hover:text-accent"
            title="Close (Esc)"
          >
            ✕
          </button>
        </div>
        <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          {GROUPS.map((g) => (
            <div key={g.title} className="min-w-0">
              <div className="mb-1 font-mono text-[9px] uppercase tracking-wide text-accent2">{g.title}</div>
              <div className="flex flex-col gap-0.5">
                {g.rows.map(([keys, label]) => (
                  <div key={keys} className="flex items-baseline gap-2">
                    <kbd className="shrink-0 rounded border border-border bg-panel2 px-1.5 py-0.5 font-mono text-[10px] text-text">
                      {keys}
                    </kbd>
                    <span className="min-w-0 text-[11px] text-muted">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 border-t border-border pt-2 text-[10px] text-muted">
          Bare letters are ignored while a text field is focused, and under the Source Editor (its keys are its own). In a page's own window (Output, Body, Sequencer, Sonify) they still play the instrument. Most of these are also MIDI-learnable : press{' '}
          <kbd className="rounded border border-border bg-panel2 px-1 font-mono text-[10px]">L</kbd>.
        </p>
      </div>
    </div>
  )
}
