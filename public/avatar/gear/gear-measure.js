// Measures somebody for clothes: nets of points that lie on what they wear, each with the bones it goes along with.
// Runs once per body, out of sight. Places are in meters, standing at rest.
const TURN = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  tiny = (v) => v || 1e-9;
const sub = (a, b) => a.map((v, i) => v - b[i]), unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The bones of the skin nearby, by distance. Points are kept in boxes of 4 cm, so looking is quick. */
function bonesNear({ P, J, W }) {
  const box = new Map(), S = 0.04, key = (x, y, z) => `${x},${y},${z}`;
  for (let i = 0; i < P.length / 3; i++) { const k = key(...[0, 1, 2].map((a) => Math.floor(P[i * 3 + a] / S)));
      if (!box.has(k)) box.set(k, []); box.get(k).push(i); }
  return (p, only = null) => {
    const c = p.map((v) => Math.floor(v / S)); let found = [];
    for (let R = 1; R < 5 && found.length < 6; R++) { found = [];
      for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) for (let z = -R; z <= R;
          z++) for (const i of box.get(key(c[0] + x, c[1] + y, c[2] + z)) ?? []) {
        if (only && !only(J[i * 8])) continue;
          found.push([(P[i * 3] - p[0]) ** 2 + (P[i * 3 + 1] - p[1]) ** 2 + (P[i * 3 + 2] - p[2]) ** 2, i]); } }
    found.sort((a, b) => a[0] - b[0]); const sum = new Map();
    for (const [d, i] of found.slice(0, 8)) { const w = 1 / (d + 2e-4);
        for (let k = 0; k < 8; k++) if (W[i * 8 + k] > 0) sum.set(J[i * 8 + k], (sum.get(J[i * 8 + k]) ?? 0) + W[i * 8 + k] * w); }
    const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), all = top.reduce((s, [, w]) => s + w, 0) || 1;
    return [0, 1, 2, 3].flatMap((k) => top[k] ? [top[k][0], top[k][1] / all] : [0, 0]);
  };
}

/** The same hand with fewer triangles: short edges on flat places go first. */
function fewer(h, goal) {
  const n = h.P.length / 3, to = Int32Array.from({ length: n }, (_, i) => i); let I = h.I, P = h.P.slice();
  const key = new Map(),
    one = (i) => { const k = `${Math.round(h.P[i * 3] * 5e4)},${Math.round(h.P[i * 3 + 1] * 5e4)},${Math.round(h.P[i * 3 + 2] * 5e4)}`;
      if (!key.has(k)) key.set(k, i); return key.get(k); }; I = I.map(one);
  for (let pass = 0; pass < 60 && I.length / 3 > goal; pass++) { const E = new Map(), by = new Map(), edges = new Map();
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
        const a = I[t + k], b = I[t + (k + 1) % 3], e = a < b ? `${a},${b}` : `${b},${a}`; edges.set(e, (edges.get(e) ?? 0) + 1);
        E.set(e, [a, b]); (by.get(a) ?? by.set(a, []).get(a)).push(t); }
    const rim = new Set(); for (const [e, m] of edges) if (m === 1) for (const v of E.get(e)) rim.add(v);
    const cost = ([a, b]) => { let d = 0, q = 0;
        for (let k = 0; k < 3; k++) { d += (P[a * 3 + k] - P[b * 3 + k]) ** 2; q += h.N[a * 3 + k] * h.N[b * 3 + k]; }
        return d * (1.04 - q); };
    const list = [...E.values()].filter(([a, b]) => !rim.has(a) && !rim.has(b)).map((e) => [cost(e), e]).sort((x, y) => x[0] - y[0]),
      busy = new Set(); let left = (I.length / 3 - goal) / 2;
    for (const [, [a, b]] of list.slice(0, Math.max(40, list.length * 0.5 | 0))) { if (left <= 0) break;
        const around = [...by.get(a) ?? [], ...by.get(b) ?? []].flatMap((t) => [I[t], I[t + 1], I[t + 2]]);
        if (around.some((v) => busy.has(v))) continue;
      const na = new Set((by.get(a) ?? []).flatMap((t) => [I[t], I[t + 1], I[t + 2]])),
        both = new Set((by.get(b) ?? []).flatMap((t) => [I[t], I[t + 1], I[t + 2]]).filter((v) => na.has(v) && v !== a && v !== b));
        if (both.size !== 2) continue;
      for (const v of around) busy.add(v); to[b] = a; left--; for (let k = 0; k < 3; k++) P[a * 3 + k] = (P[a * 3 + k] + P[b * 3 + k]) / 2;
        }
    const next = []; for (let t = 0; t < I.length; t += 3) { const v = [to[I[t]], to[I[t + 1]], to[I[t + 2]]];
        if (v[0] !== v[1] && v[1] !== v[2] && v[0] !== v[2]) next.push(...v); } if (next.length === I.length) break; I = next; }
  const at = new Map(), o = { P: [], N: [], U: [], B: [], I: [], tips: h.tips };
    for (const i of I) { if (!at.has(i)) { at.set(i, o.P.length / 3); o.P.push(...P.slice(i * 3, i * 3 + 3));
        o.N.push(...h.N.slice(i * 3, i * 3 + 3)); o.U.push(h.U[i]); o.B.push(...h.B.slice(i * 8, i * 8 + 8)); } o.I.push(at.get(i)); }
  return o;
}

