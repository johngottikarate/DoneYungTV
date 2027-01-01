// The gothic style: bat wings, a crown of thorns, the black helmet, and the bats in the mist.
import {
  sin, cos, min, max, abs, PI, atan2, clamp, mix, soft, plus, unit, cross, count, random, along, curve, circle, loft, lathe, sweep, tube,
  ball, bevel,
} from './gear-kit.js';
import { metal, black, light, glass } from './gear-matter.js';

/** What changes when somebody picks the gothic style. Their own choices still win. */
const GOTHIC = {
  knight: { main: '#3a3a43', second: '#120a1c', glow: '#a516e6', power: 0.7, visor: 'bars', crest: 'spine' },
  crown: { main: '#2c2b33', second: '#4a4854', glow: '#a516e6', power: 0.8 },
  wings: { main: '#4a1470', second: '#45434e', glow: '#a516e6', power: 0.6 },
};

/** Worn bright on every other line of a section, like the edge of an old blade. */
const worn = { crease: 30, extra: (i) => [1, 0, i % 2 ? 0 : 1, 1] };
/** A claw or thorn: a path that gets thinner, with a flat side so it has an edge. */
const claw = (G, mat, path, r, { map, more, flat = 0.6, n = 6 } = {}) =>
  G.add(mat, sweep(path, (t) => circle(max(r * (1 - t) ** 0.8, r * 0.02), n, max(r * flat * (1 - t) ** 0.8, r * 0.02))),
      { map, more, ...worn });

// ---- bat wings ----------------------------------------------------------------------------------
// Flat plan of the left wing in meters, from its root: an arm up to the wrist, four fingers, and skin between them.
const WRIST = [0.27, 0.27], HIP = [[0.27, 0.27], [0.15, 0.13], [0.05, -0.02], [0.02, -0.20]];
const FINGERS = [
  [[0.44, 0.40], [0.66, 0.40], [0.84, 0.26]], [[0.45, 0.25], [0.64, 0.10], [0.72, -0.14]],
  [[0.38, 0.12], [0.49, -0.08], [0.50, -0.34]], [[0.29, 0.06], [0.31, -0.14], [0.26, -0.38]],
];

function batWings(G, c, { put, root: [x0, y0, z0] }) {
  const k = c.size, bone = black('second'), skin = glass('main', { dense: 0.95, bend: 0.006, bubbles: 0.6, dark: 0.25, sheet: 1 });
  const ribs = [...FINGERS.map((f) => [WRIST, ...f]), HIP].map((f) => curve(f.map(([x, y]) => [x, y, 0]), 15));
  for (const s of [-1, 1]) {
    const more = { sway: { at: put([x0 + s * 0.022, y0, z0]), side: s, deg: 7, hz: 0.27, late: 0 } };
    // the whole wing is cupped and leans back
    const set = ([x, y, z = 0], lift = 0) => {
      const a = 0.50 + 0.25 * x, out = lift + z + 0.10 * sin(clamp(x / 0.8) * PI) - 0.05 * y * y;
      return put([x0 + s * (0.022 + x * cos(a) * k), y0 + y * k, z0 - (x * sin(a) - out) * k]);
    };
    const rib = (r, t) => { const g = clamp(t) * 14, i = min(Math.floor(g), 13); return r[i].map((v, q) => mix(v, r[i + 1][q], g - i)); };
    for (let q = 0; q < 4; q++) {
      // the edge hangs in a bow between two fingers, and is torn a little
      const torn = (v) => 1 - 0.30 * sin(PI * v) ** 0.8 + 0.035 * sin(v * 17 + q * 5) * sin(PI * v);
      const at = (t, v) => {
        const p = plus(rib(ribs[q], t * torn(v)).map((e) => e * (1 - v)), rib(ribs[q + 1], t * torn(v)), v);
        return set(p, -0.030 * sin(PI * v) * sin(PI * clamp(t * 0.9)));
      };
      G.add(skin, loft(count(7, (i, t) => count(9, (j, v) => at(t, v))), { loop: false, ends: false }), { crease: 181, more });
      G.add(light({ core: 0.4, halo: 0.7 }), tube(count(11, (i, v) => at(1, v)), 0.0009 * k, 3), { more });
      for (const v of [0.5]) G.add(bone, tube(count(5, (i, t) => at(0.25 + t * 0.7, v)), (t) => mix(0.0014, 0.0005, t) * k, 3), { more });
    }
    ribs.slice(0, 4).forEach((r, q) => claw(G, bone, count(9, (i, t) => set(rib(r, t), 0.002)), (0.0082 - q * 0.0008) * k,
          { more, flat: 0.8, n: 5 }));
    // the arm, with a knot at the elbow and a claw on the wrist
    const arm = curve([[0, 0], [0.06, 0.12], [0.16, 0.16], WRIST].map(([x, y]) => [x, y, 0]), 11).map((p) => set(p, 0.003));
    G.add(bone, sweep(arm, (t) => circle(mix(0.0135, 0.0095, t) * (1 + 0.35 * Math.exp(-(((t - 0.5) / 0.09) ** 2))) * k, 8)),
        { more, ...worn });
    G.add(bone, ball(0.0135 * k, 8, 6), { map: (p) => plus(set([...WRIST, 0], 0.002), p), more });
    claw(G, bone, curve([[0.262, 0.272], [0.272, 0.325], [0.315, 0.365], [0.365, 0.372]].map(([x, y]) => [x, y, 0]),
          8).map((p) => set(p, 0.003)),
      0.0088 * k, { more });
    FINGERS.forEach((f) => G.add(bone, ball(0.0062 * k, 6, 4), { map: (p) => plus(set([...f[0], 0], 0.002), p), more }));
  }
}

