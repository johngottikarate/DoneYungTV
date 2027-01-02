// Makes the parts of a person from the kit: skin and clothes at rest, with the bones every point hangs on, and our own head (egg.js)
// with hair and a beard. full() makes everything and runs in a Worker. quick() only moves what is there already, fast enough for
// every step of a slider.
import { BONES, follows, at, matrices } from './life.js';
import { refine, finer, halfway, bonesBetween } from './fine.js';
import { tree, openness } from './rays.js';
import { skullOf, bodyOf } from './hair.js';
import { hairOn, scalpOf } from './barber.js';
import { beardShell } from './beard.js';
import { egg, neckInto, neckOf } from './egg.js';
import { inHair } from './toon.js';
import { measure } from './measure.js';
import { outline } from './toon.js';
import { measureCloth } from './gear/gear-measure.js';
import { dressed } from './tuck.js';

const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const TRUNK = new Set(['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'pelvis.L', 'pelvis.R', 'upperleg01.L',
      'upperleg01.R', 'upperleg02.L', 'upperleg02.R'].map((n) => B[n]));
/** The name of a piece of clothing in the kit. */
export const pieceOf = (item) => item.file.split('/').pop().replace('.mhclo', '');
const wearOf = (r) => r.wear ?? [];
const piecesOf = (w) => [pieceOf(w), w.pieces, w.uv, w.lip];
/** Two people with the same answer have the same meshes: only the shape differs. */
export const meshKey = (r) => JSON.stringify([wearOf(r).map(piecesOf)]);
export const hairKey = (r) => JSON.stringify([r.hair, r.beard?.style, r.beard?.length]);
export const shapeKey = (r) => JSON.stringify([r.male, r.old ?? 0, r.roots, r.muscle, r.weight, r.height, r.ideal, r.face, r.drawn]);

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
const nearest = new Map(), used = new Map();
/** Which points of an outfit belong to the pieces that are worn. */
export function pointsOf(kit, w) {
  const key = JSON.stringify([pieceOf(w), w.pieces, w.uv]);
  if (!used.has(key)) used.set(key, [...new Set(facesOf(kit, w).from)]);
  return used.get(key);
}
/** The faces of a piece that are really worn. */
export function facesOf(kit, w) {
  const name = pieceOf(w), [names, of] = kit.things[name].pieces[w.uv ? 'place' : 'point'], want = new Set(w.pieces);
  return kit.layout(name, { keep: (face) => !w.pieces || want.has(names[of[face]]) });
}
/** Every piece on the body, and no hole between a short top and the trousers (tuck.js). */
export const worns = (kit, wear, body) => dressed(wear, wear.map((w) => kit.fit(pieceOf(w), body).v), (w) => pointsOf(kit, w));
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
/** The body at rest, with our own head on it (egg.js): `gone` says which points of the body are not there anymore. */
function person(kit, r) {
  const rest = kit.shape(r), eye = kit.joint(rest, 'eye.L')[1] * 0.1;
  let front = -9, behind = 9;
  for (const i of kit.skin) if (rest[i * 3 + 1] >= eye * 10 + 0.35) {
    front = Math.max(front, rest[i * 3 + 2] * 0.1); behind = Math.min(behind, rest[i * 3 + 2] * 0.1);
  }
  // the chin first: the neck goes by it
  const neck = neckOf(kit, rest, eye - 0.103), head = egg(r.drawn ?? {}, { eye, back: (front + behind) / 2 + 0.004, neck });
  return { rest, head, ...neckInto(kit, rest, neck, head.chin) };
}
function factsOf(kit, rest, parts, head) {
  const joints = jointsOf(kit, rest); [joints['eye.L'], joints['eye.R']] = head.eyes;
  const body = { joints, ...girth(parts, joints) };
  return { body, eye: head.eyes[0], stand: outline(body), head: { lo: head.lo, hi: head.hi } }; // hair goes along with that box
}

// ---- everything ----
const kept = { light: null, hair: null, beard: null }; // the last answers, for when only something else changes

