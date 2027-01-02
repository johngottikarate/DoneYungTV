// The cartoon head of the avatars, and the face that's drawn on it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanAvatar, HAIR, MOUTHS, personOf } from '../public/avatar-choices.js';
import { STARTS } from '../public/avatar-starts.js';
import { beardAt, beardShell, BEARDS } from '../public/avatar/beard.js';
import { hairOn, scalpOf } from '../public/avatar/barber.js';
import { CUTS } from '../public/avatar/cuts.js';
import { egg, nostrilsOf } from '../public/avatar/egg.js';
import { FACE, feature, now } from '../public/avatar/face-draw.js';
import { MOUTHS as DRAWN } from '../public/avatar/mouth-draw.js';
import { skullOf } from '../public/avatar/hair.js';
import { BONES, SHAPES } from '../public/avatar/life.js';
import { tree } from '../public/avatar/rays.js';

const neck = { round: 0.05, low: [0, 1.4, 0], high: [0, 1.52, 0] };
const headOf = (drawn) => egg(drawn, { eye: 1.6, back: 0, neck });
const SLIDERS = ['headTall', 'headWide', 'jaw', 'chinWide', 'noseLong', 'noseWide', 'noseOut', 'earSize', 'earOut', 'cheeks'];

test('head: every person gets one without holes, with the eyes between the chin and the top', () => {
  for (const { id, avatar } of STARTS) {
    const head = headOf(personOf(cleanAvatar(avatar)).drawn);
    assert.ok([...head.P, ...head.N, ...head.U].every(Number.isFinite), id);
    assert.ok(Math.max(...head.I) < head.P.length / 3, id);
    assert.ok(head.chin < head.eyes[0][1] && head.eyes[0][1] < head.top, id);
    assert.ok(head.eyes[0][0] > 0.02 && head.eyes[1][0] < -0.02, id);
  }
});
test('head: every slider does something, and keeps the same points, so it can move while you drag it', () => {
  const plain = headOf({});
  for (const key of SLIDERS) for (const much of [-1, 1]) {
    const moved = headOf({ [key]: much });
    assert.equal(moved.P.length, plain.P.length, key);
    assert.ok(moved.P.every(Number.isFinite), key);
    assert.ok(moved.P.some((v, i) => Math.abs(v - plain.P[i]) > 0.0005), key);
  }
});
test('face: the drawing gets every size it asks for, and a wink closes one eye', () => {
  const pose = { faces: SHAPES.map(() => 0), turns: BONES.flatMap(() => [0, 0, 0, 1]) };
  const given = { ...feature({ brows: '3', lashes: '2' }), ...now(pose) };
  for (const [name, values] of Object.entries(given)) {
    assert.ok(values.every(Number.isFinite), name);
    assert.match(FACE, new RegExp(`uniform vec${values.length}[^;]*\\b${name}\\b`), name);
  }
  pose.faces[SHAPES.indexOf('eye-left-closure')] = 1;
  assert.deepEqual(now(pose).shut, [1, 0]);
});
test('face: every mouth you can pick is drawn, and each is different', () => {
  assert.deepEqual(Object.keys(MOUTHS), Object.keys(DRAWN));
  const seen = new Set();
  for (const mouth of Object.keys(MOUTHS)) {
    const { drawn } = personOf(cleanAvatar({ mouth }));
    assert.equal(drawn.mouth, mouth);
    const { mouthAt, lipAt, mouthKind, mouthTeeth, tongueOut } = feature(drawn);
    const sizes = [mouthAt, lipAt, mouthKind, mouthTeeth, tongueOut].flat();
    assert.ok(sizes.every(Number.isFinite), mouth);
    seen.add(JSON.stringify(sizes));
  }
  assert.equal(seen.size, Object.keys(MOUTHS).length);
  assert.equal(cleanAvatar({ mouth: 'constructor' }).mouth, 'plain');
});
test('face: the nostrils stay under the nose with every slider, and the mouth stays under them', () => {
  for (const noseLong of [-1, 0, 1]) for (const noseWide of [-1, 0, 1]) for (const noseTipUp of [-1, 0, 1]) {
    const drawn = { noseLong, noseWide, noseTipUp };
    const at = JSON.stringify(drawn);
    const [across, down] = nostrilsOf(drawn);
    const [nose, without] = [headOf(drawn), headOf({ ...drawn, noseOut: -2.6 })]; // that far back there is hardly a nose
    const out = (x, v) => {
      let [best, far] = [0, Infinity];
      for (let i = 0; i < nose.U.length / 2; i++) {
        const off = Math.hypot(nose.U[i * 2] - v, nose.U[i * 2 + 1] - 0.5168 - x);
        if (off < far) [best, far] = [nose.P[i * 3 + 2] - without.P[i * 3 + 2], off];
      }
      return best;
    };
    assert.ok(out(across, down) > 0.003, `${at}: not on the nose`);
    assert.ok(out(across, down) < out(0, down - 0.016), `${at}: not under the tip`);
    assert.ok(out(across, down + 0.02) < 0.002, `${at}: the nose goes on below`);
    assert.ok(feature({ ...drawn, mouthHigh: 1 }).mouthAt[0] >= down + 0.02, at);
  }
});

