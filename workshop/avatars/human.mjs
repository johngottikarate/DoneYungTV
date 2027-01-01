// Shapes the MakeHuman base (CC0) and fits the eyes, brows, lashes, teeth, hair and clothes to it. Our own code.
import fs from 'node:fs';
import path from 'node:path';
const S = path.resolve('../mh').replaceAll('\\', '/');
const D = `${S}/app/makehuman/data`;
const lines = (p) => fs.readFileSync(p, 'utf8').split(/\r?\n/);
const memo = (f) => { const m = new Map(); return (k) => { if (!m.has(k)) m.set(k, f(k)); return m.get(k); }; };

export const obj = memo((p) => {
  const v = [], vt = [], groups = {}; let g = (groups.all = []);
  for (const l of lines(p)) {
    const t = l.trim().split(/\s+/);
    if (t[0] === 'v') v.push(+t[1], +t[2], +t[3]);
    else if (t[0] === 'vt') vt.push(+t[1], +t[2]);
    else if (t[0] === 'g') g = groups[t[1]] ??= [];
    else if (t[0] === 'f') g.push(t.slice(1).map((c) => { const [a, b] = c.split('/'); return [a - 1, b ? b - 1 : 0]; }));
  }
  return { v: new Float32Array(v), vt: new Float32Array(vt), groups };
});
const target = memo((p) => {
  const i = [], d = [];
  for (const l of lines(p)) { if (!l || l[0] === '#') continue; const t = l.trim().split(/\s+/); if (t.length < 4) continue; i.push(+t[0]); d.push(+t[1], +t[2], +t[3]); }
  return { i, d };
});
const T = `${D}/targets`;
const has = memo((p) => fs.existsSync(p));
export function shape(r) {
  const v = Float32Array.from(obj(`${D}/3dobjs/base.obj`).v);
  const add = (name, w) => {
    if (!w) return; const p = `${T}/${name}.target`;
    if (!has(p)) { if (!add.warned?.has(name)) { (add.warned ??= new Set()).add(name); console.log('no target', name); } return; }
    const { i, d } = target(p);
    for (let k = 0; k < i.length; k++) { const o = i[k] * 3; v[o] += d[k * 3] * w; v[o + 1] += d[k * 3 + 1] * w; v[o + 2] += d[k * 3 + 2] * w; }
  };
  const tri = (x, names) => x < 0.5 ? [[names[0], 1 - x * 2], [names[1], x * 2]] : [[names[1], 2 - x * 2], [names[2], x * 2 - 1]];
  const ages = [['young', 1 - (r.old ?? 0)], ['old', r.old ?? 0]]; // grown-ups only
  for (const [g, gw] of [['male', r.male], ['female', 1 - r.male]]) for (const [a, aw] of ages) {
    for (const [e, ew] of Object.entries(r.roots)) add(`macrodetails/${e}-${g}-${a}`, gw * aw * ew);
    for (const [m, mw] of tri(r.muscle, ['minmuscle', 'averagemuscle', 'maxmuscle'])) for (const [f, fw] of tri(r.weight, ['minweight', 'averageweight', 'maxweight'])) {
      const w = gw * aw * mw * fw, n = `${g}-${a}-${m}-${f}`;
      add(`macrodetails/universal-${n}`, w);
      add(`macrodetails/height/${n}-${r.height < 0.5 ? 'min' : 'max'}height`, w * Math.abs(r.height * 2 - 1));
      add(`macrodetails/proportions/${n}-${r.ideal < 0.5 ? 'uncommon' : 'ideal'}proportions`, w * Math.abs(r.ideal * 2 - 1));
    }
  }
  for (const [n, w] of Object.entries(r.face ?? {})) for (const s of n.includes('*') ? ['l', 'r'] : ['']) add(n.replace('*', s), w);
  return v;
}
const clo = memo((p) => {
  const refs = [], scale = {}, gone = new Set(); let at = '', objFile = '';
  for (const l of lines(p)) {
    const t = l.trim().split(/\s+/); if (!t[0] || t[0][0] === '#') continue;
    if (t[0] === 'obj_file') objFile = t[1];
    else if (/^[xyz]_scale$/.test(t[0])) scale[t[0][0]] = [+t[1], +t[2], +t[3]];
    else if (t[0] === 'verts') at = 'v'; else if (t[0] === 'delete_verts') at = 'd';
    else if (/^[a-z_]/i.test(t[0])) continue; // some shoes name their material after 'verts'
    else if (at === 'v') refs.push(t.length === 1 ? [+t[0]] : t.map(Number));
    else if (at === 'd') for (let i = 0; i < t.length; i++) { if (t[i + 1] === '-') { for (let k = +t[i]; k <= +t[i + 2]; k++) gone.add(k); i += 2; } else gone.add(+t[i]); }
  }
  return { refs, scale, gone, obj: `${path.dirname(p)}/${objFile}` };
});
/** Puts something made for the base on this body. Gives points, and on which corners of the body each hangs. */
export function fit(p, body) {
  const c = clo(p), k = ['x', 'y', 'z'].map((a, i) => { const s = c.scale[a]; return s ? Math.abs(body[s[0] * 3 + i] - body[s[1] * 3 + i]) / s[2] : 1; });
  const v = new Float32Array(c.refs.length * 3);
  c.refs.forEach((r, n) => { for (let i = 0; i < 3; i++) v[n * 3 + i] = r.length === 1 ? body[r[0] * 3 + i]
    : r[3] * body[r[0] * 3 + i] + r[4] * body[r[1] * 3 + i] + r[5] * body[r[2] * 3 + i] + r[6 + i] * k[i]; });
  return { v, refs: c.refs, gone: c.gone, obj: obj(c.obj) };
}
/** Which connected piece each corner (or with `uv` each corner of the texture) belongs to, named after the lowest number in it. */
const pieces = memo((key) => { const uv = key.endsWith('|uv'), o = obj(key.slice(0, key.lastIndexOf('|'))), up = Int32Array.from({ length: (uv ? o.vt.length / 2 : o.v.length / 3) }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (const f of o.groups.all) for (const c of f) { const a = top(c[uv ? 1 : 0]), b = top(f[0][uv ? 1 : 0]); up[Math.max(a, b)] = Math.min(a, b); } return (f) => top(f[0][uv ? 1 : 0]); });
/** Only some pieces of an outfit: their faces, and the part of the body that they hide. With `lip` the leg shows again from that many cm under the top of the sock. */
export function some(file, f, want, uv, lip) { const of = pieces(`${clo(file).obj}|${uv ? 'uv' : ''}`), ids = new Set(want), all = f.obj.groups.all, faces = all.filter((q) => ids.has(of(q))), mine = new Uint8Array(f.v.length / 3), gone = new Set(); for (const q of faces) for (const [i] of q) mine[i] = 1;
  return { faces, gone: (body) => { let top = 9e9; if (lip !== undefined) { top = -9e9; for (let i = 0; i < mine.length; i++) if (mine[i]) top = Math.max(top, f.v[i * 3 + 1] - lip * 0.1); } for (const g of f.gone) { if (body[g * 3 + 1] > top) continue; let best = 9e9, yes = 0; for (let i = 0; i < mine.length; i++) { const d = (f.v[i * 3] - body[g * 3]) ** 2 + (f.v[i * 3 + 1] - body[g * 3 + 1]) ** 2 + (f.v[i * 3 + 2] - body[g * 3 + 2]) ** 2; if (d < best) { best = d; yes = mine[i]; } } if (yes) gone.add(g); } return gone; } }; }
// ---- posing ----
const rig = JSON.parse(fs.readFileSync(`${D}/rigs/default.mhskel`, 'utf8'));
const weights = JSON.parse(fs.readFileSync(`${D}/rigs/default_weights.mhw`, 'utf8')).weights;
const names = Object.keys(rig.bones), at = Object.fromEntries(names.map((n, i) => [n, i]));
const count = obj(`${D}/3dobjs/base.obj`).v.length / 3;
const bind = Array.from({ length: count }, () => []);
for (const [b, l] of Object.entries(weights)) for (const [i, w] of l) bind[i].push([at[b], w]);
const mid = (v, j) => { const l = rig.joints[j], o = [0, 0, 0]; for (const i of l) for (let k = 0; k < 3; k++) o[k] += v[i * 3 + k] / l.length; return o; };
const mul = (a, b) => { const o = new Array(12).fill(0); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0); return o; };
function about([x, y, z], [px, py, pz]) { // turned around a point, in degrees around x, y and z of the world
  const [a, b, c] = [x, y, z].map((d) => d * Math.PI / 180), R = (m) => [...m.slice(0, 3), 0, ...m.slice(3, 6), 0, ...m.slice(6, 9), 0];
  const X = R([1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)]), Y = R([Math.cos(b), 0, Math.sin(b), 0, 1, 0, -Math.sin(b), 0, Math.cos(b)]), Z = R([Math.cos(c), -Math.sin(c), 0, Math.sin(c), Math.cos(c), 0, 0, 0, 1]);
  const t = (p, s) => [1, 0, 0, p[0] * s, 0, 1, 0, p[1] * s, 0, 0, 1, p[2] * s];
  return mul(mul(t([px, py, pz], 1), mul(Z, mul(Y, X))), t([px, py, pz], -1));
}
export function poser(body, pose = {}) {
  const world = []; const get = (n) => world[at[n]] ??= (() => { const b = rig.bones[n], own = about(pose[n] ?? [0, 0, 0], mid(body, b.head)); return b.parent ? mul(get(b.parent), own) : own; })();
  names.forEach(get);
  const move = (v, o, list) => { let [x, y, z, s] = [0, 0, 0, 0]; const [a, b, c] = [v[o], v[o + 1], v[o + 2]];
    for (const [i, w] of list) { const m = world[i]; x += w * (m[0] * a + m[1] * b + m[2] * c + m[3]); y += w * (m[4] * a + m[5] * b + m[6] * c + m[7]); z += w * (m[8] * a + m[9] * b + m[10] * c + m[11]); s += w; }
    if (s) { v[o] = x / s; v[o + 1] = y / s; v[o + 2] = z / s; } };
  return {
    body(v) { const o = Float32Array.from(v); for (let i = 0; i < count; i++) if (bind[i].length) move(o, i * 3, bind[i]); return o; },
    worn(f) { const o = Float32Array.from(f.v); f.refs.forEach((r, n) => { const l = []; if (r.length === 1) l.push(...bind[r[0]]); else for (let k = 0; k < 3; k++) for (const [b, w] of bind[r[k]]) l.push([b, w * Math.max(r[3 + k], 0)]); move(o, n * 3, l); }); return o; },
    bone: (n) => get(n),
    point(p, n) { const m = get(n); return [0, 4, 8].map((r) => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2] * p[2] + m[r + 3]); },
  };
}
/** How far the arms must go out from the shoulder joint to clear this body's waist and hips, as a slope; and how long the arm is. */
const girth = memo((body) => { const at = (n) => mid(body, rig.bones[n].head), s = at('upperarm01.L'), e = at('lowerarm01.L'), w = at('wrist.L'), arm = Math.hypot(...s.map((v, i) => e[i] - v)) + Math.hypot(...e.map((v, i) => w[i] - v)); let out = -1;
  for (let i = 0; i < 13380; i++) { const d = (s[1] - body[i * 3 + 1]) / arm; if (body[i * 3] < 0 || d < 0.45 || d > 1.35) continue; let t = 0, all = 0; for (const [b, k] of bind[i]) { all += k; if (/^(upperleg|pelvis|root|spine)/.test(names[b])) t += k; } if (t >= all * 0.9) out = Math.max(out, (body[i * 3] - s[0]) / arm / d); }
  return { out, arm }; });
