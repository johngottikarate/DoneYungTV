// A long coat. Cut like a frock coat: a close body with a waist seam, and a wide skirt sewn to it that opens at the front.
import { PI, abs, clamp, count, hypot, lathe, max, min, mix, plus, soft, sin, cos, tube, unit, block } from './gear-kit.js';
import { TURN, blendBones, facing, fold, limbOf, neckOf, placed, pushers, tailor, trunkOf } from './gear-cloth.js';
import { skullOf } from './gear-fit.js';
import { cloth, metal } from './gear-matter.js';

/** A collar that stands: in front it stops under the jaw, at the back it goes up behind the head, and it always stays clear of both. */
function collar(C, main, c, body, S, { half, tall, lean = 1 }) {
  const { rowAt, chin } = neckOf(body, S), head = skullOf(body), neck1 = [body.cloth.bone.neck01, 1, 0, 0, 0, 0, 0, 0],
    W = [0, 0.03, 0.08, ...count(23, (i, t) => mix(0.13, 0.87, t)), 0.92, 0.97, 1];
  const point = (t, h) => { const a = half + (TURN - 2 * half) * t, q = S.at(a, rowAt(a), 0.008), d = unit([sin(a), 0, cos(a)]),
      f = min(a, TURN - a), limit = mix(chin - 0.006, 9, soft(1.5, 2.6, f) ** 2) - q.p[1],
      high = min(tall * mix(0.62, 1, soft(0.6, 2.4, f)), limit) * h, b = blendBones([[q.b, 1 - h * 0.35], [neck1, h * 0.35]]);
    let p = plus([q.p[0], q.p[1] - 0.004 + high, q.p[2] - 0.004 * h], d, 0.004 + (0.030 + 0.016 * soft(1.4, 0.4, f)) * lean * h ** 1.5);
      for (let k = 0; k < 24; k++) { const v = plus(p, head.c, -1), l = hypot(...v); if (l > head.far(v.map((x) => x / l)) + 0.011) break;
        p = plus(p, d, 0.004); }
    return { p, b, d, u: [(a - PI) * 0.08, q.p[1] + high],
        x: [1, clamp(min(min(t, 1 - t) * (TURN - 2 * half) * 0.075, (1 - h) * tall * 0.8) * 10), 1, 2] }; };
  const rows = [1, 0.88, 0.62, 0.3, 0].map((h) => W.map((t) => point(t, h)));
  // what the head pushed out stays smooth
  for (const [j, r] of rows.entries()) for (let k = 0; k < [8, 7, 5, 2, 0][j]; k++) { const old = r.map((q) => q.p);
      r.forEach((q, i) => { if (i && i < r.length - 1) q.p = q.p.map((v, a) => a === 1 &&
            (i < 5 || i > r.length - 6) ? v : mix(v, (old[i - 1][a] + old[i + 1][a]) / 2, 0.5)); }); }
  C.sheet(main, rows); C.sheet(cloth(c, 'glow'),
      [rows[4], rows[2], rows[0]].map((r, k) => r.map((q) => ({ ...q, p: plus(q.p, q.d, k === 2 ? 0 : -0.0035), x: [0.75, 1, 1, 0] }))));
}

