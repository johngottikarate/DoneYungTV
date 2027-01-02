// Things on the face and on the back. They follow the skin and the clothes.
import { PI, abs, along, atan2, ball, bevel, block, clamp, cos, count, curve, hoop, hypot, lathe, loft, max, min, mix, plus, sin, soft,
    sweep, tube, unit } from './gear-kit.js';
import { finish, glass, leather, light, metal } from './gear-matter.js';
import { batWings } from './gear-gothic.js';
import { faceOf, skullOf } from './gear-fit.js';
import { put } from './gear-drips.js';

const FACE = {
  shades(G, c, body) {
    const J = body.joints.head, E = body.joints['eye.L'], fz = faceOf(body), S = skullOf(body), silver = metal('second', 0.08),
      lens = glass('main', { dense: 0.5, dark: c.dark, bend: 0.006 }), put = (p) => plus(p, J, -1);
    /** A place on the side of the head, `off` away from the skin. `y` and `z` are from the middle of the head. */
    const beside = (s, y, z, off) => { let x = 0.07;
      for (let i = 0; i < 8; i++) x = Math.sqrt(max(S.far(unit([s * x, y, z])) ** 2 - y * y - z * z, 1e-6));
      return [s * (x + off), S.c[1] + y, S.c[2] + z]; };
    const bent = c.shape === 'wrap' ? 6.2 : 2.4, W = c.shape === 'wrap' ? 0.069 : 0.060; let ahead = -9;
      for (let x = -W + 0.008; x <= W - 0.008; x += 0.004) for (let y = -0.02; y <= 0.016;
        y += 0.004) if (abs(x) > 0.014 || y > -0.004) ahead = max(ahead, fz(x, E[1] + y) + bent * x * x);
      ahead += c.shape === 'wrap' ? 0.004 : 0.007; const z = (x, y = 0) => ahead - bent * x * x + y * 0.10;
    // one piece of glass, with room for the nose
    if (c.shape === 'wrap') { const high = (x) => 0.0195 - 4.2 * x * x * 0.35,
        low = (x) => -(0.0045 + 0.0215 * soft(0.005, 0.024, abs(x))) * mix(1, 0.55, soft(0.030, W * 1.1, abs(x)));
      G.add(lens, loft(count(41, (i, t) => { const x = mix(-W, W, t), a = low(x), b = high(x), m = 5;
                return [...count(m, (j, v) => { const y = mix(a, b, v); return [x, E[1] + y, z(x, y) + 0.003 * sin(v * PI)]; }),
                  ...count(m, (j, v) => { const y = mix(b, a, v); return [x, E[1] + y, z(x, y) + 0.003 * sin(v * PI) - 0.0024]; })]; })),
          { map: put, crease: 50 });
      G.add(silver, sweep(count(33, (i, t) => { const x = mix(-W, W, t), y = high(x); return [x, E[1] + y + 0.0012, z(x, y) - 0.0008]; }),
            block(0.0052, 0.0044, 0.0015, 3), { up: [0, 1, 0] }), { map: put });
        if (c.power > 0) G.add(light({ core: 0.5, halo: 0.9 }),
          tube(count(33, (i, t) => { const x = mix(-W * 0.96, W * 0.96, t), y = high(x); return [x, E[1] + y - 0.0016, z(x, y) + 0.0016];
              }), 0.0008, 5), { map: put }); }
    else for (const s of [-1, 1]) { const o = [s * 0.0325, E[1] - 0.003], r = 0.0245,
        at = (p) => { const x = o[0] + p[0], y = -0.003 + p[2]; return put([x, E[1] + y, z(x, y) + p[1]]); };
        G.add(lens, lathe([[0, 0.0022], [r * 0.5, 0.0018], [r, 0], [r, -0.0016], [r * 0.5, -0.0002], [0, 0.0002]].reverse(), 30),
          { map: at, crease: 60 }).add(silver, hoop(r, 0.0017, 40, 7), { map: at });
        if (s > 0) G.add(silver, tube(curve([[-0.0095, E[1] + 0.004, z(0.0095, 0.004)], [0, E[1] + 0.0085, z(0) + 0.002],
                [0.0095, E[1] + 0.004, z(0.0095, 0.004)]], 11), 0.0017, 7), { map: put });
        if (c.power > 0) G.add(light({ core: 0.5, halo: 0.9 }), hoop(r - 0.002, 0.0008, 36, 5), { map: (p) => at([p[0], p[1] + 0.001, p[2]])
          }); }
    for (const s of [-1, 1]) { const y = c.shape === 'wrap' ? 0.0125 : 0.004, w = c.shape === 'wrap' ? W - 0.001 : 0.0575;
        G.add(silver, sweep(curve([[s * w, E[1] + y, z(w, y) - 0.001], [s * (w + 0.006), E[1] + y, z(w, y) - 0.016],
                // along the head, over the ear, and down behind it
                beside(s, E[1] - S.c[1] + y - 0.001, 0.036, 0.0035), beside(s, E[1] - S.c[1] + mix(y, 0.011, 0.5), 0.008, 0.0035),
                beside(s, E[1] - S.c[1] + 0.0105, -0.02, 0.0035), beside(s, E[1] - S.c[1] + 0.002, -0.042, 0.0015)], 28),
            (t) => block(mix(0.0068, 0.0038, t), 0.0024, 0.0009, 3).map(([a, b]) => [b, a]), { up: [0, 1, 0] }), { map: put }); }
    return { bone: 'head', weight: 0.05 };
  },
  mask(G, c, body) {
    const J = body.joints.head, E = body.joints['eye.L'], f = body.face,
      full = f.z.map((_, i) => { let m = -1; const u = i % f.w, v = Math.floor(i / f.w);
          for (let y = -3; y < 4; y++) for (let x = -3; x < 4;
            x++) if (x * x + y * y < 11 && u + x >= 0 && u + x < f.w && v + y >= 0 && v + y < f.h) m = max(m,
            f.z[(v + y) * f.w + u + x] - (x * x + y * y) * 0.00022); return m; }), fz0 = faceOf({ face: { ...f, z: full } }),
      S = skullOf(body), put = (p) => plus(p, J, -1), cat = c.shape === 'cat', eye = [E[0] + 0.001, 0.0];
    const fz1 = (x, y) => { let m = 0, w = 0;
        for (let i = -3; i < 4; i++) for (let j = -3; j < 4; j++) {
          const q = Math.exp(-(i * i + j * j) / 5), v = fz0(x + i * 0.0035, E[1] + y + j * 0.0035); if (v < S.c[2] - 0.02) continue;
          m += v * q; w += q; } return w ? m / w : S.c[2] + 0.03;
      }, fz = (x, y) => (x > 0.066 ? fz1(0.066, y) - (x - 0.066) * 0.85 - (x - 0.066) ** 2 * 9 : fz1(x, y));
    const outline = curve([[0, 0.016], [0.018, 0.027], [0.042, 0.031],
          ...(cat ? [[0.062, 0.040], [0.083, 0.062], [0.079, 0.028]] : [[0.064, 0.027], [0.078, 0.018]]), [0.074, -0.002], [0.060, -0.019],
          [0.040, -0.028], [0.021, -0.024], [0.011, -0.030], [0, -0.034]], 64),
      hole = (a) => { const q = 1 / hypot(cos(a) / 0.0188, sin(a) / (sin(a) > 0 ? 0.0112 : 0.0092));
        return [eye[0] + cos(a) * q, eye[1] + sin(a) * q + 0.10 * cos(a) * q]; };
    const ray = (a) => { let best = 9; const dx = cos(a), dy = sin(a); const all = [...outline, outline[0]];
        for (let i = 0; i < all.length - 1; i++) { const [x1, y1] = [all[i][0] - eye[0], all[i][1] - eye[1]],
          [x2, y2] = [all[i + 1][0] - eye[0], all[i + 1][1] - eye[1]], ex = x2 - x1, ey = y2 - y1, det = ex * dy - ey * dx;
          if (abs(det) < 1e-12) continue; const t = (ex * y1 - ey * x1) / det, u = (dx * y1 - dy * x1) / det;
          if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = min(best, t); } return [eye[0] + dx * best, eye[1] + dy * best]; };
    const n = 32, m = 5, at = (a, v, lift) => {
        const p = hole(a), q = ray(a), x = mix(p[0], q[0], v), y = mix(p[1], q[1], v), d = 0.0042 + 0.0022 * sin(PI * v) + lift;
        return [x, y, d]; };
    for (const s of [-1, 1]) { const sheet = (lift, rows = m) => count(rows,
          (j, v) => count(n, (i) => { const [x, y, d] = at(i / n * 2 * PI + 0.05, v, lift), far = max(x - 0.064, 0);
              return put([s * (x - (x < 0.0006 ? 0.0006 : 0)), E[1] + y, fz(x, y) + d - far * 0]); }));
      const front = sheet(0.0012), back = sheet(-0.0016, 3);
        G.add(finish(c), loft([...front, ...back.reverse()], { ring: true }), { crease: 50 });
        G.add(metal('second', 0.1), tube(front[0].map((p) => plus(p, [0, 0, 0.0001])), 0.0011, 4, { ring: true, fixed: true, up: [0, 0, 1]
            })); G.add(light({ core: 0.5, halo: 1 }), tube(count(n,
              (i) => { const h = hole(i / n * 2 * PI + 0.05), x = eye[0] + (h[0] - eye[0]) * 1.11, y = eye[1] + (h[1] - eye[1]) * 1.11,
                d = 0.0068; return put([s * x, E[1] + y, fz(x, y) + d]); }), 0.0008, 4, { ring: true, fixed: true, up: [0, 0, 1] }));
      const edge = count(n, (i) => at(i / n * 2 * PI + 0.05, 1, 0.0006)).map(([x, y, d]) => [x, y, d]).filter(([x]) => x > 0.0008);
        let cutAt = 0, widest = 0; edge.forEach((p, i) => { const g = i ? hypot(p[0] - edge[i - 1][0], p[1] - edge[i - 1][1]) : 0;
            if (g > widest && p[0] < 0.03) { widest = g; cutAt = i; } }); const run = [...edge.slice(cutAt), ...edge.slice(0, cutAt)];
        G.add(metal('second', 0.1), tube(run.map(([x, y, d]) => put([s * x, E[1] + y, fz(x, y) + d])), 0.0014, 4)); }
    const y = E[1] - S.c[1] + 0.012, half = (s) => count(14,
        (i, t) => { const az = mix(0.86, PI, t), d = [sin(az), y / 0.1, cos(az)], u = unit(d), r = S.far(u) + 0.0035;
          return put([s * u[0] * r, S.c[1] + u[1] * r, S.c[2] + u[2] * r]); });
      for (const s of [-1, 1]) G.add(leather('#17120f'),
        sweep(half(s), [[0.005, 0.0012], [-0.005, 0.0012], [-0.005, -0.0008], [0.005, -0.0008]],
          { fixed: true, up: (i) => { const az = mix(0.86, PI, i / 13); return [s * sin(az), 0, cos(az)]; } }));
    return { bone: 'head', weight: 0.05, cover: { kind: 'strap', y } };
  },
};