/** The same pose for another body or thicker clothes: the arms go out (or in) until they clear the hips and the waist as they did on the body it was made for. `room` is what the sleeves need, in cm. */
export function fitPose({ pose, fits }, body, room = 0) {
  const g = girth(body), more = Math.max(-5, Math.min(16, (g.out - fits.out) * 1.5 / Math.PI * 180 + (room * 0.1 / g.arm) * 2 / Math.PI * 180)), o = { ...pose };
  for (const [s, m] of [['L', 1], ['R', -1]]) for (const [b, k] of [['upperarm01', 1], ['lowerarm01', -0.6], ['wrist', -0.2]]) { const e = o[`${b}.${s}`] ?? [0, 0, 0]; o[`${b}.${s}`] = [e[0], e[1], e[2] + more * k * m]; }
  return o;
}
export { girth };
// ---- meshes ----
/** Splits it where the texture has a seam, with normals that run on over the seam. */
export function mesh(v, vt, faces, { keep = null } = {}) {
  const n = new Float32Array(v.length), map = new Map(), P = [], N = [], U = [], I = [], from = [];
  const cross = (a, b, c) => { const u = [0, 1, 2].map((k) => v[b * 3 + k] - v[a * 3 + k]), w = [0, 1, 2].map((k) => v[c * 3 + k] - v[a * 3 + k]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; };
  const tris = (f) => f.length === 4 ? [[f[0], f[1], f[2]], [f[0], f[2], f[3]]] : f.length === 3 ? [f] : f.slice(2).map((_, i) => [f[0], f[i + 1], f[i + 2]]);
  for (const f of faces) for (const t of tris(f)) { const c = cross(t[0][0], t[1][0], t[2][0]); for (const [i] of t) for (let k = 0; k < 3; k++) n[i * 3 + k] += c[k]; }
  for (const f of faces) { if (keep && !f.every(([i]) => keep(i))) continue;
    for (const t of tris(f)) for (const [i, u] of t) { const key = i * 1e6 + u; let at = map.get(key);
      if (at === undefined) { at = from.length; map.set(key, at); from.push(i); const o = i * 3, l = Math.hypot(n[o], n[o + 1], n[o + 2]) || 1; P.push(v[o], v[o + 1], v[o + 2]); N.push(n[o] / l, n[o + 1] / l, n[o + 2] / l); U.push(vt[u * 2] ?? 0, 1 - (vt[u * 2 + 1] ?? 0)); }
      I.push(at); } }
  return { P: new Float32Array(P), N: new Float32Array(N), U: new Float32Array(U), I: new Uint32Array(I), from };
}
export const base = () => obj(`${D}/3dobjs/base.obj`);
export { S, D, mid, rig };
