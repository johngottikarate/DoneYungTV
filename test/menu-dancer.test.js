// Who dances on the ball of the main menu: the green screen behind them, the beat, their place, and where the picture is.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { dancer } from '../lib/dancer.js';
import { edgeOf, spotAt } from '../public/menu-draw.js';
import { createDancer, cutOut, pictureAt, screenOf, seenIn } from '../public/menu-dancer.js';

const SCREEN = [0, 254, 68];
const dotsOf = (width, ...dots) => ({ width, data: Uint8ClampedArray.from(dots.flatMap((dot) => [...dot, 255].slice(0, 4))) });

test('dancer: the green screen goes, the dancer stays, and an edge loses its green', () => {
  const [pink, hair, white, edge] = [[225, 148, 138], [92, 84, 92], [255, 255, 255], [50, 140, 65]];
  const dots = dotsOf(3, SCREEN, pink, SCREEN, hair, white, edge);
  assert.deepEqual(screenOf(dots), SCREEN);
  cutOut(dots, SCREEN);
  const dot = (nr) => [...dots.data.subarray(nr * 4, nr * 4 + 4)];
  assert.equal(dot(0)[3], 0);
  assert.deepEqual([dot(1), dot(3), dot(4)], [[...pink, 255], [...hair, 255], [...white, 255]]);
  const [r, g, b, a] = dot(5);
  assert.ok(a > 40 && a < 230, `${a} is a bit of both`);
  assert.ok(g <= Math.max(r, b), 'no green line around the dancer');
  assert.deepEqual(seenIn(dots), [0, 0, 3, 2]);
});

test('dancer: a picture without a green screen stays as it is', () => {
  assert.equal(screenOf(dotsOf(2, [255, 255, 255], [255, 255, 255])), null);
  assert.equal(screenOf(dotsOf(2, [...SCREEN.slice(0, 2), 68, 0], SCREEN)), null);
  assert.equal(screenOf(dotsOf(2, SCREEN, [225, 148, 138])), null, 'one corner isn\'t enough');
});

test('dancer: a round takes whole beats, and starts on one', () => {
  const longs = Array(10).fill(0.1);
  for (const beats of [0, 2, 40, -2]) assert.equal(pictureAt(longs, 0, beats + 1e-6, 0.4615), 0); // a second is two beats of this song
  assert.equal(pictureAt(longs, 0, 1.01, 0.4615), 5);
  assert.equal(pictureAt(longs, 0, 1.99, 0.4615), 9);
  assert.equal(pictureAt(longs, 3.25, null, 0.4615), 2, 'its own speed without a song');
  assert.equal(pictureAt([0.1, 0.8, 0.1], 0.5, null), 1, 'some pictures stay longer');
  assert.equal(pictureAt([1], 5, 3.3, 0.5), 0);
});

test('dancer: stands on the edge of the ball, also while it is squashed', () => {
  const box = { width: 1000, height: 800 };
  const topOf = (shape, sink) => { const edge = edgeOf({ shape, sink }, 0.62); return 400 - (edge.middle + edge.stretch[2]) * 400; };
  const top = topOf([0, 0, 0, 0, 0, 0]);
  assert.ok(spotAt(500, top + 1, box, 0.62), 'just under it is the ball');
  assert.equal(spotAt(500, top - 1, box, 0.62), null, 'just above it is not');
  const flat = topOf([0.5, -0.5, 0, 0, 0, 0], 0.5);
  assert.ok(flat > top + 200 && flat < 420, `${flat} is about the middle of the ball`);
});

test('dancer: without a picture nobody comes, whatever the clock does', async () => {
  const canvas = { getContext: () => ({}) };
  globalThis.fetch = async () => ({ ok: true, status: 204 });
  const nobody = createDancer(canvas);
  assert.equal(await nobody.come(), false);
  for (const seconds of [-0.02, 0.02, 0]) {
    nobody.step(seconds, null);
    nobody.draw(edgeOf({ shape: [0, 0, 0, 0, 0, 0] }, 0.62), 0.62);
    assert.ok(canvas.hidden);
  }
  assert.equal(nobody.isAt(1, 1, true), false);
});

test('dancer: everyone with the shared folder has the picture, also without internet', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'dancer-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const [shared, kept] = [join(dir, 'shared'), join(dir, '.cache', 'dancer')];
  assert.equal(await dancer(null, kept), null);
  await mkdir(join(shared, 'Songs'), { recursive: true });
  await writeFile(join(shared, 'other.gif'), 'x');
  assert.equal(await dancer(shared, kept), null);
  await writeFile(join(shared, 'Songs', 'Dancer.GIF'), 'first');
  assert.equal(await readFile(await dancer(shared, kept), 'utf8'), 'first');
  assert.equal(await dancer(null, kept), join(kept, 'dancer.gif'));
  assert.equal(await dancer(join(dir, 'gone'), kept), join(kept, 'dancer.gif'), 'the folder is away for a moment');
  await writeFile(join(shared, 'dancer.png'), 'another');
  assert.equal(await readFile(await dancer(shared, kept), 'utf8'), 'another');
  assert.deepEqual(await readdir(kept), ['dancer.png']);
  await rm(join(shared, 'dancer.png'));
  await rm(join(shared, 'Songs'), { recursive: true });
  assert.equal(await dancer(shared, kept), null, 'taken out of the shared folder');
});
