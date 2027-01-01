// The cuts, mostly for guys. Each is a shape around the head: `shape` gets a place on the head and says how far the hair stands off
// it there (`h`, in meters), and where else it moves (`move`). To add one: a line here, and its name in HAIR in avatar-choices.js.
//
// A place has x (left and right), y (up) and z (ahead) from -1 to 1, `az` how far around it is (0 in front, 180 behind), `el` how high,
// `side` which side, `edge` how far in from the hairline, all in degrees, and `r` how big the head is there.
// `line(az, side)` is where the hair starts, `until` where it ends, `scalp` colors the skin: that's how a fade is made.
// `more` adds spikes and dreads.

import { HAIRLINE, long } from './hair.js';

const { abs, exp, sin, PI, hypot, sqrt, max, min } = Math;
const clamp = (v) => max(0, min(v, 1));
const soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const bell = (v, middle, wide) => exp(-(((v - middle) / wide) ** 2));
function random(seed) {
  let a = seed;
  return () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
}
/** `many` places all over the head, just as far apart. */
function spread(many) {
  return Array.from({ length: many }, (_, i) => {
    const y = 1 - (i + 0.5) / many * 2;
    const a = i * 2.39996;
    return [sin(a) * sqrt(1 - y * y), y, Math.cos(a) * sqrt(1 - y * y)];
  });
}
/** Round lumps: 1 in the middle of one, and 0 between two. */
function lumps(many) {
  const all = spread(many);
  const size = 3.6 / sqrt(many);
  return ([x, y, z]) => {
    let [first, next] = [9, 9];
    for (const q of all) {
      const d = hypot(x - q[0], y - q[1], z - q[2]);
      if (d < first) [first, next] = [d, first];
      else if (d < next) next = d;
    }
    return sqrt(clamp((next - first) / size * 1.6));
  };
}
/** How far it is to the side of a box with round edges. */
const box = (x, y, z, [wide, tall, deep], n) => (abs(x / wide) ** n + abs(y / tall) ** n + abs(z / deep) ** n) ** (-1 / n);

// where on the head
const top = (y) => soft(0.35, 0.8, y);
const front = (y, z) => soft(0.05, 0.7, z) * soft(0.3, 0.6, y);
/** Only hair on top: the sides are shaved up to here. */
const high = (at) => (az) => mix(33, at, soft(35, 62, az));
const shaved = (much = 0.5, fade = 34) => ({ line: HAIRLINE, much, fade });
/** Straight across the forehead, lower or higher than it grows. */
const straight = (lower) => (az) => HAIRLINE(az) - lower * (1 - soft(38, 62, az));

const fine = lumps(420);
const tight = lumps(900);
const big = lumps(150);

/** A parting on one side, with a groove, and the hair combed over from there. */
const parted = (x, z, y, at) => bell(x, at, 0.035) * soft(-0.35, 0, z) * soft(0.25, 0.5, y);

/** Places for spikes, twists and dreads: `where` says if one goes there. */
const roots = (many, where) => spread(many).map(([x, y, z]) => ({ d: [x, y, z], az: abs(Math.atan2(x, z)) * 180 / PI,
  el: Math.asin(y) * 180 / PI })).filter((q) => q.el > HAIRLINE(q.az) + 3 && where(q));