/** Is the light for this person known already? Then only hair or beard is new. */
export const lit = (r) => kept.light?.key === shapeKey(r) + meshKey(r);
export async function full(kit, r, { rays = 24 } = {}) {
  const took = {}, time = (k, f) => { const t = performance.now(), v = f(); took[k] = (took[k] ?? 0) + performance.now() - t; return v; };
  const wear = wearOf(r); await kit.wear(...wear.map(pieceOf));
  const { rest, worn, head: own, gone: under } = time('shape', () => person(kit, r)), head = B.head, parts = [], rough = [],
    hide = new Uint8Array(under);
  const clothes = time('clothes', () => worns(kit, wear, worn).map((f, index) => {
          const w = wear[index], name = pieceOf(w), c = chosen(kit, w, f, rest); for (const g of c.gone) hide[g] = 1;
          return { name, f, index, keep: c.keep }; }));
  const palm = kit.joint(rest, 'finger3-1.L').map((v) => v * 0.1);
  const detail = { skin: (a) => Math.hypot(Math.abs(a[0]) - palm[0], a[1] - palm[1], a[2] - palm[2]) < 0.14 ? 0.008 : 0.022,
    cloth: () => 0.022 };
  const add = (name, mesh, v, { keep, gone, index } = {}) => {
    const layout = kit.layout(mesh, { keep, gone }), { P, N } = kit.place(layout, v), n = P.length / 3,
      [J, W] = pick(hang(kit, mesh), layout.from), fine = time('finer', () => refine(P, N, layout.I, detail[name]));
    const p = { name, index, mesh, from: layout.from, fine, ...finer(fine, P, N), U: halfway(fine, layout.U, 2) };
    [p.J, p.W] = bonesBetween(fine, J, W);
    p.trunk = Uint32Array.from({ length: n }, (_, i) => i).filter((i) => TRUNK.has(J[i * 8]));
    parts.push(p); rough.push({ name, P, N, I: layout.I, J, W }); return p; };
  add('skin', 'body', rest, { gone: hide });
  for (const { name, f, index, keep } of clothes) add('cloth', name, f, { keep, index });
  const [J1, W1] = allOn((i) => i < own.neckFrom ? head : B[`neck0${1 + Math.floor((i - own.neckFrom) / 84)}`],
    own.P.length / 3), { P: HP, N: HN, U: HU, I: HI } = own;
  const top = { name: 'head', P: HP, N: HN, U: HU, fine: { I: HI, first: HP.length / 3, between: new Uint32Array(0) }, J: J1, W: W1 };
  parts.push(top); rough.push({ name: 'head', P: HP, N: HN, I: HI, J: J1, W: W1 });
  const facts = factsOf(kit, rest, parts, own), { body, eye } = facts;

  // how open to the light: with the arms hanging, and with the arms away from the body
  const light = time('light', () => { const key = shapeKey(r) + meshKey(r), l = kept.light;
        return l?.key === key && l.rays >= rays ? l.of : (kept.light = { key, rays, of: lightOf(rough, body, rays) }).of; });
  parts.forEach((p, i) => { p.X = halfway(p.fine, light[i], 4); });

  // the hem of a jacket or a shirt hangs loose. Not when its legs are in the same piece
  for (const p of parts) if (p.name === 'cloth') {
    let low = 9; for (let i = 1; i < p.P.length; i += 3) low = Math.min(low, p.P[i]);
    const hip = body.joints.root[1]; p.hem = low < hip + 0.03 && low > hip - 0.45; if (!p.hem) continue;
    for (let i = 0; i < p.P.length / 3; i++) { const t = Math.max(0, Math.min(1, (hip + 0.14 - p.P[i * 3 + 1]) / (hip + 0.14 - low)));
        p.X[i * 4 + 2] = t * t * (3 - 2 * t); }
  }

  // hair, and what it lies on
  const whole = kit.layout('body', { gone: under }), bare = kit.place(whole, rest), egged = { v: own.P, tris: own.I },
    bald = { v: own.P, tris: own.I.filter((_, i) => own.I[i - i % 3] < own.earsFrom) }, // without ears and neck
    skinHit = tree([{ v: bare.P, tris: whole.I }, egged]),
    all = tree([{ v: bare.P, tris: whole.I }, egged, ...rough.filter((p) => p.name === 'cloth').map((p) => ({ v: p.P, tris: p.I }))]);
  const { lo, hi } = facts.head, skull = time('skull', () => skullOf(tree([bald]), [0, eye[1] + 0.01, (lo[2] + hi[2]) / 2]));
  const chin = own.chin - 0.015,
    hairs = time('hair', () => { const key = shapeKey(r) + meshKey(r) + r.hair; if (kept.hair?.key === key) return kept.hair.of;
    const lying = tree(inHair(body, rough.filter((p) => p.name !== 'head').map(standing(body))).map((p) => ({ v: p.P, tris: p.I }))),
      h = r.hair ? hairOn(r.hair, [() => skull, () => skullOf(tree([egged]), skull.c)], own.ear, bodyOf(lying, skull.c)) : null;
      if (h) { const n = h.P.length / 3; h.J = new Uint8Array(n * 8); h.W = new Float32Array(n * 8);
      // what lies on the shoulders stays there
      for (let i = 0; i < n; i++) { const t = Math.min(1, Math.max(0, (chin - h.P[i * 3 + 1]) / 0.13)), w = t * t * (3 - 2 * t) * 0.9;
          h.J[i * 8] = head; h.J[i * 8 + 1] = BONES.length; h.W[i * 8] = 1 - w; h.W[i * 8 + 1] = w; } }
    kept.hair = { key, of: h }; return h; });
  if (hairs) parts.push({ name: 'hair', ...hairs, fine: { I: hairs.I } });
  const shell = r.beard?.style ? time('beard', () => beardOn(top, r.beard)) : null; if (shell) parts.push(shell);
  const scalp = scalpOf(r.hair);
  facts.skull = skull.c; facts.hairy = [scalp.much, scalp.fade];
  facts.line = Float32Array.from({ length: 37 }, (_, i) => scalp.line(i * 5, 1));
  Object.assign(body, time('measure', () => measure(body.joints, skull, skinHit, all)));
  body.cloth = time('sew', () => {
    const [J, W] = pick(hang(kit, 'body'), whole.from);
    return measureCloth(body.joints, { P: bare.P, N: bare.N, I: whole.I, J, W }, skinHit, all, BONES);
  });
  // how high the hair comes, for the camera
  facts.crown = (hairs ? hairs.P.reduce((most, v, i) => i % 3 === 1 ? Math.max(most, v) : most, own.top) : own.top) - eye[1];
  return { ...facts, parts, took };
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
  const look = (parts, only) => { const solid = tree(parts.filter((p) => /skin|head|cloth/.test(p.name)).map((p) => ({ v: p.P, tris: p.I
            })));
    return parts.map((p) => !/skin|head|cloth/.test(p.name) ? null :
        openness(solid, p.P, p.N, { rays, far: 0.16, off: 0.0012, only: only?.(p)
          })); };
  // the arms only shade what is near them
  const down = look(rough.map((p) => ({ ...p, ...stand(p) }))),
    far = (p) => Uint8Array.from({ length: p.P.length / 3
      }, (_, i) => p.P[i * 3 + 1] < shoulder + 0.06 && p.P[i * 3 + 1] > hip - 0.25 ? 1 : 0), wide = look(rough, far);
  return rough.map((p, k) => { const n = p.P.length / 3, X = new Float32Array(n * 4), near = far(p);
        for (let i = 0; i < n; i++) { const d = down[k]?.[i] ?? 1; X[i * 4] = d; X[i * 4 + 1] = wide[k] && near[i] ? wide[k][i] : d;
          X[i * 4 + 3] = 1; } return X; });
}
/** A beard: every hair hangs on the spot of skin it grows from, so it goes along with the jaw. */
function beardOn(skin, b) {
  const h = beardShell({ ...skin, I: skin.fine.I }, b); if (!h || !h.on.length) return null;
  const { I, ...p } = h, n = p.on.length, on = Uint32Array.from({ length: n * 3 }, (_, i) => p.on[Math.floor(i / 3)]),
    J = new Uint8Array(n * 8), W = new Float32Array(n * 8),
    off = p.P.map((v, i) => v - skin.P[on[i] * 3 + i % 3]);
  for (let i = 0; i < n * 8; i++) { const from = p.on[i >> 3] * 8 + (i & 7); J[i] = skin.J[from]; W[i] = skin.W[from]; }
  const X = Float32Array.from({ length: n * 4 }, (_, i) => i % 4 ? 1 : 0.8), T = Float32Array.from(p.P, (_, i) => i % 3 === 1 ? -1 : 0);
  return { name: 'hair', still: true, ...p, X, T, fine: { I }, J, W, roots: on, off };
}

