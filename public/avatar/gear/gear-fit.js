// How a piece finds its place on somebody: their skull, their face, and the outside of their clothes.
import { PI, abs, atan2, ball, bevel, clamp, cos, hypot, lathe, max, min, mix, moved, plus, sin, tube, unit } from './gear-kit.js';

/** How far the skin is from the middle of the head, that way. */
function skullOf({ skull: { c, w, h, r: raw } }) {
    const r = raw.map((v, i) => { for (let k = i; k < raw.length; k += w) if (raw[k] > 0) return raw[k]; return 0.12; }),
    far = (d) => { const u = ((atan2(d[0], d[2]) / (2 * PI) + 1) % 1) * w, v = clamp(Math.asin(clamp(d[1], -1, 1)) / PI + 0.5) * (h - 1),
      i = Math.floor(u), j = min(Math.floor(v), h - 2), a = u - i, b = v - j, g = (x, y) => r[(j + y) * w + (i + x) % w];
      return mix(mix(g(0, 0), g(1, 0), a), mix(g(0, 1), g(1, 1), a), b); };
  const pts = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const az = i / w * 2 * PI, el = (j / (h - 1) - 0.5) * PI, q = r[j * w + i];
      if (q > 0) pts.push({ az: az > PI ? az - 2 * PI : az, el, p: [sin(az) * cos(el) * q, sin(el) * q, cos(az) * cos(el) * q] }); }
    return { c, far, pts }; }
/** The front of the face: how far ahead the skin is at this place. */
function faceOf({ face: f }) { return (x, y) => {
      const u = clamp((x - f.x) / f.step, 0, f.w - 1.001), v = clamp((y - f.y) / f.step, 0, f.h - 1.001), i = Math.floor(u),
      j = Math.floor(v), a = u - i, b = v - j, g = (p, q) => f.z[(j + q) * f.w + i + p];
      return mix(mix(g(0, 0), g(1, 0), a), mix(g(0, 1), g(1, 1), a), b); }; }
const most = (list, f) => list.reduce((m, q) => max(m, f(q)), -9), D = PI / 180;
const aerial = (G, mat, from, k = 1) => {
    for (const x of [-1, 1]) { const d = unit([x * 0.62, 1, -0.1]), at = (q) => plus([from[0] + x * 0.005, from[1], from[2]], d, q * k);
      G.add(mat, tube([at(0), at(0.075), at(0.0751), at(0.135)], (t) => (t < 0.5 ? 0.0026 : 0.0017), 7), { crease: 60
        }).add(mat, ball(0.0055, 10, 7), { map: moved(...at(0.137)) });
    } G.add(mat, lathe(bevel([[0.016, -0.004], [0.015, 0.003], [0.007, 0.008], [0, 0.009]], 0.0015), 16), { map: moved(...from) }); };
/** Lifts a point out of the clothes: off the back, and off the shoulders. */
function outside(body, [x, y, z]) {
  const b = body.back, l = body.loops, i = Math.round((x - b.x) / b.step), j = Math.round((y - b.y) / b.step);
  if (z < l.c[1] - 0.02 && i >= 0 && i < b.w && j >= 0 && j < b.h && b.z[j * b.w + i] < 1) z = min(z, b.z[j * b.w + i] - 0.006);
  if (abs(x) > 0.055 && abs(x) < 0.15) { let col = 0; l.x.forEach((v, k) => { if (abs(v - x) < abs(l.x[col] - x)) col = k; });
    const u = y - l.c[0], w = z - l.c[1], q = hypot(u, w), a = (atan2(u, w) / (2 * PI) + 1) % 1,
      r = l.r[col * l.n + Math.round(a * l.n) % l.n] + 0.006;
    if (u > 0 && q < r && l.c[0] + u * r / q < body.joints.head[1] - 0.05) { y = l.c[0] + u * r / q; z = l.c[1] + w * r / q; } }
  return [x, y, z];
}

export { D, aerial, faceOf, most, outside, skullOf };
