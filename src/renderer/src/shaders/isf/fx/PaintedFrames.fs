/*{
  "DESCRIPTION": "Painted Frames : dye painted straight onto the film, a new painting on every drawing. Pooled blots with dark rims where the dye dried, smears dragged by the brush and dust. Nothing flows from one drawing to the next : it shimmers. DRAWINGS is how many paintings a second, CHANGE how many of the blots are painted again on each one (all of them : a boil; few : the paint lingers). COVER sets how much of the picture survives, up to the LEADER painted alone (clear or black). DYES picks the colors, the picture's own among them. MIRROR ROLL prints the picture again mirrored over itself, the CLOSED-EYE field fills the dark with the colored grain you see with your eyes shut, PRESSED lays leaf shadows on the film. STEP PRINT holds the picture for each drawing, so it moves at the drawing rate under the paint. RESTS lets the film rest on leader now and then, fading in and out. Click or drag on the preview to paint with your own hand. SOUND lets the loud moments add paint.",
  "CREDIT": "Palinopsia",
  "ISFVSN": "2",
  "CATEGORIES": ["FX", "Film"],
  "INPUTS": [
    { "NAME": "inputImage", "TYPE": "image" },
    { "NAME": "rate",     "TYPE": "float", "MIN": 1.0, "MAX": 24.0, "DEFAULT": 12.0, "LABEL": "drawings / s" },
    { "NAME": "change",   "TYPE": "float", "MIN": 0.05, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "change" },
    { "NAME": "cover",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.35, "LABEL": "cover" },
    { "NAME": "blots",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "blots" },
    { "NAME": "size",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "size" },
    { "NAME": "density",  "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "dye density" },
    { "NAME": "rims",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.55, "LABEL": "dried rims" },
    { "NAME": "smear",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.35, "LABEL": "smears" },
    { "NAME": "dyes",     "TYPE": "long",  "VALUES": [0, 1, 2, 3, 4], "LABELS": ["honey and blood", "cobalt and moss", "every hue", "the picture's own", "one dye"], "DEFAULT": 0, "LABEL": "dyes" },
    { "NAME": "dye",      "TYPE": "color", "DEFAULT": [0.78, 0.16, 0.1, 1.0], "LABEL": "one dye" },
    { "NAME": "leader",   "TYPE": "long",  "VALUES": [0, 1], "LABELS": ["clear", "black, scraped"], "DEFAULT": 0, "LABEL": "leader" },
    { "NAME": "dust",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.35, "LABEL": "dust" },
    { "NAME": "mirror",   "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "mirror roll" },
    { "NAME": "closedEye", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "closed-eye field" },
    { "NAME": "pressed",  "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "pressed leaves" },
    { "NAME": "stepPrint", "TYPE": "bool", "DEFAULT": false, "LABEL": "step print" },
    { "NAME": "rests",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "rests" },
    { "NAME": "audio",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "sound" },
    { "NAME": "seed",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "hand" },
    { "NAME": "amount",   "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "mix" },
    { "NAME": "dab",      "TYPE": "event", "LABEL": "paint ▸" },
    { "NAME": "brushX",   "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "brush x" },
    { "NAME": "brushY",   "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "brush y" },
    { "NAME": "audioTex", "TYPE": "image" }
  ],
  "PASSES": [
    { "TARGET": "latch", "PERSISTENT": true, "WIDTH": "2", "HEIGHT": "1" },
    { "TARGET": "held", "PERSISTENT": true },
    { }
  ]
}*/

// The drawing clock : integrated (engine/phases.ts), so moving DRAWINGS changes
// the pace from here on and never re-deals every blot at once.
uniform float PH_rate;
uniform float DOME_FILL;

// third-party: Hash without Sine
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm3(vec2 p) { return 0.5 * vn(p) + 0.25 * vn(p * 2.03 + 17.1) + 0.125 * vn(p * 4.09 + 31.7); }
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

// The drawing's number, small for the hash (wrapped : 4096 drawings = 5 min at 12).
float drawing() { return mod(floor(PH_rate), 4096.0); }

