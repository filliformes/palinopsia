/*{
  "DESCRIPTION": "Thick Paint : paint laid thick on the film, a new painting on every drawing, then lit. Each drawing is a handful of strokes with a body, a ridge pushed up at the edge and the grooves of the brush (or the flat plane of a knife). LIGHT shines THROUGH it (a projector : thick paint goes dark and deep) or rakes OFF its surface (ridges and gloss), or both; drag on the preview to move the light. MELT dissolves one painting into the next, UNDER keeps the last one blurred beneath. PAINTS picks the colors, SWIRL winds them into a galaxy, STARS scatters white specks, GLYPHS draws outlined rings that wander and entwine. MAGNIFY looks at the paint under a microscope, FORMAT frames it as squeezed scope or as a large film rephotographed with its perforations. SOUND thickens the paint on loud moments.",
  "CREDIT": "Palinopsia",
  "ISFVSN": "2",
  "CATEGORIES": ["Generator", "Painterly"],
  "INPUTS": [
    { "NAME": "rate",      "TYPE": "float", "MIN": 1.0, "MAX": 24.0, "DEFAULT": 6.0, "LABEL": "drawings / s" },
    { "NAME": "melt",      "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.25, "LABEL": "melt" },
    { "NAME": "strokes",   "TYPE": "float", "MIN": 1.0, "MAX": 12.0, "DEFAULT": 7.0, "LABEL": "strokes" },
    { "NAME": "size",      "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "size" },
    { "NAME": "thickness", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "thickness" },
    { "NAME": "bristles",  "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "bristles" },
    { "NAME": "knife",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.2, "LABEL": "knife" },
    { "NAME": "mixing",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.35, "LABEL": "wet mixing" },
    { "NAME": "paints",    "TYPE": "long",  "VALUES": [0, 1, 2, 3, 4, 5], "LABELS": ["fire", "galaxy blue", "night", "earth", "every hue", "one color"], "DEFAULT": 0, "LABEL": "paints" },
    { "NAME": "color",     "TYPE": "color", "DEFAULT": [0.85, 0.3, 0.08, 1.0], "LABEL": "one color" },
    { "NAME": "swirl",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "swirl" },
    { "NAME": "stars",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "stars" },
    { "NAME": "glyphs",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "glyphs" },
    { "NAME": "light",     "TYPE": "long",  "VALUES": [0, 1, 2], "LABELS": ["through", "off the surface", "both"], "DEFAULT": 0, "LABEL": "light" },
    { "NAME": "lightX",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "light x" },
    { "NAME": "lightY",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.75, "LABEL": "light y" },
    { "NAME": "wander",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.2, "LABEL": "light wanders" },
    { "NAME": "gloss",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "gloss" },
    { "NAME": "under",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.35, "LABEL": "old one under" },
    { "NAME": "magnify",   "TYPE": "float", "MIN": 1.0, "MAX": 4.0, "DEFAULT": 1.0, "LABEL": "magnify" },
    { "NAME": "format",    "TYPE": "long",  "VALUES": [0, 1, 2], "LABELS": ["full frame", "scope, squeezed", "large film, rephotographed"], "DEFAULT": 0, "LABEL": "format" },
    { "NAME": "flicker",   "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "flicker" },
    { "NAME": "audio",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "sound" },
    { "NAME": "seed",      "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "hand" },
    { "NAME": "audioTex",  "TYPE": "image" }
  ],
  "PASSES": [
    { "TARGET": "latch", "PERSISTENT": true, "WIDTH": "1", "HEIGHT": "1" },
    { "TARGET": "cur", "PERSISTENT": true },
    { "TARGET": "prev", "PERSISTENT": true },
    { "TARGET": "soft", "WIDTH": "$WIDTH/4.0", "HEIGHT": "$HEIGHT/4.0" },
    { }
  ]
}*/

// Every pass reads the other passes' PREVIOUS frame (the runtime binds the read
// side of every buffer once, then flips them all) : so CUR, read here, is the
// painting as it stood a frame ago, and PREV the one before it.
//
// A drawing is painted ONCE, on the frame its number changes, into CUR (dye in
// rgb, the paint's height in alpha); PREV keeps the one before it. The lighting
// runs every frame from those two.

uniform float PH_rate;
uniform float DOME_FILL;

