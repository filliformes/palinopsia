/*{
  "DESCRIPTION": "Fluctuations : the empty space of quantum physics, never quite empty. The vacuum is the lowest state of a quantum field, yet every wave the field can hold keeps a little energy (half a quantum each) and trembles with a random phase : summed, they make a seething foam, its lumps where the field's energy gathers. Pairs of particle and antiparticle borrow energy from nothing and give it back : each pair is born at a point, its two sparks run round a small loop in opposite directions and meet again to annihilate. The brighter the pair, the shorter it lives and the smaller its loop (energy times time stays about half of Planck's constant). Two plates can be brought in : between them only the waves that fit can live, the long ones are cut out, the foam inside calms and turns finer, and the plates are drawn toward each other (the Casimir effect). UNCERTAINTY trades a sharp place (point sparks, a broad foam of every wavelength) for a sharp momentum (spread ripples, long waves of one wavelength).",
  "CREDIT": "Palinopsia",
  "ISFVSN": "2",
  "CATEGORIES": ["Generator", "Space"],
  "INPUTS": [
    { "NAME": "energy", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "energy" },
    { "NAME": "scale", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.45, "LABEL": "cutoff" },
    { "NAME": "uncertainty", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.25, "LABEL": "place ⇄ momentum" },
    { "NAME": "speed", "TYPE": "float", "MIN": 0.0, "MAX": 3.0, "DEFAULT": 0.6, "LABEL": "speed" },
    { "NAME": "pairs", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "pairs" },
    { "NAME": "lifetime", "TYPE": "float", "MIN": 0.2, "MAX": 3.0, "DEFAULT": 1.0, "LABEL": "lifetime" },
    { "NAME": "plates", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "plates" },
    { "NAME": "gap", "TYPE": "float", "MIN": 0.04, "MAX": 0.7, "DEFAULT": 0.26, "LABEL": "gap" },
    { "NAME": "angle", "TYPE": "float", "MIN": 0.0, "MAX": 3.1416, "DEFAULT": 0.0, "LABEL": "plate angle" },
    { "NAME": "pull", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "pull" },
    { "NAME": "palette", "TYPE": "long", "VALUES": [0, 1, 2, 3, 4, 5, 6], "LABELS": ["thin film", "aurora", "ember", "ice", "heat", "mono", "signed"], "DEFAULT": 0, "LABEL": "palette" },
    { "NAME": "glow", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.2, "LABEL": "glow" },
    { "NAME": "depth", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "depth" },
    { "NAME": "audio", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "audio" },
    { "NAME": "ground", "TYPE": "color", "DEFAULT": [0.012, 0.014, 0.03, 1.0], "LABEL": "ground" },
    { "NAME": "pairBurst", "TYPE": "event", "LABEL": "pair burst ▸" },
    { "NAME": "audioTex", "TYPE": "image" }
  ],
  "PASSES": [
    { "TARGET": "burstState", "PERSISTENT": true, "WIDTH": "1", "HEIGHT": "1" },
    {}
  ]
}*/

// Written for Palinopsia from the physics (THIRD_PARTY_NOTICES part 6,
// "Quantum vacuum") : no code or image taken.
//
// The field clock : every wave's time frequency is a whole number of turns in
// 256 units, so the clock wraps at 256 with no seam (a day of show stays sharp).
uniform float PH_speed; // wrap 256
// The pairs' clock (speed over lifetime, phases.ts) : one slot of it is the
// longest a pair can live. Wrapped where the slot index stays exact.
uniform float PH_fluctLife; // wrap 4096
// The plates' pull : one closing and release every 5 units of the pull clock.
uniform float PH_pull; // wrap 5
// Under full-dome fill the view is kept square, else 0 (engine/domeSignal.ts).
uniform float DOME_FILL;

const float PI = 3.14159265;
const float TAU = 6.28318531;
const float CELL = 0.15; // the pairs' grid, in frame heights
const int NMID = 26;     // the waves of the focused layer
const int NFAR = 14;     // behind it
const int NNEAR = 8;     // the soft, out of focus ones in front

