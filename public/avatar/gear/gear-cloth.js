// The tailor: cuts cloth to somebody's measures (gear-measure.js). Every point knows the bones it goes along with, and below the waist or
// the shoulders also its place in the falling net (gear-drape.js).
import { PI, abs, atan2, clamp, cross, gather, hypot, max, min, mix, plus, soft, tube, unit } from './gear-kit.js';
const TURN = PI * 2;

/** Bones for a place between others: [[bones, share], ...] with at most four left. */
function blendBones(list) { const sum = new Map();
  for (const [b, w] of list) if (w > 0) for (let k = 0; k < 8; k += 2) if (b[k + 1] > 0) sum.set(b[k], (sum.get(b[k]) ?? 0) + b[k + 1] * w);
  const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), all = top.reduce((s, [, w]) => s + w, 0) || 1;
  return [0, 1, 2, 3].flatMap((k) => top[k] ? [top[k][0], top[k][1] / all] : [0, 0]); }
const row = (g, j) => Array.from({ length: g.cols }, (_, i) => { const o = (j * g.cols + i) * 3; return g.P.slice(o, o + 3); });
const bones = (g, j) => Array.from({ length: g.cols }, (_, i) => { const o = (j * g.cols + i) * 8; return g.B.slice(o, o + 8); });

