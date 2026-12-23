/**
 * Compositor.ts : WebGL2 4-layer ISF compositor
 * ----------------------------------------------------------------------------
 * The heart of the visual instrument. Per-frame signal chain (brief §4):
 *
 *   SOURCE A ─ rackA ─┐                       ┌── loop rack ◄── last frame
 *                     ├─ MIX ─ layer rack ─ PERSIST(feedback) ─┐
 *   SOURCE B ─ rackB ─┘                                        ├─ blend stack
 *                                            (×4 layers) ──────┘      │
 *                                                        master rack ─┴─ present
 *
 * - Every source/FX is an ISF shader. The runtime insists on binding
 *   framebuffer `null` for its final pass, so all ISF draws go through one
 *   proxied GL context whose null-binds redirect into the current target FBO.
 * - FX racks ping-pong through two shared chain buffers; each layer's final
 *   frame lands in its OWN ping-pong pair (so the shared buffers are free for
 *   the next layer), which doubles as the feedback source.
 * - PERSIST = mix(fresh, previous, amount): decay-register trails (never
 *   additive bloom : brief §1), capped below infinite persistence. The Loop
 *   rack runs on `previous` first (effects that compound on every pass), and
 *   the Loop blend can swap the mix for add, lighten, XOR, a key...
 * - Hot-swap principle (brief §1): loading/swapping shaders preserves the
 *   ping-pong buffers : trails survive the swap, never a reset to black.
 * - VAO discipline: the ISF runtime owns the default VAO (WebGL1-style
 *   attribute state); our mix/persist/blend/copy passes bind a private
 *   fullscreen-triangle VAO and release it.
 *
 * Target: RTX 4070 / WebGL2. 1080p–4K @ 60 is comfortable.
 */

import { WARP_FS, WARP_VS, computeWarpVerts } from './warpQuad';
import type { CollageSoundSet } from '../audio/collageVoice';
import { Renderer as ISFRenderer } from 'interactive-shader-format';
import { handle, installTextureBridge } from './isfTextureBridge';
import { setTempoBpm } from './tempoSignal';
import { audioBus } from './audioIn';
import { makeConvNode, isNativeNode, warmNodeGL, type ConvNode, type NodeContext } from './convNodes';
import { dropKeptStores } from './fieldStore';
import { touchBus } from './touchInput';
import { TextSource } from './TextSource';
import { ParametricSource, warmParametric } from './ParametricSource';
import { NATIVE_GENERATOR_IDS, nativeGeneratorFactory, nativeWarmer, syncNativeSlot, disposeNativeSlot, nativePending, nativeShowing, prepareNative, preparedShowing, hasPrepared, sweepPrepared, type NativeSlot, type NativeGenerator, type SideObject } from './nativeGenerators';
import { SilhouetteSource } from './SilhouetteSource';
import { CollageSource, warmCollageGL } from './CollageSource';
import { DepthShadow } from './depthShadow';
import { OutputShape, warpHomography, type ShapeExtra } from './outputShape';
import { Cameraless } from './cameraless';
import { FilmDamage, NO_WEAVE, type FilmWeave } from './filmDamage';
import { StrobeLimiter } from './strobeLimit';
import { PbrLib } from './pbrTextures';
import type { SidechainRef } from '@shared/types';
import { VideoSource } from './VideoSource';
import { glGeneration } from './glGeneration';
import { AudioSource } from './AudioSource';
import { AssembleSource, type AssembleSoundInfo } from './AssembleSource';
import { CaptureSource } from './CaptureSource';
import { PersonMask } from './personMask';
import { HiveSource } from './HiveSource';
import { videoPlayheads, videoKey } from './videoState';
import type { SourceSlot } from '@shared/types';
import type { AssembleClip } from '@shared/assemble';
import type { CompositionState, FxInstance, FxScope } from '@shared/types';

installTextureBridge();

import type { BlendMode, FxBlendArea, LayerMask } from '@shared/types';
import { baValue, fxUnitDesc } from '../fxUnit';
import { sharedProgram } from './sharedProgram';
import type { DomeConfig, DomeModField } from '@shared/dome';
import { DOME_MOD_RANGE, defaultSourceFit, isDomeFill } from '@shared/dome';
import { DomeStage, type DomeGrain } from './dome';
import { domeFill, setDomeFill, setDomeGrain } from './domeSignal';
import { OutXformStage, outXformActive } from './outXform';
import { TransitionStage } from './transition';
import { FX_GLIDE, glideFxUnit, type FxGlideState } from './fxGlide';
import type { Transition } from '@shared/transition';
import type { OutXform, OutXformField } from '@shared/outXform';
import { OUT_IDENTITY, OUTX_MOD_RANGE } from '@shared/outXform';
import { makeGlider, glideStep, type Glider } from '@shared/glide';
import { FrameCapture, captureSize, warmCaptureFormats, type CaptureFormat, type CapturedFrame } from './frameCapture';
import { warmLoopDelay } from './loopDelay';
import { warmAudioSource } from './AudioSource';
import { warmTextSource } from './TextSource';
import { warmStrataPlace } from './StrataSource';
import { IsfLoader } from './isfAsync';
import { pumpLinks } from './linkGate';
import { collectEngines, enginesReady, type EngineGL } from './organicGL';
import { HARMONY_GLSL, MEANS_FS, abSwatches, abSwatchWanted } from './abHarmony';
import { GridReadback } from './gridReadback';
import { BLEND_MODES, LOOP_BLENDS } from '@shared/types';
import type { CxSource } from '@shared/complexOut';
import { LOOP_DELAY_MAX_MS, LoopDelayRing } from './loopDelay';
import { drawUndrawn, trackDraws } from './drawWarm';
export type { BlendMode };

// Each layer's Import Audio file and where it was, as the last frame left it :
// an engine rebuilt starts the same file there (the visual source jumped back to
// its top while the Audio Layer resumed).
const audioWasAt = new Map<string, { url: string; time: number }>();

// Each layer's film outlives an engine rebuild (the composition's size, the
// render scale, the dome's square) : the old engine parks its VideoSource here
// and the new one takes it back for the same clip, so the film plays on, never
// reloaded nor sought (it used to start again from its top, blank while it
// loaded). One built before a GPU reset holds dead textures : the new engine
// starts a fresh one where it was. One nobody takes back is let go.
const parkedVideos = new Map<string, { url: string; src: VideoSource; timer: number }>();
const PARK_MS = 5000;
function parkVideo(key: string, url: string, src: VideoSource): void {
  const old = parkedVideos.get(key);
  if (old) {
    window.clearTimeout(old.timer);
    try { old.src.dispose(); } catch { /* already gone */ }
  }
  const timer = window.setTimeout(() => {
    if (parkedVideos.get(key)?.src !== src) return;
    parkedVideos.delete(key);
    try { src.dispose(); } catch (e) { console.warn('[video] dispose failed:', e); }
  }, PARK_MS);
  parkedVideos.set(key, { url, src, timer });
}
/** The parked film of this slot, if it plays this clip (else it is let go). */
function takeParkedVideo(key: string, url: string): VideoSource | null {
  const p = parkedVideos.get(key);
  if (!p) return null;
  parkedVideos.delete(key);
  window.clearTimeout(p.timer);
  if (p.url === url) return p.src;
  try { p.src.dispose(); } catch { /* already gone */ }
  return null;
}

const QUAD_VS = `#version 300 es
in vec2 p; out vec2 uv;
void main(){ uv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }`;

// The per-pixel blend modes (indices match modeIndex below) : shared by the layer
// stack pass and the A/B source-mix pass. 'wrap' is the digital-native one. Weave,
// lumakey and consume (15-17) read neighboring texels or a state field, so each
// pass implements them in its own main().
const BLEND_GLSL = `
vec3 blendMode(int mode, vec3 b, vec3 t){
  if(mode==0) return t;                                     // normal
  if(mode==1) return min(b+t, 1.0);                         // add
  if(mode==2) return max(b-t, 0.0);                         // subtract
  if(mode==3) return b*t;                                   // multiply
  if(mode==4) return 1.0-(1.0-b)*(1.0-t);                   // screen
  if(mode==5) return mix(2.0*b*t, 1.0-2.0*(1.0-b)*(1.0-t), step(0.5,b)); // overlay
  if(mode==6) return (1.0-2.0*t)*b*b + 2.0*t*b;             // soft light (the smooth quadratic form)
  if(mode==7) return mix(2.0*b*t, 1.0-2.0*(1.0-b)*(1.0-t), step(0.5,t)); // hard light
  if(mode==8) return min(b, t);                             // darken
  if(mode==9) return max(b, t);                             // lighten
  if(mode==10) return abs(b-t);                             // difference
  if(mode==11) return b+t-2.0*b*t;                          // exclusion
  if(mode==12) return clamp(b/max(1.0-t, 1e-4), 0.0, 1.0);  // color dodge
  if(mode==13) return 1.0-clamp((1.0-b)/max(t, 1e-4), 0.0, 1.0); // color burn
  // wrap : the sum rolls over past 1, like an 8-bit overflow. A sum of exactly 1
  // stays 1 (fract turned white over black into black); 2 stays 1 too.
  if(mode==14){ vec3 x = b+t; return x - max(floor(x - 1e-5), 0.0); }
  // lighter color : the WHOLE pixel of whichever
  // side is brighter wins, so hues never mix channel by channel like lighten.
  if(mode==18) return dot(t, vec3(0.299,0.587,0.114)) > dot(b, vec3(0.299,0.587,0.114)) ? t : b;
  // 50 add : its crossfade lives in each pass's main() (it uses the opacity / the
  // mix itself); a plain add where a pass has no amount.
  if(mode==19) return min(b+t, 1.0);
  return t;                                                 // fallback (15-17 live in main())
}`;

// Pairwise blend of two textures with opacity on the top layer.
const BLEND_FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D base;   // accumulator below
uniform sampler2D top;    // layer above
uniform sampler2D uState; // this layer's Consume field (mode 17; unused otherwise)
uniform int mode;
uniform float opacity;
// Per-layer spatial mask (0 none · 1 luma · 2 gradient · 3 shape).
uniform int mMode, mInvert;
uniform float mSoft, mLumaLo, mLumaHi, mAngle, mPos, mCx, mCy, mSize, mAspect, mRound;
${BLEND_GLSL}
float maskValue(vec2 p, vec3 topRgb){
  if (mMode == 0) return 1.0;
  float s = max(mSoft, 0.001);
  float m = 1.0;
  if (mMode == 1) {
    float l = dot(topRgb, vec3(0.299, 0.587, 0.114));
    m = smoothstep(mLumaLo - s, mLumaLo + s, l) * (1.0 - smoothstep(mLumaHi - s, mLumaHi + s, l));
  } else if (mMode == 2) {
    vec2 d = vec2(cos(mAngle), sin(mAngle));
    float t = dot(p - 0.5, d) + 0.5;              // 0..1 across the axis
    m = smoothstep(mPos - s, mPos + s, t);
  } else if (mMode == 3) {
    vec2 q = (p - vec2(mCx, mCy)) / vec2(max(mSize * mAspect, 1e-3), max(mSize, 1e-3));
    float dist = mix(max(abs(q.x), abs(q.y)), length(q), mRound); // box ↔ ellipse
    m = 1.0 - smoothstep(1.0 - s, 1.0 + s, dist);
  }
  if (mInvert == 1) m = 1.0 - m;
  return clamp(m, 0.0, 1.0);
}
void main(){
  vec4 B = texture(base, uv);
  vec4 T = texture(top, uv);
  vec3 lw = vec3(0.299, 0.587, 0.114);
  vec3 c;
  if (mode == 15) {
    // WEAVE : the layer's luminance displaces the stack below vertically, the
    // stack's displaces the layer horizontally, and the two interleave.
    float lb = dot(B.rgb, lw), lt = dot(T.rgb, lw);
    vec2 ub = uv + vec2(0.0, (lt - 0.5) * 0.12);
    vec2 ut = uv + vec2((lb - 0.5) * 0.12, 0.0);
    c = mix(texture(base, ub).rgb, texture(top, ut).rgb, 0.5);
  } else if (mode == 16) {
    // LUMAKEY : the layer shows where it is bright; its near-black background
    // keys out to the stack below (soft knee).
    c = mix(B.rgb, T.rgb, smoothstep(0.04, 0.2, dot(T.rgb, lw)));
  } else if (mode == 17) {
    // CONSUME : the layer and the stack below fight over the frame through a
    // competition field (advanced before this pass); they embrace at the front.
    float phi = texture(uState, uv).r;
    vec3 front = mix(B.rgb, T.rgb, smoothstep(0.35, 0.65, phi));
    c = mix(front, (B.rgb + T.rgb) * 0.5, (1.0 - abs(phi - 0.5) * 2.0) * 0.4);
  } else {
    c = blendMode(mode, B.rgb, T.rgb);
  }
  float a = T.a * opacity * maskValue(uv, T.rgb);
  if (mode == 19) {
    // 50 ADD : an additive crossfade. 0 the stack alone, 0.5 the layer added on
    // top of it at full, 1 the layer alone (the stack faded out under it).
    o = vec4(min(B.rgb * min(1.0, 2.0 - 2.0 * a) + T.rgb * min(1.0, 2.0 * a), 1.0), max(B.a, a));
    return;
  }
  o = vec4(mix(B.rgb, c, a), max(B.a, a));
}`;

// An effect unit's blend and area (fxUnit.ts) : what came in (dry) and the
// effect's result (wet) combined in one of the layers' blend modes, inside an
// area, by its dry/wet. Runs only for a unit set off normal / whole frame : the
// default unit never reaches it (no pass, no read). One program for every unit
// (linked and drawn once at the engine's start). Where the area is 0 it gives
// the dry back untouched; inside, normal lays the wet over (its alpha) like the
// dry/wet does, the other modes combine the two.
const FXMIX_FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D dry;
uniform sampler2D wet;
uniform sampler2D side;   // area 4 : the layer whose brightness says where
uniform sampler2D uState; // this unit's Consume field (mode 17; unused otherwise)
uniform int mode;         // BLEND_GLSL index (15-17 and 19 : main(), as in BLEND_FS)
uniform int area;         // 0 whole · 1 circle · 2 gradient · 3 its input's brightness · 4 a layer's
uniform bool inv;
uniform float k;          // the dry/wet
uniform vec4 aP;          // circle : x y r · gradient : dir.xy pos span · brightness : from to
uniform float soft;
uniform float aspect;     // width / height
${BLEND_GLSL}
// a brightness window [lo, hi] softened by s (an end at 0 or 1 stays open)
float band(float l, float lo, float hi, float s){
  float w = 0.5 * s + 1e-4;
  float a = lo <= 0.0 ? 1.0 : smoothstep(lo - w, lo + w, l);
  float b = hi >= 1.0 ? 1.0 : 1.0 - smoothstep(hi - w, hi + w, l);
  return a * b;
}
float areaOf(vec3 dryRgb){
  float m = 1.0;
  if (area == 1) {
    float dist = length((uv - aP.xy) * vec2(aspect, 1.0));
    float aa = fwidth(dist) + 1e-5;
    m = 1.0 - smoothstep(aP.z * (1.0 - soft) - aa, aP.z + aa, dist);
  } else if (area == 2) {
    float t = dot((uv - 0.5) * vec2(aspect, 1.0), aP.xy) / aP.w + 0.5;
    float w = 0.5 * soft;
    float aa = fwidth(t) + 1e-5;
    m = smoothstep(aP.z - w - aa, aP.z + w + aa, t);
  } else if (area == 3) {
    m = band(dot(dryRgb, vec3(0.299, 0.587, 0.114)), aP.x, aP.y, soft);
  } else if (area == 4) {
    vec4 S = texture(side, uv);
    m = band(dot(clamp(S.rgb, 0.0, 1.0), vec3(0.299, 0.587, 0.114)) * clamp(S.a, 0.0, 1.0), aP.x, aP.y, soft);
  }
  return inv ? 1.0 - m : m;
}
void main(){
  vec4 D = texture(dry, uv);
  vec4 W = texture(wet, uv);
  float m = k * areaOf(D.rgb);
  vec3 lw = vec3(0.299, 0.587, 0.114);
  vec3 c;
  // the layers' four blends that are more than a formula (BLEND_FS) : the dry
  // stands for the stack below, the effect for the layer
  if (mode == 15) {
    // weave : each one's brightness pushes the other, and the two interleave
    vec2 ud = uv + vec2(0.0, (dot(W.rgb, lw) - 0.5) * 0.12);
    vec2 uw = uv + vec2((dot(D.rgb, lw) - 0.5) * 0.12, 0.0);
    c = mix(texture(dry, ud).rgb, texture(wet, uw).rgb, 0.5);
  } else if (mode == 16) {
    // luma key : the effect shows where it is bright
    c = mix(D.rgb, W.rgb, smoothstep(0.04, 0.2, dot(W.rgb, lw)));
  } else if (mode == 17) {
    // consume : the effect and the picture fight over the frame (the unit's
    // own field, stepped before this pass); they embrace at the front
    float phi = texture(uState, uv).r;
    vec3 front = mix(D.rgb, W.rgb, smoothstep(0.35, 0.65, phi));
    c = mix(front, (D.rgb + W.rgb) * 0.5, (1.0 - abs(phi - 0.5) * 2.0) * 0.4);
  } else {
    c = blendMode(mode, D.rgb, W.rgb);
  }
  if (mode == 19) {
    // 50 add : an additive crossfade by the dry/wet inside the area. Half way
    // the effect is added on the picture at full; all the way, the effect alone.
    float a = W.a * m;
    vec4 r = vec4(min(D.rgb * min(1.0, 2.0 - 2.0 * a) + W.rgb * min(1.0, 2.0 * a), 1.0), max(D.a, a));
    o = all(equal(r, r)) ? r : D;
    return;
  }
  // normal takes the effect's alpha too (an effect that cuts, cuts inside its
  // area); a blend mode lays the effect ON the picture, like a layer : it adds
  // its coverage, never cuts (a Silhouette on screen left a black hole)
  vec4 r = vec4(mix(D.rgb, c, W.a * m), mode == 0 ? mix(D.a, W.a, m) : max(D.a, W.a * m));
  o = all(equal(r, r)) ? r : D; // (a NaN from the effect : what came in)
}`;

// Feedback persist: fresh frame smeared with the layer's previous frame.
// mix() (not add) keeps trails in the decay register : they always converge
// back to the fresh image instead of blooming toward white (brief §1).
// The Loop blends (LOOP_BLENDS) : out = mix(new, combine(new, loop), amount).
// Every mode but mix is clamped to 0..1 (an add loop would otherwise climb the
// half-float buffer for ever). Difference and XOR are a negative feedback : on a
// still picture they flip between the picture and black on every frame (a
// strobe), so they settle over two frames instead : they pattern where things
// move and turn, and stay calm where nothing does.
const PERSIST_FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D src;    // this frame's processed layer output
uniform sampler2D prev;   // the returning picture : the last frame, through the Loop rack
uniform float amount;     // 0 = plain copy, →1 = long trails
uniform int mode;         // LOOP_BLENDS index
uniform bool room;        // the Loop rack ran : what it left empty is the dark room
void main(){
  vec4 s = texture(src, uv), q = texture(prev, uv);
  // A camera at its monitor : where the new frame is there, a part of the loop
  // its effects left empty (a Transform zoomed out) is the dark room around the
  // screen, not a hole in the layer. Without it a shrinking loop leaked the
  // empty border inward on every pass and the whole layer went transparent.
  if (room) q.a = max(q.a, s.a);
  vec4 p;
  if (mode == 0) p = mix(s, q, amount);
  else {
    vec3 a = clamp(s.rgb, 0.0, 1.0), b = clamp(q.rgb, 0.0, 1.0), c;
    float k = amount;
    if (mode == 1) c = a + b;
    else if (mode == 2) c = 1.0 - (1.0 - a) * (1.0 - b);
    else if (mode == 3) c = max(a, b);
    else if (mode == 4) c = min(a, b);
    else if (mode == 5) c = a * b;
    else if (mode == 6) c = abs(a - b);
    else if (mode == 7) c = vec3(ivec3(a * 255.0 + 0.5) ^ ivec3(b * 255.0 + 0.5)) / 255.0;
    else {
      // key : the loop shows through the new picture's dark and transparent parts
      c = b;
      k = amount * (1.0 - s.a * smoothstep(0.06, 0.24, dot(a, vec3(0.299, 0.587, 0.114))));
    }
    vec3 r = mix(a, c, k);
    if (mode == 6 || mode == 7) r = mix(r, b, 0.5);
    p = vec4(clamp(r, 0.0, 1.0), mix(s.a, max(s.a, q.a), amount));
  }
  // NaN/Inf guard: a single bad frame from any source would otherwise lock the
  // feedback buffer forever (NaN self-perpetuates through prev, and feedback
  // survives shader swaps). Fall back to the live source when the trail is bad.
  // (and when the source is the bad one too, a Loop source reading this layer back : black)
  o = all(equal(p, p)) ? p : (all(equal(s, s)) ? s : vec4(0.0));
}`;

// A/B source mix: out = mix(A, blendMode(A,B), x) : 'normal' degenerates to
// the plain crossfade; every other mode makes the mixer a two-source
// combinator with x as its depth.
const MIX_FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D a;
uniform sampler2D b;
uniform sampler2D uState; // Consume/Reagent competition field (mode 17; unused otherwise)
uniform int mode;
uniform float x;          // what the mode makes of it : the crossfade, the blend's depth, weave's depth, the key, the hunger
uniform float harm;       // A/B harmony : -1 B matched to A's hue · 0 untouched · 1 B on A's complement (abHarmony.ts)
uniform sampler2D uMeans; // the sources' colors (MEANS_FS) : texel 0 A, texel 1 B, texel 2 the way B turns
${BLEND_GLSL}
${HARMONY_GLSL}
void main(){
  vec4 A = texture(a, uv);
  vec4 B = texture(b, uv);
  vec3 mA = texelFetch(uMeans, ivec2(0, 0), 0).rgb;
  vec3 mB = texelFetch(uMeans, ivec2(1, 0), 0).rgb;
  float side = texelFetch(uMeans, ivec2(2, 0), 0).r * 2.0 - 1.0; // the way B turns, kept near the antipode
  B.rgb = harmonize(B.rgb, mA, mB, harm, side);
  if(mode==15){
    // WEAVE (a luminance-displacement weave): each source's luminance displaces the
    // OTHER's sampling, then they interleave : a woven two-source warp.
    // x scales the displacement depth.
    vec3 lw = vec3(0.299,0.587,0.114);
    float la = dot(A.rgb, lw);
    float lb = dot(B.rgb, lw);
    float d = 0.06 * x;
    vec3 aw = texture(a, uv + vec2(0.0, (lb-0.5)*2.0*d)).rgb;
    vec3 bw = harmonize(texture(b, uv + vec2((la-0.5)*2.0*d, 0.0)).rgb, mA, mB, harm, side);
    o = vec4(mix(aw, bw, 0.5), max(A.a, B.a));
    return;
  }
  if(mode==16){
    // LUMAKEY (a luma keyer): A shows where it's bright, B fills A's
    // dark areas (composite A over B, keying out A's near-black background).
    // x is the key threshold, with a soft knee.
    float la = dot(A.rgb, vec3(0.299,0.587,0.114));
    float k = smoothstep(x - 0.08, x + 0.08, la);
    o = vec4(mix(B.rgb, A.rgb, k), max(A.a, B.a));
    return;
  }
  if(mode==17){
    // CONSUME / REAGENT : a competition field phi (updated in a prior pass) migrates
    // between A and B — bright A eats toward A, bright B toward B, the boundary
    // diffusing. Near the contested front the two EMBRACE (average). Stateful.
    float phi = texture(uState, uv).r;
    float k = smoothstep(0.35, 0.65, phi);
    vec3 front = mix(B.rgb, A.rgb, k);
    float edge = 1.0 - abs(phi - 0.5) * 2.0;         // 1 at the migrating boundary
    vec3 embrace = (A.rgb + B.rgb) * 0.5;
    o = vec4(mix(front, embrace, edge * 0.4), max(A.a, B.a));
    return;
  }
  if(mode==19){
    // 50 ADD : A alone at 0, A plus B at 0.5, B alone at 1.
    o = vec4(min(A.rgb * min(1.0, 2.0 - 2.0 * x) + B.rgb * min(1.0, 2.0 * x), 1.0), max(A.a, B.a * min(1.0, 2.0 * x)));
    return;
  }
  vec3 c = blendMode(mode, A.rgb, B.rgb);
  o = vec4(mix(A.rgb, c, x), max(A.a, B.a * x));
}`;

// Consume/Reagent state update : evolve the competition field phi one step. Bright A
// pushes phi → 1, bright B → 0 (each source EATS toward itself, brightness-weighted);
// a Laplacian diffuses the boundary so the front migrates and stays organic; a weak
// pull to neutral keeps it alive. NaN-guarded (the field ping-pongs across frames).
const REAGENT_FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D a, b, uState;
uniform vec2 uTexel;
uniform float uRate;    // = sourceMix : how hard the sources eat
const vec3 LUM = vec3(0.299, 0.587, 0.114);
void main(){
  float phi = texture(uState, uv).r;
  if(!(phi == phi)) phi = 0.5;                       // NaN guard
  float lap = (texture(uState, uv + vec2(uTexel.x, 0.0)).r
             + texture(uState, uv - vec2(uTexel.x, 0.0)).r
             + texture(uState, uv + vec2(0.0, uTexel.y)).r
             + texture(uState, uv - vec2(0.0, uTexel.y)).r) * 0.25 - phi;
  phi += lap * 0.28;                                 // diffusion : boundary migrates
  float la = dot(texture(a, uv).rgb, LUM);
  float lb = dot(texture(b, uv).rgb, LUM);
  phi += (la * la - lb * lb) * (0.05 + uRate * 0.25); // reaction : brighter side eats
  phi += (0.5 - phi) * 0.012;                        // weak restoring : front stays alive
  o = vec4(clamp(phi, 0.0, 1.0), 0.0, 0.0, 1.0);
}`;

// Present / copy pass.
const COPY_FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D tex;
void main(){ o = texture(tex, uv); }`;

// The master over black : the layers sit on an opaque black ground, so the
// composite is opaque until an effect on the Master FX cuts its alpha. The preview
// canvas shows that alpha over the black page, while every output drops it (the
// projector, NDI, Spout / Syphon, the recording and the dome all read rgb) : the
// finished master is flattened so they all get what the preview shows. An opaque
// pixel passes untouched (bit for bit).
const FLATTEN_FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D tex;
void main(){
  vec4 c = texture(tex, uv);
  o = c.a >= 1.0 ? vec4(c.rgb, 1.0) : vec4(clamp(c.rgb, 0.0, 1.0) * max(c.a, 0.0), 1.0);
}`;

// The Background's GROUP mode : the four layers composited on their own (from
// transparent, so `grp` is premultiplied by their coverage) sit over the
// Background, which shows through where they are transparent or dark : the
// group covers it in proportion to its brightest channel (a saturated red covers
// as much as a white; a black lets it all through).
const GROUP_FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D bg;
uniform sampler2D grp;
void main(){
  vec3 b = texture(bg, uv).rgb;
  vec3 g = texture(grp, uv).rgb;
  float k = clamp(max(g.r, max(g.g, g.b)), 0.0, 1.0);
  o = vec4(clamp(g + b * (1.0 - k), 0.0, 1.0), 1.0);
}`;

// Projection warp : engine/warpQuad.ts (shared with the projector window).

// Source framing : the whole picture fitted into the layer (stretch / cover /
// contain), zoomed about the centre and panned; the crop then CUTS its edges away
// where they are (it used to stretch what was left over the layer), and feather
// softens whatever edge remains, in output pixels. Outside → transparent, so a
// zoom-out shows the layers below. Straight alpha, like every source.
//
// People (personMask.ts) : a mask of the people in the picture, R8, top-down, in
// the picture's own coordinates. cut out keeps them, remove takes them away,
// matte draws them white on black, blur softens what is around them (nine taps on
// the picture's mip chain : no extra pass).
const XFORM_FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D tex;
uniform sampler2D maskTex;
uniform float zoom;    // scale about centre (1 = none)
uniform vec2 pan;      // -1..1 shift
uniform vec4 crop;     // L, R, T, B  (0..~0.9) : cut away
uniform float flipY;   // 1 : the texture's first row is the TOP (NDI frames)
uniform vec2 mirror;   // 1 : the picture turned over on that axis (x : a mirror, y : upside down)
uniform int fit;       // 0 stretch, 1 cover, 2 contain
uniform float aspectK; // picture aspect / layer aspect (0 : unknown, stretch)
uniform float featherPx; // edge softness in output pixels (0 : a crisp, anti-aliased edge)
uniform int person;    // 0 off, 1 cut out, 2 blur around, 3 remove, 4 matte
uniform float pThresh, pSoft, pBlur;
uniform vec2 texel;    // 1 / picture size

vec3 blurAt(vec2 st) {
  float lod = pBlur * 6.0;
  vec2 r = texel * exp2(lod) * 1.5;
  vec3 acc = textureLod(tex, st, lod).rgb * 0.25;
  acc += (textureLod(tex, st + vec2(r.x, 0.0), lod).rgb + textureLod(tex, st - vec2(r.x, 0.0), lod).rgb
        + textureLod(tex, st + vec2(0.0, r.y), lod).rgb + textureLod(tex, st - vec2(0.0, r.y), lod).rgb) * 0.125;
  acc += (textureLod(tex, st + r, lod).rgb + textureLod(tex, st - r, lod).rgb
        + textureLod(tex, st + vec2(r.x, -r.y), lod).rgb + textureLod(tex, st + vec2(-r.x, r.y), lod).rgb) * 0.0625;
  return acc;
}