// third-party: Hash without Sine
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// third-party: Hash without Sine
vec4 hash43(vec3 p) {
  vec4 p4 = fract(vec4(p.xyzx) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p4 += dot(p4, p4.wzxy + 33.33);
  return fract((p4.xxyz + p4.yzzw) * p4.zywx);
}

vec2 rot(vec2 v, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}

// The shared audio texture's log spectrum (row .75), 0..1.
float spec(float x) {
  vec2 ac = vec2(clamp(x, 0.0, 1.0), 0.75);
  return IMG_NORM_PIXEL(audioTex, ac).r;
}

// ---------------------------------------------------------------- the field
// One wave of a layer : direction, wavenumber, phase, and its time frequency.
// h.y is the wave's place in the spectrum (0 = the longest, 1 = at the cutoff) :
// it alone sets the time frequency (finer waves tremble faster), so moving a
// knob never jumps a wave's phase.
void waveOf(float j, float seed, float lkLo, float lkHi, float unc, out vec2 kv, out float alpha, out float om, out float beta, out float amp) {
  vec4 h = hash43(vec3(j * 1.37 + 0.5, seed * 7.13 + 1.0, 3.7));
  vec4 g = hash43(vec3(j * 2.11 + 9.5, seed * 3.31 + 4.0, 11.3));
  // place : a broad spectrum, every wavelength between the room and the cutoff;
  // momentum : one wavelength, and directions gathered round one axis.
  // (spread evenly : a low-discrepancy walk through the spectrum and round the
  // circle, a little jittered, so no direction or size bunches up by chance)
  float y = fract(0.5 + j * 0.7548777 + (h.y - 0.5) * 0.08);
  float dirn = fract(0.5 + j * 0.5698403 + (h.x - 0.5) * 0.08);
  float lkBroad = mix(lkLo, lkHi, y);
  float lkSharp = mix(lkLo, lkHi, 0.62) + (y - 0.5) * 0.16;
  float u = smoothstep(0.0, 1.0, unc);
  float k = exp(mix(lkBroad, lkSharp, u));
  float th = mix(dirn * TAU, 0.6 + (dirn - 0.5) * 1.4, u * u);
  kv = k * vec2(cos(th), sin(th));
  alpha = h.z * TAU;
  beta = h.w * TAU;
  om = TAU * floor(mix(14.0, 120.0, y) * (0.8 + 0.4 * g.x)) / 256.0;
  // the long waves weigh a little more (so cutting them out between the plates
  // shows), kept to the same total energy whatever the spread
  float c = 0.35 * (lkHi - lkLo) * (1.0 - u) + 1e-4;
  amp = exp(-c * (y - 0.5)) / sqrt((exp(c) - exp(-c)) / (2.0 * c));
}

// A free layer : the field, its energy's slope term (each wave's slope over its
// own wavenumber, so the energy reads the same at every scale) and its true
// gradient (for the contour lines). Standing waves in place, travelling ones
// with a sharp momentum.
void freeLayer(vec2 p, float seed, int n, float lkLo, float lkHi, float unc, float T, out float phi, out float g2, out vec2 gt) {
  phi = 0.0;
  vec2 gr = vec2(0.0);
  gt = vec2(0.0);
  float a = sqrt(2.0 / float(n));
  float tw = smoothstep(0.35, 1.0, unc);
  for (int i = 0; i < 32; i++) {
    if (i >= n) break;
    vec2 kv; float al, om, be, am;
    waveOf(float(i), seed, lkLo, lkHi, unc, kv, al, om, be, am);
    float aa = a * am;
    float x = dot(kv, p) + al;
    float tp = om * T + be;
    float ct = cos(tp);
    float st = cos(x) * ct;
    float sg = sin(x) * ct;
    if (tw > 0.0) {
      float y = x - tp;
      st = mix(st, cos(y) * 0.7071, tw);
      sg = mix(sg, sin(y) * 0.7071, tw);
    }
    phi += aa * st;
    gr += aa * sg * normalize(kv);
    gt -= aa * sg * kv;
  }
  g2 = dot(gr, gr);
}

// ---------------------------------------------------------------- the pairs
// One virtual pair : born at a point of its loop, the two sparks run round in
// opposite directions and meet on the far side, then the loop fades. Its energy
// e sets everything (ΔE·Δt ≳ ħ/2) : short life, small loop, bright.
struct Look { vec3 pa; vec3 an; };

void pairAt(vec2 p, vec2 c, float R, float er, float psi, float beta, float x, float e,
            float sig, float wt, float unc, float glowR, float glowAmt, Look lk, inout vec4 acc) {
  vec2 d = rot(p - c, -psi);
  d.y /= er;
  float r = length(d);
  float dr = abs(r - R);
  float reach = R * 0.7 + sig * 4.0 + glowR * 4.0;
  if (dr > reach || r < 1e-5) return;
  vec2 n = d / r;
  vec2 b = vec2(cos(beta), sin(beta));
  float dl = acos(clamp(dot(n, b), -1.0, 1.0));      // 0 at the birth point, π opposite
  float side = b.x * n.y - b.y * n.x;
  vec3 col = side > 0.0 ? lk.pa : lk.an;
  float xs = clamp(x, 0.0, 1.0);
  float a = PI * (0.5 - 0.5 * cos(PI * xs));         // how far round each spark has run
  float fade = 1.0 - smoothstep(1.0, 1.4, x);
  float bright = mix(0.6, 1.0, e);
  float cov = 0.0;
  vec3 c3 = vec3(0.0);
  // the head on this side (a wave packet : sharp, or spread into ripples)
  float ha = R * (dl - a);
  float dh = sqrt(dr * dr + ha * ha);
  if (x < 1.0) {
    float hp = exp(-dh * dh / (2.0 * sig * sig));
    hp *= mix(1.0, 0.55 + 0.45 * cos(dh * 5.0 / sig), unc);
    float k = min(hp * 1.6, 1.0) * bright * mix(1.0, 0.7, unc);
    cov += k; c3 += mix(col, vec3(1.0), 0.35 * hp) * k;
    float hl = glowAmt * 0.5 * exp(-dh / glowR) * bright;
    cov += hl; c3 += col * hl;
  }
  // the trail it leaves, cooling behind it
  if (dl < a) {
    float behind = (a - dl) * R;
    float tr = exp(-behind / (R * 2.2 + 1e-4)) * exp(-dr * dr / (2.0 * wt * wt)) * 0.95 * bright * fade;
    cov += tr; c3 += col * tr;
  }
  // the birth : a small bud of light where the pair appears
  if (x < 0.3) {
    float bd = R * dl, bw = sig * 2.0;
    float db = sqrt(dr * dr + bd * bd);
    float bf = exp(-db * db / (2.0 * bw * bw)) * (1.0 - x / 0.3) * bright;
    cov += bf; c3 += mix(mix(lk.pa, lk.an, 0.5), vec3(1.0), 0.5) * bf;
  }
  // the annihilation where they meet
  if (x > 0.8) {
    float ad = R * (PI - dl);
    float da = sqrt(dr * dr + ad * ad);
    float w = sig * 2.4 + glowR * glowAmt;
    float af = exp(-da * da / (2.0 * w * w)) * smoothstep(0.8, 1.0, x) * (1.0 - smoothstep(1.0, 1.4, x)) * bright;
    cov += af; c3 += mix(mix(lk.pa, lk.an, 0.5), vec3(1.0), 0.55) * af;
  }
  acc += vec4(c3, cov);
}

// ---------------------------------------------------------------- palettes
vec3 grad4(vec3 c0, vec3 c1, vec3 c2, vec3 c3, float s) {
  s = clamp(s, 0.0, 1.0) * 3.0;
  if (s < 1.0) return mix(c0, c1, smoothstep(0.0, 1.0, s));
  if (s < 2.0) return mix(c1, c2, smoothstep(0.0, 1.0, s - 1.0));
  return mix(c2, c3, smoothstep(0.0, 1.0, s - 2.0));
}
// Thin-film interference : red, green and blue each go in and out of phase
// with an optical path difference (in microns), softened toward gray.
vec3 film(float opd) {
  vec3 lam = vec3(0.65, 0.53, 0.45);
  vec3 c = 0.5 - 0.5 * cos(TAU * opd / lam);
  return mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))), c, 0.55);
}
// The color of a contour line : lev is which line (a whole number), phi the
// field there, b its energy (0..1). Each line its own interference order, like
// the rings of a soap film.
vec3 lineColor(int pal, float lev, float phi, float b) {
  if (pal == 0) return film(0.42 + 0.09 * lev + 0.22 * b) * (0.55 + 0.6 * b);
  float s = clamp(0.3 + 0.62 * b + 0.05 * lev, 0.0, 1.0);
  if (pal == 1) return grad4(vec3(0.05, 0.25, 0.3), vec3(0.12, 0.6, 0.5), vec3(0.55, 0.9, 0.68), vec3(0.75, 0.62, 1.0), s);
  if (pal == 2) return grad4(vec3(0.4, 0.07, 0.05), vec3(0.8, 0.26, 0.07), vec3(0.98, 0.6, 0.22), vec3(1.0, 0.9, 0.68), s);
  if (pal == 3) return grad4(vec3(0.08, 0.18, 0.4), vec3(0.18, 0.46, 0.78), vec3(0.55, 0.85, 0.96), vec3(0.95, 0.98, 1.0), s);
  if (pal == 4) return grad4(vec3(0.16, 0.14, 0.62), vec3(0.7, 0.16, 0.52), vec3(0.96, 0.3, 0.12), vec3(1.0, 0.92, 0.3), s);
  if (pal == 5) return vec3(0.4 + 0.6 * s);
  // signed : below zero blue, above red, the nodal line itself white
  if (abs(lev) < 0.5) return vec3(0.92);
  return lev > 0.0 ? vec3(0.95, 0.32, 0.2) : vec3(0.22, 0.45, 0.98);
}
// The soft tone of the energy under the lines.
vec3 toneColor(int pal, float phi, float b) {
  if (pal == 0) return mix(vec3(0.09, 0.1, 0.2), film(0.5 + 0.2 * phi) * 0.55, 0.45);
  if (pal == 1) return vec3(0.03, 0.2, 0.2);
  if (pal == 2) return vec3(0.3, 0.06, 0.04);
  if (pal == 3) return vec3(0.06, 0.15, 0.32);
  if (pal == 4) return mix(vec3(0.12, 0.08, 0.45), vec3(0.6, 0.12, 0.2), b);
  if (pal == 5) return vec3(0.3);
  return phi > 0.0 ? vec3(0.5, 0.1, 0.06) : vec3(0.06, 0.14, 0.5);
}
Look looksOf(int pal) {
  Look l;
  if (pal == 0) { l.pa = vec3(1.0, 0.8, 0.52); l.an = vec3(0.55, 0.8, 1.0); }
  else if (pal == 1) { l.pa = vec3(0.75, 1.0, 0.8); l.an = vec3(0.8, 0.62, 1.0); }
  else if (pal == 2) { l.pa = vec3(1.0, 0.88, 0.56); l.an = vec3(1.0, 0.46, 0.24); }
  else if (pal == 3) { l.pa = vec3(0.94, 0.98, 1.0); l.an = vec3(0.45, 0.82, 1.0); }
  else if (pal == 4) { l.pa = vec3(1.0, 0.95, 0.45); l.an = vec3(0.45, 0.55, 1.0); }
  else if (pal == 5) { l.pa = vec3(1.0); l.an = vec3(0.7); }
  else { l.pa = vec3(1.0, 0.45, 0.32); l.an = vec3(0.4, 0.6, 1.0); }
  return l;
}

