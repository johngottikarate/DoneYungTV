// The other things to hold. The grip is on 0,0,0: +y goes out past the thumb, +z is where the knuckles point.
import { PI, abs, along, ball, bevel, block, circle, clamp, cos, count, curve, hoop, lathe, loft, max, mix, moved, plus, sin, soft, sqrt,
    sweep, tube, turned, unit } from './gear-kit.js';
import { dark, finish, glass, light, metal } from './gear-matter.js';
import { blade, grip } from './gear-blade.js';
import { nocturne } from './gear-sword.js';
import { put } from './gear-drips.js';

const HAND = {
  nocturne,
  bubble(G, c) {
    const k = c.size, L = 0.76 * k, y0 = 0.084,
      w = { leaf: along([[0, 0.021], [0.22, 0.0165], [0.66, 0.0285], [0.9, 0.0165], [1, 0.0005]]),
        straight: along([[0, 0.0235], [0.86, 0.0185], [0.95, 0.011], [1, 0.0005]]),
        curved: along([[0, 0.019], [0.7, 0.0225], [0.92, 0.014], [1, 0.0005]])
      }[c.blade], off = c.blade === 'curved' ? (t) => -0.10 * k * t * t : () => 0, thick = (t) => mix(0.0072, 0.0032, t);
    blade(G, finish(c, 'main', c.finish === 'glass' ? { dense: 0.3, bubbles: 1 } : { lit: 1 }),
        { from: y0, long: L, front: w, back: w, thick, half: [[1, 0.06, 1], [0.62, 0.7, 0.5], [0.42, 1, 0], [0, 1, 0]], off, rows: 26,
          flow: () => 0.6 });
    const inside = c.finish === 'glass'; for (const x of inside ? [0] : [-1, 1]) G.add(light({ core: 0.8, halo: 2.2 }),
        sweep(count(18, (i, t) => [x * thick(t * 0.9) * 1.0, y0 + L * t * 0.9, off(t * 0.9)]),
          (t) => circle(mix(0.0042, 0.0012, t), 6, mix(0.0016, 0.0007, t)), { up: [1, 0, 0] }));
    const silver = metal('second', 0.06), g = y0 - 0.012; // the guard is a wave of chrome with a drop of glass on each end
    for (const z of [-1, 1]) { G.add(silver, tube(curve([[0, g, 0], [0, g - 0.006, z * 0.03], [0, g + 0.004, z * 0.066],
                [0, g + 0.028, z * 0.086], [0, g + 0.042, z * 0.074]], 12), (t) => mix(0.0095, 0.0032, t), 8));
        G.add(light({ core: 0.5 }), ball(0.0042, 10, 7), { map: moved(0, g + 0.046, z * 0.070)
          }).add(glass('glow', { dense: 0.3 }), ball(0.0088, 10, 7), { map: moved(0, g + 0.046, z * 0.070) }); }
    G.add(silver, lathe(bevel([[0.014, 0.058], [0.0165, 0.064], [0.0215, g - 0.002], [0.0235, g + 0.006], [0.017, g + 0.014],
              [0.009, g + 0.018]], 0.002), 16), { map: (p) => [p[0] * 0.7, p[1], p[2] * 1.15] });
    grip(G, -0.058, 0.056, { paint: '#e9ece9', ends: silver });
      G.add(silver, lathe(bevel([[0.012, -0.06], [0.016, -0.066], [0.012, -0.072]], 0.0015), 18)).add(light({ core: 0.5 }),
        ball(0.0085, 12, 8), { map: moved(0, -0.085, 0)
        }).add(glass('glow', { dense: 0.3 }), ball(0.0175, 18, 12), { map: moved(0, -0.085, 0) });
    return { weight: 1.1, reach: { from: [0, y0, 0], to: [0, y0 + L, off(1)], r: 0.025 } };
  },
  sabre(G, c) {
    const k = c.size, L = 0.82 * k, y0 = 0.07, bend = c.curve * 0.19 * k, off = (t) => -bend * t ** 1.9 + 0.012 * sin(t * PI) * c.curve,
      wide = along([[0, 0.0172], [0.12, 0.0158], [0.72, 0.0155], [0.86, 0.0165], [0.95, 0.0105], [1, 0.0004]]),
      thick = (t) => mix(0.0038, 0.0015, t);
    const mat = finish(c, 'main', c.finish === 'glass' ? { dense: 0.3 } : { lit: 0.5 }),
      shape = [[1, 0.05, 1], [0.35, 0.72, 0.7], [0.18, 0.8, 0], [0.02, 0.42, 0], [-0.3, 0.38, 0], [-0.52, 0.45, 0], [-0.66, 1, 0],
        [-0.94, 1, 0], [-1, 0.75, 0.4]], ring = [...shape.map((p) => [p, 1]), ...shape.slice().reverse().map((p) => [p, -1])],
      tip = (t) => soft(1, 0.84, t);
    const ts = count(22, (i, t) => t); G.add(mat,
        loft(ts.map((t) => ring.map(([[z, h], x]) => { const flat = mix(0.9, h, 1) * mix(max(0.15, 1 - abs(z)), 1, tip(t));
                return [x * flat * thick(t), y0 + L * t, off(t) + z * wide(t)]; }))),
        { crease: 18, extra: (i, p) => { const r = ring[i % ring.length];
            return [1, r ? soft(0.5, 0, abs(r[0][0] + 0.25)) * tip(clamp((p[1] - y0) / L)) : 0, r ? r[0][2] : 0, 1]; } });
    if (c.power > 0) for (const x of [-1, 1]) G.add(light({ core: 0.4, halo: 1.3 }),
        sweep(count(14, (i, t) => { const q = 0.05 + t * 0.72; return [x * thick(q) * 0.42, y0 + L * q, off(q) - 0.14 * wide(q)]; }),
          circle(0.0011, 5, 0.0006), { up: [1, 0, 0] }));
    const silver = finish(c.finish === 'glass' ? { finish: 'chrome' } : c, 'main'),
      strap = [[0.0052, 0.0011], [0, 0.0018], [-0.0052, 0.0011], [-0.0052, -0.0008], [0.0052, -0.0008]];
    G.add(silver, lathe(bevel([[0.013, 0.052], [0.0165, 0.056], [0.0165, 0.064], [0.0125, 0.07], [0.006, 0.074]], 0.0014), 12),
        { map: (p) => [p[0] * 0.75, p[1], p[2] * 1.2] });
    if (c.guard === 'bow') { G.add(silver, sweep(curve([[0, 0.062, -0.008], [0, 0.063, 0.028], [0, 0.056, 0.058], [0, 0.03, 0.074],
                [0, -0.012, 0.076], [0, -0.05, 0.056], [0, -0.074, 0.016]], 16),
            (t) => strap.map(([a, b]) => [a * mix(1.9, 0.9, soft(0, 0.5, t)), b * 1.3]), { up: [0, 1, 0] }));
        for (const x of [-1, 1]) G.add(silver, tube(curve([[x * 0.004, 0.061, 0.016], [x * 0.03, 0.055, 0.036], [x * 0.032, 0.03, 0.056],
                [0, 0.006, 0.0755]], 9), 0.0023, 5)); G.add(silver,
          tube(curve([[0, 0.062, -0.006], [0, 0.064, -0.034], [0, 0.054, -0.052]], 6), (t) => mix(0.0048, 0.0032, t), 6)).add(silver,
          ball(0.0062, 8, 6), { map: moved(0, 0.053, -0.054) }); }
    else G.add(silver, lathe(bevel([[0.012, 0.066], [0.030, 0.062], [0.046, 0.050], [0.052, 0.036], [0.0545, 0.036], [0.049, 0.053],
              [0.032, 0.0655], [0.012, 0.0695]], 0.0008), 30), { map: (p) => [p[0] * 0.85, p[1], p[2] + 0.014] });
    grip(G, -0.056, 0.05, { paint: 'second', wire: silver, ends: silver });
      G.add(silver, lathe(bevel([[0.0125, -0.058], [0.0165, -0.064], [0.0175, -0.074], [0.011, -0.083], [0.0045, -0.085], [0.0045, -0.089],
              [0, -0.0905]], 0.0015), 12));
    return { weight: 1.0, reach: { from: [0, y0, 0], to: [0, y0 + L, off(1)], r: 0.02 } };
  },
  signal(G, c) {
    const k = c.size, low = -0.92 * k, high = 0.60 * k, silver = metal('second', 0.07), pole = finish(c, 'main');
    for (const [a, b] of [[low + 0.05, -0.095], [0.095, high]]) G.add(pole, lathe([[0.0118, a], [0.0122, (a + b) / 2], [0.0118, b]], 12));
      grip(G, -0.09, 0.09, { paint: '#1b1512', ends: silver });
    G.add(silver, lathe(bevel([[0, low], [0.006, low + 0.004], [0.011, low + 0.03], [0.0165, low + 0.045], [0.0165, low + 0.055],
              [0.0125, low + 0.064]], 0.0016), 12)); for (const y of [high * 0.42, high * 0.46, low * 0.55]) G.add(silver,
        lathe(bevel([[0.011, y - 0.006], [0.0155, y - 0.006], [0.0155, y + 0.006], [0.011, y + 0.006]], 0.002), 12));
    G.add(silver, lathe(bevel([[0.0118, high - 0.03], [0.0165, high - 0.022], [0.0135, high], [0.022, high + 0.02], [0.030, high + 0.030],
              [0.026, high + 0.040], [0.010, high + 0.045], [0, high + 0.046]], 0.002), 16)).add(light({ core: 0.5 }),
        hoop(0.0288, 0.0017, 20, 4), { map: moved(0, high + 0.0305, 0) });
    const top = high + 0.036, orb = (y, r) => G.add(light({ core: 0.9, halo: 2.6 }), ball(r * 0.34, 10, 7), { map: moved(0, y, 0)
        }).add(glass('main', { dense: 0.18, bubbles: 1 }), ball(r, 20, 12), { map: moved(0, y, 0) }); let end = top + 0.2;
    if (c.top === 'aerial') { for (const x of [-1, 1]) {
          const d = unit([x * 0.56, 1, 0]), at = (q) => plus([x * 0.012, top - 0.004, 0], d, q * k);
          for (const [a, b, r] of [[0, 0.15, 0.0042], [0.15, 0.27, 0.0031], [0.27, 0.37, 0.0021]]) G.add(silver,
            tube([at(a), at(b)], r, 6)); G.add(silver, ball(0.0095, 10, 7), { map: moved(...at(0.375))
            }).add(silver, ball(0.0098, 8, 6), { map: moved(...at(0)) }); } orb(top + 0.115 * k, 0.046 * k); end = top + 0.35 * k; }
    else if (c.top === 'ring') { const r = 0.115 * k, y = top + r + 0.004;
        G.add(silver, sweep(count(44, (i, t) => { const a = -PI / 2 + 0.0 + t * 2 * PI; return [cos(a) * r, y + sin(a) * r, 0];
              }).slice(0, 44), (t) => circle(mix(0.0092, 0.0028, soft(0.35, 1, abs(t * 2 - 1) < 0.0 ? 0 : 1 - abs(t * 2 - 1))), 9),
            { up: [0, 0, 1] })); orb(y, 0.05 * k); end = y + r; }
    else { const r = 0.125 * k, turn = turned(68, 0, 0),
        dish = [...count(9, (i, t) => [max(t * r, 0.0005), 0.048 * k * t * t]),
          ...count(9, (i, t) => [max((1 - t) * r, 0.0005), 0.048 * k * (1 - t) ** 2 - 0.003])], put = moved(0, top + 0.09 * k, 0.0, turn);
        G.add(silver, lathe(dish, 36), { map: put }).add(light({ core: 0.5 }), hoop(r, 0.0022, 44, 6),
          { map: (p) => put([p[0], p[1] + 0.047 * k, p[2]]) });
        for (let i = 0; i < 3; i++) { const a = i / 3 * 2 * PI + 0.5;
          G.add(silver, tube([[cos(a) * r * 0.9, 0.04 * k, sin(a) * r * 0.9], [0, 0.115 * k, 0]], 0.0015, 6), { map: put });
        } G.add(light({ core: 0.9, halo: 2 }), ball(0.011 * k, 12, 8), { map: (p) => put([p[0], p[1] + 0.115 * k, p[2]])
          }).add(silver, tube([[0, top, 0], [0, top + 0.085 * k, -0.005]], 0.0075, 10)); end = top + 0.2 * k; }
    return { weight: 1.6, reach: { from: [0, 0.1, 0], to: [0, end, 0], r: 0.03 } };
  },
  primetime(G, c) {
    const k = c.size, silver = metal('second', 0.08), shell = finish(c, 'main'), low = -0.34 * k, neck = 0.40 * k, W = 0.27 * k,
      H = 0.205 * k, mid = neck + H / 2 + 0.012, put = (p) => [p[0], p[1] + mid, p[2]], f = 0.105 * k;
    G.add({ kind: 'paint', paint: '#3a2317', rough: 0.3, wood: 1
        }, lathe([[0.0125, low + 0.02], [0.0142, -0.15], [0.0135, -0.08]], 14)).add({ kind: 'paint', paint: '#3a2317', rough: 0.3, wood: 1
        }, lathe([[0.0135, 0.08], [0.0138, 0.2], [0.0128, neck]], 14)); grip(G, -0.085, 0.085, { paint: '#1b1512', ends: silver });
    G.add(silver, lathe(bevel([[0, low - 0.02], [0.012, low - 0.018], [0.0195, low], [0.0195, low + 0.012], [0.0135, low + 0.026]], 0.003),
          14)).add(silver, lathe(bevel([[0.0125, neck - 0.075], [0.0175, neck - 0.07], [0.0175, neck - 0.02], [0.034, neck + 0.004],
              [0.034, neck + 0.016], [0.012, neck + 0.018]], 0.003), 16));
    // a cabinet that gets smaller to the back, where the tube is
    const slab = (w, h, r, z) => block(w, h, r, 5).map(([x, y]) => [x, y, z]), r0 = 0.03 * k;
    G.add(shell, loft([slab(W * 0.965, H * 0.955, r0, f - 0.002), slab(W * 0.99, H * 0.985, r0, f - 0.006), slab(W, H, r0, f - 0.016),
            slab(W, H, r0, -0.018 * k), slab(W * 0.985, H * 0.98, r0, -0.03 * k), slab(W * 0.80, H * 0.80, r0 * 0.9, -0.066 * k),
            slab(W * 0.60, H * 0.62, r0 * 0.8, -0.083 * k), slab(W * 0.57, H * 0.59, r0 * 0.7, -0.112 * k),
            slab(W * 0.53, H * 0.55, r0 * 0.6, -0.118 * k)]), { map: put, crease: 30 });
    // the front: a metal frame around a bulging screen, two knobs and a speaker
    const sw = W * 0.655, sh = H * 0.80, sx = W * 0.125,
      frame = (g, z) => block(sw + g, sh + g, 0.026 * k + g / 2, 5).map(([x, y]) => [x + sx, y, z]);
    G.add(silver, loft([frame(0.018, f - 0.004), frame(0.018, f + 0.003), frame(0.013, f + 0.006), frame(0.005, f + 0.005),
            frame(0, f - 0.001), frame(-0.002, f - 0.006)], { ends: false }), { map: put, crease: 50 });
    const n = 11, m = 8; G.add({ kind: 'screen', paint: 'glow', show: c.show
        }, loft(count(m, (j, v) => count(n, (i, u) => {
                const a = u * 2 - 1, b = v * 2 - 1, e = sqrt(1 - 0.10 * b * b), g = sqrt(1 - 0.10 * a * a);
                return [sx + a * sw / 2 * e, b * sh / 2 * g, f - 0.004 + 0.016 * k * (1 - a * a * 0.55 - b * b * 0.45)]; })),
          { loop: false, ends: false, uv: (i, j) => [i / (n - 1), j / (m - 1)] }), { map: put, crease: 90 });
    const px = -W * 0.355; for (const y of [0.30, 0.06]) {
        G.add(silver, lathe(bevel([[0.0185 * k, 0], [0.0185 * k, 0.004], [0.0125 * k, 0.006], [0.0115 * k, 0.018], [0, 0.019]], 0.0016),
            14), { map: (p) => put([px + p[0], y * H + p[2], f - 0.003 + p[1]])
          }).add(dark, lathe([[0.0005, 0.0195], [0.0016, 0.0195]], 4, { ends: true }),
          { map: (p) => put([px + p[0], y * H + 0.006 + p[2] * 3, f - 0.003 + p[1]]) }); }
    for (let i = 0; i < 5; i++) G.add(dark, loft([0,
            1].map((q) => block(0.046 * k, 0.0034 * k, 0.0015,
              2).map(([x, y]) => [px + x, y + (-0.14 - i * 0.055) * H, f - 0.004 + q * 0.0032]))), { map: put });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) G.add(dark,
        loft([0, 1].map((q) => block(0.0045, H * 0.42, 0.002,
              2).map(([x, y]) => [s * (W / 2 - 0.0008 + q * 0.0014), y, x + (-0.008 + i * 0.011) * k]))), { map: put });
    G.add(silver, lathe(bevel([[0.026 * k, 0], [0.024 * k, 0.008], [0.012 * k, 0.014], [0, 0.015]], 0.002), 14),
        { map: moved(0, mid + H / 2 - 0.002, 0) }); for (const x of [-1, 1]) {
        const d = unit([x * 0.75, 1, -0.12]), at = (q) => plus([x * 0.006, mid + H / 2 + 0.01, 0], d, q * k);
        G.add(silver, tube([at(0), at(0.085), at(0.0851), at(0.155)], (t) => (t < 0.5 ? 0.0027 : 0.0018), 7), { crease: 60
          }).add(silver, ball(0.0058, 10, 7), { map: moved(...at(0.158)) }); }
    return { weight: 4.5, reach: { from: [0, neck, 0], to: [0, mid + H / 2, 0], r: 0.14 * k } };
  },
};

export { HAND };