// ---- a crown of thorns --------------------------------------------------------------------------
/** on(az, out) is a point on the band around the head, out(az) the way away from it. */
function thornCrown(G, c, { put, on, away }) {
  const k = c.size, wood = black('main'), rnd = random(11), strands = 3;
  const way = (q) => (az) => {
    const a = az * (4 + q) + q * 2.1;
    return plus(on(az, 0.0035 + 0.0035 * cos(a)), [0, 1, 0], 0.0068 * sin(a) + 0.0018 * sin(az * 11 + q * 3));
  };
  for (let q = 0; q < strands; q++) {
    const path = count(40, (i) => way(q)(i / 40 * 2 * PI));
    G.add(wood, sweep(path, (t, i) => circle((0.0036 - q * 0.0004) * (1 + 0.22 * sin(i * 2.3 + q)), 5), { ring: true }), { map: put, ...worn
        });
  }
  const spike = (az, long, r, { lift, lean, side = 0 }) => {
    const d = away(az), t = [d[2], 0, -d[0]], from = plus(on(az, 0.0025), [0, 1, 0], 0.003 * lift),
      dir = unit(plus(plus(d.map((v) => v * lean), [0, 1, 0], lift), t, side));
    claw(G, wood, count(6, (i, u) => plus(plus(from, dir, long * u), [0, 1, 0], long * 0.22 * u * u * (lift > 0 ? 1 : -0.4))), r, { map: put
        });
    return plus(from, dir, 0.009);
  };
  // the tall ones stand in front and get lower towards the back
  for (let i = 0; i < c.many; i++) {
    const az = i / c.many * 2 * PI, big = (i % 2 ? 0.58 : 1) * mix(0.45, 1, soft(-1, 1, cos(az)));
    const o = spike(az, 0.105 * k * big, 0.0080 * mix(0.7, 1, big) * k ** 0.5, { lift: 1, lean: 0.26, side: 0.10 * sin(i * 2.4) });
    if (i % 2 === 0 && cos(az) > -0.4) {
      const d = away(az), at = plus(o, d, 0.0052);
      G.add(light({ core: 0.6, halo: 1.4 }), ball(0.0038, 6, 5), { map: (p) => put(plus(at, [p[0], p[1] * 1.7, p[2]])) });
    }
  }
  for (let i = 0; i < 26; i++) {
    const az = (i + rnd() * 0.7) / 26 * 2 * PI, up = rnd() * 1.7 - 0.9;
    spike(az, (0.012 + 0.014 * rnd()) * k ** 0.5, 0.0022, { lift: up, lean: 1, side: rnd() * 1.6 - 0.8 });
  }
}