/**
 * joints: where the bones are. skin: { P, N, I, J, W } of the whole bare body. bare and worn: what a ray hits, without and with clothes.
 */
function measureCloth(joints, skin, bare, worn, bones) {
  const near = bonesNear(skin), at = (n) => joints[n], R = (v) => Math.round(v * 1e5) / 1e5;
  /** From inside out, layer by layer. A wider gap of air means something else begins. */
  const out = (hit, o, d, gap, far) => { let l = hit(...o, ...d.map(tiny), far); if (l < 0) return -1;
    for (let k = 0; k < 9; k++) { const q = l + 1e-4, m = hit(...o.map((v, i) => v + d[i] * q), ...d.map(tiny), gap);
        if (m < 0 || q + m > far) break; l = q + m; } return l; };
  const net = (rows, cols, f, only) => { const g = { rows, cols, P: [], B: [], mid: [] };
    for (let j = 0; j < rows; j++) { const ring = []; for (let i = 0; i < cols; i++) ring.push(f(j, i / cols * TURN));
      // no hole stays open: what a ray missed is as far as its neighbours
      const l = ring.map((r) => r.l), m = [...l].filter((v) => v > 0).sort((a, b) => a - b), mid = m[m.length >> 1] ?? 0.1;
      ring.forEach((r, i) => { if (!i) g.mid.push(...r.o.map(R));
            const a = l[i] > 0 ? l[i] : mid, p = r.o.map((v, k) => v + r.d[k] * Math.min(a, r.most ?? 9)); g.P.push(...p.map(R));
            g.B.push(...near(p, only).map(R)); }); }
    return g; };
  const hip = at('upperleg01.L'), arm = at('upperarm01.L'), neck = at('neck01'), chest = at('spine01'),
    // without the root: that bone lies at the very back, and from there you don't see all of somebody with thin legs
    zOf = (y) => { const l = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01'].map(at);
    for (let i = 1; i < l.length; i++) if (y < l[i][1]) return mix(l[i - 1][2], l[i][2],
        clamp((y - l[i - 1][1]) / (l[i][1] - l[i - 1][1]))); return neck[2]; };
  // ---- the trunk: rings up to under the arms, then over the shoulders to the neck ----
  const low = hip[1] - 0.03, pit = arm[1] - 0.085, FLAT = 13, DOME = 9, side = Math.abs(arm[0]) + 0.012,
    isTrunk = new Set(bones.flatMap((b, i) => /root|spine|neck|clavicle|shoulder|pelvis|upperleg01|upperarm01/.test(b) ? [i] : []));
  const ring = (hit) => net(FLAT + DOME + 1, 36, (j, a) => { const s = Math.sin(a), c = Math.cos(a);
    if (j < FLAT) { const y = mix(low, pit, j / (FLAT - 1)), o = [0, y, zOf(y) + 0.02], d = [s, 0, c];
        return { o, d, l: out(hit, o, d, 0.06, 0.34), most: 0.33 }; }
    if (j < FLAT + DOME) { const e = mix(0.09, 1.18, (j - FLAT) / (DOME - 1)), o = [0, pit, zOf(pit) + 0.01],
        d = [s * Math.cos(e), Math.sin(e), c * Math.cos(e)];
        return { o, d, l: out(hit, o, d, 0.05, 0.4), most: side / Math.max(Math.abs(d[0]), 1e-6) }; }
    const o = [0, neck[1] + 0.035, neck[2] + 0.012], d = [s, 0.12, c]; return { o, d, l: out(hit, o, d, 0.03, 0.16), most: 0.095 };
      }, (b) => isTrunk.has(b));
  // ---- arms and legs: rings along the bones ----
  const limb = (names, rows, from, to, hit, gap, most, test) => {
      const J = names.map(at), L = J.slice(1).map((p, i) => Math.hypot(...sub(p, J[i]))), all = L.reduce((a, b) => a + b, 0),
      only = new Set(bones.flatMap((b, i) => test.test(b) ? [i] : []));
    const line = (t) => { let d = t * all, k = 0; while (k < L.length - 1 && d > L[k]) d -= L[k++];
        return { p: J[k].map((v, a) => mix(v, J[k + 1][a], d / L[k])), d: unit(sub(J[k + 1], J[k])) }; };
    const g = net(rows, 14, (j, a) => { const t = mix(from, to, j / (rows - 1)), { p
          } = line(t), e = 0.06, d = unit(sub(line(clamp(t + e, 0, 1)).p, line(clamp(t - e, 0, 1)).p)),
          z = unit(sub([0, 0, 1], d.map((v) => v * d[2]))), x = cross(d, z).map((v) => -v);
      return { o: p, d: x.map((v, k) => v * Math.sin(a) + z[k] * Math.cos(a)),
          l: out(hit, p, x.map((v, k) => v * Math.sin(a) + z[k] * Math.cos(a)), gap, most), most }; }, (b) => only.has(b));
    g.from = from; g.to = to; g.axis = Array.from({ length: rows }, (_, j) => line(mix(from, to, j / (rows - 1))).p.map(R)).flat();
      return g; };
  const arms = {}, legs = {}, thin = {}, shins = {}, hands = {};
  for (const s of ['L', 'R']) {
    arms[s] = limb([`upperarm01.${s}`, `upperarm02.${s}`, `lowerarm01.${s}`, `lowerarm02.${s}`, `wrist.${s}`], 17, 0.02, 1, bare, 0.012,
        0.11, new RegExp(`(upperarm|lowerarm|wrist|shoulder).*${s}$`));
    legs[s] = limb([`upperleg01.${s}`, `upperleg02.${s}`, `lowerleg01.${s}`, `lowerleg02.${s}`, `foot.${s}`], 16, 0.1, 0.98, worn, 0.05,
        0.2, new RegExp(`(upperleg|lowerleg|foot).*${s}$`));
    // the same without trousers, for suits
    thin[s] = limb([`upperleg01.${s}`, `upperleg02.${s}`, `lowerleg01.${s}`, `lowerleg02.${s}`, `foot.${s}`], 16, 0.1, 0.98, bare, 0.01,
        0.16, new RegExp(`(upperleg|lowerleg|foot).*${s}$`));
    shins[s] = limb([`upperleg01.${s}`, `upperleg02.${s}`, `lowerleg01.${s}`, `lowerleg02.${s}`, `foot.${s}`], 12, 0.5, 1, bare, 0.01, 0.16,
        new RegExp(`(upperleg|lowerleg|foot).*${s}$`));
  }
  // ---- feet: slices from the heel to the toes ----
  const feet = {};
  for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, a = at(`foot.${s}`),
      only = new Set(bones.flatMap((b, i) => new RegExp(`(foot|toe).*${s}$`).test(b) ? [i] : [])); let lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let i = 0; i < skin.P.length; i += 3) if (only.has(skin.J[i / 3 * 8]) && skin.P[i + 1] < a[1]) for (let q = 0; q < 3; q++) {
        lo[q] = Math.min(lo[q], skin.P[i + q]); hi[q] = Math.max(hi[q], skin.P[i + q]); }
    const slices = []; for (let j = 0; j < 12; j++) { const z = mix(lo[2] + 0.004, hi[2] - 0.004, j / 11); let l = 9, r = -9, t = -9;
      for (let i = 0; i < skin.P.length; i += 3) if (only.has(skin.J[i / 3 * 8]) && Math.abs(skin.P[i + 2] - z) < 0.016 &&
          skin.P[i + 1] < a[1] + 0.02) { l = Math.min(l, skin.P[i]); r = Math.max(r, skin.P[i]); t = Math.max(t, skin.P[i + 1]); }
      slices.push([R(z), R(l), R(r), R(t)]); }
    feet[s] = { lo: lo.map(R), hi: hi.map(R), slices, side: k, foot: bones.indexOf(`foot.${s}`), toe: bones.indexOf(`toe3-1.${s}`) }; }
  // ---- hands: their own skin, for gloves ----
  for (const s of ['L', 'R']) { const w = at(`wrist.${s}`), e = at(`lowerarm01.${s}`), d = unit(sub(w, e)),
      far = (i) => sub([skin.P[i * 3], skin.P[i * 3 + 1], skin.P[i * 3 + 2]], w).reduce((t, v, k) => t + v * d[k], 0),
      mine = (i) => Math.sign(skin.P[i * 3]) === (s === 'L' ? 1 : -1) && Math.abs(skin.P[i * 3]) > Math.abs(w[0]) - 0.12 &&
      far(i) > -0.085 && Math.hypot(...sub([skin.P[i * 3], skin.P[i * 3 + 1], skin.P[i * 3 + 2]], w)) < 0.3;
    const id = new Map(), h = { P: [], N: [], U: [], B: [], I: [] };
      for (let i = 0; i < skin.I.length; i += 3) { const t = [skin.I[i], skin.I[i + 1], skin.I[i + 2]]; if (!t.every(mine)) continue;
      for (const q of t) { if (!id.has(q)) { id.set(q, h.P.length / 3);
            const best = [...Array(8).keys()].map((k) => [skin.W[q * 8 + k], skin.J[q * 8 + k]]).sort((a, b) => b[0] - a[0]).slice(0, 4),
            all = best.reduce((t, b) => t + b[0], 0) || 1;
          for (let k = 0; k < 3; k++) { h.P.push(R(skin.P[q * 3 + k])); h.N.push(R(skin.N[q * 3 + k])); } h.U.push(R(far(q)));
            h.B.push(...best.flatMap(([v, b]) => [b, v / all])); } h.I.push(id.get(q)); } }
    h.tips = bones.flatMap((b, i) => new RegExp(`finger[1-5]-3.${s}$|finger[2-5]-2.${s}$`).test(b) ? [i] : []); hands[s] = fewer(h, 940); }
  return { flat: FLAT, low: R(low), pit: R(pit), side: R(side), trunk: ring(worn), figure: ring(bare), arms, legs, thin, shins, feet,
    hands, skin,
      bone: Object.fromEntries(bones.map((b, i) => [b, i])) };
}

export { measureCloth };
