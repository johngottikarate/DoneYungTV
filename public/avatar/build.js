// Makes the parts of a person from the kit: skin, eyes, teeth, brows, lashes and clothes at rest, with the bones every point
// hangs on and how the face moves it. full() makes everything and runs in a Worker. quick() only moves what is there already,
// fast enough for every step of a slider.
import { BONES, SHAPES, follows, at, matrices } from './life.js';
import { refine, finer, halfway, bonesBetween } from './fine.js';
import { tree, openness } from './rays.js';
import { skullOf, bodyOf, grow, STYLES } from './hair.js';
import { beardShell } from './beard.js';
import { cartoonFace } from './toon-face.js';
import { clay } from './clay.js';
import { inHair } from './toon.js';
import { measure } from './measure.js';
import { outline } from './toon.js';
import { measureCloth } from './gear/gear-measure.js';

const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const TRUNK = new Set(['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'pelvis.L', 'pelvis.R', 'upperleg01.L',
      'upperleg01.R', 'upperleg02.L', 'upperleg02.R'].map((n) => B[n]));
// what MakeHuman has no face shape for
const OWN = { 'cheeks-up': { 'cheek/*-cheek-trans-up': 1, 'cheek/*-cheek-volume-incr': 0.35, 'eyes/*-eye-bag-incr': 0.5,
      'eyes/*-eye-bag-height-incr': 0.5 } };

/** The name of a piece of clothing in the kit. */
export const pieceOf = (item) => item.file.split('/').pop().replace('.mhclo', '');
const wearOf = (r) => r.wear ?? [];
const piecesOf = (w) => [pieceOf(w), w.pieces, w.uv, w.lip];
/** Two people with the same answer have the same meshes: only the shape differs. */
export const meshKey = (r) => JSON.stringify([wearOf(r).map(piecesOf), r.brows, r.lashes]);
export const hairKey = (r) => JSON.stringify([r.hair, r.beard?.style, r.beard?.length]);
export const shapeKey = (r) => JSON.stringify([r.male, r.old ?? 0, r.roots, r.muscle, r.weight, r.height, r.ideal, r.face]);

// ---- the bones of every point ----
const tidy = (m, J, W, o) => {
  const l = [...m].filter(([, w]) => w > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 8), all = l.reduce((s, [, w]) => s + w, 0);
  if (!l.length) { W[o] = 1; return; }
  l.forEach(([b, w], k) => { J[o + k] = b; W[o + k] = w / all; });
};
const hung = new WeakMap(); // kit -> { name -> [J, W] for the points of that mesh }
function hang(kit, name) {
  let all = hung.get(kit); if (!all) hung.set(kit,
      all = { of: kit.bones.map(([b]) => follows(b, (n) => { const i = kit.bones.find((q) => q[0] === n)[1]; return kit.bones[i][0]; })) });
  if (all[name]) return all[name];
  const t = kit.things[name], n = t ? t.on.length / 3 : kit.points, J = new Uint8Array(n * 8), W = new Float32Array(n * 8), m = new Map();
  const put = (i, w) => { for (let e = kit.first[i]; e < kit.first[i + 1]; e++) { const b = all.of[kit.bone[e]];
        m.set(b, (m.get(b) ?? 0) + kit.pull[e] * w); } };
  for (let i = 0; i < n; i++) { m.clear(); if (t) for (let k = 0; k < 3; k++) { const w = t.part[i * 3 + k];
        if (w > 0) put(t.on[i * 3 + k], w); } else put(i, 1); tidy(m, J, W, i * 8); }
  return all[name] = [J, W];
}
const pick = ([J, W], from) => {
  const j = new Uint8Array(from.length * 8), w = new Float32Array(from.length * 8);
  from.forEach((i, n) => { for (let k = 0; k < 8; k++) { j[n * 8 + k] = J[i * 8 + k]; w[n * 8 + k] = W[i * 8 + k]; } });
  return [j, w];
};
const allOn = (bone, n) => { const J = new Uint8Array(n * 8), W = new Float32Array(n * 8);
    for (let i = 0; i < n; i++) { J[i * 8] = bone(i); W[i * 8] = 1; } return [J, W]; };

