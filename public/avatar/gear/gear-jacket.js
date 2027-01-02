// Short, wide jackets: a varsity jacket, a bomber and a racer. They fall straight down from the chest, and a ribbed band holds them on
// the hips. Angles go around the body: 0 is the front, a quarter of TURN is their left side.
import { PI, abs, block, clamp, count, curve, hypot, max, min, mix, plus, sin, cos, soft, sweep, tube, unit } from './gear-kit.js';
import { TURN, blendBones, cord, facing, limbOf, neckOf, placed, tailor, trunkOf } from './gear-cloth.js';
import { collar, knob } from './gear-coat.js';
import { cloth, metal } from './gear-matter.js';

const RIBS = 46;
/** What the sewing needs to know about a point: how much light gets there, and how far the edge and a seam are. 0: no pattern. */
const plain = (light = 1, seam = 1) => [light, 1, seam, 0];

/** The trunk without a waist: what is under the chest falls straight down. at(angle, row, gap) */
function boxOf(S, wide) {
  const chest = S.flat - 1;
  const far = (a, v) => {
    const { p } = S.at(a, v);
    const { m } = S.rings[Math.round(v)];
    return hypot(p[0] - m[0], p[2] - m[2]);
  };
  return (a, v, gap) => {
    const q = S.at(a, v, gap);
    if (v >= chest) return q;
    const here = far(a, v);
    const above = max(...[7, 9, chest].map((row) => far(a, max(row, v))));
    // less at the sides, where the arms hang, and less near the band
    const more = max(above - here, 0) * mix(0.6, 1, wide) * (1 - 0.8 * soft(0.55, 1, abs(sin(a)))) * mix(0.5, 1, soft(1, 5, v));
    return { ...q, p: plus(q.p, [sin(a), 0, cos(a)], more) };
  };
}

/** A knitted band: every other line stands out. rows: [how far along, how far off] and point(angle, along, off). */
function ribbed(C, mat, rows, point, { from = 0, to = TURN, closed = true, many = RIBS, flip = false } = {}) {
  const lines = many * 2 + 1;
  C.sheet(mat, rows.map(([along, off]) => count(lines, (i, t) => {
    const out = i % 2;
    return { ...point(from + (to - from) * t, along, off + out * 0.0022), x: plain(out ? 1 : 0.55) };
  })), { closed, flip });
}

// ---- what is sewn on the chest ----

const ring = (n, r, turn = 0) => count(n, (i) => [sin(i / n * TURN + turn) * r, cos(i / n * TURN + turn) * r]);
/** Strokes on a field of 2 by 2. Our own signs, drawn with one thick line. */
const SIGNS = {
  tv: [
    { closed: true, line: [[-0.9, -0.75], [0.9, -0.75], [0.9, 0.35], [-0.9, 0.35]] },
    { line: [[-0.6, 1.05], [0, 0.42], [0.6, 1.05]] },
  ],
  star: [{ closed: true, line: ring(10, 1).map(([x, y], i) => (i % 2 ? [x * 0.45, y * 0.45] : [x, y])) }],
  bubble: [{ closed: true, line: ring(18, 0.85) }, { line: [[-0.42, 0.2], [-0.3, 0.42], [-0.05, 0.52]] }],
  bolt: [{ closed: true, line: [[0.3, 1], [-0.65, -0.1], [-0.05, -0.1], [-0.3, -1], [0.65, 0.15], [0.05, 0.15]] }],
};
function sign(C, c, on) {
  for (const { line, closed = false } of SIGNS[c.sign]) {
    const fine = closed ? [...line, line[0]] : line;
    const path = fine.flatMap((p, i) => (i ? count(4, (_, t) => [0, 1].map((k) => mix(fine[i - 1][k], p[k], (t * 3 + 1) / 4))) : [p]));
    const spots = (closed ? path.slice(0, -1) : path).map(([x, y]) => on(x * 0.043, y * 0.043));
    for (const [wide, high, paint] of [[0.0225, 0.005, 'second'], [0.0135, 0.0085, 'glow']]) {
      const shape = sweep(spots.map((q) => q.p), block(wide, high, high * 0.45, 3), {
        ring: closed, fixed: true, up: (i) => spots[i].d,
      });
      C.solid(cloth({ fabric: 'wool', calm: true }, paint), shape, spots[0], { crease: 50, extra: () => plain() });
    }
  }
}