// third-party: Hash without Sine
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 h22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { return 0.5 * vn(p) + 0.25 * vn(p * 2.03 + 17.1) + 0.125 * vn(p * 4.09 + 31.7) + 0.0625 * vn(p * 8.1 + 5.3); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 hsv(float h, float s, float v) { vec3 k = clamp(abs(fract(h + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }

float drawing() { return mod(floor(PH_rate), 4096.0); }
float aspect() { return DOME_FILL > 0.0 ? 1.0 : RENDERSIZE.x / RENDERSIZE.y; }

vec3 paintOf(float k) {
  float P = float(paints);
  if (P < 0.5) return k < 0.3 ? vec3(0.78, 0.08, 0.04) : k < 0.55 ? vec3(0.96, 0.45, 0.06) : k < 0.8 ? vec3(0.98, 0.82, 0.25) : vec3(0.25, 0.05, 0.18);
  if (P < 1.5) return k < 0.4 ? vec3(0.06, 0.12, 0.55) : k < 0.7 ? vec3(0.15, 0.32, 0.85) : k < 0.9 ? vec3(0.42, 0.2, 0.7) : vec3(0.92, 0.95, 1.0);
  if (P < 2.5) return k < 0.3 ? vec3(0.45, 0.1, 0.55) : k < 0.6 ? vec3(0.85, 0.15, 0.45) : k < 0.85 ? vec3(0.08, 0.45, 0.5) : vec3(0.05, 0.03, 0.06);
  if (P < 3.5) return k < 0.3 ? vec3(0.42, 0.22, 0.1) : k < 0.55 ? vec3(0.72, 0.5, 0.22) : k < 0.8 ? vec3(0.25, 0.3, 0.12) : vec3(0.88, 0.82, 0.68);
  if (P < 4.5) return hsv(k, 0.75, 0.92);
  vec3 c = color.rgb;
  return clamp(c * (0.7 + 0.6 * k), 0.0, 1.0); // one color, thinned and thickened
}

// one drawing : dye in rgb, height (0..1.5 scaled to 0..1) in a
vec4 painting(vec2 uv, float D) {
  float A = aspect();
  float hand = seed * 97.0;
  vec2 p = vec2(uv.x * A, uv.y);
  if (magnify > 1.001) p = (p - vec2(A * 0.5, 0.5)) / magnify + vec2(A * 0.5, 0.5) + (h22(vec2(D * 0.13 + hand, 1.0)) - 0.5) * vec2(A, 1.0) * (1.0 - 1.0 / magnify);
  if (float(format) > 0.5 && float(format) < 1.5) p.x *= 0.5; // painted on a squeezed frame
  if (swirl > 0.0) {
    vec2 c = vec2(A * 0.5, 0.5) + (h22(vec2(D * 0.07 + hand, 2.0)) - 0.5) * 0.4;
    vec2 d = p - c; float r = length(d);
    p = c + rot(swirl * 2.2 / (r * 6.0 + 0.4)) * d;
  }
  float sz = 0.45 + size * 1.3;
  float h = 0.0; vec3 col = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    if (fi >= strokes) break;
    float s = fi * 13.1 + D * 7.7 + hand;
    vec2 c = vec2(h11(s) * A, h11(s + 1.0));
    float r = (0.06 + 0.2 * h11(s + 2.0)) * sz;
    float an = h11(s + 3.0) * 6.2832;
    vec2 d = rot(an) * (p - c);
    d.x *= (0.55 + 0.6 * h11(s + 4.0)) * mix(1.0, 0.45, knife); // a knife drags long planes
    float k = length(d) / r + (fbm(p * 4.0 + s) - 0.5) * mix(0.7, 0.35, knife);
    if (k > 1.6) continue;
    float body = smoothstep(1.0, mix(0.55, 0.9, knife), k) * (0.35 + 0.65 * h11(s + 5.0));
    // the knife leaves a tilted flat plane; the brush a rounded body
    body *= mix(1.0, 0.75 + 0.5 * clamp(d.x / r * 0.5 + 0.5, 0.0, 1.0), knife);
    float rim = exp(-pow((k - 0.92) * 7.0, 2.0)) * mix(0.5, 0.8, knife);
    // bristle grooves along the stroke : fine, each bristle its own depth, fading
    // in and out where the brush ran dry or pressed
    float gy = d.y / r * (40.0 + 50.0 * h11(s + 7.0));
    float gb = vn(vec2(gy, s)) * 0.6 + vn(vec2(gy * 2.7, s + 3.0)) * 0.4;
    float groove = 1.0 - 0.3 * gb * (0.4 + 0.6 * vn(vec2(d.x / r * 2.5, s + 5.0)));
    float t = (body + rim) * mix(1.0, groove, bristles * (1.0 - knife * 0.7));
    if (t > 0.02) {
      float w = smoothstep(0.0, 0.25, t);
      vec3 dye = paintOf(h11(s + 6.0));
      // wet into wet : the new stroke drags the paint under it into streaks
      float streak = vn(vec2(d.x / r * 2.0, d.y / r * 14.0) + s);
      dye = mix(dye, col, mixing * h * smoothstep(0.35, 0.8, streak) * 0.8);
      col = mix(col, dye, w);
      h = max(h, t) + t * 0.25;
    }
  }
  if (stars > 0.0) {
    float st = step(1.0 - 0.006 * stars, h21(floor(p * RENDERSIZE.y * 0.6) + D));
    h += st * 0.8; col = mix(col, vec3(0.95), st);
  }
  if (glyphs > 0.0) {
    // outlined rings, three of them, that wander and cross over the drawings
    for (int g = 0; g < 3; g++) {
      float fg = float(g);
      if (fg >= glyphs * 3.0) break;
      float s = fg * 5.3 + floor(D / 6.0) * 2.1 + hand;
      vec2 c = vec2(h11(s) * A, h11(s + 1.0)) + vec2(sin(D * 0.4 + s), cos(D * 0.33 + s)) * 0.06;
      float k = length((p - c) * vec2(1.0, 1.4 + 0.4 * sin(s))) + (vn(p * 5.0 + s) - 0.5) * 0.08;
      float ln = smoothstep(0.012, 0.0, abs(k - 0.16 - 0.05 * sin(D * 0.3 + s)));
      h = max(h, ln * 0.7); col = mix(col, g == 0 ? vec3(0.98, 0.9, 0.8) : paintOf(h11(s + 4.0)), ln);
    }
  }
  return vec4(col, clamp(h, 0.0, 1.5) / 1.5);
}

float level() {
  // the loudest of three spectrum taps (row 0.75 : the log spectrum)
  vec2 a = vec2(0.08, 0.75), b = vec2(0.3, 0.75), c = vec2(0.6, 0.75);
  return max(IMG_NORM_PIXEL(audioTex, a).r, max(IMG_NORM_PIXEL(audioTex, b).r, IMG_NORM_PIXEL(audioTex, c).r));
}

void main() {
  vec2 uv = isf_FragNormCoord.xy;
  float D = drawing();
  vec2 lc = vec2(0.5);
  vec4 l = IMG_NORM_PIXEL(latch, lc);
  float was = floor(l.r * 63.0 + 0.5) + 64.0 * floor(l.g * 63.0 + 0.5);
  bool fresh = l.a < 0.5;                     // the first frame : nothing painted yet
  bool changed = fresh || abs(was - mod(D, 4096.0)) > 0.5;

  if (PASSINDEX == 0) { gl_FragColor = vec4(mod(D, 64.0) / 63.0, floor(D / 64.0) / 63.0, 0.0, 1.0); return; }
  if (PASSINDEX == 1) { gl_FragColor = changed ? painting(uv, D) : IMG_NORM_PIXEL(cur, uv); return; }
  if (PASSINDEX == 2) {
    // the painting before : CUR as it stood (the outgoing one) on the change
    gl_FragColor = fresh ? painting(uv, D - 1.0) : (changed ? IMG_NORM_PIXEL(cur, uv) : IMG_NORM_PIXEL(prev, uv));
    return;
  }
  if (PASSINDEX == 3) {
    // the old one, blurred, a quarter size
    vec2 e = 2.5 / RENDERSIZE;
    vec4 b = vec4(0.0);
    for (int i = 0; i < 9; i++) {
      vec2 o = vec2(float(i - (i / 3) * 3) - 1.0, float(i / 3) - 1.0) * e;
      vec2 q = uv + o;
      b += IMG_NORM_PIXEL(prev, q);
    }
    gl_FragColor = b / 9.0;
    return;
  }

  // ── the light
  float A = DOME_FILL > 0.0 ? 1.0 : RENDERSIZE.x / RENDERSIZE.y;
  float F = float(format);
  vec2 fuv = uv; float inside = 1.0;
  if (F > 1.5) { vec2 bd = vec2(0.06, 0.15); fuv = (uv - bd) / (1.0 - 2.0 * bd); inside = step(0.0, fuv.x) * step(fuv.x, 1.0) * step(0.0, fuv.y) * step(fuv.y, 1.0); }
  else if (F > 0.5) { float m = max(0.0, (1.0 - A / 2.39) * 0.5); fuv.y = (uv.y - m) / (1.0 - 2.0 * m); inside = step(0.0, fuv.y) * step(fuv.y, 1.0); }

  // melt : one painting dissolves into the next over the drawing (on the change
  // frame CUR still holds the outgoing one, shown whole)
  float f = changed ? 1.0 : (melt <= 0.001 ? 1.0 : smoothstep(0.0, melt, fract(PH_rate)));
  vec2 e = vec2(1.0) / RENDERSIZE;
  vec2 q0 = fuv, qx1 = fuv + vec2(e.x, 0.0), qx0 = fuv - vec2(e.x, 0.0), qy1 = fuv + vec2(0.0, e.y), qy0 = fuv - vec2(0.0, e.y);
  vec4 c0 = mix(IMG_NORM_PIXEL(prev, q0), IMG_NORM_PIXEL(cur, q0), f);
  float hx = mix(IMG_NORM_PIXEL(prev, qx1).a - IMG_NORM_PIXEL(prev, qx0).a, IMG_NORM_PIXEL(cur, qx1).a - IMG_NORM_PIXEL(cur, qx0).a, f);
  float hy = mix(IMG_NORM_PIXEL(prev, qy1).a - IMG_NORM_PIXEL(prev, qy0).a, IMG_NORM_PIXEL(cur, qy1).a - IMG_NORM_PIXEL(cur, qy0).a, f);
  float h = c0.a;
  float lv = audio > 0.0 ? level() * audio : 0.0;
  float th = thickness * (1.0 + lv * 1.5);
  // slopes in frame heights, whatever the resolution
  vec3 N = normalize(vec3(-hx * th * 0.12 * RENDERSIZE.y, -hy * th * 0.12 * RENDERSIZE.y, 1.0));
  vec2 lp = vec2(lightX, lightY) + vec2(sin(TIME * 0.13), cos(TIME * 0.11)) * 0.3 * wander;
  vec3 L = normalize(vec3((lp - fuv) * vec2(A, 1.0), 0.55));
  float dif = max(dot(N, L), 0.0);
  float sp = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), mix(12.0, 60.0, gloss));
  float painted = smoothstep(0.005, 0.03, h);
  vec3 on = (c0.rgb * (0.12 + 0.95 * dif) + sp * vec3(1.0, 0.96, 0.9) * gloss * 1.3) * painted;
  // through : the paint is a filter, thick paint deep and dark, bare film clear
  vec3 thru = mix(vec3(0.94, 0.93, 0.9), pow(max(c0.rgb, vec3(0.001)), vec3(1.0 + h * th * 3.5)), painted);
  float lm = float(light);
  vec3 c = lm < 0.5 ? thru : lm < 1.5 ? on : thru * 0.55 + on * 0.75;
  // the old one under, blurred : it filters the light too, faint
  vec2 sq = fuv;
  vec4 old = IMG_NORM_PIXEL(soft, sq);
  vec3 oldF = pow(max(old.rgb, vec3(0.001)), vec3(1.0 + old.a * th * 4.0));
  float ow = under * smoothstep(0.005, 0.05, old.a) * (1.0 - painted * 0.6);
  c = lm > 0.5 && lm < 1.5 ? c + oldF * ow * 0.35 : c * mix(vec3(1.0), oldF, ow * 0.8);
  c *= 1.0 + lv * 0.25;
  c *= inside;
  if (F > 1.5) {
    // the large film's edges : dark base with the perforations lit through
    float band = step(uv.y, 0.15) + step(0.85, uv.y);
    vec2 g = vec2(fract(uv.x * A * 9.0) - 0.5, (uv.y < 0.5 ? uv.y - 0.075 : uv.y - 0.925) * 9.0);
    float hole = smoothstep(0.2, 0.17, max(abs(g.x), abs(g.y) * 0.8));
    c = mix(c, vec3(0.13, 0.1, 0.08) * (1.0 - hole) + vec3(0.95, 0.93, 0.88) * hole, band);
  }
  // each drawing its own exposure
  c *= 1.0 + (h11(D * 3.7 + seed * 11.0) - 0.5) * flicker * 0.3;
  vec2 w = uv - 0.5; c *= 1.0 - dot(w, w) * 0.3;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