// ---- clothes ----
const nearest = new Map();
/** Only some pieces of an outfit: which faces, and which points of the body they hide. */
function chosen(kit, w, f, rest) {
  const name = pieceOf(w), t = kit.things[name], gone = [];
  for (let i = 0; i < t.gone.length; i += 2) for (let g = t.gone[i]; g <= t.gone[i + 1]; g++) gone.push(g);
  if (!w.pieces) return { gone };
  const [names, of] = t.pieces[w.uv ? 'place' : 'point'], want = new Set(w.pieces), keep = (face) => want.has(names[of[face]]);
  const mine = new Uint8Array(f.length / 3); for (const i of kit.layout(name, { keep }).from) mine[i] = 1;
  const key = JSON.stringify([name, w.pieces, w.uv]); let yes = nearest.get(key);
  if (!yes) { // a point of the body is hidden by the piece that lies nearest to it
    yes = gone.filter((g) => { let best = 9e9, is = 0;
          for (let i = 0; i < mine.length; i++) { const x = f[i * 3] - rest[g * 3], y = f[i * 3 + 1] - rest[g * 3 + 1],
            z = f[i * 3 + 2] - rest[g * 3 + 2], d = x * x + y * y + z * z; if (d < best) { best = d; is = mine[i]; } } return is; });
    nearest.set(key, yes);
  }
  if (w.lip === undefined) return { keep, gone: yes };
  // the leg shows again above the sock
  let top = -9e9; for (let i = 0; i < mine.length; i++) if (mine[i]) top = Math.max(top, f[i * 3 + 1] - w.lip * 0.1);
  return { keep, gone: yes.filter((g) => rest[g * 3 + 1] <= top) };
}

// ---- what life.js and the gear need to know of a body ----
const jointsOf = (kit, rest) => Object.fromEntries(kit.bones.filter(([b]) => b in B).map(([b]) => [b,
        kit.joint(rest, b).map((v) => v * 0.1)]));
/** The middle of both eyeballs and how big they are. */
function eyesOf(P) {
  const balls = [1, -1].map((side) => { const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let i = 0; i < P.length; i += 3) if (P[i] * side > 0) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]);
        hi[k] = Math.max(hi[k], P[i + k]); }
    const r = (hi[1] - lo[1]) / 2; return { at: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2] - r * 1.06], r }; });
  return { ball: balls.map((b) => b.at), round: balls[0].r };
}
/** How wide and deep the body is in its clothes, so hands land on it and not in it; and how low the shoes go. */
function girth(parts, joints) {
  const S = joints['upperarm01.L']; let side = 0, belly = -9, chest = -9, low = 9;
  for (const p of parts) { if (!p.trunk) continue;
    for (let i = 1; i < p.P.length; i += 3) if (p.P[i] < low) low = p.P[i];
    for (const i of p.trunk) { const x = Math.abs(p.P[i * 3]), y = S[1] - p.P[i * 3 + 1], z = p.P[i * 3 + 2];
      if (y > 0.38 && y < 0.62) side = Math.max(side, x);
      if (x < 0.09) { if (Math.abs(y - 0.31) < 0.06) belly = Math.max(belly, z); if (Math.abs(y - 0.13) < 0.06) chest = Math.max(chest, z);
        } } }
  return { side, belly: belly - S[2], chest: chest - S[2], low };
}
/** Points of the lids that could go through the eyeball: [point, x, y, z from its middle, how near they may come]. */
function lidsOf(P, lo, hi, { ball, round }) {
  const l = [];
  for (let i = lo; i < hi; i++) for (const c of ball) {
      const x = P[i * 3] - c[0], y = P[i * 3 + 1] - c[1], z = P[i * 3 + 2] - c[2], d = Math.hypot(x, y, z);
      if (d < round * 1.3 && z > 0.002) l.push(i, x, y, z, Math.min(d, round * 1.065)); }
  return Float32Array.from(l);
}
function factsOf(kit, rest, parts) {
  const eyes = eyesOf(parts.find((p) => p.name === 'eyes').P), joints = jointsOf(kit, rest), eye = joints['eye.L'];
  joints['eye.L'] = eyes.ball[0]; joints['eye.R'] = eyes.ball[1];
  const body = { joints, ...girth(parts, joints) };
  for (const p of parts) if (/skin|lashes/.test(p.name)) p.lids = lidsOf(p.P, p.lo, p.hi, eyes);
  return { body, eye, ...eyes, stand: outline(body), head: headOf(kit, rest, eye) };
}
/** The box around the top of the head: hair moves along with it while a slider moves. */
function headOf(kit, rest, eye) {
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9], up = eye[1] * 10 + 0.35;
  for (const i of kit.skin) if (rest[i * 3 + 1] >= up) for (let k = 0; k < 3; k++) { const v = rest[i * 3 + k] * 0.1;
      lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }
  lo[1] = eye[1]; return { lo, hi };
}

