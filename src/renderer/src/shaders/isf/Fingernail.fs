/*{
  "DESCRIPTION": "Fingernail : marks gouged into the film's emulsion with a fingernail, softened first with spit. Each mark has a clear core where the emulsion came off, a little ridge where it piled up, and the gray smear the spit left around it; chips flake off at the edges. The marks gather round the HAND (drag on the preview to move it) and change with every drawing; KEEP lets them build up over many drawings, as if the same strip were worked again and again. EMULSION : black (marks of light), clear (dark marks on light) or color stock (scratched down through its colored layers). PRINTED once or twice : each drawing held for one or two frames. SOUND adds marks on its hits.",
  "CREDIT": "Palinopsia",
  "ISFVSN": "2",
  "CATEGORIES": ["Generator", "Painterly"],
  "INPUTS": [
    { "NAME": "rate",      "TYPE": "float", "MIN": 1.0, "MAX": 24.0, "DEFAULT": 12.0, "LABEL": "drawings / s" },
    { "NAME": "printed",   "TYPE": "long",  "VALUES": [0, 1, 2], "LABELS": ["once", "twice", "twice, then once"], "DEFAULT": 1, "LABEL": "printed" },
    { "NAME": "marks",     "TYPE": "float", "MIN": 1.0, "MAX": 24.0, "DEFAULT": 12.0, "LABEL": "marks" },
    { "NAME": "span",      "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.55, "LABEL": "length" },
    { "NAME": "width",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "nail" },
    { "NAME": "curve",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.45, "LABEL": "curve" },
    { "NAME": "spread",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.65, "LABEL": "spread" },
    { "NAME": "direction", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "one way" },
    { "NAME": "angle",     "TYPE": "float", "MIN": -3.1416, "MAX": 3.1416, "DEFAULT": 0.6, "LABEL": "angle" },
    { "NAME": "wet",       "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "spit" },
    { "NAME": "chips",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "chips" },
    { "NAME": "keep",      "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "keep" },
    { "NAME": "emulsion",  "TYPE": "long",  "VALUES": [0, 1, 2], "LABELS": ["black", "clear", "color stock"], "DEFAULT": 0, "LABEL": "emulsion" },
    { "NAME": "light",     "TYPE": "color", "DEFAULT": [0.9, 0.93, 0.97, 1.0], "LABEL": "light" },
    { "NAME": "grain",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.4, "LABEL": "grain" },
    { "NAME": "drift",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.35, "LABEL": "hand drifts" },
    { "NAME": "handX",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "hand x" },
    { "NAME": "handY",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "hand y" },
    { "NAME": "audio",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "sound" },
    { "NAME": "seed",      "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "hand" },
    { "NAME": "audioTex",  "TYPE": "image" }
  ],
  "PASSES": [
    { "TARGET": "latch", "PERSISTENT": true, "WIDTH": "1", "HEIGHT": "1" },
    { "TARGET": "worn", "PERSISTENT": true },
    { }
  ]
}*/

// Every pass reads every buffer's PREVIOUS frame (the runtime binds the read
// side of all of them once, then flips them all). WORN holds the marks (r : the
// clear core, g : the spit's gray, b : the ridge, a : how deep, for color
// stock); a new drawing is gouged into it on the frame its number changes, over
// what KEEP leaves of the last ones.

uniform float PH_rate;
uniform float DOME_FILL;