const BACK = {
  wings(G, c, body) {
    const J = body.joints.spine01, k = c.size, b = body.back,
      zs = (x, y) => b.z[clamp(Math.round((y - b.y) / b.step), 0, b.h - 1) * b.w + clamp(Math.round((x - b.x) / b.step), 0, b.w - 1)],
      y0 = J[1] + 0.05, z0 = min(...[-0.04, 0, 0.04].flatMap((x) => [-0.04, 0, 0.04].map((y) => zs(x, y0 + y)))) - 0.004,
      silver = metal('second', 0.09), put = (p) => plus(p, J, -1);
    G.add(silver, loft([[0.030, 0.052, 0.002], [0.030, 0.052, -0.006], [0.025, 0.046, -0.011],
            [0.010, 0.030, -0.014]].map(([w, h, z]) => block(w * 2, h * 2, w * 0.8, 6).map(([x, y]) => [x, y0 + y, z0 + z]))), { map: put
        }).add(light({ core: 0.5 }), ball(0.011, 14, 9), { map: (p) => put([p[0], y0 + p[1] * 1.6, z0 - 0.014 + p[2] * 0.5]) });
    if (c.style === 'gothic') { batWings(G, c, { put, root: [0, y0, z0 - 0.010] }); return { bone: 'spine01', weight: 0.8, swing: 0.5 }; }
    const plan = c.shape === 'butterfly' ? [{
          up: 0.72, long: 0.50, wide: along([[0, 0.02], [0.3, 0.13], [0.72, 0.26], [0.93, 0.17], [1, 0.03]]), share: 0.36, arch: 0.10,
          y: 0.02 }, { up: -0.50, long: 0.34, wide: along([[0, 0.02], [0.4, 0.16], [0.8, 0.19], [1, 0.03]]), share: 0.45, arch: -0.05,
          y: -0.02 }] : [{ up: 0.50, long: 0.66, wide: along([[0, 0.014], [0.25, 0.06], [0.7, 0.115], [0.93, 0.075], [1, 0.012]]),
          share: 0.26, arch: 0.05, y: 0.025 }, { up: -0.06, long: 0.54,
          wide: along([[0, 0.014], [0.25, 0.07], [0.62, 0.12], [0.92, 0.07], [1, 0.012]]), share: 0.3, arch: 0.02, y: -0.02 }];
    plan.forEach((w, q) => { for (const s of [-1, 1]) {
            const L = w.long * k, back = 0.46 + q * 0.16, root = [s * 0.022, y0 + w.y, z0 - 0.010 - q * 0.004],
            more = { sway: { at: put(root), side: s, deg: 5 - q, hz: 0.33, late: q * 0.22 } }, ca = cos(w.up), sa = sin(w.up);
      const at = (t, v, lift = 0) => { const u = t * L, r = w.wide(t) * k, h = (w.share - v) * r + w.arch * k * sin(t * PI * 0.8),
          x = u * ca - h * sa, y = u * sa + h * ca, out = lift + 0.018 * k * sin(v * PI) * sin(t * PI) - 0.05 * k * t * t;
          return put([root[0] + s * (x * cos(back) ), root[1] + y, root[2] - x * sin(back) + out]); };
      G.add(glass('main', { dense: 0.16, bend: 0.014, bubbles: -1, sheet: 1 }),
          loft(count(23, (i, t) => count(5, (j, v) => at(t, v))), { loop: false, ends: false, uv: (i, j) => [j / 22, i / 4] }),
          { crease: 181, more }); const vein = (f, r, n = 9, m = 3) => G.add(silver,
          tube(count(n, (i, t) => f(t)), (t) => mix(r, r * 0.3, t), m), { more, crease: 181 });
      vein((t) => at(t, 0), 0.0048 * k, 16, 4); vein((t) => at(t, 1), 0.0017 * k, 16);
        for (const v of [0.25, 0.5, 0.76]) vein((t) => at(t * 0.97, mix(0.1, v, soft(0, 0.3, t))), 0.0024 * k);
        for (let i = 1; i < 5; i++) vein((t) => at(0.18 * i + 0.12 + t * 0.05, t), 0.0011 * k, 4);
        G.add(light({ core: 0.7, halo: 1.2 }), ball(0.0045 * k, 8, 6), { map: (p) => plus(at(0.985, 0.05), p), more }); } });
    return { bone: 'spine01', weight: 0.8, swing: 0.5 };
  },
  tanks(G, c, body) {
    const J = body.joints.spine01, k = c.size, b = body.back,
      zs = (x, y) => b.z[clamp(Math.round((y - b.y) / b.step), 0, b.h - 1) * b.w + clamp(Math.round((x - b.x) / b.step), 0, b.w - 1)],
      r = 0.056 * k, H = 0.29 * k, y0 = J[1] - 0.08, gap = 0.064 * k; let z0 = 9;
      for (let x = -0.1; x <= 0.1; x += 0.02) for (let y = -H / 2; y <= H / 2; y += 0.02) z0 = min(z0, zs(x, y0 + y)); z0 -= r + 0.014;
      const metalic = finish(c), silver = metal('main', 0.1), strap = leather('second'), put = (p) => plus(p, J, -1);
    for (const s of [-1, 1]) { const at = (p) => put([s * gap + p[0], y0 + p[1], z0 + p[2]]), e = H / 2;
      G.add(metalic, lathe(bevel([[0, -e - 0.040 * k], [r * 0.55, -e - 0.036 * k], [r * 0.92, -e - 0.018 * k], [r * 1.05, -e],
                [r * 1.05, -e + 0.012], [r * 0.94, -e + 0.014]], 0.003), 14), { map: at
          }).add(metalic, lathe(bevel([[r * 0.94, e - 0.014], [r * 1.05, e - 0.012], [r * 1.05, e], [r * 0.92, e + 0.018 * k],
                [r * 0.5, e + 0.034 * k], [0.011, e + 0.036 * k], [0.011, e + 0.052 * k], [0.016, e + 0.054 * k], [0.016, e + 0.062 * k],
                [0, e + 0.064 * k]], 0.003), 14), { map: at });
      G.add({ kind: 'fill', paint: 'glow', water: 1
          }, lathe([[0, -e + 0.012], [r * 0.86, -e + 0.012], [r * 0.86, mix(-e, e, c.full)], [0, mix(-e, e, c.full)]], 20), { map: at
          }).add(glass('#ffffff', { dense: 0.05, bend: 0.01, bubbles: 1 }),
          lathe([[r * 0.95, -e + 0.010], [r * 0.95, 0], [r * 0.95, e - 0.010]], 20, { ends: false }), { map: at, crease: 181 });
      for (const y of [-0.3, 0.3]) G.add(silver,
          lathe(bevel([[r * 0.95, y * H - 0.006], [r * 1.03, y * H - 0.006], [r * 1.03, y * H + 0.006], [r * 0.95, y * H + 0.006]], 0.0018),
            14, { ends: false }), { map: at }); G.add(metal('#2a2f33', 0.35),
          tube(curve([[s * gap, y0 + e + 0.058 * k, z0], [s * gap * 0.9, y0 + e + 0.085 * k, z0 + 0.006],
                [s * gap * 0.3, y0 + e + 0.082 * k, z0 + 0.004], [0, y0 + e + 0.05 * k, z0 + 0.002]], 9), 0.0052, 6), { map: put }); }
    G.add(silver, lathe(bevel([[0, -0.02], [0.013, -0.018], [0.013, 0.018], [0, 0.02]], 0.003), 14),
        { map: (p) => put([p[0], y0 + H / 2 + 0.035 * k + p[1], z0 + 0.002 + p[2]])
        }).add(strap, loft([0, 1].map((q) => block(0.15, H * 0.92, 0.03, 3).map(([x, y]) => [x, y0 + y, z0 + r + 0.002 + q * 0.011]))),
        { map: put });
    // over the shoulder, along the clothes
    const l = body.loops; for (const s of [-1, 1]) {
        const col = l.x.indexOf(s * 0.09), far = count(l.n, (i) => l.r[col * l.n + i]), pts = [];
        for (let i = -4; i <= 21; i++) { const m = [-2, -1, 0, 1, 2].map((q) => far[(i + q + l.n) % l.n]).filter((v) => v > 0.02),
          q = m.reduce((t, v) => t + v, 0) / m.length, a = i / l.n * 2 * PI, t = (i + 4) / 25;
          pts.push({ p: [s * mix(0.105, 0.085, sin(PI * t)), l.c[0] + sin(a) * (max(q, far[(i + l.n) % l.n]) + 0.005),
                l.c[1] + cos(a) * (max(q, far[(i + l.n) % l.n]) + 0.005)], a }); }
      G.add(strap, sweep(pts.map((q) => q.p), [[0.018, 0.0022], [-0.018, 0.0022], [-0.018, -0.0018], [0.018, -0.0018]],
            { fixed: true, up: (i) => [0, sin(pts[i].a), cos(pts[i].a)] }), { map: put });
        const w = body.belt ?? { y: J[1] - 0.05, z: J[2] + 0.04, r: Array(37).fill(0.16)
        }, a0 = atan2(0.105, 0.11), way = count(10, (i, t) => {
            const a = mix(a0, PI - 0.55, t), g = (a / (2 * PI)) * (w.r.length - 1), i0 = Math.floor(g),
            q = mix(w.r[i0], w.r[i0 + 1], g - i0) + 0.005 + 0.012 * sin(PI * clamp(t / 0.5));
            return { a, p: [s * sin(a) * q, mix(pts[0].p?.[1] ?? pts[0][1], w.y - 0.02, soft(0, 0.55, t)), w.z + cos(a) * q] }; });
        G.add(strap, sweep([pts[0].p, ...way.slice(1).map((q) => q.p)],
            [[0.012, 0.002], [-0.012, 0.002], [-0.012, -0.0018], [0.012, -0.0018]],
            { fixed: true, up: (i) => [s * sin(way[i].a), 0, cos(way[i].a)] }), { map: put });
        for (const d of [pts[5], pts[0]])  G.add(silver,
          loft([0, 1].map((q) => block(0.046, 0.030, 0.006,
                4).map(([x, y]) => plus([d.p[0] + x, d.p[1] + y * cos(d.a), d.p[2] - y * sin(d.a)], [0, sin(d.a), cos(d.a)],
                  0.0015 + q * 0.0045)))), { map: put }); }
    return { bone: 'spine01', weight: 3 };
  },
};

export { BACK, FACE };
