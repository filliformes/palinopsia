// Scene transitions, the shaped handovers (shared/transition.ts) : one fragment
// pass that takes the screen from the KEPT frame (the Compositor's snapshot of
// what was showing) to the NEW live picture, `k` 0 -> 1 over the Morph time.
// Every edge is soft and roughened by noise (a clean TV wipe fights the look).
//
// Under full-dome fill (DOME_FILL > 0) the pass works on the dome's disc
// (lib/dome.glsl : Fong's square <-> disc, the dome stage's own map) : the
// zenith is the middle, a wipe opens round it, a slide turns round it, pieces
// fall outward down the walls, scan lines and blinds are rings. Flat, it works
// in height units about the frame's center, so circles stay round at any aspect.
//
// Cost : one full-size pass while a handover runs (12 piece lookups a pixel for
// crumble, the heaviest), nothing otherwise.

import type { Transition } from '@shared/transition'
import DOME_GLSL from '../shaders/isf/lib/dome.glsl?raw'

const VS = `#version 300 es
in vec2 p; out vec2 uv;
void main(){ uv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }`

const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D uOld;  // the kept frame
uniform sampler2D uNew;  // the new picture, live
uniform float uK;        // 0..1, linear in time
uniform int uKind;       // 1 wipe 2 iris 3 slide 4 zoom 5 turn 6 crumble 7 scan 8 pattern
uniform int uPattern;    // 0 grain 1 dots 2 cells 3 blinds
uniform float uAngle;    // radians : the way it travels
uniform float uSoft;
uniform float uRough;
uniform float uInward;
uniform float uAspect;
uniform float uPx;       // one pixel in height units
uniform float uSeed;     // a new draw at every handover (0..64)
${DOME_GLSL}

const float PI = 3.14159265;
const float TAU = 6.2831853;

// third-party: Hash without Sine
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.3); a *= 0.5; }
  return s / 0.9375;
}

bool DOME;
float R;   // the farthest point from the middle (flat : a corner; dome : the rim)

// A position (height units about the center, or a disc point) -> frame uv
vec2 toUV(vec2 q) { return DOME ? domeFrame(q) : q / vec2(uAspect, 1.0) + 0.5; }
// Inside the frame, softly (1 in, 0 out) : a moved picture's edge
float insideQ(vec2 q) {
  if (DOME) return 1.0 - smoothstep(1.0 - 2.0 * uPx, 1.0, length(q));
  vec2 d = vec2(0.5 * uAspect, 0.5) - abs(q);
  return smoothstep(0.0, uPx, min(d.x, d.y));
}
// ... over a band f wide (height units; disc units on the dome) : a picture
// arriving from afar keeps a soft edge, never a hard box
float insideSoft(vec2 q, float f) {
  if (DOME) return 1.0 - smoothstep(1.0 - f, 1.0, length(q));
  vec2 d = vec2(0.5 * uAspect, 0.5) - abs(q);
  return smoothstep(0.0, f, min(d.x, d.y));
}
// The scale a frame turned by a needs to still cover the whole frame (flat)
float coverScale(float a) {
  return abs(cos(a)) + max(uAspect, 1.0 / uAspect) * abs(sin(a));
}
vec4 oldAt(vec2 q) { return texture(uOld, clamp(toUV(q), 0.0, 1.0)); }
vec4 newAt(vec2 q) { return texture(uNew, clamp(toUV(q), 0.0, 1.0)); }

// The pixel flips to the new picture when the eased progress passes f (0..1),
// over a band 2w wide : 0 everywhere at k 0, 1 everywhere at k 1.
float flip(float f, float kk, float w) {
  f = clamp(f, 0.0, 1.0);
  return smoothstep(f - w, f + w, kk * (1.0 + 2.0 * w) - w);
}

// The torn part of an edge, around 0 (scaled by rough)
float tear(vec2 q) {
  return uRough * (0.2 * (fbm(q * 3.0 + uSeed) - 0.5) + 0.07 * (vnoise(q * 21.0 + uSeed * 1.7) - 0.5));
}