/** The skin of somebody in meters, for what they wear (grow.js). */
const skinOf = (kit, v) => { const P = new Float32Array(kit.skin.length * 3);
  kit.skin.forEach((i, n) => { for (let a = 0; a < 3; a++) P[n * 3 + a] = v[i * 3 + a] * 0.1; }); return P; };
/**
 * Only the places and normals, for a person whose meshes are there already. Changes `old` and says which parts moved. `old.grown` is how
 * they were when everything was made, and every part keeps that in `first`.
 */
export function quick(kit, r, old) {
  const { rest, worn, head } = person(kit, r), moved = [], on = worns(kit, wearOf(r), worn);
  const was = old.grown ??= { head: old.head, skull: old.skull, body: old.body, skin: skinOf(kit, person(kit, old.of ?? r).worn) };
  for (const p of old.parts) p.first ??= { P: p.P, N: p.N };
  for (const p of old.parts) {
    if (p.name === 'head') { p.P = head.P; p.N = head.N; moved.push(p); }
    if (!p.mesh) continue;
    const v = p.mesh === 'body' ? rest : on[p.index], { P, N } = kit.place({ name: p.mesh, from: p.from }, v);
    Object.assign(p, finer(p.fine, P, N)); moved.push(p);
  }
  const facts = factsOf(kit, rest, old.parts, head), skin = old.parts.find((p) => p.name === 'head'), own = old.parts.find((p) => p.off);
  if (own) { own.P = own.off.map((v, i) => v + skin.P[own.roots[i] * 3 + i % 3]); moved.push(own); } // the beard goes along with the skin
  const k = [0, 1, 2].map((a) => (facts.head.hi[a] - facts.head.lo[a]) / (was.head.hi[a] - was.head.lo[a]));
  const stretch = { scale: k, move: k.map((s, a) => facts.head.lo[a] - was.head.lo[a] * s) };
  Object.assign(old, facts, { stretch, skin: skinOf(kit, worn),
    skull: was.skull.map((v, a) => v * k[a] + stretch.move[a]), body: { ...was.body, ...facts.body } });
  return moved;
}
