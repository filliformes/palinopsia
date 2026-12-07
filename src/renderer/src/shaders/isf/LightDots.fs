/*{
  "DESCRIPTION": "Light Dots : dots of light out of focus, swelling and shrinking, mostly toward the edges of a dark frame, each with the bright rim and the colored edge a lens gives a light it cannot focus. They come and go slowly, at 18 or 24 frames a second or smooth. COLORS : warm, cool, every hue, one color, white, or THE PICTURE'S LIGHTS (a SIDECHAIN layer : its highlights turn into the dots). APERTURE : round, five or six blades, or cat's eye (clipped toward the edges, as by the lens barrel). FOCUS pulls them from pin-points to wide discs; RINGS gives them the onion rings of some lenses; the picture can show dimly behind. SOUND : each dot swells on its own band.",
  "CREDIT": "Palinopsia",
  "ISFVSN": "2",
  "CATEGORIES": ["Generator", "Painterly"],
  "INPUTS": [
    { "NAME": "dots",      "TYPE": "float", "MIN": 0.05, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "dots" },
    { "NAME": "edge",      "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.75, "LABEL": "toward the edges" },
    { "NAME": "size",      "TYPE": "float", "MIN": 0.06, "MAX": 0.35, "DEFAULT": 0.16, "LABEL": "size" },
    { "NAME": "sizes",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "sizes vary" },
    { "NAME": "swell",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.75, "LABEL": "swell, shrink" },
    { "NAME": "life",      "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "come and go" },
    { "NAME": "drift",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.15, "LABEL": "drift" },
    { "NAME": "speed",     "TYPE": "float", "MIN": 0.0, "MAX": 3.0, "DEFAULT": 1.0, "LABEL": "speed" },
    { "NAME": "frames",    "TYPE": "long",  "VALUES": [0, 1, 2], "LABELS": ["18 a second", "24 a second", "smooth"], "DEFAULT": 1, "LABEL": "frames" },
    { "NAME": "aperture",  "TYPE": "long",  "VALUES": [0, 1, 2, 3], "LABELS": ["round", "six blades", "five blades", "cat's eye"], "DEFAULT": 0, "LABEL": "aperture" },
    { "NAME": "focus",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "out of focus" },
    { "NAME": "rim",       "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.6, "LABEL": "bright rim" },
    { "NAME": "fringe",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.5, "LABEL": "colored edge" },
    { "NAME": "rings",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.15, "LABEL": "onion rings" },
    { "NAME": "glow",      "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.3, "LABEL": "glow" },
    { "NAME": "colors",    "TYPE": "long",  "VALUES": [0, 1, 2, 3, 4, 5], "LABELS": ["warm", "cool", "every hue", "one color", "white", "the picture's lights"], "DEFAULT": 0, "LABEL": "colors" },
    { "NAME": "tint",      "TYPE": "color", "DEFAULT": [1.0, 0.62, 0.25, 1.0], "LABEL": "one color" },
    { "NAME": "brightness","TYPE": "float", "MIN": 0.0, "MAX": 2.0, "DEFAULT": 1.0, "LABEL": "brightness" },
    { "NAME": "behind",    "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "picture behind" },
    { "NAME": "audio",     "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "sound swells" },
    { "NAME": "seed",      "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "seed" },
    { "NAME": "sideTex",   "TYPE": "image" },
    { "NAME": "audioTex",  "TYPE": "image" }
  ],
  "PASSES": [
    { "TARGET": "pic", "WIDTH": "$WIDTH/8.0", "HEIGHT": "$HEIGHT/8.0" },
    { }
  ]
}*/

// Written for Palinopsia. Two passes : PIC, the sidechain layer shrunk to an
// eighth and blurred (where each dot reads its color in THE PICTURE'S LIGHTS),
// then the dots, found by a 5×5 search of cells around each pixel : every cell
// may hold one dot, more often toward the frame's edges. A dot is a disc (or a
// polygon, or a cat's eye) drawn three times at slightly different radii, one
// per color channel, which is the colored edge an unfocused lens gives, plus a
// bright rim just inside it. All of it summed, then rolled off so overlaps
// bloom instead of clipping.

uniform float DOME_FILL;
uniform float PH_speed;