// Over, premultiplied : what is drawn covers what lies below by its cover.
void over(inout vec4 dst, vec3 c, float cov) {
  cov = clamp(cov, 0.0, 1.0);
  dst = vec4(dst.rgb * (1.0 - cov) + c * cov, dst.a * (1.0 - cov) + cov);
}

// The foam of one layer : a soft tone where the energy gathers, and the field's
// contour lines over it, bright where it is strong, nearly gone where it is calm.
void foam(inout vec4 acc, int pal, float phi, vec2 gt, float eps, float E, float px, float lw, float glow, float amt, float glowR) {
  float b = 1.0 - exp(-eps * E * 0.75);
  over(acc, toneColor(pal, phi, b), b * b * 0.55 * amt);
  float LV = 2.6;                                   // lines per unit of the field
  float lev = phi * LV;
  float near = abs(fract(lev + 0.5) - 0.5);
  float dist = near / max(length(gt) * LV, 1e-3);   // to the nearest line, in frame heights
  float line = 1.0 - smoothstep(lw * 0.5, lw * 0.5 + px, dist);
  float halo = glow * 0.35 * exp(-dist / glowR);
  float lift = (0.08 + 0.92 * b) * amt;
  // where the field barely changes the lines would swell : let them go
  line *= smoothstep(0.0, 0.6, length(gt) * px * 60.0 + 0.2);
  over(acc, lineColor(pal, floor(lev + 0.5), phi, b), (line + halo) * lift);
}

