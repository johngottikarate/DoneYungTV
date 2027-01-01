// Beards: where they grow on the face, and the hair itself. The same map is in real.js for stubble (beardAt).
const { min, max, abs, hypot, sin, PI } = Math, clamp = (x, a = 0, b = 1) => min(max(x, a), b), mix = (a, b, t) => a + (b - a) * t,
  soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const plus = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  norm = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l);
  }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** How much beard grows at a place on the skin: [sides, mustache, chin]. */
export function beardAt(u, v) { const d = abs(u - 0.5168); if (d > 0.125 || v < 0.81 || v > 1) return [0, 0, 0];
  const top = d < 0.05 ? mix(0.918, 0.9, soft(0.028, 0.05, d)) : d < 0.085 ? mix(0.9, 0.876, soft(0.05, 0.085, d)) :
    mix(0.876, 0.822, soft(0.085, 0.104, d)), bottom = mix(0.99, mix(0.955, 0.875, soft(0.07, 0.114, d)), soft(0.01, 0.06, d));
  const lips = soft(0.92, 1.12, hypot(d / 0.0245, (v - 0.9085 + 9 * d * d) / 0.0178)), low = 1 - soft(bottom - 0.014, bottom, v);
  const sides = soft(top - 0.004, top + 0.011, v) * low * soft(0.026, 0.04, d) * (1 - soft(0.109, 0.117, d)) * lips;
  const line = 0.8865 + 6.5 * d * d, must = soft(0.0085, 0.005, abs(v - line)) * (1 - soft(0.029, 0.036, d)) * lips * soft(0.8795, 0.882,
      v) + soft(0.008, 0.004, abs(d - 0.0315)) * soft(0.892, 0.898, v) * (1 - soft(0.915, 0.93, v)) * 0.9;
  const chin = soft(1, 0.72, hypot(d / 0.041, (v - 0.9525) / 0.033)) * lips * low * soft(0.926, 0.931,
      v + (d < 0.007 ? 0.006 : 0)) * (1 - 0.75 * soft(0.008, 0.013, d) * (1 - soft(0.021, 0.027, d)) * (1 - soft(0.932, 0.94, v)));
  return [sides, min(must, 1), chin]; }