// ---- the black helmet ---------------------------------------------------------------------------
/** Bars like the gate of a castle in front of the face, under a pointed brow. shell(az, y, k) is a point on the helmet. */
function gate(G, c, { put, shell, gap, brow, low }) {
  const bar = black('main'), n = 7, eyes = brow - 0.046;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1) * 2 - 1, az = u * 0.56, top = eyes + 0.014 * (1 - abs(u));
    let foot = low + 0.004; while (gap(foot) < abs(az) + 0.02) foot += 0.002;
    const path = count(6, (j, t) => shell(az, mix(top, foot, t), 1.006));
    G.add(bar, sweep(path, [[0.0042, 0], [0, 0.0030], [-0.0042, 0], [0, -0.0024]],
          { fixed: true, up: (j) => unit([path[j][0], 0, path[j][2]]) }), { map: put, ...worn });
  }
  const across = (y, r, lift) => {
    const path = count(13, (i, t) => { const u = t * 2 - 1, h = y + lift * (1 - abs(u)); return shell(u * gap(h), h, 1.012); });
    G.add(bar, sweep(path, [[r, 0], [r * 0.3, 0.0032], [-r * 0.3, 0.0032], [-r, 0], [0, -0.0022]],
          { fixed: true, up: (j) => unit([path[j][0], 0, path[j][2]]) }), { map: put, ...worn });
  };
  across(eyes, 0.0062, 0.014); across(eyes - 0.040, 0.0036, 0.008);
  // a brow that comes down to a point between the eyes
  const brows = (v) => count(15, (i, t) => { const u = t * 2 - 1, y = brow + 0.004 - v * (0.008 + 0.026 * (1 - abs(u)) ** 1.5);
        return shell(u * gap(brow), y, 1.012 + 0.012 * sin(v * PI)); });
  G.add(bar, loft([brows(0), brows(0.5), brows(1)], { loop: false, ends: false }),
      { map: put, crease: 40, extra: (i, p, [, v]) => [1, 0, v > 0.9 ? 1 : 0, 1] });
  G.add(light({ core: 0.5, halo: 1.1 }), tube(brows(1).map((p) => plus(p, [0, 1, 0], -0.0016)), 0.0009, 4), { map: put });
}

/** Spikes over the top of the helmet, like a backbone, and two fins on the sides. */
function spine(G, c, { put, shell, top, front, rear }) {
  const steel = black('main');
  const ridge = (a) => { const q = cos(a) > 0 ? front : rear, r = 1 / ((sin(a) / top) ** 2.05 + (abs(cos(a)) / q) ** 2.05) ** (1 / 2.05);
      return [0, sin(a) * r, cos(a) * r]; };
  for (let i = 0; i < 8; i++) {
    const t = i / 7, a = mix(0.62, PI - 0.30, t), o = ridge(a), long = mix(0.026, 0.062, sin(PI * mix(0.18, 0.85, t)));
    const path = count(6, (j, u) => plus(plus(o, [0, sin(a), cos(a)], long * u - 0.005), [0, cos(a) * -0.2, -1], long * 0.55 * u * u));
    G.add(steel, sweep(path, (u) => { const r = (1 - u) ** 0.85 + 0.01;
            return [[0.0042 * r, 0], [0, 0.0125 * r], [-0.0042 * r, 0], [0, -0.0125 * r]]; }, { fixed: true, up: [0, sin(a) * 0.1, -1] }),
        { map: put, ...worn });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const o = shell(s * (1.45 + i * 0.13), 0.026 - i * 0.022, 0.90), long = 0.104 - i * 0.022, d = unit([s * 0.62, 0.55 - i * 0.28, -0.75]);
    claw(G, steel, count(5, (j, u) => plus(plus(o, d, long * u), [s * -0.15, 0.5, -0.1], long * 0.42 * u * u)), 0.0125 - i * 0.0022,
        { map: put, flat: 0.4, n: 5 });
  }
}

// ---- bats ---------------------------------------------------------------------------------------
/** A small bat, looking along +z. gear-draw.js lets it fly: x tells how far out on the wing a point is. */
function bat(G, k, id) {
  const fur = { kind: 'bat', paint: 'second', rough: 0.6
    }, mine = (crease = 60) => ({ crease, extra: (i, p) => [1, id, clamp(abs(p[0]) / k), k] });
  G.add(fur, lathe([[0, -0.30], [0.085, -0.16], [0.12, 0.05], [0.09, 0.20], [0.10, 0.28], [0.06, 0.37], [0, 0.41]], 6),
      { map: ([x, y, z]) => [x * k, z * 0.9 * k, y * k], ...mine() });
  const lead = along([[0, 0.16], [0.36, 0.34], [0.62, 0.20], [1, -0.16]]),
    rear = (t) => -0.20 - 0.10 * t + 0.20 * abs(sin(t * PI * 3)) ** 0.7 * (1 - t * 0.3);
  for (const s of [-1, 1]) {
    G.add(fur, loft([0, 0.5, 1].map((v) => count(13,
              (i, t) => [s * (0.05 + 0.95 * t) * k, 0.03 * sin(v * PI) * k, mix(lead(t), min(rear(t), lead(t)), v) * k])),
          { loop: false, ends: false }), mine(181));
    G.add(fur, loft([[0.045, 0], [0.03, 0.06],
            [0.002, 0.15]].map(([r, y]) => circle(r, 3).map(([a, b]) => [(s * 0.055 + a) * k, (0.06 + y) * k, (0.32 + b * 0.4) * k]))),
        mine());
  }
}

export { GOTHIC, bat, batWings, gate, spine, thornCrown };