/** Cloth spans hollows: the shape a tight band makes around these points, seen from above. */
function band(pts, z0, n) {
  const p = pts.map(([x, , z]) => [x, z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (l) => { const h = []; for (const q of l) { while (h.length > 1 && turn(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); }
      h.pop(); return h; }, hull = [...half(p), ...half([...p].reverse())];
  return Array.from({ length: n }, (_, i) => { const a = i / n * TURN, x = Math.sin(a), z = Math.cos(a); let best = 0;
    hull.forEach((q, k) => { const r = hull[(k + 1) % hull.length], ex = r[0] - q[0], ez = r[1] - q[1], d = x * ez - z * ex;
          if (abs(d) < 1e-9) return;
      const t = (q[0] * ez - (q[1] - z0) * ex) / d, s = (q[0] * z - (q[1] - z0) * x) / d;
        if (t > best && s >= -1e-6 && s <= 1 + 1e-6) best = t; }); return best || 0.1; });
}
/** The trunk as one smooth surface: at(angle, row, gap) where row 0 is under the hips, `flat` under the arms and the last one the neck. */
function trunkOf(body, which = 'figure') {
  // 'close' lies on the body itself, and only around the neck on what is worn there: a shirt has a collar
  const T = body.cloth, close = which === 'close', g = T[close ? 'figure' : which], over = close ? trunkOf(body, 'trunk').rings : null,
    n = g.cols, rings = [], flat = T.flat;
  for (let j = 0; j < g.rows; j++) { const p = row(g, j), m = [0, 1, 2].map((k) => g.mid[j * 3 + k]);
    if (j < flat) rings.push({ m, flat: true, r: band(p, m[2], n), b: bones(g, j) });
    else { let r = p.map((q) => hypot(...plus(q, m, -1))); const d = p.map((q) => unit(plus(q, m, -1)));
        for (let k = 0; k < 2; k++) r = r.map((v, i) => max(v, (r[(i + 1) % n] + r[(i + n - 1) % n]) / 2));
      rings.push({ m, r, d, b: bones(g, j) }); } }
  for (let k = 0; k < 2; k++) for (let j = 1; j < flat - 1;
      j++) rings[j].r = rings[j].r.map((v, i) => mix(v, (rings[j - 1].r[i] + rings[j + 1].r[i]) / 2, 0.5));
  if (over) rings.forEach((q, j) => { const k = soft(flat, flat + 4, j); if (k) q.r = q.r.map((v, i) => mix(v, max(v, over[j].r[i]), k));
      });
  const spot = (j, i, gap) => { const q = rings[j], k = ((i % n) + n) % n, a = k / n * TURN, l = q.r[k] + gap;
      return q.flat ? [q.m[0] + Math.sin(a) * l, q.m[1], q.m[2] + Math.cos(a) * l] : plus(q.m, q.d[k], l); };
  const around = (j) => rings[j].r.reduce((s, r) => s + r, 0) / n; let waist = 5;
    for (let j = 5; j < 10; j++) if (around(j) < around(waist)) waist = j;
  return { rings, flat, last: g.rows - 1, waist, yOf: (v) => mix(rings[Math.floor(v)].m[1], rings[min(Math.ceil(v), flat - 1)].m[1], v % 1),
      rowOf: (y) => clamp((y - T.low) / (T.pit - T.low)) * (flat - 1),
    at(a, v, gap = 0) { const u = ((a / TURN * n) % n + n) % n, i = Math.floor(u), f = u - i, j = min(Math.floor(v), g.rows - 2), t = v - j,
        one = (q) => plus(spot(q, i, gap).map((x) => x * (1 - f)), spot(q, i + 1, gap), f), p = one(j), q = one(j + 1);
      const b = blendBones([[rings[j].b[i], (1 - f) * (1 - t)], [rings[j].b[(i + 1) % n], f * (1 - t)], [rings[j + 1].b[i], (1 - f) * t],
            [rings[j + 1].b[(i + 1) % n], f * t]]);
      return { p: p.map((x, k) => mix(x, q[k], t)), b }; } };
}
/** The row where a collar starts: well under the jaw, whoever it is, and higher at the back. rowAt(angle) */
function neckOf(body, S) { const chin = body.joints['eye.L'][1] - 0.115, high = S.last - 0.5; let v = high;
    while (v > S.flat + 5 && S.at(0.3, v).p[1] > chin - 0.052) v -= 0.1;
  return { row: v, chin, rowAt: (a) => mix(v, high, soft(0.9, 2.3, min(a, TURN - a))) }; }
/** An arm or a leg as a tube: at(angle, 0..1, gap). */
function limbOf(g) { const n = g.cols, get = (j, i) => { const o = (j * n + i) * 3; return g.P.slice(o, o + 3);
    }, mid = (j) => g.axis.slice(j * 3, j * 3 + 3), bone = (j, i) => g.B.slice((j * n + i) * 8, (j * n + i) * 8 + 8);
  return { mid: (t) => { const v = t * (g.rows - 1), j = min(Math.floor(v), g.rows - 2);
        return mid(j).map((x, k) => mix(x, mid(j + 1)[k], v - j)); },
    size: (t) => { const j = Math.round(t * (g.rows - 1));
        return max(...Array.from({ length: n }, (_, i) => hypot(...plus(get(j, i), mid(j), -1)))); },
    at(a, t, gap = 0) { const u = ((a / TURN * n) % n + n) % n, i = Math.floor(u), e = (i + 1) % n, f = u - i, v = clamp(t) * (g.rows - 1),
        j = min(Math.floor(v), g.rows - 2), s = v - j,
        all = [[j, i, (1 - f) * (1 - s)], [j, e, f * (1 - s)], [j + 1, i, (1 - f) * s], [j + 1, e, f * s]];
      let p = [0, 0, 0], m = mid(j).map((x, k) => mix(x, mid(j + 1)[k], s)); for (const [r, c, w] of all) p = plus(p, get(r, c), w);
        const d = unit(plus(p, m, -1)); return { p: plus(p, d, gap), d, b: blendBones(all.map(([r, c, w]) => [bone(r, c), w])) }; } };
}
/** What pushes cloth away: both legs, and if asked the arms and the trunk (those always push it to the back). */
function pushers(body, { legs = 0.012, arms = null, trunk = null } = {}) {
  const c = body.cloth, J = body.joints, id = c.bone, out = [],
    add = (from, to, ra, rb, ba, bb, back = false) => out.push({
        a: from, b: to, ra, rb, ba: [ba, 1, 0, 0, 0, 0, 0, 0], bb: [bb, 1, 0, 0, 0, 0, 0, 0], back });
  for (const s of ['L', 'R']) { const l = limbOf(c.legs[s]); // rows of the leg net run from 0.1 to 0.98 of the way down
    add(J[`upperleg01.${s}`], J[`lowerleg01.${s}`], l.size(0.05) * 0.92 + legs, l.size(0.45) + legs, id[`upperleg01.${s}`],
        id[`lowerleg01.${s}`]); add(J[`lowerleg01.${s}`], J[`foot.${s}`], l.size(0.5) + legs, l.size(0.97) + legs, id[`lowerleg01.${s}`],
        id[`lowerleg02.${s}`]);
    if (arms !== null) { const a = limbOf(c.arms[s]);
        add(J[`upperarm01.${s}`], J[`lowerarm01.${s}`], a.size(0.2) + arms, a.size(0.5) + arms, id[`upperarm01.${s}`],
          id[`upperarm02.${s}`], true); add(J[`lowerarm01.${s}`], J[`wrist.${s}`], a.size(0.55) + arms, 0.045 + arms, id[`lowerarm01.${s}`],
          id[`lowerarm02.${s}`], true); } }
  if (trunk !== null) { const h = c.figure.P,
      deep = (j) => { let lo = 9; for (let i = 0; i < 36; i++) lo = min(lo, h[(j * 36 + i) * 3 + 2]); return c.figure.mid[j * 3 + 2] - lo;
      }; add(c.figure.mid.slice(18, 21), c.figure.mid.slice(33, 36), deep(6) + trunk, deep(11) + trunk, id.spine04, id.spine01, true);
      add(c.figure.mid.slice(0, 3), c.figure.mid.slice(18, 21), deep(1) + trunk, deep(6) + trunk, id.root, id.spine04, true); }
  return out; }

/** Where a fine point is in the net: eight net points and their shares. Down it is a smooth curve, sideways a straight line. */
function inNet(net, c, r) { const C = net.cols, R = net.rows, wrap = (i) => net.closed ? ((i % C) + C) % C : clamp(i, 0, C - 1),
    ci = Math.floor(c), f = c - ci, v = clamp(r, 0, R - 1), j = min(Math.floor(v), R - 2), t = v - j, D = [], E = [];
  const w = [(-t + 2 * t * t - t ** 3) / 2, (2 - 5 * t * t + 3 * t ** 3) / 2, (t + 4 * t * t - 3 * t ** 3) / 2, (-t * t + t ** 3) / 2];
  for (const [col, s] of [[wrap(ci), 1 - f], [wrap(ci + 1), f]]) for (let k = 0; k < 4; k++) { D.push(clamp(j - 1 + k, 0, R - 1) * C + col);
      E.push(w[k] * s); } return [D, E]; }

/** Collects cloth and what is sewn on it. */
function tailor(net = null) {
  const by = new Map(), one = (mat) => { const k = JSON.stringify(mat);
      if (!by.has(k)) by.set(k, { mat, P: [], N: [], U: [], X: [], J: [], W: [], D: [], E: [], I: [] }); return by.get(k); };
  const tie = (o, q) => { for (let k = 0; k < 4; k++) { o.J.push(q.b[k * 2]); o.W.push(q.b[k * 2 + 1]); }
      const [D, E] = q.net ? inNet(net, ...q.net) : [[0, 0, 0, 0, 0, 0, 0, 0], [q.near ?? 0, 0, 0, 0, 0, 0, 0, 0]]; o.D.push(...D);
          o.E.push(...E); };
  return {
    /**
     * rows of points { p, b, net?: [column, row], x?: [open, edge, seam, hem + 1 or 0 for no pattern] (edge, seam and hem: how far, in
     * units of 10 cm), u?: [x, y], near?: 0 to 2 }. hem -1: a sleeve, that lies on the rest (imprint.js). What is near is drawn over
      *  what it touches, so its edge stays clean. The outside is where the rows turn to the right going down.
     */
    sheet(mat, rows, { closed = false, flip = false, soft: even = null } = {}) {
        const o = one(mat), base = o.P.length / 3, n = rows[0].length, m = rows.length,
        get = (j, i) => rows[clamp(j, 0, m - 1)][closed ? (i % (n - 1) + n - 1) % (n - 1) : clamp(i, 0, n - 1)].p;
      rows.forEach((r, j) => { let run = 0; r.forEach((q, i) => { if (i) run += hypot(...plus(q.p, r[i - 1].p, -1));
                let N = unit(cross(plus(get(j + 1, i), get(j - 1, i), -1), plus(get(j, i + 1), get(j, i - 1), -1)));
                if (flip) N = N.map((v) => -v); if (q.n) N = unit(plus(N, q.n, even ?? 1));
        o.P.push(...q.p); o.N.push(...N); o.U.push(...(q.u ?? [run, q.p[1]])); o.X.push(...(q.x ?? [1, 1, 1, 2])); tie(o, q); }); });
      for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) { const a = base + j * n + i, b = a + 1, c = a + n, d = c + 1;
          o.I.push(...(flip ? [a, b, c, b, d, c] : [a, c, b, b, c, d])); } return this; },
    /** A solid thing that goes along with one point of the cloth, or with several: like(p) gives the point to follow. */
    solid(mat, shape, like, { map = null, crease = 38, open = 1, extra = null } = {}) { const g = gather();
        g.add(mat, shape, { map, crease, open, extra });
      for (const q of g.done()) { const o = one(mat), base = o.P.length / 3; o.P.push(...q.P); o.N.push(...q.N); o.U.push(...q.U);
          o.X.push(...q.X); for (const i of q.I) o.I.push(base + i);
          for (let i = 0; i < q.P.length; i += 3) tie(o, typeof like === 'function' ? like([q.P[i], q.P[i + 1], q.P[i + 2]]) : like); }
        return this; },
    /** Triangles that are finished already, like the skin of a hand. */
    ready(mat, lists) { const o = one(mat), base = o.P.length / 3;
        for (const [k, l] of Object.entries(lists)) for (const v of l) o[k].push(k === 'I' ? v + base : v); return this; },
    done: () => [...by.values()].map((o) => ({
            mat: o.mat, P: new Float32Array(o.P), N: new Float32Array(o.N), U: new Float32Array(o.U), X: new Float32Array(o.X),
            J: new Uint8Array(o.J), W: new Float32Array(o.W), D: new Uint8Array(o.D), E: new Float32Array(o.E), I: new Uint32Array(o.I) })),
  };
}
/** A thick thread along a line of spots on the cloth. light and seam: see sheet(). */
function cord(C, mat, spots, r, { ring = false, near = 0, light = 0.8, seam = 0 } = {}) {
  const far = (q, p) => hypot(...plus(q.p, p, -1)), like = (p) => spots.reduce((best, q) => far(q, p) < far(best, p) ? q : best);
  C.solid(mat, tube(spots.map((q) => q.p), r, 6, { ring }), (p) => {
    const q = like(p);
    return { ...q, near: near || q.near };
  }, { crease: 80, extra: () => [light, 1, seam,
      0] });
}
/** From flat to standing on a surface: x is `right`, y is `up`, z is out of it. */
const placed = (at, out, up = [0, 1, 0]) => { const z = unit(out), x = unit(cross(up, z)), y = cross(z, x);
    return (p) => plus(plus(plus(at, x, p[0]), y, p[1]), z, p[2]); };
const facing = (x, z) => atan2(x, z);
/** Folds that are narrow at the crest and round in the valley, like heavy cloth. -1 to 1. */
const fold = (a) => { const s = Math.sin(a); return s * 0.75 + 0.25 * Math.sin(a * 2 + 0.7) * abs(s); };
export { soft, TURN };

export { blendBones, cord, facing, fold, limbOf, neckOf, placed, pushers, tailor, trunkOf };
