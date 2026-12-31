import test from 'node:test';
import assert from 'node:assert/strict';
import { bounce, seen } from '../public/saver.js';

test('the logo bounces off both walls, touches them, and never leaves the screen', () => {
  let at = 300, speed = 1;
  const touched = new Set();
  for (let i = 0; i < 5000; i++) {
    [at, speed] = bounce(at, speed, 2.7, 800);
    assert.ok(at >= 0 && at <= 800);
    if (at === 0 || at === 800) touched.add(at);
    if (at === 0) assert.equal(speed, 1);
    if (at === 800) assert.equal(speed, -1);
  }
  assert.deepEqual([...touched].sort(), [0, 800]);
});

test('a window that got smaller puts the logo back on the screen', () => {
  assert.deepEqual(bounce(700, 1, 1, 400), [400, -1]);
  assert.deepEqual(bounce(10, 1, 1, -5), [0, -1]); // smaller than the logo itself
});

test('the dark outline around the logo is not where it bounces', () => {
  const width = 6, height = 5, data = new Uint8ClampedArray(width * height * 4);
  const put = (x, y, ...rgba) => data.set(rgba, (y * width + x) * 4);
  put(0, 0, 11, 12, 10, 255); // outline
  put(2, 1, 220, 230, 240, 255);
  put(4, 3, 196, 117, 18, 255);
  put(5, 4, 255, 255, 255, 20); // hardly there
  assert.deepEqual(seen({ data, width, height }), [2, 1, 3, 3]);
  assert.deepEqual(seen({ data: new Uint8ClampedArray(16), width: 2, height: 2 }), [0, 0, 2, 2]);
});