void main() {
  // Pass 0 : the 1×1 burst latch. r,g = the burst's age in 16 bits (0..8 s),
  // b = the trigger level (128) + a burst count (0..127), a = a burst runs.
  if (PASSINDEX == 0) {
    vec2 c05 = vec2(0.5);
    vec4 s = IMG_NORM_PIXEL(burstState, c05);
    float a16 = floor(s.r * 255.0 + 0.5) * 256.0 + floor(s.g * 255.0 + 0.5);
    float age = a16 / 65535.0 * 8.0;
    float bb = floor(s.b * 255.0 + 0.5);
    bool was = bb >= 128.0;
    float count = mod(bb, 128.0);
    bool on = s.a > 0.5;
    if (pairBurst && !was) { age = 0.0; on = true; count = mod(count + 1.0, 128.0); }
    else if (on) { age += clamp(TIMEDELTA, 0.0, 0.25); if (age > 7.9) on = false; }
    float q = floor(clamp(age / 8.0, 0.0, 1.0) * 65535.0 + 0.5);
    float hi = floor(q / 256.0);
    gl_FragColor = vec4(hi / 255.0, (q - hi * 256.0) / 255.0, ((pairBurst ? 128.0 : 0.0) + count) / 255.0, on ? 1.0 : 0.0);
    return;
  }

  vec2 uv = isf_FragNormCoord;
  float aspect = RENDERSIZE.x / RENDERSIZE.y;
  bool dome = DOME_FILL > 0.0;
  // height units, centered (under the dome fill a square view, the zenith in the middle)
  vec2 p = (uv - 0.5) * vec2(dome ? 1.0 : aspect, 1.0);
  float px = 1.0 / RENDERSIZE.y;
  float T = PH_speed;
  int pal = int(palette);
  Look lk = looksOf(pal);
  float unc = uncertainty;
  float glowR = mix(0.002, 0.014, glow);
  float lw = max(1.1 * px, 0.0007);

  // the burst
  vec2 c05 = vec2(0.5);
  vec4 bs = IMG_NORM_PIXEL(burstState, c05);
  bool burst = bs.a > 0.5;
  float bAge = (floor(bs.r * 255.0 + 0.5) * 256.0 + floor(bs.g * 255.0 + 0.5)) / 65535.0 * 8.0;
  float bSeed = mod(floor(bs.b * 255.0 + 0.5), 128.0);
  float bv = 0.55 * max(speed, 0.15);              // how fast its front runs out
  float bFront = bAge * bv;
  float bFade = 1.0 - smoothstep(1.5, 5.0, bAge);

  // the sound : the bass swells the energy
  float bass = 0.0;
  if (audio > 0.0) bass = (spec(0.03) + spec(0.07) + spec(0.12)) / 3.0;
  float E = mix(0.3, 2.6, energy) * (1.0 + audio * bass * 1.6);
  float shock = 0.0;
  if (burst) { float sh = (length(p) - bFront) / 0.07; shock = exp(-sh * sh) * bFade; E *= 1.0 + 2.5 * shock; }

  // the spectrum : from the room's own size to the cutoff (log wavenumbers)
  float lkLo = log(TAU * 1.1);
  float lkHi = log(TAU * mix(5.0, 34.0, scale));

  // ------------------------------------------------ the plates and their pull
  float pl = plates;
  float shrink = dome ? 0.8 : 1.0;
  float th = 0.0065 * shrink;                    // half thickness
  float L = (0.32 + 0.04 * pl) * shrink;          // half length
  float gSet = gap * shrink;
  float gMin = 2.0 * th + 0.004;
  float g = gSet;
  if (pull > 0.0) {
    // overdamped closing under a 1/d⁴ force : d⁵ falls linearly, so they hover
    // and then snap together, rest, and are eased apart again
    float q = fract(PH_pull / 5.0);
    float gc = q < 0.8 ? gMin + (gSet - gMin) * pow(max(1.0 - q / 0.8, 0.0), 0.2) : mix(gMin, gSet, smoothstep(0.8, 1.0, q));
    g = mix(gSet, gc, smoothstep(0.0, 0.05, pull));
  }
  g = max(g, gMin);
  vec2 nrm = vec2(cos(angle), sin(angle));
  vec2 tng = vec2(-nrm.y, nrm.x);
  float pu = dot(p, nrm), pv = dot(p, tng);
  float over_v = max(abs(pv) - L, 0.0);
  float dP = min(length(vec2(pu - 0.5 * g, over_v)), length(vec2(pu + 0.5 * g, over_v))) - th;
  // inside : between the plates, fading out over a gap-wide fringe at their ends
  float wIn = 0.0;
  if (pl > 0.0) {
    // (past the plates' ends nothing holds the field : the edge there goes soft)
    float soft = px + 1.5 * over_v;
    float inGap = 1.0 - smoothstep(0.5 * g - soft, 0.5 * g + soft, abs(pu));
    float ends = 1.0 - smoothstep(L - 0.5 * g, L + 0.5 * g, abs(pv));
    wIn = smoothstep(0.0, 0.5, pl) * inGap * ends;
  }

  // ------------------------------------------------ the field, three depths
  vec4 acc = vec4(ground.rgb * ground.a, ground.a);

  // far : finer and dimmer, its lines hazed, half hidden between the plates
  if (depth > 0.0) {
    float fphi, fg2; vec2 fgt;
    freeLayer(p + vec2(3.1, -1.7), 2.0, NFAR, lkLo + 0.8, lkHi + 0.8, unc, T * 0.8, fphi, fg2, fgt);
    vec4 far = vec4(0.0);
    foam(far, pal, fphi, fgt, fphi * fphi + 0.7 * fg2, E * 0.8, px, lw, glow, 1.0, glowR);
    vec3 fc = mix(far.rgb / max(far.a, 1e-4), ground.rgb + vec3(0.05, 0.06, 0.09), 0.35);
    over(acc, fc, far.a * 0.38 * depth * (1.0 - 0.6 * wIn));
  }

  // the focused layer, with the plates' boundary
  float phi = 0.0, g2 = 0.0;
  vec2 gt = vec2(0.0);
  {
    float a = sqrt(2.0 / float(NMID));
    float tw = smoothstep(0.35, 1.0, unc);
    vec2 gr = vec2(0.0);
    float phiIn = 0.0;
    vec2 grIn = vec2(0.0), gtIn = vec2(0.0);
    float sIn = clamp(pu / g + 0.5, 0.0, 1.0);    // 0..1 across the gap
    for (int i = 0; i < NMID; i++) {
      vec2 kv; float al, om, be, am;
      waveOf(float(i), 1.0, lkLo, lkHi, unc, kv, al, om, be, am);
      float aa = a * am;
      float x = dot(kv, p) + al;
      float tp = om * T + be;
      float ct = cos(tp);
      float st = cos(x) * ct;
      float sg = sin(x) * ct;
      if (tw > 0.0) {
        float y = x - tp;
        st = mix(st, cos(y) * 0.7071, tw);
        sg = mix(sg, sin(y) * 0.7071, tw);
      }
      phi += aa * st;
      gr += aa * sg * normalize(kv);
      gt -= aa * sg * kv;
      if (wIn > 0.0) {
        // between the plates the field must vanish on both : the wave across
        // the gap snaps to the ladder nπ/g (blended between its two nearest
        // rungs, so a moving gap never jumps), and a wave longer than twice the
        // gap has no rung at all : it is cut out.
        float kp = abs(dot(kv, nrm));
        float kq = dot(kv, tng);
        float xr = kp * g / PI;
        float nlo = floor(xr);
        float f = smoothstep(0.25, 0.75, xr - nlo);
        float along = kq * pv + al;
        float ca = mix(cos(along) * ct, cos(along - tp) * 0.7071, tw);
        float sa = mix(sin(along) * ct, sin(along - tp) * 0.7071, tw);
        float m0 = nlo >= 1.0 ? 1.0 : 0.0;
        float k0 = nlo * PI / g, k1 = (nlo + 1.0) * PI / g;
        float s0 = sin(k0 * g * sIn), s1 = sin(k1 * g * sIn);
        float c0 = cos(k0 * g * sIn), c1 = cos(k1 * g * sIn);
        float sAcross = mix(m0 * s0, s1, f);
        phiIn += aa * ca * sAcross;
        grIn += aa * vec2(mix(m0 * c0, c1, f) * ca, sAcross * sa);
        // the true slope : across the gap, and along it
        float dAcross = mix(m0 * k0 * c0, k1 * c1, f);
        gtIn += aa * (nrm * dAcross * ca - tng * kq * sAcross * sa);
      }
    }
    // outside, the field also goes to zero on the plates' faces
    float dir = mix(1.0, 1.0 - exp(-max(dP, 0.0) / 0.03), smoothstep(0.0, 0.5, pl));
    phi *= dir;
    gr *= dir;
    gt *= dir;
    phi = mix(phi, phiIn, wIn);
    gt = mix(gt, gtIn, wIn);
    g2 = mix(dot(gr, gr), dot(grIn, grIn), wIn);
  }
  float eps = phi * phi + 0.7 * g2;
  // (the burst's front lights the foam it runs through)
  foam(acc, pal, phi, gt, eps, E, px, lw, glow, 1.0 + 2.0 * shock, glowR);

  // near : big soft lumps, out of focus, in front
  if (depth > 0.0) {
    float nphi, ng2; vec2 ngt;
    freeLayer(p + vec2(-2.3, 0.9), 3.0, NNEAR, lkLo - 0.7, lkLo + 0.55, 0.0, T * 0.6, nphi, ng2, ngt);
    float ne = nphi * nphi + 0.5 * ng2;
    float nb = smoothstep(0.7, 2.2, ne * E * 0.75);
    over(acc, mix(lineColor(pal, 1.0, nphi, 0.6), vec3(1.0), 0.1), nb * 0.16 * depth);
  }

  // ------------------------------------------------ the pairs
  float sig = max(mix(0.0034, 0.022, unc), 1.5 * px);
  float wt = max(mix(0.0014, 0.005, unc), 1.3 * px);
  vec4 pacc = vec4(0.0);
  vec2 cell = floor(p / CELL);
  float EC = PH_fluctLife;
  float rate = pairs * 0.6;
  for (int L2 = 0; L2 < 2; L2++) {
    float ck = EC + float(L2) * 0.5;
    float slot = floor(ck);
    float tIn = ck - slot;
    for (int dy = -1; dy <= 1; dy++)
    for (int dx = -1; dx <= 1; dx++) {
      vec2 cc = cell + vec2(float(dx), float(dy));
      vec4 h = hash43(vec3(cc + vec2(float(L2) * 61.0, 17.0), mod(slot, 4093.0)));
      float e = pow(h.y, 1.8);                     // most pairs are faint
      float rEff = rate;
      if (audio > 0.0) rEff += audio * spec(mix(0.05, 0.85, e)) * 0.6;  // E = ħω : the pair hears its own frequency
      if (h.x >= rEff) continue;
      vec4 h2 = hash43(vec3(cc + vec2(5.3, float(L2) * 13.0), mod(slot, 4093.0) + 0.5));
      float En = mix(0.12, 1.0, e);
      float tau = 0.085 / En;                      // ΔE·Δt : the brighter, the shorter
      float b0 = h.z * (1.0 - tau * 1.4);
      float x = (tIn - b0) / tau;
      if (x < 0.0 || x > 1.4) continue;
      vec2 c = (cc + 0.5 + (h2.xy - 0.5) * 0.6) * CELL;
      float R = CELL * 0.42 * pow(0.12 / En, 0.5);
      // a loop never crosses a plate (the field is held to zero there)
      if (pl > 0.0) {
        float cu = dot(c, nrm), cv = dot(c, tng);
        float ov = max(abs(cv) - L, 0.0);
        float dc = min(length(vec2(cu - 0.5 * g, ov)), length(vec2(cu + 0.5 * g, ov))) - th;
        if (smoothstep(0.0, 0.5, pl) * (1.0 - smoothstep(R * 1.05, R * 1.3 + 0.01, dc)) > 0.5) continue;
      }
      pairAt(p, c, R, mix(0.35, 1.0, h2.z), h2.w * TAU, h.w * TAU, x, e, sig, wt, unc, glowR, glow, lk, pacc);
    }
  }
  // the burst : a wave of bright pair births running out from the middle
  if (burst && speed > 0.0) {
    for (int k2 = 0; k2 < 2; k2++)
    for (int dy = -1; dy <= 1; dy++)
    for (int dx = -1; dx <= 1; dx++) {
      vec2 cc = cell + vec2(float(dx), float(dy));
      vec4 h = hash43(vec3(cc + vec2(91.0, 7.0 + float(k2) * 29.0), bSeed + 300.0));
      if (h.x > 0.9) continue;
      vec4 h2 = hash43(vec3(cc + vec2(13.0, 47.0 + float(k2) * 31.0), bSeed + 301.5));
      vec2 c = (cc + 0.5 + (h2.xy - 0.5) * 0.6) * CELL;
      float e = mix(0.25, 0.85, h.y);
      float En = mix(0.12, 1.0, e);
      float tau = 0.085 / En;
      float delay = length(c) / bv;
      float x = ((bAge - delay) * speed / lifetime - h.z * 0.1) / tau;
      if (x < 0.0 || x > 1.4) continue;
      float R = CELL * 0.42 * pow(0.12 / En, 0.5);
      if (pl > 0.0) {
        float cu = dot(c, nrm), cv = dot(c, tng);
        float ov = max(abs(cv) - L, 0.0);
        float dc = min(length(vec2(cu - 0.5 * g, ov)), length(vec2(cu + 0.5 * g, ov))) - th;
        if (smoothstep(0.0, 0.5, pl) * (1.0 - smoothstep(R * 1.05, R * 1.3 + 0.01, dc)) > 0.5) continue;
      }
      pairAt(p, c, R, mix(0.35, 1.0, h2.z), h2.w * TAU, h.w * TAU, x, e, sig, wt, unc, glowR, glow, lk, pacc);
    }
  }
  float pcov = clamp(pacc.a, 0.0, 1.0);
  if (pacc.a > 1e-4) over(acc, pacc.rgb / pacc.a, pcov * clamp(0.5 + 0.5 * energy + 0.3 * audio * bass, 0.0, 1.0));

  // ------------------------------------------------ the plates, drawn last
  if (pl > 0.0) {
    // seated in the field : a little shadow on what lies against them
    float ao = 1.0 - 0.35 * exp(-max(dP, 0.0) / 0.012) * smoothstep(0.0, 0.5, pl);
    acc.rgb *= ao;
    float cov = (1.0 - smoothstep(-px, px, dP)) * smoothstep(0.0, 0.4, pl);
    if (cov > 0.0) {
      // a polished bar : lit along its middle, the field's colors in its sheen
      float across = clamp((abs(pu) - 0.5 * g) / th, -1.0, 1.0);
      float lit = 0.35 + 0.65 * (1.0 - across * across);
      float sheenT = 0.5 + 0.5 * sin(pv * 23.0 + phi * 2.0);
      vec3 metal = mix(vec3(0.42, 0.44, 0.5), vec3(0.84, 0.85, 0.88), lit);
      metal = mix(metal, metal * (0.6 + 0.8 * film(0.6 + 0.25 * sheenT)), 0.3);
      over(acc, metal, cov);
    }
  }

  gl_FragColor = vec4(acc.rgb / max(acc.a, 1e-5), clamp(acc.a, 0.0, 1.0));
}