// 0 at the side a travel starts from, 1 at the side it goes to (flat)
float along01(vec2 q, vec2 dir) {
  float e = 0.5 * (abs(dir.x) * uAspect + abs(dir.y));
  return (dot(q, dir) / e + 1.0) * 0.5;
}

// On the dome, the azimuth a sweep starts from : the far side of the travel
// (a flat "down" wipe starts at the back and opens toward the front).
float startAz(vec2 dir) { return atan(-dir.x, dir.y); }
float azOf(vec2 q) { return atan(q.x, -q.y); }
float wrapPi(float a) { return a - TAU * floor((a + PI) / TAU); }

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// ── Crumble ─────────────────────────────────────────────────────────────────
// The kept frame is cut in brick-laid pieces whose edges are torn (each shared
// edge displaced by noise read from the edge itself, so two neighbours always
// agree : no crack before a piece moves). Pieces go in turn, from the side the
// fall goes to, and fall, drift, turn, shrink and fade; behind them, the new
// picture. A pixel looks up the pieces that can reach it : its own, and those
// up to three rows upstream, one column either side.
const float CS = 0.11;           // a piece, in height units (disc units on the dome)
const float FALL = 0.33;         // the farthest a piece falls before it is gone

struct Piece { float pp; float ang; vec2 drift; float rnd; };

Piece pieceAt(vec2 id, float order, float kk) {
  Piece P;
  P.rnd = hash12(id + uSeed * 3.1);
  float t0 = (0.72 * order + 0.28 * P.rnd) * 0.66;
  P.pp = clamp((kk - t0) / 0.34, 0.0, 1.0);
  float r2 = hash12(id * 1.37 + 11.0 + uSeed);
  P.ang = (r2 - 0.5) * 1.1 * P.pp;
  P.drift = vec2((P.rnd - 0.5) * 0.12 * P.pp, FALL * P.pp * P.pp);
  return P;
}

// Edge displacement for a boundary at coordinate b, read at position s along it
float edgeN(float s, float b) {
  return uRough * CS * 0.28 * (vnoise(vec2(s * 23.0, b * 41.0) + uSeed) - 0.5) * 2.0;
}

// FLAT : u across the fall, v along it (v grows the way pieces fall)
vec4 crumbleFlat(vec2 q, vec2 g, float kk, out float coveredOld) {
  vec2 pr = vec2(-g.y, g.x);
  vec2 X = vec2(dot(q, pr), dot(q, g));
  float e = 0.5 * (abs(g.x) * uAspect + abs(g.y));
  float aa = uPx * 1.2 + uSoft * CS * 0.08;
  vec4 col = newAt(q);
  coveredOld = 0.0;
  // The pixel's own piece, still in place : the kept frame exactly (no seam)
  float j0 = floor(X.y / CS);
  for (int pass = 0; pass < 2; pass++) {
    for (int dj = -3; dj <= 1; dj++) {
      // still pieces : this row and the two beside it (a torn edge can cross
      // into them); falling ones : up to three rows upstream
      if (pass == 0 ? dj < -1 : dj > 0) continue;
      float j = j0 + float(dj);
      float o = 0.5 * mod(j, 2.0);
      for (int di = -1; di <= 1; di++) {
        float i = floor(X.x / CS + o) + float(di);
        vec2 id = vec2(i, j);
        vec2 lo = vec2((i - o) * CS, j * CS);
        vec2 hi = lo + CS;
        vec2 cen = (lo + hi) * 0.5;
        float order = 1.0 - (cen.y / e + 1.0) * 0.5; // the far side first
        Piece P = pieceAt(id, order, kk);
        bool moving = P.pp > 0.0;
        if ((pass == 0) == moving) continue; // still pieces first, then the falling ones over them
        vec2 Po = X - P.drift - cen;
        Po = rot(-P.ang) * Po / (1.0 - 0.22 * P.pp) + cen;
        float l = lo.x + edgeN(Po.y, lo.x), r = hi.x + edgeN(Po.y, hi.x);
        float b = lo.y + edgeN(Po.x, lo.y), t = hi.y + edgeN(Po.x, hi.y);
        float ed = min(min(Po.x - l, r - Po.x), min(Po.y - b, t - Po.y));
        vec2 qo = Po.x * pr + Po.y * g;
        if (!moving) {
          if (ed >= 0.0) { col = oldAt(qo); coveredOld = 1.0; }
          continue;
        }
        float cov = smoothstep(-aa, aa, ed) * (1.0 - smoothstep(0.55, 1.0, P.pp)) * insideQ(qo);
        if (cov <= 0.0) continue;
        float shade = (1.0 - 0.3 * P.pp) * mix(1.0, 0.72 + 0.28 * smoothstep(0.0, CS * 0.18, ed), P.pp);
        vec4 c = oldAt(qo);
        col = mix(col, vec4(c.rgb * shade, c.a), cov);
        coveredOld = max(coveredOld, cov);
      }
    }
  }
  return col;
}

