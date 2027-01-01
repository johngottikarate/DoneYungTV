import { shape, fit, some, fitPose, poser, mesh, base, S, mid, rig } from './human.mjs';
import fs from 'node:fs';
const bust = `?${fs.statSync('hair.mjs').mtimeMs}`;
const { skullOf, bodyOf, grow, STYLES } = await import('./hair.mjs' + bust); const { beard } = await import(`./face.mjs?${fs.statSync('face.mjs').mtimeMs}`); const { tree, openness } = await import('./rays.mjs');
export const PEOPLE = JSON.parse(fs.readFileSync('people.json', 'utf8'));
const tri = (faces) => faces.flatMap((f) => f.length === 4 ? [f[0][0], f[1][0], f[2][0], f[0][0], f[2][0], f[3][0]] : [f[0][0], f[1][0], f[2][0]]);
const meters = (v) => v.map((x) => x * 0.1);
export function pack(ask) {
  const r = { ...PEOPLE[ask.who ?? 'one'], ...ask }; if (r.look) r.wear = JSON.parse(fs.readFileSync('wardrobe.json', 'utf8')).looks[r.look].wear; const B = base(), rest = shape(r), pose = poser(rest, typeof r.pose === 'string' ? fitPose(JSON.parse(fs.readFileSync('poses.json', 'utf8'))[r.pose], rest, Math.max(0, ...(r.wear ?? []).map((w) => w.room ?? 0))) : r.pose), body = pose.body(rest), parts = [], sys = `${S}/system`;
  const gone = new Set(), worn = [];
  for (const w of r.wear ?? []) { const f = fit(`${S}/${w.file}`, rest); const part = w.pieces ? some(`${S}/${w.file}`, f, w.pieces, w.uv, w.lip) : null; for (const g of part ? part.gone(rest) : f.gone) gone.add(g); worn.push([w, f, pose.worn(f), part?.faces ?? f.obj.groups.all]); }
  const skin = B.groups.body, head = skullOf(tree([{ v: meters(rest), tris: tri(skin) }]), skullMiddle(rest));
  const add = (name, v, o, faces, extra = {}) => { const m = mesh(meters(v), o.vt, faces, extra); parts.push({ name, ...extra.about, ...m }); return m; };
  add('skin', body, B, skin, { keep: gone.size ? (i) => !gone.has(i) : null, about: { texture: r.skin, normal: r.skinNormal, shine: r.skinShine, tint: r.tint } });
  for (const [k, file, about] of [['eyes', `${sys}/eyes/high-poly/high-poly.mhclo`, { texture: `system/eyes/materials/${r.eyes}_eye.png` }], ['teeth', `${sys}/teeth/teeth_base/teeth_base.mhclo`, { texture: 'system/teeth/teeth_base/teeth.png' }],
    ['brows', `${sys}/eyebrows/${r.brows}/${r.brows}.mhclo`, { texture: `system/eyebrows/${r.brows}/${r.brows}.png` }], ['lashes', `${sys}/eyelashes/${r.lashes}/${r.lashes}.mhclo`, { texture: `system/eyelashes/${r.lashes}/${r.lashes}.png` }]]) { const f = fit(file, rest); add(k, pose.worn(f), f.obj, f.obj.groups.all, { about }); }
  for (const [w, f, v, faces] of worn) add('cloth', v, f.obj, faces, { about: w });
  const solid = tree(parts.filter((p) => !/brows|lashes|teeth/.test(p.name)).map((p) => ({ v: p.P, tris: p.I })));
  for (const p of parts) if (p.name !== 'lashes' && p.name !== 'brows') p.A = openness(solid, p, p.name === 'eyes' ? 0.05 : 0.16, p.name === 'eyes' ? 0.0004 : 0.0012); else p.A = new Float32Array(p.P.length / 3).fill(1);
  if (r.hair && STYLES[r.hair]) { const st = STYLES[r.hair], under = bodyOf(tree([{ v: meters(rest), tris: tri(skin) }, ...worn.map(([, f]) => ({ v: meters(f.v), tris: tri(f.obj.groups.all) }))]), head.c), h = grow(head, st, under), M = pose.bone('head'), n = h.P.length / 3; for (let i = 0; i < n; i++) { const p = [0, 1, 2].map((k) => h.P[i * 3 + k]); for (let a = 0; a < 3; a++) h.P[i * 3 + a] = M[a * 4] * p[0] + M[a * 4 + 1] * p[1] + M[a * 4 + 2] * p[2] + M[a * 4 + 3] * 0.1; for (const q of [h.N, h.T]) { const u = [0, 1, 2].map((k) => q[i * 3 + k]); for (let a = 0; a < 3; a++) q[i * 3 + a] = M[a * 4] * u[0] + M[a * 4 + 1] * u[1] + M[a * 4 + 2] * u[2]; } }
    parts.push({ name: 'hair', ...h }); }
  // where hair grows, for a dark scalp under it
  const s = parts[0], scalp = new Float32Array(s.P.length / 3); for (let i = 0; i < scalp.length; i++) { const o = s.from[i] * 3, p = [rest[o] * 0.1, rest[o + 1] * 0.1, rest[o + 2] * 0.1]; if (p[1] < head.c[1] - 0.12) continue; const d = head.toward(p); scalp[i] = Math.max(0, Math.min(1, (Math.asin(d[1]) * 57.3 - head.line(Math.abs(Math.atan2(d[0], d[2])) * 57.3) + 1) / 9)); } s.G = scalp;
  const eye = pose.point(mid(rest, rig.bones['eye.L'].head), 'head').map((v) => v * 0.1);
  // the middle of the eyeball itself: the iris is drawn around it
  // each on its own, as the head may be tilted, and which way the head looks
  const turn = pose.bone('head'), ahead = [turn[2], turn[6], turn[10]], skyward = [turn[1], turn[5], turn[9]]; const eyes = parts.find((p) => p.name === 'eyes'), rows = []; for (let i = 0; i < eyes.P.length; i += 3) rows.push([eyes.P[i], eyes.P[i + 1], eyes.P[i + 2]]);
  const along = (v, d) => v[0] * d[0] + v[1] * d[1] + v[2] * d[2], sideways = [turn[0], turn[4], turn[8]], between = rows.reduce((s, v) => s + along(v, sideways), 0) / rows.length;
  const ball = [1, -1].map((w) => { const q = rows.filter((v) => (along(v, sideways) - between) * w > 0), span = (d) => { const l = q.map((v) => along(v, d)); return [Math.min(...l), Math.max(...l)]; }, x = span(sideways), y = span(skyward), z = span(ahead), r = (y[1] - y[0]) / 2, at = [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, z[1] - r * 1.06]; return [0, 1, 2].map((k) => sideways[k] * at[0] + skyward[k] * at[1] + ahead[k] * at[2]); });
  if (r.beard?.style) { const h = beard(parts[0], r.beard, { down: skyward.map((v) => -v), side: sideways, ahead }); if (h) parts.push({ name: 'hair', color: r.beard.color, ...h }); }
  const info = { ball, ahead, skyward, sideways, skull: [0, 1, 2].map((a) => pose.point(head.c.map((v) => v * 10), 'head')[a] * 0.1), line: [...Array(37).keys()].map((i) => head.line(i * 5)), eye, low: Math.min(...[...Array(parts[0].P.length / 3).keys()].map((i) => parts[0].P[i * 3 + 1]), ...parts.filter((p) => p.name === 'cloth').map((p) => { let m = 9; for (let i = 1; i < p.P.length; i += 3) m = Math.min(m, p.P[i]); return m; })), person: r, parts: [] }, data = []; let at = 0;
  for (const p of parts) { const q = { arrays: {} }; for (const [k, v] of Object.entries(p)) { if (k === 'from') continue; if (ArrayBuffer.isView(v)) { q.arrays[k] = [at, v.length, v instanceof Uint32Array ? 'u' : 'f']; data.push(Buffer.from(v.buffer, v.byteOffset, v.byteLength)); at += v.byteLength; } else q[k] = v; } info.parts.push(q); }
  const h = Buffer.from(JSON.stringify(info)), pad = Buffer.alloc((4 - (h.length % 4)) % 4, 32), l = Buffer.alloc(4); l.writeUInt32LE(h.length + pad.length); return Buffer.concat([l, h, pad, ...data]);
}
function skullMiddle(v) { const e = mid(v, rig.bones['eye.L'].head), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; const W = base().groups.body; for (const f of W) for (const [i] of f) { if (v[i * 3 + 1] < e[1] + 0.35) continue; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[i * 3 + k]); hi[k] = Math.max(hi[k], v[i * 3 + k]); } } return [0, (e[1] + 0.1) * 0.1, (lo[2] + hi[2]) * 0.05]; }
