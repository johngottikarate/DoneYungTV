// What every weapon is made with: a grip and a blade.
import { PI, bevel, clamp, cos, count, lathe, loft, sin, tube } from './gear-kit.js';
import { leather, metal } from './gear-matter.js';

const GRIP = 0.0145;
/** A grip of leather with metal at both ends, 3 cm thick. */
function grip(G, low, high, { paint, wire = null, ends = metal(), pitch = 0.011, swell = 0.0012 } = {}) { const long = high - low;
  G.add(leather(paint, { wrap: pitch }), lathe(count(9, (i, t) => [GRIP + swell * sin(t * PI) - 0.0005, low + long * t]), 14));
  for (const y of [low, high]) G.add(ends, lathe(bevel([[0.012, y - 0.0045], [0.0175, y - 0.0045], [0.0175, y + 0.0045],
            [0.012, y + 0.0045]], 0.0016), 18));
  if (wire) G.add(wire, tube(count(44, (i, t) => { const a = t * 2 * PI * 5, r = GRIP + swell * sin(t * PI) + 0.0004;
            return [cos(a) * r, low + 0.006 + (long - 0.012) * t, sin(a) * r]; }), 0.0009, 3), { crease: 80 }); }
/** A blade from rows of half a cross-section: [how far to the edge 0..1, how thick 0..1, how polished 0..1]. */
function blade(G, mat, { from, long, front, back, thick, half, rows = 30, start = 0, off = () => 0, stops = null, flow = () => 0 }) {
  const ts = [...new Set([...count(rows, (i, t) => t), ...(stops ?? []), start])].filter((t) => t >= start).sort((a, b) => a - b),
    ring = [...half.map((p) => [p, 1, 1]), ...half.slice(1, -1).reverse().map((p) => [p, 1, -1]), ...half.map((p) => [p, -1, -1]),
      ...half.slice(1, -1).reverse().map((p) => [p, -1, 1])];
  // around: +z side first, both faces
  const n = ring.length, s = loft(ts.map((t) => ring.map(([[w, h], z, x]) => [x * h * thick(t), from + long * t,
            off(t) + z * w * (z > 0 ? front(t) : back(t))])));
  return G.add(mat, s, { crease: 16, extra: (i, p, u) => { const r = ring[i % n]; const t = clamp((p[1] - from) / long);
          return [1, r ? flow(t) * (1 - r[0][0]) : 0, r ? r[0][2] ?? 0 : 0, 1]; } }); }

export { GRIP, blade, grip };
