/*{
  "DESCRIPTION": "Time Glitch : time smeared, then broken inside its own memory, organically. The picture keeps a memory of its recent past (TIME : from a short smear to seconds of trails; MODE : a mean, the lights held, or the darks held) and, on a stepped clock (RATE, or the tempo with SYNC), CHAOS grows soft regions of damage in that memory, warped like ink, that swell, slide and heal from one step to the next instead of snapping to a grid. INSIDE the loop a region's memory flows along its own swirling current (SHIFT : how far), slides sideways in tears that bend, sticks (it stops fading : in SMEAR it freezes, with LIGHTS or DARKS only a brighter or darker live picture still gets in), is crushed to a few levels (CRUSH), and its colors drift apart (SPLIT). The memory feeds back, so every glitch is smeared and remembered, and glitched again on the next step. AFTER glitches the result once more on its way out (a liquid pull along the current, bent tears, the color split, the channels turned in soft patches), without keeping it. GRAIN is the size of the regions, DRIFT breathes the memory in or out. BURST ▸ is a fit of chaos that dies away over BURST LENGTH (bind it to a beat or an onset); AUDIO raises the chaos across the frame from its band of the sound. CLEAR empties the memory.",
  "CREDIT": "Palinopsia",
  "ISFVSN": "2",
  "CATEGORIES": ["FX", "Glitch", "Time", "Feedback"],
  "INPUTS": [
    { "NAME": "inputImage", "TYPE": "image" },
    { "NAME": "time",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "time" },
    { "NAME": "mode",     "TYPE": "long",  "VALUES": [0, 1, 2], "LABELS": ["smear", "lights", "darks"], "DEFAULT": 1, "LABEL": "mode", "COMPACT": true },
    { "NAME": "drift",    "TYPE": "float", "MIN": -1.0, "MAX": 1.0, "DEFAULT": 0.15, "LABEL": "drift" },
    { "NAME": "chaos",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.35, "LABEL": "chaos" },
    { "NAME": "rate",     "TYPE": "float", "MIN": 0.25, "MAX": 16.0, "DEFAULT": 6.0, "LABEL": "rate (Hz)" },
    { "NAME": "sync",     "TYPE": "long",  "VALUES": [0, 1, 2, 3, 4, 5], "LABELS": ["free (rate)", "1 bar", "1/2", "1/4", "1/8", "1/16"], "DEFAULT": 0, "LABEL": "sync", "COMPACT": true },
    { "NAME": "blocks",   "TYPE": "float", "MIN": 3.0, "MAX": 64.0, "DEFAULT": 14.0, "LABEL": "grain" },
    { "NAME": "shift",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "shift" },
    { "NAME": "split",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "split" },
    { "NAME": "crush",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.25, "LABEL": "crush" },
    { "NAME": "inside",   "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.7, "LABEL": "inside" },
    { "NAME": "after",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "after" },
    { "NAME": "burst",    "TYPE": "event", "LABEL": "burst ▸" },
    { "NAME": "burstLen", "TYPE": "float", "MIN": 0.1, "MAX": 4.0, "DEFAULT": 0.8, "LABEL": "burst length (s)" },
    { "NAME": "audio",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "audio" },
    { "NAME": "amount",   "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" },
    { "NAME": "clear",    "TYPE": "event", "LABEL": "clear ▸" },
    { "NAME": "audioTex", "TYPE": "image" }
  ],
  "PASSES": [
    { "TARGET": "clk", "PERSISTENT": true, "WIDTH": "1", "HEIGHT": "1" },
    { "TARGET": "mem", "PERSISTENT": true },
    { }
  ]
}*/

// The glitch clock (engine/phases.ts) : one step per whole unit, at RATE Hz or on
// a division of the tempo (SYNC), capped at 16 a second. Integrated : moving the
// rate changes the pace from here on, never re-deals the damage at once. The
// clock is only used through mod(floor(), 4096.) : wrapped at that.
uniform float PH_timeGlitch; // wrap 4096

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

