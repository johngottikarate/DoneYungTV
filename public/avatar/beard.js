// Beards: where they grow on the face, and how far they stand out.
const { min, max, abs, PI } = Math, clamp = (x, a = 0, b = 1) => min(max(x, a), b), mix = (a, b, t) => a + (b - a) * t,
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
/** How far in from its edge a place is, for each part: 0 at the edge and outside, 1 well inside. So a beard gets thinner to its edge. */
const SIZES = [0.011, 0.0055, 0.012]; // how wide the edge is, in meters
const ring = (far) => Array.from({ length: 12 }, (_, i) => [Math.cos(i * PI / 6) * far, Math.sin(i * PI / 6) * far]);
const AROUND = [[0, 0], ...ring(0.5), ...ring(1)];
function inside(u, v, at) {
  const all = (x, y) => { const b = beardAt(x, min(y, 0.985)); return max(b[0] * at[0], b[1] * at[1], b[2] * at[2]); };
  return SIZES.map((size, k) => {
    if (!at[k]) return 0;
    let sum = 0; // v goes 0.15 down over 0.1 meters
    for (const [x, y] of AROUND) sum += all(u + x * size, v + y * size * 1.48) > 0.42 ? 1 : 0;
    return Math.sqrt(clamp((sum / AROUND.length - 0.5) * 2));
  });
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
  const hang = new Map();
  const highOf = (i) => {
    if (high.has(i)) return high.get(i);
    const [u, v] = [U[i * 2 + 1], U[i * 2]];
    const on = beardAt(u, v).map((b, k) => b * s.at[k]);
    const deep = max(...on) > 0 ? inside(u, v, s.at) : [0, 0, 0];
    const under = 1 - soft(0.972, 0.9845, v); // under the chin it goes back up into the skin
    const [sides, must, chin] = on.map((b, k) => soft(0.42, 0.6, b) * deep[k] * under);
    const long = s.length * length;
    const h = max(sides * min(long, 0.012), must * min(long, 0.0075), chin * min(long, 0.012));
    // what's longer than that hangs from the chin, the most in the middle
    const middle = soft(0.06, 0.014, abs(u - 0.5168)) * (chin > 0 ? deep[2] : 0);
    hang.set(i, max(long * s.chin - 0.012, 0) * soft(0.945, 0.974, v) * under * middle);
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
  const down = [0, -0.96, 0.2];
  const high2 = (i) => highOf(i) - 0.0009 * (1 - soft(0, 0.002, highOf(i))); // at its edge it's in the skin
  const places = three(P, (i, k) => N[i * 3 + k] * high2(i) + down[k] * hang.get(i));
  return { on, I: Uint32Array.from(T), P: places, N: normalsOf(places, T, three(N)),
    U: Float32Array.from({ length: on.length * 2 }, (_, j) => U[on[j >> 1] * 2 + (j & 1)]) };
}
/** Which way the beard itself faces, so the light knows its shape. Points in the same place get the same one. */
function normalsOf(P, I, skin) {
  const same = new Map();
  const at = (i) => {
    const key = [0, 1, 2].map((k) => Math.round(P[i * 3 + k] * 2e4)).join();
    return same.get(key) ?? same.set(key, [0, 0, 0]).get(key);
  };
  const sums = Array.from({ length: P.length / 3 }, (_, i) => at(i));
  for (let j = 0; j < I.length; j += 3) {
    const [a, b, c] = [I[j] * 3, I[j + 1] * 3, I[j + 2] * 3];
    const u = [0, 1, 2].map((k) => P[b + k] - P[a + k]);
    const w = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const o of [a, b, c]) for (let k = 0; k < 3; k++) sums[o / 3][k] += n[k];
  }
  return skin.map((v, j) => {
    const n = sums[Math.floor(j / 3)];
    const l = Math.hypot(...n);
    return l > 1e-12 ? n[j % 3] / l : v;
  });
}