function coat(G, c, body, held, others = []) {
  const T = body.cloth, open = c.front === 'open', S = trunkOf(body, open ? 'trunk' : 'close'), B = trunkOf(body, 'trunk'),
    root = [T.bone.root, 1, 0, 0, 0, 0, 0, 0], low = body.low ?? 0;
  const vw = S.waist, yw = S.yOf(vw), hip = T.low + 0.05, hem = mix(low + 0.52, low + 0.13, c.length), COLS = 19, ROWS = 6,
    flare = 0.15 + 0.25 * c.wide + (others.some((b) => b.slot === 'legs') ? 0.16 : 0),
    fall = (y) => { const s = max(yw - y, 0), L = yw - hem; return s * (1.25 - 0.5 * s / L) * flare; };
  // ---- how wide the front stands open, as an angle from the middle ----
  const gapAt = (y) => { const down = soft(yw - 0.02, hem, y);
      return open ? 0.34 + 0.25 * down : mix(-0.05, 0.6, clamp((yw - 0.05 - y) / (yw - hem)) ** 0.85); };
  const skirted = others.some((b) => b.slot === 'legs'),
    loose = (v) => 0.011 + (skirted ? 0.027 : 0) + (open ? 0.004 : 0) + 0.004 * soft(vw + 1, S.flat, v);
  /** The skirt of the coat, without folds: on the hips first, then falling away from them. */
  const skirt = (a, y) => { const v = S.rowOf(y), top = S.at(a, vw, loose(vw)), o = S.rings[0].m, d = [sin(a), cos(a)],
      r0 = hypot(top.p[0], top.p[2] - S.rings[vw].m[2]), z0 = mix(o[2], S.rings[vw].m[2], clamp((y - T.low) / (yw - T.low)));
    const hips = (q) => { const h = B.at(a, q, 0.014); return hypot(h.p[0], h.p[2] - B.rings[Math.round(q)].m[2]); };
      let r = r0 + fall(y) * (1 + 0.3 * max(0, -cos(a)));
    const need = y > T.low ? hips(v) : hips(0) + fall(y) - fall(T.low); r = mix(r, max(r, need), soft(yw + 0.01, yw - 0.06, y));
      return [d[0] * r, y, z0 + d[1] * r]; };
  const net = { cols: COLS, rows: ROWS, closed: false, P: [], B: [], middle: S.rings[2].m, root: T.bone.root, stiff: 46,
      things: pushers(body, { legs: 0.034 }) };
  const yRow = (r) => mix(hip, hem, r / (ROWS - 1)), side = (i, n, y) => { const g = gapAt(y); return g + (TURN - 2 * g) * i / (n - 1); };
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < COLS; i++) { net.P.push(...skirt(side(i, COLS, yRow(r)), yRow(r)));
      net.B.push(...root); }
  const C = tailor(net), main = cloth(c, 'main'), trim = metal('second', 0.24, { aged: 1 });

  // ---- the body: from the waist over the shoulders to the neck ----
  const across = [0, 0.035, 0.1], spots = (n) => [...across, ...count(n - 6, (i, t) => mix(0.17, 0.83, t)), 0.9, 0.965, 1], W = spots(37),
    edge = (t, r, g) => min(t, 1 - t) * (TURN - 2 * g) * r;
  const { row: top, rowAt } = neckOf(body, S), reach = (a, v) => v > S.flat ? mix(S.flat, rowAt(a), (v - S.flat) / (top - S.flat)) : v,
    bodice = [...count(S.flat - vw, (i) => S.flat - 1 - i)].reverse(), up = count(8, (i, t) => mix(S.flat, neckOf(body, S).row - 0.7, t)),
    rows = [...[...bodice, ...up, top].reverse()];
  C.sheet(main, rows.map((v, j) => { const y = S.at(0, v).p[1],
          g = gapAt(y) * (v > S.flat ? 1 + (open ? 0.5 : 0) * soft(S.flat, S.last, v) : 1);
          return W.map((t) => { const a = g + (TURN - 2 * g) * t, q = S.at(a, reach(a, v), v === top ? 0.008 : loose(v)),
              d = edge(t, 0.14, g), wall = body.joints['upperarm01.L'][0] + 0.006;
    if (abs(q.p[0]) > wall && v > S.flat - 4) q.p[0] = Math.sign(q.p[0]) * wall; // the sleeves begin here
    // the seams: two at the back that curve to the shoulder, one at each side
    const s = abs(abs(a - PI) - mix(0.32, 0.85, soft(vw, S.flat + 3, v))), k = abs(abs(a - PI) - PI / 2),
      seam = v < S.flat + 3 ? min(s, k) : 1;
    if (!open && t < 0.5 && g < 0) q.p = plus(q.p, [0, 0, 1], 0.005 * soft(0.12, 0.05, a));
    return { ...q, x: [0.92, clamp(d * 10), clamp(seam * 2), 2], u: [(a - PI) * 0.15, q.p[1]] }; }); }));
  // ---- the skirt: close at the waist seam, deep folds at the back and the sides ----
  const many = 69, folds = 13, down = [yw + 0.004, yw - 0.022, yw - 0.055, hip + 0.01, ...count(7, (i, t) => mix(hip - 0.05, hem + 0.1, t)),
      hem], WS = [0, 0.012, 0.035, ...count(many - 6, (i, t) => mix(0.05, 0.95, t)), 0.965, 0.988, 1];
  const deep = (a, y) => (0.25 + 0.75 * soft(0.5, 1.5, min(a, TURN - a))) * clamp((yw - y) / (yw - hem)) ** 0.75 * (0.022 + 0.034 * c.wide);
  const cut = (t, y) => { const g = gapAt(y), a = g + (TURN - 2 * g) * t, p = skirt(a, y), f = fold(a * folds), d = [sin(a), 0, cos(a)],
      e = edge(t, 0.3, g), q = plus(p, d, f * deep(a, y) * soft(0, 0.05, e)), into = soft(hip + 0.06, hip - 0.02, y),
      w = S.at(a, max(S.rowOf(y), 0));
    return { p: q, b: y > hip ? blendBones([[w.b, 1 - into], [root, into]]) : root,
        net: y < hip ? [t * (COLS - 1), (hip - y) / (hip - hem) * (ROWS - 1)] : null,
        x: [0.62 + 0.38 * soft(-0.9, 0.6, f), clamp(e * 10), 1, 1 + clamp((y - hem) * 10)], u: [(a - PI) * 0.24, y] }; };
  const cutRows = down.map((y) => WS.map((t) => cut(t, y))); C.sheet(main, cutRows);
  // the hem has a thickness: a narrow strip turned to the inside
  const inside = (q, d) => ({ ...q, p: plus(q.p, d, 0.007), x: [0.5, 0, 1, 2] }), last = cutRows.at(-1);
    C.sheet(main, [last, last.map((q) => inside(q, unit([-q.p[0], 0.5, -q.p[2]])))]);

  // ---- a belt on the waist seam, with a buckle; the collar; the sleeves; the buttons ----
  const strap = cloth({ fabric: 'leather' }, '#121013'), g0 = open ? gapAt(yw) + 0.06 : 0,
    ring = (y, out) => count(45, (i, t) => { const a = g0 + (TURN - 2 * g0) * t, q = S.at(a, S.rowOf(y), loose(vw) + out);
        return { ...q, x: [1, 1, 1, 0] }; });
  C.sheet(strap, [ring(yw + 0.021, 0.002), ring(yw + 0.019, 0.006), ring(yw - 0.019, 0.007), ring(yw - 0.021, 0.002)], { closed: !open });
  if (!open) { const f = S.at(0, vw, loose(vw) + 0.009);
      for (const [w, h, r] of [[0.062, 0.056, 0.0036]]) C.solid(trim,
        tube(block(w, h, 0.01, 4).map(([x, y]) => [x, y, 0]), r, 6, { ring: true, ends: false }), f, { map: placed(f.p, [0, 0, 1]) });
    C.solid(trim, tube([[-0.029, 0, 0.001], [0, 0, 0.004], [0.026, 0, 0.002]], 0.0024, 5), f, { map: placed(f.p, [0, 0, 1]) }); }
  collar(C, main, c, body, S, { half: open ? 0.62 : 0.3, tall: 0.04 + 0.08 * c.collar });
  for (const s of ['L', 'R']) { const arm = limbOf(T.arms[s]), k = s === 'R' ? -1 : 1, puff = c.shoulder === 'puff' ? 0.026 : 0.004,
      RING = 15;
    const tubeRow = (t, gap, x) => count(RING,
        (i, f) => { const a = f * TURN, q = arm.at(a, t, gap + 0.0022 * sin(a * 3 + t * 21) * soft(0.1, 0.3, t));
          return { ...q, x: x ?? [0.95, 1, 1, 2], u: [a * 0.055 * k, q.p[0] * k] }; });
    const ts = [0, 0.05, 0.11, 0.18, 0.27, 0.36, 0.44, 0.5, 0.56, 0.64, 0.74, 0.84, 0.94],
      flareTo = (t) => 0.011 + 0.006 * soft(0.14, 0, t) + puff * soft(0, 0.06, t) * soft(0.3, 0.12, t) + 0.006 * soft(0.55, 0.95, t);
    // the head of the sleeve is set into the shoulder: it starts inside the body of the coat and goes along with the shoulder there
    const axis = unit(plus(arm.mid(0.1), arm.mid(0), -1)), rides = [T.bone[`shoulder01.${s}`], 1, 0, 0, 0, 0, 0, 0],
      head = [[-0.055, -0.014, 0.95, 1], [-0.024, 0.021, 0.7, 0],
        [-0.004, 0.022, 0.35, 1]].map(([off, gap, hold, seam]) => tubeRow(0, gap,
          [0.9, 1, seam, 2]).map((q) => ({ ...q, p: plus(plus(q.p, axis, off), [0, 1, 0], off < -0.05 ? 0 : 0.006),
              b: blendBones([[q.b, 1 - hold], [rides, hold]]) })));
    C.sheet(main, [...head, ...ts.map((t) => tubeRow(t, flareTo(t)))], { closed: true });
    // a wide cuff, turned back
    const cuff = [[0.93, 0.010, 1], [0.952, 0.014, 1], [0.953, 0.019, 1], [0.9, 0.023, 1], [0.84, 0.027, 0.5], [0.79, 0.031, 0],
        [0.785, 0.028, 1], [0.8, 0.014, 1]]; C.sheet(main, cuff.map(([t, gap, e]) => tubeRow(t, gap, [e ? 1 : 0.8, e, 1, 2])),
        { closed: true, flip: true });
    if (c.buttons) for (const t of [0.82, 0.868, 0.916]) { const q = arm.at(PI * 0.5, t, 0.027);
        C.solid(trim, knob(0.0062), q, { map: placed(q.p, q.d, [1, 0, 0]) }); } }
  if (c.buttons) { const vs = count(6, (i, t) => mix(vw + 0.9, S.flat + 2.6, t));
      for (const v of vs) for (const s of open ? [-1, 1] : [-1, 1]) {
        const a = s * (open ? gapAt(1) + 0.16 : 0.2 + 0.22 * soft(vw, S.flat + 2, v)), q = S.at(a, v, loose(v) + 0.002),
        e = S.at(a, v, loose(v) + 0.03); C.solid(trim, knob(0.0088), q, { map: placed(q.p, plus(e.p, q.p, -1)) }); }
    for (const s of [-1, 1]) { const q = S.at(PI + s * 0.32, vw, loose(vw) + 0.008), d = plus(S.at(PI + s * 0.32, vw, 0.05).p, q.p, -1);
        C.solid(trim, knob(0.0095), q, { map: placed(q.p, d) }); } }
  // ---- what nobody sees any more ----
  const armBone = new Set(Object.entries(T.bone).filter(([n]) => /^(upperarm|lowerarm)/.test(n)).map(([, i]) => i)),
    handBone = new Set(Object.entries(T.bone).filter(([n]) => /^(wrist|finger|metacarpal)/.test(n)).map(([, i]) => i)),
    far = { L: limbOf(T.arms.L), R: limbOf(T.arms.R) }, ends = { L: far.L.mid(0.78), R: far.R.mid(0.78) };
  const frontY = S.at(0.3, top).p[1] - 0.004, neckY = S.at(PI, rowAt(PI)).p[1] - 0.004,
    hides = (x, y, z, bone, name, piece) => { if (armBone.has(bone)) { const e = ends[x > 0 ? 'L' : 'R'];
        return abs(x) < abs(e[0]) && y > e[1] - 0.05; }
    // plates of armor on the hips and thighs come through when somebody dances
    if (piece === 'plate' && y < hip + 0.06 && y > hip - 0.36 && !handBone.has(bone)) return true;
    // at the back of the neck, the collar of a shirt is behind ours
    if (name === 'cloth' && !handBone.has(bone) && y > neckY - 0.03 &&
      abs(facing(x, z - S.rings.at(-1).m[2])) > 1.7) return y < neckY + 0.1;
    if (handBone.has(bone) || y > mix(frontY, neckY + (name === 'cloth' && !open ? 0.035 : 0),
          soft(0.02, -0.05, z - S.rings.at(-1).m[2])) || y < hip - 0.16) return false; const a = abs(facing(x, z - S.rings[vw].m[2]));
      if (y < hip && hypot(x, z - S.rings[0].m[2]) < 0.125) return false;
      return a > gapAt(y) * (open ? 1.5 : 1) + (open ? 0.2 : y > yw - 0.02 ? 0 : mix(0.3, 1, soft(yw - 0.05, hip, y))) ; };
  return { worn: true, parts: C.done(), net, hides, bone: null, ahead: 0.05, room: 0.14 + 0.12 * c.wide,
      cover: { kind: 'tuck', top: S.at(PI, rowAt(PI)).p[1] + 0.03 + 0.07 * c.collar } };
}
/** A domed metal button. */
const knob = (r) => { const s = lathe([[r * 0.92, 0], [r, r * 0.25], [r * 0.6, r * 0.6], [0, r * 0.7]], 8, { ends: false });
  return { ...s, p: s.p.map(([x, y, z]) => [x, z, y]) }; };

export { coat, collar, knob };
