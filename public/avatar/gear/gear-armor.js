// Whole suits of armor, made of plates (gear-plates.js) over a close suit (gear-suit.js). Every kind has its own way with each part.
import { PI, abs, count, max, min, mix, plus, soft, unit } from './gear-kit.js';
import { TURN, tailor } from './gear-cloth.js';
import { finish, leather, light, metal } from './gear-matter.js';
import { bareOf, belt, ends, hidesUnder, mapOf, neckband, partsOf, sectioned, tight } from './gear-suit.js';
import { bell, collarOf, dome, edge, frameOf, levelOf, onLimb, onTrunk, plate, spike, strip, stud, trimmed } from './gear-plates.js';

const lampOn = (c) => light({ core: 0.55, halo: 1 });
const up = [0, 1, 0];

// ---- shared parts ----

/** Shoulders: a dome over the joint, and bands down the arm under it. */
function shoulders(C, F, main, trim, { size = 1, bands = 2, high = 0.9, point = 0, lift = 0 }) {
  C.on('top');
  for (const a of F.sides) {
    const b = a.mixOf('shoulder01', 'upperarm01', 0.55);
    const outer = a.arm.at(a.out, 0.08).d;
    const at = plus(plus(a.at('upperarm01'), a.upper, 0.012), outer, 0.012 + lift);
    for (let i = bands; i > 0; i--) {
      const t = 0.1 + i * 0.062;
      trimmed(C, main, trim, onLimb(a.arm, [a.out - 1.9, a.out + 1.9], [t, t + 0.085], 0.020 * size + 0.003 * (bands - i)),
        { nu: 15, nv: 4, sides: 'low' });
    }
    trimmed(C, main, trim, dome(at, unit(plus(outer, a.upper, 0.35)), a.upper, [0.088 * size, 0.084 * size, 0.062 * size * high], b,
      { open: 1.62, point }), { nu: 25, nv: 9, closed: true, sides: 'low' });
  }
}
/** Elbows and knees. */
function joints(C, F, main, trim, { size = 1, point = 0, knees = true }) {
  for (const a of F.sides) {
    C.on('top');
    const elbow = a.at('lowerarm01');
    const back = unit(plus([0, 0, -1], a.arm.at(a.out, 0.5).d, 0.45));
    trimmed(C, main, trim, dome(plus(elbow, back, 0.012), back, a.fore, [0.046 * size, 0.046 * size, 0.040 * size],
      a.mixOf('upperarm02', 'lowerarm01', 0.55), { open: 1.5, point }), { nu: 19, nv: 7, closed: true, sides: 'low' });
    if (!knees) continue;
    C.on('legs');
    trimmed(C, main, trim, dome(plus(a.at('lowerleg01'), [0, 0.006, 0.026]), [0, 0.08, 1], a.shin,
      [0.061 * size, 0.064 * size, 0.046 * size],
      a.mixOf('upperleg02', 'lowerleg01', 0.5), { open: 1.5, point }), { nu: 21, nv: 7, closed: true, sides: 'low' });
  }
}
/** Around the forearm and the shin, wider at the elbow and the ankle. */
function sleeves(C, F, main, trim, { arm = 0.009, leg = 0.011, flare = 0.014, top = 0.6, low = 0.93 }) {
  for (const a of F.sides) {
    C.on('top');
    trimmed(C, main, trim, onLimb(a.arm, [0, TURN], [top, low], (_, t) => arm + flare * soft(top + 0.14, top, t) + 0.006 * soft(0.85, low,
      t)),
      { nu: 21, nv: 8, closed: true });
    const L = F.legAt;
    C.on('legs');
    trimmed(C, main, trim, onLimb(a.leg, [PI, PI + TURN], [L(0.6), L(0.925)], (q, t) => leg + 0.008 * soft(L(0.85), L(0.93), t)
      + 0.006 * max(0, Math.cos(q))), { nu: 23, nv: 8, closed: true });
  }
}
/** Thinner on the inside, where the legs pass each other. */
const between = (out, gap) => (q) => gap * (0.4 + 0.6 * soft(-1, 0.2, Math.cos(q - out)));
function thighs(C, F, main, trim, { gap = 0.013, from = 0.16, to = 0.44 }) {
  C.on('legs');
  for (const a of F.sides) {
    trimmed(C, main, trim, onLimb(a.leg, [PI, PI + TURN], [F.legAt(from), F.legAt(to)], between(a.out, gap)),
      { nu: 27, nv: 7, closed: true });
  }
}
/** Front and back of the chest in one piece. */
function cuirass(C, F, main, trim, { gap = 0.014, bulge = 0.016, ridge = 0.007, top = 5.2, arms = true }) {
  C.on('top');
  const { S, wall } = F;
  const off = (a, row) => {
    const front = Math.max(0, Math.cos(a)) ** 0.7;
    return gap + bulge * front * bell(row, S.flat - 1, 3.6) + ridge * bell(min(a, TURN - a), 0, 0.13) * soft(S.waist, S.waist + 2, row)
      + 0.006 * (1 - front) * bell(row, S.flat, 3);
  };
  const at = onTrunk(S, [0, TURN], [levelOf(S, S.flat + top), S.waist - 0.2], off, arms ? wall : 9);
  trimmed(C, main, trim, at, { nu: 57, nv: 17, closed: true, r: 0.0034 });
  return { at, off };
}
/** A ring around the neck that stands up. */
function gorget(C, body, main, trim) {
  const at = collarOf(body, { gap: 0.016, low: -0.034, high: 0.032, lean: 0.8 });
  trimmed(C.on('top'), main, trim, (u, v) => at(u, 1 - v), { nu: 41, nv: 6, closed: true });
}
/** Bands around the hips that overlap, each a little wider. */
function skirt(C, F, main, trim, { many = 3, gap = 0.012, grow = 0.011, low = 0.2 }) {
  C.on('top');
  const { S } = F;
  const rows = (i) => mix(S.waist - 0.1, low, i / many);
  for (let i = many - 1; i >= 0; i--) {
    trimmed(C, main, trim, onTrunk(S, [0, TURN], [rows(i) + 0.15, rows(i + 1)], (a, r) => gap + grow * i + 0.008 * (rows(i) - r)),
      { nu: 49, nv: 4, closed: true, sides: 'low' });
  }
}
/** What hangs from the hips in front of the legs. */
function hanging(C, F, main, trim, { wide = 0.85, long = 0.2, rows = 1, gap = 0.030, step = 0.004, at = [0.55] }) {
  C.on('legs');
  for (const a of F.sides) for (const mid of at) for (let i = rows - 1; i >= 0; i--) {
    const [t0, t1] = [i, i + 1].map((j) => F.legAt(0.1 + long * j / rows));
    trimmed(C, main, trim, onLimb(a.leg, [a.k * mid - wide, a.k * mid + wide], [max(t0 - 0.01, 0), t1], gap + step * (rows - i)),
      { nu: 11, nv: 4, sides: rows > 1 ? 'low' : 'top low side' });
  }
}
const lamp = (C, c, q, r, rim) => {
  stud(C, rim, q, [[r * 1.45, -0.004], [r * 1.45, 0.003], [r * 1.15, 0.007], [r, 0.005], [r, 0]]);
  stud(C, c.power > 0 ? lampOn(c) : { kind: 'matte', paint: 'glow', rough: 0.4 }, q, [[r, 0.001], [r * 0.9, 0.005], [0, 0.0065]],
    { crease: 181 });
};