float hash12(vec2 p) {
  // third-party: Hash without Sine
  vec3 p3 = fract(vec3(p.xyx) * 0.1031); // precise hash : whole-number inputs, kept small
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

// 16-bit values in two 8-bit channels (the layer clock in the latch).
vec2 enc16(float x) {
  float v = floor(clamp(x, 0.0, 1.0) * 65535.0 + 0.5);
  float hi = floor(v / 256.0);
  return vec2(hi, v - hi * 256.0) / 255.0;
}
float dec16(vec2 c) {
  vec2 b = floor(c * 255.0 + 0.5);
  return (b.x * 256.0 + b.y) / 65535.0;
}

// The latch : rg the layer clock (fract(TIME)), b the burst envelope, a = written.
vec4 latch() {
  vec2 c0 = vec2(0.5);
  return IMG_NORM_PIXEL(clk, c0);
}
// This frame's step on the LAYER's clock (Speed, freeze and the background's
// slow clock carry through), in seconds.
float layerDt(vec4 s) {
  if (s.a < 0.5) return 1.0 / 60.0; // first frame, or just flushed
  return min(abs(fract(TIME - dec16(s.rg) + 0.5) - 0.5), 0.1);
}

// The memory stores straight rgb and a coverage offset by one step (1/255 .. 1) :
// alpha 0 means EMPTY (first frame, resize, panic, CLEAR). Rounded to the 8-bit
// grid stochastically (exact on average : the trails neither stall in a fog nor
// stop short), as Wide Time does.
vec4 packMem(vec4 p) {
  vec3 fc = vec3(floor(gl_FragCoord.xy), mod(float(FRAMEINDEX), 4096.0));
  float r = hash13(fc);
  float r2 = hash13(fc + vec3(0.0, 0.0, 4099.0));
  float a = clamp(p.a, 0.0, 1.0);
  vec3 rgb = a > 0.0 ? clamp(p.rgb / a, 0.0, 1.0) : vec3(0.0);
  return vec4(floor(rgb * 255.0 + r) / 255.0, floor(1.0 + 254.0 * a + r2) / 255.0);
}
vec4 unpack(vec4 s, vec4 fallback) {
  if (s.a < 0.5 / 255.0) return fallback;
  float a = max(s.a * 255.0 - 1.0, 0.0) / 254.0;
  return vec4(s.rgb * a, a);
}
vec4 premul(vec4 c) { return vec4(c.rgb * c.a, c.a); }
float inFrame(vec2 p) {
  return step(0.0, p.x) * step(p.x, 1.0) * step(0.0, p.y) * step(p.y, 1.0);
}
// The memory at p, premultiplied; outside the frame (a region dragged past the
// edge) or still empty : the live picture there, never the edge row smeared in.
vec4 memAt(vec2 p, vec4 live) {
  vec4 s = IMG_NORM_PIXEL(mem, p);
  return mix(live, unpack(s, live), inFrame(p));
}

// Spectrum (row 1, log-spaced : 0 bass .. 1 treble), 0..1. Bare-identifier coord.
float spec(float u) {
  vec2 ac = vec2(clamp(u, 0.0, 1.0), 0.75);
  return IMG_NORM_PIXEL(audioTex, ac).r;
}

// Smooth value noise in 3D (space, and the damage's own time) : the damage's
// regions grow, melt and drift like ink instead of snapping to a grid.
float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash13(i);
  float b = hash13(i + vec3(1.0, 0.0, 0.0));
  float c = hash13(i + vec3(0.0, 1.0, 0.0));
  float d = hash13(i + vec3(1.0, 1.0, 0.0));
  float e = hash13(i + vec3(0.0, 0.0, 1.0));
  float g = hash13(i + vec3(1.0, 0.0, 1.0));
  float h = hash13(i + vec3(0.0, 1.0, 1.0));
  float k = hash13(i + vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), mix(mix(e, g, f.x), mix(h, k, f.x), f.y), f.z);
}
// value noise bunches round the middle : spread it toward 0..1
float spread(float n) { return clamp((n - 0.5) * 2.4 + 0.5, 0.0, 1.0); }

// The damage's own time : at each step of the clock (RATE, or the tempo) the
// damage grows into a new shape over the first part of the step, then rests. It
// keeps the pulse without a cut : a region swells, slides or heals, it never
// jumps. Half a unit a step : one shape grows out of the last.
float dmgZ() {
  float t = PH_timeGlitch;
  return (floor(t) + smoothstep(0.0, 0.6, fract(t))) * 0.55;
}

// How many regions across the frame's height (BLOCKS, now the grain).
float grainOf() { return 0.3 + blocks * 0.32; }

// The damage at uv : soft regions, their edges feathered.
//   hit : how damaged (0..1); move / tear / stick / crush : the share of each
//   kind (they blend into each other across a region, no hard kinds);
//   flow : the region's current (a curl, so it swirls and never piles up),
//   mostly sideways like a codec's or a tape's smear; wave : a bend along the
//   height (-0.5..0.5) that the tears follow.
struct Dmg { float hit; float move; float tear; float stick; float crush; vec2 flow; float wave; };

