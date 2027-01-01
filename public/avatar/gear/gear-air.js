// Effects around the person. They stand on the floor, except the glow on what you hold.
import { PI, along, ball, circle, clamp, cos, count, hypot, loft, mix, moved, plus, random, sin } from './gear-kit.js';
import { bat } from './gear-gothic.js';

const quad = (X) => ({ P: [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]], X: [X, X, X, X], I: [[0, 1, 2], [0, 2, 3]] }),
  air = (G, mat, { P, X, I }) => G.raw(mat, { P, X, I, N: P.map(() => [0, 0, 1]), T: [], Q: [] });
const EFFECT = {
  bubbles(G, c) { const rnd = random(8); for (let i = 0; i < 18 + c.many * 62; i++) air(G, { kind: 'bubbles', paint: 'main'
        }, quad([rnd(), rnd(), rnd(), rnd() ** 2.4 * c.size])); },
  aurora(G, c) { for (let l = 0; l < 3; l++) { const n = 48, m = 5, P = [], X = [], I = [];
        for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { P.push([i / (n - 1), j / (m - 1), l]); X.push([1, l, c.size, 0]); }
        for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i;
          I.push([a, a + 1, a + n + 1], [a, a + n + 1, a + n]); } air(G, { kind: 'aurora', paint: 'main' }, { P, X, I }); } },
  ring(G, c) { air(G, { kind: 'ring', paint: 'main', style: c.style }, quad([0.62 * c.size, 0, 0, 0])); },
  fish(G, c) { const k = 0.062 * c.size; for (let f = 0; f < c.many; f++) {
        const mine = (w) => ({ extra: (i, p) => [1, f, clamp(0.5 - p[2] / k * 0.55) ** 2 * w, k], crease: 60 }),
        high = along([[0, 0.05], [0.12, 0.26], [0.42, 0.42], [0.75, 0.20], [0.92, 0.085], [1, 0.07]]),
        row = (t, g = 1) => circle(1, 8).map(([x, y]) => [x * high(t) * 0.46 * k * g, (y * high(t) + 0.02) * k * g, (0.75 - t * 1.5) * k]),
        skin = { kind: 'fish', paint: 'main', rough: 0.25 }, white = { ...skin, paint: 'second' };
      for (const [a, b, mat] of [[0, 0.24, skin], [0.24, 0.34, white], [0.34, 0.58, skin], [0.58, 0.68, white], [0.68, 1, skin]]) G.add(mat,
          loft(count(mat === skin ? 3 : 2, (i, t) => row(mix(a, b, t), mat === white ? 1.012 : 1))), mine(1));
        const fin = (pts, mat = skin) => G.add(mat, loft(pts.map(([z0, y0a, z1, y1]) => [[0.02 * k, y0a * k, z0 * k],
                [0.004 * k, y1 * k, z1 * k], [-0.02 * k, y0a * k, z0 * k]])), mine(1));
      fin([[0.25, 0.34, 0.16, 0.50], [0.05, 0.40, -0.12, 0.72], [-0.2, 0.30, -0.40, 0.54], [-0.42, 0.18, -0.58, 0.30]]);
        fin([[0.0, -0.34, -0.12, -0.52], [-0.2, -0.28, -0.38, -0.50], [-0.4, -0.16, -0.54, -0.28]]);
        G.add(skin, loft([[0.06, -0.70], [0.24, -0.92], [0.44, -1.22],
              [0.34, -1.28]].map(([h, z], i) => [[0.016 * k, 0, (z + i * 0.05) * k], [0.006 * k, h * k, z * k],
                [-0.016 * k, 0, (z + i * 0.05) * k], [0.006 * k, -h * k, z * k]])), mine(1));
      for (const s of [-1, 1]) { G.add(white, ball(0.072 * k, 5, 4), { map: moved(s * 0.118 * k, 0.07 * k, 0.53 * k), ...mine(1)
            }).add({ kind: 'fish', paint: '#0a0a0c', rough: 0.1
            }, ball(0.05 * k, 5, 4), { map: moved(s * 0.150 * k, 0.07 * k, 0.545 * k), ...mine(1) });
          G.add(skin, loft([[0.0, 0], [0.10, -0.12], [0.17, -0.26]].map(([x, z],
                  i) => [[s * (0.17 + x) * k, (-0.05 + i * 0.05) * k, (0.16 + z) * k],
                  [s * (0.172 + x) * k, (-0.10 - i * 0.05) * k, (0.14 + z) * k], [s * (0.165 + x) * k, (-0.05) * k, (0.12 + z) * k]])),
            mine(1)); } } },
  mist(G, c) { const rnd = random(21), some = (kind, n, size) => {
        for (let i = 0; i < n; i++) air(G, { kind, paint: 'main' }, quad([rnd(), rnd(), rnd(), size * (0.7 + 0.6 * rnd())])); };
    some('mist', 26, c.size); if (c.live !== 'bats' && c.live !== 'none') some('embers', 10 + c.many * 8, c.size);
      if (c.live === 'bats' || c.live === 'both') for (let i = 0; i < c.many; i++) bat(G, 0.11 * c.size * (0.8 + 0.35 * rnd()), i + 1); },
  charge(G, c, body, held) { const r = held?.reach ?? { from: [0, -0.05, 0.0], to: [0, 0.06, 0.01], r: 0.055
      }, n = 26, m = 14, P = [], X = [], I = [], d = plus(r.to, r.from, -1), L = hypot(...d);
      for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { P.push(plus(r.from, d, j / (n - 1) * 1.05 - 0.02));
        X.push([cos(i / m * 2 * PI), sin(i / m * 2 * PI), j / (n - 1), r.r + 0.020]); }
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < m; i++) { const a = j * m + i, b = j * m + (i + 1) % m;
        I.push([a, b, b + m], [a, b + m, a + m]); } air(G, { kind: 'flame', paint: 'main' }, { P, X, I });
    const rnd = random(4); for (let i = 0; i < 26; i++) {
        const t = rnd(), q = quad([rnd(), rnd(), rnd(), 0.0022 + rnd() * 0.003]), o = plus(r.from, d, t);
        G.raw({ kind: 'sparks', paint: 'main' }, { ...q, N: q.P.map(() => o), T: [], Q: [] }); }
      return { bone: held?.bone ?? 'wrist.R', at: held?.at, turn: held?.turn }; },
};

export { EFFECT };
