// third-party: Oklab
// The page's twin of shaders/isf/lib/oklab.glsl (okMix) : two sRGB colors blended
// in sRGB, OKLab or OKLCH, for the strips that draw a shader's ramp (the Vibe
// Palette's). Björn Ottosson's published method (2020), written from its equations;
// keep the two in step.

type RGB = [number, number, number]

const lin = (x: number): number => {
  const c = Math.max(0, x)
  return c < 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}
const enc = (x: number): number => {
  const c = Math.min(1, Math.max(0, x))
  return c < 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
}

export function okLab(c: RGB): RGB {
  const r = lin(c[0]), g = lin(c[1]), b = lin(c[2])
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ]
}

export function okRgb(lab: RGB): RGB {
  let l = lab[0] + 0.3963377774 * lab[1] + 0.2158037573 * lab[2]
  let m = lab[0] - 0.1055613458 * lab[1] - 0.0638541728 * lab[2]
  let s = lab[0] - 0.0894841775 * lab[1] - 1.291485548 * lab[2]
  l = l * l * l; m = m * m * m; s = s * s * s
  return [
    enc(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    enc(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    enc(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  ]
}

/** a → b at t; space 0 sRGB numbers, 1 OKLab, 2 OKLCH (the hue the short way). */
export function okMix(a: RGB, b: RGB, t: number, space: number): RGB {
  if (space < 0.5) return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  if (t <= 0) return a
  if (t >= 1) return b
  const la = okLab(a), lb = okLab(b)
  if (space < 1.5) return okRgb([la[0] + (lb[0] - la[0]) * t, la[1] + (lb[1] - la[1]) * t, la[2] + (lb[2] - la[2]) * t])
  const ca = Math.hypot(la[1], la[2]), cb = Math.hypot(lb[1], lb[2])
  let ha = Math.atan2(la[2], la[1] + 1e-9), hb = Math.atan2(lb[2], lb[1] + 1e-9)
  if (ca < 0.02) ha = hb
  if (cb < 0.02) hb = ha
  let dh = hb - ha
  dh -= 2 * Math.PI * Math.floor((dh + Math.PI) / (2 * Math.PI))
  const h = ha + dh * t, C = ca + (cb - ca) * t
  return okRgb([la[0] + (lb[0] - la[0]) * t, C * Math.cos(h), C * Math.sin(h)])
}
