// Beards: where they grow on the face, and how far they stand out.
const { min, max, abs } = Math, clamp = (x, a = 0, b = 1) => min(max(x, a), b), mix = (a, b, t) => a + (b - a) * t,
  soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** How much beard grows at a place on the head (U of egg.js): [sides, mustache, chin]. The shader has the same one (BEARD). */
export function beardAt(u, v) {
  const d = abs(u - 0.5168);
  if (d > 0.195 || v < 0.82) return [0, 0, 0];
  const top = mix(0.94, 0.868, soft(0.03, 0.13, d)) - 0.04 * soft(0.126, 0.15, d); // up to the sideburns
  const sides = soft(top - 0.005, top + 0.005, v) * soft(0.03, 0.046, d) * (1 - soft(0.172, 0.184, d));
  const ring = 1 - soft(0.13, 0.27, abs(Math.hypot(d / 0.041, (v - 0.9345) / 0.0215) - 1.06)); // around the mouth
  const must = ring * (1 - soft(0.953, 0.962, v));
  const chin = soft(0.945, 0.953, v + 3 * d * d) * (1 - soft(0.042, 0.052, d));
  return [sides, must, chin];
}
/** The styles: how much of each, and how long. */
export const BEARDS = { full: { at: [1, 1, 1], length: 0.016, chin: 1.5 }, short: { at: [1, 1, 1], length: 0.0065, chin: 1.2
    }, long: { at: [1, 1, 1], length: 0.03, chin: 2.3 }, goatee: { at: [0, 1, 1], length: 0.011, chin: 1.5
    }, mustache: { at: [0, 1, 0], length: 0.011, chin: 1 }, strap: { at: [1, 0, 1], length: 0.0065, chin: 1.2 } };
/**
 * A beard like clay: the skin where it grows, a bit further out. `on` says which point of the skin each point belongs to.
 * Where exactly it ends is in the shader, with the same map.
 */
export function beardShell(skin, { style = 'full', length = 1 }) {
  const s = BEARDS[style];
  if (!s) return null;
  const { P, N, U, I } = skin;
  const high = new Map();
  const highOf = (i) => {
    if (high.has(i)) return high.get(i);
    const [u, v] = [U[i * 2 + 1], U[i * 2]];
    const [sides, must, chin] = beardAt(u, v).map((b, k) => b * s.at[k]);
    const long = s.length * length;
    const h = max(sides * min(long, 0.012), must * min(long, 0.0075), chin * long * mix(1, s.chin, soft(0.93, 0.985,
      v) * soft(0.045, 0, abs(u - 0.5168))));
    high.set(i, h);
    return h;
  };
  const on = [];
  const at = new Map();
  const T = [];
  for (let k = 0; k < I.length; k += 3) {
    const three = [I[k], I[k + 1], I[k + 2]];
    if (!three.some((i) => abs(U[i * 2 + 1] - 0.5168) < 0.195 && U[i * 2] > 0.8 && highOf(i) > 0)) continue;
    for (const i of three) {
      if (!at.has(i)) { at.set(i, on.length); on.push(i); }
      T.push(at.get(i));
    }
  }
  const three = (from, more = () => 0) => Float32Array.from({ length: on.length * 3 }, (_, j) => {
    const i = on[Math.floor(j / 3)];
    return from[i * 3 + j % 3] + more(i, j % 3);
  });
  const down = [0, -0.35, 0.25]; // a long one hangs
  const high2 = (i) => 0.0012 + highOf(i);
  return { on, I: Uint32Array.from(T), N: three(N), P: three(P, (i, k) => (N[i * 3 + k] + down[k] * soft(0.012, 0.03,
    highOf(i))) * high2(i)),
    U: Float32Array.from({ length: on.length * 2 }, (_, j) => U[on[j >> 1] * 2 + (j & 1)]) };
}