// ---- the kinds ----

const KINDS = {
  paladin(C, F, c, mats, body) {
    const { main, trim } = mats;
    thighs(C, F, main, trim, {});
    sleeves(C, F, main, trim, { flare: 0.02 });
    joints(C, F, main, trim, { size: 1.05, point: 0.12 });
    skirt(C, F, main, trim, {});
    hanging(C, F, main, trim, {});
    const { at } = cuirass(C, F, main, trim, {});
    gorget(C, body, main, trim);
    shoulders(C, F, main, trim, { size: c.shoulders, bands: 3 });
    C.on('top');
    for (const a of F.sides) { // the upper arm
      plate(C, main, onLimb(a.arm, [0, TURN], [0.3, 0.45], 0.008), { nu: 17, nv: 4, closed: true });
      for (const t of [0.28, 0.5, 0.72]) stud(C, trim, at(a.k > 0 ? 0.115 : 0.885, t), [[0.0055, 0], [0.005, 0.0045], [0, 0.006]],
        { n: 10 });
    }
  },
  samurai(C, F, c, mats, body) {
    const { main, trim } = mats;
    const { S } = F;
    const cord = { kind: 'matte', paint: 'second', rough: 0.7 };
    // rows of small plates, tied together with cord
    const rows = count(6, (i) => mix(S.flat - 0.6, S.waist - 0.4, i / 6));
    const step = (rows[0] - rows[1]);
    for (let i = 5; i >= 0; i--) {
      const at = onTrunk(S, [0, TURN], [rows[i], rows[i] - step * 1.18], 0.013 + 0.0016 * (5 - i) + 0.002);
      plate(C, main, at, { nu: 49, nv: 3, closed: true });
      edge(C, cord, at, { nu: 41, closed: true, sides: 'low', r: 0.0026 });
      for (let k = 0; k < 20; k++) strip(C, cord, at, [(k + 0.5) / 20, 0.18], [(k + 0.5) / 20, 0.8], { r: 0.0019, n: 3, out: 0.005 });
    }
    trimmed(C, main, trim, onTrunk(S, [0, TURN], [levelOf(S, S.flat + 4.6), S.flat - 0.7],
      (a, r) => 0.017 + 0.007 * bell(r, S.flat, 3), F.wall),
      { nu: 49, nv: 10, closed: true });
    for (const s of [-1, 1]) { // the straps over the shoulders are tied in front
      const q = S.at(s * 0.52, S.flat + 1.6, 0.026);
      stud(C, cord, { ...q, d: unit([s * 0.3, 0.3, 1]) }, [[0.010, 0], [0.012, 0.006], [0.006, 0.011], [0, 0.011]], { n: 12 });
    }
    const hung = (at, n = 5) => { // one big plate of rows, for the shoulders and the hips
      for (let i = n - 1; i >= 0; i--) {
        const one = (u, v) => { const q = at(u, (i + v * 1.14) / n); return { ...q, p: plus(q.p, q.d, 0.0022 * (n - i)) }; };
        plate(C, main, one, { nu: 9, nv: 3 });
        edge(C, cord, one, { nu: 9, sides: 'low', r: 0.0026 });
        for (let k = 0; k < 5; k++) strip(C, cord, one, [(k + 0.5) / 5, 0.2], [(k + 0.5) / 5, 0.8], { r: 0.0019, n: 3 });
      }
      trimmed(C, main, trim, (u, v) => { const q = at(u, v * 0.13 - 0.06); return { ...q, p: plus(q.p, q.d, 0.014) }; }, { nu: 9, nv: 3 });
    };
    for (const a of F.sides) {
      const size = c.shoulders;
      const outer = a.arm.at(a.out, 0.1).d;
      const top = plus(plus(a.at('upperarm01'), outer, 0.048 + 0.02 * size), a.upper, -0.03);
      hung((u, v) => {
        const side = (u - 0.5) * 0.17 * size;
        const d = unit(plus(outer, [0, 0, 1], (u - 0.5) * 0.9));
        return { p: plus(plus(plus(top, a.upper, v * 0.2 * size), [0, 0, 1], side), outer, -((u - 0.5) ** 2) * 0.07 + 0.008 * v), d,
          b: a.mixOf('shoulder01', 'upperarm01', 0.6) };
      });
    }
    C.on('legs');
    const low = S.at(0, 1.6).p[1];
    for (const mid of [0, 0.95, 1.95, PI, TURN - 1.95, TURN - 0.95]) hung((u, v) => {
      const a = mid + (u - 0.5) * 0.78;
      const q = S.at(a, 1.6, 0.022 + 0.045 * v);
      const d = unit([Math.sin(a), 0.1, Math.cos(a)]);
      const leg = F.sides[q.p[0] > 0 ? 0 : 1];
      const much = abs(Math.sin(a)) * 0.75 * v;
      return { p: [q.p[0], low - v * 0.19, q.p[2]], d, b: abs(mid - PI) < 0.1 || !mid ? F.one('root') : F.both('root',
        `upperleg01.${leg.s}`, much) };
    }, 4);
    for (const a of F.sides) { // sleeves and shins with upright splints
      const arm = onLimb(a.arm, [a.out - 1.5, a.out + 1.5], [0.56, 0.95], 0.006);
      const leg = onLimb(a.leg, [a.k * 0.15 - 2.7, a.k * 0.15 + 2.7], [F.legAt(0.56), F.legAt(0.93)], 0.010);
      for (const [at, n] of [[arm, 5], [leg, 10]]) for (let i = 0; i < n; i++) plate(C.on(at === arm ? 'top' : 'legs'), main,
        (u, v) => at((i + 0.08 + u * 0.84) / n, v), { nu: 4, nv: 6 });
      for (const at of [arm, leg]) for (const v of [0.12, 0.85]) strip(C.on(at === arm ? 'top' : 'legs'), cord, at, [0, v], [1, v],
        { r: 0.0034, n: 15 });
    }
    joints(C, F, main, trim, { size: 0.9 });
  },
  dragon(C, F, c, mats, body) {
    const { main, trim } = mats;
    sleeves(C, F, main, trim, { flare: 0.016 });
    thighs(C, F, main, trim, { to: 0.4 });
    joints(C, F, main, trim, { size: 1, point: 0.9 });
    skirt(C, F, main, trim, { many: 2 });
    hanging(C, F, main, trim, { rows: 3, long: 0.24, step: 0.005 });
    const { at } = cuirass(C, F, main, trim, { ridge: 0.014 });
    gorget(C, body, main, trim);
    shoulders(C, F, main, trim, { size: c.shoulders * 1.04, bands: 2, high: 1.1 });
    for (const a of F.sides) {
      const b = a.mixOf('shoulder01', 'upperarm01', 0.55);
      const outer = a.arm.at(a.out, 0.08).d;
      for (const [i, z] of [0.045, 0, -0.045].entries()) {
        const k = c.shoulders;
        const d = unit(plus(plus(outer, [0, 0, 1], z * 7), a.upper, -0.12));
        spike(C, trim, { p: plus(a.at('upperarm01'), d, 0.068 * k), b, d },
          { long: [0.07, 0.1, 0.07][i] * k, r: 0.013 * k, bend: plus([0, 0.25, 0], a.upper, -0.2) });
      }
      for (const [t, long] of [[0.66, 0.05], [0.75, 0.042], [0.84, 0.034]]) { // along the forearm, like fins
        const q = onLimb(a.arm, [a.out, a.out], [t, t], 0.012)(0, 0);
        spike(C, trim, q, { long, r: 0.008, dir: unit(plus(q.d, a.fore, -0.8)) });
      }
    }
    for (let i = 0; i < 5; i++) { // down the back
      const q = at(0.5, 0.12 + i * 0.17);
      spike(C, trim, q, { long: 0.06 - 0.006 * i, r: 0.011, dir: unit(plus(q.d, up, 0.5)) });
    }
    const heart = at(0, 0.45);
    lamp(C, c, { ...heart, d: [0, 0, 1], p: plus(heart.p, [0, 0, 1], 0.004) }, 0.017, trim);
  },
  trooper(C, F, c, mats) {
    const { main, trim, deep } = mats;
    const { S } = F;
    const lit = c.power > 0 ? lampOn(c) : trim;
    const off = (a, r) => 0.018 + 0.016 * bell(r, S.flat, 4) * max(0, Math.cos(a)) ** 0.5;
    const front = onTrunk(S, [-1.28, 1.28], [S.flat + 4.4, S.waist + 2.6], off, F.wall - 0.006);
    plate(C, main, front, { nu: 31, nv: 12, thick: 0.009 });
    const back = onTrunk(S, [PI - 1.3, PI + 1.3], [levelOf(S, S.flat + 4.4), S.waist + 1.6], 0.016, F.wall - 0.006);
    plate(C, main, back, { nu: 29, nv: 11, thick: 0.009 });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { // the belly in six blocks
      const r = S.waist + 2.4 - i * 1.0;
      plate(C, deep, onTrunk(S, [s * 0.05, s * 0.62], [r, r - 0.85], 0.010), { nu: 7, nv: 3, thick: 0.007 });
    }
    for (const s of [-1, 1]) strip(C, lit, front, [0.5 + s * 0.1, 0.36], [0.5 + s * 0.34, 0.24], { r: 0.0042, out: 0.010 });
    const mid = front(0.5, 0.42);
    lamp(C, c, { ...mid, d: [0, 0.1, 1], p: plus(mid.p, [0, 0, 1], 0.008) }, 0.018 * c.core, trim);
    // a pack on the back
    const pack = S.at(PI, S.flat - 0.6, 0.03);
    const box = (w, h, z0, z1, k) => (u, v) => {
      const a = (u - 0.5) * 2;
      const b = (v - 0.5) * 2;
      return { p: plus(pack.p, [a * w, -b * h, -mix(z0, z1, (1 - abs(a) ** k) * (1 - abs(b) ** k))]), d: [0, 0, -1], b: pack.b };
    };
    plate(C, main, box(0.088, 0.105, 0.0, 0.058, 8), { nu: 17, nv: 17, thick: 0.002 });
    plate(C, deep, box(0.040, 0.075, 0.05, 0.068, 10), { nu: 13, nv: 13, thick: 0.002 });
    for (const y of [-0.045, -0.015, 0.015, 0.045]) C.solid(lit, { p: [[-1, -1], [1, -1], [1, 1],
      [-1, 1]].map(([x, v]) => [x * 0.022, v * 0.0042, 0]),
      f: [[0, 1, 2], [0, 2, 3]], u: count(4, () => [0, 0]) }, pack, { map: (p) => plus(pack.p, [p[0], p[1] + y, -0.0745]) });
    for (const a of F.sides) {
      const L = F.legAt;
      const size = c.shoulders;
      C.on('top');
      const b = a.mixOf('shoulder01', 'upperarm01', 0.6);
      const outer = a.arm.at(a.out, 0.08).d;
      const top = plus(plus(a.at('upperarm01'), a.upper, 0.02), outer, 0.010);
      const cap = dome(top, unit(plus(outer, a.upper, 0.1)), a.upper, [0.090 * size, 0.098 * size, 0.074 * size], b, { open: 1.6 });
      plate(C, main, cap, { nu: 29, nv: 10, closed: true, thick: 0.006 });
      edge(C, trim, cap, { nu: 29, closed: true, sides: 'low', r: 0.0048 });
      strip(C, lit, cap, [0.36, 0.62], [0.14, 0.62], { r: 0.0034, out: 0.006, n: 11 });
      plate(C, main, onLimb(a.arm, [0, TURN], [0.57, 0.95], (q, t) => 0.014 + 0.008 * soft(0.95, 0.75, t)),
        { nu: 23, nv: 9, closed: true, thick: 0.007 });
      strip(C, lit, onLimb(a.arm, [a.out, a.out], [0.62, 0.9], 0.027), [0, 0], [0, 1], { r: 0.0034, out: 0.0 });
      C.on('legs');
      plate(C, main, onLimb(a.leg, [PI, PI + TURN], [L(0.15), L(0.42)], between(a.out, 0.017)),
        { nu: 27, nv: 8, closed: true, thick: 0.007 });
      strip(C, lit, onLimb(a.leg, [a.out, a.out], [L(0.18), L(0.38)], 0.027), [0, 0], [0, 1], { r: 0.0034, out: 0.0 });
      plate(C, main, onLimb(a.leg, [PI, PI + TURN], [L(0.58), L(0.94)], (q, t) => 0.017 + 0.012 * soft(L(0.75), L(0.94), t)),
        { nu: 25, nv: 10,
        closed: true, thick: 0.008 });
    }
    joints(C, F, deep, trim, { size: 1.02 });
  },
  reactor(C, F, c, mats, body) {
    const { main, trim, deep } = mats;
    const { S } = F;
    const L = F.legAt;
    const lit = c.power > 0 ? lampOn(c) : trim;
    const wall = F.wall;
    plate(C, main, onTrunk(S, [0, TURN], [levelOf(S, S.flat + 5), S.waist + 1.4],
      (a, r) => 0.010 + 0.017 * bell(r, S.flat - 0.3, 3) * max(0,
      Math.cos(a)) ** 0.6, wall),
      { nu: 53, nv: 15, closed: true, thick: 0.005 });
    plate(C, trim, onTrunk(S, [0, TURN], [S.waist + 1.5, S.waist - 1.2], 0.0085), { nu: 41, nv: 6, closed: true });
    plate(C.on('legs'), main, onTrunk(S, [0, TURN], [S.waist - 1.1, S.waist - 2.6], 0.011), { nu: 41, nv: 6, closed: true });
    gorget(C, body, trim, trim);
    const front = onTrunk(S, [-1, 1], [S.flat + 3, S.flat - 4], (a, r) => 0.016 + 0.017 * bell(r, S.flat - 0.3, 3) * max(0,
      Math.cos(a)) ** 0.6);
    const mid = front(0.5, 0.45);
    lamp(C, c, { ...mid, d: [0, 0.08, 1], p: plus(mid.p, [0, 0, 1], 0.002) }, 0.024 * c.core, trim);
    for (const s of [-1, 1]) for (const v of [0.16, 0.74]) strip(C, trim, front, [0.5 + s * 0.16, mix(v, 0.45, 0.3)], [0.5 + s * 0.42, v],
      { r: 0.0034, out: 0.003 });
    shoulders(C, F, main, trim, { size: c.shoulders * 0.92, bands: 1, high: 0.86 });
    for (const a of F.sides) {
      plate(C.on('top'), trim, onLimb(a.arm, [0, TURN], [0.2, 0.44], 0.007), { nu: 17, nv: 6, closed: true });
      plate(C, main, onLimb(a.arm, [0, TURN], [0.55, 0.97], (q, t) => 0.009 + 0.012 * bell(t, 0.66, 0.12)),
        { nu: 23, nv: 10, closed: true });
      plate(C, trim, onLimb(a.arm, [a.out - 0.55, a.out + 0.55], [0.6, 0.86], (q, t) => 0.014 + 0.012 * bell(t, 0.66, 0.12)),
        { nu: 7, nv: 7 });
      C.on('legs');
      plate(C, trim, onLimb(a.leg, [0, TURN], [L(0.1), L(0.45)], 0.008), { nu: 25, nv: 9, closed: true });
      plate(C, main, onLimb(a.leg, [a.k * 0.6 - 1.3, a.k * 0.6 + 1.3], [L(0.1), L(0.4)], 0.014), { nu: 15, nv: 8 });
      plate(C, main, onLimb(a.leg, [PI, PI + TURN], [L(0.57), L(0.96)], (q, t) => 0.010 + 0.01 * bell(t, L(0.68), 0.14)),
        { nu: 25, nv: 11, closed: true });
      plate(C, deep, onLimb(a.leg, [PI - 0.5, PI + 0.5], [L(0.62), L(0.78)], 0.024), { nu: 7, nv: 5 });
      for (const t of [0.66, 0.74]) strip(C, lit, onLimb(a.leg, [PI - 0.3, PI + 0.3], [L(t), L(t)], 0.03), [0, 0], [1, 0],
        { r: 0.003, out: 0 });
      // the lamp in the palm
      const palm = a.arm.at(-a.out, 1, 0.004);
      const at = { p: plus(palm.p, a.fore, 0.052), d: palm.d, b: a.bone('wrist') };
      lamp(C.on('hands'), c, at, 0.011, trim);
    }
    joints(C, F, main, trim, { size: 0.92 });
  },
};

