// Plates for armor: curved pieces that lie around the trunk, an arm or a leg and go along with it, with an edge of another metal.
// A surface is a function (u, v) => { p, b, d }: a place, the bones it goes along with, and which way is out. u goes around, v down.
import { PI, abs, circle, count, hypot, lathe, max, min, mix, plus, soft, sweep, tube, unit } from './gear-kit.js';
import { TURN, blendBones, limbOf, placed } from './gear-cloth.js';

/** One plate. `closed` goes all the way around. */
export function plate(C, mat, at, { nu = 15, nv = 7, thick = 0.004, closed = false } = {}) {
  const us = closed ? count(nu, (i, t) => [t, 1]) : [[0, 0], ...count(nu, (i, t) => [t, 1]), [1, 0]];
  const row = (v, k) => us.map(([u, e]) => {
    const q = at(u, v);
    return { ...q, p: plus(q.p, q.d, k * e * thick - 0.0015 * (1 - k * e)), x: [mix(0.75, 1, k * e), 1, 0, 2] };
  });
  C.sheet(mat, [row(0, 0), ...count(nv, (i, t) => row(t, 1)), row(1, 0)], { closed });
}
/** The edge around a plate. `sides`: which ones, of top, low and side. */
export function edge(C, mat, at, { nu = 15, thick = 0.004, closed = false, r = 0.0028, sides = 'top low side' } = {}) {
  const line = (f, n, ring) => {
    const q = count(n, (i, t) => f(ring ? i / n : t));
    const path = q.map((a) => plus(a.p, a.d, thick * 0.7));
    const like = (p) => q[path.reduce((best, a, i) => {
      const far = hypot(...plus(a, p, -1));
      return far < best[0] ? [far, i] : best;
    }, [9, 0])[1]];
    C.solid(mat, tube(path, r, 5, { ring, up: q[0].d }), like, { crease: 181 });
  };
  const many = closed ? (nu - 1) * 2 : nu;
  if (sides.includes('top')) line((t) => at(t, 0), many, closed);
  if (sides.includes('low')) line((t) => at(t, 1), many, closed);
  if (!closed && sides.includes('side')) for (const u of [0, 1]) line((t) => at(u, t), 9, false);
}
/** A plate with its edge. */
export function trimmed(C, main, trim, at, more = {}) {
  plate(C, main, at, more);
  edge(C, trim, at, more);
}

/** A row that's about as high at the back as in front, where the rows lie lower: in one smooth line from shoulder to shoulder. */
export function levelOf(S, row) {
  const y = S.at(0, row).p[1] - 0.032;
  const rows = count(37, (i, t) => {
    const a = t * TURN;
    let v = row;
    while (min(a, TURN - a) > 1.9 && v < S.last - 0.8 && S.at(a, v).p[1] < y) v += 0.05;
    return v;
  });
  const even = rows.map((_, i) => [-4, -3, -2, -1, 0, 1, 2, 3, 4].reduce((s, k) => s + rows[(i + k + 36) % 36], 0) / 9);
  return (a) => {
    const at = ((a / TURN) % 1 + 1) % 1 * 36;
    const i = Math.floor(at);
    return mix(row, mix(even[i], even[i + 1] ?? even[0], at - i), soft(1.3, 2.1, min(a, TURN - a)));
  };
}
/** The trunk between two angles and two rows (`top` can also be a function of the angle). gap(angle, row) is how far off the body. */
export function onTrunk(S, [a0, a1], [top, low], gap, wall = 9) {
  return (u, v) => {
    const a = mix(a0, a1, u);
    const row = mix(typeof top === 'function' ? top(a) : top, low, v);
    const g = typeof gap === 'function' ? gap(a, row) : gap;
    const q = S.at(a, row, g);
    // the spine doesn't show in a plate
    const even = soft(2, 2.7, min(a, TURN - a)) * soft(S.flat - 3, S.flat, row);
    if (even) {
      const near = [-0.5, -0.25, 0, 0.25, 0.5].map((by) => S.at(a + by, row, g));
      q.p = q.p.map((x, k) => mix(x, near.reduce((s, n) => s + n.p[k], 0) / 5 - (k === 2 ? 0.006 : 0), even));
      q.b = blendBones([[q.b, 1 - even], ...near.map((n) => [n.b, even / 5])]);
    }
    const d = unit(plus(S.at(a, row, g + 0.03).p, q.p, -1));
    if (abs(q.p[0]) > wall) q.p[0] = Math.sign(q.p[0]) * wall;
    return { ...q, d };
  };
}
/** An arm or a leg between two angles and two places along it (0 is the top). */
export function onLimb(limb, [a0, a1], [top, low], gap) {
  return (u, v) => {
    const [a, t] = [mix(a0, a1, u), mix(top, low, v)];
    const g = typeof gap === 'function' ? gap(a, t) : gap;
    // rounder than the limb itself
    const q = limb.at(a, t, g);
    const m = limb.mid(t);
    const mean = [0, 1, 2, 3, 4, 5].reduce((s, k) => s + hypot(...plus(limb.at(k / 6 * TURN, t, g).p, m, -1)), 0) / 6;
    const own = hypot(...plus(q.p, m, -1));
    return { ...q, p: plus(q.p, q.d, max((mean - own) * 0.6, 0)) };
  };
}
/** A dome over a joint: `out` is where its top points, `size` is [wide, long, high]. */
export function dome(at, out, along, [wide, long, high], b, { open = 1.55, point = 0 } = {}) {
  const z = unit(out);
  const y = unit(plus(along, z, -(along[0] * z[0] + along[1] * z[1] + along[2] * z[2])));
  const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
  return (u, v) => {
    const [a, e] = [u * TURN, max(v, 0.001) * open];
    const r = Math.sin(e);
    const n = [Math.cos(a) * r * wide, Math.sin(a) * r * long, Math.cos(e) * high * (1 + point * (1 - v) ** 3)];
    const p = plus(plus(plus(at, x, n[0]), y, n[1]), z, n[2]);
    const d = unit(plus(plus(plus([0, 0, 0], x, n[0] / wide ** 2), y, n[1] / long ** 2), z, n[2] / high ** 2));
    return { p, b, d };
  };
}
/** A spike that stands on a place, and bends a little. */
export function spike(C, mat, q, { long, r, dir = q.d, bend = [0, 0, 0] }) {
  const path = count(7, (i, t) => plus(plus(q.p, dir, long * t - 0.004), bend, long * t * t));
  C.solid(mat, tube(path, (t) => r * (1 - t) ** 0.8 + 0.0004, 8), q, { crease: 70 });
}
/** A round thing that lies on a place: a lamp, a stud, a knob. profile: [radius, how far out]. */
export function stud(C, mat, q, profile, { n = 18, crease = 30 } = {}) {
  const put = placed(q.p, q.d);
  C.solid(mat, lathe(profile, n), q, { map: ([x, y, z]) => put([x, z, y]), crease });
}
/** A bar that follows a surface from one place to another. from and to: [u, v] */
export function strip(C, mat, at, from, to, { r = 0.003, out = 0.005, n = 9 } = {}) {
  const q = count(n, (i, t) => at(mix(from[0], to[0], t), mix(from[1], to[1], t)));
  const path = q.map((a) => plus(a.p, a.d, out));
  C.solid(mat, sweep(path, circle(r, 6), { up: q[0].d }), (p) => q[path.reduce((best, a, i) => {
    const far = hypot(...plus(a, p, -1));
    return far < best[0] ? [far, i] : best;
  }, [9, 0])[1]], { crease: 181 });
}