// ---- everything ----
const sparse = (d, n) => { let many = 0; const is = (i) => { const o = i * 6;
      return Math.abs(d[o]) + Math.abs(d[o + 1]) + Math.abs(d[o + 2]) > 2e-5 ||
      Math.abs(d[o + 3]) + Math.abs(d[o + 4]) + Math.abs(d[o + 5]) > 0.02; };
  for (let i = 0; i < n; i++) if (is(i)) many++;
  const at = new Uint32Array(many), v = new Float32Array(many * 6);
    for (let i = 0, k = 0; i < n; i++) if (is(i)) { at[k] = i; v.set(d.subarray(i * 6, i * 6 + 6), k++ * 6); } return [at, v]; };
const span = (faces, n) => { let lo = n, hi = 0;
    for (const [at] of faces) if (at.length) { lo = Math.min(lo, at[0]); hi = Math.max(hi, at[at.length - 1] + 1); }
    return { lo: Math.min(lo, hi), hi }; };
const kept = { light: null, hair: null, beard: null }; // the last answers, for when only something else changes

/** Is the light for this person known already? Then only hair or beard is new. */
export const lit = (r) => kept.light?.key === shapeKey(r) + meshKey(r);
export async function full(kit, r, { rays = 24 } = {}) {
  const took = {}, time = (k, f) => { const t = performance.now(), v = f(); took[k] = (took[k] ?? 0) + performance.now() - t; return v; };
  const wear = wearOf(r); await kit.wear(...wear.map(pieceOf));
  const real = time('shape', () => kit.shape(r)), toon = cartoonFace(kit, real), rest = toon(real.slice()), head = B.head, parts = [], rough = [], hide = new Uint8Array(kit.points);
  const moved = time('faces', () => SHAPES.map((s) => { const list = {};
    if (OWN[s]) for (const [n, w] of Object.entries(OWN[s])) for (const side of 'lr') list[n.replace('*', side)] = w;
    else for (const [e, w] of Object.entries(r.roots)) list[`expression/units/${e}/${s}`] = w;
    return toon(kit.push(real.slice(), list)); }));
  const clothes = time('clothes', () => wear.map((w, index) => {
          const name = pieceOf(w), f = kit.fit(name, rest).v, c = chosen(kit, w, f, rest); for (const g of c.gone) hide[g] = 1;
          return { name, f, index, keep: c.keep }; }));
  const palm = kit.joint(rest, 'finger3-1.L').map((v) => v * 0.1), neck = kit.joint(rest, 'eye.L')[1] * 0.1 - 0.14;
  const detail = { skin: (a) => a[1] > neck || Math.hypot(Math.abs(a[0]) - palm[0], a[1] - palm[1], a[2] - palm[2]) < 0.14 ? 0.008 : 0.022,
      cloth: () => 0.022 };
  const add = (name, mesh, v, { keep, gone, bones, faces, index } = {}) => {
    const layout = kit.layout(mesh, { keep, gone }), { P, N
      } = kit.place(layout, v), n = P.length / 3, [J, W] = bones ? bones(layout, P) : pick(hang(kit, mesh), layout.from);
    const fine = time('finer', () => detail[name] ? refine(P, N, layout.I, detail[name]) :
        { I: layout.I, first: n, between: new Uint32Array(0) });
    const p = { name, index, mesh, from: layout.from, fine, ...finer(fine, P, N), U: halfway(fine, layout.U, 2) };
      [p.J, p.W] = bonesBetween(fine, J, W);
    if (/skin|cloth/.test(name)) p.trunk = Uint32Array.from({ length: n }, (_, i) => i).filter((i) => TRUNK.has(J[i * 8]));
    if (faces) time('faces', () => { const many = p.P.length / 3;
          p.faces = faces.map((f) => { const q = kit.place(layout, f), d = new Float32Array(n * 6);
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { d[i * 6 + k] = q.P[i * 3 + k] - P[i * 3 + k];
          d[i * 6 + 3 + k] = q.N[i * 3 + k] - N[i * 3 + k]; }
      return sparse(halfway(fine, d, 6), many); }); Object.assign(p, span(p.faces, many)); });
    parts.push(p); rough.push({ name, P, N, I: layout.I, J, W }); return p; };
  const onHead = (l) => allOn(() => head, l.from.length),
    small = (name, mesh, bones, moves) => add(name, mesh, kit.fit(mesh, rest).v,
      { bones, faces: moves && moved.map((v) => kit.fit(mesh, v).v) });
  const skin = add('skin', 'body', rest, { gone: hide, faces: moved });
  small('eyes', 'high-poly', (l, P) => allOn((i) => P[i * 3] > 0 ? B['eye.L'] : B['eye.R'], l.from.length));
    const teeth = small('teeth', 'teeth_base', onHead, true); small('brows', r.brows, onHead, true);
    small('lashes', r.lashes, onHead, true);
  for (const { name, f, index, keep } of clothes) add('cloth', name, f, { keep, index });
  teeth.shift = lower(teeth); for (let i = 0; i < teeth.shift.length; i++) teeth.P[i * 3 + 1] -= teeth.shift[i];
  const facts = factsOf(kit, rest, parts), { body, eye } = facts;

  // how open to the light: with the arms hanging, and with the arms away from the body
  const light = time('light', () => { const key = shapeKey(r) + meshKey(r), l = kept.light;
        return l?.key === key && l.rays >= rays ? l.of : (kept.light = { key, rays, of: lightOf(rough, body, rays) }).of; });
  parts.forEach((p, i) => { p.X = halfway(p.fine,
          p.name === 'teeth' ? teethLight(rough[i].P) : p.name === 'skin' ? mouthDark(light[i], rough[i].P, teeth.P) : light[i], 4); });

  // the hem of a jacket or a shirt hangs loose. Not when its legs are in the same piece
  for (const p of parts) if (p.name === 'cloth') {
    let low = 9; for (let i = 1; i < p.P.length; i += 3) low = Math.min(low, p.P[i]);
    const hip = body.joints.root[1]; p.hem = low < hip + 0.03 && low > hip - 0.45; if (!p.hem) continue;
    for (let i = 0; i < p.P.length / 3; i++) { const t = Math.max(0, Math.min(1, (hip + 0.14 - p.P[i * 3 + 1]) / (hip + 0.14 - low)));
        p.X[i * 4 + 2] = t * t * (3 - 2 * t); }
  }

  // hair, and what it lies on
  const whole = kit.layout('body'), bare = kit.place(whole, rest), skinHit = tree([{ v: bare.P, tris: whole.I }]),
    all = tree([{ v: bare.P, tris: whole.I }, ...rough.filter((p) => p.name === 'cloth').map((p) => ({ v: p.P, tris: p.I }))]);
  const { lo, hi } = facts.head, skull = time('skull', () => skullOf(skinHit, [0, eye[1] + 0.01, (lo[2] + hi[2]) / 2]));
  const chin = eye[1] - 0.13,
    hairs = time('hair', () => { const key = shapeKey(r) + meshKey(r) + r.hair; if (kept.hair?.key === key) return kept.hair.of;
    const lying = tree(inHair(body, rough.filter((p) => /skin|cloth/.test(p.name)).map(standing(body))).map((p) => ({ v: p.P, tris: p.I }))),
      h = STYLES[r.hair] ? clay(grow(skull, STYLES[r.hair], bodyOf(lying, skull.c)), skull) : null;
      if (h) { const n = h.P.length / 3; h.J = new Uint8Array(n * 8); h.W = new Float32Array(n * 8);
      // what lies on the shoulders stays there
      for (let i = 0; i < n; i++) { const t = Math.min(1, Math.max(0, (chin - h.P[i * 3 + 1]) / 0.13)), w = t * t * (3 - 2 * t) * 0.9;
          h.J[i * 8] = head; h.J[i * 8 + 1] = BONES.length; h.W[i * 8] = 1 - w; h.W[i * 8 + 1] = w; } }
    kept.hair = { key, of: h }; return h; });
  if (hairs) parts.push({ name: 'hair', ...hairs, fine: { I: hairs.I } });
  const own = r.beard?.style ? time('beard', () => beardOn(skin, r.beard)) : null; if (own) parts.push(own);
  facts.skull = skull.c; facts.hairy = !!r.hair; facts.line = Float32Array.from({ length: 37 }, (_, i) => skull.line(i * 5));
  Object.assign(body, time('measure', () => measure(body.joints, skull, skinHit, all)));
  body.cloth = time('sew', () => {
    const [J, W] = pick(hang(kit, 'body'), whole.from);
    return measureCloth(body.joints, { P: bare.P, N: bare.N, I: whole.I, J, W }, skinHit, all, BONES);
  });
  return { ...facts, parts, took };
}

