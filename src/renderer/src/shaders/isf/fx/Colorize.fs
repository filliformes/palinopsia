/*{
  "DESCRIPTION": "Colorize : the picture read through a table of sixteen colors, the 1984 digital way : stepped bands, sums that wrap, one depth that runs through zero into the negative. TYPE says what picks a level : BRIGHTNESS (its tone), HUE (its color, at its own brightness), TINT (the table's color at its tone, the picture's own brightness kept), GLAZE (the picture seen through the table, like colored glass), CHANNELS (red, green and blue each read the table on their own), WRAP SUM (the three channels' levels added and wrapped past the top : oil-on-water bands), CONTOUR (a line where the tone crosses a level, in that level's color, over the picture), REPEAT (the table run several times across the tones). DEPTH : 0 leaves the picture alone, up to 1 the full colorize, below 0 the same colorize of the picture's negative. LEVELS is how many bands (2 to 16), their colors taken evenly through the table (2 : its first and last). SOFT turns the hard steps into smooth blends. ROTATE turns the table, CYCLE turns it on its own (levels a second : the classic color cycling). REPEATS is how many times REPEAT runs the table. SETTLE lands a new table level by level, darks first, over that many seconds.",
  "CREDIT": "Palinopsia",
  "ISFVSN": "2",
  "CATEGORIES": ["FX", "Color"],
  "INPUTS": [
    { "NAME": "inputImage", "TYPE": "image" },
    { "NAME": "mapping", "TYPE": "long", "VALUES": [0, 1, 2, 3, 4, 5, 6, 7], "LABELS": ["brightness", "hue", "tint", "glaze", "channels", "wrap sum", "contour", "repeat"], "DEFAULT": 0, "LABEL": "type" },
    { "NAME": "depth",   "TYPE": "float", "MIN": -1.0, "MAX": 1.0,  "DEFAULT": 1.0,  "LABEL": "depth" },
    { "NAME": "levels",  "TYPE": "float", "MIN": 2.0,  "MAX": 16.0, "DEFAULT": 16.0, "LABEL": "levels", "INTEGER": true },
    { "NAME": "soft",    "TYPE": "float", "MIN": 0.0,  "MAX": 1.0,  "DEFAULT": 0.0,  "LABEL": "steps↔soft" },
    { "NAME": "rotate",  "TYPE": "float", "MIN": 0.0,  "MAX": 1.0,  "DEFAULT": 0.0,  "LABEL": "rotate" },
    { "NAME": "cycle",   "TYPE": "float", "MIN": -4.0, "MAX": 4.0,  "DEFAULT": 0.0,  "LABEL": "cycle (/s)" },
    { "NAME": "turns",   "TYPE": "float", "MIN": 1.0,  "MAX": 8.0,  "DEFAULT": 3.0,  "LABEL": "repeats", "INTEGER": true },
    { "NAME": "settle",  "TYPE": "float", "MIN": 0.0,  "MAX": 2.0,  "DEFAULT": 0.0,  "LABEL": "settle (s)" },
    { "NAME": "rampSpace", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["sRGB", "OKLab", "OKLCH"], "DEFAULT": 0, "LABEL": "blend in", "COMPACT": true },
    { "NAME": "c1",  "TYPE": "color", "DEFAULT": [0.027, 0.031, 0.047, 1.0], "LABEL": "1" },
    { "NAME": "c2",  "TYPE": "color", "DEFAULT": [0.047, 0.064, 0.107, 1.0], "LABEL": "2" },
    { "NAME": "c3",  "TYPE": "color", "DEFAULT": [0.067, 0.097, 0.167, 1.0], "LABEL": "3" },
    { "NAME": "c4",  "TYPE": "color", "DEFAULT": [0.086, 0.129, 0.227, 1.0], "LABEL": "4" },
    { "NAME": "c5",  "TYPE": "color", "DEFAULT": [0.119, 0.183, 0.281, 1.0], "LABEL": "5" },
    { "NAME": "c6",  "TYPE": "color", "DEFAULT": [0.152, 0.237, 0.335, 1.0], "LABEL": "6" },
    { "NAME": "c7",  "TYPE": "color", "DEFAULT": [0.184, 0.29, 0.388, 1.0], "LABEL": "7" },
    { "NAME": "c8",  "TYPE": "color", "DEFAULT": [0.284, 0.359, 0.397, 1.0], "LABEL": "8" },
    { "NAME": "c9",  "TYPE": "color", "DEFAULT": [0.383, 0.429, 0.407, 1.0], "LABEL": "9" },
    { "NAME": "c10", "TYPE": "color", "DEFAULT": [0.482, 0.498, 0.416, 1.0], "LABEL": "10" },
    { "NAME": "c11", "TYPE": "color", "DEFAULT": [0.584, 0.567, 0.458, 1.0], "LABEL": "11" },
    { "NAME": "c12", "TYPE": "color", "DEFAULT": [0.686, 0.637, 0.499, 1.0], "LABEL": "12" },
    { "NAME": "c13", "TYPE": "color", "DEFAULT": [0.788, 0.706, 0.541, 1.0], "LABEL": "13" },
    { "NAME": "c14", "TYPE": "color", "DEFAULT": [0.841, 0.775, 0.641, 1.0], "LABEL": "14" },
    { "NAME": "c15", "TYPE": "color", "DEFAULT": [0.893, 0.844, 0.74, 1.0], "LABEL": "15" },
    { "NAME": "c16", "TYPE": "color", "DEFAULT": [0.945, 0.914, 0.839, 1.0], "LABEL": "16" }
  ],
  "PASSES": [
    { "TARGET": "tbl", "PERSISTENT": true, "WIDTH": "18", "HEIGHT": "1" },
    { }
  ]
}*/

