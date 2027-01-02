// A hooded cape. Cut like a real cloak: it lies on the shoulders, closes with a clasp at the neck and falls behind the arms.
import { PI, abs, clamp, count, hoop, hypot, max, min, mix, plus, sin, cos, soft, tube, unit } from './gear-kit.js';
import { TURN, blendBones, cord, fold, neckOf, placed, pushers, tailor, trunkOf } from './gear-cloth.js';
import { skullOf } from './gear-fit.js';
import { collar, knob } from './gear-coat.js';
import { cloth, metal } from './gear-matter.js';

function cape(G, c, body, held, others = []) {
  const T = body.cloth, S = trunkOf(body, 'trunk'), id = T.bone, low = body.low ?? 0,
    plain = c.hood === 'bare',
    thick = others.some((b) => b.id === 'coat') ? 0.030 : plain ? 0.021 : 0.013, chest = [id.spine01, 1, 0, 0, 0, 0, 0, 0],
    head = [id.head, 1, 0, 0, 0, 0, 0, 0];
  const wall = body.joints['upperarm01.L'][0] + (plain ? -0.034 : 0.046), { row: top, rowAt
    } = neckOf(body, S), COLS = 15, ROWS = 8, hang = T.pit + (plain ? -0.015 : 0.035), hem = mix(low + 0.75, low + 0.045, c.length);
  const z0 = S.rings[S.flat].m[2];
  const spots = [0, 0.012, 0.035, ...count(37, (i, t) => mix(0.06, 0.94, t)), 0.965, 0.988, 1], FOLDS = 10;
  // ---- on the shoulders: from the neck to where it starts to fall; the front edge runs from the clasp over the shoulder ----
  const lie = count(13, (i, t) => t), edgeAt = (t) => mix(0.34, plain ? 1.66 : 2.12, soft(0, 1, t) * 0.5 + t * 0.5);
  const onBack = (a, t) => mix(rowAt(a), S.flat - 0.2, t),
    shoulder = (t, k) => { const g = edgeAt(k), a = g + (TURN - 2 * g) * t, v = onBack(a, k), side = abs(sin(a)) ** 3 * k, q = S.at(a, v,
        thick + 0.004 + 0.010 * k + (plain ? 0.006 : 0.016) * side);
      q.p[0] = clamp(q.p[0], -wall, wall); return { ...q, a }; };
  /** Where it would hang if nobody was in it: a wide arc behind the shoulders. */
  const fallAt = (t, y) => { const s = clamp((hang - y) / (hang - hem)), q = shoulder(t, 1), a = q.a,
      out = (0.10 + 0.20 * c.wide) * s ** 0.9, dz = mix(cos(a), -1, 0.45), d = unit([sin(a), 0, dz]);
      let p = plus([q.p[0], y, q.p[2]], d, out); p[2] = mix(p[2], min(p[2], z0 - 0.03 - 0.05 * s), soft(0, 0.2, s)); return p; };
  const net = { cols: COLS, rows: ROWS, closed: false, P: [], B: [], middle: [0, hang, z0], root: id.spine01, stiff: 26,
      things: pushers(body, { legs: 0.04, arms: 0.022, trunk: 0.028 + thick }) };
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < COLS; i++) { const y = mix(hang, hem, r / (ROWS - 1));
      net.P.push(...fallAt(i / (COLS - 1), y)); net.B.push(...(r ? chest : shoulder(i / (COLS - 1), 1).b)); }
  const C = tailor(net), main = cloth(c, 'main'), trim = metal('second', 0.2, { aged: 1 }), from = (t) => min(t, 1 - t) * 10 * 1.3;
  // on the shoulder it lies over the shirt, and behind the arm it doesn't
  const nearAt = (k) => 2 * soft(0.72, 0.45, k);
  const upper = lie.map((k) => spots.map((t) => {
          const q = shoulder(t, k), f = fold((q.a - PI) * FOLDS + 1.3), d = unit([q.p[0], 0.4, q.p[2] - z0]);
          return { p: plus(q.p, d, 0.014 * f * k * k * soft(0, 0.08, min(t, 1 - t))), b: q.b, near: nearAt(k), x: [0.85 + 0.15 * f * k,
              clamp(from(t) * 0.6), 1, 2],
            u: [(q.a - PI) * 0.17, q.p[1]] }; }));
  const falls = [0.02, 0.07, 0.15, 0.26, 0.39, 0.53, 0.68, 0.85, 0.93,
      1].map((s) => spots.map((t) => { const y = mix(hang, hem, s), p = fallAt(t, y), a = shoulder(t, 1).a,
          f = fold((a - PI) * FOLDS + 1.3), d = unit([sin(a), 0, cos(a) - 0.4]), sh = shoulder(t, 1).b, into = soft(0, 0.12, s);
    return { p: plus(p, d, f * mix(0.014, 0.026 + 0.050 * c.wide, s) * soft(0, 0.05, min(t, 1 - t))),
        b: blendBones([[sh, 1 - into], [chest, into]]), net: [t * (COLS - 1), s * (ROWS - 1)],
        x: [0.6 + 0.4 * soft(-0.9, 0.5, f), clamp(from(t)), 1, 1 + clamp((1 - s) * (hang - hem) * 10)], u: [(a - PI) * 0.3, y] }; }));
  const all = [...upper, ...falls];
  for (const row of all) for (const q of row) q.x[1] = 1;
  C.sheet(main, all);
  // a cord along both edges in front, so you see where the cape ends
  for (const i of [0, spots.length - 1]) cord(C, cloth({ fabric: 'wool', calm: true }, 'second'), all.map((r) => r[i]), 0.0042,
      { light: 1, seam: 1 });
  // ---- the hood ----
  if (c.hood === 'bare') ; // a hero's cape: only the cloth and the clasp
  else if (c.hood === 'none') collar(C, main, c, body, S, { half: 0.42, tall: 0.085, lean: 1.1 });
  else { const skull = skullOf(body), sc = skull.c, N = 23, up = c.hood === 'up', neckY = S.at(PI, rowAt(PI)).p[1];
    /** Around the head from one side of the face over the top to the other, in arches from the forehead to the neck. */
    const arch = (k, t) => { const e = (t - 0.5) * 2, back = mix(-1.0, 1.56, k ** 0.9), az = e * PI / 2 * 0.97;
      const fwd = unit([sin(az), cos(az) * cos(back), -cos(az) * sin(back)]), far = skull.far(fwd), peak = soft(0.55, 0, abs(e)),
        room = 0.036 + 0.014 * peak + 0.028 * soft(0.55, 0.95, k) * peak; let p = plus(sc, fwd, far + room);
        if (k < 0.12) p = plus(p, [0, -0.002, 0.012]); return p; };
    if (up) { const rows = [0, 0.05, 0.16, 0.32, 0.5, 0.7,
          0.88].map((k) => count(N, (i, t) => { const p = arch(k, t), f = soft(neckY + 0.02, neckY + 0.10, p[1]);
              return { p, b: blendBones([[head, f], [chest, 1 - f]]), x: [0.95, clamp((k + 0.0) * 1.9), 1, 2],
                u: [(t - 0.5) * 0.42, k * 0.32] }; }));
      const last = rows.at(-1), base = [0.4, 1].map((m) => count(N,
            (i, t) => { const a = mix(0.5, TURN - 0.5, 1 - t), q = S.at(a, rowAt(a) - 0.1 - 0.7 * m, thick + 0.012);
              return { p: mixed(last[i].p, q.p, m), b: q.b, x: [0.9, 1, 1, 2], u: last[i].u }; }));
        C.sheet(main, [...rows, ...base], { flip: true });
    } else { // it lies down: a heavy fold around the neck that hangs as a pocket on the back
      const rows = count(9, (i, k) => spots2.map((t) => {
              const a = mix(0.46, TURN - 0.46, t), behind = soft(1.2, 2.7, min(a, TURN - a)), q = S.at(a, rowAt(a) - 0.15, thick + 0.004),
              d = unit([sin(a), 0, cos(a)]), w = k * PI * 1.02, big = mix(0.020, 0.052, behind),
              drop = mix(0.01, 0.125, behind) * soft(0.45, 1, k), crease = 0.004 * sin(a * 7 + k * 5) * soft(0, 0.4, k);
        return { p: plus([q.p[0], q.p[1] + sin(w) * big * 1.15 - drop + 0.012, q.p[2]], d, (1 - cos(w)) * big * 0.8 + crease + 0.004),
            b: q.b, x: [mix(0.6, 1, sin(w)), clamp(k * 4), 1, 2], u: [(a - PI) * 0.12, k * 0.2] }; }));
          C.sheet(main, rows, { flip: false }); } }
  // ---- the clasp: two discs and a chain across the throat ----
  const discs = [-1, 1].map((s) => { const q = S.at(s * 0.46, top - 1.5, thick + 0.016);
      return { ...q, near: 2, d: unit([q.p[0], 0.25, q.p[2] - z0]) }; });
  for (const q of discs) { C.solid(trim, knob(0.021), q, { map: placed(q.p, q.d) });
      C.solid(trim, hoop(0.023, 0.0034, 20, 6), q, { map: (v) => placed(q.p, q.d)([v[0], v[2], v[1] + 0.002]) }); }
  const links = count(15, (i, t) => { const q = S.at(mix(-0.40, 0.40, t), top - 1.6 - sin(t * PI) * 1.1, thick + 0.014);
      return { ...q, near: 2 }; });
  C.solid(trim, tube(links.map((q) => q.p), (t) => 0.0032 + 0.0014 * abs(sin(t * PI * 9)), 7), (p) => links.reduce((a, q) =>
      hypot(...plus(q.p, p, -1)) < hypot(...plus(a.p, p, -1)) ? q : a));
  // the collar of a jacket, at the back of the neck
  const nape = S.at(PI, rowAt(PI)).p, hides = (x, y, z, b, name) => name === 'cloth' && abs(x) < 0.10 && z < S.rings.at(-1).m[2] - 0.03 &&
    y > nape[1] - 0.10 && y < nape[1] + 0.03;
  return { worn: true, parts: C.done(), net, bone: null, hides, ahead: 0.045,
      cover: c.hood === 'up' ? { kind: 'hood', room: 0.024, low: S.at(0.4, top).p[1] + 0.03
      } : { kind: 'tuck', top: S.at(PI, rowAt(PI)).p[1] + (c.hood === 'none' ? 0.07 : 0.03) } };
}
const mixed = (a, b, t) => a.map((v, k) => mix(v, b[k], t)), spots2 = count(37, (i, t) => t);

export { cape };