/** The upper teeth come 3 mm lower, so you see them in a smile. What goes down with the jaw stays. */
function lower(p) {
  const o = new Float32Array(p.P.length / 3), [at, d] = p.faces[SHAPES.indexOf('mouth-open')];
    at.forEach((i, k) => { o[i] = Math.max(0, -d[k * 6 + 1]); });
  const most = o.reduce((a, b) => Math.max(a, b), 1e-9); return o.map((v) => 0.003 * Math.max(0, 1 - 2.5 * v / most));
}
/** Puts a part where it is when they just stand there. */
function standing(body) {
  const M = matrices(body, at(null, 0, { body }));
  return ({ P, N, J, W, I }) => { const p = new Float32Array(P.length), q = new Float32Array(P.length);
    for (let i = 0; i < P.length; i += 3) for (let k = 0, o = i / 3 * 8; k < 8 && W[o + k];
        k++) for (let a = 0, m = J[o + k] * 12, w = W[o + k]; a < 3; a++, m += 4) {
        p[i + a] += w * (M[m] * P[i] + M[m + 1] * P[i + 1] + M[m + 2] * P[i + 2] + M[m + 3]);
        q[i + a] += w * (M[m] * N[i] + M[m + 1] * N[i + 1] + M[m + 2] * N[i + 2]); }
    for (let i = 0; i < q.length; i += 3) { const l = Math.hypot(q[i], q[i + 1], q[i + 2]) || 1;
        for (let k = 0; k < 3; k++) q[i + k] /= l; }
    return { P: p, N: q, I }; };
}
function lightOf(rough, body, rays) {
  const stand = standing(body), shoulder = body.joints['upperarm01.L'][1], hip = body.joints['upperleg01.L'][1];
  const look = (parts, only) => { const solid = tree(parts.filter((p) => /skin|eyes|cloth/.test(p.name)).map((p) => ({ v: p.P, tris: p.I
            })));
    return parts.map((p) => !/skin|eyes|cloth/.test(p.name) ? null :
        openness(solid, p.P, p.N, { rays, far: p.name === 'eyes' ? 0.05 : 0.16, off: p.name === 'eyes' ? 0.0004 : 0.0012, only: only?.(p)
          })); };
  // the arms only shade what is near them
  const down = look(rough.map((p) => ({ ...p, ...stand(p) }))),
    far = (p) => Uint8Array.from({ length: p.P.length / 3
      }, (_, i) => p.P[i * 3 + 1] < shoulder + 0.06 && p.P[i * 3 + 1] > hip - 0.25 ? 1 : 0), wide = look(rough, far);
  return rough.map((p, k) => { const n = p.P.length / 3, X = new Float32Array(n * 4), near = far(p);
        for (let i = 0; i < n; i++) { const d = down[k]?.[i] ?? 1; X[i * 4] = d; X[i * 4 + 1] = wide[k] && near[i] ? wide[k][i] : d;
          X[i * 4 + 3] = 1; } return X; });
}
/** Teeth get darker further back, as in an open mouth. */
function teethLight(P) { const n = P.length / 3, X = new Float32Array(n * 4); let front = -9;
    for (let i = 2; i < P.length; i += 3) front = Math.max(front, P[i]);
  for (let i = 0; i < n; i++) { X[i * 4] = X[i * 4 + 1] = 0.2 + 0.75 * Math.max(0, 1 - (front - P[i * 3 + 2]) / 0.03) ** 1.3;
      X[i * 4 + 3] = 1; } return X; }