Dmg damageAt(vec2 uv, float z, float seed, float share, float auK) {
  Dmg d;
  d.hit = 0.0; d.move = 0.0; d.tear = 0.0; d.stick = 0.0; d.crush = 0.0; d.flow = vec2(0.0); d.wave = 0.0;
  float au = audio > 0.0 ? audio * auK * spec(uv.x) : 0.0;
  float s = clamp(share + au, 0.0, 1.0);
  if (s <= 0.0) return d;
  float aspect = RENDERSIZE.x / RENDERSIZE.y;
  float gr = grainOf();
  vec2 q = vec2(uv.x * aspect, uv.y) * gr;
  // warped : the regions curl and run, no two alike, never a cell
  vec2 w = vec2(vnoise(vec3(q * 0.6, z * 0.45 + seed)), vnoise(vec3(q * 0.6 + 5.2, z * 0.45 + seed + 3.1))) - 0.5;
  vec2 q2 = q + w * 1.8;
  float n = vnoise(vec3(q2, z + seed)) * 0.62 + vnoise(vec3(q2 * 2.3 + 1.7, z * 1.4 + seed + 7.0)) * 0.38;
  // (the soft regions cover less than whole blocks did at the same chaos : a third more)
  float s2 = min(s * 1.35, 1.0);
  d.hit = smoothstep(1.0 - s2, 1.0 - s2 + 0.12, spread(n));
  // the kind drifts across a region : a move melts into a tear, a stick into a crush
  float kn = clamp(spread(vnoise(vec3(q2 * 0.5 + 11.0, z * 0.6 + seed + 13.0))), 0.125, 0.875);
  vec4 kw = max(1.0 - abs(vec4(kn) - vec4(0.125, 0.375, 0.625, 0.875)) * 4.0, 0.0);
  d.move = d.hit * kw.x;
  d.tear = d.hit * kw.y;
  d.stick = d.hit * kw.z;
  d.crush = d.hit * kw.w;
  // the current : the curl of a slow potential
  vec3 pp = vec3(q2 * 0.7, z * 0.5 + seed + 21.0);
  float p0 = vnoise(pp);
  float px = vnoise(pp + vec3(0.15, 0.0, 0.0));
  float py = vnoise(pp + vec3(0.0, 0.15, 0.0));
  vec2 fl = vec2(py - p0, p0 - px) / 0.15;
  fl.x *= 1.6;
  fl /= length(fl) + 0.3;
  d.flow = vec2(fl.x / aspect, fl.y);
  d.wave = vnoise(vec3(uv.y * gr * 4.0, z * 1.6 + seed + 31.0, q2.x * 0.15)) - 0.5;
  return d;
}

// One step of the memory at uv : the damaged memory read, folded with the live
// picture. The memory pass writes it; the output pass recomputes it (the pass
// targets flip after the frame, so this is THIS frame's memory, no frame late).
vec4 memStep(vec2 uv, float dts, Dmg d) {
  vec4 live = premul(IMG_NORM_PIXEL(inputImage, uv));
  // DRIFT : the memory breathes about the middle (out = trails flow outward).
  vec2 c = (uv - 0.5) * (1.0 - drift * 0.012 * dts) + 0.5;
  // The damage's read position, a little further every frame while a region is
  // hit, so its memory is dragged along (the mosh smear) : a MOVE flows with the
  // region's current, a TEAR slides sideways bent along the height.
  vec2 mv = d.flow * (0.0015 + 0.012 * shift);
  float tear = d.wave * 2.0 * (0.003 + 0.024 * shift);
  vec2 rp = c - (mv * d.move + vec2(tear * d.tear, 0.0)) * dts;
  // SPLIT : red and blue read a little apart along the current where it is hit,
  // so the colors of a trail drift away from each other.
  float sp = split * 0.004 * d.hit * dts;
  vec2 sdir = normalize(d.flow + vec2(0.35, 0.0));
  vec2 rpR = rp + sdir * sp;
  vec2 rpB = rp - sdir * sp;
  vec4 hm = memAt(rp, live);
  vec4 hist = vec4(memAt(rpR, live).r, hm.g, memAt(rpB, live).b, hm.a);
  // CRUSH : the remembered colors down to a few levels, the bands offset by the
  // region's own bend so they contour differently from place to place. The
  // channel swap is AFTER's alone : swapped in the loop it would cycle every frame.
  float lv = mix(24.0, 2.5, crush);
  vec3 hs = hist.rgb / max(hist.a, 1e-4);
  vec3 qz = floor(hs * lv + (d.wave + 0.5) * 0.6) / lv;
  hist.rgb = mix(hist.rgb, clamp(qz, 0.0, 1.0) * hist.a, d.crush);

  // TIME : how much of the memory survives a 60 fps frame (a 2-frame smear to
  // about 8 seconds of trails), on the layer's clock.
  float width = mix(1.5, 480.0, time * time * time);
  float k = pow(width / (width + 1.0), dts);
  // a STUCK region stops fading : it holds what it had (frozen in smear; lights /
  // darks still let a brighter / darker live picture in)
  k = mix(k, 1.0, d.stick);
  vec4 o;
  if (mode == 1) o = max(live, hist * k);                       // lights held
  else if (mode == 2) o = min(live, mix(vec4(1.0), hist, k));   // darks held
  else o = mix(live, hist, k);                                   // a mean
  return clamp(o, 0.0, 1.0);
}