const must0 = (v, u) => v > 0.878 && v < 0.9 && abs(u - 0.5168) < 0.036;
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
    const h = max(sides * min(long, 0.012), must * min(long, 0.0075), chin * long * mix(1, s.chin, soft(0.035, 0, abs(u - 0.5168))));
    high.set(i, h);
    return h;
  };
  const on = [];
  const at = new Map();
  const T = [];
  for (let k = 0; k < I.length; k += 3) {
    const three = [I[k], I[k + 1], I[k + 2]];
    if (!three.some((i) => abs(U[i * 2 + 1] - 0.5168) < 0.13 && U[i * 2] > 0.8 && highOf(i) > 0)) continue;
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
  return { on, I: Uint32Array.from(T), N: three(N), P: three(P, (i, k) => (N[i * 3 + k] + down[k] * soft(0.012, 0.03, highOf(i))) * high2(i)),
    U: Float32Array.from({ length: on.length * 2 }, (_, j) => U[on[j >> 1] * 2 + (j & 1)]) };
}
/** Hair on the skin itself. `skin` is the finished (posed) skin; down and out are the head's own directions. */
export function beard(skin, { style = 'full', length = 1 }, { down, side, ahead }, seed = 5) {
  const s = BEARDS[style]; if (!s) return null; let a = seed * 7919 + 1;
    const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647;
    }, out = { P: [], N: [], T: [], U: [], X: [], I: [], on: [], share: [] }, { P, N, U, I } = skin;
  const at = (A, k, n, w) => { const r = []; for (let j = 0; j < n;
        j++) r.push(A[I[k] * n + j] * w[0] + A[I[k + 1] * n + j] * w[1] + A[I[k + 2] * n + j] * w[2]); return r; };
  for (let k = 0; k < I.length; k += 3) { const u = U[I[k] * 2 + 1], v = U[I[k] * 2]; // the face lies sideways on the skin's picture
    if (abs(u - 0.5168) > 0.13 || v < 0.8 || v > 1) continue;
    const p = [0, 1, 2].map((j) => [0, 1, 2].map((q) => P[I[k + j] * 3 + q])),
      area = hypot(...cross(plus(p[1], p[0], -1), plus(p[2], p[0], -1))) / 2; let many = area * (s.length < 0.008 ? 4.6e5 : 2.9e5);
      if (must0(v, u)) many *= 2.6; many = Math.floor(many) + (rnd() < many % 1 ? 1 : 0);
    for (let m = 0; m < many; m++) { let x = rnd(), y = rnd(); if (x + y > 1) { x = 1 - x; y = 1 - y; }
        const w = [1 - x - y, x, y], q = at(U, k, 2, w).reverse(), b = beardAt(q[0], q[1]),
        g = max(b[0] * s.at[0], b[1] * s.at[1], b[2] * s.at[2]); if (g < 0.04 || rnd() > g * 1.15) continue;
      const root = at(P, k, 3, w), n = norm(at(N, k, 3, w)), d = q[0] - 0.5168, must = b[1] * s.at[1] > max(b[0] * s.at[0], b[2] * s.at[2]),
        chin = b[2] * s.at[2] > 0.3, L = s.length * length * (must ? min(0.0115 / s.length, 1) * mix(0.75, 1.15, soft(0, 0.02, abs(d))) :
          chin ? mix(1, s.chin, soft(0.02, 0, abs(d)) * soft(0.93, 0.955, q[1])) : mix(0.55, 1, soft(0.112, 0.07, abs(d)))) * mix(0.65,
          1.15, rnd()) * mix(0.45, 1, g), steps = L > 0.012 ? 5 : 3;
      const flow = must ? plus(plus(down, side, Math.sign(d || 1) * mix(0.5, 1.5, soft(0, 0.02, abs(d)))), ahead, 0.1) :
        plus(plus(down, side, -d * 2.5), ahead, chin ? 0.3 : 0.12);
        let way = norm(plus(plus(flow, n, -dot(flow, n)), n, must ? 0.35 : 0.5)), at1 = plus(root, n, -0.0006), id = rnd(),
        kind = Math.floor(rnd() * 4), first = out.P.length / 3,
        wide = (L < 0.0075 ? mix(0.003, 0.005, rnd()) : mix(0.0045, 0.0078, rnd())) * (must ? 0.72 : 1), bend = (rnd() - 0.5) * 0.5;
      for (let i = 0; i <= steps; i++) { const t = i / steps, flat = norm(cross(way, n)), face = n,
          ww = wide * mix(0.3, 1, soft(0, 0.4, t)) * (1 - 0.6 * t);
          for (const e of [-1, 1]) { out.on.push(I[k], I[k + 1], I[k + 2]); out.share.push(...w);
            out.P.push(...plus(at1, flat, e * ww / 2)); out.N.push(...norm(plus(face, flat, e * 0.4))); out.T.push(...way);
            out.U.push((kind + (e + 1) / 2 * 0.94 + 0.03) / 4, mix(0.1, 1, t));
            out.X.push(id, mix(0.45, 1, t), mix(0.05, 1, t), mix(0.25, 0.96, soft(0.1, 0.8, g)) * (L < 0.008 ? 0.8 : 1)); }
        if (i) { const o = first + i * 2; out.I.push(o - 2, o - 1, o, o, o - 1, o + 1); } at1 = plus(at1, way, L / steps);
          way = norm(plus(plus(way, down, 0.22), flat, bend * 0.25)); const into = dot(way, n);
          if (into < 0.05 && !chin) way = norm(plus(way, n, 0.05 - into)); } } }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, k === 'I' || k === 'on' ? new Uint32Array(v) : new Float32Array(v)])); }
