// Very wide pants that fall over the shoes and stack up there. Jeans, or track pants with a stripe down the side.
import { PI, abs, clamp, count, hypot, max, min, mix, plus, sin, cos, soft, tube, unit } from './gear-kit.js';
import { TURN, blendBones, limbOf, placed, tailor, trunkOf } from './gear-cloth.js';
import { knob } from './gear-coat.js';
import { cloth, metal } from './gear-matter.js';

const plain = (light = 1, seam = 1) => [light, 1, seam, 0];
const COLS = 25;

export function baggy(G, c, body) {
  const T = body.cloth;
  const S = trunkOf(body, 'figure'); // their own hips: a thick jacket doesn't make these wider
  const C = tailor();
  const jeans = c.kind === 'jeans';
  const floor = body.low ?? 0;
  const main = cloth({ fabric: 'wool' }, 'main');
  const second = cloth({ fabric: 'wool' }, 'second');

  // ---- the hips: from the belt down to a bowl that the legs come out of ----
  const belt = T.low + 0.105;
  const turns = count(41, (i, t) => t * TURN);
  const hip = (a, y, gap) => {
    const q = S.at(a, max(S.rowOf(y), 0), gap);
    const m = S.rings[0].m;
    // flatter between the legs, in front and at the back
    q.p[2] = m[2] + (q.p[2] - m[2]) * (1 - 0.3 * soft(T.low + 0.045, T.low - 0.04, y));
    const under = max(T.low - y, 0);
    if (!under) return q;
    const k = Math.sqrt(max(1 - (under / 0.115) ** 1.7, 0)) * 0.985;
    return { ...q, p: [m[0] + (q.p[0] - m[0]) * k, y, m[2] + (q.p[2] - m[2]) * k] };
  };
  const loose = 0.018 + 0.01 * c.wide;
  const down = [[belt - 0.03, 0.010], [belt - 0.05, 0.013], [belt - 0.075, loose - 0.004], [T.low + 0.005, loose],
    ...[0.02, 0.045, 0.07, 0.092, 0.108, 0.1149].map((under) => [T.low - under, loose + 0.003])];
  C.sheet(main, down.map(([y, gap]) => turns.map((a) => ({ ...hip(a, y, gap), x: plain(mix(1, 0.6, soft(T.low, T.low - 0.1, y))) }))),
    { closed: true });
  const waist = [[belt, 0.004], [belt + 0.001, 0.010], [belt - 0.002, 0.013], [belt - 0.031, 0.014], [belt - 0.034, 0.010]];
  const beltRows = waist.map(([y, gap]) => turns.map((a) => ({ ...S.at(a, S.rowOf(y), gap), x: plain() })));
  C.sheet(jeans ? main : second, beltRows, { closed: true });
  const button = S.at(0, S.rowOf(belt - 0.017), 0.014);
  if (jeans) C.solid(metal('second', 0.2), knob(0.0085), button, { map: placed(button.p, [0, 0, 1]) });

  // ---- the legs ----
  const end = {};
  for (const s of ['L', 'R']) {
    const side = s === 'L' ? 1 : -1;
    const leg = limbOf(T.legs[s]);
    const ankle = leg.mid(1);
    const foot = [T.bone[`foot.${s}`], 1, 0, 0, 0, 0, 0, 0];
    const hemY = floor + 0.016;
    const below = ankle[1] - hemY;
    const width = (t) => mix(mix(0.098, 0.090, soft(0, 0.5, t)), 0.098, soft(0.5, 1, t)) + 0.032 * c.wide * soft(-0.1, 0.5, t);
    /** t from 0 under the hips to 1 at the ankle, and on to 2 on the floor. */
    const point = (a, t, more = 0) => {
      const u = clamp(t);
      const q = leg.at(a, u);
      const m = leg.mid(u);
      const bare = hypot(...plus(q.p, m, -1));
      const low = clamp(t - 1);
      // the cloth is too long: it lies in rings on top of each other, deeper the lower you get
      const stack = soft(0.52, 1, u) * (0.35 + 0.65 * c.stack) * 0.0135;
      const way = u * 44 + low * 9 + sin(a + side) * 1.1 + sin(a * 2 + u * 9) * 0.5;
      const rings = (abs(sin(way)) ** 0.7 * 2 - 1.1) * stack;
      const long = sin(a * 3 + u * 5 + side) * 0.0035 * soft(0.05, 0.3, u) * soft(0.8, 0.5, u);
      const r = max(bare + 0.011, width(u)) + rings + long + more;
      const p = plus(m, q.d, r);
      if (low) {
        p[1] -= low * below;
        p[2] += low * 0.024;
        // in front it lies on the shoe
        const front = max(cos(a), 0) ** 1.5;
        p[1] = max(p[1], hemY + front * 0.046 * soft(0, 1, low));
      }
      if (p[0] * side < 0.004) p[0] = side * 0.004;
      const fold = soft(-0.2, 0.9, abs(sin(way)));
      return { ...q, p, b: blendBones([[q.b, 1 - low * 0.75], [foot, low * 0.75]]), light: mix(1, mix(0.45, 1, fold), soft(0.5, 0.7, u)) };
    };
    const ts = [...count(12, (i, t) => mix(0, 0.52, t)), ...count(34, (i, t) => mix(0.535, 1, t)), 1.2, 1.4, 1.6, 1.8, 2];
    const ring = (t, more = 0) => count(COLS, (i, f) => {
      const q = point(f * TURN, t, more);
      const seam = min(abs(f - 0.25), abs(f - 0.75)) * 2;
      return { ...q, x: plain(q.light, jeans ? clamp(seam * 3) : 1), u: [f * 0.4, q.p[1]] };
    });
    // at the top it lies on the hips, as one smooth line from the belt to the knee
    const top = ring(0);
    const m = leg.mid(0);
    const onto = (y, off, share) => top.map((q, i) => {
      const d = unit([sin(i / (COLS - 1) * TURN), 0, cos(i / (COLS - 1) * TURN)]);
      let r = 0.04;
      let on = hip(0, y, 0);
      for (; r < 0.3; r += 0.004) {
        const x = m[0] + d[0] * r;
        const z = m[2] + d[2] * r;
        const o = S.rings[0].m;
        const a = Math.atan2(x - o[0], z - o[2]);
        on = S.at(a, max(S.rowOf(y), 0), loose);
        if (x * side < 0.004 || hypot(x - o[0], z - o[2]) > hypot(on.p[0] - o[0], on.p[2] - o[2])) break;
      }
      const p = [m[0] + d[0] * (r + off), y, m[2] + d[2] * (r + off)];
      if (p[0] * side < 0.004) p[0] = side * 0.004;
      const wide = [0, 1, 2].map((k) => (k === 1 ? y : mix(q.p[k], p[k], share)));
      return { ...q, p: wide, b: blendBones([[q.b, 1 - share * 0.8], [on.b, share * 0.8]]), x: plain() };
    });
    const start = [onto(T.low + 0.050, -0.012, 1), onto(T.low + 0.040, 0.003, 1), onto(T.low + 0.012, 0.005, 1),
      onto(T.low - 0.014, 0.004, 0.85),
      onto(T.low - 0.036, 0.002, 0.45)];
    const last = ring(2, -0.008).map((q) => ({ ...q, p: plus(q.p, [0, 1, 0], 0.012), x: plain(0.4) }));
    // short hips: a ring that starts above the last one of these would fold the cloth inside out
    const rest = ts.map((t) => ring(t)).filter((row) => Math.max(...row.map((q) => q.p[1])) < T.low - 0.041);
    C.sheet(main, [...start, ...rest, last], { closed: true });
    end[s] = ankle[1];

    if (!jeans) {
      // one wide stripe on the outside
      C.sheet(second, ts.slice(1).map((t) => count(7, (i, f) => {
        const q = point(side * PI / 2 + (f * 2 - 1) * 0.36, t, i % 6 ? 0.0034 : -0.001);
        return { ...q, x: plain(q.light) };
      })));
    } else {
      // a thread along the hem, and a pocket in front
      for (const t of [1.72]) {
        const line = count(COLS, (i, f) => point(f * TURN, t, 0.0012));
        for (let i = 1; i < COLS; i++) C.solid(second, tube([line[i - 1].p, line[i].p], 0.0011, 3), line[i], { extra: () => plain() });
      }
      const pocket = count(9, (i, t) => hip(side * mix(0.42, 1.25, t), mix(belt - 0.036, belt - 0.085, t ** 0.6), loose + 0.0015));
      for (let i = 1; i < 9; i++) C.solid(second, tube([pocket[i - 1].p, pocket[i].p], 0.0013, 3), pocket[i], { extra: () => plain() });
    }
  }

  const ofArm = ([name]) => /^(upperarm|lowerarm|wrist|finger|metacarpal)/.test(name);
  const arms = new Set(Object.entries(T.bone).filter(ofArm).map(([, i]) => i));
  const hides = (x, y, z, bone, name, piece) => !arms.has(bone) && y < belt + (piece === 'plate' ? 0.02 : -0.014) &&
    y > end[x > 0 ? 'L' : 'R'] + 0.01;
  return { worn: true, parts: C.done(), hides, bone: null, ahead: 0.012 };
}
