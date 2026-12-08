# Third-party notices and credits

Palinopsia is built by Vincent Fillion. It is also built on other people's work: code,
shaders, programs, models, fonts, textures, research and ideas. **This file lists all of
it.** Every entry names its authors and its license. When a license asks for its text to
travel with the work, that text is here or in [`licenses/`](licenses/). A copy of this
file and of `licenses/` ships inside every build, beside the app.

Palinopsia itself is GPL-3.0-or-later ([LICENSE](LICENSE)), with the section 7
permission in [LICENSE-EXCEPTIONS.md](LICENSE-EXCEPTIONS.md). All the licenses below are
compatible with it: MIT, BSD, ISC, Boost, Apache-2.0, LGPL, GPL, OFL and CC0.

**The rule.** Whatever comes from someone else gets its entry here in the same commit that
brings it in. That covers code, shaders, an algorithm ported line by line, a binary, a
model, a font, an image, a sound or data. The code where it is used carries a comment
`third-party: <entry name>`. An idea or a published method that shaped a feature is
credited too (Part 6), even when no code was taken. Nothing whose license we cannot read,
or that does not allow this use, goes in.

`npm run check:notices` checks that this file stays complete. CI runs it on every
build, and it fails when:
- a dependency, font or shipped folder has no entry;
- a `third-party:` tag names something missing from this file;
- a file carries someone else's copyright line or a Shadertoy link without a tag.

After a dependency change, run `npm run notices` to regenerate the npm list.

**Contents**
1. Code inside Palinopsia
2. Programs, runtimes and libraries shipped with it
3. Models and the data they were trained on
4. Fonts
5. Images, textures and media
6. Ideas, methods and research (no code taken)
7. License texts

---

## 1. Code inside Palinopsia

Code that is compiled into Palinopsia, or that was copied, ported or adapted into its
source. For the MIT entries, the full MIT permission notice is at the end of this part.

### Ableton Link (`native/link/sdk/link`)