/** Spikes that bend toward `to`. */
function spikes({ skull, tube, plus, unit }, list, { size, thick, to, seed = 5 }) {
  const rnd = random(seed);
  for (const { d, az, el } of list) {
    const length = (typeof size === 'function' ? size({ d, az, el }) : size) * (0.8 + 0.4 * rnd());
    const way = unit(plus(d, [(rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.5]));
    const bend = to(d);
    const path = [0, 1, 2, 3, 4].map((i) => plus(plus(skull.on(d, -0.002), way, length * i / 4), bend, length * (i / 4) ** 2));
    tube(path, (t) => thick * (1 - t) ** 0.75 + 0.0003, { dark: 0.3 });
  }
}
/** Dreads that go to the back and hang down: behind the ears, or `over` them. */
function dreads({ skull, tube, plus, unit, body, free }, list, { length, thick, over = false, seed = 3 }) {
  const rnd = random(seed);
  for (const { d, az } of list) {
    const ahead = 1 - soft(60, 120, az);
    let way = unit(plus(d, [0, 0.2, -1.2 * ahead]));
    let p = skull.on(d, 0.001);
    const path = [p];
    const steps = 16;
    const far = length * (0.85 + 0.3 * rnd());
    for (let i = 1; i <= steps; i++) {
      p = plus(p, way, far / steps);
      const out = skull.toward(p);
      const gap = skull.height(p);
      if (gap < thick * 1.2 && p[1] > skull.c[1] - 0.1) p = plus(p, out, thick * 1.2 - gap);
      const on = body?.(p);
      if (on && on.gap < thick * 1.3) p = plus(p, on.out, thick * 1.3 - on.gap);
      const before = soft(-0.06, 0.03, p[2] - skull.c[2]); // not in the face, and not on an ear
      const ear = !over && free(p) < 1.5 ? 1 : 0;
      way = unit(plus(way, [0, -0.34 * (1 - before * (over ? 0.3 : 0.8)), (over ? -0.2 : -0.5) * before - 0.7 * ear]));
      path.push(p);
    }
    const phase = rnd() * 6;
    tube(path, (t) => thick * (1 + 0.09 * sin(t * length * 420 + phase)) * (t > 0.93 ? sqrt(max(0, 1 - ((t - 0.93) / 0.07) ** 2)) : 1)
      + 0.0002, { sides: 7, dark: 0.5 });
  }
}

/** A knot of hair at the place `d`, `size` big. */
const knot = (d, size) => ({ skull, tube, plus }) => {
  const turns = Array.from({ length: 13 }, (_, i) => i / 12);
  tube(turns.map((t) => plus(skull.on(d, -0.002), d, size * 1.9 * t)),
    (t) => size * (0.42 + 0.58 * soft(0.05, 0.3, t)) * sqrt(max(0, 1 - max(0, (t - 0.5) / 0.5) ** 2)) * (1 + 0.05 * sin(t * 26)) + 0.0002,
    { sides: 16, dark: 0.7 });
};
/** Combed tight to a knot. */
const pulled = ({ x, y, z }) => { const lock = sin(x * 26) ** 2;
  return { h: 0.0045 + (0.003 + 0.0012 * lock) * top(y + 0.1) + 0.002 * front(y, z), dark: 0.16 * (1 - lock), comb: x * 0.09 }; };

export const CUTS = {
  // ---- short ----
  buzz: { edge: 3, shape: () => ({ h: 0.0032 }) },
  crew: { line: straight(0), shape: ({ x, y, z, r }) => ({ comb: x * 0.09,
    h: mix(0.0045, max(0.007, min(0.014, box(x, y, z, [0.085, 0.12, 0.098], 4) - r)), top(y)) + 0.004 * front(y, z) }) },
  hightight: { line: high(36), edge: 13, scalp: shaved(0.7, 26), shape: ({ y, z }) => ({ h: 0.0075 + 0.005 * front(y, z) }) },
  fade: { line: high(24), edge: 12, scalp: shaved(0.75, 34),
    shape: ({ d, y, z }) => { const on = fine(d); return { h: 0.005 + (0.008 + 0.005 * on) * top(y) + 0.003 * front(y, z),
      dark: 0.3 * (1 - on) }; } },
  crop: { line: straight(8), edge: 4, shape: ({ d, y, z, x }) => { const on = fine([x * 1.4, y, z * 0.7]);
    return { h: 0.0045 + (0.0075 + 0.003 * on) * top(y) + 0.004 * front(y, z), dark: 0.2 * (1 - on) * top(y), move: [0, 0,
      0.003 * front(y, z)] }; } },
  waves: { fine: true, line: straight(0), edge: 3, shape: ({ x, y, z }) => { // rings around the crown
    const far = Math.acos(clamp((y * 0.88 - z * 0.47 + 1) / 2) * 2 - 1);
    const ring = 0.5 + 0.5 * sin(far * 36 + 0.7 * sin(Math.atan2(x, z) * 9));
    return { h: 0.0035 + 0.0016 * ring, dark: 0.55 * (1 - ring) }; } },
  cornrows: { fine: true, line: straight(-1), edge: 3, scalp: { much: 0.45 }, shape: ({ x, z, y, edge }) => {
    const row = abs(sin((x * 4.5 + 0.5) * PI)); // from the forehead to the back
    const knot = 0.5 + 0.5 * sin(Math.atan2(y, z) * 46 + Math.round(x * 4.5) * 2);
    const on = soft(0.42, 0.85, row);
    return { h: -0.003 + on * (0.0095 + 0.0022 * knot) * soft(0, 7, edge), dark: 0.5 * (1 - on) + 0.3 * (1 - knot) * on }; } },

  // ---- to the side, back and up ----
  swept: { line: (az, side) => HAIRLINE(az) - 8 * soft(-30, 40, az * side) * (1 - soft(50, 66, az)), shape: ({ x, y, z }) => {
    const cut = parted(x, z, y, -0.42);
    return { h: 0.005 + 0.013 * top(y) + 0.009 * front(y, z) * soft(-0.5, 0, x) - 0.008 * cut, dark: 0.7 * cut, comb: z * 0.09,
      move: [0.007 * front(y, z), 0, 0.006 * front(y, z)] }; } },
  sidepart: { shape: ({ x, y, z }) => { const cut = parted(x, z, y, 0.45);
    return { h: 0.0045 + 0.009 * top(y) + 0.008 * front(y, z) * soft(0.5, 0.1, x) - 0.009 * cut, dark: 0.8 * cut, comb: z * 0.09 + x * 0.02,
      move: [-0.005 * front(y, z), 0.002 * front(y, z), 0.002 * front(y, z)] }; } },
  slick: { line: straight(-2), shape: ({ x, y, z }) => { const lock = sin(x * 24) ** 2;
    return { h: 0.006 + (0.007 + 0.0018 * lock) * top(y) + 0.006 * soft(-0.4, -0.9, z) * soft(0.2, -0.3, y), comb: x * 0.09,
      dark: 0.18 * (1 - lock) * top(y) }; } },
  undercut: { line: high(33), edge: 9, scalp: shaved(0.65, 14), shape: ({ x, y, z, edge }) => { const lock = sin(x * 21) ** 2;
    return { h: 0.005 + 0.011 * soft(0, 26, edge) + 0.006 * front(y, z) + 0.002 * lock, comb: x * 0.09, dark: 0.2 * (1 - lock),
      move: [0, 0, -0.006 * soft(0, -0.6, z)] }; } },
  quiff: { edge: 4, shape: ({ x, y, z }) => { const up = bell(z, 0.62, 0.34) * soft(0.3, 0.6, y) * bell(x, 0.05, 0.5);
    return { h: 0.005 + 0.009 * top(y) + 0.02 * up + 0.002 * up * sin(x * 30), comb: x * 0.09, move: [0.004 * up, 0.011 * up,
      0.004 * up] }; } },
  pompadour: { edge: 4, shape: ({ x, y, z }) => { const up = bell(z, 0.6, 0.42) * soft(0.25, 0.55, y) * bell(x, 0, 0.62);
    return { h: 0.005 + 0.012 * top(y) + 0.027 * up, comb: x * 0.09, move: [0, 0.01 * up, 0.013 * up] }; } },
  fauxhawk: { fine: true, scalp: { much: 1 }, shape: ({ x, y, z }) => { const ridge = bell(x, 0, 0.3) * top(y + 0.1);
    const tooth = 0.72 + 0.28 * abs(sin(Math.atan2(z, y) * 7));
    return { h: 0.004 + ridge * (0.02 + 0.014 * front(y, z)) * tooth, dark: 0.25 * (1 - tooth) * ridge, move: [0, 0.004 * ridge, 0] }; } },
  flattop: { fine: true, edge: 4, scalp: shaved(0.8, 20), line: (az) => max(HAIRLINE(az), mix(31, 8, soft(40, 66, az)) - soft(70,
    120, az) * 20),
    shape: ({ x, y, z, r, el }) => ({ h: mix(0.0035, max(0.006, box(x, y, z, [0.0785, 0.119, 0.09], 6) - r), soft(20, 42, el)) }) },
  hightop: { fine: true, edge: 4, scalp: shaved(0.8, 26), line: (az) => max(HAIRLINE(az), mix(31, 20, soft(40, 66, az))),
    shape: ({ d, x, y, z, r, el }) => { const on = tight(d);
      return { h: mix(0.003, max(0.006, box(x, y, z, [0.079, 0.148, 0.09], 6) - r), soft(20, 42, el)) + 0.0016 * on,
        dark: 0.35 * (1 - on) }; } },

  // ---- spikes ----
  spiky: { shape: ({ y }) => ({ h: 0.004 + 0.004 * top(y), dark: 0.2 }), more: (kit) => spikes(kit, roots(210, () => true),
    { size: ({ el }) => mix(0.022, 0.042, soft(10, 50, el)), thick: 0.0125, to: () => [0, 0.25, 0.1] }) },
  spikytop: { shape: ({ y }) => ({ h: 0.004 + 0.005 * top(y) }), more: (kit) => spikes(kit, roots(250, ({ el }) => el > 42),
    { size: 0.037, thick: 0.0125, to: (d) => [-d[0] * 0.4, 0.3, 0.35], seed: 11 }) },
  messy: { line: straight(3), shape: ({ d, y }) => { const on = big(d);
    return { h: 0.006 + (0.007 + 0.004 * on) * top(y + 0.15), dark: 0.15 * (1 - on) }; },
    more: (kit) => spikes(kit, roots(170, ({ el }) => el > 24), { size: 0.036, thick: 0.0155, seed: 23,
      to: (d) => [0.5 - d[0] * 0.3, -0.35 + 0.4 * d[2], d[2] > 0.2 ? 0.75 : 0.1] }) },
  mohawk: { fine: true, scalp: shaved(0.35, 10), line: (az) => (az < 90 ? 31 : mix(-38, 0, soft(178, 140, az))), edge: 3,
    shape: ({ x, y, z }) => { const on = bell(x, 0, 0.13); const far = Math.atan2(z, y);
      const tooth = 0.8 + 0.2 * abs(sin(far * 6));
      return { h: on > 0.16 ? (on - 0.16) * 0.062 * tooth * soft(1.3, 0.6, far) * soft(-2.4, -0.9, far) : -0.006,
        dark: 0.3 * (1 - tooth) }; } },
  liberty: { scalp: shaved(0.35, 10), more: ({ skull, tube, plus }) => { // one row of big spikes
    for (let i = 0; i < 9; i++) { const a = mix(58, -42, i / 8) * PI / 180;
      const d = [0.0001, Math.cos(a), sin(a)];
      const size = 0.072 - 0.0022 * abs(i - 3) ** 1.5;
      tube([0, 1, 2, 3, 4, 5].map((k) => plus(skull.on(d, -0.004), d, size * k / 5)), (t) => 0.0175 * (1 - t) ** 0.85 + 0.0003,
        { sides: 12 }); } } },

  // ---- over the forehead ----
  fringe: { fine: true, line: straight(13), edge: 7, shape: ({ x, y, z }) => { const lock = sin(x * 17 + 0.6) ** 2;
    return { h: 0.006 + 0.01 * top(y) + 0.008 * front(y, z) + 0.0022 * lock * soft(0.2, 0.7, z),
      dark: 0.22 * (1 - lock) * soft(0.2, 0.7, z), comb: x * 0.09,
      move: [0, 0, 0.004 * soft(0.3, 0.8, z)] }; } },
  moptop: { fine: true, edge: 9, line: (az) => (az < 60 ? mix(14, 9, soft(20, 55, az)) : mix(max(HAIRLINE(az), mix(9, 4, soft(60,
    72, az))), HAIRLINE(az), soft(118, 138, az))),
    shape: ({ x, y, z, el }) => ({ h: 0.011 + 0.003 * soft(40, 5, el) * (1 - soft(0.2, -0.6,
      z)) + 0.008 * top(y) + 0.0015 * sin(x * 22), comb: x * 0.09 }) },
  curtains: { fine: true, edge: 8, line: (az) => HAIRLINE(az) + 4 * bell(az, 0, 12) - 24 * bell(az, 47, 17), shape: ({ x, y, z }) => {
    const cut = bell(x, 0, 0.035) * soft(-0.3, 0.1, z);
    return { h: 0.006 + 0.012 * top(y) + 0.011 * bell(abs(x), 0.5, 0.35) * soft(0.1, 0.7, z) - 0.01 * cut, dark: 0.75 * cut,
      comb: z * 0.09 }; } },
  skater: { fine: true, edge: 8, line: (az, side) => HAIRLINE(az) - 27 * soft(-38, 34, az * side) * (1 - soft(50, 64, az)),
    shape: ({ x, y, z, az, side }) => {
    const far = soft(-30, 40, az * side) * soft(0.1, 0.6, z); const lock = sin(x * 11 + y * 9) ** 2;
    return { h: 0.007 + 0.013 * top(y) + 0.009 * far + 0.002 * lock * far, dark: 0.25 * (1 - lock) * far, comb: (z + y) * 0.07,
      move: [0.004 * far, 0, 0.004 * far] }; } },

  // ---- curls, twists and dreads ----
  shortafro: { edge: 5, shape: ({ d, edge }) => { const on = fine(d);
    return { h: 0.004 + 0.022 * sqrt(soft(-8, 40, edge)) + 0.004 * on, dark: 0.6 * (1 - on) }; } },
  afro: { fine: true, edge: 5, shape: ({ d, edge }) => { const on = fine(d);
    return { h: 0.004 + 0.056 * sqrt(soft(-6, 50, edge)) + 0.0065 * on, dark: 0.6 * (1 - on) }; } },
  curlytop: { line: high(20), edge: 9, scalp: shaved(0.85, 30), shape: ({ d, y, z }) => { const on = big(d);
    return { h: 0.004 + (0.01 + 0.014 * on) * soft(0.25, 0.6, y) + 0.005 * front(y, z), dark: 0.6 * (1 - on) * soft(0.25, 0.6, y) }; } },
  twists: { scalp: shaved(0.85, 30), line: high(22), edge: 10, shape: () => ({ h: 0.004, dark: 0.4 }),
    more: (kit) => { const rnd = random(8); for (const { d } of roots(260, ({ el, az }) => el > mix(30, 26, soft(40, 90, az)))) {
      const way = kit.unit(kit.plus(d, [(rnd() - 0.5) * 0.7, 0.2, (rnd() - 0.5) * 0.7]));
      const size = 0.027 * (0.8 + 0.4 * rnd());
      kit.tube([0, 1, 2, 3, 4, 5, 6].map((i) => kit.plus(kit.plus(kit.skull.on(d, 0), way, size * i / 6), [0, -1, 0],
        0.011 * (i / 6) ** 2)),
        (t) => 0.0068 * (1 + 0.12 * sin(t * 15)) * (t > 0.8 ? sqrt(max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 1) + 0.0002, { sides: 7,
          dark: 0.5 }); } } },
  locs: { shape: () => ({ h: 0.003, dark: 0.5 }), more: (kit) => dreads(kit, roots(200, () => true), { length: 0.11, thick: 0.0082 }) },
  longlocs: { shape: () => ({ h: 0.003, dark: 0.5 }), more: (kit) => dreads(kit, roots(150, () => true), { length: 0.2,
    thick: 0.0094, over: true }) },

  // ---- long behind, and less of it ----
  mullet: { line: straight(5), shape: ({ d, y, z, x }) => { const on = big(d);
    return { h: 0.006 + (0.01 + 0.003 * on) * top(y) + 0.004 * front(y, z), dark: 0.15 * (1 - on), comb: x * 0.09 }; },
  strands: long({ length: 0.19, steps: 14, high: 0.012, ripple: { size: 0.008, turns: 1.6 }, back: 0.8, seed: 31, from: 122 }) },
  manbun: { shape: pulled, more: knot([0, 0.84, -0.54], 0.019) },
  bun: { shape: pulled, more: knot([0, 0.5, -0.87], 0.026) },
  viking: { fine: true, scalp: shaved(0.5, 14), edge: 11, line: (az) => (az < 90 ? 31 : 20), shape: ({ x, y,
    z }) => { const on = soft(0.47, 0.36, abs(x));
    return { h: on > 0 ? -0.004 + on * (0.014 + 0.005 * front(y, z)) : -0.006, comb: x * 0.09 }; },
  more: ({ skull, body, tube, plus, unit }) => { // and one braid
    let p = skull.on([0, 0.35, -0.94], 0.006);
    let way = [0, 0.1, -1];
    const path = [p];
    for (let i = 0; i < 46; i++) {
      p = plus(p, way, 0.005);
      const on = body?.(p);
      if (on && on.gap < 0.016) p = plus(p, on.out, 0.016 - on.gap);
      way = unit(plus(way, [0, -0.2, 0]));
      path.push(p);
    }
    tube(path, (t) => (0.0135 - 0.005 * t) * (0.72 + 0.28 * abs(sin(t * 38))) * (t > 0.96 ? 0.5 : 1), { sides: 10 }); } },
  peak: { line: (az) => HAIRLINE(az) - 7 * bell(az, 0, 11) + 11 * bell(az, 34, 14), edge: 4, shape: ({ x,
    y }) => ({ h: 0.0055 + 0.007 * top(y), comb: x * 0.09 }) },
  receding: { line: (az) => HAIRLINE(az) + 11 * bell(az, 0, 22) + 24 * bell(az, 38, 18), edge: 11,
    shape: ({ y }) => ({ h: 0.004 + 0.003 * top(y) }) },
  balding: { until: (az) => mix(40, 30, soft(60, 180, az)), line: (az) => mix(62, HAIRLINE(az), soft(56, 84, az)), edge: 5,
    scalp: { much: 0 }, shape: () => ({ h: 0.0075 }) },
};
