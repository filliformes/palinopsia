/*{
  "DESCRIPTION": "Palette : re-color by mapping luminance through a 2–5 stop gradient, with band/blend morph and ordered-dither breakup. The complex-coloring tool: build duotones, tritones, and full matte palettes; MIX returns some of the source color. Cycle rate slides the picture along the ramp and back (classic color cycling).",
  "CREDIT": "Palinopsia",
  "ISFVSN": "2",
  "CATEGORIES": ["FX", "Color"],
  "INPUTS": [
    { "NAME": "inputImage", "TYPE": "image" },
    { "NAME": "stops",  "TYPE": "float", "MIN": 2.0, "MAX": 5.0, "DEFAULT": 3.0, "LABEL": "color stops" },
    { "NAME": "blend",  "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 1.0, "LABEL": "bands↔smooth" },
    { "NAME": "dither", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "dither breakup" },
    { "NAME": "mixSrc", "TYPE": "float", "MIN": 0.0, "MAX": 1.0, "DEFAULT": 0.0, "LABEL": "source mix" },
    { "NAME": "colorA", "TYPE": "color", "DEFAULT": [0.02, 0.02, 0.03, 1.0], "LABEL": "stop 1" },
    { "NAME": "colorB", "TYPE": "color", "DEFAULT": [0.35, 0.12, 0.45, 1.0], "LABEL": "stop 2" },
    { "NAME": "colorC", "TYPE": "color", "DEFAULT": [0.16, 0.82, 0.74, 1.0], "LABEL": "stop 3" },
    { "NAME": "colorD", "TYPE": "color", "DEFAULT": [0.92, 0.85, 0.72, 1.0], "LABEL": "stop 4" },
    { "NAME": "colorE", "TYPE": "color", "DEFAULT": [1.0, 1.0, 1.0, 1.0], "LABEL": "stop 5" },
    { "NAME": "cycle",  "TYPE": "float", "MIN": 0.0, "MAX": 0.5, "DEFAULT": 0.0, "LABEL": "cycle rate" },
    { "NAME": "rampSpace", "TYPE": "long", "VALUES": [0, 1, 2], "LABELS": ["sRGB", "OKLab", "OKLCH"], "DEFAULT": 0, "LABEL": "blend in", "COMPACT": true }
  ],
  "PASSES": [
    { "TARGET": "cycleLatch", "PERSISTENT": true, "WIDTH": "1", "HEIGHT": "1" },
    { }
  ]
}*/

// ∫ cycle dt on the layer clock (engine/phases.ts) : turning `cycle` changes
// the speed of the color cycling from here on, never jumps the colors.
uniform float PH_cycle;

float bayer4(vec2 p) {
  vec2 q = floor(mod(p, 4.0));
  float i = q.x + q.y * 4.0;
  float v = 0.0;
  if (i < 0.5) v = 0.0;  else if (i < 1.5) v = 8.0;  else if (i < 2.5) v = 2.0;  else if (i < 3.5) v = 10.0;
  else if (i < 4.5) v = 12.0; else if (i < 5.5) v = 4.0;  else if (i < 6.5) v = 14.0; else if (i < 7.5) v = 6.0;
  else if (i < 8.5) v = 3.0;  else if (i < 9.5) v = 11.0; else if (i < 10.5) v = 1.0; else if (i < 11.5) v = 9.0;
  else if (i < 12.5) v = 15.0; else if (i < 13.5) v = 7.0; else if (i < 14.5) v = 13.0; else v = 5.0;
  return (v + 0.5) / 16.0;
}

// @oklab

vec3 stopColor(float idx) {
  if (idx < 0.5) return colorA.rgb;
  if (idx < 1.5) return colorB.rgb;
  if (idx < 2.5) return colorC.rgb;
  if (idx < 3.5) return colorD.rgb;
  return colorE.rgb;
}

void main() {
  // The engine starts every phase at a random offset, which would shift the
  // colors by a random amount even at cycle 0. Pass 0 latches the phase this
  // instance started at (16 bits over two 8-bit channels) and the cycle is
  // counted from there : cycle 0 is exactly the plain map, and PANIC (which
  // empties the latch) brings the ramp home. One ping-pong period = 2 units.
  float ph = fract(PH_cycle * 0.5);
  vec2 lc = vec2(0.5);
  vec4 st = IMG_NORM_PIXEL(cycleLatch, lc);
  if (PASSINDEX == 0) {
    if (st.a > 0.5) { gl_FragColor = st; return; }
    gl_FragColor = vec4(floor(ph * 255.0) / 255.0, fract(ph * 255.0), 0.0, 1.0);
    return;
  }
  float cyc = st.a > 0.5 ? fract(ph - (st.x + st.y / 255.0)) * 2.0 : 0.0;

  vec2 uv = isf_FragNormCoord;
  vec4 src = IMG_NORM_PIXEL(inputImage, uv);
  float l = clamp(dot(src.rgb, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);

  // Ordered-dither breakup of the luminance before it hits the palette :
  // the classic way to keep few stops from banding flatly. The 4×4 cell grows
  // with the output (1 px at 1080p, 2 px at 4K) so the texture looks the same
  // on every screen and does not moiré under the dome warp.
  float n = floor(stops + 0.5);
  float dpx = max(1.0, floor(RENDERSIZE.y / 1080.0 + 0.5));
  vec2 dcell = floor(gl_FragCoord.xy / dpx);
  l += (bayer4(dcell) - 0.5) * dither / max(n - 1.0, 1.0);
  l = clamp(l, 0.0, 1.0);

  // Color cycling : the luminance slides along the ramp and reflects at the
  // ends (a ping-pong, so there is no hard wrap). Identity at cyc = 0.
  l = 1.0 - abs(fract((l + cyc) * 0.5) * 2.0 - 1.0);

  // Position within the gradient. i stops at the second-to-last stop and f
  // runs to 1 there, so pure white reaches the LAST color (fract(t) reset to 0
  // at l = 1 and painted white with the second-to-last).
  float t = l * (n - 1.0);
  float i = floor(min(t, n - 1.001));
  float f = t - i;
  // blend 0 → hard bands (posterized palette) · 1 → smooth gradient map.
  float k = mix(step(0.5, f), f, blend);
  // (BLEND IN : the sRGB numbers as always, or OKLab / OKLCH : lib/oklab.glsl)
  vec3 mapped = okMix(stopColor(i), stopColor(i + 1.0), k, float(rampSpace));

  gl_FragColor = vec4(mix(mapped, src.rgb, mixSrc), src.a);
}