// third-party: Hash without Sine
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 h22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 hsv(float h, float s, float v) { vec3 k = clamp(abs(fract(h + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }

// distance to the dot's edge, in the aperture's shape (1 at the edge for r = 1)
float apDist(vec2 d, float r, vec2 toC, float turn) {
  int ap = int(aperture);
  if (ap == 1 || ap == 2) {
    float n = ap == 1 ? 6.0 : 5.0;
    float k = 6.2831853 / n;
    float a = atan(d.y, d.x) + turn;
    // (the corners on the radius, the flat sides a little inside it)
    return length(d) * cos(mod(a, k) - k * 0.5) / cos(3.1415927 / n);
  }
  if (ap == 3) {
    // cat's eye : the disc cut by the lens barrel, a second circle pushed away
    // from the frame's middle, more the farther out the dot is
    return max(length(d), length(d + toC * r));
  }
  return length(d);
}

void main() {
  vec2 uv = isf_FragNormCoord;
  if (PASSINDEX == 0) {
    // the picture, shrunk and blurred (each texel the mean of a 3×3 around it)
    vec2 px = 8.0 / RENDERSIZE;
    vec3 s = vec3(0.0); float a = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 q = uv + vec2(float(i), float(j)) * px * 1.5;
      vec4 t = IMG_NORM_PIXEL(sideTex, q);
      s += t.rgb; a += t.a;
    }
    gl_FragColor = vec4(s / 9.0, a / 9.0);
    return;
  }
  float A = DOME_FILL > 0.0 ? 1.0 : RENDERSIZE.x / RENDERSIZE.y;
  vec2 p = vec2(uv.x * A, uv.y);
  // the clock : stepped to 18 or 24 frames a second, or smooth
  float fps = float(frames) < 0.5 ? 18.0 : 24.0;
  float T = float(frames) > 1.5 ? PH_speed : floor(PH_speed * fps) / fps;
  T += seed * 300.0;
  vec4 back = IMG_NORM_PIXEL(sideTex, uv);
  vec3 c = back.rgb * behind * 0.8;
  int cm = int(colors);
  // a picture to read ? (an unfed sidechain is a transparent texel)
  vec2 mid = vec2(0.5);
  bool hasPic = IMG_NORM_PIXEL(pic, mid).a > 0.01;
  float cs = size;
  vec2 id0 = floor(p / cs);
  float fr = fringe * 0.06;
  float rs = mix(0.07, 1.0, focus);            // in focus : pin-points
  float gain = mix(3.5, 1.0, focus);           // ... and brighter for it
  vec3 acc = vec3(0.0);
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 id = id0 + vec2(float(i), float(j));
    vec2 h = h22(id + 3.1 + seed * 17.0);
    float hz = h21(id * 1.37 + 7.0 + seed * 5.0);
    vec2 ctr = (id + 0.2 + 0.6 * h) * cs;
    ctr += vec2(sin(T * 0.07 * (0.5 + h.x) + h.y * 6.28), cos(T * 0.06 * (0.5 + h.y) + h.x * 6.28)) * cs * 0.3 * drift;
    vec2 cuv = vec2(ctr.x / A, ctr.y);
    float ew = smoothstep(0.18, 0.62, length((cuv - 0.5) * vec2(1.0, 1.15)));
    if (hz > dots * mix(1.0, ew * 1.6, edge)) continue;
    float sz = mix(0.8, 0.35 + 0.9 * h.y, sizes);
    float r = cs * sz * mix(1.0, max(0.05, 0.55 + 0.55 * sin(T * (0.25 + 0.6 * h.x) + h.y * 6.2832)), swell);
    // its own band of the sound swells it
    float band = 0.0;
    if (audio > 0.001) {
      vec2 at = vec2(0.04 + 0.7 * h.x, 0.75);
      band = IMG_NORM_PIXEL(audioTex, at).r;
      r *= 1.0 + audio * band * 0.8;
    }
    r = min(r * rs, cs * 1.9);
    float lf = smoothstep(-0.3, 0.5, sin(T * 0.13 * (0.5 + h.x) + hz * 30.0));
    float lv = mix(1.0, lf, life);
    vec3 col;
    if (cm == 0) col = mix(vec3(1.0, 0.55, 0.15), vec3(1.0, 0.3, 0.4), h.x) * (h.y > 0.85 ? vec3(0.3, 0.9, 1.2) : vec3(1.0));
    else if (cm == 1) col = mix(vec3(0.25, 0.55, 1.0), vec3(0.3, 0.95, 0.85), h.x) * (h.y > 0.85 ? vec3(1.2, 0.6, 1.1) : vec3(1.0));
    else if (cm == 2) col = hsv(h.x + hz * 0.3, 0.7, 1.0);
    else if (cm == 3) col = tint.rgb * (0.8 + 0.4 * h.y);
    else if (cm == 4) col = vec3(1.0, 0.98, 0.95);
    else {
      vec2 q = clamp(cuv, 0.0, 1.0);
      vec3 pc = IMG_NORM_PIXEL(pic, q).rgb;
      if (hasPic) {
        col = pc * 2.2 + 0.03;
        lv *= smoothstep(0.12, 0.45, lum(pc));
      } else col = mix(vec3(1.0, 0.55, 0.15), vec3(1.0, 0.3, 0.4), h.x);
    }
    vec2 d = p - ctr;
    vec2 toC = length(cuv - 0.5) > 1e-4 ? normalize(cuv - 0.5) * smoothstep(0.1, 0.6, length(cuv - 0.5)) * 0.9 : vec2(0.0);
    float dd = apDist(d, r, toC, 0.3); // (one lens : every dot shares the blades' turn)
    float sf = r * 0.07 + 1.5 / RENDERSIZE.y;
    vec3 dc = vec3(
      smoothstep(r * (1.0 + fr) + sf, r * (1.0 + fr) - sf, dd),
      smoothstep(r + sf, r - sf, dd),
      smoothstep(r * (1.0 - fr) + sf, r * (1.0 - fr) - sf, dd));
    float rimL = exp(-pow((dd - r * 0.92) / (r * 0.07 + 1e-4), 2.0));
    // inside : a faint unevenness, and the onion rings of an aspheric lens
    float inside = 0.75 + 0.15 * vn(d / max(r, 1e-4) * 3.0 + id);
    inside *= 1.0 - rings * 0.45 * (0.5 + 0.5 * cos(dd / max(r, 1e-4) * 22.0));
    acc += col * (dc * inside + rimL * rim * 1.15 * dc.g + exp(-dd / max(r, 1e-4) * 2.5) * 0.4 * glow) * lv * (0.7 + 0.6 * hz) * gain * (1.0 + band * audio);
  }
  c += acc * 1.8 * brightness;
  c = 1.0 - exp(-c * 1.4);
  vec2 w = uv - 0.5;
  c *= 1.0 - dot(w, w) * 0.3;
  gl_FragColor = vec4(c, 1.0);
}