// third-party: Fairlight CVI (the colorize idea : a color table read by type, one depth through zero into the negative, sums that wrap; no code)
// Written for Palinopsia from a description of what that 1984 instrument's
// colorize did (THIRD_PARTY_NOTICES part 6); the maths here are this file's own.

// ∫ cycle dt (engine/phases.ts) : the table's own turning, in levels. Turning
// CYCLE changes the speed from here on, never jumps the colors. Wrapped at 5040,
// a whole number of turns for every LEVELS but 11 and 13 (those skip a few
// levels once every 5040 levels turned : 21 minutes at the fastest).
uniform float PH_cycle; // wrap 5040
const float CW = 5040.0;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);
const float TW = 18.0; // the table buffer : 16 levels, the settle cursor, the cycle latch

// The table as set (the inputs), level i (0 .. 15).
vec3 tableSet(float i) {
  if (i < 7.5) {
    if (i < 3.5) {
      if (i < 1.5) return i < 0.5 ? c1.rgb : c2.rgb;
      return i < 2.5 ? c3.rgb : c4.rgb;
    }
    if (i < 5.5) return i < 4.5 ? c5.rgb : c6.rgb;
    return i < 6.5 ? c7.rgb : c8.rgb;
  }
  if (i < 11.5) {
    if (i < 9.5) return i < 8.5 ? c9.rgb : c10.rgb;
    return i < 10.5 ? c11.rgb : c12.rgb;
  }
  if (i < 13.5) return i < 12.5 ? c13.rgb : c14.rgb;
  return i < 14.5 ? c15.rgb : c16.rgb;
}

// Level i as shown (the buffer : a settling table lands there level by level).
// Before the buffer holds anything (its very first frame), the table as set.
vec3 entry(float i) {
  vec2 p = vec2((i + 0.5) / TW, 0.5);
  vec4 e = IMG_NORM_PIXEL(tbl, p);
  return e.a > 0.5 ? e.rgb : tableSet(i);
}

// @oklab

// Hard steps (soft 0 : the change at the middle) to a smooth blend (soft 1).
float softStep(float f) {
  float w = 0.5 * clamp(soft, 0.0, 1.0);
  return w < 0.001 ? step(0.5, f) : smoothstep(0.5 - w, 0.5 + w, f);
}

// Band k of n : its color taken evenly through the sixteen (n = 16 : level k;
// n = 2 : the first and the last), so fewer bands still span the whole table.
vec3 band(float k, float n) {
  return entry(floor(k * 15.0 / max(n - 1.0, 1.0) + 0.5));
}

// Band k turned by rot bands (a whole turn = n), wrapping : the fraction of the
// turn blends to the next band as softly as the steps are.
vec3 turned(float k, float n, float rot) {
  float r0 = floor(rot);
  float a = mod(k + r0, n);
  vec3 ca = band(a, n);
  float rf = rot - r0;
  if (rf < 0.0005) return ca;
  return okMix(ca, band(mod(a + 1.0, n), n), softStep(rf), float(rampSpace));
}

// The table at position p, in levels with level i's middle at p = i. A clamped
// read (the tonal maps : black reads the first color, white the last) or a
// wrapping one (hue, the sums, the repeats : past the last level comes the first).
vec3 tableAt(float p, float n, float rot, bool wrapT) {
  if (!wrapT) p = clamp(p, 0.0, n - 1.0);
  float i0 = floor(p);
  float f = p - i0;
  vec3 a = turned(i0, n, rot);
  float k = softStep(f);
  if (k < 0.0005) return a;
  return okMix(a, turned(i0 + 1.0, n, rot), k, float(rampSpace));
}