/** The inside of the mouth is dark. */
function mouthDark(light, P, T) { const X = light.slice(), lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let i = 0; i < T.length; i++) { lo[i % 3] = Math.min(lo[i % 3], T[i]); hi[i % 3] = Math.max(hi[i % 3], T[i]); }
  lo[0] -= 0.006; lo[1] -= 0.006; lo[2] -= 0.03; hi[0] += 0.006; hi[1] += 0.006; hi[2] -= 0.006;
  for (let i = 0; i < P.length / 3; i++) if (X[i * 4] < 0.35 && [0, 1, 2].every((a) => P[i * 3 + a] > lo[a] && P[i * 3 + a] < hi[a])) {
      X[i * 4] *= 0.12; X[i * 4 + 1] *= 0.12; } return X; }

/** A beard: every hair hangs on the spot of skin it grows from, so it goes along with the jaw. */
function beardOn(skin, b) {
  const h = beardShell({ ...skin, I: skin.fine.I }, b); if (!h || !h.on.length) return null;
  const { I, ...p } = h, n = p.on.length, on = Uint32Array.from({ length: n * 3 }, (_, i) => p.on[Math.floor(i / 3)]),
    share = Float32Array.from({ length: n * 3 }, (_, i) => i % 3 ? 0 : 1), J = new Uint8Array(n * 8), W = new Float32Array(n * 8),
    dense = new Float32Array(skin.P.length * 2), off = p.P.map((v, i) => v - skin.P[on[i] * 3 + i % 3]);
  for (let i = 0; i < n * 8; i++) { const from = p.on[i >> 3] * 8 + (i & 7); J[i] = skin.J[from]; W[i] = skin.W[from]; }
  const X = Float32Array.from({ length: n * 4 }, (_, i) => i % 4 ? 1 : 0.8), T = Float32Array.from(p.P, (_, i) => i % 3 === 1 ? -1 : 0);
  const faces = skin.faces.map(([at, d]) => { dense.fill(0); at.forEach((i, k) => dense.set(d.subarray(k * 6, k * 6 + 3), i * 6));
        const o = new Float32Array(n * 6);
    for (let i = 0; i < n * 3; i++) for (let a = 0, w = share[i], s = on[i] * 6, t = Math.floor(i / 3) * 6; a < 3;
        a++) o[t + a] += dense[s + a] * w; return sparse(o, n); });
  return { name: 'hair', still: true, ...p, X, T, fine: { I }, J, W, on, share, off, faces, ...span(faces, n) };
}