// A dye of the chosen set. k : which dye of the set (0..1).
vec3 dyeOf(float k, vec3 own) {
  if (float(dyes) < 0.5) {
    if (k < 0.25) return vec3(0.82, 0.10, 0.07);
    if (k < 0.5) return vec3(0.97, 0.62, 0.16);
    if (k < 0.75) return vec3(0.50, 0.22, 0.09);
    return vec3(0.93, 0.38, 0.42);
  }
  if (float(dyes) < 1.5) {
    if (k < 0.25) return vec3(0.12, 0.28, 0.88);
    if (k < 0.5) return vec3(0.08, 0.62, 0.46);
    if (k < 0.75) return vec3(0.46, 0.22, 0.78);
    return vec3(0.88, 0.72, 0.22);
  }
  if (float(dyes) < 2.5) return 0.5 + 0.5 * cos(6.2831853 * (k + vec3(0.0, 0.33, 0.67)));
  if (float(dyes) < 3.5) {
    // the picture's own color at the blot, pushed toward a dye (saturated, never gray)
    float l = lum(own);
    vec3 s = clamp(l + (own - l) * 2.6, 0.0, 1.0);
    return mix(s, vec3(0.85, 0.3, 0.15), 0.15 * (1.0 - smoothstep(0.02, 0.15, length(own - l))));
  }
  return mix(dye.rgb, dye.rgb * vec3(0.8, 0.9, 1.1), k);
}

