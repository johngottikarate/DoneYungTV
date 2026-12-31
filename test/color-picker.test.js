import test from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, COLUMNS } from '../public/colors.js';

globalThis.localStorage = { getItem: () => null }; // nothing saved yet
const { nextSpot } = await import('../public/color-picker.js');

const all = COLORS.length;
const walk = (from, keys, count) => keys.reduce((at, key) => nextSpot(at, key, count), from);

test('colors: the arrows go through the rows and on to the sliders', () => {
  assert.equal(walk(0, ['right', 'down'], all), COLUMNS + 1);
  assert.equal(walk(0, ['left', 'up'], all), 0, 'it stops at the first one');
  assert.equal(nextSpot(all - 1, 'right', all), all - 1, 'and at the last one');
  assert.equal(nextSpot(all - 1, 'down', all), all, 'the first slider');
  assert.equal(walk(all, ['down', 'down', 'down'], all), all + 2, 'the last slider');
  assert.equal(nextSpot(all, 'up', all), all - COLUMNS, 'back to the last row');
});

test('colors: Chrome is a row of its own between the colors and the sliders', () => {
  const count = all + 1;
  assert.equal(nextSpot(all - 3, 'down', count), all);
  assert.equal(nextSpot(all, 'down', count), count);
  assert.equal(nextSpot(count, 'up', count), all);
  assert.equal(nextSpot(all, 'up', count), all - COLUMNS);
});
