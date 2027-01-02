// Puts hair on a head. There are two ways: a cut is a smooth shape that somebody sculpted (cuts.js), and long hair is clay around
// strands that fall (hair.js and clay.js). Some have both. Long hair falls over the ears (OVER_EARS). All other hair stays off them.

import { clay } from './clay.js';
import { CUTS } from './cuts.js';
import { grow, HAIRLINE, STYLES } from './hair.js';

const DEG = Math.PI / 180;
/** These cover the ears. */
const OVER_EARS = new Set(['mane', 'lob', 'straight', 'wavy', 'bigcurls', 'bob', 'longlocs']);
const DOWN = -58; // how far down a cut can go, in degrees
const soft = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** How far a place is above or behind an ear: under 1 is on it, or in front of it or below. */
export const offEar = (ear) => (p) => {
  const up = (p[1] - ear.y) / ear.tall;
  const behind = (ear.z - p[2] - up * ear.wide * 0.22) / ear.wide;
  return Math.hypot(Math.max(0, up) / 1.15, Math.max(0, behind) / 1.2);
};

const empty = () => ({ P: [], T: [], X: [], U: [], I: [] });
/** How a point looks: `bright` is 0 in a groove and 1 on top, `comb` where it is across the combed lines, or null for none. */
function put(out, p, way, bright, comb, hang) {
  out.P.push(...p);
  out.T.push(...way);
  out.X.push(0.5 + 0.5 * bright, 1, hang, 1);
  out.U.push(comb === null ? 0 : 1, comb ?? 0);
}

/** The cut as a shell around the head: its edge goes into the skin, so the hairline is clean. */
function shell(out, cut, skull) {
  const around = cut.fine ? 240 : 160;
  const rows = cut.fine ? 110 : 74;
  const line = cut.line ?? HAIRLINE;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= around; i++) {
    const el = 90 - (90 - DOWN) * j / rows;
    const turn = (i % around) / around * 360 - 180;
    const d = skull.dir(turn * DEG, el * DEG);
    const az = Math.abs(turn);
    const side = Math.sign(turn) || 1;
    const edge = Math.min(el - line(az, side), cut.until ? cut.until(az, side) - el : 99);
    const r = skull.radius(d);
    const { h, move = [0, 0, 0], dark = 0, comb = null } = cut.shape({ x: d[0], y: d[1], z: d[2], d, az, el, side, edge, r });
    const on = soft(-0.5, cut.edge ?? 5, edge);
    const high = -0.005 + (h + 0.005) * on;
    const p = plus(plus(skull.c, d, r + high), move, on);
    put(out, p, [0, -1, 0], 1 - dark, comb, soft(-0.02, 0.24, skull.c[1] - p[1]));
    const w = around + 1;
    const n = j * w + i;
    if (i && j && edge > -9) out.I.push(n - w - 1, n, n - w, n - w - 1, n - 1, n);
  }
}
/** A lock, a spike or a dread: a round thing along `path`, as thick as `thick(t)` says. */
function tube(out, path, thick, { sides = 8, c = null, dark = 0 } = {}) {
  const first = out.P.length / 3;
  let u = null;
  path.forEach((p, j) => {
    const along = unit(plus(path[Math.min(j + 1, path.length - 1)], path[Math.max(j - 1, 0)], -1));
    u = unit(cross(along, u ? cross(u, along) : Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const v = cross(along, u);
    const t = j / (path.length - 1);
    for (let i = 0; i < sides; i++) {
      const a = i / sides * 2 * Math.PI;
      const q = plus(plus(p, u, Math.cos(a) * thick(t)), v, Math.sin(a) * thick(t));
      put(out, q, along, 1 - dark * (1 - soft(0, 0.3, t)), null, c ? soft(-0.02, 0.24, c[1] - q[1]) : 0);
      if (!j) continue;
      const [k, l] = [first + (j - 1) * sides, (i + 1) % sides];
      out.I.push(k + i, k + l, k + sides + l, k + i, k + sides + l, k + sides + i);
    }
  });
}
function finish(out) {
  const N = new Float32Array(out.P.length);
  const same = new Map(); // points in the same place share their normal, so there is no seam
  for (let i = 0; i < out.I.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => out.P.slice(out.I[i + k] * 3, out.I[i + k] * 3 + 3));
    const n = cross(plus(b, a, -1), plus(c, a, -1));
    for (let e = 0; e < 3; e++) for (let k = 0; k < 3; k++) N[out.I[i + e] * 3 + k] += n[k];
  }
  for (let i = 0; i < N.length; i += 3) {
    const key = `${out.P[i].toFixed(5)},${out.P[i + 1].toFixed(5)},${out.P[i + 2].toFixed(5)}`;
    const sum = same.get(key) ?? same.set(key, [0, 0, 0]).get(key);
    for (let k = 0; k < 3; k++) sum[k] += N[i + k];
  }
  for (let i = 0; i < N.length; i += 3) {
    N.set(unit(same.get(`${out.P[i].toFixed(5)},${out.P[i + 1].toFixed(5)},${out.P[i + 2].toFixed(5)}`)), i);
  }
  return { ...Object.fromEntries(['P', 'T', 'X', 'U'].map((k) => [k, Float32Array.from(out[k])])), N, I: Uint32Array.from(out.I) };
}
function both(a, b) {
  const first = a.P.length / 3;
  const join = (k) => { const all = new Float32Array(a[k].length + b[k].length); all.set(a[k]); all.set(b[k], a[k].length); return all; };
  return { ...Object.fromEntries(['P', 'N', 'T', 'X', 'U'].map((k) => [k, join(k)])),
    I: Uint32Array.from([...a.I, ...Array.from(b.I, (i) => i + first)]) };
}

/** `skulls` is the head without and with its ears, and `body` what long hair lies on, as bodyOf() in hair.js. Null without hair. */
export function hairOn(id, skulls, ear, body) {
  const over = OVER_EARS.has(id);
  const skull = skulls[over ? 1 : 0]();
  const cut = CUTS[id] ?? (over ? { shape: () => ({ h: 0.0045 }) } : null); // under long hair there's some short hair, so no skin shows
  const strands = STYLES[id] ?? cut?.strands;
  const free = over ? () => 9 : offEar(ear);
  let made = null;
  if (cut) {
    const out = empty();
    if (cut.shape) shell(out, cut, skull);
    cut.more?.({ skull, body, free, plus, unit, soft, tube: (path, thick, more) => tube(out, path, thick, { c: skull.c, ...more }) });
    made = finish(out);
  }
  if (!strands) return made;
  const fallen = clay(grow(skull, strands, body), skull, { free, lower: { bob: 13 }[id], curly: /curls|afro/.test(id), tight: 0.006 });
  return made ? both(made, fallen) : fallen;
}
/** The color of the hair on the skin itself: from which line up, how much, and over how many degrees it fades in. */
export function scalpOf(id) {
  if (!id) return { line: HAIRLINE, much: 0, fade: 1.5 };
  const { line, scalp } = CUTS[id] ?? {};
  const from = (az) => Math.max(HAIRLINE(az), line?.(az, 1) ?? -90); // a fringe hangs over skin without hair
  return { line: scalp?.line ?? from, much: scalp?.much ?? 1, fade: scalp?.fade ?? 1.5 };
}