float memShare(vec4 lat) {
  float burstE = lat.a > 0.5 ? lat.b : 0.0;
  return clamp(chaos * 0.55 + burstE * 0.6, 0.0, 1.0);
}

void main() {
  vec2 uv = isf_FragNormCoord;
  vec4 lat = latch();
  float dt = layerDt(lat);
  float dts = dt * 60.0;

  if (PASSINDEX == 0) {
    // the burst envelope : full while burst ▸ is held, then down over BURST LENGTH
    float e = lat.a > 0.5 ? lat.b : 0.0;
    // (at least one 8-bit step a frame, or a fast display would stall it)
    e = burst ? 1.0 : max(e - max(dt / max(burstLen, 0.05), step(1e-6, dt) / 255.0), 0.0);
    gl_FragColor = vec4(enc16(fract(TIME)), e, 1.0);
    return;
  }
  float z = dmgZ();
  float share = memShare(lat);
  if (PASSINDEX == 1) {
    // The very first draw samples a black input (the runtime binds the input
    // on a unit its pass buffers then take) : store EMPTY, never that black.
    if (FRAMEINDEX == 0) { gl_FragColor = vec4(0.0); return; }
    if (clear) { gl_FragColor = packMem(premul(IMG_NORM_PIXEL(inputImage, uv))); return; }
    gl_FragColor = packMem(memStep(uv, dts, damageAt(uv, z, 11.0, share * inside, inside)));
    return;
  }

  // AFTER : the result glitched once more on its way out, not kept : the picture
  // pulled along the current like a liquid lens, bent tears, the colors split,
  // the channels turned in soft patches.
  vec4 live = IMG_NORM_PIXEL(inputImage, uv);
  float shareA = share * after;
  Dmg a = damageAt(uv, z, 53.0, shareA * 0.6, after * 0.6);
  float aspect = RENDERSIZE.x / RENDERSIZE.y;
  float gr = grainOf();
  // tears : wisps that bend, longer than high, their reach varying along them
  float tn = shareA > 0.0 ? spread(vnoise(vec3(uv.x * aspect * 1.2, uv.y * gr * 3.0, z * 1.3 + 71.0))) : 0.0;
  float tearOn = shareA > 0.0 ? smoothstep(1.0 - shareA * 0.35, 1.0 - shareA * 0.35 + 0.1, tn) : 0.0;
  float tear = tearOn > 0.0 ? (vnoise(vec3(uv.y * gr * 8.0, z * 2.0, 5.0)) - 0.5) * 1.3 * (0.02 + 0.12 * shift) * tearOn : 0.0;
  float isMove = a.move + a.tear;
  float isSwap = a.stick + a.crush;
  vec2 p = uv + a.flow * (0.02 + 0.09 * shift) * isMove + vec2(tear, 0.0);
  // reads past the frame mirror back in (no edge streaks)
  p = 1.0 - abs(1.0 - mod(p, 2.0));
  float sp = split * after * (0.002 + 0.01 * max(a.hit, tearOn));
  vec2 sdir = normalize(a.flow + vec2(0.35, 0.0));
  vec2 pR = p + sdir * sp;
  vec2 pB = p - sdir * sp;
  // the memory's damage where the picture is read (smooth : one for the three reads)
  Dmg m = damageAt(p, z, 11.0, share * inside, inside);
  vec4 g = memStep(p, dts, m);
  vec4 wideP = vec4(memStep(pR, dts, m).r, g.g, memStep(pB, dts, m).b, g.a);
  float wa = clamp(wideP.a, 0.0, 1.0);
  vec3 wide = wa > 0.0 ? clamp(wideP.rgb / wa, 0.0, 1.0) : vec3(0.0);
  // soft patches turn their channels (the color tear), harder with CRUSH
  wide = mix(wide, wide.gbr, isSwap * (0.35 + 0.65 * crush));
  // the trails carry their own coverage over a transparent input; an opaque
  // layer never gets a hole punched in it
  gl_FragColor = mix(live, vec4(wide, max(wa, live.a)), amount);
}
