// The cartoon head of the avatars, and the face that's drawn on it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanAvatar, personOf } from '../public/avatar-choices.js';
import { STARTS } from '../public/avatar-starts.js';
import { egg } from '../public/avatar/egg.js';
import { FACE, feature, now } from '../public/avatar/face-draw.js';
import { BONES, SHAPES } from '../public/avatar/life.js';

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
