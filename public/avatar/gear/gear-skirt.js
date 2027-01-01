// A skirt to the floor with a corset waist: a laced body with bones in it, and many folds that start at the hips.
import { PI, abs, clamp, count, hypot, max, min, mix, plus, sin, cos, soft, tube, unit } from './gear-kit.js';
import { TURN, blendBones, fold, placed, pushers, tailor, trunkOf } from './gear-cloth.js';
import { cloth, metal } from './gear-matter.js';

function skirt(G, c, body) {
  const T = body.cloth, S = trunkOf(body, 'figure'), low = body.low ?? 0, root = [T.bone.root, 1, 0, 0, 0, 0, 0, 0], vw = S.waist,
    yw = S.yOf(vw), hip = T.low + 0.045, hem = mix(low + 0.5, low + 0.012, c.length), COLS = 20, ROWS = 6, FOLDS = 15, N = 76;
  const top = min(vw + 4.2, S.flat - 1.2), bottom = max(vw - 1.6, 0.3), flare = 0.12 + 0.30 * c.wide,
    seamY = (a) => S.yOf(bottom) - 0.045 * soft(0.7, 0, min(a, TURN - a)) - 0.02 * soft(0.5, 0, abs(a - PI));
  const tight = (v) => 0.007 - 0.007 * soft(1.6, 0, abs(v - vw)) * c.lace;
  const bare = (a, y) => { const v = S.rowOf(y), rest = [sin(a), cos(a)], m = S.rings[Math.round(v)].m,
      q = S.at(a, v, 0.004 + 0.008 * soft(S.yOf(bottom) - 0.02, S.yOf(bottom) - 0.09, y)), r0 = hypot(q.p[0], q.p[2] - m[2]),
      base = S.at(a, S.rowOf(T.low), 0.014), rl = hypot(base.p[0], base.p[2] - S.rings[0].m[2]), ys = S.yOf(bottom),
      s = max(seamY(a) + 0.01 - y, 0), L = ys - hem;
    const w = S.at(a, bottom, 0.005), rw = hypot(w.p[0], w.p[2] - m[2]) + s * (1.3 - 0.5 * s / L) * flare, r = max(rw, y > T.low ? r0 : rl);
      return [rest[0] * r, y, mix(S.rings[0].m[2], m[2], clamp((y - T.low) / (yw - T.low))) + rest[1] * r]; };
  const net = { cols: COLS, rows: ROWS, closed: true, P: [], B: [], middle: S.rings[2].m, root: T.bone.root, stiff: 40,
      things: pushers(body, { legs: 0.034 }) };
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < COLS; i++) { net.P.push(...bare(i / COLS * TURN, mix(hip, hem, r / (ROWS - 1))));
      net.B.push(...root); }
  const C = tailor(net), main = cloth(c, 'main'),
    body2 = cloth({ ...c, fabric: c.fabric === 'wool' ? 'satin' : c.fabric, pattern: 'damask' }, 'main'),
    trim = metal('second', 0.24, { aged: 1 });
  // ---- the skirt ----
  const ys = (a) => [seamY(a) + 0.012, seamY(a) - 0.01, seamY(a) - 0.05, ...count(6, (i, t) => mix(hip - 0.03, hem + 0.1, t)), hem];
    const rows = count(10, (j) => count(N, (i, t) => {
          const a = t * TURN, y = ys(a)[j], s = clamp((S.yOf(bottom) - y) / (S.yOf(bottom) - hem)), f = fold(a * FOLDS),
          p = plus(bare(a, y), [sin(a), 0, cos(a)], f * (0.001 + (0.020 + 0.034 * c.wide) * s ** 0.7)), w = S.at(a, S.rowOf(y)),
          into = soft(hip + 0.05, hip - 0.02, y);
    return { p, b: y > hip ? blendBones([[w.b, 1 - into], [root, into]]) : root,
        net: y < hip ? [t * COLS, (hip - y) / (hip - hem) * (ROWS - 1)] : null,
        x: [0.55 + 0.45 * soft(-0.9, 0.6, f), 1, 1, 1 + clamp((y - hem) * 10)], u: [(a - PI) * 0.26, y] }; }));
  C.sheet(main, rows, { closed: true });
  // ---- the corset: pointed in front, open at the back where it is laced ----
  const gap = 0.085, W = count(43, (i, t) => t), bone = (a) => abs(((a - PI) / (PI / 7) % 1 + 1) % 1 - 0.5) * 2,
    edgeY = (a) => S.yOf(top) + 0.022 * soft(0.9, 0.35, min(a, TURN - a)) - 0.018 * soft(0.3, 0, min(a, TURN - a));
  const B = trunkOf(body, 'trunk'), line = (a, k) => mix(edgeY(a), seamY(a), k),
    lay = (t, k, out = 0) => { const a = PI + gap + (TURN - 2 * gap) * t, y = line(a, k), v = S.rowOf(y),
      q = S.at(a, v, tight(v) + 0.006 + 0.0022 * soft(0.5, 1, bone(a)) + out + 0.015 * soft(0.66, 1, k)), w = B.at(a, v, 0.004 + out),
      m = S.rings[Math.round(v)].m, more = hypot(w.p[0], w.p[2] - m[2]) - hypot(q.p[0], q.p[2] - m[2]);
      if (more > 0) q.p = plus(q.p, [sin(a), 0, cos(a)], min(more, 0.016) * soft(0.22, 0, k));
      return { ...q, x: [1, clamp(min(min(t, 1 - t) * 0.8, min(k, 1 - k) * 0.24) * 10), clamp((1 - bone(a)) * 1.2 + 0.02), 2],
        u: [(a - PI) * 0.14, y] }; };
  C.sheet(body2, [0, 0.06, 0.2, 0.36, 0.52, 0.68, 0.84, 0.95, 1].map((k) => W.map((t) => lay(t, k))));
    C.sheet(body2, [1, 0].map((e) => W.map((t) => ({ ...lay(t, 0, -0.006 * e), x: [0.8, 1, 1, 0] }))));
  // what you see between the laces
  C.sheet(cloth({ fabric: 'satin' }, '#0c0a0f'),
      [0, 0.3, 0.6, 1].map((k) => count(5, (i, t) => { const a = mix(PI - gap * 1.5, PI + gap * 1.5, t), y = line(a, k), v = S.rowOf(y);
            return { ...S.at(a, v, tight(v) + 0.003), x: [0.6, 1, 1, 0] }; })));
  const eye = (s, k, out = 0.011) => { const a = PI + s * gap * 1.25, y = line(a, k), v = S.rowOf(y); return S.at(a, v, tight(v) + out);
    }, lace = cloth({ fabric: 'satin' }, 'second'), many = 7;
  for (let i = 0; i < many; i++) for (const s of [-1, 1]) { const k = mix(0.07, 0.93, i / (many - 1)), a = eye(s, k);
      if (i < many - 1) { const b = eye(-s, mix(0.07, 0.93, (i + 1) / (many - 1))),
        m = plus(plus(a.p, b.p).map((v) => v / 2), [0, 0, -0.003 - 0.001 * s]);
        C.solid(lace, tube([a.p, m, b.p], 0.0017, 3, { ends: false }), (p) => p[1] > m[1] ? a : b); } }
  // ---- a busk of little hooks in front ----
  for (let i = 0; i < 5; i++) { const y = mix(edgeY(0) - 0.018, seamY(0) + 0.03, i / 4), v = S.rowOf(y), q = S.at(0, v, tight(v) + 0.0075);
      C.solid(trim, { ...tube([[-0.009, 0, 0.001], [0, 0, 0.0035], [0.009, 0, 0.001]], (t) => 0.0032, 5) }, q, { map: placed(q.p, [0, 0, 1])
        }); }
  const shoes = low + 0.16,
    arms = new Set(Object.entries(T.bone).filter(([n]) => /^(upperarm|lowerarm|wrist|finger|metacarpal)/.test(n)).map(([, i]) => i)),
    high = (a) => edgeY(a) - 0.006;
  return { worn: true, parts: C.done(), net, bone: null,
      hides: (x, y, z, b) => !arms.has(b) && y > max(shoes, hem + 0.12) && y < high(Math.atan2(x, z - S.rings[vw].m[2])) };
}

export { skirt };
