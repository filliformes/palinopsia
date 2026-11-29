// ── Color ramps blended in OKLab / OKLCH ─────────────────────────────────
// third-party: Oklab
// Inserted by the registry at a shader's "// @oklab" line (Palette, Tritone,
// Colorize, Vibe Palette, Solid Color). GLSL ES 1.00 and 3.00 alike : math only.
//
// A ramp between two colors is usually a straight mix of their sRGB numbers : a
// blue to yellow passes through gray, a dark to bright one rushes through the
// darks. OKLab (Björn Ottosson's published method, 2020) is a space where equal
// steps look about equally different : blended there, the middle keeps its
// brightness and its color. OKLCH is the same space read as lightness, chroma
// and hue : the blend turns round the color wheel the short way, so a red to
// blue goes through purple at full strength instead of a muddy middle.
// Written here from the published equations (the two matrices and the cube root).

vec3 okLinear(vec3 c) {
  vec3 x = max(c, vec3(0.0));
  vec3 lo = x / 12.92;
  vec3 hi = pow((x + 0.055) / 1.055, vec3(2.4));
  return mix(lo, hi, step(vec3(0.04045), x));
}

vec3 okEncode(vec3 c) {
  vec3 x = clamp(c, 0.0, 1.0);
  vec3 lo = x * 12.92;
  vec3 hi = 1.055 * pow(x, vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), x));
}

float okCbrt(float x) { return x < 0.0 ? -pow(-x, 1.0 / 3.0) : pow(x, 1.0 / 3.0); }

// an sRGB color (as the shaders hold it) -> OKLab (L, a, b)
vec3 okLab(vec3 srgb) {
  vec3 c = okLinear(srgb);
  float l = okCbrt(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b);
  float m = okCbrt(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b);
  float s = okCbrt(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b);
  return vec3(
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s);
}

// OKLab -> linear sRGB (may fall outside the screen's colors)
vec3 okLinRgb(vec3 lab) {
  float l = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
  float m = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
  float s = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  return vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
}

bool okOut(vec3 c) { return any(lessThan(c, vec3(-0.0005))) || any(greaterThan(c, vec3(1.0005))); }

// OKLab -> sRGB. A blend between two screen colors can pass outside what the
// screen shows (a full blue to a full yellow round the wheel goes through a green
// no screen has) : clipping each channel then makes a hard seam in the ramp, so the
// color keeps its lightness and hue and gives up chroma until it fits (the gamut
// mapping CSS Color 4 recommends, by bisection).
vec3 okRgb(vec3 lab) {
  vec3 c = okLinRgb(lab);
  if (okOut(c)) {
    float lo = 0.0, hi = 1.0;
    for (int i = 0; i < 10; i++) {
      float mid = 0.5 * (lo + hi);
      if (okOut(okLinRgb(vec3(lab.x, lab.yz * mid)))) hi = mid; else lo = mid;
    }
    c = okLinRgb(vec3(lab.x, lab.yz * lo));
  }
  return okEncode(c);
}

// Two sRGB colors blended at t : space 0 = the sRGB numbers (as before), 1 =
// OKLab, 2 = OKLCH (the hue the short way round; a gray takes the other's hue,
// so a ramp out of black or white keeps one color all along).
vec3 okMix(vec3 a, vec3 b, float t, float space) {
  if (space < 0.5) return mix(a, b, t);
  // (the ends are the stops themselves, exactly : hard bands stay their colors)
  if (t <= 0.0) return a;
  if (t >= 1.0) return b;
  vec3 la = okLab(a);
  vec3 lb = okLab(b);
  if (space < 1.5) return okRgb(mix(la, lb, t));
  float ca = length(la.yz);
  float cb = length(lb.yz);
  float ha = atan(la.z, la.y + 1e-9);
  float hb = atan(lb.z, lb.y + 1e-9);
  if (ca < 0.02) ha = hb;
  if (cb < 0.02) hb = ha;
  float dh = hb - ha;
  dh -= 6.2831853 * floor((dh + 3.14159265) / 6.2831853);
  float h = ha + dh * t;
  float C = mix(ca, cb, t);
  return okRgb(vec3(mix(la.x, lb.x, t), C * cos(h), C * sin(h)));
}