// DOME : rings round the zenith (the fall runs outward), each ring cut in
// sectors about a piece wide; the same law in (angle, radius).
vec4 crumbleDome(vec2 q, float kk, out float coveredOld) {
  float r = length(q);
  float az = azOf(q);
  float aa = uPx * 2.4 + uSoft * CS * 0.08;
  vec4 col = newAt(q);
  coveredOld = 0.0;
  float j0 = floor(r / CS);
  for (int pass = 0; pass < 2; pass++) {
    for (int dj = -3; dj <= 1; dj++) {
      // still pieces : this row and the two beside it (a torn edge can cross
      // into them); falling ones : up to three rows upstream
      if (pass == 0 ? dj < -1 : dj > 0) continue;
      float j = j0 + float(dj);
      if (j < 0.0) continue;
      float nS = max(3.0, floor(TAU * (j + 0.5)));
      float sw = TAU / nS;
      float o = hash12(vec2(j, 7.0 + uSeed));
      for (int di = -1; di <= 1; di++) {
        float s = floor(az / sw - o) + float(di);
        vec2 id = vec2(mod(s, nS), j);
        float a0 = (s + o) * sw, a1 = a0 + sw;
        float r0 = j * CS, r1 = r0 + CS;
        float order = 1.0 - clamp((r0 + 0.5 * CS) / 1.0, 0.0, 1.0); // the rim first
        Piece P = pieceAt(id, order, kk);
        bool moving = P.pp > 0.0;
        if ((pass == 0) == moving) continue;
        float rr = max(r - P.drift.y, 0.0);
        float ao = az - P.drift.x / max(rr, 0.05) - P.ang * 0.25;
        // the angle back into this sector's own turn
        float ac = (a0 + a1) * 0.5;
        ao = ac + wrapPi(ao - ac);
        vec2 ring = vec2(cos(ao), sin(ao)) * 3.0;
        float lA = a0 * rr + edgeN(rr, mod(a0, TAU)), rA = a1 * rr + edgeN(rr, mod(a1, TAU));
        float bR = r0 + edgeN(ring.x + ring.y * 0.37, r0), tR = r1 + edgeN(ring.x + ring.y * 0.37, r1);
        float ed = min(min(ao * rr - lA, rA - ao * rr), min(rr - bR, tR - rr));
        if (j == 0.0) ed = min(min(ao * rr - lA, rA - ao * rr), tR - rr); // the middle piece reaches the zenith
        vec2 qo = rr * vec2(sin(ao), -cos(ao));
        if (!moving) {
          if (ed >= 0.0) { col = oldAt(qo); coveredOld = 1.0; }
          continue;
        }
        float cov = smoothstep(-aa, aa, ed) * (1.0 - smoothstep(0.55, 1.0, P.pp)) * insideQ(qo);
        if (cov <= 0.0) continue;
        float shade = (1.0 - 0.3 * P.pp) * mix(1.0, 0.72 + 0.28 * smoothstep(0.0, CS * 0.18, ed), P.pp);
        vec4 c = oldAt(qo);
        col = mix(col, vec4(c.rgb * shade, c.a), cov);
        coveredOld = max(coveredOld, cov);
      }
    }
  }
  return col;
}

