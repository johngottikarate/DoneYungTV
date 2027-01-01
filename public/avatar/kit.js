// Reads the small files and shapes a body and its clothes in the browser: MakeHuman's base (CC0) in our own packing.
//   const kit = await load('/avatar/files/');       body, face, figure, live and head files
//   await kit.wear('shoes01');                      one piece of clothing, when it's needed
//   const rest = kit.shape(person), shoes = kit.fit('shoes01', rest);
//   const l = kit.layout('body', { gone }), { P, N } = kit.place(l, rest);
// Inside, lengths are in decimeters. place() gives meters.
const fetched = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); };

async function open(zipped) {
  const b = await new Response(new Response(zipped).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
    l = new DataView(b).getUint32(0, true);
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))), bytes = new Uint8Array(b, 4 + l);
  const get = (key) => { const [at, planes, n, wide, run] = info.list[key], o = new Int32Array(n), many = n / wide, two = planes > 1,
      three = planes > 2;
    const num = (i) => { const u = bytes[at + i] | (two ? bytes[at + n + i] << 8 : 0) | (three ? bytes[at + 2 * n + i] << 16 : 0);
        return u & 1 ? -(u + 1) / 2 : u / 2; };
    if (run === 2) { let next = 0; for (let i = 0; i < n; i++) { const d = num(i); o[i] = next - d; if (!d) next++; } return o; }
    for (let k = 0, j = 0; k < wide; k++) for (let i = 0, last = 0; i < many; i++, j++) { const v = num(j) + (run ? last : 0);
        o[i * wide + k] = v; last = v; } return o; };
  return { info, get };
}