export function jacket(G, chosen, body, held, others = []) {
  const c = { ...chosen, calm: true };
  const T = body.cloth;
  const S = trunkOf(body, 'trunk');
  const C = tailor();
  const box = boxOf(S, c.wide);
  const open = c.front === 'open';
  const varsity = c.kind === 'varsity';
  const racer = c.kind === 'racer';
  const main = cloth({ fabric: varsity ? c.fabric : 'leather', calm: true }, 'main');
  const arms = cloth({ fabric: 'leather', calm: true }, varsity ? 'second' : 'main');
  const knit = cloth({ fabric: 'wool', calm: true }, varsity ? 'glow' : 'main');
  const shiny = varsity ? { kind: 'matte', paint: 'second', rough: 0.7 } : metal('#b9bdc4', 0.42);

  // ---- where it ends ----
  const hem = T.low + mix(0.075, 0.015, c.length);
  const band = hem + 0.058;
  const rowOf = (y) => S.rowOf(y);
  const gapAt = (v) => (open ? 0.42 - 0.1 * soft(2, S.flat, v) : -0.035);
  const loose = 0.019 + 0.014 * c.wide;
  const room = others.some((b) => b.slot === 'legs') ? 0.016 : 0; // wide pants fit under it
  const { row: top, rowAt } = neckOf(body, S);
  const reach = (a, v) => (v > S.flat ? mix(S.flat, rowAt(a), (v - S.flat) / (top - S.flat)) : v);

  // ---- the body ----
  const low = rowOf(band);
  const off = (v) => mix(loose, 0.012, soft(S.flat - 1, S.flat + 5, v)) + room * soft(low + 3, low, v);
  const rows = [
    ...[[low - 0.05, 0.010 + room], [low - 0.25, 0.022 + room], [low + 0.15, loose * 0.8 + room], [low + 0.9, loose + room]],
    ...count(7, (i, t) => mix(low + 1.8, S.flat, t)).map((v) => [v, off(v)]),
    ...count(8, (i, t) => mix(S.flat + 1, top - 0.7, t)).map((v) => [v, off(v)]),
    [top, 0.008],
  ].reverse();
  const around = [0, 0.03, 0.08, ...count(33, (i, t) => mix(0.13, 0.87, t)), 0.92, 0.97, 1];
  const wall = body.joints['upperarm01.L'][0] + 0.006;
  const onBody = (a, v, gap) => {
    const q = box(a, reach(a, v), gap);
    // the sleeves begin here. Under the arms it is as wide as the body is, and it gets there without a step
    const own = abs(S.at(a, reach(a, v), 0.01).p[0]);
    const most = mix(max(wall - 0.012, own), wall, soft(S.flat - 3, S.flat, v)) * 1.03;
    q.p[0] /= (1 + abs(q.p[0] / most) ** 12) ** (1 / 12);
    return q;
  };
  const trunk = (list, mat = main) => C.sheet(mat, list.map(([v, gap, j]) => around.map((t) => {
    const a = gapAt(v) + (TURN - 2 * gapAt(v)) * t;
    const q = onBody(a, v, gap);
    // it lies in soft folds where the band pulls it together
    const folds = sin(a * 15 + sin(a * 4)) * 0.0022 * soft(low + 3, low, v) * (j < rows.length - 1 ? 1 : 0);
    const side = v < S.flat ? abs(abs(a - PI) - PI / 2) : 1;
    return { ...q, p: plus(q.p, [sin(a), 0, cos(a)], folds), x: plain(0.94, clamp(side * 2)), u: [(a - PI) * 0.15, q.p[1]] };
  })));
  const all = rows.map(([v, gap], j) => [v, gap, j]);
  if (!racer) trunk(all);
  else { // the stripes around the chest are pieces of the jacket, so they can't stick out of it
    const cuts = [[10.65, 10.05, 'glow'], [9.72, 8.48, 'second']];
    let from = Infinity;
    for (const [high, under, paint] of cuts) {
      trunk([...all.filter(([v]) => v < from && v > high), [high, off(high), 1]]);
      trunk([high, (high + under) / 2, under].map((v) => [v, off(v), 1]), cloth({ fabric: 'leather', calm: true }, paint));
      from = under;
      all.push([under, off(under), 1]); all.sort((a, b) => b[0] - a[0]);
      from += 1e-6;
    }
    trunk(all.filter(([v]) => v < from));
  }

  // ---- the band on the hips, and the collar ----
  const edge = open ? gapAt(0) : 0;
  const onHips = (a, y, gap) => ({ ...S.at(a, max(rowOf(y), 0), gap + room), u: [a * 0.2, y] });
  const hips = [[band + 0.006, 0.009], [band - 0.004, 0.013], [hem + 0.042, 0.014], [hem + 0.037, 0.014], [hem + 0.029, 0.014],
    [hem + 0.021, 0.014], [hem + 0.013, 0.014], [hem + 0.006, 0.013],
    [hem, 0.008], [hem + 0.01, 0.003]];
  ribbed(C, knit, hips, onHips, { from: edge, to: TURN - edge, closed: !open });
  const stripes = (point, lines, mat, more) => {
    for (const [at, wide] of lines) {
      const list = [[at + wide, 0], [at + wide * 0.8, 0.0032], [at - wide * 0.8, 0.0032], [at - wide, 0]];
      ribbed(C, mat, list, point, more);
    }
  };
  const light = cloth({ fabric: 'wool', calm: true }, 'second');
  if (varsity) {
    stripes((a, y, gap) => onHips(a, y, gap + 0.0146), [[hem + 0.021, 0.0045], [hem + 0.037, 0.0045]], light,
      { from: edge, to: TURN - edge, closed: !open });
  }
  collar(C, knit, c, body, S, { half: open ? 0.62 : 0.26, tall: racer ? 0.052 : 0.044, lean: 0.7 });

  // ---- the sleeves ----
  for (const s of ['L', 'R']) {
    const arm = limbOf(T.arms[s]);
    const k = s === 'R' ? -1 : 1;
    const outer = k * PI / 2;
    const near = (t) => 2 * soft(0.1, 0.3, t); // an arm that hangs down lies over the body, never half in it
    const row = (t, gap, x) => count(21, (i, f) => {
      const a = f * TURN;
      const crease = sin(a * 2 + t * 34) * 0.0034 * soft(0.12, 0.3, t) + sin(t * 62 + sin(a + 1) * 1.5) * 0.0026 * soft(0.55, 0.8, t);
      // the elbow bends like cloth, in a curve: what's around it goes along
      const wide = 0.17 * soft(0.15, 0.45, t) * soft(0.88, 0.6, t);
      const some = [-1, -0.5, 0, 0.5, 1].map((e) => arm.at(a, clamp(t + e * wide), gap + crease));
      const q = { ...some[2], b: blendBones(some.map((o, n) => [o.b, [1, 2, 2, 2, 1][n]])) };
      return { ...q, x: [...(x ?? plain(0.95)).slice(0, 3), -1], u: [a * 0.055 * k, q.p[0] * k], near: near(t) };
    });
    const fat = (t) => loose + 0.004 + 0.011 * c.wide * soft(0.2, 0.8, t) + 0.006 * soft(0.6, 0.88, t);
    const axis = unit(plus(arm.mid(0.1), arm.mid(0), -1));
    const rides = [T.bone[`shoulder01.${s}`], 1, 0, 0, 0, 0, 0, 0];
    // the head of the sleeve is set into the shoulder: it starts inside the body and goes along with the shoulder there
    const head = [[-0.055, -0.014, 0.95, 1], [-0.024, 0.006, 0.7, 0], [-0.004, 0.022, 0.35, 1]].map(([back, gap, hold, seam]) => (
      row(0, gap, plain(0.9, seam)).map((q) => ({
        ...q,
        p: plus(plus(q.p, axis, back), [0, 1, 0], back < -0.05 ? 0 : 0.006),
        b: blendBones([[q.b, 1 - hold], [rides, hold]]),
      }))));
    const ts = [0, 0.05, 0.11, 0.18, 0.26, 0.33, 0.39, 0.44, 0.48, 0.52, 0.56, 0.6, 0.65, 0.71, 0.77, 0.82, 0.865, 0.895];
    const tubes = [...head, ...ts.map((t) => row(t, fat(t)))];
    C.sheet(arms, [...tubes, row(0.905, 0.012, plain(0.6))], { closed: true });
    // the seam around the armhole: where the sleeve comes out of the body
    const hole = count(20, (i) => {
      const line = tubes.map((l) => l[i]);
      const j = clamp(line.findIndex((q) => abs(q.p[0]) > wall + 0.002), 1, line.length - 1);
      const [q, r] = [line[j - 1], line[j]];
      const t = clamp((wall + 0.002 - abs(q.p[0])) / max(abs(r.p[0]) - abs(q.p[0]), 1e-4));
      return { p: q.p.map((v, n) => mix(v, r.p[n], t)), b: blendBones([[q.b, 1 - t], [r.b, t]]) };
    });
    cord(C, main, hole, 0.0042, { ring: true });
    const onArm = (a, t, gap) => ({ ...arm.at(a, t, gap), u: [a * 0.06, t], near: 2 });
    ribbed(C, knit, [[0.895, 0.010], [0.905, 0.015], [0.97, 0.018], [0.998, 0.017], [0.999, 0.007]], onArm, { many: 20 });
    if (varsity) stripes((a, t, gap) => onArm(a, t, gap + 0.0158), [[0.932, 0.008], [0.962, 0.008]], light, { many: 20 });
    if (racer) {
      // two lines from the shoulder to the cuff
      for (const [at, wide] of [[-0.34, 0.15], [0.34, 0.15]]) {
        C.sheet(light, [0.025, ...ts.slice(1), 0.903].map((t) => count(5, (i, f) => {
          const a = outer + at + (f * 2 - 1) * wide;
          const q = row(min(t, 0.895), (t > 0.9 ? 0.014 : fat(t)) + 0.0028);
          const u = ((a / TURN) % 1 + 1) % 1 * 20;
          const j = min(Math.floor(u), 19);
          const lift = i % 4 ? 0 : -0.003;
          return { ...q[min(j, 19)], p: plus(q[j].p.map((v, n) => mix(v, q[j + 1].p[n], u - j)), q[j].d, lift), x: [1, 1, 1, -1] };
        })));
      }
    }
  }

  // ---- how it closes ----
  const middle = (v, gap) => {
    const q = onBody(0, v, gap);
    return { ...q, d: unit(plus(onBody(0, v, gap + 0.02).p, q.p, -1)) };
  };
  if (varsity) {
    const spots = open ? [-1, 1].map((s) => s * 0.06) : [0];
    for (const v of count(6, (i, t) => mix(low + 0.5, S.flat + 4.2, t))) {
      for (const s of spots) {
        const a = open ? Math.sign(s) * gapAt(v) + s : 0;
        const q = open ? onBody(a, v, off(v) + 0.002) : middle(v, off(v) - 0.001);
        C.solid(shiny, knob(0.0145), q, { map: placed(q.p, q.d ?? [sin(a), 0, cos(a)]) });
      }
    }
  } else if (!open) {
    const line = count(22, (i, t) => middle(mix(low - 0.2, top - 0.3, t), 0.006 + off(mix(low, top, t))));
    for (const [i, q] of line.entries()) {
      if (!i) continue;
      const from = line[i - 1];
      C.solid(shiny, tube([from.p, q.p], 0.0042, 6), q, { crease: 60 });
    }
    const pull = line.at(-6);
    C.solid(shiny, tube(curve([[0, 0, 0.004], [0, -0.014, 0.009], [0, -0.034, 0.006]], 6), (t) => mix(0.003, 0.0058, t), 6), pull,
      { map: placed(pull.p, pull.d) });
  }

  // ---- two slanted pockets, and the seams over the shoulders ----
  for (const s of [-1, 1]) {
    const pocket = count(9, (i, t) => onBody(s * mix(0.86, 0.62, t), mix(low + 0.9, low + 3.5, t), loose + 0.0015));
    cord(C, varsity ? knit : main, pocket, 0.0042, { seam: varsity ? 1 : 0 });
  }

  // ---- on the chest ----
  if (!racer && c.sign !== 'none') {
    const at = 0.62;
    const tall = (T.pit - T.low) / (S.flat - 1);
    const center = onBody(at, 9.6, loose).p;
    const wide = hypot(center[0], center[2] - S.rings[9].m[2]);
    sign(C, c, (x, y) => {
      const a = at + x / wide;
      const v = 9.6 + y / tall;
      const q = onBody(a, v, off(v) + 0.003);
      return { ...q, d: unit([sin(a), 0, cos(a)]) };
    });
  }

  // ---- what nobody sees any more ----
  const bonesOf = (test) => new Set(Object.entries(T.bone).filter(([name]) => test.test(name)).map(([, i]) => i));
  const armBones = bonesOf(/^(upperarm|lowerarm)/);
  const handBones = bonesOf(/^(wrist|finger|metacarpal)/);
  const ends = { L: limbOf(T.arms.L).mid(0.82), R: limbOf(T.arms.R).mid(0.82) }; // the cuff of a shirt stays: there is no skin under it
  const front = S.at(0.3, top).p[1] - 0.004;
  const back = S.at(PI, rowAt(PI)).p[1] - 0.004;
  const hides = (x, y, z, bone, name, piece) => {
    if (armBones.has(bone)) {
      const end = ends[x > 0 ? 'L' : 'R'];
      return abs(x) < abs(end[0]) && y > end[1] - 0.05;
    }
    const neck = mix(front, back, soft(0.02, -0.05, z - S.rings.at(-1).m[2]));
    // the collar of a shirt would come through ours
    const high = name === 'cloth' && !open ? neck + 0.09 : neck;
    if (handBones.has(bone) || y > high || y < hem + (piece === 'plate' ? -0.015 : 0.022)) return false;
    if (!open) return true;
    return abs(facing(x, z - S.rings[6].m[2])) > gapAt(rowOf(y)) * 1.5 + 0.2;
  };
  return { worn: true, parts: C.done(), hides, bone: null, ahead: 0.05, room: 0.03 + 0.05 * c.wide,
    cover: { kind: 'tuck', top: back + 0.02 } };
}