// third-party: Hash without Sine
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { return 0.5 * vn(p) + 0.25 * vn(p * 2.03 + 17.1) + 0.125 * vn(p * 4.09 + 31.7); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// the drawing number : printed twice holds each for two drawing steps; "twice,
// then once" alternates every four seconds of drawings
float drawing() {
  float P = float(printed);
  float n = floor(PH_rate);
  float twice = P < 0.5 ? 0.0 : P < 1.5 ? 1.0 : step(0.5, fract(n / (rate * 8.0)));
  return mod(twice > 0.5 ? floor(n / 2.0) * 2.0 : n, 4096.0);
}

float level() {
  vec2 a = vec2(0.05, 0.75), b = vec2(0.2, 0.75), c = vec2(0.5, 0.75);
  return max(IMG_NORM_PIXEL(audioTex, a).r, max(IMG_NORM_PIXEL(audioTex, b).r, IMG_NORM_PIXEL(audioTex, c).r));
}

// one drawing's marks : r clear, g gray, b ridge, a depth
vec4 gouge(vec2 uv, float D) {
  float A = DOME_FILL > 0.0 ? 1.0 : RENDERSIZE.x / RENDERSIZE.y;
  float hand = seed * 53.0;
  vec2 p = vec2(uv.x * A, uv.y);
  // where the hand is : yours, wandering a little on its own
  vec2 H = vec2(handX * A, handY) + vec2(vn(vec2(D * 0.07, hand)) - 0.5, vn(vec2(hand, D * 0.07 + 9.0)) - 0.5) * 0.5 * drift;
  float n = marks;
  if (audio > 0.0) n += floor(level() * audio * 12.0);
  float clr = 0.0, gray = 0.0, ridge = 0.0, depth = 0.0;
  float px = 1.0 / RENDERSIZE.y;
  for (int i = 0; i < 36; i++) {
    float fi = float(i);
    if (fi >= n) break;
    float s = D * 9.7 + fi * 3.3 + hand;
    vec2 c = H + (vec2(h11(s), h11(s + 1.0)) - 0.5) * vec2(0.55, 0.5) * (0.2 + 1.6 * spread) * (0.4 + h11(s + 8.0));
    float an = mix(h11(s + 2.0) * 3.1416 + (h11(s + 9.0) < 0.5 ? 0.0 : 0.8), angle + (h11(s + 2.0) - 0.5) * 0.5, direction);
    // three kinds of mark : a short hard jab, a long drag, an arc swept round
    float kind = h11(s + 11.0);
    float kl = kind < 0.3 ? 0.35 : kind < 0.7 ? 1.7 : 1.0;
    float kw = kind < 0.3 ? 1.6 : kind < 0.7 ? 0.6 : 1.0;
    float kc = kind < 0.3 ? 0.4 : kind < 0.7 ? 0.25 : 1.6;
    float len = (0.015 + 0.2 * span * (0.3 + h11(s + 3.0))) * kl;
    float w = max((0.2 + 1.6 * width) * (0.004 + 0.01 * h11(s + 4.0)) * kw, 1.2 * px);
    float k = (h11(s + 5.0) - 0.5) * 28.0 * curve * kc / max(kl, 0.5);
    vec2 q = rot(an) * (p - c);
    if (abs(q.x) > len * 1.3 + 0.02) continue;
    float y = q.y - k * q.x * q.x;
    if (abs(y) > w * (4.0 + 6.0 * wet) + 0.01) continue;
    float al = q.x / len;
    if (abs(al) > 1.3) continue;
    // the nail goes in hard and lifts off : a blunt start, a thinning tail
    float taper = smoothstep(1.0, 0.4, abs(al)) * (1.0 - 0.4 * step(0.0, al) * abs(al));
    float ww = w * taper;
    float stri = 0.75 + 0.25 * vn(vec2(q.x * 30.0, y / max(ww, 1e-4) * 3.0 + s));
    float m = smoothstep(ww, ww * 0.6, abs(y)) * stri;
    if (m > clr) depth = h11(s + 6.0);
    clr = max(clr, m);
    ridge = max(ridge, exp(-pow((abs(y) - ww * 1.25) / (ww * 0.35 + 1e-4), 2.0)) * taper);
    gray = max(gray, smoothstep(ww * 3.5 * wet + ww, ww, abs(y)) * taper * wet * (0.3 + 0.4 * fbm(q * 40.0 + s)));
  }
  // spit smeared with a thumb, a few soft clouds round the hand
  for (int j = 0; j < 3; j++) {
    float s = D * 4.1 + float(j) * 7.0 + hand;
    if (h11(s) > wet * 0.8) continue;
    vec2 c = H + (vec2(h11(s + 1.0), h11(s + 2.0)) - 0.5) * 0.6 * (0.3 + spread);
    float m = smoothstep(1.0, 0.5, length((p - c) / vec2(0.12, 0.07)) + (fbm(p * 7.0 + s) - 0.5) * 0.8);
    gray = max(gray, m * 0.22 * fbm(p * 25.0 + s));
  }
  // chips of emulsion flaking off where the marks are
  float chip = step(1.0 - 0.0045 * chips, h21(floor(p * RENDERSIZE.y * 0.35) + D)) * step(0.15, clr + gray * 2.0 + ridge);
  clr = max(clr, chip);
  return vec4(clr, gray, ridge, max(depth, chip * 0.9));
}

void main() {
  vec2 uv = isf_FragNormCoord.xy;
  float D = drawing();
  vec2 lc = vec2(0.5);
  vec4 l = IMG_NORM_PIXEL(latch, lc);
  float was = floor(l.r * 63.0 + 0.5) + 64.0 * floor(l.g * 63.0 + 0.5);
  bool fresh = l.a < 0.5;
  bool changed = fresh || abs(was - D) > 0.5;

  if (PASSINDEX == 0) { gl_FragColor = vec4(mod(D, 64.0) / 63.0, floor(D / 64.0) / 63.0, 0.0, 1.0); return; }
  if (PASSINDEX == 1) {
    vec4 old = IMG_NORM_PIXEL(worn, uv);
    if (!changed) { gl_FragColor = old; return; }
    vec4 g = gouge(uv, D);
    // the old marks stay as much as KEEP says (and the spit dries off them)
    // (never all of it : at the top the oldest marks still wear off over ~30
    // drawings, so the strip cannot fill up white)
    float kp = keep * 0.965;
    vec4 kept = fresh ? vec4(0.0) : old * vec4(kp, kp * 0.7, kp, 1.0);
    float a = g.r > kept.r ? g.a : kept.a;
    gl_FragColor = vec4(max(g.r, kept.r), max(g.g, kept.g), max(g.b, kept.b), a);
    return;
  }

  // ── the film, lit
  vec4 m = IMG_NORM_PIXEL(worn, uv);
  float clr = m.r, gray = m.g, ridge = m.b;
  vec2 fc = gl_FragCoord.xy;
  float gr = vn(fc * 0.5 + D * 13.0);
  float E = float(emulsion);
  vec3 lit = light.rgb * (0.9 + 0.1 * vn(fc * 0.7 + D * 7.0));
  vec3 c;
  if (E < 0.5) {
    // black emulsion : the marks are light
    vec3 base = vec3(0.012, 0.012, 0.014) + vec3(0.03) * gr * grain;
    c = base + gray * vec3(0.5, 0.52, 0.55);
    c = mix(c, lit, clamp(clr, 0.0, 1.0));
    c += ridge * (1.0 - clr) * 0.05;
  } else if (E < 1.5) {
    // clear film : the gouges scatter the light, so they print dark
    vec3 base = lit * (0.92 + 0.08 * gr * grain);
    c = base * (1.0 - gray * 0.45);
    c = mix(c, vec3(0.05, 0.045, 0.04), clamp(clr, 0.0, 1.0) * 0.92);
    c *= 1.0 - ridge * (1.0 - clr) * 0.3;
  } else {
    // color stock : a shallow mark goes through the top layer only, a deeper
    // one through two, the deepest to the clear base
    vec3 base = vec3(0.03, 0.015, 0.05) + vec3(0.03, 0.02, 0.04) * gr * grain;
    float d = m.a;
    vec3 layer = d < 0.35 ? vec3(0.95, 0.78, 0.15) : d < 0.7 ? vec3(0.15, 0.75, 0.85) : lit;
    c = base + gray * vec3(0.35, 0.22, 0.4);
    c = mix(c, layer, clamp(clr, 0.0, 1.0));
    c += ridge * (1.0 - clr) * vec3(0.05, 0.03, 0.06);
  }
  // each printing its own exposure, and the gate's soft falloff
  c *= 1.0 + (h11(D * 3.7 + seed * 5.0) - 0.5) * 0.1 * (0.4 + grain);
  vec2 w = uv - 0.5; c *= 1.0 - dot(w, w) * 0.3;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