/** Where the skin of the body stops, under our own head and neck: a flat cut. */
export function openingOf({ cloth: { skin: { P } } }) {
  let top = -9;
  for (let i = 1; i < P.length; i += 3) top = max(top, P[i]);
  let [wide, back, front] = [0, 9, -9];
  for (let i = 0; i < P.length; i += 3) if (P[i + 1] > top - 0.012) {
    wide = max(wide, abs(P[i]));
    back = min(back, P[i + 2]);
    front = max(front, P[i + 2]);
  }
  return { top, wide, back, front };
}
/** A round collar on that cut: from `low` to `high` meters, v going up. `lean` is how wide the top is next to the bottom. */
export function collarOf(body, { gap, low, high, lean }) {
  const id = body.cloth.bone;
  const b = blendBones([[[id.neck01, 1, 0, 0, 0, 0, 0, 0], 0.5], [[id.spine01, 1, 0, 0, 0, 0, 0, 0], 0.5]]);
  const { top, wide, back, front } = openingOf(body);
  const [middle, deep] = [(back + front) / 2, (front - back) / 2];
  return (u, v) => {
    const s = u * TURN;
    return { p: [Math.sin(s) * (wide + gap) * mix(1, lean, v), top + mix(low, high, v) - 0.006 * Math.cos(s) * v,
      middle + Math.cos(s) * (deep + gap) * mix(1, 1 - (1 - lean) * 0.3, v)],
      b, d: unit([Math.sin(s), 0.2, Math.cos(s)]) };
  };
}
/** How far down the shin boots of this length start, from 0 to 1. See gear-boots.js. */
export const shaftOf = (length) => (mix(0.90, 0.62, length) - 0.5) / 0.5;
/** Everything armor needs to know of a body: the trunk, arms and legs, and which bones are where. Plates go over other boots. */
export function frameOf(body, S, { boots } = {}) {
  const { cloth: T, joints: J } = body;
  const one = (name) => [T.bone[name], 1, 0, 0, 0, 0, 0, 0];
  const both = (a, b, t = 0.5) => blendBones([[one(a), 1 - t], [one(b), t]]);
  const legAt = (t) => min(max((t - 0.1) / 0.88, 0), 1);
  return {
    S, one, both, J, legAt, wall: J['upperarm01.L'][0] - 0.004,
    sides: ['L', 'R'].map((s) => {
      const k = s === 'L' ? 1 : -1;
      const [arm, bare] = [limbOf(T.arms[s]), limbOf(T.thin[s])];
      const start = boots ? legAt(0.5 + 0.5 * shaftOf(boots.choices.length)) : 9;
      const leg = { ...bare, at: (a, t, gap = 0) => bare.at(a, t, gap + 0.014 * soft(start - 0.06, start, t)) };
      const way = (a, b) => unit(plus(J[`${b}.${s}`], J[`${a}.${s}`], -1));
      return { s, k, arm, leg, out: k * PI / 2, upper: way('upperarm01', 'lowerarm01'), fore: way('lowerarm01', 'wrist'),
        thigh: way('upperleg01', 'lowerleg01'), shin: way('lowerleg01', 'foot'), at: (n) => J[`${n}.${s}`],
        bone: (n) => one(`${n}.${s}`), mixOf: (a, b, t) => both(`${a}.${s}`, `${b}.${s}`, t) };
    }),
  };
}
export const bell = (x, at, wide) => Math.exp(-(((x - at) / wide) ** 2));
export { soft };