void main() {
  vec2 uv = isf_FragNormCoord;
  float D = drawing();

  // ── pass 0 : the latch (the drawing number for the step print, the brush)
  if (PASSINDEX == 0) {
    // left texel : the drawing number + the brush's wetness; right texel : where
    // the brush was, so a drag (or a hand bound to it) keeps the brush wet
    vec2 l0 = vec2(0.25, 0.5), l1 = vec2(0.75, 0.5);
    vec4 prev = IMG_NORM_PIXEL(latch, l0);
    vec4 was = IMG_NORM_PIXEL(latch, l1);
    // (an empty latch, the first frame : where the brush rests is not a stroke)
    bool moved = was.a > 0.5 && (abs(was.r - brushX) > 1.5 / 255.0 || abs(was.g - brushY) > 1.5 / 255.0);
    float brush = (dab || moved) ? 1.0 : max(prev.b - TIMEDELTA / 1.6, 0.0);
    gl_FragColor = uv.x < 0.5 ? vec4(mod(D, 64.0) / 63.0, floor(D / 64.0) / 63.0, brush, 1.0) : vec4(brushX, brushY, 0.0, 1.0);
    return;
  }
  // ── pass 1 : the step-printed picture, taken again when the drawing changes
  if (PASSINDEX == 1) {
    vec4 live = IMG_NORM_PIXEL(inputImage, uv);
    if (!stepPrint) { gl_FragColor = live; return; }
    vec2 lc = vec2(0.25, 0.5);
    vec4 l = IMG_NORM_PIXEL(latch, lc);
    float was = floor(l.r * 63.0 + 0.5) + 64.0 * floor(l.g * 63.0 + 0.5);
    vec4 kept = IMG_NORM_PIXEL(held, uv);
    gl_FragColor = (abs(was - D) > 0.5 || kept.a <= 0.0) ? live : kept;
    return;
  }

  // ── pass 2 : the painted frame
  vec4 dry = IMG_NORM_PIXEL(inputImage, uv);
  vec4 heldPx = IMG_NORM_PIXEL(held, uv);
  vec4 src = stepPrint ? heldPx : dry;
  float A = DOME_FILL > 0.0 ? 1.0 : RENDERSIZE.x / RENDERSIZE.y;
  vec2 p = vec2(uv.x * A, uv.y);
  float hand = seed * 97.0;

  // the sound : the loud moments add paint (log spectrum, the low half)
  float loud = 0.0;
  if (audio > 0.0) {
    vec2 a1 = vec2(0.08, 0.75); vec2 a2 = vec2(0.22, 0.75); vec2 a3 = vec2(0.45, 0.75);
    loud = max(max(IMG_NORM_PIXEL(audioTex, a1).r, IMG_NORM_PIXEL(audioTex, a2).r), IMG_NORM_PIXEL(audioTex, a3).r);
    loud = smoothstep(0.25, 0.9, loud) * audio;
  }
  // a rest on leader : now and then the film runs on leader for a while, eased in and out
  float rest = 0.0;
  if (rests > 0.0) {
    float tr = TIME / 7.0, k = floor(tr), f = fract(tr);
    float on = step(h11(mod(k, 997.0) * 1.37 + hand), rests * 0.6);
    rest = on * smoothstep(0.0, 0.18, f) * (1.0 - smoothstep(0.62, 0.85, f));
  }
  float cov = clamp(cover + loud * 0.35 + rest, 0.0, 1.0);

  // the picture under the paint (with the mirrored roll printed over it)
  vec3 pic = clamp(src.rgb, 0.0, 1.0);
  if (mirror > 0.0) {
    vec2 mu = vec2(1.0 - uv.x, uv.y);
    vec3 m = clamp((stepPrint ? IMG_NORM_PIXEL(held, mu) : IMG_NORM_PIXEL(inputImage, mu)).rgb, 0.0, 1.0);
    pic = mix(pic, 1.0 - (1.0 - pic) * (1.0 - m * 0.85), mirror);
  }
  if (closedEye > 0.0) {
    // the colored grain behind closed eyes, in the dark of the picture
    vec2 q = p * 2.2;
    float w = fbm3(q + vec2(TIME * 0.13, -TIME * 0.07) + fbm3(q * 1.3 - TIME * 0.05) * 1.5);
    vec3 pc = 0.5 + 0.5 * cos(6.2831853 * (w * 1.6 + TIME * 0.03 + vec3(0.0, 0.33, 0.67)));
    float gr = h21(floor(p * 540.0) + D * 7.0);
    pic = mix(pic, pc * (0.35 + 0.9 * gr) * 0.9, (1.0 - lum(pic)) * 0.85 * closedEye);
  }

  // the leader : clear (the light of the projector) or black, scraped
  float lead = smoothstep(0.55, 1.0, cov);
  vec3 base = float(leader) < 0.5
    ? mix(pic * mix(1.0, 0.6, cov), vec3(0.97, 0.95, 0.9), lead)
    : mix(pic * mix(1.0, 0.55, cov), vec3(0.03, 0.028, 0.026), lead);

  // the blots : each a pool of dye, its own place, size and dye, painted again
  // when its turn comes (CHANGE : the share repainted each drawing)
  vec3 tr = vec3(1.0);
  float cover01 = 0.0;
  float nb = 2.0 + blots * 7.0 + cov * 6.0 + loud * 3.0;
  float every = max(1.0, floor(1.0 / max(change, 0.05) + 0.5));
  for (int i = 0; i < 16; i++) {
    float fi = float(i);
    if (fi >= nb) break;
    float on = clamp(nb - fi, 0.0, 1.0);
    // its own drawing : with CHANGE < 1, a blot stays through EVERY drawings, staggered
    float dk = floor((D + floor(h11(fi * 7.13 + hand) * every)) / every);
    float s = fi * 13.7 + mod(dk, 2048.0) * 91.3 + hand;
    vec2 c = vec2((h11(s) * 1.3 - 0.15) * A, h11(s + 1.7) * 1.3 - 0.15);
    vec2 d = p - c;
    float r = (0.06 + 0.24 * h11(s + 2.9)) * (0.45 + size * 0.9) * (0.6 + cov * 0.7);
    float an = h11(s + 4.1) * 6.2831853;
    vec2 cs = vec2(cos(an), sin(an));
    d = vec2(dot(d, cs), dot(d, vec2(-cs.y, cs.x)));
    if (h11(s + 5.3) < smear) d.x *= 0.22 + 0.2 * h11(s + 8.1);
    // well outside it (the ragged edge reaches 0.55 r past the round) : no noise to pay for
    float k0 = length(d) / r;
    if (k0 > 1.75) continue;
    float k = k0 + (fbm3(p * 5.0 + s * 0.37) - 0.5) * 1.1;
    float inside = 1.0 - smoothstep(0.86, 1.0, k);
    float rim = exp(-pow((k - 0.93) * 8.0, 2.0));
    vec2 gp = mat2(0.8, -0.6, 0.6, 0.8) * p;
    // pigment grain about two pixels wide at any size, under a soft mottle
    float gran = 0.78 + 0.16 * vn(gp * RENDERSIZE.y / 2.2 + s) + 0.3 * vn(gp * 23.0 - s) - 0.12 * vn(p * 9.0 + s);
    float den = (inside * (0.35 + 0.5 * h11(s + 6.2)) + rim * rims * 0.75) * gran;
    vec2 cu = vec2(clamp(c.x / A, 0.0, 1.0), clamp(c.y, 0.0, 1.0));
    vec3 own = IMG_NORM_PIXEL(inputImage, cu).rgb;
    vec3 dc = dyeOf(h11(s + 7.7), own);
    float a = clamp(den * (0.35 + density * 0.75) * (0.55 + cov * 0.6), 0.0, 1.0) * on;
    tr *= mix(vec3(1.0), dc, a);
    cover01 = max(cover01, a);
  }
  // your own hand : a blot where you paint, fading over a second and a half
  vec2 lc2 = vec2(0.25, 0.5);
  float brush = IMG_NORM_PIXEL(latch, lc2).b;
  if (brush > 0.0) {
    vec2 bp = vec2(brushX * A, brushY);
    float k = length(p - bp) / (0.07 + size * 0.1) + (fbm3(p * 6.0 + D * 3.1) - 0.5) * 0.9;
    float a = clamp((1.0 - smoothstep(0.85, 1.0, k)) * 0.75 + exp(-pow((k - 0.93) * 8.0, 2.0)) * 0.6, 0.0, 1.0) * brush;
    tr *= mix(vec3(1.0), dyeOf(fract(D * 0.37), dry.rgb), a);
    cover01 = max(cover01, a);
  }
  // pressed leaves : their shadows printed through the film, veins and all
  if (pressed > 0.0) {
    for (int j = 0; j < 3; j++) {
      float s = float(j) * 31.7 + floor(D * 0.5 + float(j)) * 17.3 + hand;
      vec2 c = vec2(h11(s) * A, h11(s + 1.0));
      float an = h11(s + 2.0) * 6.2831853;
      vec2 cs = vec2(cos(an), sin(an));
      vec2 d = p - c;
      d = vec2(dot(d, cs), dot(d, vec2(-cs.y, cs.x))) / vec2(0.22, 0.09);
      float sh = 1.0 - smoothstep(0.9, 1.0, length(d) + (fbm3(d * 3.0 + s) - 0.5) * 0.3);
      float vein = (1.0 - smoothstep(0.0, 0.03, abs(d.y + 0.1 * sin(d.x * 3.0))))
                 + (1.0 - smoothstep(0.0, 0.02, abs(fract(d.x * 4.0 + abs(d.y) * 2.0) - 0.5) - 0.46));
      float a = sh * (0.55 + 0.45 * clamp(vein, 0.0, 1.0)) * pressed * (h11(s + 3.0) < 0.75 ? 1.0 : 0.0);
      tr *= mix(vec3(1.0), vec3(0.35, 0.3, 0.18) * (0.6 + 0.4 * fbm3(d * 8.0)), a);
      cover01 = max(cover01, a);
    }
  }
  // on black leader the paint is where the black was scraped off : light through dye
  if (float(leader) > 0.5) base = mix(base, vec3(0.95, 0.93, 0.88), clamp(cover01 * 1.4, 0.0, 1.0) * lead);
  vec3 col = base * tr;

  // dust : specks of light and dark, about two pixels of the 1080 frame
  if (dust > 0.0) {
    float dd = h21(floor(p * 540.0) + D * 3.1);
    if (dd > 1.0 - 0.0016 * dust) col = vec3(1.0);
    if (dd < 0.001 * dust) col *= 0.1;
  }
  // the drawing's own exposure : each painting a touch lighter or darker
  col *= 1.0 + (h11(D * 5.3 + hand) - 0.5) * 0.08;

  vec3 outc = mix(src.rgb, clamp(col, 0.0, 1.0), amount);
  // paint on clear film shows over the layers below : the dye and the leader make
  // the film opaque where they are
  float a = max(src.a, clamp(max(cover01 * 0.9, lead), 0.0, 1.0) * amount);
  gl_FragColor = vec4(outc, a);
}