void main(){
  // The whole picture fitted into the layer : q in picture units.
  vec2 q = uv;
  if (fit != 0 && aspectK > 0.0) {
    bool wider = aspectK > 1.0;
    // cover + wider picture : its sides cut; contain + narrower : bars at the sides.
    if ((fit == 1) == wider) q.x = 0.5 + (uv.x - 0.5) / aspectK;
    else q.y = 0.5 + (uv.y - 0.5) * aspectK;
  }
  // zoom + pan about centre
  vec2 p = (q - 0.5) / max(zoom, 0.0001) + 0.5 - pan;
  // What the crop keeps : the picture's own rectangle, its edges cut in place.
  vec2 lo = vec2(crop.x, crop.w), hi = vec2(1.0 - crop.y, 1.0 - crop.z);
  vec2 inside = min(p - lo, hi - p);
  // ... measured in output pixels (p is affine in uv : constant derivatives).
  vec2 perPx = vec2(length(vec2(dFdx(p.x), dFdy(p.x))), length(vec2(dFdx(p.y), dFdy(p.y))));
  float d = min(inside.x / max(perPx.x, 1e-7), inside.y / max(perPx.y, 1e-7));
  float edge = featherPx > 0.5 ? smoothstep(0.0, featherPx, d) : clamp(d + 0.5, 0.0, 1.0);
  if (edge <= 0.0) { o = vec4(0.0); return; }
  // The mirror turns the picture over where it is read : the fit, zoom, pan, crop
  // and feather above all stay in what you see, and the People mask (in the
  // picture's own coordinates) is read through the same turn so it stays on them.
  vec2 mp = mix(p, 1.0 - p, mirror);
  vec2 st = vec2(mp.x, mix(mp.y, 1.0 - mp.y, flipY));
  // Level 0, explicitly : the same read as ever, and no implicit derivatives
  // after the branch above (the blur turns the mip chain on).
  vec4 c = textureLod(tex, st, 0.0);
  float a = c.a * edge;
  if (person != 0) {
    float raw = texture(maskTex, vec2(mp.x, 1.0 - mp.y)).r;
    float m = smoothstep(pThresh - pSoft, pThresh + pSoft, raw);
    if (person == 1) a *= m;
    else if (person == 3) a *= 1.0 - m;
    else if (person == 4) { c.rgb = vec3(m); a = edge; }
    else c.rgb = mix(blurAt(st), c.rgb, m);
  }
  o = vec4(c.rgb, a);
}`;

/** A layer's loop delay in seconds : beats on the tempo when synced, else its
 *  milliseconds, capped at LOOP_DELAY_MAX_MS. */
function loopDelaySec(l: { loopDelay?: number; loopSync?: number }, bpm: number): number {
  const ms = (l.loopSync ?? 0) > 0 ? ((l.loopSync ?? 0) * 60000) / Math.max(1, bpm) : l.loopDelay ?? 0;
  return Number.isFinite(ms) ? Math.max(0, Math.min(LOOP_DELAY_MAX_MS, ms)) / 1000 : 0;
}

/** The layer a Loop source plays (its own layer if the index is gone). */
function loopFromOf(s: { feedbackLayer?: number }, own: number, n: number): number {
  const k = s.feedbackLayer;
  return typeof k === 'number' && Number.isInteger(k) && k >= 0 && k < n ? k : own;
}

function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const mk = (t: number, s: string) => {
    const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader');
    return sh;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'p');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
  return p;
}

function makeTarget(gl: WebGL2RenderingContext, w: number, h: number): { fbo: WebGLFramebuffer; tex: WebGLTexture } {
  const tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { fbo, tex };
}

/** Double-buffered render target so a shader can read last frame while writing this one. */
class PingPong {
  fbo: [WebGLFramebuffer, WebGLFramebuffer];
  tex: [WebGLTexture, WebGLTexture];
  cur = 0;
  constructor(gl: WebGL2RenderingContext, public w: number, public h: number) {
    const a = makeTarget(gl, w, h), b = makeTarget(gl, w, h);
    this.fbo = [a.fbo, b.fbo]; this.tex = [a.tex, b.tex];
  }
  write(): WebGLFramebuffer { return this.fbo[this.cur]; }     // draw target
  read(): WebGLTexture { return this.tex[1 - this.cur]; }      // previous frame (feedback)
  out(): WebGLTexture { return this.tex[this.cur]; }           // just-written frame
  swap() { this.cur = 1 - this.cur; }
  /** Both frames to transparent black. */
  clear(gl: WebGL2RenderingContext) {
    gl.clearColor(0, 0, 0, 0);
    for (const f of this.fbo) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  dispose(gl: WebGL2RenderingContext) {
    gl.deleteFramebuffer(this.fbo[0]); gl.deleteFramebuffer(this.fbo[1]);
    gl.deleteTexture(this.tex[0]); gl.deleteTexture(this.tex[1]);
  }
}

/** Free a makeTarget()'s framebuffer + texture. */
function disposeTarget(gl: WebGL2RenderingContext, t: { fbo: WebGLFramebuffer; tex: WebGLTexture }) {
  gl.deleteFramebuffer(t.fbo);
  gl.deleteTexture(t.tex);
}

/**
 * The ISF runtime hardcodes `bindFramebuffer(FRAMEBUFFER, null)` for its final
 * (screen) pass. This proxy hands the runtime a GL context whose null-FBO binds
 * are redirected to a target of our choosing. One shared instance serves every
 * ISF renderer : draws are strictly sequential within a frame.
 */
// One proxy per context : an engine rebuilt on the same canvas (the dome on or
// off, the composition's size) gets the same context back, and the ISF loader's
// renderers, kept across the rebuild (isfAsync.ts IsfLoader.forGL), were made on
// this proxy.
const redirectables = new WeakMap<WebGL2RenderingContext, { gl: WebGL2RenderingContext; state: { redirect: WebGLFramebuffer | null } }>();
export function makeRedirectableGL(gl: WebGL2RenderingContext): {
  gl: WebGL2RenderingContext;
  state: { redirect: WebGLFramebuffer | null };
} {
  const have = redirectables.get(gl);
  if (have) {
    have.state.redirect = null;
    return have;
  }
  const made = makeRedirectableGLNew(gl);
  redirectables.set(gl, made);
  return made;
}
function makeRedirectableGLNew(gl: WebGL2RenderingContext): {
  gl: WebGL2RenderingContext;
  state: { redirect: WebGLFramebuffer | null };
} {
  const state = { redirect: null as WebGLFramebuffer | null };
  const cache = new Map<PropertyKey, unknown>();
  const proxy = new Proxy(gl, {
    get(target, prop) {
      if (prop === 'bindFramebuffer') {
        return (t: number, fbo: WebGLFramebuffer | null) =>
          target.bindFramebuffer(t, fbo === null ? state.redirect : fbo);
      }
      if (prop === 'bindTexture') {
        // The runtime defensively unbinds the ACTIVE texture unit between
        // passes (bindTexture(target, null)) : which strips a multi-pass
        // shader's persistent-buffer texture off its unit before the final
        // pass samples it (Stutter rendered black). Ignoring null binds
        // keeps every unit intact; the runtime always binds what it needs
        // before drawing, so nothing depends on the unbind.
        return (t: number, tex: WebGLTexture | null) => {
          if (tex !== null) target.bindTexture(t, tex);
        };
      }
      const v = (target as unknown as Record<PropertyKey, unknown>)[prop];
      if (typeof v === 'function') {
        let bound = cache.get(prop);
        if (!bound) {
          bound = (v as (...a: unknown[]) => unknown).bind(target);
          cache.set(prop, bound);
        }
        return bound;
      }
      return v;
    }
  });
  return { gl: proxy as WebGL2RenderingContext, state };
}

// An edit's files in one string, made once per edit array (the store hands the
// same array every frame until it changes).
const edlFilesMemo = new WeakMap<AssembleClip[], string>();
function edlFiles(edl: AssembleClip[] | undefined): string {
  if (!edl) return '';
  let k = edlFilesMemo.get(edl);
  if (k === undefined) {
    k = edl.map((c) => c.file).join('\n');
    edlFilesMemo.set(edl, k);
  }
  return k;
}

/** Load an ISF source into a fresh renderer; null on compile failure.
 *  Wrapped in try/catch because the ISF parser can THROW (not just set
 *  valid=false) on some sources : an uncaught throw here would propagate out
 *  of the render loop and freeze the whole app. Never let that happen. */
function loadIsf(rgl: WebGL2RenderingContext, id: string, source: string): ISFRenderer | null {
  try {
    const r = new ISFRenderer(rgl);
    r.loadSource(source);
    if (!r.valid) {
      console.error('[ISF] load failed for', id, r.error);
      try { r.cleanup(); } catch { /* half-built */ }
      return null;
    }
    return r;
  } catch (e) {
    // Name the error : an object logged as such read "[object Object]".
    const msg = e instanceof Error ? e.message : (() => { try { return JSON.stringify(e); } catch { return String(e); } })();
    console.error('[ISF] threw while loading', id, msg);
    return null;
  }
}

/** An ISF renderer for `id`, through the background loader (isfAsync.ts) :
 *  undefined = not ready this frame (it compiles in the background, or the
 *  budget is spent; counted as deferred, so loadsSettled() stays false and a
 *  morph waits for it), null = the source does not compile. The caller keeps
 *  what it plays meanwhile and asks again next frame. Without the
 *  parallel-compile extension : the compile on the spot, from the budget. */
function acquireIsf(shared: SharedGL, id: string, source: string): ISFRenderer | null | undefined {
  const L = shared.isf;
  if (!L || !L.background) {
    if (budgetSpent(shared.budget)) return undefined;
    shared.budget.n--;
    return loadIsf(shared.rgl, id, source);
  }
  // (only STARTING a compile costs from the budget : a few ms of parsing)
  const r = L.take(id, source, () => {
    if (budgetSpent(shared.budget)) return false;
    shared.budget.n--;
    return true;
  });
  if (r === undefined) shared.budget.deferred++;
  return r;
}

/** A native about to be made (it links its own programs) waits while the ISF
 *  loader compiles in the background (isfAsync.ts : its link would queue behind
 *  them in the driver and freeze the frame). Counted as a deferred load. */
function nativeWaits(shared: SharedGL): boolean {
  if (!shared.isf?.busy()) return false;
  shared.budget.deferred++;
  return true;
}

interface SharedGL {
  gl: WebGL2RenderingContext;               // the real context
  rgl: WebGL2RenderingContext;              // proxied for ISF renderers
  redirect: { redirect: WebGLFramebuffer | null };
  // Per-frame shader-compile budget. Randomize can request ~20 new shaders at
  // once; compiling them all in one frame stalls the driver (looks like a
  // freeze), so we cap loads per frame and let the rest come in over the next
  // few frames. Reset at the top of syncFromState. TIME-gated too : on
  // ANGLE/D3D one compile+link can cost 100ms+, so once `until` passes no
  // further compiles start this frame (the first one always goes through, so
  // progress is guaranteed).
  // `deferred` counts loads pushed to a later frame by a spent budget (this
  // frame's sync) : 0 = everything the composition asks for is loaded.
  budget: { n: number; until: number; deferred: number };
  // ISF compiles in the background (isfAsync.ts) : a scene change never waits
  // on a link. Every ISF load goes through acquireIsf.
  isf?: IsfLoader;
  // Dry/wet blend for per-FX opacity : writes into a dedicated ping-pong so it
  // can't collide with the chain buffers. Set by the Compositor once its blend
  // program is ready. Returns the texture holding mix(dry, wet, opacity).
  blendDryWet?: (dry: WebGLTexture, wet: WebGLTexture, opacity: number) => WebGLTexture;
  // A unit set off normal / whole frame (fxUnit.ts) : dry and wet through FXMIX_FS.
  // `side` : the area's layer (area 4), null = nothing there.
  blendUnit?: (dry: WebGLTexture, wet: WebGLTexture, u: UnitMix, side: WebGLTexture | null) => WebGLTexture;
  // Copy a texture straight into a framebuffer (used to draw a video frame into
  // a layer's scratch target). Set by the Compositor once copyProg exists.
  blit?: (src: WebGLTexture, dstFbo: WebGLFramebuffer) => void;
  // Framed blit : zoom / pan / crop a source frame into a target (video/capture).
  blitXform?: (src: WebGLTexture, dstFbo: WebGLFramebuffer, f: Framing) => void;
  // The shared per-frame audio texture (128×2 : row 0 waveform, row 1 spectrum),
  // pushed into any generator that declares an `audioTex` image input so each
  // element can ride its own live sample (the per-element audio gesture).
  audioTex?: import('./isfTextureBridge').TextureHandle;
  // The Scan generator's material maps (colour / height / normal / AO) for a
  // 1-based PBR material index : lazy, neutral while streaming in.
  scanMaps?: (idx: number) => import('./pbrTextures').PbrMaps;
}

/** Push a Scan generator's material maps (its `material` input picks the set). */
export function pushScanMaps(isf: ISFRenderer, maps: (idx: number) => import('./pbrTextures').PbrMaps): void {
  const u = (isf as unknown as { uniforms?: Record<string, { value?: unknown }> }).uniforms;
  const idx = Math.max(1, Math.round(Number(u?.material?.value ?? 1)));
  const m = maps(idx);
  isf.setValue('scanColor', m.color);
  isf.setValue('scanHeight', m.height);
  isf.setValue('scanNormal', m.normal);
  isf.setValue('scanAO', m.ao);
}

/** Zero every pass buffer of an ISF renderer (PANIC for rack effects). */
export function clearIsfBuffers(isf: ISFRenderer): void {
  const bufs = (isf as unknown as { renderBuffers?: Array<{ width?: number; height?: number; textures?: Array<{ width?: number; height?: number }> }> }).renderBuffers;
  for (const b of bufs ?? []) {
    b.width = -1; b.height = -1;
    for (const t of b.textures ?? []) { t.width = -1; t.height = -1; }
  }
}

/** Push the shared audio texture into a renderer that declares an `audioTex`
 *  image input (the bridge requires a re-push every frame). Keyed on the
 *  declaration itself, so a generator gains per-element audio by declaring
 *  the input : on a layer AND on the background, with no list to keep. */
export function pushAudioTex(isf: ISFRenderer, tex: import('./isfTextureBridge').TextureHandle | undefined): void {
  if (!tex) return;
  const u = (isf as unknown as { uniforms?: Record<string, unknown> }).uniforms;
  if (u && u.audioTex) isf.setValue('audioTex', tex);
}

/** Feed a slot's sidechain to an ISF source that declares `sideTex`. Keyed on
 *  the declaration (same contract as pushAudioTex), so adding another source
 *  that reads a layer needs no registration anywhere. Pushed every frame : the
 *  bridge binds image inputs at DRAW time, and the resolved texture can change
 *  under us when the referenced layer re-renders. */
export function pushSideTex(
  isf: ISFRenderer,
  resolve: ((ref: SidechainRef | null | undefined) => WebGLTexture | null) | undefined,
  ref: SidechainRef | null,
  w: number,
  h: number
): void {
  const u = (isf as unknown as { uniforms?: Record<string, { value?: unknown }> }).uniforms;
  if (!u || !u.sideTex) return;
  const tex = resolve && ref ? resolve(ref) : null;
  if (tex) isf.setValue('sideTex', handle(tex, w, h));
  // No layer picked (or one that renders nothing) : unfeed the input, which
  // then reads the bridge's transparent texel. Left as it was, "none" kept the
  // last layer's texture bound and the sidechain went on reading it.
  else if (u.sideTex.value) isf.setValue('sideTex', null);
}

export interface Framing {
  zoom: number;
  panX: number;
  panY: number;
  cropL: number;
  cropR: number;
  cropT: number;
  cropB: number;
  fit?: 'stretch' | 'cover' | 'contain';
  feather?: number; // 0..0.5 of the layer's height
  mirror?: 'off' | 'x' | 'y' | 'xy';
  person?: 'off' | 'cutout' | 'blur' | 'remove' | 'matte';
  personCount?: number;
  personBlur?: number;
  personSoft?: number;
  /** The source texture's first row is the top of the picture (NDI input). */
  flipY?: boolean;
  /** Per draw : the picture's aspect (w / h; 0 unknown), its size, the People mask. */
  srcAspect?: number;
  srcW?: number;
  srcH?: number;
  mask?: WebGLTexture | null;
}
const IDENTITY_FRAMING: Framing = { zoom: 1, panX: 0, panY: 0, cropL: 0, cropR: 0, cropT: 0, cropB: 0 };
const PERSON_MODE = { off: 0, cutout: 1, blur: 2, remove: 3, matte: 4 } as const;

// Generous COUNT cap (the time gate below is the real guard) : with a warm
// program cache a whole Randomize-All burst (~20 loads at <1ms each) lands
// inside one or two frames, so the crossfade covers the swap in one piece
// instead of layers popping in one by one.
// Generators whose picture is drawn by a TS class instead of the ISF runtime :
// their header-only ISF exists purely to give the Inspector / M / modulation /
// curated-Randomize surface. syncFromState must keep them OUT of setShader.
const NATIVE_SOURCE_IDS = new Set(['gen-text', 'gen-parametric', 'gen-collage', 'gen-silhouette', ...NATIVE_GENERATOR_IDS]);

const LOADS_PER_FRAME = 12;
// ms of compile time allowed per frame : one heavy (cache-miss) compile may
// overshoot it, after which the rest of the queue defers to later frames.
const LOAD_MS_PER_FRAME = 8;
// While a session change holds the screen still (beginSceneChange), nobody is
// watching the new session assemble : spend more per frame so it is ready sooner.
const LOAD_MS_PER_FRAME_HOLD = 150;
const LOADS_PER_FRAME_HOLD = 64;
// A session change never holds the old frame longer than this, ready or not.
const SCENE_HOLD_MAX_MS = 6000;
// ... and with the background loader (isfAsync.ts), no longer than this : the
// render loop has already played the old picture on, live, while the new
// shaders compiled (App : sceneChangeWaiting / prefetchReady), so what is left
// is a native or a node still linking, which joins in when it can. Holding the
// frame still for it was the freeze (a crumble held 1.3-1.7 s, measured).
const SCENE_HOLD_ASYNC_MS = 120;
// A live transition (render : renderOutgoing) whose frames run longer than this
// renders its outgoing side every other frame (never a frozen copy).
const OUT_SLOW_MS = 24;
// A scene change dissolving over at least this long keeps its outgoing scene
// live too (a session opened at Morph 0 dissolves over 500 ms). Shorter : the
// frame on screen, as before (New at Morph 0 : a 40 ms cut).
export const LIVE_CHANGE_MS = 60;
/** True when this frame's compile budget (count OR time) is exhausted. Every
 *  caller defers a load when it is, so each `true` is one deferred load. */
function budgetSpent(b: { n: number; until: number; deferred: number }): boolean {
  const spent = b.n <= 0 || performance.now() >= b.until;
  if (spent) b.deferred++;
  return spent;
}

/** One live FX unit inside a rack. `isf` is null when the shader failed to
 *  compile : the unit still exists (so it isn't reloaded every frame) and
 *  simply passes the image through. */
interface FxUnit {
  instId: string;
  shaderId: string;
  isf: ISFRenderer | null;
  enabled: boolean;
  opacity: number; // dry/wet
  // Native convolution node (`node-*`): the TS class + its live params + the
  // sidechain ref (resolved to a texture by the compositor at apply time).
  node?: ConvNode | null;
  inputs?: Record<string, number | number[]>;
  sidechain?: SidechainRef | null;
  sidechain2?: SidechainRef | null; // second input (Matte's matte)
  locked?: boolean; // a pinned finishing stage (the master's Vibe, Context, Finalizer)
  glide?: FxGlideState; // slide and glide on its way (engine/fxGlide.ts : Transform)
  // a native node's engines while their programs still link in the background
  // (organicGL) : the unit passes the picture through until they have
  engines?: EngineGL[];
  // its blend and area (fxUnit.ts) : the store's base each sync, a modulator's
  // write on top; `shown*` what is drawn (the switches hold 1/3 s : see unitSwitches)
  ba: UnitBA;
  shownBlend: number;
  shownArea: number;
  shownInv: number;
  switchAt: number;
  // its Consume field (blend 17), made on first use, freed with the unit
  reagent?: PingPong;
}

/** A unit's blend and area as the engine reads them (fxUnit.ts keys). */
export interface UnitBA {
  blend: number; area: number; x: number; y: number; r: number; angle: number; pos: number;
  lo: number; hi: number; layer: number; soft: number; inv: number;
}
const freshBA = (): UnitBA => ({ blend: 0, area: 0, x: 0.5, y: 0.5, r: 0.35, angle: 0, pos: 0.5, lo: 0.5, hi: 1, layer: 0, soft: 0.25, inv: 0 });
const BA_KEYS = Object.keys(freshBA()) as Array<keyof UnitBA>;
/** The store's blendArea into the unit's live copy (every key : missing = its default). */
const BA_DEFAULT = freshBA();
function fillBA(dst: UnitBA, src: FxBlendArea | undefined): void {
  if (!src) { for (const k of BA_KEYS) dst[k] = BA_DEFAULT[k]; return; } // (every old unit : no lookups)
  for (const k of BA_KEYS) dst[k] = baValue(src, k);
}
// A modulated blend / area / invert could flip the picture between two looks as
// fast as its modulator runs (a difference blend switched 10 times a second is
// a strobe). Each switch holds at least this long : at most 3 a second, the
// Flash safety rule's own line.
const UNIT_SWITCH_MS = 1000 / 3;
/** The blend / area / invert to draw this frame (a switch lands once it may). */
function unitSwitches(u: FxUnit, now: number): void {
  const b = u.ba.blend, a = u.ba.area, i = u.ba.inv;
  if (b === u.shownBlend && a === u.shownArea && i === u.shownInv) return;
  // (a test build's sweep may shorten it : tools/fxblend-sweep.cjs; compiled out otherwise)
  const hold = import.meta.env.VITE_OPSIA_TEST ? ((globalThis as { __fxSwitchMs?: number }).__fxSwitchMs ?? UNIT_SWITCH_MS) : UNIT_SWITCH_MS;
  if (now - u.switchAt < hold) return;
  u.shownBlend = b; u.shownArea = a; u.shownInv = i; u.switchAt = now;
}
/** What the unit pass reads off a unit. */
type UnitMix = Pick<FxUnit, 'opacity' | 'ba' | 'shownBlend' | 'shownArea' | 'shownInv' | 'reagent'>;
const LAYER_REFS: SidechainRef[] = [0, 1, 2, 3].map((layer) => ({ kind: 'layer' as const, layer }));

// Everything a native node needs beyond its input texture: the sidechain
// resolver (ref → texture) and the frame delta. Supplied by the compositor.
export interface NodeApplyCtx {
  sidechainTex: (ref: SidechainRef | null | undefined) => WebGLTexture | null;
  dt: number; // this rack's clock step (seconds) : each rack gets its own scaled copy
  depth?: WebGLTexture | null; // shared scene-depth map, null when Depth is off
  audioTex?: WebGLTexture | null; // shared audio texture (waveform / log spectrum rows)
  frame?: number; // engine frame counter
  bpm?: number; // transport tempo
  live?: boolean; // false : a muted layer no other unit reads (its nodes may rest)
}

/**
 * An ordered chain of ISF filter instances (per-source, per-layer, or master).
 * `sync()` reconciles live renderers against the store's FxInstance[] each
 * frame; `apply()` runs the enabled units, ping-ponging through the shared
 * chain buffers, and returns the resulting texture.
 */
class FxRack {
  private units: FxUnit[] = [];
  // Persistent id→unit index : O(1) modulation writes (setUnitInput runs once per
  // modulated input per frame) AND doubles as the reconcile map in sync(), so the
  // 60fps sync path allocates nothing (the old code built a fresh Map + arrays
  // per rack per frame — 14 racks of steady GC churn).
  private index = new Map<string, FxUnit>();
  private scratch: FxUnit[] = []; // swapped with `units` each sync : no array alloc
  /** The master's : the picture over black (FLATTEN_FS) at the end, when anything
   *  ran, so the preview and every output agree (with Context bypassed, a cut
   *  showed on the preview alone); and where the effects end and the pinned
   *  finishing stages begin when an effect whose job IS the cut ran (CUT_FX) :
   *  Context drops alpha, so a Key or a Break on the Master FX cut nothing
   *  anywhere, the preview included, and Outlines Only did nothing on stage. */
  flatten: ((tex: WebGLTexture) => WebGLTexture) | null = null;

  constructor(private shared: SharedGL) {}

  /** A unit's native node (null : an ISF unit, or not there). */
  nodeOf(instId: string): ConvNode | null {
    return this.index.get(instId)?.node ?? null;
  }

  /** A shader's source changed under the same id : its units load it again on
   *  the next sync (they only reload on an id change otherwise). */
  forget(shaderId: string): void {
    for (const u of this.units) if (u.shaderId === shaderId) u.shaderId = '';
  }

  sync(instances: FxInstance[], sourceById: (id: string) => string | null) {
    const byInst = this.index; // holds last frame's units : exactly the reconcile set
    const next = this.scratch;
    next.length = 0;
    for (const inst of instances) {
      if (!inst.shaderId) continue;
      let unit = byInst.get(inst.id);
      if (unit && unit.shaderId !== inst.shaderId) {
        this.disposeUnit(unit);
        unit = undefined;
      }
      const native = isNativeNode(inst.shaderId);
      if (!unit) {
        if (native) {
          // A native node compiles its pass programs on its FIRST RENDER (the
          // shared NodeGL links each program lazily, on first use), which can be
          // as heavy as an ISF load, so creating one pays from the same per-frame
          // budget (a Randomize that lands nodes in several racks used to stall a
          // single frame for seconds).
          // (and it waits while ISF shaders compile in the background : its own
          // link would wait behind them in the driver, isfAsync.ts)
          if (nativeWaits(this.shared)) continue;
          if (budgetSpent(this.shared.budget)) continue;
          this.shared.budget.n--;
          const sid = inst.shaderId;
          const made = collectEngines(() => makeConvNode(this.shared.gl, sid));
          unit = {
            instId: inst.id, shaderId: inst.shaderId, isf: null, enabled: inst.enabled, opacity: 1,
            node: made.value, engines: made.engines.length ? made.engines : undefined,
            ba: freshBA(), shownBlend: -1, shownArea: -1, shownInv: -1, switchAt: -1e9
          };
        } else {
          const src = sourceById(inst.shaderId);
          // Not compiled yet (in the background, isfAsync.ts) or the budget is
          // spent : defer this unit to a later frame (it just isn't in the chain
          // this frame).
          // Create the unit even if the source is missing or the compile fails
          // (isf stays null) so we don't re-attempt the load every frame.
          const isf = src ? acquireIsf(this.shared, inst.shaderId, src) : null;
          if (isf === undefined) continue;
          unit = { instId: inst.id, shaderId: inst.shaderId, isf, enabled: inst.enabled, opacity: 1, ba: freshBA(), shownBlend: -1, shownArea: -1, shownInv: -1, switchAt: -1e9 };
        }
      }
      unit.enabled = inst.enabled;
      unit.opacity = inst.opacity ?? 1;
      fillBA(unit.ba, inst.blendArea);
      if (unit.shownBlend < 0) { unit.shownBlend = unit.ba.blend; unit.shownArea = unit.ba.area; unit.shownInv = unit.ba.inv; }
      unit.locked = !!inst.locked;
      if (unit.engines && !enginesReady(unit.engines)) this.shared.budget.deferred++; // (still linking : a morph waits)
      if (native) {
        // Native node: refresh its base params (modulation overlays these before
        // render via setUnitInput) and the sidechain ref. The unit keeps ONE map,
        // refreshed in place (no per-frame object); keys the instance no longer
        // has (a removed modulation overlay) are dropped so they can't stick.
        const dst = unit.inputs ?? (unit.inputs = {});
        const src = inst.inputs;
        if (src) {
          for (const k in dst) if (!(k in src)) delete dst[k];
          for (const k in src) dst[k] = src[k];
        }
        unit.sidechain = inst.sidechain ?? null;
        unit.sidechain2 = inst.sidechain2 ?? null;
      } else if (unit.isf) {
        // Push declared param values (auto-UI / OSC write these to the store).
        // for-in : Object.entries allocates an array of pairs per unit per frame.
        for (const k in inst.inputs) unit.isf.setValue(k, inst.inputs[k]);
      }
      byInst.delete(inst.id);
      next.push(unit);
    }
    // Anything left in the map was removed from the rack.
    for (const gone of byInst.values()) this.disposeUnit(gone);
    // Swap the arrays and rebuild the index from the fresh list.
    this.scratch = this.units;
    this.units = next;
    byInst.clear();
    for (const u of next) byInst.set(u.instId, u);
  }

  /** Direct write to one unit's input (the modulation path). ISF units push to
   *  the renderer; native nodes overlay their live param map (read at render). */
  setUnitInput(instId: string, name: string, value: number | number[]): void {
    const u = this.index.get(instId);
    if (!u) return;
    // its blend / area (a reserved name : fxUnit.ts), never the shader's
    const bd = fxUnitDesc(name);
    if (bd) {
      const v = Array.isArray(value) ? Number(value[0]) : value;
      u.ba[bd.key] = baValue({ [bd.key]: v }, bd.key);
      return;
    }
    if (u.node) { if (u.inputs) u.inputs[name] = value; }
    else u.isf?.setValue(name, value);
  }

  /** Live override of one unit's dry/wet opacity (the modulation path). Mirrors
   *  setUnitInput's contract : syncFromState re-applies the base each frame first,
   *  applyModulation runs after, so this write wins the frame it lands in. */
  setUnitOpacity(instId: string, value: number): void {
    const u = this.index.get(instId);
    if (u) u.opacity = value < 0 ? 0 : value > 1 ? 1 : value;
  }

  /** Feed a raw GL texture into one ISF unit's image input (via the texture
   *  bridge) : the Context PBR maps ride this every frame. */
  setUnitImage(instId: string, name: string, tex: import('./isfTextureBridge').TextureHandle): void {
    this.index.get(instId)?.isf?.setValue(name, tex);
  }

  /** Bind an image to `name` on every enabled ISF unit whose shader is in `ids`
   *  (used to feed the shared depth map to Parallax / any depth-aware FX). */
  bindImageByShader(ids: string[], name: string, tex: import('./isfTextureBridge').TextureHandle): void {
    for (const u of this.units) if (u.isf && ids.includes(u.shaderId)) u.isf.setValue(name, tex);
  }

  /** Assign this rack's clock (per-layer Speed : see isfTextureBridge). */
  setTime(tSec: number): void {
    for (const u of this.units) {
      if (u.isf) (u.isf as unknown as { __opsiaTimeSec?: number }).__opsiaTimeSec = tSec;
    }
  }

  /** Run the chain on `input`; returns the last written texture. `nodeCtx` is
   *  required for racks that may hold native convolution nodes (layer FX). */
  /** Any effect switched on (a Collage drawing its shapes after its FX needs to
   *  know whether there are FX at all). */
  hasEnabled(): boolean {
    return this.units.some((u) => u.enabled && (!!u.isf || !!u.node));
  }

  apply(input: WebGLTexture, chain: ChainBuffers, nodeCtx?: NodeApplyCtx): WebGLTexture {
    let cur = input;
    let cut = false; // a CUT_FX unit ran, not yet laid over black
    for (const u of this.units) {
      if (cut && u.locked) {
        cut = false;
        cur = this.flatten!(cur);
      }
      if (!u.enabled) continue;
      const dry = cur;
      let wet: WebGLTexture;
      if (u.node) {
        // its programs still link in the background (organicGL) : the picture
        // passes through until they have (asking would wait for them)
        if (u.engines) {
          if (!enginesReady(u.engines)) continue;
          u.engines = undefined;
        }
        // Native convolution node : runs its own multi-pass render.
        if (!nodeCtx) continue; // rack not given a node context this frame
        if (this.shared.gl.isContextLost()) continue; // GPU reset : draw nothing until the engine rebuilds
        wet = u.node.render({
          gl: this.shared.gl,
          chain,
          host: cur,
          sidechain: nodeCtx.sidechainTex(u.sidechain),
          sidechain2: nodeCtx.sidechainTex(u.sidechain2),
          inputs: u.inputs ?? {},
          dt: nodeCtx.dt,
          depth: nodeCtx.depth ?? null,
          audioTex: nodeCtx.audioTex ?? null,
          frame: nodeCtx.frame,
          bpm: nodeCtx.bpm,
          live: nodeCtx.live
        });
        // Nodes draw with their own VAO : hand the default one back, which every
        // ISF draw (and the dry/wet blend) relies on.
        this.shared.gl.bindVertexArray(null);
        if (wet === cur) continue; // node was inert (no sidechain) : passthrough
      } else if (u.isf) {
        const target = chain.next();
        const fg = FX_GLIDE[u.shaderId];
        if (fg) glideFxUnit(u, u.isf as unknown as Parameters<typeof glideFxUnit>[1], fg); // slide and glide
        u.isf.setValue('inputImage', handle(cur, chain.w, chain.h) as unknown as number);
        pushAudioTex(u.isf, this.shared.audioTex); // rack FX that declare `audioTex` (per-band / per-block audio)
        this.shared.redirect.redirect = target.fbo;
        u.isf.draw({ width: chain.w, height: chain.h });
        this.shared.redirect.redirect = null;
        wet = target.tex;
      } else {
        continue;
      }
      // Its blend and area (fxUnit.ts) : normal over the whole frame is the
      // dry/wet as it always was (and nothing at all when fully wet).
      unitSwitches(u, performance.now());
      if ((u.shownBlend !== 0 || u.shownArea !== 0) && this.shared.blendUnit) {
        const side = u.shownArea === 4 && nodeCtx ? nodeCtx.sidechainTex(LAYER_REFS[u.ba.layer] ?? null) : null;
        cur = this.shared.blendUnit(dry, wet, u, side);
      } else
      // Per-FX opacity: blend the wet result back over the dry input.
      cur =
        u.opacity < 0.999 && this.shared.blendDryWet
          ? this.shared.blendDryWet(dry, wet, u.opacity)
          : wet;
      if (this.flatten && CUT_FX.has(u.shaderId)) cut = true;
    }
    if (this.flatten && cur !== input) cur = this.flatten(cur);
    return cur;
  }

  /** PANIC : dispose every native node and rebuild it fresh so its self-feeding
   *  buffers (accumulators, echo/scan rings, feedback stores) start empty and
   *  re-seed from the live frame next render. NodeGL programs are cached, so this
   *  is cheap (no recompile); the FxUnit keeps its inputs (read from ctx each
   *  frame), so parameters and modulation are untouched. */
  flushNodes(): void {
    for (const u of this.units) {
      if (u.node) {
        u.node.dispose();
        const made = collectEngines(() => makeConvNode(this.shared.gl, u.shaderId));
        u.node = made.value;
        u.engines = made.engines.length ? made.engines : undefined;
      }
      // ISF effects with persistent buffers (trails, echoes, time memories) : zero
      // them too. Forcing a size change makes the runtime reallocate each target,
      // and a fresh WebGL texture is all zeros; the effect treats an empty buffer
      // as "start from the live frame".
      if (u.isf) clearIsfBuffers(u.isf);
    }
  }

  dispose() {
    for (const u of this.units) this.disposeUnit(u);
    this.units = [];
  }

  private disposeUnit(u: FxUnit): void {
    u.isf?.cleanup();
    u.node?.dispose();
    u.reagent?.dispose(this.shared.gl);
    u.reagent = undefined;
  }
}

/** Master FX that cut to transparency on purpose : laid over black before the
 *  finishing stages (FxRack.flatten). The other effects that leave alpha (Perspective's
 *  fade, Drape, Inflate, Silhouette, Matte ...) keep the look they have through
 *  Context; the final flatten still makes the preview and the outputs agree. */
const CUT_FX = new Set(['fx-key', 'fx-break']);

/** Two shared scratch targets FX chains ping-pong through (sequential use). */
class ChainBuffers {
  private t: [{ fbo: WebGLFramebuffer; tex: WebGLTexture }, { fbo: WebGLFramebuffer; tex: WebGLTexture }];
  private i = 0;
  constructor(gl: WebGL2RenderingContext, public w: number, public h: number) {
    this.t = [makeTarget(gl, w, h), makeTarget(gl, w, h)];
  }
  next(): { fbo: WebGLFramebuffer; tex: WebGLTexture } {
    this.i = 1 - this.i;
    return this.t[this.i];
  }
  dispose(gl: WebGL2RenderingContext) {
    disposeTarget(gl, this.t[0]); disposeTarget(gl, this.t[1]);
  }
}

/** One layer: A/B ISF sources with their racks, a layer rack, and feedback. */
/** A layer's picture targets (kept between live transitions). */
interface LayerTargets {
  pp: PingPong;
  scratchA: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  scratchB: { fbo: WebGLFramebuffer; tex: WebGLTexture };
}

export class ISFLayer {
  pp: PingPong;
  blend: BlendMode = 'normal';
  opacity = 1;
  mute = false;
  solo = false;
  /** 0 = no feedback (plain copy) · →1 = long decay trails. */
  feedbackAmount = 0;
  /** How the returning picture meets the new frame (LOOP_BLENDS index). */
  loopBlend = 0;
  /** The loop's delay, seconds (0 : the last frame comes back). */
  loopDelaySec = 0;
  loopSynced = false;
  /** The ring of past frames the delay reads (lazy; freed after a while unused). */
  delay: LoopDelayRing | null = null;
  /** A Loop source : the layer each slot plays the picture of (null : not one). */
  loopFromA: number | null = null;
  loopFromB: number | null = null;
  /** A/B mix depth : 0 = A only. Ignored while B is empty. */
  sourceMix = 0;
  /** How B combines with A before the crossfade. */
  sourceBlend: BlendMode = 'normal';
  /** A/B harmony : -1 B matched to A's hue · 0 untouched · 1 B on A's complement. */
  harmony = 0;
  /** Global time multiplier for this layer's sources + racks. */
  speed = 1;
  /** The layer's own clock (seconds) : advances by dt·speed each frame. */
  clockSec = 0;
  shaderIdA: string | null = null;
  // Each slot's sidechain ref. Native sources keep their own (text.sidechain);
  // an ISF generator has nowhere to put one, so the layer holds it and the
  // draw resolves it to a texture for any shader that declares `sideTex`.
  sideRefA: SidechainRef | null = null;
  sideRefB: SidechainRef | null = null;
  shaderIdB: string | null = null;

  private isfA: ISFRenderer | null = null;
  private isfB: ISFRenderer | null = null;
  // Video-source slots (kind:'video'). Tracked alongside the ISF renderers; a
  // slot is EITHER an ISF generator OR a video, never both at once.
  private videoA: VideoSource | null = null;
  private videoB: VideoSource | null = null;
  private mediaIdA: string | null = null;
  private mediaIdB: string | null = null;
  // Import Audio slots (kind:'audio') : a sound file played, its waveform drawn.
  private audioA: AudioSource | null = null;
  private audioB: AudioSource | null = null;
  private audioIdA: string | null = null;
  private audioIdB: string | null = null;
  /** Modulation seam for video slots : `position` (normalized playhead) and
   *  `speed` (rate multiplier) overrides, consumed by the source's next tick. */
  setVideoInput(slot: 'A' | 'B', name: string, v: number): void {
    // An Assemble slot answers to the same two names : `position` scrubs the
    // whole edit, `speed` scales it. (No grain — the cuts are the grain.)
    const as = slot === 'A' ? this.assembleA : this.assembleB;
    if (as) {
      if (name === 'position') as.setPosMod(v);
      else if (name === 'speed') as.setSpeedMod(v);
      // the recipe : read by the live matcher at each cut
      else if (name === 'contrast' || name === 'variety' || name === 'cut' || name === 'padX' || name === 'padY') as.setRecipeMod(name, v);
      // a trigger : a rise through 0.5 cuts to the next clip now
      else if (name === 'next') as.nextMod(v);
      else if (name === 'freeze') as.freezeMod(v);
      return;
    }
    const au = slot === 'A' ? this.audioA : this.audioB;
    if (au) {
      if (name === 'position') au.setPosMod(v);
      else if (name === 'speed') au.setSpeedMod(v);
      else au.setMod(name, v);
      return;
    }
    const vs = slot === 'A' ? this.videoA : this.videoB;
    if (!vs) return;
    if (name === 'position') vs.setPosMod(v);
    else if (name === 'speed') vs.setSpeedMod(v);
    else if (name === 'vol') vs.setVolMod(v);
    else vs.setGrainMod(name, v);
  }

  /** Load/swap/clear an AUDIO slot (cheap when the file is unchanged). */
  setAudio(slot: 'A' | 'B', cfg: { url: string; path: string; inputs: Record<string, number | number[]> } | null, layerIndex = -1): void {
    const id = cfg ? cfg.url : null;
    const curId = slot === 'A' ? this.audioIdA : this.audioIdB;
    let cur = slot === 'A' ? this.audioA : this.audioB;
    if (id !== curId) {
      try { cur?.dispose(); } catch (e) { console.warn('[audio] dispose failed:', e); }
      cur = null;
      if (cfg) {
        cur = new AudioSource(this.shared.gl, this.w, this.h);
        // the engine rebuilt (the render scale, the composition's size, a GPU
        // reset) : the same file goes on where it was, not from its top
        const was = audioWasAt.get(videoKey(layerIndex, slot));
        cur.load(cfg.url, cfg.path, was && was.url === cfg.url ? was.time : 0);
      }
      if (slot === 'A') { this.audioA = cur; this.audioIdA = id; }
      else { this.audioB = cur; this.audioIdB = id; }
    }
    if (cur && cfg) cur.update(cfg.inputs);
  }
  // Assemble slots (kind:'assemble') : an edit decision list played live.
  private assembleA: AssembleSource | null = null;
  private assembleB: AssembleSource | null = null;
  private assembleIdA: string | null = null;
  private assembleIdB: string | null = null;
  // The edit's files, so the same edit with files moved (relinked, a converted
  // copy made again) reloads instead of playing the old paths.
  private assembleFilesA = '';
  private assembleFilesB = '';
  // Live capture slots (kind:'capture'). Like video: a slot is one kind at once.
  private captureA: CaptureSource | null = null;
  private captureB: CaptureSource | null = null;
  // People : a mask of who is in the slot's picture (video / capture slots).
  private personA: PersonMask | null = null;
  private personB: PersonMask | null = null;
  private mipA = false; // the slot's picture has its mip chain on (People : blur)
  private mipB = false;
  private index = 0; // this layer's place in the stack (for the People readout)
  private captureIdA: string | null = null;
  private captureIdB: string | null = null;
  // Live HIVE (HEVC-over-TCP) slots.
  private hiveA: HiveSource | null = null;
  private hiveB: HiveSource | null = null;
  private hiveIdA: string | null = null;
  private hiveIdB: string | null = null;
  // Native Text slots (generator 'gen-text' : typography, glyphs fillable by a
  // sidechain layer).
  private textA: TextSource | null = null;
  private textB: TextSource | null = null;
  // Native Parametric slots (generator 'gen-parametric' : audio→texture).
  private paramA: ParametricSource | null = null;
  private paramB: ParametricSource | null = null;
  // Registry engines (engine/nativeGenerators.ts : Grown, the organic engines…).
  private natA: NativeSlot | null = null;
  private natB: NativeSlot | null = null;
  // Native silhouette slots (generator 'gen-silhouette' : the Body camera's cutout).
  private silA: SilhouetteSource | null = null;
  private silB: SilhouetteSource | null = null;
  // Native Collage slots (generator 'gen-collage' : a wall of films cut up by
  // the Autocutter's partition — owns its own pool of video decks).
  private collageA: CollageSource | null = null;
  private collageB: CollageSource | null = null;
  // Per-slot framing (zoom/pan/crop) for video + capture sources.
  private framingA: Framing = { ...IDENTITY_FRAMING };
  private framingB: Framing = { ...IDENTITY_FRAMING };
  rackA: FxRack;
  rackB: FxRack;
  rackLayer: FxRack;
  // The Loop rack : runs on the returning picture (last frame) every pass.
  rackLoop: FxRack;
  scratchA: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  scratchB: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  // Consume/Reagent competition field (lazy : only when the A/B mix uses 'consume').
  reagent: PingPong | null = null;
  // The same field between this layer and the stack below (blend mode 'consume').
  stackReagent: PingPong | null = null;
  // A/B harmony's measure of the two sources (abHarmony.ts MEANS_FS, 3 x 1),
  // eased from one measure to the next (lazy : only while harmony or the
  // Mixer's swatch needs it), and when it was last taken (ms, -1 never).
  means: PingPong | null = null;
  meansAt = -1;
  // Spatial mask on this layer's stack contribution (null = none).
  mask: LayerMask | null = null;

  constructor(private shared: SharedGL, public w: number, public h: number, reuse?: LayerTargets) {
    // (`reuse` : the targets of a layer that left, cleared : Compositor.detachScene)
    if (reuse && reuse.pp.w === w && reuse.pp.h === h) {
      this.pp = reuse.pp;
      this.scratchA = reuse.scratchA;
      this.scratchB = reuse.scratchB;
      const gl = shared.gl;
      this.pp.clear(gl);
      gl.clearColor(0, 0, 0, 0);
      for (const t of [this.scratchA, this.scratchB]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.clear(gl.COLOR_BUFFER_BIT); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    } else {
      this.pp = new PingPong(shared.gl, w, h);
      this.scratchA = makeTarget(shared.gl, w, h);
      this.scratchB = makeTarget(shared.gl, w, h);
    }
    this.rackA = new FxRack(shared);
    this.rackB = new FxRack(shared);
    this.rackLayer = new FxRack(shared);
    this.rackLoop = new FxRack(shared);
  }

  /** Load/swap/clear a source shader. Feedback buffers survive (brief §1).
   *  Records the requested id even when the compile FAILS : otherwise
   *  syncFromState would see the id still unmatched and re-attempt the load
   *  every frame (a 60 Hz shader-compile storm that stalls the driver). A
   *  failed shader just renders transparent until a different one is chosen. */
  /** Its source changed under the same id : load it again on the next sync. */
  forgetShader(id: string): void {
    if (this.shaderIdA === id) this.shaderIdA = null;
    if (this.shaderIdB === id) this.shaderIdB = null;
    this.rackA.forget(id);
    this.rackB.forget(id);
    this.rackLayer.forget(id);
    this.rackLoop.forget(id);
  }

  setShader(slot: 'A' | 'B', id: string | null, source: string | null): void {
    // Not compiled yet (in the background, isfAsync.ts) or the budget is spent :
    // defer, the slot plays on what it has. Leave the id unrecorded so
    // syncFromState retries next frame.
    let next: ISFRenderer | null = null;
    if (id && source) {
      const got = acquireIsf(this.shared, id, source);
      if (got === undefined) return;
      next = got;
    }
    const cur = slot === 'A' ? this.isfA : this.isfB;
    cur?.cleanup();
    if (slot === 'A') {
      this.isfA = next;
      this.shaderIdA = id;
    } else {
      this.isfB = next;
      this.shaderIdB = id;
    }
  }

  /** Load/swap/clear a VIDEO source. Passing null (or a new mediaId) disposes
   *  the current clip. Cheap when the id is unchanged (the common per-frame
   *  case), so syncFromState can call it every frame. */
  setVideo(slot: 'A' | 'B', mediaId: string | null, layerIndex = -1): void {
    const curId = slot === 'A' ? this.mediaIdA : this.mediaIdB;
    if (mediaId === curId) return; // no change
    const cur = slot === 'A' ? this.videoA : this.videoB;
    // A dispose error must never strand the slot on the OLD frozen source :
    // always fall through to loading the new clip.
    try { cur?.dispose(); } catch (e) { console.warn('[video] dispose failed:', e); }
    let next: VideoSource | null = null;
    if (mediaId) {
      // the engine rebuilt : the same film, still playing (parkVideo)
      const was = layerIndex >= 0 ? takeParkedVideo(videoKey(layerIndex, slot), mediaId) : null;
      if (was && was.gen === glGeneration()) next = was;
      else {
        next = new VideoSource(this.shared.gl);
        next.load(mediaId, was ? was.time() : 0);
        try { was?.dispose(); } catch { /* its context is gone */ }
      }
    }
    if (slot === 'A') { this.videoA = next; this.mediaIdA = mediaId; }
    else { this.videoB = next; this.mediaIdB = mediaId; }
  }

  /** Activate/refresh/clear an ASSEMBLE slot. Keyed by the assemblage id, which
   *  changes on every generate and Variation — so a re-roll swaps the edit and
   *  an untouched one is a cheap no-op every frame. */
  setAssemble(slot: 'A' | 'B', id: string | null, edl: AssembleClip[] | undefined, loop: boolean, folder: string | null = null): void {
    const curId = slot === 'A' ? this.assembleIdA : this.assembleIdB;
    const cur = slot === 'A' ? this.assembleA : this.assembleB;
    const files = edlFiles(edl);
    if (id === curId && files === (slot === 'A' ? this.assembleFilesA : this.assembleFilesB)) {
      // Same edit : `loop` (and the corpus folder) can change without a re-id.
      cur?.setLoop(loop);
      cur?.setFolder(folder);
      return;
    }
    try { cur?.dispose(); } catch (e) { console.warn('[assemble] dispose failed:', e); }
    let next: AssembleSource | null = null;
    if (id && edl && edl.length) {
      next = new AssembleSource(this.shared.gl);
      next.setPlaylist(edl, loop);
      next.setFolder(folder);
    }
    if (slot === 'A') { this.assembleA = next; this.assembleIdA = id; this.assembleFilesA = files; }
    else { this.assembleB = next; this.assembleIdB = id; this.assembleFilesB = files; }
  }

  /** The live AssembleSource on a slot, if any. The renderer uses this to hand
   *  target-driven edits their matcher (which needs the corpus from the store,
   *  so it cannot be built down here). */
  assemble(slot: 'A' | 'B'): AssembleSource | null {
    return slot === 'A' ? this.assembleA : this.assembleB;
  }

  /** Per-frame clock for assemble slots, mirroring tickVideos. Only touches a
   *  playhead entry when this slot IS an assemblage — tickVideos owns the same
   *  key for video slots and must not be clobbered. */
  tickAssemble(layerIndex: number, rawDt: number, mul: number): void {
    for (const slot of ['A', 'B'] as const) {
      const a = slot === 'A' ? this.assembleA : this.assembleB;
      if (!a) continue;
      try { a.tick(rawDt, mul); } catch { /* a bad clip must not stall the frame */ }
      videoPlayheads.set(videoKey(layerIndex, slot), { time: a.position(), duration: a.totalDuration() });
    }
  }

  /** Activate/refresh/clear a native TEXT source. Called every frame by
   *  syncFromState (cheap when unchanged) : cfg carries the base state. */
  setText(
    slot: 'A' | 'B',
    cfg: { text: string; inputs: Record<string, number | number[]>; sidechain: SidechainRef | null } | null
  ): void {
    const cur = slot === 'A' ? this.textA : this.textB;
    if (!cfg) {
      if (cur) {
        cur.dispose();
        if (slot === 'A') this.textA = null;
        else this.textB = null;
      }
      return;
    }
    let src = cur;
    if (!src) {
      src = new TextSource(this.shared.gl, this.w, this.h);
      if (slot === 'A') this.textA = src;
      else this.textB = src;
    }
    src.update(cfg.text, cfg.inputs, cfg.sidechain);
  }

  /** Activate/refresh/clear a native PARAMETRIC source (audio→texture). */
  setParam(slot: 'A' | 'B', cfg: { inputs: Record<string, number | number[]> } | null): void {
    const cur = slot === 'A' ? this.paramA : this.paramB;
    if (!cfg) {
      if (cur) {
        cur.dispose();
        if (slot === 'A') this.paramA = null; else this.paramB = null;
      }
      return;
    }
    let src = cur;
    if (!src) {
      src = new ParametricSource(this.shared.gl, this.w, this.h);
      if (slot === 'A') this.paramA = src; else this.paramB = src;
    }
    src.update(cfg.inputs);
  }

  /** Activate/refresh/clear a native SILHOUETTE source (the Body camera's cutout). */
  setSilhouette(slot: 'A' | 'B', cfg: { inputs: Record<string, number | number[]> } | null): void {
    const cur = slot === 'A' ? this.silA : this.silB;
    if (!cfg) {
      if (cur) {
        cur.dispose();
        if (slot === 'A') this.silA = null; else this.silB = null;
      }
      return;
    }
    let src = cur;
    if (!src) {
      src = new SilhouetteSource(this.shared.gl, this.w, this.h);
      if (slot === 'A') this.silA = src; else this.silB = src;
    }
    src.update(cfg.inputs);
  }

  /** Activate/swap/refresh/clear a registry engine (engine/nativeGenerators.ts). */
  setNative(slot: 'A' | 'B', id: string | null, inputs: Record<string, number | number[]> | null, ops?: import('@shared/types').HandGestureLog[], src?: { modelPath?: string; modelFiles?: string[]; text?: string } | null): void {
    // A new native source links its programs as it is made : not while ISF
    // shaders compile in the background (it would wait behind them, isfAsync.ts).
    // The slot plays on what it has meanwhile.
    const cur = slot === 'A' ? this.natA : this.natB;
    if (id && cur?.id !== id && nativeGeneratorFactory(id) && !hasPrepared(this.shared.gl, id) && nativeWaits(this.shared)) return;
    const next = syncNativeSlot(slot === 'A' ? this.natA : this.natB, this.shared.gl, this.w, this.h, id, inputs, ops, src ? { path: src.modelPath, files: src.modelFiles, text: src.text } : undefined);
    if (slot === 'A') this.natA = next; else this.natB = next;
    if (nativePending(next)) this.shared.budget.deferred++; // (its programs still link : a morph waits for it)
  }

  /** A Model source's real depth (its TRUE DEPTH on and drawn), from the slot the
   *  A/B crossfade shows more : a slot faded fully out gives none. */
  modelDepth(): WebGLTexture | null {
    const hasB = this.hasB();
    const mix = hasB ? this.sourceMix : 0;
    const a = mix < 1 ? this.natA?.src.depthTexture?.() ?? null : null;
    const b = hasB && mix > 0 ? this.natB?.src.depthTexture?.() ?? null : null;
    if (a && b) return mix > 0.5 ? b : a;
    return a ?? b;
  }

  /** The 3D object this layer shows, for a Point Cloud lifting it (raised by depth) :
   *  the Model or Grid Mesh in the slot the A/B crossfade shows more (A up to 0.5),
   *  its real depth drawn on asking, TRUE DEPTH on or off. Null when that slot plays
   *  anything else (the cloud then reads the picture with the depth AI). */
  sideObject(): SideObject | null {
    const useB = this.hasB() && this.sourceMix > 0.5;
    const src = (useB ? this.natB : this.natA)?.src;
    if (!src?.askDepth) return null;
    return { depth: src.askDepth() };
  }

  /** The registry engines this layer plays, and those it is making (ids). */
  nativeIds(): string[] {
    const out: string[] = [];
    for (const n of [this.natA, this.natB]) {
      if (n) out.push(n.id);
      if (n?.next) out.push(n.next.id);
    }
    return out;
  }

  /** The slot's registry engine (pointerInput.ts : a source that takes the pointer). */
  nativeSrc(slot: 'A' | 'B'): import('./nativeGenerators').NativeGenerator | null {
    return (slot === 'A' ? this.natA : this.natB)?.src ?? null;
  }

  /** Activate/refresh/clear a native COLLAGE source (a wall of film pieces). */
  setCollage(
    slot: 'A' | 'B',
    cfg: {
      pool: import('@shared/collage').CollageClip[];
      edls: import('@shared/collage').CollageEdl[];
      inputs: Record<string, number | number[]>;
      folder?: string;
    } | null
  ): void {
    const cur = slot === 'A' ? this.collageA : this.collageB;
    if (!cfg) {
      if (cur) {
        cur.dispose();
        if (slot === 'A') this.collageA = null; else this.collageB = null;
      }
      return;
    }
    let src = cur;
    if (!src) {
      src = new CollageSource(this.shared.gl, this.w, this.h);
      if (slot === 'A') this.collageA = src; else this.collageB = src;
    }
    src.update(cfg.pool, cfg.edls, cfg.inputs, cfg.folder ?? '');
  }

  /** Sonify's Collage voice : this slot's wall (pieces + films), if it has one. */
  collageSoundInfo(slot: 'A' | 'B'): ReturnType<CollageSource['soundInfo']> {
    return (slot === 'A' ? this.collageA : this.collageB)?.soundInfo() ?? null;
  }

  /** Load/swap/clear a live CAPTURE source ('webcam' | 'screen' | 'desktop:id' |
   *  'device:id' | 'ndi:name'). `label` : the device's name as picked, so a camera
   *  that comes back under another id is found again. */
  setCapture(slot: 'A' | 'B', spec: string | null, label = ''): void {
    const curId = slot === 'A' ? this.captureIdA : this.captureIdB;
    if (spec === curId) return;
    const cur = slot === 'A' ? this.captureA : this.captureB;
    cur?.dispose();
    let next: CaptureSource | null = null;
    if (spec) {
      next = new CaptureSource(this.shared.gl);
      void next.start(spec, false, label);
    }
    if (slot === 'A') { this.captureA = next; this.captureIdA = spec; }
    else { this.captureB = next; this.captureIdB = spec; }
  }

  /** Load/swap/clear a live HIVE source (spec = 'host:port', or 'host:port#name'). */
  setHive(slot: 'A' | 'B', spec: string | null): void {
    const curId = slot === 'A' ? this.hiveIdA : this.hiveIdB;
    if (spec === curId) return;
    const cur = slot === 'A' ? this.hiveA : this.hiveB;
    cur?.dispose();
    let next: HiveSource | null = null;
    if (spec) {
      next = new HiveSource(this.shared.gl);
      next.start(spec);
    }
    if (slot === 'A') { this.hiveA = next; this.hiveIdA = spec; }
    else { this.hiveB = next; this.hiveIdB = spec; }
  }

  /** Push framing (zoom/pan/crop) to a video or capture slot. */
  setFraming(slot: 'A' | 'B', s: SourceSlot | null | undefined, index = this.index): void {
    this.index = index;
    // People is let go HERE, every sync, whenever the slot no longer asks for it
    // (turned off, a generator picked, the slot emptied, source B removed, a New /
    // Generate relay parking this layer in a free slot) : the render path only
    // reaches it for a slot that still shows a picture of the world.
    const wantPeople = !!s && (s.kind === 'video' || s.kind === 'capture') && !!s.person && s.person !== 'off';
    if (!wantPeople) this.dropPerson(slot);
    if (!s) return;
    const f: Framing = {
      zoom: s.zoom ?? 1,
      panX: s.panX ?? 0,
      panY: s.panY ?? 0,
      cropL: s.cropL ?? 0,
      cropR: s.cropR ?? 0,
      cropT: s.cropT ?? 0,
      cropB: s.cropB ?? 0,
      // under full-dome fill (a square composition) a film left on the default
      // covers the frame : stretched, a 16:9 film came out squashed
      fit: s.fit ?? defaultSourceFit(domeFill() > 0),
      feather: s.feather ?? 0,
      mirror: s.mirror ?? 'off',
      // People only where there is a picture of the world to look at.
      person: s.kind === 'video' || s.kind === 'capture' ? s.person ?? 'off' : 'off',
      personCount: s.personCount ?? 2,
      personBlur: s.personBlur ?? 0.5,
      personSoft: s.personSoft ?? 0.3
    };
    if (slot === 'A') this.framingA = f;
    else this.framingB = f;
  }

  /** Push transport params (play/speed/reverse/loop/in/out) to a video slot. */
  setVideoPlayback(slot: 'A' | 'B', s: SourceSlot | null | undefined): void {
    // Assemble slots share the transport's play/pause flag but have none of the
    // trim / direction / granulation machinery.
    const a = slot === 'A' ? this.assembleA : this.assembleB;
    if (a && s) {
      a.setPlaying(s.videoPlaying ?? true);
      // The slot's own speed multiplies the whole edit on top of each clip's
      // rate. Without this the Inspector's speed slider wrote a value nothing
      // ever read.
      a.setRate(s.videoSpeed ?? 1);
      return;
    }
    const au = slot === 'A' ? this.audioA : this.audioB;
    if (au && s) {
      au.setPlayback({
        playing: s.videoPlaying ?? true,
        speed: s.videoSpeed ?? 1,
        loop: s.videoLoop ?? true,
        inN: s.videoIn ?? 0,
        outN: s.videoOut ?? 1,
        ignoreGlobal: !!s.ignoreGlobalSpeed
      });
      if (slot === 'A') this.ownSpeedA = !!s.ignoreGlobalSpeed; else this.ownSpeedB = !!s.ignoreGlobalSpeed;
      return;
    }
    const v = slot === 'A' ? this.videoA : this.videoB;
    if (!v || !s) return;
    v.setPlayback({
      playing: s.videoPlaying ?? true,
      speed: s.videoSpeed ?? 1,
      direction: s.videoDirection ?? (s.videoReverse ? 'reverse' : 'forward'),
      loop: s.videoLoop ?? true,
      inN: s.videoIn ?? 0,
      outN: s.videoOut ?? 1,
      volume: s.videoVolume ?? 0,
      ignoreGlobal: !!s.ignoreGlobalSpeed
    });
    if (slot === 'A') this.ownSpeedA = !!s.ignoreGlobalSpeed; else this.ownSpeedB = !!s.ignoreGlobalSpeed;
    v.setGrain({
      on: s.grainOn ?? false,
      size: s.grainSize ?? 0.25,
      spray: s.grainSpray ?? 0.15,
      reverseP: s.grainReverse ?? 0.25,
      jitter: s.grainJitter ?? 0.2,
      sync: s.grainSync ?? 0
    });
  }

  /** Drive video playheads and publish them for the Inspector timeline.
   *  `rawDt` is the real frame delta; `mul` is this layer's speed × global speed
   *  (the rate over realtime) : so both scale the clip on top of its own speed. */
  // A clip that ignores the global speed plays at the layer's speed alone.
  private ownSpeedA = false;
  private ownSpeedB = false;
  /** This frame's scale on the layer's sound (the relay's hand-over envelope,
   *  Compositor.scaleLayerSound), taken by the next tickVideos. */
  soundGain = 1;
  tickVideos(layerIndex: number, rawDt: number, mulAll: number, bpm = 120, audible = true): void {
    const gain = this.soundGain;
    this.soundGain = 1;
    for (const slot of ['A', 'B'] as const) {
      const mul = (slot === 'A' ? this.ownSpeedA : this.ownSpeedB) ? this.speed : mulAll;
      const v = slot === 'A' ? this.videoA : this.videoB;
      const au = slot === 'A' ? this.audioA : this.audioB;
      const key = videoKey(layerIndex, slot);
      if (v) {
        v.setAudible(audible);
        v.setGain(gain);
        v.tick(rawDt, mul, bpm);
        videoPlayheads.set(key, { time: v.time(), duration: v.duration() });
      } else if (au) {
        // a muted layer (or another one soloed) plays on, silent
        au.setMuted(!audible);
        au.setGain(gain);
        au.tick(rawDt, mul);
        videoPlayheads.set(key, { time: au.time(), duration: au.duration() });
        audioWasAt.set(key, { url: (slot === 'A' ? this.audioIdA : this.audioIdB) ?? '', time: au.time() });
      } else {
        videoPlayheads.delete(key);
      }
      if (!au) audioWasAt.delete(key);
    }
  }

  setInput(slot: 'A' | 'B', name: string, value: number | number[]) {
    (slot === 'A' ? this.isfA : this.isfB)?.setValue(name, value);
    (slot === 'A' ? this.textA : this.textB)?.setInput(name, value); // modulation on text params
    (slot === 'A' ? this.paramA : this.paramB)?.setInput(name, value); // modulation on parametric params
    (slot === 'A' ? this.natA : this.natB)?.src.setInput(name, value); // modulation on registry engines
    (slot === 'A' ? this.silA : this.silB)?.setInput(name, value); // modulation on silhouette params
    (slot === 'A' ? this.collageA : this.collageB)?.setInput(name, value); // modulation on collage params
    (slot === 'A' ? this.audioA : this.audioB)?.setInput(name, value); // modulation on the waveform / volume
  }

  hasB(): boolean { return this.isfB !== null || this.videoB !== null || this.captureB !== null || this.hiveB !== null || this.textB !== null || this.paramB !== null || this.natB !== null || this.silB !== null || this.collageB !== null || this.assembleB !== null || this.audioB !== null || this.loopFromB !== null; }
  private hasA(): boolean { return this.isfA !== null || this.videoA !== null || this.captureA !== null || this.hiveA !== null || this.textA !== null || this.paramA !== null || this.natA !== null || this.silA !== null || this.collageA !== null || this.assembleA !== null || this.audioA !== null || this.loopFromA !== null; }

  // An empty layer (no source, no effect switched on, no trail) draws transparent
  // black every frame : a clear, a persist and a blend that changes nothing (the
  // blend mixes at alpha 0, mix(B, c, 0) is B to the bit). Once both of its
  // persisted buffers hold that black, the three passes are skipped. An
  // installation with two empty layers of four paid ~1.4 ms a frame for them at
  // 1440x810 (M2), the difference between 40 and 42 fps.
  private blankRun = 0;
  /** Skipped this frame : its texture is transparent black, its blend a no-op. */
  blankSkipped = false;
  skipBlank(): boolean {
    const blank = this.feedbackAmount === 0 && !this.hasA() && !this.hasB() &&
      !this.rackA.hasEnabled() && !this.rackB.hasEnabled() && !this.rackLayer.hasEnabled();
    this.blankRun = blank ? Math.min(this.blankRun + 1, 3) : 0;
    this.blankSkipped = this.blankRun > 2; // the two frames before wrote black into both buffers
    return this.blankSkipped;
  }

  /** Advance the layer clock and stamp it onto every renderer it owns. */
  advanceClock(dtSec: number): void {
    this.clockSec += dtSec * this.speed;
    const t = this.clockSec;
    if (this.isfA) (this.isfA as unknown as { __opsiaTimeSec?: number }).__opsiaTimeSec = t;
    if (this.isfB) (this.isfB as unknown as { __opsiaTimeSec?: number }).__opsiaTimeSec = t;
    this.rackA.setTime(t);
    this.rackB.setTime(t);
    this.rackLayer.setTime(t);
    this.rackLoop.setTime(t);
  }

  /** Draw a source (ISF generator, video frame, or native text) into its
   *  scratch target. Empty/not-yet-ready → transparent. `sidechainTex` resolves
   *  a native source's sidechain ref to a live texture (text glyph fill). */
  renderSource(slot: 'A' | 'B', sidechainTex?: (ref: SidechainRef | null | undefined) => WebGLTexture | null, sideObject?: (ref: SidechainRef) => SideObject | null) {
    const gl = this.shared.gl;
    const scratch = slot === 'A' ? this.scratchA : this.scratchB;
    const isf = slot === 'A' ? this.isfA : this.isfB;
    const video = slot === 'A' ? this.videoA : this.videoB;
    const capture = slot === 'A' ? this.captureA : this.captureB;
    const hive = slot === 'A' ? this.hiveA : this.hiveB;
    const text = slot === 'A' ? this.textA : this.textB;
    const param = slot === 'A' ? this.paramA : this.paramB;

    // A Loop source : another layer's picture (its last frame for this layer or
    // one above : a loop; this frame for one below), read as a sidechain is (a
    // muted layer still renders while it is read).
    const loopFrom = slot === 'A' ? this.loopFromA : this.loopFromB;
    if (loopFrom !== null) {
      const tex = sidechainTex ? sidechainTex({ kind: 'layer', layer: loopFrom }) : null;
      if (tex && this.shared.blitXform) {
        this.shared.blitXform(tex, scratch.fbo, { ...IDENTITY_FRAMING, fit: 'stretch' });
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, scratch.fbo);
        gl.viewport(0, 0, this.w, this.h);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      }
      return;
    }

    // Native text: rasterized glyphs × (sidechain material | solid colour).
    if (text) {
      text.render(scratch.fbo, sidechainTex ? sidechainTex(text.sidechain) : null, this.clockSec);
      return;
    }

    // Native parametric: the audio buffer rendered as raster/waveform/spectrogram.
    if (param) {
      param.render(scratch.fbo, this.clockSec); // layer clock : Speed / freeze apply
      return;
    }

    // Native silhouette : the Body camera's mask drawn as a picture.
    const sil = slot === 'A' ? this.silA : this.silB;
    if (sil) {
      sil.render(scratch.fbo, this.clockSec);
      return;
    }

    // Registry engine (Grown, the organic engines) : its own GL, on the layer clock
    // (Speed / freeze pace it).
    const nat = slot === 'A' ? this.natA : this.natB;
    if (nat && !nativeShowing(nat)) {
      // its programs still link in the background (organicGL) : nothing yet
      const g = this.shared.gl;
      g.bindFramebuffer(g.FRAMEBUFFER, scratch.fbo);
      g.clearColor(0, 0, 0, 0);
      g.clear(g.COLOR_BUFFER_BIT);
      g.bindFramebuffer(g.FRAMEBUFFER, null);
      return;
    }
    if (nat) {
      // An engine that reads the sound or another layer gets both resolved here,
      // every frame (the referenced layer's texture can change under us).
      if (nat.src.feed) {
        const ref = slot === 'A' ? this.sideRefA : this.sideRefB;
        nat.src.feed(this.shared.audioTex?.texture ?? null, sidechainTex && ref ? sidechainTex(ref) : null, ref && sideObject ? () => sideObject(ref) : undefined);
      }
      nat.src.render(scratch.fbo, this.clockSec);
      return;
    }

    // Import Audio : the sound file's waveform.
    const audio = slot === 'A' ? this.audioA : this.audioB;
    if (audio) {
      audio.render(scratch.fbo);
      return;
    }

    // Native collage: a wall of simultaneous films through the cut-up partition.
    const collage = slot === 'A' ? this.collageA : this.collageB;
    if (collage) {
      // layer clock : Speed / global speed apply. FX before shapes : the films only.
      collage.render(scratch.fbo, this.clockSec, this.collageFxFirst(slot) !== null);
      return;
    }

    // Video / live-capture / HIVE slot: upload the current frame and blit (with
    // the slot's zoom/pan/crop framing) into scratch.
    const feed = video ?? capture ?? hive ?? (slot === 'A' ? this.assembleA : this.assembleB);
    if (feed) {
      const tex = feed.upload();
      const framing = slot === 'A' ? this.framingA : this.framingB;
      const pm = this.personFor(slot, framing, video ?? capture);
      if (tex && this.shared.blitXform) {
        const flip = (feed as { flipY?: boolean }).flipY === true;
        const size = (feed as { frameSize?: () => [number, number] }).frameSize?.() ?? [0, 0];
        // The background blur reads the picture's mip chain : rebuilt each frame
        // while it is on, and switched off again after (stale mips must never be
        // sampled when the picture is drawn smaller).
        const mip = !!pm && framing.person === 'blur';
        if (mip || (slot === 'A' ? this.mipA : this.mipB)) {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
          if (mip) gl.generateMipmap(gl.TEXTURE_2D);
        }
        if (slot === 'A') this.mipA = mip; else this.mipB = mip;
        this.shared.blitXform(tex, scratch.fbo, {
          ...framing,
          flipY: flip,
          srcW: size[0],
          srcH: size[1],
          srcAspect: size[0] > 0 && size[1] > 0 ? size[0] / size[1] : 0,
          mask: pm ? pm.texture() : null
        });
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, scratch.fbo);
        gl.viewport(0, 0, this.w, this.h);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      }
      return;
    }

    if (!isf) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, scratch.fbo);
      gl.viewport(0, 0, this.w, this.h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    // Per-element audio : generators that declare `audioTex` get the shared
    // 128×2 waveform/spectrum texture, re-pushed each frame (bridge contract).
    const sid = slot === 'A' ? this.shaderIdA : this.shaderIdB;
    pushAudioTex(isf, this.shared.audioTex);
    if (sid === 'scan' && this.shared.scanMaps) pushScanMaps(isf, this.shared.scanMaps);
    // A generator that declares `sideTex` reads another layer. Keyed on the
    // declaration, like the audio texture, so there is no list to maintain.
    pushSideTex(isf, sidechainTex, slot === 'A' ? this.sideRefA : this.sideRefB, this.w, this.h);
    this.shared.redirect.redirect = scratch.fbo;
    isf.draw({ width: this.w, height: this.h });
    this.shared.redirect.redirect = null;
  }

  /** This slot's Collage when it draws its shapes AFTER its source FX (the
   *  toggle on, and FX to run); null otherwise. */
  private collageFxFirst(slot: 'A' | 'B'): CollageSource | null {
    const c = slot === 'A' ? this.collageA : this.collageB;
    const rack = slot === 'A' ? this.rackA : this.rackB;
    return c && c.fxFirst && rack.hasEnabled() ? c : null;
  }

  /** After the source rack : a Collage with FX before shapes draws its seams,
   *  contours, torn paper and holes over the processed films. */
  collageShapes(slot: 'A' | 'B', sig: WebGLTexture, chain: ChainBuffers, copy: (fbo: WebGLFramebuffer, tex: WebGLTexture) => void): WebGLTexture {
    const c = this.collageFxFirst(slot);
    if (!c) return sig;
    const scratch = slot === 'A' ? this.scratchA : this.scratchB;
    let src = sig;
    if (src === scratch.tex) {
      // Every unit passed through (an inert node) : read a copy, never the target.
      const t = chain.next();
      copy(t.fbo, scratch.tex);
      src = t.tex;
    }
    c.renderShapes(src, scratch.fbo);
    return scratch.tex;
  }

  /** One of the layer's four racks, by the FxScope kind that names it. */
  rackFor(kind: 'layer' | 'sourceA' | 'sourceB' | 'loop'): FxRack {
    return kind === 'layer' ? this.rackLayer : kind === 'sourceA' ? this.rackA : kind === 'sourceB' ? this.rackB : this.rackLoop;
  }

  /** The persisted (post-feedback) frame : what the blend stack composites.
   *  `read()`, not `out()` : persist swaps right after it draws, so by the time
   *  anything reads the layer, `out()` is the buffer from the frame BEFORE (it
   *  was : every layer reached the stack and every sidechain a frame late).
   *  Before this frame's persist, read() is the last frame : the newest there is. */
  texture(): WebGLTexture { return this.pp.read(); }

  /** PANIC : flush this layer's self-feeding buffers — the three FX racks' native
   *  nodes and the reaction-diffusion feedback ping-pong (dropped, recreated black
   *  next frame), and the per-layer `pp` (post-feedback persist) : a Loop source
   *  reads it back (its own layer, a Cross Loop), so it is not always rewritten
   *  from a fresh source. */
  flush(): void {
    this.pp.clear(this.shared.gl);
    this.rackA.flushNodes();
    this.rackB.flushNodes();
    this.rackLayer.flushNodes();
    this.rackLoop.flushNodes();
    this.delay?.reset(); // the loop's stored echoes
    this.silA?.flush(); // silhouette echoes
    this.silB?.flush();
    if (this.reagent) { this.reagent.dispose(this.shared.gl); this.reagent = null; }
    if (this.stackReagent) { this.stackReagent.dispose(this.shared.gl); this.stackReagent = null; }
  }

  /** The slot's People mask : made when People is turned on, fed the slot's
   *  current frame, let go when it is turned off or the slot shows something
   *  else. Null : People is off (or this slot has no picture of the world). */
  private personFor(slot: 'A' | 'B', f: Framing, src: VideoSource | CaptureSource | null): PersonMask | null {
    const want = !!src && !!f.person && f.person !== 'off';
    let pm = slot === 'A' ? this.personA : this.personB;
    if (!want) {
      if (pm) {
        pm.dispose();
        if (slot === 'A') this.personA = null; else this.personB = null;
      }
      return null;
    }
    if (!pm) {
      pm = new PersonMask(this.shared.gl, `${this.index}${slot}`);
      if (slot === 'A') this.personA = pm; else this.personB = pm;
    }
    // A layer can move to another index (the New / Generate relay) : the readout follows.
    pm.setKey(`${this.index}${slot}`);
    // Another clip or camera in the same slot : the old silhouette must not linger.
    pm.setOwner(src);
    pm.setPeople(f.personCount ?? 2);
    pm.feed(src!.personFrame());
    return pm;
  }

  private dropPerson(slot: 'A' | 'B'): void {
    const pm = slot === 'A' ? this.personA : this.personB;
    if (!pm) return;
    pm.dispose();
    if (slot === 'A') this.personA = null; else this.personB = null;
  }

  /** Release every GL resource this layer owns (renderers, racks, buffers).
   *  `parkAs` : this layer's index when the whole engine is rebuilt, its films
   *  then parked for the next engine (parkVideo) instead of let go. */
  /** Free everything but the picture targets, handed back for a new layer
   *  (a live transition's next fresh scene : no allocation mid-show). */
  disposeKeepTargets(): LayerTargets {
    this.keepTargets = true;
    try { this.dispose(); } finally { this.keepTargets = false; }
    return { pp: this.pp, scratchA: this.scratchA, scratchB: this.scratchB };
  }
  private keepTargets = false;

  dispose(parkAs = -1): void {
    const gl = this.shared.gl;
    this.personA?.dispose();
    this.personB?.dispose();
    this.personA = null;
    this.personB = null;
    this.isfA?.cleanup();
    this.isfB?.cleanup();
    if (parkAs >= 0 && this.videoA && this.mediaIdA) parkVideo(videoKey(parkAs, 'A'), this.mediaIdA, this.videoA);
    else this.videoA?.dispose();
    if (parkAs >= 0 && this.videoB && this.mediaIdB) parkVideo(videoKey(parkAs, 'B'), this.mediaIdB, this.videoB);
    else this.videoB?.dispose();
    this.videoA = null;
    this.videoB = null;
    this.audioA?.dispose();
    this.audioB?.dispose();
    this.assembleA?.dispose();
    this.assembleB?.dispose();
    this.collageA?.dispose();
    this.collageB?.dispose();
    this.captureA?.dispose();
    this.captureB?.dispose();
    this.hiveA?.dispose();
    this.hiveB?.dispose();
    this.textA?.dispose();
    this.textB?.dispose();
    this.paramA?.dispose();
    this.paramB?.dispose();
    disposeNativeSlot(this.natA);
    disposeNativeSlot(this.natB);
    this.natA = null;
    this.natB = null;
    this.silA?.dispose();
    this.silB?.dispose();
    this.rackA.dispose();
    this.rackB.dispose();
    this.rackLayer.dispose();
    this.rackLoop.dispose();
    this.delay?.dispose();
    this.delay = null;
    if (!this.keepTargets) {
      this.pp.dispose(gl);
      disposeTarget(gl, this.scratchA);
      disposeTarget(gl, this.scratchB);
    }
    this.reagent?.dispose(gl);
    this.stackReagent?.dispose(gl);
    this.means?.dispose(gl);
    this.means = null;
  }
}

// the output transform's rotation (index 3) is an angle : glided the short way
const OUTX_WRAP = [0, 0, 0, 360, 0];

export class Compositor {
  gl: WebGL2RenderingContext;
  layers: ISFLayer[] = [];
  masterRack: FxRack;
  // Background slab : the ground under the stack: one generator + its own FX
  // rack + its own slow clock, composited first (blend 'normal').
  private bgIsf: ISFRenderer | null = null;
  // The background slab can host the NATIVE generators too (Collage's wall of
  // films, Parametric's audio raster). They are TS classes, not ISF, so they
  // bypass bgIsf entirely and draw straight into bgScratch. Without this they
  // appeared in the background picker and rendered nothing at all.
  private bgCollage: CollageSource | null = null;
  private bgParam: ParametricSource | null = null;
  private bgNat: NativeSlot | null = null; // registry engine on the slab
  private bgShaderId: string | null = null;
  private bgTextWarned = false;
  private bgRack: FxRack;
  private bgScratch!: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  private bgClockSec = 0;
  private bgOpacity = 0;
  private bgSpeed = 0.25;
  private bgDepth = 0;
  private bgIsolate = false; // GROUP mode : the 4 layers composite as their own group over it (GROUP_FS)
  private bgNativeSource: { render(fbo: WebGLFramebuffer, clockSec?: number): void } | null = null;
  private depthShadow: DepthShadow | null = null;
  // Finalizer output stage (shape + outside fill), applied last.
  private outputShape: OutputShape | null = null;
  private bgFill!: { fbo: WebGLFramebuffer; tex: WebGLTexture }; // stable copy of the bg for the fill
  // The Background's extra working pair (made on first need) : the layers'
  // group in GROUP mode, layer 1's two takes in BLEND mode under a faded
  // Background, the outside fill before the master stages. And a 1×1 black.
  private bgWork: PingPong | null = null;
  private black1: WebGLTexture | null = null;
  private groupProg!: WebGLProgram;
  private uGBg!: WebGLUniformLocation;
  private uGGrp!: WebGLUniformLocation;
  private fzShape = 0;
  private fzSize = 0.7;
  private fzAngle = 0;
  private fzPosX = 0;
  private fzPosY = 0;
  private fzBgSrc = 0; // raw outBgSource (0 colour · 1 bg layer)
  private fzBgColor: number[] = [0, 0, 0];
  private fzDepth = 0; // shape drop-shadow onto the fill (float-over feel)
  private fzShadowAngle = -0.98; // direction the shape's shadow falls
  private fzPersp = 0; // perspective projection of the cast shadow
  private fzFeather = 0; // soft edge (0 = crisp)
  private fzPost = false; // measured after the projection warp (outputShape.ts)
  private fzTilt = 0; // the shape's plane leaned back / forward (radians)
  private fzTurn = 0; // ... swung left / right
  // After the warp : the warp's homography and the projector's proportions (App
  // pushes them each frame : setShapeWarp). Identity while no warp is on.
  private shapeWarpM: Float32Array = warpHomography([0, 0, 1, 0, 1, 1, 0, 1]);
  private shapeWarpKey = '';
  private shapeProjAspect = 0;
  private fzInstId: string | null = null; // the pinned finalizer's instance id

  // Strobe-safety limiter : counts flashes per second on the FINAL presented frame
  // and holds only the regions that strobe (photosensitive safety). 0 = off.
  // Applied last, before present.
  private strobeLimiter: StrobeLimiter | null = null;
  private strobeSafe = 0;
  /** Flash-safety amount 0..1 (0 = off). Higher = fewer flashes pass before it
   *  engages, and a narrower band once it does. */
  setStrobeSafe(v: number): void { this.strobeSafe = v; }
  /** Test hook : engaged windows + lowest cell alpha of the flash limiter. */
  strobeDebug(): { windows: number; minAlpha: number } | null {
    return this.strobeLimiter ? this.strobeLimiter.debugEngaged() : null;
  }
  /** The Cameraless draw clock's tick count while the stage runs, -1 when it's
   *  skipped : the Superimposition flicker re-rolls on these drawn frames. */
  filmTickSerial(): number {
    return this.cfRan && this.cameraless ? this.cameraless.tickSerial() : -1;
  }
  private cfRan = false; // the Cameraless stage ran last frame
  // Cameraless / direct-film stage (after outputShape, before xfade). Params live
  // on the Finalizer (cf* ← film* inputs), applied natively like the fz* shaper.
  private cameraless: Cameraless | null = null;
  private cfHold = 0; // 0 off · 1 film-hold · 2 freeze
  private cfRate = 8;
  private cfJitter = 0.3;
  private cfBoil = 0.35;
  private cfFlutter = 0.2;
  private cfBlank = 0;
  private cfBlankMode = 0;
  private cfGranule = 0;
  private cfSplice = 0;
  private cfGrab = 0; // filmGrab event (momentary 0/1) : re-draw / re-freeze on its rising edge
  private cfGrabPrev = 0;
  // Film damage (dust, fibres, scratches) : its own stage right after
  // Cameraless, on whenever any of it is up (Film Hold or not). fd* ← film* inputs.
  private filmDamage: FilmDamage | null = null;
  private fdDust = 0;
  private fdScratch = 0;
  private fdGauge = 1; // 0 35 mm · 1 16 mm · 2 Super 8
  private fdDirt = 0; // 0 print · 1 mixed · 2 negative
  private fdBurst = 0; // filmBurst event (momentary 0/1) : a dirt burst on its rising edge
  private fdBurstPrev = 0;
  private pbrLib: PbrLib | null = null; // Context PBR material maps (lazy)
  // The material Feel's Texture lays the picture on while the session's Context
  // has none (0 : none; set each frame by the field macros, used the next).
  private feelMaterial = 0;
  setFeelMaterial(idx: number): void {
    this.feelMaterial = Math.max(0, Math.round(idx));
  }
  // Outside fill = the Background slab, only meaningful with a shape active.
  private get fzBgLayer(): boolean {
    return this.fzShape > 0 && this.fzBgSrc === 1;
  }
  private shared: SharedGL;
  private chain: ChainBuffers;
  private mixTarget: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  // Off-chain hold for source A's post-rack signal while source B's rack runs
  // (both racks share one ChainBuffers, so B could otherwise clobber A).
  private abHold!: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  // The layer's new frame parked while its Loop rack runs through the chain.
  private loopHold!: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  // Dedicated dry/wet ping-pong for per-FX opacity (kept off the main chain).
  private fxOpac: [{ fbo: WebGLFramebuffer; tex: WebGLTexture }, { fbo: WebGLFramebuffer; tex: WebGLTexture }] | null = null;
  private fxOpacI = 0;
  // Scene crossfade (Randomize / scene morph). `snapshot` always holds the last
  // presented frame; when a morph begins we freeze it and dissolve into the new
  // scene over `xfadeMs`, so even a structural change (new shaders) morphs.
  private snapshot!: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  private xfadeTarget!: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  private xfadeActive = false;
  private xfadeStartMs = -1;
  private xfadeMs = 0;
  private xfadeK = 0; // the dissolve / handover's linear progress this frame
  // Session change (beginSceneChange) : the frozen frame is HELD, not dissolved,
  // until the new composition has no deferred loads two frames running.
  private sceneHold = false;
  private sceneHoldSince = -1;
  private sceneSettled = 0;
  // A shaped scene transition (beginTransition, shared/transition.ts) : the same
  // hold as a session change, then the kept frame handed over to the new picture
  // through a wipe / iris / slide / zoom / turn / crumble / scan / pattern
  // (engine/transition.ts) instead of a dissolve. Null = a plain dissolve.
  private trans: Transition | null = null;
  private transSeed = 0;
  private transStage: TransitionStage | null = null;
  // The texture presented last frame : snapshotted into `snapshot` the moment a
  // crossfade begins (so no per-frame blit in the steady state).
  private lastPresent: WebGLTexture | null = null;
  // Black (black.ts) : how much of the finished frame leaves (1 all, 0 black),
  // set by the loop every frame; its target is made on first use and let go a
  // while after the show is back (a 4096 dome's is 128 MB)
  private blackLevel = 1;
  private blackTarget: { fbo: WebGLFramebuffer; tex: WebGLTexture } | null = null;
  private blackIdleSince = -1;
  // Fulldome : when a config is set, the present pass renders a square
  // domemaster from the flat composite and the CANVAS becomes that master (so
  // recording, stills, NDI / Spout and the output stream all carry the dome).
  // `lastPresent` stays the FLAT composite : snapshots, vision and sonify read it.
  private dome: DomeStage | null = null;
  private domeCfg: DomeConfig | null = null;
  // The Finalizer's grain, which the dome stage draws after the mapping while the
  // dome is on (film / digital : the Finalizer leaves them out then, DOME_GRAIN).
  private domeGrain: DomeGrain = { amount: 0, character: 1, size: 1.5, chroma: 0, alpha: 1 };
  private domeGrainOpac = 1; // the Finalizer unit's dry / wet
  // Output transform (flat output only) : the finished frame moved as one
  // picture. `outTex` is what the canvas and every capture show while it is
  // active; `lastPresent` stays the unmoved frame (crossfade and freeze copies,
  // vision, depth and Sonify read it, so a spinning output is not "motion").
  private outX: OutXformStage | null = null;
  private outXCfg: OutXform = OUT_IDENTITY;
  private outXSpin = 0; // spin integrated so far, degrees
  // Slide and glide (shared/glide.ts) : offset x / y, scale, rotate, spin on
  // their way to the set values, and the transform drawn from them
  private outXGlide: Glider = makeGlider(5);
  private outXGlided: OutXform = OUT_IDENTITY;
  private outXTarget = [0, 0, 1, 0, 0];
  private outTex: WebGLTexture | null = null;
  private domeTex: WebGLTexture | null = null;
  // Monomedia "freeze" drop: hold the last presented frame on screen (the
  // sequencer's freeze-style punctuation). Captured into `snapshot` on the first
  // frozen frame; safe because monomedia recalls are hard cuts (no xfade).
  private freezeActive = false;
  private freezeCaptured = false;
  // Global time multiplier (1/64×…64×) : scales every visual clock.
  private globalSpeed = 1;
  private blendProg: WebGLProgram;
  private persistProg: WebGLProgram;
  private mixProg: WebGLProgram;
  private copyProg: WebGLProgram;
  private flattenProg: WebGLProgram;
  private uFTex: WebGLUniformLocation;
  private vao: WebGLVertexArrayObject;
  private quadBuf: WebGLBuffer;    // the fullscreen-triangle vertex buffer
  private acc: PingPong;            // accumulator for the layer stack
  private uBase: WebGLUniformLocation; private uTop: WebGLUniformLocation;
  private uBState!: WebGLUniformLocation;
  private uMode: WebGLUniformLocation; private uOpac: WebGLUniformLocation;
  private uMask: Record<string, WebGLUniformLocation | null> = {};
  // an effect unit's blend and area (FXMIX_FS) : its program and uniforms
  private fxMixProg: WebGLProgram | null = null;
  private uFxMix: Record<string, WebGLUniformLocation | null> = {};
  private uPSrc: WebGLUniformLocation; private uPPrev: WebGLUniformLocation;
  private uPAmt: WebGLUniformLocation;
  private uPMode: WebGLUniformLocation;
  private uPRoom: WebGLUniformLocation;
  private uMA: WebGLUniformLocation; private uMB: WebGLUniformLocation;
  private uMX: WebGLUniformLocation; private uMMode: WebGLUniformLocation;
  private uMBHue!: WebGLUniformLocation; private uMState!: WebGLUniformLocation;
  private uMMeans!: WebGLUniformLocation;
  // The A/B sources' colors (abHarmony.ts MEANS_FS) : each layer's own 3 x 1
  // ping-pong (ISFLayer.means), written just before its mix when its harmony or
  // the Mixer's swatches need it. meansTarget is never written : the blank the
  // mix samples where a layer has no measure (harmony off : never read then).
  private meansProg!: WebGLProgram;
  private uMeA!: WebGLUniformLocation; private uMeB!: WebGLUniformLocation;
  private uMePrev!: WebGLUniformLocation; private uMeRate!: WebGLUniformLocation;
  private uMeHarm!: WebGLUniformLocation;
  private meansTarget!: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  // Consume/Reagent competition-field update program.
  private reagentProg!: WebGLProgram;
  private uRA!: WebGLUniformLocation; private uRB!: WebGLUniformLocation;
  private uRState!: WebGLUniformLocation; private uRTexel!: WebGLUniformLocation;
  private uRRate!: WebGLUniformLocation;
  private uCTex: WebGLUniformLocation;
  private xformProg!: WebGLProgram;
  private uXTex!: WebGLUniformLocation; private uXZoom!: WebGLUniformLocation;
  private uXPan!: WebGLUniformLocation; private uXCrop!: WebGLUniformLocation; private uXFlip!: WebGLUniformLocation | null;
  private uX: Record<string, WebGLUniformLocation | null> = {};
  private blankMask: WebGLTexture | null = null;
  // Projection warp present pass.
  private warpProg!: WebGLProgram;
  private warpVao!: WebGLVertexArrayObject;
  private warpBuf!: WebGLBuffer;
  private uWTex!: WebGLUniformLocation; private uWGrid!: WebGLUniformLocation; private uWFeather!: WebGLUniformLocation;
  private warpFeather = 0;
  private warpVertsW = 0; // the canvas size the quad was built for (its margin is in pixels)
  private warpVertsH = 0;
  private warpActive = false;
  private warpGridOn = false;
  private warpCorners: number[] = [];
  private modeIndex: Record<BlendMode, number> = {
    normal: 0, add: 1, subtract: 2, multiply: 3, screen: 4, overlay: 5,
    softlight: 6, hardlight: 7, darken: 8, lighten: 9, difference: 10,
    exclusion: 11, dodge: 12, burn: 13, wrap: 14, weave: 15, lumakey: 16, consume: 17,
    lightercolor: 18, '50add': 19
  };

  constructor(public canvas: HTMLCanvasElement, public w = 1920, public h = 1080) {
    // preserveDrawingBuffer so canvas.captureStream() (the output-window mirror)
    // reliably reads the frame instead of capturing black after the buffer swap.
    // No multisampling and no depth buffer : every pass is a full-screen draw, so
    // they bought nothing, and at a 4096² dome master the default framebuffer's
    // 4× MSAA colour + depth cost hundreds of MB of video memory (measured).
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })!;
    if (!gl) throw new Error('WebGL2 unavailable');
    // RGBA16F render targets need this : without it every FBO is incomplete and
    // the whole engine renders black. Surface it rather than fail silently.
    if (!gl.getExtension('EXT_color_buffer_float')) {
      console.error('[Compositor] EXT_color_buffer_float unavailable : float render targets will fail (black output)');
    }
    this.gl = gl;
    // (before anything links on it : the launch draws every program once, drawWarm.ts)
    trackDraws(gl);
    const wrapped = makeRedirectableGL(gl);
    this.shared = { gl, rgl: wrapped.gl, redirect: wrapped.state, budget: { n: 0, until: 0, deferred: 0 } };
    this.shared.isf = IsfLoader.forGL(wrapped.gl); // (kept across an engine rebuild : its warm programs too)
    warmCaptureFormats(gl); // (linked now, never while a scene compiles : frameCapture.ts)
    try { warmCollageGL(gl); } catch (e) { console.warn('[collage] warm', e); }
    try { warmParametric(gl); } catch (e) { console.warn('[parametric] warm', e); }
    try { warmNodeGL(gl); } catch (e) { console.warn('[convNode] warm', e); }
    try { warmLoopDelay(gl); warmAudioSource(gl); warmTextSource(gl); } catch (e) { console.warn('[warm]', e); }
    setTimeout(() => { try { warmStrataPlace(); } catch { /* best-effort */ } }, 4000);
    try { this.transStage = new TransitionStage(gl); } catch (e) { console.warn('[transition] warm', e); }
    // the Finalizer's film stages : a live transition's fresh scene makes its own
    // (their programs are shared : sharedProgram.ts)
    try { new Cameraless(gl).dispose(); new FilmDamage(gl).dispose(); } catch (e) { console.warn('[film] warm', e); }
    this.shared.scanMaps = (idx) => {
      if (!this.pbrLib) this.pbrLib = new PbrLib(this.gl);
      return this.pbrLib.get(idx);
    };

    const quad = new Float32Array([-1,-1, 3,-1, -1,3]); // fullscreen triangle
    this.vao = gl.createVertexArray()!; gl.bindVertexArray(this.vao);
    const buf = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    this.quadBuf = buf;
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // Leave the default VAO for the ISF runtime : it sets up its own attribute
    // state there (WebGL1-style). Our passes bind this.vao explicitly.
    gl.bindVertexArray(null);

    this.blendProg = compile(gl, QUAD_VS, BLEND_FS);
    this.uBase = gl.getUniformLocation(this.blendProg, 'base')!;
    this.uTop  = gl.getUniformLocation(this.blendProg, 'top')!;
    this.uBState = gl.getUniformLocation(this.blendProg, 'uState')!;
    this.uMode = gl.getUniformLocation(this.blendProg, 'mode')!;
    this.uOpac = gl.getUniformLocation(this.blendProg, 'opacity')!;
    for (const n of ['mMode', 'mInvert', 'mSoft', 'mLumaLo', 'mLumaHi', 'mAngle', 'mPos', 'mCx', 'mCy', 'mSize', 'mAspect', 'mRound']) {
      this.uMask[n] = gl.getUniformLocation(this.blendProg, n);
    }

    this.persistProg = compile(gl, QUAD_VS, PERSIST_FS);
    this.uPSrc  = gl.getUniformLocation(this.persistProg, 'src')!;
    this.uPPrev = gl.getUniformLocation(this.persistProg, 'prev')!;
    this.uPAmt  = gl.getUniformLocation(this.persistProg, 'amount')!;
    this.uPMode = gl.getUniformLocation(this.persistProg, 'mode')!;
    this.uPRoom = gl.getUniformLocation(this.persistProg, 'room')!;

    this.mixProg = compile(gl, QUAD_VS, MIX_FS);
    this.uMA = gl.getUniformLocation(this.mixProg, 'a')!;
    this.uMB = gl.getUniformLocation(this.mixProg, 'b')!;
    this.uMX = gl.getUniformLocation(this.mixProg, 'x')!;
    this.uMMode = gl.getUniformLocation(this.mixProg, 'mode')!;
    this.uMBHue = gl.getUniformLocation(this.mixProg, 'harm')!;
    this.uMState = gl.getUniformLocation(this.mixProg, 'uState')!;
    this.uMMeans = gl.getUniformLocation(this.mixProg, 'uMeans')!;
    this.meansProg = compile(gl, QUAD_VS, MEANS_FS);
    this.uMeA = gl.getUniformLocation(this.meansProg, 'a')!;
    this.uMeB = gl.getUniformLocation(this.meansProg, 'b')!;
    this.uMePrev = gl.getUniformLocation(this.meansProg, 'prev')!;
    this.uMeRate = gl.getUniformLocation(this.meansProg, 'rate')!;
    this.uMeHarm = gl.getUniformLocation(this.meansProg, 'harm')!;
    this.meansTarget = makeTarget(gl, 3, 1);

    this.reagentProg = compile(gl, QUAD_VS, REAGENT_FS);
    this.uRA = gl.getUniformLocation(this.reagentProg, 'a')!;
    this.uRB = gl.getUniformLocation(this.reagentProg, 'b')!;
    this.uRState = gl.getUniformLocation(this.reagentProg, 'uState')!;
    this.uRTexel = gl.getUniformLocation(this.reagentProg, 'uTexel')!;
    this.uRRate = gl.getUniformLocation(this.reagentProg, 'uRate')!;

    this.copyProg = compile(gl, QUAD_VS, COPY_FS);
    this.uCTex = gl.getUniformLocation(this.copyProg, 'tex')!;
    this.flattenProg = compile(gl, QUAD_VS, FLATTEN_FS);
    this.uFTex = gl.getUniformLocation(this.flattenProg, 'tex')!;
    this.groupProg = compile(gl, QUAD_VS, GROUP_FS);
    this.uGBg = gl.getUniformLocation(this.groupProg, 'bg')!;
    this.uGGrp = gl.getUniformLocation(this.groupProg, 'grp')!;

    this.xformProg = compile(gl, QUAD_VS, XFORM_FS);
    this.uXTex = gl.getUniformLocation(this.xformProg, 'tex')!;
    this.uXZoom = gl.getUniformLocation(this.xformProg, 'zoom')!;
    this.uXPan = gl.getUniformLocation(this.xformProg, 'pan')!;
    this.uXCrop = gl.getUniformLocation(this.xformProg, 'crop')!;
    this.uXFlip = gl.getUniformLocation(this.xformProg, 'flipY');
    for (const n of ['maskTex', 'fit', 'aspectK', 'featherPx', 'mirror', 'person', 'pThresh', 'pSoft', 'pBlur', 'texel'])
      this.uX[n] = gl.getUniformLocation(this.xformProg, n);
    // People with no mask yet : a 1×1 "nobody" (never sampled while People is off).
    this.blankMask = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.blankMask);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    // Warp present pass : its own VAO with a 6-vertex (2-triangle) quad, each
    // vertex (x,y, u*q,v*q,q) = 5 floats, re-uploaded when the corners move.
    this.warpProg = compile(gl, WARP_VS, WARP_FS);
    this.uWTex = gl.getUniformLocation(this.warpProg, 'tex')!;
    this.uWGrid = gl.getUniformLocation(this.warpProg, 'grid')!;
    this.uWFeather = gl.getUniformLocation(this.warpProg, 'feather')!;
    const wpos = gl.getAttribLocation(this.warpProg, 'pos');
    const wuvq = gl.getAttribLocation(this.warpProg, 'uvq');
    this.warpVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.warpVao);
    this.warpBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.warpBuf);
    gl.bufferData(gl.ARRAY_BUFFER, 30 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(wpos);
    gl.vertexAttribPointer(wpos, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(wuvq);
    gl.vertexAttribPointer(wuvq, 3, gl.FLOAT, false, 20, 8);
    gl.bindVertexArray(null);

    this.acc = new PingPong(gl, w, h);
    this.chain = new ChainBuffers(gl, w, h);
    this.mixTarget = makeTarget(gl, w, h);
    this.abHold = makeTarget(gl, w, h);
    this.loopHold = makeTarget(gl, w, h);
    this.bgScratch = makeTarget(gl, w, h);
    this.bgFill = makeTarget(gl, w, h);
    this.snapshot = makeTarget(gl, w, h);
    this.xfadeTarget = makeTarget(gl, w, h);
    this.fxOpac = [makeTarget(gl, w, h), makeTarget(gl, w, h)];
    // Now that the blend program + its uniforms exist, expose the dry/wet mix
    // to the racks. Alternating the two targets guarantees dst ≠ dry.
    this.shared.blendDryWet = (dry, wet, opacity) => {
      this.fxOpacI = 1 - this.fxOpacI;
      const t = this.fxOpac![this.fxOpacI];
      this.blendInto(t.fbo, dry, wet, 'normal', opacity);
      return t.tex;
    };
    // An effect unit's blend and area : linked once per context (sharedProgram :
    // an engine rebuild takes it as it is) and drawn once now, so a unit's first
    // blend or area during play reuses a warm program (a first draw costs the
    // driver hundreds of ms : the transition rule).
    try {
      this.fxMixProg = sharedProgram(gl, QUAD_VS, FXMIX_FS, 'fxmix');
      for (const n of ['dry', 'wet', 'side', 'uState', 'mode', 'area', 'inv', 'k', 'aP', 'soft', 'aspect'])
        this.uFxMix[n] = gl.getUniformLocation(this.fxMixProg, n);
      this.shared.blendUnit = (dry, wet, u, side) => {
        // consume : the unit's own field, the effect eating toward 1 (it starts
        // all picture, as a layer's starts all stack)
        let field: WebGLTexture | null = null;
        if (u.shownBlend === 17) {
          if (!u.reagent || u.reagent.w !== this.w || u.reagent.h !== this.h) {
            u.reagent?.dispose(gl);
            u.reagent = new PingPong(gl, this.w, this.h);
          }
          field = this.stepReagent(u.reagent, wet, dry, 0.5);
        }
        this.fxOpacI = 1 - this.fxOpacI;
        const t = this.fxOpac![this.fxOpacI];
        this.fxMixInto(t.fbo, dry, wet, u, side, field);
        return t.tex;
      };
      // (every area once, each with a blend : a few full-frame draws, once)
      for (let a = 1; a <= 4; a++) {
        const warm: UnitMix = { opacity: 0.5, ba: { ...BA_DEFAULT, area: a }, shownBlend: a === 4 ? 10 : 4, shownArea: a, shownInv: a & 1 };
        this.fxMixInto(this.fxOpac[0].fbo, this.fxOpac[1].tex, this.fxOpac[1].tex, warm, a === 4 ? this.fxOpac[1].tex : null);
      }
    } catch (e) { console.warn('[fxmix] warm', e); }
    this.shared.blit = (src, dstFbo) => this.copyInto(dstFbo, src);
    this.shared.blitXform = (src, dstFbo, f) => {
      gl.bindVertexArray(this.vao);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dstFbo);
      gl.viewport(0, 0, this.w, this.h);
      gl.useProgram(this.xformProg);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(this.uXTex, 0);
      gl.uniform1f(this.uXZoom, f.zoom);
      gl.uniform2f(this.uXPan, f.panX, f.panY);
      gl.uniform4f(this.uXCrop, f.cropL, f.cropR, f.cropT, f.cropB);
      gl.uniform1f(this.uXFlip, f.flipY ? 1 : 0);
      const u = this.uX;
      gl.uniform1i(u.fit, f.fit === 'cover' ? 1 : f.fit === 'contain' ? 2 : 0);
      gl.uniform1f(u.aspectK, f.srcAspect && f.srcAspect > 0 ? f.srcAspect / (this.w / this.h) : 0);
      gl.uniform1f(u.featherPx, Math.max(0, f.feather ?? 0) * this.h);
      const mi = f.mirror;
      gl.uniform2f(u.mirror, mi === 'x' || mi === 'xy' ? 1 : 0, mi === 'y' || mi === 'xy' ? 1 : 0);
      // People : no mask yet → off (the picture as it is) until the first arrives.
      const mode = f.mask ? PERSON_MODE[f.person ?? 'off'] ?? 0 : 0;
      gl.uniform1i(u.person, mode);
      const soft = Math.max(0, Math.min(1, f.personSoft ?? 0.3));
      gl.uniform1f(u.pThresh, 0.5);
      gl.uniform1f(u.pSoft, 0.02 + soft * 0.45);
      gl.uniform1f(u.pBlur, Math.max(0, Math.min(1, f.personBlur ?? 0.5)));
      gl.uniform2f(u.texel, 1 / Math.max(1, f.srcW || this.w), 1 / Math.max(1, f.srcH || this.h));
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, f.mask ?? this.blankMask); gl.uniform1i(u.maskTex, 1);
      gl.activeTexture(gl.TEXTURE0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    };
    this.masterRack = new FxRack(this.shared);
    this.masterRack.flatten = (tex) => this.flattenMaster(tex);
    this.bgRack = new FxRack(this.shared);
    for (let i = 0; i < 4; i++) this.layers.push(new ISFLayer(this.shared, w, h));
  }

  /** Global time multiplier (1/64×…64×) : scales the master + layer clocks. */
  setGlobalSpeed(x: number): void {
    this.globalSpeed = Math.max(1 / 64, Math.min(64, x));
  }

  /** Begin dissolving the frozen last frame into the new scene over `ms`.
   *  Driven by the render loop from a morph (Randomize / scene recall). Called
   *  BEFORE this frame's render(), while `lastPresent` still holds the previous
   *  (old-scene) frame : snapshot it here rather than blitting every frame. */
  beginCrossfade(ms: number): void {
    if (ms <= 20) return;
    this.endOutgoing(); // (a live transition cut short : the frame on screen from here)
    this.trans = null;
    // (Already showing the snapshot : a hold or a dissolve in progress. Never copy
    // a texture into its own framebuffer.)
    if (this.lastPresent && this.lastPresent !== this.snapshot.tex) this.copyInto(this.snapshot.fbo, this.lastPresent);
    this.xfadeActive = true;
    this.xfadeStartMs = -1; // stamped on the next render (loop clock)
    this.xfadeMs = ms;
  }

  /** A whole new composition (a session loaded, New) : hold the frame on screen
   *  still while the new one compiles (its shaders take their turns in the
   *  per-frame budget : seconds for a big session, during which unready layers
   *  would keep playing the OLD session), then dissolve into it over `ms`.
   *  Called before this frame's syncFromState, like beginCrossfade. */
  beginSceneChange(ms: number): void {
    this.trans = null;
    if (!this.lastPresent) return; // nothing on screen yet (the launch restore)
    if (this.shared.isf?.background && ms >= LIVE_CHANGE_MS) {
      // LIVE : the scene on screen keeps rendering while it dissolves into the
      // new one (the outgoing scene, as for a shaped transition : render)
      this.endOutgoing();
      this.outgoing = this.detachScene();
      this.xfadeActive = true;
      this.xfadeStartMs = -1;
      this.xfadeMs = ms;
      this.xfadeK = 0;
      this.sceneHold = false;
      return;
    }
    if (this.lastPresent !== this.snapshot.tex) this.copyInto(this.snapshot.fbo, this.lastPresent);
    this.xfadeActive = true;
    this.xfadeStartMs = -1;
    this.xfadeMs = Math.max(40, ms);
    this.xfadeK = 0;
    this.sceneHold = true;
    this.sceneHoldSince = -1;
    this.sceneSettled = 0;
  }

  /** A scene transition with a shape : like beginSceneChange (the frame on
   *  screen held still until the new composition has compiled), then the kept
   *  frame handed over to the new, live picture over `ms` through `t`'s shape
   *  (engine/transition.ts). A dissolve is beginSceneChange itself. Called before
   *  this frame's syncFromState. A new one mid-way starts from the frame on
   *  screen (the half-handed-over one). */
  beginTransition(t: Transition, ms: number): void {
    if (t.kind === 'dissolve') { this.beginSceneChange(ms); return; }
    if (!this.lastPresent) return;
    if (this.shared.isf?.background) {
      // LIVE : the scene on screen keeps rendering as the outgoing side, the new
      // one starts in fresh layers, both composited through the shape (render).
      // (a transition begun before the last one ended : that one's outgoing goes,
      // its incoming becomes this one's outgoing)
      this.endOutgoing();
      this.outgoing = this.detachScene();
      this.xfadeActive = true;
      this.xfadeStartMs = -1;
      this.xfadeMs = Math.max(40, ms);
      this.xfadeK = 0;
      this.sceneHold = false;
    } else this.beginSceneChange(ms);
    this.trans = t;
    this.transSeed = Math.floor(Math.random() * 64);
    // Compile and draw it once now, while the frame on screen is held : the
    // first handover of a run otherwise paid its compile on its first frame
    // (a dropped frame or two, measured)
    if (!this.transStage) {
      try {
        const gl = this.gl;
        this.transStage = new TransitionStage(gl);
        gl.bindVertexArray(this.vao);
        this.transStage.render(this.xfadeTarget.fbo, this.snapshot.tex, this.snapshot.tex, this.w, this.h, t, 0, 0, 0);
        gl.bindVertexArray(null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      } catch (e) {
        console.error((e as Error).message);
        this.trans = null;
      }
    }
  }

  // ── The live outgoing scene (shaped transitions) ──────────────────────────
  // Everything one composition plays : swapped as a whole between the engine
  // and `outgoing` while a shaped transition runs, so the outgoing scene goes
  // on rendering (its sources, effects, feedback, film stages) and the incoming
  // one plays in fresh layers beside it.
  private static readonly SCENE_KEYS = [
    'layers', 'masterRack', 'bgRack', 'bgIsf', 'bgCollage', 'bgParam', 'bgNat', 'bgShaderId',
    'bgClockSec', 'bgOpacity', 'bgSpeed', 'bgDepth', 'bgIsolate', 'bgNativeSource', 'masterClockSec',
    'fzShape', 'fzSize', 'fzAngle', 'fzPosX', 'fzPosY', 'fzBgSrc', 'fzBgColor', 'fzDepth', 'fzShadowAngle',
    'fzPersp', 'fzFeather', 'fzPost', 'fzTilt', 'fzTurn', 'fzInstId',
    'cameraless', 'cfRan', 'cfHold', 'cfRate', 'cfJitter', 'cfBoil', 'cfFlutter', 'cfBlank', 'cfBlankMode',
    'cfGranule', 'cfSplice', 'cfGrab', 'cfGrabPrev',
    'filmDamage', 'fdDust', 'fdScratch', 'fdGauge', 'fdDirt', 'fdBurst', 'fdBurstPrev', 'domeGrain', 'domeGrainOpac'
  ] as const;
  private outgoing: Record<string, unknown> | null = null;
  private outLive: { fbo: WebGLFramebuffer; tex: WebGLTexture } | null = null;
  // The double render over budget (frames past OUT_SLOW_MS) : the outgoing side
  // renders every other frame then, still moving (its clocks keep the full time).
  private outSlow = 0;
  private outSkip = false;
  private outDt = { raw: 0, sec: 0 };

  private swapScene(o: Record<string, unknown>): void {
    const self = this as unknown as Record<string, unknown>;
    for (const k of Compositor.SCENE_KEYS) {
      const t = self[k];
      self[k] = o[k];
      o[k] = t;
    }
  }

  /** The scene playing now becomes the outgoing one (returned, kept rendering);
   *  the engine gets fresh layers, racks and Background for the incoming scene,
   *  which syncs into them this frame. The layer clocks carry on. */
  private detachScene(): Record<string, unknown> {
    const self = this as unknown as Record<string, unknown>;
    const o: Record<string, unknown> = {};
    for (const k of Compositor.SCENE_KEYS) o[k] = self[k];
    const old = this.layers;
    this.layers = old.map((L) => {
      const n = new ISFLayer(this.shared, this.w, this.h, this.spareTargets.pop());
      n.clockSec = L.clockSec;
      return n;
    });
    this.masterRack = new FxRack(this.shared);
    this.masterRack.flatten = (tex) => this.flattenMaster(tex);
    this.bgRack = new FxRack(this.shared);
    this.bgIsf = null;
    this.bgCollage = null;
    this.bgParam = null;
    this.bgNat = null;
    this.bgShaderId = null;
    this.bgNativeSource = null;
    this.cameraless = null;
    this.filmDamage = null;
    this.cfRan = false;
    this.domeGrain = { ...this.domeGrain };
    return o;
  }

  /** The outgoing scene's frame, rendered live (see render). */
  private renderOutgoing(timeMs: number, rawDt: number, dtSec: number): WebGLTexture | null {
    const o = this.outgoing!;
    const gl = this.gl;
    if (!this.outLive) this.outLive = makeTarget(gl, this.w, this.h);
    this.outDt.raw += rawDt;
    this.outDt.sec += dtSec;
    // over budget : every other frame (the time it skipped is added to the next)
    this.outSkip = this.outSlow >= 3 ? !this.outSkip : false;
    if (this.outSkip) return this.outLive.tex;
    this.swapScene(o);
    try {
      // its sound leaves with its picture (the incoming one's comes in : render)
      const k = this.xfadeK;
      for (const L of this.layers) L.soundGain = Math.min(L.soundGain, 1 - k);
      const c = this.renderPicture(timeMs, this.outDt.raw, this.outDt.sec);
      this.copyInto(this.outLive.fbo, c);
    } catch (e) {
      this.shared.redirect.redirect = null;
      console.error('[transition] outgoing scene skipped this frame:', e);
    } finally {
      this.swapScene(o);
      this.outDt.raw = 0;
      this.outDt.sec = 0;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return this.outLive.tex;
  }

  /** The transition is over (or replaced) : the outgoing scene stops rendering
   *  and its resources go, a piece a frame (retireStep : freeing a whole scene at
   *  once cost the frame the transition ended on 0.5 s, measured). `now` : all
   *  at once (the engine itself is going). */
  private endOutgoing(now = false): void {
    const o = this.outgoing;
    if (o) {
      this.outgoing = null;
      this.outSlow = 0;
      this.outSkip = false;
      this.retiring.push(o);
    }
    if (now) while (this.retiring.length) this.retireStep();
  }
  private retiring: Record<string, unknown>[] = [];
  private spareTargets: LayerTargets[] = [];
  /** Free one piece of a scene that has left (a layer, or then the rest). */
  private retireStep(): void {
    const o = this.retiring[0];
    if (!o) return;
    try {
      const layers = o.layers as ISFLayer[];
      const L = layers.pop();
      if (L) {
        // its targets wait for the next live transition's fresh layers (allocating
        // four layers' worth at 2048² stalled the frame a transition began on)
        if (this.spareTargets.length < 4 && L.w === this.w && L.h === this.h) this.spareTargets.push(L.disposeKeepTargets());
        else L.dispose();
        return;
      }
      (o.masterRack as FxRack).dispose();
      (o.bgRack as FxRack).dispose();
      (o.bgIsf as ISFRenderer | null)?.cleanup();
      (o.bgCollage as CollageSource | null)?.dispose();
      (o.bgParam as ParametricSource | null)?.dispose();
      disposeNativeSlot(o.bgNat as NativeSlot | null);
      (o.cameraless as Cameraless | null)?.dispose();
      (o.filmDamage as FilmDamage | null)?.dispose();
    } catch (e) {
      console.warn('[transition] outgoing scene dispose', e);
    }
    this.retiring.shift();
  }

  /** Test builds : is the outgoing scene rendering live, and at what pace. */
  outgoingDebug(): { live: boolean; halfRate: boolean } {
    return { live: !!this.outgoing, halfRate: this.outSlow >= 3 };
  }

  /** The shaped transition under way, or null (tests, the readout). */
  transitionState(): { kind: string; k: number } | null {
    if (!this.xfadeActive || !this.trans) return null;
    return { kind: this.trans.kind, k: this.sceneHold ? -1 : this.xfadeK }; // -1 : still holding
  }

  /** Swap two layer slots' engine Layers (renderers, videos, feedback, racks).
   *  A New / Generate relay plays a new layer in a free slot while the old one
   *  fades, then hands it over to its own slot this way : nothing reloads. */
  swapLayerSlots(i: number, j: number): void {
    const a = this.layers[i];
    const b = this.layers[j];
    if (!a || !b || i === j) return;
    this.layers[i] = b;
    this.layers[j] = a;
  }

  /** Scale a layer's opacity this frame (the relay's hand-over envelope : after
   *  every modulator and macro, so none can override it). */
  scaleLayerOpacity(i: number, k: number): void {
    const L = this.layers[i];
    if (L) L.opacity *= Math.max(0, Math.min(1, k));
  }

  /** Black (black.ts) : how much of the finished frame leaves this frame. */
  setBlack(level: number): void {
    this.blackLevel = level < 0 ? 0 : level > 1 ? 1 : level;
  }

  /** Scale a layer's sound this frame (its Audio slot, its film's volume) : the
   *  relay's sound envelope, so an outgoing sound fades with its picture. */
  scaleLayerSound(i: number, k: number): void {
    const L = this.layers[i];
    if (L) L.soundGain = Math.max(0, Math.min(1, k));
  }

  /** Sonify's Collage voice : every Collage wall in the composition (layers A/B
   *  and the background), each with how visible it is (layer opacity, mute /
   *  solo, the A/B mix) so a hidden wall falls silent and a fading one fades. */
  /** An effect unit that takes the pointer (Drape), by its rack and id (pointerInput.ts). */
  pointerFx(scope: FxScope, instId: string): { pointer: (ev: import('./nativeGenerators').SourcePointer) => void; pointerHint?: () => string } | null {
    const rack = scope.kind === 'master' ? this.masterRack : scope.kind === 'background' ? this.bgRack : this.layers[scope.layer]?.rackFor(scope.kind);
    const n = rack?.nodeOf(instId) as unknown as { pointer?: (ev: import('./nativeGenerators').SourcePointer) => void; pointerHint?: () => string } | null;
    return n && typeof n.pointer === 'function' ? (n as { pointer: (ev: import('./nativeGenerators').SourcePointer) => void; pointerHint?: () => string }) : null;
  }

  /** A layer slot's or the Background's registry engine (pointerInput.ts). */
  pointerEngine(t: { layer: number; slot: 'A' | 'B' } | 'bg'): import('./nativeGenerators').NativeGenerator | null {
    if (t === 'bg') return this.bgNat?.src ?? null;
    return this.layers[t.layer]?.nativeSrc(t.slot) ?? null;
  }

  /** How the canvas shows the frame now (pointerMap.ts : a click mapped back to
   *  the frame through the dome, the keystone and the output transform). */
  displayState(): import('./pointerMap').DisplayState {
    const d = this.domeCfg;
    return {
      aspect: this.w / Math.max(1, this.h),
      dome: d,
      domeRot: d ? ((d.rotate + this.domeSpinDeg()) * Math.PI) / 180 : 0,
      outX: !d && outXformActive(this.outXGlided, this.outXSpin) ? this.outXGlided : null,
      outXSpin: this.outXSpin,
      warp: !d && this.warpActive ? this.warpCorners.slice() : null
    };
  }

  /** The fulldome stage's spin phase in degrees (Space : sound that turns with
   *  the dome picture). 0 while the dome is off. */
  domeSpinDeg(): number {
    return (this.dome as unknown as { spinDeg?: number } | null)?.spinDeg ?? 0;
  }

  collageSounds(): CollageSoundSet[] {
    const out: CollageSoundSet[] = [];
    const aspect = this.w / Math.max(1, this.h);
    const anySolo = this.layers.some((l) => l.solo);
    this.layers.forEach((L, i) => {
      const vis = (anySolo ? L.solo : !L.mute) ? L.opacity : 0;
      for (const slot of ['A', 'B'] as const) {
        const info = L.collageSoundInfo(slot);
        if (!info) continue;
        const w = slot === 'A' ? (L.hasB() ? 1 - L.sourceMix : 1) : L.sourceMix;
        out.push({ id: `L${i}${slot}`, level: Math.max(0, Math.min(1, vis * w)), aspect, ...info });
      }
    });
    const bgInfo = this.bgCollage?.soundInfo();
    if (bgInfo) out.push({ id: 'BG', level: Math.max(0, Math.min(1, this.bgOpacity)), aspect, ...bgInfo });
    return out;
  }

  /** Every Assemblage source playing on a layer, for Sonify's Assemblage voice :
   *  the video on screen, its clip's original file, its corpus unit, the cut
   *  serial, and how visible it is (like the Collage walls). */
  assembleSounds(): Array<AssembleSoundInfo & { id: string; level: number }> {
    const out: Array<AssembleSoundInfo & { id: string; level: number }> = [];
    const anySolo = this.layers.some((l) => l.solo);
    this.layers.forEach((L, i) => {
      const vis = (anySolo ? L.solo : !L.mute) ? L.opacity : 0;
      for (const slot of ['A', 'B'] as const) {
        const info = L.assemble(slot)?.soundInfo();
        if (!info) continue;
        const w = slot === 'A' ? (L.hasB() ? 1 - L.sourceMix : 1) : L.sourceMix;
        out.push({ id: `A${i}${slot}`, level: Math.max(0, Math.min(1, vis * w)), ...info });
      }
    });
    return out;
  }

  /** True when the last syncFromState deferred no load : every shader the
   *  composition asks for is compiled and in place. */
  loadsSettled(): boolean {
    return this.shared.budget.deferred === 0;
  }

  /** Freeze/unfreeze the presented frame (monomedia freeze-drop). */
  setFreeze(on: boolean): void {
    if (on) {
      if (!this.freezeActive) { this.freezeActive = true; this.freezeCaptured = false; }
    } else {
      this.freezeActive = false;
      this.freezeCaptured = false;
    }
  }

  /** Outside consumers of the finished picture : NDI, Spout / Syphon ('share'),
   *  recording ('rec'), the projector window ('stream'). (The dome viewer takes
   *  the canvas itself, no readback.) Each has its own GPU conversion + async readback ring
   *  (see frameCapture.ts) : none of them ever stalls the render loop (the
   *  synchronous readbacks the projector and the dome simulator used before
   *  stalled the whole GPU pipeline on every frame they ran). They all read the
   *  CLEAN output : the pre-keystone composite, or the domemaster in dome mode
   *  (a mapping server, a recording or a receiving app does its own warping; the
   *  projector window applies the keystone itself). */
  private captures = new Map<string, FrameCapture>();
  private static readonly CAPTURE_SLOTS: Record<string, number> = { ndi: 6, rec: 6, share: 4, stream: 3 };

  /** The clean output's size (the dome master's in dome mode). */
  outputSize(): { w: number; h: number } {
    return this.domeTex ? { w: this.dome!.size, h: this.dome!.size } : { w: this.w, h: this.h };
  }

  /** The picture size a capture in `format` capped at `maxEdge` would have now. */
  captureSizeFor(format: CaptureFormat, maxEdge: number): { w: number; h: number } {
    const o = this.outputSize();
    return captureSize(o.w, o.h, maxEdge, format);
  }

  /** The canvas, when it holds exactly the clean picture captureKick() would take :
   *  the domemaster (drawn onto it texel for texel), or the flat frame with no
   *  keystone and no mapping grid. Null otherwise. Then a capture can take the
   *  canvas itself (engine/gpuCapture.ts). Valid right after render(). */
  cleanCanvas(): HTMLCanvasElement | null {
    if (!this.lastPresent || this.gl.isContextLost()) return null;
    const { w, h } = this.outputSize();
    if (this.canvas.width !== w || this.canvas.height !== h) return null;
    return this.domeTex || (!this.domeCfg && !this.warpActive) ? this.canvas : null;
  }

  /** Queue a capture for consumer `name`. `domeOnly` : only while the dome is on.
   *  Returns false when there was nothing to capture or the GPU is behind. */
  captureKick(name: string, format: CaptureFormat, maxEdge: number, domeOnly = false): boolean {
    const src = domeOnly ? this.domeTex : this.domeTex ?? this.outTex ?? this.lastPresent;
    if (!src || this.gl.isContextLost()) return false;
    const { w, h } = this.outputSize();
    try {
      let cap = this.captures.get(name);
      if (!cap) {
        cap = new FrameCapture(this.gl, Compositor.CAPTURE_SLOTS[name] ?? 4);
        this.captures.set(name, cap);
      }
      return cap.kick(src, w, h, format, maxEdge, this.vao);
    } catch (e) {
      console.error((e as Error).message);
      return false;
    }
  }
  /** The oldest finished frame of `name` (call until null for every frame in
   *  order), or with `latest` the newest one, older finished ones dropped. */
  captureHarvest(name: string, latest = false): CapturedFrame | null {
    const cap = this.captures.get(name);
    return cap ? (latest ? cap.harvestLatest() : cap.harvest()) : null;
  }
  /** Frames `name` queued and not yet harvested. */
  capturePending(name: string): number {
    return this.captures.get(name)?.pending ?? 0;
  }
  /** A buffer the consumer is done with, back for the next harvest. */
  captureRecycle(name: string, buf: ArrayBuffer): void {
    this.captures.get(name)?.recycle(buf);
  }
  /** The consumer stopped : release its target and readback buffers. */
  captureRelease(name: string): void {
    this.captures.get(name)?.dispose();
    this.captures.delete(name);
  }

  /** Pacing for the render loop's TIMER clock (the window isn't painting, so
   *  no rAF). rAF waits for the GPU; a timer doesn't, and on a scene that fills
   *  the GPU the loop then queued frames seconds ahead of it : every readback
   *  (NDI, Spout, the projector stream) waited behind that queue, and NDI fell to
   *  ~1 fps (measured). So each timer frame ends by waiting for the GPU to finish
   *  it, through a 1-pixel synchronous read (it can't return before the GPU has
   *  run everything queued ahead of it). Not gl.finish() : Chromium makes it a
   *  mere flush, and the queue still ran away (measured). Not a fence either :
   *  while the window doesn't paint, Chromium reports fences hundreds of ms late,
   *  and pacing on one held the loop at 3 fps on an idle GPU (measured). The wait
   *  blocks nothing anyone can see (nothing is painting). */
  // GPU backlog guard : a fence at the end of each frame. When the GPU has not
  // finished the frame from two frames ago, the loop skips this one instead of
  // queueing more work : under a heavy load the frame rate drops rather than the
  // driver's queue (and the memory held by frames in flight) growing, the road to
  // a GPU timeout. A safety valve renders anyway after ~1.5 s of skipping, so a
  // fence that never signals can never freeze the picture.
  private fences: WebGLSync[] = [];
  private skipSince = 0;
  backlogSkips = 0;
  /** True while the render loop is on rAF, i.e. the window paints. The grid
   *  readbacks use it to skip their own submit, since the paint submits their
   *  work anyway and submitting into a full command queue blocks. The loop sets
   *  it where it already decides between the rAF and timer clocks. */
  paintingClock = true;
  gpuBacklogged(now: number): boolean {
    const gl = this.gl;
    while (this.fences.length) {
      if (gl.getSyncParameter(this.fences[0], gl.SYNC_STATUS) !== gl.SIGNALED) break;
      gl.deleteSync(this.fences.shift()!);
    }
    if (this.fences.length < 2) { this.skipSince = 0; return false; }
    if (!this.skipSince) this.skipSince = now;
    if (now - this.skipSince > 1500 || gl.isContextLost()) {
      for (const f of this.fences) { try { gl.deleteSync(f); } catch { /* lost */ } }
      this.fences = [];
      this.skipSince = 0;
      return false;
    }
    this.backlogSkips++;
    return true;
  }
  /** Close a rendered frame for the backlog guard. */
  markFrame(): void {
    const gl = this.gl;
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (s) { this.fences.push(s); gl.flush(); }
  }

  finishFrame(): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.syncPx);
  }
  private syncPx = new Uint8Array(4);

  /** LIGHTS (the Lights page) : the pictures its fixtures sample, read back
   *  small. Each source in use (-1 : the presented master; 0..3 : a layer's own
   *  picture) is copied into a 1024×576 mipmapped texture, then all of them are
   *  read in ONE strip of `w`×`h` cells, each texel a trilinear box average of its
   *  patch (no flicker from point samples on fine lines). Asynchronous like every
   *  readback here (gridReadback.ts) : kickLights() queues, takeLights() hands back
   *  the newest strip that has landed, a frame or two later. A change of sources
   *  drops what was in flight (it would be read against the new list). */
  private lightMips = new Map<number, { tex: WebGLTexture; fbo: WebGLFramebuffer }>();
  /** Complex Output (complex/cxWindows.ts) : called once a frame, just before the
   *  picture goes on the canvas, with a way to put each of its sources there instead
   *  (the windows read the canvas, GPU to GPU). `show` : the whole show's Black. */
  cxTap: ((put: (key: CxSource) => boolean, canvas: HTMLCanvasElement, show: number) => void) | null = null;
  private cxLayer: { fbo: WebGLFramebuffer; tex: WebGLTexture } | null = null;
  private cxLimit: (StrobeLimiter | null)[] = [null, null, null, null];
  private runCxTap(present: WebGLTexture, shown: WebGLTexture, dt: number): void {
    const gl = this.gl;
    const put = (key: CxSource): boolean => {
      let tex: WebGLTexture = key === 'flat' ? present : this.domeTex ?? shown;
      if (key.startsWith('layer:')) {
        // One layer alone, as the stack would see it over black (its opacity, mute,
        // solo and mask), under Black and Flash safety like the whole picture. A
        // frozen show keeps the frame each window has.
        if (this.freezeActive && this.freezeCaptured) return false;
        const i = Number(key.slice(6)), L = this.layers[i];
        if (!L) return false;
        const vis = (this.layers.some((x) => x.solo) ? L.solo : !L.mute) ? L.opacity : 0;
        if (!this.cxLayer) this.cxLayer = makeTarget(gl, this.w, this.h);
        this.blendInto(this.cxLayer.fbo, this.blackTex(), vis > 0 ? L.texture() : this.blackTex(), 'normal', vis * this.blackLevel, L.mask);
        tex = this.cxLayer.tex;
        if (this.strobeSafe > 0.02) tex = (this.cxLimit[i] ??= new StrobeLimiter(gl)).apply(tex, this.strobeSafe, dt, this.w, this.h);
        else this.cxLimit[i]?.reset();
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.bindVertexArray(this.vao);
      gl.useProgram(this.copyProg);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(this.uCTex, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    };
    try { this.cxTap?.(put, this.canvas, this.blackLevel); } catch (e) { console.error('[complex]', (e as Error).message); }
  }
  private lightRead: GridReadback | null = null;
  private lightList = '';
  private lightSrcs: number[] = [];
  kickLights(srcs: number[], w = 192, h = 108): boolean {
    const gl = this.gl;
    if (!this.lastPresent || !srcs.length) return false;
    if (!this.lightRead) this.lightRead = new GridReadback(gl);
    const key = srcs.join(',');
    if (key !== this.lightList) { this.lightRead.dropInFlight(); this.lightList = key; this.lightSrcs = srcs.slice(); }
    if (this.lightRead.full) return false;
    const MW = 1024, MH = 576;
    gl.bindVertexArray(this.vao);
    gl.useProgram(this.copyProg);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(this.uCTex, 0);
    const texs: WebGLTexture[] = [];
    for (const s of srcs) {
      let m = this.lightMips.get(s);
      if (!m) {
        const tex = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA8, MW, MH);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const fbo = gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        m = { tex, fbo };
        this.lightMips.set(s, m);
      }
      const src = s < 0 ? this.lastPresent : this.layers[s]?.texture() ?? null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo);
      gl.viewport(0, 0, MW, MH);
      if (src) {
        gl.bindTexture(gl.TEXTURE_2D, src);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else {
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      texs.push(m.tex);
    }
    // off every target before the mips are made (a feedback hazard otherwise)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (const t of texs) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }
    gl.bindVertexArray(null);
    return this.lightRead.kickStrip(w, h, texs, this.copyProg, this.uCTex, this.vao, !this.paintingClock);
  }

  /** The newest strip that has landed, cut per source (RGBA8, bottom-up rows, the
   *  buffers reused : read them before the next kick). Null while none has. */
  takeLights(): { srcs: number[]; w: number; h: number; grids: Uint8Array[] } | null {
    const got = this.lightRead?.takeLatest();
    if (!got) return null;
    const n = this.lightSrcs.length;
    const h = Math.floor(got.h / Math.max(1, n));
    const cell = got.w * h * 4;
    const grids: Uint8Array[] = [];
    for (let i = 0; i < n; i++) grids.push(got.grid.subarray(i * cell, (i + 1) * cell));
    return { srcs: this.lightSrcs, w: got.w, h, grids };
  }

  /** The lights stopped : what is in flight is a picture from before. */
  dropLights(): void {
    this.lightRead?.dropInFlight();
  }

  /** PANIC FLUSH (bound to the `0` key) : empty every self-feeding buffer WITHOUT
   *  a rebuild, so a runaway feedback or a stuck accumulator recovers live — no
   *  reload, no black. Each layer's feedback ping-pong + all three of its FX racks'
   *  native nodes, plus the master and background racks, restart from the current
   *  frame; parameters, modulator phases, the clock and the source decoders are
   *  untouched. The buffers that can hold a BAD frame indefinitely — Sediment /
   *  Corrode accumulators, Datamosh persistence, the Réponse/Chronoscan/Eternalism/
   *  Pulfrich rings, Scanner capture, reaction-diffusion feedback — are exactly the
   *  ones cleared, and so are the persistent buffers of every ISF rack effect
   *  (Light Trails, Wide Time, Slit Buffer, Context's trails ...), which an 8-bit
   *  decay can leave holding a ghost for good. Generator buffers (reaction-
   *  diffusion, Colony, latches) are left alone : they ARE the picture. */
  // third-party: BENDR (the panic flush : an idea, no code)
  panic(): void {
    for (const layer of this.layers) layer.flush();
    this.masterRack.flushNodes();
    this.bgRack.flushNodes();
    // a Field Store kept across scenes parked its store on the flush : let it go,
    // so the rebuilt one starts empty too
    dropKeptStores();
    // a held OSC finger (/opsia/touch/hold) lets go too
    touchBus.release();
  }

  /** Compile ONE shader (or native node) and immediately discard it : startup
   *  warm-up. The compiled program lands in Chromium's GPU program cache
   *  (memory + disk), so every later load of the same source — Randomize's
   *  bursts above all — is a cache hit instead of a 100ms+ driver compile.
   *  Call one per frame from the render loop until the registry is warm. */
  private warmFbo: { fbo: WebGLFramebuffer; tex: WebGLTexture } | null = null;
  private warmInput: { fbo: WebGLFramebuffer; tex: WebGLTexture } | null = null;
  // A minimal NodeContext to force a native node's program(s) to actually compile
  // during warm-up (same ANGLE deferral as ISF : the compile waits for a real
  // draw). Built once, tiny (8×8), and reused.
  private warmNode: { ctx: NodeContext; targets: { fbo: WebGLFramebuffer; tex: WebGLTexture }[] } | null = null;
  private warmNodeCtx(): NodeContext {
    if (!this.warmNode) {
      const host = makeTarget(this.gl, 8, 8);
      const side = makeTarget(this.gl, 8, 8); // non-null sidechain so gated nodes still draw
      const a = makeTarget(this.gl, 8, 8), b = makeTarget(this.gl, 8, 8);
      let cur = 0;
      const chain = { w: 8, h: 8, next: () => (cur++ % 2 ? b : a) };
      this.warmNode = {
        targets: [host, side, a, b],
        ctx: {
          gl: this.gl, chain, host: host.tex, sidechain: side.tex,
          inputs: {}, dt: 0.016, depth: null
        }
      };
    }
    return this.warmNode.ctx;
  }
  /** The ISF shaders `c` plays, each with how many renderers it needs. */
  private isfNeeds(c: CompositionState): Map<string, number> {
    const need = new Map<string, number>();
    const add = (id: string | null | undefined): void => {
      if (id) need.set(id, (need.get(id) ?? 0) + 1);
    };
    const slot = (sl: SourceSlot | null | undefined): void => {
      if (sl && sl.kind === 'generator' && sl.shaderId && !NATIVE_SOURCE_IDS.has(sl.shaderId)) add(sl.shaderId);
    };
    const rack = (fx: FxInstance[] | undefined): void => {
      if (fx) for (const f of fx) if (f.shaderId && !isNativeNode(f.shaderId)) add(f.shaderId);
    };
    for (const l of c.layers) {
      slot(l.sourceA); slot(l.sourceB);
      rack(l.sourceAFx); rack(l.sourceBFx); rack(l.fx); rack(l.loopFx);
    }
    if (c.background) { slot(c.background.source); rack(c.background.fx); }
    rack(c.master);
    return need;
  }

  /** The native sources `c` plays that no slot of the engine plays now (an
   *  engine of each is made ahead : nativeGenerators.ts prepareNative). */
  private nativesToPrepare(c: CompositionState, fresh = false): string[] {
    const live = new Set<string>();
    if (!fresh) {
      for (const L of this.layers) for (const n of L.nativeIds()) live.add(n);
      if (this.bgNat) live.add(this.bgNat.id);
    }
    const out: string[] = [];
    const want = (sl: SourceSlot | null | undefined): void => {
      const id = sl && sl.kind === 'generator' ? sl.shaderId : null;
      if (id && nativeGeneratorFactory(id) && !live.has(id) && !out.includes(id)) out.push(id);
    };
    for (const l of c.layers) { want(l.sourceA); want(l.sourceB); }
    if (c.background) want(c.background.source);
    return out;
  }

  /** Start compiling, in the background (isfAsync.ts), the ISF shaders `c`
   *  plays that the engine does not play yet : a scene about to be recalled, a
   *  Randomize just dealt, a cue armed. Nothing waits on it; a no-op when
   *  nothing is new. */
  prefetch(c: CompositionState, sourceById: (id: string) => string | null, fresh = false): void {
    const L = this.shared.isf;
    if (!L || !L.background) return;
    const now = performance.now();
    // the native sources too : made now, their programs linking in the background
    for (const id of this.nativesToPrepare(c, fresh)) prepareNative(this.shared.gl, this.w, this.h, id);
    for (const [id, n] of this.isfNeeds(c)) {
      const src = sourceById(id);
      if (!src) continue;
      // `fresh` : a shaped transition's incoming scene plays in new layers beside
      // the live outgoing one, so it needs renderers of its own, every one
      if (fresh) {
        for (let k = L.spare(id); k < Math.min(n, 4); k++) L.start(id, src, now);
        continue;
      }
      if (L.has(id, src)) continue;
      for (let k = L.liveCount(id); k < Math.min(n, 2); k++) L.start(id, src, now);
    }
  }

  /** Every ISF shader `c` plays is playing already or compiled (or failed). */
  prefetchReady(c: CompositionState, sourceById: (id: string) => string | null, fresh = false): boolean {
    const L = this.shared.isf;
    if (!L || !L.background) return true;
    for (const id of this.nativesToPrepare(c, fresh)) if (hasPrepared(this.shared.gl, id) && !preparedShowing(this.shared.gl, id)) return false;
    for (const [id, n] of this.isfNeeds(c)) {
      if (fresh) {
        if (sourceById(id) && L.spare(id, true) < Math.min(n, 4) && !L.settled(id)) return false;
        continue;
      }
      if (L.liveCount(id) >= n) continue;
      const src = sourceById(id);
      if (src && !L.settled(id)) return false;
    }
    return true;
  }

  /** Compile and draw the scene-transition stage once, at launch : the first
   *  shaped transition of a run compiled it on the frame it began (a dropped
   *  frame or two). */
  prewarmTransition(): void {
    if (this.transStage) return;
    try {
      const gl = this.gl;
      this.transStage = new TransitionStage(gl);
      gl.bindVertexArray(this.vao);
      this.transStage.render(this.xfadeTarget.fbo, this.snapshot.tex, this.snapshot.tex, this.w, this.h, { kind: 'wipe', angle: -90, soft: 0.5, rough: 0.4, inward: false, pattern: 'grain' }, 0.5, 0, 0);
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    } catch (e) {
      console.warn('[prewarm] transition', e);
    }
  }

  /** The launch warm-up's last step : every program linked on the engine's
   *  context and never drawn, drawn once (drawWarm.ts), up to `budgetMs` a call.
   *  How many are left (still linking or past the budget). */
  prewarmDraws(budgetMs: number): number {
    try { return drawUndrawn(this.gl, budgetMs); } catch (e) { console.warn('[prewarm] draws', e); return 0; }
  }

  private warmPending: { id: string; node: ConvNode | null; engines: EngineGL[] } | null = null;
  private warmGen: { id: string; src: NativeGenerator; engines: EngineGL[] } | null = null;

  /** Warm one registry shader (App's launch queue). False : not done yet, ask
   *  again later (an ISF compiling in the background, isfAsync.ts). */
  prewarmShader(id: string, source: string | null): boolean {
    try {
      if (isNativeNode(id)) {
        // (its programs link in the background : made now, drawn once they have,
        // a later call : asking right away waited for the link, 3.9 s measured)
        let w = this.warmPending;
        if (w && w.id !== id) { w.node?.dispose(); w = this.warmPending = null; }
        if (!w) {
          const made = collectEngines(() => makeConvNode(this.gl, id));
          w = this.warmPending = { id, node: made.value, engines: made.engines };
          this.gl.bindVertexArray(null);
        }
        if (!enginesReady(w.engines)) return false;
        this.warmPending = null;
        const node = w.node;
        if (node) {
          // Force NodeGL + this node's program(s) to compile now (see warmNodeCtx).
          try { node.render(this.warmNodeCtx()); } catch { /* warm render best-effort */ }
          // a node with a second look of its own (Gooey's heat) draws that one too
          try { (node as { warm?: (ctx: NodeContext) => void }).warm?.(this.warmNodeCtx()); } catch { /* best-effort */ }
          // Nodes draw with their own VAO : unbind it before any ISF program is
          // created or drawn, or the runtime wires its quad into the node's VAO.
          this.gl.bindVertexArray(null);
          node.dispose();
        }
      } else if (!nativeWarmer(id) && nativeGeneratorFactory(id)) {
        // a native engine : made small, drawn once its programs have linked in the
        // background (asked again until then), disposed : its linked programs stay
        // for the first deal (organicGL.ts, the kept programs)
        let w = this.warmGen;
        if (w && w.id !== id) { try { w.src.dispose(); } catch { /* best-effort */ } w = this.warmGen = null; }
        if (!w) {
          const made = collectEngines(() => nativeGeneratorFactory(id)!(this.gl, 64, 64));
          w = this.warmGen = { id, src: made.value, engines: made.engines };
          this.gl.bindVertexArray(null);
          this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
        }
        if (!enginesReady(w.engines)) return false;
        this.warmGen = null;
        if (!this.warmFbo) this.warmFbo = makeTarget(this.gl, 8, 8);
        try { w.src.render(this.warmFbo.fbo, 0.05); } catch { /* warm render best-effort */ }
        this.gl.bindVertexArray(null);
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
        w.src.dispose();
      } else if (nativeWarmer(id)) {
        // a native generator that warms itself : built, drawn, disposed
        if (!this.warmFbo) this.warmFbo = makeTarget(this.gl, 8, 8);
        nativeWarmer(id)!(this.gl, this.warmFbo.fbo);
        this.gl.bindVertexArray(null);
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
      } else if (source) {
        // In the background where it can : the launch warm-up used to freeze
        // the first seconds of a run (one shader alone, 1.6 s).
        const L = this.shared.isf;
        let isf: ISFRenderer | null;
        if (L?.background) {
          // one at a time, and only while nothing else compiles : a scene change
          // goes first, and a native waiting on busy() never waits long
          if (L.busy() && !L.has(id, source)) return false;
          // (no settle wait : paying the driver's first draw here, at launch, is the point)
          const got = L.take(id, source, undefined, false);
          if (got === undefined) return false;
          isf = got;
        } else isf = loadIsf(this.shared.rgl, id, source);
        if (isf) {
          // Force the driver to actually COMPILE now. ANGLE (Win→D3D) defers the
          // real fragment compile until the first DRAW with full pipeline state;
          // link-status alone doesn't trigger it, so compiling-then-disposing
          // never populated the GPU program cache and every Randomize still paid
          // the full compile. One tiny draw makes the warm-up real.
          if (!this.warmFbo) this.warmFbo = makeTarget(this.gl, 8, 8);
          if (!this.warmInput) this.warmInput = makeTarget(this.gl, 8, 8);
          this.shared.redirect.redirect = this.warmFbo.fbo;
          // Bind a dummy inputImage so an FX shader warms the SAME variant the real
          // render uses (ANGLE keys a variant on whether the sampler is bound;
          // warming without it just recompiles on first real use). Harmless on
          // generators (they don't declare inputImage).
          isf.setValue('inputImage', handle(this.warmInput.tex, 8, 8) as unknown as number);
          try { isf.draw({ width: 8, height: 8 }); } catch { /* warm draw is best-effort */ }
          this.shared.redirect.redirect = null;
          isf.cleanup();
        }
      }
    } catch (e) {
      console.warn('[prewarm]', id, e);
    }
    return true;
  }

  // ── Animated sound (spec §4.4): read one horizontal scanline of the PRESENTED
  //    frame and downsample it to `n` luma samples in 0..1 : the "optical
  //    soundtrack" a drawn gesture writes. One row of the canvas, read through
  //    its own asynchronous ring (gridReadback.ts) : kickMarkStrip() queues this
  //    frame's row, takeMarkStrip() reduces the newest one that has landed.
  //    Kick AFTER render() (the default framebuffer then holds the presented frame).
  private markRead: GridReadback | null = null;
  // ── Vision feature sampling (the return path : image → control) ──────────
  private visionRead: GridReadback | null = null;

  /** Downsample the just-presented frame to a size×size grid and read it back so
   *  the renderer can extract control features from the picture. One
   *  linear-filtered copy draw : a sparse but representative sample. Call AFTER
   *  render() (uses the presented texture).
   *
   *  The readback is ASYNCHRONOUS (see gridReadback.ts), so this queues THIS
   *  frame and returns the grid of a frame or two ago, or null until the first
   *  one lands. That staleness costs nothing : the caller samples at ~30Hz, so
   *  the reading it used to get synchronously was already older than this.
   *  Reading it synchronously drained the GPU pipeline instead, which on an
   *  integrated GPU cost ~17ms of real frame time per call. */
  visionSample(size: number): { grid: Uint8Array; size: number } | null {
    if (!this.lastPresent) return null;
    if (!this.visionRead) this.visionRead = new GridReadback(this.gl);
    this.visionRead.kick(size, size, this.lastPresent, this.copyProg, this.uCTex, this.vao, !this.paintingClock);
    const got = this.visionRead.takeLatest();
    return got ? { grid: got.grid, size: got.w } : null;
  }

  /** One layer's post-FX picture as a small grid (Assemble's live mode
   *  following a layer). Asynchronous like visionSample : this frame queued,
   *  a frame or two ago returned (null until one lands). */
  private layerReads = new Map<number, GridReadback>();
  layerSample(layer: number, size: number): { grid: Uint8Array; size: number } | null {
    const src = this.layers[layer]?.texture() ?? null;
    if (!src) return null;
    this.sideReading.add(layer); // a muted layer still renders for it
    let rb = this.layerReads.get(layer);
    if (!rb) { rb = new GridReadback(this.gl); this.layerReads.set(layer, rb); }
    rb.kick(size, size, src, this.copyProg, this.uCTex, this.vao, !this.paintingClock);
    const got = rb.takeLatest();
    return got ? { grid: got.grid, size: got.w } : null;
  }

  // ── Sonify tap readback : a 96×96 downsample of the presented frame OR one
  //    layer's post-FX image per tap, read by the sonification engine at ~30Hz.
  //    Same pattern as visionSample : queue this frame, hand back the one that
  //    has landed. The taps' sources go side by side in ONE strip and ONE read
  //    (see kickStrip) : read one ring each, the two taps cost two blocking
  //    round trips a tick. Two taps on the same source share its cell.
  private soniStrip: GridReadback | null = null;
  private soniStripKey = ''; // the sources of the strips in flight, in cell order
  private soniStripAt = 0; // when the strip was last read
  private soniStripFrame = -1; // the engine frame it was last read in
  private soniStripRes: boolean[] = [];

  readSonifyGrids(taps: Array<{ kind: 'master' | 'layer'; layer: number } | null>, outs: Uint8Array[]): boolean[] {
    const size = 96;
    const res = taps.map(() => false);
    // the distinct sources, in tap order. Keyed on the SOURCE, not the tap : the
    // master tap ignores `layer`.
    const keys: string[] = [];
    const texs: WebGLTexture[] = [];
    const cellOf: number[] = taps.map(() => -1);
    taps.forEach((t, i) => {
      if (!t || (outs[i]?.length ?? 0) < size * size * 4) return;
      const key = t.kind === 'master' ? 'master' : `layer:${t.layer}`;
      let c = keys.indexOf(key);
      if (c < 0) {
        if (t.kind === 'layer') this.sideReading.add(t.layer);
        const src = t.kind === 'master' ? this.lastPresent : this.layers[t.layer]?.texture() ?? null;
        if (!src) return;
        c = keys.length;
        keys.push(key);
        texs.push(src);
      }
      cellOf[i] = c;
    });
    if (!keys.length) return res;
    // Asked twice in one engine frame : the strip has already been taken.
    if (this.soniStripFrame === this.frameNo) return this.soniStripRes.slice(0, taps.length);
    if (!this.soniStrip) this.soniStrip = new GridReadback(this.gl);
    const strip = this.soniStrip;
    const key = keys.join('|');
    const now = performance.now();
    // Other sources, or back from a pause (unread for 150 ms, the gap after
    // which the engine treats a tap's next grid as a fresh start, AND for
    // several frames, so a slow frame rate is never taken for one) : what is in
    // flight shows other pictures, or pictures from before. Dropped, the first
    // grid back is a current one.
    if (key !== this.soniStripKey || (now - this.soniStripAt > 150 && this.frameNo - this.soniStripFrame > 8)) strip.dropInFlight();
    this.soniStripKey = key;
    this.soniStripAt = now;
    this.soniStripFrame = this.frameNo;
    // as many cells as taps, whatever is in use : a stable size
    strip.kickStrip(size, size, texs, this.copyProg, this.uCTex, this.vao, !this.paintingClock, taps.length);
    const got = strip.takeLatest();
    if (got && got.w === size && got.h >= size * keys.length) {
      const cell = size * size * 4;
      taps.forEach((_, i) => {
        const c = cellOf[i];
        if (c < 0) return;
        outs[i].set(got.grid.subarray(c * cell, c * cell + cell)); // stacked : one run per cell
        res[i] = true;
      });
    }
    this.soniStripRes = res;
    return res;
  }

  // ── Depth map (2.5D) : the shared grayscale depth the Parallax FX reads (and
  //    later Context / anaglyph). Filled synthetically or by the depth estimator. ──
  private depthTex: WebGLTexture | null = null;
  private frameNo = 0; // engine frame counter (native nodes spot a re-enable by a gap)
  // Layers read by another unit this frame / last frame (see render : their racks stay live while muted).
  private sideReading = new Set<number>();
  private sideReadLast = new Set<number>();
  private depthAcc: Float32Array | null = null;
  private depthRGBA: Uint8Array | null = null;
  private depthW = 0;
  private depthH = 0;
  private depthRead: GridReadback | null = null;
  private depthFlipBuf: Uint8Array | null = null;
  // True once a real depth map is in (synthetic test bowl or the estimator).
  // With Depth off the map is a flat stand-in that nodes must not mistake for
  // depth : they get null instead and fall back to their brightness mode.
  private depthLive = false;

  private ensureDepth(w: number, h: number): void {
    if (this.depthTex && this.depthW === w && this.depthH === h) return;
    const gl = this.gl;
    if (this.depthTex) gl.deleteTexture(this.depthTex);
    this.depthTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.depthTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.depthAcc = new Float32Array(w * h);
    this.depthRGBA = new Uint8Array(w * h * 4);
    this.depthW = w; this.depthH = h;
  }

  /** Push a grayscale depth map (0..1) with temporal EMA; upload to depthTex. */
  /** `data` rows run top-down (image order, as the estimator returns them); the
   *  texture is GL-oriented, so rows are written bottom-up here, with the upload
   *  flip pinned off (the ISF runtime leaves it on). */
  setDepth(data: Float32Array, w: number, h: number, ema: number, live = true): void {
    const first = !this.depthTex || this.depthW !== w || this.depthH !== h;
    this.ensureDepth(w, h);
    const acc = this.depthAcc as Float32Array, rgba = this.depthRGBA as Uint8Array;
    const k = first ? 1 : Math.max(0, Math.min(1, ema));
    for (let y = 0; y < h; y++) {
      const o = (h - 1 - y) * w; // GL row for image row y
      for (let x = 0; x < w; x++) {
        const i = y * w + x, j = o + x;
        acc[i] += (data[i] - acc[i]) * k;
        let v = acc[i] * 255; v = v < 0 ? 0 : v > 255 ? 255 : v;
        const b = v | 0;
        rgba[j * 4] = b; rgba[j * 4 + 1] = b; rgba[j * 4 + 2] = b; rgba[j * 4 + 3] = 255;
      }
    }
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.depthTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    this.depthLive = live;
  }

  /** Flat 0.5 depth (Depth off) : nodes get depth = null and use their fallback. */
  clearDepth(): void {
    const d = new Float32Array(4); d.fill(0.5);
    this.setDepth(d, 2, 2, 1, false);
  }

  /** A synthetic depth bowl (centre near → edges far) : a test map, no model. */
  setSyntheticDepth(): void {
    const S = 64, d = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x / (S - 1) - 0.5, dy = y / (S - 1) - 0.5;
      const r = Math.sqrt(dx * dx + dy * dy) * 1.7;
      d[y * S + x] = Math.max(0, Math.min(1, 1 - r));
    }
    this.setDepth(d, S, S, 1);
  }

  /** Read the presented frame down to w×h RGBA (the depth estimator input, at
   *  the picture's own aspect : a squashed square read worse depth).
   *  Asynchronous like visionSample : queues this frame, returns one from a
   *  frame or two back. The estimator runs at ~11Hz and smooths its result into
   *  the map with an EMA, so it cannot tell the difference. */
  depthFrame(w: number, h: number = w): { data: Uint8Array; w: number; h: number } | null {
    if (!this.lastPresent) return null;
    if (!this.depthRead) this.depthRead = new GridReadback(this.gl);
    this.depthRead.kick(w, h, this.lastPresent, this.copyProg, this.uCTex, this.vao, !this.paintingClock);
    const got = this.depthRead.takeLatest();
    if (!got) return null;
    // readPixels is bottom-up; the depth model expects an upright picture (its
    // sky / ground priors), so hand it the rows top-down. A grid queued before a
    // size change lands at its own size : use what landed.
    const src = got.grid, gw = got.w, gh = got.h, row = gw * 4;
    if (!this.depthFlipBuf || this.depthFlipBuf.length !== src.length) this.depthFlipBuf = new Uint8Array(src.length);
    const out = this.depthFlipBuf;
    for (let y = 0; y < gh; y++) out.set(src.subarray((gh - 1 - y) * row, (gh - y) * row), y * row);
    return { data: out, w: gw, h: gh };
  }

  /** The real depth of the topmost seen layer that plays a Model with TRUE DEPTH on
   *  (a muted, invisible or un-soloed layer gives none). The depth readers take it in
   *  place of the depth AI's map. Its last frame, for a reader on a layer below it. */
  modelDepthTex(): WebGLTexture | null {
    const soloing = this.layers.some((l) => l.solo);
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const L = this.layers[i];
      if (!((soloing ? L.solo : !L.mute) && L.opacity > 0.001)) continue;
      const t = L.modelDepth();
      if (t) return t;
    }
    return null;
  }

  /** A Model gives the depth readers its real depth now (App.tsx then leaves the
   *  depth AI idle : its map would not be read). */
  hasModelDepth(): boolean {
    return this.modelDepthTex() !== null;
  }

  /** Ensure a shared depth map exists (cleared to neutral until one is computed).
   *  The native node-parallax reads depth via nodeCtx.depth, not through here. */
  private bindDepth(): void {
    if (!this.depthTex) this.clearDepth();
  }

  // ── Shared audio texture (per-element audio) ─────────────────────────────
  // 128×2 R8 : row 0 = time-domain waveform (0..255 centred at 128), row 1 =
  // spectrum. Uploaded once per frame (256 bytes); generators with an
  // `audioTex` image input sample it per element. The output window can't run
  // the audio bus, so it mirrors via setAudioOverride (OutputFrame.audioRows).
  private audioTexGL: WebGLTexture | null = null;
  private audioRowBuf = new Uint8Array(128 * 2);
  private audioOverride: { wave: number[]; spec: number[] } | null = null;

  setAudioOverride(rows: { wave: number[]; spec: number[] } | null): void {
    this.audioOverride = rows;
  }

  private updateAudioTex(): void {
    const gl = this.gl;
    if (!this.audioTexGL) {
      this.audioTexGL = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.audioTexGL);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 2, 0, gl.RED, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.shared.audioTex = handle(this.audioTexGL, 128, 2);
    }
    const buf = this.audioRowBuf;
    const ov = this.audioOverride;
    const wave = ov ? ov.wave : audioBus.waveformBytes();
    const spec = ov ? ov.spec : audioBus.spectrumBytes();
    // Spectrum row on a LOG axis, 30 Hz..16 kHz, each column the loudest bin
    // it covers : a linear read put everything musical in the left fifth of
    // the row and skipped three bins in four, so narrow tones blinked.
    const nyq = audioBus.sampleRateHz() / 2;
    for (let i = 0; i < 128; i++) {
      // 128 = silence for the waveform row so aud() reads ~0 without audio.
      buf[i] = wave && wave.length ? (wave[Math.floor((i / 128) * wave.length)] ?? 128) : 128;
      let m = 0;
      if (spec && spec.length) {
        const n = spec.length;
        const f0 = 30 * Math.pow(16000 / 30, i / 128), f1 = 30 * Math.pow(16000 / 30, (i + 1) / 128);
        const b0 = Math.min(n - 1, Math.floor((f0 / nyq) * n));
        const b1 = Math.min(n - 1, Math.max(b0, Math.floor((f1 / nyq) * n)));
        for (let b = b0; b <= b1; b++) if (spec[b] > m) m = spec[b];
      }
      buf[128 + i] = m;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.audioTexGL);
    // The ISF runtime switches UNPACK_FLIP_Y on whenever it builds a texture and
    // never switches it back : uploaded under it, the two rows swap and every
    // generator reading the waveform (v = 0.25) got the spectrum instead.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 2, gl.RED, gl.UNSIGNED_BYTE, buf);
  }

  kickMarkStrip(y01: number): boolean {
    const w = this.canvas.width, h = this.canvas.height;
    if (w < 2 || h < 2) return false;
    // GL is bottom-up; y01 is top-down (0 = top of image).
    const y = Math.max(0, Math.min(h - 1, Math.round((1 - y01) * (h - 1))));
    if (!this.markRead) this.markRead = new GridReadback(this.gl);
    return this.markRead.kickRead(null, 0, y, w, 1, !this.paintingClock);
  }

  /** The newest landed scanline as `n` luma samples (null while none has). The
   *  row is as wide as the canvas was when it was queued. */
  takeMarkStrip(n: number): Float32Array | null {
    if (n < 1) return null;
    const got = this.markRead?.takeLatest();
    if (!got) return null;
    const w = got.w, out = new Float32Array(n), b = got.grid;
    for (let i = 0; i < n; i++) {
      const p = Math.min(w - 1, Math.floor((i / n) * w)) * 4;
      out[i] = (b[p] * 0.299 + b[p + 1] * 0.587 + b[p + 2] * 0.114) / 255;
    }
    return out;
  }

  /** The mark signal was switched off : forget the rows it left in flight. */
  dropMarkStrip(): void {
    this.markRead?.dropInFlight();
  }

  /** Your shader's source changed (the Source Editor saved it again) : every
   *  slot, rack and the background playing it load the new one. */
  reloadShader(id: string): void {
    for (const L of this.layers) L.forgetShader(id);
    this.masterRack.forget(id);
    this.bgRack.forget(id);
    if (this.bgShaderId === id) this.bgShaderId = null;
  }

  /** Fulldome on (a config) or off (null). Resizes the canvas backing store to
   *  the square master and back; the internal render size never changes. */
  setDome(cfg: DomeConfig | null): void {
    this.domeCfg = cfg && cfg.enabled ? cfg : null;
    this.syncDomeFill();
    const cw = this.domeCfg ? this.domeCfg.res : this.w;
    const ch = this.domeCfg ? this.domeCfg.res : this.h;
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
    if (!this.domeCfg && this.dome) { this.dome.dispose(); this.dome = null; this.domeTex = null; }
  }

  /** A dome slider overridden for this frame (a modulator or a Meta knob). The
   *  base comes back with the next setDome, every frame. */
  setDomeParam(field: DomeModField, value: number): void {
    if (!this.domeCfg || !Number.isFinite(value)) return;
    const r = DOME_MOD_RANGE[field];
    this.domeCfg = { ...this.domeCfg, [field]: Math.max(r.min, Math.min(r.max, value)) };
    if (field === 'scale') this.syncDomeFill();
  }

  /** The shaders' DOME_FILL (domeSignal.ts) : the horizon's radius on the
   *  frame's disc while full-dome fill spreads the frame over the dome. The
   *  horizon sits at 180 / aperture of the master's radius, and the frame's disc
   *  is the master's divided by the scale (dome.ts : z = rot(q) / scale), so a
   *  scaled-up frame puts the horizon nearer its center. (The offset moves the
   *  frame's center off the zenith : that is left out, the horizon stays a circle
   *  about the frame's center.) */
  private syncDomeFill(): void {
    const d = this.domeCfg;
    setDomeFill(isDomeFill(d) && d ? 180 / Math.max(90, d.aperture) / Math.max(0.05, d.scale) : 0);
    // any mapping : the dome stage draws the Finalizer's film / digital grain
    setDomeGrain(!!d);
  }
  /** The dome slider's value this frame, null while the dome is off. */
  domeParam(field: DomeModField): number | null {
    return this.domeCfg ? this.domeCfg[field] : null;
  }

  /** The output transform's base, set every frame (modulation overrides after). */
  setOutXform(cfg: OutXform): void {
    this.outXCfg = cfg;
  }
  /** An output-transform slider overridden for this frame (a modulator or a Meta knob). */
  setOutXformParam(field: OutXformField, value: number): void {
    if (!Number.isFinite(value)) return;
    const r = OUTX_MOD_RANGE[field];
    this.outXCfg = { ...this.outXCfg, [field]: Math.max(r.min, Math.min(r.max, value)) };
  }
  /** Its value this frame; null while the dome is on (the dome's own mapping rules). */
  outXformParam(field: OutXformField): number | null {
    return this.domeCfg ? null : this.outXCfg[field];
  }
  /** Back to no spin angle (the transform's reset). */
  resetOutXformSpin(): void {
    // sliding, the turn so far goes into the rotation on its way home (no jump)
    if (this.outXCfg.slide > 0.001 && this.outXGlide.set) this.outXGlide.x[3] += this.outXSpin;
    this.outXSpin = 0;
  }

  /** The output transform as drawn this frame : the set values, or on their
   *  way there (slide and glide). */
  private glideOutXform(dt: number): OutXform {
    const c = this.outXCfg;
    const t = this.outXTarget;
    t[0] = c.offsetX; t[1] = c.offsetY; t[2] = c.scale; t[3] = c.rotate; t[4] = c.spin;
    if (!(c.slide > 0.001)) {
      glideStep(this.outXGlide, t, 0, 0, dt);
      return c;
    }
    const x = glideStep(this.outXGlide, t, c.slide, c.glide, dt, OUTX_WRAP);
    return { ...c, offsetX: x[0], offsetY: x[1], scale: Math.max(0, x[2]), rotate: x[3], spin: x[4] };
  }

  /** The Finalizer shape AFTER THE WARP : the projector's warp corners (null :
   *  none, a plain fit) and its proportions (w / h; 0 : this frame's own). The
   *  projector window warps a copy of this frame, so the shape is pre-measured
   *  through the same homography (outputShape.ts). */
  setShapeWarp(corners: number[] | null, projAspect: number): void {
    const c = corners && corners.length === 8 ? corners : null;
    const key = c ? c.join(',') : '';
    if (key !== this.shapeWarpKey) {
      this.shapeWarpKey = key;
      this.shapeWarpM = warpHomography(c ?? [0, 0, 1, 0, 1, 1, 0, 1]);
    }
    this.shapeProjAspect = projAspect > 0 ? projAspect : 0;
  }

  /** The shape's depth lean and, when asked, its after-the-warp measure. A
   *  domemaster has no projector warp : there it stays in the frame. */
  private shapeExtra(): ShapeExtra {
    // A square frame is letterboxed into a square on the projector window
    // (OutputPresenter), so its corners live in a square : aspect 1 there.
    const post = this.fzPost && !this.domeCfg
      ? { m: this.shapeWarpM, aspect: this.w === this.h ? 1 : this.shapeProjAspect || this.w / this.h }
      : null;
    return { tilt: this.fzTilt, turn: this.fzTurn, post };
  }

  /** Set the projection warp for the present pass. `corners` = 8 normalized
   *  numbers (TL,TR,BR,BL x,y; top-left origin) or null to disable. */
  setWarp(corners: number[] | null, grid: boolean, feather = 0): void {
    if (!corners || corners.length !== 8) {
      this.warpActive = false;
      return;
    }
    this.warpActive = true;
    this.warpGridOn = grid;
    this.warpFeather = Math.max(0, feather);
    // Numeric diff (a join() would allocate a string every frame while warping).
    let changed = this.warpCorners.length !== corners.length;
    if (!changed) for (let i = 0; i < corners.length; i++) if (this.warpCorners[i] !== corners[i]) { changed = true; break; }
    if (changed) {
      this.warpCorners = corners.slice();
      this.warpVertsW = 0; // rebuilt at the next present
    }
  }

  /** Blit `tex` into `fbo` unchanged (used to keep the crossfade snapshot). */
  /** The Background's working pair at the current size (see bgWork). */
  private bgPair(): PingPong {
    if (!this.bgWork || this.bgWork.w !== this.w || this.bgWork.h !== this.h) {
      this.bgWork?.dispose(this.gl);
      this.bgWork = new PingPong(this.gl, this.w, this.h);
    }
    return this.bgWork;
  }

  /** An opaque black texture (1×1, sampled everywhere) : "nothing under". */
  private blackTex(): WebGLTexture {
    if (!this.black1) {
      const gl = this.gl;
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      this.black1 = t;
    }
    return this.black1;
  }

  /** Clear a framebuffer to one color. */
  private clearTo(fbo: WebGLFramebuffer, r: number, g: number, b: number, a: number): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(r, g, b, a);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /** GROUP mode : the layers' group over the Background (GROUP_FS). */
  private groupOver(target: WebGLFramebuffer, bg: WebGLTexture, grp: WebGLTexture): void {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.groupProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bg); gl.uniform1i(this.uGBg, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, grp); gl.uniform1i(this.uGGrp, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  /** One layer onto a stack (`pp` : the accumulator, or the Background's group). */
  private drawLayer(L: ISFLayer, mode: BlendMode, pp: PingPong): void {
    // An empty layer's blend leaves the stack as it is (Consume keeps a field, so it runs).
    if (L.blankSkipped && mode !== 'consume') return;
    const field = mode === 'consume' ? this.consumeField(L, pp.read()) : undefined;
    this.blendInto(pp.write(), pp.read(), L.texture(), mode, L.opacity, L.mask, field);
    pp.swap();
  }

  /** Consume against a stack : the layer (eating toward phi = 1) and the stack
   *  below fight over the frame through the layer's own field. */
  private consumeField(L: ISFLayer, base: WebGLTexture): WebGLTexture {
    const gl = this.gl;
    if (!L.stackReagent || L.stackReagent.w !== this.w || L.stackReagent.h !== this.h) {
      L.stackReagent?.dispose(gl);
      L.stackReagent = new PingPong(gl, this.w, this.h);
    }
    return this.stepReagent(L.stackReagent, L.texture(), base, 0.5);
  }

  /** The master's picture over black, into a chain buffer it is not in (one
   *  pass). */
  private flattenMaster(tex: WebGLTexture): WebGLTexture {
    const gl = this.gl;
    let t = this.chain.next();
    if (t.tex === tex) t = this.chain.next();
    gl.bindVertexArray(this.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.flattenProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(this.uFTex, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    return t.tex;
  }

  private copyInto(fbo: WebGLFramebuffer, tex: WebGLTexture): void {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.copyProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(this.uCTex, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  /**
   * Reconcile the engine against the store's CompositionState. Called once per
   * frame before render() : the single write path shared by UI, session loads,
   * OSC, and modulators. Shader hot-swaps preserve feedback buffers (brief §1).
   */
  /** Transport BPM, synced from the composition each frame (grain-clock sync). */
  bpm = 120;

  syncFromState(c: CompositionState, sourceById: (id: string) => string | null) {
    this.bpm = c.bpm || 120;
    setTempoBpm(this.bpm); // the beat-synced ISF phases (Shatter's grab) read it
    this.shared.budget.n = this.sceneHold ? LOADS_PER_FRAME_HOLD : LOADS_PER_FRAME; // cap new shader compiles this frame
    this.shared.budget.until = performance.now() + (this.sceneHold ? LOAD_MS_PER_FRAME_HOLD : LOAD_MS_PER_FRAME); // ...and cap the time they take
    this.shared.budget.deferred = 0;
    pumpLinks(); // our programs waiting for their turn to link (linkGate.ts)
    this.shared.isf?.tick(performance.now()); // finished background compiles become renderers
    sweepPrepared(this.shared.gl, this.w, this.h, performance.now()); // natives made ahead nobody took
    for (let i = 0; i < this.layers.length && i < c.layers.length; i++) {
      const l = c.layers[i];
      const L = this.layers[i];
      // Each slot is a generator, a video, or empty : reconcile both engines so
      // switching kinds swaps cleanly (video↔generator never overlap). The Text
      // generator is NATIVE (a TS class, no ISF compile) : route it to setText.
      // The slot's sidechain ref travels to the layer each frame, so an ISF
      // source that reads another layer gets it at draw time.
      L.sideRefA = l.sourceA.sidechain ?? null;
      L.sideRefB = l.sourceB?.sidechain ?? null;
      const nativeA = l.sourceA.kind === 'generator' && NATIVE_SOURCE_IDS.has(l.sourceA.shaderId ?? '');
      const isTextA = l.sourceA.kind === 'generator' && l.sourceA.shaderId === 'gen-text';
      const isParamA = l.sourceA.kind === 'generator' && l.sourceA.shaderId === 'gen-parametric';
      const natA = l.sourceA.kind === 'generator' && nativeGeneratorFactory(l.sourceA.shaderId) ? l.sourceA.shaderId ?? null : null;
      const isCollA = l.sourceA.kind === 'generator' && l.sourceA.shaderId === 'gen-collage';
      const wantA = l.sourceA.kind === 'generator' && !nativeA ? l.sourceA.shaderId : null;
      const wantVidA = l.sourceA.kind === 'video' ? (l.sourceA.mediaId ?? null) : null;
      const wantCapA = l.sourceA.kind === 'capture' ? (l.sourceA.mediaId ?? null) : null;
      // (a named stream carries its name : 'host:port#name')
      const wantHiveA = l.sourceA.kind === 'hive' && l.sourceA.mediaId ? l.sourceA.mediaId + (l.sourceA.hiveName ? `#${l.sourceA.hiveName}` : '') : null;
      const wantAsmA = l.sourceA.kind === 'assemble' ? (l.sourceA.mediaId ?? null) : null;
      if (wantA !== L.shaderIdA) L.setShader('A', wantA, wantA ? sourceById(wantA) : null);
      L.setVideo('A', wantVidA, i);
      L.setCapture('A', wantCapA, l.sourceA.mediaName);
      L.setHive('A', wantHiveA);
      L.setAssemble('A', wantAsmA, l.sourceA.edl, l.sourceA.videoLoop ?? true, l.sourceA.mediaPath ?? null);
      if (wantAsmA) L.assemble('A')?.setTriggerOnly(!!l.sourceA.asmTriggerOnly);
      L.setText('A', isTextA
        ? { text: l.sourceA.text ?? 'OPSIA', inputs: l.sourceA.inputs, sidechain: l.sourceA.sidechain ?? null }
        : null);
      L.setParam('A', isParamA ? { inputs: l.sourceA.inputs } : null);
      L.setNative('A', natA, natA ? l.sourceA.inputs : null, l.sourceA.handOps, l.sourceA);
      L.setSilhouette('A', l.sourceA.kind === 'generator' && l.sourceA.shaderId === 'gen-silhouette' ? { inputs: l.sourceA.inputs } : null);
      L.setCollage('A', isCollA ? { pool: l.sourceA.collagePool ?? [], edls: l.sourceA.collageEdls ?? [], inputs: l.sourceA.inputs, folder: l.sourceA.collageFolder } : null);
      L.setAudio('A', l.sourceA.kind === 'audio' && l.sourceA.mediaId ? { url: l.sourceA.mediaId, path: l.sourceA.mediaPath ?? '', inputs: l.sourceA.inputs } : null, i);
      const nativeB = !!l.sourceB && l.sourceB.kind === 'generator' && NATIVE_SOURCE_IDS.has(l.sourceB.shaderId ?? '');
      const isTextB = !!l.sourceB && l.sourceB.kind === 'generator' && l.sourceB.shaderId === 'gen-text';
      const isParamB = !!l.sourceB && l.sourceB.kind === 'generator' && l.sourceB.shaderId === 'gen-parametric';
      const natB = l.sourceB && l.sourceB.kind === 'generator' && nativeGeneratorFactory(l.sourceB.shaderId) ? l.sourceB.shaderId ?? null : null;
      const isCollB = !!l.sourceB && l.sourceB.kind === 'generator' && l.sourceB.shaderId === 'gen-collage';
      const wantB = l.sourceB && l.sourceB.kind === 'generator' && !nativeB ? l.sourceB.shaderId : null;
      const wantVidB = l.sourceB && l.sourceB.kind === 'video' ? (l.sourceB.mediaId ?? null) : null;
      const wantCapB = l.sourceB && l.sourceB.kind === 'capture' ? (l.sourceB.mediaId ?? null) : null;
      const wantHiveB = l.sourceB && l.sourceB.kind === 'hive' && l.sourceB.mediaId ? l.sourceB.mediaId + (l.sourceB.hiveName ? `#${l.sourceB.hiveName}` : '') : null;
      const wantAsmB = l.sourceB && l.sourceB.kind === 'assemble' ? (l.sourceB.mediaId ?? null) : null;
      if (wantB !== L.shaderIdB) L.setShader('B', wantB, wantB ? sourceById(wantB) : null);
      L.setVideo('B', wantVidB, i);
      L.setCapture('B', wantCapB, l.sourceB?.mediaName);
      L.setHive('B', wantHiveB);
      L.setAssemble('B', wantAsmB, l.sourceB?.edl, l.sourceB?.videoLoop ?? true, l.sourceB?.mediaPath ?? null);
      if (wantAsmB) L.assemble('B')?.setTriggerOnly(!!l.sourceB?.asmTriggerOnly);
      L.setText('B', isTextB && l.sourceB
        ? { text: l.sourceB.text ?? 'OPSIA', inputs: l.sourceB.inputs, sidechain: l.sourceB.sidechain ?? null }
        : null);
      L.setParam('B', isParamB && l.sourceB ? { inputs: l.sourceB.inputs } : null);
      L.setNative('B', natB, natB && l.sourceB ? l.sourceB.inputs : null, l.sourceB?.handOps, l.sourceB);
      L.setSilhouette('B', !!l.sourceB && l.sourceB.kind === 'generator' && l.sourceB.shaderId === 'gen-silhouette' ? { inputs: l.sourceB.inputs } : null);
      L.setCollage('B', isCollB && l.sourceB ? { pool: l.sourceB.collagePool ?? [], edls: l.sourceB.collageEdls ?? [], inputs: l.sourceB.inputs, folder: l.sourceB.collageFolder } : null);
      L.setAudio('B', l.sourceB?.kind === 'audio' && l.sourceB.mediaId ? { url: l.sourceB.mediaId, path: l.sourceB.mediaPath ?? '', inputs: l.sourceB.inputs } : null, i);
      L.setVideoPlayback('A', l.sourceA);
      L.setVideoPlayback('B', l.sourceB);
      L.setFraming('A', l.sourceA, i);
      L.setFraming('B', l.sourceB, i);
      L.blend = l.blend;
      L.opacity = l.opacity;
      L.mute = l.mute;
      L.solo = l.solo;
      L.feedbackAmount = l.feedback ? l.feedbackAmount : 0;
      L.loopBlend = Math.max(0, LOOP_BLENDS.indexOf(l.loopBlend ?? 'mix'));
      L.loopDelaySec = l.feedback ? loopDelaySec(l, this.bpm) : 0;
      L.loopSynced = (l.loopSync ?? 0) > 0;
      L.loopFromA = l.sourceA.kind === 'feedback' ? loopFromOf(l.sourceA, i, this.layers.length) : null;
      L.loopFromB = l.sourceB?.kind === 'feedback' ? loopFromOf(l.sourceB, i, this.layers.length) : null;
      L.sourceMix = l.sourceMix;
      L.sourceBlend = l.sourceBlend ?? 'normal';
      L.harmony = l.harmony ?? 0;
      L.speed = l.speed ?? 1;
      L.mask = l.mask ?? null;
      // for-in : entries() would allocate a pair-array per slot per frame.
      for (const k in l.sourceA.inputs) L.setInput('A', k, l.sourceA.inputs[k]);
      if (l.sourceB) for (const k in l.sourceB.inputs) L.setInput('B', k, l.sourceB.inputs[k]);
      L.rackA.sync(l.sourceAFx, sourceById);
      L.rackB.sync(l.sourceBFx, sourceById);
      L.rackLayer.sync(l.fx, sourceById);
      L.rackLoop.sync(l.loopFx ?? [], sourceById);
    }
    this.masterRack.sync(c.master, sourceById);

    // ── Background slab reconcile (generator-only source + rack + mix). ──
    const bg = c.background;
    const bgId = bg && bg.source.kind === 'generator' ? bg.source.shaderId : null;
    const bgNative = NATIVE_SOURCE_IDS.has(bgId ?? '');
    // Native ids never reach loadIsf : their "shader" is a header-only stub.
    const wantBg = bgNative ? null : bgId;
    if (bgId === 'gen-collage' && bg) {
      if (!this.bgCollage) this.bgCollage = new CollageSource(this.shared.gl, this.w, this.h);
      this.bgCollage.update(
        bg.source.collagePool ?? [],
        bg.source.collageEdls ?? [],
        bg.source.inputs,
        bg.source.collageFolder ?? ''
      );
    } else if (this.bgCollage) {
      this.bgCollage.dispose();
      this.bgCollage = null;
    }
    if (bgId === 'gen-parametric' && bg) {
      if (!this.bgParam) this.bgParam = new ParametricSource(this.shared.gl, this.w, this.h);
      this.bgParam.update(bg.source.inputs);
    } else if (this.bgParam) {
      this.bgParam.dispose();
      this.bgParam = null;
    }
    const bgNatId = bg && nativeGeneratorFactory(bgId) ? bgId : null;
    this.bgNat = syncNativeSlot(this.bgNat, this.shared.gl, this.w, this.h, bgNatId, bgNatId && bg ? bg.source.inputs : null, bg?.source.handOps, bg ? { path: bg.source.modelPath, files: bg.source.modelFiles, text: bg.source.text } : undefined);
    if (nativePending(this.bgNat)) this.shared.budget.deferred++;
    // 'gen-text' is native (kept out of loadIsf) but has no background handler :
    // TextSource.render needs a sidechain texture the background path never wires,
    // so it can't satisfy the one-arg bgNativeSource contract. The curated picker
    // (BG_EXCLUDED) hides it, so this is only reachable via OSC / session-load —
    // warn once so the blank slab is diagnosable instead of a silent mystery.
    if (bgId === 'gen-text' && !this.bgTextWarned) {
      this.bgTextWarned = true;
      console.warn('[background] gen-text is not supported as a background source : the slab renders blank');
    }
    if (wantBg !== this.bgShaderId) {
      const src = wantBg ? sourceById(wantBg) : null;
      const got = wantBg && src ? acquireIsf(this.shared, wantBg, src) : null;
      if (got !== undefined) {
        this.bgIsf?.cleanup();
        this.bgIsf = got;
        this.bgShaderId = wantBg;
      } // else: not compiled yet / budget spent : retry next frame (id left unrecorded)
    }
    if (this.bgIsf && bg) {
      for (const k in bg.source.inputs) this.bgIsf.setValue(k, bg.source.inputs[k]);
    }
    this.bgRack.sync(bg?.fx ?? [], sourceById);
    this.bgOpacity = bg && bg.source.shaderId ? bg.opacity : 0;
    // (an engine whose programs still link draws nothing yet)
    this.bgNativeSource = this.bgCollage ?? this.bgParam ?? (this.bgNat && nativeShowing(this.bgNat) ? this.bgNat.src : null);
    this.bgSpeed = bg?.speed ?? 0.25;
    this.bgDepth = bg?.depth ?? 0;
    this.bgIsolate = bg?.blendMode === 'isolate';

    // Finalizer output-stage params (native shape + outside fill). Read straight
    // off the pinned finalizer's inputs.
    const fin = c.master.find((f) => f.shaderId === 'fx-finalizer' && f.enabled);
    const fi = fin?.inputs ?? {};
    const numf = (v: number | number[] | undefined, d: number): number => (typeof v === 'number' ? v : d);
    this.fzInstId = fin?.id ?? null;
    this.fzShape = fin ? Math.round(numf(fi.outShape, 0)) : 0;
    this.fzSize = numf(fi.outSize, 0.7);
    this.fzAngle = numf(fi.outAngle, 0);
    this.fzPosX = numf(fi.outPosX, 0);
    this.fzPosY = numf(fi.outPosY, 0);
    this.fzBgSrc = Math.round(numf(fi.outBgSource, 0));
    this.fzBgColor = Array.isArray(fi.outBgColor) ? fi.outBgColor : [0, 0, 0];
    this.fzDepth = numf(fi.outDepth, 0);
    this.fzShadowAngle = numf(fi.outShadowAngle, -0.98);
    this.fzPersp = numf(fi.outPerspective, 0);
    this.fzFeather = numf(fi.outFeather, 0);
    this.fzPost = numf(fi.outPostWarp, 0) > 0.5 || (fi.outPostWarp as unknown) === true;
    this.fzTilt = numf(fi.outTilt, 0);
    this.fzTurn = numf(fi.outTurn, 0);
    // Cameraless / direct-film draw-hold (native, applied after the shaper).
    this.cfHold = fin ? Math.round(numf(fi.filmHold, 0)) : 0;
    this.cfRate = numf(fi.filmRate, 8);
    this.cfJitter = numf(fi.filmJitter, 0.3);
    this.cfBoil = numf(fi.filmBoil, 0.35);
    this.cfFlutter = numf(fi.filmFlutter, 0.2);
    this.cfBlank = numf(fi.filmBlank, 0);
    this.cfBlankMode = Math.round(numf(fi.filmBlankMode, 0));
    this.cfGranule = numf(fi.filmGranule, 0);
    this.cfSplice = numf(fi.filmSplice, 0);
    this.cfGrab = numf(fi.filmGrab, 0);
    this.fdDust = numf(fi.filmDust, 0);
    this.fdScratch = numf(fi.filmScratch, 0);
    this.fdGauge = Math.round(numf(fi.filmGauge, 1));
    this.fdDirt = Math.round(numf(fi.filmDirt, 0));
    this.fdBurst = numf(fi.filmBurst, 0);
    // Its grain, for the dome stage (drawn there in master pixels).
    this.domeGrainOpac = fin ? fin.opacity ?? 1 : 0;
    this.domeGrain = {
      amount: numf(fi.grain, 0) * this.domeGrainOpac,
      character: Math.round(numf(fi.character, 1)),
      size: numf(fi.grainSize, 1.5),
      chroma: numf(fi.chroma, 0),
      alpha: numf(fi.alpha, 1)
    };

    // Context PBR surface: feed the selected material's maps (or the neutral
    // flat set) into the Context unit's image inputs every frame. Lazy : no
    // texture leaves disk until a material is first selected.
    const ctx = c.master.find((f) => f.shaderId === 'fx-context');
    if (ctx) {
      if (!this.pbrLib) this.pbrLib = new PbrLib(this.gl);
      const own = Math.round(numf(ctx.inputs.pbrTexture, 0));
      const idx = own > 0 ? own : this.feelMaterial;
      const maps = idx > 0 ? this.pbrLib.get(idx) : this.pbrLib.neutralMaps();
      this.masterRack.setUnitImage(ctx.id, 'pbrNormal', maps.normal);
      this.masterRack.setUnitImage(ctx.id, 'pbrHeight', maps.height);
      this.masterRack.setUnitImage(ctx.id, 'pbrAO', maps.ao);
      // The surface's base, pushed every frame : the sync above only sends the
      // keys the Context holds, and it rarely holds these (a new Context has
      // none), so a value written over them (Feel's Texture, the off switch
      // below) stuck in the shader after it let go : the material kept swaying
      // with the evolution slider at 0, or a material picked later showed no
      // relief at all. The shader is told the material (Feel's Texture lends
      // paper when the session has none). Texture "off" hard-zeroes the relief so
      // the stage is a guaranteed passthrough whatever the sliders hold, and so
      // does a material only Feel lends (Texture raises it from 0 the same frame;
      // the frame it lets go would else show the stored relief on paper).
      this.masterRack.setUnitInput(ctx.id, 'pbrTexture', idx);
      this.masterRack.setUnitInput(ctx.id, 'pbrAmount', own > 0 ? numf(ctx.inputs.pbrAmount, 0.5) : 0);
      this.masterRack.setUnitInput(ctx.id, 'pbrEvolve', numf(ctx.inputs.pbrEvolve, 0));
    }
    // Vibe's chord chroma, the same way : Tonicity writes it, and a Vibe Palette
    // rarely holds the key (makeVibePalette has none), so it stuck where Tonicity
    // left it.
    const vibe = c.master.find((f) => f.shaderId === 'fx-vibe');
    if (vibe) this.masterRack.setUnitInput(vibe.id, 'chroma', numf(vibe.inputs.chroma, 0.55));
  }

  /** Direct write to an FX unit's ISF input in any rack (modulation path). */
  setFxInput(scope: FxScope, instId: string, name: string, value: number | number[]): void {
    if (scope.kind === 'master') {
      this.masterRack.setUnitInput(instId, name, value);
      // The Finalizer's out* params are applied NATIVELY (the shader ignores
      // them) : mirror modulated writes onto the fz fields, else modulation
      // moves the sliders but never the picture. syncFromState sets the base
      // each frame; applyModulation runs after it, so this wins the frame.
      if (instId === this.fzInstId && typeof value === 'number') {
        switch (name) {
          case 'outShape': this.fzShape = Math.round(value); break;
          case 'outSize': this.fzSize = value; break;
          case 'outAngle': this.fzAngle = value; break;
          case 'outPosX': this.fzPosX = value; break;
          case 'outPosY': this.fzPosY = value; break;
          case 'outBgSource': this.fzBgSrc = Math.round(value); break;
          case 'outDepth': this.fzDepth = value; break;
          case 'outShadowAngle': this.fzShadowAngle = value; break;
          case 'outPerspective': this.fzPersp = value; break;
          case 'outFeather': this.fzFeather = value; break;
          case 'outPostWarp': this.fzPost = value > 0.5; break;
          case 'outTilt': this.fzTilt = value; break;
          case 'outTurn': this.fzTurn = value; break;
          case 'filmHold': this.cfHold = Math.round(value); break;
          case 'filmRate': this.cfRate = value; break;
          case 'filmJitter': this.cfJitter = value; break;
          case 'filmBoil': this.cfBoil = value; break;
          case 'filmFlutter': this.cfFlutter = value; break;
          case 'filmBlank': this.cfBlank = value; break;
          case 'filmBlankMode': this.cfBlankMode = Math.round(value); break;
          case 'filmGranule': this.cfGranule = value; break;
          case 'filmSplice': this.cfSplice = value; break;
          case 'filmGrab': this.cfGrab = value; break;
          case 'filmDust': this.fdDust = value; break;
          case 'filmScratch': this.fdScratch = value; break;
          case 'filmGauge': this.fdGauge = Math.round(value); break;
          case 'filmDirt': this.fdDirt = Math.round(value); break;
          case 'filmBurst': this.fdBurst = value; break;
          // (the grain : the shader takes it, the dome stage reads it too)
          case 'grain': this.domeGrain.amount = value * this.domeGrainOpac; break;
          case 'character': this.domeGrain.character = Math.round(value); break;
          case 'grainSize': this.domeGrain.size = value; break;
          case 'chroma': this.domeGrain.chroma = value; break;
          case 'alpha': this.domeGrain.alpha = value; break;
        }
      }
      return;
    }
    if (scope.kind === 'background') {
      this.bgRack.setUnitInput(instId, name, value);
      return;
    }
    const L = this.layers[scope.layer];
    if (!L) return;
    L.rackFor(scope.kind).setUnitInput(instId, name, value);
  }

  /** Direct write to the Background slab's source ISF input (modulation path).
   *  syncFromState re-applies the store base each frame first, so a modulated
   *  write here wins the frame it lands in : same contract as setFxInput. */
  setBgSourceInput(name: string, value: number | number[]): void {
    this.bgIsf?.setValue(name, value);
    this.bgCollage?.setInput(name, value);
    this.bgParam?.setInput(name, value);
    this.bgNat?.src.setInput(name, value);
  }

  /** Live override of an FX unit's dry/wet opacity in any rack (modulation path).
   *  Scope dispatch mirrors setFxInput; the write wins the frame (post-sync). */
  setFxOpacity(scope: FxScope, instId: string, value: number): void {
    if (scope.kind === 'master') { this.masterRack.setUnitOpacity(instId, value); return; }
    if (scope.kind === 'background') { this.bgRack.setUnitOpacity(instId, value); return; }
    const L = this.layers[scope.layer];
    if (!L) return;
    L.rackFor(scope.kind).setUnitOpacity(instId, value);
  }

  /** Live override of a layer's own compositor controls : opacity, A-B source
   *  mix, or blend-against-the-stack mode (as an index into BLEND_MODES). The
   *  render reads these fields directly; syncFromState re-seeds the base each
   *  frame, applyModulation runs after, so the override wins the frame. */
  /** The Background's opacity / speed / shadow, overridden for this frame. */
  setBgParam(field: 'opacity' | 'speed' | 'depth', value: number): void {
    if (!Number.isFinite(value)) return;
    if (field === 'opacity') this.bgOpacity = value < 0 ? 0 : value > 1 ? 1 : value;
    else if (field === 'speed') this.bgSpeed = value < 0 ? 0 : value > 4 ? 4 : value;
    else this.bgDepth = value < 0 ? 0 : value > 1 ? 1 : value;
  }

  setLayerParam(layer: number, field: 'opacity' | 'mix' | 'blend' | 'harmony', value: number): void {
    const L = this.layers[layer];
    if (!L) return;
    const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
    if (field === 'opacity') L.opacity = clamp01(value);
    else if (field === 'mix') L.sourceMix = clamp01(value);
    else if (field === 'harmony') L.harmony = value < -1 ? -1 : value > 1 ? 1 : value;
    else {
      const i = Math.round(value);
      L.blend = BLEND_MODES[i < 0 ? 0 : i >= BLEND_MODES.length ? BLEND_MODES.length - 1 : i];
    }
  }

  /** Composite top texture over base into target using the given blend mode. */
  private blendInto(target: WebGLFramebuffer, base: WebGLTexture, top: WebGLTexture, mode: BlendMode, opacity: number, mask?: LayerMask | null, state?: WebGLTexture) {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.blendProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, base); gl.uniform1i(this.uBase, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, top);  gl.uniform1i(this.uTop, 1);
    // The consume field, or base as a dummy (the branch reading it isn't taken).
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, state ?? base); gl.uniform1i(this.uBState, 2);
    gl.uniform1i(this.uMode, this.modeIndex[mode]);
    gl.uniform1f(this.uOpac, opacity);
    const m = this.uMask;
    if (mask && mask.mode > 0) {
      gl.uniform1i(m.mMode, Math.round(mask.mode)); gl.uniform1i(m.mInvert, mask.invert ? 1 : 0);
      gl.uniform1f(m.mSoft, mask.soft); gl.uniform1f(m.mLumaLo, mask.lumaLo); gl.uniform1f(m.mLumaHi, mask.lumaHi);
      gl.uniform1f(m.mAngle, mask.angle); gl.uniform1f(m.mPos, mask.pos);
      gl.uniform1f(m.mCx, mask.cx); gl.uniform1f(m.mCy, mask.cy);
      gl.uniform1f(m.mSize, mask.size); gl.uniform1f(m.mAspect, mask.aspect); gl.uniform1f(m.mRound, mask.round);
    } else {
      gl.uniform1i(m.mMode, 0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  /** An effect unit's dry and wet, combined in its blend inside its area (FXMIX_FS). */
  private fxMixInto(target: WebGLFramebuffer, dry: WebGLTexture, wet: WebGLTexture, u: UnitMix, side: WebGLTexture | null, field: WebGLTexture | null = null): void {
    const gl = this.gl;
    const U = this.uFxMix;
    const ba = u.ba;
    gl.bindVertexArray(this.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.fxMixProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dry); gl.uniform1i(U.dry, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, wet); gl.uniform1i(U.wet, 1);
    // (no layer there : black, so the area is empty; inverted, everywhere)
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, side ?? this.blackTex()); gl.uniform1i(U.side, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, field ?? this.blackTex()); gl.uniform1i(U.uState, 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(U.mode, u.shownBlend);
    gl.uniform1i(U.area, u.shownArea);
    gl.uniform1i(U.inv, u.shownInv >= 0.5 ? 1 : 0);
    gl.uniform1f(U.k, u.opacity);
    gl.uniform1f(U.soft, ba.soft);
    const aspect = this.w / Math.max(1, this.h);
    gl.uniform1f(U.aspect, aspect);
    if (u.shownArea === 1) gl.uniform4f(U.aP, ba.x, ba.y, ba.r, 0);
    else if (u.shownArea === 2) {
      const a = (ba.angle * Math.PI) / 180;
      const c = Math.cos(a), s = Math.sin(a);
      // the frame's whole width along that way (so 0..1 spans it at any angle)
      gl.uniform4f(U.aP, c, s, ba.pos, Math.max(1e-3, aspect * Math.abs(c) + Math.abs(s)));
    } else gl.uniform4f(U.aP, ba.lo, ba.hi, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  /** One step of a Consume competition field : `a` eats toward phi = 1, `b`
   *  toward 0, `rate` sets how hard. Returns the field just written. */
  private stepReagent(st: PingPong, a: WebGLTexture, b: WebGLTexture, rate: number): WebGLTexture {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, st.write());
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.reagentProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.uniform1i(this.uRA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.uniform1i(this.uRB, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, st.read()); gl.uniform1i(this.uRState, 2);
    gl.uniform2f(this.uRTexel, 1 / this.w, 1 / this.h);
    gl.uniform1f(this.uRRate, rate);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const out = st.out();
    st.swap();
    return out;
  }

  // ── The Mixer's A/B swatches (abHarmony.ts) : each layer's sources' mean
  // colors, read back a few times a second while the Mixer shows them. A tiny
  // capture of the parked A and of B, through the async readback the outputs
  // use (never a stall), averaged on the CPU when it lands.
  private abSwatchAt = [0, 0, 0, 0];
  private abSwatchCaps = new Map<string, FrameCapture>();
  private abSwatchDue(li: number, now: number): boolean {
    if (!abSwatchWanted() || now - this.abSwatchAt[li] < 250) return false;
    this.abSwatchAt[li] = now;
    return true;
  }
  /** The two sources' colors into the layer's own means (abHarmony.ts), eased
   *  from its last measure; returns the measure just made. */
  private measureSources(L: ISFLayer, a: WebGLTexture, b: WebGLTexture, timeMs: number): WebGLTexture {
    const gl = this.gl;
    if (!L.means) {
      L.means = new PingPong(gl, 3, 1);
      L.meansAt = -1;
    }
    // About 0.12 s to settle (frame rate free); a first look or a stale one
    // (harmony was off, the Mixer closed : over 0.4 s) takes the new one whole.
    const since = L.meansAt < 0 ? -1 : timeMs - L.meansAt;
    const rate = since <= 0 || since > 400 ? 1 : 1 - Math.exp(-since / 120);
    L.meansAt = timeMs;
    gl.bindVertexArray(this.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, L.means.write());
    gl.viewport(0, 0, 3, 1);
    gl.useProgram(this.meansProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.uniform1i(this.uMeA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.uniform1i(this.uMeB, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, L.means.read()); gl.uniform1i(this.uMePrev, 2);
    gl.uniform1f(this.uMeRate, rate);
    gl.uniform1f(this.uMeHarm, Math.max(-1, Math.min(1, L.harmony)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    L.means.swap();
    return L.means.read();
  }
  private abSwatchKick(name: string, tex: WebGLTexture): void {
    const gl = this.gl;
    try {
      let cap = this.abSwatchCaps.get(name);
      if (!cap) {
        cap = new FrameCapture(gl, 2);
        this.abSwatchCaps.set(name, cap);
      }
      cap.kick(tex, 3, 1, 'rgba-up', 3, this.vao);
    } catch (e) {
      console.error((e as Error).message);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
  }
  /** Average what came back; let the captures go once the Mixer is closed. */
  private abSwatchHarvest(): void {
    if (!abSwatchWanted()) {
      if (this.abSwatchCaps.size) {
        for (const c of this.abSwatchCaps.values()) c.dispose();
        this.abSwatchCaps.clear();
        abSwatches.fill(null);
      }
      return;
    }
    for (let li = 0; li < 4; li++) {
      const cap = this.abSwatchCaps.get(`ab${li}`);
      const f = cap?.harvestLatest();
      if (f && f.w >= 3) {
        const px = new Uint8Array(f.buf);
        const at = (x: number): [number, number, number] => [px[x * 4] / 255, px[x * 4 + 1] / 255, px[x * 4 + 2] / 255];
        abSwatches[li] = { a: at(0), b: at(1), side: Math.round(at(2)[0] * 2 - 1) };
      }
      if (f) cap!.recycle(f.buf);
      if (!this.layers[li]?.hasB()) abSwatches[li] = null;
    }
  }

  /** A/B mix into the shared mix target: mix(A, blendMode(A,B), x). The `consume`
   *  mode is stateful : it first evolves the layer's competition field one step. */
  private mixSources(
    a: WebGLTexture, b: WebGLTexture, x: number, mode: BlendMode, harmony = 0, layer?: ISFLayer
  ): WebGLTexture {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);

    // Consume/Reagent : advance the persistent competition field first.
    let stateTex = a; // dummy bind for non-consume modes (branch not taken)
    if (mode === 'consume' && layer) {
      if (!layer.reagent || layer.reagent.w !== this.w || layer.reagent.h !== this.h) {
        layer.reagent?.dispose(gl);
        layer.reagent = new PingPong(gl, this.w, this.h);
      }
      stateTex = this.stepReagent(layer.reagent, a, b, x);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.mixTarget.fbo);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.mixProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.uniform1i(this.uMA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.uniform1i(this.uMB, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, stateTex); gl.uniform1i(this.uMState, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, layer?.means ? layer.means.read() : this.meansTarget.tex); gl.uniform1i(this.uMMeans, 3);
    gl.uniform1i(this.uMMode, this.modeIndex[mode] ?? 0);
    gl.uniform1f(this.uMX, x);
    gl.uniform1f(this.uMBHue, Math.max(-1, Math.min(1, harmony))); // abHarmony.ts
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    return this.mixTarget.tex;
  }

  /** pp.write() = the loop blend of src and the returning picture (`loop`, the
   *  Loop rack's output, else pp.read() : the plain last frame), then swap. */
  private persist(L: ISFLayer, src: WebGLTexture, loop: WebGLTexture | null = null, room = false) {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, L.pp.write());
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.persistProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(this.uPSrc, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, loop ?? L.pp.read()); gl.uniform1i(this.uPPrev, 1);
    gl.uniform1i(this.uPMode, L.feedbackAmount > 0 ? L.loopBlend : 0);
    gl.uniform1i(this.uPRoom, room ? 1 : 0);
    // Cap just below 1 so trails always decay : infinite persistence is the
    // blooming failure mode the brief warns about.
    gl.uniform1f(this.uPAmt, Math.min(L.feedbackAmount, 0.97));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    L.pp.swap();
  }

  private lastNowMs = 0;
  private masterClockSec = 0;

  /** One frame. */
  render(timeMs: number) {
    const gl = this.gl;
    this.abSwatchHarvest();
    if (this.retiring.length) this.retireStep(); // (a scene that has left : a piece a frame)

    // Per-layer clocks (the Speed control): dt · speed, master at realtime.
    // The global-speed multiplier scales the real delta before it feeds any
    // clock, so 1/64×…64× stretches/compresses ALL motion without time jumps.
    const rawDt = this.lastNowMs > 0 ? Math.min(0.2, (timeMs - this.lastNowMs) / 1000) : 1 / 60;
    this.lastNowMs = timeMs;
    const dtSec = rawDt * this.globalSpeed;
    // (the double render's frame time : over OUT_SLOW_MS three frames running,
    // the outgoing side drops to every other frame)
    if (this.outgoing) this.outSlow = rawDt * 1000 > OUT_SLOW_MS ? this.outSlow + 1 : Math.max(0, this.outSlow - (this.outSlow >= 3 ? 0 : 1));
    // Refresh the shared audio texture (waveform + spectrum rows) : generators
    // with an `audioTex` input ride it element-by-element this frame.
    this.updateAudioTex();

    // Native convolution nodes (layer FX) resolve their sidechain to a live
    // texture: another layer's persisted output (previous frame for layers not
    // yet rendered : fine, the node keeps its own history). Assets land later.
    this.frameNo++;
    // The layers another unit read last frame (a sidechain, a Matte's matte, a
    // Text's fill, a Sonify tap) : a muted one still feeds them, so its racks stay live.
    const readNow = this.sideReadLast;
    this.sideReadLast = this.sideReading;
    this.sideReading = readNow;
    readNow.clear();

    // A shaped transition under way : the outgoing scene renders LIVE first (its
    // own layers, sources, effects and feedback, kept from the moment it began),
    // then the incoming one, and the transition stage composites the two through
    // its shape below (no frozen copy of the outgoing frame).
    const outTex = this.outgoing ? this.renderOutgoing(timeMs, rawDt, dtSec) : null;
    if (this.outgoing) for (const L of this.layers) L.soundGain = Math.min(L.soundGain, this.xfadeK);
    const composite = this.renderPicture(timeMs, rawDt, dtSec);

    // Scene crossfade: dissolve the frozen old frame into the new composite.
    // The only way a STRUCTURAL morph (Randomize All swaps shaders) can read as
    // a transition : parameter easing can't cross a shader change.
    let present = composite;
    if (this.xfadeActive && this.sceneHold) {
      // Session change : hold until this frame's sync deferred nothing, twice
      // running (the second lets fresh feedback buffers draw once), or the cap.
      if (this.sceneHoldSince < 0) this.sceneHoldSince = timeMs;
      this.sceneSettled = this.shared.budget.deferred === 0 ? this.sceneSettled + 1 : 0;
      const holdMax = this.shared.isf?.background ? SCENE_HOLD_ASYNC_MS : SCENE_HOLD_MAX_MS;
      if (this.sceneSettled >= 2 || timeMs - this.sceneHoldSince > holdMax) this.sceneHold = false;
      else present = this.snapshot.tex;
    }
    if (this.xfadeActive && !this.sceneHold) {
      if (this.xfadeStartMs < 0) this.xfadeStartMs = timeMs;
      let k = (timeMs - this.xfadeStartMs) / this.xfadeMs;
      this.xfadeK = Math.max(0, Math.min(1, k));
      if (k >= 1) {
        this.xfadeActive = false;
        this.trans = null;
        this.endOutgoing(); // the outgoing scene has left : its layers go
      } else if (this.trans) {
        // A shaped handover (engine/transition.ts) : round about the zenith
        // under the dome's fill
        try {
          if (!this.transStage) this.transStage = new TransitionStage(gl);
          gl.bindVertexArray(this.vao);
          this.transStage.render(this.xfadeTarget.fbo, outTex ?? this.snapshot.tex, composite, this.w, this.h,
            this.trans, k, this.transSeed, this.domeCfg ? domeFill() : 0);
          gl.bindVertexArray(null);
          present = this.xfadeTarget.tex;
        } catch (e) {
          console.error((e as Error).message);
          this.trans = null; // a dissolve from here on
        }
      } else {
        k = k * k * (3 - 2 * k); // smoothstep
        this.blendInto(this.xfadeTarget.fbo, outTex ?? this.snapshot.tex, composite, 'normal', k);
        present = this.xfadeTarget.tex;
      }
    }
    // Monomedia freeze-drop: hold the frame shown when it began (captured at the end
    // of that frame, below).
    if (this.freezeActive && this.freezeCaptured) present = this.snapshot.tex;
    // Black (black.ts) : the finished frame toward black, before Flash safety (it
    // nets a fast cut too), so the preview and every output go black together,
    // the master FX's grain and dust included. A freeze holds the frame from
    // before it, so the two stay apart (a frame frozen under Black comes back lit).
    const preBlack = present;
    if (this.blackLevel < 0.999) {
      if (!this.blackTarget) this.blackTarget = makeTarget(gl, this.w, this.h);
      // black OVER the frame at 1 - level : its colors times the level exactly
      this.blendInto(this.blackTarget.fbo, present, this.blackTex(), 'normal', 1 - this.blackLevel);
      present = this.blackTarget.tex;
      this.blackIdleSince = -1;
    } else if (this.blackTarget) {
      if (this.blackIdleSince < 0) this.blackIdleSince = timeMs;
      else if (timeMs - this.blackIdleSince > 10000) {
        disposeTarget(gl, this.blackTarget);
        this.blackTarget = null;
      }
    }
    // Strobe-safety limiter : the very last stage on the presented frame, so it nets
    // ALL upstream flash sources (Shutter, Superimposition, Frame-Weave, Cameraless
    // blank, datamosh bloom, hard cuts…). It counts flashes per second (real time)
    // and only holds regions that are actually strobing (engine/strobeLimit.ts).
    if (this.strobeSafe > 0.02) {
      if (!this.strobeLimiter) this.strobeLimiter = new StrobeLimiter(gl);
      present = this.strobeLimiter.apply(present, this.strobeSafe, rawDt, this.w, this.h);
    } else {
      this.strobeLimiter?.reset(); // off : its history re-seeds when it comes back
    }
    // Output transform : the finished flat frame moved as one picture (slid,
    // scaled, turned, spun, flipped, its edges softened). After everything, before
    // the keystone; skipped at identity, and while the dome maps the frame itself.
    this.outTex = null;
    let shown = present;
    if (!this.domeCfg) {
      const ox = (this.outXGlided = this.glideOutXform(rawDt));
      this.outXSpin = (this.outXSpin + ox.spin * rawDt) % 360;
      if (outXformActive(ox, this.outXSpin)) {
        try {
          if (!this.outX) this.outX = new OutXformStage(gl);
          gl.bindVertexArray(this.vao);
          shown = this.outX.render(present, this.w, this.h, ox, this.outXSpin);
          this.outTex = shown;
        } catch (e) {
          console.error((e as Error).message);
          this.outXCfg = OUT_IDENTITY;
        }
      }
    }
    // Fulldome : render the domemaster from the flat composite; it replaces the
    // flat frame on the canvas (no keystone : a dome is mapped by its server).
    this.domeTex = null;
    if (this.domeCfg) {
      try {
        if (!this.dome) this.dome = new DomeStage(gl);
        gl.bindVertexArray(this.vao);
        this.domeTex = this.dome.render(present, this.w, this.h, this.domeCfg, timeMs / 1000, this.domeGrain);
      } catch (e) {
        console.error((e as Error).message);
        this.domeCfg = null;
        setDomeGrain(false); // the Finalizer draws its grain again
      }
    }
    if (this.cxTap) this.runCxTap(present, shown, rawDt); // Complex Output's windows
    // Present to canvas : warped (keystone quad) or straight full-screen.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    if (this.domeTex) {
      gl.bindVertexArray(this.vao);
      gl.useProgram(this.copyProg);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.domeTex); gl.uniform1i(this.uCTex, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else if (this.warpActive) {
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindVertexArray(this.warpVao);
      // The quad reaches a couple of pixels past the frame for its anti-aliased
      // edge : rebuilt when the corners or the canvas size change.
      if (this.warpVertsW !== this.canvas.width || this.warpVertsH !== this.canvas.height) {
        this.warpVertsW = this.canvas.width;
        this.warpVertsH = this.canvas.height;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.warpBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, computeWarpVerts(this.warpCorners, this.warpVertsW, this.warpVertsH));
      }
      gl.useProgram(this.warpProg);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shown); gl.uniform1i(this.uWTex, 0);
      gl.uniform1f(this.uWGrid, this.warpGridOn ? 1 : 0);
      gl.uniform1f(this.uWFeather, this.warpFeather);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    } else {
      gl.bindVertexArray(this.vao);
      gl.useProgram(this.copyProg);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shown); gl.uniform1i(this.uCTex, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindVertexArray(null);

    // Remember what we just showed : beginCrossfade() snapshots this next time a
    // morph starts, so the dissolve begins from the exact frame on screen.
    this.lastPresent = present;

    // Freeze-drop capture : copy the frame just shown NOW. Copying `lastPresent` at
    // the start of the next frame read a buffer that frame's layer pass may already
    // have reused (mixTarget), so the freeze could hold a raw layer mix.
    if (this.freezeActive && !this.freezeCaptured) {
      this.copyInto(this.snapshot.fbo, preBlack);
      this.freezeCaptured = true;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
  }

  /** One scene's picture : its layers, Background, Master FX and finishing stages,
   *  up to the presentation (transition, freeze, Black, Flash safety, dome).
   *  Runs once a frame, twice while a transition keeps the outgoing scene live. */
  private renderPicture(timeMs: number, rawDt: number, dtSec: number): WebGLTexture {
    const gl = this.gl;
    this.masterClockSec += dtSec;
    this.masterRack.setTime(this.masterClockSec);
    // Background's own slow clock (default 0.25×) on top of the global speed.
    this.bgClockSec += dtSec * this.bgSpeed;
    if (this.bgIsf) (this.bgIsf as unknown as { __opsiaTimeSec?: number }).__opsiaTimeSec = this.bgClockSec;
    this.bgRack.setTime(this.bgClockSec);
    // Feed the shared depth map to any Parallax units before they draw (uses last
    // frame's depth : the estimator runs post-render, so it's always 1 frame behind).
    this.bindDepth();
    // One node context per rack clock : native nodes step by THEIR rack's time
    // (layer Speed and freeze, global speed, the background's slow clock), not
    // the wall clock. Reverse runs time forward for decays (|dt|).
    const nodeCtx: NodeApplyCtx = {
      dt: dtSec,
      // A Model's real depth wins over the depth engine's map (the topmost one seen);
      // null with neither : nodes use their fallback.
      depth: this.modelDepthTex() ?? (this.depthLive ? this.depthTex : null),
      audioTex: this.audioTexGL,
      frame: this.frameNo,
      bpm: this.bpm,
      sidechainTex: (ref) => {
        if (!ref) return null;
        if (ref.kind === 'layer') {
          this.sideReading.add(ref.layer);
          return this.layers[ref.layer]?.texture() ?? null;
        }
        return null; // imported assets : Commit C
      }
    };
    const soloing = this.layers.some((l) => l.solo);
    // the 3D object a sidechain layer shows (a Point Cloud raised by its true depth)
    const sideObject = (ref: SidechainRef): SideObject | null =>
      ref.kind === 'layer' ? this.layers[ref.layer]?.sideObject() ?? null : null;

    // Per layer: sources → per-source racks → mix → layer rack → persist.
    // The result of each stage lives in shared buffers only until persist
    // writes it into the layer's own ping-pong pair.
    for (let li = 0; li < this.layers.length; li++) {
      const L = this.layers[li];
      // Fault-isolate each layer: a throw inside one layer's rack (e.g. an ISF
      // unit in a bad state after an edit) must not abort the whole frame : that
      // would freeze EVERY layer, including a video, until the state changed.
      // Skip the offending layer this frame, keep the rest live, and always
      // clear the ISF redirect so a throw mid-draw can't leak a stale target.
      try {
        L.advanceClock(dtSec);
        // Video: pass the REAL delta + the layer×global rate multiplier so the
        // clip plays natively (smooth) at speed·layer·global over realtime.
        // (an audio slot sounds only while its layer would show : not muted, or soloed)
        L.tickVideos(li, rawDt, this.globalSpeed * L.speed, this.bpm, this.layers.some((x) => x.solo) ? L.solo : !L.mute);
        L.tickAssemble(li, rawDt, this.globalSpeed * L.speed);
        if (L.skipBlank()) {
          if (L.delay) { L.delay.dispose(); L.delay = null; } // (an emptied layer lets its echoes go)
          continue;
        }
        gl.bindVertexArray(null); // ISF draws own the default VAO
        const seen = (soloing ? L.solo : !L.mute) && L.opacity > 0.001;
        const layerCtx: NodeApplyCtx = { ...nodeCtx, dt: Math.abs(dtSec * L.speed), live: seen || this.sideReadLast.has(li) };
        L.renderSource('A', nodeCtx.sidechainTex, sideObject);
        let sig = L.rackA.apply(L.scratchA.tex, this.chain, layerCtx); // native nodes on source A, on the layer clock
        sig = L.collageShapes('A', sig, this.chain, (fbo, tex) => this.copyInto(fbo, tex));
        if (L.hasB()) {
          // rackA + rackB ping-pong through the SAME ChainBuffers, so rackB can
          // land a write back on the buffer holding A's result (parity-dependent,
          // e.g. A=1 FX, B=2 FX). Park A off-chain before B runs.
          this.copyInto(this.abHold.fbo, sig);
          sig = this.abHold.tex;
          L.renderSource('B', nodeCtx.sidechainTex, sideObject);
          const sigB = L.collageShapes('B', L.rackB.apply(L.scratchB.tex, this.chain, layerCtx), this.chain, (fbo, tex) => this.copyInto(fbo, tex)); // native nodes on source B
          const swatch = this.abSwatchDue(li, timeMs);
          if (Math.abs(L.harmony) >= 0.001 || swatch) {
            const means = this.measureSources(L, sig, sigB, timeMs);
            if (swatch) this.abSwatchKick(`ab${li}`, means);
          }
          sig = this.mixSources(sig, sigB, L.sourceMix, L.sourceBlend, L.harmony, L);
        }
        gl.bindVertexArray(null);
        sig = L.rackLayer.apply(sig, this.chain, layerCtx);
        // The Loop rack : the returning picture through its effects, on every
        // pass, so they compound. It runs through the same chain buffers, so
        // the new frame waits off-chain.
        // With a delay, what returns is the frame from that long ago (a ring of
        // past frames, its own target : the chain buffers stay untouched).
        let loop: WebGLTexture | null = null;
        const delaying = L.feedbackAmount > 0 && L.loopDelaySec > 0;
        if (delaying) {
          if (!L.delay || L.delay.w !== this.w || L.delay.h !== this.h) {
            L.delay?.dispose();
            L.delay = new LoopDelayRing(gl, this.vao, this.w, this.h);
          }
          // (in beats, the wall clock : the BPM sets the beat, not the global speed;
          // a frozen picture still freezes its echoes)
          loop = L.delay.read(L.loopSynced && this.globalSpeed !== 0 ? Math.abs(rawDt) : Math.abs(dtSec), L.loopDelaySec);
        } else if (L.delay) {
          // a delay sweeping through 0 must not reallocate on every crossing
          L.delay.idle += Math.abs(rawDt);
          if (L.delay.idle > 3) { L.delay.dispose(); L.delay = null; }
        }
        const racked = L.feedbackAmount > 0 && L.rackLoop.hasEnabled();
        if (racked) {
          this.copyInto(this.loopHold.fbo, sig);
          sig = this.loopHold.tex;
          gl.bindVertexArray(null);
          loop = L.rackLoop.apply(loop ?? L.pp.read(), this.chain, layerCtx);
        }
        this.persist(L, sig, loop, racked);
        // (after the swap, read() is the frame just made)
        if (delaying) L.delay?.write(L.pp.read(), L.loopDelaySec);
      } catch (e) {
        this.shared.redirect.redirect = null;
        console.error(`[render] layer ${li} skipped this frame:`, e);
      }
    }

    // Blend stack: clear one accumulator buffer, then blend bottom→top
    // reading one buffer and writing the other (never the same texture).
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.write());
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    this.acc.swap(); // cleared buffer is now acc.read()

    const anySolo = this.layers.some((l) => l.solo);

    // The Background. Rendered whenever it's needed either behind the layers OR
    // as the finalizer's outside fill (fzBgLayer "moves" it there : so it must
    // NOT also sit behind the layers). Copied into a STABLE bgFill buffer since
    // the chain buffer the rack returns is reused by the layer loop below.
    const bgSource = this.bgIsf ?? this.bgNativeSource;
    const wantBg = bgSource && (this.bgOpacity > 0.001 || this.fzBgLayer);
    // A background Collage not drawn : its films stop decoding after a second.
    if (!wantBg) this.bgCollage?.idle();
    let haveBgFill = false;
    if (wantBg) {
      try {
        gl.bindVertexArray(null);
        // A background Collage with FX before shapes : films first, shapes after the rack.
        const bgColl = this.bgCollage && this.bgNativeSource === (this.bgCollage as unknown) && this.bgCollage.fxFirst && this.bgRack.hasEnabled() ? this.bgCollage : null;
        if (bgColl) {
          bgColl.render(this.bgScratch.fbo, this.bgClockSec, true);
        } else if (this.bgNativeSource) {
          // The slab has no sidechain : the sound only.
          this.bgNat?.src.feed?.(this.shared.audioTex?.texture ?? null, null);
          this.bgNativeSource.render(this.bgScratch.fbo, this.bgClockSec);
        } else {
          if (this.bgShaderId === 'scan' && this.shared.scanMaps) pushScanMaps(this.bgIsf!, this.shared.scanMaps);
          pushAudioTex(this.bgIsf!, this.shared.audioTex);
          this.shared.redirect.redirect = this.bgScratch.fbo;
          this.bgIsf!.draw({ width: this.w, height: this.h });
          this.shared.redirect.redirect = null;
        }
        gl.bindVertexArray(null);
        let bgTex = this.bgRack.apply(this.bgScratch.tex, this.chain, { ...nodeCtx, dt: Math.abs(dtSec * this.bgSpeed) }); // native nodes on the background's slow clock
        if (bgColl) {
          let src = bgTex;
          if (src === this.bgScratch.tex) { const t = this.chain.next(); this.copyInto(t.fbo, src); src = t.tex; }
          bgColl.renderShapes(src, this.bgScratch.fbo);
          bgTex = this.bgScratch.tex;
        }
        this.copyInto(this.bgFill.fbo, bgTex);
        haveBgFill = true;

      } catch (e) {
        this.shared.redirect.redirect = null;
        console.error('[render] background skipped this frame:', e);
        haveBgFill = false;
      }
    }

    // How the layers sit on the Background (unless it is the outside fill) :
    //  · BLEND : layer 1 blends onto it in its own mode. A faded Background no
    //    longer flips layer 1 to 'normal' at a threshold (that flashed black
    //    under multiply at a low opacity and popped halfway through a morph) :
    //    layer 1 is taken onto the whole Background in its mode and alone (as
    //    if nothing were under it), and the two are mixed by the opacity.
    //  · GROUP (isolate) : the layers composite among themselves as if alone,
    //    then the group sits over the Background (GROUP_FS), which shows
    //    through where they are transparent or dark.
    const o = this.bgOpacity;
    const bgUnder = haveBgFill && !this.fzBgLayer && o > 0.001;
    const audible = this.layers.filter((l) => (anySolo ? l.solo : !l.mute));
    const lead = audible[0];
    const ease = bgUnder && !this.bgIsolate && !!lead && lead.blend !== 'normal' && o < 0.999;
    if (bgUnder) {
      // The Background in acc : at its opacity, or whole when layer 1 is about
      // to be eased onto it (the opacity is the mix then).
      this.blendInto(this.acc.write(), this.acc.read(), this.bgFill.tex, 'normal', ease ? 1 : o);
      this.acc.swap();
      // Depth : the foreground casts a soft shadow onto the Background. No-op at 0.
      if (this.bgDepth > 0.001) {
        if (!this.depthShadow) this.depthShadow = new DepthShadow(this.gl);
        const tex = this.layers.map((l) => l.texture());
        const wts = this.layers.map((l) => ((anySolo ? l.solo : !l.mute) ? l.opacity : 0));
        this.depthShadow.apply(this.acc.read(), tex, wts, this.bgDepth, this.acc.write(), this.w, this.h);
        this.acc.swap();
        gl.bindVertexArray(null);
      }
    }
    if (bgUnder && this.bgIsolate) {
      const grp = this.bgPair();
      this.clearTo(grp.write(), 0, 0, 0, 0);
      grp.swap();
      audible.forEach((L, i) => this.drawLayer(L, i === 0 ? 'normal' : L.blend, grp));
      this.groupOver(this.acc.write(), this.acc.read(), grp.read());
      this.acc.swap();
    } else {
      audible.forEach((L, i) => {
        if (i === 0 && ease) {
          const w = this.bgPair();
          // layer 1 onto the whole Background, in its mode
          this.blendInto(w.write(), this.acc.read(), L.texture(), L.blend, L.opacity, L.mask,
            L.blend === 'consume' ? this.consumeField(L, this.acc.read()) : undefined);
          w.swap();
          // and alone, landing 'normal' on nothing
          this.blendInto(w.write(), this.blackTex(), L.texture(), 'normal', L.opacity, L.mask);
          // mixed by the Background's opacity : alone at 0, blended at 1
          this.blendInto(this.acc.write(), w.out(), w.read(), 'normal', o);
          this.acc.swap();
          return;
        }
        // The first layer with nothing under it lands 'normal' (multiply / overlay /
        // burn on black would eat it); blend modes act BETWEEN layers, and onto
        // the Background in BLEND mode.
        this.drawLayer(L, i === 0 && !bgUnder ? 'normal' : L.blend, this.acc);
      });
    }
    let composite = this.acc.read();
    const gradedFill = this.fzBgLayer && haveBgFill && this.fzShape > 0;
    if (gradedFill) {
      if (!this.outputShape) this.outputShape = new OutputShape(this.gl);
      const w = this.bgPair();
      const c = this.fzBgColor;
      this.clearTo(w.write(), c[0], c[1], c[2], 1);
      w.swap();
      this.blendInto(w.write(), w.read(), this.bgFill.tex, 'normal', this.bgOpacity);
      w.swap();
      this.outputShape.apply(
        composite, w.read(), this.fzBgColor, this.fzShape, this.fzSize, this.fzAngle,
        this.fzPosX, this.fzPosY, 0, this.fzShadowAngle, this.fzPersp, this.fzFeather,
        this.w / this.h, w.write(), this.w, this.h, this.shapeExtra()
      );
      composite = w.out();
    }

    // Master rack (glitch / dither / chroma / grade; warp joins in Phase 8).
    gl.bindVertexArray(null);
    composite = this.masterRack.apply(composite, this.chain, nodeCtx); // nodeCtx → native nodes (Parallax) work on master too
    // The fill as graded (kept clean of the film stages that follow).
    if (gradedFill) this.copyInto(this.bgFill.fbo, composite);

    // Cameraless / direct-film stage: draw-clock hold + boil (§2.1 pipeline slot).
    // Null when off (hold===0) or effectively smooth (draw ≥ present fps with no
    // artifacts) : skipped entirely so it costs nothing and passes through clean.
    let weave: FilmWeave = NO_WEAVE;
    // Grab frame (event) : on its rising edge the stage re-draws / re-freezes now.
    const grabEdge = this.cfGrab >= 0.5 && this.cfGrabPrev < 0.5;
    this.cfGrabPrev = this.cfGrab;
    let filmRan = false;
    if (this.cfHold > 0) {
      // Freeze always runs (it holds even at a smooth draw rate with no artifacts).
      const active =
        this.cfHold === 2 || this.cfRate < 58 || this.cfBoil > 0.001 || this.cfFlutter > 0.001 ||
        this.cfBlank > 0.001 || this.cfGranule > 0.001 || this.cfSplice > 0.001;
      if (active) {
        if (!this.cameraless) this.cameraless = new Cameraless(gl);
        if (grabEdge) this.cameraless.grab();
        filmRan = true;
        composite = this.cameraless.apply(
          composite, rawDt,
          { hold: this.cfHold, rate: this.cfRate, jitter: this.cfJitter, boil: this.cfBoil,
            flutter: this.cfFlutter, blank: this.cfBlank, blankMode: this.cfBlankMode,
            granule: this.cfGranule, splice: this.cfSplice },
          this.w, this.h
        );
        weave = this.cameraless.weave();
      }
    }
    // Skipped : forget the held frame and the draw clock, so switching it back on
    // starts from the live picture (it used to flash the old held cell).
    if (!filmRan) this.cameraless?.reset();
    this.cfRan = filmRan;

    // Film damage : dust, fibres, scratches on a 24 fps film clock
    // (engine/filmDamage.ts). Dirt rides the boil above; skipped entirely when off,
    // except while a triggered dirt burst plays out.
    const burstEdge = this.fdBurst >= 0.5 && this.fdBurstPrev < 0.5;
    this.fdBurstPrev = this.fdBurst;
    if (burstEdge) {
      if (!this.filmDamage) this.filmDamage = new FilmDamage(gl);
      this.filmDamage.burstNow();
    }
    if (this.fdDust > 0.001 || this.fdScratch > 0.001 || this.filmDamage?.bursting()) {
      if (!this.filmDamage) this.filmDamage = new FilmDamage(gl);
      composite = this.filmDamage.apply(
        composite, rawDt,
        { dust: this.fdDust, scratch: this.fdScratch, gauge: this.fdGauge, dirt: this.fdDirt },
        weave, this.w, this.h
      );
    }

    // Finalizer output stage: clip the finished frame into a shape, filling
    // OUTSIDE with a solid colour or the (moved) Background slab. No-op unless a
    // shape is chosen. LAST in the picture, after the film hold, boil and damage :
    // the film weaves and gets dusty INSIDE a fixed aperture, and the fill outside
    // stays clean (it used to come first, so dust and scratches landed on the
    // fill). Only presentation follows (crossfade, freeze, flash safety, dome).
    // mixTarget is free here (the layer loop is long done).
    if (this.fzShape > 0) {
      if (!this.outputShape) this.outputShape = new OutputShape(this.gl);
      const fill = this.fzBgLayer && haveBgFill ? this.bgFill.tex : null;
      this.outputShape.apply(
        composite, fill, this.fzBgColor, this.fzShape, this.fzSize, this.fzAngle,
        this.fzPosX, this.fzPosY, this.fzDepth, this.fzShadowAngle, this.fzPersp, this.fzFeather,
        this.w / this.h, this.mixTarget.fbo, this.w, this.h, this.shapeExtra()
      );
      composite = this.mixTarget.tex;
    }

    return composite;
  }

  /** Release EVERY GL resource this compositor owns. Call on unmount so a
   *  React remount (StrictMode double-invoke / HMR) can't orphan a whole
   *  compositor's worth of programs and RGBA16F targets. */
  dispose(): void {
    const gl = this.gl;
    this.endOutgoing(true);
    this.warmPending?.node?.dispose();
    this.warmPending = null;
    try { this.warmGen?.src.dispose(); } catch { /* best-effort */ }
    this.warmGen = null;
    if (this.outLive) { disposeTarget(gl, this.outLive); this.outLive = null; }
    for (const t of this.spareTargets) { t.pp.dispose(gl); disposeTarget(gl, t.scratchA); disposeTarget(gl, t.scratchB); }
    this.spareTargets = [];
    // (the ISF loader outlives the engine on this context : IsfLoader.forGL; its
    // renderers' programs come back to it below, warm for the next engine)
    this.layers.forEach((L, i) => L.dispose(i)); // films parked for the next engine
    this.layers = [];
    this.masterRack.dispose();
    this.bgIsf?.cleanup();
    this.bgCollage?.dispose();
    this.bgParam?.dispose();
    disposeNativeSlot(this.bgNat);
    this.bgNat = null;
    this.bgRack.dispose();
    this.depthShadow?.dispose();
    for (const m of this.lightMips.values()) { gl.deleteTexture(m.tex); gl.deleteFramebuffer(m.fbo); }
    this.lightMips.clear();
    for (const f of this.fences) { try { gl.deleteSync(f); } catch { /* lost */ } }
    this.fences = [];
    this.outputShape?.dispose();
    this.cameraless?.dispose();
    this.filmDamage?.dispose();
    this.strobeLimiter?.dispose();
    for (const l of this.cxLimit) l?.dispose();
    if (this.cxLayer) disposeTarget(gl, this.cxLayer);
    this.dome?.dispose();
    for (const cap of this.captures.values()) cap.dispose();
    this.captures.clear();
    // Readback rings hold fences : drop them before the context goes.
    this.visionRead?.dispose(); this.visionRead = null;
    for (const rb of this.layerReads.values()) rb.dispose();
    this.layerReads.clear();
    this.depthRead?.dispose(); this.depthRead = null;
    this.lightRead?.dispose(); this.lightRead = null;
    this.markRead?.dispose(); this.markRead = null;
    this.soniStrip?.dispose();
    this.soniStrip = null;
    this.soniStripKey = '';
    this.pbrLib?.dispose();
    disposeTarget(gl, this.bgScratch);
    disposeTarget(gl, this.bgFill);
    this.bgWork?.dispose(gl);
    this.bgWork = null;
    if (this.black1) gl.deleteTexture(this.black1);
    this.black1 = null;
    this.acc.dispose(gl);
    this.chain.dispose(gl);
    disposeTarget(gl, this.mixTarget);
    disposeTarget(gl, this.abHold);
    disposeTarget(gl, this.loopHold);
    disposeTarget(gl, this.meansTarget);
    for (const c of this.abSwatchCaps.values()) c.dispose();
    this.abSwatchCaps.clear();
    disposeTarget(gl, this.snapshot);
    disposeTarget(gl, this.xfadeTarget);
    this.transStage?.dispose();
    this.transStage = null;
    if (this.blackTarget) { disposeTarget(gl, this.blackTarget); this.blackTarget = null; }
    if (this.fxOpac) { disposeTarget(gl, this.fxOpac[0]); disposeTarget(gl, this.fxOpac[1]); }
    if (this.audioTexGL) { gl.deleteTexture(this.audioTexGL); this.audioTexGL = null; }
    if (this.depthTex) { gl.deleteTexture(this.depthTex); this.depthTex = null; }
    if (this.warmFbo) { disposeTarget(gl, this.warmFbo); this.warmFbo = null; }
    if (this.warmInput) { disposeTarget(gl, this.warmInput); this.warmInput = null; }
    if (this.warmNode) { for (const t of this.warmNode.targets) disposeTarget(gl, t); this.warmNode = null; }
    gl.deleteProgram(this.blendProg);
    gl.deleteProgram(this.persistProg);
    gl.deleteProgram(this.mixProg);
    gl.deleteProgram(this.copyProg);
    gl.deleteProgram(this.flattenProg);
    gl.deleteProgram(this.xformProg);
    if (this.blankMask) gl.deleteTexture(this.blankMask);
    gl.deleteProgram(this.warpProg);
    gl.deleteProgram(this.reagentProg);
    gl.deleteVertexArray(this.vao);
    gl.deleteVertexArray(this.warpVao);
    gl.deleteBuffer(this.quadBuf);
    gl.deleteBuffer(this.warpBuf);
  }
}
