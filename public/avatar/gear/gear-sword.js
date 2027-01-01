// Nocturne, the gothic sword: black steel, a window for a heart, and the liquid in its three stages.
import { PI, abs, along, ball, circle, clamp, cos, count, curve, hypot, loft, max, min, mix, plus, random, sin, skinOf, slope, soft, sweep,
    unit } from './gear-kit.js';
import { finish, glass, light, metal } from './gear-matter.js';
import { blade, grip } from './gear-blade.js';
import { put } from './gear-drips.js';

function nocturne(G, c) {
  const k = c.size, L = 0.84 * k, y0 = 0.088, steel = finish(c, 'main', { lit: 1 }), warm = metal('second', 0.4, { aged: 2 }),
    pale = metal('second', 0.3, { aged: 2 }), slit = 0.125, worn = { crease: 30, extra: (i) => [1, 0, i % 2 ? 0 : 1, 1] };
  // stage 1: a slim blade of steel with a channel
  const body = c.blade === 'waisted' ? along([[0, 0.0150], [0.05, 0.0115], [0.13, 0.0120], [0.3, 0.0138], [0.62, 0.0140], [0.88, 0.0088],
        [1, 0.0003]]) : along([[0, 0.0185], [0.06, 0.0162], [0.14, 0.0146], [0.55, 0.0122], [0.8, 0.0074], [1, 0.0003]]),
    wave = c.blade === 'flame' ? (t) => 0.0045 * sin(t * PI * 9) * soft(0.08, 0.25, t) * soft(1, 0.8, t) : () => 0;
  const spur = (t, at, size) => (t < at ? 0 : size * Math.exp(-(t - at) / 0.018)), barb = c.blade === 'waisted' ? 1 : 0,
    front = (t) => body(t) + spur(t, 0.1, 0.012 * barb), back = (t) => body(t) + spur(t, 0.145, 0.009 * barb),
    thick = (t) => mix(0.0036, 0.0013, t ** 0.8);
  const channel = 0.26, half = [[1, 0.07, 1], [0.64, 0.6, 0.85], [0.56, 0.66, 0], [channel, 0.97, 0], [0.13, 0.5, 0], [0, 0.44, 0]];
  blade(G, steel, { from: y0, long: L, front, back, thick, half, off: wave, rows: 24, start: slit,
        stops: [...(barb ? [0.0995, 0.1, 0.109, 0.122, 0.1445, 0.145, 0.154, 0.167] : []), 0.975, 0.99], flow: () => 1 });
  // near the guard the blade is open: a lancet window where the liquid runs through
  for (const s of [-1, 1]) G.add(steel, loft(count(10,
          (i, u) => { const t = u * slit, o = s > 0 ? front(t) : back(t),
            q = 0.0072 * (1 - clamp((u - 0.5) / 0.5) ** 1.8) * soft(-0.15, 0.1, u), h = thick(t), y = y0 + L * t, w = wave(t),
            q1 = max(q, o * 0.26), a = [[h * 0.07, o], [h * 0.6, o * 0.64], [h * 0.66, o * 0.56],
              [h * 0.97, q1]].map(([x, z]) => [x, y, w + s * z]), b = a.slice(1).reverse().map(([x, y1, z]) => [-x, y1, z]);
            return s > 0 ? [...a, ...b] : [...a.slice().reverse(), ...b.reverse()]; })),
      { crease: 16, extra: (i) => [1, 0.5, (s > 0 ? [1, 0.85, 0, 0, 0, 0, 0.85] : [0, 0, 0.85, 1, 0.85, 0, 0])[i % 7], 1] });
  G.add(light({ core: 0.25, halo: 0.9 }), sweep(count(8, (i, t) => [0, y0 + L * slit * t * 0.9, wave(slit * t)]),
        (t) => circle(mix(0.0034, 0.0006, t ** 2), 6, 0.0011), { up: [1, 0, 0] }));
  const g = y0 - 0.014, ends = [], fit = (p) => [p[0] * mix(1, k, 0.6), g + (p[1] - g) * mix(1, k, 0.4), p[2] * mix(1, k, 0.4)];
  const thorn = (pts, r, n = 14, mat = warm) => G.add(mat,
      sweep(curve(pts.map(fit), n), (t) => { const q = r * (1 - t) ** 0.75 + 0.0004;
          return [[0, 1.25], [0.85, 0.35], [0.8, -0.5], [0, -1.05], [-0.8, -0.5], [-0.85, 0.35]].map(([a, b]) => [a * q, b * q]);
        }, { up: [0, 1, 0.3] }), { crease: 50, extra: (i) => [1, 0, i % 6 === 0 || i % 6 === 3 ? 1 : 0, 1] });
  for (const [z, t, e] of [[1, 0.028, 0.013], [1, 0.072, 0.009], [-1, 0.045, 0.011], [-1, 0.088, 0.007]]) {
      const o = z * (z > 0 ? front(t) : back(t)), y = y0 + L * t;
      G.add(warm, sweep([[0, y - 0.004, o * 0.86], [0, y + 0.003, o + z * e * 0.55], [0, y + 0.014, o + z * e]],
          (u) => [[0, 1], [0.6, 0], [0, -1], [-0.6, 0]].map(([p, q]) => [p * 0.0042 * (1 - u) + 0.0002, q * 0.0034 * (1 - u) + 0.0002]),
          { up: [1, 0, 0] }), worn); }
  // a little gable above the window
  for (const x of [-1, 1]) { const y = y0 + L * slit, o = front(slit) + 0.001, h = x * (thick(slit) + 0.0006);
      G.add(warm, sweep([[h * 0.3, y - 0.001, -o], [h, y + 0.009, -o * 0.62], [h * 1.1, y + 0.036, 0], [h, y + 0.009, o * 0.62],
            [h * 0.3, y - 0.001, o]], [[0, 0.0019], [0.0019, 0], [0, -0.0019], [-0.0019, 0]], { up: [1, 0, 0] }), worn); }
  // a rib with a sharp ridge, like the stone bars in a church window. Points are [z, y] around the middle of the guard.
  const rib = (pts, w, n = 7, mat = warm, end = 1, x = 0) => G.add(mat,
      sweep(curve(pts.map(([z, y]) => fit([x, g + y, z])), n),
        (t) => { const q = w * mix(1, end, t); return [[0, q * 1.25], [q, 0], [0, -q * 1.25], [-q, 0]]; }, { up: [1, 0, 0] }), worn);
  if (c.guard === 'wings') {
    const wing = (hand, tips, w) => { const at = (i, u) => {
          const q = tips[i], d = [q[0] - hand[0], q[1] - hand[1]], e = (q.bow ?? 0.10) * 4 * u * (1 - u);
          return [mix(hand[0], q[0], u) - d[1] * e, mix(hand[1], q[1], u) + d[0] * e]; };
        tips.forEach((q, i) => { rib([hand, at(i, 0.5), q], w, 7, warm, 0.06); });
      for (let i = 0; i < tips.length - 1; i++) {
          const far = [0, 1].map((k) => mix(hand[k], (tips[i][k] + tips[i + 1][k]) / 2, 0.64)),
          near = [0, 1].map((k) => mix(hand[k], (tips[i][k] + tips[i + 1][k]) / 2, 0.74));
        // dark glass between the fingers
        if (i !== 1) G.add(glass('glow', { dense: 0.95, dark: 0.30, bend: 0.003, sheet: 1 }),
            loft(count(5, (a, v) => count(4, (b, u) => { const w1 = mix(0.06, 0.86 - 0.24 * (4 * v * (1 - v)), u),
                    [p, q] = [at(i, w1), at(i + 1, w1)]; return fit([0, g + mix(p[1], q[1], v), mix(p[0], q[0], v)]); })),
              { loop: false, ends: false }), { crease: 181 });
        // the torn edge, and a pointed arch in every field
        for (const j of [i, i + 1]) { rib([at(j, 0.90), at(j, 0.80).map((v, k) => mix(v, far[k], 0.45)), far], w * 0.46, 5, pale);
            const foot = at(j, 0.24), m = at(j, 0.46); rib([foot, m.map((v, k) => mix(v, near[k], 0.22)),
                far.map((v, k) => mix(hand[k], v, 0.88))], w * 0.36, 5, pale); } } };
    // the arms: two rails with pointed windows between them
    const arm = (s, from, to, drop) => { const n = 2,
        rail = (t, up) => [s * mix(from, to, t), mix(0.000, drop, t * t) + (up ? 0.0205 : -0.0065) * mix(1, 0.72, t)];
        for (const up of [0, 1]) rib(count(4, (i, t) => rail(t, up)), 0.0034, 7);
        for (let i = 0; i < n; i++) { const a = i / n + 0.03, b = (i + 1) / n - 0.03, m = (a + b) / 2,
          h = (t, q) => rail(t, 0).map((v, k) => mix(v, rail(t, 1)[k], q));
          for (const [e, f] of [[a, 1], [b, -1]]) { rib([h(e, 0), h(e, 0.45), h(mix(e, m, 0.3), 0.78), h(m, 1)], 0.0015, 7, pale);
            rib([h(e, 0.42), h(mix(e, m, 0.62), 0.42), h(mix(e, m, 0.42), 0.68)], 0.0011, 4, pale, 0.5); }
          rib([h(b + 0.03, 0), h(b + 0.03, 1)], 0.0022, 3); } };
    arm(1, 0.012, 0.064, -0.006); arm(-1, 0.012, 0.052, 0.010);
    const f = [0.070, -0.002], bow = (q, e) => Object.assign(q, { bow: e });
    // over the knuckles
    rib([[0.060, 0.010], [0.082, -0.010], [0.087, -0.048], [0.078, -0.090], [0.052, -0.128]], 0.0048, 16, warm, 0.10);
      ends.push([0, g - 0.128, 0.052]);
    wing(f, [bow([0.094, 0.066], 0.14), bow([0.126, 0.040], 0.10), bow([0.136, 0.002], 0.05), bow([0.124, -0.038], -0.04)], 0.0048);
      ends.push([0, g - 0.038, 0.124]);
    wing([-0.056, 0.014], [bow([-0.070, 0.088], -0.14), bow([-0.108, 0.072], -0.10), bow([-0.126, 0.030], -0.04),
          bow([-0.112, -0.016], 0.08)], 0.0048); ends.push([0, g - 0.016, -0.112]);
  } else if (c.guard === 'thorns') {
    thorn([[0, g, 0.008], [0, g - 0.006, 0.036], [0, g + 0.004, 0.066], [0, g + 0.034, 0.088], [0, g + 0.072, 0.092]], 0.0078);
      thorn([[0, g, -0.008], [0, g + 0.007, -0.034], [0, g - 0.002, -0.064], [0, g - 0.030, -0.088], [0, g - 0.062, -0.090]], 0.0078);
      ends.push([0, g - 0.062, -0.09]);
    thorn([[0, g, 0.030], [0, g - 0.014, 0.050], [0, g - 0.034, 0.060]], 0.0046, 8);
      thorn([[0, g + 0.006, -0.030], [0, g + 0.022, -0.048], [0, g + 0.044, -0.056]], 0.0046, 8); ends.push([0, g - 0.034, 0.06]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) thorn([[x * 0.006, g + 0.002, z * 0.012], [x * 0.013, g + 0.022, z * 0.016],
          [x * 0.0085, g + 0.05, z * 0.007]], 0.0036, 8, pale);
  } else { for (const z of [-1, 1]) { thorn([[0, g, z * 0.006], [0, g - 0.012, z * 0.034], [0, g - 0.002, z * 0.068],
          [0, g + 0.036, z * 0.084], [0, g + 0.075, z * 0.072]], 0.0095, 16);
      thorn([[0, g + 0.004, z * 0.014], [0, g + 0.012, z * 0.032], [0, g + 0.034, z * 0.044]], 0.005, 8, pale); }
    ends.push([0, g - 0.013, 0.036]); }
  // the heart: a pointed window on both sides, held by claws
  const almond = (h, w, n = 16) => count(n, (i) => {
        const a = i / n * 4, q = a % 2 < 1 ? a % 1 : 1 - (a % 1), up = a < 1 || a >= 3 ? 1 : -1, f = a < 2 ? 1 : -1;
        return [f * w * (a % 2 < 1 ? q * (2 - q) : q * (2 - q)), up * h * (1 - q)]; }), hy = g + 0.004;
  G.add(warm, loft([[-0.0095, 0.86], [-0.0080, 1], [0.0080, 1],
          [0.0095, 0.86]].map(([x, q]) => almond(0.033 * q, 0.0185 * q).map(([z, y]) => [x, hy + y, z]))), { crease: 30 });
  for (const x of [-1, 1]) { const put = (h, w, d) => almond(h, w).map(([z, y]) => [x * d, hy + y, z]),
      pane = [[0.0235, 0.0108, 0.0095], [0.0215, 0.0098, 0.0125], [0.0150, 0.0066, 0.0148], [0.0012, 0.0006, 0.0156]].map((q) => put(...q));
      G.add(light({ core: 0.1, halo: 0.5 }), loft([[0.0125, 0.0050, 0.0098], [0.0110, 0.0042, 0.0112],
            [0.001, 0.0005, 0.0118]].map((q) => put(...q)), { ends: false }), { crease: 181
        }).add(glass('glow', { dense: 0.95, dark: 0.3 }), loft(x > 0 ? pane : pane.reverse()), { crease: 40 });
    G.add(warm, sweep(put(0.0262, 0.0126, 0.0112), [[0, 0.0026], [0.0024, 0], [0, -0.0026], [-0.0024, 0]],
          { ring: true, fixed: true, up: () => [1, 0, 0] }), worn);
    for (const [z, y] of [[1, 0.011], [-1, 0.011], [1, -0.011], [-1, -0.011]]) G.add(pale,
        sweep([[x * 0.0112, hy + y * 1.25, z * 0.0118], [x * 0.0162, hy + y * 1.02, z * 0.0088], [x * 0.0158, hy + y * 0.7, z * 0.0046]],
          (t) => [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([a, b]) => [a * mix(0.0019, 0.0002, t), b * mix(0.0019, 0.0002, t)]),
          { up: [0, 1, 0] }), worn); }
  grip(G, -0.056, 0.050, { paint: '#0e0c11', wire: metal('#2c2b31', 0.35), ends: warm });
  // the pommel: a lantern with a light in it, and a spire
  const six = (a, r, y) => [sin(a) * r, y, cos(a) * r],
    ring6 = (rows) => loft(rows.map(([r, y]) => count(6, (i) => six(i / 6 * 2 * PI, r, y))).reverse()),
    edges = { crease: 20, extra: () => [1, 0, 0.35, 1] };
  G.add(warm, ring6([[0.010, -0.058], [0.0165, -0.062], [0.0165, -0.065], [0.0135, -0.068]]), edges).add(light({ core: 0.3, halo: 0.8 }),
      ball(0.0068, 8, 6), { map: (p) => [p[0], p[1] * 1.5 - 0.079, p[2]] });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI, b = (i + 1) / 6 * 2 * PI,
      bar = (pts, w) => G.add(warm, sweep(pts, [[0, w], [w, 0], [0, -w], [-w, 0]], { up: [sin(a), 0, cos(a)] }), worn);
      bar([six(a, 0.0135, -0.067), six(a, 0.0135, -0.092)], 0.0017); const m = six((a + b) / 2, 0.0122, -0.069);
      bar([six(a, 0.0135, -0.079), six(mix(a, b, 0.2), 0.0128, -0.074), m], 0.0010);
      bar([six(b, 0.0135, -0.079), six(mix(a, b, 0.8), 0.0128, -0.074), m], 0.0010);
    G.add(warm, sweep([six(a, 0.0135, -0.091), six(a, 0.0190, -0.096), six(a, 0.0200, -0.106)],
          (t) => [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([p, q]) => [p * mix(0.0026, 0.0002, t), q * mix(0.0026, 0.0002, t)]),
          { up: [0, 1, 0] }), worn); }
  G.add(warm, ring6([[0.0135, -0.090], [0.0165, -0.093], [0.0140, -0.097], [0.0085, -0.112], [0.0042, -0.130], [0.0052, -0.1325],
          [0.0036, -0.135], [0.0003, -0.156]]), edges); ends.push([0, -0.156, 0]);
  // the stream in the channel, always there
  const high = (z) => { const q = clamp(abs(z)), h = half.slice().reverse();
      for (let i = 1; i < h.length; i++) if (q <= h[i][0]) return mix(h[i - 1][1], h[i][1], (q - h[i - 1][0]) / (h[i][0] - h[i - 1][0]));
      return 0.07; };
  for (const x of [-1, 1]) { const rows = [], X = [], T = [], m = 36, n = 5, w = (t) => mix(channel * 0.95, 1, soft(0.86, 0.97, t));
      for (let j = 0; j < m; j++) { const t = j / (m - 1);
        rows.push(count(n, (i, u) => { const a = u * 2 - 1, z = a * w(t), e = z > 0 ? front(t) : back(t);
              X.push([a, t, x > 0 ? 0.3 : 2.1, mix(1, 0.75, t)]); T.push([0, 0, w(t) * e]);
              return [x * high(z) * thick(t), y0 + L * t, wave(t) + z * e]; }));
      } G.liquid({ kind: 'liquid', paint: 'glow' }, rows, X, T, x); }
  // stage 2: a shard of cathedral glass: straight edges, hard corners, a long point
  const ys = y0 - 0.014, L2 = L * 1.075 + 0.014,
    corner = (q) => (t) => { for (let i = 1; i < q.length;
        i++) if (t <= q[i][0]) return mix(q[i - 1][1], q[i][1], (t - q[i - 1][0]) / (q[i][0] - q[i - 1][0])); return q[q.length - 1][1]; };
  const F = (t) => corner([[0, 0.012], [0.05, 0.024], [0.25, 0.034], [0.30, 0.028], [0.50, 0.052], [0.57, 0.037], [0.66, 0.036],
        [1, 0.0050]])(t) * mix(1, k, 0.5), B = (t) => corner([[0, 0.012], [0.06, 0.022], [0.36, 0.038], [0.42, 0.027], [0.62, 0.037],
        [1, 0.0050]])(t) * mix(1, k, 0.5), H = along([[0, 0.0085], [0.15, 0.0115], [0.6, 0.0105], [0.9, 0.0070], [1, 0.0050]]);
  const table = count(241, (i, t) => [F(t), B(t), H(t)]),
    sheath = (x, y, z) => { const t = (y - ys) / L2, g = clamp(t) * 239.99, i = Math.floor(g),
      [f, b, h] = table[i].map((v, q) => mix(v, table[i + 1][q], g - i)), R = min(0.0052, h * 0.75), w = max((f + b) / 2 - R, 0.0008),
      v = max(h - R, 0.0006), a = (z - wave(clamp(t)) - (f - b) / 2) / w, q = x / v, k0 = hypot(q, a), k1 = hypot(q / v, a / w);
      return max((k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -v) - R, t < 0 ? -t * L2 : (t - 1) * L2); };
  // stage 3: it tears open like a cape in the wind: long points, hollow edges between them, no two the same. [how far along the blade, how
  // far out]
  const torn = [[0.26, 0.010], [0.63, 0.118, 1], [0.685, 0.058], [1.00, 0.215, 1], [0.93, 0.088], [1.17, 0.108, 1], [1.045, 0.038],
      [1.235, 0.006, 1], [1.02, -0.032], [1.10, -0.092, 1], [0.84, -0.046], [0.80, -0.128, 1], [0.66, -0.046], [0.56, -0.074, 1],
      [0.40, -0.010]].map(([t, z, tip]) => ({ y: ys + L2 * t, z: z * mix(1, k, 0.8), tip })), edge = [];
  torn.forEach((a, i) => { const b = torn[(i + 1) % torn.length],
        m = { y: mix(a.y, b.y, 0.5) - (a.tip || b.tip ? 0.012 : 0), z: mix(a.z, b.z, 0.5) * (a.tip || b.tip ? 0.84 : 1) };
        for (const t of [0, 0.25, 0.5, 0.75]) edge.push([0,
            1].map((q) => { const c0 = q ? 'z' : 'y', c1 = 2 * m[c0] - (a[c0] + b[c0]) / 2;
              return mix(mix(a[c0], c1, t), mix(c1, b[c0], t), t); })); });
  const flat = (y, z) => { let d = 9, in1 = false;
      for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) {
        const [ay, az] = edge[j], [by, bz] = edge[i], ey = by - ay, ez = bz - az,
        t = clamp(((y - ay) * ey + (z - az) * ez) / (ey * ey + ez * ez)), py = y - ay - ey * t, pz = z - az - ez * t;
        d = min(d, py * py + pz * pz); if ((az > z) !== (bz > z) && y < ey * (z - az) / ez + ay) in1 = !in1; }
      return d ** 0.5 * (in1 ? -1 : 1); };
  const cape = (x, y, z) => { const a = x - 0.016 * sin(y * 11 + abs(z) * 17) * soft(0.02, 0.13, abs(z)),
      h = mix(0.0085, 0.0058, soft(0.03, 0.12, abs(z))), R = 0.0046, u = flat(y, z) + R, v = abs(a) - h + R;
      return min(max(u, v), 0) + hypot(max(u, 0), max(v, 0)) - R;
    }, melt = (a, b, r) => { const h = max(r - abs(a - b), 0) / r; return min(a, b) - h * h * r / 4;
    }, whole = (x, y, z) => melt(sheath(x, y, z), cape(x, y, z), 0.014);
  const tips = torn.filter((q) => q.tip), arms = tips.map((q) => {
        const s = q.z < 0 ? -1 : 1, root = [0, q.y - abs(q.z) * 1.1 - 0.05, s * 0.02];
        return { s, root, pts: count(10, (i, t) => [0, mix(root[1], q.y, t), mix(root[2], q.z, t)]) }; });
  const lo = [-0.032, y0 - 0.012, min(...tips.map((q) => q.z)) - 0.02],
    hi = [0.032, max(...tips.map((q) => q.y)) + 0.02, max(...tips.map((q) => q.z)) + 0.02], e = 0.0128 * mix(1, k, 0.9),
    net = skinOf(whole, lo, hi, [e * 0.72, e, e]);
  const settle = (far, p, n = 3) => { let q = p; for (let i = 0; i < n; i++) q = plus(q, slope(far, q), -far(...q) * 0.9); return q;
    }, P = net.p.map((p) => settle(whole, p, 2)), N = P.map((p) => slope(whole, p)), X = [], T = [], Q = [];
  const rim = []; P.forEach((p) => { const d = max(sheath(...p), 0), m = soft(0.0015, 0.02, d), s1 = p[2] < 0 ? -1 : 1,
        y1 = min(p[1] - d * 0.9, ys + L2 * 0.999), q = clamp(1 + flat(p[1], p[2]) / 0.05),
        w1 = s1 > 0 ? F(clamp((y1 - ys) / L2)) : B(clamp((y1 - ys) / L2)),
        start = plus(p.map((v) => v * (1 - m)), [p[0] * (1 - q), y1, s1 * w1 * mix(0.45, 1, q)], m);
        rim.push(d > 0.006 && abs(flat(p[1], p[2])) < 0.002 ? s1 : 0); const s = settle(sheath, start, 4), t = clamp((s[1] - ys) / L2);
        T.push(s); X.push([clamp(d / 0.17) * m, t, d > 0.0015 ? 1.5 + s1 * 0.5 : 0, mix(H(t), 0.0052, soft(0.01, 0.06, d))]); });
  // the edge of the cape: corners that are close to the outline go exactly onto it, so the tears have clean lines
  P.forEach((p) => { if (sheath(...p) < 0.006 || abs(flat(p[1], p[2])) > 0.0072) return; let d = 9, to = p;
        for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) {
          const [ay, az] = edge[j], [by, bz] = edge[i], ey = by - ay, ez = bz - az,
          t = clamp(((p[1] - ay) * ey + (p[2] - az) * ez) / (ey * ey + ez * ez)), y = ay + ey * t, z = az + ez * t,
          q = hypot(p[1] - y, p[2] - z); if (q < d) { d = q; to = [0, y, z]; } }
        const mid = 0.016 * sin(to[1] * 11 + abs(to[2]) * 17) * soft(0.02, 0.13, abs(to[2]));
        p[0] = mid + clamp(p[0] - mid, -0.0016, 0.0016); p[1] = to[1]; p[2] = to[2]; });
  // the points get really sharp: the last bit is pulled out
  for (const a of arms) { const end = a.pts[9], way = unit(plus(end, a.pts[7], -1));
      P.forEach((p) => { const q = hypot(p[1] - end[1], p[2] - end[2]), f = clamp(1 - q / 0.034);
          if (f > 0) { p[1] += way[1] * 0.026 * f * f; p[2] += way[2] * 0.026 * f * f; p[0] *= 1 - 0.75 * f; } }); }
  // spread out evenly over the blade
  const by = P.map(() => new Set()); for (const q of net.f) for (const i of q) for (const j of q) if (i !== j) by[i].add(j);
  for (let pass = 0; pass < 12; pass++) { const was = T.map((v) => v);
      T.forEach((_, i) => { let c = [0, 0, 0]; for (const j of by[i]) c = plus(c, was[j], 1 / by[i].size);
          T[i] = settle(sheath, was[i].map((v, q) => mix(v, c[q], 0.6)), pass === 11 ? 3 : 1);
          if (rim[i]) { const t = clamp((T[i][1] - ys) / L2); T[i] = [0, T[i][1], wave(t) + rim[i] * (rim[i] > 0 ? F(t) : B(t))]; } });
    } T.forEach((v) => Q.push(slope(sheath, v, 0.0015)));
  G.raw({ kind: 'wave', paint: 'glow' }, { P, N, X, T, Q, I: net.f });
  // drops that fly off where the crests break
  const rnd = random(11); for (let i = 0; i < 9; i++) {
      const a = arms[[1, 1, 5, 2, 1, 4, 0, 3, 2][i]], tip = a.pts[6], r = mix(0.0045, 0.0125, rnd() ** 1.6),
      way = unit([(rnd() - 0.5) * 0.8, 0.3 + rnd() * 0.7, a.s * (0.5 + rnd())]), at = plus(tip, way, 0.03 + rnd() * 0.06),
      s = ball(r, 8, 6); G.raw({ kind: 'wave', paint: 'glow'
        }, { P: s.p.map((p) => plus(at, p)), N: s.p.map(unit), X: s.p.map(() => [1.0 + rnd() * 0, 0.9, 20 + i, r]),
          T: s.p.map((p) => plus(plus(a.pts[3], [0, 0, 0]), p, 0.02)), Q: s.p.map(unit), I: s.f.map(([x, y, z]) => [x, z, y]) }); }
  const point = [0, y0 + L, wave(1)];
  const last = T.reduce((a, b) => (b[1] > a[1] ? b : a));
  return { weight: 1.2, reach: { from: [0, y0, 0], to: point, r: 0.02 }, channel: { low: y0, long: L, thick: [0.0036, 0.0013]
      }, drips: { from: point, wide: [0, last[1] - 0.003, last[2]], others: ends, arms: arms.map((a) => a.pts[9]), amount: c.drip,
        size: 0.0068 } };
}

export { nocturne };