/** Only the places and normals, for a person whose meshes are there already. Changes `old` and says which parts moved. */
export function quick(kit, r, old) {
  const real = kit.shape(r), rest = cartoonFace(kit, real)(real.slice()), wear = wearOf(r), moved = [];
  for (const p of old.parts) { if (!p.mesh) continue;
    const v = p.mesh === 'body' ? rest : kit.fit(p.mesh, rest).v, { P, N } = kit.place({ name: p.mesh, from: p.from }, v);
    Object.assign(p, finer(p.fine, P, N)); if (p.shift) for (let i = 0; i < p.shift.length; i++) p.P[i * 3 + 1] -= p.shift[i];
      moved.push(p); }
  const facts = factsOf(kit, rest, old.parts), skin = old.parts.find((p) => p.name === 'skin'), own = old.parts.find((p) => p.off);
    void wear;
  if (own) { const { on, share, off } = own; own.P = Float32Array.from(off);
      for (let i = 0; i < on.length; i++) for (let a = 0; a < 3; a++) own.P[Math.floor(i / 3) * 3 + a] += skin.P[on[i] * 3 + a] * share[i];
      moved.push(own); }
  const was = old.grown ??= { head: old.head, skull: old.skull, body: old.body
    }, k = [0, 1, 2].map((a) => (facts.head.hi[a] - facts.head.lo[a]) / (was.head.hi[a] - was.head.lo[a]));
  const stretch = { scale: k, move: k.map((s, a) => facts.head.lo[a] - was.head.lo[a] * s) };
  Object.assign(old, facts, { stretch, skull: was.skull.map((v, a) => v * k[a] + stretch.move[a]), body: { ...was.body, ...facts.body } });
  return moved;
}
