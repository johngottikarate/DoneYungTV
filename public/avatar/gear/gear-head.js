// Things on the head. Every one fits any skull, and says what it does to the hair (`cover`).
import { PI, abs, along, ball, bevel, block, circle, cos, count, curve, hoop, hypot, lathe, loft, max, min, mix, moved, plus, sin, soft,
    sqrt, sweep, tube, turned, unit } from './gear-kit.js';
import { dark, finish, glass, leather, light, metal } from './gear-matter.js';
import { gate, spine, thornCrown } from './gear-gothic.js';
import { aerial, faceOf, most, skullOf } from './gear-fit.js';
import { put } from './gear-drips.js';

const HEAD = {
  dome(G, c, body) {
    const J = body.joints.neck01, S = skullOf(body), C = [0, S.c[1] - 0.014, S.c[2] + 0.014], off = plus(S.c, C, -1),
      R = (most(S.pts.filter((q) => q.el > -0.9), (q) => hypot(...plus(q.p, off))) + 0.02) * c.size, r = max(0.108, R * 0.66),
      low = -sqrt(R * R - r * r), put = moved(...plus(C, J, -1)), silver = metal('second', 0.07), a0 = Math.acos(low / R);
    G.add(glass('main', { dense: 0.07, bend: 0.012 }),
        lathe(count(14, (i, t) => { const a = a0 * (1 - t); return [max(sin(a) * R, 0), cos(a) * R]; }), 30, { ends: false }),
        { map: put, crease: 181 });
    G.add(silver, lathe(bevel([[r - 0.006, low + 0.008], [r + 0.004, low + 0.010], [r + 0.011, low + 0.002], [r + 0.011, low - 0.012],
              [r + 0.018, low - 0.017], [r + 0.018, low - 0.026], [r - 0.004, low - 0.028], [r - 0.006, low + 0.008]], 0.0024), 36),
        { map: put }).add(light({ core: 0.4, halo: 1.2 }), hoop(r + 0.0112, 0.0022, 40, 5),
        { map: (p) => put([p[0], p[1] + low - 0.005, p[2]]) });
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * 2 * PI, x = sin(a) * (r + 0.0175), z = cos(a) * (r + 0.0175);
        G.add(silver, lathe(bevel([[0.0052, 0], [0.0048, 0.0032], [0, 0.0046]], 0.001), 6),
          { crease: 25, map: (p) => put([x + sin(a) * p[1] + cos(a) * p[0], low - 0.0215 + p[2], z + cos(a) * p[1] - sin(a) * p[0]]) }); }
    if (c.style === 'diver') { for (const b of [-0.62, 0.62]) G.add(silver,
          tube(count(26, (i, t) => { const a = mix(a0, -a0, t), q = R + 0.004;
                return [sin(b) * sin(a) * q * 0.9, cos(a) * q, sin(a) * q * sqrt(1 - (sin(b) * 0.9) ** 2)]; }), 0.0036, 8), { map: put });
        G.add(silver, hoop(R + 0.004, 0.0036, 56, 8), { map: (p) => put([p[0], p[1], p[2]]) }); }
    if (c.extra === 'aerial') aerial(G, silver, put([0, R, 0]));
    return { bone: 'neck01', weight: 1, cover: { kind: 'bubble', c: C, r: R - 0.006, low: low + 0.01 } };
  },
  knight(G, c, body) {
    const J = body.joints.head, S = skullOf(body), fz = faceOf(body), nose = most(body.face.z, (z) => z) - S.c[2],
      side = most(S.pts.filter((q) => q.el > -0.5), (q) => abs(q.p[0])) + 0.011, top = most(S.pts, (q) => q.p[1]) + 0.017,
      front = nose + 0.018, rear = most(S.pts.filter((q) => q.el > -0.3), (q) => -q.p[2]) + 0.015, n = 2.25, low = -0.122;
    const shell = (az, y, k = 1) => { const z = cos(az) > 0 ? front : rear, e = (abs(sin(az)) / side) ** n + (abs(cos(az)) / z) ** n,
        up = y > 0 ? max(1 - (y / top) ** 2.05, 0) ** (1 / 2.05) :
        1 - 0.19 * soft(0.02, low, y) * (cos(az) > 0 ? mix(1, 0.2, soft(0.1, 0.9, cos(az))) : mix(1, 0.35, soft(0, 0.8, -cos(az)))) +
        0.10 * soft(-0.07, -0.125, y) * soft(0.2, -0.9, cos(az)), ridge = 1 + 0.028 * Math.exp(-((az / 0.1) ** 2)) * soft(low, 0, y),
        q = up * ridge * k / e ** (1 / n); return [sin(az) * q, y, cos(az) * q]; };
    const put = moved(...plus(S.c, J, -1)), old = c.style === 'gothic',
      plate = old && c.finish !== 'glass' ? metal('main', 0.34, { aged: 2 }) :
      finish(c, 'main', c.finish === 'glass' ? { dense: 0.3 } : {}), trim = old ? metal('main', 0.3, { aged: 2 }) : metal('main', 0.06),
      brow = 0.036, gap = along([[low, 0.17], [-0.085, 0.24], [-0.045, 0.66], [-0.02, 0.80], [brow, 0.80]]),
      bottom = (az) => mix(low, -0.112, soft(0.5, 2.4, abs(az)));
    const bowl = (k) => count(11, (i, t) => { const y = top * sin(mix(Math.asin(brow / top), PI / 2, t)) * (k < 1 ? 0.985 : 1);
          return count(32, (j) => shell(j / 32 * 2 * PI - PI, t === 1 ? top * 0.99999 * (k < 1 ? 0.985 : 1) : y, k)); }),
      skirt = (k) => count(7, (i, v) => count(29, (j, u) => {
            const end = bottom(mix(gap(low), PI, 1 - abs(u * 2 - 1))), y = mix(brow, end, v), g = gap(y);
            return shell(g + u * 2 * (PI - g), y, k); }));
    const edges = (i, p, [u, v]) => [1, 0, max(soft(0.05, 0, min(u, 1 - u)), soft(0.9, 1, v)) * 0.9, 1];
    G.add(plate, loft(bowl(1), { ends: false }), { map: put, crease: 60
        }).add(plate, loft(skirt(1), { loop: false, ends: false }), { map: put, crease: 60, extra: old ? edges : null });
    if (c.finish !== 'glass') G.add(dark, loft(bowl(0.962).filter((_, i) => i % 2 === 0), { ends: false }), { map: put, crease: 90
        }).add(dark, loft(skirt(0.962).filter((_, i) => i % 2 === 0), { loop: false, ends: false }), { map: put, crease: 90 });
    const edge = (k, inset = 0) => [...count(13, (i, t) => { const y = mix(bottom(0.2), brow, t); return shell(-gap(y) + inset, y, k); }),
        ...count(9, (i, t) => shell(mix(-gap(brow) + inset, gap(brow) - inset, (i + 1) / 10), brow - inset * 0.06, k)),
        ...count(13, (i, t) => { const y = mix(brow, bottom(0.2), t); return shell(gap(y) - inset, y, k); })];
    G.add(trim, tube(edge(0.995), 0.0036, 5), { map: put
        }).add(trim, tube(count(34, (i, t) => { const g = gap(low), az = g + t * 2 * (PI - g);
              return shell(az, bottom(az > PI ? 2 * PI - az : az), 0.995); }), 0.0036, 5), { map: put });
    G.add(trim, sweep(count(36, (i) => shell(i / 36 * 2 * PI, brow + 0.006, 1.004)),
          [[0.0085, 0], [0.0075, 0.0022], [-0.0075, 0.0022], [-0.0085, 0], [0, -0.003]],
          { ring: true, fixed: true, up: (i) => { const a = i / 36 * 2 * PI; return [sin(a), 0, cos(a)]; } }), { map: put, crease: 30 });
    for (let i = 0; i < 12; i += old ? 2 : 1) { const a = mix(0.5, 2 * PI - 0.5, i / 11), p = shell(a, brow + 0.006, 1.03);
        G.add(metal('main', 0.16), ball(0.0031, 5, 3), { map: (q) => put(plus(p, q)) }); }
    const tools = { put, shell, gap, brow, low, top, front, rear }; if (c.visor === 'bars') gate(G, c, tools);
      if (c.crest === 'spine') spine(G, c, tools);
    if (c.visor !== 'open') { const last = c.visor !== 'eyes' ? low + 0.004 : -0.046, m = c.visor !== 'eyes' ? 8 : 6;
        G.add(glass('second', { dense: 0.6, dark: 0.62, bend: 0.01, sheet: 1 }),
          loft(count(m, (i, v) => { const y = mix(brow + 0.002, last, v), g = gap(y) + 0.03;
                return count(13, (j, u) => shell(mix(-g, g, u), y, 0.965)); }), { loop: false, ends: false }), { map: put, crease: 181 });
        if (c.visor === 'eyes') G.add(trim, tube(count(15, (i, t) => shell(mix(-gap(last), gap(last), t), last, 0.967)), 0.0028, 7),
          { map: put }); }
    if (c.power > 0) G.add(light({ core: 0.5, halo: 1.3 }), tube(edge(0.985, 0.05), 0.0011, 4), { map: put });
    if (c.crest === 'fin') { const line = count(19,
          (i, t) => { const a = mix(0.50, PI - 0.30, t), q = cos(a) > 0 ? front : rear;
            const e = (sin(a) / top) ** 2.05 + (abs(cos(a)) / q) ** 2.05, r = 1 / e ** (1 / 2.05);
            return { a, p: [0, sin(a) * r, cos(a) * r] }; }), tall = (t) => 0.003 + 0.046 * sin(PI * t ** 0.9) ** 0.9 * (0.45 + 0.75 * t);
      G.add(c.finish === 'glass' ? metal('second', 0.1) : finish(c),
          loft(line.map(({ a, p }, i) => { const t = i / 18, h = tall(t), o = [0, sin(a + 0.25 * t), cos(a + 0.25 * t)], w = 0.0046;
                return [[w, -0.004], [w * 0.8, h * 0.35], [w * 0.4, h * 0.85], [0, h], [-w * 0.4, h * 0.85], [-w * 0.8, h * 0.35],
                  [-w, -0.004]].map(([x, y]) => plus([x, p[1], p[2]], o, y)); })), { map: put, crease: 50 });
      if (c.power > 0) G.add(light({ core: 0.5, halo: 1.2 }),
          tube(line.map(({ a, p }, i) => plus(p, [0, sin(a + 0.25 * i / 18), cos(a + 0.25 * i / 18)], tall(i / 18))), 0.0011, 4), { map: put
          }); }
    if (c.crest === 'horns') for (const s of [-1, 1]) { const o = shell(s * 1.35, 0.062, 1);
        G.add({ kind: 'paint', paint: 'second', rough: 0.35
          }, sweep(curve([[0, 0, 0], [0.034, 0.010, 0.004], [0.066, 0.040, 0.014], [0.074, 0.084, 0.030],
                [0.058, 0.122, 0.050]].map(([x, y, z]) => [o[0] + s * x - s * 0.012, o[1] + y, o[2] + z]), 18),
            (t) => circle(mix(0.0175, 0.0008, t ** 0.85) * (1 + 0.06 * sin(t * 60)), 10)), { map: put
          }).add(trim, hoop(0.0185, 0.0036, 20, 6), { map: (p) => { const q = turned(0, 0, s * -78)(p);
              return put([o[0] + q[0] - s * 0.001, o[1] + q[1] + 0.001, o[2] + q[2]]); } }); }
    return { bone: 'head', weight: 1.5, cover: {
          kind: 'shell', side, top, front, rear, low, brow, gap: gap(brow), solid: c.finish !== 'glass',
          rim: count(37, (i, t) => { const p = shell(max(t * PI, gap(low)), bottom(t * PI), 0.93); return [p[1], hypot(p[0], p[2])]; }) } };
  },
  crown(G, c, body) {
    const J = body.joints.head, S = skullOf(body), k = c.size, y = 0.056, at = S.pts.filter((q) => q.p[1] > y - 0.02 && q.p[1] < y + 0.03),
      a = most(at, (q) => abs(q.p[0])) + 0.007, f = most(at, (q) => q.p[2]) + 0.007, b = most(at, (q) => -q.p[2]) + 0.007,
      put = moved(...plus(S.c, J, -1)), silver = metal('second', 0.07), lean = (az) => y + 0.012 * cos(az);
    const on = (az, o = 0) => [sin(az) * (a + o), lean(az), cos(az) * ((cos(az) > 0 ? f : b) + o)],
      out = (i, n) => { const az = i / n * 2 * PI; return unit([sin(az) / a, 0, cos(az) / (cos(az) > 0 ? f : b)]); };
    if (c.style === 'gothic') { thornCrown(G, c, { put, on, away: (az) => unit([sin(az) / a, 0, cos(az) / (cos(az) > 0 ? f : b)]) });
        return { bone: 'head', weight: 0.4, cover: { kind: 'band', y, tilt: 0.012 } }; }
    G.add(silver, sweep(count(40, (i) => on(i / 40 * 2 * PI)),
          [[0.0105, 0.0012], [0.0085, 0.0034], [0.0015, 0.0022], [-0.0015, 0.0022], [-0.0085, 0.0034], [-0.0105, 0.0012],
            [-0.0085, -0.0012], [0.0085, -0.0012]], { ring: true, fixed: true, up: (i) => out(i, 40) }), { map: put, crease: 30
        }).add(light({ core: 0.5, halo: 1.3 }), sweep(count(40, (i) => on(i / 40 * 2 * PI, 0.0026)), circle(0.0011, 4), { ring: true }),
        { map: put });
    const wide = { leaf: along([[0, 0.45], [0.38, 1], [0.8, 0.45], [1, 0.02]]), spike: along([[0, 1], [0.6, 0.45], [1, 0.02]]),
        drop: along([[0, 0.35], [0.66, 1], [0.9, 0.68], [1, 0.05]]) }[c.shape];
    for (let i = 0; i < c.many; i++) { const az = i / c.many * 2 * PI, big = (i % 2 ? 0.66 : 1) * mix(0.55, 1, soft(-1, 1, cos(az))),
        h = 0.098 * k * big, w = 0.0118 * k * mix(0.75, 1, big) * (11 / c.many) ** 0.5,
        d = unit([sin(az) / a, 0, cos(az) / (cos(az) > 0 ? f : b)]), side = [d[2], 0, -d[0]], o = on(az, 0.0016),
        up = (t) => plus(plus(o, [0, 1, 0], 0.006 + h * t), d, h * (0.10 * t + 0.16 * t * t));
      G.add(c.finish === 'glass' ? glass('main', { dense: 0.42, bend: 0.02, bubbles: 0.5 }) : finish(c),
          loft(count(7, (j, t) => { const m = wide(t) * w, e = 0.0036 * (1 - t * 0.7);
                return [[m, 0], [m * 0.45, e], [0, e * 1.25], [-m * 0.45, e], [-m, 0], [-m * 0.45, -e], [0, -e * 1.25],
                  [m * 0.45, -e]].map(([x, z]) => plus(plus(up(t), side, x), d, z)); })), { map: put, crease: 22 });
      G.add(light({ core: 0.7, halo: 1.3 }), tube(count(5, (j, t) => up(0.02 + t * 0.6)), (t) => mix(0.0017, 0.0004, t), 5), { map: put });
        G.add(silver, lathe(bevel([[0.0045, 0], [0.0052, 0.004], [0.0035, 0.0075]], 0.001), 8),
          { map: (p) => put(plus(plus(o, [0, 1, 0], 0.006 + p[1]), [p[0], 0, p[2]], k ** 0.5)) }); }
    return { bone: 'head', weight: 0.4, cover: { kind: 'band', y, tilt: 0.012 } };
  },
  onair(G, c, body) {
    const J = body.joints.head, S = skullOf(body), k = c.size,
      ear = S.pts.filter((q) => abs(q.az) > 1.2 && abs(q.az) < 2.1 && q.el > -0.35 &&
        q.el < 0.25).reduce((m, q) => (abs(q.p[0]) > abs(m.p[0]) ? q : m)), ex = abs(ear.p[0]) + 0.004, ey = ear.p[1] - 0.004,
      ez = ear.p[2] + 0.004, top = most(S.pts, (q) => q.p[1]) + 0.026, put = moved(...plus(S.c, J, -1)), shell = finish(c),
      silver = metal('#e6ebef', 0.07), soft1 = leather('second');
    const arc = (r, a0, a1, n) => count(n, (i, t) => { const a = mix(a0, a1, t);
          return [cos(a) * (ex + 0.013 + r), ey + 0.02 + sin(a) * (top - ey - 0.02 + r), ez]; }), flat = (w, h) => block(w, h, h * 0.42, 2);
    G.add(shell, sweep(arc(0.004, 0.12, PI - 0.12, 18), flat(0.030 * k, 0.0062), { up: [1, 0, 0] }), { map: put
        }).add(soft1, sweep(arc(-0.0055, 0.9, PI - 0.9, 14), (t) => flat(0.034 * k, 0.014 * (0.35 + 0.65 * sin(PI * t) ** 0.4)),
          { up: [1, 0, 0] }), { map: put });
    for (const s of [-1, 1]) { const cup = (p) => put([s * (ex + p[1]), ey + p[0] * 1.14 * k, ez + p[2] * k]);
      G.add(soft1, lathe(bevel([[0.018, -0.006], [0.030, -0.010], [0.0385, -0.004], [0.0395, 0.006], [0.036, 0.011]], 0.004), 16,
            { ends: false }), { map: cup, crease: 70 }).add(shell,
          lathe(bevel([[0.036, 0.009], [0.0415, 0.011], [0.0415, 0.019], [0.037, 0.029], [0.0285, 0.0325], [0.0285, 0.030], [0, 0.030]],
              0.0022), 18), { map: cup });
      G.add(light({ core: 0.5, halo: 1.3 }), hoop(0.0265, 0.0016, 22, 4), { map: (p) => cup([p[0], p[1] + 0.0305, p[2]])
          }).add(silver, lathe(bevel([[0.0225, 0.0295], [0.0225, 0.0325], [0.018, 0.035], [0, 0.036]], 0.0012), 14), { map: cup });
      G.add(silver, tube(curve([[s * (ex + 0.0175), ey + 0.1 * k, ez], [s * (ex + 0.024), ey + 0.066 * k, ez],
                [s * (ex + 0.022), ey + 0.044 * k, ez]], 9), (t) => mix(0.0042, 0.0034, t), 8), { map: put }); }
    if (c.mic === 'on') { const mouth = [0.034, -0.072, faceOf(body)(0.034, S.c[1] - 0.072) - S.c[2] + 0.022];
        G.add(metal('#2a2f33', 0.3), tube(curve([[ex + 0.016, ey - 0.034 * k, ez + 0.012], [ex + 0.012, ey - 0.052, ez + 0.05],
                [ex * 0.78, mouth[1] + 0.004, mouth[2] - 0.022], mouth], 18), 0.0021, 7), { map: put
          }).add({ kind: 'matte', paint: '#141618', rough: 0.9
          }, ball(0.0088, 14, 9), { map: (p) => put([mouth[0] + p[0] * 1.25 - 0.006, mouth[1] + p[1], mouth[2] + p[2]]) }); }
    if (c.extra === 'aerial') aerial(G, silver, put([0, top + 0.006, ez]));
      if (c.extra === 'ears') for (const s of [-1, 1]) {
        const a = PI / 2 - s * 0.62, o = [cos(a) * (ex + 0.018), ey + 0.02 + sin(a) * (top - ey - 0.015), ez],
        d = unit([cos(a), sin(a) * 1.25, 0]), x = [d[1], -d[0], 0];
        const cone = (w, h, z, o2 = 0) => loft(count(7,
            (i, t) => circle(1, 12).map(([u, v]) => plus(plus(plus(o, d, h * t), x, u * w * (1 - t) ** 0.8), [0, 0, 1],
                v * z * (1 - t) ** 0.8 + o2)))); G.add(shell, cone(0.026 * k, 0.052 * k, 0.011), { map: put
          }).add(light({ core: 0.2, halo: 1 }), cone(0.015 * k, 0.034 * k, 0.005, 0.008), { map: put }); }
    return { bone: 'head', weight: 0.3, cover: { kind: 'phones', z: ez, y: ey, x: ex } };
  },
};

export { HEAD };