export async function load(where, get = fetched) {
  const read = async (n) => open(await get(`${where}${n}.bin`));
  const [B, face, figure, live, head] = await Promise.all(['body', 'face', 'figure', 'live', 'head'].map(read)), n = B.info.points,
    meshes = {}, things = {};
  const keep = (f, key, name) => { const uv = f.get(key + 'uv'), q = f.get(key + 'quads'), U = new Float32Array(uv.length);
      for (let i = 0; i < uv.length; i++) U[i] = uv[i] / 65535;
      meshes[name] = { from: Uint16Array.from(f.get(key + 'from')), U, quads: Uint16Array.from(q) }; };
  keep(B, '', 'body');
  // which points a guess looks at: neighbours with a lower number
  const start = new Uint32Array(n + 1), near = (() => {
        const o = Array.from({ length: n }, () => []), m = meshes.body, all = [Int32Array.from(m.quads, (c) => m.from[c]), B.get('other')];
    for (const q of all) for (let i = 0; i < q.length; i += 4) for (let k = 0; k < 4; k++) {
        const a = q[i + k], b = q[i + (k + 1) % 4], lo = Math.min(a, b), hi = Math.max(a, b);
        if (lo !== hi && !o[hi].includes(lo)) o[hi].push(lo); }
    o.forEach((l, i) => { start[i + 1] = start[i] + l.length; }); return Uint16Array.from(o.flat()); })();
  const full = new Int32Array(n * 3), has = new Uint8Array(n);
  /** Undoes the guess for the points in `list`; the answers are left in `full`. */
  const unguess = (nums, at, list) => { const m = list.length;
      for (let k = 0; k < 3; k++) { let last = 0; for (let j = 0; j < m; j++) { const i = list[j]; let s = 0, c = 0;
          for (let e = start[i]; e < start[i + 1]; e++) { const a = near[e]; if (has[a]) { s += full[a * 3 + k]; c++; } }
          last = full[i * 3 + k] = nums[at++] + (c ? Math.round(s / c) : last); } } return at; };
  has.fill(1); unguess(B.get('base'), 0, Uint16Array.from({ length: n }, (_, i) => i));
    const rest = Float32Array.from(full, (x) => x * B.info.step); has.fill(0);

  const sets = [face, figure, live].map((f) => { const runs = f.get('runs'), nums = f.get('nums'), moves = []; let r = 0, at = 0;
    for (const many of f.info.runs) { const l = []; let p = 0;
        for (let k = 0; k < many; k++, r += 2) { p += runs[r]; for (let e = p + runs[r + 1]; p < e; p++) l.push(p); }
        const i = Uint16Array.from(l); for (const a of i) has[a] = 1; at = unguess(nums, at, i);
      const d = new Int16Array(i.length * 3);
        for (let j = 0; j < i.length; j++) { const o = i[j] * 3; d[j * 3] = full[o]; d[j * 3 + 1] = full[o + 1]; d[j * 3 + 2] = full[o + 2];
          has[i[j]] = 0; } moves.push({ i, d }); }
    return { names: f.info.names, from: f.info.from, step: f.info.step, moves }; });
  const keepWorn = (f) => { for (const [name, { scale }] of Object.entries(f.info.worn)) {
        const g = f.get(name + ':gone'), share = f.get(name + ':share'), part = new Float64Array(share.length / 2 * 3);
        for (let i = 0, j = 0; i < share.length; i += 2, j += 3) { part[j] = share[i] / 5000; part[j + 1] = share[i + 1] / 5000;
          part[j + 2] = 1 - part[j] - part[j + 1]; }
    things[name] = { scale, on: Uint16Array.from(f.get(name + ':on')), part, off: Float32Array.from(f.get(name + ':off'), (x) => x * 1e-4),
        gone: g, pieces: { point: [f.info.worn[name].point, f.get(name + ':point')],
          place: [f.info.worn[name].place, f.get(name + ':place')] } }; keep(f, name + ':', name); } };
  keepWorn(head);

  const many = B.get('many'), bone = Uint8Array.from(B.get('bone')), pull = Float32Array.from(B.get('pull'), (x) => x / 1000),
    first = new Uint32Array(n + 1); for (let i = 0; i < n; i++) first[i + 1] = first[i] + many[i];
  const bones = B.info.bones, boneAt = Object.fromEntries(bones.map(([b], i) => [b, i])),
    middle = (v, l) => { const o = [0, 0, 0]; for (const i of l) for (let k = 0; k < 3; k++) o[k] += v[i * 3 + k] / l.length; return o; };

  const nothing = () => sets.map((s) => new Float64Array(s.moves.length));
  const add = (use, name, w) => { if (!w) return; const k = sets.findIndex((s) => name in s.names);
    if (k < 0) { if (!kit.missing.has(name)) { kit.missing.add(name); console.warn('no shape', name); } return; }
    use[k][sets[k].names[name]] += w; };
  const apply = (v, use) => { sets.forEach((s, k) => { const u = use[k];
    // it was stored as a difference from that one
    for (let j = u.length - 1; j >= 0; j--) { if (!u[j]) continue; if (s.from[j] >= 0) u[s.from[j]] += u[j];
      const { i, d } = s.moves[j], w = u[j] * s.step;
      for (let a = 0, b = 0; a < i.length; a++, b += 3) { const o = i[a] * 3; v[o] += d[b] * w; v[o + 1] += d[b + 1] * w;
          v[o + 2] += d[b + 2] * w; } } });
    return v; };

  const kit = {
    points: n, bones, first, bone, pull, things, skin: [...new Set(meshes.body.from)],
    missing: new Set(),
    async wear(...names) { await Promise.all(names.filter((w) => !things[w]).map(async (w) => keepWorn(await read('wear-' + w)))); },
    /** The body for these settings, before posing. Same as shape() in human.mjs. */
    shape(r) {
      const use = nothing();
      const tri = (x, t) => x < 0.5 ? [[t[0], 1 - x * 2], [t[1], x * 2]] : [[t[1], 2 - x * 2], [t[2], x * 2 - 1]], old = r.old ?? 0;
      // grown-ups only
      for (const [g, gw] of [['male', r.male], ['female', 1 - r.male]]) for (const [a, aw] of [['young', 1 - old], ['old', old]]) {
        for (const [e, ew] of Object.entries(r.roots)) add(use, `macrodetails/${e}-${g}-${a}`, gw * aw * ew);
        for (const [m, mw] of tri(r.muscle, ['minmuscle', 'averagemuscle', 'maxmuscle'])) for (const [f, fw] of tri(r.weight,
              ['minweight', 'averageweight', 'maxweight'])) { const w = gw * aw * mw * fw, t = `${g}-${a}-${m}-${f}`;
          add(use, `macrodetails/universal-${t}`, w);
            add(use, `macrodetails/height/${t}-${r.height < 0.5 ? 'min' : 'max'}height`, w * Math.abs(r.height * 2 - 1));
            add(use, `macrodetails/proportions/${t}-${r.ideal < 0.5 ? 'uncommon' : 'ideal'}proportions`, w * Math.abs(r.ideal * 2 - 1)); } }
      for (const [t, w] of Object.entries(r.face ?? {})) for (const s of t.includes('*') ? ['l', 'r'] : ['']) add(use, t.replace('*', s),
          w);
      const v = Float32Array.from(rest);
      return apply(v, use);
    },
    /** Adds single shapes to a body: push(v, { 'nose/nose-point-up': 0.3 }). */
    push(v, list) { const use = nothing(); for (const [n, w] of Object.entries(list)) add(use, n, w); return apply(v, use);
    },
    /** Puts something worn on this body. Same as fit() in human.mjs. */
    fit(name, body) {
      const t = things[name]; if (!t) throw new Error(`${name} is not loaded yet`);
        const k = [0, 1, 2].map((a) => { const s = t.scale[a]; return s ? Math.abs(body[s[0] * 3 + a] - body[s[1] * 3 + a]) / s[2] : 1; }),
        { on, part, off } = t, v = new Float32Array(on.length);
      for (let i = 0; i < on.length; i += 3) for (let a = 0; a < 3; a++) v[i + a] = part[i] * body[on[i] * 3 + a] +
        part[i + 1] * body[on[i + 1] * 3 + a] + part[i + 2] * body[on[i + 2] * 3 + a] + off[i + a] * k[a];
      return { name, v, gone: t.gone };
    },
    /** Where a bone starts. */
    joint: (body, b) => middle(body, bones[boneAt[b]][2]),
    /** Which corners get drawn: not the faces on points in `gone`, and only the faces for which `keep` says yes. */
    layout(name, { gone = null, keep = null } = {}) {
      const { from, U, quads } = meshes[name], to = new Int32Array(from.length).fill(-1), list = [], I = [];
      const corner = (c) => { if (to[c] < 0) { to[c] = list.length; list.push(c); } return to[c]; };
      for (let i = 0; i < quads.length; i += 4) {
        if (keep && !keep(i / 4)) continue;
        if (gone && (gone[from[quads[i]]] || gone[from[quads[i + 1]]] || gone[from[quads[i + 2]]] || gone[from[quads[i + 3]]])) continue;
        const a = corner(quads[i]), b = corner(quads[i + 1]), c = corner(quads[i + 2]), d = corner(quads[i + 3]);
        I.push(a, b, c, a, c, d);
      }
      return { name, from: Uint16Array.from(list, (c) => from[c]),
          U: Float32Array.from({ length: list.length * 2 }, (_, i) => U[list[i >> 1] * 2 + (i & 1)]), I: Uint32Array.from(I) };
    },
    /** Places (in meters) and normals for a layout. The normals run on over the seams. */
    place({ name, from }, v) {
      const { from: all, quads } = meshes[name], N = new Float32Array(v.length), m = from.length, P = new Float32Array(m * 3),
        Q = new Float32Array(m * 3);
      for (let i = 0; i < quads.length; i += 4) for (let t = 0; t < 2; t++) {
        const a = all[quads[i]] * 3, b = all[quads[i + 1 + t]] * 3, c = all[quads[i + 2 + t]] * 3;
        const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wy = v[c + 1] - v[a + 1],
          wz = v[c + 2] - v[a + 2];
        const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
        N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
      }
      for (let j = 0; j < m; j++) { const o = from[j] * 3, l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1;
        for (let k = 0; k < 3; k++) { P[j * 3 + k] = v[o + k] * 0.1; Q[j * 3 + k] = N[o + k] / l; } }
      return { P, N: Q };
    },
  };
  return kit;
}