export function armor(G, c, body, held, others, kind) {
  const on = partsOf(c);
  const bare = bareOf(body);
  const made = tailor();
  const C = sectioned(made, on);
  const m = on.top || on.legs
    ? tight(C, bare, { gap: 0.003, pattern: kind === 'reactor' ? 'trunks' : 'plain', paint: 'under', cloth: kind === 'dragon' ? 2 : 1,
      sign: 'none', trim: false }, on)
    : mapOf(bare);
  const main = finish(c, 'main');
  const mats = { main, trim: metal('second', 0.16), deep: { kind: 'matte', paint: 'under', rough: 0.5 } };
  if (kind === 'trooper') mats.trim = { kind: 'paint', paint: 'second', rough: 0.3 };
  KINDS[kind](C, frameOf(bare, m.S, { boots: others.find((b) => b.id === 'boots') }), c, mats, bare);
  neckband(C.on('top'), bare, m, mats.deep, kind === 'trooper' ? mats.deep : mats.trim);
  if (kind !== 'reactor' && on.belt) {
    belt(C.on(on.top ? 'top' : 'legs'), m, kind === 'trooper' ? mats.deep : leather('second'), mats.trim,
      { gap: on.top ? 0.017 : 0.008, wide: 0.014, sign: kind === 'trooper' ? 'square' : 'round' });
  }
  const parts = made.done();
  const hidden = ends(G, parts, body, others, on,
    { boot: kind === 'samurai' ? mats.deep : main, glove: kind === 'reactor' ? main : mats.deep });
  return { worn: true, parts, bone: null, ahead: 0.004, hides: hidesUnder(m, on, hidden) };
}
