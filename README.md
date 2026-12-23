# Palinopsia

> *palinopsia (n.): the persistence or recurrence of a visual image after the stimulus is gone.*

An **OSC-controlled ISF visual instrument** : the visual sibling to
[dataFLOU](https://github.com/filliformes/dataFLOU_compositor). A lightweight Electron +
WebGL2 **four-layer compositor**, *played* over OSC (by a controller, a sound computer or another app)
rather than patched like a tool. It composites layers of shader synthesis and
treated video through blend modes, per-source / per-layer / master ISF effect
racks, a modulation brain, and a curated Randomize, into a fullscreen or
network output, flat or under a dome. The picture also plays as sound (Sonify), in
stereo or placed around a room of speakers, on its own or through SpatGRIS, and lights
the room : DMX lights placed on the picture take their colors from it (the Lights page).

- **Matte over neon** : near-black canvas, one accent, glitch as controlled texture.
- **Curated, not open-ended** : a fixed instrument topology; Randomize draws from
  aesthetic sub-ranges, never raw shader min/max.
- **Played, not patched** : every parameter reachable over OSC, MIDI, or the UI,
  through a single write path.

<!-- support-top -->
**Palinopsia is free and open source.** If it plays a part in your work, you can
[buy its author a coffee ☕](https://buymeacoffee.com/filliformes).
<!-- /support-top -->

![The Palinopsia compositor](docs/images/interface-compositor.jpg)

*The instrument: live preview and scene bank at the top left (each scene with its still,
the cue fader and TAKE under the bank), the Inspector for whatever is selected below it
(here Living Brushes, its controls in three columns : who draws, loop and brush, strokes
and paint), the Master FX strip under that, the transport along the bottom (the
**wipe** transition beside MORPH, LAND on the bar), and the layer stack down the right
column, each layer in its four steps (IN, MIX, FX, OUT) : here **Living Brushes** on Layer 2
over a **Cloud Study** on Layer 1 (the Painted Film theme).*

### What it looks like

Every frame below was made by the app alone, no external footage: pick a recipe
from the **Generate** menu and it builds an entire coherent session : sources,
racks, palette, World and macro biases : in one click.

| | | |
|---|---|---|
| ![Op-Art](docs/images/shot-opart.jpg)<br>**Op-Art** : a grid warped and folded until it breathes | ![Datamosh](docs/images/shot-datamosh.jpg)<br>**Datamosh** : a slit-scan torn into RGB compression noise | ![Mycelial](docs/images/shot-mycelial.jpg)<br>**Mycelial** : reaction-diffusion filaments, grown then eroded |
| ![Cathode Ray](docs/images/shot-crt.jpg)<br>**Cathode Ray** : phosphor scanlines, one colour on black | ![Analog moiré](docs/images/shot-moire.jpg)<br>**Analog moiré** : a wobbulated interference field | ![Cut-Up](docs/images/visual-cut-up.jpg)<br>**Cut-Up** : a wall of films, each in its own torn piece |
| ![Gravity Well](docs/images/shot-gravity-well.jpg)<br>**Gravity Well** : a floor of points sinking into a funnel, ringing with ripples | ![Line Wall](docs/images/shot-line-wall.jpg)<br>**Line Wall** : machine-cut bars laid on a wall that runs off to the side | ![Crossing](docs/images/shot-crossing.jpg)<br>**Crossing** : full-height bars, each leaning its own way |
| ![Oil Cloud](docs/images/shot-oil-cloud.jpg)<br>**Oil Cloud** : one billowing cloud, ray-traced and painted in oil, warm toward the light, cool in its folds | ![Orbit](docs/images/shot-orbit.jpg)<br>**Orbit** : a figure of points circled in space, here a ring rolling through itself | ![Oil Sky](docs/images/shot-oil-sky.jpg)<br>**Oil Sky** : a cloudscape painted in thick oil, the light low behind it |
| ![Marbling](docs/images/shot-marbling.jpg)<br>**Marbling** : drops of paint floating on water, each new one pushing the others into rings | ![Marbled Paper](docs/images/shot-marbled-paper.jpg)<br>**Marbled Paper** : slow currents comb the paint into veins, like the endpapers of an old book | ![Night Bath](docs/images/shot-night-bath.jpg)<br>**Night Bath** : bright inks on dark water, carried along by currents and swirls |
| ![Liquid Metal](docs/images/shot-liquid-metal.jpg)<br>**Liquid Metal** : strokes of molten chrome fusing where they cross, every reflection sliding along them as the lamp goes round | ![Clay Studio](docs/images/shot-clay-studio.jpg)<br>**Clay Studio** : rolls of modeling clay with real volume, laid on a pale table under one soft lamp | ![Pelt](docs/images/shot-pelt.jpg)<br>**Pelt** : a coat of real hairs under a studio lamp, breathing in a slow wind |
| ![Singing Plate](docs/images/shot-singing-plate.jpg)<br>**Singing Plate** : sand on a vibrating plate, gathered on the still lines of the note it rings at | ![Glasshouse](docs/images/shot-glasshouse.jpg)<br>**Glasshouse** : a soft world seen through rained-on glass, the color split at every edge | ![Print Shop](docs/images/shot-print-shop.jpg)<br>**Print Shop** : the picture run off a press, its inks out of register on the screen |
| ![Pond](docs/images/shot-pond.jpg)<br>**Pond** : the picture under water, rain ringing it and whatever moves in it stirring it | ![Glitched Memory](docs/images/shot-glitched-memory.jpg)<br>**Glitched Memory** : time smeared and broken inside its own memory, the trails torn and crushed, then glitched again | ![Broken Glass](docs/images/shot-broken-glass.jpg)<br>**Broken Glass** : a pane over the picture, hit again and again, its cracks racing out and its shards tilting into the light |
| ![Coral Print](docs/images/shot-coral-print.jpg)<br>**Coral Print** : mazes and spots grown over the picture, printed where its lights and edges ask for them | ![Endless Spiral](docs/images/shot-endless-spiral.jpg)<br>**Endless Spiral** : a pattern wound into itself, the whole frame spiraling inward without end | ![Noise Matte](docs/images/shot-noise-matte.jpg)<br>**Noise Matte** : raw noise shaped into mattes, cut, colored and stacked |
| ![Chrome Idol](docs/images/shot-chrome-idol.jpg)<br>**Chrome Idol** : a mirror knot turning slowly in the dark, inside a second shape with an oily skin | ![Fragments](docs/images/shot-fragments.jpg)<br>**Fragments** : an object breaking into its triangles on the beat, the shards flung out before they gather back | ![Sounding Mesh](docs/images/shot-sounding-mesh.jpg)<br>**Sounding Mesh** : a grid mesh the sound tears open, its shards and wires thrown around a lit core |
| ![Endless Land](docs/images/shot-endless-land.jpg)<br>**Endless Land** : flying low along a snowy ridge over a land that never ends | ![Sand on the Beat](docs/images/shot-sand-on-the-beat.jpg)<br>**Sand on the Beat** : dunes lifted into points, a figure of sand floating in the dark | ![Slick](docs/images/shot-slick.jpg)<br>**Slick** : crude oil spreading over Marbled Paper, the petrol rainbow only at its thin edges |
| ![Alien Script](docs/images/shot-alien-script.jpg)<br>**Alien Script** : a page of an unknown script, each glyph grown by a cellular automaton and wired with circuit traces | ![Quantum Vacuum](docs/images/shot-quantum-vacuum.jpg)<br>**Quantum Vacuum** : the empty space of quantum physics, a seething foam where pairs of particles flicker in and out | ![Casimir](docs/images/shot-casimir.jpg)<br>**Casimir** : two plates in the vacuum, the foam between them calmed to the waves that fit |
| ![Painted Film](docs/images/shot-painted-film.jpg)<br>**Painted Film** : brush strokes that keep replaying the gesture that drew them, in the colors of the picture under them | ![Hatched Paper](docs/images/shot-hatched-paper.jpg)<br>**Hatched Paper** : crosshatched strokes that keep drawing themselves on paper | ![Gradient Wake](docs/images/shot-gradient-wake.jpg)<br>**Gradient Wake** : colors carried on curves, spread into a soft gradient that keeps moving |
| ![Frozen Moments](docs/images/shot-frozen-moments.jpg)<br>**Frozen Moments** : an unseen moving picture kept only as copies frozen where they landed | ![Taken Apart](docs/images/shot-taken-apart.jpg)<br>**Taken Apart** : a scanned ruin as a cloud of points, cut apart and put back together on the beat | ![Three Views](docs/images/shot-three-views.jpg)<br>**Three Views** : a scanned place seen in panels, sections sweeping through it |
| ![Iridescent Bands](docs/images/shot-iridescent-bands.jpg)<br>**Iridescent Bands** : a table of sixteen colors whose channel sums wrap over smooth gradients | ![Color Cycling](docs/images/shot-color-cycling.jpg)<br>**Color Cycling** : the table turning on its own, the bands flowing through the tones | ![A wipe](docs/images/shot-wipe.jpg)<br>**A wipe** : one scene handing over to the next, caught halfway, its torn edge crossing the frame |
| ![Thick Paint](docs/images/shot-thick-paint.jpg)<br>**Thick Paint** : paint laid thick on the film, a new painting on every drawing, then lit | ![Paint in the Light](docs/images/shot-paint-in-light.jpg)<br>**Paint in the Light** : paint on a film strip with the light shining through it, as a projector would | ![Scratched Stock](docs/images/shot-scratched-stock.jpg)<br>**Scratched Stock** : marks gouged with a fingernail down through the colored layers of the stock |
| ![Scratched Words](docs/images/shot-scratched-words.jpg)<br>**Scratched Words** : words scratched into black leader with a pin, written again on every drawing so the letters boil | ![Dots of Light](docs/images/shot-dots-of-light.jpg)<br>**Dots of Light** : dots of light out of focus, swelling and shrinking toward the edges of the frame | ![Penrose Floor](docs/images/shot-penrose-floor.jpg)<br>**Penrose Floor** : a floor of rhombi that never repeats, its patches flipping in waves |
| ![Budding Mass](docs/images/shot-budding-mass.jpg)<br>**Budding Mass** : a mass of cells that feeds, divides and buds toward the light | ![Folding Genome](docs/images/shot-folding-genome.jpg)<br>**Folding Genome** : one long thread folded into colored territories, the way the genome is folded | ![Diatoms](docs/images/shot-diatoms.jpg)<br>**Diatoms** : patterns at several scales competing, nested inside each other like the shells of diatoms |

*(The first two rows are from v1.0.0, the third from v1.2.6 (Lattice, Perspective and
Lowercase's slant, each straight from its Space theme), the fourth from v1.3.0 : the
**Oil Cloud** and **Cloud Study** generators and Lattice's new forms; the fifth from v1.3.1
(Marbling), the next two from v1.3.2 (the surfaces, Glass and Print), the next two from
v1.3.3 (Ripple, Time Glitch, Break, Morphogen, Droste and Noise) and the last two from
v1.3.5 (the Model, the Grid Mesh, the Terrain and the Point Cloud), the next four from
v1.3.6 (Automata, Fluctuations, Living Brushes, Diffusion, Stamp, Strata, Colorize's Early
Digital looks, and a wipe from Iridescent Bands into Hatched Paper caught halfway), the last
three from v1.3.7 (Thick Paint, Fingernail, Scratched Words, Light Dots, Quasicrystal Tiling,
Dividing Cells, Folding Chain and Reaction's multi-scale mode), each
straight from its Generate theme; the Slick frame is Marbled Paper with a Slick added on the Master FX. The
older shots stay in `docs/images/`.)*

---

## Contents

**Play it**
- [What it looks like](#what-it-looks-like) · [Concept](#concept) · [Getting started](#getting-started) · [Your first five minutes](#your-first-five-minutes)
- [Keyboard shortcuts](#keyboard-shortcuts) · [search everything](#search-everything-ctrlk) (`Ctrl+K`)
- [Clicking the preview](#clicking-the-preview) : play on the picture itself, with the mouse or a pinching hand (Marbling's drops, combs and swirls; turn and zoom the 3D objects)

**The instrument**
- [The layer stack](#the-layer-stack) : each strip in four steps (IN · MIX · FX · OUT) : sources · A/B mix · racks · blends · masks · feedback · [the Mixer](#the-mixer) : A·B crossfader · hue harmony · coupling to the sound · [the Audio Layer](#the-audio-layer) : sound files, live inputs and NDI® sources into Sonify's mix
- [Video sources](#video-sources) : import (DXV/HAP/ProRes…) · transport · modulatable playhead · granulation · the clip's own sound (level, volume) · [sound files](#audio-sources) (Import audio) · [Spout / Syphon input](#spout--syphon-input)
- [Collage](#collage--a-wall-of-films-key-source-gen-collage) : a wall of films cut up by the Autocutter partition · four shapes (cut-up, mosaic, torn, shaped) · stack · warp · folder or Assemble-bank feed
- [The Transport bar](#the-transport-bar-bottom) · [Scene transitions](#scene-transitions) : wipe, iris, slide, zoom, turn, crumble, scan, pattern · [Feel : whole-picture dials](#feel--whole-picture-dials-key-g)
- [Macro Controller](#macro-controller-16-knobs--xy-pads) (16 knobs + XY pads) · [Modulation brain](#modulation-brain-8-modulators--matrix) : 21 modulator types in six families · [shaping a binding](#shaping-a-binding--combine-threshold-integrate) : combine · threshold · integrate · [colors by their parts](#colors-by-their-parts) : hue · saturation · brightness · alpha
- [Sequencer](#sequencer-key-q) (in the app, or in a window of its own) : lanes under one transport (scenes · Sonify keys · the Body rule timeline · light cues) · auto-pilot · long-forms (Burial · Long-Take · Frame-Weave)
- [Worlds / diegesis](#worlds--diegesis-key-w) : the World editor · World amount
- [Audio in](#audio-in) : analyser · monitoring · denoiser · Performance · [MIDI](#midi) : learn (bend, aftertouch, catch) + clock in and out · [Body : embodied control](#body--embodied-control-key-b) (in the app, or in a window of its own) · [Depth (2.5D)](#depth-25d) : the picture's own depth, by a model that ships in the app
- [Output & mapping](#output--mapping-key-o) : the Output page (in the app, or in a window of its own) · **output transform** (the whole frame moved, turned, spun) · **fulldome** (210° domemaster, every mapping slider playable, a dome viewer at real size you can walk in) · composition size · installation · Flash safety
- [Complex Output](#complex-output--several-screens-shifto) (`Shift+O`, or **COMPLEX OUTPUT** in the Output page's header) : several projectors at once · slices of the picture or of one layer · corners, grid, curved and Bezier warps, polygons · masks · soft edges · a list of what is wrong
- [Lights](#lights--dmx-fixtures-on-the-picture-key-t) (key `T`, or **LIGHTS** in the Output page's header) : DMX lights (bars, spots, rings, matrices) placed on the picture · a five-step **Set up** guide for an Enttec DMX USB Pro · Art-Net, sACN, WLED · looks, classic and digital effects, tuning · groups · shows · cues · light setups · the console
- [Sonify : image to sound](#sonify--image-to-sound-key-s) (in the app, or in a window of its own) : twelve voices (Spectra · Filter · Orbit · Raster · Transmission · Flow · Events · Signal · Chord · Synth · Collage · Assemblage) · quantizer (18 scales) · output EQ + glue · audio in recordings · [Space](#space--the-voices-in-the-room) : the voices on a speaker dome, or as objects for SpatGRIS
- [Assemble : the automatic editor](#assemble--the-automatic-editor-key-e) : corpus point cloud · matching modes · cut pace + time curves · export
- [Sessions, scenes & themes](#sessions-scenes--themes) : session media (relink · collect) · a session added as scenes · Generate (252 themes, and Init) · [Persistent](#persistent--what-stays-put) controls, layers, effects, sources and modulators · Set in every scene
- [Metasurface](#metasurface--the-continuous-scene-space) · [Randomize & Vary](#randomize--vary) · [Undo](#undo)

**The vocabulary**
- [Sources](#sources-72) (72 : 71 generators and the [Audio](#audio-sources) source of a sound file) · [Effects](#effects) (67 FX) ·
  [Native nodes](#native-nodes) (36) · [Master finalizers](#master-finalizers--pinned-always-last)
- [Blend modes](#blend-modes) (20) · [an effect's blend and area](#blend-and-area--how-and-where-an-effect-lands) : how and where each effect lands
- [Source Editor](#source-editor--your-own-shaders-alte) : write your own generators and effects, or start from a copy of any built-in one

**Control & internals**
- [Resolume OSC mapper](#resolume-osc-mapper-key-k) : Palinopsia signals × any Resolume address, read from a composition
- [OSC implementation](#osc-implementation) : inbound · outbound · OSCQuery · [OSC Learn](#osc-learn--any-controller-in-its-own-addresses) · setup
- [dataflou mesh](#dataflou-mesh) : Palinopsia as a node on the mesh, its sources and destinations
- [Ableton Link](#ableton-link) : the tempo, the bar and play / stop shared with every Link app on the network
- [Agent (MCP)](#agent-mcp) : an AI agent on this computer reads and plays Palinopsia, looks at the output, writes shaders
- [Stack & architecture](#stack) · [Aesthetic guardrails](#aesthetic-guardrails) · [Credits & license](#credits--license)

---

## Concept

Palinopsia is a **compositor you perform**, not a patcher you wire. Its topology is
fixed and its vocabulary is curated: a seed library of glitch / generative /
digital-arts shaders that *is* the instrument's voice. You build an image by
stacking layers, treating each through effect racks, mastering the whole through
three pinned finalizers, and steering all of it live : by hand, by an internal
modulation brain, or over OSC from a companion "brain" (a sound computer, a synth, any OSC app).

It also **reads audio** rather than merely pulsing to it: a shared audio bus, an
A↔B coupling engine (synchresis as balance behaviour), global World/diegesis
presets, and named Feel macros turn sound→image relations into playable
structure. A generative macro-form sequencer can then auto-pilot a whole set from
tagged scenes.

The papers, books and standards the instrument draws on are listed in
[docs/bibliography.md](docs/bibliography.md) (APA 7).

To see how it all connects, open the **[signal flow map](https://filliformes.github.io/palinopsia/signal-flow.html)**
(`docs/signal-flow.html`): every input, the control plane, the picture path, the sound's
paths, every output and every feedback loop, drawn from the code in the app's own
themes. Hover a block to follow its links and see the code it comes from. Its content is
`scripts/signal-flow/graph.mjs`; `npm run signal-flow` redraws it.

---

## Getting started

**Installing a release** : download it from the [releases page](https://github.com/filliformes/palinopsia/releases).

- **macOS (Apple Silicon)** : the app is signed ad hoc, not notarized. Drag Palinopsia into
  **Applications** first (run from the disk image or Downloads, macOS runs a hidden
  temporary copy), then run `xattr -cr /Applications/Palinopsia.app` once in Terminal, or
  open it and click **Open Anyway** in System Settings → Privacy & Security. Accept the
  local network prompt on the first launch (OSC, NDI and light output need it), and the
  camera / microphone prompts when you use them. **Screen capture is the one permission
  macOS never prompts for** : to use a screen or a window as a source, switch Palinopsia
  on under System Settings → Privacy & Security → **Screen & System Audio Recording**, then
  start the app again, because the permission is only read at launch. Until then the
  capture picker says so and offers the setting on a click. Nothing else needs it.
- **Windows** : the installer or the portable exe; SmartScreen : More info → Run anyway.
- **Linux** : the AppImage (`chmod +x` it, then run it) or the `.deb`.

**Building from source** :

```bash
npm install
npm run fetch:depth  # the AI depth engine into resources/depth (once, about 95 MB)
npm run fetch:pose   # the Body page's Room tracker into resources/pose (once, about 63 MB)
npm run dev          # electron-vite dev (edits hot-reload into the running app)
npm run typecheck    # tsc : node + web projects (both must be green)
npm run build        # electron-vite build (bundle only)
npm run build:win    # NSIS installer + portable
npm run build:mac    # DMG
npm run build:linux  # AppImage + deb
```

npm 11 runs a dependency's install script only when the project allows it :
`package.json` → `allowScripts` lets ffmpeg-static (it downloads ffmpeg), koffi (the
NDI bridge) and esbuild (the bundler) run theirs, and refuses serialport's native build
(it comes with the OSC library, ships its binaries, and is never used) and
electron-winstaller's (a Squirrel installer this app does not build). Electron itself
has no install script : on a brand-new clone, fetch its binary once with
`node node_modules/electron/install.js`. Don't run `npm audit fix --force` here : it
swaps in breaking majors (Tailwind 4 among them) to silence advisories in build-time
tools.

A hot update re-runs the edited module in place. The long-lived engines (Sonify, the
audio input, the body tracker) shut down their previous copy when that happens, so a
reload is only needed after a main-process or preload change.

**Depth AI** ships its engine inside the app. `npm run fetch:depth`
(`scripts/fetch-depth.mjs`) downloads Transformers.js 3.0.2, the onnxruntime-web
WebAssembly runtime it pins (1.21.0-dev.20241024) and Depth Anything V2 Small (fp16 and
8-bit weights, at a fixed revision) from cdn.jsdelivr.net and huggingface.co into
`resources/depth` (git-ignored, about 95 MB), checks every file against its SHA-256,
skips what is already there and writes a manifest last; `npm run fetch:depth -- --check`
only verifies. The build copies the verified files into the app (`extraResources`), and
CI runs the script before every build (cached). Without them the app runs, and Depth AI
asks for the fetch.

**The Room tracker** (the Body page's pose for everyone in the frame) ships the same way.
`npm run fetch:pose` (`scripts/fetch-pose.mjs`) downloads onnxruntime-web 1.30.0's WebGPU
build from cdn.jsdelivr.net, RTMO-s (OpenMMLab MMPose, Apache-2.0 : the ONNX export
OpenMMLab publishes on download.openmmlab.com, its `end2end.onnx` taken out of the zip) and
both license texts into `resources/pose` (git-ignored, about 63 MB), checks every file and
the zip against their SHA-256, follows no redirect and writes a manifest last; `-- --check`
only verifies. The build copies them into the app and CI fetches them before every build
(cached). Without them the app runs, and with Room on the Body page's header says what to fetch.

NDI needs no build step : the sender calls the NDI runtime through an FFI (`koffi`).
No build ever carries the NDI runtime : each user installs NDI on their own machine (see
[NDI](#ndi)), and `npm run release-check` refuses a build beside a leftover copy in
`resources/ndi`.

The Syphon addon (`native/syphon/`, macOS) is built by `sh native/syphon/build.sh`
(needs Xcode : it builds the Syphon framework from source, then the addon); CI does it
on the macOS job.

The native Spout addon (`native/spout/`) is optional and Windows-only; it's
rebuilt against the Electron ABI and loaded at runtime : the app runs fine
without it (the Spout toggle simply reports unavailable). Video ingest and
recording delivery use the bundled `ffmpeg-static`; a system `ffmpeg` on PATH (or
`OPSIA_FFMPEG`) overrides it.

On a laptop with two graphics chips, Palinopsia **asks for the discrete GPU** itself
(Windows otherwise leaves a program it doesn't know on the integrated chip, about 15x
slower on an RTX 4070 laptop), so no Windows graphics setting is needed.

On launch the app quietly **pre-warms the whole shader registry** in the
background (one compile per frame, starting ~1 s in) so scene recalls and
Randomize bursts hit the GPU program cache instead of stalling the driver. The
first-ever launch pays this once; it persists on disk afterwards.

## Your first five minutes

1. **Launch.** You land on a fresh random one-layer scene. Press **`R`** a few
   times : each press re-rolls the whole instrument (sources, racks, blends,
   modulators) from curated ranges, crossfading over the **MORPH** time.
2. **Open the Feel tab (`G`).** Drag **Density**, **Interruption ⇄ Flow**,
   **Wander** : these are the instrument's whole-picture dials, on top of everything.
   Double-click any slider to put it back to rest.
3. **Click a layer's source** (the **A** button) and play with its parameters in the
   **Inspector** below the preview. Every slider has a dice `⚄`, presets, and an
   **M** button to bind a modulator. The busiest sources and effects sort their
   controls into titled columns, and a control that does nothing in the current
   setting (a keyer that is off, the light angle of a flat relief) is greyed out,
   with the reason on hover; it still works. The bar under the preview sizes it (the
   panels below then scroll; double-click : automatic again, never under 160 px), and
   **V** (or the expand arrows at the end of the preview's right-hand capsule) folds the panels away for a
   big picture.
   **Drag files in from the desktop** : a film, a sound file, a picture (a
   [Specimen](#sources-72) of it; several pictures, its bank) or a folder (a Collage of
   its films; a folder of pictures only, a Specimen bank) onto a layer's **A** or **B** row, a sound onto an Audio Layer slot (a
   film there plays its soundtrack), a session file anywhere.
4. **Save a scene**: get something you like, click `+` in the Scene bank, then
   press `1`–`9` to recall it live (recalls morph over MORPH).
5. **Go fullscreen**: press **`O`**, pick a display, hit fullscreen. Or try
   **Generate** in the toolbar : 239 themed recipes that build a coherent
   session (visuals + World + palette + macro biases + motion) in one click. Its
   first entry, **Init**, is the opposite : a blank session to start from (empty
   layers, no effects, eight plain modulators ready to bind).

**Lost?** Press **`?`** anytime for the full keyboard cheat-sheet, and **`Ctrl+K`** to
find any effect, source, parameter, preset, theme or page by typing.

---

## Keyboard shortcuts

Bare keys are ignored while typing in a text field; `Ctrl/Cmd+S` always fires.

| Key | Action |
|---|---|
| `1`–`9` | Recall scene 1–9 |
| `P` / `Shift+P` | Open Vibe Palette / cycle its presets |
| `C` / `Shift+C` | Open Context / cycle its presets |
| `M` / `F` / `G` | Right column → Mixer / Finishing / **Feel** (Layers is the default view : `M` toggles Mixer↔Layers, or click the tab) |
| `O` | Output / Mapping page (while it is in its own window : brings it forward) |
| `Shift+O` | Complex Output, in its own window (raised when it is open) |
| `T` | **Lights** page : DMX lights placed on the picture (also the **LIGHTS** button in the Output page's header) |
| `W` | World editor |
| `Q` | Sequence page (while it is in its own window : brings it forward) |
| `S` | **Sonify** page (image-to-sound engine) (while it is in its own window : brings it forward) |
| `B` | **Body** page : embodied control (a camera → gestures + modulators) (while it is in its own window : brings it forward) |
| `K` | **Resolume OSC mapper** page : drive any Resolume address from Palinopsia's signals |
| `E` | Right column → **assemble** (the automatic editor) |
| `Alt+E` (`Cmd+Option+E` on a Mac) | **Source Editor** : write a shader of your own, or a copy of a built-in one |
| `A` | Right column → **Connect** tab |
| `D` / `X` / `I` | Collapse Modulation / Master-FX / Inspector |
| `V` | **Big preview** : fold the panels under the preview away, and back (the expand arrows at the end of the preview's right-hand capsule) |
| Drag / wheel on a 3D object (preview) | **Model**, **Grid Mesh** : a drag turns the one under the cursor any way, the wheel over it brings it nearer or sends it away (each drag, each run of notches : one undo step; a preset or ↺ puts it back). See [Clicking the preview](#clicking-the-preview) |
| `R` | Fire the Transport's selected Randomize |
| `H` | **Freeze / hold** the output (the ❄ latch : the Transport button lights while held) |
| `L` | **Learn** (MIDI and OSC controllers) on/off : from any tab or full-page view |
| `?` | Keyboard **cheat-sheet** : this table, in-app (Esc closes) |
| `0` | **Panic flush** : clear every self-feeding buffer (feedback / trails / rings / accumulators) at once |
| `.` | **Black** : the whole show (picture and sound) to black over the Morph time; again, back (the top bar's ■ Black) |
| `Esc` | Close the cheat-sheet, then Learn; otherwise close the Source Editor / Resolume / Body / Sequence / World / Sonify / Lights / Output. On a **fullscreen output** over the control window (not an installation), a tap of `Esc` closes the output itself; on any other output it hands focus back to the controls |
| `Ctrl/Cmd+K` | **Search everything** : effects, sources, parameters, presets, master chains, Generate themes, pages and commands in one palette (again : close it; see [below](#search-everything-ctrlk)) |
| `Ctrl/Cmd+Z` · `Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` | Undo · Redo (100 levels) |
| `Ctrl/Cmd+S` | Save session (the shader instead, while the Source Editor is open) |
| `Ctrl/Cmd+F` | **Fulldome** output on / off (a toast says which) |
| `Ctrl/Cmd` `+` / `-` / `0` · `Ctrl`+wheel | UI zoom in / out / reset (menus stay anchored at any zoom) |

In **Sonify** (also in the cheat-sheet) :

| Gesture | Action |
|---|---|
| `Shift`+drag a slider | Finer : a tenth of the speed, from where the drag starts |
| Click a value | Type it : the Collage's films in, hp, lp, ring in and Ring cutoff, the Strates crossover (`4250`, `4.2k`, `off`, `-6`) |
| Drag an output-EQ point | Frequency across, gain up and down (it moves once dragged past 3 px, so a click only selects it); the wheel over a point sets its Q, a double-click switches its band, `Delete` turns the selected band off. While the editor is open the app's one-key shortcuts wait; `Esc` closes it |
| Drag a Space number | Up or down to change it; drag a voice's dot on the Room map to place it |

**MIDI:** the **Learn** button (top bar), or the `L` key from anywhere : maps any
MIDI or OSC controller; see [MIDI](#midi).
**Everywhere:** double-click a slider/knob to reset it to its neutral value : including the A/B mix, harmony, coupling, background opacity / depth and the
video **in / out** trim handles. In a **number box**, what you type takes effect on
`Enter` or when you leave the box; `Esc` goes back to the value from before the edit and
changes nothing (leaving a box you emptied does the same). Right-click a control, a layer,
an effect, a source or a modulator card for
[**Persistent**](#persistent--what-stays-put) (scenes, Randomize and
Generate leave it as it plays) and **Set in every scene**.
**Feedback:** a brief **toast** confirms actions with no natural home on screen : a
recording saved (with its filename), a panic flush, or a live-capture that couldn't start
*and why* (permission denied / no device / cancelled). It passes over the top of the
picture, in glass, with a red dot when something went wrong; when a page covers the
picture, it docks in the empty middle of the [bottom toolbar](#the-transport-bar-bottom)
instead.

**Two small capsules in the preview's bottom corners** hold what those corners used to : at the
left, the scene (its arrows step through the bank) and the Morph time; at the right, the output's
size, the frame rate and the big preview's switch. They stay quiet until your mouse comes near. **Interface glass** (the capsules, the lens on the right
column's tabs, the lens a slider becomes while you hold it, `Ctrl+K` and the messages) sits
above the canvas, so it is never in the outputs, NDI or recordings. Every button keeps
its shape with a little of it too, the dropdowns and the chips with them : a lit rim, a sheen
fading down, a shade at the foot (no see-through there, so it costs nothing). The sections
get a gentler version (the layer cards, the Inspector, Master FX, the Mixer, Feel, the
finishing units, the Connect sections, the pages' cards : a lit top edge, a glow that fades
within the first lines, a soft lift; the long bars their top edge only), and the right
column's selected tab is the only one in a glass capsule. Turn it off with
**interface glass** in the **performance** tab (plain dark chips, remembered on this
computer); an installation runs without it. A slider's line is a string while you hold it : it
bends toward your hand and rings when you let go, and the left capsule's scene name scrambles into
place when it changes; **interface motion** in the **performance** tab turns both off.

### Search everything (`Ctrl+K`)

**`Ctrl+K`** (`Cmd+K` on a Mac) opens a search over the app : type, and it lists the
**sources**, **effects** (yours included), **parameters** of what is loaded (every
control of every source and effect, each effect's dry/wet, the layer and Mixer
controls, the Background's, the 16 Macro knobs), **presets** (each shader's, yours, the
layer, Mixer and Background ones), **master chains**, **Generate themes**, the **loops**
(the Loop rack's recipes, onto the selected layer), the
**pages** and tabs, and **commands** (Randomize, Vary, Panic flush, Black, Freeze, Record,
Learn, Fulldome, New, Open, Undo, Redo). Results come in groups, each row saying
where it will land; a row that can't apply is greyed and says why. The keyword tags
work as in every picker (`reverb`, `paint`), and several words narrow it (`mosh l2`).
With the field empty, your recent picks come first.

**Enter** picks, and every pick is one undo step. Where it lands follows the
selection : a **source** goes in the selected slot (nothing selected : the first empty
layer, else L1 A); an **effect** goes in the selected source's or effect's rack
(nothing selected : the Master FX); a shader's **preset** goes onto a unit playing that
shader (else it loads the shader with it); a layer preset onto the selected layer (else
L1); master chains and Mixer or Background presets apply as from their own menus, and a
Generate theme as from the Generate menu (it asks to save first). A **parameter** is
shown, not changed : its unit opens in the Inspector (or its layer strip, the Mixer or
the Macro bar shows, unfolded) and the control flashes twice. **↑ ↓** and **PgUp / PgDn** move,
**Tab** jumps to the next kind, **Esc** (or `Ctrl+K` again, or a click outside) closes
it. It opens in the Output page's own window too. Bare `K` still opens the Resolume
mapper.

---

## Clicking the preview

A source can take the mouse : click, hold or drag on the **preview** (the big preview,
`V`, too) and you play on the picture itself. Those sources are **Thick Paint** (a click or a drag moves the light), **Fingernail** (a click or a drag moves the hand that makes the marks), **Relief** (a drag draws in its brush), **Living Brushes** (a drag paints a stroke that keeps replaying itself), **Diffusion** (a drag draws a pencil line, a line, an arc or a circle of color that spreads into a gradient), **Fur** (a click parts it, a drag combs it), **Point Cloud** (the points part round the hand and close again when it lets go), **Dividing Cells** (a drag moves the light that feeds the cells), **Terrain** (a drag presses the land down, raises it or spreads it apart, and it heals back), **Stamp** (a click lays a copy, a drag a trail of them), **Specimen** (a drag draws an arrow the surface flows along, or paints what moves), **Automata** (a click on a glyph writes a new one), **Quasicrystal Tiling** (a click sends a flip wave from there), **Echo Lines** (a drag draws a ridge into the line, which then travels back through the stack), **Reaction** in its multi-scale turing mode (a click or a drag pushes the pattern up, Shift down), **Hyperspace** (a drag turns it through the fourth dimension, and it coasts), **Folding Chain** (a drag pulls the chain), **Sand Plate** (a click rings the plate, a drag is a finger through the sand) and **Marbling** (see
[Sources](#sources-72)), and eight effects, **Gooey** (in its **melt where it is warm** mode, a drag warms the picture and it melts there), **Drape** (a drag grabs the cloth, let go and it
falls), **Touch** (the hand pushes, swirls, drags or magnifies the picture, or sends a
shockwave out from it), **Ripple** (a click drops a stone in the water, a drag is a
finger trailing through it), **Slick** (a click spills crude oil, a hold pours it, a drag leaves a trail), **Break** (a click breaks the picture right there), **Painted Frames** (a click or a drag paints on the film) and **Droste** (a click or a drag
puts the spiral's center there); with none on the picture the cursor stays the arrow and a click does nothing, as
ever.

- **Where it goes.** To the source or effect selected in the Inspector when it takes a
  click, else to what takes it on top : an effect on the Master FX that takes a click
  (Drape, Touch, Ripple, Slick, Break, Droste, a warm Gooey : it is over everything, so with one there a
  source only gets the click once you select it in the Inspector), then from the topmost
  visible layer down, its effects (they sit over its sources) and then its sources, the
  Background last. Drape's gesture is live : it never enters the undo history; Break's and
  Droste's set their point like a slider (undoable, saved; a pinch's is live, and never
  breaks a fader drag of yours into steps), Break's hit itself is a pulse. The
  preview's corner says which one and what a click does there ("L1 A · Marbling · click :
  a drop · hold : pour · drag : a trail · 25 drops · 16K points"), and the cursor turns
  into a crosshair over it.
- **Where it lands.** Right under the cursor, whatever the UI zoom, however the preview
  is letterboxed, and through the keystone, the output transform or the dome : with the
  full dome on, the preview shows the domemaster and a click on it is mapped back through
  the dome's own lookup (every mode : full dome, panorama, screen), so the paint lands
  where you clicked on the dome.
- **Undo and the session.** Each gesture (press, move, let go) is one undo step, and
  what you did by hand is kept on the source's slot : the session, and each scene, reopen
  the same picture (Marbling pours its log back in at load). What moves by itself (the
  automatic drops, the currents) is live and never saved as such. The log keeps the last
  2,000 gestures; past that the oldest leave it (a toast says so).
- **A pinching hand is a pointer too** : the Body page's **Pinch = click** (TRACK row).
  Each hand is its own pointer, so two hands and the mouse can play at once.
- **3D objects in hand : the Model and Grid Mesh** (and a **Point Cloud** whose picture is
  a file : drag turns it, the wheel sets its distance). They answer the mouse like objects in
  any 3D program. **Drag** on one and it turns in any direction : sideways round the
  screen's upright, up and down round its horizontal, a diagonal round the axis across the
  drag, whatever it already shows (a trackball). Its spin keeps going all the while, from
  wherever the hand leaves it, and **turn**, **tilt** and **roll** still work on top. The
  **wheel** over it brings it nearer or sends it away (its **distance**, about 12 % a
  notch, a trackpad's small steps in proportion), within the slider's range, and moves
  the slider's own value, so a modulator on the distance keeps swinging round it.
  - **Which one** : what the cursor is actually on (each object knows what it covers on
    the picture), so with several on screen each answers only under the cursor, and over
    empty picture the wheel does nothing. When two overlap, the one selected in the
    Inspector answers, else the top one.
  - **Before the rest** : on the object, the hand takes the object even when a
    whole-picture effect (Slick, Drape, Ripple on the Master FX) or a selected effect would
    take the click. Off the object everything takes the click as before, and a click that
    never moves on the object goes to whatever takes it there.
  - **Undo, sessions, presets** : each drag is one undo step, and so is a run of wheel
    notches. How you turned it is kept with the slot (sessions, scenes, morphs); a preset
    or the Inspector's reset (↺) puts it back as the preset shows it.
  - **The rest of the page** : with an object on the picture the wheel never scrolls the
    page from the preview; with none it scrolls as ever. **Ctrl + wheel** stays the UI
    zoom. The cursor is an open hand over an object and a closed one while it turns, and
    the preview's corner names it ("L1 A · Model · drag : turn it any way · wheel : nearer
    or farther").
  - **Hands and the dome** : a Body pinch turns it too (live, never an undo step), and it
    all works through the keystone, the output transform and the domemaster preview.
- **OSC** : `/opsia/layer{n}/source/{A|B}/drop x y [size]` (and `/opsia/bg/source/drop`)
  drops paint at a place from a controller. `/opsia/touch x y [s]` taps every Touch,
  Ripple and Slick in the composition (a shockwave, a stone, a spill), `/opsia/touch/hold x y` holds a finger
  there (it drags, swirls, wades as it moves) and `/opsia/touch/up` lets it go. A held
  finger lets go by itself 3 s after the last `/hold` (a controller that holds keeps
  sending it), and New, Open and PANIC let it go.
- **The Room's people** touch too : Drape's *people press*, Touch's *people push* and
  Ripple's *people wade* put each person tracked by the Body page's Room where they stand.

---

## The layer stack

Bottom → top: **Background → Layer 1 → Layer 2 → Layer 3 → Layer 4.** Four layers
composite over one background "ground." The Layers column reads in that order, top
down : the Background strip first, then Layer 1 to Layer 4, then the
[Audio Layer](#the-audio-layer) (the sound).

Each layer's strip reads top to bottom in the order the picture goes through it,
in four steps, each on a faint panel of its own color (sources blue, mix orange,
layer FX violet, out teal) and named in the left margin in that color (hover a name
for what the step does) : **IN** (sources A and B side by side, each with its
picker and "+ fx" on one line, its effects under them, led by a **power** button
that turns that source's whole chain off, or all back on), **MIX** (where A and B
meet : the slider, the mix in **percent** in a box you can type in, the mode),
**FX** (the effects on the mixed picture, with the same **power** button), and
**OUT** (how the layer lands on the layers below : three tabs, **blend**,
**mask** and **feedback**, each as wide as its words and showing where it stands, e.g.
`normal · no mask · fb 0.85`; a click opens its drawer,
another closes it; feedback on or off keeps the layer's height). **Speed** and
**Vary**, which act on the whole layer, share the last line, under a rule. A
typical layer takes about a third less height than before. Each of the **4 layers** carries:

| Element | What it does |
|---|---|
| **Source A / B** | Two source slots; the **A** / **B** buttons (and **BG** on the background) show that source's controls in the Inspector. Each holds a generator, an imported video (`🎞`), an imported sound file (`🔊`, its waveform), a capture (webcam `📷` / screen `🖥` / device `🎥` / an iPhone by USB `📱` / NDI® source `📶`), a HIVE network stream (`📡`), or nothing. |
| **A/B mix** (`MIX`) | `sourceBlend` (how B meets A, incl. the relation modes Weave / Lumakey / Consume) · `sourceMix`, whose meaning follows the mode and is named beside it : **A↔B** (normal : 0 = A only, 1 = B only), **blend** (the other per-pixel modes : 0 = A, 1 = the full blend), **depth** (weave), **key** (lumakey), **hunger** (consume). Dimmed until B has a source. A **≈** chip shows the layer is coupled to the sound (click : the Mixer). The A/B **hue** harmony and the **coupling** are set in the [Mixer](#the-mixer). |
| **Source FX** | A separate effect rack under **each** source slot (`sourceAFx`, `sourceBFx`). |
| **Loop source** (`↻`) | In the source menu's **loops** group : a slot that plays a **layer's picture**. Its own layer or one above gives the **last frame**, so the slot's effects, the A·B mix, the layer FX and the layer's feedback all run on it again on every pass : effects in the loop by another road, and **loops across layers** (layer 1 plays layer 2 while layer 2 plays layer 1 : two monitors facing each other, frames inside frames; the Generate theme **Cross Loop**). A layer below gives its picture as it is this frame (a copy, processed again : a kaleidoscope on the view of a loop that runs free, say). It reads the layer as a sidechain does, so a muted layer keeps feeding it. OSC / the Agent : the source `loop 2`. |
| **Layer FX** (`FX`) | The layer's own effect rack : the only rack that accepts the **sidechain** [native nodes](#native-nodes) (Transfert, Convolution, Mosaïque); the self-contained nodes run in any rack, and so do the TouchDesigner recipes (Remap, Luma Blur, Gooey, Matte, Lookup), whose other-layer inputs are optional. |
| **Blend** (`BLEND`) | How the layer composites onto the stack below ([20 blend modes](#blend-modes)) : the Out stage's **blend** tab, which shows the mode playing now (a modulated one too). The `⚄` after its **M** picks a **random blend** the layer's picture can carry over the layers below (the dice's measured sets, so it never blacks or bleaches the stack; never the mode it has); one undo step, MIDI-learnable, `/opsia/layer1/randomblend` over OSC, and [timed to Morph](#randomize--vary) like every dice (a crossfade from the old mode to the new one). |
| **Mask** | A per-layer spatial mask beyond blend modes: **luma** (keyed off the layer's own brightness, lo/hi + soft knee), **gradient** (a directional wipe at any angle/position), or **shape** (a soft rect/ellipse window : its place on an **X/Y pad**, size, aspect, roundness), each invertible. Multiplies into the layer's alpha before the blend. In the Out stage's **mask** tab. |
| **Opacity** | Header slider (0–1; double-click → 1). |
| **Speed** (`SPEED`) | The layer's own clock multiplier (0–20×) over global speed (double-click → 1). |
| **Vary** | The global [Vary](#randomize--vary) aimed at this layer alone : its sources, its racks and their parameters nudge around where they already sit, by the amount beside the button (0.15 by default; double-click resets). The button is a modulation target that fires as its modulator crosses the middle going up, so a Euclid or a Spastic re-varies the layer on a pattern, and an auto-fire stays out of the undo history. It blinks each time it fires, however it was fired. Right-click : **Vary timed to Morph** (green : the variant fades in over the Morph time), then the layer's menu. A modulator fires it at most every 500 ms when it lands at once, every 250 ms when timed. |
| **Feedback** (`TRAIL`) | Samples the layer's own previous frame (ping-pong FBO decay-feedback) : the Out stage's **feedback** tab, its on/off and its trail (the tab reads `fb off` or its trail, `fb 0.85`, with a `↻` when effects run inside the loop). |
| **Loop** (`LOOP`) | Under the trail, the layer's **Loop rack** : effects that run on the **returning picture** (the last frame) on every pass, before it meets the new frame, so they **compound**, like a camera pointed at its own monitor with a mixer in between. A 1% zoom becomes a tunnel, a small turn a spiral, a hue nudge a slow drift of color. Any effect goes in (the sidechain nodes too); one put in by hand starts gentle (Transform at a 1% zoom and a small turn, Hue Rotate at 0.01 : the layer's defaults would do nothing or strobe). The **loop blend** says how the return meets the new frame : **mix** (the plain trail, as before), **add**, **screen**, **lighten** (bright parts linger), **darken**, **multiply** (the loop burns darker), **difference**, **XOR** (digital, stepped edges), **key** (the loop shows only through the new picture's dark and transparent parts : the studio feedback key). Difference and XOR settle over two frames, so a still picture never strobes. **Recipes** : ready loops, each with its blend and amount (feedback turns on), in three groups in the menu. **feedback** : Spiral, Tunnel, Echo key, Hue drift, Melt, Swirl, Drip, Rise, Chroma trail, XOR bloom, Burn; the turning ones sit off center (never a mandala). **glitch** : the damage runs inside the loop, so every pass remembers it and smears it further : **Bit rot** (values crushed and channels scrambled in blocks, piling up into tinted bricks), **Recompress** (saved again as a cheap compressed file on every pass, the color draining toward gray), **Tear drift** (bands that go on tearing sideways), **Band slip** (bands of the stream slip and stick), **Sort drip** (pixel sort run again and again, the middle tones running down), **Freeze bands** (a slow spiral whose bands freeze at random), **Tape rot** (a tape dubbed again every 90 ms), **Scan relief** (scan lines lifted by brightness into a ridged relief), **Slice drag** (slices that jump and smear), **Ink latch** (what passes the level stays inked until the picture darkens it), **Crawl stain** (the trail stained by how long ago each place changed). **echoes and beats** : Beat echo, Slow echo, **Torn echo** (an echo every eighth note, its slices torn), **Bar grab** (every bar a still held in scattered cells), **Beat stutter** (echoes a sixteenth apart, bands of them freezing) and **Step spiral** (the loop moves only on the eighth note : a stop-motion spiral). Each glitch and beat loop was soaked a minute on a film and on a generator : none goes black, white, flat or still, and none flashes 3 times a second. Bit rot, Recompress, Ink latch and Crawl stain wreck the picture furthest, and Tape rot rings the dome's rim : the menu has these five, the dice and Generate leave them alone. Where the loop's effects leave the picture empty (a zoom out), the empty part is the dark room around the monitor, not a hole in the layer. The trail's amount is how much of each pass comes back. **DELAY** sets when it comes back : 0 is the last frame, else up to 4000 ms later, or in beats on the tempo (`1/16`, `1/8`, `1/4`, `1/2`, `1 bar`; Link included) : the loop's effects then compound once per echo, so a zoom that shrinks makes copies falling away on the beat (**Beat echo**, **Slow echo**). The past frames wait in a ring kept small (about half the layer's size, within ~64 MB a layer, freed when the delay goes back to 0), so each echo softens a little, like tape. With a delay, **lighten**, **screen** or **key** keep the present whole and add the echoes; **mix** fades the present under them. The loop sleeps while feedback is off; Vary leaves it alone (a jittered zoom empties the layer in a second). Copy an effect into a layer's loop from its right-click menu; `Ctrl+K` lists the recipes (**loops**, onto the selected layer); the Agent addresses it `L1.loop` / `L1.loop.fx.1`; the Generate themes **Monitor Loop** and **Glitch Loop** (every layer through a glitch loop) and sixteen others deal loops, the layer dice a third of the time it turns feedback on. |
| **Solo / Mute** (`S` / `⊘`) | Per-layer isolation; per-layer dice `⚄`. (Mute moved off the letter `M` so it never reads as the Modulate **M** chips. The same `S` / `⊘` chips now also ride each column of the **Mixer** view.) |

Shader hot-swaps preserve feedback buffers : no reset-to-black mid-performance.
Right-click a layer for Init / Randomize / Copy / Paste / layer presets, and three
dice that re-deal ONE rack : **Randomize effects for source A**, **for source B**,
and **Randomize layer FX**. The sources and the other racks stay as they are, and
only the modulation aimed at the effects that went is dropped.

A layer's **opacity, A/B mix and blend mode** are themselves [modulation](#modulation-brain-8-modulators--matrix)
targets : a small **M** chip beside each opens the same M1–8 binding row as any
Inspector control. Bound sliders turn the modulated colour and move with the
signal (grab one and it moves from where it stands; let go and it follows its modulator
again); the blend dropdown cycles its modes. So is the A/B **hue** harmony, from its M
chip in the [Mixer](#the-mixer) (the knob's middle leaves B untouched). Per-FX **dry/wet opacity** is
modulatable too : select a loaded effect and its opacity slider grows the same
**M** pill. (These are compositor-level, so they apply as a final per-frame
override with the base value preserved, and they travel with sessions.)

### The Audio Layer

Under Layer 4 sits the **Audio Layer** (`AU`) : the composition's sound, beside the
picture's stack (its volume and mute are also in the audio tab's Output block, under
Sonify's). It has two slots, **A** and **B**, like a layer, each holding a
**sound file** (Import audio…), a **live audio input** (the default input or any
device in the list : an interface, a microphone, a loopback device) or the sound of an
**NDI® source** on the network. Its header has the
layer's **volume** (0 to 200 %, 100 % in the middle), its **meter** and its **mute**;
each slot's row has its own meter and mute; **MIX** goes from A to B (the middle plays
both whole, toward an end the other one fades out, so a live input and a file blended
both stay at their own level). The **▶** left of MIX, between the A and B buttons,
plays both files **together** from their in points (each is cued, then both start at
the same moment, measured in step to the millisecond); **⏸** pauses both.

Select a slot (its **A** / **B** button) for its controls in the Inspector :

- a **file** has the Import audio transport (play, stop, loop, the in / out trim on its
  waveform, speed 1/16× to 16×, `global` to ignore the global speed, `♪ tape` / `♪ kept`
  for the pitch, the folder's other sounds one click away), its level and volume, and a
  **pan**;
- a **live input** has its **device** and its **channels** (a stereo pair, or one channel
  alone, mono on both sides, that the pan places; most drivers give one or two channels,
  and an interface often shows its inputs as several devices, one per pair), its level
  and volume (to 200 %), and a **pan**. A device saved with a session is found again by
  its name if its id changed. **A live input never opens by itself** : one in a session
  you open (or brought back by undo) waits closed, the slot showing **open** (its row, the
  Inspector; the folded strip says "not open"); picking an input opens it, and an
  installation opens its inputs at boot. Unplugged, the slot says **lost** and comes back
  by itself when the device returns (a lost default input waits for that same device,
  never the laptop's microphone); picking it again reopens it. An input that fails to
  open while its device is there tries again by itself (after 5, 10, 20, 40 s, then every
  minute). Another channel pair switches in place, without reopening the device.
- an **NDI® source** (**NDI® source…** in the slot menu, the same list as the
  [NDI input](#ndi)'s : a DAW's NDI audio plug-in on another computer, NDI Tools, OBS…)
  has its source (click it for another), its **channels** (a stereo pair, or one
  channel of up to 16), its level and volume, and a **pan**. It takes a few seconds to
  connect; the Inspector then reads what arrives, `2 ch · buffer 45 / 50 ms` : a steady
  buffer of about 50 ms that grows a little after a dropout (`ran dry n×`, up to 120 ms)
  and settles back after 20 s without one. Like a live input it never opens by itself
  (its **open** button; picking a source opens it, an installation opens it at boot).
  Off the network the slot says **lost**, and it plays again as soon as the source is
  back. A session remembers the source by its name.
- a **3D model** or a scan (glb, gltf, obj, stl, ply, las, laz, xyz, pts) dropped on a slot makes it a [Model](#sources-72) of it, once read (a Strata keeps it as its cloud);
- a **film** dropped on a slot plays its soundtrack; a file that cannot play says
  **failed** (click it to try again).

The layer plays **into Sonify's mix**, after Sonify's own volume and after its delay and
reverb (it stays dry) : the output EQ, the
limiter, the recordings and [Space](#space--the-voices-in-the-room) all have it (in Space it
sits with the effects return for now). Sonify off, its engine still runs for the layer,
its voices silent. A modulator can listen **FROM** a file slot (`AU A`, `AU B`) like
from a layer's clip, or from **`AU all`** : the layer's whole sound (both slots mixed, a
live input or an NDI source too, after their volumes), analysed as it plays with the audio input's own
maths. The layer is saved with the session (an older session opens with it
empty) and answers to `/opsia/audiolayer/…` (see [OSC](#osc-implementation)). **New** and
**Generate** fade it out over the MORPH time, as the picture glides (an undo during the
fade brings it back). The Import
audio source in a layer still plays its own file, as before.

**Its controls are [modulation](#modulation-brain-8-modulators--matrix) targets** : the
layer's **volume** and **MIX**, each slot's volume and **pan**, and a sound file's
**playhead**, **speed** and **in / out**, from their **M** chips (the strip's volume and
mix; in the Inspector a slot's pan, a live input's or NDI source's volume, and a file's
transport row : playhead, speed, in, out, vol). A modulated slider turns the modulated
color and shows the live value; a drag moves its base. Volumes glide (no clicks) and mute
still wins. A speed moves by octaves (1/16× to 16×, 1× in the middle) and the in stays
before the out. **The playhead scrubs** : it jumps where the modulator moves it, then
plays on from there, so an S&H cuts, a slow sweep grains, a fast one scratches and a held
value just plays. A live input or an NDI source has volume and pan only. Macro knobs reach
them too (a playhead knob seeks once, like a click on the timeline). Clearing a slot
clears its modulation, and Randomize leaves these targets alone.

The **Background** has one source (from a curated set of grounds), its own full FX
rack, opacity, its own clock (**SPEED**, 0 to 4×, 0.25× by default : its source, its
effects and a Collage's films all play at it), a **SHADOW** (the layers cast a soft
shadow onto it, offset down-right, which lifts them off the ground), and **LAYERS**,
how the four layers sit on it :

- **blend in** : Layer 1 blends onto the Background in its own blend mode (screen lets
  it glow through, multiply darkens it). As the Background fades out, Layer 1 eases
  toward landing as if nothing were under it, so a multiply layer never turns black
  at a low opacity and a morph never pops;
- **group** : the four layers composite among themselves, as if alone, and the group
  sits over the Background, which shows through wherever the layers are transparent
  or dark (a saturated color covers it as much as white does).

Its strip is collapsible like a layer's : the header keeps its opacity (**M** to
modulate it) and its dice, and folded it says what it holds (`Sea Glass · 2 fx ·
0.25× · group`). Speed and shadow have an **M** too, and opacity, speed and shadow are
MIDI-learnable. It has its own presets (built-ins set a ground and its rack and keep
your shadow and mode; yours keep everything) and its own dice (a new ground and rack;
modulation aimed at the old ones goes with them). **Init background** (right-click)
empties it completely. The global Randomize never touches it. **Generate** lays its
themed ground in **group**, so it shows through the layers' dark parts. When the Finalizer's
output shape uses it as the **outside fill**, the fill follows its opacity (over the
fill color) and goes through Vibe, Context and the Finalizer like the rest of the
picture; only the film dust stays inside the shape.

### The Mixer

The **Mixer** (key `M`, or its tab) shows the four layers side by side, each column
top to bottom in the order the picture flows :

- **A·B**, how the two sources meet : the mode, an **A–B crossfader** (what it means
  follows the mode, named under it with its value), and while the sound moves it, a
  **white line** on the crossfader where the coupling puts the mix now.
- **HUE**, the A/B harmony : B's colors set against A's. The middle leaves B as it is;
  to the left B is pulled onto A's colors (**match**), to the right onto their opposite
  (**clash**). The swatches show A's color and where B's lands (each source's color is
  its average weighted by brightness, so a figure on black reads as itself). A grey B
  takes the color as a tint.
- **CPL**, the coupling : the sound moving the mix. The mode (lean · hocket · cut · gate ·
  drift) on one line, what in the sound drives it on the next (and which band, for
  **band**), a live meter of what it hears, **amt** and **tight** knobs. **cut** flashes to B as the sound rises
  past its threshold and fires again only once it has fallen back (a held note flashes
  once instead of parking the layer on B); **gate**'s tightness hardens its edge. A
  recalled scene keeps a drifting layer's momentum. **auto**, in the CPL header (lit,
  the default), matches the sound's level : the coupling hears its feature against its
  own last few seconds, so a quiet track moves the mix as far as a loud one, a loud one
  swings instead of sitting at the top, and silence or room noise leaves it still. The
  meter shows what the coupling hears, matched. **transient** then fires on the hits of
  whatever plays, not only the loud ones (a cut on transient flashes more on a busy
  track). Another feature, band or input settles in over a second or two; a recalled
  scene, New or an opened session keep what it learned. Click **auto** off for the raw
  feature (a quarter-second crossfade).
- **LAYER**, how it lands on the stack : opacity and speed faders, the blend. Beside
  its title, **active** or **inactive** : whether the layer shows in the stack at all.
  Inactive when it has no source, is muted, sits at opacity 0, or another layer is
  soloed; the tooltip says which.

A column without a Source B shows its A·B part dimmed. The **M** chips (mix, hue) open
the modulator row under the four columns. The header holds the mix presets (they keep
the A·B part too) and **≈ coupling**, the master switch : one click pauses every
layer's coupling (every mix then sits at its slider), another lets it run again.

![The Mixer](docs/images/interface-mixer.jpg)

*The Mixer : four columns, each from the top its two sources, A·B (the mode and the
crossfader, named with its value), HUE (A's swatch, the match ↔ clash slider, where B
lands), CPL (the coupling's mode and feature, its meter, amt and tight), then LAYER
(active or inactive, the opacity and speed faders, the blend). Layers 3 and 4 have no
Source B, so their A·B, HUE and CPL parts are dimmed; a pinned control wears its gold
bar.*

The right column switches between **seven views** (tabs, or keys `M` / `F` / `G` /
`E` / `A`), in this order : **Layers** (the strips + background), **Mixer** (the four
layers side by side : their A/B meeting, hue and coupling, then opacity, speed and
blend; see [the Mixer](#the-mixer)), **Finishing** (the Vibe · Context ·
Finalizer stack), **Feel** (the whole-picture dials), **Connect** (the Audio, MIDI, OSC,
dataflou, Ableton Link, Resolume and Agent (MCP) panels), **performance** (the live load meter, the picture readout and the depth menu) and
**assemble** (the automatic editor). The column is exactly as wide as its seven tabs on one line,
measured on your computer's own font : drag its edge to make it wider (the width is
kept), double-click the edge to fit it again.
The main Inspector's FX-controls band **auto-fits its parameters** : selecting any
effect or source sizes the band to exactly its controls, so there's never blank space
over a few params nor a hidden row behind a scroll (you can still drag its handle to
override until the next selection). The Modulate side panel is resizable too (widths /
heights persist). Every effect, generator and source in a picker, and each FX
chip already in a rack : shows a **one-line description on hover**, so the whole
catalogue is learnable without adding-then-reading.

**The Inspector takes the least room in the most useful order.** The busiest sources,
nodes and effects (Collage, Lattice, Lowercase, Text, Direct Marks, Feedback, Datamosh,
Perspective, the whole organic family and more) sort their controls into titled
columns, balanced so the panel is as short as it can be; the organic family always
ends on the same LIGHT column. An XY pad stands at the right with the other controls
beside it, an x / y pair inside a column is two aligned rows, each with its M, and a
number box shows only the decimals its range needs (the stored value keeps every
digit) and is only as wide as the longest number its range can show, so the label
and the slider beside it get the rest (it widens while you type a longer one). A control that does nothing in the current setting is greyed out, with the
reason on hover (a keyer that is off, the light angle of a flat relief, a palette's
unused stops); it still works. A trigger's button says what it does : **CLEAR ▸**,
**REGROW ▸**, **RESEED ▸**, **BREAK ▸**, **SAMPLE ▸**, **DROP ▸** (a shader of yours
names its own with `"ACTION"` in the input, else its label). **Every control of every source and effect explains
itself on hover** : what it does, which way it goes, and whether it restarts a growing
picture.

## Video sources

Drop a video into a source slot (`🎞`). Beyond plain H.264/VP9/AV1, Palinopsia
imports **DXV3 (Resolume), HAP, ProRes, DNxHD, MJPEG, CineForm, QuickTime
Animation and raw video** (`.mp4 .m4v .mov .dxv .webm .mkv .avi .mpg .mpeg .mxf
.m2v`): anything Chromium can't decode is converted **once** through the bundled
ffmpeg into an **all-intra H.264 cache** (every frame a keyframe), keyed by file
identity. All-intra means every seek is frame-accurate, which is what makes the
whole transport below modulatable. Conversions dedupe, survive crashes
(tmp-then-rename), and **loading a session warms every video in the session's
folder in the background**.

The selected video slot shows a full **transport** in the Inspector:

- **Play/pause** · **■ stop** (pause and back to the in point) · play mode
  **forward → reverse → pendulum** · **loop** (or play-once-and-hold) · **speed**
  1/64×–128× (log slider), and **global** : lit (`⊘ global`), the clip ignores the
  global speed and plays at its own speed × its layer's, so a sound keeps its pitch and
  tempo while the composition slows or rushes (OSC `…/video/{A|B}/ignoreglobal`). A film
  you import starts lit (its own speed); click it to follow the global speed. A session
  saved before v1.3.2 keeps its films following the global speed, as they played. The browser plays a clip natively from 1/16× up to 8×;
  slower and faster speeds step the frames by seeking, and a clip whose decoder
  stalls at speed drops to that path on its own instead of freezing. On an ordinary
  clip a seek decodes from the last keyframe (seconds on heavy footage), so when its
  seeks run slow the player steps **keyframe to keyframe** from an index ffmpeg
  builds once per file in the background : about 14-18 pictures a second at 16-64×
  on 1080p camera footage, where exact seeks managed under one. The playhead lights
  up while you drag it.
- **◇ smooth scrub.** A **native** H.264/VP9/AV1 clip only seeks to keyframes, so
  reverse / pendulum / high-speed jump keyframe-to-keyframe. One press transcodes the
  clip once to the all-intra cache (with a progress badge) and swaps the slot to it : transport, FX and modulation are preserved, after which every direction and speed
  scrubs smoothly. A clip that's already all-intra shows a **◆ smooth** badge instead.
  The button lights up when the current settings will strobe on an ordinary clip
  (fast, reverse, pendulum or grain : about 10 pictures a second, against about 40
  on a smooth copy).
- A **scrub timeline** with a live playhead and draggable **in/out trim points** :
  click or drag anywhere on it to move the playhead, playing or paused.
- A **clip** row : **◀ / ▶** and a dropdown of every video in the clip's folder
  (natural order, wraps at the ends). Swapping keeps speed, direction, loop and
  grain and resets the trim; a clip in a codec the player can't read is converted
  first, like an import.
- A **level** row : a small meter of the clip's **sound where the playhead is** (the
  bar its RMS, a tick its held peak, -60 to 0 dBFS) with its RMS as a number, read from
  the file's analysis, so it shows whether the clip has sound right there even while the
  film plays silent; a stopped playhead reads nothing. Then **vol** : the film's own
  sound, **off by default** (films play silent, as they always have), heard on Sonify's
  output device while it plays forward at its own pace (reverse, pendulum, the grains
  or a modulated playhead stay silent : they would only stutter), and silent while its
  layer is muted. OSC `/opsia/layerN/video/{A|B}/volume`.
- **`M` targets** : the playhead position, speed, loop in/out and the volume (`vol`)
  are modulation targets like any shader param: a saw LFO loops, S&H jump-cuts, an
  audio follower scrubs, chaos wanders the trim window.
- **⌗ grain : video granulation.** Three grain voices scatter short windowed
  reads around the (still-moving) playhead: **size** (grain length), **spray**
  (scatter distance), **rev** (probability a grain plays backward), **jit**
  (per-grain speed jitter), plus a **sync** clock : free (seconds) or a BPM
  division (1/16 · 1/8 · 1/4 · 1/2) that retriggers grains on the beat grid.
  With grain on, `gr·size` and `gr·spray` also become modulation targets.
  Granulation is at its best on imported/converted (all-intra) clips.

### Audio sources

**Import audio…** (`🔊`, in the source picker beside Import video) puts a **sound file**
in a slot (`.wav .mp3 .flac .ogg .opus .aac .m4a .aif .aiff .wma .caf`; a format the
player can't read, AIFF, WMA or CAF, plays from an audio-only copy made once by ffmpeg,
then instantly). It
plays like a film, with the same transport : play / pause, stop, loop, the **in / out**
trim, **speed** (1/16× to 16×; like tape, the pitch moves with it unless **keep pitch**
is on; slower is silent), the playhead scrubbed or modulated, the level meter and the
volume, the folder's other sound files one click away, and the same OSC addresses as a
video (`/opsia/layerN/video/{A|B}/…`). The timeline shows the sound's waveform.

The layer shows its **waveform** : **view** the whole file (the part outside the loop
dimmer), the loop, or a window **scrolling** past the playhead; **style** filled,
outlined or bars; the part already played lit and the rest dimmed (**unplayed dim**), a
**playhead** line, a **color** and a **ground** (its alpha at 0 lets the layers
underneath through). Drawn from the file's analysis as a pyramid of its peaks, so an
hour-long file costs the same as a short one. Presets, and three master chains that
flatter it (**Sound** : Phosphor, Tape Floor, Relief). It plays on Sonify's output
device (recordings do not carry it yet), and a muted layer is silent.

Live **captures** (webcam / screen / device), [NDI](#ndi) sources, [Spout / Syphon](#spout--syphon-input) senders on this computer and **HIVE**
(HEVC-over-TCP network streams) fill slots the same way, and every video/capture slot
has its own **framing** and Source-FX rack. A camera that drops out
(unplugged, or reset by USB power saving) **reconnects by itself** : it is tried again
2, 4, 8… up to 30 s apart, and at once when a device appears, found again by name if it
comes back under another id; its last frame holds meanwhile. A camera that is **not
there yet** when the session opens (an installation whose camera powers up after the
computer) is looked for the same way.

### Spout / Syphon input

Another program's picture **on this computer** (TouchDesigner, Resolume, Unity, a
VJ app, another Palinopsia) as a layer source, at full quality and almost no delay :
nothing is compressed (NDI) or grabbed off the screen. A layer's source menu →
**Spout / Syphon Input…** lists the **Spout** senders running on this PC (on a Mac, the
**Syphon** servers), with their size; pick one and it plays in the layer like a camera
(framing, People, FX, blend), the right way up; **Switch input** in the Inspector changes
it. Several layers can show the same sender (one receiver). The session remembers it by
name (`spout:<name>`, `syphon:<name>` on a Mac : either one opens on either computer, a Mac
finding the server by its own name too), and
a sender that is **not running yet**, **closes**, **restarts** or **changes size** is
picked up again by itself; the last frame holds meanwhile. The Inspector shows what
arrives : size, frames per second and the route.

- **Shared on the graphics card** (Windows) : each new frame is copied, on the GPU, into
  a texture Palinopsia shares with Chromium, so no pixel ever goes through memory.
  Measured on the Aero (RTX 4070) with a test sender drawing a time code : a 1080p 60 fps sender reaches the layer **13 ms** after it sent the frame (95 % within 23 ms), a 4K one in **21 ms** (32), the app holding 60 fps; the upload costs 0.2 ms a frame (0.4 at 4K), the receiving about 10 % of one CPU core (its own thread, never the app's) and a few % more on the GPU.
- **Copied**, when the sender draws on **another graphics card** (a laptop's integrated
  one) or sends 8-bit BGRX, which the shared texture cannot hold : the frame is read back on the
  receiver's own thread and copied into the layer off the app's thread : 1080p arrives in 21 ms (28), 4K in 42 ms (52) at about 47 frames a second, the app still at 60 fps, for about a quarter (1080p) to half (4K) of a CPU core.
  On a laptop with two graphics cards, set the sending program to the high-performance
  one (Windows Settings → Display → Graphics) to keep the shared route.
- The picture keeps the sender's **alpha** : a transparent sender shows the layers below.
- **Pixel formats** : 8-bit senders (RGBA, BGRA, BGRX) come in by either route; 16-bit
  float only shared on the graphics card (the sender on the same card). A **10-bit** or
  **32-bit float** sender is refused and the Inspector says so : set its output to 8-bit
  (or 16-bit float). A sender that shares **through memory** (an old Spout setting) cannot
  be received either : the Inspector says it is running but cannot be opened.
- **macOS (Syphon)** : written the same way (the server's IOSurface shared with the
  window; a copy route reading the surface if that fails) but **not yet tried on a Mac**.
  If the picture comes in upside down, **mirror → upside down** in the framing fixes it
  (and tell us).
- Not offered by Generate or the dice (like the NDI input : a live input is your choice).
- Palinopsia's own **Spout / Syphon output** (the Output page) appears in the list too :
  picking it makes a loop through the whole picture.

**Framing** (under a video, capture, Assemble or HIVE source in the Inspector) : **fit** sets how the
whole picture sits in the layer (*stretch* fills it whatever its shape, the default;
*cover* fills it with its shape kept, cutting what sticks out; *contain* shows all of
it, transparent around), and **mirror** which way it faces (*left-right* is the selfie
view of a webcam, *upside down* is for a camera hung upside down, *both* is half a
turn; it stays through *reset*, since it is how the camera hangs). **A camera opens in
the selfie view** (*left-right* : raise your left arm, it shows on the left of the
screen), and **its mirror is remembered for that camera on this computer** : set a
capture card or a camera filming the stage to *off* once and it opens that way every
time. Screens and NDI open as they arrive. A camera's **resolution** and **frame
rate** sit above the framing (**camera** : auto, 4K, 1080p, 720p, 480p; auto fps or 24
to 120), kept for that camera on this computer and applied to it at once, with what
it really delivers beside them (*1280×720 · 60*). The lag of a live camera is mostly
there : at its highest resolution many webcams fall to a low frame rate, so a lower
resolution at 60 fps is often much quicker. *Auto* is as before (a picked camera at
its highest resolution, the default camera at the system's own). Then **zoom** and
**pan**. **Crop** cuts the picture's edges
away where they are : what is left neither moves nor stretches. **Feather** softens
whatever edge remains, the crop's or the picture's own (0 to half the layer's height).

**People** (video and capture sources) finds the people in the slot's own picture,
with the Body page's pose model run beside the picture on a thread of its own (up to
four people, about 10 to 25 ms a look; the picture never waits for it, and a
paused picture is not looked at again) : **cut out** keeps
only them, **blur** blurs everything around them (**blur** sets how much), **remove**
takes them out of the room, **matte** draws them white on black to key another layer
or feed a Matte node. **edge** goes from a hard to a soft outline, and the readout
says how many people it finds. It never turns a camera on : it reads the picture the
slot already shows.

**Silhouette, the effect** finds the people in any picture, wherever it sits : drop it in
a layer's effects (or a source's, the Background's, the Master's) over an imported film,
a camera layer, an NDI input or a generator, and it draws the Silhouette source's four
looks on that picture : **cutout** (the picture where the people are, transparent
elsewhere), **matte** (white people on black, to key another layer or feed a Matte
node), **shadow** (a flat figure in the shadow color) or **hole** (the picture with the
people taken out), with the source's **trail** and **trail color**, **over the picture**
(the result laid over its input : a shadow painted onto the film, echoes left over it)
and a **mix**. **people** (1 to 4, united), **detail** (the picture read at 384, 512 or
768 px on its long side), **smooth** (how the mask follows over time : 0 steps from look
to look), **hold to the mask** (the picture held back by the mask's delay, a few frames,
so the cut fits a fast move; off, the picture is live and the mask trails it),
**threshold** and **softness** (the edge). The mask is found in the picture's
own frame (no mirror, no camera aspect), by the same body model as People, beside the
picture : every Silhouette effect shares ONE model and takes its turn (one effect alone :
the model follows the bodies from frame to frame; several : it looks at each frame on
its own), each at up to 30 looks a second; a paused film gets three looks, then rests.
Measured on a 1080p dance film : about 17 to 30 looks a second,
the performer found in 94 % of the frames she is in (91 % on the dome's 2048² square),
nothing in the credits, 60 fps held flat and on the dome. A frame with nobody in it is left alone (cutout : nothing, hole : the picture
whole). Bypassed, or on a muted layer nobody reads, it costs nothing : no read, no look,
and the model is let go after 30 s unused. The Inspector line says what it finds.

**Fill : another layer inside the people.** The **fill** row at the top of its
Inspector picks a layer (none by default; its own layer is not offered) whose picture is
drawn where the people are, seen through a window shaped like them (screen-aligned : the
layer stays put, the people move through it). **cutout** shows the fill in their shape and
nothing elsewhere, **hole** keeps the picture around them and puts the fill inside,
**shadow** tints the fill with the shadow color (multiplied : white leaves it as it is, a
color is colored glass) at that color's opacity; **matte** ignores it (the row greys out).
**shade** (0 to 1, 0.5 by default) lays the figure's own light and shadow over the fill, so
the body stays readable : 0 is a flat fill in their shape, 1 the fill lit like the person,
measured against the figure's own mean brightness and spread, so a dim film lifts and
deepens the fill the same way a bright one does. With a **trail**, each echo keeps the
fill as it was, a remembered pose made of it; in **hole** the fill lingers in the picture
where they passed. **Mute the fill layer** to see it only inside the people : a muted layer
another effect reads still plays. A painted field, a fire or water source, another film,
a camera : people made of it. Four presets for it (Bodies of light, Made of film, Stained
figure, Wake; a preset never picks the layer) and the **Inhabited** Generate theme. With
no fill picked the effect draws exactly what it drew before (the same pixels). Measured
on the dance film with a caustics fill : 60 fps flat (p95 21-23 ms, as without a fill)
and on the Satosphère setup (p95 24-25 ms, as without), the looks a second unchanged.

**An iPhone or iPad by USB (macOS).** Plug it in, unlock it, accept *Trust This
Computer*, open its **Camera** app : the Live Input picker lists it with a `📱` and
*usb*. What comes through is the device's **screen** (what QuickTime's *New Movie
Recording* shows), by cable, with no app to install on the phone and no network in
between; crop the Camera app's buttons away with the slot's framing. macOS shows this
camera only to an app that asks, and as a sound-and-picture device the browser engine
skips, so Palinopsia captures it itself (`native/avcapture`, in a process of its own
that stays up for the whole session). Frames come in fitted
inside 1920x1080 (a portrait iPhone X : 499x1080). The Inspector says what it receives
(size, frames per second) or what it waits for; a device that is unplugged, rebooted
or not there yet is looked for every 2 s for as long as a layer shows it, so an
installation's phone that charges and boots after the power comes back joins by
itself. For a phone left alone : Auto-Lock *Never*, locked to the Camera app (Apple
Configurator's *Single App Mode* survives a reboot, Guided Access does not), and no
passcode (after a restart, iOS keeps a passcode-locked phone's USB closed until it is
unlocked once). macOS asks for camera access the first time (started from a
terminal with `npm run dev`, it asks on behalf of that terminal app). macOS lends the
phone to one app at a time : quit and reopen Palinopsia quickly and the phone can take
a minute to come back, or unplug and replug it. Any iPhone or iPad that
QuickTime can show works; a recent iPhone (XR or later, iOS 16+) can also be a wireless
camera through *Continuity Camera*, listed with the others.

## The Transport bar (bottom)

Left → right:

- **BPM** (20–800) : the label is a **tap-tempo button** (tap it in time); a tempo typed
  in the box takes effect on `Enter` or when you leave the box (`Esc` puts the old one
  back), so it never dips while you type, and it is one undo step. A
  **LINK n** badge beside it says the tempo is shared with [Ableton Link](#ableton-link) ·
  **SPD** global speed (1/64×–64×, log; double-click → 1×) · **MORPH** time (0–30 s,
  default 1 s : scene recalls, Randomize, Variation, the sequencer, sessions, New and
  Generate all morph over this, live), and beside it the [scene transition](#scene-transitions)
  it hands over through (**dissolve** until you pick another). (**Proximity** and its `◑` moved to [Feel](#feel--whole-picture-dials-key-g) in v1.3.4.)
- **`{ }`** (opens the [Source Editor](#source-editor--your-own-shaders-alte), also
  `Alt+E`, `Cmd+Option+E` on a Mac) · **World** (opens the World editor, also key `W`) + the World selector (the active World reads *· film off* when its film is not playing as it sets it, as after New) + its amount : the [World amount](#worlds--diegesis-key-w), the fader right after the menu (no label of its own), with Learn and its **M** · **❄ Freeze** :
  hold the output on the current frame (the button lights while held; also key `H` or a
  learned pad). Messages (a refused effect drop, a saved recording) pass over the top of
  the picture; with a page over it they appear in the toolbar's empty middle, always in the
  same place, over nothing, and a long instruction grows upward from there.
- **Output** (opens the Output / mapping page; lights while the external output is on;
  right-click : **Watch the Output in a window** or close it, **Toggle Fulldome output ON / OFF**, or the
  [Output page in a window](#output--mapping-key-o) of its own) · **Body** (opens the embodied-control
  page; lights while the camera is live; also key `B`; right-click : **Body in a
  window**) · **Seq** (opens the sequencer; lights when running; right-click :
  **Sequencer in a window**) · **Sonify** (opens
  Sonify; lights while the sound engine runs; right-click : **Sonify in a window**). A
  right-click menu on one of these buttons opens right against the button.
- **Vary** (a baseline-anchored variant : structure fixed, values nudged) + amount.
- **amt** Randomize intensity (gentle walk ↔ full re-roll) · **Randomize**
  split-button (main fires the selected scope; `▾` picks the scope : see
  [Randomize & Vary](#randomize--vary)).

The **top bar** stays on one line in a window narrower than the screen : as it
narrows it tucks the SESSION / GENERATE labels away, then tightens the session name,
the menus and the zoom readout, never dropping a button, on one line down to the
1024 px minimum window. It carries the session controls, one group (the name, the
session list and **Load**, then **New**, **Open ▾** (your **Favorites** : the sessions
you starred, in the order you starred them, then the **Recent** sessions, **Add a
session as scenes…**, **Session media…**), **Save** and **Save As**), the Generate menu and its button, the **Learn**
button (MIDI Learn, which learns OSC controllers too : key `L`), the **REC** pill (stop it here and a toast confirms the saved
file), the **AGENT** light while the [Agent (MCP)](#agent-mcp) is on, undo / redo, UI
zoom, the theme selector, and, at the far right, **⚡ Flush**, the panic
button (also key `0`) that drops every self-feeding buffer at once: per-layer
trails, the Feedback / Réponse / Chronoscan frame rings, the Sediment / Scanner
accumulators, the consume blend's competition field, and the persistent buffers of
every rack effect (Light Trails, Wide Time, Slit Buffer, Context's trails), so a
runaway feedback build-up clears instantly without reloading anything. Generators
that grow their picture (Reaction, Colony…) are left alone : their buffer *is* the
picture.

Right of it, **■ Black** (key `.`) fades the whole show to black over the **Morph
time** : every layer, the Background, the films' own sound, Sonify and the Audio
Layer, on the preview and on every output (the output window, NDI / Spout / Syphon,
recordings, the dome, the light output), the master effects' grain and dust
included. Press it again and the show comes back over the same time; a press
half-way turns it round from where it is. While a fade runs, a line runs clockwise
round the button from the top in exactly the fade's time (red on the way out, light
on the way back), so you see how long is left; the button stays lit red while the
show is out. It moves no fader : it dims what leaves, so everything keeps playing under
it and comes back as it is by then (a scene recalled, a Generate or a fader moved
while black comes back too), and it holds through scene changes. At Morph 0 it is a
cut (Flash safety still nets a fast flicker). A frame frozen (`H`) under Black comes
back lit. It is never saved : a launch, a session or a scene always starts shown.
MIDI / OSC learnable, a Body rule action, in `Ctrl+K`, and `/opsia/black`.

### Scene transitions

How a whole new picture takes over from the one on screen : a **scene recall** (a chip,
keys `1`-`9`, a pad, OSC), the **sequencer**'s steps, **New**, **Generate**, **Init** and a
**session opened**, all over the **Morph time**. The button right of the MORPH slider names
the transition; click it to choose. **Dissolve** (the default) is the Morph as it always
was : every number eases when the two scenes share their structure, else the layers hand
over one by one, live. Every other kind is a **handover** : the picture on screen keeps
playing while the new scene's shaders compile in the background, then the new scene takes
the screen through a shape, the outgoing one still rendering, live, until the shape has
passed (if the two together run over the frame budget, the outgoing side drops to every
other frame, never to a still) :

- **wipe** : a soft, torn edge travels across the frame;
- **iris** : a round opening grows from the middle (**inward** : closes in from the rim);
- **slide** : the picture on screen is pushed out, the new one slides in behind it;
- **zoom** : flies through the picture into the new one (**inward** : backs out of it);
- **turn** : the picture on screen turns away as the new one turns in;
- **crumble** : the picture breaks into torn pieces that fall away in turn;
- **scan** : the new picture is taken over line by line, interlaced, a smear running ahead
  of the front;
- **pattern** : the new picture comes through **grain**, growing **dots**, **cells** or
  **blinds**.

**angle** is the way it travels (0° right, 90° up, -90° down : the default), **soft** how
wide the edge is, **rough** how torn and grainy (0 : a clean soft line); a hard TV wipe is
not on offer. Seventeen ready-made ones sit under the controls. Picked for the whole set,
it is saved with the session and remembered on this computer, like the Morph time.
**A scene can have its own** : right-click its chip → **Transition…**, then untick
**follow the global one**; that scene's recall (and the sequencer stepping onto it) hands
over through it. **Generate : themes choose** (in the same panel, off at first) lets the
eleven themes that name a transition (Cathode Ray and Slit Scan scan, Broken Glass and
Shard Garden crumble, Film Wall slides, Tunnel zooms, Dome Pool opens an iris…) play
their own. Randomize and Vary keep their live morph.

**On the dome** (full-dome fill) every transition is round and centered : the zenith is
the middle, a wipe opens round it from the angle's side, a slide turns round it, a zoom
and an iris go out from it, pieces fall outward down the walls, scan lines and blinds are
rings. With a Morph of 0 a scene change stays a cut.

MIDI Learn takes the kind, the angle, soft and rough (Learn mode, then the button or the
panel); OSC : `/opsia/transition` (a name, an index or 0..1),
`/opsia/transition/angle · soft · rough · inward · pattern · preset`; dataflou
`transition`, `transition/angle · soft · rough`. **Flash safety** : a transition changes
each part of the frame once, so it is not a strobe (over twelve 2 s handovers Flash safety
held nothing; a crumble over a contrasty picture once held a few small patches, which is
Flash safety doing its job); it still nets anything that would be. Cost : one full-size
pass while a handover runs, nothing otherwise : 59-60 fps at 1080p, and on a 4096 dome
the frame rate of the scene it goes to (RTX 4070).

### Depth (2.5D)

The **depth** menu fills the one depth map the depth-aware pieces read :
[Parallax](#native-nodes), [Pulfrich](#native-nodes) and **Luma Blur**'s depth focus,
and the picture's `depth` / `depthSpread` features (the `vision` modulators, OSC, the
readout). It sits in the **performance** tab, at the head of its **picture** section,
beside the depth and relief it fills, and stays shown while the section is folded;
**Ctrl+K** `depth` opens it there. The setting belongs to the computer, not to a
session : it is kept from one launch to the next, and opening a session leaves it as
it is. While depth is off, the Inspector of Parallax, Pulfrich (keyed on the depth
map) and Luma Blur (on depth focus) says what the piece does without a map (Parallax
lets the picture through, the other two read brightness instead), with a **turn on
AI** button beside it.

**A Model's true depth** : while a seen layer plays a [Model](#sources-72) with **true
depth** on (its default), the depth readers take that object's real depth instead,
whatever this menu says : drawn with it on the same frame, nearest white, the back of
its bounding sphere black, nothing around it. The topmost Model seen wins; the AI rests
meanwhile (its map would not be read), and the Inspector's "depth is off" line stays
quiet. The `depth` / `depthSpread` features still come from the menu's engine.

- **off** : no depth. The depth-aware pieces fall back to the picture's brightness.
- **synth** : a test bowl (near in the middle, far at the edges), no model.
- **AI** : a depth model (Depth Anything V2 Small) reads the finished picture about ten
  times a second, and the map follows it. It runs on the graphics card (WebGPU, fp16
  weights) and, on a computer without WebGPU, on the processor (WebAssembly, 8-bit
  weights, read at 252 px : about three maps a second), always on a thread of its own :
  the render loop only hands it a small frame and takes the map back. **It ships inside
  the app** (Transformers.js 3.0.2, the onnxruntime-web runtime it pins and the model :
  95 MB installed, about 66 MB of the download), so it works offline and in an
  installation, starts in about a second (2.3 s the very first time, while the graphics
  driver builds its shaders) and never reaches the network.
- **AI detail** (the same menu) : the size the model reads the picture at, on its long
  side : **252 px** (lightest), **392 px** (the default) or **518 px** (the model's own
  size). The frame keeps the picture's shape. On the RTX 4070 laptop, a 1920×1080
  composition : 60 fps with depth off and 60 fps with it on at all three sizes, each map
  taking about 19, 24 and 33 ms on the graphics card at 252, 392 and 518 px, ten maps a
  second, under 0.1 ms of each frame on the render thread.

The map holds steady : the model answers relative depth on a scale that drifts from
frame to frame, and stretching each answer to its own range made the whole map brighten
and darken each time something came in or left. The map follows the model's range over
about 1.5 s instead, and the compositor smooths it on top. Turning depth off ends the
model's thread and frees its graphics memory; picking AI again starts it in under a
second. A copy built from source without the model says so when AI is picked : run `npm
run fetch:depth` (see [Building from source](#getting-started)).

**The depth of one picture.** Set to AI, the same switch lets the **Point Cloud**, the
**Terrain** and **Depth Scan** read the depth of their OWN picture : the layer the cloud lifts
or the land is raised from, the picture entering the scan. The shared map reads the finished frame, which holds their
own result (a cloud raised by the depth of itself, a slice keyed by the depth of its own
matte would run away with themselves), so they share a second copy of the model, fed the
picture they work on, about ten times a second (by turns when several read it), and
smooth each map into the next. It starts with the first of them and ends three seconds
after the last; while it loads, Depth Scan reads the shared map and the cloud its
picture's brightness. A Point Cloud lifting a layer that shows a **Model** or a **Grid
Mesh** never asks it : it stands on that object's own depth (below). Measured on the RTX 4070 laptop, both copies running (the shared
map and a cloud lifting a 1920×1080 layer, 320,000 points) : 60 fps, p95 under 20 ms.

## Feel : whole-picture dials (key `G`)

Nine dials that bend the **whole picture at once**, on top of your layers and Finishing,
in their own right-column tab : each a wide slider with its poles, a live readout and a
one-line description. They write the engine each frame, never your sliders (they stack
with modulators and each other), and each rests at a point that changes nothing. Only
Proximity's far side softens (optical distance); none of the others blurs : blur is yours to
set (Context), and each right side has its own character. **They
belong to the session** : Density, Proximity and its `◑`, Gesture ⇄ Texture, Coalesce,
Tonicity, Wander and Interruption ⇄ Flow are saved with it and come back with it, are
undoable, New sets them to rest, and a Generate sets them for the session it makes (an
older session opens with them at rest). The two strobes (Shutter, Superimposition) are not
saved with a session : they start at 0, and New, Open and Generate turn them off. **↺** puts every dial
back to rest.

**You can see what Feel is doing** : a dot on the **feel** tab while a dial is off rest
(its hover lists them); a line under the Mixer's header says what Density leaves of each
layer's fader (*L1 85 %, L2 70 %… of their faders*); a live line on each Finishing stage
(Vibe, Context, Finalizer) shows the values the picture really gets and which dials add
them (with a **rest** button). **Tonicity** greys while the audio input is off, and
**Superimposition** while fewer than two layers show : they still move, and act as soon
as they can.

**Field : space and matter** (rest in the middle, 0.5):

| Dial | Poles | When and what |
|---|---|---|
| **Density** | sparse ↔ dense | The stack is too busy : pull left until one voice is left (the upper layers fade first, L4 first); too thin : push right (every layer toward full). The faders stay put. |
| **Proximity** | far ↔ close | Far : hazy, soft, a deeper vignette. Close : sharp, with more bloom. **◑** : the brighter the sound, the closer the picture comes. |
| **Gesture ⇄ Texture** | crisp ↔ surface | Left sharpens, so movement reads as clean strokes; right lays the picture on a lit material that slowly moves (Context's relief and evolution : the material chosen in Context, else paper). |
| **Coalesce** | grain ↔ mass | Left breaks the picture into dither grain; right gathers it into flat fields of the palette's colors (the Vibe palette banded : stronger the more Vibe is mixed in). |

**Temperament : time and color** (rest at 0, except Interruption ⇄ Flow in the middle):

| Dial | Poles | When and what |
|---|---|---|
| **Interruption ⇄ Flow** | interruption ↔ flow | Left stutters (held frames, breakup, short black cuts); right runs liquid (trails, less grain), still sharp. |
| **Tonicity** | off ↔ full | With the audio input on : tonal sound brings color in, noisy sound drains it toward gray. |
| **Shutter** | off ↔ 24 fps | Stop-motion over the whole output. Just past off is the choppiest (2 fps); further right gets smoother (24 fps at the end). |
| **Wander** | off ↔ wander | The grade sways on its own (gamma, warm and cool, contrast), never repeating, with rare short glitches : a still passage breathes. (It was called Drift : `/opsia/drift` and its MIDI binding still answer.) |
| **Superimposition** | off ↔ hard cut | With two or more layers : flickers between them, one at a time, at the film rate. |

## Macro Controller (16 knobs + XY pads)

*(Called the Meta Controller before v1.3.2; the OSC address `/opsia/meta/n`, sessions and
MIDI maps made then keep working.)*

The row is **hidden by default** : the **MACRO** button at the right end of the
Modulation row (next to ACTIVE) shows or hides it, a choice this computer remembers.
Hidden, the knobs keep playing (modulators, MIDI, OSC, Generate, Body rules and pads all
still move them, and they still drive their destinations); a small dot on MACRO says
something is moving one (a modulator, a MIDI CC, a pad or a Body rule), and its tooltip
says what. MIDI Learn mode shows the row while it is on, so its knobs can be learned; a
Macro knob picked in `Ctrl+K` shows the row. `Ctrl+K` → **Macro knobs** toggles it too.

A flat bank of 16 macro knobs. Each tile is a 270° dial (drag vertically, Shift =
fine, double-click resets), with a destination count, a rename, an output **curve**
(linear / log / exp / eases / sigmoid / smoothstep / db / gamma / step / invert), a
**range**, a **CC** MIDI-learn, and an **M** button binding one modulator to the knob.
In the gap at the bottom of the dial, what the knob sends **now** through its curve and
its range (`0.00` to `1.00`), live as you drag, as it glides, from MIDI or a modulator
(in the modulated color then). Each knob can drive up to 8 destinations.

The **range** (under the curve : the order the value takes) is where a full turn of the
knob lands, as a part of each destination's own range : min `0.25`, max `0.6` and the
knob sweeps its destinations from a quarter to six tenths, the whole turn for just that
part. Drag either end of the bar, or type the two numbers under it; double-click the bar
for the full range again. Min above max turns the knob the other way. The destinations
follow at once, whether the knob is at rest or moving, and the range travels with the
session, its scenes and morphs (it glides with them). OSC : `/opsia/macro/n/min` and
`/max`.

**The capsules** along the Macro title bar show every destination in use, knob by
knob (`K3 L1·A freq`), like the Modulation row's chips : what the knobs drive is in view
even with the row folded. Point at a capsule and its knob lights up; **×** takes that
destination off its knob. Under the name, how many destinations the knobs hold. `⚄` shuffles knob positions while keeping bindings.
**Randomize Macro Knobs** deals a fresh bank : one to four destinations per knob that
no other knob holds, never a seed, a flip or the pinned Vibe and Finalizer, each knob
set where every one of its destinations sits inside its curated range (a knob spans
the whole declared range, so turning it is where the extremes are). A dealt knob starts
on the full range (min 0, max 1 : its old range was for its old destinations), and its
place is chosen through its curve, so a curved knob lands in the zone too.

The **`⊞ XY` toggle** (Macro title bar) turns **knobs 13–16 into two XY
performance pads** (knob 13/14 drive pad 1's X/Y, 15/16 pad 2's) for
two-finger macro gestures; toggle back to `◎ 16` for the flat bank. Bindings are
the knobs' own, so a pad is just a faster way to play four of them.

Knob gestures (drag, glide, MIDI CC, OSC `/opsia/macro/n`) fan out to their
destinations **engine-side at frame rate** : the store only commits once per
gesture, so gliding a knob costs nothing.

## Modulation brain (8 modulators + matrix)

Eight modulator slots, each of a chosen **type**, picked from a menu in six families :

| Family | Types |
|---|---|
| **waves** (shapes in time) | `lfo` (7 shapes) · `ramp` · `adsr` · `age` |
| **rhythms** (patterns on a clock) | `arp` · `steps` · `euclid` · `turing` · `cellular` |
| **random** (chance) | `random` · `sh` (sample and hold) · `slew` · `chaos` |
| **gestures** (movement with a life of its own) | `organic` · `motion` · `physics` |
| **listening** (follows the room) | `audio` · `vision` · `body` · `homeostat` |
| **played** (a control in your hands) | `controller` |

Each has a clock (free Hz or BPM division), type-specific params, a live meter, and
retrigger.

**A MIDI or OSC control as a modulator.** The **`controller`** type makes the slot a
control in your hands : press **learn** on its card (or Learn `L` and click its INPUT)
and move a fader, turn a knob or hit a pad, on any MIDI device or OSC controller (a
TouchOSC fader, a Max patch, a phone). Every parameter bound to the slot then follows
your hand, each with its own depth, direction (mul / replace) and shaping, so one
fader can open a filter, close another and lift an opacity at once, and scenes and
Generate keep moving the values it plays around. A fader is **smoothed**; a **pad
plays as an envelope** : it rises over the attack (**A**), how hard you hit sets how
far (**VEL**, or always all the way), and it falls over the release (**R**). Quiet, it
holds. **Any other modulator can be taken over** by a control too : its **✋** (in
the card's header) turns the card to its takeover side, where you learn the control
(**TAKE**). While you play it, it takes the modulator over from its own motion (in
120 ms, no jump), holds it **HOLD** ms after your hand stops, then glides back to the
LFO (or whatever it is) over **BACK** ms; a pad pulls the modulator to its velocity on
its envelope and hands it back over its release. Each slot has one input (learning a
MIDI control drops an OSC one and the other way round), learned where Learn into
points (this computer or this session); **✕** forgets it. Any OSC app (dataFLOU, a controller…) can play
them straight in, no learning : `/opsia/mod/<n>/in` and `/opsia/mod/<n>/take` (0..1),
with `/note` for a pad (its velocity, 0 = off). Generate and the dice never deal a
controller (they can re-roll a slot that is one : pin it, right-click, to keep it). The modulator the active World installs for its audio routing carries `⊛`
(wherever it sits) and Randomize leaves it alone; change it or its bindings and it is yours.

**The age clock.** The **`age`** type counts the hours of the show : it rises from 0
when the app starts to 1 after **HOURS** (3 minutes to 72 hours, a log track), then
**THEN** holds at 1, starts **again**, or comes **back down** and up again. Bound to a
color, a layer's opacity or a Macro knob, it lets an installation change slowly over a
whole day. **⟳** starts it again; with **IDLE** on, an installation's
[idle return](#output--mapping-key-o) starts it again too (off : it counts the whole show).

**Envelopes that fire themselves.** A `ramp` or `adsr` starts from its **⟳**, a MIDI pad
or note, or a Body rule / MIDI action; its **↯** (in the card's header, beside ✋) turns
the card to what else fires it, in the same card. **FIRE** : **card only** (just those),
**the sound** (the audio input, or the sound of a film or an audio file on a layer or on
the Audio Layer, as an audio modulator's FROM), or **another modulator** (M1 to M8). From
the sound, **FEAT** picks what it listens to (**transient** : each hit, the default;
level, flux, band, centroid, pitch, noisiness) and **HZ** the band it reads it in, the
same two-thumb slider as the audio modulator : 40 to 120 Hz (the default) fires on a kick
and lets the hats go by, 6000 to 16000 on the hats. **AT** is one track with two marks :
it fires as the signal rises past the right one, and is ready again only once it has
fallen under the left one, so a held loud sound fires once and a level wobbling round the
line never chatters; the bar under the marks is the signal now (set a **level** trigger's
marks by it : the level is read in decibels, so a kick's tail stays high most of the
beat). **HOLD** : after a fire, how long it ignores the next (a kick's two bumps fire
once; a hit inside it is dropped, never played late). A modulator fires it when its own
output rises past the line : an LFO's square, a Steps pattern, a controller played by
OSC. Each fire restarts the envelope exactly as its ⟳ does; ↯ lights while it fires on its
own and flashes at each fire. It travels with sessions and scenes; the dice and Generate
never set one.

**`steps`** is a **step sequencer with conditional steps and swing** : up to 16 steps,
each a value you **draw** on the card's strip (drag up or down, across the bars to draw
several; a click makes a step a rest or plays it again), played one per clock tick (free
Hz or a BPM division). On a BPM division with Ableton Link enabled the step number is the
shared count : the right step again after any jump, and step 1 on the bar when the length
fits the bar (16, 8 or 4 at 1/16; a length of 5, 6, 7 or 12 runs across the bar); a card on
the Hz clock ignores Link. **Right-click a step** for its one
**condition** : always; **by chance** (10 / 25 / 50 / 75 / 90 %, drawn anew each time
round); **on some passes** (A:B : pass A of every B, 1:2 to 8:8 in a grid, counted from
the start of the run); **only in a fill** / **only outside a fill**; **only the first time
through** / **every time but the first**; the same menu makes the step a rest, ends the
pattern there, sets what a silent step does (**holds** the value, or **drops to 0**),
clears the conditions and randomizes the pattern. A run (pass 1) starts when the card is
turned on, retriggered (⟳), a session loads (a Persistent card carries on, its FILL too),
or Ableton Link starts playing (start / stop sync : a BPM-synced card starts on the play's
bar as the picture sees it, whatever the latency; nothing restarts when Palinopsia joins a
session already playing). A run that joins Link's count mid-pattern counts its run-in as
pass 0 (first and A:B wait, "every time but the first" plays) : pass 1 starts at its first
step 1. A scene recall, the scene sequencer or the dice that bring another pattern (its
length, values, rests or conditions) count the passes anew from its next step 1, the clock
untouched; the same pattern recalled keeps the run. **FILL** rides the rate line : hold it
for a fill, Shift-click keeps it on (a held FILL lets go when the window loses the focus);
a Body rule or a MIDI pad switches it (`MOD n fill on/off`, `act:mod:<n>:fill`; on a card
that is not steps it reads "(gone)" and does nothing; FILL is never saved). **LEN** 1..16
(the steps past it dimmed and kept), **SWG** 50..75 % (every second step lands late by (swing − 50) % × 2 of a step : 75 % is half a step, so a
step never reaches the next; free Hz, BPM and Link alike), **GLIDE** 0..1 of a step (a
half-cosine slide, 0 = hard steps). The marks under the steps show the conditions at a
glance : a chance fills its share of the mark, an A:B lights its pass among the B, a fill
step is marked in the accent (faint : only outside a fill), a first one in the text color
(faint : every time but the first). Its probabilities are its SLIP, so it has no SLIP
control. A stroke of drawing is one undo step, also when it ends by the window losing
the focus. The dice and the stepped Generate families (Glitch / Datamosh, Datamosh &
Compression, Cameraless, Data / Parametric, Retro Screen, Film Wall, and Space's Data
Floor) draw it with musical patterns : a short motif repeated with changes, a few rests,
now and then a condition, mostly straight, sometimes a little swing. A theme's steps on a
BPM division run on 1/8 or slower, or glide : never a hard flicker on every 1/16.

Three **generative** types (borrowed from the vocabulary of analog video modular synthesizers) join the
stepped family and take **SLIP** like the rest:

- **`euclid`** : a Euclidean/Bjorklund rhythm : `pulses` spread evenly over `steps`,
  read as a gate that a `decay` release rides continuously (a pluck/swell; decay 0 =
  a hard 0/1 gate).
- **`turing`** : a Turing-machine shift register : a `length`-bit loop read as a
  value, its falling bit fed back unless a `mutate` probability flips it : an
  evolving-but-locked pattern that slowly rewrites itself.
- **`cellular`** : a 1-D elementary cellular automaton (rule 30 / 90 / 110 / 150) read
  as live-cell density : generative, on-brand, never quite repeating.

Two of the types close the loop **from the image back to control**:

- **`vision`** follows a feature of the *rendered output* (brightness, contrast,
  motion, edges, entropy, bright-mass X/Y, warmth, **saturation**, **hue**, depth, depth
  spread, and the picture's own **motion field** : `flowX`, `flowY`, `divergence`,
  `curl`, `coherence`) : the picture modulates itself. The colour features make the crossmodal table
  playable : bind the picture's **hue** or **saturation** to a Sonify parameter and
  the *colour drives the sound*, the inverse of Sonify's image-to-sound path.
- **`homeostat`** is a self-regulating controller: it watches an image feature
  and *steers its target* to hold a setpoint (gain + adaptation), an
  Ashby-style homeostat that keeps a quality of the image in balance.

One type follows the **live performer** instead of the picture:

- **`body`** follows a feature off the [Body page's](#body--embodied-control-key-b)
  webcam (a hand's height / openness, a finger's curl or pinch, a hand's roll /
  facing / span, body lean / motion, a face blendshape, head pose, or a silhouette
  zone's coverage; its menu is grouped by body region) : the room in the frame plays the
  instrument. The `audio` follower also gained a **`noisiness`** feature (spectral
  flatness) : bind a sound's noise to a layer's tint saturation and the *sound
  colours the picture* (the other direction of the same crossmodal table).

**The audio modulator's frequency band.** An `audio` card's **HZ** row, under SMOOTH,
is a slider with two ends : drag the low end and the high end to set the band it listens
to, from 0 to 20000 Hz, the two frequencies shown beside it (`40–160`, `6k–16k`). The
track is logarithmic (each octave as long as the next, so the lows get room), arrow keys
move a focused end (Shift : faster), and a double-click gives the whole sound back (0 to
20000, as before). Every feature is then read only between the two : **level** the band's
loudness, **flux** and **transient** the hits inside it, **centroid** where its energy
sits from the low edge (0) to the high edge (1), **noisiness** how noisy the band is,
**band** one of the six bands cut to it, **pitch** the input's pitch held while it falls
inside. A kick : 40 to 120; a voice : 200 to 3000; the hats : 6000 to 16000. It reads
the live spectrum (the audio input, or the Audio Layer when the audio tab listens to
it); while the card listens to a clip (FROM), whose sound carries features only, the
band waits.

**The body modulator's clutch.** A `body` card can take a second body feature, its
**CLUTCH** (any feature, the same menu) : it then follows its own feature only while the
clutch reads above a threshold (**ABOVE**, 0.5 to start; **BELOW** follows while it
reads under), and otherwise **holds** the last value it had, so every parameter it drives
holds with it. It grabs past the threshold + 0.05 and lets go past the threshold − 0.05,
a dead band, so a reading wobbling around it never flickers; a grab glides in from the
held value to where the hand is (about 0.3 s) instead of cutting. Out of view (that
hand, the face or the body gone, or the camera off) it holds too, so losing the hand
never moves anything, and a hand coming back must cross the band again to grab. The
card's dot shows it : filled while it follows, a ring while it holds, a faint ring while
it holds because its part of the body is out of view; the meter dims while it holds.
Clutch **off** (the default) is the body modulator exactly as before. On the Body page,
**Alt+click** a feature's **→** to make it the clutch of the body modulator routed last.
Your open left hand as a fader on a layer's opacity :

1. Body page (`B`) : **→** on `handLeftX` (a free modulator now follows it).
2. **Alt+click** the **→** on `handLeftOpen` : it becomes that card's clutch (above 0.5).
3. Layer 2's opacity at full, its **M** : bind that modulator, Multiply, depth 1.
4. Open the hand and sweep from left to right; close it to leave the opacity where it is.

The **`audio`** follower listens **FROM** the audio input (the audio tab), from one
**stem** of it (`input · IN 3+4`, `input · IN 5` : that pair or that channel of a
multichannel device, apart from the audio tab's pick, so each layer can hear its own track
of a DAW or its own voice of a Pure Data patch sent to separate outputs; an envelope's
FIRE offers them too), from the
[Audio Layer](#the-audio-layer) (`AU A`, `AU B`, or `AU all` : its whole sound, live
inputs included), or from a **layer's clip** : the soundtrack of an imported film or an
imported sound file, **read at its playhead**. The sound is analysed once (the same analysis the live input runs,
60 times a second, cached on disk) and read wherever the playhead is, so it follows the
clip at any speed, reversed, scrubbed or in grains, while the film itself plays silent;
a stopped clip reads silence, and flux takes the most of what the playhead crossed (a
fast clip skips no onset).

**SLIP** (on `arp`, `random`, `chaos`, and the LFO's stepped shapes) makes a
stepped modulator's rhythm impossible to feel. The clock keeps ticking, but some
ticks simply don't fire, so events stay *on* the beat while becoming
unpredictable, which reads as a cross-rhythm rather than as sloppiness (and it
survives BPM sync, where jittered timing wouldn't). It generalises the
un-feelable clock that the **Spastic** LFO shape has always had; Spastic itself
now offers a **binary** throw (hard flip between the extremes) or **float**
(anywhere in between, with the same irregular timing), and a **HOLD** (0 … 10 s,
log) : the rate then only decides *when* it may rise, once in a while as the coin
falls, and each rise stays up for the hold before dropping straight back to the
bottom, where it rests until the next one (a pulse rather than a held state; at
5 ms it is a one-frame blip). HOLD 0 keeps the original : up until the next throw.

The **mod-matrix** holds up to **32** assignments (M# → target param, with a
bipolar depth and a **Multiply** or **Replace** mode). Bindings are made from each
parameter's **M** button in the Inspector or Macro tile. In the Modulation strip,
**click an assignment chip to turn it off** (dimmed and struck through : the
parameter sits at its own value, the depth and binding are kept) and click again to
turn it back on. Modulation reaches
**float, enum, and bool** inputs, plus the **video** targets (playhead / speed /
loop / grain / the film's volume), the compositor-level **layer** controls (opacity / A-B mix /
blend-mode, from the M chips on the layer strip, the A/B **hue** harmony from the
[Mixer](#the-mixer) (−1 match … 1 clash, the middle leaves B untouched), and the layer's
**Vary**, a trigger that fires as the modulator crosses its middle going up),
every **dice and Vary button** (a trigger too : see [Modulate a dice or a Vary](#randomize--vary)),
per-**FX dry/wet opacity**, every **color** by its parts (hue, saturation, brightness, alpha :
see [Colors, by their parts](#colors-by-their-parts)), the **Background**'s opacity, speed and contact shadow, every
**Fulldome** mapping slider (rotate, spin, feather, the panorama's and the screen's own; see
[Fulldome](#fulldome)), every [output transform](#output-transform) slider, the
[World amount](#worlds--diegesis-key-w), the [Audio Layer](#the-audio-layer)'s controls
(its volume and mix, each slot's volume and pan, a sound file's playhead, speed and
in / out), the **Sonify** parameters and the **Macro knobs**
themselves. It is written straight to the compositor (the Audio Layer's to its audio
engine) at frame rate, never through React re-renders.

The matrix holds **32** bindings (bounded, so a patch stays readable; the Macro
knobs are outside it); how many are in use shows under the Modulation strip's name. Randomize, Generate and a World's audio route use at most 12
of them, so a randomized session keeps the motion it always had and the rest is
yours. Binding a new one when it is full first lets go of
bindings left pointing at a removed effect or an emptied source; if it is still
full, the modulator buttons grey out and a message says how to free one
(right-click an M to clear it, or click its chip in Modulate).

The **Mul** (depth) control spans **−10 … +10**. Between −1 and +1 it behaves as
before; past ±1 it **over-drives** : in Multiply mode the modulator's trough is
pushed below zero (clamped to the param's minimum), a harder downward scale, and in
Replace mode the swing saturates hard against the param's range. The number box next
to the slider takes exact values.

The two modes differ in what the parameter's own slider means once bound:

- **Multiply** treats the slider as a ceiling and the modulator as a VCA
  (`base · (1 − amount + amount · mod)`); a negative depth inverts. The base
  value still sets the character, which is what you want on a param you have
  already dialled in.
- **Replace** swings bipolarly *around* the base, so the parameter moves even
  from a standstill.
- At the **edge of a range** (a base at its minimum or maximum) a swing keeps its full
  travel : it shifts inside the range instead of losing half its cycle against the edge.
- A **toggle** (a Collage's `freeze`, any on/off switch) follows one law in both modes,
  so its chip reads `tgl`. At depth 1 it follows the modulator : on while the modulator
  is in its upper half, half the time with an LFO. Less depth leans toward the stored
  state : stored off, it switches on only near the modulator's peaks (depth 0.5 : the
  top quarter); stored on, it switches off only near the troughs.
- A modulated slider's thumb moves with the live value. **Dragging it moves the base
  by as much as you drag** (from wherever the thumb was when you grabbed it); let go
  and it follows the modulator again. Counts (a Collage's `cuts` and `films`) step in
  whole numbers. Double-clicking a binding's depth slider puts it back to 0.5. A modulated
  on/off button turns the modulated color too and shows its live ON / OFF.

Binding from the **M** button picks the mode for you: a target sitting at (or
near) zero gets **Replace** (so does a menu sitting on its first choice), anything else
gets **Multiply**. This matters because
Multiply's law is a guaranteed no-op on a zero base, before the auto-pick,
binding an LFO to a freshly-added effect's `torn`, `contour` or any zeroed slider
looked like broken modulation. You can still flip the mode per assignment from
the `mul`/`rep` chip in the Modulate panel.

### Colors, by their parts

Every color picker (in any source, effect or node, the Background, the Vibe's tints and
palette stops, Context's atmosphere and light, the Finalizer's fill) has its **M**. The
picker's own controls are what you modulate, in the space it shows them (HSV) : its
**color slider is the hue**, its **pad is the saturation across and the brightness up**,
plus the **alpha** beside the swatch (not on the finishing stages, which read RGB). The
Modulate panel opens on the part already bound (else the hue), with a switch for the
others; each part binds modulators and Macro knobs like any slider, with its own depth,
mode and shaping. One part moves, the others hold : a hue swept round keeps the color's
saturation and brightness, and several parts of one color move together (a hue on M1,
a brightness on M3, a Macro knob on the saturation). The **hue binds in Replace** and goes
round the wheel (depth 0.5 : once round) instead of stopping at red; the other parts pick
their mode like any slider. A Macro knob that takes the brightness or the saturation to 0
and back finds the color it left (the stored color keeps its hue a hair above black). The
swatch shows the color played, with the modulated border; the alpha thumb follows its
part; the chip lists every part's modulators (`M1·3`), and a right-click clears them
all. A pinned color holds its parts' bindings ([Persistent](#persistent--what-stays-put)).
Over OSC, any color input's address plus `/hue`, `/saturation`, `/brightness` or `/alpha`
sets one part (`/opsia/layer1/source/A/tint/hue 0.6`); the finishing stages' and the
Background source's color parts are advertised in OSCQuery and sent back as feedback.
Randomize and Generate bind floats only, as before : the colors stay yours to move.

### Shaping a binding : combine, threshold, integrate

The **⌇** button at the end of a binding's row opens its **shaping**, a stage between the
modulator and the parameter (lit while something is on; the binding's chip under the
modulators shows ⌇ too, its tooltip saying what). In this order, then depth and mode as
above :

- **combine** this modulator with one or two others, through **+** (either pushes it up),
  **−** (an LFO minus the kick ducks on the kick), **×** (bass × LFO : the LFO swings only
  while there is bass), **min** (it moves only when all do) or **max** (any one drives it).
- **threshold** : only what passes the line moves the parameter, so room noise or a
  quiet passage does nothing. **cut** keeps the part above the line, opened back to the
  whole range; **gate** is on above it and off under it (with a little hysteresis, so a
  value hovering on the line never chatters).
- **integrate** : the value pushes a position that **stays where it got to** instead of
  falling back to the base. **flow** : the value drives it (louder = faster, nothing = it
  holds; the amount is turns a second at full value). **step** : each hit pushes it one
  notch (the amount is the notch, a fraction of a turn : 0.125 = 45° on an angle), eased
  in over 60 ms. The kick turns a rotation, a hue or a camera one notch per beat. At an end
  it **bounces** back, or **wraps** round (an angle, a hue). ⟲ puts it back to the middle,
  the parameter at its base; a session opens with every position there.

A meter on top shows the modulator as it comes (the tick : the threshold) and what the
shaping gives. Threshold then integrate makes "only real hits push it" : an audio
modulator on the kick, gate at 0.6, step 0.125, wrap, bound to a rotation.

![The modulation brain and the Macro knobs](docs/images/interface-modulation.jpg)

*The eight modulators (`D` toggles the row) over the sixteen Macro knobs and the
two XY pads. Each modulator card carries its type, clock, shape and live meter;
each knob its curve, MIDI CC and destination count.*

## Sequencer (key `Q`)

The home of everything the instrument sequences : one **lane** per sequencer, under
**one transport**. Each lane keeps its own time (the scenes their dwell in seconds, the
Sonify keys their rate, the Body rules their bars or minutes and seconds, the light cues
their fades and follow times), and each folds to its header (it keeps playing folded).

- **The live picture** sits under the transport, over every lane, and never scrolls
  away : the whole composition as it plays, so you watch what the sequencers do to it
  (folded lanes or not). It keeps the picture's own shape, centered (a dome's square
  too); drag its foot for a taller or shorter one (remembered, at most half the page);
  its corner says which lanes are playing.
- **The transport** (top of the page) : **▶ play** starts every lane marked **● with
  transport**, **■ stop** stops them all. The lanes on the beat start together on bar 1,
  or on Ableton Link's next bar while Link is on; beside it, the shared beat clock's bar
  and beat (the clock the Sonify sequencers count on), the tempo and the **LINK** badge.
  A lane set to **○ on its own** plays only from its own **▶ play** (the transport's stop
  still stops it). Which lanes go with the transport is the session's. MIDI learnable
  (`SEQ transport`), and `/opsia/seq/play` over OSC.
- **Scenes** : the auto-pilot over the scene bank, as below.
- **Sonify keys** : the [key sequencer](#sonify--image-to-sound-key-s) itself, the same
  one as on the Sonify page (seq view) : an edit in either shows in the other at once. Its
  rows sit in three columns here (the key now and its mode, the clock, the keys it chooses
  from), with its M on **every**.
- **Body rules** : a timeline of your [Body rules](#body--embodied-control-key-b), one
  row per rule as the Body page lists them. A **block** switches its rule on from its
  start to its end. Its **clock** is **bars** of the tempo (of Ableton Link's bar while
  Link is on) or **time** : real minutes and seconds that the tempo and Link never move,
  and that start at once on play (bars wait for bar 1, or Link's next bar). Switching the
  clock converts every block at the tempo now, so it keeps its place in time (seconds =
  bars × beats a bar × 60 / BPM; back into bars, to the nearest beat), as one undo step.
  **Drag a rule's name** onto the timeline (it lands on its own row : a quarter of the
  loop up to 4 bars, or an eighth of it in time, rounded down to a round figure), or
  **draw** on its row; drag a block to move it, its ends to resize it, snapped to bars or
  whole seconds (**Shift** : to beats or tenths); **Alt-drag** copies it; **Delete** or a
  **right-click** removes it (the right-click also copies a block right after itself,
  fills a rule's whole loop or clears its row; double-click a row for a block there).
  **Double-click a block** (or select it and press Enter, or right-click → **Start and
  length…**) to type both exactly : in time `m:ss` with tenths (`90`, `1:30`, `1:30.5`,
  `5m`), in bars `bar.beat` for the start (`5.3` : bar 5, its third beat) and
  `bars.beats` for the length (`4`, `2.1` = two bars and a beat, `3 beats`); it reads
  back what it understood as you type, Enter applies (kept inside the loop), Esc cancels.
  Each block shows its length in the lane's unit (`4 bars`, `1:30`). The loop is **4, 8,
  16, 32 or 64** bars or any whole number typed from **1 to 256**; in time **30 s, 1, 2,
  5, 10 or 30 min**, or any length typed in `m:ss` from **5 seconds to 120 minutes** (an
  installation's evening). **⟳ loop** or **→ once** (it plays the length once, then
  stops). **zoom** : **fit** shows the whole loop, **−** / **+** and Ctrl + wheel (around
  the pointer) go in as far as a beat 40 px wide or a second 200 px wide, so a 60-minute
  loop is workable to the second; the ruler thins its labels to what fits (`m:ss`, tenths
  when zoomed in). Each edit is one undo step (a drag is one, on release).
  While it runs, a rule with blocks is **on inside them and off outside them**; a rule
  without blocks is left alone, and stopping leaves every rule as it is. **Your hand
  wins** : a rule you switch while it runs (a MIDI note or knob, OSC, an action, its box
  on the Body page, its dot here) keeps what you set until the **next block edge on its
  row**, then the timeline takes it back; a small **held** mark shows on its row
  meanwhile. The dot at the left of each row is the rule's state now (click it to switch
  the rule by hand). The timeline lives on this computer beside the rules (the rules are
  the computer's, like the camera that fires them), each block naming its rule by its
  id : renaming a rule keeps its blocks, deleting a rule takes them along; the clock and
  the length are the timeline's too. The header reads where it is (`bar 2.3 of 16`, or
  `1:23 of 5:00`). A session remembers whether it was running, and an installation starts
  it again. Its play is
  MIDI learnable (`RULE timeline run`), and `/opsia/seq/rules` over OSC.

- **Light cues** : the [Lights page](#lights--dmx-fixtures-on-the-picture-key-t)'s cue
  list as a lane : the same cues (click one to bring it, ⚙ for its fade, its follow time
  and its scene), **GO** and **◀ back**. Playing, the cues **follow on** : a cue with a
  follow time hands over to the next one by itself, a cue without one waits for GO, and
  after the last comes the first. Its own time : the fades and the follow times, in
  seconds. The lane's play needs a cue with a follow time. MIDI learnable (`LIGHTS cues
  follow on/off`), and `/opsia/lights/cues` over OSC.

**Scenes : the auto-pilot.** An auto-pilot over the scene bank. Each scene carries relation tags : **Diégèse**
(world) · **Synchrèse** (coupling) · **Espace-temps** · **Climat** (set in the tag
editor : click a scene card ; **Climat** also takes a **◔ from picture** suggestion
that reads the live composite's palette : warm + saturated → tension / expectation,
cool + muted → release / resolution). The sequencer
does **in order** (the bank's order, from the scene playing to the next, round again
at the end) / weighted / arc / shuffle selection with a no-repeat window, morph/cut/auto
transitions, and subtle no-exact-repeat variation; its **dwell** counts **seconds** or
**bars** of the beat clock (the BPM, Ableton Link's bar while Link is enabled, a MIDI
clock followed : each step then lands on a bar, and the header counts the bars left);
**plays** the scenes or **a Generate rotation** (a fresh theme of one family, or any,
at each step, no scenes needed and none repeated for a while; it never asks to save :
unsaved work goes to a recovery copy, as a pad's Generate) for an installation that
changes its look for hours; overlays **Breathe**
(dense↔void) and a **Climate arc** (repose–disturbance–repose); adds **cadence /
rupture / monomedia** punctuation; supports audio/chaos-armed deferred advance; and
exports a Markdown **relation-score** (`⤓ score`). Needs ≥2 scenes to play (none
for the Generate rotation). **A session saved with the auto-pilot running opens with it
paused** : only [Installation mode](#output--mapping-key-o) starts it again when it
boots the session.

**In a window of its own.** Right-click the **Seq** button, **Sequencer in a window** :
the whole page opens in its own window (titled *Palinopsia · Sequencer*), to steer the
run on one screen while the picture plays full size on the other. The same rules as the
[Output page's window](#output--mapping-key-o) : every lane, the scene cards, the tag
editor, the transport and the long-forms are live there, the live picture mirrors the
instrument's, its foot and the inspector column's edge still resize under your hand (at
any UI zoom), `Q` brings the window forward instead of closing it, your other keys still play
the instrument, **⇲ back into the app** puts the page back over the instrument and
closing the window closes the page. It is never remembered : the next time, the
Sequencer opens in the app.

Three **durational long-forms** run underneath the scene clock (minutes-scale):

| Long-form | What it does |
|---|---|
| **Burial → Exhumation** | Degrades the grade toward illegibility over a set length (a slow cosine 0→1→0), then recovers : the image is buried and exhumed once per cycle. |
| **Long-Take / Veil** | A slowness governor: **forbids** auto-cuts for the cycle and drives one slow veil (Context haze) across it : the sequencer holds a single take. |
| **Frame-Weave** | Rose Lowder's temporal interlace: instead of blending, show **one layer per frame**, stepping through a **paintable cell lattice** (each cell = a layer 1–4 or blank) at a set rate : persistence of vision fuses the layers into one woven image. |

The scene lane has a resizable inspector column and its own height (drag its foot); the
live picture is the page's own, over every lane.

![The macro-form sequencer](docs/images/interface-sequencer.jpg)

*Tagged scenes across the top with the tag editor for the selected one, the live
monitor at the bottom (an earlier layout : it now sits at the top of the page, over
every lane), and the column on the right: dwell clock, transition style,
selection strategy, the Breathe and Repose–Disturbance–Repose climate-arc overlays,
and the slow long-forms below them.*

## Worlds / diegesis (key `W`)

A global "proposed world" biases the whole composition : A/B coupling character,
Context mood, film character and an audio routing. Editing the active world updates
the composite live.

- **The bank** : built-ins and yours, each with its one-line description; a **filter**
  box; **← → / ↑ ↓** step through them, **Enter** applies, a double-click too.
- **Apply** morphs over the MORPH time like a scene recall. The **apply sets** line
  above the editor says exactly what it will change : the coupling and its layers, the
  Context keys, the film, and where the audio routing goes.
- **Coupling** : mode, feature, amount, tightness, and **layers L1 to L4** (a layer left
  out keeps its own coupling).
- **Context mood** : trails, bloom, depth, haze, light, void, material (a dim key is not
  part of the World until you move it; blur stays yours).
- **Film character** : on or off, then hold, draw fps, timing, boil, flutter, blanks,
  dust, scratch, granulation, splice (the Finalizer's film). A World without
  film switches the film off.
- **Audio routing** : an audio modulator on a Context key (haze, bloom, trails, depth,
  light, void), installed in the **first free modulator slot from M8 down**, or the one
  a World installed before : never one of yours (a session from before keeps working).
- **Take from composition** reads a World back from what is on screen (the coupling and
  the layers sharing it, the Context mood, the film, the World's audio routing); on a
  built-in it makes a new World.
- **Built-ins** you edit show **● changed** (this session only) with **save as mine**
  and **reset**.
- **The visualizer** reads the World on real generators, **your layers** included, driven
  by simulated audio or the **live sound** (the audio tab's input).
- **The live code (JSON)** is folded until you open it (remembered).
- **World amount** (the header, and the Transport's fader right after the World menu, each
  with its **M**; Learn; OSC `/opsia/world/amount`) : how much of this World is on. 1 :
  all of it. 0 : its push on the Context air and the film taken back off. It fades only
  the World's own change to those keys, frame by frame (`engine/worldAmount.ts`) : below
  1 your sliders, your modulators and the Feel dials still move them, and a switch (film
  hold, gauge, dirt) set by hand stays yours. The coupling and the audio modulator stay
  on. **It saves with the session** and is undoable (it was this computer's before
  v1.3.4); New and Generate start at 1.
- **Ready line** : an amber row under *apply sets* says why the World does little now,
  with what fixes it : the audio input off (its coupling and audio modulator wait for
  sound; **turn audio on**), the layers its coupling moves that have no B source, its film
  not playing as it sets it (New and launch start without it; **apply it again**).
- **The World's modulator** carries ⊛ wherever it sits. Change it or its binding and it
  is yours : Worlds and Randomize leave it alone from then on. A full modulation matrix
  says so (a toast, an amber line) instead of skipping the routing silently.
- **save as mine** on the active, edited built-in keeps the picture as it is and makes
  the copy (a unique name) the active World. A World with a broken value (the JSON editor,
  an old file) is repaired, and says what it fixed.
- Switching Worlds over MORPH eases the mood and the film only : the layers never fade out
  and back in.

## Audio in

![The audio tab](docs/images/interface-audio.jpg)

*The Audio section with the Audio Layer playing : the input meters, what is heard (level, change, hit and the live spectrum in its six bands), then the output with its faders and OUT meters.*

The **Connect** right-column tab (key `A`) holds the control panels
(**Audio · MIDI · OSC · dataflou · Ableton Link · Resolume · Agent (MCP)**), and the **performance** tab beside it the load meter:

- **Audio** (its ▶ folds the whole section to its header, which keeps the on / off
  dot and what is sounding) : enable the local analyser (input device picker), or receive
  features over OSC from an audio brain (`/opsia/audio/*`). The **≈ coupling**
  button (pinned right) is the coupling master switch, the same as the Mixer's : it
  pauses every layer's A/B coupling at once (on at each launch). The section reads in
  three blocks, top to bottom :
  - **Input** : the device, its channel menu and a status word (**signal**; **silent**
    when it stays under -60 dBFS for 3 s; **no device**; **gone** when it was unplugged;
    **OSC** / **no OSC** in OSC mode; **not listening** with the analysis off), then one
    meter per channel it really hears, named with the device's own numbers (**IN 3** and
    **IN 4** for a 3+4 pick, one meter for a mono pick, **LAYER L / R** with the Audio
    Layer as the input). Each meter : the bar is the average (RMS) level, the tick the
    peak (held 1.2 s), on a dB scale from -54 to 0 dBFS (the Sonify meter's), the number
    the peak, and a **clip** light that stays red 1.5 s after a sample reached full scale.
    USB denoise sits under it.
  - **Heard** : what the audio modulators and the coupling follow : **level** (how loud),
    **change** (the spectral flux : how much the spectrum moved), **hit** (an onset, a
    flash that fades), where it comes from (the input, the Audio Layer or OSC), and a live
    **spectrum** (20 Hz to 20 kHz, log) with the six bands a `band` modulator reads drawn as
    zones filled to their level, named **sub, bass, low-mid, mid, presence, air** with
    their edges in Hz (23-70, 70-234, 234-750, 750-2.4k, 2.4k-7.5k, 7.5k+ at 48 kHz : they
    follow the sample rate). Point at an audio modulator's **HZ** row and its band shows on
    the spectrum as a bracket. OSC sends the bands only : no spectrum then.
  - **Output** : Sonify's device and channels, the **Sonify**, **Audio Layer** and
    **Monitor** faders each with a small meter (Sonify's voices before the Audio Layer
    joins; the layer after its volume; what the monitor plays), then **OUT n** for each
    output channel (the channel menu's real numbers; a pick the device lacks shows the 1+2
    that plays) : what leaves after the limiter, the output EQ and the glue, with a
    **limiter** light while the limiter holds the sound down. With Space on, one bar per
    channel it drives.
  The meters and the spectrum draw only while the section shows. A small dot in the top
  bar (while the analysis is on) says the same as the status word : green signal, grey
  silent, red no device; click it for this tab. The input's other features (centroid,
  **noisiness**, pitch) feed the modulators without a meter.
  The section's **dot** also lights while sound is going on in the app (Sonify on,
  something in the [Audio Layer](#the-audio-layer)), named beside it; clicking it
  still turns the input analysis on and off (it never opens the microphone by
  itself). The input device is remembered with its name : a device whose id
  changed (another build of the app, another USB port) is found again by name; one
  that is not there plays the **default input** instead, said in a message and in
  the menu (it used to stay silent). Picking another device while the input runs
  switches to it at once.
  - **Channels** : beside each device, a menu picks which of its channels : a
    **stereo pair** (1+2, 3+4…) or **one channel** (mono). For the **input**, the
    pair is what the analysis, the monitor, **learn noise** and the Filter voice's
    line-in hear (a mono channel plays on both sides; the Filter, one voice, hears the
    pair summed to mono); it lists the channels the
    device delivers once it is open (most drivers on Windows give one or two per
    device : an interface often shows its other inputs as devices of their own). For
    **Sonify's output** (Sonify and the Audio Layer) and the **monitor's output**, the
    stereo lands on the picked pair of a device with more channels (an interface's
    outputs 3+4), or is summed onto one channel; the menu reads how many channels
    the device takes. A pick the device does not have (3+4 kept from an interface
    that is unplugged) plays on 1+2, said in the menu. While **Space** is on it
    places the channels itself and the output's menu waits. The films' and audio players' own sound stays on 1+2. All
    three are kept per computer, with the devices.
  - **The Filter voice's line-in** opens the input chosen here (by its id, else its
    name, else the default input) on the same channels, while the Audio section
    listens to that device (on, in **Local** or **Both**, where its menus show); it
    used to open the default input whatever was chosen. With the analysis off, in
    **OSC**, or with the Audio Layer as the input, it opens the default input on 1+2
    as before.
  - **Latency** (under the devices) : the audio engine's **sample rate** (the device's
    own, or 44.1, 48, 88.2, 96 kHz : another than the device's is converted on the
    way) and the **buffer** asked of the device (auto : the lowest; or 128 to 4096
    samples : smaller is quicker, larger rides out a busy computer without clicks).
    Both audio contexts take them : Sonify's (with the Audio Layer and a recording's
    sound) and the input's with its monitor. A change starts the sound over on a new
    context (after the take, while one records) and reopens the input. The system has
    the last word, so the line under the menus says what you really get : the rate,
    the engine's buffer and the output's own latency (*out 48 kHz · 10.0 + 42.0 ms*;
    Windows in shared mode holds about 10 ms at the least). Kept per computer.
  - **Audio Layer** as the input (its entry in the input menu, under Default input) :
    the analyser listens to the [Audio Layer](#the-audio-layer)'s whole sound (both
    slots mixed, after their volumes) instead of a device, so the coupling rows and
    every audio modulator on the audio input react to what the layer plays. No
    microphone is opened; an empty or muted layer reads silence; in **Both** mode OSC
    features still come first. The input monitor and the denoiser have nothing to do
    there and stay off.
  - **Monitoring / passthrough** : route the input through to a chosen output
    device (its own **sink** picker), so you can hear a source (e.g. the sound of
    an Ableton Move on interface inputs 1&2) while it drives the visuals. The
    **Sonify** sound and the monitored input have **separate levels**, so both run
    at once without fighting, and each its **output** device : Sonify's sits right
    under the input device menu, the same size, and is the same choice as the Sonify
    page's (change either, both follow; it shows even with the analyser off); the
    lists follow devices plugged in or out.
  - **Denoiser** : a built-in filter for USB / interface hum. It **learns** the
    input's noise (mains-hum series + strong tones), models a set of notches, and
    applies a high-pass + multi-notch filter to clean the signal before it is
    monitored or analysed.
  - **Output EQ & glue** (under USB denoise) : the room EQ and the compressor on
    everything that leaves, Sonify and the Audio Layer (see
    [Sonify](#sonify--image-to-sound-key-s)). Both are off until you turn them on, and
    each card folds to its header with its ▶ (folded at first, remembered on this
    computer). Above them, the **Output** block's faders :
    Sonify, the Audio Layer (to 200 %) and the input monitor, each with its on/off, its
    level and its meter.
- **MIDI** : controller input picker + the learned-bindings ledger, plus the
  **MIDI output** controls (see [MIDI](#midi)).
- **OSC** : inbound listener (port, on/off, this machine's IPs), outbound
  feedback (host/port/interval), and the OSCQuery status.
- **Performance** (its own tab, right of Connect; it meters only while
  shown) : a per-section load monitor : each part of the instrument
  (render, output, vision, depth, lights, sonify, audio, modulation, MediaPipe)
  with its CPU frame-budget share, plus a **GPU wait** row : the time the window sits
  waiting for the GPU to hand back small pictures it already drew (the Sonify taps, the
  vision, depth, light and mark reads), and a **Frame capture** row : collecting whole
  finished frames for the recording, NDI, Spout, the projector stream and the dome
  preview (the wait plus copying each frame out). Both are taken out of the rows they happened in, so
  each of them shows only its own work and a full GPU reads as a full GPU, estimated VRAM, and active-feature chips, so you
  can see what a heavy session is spending, with units and hover tooltips on every
  figure. **signal flow ↗**, beside its title, opens the site's
  [signal flow map](https://filliformes.github.io/palinopsia/signal-flow.html) in your
  browser, to see where each of these sections sits in the instrument (Search finds it
  too : "signal flow map"). The header reads the frame rate against the display's refresh rate, and
  counts the frames the GPU backlog guard dropped (`skips`), which never reach the
  frame counter : a steady count there means the guard is throttling the render, and
  near zero means the frame rate is simply the display's own pace. The frame-budget
  figures are measured against one frame on that display, not a fixed 60 Hz.
  Fixed layout (no reflow as modulation comes and goes). Under it, the
  **picture** section, with the [depth](#depth-25d) menu at its head, reads out every
  feature the picture reports, live : light and
  color (brightness, contrast, saturation, hue, warmth), texture (edges, entropy),
  motion (amount, flow sideways and up/down, spreading or closing, turning, moving as
  one) and where and how deep (the bright mass on a little plane, depth, relief), each
  with what 0 and 1 mean and its `/opsia/vision/…` address. These are the numbers
  `vision` modulators follow and OSC, the Resolume mapper and the dataflou mesh read;
  the readout keeps them computed while it is open.
  At the foot of the tab, **faster shader loading (turns off the GPU sandbox)** : off
  by default, it takes effect at the next launch (**restart to apply**, with a
  **Restart** button that asks to save first). Inside Chromium's GPU sandbox the
  graphics driver builds each shader slowly, even one it has cached (measured on an
  NVIDIA laptop : the same shader in about 2 s inside the sandbox, 6 ms without it), so
  a few of the first scene changes and Randomize presses after a launch can still hitch;
  with the sandbox off they do not. The cost : the graphics process, the part of the app
  that talks to the graphics driver, runs without its sandbox, so a crafted file (a
  shader, a film, an image) that hit a bug in the graphics driver would no longer be
  contained. Remembered on this computer (`gpu.json` in the app's settings folder),
  never in a session, and only settable here or in Installation mode (never over OSC,
  the Agent or dataflou). The same switch exists on macOS and Linux.

Everything that "listens" to sound reads one shared **audio bus**: coupling,
Tonicity, the `audio` modulator, World routings, Proximity's `◑` follow, and the
Parametric generator.

## MIDI

Hardware control, Ableton-style. Press **Learn** in the top toolbar (or the
`L` key, from any tab) : it turns blue and every learnable control grows a **blue
overlay**. Click one (it pulses), then move a knob / hit a pad on your
controller : bound (the overlay turns **green**). The mode stays armed so you can
map the next control immediately; right-click a green overlay to clear its
binding, press the button / `L` again or `Esc` to exit. While learning, incoming
MIDI never fires anything : browse your controller safely. The same mode learns **OSC
controllers** in their own addresses (move a TouchOSC fader instead of a knob) : see
[OSC Learn](#osc-learn--any-controller-in-its-own-addresses).

**One CC, many targets** : learn the *same* CC onto several controls and one knob
drives them all at once (every match fires, not just the first). A wide hardware
gesture can sweep a whole cluster of parameters.

Learnable targets:

- **Macro knobs** (all 16, CC only) : hardware drives them through the same
  per-knob smoothing as a mouse drag. These bindings live **in the session**
  (the per-knob **CC** button still works as a direct shortcut).
- **Transport** : BPM (CC → 40–240), SPD, MORPH (each mirrors its slider's curve), the
  World amount, the **Vary** amount and the **Randomize** amount (**AMT**), each over its
  slider's range (these two stay this computer's). Proximity (in Feel since v1.3.4) keeps
  its binding.
- **Continuous (CC, the pitch bend, aftertouch)** : each of the **4 layer opacities**, their **A/B mix** and
  their A/B **hue** harmony (in the Mixer), the **Background**'s opacity, speed and
  shadow, the **Audio Layer**'s volume and A/B mix, the **8 Feel dials**, the
  **Metasurface XY**, the **Sonify master**, and
  the **Sonify Synth**'s knobs and its ten **patchbay depths** (each mirrors its own
  curve; each Sonify voice's on / off, the Synth's too, is a fire below).
- **Fires** (pad/note or button-CC, press edge only) : **Vary**, **Randomize**
  (the selected scope), **Tap tempo**, **Freeze**, **Panic flush**, **Black**, **Record**
  start/stop, **Sonify** on/off and each Sonify voice, the **Sequence**,
  **Sonify-sequence** and **key-sequence** transports, the Seq page's **transport** and
  its **rule timeline**, the **Master FX chain** on/off, every **effect chain's ⏻** (each
  layer's FX, each source's FX, each Loop rack : a pad or a button flips it on its press),
  the **finishing** switch,
  session **New / Load / Open**, and the dice (each layer's, the Background's, the
  master parameters', the Macro knobs', the selected Inspector unit's, the Resolume
  pins).
- **Any action of the shared vocabulary** (the one a [Body](#body--embodied-control-key-b)
  rule fires : the layers' mute / solo / sources / A↔B / punch..., the loaded effects'
  triggers, Worlds, Generate, Macro, modulators, Feel, tempo, the key, the Audio Layer,
  the output), most with no control on screen : pick it in the MIDI section's
  **learn** list, then hit a pad.
- **Scene chips** : a pad recalls that scene *slot* (like the `1`–`9` keys); a
  pad can also step **scene next / prev**.
- **Body rules** : each rule's box (and its name) in the Body page's RULES list : a pad
  turns the rule on or off, a knob or a latching button sets it (on from 64). The
  binding follows the rule, not its place in the list, and goes with it when it is
  deleted.

**The pitch bend and aftertouch play faders too.** A keyboard's **pitch bend** (all 14
bits : its middle is exactly half way), its **channel pressure** (aftertouch) and a key's
own pressure (**poly aftertouch**) learn onto any continuous control as a fader would :
arm the control, move the wheel or press into a key. They show as `bend ch1`, `AT ch1`
and `AT 60 ch1`. A press target (a fire, a scene) never takes them : the aftertouch of the
key you just hit does not bind over the note.

**Jump or catch.** After a scene recall, a session load, undo, a morph or the mouse, a
fader's physical position no longer matches the value it drives. Each fader or knob
mapping (CC, bend, aftertouch, and the Macro knobs' own CCs) has a choice in the ledger
below : **jump** (the default, as always : the first touch snaps the value to the fader)
or **catch** (soft takeover : the fader does nothing until it reaches the value, passes
it or comes within a step and a half of it, then follows; while it waits, its row says
which way to move it and where to : *waiting to catch*). Whatever moved the value meanwhile (a scene, undo, the
mouse, OSC, another fader) makes it wait again; a modulator playing over the value does
not (catch reaches for the value set, not the one played). The **new : jump | catch**
switch says what a mapping learned from now on starts as (this computer's). Notes and
pads have no catch.

**Follow MIDI clock.** With **follow clock** on (the MIDI section, this computer's), the
BPM follows the **MIDI clock** on the input : 24 pulses a beat from a drum machine, a
sequencer or a DAW. The tempo is a line through the last four beats of pulses, so a
millisecond or two of jitter on each pulse averages away (within a few hundredths of a
BPM), a tempo change settles within about a beat, and the BPM is written a few times a
second (to a tenth, a whole number when the clock is on one), never 24 times a beat; it
is no undo step and never asks "Save changes?". **Start** plays the Seq page's
transport from the top, **Continue** goes on (from the Song Position the sender gives),
**Stop** stops every lane; with [Ableton Link](#ableton-link) off, the modulators synced
to the BPM and the sequencers lock onto the sender's bar, as they do onto Link's. The
panel shows the tempo read and **CLK** lights beside the BPM (filled while it plays).
Precedence : with Ableton Link enabled and **other apps linked**, Link wins : the clock
reads "ignored (Link)". A clock coming back on the port this app's own clock goes out to
is its own clock looped back (a device echoing it, a loopback port) : ignored too, so the
tempo can never feed itself. With the clock out on as well, Opsia is a clock converter :
the device downstream gets Opsia's own clock at the followed tempo, re-aligned on each
Start, stopped and continued with the sender; **thru** then forwards everything but the
clock (one clock per output : two would run the device twice as fast). With the clock out
off, thru forwards the incoming clock and transport as they come.

**Where a mapping lives : this computer or this session.** While Learn is on, a
**computer | session** switch beside the **Learn** button (and in the MIDI section) says
where what you learn goes, for MIDI and OSC alike :

- **this computer** (the default, as before) : the mapping works in every session on this
  computer (kept in the app's settings, survives restarts, never in a session file);
- **this session** : saved in the session file, a piece's own controller setup. Loading
  a session brings its mappings and removes the last session's; **New** clears them;
  **Generate** keeps them (the same piece, a new look); scenes never touch them; an
  installation loads them with its session; a changed one makes the session ask "Save
  changes?". A session without any is saved exactly as before.

Where the session has a mapping on an input (the same channel and CC or note, or the same
OSC address and value), it **stands in for this computer's mappings on that input only** :
a piece's custom setup wins for the knobs it uses, every other mapping of the computer
keeps working. Two session mappings may share an input (one knob, several controls). The
Macro knobs' CCs are neither : they stay **on the knob**, in the session (and take no
part in that precedence). They belong to the controller in your hands, not to a scene :
recalling a scene, a Generate, a World or the dice keeps the CCs as they are now, even
in a scene saved before the Learn.

The **MIDI** section of the Connect tab (key `A`) has the **input dropdown** (all
controllers, or just one : hot-plug is handled), a **live-activity readout** (last message
+ how many controls are wired, so you can confirm the port is really talking), and the
full **ledger of MIDI and OSC mappings** in groups : **this session**, **macro knobs**,
**this computer** (a mapping the session stands in for is greyed, "replaced by this
session") and **OSC controllers** (each controller's reply port). Each row is tagged
MIDI or OSC, moves to the other side (↑ into the session, ↓ to the computer) or clears
(×); **move all to session** and **copy to computer** take a whole group. A mapping whose
control is not here (a Body rule not on this computer, a scene the session lacks) reads
"(gone)" and does nothing.

**MIDI output.** The same panel also picks a **MIDI output** device and sends
Opsia's tempo out over it: a 24-PPQN **clock** + **Start/Stop transport** (both
toggleable), so an external instrument locks to Opsia's BPM. With
[Ableton Link](#ableton-link) on, the clock follows Link's beat and Start (or a resync)
waits for the next Link bar, so the device's bars line up with every linked app's. With
Link's **start / stop sync** on, Start and Stop follow Link's play : the clock keeps
running while the session is stopped (the device keeps the tempo), Start goes out on the
play's bar (a play heard a moment late sends the pulses it missed with it, so the bars
still land) and Stop goes out at once with Link's stop. The clock pill's dot is hollow
while the device waits for a play, and turning the clock on plays every linked app. A **thru / merge**
pass forwards the learned input to that output (with a loop guard; the clock and transport
too, unless Opsia's own clock goes there), so one USB
cable both plays Opsia and drives the gear downstream. Built to sync an **Ableton
Move** over USB-C: Opsia is the visual sibling, the Move keeps the beat.

## Body : embodied control (key `B`)

A full-page takeover that turns a **webcam of the performer** into control:
MediaPipe **Hands + Pose + Face + Silhouette** read the body into a live bus,
feeding continuous **modulators** and discrete **gestures**. A camera is strictly
**opt-in**: nothing opens until you press **Enable**, and the lit toolbar **Body**
button is the privacy tell while it runs (over a full-page view that hides the toolbar,
Sonify, Output, World, Sequence or Resolume, a pulsing red **BODY** pip in the lower
right corner takes over, a click opens the Body page). The
tracker uses a dedicated low-res capture, independent of any webcam layer. The
MediaPipe models run on **the processor, each on a thread of its own** (hands · pose
and silhouette · face, side by side on separate cores) : the picture only hands each
camera frame over and reads back the landmarks. They stay off the graphics card on
purpose : there, every detection waits for the whole card, the picture's frames
included, and slowed both (on a heavy picture, the models fell to 5-7 updates a
second, each 150 ms late; on the processor, 12-13 a second, 40-80 ms late, for the
same frame rate, and 30 a second with a light picture). The tracking runs on its own
clock, so a covered or minimized window (the output over it on the same screen) keeps
tracking. The Motion field reads its frames on a thread of its own too, and the Body
page's meters move without redrawing the page. (On a machine where those threads
cannot start, the models run on the main thread as before.) The models ship inside
the app, so it works offline and in kiosk.

**In a window of its own.** Right-click the **Body** button, **Body in a window** : the
whole page opens in its own window (titled *Palinopsia · Body*), to keep the camera
preview and the rules in view on another screen while you play. The same rules as the
[Output page's window](#output--mapping-key-o) : every control is live, your keys still
play the instrument from there (`B` brings the window forward, it does not close it;
`Esc`, `Enter`, the arrows, `Delete` and `Backspace` stay in that window, where `Esc`
closes its pickers), its pickers open inside it, **⇲** puts the page back over the
instrument and closing the window closes the page. It is never remembered : the next
time, Body opens in the app. The window comes back where you last left it. The camera
stays off until you press **Enable**, in the window as in the app.

**Layout.** Like the layer strip's IN / MIX / FX / OUT, every section is named in the
left margin, in its color, on a faint panel of that color (hover the word for what the
section does) : **TRACK** (the capture line), the camera preview beside the feature
monitor's eight groups, then **NEW RULE** (the builder line) and **RULES** (the saved
rules). The header holds the tracking state, the last gesture recognized and the camera
picker.

**TRACK** (one distributed line): **Hands** (21 landmarks per hand, up to two)
· **Pose** (33-point whole body) · **Face** (ARKit blendshapes: jaw, smile, brow,
blink, pucker + head yaw/pitch/roll) · **Silhouette** (the pose segmentation mask
reduced to a 3×3 zone grid; heavier) · **Room** (the pose of everyone in the frame,
near or far : below) · **Motion** (the camera's motion field, no body
model; cheap) · **Mirror** (selfie view) · **Pinch = click** (each hand's pinch plays on
the picture like a click on the preview, below) · **Hi-res** (track on every display frame
instead of once per new camera frame : for a fast camera, at about twice the cost) ·
**sensitivity**
(how easily gestures fire, a global default that any single gesture can override) ·
**hold time** (how long a held pose must last) · **OSC out**.

**Pinch = click** (off by default, saved on this computer like the rest of the Body
settings). While the Body camera runs (it never opens by itself), each hand's pinch acts
as a pointer on the picture, through the same routing as the mouse
([Clicking the preview](#clicking-the-preview)) : the pinch closing is a press, moving
while pinched drags (a trail of drops, a stylus, a swirl : the click tool's), opening the
fingers lets go, and holding the pinch still pours. Two hands are two pointers at once.
The point is halfway between the thumb and index tips, smoothed like the hand shapes, the
camera's frame laid straight onto the picture (mirrored with **Mirror**; straight rather
than cropped, so every corner of the picture can be reached). The pinch is the rules' own
(the **sensitivity** sets how close the fingers must come), with a little give before it
lets go, so a jittery frame never lifts the pen. A ring on the preview (and on the camera
preview here) shows where each hand points, lit while it pinches; it is drawn over the
preview only, never into the picture or the output. Pinches are live, like the automatic
drops : never in the undo history or the session (an evening of gestures would flood
both).

**Features → modulators.** Every tracked quantity is a normalised 0..1 **feature** on
the body bus: hand height / horizontal / openness, each hand's **shape** (finger curls,
pinches, roll, facing, span : below), hands-apart (the accordion), body
lean / sway / motion-energy / arm-span / stance / weight, the movement qualities (below),
the face blendshapes and head pose, and (with Silhouette on) each of the nine **zone
coverages** `zoneTL…zoneBR` plus whole-frame `bodyCover`. The **feature monitor** shows
them live, one row per body region, its name in the margin in the region's color (Hands ·
Hand shape · Pose · Face · Silhouette · Motion field · Movement qualities · Room · Presence), as many columns as
the width holds; its **→**
routes one into the first free modulator slot as a `body` modulator, ready to bind to
any parameter with a param's **M** button (exactly like an LFO); **Alt+click** a **→**
to make that feature the **clutch** of the body modulator routed last (it then follows
only while the clutch is past its threshold, and holds otherwise : see the body
modulator's clutch under the modulators). So a raised hand can
open a filter, or the body's motion drive feedback, continuously. A layer's opacity
(its **M** in the layer panel) and the Background's take one too : a hand's height
fades a layer in and out.

**Gestures → actions (the rule builder).** The **NEW RULE** line authors rules:
**one gesture, or two combined**, fires an action and/or an OSC bang. Combos trigger
when both land close **together** (`+`) or **in order** (`→`); an **exclusive** combo
swallows its component gestures' own singles (a chord that doesn't also play its
notes). Every action is drawn from the **shared trigger vocabulary** (the same one
MIDI Learn binds, see [MIDI](#midi)), picked from a searchable list (type a layer, an
effect, a World, a family...; **nothing** first, for an OSC-only rule) :

- **Randomize** : the scopes (everything / sources / source FX / layer FX / modulators /
  finishing / background / master / Macro / inspector / Sonify / Resolume pins), Vary,
  each layer's dice.
- **Layer 1 to 4** : mute, solo, **FX on/off** (the layer rack's power), feedback on/off,
  **freeze / run** (the layer's time stops while the others run; again, its speed comes
  back), **next / previous / random source** (on the side you see : A, or B when the mix
  leans to it; from the dice's pool, so never a source that needs you; random deals its
  settings as the dice do), **A↔B** (a crossfade to the other source over the Morph time;
  again mid-way, it turns back), **next blend**, the layer's **vary**, and **punch** (its
  opacity up and back in half a second, a dip when it is already full : no undo step).
  Its **opacity** : **off** (0), **full** (1), **off / back** (to 0; again, back to where
  it was), **up** and **down** a tenth (type `L2 opacity` in the list to find them).
- **Background** : the same five for its opacity (at 0 the Background is off).
- **Triggers (what is loaded)** : every trigger (`▸`) of every effect and source loaded
  now, found by itself : `L2 FX · Field Store · grab`, `L1 A · Ten Print · reseed`,
  `Master · Finalizer · dirt burst`... A trigger fires every unit of that effect in that
  rack, as its button.
- **Effects** : the master chain on/off, **next / previous / random chain** (the chain
  presets), finishing on/off.
- **Scenes** : next, previous, **random**, a numbered slot.
- **Worlds** : next, previous, random, or one by name (over the Morph time).
- **Generate** : **Init** (the blank session), a random theme, the **next theme in its
  family**, or a random theme of one family (one entry per family). Like a pad's New, it never stops to ask : unsaved
  work is kept as a recovery copy, and undo brings the session back.
- **Macro** : each knob up or down a tenth, to a random place, or flipped to the far end,
  over its own smoothing.
- **Modulators** : each card's retrigger (its ⟳) and on/off.
- **Body rules** : each rule **on**, **off** or **toggle** (`RULE <name> : on`), so a
  gesture can arm another (a fist that turns on the rule a pinch plays), and, in the
  builder only, **this rule : off** : a rule that fires once (its OSC) and waits to be
  turned on again.
- **Feel** : each of the eight dials up or down a tenth, and a reset to neutral.
- **Tempo and sound** : tap, **BPM ×2 / ÷2**, **Ableton Link play / stop** (with start /
  stop sync on), the **key** (a change now the key sequencer's way, up or down a fifth, up
  or down a semitone, over the key glide), the **Audio Layer** (play / stop, A or B play /
  stop, mute; a live input is only muted, never opened).
- **Sonify** : on/off and each voice. **Transport** : flush, freeze, record, the three
  sequencers, undo / redo.
- **Output** : a **screenshot** (into the Recorded folder, no dialog), the output
  transform **turned 90°**, **spinning** or not, **flipped** X or Y, reset.
- **Session** : New, Load, Open, and **FAVORITE n** (`act:fav:<n>`) : favorite session n
  of **Open ▾**, opened without asking (unsaved work kept as a recovery copy). The
  number is its place in the list : take one off and those under it move up.

An action leaves whatever is **persistent** alone (a pinned layer, opacity, blend,
source, Macro knob or modulator : it says so); a trigger or a retrigger still plays, as a hand on
its button would. Fired again and again it stays cheap : a second A↔B mid-way turns
back, a punch restarts. No action opens a camera, a microphone or a network source. A
rule whose target is gone (an effect no longer loaded, a scene slot past the bank, a
deleted World) says **(gone)** and does nothing. Leave a rule's **name** blank and it auto-labels
itself ("hands up randomizes modulators"); leave its **OSC** name blank and it defaults
to a truncated `/body/HandsUpRndMod`. With **OSC out** on, a firing rule also sends its
`/body/<name>` bang to the OSC-out target, so the body plays the sound side too. A
**single-gesture** rule carries its own **sensitivity** slider (double-click resets it
to the global), so one gesture can be tuned to fire eagerly or reluctantly on its own.

**Toggling rules live.** The box at the left of each saved rule turns it on or off. An
inactive rule fires nothing (no action, no OSC bang) while its gesture still shows in the
monitor, so in a performance you choose by hand which rules are playing. Four ways reach
the same box, and it follows each of them at once : **MIDI** (in [MIDI Learn](#midi),
click the rule's box or name and hit a pad : each hit turns it on or off; move a knob
instead : on from half way, off below), **another rule** or a pad's action (`RULE <name> :
on / off / toggle` above), and **OSC** (`/opsia/body/rule/{n}/active`, `≥ 0.5` on, and
`/opsia/body/rule/{n}/toggle`, `n` the rule's place in the list, fed back when it changes,
see [OSC](#osc-implementation)). The mappings follow the rule, not its place : deleting or
moving another rule never re-targets one, and deleting a rule drops its MIDI mappings (a
rule that turned it on or off then says **(gone)**). A rule changing itself or another
only changes what the next gesture does : nothing loops. The rules and their on / off
stay on this computer with the rest of the Body page.

The gesture vocabulary spans **hands** (pinch L/R, clap, cross), **hand shapes** (fist,
open, point, peace, thumb up / down, ok, horns, call, gun, each L and R : below), **pose** (hands-up,
lean L/R, crouch, jump, arms-cross, T-pose, single-hand raise L/R), **face** (mouth-pop,
brow-raise, wink L/R, smile, frown, brow-furrow, squint, cheek-puff, kiss, jaw / mouth
L/R, tongue-out, blink, head turn / nod / tilt), **holds** (a sustained pose that fires
once after the hold time: hands-up, pinch L/R, arms-wide, mouth-open), the
**silhouette zones** (`cover TL…BR`: your shadow covering one of the nine screen
regions past a threshold), and **presence** edges (body / hands / face **in / out**:
debounced enter-and-leave onsets, the installation trigger for someone walking into or
out of frame). A live **⚡ recognised** pill in the panel header names the last gesture
the tracker saw.

**Hand shape** reads each hand's fingers from the same 21 points (Hands on, no other
model). Per hand, `handLeft…` and `handRight…`, all 0..1 :

- **curl** of each finger (`…CurlThumb`, `…CurlIndex`, `…CurlMiddle`, `…CurlRing`,
  `…CurlPinky` : 0 straight, 1 curled), from the joints' angles, so it reads the same
  close to the camera or across the room;
- **pinch**, the thumb tip to each fingertip (`…PinchIndex`, `…PinchMiddle`,
  `…PinchRing`, `…PinchPinky` : 1 touching, 0 apart), measured in the hand's own palms;
- **angle**, the hand's roll as you see it (`…Angle` : 0.5 upright, 0 fingers pointing
  left, 1 pointing right). It stops at the two ends past a quarter turn, so turning the
  hand like a dial from left to right sweeps the whole range, and it holds its value
  while the fingers point at the camera;
- **facing**, which way the palm faces (`…Facing` : 1 toward the camera, 0.5 edge-on,
  0 the back of the hand);
- **span**, how big the hand looks (`…Span` : 0 across the room, 1 right at the lens),
  a stand-in for its distance to the camera.

The camera's shape is taken out first (on a 16:9 camera the raw points skew every
angle), and the points are smoothed a touch before the angles are read (through the
camera's jitter a still finger would read as curling); a fast hand is smoothed less.

The **hand shapes** are gestures for rules, per hand : **fist**, **open** (all five
out), **point** (the index), **peace** (index and middle), **thumb up**, **thumb down**,
**ok** (thumb and index tips touching, the other three out), **horns** (index and
pinky), **call** (thumb and pinky) and **gun** (thumb and index), each **L** and **R**
(the rule builder's "Hand shapes" group). A shape fires once when the hand makes it and
holds it an eighth of the hold time (0.15 s by default), then again only after the hand
has let it go : a held fist is one onset, not a stream. The sensitivity (the slider, or
a single-gesture rule's own) sets how straight or how curled the fingers must be. The
camera preview names the shape each hand holds now, under its wrist ("R fist").

Which hand is which : with two hands in view, the one on your left as the preview shows
it (so Mirror counts) is **L**, as before. A **lone hand now goes to its own side** : a
right hand alone is **R** wherever it is in the picture (MediaPipe's left / right,
checked against every frame that shows both hands), and keeps its side while it stays
in view. Before, a lone hand always read as L.

**Silhouette** is the shadow-theatre control: the pose segmentation mask is reduced to
a 3×3 coverage grid drawn over the camera preview, each cell lighting up as your shadow
fills it. Cover a region to fire its `cover …` rule, or bind a zone's continuous
coverage to a modulator: screen-space control that reads clearly to an audience.
The same mask is also a picture : the **Silhouette** source (listed with the live
inputs in the source picker) draws it as a **cutout** of the camera (background
removal, no green screen), a white **matte**, a colored **shadow**, or a **hole** in the
room, with a `trail` of fading echoes. It only reads the camera : its Inspector line
says whether the camera is live and offers the one click that turns it on. The
**Silhouette** effect draws the same looks on the people found in any picture (a film,
an NDI input), no camera needed (see [Video sources](#video-sources)).

**Motion** reads the camera's **motion field** (dense optical flow on a small copy of
each frame, no body model), so it follows anything that moves in front of the camera :
a hand, a crowd, a curtain, a dancer the models lose. Nine features : how much moves
(`flowEnergy`), which way (`flowX`, `flowY`), whether the motion **spreads out or closes
in** (`flowDivergence` : someone approaching the camera or opening their arms reads as
spreading, walking away or folding as closing), whether it **turns** (`flowCurl`),
whether everything moves **one way or in every direction** (`flowCoherence` : a sweep
against a dance), where it happens (`flowCenterX`, `flowCenterY`) and how much of the
frame moves (`flowArea`). Its gestures : **swipe** L / R / up / down (a coherent sweep, so
a dance doesn't fire them), **approach** and **withdraw**, **turn** clockwise and
counter-clockwise, and **stillness**, fired once when a room that was moving holds still.

**Movement qualities** read HOW the body moves (Pose on), after the effort descriptors
of dance movement analysis in their computable form (Camurri et al.; Larboulette &
Gibet) : **energy** (`moveEnergy`, the weight of the movement, held at its peak),
**expansion** (`moveExpansion`, how far the limbs reach from the body), **fluidity**
(`moveFluidity`, a shake, a tremor or a stop-go reads jerky, a sweep or a slow reach
smooth), **suddenness** (`moveSuddenness`, sustained against sudden), **directness**
(`moveDirectness`, circles and meanders against a straight reach) and **symmetry**
(`moveSymmetry`, left and right mirroring each other). Everything is measured in torso
lengths, so a dancer far from the camera reads like one close to it, and the camera's
own jitter is learned in the first moments and taken off, so a still body reads still.
Fluidity and directness hold their last value while the body is still. Gestures :
**impulse** (a burst out of calm) and **freeze** (a quick stop held still).

**Room** swaps the pose tracker for one made for a room rather than a webcam on a desk.
MediaPipe's pose follows one person, within about 4 m, who shows their face; the Room
tracker (RTMO-s, a one-stage multi-person pose model, run on the graphics card through
WebGPU, its own thread) finds **everyone** in the frame, near or far, from the back or the
side, small in a wide shot, and follows each one with a number from frame to frame. The
**main person** is the biggest in the frame, the nearest (with a little give, so two
people of about the same size don't trade places every frame) : every pose feature,
pose gesture and movement quality reads that person, exactly as they read MediaPipe's
one. The **Room** features count and place everyone : `peopleCount` (how many, a
person counting for 1/8, so eight fill it), `peopleSpread` (how far apart they stand
across the frame), `peopleX` (where the group stands, left to right), `nearestX` and
`nearestSize` (where the main person stands and how big they are : how close). Two
gestures in **Presence** : **person in** and **person out**, when the head count goes up
or down and holds for a moment. The preview draws every person, the main one in blue
with its number, the others in violet, and the header says how many and how long the
model takes (about 35 ms a frame on an RTX 4070, at most 10 frames a second, the people
eased between them : it is a real load for the graphics card, about 10 frames a second
off a picture already near its limit, so turn it on when the room needs it; the render keeps
its 60 fps). Hands, Face and Silhouette stay MediaPipe's, so they still want someone
close; Room on turns Pose on, and Room off goes back to MediaPipe's pose. The model is
Apache-2.0 and its runtime MIT (see `THIRD_PARTY_NOTICES.md`).

With **OSC out** on in the app, every body feature also streams as
`/opsia/body/<feature>` while the camera runs (the hand-shape ones too, such as
`/opsia/body/handRightPinchIndex`), beside the picture's `/opsia/vision/*`.

## Output & mapping (key `O`)

A full-page takeover (the engine keeps rendering underneath). Its sections, top to
bottom:

- **Composition size** : override the 16:9 base with a **custom composition** (e.g.
  **7680×2160** for a wide wall or a stack of projectors). The whole engine renders
  at that shape; the output window can then **span separate displays**, so several
  projectors show one continuous picture. The size lives on the machine, not in the
  session, so a show file stays resolution-independent. A new size rebuilds the engine;
  the films on the layers play on through it, where they were.
- **Render scale** : a quality multiplier (0.1–2×) on the composition size (½ lo-fi /
  ¾ / 1× / 1⅓× / 2×; the readout shows the real render resolution; rebuilds the engine).
  **Sharp enlargement** (off by default) : the projector window enlarges a frame rendered
  below its size through a cubic filter instead of a bilinear blend, so edges, grain and
  dust stay crisp on the projector. Only the enlargement changes, never the rendered
  frame or a recording; clamped, so a hard edge never rings. Per computer, like the
  render scale.
- **Mapping** : a live keystone editor (drag four corner handles over a mirror of
  the output) + alignment grid + reset. The warp belongs to the computer (its
  projector) and survives restarts; **save with session** makes it travel with the
  session too : saved into it, and used while a session that carries one is open
  (one keystone per piece or per venue). Edits made then are that session's. The
  computer's own warp is kept apart and comes back with a session that has none,
  with New, or when the option is turned off. The choice is this computer's : off,
  sessions neither save nor change its warp. Its edges are anti-aliased (a keystoned
  side no longer steps), and **feather** softens them into the black over up to 200
  projector pixels (with the warp on; off, or under the dome, the edges stay sharp). A Finalizer output shape with **post warp**
  on is measured on the projector after this warp (a circle stays round there).
  Recordings, NDI and Spout get the picture before the warp, so there the shape is
  pre-bent to come out right on the projector.
- **Fulldome** : render a square **domemaster** for a dome (see [Fulldome](#fulldome) below).
- **Right-click the Output button** (bottom bar) : **Watch the Output in a window**, a
  window on the screen the controls are on, showing what the projector gets (the
  domemaster on the dome), to tweak while watching it (an output already fullscreen or
  spanning the projectors stays where it is : a message says to close it first);
  **Close Output** while one is open; **Toggle Fulldome output ON** (or **OFF** while it is on :
  the same as key `F`); **Output page…**; **Output page in a window**.
- **The Output page in a window of its own** : right-click the Output button, **Output
  page in a window**, and the whole page opens in its own window, to keep beside the
  instrument or on another screen : the mapping, the dome viewer, the senders and
  the recorder stay in view and live while you play, even with the instrument
  minimized. Your keys still play the instrument from there (typing in its fields stays
  in them), except `Esc`, `Enter`, the arrows, `Delete` and `Backspace`, which stay in
  that window. **⇲ back into the app**
  puts it back over the instrument; closing the window closes the page. The page
  otherwise always opens in the app (`O`, the Output button); while it is in its window,
  `O` brings that window forward. The window comes back where you last left it. The
  [Body](#body--embodied-control-key-b), [Sequencer](#sequencer-key-q) and
  [Sonify](#sonify--image-to-sound-key-s) pages open in a window of their own the same
  way (right-click their buttons).
- **Fullscreen output** : pick a display; borderless-fullscreen or windowed. The
  output window shows the control window's exact pixels, streamed at the
  projector's own resolution and keystoned on its side. A tap of `Esc` on a
  fullscreen output that covers the control window closes it, so it can never strand
  you on a one-display computer. On any other output (a projector on another display,
  a span, a window) `Esc` hands focus back to the controls and the show goes on. An
  installation asks for a 1.5 s hold instead (below). For one second as it opens, a
  covering output says `Esc to close`. Minimize or hide the control window and the
  output goes on, films included : every film, Collage wall and Assemble edit keeps
  its own frame rate.
- **Record** : format + record / stop + screenshot → `Recorded/`, or any folder you
  pick with **location…** (remembered on this computer; ↺ goes back to `Recorded/`,
  the path opens the folder; if the chosen folder can't be reached, an unplugged
  drive, takes go to `Recorded/` and the section says so). Assemble exports follow
  the same folder. **The take keeps
  rolling when you leave the page** : a pulsing REC pill in the top bar shows the
  elapsed time and stops/saves it, so you can tweak parameters live mid-take.
  **Sound** : every format records the **Sonify** sound whenever Sonify plays during
  the take (switched on before or during it, off and on again : silence while it is
  off, in sync with the picture); a take during which Sonify never played is saved
  with no sound at all. The video encoder and the sound card warm up quietly a few
  seconds after launch (the sound card then stays awake, silent), so every take starts
  recording at once, even the first one and even after a long pause.
  - **DXV3 · Resolume** : Resolume's GPU codec, recorded in **real time** : the
    graphics card compresses each frame, the file is written as it goes, nothing to
    convert after. **Any size** (the 4096² dome master included; a bigger master is
    scaled to 4096), a **constant 30 or 60 fps** (a frame the engine was late for is
    written again, so the clip keeps time), the clean picture (before keystone).
    Plays smoothly in Resolume, with the Sonify sound as an uncompressed PCM track.
    Big files : ~1 Gbit/s at 4K 30 fps,
    ~1.7 Gbit/s for a 4096² dome : record to a fast SSD.
  - **Encoder formats** (MP4 H.264 / H.265, ProRes 422 HQ, FFV1, uncompressed, VP9) :
    captured as a high-bitrate hardware H.264 master, then ffmpeg delivers the
    format when you stop (MP4 H.264 is an instant remux). The hardware encoder
    takes **up to 3840×2160** : above that (the 4K dome master), they show greyed
    out and a take records DXV3 instead. The MIDI record button uses your chosen
    format the same way.
  - **"MKV · H.264 as captured"** (the former "Fast · no re-encode") is exactly
    what Chromium's hardware encoder wrote : H.264 in Matroska, variable frame rate,
    no seek index, Opus sound when Sonify played. Instant, but editors and Resolume
    prefer the MP4 (also instant, the same video remuxed).
- **Spout / Syphon** : share the output with another app on the same computer
  (Resolume, TouchDesigner, MadMapper, OBS…) through the graphics card. Spout on
  Windows, Syphon on macOS, both built in : nothing to install. Sends the clean
  picture (before keystone) at the full render size, every frame (4K : ~58 fps
  measured, ~3 ms of the frame). Syphon is built in CI but not yet tried with a Syphon
  client. The other way, another program's Spout / Syphon output plays in a layer :
  see [Spout / Syphon input](#spout--syphon-input).
- **Send** : **NDI** (built in, see [NDI](#ndi) below) and **HIVE** HEVC-over-TCP
  network output + port.
  - **HIVE out** follows HIVE's own connection rules: a receiver that hangs up is
    seen at once, even before its first keyframe, and one that waits more than 5 s
    for a keyframe is let go.
  - **At 16 receivers** (`OPSIA_HIVE_MAX_CLIENTS` to change it), the oldest one still
    waiting makes room, and a streaming one is never turned away for a newcomer.
  - **Keyframes:** joins ask the encoder for one at most twice a second, however many
    receivers arrive.
- **Flash safety** : a photosensitivity limiter on the very last stage of the
  chain, after the common flash-safety guidance (no more than three flashes a second).
  It measures brightness in linear light, plus saturated red, over regions of the
  frame, and counts each region's flashes over the last second : a region that strobes
  faster than that (Shutter, Superimposition, Frame-Weave, film blanks, feedback
  accidents) is held to a soft, gentle pulse until it stops, while cuts, motion and a
  steady image pass untouched (on a very bright scene it can soften film flutter too).
  One slider plus **off / mild / strong / max**; it ships **on** at **mild** (0.35),
  applies to the preview and every output, and its section starts collapsed. The DMX
  lights have the same limiter on every LED (see [Lights](#lights--dmx-fixtures-on-the-picture-key-t)),
  at this strength, and at its gentlest when this is off. Left at
  mild, it goes to **strong** (0.7) while the Fulldome output is on (a flash fills the
  whole view on a dome) and back to mild when the dome goes off; a level you set
  yourself, before or during, stays.
- **Lights** : DMX lights have their own page ([Lights](#lights--dmx-fixtures-on-the-picture-key-t),
  key `T`) : set up, played and sent from there (an Enttec DMX USB Pro, Art-Net, sACN,
  WLED). The **LIGHTS** button in this page's header opens it (lit while the lights
  send), and its **← back to Output** comes back here.
- **Installation mode** : a panel to run Opsia as a **kiosk**. Boot a chosen session
  **fullscreen on a chosen display** on launch (or from the command line:
  `--kiosk [--session=<file>] [--display=<n>]`), with its sound playing if Sonify (or
  its step sequence) was on when the session was saved (at boot and after every
  self-heal reload; opening a session by hand never starts the sound). **Enable on next
  restart** arms it (it takes effect at the next launch); **use current session**
  points it at the open session file. **Faster shader loading** is offered here too
  (the same setting as the performance tab's, recommended on your own show machines).
  - **Start with the computer** : after a reboot or a power cut it starts by itself, and
    again if it ever crashes (macOS : a LaunchAgent; Windows : a login item and a check
    every 5 minutes). Turning Installation mode off removes it. Only one copy runs.
  - **It looks after itself** : the screen never sleeps; a crashed, hung or frozen
    control window reloads (1, 2, 4… s apart; the whole app relaunches after 5
    failures in 10 minutes, or if WebGL or the GPU keeps failing); a GPU reset rebuilds
    the engine in about two seconds, in any mode (feedback trails start over); a crashed output
    reloads; the output reopens if it closes and follows its projector when displays
    change (found again by name if Windows renumbers it); a camera that drops out, or
    is not there yet when the computer starts (an iPhone by USB still charging),
    joins as soon as it appears; Sonify's sound comes back by itself after an audio device error; no
    dialog ever waits (no "restore the autosave?" after a power cut);
    the menu's reload / close / quit / dev-tools shortcuts are off, and the output stays
    above system notices.
  - **Exit** : hold `Esc` or `O` on the output for 1.5 s (a brushed key no longer ends
    it), or press `Ctrl/Cmd+Shift+O` anywhere. That returns to the operator UI; it does
    not disarm Installation mode. Neither is ever printed on the projector, where the
    audience would read it.
  - **Idle return** : when the Body tracker has seen nobody (no body, hands or face; with
    the Room tracker, no person) for the minutes set (half a minute to four hours), a
    chosen scene comes back (the first one when none is picked), or **the session as
    saved** (unsaved changes go to a recovery copy first), so the piece opens fresh for
    the next visitor; its scene auto-pilot keeps playing. The section shows how long
    nobody has been seen. It reads the tracker only while it runs (a camera started on
    the Body page) and **never starts the camera itself**. Saved with the session; off by
    default, so long durational drift stays possible. The `age` clock modulator can start
    again on each return.
  - **The log** : every crash, hang and recovery is written to `logs/palinopsia.log`
    in the app's data folder (`%APPDATA%\Palinopsia` on Windows, `~/Library/Application
    Support/Palinopsia` on macOS), with main-process errors (never an error box on
    screen) and every window's errors and warnings. It holds 2 MB plus one previous copy;
    a message repeated within a minute is counted, not repeated.
  - **On the machine** : turn on automatic login, turn off the lock screen, screen saver
    and automatic OS updates (Windows Update can also swap the graphics driver), and
    launch the app once by hand to accept every permission prompt (local network,
    camera, microphone, Documents) with the build that will run the show. If the show
    captures a screen or a window, grant that too : on a Mac it is never prompted for
    (see below), and it is read only at launch, so an installation that asks for it after
    boot gets a black picture until something restarts the app.
  - **On a Mac** : Palinopsia in **Applications** and `xattr -cr` run on it (or Open
    Anyway) BEFORE turning on Start with the computer (it refuses from the disk image).
    Screen capture needs Palinopsia switched on under System Settings → Privacy &
    Security → **Screen & System Audio Recording**, by hand, before the show.
    Automatic login needs FileVault off (System Settings → Users & Groups). Turn on a
    **Focus** mode so notifications stay quiet, set the display to never sleep on power
    adapter, turn off automatic macOS updates, and keep the Mac on its charger. The app
    keeps itself out of App Nap and keeps rendering while its fullscreen output covers
    its control window.
- A resource **HUD** (FPS and the display's refresh rate · CPU · RAM · VRAM · GPU). The
  render is locked to the refresh rate of the display the window is on, so that rate is
  the ceiling : `50 / 50 Hz` is every frame drawn, and reads nothing like `50 / 60 Hz`.

![Output and mapping](docs/images/interface-output.jpg)

*The keystone editor with its four corner handles over a live mirror of the
output, and the right column holding resolution, flash safety, display + record
controls; **LIGHTS** and **COMPLEX OUTPUT** open their own pages from the header. The
HUD runs along the bottom.*

### Output transform

Moves the **whole finished frame** as one picture on the flat output, after everything
(the Finalizer and its shape, the crossfade, the flash limiter) and before the keystone
warp : **offset x / y** (in frame widths and heights), **scale** (0 to 2, 1 = as is),
**rotate**, **spin** (keeps turning, degrees a second; changing it never makes the
frame jump, ↺ brings it back upright), **feather** (softens the frame's edges into the
black), **flip x / y**, and the **edge** : black, the frame repeated, or mirrored so the
tiles meet without a seam. The preview, the projector, NDI, Spout, recording and stills
all show it; the analyses (vision, depth, Sonify) keep reading the unmoved frame, so a
spinning output is not read as motion. Every slider takes a modulator or a Macro knob
(its M), and OSC (`/opsia/output/...`) and dataflou (`output/...`) reach them all. It is
saved with the session; a New session or an older file starts at identity. While the
fulldome is on, its own mapping moves the frame and these wait. One pass, skipped at
identity : 60 fps unmoved, 59 moved, 57 spinning with mirrored edges (1080p, RTX 4070).

**Slide and glide.** **slide** is the time a move takes to arrive (0 to 10 s, 0 = at once) :
offset, scale, rotate and spin then travel to a new value, whoever set it (the slider, a
modulator, a Macro knob, MIDI, OSC, a scene or a session), and **glide** is how they land :
0 slows softly into the mark, 1 springs past it and settles back. A rotation goes the
short way round; with a slide, ↺ brings the frame home along the way (the spin's turn
included). Both are modulatable and reach OSC (`/opsia/output/slide · glide`) and dataflou.
The [Transform](#effects) effect has the same pair for its zoom, pos and rotate.

### Fulldome

The **Fulldome** section of the Output page turns the output into a **domemaster** : a square,
equidistant fisheye with the zenith at the centre and the **front of the dome at the
bottom** (the fulldome standard, what a planetarium or the SAT Satosphère takes). The
engine keeps rendering the flat composition at its own size; one pass maps it into the
master at **2K or 4K**, and the master replaces the flat frame **everywhere** : the
preview, the projector window (letterboxed, never stretched), NDI, Spout / Syphon,
recordings and stills. Keystone warp is off in dome mode (a dome is mapped by its own media server).

- **Satosphère** (beside 2K / 4K) sets everything the SAT asks for in one click : an
  equidistant 210° master at **4096 × 4096**, the whole picture over the whole dome
  from a **square 2048² composition** (fill spreads the frame's width and height over
  the same diameter : a 16:9 composition drew every circle as an oval stretched front to
  back; **dome 2048²** and **dome 2880²** are also in the composition sizes),
  **NDI at 60 fps** (its guide : 4096 × 4096 at 60 fps, live over NDI), and Sonify's
  voices as objects for the venue's SpatGRIS (see [Space](#space--the-voices-in-the-room)).
  Dome on / off and NDI on / off stay yours. The square composition applies while the
  dome is on (pressed with it off : as soon as it goes on) and the previous size comes
  back when the dome goes off.
- **Where the dome goes** : a small block under those buttons says in plain words what is
  live and what is not. **NDI** (the way to a dome's media server) : live or not, the
  master's size, the rate really sent against the rate asked, a receiver or none, and the
  frames lost in the last second. **Fullscreen output** : **not needed for NDI** (it is
  for a dome projector plugged into this computer), and what it costs while both run.
  **Spout / Syphon** : to a dome viewer on this same computer, to check the master. When
  NDI is under its rate it says why (the picture itself is too heavy for the card,
  captures skipped, NDI late, or the slow path).
- **Aperture** 180–230° (210° default : the Satosphère's 210°, its rim 15° below the
  horizon). The Satosphère takes **4096×4096 max, live over NDI** on its 10 Gb network.
  The dome records in **DXV3** at full 4096² (see Record). The live master stops at 4K :
  an 8K master cost about 1.9 GB of video memory on its own and pushed the graphics
  driver into resets (blue screens) during dome shows.
- **Three ways to fit a 2D picture to a dome** :
  - **full dome** (the default) : the WHOLE Palinopsia frame over the WHOLE 210° :
    its centre at the zenith, its edges all around the rim. **fill** uses every pixel of
    the frame and leaves no black anywhere inside the dome (a square-to-disc projection
    curves the frame to the circle); **cover** spans the dome with the frame's height and
    crops its sides; **contain** keeps the whole frame inside with black around it.
    **scale** and **offset** move it on the master. With **fill**, offset moves the
    picture's centre while the whole dome stays covered and perfectly round (the picture
    gathers toward one side and spreads on the other); cover and contain slide the frame.
    Under fill, the shaders that frame things know the dome : **Context**'s depth
    darkens from just above the horizon to the rim and its void eats in from the rim,
    both round (a flat vignette darkened the walls into a square), **CRT Screen** drops
    its bezel ring, and a film left on its default fit **covers** the frame (any shader
    can ask : `uniform float DOME_FILL;`, the horizon's radius on the disc, else 0).
  - **panorama** : the picture wrapped around the room. **turns** (how many times it goes
    around; fewer = more horizontal stretch), **mirror seams** (alternate copies mirror so
    the repeats join), **top / bottom** (the elevations its edges reach : 90° is the
    zenith, −15° the rim of a 210° dome), and what fills the **zenith** above a lower top
    (fade / stretch / black). Where the picture's two edges meet behind the audience
    (turns that don't land it back on itself) they blend over 12° instead of cutting.
  - **screen** : the picture hung on the dome as a flat virtual screen, re-projected so it
    reads **undistorted from the centre** (a giant cinema screen) : **azimuth, elevation,
    width, roll**, with a dim wrapped **surround** so the dome is never black. The
    surround is the panorama, dimmed : while it is up, its **turns / top / bottom /
    zenith** appear under *behind the screen* and shape it.
- **Turning and falling the dome's way** (full dome, fill, automatic) : **Transform**'s
  rotate turns around the zenith (its zoom and position stay flat), and **Feedback
  Zoom**'s twist and zoom and the **Feedback** node's rotate and zoom work on the dome's
  disc around their own centre, so no frame corner swings into view and echoes nest as
  circles (edge on black : rings within rings). And down points out to the rim all
  around, up to the zenith, sideways around the dome : **Ash** and **Optical Rain** fall
  outward, **Erosion** washes outward, **Streak**, **Light Trails** and
  **Murmuration**'s wind turn with each point's place, **Sync Loss** rolls outward with
  ring-shaped tears, and **Tracking**'s band is a ring creeping up the walls.
  **Rain on Glass**'s drops slide outward, **Fur** grows out from a crown at the zenith,
  **Sand Plate** turns about the zenith (its tilt falls outward), **Relief**'s strokes melt
  outward, and **Drape**'s sheet stays square. At the
  front they read as they do flat, and flat output is unchanged.
- **Read through mipmaps, grain in the master's pixels** (any mapping) : where the
  mapping squeezes the frame (the full dome's four corner pinches, the panorama's zenith,
  many turns), fine patterns average out instead of shimmering into moiré; everywhere
  else it is as sharp as before. The **Finalizer's** film and digital grain is drawn
  after the mapping, in the master's own pixels (its size counts pixels of a 4096
  master), so it stays fine and round instead of blown up and oblong; its CRT and VHS
  noise stay in the picture, bent with it like their parasites. **Flash safety** left at
  mild goes to strong while the dome is on (see [Flash safety](#output--mapping-key-o)).
- **rotate**, a continuous **spin** (up to 360°/s either way, a full turn a second;
  changing it changes the speed from there on, the dome never jumps), **feather** (0
  by default : crisp edges, still anti-aliased; raised, it softens every edge : the
  screen's border, the panorama's top and bottom, a cropped or contained frame, and the
  rim), **flip**, and a
  **grid on output** : 10° rings, 30° spokes, the horizon in cyan, the front meridian in
  red, burned into the master for projector alignment. It is a setup aid : it starts off
  every time the app opens, turning the dome off puts it away (the rest of the dome
  setup is remembered), and a session never carries it (opening one leaves this
  computer's grid as it is; a save writes it off). (The Mapping section's grid and warp sit out while the dome is
  on, on the projector window too.)
- **Every mapping slider can be modulated** : rotate, spin, feather, turns, top, bottom,
  azimuth, elevation, width, roll, surround, scale, offset x / y each have an **M** (a
  modulator or a Macro knob; right-click clears), and while bound the slider turns the
  modulated color and follows the live value. A screen that drifts around the room, a
  panorama breathing between the horizon and the zenith, a full-dome frame that swells
  on the beat. Aperture and resolution are the venue's and stay put.
- **The dome viewer** : the live master back on a dome, **at its real size in meters**, with
  you in it.
  - **room** : **Satosphère 210°** (a sphere of 9.50 m radius, its center 2.56 m over the
    floor, the rim 0.10 m over it), the same sphere as a **180°** hemisphere (the rim at
    2.56 m, so a 210° master is cut there and the viewer says so), or a **free** dome : its
    radius, how high its center is, as open as the master. A meter grid lies on the floor
    (a red line marks the front).
  - **Where from** : **best seat** (the center of the sphere, the one point the master is
    made for), **center**, **back row**, **side** and **lying** (on your back), each at the
    eye's real height (**standing** 1.65 m, **seated** 1.20 m, **lying** 0.35 m, or any);
    **whole dome** shows the entire inside from below the opening, **outside** is a cutaway
    orbit (the near shell hidden so the far half reads the right way round, you drawn in it).
  - **Moving** : drag to look; wheel out widens the lens, then backs away (the wall it passes
    through hidden), wheel in comes back. Click the view, then **WASD** or the **arrows**
    walk, **Shift** runs, **F** switches **walk** (the eye kept at its height) and **fly**
    (forward goes where you look, **E** up, **Q** down), **R** is the best seat, **Esc** lets
    the keyboard go. The keys are the viewer's only while its frame is lit; nothing else is
    taken from the instrument. A **gamepad** works too (sticks to move and look, A runs, B
    best seat, Y walk / fly, the shoulders down / up). You stay inside the screen. Click or
    drag on the **floor plan** to stand there. Your place is this computer's : it never
    makes a session ask to be saved.
  - **Numbers** (**numbers + plan**) : where you are, the point you look at, the master's
    **pixels per degree** there as seen from your place (19.5 up and down from the center of
    a 4096 master at 210°; a sharp eye resolves about 60), how far the screen is, and how fast
    the picture **turns around you** : what the mapping's spin sets, and what the picture itself
    does, read off it ten times a second (nothing when there is no turn to follow).
  - **Judging** : the alignment **template**, **seam + zenith** (the seam behind the audience
    in magenta, the zenith in yellow), the **sweet spot** patch (off by default), **tilt**, and
    **approx wash** : an approximate look of a real screen, whose bright parts light its own blacks
    (off at 0; worked out as a matte sphere, with no projectors in it).
  - **master** shows the square domemaster, **equirect** the whole dome laid out flat (front in
    the middle, zenith at the top). All of this is preview only : nothing reaches the output.
  - **⤢ expand** puts the viewer over the whole page (**Esc** comes back), **⧉ window** in a
    window of its own, for a second screen.
  - **In the main preview** : with the dome on, **right-click the preview** and pick **Show as
    the 3D dome** (or press **Shift+V**) : the preview becomes the viewer, sized to it, with its
    seats and walk / fly at the top left, the floor plan at the top right and the first two
    numbers when the preview is large enough. Drag looks, the wheel zooms, a click then WASD
    walks. Clicking or dragging on the picture (Marbling, Relief, the brushes, Touch, Ripple…)
    and turning a 3D object (Model, Grid Mesh, Point Cloud) wait for the flat master : right-click
    again, **Show the flat master**. With the dome off the preview is the flat picture; the
    choice is this computer's, never the session's. One viewer at a time takes the master : while
    the Output page's viewer is in its own window, or the viewer's own window is open, the
    preview rests and says so (the Output page in the app covers the preview anyway).
  - It takes the full master straight from the graphics card (no readback), mipmapped, up to
    4096² at the display's rate, and takes fewer frames by itself the moment the show slows;
    hidden, covered or closed, it costs nothing.
- The dome mapping lives on the machine (the venue) **and** travels with the session (the
  piece), its grid excepted. The dome itself always starts **off** (a restart or a session load never switches
  it on) and its section starts collapsed. The section's **↺** puts every dome setting and
  the simulator back to their defaults, leaving the dome on or off as it is.

### NDI

The network video link, **built in** both ways, with sound in too : no plugin, no OBS, no
Spout-to-NDI bridge.

**NDI input** : a layer's source menu → **NDI Input…** lists every NDI source on the
network (and on this computer) : a camera, a phone running an NDI camera app, OBS, NDI
Tools, another Palinopsia. Pick one and it plays in the layer like a webcam (framing, FX,
blend), received at full quality and shown the right way up; **Switch input** in the
Inspector changes it. Several layers can show the same source (one receiver). A session
remembers the source by name and picks it up again when it appears on the network.
Listing never turns the camera on. Over Wi-Fi, prefer NDI HX sources (compressed); a
closed network with no internet is fine (NDI finds sources on the local network), and a
Discovery Server (below) reaches other subnets.

The layer always shows the **newest** frame : when Palinopsia renders slower than the
source, frames are skipped, never queued, so the picture cannot drift behind. The
Inspector shows what arrives : picture size, frames per second, and how far behind the
sender it is (when both clocks agree : the same computer, or synced clocks). Measured on
the Aero (on its integrated graphics, so a floor) : a 1080p source arrives ~45 ms behind
at the source's full rate; a 4096×4096 one ~110 ms behind with the app still at 53 fps. Sources that large are heavy for NDI's
own codec (about 15 fps on a laptop CPU) : send 1080p or 2K when motion matters.

**NDI audio in** : an [Audio Layer](#the-audio-layer) slot plays an NDI source's
sound (**NDI® source…** in its slot menu, from the same list) : a DAW's NDI audio
plug-in on another computer, NDI Tools, OBS. It plays in the layer's mix with its own
volume, pan and meter, a stereo pair or one channel of up to 16, and reaches Sonify's
output, the recordings, Space and the audio tab's **Audio Layer** input. It takes a few
seconds to connect, then holds a steady buffer of about 50 ms (its readout is in the
Inspector).

**NDI output** is
how a fulldome venue takes the picture (at the SAT, the artist's machine sends and the
mapping server driving the projectors receives). Turn it on in the **NDI** section of the
Output page; it stays on across restarts.

- It sends the **clean** picture (before keystone), or the **domemaster** when the dome
  is on : **4096×4096 at 60 fps** is the Satosphère's format, and on an RTX 4070 laptop it
  holds that rate into a receiver with the picture itself still at 60 (measured on a light
  scene and on Generate themes; a theme that fills the graphics card by itself runs, and
  is sent, at whatever it reaches). It keeps going when the Palinopsia window is
  **minimized or covered** (the render loop does not depend on the window being painted).
- **Name** (receivers see `MACHINE (name)`), **rate** (25 · 29.97 · 30 · 50 · 59.94 · 60,
  declared and paced), **size** (native, capped at 4096, or 4096 / 3840 / 2048 / 1920 /
  1280), **format** (UYVY, NDI's own 4:2:2, converted on the GPU : the default; or RGB).
- **Network** : a **Discovery Server**, the **network card** to send from, **extra IPs**
  for receivers on other subnets, and **groups**. These apply to Palinopsia's sender
  only (your machine's NDI settings are untouched) and take effect at once.
- The status line shows whether a receiver is connected, the size and the rate really sent
  against the rate asked. Under it, the last second : frames **captured**, **skipped** (not
  taken, the graphics card had not finished the earlier ones), **late** (taken, then
  dropped because NDI was still busy), **repeated**, and how long a picture takes to
  reach NDI. **ON AIR / PREVIEW** tally lights up when a receiver's switcher has you on
  program or preview; three seconds under the rate bring a warning with its reason.
- **It stays up** : with nothing new for half a second (a held frame, a stalled capture)
  the last frame is sent again, so a receiver does not take the source for dead. A sender
  that keeps failing is made again by itself, and so is one nobody is connected to when
  the computer wakes up or its network changes; a receiver still connected is never cut.
  Changing the rate, the size or the format never restarts the source.
- **The NDI runtime** : Palinopsia uses the machine's NDI (NDI Tools / Runtime / SDK),
  else the copy another creative app carries (TouchDesigner, Resolume, vMix…). The section names the one in use. NDI is
  tested on Windows; the macOS and Linux paths are written but untested.
- **A computer with no NDI at all** : the section offers **install NDI runtime**. One click
  downloads NDI's official runtime installer (about 10 MB on Windows, 5 MB on macOS,
  the link NDI's own SDK gives applications), checks it came from NDI over HTTPS with a
  valid signature, and opens it. You go through NDI's installer (and its licence);
  Palinopsia keeps looking meanwhile and goes live **by itself** as soon as the install
  finishes, no restart. On Linux (no installer exists) it points to the NDI SDK.
- **Palinopsia never ships the NDI runtime.** Vizrt's library is proprietary, and Ableton
  Link, which runs in the same process, is under the GPL from Ableton, who grants no
  exception for it. So NDI is always the user's own install on their own machine (see
  `THIRD_PARTY_NOTICES.md` and `LICENSE-EXCEPTIONS.md`).

How it is fast enough : whenever the preview canvas is exactly the picture to send (the
domemaster, or the flat picture with no keystone), the window only hands a picture of it,
still on the graphics card, to a worker (a fraction of a millisecond). The worker converts
it there with **WebGPU** (the same BT.709 numbers, within one level of the WebGL path),
reads it back and copies it on its own thread, and passes it straight to the sender in the
window's preload by **transfer**; NDI is called on yet another thread and reads the frame
in place. Four frames may be on the card and two waiting for NDI : past that a frame is
skipped, or the oldest dropped, and counted. Spout / Syphon of the same picture goes
the same way (beside NDI at 4096², every other frame). With a keystone, or on a computer with no
WebGPU, the frame is read back through WebGL as before, and the section says **slow path** :
at 4096² that read alone takes the window about 60 ms a frame. Moving a 4K frame to any
other process costs 30–90 ms in Electron, which is why the sender is not a separate process.

NDI® is a registered trademark of Vizrt NDI AB.

**If the GPU driver resets** (a Windows TDR : heavy sessions across two displays
can provoke one), the picture no longer dies for good: both the main window and
the output window listen for WebGL context loss and rebuild their compositor when
the context comes back, with a forced rebuild after 6 s as a fallback. You lose
what was in the feedback and Context history buffers; you do not lose the session
or need to restart.

## Complex Output : several screens (`Shift+O`)

Projection mapping over several projectors : as many **screens** as you need, each with
**slices** of the picture bent, cut and blended onto what it lights. It opens in a window of its
own, from **COMPLEX OUTPUT** in the Output page's header, `Shift+O` or `Ctrl+K`. With nothing set
up, the Output (one projector, its keystone, the dome) works exactly as before; the two can run
together.

The header reads as a path : the picture, **1 Screens**, **2 Map**, how many screens are on. Nothing
opens until **LIVE**.

**1 Screens**
- Every display is listed with its size and rate; **identify** puts a big number on each for three
  seconds. **+ a screen here** makes a screen at that display's own size; **+ window** one in a plain
  window, to try without a projector; **split** makes several side by side, each with its share of
  the picture, overlapping by the percent you give and already blended.
- A screen has a name, a size, on / off, a **test card** (its frame to the last pixel, a grid,
  circles, gray steps, its slices numbered in their colors), brightness, contrast, gamma and red,
  green, blue.
- The display the controls are on is never covered without asking : its screen waits until **cover
  the controls' display** (`Esc` on it closes it again). On any other, `Esc` gives the keyboard
  back to the controls.
- A display unplugged closes its screen; plugged back, the screen opens there again (found by its
  id, else by its name and size). A window comes back where it was.

**2 Map** : the **input** (what each slice takes) and the **output** (where it goes on that screen)
side by side; a slice has the same number and color on both.
- **Takes from** the picture as the output shows it (the domemaster in dome mode), the **flat
  picture** even then, or **one layer alone** (after its own effects, with its opacity, mute and mask,
  before the Master FX), so several surfaces can each have their own layer.
- **Input** : a rectangle, or four free corners (`Alt` frees one); flips, quarter turns, exact pixels.
- **Warp** : **corners** (true perspective), **grid** (straight lines), **curved** (smooth
  curves through the points), **bezier** (patches with handles; `Alt` moves a handle alone).
  Columns and rows are added and taken away without losing the shape; **reset warp**,
  **straighten**, **copy** and **paste warp**, **fill the screen**, **as the input**, **keep its
  shape**.
- **Polygons** : ready-made or drawn point by point (**draw**), each point pinned on both sides;
  a double click on the line adds one, `Del` takes the picked ones away.
- **Masks** on a slice or on the whole screen : **hide** or **show** what is inside, hard or soft
  (in screen pixels), straight or rounded. A slice's masks follow its warp.
- **Soft edges** : a width per side, **power**, the projector's **gamma**, **luminance** (the middle
  of the seam) and **black level** (raises the black outside the seam to meet the two blacks adding
  up inside it). **From the overlaps** / **blend the seams** set the widths from what the slices
  share.
- Opacity, color, solo, on / off, lock, order, duplicate (`Ctrl+D`), move to another screen.
- **Hands** : drag a slice or its points (`Shift` locks an axis, `Ctrl` drops the snap), **transform**
  puts a box around it (scale, turn), a drag on nothing picks several points, arrows move by 1 pixel
  (`Shift` 10, `Alt` 0.1), the wheel zooms, `Space` or the middle button pans.

**Problems**, along the bottom, lists what is wrong, worst first (a screen going nowhere, a display
missing or used twice, a size that does not match, a slice off its screen, folded, hidden or empty,
the same strip on two screens with no soft edge); a click goes there.

**Kept** on this computer, like the keystone, with named **presets**, **export** and **import** as a
file. **with session** saves it in the session too (and lets sessions bring theirs, whose edits then
stay in them). Every edit is one undo step. **file ▾ → Import an AdvancedOutput.xml…** reads the
screens, sizes, slices and warps of such a file (the format is not documented : check the warped
slices after; polygons and masks are left out and counted). In an **installation** left LIVE, the
screens open at boot instead of the single output.

**Played** : a screen's brightness and on / off, a slice's opacity and on / off take a modulator, a
Macro knob, MIDI / OSC Learn and `/opsia/complex/...`. Black and Flash safety rule every screen,
also the slices that take one layer.

**How it draws** : each screen is a window of the same process as the engine, with a canvas that
reads the engine's GPU to GPU : no pixel goes through the processor or to another process.
Measured on an RTX 4070 laptop : 60 fps in the engine and in every window, with one, two or three
screens at 1080p and at 4K, from a 1080p or a 4K picture, the control window in front or minimized,
for 0.1 to 0.4 ms of the frame (screens in windows on one monitor; real projectors are yours to
try). Not yet : a sender (NDI, Spout, Syphon) per screen, a 3D view of the room, chases across the
slices.

## Lights : DMX fixtures on the picture (key `T`)

The **Lights** page (`T`, the **LIGHTS** button in the Output page's header, `Ctrl+K` → Lights) brings
DMX lights into Palinopsia : LED bars, spots, rings and LED matrices, each placed on the picture
it takes its light from, with or without the video in them, tuned to the physical light,
with shows, cues of their own and a lighting console.

**A few lights on an Enttec DMX USB Pro, from nothing.** With nothing selected, the right
of the page is the **Set up** guide, five steps that tick as they are done :
1. **Plug in the interface** : the Pro on a USB port (**+ my Enttec USB Pro**), then one
   DMX cable from it to the first light's DMX IN, another from that light's DMX OUT to the
   next, and so on : a chain. Every light hears everything and takes its own channels
   from its address. The top of the page says in words whether the Pro is found (it is
   looked for every two seconds, nothing to choose).
2. **Add your lights** : the **kind** of light (how many channels, what each does : its
   manual or its menu names its mode), **how many**, **add them** : they land in a row
   across the picture, addressed one after the other.
3. **Give each light its address** : the list shows the address to set on each light
   itself (its menu, or its DIP switches, drawn up where filled). Two lights sharing
   channels, or one past 512 : it says so, **fix** readdresses them in order.
4. **Check them** : **test** sweeps a line through the room; each light should go red,
   green, blue, then white, from left to right (a wrong color : its kind is another one;
   dark : its address).
5. **Play** : pick a show, or drag a light on the map : it takes the picture's colors
   from where it sits.

Click an empty part of the map to come back to the guide at any time.

**The 90-LED bars of 30 zones** (the 1 m RGB pixel bars whose menu offers 3 / 5 / 8 / 90 /
94 channels) are in the **kind** list, mode by mode : set the same mode on the bar's own
menu. **30-zone RGB bar : 90 channels** is the one to take : every zone its own color
from the picture, 90 channels a bar (two bars : addresses 1 and 91; five fit on one
Enttec). **94 channels** is the same with the bar's strobe, pattern, speed and background
after the zones, held at 0 so the zones play. **Bar as one light : 5 channels** (dimmer,
strobe, red, green, blue) and **8 channels** (dimmer, red, green, blue, strobe, pattern,
speed, background) make the whole bar one color; its 3-channel mode is **RGB light, 3
channels**. The channel orders are those of this family of bars as their makers publish
them : the **test** tells in a minute whether yours agrees.

**Ask the lights (RDM)** (under the guide) : lights that speak RDM answer back over the
DMX cable, through the Enttec DMX USB Pro. **ask the lights on the line** finds every one
(a few seconds) and lists each with its name, its **mode** (how many channels it takes)
and its **address**. From there : **blink** makes one flash to find it in the room (it
stops when the page closes), the mode menu changes its mode (set the 30-zone bars to
90CH), the address box sets its address, **address in a row** gives them addresses one
after the other from 1 in the list's order (the arrows arrange it), **put on the map**
adds them as lights at their own addresses, each of the kind its mode suggests (90 or 94
channels : the 30-zone bar; 3, 4, 5 or 8 : the matching kinds; anything else holds its
channels at 0 until you pick its kind). Lights that do not speak RDM do not answer : set
those on their own menu.

**Setups** (top of the left column) : a light setup is the whole page : the lights and
where they are, the outputs, the groups, and what they show (looks, cues, masters). Give
it a name and **save**; click one in the list to switch to it. The picture and the rest of
the project stay as they are : one project's visuals, another room's lights. The setup
you leave is kept under its own name first (or as "before <the new one>"), so nothing is
lost. **save to a file…** and **open a file…** carry one to another computer (a
`.opsialights` file).

- **Lights** (the list, left) : **+ bar** (an LED strip : a row of pixels along a line), **+ spot** (one
  light : a small RGB spot, a PAR, a wash), **+ ring** (pixels around a circle),
  **+ matrix** (a grid of pixels over a rectangle). Each is drawn on the **map** over the
  picture : drag it and it takes its pixels from another part of the image, drag the
  ends of a bar or the corners of a matrix to reshape it (Shift keeps a bar's end level
  or upright), the arrows nudge it (Shift : farther), Delete removes it, Ctrl+D
  duplicates it. **Double-click a bar to bend it there** (a strip following the
  architecture : its LEDs stay evenly spaced along the bends), drag a bend to move it,
  double-click it to take it away. A ring : drag it by its circle, its handle sets the
  radius and where its first LED is. Each pixel shows, live, the color it sends, and a
  dot marks each light's first LED (where the wire comes in).
  - **Picking several** : **Shift or Ctrl + click** (on the map or in the list), or drag
    a **rubber band** around them on an empty part of the map (Shift or Ctrl : added to
    the picked ones). Drag one and they all move, the arrows and Delete act on all of
    them, and a look, a tuning, a profile or a show goes to all of them (the inspector
    then says how many). **Place** (in that inspector) : all **in a row** or **in a
    column**, **spread across** or **down** evenly between the two outermost, **mirror**
    left to right or top to bottom (a bar's first LED goes to the other side, as a
    mirrored rig is wired).
  - **A row of** N (one light's inspector) : it and its copies spread evenly across the
    picture (or down), addressed one after the other and picked, ready to be a group.
  - **Under the lights** : the picture the selected one reads (its layer, or the master),
    the master always, only the room (a grid), or a **photo** of the room (or a plan of
    the stage : **photo…**, kept on this computer) to place each light where it really
    is, with the picture over it at the opacity you set.
  - **test** : a line sweeps the room, red, then green, blue and white : every light shows
    whether it is where the map says and whether its colors come in the right order. It
    ignores the masters and Black.
  - **patch** (beside **map**) : every universe in use, 512 channels each, every light in
    its color. Click one to select it, drag it to another channel to readdress it;
    channels two lights share are red and counted. **address in order** readdresses every
    light of an output one after the other from channel 1 (one that would cross into the
    next universe starts it; a long pixel bar flows over, as pixel controllers expect).
- **Groups** : lights that play together. Pick some, **+ group** (or **make a group** in
  the inspector); click a group to pick its lights again, double-click to rename it,
  **set** to make it the lights picked now. Each group has a **fader** that dims its
  lights together after their own level (a light in two groups gets both) : in its row
  (with an **M** for a modulator or a Macro knob), as a knob on the **console** (MIDI
  Learn), in OSC (`/opsia/lights/group/<n or name>`). The groups are this computer's,
  their faders the session's (and the cues keep them).
- **The inspector** (click a light) :
  - **Light** : its name, its shape (bar, ring, spot, matrix), LEDs (a bar's bends,
    **straighten**; a ring **clockwise** or not), reversed, a matrix's columns × rows and its **wiring** : the
    corner its **first LED** is in, **rows** or **columns**, **zigzag** or not (the 16
    ways a panel is wired, its path drawn small), its **area** (how wide a patch each
    pixel reads), **a row of** N, and
    **hold to identify** (it goes full white, to find it in the room).
  - **Patch** : its **output**, **universe** (network outputs) and **address** (with the
    **DIP** switches that set it, 1 to 9, for a light that has them), and its
    **kind** : a profile that gives its channels in the right order and holds
    the ones it does not use where they do nothing. Built in : pixel strips (RGB, GRB,
    GRBW), LED bars with their own dimmer and strobe before RGB or RGBW pixels, RGB and
    RGBW lights, dimmer + RGB (+ strobe, + white), RGBWA + UV, a 16-bit dimmer + RGBW,
    dimmer + CMY, a plain dimmer (8 or 16 bits), an RGB panel, and the 30-zone RGB bars
    in four of their modes (above). For a real light,
    **import a fixture file** : find it on the Open Fixture Library
    (open-fixture-library.org), Download, OFL JSON, and import it : every mode of the
    light becomes a profile (pick the one the light is set to). Its intensity becomes the
    dimmer (in 16 bits with its fine channel), its colors the color, a shutter or strobe
    is held where it is open, pan and tilt at their middle (or their default), and the
    rest (wheels, gobos, programs) at their default or where they do nothing; a pixel
    bar's own channels go before its pixels. The imported profiles stay on this
    computer. Under it, **each channel numbered from the address** with what it
    carries. Or **its own channels** per pixel (and, for a bar or a matrix, **before**
    the pixels : a dimmer there is the whole bar's, its brightest pixel, and the pixels
    go out relative to it) : RGB, GRB, BRG, BGR, RGBW, GRBW, DRGB, D16RGB, RGBD, DRGBW,
    D16RGBW, DRGBS, RGBWA, RGBWAU, W, L, L16, DCMY, or your own : `R G B W A U`, `C M Y`
    (a subtractive mix), `L` (one channel of white : the luminance), `D` (a dimmer),
    `S` (strobe, sent off), `X` (unused), a letter followed by `16` for two channels in
    16 bits (`D16` : the dimmer and its fine channel), or a number for a channel held at
    that value. **With a dimmer, the dimmer takes the light's level and the color goes
    out at full strength** : the fades stay smooth down low (in 16 bits with `D16`, 65,536
    steps instead of 256) and a dim color stays its color instead of drifting as its
    channels run out of steps. New lights are addressed after the ones already there
    (a long pixel bar's spill into the next universe counted). A pixel never straddles
    two universes (170 RGB pixels to a universe, as pixel controllers expect); past an
    Enttec's 512 channels the rest is not sent and the patch says so. On a WLED output a
    light always goes out as red, green and blue, three channels an LED (its head and
    tail are not sent) : the patch and the next free address count it so. A white-only
    light (`W`, `D W`) shows the color's brightness.
  - **Look** : **picture** (the master where it sits), **layer** (L1 to L4, that
    layer's own picture), **color**, **gradient** (2 to 5 colors running across the
    room at an angle, a scale, an offset and a drift, or **along** each light; **from
    the picture** takes the picture's main colors, left to right as they sit in it) or
    **off**. A light reading the picture **reads** its patch as the **average** (calm,
    but a busy picture can go beige), **vivid** (its most colorful part : the lights
    keep the picture's colors) or **bright** (its brightest part); an **effect** over it
    (**chase** : a band running across the room,
    **wave**, **pulse**, **sparkle**, **sound** : as bright as the sound is loud (all of
    it, or its **lows**, **mids** or **highs** : the floor spots on the kick, the bars on
    the cymbals), **beat** : a flash on the beat, **presence** : lit near the people the
    Body page tracks, dim away from them (**near** : how near; the Room tracker's
    everyone, or the one pose)), and its **level**. **to all** gives every light this
    look. Effects never change more than three times a second, at any rate and speed.
    And **whatever feeds a light** (the picture, a layer that strobes, an effect, a cue,
    a modulator on its level), **it never flashes more than three times a second** :
    every LED goes through the same limiter as the picture's Flash safety, last, on what
    is sent. A light flashing faster is held to a gentle pulse until it stops, slower
    changes pass untouched. It holds sooner with Flash safety's strength, and it stays
    on (at its gentlest) when Flash safety is off : the lights fill the room.
    **travels** : an effect goes **through the room** (by where each pixel is, at a
    **direction**) or **light by light**, as a lighting console spreads a phase over a
    group : **left to right**, **from the center**, **at random** or **odd and even**
    (the lights with the same order make one set, each light a step : a chase hops from
    light to light, a pulse ripples, a sparkle twinkles whole lights, a beat becomes a
    step chase, one light a beat). **wings** (2 to 4) fold the order into mirrored parts
    (2 : from both ends to the middle). **fan** spreads a hue across the room or along
    the order, from one end to the other (a positive fan climbs toward yellow, as the
    hue slider does).
    The **digital** effects (second group of the menu) make the lights a small computer
    of their own : **afterimage** (when the picture changes, the light flares the
    complement of what was there, fading over **lasts**), **echo** (the source as it was
    up to eight seconds ago), **sample and hold** (each pixel freezes the color it saw
    and looks again now and then), **eight colors** (one bit a channel : red, green and
    blue each fully on or off), **glitch** (blocks of pure primaries, negatives and
    pieces read from the wrong place breaking in), **tape head** (the light reads the
    picture at a place that slides across it : a still picture moves through the room),
    **automaton** (a cellular automaton across the room, its past trailing behind it;
    **rule** : 30 chaos, 90 triangles, 110 gliders, 150, 184, 22, 73, 45; light by light,
    each light is a cell), **game of life** (on a grid over the room, reseeding itself
    when it settles), **fireflies** (each pixel blinks at its own tempo, they fall into
    step and drift apart again), **clouds** (a slow noise field) and **binary count**
    (the lights count the beats in binary). The ⓘ beside the menu says what the one
    chosen does.
  - **Tuning** : brightness, contrast, gamma (LEDs are linear : 2 or so looks like the
    screen), saturation, hue, warmth (a white balance), a black floor, and a smoothing
    that calms a busy picture's flicker. Kept **on this computer** (it belongs to the
    light) or **with the look** (it travels with the session and the cues) : Settings.
  - Every slider with an **M** takes a modulator or a Macro knob (the look's colors and
    gradient, the effect, the level, the tuning, the masters).
- **Outputs** : **Enttec USB** (an Enttec DMX USB Pro or compatible, plugged in : one
  universe each; with several, `#` picks which), **Art-Net**, **sACN** (E1.31 :
  unicast to an IP, or multicast to each universe's group when left empty) and **WLED**
  (170 LEDs a universe). The Pro is found by itself, and comes back by itself when it is
  unplugged and plugged in again or the computer wakes up (every two seconds; **scan**
  looks at once). The lights and outputs are this computer's patch : they stay when you
  open another session (a **setup**, above, carries them to another computer or another
  room). The old Output page's light grid comes over once, as a matrix on its own output. **find** (Art-Net, sACN, WLED) asks the network who is there (an
  ArtPoll for Art-Net nodes, most sACN nodes answer it too; mDNS for WLED) : pick one
  instead of typing its address. Each output has a **delay** (0 to 1000 ms) : the lights
  answer at once and a projector shows the picture two or three frames late, so about
  40 ms keeps them together (0 for lights alone). An Art-Net output can **sync** : an ArtSync after
  each frame, so the nodes that know it show all their universes at the same moment.
- **Shows** : a look for every light at once, fading in, each with a swatch of what it
  looks like. **Classic** : Follow the picture (its button : **The picture**), Each its
  layer, Picture colors (the picture's own colors as a gradient across the room), Warm white, Sunset, Ocean, Fire,
  Rainbow drift, White chase, Picture chase, On the beat, Sound reactive, Breathing,
  Night sparkle, Dark. **Digital** : Afterimage, Echo, Sample and hold, Eight colors,
  Glitch, Tape head, Rule 30, Triangles, Game of Life, Fireflies, Cloud field, Binary
  count. They fit any room : their patterns run across the space, so each light takes
  its part from where it stands. A show is a whole look : it clears the order, the wings
  and the fan the last one set.
- **Light cues** : looks for the lights apart from Palinopsia's scenes, played as a cue
  list. **+ save** keeps what they show now (the looks, the masters, the group faders);
  click a cue to bring it (over its fade), **GO** for the next (after the last : the
  first), **◀ back** for the one before, double-click to rename. **⚙** on a cue : its own
  **fade** (empty : the console's **CUE FADE**), **then** a follow time (while the cues
  **follow** on, the next one goes that long after this one is in; 0 : it waits for
  GO) and **with** a Palinopsia scene (recalling that scene brings this cue : the picture
  and its lights together). The cue in now shows its progress. Saved with the session;
  the [Seq page](#sequencer-key-q) has them as a lane. GO, back and follow take MIDI
  Learn, and OSC (`/opsia/lights/go`, `back`, `cues`).
- **A group's grade** : click a group (its lights are picked) and the inspector opens
  **Group · its name** : its fader, and a grade over each of its lights' own tuning
  (**brightness**, **contrast** and **saturation** multiply, **hue** and **warmth** add).
  Every slider there has an **M** : a modulator or a Macro knob moves the whole group
  together. Saved with the session and the cues.
- **What takes modulation** : every slider with an **M** : a light's level, color,
  gradient (offset, angle, scale, drift), effect (rate, depth, width, direction, fan),
  its **area** and its whole **tuning** (brightness, contrast, gamma, saturation, hue,
  warmth, black, smooth); a group's fader and grade; the masters.
- **The console** (along the bottom) : **MASTER** (the grand master), **SPEED** (every
  effect's and gradient's clock), **BRIGHT**, **SATURATION** and **CONTRAST** (a grade on
  every light : 100% as it is, up to 200%; saturation 0 is white light), **CUE FADE**,
  **BLACK TIME** and **BLACK** (every light down over the black time, and back), then a
  knob for each group's fader. At the right, the master, the speed and the three grades
  again as sliders with an **M**, for a modulator or a Macro knob. Each knob and the
  Black button take **MIDI Learn**. The top bar's **■ Black** takes the lights down with
  the whole show.
- **Sending / not sending** (top of the page) : off, nothing is sent, and the page still
  shows what they would do. A light that stops being fed (sending off, its output off or
  removed, the app quitting) gets **one last dark frame** : an Enttec repeats the last
  frame it got for ever, so without it the room would stay lit in its last look. **← back
  to Output** closes the page onto the Output page, where the **LIGHTS** button is. The
  looks, the cues, the masters and the group faders are part of **undo** (Ctrl+Z after
  "to all", a show, a deleted cue or New). The frame rate (10 to 44 a second, 40 by
  default) is in Settings.
- **OSC** : `/opsia/lights/master`, `speed`, `fade`, `blacktime`, `brightness`,
  `saturation`, `contrast` (0..1), `black`, `on` and `cues` (a value, or none to turn it
  over), `scene` (a cue by its number or name), `save` (a new cue of what shows now),
  `go`, `back`, `show` (a show's name),
  `group/<its number or name>` (its fader). See the
  [OSC reference](docs/opsia-osc-reference.html).

## Sonify : image to sound (key `S`)

The instrument's sound half : the image itself synthesizes audio, in real time,
inside the app (an AudioWorklet engine : no external software). A full-page
takeover: the live composite mirrored large with the **probes drawn on it** : because the probe is the instrument, plus the twelve voices' strips and a master bus. Every parameter explains itself on hover.

**In a window of its own.** Right-click the **Sonify** button, **Sonify in a window** : the
whole page opens in its own window (titled *Palinopsia · Sonify*), to play the sound on
one screen beside the picture on another. The same rules as the
[Output page's window](#output--mapping-key-o) : every control, probe and meter is live
there (and keeps moving while a page like World is open over the instrument), `M` there
switches its Voices / Mixer view, `S` brings the window forward instead of closing it,
your other keys still play the instrument, **⇲** puts the page back over the instrument
and closing the window closes the page (the sound plays on, as when the page closes in
the app). It is never remembered : the next time, Sonify opens in the app.

**The twelve voices** (each one lineage of the sonification literature), shown in
**five families**, each a box that holds its voices, its left edge in the family's color
and its head bigger than the cards inside (click the head : the box folds to it and the
voices keep playing; the head says which of them are on), the color on the mixer strip
and the sequencer's column too :
**spectrum** (blue : Spectra, Filter : the frame as frequencies), **wave** (red :
Orbit, Raster, Transmission : the pixels are the sound itself), **hits** (amber :
Flow, Events, Signal : what moves or stands out fires sounds), **notes** (violet :
Chord, Synth : instruments in the key) and **films** (earth : Collage, Assemblage : the
films' own sound), then the **tail** (Reverb / Delay). The mixer, the effects
sequencer and Space list the voices in the same order.

| Voice | Mapping | Register |
|---|---|---|
| **Spectra** | The frame as a spectrogram : a column of 96 partials reads the image under a scan line : vertical position → pitch, brightness → loudness. The line **sweeps** (tempo-syncable, one sweep per bar) or **holds** (drag it), along a **reading path** : horizontal · vertical · radial (a rotating ray) · **spiral**, with an optional **breathe** that slows the sweep at the edges and rushes the middle. | ANS · Metasynth · vOICe · Aural Mirror : shimmering masses; the musical one |
| **Filter** | Sonify **without synthesizing** : 48 band-pass filters whose gains come from the image under the (sweepable) line : **noise**, **live line-in** (it opens the input only from its **line-in** button, or at an installation's boot : a session, a scene, a preset or an undo never opens the microphone, and one saved on waits for a click, its button ringed dim until then) or the **AU** ([Audio Layer](#the-audio-layer) : its slots mixed to mono before its own volume and mute, so a muted layer can be heard only through the filters; no microphone) played *through* the frame. Same **reading path** + **breathe** as Spectra. Wide resonance = wind, narrow = flute; band centres can snap to the scale (a resonant harmonic wash) over their own octave range. **loop** replays one frozen stretch of the noise : a few hundred milliseconds flutters, a few milliseconds buzzes (0 = free noise). | Metasynth's Filter room · Pelletier's wind |
| **Orbit** | The frame as a **waveform** : an orbit (circle or Lissajous) reads pixels at audio rate : the image *is* the oscillator, so the visuals mutate the timbre live. Drag the centre and radius on the mirror; pitch is a note or free Hz. | wave terrain · Oramics : alive, analog-adjacent |
| **Raster** | Audification : a draggable **probe rect** read row-major as raw samples : the rect's contents *are* the waveform (edges buzz, gradients hum, datamosh blocks tick). One full scan = the period, so pitch is a note or free Hz; **smooth** 0 is the hard aliased register. | Ikeda · Yeo/Berger raster scanning : harsh, digital |
| **Transmission** | The SSTV register : the image scanned line-by-line as a **monophonic FM voice** (black 1500 Hz → white 2300 Hz) with the 1200 Hz **sync tick** as a metronome. Line rate free or synced (one line per 16th). The melody *is* the image rows. | slow-scan TV : narrative, decodable |
| **Flow** | Whatever **moves** sings : each moving region fires a grain : position → pan, motion energy → loudness, height → pitch. Onsets are dithered across the frame interval so 30 Hz control never quantizes audibly. A **color** amount steers each grain's **timbre** from the color it sits on : saturation brightens (vivid = edgier), hue tints (warm hues → a rounder sub-octave body, cool → an octave-up shimmer). | Pelletier's flow fields · Aural Mirror's granular : Gestalt grain clouds |
| **Events** | Edges and motion are **struck as discrete notes** : a salience field (**spatial** Sobel edges : fires on a still · **motion** frame-difference · **blend** : a moving edge dominates) picks one peak per region and plucks the strongest as scale-quantized notes : pitch from height, velocity from strength, pan from position, and **highs decaying sooner** (a struck-string touch). sine / triangle / saw / square. | after Remo DeVico's *Aural Mirror* : articulation, rhythm |
| **Signal** | **Read heads walk the picture on a clock**, and every cell they cross that is brighter than a threshold fires one **micro-grain** : the picture IS the pattern, nothing here is a stored rhythm. One to four heads each read their own band of the bar; **spread** pulls their sweeps to 12, 10 and 7 sixteenths of each other so they drift out of step and back, a polymeter taken from the image. Nine grains : **pip** and **ping** (windowed tones), **damped** (a struck sine), **noise**, **click**, **fm**, **square**, **tri**, **pink**, from a 0.2 ms tick to a 500 ms ring. Onsets land on their exact sample rather than on the audio block, so a fast grid stays a grid. Pitch from the place along the bar, **snap** from free frequency to the scale (its middle is microtonal); **path** horizontal / vertical / radial / spiral, as Spectra; rate free or locked to the beat clock both Sonify sequencers share. Each read takes the brightest point of its cell, so thin marks fire too. Point it at a **Lowercase** layer and its marks play themselves. **PLAY → picture play** hands the grains to the picture's **moving things** instead, found and tracked as the Synth finds them : where a thing is gives its pitch (**pitch** height, keys or radial, on the scale; snap lets it off), and a **picture** patchbay of eight rows shapes every hit from what the thing is (speed, size, brightness, hue, texture, x, y, age, the whole picture's motion…) : its **velocity**, **decay**, **tone**, **fm**, **wave** (steps through the nine from the one picked), **rate**, **pan** and **chance**. **strike** : each thing ticks grains on the clock while it moves, from when it appears, its rate row running it from a quarter to four times the clock (a power of two, so a synced clock keeps its grid), its chance row thinning it. **tie** : one held grain a thing (the pip and the ping wait at their peak, the others at full), struck again at each new scale note it crosses, let go over the decay when it stops, its pitch, level, pan, tone and fm following it. Sense, PICTURE and every row's depth take a modulator (their **M**) and a MIDI knob or an OSC fader (MIDI Learn), as the Synth's do. Signal still sounds like Signal; the read heads stay a click away. | after the author's *Signal* instrument for Move : microsound, data sonification, test-equipment pings |
| **Chord** | A **scale-tuned chord bank** : a few oscillators (**voices** : 2–16 notes spread over the range; a modulation target too, the chord re-spreading at each new count), one per horizontal **band** of the frame, each note's loudness following that band's brightness : slewed with a **swell** / **fade** so it sustains into a chord that breathes with the image. Unlike Flow it **sings on a still frame**. Low notes = bottom of frame, high = top; **waves** sends a travelling level across the notes (free or tempo-locked) so a held chord keeps moving, **tone** brightens, **spread** fans the bank in stereo : the bass stays in the middle and the notes above open in mirrored pairs, right and left, the highest pair widest, and the fan stays centred on whichever notes are loud (a bright sky no longer pulls the chord to one side; it only widens). **noise** blends in a smooth pink noise : a band of it on every note, swelling, fading and riding the waves with its note, so it breathes with the chord; **air** sets the bands' width, from a narrow pitched breath around each note to a wide pink wash (same loudness at any width). | after Remo DeVico's *Aural Mirror* : sustained harmony from light |
| **Synth** | **The moving things in the picture play a synthesizer** : the things are found on the voice's tap (its motion read in 4 px blocks, a region of moving blocks one thing, a big moving field split into its strongest cores, at most three, the two edges of a flat shape joined), tracked from frame to frame, and each one takes a voice : a note when it starts moving (after two sightings), its note let go a quarter second after it stops or leaves. **poly** : the 8 strongest things play, a newcomer waiting for a free voice (or taking the weakest one's, when it is twice as strong); **mono** and **unison** : the strongest. Its place picks the note on the key and scale over its **range** : **height** (low at the bottom), **keys** (left to right), **radial** (the centre low, the edges high; on the dome the zenith low, the rim high) or **score** : a playhead sweeps the picture on the beat in 1, 2 or 4 bars and the shapes it crosses play (light and edges, not motion), the picture as a piano roll. **steps** strikes the thing again at each new scale note it crosses (a rising hand plays a run; a thing on a boundary never trills) or **slide** glides with it, lingering on the notes. **timing** : free, or each strike waits for the next 1/8, 1/16 or 1/8 triplet of the beat clock. **sense** : how much movement counts. The **picture patchbay** (the **PICTURE** section : its amount and its own dice in the header, the rows folded under it) : ten rows, each a destination (velocity, timbre, harmonics, morph, cutoff, resonance, drive, envelope, pan, bend) with a source (none, a thing's speed, size, brightness, hue, saturation, texture, x, y, direction, age, or the whole picture's motion, light, warmth, busyness, cut) and a depth from -1 to +1; by default speed strikes harder, hue moves the timbre, size the harmonics, texture the morph, brightness opens the filter, saturation the resonance, the picture's motion drives it, quick flicks pluck while slow drifts swell into pads and the thing pans where it is; **bend** is off by default (a bend holds the notes off the scale for as long as the thing moves : give it a source when you want that glissando). **PICTURE** scales every depth (0 : the picture only picks the notes). The sound : eight **engines** (dco · ms · swarm · fm · modal · voice · fold · pluck) with three macros each (**timbre · harmonics · morph** : the main controls, drawn bigger than the others, each with what it does on the engine picked), a **filter** (ladder · ms · morph, cutoff, resonance, drive, a high-pass, the envelope's amount), an envelope, glide, drift, chorus and its level; **24 factory sounds** in its menu (three per engine, grouped by engine : a pick sets the engine and its whole tone, the read, the patchbay and the voice's gain and pan stay; the menu then shows its name, with **· edited** once you change any of its sound, and picking it again brings it back; the name travels with sessions and scenes). The card is in sections like the Finishing panel's (**engine · read · tone · envelope · life · picture**, each in its color with its state in its header, each folds); its 🎲 re-rolls the sound and the read, the PICTURE section's own 🎲 only the ten rows (velocity always plays, the envelope keeps a sign that means something, per-thing sources first, depths mostly moderate; one undo step). On the mirror, a ring on each thing that plays (its size the velocity, its color its voice, its note beside it), a dot on each thing found, and the score playhead. In Space it is one source, placed where its playing things are (source 12 : the FX return and the Collage pieces moved up by one again). Every knob takes a modulator, a Macro knob, MIDI Learn and OSC. Measured on a dance film : 0.3 ms a tick, 60 fps held with the page open; grid strikes within 3 ms of the beat. | the picture's movers as players : melodies from motion |
| **Collage** | The **films of a Collage source, heard all at once** (each from a small audio-only copy of its file, made once and kept; the films are never announced to the system, so the media keys and Now Playing leave the instrument alone) : every film plays its own sound in its own loop window and speed (held to its picture within a few hundredths of a second, seeks and re-deals included), and every **piece** of the wall is its own voice : a **point source** placed by its position in the frame (left pieces left, centre centre; the film folds to mono so a centred piece really sits in the middle, at the same loudness wherever it is), then rung through a **harmonic resonator** (band-passes on a note and its 2nd and 3rd harmonics) tuned to the Sonify **key / scale** by the piece's **distance from the centre** : the centre sings the lowest note, the pieces rise toward the frame's edges in every direction (up to 64 pieces, 64 resonances). **resonance** goes from the plain films to only the tuned rings (as loud either way), **ring** from a broad colour to a singing tone, **harmonics** weights the overtones, **range** sets the octaves (the top up to oct 9), **width** the stereo spread. Nothing cuts : a new **deal** crossfades, the old pieces fading out as the new ones come in, over the Collage's own **crossfade** time (a quick declick at 0), and a film taking a new clip or looping its window splices with a short crossfade, the old sound playing on until the new one sounds. Masked pieces fall silent, a hidden or muted layer goes quiet, a fading one fades. It hears the ORIGINAL files, so an optimised wall (whose caches carry no sound) still sings, each through an **audio-only copy** made once in the background (the original's sound track, copied as it is : the same sound, sample for sample, at a hundredth of the size; an iPhone clip is 15 to 36 Mbit/s of picture for 0.15 of sound). A **Ring bank** (inspired by the S-4) then rings the whole voice through 48 resonant band-passes on the key / scale across its range : **wet** (mix or send), **decay** (12 ms of plain filtering up to 10 s of singing, *sustain* or *choke*), **cutoff** (in Hz : where the slope sits across the bands, from half an octave under the lowest band to an octave over the highest, where the bank is open; it follows the **range**, so a higher top octave reaches higher; past 20 kHz it reads *open*; typeable), **peak**, **slope** (low-pass, band-pass, high-pass), **tone**, **tilt** (highs ring longer, or lows), **waves** and **noise** (a travelling or random level across the bands, free or locked to the tempo in straight, triplet or dotted divisions), **detune** (the bands wander, the two sides apart) and a **voicing** (Clean, SEM, MS-20, Steiner, K35 : the filters of Loopex; the driven ones clip inside each band, so their grit never turns the pieces' notes into a ring-modulator rasp; SEM, MS-20, Steiner and K35 are inspired by commercial filter designs whose plans are publicly available, see THIRD_PARTY_NOTICES.md). It keeps the voice at its own level; wet 0 is the plain voice. **The films in**, before everything, for a windy or hot recording : **films in** (-24 to +12 dB, the films' level into the resonators), **hp** (a high-pass on every film, 20 Hz = off up to 1 kHz : wind rumble) and **lp** (a low-pass, 20 kHz = off down to 1 kHz : crackle), each **12 or 24 dB per octave** (the chip beside its label; Butterworth, flat to the corner), **comp** (ONE compressor on all the films together, never one per film, so it costs next to nothing : a loud film comes down and a quiet one comes up a little, so the wall holds one level; one knob turns the threshold down, -8 to -30 dB, and the ratio up, 1.5:1 to 6:1, over a soft knee with the makeup automatic; slow enough that wind never ripples it; the number beside its label is what it takes off now; measured : two films 26 dB apart come out 16 dB apart at 50 %, 6 dB at 100 %), and **ring in** (-24 to +12 dB : how hard the films drive the Ring bank; down, its wet is quieter and its bands clip less, the plain films untouched). Their values can be **typed** (click the readout : `4250`, `4.2k`, `off`, `-6`). The Ring bank's controls are greyed while its **wet** is 0 (they shape the bank, so they are heard once it is up). Only active while a Collage with films is in the composition; with none on a layer or the background its card (and its mixer row) is greyed, still playable. | a sound collage : the wall's own audio, tuned and placed by the picture |
| **Assemblage** | An **Assemblage source's own sound, cut with the picture** (the Collage's engine, a second instance on its own input) : each cut plays its clip's **original** film from its in point (an audio-only copy, like the Collage's; even when the picture plays a converted copy, which has no sound : the slot remembers its corpus folder), a short crossfade at every cut. The clip's **place on the Assemble map** gives its note (the map's centre sings the lowest, its edges the highest, on the key / scale over **range**) and its pan (**width**), so look-alike clips sing alike and the matching becomes a melody (without the corpus loaded, each clip keeps a stable place of its own). **cut accent** strikes the resonators at every cut, so the edit's rhythm is heard even over a quiet clip. **pitch** : **tape** (a clip's speed changes its pitch, slowed = lower; the default) or **keep**. Then the Collage's chain : films in, hp / lp, comp (its own), resonance, ring, harmonics, gain, pan and its own **Ring bank**. Its level follows the layer (opacity, mute, A/B mix). Greyed while no Assemblage is on a layer. Measured : the cuts walk through the clips' own sound at their in points, the voice alone peaks the output at 0.22, off releases its players. In Space it is source 11 : the FX return and the Collage pieces each moved up by one (re-check a SpatGRIS session made before). | an edit heard : every cut its own sound, the matching sung |

**Shared FX tail : Reverb / Delay** : one **send** feeds the whole mix into an
analog **BBD delay** → a high-quality **reverb**, returned to the master (the tail
rings out when you pull the send back; it starts on, the send at a low **0.05**; its
🎲 re-rolls the delay and the reverb, the send staying yours).
The delay is ported from the Essaim instrument; the
reverb is Palinopsia's own, written from the published feedback-delay-network
literature (Schroeder, Stautner & Puckette, Jot & Chaigne, Dattorro). The delay is
bucket-brigade: tape-glided **time**, **feedback**,
BBD **tone** (dark analog repeats ↔ bright) with wow/flutter, mono / stereo /
ping-pong. The reverb is a modulated 8-line FDN, with two allpasses inside each line, in two
colourings : **Nappe** (a dense pad, its lows and highs damped apart) and **Strates** (three
bands, each with its own decay), with full control : **size · decay · damp · predelay · shimmer · width · low-cut ·
freeze**, plus Nappe's **diffusion / low-damp** or Strates' **crossover** (shown in Hz : its low split, 250 Hz by default, the high one moving with it; typeable) / **low× /
high×**, and its **mix** (its level in the tail : 0.6 is the usual level, 1 is
wetter). A `❄ freeze` holds the tail forever. The tail plays out every echo before it
stops : the delay line empties before it goes quiet.

**Adaptive sources** : each voice listens to one of two **taps** : the
composited master output or any single layer's post-FX image, so different
voices can sonify different layers (a real ensemble). **Quantizer** : a global
key (root + **root octave** + one of **18 scales**, the set of Berklee's scale
reference : major, minor, harmonic minor, the seven modes from ionian to locrian, major
and minor pentatonic, major and minor blues, whole tone, diminished W-H and H-W,
chromatic; major and ionian are the same notes, as are minor and aeolian, and the key
sequencer treats them as one) with a per-voice **♪ snap** : sonified data lands on real
notes, or runs free. **Master** : gain + an always-on peak limiter (the audio
Flash-safety) + a level meter (left and right : the bar is the average level, the tick
the peak held a moment, on a dB scale from -54 to 0 with lines at -36, -18 and -6, the
peak in dB beside it; yellow above -9 dB, orange while the limiter works; measured
after the master and the limiter, so it is what reaches the speakers), and an
**output-device picker** (also in the Connect tab, under the input device
menu : the same setting). While the engine
plays, **recordings carry the sound** (DXV3 included), even when you switch it on
mid-take : exports become true audiovisual pieces.

**Mixer** : the **mixer** view (voices · mixer · seq, all three built from the same
cards as the voices). The mixer shows all twelve voices as
channel cards : on/off, **volume**, and a per-voice **HP/LP filter** (a DJ-style
tilt, ported from the Essaim instrument : one knob sweeps a 3-stage lowpass down or
a highpass up, centre = bypass), plus the FX-tail send / delay / reverb mix.
**Output EQ** : in the **audio tab** (A), Audio section, its own **Output EQ & glue**
part under USB denoise (off by default, its card folded : the ▶ opens it) (it used to sit under the FX tail in Sonify's mixer : it shapes
everything that leaves now, Sonify and the [Audio Layer](#the-audio-layer)), a
twelve-band parametric EQ after everything, to **tune the room** it plays in : a **low cut**, a **low shelf**,
**eight bells**, a **high shelf** and a **high cut**, each with its frequency, gain (the
cuts have none), **Q** and **slope** (6, 12, 24 or 36 dB per octave : one first-order
section, one, two or three second-order sections; a steeper shelf or bell keeps its gain
and steepens its skirt, and a bell at 6 is a gentler, wider one). The card shows the
curve in miniature with the **input** and **output** meters (the same meters as the
master's), and a **presets** menu (also in the editor) : **flat**, the EQs you saved,
**＋ save as…** (a name; the same name asks before replacing) and **✕ delete** for the
one in use. A saved EQ is its twelve bands, its input and output gains and its **glue**
(on / off, amount, voice); recalling one brings all of it and keeps the bypass switch
(a preset saved before the glue was part of it leaves the glue as it is; **flat**
leaves it too). The menu shows the preset's name
while the EQ is set to it. They are kept on this computer (the EQ belongs to the room),
and `/opsia/sonify/eq/preset` recalls one over OSC (a name, or its number in the menu;
0 or `flat` : flat). **⤢ edit** pops it out into a large editor : the curve over the live
spectrum (before the EQ as a faint line, after it filled), a point per band to
drag (frequency and gain), the **wheel** over a point for its Q, a **double-click** on a point to switch
its band on or off or on an empty spot to bring the nearest free bell there,
**Delete** to switch the selected band off, a strip of the twelve bands, number fields
for the selected one, a **flat** reset, and the **input / output gain** (±24 dB each)
beside their meters. The output never passes 0 dB : above -1 dB a soft ceiling holds it
(the output meter turns orange). It plays to the speakers only : recordings are taken
before it, so a take stays the piece and not the room. The EQ is saved with the Sonify
settings, and **↺ default**, a loaded preset, a recalled scene and the sequencer's preset
steps all leave it as it is (it belongs to the room, not to the patch); a session saved
before the EQ existed leaves it too.
**Glue** : under the EQ, one compressor on everything that leaves (Sonify and the Audio
Layer), after the EQ's bands
and before its output gain and the soft ceiling, to hold the voices together (it runs
with the EQ bypassed too). One knob, **amount** : the threshold falls to -12 dB and the
ratio rises to 4:1 over a soft knee, the makeup automatic. A **voicing** sets the rest :
**clean** (3 ms attack, 300 ms release), **warm** (a saturation that grows as it
compresses), **punch** (the detector leaned toward the highs, so the bass stops pumping
the mix), **bite** (1 ms, a hard knee, forward) and **slow** (30 ms, 600 ms : the
transients through, the body held). A bar shows the reduction live. Like the EQ it is
saved with the room, and plays to the speakers only.
**Presets** : name + save + a load dropdown keep whole Sonify patches. **🎲 dice** :
one in the header re-rolls the whole instrument (always keeping at least one voice
that sings on a still frame); one at the top-right of each voice box re-rolls just
that voice. **↺ default** resets every voice / FX / mixer setting to the factory
patch. Each voice box carries an **ⓘ** with its full description. The whole audio
path is NaN-safe : a wild random patch, or a NaN arriving over OSC, can't get the
reverb/delay stuck or mute a voice. Switching a voice on or off (by hand or from the
sequencer) fades it over 15 ms instead of cutting mid-cycle (and a voice whose mixer
filter is engaged rings that filter out before it stops), every gain glides, the Chord's
notes ramp sample by sample and glide to a new count, and the Collage's films fade in
and out whenever they start, stop, change or loop : no clicks, no zipper. The probes are drawn and dragged on the picture itself (the mirror
letterboxes it), where the engine really reads : a held line follows its own reading
path, the Orbit shows its true Lissajous shape, the sweeps run at their real rate.

**Sequencer** : in the **seq** view (voices · mixer · seq), a step sequencer lets the sound *evolve on its
own* : each step stores either a **voice on/off mask** (a rhythmic pattern over
the current patch) or a **whole saved preset** (a structural change), so a full
evolving sonified piece can be built. The rate is free (80 ms – 6 s, log, on its own
**every** row) or beats and bars of the composition tempo (1 beat … 16 bars). Three
advance **modes**, ported from dataFLOU's generative section: **forward**,
**bounce** (each cycle's steps accelerate like a settling ball, the total cycle
time preserved) and **drift** (a biased random walk with a **wrap** or **reflect**
edge). A **🎲** re-rolls the pattern (1–3 voices per active step, presets kept)
and a **↺** resets it; the section grows to fit its steps (no scrollbar). Its
play/stop is MIDI-learnable (the Sonify-sequence transport).

Both sequencer cards resize : drag the bar at a card's foot down for more air between
its rows (up for less; double-click goes back), and its left corner sideways to widen the
sequencers' column, which keeps its own width apart from the voices' (the column's
edge handle works too). Each folds to its header with the chevron left of its play
button, and keeps playing folded. Remembered on this machine.

**Key sequencer** : under it, a second sequencer composes the **root, scale and
octave** of the whole instrument over time, so a piece can modulate on its own. The
[Seq page](#sequencer-key-q) shows the same sequencer as one of its lanes : an edit in
either shows in the other at once. Each
mode is drawn as it thinks, under its mode strip (a key's color is its place on the
circle of fifths) : the list's tiles, the circle of fifths with the walk's lean and leap,
the affinity constellation (closer = more shared notes, bigger = likelier), the pivot's
note clock and degrees, the picture's hue wheel and moods. On
each tick of its clock (**rate** : 1 beat … 16 bars of the composition tempo, or free
time : 250 ms to 5 min, 5 s by default, the default rate), a **chance** decides whether the key changes, and an optional **Euclid** rhythm
(pulses / steps / rotation) decides which ticks may change it. In free time, **every**
has its M (a modulator or a Macro knob swings it, along its own log scale, and its
number moves with it) and **vary** draws each wait at random around it, from a
quarter of Every to four times it at full (as many shorter waits as longer ones) :
the changes stop falling at a steady pace. The wait running shows beside the key
while either is on. Five **modes** :

| Mode | The next key |
|---|---|
| **List** | the keys you write (root, scale, octave; up to 8), **forward**, **bounce** (there and back) or **drift** (a random walk, with a bias) |
| **Circle** | a walk on the circle of fifths : **flats ↔ sharps** lean, a **leap** of 1 to 3 fifths, and a **relative** % of hops to the relative major / minor |
| **Affinity** | chosen by the notes it shares with this one, **jarring ↔ smooth**; **no repeat** skips the last few keys, **tour** visits the whole pool before anything comes back |
| **Pivot** | **same notes** on a new tonic (C major, D dorian, E phrygian, F lydian, G mixolydian, A minor, B locrian) or the **same tonic** in a **brighter** / **darker** scale (all 18, by brightness, from lydian to the diminished) |
| **Picture** | read off the picture : its **color** picks the root around the circle of fifths (a grey picture keeps it), its brightness the mood (bright lydian … dark locrian and the diminished), on the clock or at each scene **cut**, never faster than **hold**. **range** reads them against the piece's own : a frame's overall color is its footage's cast and hardly moves (a warm piece sat on C, G and D), so at 100 % the colors and light of the last 40 s or so are remembered and where the picture sits within them is spread over every root and every mood (a still picture stays, a shift of color walks the circle, a new palette moves far); 0 = the color wheel and the light as they are. A key changes only once the reading is clearly past the border between two. The visual shows the palette as an arc, the picture's own color as a tick, and the dot where the key reads it. **keys** : the **pool** (every root ticked with every scale ticked), or a **list** of up to 8 keys you write (root, scale, octave) : the picture then picks the nearest of them, each one where its root sits on the circle of fifths and its scale among the list's moods (spread from bright to dark), drawn as dots on the wheel |

The generative modes choose from a **pool** of roots (12 toggles) and scales (8 chips).
**Glide** (0 … 4 s) slides every pitch to the new key instead of jumping : Spectra,
Chord, the Filter bank, the Ring bank, Orbit, Raster and the Collage resonators retune
along an eased curve on the audio thread. A key set by hand (or over OSC, or by a
preset) while it runs becomes its **home** and the walk carries on from there;
**↩ home on stop** goes back to it when you stop. While it runs, the effects
sequencer's preset steps keep the key. Both sequencers read **one Sonify beat
clock** : one started while the other runs on the beat waits for the next bar, so
they stay in phase. The key sequence travels with the session (an installation
starts it again), its play/stop is MIDI-learnable, and OSC drives it :
`/opsia/sonify/keyseq/on`, `/next` (a change now), `/mode`, `/glide`, `/chance`,
`/every` (seconds) and `/vary`, and Picture's `/keys` (pool or list).

**✨ Auto-voice** : one button reads the session's actual vocabulary : which
generators, nodes and FX are live on which layers, and picks the fitting
voices by register : glitch/datamosh → Raster, motion/video → Flow, feedback →
Orbit, line-work → Spectra, scan registers → Transmission, atmosphere → Filter,
edges and marks → Events, drones and slow accumulation → Chord, and a Collage with
films (on a layer or the background, folder or assemblages) → the Collage voice. A set
that would fall silent on a still frame (only Flow and Events) always gets a voice that
sings on one. The strongest voice taps the layer that earned it; your key, gains and
probes are kept. Deterministic : the same session always suggests the same setup.

**Every Sonify slider dials finely with Shift** : Shift-drag moves it at a tenth of the speed (a Collage filter 2000 → 2220 Hz over 60 px, where a plain drag goes to 6450).

**Fully integrated** : not just every probe and pitch (scan columns, orbit centre/
radius/pitch, the raster rect and its pitch) but **most timbre & motion params** : Spectra gain/contrast/sweep/breath, orbit drive/smooth, flow grain/colour, events
decay, raster smooth/tone, SSTV line/transpose, filter resonance/sweep, chord voices/
tone/spread/swell/waves/noise/air, the Collage voice's resonance/ring/width and its Ring bank's
wet/decay/cutoff/waves/detune, the FX send/reverb/delay, and where every voice sits in
the room ([Space](#space--the-voices-in-the-room) : az, el, width, span, spin, dist), and the key sequencer's **every** : are **modulation targets**. Bind M1–M8
or a Macro knob via the M chips on the Sonify strips, and the mod-matrix stirs the
listening the same way it stirs the image (overlays show the modulated probes
live). The chips are the Inspector's : one shows the modulators bound (M1·3), a click
opens the same binding row (M1–8 with depth and mode, the Macro knobs) right under its
parameter, a right-click clears all its modulation; a modulated slider's number moves
with the modulation. A new binding swings around the value (replace), as Sonify
always bound them. The sound patch **travels with sessions and scenes** : recalling a scene
switches the sonification with it (the on-switch and output device stay
machine-local), and where its voices sit in [Space](#space--the-voices-in-the-room). And the whole page speaks **OSC** under `/opsia/sonify/…`
(on/master/root/**rootoct**/scale + per-voice on·gain·pan·probes·pitches·params,
the **Signal** voice `/signal/{on,gain,pan,wave,decay,tone,fm,heads,rate,sync,steps,spread,thresh,density,path,snap}` and its Picture Play `/signal/{play,pmode,tie,sens,picture}` + `/signal/patch/<row>/{source,depth}`, the **Chord** bank, the **Collage** voice `/collage/{on,gain,resonance,ring,harmonics,width,input,hp,lp,hpslope,lpslope,comp,ringin}` and its Ring bank `/collage/{bank,send,decay,choke,cutoff,peak,slope,tone,tilt,waves,wavesrate,wavessync,noise,noiserate,noisesync,detune,voicing}`, the **Assemblage** voice under
`/assemblage/…` (the Collage's controls, plus `accent` and `tape`), the Filter's line
source `/filter/linefrom` (`input`, or `layer` : the Audio Layer), the Chord's `/chord/{waves,wavesrate,wavessync,noise,air}`, and the **FX** tail `/fx/{send,delaytime,feedback,size,decay,
damp,reverbmode,freeze,…}`, plus the taps `/tap/{a,b}` (0 master, 1-4 a layer), each
voice's `/tap` and `/looct` `/hioct`, `/spectra/sync`, `/orbit/shape`, `/filter/loop`, the
output **glue** `/glue/{on,amount,voice}` and the key sequencer `/keyseq/{on,next,mode,glide,chance,range,hold,every,vary,keys}`;
`/scale` takes a name (`harmonic minor`, `dimwh`) or an index, the first eight as they always were) :
advertised over OSCQuery and streamed outbound like everything else. Index addresses
(the root octave, the reading paths, the Orbit shape, the chord's voices, the delay and
events modes, the octaves) are advertised and sent as **integers** and read raw; a
float sent there is read as 0..1 across the range. Spectra also gained **breath** : a per-partial sine↔noise morph
(the Coagula blue) from glassy additive to breathy bands.

![The Sonify page](docs/images/interface-sonify.jpg)

*The composite mirrored large with the probes drawn on it : the probe is the
instrument, and the voice strips on the right, each with its own tap, gain,
pitch and ♪ snap.*

### Space : the voices in the room

The **◎ space** view of the Sonify page places the voices in the room the way the
picture is placed on the dome. Three outputs :

- **stereo** : the mix as always.
- **speakers** : Palinopsia pans every voice onto a speaker layout itself (VBAP, with a
  **span** that spreads a voice over a patch of the room), on as many channels as the
  layout has, **up to 32** (the most one audio output carries in Chromium). Built-in
  layouts : a quad, rings of 8 and 16, and domes of 13 (8 + 4 + 1), 25 (12 + 8 + 4 + 1)
  and 29 (16 + 8 + 4 + 1), numbered from the lowest ring up, each clockwise from the
  speaker left of the front. Or **import a SpatGRIS speaker setup** (.xml, version 3 or
  4, speaker groups included : a speaker inside a group sits at the group's place plus its
  own) : the setups venues publish for SpatGRIS play as they are, speaker *n* on channel *n*, its gains
  kept, its muted speakers left out, and its **direct-out** speakers (the subwoofers)
  fed the low end of every voice (**subs** level, **crossover** 40 to 200 Hz, 24 dB per
  octave).
- **objects** : every voice leaves on its own channels (a left / right **pair**, so its
  own notes keep moving across it, or **mono**), the FX tail's return on two more, and
  where each one is goes over **OSC** to the renderer that owns the room : **SpatGRIS**
  (`/spat/serv deg <source> <azimuth> <elevation> <radius> <h-span> <v-span>`, port
  18032) or anything that speaks **ADM-OSC** (`/adm/obj/<n>/aed` and `/w`). Only what
  moved is sent, and the whole scene again every two seconds, so a renderer that
  restarts picks it back up. The page lists the channels each voice takes (Spectra
  1-2, Orbit 3-4 … FX 21-22 in pairs); SpatGRIS plays source *n* from its input *n*, so
  patch channel *n* to input *n*.

**Where a voice sits.** Each voice **follows** the picture by default : it sounds where it
plays in the picture (Spectra's and Filter's sweep, Orbit's centre, Raster's rect,
Transmission's line, the latest Flow, Events and Signal onsets, the Collage pieces it
hears), carried through the **fulldome mapping**, mode by mode, with its spin : a voice
whose picture is at the zenith sounds from the zenith, and turns with the dome. With
the fulldome off, the flat picture spans an arc in front (**picture**, 10 to 360°, its
top edge at **height**). A voice can also sit at a **fixed** place (az / el), and every
voice has a **width** (how far apart its own left and right are), a **span**, a
**spin** (degrees a second around the zenith) and a **distance** (**dist**, in % : 100 is
on the speakers). Closer than the speakers, a voice spreads wider, until at 0 it is
everywhere around you; past them it grows quieter (6 dB each time the distance doubles)
and duller (the air takes its highs : 12.6 kHz at 200, 5 kHz at 400), the subwoofers'
share with it. As objects, the distance goes to the renderer : SpatGRIS's radius (up to
2) or the ADM-OSC distance (0 to 1). Chord starts fixed at the zenith. **turn**
rotates the whole sound scene to line the sound's front up with the picture's in the
room, **mirror** swaps left and right, **glide** softens a voice that jumps. The **Room**
map draws it all as the domemaster does (the zenith in the middle, the front at the
bottom), with the speakers lit by their level.

**By hand.** Every number in the voices' table **drags** : up or down (Shift : finer),
or click it to type. On the **Room** map, **drag a voice's dot** where you want it in the
room : its numbers follow (a voice that followed the picture is set down there, fixed).
The **wheel** over a dot moves it nearer or farther (Shift : finer); a voice past the
speakers is drawn fainter and smaller, a dashed ring around any voice off the speakers.
The **small pink dots** are the Collage pieces playing, each where it sounds from.

**Played, not only placed.** Click a voice's name (**▸**) : its place opens as six
sliders (**az**, **el**, **width**, **span**, **spin**, **dist**), each with Sonify's **M** : click it
and the box to choose a modulator (or a Macro knob), its depth and its mode opens right
under the voice. A voice with something bound shows a small **M** beside its name, and
the table shows the moving value.
Azimuth goes round : a modulator or a knob gets two full turns that wrap, so a sweep
spins a voice around the room instead of stopping at the back. Over **OSC** :
`/opsia/space/{voice}/az · el · width · span · spin · dist` (0..1 over each range; az 0.5 =
straight ahead; dist 0.25 = on the speakers), `/follow` (≥ 0.5), and for the scene `/opsia/space/mode`, `/turn`,
`/glide`, `/mirror`, `/headphones`, `/pieces` (all in OSCQuery).

**Scenes carry the room.** A scene saves where every voice sits (its place, its distance
and its trajectory; never the venue's setup : the mode, the layout, the address). Recalling
it glides the voices there over the Morph time (or the scene's own, or the sequencer's
crossfade), each landing as the time ends, a trajectory included; one that keeps its
shape keeps going. On the **scene pad** (the Metasurface) the places of the scenes around
the cursor blend as the picture does : each voice follows (or not) and travels as the
nearest scene says, its numbers mixed across the scenes that agree, its azimuth taken
round the circle. A scene saved before carries none and leaves the room as it is. While
Sonify is persistent, scenes leave the room as it is too.

**Trajectories.** Under a voice's sliders, **path** sets it travelling : a **circle**, an
**ellipse** (long along its direction), a **spiral in** or **out** (three turns), a
**square** or a **triangle** around its place, clockwise **↻** or counter-clockwise **↺**.
The shape is as big as the voice's distance and starts at its azimuth, so a circle goes
round the room at the distance the voice is, from where it is; while the voice follows the
picture, the shape travels around wherever the picture puts it. **✎** draws a path on the
**Room** map instead : drag from where it starts to where it ends, and the voice goes
exactly there, a path over the dome (up to 64 points, turned and mirrored with the scene;
it shows dotted on the map). **height** moves it **up then down** or **down then up**
between two elevations over each cycle, with a shape or alone. **time** : one cycle in
seconds, or in **beats** of the shared clock (the tempo, or Ableton Link); **⇄** there
and back (each cycle one way); **cycles** before it stops at its end (0 = forever); a
**deviation** turning the shape so many degrees each cycle; **damp** shrinking it to the
center over its cycles (a drawn path to the zenith). **▶** starts it again. Over OSC :
`/opsia/space/{voice}/path` (the shape), `/path/run`, `/path/time`, `/path/height`,
`/path/ccw`, `/path/beats`, `/path/back`. The shape list follows the trajectories a
spatialization plugin offers its sources; the geometry is Spatif's.

**hear on : 🎧 headphones · the output.** Headphones hears the room in stereo : every
channel (each speaker of the layout, or each object at its place) goes around your head
through the HRTF (Chromium's own binaural panner) and leaves on Sonify's output as two
channels, so any output (a laptop's, a pair of headphones) plays it. The output sends the
channels as they are, to a multichannel sound card or a Dante Virtual Soundcard. Prepare a
dome piece at home, check a SpatGRIS scene before the venue, then switch to the output.
When the output has fewer channels than the setup, the page says so and offers
headphones in one click.

**The Space line.** While Space is on, a small line beside the Sonify meter (in the
Sonify bar) and under Sonify's output in the Connect tab's Audio section says where the
sound goes : `objects 1-26` in the bar, *Space : objects, channels 1 to 26* or
*Space : speakers, 8 channels* in the Audio section. It turns **amber** when the output
has fewer channels than Space needs (the rest are dropped : only the voices on the
output's first channels are heard, often Spectra and Orbit alone), with the reason in
its tooltip (and under it in the Audio section). Its **stereo** button sets the output
back to stereo in one click (Space's other settings are kept for next time); in the bar,
a click on the line opens the Space view. The Sonify meter reads the stereo mix
**before** Space, so it shows every voice moving even when some of them are dropped :
its tooltip says so while Space is on.

**Collage pieces** (0 to 30) : the Collage voice's pieces as sources of their own, each
sounding where it is in the picture (on the dome, through the mapping) instead of the
voice as one pair. Past the count, a piece joins the group of pieces nearest to it, so
none is left out. On speakers they are panned like the voices; as objects each takes a
channel after the voices (and its own SpatGRIS source), as many as the 32 channels
allow. The Collage voice's own pair then carries only its Ring bank (its resonances), so
nothing is heard twice; its az, spin and span move the pieces too.

Directions follow SpatGRIS : azimuth clockwise from the front (90 = the audience's
right), elevation above the horizon. Choose a multichannel output in the Sonify bar (a
sound card, or a **Dante Virtual Soundcard** to reach a venue's Dante network); the page
says how many channels it has and what the setup needs. One limiter holds all the
channels. **Recordings keep the stereo mix**, which is also the stereo backup a venue
asks for. The venue setup belongs to the computer; where the voices sit is saved with
the session.

**At the SAT Satosphère** : its 93 speakers and 5 subwoofers (93.5, six heights) are
rendered by SpatGRIS on the venue's audio server, over Dante (speaker setup
`Dome93(32-32-16-8-4-1)Subs5 Satosphere`). The **SAT** button sets objects, SpatGRIS,
port 18032, sources from 1, voices as pairs : set the host to the audio server's
address, choose the Dante Virtual Soundcard as Sonify's output, patch Palinopsia's 22
channels to SpatGRIS's inputs 1 to 22. The Fulldome section's **Satosphère** button
sets the picture side too.

The panning is Palinopsia's own (vector base amplitude panning and its spread, from
the published method; the speaker hull closed under a dome so a voice below the
horizon lands on the lowest ring); SpatGRIS is read only through its OSC and its
speaker-setup file, never its code. Measured on a Dome 8 + 4 + 1 : a voice at the
zenith plays from the top speaker alone, a voice at 90° on the horizon splits evenly
between the two speakers around it, and a voice placed on a speaker plays from it
alone, at unit power everywhere (also on the Satosphère's own setup).

## Assemble : the automatic editor (key `E`)

Concatenative synthesis for video : point the **assemble** tab at a folder of
films, and every file is segmented into shots and reduced to 18 visual
descriptors (brightness, motion, warmth, texture, drift…) and 4 for its sound
(loudness, brightness, change, hits). The corpus becomes a
**point cloud where neighbours look alike**; an edit is a walk through it,
played live as a layer source, so it takes FX, blends and modulation like any
other picture.

- **Corpus** : `folder…` scans the folder's top level (`mp4 m4v mov webm mkv avi
  mpg mpeg mxf m2v dxv`). Codecs Chromium can't play (DXV, HAP, ProRes, DNxHD,
  MPEG-2) are converted **once** into the same cache your video imports use : first sweep of a heavy folder takes time, every later one is seconds.
  **include subfolders** reads the folders inside it too (six levels deep, hidden
  folders skipped). Long films are fine : the sweep only gives up on a file when
  ffmpeg stops sending frames for 90 s, and the progress bar moves inside a file.
  A file that can't be read is listed under the folder with the reason (hover it).
  The last folder is read back **from the cache** a few seconds after launch, so
  **new** and **vary** work in the Inspector without opening the tab; files added
  since are counted (**N new files not read yet : ↻** reads them).
- **Sound** : each shot's soundtrack gives four more axes : **loudness**,
  **sound brightness**, **sound change** (how much the spectrum moves) and **hits**
  (onsets a second). Their weights start at 0, so an edit matches on the picture
  alone until you raise them; a silent film reads 0 on all four. The map stays the
  picture's.
- **Map** : the cloud, tinted by each shot's own colour. In *trajectory* mode the
  **path** is a *line* (drag **A → B**), a *circle* (A is the centre, B sets the
  size) or *drawn* (stroke it on the map with the pointer). **cycles** walks it more
  than once, **⇄** comes back every other cycle. The edit on the slot is drawn as its
  walk through the cloud (locked cuts as squares), and the shot playing now is ringed.
- **Matching** : *free walk* (each clip chosen against the last), *trajectory*,
  or *follow the live output* (the edit chases what Opsia is showing, re-matching
  at every cut). The **similar ↔ contrast** dial asks for morphing joins or
  whiplash ones; **variety** loosens the choice; the weight sliders decide what
  "similar" means (set motion to full and colour to zero and it matches purely
  on movement).
- **Time** : output **length** + **loop**, then the pace machinery :
  **cut** sets the base cut length : `natural` keeps each shot's own duration;
  push right for a fixed pace (at **0.33s, a 10-second loop is ~30 cuts**; each
  cut then starts at a fresh moment inside its shot). The two **curves** (cut
  length · speed) shape how that pace and the playback rate evolve across the
  sequence : cross them for slow-motion stutter into accelerating cuts.
  **in beats** measures the cut in beats of the tempo instead (¼ beat to 16 beats):
  the curve then breathes in whole beats, and the edit cuts on the shared beat
  clock, so it stays on the beat when the tempo moves.
- **Form** : an edit in sections, a letter each (*ABA*, *AABA*, *ABAC*… or type your
  own, up to 8, A to D). A new letter opens on a contrasting shot and walks its own
  way; a letter met again plays its first section again, and **on return** re-picks
  that share of its cuts, so a theme comes back changed.
- **Joins** : a hard cut by default. **dissolve** and **glitch** (blocks that slip and
  split their colours) are drawn over **join** seconds (never more than half of either
  clip); **by distance** dissolves between shots that look alike and glitches between
  shots far apart. The export still renders hard cuts.
- **Inside the shot** : a share of the clips play inside themselves : **freeze**
  (holds a frame after a third of the clip), **boomerang** (plays to the middle and
  back) or **stutter** (short slices from the in-point again and again), or **mixed**.
  The cuts and their times don't change; the export plays the clips straight.
- **Generate** builds the edit onto the selected layer slot instantly; **Vary**
  re-rolls the same recipe; name + **save** keeps it in the bank; **export…**
  renders it to `Recorded/` via ffmpeg. Assemblages travel with sessions and
  scenes, and the Inspector shows a cut-timeline transport with `position`,
  `speed`, `contrast`, `variety` and `cut` as mod targets.
- **A recipe per slot.** Every Assemblage slot keeps its own recipe : the mode, the
  contrast, the variety and the cut sit in the Inspector under the timeline, and
  **new** cuts with that slot's recipe, so two layers can cut the same corpus two
  ways, and two layers following the live output each follow their own way.
  Modulating `contrast`, `variety` or `cut` changes the next cut of a live edit.
- **Cut on a trigger.** **cut ▸** cuts to the next clip now; **on trigger** makes each
  clip play on until a trigger comes : the button, OSC `…/next`, or a modulator on the
  `next` target (an audio hit, a MIDI note, a gesture). `freeze` holds the frame while
  it is up.
- **What live mode follows** : the **output** (as before), one **layer**, the **sound**
  (level, brightness, change and hits of the audio in, matched on the sound axes, or
  crossed onto the picture's when the films have none), or a **pad** : the map itself,
  where you drag a cursor (also `padX` / `padY` as mod targets, OSC `…/pad x y`) and
  the edit cuts to the shots around it.
- **Touch up an edit.** Click a cut on the Inspector's timeline to **lock** it (a
  white frame), then **re-roll unlocked** : every other cut is chosen again, the
  locked ones stay where they are and the edit keeps its length. Right-click (or
  Alt-click) a cut to **swap** just that one for another shot of the same length.
  **unlock all** clears the locks. **Alt + wheel** over a cut nudges its in-point
  inside its file (0.1 s; with Shift 1 s) and locks it. The result is a new unsaved
  edit under the same name : save it in the tab over the old one or beside it. The
  bank of saved edits is a file (`assemble-edits.json` in the app's data folder), up
  to 200 edits.
- **Into the other sources.** In a Collage, **edits… → from the corpus** cuts N edits
  of L seconds from one slow walk through the corpus, so neighbouring pieces look
  alike. Sonify's Assemblage voice has **the shot's look** : the playing shot's edges,
  grain and motion colour its ring, brightness and cut accent.
- **Over OSC** : `/opsia/layer{n}/assemble[/{A|B}]/` takes `new`, `vary`, `reroll`,
  `next` (triggers), `mode`, `contrast`, `variety`, `cut`, `beats`, `trigger`, `follow`,
  `followlayer`, `pad x y`, `play`, `loop` and `speed`,
  listed in OSCQuery while the slot holds an Assemblage.
- **From a layer's source menu**, **Assemblage…** puts your latest saved edit on that
  slot right there (or cuts a fresh one when the corpus is loaded) and selects it : the
  tab stays where it is. The Inspector then has the **edit** picker (any saved edit),
  **new** (a fresh cut with the tab's recipe) and **vary** (same recipe, new dice),
  the transport, and **assemble tab ▸** for the corpus, the recipe and saving. With
  nothing saved yet it says so.

## Collage : a wall of films (key source `gen-collage`)

![Collage](docs/images/visual-collage.jpg)

*Twelve different films at once, each cover-cropped into its own piece of the
Autocutter's partition : folder feed, no post work.*

Point the **Collage** source at a folder of videos and it plays every clip at
once, each inside its own piece of the **Autocutter's** cut-up partition : a
living mosaic where every fragment is a different film. Pick it as a layer source
(or the Background source), then open the folder from the Inspector. Its controls
sit in four columns : **films** (what plays), **pieces** (how the frame is cut),
**edges** (how the pieces meet) and **deal** (how the wall changes over time).

- **Any format, any shape.** The folder scan takes the same codecs as Assemble
  and converts anything Chromium can't decode; portrait, landscape and 4K all
  **cover-crop** to their piece's shape, so nothing letterboxes or distorts.
- **Two feeds.** `folder` plays one film per piece; **`assemblages`** plays one
  of your saved Assemble edits per piece, each cutting on its own : selected from
  the Assemble bank in the same strip. The chosen edits copy onto the layer, so a
  session replays without the bank.
- **`films`** is how many films the wall deals at once (up to **100**). Every deal
  draws them from the **whole folder**, so the variety comes from the folder, not
  from this count. **More cuts than films** is fine : extra pieces show the same film
  at another crop and rotation. Only the films a piece can show are loaded : the
  pieces take their films in a fixed order, so a wall of 10 pieces loads 10 films
  (plus one, and as many as a modulated count reached in the last minutes) whether
  `films` is 10 or 55, and a film decodes only while a piece shows it. More films
  than pieces matters for a fast auto deal (rate under a second), which re-cuts among
  the films already loaded : then every film loads, the ones on screen first.
  Beyond 64 films the rest wait in the pool and come in through **churn** and
  **deal**.
  **`window`** loops a slice of each clip (0 = play the whole film, the smoothest
  setting); **`churn`** is how many pieces re-cut on their own fast clock, from
  all-holding to every-piece-its-own-montage.
- **`speed`** sets the films' playback rate and **`speed spread`** gives every piece its
  own rate around it; **`freeze`** stops the whole wall on its current frame (a toggle a
  modulator can play, see the [toggle law](#modulation-brain-8-modulators--matrix)).
  Layer Speed and the global speed scale the whole wall, films and clocks alike.
- **`deal`** re-deals the wall by hand, **`auto deal`** on a clock, and a **`crossfade`**
  dissolves one deal into the next instead of snapping. seams · contour · curve length ·
  torn paper · mask · rotate are the **Autocutter's own dials**, working identically here.
  **torn paper** tears like a real torn-magazine collage : along each tear one piece
  lies over the other, so only its ripped edge shows the white core
  of the paper (a hairline for long stretches, then deep bites), ragged at every scale
  with a few loose fibers, and it casts a soft shadow, longer away from the light. A
  tear over a masked hole drops its shadow on the layers beneath; the frame's own
  edges stay clean cuts;
  **`shape`** picks the pieces : the **cut-up** rectangles, a **Voronoi mosaic**,
  **torn** (ragged scraps torn out of paper, tilted, every one around its own piece of
  the cut-up and big enough to cover it, piled over and under each other : long
  waves in the outline, a rag at every scale, a deep bite now and then) or **shaped**
  (rounded abstract cut-outs, ellipses swelling and dipping into beans, kidneys and
  soft blobs, piled the same way). Switching between cut-up, torn and shaped keeps
  the deal : the same pieces, the same films, a new outline. A **contour mode**
  (normal / warped) chooses whether Contour frays
  **only the cut edges** (the film inside stays straight) or ripples the whole clip.
  Either way the film **adapts to its piece** : normal, warped and mosaic shapes all
  fill edge-to-edge with real video, no black in the cuts.
- **`stack`** lifts the pieces off the flat sheet into a pile. Every piece grows past
  its cut (a cut-up piece by its own amount on each side, a mosaic shard all round,
  its film re-cropped to the grown shape, never stretched) and lies at its own height,
  so neighbours overlap and the higher one lies on top. A higher piece drops a soft
  shadow on whatever is lower (light from the top left), longer and softer the
  higher it stands above it, with a little contact shade along its edge; the low
  pieces sit in a little less light, and an edge catches a hairline of light where it
  faces it. A masked piece is gone : what lay under it shows, or, past the whole
  pile, the layers beneath with the pile's shadow on them. Torn and shaped pieces are
  a pile at any stack; there it only lifts them apart. Each deal piles them in a new
  order; a modulated `cuts` keeps every piece's height.
- **`warp`** bends the pieces, each shape its own way and every piece a little
  differently. **Cut-up** : the whole cut bows around a point, swells and dips here
  and there (the straight cuts turn to arcs, a new bend each deal), and every piece
  bulges, pinches, swirls or ripples its own film. **Mosaic** : every seed pulls its
  own weight, so the borders curve and the shards grow unequal, and every piece bends
  its film. **Torn** : every scrap curls along its length, across it or into an S.
  **Shaped** : every cut-out swirls into a hook or bends into a crescent. The films
  bend with their pieces.
- **Modulate `cuts` freely.** One more cut splits ONE piece (the cut-up) or adds one
  shard (the mosaic) and every other piece keeps its place and its film, so an LFO on
  `cuts` grows and shrinks the wall instead of reshuffling it; `films` steps add or
  drop films without restarting the others.
- **FX before shapes** : turn it on and the source's own FX rack (the one under
  the Collage) processes the films only, then the seams, contours, torn paper and
  holes are drawn afterwards, crisp : blur, pixelate, glitch or recolor every film
  without softening the cut shapes. Off, the FX process the finished wall. (Torn
  paper then reads the neighbouring film mirrored across the tear.)
- **Light on the GPU.** With the FX before the shapes, the piled walls (torn,
  shaped, a stacked mosaic or cut-up) draw in about half the time they took, bit for
  bit the same picture : the films-only pass no longer draws shadows it throws away,
  and the shapes pass reads which piece lies on top from the films pass instead of
  searching every piece again. Measured at 1920x1080, 10 pieces : shaped 10.2 to
  5.9 ms, torn 14.0 to 7.6, stacked mosaic 10.9 to 6.5, stacked cut-up 5.6 to 4.5 (a
  plain cut-up costs 0.8).
- **Light on the machine.** Frame uploads share a 4 ms budget per frame (the films
  that miss a frame go first on the next), auto deals faster than a second re-cut the
  wall among the films already playing instead of loading new files, a file that
  fails is never dealt again (its piece moves to another film), and a background
  Collage that isn't shown stops decoding after a second.
- **optimize** (a button in the strip) re-encodes the whole folder to 720p
  all-intra H.264 : the shape the wall's constant seeking wants. Slow (minutes for
  a big folder) but one-time and cached; measured to hold 60 fps with 50 films.

## Sessions, scenes & themes

Sessions are `.opsia.json` files: **New / Open / Save / Save As** in the toolbar,
beside the session list and **Load** (one group), plus **Ctrl/Cmd+S** (overwrites the
current file, Save-As the first time). **Open ▾** lists your **Favorites** first, then
the sessions opened or saved lately (**Recent** : the newest ten, on this computer; ×
takes one off the list, a file that is gone leaves it), and a session file **dropped on
the window** opens too.

**Favorites.** The sessions you want back in one click, on this computer, in the order
you starred them (up to 24). **☆ Add this session to favorites** (in Open ▾) stars the
session on screen, once it has been saved; the **☆** beside a recent session stars it
(**★** : it is one, click to take it off). Click a favorite to open it, asked about
unsaved changes as Open is; **×** takes it off the list (the file stays). A favorite
whose file has moved, been renamed or sits on a drive not plugged in stays on the list,
flagged **file missing**, until you take it off. Each one is also a trigger,
**FAVORITE n** in the shared trigger vocabulary (`act:fav:<n>`, its place in the list),
for a MIDI pad, an OSC control, a key or a Body rule : it opens without a dialog,
keeping unsaved work as a recovery copy. The search (Ctrl/Cmd+K) finds them as **Open
<name>**. Theme,
worlds, scenes and the sequencer all travel inside the session file, and so do the
[output transform](#output-transform), each source's framing (its mirror included) and,
when you ask for it, the [projector warp](#output--mapping-key-o).

**A session file only changes when you save it.** Load, Open, New, Generate and
quitting ask **Save changes to “…”?** (Save · Don't save · Cancel), and only when
the session on screen changed since it was loaded or saved; Don't save keeps a
recovery copy in `Sessions/.history/_unsaved`. A learned MIDI pad never stops the
show with a dialog : it keeps the recovery copy and never writes the session file.
**Every overwrite keeps the version it replaced** (the newest 30, in the hidden
`.history` folder beside the session) : right-click **Load** → **Earlier versions
of “…”** brings one back, and Save puts it back in the file. A 60 s autosave ring
(the last hour) covers crashes, and **Restore** after a crash reconnects the
session to the file it came from. **Save As** names the session after its file. Opening a session
also **pre-converts every video in its folder** in the background. A session also notes
whether Sonify and its step sequence were playing, so switching Sonify on or off counts
as a change; only [Installation mode](#output--mapping-key-o) acts on it.

**Session media.** A session points at its films, sound files and Collage folders where
they are on disk. When it opens and some of them are gone (another computer, a renamed
drive), an amber banner names them : **Relink…** asks for a folder and finds the missing
files in it by name (in the folders under it too); what sat beside a found file follows
it. **Details** (also **Open ▾ → Session media…**) lists every file the session uses with
a green or red dot, and offers **Make converted copies again** (a converted copy of a film
the player can't read, missing on this computer, is made again from its original) and
**Collect into the session's folder** : every file is copied into a `<session> media`
folder beside the session file, nothing overwritten, and the session points at the
copies (a Model's file goes into a folder of its own with exactly the files it reads,
laid out as they sit round it). Save afterwards and the session plus that folder open on any computer.

**Add a session as scenes.** **Open ▾ → Add a session as scenes…** (or right-click
**Load** → **Add “…” as scenes**, for the session picked in the list) brings another
session into the scene bank of the one on screen, which stays open. What that session
opens on becomes one scene named after its file; when it has scenes of its own, a
question asks **“…” has N scenes. Add them too?** (**Yes** or Enter, **No** or Esc)
and Yes adds them after it, in their order, as `Name_Scene1`, `Name_Scene2`… (a name
already in the bank gets " 2"; hovering a scene says where it came from, with its
old name). Only pictures come in : that session's Audio Layer, persistent controls,
Feel, dome, output transform, speed and morph dials and Sonify settings stay those
of the session on screen (an added scene keeps its own World and sound patch, as any
scene does). An older session is brought up to date exactly as when it opens, your
own shaders it plays come in as they do at a load (a different copy of one of yours
as “name (session)”), and its films join the session media check above. One undo
takes the whole lot back; Save keeps it.

The file pickers (Open, Link a folder of sessions, a Collage or Assemble folder) open
where they were last used, remembered across launches.

**Every change morphs over the MORPH time, live** : a scene recall, Randomize,
Variation, the sequencer, loading a session, New and Generate. Nothing freezes and
nothing snaps : with the same sources and switches on both sides, every number eases
over the whole morph (modulation included : the old modulators keep running while
their assignments fade out and the new ones fade in). When anything structural
changes (a source, an effect, a blend mode, a switch like mirror), the picture is
handed over layer by layer (top first, staggered) : a layer slot free in both
compositions, right beside the layer, hosts the new layer while the old one fades, a
true crossfade, then the engine moves it into its own slot without reloading
anything; otherwise the old layer fades out and the new one in. A new layer fades in
only once its shaders have compiled, so nothing pops. At MORPH 0 a change cuts (a
session keeps the old picture playing, live, until the new one has compiled, then
dissolves).

**Scenes** are full-instrument snapshots recalled by bare **`1`–`9`** or a
double-click in the bank; recall crossfades over the **MORPH** time. Scenes
carry their sequencer tags and are saved inside the session.

**Scene stills.** Each scene chip shows a small still of its picture, taken when the
scene is saved or saved again (right-click → Save scene), a frame or two later through
the same asynchronous readback the projector and NDI use (no pause in the picture). A
scene from an older session gets its still the first time it plays (once its morph has
landed, if nothing was changed meanwhile); a still never counts as a change to the
session. **▣** hides the stills for a lower scenes bar. Your own chains (my chains, the
Master FX strip's menu) carry a still of the picture when they were saved too.

**Launch on the beat.** **LAND**, beside MORPH in the Transport : **now** (as before),
**beat**, **bar** or **2 bars**. When set, a scene recall (a chip, the keys, MIDI, OSC,
a Body rule), the chain's next / previous / random, a layer's next / previous / random
source and its A↔B crossfade, Generate and the cue's TAKE wait for the next beat or bar
of the beat clock (the BPM; Ableton Link's bar while it is enabled; a MIDI clock
followed), then morph from there. What fired them shows a **ring** that closes as the
beat comes (round the scene chip, the Generate button, TAKE, and the LAND menu, which
also counts what waits); a second scene pressed before the bar replaces the first, a
press just after the bar still lands on it. **Ctrl+click** a scene chip to recall it at
once; right-click LAND to drop what waits. Saved with the session (an older one keeps
this computer's). MIDI learnable (`LAUNCH on the beat`), and
`/opsia/launch/quantize` over OSC.

**Cue the next scene on one fader.** **Shift+click** a scene chip (or right-click →
**Cue as the next scene**) to put it on the **cue** : the cue, beside the chips (a narrow
column, or one line, or under them in a narrow window : wherever the panel stays lowest),
shows the scene playing at one end of a fader and the cued one, with its still, at the
other. The fader takes the picture from one toward the other and back, by hand (the
fader, a learned MIDI or OSC control, a Macro knob or any modulator through its **M**),
never on a timer : rock between the two, and at the cue's end the cue is **taken** (it
becomes the scene playing). **TAKE** sends it on the next bar instead (or on the LAND
quantize when one is set), morphing on from where the fader left the picture. After a
take at the top, the next cue sits at the other end of the fader : **two decks on one
fader**. A cue put on while the fader is away from the scene playing waits until the
fader comes back to it. **‹ ›** cue the scene before or after. The blend is the
Metasurface's : every number of what the two scenes share eases, the rest changes at
the middle under a short dissolve, so it costs one picture, never two. MIDI learnable
(`CUE fader`, `CUE take`, `CUE next scene`, `CUE previous scene`, `CUE off`; they are in
the Body rules' list too), and `/opsia/cue/mix`, `/opsia/cue/scene`, `/opsia/cue/take`,
`/opsia/cue/next`, `/opsia/cue/prev` over OSC.

**Session Loader** (toolbar) : a dropdown of every saved session + a **Load**
button, so you can jump between saved sessions without the file dialog.
**Right-click Load** to link a folder of sessions : every session in it (and its
subfolders) joins the dropdown under the folder's name, in name order (number them
01, 02… and they list in show order). The folder is linked, not copied : a session
saved there later appears too. The same menu lists the linked folders : click one to
jump to its first session, × to unlink it (the files are never touched).

**Generate** (toolbar) : first **Init**, selected when the app opens : the blankest
session to start from. Four empty layers (pick a source on layer 1 : the bottom one plays
normal, the others add), no effects, the Background off, the finish left so the picture
comes out as it is (the Vibe on the source's own colors, no bloom, depth, grain or dust),
no World mood (it reads Incongruent : coupling off), neutral Feel, no scenes, no
bindings, the Macro knobs bare, and eight plain modulators running (their meters move)
and bound to nothing : M1 a slow sine, M2 a triangle, M3 a square (on / off), M4 a saw
(a rise and a drop), M5 random steps, M6 smooth random, M7 a looping envelope, M8 a slow
ramp. The M beside any control binds one. It morphs in like any Generate; what you
pinned and the session's mappings ride through, and Sonify is left as it is. Then a
dropdown of **252 visual themes** in 20 families
(Analog Video Synthesis, Glitch/Datamosh (Glitch Loop : the damage goes round the feedback), Cameraless/Direct Film, Optical/Op-Art,
Organic/Reaction-Diffusion (Budding Mass, Coral Membrane, Brain Folds and Grown on the Beat : a mass of cells growing, from Dividing Cells), Data/Parametric (Taken Apart : a scanned place cut and broken on
the beat, from Strata; Night Sounding : the spectrum as a chart, from the Terrain), Feedback/Afterimage (Monitor Loop and Cross
Loop : effects inside the feedback, two layers playing each other; Frozen Moments : an unseen moving picture kept only as Stamp's frozen copies; Written Picture : an unseen moving picture read back as a page of glyphs, from Automata), **Frame Store** (Field
Store and Revealed : stamps that never fade, a picture painted in by what moves; Line Dancer : an unseen moving picture redrawn live as one pen line, from One Line; Shatter :
motion broken into a pattern; Trail Crawl : bands of colour behind the motion; Store
Zoom : a hardware zoom's uneven blocks), **Early Digital** (the first digital video
instruments' looks, from Colorize and the frame-store effects : Iridescent Bands, a table whose
channel sums wrap over smooth gradients; Color Cycling, the table turning on its own; Level
Lines, a line at each level of tone; Ghost in Negative, strobed copies at half over the live
picture, in negative; Doppelganger, the figure before a copy of itself that slides away;
Patterned Glass, the picture double-exposed with its own blocks; Four-Bit Video, sixteen levels
a channel in a coarse store; Wipe Bands, a slit painting a turning table in time), Cinematic/Atmospheric (Oil Sky : a cloudscape in
thick oil, from Cloud Study; Black Tide : a slick lapping at a coast, from Slick; Endless
Land : a land flown over, from the Terrain), Retro Screen, Minimal/Structural (Survey Map :
the Terrain cut into contour steps; Three Views : a scanned place in panels, from Strata; Stamp Rain and Rubber Stamps : copies landing one a note, from Stamp; Alien Script and Rune Morph : a page of an unknown alphabet rewritten glyph by glyph, one big rune breaking into flying dots, from Automata; One Line and Listening Line : a picture drawn as one trembling pen line, the sound drawing it out and pulling it back, from One Line), Datamosh &
Compression (Codec Rot : a real video codec starved of keyframes, through Codec Mosh),
**Living Surfaces** (lichen, rust, mold, burning paper, dry earth, grown textures, and
paint on water from Marbling : Marbled Paper and Night Bath; Drapery, Liquid Metal, Mercury,
Clay Studio, Engraver, Geometer, Soap Skin, Chrome Type, Holo Foil, Print Shop, Glasshouse and
Oil on Water from Relief, Inflate, Drape, Thin Film, the glass and the print; Living Strokes, Painted Film and Hatched Paper from Living Brushes; Field Specimens, Raking Light and Sampled Layer from Specimen; Pelt, Big Cat,
Gale and Furred Letters from Fur; Singing Plate, Listening Plate and Sand Over from Sand Plate;
Soft Field, Contour Field and Gradient Wake (colors spreading from curves, from Diffusion), Pond (a picture under water, from Ripple), A Hand in It (an unseen hand pushing the picture, from Touch) and Contamination (crude oil smothering the picture, from Slick)),
**Dome** (made for a fulldome : no vignette, nothing framing the edges, slow motion
overhead; Pool Overhead : rings that come back from the rim; Object Overhead : a Model
turning at the zenith; Spectrum Ring : the live spectrum bent round the zenith, from
Parametric's ring), **Film Wall** (your own films through a Collage, graded and damaged, or cut
out and piled at different heights in **Paste-Up**, or the people in them treated apart
through the Silhouette effect : **Cut Out** sets them over a painted ground, **Shadow
Theatre** blacks them out, **Absent** takes them out of their rooms, **Afterimages**
leaves their ghosts over the picture, **Inhabited** makes them of a moving field
(caustics, fire, dye, sea or stripes on a muted layer, the Silhouette's fill), **Aura** rings them with a
soft field of color spreading from their outline (Diffusion) : it plays
the session's Collage folder, or the last one picked on this computer, and with none yet
stands in with painted sources and says how to pick one), **Node Workshop** (one recipe
node per theme, on the layer that reads the others), **Objects** (a real 3D object on the
layer : Chrome Idol, Wire Study, Second Skin, Glass Object, Point Cloud, True Depth,
Fragments and Crude Idol with the Model, Object in Points (a Model, unseen, lifted by a
Point Cloud on its own exact depth); Mesh Scribbles, Shard Garden, Torn Skin and
Sounding Mesh with the Grid Mesh), **Space** (points in space and line
fields laid on planes : Gravity Well, Starfield, Crystal Room, Dot Sea, Spectral Floor
with Lattice, Warp Tunnel and Orbit with its tunnel, globe, torus and galaxy, Tesseract Room and Polytope Shells with Hyperspace, Folding Genome and Living Thread with the Folding Chain, Line Wall
and Data Floor with Lowercase through Perspective, Crossing with its slanted bars, and
Oil Cloud, one painted cloud turning in the dark; Quantum Vacuum, Casimir and Cloud Chamber with Fluctuations, the quantum vacuum; Lifted Picture, Sand on the Beat and
Wearing Away with the Point Cloud, Raised Land and Sounding Land with the Terrain (the second raised by the sound), Scanned Place
and Excavation with Strata, Depth Sweep with Depth Scan), and, at the end, **Feel Studies**,
one theme per Feel macro with everything else held still) + a **Generate** button. Each
theme is a *recipe* : a tight source/FX pool drawn from the whole instrument (nodes that
read another layer are handed one that is in the scene), a Vibe palette, a matching World
(coupling + audio routing), Feel biases, and a way of **moving** : it binds a few
modulators across its layers in its family's manner (slow breathing for Organic, Living
Surfaces and Cinematic, drawn cadences for film, stepped and on the beat for Glitch and
Data, sine and saw sweeps for Analog), so every active layer has at least one moving
parameter while the master and the World's audio route are left alone. Generate builds
a whole new, coherent, on-theme session in place (unsaved; Ctrl+S keeps it). Pressing it
again re-rolls a fresh variation within the same theme.

### Persistent : what stays put

**Right-click a control** (any parameter in the Inspector or the
Finishing stages, the pos X/Y sliders and the small toggles included, the Vibe palette's
color stops and stop count, a layer's opacity, A·B mix, blend or speed, the Mixer's faders,
crossfader, hue and blend, the Background's opacity, speed and shadow, a Macro knob, a
Sonify slider) → **Persistent**, and no scene, Randomize, Variation, the sequencer, the scene pad,
Generate, a World (its amount and the World page's edits included), a dice (the Macro
knobs', an effect's own, the Finishing stages' and their reset), **Init background** or a
Mixer, layer, background or master preset changes it any more :
it stays as it plays while everything around it moves (and never moves in a morph).
Its modulation stays with it. Swapping a source by hand unpins that slot's controls. **Right-click a layer** (or its column header in the
Mixer) → **Persistent layer** holds the whole layer : its sources, effects, mix, mask,
feedback and modulation; its dice, Init, presets and Paste then say so and do nothing.
Your own hand still moves a persistent control (a drag, a typed number, MIDI or OSC
sent to it). A pinned control wears a thin gold bar at its left, a pinned layer a gold
border; the **◆ n** badge in the scene bank's buttons (n persistent) lists them (× unpins one, a pin on an
effect or a source that is not in the picture now is dimmed : it holds again when that
comes back). Pins belong to the session, not to a scene : they are saved with it, New
clears them, Generate keeps them. A control on an effect holds wherever that same
effect is : the rack dice and Randomize keep a persistent effect in its place and deal the
others around it (an effect a Generate puts in is a new one), a source's control
wherever that source plays the same shader; the Vibe, Context and Finalizer are always
the same three. The same menu has **Set in every scene** (**Set this layer in every
scene** for a layer) : what plays now is written once into every scene that has it
(the toast says how many, and which lacked it); Ctrl+Z undoes it.

**Whole effects, sources and modulators** hold the same way, each with its own **Set
this … in every scene** :

- **Right-click an effect's chip** (or its name in the Inspector) → **Persistent
  effect** : the whole unit (its settings, on / off, dry/wet, sidechains and
  modulation) stays in its rack at the place it has now. A scene without it gets it
  there, one that has it elsewhere has it moved back; the dice deal the rest around it,
  and dragging it to another rack takes its pins along. The Vibe, Context and Finalizer
  can be held whole too. A gold border marks the chip.
- **Right-click a source card A or B** (or the source's name in the Inspector) →
  **Persistent source** : the slot keeps its source (a film with its framing and
  transport) and its effects with their modulation; a pinned empty B stays empty. It is
  the slot that is pinned : swap its source by hand and the new one is what it keeps.
  **Randomize effects for source A / B** on it refuses, as a persistent layer's dice
  do; the layer dice and presets keep it and deal the rest. A thin gold outline marks
  the card.
- **Right-click a modulator card** → **Persistent modulator** : its settings stay. What
  it drives still follows each scene, except the bindings on persistent controls, which
  keep running their persistent modulator. Pinning a World's modulator makes it yours.
  A gold border and a gold name mark the card.
- **Right-click the Sonify button** (or the Sonify page's header bar) → **Make current
  state persistent** : Sonify as it plays now (its voices, the mixer, the tail, the key
  and scale, where its voices sit in Space) stays when you switch scenes, whatever Sonify each scene was saved with;
  no scene recall, the sequencer or the scene pad changes it, your hand still does. The
  button turns gold and the page shows **● persistent** (click it to let scenes change
  Sonify again). **Set this Sonify in every scene** writes it into every scene instead.
  Its modulation stays with it too.
- **Right-click one Sonify slider** (any one with an **M**, the Synth's and Signal's
  patchbay depths too) → **Persistent** : that one control keeps its value through a
  scene recall, the scene sequencer, Sonify's dice (the whole, one voice, the tail, the
  Randomize, a pad), its **↺ default** and the Sonify sequencer's preset steps, while the
  rest of Sonify follows each scene; its modulation stays with it. **Set in every scene**
  writes its value into the Sonify of every scene (a scene saved without a Sonify leaves
  Sonify as it is when recalled : nothing to set there). The same gold bar marks it.
- **From outside** : `/opsia/pin/<what> 1` over OSC makes a thing persistent, `0` lets it
  go, no value turns it over; `<what>` is its own address after `/opsia/`
  (`/opsia/pin/layer1`, `/opsia/pin/layer1/opacity`, `/opsia/pin/layer1/source/A`,
  `/opsia/pin/layer1/fx/2`, `/opsia/pin/layer1/fx/2/amount`,
  `/opsia/pin/master/context/bloom`, `/opsia/pin/bg/opacity`, `/opsia/pin/macro/3`,
  `/opsia/pin/mod/2`, `/opsia/pin/sonify`, `/opsia/pin/sonify/spectraGain`);
  `/opsia/pin/key <key>` takes any pin by its key, `/opsia/pin/clear` lets them all go.
  The Agent's **pins** tool lists, pins and unpins them by its own unit names (`L1`,
  `L1.fx.2` with a control, `master.context`, `sonify`...).

A whole pin wins over the control pins inside it. The **◆ n** list names
them all ("L1 FX · Shatter, the whole effect", "L1 A · sea.mov, the whole source",
"M3 (lfo), the modulator").

## Metasurface : the continuous scene-space

The **surface** section (in the right column's Layers view, under Layer 4)
turns the discrete bank into a **continuous 2D plane** (Bencina, NIME 2005): every
scene is a point, and a cursor
**blends** between them, so you *navigate* the bank by dragging rather than stepping
scene-to-scene. Drag anywhere to move the cursor (it turns the surface on); drag a **dot**
to arrange which scenes sit near which; **arrange** re-spreads them evenly.

The blend passes **through** each scene (at a scene's own point the output *is* that
scene) and interpolates smoothly in between : a **local, natural-neighbour-style** weighting,
so only the handful of scenes around the cursor contribute (far scenes don't muddy the mix as
the bank grows). **Structure** (shader ids, counts, enums, modulator types) can't interpolate,
so it **snaps to the nearest scene**; only numeric params ease, and only across the scenes that
share that structure at each slot (a Datamosh's `refresh` means nothing to a Blur). A structure
change dissolves with a **speed-aware crossfade** (slow drag = long dissolve, fast = short), and
a **dead-band** around each boundary keeps the shaders from flip-flopping when you sit on a seam.
A faint **territory map** on the pad shows each scene's region (tinted by scene, soft at the
seams), and a readout names the two scenes you're between and by how much. Scene positions travel
in the session; the whole plane is playable over OSC : **`/opsia/surface x y`** plays it from any
XY pad or touch surface.

**Draw sequencer.** Flip to **draw** and sketch a path across the plane, then **play** : the cursor auto-traces the drawing so the output morphs through scene-space hands-free.
**time** sets how long one traversal takes (up to 60 s); **way** picks the direction (forward ·
backward · ⇄ ping-pong); **⟳ loop** closes the path end→start so forward play flows around
instead of teleporting; **jump %** randomly teleports the playhead to other spots on the path
(a stutter : 0 % is a clean trace, higher values fracture it); **wiggle %** adds a smooth
sinusoidal wobble around the traced position (a vibrato, distinct from jump). The drawn gesture
and its timing travel in the session. Drivable over OSC too: **`/opsia/surface/play`**,
**`/time`**, **`/jump`**, **`/way`**, **`/wiggle`**, **`/loop`**.

## Randomize & Vary

**Randomize** is structural: it doesn't just re-roll parameters, it rebuilds its
targets : picks generators per layer, builds FX racks of random length (up to four
effects on each source and on the layer), enables
2–5 modulators and rolls a fresh mod-matrix. **Randomize All** deals a budget of
effects over all its racks together (most presses four to eight, a dense one now and
then; the master chain stays at four or fewer : alone, Randomize Master FX may run to
six), so a press never stacks a dozen degrading passes. **Randomize All re-rolls the
Background too** while it plays a source (a new source and rack, as its own dice;
its opacity, speed, depth and blend stay yours; an empty background stays empty;
at a lower intensity it is re-rolled with a layer's chance). Every float draw comes
from the shader's **curated aesthetic sub-range**; colors stay matte.

Scopes (the `▾` next to the button): **All · Sources · Source Parameters ·
Source+FX · Source FX · Layers · Layer FX · Master FX · Finishing · Modulators ·
Macro Knobs · Sonification.** Every scope can also be fired over OSC and the
[dataflou mesh](#dataflou-mesh), at the intensity set here, except Macro Knobs : there,
`randomize/macro` (OSC; `randomize/meta` on the mesh, and the old OSC name still works)
shuffles the knobs' values and keeps their destinations, like the Macro strip's `⚄`. The randomizes MIDI Learn has (the master FX parameters in place, the
selected Inspector unit, the Resolume pins, the Background's dice) fire the same way :
see the [OSC table](#inbound-control--instrument).

Built-in guarantees so a roll always *plays*:

- **Never black, never bleached:** at least **two layers** come up active, the stack's
  bottom visible layer takes a stack-safe blend (normal/add/screen/lighten; normal
  when it draws on a lit ground) at solid opacity, and every layer above it a blend
  its **ground** can carry. Most sources
  draw light on near-black : over them add, subtract, screen, lighten, difference,
  exclusion, wrap or lighter color (a multiply, darken, overlay or normal there
  blacked the whole stack below); the sources measured to give a lit ground (Marbling,
  Physarum, Dye Field, Veins, Fur, Fluid, Mycelium, Solid Color, Scan, Ground,
  Membrane, RGB Osc) take normal, multiply, darken, overlay, soft or hard light,
  difference or exclusion (an additive one over them, 50 add included, washed the
  stack out to white); mid grounds the ones that hold either way. An effect can light a ground too
  (Riso, Thin Film, Halftone on paper; Dither on paper and Threshold make it mid). The
  A/B mix follows the same rule, with the relation modes. Every scope that changes
  sources, blends or racks applies it, and changes only a blend that would black or
  bleach the stack. The ready loops that brighten (lighten, screen) go only to layers
  drawing on black, and the master chain is never dealt Threshold or Edge (each can
  turn the whole picture black), nor a closing Palette or Grade while the Vibe Palette
  is on (two ramps flattened the picture).
- **Never static, never a strobe:** after the matrix roll, every active layer that
  ended up untargeted receives one solid modulation assignment. A dice never binds a
  **seed** or a **flip** (each swing would reshuffle or invert the whole frame) nor the
  pinned Vibe and Finalizer, and the modulators that step (sample and hold, random,
  arp, euclid, turing, cellular, steps; square, sawtooth, random-step and spastic
  LFOs) run at 1/4 to 2 bars or at most 1.5 Hz, the smooth ones from 1/8 or up to 4 Hz.
- **Never blinding:** Finishing randomize holds brightness-critical params
  (levels, gamma, gains, bloom, haze) in tight neutral bands; the Flash-safety
  limiter guards the output regardless.
- The Vibe Palette, Context, the Background, and World slot-8 routing survive
  every global roll. **Oil Cloud** and **Cloud Study** are never dealt (by Randomize or
  the Background dice) : pick them by hand, nor is **Grown** (its dice draws ran at
  4 fps). **Lattice** and **Parametric** are dealt like any generator. Nor are **Codec Mosh** and **Field Store**
  (its reveal and protect modes can blank or hide a layer).
- **Deliberate settings stay put:** anaglyph 3D, the film hold, the output shape, Vibe's
  chord mode, the film damage and Context's blur are never rolled (by Randomize, the
  walk or Vary); a pinned dice range keeps the current value; palettes (Palette,
  Tritone, Vibe) roll as one hue from near-black to pale, never five clashing colors.

The **intensity** slider (amt) turns a full re-roll into a *walk*: below 100%,
each unit keeps its structure with probability (1 − intensity) and is merely
jittered. **Vary** is the third mode: a baseline-anchored variant : structure
completely fixed, every continuous value nudged around the captured baseline.
Each layer also carries its **own Vary**, under its Speed : the same nudge aimed at
that layer alone, and a modulation target, so a pattern can fire it : each fire is a
variant around where the layer stood, so it can run all night without the layer
wandering off. Every Vary
and the Randomize button blink when they fire, whether by a click, a modulator,
a MIDI pad or a key. The global Vary and each layer's Vary are also OSC triggers
(`/opsia/vary`, `/opsia/layer1/vary` …) and dataflou destinations.

**Randomize timed to Morph.** Right-click any dice (every `⚄` and `🎲`, the Transport's
**Randomize**, each layer's and the Background's dice, the Inspector's, the Master FX and
Finishing stages', the Macro knobs', the blend dice, Sonify's, the Resolume pins') for
**Randomize timed to Morph**. On, that dice does not jump : what it deals fades in over the
**MORPH** time, and the dice turns green (the theme's success color, in light and dark
themes) with a tooltip line that says so. Each dice keeps its own switch (on this computer,
like the panel sizes : sessions do not carry it, so they open as they always did); its MIDI
pad and its OSC address fire it the same way. Numbers ease the whole way. A layer whose
sources or effects changed crosses over to the new ones (live, through a free layer slot
beside it when there is one, else out and back in), the way a scene recall does. A layer
that keeps its sources and effects while a **switch** changes (an on/off or menu input, a
blend, a mask's kind) keeps playing : its numbers ease, its switches land at the **middle**
of the Morph time; a new blend crossfades from the old one through a free slot when one is
next to it. The sound eases too : gains, probes and the tail glide, a voice turned on rises
from silence, one turned off fades out, a new key or scale lands at the middle with the
notes gliding there (the Synth's sound is one patch : it lands at the middle, its level and
pan ease). The Macro knobs glide over the Morph time. A dice that deals **steps** (Sonify's
step pattern, the key sequencer's keys, the Resolume pins) lands at the middle of the Morph
time. Off by default, except the Transport's **Randomize**, which has always morphed : it
starts on (green), and turned off it lands at once. A timed dice moves slower than an
untimed one, and Flash safety still sits last on the picture. With MORPH at 0, every dice
lands at once.

**Vary timed to Morph.** Every **Vary** button has the same switch : right-click the
Transport's **Vary**, a layer's **Vary** (the layer's own menu follows under the row), the
Assemble tab's **Vary** or the Inspector's **vary** of an Assemblage for **Vary timed to
Morph**. On, the variant fades in over the **MORPH** time the way a timed dice's deal does
(numbers ease, switches land at the middle; a new Assemble edit crosses over to the old
one's slot), and the button turns green with the same tooltip line. Each Vary keeps its own
switch on this computer. Its MIDI pad, OSC address (`/opsia/vary`, `/opsia/layer1/vary` …),
dataflou destination, Body rule, Ctrl+K command and a modulator bound to a layer's Vary all
fire it the same way, one undo step as before (a modulator's fires stay out of the history).
The Transport's **Vary** has always morphed over the Morph time : it starts on (green), and
turned off it lands at once. The others start off, as they always landed.

**The Morph time on the button.** Every press that moves the show over the Morph time draws
that time on the button that fired it, as **■ Black** does. A small dice (`⚄`, `🎲`) gets a
**hand** that turns once clockwise from its center, starting at twelve, the face it has
swept faintly lit behind it; a wide button (the Transport's **Randomize** and **Vary**, a
layer's **Vary**, a **scene** chip, **New**, **Generate**) gets a **line** that runs
clockwise round its edge from the middle of its top. Either is gone when the move has
landed (a dice that deals steps : at the middle of the Morph time, when they land). A press
that moves the picture ends the line of the one it took over from; a dice that moves only
the sound or the Macro knobs keeps its own. A press that lands at once (MORPH at 0, a dice
not timed) draws nothing, and its MIDI pad, OSC address or modulator draw the same line as
a click.

**Modulate a dice or a Vary.** Right-click any dice or Vary button → **Modulate…** : a
popover opens against the button. A modulator or a Macro knob bound there **presses the
button each time it rises past its middle** (and re-arms once it falls under 0.4), so an
LFO, a Steps pattern, a Euclid, an audio hit or a Body feature re-rolls a layer, re-deals
the Master FX or varies the scene on its own rhythm. The popover shows the **drive** against
the firing line (it lights on each press), the button's **timed to Morph** state (click to
switch it), the modulators **M1 to M8** with, per binding, **every** (the fastest it may
press : **auto** = the Morph time for a button timed to Morph, at least 0.5 s; or 0.25 to
16 s) and its shaping (⌇ : combine, threshold, integrate), the **Macro knobs**, and
**remove**. Each press follows the button's own timed-to-Morph switch. A dice, or any press
that lands at once, is never pressed more often than every 0.5 s (two changes a second stay
under Flash safety's three, so the limiter never has to hold the picture because of it); a
Vary timed to Morph may go down to 0.25 s. Modulated presses make no undo step (the
history is not buried by an LFO running all night). Bound, the button wears a small badge
with its modulators (**M2**, **K3**) and blinks on each press; nothing new shows until a
binding exists. The bindings are saved with the session like every other (old sessions
open as they were) and count toward the 32 the matrix holds. A layer's Vary keeps its own
target (its **M** chip shows the same **every** in place of a depth). A button whose page is
closed (Sonify, Resolume, Finishing) is pressed through its MIDI Learn id when it has one.

## Undo

100 levels, gesture-grouped (a slider drag is one step). The history snapshots
the **whole session surface** : composition, scene bank, sequence, worlds, and
session name, so an accidental **New** or **Generate** really is one `Ctrl+Z`
away, scenes and all. The **Lights** too : the looks, cues, masters and group faders, and
the rig (a fixture added, moved, patched or deleted, the outputs), which is this
computer's but undoes like any edit. The lights' on / off switch is not a step : an undo
never turns the lights off or on, as it never touches Black. The auto-sequencer's own advances are excluded so they
don't flood your history.

---

## Sources (72)

72 sources : 71 generators that produce an image from nothing (all but three : Collage
plays a folder of films, Silhouette reads the Body camera, Specimen samples a picture), and **Audio**, the waveform of
[Audio sources](#audio-sources)). Any generator can fill **Source A or B**
of any layer (and all but a few can be the Background source). Each ships curated
Randomize sub-ranges and its own preset bank. Your own generators from the
[Source Editor](#source-editor--your-own-shaders-alte) list first, under **my shaders**.

<details>
<summary><b>The full source catalogue (62)</b> (click to expand)</summary>

| Source | Description |
|---|---|
| **Drift Field** | Slow directional noise flow posterized into matte bands over near-black, with an accent tint and a restrained edge chroma-split. |
| **Slabs** | Sparse horizontal slabs on a stepped clock with slice-jitter and a rare accent cell : the slice/shuffle glitch register, built to be blended. |
| **Contour** | Slow marching contour lines over a drifting, domain-warped noise basin : topographic matte line-work. |
| **Oil Cloud** | One billowing mass of cloud floating in space, ray-traced and painted in oil. A volume of turbulent puffs and deep creases is marched through and lit in two temperatures : the faces toward the light **lit** gold, the band where it turns away **warm**, the shade **cool** blue, the crests white, the creases dark, and a cool light from behind giving the shaded side a pale sheen. Then it is repainted in strokes laid along its forms (the strokes that start on it run past its edge, so its silhouette is painted too). **grow** (a tight ball … a sprawling, bursting cloud), **density** (wisps of smoke … solid paint with a skin), **density 2** (the second, finer layer of puffs), **rotation**, **zoom**, **light** (where it comes from, round the cloud), **evolve** (the churn), **swirl** (plain puffs … curled like stirred paint), **audio** (it swells with the bass). The paint : **brush** (the strokes' size; 0 is the cloud as traced), **mix** (palette knife … wet in wet), **impasto**. **ground** is what lies around it : opaque, or transparent to float it over the layers below. On the full dome (fill) it is kept round and traced at full size, so it stays crisp. Ten presets (Ember bloom, Cauliflower, Smoke, Palette knife, Nebula, Fresco, Pearl, Blood orange, Breathing, Over the layers), the **Warm and Cool** master chain, the **Oil Cloud** Generate theme. |
| **Fluctuations** | The empty space of quantum physics, never quite empty. The vacuum is the lowest state of a quantum field, yet every wave the field can hold keeps half a quantum of energy and trembles with a random phase : summed, they make a dark seething foam, brightest where the field's energy gathers, seen in depth (a finer, hazed layer behind, big soft lumps out of focus in front). Pairs of particle and antiparticle flicker out of it : each is born at a point, its two sparks run round a small loop in opposite directions and meet again to annihilate, and the brighter a pair, the shorter it lives and the smaller its loop (energy times time stays about half the Planck constant). **energy** (how hard it trembles), **cutoff** (the shortest wave : a coarse or a fine foam), **place ⇄ momentum** (Heisenberg : point sparks and a foam of every wavelength, or sparks spread into ripples and long waves of one wavelength travelling), **speed**, **pairs**, **lifetime**. **plates** brings in two Casimir plates : the field must vanish on them, so between them only the waves that fit can live, the long ones are cut out and the foam inside calms and turns finer; **gap**, **plate angle**, and **pull** (the plates drawn together by the force, one over the gap to the fourth : they hover, snap together and are eased apart again). **palette** : thin film, aurora, ember, ice, heat, mono (the energy in gray) or signed (the field itself, blue below zero, red above). **glow**, **depth**, **audio** (the bass swells the energy, each pair hears its own pitch), **ground** (transparent : over the layers below), and **PAIR BURST ▸**, a wave of pair births running out from the middle. On the full dome it is kept round, the plates in the middle and the burst running out from the zenith. Eleven presets (Quiet vacuum, Between the plates, Casimir pull, Pair storm, Uncertain light, Sharp places, Lattice heat, Signed field, Deep foam, Listening vacuum, Over the layers), the **Vacuum** master chains (Cloud Chamber, Afterglow, Dispersion), the **Quantum Vacuum**, **Casimir** and **Cloud Chamber** Generate themes. |
| **Cloud Study** | A ray-traced sky of billowing cloud, repainted in thick oil. The cloud is a volume marched through and lit by a low sun (its own soft shade, a silver lining toward the light, the thick cores still glowing), then painted over in strokes : each laid along the forms, carrying the color under its middle, running dry into streaks at its tail, mixed down to a palette and standing up off a canvas weave that shows where the paint is thin. The cloud : **coverage**, **scale** (one great mass … a mackerel sky of small puffs), **detail** (smooth … torn, wispy edges), **drift** (the wind), **evolve** (the churn), **horizon** (looking up into a wall of cloud at 0, a deck running to the horizon, a strip of land below, at 1), **audio** (the billows swell with the bass). The light : **sun** (round the view), **sun height**, **glow** (the silver lining), **shadow**, and the **sky**, **light** and **shade** colors. The paint : **brush** (the strokes' size; 0 is the cloud as rendered), **mix** (a few flat tones from the palette knife … smooth blends, wet in wet), **impasto** (how thick the paint stands, catching the light), **canvas**. On the full dome (fill) it is stretched like any source but kept square, strokes too. Nine presets (Golden hour, Storm front, Mackerel sky, Nocturne, Wall of cloud, Palette knife, Glaze, Pastel dawn, Breathing sky), the **Oil on Canvas** master chain (the paint's texture over any picture), the **Oil Sky** Generate theme. |
| **Thick Paint** | **Paint laid thick on the film, a new painting on every drawing, then lit.** Each drawing is a handful of **strokes** with a body, a ridge pushed up at the edge and the grooves of the **bristles** (or the flat planes of a **knife**), **wet mixing** dragging the paint beneath into streaks. **light** : **through** (the film projected : thick paint glows deep and dark, bare film is clear), **off the surface** (a raking light on the ridges, with **gloss**) or **both**; a click or a drag on the preview moves the light (**light x / y**, a hand can be bound to it), **light wanders** moves it slowly by itself. **drawings / s** (1 to 24), **melt** dissolves one painting into the next, **old one under** keeps the last one blurred beneath, **flicker** gives each its own exposure. **paints** : fire, galaxy blue, night, earth, every hue or **one color**; **swirl** winds a painting into a galaxy, **stars** scatters white specks, **glyphs** draws outlined rings that wander and cross. **magnify** looks at the paint under a microscope (a different spot each drawing); **format** : full frame, **scope, squeezed** (painted squeezed, shown unsqueezed) or **large film, rephotographed** with its perforations. **sound** thickens the paint on loud moments. Twelve presets, the themes **Thick Paint** and **Paint in the Light** (Cameraless / Direct Film). |
| **Fingernail** | **Marks gouged into the film's emulsion with a fingernail**, the emulsion softened first with spit. Each mark has a clear core where the emulsion came off, a small ridge where it piled up and (**spit**) the gray smear the spit left, with soft clouds where a thumb rubbed it; **chips** flake off along the marks. Three kinds of mark mix : short hard jabs, long drags and arcs (**length**, **nail** width, **curve**). They gather round the **hand** (a click or a drag on the preview moves it, **hand drifts** lets it wander, a body hand can be bound to it) as far as **spread**; **one way** turns them toward one gesture (**angle**). **drawings / s**, **printed** once, twice (each drawing held two frames) or twice then once; **keep** lets the marks build up over many drawings, the same strip worked again and again. **emulsion** : **black** (marks of light, in the **light** color), **clear** (dark marks on light) or **color stock** (scratched through a yellow layer, a cyan one, then to the clear base). **grain**, **sound** (its hits add marks). Twelve presets, the themes **Fingernail Film** and **Scratched Stock** (Cameraless / Direct Film). |
| **Scratched Words** | **Your words scratched into the film with a pin**, written again on every drawing so the letters boil : each letter strays a little from its place, turns and grows (**boil**), the strokes shake (**hand shake**) and break off where the pin skipped (**breaks**). Type the words in the text box under the source (`
| **Light Dots** | **Dots of light out of focus that swell and shrink**, mostly toward the edges of a dark frame (**toward the edges**), each with the bright **rim** and the **colored edge** a lens gives a light it cannot focus. They come and go slowly (**come and go**), wander (**drift**), and step at **18 or 24 frames a second** like projected film, or move smooth. **Aperture** : round, five or six blades (every dot turned the same way, as through one lens) or **cat's eye** (cut toward the edges, as by the lens barrel). **Distort** gives every opening a shape of its own that keeps changing : stretched and turned, lobes growing round its rim, and toward the top strange bent forms, each dot at its own pace. **Out of focus** pulls them from pin-points to wide discs; **onion rings** and a soft **glow**. **Colors** : warm, cool, every hue, one color, white, or **the picture's lights** : the dots take the colors of a SIDECHAIN layer and light only where it is bright, and **picture behind** shows it dimly. Each dot swells on its own band of the sound. Twenty-one presets; themes Dots of Light and The Picture's Lights. |
` for a new line; OSC and the Agent's `set_text` reach it too). **Show** : all at once, a line or a word at a time, or **letter by letter** (it writes itself, then again). **Place** : in the middle, scattered (each line elsewhere on every drawing) or down the strip. Plain or serif letters, **pin width** from a hair to a gouge, **lean**. The scratch goes through the colored layers of the stock as deep as **depth** says (yellow, cyan, then the clear light), with a soft **halo**. **Ground** : black leader (light words), clear film (they print dark), painted dye blots the words cut through, or **the picture** of a SIDECHAIN layer, darkened like an emulsion. Flicker, grain; the hits of the sound bring the next drawing. Sixteen presets; themes Scratched Words and Words in the Picture. |
| **Grid Drift** | A flat grid whose rows and columns breathe out of alignment, occasionally slipping whole lanes, with sparse filled cells. |
| **Ten Print** | The Commodore one-liner maze : every cell one diagonal, / or \, dealt by a seeded coin-flip. **Reseed ▸** re-deals the lattice on a trigger; audio scatter shivers the maze apart segment by segment. |
| **Particle Drift** | Sparse points carried through a flow direction with capsule trails, wandering inside their cells. **irregular** turns the round points into shapes of their own, no two alike : a soft wobble first, then ink drops, seeds and pollen, torn paper and thin slivers, each turned its own way, its trail sweeping the shape along; **evolve** morphs and tumbles them slowly (0 = frozen). Presets Pollen, Ink in water and Paper scraps show them. |
| **Interference** | Two near-frequency line fields beating into moiré, handled as matte texture (never op-art); the beat crawls at the detune rate. |
| **Column Scan** | Horizontal scan lines vertically displaced by a drifting internal signal; brightness follows the slope. |
| **Ash** | Sparse particulate falling at per-column rates with lateral wander and flicker : near-black particulate weather. **irregular** turns each fleck into a shape of its own (ink drops, seeds, torn paper, slivers, each turned its own way, soft-edged like the round ones), **evolve** morphs and tumbles them as they fall. Presets Torn confetti, Ink drops and Seed fall show them. |
| **Murmuration** | A flock of points steered by one shared, slowly-turning wind field : coherent density waves pass through the crowd. |
| **Filaments** | Vertical strands swaying like kelp, each with its own rate and phase; drift leans the whole bed. |
| **Erosion** | Anisotropic ridged noise advected downward, carving streaks that gather and split : the geological register. `relief` lights it as carved ground (banks up, channels cut in) under one low raking light (`light angle`). |
| **Membrane** | One large soft mass slowly deforming in the dark : a breathing thresholded silhouette shaded by depth. `relief` lights it as a soft body (wrapped light, like flesh or jelly). |
| **Veins** *(native)* | Leaf veins and roots from the space-colonization model of Runions et al. (2005, 2007), the one botanists use to reproduce real leaves. A blade grows from its margin and its fresh tissue releases growth signals; each pulls the nearest vein, veins branch toward fresh signals and a signal goes when a vein reaches it. `kind` : **leaf, open** (it only branches, like a ginkgo), **leaf, closed** (veins meeting fuse into loops, like most leaves), **roots** (down from one to three collars through the soil, pulled by gravity). Widths follow the pipe model (a vein carries all it feeds : thick midrib, hair-thin veinlets). `density` (vein spacing, root collars), `thickness`, `rate`, `blade` color and amount, `cycle` (grown → hold → fade → a new one) and `regrow ▸`. Six presets. |
| **Slime Mold** *(native)* | The transport network of a slime mold (Physarum polycephalum), grown live by hundreds of thousands of agents after Jones (2010) : each senses the trail ahead-left, ahead and ahead-right, turns toward the strongest, steps and lays more trail, and the trail spreads and evaporates. A fine mesh forms within seconds and matures into a web of thin veins that thicken with traffic, prune and reroute; seeded as a `disc` it contracts and then migrates and forages with branching fronts. `sensor` (how far ahead it smells : wider meshes), `sensor angle` and `turn` (wide : cells and foam, narrow : long cords), `decay`, `diffuse`, `agents`, `shape` (scattered / disc / ring), `scale` (kept to the frame height), `contrast`, `glow`, `regrow ▸`. |
| **Mycelium** *(native)* | A fungal colony that really grows (hyphal-tip model) : tips run out from a few spores nearly straight, branch, bend toward fresh ground and fuse into the network where they meet it; the threads eat the soil around them, so the colony advances as a front over a patchy ground, bundles into cords, stalls when the ground is spent, then dissolves and a new colony starts elsewhere. `rate` paces growth and life cycle, `scale` (finer network), `width`, `density` (branching and spores), `front` (bright young edge), `regrow ▸`. `relief` raises the threads off the ground under a raking light. |
| **Swell** | An open water surface seen from above, no horizon : 24 wave trains around the wind `direction`, each at the speed its length gives it on deep water (longer waves run faster), so the sea builds and breaks up instead of sliding. Shaded the way water is : the dark body, a faint sky mirror, the sun's glitter on facets turned to it (`light angle`), whitecaps and wind streaks with `chop`. |
| **Congeal** | A self-referential feedback field: sparse seeds injected, then a domain-warped, decayed copy resampled each frame : material congeals and dissolves. |
| **Slit Scan** | A slit-scan of an internal oscillator : each column is the signal frozen at an earlier moment (time = position), a scrolling time-history. |
| **Ramps** | Clean voltage-style gradient signals (H / V / diagonal / radial / diamond), optionally stepped and drifting : raw material to colorize or key. |
| **Noise** | A **raw noise field** shaped into a matte, the raw material for masks and for the effects that read another layer (Remap, Matte, Lookup, Luma Blur, Displace, Morphogen, Current), like Ramps. **kind** : value (soft blotches), gradient (rolling hills), cellular (cells), cracks (the borders between cells), ridged, billow (puffed, cloudy) or warped (a field folded through itself). **scale** (cells across the frame height), **octaves** (finer copies on top; fractions fade the last one in), **rough**, **seed**. Shaped by **contrast**, **level**, **steps** (posterized bands with clean edges at any size), **invert**, and **focus** : an analytic defocus with no blur pass (each octave keeps only what a blur would leave of it, so the field never aliases at 4K or on the dome; set by hand only, Randomize never touches it). Moves by **drift** along an **angle** and **evolve** (each lattice point on its own slow cycle : it morphs in place, never scrolls, never loops), or on the tempo with **sync** (a new field every bar, 1/2, 1/4 or 1/8, **glide** from a cut to a melt, at most three a second). **seamless** repeats it exactly across the width for the dome's wrap mode; under the full dome (fill) it lies round on the disc and its drift turns round the zenith. **field = map** gives two separate fields in red and green (a map for Remap or Displace), **key** makes the darks see-through. Twelve presets (Soft hills … Key mask), the **Noise Matte** Generate theme (Analog Video Synthesis) and the **Noise Garden** and **Noise Water** themes (Node Workshop), where a hidden Noise steers Morphogen or stirs Current. Per pixel, no state : about 0.3 ms at 1080p, 1.7 ms at 4K and 0.8 ms on the dome at its defaults (warped, the heaviest : 1.2 / 4.0 / 1.9 ms). |
| **RGB Oscillators** | Each channel its own 2D oscillator (waveform × frequency × phase), detuned so colour separates into drifting interference : the analog-video register, kept matte. |
| **Recurse** | Recursive geometry : a shape redrawn into a space shrunk, slightly rotated and shifted off-centre, cascading inward (a spiral, deliberately not a radial kaleidoscope). |
| **Shapes** | Hard-edged primitive fields (circle / ring / bar / cross / triangle), tiled and animatable : a matte source, or a stencil keyed through the A/B mixer. |
| **Op-Art** | Hard-edged optical-illusion fields (waves, grids, moiré, herringbone) with illusory motion : curated and minimal, at home under anaglyph 3D. |
| **Direct Marks** | Hand-drawn direct-film marks : ruled lines, dots or scratches in flat ink, appearing on a gate you can drive from audio (marks on the beat). |
| **Lowercase** | Machine-cut marks on a stepped clock, in nine figures : a **matrix** of cells that subdivide into one to three narrow bars, **blocks**, **bars**, **ticks**, a scan **rule**, a thin **grid**, sprocket **ladders** down the frame edges, one white **slab** with bars cut out of it, and **slant** : full-height bars that each lean their own way (**split** is how far) and cross into X shapes and fans, thin ones and fat ones, dealt and held like the rest. Everything lands on a step and holds; nothing sweeps. It pulses on its own (**rate** up to 120 steps a second, divided by **step**, one deal kept for up to 32 steps by **hold**; every deal a fresh draw, or with **scroll** the same one slid a cell along, a stream of data), and binding its **gate** to a Euclid, a Spastic or an audio transient plays that rhythm instead. **cells** runs to 512 : the grid figures turn to crisp 1-bit static as cells fall below a pixel, and the slab becomes a barcode of about 128 bars. A **sidechain** reads another layer one sample per cell, so a film arrives as a 1-bit halftone of cells on this clock. One accent color marks a regular lattice of cells, and the previous step trails behind as a filmed projection does. Sonify's **Signal** voice reads its marks back as data. |
| **Lattice** *(native)* | A lattice of points in space seen through a moving camera. **form** : a **plane** of dots (a floor seen from the camera's **height**), a **volume** of them the camera flies through (a room of stars), a **tunnel** (the inside of an endless tube of dots, flown down whatever the view, its radius the **height**; with **streak**, a warp tunnel), or a **sphere**, a **torus** or a spiral **galaxy** the camera circles (**tilt** and **turn** place it round the shape, **height** is its distance, low going inside the sphere; **fly** spins the globe, rolls the torus through itself, wheels the galaxy while its points stream out along the arms). On those, the **well** narrows the tunnel into a throat ahead, dents the sphere and pinches the torus where they face you, and swells the galaxy's bulge; **audio** runs round the tunnel's wall (bass at the floor) and out from the galaxy's core. **On the full dome** (fisheye, fill) the Lattice is stretched over the dome like any source, centered at the zenith, but keeps its proportions (the dome spreads a wide frame's width and height over the same circle : the view is kept square there, so a sphere stays round), and the sphere, torus and galaxy stand back to sit in the middle of the dome instead of bending down to its rim. **count** points per side (the lattice keeps its size, so more is denser), **size**, **vary** (a few large and bright), **jitter** (the grid loosened toward a scatter), **irregular** (every point a shape of its own instead of a round dot, on every form : a soft wobble first, then ink drops, seeds and pollen, torn paper and slivers, each turned its own way and held still on the screen while it streaks; far, tiny points keep a simple outline), **evolve** (the shapes morph and tumble slowly, 0 = frozen). The camera : **tilt**, **turn**, **lens**, **fly** (forward forever : the lattice wraps around the camera and its edge always fades, so its end never shows), **spin**. Where it looks, a **well** sinks the plane into a funnel (in a volume it pulls the points into a knot) over **reach**, **ripple** rings out from it (**rings**, travelling at **pace**), **swell** heaves it like a sea, **audio** lifts it with the live spectrum (bass at the heart), and the **sidechain** row picks a layer whose brightness raises the dots where each one appears, so that picture stands up out of the field. **streak** draws each point as the trail of the camera's motion, **fog** fades the distance. Dots are anti-aliased capsules, never under 1.5 px across (a far dot dims instead of shimmering), blended so overlaps never pile into a glow; a transparent **ground** shows the layers below between them. Twenty-three presets (Gravity well, Calm sea, Pond, Starfield, Crystal room, Knot, Warp, Spectrum floor, Low flight, Relief; Warp tunnel, Breathing tunnel, Throat, Globe, Pulse sphere, Inside the sphere, Rolling torus, Pinched ring, Galaxy, Edge-on galaxy; Seed floor, Pollen globe, Spore galaxy with irregular points) and two Generate themes for the new forms (Warp Tunnel, Orbit : its figures now and then made of organic points). Runs on the Background too (sound, no sidechain). |
| **Relief** *(native)* | A drawing in materials with real volume. Every stroke has height : **raise** fuses it into what is there (**fuse** is the fillet), **stack** lays it on top, **plate** is an opaque slab, **press** pushes it in, **erase** cuts away; and when the light turns the whole drawing is lit again, which is the instrument of it (**light angle**, **light height**, **light orbit**, or the Context light path). Eight **brushes** : plasticine, molten metal, carved metal, chips (molded plastic flecked with the palette), fused drops, ribbed metal (**ribs**, **dashes**, following every bend), ink (form from width only, **broken**), soap film, **foil** (a thin sheet pressed flat and crinkled, holographic : **foil rainbow** 0 is a silver holo, **foil flakes** how fine its glitter, **foil glints** how many flakes flash as the light moves). **cavity** darkens the creases where strokes meet and the lines pressed in. **size**, **convexity**, **chaos**, **edge roughness**, **dents**, **grain**, **bevel**, **edge glow**, **shadow**, an **oil film** over anything shiny. **flowing** turns what it reflects into bands of light running by themselves, wrapped round the real volume (**flow speed**, **bands**, **ripple**, and **color split** for a prism along their edges). **mirror** across, down, both, or around up to 32 times. It **draws itself** : wandering strokes, a compass (circles and rules, each from the places the last one made), the moving things or the outlines of the layer picked as sidechain, the sound's hits (**audio**). **sink** and **melt** let what is drawn fade and run, so the page never fills. **sidechain as** : its colors in the strokes, reflected in the metal, or bent through the relief as through glass (with a **glass color split** and a **glass rim**). Draw on the preview with the mouse (undoable, saved with the session) or a pinching hand. |
| **Diffusion** *(native)* | Colors carried on curves spread into a soft gradient. Every curve holds a color on each of its two sides (**two sides** : 0 the same color both ways, a soft line; 1 two colors meeting at an edge), and the picture between the curves is the smoothest field that takes those colors (diffusion curves, Orzan et al., SIGGRAPH 2008), solved again every frame by a multigrid relaxation on the GPU (about 0.5 ms at 1080p on the RTX 4070 laptop), so it moves as the curves move. **Draw** on the preview ([Clicking the preview](#clicking-the-preview)) with the **tool** : **pencil**, **line**, **arc** (bowed by **arc bend**) or **circle** (press at its center); **line width** is the band of solid color a curve lays before it spreads, **draws in** each color in turn or always one, **strokes drift** sways what you drew. A mouse stroke is one undo step and is saved with the session; a pinch draws live. **clear ▸** removes the drawn strokes. **curves from** adds curves of its own : **wander** (soft loops, arcs and bowed lines drifting, **how many**, **speed**, **new curves ▸**), the **people** in the layer picked as **sidechain** (their outline, found by the same body model as the Silhouette effect : a color inside, one outside, **people** 1-4), the paths its **moving things** leave (the Synth's finder : **sense**, **path length**, each path dissolving from its tail) or its **contour levels** (**contour levels** 2-12 : a vectorized, shifting map of that picture, cut in its own range of brightness); until the people, the moving things or the contours give curves, the wandering ones stand in (never a dead black frame); **picture colors** gives those curves the layer's own colors (a dark one raised toward the palette's). Four **colors** in a ring (**along the curve** : how much a curve's color changes end to end, **colors wander** : the ring turns slowly), a **ground** and its opacity (at 0 the gradient floats over the layers below). **reach** : how far a color travels before the dark ground takes it back (low : halos close to the lines; 1 : the whole frame one gradient). **soften** blurs the edges, **linger** lets the field follow its curves slowly, **detail** the size it is solved at (360, 540 or 720 rows, bounded, so the cost is the same at 4K and on the dome). Its character keeps it in Palinopsia's dark, matte world by default : **darkness**, **matte** (less color, highlights bent over like paint on paper), **bands** (the gradient in steps), **grain**, and **audio** (it brightens with the level). On the full dome (fill) the view is kept square, the wandering curves stay in the middle. Fourteen presets (Ash and ochre, Slate dusk, Oxblood, Moss, Bruise, Banded, Hard edges, Wide field, Floating, Contours, Picture contours, Around the dancer, Paths of light, Slow breath), the **Gradient** master chains (Soft Dust, Afterimage Field, Dots in the Dark, Gradient Riso) and four Generate themes (Soft Field, Contour Field and Gradient Wake in **Living Surfaces**, Aura in **Film Wall**). Runs on the Background too (no sidechain there). |
| **Dividing Cells** *(native)* | A mass of cells that feeds, splits and folds into coral, gut and brain forms, grown on the GPU after Andy Lomas's published model (Cellular Forms, AISB-50, 2014). Every cell is linked to the cells it touches, in a closed sheet (**form : mass**, a ball at first) or a closed line (**membrane**). Each moment a cell moves part of the way toward three targets, with no momentum : its links' rest length (**spring**), the flat place among its linked cells (**planar**) and out along the sheet where its links are squeezed (**bulge**), and is pushed off by every cell inside **reach** it is not linked to (**repel**; without it the folds pass through each other). Each cell gathers food (**feed from** : **chance**, a little at random everywhere, so it folds like a brain; **light**, where the light reaches it, so it buds toward the light; **sound**, while the sound plays; **picture**, the brightness of the layer picked as **sidechain** where the cell shows) and passes some along its links (**share food** : low and only the lit cells grow); past **split at** it splits in two : the links on one side of a plane of cleavage go to the daughter, the two on the plane link to both. **growth** sets how fast food builds up; the sound's hits feed every cell at once (**hits feed**) and make them swell (**throb on hits**). **Drag on the preview** to move the light ([Clicking the preview](#clicking-the-preview)), or set **light** (the middle : from the camera; the edge : from the side and a little behind); the mass is lit by that same light, with its **shadow**. When it reaches **max cells** (2,000 to 500,000) it holds for **hold** seconds, fades and starts again from a small seed, or holds for good (**when full**); **new seed ▸** starts again now, **freeze** stops it. Drawn as lit **balls** or a **sheet** of discs along the surface, in **wax** (the light wraps round), **clay** (matte, the folds dark), **wet** (a sharp highlight) or **x-ray** (the cells added up through the whole mass, like a microscope); seven **palettes** from the first cells (deep) to the newest (light), **color by** generation, food, age or the sidechain's colors; **cell size**, **rim light**, **back glow**, **ground**. The camera orbits and follows the mass as it grows (**turn**, **tilt**, **zoom**, **spin**, **sway**; the membrane turns in its own plane), its first frame already a ball of 642 cells. The membrane is held flat by **keep flat** (less and it ruffles out of its plane). Twelve presets (Budding toward the light, Brain folds, Coral membrane, Ruffled coral, Gut, X-ray tissue, Moss bud, Ember on the beat, Cells of the picture, Dense brain, Bone sponge, Lilac x-ray line), the **Cells** master chains (Specimen, Afterglow Growth, Cell Print, Wet Tissue) and four Generate themes in **Organic / Reaction-Diffusion** (Budding Mass, Coral Membrane, Brain Folds, Grown on the Beat). On the full dome (fill) the view is kept square and the camera stands back so the mass sits in the middle. |
| **Terrain** *(native)* | A picture raised into a solid landscape and seen across. The layer picked as **sidechain** (or, with none, a land of its own : **own land** rolling hills, ridges, dunes, a crater or islands, its **land scale**, **evolve** to let it change shape slowly) becomes the height of the land, **raised by** its **depth** (with the depth engine on AI the model reads THAT picture, as for the Point Cloud; with depth off its brightness stands in), its **brightness** or its **darkness**, over **height**. Or **the sound** raises it, no layer needed : each moment of the spectrum is laid down as a strip of land at the camera's feet (bass to the left, treble to the right, the loud bands rising into hills, **sound gain**) and moves away toward the horizon at **sound speed**, the land jumping forward on the hits (**surge on hits**). **smooth** rounds it (a silhouette needs a lot to become hills), **peaks** draws summits up out of a mass, **rock** breaks the raised land into ridges, **settle** lets a flickering film move the land calmly. **terraces** cut it into stepped levels (a count between two whole ones slides the steps, so it can be modulated), **sharpness** from soft steps to flat treads and cliffs, **contour lines** on the steps (every fifth one bolder; **line width**, **line color**). Its colors : the picture's own, a **ramp** by height (earth, snow peaks where snow can lie, topo map, night, desert, lava glowing in the low ground, paper : a model cut from card) or both (**picture to ramp**). A sun (**sun angle**, **sun height**, **sun color**) casts soft shadows across the land (**shadows**), the sky fills them (**ambient**, **shadow color**), the hollows darken; **haze** thickens toward the **horizon**, under a **sky** whose **sky opacity** at 0 lets the layers below through. **water level** floods it with a lake (**water color**) that mirrors the sky and the hills (**reflection**, **ripples**), with a line of foam at the shore. **oil on the water** spreads a black slick over the lake (it grows toward that coverage at **slick spread**'s pace and drifts with the water) : black and calm where thick (the oil damps the ripples) with the sun's glint and the sky in it, the petrol rainbow at its thin edges (the same thin-film colors as Slick), gathering along the shores and lapping at them, a dark wet line on the beach above. The camera : **tilt** from grazing across to the horizon to straight down like a map, **turn**, **camera height** (it rises over the peaks it meets instead of entering them), **distance**, **lens**, **spin**, **sway**, and **fly** forward (or back) over an endless field : **beyond the edge** the picture is mirrored (seamless), repeated, or one island on a plain. Drag on the preview, pinch, or let the Room's people stand in it (**room people**) : **the hand** presses the land down, raises it or spreads it apart (**hand strength**, **hand size**), and it **heals** back over seconds (**restore ▸** at once). Drawn by a height-field ray march per pixel at the composition's size, walking a pyramid of the highest points so a ray skips whole empty cells; far away the land is read from coarser levels and the steps soften, so flying never shimmers. About 3 ms a frame at 1080p and 5 to 9 ms on the 4096 dome (2048² composition) on the RTX 4070 laptop, 60 fps on both. On the full dome it is stretched like any picture, the view kept square. Sixteen presets (Ridges, Figure as mountains, Topo map, Snow peaks, Night valley, Flying over the picture, Desert dunes, Moon crater, Islands, Lava fields, Paper model, Terraced hillside, Pressed by hand, Raised by depth, and for the slick Oil on the lake and Black coast), the **Landscape** master chains (Survey Print, Aerial Film, Night Flight, Engraved Map) and four Generate themes (Raised Land in **Space**, Endless Land and Black Tide in **Cinematic / Atmospheric**, Survey Map in **Minimal / Structural**). |
| **Point Cloud** *(native)* | A picture lifted into space as points. The layer picked as **sidechain** (or, with none, a picture of its own : **picture** a lit globe in bands, dunes, rings on water) becomes up to 640,000 points (**points**), each carrying the picture's color where it sits, **raised by** its **depth** (with the depth engine on AI the model reads THAT picture, not the whole frame; with depth off its brightness stands in), its **brightness** or its **darkness**, over **depth**. When that layer shows a **Model** or a **Grid Mesh** (in the slot its A/B crossfade shows more), **depth** is the object's own, exact depth, the same frame, its TRUE DEPTH on or off, and the depth AI is never started for it : each point reads the object's depth picture under it, the edge texels off the object left out, and where the object is not there are no points (never a flat sheet behind it); the sidechain row says which depth it uses (**depth : the model's own**, **depth : the depth AI**, or **depth off : raised by brightness**). Measured : the points' heights against the Model's depth under them, mean difference 0.0026 (under one 8-bit step), 0 points off the object. **picture : a file** turns a 3D file into the points, whatever the sidechain : open it in the Inspector's **file** row (shown only then : **open…**, **↻**, **×** back to the globe) or drop it on the layer's A / B row. It reads what the Model reads (glTF, OBJ, STL, PLY and splats, LAS / LAZ, XYZ / PTS, with the same reader) : a scan's points, a mesh's vertices, and where a mesh has fewer than the budget, points laid at random over its surface by area, so a twelve-vertex icosahedron still gives a dense, even cloud; colored by its vertex colors or its texture, up to the 640,000 points, centered and framed. It keeps every look and motion of the cloud (shape, size, fog, scan, splash, wind, the hand parting it off the object) and is **held in the hand** like the Model : a drag on it turns it any way, the wheel brings it nearer ([Clicking the preview](#clicking-the-preview)). The file rides on the slot : sessions, scenes, **Session media**'s collect and relink keep it. Every point keeps its place in the picture as it changes (a home dealt once from its index : **jitter** loosens the grid, never moves it), so a film recolors and re-raises the points without a shimmer; **settle** smooths the relief over seconds, **stipple** thins the dark parts out by a threshold of each point's own (they fade, in place). **size**, **shape** (square, round, soft), **fog**, **brightness**, **ground** (its alpha 0 : the layers below between the points). An orbiting camera : **turn**, **tilt**, **distance** (1 : the flat picture fills the frame's height), **lens**, **sway** (a slow drift round it) and **spin**. **Splash** throws the points out along directions of their own (most a little, a few far : **how far**) on the sound's **hits**, every beat, two beats, a bar or two bars, or only on **splash ▸**, then **gathers** them back home on an eased arc while a slow flow stirs them. **Wind** : past a line across the picture (**line at**, **line angle**) the points leave, blow away, thin out and form again (**gusts**), more of them the farther past the line, with a ragged edge. Drag on the preview, pinch, or let the Room's people stand in it (**room people**) : the points part round the hand (**hand parts**, **hand size**), heap up at the rim, and close again when it lets go. **Scan** sweeps a plane through the depth that brightens and swells the points it crosses (**scan period** or **scan sync**). Drawn as depth-tested points in a multisampled buffer, round and soft ones anti-aliased by their coverage, straight alpha out. On the full dome it is stretched like any picture : the view is kept square so it stays round, and the camera stands back so it sits in the middle. 640,000 points at 60 fps on the RTX 4070 laptop (1080p). 640,000 points of a file at 60 fps at 1080p and on the 4096 dome (2048² composition). Nineteen presets (Lifted, Sand on the beat, Floor, Orbit, Wearing away, Scanned, Dust, Bas-relief, Dunes in the wind, Rings, Brightness relief, Hands in smoke, Burst on the bar, Ink on paper; on a Model's own depth Model in points and Sculpted relief; for a file Scanned file, File in the wind, Model on the beat) and the Generate themes Lifted Picture, Sand on the Beat, Wearing Away and Object in Points. |
| **Strata** *(native)* | A place as a scanner sees it, a cloud of points, taken apart and put back together by the sound. The **cloud** is one of four places it carries (a **colonnade** ruin taken back by plants, a **grove**, a **cliff** in layers of sediment, a **nebula** of gas and dust), **a file** you open in the Inspector or drop on the layer (a scan or a model : PLY, LAS, LAZ, XYZ, PTS, OBJ, glTF, STL : a phone's LiDAR, photogrammetry, survey and science data; up to four million points; a textured model's points take its texture's colors), or **the picture** (the layer picked as **sidechain**, lifted by its **depth** with the depth engine on AI, or its brightness or darkness, over **depth** and **settle**). A place is laid out the first time it is asked for (a quarter second) : meanwhile one already made, the colonnade at first, stands in. **structural** runs from the points in their own colors (natural) to the **ink** color, finer points and stronger **links** (thin lines from each point to its two nearest neighbors, over about 30,000 of them). **Sections** cut planes through the cloud (**cut along** across, height, depth, around the center or from the eye; **cuts**, **cut width**) : the points in a cut are lit in the ink, the rest dim (**between**), and the cuts **sweep**, free or on the beat (**sweep sync**). On the sound's **hits**, the beat, two beats, a bar or two bars, or only on **break ▸** (and the OSC event `break`), the cloud **breaks** into blocks (**block size**) : a share of them (**blocks moved**) jump along an axis (**break along**), **hold**, and are put back over **rebuild** seconds, in **rebuild steps** or smoothly; a broken block can show its structure (**reveal**), and a hit can **cut** the whole picture to the other state for a moment (**cut length**). **Erode** takes points away from the top, the bottom, one side or anywhere; **voxel** snaps them to a grid. **Panels** split the frame into two to four views side by side, from **other angles** (**angle apart**), in the **other state**, cut along **other cuts**, or all three, with a **gap** between them. An orbiting camera (**turn**, **tilt**, **distance**, **lens**, **sway**, **spin**), **fog**, **brightness**, **ground**. Eleven presets (Ruin, Survey, Grove in slices, Strata on the beat, Nebula, Data sky, Triptych, Eroded cliff, Hard cuts, Lifted picture, White plan). The idea is credited in THIRD_PARTY_NOTICES (part 6). |
| **Grid Mesh** *(native)* | A shape made as a **grid** of vertices (**grid x** × **grid y**: sphere, torus, cylinder, open cylinder, cube, open cube, plane, circle, cone, capsule), deformed by a still **noise** field it turns through, and drawn in one of twelve **draw modes** : a lit surface, a wire cage, a cloud of points, rings, ribbons and scribbles, a burst of slivers or shards. **tri grid** and **quad grid** draw its surface; **points**, **lines**, **line strip**, **line loop**, **triangles**, **tri fan**, **tri strip**, **quads**, **quad strip** and **polygon** read each **row** of the grid as a list and join it as that mode joins any list : a line strip draws each row as a line (rings on a cone seen end on, stripes on a plane, scribbles once the noise tears it), a fan or a polygon throws slivers from each row's first vertex, quads and quad strips cut it into shards. The round shapes (sphere, torus, cylinders, cone, capsule) have their axis toward the camera, and the cube is a square tube whose rows walk its outline from the top-left corner, as the classic grid shapes are made. **front** and **back** draw each side of every triangle filled, as its lines or as its points; **line width** and **point size** (square) in pixels at 1080 rows. The deformation : eighteen noises (saw, distance, sine, cell, checker, distorted, gradient, simplex, Voronoi, value cubic and convolution, sparse convolution, fractal mono and hetero, multifractal, hybrid and ridged multifractal, turbulence) fill a field on its own **noise grid** (20 × 20), brought to 0..1 and scaled by **noise gain**, which multiplies every value of the shape (position, texture coordinate, normal and color alike) on that grid, the shape resampled to it and back by the nearest cell (vertices repeat or drop : the steps), then crossfaded with the plain shape by **deform** (past 1, beyond it). **noise scale**, **noise x / y / z** move and size the field; **turns in noise** (on) spins the shape inside the still field so the deformation changes as it turns; **noise in color** keeps the gray patches the noise leaves on the vertices' colors. **audio** swells the deformation with the sound's level (up to 2 more deform, quick to rise, slow to fall); **hits** moves the noise field to a new place on each onset, so the shape is torn anew on the beat. **skin** wears the layer picked as its sidechain in place of its color, **wrapped** by the grid's own texture coordinates (the noise multiplies them too, so the picture tears and smears with the shape; **skin tile**, **skin scroll**) or **from the front**. **true depth** hands its real depth (nearest white) to Parallax, Pulfrich and Luma Blur's depth focus, as the Model's does (off by default). **spin axes** (still, one, two or all three, all ×2) and **spin speed** turn it; **shape x° / y° / z°** and **stretch x / y / z** set it inside the noise; **size**, **tilt**, **turn**, **roll**, **x**, **y**, **distance** and **field of view** after it. **In hand** : a drag on it in the preview turns it any way, the wheel over it brings it nearer or sends it away ([Clicking the preview](#clicking-the-preview)). Two lights (**light 1 / 2**, **around**, **height**) and **ambient**; **diffuse** : **matte** (Lambert's cosine law), **rough matte** (Oren-Nayar, by **roughness**), **toon**, **dark rim** (Minnaert, by **darkness**); **shine** : **soft** (Blinn), **sharp** (Phong), **toon**, **satin** (isotropic Ward), **glaze** (Cook-Torrance, brightest at grazing angles); with **color**, **specular color**, **shininess**, **emission** and **ambient color**. **blend pieces** and **blend as** set how its own triangles, lines and points pile up over a transparent ground : **normal**, **add**, **screen**, **lighten** (the brighter wins), **exclusion** (crossings cancel), or **factors** : the classic GL blend factors (**source factor**, **dest factor**) for the experts; **depth test** (off : the pieces show through each other); **level**. Drawn without multisampling, so its edges stay hard. Under the dome's fill it keeps a square view and stands back, round in the middle. The dice deal the shape, the grid, the draw mode, the noise, the material and the plain blends, never the camera, the lights or the raw factors. Its first eight presets, **OCTOCOSME 1** to **8**, are the eight looks of the OCTOCOSME visuals' mesh bank, value for value (they keep their numbers for OSC recall and leave x / y alone; see [the OCTOCOSME session](docs/sessions/OCTOCOSME.md)); the general looks follow (**Wire cage**, **Ribbon scribble**, **Shard burst**, **Toon torus**, **Noise blossom**, **Torus of points**, **Cone rings**, **Dark rim capsule**, **Glass slivers**, **Chalk cube**, **Sound blossom**, **Worn skin**, **Deep shards**, **Stepped capsule**). Master chains in the **Mesh** group; Generate themes **Mesh Scribbles**, **Shard Garden**, **Torn Skin** and **Sounding Mesh** (Objects). |
| **Living Brushes** *(native)* | Painting where every stroke keeps living. Each stroke **replays its own gesture** forever, with the timing it was drawn with (slow where the hand was slow, quick where it flicked) : in **loop** it draws itself again from its start, **holds** whole, lifts off from where it began and **rests**, then starts over; **back and forth** draws it out and takes it back; **stay** keeps it drawn and only its bristles move. **tail** keeps the whole stroke behind its head, or only a length that travels along its path; **replay speed** (also the sway); **sync** gives every loop a whole number of **beats** or **bars** at the tempo and lands its drawing on one, so a page of strokes painted by hand plays in time; **freeze** stops the loops where they are. Paint with the mouse on the preview or a pinching hand ([Clicking the preview](#clicking-the-preview)), or let it paint : **draws** on **wander** (a hand sweeping curves by itself : **how often**, **pace**, **curve**), **moving things** (the moving things of the layer picked as sidechain, each painting its own stroke, **sense**), **people** (each wrist of the people the Room tracker follows, see [Body](#body--embodied-control-key-b)) or **pen** (a pen at **pen x**, **pen y** that modulators move, painting while **pen down** is on : two LFOs make it a figure that keeps drawing itself); **stroke length** cuts their strokes so each becomes its own loop; **stroke ▸** paints one sweep now. Three **brushes** : **bristle** (a loaded brush, its hairs side by side, landing narrow and lifting, running **dry** into streaks toward the end of the stroke), **wisp** (a few fine hairs that fan out behind the head, **wisp spread**, and curl there) and **crosshatch** (short ticks laid along the stroke as the head passes, at one **hatch angle** and its square, or turned to the stroke), or **any** (each stroke its own); **size**, **density** (bristles, wisps, hatching), **sway** (the bristles wave and the ticks tremble while they replay). **paint** : the five colors (one, any or each in turn), the **picture** of the layer picked as sidechain (the strokes are a window onto a film), or that picture **carried** (each bristle drags the color under where its stroke began); **paint opacity** (strokes over strokes show through a little), the **ground** and its opacity : at 0 the strokes stand on transparency, over the layers below, or read as a painted mask by a **Matte** on another layer (matte channel alpha). Paint over paint, never added light : the brushes stay matte (glowing brushes were left out on purpose). **strokes alive** keeps up to 48 : a new one lifts the oldest away. A fresh pick that nothing has painted on yet (by hand, moving things, people, pen) starts on a page of guest strokes, each lifting away as one of its own begins (**clear** gives a blank page). A mouse stroke is one undo step and is saved with the session and its scenes, which reopen the same living strokes; **undo stroke ▸** takes back the last one (as Ctrl+Z), **clear ▸** takes them all. Every frame draws only the part of each stroke that shows, one quad per bristle per segment, so the cost never grows with what was painted before. On the full dome (fill) the view is kept square, so a dab stays round, and a click on the dome preview paints under the cursor. Twelve presets (Ink sketch, Dry oils, Smoke wisps, Ink hatching, Night hatching, Window onto the film, Carried colors, On the bar, Back and forth, Painted mask, Calligraphy, Traveling worms), the **Living Brushes** master chains (Wet Paint, Running Paint, Brush Print) and three Generate themes (Living Strokes, Painted Film, Hatched Paper in **Living Surfaces**). |
| **Model** *(native)* | A 3D object turning in front of a camera, the first piece of Palinopsia in real 3D. **shape** : fifteen built in, made in code with their normals and texture coordinates (sphere, torus, cylinder, open cylinder, cube, open cube, plane, disc, cone, capsule, the five regular solids : tetrahedron, cube, octahedron, dodecahedron, icosahedron; and a trefoil knot), **segments** for how finely the round ones are made (on the flat-faced solids it cuts each face finer for the wobble), **tube** for the torus and the knot; or **file** : a model you open in the Inspector's **model** row (**open…**, **↻** read again, **×** back to the shapes) or drop on the layer's A / B row. It reads **glTF 2.0** (`.glb`, or `.gltf` with its buffers and images embedded or beside it : base color, its texture, vertex colors, the node transforms), **OBJ** (with its MTL colors and first color map), **STL** (binary and text; Z up is turned to Y up) and **PLY** (text and binary, vertex colors; a file with no faces is a point cloud, drawn as points; a Gaussian splat is read as colored points, its nearly clear splats left out), and scans : **LAS** and **LAZ** (LAS 1.0 to 1.4, its RGB or its intensity), **XYZ** and **PTS** (text, with colors or an intensity). Readers of our own, on a thread of their own : a 200K-triangle GLB is read in about a fifth of a second. Any model is centered and sized to fit, all its meshes merged; one without normals gets smooth ones that keep its sharp edges (40°); its faces are turned over if they run against its normals. Up to 2 million triangles (4 million points, every other one past that); glTF compressed with Draco or meshopt is refused with that reason (export it again uncompressed). The file rides on the slot, so it travels with sessions and scenes, and **Session media** lists, relinks and collects it with the files it reads beside it. **look** : **solid**, **wireframe** (every triangle), **edges** (its sharp creases past the **crease angle**, its open borders, and its outline as it turns), **points** (each vertex a small lit bead, bigger nearer), **solid + edges**; **line color**, **line width** and **point size** in pixels at 1080 rows, kept at any size; **hide far lines** for a drawing's hidden lines. **material** : the materials Relief and Inflate share (**clay**, **plastic**, **metal**, **brushed metal**, **chrome**, **soap film**, **foil** with its **rainbow**, **flakes** and **glints**; **flowing** bands and an **oil film** over the shiny ones), plus **glass** (bends the skin layer, red least and blue most, or is clear in the middle over nothing), **matcap** (a lit sphere read by the surface's normal : pearl, red wax, jade, bronze, toon), **flat** and **normals**. **cavity** darkens its creases, **facets** lights each triangle flat. **crude coat** covers it in crude oil over whatever it is made of (0 : the material shows, 1 : coated all over) : near-black with a deep wet shine where the coat is thick; where it thins (its lumps, and its edges as they turn away from you) the material beneath shows under the petrol rainbow (**crude sheen**); **crude drips** run down it in streaks, down on the screen however it turns. The shading takes the view into account (each point's normal and lamp turned toward the camera), so the studio the metals reflect sits right on a 3D object. **turn**, **tilt**, **roll**, **spin** (around **spins** : upright, across, toward you or tumbling), **distance**, **field of view**, **x** and **y**, **size**; **in hand** : a drag on it in the preview turns it any way, the wheel over it brings it nearer or sends it away ([Clicking the preview](#clicking-the-preview)); **wobble** bends its surface (a plane becomes a sheet in the wind; hard edges open a little), **audio** swells it with the bass and roughens it with the mids. **light angle**, **light height**, **light**, **ambient**, **fog**. **Skin** : the Inspector's **skin** menu picks a layer it wears (its sidechain; a muted layer still feeds it), **picture** mixes it in, **picture as** **wrapped** (by its texture coordinates, with **repeat** and **scroll**), **projected** from the front, **reflected** in it, or **as matcap**. **ground** and **ground opacity** : at 0 (the default) the layers below show all around it. **true depth** (on) : its real depth goes to the depth readers in place of the depth AI (see [Depth (2.5D)](#depth-25d)). **Shatter** (fragments and dust) : it breaks into its triangles and comes back together. **break on** : **by hand** (only **broken** and the trigger), the sound's **onsets**, or the **beat** every 1 or 2 beats, 1 or 2 bars (the shared beat clock, so Ableton Link's bars while it is on); **shatter ▸** breaks it now (a MIDI note, an OSC message or a Body rule can fire it, at least half way). **shatter** is how hard a hit breaks it; **broken** holds it broken by hand, 0 to 1, to modulate for slow dissolves (the hits add to it). Each shard flies out along its own face (**throw**, most a little and a few far), strays from it (**scatter**), turns round its own center and tumbles while it is out (**shard spin**), falls or rises the further it is broken (**gravity**, down on the screen however the object turns) and drifts on a slow air (**drift**), then gathers back home over **gather** seconds (out at once, hanging a quarter of it, then eased back). **crumble** lets the shards go one after another, and come back in the same order. **dust** : the share of the shards that, past **dust at**, shrink into a grain (**dust size**) that hangs and drifts, then grows back as it gathers. It works on the built-in shapes and on files, in every look : the wireframe and the edges follow the faces they border (an edge splits in two as its faces part), the points look's beads fly each on their own and shrink to dust, and the true depth follows the shards. All of it in the vertex shader, from the triangle's corners read back from data textures : the 199K-triangle test file shatters at 60 fps at 1080p. While nothing is broken, the mesh draws exactly as before. On the full dome (fill) the view is kept square and the object stands back, round and in the middle; it is never re-projected. Twenty-seven presets (Chrome knot, Glass icosahedron, Wire sphere, Points torus, Picture sphere, Clay capsule, Foil dodecahedron, Soap bubble, Red wax torus, Toon cube, Blueprint, Wavy sheet, Normals tumble, Liquid capsule, Jade cone, Hears the room, Deep knot, The file in clay; and for the shatter Breathing glass, Beat shatter, Dust on the bar, Shards on the kick, Slow dissolve; and in crude Crude knot, Half drowned, Dripping crude, The file in crude), the **Objects** master chains (Object in Depth, Pulfrich Object, Shallow Focus, Object Trails) and ten Generate themes (Chrome Idol, Wire Study, Second Skin, Glass Object, Point Cloud, Fragments, True Depth, Crude Idol, Object in Points in the **Objects** family, Object Overhead in **Dome**). Runs on the Background too (no skin there). |
| **Fur** *(native)* | A coat of real hairs under a studio lamp, up to a million and a half, that you can brush. Drag on the preview and the nap lies the way you combed it, the marks showing as on velvet (the light depends on each hair's direction against the lamp, light one way, dark the other), then it heals back over **heal** seconds; at the end of that slider they stay. A click parts the coat. **length**, **hairs**, **thickness**, **clump** (tufts), **curl**, **wild**; **grows toward**, **lies flat**, **whorls** for how it lies. **wind** breathes through it, **gust** sends fronts across, **spring** sets how much it swings back. **audio** : the mids gust through it, hits can re-part it. **marks** : spots, stripes, patches. **sidechain as** color, or **grows on it** : the hair only grows where that layer is bright, so letters or a silhouette come out furry. **skin opacity** 0 stands the hairs on the layers below. On the full dome the hair grows out from a crown at the zenith. |
| **Sand Plate** *(native)* | Sand on a vibrating metal plate : a grain bounces where the plate moves and rests where it stands still, so up to a million grains gather along the still lines of the note it rings at, in looping figures, thick at the crossings, a few strays between (Ernst Chladni's figures, on a plate that is never quite perfect). **order** is how many cells across, **tones** how many modes ring at once, **warp** how far it strays from the textbook symmetry; a new figure every so often, on the beat or on **redraw**, the sand dancing off to it over **glide**. **shake** narrows the lines and throws the loose grains about, 0 rests the picture; **line width**, **strays**, **uneven** (lines running thick on one side), **tilt**. **audio** : the loudest frequencies pick the modes, redrawn on the next accent, and the level shakes the plate, so silence rests it. **rotation** turns the plate either way, up to half a turn a second : the figure and the resting sand go round with it, grains in the air slip behind, and spun fast the sand flies off in spiral rings to land again as fresh sand. Seven **surfaces**, each with its own hold on the sand : black steel, spun metal, rust, slate, black glass (it slides, thin lines), paper, felt (it snags, wide fuzzy bands). **shape** square or round (diameters and circles). **plate opacity** 0 leaves only the sand, over the layers below; **sidechain** colors it from another layer. A click on the preview rings the plate, a drag runs a finger through the sand. |
| **Marbling** *(native)* | Paint floating on water, as in marbled paper (ebru) : flat colors with crisp, smooth edges. Every new drop pushes the paint already on the water out of its circle, so older drops become rings, crescents and lobes around it, and **crowding** sets the old law of the bath : the more paint on the water, the smaller each new drop spreads. Built on the closed forms of mathematical marbling (Lu, Jaffer et al., 2012) : a drop, a tine line and a vortex are maps of the whole water that keep every drop's area, so nothing overlaps or tears; each drop is an outline of hundreds of points, filled on the GPU with a stencil pass into a 4x multisampled buffer, crisp at 1080p, 4K and on the dome (60 fps with 500 drops and 90K points, measured at both). The outlines are sampled no finer than the picture can show (about 9 px between points at 4K and at 1080p alike, finer at sharp tips), so a 1080p picture carries about half the points of a 4K one. When the water cannot keep up (the dome or 4K on a busy computer), it draws its long flat edges with fewer points, never coarser than 1080p, while curves, small drops and comb tips keep every point; if that is still too much (every setting at its top on a slow computer) it holds less paint, down to half the budget; it goes back to all of it when there is time. **evolve** (default 0.3) carries the paint on slow currents (**currents** is their size), with a **comb** raked across now and then, back, then crosswise (**comb spacing**, **comb angle**), and a **swirl** drifting over the water; 0 is still water and the picture holds. **auto drops** land by themselves (per second, or on the beat with **sync**), **audio** drops them on the sound's onsets, bigger when it is louder; **drop size**, **size spread**, **spread time** (how long one takes to open). **drop ▸** one at a random place, **sprinkle ▸** a handful (**sprinkle count**), **clear ▸** the water emptied in a short dissolve. The **points budget** counts points as a 4K picture samples the outlines (a smaller picture keeps the same drops in fewer points : at 1080p the default 60K is about 30K); past it the most stretched of the older drops dissolve into the water (quicker when a full comb stretches drops faster than they can fade), and a drop combed or swirled into a sliver thinner than half a pixel dissolves too, so it runs for hours at a steady cost. Six colors in turn or at random (**colors**, **order**) and the **water** (its alpha lets the layers below through : the **Glass** preset floats the paint over another layer). **Click the preview** to play on it ([Clicking the preview](#clicking-the-preview)) : the **click tool** drops (click : a drop, hold : keep pouring it, drag : a trail of drops), combs (drag a stylus through the paint; shift-drag : a five-tine comb at the comb spacing) or swirls (press, then circle round the point). The drop ▸, sprinkle ▸ and clear ▸ triggers are Body and MIDI actions like every loaded trigger. On the full dome (fill) the view is kept square, so drops stay round. Twelve presets (Classic bath, Tulip, Combed stone, Night water, Still water, Whirlpool, Tide, Glass, Rain, On the beat, Ink rings, Big pours), the **Marbled paper** master chains (Endpaper, Inked Edges, Rippled Bath, Riso Print) and two Generate themes (Marbled Paper, Night Bath). |
| **Automata** *(native)* | A page of an unknown script. A grid of glyphs (**columns** × **rows**, 1 × 1 for one big glyph up to 12 × 8), each one a **cellular automaton** : cells alive at random (**density**, thinner toward the edge, an empty **margin**), then **smoothing** steps where a dead cell is born with at least **birth** live neighbours and a live one stays with at least **survival**, all on a grid of **cells across** (16 to 64) and **mirrored** by its **symmetry** (mirror, mirror up-down, four-way mirror, half turn, quarter turns, none, or **mixed** : each glyph its own), so it reads like an insect, a rune, a letter. **split** opens a gap along the mirror lines (the glyph in two or four pieces). Thin circuit **traces** grow out of the body's edge on a lattice, running straight and **bending** by 45 or 90 degrees (never back inward), several side by side (**parallel**, 1 to 4), for a **trace length**, ending in round **pads** (some rings); **frames** is the chance of a rectangle or an octagon of traces round a glyph, sometimes doubled, with corner pads. **signals** run along the traces from the body to the pads. The cells are smoothed on the GPU (**edges** : 0 hard pixels, 0.5 cut corners, 1 round, from a cubic B-spline) and cut at a threshold with an exact edge, so a glyph stays sharp at any size, a 4096 dome included; **boldness** thins or thickens every body without writing it again. **look** : **solid**, **outline**, or a **dot matrix** (**dots across**, **dot size**). New glyphs come by **new glyphs / s** (or one on each 16th, 8th, beat, 2 beats or bar with **sync**, Ableton Link included), on the sound's **hits**, by a click on a glyph, **new glyph ▸** or **new page ▸** (the whole page, glyph after glyph, never all at once), in an **order** (random, reading order like a page being typed, a diagonal wave), each **morphing** from the last over the **morph time** : **cut**, **melt** (one shape flows into the other), **dots** (it breaks into a dot matrix whose points fly to the new shape), **scan** (a line wipes the new one down) or **regrow** (the old erodes, the new grows); its traces draw back in and grow out again. A cell never flips faster than about three times a second, so a fast rate never strobes. **vary** makes every glyph its own (density, birth, traces, split, frames), by chance or as a gradient **down the rows** or **across the columns**. **breathe** swells and thins each glyph on its own; **audio** swells them all with the level and speeds the signals. **sidechain** : another layer's brightness behind each glyph sets how bold it stands (dark : none), so the page becomes that picture written in glyphs. **layout** : the page, the page with a **history** strip of the glyphs each new one replaced sliding along under it, or the newest glyph **big** beside the page. **ink**, **paper**, **paper opacity** (0 : the glyphs alone over the layers below), **invert**, **hue spread**. **script** is the seed : the same script and settings write the same page, so a session or a scene recalls it. Changing what makes the glyphs (density, detail, birth...) writes each one again from its own seed, melting into its new shape, a few cells a frame. Written in the frame it appears (and built once at launch by the prewarm), it never opens on a black or held frame. On the full dome (fill) the view is kept square and the page stands back toward the zenith, clear of the rim. Thirteen presets (Alien page, Single rune, Circuit insects, Dot-matrix morph, Typewriter, Rune history, Blueprint, Pixel runes, Seals, Swarm sheet, Signal board, Listening glyphs, Gradient script), the **Script** master chains (Afterglow Script, Printed Glyphs, Split Signal) and three Generate themes (Alien Script, Rune Morph, Written Picture). |
| **One Line** *(native)* | A picture redrawn as **one continuous pen line** that never lifts, trembling a little like a hand-drawn animation. The picture is another layer by **SIDECHAIN** (a film, the camera, Text, another source : a dancer becomes a live drawing; mute that layer to see only the line; its levels are stretched from its 5th to its 95th percentile, so a subject on a grey ground still gathers the line), or its **own picture** (a moon whose light turns, a face, a dancing figure, a spiral, ripples, each moving at **picture motion**) when there is none or that layer goes dark, so it never draws nothing. **Dots** (200 to 12,000) are placed where the picture is light (**dots in the dark** : where it is dark), with **contrast** and a **threshold**, and spread evenly through each tone by weighted Voronoi stippling (**even spread** : Secord, NPAR 2002); then one closed line visits every dot by a short way, a nearest-neighbour tour untangled by 2-opt moves (the TSP Art method : Kaplan and Bosch, Bridges 2005). It is worked out a few times a second off the main thread (**updates / s**), and kept : the dots glide to their new places between updates and the same line is mended where the picture moved, **stability** capping how much may change at once (low : it reorganizes freely, a scribble). **line weight** (in pixels of a 1080-high picture), **weight by tone** (thicker where the picture is dense), **smooth** (straight from dot to dot, or a curve through them), **dot size** (the dots drawn too : a stipple), **tremble** and **boil rate** (how far and how often each dot shakes, like a line redrawn on every frame). **drawn** shows part of the line from its start, **travel** moves that start along it; **draw it now ▸** (or a click on the preview, starting there) plans the line anew and writes it on over **draw time**, a pen at its end (**pen** color, opacity 0 hides it), the old line fading. The sound : **sound trembles**, **sound draws** (loud : the whole line; silence : it pulls back) and **redraw on hits**. **paper** (its opacity lets the layers below through), **ink**, a **second ink** reached halfway round with **ink gradient**. Twelve presets (Moonline, Pen portrait, Dancing line, Plotter, Stipple and thread, Scribble storm, Chalk spiral, Neon ripples, Crawling pen, Listening line, Heavy ink, Fine thread), the **Line drawing** chains, the One Line, Line Dancer and Listening Line themes. |
| **Specimen** *(native)* | A surface played like a sample, for scans and phone photos of surfaces taken in the field (a wall, bark, cloth, paper, asphalt). **open…** a picture in its row (PNG, JPEG, WebP, BMP, GIF; a scanner's **TIFF** or a phone's **HEIC** is converted once to a PNG copy by ffmpeg), or **folder…** a folder of them : the **bank** (a dropped picture makes the slot a Specimen of it, several pictures or a folder of pictures only make a bank; the session carries the files and the session media check finds them). **bank** picks one, **next scan ▸** steps, **change every** steps by itself, each change crossfaded over **fade**. With no picture, a **sample surface** (eight ambientCG materials). **read** : its picture, or **another layer** (the SIDECHAIN layer, read live). **even the light** divides the picture by a much blurred copy of itself : the flash, the dark corners and the shadow of the hand go, so they don't show as blotches once it is tiled or cut into grains. The four **corners** (XY pads) straighten a photo taken at an angle. A **window** (**window x / y**, **window size** from a few millimetres of the surface to all of it) is the loop, and **fill** says how it covers the frame : **the window**, **tiles** (a micro-loop you can see), **mirrored tiles**, a **weave** of soft six-sided patches (Mikkelsen's hex lattice), each picked around the window (**spread**) and turned (**turn**), with no repeat in sight, or **grains** born and dying (**grain life**, **grain density**, **seed**, **reshuffle ▸**); overlapping patches blend keeping the surface's contrast (variance-preserving, after Heitz and Neyret). **travel** is the playhead : **still**, **drift** one way (**heading**, bouncing off the edges), **wander**, **sweep**, or **hop** to another place every **hop every** seconds or on the beat (**hop sync**), crossfaded; **pace**; **breathe** swells and shrinks the window. Inside, the surface **flow**s along a velocity field that never changes in time : **along the grain** (its fibres, scratches and cracks, from the picture's structure tensor, turned toward the heading), **downhill** on its relief (its shading), round slow **eddies** (**swirl**, curl noise, **eddy size**), and along the **arrows** drawn on the preview (**arrow reach**). It loops every **loop** seconds without smearing (two layers half a loop apart, each starting again while it is faded out), and **evolve** moves where each loop starts. **the pointer draws** arrows, **paints the mask** or **erases** it (**mask brush**) : with a mask painted only that part moves, a cinemagraph made from a still; **what moves** can also be the **bright** or the **dark parts**, **invert the mask** swaps them; **undo stroke ▸**, **clear drawing ▸** (the strokes drawn with the mouse are in the session and the undo history). **relief** lights the surface from its own shading (**light angle**, **light height**; **light orbit** turns it slowly). **drift** scales every automatic movement at once : at 0 everything holds where the controls put it (the hand takes over), at 1 it wanders twice as far. **show** : the picture, its **relief in grays** (send it to Terrain or the Point Cloud as their height), **the flow** (its direction as the hue), or **what moves**. **saturation**, **brightness**, **contrast**. A new Specimen shows its sample surface on its very first frame (the eight are decoded once at launch) and a picture still loading fades in over it, so it never opens black. Eleven presets (Living wall, Micro loop, Mirror cloth, Grain cloud, Slow river, Cinemagraph, Raking light, Hopping, Eddies, Wood drift, Relief for Terrain), the **Surfaces** master chains (Specimen Table, Under Glass, Surface Memory, Field Print) and three Generate themes in **Living Surfaces** (Field Specimens, Raking Light, and Sampled Layer : another layer, muted, read by Specimen). The dice deal it too, on its sample surfaces : never the corners you set or what it reads. Not yet : finding a scan's own repeat (the period of a regular weave). |
| **Hyperspace** *(native)* | Objects of four, five and six dimensions, turning in every plane of their space at once and projected down to 3D, then to the screen. The **shape** : the **n-cube**, the **n-simplex**, the **cross-polytope**, the **24-cell**, the **120-cell** (600 corners, 1200 edges), the **600-cell** (120 corners, 720 edges) or a **Clifford torus** (a flat torus on the 3-sphere, a grid of points joined both ways), built from their published coordinates (Coxeter, *Regular Polytopes*). **dimension** is a dial, not a menu : each axis grows in as it rises, the new corners sliding out of the old ones and fading in, so the cube runs from a segment (1) to a square, a cube, the tesseract (4), the 5-cube and the 6-cube; the four-dimensional objects flatten toward their 3D shadow below 4. Each of the fifteen planes turns at its own speed (**x-y** to **w-v**, **sixth axis** for the five planes of the sixth), **spin** scales them all, and a plane whose axes the shape does not span stands still and eases home (a 3D cube stays a cube). **turn inside out ▸** turns it a quarter turn through w in the **turn plane** (x-w, y-w, z-w or w-v) over the **turn time** : the tesseract's inner cube comes outside; also on the beat (**turn on** : beat to 4 bars, Ableton Link included) or the sound's **hits**. Drag on the preview to turn it in x-w and y-w ([Clicking the preview](#clicking-the-preview)); let go and it coasts. **projection** : **perspective** from the higher dimensions (**lens (n-D)**), **stereographic** from the sphere (the edges **bent** onto it come out as circles, the near cells huge, the far ones nested inside) or **flat**. **edges**, **vertices** (**vertex size**), translucent **faces**, as **glowing lines** (light added where they cross) or **lit tubes** (solid, shaded, an ink outline), **line width** in pixels at 1080 (crisp on the 4096 dome master), **glow**, colored by **edge direction**, **depth in w**, **depth in the room** or **one color** from eight **palettes** (+ **hue turn**), **far fade**, **trails**, **echoes** (up to four fainter copies a moment behind, **echo gap**). The sound can turn it (**sound turns** : one band per plane) and swell it (**sound swells**). **sidechain colors** : another layer colors the lines where they cross it. **zoom**, **tilt**, **orbit**. A dense object's light thins with its edge count, so the 600-cell never adds up to a white ball. Under 0.5 ms a frame at 1080p for the cubes (the stereographic Clifford torus about 3), 60 fps, the same on the dome. On the full dome (fill) the view is kept square and the object stands back, in the middle. Thirteen presets (Tesseract, Inside out on the bar, Between dimensions, Five-cube cathedral, Six-cube, Stereographic 120-cell, 600-cell bloom, Tubes of the 24-cell, Clifford torus, Simplex echoes, Cross-polytope prism, Listening tesseract, Shadow of a hypercube), the **Space** master chains Line Afterimage and Prism Lines, and two Generate themes (Tesseract Room, Polytope Shells, in **Space**). |
| **Folding Chain** *(native)* | One long luminous thread in 3D, a chain of beads that coils, tangles and condenses into a dense knot, then unfolds again. A bead-spring polymer (**beads** 128 to 4096) stepped in a worker off the render thread : every bead held one unit from its neighbors, **bend** stiffness, no two beads overlapping, **heat** shaking them (and **sound heats** with the level). **fold** picks how it condenses : **crumple** (beads that touch stick : a tangled globule), **fractal globule** (each bead drawn toward its place on a 3D Hilbert curve, so the knot is a dense ball where every stretch of the chain keeps its own territory : the knot-free state Lieberman-Aiden et al. found in the folded genome, Science 2009) or **loops** (loop extruders land on the chain and reel it in from both sides until they meet a barrier : rosettes of loops). It folds and unfolds on the **cycle** (seconds), on the beat (**fold on**), or on **fold ▸** and **unfold ▸**, over **ease** seconds; **condense** sets how far. The fold runs along the chain, so an unfold unspools from the far end, territory by territory, the open coil drifting on a slow current, and the camera follows the chain's size slowly enough to watch it open. Red **active stretches** (**stretch length**, **stretch slide**) slide along it and **flare** with the sound (**sound flares** : one band each) and its **hits** (**hits flare**, which also jolt it); **flare sweep ▸** sends one down the whole chain. Drag on the preview to pull the chain (**pointer pull**). Drawn as a **glowing line** (thinned in a dense knot so it never turns to a white ball) or a **lit tube** (**width** : eighths of the bead spacing, 2.4 nearly touching), a smooth curve through the beads (**smoothness**), **glow**, **brightness**, eight **palettes** running along it in **color bands** (each band a territory you can follow into the knot), **hue turn**, **far fade**, **trails**, **zoom**, **tilt**, **orbit**, **sidechain colors**, **ground**. **new chain ▸** walks a fresh one. 4096 beads cost the render thread about 1 ms a frame (19 ms before the worker), 60 fps at 1080p and on the 4096 dome, even at its heaviest settings. On the full dome (fill) the view is kept square and the knot stands back, in the middle. Twelve presets (Fractal globule, Glowing thread, Territories, Loop rosettes, Crumpled ember, Breathing on two bars, Listening chain, Slow unfolding, White thread, Phosphor coil, Dense knot, Neon wire), the **Space** master chains Line Afterimage and Prism Lines, and two Generate themes (Folding Genome, Living Thread, in **Space**). |
| **Stamp** *(native)* | Every note drops one copy, and the copies pile up. A **MIDI note** (any input, any or one **note channel**, whatever the note is also mapped to; not while MIDI Learn is on), a **hit** of the sound (**sound hits** = the chance an onset lays one), **auto stamps** (a rate, or one on each step of the tempo with **sync**), a click or a pinch on the preview (a drag lays a trail, **drag spacing** apart), an OSC message or **stamp ▸** each lays one copy at a **place** : **the pointer** (the last click or pinch), **random**, **keys** (across the frame by pitch, low at the left, C2 to C7), a **spiral** out from the center, a **grid** filled cell by cell (**grid rows**), **the hand** (the Body camera) or the **bright spot** of the picture, **scatter**ed around it. A copy shows (**picture**) **a shape** of its own color (**shape** : square, disc, ring, diamond, star, blob), a **live layer** (the SIDECHAIN layer as it plays : a clip keeps running in every copy), a **frozen layer** (the picture of the moment it landed, grabbed into a texture array : the last 384 pictures at 256 px are kept, 160 at 384 px on a frame over 1200 px tall, about 96 MB taken only while frozen copies exist; the copies of a reused picture leave with it) or a **picture file** (PNG, JPEG, WebP, opened in its row; the session carries it and the session media check finds it). On a picture, **shape** is the cut (square = the whole picture with its own transparency). **Pitch to** turns each note's color round the wheel (each note of the octave its own hue) or sizes it (low big, high small); **velocity to** sizes it and sets its opacity (a hit : how loud). **size**, **size spread**, **rotate**, **rotate spread**, **soft edge**, **pop** (it grows in with a little overshoot), **color**, **hue spread**, **tint** (a picture colored by the copy's color, its light kept), **opacity**. **blend** : **over**, **print** (multiplied into the **ground**, like rubber stamps on paper) or **lighten**. The copies pile up until **clear ▸** (a short fade); past the **cap** (up to 4,000) the oldest leave; or each fades after its **life**. **drift**, **fall** (below 0 they rise; **land** piles them on the bottom edge), **spin** and **shrink** move them. A copy's whole motion is decided when it lands and drawn from its age on the GPU (every copy an instance of one quad, at most two draws), so moving a knob shapes the next copies and never jolts the ones already down, and a still pile costs one pass a frame. **showcase** also shows the newest copy centered and large under the others. On the full dome (fill) the view is kept square (copies stay round) and a fall goes outward from the zenith toward the horizon, landing short of the rim. The copies are live, like Marbling's automatic drops : never in the undo history or the session. Twelve presets (Confetti keys, Keyboard rain, Rubber stamps, Snow pile, Rising rings, Frozen moments, Live grid, Spiral bloom, Beat showcase, Hand prints, Drum hits, Lighten stars), the **Stamps** master chains (Ink Pad, Echoed Copies, Halftone Stickers) and three Generate themes (Stamp Rain, Rubber Stamps, Frozen Moments). |
| **Quasicrystal Tiling** *(native)* | An endless floor of rhombi that never repeats. **symmetry** is the fold : 5 (the classic), 7, 8, 12, any from 3 to 18 (3, 4 and 6 repeat). It is built the way de Bruijn showed (1981) : families of parallel lines, one per direction, each shifted by its own offset, and every crossing of two lines becomes one rhombus. The offsets **wander** on the **drift** clock, so patches of tiles flip while the order holds, and **flip flash** lights the tiles that just flipped (**flash color**). A **flip wave** shifts every offset as a ring passes (**wave speed**, **wave width**) : by itself (**auto waves**), on the beat (**wave sync**, 16th to a bar, Ableton Link included), on the sound's **hits**, from a click on the preview (right there) or **wave ▸**. The band is never steeper than the thinnest rhombus allows (wider at high folds), so the floor stays whole; where two waves overlap it can open a crack or two for a moment. **tile size** (a share of the frame height), **rotate**, **spin**, **travel** and **heading** move the view over the endless floor. **draw** : fills, outlines or both, **line weight** in pixels at 1080p (the same at 4K and on the dome), **gap** between tiles (the **ground** shows, **ground opacity** 0 for the layers below). **color by** : tile type (each rhombus shape its color), orientation, distance (**rings** from the last wave), **sidechain mosaic** (each tile takes the color of the SIDECHAIN layer under its center) or two-tone (the tiling's own checkerboard); four **colors**, **two-tone shade**, **vary**. **audio** : the sound's bands push one line family each, so the floor flips with the music; **pulse** : they thicken their family's edges. The crossings are found on the processor for the view only (about 1.2 tiles a unit of area, a few thousand at the default size), so it costs the same at 1080p and on a 4096 dome; on the full dome (fill) the view is kept square. Eleven presets (Penrose floor, Eightfold tiles, Twelvefold mosaic, Blueprint, Gold leaf lines, Ceramic gaps, Rings of flips, Beat floor, Drifting crystal, Mosaic window, Seventeen), the **Tilings** master chains (Tiled Floor, Glazed Tiles, Printed Tiles, Flip Afterglow) and three Generate themes (Penrose Floor, Flip Lines, Quasicrystal Mosaic). |
| **Echo Lines** *(native)* | One curve, copied many times with a time delay and stacked in depth, the lines behind each ridge hidden, so the stack reads as a landscape. **source** : the sound's **waveform** or **spectrum**, travelling **waves**, sharp **pulses**, **noise** (**speed**, **detail**), one **row** of the SIDECHAIN layer's brightness, or only what you draw. **Drag on the preview to draw into the line** : the ridge you draw (added to any source) travels back through the copies and sinks back at **relax**; the sound's **hits** raise one somewhere. **copies** (4 to 128) and **delay** (seconds between two copies) set how much of the past stands in the stack (up to 8.5 s); **depth**, **perspective** and **front line** place it, **width** and **amplitude** size the curve, **edge taper** settles its ends, **drift sideways** shears the stack. **look** : **bands** (each copy filled with a flat color, lines in the **line color**), **lines** (the copies hide each other, only their lines show, in color) or **tinted**; **colors** cycles 1 to 3 colors, **still** or **with the flow** (the colors travel back with the moments). **mirror** the sides, or **reflection** under the front line; **fade into depth**; **direction** : the newest moment in front or at the back. **flatten ▸** clears the past. The past is a ring of rows on the GPU written on the layer's own clock (the same at any frame rate; frozen with the layer), and the stack is one pass with its hidden lines removed per pixel, line weight in pixels at 1080p. Eleven presets (Three bands, Pulse ridges, Sound landscape, Spectrum hills, Noise mountains, Drawn horizon, Mirror sea, Flowing colors, Picture rows, Butterfly, Sideways drift), the **Ridges** master chains (Ridge Glow, Ridge Monitor, Printed Ridges) and three Generate themes (Echo Ridges, Picture Ridges, Line Sea). |
| **Dye Field** | Subtractive pigment pooling over a near-black emulsion, disciplined toward decay and crystallisation : painted-on-film dye, never additive glow. `relief` lights the pooled dye as a thin skin of paint. |
| **Colony** | Living matter that grows across a surface, one `kind` at a time : **lichen** on granite (grey-green, orange and pale crusts cracking into areolae as they age, a black rim where colonies meet, bare rock where the ground is poor), **mould** on agar (a white growing margin, a green sporulating centre, rings), **burning paper** (a dim ember front, scorch ahead, char and ash behind), **rust** on steel spreading from scratches (orange, then red-brown, pitted and flaking; `palette` toward copper gives verdigris). The fronts have the roughness measured on real growth, colonies stop short of each other, all lit as a relief. `ground` : its own surface, or transparent so it grows over the layer below. `regrow ▸` starts again, `regrow every` cycles on its own; `grain` sets the cell size so it looks the same from 1080p to a 4096² dome. |
| **Ground** | The surfaces under the living things, built the way the real ones form and lit as a relief : **cracked mud** drying (plates shrink apart, cracks widen and their edges curl, a thinner second generation splits them late; `drying` fixed or on a 45 s cycle), **sand ripples** migrating under a veering wind (gentle stoss, steep lee, heavy minerals in the troughs), **rock strata** (beds of very different thickness, hard ones standing proud, laminae, joints that never line up), **wood** end grain (early / late wood, rays, drying checks), **bark** (furrowed plates, fibre). `palette` shifts each to an alternate material (red clay, black sand, limestone, walnut, birch). |
| **Scan** | A real photographed surface : the 30 CC0 ambientCG scans (rock, bark, sand, steel, paper, plaster, lava, snow…) with their colour, height, normal and AO maps, laid across the frame with **hex tiling** (every tile shifted and blended, so the scan never visibly repeats) and relit by the organic relief light. `drift` slides it, `weather` darkens the hollows, `color` fades to its grays. Put **Colony** above it with a transparent `ground` and lichen or rust grows over the real rock or steel. |
| **Fluid** *(native)* | A real fluid, solved live (Stam's stable fluids on the GPU, with vorticity confinement). **ink** : two inks in still water, pushed by wandering nozzles, blooming, folding and threading as ink does in a glass. **smoke** : hot plumes from vents on the floor, lifted by their temperature, rolling into eddies and spreading under the ceiling as they cool. **fire** : the same gas burning, colored by its temperature (deep red to yellow-white, blackbody), puffing as the hot column necks off, soot above. `flow`, `sources`, `source size`, `wander`, `swirl` (keeps the eddies spinning), `buoyancy` (ink sinks below 0), `viscosity`, `fade`, `rate`, `detail` (grid, kept to the frame height so 4K and the dome look like 1080p). `stir ▸` turns the water, `clear ▸` empties it. About 1 to 1.5 ms a frame at any resolution. |
| **Reaction** *(native)* | A Gray-Scott reaction-diffusion field self-organising into drifting spots, stripes, labyrinths and splitting critters, with its own zoom/pan/rotate framing. `relief` lights the pattern as a surface (coral, brain coral, skin) under one low raking light. Full-precision state on its own grid : the pattern keeps its size in the frame at 1080p, 4K and on the dome, runs the same at any frame rate (`rate` up to 3), wraps around (no seams when zoomed out), and a `scale` change reshapes the living pattern instead of restarting it. `regrow ▸` starts over. **mode** **multi-scale turing** runs another simulation on the same slot : one value a point and several **scales** competing at every point, each an activator (the average over a small area) against an inhibitor (the average over an area **inhibitor reach** times wider), the scales **scale ratio** apart and the largest set by **pattern size**; the scale whose two averages differ least moves the value up or down by its **step** (the fine scales by less), and the field is brought back to -1..1 every step, so patterns nest inside patterns and keep morphing (**seeding** keeps a whisper of noise in it). **symmetry** turns it about the center (1 = none, 6 = a snowflake), **fine symmetry** gives the fine scales their own order (3-fold lace inside 9-fold forms). **palette** : three colors (**low**, **middle**, the tint on top), **height** (gray, to feed a relief or a terrain), two colors, **contours** (seven steps, a dark line where they meet) or **molten** (a cooling crust in the hollows, white heat on the ridges), all lit by **relief**. A click or a drag on the preview pushes the field up there (Shift : down), **push ▸** somewhere; **audio** makes every step bigger with the loudness, **bands to scales** lets each scale step with its own band (the lows move the big forms, the highs the lace). The grid is 432 rows whatever the output, so the pattern and its cost are the same at 1080p, 4K and on the dome. Sessions saved before the mode load in Gray-Scott, unchanged. Nine more presets (Diatom, Molten ground, Microscope, Contour map, Ninefold shell, Two-color lace, Snowflake, Boiling, Listening lace), the **Nested** master chains (Iridescent Shell, Cast Lace, Survey Map) and three Generate themes (Diatoms, Molten Land, Nested Patterns). Written from the published multi-scale Turing method (Bridges 2010; see the credits). |
| **Metamorph** | Birth-from-within (Blu's *Muto* register): a solid organic silhouette lives on screen; each cycle a new form is born from a point inside the old one, grows, and replaces it : endless metamorphosis, matte white-on-black. |
| **Sync Osc** | A morphing video-synth oscillator : one waveform morphing saw → triangle → sine, with a sync control from scrolling → frozen; colorized between two tints. |
| **Differential** | Visual polyrhythm : several wave trains at integer speed ratios beating against each other, rendered as pulsing topographic contour bands. |
| **Solid Color** | A flat colour fill or a smooth 3-stop linear gradient at any angle : the quietest source, to key / tint / grade against. |
| **Organic** | Living elemental textures in motion : fire (flames that accelerate as they rise and puff out of phase, coloured by temperature on the blackbody curve), water (sunlight focused onto the bed by real waves : caustics from refraction), or nature (growing canopy); `vary` shifts each toward an alternate season. |
| **Text** *(native)* | Typography as a source : type in the Inspector; choose font / size / weight / spacing / position; a sidechain layer can fill the glyphs. A `crawl` runs it as a ticker along the baseline, `shrink to fit` keeps it in frame, `letter drift` loosens the letters, `reveal` types it out, and `lines` set to *one at a time* shows a line per `next line ▸`. |
| **Parametric** *(native)* | A literal audio → image reading : the audio bus as a hard raster, waveform trace, spectrum bars, scrolling spectrogram, or a **ring** (needs Audio ingest for real sound). The **ring** bends the spectrum round a circle : bass at the bottom (the dome's front) going round by the right to treble, each band a bar standing outward from **ring radius**, as far as **ring thickness** when it is loud; **ring mirror** runs both halves bass to treble; **scale** is the bar count (16 to 192), **scan speed** turns it; a fine circle marks the radius, so silence still draws the ring. On the full dome it is measured on the dome's disc, so it stays round, at the zenith, its outer edge kept above the horizon (nothing is re-projected). Six ring presets (Ring, Ring mirror, Ring spokes, Ring halo, Ring sun, Ring overhead), the chains **Sound · Ring Echo** and **Dome · Halo**, the Dome theme **Spectrum Ring**. |
| **Collage** *(native)* | A wall of films cut up by the Autocutter partition : a folder of clips, or your saved Assemble edits, one per piece (see [Collage](#collage--a-wall-of-films-key-source-gen-collage)). |
| **Grown** *(native)* | A texture that grows itself : a tiny neural network trained on a real scan (lava, mossy rock, bark) runs in every cell of a grid. From nothing the texture of the photo emerges, stays alive and heals where you damage it. |
| **Silhouette** *(native)* | The body in front of the Body camera, cut out of the room : **cutout** (the camera where you are, nothing elsewhere), **matte** (white on black, to key another layer or feed a Matte node), **shadow** (a flat colored silhouette) or **hole** (the room with you taken out). `trail` leaves fading echoes of the body (in the matte, the white body leaves echoes in `trail color`, white by default : greys fading to black, the plain key). Listed with the live inputs; needs the Body camera with Silhouette on and never turns the camera on by itself (see [Body](#body--embodied-control-key-b)). To find the people in a film or any other picture instead, drop the **Silhouette** effect on it ([Native nodes](#native-nodes)). |
| **Audio** *(native)* | A sound file played in the layer like a film (**Import audio…**, the video transport), the layer drawing its **waveform** : **view** whole, loop or scrolling past the playhead, **style** filled, outline or bars, the played part lit. Seven presets and the three **Sound** master chains (see [Audio sources](#audio-sources)). |

</details>

Two gestures mined from the EYESY lineage run through the field generators:

- **Reseed ▸** (Ten Print · Slabs · Grid Drift · Shapes) : an event input that
  re-deals the generator's whole stochastic layout in one cut. Fire it from the
  Inspector, over OSC, or bind **M** to an audio modulator for the
  re-deal-on-the-beat gesture. A shader-side latch fires exactly once per
  rising edge, whatever drives it.
- **Audio scatter** (Ten Print · Slabs · Grid Drift · Shapes · Filaments · Ash) : each element (band, lane, cell, strand, column) rides its **own** live
  audio sample from a shared 128-sample waveform texture, so fields ripple
  element-by-element instead of pulsing globally. Silent input = perfectly
  still. Mirrors to the output window.

> Beyond generators, a source slot can also hold an **imported video** (see
> [Video sources](#video-sources)), an **imported sound file** (see
> [Audio sources](#audio-sources)), a **live capture** (webcam / screen / device / an
> iPhone by USB), an [NDI](#ndi) source, an **Assemblage** (see
> [Assemble](#assemble--the-automatic-editor-key-e)), or a **HIVE** HEVC-over-TCP
> network stream : each treatable through the slot's own Source-FX rack.
>
> **HIVE in.** The picker lists the HIVE senders seen on the network (mDNS). A stream
> picked from the list is followed by its name: if its sender comes back on another
> address or port, Palinopsia finds it again. Or type a host and port.
>
> When a stream drops, Palinopsia reconnects by itself:
> - it waits a random, growing time between attempts (from a quarter second up to 5 s);
> - it starts again from short waits only once a connection has held;
> - a link that goes silent for 5 s is dropped and retried.

---

## Effects

### Where FX live

There are **six effect racks**: **Source-A FX** and **Source-B FX** (one under each
source slot), **Layer FX**, the layer's **Loop** (inside its feedback : its effects
compound on every pass, see [the layer stack](#the-layer-stack)), **Master FX**, and
**Background FX**.

- **Any standard ISF effect below can be placed in any of the six racks** : placement is not restricted by effect, and your own effects from the
  [Source Editor](#source-editor--your-own-shaders-alte) (**my shaders**, first in the
  picker) go anywhere too. The picker is the same everywhere, grouped by
  family : **Analog** (the video signal's own faults : NTSC, Tracking, Sync Loss, Decay,
  Scanlines, CRT Screen, Rutt), **Blur**, **Codec** (datamosh and compression : Codec
  Mosh, Datamosh, Mosh Blocks, Compress, Databend, Byte Corrupt, Ringing), **Color**,
  **Convolution**, **Distortion**, **Feedback**, **Film** (Aperture, Grain), **Frame Store**
  (Field Store, Shatter, Crawl, Store Zoom), **Glass** (Glass, Rain on Glass), **Glitch**,
  **Optical** (Phosphene, Pulfrich, Optical Rain), **Print** (Dither, Halftone, Riso), **Stylize**, **Time** and **Utility**. Each unit has enable, dry/wet **opacity** (double-click → 1), a
  [**blend** and an **area**](#blend-and-area--how-and-where-an-effect-lands),
  drag-reorder, presets, a dice `⚄`, and a **reset `↺`** (the whole effect back to
  its defaults).
- **Right-click any effect** (its chip, or its name in the Inspector) to **copy**
  it, then **paste its settings** onto another unit of the same shader, or **paste
  it as a new effect** into any rack that can host it (the menu says where a shader
  can and can't go), plus **Assign and randomize modulation**, which seeds random
  modulation (a modulator source + a **Mul** depth) across a spread of the effect's
  parameters, and **Randomize modulation** (shown once the effect carries modulation)
  which re-rolls the source + depth of what's already bound. Sources are drawn from
  the modulators you have **enabled**. Right-clicking a **source's** name in the
  Inspector header offers the same **Randomize modulation** when it carries any.
- **Effects travel between racks.** Right-click an effect's chip for **Copy to Master FX**
  or **Copy to Layer N FX** (a fresh copy, settings and all). Or **drag** a chip onto
  another rack (onto a chip to drop it before that one, or onto the `+ fx` box to drop it
  at the end) : a plain drag **moves** it, and its modulation goes with it; hold **Ctrl**
  (or Alt) to **copy** instead. Right-click the `+ fx` box to paste a copied effect into
  an empty rack. An effect a rack can't host (a layer-only node into the Master, say) is
  refused with a popup saying why, and the drop marker turns red while you hover.
- **The Master FX strip** : one header line holds the chain's controls (**chain on**,
  the dice, **chain presets…** and **+ fx**, the two menus the same size) with the
  finishing units at its end; the chain's effects run underneath across the whole width,
  wrapping under the finishing too when the chain is long (an empty chain : one line).
- **Master chain presets** : the `chain presets…` box in the Master FX strip replaces the
  whole master chain with one of **268** designed chains and sets the Vibe to match (the
  finalizers stay). The newer ones sit in thirty-three groups, among them **Time & memory** (Réponse,
  Sediment, Chronoscan, Eternalism, Afterimage, Decimate, Corrode, Feedback on the master
  bus), **Frame Store** (Field Store : Hard Memory, Sixteen Levels, Strobe Ghost; then
  Shatter, Crawl and Store Zoom, alone or in pairs), **Early Digital** (Colorize with the
  frame-store effects : Iridescent Bands, Four-Bit Video, Level Lines, Ghost in Negative,
  Doppelganger, Patterned Glass, Overlap Mirror, Cycling Stamps, Banded Negative; the table is
  the palette, so the Vibe leaves its colors alone), **Node recipes** (a node that reads another
  layer is wired, when the preset is applied, to a layer in use), **Dome** (dome-safe :
  Context's vignette off, nothing framing the edges) and **Space** (the whole picture
  laid on a plane by Perspective : a floor, a corridor wall, a ribbon, a horizon, a
  curved screen, a thresholded data wall, a halftone or scan-relief floor; and Starlight, light trails that flatter points; Line Afterimage and Prism Lines for Hyperspace's and the Folding Chain's lines),
  **Sound** (made for a waveform : Phosphor, Tape Floor, Relief; Ring Echo for
  Parametric's ring, Band Water for Ripple's hits by band) and **Marbled paper**
  (made for Marbling's flat paint, its colors kept : Endpaper, a fine paper grain; Inked
  Edges, the outlines inked; Rippled Bath, the water still rippling; Riso Print, a coarse
  dithered print) and **People** (the Silhouette effect on the whole picture : Shadow
  Play, its people blacked out like shadow puppets; Ghost Dancer, echoes of them left over
  the picture; Absence, the people taken out; Glass Bodies, translucent blue figures;
  Outline, their contour drawn on black), **Relief** (the new surfaces on the whole picture :
  Hung Picture and Picture in the Wind on Drape's cloth, Foil Everything, Newsprint, CMYK
  Press, Riso Zine, Ink on Paper, Behind Fluted Glass, Rainy Window, Chrome Everything,
  Flowing Picture, Oil on Everything, Soap Picture, Studio Relief), **Living Brushes** (Wet Paint, the strokes thickened into paint; Running Paint, the paint running; Brush Print, printed in two inks), **Fur** (Studio Hide,
  Flash Photo, Faded Rug), **Sand plate** (Macro Plate, Blueprint, Wet Print) and **Depth** (a
  plane through the picture's depth with Depth Scan : Depth Sweep, Sonar, Plane on the Bar,
  Depth Contours, Only the Near, Ember Front; and for a Point Cloud : Night Points, Points
  Under a Scan), **Landscape** (for a Terrain : Survey Print, Aerial Film, Night Flight,
  Engraved Map; and for the land the sound raises : Sounding Chart, Long Memory) and **Scan**
  (for Strata : Site Blueprint, Phosphor Survey, Plate Print, Torn Section), **Gradient** (for
  Diffusion's soft fields, kept matte : Soft Dust, Afterimage Field, Dots in the Dark, Gradient
  Riso), **Cells** (for Dividing Cells : Specimen, a microscope slide; Afterglow Growth, each new cell leaving an afterglow; Cell Print, a two-ink riso; Wet Tissue) and **Stamps** (for Stamp's copies : Ink Pad, a riso print; Echoed Copies, each copy
  echoed twice; Halftone Stickers), **Script** (for Automata's glyphs : Afterglow Script, an afterimage of each glyph that leaves; Printed Glyphs, a one-ink riso print; Split Signal), **Line drawing** (for One Line's pen line : Afterglow Line, the line leaving an afterimage where it moved; Printed Line, a one-ink riso print; Ghost Line, its old shapes trailing), **Surfaces** (for Specimen's sampled surfaces, their own colors kept and no vignette : Specimen Table, the surface on a table receding under the lamp; Under Glass, behind reeded glass; Surface Memory, a long exposure of it flowing; Field Print, a two-ink riso), **Tilings** (for Quasicrystal Tiling : Tiled Floor, Glazed Tiles, Printed Tiles, Flip Afterglow), **Ridges** (for Echo Lines : Ridge Glow, Ridge Monitor, Printed Ridges), **Nested** (for Reaction's multi-scale Turing mode : Iridescent Shell, Cast Lace, Survey Map) and **Vacuum** (for Fluctuations : Cloud Chamber, Afterglow, Dispersion) and **Blend and area** (effects that land in a [blend or an area](#blend-and-area--how-and-where-an-effect-lands) : Lines Over, an Edge on screen; Printed Into, a Halftone on multiply; Hot Center, a hue turn in a soft circle; Sorted Highlights, a Pixel Sort on the bright parts only; Split Shadows, a chroma shift lightening the shadows; Half Poster, a Posterize along a gradient); they keep
  the scene's palette mix. The `chain on/off` pill beside
  it bypasses every master effect except the finalizers.
- **Your own chains (my chains)** : right-click the Master FX strip (its empty space, or
  any effect's chip : its menu ends with the same entry) and choose **Save chain as
  preset…**, give it a name, and the chain as it plays now is kept on this computer : its
  effects in order with every setting, which ones are on or off and how wet, and the Vibe
  and Context settings. Your chains come first in the `chain presets…` menu under **my
  chains**, in Ctrl+K and in the chain next / previous / random actions (a Body rule, a
  MIDI pad), and the menu names one while it plays. Applying one is one undo, and what is
  Persistent stays. A node that reads another layer keeps it the way the built-in chains
  do, as the lowest, the second or the highest layer playing; a node reading an image, or
  the third of four layers, will read no layer (saving says which). A name you already
  have asks before replacing it; the same menu's **Rename my chain ▸** and **Delete my
  chain ▸** (it asks first) look after them.
- **The source pickers have sections** : **Live** (imports, cameras, captures, network
  streams, and 👤 **Silhouette**, the body cut out of the room), **Organic** (living
  matter : reaction, growth, water, fire, ground), **Painted** (Oil Cloud, Cloud Study,
  Marbling, Relief), **loops** (↻ : a layer's picture, the Loop source),
  **Analog** (the analog video-synth lineage : RGB Oscillators, Sync Osc, Slit Scan, Ramps,
  Column Scan, Differential, Interference), **Geometry** (lines, grids, dots and shapes :
  Contour, Direct Marks, Grid Drift, Lattice, Lowercase, Op-Art, Point Cloud, Recurse, Shapes,
  Slabs, Ten Print), then every other generator. Type `analog`, `organic`, `painted` or
  `geometry` to list a whole section.
- **Every picker is searchable : by concept, not just name.** Click the `+ fx` box, a
  source picker, a preset list or the Generate menu and type : the list filters by name,
  family, *and* a set of **keyword tags** written in a musician's vocabulary. So a **visual
  delay** → **`delay`** surfaces Réponse / Chronoscan / Light Trails / Motif; **`reverb`** →
  Réponse / Feedback / Sediment / Wide Time; **`bitcrush`** → Byte Corrupt / Compress /
  Dither / Posterize / Pixelate; **`compressor`** / **`eq`** → Grade; **`wavefolder`** →
  Wavefold; **`paint`** → Toile / Dye Field; **`particles`** → Ash / Murmuration; and
  **`glitch`** / **`vhs`** / **`detune`** / **`strobe`** / **`filter`** / **`video synth`**
  each surface their family. (Family names still work ("glitch"), and "atct" still finds
  Autocutter by subsequence.) [`Ctrl+K`](#search-everything-ctrlk) searches every picker
  at once, the loaded parameters too.
- **A blue 3D mark** follows the sources that draw a real 3D scene (Model, Grid Mesh,
  Point Cloud, Terrain) and the effects that read the depth map (Parallax, Depth Scan,
  Luma Blur, Pulfrich) in the source and effect menus, a lighter dashed **2.5D** mark the
  sources that look 3D on a flat picture but give no depth (Oil Cloud, Lattice, Relief);
  `3d` or `2.5d` in a menu's search lists them.
- **A yellow NEW mark** follows every source and effect added in the coming release
  (v1.3.7 : Dividing Cells, One Line, Quasicrystal Tiling, Echo Lines, Specimen,
  Hyperspace, Folding Chain, Thick Paint, Fingernail, Scratched Words, Light Dots and
  Painted Frames). `new` in a menu's search lists them alone, and `Ctrl+K` finds them by
  `new` too. At the next release they lose it, and only that release's pieces carry it.
- **needs material** : the source menu groups the sources that show nothing until you
  give them something, tagged with it : Assemblage… and Collage (*needs films*),
  Silhouette (*needs camera*).
- **Every effect, source and modulator names itself on hover** : a plain-English
  sentence or two on the item's name in the Inspector, saying what it does.
- **Native nodes**: the three **sidechain** nodes (Transfert, Convolution, Mosaïque) are
  **Layer-FX only** : they read another layer as their input. The self-contained
  nodes run in any rack; Parallax runs in a layer or the Master rack (it needs the
  whole-picture depth map). The five **TouchDesigner recipes** (Remap, Luma Blur,
  Gooey, Matte, Lookup) run in any rack : they can read another layer (a Master-rack
  Lookup can take layer 3 as its palette) and fall back to their own picture when
  none is picked. **Field Store** runs in any rack too : its **key from** layer is
  optional.
- **The three master finalizers** (Vibe · Context · Finalizer) are **pinned, locked,
  and always last in the Master rack, in that order.** They can't be added, removed,
  reordered, or duplicated : only bypassed.

An effect's position in a rack matters: effects apply top-to-bottom. Source FX treat
one slot before the A/B mix; Layer FX treat the mixed layer before its blend; Master
FX treat the whole composite before the finalizers.

### Blend and area : how and where an effect lands

Every effect unit, in every rack (source A / B, layer, Loop, Background, Master FX, and
the three finishing stages opened in the Inspector), has a slim **blend · area** line
under its name in the Inspector :

- **blend** : how the effect's result lands on the picture that came into it. **normal**
  lays it over, as effects always did (the dry/wet then mixes the two). The others are
  all twenty of the layers' modes, in the layers' order, the same math (the picture that
  came in plays the stack below, the effect plays the layer) : **50 add**, **add**,
  **subtract**, **multiply**, **screen**, **overlay**, **soft light**, **hard light**,
  **darken**, **lighten**, **difference**, **exclusion**, **dodge**, **burn**, **wrap**,
  **weave**, **luma key**, **consume** (the effect slowly eats the picture, each unit its
  own field), **lighter color**. An Edge on **screen** draws its lines over the picture
  instead of replacing it; a Halftone on **multiply** prints into it; a Feedback on
  **difference** turns only where the echo differs; a Glow on **luma key** shows only where
  it is bright.
- **area** : where the effect applies; outside it, the picture passes untouched.
  **whole frame** (the default), **circle** (center x / y, radius in picture heights,
  softness from a hard edge to a fade from the center), **gradient** (an angle and a
  position : the effect grows across the frame that way), **its brightness** (where the
  picture coming into the effect is between **from** and **to** : the highlights only,
  or the shadows), **a layer** (where another layer is bright : a Silhouette source on
  Layer 2 puts the effect on the people only, Text on the letters). **invert** turns any
  area over. The dry/wet still sets how much of the effect shows inside it.

Every one of them is a control like the effect's own : **M** to modulate it, a Macro
knob, pinnable (Persistent), saved in sessions, scenes, your chains and layer presets,
eased by a morph (the numbers glide, the blend, the area's kind, its layer and invert
switch halfway), one undo step a change, and reached over OSC at
`…/fx/{i}/unit/<blend|area|layer|x|y|radius|angle|position|from|to|softness|invert|mix>`.
Copying an effect copies its blend and area too. **The dice deal them too** : Randomize
gives some of the effects it lays a blend or an area (over the whole frame only the blends
that cannot black the picture out; the darker ones, difference and wrap only inside a
circle, a gradient or a brightness band, never "a layer"), Vary nudges the numbers of the
ones set, the Master FX dice deals them again a third of the time, and an effect's own ⚄
(and Ctrl+K's "Randomize") deals them with its parameters. A pinned control stays; the
finishing stages keep their plain blend. Generate's themes leave them at normal over the
whole frame. Each menu on the line is as wide as its longest choice. A blend, an area kind or invert **switches at most three
times a second**, however fast a modulator or a controller asks (a difference blend
thrown back and forth ten times a second is a strobe); Flash safety still guards the
rest. An effect at normal over the whole frame costs nothing extra : no pass, no read;
set off it, one light pass a unit (one shared program, made when the app starts, so the
first use never waits).

### The catalogue (67 effects)

<details>
<summary><b>The full effect catalogue</b> (click to expand)</summary>

| Effect | Description |
|---|---|
| **Posterize** | Quantize tones into matte, gamma-aware bands. |
| **Dither** *(Print)* | The picture in few **levels**, the steps broken into dots at a chosen dot **scale** (1080p pixels). **pattern** : Bayer 2x2, 4x4 (the default) or 8x8, **blue noise** (even, no pattern), **white noise** (grainy; **boil** re-rolls it), **clustered dots**, a **line screen**, a **cross-hatch**, or the **diffusion look** (the even grain and crisp detail of an error-diffusion print : a serial Floyd-Steinberg can't run as one GPU pass, so it is an even threshold after a little local contrast). **color** : each channel on its own, gray levels, or **ink on paper** (two colors you pick). **angle** turns the dots, lines and hatch. Matte texture, not noise. |
| **Halftone** *(Print)* | The picture as a printed screen : each cell of a turned grid reads the tone under its middle and grows a dot that size (round, square, diamond, line, ellipse), the round dots closing up to solid in the shadows as on press. **mode** : one ink on paper, two inks (the dark and the color, at their own angles), **CMYK** (four plates at 15 / 75 / 0 / 45 degrees, turned together by **angle**, slipped apart by **misregister**), or the picture's own colors as dots of light on black. **cell** (pitch), **dot gain**, **soft**, **grit**. Presets from Newsprint to Comic; the chains **Newsprint** and **CMYK Press**. |
| **Riso** *(Print)* | The picture printed on a risograph : separated into two or three spot **inks** (fluorescent pink, blue, yellow by default; any colors) by a small least-squares fit per pixel, each ink taking the part it can print; each plate its own **screen** (grain, dots or lines at its own angle, **cell**), out of register (**misregister**, wandering by **drift**, another print dealt by **seed**), short of ink in patches and streaks along the drum (**starve**), the inks overprinting on the **paper** and its **tooth**. The chain **Riso Zine**, the theme **Print Shop**. |
| **Chroma Shift** | Restrained RGB split along a chosen axis : subtle chromatic aberration. |
| **Pixelate** | Aspect-correct mosaic quantization of the sampling grid. |
| **Displace** | Drifting value-noise domain warp of the sampling coordinates : asymmetric, never radial. |
| **Scanlines** | Line darkening as controlled texture, with an optional slow roll : darkening only, no glow. |
| **Edge** | Sobel luminance contours, mixable over the source : matte line-work. |
| **Grade** | Brightness / contrast / saturation / lift : the master-rack workhorse. |
| **Slice Shuffle** | Horizontal band displacement on a stepped clock : cuts, not flow. |
| **Smear** | Pseudo pixel-sort : bright pixels streak along a direction with decaying taps, gated to highlights. |
| **Palette** | Re-color by mapping luminance through a 2–5 stop gradient, with band/blend morph and dither : duotones to full palettes. **blend in** : the stops blended as sRGB numbers (as always), in **OKLab** (equal steps look equally different, no gray dip between a blue and a yellow) or in **OKLCH** (round the color wheel the short way); Tritone, Colorize, Solid Color and the Vibe Palette have the same choice. Chains **Even Ramp**, **Round the Wheel**; theme **Even Light**. |
| **Threshold** | Luma key to hard two-tone with a soft knee and optional invert : carve shapes. |
| **Solarize** | Invert everything whose luminance clears a level, with a soft knee (Sabattier). |
| **Thin Film** | The picture as the thickness of a soap film or an oil slick. Light off a film's two faces interferes, so each thickness gives back its own color, in the orders every bubble shows : **thickness**, **follows picture** (how much its brightness thickens the film), **swirl**, **swirl size** and **flow** (the film's own slow currents), **viewing angle**, **refraction** (soapy water 1.33, oil 1.45), **keep picture** (0 = the film alone, 1 = a slick over the picture). |
| **Glass** *(Glass)* | The picture seen through **patterned glass that really refracts** : each **pattern** (fluted columns, fine reeds, rippled cathedral glass, hammered dimples, a fine pebble, prisms, plain frost, or a **lens grid**) is a surface whose slope bends the light by **depth**, red, green and blue a little apart by **dispersion** (the color split at every edge), **frost** scatters it, **shine** puts the window's light on the ridges and **seams** darkens the grooves; **scale** (how many across the frame's height), **angle**, **tint**; **drift** (the pane wanders slowly in every direction while a soft current bends the pattern, livelier as you raise it; 0 still) and **evolve** (the pattern meanders out of its classic shape into ribbons and swirls, its scale breathes, and regions slowly turn into another glass, on its own clock; 0 classic). Presets : Fluted, Fluted lying down, Reeded, Cathedral, Hammered, Pebbled, Prism, Frosted, Shower door, Prism drift, Liquid pane, Melting cathedral, Shifting glass; the chain **Behind Fluted Glass**, the theme **Glasshouse**. The **lens grid** lays rows of squircle lenses over the picture : **columns**, **rows**, **squircle** (2 round, higher a rounded rectangle), **gap**, **magnify** (what is under each lens enlarged; below 1 shrunk), **vary** (each lens its own power); depth bends it more toward each rim and dispersion splits the colors there, evolve lets the lenses breathe. Presets Lens grid, Bubble wrap, Loupes, Glass bricks, Breathing lenses; the chain and theme **Lens Wall**. |
| **Rain on Glass** *(Glass)* | The picture behind a **window in the rain** : **fog** mists the pane; **drops** bead on it in three sizes, each a small lens showing the scene behind it upside down (**bend**), a dark rim and a point of light (**shine**); some grow heavy and **slide** down in fits and starts, wiping a trail through the fog that mists over again (**trails**); **size**, a fog **tint**. On the full dome they slide outward, down the walls. Presets : Window rain, Drizzle, Downpour, Condensation, Night window, Clear pane; the chain **Rainy Window**. |
| **Mosh Blocks** | Macroblock corruption on a stepped clock : displaced, sometimes channel-swapped blocks (datamosh register). |
| **Grain** | Physically-modelled noise per medium : film (clumped, midtone-peaked), digital sensor (shot / read / fixed-pattern), CRT (snow / dropout), VHS (smear / chroma error). Its **parasites**, counted in real scanlines, add a rolling hum bar, a faint RF weave and impulse specks on CRT; on VHS, wobbling line edges, a frayed head-switch tear, white dropouts with a recovery tail and, pushed high, a drifting tracking band. |
| **Painted Frames** *(Film)* | **Dye painted straight onto the film, a new painting on every drawing.** Pools of dye with dark **dried rims**, **smears** dragged sideways, a fine pigment grain and **dust**; nothing flows from one drawing to the next, so it shimmers. **drawings / s** (1 to 24) is how many paintings a second, **change** how many pools are painted again on each one (all : a boil; a few : the paint lingers). **cover** sets how much of the picture survives, up to the **leader** painted alone : **clear**, or **black, scraped** (the paint shows as colored light scraped into the black). **dyes** : honey and blood, cobalt and moss, every hue, **the picture's own** (each pool takes the color under it) or **one dye** you pick. **mirror roll** prints the picture again mirrored over itself, the **closed-eye field** fills the dark with the colored grain you see with your eyes shut, **pressed leaves** lays leaves and petals on the film. **step print** holds the picture for each drawing, so it moves at the drawing rate under the paint; **rests** lets the film rest on leader now and then; **sound** lets the loud moments add paint; **hand** is another painter at the same settings. A click or a drag on the preview paints with your own brush (and a hand or a modulator bound to **brush x / y** paints as it moves). Fulldome-ready. Ten presets (Honey and blood, A veil, Boiling, Cobalt and moss, Scraped black, The picture's own, Mirror roll, Eyes closed, Pressed leaves, One red, resting), five **Painted film** chains, the theme **Dyed Film** (Cameraless / Direct Film). |
| **Streak** | Uniform 16-tap directional blur : camera-drag motion smear (not luma-gated). |
| **Sharpen** | 3×3 unsharp mask : makes dithers bite and posterized bands snap. |
| **Fold** | A single-axis mirror at a movable seam with a slide offset : one deliberate fold, kept asymmetric. |
| **Transform** | Zoom / pan / rotate the sampling frame (wrap or clamp), with **edge crop** (independent up / down / left / right insets); with Shape set, clips the layer into a geometric silhouette. **Slide** makes zoom, pos and rotate travel to a new value over that many seconds instead of jumping, **glide** sets how they land (softly, or springing past the mark and back). |
| **Stutter** | Probabilistic frame holds : horizontal bands freeze independently on their own irregular clocks, with optional blackout (no manual fire : it runs on its own clock). |
| **Sync Loss** | Vertical hold rolling away plus horizontal tear bands on a stepped clock : the broken-monitor register. |
| **Row Echo** | Chance-selected row bands freeze onto their top line and repeat downward : a line-hold smear. |
| **Byte Corrupt** | Bit-depth crush plus per-block arithmetic scrambling that folds channels into each other : data damage, with a warped block grid. |
| **Ringing** | Alternating-sign high-pass edge echoes repeating at a fixed distance : compression ghosting / over-sharpened broadcast. |
| **Tracking** | VHS tracking error : a noisy head-switch band placed by position and crept by roll, a wandering freeze line, analog x-distortion and tinted chroma bleed. |
| **Motif** | Spatial counterpoint : re-instantiates the image's gesture elsewhere, transposed (translated / rotated / scaled / mirrored) as directional echoes, never radial. |
| **Feedback Zoom** | The image feeds back through a zoom and twist, echoes marching inward / outward : mix-decay so trails converge instead of blooming. |
| **Force Lines** | Incrustation along the image's own lines of force : luminance-contour bands slide along the local gradient's tangent (alternating directions), the image cut and inlaid along its own structure. |
| **Aperture** | A projector's gate over the image : iris, slit, or film-gate rectangle, with a real gate's couplings: **flicker** re-rolls the opening on a drawn cadence, **defocus** softens the image as the aperture closes. |
| **Distort** | Ten warp modes on one control set : wave, ripple, bulge, pinch, swirl, shear, glass, corrugate, pull, turbulent. |
| **Perspective** | Lays the layer on a plane in space and looks at it through a lens. **tilt** leans it back into a floor, **turn** swings it into a wall running off to the side, **roll** spins it in its own surface; **lens** runs from a flat telephoto to a wide angle whose lines converge hard (the plane keeps its size in the frame), **zoom** and **shift** place it. **bend** curls it like a curved screen or a bowed page and **wave** ripples it into a ribbon (**waves**, travelling at **wave rate**), across or down. **repeat** keeps one card floating in space or tiles it (plain or mirrored) to the horizon, **travel** and **drift** slide the picture along the plane, **fog** fades the far side into the layers below, **shade** darkens what turns away, **soften** filters the far side so fine lines crawl less. Ten presets (Floor, Corridor wall, Ribbon, Endless road, Horizon…). Put it after Lowercase, Op-Art or Interference and flat line fields become architecture. On the full dome (fill) it is stretched like any picture but keeps its proportions (its view kept square, so the plane's lines run true on the dome). |
| **Slit Buffer** | A write head sweeps across the frame, freezing the live image into a buffer as it passes : a real slit-scan (normal / inverted / pendulum). |
| **Difference Bloom** | Frame-difference motion key : only what moved survives, spread softly; still areas fall to near-black. |
| **Triangle Flicker** | Triangle-wave rhythmic brightness flicker with an optional hard strobe and beat channel-shuffle : clock it to tempo. |
| **Colorize** | The picture read through a table of **sixteen colors** you set, the way an early digital video instrument did. **type** picks what chooses a level : **brightness** (its tone, floored into equal bands), **hue** (its color, at its own brightness; grays go by tone), **tint** (the table's color at that tone, the picture's brightness kept), **glaze** (the picture seen through the table like colored glass), **channels** (red, green and blue each read the table alone), **wrap sum** (the three channels' levels added and wrapped past the top : thin oil-on-water bands), **contour** (a line where the tone crosses a level, in that level's color, over the picture) and **repeat** (the table run 1 to 8 times across the tones). **depth** runs from the full colorize (1) through the untouched picture (0) into the same colorize of the picture's negative (-1). **levels** cuts the tones into 2 to 16 bands, their colors taken evenly through the table, **steps↔soft** turns the hard bands into blends, **rotate** turns the table and **cycle** turns it on its own (levels a second : classic color cycling), **settle** lands a new table level by level, darks first. The table strip over its controls : sixteen named tables (Ink to paper, Ember, Sea glass, Oil on water, Night signal, Two-ink print…), a swatch per level to recolor (each with its M : hue, saturation and brightness modulate), **ramp** (an even ramp between the first and the last level) and **reverse**. Fifteen presets. |
| **Tritone** | Analog CV colorizer in three colors (called Colorizer before v1.3.6) : luminance through gain + bias, soft-clipped, then a smooth 3-colour gradient (a scan-processor colouring stage). |
| **Wavefold** | Analog wavefolder on the video signal : drive the value and repeatedly reflect it inside [0,1], carving hard contour bands. |
| **Rutt** | Rutt/Etra-style scan processor : horizontal scan lines displaced vertically by the image's own luminance (a wireframe topography). |
| **CRT Screen** | A whole-tube finish : barrel curvature, edge chromatic aberration, scanline grille, corner vignette, rounded bezel. |
| **NTSC** | Composite-video crosstalk : YIQ encode/decode with **dot-crawl** artifacts, a **carrier** beat, chroma **fringing**, and **interlace field modulation** (even/odd fields pulled apart in hue and warp); the analog-broadcast register, cheap enough to run per-pixel at 60 fps. |
| **Pixelmask** | Stencil the image through a pattern (aperture grille / shadow mask / dot / line / bayer / noise); an RGB-triad option gives real phosphor stripes. |
| **Light Trails** | max()-blend trails : the brightest pixels persist and streak (long-exposure light-painting); optional drift. |
| **Decay** | Analogue generation loss : chroma bleed, block crush, head-switch jitter, a bounded feedback ghost, tape noise and dropout lines; only ever degrades. |
| **Abstraction** | One knob from representation to abstraction : luma-driven displacement + posterize + desaturation; a source dissolving into moving matter. |
| **Wide Time** | A temporal average across the last N frames : the image crossfades with its own recent past into evolving scapes (mean / brightest / add / screen / difference / darkest / burn, the blown-out one). Because those modes brighten or darken by construction, a **preserve** dial re-anchors the output's exposure to the live image (0 = the raw accumulated look, 1 = fully re-anchored) so you can keep the base colours readable without pre-compensating with contrast. |
| **Hue Rotate** | Rotate the image's hue, optionally weighted by luminance : the missing colour primitive, beautiful under a slow LFO. |
| **RGB Shift** | The three channels pulled apart geometrically (offset + independently scaled about centre) with an animated wobble : the channel-separation look. |
| **Granular** | Video granular synthesis : the frame shattered into a grid of windowed grains, each rotated / scattered / scaled, with a persistent buffer for temporal smear. |
| **Tiles** | An analysis/resynthesis grid : each cell its average colour, redrawn as a tile whose size follows its luminance (bright swells, dark shrinks to nothing). |
| **Optical Rain** | Shatters the image's edges into downward-drifting vertical streaks, each carrying a red/cyan disparity : a floating tactile texture under anaglyph 3D. |
| **Phosphene** | The retinal afterimage that names the instrument : a bright stimulus burns a lingering complementary-colour negative ghost that slowly decays. |
| **Shatter** | Motion shown as texture. A still is grabbed again and again (**grab rate** up to 8 Hz, **sync** to a bar, 1/2, 1/4 or 1/8 of the tempo, or **grab ▸**) and a 1-bit **pattern** switches each pixel between that still and the live picture : checker, lines, columns, diagonals, bricks, dither, cells, or **key** (the picture's own darks show the still, so a bright moving subject leaves its last grab behind). Where nothing moves the still is the live picture and the pattern vanishes; anything that moves breaks into it. **scale** (in 1080p pixels) and **density** (the exact share of pixels showing the still) shape it, **flip** and **slide** move it while keeping that share, so a fine pattern never flashes as a whole. Eight presets, the **Store · Shatter** chain, the **Shatter** Generate theme. |
| **Crawl** | Colours each place by how long ago it last changed. A pixel that changes past the **threshold** is stamped with the time and the stamps are read through a palette : motion leaves bands of colour behind it, each band the places it passed at the same moment, and **cycle** turns the palette so the contours crawl along its path. **band** is the seconds of history in one turn of the palette, **steps** makes hard bands (0 : smooth), **palette** is a ramp of 2 to 5 **color stops** (slate to amber to bone by default, never a rainbow) or the **picture**'s own colours; **fade** (up to 60 s) gives places back to the live picture, **ground** is live, black or clear, **clear ▸** starts over. Eight presets, the **Store · Trail Crawl** chain, the **Trail Crawl** Generate theme. |
| **Store Zoom** | The picture read through the address counters of a low-resolution frame store. One **zoom** (0.5 to 12; below 1 it shrinks and repeats) enlarges and cuts into blocks at once, the blocks uneven, the stepped look of a hardware zoom; **magnify** at 0 keeps the picture in place and only cuts it into blocks. **stretch** makes the blocks tall or wide, **pan** and **scroll** wrap around the frame, **mirror** (left / right or top / bottom) folds where the address runs off the end, so it moves with pan and zoom, and **lines** and **pixel width** are the store's own. Eight presets, the **Store · Uneven Zoom** and **Store · Mirror Scroll** chains, the **Store Zoom** Generate theme. |
| **Compress** | Real intra-frame compression artefacts (the JPEG/MPEG keyframe look): macroblocks crushed toward DC + coarse low-frequency reconstruction, chroma subsampled so colour bleeds across luma edges. **show what is lost** turns it into an error-level picture : the difference between the picture and its compressed self, amplified by **loss gain**, colored by **channels**, **heat** or **white**, screened over **picture under** of the picture (flat regions dark, edges, grain and starved colors lit). Presets What is lost, Loss heat, Forensic white; the chain **What the Codec Throws Away**, the theme **What Is Lost**. |
| **Databend** | The byte-editing register (the stream, not the motion): bands tear and jump on a stepped clock, some hold-and-repeat their top line, channels rotate out of registration. |
| **Pixel Sort** | The signature glitch pixel-sort : contiguous runs inside a threshold band pulled toward their brightest value along an axis, streaks stopping dead at the band edges. |
| **Time Glitch** | Time smeared, then **broken inside its own memory** (asked as "a kind of time effect mixed with chaotic glitch, so you drop it, it warps time a bit like Sediment / Wide Time / trails, but then glitches those trails inside its feedback loop and post too"). The picture keeps a memory of its recent past (**time** : from a two-frame smear to about eight seconds; **mode** : **lights** held, the default, a **smear** (the mean) or the **darks** held; **drift** breathes it in or out) and on a stepped clock (**rate** up to 16 a second, or **sync** to a bar, 1/2, 1/4, 1/8, 1/16 of the tempo) **chaos** grows soft regions of damage in that memory, warped like ink, that swell, slide and heal from step to step (each change flows in over part of the step : no blocks, no cuts), **inside** the loop : flowing along their own swirling current (**shift** : how far the memory is dragged), torn sideways in tears that bend, stuck (they stop fading : frozen in **smear**, while with **lights** or **darks** a brighter or darker live picture still gets in), crushed to a few levels (**crush**), red and blue pulled apart (**split**). The memory feeds back, so every glitch is smeared and remembered and glitched again on the next step. **after** deals a second round on the way out, not kept (a liquid pull along the current, bent tears, the color split, the channels turned in soft patches). **grain** is the size of the regions. **burst ▸** is a fit of chaos that dies away over **burst length** (bind a beat or an onset), **audio** raises the damage across the frame from its band of the sound, **clear ▸** empties the memory. 8-bit memory with stochastic rounding (as Wide Time), the step folded again in the output pass so the newest light shows this frame. Twelve presets (Lit memory, Smeared memory, Light painting gone wrong, Dark residue, Codec rot, Torn tape, On the beat, Burst only, Breathing outward, Audio damage, Melting memory, Marbled), the chains **Glitched Memory** and **Rotten Trails**, the theme **Glitched Memory**. |
| **Break** *(Glass)* | The picture **cracks like a pane hit by a stone** : one hit and cracks race out from the **impact** (**shards** of them) and round it (**rings**, fine near the hit, wide far out), **wander** off a straight line, some segments missing (**broken** : neighbors join into long spikes and odd pieces). The pieces **tilt** and catch the room's light (**light**, which never moves with them) on their faces and on the chamfered edge of every crack (**bevel** : a mirror highlight, mixed toward the room's pale light, never added : no glow), bending what they show like thick glass (**refract**). **then** : **hold** (they stay cracked until the next hit), **drift** (they float apart, turning, and the pane is whole again after **time**), **fall** (one after another under gravity, out to the rim on the full dome) or **heal** (out and back together over **time**, the default). **force** is how hard the hit is, **behind** what shows in the gaps (nothing, so the layers below, up to the picture in shadow). Hit it with **break ▸** (a beat, a kick, MIDI, OSC, a Body rule), a **click on the preview** (it breaks where you click : [Clicking the preview](#clicking-the-preview)), a pinch, or let it break by itself **every** few seconds or on the tempo (**sync**, at most three hits a second : the flash rule), landing round the **impact x / y** by **scatter**. **PANIC** leaves the pane whole until the next hit (it used to land a new one on top of the recovery). On the **Master FX** the gaps and the crack lines show black (with **behind** at 0), on the preview and on every output alike. Bind a hand's position to **impact x / y** and it breaks where you point. One fragment shader : polar cells round the hit with noise wander, the piece under each pixel found by walking back along the way the pieces move. A different crack pattern for every hit. (The frame-store **Shatter** is another effect, unchanged.) Ten presets (Pane, Cracked and held, Falling glass, Drifting shards, Windscreen, Every bar, Heavy stone, Hairline, Ice, Smash on the half note), the chains **Smashed Screen** and **Healing Glass**, the theme **Broken Glass**. |
| **Key** *(Utility)* | Cuts part of the picture to **transparency** so the layers below show through (it complements the AI Silhouette : a performer on a green cloth, things that are not people, a keyed feed). **mode** : **color** keys out one **key color** by its angle off that hue in the color plane, so a cloth keys in its folds and its lit parts alike (a green or blue screen, a colored costume, a projected color), with **despill** taking the key's cast off what stays; **saturation** keeps the colored things and cuts the grays; **edges** keeps only the outlines (the brightness spread round each pixel); **channel** makes brightness, red, green, blue or the picture's own alpha the transparency. **tolerance** is where the cut lies, **softness** its edge, **choke** eats the matte in (or grows it out below 0), **feather** softens it, **invert** keeps what was cut (keep only the red costume), **show matte** draws it white on black to set it up. On the **Master FX** what it cuts shows black, on the preview and on every output alike (the projector, NDI, Spout / Syphon, a recording, the dome), before the finishing stages (Vibe, Context, Finalizer). Per pixel, nine reads (under a millisecond at 4K). Never dealt by Randomize. Ten presets (Green cloth, Blue cloth, Tight green, Keep the red costume, Colors on gray, Only the vivid, Outlines, Bold outlines, Brightness as alpha, Black cut out), the chains **Outlines Only** and **Color Isolate**, the theme **Cut by Color**. |
| **Droste** *(Distortion)* | The picture **inside itself, forever, wound into a spiral** (the Droste effect, one pass of complex log and exp). Each turn goes one level deeper : a copy of the whole frame **level scale** times smaller. **strands** is how many arms it winds in (0 = plain nested frames, negative winds the other way), **arms** how many copies go round, **zoom** flies into it without end (levels a second, negative flies out), **spin** turns it, **twist** is a fixed turn, **level offset** scrubs the flight by hand. **center x / y** is where it winds to : a click or a drag on the preview sets it, a hand can be bound to it. **shape** nests the whole **frames** or a round window (**circle**); **edge** draws a thin dark line where the levels meet. Where a level shrinks under two pixels the spiral settles to the picture's mean (no crawling at the vanishing point). Never dealt by Randomize (dealt into random scenes it vanished into the texture or took the whole layer). Ten presets (Spiral, Nested frames, Two strands, Wound backward, Round window, Deep and slow, Turning, Three arms, Framed, Off center), the chains **Droste Spiral** and **Frames in Frames** (Space), the theme **Endless Spiral**. |

</details>

### Native nodes

These run a TypeScript class behind a header-only ISF (so the auto-UI, presets and
modulation still work). They keep **inter-frame state** : flow fields, frame rings,
accumulators. The three **sidechain** nodes (Transfert, Convolution, Mosaïque) read
another layer, so they are **Layer-FX only** and get a layer picker in the Inspector; the
**self-contained** nodes run in any rack (Faultline is happiest on the Master, where
the whole programme glitches at once).

The last five are **classic TouchDesigner recipes** : the TOP moves people reach for
in TD, as one-click rack effects. Each reads an optional other layer through a
labelled picker in the Inspector (**map**, **control**, **palette**; the three-input
**Matte** gets two : *input 2* and *matte*) and falls back to its own picture when
none is picked, so all five run in any rack.

<details>
<summary><b>The full node catalogue (36)</b> (click to expand)</summary>

| Node | Description |
|---|---|
| **Transfert** | Imprint another layer's **motion** onto this one (optical-flow transfer) : *Déplacement* warps by the sidechain's flow, *Traînée* is a flow-steered line blur. |
| **Convolution** | Treat another layer as a convolution **kernel** : every bright pixel of this layer stamps a scaled copy of the sidechain's shape, transferring its glare / texture / energy. |
| **Mosaïque** | **Spatial concatenative synthesis** ([Assemble](#assemble--the-automatic-editor-key-e)'s sibling on the other axis; after CIS + Image-Melding). The frame is cut into patches, and each is replaced by the **corpus tile** (from the sidechain layer) whose colour + structure match best : tiles flip/rotate and **re-tint** to fit, matches **hold** across frames so it doesn't boil. Cell **shape** goes grid → **brick** → **voronoi** (organic polygons of varying size) → **warp** (a noise-bent grid), with an **irregular** amount and a **drift** that slowly evolves the shapes; **melt** softens the seams. |
| **Réponse** | Temporal convolution : the layer's last 16 frames summed through a shaped attack/decay envelope (reversible): a convolution-reverb for image. |
| **Feedback** | A full video-feedback engine (in the class of hardware video frame stores) : the last frame re-sampled through a drifting off-centre transform + self-displacement, held at the edge of chaos by AGC + a noise floor. **Couple** runs a second buffer under a diverged transform and cross-mixes it (emergent behaviour no single loop shows); a delay-tap ring with **RGB delay** (channels sheared in time) and an echo **route** (back into the loop, or feedforward onto the output only); blend modes. A **keyer** gates what re-enters : on **luma** (key black / white) or **chroma** (key desaturated / colourful), so only the keyed region trails; a **placement** switch puts the spatial process on the recirculating buffer (*feedback* : a wandering tunnel) or on the incoming live image (*painting* : the source smeared into a still accumulator that holds its shape); and a per-repeat **hue cycle** and **sat drift** bleach the trails toward grey or intensify them toward neon as they age. |
| **Codec Mosh** | The real datamosh, through an actual H.264 encoder and decoder (the graphics card's own, the processor's when it has none free) with the stream broken on purpose. At a cut in the layer (**mosh on cuts**), on **mosh ▸** or on the **mosh rate** clock, the new picture's keyframe is **withheld** : the new motion drags the old picture around and only the blocks the encoder repaints let the new one through, until a clean keyframe returns (**refresh** : never … a quarter second, or **clean ▸**). **Bloom** repeats each motion frame (the smear compounds), **drop** loses some (errors pile up), **motion from sidechain** paints another layer's movement onto this one (it re-seats this layer's picture first, and on mosh ▸). **Blocks** is the encoded size (fine 960 · medium 640 · coarse 416 · huge 256 px long edge : the 16-pixel macroblocks grow on screen as it shrinks) and **quality** the per-frame quantizer (starved … clean, no restart). Runs a few frames behind its input; each one holds an encoder, so keep a handful at most (Randomize never deals it). 10 presets, the **Codec Rot** and **Keyframe Hunger** master chains, the **Codec Rot** Generate theme. |
| **Datamosh** | The codec-mosh look, real-time and codec-free: optical flow quantised to macroblocks advects a feedback buffer (the P-frame smear). Refresh (the I-frame) down + a scene cut = the bloom; **sticky/melt/fluid** modes; **actants** : sparse autonomous frozen patches that drift along the flow; **manifest** reveals a new source only where there's motion; auto-bloom on detected cuts; motion-transfer from a sidechain; **flow-shaping** : a **mosh gate** restricts the smear to moving or to still regions, **edge-repel** pushes the flow off the image's own contours, and **re-sharpen** claws back the mush. |
| **Scanner** | A flatbed-scanner slit-scan : a head sweeps the frame, capturing each line at a different instant; anything moving mid-sweep smears and tears across the scanlines. |
| **Autocutter** | A cut-up collage : the frame recursively split into pieces, shuffled among their slots (and optionally rotated); the layout holds while live video keeps playing inside every piece, and re-cuts on `cut ▸` or an **auto cut** rate. Four dials shape the cut itself: **contour** bends the straight seams into uneven curves that still tessellate perfectly (past 1 it shreds), **curve length** trades many small wiggles for a few long, simple curves, **torn paper** tears the cuts like a torn-magazine collage (one piece over the other, the white core of the paper showing only along the upper piece's ragged edge, loose fibers, a soft shadow; the frame's own edges stay clean cuts), and **mask** peels pieces away into transparent holes : at full mask a single piece survives, and each new cut elects a different one. **Shape** switches between the rectangles and an irregular **Voronoi mosaic** (denser, more organic : every dial behaves the same in both). Set an **auto rate** and a **crossfade** to dissolve one cut layout into the next instead of snapping. Ships 9 presets from *Clean cut-up* to *Last piece*. |
| **Chronoscan** | Per-pixel time displacement over a ~32-frame ring : a control field (slit-scan gradient, luminance, noise…) sets how far into the past each pixel reads, so each region lives in a different present. |
| **Sediment** | Long-term image memory : a decaying long-exposure accumulator (seconds to **minutes**) plus a sparse keyframe store, so the deep past stays recallable and resurfaces through the present. |
| **Parallax** | Real 2.5D from the shared depth map : near features sway more than far ones, with depth-of-field around a focus plane and aerial fog (needs the depth engine on : the Performance tab's picture section). |
| **Depth Scan** | A plane sweeping through the picture's depth, lighting what it crosses : brighter (**brighten**), toward the **glow color** (**tint**), swollen over its own edge (**enlarge**), with a crisp contour where the plane meets the picture (**line** : a depth isoline, pixel-true) and a fading wake (**trail**); **dim the rest** sinks everything it is not crossing. It runs near to far, far to near, back and forth or **by hand** (**by hand at**, for a modulator), once a **period** or on the beat (**sync** : a beat to four bars), **restart ▸** sends it again. **Slice** keeps only a band of depth (**slice at**, **slice width**, **softness**, **keep outside** to invert) and makes the rest **transparent** (a depth matte : the layers below show through), **dimmed**, **black** or a white-on-black **matte** for the Matte node or a mask; **scan in slice** runs the plane inside the band. **Depth from** : the depth (with the depth engine on AI, the model reads the picture entering the effect, not the whole frame : see [Depth](#depth-25d); with depth off its brightness stands in, and the Inspector says so), the brightness or the darkness; **flip depth**. Any rack. Twelve presets, the Master FX chains of the **Depth** group and the Generate theme Depth Sweep. |
| **Eternalism** | Persistence-of-vision as a signal path (Ken Jacobs): two temporal taps a gap apart alternate across a black shutter interval at a drawn rate : an unfrozen slice of time, held micro-motion going nowhere. |
| **Afterimage** | Goethe's complement : where a bright form **departs**, its negative/complementary ghost blooms back and decays; chroma sweeps the ghost from dark subtraction to full complement. |
| **Pulfrich** | Monocular 3D from a temporal eye-delay : one eye reads a delayed image (per-pixel, keyed by depth or luminance) so lateral motion becomes stereo depth; the disparity is temporal, not spatial. |
| **Corrode** | Durational corrosion that only ever grows : a blotch field seeds and creeps as the integrated bury level rises, eating the picture over minutes; it never recovers until you **exhume** (reset). |
| **Decimate** | Time-lapse / sample-and-hold : grabs a frame only every so often and holds between grabs; smooth crossfades the last two grabs from hard snap to continuous slow-tween. |
| **Field Store** | A key-gated store that **never fades**. One low-resolution copy of the picture (**store size** 64 to 512, square, stretched over the frame; **depth** 2 to 8 bits a channel) is written only where a 1-bit **key** lets the live picture through : **brightness**, **edges**, **motion**, **sidechain** (the brightness of the layer picked in **key from**; none : this layer), **transparency**, or none, with a **key level** and **invert key**. Nothing in it decays, so a moving form leaves hard stamps of itself instead of a soft trail. **mode** sets what is written and shown : **trail** (the live figure in front of its stamps), **color trail** (each grab one flat ink stepping in hue : **ink hue**, **ink step**), **ghost** (the stamps at half over the live picture), **catch-up** (the whole frame stored, the keyed figure running ahead of it), **mosaic** (the store over the picture), **reveal** (the store alone : what passes the key paints the picture in out of nothing), **protect** (the keyed parts are never written : a figure vanishes into what was there before), **acquire** (each cell written once, by the first thing through); **show** overrides the display (over, under, instead, double, inside). The **capture** clock : every frame, every N frames, bursts, every bar, 1/4, 1/8, 1/16, or hold, with **grab ▸** and **clear ▸** (the store crumbles away cell by cell). **slide X / Y** drift the store's address, wrapping round the edges. **survive scene changes** hands the store to the next scene's Field Store (Panic flush empties it). Ten presets, the **Hard Memory**, **Sixteen Levels** and **Strobe Ghost** master chains, the **Field Store** and **Revealed** Generate themes; Randomize never deals it (reveal and protect can blank a layer). |
| **Melt** | A seam-local dissolve that **creeps** : reads the picture's own light/dark edges and, inside a band along each, dissolves the node's **own previous frame** back one-sided along the edge normal, so the boundaries between forms soften and slowly walk outward. Edge-driven, not motion-driven, so it keeps melting a still picture; **creep** direction/speed, band **width**, and an edge **gate**. |
| **Faultline** | A dirty vision-mixer : a **rate** clock and a **dirt** probability fire momentary **structural faults** at the output and the picture is completely clean between them (the SLIP skip-law moved to the blend stage). Each fire is one discrete fault : **dropout** (the signal loses lock and cuts out in sweeping streaks), **cut** (a hard cut to the frame frozen at the fire instant), **timebase** (a head-switch knock : scanline-block shear + field roll + a torn switch band), **noise** (a sweeping switching-static band), or **roulette** (a fresh pick each fire). **Depth** severity, **hold** length, **fire ▸** by hand / OSC / a modulator. Best on the Master rack. |
| **Sillage** | Advected-noise feedback (IBFV, van Wijk 2002) : a dye buffer is dragged each frame along a **flow field** and topped up with fresh filtered noise, so the noise smears into flow-aligned filaments (a line-integral / LIC look) and **decays into structure** instead of glowing : a wake of dye trailing the motion, reading as material, not neon. The field is a divergence-free **curl-noise** base (**field** : always flowing, so even a still image streams) plus the image's own **optical flow** (**motion** : its movement advects the dye); steer the wake anywhere with **wind** (a drift of strength *push* in any *angle*) and **swirl** (a spiral about the centre). **dye** tints the wake by the picture so it reads as its own substance, **flow** the streak length, **injection** the decay rate, **grain** the noise frequency. |
| **Toile** | Reworks the picture as a **painting that follows its own structure** : a structure tensor finds each contour's orientation, and the image is smoothed into strokes running **along** it (anisotropic Kuwahara), so forms flatten into coherent paint (steady frame-to-frame, not speckling) while the **edges are preserved**, not washed out. **line** adds flow-XDoG ink : clean outlines measured across each contour and smoothed along it, following the image's own structure. **brush** size, **flatten** hardness, **paint** amount, **line edge** threshold. The real *Peint* + *Griffé* as a rack effect. |
| **Silhouette** | The Silhouette source's looks on **any picture** : the people in whatever enters (a film, a camera layer, an NDI input) are found by the body model beside the picture and drawn as a **cutout** (background removal), a white **matte**, a flat **shadow** or a **hole**, with **trail**, **trail color**, **over the picture** and **mix**; **people** 1-4, **detail**, **smooth**, **hold to the mask**, **threshold**, **softness** (see [Video sources](#video-sources)). **fill** (picked in its Inspector) draws another layer where the people are, with **shade** keeping their own light on it. One body model for every Silhouette effect, taking turns; resting when bypassed or unseen. 19 presets (Cutout … Fitted cutout, and Bodies of light, Made of film, Stained figure, Wake for a fill), the **People** master chains, the **Cut Out**, **Shadow Theatre**, **Absent**, **Afterimages** and **Inhabited** Generate themes (Film Wall). |
| **Drape** | Whatever enters is printed on a **sheet of cloth you grab** : drag it on the preview (or pinch it with the Body page's *pinch = click*), let go and it falls. A Verlet cloth (adapted from Holocloth by Dmitry Kurash, MIT) : **hang** pins its top edge (a curtain, a banner), **flag** its left side (streaming in the wind), **float** none (a sheet drifting, always coming back). **size**, **crumple**, **stiffness**, **damping**, **grab size**; **gravity**, **wind** on the folds with **gusts**, **sound pokes** (each onset a push), **people press** (the Room's people push into it where they stand). **material** : cloth, satin, plastic, chrome, foil (the foil's **rainbow**, **flakes** and **glints**), with a **cloth color** where the picture is transparent, **sheen**, **fold shadow**, the lamp's **angle** and **height**, a **view tilt**; **behind** brings the picture back around the sheet (0 : nothing). **poke** and **reset** are triggers. Any rack; on the Master the whole picture hangs (the chains **Hung Picture** and **Picture in the Wind**), the theme **Drapery** hangs one. The sim runs 44 points across at 120 steps a second (about 1-2 ms), drawn four times finer with smooth (bicubic) folds, square under dome fill. |
| **Touch** | Makes **any picture touchable** : lay a hand on the preview (the mouse, or pinch with the Body page's *pinch = click*) and the picture answers. **mode** : **rings** (a shockwave bursting from the touch and traveling out; drag for a wake of rings), **spread** (pushed away from the hand), **swirl** (twisted round it), **drag** (carried along with it : what is under the hand travels with it), **lens** (a lens under it), **attract** (pulled in). **size**, **strength**; **follow** (1 right under the hand, lower trails behind it, elastic), **fade** (how fast the picture comes back; 0 : it stays pushed), **spring** (creeps back or wobbles like jelly), **soft** (how far a push spreads); the rings' **speed** and **width**. **fire** does the mode's touch once (a shockwave in rings) **at** the center (the zenith on the dome), the **point** or anywhere : bind a pad, a beat modulator or OSC to it; **sound hits** fire it on every onset (a shockwave on the kick). **people push** (the Room's people, where they stand), **by itself** (a hand of its own wanders slowly through the picture), **press the point** (holds the XY **point** down : move it with a modulator). **shade** (matte : what the push bunches up darkens, what it stretches lightens), **color split**, **mix**, **clear**. The pushes live in a displacement field at half the picture's height (at most 720 rows), relaxed by a damped spring every frame; the rings and lenses are drawn over it from a few numbers each. On the dome the field lies on the dome's disc : rings stay round to the rim, a swirl turns round the touch as you see it. Any rack; chains **Touch the Picture**, **Shockwave on the Kick**, **Jelly Picture**, **A Hand of Its Own**, **Water You Touch**; the theme **A Hand in It**. |
| **Ripple** | The picture **seen through water**. A wave height field a third of the picture's height (200 to 720 rows, 32 bits), stepped by the wave equation so rings travel at the same speed at any size; the picture is bent by the water's slope (**refraction**, its colors a little apart : **color split**) and lit **matte** (**crest light** : the side facing the lamp, at **light angle**, goes pale, the far side darker; never a shine), the troughs tinted by the **water color** as deep as **water depth**. What makes rings : **rain** (drops at random places, **drop size**), **sound hits** (a stone on every onset; **hits by band** splits them in three bands, each with its own hits : the lows, under 200 Hz, drop wide stones near the middle, or the point; the mids, to 2 kHz, on a circle between; the highs small stones further out, toward the horizon on the dome; **band spread** scatters them, **band colors** tints each ring with its band's **low**, **mid** or **high color** as it travels out, most where the water moves; off in every older preset), the **stone** trigger (**at** the center, the **point** or anywhere), **its own motion** (what changes in the picture stirs the water), the hand (click : a stone; drag : a finger trailing through the water; a Body pinch the same), **people wade** (the Room's people, walking leaves a wake), **by itself** (a finger of its own trailing slowly through), **press the point**, and `/opsia/touch` over OSC. **wave speed**, **calm** (how fast rings die away), **edges** : **reflect** (the frame's edges are the pool's walls) or **absorb** (a soft shore); **still** flattens it. On the dome the water lies on the dome's disc and **its rim is the wall** : a stone at the zenith rings out to the rim and comes back from all round. Any rack, placed by hand (the dice leave it out : it takes the preview's clicks, and dealt blind it would take them from a source you play by hand); chains **Through the Water**, **Drops on the Kick**, **Downpour**, **Water You Touch**, **Dome · Pool**, **Sound · Band Water**; presets **Band drops**, **Band rain**, **Band rings overhead**, **Clear band water**; themes **Pond** and **Pool Overhead** (Dome). |
| **Slick** | **Crude oil spreading over the picture** : whatever plays (a forest, a dancer, a sky) is slowly covered by a black, heavy, viscous slick that smothers what it touches, with the petrol rainbow only at its thin edges, where real slicks show it. The oil is a thickness field of its own (32 bits, 200 to 320 rows tied to the picture's height, so the slick keeps its size and pace at 1080p, 4K and on the dome) stepped on a fixed clock : it **spreads** as a viscous film (the flux between two cells grows with the square of the oil's depth, the lubrication form of the thin-film equation : thick oil runs, a thin film hardly moves, and crude thinner than its resting depth stops, so a spill settles into a slick), patches merge, **fingers** lets lobes run ahead at the front (its mobility varies by a slow swirling noise; where it runs freely it also rests thinner, so it reaches further), a slow **current** and **its own motion** (the picture's optical flow) carry it, **drips** lets thick oil run down in streaks (outward to the rim on the dome). A thin film runs out a little way ahead of the crude : the sheen. Where it comes from : a **click** on the preview (a spill; hold : it pours; drag : a trail), a Body pinch the same, `/opsia/touch` over OSC, the **spill** trigger, **spill on the beat** (1 beat to 4 bars, the shared clock, so Ableton Link's bars), **sound hits** (each onset, louder : more), **spill at** the center, the point or anywhere, **pour at the point** (the point held, to move with a modulator), and **seeps by itself** now and then (the first one a second after it is put in). **tide** brings one big slick in from the edge **tide from** says (bottom, top, left, right, all round; on the dome, that side of the sky or the whole rim) as far in as it says, and lowered it ebbs back; **coverage** draws the slick over that share of the picture (it thickens where oil already is, so it creeps on from it, and from a few wells), to ride a piece from clean to coated : 0.5 covers about half, 1 all of it, lowered the oil it brought ebbs away while spills stay. **spread** sets how fast all of it goes. **recede** evaporates it, the thin film first (the rainbow edge pulls back), leaving a **stain** (the picture soiled and browned where oil has been); **clean** wipes it all in a short fade. The look follows the thickness, in the order aerial surveys read slicks by (the Bonn Agreement's oil appearance code) : a silvery sheen at the very edge, the rainbow (thin-film interference, the same maths as Thin Film, its orders marbled so they run in streaks, **sheen**), a dark metallic film, brown patches of the oil's true color, then continuous crude (its **crude color** : near-black, brown, tar), with a deep wet shine lit from the lamp (**light angle**, **light height**, **gloss**) and a slow swell for the highlights to glide over, the picture under it only as **relief** (its brightness as bumps in the oil). **thickness** : how much of the slick reads as crude rather than sheen (low : a petrol sheen only); **opacity** : how much the crude hides (lower : the picture shows through, browned). The grid is read through a small wobble at full size, so the edge stays organic at any size. On the dome the oil lies on the dome's disc, round to the rim. Any rack, placed by hand (the dice leave it out : it takes the preview's clicks, as Ripple and Touch do, and dealt blind it would also coat a random picture for good). 60 fps at 1080p and on the 4096 dome (2048² composition) on the RTX 4070 laptop, its heaviest settings included. Thirteen presets (Spill, Tide coming in, Black tide all round, Coated forest, Rainbow sheen only, Tar, Bleeding on the beat, Spills on the kick, Recovery, Brown crude, Running down, Carried by the film, Pour by hand), the **Slick** master chains (Black Tide, Contamination, Petrol Sheen, Spills on the Kick, Oil and Recovery) and the themes **Contamination** (Living Surfaces) and **Black Tide** (Cinematic / Atmospheric). |
| **Inflate** | Blows the layer up into **volume**. Its shape (**shape from** its alpha, what is bright, what is dark) gets a real height, as a skin blown up takes its form : **puff** is how far in it rises, **round** its section (low keeps a flat top and a mitred bevel), **volume** how much the light finds. **material** : clay, plastic, metal, chrome, soap film, glass (with a **glass color split** that widens at the rim and a bright **glass rim**; the preset **Prism glass**), **foil** (holographic : **foil rainbow** 0 is silver, **foil flakes**, **foil glints** that fire as the light orbits; the reflections themselves turn iridescent). **cavity** darkens the creases between swellings. **keep colors** or a **tint**, **gloss**, an **oil film** over anything shiny, a **shadow** on what is outside the shape, the lamp's **angle**, **height** and **orbit**. **flowing** turns what it reflects into bands of light running by themselves, wrapped round the real volume (**flow speed**, **bands**, **ripple**, and **color split** for a prism along their edges).  Text, a logo or a silhouette comes out as live chrome. Runs in any rack; pick a layer as **reflects** and the metal reflects it, the glass bends it. |
| **Morphogen** | **Reaction-diffusion as an effect** : the Reaction source's own simulation (one shared code path) runs on its own grid, so the pattern keeps its size at 1080p, 4K and on the dome, and the layer's picture **feeds and steers** it. its brightness (or its warm and cool **color** : **patterns by**) pushes feed and kill apart, so its darks and its lights grow different species (**dark / light** : how far and which way); it **plants** new growth along its **edges**, where it **moves** or in its **lights**; **follow motion** carries the living pattern along the picture's own movement (its optical flow). The pattern comes back in a **look** : **through** (the picture seen through the pattern, its grooves sinking dark), **ink** (the pattern drawn over it in the **ink** color, growing into transparency), **emboss** (the picture carved by it), **matte** (the layer shows only where it grows) or **warp** (the picture bent along its slopes); **amount**, **mix**, **sparks**, **feed**, **kill**, **pattern size**, **rate**, **sharpness**, **relief** and **light angle** as in the source, **regrow ▸**. Pick a **steered by** layer in its Inspector (a Noise, a film) and that layer does the steering while this one is what the pattern shows. Any rack. 11 presets, the **Field effects** master chains (Grown Picture, Coral Print, Carved Program, Wet Growth, Steered Growth), the **Grown Over**, **Coral Print** and **Noise Garden** Generate themes. |
| **Current** | **A real fluid that carries the picture** : the Fluid source's own stable-fluids solver (one shared code path) runs on its own grid (96 to 384 rows by **detail**, so the water keeps its size and speed at any resolution and on the dome) and the layer's picture is the **dye**. Where the picture **moves**, the water is dragged along with it (its optical flow); **light rises** lifts the bright parts like warm smoke (below 0 they sink; under the full dome they rise to the zenith); **churn** is the water's own restlessness (a few wandering pushes), so a still picture or a generator still gets curled; **swirl** (vorticity confinement), **viscosity**. **memory** is how long the water keeps carrying the old picture before the live one refreshes it (short smears … long marbled drifts), **keep still** lets the sharp live picture through where the water is still, **mix**, **rate**, **stir ▸**, **clear ▸**. Pick a **moved by** layer in its Inspector and its motion and light push the water while this layer is what it carries. Any rack. 10 presets, the **Field effects** chains (Ink Water, Smoke Program, Wet Growth, Stirred by the Top), the **Ink Current**, **Rising Smoke** and **Noise Water** Generate themes. |
| **Remap** | TouchDesigner's **Remap TOP** : another layer's red and green channels become the coordinates each pixel of this layer reads from (red = x, green = y). A gradient layer bends the picture smoothly, a noisy one shatters it. **absolute** is TD's behaviour, **offset** displaces around mid-grey instead; **scale** / **offset x·y** reshape the map, **extend** picks hold / repeat / mirror past the edge, **swap roles** makes this layer the map. |
| **Luma Blur** | TouchDesigner's **Luma Blur TOP** : a blur whose width follows a control image's brightness : **black width** where the control is dark, **white width** where it is bright (pixels at 1080p). The control is another layer, or this layer's own brightness. **control = depth focus** reads the shared depth map around a **focus** plane instead : one depth stays sharp and the rest melts, a real **depth-of-field** blur (Resolume 7.28's Depth Blur, from a node you already have). |
| **Gooey** | The **blur-then-threshold** recipe : the picture is blurred (at half resolution) and cut at a brightness **level**, so shapes that sit close together melt into soft single blobs, the metaball / lava-lamp look. **blur** sets how far shapes reach for each other, **softness** the edge; **fill** shows the crisp source, the blurred colour pushed to full strength, or a white matte; **outside** keeps some of the source around the blobs. **melt** : **everywhere**, or **where it is warm** : then only the places warmed by your hand on the preview (a drag, a Body pinch, an OSC finger : **hand**), the Room's **people**, a hand of its own (**by itself**) or the sound's **hits** melt, in a trail as wide as **heat size**; the heat climbs over **rise**, holds **hold** seconds and cools over **decay**, **dissolve** thins the hottest shapes away, a **halo** of its color paints the melting rim (**halo width**), **cool ▸** cools it all. Right under the cursor on the full dome too. Presets Warm hand, Wax by itself, Burning hits, Room thaw, Cold rim; chains **Warm to the Touch**, **Wax in the Room**; theme **Wax Light**. |
| **Matte** | TouchDesigner's **three-input Matte TOP** : this layer shows where the matte is bright, **input 2** where it is dark. Both inputs are other layers, picked in the Inspector. **matte channel** (luma / R / G / B / alpha), **low / high** levels to choke or soften the edge, **invert**, **swap 1 and 2**. No matte = this layer keys itself by its own brightness; no input 2 = black. |
| **Lookup** | TouchDesigner's **Lookup TOP with a live palette** : this layer is recoloured through a line drawn across **another layer**, so that layer's moving colours become the colour table. **index** by brightness, each channel on its own, or hue; **axis** + **position** place the line, **band** averages a stripe around it (calm colours from a busy palette), **offset** cycles the table, **cycles** repeats it, **mirror** folds it. No palette layer = the picture is its own palette. |

</details>

### Master finalizers : pinned, always last

The outputs keep no transparency (the projector, NDI, Spout / Syphon, a recording, the
dome), and neither does Context : the finished frame is laid over black, so they show
exactly what the preview shows. A **Key** or a **Break** on the Master FX is laid over
black where your effects end and the three stages begin : what it cuts reads as black, the
black the layers sit on, through the stages that follow (before, Context passed the
picture under the cut, so Outlines Only and Color Isolate did nothing).

| Stage | Description |
|---|---|
| **Vibe Palette** | The always-on colour-**mastering** stage: an **opacity** dry/wet on top, auto-levels (temporally smoothed min/max), gamma tone placement, palette map, source mix-back, contrast, saturation, and split-tone. Decides the whole output's look; survives every global Randomize. Ships 56 palettes. |
| **Context** | The always-on **depth** finalizer: temporal trails, a soft key light with volumetric bloom (place it on its pad, or **✎ draw** a path and **play** it : the light travels the drawing with the Metasurface's draw sequencer, direction, loop, time, jump and wiggle; **Vibe Color** lights it in the color the Vibe Palette is painting with), atmospheric haze, spatial blur (yours alone : it starts at 0, and New, Randomize, Variation, Generate and Worlds never set it; its ring-shaped blur and bloom are the default look, and `smoothing` gives the soft version), a depth vignette, a **void / edge-dissolve** (the frame's edges eaten toward black), and a **surface material** (project the composition onto one of 30 scanned materials; **evolution** keeps it from sitting still, as if a little wind moved the projector or the camera). Every parameter at zero is a clean passthrough. When Proximity, Interruption ⇄ Flow, Gesture ⇄ Texture, the World amount, the sequencer's Breathe / Arc or a modulator add blur, haze, trails, depth or the material on top of the sliders, a line under Context's header says what the picture really gets (e.g. `live blur 0.23 · haze 0.13 ← Proximity, World amount`), and its **rest** button puts those dials back to rest (Proximity to 0.5 with its `◑` off, the World amount to 1). |
| **Finalizer** | The last always-on stage: a final grade (input black/white + gamma + per-channel R/G/B gain, and an **opacity** that fades the whole picture to black), sharpen, and physically-modelled grain over everything (on the dome, its film and digital grain is drawn after the mapping, in the master's pixels; its **crt** and **vhs** characters carry the same scanline **parasites** as the [Grain](#the-catalogue-67-effects) effect), plus an **output shaper** (clip the frame to any of ~21 silhouettes with a drop-shadow, filled by a colour or the Background; a clean edge at any resolution, or as soft as its **feather** asks; **post warp** measures the shape on the projector, after the Mapping warp, so a circle stays a perfect circle however the picture is keystoned to fit, where it used to come out an oval; **z tilt** and **z turn** lean the shape's own plane into depth, a disc seen at an angle, on top of the picture's warp), the **anaglyph 3D stage** (`stereo`: off / red-cyan / grayscale, with depth, convergence and invert : this is where the shaders described as "at home under anaglyph" get their glasses), the **Cameraless film hold** (a hand-made-film pass: draw-clock hold + boil / flutter, granulation and splice; **grab ▸** re-draws or re-freezes it on a trigger), and **film damage**, modelled on real prints and working with or without the hold : **dust** that changes every film frame (24 fps, Super 8 18; mostly tiny specks, rarely a big mottled clump, dark on the print or white sparkle from the negative, the odd fibre), **scratches** that run along the strip (they last, wander slowly, break up, dark / white / emulsion-coloured, sometimes in tramlines), the **film gauge** (35 mm / 16 mm / Super 8 scales it all) and **dirt on** (print / mixed / negative), plus **burst ▸** : a dirty stretch of film passes the gate (four to eight times the dust for about a second, even with dust at 0), to fire on a beat or an onset (bind M, MIDI or OSC). Sizes are in fractions of the frame, so a 1080p render and an 8K dome master look the same. All of it ships **off on a fresh or New session** and is switched on by the direct-film Worlds (Griffé · Peint · Pressé) or by hand, so a blank slate never opens with specks over the picture. The **output shape comes last**, after the film hold and the damage : the film weaves and gathers dust inside a fixed aperture, and the fill outside stays clean. Neutral at defaults. |

In the **Finishing** view (key `F`) each stage is split into labeled sections : Vibe
Palette (palette · color chord · tone · split-tone), Context (softness · distance ·
light · surface material), Finalizer (grade · character · 3D · hand-made film · film
damage · output shape). A section's on/off switch sits in its header, and a section
switched off folds away until you turn it on (or click its header); a section without a
switch says its state in its header instead (`3 stops · smooth · 50% source`, `neutral`,
`trails · bloom`, `clear`, `glow 40% · post`, `off`…), so a folded stage still reads at a
glance. Rows that do nothing right now are grayed, with the reason in their tooltip : the
chord's hue, chroma and spread while the chord is off; everything that only shapes the
Vibe's palette (the strip, bands↔smooth, dither, auto-levels, gamma, sharpen) at source
mix 1; haze color while haze is 0; the light's size and color while glow is 0 (its color
stays live while the surface material uses it); the surface's controls at relief 0. A
parameter a modulator, a Macro knob or a performance macro is moving is never grayed. A
color row is its swatch and its hex value (the stages read only a color's RGB).

The Vibe's **palette** is one **strip** : the gradient the picture's light is mapped into
(darks at the left, lights at the right), drawn with the shader's own maths, so bands,
smooth and anything between look as they will; its stops sit under it at their places
(click one to pick its color), and **stops used** is **2 · 3 · 4 · 5** (with its M). A
color chord shows the colors it makes there (the stops can't be picked while it is on). Each stage's **↺** puts it back
as a New session starts it, every parameter included (modulators stay bound).

`toggleFinishing` bypasses/enables the three as one bank; they are excluded from
Randomize (only their own dice re-rolls their params, holding brightness-critical
bands neutral). After the finalizers, the **Flash-safety limiter** has the true
last word on the frame.

### Blend modes

20 modes, shared by the layer→stack blend and (via `sourceBlend`) the A/B mix,
in index order (for OSC): `normal, 50add, add, subtract, multiply, screen, overlay,
softlight, hardlight, darken, lighten, difference, exclusion, dodge, burn, wrap,
weave, lumakey, consume, lightercolor`.

The blend menus (the layer's blend and A/B mode, the Mixer's) are the app's own list :
they always open downward under their button (scrolling inside when the window has no
room left), with readable names (**50 add**, **soft light**, **luma key**, **lighter
color**...); OSC and sessions keep the names above.

**50add** is an additive crossfade, the mixer's way of fading clips : the layer's
opacity at 0 shows the layers below alone, at 0.5 it adds the layer on top of them
at full, at 1 it shows the layer alone (the stack faded out under it). On the A/B
mix the same with A and B : 0 is A, 0.5 is A plus B, 1 is B.

**lightercolor** (TouchDesigner / Photoshop's *Lighter Color*) keeps the WHOLE pixel
of whichever side is brighter, so hues never mix channel by channel the way
**lighten** does : two pictures interlock as clean shapes instead of blending.

Weave, lumakey and consume are **relation modes**, at their best on the A/B mix:

- **weave** : each source's brightness displaces the other's picture, then the two
  interleave : a woven two-source warp;
- **lumakey** : B keys into A by luminance;
- **consume** : a *stateful competition field*: A and B fight for territory
  frame-by-frame (a reagent surface remembers who held each pixel), so the mix
  boils and creeps instead of crossfading.

They work as layer blends too, against the stack below : weave displaces the layer and
the stack by each other's brightness and interleaves them, lumakey keys out the layer's
near-black background, and consume runs the same competition field between the layer
and the stack (the brighter side eats).

---

## Source Editor : your own shaders (`Alt+E`)

`Alt+E` (`Cmd+Option+E` on a Mac, so Option+E still types accents; or **`{ }`** in the
Transport bar) opens a page for writing shaders : the code
in the middle, your shaders and every built-in one on the left, a live preview on the
right. They are ISF, the format every generator and effect in Palinopsia is written in :
a JSON header between `/*` and `*/` declares the controls, the GLSL below draws the
picture (an image input named `inputImage` makes it an effect).

![The Source Editor](docs/images/interface-source-editor.jpg)

*The Source Editor : your shaders and every built-in one to copy on the left, the code
in the middle (here the feedback template, a trail that keeps the last frame), and on
the right the live preview, its compile time and the controls its header declares,
playing it there. Save, **use** (on the selected slot) and **new from…** sit along the
top.*

- **Start from something.** `new from…` gives a generator, an effect, or a feedback
  template (a persistent buffer that keeps the last frame); the left lists every
  generator and effect written in ISF (Vibe Palette, Context and Finalizer too), each list in
  alphabetical order, and any built-in generator or
  effect on the left opens as a copy (the built-in is never written over); `open file…`
  reads an ISF file from anywhere (`.fs`, `.frag`, `.glsl`, `.isf`).
- **It compiles as you type.** A moment after you stop, the preview plays the new
  version. While it does not compile, the last good one keeps playing and the error is
  marked on its own line (header included); the problems list goes there in a click. A
  few ISF traps are caught before the compiler sees them : `IMG_NORM_PIXEL` given a
  computed coordinate, an `event` compared with a number, no `gl_FragColor`.
- **Try it.** The controls the header declares appear under the preview (sliders,
  menus, toggles, colors, points, a button for an event, named by its `"ACTION"` or its
  label) and play it there. An
  effect reads a built-in generator, or the live picture. A control's `"HINT"` in the
  header is its hover help, here and in the Inspector (the agent reads it too). A whole
  number (`long`) with a range and no listed values is a menu up to 64 entries, a slider
  beyond.
- **Keep it.** **Save** (or `Ctrl/Cmd+S`) writes `<name>.fs` into the **Shaders** folder
  beside your Sessions and Recorded folders (`folder` shows it). Saved, it is one of **my
  shaders** : listed first in the source menus (a generator) or the effect menus (an
  effect), with its controls in the Inspector, modulatable like any built-in. The **use**
  buttons save it and put it to work at once : on the selected source slot (a
  generator), on the selected layer's effects or the master effects (an effect). Saving
  a new version while it plays reloads it live, everywhere it plays. Saved with errors,
  the file is written but the last good version keeps playing ("Saved, not loaded : it
  has errors"), and **use** waits until it compiles. If the shader you are editing is
  changed elsewhere (the agent, a session), the editor says so : **reload** or **keep
  mine**. Every version written over or deleted is kept in `Shaders/.history` (the
  newest 30 per shader).
- **Sessions carry them.** A session keeps the source of every shader of yours it plays
  (in its layers and its scenes), so it opens the same on another computer; a shader
  restored that way is marked as coming from the session until you save it. A session
  whose version of a shader differs from yours plays its own, entered as
  "<name> (session)" (or "(session 2)" if that name is yours already) : yours stays as
  it is. Names that differ only by punctuation
  ("Waves 2", "Waves_2") are one shader : saving one replaces the other.
- **delete** on a shader that plays : the file goes, and it keeps playing where it is (the
  session carries it).
- Closing (`Esc`, `Alt+E` / `Cmd+Option+E`, **Close**) keeps what you were writing for next time, quit
  included. **delete** removes the shader from your folder (a second click confirms); it
  stays open, unsaved. While the editor is open, the app's own shortcuts wait.

Shaders made with other ISF hosts mostly open as they are. Palinopsia's own extras work
in yours too : `uniform float PH_speed;` is `TIME` integrated at the control called
`speed`, so moving it never makes the picture jump.

---

## Resolume OSC mapper (key `K`)

A matrix to drive **any Resolume address from Palinopsia's signals**, sketched and
re-sketched live : rows are Palinopsia, columns are Resolume, click a cell to connect.
It grew out of a Max patch built for the same job (`udpreceive` → per-feature routes →
`speedlim` → `matrix 18 30` → `udpsend`), and keeps its habits.

- **Open .avc** reads a Resolume composition straight from its file : layers (with
  their names and groups), groups, columns, the current deck's loaded clips, every
  composition / group / layer effect chain, and each dashboard's links with the
  parameter each one drives. That becomes the columns, grouped per composition /
  selected clip / group / layer / columns / clips : **dashboard links** first (the usual
  way a Resolume set is built to be played), then masters, opacity, bypass / clear,
  effect bypass / mix / parameters, column and clip **connect** triggers. Groups fold
  shut; a folded group still shows the columns that carry a connection. **↻** re-reads
  the file after you change the set and save, keeping every connection whose address
  still exists.
- **Rows** : any modulator, Macro knob, audio / vision / body feature, or **any `/opsia`
  address** (the whole OSC surface). 18 by default, like the patch (8 modulators, 6
  picture features, 4 sound features). Each row has a **smooth** and a **gain**.
- **Pins** : click a hole to connect, drag to paint several, right-click a pin to set
  its **amount**. A pin wears its signal family's color (modulators, Macro knobs, audio,
  vision, body, OSC), grows with its amount and glows with what it carries; each column
  group has its own color band, rows show how many pins they carry, and the line under
  the board says what is under the cursor. Several rows into one column combine by
  **mean / max / sum**.
- **Columns** : **float** (with a **low / high** range : Resolume parameters take 0..1),
  **toggle** (0 / 1 with hysteresis) or **trigger** (sends 1 each time the value rises
  past the middle), a **smooth**, and a **test** (double-click the column : a float
  sweeps up and back, a trigger fires, a toggle flips) to find the control in Resolume.
- **Learn** : turn on Resolume's OSC **output** (Preferences › OSC, target
  `127.0.0.1` : Palinopsia's OSC input port) and move any control in Resolume : its exact
  address becomes a column. Transport positions and meters are ignored.
- **Add an address by hand** for anything else.
- **scene → column** : recalling Palinopsia scene N connects Resolume column N (+ an
  offset), the patch's scene trigger.
- **8 snapshots** of the connections : click recalls, shift+click stores.
- **🎲 Roll the pins** : every row gets none, one or two new connections at random
  amounts, among the unfolded groups' float and toggle columns (never a trigger, so no
  clip or column launches at random, and never the composition master); **↶** puts the
  previous pins back. MIDI-learnable.
- **Lock** : no connection, row or column can change (sending, snapshot recall and
  scene follow keep working).
- The mapping is **saved with the session**, lock and all.

Sending runs at the chosen **rate** (5–60 Hz); only connected columns send, a float only
when it moved, all in one batched message per tick. The **Resolume** section of the
Connect tab shows whether it is sending (where, how many pins, messages a second),
turns it on and off, and opens the mapper. In Resolume : Preferences › OSC ›
**Input** on (port 7000 by default); set the same host and port on the page.

---

## OSC implementation

All addresses live under `/opsia`; any other address is a controller's own, learned
with [OSC Learn](#osc-learn--any-controller-in-its-own-addresses) (Resolume's
`/composition/…` feeds the Resolume mapper). **Every continuous
control takes a normalized `0..1` float** scaled to the target's declared range.
Enums accept a name (`s`), an int index (`i`), or a `0..1` float across members.
Bools/toggles are true at `≥ 0.5`. Triggers fire on the **rising edge**. **BPM is
the only raw value.** All indices in addresses are **1-based**.

The **OSC** section of the Connect tab is in two halves : **↙ IN** (listen on/off,
the port, the address to send to, the multicast groups, the last message) and **↗ OUT**
(**FEEDBACK** and **MARK**, then the destinations, each ticked for what it gets), each with a light that
blinks with its traffic and its messages a second, also shown in the folded header.
**monitor** opens the OSC monitor : every message coming in and going out, live (time,
direction, address, values, and where an outgoing one went), filtered by direction and
by address, with pause and clear; its **latest** view keeps one row per address (last
value, how many, how long ago). It records only while open; the OSCQuery web stream is
another protocol and is not shown.

### Inbound (control → instrument)

**Layers** : `/opsia/layer{1..4}/…` (canonical; the segmented form
`/opsia/layer/{1..4}/…` is also accepted).

| Address | Type | Meaning |
|---|---|---|
| `…/opacity` | f | Layer opacity (0..1) |
| `…/speed` | f | Layer speed (0..1 → 0..20×) |
| `…/mix` | f | A/B source mix |
| `…/trail` | f | Feedback trail amount (with a Loop rack : how much of each pass comes back) |
| `…/loopblend` | i / f / s | How the returning picture meets the new frame : `mix·add·screen·lighten·darken·multiply·difference·xor·key` (index, 0..1, or name) |
| `…/loop/fx/{i}/{input}` | f · color · point2D | A Loop-rack unit input (the effects inside the layer's feedback) |
| `…/loopdelay` | f | The loop's delay : `0..1` squared over 0..4000 ms (as the slider), or a number above 1 as milliseconds |
| `…/loopsync` | i / f / s | The delay in beats : `free·1/16·1/8·1/4·1/2·1 bar` (index, 0..1, or name) |
| `…/blend` | i / f / s | Layer blend mode (index, 0..1 across 19, or name) |
| `…/sourceblend` | i / f / s | A/B blend mode |
| `…/mute` · `…/solo` · `…/feedback` | bool | Toggles (≥ 0.5) |
| `…/vary` | trigger | **Vary** this layer : a variant at its own amount (its Vary button) |
| `…/source/{A\|B}` | s | Set source shader (id / name; `none` empties the slot, `loop 2` plays layer 2's picture (the Loop source), a name it does not know leaves it as it is) |
| `…/source/{A\|B}/{input}` | f · color · point2D | A source shader input |
| `…/source/{A\|B}/text` | s | The Text source's words (only while the slot plays Text; the same words again change nothing) |
| `…/source/{A\|B}/preset` | i · s | Recall one of the source's presets : its number (1 = the first; a scaled value is rounded) or its name. Only on a change (a controller repeating its switches does not re-apply it) |
| `…/source/{A\|B}/drop` | f f [f] | **Marbling** : a drop at (x, y), 0..1 of the frame (y up), its size × the drop size (default 1). Live, not logged. One number is the plain `drop ▸` trigger |
| `…/source/{A\|B}/stamp` | f f [f] [f] | **Stamp** : a copy at (x, y), 0..1 of the frame (y up), its size × the size (default 1), a hue turn 0..1. Live. One number is the plain `stamp ▸` trigger |
| `…/source/{A\|B}/note` | f [f] | **Stamp** : a note, as a MIDI note-on lays one (pitch 0..127, velocity 0..1 or 1..127; default 1) |
| `…/source/{A\|B}/fx/{i}/{input}` | f · color · point2D | A Source-FX unit input |
| `…/fx/{i}/{input}` | f · color · point2D | A Layer-FX unit input |
| `…/fx/{i}/unit/{mix|blend|area|layer|x|y|radius|angle|position|from|to|softness|invert}` | f · i · s | A unit's own controls in any rack (also `…/source/{A|B}/fx/{i}/unit/…`, `…/loop/fx/{i}/unit/…`, `master/fx/{i}/unit/…`, `master/{vibe|context|finalizer}/unit/…`, `bg/fx/{i}/unit/…`) : `mix` its dry/wet 0..1; `blend` and `area` a name (`screen`, `circle`...), an integer index or 0..1 over the menu; `layer` an integer 1..4 or 0..1; the numbers 0..1 over their ranges; `invert` ≥ 0.5 |
| `…/coupling/mode` | i / f / s | `off·lean·hocket·cut·gate·drift` |
| `…/coupling/amount` · `…/tightness` | f | Coupling depth / tightness |
| `…/coupling/feature` | i / f / s | `level·flux·transient·centroid·band·pitch·noisiness` : an index `0`–`6` or a name reaches all seven, a `0..1` float spreads over the first six (as it always did); advertised and mirrored as an int |
| `…/coupling/band` | i / f | The band feature's band : `0`–`5` (int), or `0..1` across the six; advertised and mirrored as an int |
| `…/coupling/auto` | bool | Level-matching (the Mixer's **auto**) : ≥ 0.5 on (the default), below : the raw feature |
| `…/harmony` | f | A/B hue : `0` B matched to A · `0.5` untouched · `1` B on A's complement |

**Video transport** : `/opsia/layer{n}/video[/{A|B}]/…`. Without an explicit
slot, the message lands on the layer's first video slot (A, then B). Ignored
unless the slot actually holds a video or a sound file (Import audio).

| Address | Type | Meaning |
|---|---|---|
| `…/video/play` · `…/loop` · `…/grain` | bool | Play/pause · loop · granulation on (≥ 0.5) |
| `…/video/direction` | i / f / s | `forward·reverse·pendulum` |
| `…/video/speed` | f | Clip speed, 0..1 log across 1/64×..128× (the slider's range) |
| `…/video/position` | f | **One-shot seek** to 0..1 within the in/out trim |
| `…/video/in` · `…/video/out` | f | Trim points (0..1; kept ordered) |
| `…/video/grainsize` | f | Grain length (0..1 → 0.05..1 s) |
| `…/video/grainspray` · `…/grainrev` · `…/grainjit` | f | Scatter · reverse probability · speed jitter |
| `…/video/grainsync` | i / f / s | `free·1/16·1/8·1/4·1/2` (BPM grain clock) |
| `…/video/volume` | f | The film's own sound (0 = silent, the default); on a sound file, its volume |
| `…/video/ignoreglobal` | bool | Its own speed × its layer's, whatever the global speed (≥ 0.5) |

**Master** : `/opsia/master/…`

| Address | Meaning |
|---|---|
| `master/fx/{i}/{input}` | Master-FX unit input (the locked finalizers are excluded here) |
| `master/vibe/{input}` · `master/context/{input}` · `master/finalizer/{input}` | The three locked finalizers' inputs |

**Background** : `/opsia/bg/…`

| Address | Meaning |
|---|---|
| `bg/opacity` · `bg/depth` (alias `bg/shadow`) | f (0..1) |
| `bg/speed` | f 0..1 → 0..4× (`0.0625` = the default 0.25×) |
| `bg/blend` | bool → **group** (≥ 0.5) else **blend in** |
| `bg/randomize` | trigger : the Background's own dice |
| `bg/source` · `bg/source/{input}` · `bg/fx/{i}/{input}` | Background source (a ground's id or name, or `none`; anything else is ignored) / its inputs / FX inputs |
| `bg/source/preset` | Recall one of the Background source's presets, by number or name |
| `bg/source/drop` | **Marbling** on the Background : `f x f y [f size]`, a drop at a place |
| `bg/source/stamp` · `bg/source/note` | **Stamp** on the Background : `f x f y [f size] [f hue]`, a copy at a place; `f pitch [f velocity]`, a note |

**Coupling master switch** : `/opsia/coupling` (≥ 0.5 : every layer's A/B coupling on; below : paused).

**Feel dials** : each a single `0..1` float:
`/opsia/density`, `/gesture`, `/coalesce`, `/proximity` (0.5 = rest)
· `/opsia/flow` (Interruption ⇄ Flow, 0.5 = rest) · `/tonicity`, `/shutter`, `/wander`
(its old name `/drift` still answers), `/superflicker` (0 = off) ·
`/opsia/proximity/follow` (≥ 0.5 : Proximity follows the sound, its `◑`).

**Macro / transport / structure**

| Address | Type | Meaning |
|---|---|---|
| `/opsia/macro/{1..16}` | f | Drives Macro knob *n* (smoothed). The old `/opsia/meta/{1..16}` still works (in, and in the feedback out) |
| `/opsia/bpm` | f | Tempo : **raw**, clamped 20..800 |
| `/opsia/world` | s / i | Select World (name, or 1-based index). Only a change applies it : a controller repeating its state does not restart the morph |
| `/opsia/world/apply` | (none) / i | Apply the World in use again (after hand edits) : a bare message or a press |
| `/opsia/world/amount` | f 0..1 | World amount : 1 = all of the World, 0 = its push taken back off (saved with the session) |
| `/opsia/seq/run` | level | Run (≥ 0.5) / stop the sequencer |
| `/opsia/seq/skip` | trigger | Advance to next scene |
| `/opsia/seq/play` | level | The Seq page's transport : ≥ 0.5 plays every lane marked "with transport", below stops them all |
| `/opsia/seq/rules` | level | Run (≥ 0.5) / stop the Body rule timeline |
| `/opsia/body/rule/{n}/active` | level | Body rule *n* (its place in the Body page's list, 1-based) on (≥ 0.5) or off : float, int or bool; fed back when it changes |
| `/opsia/body/rule/{n}/toggle` | trigger | Body rule *n* on, or off when it is on |
| `/opsia/scene/{n}` | trigger | Recall scene *n* (1-based) |
| `/opsia/randomize[/{scope}]` | trigger | Fire Randomize at the Transport's intensity (scope defaults to `all`; `sources`, `sourceparams`, `sourcefx`, `sourcefxonly`, `layer`, `layerfxonly`, `master`, `finishing`, `modulators`) |
| `/opsia/randomize/masterparams · macro · inspector · sonify · resolume · background` | trigger | The other randomizes, exactly as MIDI Learn fires them : the master FX parameters in place, the Macro knob values (`meta`, the old name, still works), the selected Inspector unit, the Sonify patch, the Resolume pins, the Background's dice |
| `/opsia/output/x · y · scale · rotate · spin · feather` | f 0..1 | The **output transform** (0.5 = none for x, y, scale, rotate, spin; scale runs 0 to 2) |
| `/opsia/output/slide · glide` | f 0..1 | The output transform's **slide** (0..10 s, the time a move takes to arrive; 0 = at once) and **glide** (0 lands softly, 1 springs past and back) |
| `/opsia/output/flipx · flipy` | bool | Flips (≥ 0.5) |
| `/opsia/transition` | i / f / s | The **scene transition** : `dissolve` · `wipe` · `iris` · `slide` · `zoom` · `turn` · `crumble` · `scan` · `pattern` (a name, an index or 0..1) |
| `/opsia/transition/angle · soft · rough` | f 0..1 | Its angle (-180..180°, 0.5 = to the right), edge width, torn edge |
| `/opsia/transition/inward` | bool | From the rim in (≥ 0.5) |
| `/opsia/transition/pattern` | i / f / s | `grain` · `dots` · `cells` · `blinds` |
| `/opsia/transition/preset` | i / s | A ready-made transition (1-based, or its name) |
| `/opsia/launch/quantize` | i / f / s | **Launch on the beat** : `off` (now) · `beat` · `bar` · `bar2` (an index 0..3, 0..1, or the word) |
| `/opsia/cue/mix` | f 0..1 | The **cue fader** : from the scene playing toward the cued one (taken at the cue's end) |
| `/opsia/cue/scene` | i | Put scene *n* (1-based) on the cue (0 : none) |
| `/opsia/cue/take · next · prev` | trigger | **TAKE** the cue on the next bar (or the LAND quantize), cue the scene after / before |
| `/opsia/output/edge` | i / f / s | `black` · `repeat` · `mirror` |
| `/opsia/output/reset` | trigger | Back to the frame as it is |
| `/opsia/audiolayer/volume · mix · mute` | f / bool | The **Audio Layer** : its volume (a gain, 0..2, 1 = as it comes), A to B (0.5 = both whole), mute (≥ 0.5) |
| `/opsia/audiolayer/play` | bool | Both files from their in points together (≥ 0.5), or both paused (never sent back by feedback, so an echo can't restart them; the per-slot `play` is) |
| `/opsia/audiolayer/{A\|B}/volume · pan · mute` | f / bool | A slot's volume (a gain, 0..2), pan (-1..1), mute (≥ 0.5) |
| `/opsia/audiolayer/{A\|B}/play · loop · ignoreglobal · keeppitch · speed · position · in · out` | f / bool | A file slot's transport, the video transport's conventions (speed 0..1 log, position a one-shot seek) |
| `/opsia/sonify/eq/preset` | s / i | Recall a saved **output EQ** : its name, or its number in the menu (0 or `flat` : flat); the bypass switch and the glue stay |
| `/opsia/space/mode` | i / f / s | **Space** : `stereo` · `speakers` · `objects` |
| `/opsia/space/turn · glide` | f 0..1 | Turn the sound scene (0.5 = none) · how softly a following voice moves (0..2 s) |
| `/opsia/space/mirror · headphones` | bool | Swap left and right · hear the room on headphones (≥ 0.5) |
| `/opsia/space/pieces` | i / f | Collage pieces as sources of their own (an integer count, or 0..1 of 30) |
| `/opsia/space/{voice}/az · el · width · span · spin` | f 0..1 | Where a Sonify voice sits (`spectra` `orbit` `flow` `events` `raster` `sstv` `filter` `chord` `collage` `signal` `assemblage`), 0..1 over each range (az 0.5 = straight ahead) |
| `/opsia/space/{voice}/follow` | bool | It follows the picture (≥ 0.5), else it stays at its fixed place |
| `/opsia/panic` | trigger | **Panic flush** : drop every self-feeding buffer (same as key `0` / the ⚡ Flush button); advertised over OSCQuery |
| `/opsia/mod/<n>/in` · `/opsia/mod/<n>/take` | f 0..1 | A modulator slot's **controller input** (the `controller` type) or its **takeover**, played straight in (no learning); `…/in/note` · `…/take/note` : a pad, its velocity (0 = off) played as the input's envelope |
| `/opsia/pin/<what>` | f | **Persistent** : ≥ 0.5 pins what the rest of the path names (its own address after `/opsia/` : `layer1`, `layer1/opacity`, `layer1/source/A[/input]`, `layer1/fx/2[/input]`, `layer1/loop/fx/1`, `master/fx/1`, `master/context[/input]`, `bg/opacity · speed · shadow`, `bg/source/<input>`, `macro/3`, `mod/2`, `sonify`, `sonify/<control>`), < 0.5 lets it go, no value turns it over; `/opsia/pin/key <key> [f]` any pin by its key, `/opsia/pin/clear` lets every one go; layers, Sonify, modulators and Macro knobs answered by the outbound feedback |
| `/opsia/black` | f | **Black** : ≥ 0.5 fades the whole show (picture and sound) to black over the Morph time, < 0.5 brings it back; a message with no value turns it over (key `.` / the ■ Black button); answered by the outbound feedback |
| `/opsia/vary` | trigger | **Vary** : a variant of the whole scene at the Transport's spread (its Vary button); advertised over OSCQuery |
| `/opsia/touch` | f f [f] | **Touch**, **Ripple** and **Slick**, every one in the composition : a tap at `x y` (0..1, y up : a shockwave, a stone in the water, a spill of oil); a third number its strength (1 = the effect's own) |
| `/opsia/touch/hold` · `/opsia/touch/up` | f f · trigger | A finger held at `x y` (it drags, swirls, wades, pours oil as it moves; send it again to move it; it lets go 3 s after the last one, and on New, Open and PANIC) · let it go |
| `/opsia/surface` | f f | **Metasurface** cursor : two `0..1` floats (x, y) on the scene plane; sending it turns the surface on (any XY pad or touch surface plays it) |
| `/opsia/surface/active` | bool | Enable / disable the Metasurface |
| `/opsia/surface/play` | bool | **Draw sequencer** : auto-trace the drawn path |
| `/opsia/surface/time` | f | Draw-path loop time (seconds, or ms if > 120) |
| `/opsia/surface/jump` | f | Draw-path jump jitter (`0..1` → 0–100 %) |
| `/opsia/surface/way` | f | Draw-path direction: `0` fwd · `1` back · `2` ping-pong |
| `/opsia/surface/wiggle` | f | Draw-path smooth wobble (`0..1` → 0–100 %) |
| `/opsia/surface/loop` | bool | Close the draw path into a loop |

**Audio sensors** (pushed by the "audio brain"; bypass the store, feed the audio bus
directly): `/opsia/audio/{level|flux|transient|centroid|pitch|noisiness}` and
`/opsia/audio/band/{1..6}` : all `f`, `0..1`.

Type resolution: `float` → `min + v·(max−min)`; enum → nearest member;
`bool`/`event` → `v ≥ 0.5`; `color` → 3–4 raw `0..1` args (or one → grayscale);
a color's part → its address plus `/hue`, `/saturation`, `/brightness` or `/alpha`, one
`0..1` arg (the rest of the color held); `point2D` → 2 per-axis args.

> For continuous playhead motion, prefer binding a modulator to the transport's
> `M` targets (an LFO loops, S&H jump-cuts, audio scrubs); `…/video/position`
> over OSC is a **one-shot seek** per message. A seek also mirrors to the
> output window's own decoders.

### Outbound (instrument → control, "feedback")

**Destinations.** Palinopsia can send to several places at once (a synth, dataFLOU,
TouchDesigner…), listed under ↗ out in the OSC section.
- **Each destination has** a name, its host:port, an on/off and its own content:
  - **F**: the feedback below, optionally only under some address prefixes (⋯ or a
    right-click on F, e.g. `/opsia/layer1, /opsia/meta`);
  - **M**: MARK, the output's scanline as sound;
  - **B**: the Body rules' OSC.
- **The masters.** The FEEDBACK and MARK buttons, and the Body page's OSC switch, stay
  the masters: a destination gets a kind only while its master is on.
- **The same host:port twice** is sent to once (`= name`; `localhost` and `127.0.0.1` are
  the same place), with both rows' choices, the feedback under both rows' prefixes.
- **Palinopsia's own input** is never sent to (`own input`): its port on this computer
  (`127.x`, `localhost`, `0.0.0.0` or one of its own addresses) or a multicast group it
  joined, on that port, while the input is listening. A port the input could not take
  belongs to another program, so it can be sent to.
- **Two Palinopsias feeding back to each other** are not stopped: each plays the other's
  feedback, so a control you move can jump back to where it was a moment ago. **links**
  marks such a sender `echo ?`. Give one side's F prefixes, turn F off on one side, or
  mute that sender.
- **The list is per computer** (it belongs to this network). The first destination is the
  old single one: an existing setup carries over as it was.

**What reaches Palinopsia.** OSC travels over UDP to one machine. Palinopsia hears:
- messages sent to it (its address, the IN port);
- broadcasts on the local network (`x.x.x.255`, same port);
- since v1.3.4, a **multicast group** you join under ↙ in. Type one or more groups
  (`239.0.0.1`, up to 8), and whatever any device sends to them on that port arrives
  here, with nothing to change on the senders. Each group is joined on every network
  of this computer (the wired show network as well as the Wi-Fi), and shows ✓ joined
  (its tooltip names the networks), or ✗ with the reason.

A message sent to another machine never reaches it: add Palinopsia as a destination on
the sender, broadcast, multicast, or forward it.

**Muting a sender.** In **links**, **mute** on a sender keeps it listed, with its
addresses, but never plays what it sends. Right-click mute to silence the whole machine
(every program on that IP): a program that reopens its socket comes back from a new
port, which a mute by port does not cover. One click on **muted** hears it again,
whichever way it was muted. Kept per computer.

**links** (beside monitor) shows the connections:
- **every sender** (host:port), with its msg/s and when it was last heard. Open one to see
  each address it sends, with its last value and what Palinopsia makes of it:
  - `✓` an advertised `/opsia` address;
  - `✓ learned → …` an OSC Learn mapping;
  - `✓ alias → …` an alias;
  - the Resolume mapper's;
  - `/opsia, unlisted` (a routed family, or a typo);
  - `? not mapped`, with **map…** to make it an alias;
- **every place Palinopsia sends to**, with its msg/s.

The lists are kept only while links or the monitor is open.

**map** is every address Palinopsia answers to, in one table with a filter:
- **Aliases** are a controller's own addresses played onto any `/opsia` address, so they
  reach everything, effect and source inputs included. Each takes the argument number,
  the controller's range, the output range, a curve and invert. They are kept on this
  computer (**PC**) or saved with the session (**SESSION** : **+ in session**, or click a
  row's **PC** to move it into the session and back); on an address and argument, the
  session's alias takes the place of the computer's, so a session made for one
  controller carries its whole mapping. An alias plays alongside a learned mapping of
  the same address. A new alias (**+ alias**, **+ in session**, or **map…** in links)
  starts off, and plays once you pick its target. An address under `/opsia` or `/composition`, or a target outside `/opsia/`, is
  refused (the box flashes and shows what still plays).
- **What OSC Learn learned**, with its input range editable (kept low to high; a flat
  range is refused) and a ✕ to forget it.
- **The built-in `/opsia` addresses**, read-only, found by typing.


When enabled, the instrument diffs its streamable parameters and pushes the changed
ones to a peer (e.g. a controller's UI mirrors yours). Same `/opsia/…` addresses
(layers in the canonical `layer{n}` form), same `0..1` convention; **every
outbound value is a single float `f`** (enums/bools normalized). Streamed: every
layer control, Macro knobs, BPM (raw), the three master finalizers' float inputs,
background controls + source inputs, all macros/temperament, world (1-based
index) and its amount, the coupling switch, the output transform, the Sonify patch and
Space, the Audio Layer (but not its both-files `audiolayer/play`), the Body rules' on / off (`body/rule/{n}/active`), and `seq/run` : plus, while a slot holds a video, its transport
(`video/{A|B}/play·direction·loop·speed·in·out·grain·grain*`). **Not** streamed:
`/opsia/audio/*`, `/opsia/seq/skip`, and `video/…/position` (the playhead flies
at frame rate; it's advertised for discovery but never echoed).

Behaviour: a diff loop on a `max(40, interval)` ms timer; a leaf is sent only when it
moves by ≥ `0.0015`; a first-pass burst cap (~97 leaves/tick) spreads the initial
sync over subsequent ticks; a full resend on (re)start.

The composited **picture** is also streamed back as vision features (the inward half of
the loop, so the image can play a sound brain): `/opsia/vision/{brightness | contrast |
motion | edges | entropy | centroidX | centroidY | warmth | saturation | hue | depth |
depthSpread | flowX | flowY | divergence | curl | coherence}`, each `f` `0..1`, with the
feedback, to each destination ticked F (see them all live in the Performance tab's **picture** section).

**MARK** (the ↗ out half's second switch) draws the picture as sound : a scanline of the
output read like an optical soundtrack, `/opsia/av/mark-signal` (32 floats) plus
`/opsia/av/mark-level`, `mark-centroid` and `mark-flux`, to each destination ticked M.

Separately, the [Body page](#body--embodied-control-key-b) emits its own bangs: with
its **OSC out** on, each time a gesture rule fires it sends a `/body/<name>` message
(value `1`) to each destination ticked B, so an embodied gesture can play the sound side
on a synth or a sound computer.

### OSC Learn : any controller, in its own addresses

**One port, two doors.** Every message arrives on the same OSC input port. `/opsia/…`
goes to the built-in router exactly as above, also while Learn is on; any other address
(a TouchOSC layout's `/1/fader3`, a Max patch's `/slider`, a phone's `/accxyz`) is
learned and played by [MIDI Learn](#midi)'s own mode. A learned address never replaces
or hides a built-in one (the two cannot meet), and both may drive the same control : a
learned `/1/fader3` on Layer 1's opacity and `/opsia/layer1/opacity` from a patch move the
same thing, the last message wins (like MIDI and the mouse).

**Learn** : turn on MIDI Learn, click a highlighted control, send from the controller.
The first message, MIDI or OSC, binds. Every learnable control learns OSC : the Macro
knobs, the transport, layers, Feel dials, scenes, rule boxes, the actions of the learn
list. One address can play several controls.

| A message | What it plays |
|---|---|
| one number (`f`, `i`, `d`, `T`/`F`) | that value |
| several numbers (`/accxyz x y z`) | the one you moved most over a short window (300 ms) |
| strings | passed over |
| no value (`/cue/next`) | a press, every time (triggers only) |

The **range** is found from the values : inside 0..1 (true / false too) is 0..1, inside
-1..1 with some below 0 is -1..1, whole numbers up to 127 are 0..127, anything else the
span seen; it keeps widening for 5 s after learning, then type it in the list.
Continuous controls get the value scaled into their own range; **triggers** (scenes,
actions, rule boxes) fire going up past the middle, so a button sending `1` then `0` is
one press, and a rule's box toggles on each press. An address already streaming when you
click the control (an accelerometer left on) waits 1.5 s : anything else you move in that
time is learned instead. Bundles are unpacked; no wildcards.

**Answers** : in the ledger's **OSC controllers** group, give a controller its **reply
port** (TouchOSC : its incoming port). Its learned controls then answer it in its own
address and range (whole numbers when it sends them), at the IP it sent from, on change
only and at most 30 times a second, and never with the value that just came in (a fader
is left alone 0.3 s after it last moved). They answer the value playing : a modulator's,
a scene recall's, Generate's, so the fader follows like a motorized one; an XY pad's two
values go back in one message. Off until a port is set, and on / off per controller. The
`/opsia` feedback above is unchanged, and **OSCQuery** keeps advertising only `/opsia` :
learned addresses belong to the controller.

Where a learned mapping lives (this computer or this session) and how a session's
mappings stand in for the computer's : see [MIDI](#midi).

### OSCQuery

An HTTP server on **OSC port + 1** (loopback only) serves a self-describing address
tree so OSC apps like dataFLOU auto-bind every parameter. `?HOST_INFO` reports the OSC
port, UDP transport, and a WebSocket value-stream on the same HTTP port
(`LISTEN` / `IGNORE` per path; pushes `{FULL_PATH, VALUE}` frames while a client is
attached). Advertised leaves are typed `f` (index addresses `i`) with `RANGE`, `VALUE`
and `DESCRIPTION`. The advertised tree covers the streamable set plus the audio sensors
and `seq/skip`; source/FX-unit inputs and scene/randomize triggers are **handled but not
advertised** (address them directly). While OSC in listens, the tree is published again
(at most twice a second) whenever what it lists changes : a source, an effect, a video
or sound loaded, the Body camera.

### Setup

| Thing | Default | Notes |
|---|---|---|
| Inbound OSC (UDP listen) | port **9000** | bound `0.0.0.0`; enable in the osc/audio tab |
| OSCQuery HTTP / WS | **9001** (OSC + 1) | `127.0.0.1` only |
| Outbound feedback | host `127.0.0.1`, port **9001** | enable + host/port/interval in the osc/audio tab |
| Outbound interval | **100 ms** | floor 40 ms |

Enabling the inbound listener starts the UDP receiver + OSCQuery server and returns
this machine's IPv4 addresses so you know where to point the controller. All OSC
config persists to `localStorage`.

---

## dataflou mesh

Palinopsia can be a **node of a dataflou mesh** (core **9.3**), the decentralized parameter
network its sibling instruments speak : nodes on the same local network find each other,
exchange what parameters they have, and wire any node's sources to any node's
destinations, with no central controller. The node is dataflou's own core, built in.
**Every node of the mesh must be 9.x** : a node of core 8 (or 9.0) is refused, and the
section names it. The **dataflou** section of the Connect tab has the whole setup :

- **ON THE MESH / OFF** joins or leaves (off by default, remembered on this machine).
  **MISSING** : this build does not carry the node (the rest runs as usual). A red **HALT**
  beside it : the mesh is stopped (its emergency stop), no node takes a value.
  **presentation** : the mesh is in its show phase.
- **name** : how the other nodes see this Palinopsia. **universe** : only nodes of the
  same universe see each other (`default` unless you split a room into several).
- **network** : every other node, online or remembered (dataflou never forgets a node
  that went offline; **forget** removes it from the whole mesh), with what it publishes
  (↗) and takes (↙); then the nodes **refused** (an older core), and the other universes on
  this network. Open one to see its parameters, each with a picker : **→ Palinopsia…**
  wires that source to **◈ a free Macro knob** (the first with no destination and no wire,
  named after it, "glove-l pitch", the Macro row opening : give it any controls with
  their M, its range and curve shape it), to **◈ a free modulator** (it becomes a
  Controller played by that value : bind it to any control with its M, with depth,
  curve and shaping), or to one of Palinopsia's destinations; **← Palinopsia…** feeds that
  destination from one of Palinopsia's sources, and **◉** watches it in the data view
  (wired or not : a glove's sensors before you decide what they play). **⌖** asks that
  node to show where the parameter is. A trigger wires to what fires (vary, next, a
  randomize); a population (touches, notes, bodies) is one line : wire one of its instances
  from the visualizer.
- **data** : what matters in a connected show, live, in three parts. **into Palinopsia** :
  each destination another node feeds (↙ : from which node and parameter); **watching** :
  the outside values you picked with ◉ (✕ stops one; kept on this computer, per
  universe); **from Palinopsia** : each of its values wired to another node (↗ : to where).
  Each row has the value now, its last seconds as a small line (a swatch for a color) and
  how many values a second; it goes grey when the other node is gone (a fader at rest
  sends nothing, and is not gone). A watched value is read ten times a second. Click
  **data** to fold it (remembered); it only asks for the values while it is open.
- **connections** : every wire on the mesh that Palinopsia knows of (its own, and the ones
  the other nodes announce), with ✕ to unwire. The header shows the values received and
  sent per second. A wire into Palinopsia says how its destination stands : **bound** (a live
  source feeds it), **waiting** (its source just went), **grounding**, **free**, **dormant**
  (not published now); the tooltip says where its last end came from. It has a **⚙** : the part of the destination's range
  it covers (**range** 0.2 to 0.4 : the source's whole sweep lands there), **invert**,
  **smooth** (the control glides to each new value over that many ms : a jittery sensor),
  and **on loss** : **hold** the last value, or **glide back** (over a few seconds) to where
  the control was before the wire began to play it, once its source is gone (a glove out
  of battery, a computer asleep, a program quit). Kept with the wire. The range and the
  invert are dataflou's own link transform, so the visualizer shows them; a curve drawn
  there is kept and reads **shaped on the mesh**.
- **PC / SESSION** : a wire into Palinopsia is kept on this computer (**PC** : every
  session, in the app's `dataflou` folder, as before) or saved with the session
  (**SESSION** : in its file, a piece's own wiring, 128 wires at most); one click on the chip moves it, its
  shape (⚙) going with it. **new wires** in the header picks where the wires you make in
  the section go (the same choice as MIDI and OSC **Learn into**); a wire made from the
  mesh (another node, the visualizer, a dataflou scene) is the computer's. On its
  **destination and on its source**, a session's wire takes the place of the computer's :
  those play no more while the session is open (struck through, **silenced**,
  kept : they play again in a session that leaves that input free), the rest of
  the computer's play on. A session's wire belongs to the universe it was made in : on
  another universe it waits, kept in the session (a line says how many, and for which
  universe), and plays as soon as the node joins that one. A session's wires publish what
  they play **for that session only** : on the mesh while it is open (marked **session**
  in the publish list), withdrawn from the mesh with New or another load, never added to
  this computer's list (after a crash too). A session never
  publishes the Session actions (a favorite, load, New); move a wire to this computer to
  keep what it plays published here. One of Palinopsia's
  own sources is saved as itself (each computer has its own node id), so a local wire
  travels too. **New** starts with none (the computer's wires play), **Generate** keeps
  them (the same piece, a new look), as the session's MIDI and OSC mappings do. A wire of
  the session unwired, or reshaped, from anywhere on the mesh leaves or changes in the
  session too (Save keeps it). The session file's `mappings.dataflou`; an older file has
  none and plays as before.

**Mapping from the mesh, wherever you are** : every control's **M** panel has a **◈** under
"macro" : click it, move the thing on the other node (a glove, a fader in Max), and the
value that moved the most plays this control through a free Macro knob (named after it,
its range and curve to shape it, its capsule in the Macro title bar). A **Controller**
modulator's input row has the same ◈ : the moved value plays that modulator (beside or
instead of a learned MIDI / OSC control; the session keeps it). A control another node
plays shows a **◈** beside it (the layer strip's opacity, A/B mix and vary, the
Background's opacity, the Macro tiles) : lit while values arrive, its tooltip says from
where, right-click unwires. A modulator's mesh value comes in on a parameter of its own,
`input/1..8`, on the mesh only while the modulator uses it.
- **visualizer ↗** opens the dataflou project's mesh visualizer (by Alexandre Burton) in
  your browser : every node a colored arc of its parameters around one circle, the wires
  between them, the values live; drag a source onto a destination to wire them, click a
  wire to cut it. Palinopsia serves it itself, on this computer only (127.0.0.1), from its
  view of the mesh, the way dataflou's own nodes serve it; while a page is open every
  other node's parameters stream to it, and the button shows how many pages are open.
  The page (version 66, MIT, credited in `THIRD_PARTY_NOTICES.md`) ships with Palinopsia;
  `npm run build:visualizer` rebuilds it from a dataflou checkout
  beside this repo (or give the path to its `web/` folder). Its editor panel needs
  dataflou's sibling Atelier project; without it the page runs without that panel.
  The page's status bar shows this computer's address and the universe : picking another
  universe there moves Palinopsia's node to it (the Connect tab follows). It also sets the
  phase (preparation, presentation), halts the mesh, locates a parameter (hold Alt over it),
  forgets the nodes that are away, and shapes Palinopsia's links; another node's links and
  parameters are edited from that node's own page. **identify**, beside the button, shows
  this Palinopsia in every page of the mesh. Its video inside
  the ring needs dataflou's own NDI bridge (`ndi-pont`), not part of Palinopsia.

**Scenes** (dataflou's own, not Palinopsia's scenes) : a scene is a state of the mesh's
**connections**, recalled by a number, like a MIDI program change. Each node keeps its own
part, its incoming connections, in 16 numbered slots; the universe shares only the cue.
**store n** (from any node : the visualizer's **scenes** panel, a Max patch, another
Palinopsia) makes every node online save its own connections in slot n; **recall n** makes
every node apply its slot n (it removes the connections the slot lacks, then makes the
ones it has). A node away during a recall catches up when it comes back; a node without
slot n keeps its connections (**missing**); connections changed by hand after a recall
read **modified**; a node that restarts in the same scene keeps its hand changes. Values
are not in scenes (Palinopsia's own scenes and presets keep those). Palinopsia's node keeps
its slots per universe, with its connections, in the app's `dataflou` folder.
**mesh scenes recall ours** (off by default) : a scene recalled on the mesh also recalls
Palinopsia's scene of that number.

**When a node drops out and comes back** (a computer asleep, a cable pulled, a program
restarted), the mesh finds it again by itself and its wires come back with it. Until then
the wire **waits** a second, then its destination is **free** and keeps its value (or glides
back). When this computer wakes up, or its network address changes, Palinopsia joins the
mesh again from where it now is.

**What Palinopsia shows the mesh is yours to choose : one node, carrying what you tick
under publish.**
- **The default is the 16 Macro knobs only.** They are destinations and sources at once,
  so anything on the mesh can play Palinopsia through them, and they can play the mesh.
- **Tick a whole group,** such as Layers, Feel or each heading of the Body rule list's
  actions. A ticked group follows itself : a new scene's action appears by itself.
- **Or open a group and tick single parameters.**
- **Wiring one of Palinopsia's parameters from the section publishes it.**
Before v1.3.4, every parameter was published, and the actions rode on a second node,
`<name>-session`. Both are gone : there is one node, and the Macro knobs until you choose
more. The update keeps your wires : the first time the node runs, every destination a
saved wire plays is published too (one by one), and the second node's wires and scene
slots join the one node's (its actions are at the same paths). The other nodes are asked
to forget the second node. **Before v1.3.6** the node spoke dataflou's older protocol : the
first time it runs, its saved wires and mesh scenes are given to the new node as they
were (the old files stay beside, as `.v135`). A small board (Teensy, ESP32) says how big a
message it takes (about 16 KB) and is not sent a bigger tree : publish what you play.

Everything that can be published :

| | Paths | Notes |
|---|---|---|
| ↙ destinations | `meta/1..16` (the Macro knobs, also sources), `layer/1..4/opacity · speed · mix`, `layer/1..4/vary` (a trigger) and `mute` (a bool), `bg/opacity`, `feel/density · proximity · gesture · coalesce · flow`, `feel/drift` (Wander : it plays `/opsia/wander`, the path keeps its old name so a wire to it stays), `feel/tonicity · shutter`, `feel/superimposition` (plays `/opsia/superflicker`), `world/amount` (the World amount, 1 = all of the World), `scene/recall` (0 to 9), `scene/next`, `scene/randomize`, `scene/vary` (triggers; the last is the global Vary), `randomize/sources · sourceparams · sourcefx · sourcefxonly · layerfxonly · layer · master · finishing · modulators · masterparams · meta · inspector · sonify · resolume · background` (triggers), `output/x · y · scale · rotate · spin · feather · edge` (0 to 1) and `output/flipx · flipy` (bools) and `output/reset` (a trigger), `bpm` (20 to 800) | each plays exactly like its `/opsia` OSC address, once per change; readable : its value is where the control stands |
| ↗ sources | `audio/level · flux · transient · centroid · pitch · noisiness`, `audio/bands` (the six bands as one array of floats; one alone is `audio/bands/1..6`), `vision/brightness · contrast · motion · edges · warmth · saturation · hue · centroidX · centroidY`, `body/bodyPresent · bodyMotion · handLeftHeight · handRightHeight · handLeftX · handRightX · handsApart · moveEnergy`, `mod/1..8` | 0 to 1, up to 30 times a second, to whoever listens (the picture's are measured while something wants them) |

**The actions** (a group per heading of the Body rule list, under publish) cover the
layers' moves, Randomize, scenes, Worlds, Generate, the Macro knobs and modulators, Feel,
tempo and key, the Audio Layer, the Sonify voices, the transport, the output, the session,
your own Body rules and the triggers of what is loaded. They appear under
`act/<heading>/<action>` (`act/l1/mute`, `act/scene/3`, `act/sonify/voice-8`,
`act/feel/density-up`...). Each is a **trigger** : from a trigger it fires exactly as often
as the other does (over TCP, never lost nor doubled); from a fader or a switch it fires as
the value goes up past its middle, and again only after it came down. A ticked heading follows the session (a new scene, a
rule, an effect with a trigger), and the other nodes see the new tree a moment later.

A wire into a parameter you stop publishing is not lost : it waits (kept, saved), the
**connections** box says which parameters it waits for, with a **publish** button, and it
plays again as soon as its parameter is published.

dataflou maps every value from its source's range onto its destination's, so a 0..1
here meets a synth's 20..20000 Hz there. A wire Palinopsia makes on its own destinations
is kept (per universe, on this computer or in the session) and comes back by itself when
the other node reappears.

The node is dataflou's core 9.3 behind its C interface, in a native module
(`native/dataflou`, its sources vendored and pinned), on a thread of its own in the main
process (`src/main/dataflou/`). What was decided and measured :
[docs/dataflou-9.3.md](docs/dataflou-9.3.md).

## Ableton Link

Palinopsia has **Ableton Link** built in : it shares its tempo and its bar with every
Link app on the same network (Live, DJ software, phone apps), with no setup. The
**Ableton Link** section of the Connect tab (key `A`, under dataflou) :

- **ENABLED / DISABLED** joins or leaves the Link session (disabled by default,
  remembered on this machine, never in a session). Beside it : how many other apps
  are linked, the session's tempo and where the bar is (a dot per beat, the first one
  the top of the bar). A build without the Link module says **MISSING** there, and why.
- **bar** : the beats per bar every app aligns its phase to (Live calls it the
  quantum; 4 unless the music is in 3 or 6…).
- **latency** : the picture reaches the screen this late (a projector, a capture
  card) : Palinopsia runs this far ahead so its beats land with the sound (-200 to
  +400 ms, double-click : 0).
- **start / stop sync** : play and stop shared with the Link apps that share theirs
  (**ENABLED / DISABLED**, off by default as in Live, remembered on this machine). In
  Live, turn on Preferences → Link/Tempo/MIDI → **Start Stop Sync**. Enabling it while
  Live already plays can take a few seconds before Palinopsia sees the play.

While Link is enabled :

- **The BPM is shared.** With other apps linked, their tempo is Palinopsia's : a
  session, a scene, Randomize or a morph can't move it, and while the scene pad blends
  scenes saved at other tempos, the modulators, the grain sync and Sonify stay on the
  shared one. Changing the BPM yourself
  (the box, tap tempo, a MIDI control, OSC `/opsia/bpm`, dataflou) changes it for every
  app; the box sends it only on `Enter` or when you leave it (`Esc` cancels), so the
  others never hear a half-typed tempo. Alone, Palinopsia leads. A **LINK n** badge beside the BPM says the tempo is
  the session's, and a tempo set that way doesn't ask "Save changes?".
- **The bar is shared.** Modulators synced to the BPM slide onto the shared grid
  (in about a third of a second, never a jump) : a 1/1 LFO peaks where every app's
  bar starts, an arp, S&H, random, chaos, Euclid, Turing, cellular or physics clock
  steps on the shared beats, and a Euclid pattern starts on everyone's grid (unless
  SLIP holds its steps). The Sonify sequencers count Link's beats and, started on the
  beat, wait for the top of the next Link bar. The [MIDI clock out](#midi) follows Link's
  beat, and its Start (or a resync) waits for the next Link bar, so the gear it drives
  lands on the same downbeat.
- Organic stays free (its wobble is the point), and so do modulators on Hz.

With **start / stop sync** on, Palinopsia shares Link's play too :

- **▶ PLAYING / ■ STOPPED**, beside the session's tempo, plays or stops the whole Link
  session (every linked app). The **LINK** badge beside the BPM fills while it plays.
- **A play starts the clocked things on its bar** : the [MIDI clock out](#midi) sends
  Start (an Ableton Move it drives starts with Live), the scene sequencer runs if the
  session uses it, the Body rule timeline when it has blocks and goes with the Seq
  transport, and the Sonify step and key sequencers start again if a Link stop had
  stopped them (on the very first play they wait for you : start them once). A stop
  sends MIDI Stop at once and stops the sequencers.
- **Starting one here plays everyone** : starting a sequencer, or the MIDI clock, while
  the session is stopped plays every linked app; stopping the last thing still running
  stops them all, and the next play brings it back.
- What Link's play or stop changes is never an undo step, and never sent back to Link.

Link runs in the main process (`native/link`, the Ableton Link SDK, GPL-2.0-or-later,
compiled in; `src/main/link.ts`); the page reads it 30 times a second and carries the
beat on between reads (`src/renderer/src/link.ts`). Tested against a second Link peer :
the bars agreed within about a millisecond, and tempo changes went both ways; so did play
and stop (Palinopsia followed the peer's within ~30 ms, the peer saw Palinopsia's within
8 ms).

---

## Agent (MCP)

Palinopsia is an **MCP server** : an AI agent on the same computer (Claude Code, or any
client that speaks the Model Context Protocol) can read the composition, look at the
output, and change it, with your own account in your own agent. Ask it for "a slow
dusk over layer 2, with a grain on the master", or "write me a source that does…" : it
writes the shader, sees it running, fixes it, and hands it to you.

**Turn it on** in the Connect tab, **Agent (MCP)** section (off by default; the
port is 9311, change it there). The section shows the address,
`http://127.0.0.1:9311/mcp`, with a copy button, which client spoke last, and the last
calls (● a change, ○ a look, ✕ refused). The top bar's **AGENT** light is lit while it is
on and flashes at each call (click it : the Connect tab). Then add the address to your
agent as an HTTP MCP server, once. For Claude Code :

```bash
claude mcp add --transport http palinopsia http://127.0.0.1:9311/mcp
```

A client that only runs local (stdio) servers can reach it through a bridge such as
`mcp-remote`.

**What it can do** (17 tools) :

| Tool | |
|---|---|
| `get_state` | the four layers (sources, controls, mix, blend, opacity, speed, effects), the background, the master, the BPM, the World, the scenes |
| `snapshot` | an image of the output, as the audience sees it |
| `list_shaders` · `describe_shader` | the sources and effects, each control's range and default, a shader's ISF code |
| `set_text` | the words a Text source shows, on a layer's slot A or B |
| `set_source` · `set_controls` · `set_layer` | a generator on a slot or the background, any unit's controls, a layer's own settings (opacity, blend, A/B mix and mode, mute, solo, speed, feedback and trail, the A/B hue harmony from −1 to 1) or the background's |
| `add_effect` · `edit_effect` | effects on any rack : add (with a position and values), on/off, mix, move, remove |
| `write_shader` · `preview_shader` | compile an ISF shader (errors on their lines), save it as one of yours (the Source Editor's Shaders folder, "my shaders" in the menus), see it running alone, put it to work. It rewrites its own shaders freely, but never one of yours unless told to replace it (`replace: true`; the old version stays in `Shaders/.history`) |
| `scenes` | list, recall, save, rename, delete |
| `pins` | what stays [Persistent](#persistent--what-stays-put) : list, pin, unpin (a layer, a source, an effect, one control, a Macro knob, a modulator, Sonify or one Sonify control), clear |
| `list_controls` · `osc` | every OSC address and what it does, and any of them played : Sonify, the World, the field macros, Macro knobs, the output transform… Numbers go as `0..1` floats, as on the wire (`1` is the top of a menu); an int only to an index address, or as `{"int": n}` |
| `undo` | takes back its own last change, never yours (once you changed something after it, or for a change that made no undo step, it says so and undoes nothing) |

Units are addressed as in OSC, counted from 1 : `L1.A`, `L1.B`, `L1.fx.2`, `L1.A.fx.1`,
`master.fx.1`, `master.vibe`, `master.context`, `master.finalizer`, `bg`, `bg.fx.1`.
Values are in each control's own units (a color is `[r, g, b]` 0-1, a menu takes its
label); a wrong name or value is refused before anything changes.

**The rules it plays by** :
- **Only this computer** : the server listens on 127.0.0.1 and refuses a web page's
  request (the Origin and Host are checked, and it takes JSON only). Turning it off cuts
  every open connection at once.
- **Each change is one undo step** of its own (Ctrl+Z), never folded into yours, and
  your Inspector stays where you left it. Its own `undo` takes back only its changes.
  Saving a shader file is not an undo step : `Shaders/.history` keeps what it replaced. Changes run one at a time, and a wrong name or
  value is refused before anything moves.
- **It cannot reach the Flash safety**, the limiter that guards the output : no tool
  touches it, and the output it changes still goes through it.
- Sessions stay in your hands : it builds scenes in the open session, you save it.

It answers in a fraction of a second, but an agent thinks for seconds : it composes and
proposes, it does not play live. The protocol is MCP's Streamable HTTP in its plain JSON
form (`src/main/mcp.ts`); the tools run on the page through the same store actions as
the UI (`src/renderer/src/mcp/tools.ts`, listed in `src/shared/mcpTools.ts`).

---

## Stack

| Layer | Choice |
|---|---|
| Shell | Electron + electron-vite + TypeScript + React 18 + Tailwind + Zustand; CodeMirror 6 for the Source Editor |
| Engine | WebGL2 + [`interactive-shader-format`](https://github.com/msfeldstein/interactive-shader-format-js) runtime; WebGPU compute is post-MVP |
| Control | `osc` (main) in/out + OSCQuery HTTP tree; Web MIDI in the renderer; the Ableton Link SDK in an N-API addon (main); a dataflou mesh node (the core 9.3 in an N-API addon, main); an MCP server for the Agent (Streamable HTTP, 127.0.0.1 only) |
| Video | `ffmpeg-static` ingest (DXV/HAP/ProRes… → all-intra cache) + `<video>` hardware decode; WebCodecs (HEVC) for HIVE and (H.264) for Codec Mosh; ffmpeg for recording delivery and the clips' sound analysis |
| Audio | Web Audio (local analyser + the Sonify AudioWorklet engine, which also plays the Audio Layer) + OSC audio bus |
| Depth | Transformers.js 3.0.2 + onnxruntime-web (WebGPU, else WebAssembly) running Depth Anything V2 Small on a worker thread; shipped in the app, offline |
| Output | Fullscreen HDMI · Spout (DX11) / Syphon (Metal) · NDI (built in) · HIVE (HEVC/TCP + mDNS) · DXV3 real-time recording : every consumer reads the clean picture through its own GPU conversion + asynchronous readback ring (`engine/frameCapture.ts`), none stalls the render loop |

## Architecture

```
src/
  main/       Electron main : OSC in/out, OSCQuery, output window and the page
              windows (Output, Body, Sequencer, Sonify), HIVE in/out, the bundled
              models over opsia-asset:// (assets.ts : MediaPipe, the depth engine),
              video ingest (ffmpeg → all-intra cache), Assemble corpus analysis
              + edit export, the NDI runtime (find / install), Installation mode
              (start with the computer, self-healing, the log file), the clips'
              sound analysis (audioAnalysis.ts), session media checks, relink and
              collect (mediaRefs.ts), your shaders folder (userShaders.ts), Ableton
              Link (link.ts), the dataflou node (dataflou/ : the core 9.3 through
              native/dataflou), the Agent's MCP server (mcp.ts), Complex Output's
              screen windows (complexOut.ts), the faster shader loading setting
              (gpuSandbox.ts) and the NDI sender's watch on sleep and the network
              (ndi/watch.ts)
  preload/    contextBridge API surface (window.api), plus the Spout / Syphon / NDI
              senders, the NDI receiver and the DXV3 file writer (in the window's
              own process : a 4K frame costs 30–90 ms to move to another one)
  renderer/   React UI + the WebGL2 engine; the action vocabulary Body rules and
              MIDI learn share (actions.ts, listed by triggerCatalog.ts), the
              preview's clicks routed to a source (pointerInput.ts), your own
              master chains (userChains.ts), a session added as scenes
              (sessionScenes.ts); the page windows in components/PageWindow.tsx;
              the layer's four racks (layerRack.ts), the Loop rack's recipes
              (loopRecipes.ts), Black (black.ts), launch on the beat (launch.ts),
              the cue fader (cue.ts), idle return (idleReturn.ts), scene stills
              (thumbs.ts), the dice timed to Morph (diceTimed.ts), pins over OSC
              (pinAddress.ts), the sources that take a model file (modelSources.ts),
              Complex Output's mapping and its windows (complex/),
              OSC Learn and the learned
              mappings (oscLearn.ts, mappingModel.ts), the interface glass
              (glass.ts)
    engine/   Compositor (per-layer ISF → blend → stack), modulation engine
              (the steps sequencer's model in stepSeq.ts), audio bus, coupling,
              Feel macros + Proximity, macro-form sequencer,
              Video/Capture/Hive/Text/Parametric/Assemble/Collage sources, the
              native generators (nativeGenerators.ts : Lattice, Reaction, Fluid,
              Slime Mold, Mycelium, Veins, Grown, Marbling (MarbleSource.ts, its
              water in marbleModel.ts), Living Brushes (BrushSource.ts),
              Diffusion (DiffusionSource.ts), Specimen (SpecimenSource.ts),
              Stamp (StampSource.ts, the MIDI
              notes from noteBus.ts), Automata (AutomataSource.ts, its glyphs in
              automataGlyph.ts), Strata (StrataSource.ts, its places in
              strataPlaces.ts, the point bands uploaded by cloudGpu.ts, which the
              Point Cloud shares), each its own GL engine, handed
              the audio texture and its sidechain layer through an optional
              feed(), and a pointer() for the ones the preview's clicks play,
              mapped by pointerMap.ts), the body tracker and the hand shapes
              (handShape.ts), depth AI (depthEstimate.ts), native nodes
              (convNodes; Codec Mosh in codecMosh.ts, Field
              Store in fieldStore.ts), the scene transitions (transition.ts),
              Transform's slide and glide (fxGlide.ts), the cue's blend of two
              compositions (cueMod.ts), the shaders compiled in the background
              (isfAsync.ts) and the launch warm-up's draw of every program
              (drawWarm.ts), LiDAR scans (lasParse.ts) and a mesh made into points
              (meshPoints.ts), the dome viewer's camera (domeView.ts), NDI and
              Spout / Syphon taken on the graphics card (gpuCapture.ts),
              the tempo for ISF shaders (tempoSignal.ts), the
              A/B harmony (abHarmony.ts), modulation shaping (modShape.ts), the
              World amount (worldAmount.ts), the clip player and the clip-sound
              reader (clipPlayer.ts, clipAudio.ts), strobe limiter, output shaper,
              the output transform (outXform.ts), PBR, the fulldome stage
              (dome.ts), Relief, Fur and Sand Plate (ReliefSource.ts,
              FurSource.ts, SandPlateSource.ts; their shared materials in
              reliefShade.ts, their multisample buffer in sharedMsaa.ts), the
              Drape, Inflate and Silhouette nodes (drapeNode.ts, inflateNode.ts,
              silhouetteNode.ts), the loop's delay ring (loopDelay.ts), the Room
              tracker (roomTracker.ts), the controller bus (controlBus.ts), color
              parts (colorParts.ts), the body clutch (bodyClutch.ts), the rule
              timeline (ruleSeq.ts), the capture rings that feed
              every output (frameCapture.ts) and the small readback rings that
              turn the picture back into control data : vision, Sonify taps,
              depth, light zones, the mark scanline (gridReadback.ts)
    workers/  off the render thread : Marbling's water (marbleWorker.ts), the depth
              model (depthWorker.ts), DXV3 frames (dxvWorker.ts), the projector
              relay (streamRelay.ts), the Room tracker's pose model (poseWorker.ts),
              the Body camera's motion field (flowWorker.ts), Strata's places and a
              file made into points (strataWorker.ts), the WebGPU conversion NDI
              and Spout / Syphon send from (gpuCaptureWorker.ts)
    shaders/  ISF .fs files + registry (curated ranges) + presets, shared GLSL pasted
              at an include line (lib/ : dome.glsl at `// @dome`, the Finalizer's
              grain finalGrain.glsl at `// @grain`, the organic point outlines of
              Lattice, Ash and Particle Drift blob.glsl at `// @blob`), your own
              shaders (userShaders.ts) and the compile + lint check the Source
              Editor and the Agent share (shaderCheck.ts)
    audio/    the Sonify engine : AudioWorklet + voice managers + auto-voice,
              the Audio Layer (audioLayer.ts), Space (space.ts : the voices
              placed on speakers or sent as objects; the panning in shared/spatial.ts),
              the Synth (synth.engine.js in the worklet, its play side synthPlay.ts,
              its factory sounds synthPatches.ts), Signal's Picture Play
              (signalPlay.ts) and the sound's glide under a timed dice
              (soniTween.ts)
    assemble/ the corpus matcher : descriptor costs, live matching, PCA map
    mcp/      the Agent's tools, run through the same store actions as the UI
  shared/     types shared across processes (incl. the descriptor definitions,
              so corpus and live image are measured with one ruler)
native/link/  N-API Ableton Link addon (the Link SDK and asio, compiled in)
native/dataflou/ N-API dataflou addon : the core 9.3 behind its C interface, vendored
              and pinned (etl, QCBOR, cJSON, asio and mdns with it)
native/spout/ N-API DX11 Spout sender addon (vendored Spout2 SDK)
native/syphon/ macOS Syphon (Metal) server addon, built from the Syphon source in CI
native/avcapture/ macOS USB input addon (AVFoundation) : an iPhone by USB and the other
              cameras Chromium cannot list, captured in a utility process of its own
              (src/main/avcaptureWorker.ts : a renderer never hears the phone arrive)
docs/         specs (convolution · cameraless · sequencer), research notes, and
              the screenshots used by this README
```

The store holds one **single write path** : UI edits, session loads, OSC and MIDI all
reconcile into the engine through `syncFromState`, so nothing races. Per-frame
overlays (modulation, Feel macros, Macro-knob gestures, the sequencer's long-forms)
write **straight into the compositor** through a shared frame-value bus, so
co-engaged systems stack on the same parameter instead of clobbering each other, and none of it ever re-renders React.
A layer with nothing in it (no source, no effect switched on, no trail) costs nothing :
once its buffers hold black, its passes are skipped, and the picture is the same to the
last bit (`ISFLayer.skipBlank`).

---

## Aesthetic guardrails

The seed ISF library **is** the voice: glitch / datamosh / dither / chroma-shift /
feedback trails / posterize / displacement / scanlines, plus disciplined generative
fields. **No** kaleidoscope, plasma, Lissajous, or additive-glow-on-black. Near-black
canvas, one accent, glitch as controlled texture. New parameters are a fixed, curated
set : never an open-ended pile of knobs.

*Not a clip-launcher VJ app · not a node patcher · not a timeline compositor · not a
3D engine (Lattice and Perspective put points and planes in space through a fixed set of
controls : there is no scene to build; Drape hangs the picture on one cloth, Relief and
Inflate light a height, Fur grows one coat) · not defined by analog-video-synth emulation ·
not cheap psychedelia.*

---

## Credits & license

Built by **Vincent Fillion** ([filliformes](https://github.com/filliformes)).
<!-- support -->
If Palinopsia plays a part in your work : [buy me a coffee ☕](https://buymeacoffee.com/filliformes).
<!-- /support -->
Vendors the [Spout2](https://github.com/leadedge/Spout2) SDK (BSD) for the native
sender; bundles [`ffmpeg-static`](https://github.com/eugeneware/ffmpeg-static) for
video ingest and recording delivery; PBR materials from
[ambientCG](https://ambientcg.com) (CC0). HIVE interop follows
[gllm/HIVE](https://codeberg.org/gllm/HIVE). The audiovisual-relations design
draws on the Chion → Coulter → Basanta → Boucher/Piché lineage on sound/image
relations; the durational and afterimage families draw on the ecological-media
lineage (Jacobs' Eternalism, Lowder's frame-weaving, Goethe's complements, the
Pulfrich effect).

Palinopsia is free software : **GPL-3.0-or-later** (see [LICENSE](LICENSE)), with an
additional permission for the NDI® runtime ([LICENSE-EXCEPTIONS.md](LICENSE-EXCEPTIONS.md)).
Releases up to v1.2.10 were MIT and keep that license. The Source Editor is built on
[CodeMirror](https://codemirror.net) (MIT). It compiles in the
[Ableton Link](https://github.com/Ableton/link) SDK (GPL-2.0-or-later) and asio
(Boost). Depth AI runs [Transformers.js](https://github.com/huggingface/transformers.js)
(Apache-2.0) and [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT) with
the [Depth Anything V2 Small](https://huggingface.co/depth-anything/Depth-Anything-V2-Small)
model (Apache-2.0), shipped in the app. The Body page's trackers run
[MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache-2.0); its Room tracker
runs the RTMO-s model from [MMPose](https://github.com/open-mmlab/mmpose) (Apache-2.0)
on ONNX Runtime Web. Drape's cloth and the foil finish are adapted from
[Holocloth](https://github.com/dmitrykurash/holocloth) by Dmitry Kurash (MIT). The
dataflou node is the dataflou library itself, and its mesh visualizer the project's own
page, by **Alexandre Burton** (Artificiel, MIT), with [d3](https://d3js.org) (ISC). Recording
and video conversion run [FFmpeg](https://ffmpeg.org) (GPL-3.0 builds), and the fonts are
OFL-1.1 and Apache-2.0.

**What you make with Palinopsia is yours.** That covers shaders, presets, recordings,
and Sonify generators, mappers and effects. The GPL covers the app, not what you make
with it (see [LICENSE-EXCEPTIONS.md](LICENSE-EXCEPTIONS.md)). To share a work, list it in
the **community catalog**: it stays in your own repository under your name, and a pull
request adds its entry (see [CONTRIBUTING.md](CONTRIBUTING.md)). The coming plugin SDK
will be MIT.

**Everything Palinopsia borrows is listed in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)**, with its authors and license. That
covers code, shaders, binaries, models and their training data, fonts, textures, and the
ideas and research behind the features. License texts are in [`licenses/`](licenses/), and
both ship inside every build. `npm run check:notices` (run by CI) fails the build when
something is missing from it.