void main() {
  DOME = DOME_FILL > 0.0;
  vec2 q;
  if (DOME) { q = domeDisc(uv); R = 1.0; }
  else { q = (uv - 0.5) * vec2(uAspect, 1.0); R = 0.5 * length(vec2(uAspect, 1.0)); }
  float kk = uK * uK * (3.0 - 2.0 * uK);
  vec2 dir = vec2(cos(uAngle), sin(uAngle));
  float w = max(mix(0.015, 0.3, uSoft), 2.5 * uPx / R);
  float r01 = length(q) / R;
  float n01 = fbm(q * 2.6 + uSeed);
  // The kept frame leans away a little while it is taken over (it would read as
  // a stopped picture otherwise)
  vec2 qOld = q / (1.0 + 0.03 * kk);
  vec4 col;

  if (uKind == 1) {
    // Wipe : a torn edge across the frame; on the dome a fan opening both ways
    // round the zenith from the start azimuth, closing at the far side.
    float f = DOME ? abs(wrapPi(azOf(q) - startAz(dir))) / PI : along01(q, dir);
    col = mix(oldAt(qOld), newAt(q), flip(f + tear(q), kk, w));
  } else if (uKind == 2) {
    // Iris : round, from the middle (the zenith) or closing in from the rim
    float f = uInward > 0.5 ? 1.0 - r01 : r01;
    col = mix(oldAt(qOld), newAt(q), flip(f + tear(q), kk, w));
  } else if (uKind == 3) {
    float ws = max(w * 0.35, 2.5 * uPx / R);
    if (!DOME) {
      // Slide : the kept frame pushed off along the way, the new one behind it
      float e = 0.5 * (abs(dir.x) * uAspect + abs(dir.y));
      float a = along01(q, dir);
      float m = flip(a + tear(q) * 0.4, kk, ws);
      vec2 qo = q - dir * kk * 2.0 * e;
      vec2 qn = q + dir * (1.0 - kk) * 2.0 * e;
      col = mix(oldAt(qo), newAt(qn), m);
    } else {
      // On the dome : both turn round the zenith, the new one coming round behind
      float th = kk * (TAU + 2.0 * ws * PI) - ws * PI;
      float rho = mod(azOf(q) - startAz(dir) + tear(q) * 2.0, TAU);
      float m = (1.0 - smoothstep(th - ws * PI, th + ws * PI, rho)) * mix(smoothstep(0.0, 2.0 * ws * PI, rho), 1.0, smoothstep(0.8, 1.0, kk));
      vec2 qs = domeRot(q, -max(th, 0.0));
      col = mix(oldAt(qs), newAt(qs), m);
    }
  } else if (uKind == 4) {
    // Zoom : through the kept frame into the new one (inward : backing out)
    bool back = uInward > 0.5;
    float so = back ? mix(1.0, 0.45, kk) : 1.0 + 1.7 * kk;
    // (the new picture arrives a little before the end : its edge never lingers as a box)
    float sn = back ? mix(2.4, 1.0, min(1.0, kk * 1.35)) : mix(0.55, 1.0, min(1.0, kk * 1.35));
    vec2 qo = q / so, qn = q / sn;
    float f = mix(back ? 1.0 - r01 : r01, n01, 0.25 + 0.5 * uRough);
    float m = flip(f, kk, w);
    float fe = 0.02 + 0.12 * uSoft;
    float io = insideSoft(qo, fe), inn = insideSoft(qn, fe);
    m = mix(1.0, m, io) * inn;
    vec4 a = oldAt(qo) * io;
    col = mix(a, newAt(qn), m);
  } else if (uKind == 5) {
    // Turn : the kept frame turns away, the new one turns in (the angle's side
    // picks the sense)
    // (flat, each frame grows just enough to keep covering the screen as it
    // turns : no black corners; on the dome the disc turns in place)
    vec2 qo, qn;
    if (DOME) {
      float th = (dir.x >= 0.0 ? 1.0 : -1.0) * PI * 0.5;
      qo = domeRot(q, -kk * th) / (1.0 - 0.12 * kk); qn = domeRot(q, (1.0 - kk) * th) / mix(1.12, 1.0, kk);
    } else {
      float th = (dir.x >= 0.0 ? 1.0 : -1.0) * PI * 0.25;
      qo = rot(-kk * th) * q / coverScale(kk * th); qn = rot((1.0 - kk) * th) * q / coverScale((1.0 - kk) * th);
    }
    float f = mix(r01, n01, 0.35 + 0.5 * uRough);
    float io = insideQ(qo), inn = insideQ(qn);
    float m = mix(1.0, flip(f, kk, w), io) * inn;
    col = mix(oldAt(qo) * io, newAt(qn), m);
  } else if (uKind == 6) {
    float cov;
    col = DOME ? crumbleDome(q, kk, cov) : crumbleFlat(q, dir, kk, cov);
  } else if (uKind == 7) {
    // Scan : the new picture taken over line by line, odd lines a little behind
    // the even ones, each line on its own jitter; ahead of the front the kept
    // frame smears toward it. Rings on the dome.
    float a;
    float lc;
    float lt = max(3.0 * uPx, mix(0.004, 0.018, uSoft)) * (DOME ? 2.0 : 1.0);
    if (DOME) { a = uInward > 0.5 ? 1.0 - r01 : r01; lc = length(q) / lt; }
    else { a = along01(q, dir); lc = dot(q, dir) / lt; }
    float li = floor(lc);
    float fl = fract(lc);
    float wl = 0.02 + 0.04 * uSoft;
    float lag0 = 0.05 * mod(li, 2.0) + uRough * 0.09 * (hash12(vec2(li, uSeed)) - 0.5);
    float lag1 = 0.05 * mod(li + 1.0, 2.0) + uRough * 0.09 * (hash12(vec2(li + 1.0, uSeed)) - 0.5);
    float ap = DOME ? a : a; // the line's own place along
    float m0 = flip(ap * 0.9 + lag0 + 0.05, kk, wl);
    float m1 = flip(ap * 0.9 + lag1 + 0.05, kk, wl);
    float aaL = uPx / lt * (DOME ? 2.0 : 1.0);
    float m = mix(m0, m1, smoothstep(1.0 - aaL, 1.0, fl));
    // the smear : just ahead of the front, the kept frame drawn toward it
    float front = kk * 1.1 - 0.05;
    float ahead = a - front;
    float sm = ahead > 0.0 ? 0.6 * (1.0 - smoothstep(0.0, 0.1, ahead)) : 0.0;
    vec2 qs;
    if (DOME) { float rr = length(q); float rf = (uInward > 0.5 ? 1.0 - front : front) * R; qs = (rr > 1e-5 ? q / rr : q) * mix(rr, rf, sm); }
    else { float e = 0.5 * (abs(dir.x) * uAspect + abs(dir.y)); qs = q - dir * sm * ahead * 2.0 * e; }
    col = mix(oldAt(qs), newAt(q), m);
  } else {
    // Pattern : the new picture comes through a figure, swept along the way (on
    // the dome : out from the zenith, or in from the rim)
    float sweep = DOME ? r01 : along01(q, dir);
    if (uInward > 0.5) sweep = 1.0 - sweep;
    float v;
    float wp = max(mix(0.01, 0.12, uSoft), 2.0 * uPx / R);
    float cz = DOME ? 0.1 : 0.05;
    if (uPattern == 1) {
      // dots grow from their centers, cell by cell along the sweep
      vec2 c = (floor(q / cz) + 0.5) * cz;
      float d = length(q - c) / (cz * 0.7071);
      float sw = DOME ? length(c) / R : along01(c, dir);
      if (uInward > 0.5) sw = 1.0 - sw;
      float delay = 0.6 * sw + uRough * 0.25 * (hash12(floor(q / cz) + uSeed) - 0.5);
      v = delay + 0.4 * d;
    } else if (uPattern == 2) {
      // cells : each opens from its own seed, in its own time
      float cc = cz * 2.6;
      vec2 g = floor(q / cc);
      float best = 1e9; vec2 bid = g; vec2 bp = q;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 id = g + vec2(float(x), float(y));
        vec2 sp = (id + 0.15 + 0.7 * vec2(hash12(id + uSeed), hash12(id * 1.7 + 3.0 + uSeed))) * cc;
        float d = length(q - sp);
        if (d < best) { best = d; bid = id; bp = sp; }
      }
      float sw = DOME ? length(bp) / R : along01(bp, dir);
      if (uInward > 0.5) sw = 1.0 - sw;
      v = 0.55 * (0.5 * sw + 0.5 * hash12(bid * 2.3 + uSeed)) + 0.45 * min(best / cc, 1.0);
    } else if (uPattern == 3) {
      // blinds : slats across the way (rings on the dome), each opening from one side
      float s = DOME ? fract(length(q) / (cz * 1.6)) : fract(dot(q, dir) / (cz * 1.6));
      v = 0.55 * sweep + 0.45 * s;
    } else {
      // grain : a cloudy dissolve that still travels
      float n = clamp((n01 - 0.5) * 1.7 + 0.5, 0.0, 1.0);
      v = mix(sweep, n, 0.55 + 0.4 * uRough);
    }
    col = mix(oldAt(qOld), newAt(q), flip(v + tear(q) * 0.3, kk, wp));
  }
  o = col;
}`

function compile(gl: WebGL2RenderingContext): WebGLProgram {
  const mk = (t: number, s: string): WebGLShader => {
    const sh = gl.createShader(t)!
    gl.shaderSource(sh, s)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('[transition] ' + (gl.getShaderInfoLog(sh) || 'shader'))
    return sh
  }
  const p = gl.createProgram()!
  gl.attachShader(p, mk(gl.VERTEX_SHADER, VS))
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS))
  gl.bindAttribLocation(p, 0, 'p')
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('[transition] ' + (gl.getProgramInfoLog(p) || 'link'))
  return p
}

const KIND_INDEX: Record<string, number> = { wipe: 1, iris: 2, slide: 3, zoom: 4, turn: 5, crumble: 6, scan: 7, pattern: 8 }
const PATTERN_INDEX: Record<string, number> = { grain: 0, dots: 1, cells: 2, blinds: 3 }

export class TransitionStage {
  private prog: WebGLProgram
  private u = new Map<string, WebGLUniformLocation | null>()

  constructor(private gl: WebGL2RenderingContext) {
    this.prog = compile(gl)
  }

  private loc(n: string): WebGLUniformLocation | null {
    if (!this.u.has(n)) this.u.set(n, this.gl.getUniformLocation(this.prog, n))
    return this.u.get(n)!
  }

  /** Draw the handover at `k` (0..1) into `fbo` (w × h). The caller's
   *  fullscreen-triangle VAO must be bound. `domeFill` : DOME_FILL (0 flat). */
  render(fbo: WebGLFramebuffer, oldTex: WebGLTexture, newTex: WebGLTexture, w: number, h: number,
    t: Transition, k: number, seed: number, domeFill: number): void {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.viewport(0, 0, w, h)
    gl.useProgram(this.prog)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, oldTex)
    gl.uniform1i(this.loc('uOld'), 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, newTex)
    gl.uniform1i(this.loc('uNew'), 1)
    gl.uniform1f(this.loc('uK'), Math.max(0, Math.min(1, k)))
    gl.uniform1i(this.loc('uKind'), KIND_INDEX[t.kind] ?? 1)
    gl.uniform1i(this.loc('uPattern'), PATTERN_INDEX[t.pattern] ?? 0)
    gl.uniform1f(this.loc('uAngle'), (t.angle * Math.PI) / 180)
    gl.uniform1f(this.loc('uSoft'), t.soft)
    gl.uniform1f(this.loc('uRough'), t.rough)
    gl.uniform1f(this.loc('uInward'), t.inward ? 1 : 0)
    gl.uniform1f(this.loc('uAspect'), w / h)
    gl.uniform1f(this.loc('uPx'), 1 / h)
    gl.uniform1f(this.loc('uSeed'), seed)
    gl.uniform1f(this.loc('DOME_FILL'), domeFill)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, null)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, null)
  }

  dispose(): void {
    this.gl.deleteProgram(this.prog)
  }
}