// A tone x (0 .. 1) over n equal bands : band i covers [i/n, (i+1)/n), as a
// 4-bit converter floors (never rounds) its input.
vec3 toneMap(float x, float n, float rot, bool wrapT) {
  return tableAt(clamp(x, 0.0, 1.0) * n - 0.5, n, rot, wrapT);
}

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = c.g < c.b ? vec4(c.bg, K.wz) : vec4(c.gb, K.xy);
  vec4 q = c.r < p.x ? vec4(p.xyw, c.r) : vec4(c.r, p.yzx);
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}

float lumaAt(vec2 p, bool neg) {
  float l = dot(IMG_NORM_PIXEL(inputImage, p).rgb, LUMA);
  return neg ? 1.0 - l : l;
}

void main() {
  // ── Pass 0 : the table as shown, 18 texels ──────────────────────────────
  if (PASSINDEX == 0) {
    float ix = floor(gl_FragCoord.x);
    vec2 pCur = vec2(16.5 / TW, 0.5);
    vec2 pLat = vec2(17.5 / TW, 0.5);
    vec4 cur = IMG_NORM_PIXEL(tbl, pCur);
    if (ix > 16.5) {
      // The cycle latch : the engine starts every phase at a random place, so
      // the phase this instance started at is kept and the turning is
      // counted from it : cycle 0 is exactly the table as set, and PANIC (which
      // empties the buffer) brings it home.
      vec4 lat = IMG_NORM_PIXEL(tbl, pLat);
      if (lat.a > 0.5) { gl_FragColor = lat; return; }
      // (24 bits : 0.0003 of a level, so cycle 0 lands on the table exactly)
      float v = floor(fract(PH_cycle / CW) * 16777215.0 + 0.5);
      float hi = floor(v / 65536.0);
      float mid = floor((v - hi * 65536.0) / 256.0);
      gl_FragColor = vec4(hi / 255.0, mid / 255.0, (v - hi * 65536.0 - mid * 256.0) / 255.0, 1.0);
      return;
    }
    // Settle : a cursor walks the levels, darks first, and each level it passes
    // takes the table as set; it rests at the first level once all agree (so a
    // new table lands in tone order, the way a palette memory reloads one entry
    // at a time). SETTLE 0, or an empty buffer : the table as set, at once.
    bool instant = settle < 0.005 || cur.a < 0.5 || FRAMEINDEX == 0;
    bool differs = false;
    if (!instant) {
      for (int j = 0; j < 16; j++) {
        float fj = float(j);
        vec2 pj = vec2((fj + 0.5) / TW, 0.5);
        vec3 d = abs(IMG_NORM_PIXEL(tbl, pj).rgb - tableSet(fj));
        if (max(max(d.r, d.g), d.b) > 1.5 / 255.0) differs = true;
      }
    }
    float cursor = floor(cur.r * 255.0 + 0.5) + cur.g;
    float stride = 16.0 * clamp(TIMEDELTA, 0.0, 0.25) / max(settle, 0.005);
    if (ix > 15.5) {
      float nc = differs ? mod(cursor + stride, 16.0) : 0.0;
      gl_FragColor = vec4(floor(nc) / 255.0, fract(nc), 0.0, 1.0);
      return;
    }
    vec3 want = tableSet(ix);
    vec2 pMe = vec2((ix + 0.5) / TW, 0.5);
    vec4 me = IMG_NORM_PIXEL(tbl, pMe);
    if (instant || me.a < 0.5) { gl_FragColor = vec4(want, 1.0); return; }
    // the levels the cursor passes this frame : [floor(cursor), floor(cursor + stride))
    float a = floor(cursor);
    float span = floor(cursor + stride) - a;
    bool passed = span >= 16.0 || mod(ix - a, 16.0) < span;
    gl_FragColor = vec4(passed ? want : me.rgb, 1.0);
    return;
  }

  // ── Pass 1 : the picture through the table ──────────────────────────────
  vec2 uv = isf_FragNormCoord;
  vec4 src = IMG_NORM_PIXEL(inputImage, uv);
  float amt = clamp(abs(depth), 0.0, 1.0);
  if (amt < 0.0005) { gl_FragColor = src; return; } // depth 0 : the picture, untouched

  // Below zero : the same colorize of the negative picture.
  bool neg = depth < 0.0;
  vec3 c = clamp(src.rgb, 0.0, 1.0);
  if (neg) c = 1.0 - c;
  float n = floor(clamp(levels, 2.0, 16.0) + 0.5);

  // The turn : ROTATE (a share of the table) plus the cycling since start.
  vec2 pLat = vec2(17.5 / TW, 0.5);
  vec4 lat = IMG_NORM_PIXEL(tbl, pLat);
  // (the start read back to the 24 bits it was kept in; what is left of a level
  // either side of zero is rounding, snapped : a hair under a whole turn read
  // as a whole level off at 13 levels and lifted every black)
  vec3 lb = floor(lat.rgb * 255.0 + 0.5);
  float start = (lb.r * 65536.0 + lb.g * 256.0 + lb.b) / 16777215.0 * CW;
  float cyc = lat.a > 0.5 ? mod(PH_cycle - start, CW) : 0.0;
  if (cyc < 0.002 || cyc > CW - 0.002) cyc = 0.0;
  float rot = mod(rotate * n + cyc, n);

  float l = dot(c, LUMA);
  vec3 outc;
  if (mapping == 0) {
    outc = toneMap(l, n, rot, false);
  } else if (mapping == 1) {
    // Hue picks the level, the pixel keeps its own brightness; grays (no hue
    // to read) take the brightness map.
    vec3 hsv = rgb2hsv(c);
    vec3 th = toneMap(hsv.x, n, rot, true);
    float m = max(max(th.r, th.g), th.b);
    vec3 byHue = min(th * (hsv.z / max(m, 0.04)), vec3(1.0));
    outc = mix(toneMap(l, n, rot, false), byHue, smoothstep(0.08, 0.35, hsv.y));
  } else if (mapping == 2) {
    // The table's color at this tone, the picture's own brightness.
    vec3 t = toneMap(l, n, rot, false);
    outc = clamp(t - dot(t, LUMA) + l, 0.0, 1.0);
  } else if (mapping == 3) {
    // Colored glass : halfway (geometric) between the picture and its color.
    outc = sqrt(c * toneMap(l, n, rot, false));
  } else if (mapping == 4) {
    // Each primary reads the table alone and keeps its own channel of it.
    outc = vec3(toneMap(c.r, n, rot, false).r, toneMap(c.g, n, rot, false).g, toneMap(c.b, n, rot, false).b);
  } else if (mapping == 5) {
    // The three channels' levels added, wrapping past the top (a 4-bit sum's
    // overflow) : the bands break where any one channel steps. SOFT adds the
    // fractions back in, toward a smooth sum. Each wrap runs darks to lights
    // and jumps back (a sawtooth : black stays on the first band).
    vec3 v = c * n;
    vec3 fl = floor(min(v, vec3(n - 0.001)));
    float sf = clamp(soft, 0.0, 1.0);
    float s = fl.r + fl.g + fl.b + sf * dot(v - fl, vec3(1.0));
    outc = tableAt(mod(s, n) - 0.5 * sf, n, rot, false);
  } else if (mapping == 6) {
    // A line where the tone crosses a level (pixel-true : its width in
    // composition pixels, the distance read off the tone's own slope), in that
    // level's color, over the picture.
    float sc = max(1.0, floor(RENDERSIZE.y / 1080.0 + 0.5));
    vec2 px = sc / RENDERSIZE;
    vec2 pL = uv - vec2(px.x, 0.0);
    vec2 pR = uv + vec2(px.x, 0.0);
    vec2 pD = uv - vec2(0.0, px.y);
    vec2 pU = uv + vec2(0.0, px.y);
    float v = l * n;
    float g = 0.5 * n * length(vec2(lumaAt(pR, neg) - lumaAt(pL, neg), lumaAt(pU, neg) - lumaAt(pD, neg)));
    float fv = fract(v);
    float kb = floor(v + 0.5); // the nearest crossing : between level kb - 1 and kb
    float db = min(fv, 1.0 - fv) / max(g, 1e-4);
    float line = 1.0 - smoothstep(0.35, 1.35, db);
    line *= step(0.002, g) * step(0.5, kb) * step(kb, n - 0.5);
    vec3 lc = turned(clamp(kb, 0.0, n - 1.0), n, rot);
    outc = mix(c, lc, line);
  } else {
    // The table run REPEATS times across the tones, wrapping.
    // Each run goes darks to lights and jumps back (black stays on the first
    // band, white on the last).
    float t = floor(clamp(turns, 1.0, 8.0) + 0.5);
    float x = l > 0.999 ? 1.0 : fract(l * t);
    outc = toneMap(x, n, rot, false);
  }

  // Straight alpha out : the picture's own coverage is kept.
  gl_FragColor = vec4(mix(src.rgb, outc, amt), src.a);
}