test('beard: where it ends, and under the chin, it touches the skin', () => {
  const { P } = headOf({});
  const skin = headOf({});
  const under = Math.max(...skin.U.filter((_, i) => i % 2 === 0));
  for (const [style, { at }] of Object.entries(BEARDS)) for (const length of [0.5, 1, 1.5]) {
    const beard = beardShell(skin, { style, length });
    assert.ok(beard.N.every(Number.isFinite), style);
    let ends = 0;
    beard.on.forEach((from, i) => {
      const [v, u] = [skin.U[from * 2], skin.U[from * 2 + 1]];
      const grows = Math.max(...beardAt(u, v).map((b, k) => b * at[k]));
      if (grows >= 0.42 && v < under - 1e-6) return;
      ends++;
      const off = Math.hypot(...[0, 1, 2].map((k) => beard.P[i * 3 + k] - P[from * 3 + k]));
      assert.ok(off < 0.0015, `${style} is ${(off * 1000).toFixed(1)} mm off the skin`);
    });
    assert.ok(ends > 20, style);
  }
});

// ---- hair ----
const head = (() => {
  const made = headOf({});
  const c = [0, 1.61, (made.lo[2] + made.hi[2]) / 2];
  return { made, c };
})();
const tris = (I) => ({ v: head.made.P, tris: I });
const ears = head.made.I.filter((_, i) => head.made.I[i - i % 3] < head.made.earsFrom);
const cutOnce = new Map(); // making one takes a while
const hairOf = (id) => cutOnce.get(id) ?? cutOnce.set(id, hairOn(id, skulls, head.made.ear, null)).get(id);
const skulls = [() => skullOf(tree([tris(ears)]), head.c), () => skullOf(tree([tris(head.made.I)]), head.c)];

test('hair: every one you can pick is there, and has no broken places', () => {
  const ids = Object.keys(HAIR).filter((id) => id !== 'none');
  for (const id of ids) {
    const hair = hairOf(id);
    assert.ok(hair.I.length > 300, id);
    const points = hair.P.length / 3;
    assert.ok(hair.I.every((i) => i < points) && hair.X.length === points * 4 && hair.U.length === points * 2, id);
    for (const key of ['P', 'N', 'X', 'U']) assert.ok(hair[key].every(Number.isFinite), `${id} ${key}`);
    assert.ok(Number.isFinite(scalpOf(id).line(90)), id);
  }
  for (const id of Object.keys(CUTS)) assert.ok(ids.includes(id), `${id} has no name`);
});
test('hair: short hair never goes over an ear', () => {
  const { ear } = head.made;
  for (const id of ['buzz', 'crew', 'fade', 'swept', 'sidepart', 'quiff', 'flattop', 'skater', 'moptop', 'curtains', 'afro', 'mullet', 'bun', 'curls']) {
    const { P, I } = hairOf(id);
    const over = I.filter((i) => Math.hypot((P[i * 3 + 1] - ear.y) / ear.tall, (P[i * 3 + 2] - ear.z) / ear.wide) < 0.8
      && Math.abs(P[i * 3]) > 0.078);
    assert.equal(over.length, 0, id);
  }
});