The Ableton Link addon compiles the Ableton Link SDK (Link-4.1.1,
https://github.com/Ableton/link) into Palinopsia.

- Copyright 2016, Ableton AG, Berlin. GNU General Public License version 2 or
  (at your option) any later version (`native/link/sdk/link/LICENSE.md`).
  Palinopsia uses it under version 3 or later, its own license.
- Ableton Link is a trademark of Ableton AG. The app names it as Ableton's integration
  guidelines ask.

### asio (`native/link/sdk/asio`)

asio 1.38.2 (standalone) is the networking library Ableton Link is built on. Copyright (c)
2003-2025 Christopher M. Kohlhoff. Boost Software License 1.0
(`native/link/sdk/asio/LICENSE_1_0.txt`).

### Spout2 (`native/spout/sdk`)

The Windows texture sharing (the Spout sender and receiver) compiles the Spout2 SDK sources
(https://github.com/leadedge/Spout2) into `spout.node`. Copyright (c) 2014-2024, Lynn
Jarvis (2014-2025 across its files); `SpoutCommon.h` credits Malcolm Bechard (https://github.com/mbechard). BSD
2-Clause License. Each SDK file carries the notice, and its text is in
[`licenses/Spout2-License.txt`](licenses/Spout2-License.txt). Spout is Lynn Jarvis' and
Leading Edge's project (https://spout.zeal.co).

### Syphon (Syphon-Framework)

The macOS texture sharing (the Syphon sender and client) loads the Syphon framework
(https://github.com/Syphon/Syphon-Framework, commit f4761677), built from source by
`native/syphon/build.sh` and shipped next to `syphon.node`. Copyright 2010 bangnoise (Tom
Butterworth) & vade (Anton Marini). BSD 2-Clause-style license, whose text is in
[`licenses/Syphon-Framework-License.txt`](licenses/Syphon-Framework-License.txt).

### node-addon-api (`native/*`)

Four of the native addons (Spout, Syphon, the USB input and Ableton Link) are written
against **node-addon-api** 8 (https://github.com/nodejs/node-addon-api), the C++ wrapper of
Node's N-API. Its headers are compiled into `spout.node`, `syphon.node`, `avcapture.node`
and `link.node`. Copyright (c) 2017 Node.js API collaborators, MIT License.

### Holocloth (`src/renderer/src/engine/drapeNode.ts`, `reliefShade.ts`)

Two features are adapted from **Holocloth** (https://github.com/dmitrykurash/holocloth),
Copyright (c) 2026 Dmitry Kurash, MIT License:
- Drape's cloth: a Verlet cloth with structural, shear and bend constraints at a fixed
  1/120 s step, with its constraint layout and weights, its grab and its fold occlusion.
- The foil finish of Relief, Inflate and Drape: micro-flakes, and a diffraction hue that
  follows the tilt.

### VIDVOX VHS Glitch (`src/renderer/src/shaders/isf/fx/Tracking.fs`)

The Tracking effect's set of features follows the ISF shader "VHS Glitch", converted by
David Lublin / VIDVOX, from the ISF-Files repository (https://github.com/Vidvox/ISF-Files).
Copyright (c) 2018 VIDVOX, MIT License. The features it shares with that shader are:
- a wandering freeze line;
- a per-line analog x-distortion;
- a tinted red chroma bleed.

VIDVOX's shader is itself based on Staffan Widegarn Åhlvik's "unity-vhsglitch"
(https://github.com/staffantan/unity-vhsglitch), which is under the Creative Commons
Attribution 3.0 Unported License. Since v1.3.4 the code of these features is Palinopsia's
own, and none of either shader's lines remain:
- the freeze line wanders on smooth value noise and holds its upper edge;
- the bleed is a one-sided exponential chroma tail;
- the tints and the drift are new.

Both works are credited here for the model they gave.

### BENDR (`src/renderer/src/engine/convNodes.ts` : the Melt node)

BENDR is a circuit-bent video processor in the browser, by Steve Blythe
(https://github.com/clickysteve/bendr). Copyright (c) 2026 Steve Blythe, MIT License.
- **The Melt node** (`F_MELT`, `MeltNode`) is adapted from BENDR's melting edge: an edge
  band and its normal, the node's own last frame dissolved back inside the band, and the
  creep.
- **Ideas only, no code taken:**
  - the NTSC effect;
  - Faultline (BENDR's dirty mixer);
  - the panic flush (key 0);
  - the Datamosh node's mosh gate, edge repel and re-sharp. The node was rewritten
    clean-room in v1.3.4; earlier versions adapted these three from BENDR's code.

### Hash without Sine (many shaders)

The hash functions used across the generators, effects and native nodes come from
**David Hoskins' "Hash without Sine"** (https://www.shadertoy.com/view/4djSRW). They are
`hash12`, `hash13`, `hash22` and their inlined forms, recognisable by the `.1031` and
`33.33` constants. Copyright (c) 2014 David Hoskins, MIT License.

### Inigo Quilez, gradient noise with derivatives (`src/renderer/src/shaders/isf/lib/organic.glsl`)

`og_noised`, gradient noise with its analytic derivatives, follows Inigo Quilez's "Noise -
Gradient - 2D - Deriv" (https://www.shadertoy.com/view/XdXBRH,
https://iquilezles.org/articles/gradientnoise). Its hash is replaced by Hoskins'.
Copyright © 2017 Inigo Quilez, MIT License.

### Inigo Quilez, Voronoi border distance (`organic.glsl`)

`og_voronoi`, the two-pass exact distance to a Voronoi cell's border, follows Inigo
Quilez's "Voronoi - distances" (https://www.shadertoy.com/view/ldl3W8,
https://iquilezles.org/articles/voronoilines). Copyright © 2013 Inigo Quilez, MIT License.

### Inigo Quilez, heart distance (`fx/Transform.fs`, `src/renderer/src/engine/outputShape.ts`)

`sdHeart`, the exact signed distance to a heart, follows Inigo Quilez's 2D distance
functions (https://iquilezles.org/articles/distfunctions2d). Copyright © Inigo Quilez. MIT
License: his site states that his code which implements an algorithm is under the MIT
license.

### Mikkelsen hex tiling (`src/renderer/src/shaders/isf/Scan.fs`, `src/renderer/src/engine/SpecimenSource.ts`)

The hex-tiling lattice in `hexTri` (its skewed triangle grid, vertex positions and blend
weights; Specimen's WEAVE uses the same lattice) follows Morten S. Mikkelsen's reference implementation, hextile-demo
(https://github.com/mmikk/hextile-demo). The paper behind it is "Practical Real-Time
Hex-Tiling", *Journal of Computer Graphics Techniques* 11(2), 2022. Copyright (c) 2022
mmikk (Morten S. Mikkelsen), MIT License.

### Chris Wilson PitchDetect (`src/renderer/src/engine/audioIn.ts`)

`autoCorrelate` is the autocorrelation pitch detector with RMS gate and parabolic
interpolation. It is adapted from Chris Wilson's PitchDetect
(https://github.com/cwilso/PitchDetect). Copyright (c) 2014 Chris Wilson, MIT License.

### The Sonify Synth's engines (`src/renderer/src/audio/synth.engine.js`)

The Synth voice's sound engine ports parts of the MIT-licensed works below. Each block
carries a short credit comment where it is used.

- **jx-move** by Vincent Fillion (Copyright (c) 2026 Filliformes), MIT License:
  - the DCO pair with exact-event BLEP / BLAMP residuals, hard sync and the cross-clocked
    "metal" mode;
  - the IR3109-style 4-pole ladder;
  - the BBD chorus (I and II), its filters and output mix;
  - the non-resonant HPF, the output knee, and mono / unison note priority.
- **aphex-move** by Vincent Fillion (Copyright (c) 2026 Filliformes), MIT License: the VCO
  shapes and ring modulator of the ms engine, its pink noise, the Korg-35 style HP / LP
  filter pair (`k35.h`), the drift design (`drift.h`) and the linear release.
- **essaim-move** by Vincent Fillion (Copyright (c) 2026 fillioning), MIT License: the
  swarm voice. It uses self-retriggering oscillators (sine → triangle → saw → square) and
  a state-variable filter per oscillator, drawn 50 / 30 / 20 low / band / high.
- **schwung-hank** by Charles Vestal (charlesvestal/schwung-hank), MIT License. The license
  is stated in its README and source headers; the repository ships no LICENSE file. Taken
  from it: the 2-operator FM macro layer, its ratio list, the index and feedback laws, the
  modulator envelope coupled to the carrier's (2.2x shorter decay, a 0.30 sustain floor),
  the index rolloff above 7 kHz and the bite shaper.
- **schwung-quark** (james-fish/schwung-quark, Copyright (c) 2026 James Fish), MIT License:
  the control-rate ramps, the first-order ADAA soft-clip drive, the morphing SVF's
  LP → BP → HP weights, and the dual band-pass vowel pair.
- **crest** (klaine/crest, Copyright (c) 2026 Klaine), MIT License: per-sample shape and
  density smoothing, the detuned density copies, the 4-point polyBLEP form and the
  saturating band-pass state of the SVF.
- **TinyPro5** (fleshinachair/TinyPro5, Copyright (c) 2026 Mathew Taylor), MIT License: the
  three-band 1/f drift walk and the self-oscillation seeding.

The rest of the engine is built from published methods (Part 6). klaine/amino and
klaine/bizar were read for reference; no code is taken from them.

### FFmpeg dxvenc (`src/renderer/src/engine/dxvFrame.ts`)

The DXV writer's op-word layout follows FFmpeg's `libavcodec/dxvenc.c` (PUSH_OP): a fresh op
word goes in before the op's own offset bytes. FFmpeg is Copyright (c) the FFmpeg
developers (https://ffmpeg.org), and `dxvenc.c` is under the GNU Lesser General Public
License version 2.1 or later ([`licenses/LGPL-2.1.txt`](licenses/LGPL-2.1.txt)).

### Self-Organising Textures notebook (`tools/nca/train_texture_nca.py`)

The offline trainer for the Grown generator's textures follows the reference PyTorch
notebook `texture_nca_pytorch.ipynb` from google-research/self-organising-systems
(https://github.com/google-research/self-organising-systems). Copyright Google LLC, Apache
License 2.0 ([`licenses/Apache-2.0.txt`](licenses/Apache-2.0.txt)). The method is credited in
Part 6.

### The dataflou core (`native/dataflou/sdk/dataflou`)

Palinopsia's dataflou node is the **dataflou** library itself: its core 9.3, its desktop and
Apple platform layers and its C interface (API 0.6), compiled into `dataflou.node`
(`native/dataflou`), from commit 6d5c707 of 25 November 2026 (its Windows port). By **Alexandre
Burton** (Artificiel). Copyright (c) 2026 alexandre burton, MIT License
(`native/dataflou/sdk/dataflou/LICENSE`). Two lines are added to its
`src/core/node_messages.cpp` and a small function to its `src/core/node_streams.cpp` (marked
`PALINOPSIA FIX`, see `native/dataflou/VENDOR.md`); nothing else is changed.
`native/dataflou/df_world_element.cc` (Palinopsia's) reads the world through its C interface's
private header. `src/main/dataflou/addon.ts`
speaks to it, and `visualizer.ts` serves its page as its own host does.

Up to v1.3.5 the node was a TypeScript port of the core's earlier protocol, shipped with its
author's permission (November 2026), before the library had a license.

The libraries the core is built on, vendored beside it (`native/dataflou/VENDOR.md`):

- **ETL** 20.45.0 (`native/dataflou/sdk/etl`), the Embedded Template Library
  (https://github.com/ETLCPP/etl). Copyright (c) 2014-2024 John Wellbelove; Copyright (c) 2020
  Phil Wise (phil@phil-wise.com); Copyright (c) 2020 John Lagerquist (in the files that name
  them). MIT License.
- **QCBOR** 1.6 (`native/dataflou/sdk/qcbor`, https://github.com/laurencelundblade/QCBOR).
  Copyright (c) 2016-2018, The Linux Foundation; Copyright (c) 2018-2025, Laurence Lundblade;
  Copyright (c) 2020, Patrick Uiterwijk; Copyright (c) 2021, Arm Limited. All rights reserved.
  BSD 3-Clause License: its text, and the slightly different one of the files from The Linux
  Foundation, are in [`licenses/QCBOR-License.txt`](licenses/QCBOR-License.txt).
- **cJSON** 1.7.19 (`native/dataflou/sdk/cjson`, https://github.com/DaveGamble/cJSON).
  Copyright (c) 2009-2017 Dave Gamble and cJSON contributors. MIT License.
- **asio** 1.36.0, standalone (`native/dataflou/sdk/asio`,
  https://github.com/chriskohlhoff/asio). Copyright (c) 2003-2025 Christopher M. Kohlhoff (chris at
  kohlhoff dot com), and in the files that name them: Rep Invariant Systems, Inc. (2008),
  Oliver Kowalke (2014), Boris Schaeling (2011), Stefan Arentz (2005), Roelof Naude (2008),
  Klemens D. Morgenstern (2021). Boost Software License 1.0
  (`native/dataflou/sdk/asio/asio/LICENSE_1_0.txt`).
- **mdns** 1.4.3 (`native/dataflou/sdk/mdns`, https://github.com/mjansson/mdns), by Mattias
  Jansson, 2017. Public domain (Unlicense).

### The dataflou mesh visualizer (`resources/dataflou-visualizer`)

The dataflou section's **visualizer** button opens the dataflou project's own web
visualizer (version 66), by **Alexandre Burton** (Artificiel). It is built from its repository
(`web/`, commit 6d5c707) by `scripts/build-dataflou-visualizer.mjs`, without its Atelier editor
panel and its optional fonts. Palinopsia serves it (`src/main/dataflou/visualizer.ts`), but it
is not part of Palinopsia's own code. Copyright (c) 2026 alexandre burton, MIT License
(`resources/dataflou-visualizer/LICENSE`).

- **d3** 7.9.0 (`resources/dataflou-visualizer/lib/d3.v7.min.js`, https://d3js.org),
  Copyright 2010-2023 Mike Bostock. ISC License:

  > Copyright 2010-2023 Mike Bostock
  >
  > Permission to use, copy, modify, and/or distribute this software for any purpose
  > with or without fee is hereby granted, provided that the above copyright notice
  > and this permission notice appear in all copies.
  >
  > THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
  > REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
  > FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
  > INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
  > OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
  > TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
  > PERFORMANCE OF THIS SOFTWARE.

### The MIT License

Every MIT entry above (and in Part 2) is licensed under these terms, each with the
copyright line given in its entry:

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

---

## 2. Programs, runtimes and libraries shipped with it

### FFmpeg (the ffmpeg-static binary)

Recording, the delivery formats, Assemble's renders and video conversion run the **FFmpeg**
program (https://ffmpeg.org), Copyright (c) the FFmpeg developers.
- **What ships.** The binary comes from the **ffmpeg-static** package
  (https://github.com/eugeneware/ffmpeg-static, its release `b6.1.1`: FFmpeg 6.1.1). It
  sits unpacked beside the app in `node_modules/ffmpeg-static`, with the license file its
  builder supplies.
- **Who built it.** gyan.dev on Windows, John Van Sickle on Linux, osxexperts.net on Apple
  Silicon.
- **License.** These builds include x264 (VideoLAN) and x265 (MulticoreWare), so they are
  under the **GNU General Public License version 3**. Its text is Palinopsia's own
  [LICENSE](LICENSE).
- **Source code.** The source of FFmpeg 6.1.1 is at https://ffmpeg.org/releases/ (the
  `ffmpeg-6.1.1` tarball), and each builder publishes its build configuration on its
  site. On request, for three years from each Palinopsia release, Vincent Fillion will
  send the complete corresponding source of the FFmpeg binary shipped with that release
  (contact: see `package.json`).
- **Codec patents.** H.264 (x264) and HEVC (x265) are covered by patents in some
  countries. Palinopsia uses them only to write the file you ask for, on your own machine.
  If you distribute what you encode commercially, check what applies where you live.

### MediaPipe Tasks Vision (`resources/mediapipe`)

The Body page's pose, hands and face trackers, and the Silhouette source and effect, run
**MediaPipe Tasks Vision** (`@mediapipe/tasks-vision` 0.10.22-rc.20250304: `vision_bundle.js`
and its `wasm/`, https://github.com/google-ai-edge/mediapipe). Copyright Google LLC.
Apache License 2.0; the full text ships as `resources/mediapipe/LICENSE`. Its models are in
Part 3.

### The Room tracker runtime (`resources/pose`)

The Body page's **Room** tracker (the pose of everyone in the frame) runs **ONNX Runtime
Web** 1.30.0 (https://github.com/microsoft/onnxruntime). The files are
`ort.webgpu.min.mjs`, `ort-wasm-simd-threaded.asyncify.mjs` and `.wasm`. Copyright (c)
Microsoft Corporation, MIT License; the full text ships as
`resources/pose/licenses/onnxruntime-web-LICENSE.txt`.

These files and the model in Part 3 ship inside every build, in `resources/pose`.
`npm run fetch:pose` (`scripts/fetch-pose.mjs`) fetches them pinned and hash-checked;
they are not in the git repository.

### The AI depth engine (`resources/depth`)

**depth: AI** (the Performance tab's picture section) runs:
- **Transformers.js** 3.0.2 (`transformers.min.js`,
  https://github.com/huggingface/transformers.js), Copyright Hugging Face. Apache License
  2.0; the full text ships as `resources/depth/licenses/transformers.js-LICENSE.txt`. Its
  browser build bundles onnxruntime-web and onnxruntime-common (MIT, below) and
  @huggingface/jinja (MIT, Hugging Face).
- **ONNX Runtime Web** 1.21.0-dev.20241024-d9ca84ef96 (its JavaScript, inside
  `transformers.min.js`, and `ort-wasm-simd-threaded.jsep.wasm`). Copyright (c) Microsoft
  Corporation, MIT License (text in Part 1).

These ship inside every build, in `resources/depth`. `npm run fetch:depth`
(`scripts/fetch-depth.mjs`) fetches them pinned and hash-checked; they are not in the git
repository.

### The NDI® runtime (never shipped)

The NDI® runtime is not part of Palinopsia and is **never distributed with it**. It is
Vizrt's proprietary library under Vizrt's own license. Palinopsia loads it in the same
process as Ableton Link, which Ableton licenses under the GPL with no exception for a
proprietary library, so no build may carry it. Each user installs NDI on their own
machine (the NDI section's **install NDI runtime** opens NDI's own installer), and
Palinopsia uses that install. The release check refuses a build while a copy sits in the
old `resources/ndi` folder. See [LICENSE-EXCEPTIONS.md](LICENSE-EXCEPTIONS.md). NDI® is a
registered trademark of Vizrt NDI AB.

### laz-perf (LAZ decompression, inside the Model's worker)

The Model and Strata decompress LAZ point clouds with **laz-perf**
(https://github.com/hobuinc/laz-perf, npm package `laz-perf` 0.0.7, Copyright (c) Hobu, Inc.
and its contributors), an alternative implementation of the LASzip compression. It is
under the **Apache License 2.0** (its `COPYING`; the full text in
[`licenses/npm-dependencies.txt`](licenses/npm-dependencies.txt)). Its WebAssembly build
(`lib/worker/laz-perf.wasm`) is embedded in the app's bundle as is; Palinopsia's code
calls it from `engine/lasParse.ts`. LASzip itself, the format laz-perf reads, was
relicensed from the LGPL to the Apache License 2.0 by rapidlasso GmbH in January 2022
(https://laszip.org; the Debian package's copyright file records it).

### Electron and Chromium

Palinopsia runs on **Electron** (https://www.electronjs.org, MIT, Copyright (c) Electron
contributors and GitHub Inc.) and the **Chromium** browser engine it embeds. Every build
carries their notices: `LICENSE.electron.txt` and `LICENSES.chromium.html`, beside the
app on Windows and Linux, and in `Palinopsia.app/Contents/Resources` on macOS.

### npm packages

The JavaScript libraries bundled into the app include:
- React (MIT, Meta Platforms);
- CodeMirror (MIT, Marijn Haverbeke and others);
- zustand, osc.js, ws, interactive-shader-format, multicast-dns, bonjour-service, koffi and
  laz-perf (above);
- their own dependencies.

Each one is listed with its version, license and full license file in
[`licenses/npm-dependencies.txt`](licenses/npm-dependencies.txt). That file is generated
from `package-lock.json` by `npm run notices`. The app's styles are generated by Tailwind
CSS (MIT, Tailwind Labs), whose base styles include modern-normalize (MIT, Sindre
Sorhus).

---

## 3. Models and the data they were trained on

- **MediaPipe models** (`resources/mediapipe/models/*.task`): the Pose Landmarker (lite),
  Hand Landmarker and Face Landmarker. Copyright Google LLC, Apache License 2.0.
- **RTMO-s** (`resources/pose/models/rtmo-s.onnx`: `rtmo-s_8xb32-600e_body7-640x640`):
  - **Source.** The ONNX export OpenMMLab publishes on download.openmmlab.com, from
    **MMPose** (https://github.com/open-mmlab/mmpose). Copyright 2018-2020 Open-MMLab.
  - **License.** Apache License 2.0; the full text ships as
    `resources/pose/licenses/mmpose-LICENSE.txt`.
  - **Paper.** Peng Lu et al., "RTMO: Towards High-Performance One-Stage Real-Time
    Multi-Person Pose Estimation", CVPR 2024.
  - **Training data ("body7").** Its weights were trained on seven public pose datasets:
    COCO, AI Challenger, CrowdPose, MPII, sub-JHMDB, Halpe and PoseTrack18. We thank
    their authors and the people photographed in them. Some of these datasets carry
    their own terms of use, which restrict them to research. The model's authors
    published the weights under Apache-2.0, and Palinopsia ships them unchanged.
- **Depth Anything V2 Small** (`resources/depth/models/onnx-community/depth-anything-v2-small`):
  - **Source.** The ONNX conversion by onnx-community (revision 4472b736) of
    https://huggingface.co/depth-anything/Depth-Anything-V2-Small.
  - **Paper.** "Depth Anything V2", Lihe Yang et al., 2024.
  - **License.** Apache License 2.0. Its model card ships as
    `resources/depth/licenses/depth-anything-v2-small-README.md`. Only the Small model is
    Apache-2.0 (the larger Depth Anything V2 models are not), and only Small ships.
- **The Grown generator's textures** (`src/renderer/public/nca/*.bin`). Palinopsia trained
  these small networks itself with `tools/nca`, on the ambientCG scans of Part 5 (CC0).
  The training loss reads the scans through VGG16 (torchvision, BSD-3-Clause, with its
  ImageNet weights). Nothing of VGG16 ships; only the 5,856 weights of each automaton do.

---

## 4. Fonts

The Text generator and the interface ship 62 font files (`src/renderer/src/fonts`):
- 60 are under the **SIL Open Font License 1.1** ([`licenses/OFL-1.1.txt`](licenses/OFL-1.1.txt));
- Permanent Marker and Special Elite are under the **Apache License 2.0**.

Each file's family, copyright line and license are listed in
[`licenses/fonts.txt`](licenses/fonts.txt). Thanks to their designers and to the
Google Fonts and Fontsource projects that publish them.

The site's signal-flow page (`docs/signal-flow.html`) serves copies of the interface's
own faces (Inter, Roboto, IBM Plex Sans and Work Sans : 13 files, all OFL-1.1) from
`docs/fonts/`, next to `docs/fonts/LICENSES.txt`, which repeats their copyright lines and
the OFL. `scripts/signal-flow/build.mjs` copies them from `src/renderer/src/fonts`.

---

## 5. Images, textures and media

- **ambientCG material scans** (`src/renderer/public/pbr`): 30 material sets (color,
  height, normal and ambient occlusion) from ambientCG (https://ambientcg.com), by Lennart
  Demes, in the public domain under **CC0 1.0**. No attribution is required; we give it
  anyway.
- **The documentation images** (`docs/images`) are frames and screenshots of Palinopsia.
  `visual-collage.jpg` is the Collage source playing clips taken from free stock-footage
  sites and the Internet Archive, each under its own license (public domain, CC0 or the
  site's free license).
- **The app icon** (`build/icon.*`) is Palinopsia's own.

---

## 6. Ideas, methods and research (no code taken)

These works shaped features without any of their code being taken. Ideas and published
methods are free to build on; naming them is a matter of respect.

- **Diffusion curves** : Alexandrina Orzan, Adrien Bousseau, Holger Winnemöller, Pascal
  Barla, Joëlle Thollot and David Salesin, "Diffusion Curves: A Vector Representation for
  Smooth-Shaded Images", ACM Transactions on Graphics 27(3), article 92 (SIGGRAPH 2008),
  https://doi.org/10.1145/1360612.1360691. A curve that parts the plane with a color on
  each side, the image between the curves filled in smoothly from those colors. The method
  behind the Diffusion source (`engine/DiffusionSource.ts`), written for Palinopsia from the
  published method; no code taken. Its multigrid relaxation follows the multi-scale
  relaxation of Palinopsia's own Inflate node (`inflateNode.ts`).
- **Cellular automata** : the cellular model John von Neumann built at Stanislaw Ulam's
  suggestion (J. von Neumann, *Theory of Self-Reproducing Automata*, edited and completed
  by Arthur W. Burks, University of Illinois Press, 1966); John Conway's Game of Life, as
  published by Martin Gardner, "Mathematical Games", *Scientific American* 223(4),
  120–123 (October 1970), https://doi.org/10.1038/scientificamerican1070-120; Stephen
  Wolfram's elementary automata, "Statistical mechanics of cellular automata", *Reviews of
  Modern Physics* 55(3), 601–644 (1983), https://doi.org/10.1103/RevModPhys.55.601, and
  *A New Kind of Science* (Wolfram Media, 2002); and the cave-generation rule (cells
  alive at random, then smoothed : a dead cell is born with enough live neighbours, a live
  one survives with enough) as studied by Lawrence Johnson, Georgios N. Yannakakis and
  Julian Togelius, "Cellular automata for real-time generation of infinite cave levels",
  *Proceedings of the 2010 Workshop on Procedural Content Generation in Games*, ACM, 1–4,
  https://doi.org/10.1145/1814256.1814266. Behind the Automata source's glyph bodies
  (`engine/automataGlyph.ts`), written for Palinopsia from these published methods; no
  code taken. The idea of a page of mirrored automaton glyphs grown with circuit traces
  came from a generative tool by a living artist, seen in phone photos of its screen : idea
  only, no code, asset or name taken, and nothing in the app is named after it or its author.
- **Cellular Forms** : Andy Lomas, "Cellular Forms: an Artistic Exploration of
  Morphogenesis", a paper at AISB-50, the 50th Annual Convention of the Society for the
  Study of Artificial Intelligence and the Simulation of Behaviour, Goldsmiths, University
  of London (2014), https://andylomas.com/extra/andylomas_paper_cellular_forms_aisb50.pdf
  (Goldsmiths record : https://research.gold.ac.uk/id/eprint/24732). Cells as particles
  linked into a closed sheet, each moving part of the way toward a spring, a planar and a
  bulge target with no momentum, pushed off by nearby cells it is not linked to; food from
  random amounts or from light reaching it, shared along the links; past a threshold a
  cell splits along a plane of cleavage, the daughter taking the links on one side. The
  model behind the Dividing Cells source (`engine/CellsSource.ts`), written for
  Palinopsia from the published method; no code taken (the paper's text and figures,
  CC BY-NC at the Goldsmiths repository, are not used). Its MEMBRANE mode runs the same
  rules on a closed line instead of a sheet, Palinopsia's own reduction. Nothing in the app
  is named after the work or its author.
- **Physarum transport networks** : Jeff Jones, "Characteristics of pattern formation and
  evolution in approximations of Physarum transport networks", *Artificial Life* 16(2),
  127–153 (2010), https://doi.org/10.1162/artl.2010.16.2.16202. Agents that sense a chemical
  trail ahead-left, ahead and ahead-right, turn toward the strongest, step and deposit, the
  trail spreading and evaporating. The model behind the Slime Mould source
  (`engine/PhysarumSource.ts`), written for Palinopsia from the published method; no code
  taken.
- **Weighted Voronoi stippling** : Adrian Secord, "Weighted Voronoi Stippling",
  *Proceedings of the 2nd International Symposium on Non-Photorealistic Animation and
  Rendering (NPAR 2002)*, ACM, 37–43 (2002), https://doi.org/10.1145/508530.508537 :
  dots placed by a picture's tone, then each moved to the centroid of its Voronoi region
  weighted by that tone, so they spread evenly through each tone; the relaxation is
  Stuart P. Lloyd's, "Least squares quantization in PCM", *IEEE Transactions on
  Information Theory* 28(2), 129–137 (1982), https://doi.org/10.1109/TIT.1982.1056489.
  How the One Line source places its dots (`engine/oneLineModel.ts`), written for
  Palinopsia from the published methods; no code taken.
- **TSP Art** : Craig S. Kaplan and Robert Bosch, "TSP Art", *Renaissance Banff :
  Mathematics, Music, Art, Culture (Bridges 2005)*, 301–308 (2005),
  https://archive.bridgesmathart.org/2005/bridges2005-301.html : a picture drawn as one
  closed line by placing points where it is dark and joining them with a short
  travelling-salesman tour. The tour's 2-opt improvement (two crossing edges swapped for
  two that do not cross) is G. A. Croes's, "A Method for Solving Traveling-Salesman
  Problems", *Operations Research* 6(6), 791–812 (1958),
  https://doi.org/10.1287/opre.6.6.791. The One Line source's single line
  (`engine/oneLineModel.ts`, `workers/oneLineWorker.ts`), written for Palinopsia from
  the published methods; no code taken.
- **Multigrid dual tilings** : N. G. de Bruijn, "Algebraic theory of Penrose's
  non-periodic tilings of the plane. I" and "... II", *Indagationes Mathematicae
  (Proceedings)* 84(1), 39–52 and 53–66 (1981), https://doi.org/10.1016/1385-7258(81)90016-0
  and https://doi.org/10.1016/1385-7258(81)90017-2; and N. G. de Bruijn, "Dualization of
  multigrids", *Journal de Physique Colloques* 47(C3), C3-9–C3-18 (1986),
  https://doi.org/10.1051/jphyscol:1986302. Families of parallel lines, one per direction,
  each shifted by an offset : every crossing of two lines becomes one rhombus, placed by
  counting the lines of every family below it, and the rhombi tile the plane without
  repeating (five directions give Penrose's tiling). The method behind the Quasicrystal
  Tiling source (`engine/QuasiSource.ts`), written for Palinopsia from the published
  method; no code taken.
- **Multi-scale Turing patterns** : Jonathan McCabe, "Cyclic Symmetric Multi-Scale Turing
  Patterns", *Proceedings of Bridges 2010: Mathematics, Music, Art, Architecture,
  Culture* (Pécs), 387–390, https://archive.bridgesmathart.org/2010/bridges2010-387.html.
  One value per cell; at each step, for several scales, the average over a small area (the
  activator) against the average over a larger one (the inhibitor); the scale with the
  least variation wins and moves the value up or down by its small amount, the field
  renormalized to -1..1 every step; a cyclic symmetry by averaging the activator and the
  inhibitor with their counterparts turned about the center, the fine and the coarse
  scales possibly with different orders. The Reaction source's multi-scale turing mode
  (`engine/turingSim.ts`), written for Palinopsia from the published method (its averages
  taken as Gaussian blurs on a pyramid); no code taken.
- **Hidden-line stacked curves** : drawing a function of two variables as a stack of
  curves, each hidden where the curves in front of it already stand, is a classic of
  computer plotting; a published treatment is T. J. Wright, "A Two-Space Solution to the
  Hidden Line Problem for Plotting Functions of Two Variables", *IEEE Transactions on
  Computers* C-22(1), 28–33 (1973), https://doi.org/10.1109/T-C.1973.223597. Behind the
  Echo Lines source (`engine/EchoSource.ts`), whose per-pixel walk through the copies is
  written for Palinopsia; no code taken. The wish for Quasicrystal Tiling, Echo Lines and
  the multi-scale Reaction came from a study of music videos made by several visual
  artists : ideas only, nothing in the app is named after them.
- **Regular Polytopes** : H. S. M. Coxeter, *Regular Polytopes*, third edition (Dover
  Publications, New York, 1973; ISBN 0-486-61480-8; first published by Methuen, 1947).
  The regular polytopes of four and more dimensions and their coordinates : the n-cube,
  the n-simplex and the cross-polytope in any dimension, the 24-cell, the 600-cell (120
  vertices, 720 edges) and the 120-cell (600 vertices, 1200 edges) with their golden-ratio
  coordinates. Behind the Hyperspace source (`engine/polytopes.ts`,
  `engine/HyperspaceSource.ts`), built for Palinopsia from the published coordinates (the
  edge counts checked); no code taken. The Clifford torus (the flat torus on the
  3-sphere) and the stereographic projection are classical geometry.
- **Fractal globule** : Erez Lieberman-Aiden, Nynke L. van Berkum, Louise Williams, Maxim
  Imakaev, Tobias Ragoczy, Agnes Telling, Ido Amit, Bryan R. Lajoie, Peter J. Sabo, Michael
  O. Dorschner, Richard Sandstrom, Bradley Bernstein, M. A. Bender, Mark Groudine, Andreas
  Gnirke, John Stamatoyannopoulos, Leonid A. Mirny, Eric S. Lander and Job Dekker,
  "Comprehensive Mapping of Long-Range Interactions Reveals Folding Principles of the Human
  Genome", *Science* 326(5950), 289-293 (2009), https://doi.org/10.1126/science.1181369.
  The paper finds the genome's chromatin, at the megabase scale, consistent with a fractal
  globule : a knot-free, compact polymer state in which nearby stretches of the chain stay
  near one another in space, unlike the equilibrium globule. The idea behind the Folding
  Chain source's FRACTAL GLOBULE fold (each bead drawn toward its place on a 3D Hilbert
  curve, so each stretch of the chain keeps its own territory; `engine/FoldingChainSource.ts`),
  written for Palinopsia; no code or data taken. The bead-spring chain itself (bonds,
  bending stiffness, excluded volume, a short-range attraction) is the textbook polymer model.
- **Hilbert curve by transpose** : John Skilling, "Programming the Hilbert curve", *AIP
  Conference Proceedings* 707, 381-387 (2004), https://doi.org/10.1063/1.1751381. The
  Hilbert curve's index read as a "transpose" (its bits dealt round the axes), Gray
  decoded, then the excess work undone level by level. The 3D curve the Folding Chain's
  fractal globule follows (`engine/hilbert.ts`), written for Palinopsia from the published
  method; no code taken.
- **Fast third-order texture filtering** : Christian Sigg and Markus Hadwiger, "Fast
  Third-Order Texture Filtering", *GPU Gems 2*, chapter 20 (Addison-Wesley, 2005). The
  cubic B-spline read from four bilinear lookups, which rounds and smooths the Automata
  glyphs' cells at any size (`engine/AutomataSource.ts`); written from the published
  method, no code taken.
- **mmeshy** (https://mmeshy.com; a free browser editor, no license stated, no source):
  still mesh-gradient pictures built from soft colored strokes drawn as lines, arcs,
  circles or with a pencil. Behind the Diffusion source's drawing tools (pencil, line, arc,
  circle). Idea only, no code taken; its name is not used in the app.
- **Orb** (MIT): splitting red, green and blue more toward the rim of a glass shape, used
  in Inflate's glass dispersion (`inflateNode.ts`).
- **Paper Shaders** (https://github.com/paper-design/shaders, https://shaders.paper.design,
  Apache License 2.0), its `liquid-metal` shader: red, green and blue reading one set of
  moving bands a little apart, so their edges split into color. Used in the flowing metal
  of `reliefShade.ts`; Palinopsia's bands are its own, driven by the real surface's
  reflection.
- **Gather 聚 Lite** by DAO ("be of DAO", https://gather.be-of-dao.com), a free browser
  instrument that turns pictures into a cloud of sand raised by a depth model. Its own code
  carries no license, so only its ideas were taken:
  - the picture as a depth-raised point cloud seen through an orbiting, swaying camera;
  - the points thrown out on a hit and gathered back home on an eased arc;
  - the grains past a drift line living short cycles, blown away and formed again, with a
    ragged edge;
  - the pointer's wake pushing the grains aside;
  - the SCAN plane sweeping through the depth and lighting what it crosses.

  They are behind the Point Cloud (`engine/PointCloudSource.ts`) and Depth Scan
  (`engine/depthScanNode.ts`), both written for Palinopsia. No code was taken.
- **DomeportPro** by the SAT, Société des arts technologiques
  (https://github.com/sat-mtl/DomeportPro), a program for looking at domemasters inside a
  model of a dome. Its licensing is mixed (a GPL-3 license file, at least one file under
  AGPL-3.0-or-later, its views, meshes and images without a stated license), so no code,
  mesh, image or test pattern of it was taken. Taken from it:
  - the list of what such a viewer should do, from its README: a dome at real size in a
    210° and a 180° form, walking and flying, the keyboard and a gamepad, running, a locked
    eye height;
  - facts measured from its model of the Satosphère: an exact sphere cap of 9.50 m radius,
    its center 2.56 m above the floor, the 210° rim 0.10 m above the floor, an equidistant
    mapping.

  They are behind the dome viewer (`engine/domeView.ts`, `components/DomeViewer.tsx`,
  `components/DomeSim.tsx`, the rooms of `shared/dome.ts`), all written for Palinopsia.
- **Hex Composer** (https://hexcomposer.com; a closed, paid program, and its documentation
  repository plmn95/hxc-docs has no license): its POINTCLOUD module, which draws a picture
  as a 3D field of points with brightness or another picture as the depth, in square, round
  or soft points. Behind the Point Cloud. Idea only, no code taken.
- **Resolume 7.29 release notes** (Resolume, https://resolume.com/blog/34693; Resolume
  Arena and Avenue are closed, paid programs): two of the features those notes describe, a
  spectrum drawn round a circle and drops laid out by frequency band. Behind the Parametric
  source's ring mode (`engine/ParametricSource.ts`) and Ripple's hits by band
  (`engine/rippleNode.ts`), both written for Palinopsia from the idea alone, its own look and
  names; only the notes were read. No code, asset, look or name was taken, and Resolume has
  no part in Palinopsia.
- **Ryoichi Kurokawa, audiovisual works** (an artist born in Osaka and based in Berlin;
  https://www.instagram.com/ryoichikurokawa). Strata (`engine/StrataSource.ts`,
  `engine/strataPlaces.ts`) was asked for by Vincent as inspired by Kurokawa's work, and
  the credit is given here at Vincent's request. Only ideas were taken, from what institutions,
  festivals and interviews say of the works; no code, footage, scan or data of his:
  - "time sculptures" composed from field recordings and digitally generated structures,
    the audiovisual phenomenon reconstructed architecturally (MUTEK Montréal 2024,
    https://2024.montreal.mutek.org/en/artists/ryoichi-kurokawa; Mira Festival,
    https://mirafestival.com/en/artista/ryoichi-kurokawa/);
  - image and sound made together as one unit (Sedition, "Interview with Ryoichi
    Kurokawa: Synesthetic Experience",
    https://www.seditionart.com/magazine/interview-ryoichi-kurokawa-synesthetic-experience);
  - *s.asmbli / subassemblies*: nature and the human-made at the scale of architecture,
    built from laser-scanned 3D data and filmed footage, the point clouds turned into
    renderings with shading programs, shown as a concert, an installation of four screens,
    a cube and prints (Ars Electronica, https://ars.electronica.art/outofthebox/en/tag/prints;
    Dialog Festival, "Subassemblies of reality: an interview with Ryoichi Kurokawa",
    https://dialogfestival.pl/en/subassemblies-of-reality-an-interview-with-ryoichi-kurokawa/;
    Cifra, https://cifra.com/project/subassemblies);
  - *unfold* (2016): a work built on scientific data from giant molecular clouds in space
    (ZKM, https://zkm.de/en/node/71677).

  Strata's places, its natural and structural states, its sections, its blocks broken on
  the hits and its panels are Palinopsia's own reading of these descriptions. The
  generator and its presets are not named after him or after any of his works
  (CLAUDE.md). These pages were read through search excerpts on 2026-11-25 (see the
  bibliography's "To verify").
- **Form Vision** by Exo Audio (https://exoaudio.com/plugins/form-vision; a closed, paid
  program): its Survey module, the spectrum laid down as a fresh strip of land that recedes
  to the horizon, loud bands rising into hills, the land surging forward on each kick.
  Behind Terrain's "raised by : the sound" (`engine/TerrainSource.ts`), written for
  Palinopsia from that description alone. No code was taken.
- **Video Painter** by Strange Process (https://videopainter.ca; a closed, paid program
  for Mac and Windows, read from its public pages on 2026-11-25): a video sampler where
  each MIDI note, key or sound peak over a threshold drops one visual from a library onto
  a canvas that piles up until it is cleared. Behind the Stamp source
  (`engine/StampSource.ts`, `engine/noteBus.ts`) : one copy a note, hit, beat, click or
  OSC message, piling up under a cap. Idea only, written for Palinopsia from that
  description; no code, asset or name was taken, and nothing in the app is named after it.
- **ReactDrops** (https://reactdrops.dev; its components are source-available under the
  ReactDrops Component License 1.0, which allows them in finished sites and apps but not
  their redistribution, and is not an open-source license): its Topographic Terrain, a
  picture raised into a lit, terraced landscape seen across. Behind the Terrain source
  (`engine/TerrainSource.ts`), written for Palinopsia from the idea alone. No code was
  taken.
- **Terrain raymarching**: Íñigo Quílez's articles "Terrain Raymarching"
  (https://iquilezles.org/articles/terrainmarching/) and "Soft Shadows in Raymarched SDFs"
  (https://iquilezles.org/articles/rmshadows/): marching a height field from the camera,
  and a shadow softened by how closely the ray toward the sun passes the land. Used in the
  Terrain source; written from the published method, no code taken.
- **Maximum mipmaps**: A. Tevs, I. Ihrke and H.-P. Seidel, "Maximum Mipmaps for Fast,
  Accurate, and Scalable Dynamic Height Field Rendering", *Proceedings of the 2008 Symposium
  on Interactive 3D Graphics and Games (I3D '08)*, ACM. A pyramid of the highest point
  under each cell lets a ray skip whole empty cells of a height field. The Terrain's march
  walks one, rebuilt every frame; written from the paper's method, no code taken.
- **Thin-film lubrication equation**: A. Oron, S. H. Davis and S. G. Bankoff, "Long-scale
  evolution of thin liquid films", *Reviews of Modern Physics* 69(3), 931–980 (1997),
  https://doi.org/10.1103/RevModPhys.69.931. In the long-wave (lubrication) approximation a
  thin viscous film's flux grows with a power of its own thickness (the cube, for a film
  on a no-slip floor) times the slope of what drives it, so a thick film runs and a thin one
  hardly moves. The Slick effect (`engine/slickNode.ts`) spreads its crude with a flux that
  grows with the square of the depth (a softer form chosen for the look and the cost),
  written from the published form, no code taken.
- **Oil slick spreading**: J. A. Fay, "The spread of oil slicks on a calm sea", in D. P.
  Hoult (ed.), *Oil on the Sea*, Plenum Press, New York, 1969. A slick spreads under
  gravity and, once thin, under surface tension, held back first by inertia and then by
  viscosity, thinning as it grows. Behind the Slick effect's settling crude and the thin
  film that runs out ahead of it; idea only, no code taken.
- **Oil appearance code**: the Bonn Agreement Oil Appearance Code (BAOAC), in the *Bonn
  Agreement Aerial Operations Handbook* (Bonn Agreement, https://www.bonnagreement.org),
  the scale aerial surveys use to read an oil slick's thickness from its look : a silvery
  sheen, then the rainbow, a metallic film, the oil's true color in patches, then
  continuous. The Slick effect, the Model's crude coat (`engine/ModelSource.ts`) and the
  Terrain's oil on the water (`engine/TerrainSource.ts`) draw their oil in that order, from
  the thin edge in; idea only.
- **Aural Mirror** by Remo DeVico
  (https://www.remodevicocomposer.eu/experimental-tools/aural-mirror/), an instrument that
  turns a painting into sound and musical structure. Four machines read the same picture
  at once, and four of Sonify's voices follow the same division of labour:
  - its **Spectral** layer (the picture read as a spectrogram) → Sonify's Spectra;
  - its **Events** layer (edges and strokes, each played as its own sound with an attack
    and a decay) → Events;
  - its **Additive** layer (scale-tuned oscillators, one per band, following the ink) →
    Chord and its Chord bank (`sonify.ts`);
  - its **Granular** layer (grains whose sound comes from the picture's colours) → Flow
    and its colour-steered grain timbre.
  - its circular and spiral **reading paths** → the radial and spiral paths and the
    breathing sweep of Spectra and Filter.

  These were designed after Aural Mirror on 2026-08-25. Each was implemented
  independently, and no code was taken from it.
- **The image-to-sound lineage** named beside Spectra: Evgeny Murzin's **ANS**
  photoelectronic synthesizer (1958), **MetaSynth** (Eric Wenger, U&I Software) and
  Peter Meijer's **The vOICe** (1992).
- **The Ring bank's voicings** (SEM, MS-20, Steiner, K35; the filters of the author's
  Loopex). They are inspired by commercial filter designs whose plans are publicly
  available:
  - Oberheim's SEM state-variable filter;
  - Korg's MS-20 filter and the Korg-35;
  - the Steiner-Parker Synthacon filter.

  They are modelled after those published circuits, with no code or material taken from
  the products. The names only describe each character, and imply no link with the
  makers.
- **Torso Electronics' S-4** sculpting sampler: the idea of ringing a sound through a bank
  of resonant band-passes tuned to a key, behind the Collage voice's Ring bank. No code
  taken.
- **unity-vhsglitch** by Staffan Widegarn Åhlvik and VIDVOX's **VHS Glitch**: the model of
  the Tracking effect (Part 1).
- **The Datamosh node** (`engine/datamoshNode.ts`, `engine/flowEstimator.ts`), rewritten
  clean-room for v1.3.4 from a specification, by a writer who never saw the earlier
  code. Its methods:
  - brightness constancy (B. K. P. Horn and B. G. Schunck, "Determining optical flow",
    *Artificial Intelligence* 17, 1981);
  - windowed least squares, Lucas–Kanade (B. D. Lucas and T. Kanade, IJCAI 1981);
  - a coarse and a fine level (J.-Y. Bouguet, "Pyramidal implementation of the Lucas
    Kanade feature tracker", Intel, 2000);
  - semi-Lagrangian advection (J. Stam, "Stable Fluids", SIGGRAPH 1999);
  - the codec's macroblocks, P-frame vectors, I-frame refresh and 4:2:0 chroma
    (ITU-T H.264);
  - the look of datamosh (W. Brown and M. Kutty, *Convergence* 18(2), 2012).

  Earlier versions started from Alexandre Rivaux's **datamoshing-GLSL**
  (https://github.com/alexr4/datamoshing-GLSL, GPL-3.0) and took the sticky and melt
  modes and the stochastic reseed from Yohan Chalier's **transflow**
  (https://github.com/ychalier/transflow, GPL-3.0). Both remain credited for the ideas.
- **ffglitch** (Ramiro Polla, https://ffglitch.org; ffglitch-core LGPL-2.1+ / GPL-2+,
  ffglitch-scripts Unlicense). Behind the Datamosh node : motion vectors averaged,
  rotated and reversed; the bloom fired by hand or on a pulse. No code was taken.
- **Datamosher-Pro** (Akash Bora, https://github.com/Akascape/Datamosher-Pro, MIT).
  Behind the Datamosh node : the triggerable glitch family. No code was taken.
- **Nuvotion** (Nuvotion Visuals' web VJ app): the XY pads over the Macro knobs.
- **Tixl** (https://github.com/tixl3d/tixl, MIT) and **nw_wrld**
  (https://github.com/aagentah/nw_wrld, GPL-3.0): the light output and the installation
  mode. No code taken.
- **LZX Industries**, with no code taken:
  - Videomancer's generative operators, behind the Euclid, Turing and Cellular
    modulators;
  - Memory Palace's feedback, behind the Feedback node's chroma key, placement and
    saturation drift;
  - the ramp generators and colorizers (Ramps, Colorizer).
- **The Turing Machine** by Tom Whitwell, Music Thing Modular
  (https://github.com/TomWhitwell/TuringMachine): the looping shift register whose bits flip
  by chance, behind the Turing modulator. Idea only.
- **EYESY** by Critter & Guitari (https://github.com/critterandguitari/EYESY_Modes_OSv3,
  BSD-2-Clause): the reseed gesture and per-element audio, in Ten Print, Slabs, Grid
  Drift, Shapes, Filaments and Ash. Ideas only.
- **SpatGRIS** (GRIS, Université de Montréal, https://github.com/GRIS-UdeM/SpatGRIS,
  GPL-3.0): its OSC and speaker-setup format (versions 3 and 4), read so Space can talk to
  it. No code.
- **ControlGRIS** (GRIS, Université de Montréal, https://github.com/GRIS-UdeM/ControlGRIS,
  LGPL-3.0): the list of trajectory shapes Space's voices travel (circle, ellipse,
  spirals, square, triangle, drawn; up-down elevation; there and back, cycles,
  deviation, dampening). The idea only, no code : the geometry was written for Spatif
  and ported from it (`shared/spatial.ts` trajPoint).
- **VBAP and MDAP** (`shared/spatial.ts`): V. Pulkki, "Virtual sound source positioning
  using vector base amplitude panning", *JAES* 45(6), 1997; V. Pulkki, "Uniform spreading
  of amplitude panned virtual sources", IEEE WASPAA, 1999.
- **The ideas behind early effects**, with no code taken:
  - Signal Culture's apps, Lumen and Cathodemer;
  - cacheflowe's haxademic (its pseudo pixel-sort, behind Smear);
  - exeldro's obs-shaderfilter (behind Scanlines);
  - libretro's common-shaders (behind Dither);
  - Hydra (the fused passes);
  - the visual work of Norman McLaren, John Whitney, Stan Brakhage, Bridget Riley, Victor
    Vasarely and Jesús Rafael Soto.
- **The Sonify Synth's published methods**, built from the sources, not from code:
  - the complex one-pole modal bank (M. Mathews and J. O. Smith, "Methods for
    synthesizing very high Q parametrically well behaved two pole filters", 2003);
  - the vowel formants (G. E. Peterson and H. L. Barney's 1952 averages for F1 to F3);
  - the string (Karplus and Strong, with Lagrange fractional delay and first-order
    allpass dispersion);
  - the topology-preserving filters (V. Zavalishin, "The Art of VA Filter Design");
  - antiderivative anti-aliasing for the wavefolder and the shapers (J. D. Parker, V.
    Zavalishin and E. Le Bivic, 2016);
  - the Kaiser-windowed halfband of the 2x drive.
- **The Sonify reverb** (`FDNReverb` in `soni.worklet.js`, the Nappe and Strates modes), written
  for Palinopsia in v1.3.4 from the published methods alone, with every length, gain law and
  constant its own:
  - the allpass section (M. R. Schroeder, "Natural sounding artificial reverberation", *JAES*
    10(3), 1962);
  - delay lines fed back through an orthogonal matrix, with several outputs for a stereo
    image (J. Stautner and M. Puckette, "Designing multi-channel reverberators", *Computer
    Music Journal* 6(1), 1982);
  - the lossless prototype and its per-line absorbent filters (J.-M. Jot and A. Chaigne,
    "Digital delay networks for designing artificial reverberators", AES 90th Convention,
    preprint 3030, 1991);
  - modulated tank delays and allpass diffusers inside the loop (J. Dattorro, "Effect Design,
    Part 1: Reverberator and other filters", *JAES* 45(9), 1997);
  - the choice of the Hadamard matrix and mutually prime lengths (V. Välimäki, J. D. Parker,
    L. Savioja, J. O. Smith and J. S. Abel, "Fifty years of artificial reverberation",
    *IEEE TASLP* 20(5), 2012).
- **Self-organising textures**: E. Niklasson, A. Mordvintsev, E. Randazzo and M. Levin,
  "Self-Organising Textures", *Distill*, 2021 (the Grown generator).
- **Hex-tiling**: M. S. Mikkelsen, "Practical Real-Time Hex-Tiling", *JCGT*, 2022 (Scan).
- **Interleaved gradient noise**: J. Jimenez, "Next Generation Post Processing in Call of
  Duty: Advanced Warfare", SIGGRAPH 2014 (dithering in Smear, Streak, Context and Solid
  Color).
- **Blackbody colour fit**: Tanner Helland's published approximation of a blackbody's
  colour by temperature (`organic.glsl`).
- **HIVE** (https://codeberg.org/gllm/HIVE, MPL-2.0): the protocol Palinopsia's HIVE
  client (`hive.ts`, `hiveSend.ts`) speaks to exchange streams with HIVE peers.
  - **What it follows:** the raw HEVC Annex-B over TCP, the `_hive._udp` mDNS
    discovery, the keyframe-gated join.
  - **Since v1.3.4,** it follows HIVE's connection contract
    (`docs/RFC-sender-client-lifecycle.md` and `docs/RFC-stream-identity.md`, at commit
    d8b03bf):
    - the sender's liveness, admission and pending timeout;
    - the receiver's jittered, stability-reset backoff and reconnection by name.

    The rules are written for Palinopsia in TypeScript; no HIVE code is included.
- **Corpus-based selection**: Diemo Schwarz's CataRT model (Assemble's matching), and VIVO
  and Dimopoulos & Winkler's per-pixel warmness (Assemble's analysis).
- **The Model source** (`engine/ModelSource.ts`, `modelMesh.ts`, `modelParse.ts`,
  `workers/modelWorker.ts`). Its readers and meshes are Palinopsia's own code, written
  from these published formats and methods; no library and no code was taken:
  - **glTF 2.0 specification**: The Khronos Group, *glTF 2.0 Specification*
    (https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html), also published as
    ISO/IEC 12113:2022. The GLB container, accessors (sparse and normalized included),
    node transforms and the base color of the metallic-roughness material.
  - **OBJ and MTL formats**: the text formats Wavefront Technologies introduced for its
    Advanced Visualizer, as publicly documented (for example
    https://paulbourke.net/dataformats/obj/ and https://paulbourke.net/dataformats/mtl/).
  - **STL format**: the stereolithography format of 3D Systems (1987), in its binary and
    text forms, as publicly documented.
  - **PLY format**: Greg Turk's polygon file format (Stanford University, 1994), as
    documented at https://paulbourke.net/dataformats/ply/.
  - **LAS format**: ASPRS (the American Society for Photogrammetry and Remote Sensing),
    *LAS Specification*, versions 1.0 to 1.4, published by ASPRS (https://www.asprs.org).
    The header's scale, offset and point counts, the point records' coordinates,
    intensity and RGB; read by Palinopsia's own code (`engine/lasParse.ts`). LAZ through
    laz-perf (part 2).
  - **XYZ and PTS point clouds**: the plain-text point lists scanners and photogrammetry
    export (x y z per line, with colors or an intensity; PTS with a leading count), a
    common practice without an owner or a specification; read by Palinopsia's own code.
  - **The Lit Sphere**: P.-P. J. Sloan, W. Martin, A. Gooch and B. Gooch, "The Lit Sphere:
    A Model for Capturing NPR Shading from Art", *Proceedings of Graphics Interface 2001*.
    The matcap material (a picture of a lit ball read by the surface's normal, the skin
    layer usable as one). The five built-in lit spheres are drawn in code.
  - **Platonic solid coordinates**: public geometry (the regular solids' vertices from
    the golden ratio), and the (2, 3) torus knot's public parametrization.
  - **The built-in shape list**: the classic set offered by the shape generators of
    patching environments (Cycling '74's jit.gl.gridshape in Max among them): sphere,
    torus, cylinder, open cylinder, cube, open cube, plane, circle, cone, capsule. The
    names in the app are plain shape names.
  - **Exploding objects**: moving each triangle of a mesh out along its own face normal in
    a shader, a long-standing real-time graphics technique, shown for example in Joey de
    Vries' *LearnOpenGL*, chapter "Geometry Shader", section "Exploding objects"
    (https://learnopengl.com/Advanced-OpenGL/Geometry-Shader). Behind the Model's
    shatter (fragments and dust); Palinopsia's is its own, in the vertex shader (the
    triangles read back from data textures), with its scatter, spin, gravity, drift,
    crumble and dust. Idea only, no code taken.
- **The Grid Mesh source** (`engine/GridMeshSource.ts`, `engine/gridMesh.ts`), written
  for Palinopsia to play the OCTOCOSME visuals. No code was taken:
  - **The idea**: Vincent Fillion's own OCTOCOSME visuals, a Max patch built on Cycling
    '74's Jitter objects (jit.gl.gridshape, jit.bfg, jit.normalize, jit.expr, jit.xfade,
    jit.gl.mesh, jit.gl.material). Grid Mesh rebuilds the chain that patch wires (a grid
    shape turned inside a still noise field, the noise multiplied in on its own grid and
    crossfaded back, the classic draw modes read in the grid's order) from what the patch
    does, not from Jitter's code, which is closed. Cycling '74 has no part in it; the
    names in the app are plain names (Grid Mesh, draw modes, noise names).
  - **Grid Mesh noise methods** (`gridMesh.ts`), each written from its published method:
    gradient noise, K. Perlin, "An Image Synthesizer", *SIGGRAPH '85* (Computer Graphics
    19(3), 287–296), with the quintic fade of K. Perlin, "Improving Noise", *ACM
    Transactions on Graphics* 21(3), 681–682 (SIGGRAPH 2002); simplex noise, K. Perlin,
    "Noise Hardware", SIGGRAPH 2001 course notes (Real-Time Shading); cellular and
    Voronoi noise, S. Worley, "A Cellular Texture Basis Function", *SIGGRAPH '96*,
    291–294; sparse convolution noise, J. P. Lewis, "Algorithms for Solid Noise
    Synthesis", *SIGGRAPH '89* (Computer Graphics 23(3), 263–270); value noise (cubic
    and convolution, after D. Peachey) and the fractal sums (fBm, heterogeneous terrain,
    multifractal, hybrid and ridged multifractal, after F. K. Musgrave) and turbulence,
    from D. S. Ebert, F. K. Musgrave, D. Peachey, K. Perlin and S. Worley, *Texturing and
    Modeling: A Procedural Approach*, 3rd ed., Morgan Kaufmann, 2003. The permutation is
    a seeded shuffle of our own (no published table is reproduced).
  - **Grid Mesh lighting models** (`GridMeshSource.ts`): Lambert's cosine law (J. H.
    Lambert, *Photometria*, 1760); B. T. Phong, "Illumination for Computer Generated
    Pictures", *Communications of the ACM* 18(6), 311–317 (1975); J. F. Blinn, "Models
    of Light Reflection for Computer Synthesized Pictures", *SIGGRAPH '77* (Computer
    Graphics 11(2), 192–198); M. Oren and S. K. Nayar, "Generalization of Lambert's
    Reflectance Model", *SIGGRAPH '94*, 239–246; M. Minnaert, "The Reciprocity Principle
    in Lunar Photometry", *The Astrophysical Journal* 93, 403–410 (1941); G. J. Ward,
    "Measuring and Modeling Anisotropic Reflection", *SIGGRAPH '92* (Computer Graphics
    26(2), 265–272); R. L. Cook and K. E. Torrance, "A Reflectance Model for Computer
    Graphics", *ACM Transactions on Graphics* 1(1), 7–24 (1982), with C. Schlick's
    Fresnel approximation ("An Inexpensive BRDF Model for Physically-based Rendering",
    *Computer Graphics Forum* 13(3), 233–246, 1994) and the Beckmann distribution (P.
    Beckmann and A. Spizzichino, *The Scattering of Electromagnetic Waves from Rough
    Surfaces*, Pergamon, 1963). The toon steps are plain thresholds. In the app's menus the
    models go by what they look like (diffuse : matte, rough matte, toon, dark rim; shine :
    soft, sharp, toon, satin, glaze); the models' names stay in the hints and here.
  - **Grid Mesh draw-mode names** (`shaders/isf/index.ts`, the Grid Mesh's draw mode
    menu): "tri grid" and "quad grid" are the names of two values of the draw_mode
    attribute of Cycling '74's jit.gl.mesh object in Max/Jitter (a triangle grid and a
    quad grid drawn in the grid's own order). They are borrowed as plain descriptive
    labels for the same two ways of drawing a grid; the other draw modes are the classic
    OpenGL primitive names. Only the terms are taken, no code. Cycling '74 is named here
    as the source of the terms and has no part in Palinopsia.
- **STLT** by Alfonso Stillet (https://github.com/alfonsostillet/STLT), published under "GPL-3.0"
  with no "or later" grant: the inspiration for the Complex Output (`src/shared/complexOut.ts`,
  `src/renderer/src/complex/`). Its user documentation was the reference for what a
  multi-screen mapping window offers: screens and slices with an input beside an output, the kinds
  of warp, polygons pinned point for point, masks and soft edges, two steps in one window,
  a list of what is wrong. Its source code was neither read nor ported: everything here is
  written independently, from the published methods below. The import of an
  `AdvancedOutput.xml` was written from the owner's own file, as it can be observed;
  Resolume, whose program writes such files, has no part in Palinopsia.
- **Complex Output's mapping math** (`src/renderer/src/complex/cxMath.ts`, `cxRender.ts`),
  written from:
  - four corners: the projective map of a square onto a quadrilateral, as P. S. Heckbert
    derives it ("Fundamentals of Texture Mapping and Image Warping", Report No. UCB/CSD
    89/516, Computer Science Division, University of California, Berkeley, June 1989);
  - curved grids and rounded masks: E. Catmull and R. Rom, "A Class of Local Interpolating
    Splines", in R. E. Barnhill and R. F. Riesenfeld (eds.), *Computer Aided Geometric
    Design*, Academic Press, 317-326 (1974), DOI 10.1016/B978-0-12-079050-0.50020-5; the
    Bezier patches are the textbook tensor product of cubic Bernstein polynomials;
  - polygons: K. Hormann and M. S. Floater, "Mean value coordinates for arbitrary planar
    polygons", *ACM Transactions on Graphics* 25(4), 1424-1441 (2006), DOI
    10.1145/1183287.1183295;
  - soft edges: R. Raskar, G. Welch and H. Fuchs, "Seamless Projection Overlaps Using Image
    Warping and Intensity Blending", Fourth International Conference on Virtual Systems and
    Multimedia, Gifu, Japan (November 1998), for blending overlapping projectors by intensity;
    the curve with its power, luminance and gamma is the one Paul Bourke gives in "Edge
    blending using commodity projectors" (March 2004,
    https://paulbourke.net/miscellaneous/edgeblend/). The raised black outside the seam is
    Palinopsia's own.
- **Show control ideas**: launch on the beat, the cue on one fader, the age clock and the
  idle return (`src/renderer/src/launch.ts`, `cue.ts`, `components/CueStrip.tsx`,
  `idleReturn.ts`, the `age` modulator in `engine/modulation.ts`), all written for
  Palinopsia from these ideas, no code taken:
  - launch quantization as clip launchers have it (a press lands on the next beat or bar,
    the waiting cell marked), as the user documentation of STLT (above) describes its Grid:
    clips and columns start now, on the next beat or on the next bar;
  - two whole pieces on one crossfader, the next one previewed, from Hex Composer's Mixer
    Mode (above: two patches as decks A and B with a crossfader), here done on Palinopsia's
    own morph path with one composition, not two;
  - an age clock and an idle reset that brings an installation back to its opening state
    when nobody is there, from the /aging/ sketch of junimagelab (Dongjun Choi's type
    sketches, https://junimagelab.github.io; no license is published there, so nothing of
    it was copied).
- **Scene transitions and slide / glide** : the idea of handing a scene over through a
  wipe, a slide, a zoom or a turn rather than only a crossfade, and of a transform whose
  moves glide to their new value, came from the 2026-10-19 study of Arkestra 3 (a closed,
  paid VJ program whose chains crossfade with wipe, slide and zoom transitions); the wipe,
  iris, push and pattern wipes themselves are the long common vocabulary of film editing
  and video mixers. Idea only : the shapes (`engine/transition.ts`, their round forms on
  the dome included), the crumble, scan and pattern handovers, and the spring follower
  behind slide and glide (`shared/glide.ts`, a textbook damped second-order system) were
  written for Palinopsia. No code was taken.
- **Lustr.es**, a web painting tool listed in the Design Minis directory
  (https://designminis.com), whose brush strokes keep moving after they are drawn
  (bristle and particle brushes) and export as a seamless loop. Its terms are its own and
  were not needed : only the idea was taken, strokes that keep living and looping, behind
  Living Brushes (`engine/BrushSource.ts`). Its brushes that glow (veils, nebulae, shimmer)
  were left out on purpose, by the instrument's no-added-light rule. No code, brush or
  asset of it was taken, and no name of it is in the app.
- **Fairlight CVI** (Computer Video Instrument, Fairlight Instruments, Sydney, 1984;
  a commercial hardware product, its software never published). Its user, service and
  update manuals (Rev 3 to Rev 7, 1984-1987, and the Video Entertainer manual of 1988)
  were read for what the machine did; no code, firmware, preset data or image of it was
  taken, and nothing in the app bears its name. Ideas behind:
  - **Colorize** (`shaders/isf/fx/Colorize.fs`, `colorTables.ts`): the picture read
    through an editable color table (sixteen levels per channel on the original, floored),
    a set of colorize types chosen from one menu, one bipolar depth whose negative side
    gives the negative version, channel sums that wrap past the top instead of clamping,
    and a new table landing entry by entry. The eight types, their maths and the tables
    are Palinopsia's own;
  - the frame-store effects of v1.3.0: **Field Store** (`engine/fieldStore.ts`, a
    key-gated store that never fades), **Shatter**, **Crawl** and **Store Zoom**
    (`shaders/isf/fx/Shatter.fs`, `Crawl.fs`, `StoreZoom.fs`);
  - the early digital looks packaged as presets, master chains and the "Early Digital"
    Generate family (catch-up, ghost, overlap mirror, doppelganger, soft pixels, wipe
    bands, trails of stamps), each rebuilt from Palinopsia's own effects and named for
    what it looks like.
- **Quantum vacuum** : the physics behind Fluctuations (`shaders/isf/Fluctuations.fs`),
  a source written for Palinopsia from the published theory. No code, figure or image of
  any of these works was taken; the virtual pairs and their loops are a picture of the
  theory, not a simulation of it.
  - David Tong, *Quantum Field Theory*, lecture notes for the University of Cambridge
    Part III Mathematical Tripos (Michaelmas Term 2006 and 2007),
    https://www.damtp.cam.ac.uk/user/tong/qft.html. Section 2.3, "The Vacuum": the
    ground state's energy is the sum of every mode's half quantum, infinite at short
    distances unless the integral is cut off at high momentum (the source's `cutoff`).
    Section 2.3.2, "The Casimir Effect": two reflecting plates that hold the field to
    zero, the momentum across them quantized as nπ/d, the energy between them depending
    on d, so the vacuum's fluctuations push on the plates (behind `plates`, `gap` and
    `pull`). Also his Royal Institution lecture "Quantum Fields: The Real Building
    Blocks of the Universe" (2017), the picture of fields, not particles, as what the
    world is made of.
  - H. B. G. Casimir, "On the attraction between two perfectly conducting plates",
    Proceedings of the Koninklijke Nederlandse Akademie van Wetenschappen 51, 793-795
    (1948): the attraction between two parallel conducting plates in the vacuum, per
    unit area π²ħc/(240 d⁴). The `pull` closes the plates as a body pulled slowly
    through a thick medium would close under that force (the gap to the fifth power
    falling evenly): they hover, then snap together.
  - S. K. Lamoreaux, "Demonstration of the Casimir Force in the 0.6 to 6 μm Range",
    Physical Review Letters 78, 5-8 (1997), https://doi.org/10.1103/PhysRevLett.78.5:
    the force measured.
  - W. Heisenberg, "Über den anschaulichen Inhalt der quantentheoretischen Kinematik und
    Mechanik", Zeitschrift für Physik 43, 172-198 (1927),
    https://doi.org/10.1007/BF01397280, and E. H. Kennard, "Zur Quantenmechanik
    einfacher Bewegungstypen", Zeitschrift für Physik 44, 326-352 (1927),
    https://doi.org/10.1007/BF01391200 (the bound σx·σp ≥ ħ/2): the uncertainty
    relation behind the `place ⇄ momentum` control.
  - L. Mandelstam and I. Tamm, "The uncertainty relation between energy and time in
    non-relativistic quantum mechanics", Journal of Physics (USSR) 9, 249-254 (1945):
    the energy-time relation, read in the popular picture of virtual pairs (the more
    energy borrowed, the shorter the loan) behind the pairs' lifetimes.
  - Derek B. Leinweber, "Visualizations of the QCD Vacuum", arXiv:hep-lat/0004025
    (2000), https://arxiv.org/abs/hep-lat/0004025 (University of Adelaide): the lattice
    pictures of the vacuum's action density as lumps that come and go. Idea only, the
    vacuum drawn by where its energy gathers (the foam's brightness is the field's
    energy density); none of its images, animations or color maps were taken.
- **Oklab** : Björn Ottosson, "A perceptual color space for image processing", blog
  post, 23 December 2020 (its matrices updated 25 January 2021),
  https://bottosson.github.io/posts/oklab/. The post's code is in the public domain (also
  offered under the MIT license). Palinopsia's `shaders/isf/lib/oklab.glsl` (the
  `// @oklab` include) and its page twin `colorRamp.ts` are written from the published
  equations (the two matrices and the cube root between them; the sRGB transfer curve
  of IEC 61966-2-1:1999 around them); OKLCH is the same space read as lightness, chroma
  and hue. Behind the "blend in" choice (sRGB / OKLab / OKLCH) of Palette, Tritone,
  Colorize, the Vibe Palette and Solid Color.
- **Melting where it is warm, a lens grid, the codec-error view** : ideas only, from three
  tools studied on 2026-11-29 (no code, asset or name taken; nothing in the app is named
  after them) :
  - NUFTEXT by Mark Do (markdo27; free for non-commercial use, its code unlicensed) : the
    cursor leaves local heat that melts letters, with a rise and hold, a dissolve and
    colored halo bands. Behind Gooey's "melt where it is warm" mode
    (`engine/convNodes.ts`, F_GOO_HEAT / F_GOOEY_HEAT), whose heat field follows the hand
    the way Palinopsia's own Touch node does (`engine/touchInput.ts`).
  - FILTR by Antlii (a paid filter app) : gradient maps blended in Oklab, and a grid of
    lenses. Behind the "blend in" choice above and Glass's LENS GRID pattern
    (`fx/Glass.fs`). Its lens outline is the superellipse, Gabriel Lamé, *Examen des
    différentes méthodes employées pour résoudre les problèmes de géométrie* (Paris, 1818).
  - ASCII Magic (all rights reserved) : a "forensics" view of what recompression throws
    away. Behind Compress's SHOW WHAT IS LOST view (`fx/Compress.fs`). The method is error
    level analysis : Neal Krawetz, "A Picture's Worth... Digital Image Analysis and
    Forensics", Black Hat Briefings USA 2007 (Hacker Factor Solutions),
    https://www.hackerfactor.com/papers/bh-usa-07-krawetz-wp.pdf : a picture saved again
    loses most where it was not yet at that quality, so the difference shows edges,
    texture and edited regions.
- **Specimen** (`engine/SpecimenSource.ts`), the surface sampler, rests on these published
  methods, written for Palinopsia from the papers; no code taken. The links Vincent
  looked at while it was designed (3d-ken-burns, 3d-cinemagraphy, cinegraphr) were read
  for their ideas only: none of their code, weights or data is in Palinopsia.
  - **Histogram-preserving blending** : Eric Heitz and Fabrice Neyret, "High-Performance
    By-Example Noise using a Histogram-Preserving Blending Operator", *Proceedings of the
    ACM on Computer Graphics and Interactive Techniques* 1(2) (HPG 2018),
    https://doi.org/10.1145/3233304. Overlapping patches of a texture blended so they keep
    its contrast: the mean plus the weighted deviations over the root of the summed
    squared weights. Specimen's weave, grains, flow phases and hop crossfades blend this
    way (the variance-preserving part only, not the paper's histogram transform).
  - **Advected textures** : Fabrice Neyret, "Advected Textures", ACM SIGGRAPH /
    Eurographics Symposium on Computer Animation (SCA), 2003, and the game form of it in
    Alex Vlachos, "Water Flow in Portal 2", SIGGRAPH 2010 course *Advances in Real-Time
    Rendering in 3D Graphics and Games*. A texture moved along a still velocity field by
    two layers half a period apart, each starting again while it is faded out, so it
    flows forever without stretching away: Specimen's FLOW and LOOP.
  - **Eulerian motion fields** : Aleksander Holynski, Brian Curless, Steven M. Seitz and
    Richard Szeliski, "Animating Pictures with Eulerian Motion Fields", IEEE/CVF
    Conference on Computer Vision and Pattern Recognition (CVPR), 2021. A still picture
    made to flow by one velocity field that does not change in time. Specimen takes the
    idea only (its field comes from the picture's grain and shading, the eddies and the
    arrows drawn, not from the paper's learned model).
  - **Curl-noise** : Robert Bridson, Jim Hourihan and Marcus Nordenstam, "Curl-Noise for
    Procedural Fluid Flow", ACM Transactions on Graphics 26(3), article 46 (SIGGRAPH
    2007), https://doi.org/10.1145/1276377.1276435. A swirling velocity field without
    sources or sinks, the perpendicular of a noise's gradient: Specimen's SWIRL.
  - **Structure tensor** : Josef Bigün and Gösta H. Granlund, "Optimal Orientation
    Detection of Linear Symmetry", First International Conference on Computer Vision
    (ICCV), London, 1987, and Michael Kass and Andrew Witkin, "Analyzing Oriented
    Patterns", *Computer Vision, Graphics, and Image Processing* 37(3), 1987. The
    smoothed outer product of the picture's gradient gives the direction its fibres,
    scratches and cracks run and how clearly: Specimen's flow ALONG THE GRAIN.
- **Painting directly on film** (Painted Frames, `src/renderer/src/shaders/isf/fx/PaintedFrames.fs`) :
  the hand-painted films of Stan Brakhage, as described by Fred Camper, "Acts of Seeing"
  (2003), https://www.fredcamper.com/Brakhage/FC.html, and "Scenes From the Afterlife",
  *Chicago Reader*, 2003, https://www.fredcamper.com/Film/Brakhage3.html (each painted
  frame printed several times, sharp paintings over blurred ones); Camper's notes on
  *Dog Star Man*, https://www.fredcamper.com/Film/Brakhage7.html (hand color and scratches
  frame by frame as closed-eye vision, rolls superimposed in printing, long black leader
  pauses); and the filmmaker's own notes in the Canyon Cinema catalogue for *Mothlight*
  (1963, matter pressed onto clear tape, https://canyoncinema.com/catalog/film/?i=401)
  and *Stellar* (1993, painted and step-printed, https://canyoncinema.com/catalog/film/?i=474).
  The effect is written for Palinopsia from these descriptions: a new painting on every
  drawing, dried rims, black leader, pressed leaves, step printing, rests. No code or
  footage taken, and the name stays out of the app.
- **Thick paint on film** (Thick Paint, `src/renderer/src/shaders/isf/ThickPaint.fs`) :
  Stan Brakhage's later painted films, from the filmmaker's own notes in the Canyon Cinema
  catalogue : *The Dante Quartet* (1987, painted on IMAX, Scope 70 mm and 35 mm film and
  rephotographed, https://canyoncinema.com/catalog/film/?i=335), *Stellar* (1993, painted,
  step-printed, frames rephotographed under a microscope, dark blue galaxy forms,
  https://canyoncinema.com/catalog/film/?i=474) and *Lovesong* (2001, light shone through
  the painted frames combined with light bounced off their surface, outlined body glyphs,
  https://canyoncinema.com/catalog/film/?i=3585); Fred Camper, "Scenes From the Afterlife",
  *Chicago Reader*, 2003, https://www.fredcamper.com/Film/Brakhage3.html (sharp paintings
  printed over blurred ones). Written for Palinopsia from these descriptions: the light
  through or off the paint, the old painting under the new, the glyphs, the microscope, the
  squeezed and large formats. No code or footage taken, and the name stays out of the app.
- **Marks made with a fingernail** (Fingernail, `src/renderer/src/shaders/isf/Fingernail.fs`) :
  Stan Brakhage's *Chinese Series* (2003, 35 mm, black and white), per the filmmaker's own
  note in the Canyon Cinema catalogue : the emulsion softened with spit and scratched with
  bare fingernails (https://canyoncinema.com/catalog/film/?i=3812), and Fred Camper's stills
  page, https://www.fredcamper.com/Film/BrakhageS.html (marks on black 35 mm, each frame
  first printed twice, then once). Written for Palinopsia from these descriptions: the clear
  core, ridge and spit smear of each mark, printed once or twice, the strip worked again.
  The clear-film and color-stock modes are Palinopsia's own. No code or footage taken, and the
  name stays out of the app.
- **Words scratched into the film** (Scratched Words, `src/renderer/src/engine/ScratchWordsSource.ts`) :
  Stan Brakhage's *Untitled (For Marilyn)* (1992, 16 mm, color, silent), per the Canyon
  Cinema catalogue : a hand-painted film interwoven with scratched words
  (https://canyoncinema.com/catalog/film/?i=491). Written for Palinopsia from that
  description: the words scratched again on every drawing, the depth through the stock's
  layers, the grounds. The ways the words come (a line, a word, letter by letter, scattered)
  are Palinopsia's own. No code or footage taken, and the name stays out of the app.
- **Dots of light that swell and shrink** (Light Dots, `src/renderer/src/shaders/isf/LightDots.fs`) :
  Stan Brakhage's *Arabics* series (1980-82, 16 mm, color, silent); Fred Camper, "Notes on
  Brakhage's Arabics" (program notes for the L.A. Filmforum, 1997),
  https://fredcamper.com/Film/Brakhage.html (tiny dots that expand to fill space, then
  shrink), and the filmmaker's note in the Canyon Cinema catalogue (the Arabics projected at
  24 or 18 frames a second), https://canyoncinema.com/catalog/film/?i=295. Written for
  Palinopsia from these descriptions: the swelling dots and the two projection speeds. The
  gathering toward the edges, the lens look (rim, colored edge, blades, cat's eye, onion
  rings) and the picture's lights are Palinopsia's own. No code or footage taken, and the
  name stays out of the app.
- **The research behind the instrument**: every paper, book, thesis and talk Palinopsia
  draws on is listed, with what it shaped, in [docs/bibliography.md](docs/bibliography.md).
  That includes the theses of Corbeil-Perron, Boucher and Basanta, whose ideas the
  audiovisual-relations layer builds on.

---

## 7. License texts

| file | for |
|---|---|
| [LICENSE](LICENSE) | Palinopsia (GPL-3.0); also FFmpeg's GPL-3.0 builds |
| [`licenses/Apache-2.0.txt`](licenses/Apache-2.0.txt) | the Apache-2.0 entries (MediaPipe, MMPose / RTMO, Transformers.js, Depth Anything V2 Small, the NCA notebook, Permanent Marker, Special Elite) |
| [`licenses/OFL-1.1.txt`](licenses/OFL-1.1.txt) | the OFL fonts |
| [`licenses/LGPL-2.1.txt`](licenses/LGPL-2.1.txt) | FFmpeg's dxvenc |
| [`licenses/Spout2-License.txt`](licenses/Spout2-License.txt) | Spout2 |
| [`licenses/Syphon-Framework-License.txt`](licenses/Syphon-Framework-License.txt) | Syphon |
| [`licenses/fonts.txt`](licenses/fonts.txt) | each font's copyright line and license |
| [`licenses/npm-dependencies.txt`](licenses/npm-dependencies.txt) | each npm package's license file (generated) |
| `native/link/sdk/link/LICENSE.md`, `native/link/sdk/asio/LICENSE_1_0.txt` | Ableton Link (GPL-2.0-or-later), asio (Boost) |
| [`licenses/QCBOR-License.txt`](licenses/QCBOR-License.txt) | QCBOR (BSD 3-Clause) |
| `native/dataflou/sdk/*/LICENSE`, `native/dataflou/sdk/asio/asio/LICENSE_1_0.txt` | dataflou, ETL, cJSON (MIT), QCBOR (BSD 3-Clause), mdns (Unlicense), asio (Boost) |
| `resources/*/LICENSE`, `resources/*/licenses/` | the license files shipped with each runtime and model |
| Part 1 above | the MIT and ISC texts |
