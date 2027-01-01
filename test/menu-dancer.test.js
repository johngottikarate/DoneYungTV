// Who dances on the ball of the main menu: the green screen behind them, the beat, their place, and where the picture is.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { dancer, dancers } from '../lib/dancer.js';
import { edgeOf, spotAt } from '../public/menu-draw.js';
import { createDancer, cutOut, pictureAt, screenOf, seenIn, soleOf, topAt } from '../public/menu-dancer.js';
import { createSteps } from '../public/menu-steps.js';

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
  assert.deepEqual(seenIn(dotsOf(3, [0, 0, 0, 0], pink, [0, 0, 0, 0])), [1, 0, 2, 1]);
  assert.equal(seenIn(dotsOf(1, [0, 0, 0, 0])), null);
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

test('dancer: knows their feet, and where the ball is under each of them', () => {
  const [o, x] = [[0, 0, 0, 0], [90, 90, 90]];
  const oneFootUp = dotsOf(5, ...Array(4).fill([o, x, x, x, o]).flat(), ...Array(96).fill([x, o, o, x, o]).flat());
  for (let y = 80; y < 100; y++) oneFootUp.data[(y * 5) * 4 + 3] = 0; // the left foot is lifted
  assert.deepEqual(soleOf(oneFootUp, seenIn(oneFootUp)), [[0.5, 80], [1.5, 4], [2.5, 4], [3.5, 100]]);
  for (const shape of [[0, 0, 0, 0, 0, 0], [0.5, -0.5, 0, 0, 0, 0], [0.1, -0.1, 0, 0.2, 0, 0], [0.2, -0.2, 0, -0.3, 0, 0]]) {
    const { stretch: [across, lean, up] } = edgeOf({ shape, sink: 0 }, 0.62);
    for (let turn = 0; turn < 6.28; turn += 0.02) { // all around the edge of the ball
      const [right, down] = [across * Math.cos(turn) - lean * Math.sin(turn), up * Math.sin(turn) - lean * Math.cos(turn)];
      const top = topAt([across, lean, up], right);
      assert.ok(top <= down + 1e-9, `${top} is the top at ${right}, not ${down}`);
    }
    const highest = Math.atan2(-up, -lean); // and it's really the edge there
    const [right, down] = [across * Math.cos(highest) - lean * Math.sin(highest), up * Math.sin(highest) - lean * Math.cos(highest)];
    assert.ok(Math.abs(topAt([across, lean, up], right) - down) < 1e-9);
  }
});

test('steps: the ball goes down under a foot, only there, and the mark comes back up slowly', () => {
  const steps = createSteps();
  const stand = (seconds, feet) => { for (let i = 0; i < seconds * 60; i++) steps.step(1 / 60, feet, 0.62); };
  assert.equal(steps.at(0), 0);
  stand(0.15, [[-0.1, 0.02], [-0.08, 0.02]]);
  assert.ok(steps.at(-0.09) > 0.018 && steps.at(-0.09) <= 0.02, 'as deep as the foot presses');
  assert.ok(steps.at(0.05) < 0.0005, 'flat next to it');
  stand(0.1, [[0.1, 0.02]]); // a step to the right
  assert.ok(steps.at(0.1) > 0.015);
  assert.ok(steps.at(-0.09) > 0.008, 'you still see where the first foot was');
  stand(1, []);
  assert.ok(Math.max(...steps.marks) < 0.0002, 'round again');
  for (const x of [-5, -0.31, 0.31, 5, NaN]) assert.equal(steps.at(x), 0);
});

test('dancer: without a picture nobody comes, whatever the clock does', async () => {
  const canvas = { getContext: () => ({}) };
  globalThis.fetch = async () => ({ ok: true, status: 204 });
  const nobody = createDancer(canvas);
  assert.equal(await nobody.come(), false);
  assert.equal(await nobody.change(), false);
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
  assert.equal(await dancer(null, kept), join(kept, 'Dancer.GIF'));
  assert.equal(await dancer(join(dir, 'gone'), kept), join(kept, 'Dancer.GIF'), 'the folder is away for a moment');
  await writeFile(join(shared, 'dancer.png'), 'another');
  assert.equal(await readFile(await dancer(shared, kept), 'utf8'), 'another');
  assert.deepEqual(await readdir(kept), ['dancer.png']);
  await rm(join(shared, 'dancer.png'));
  await rm(join(shared, 'Songs'), { recursive: true });
  assert.equal(await dancer(shared, kept), null, 'taken out of the shared folder');
});

test('dancers: everyone in the folder Dancers, and a name that is gone gives the first one', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'dancers-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const [shared, kept] = [join(dir, 'shared'), join(dir, '.cache', 'dancer')];
  const read = async (name, folder = shared) => readFile(await dancer(folder, kept, name), 'utf8');
  await mkdir(join(shared, 'Dancers'), { recursive: true });
  const put = (name, text) => writeFile(join(shared, name), text);
  await Promise.all([put('Dancers/Parrot.gif', 'parrot'), put('Dancers/Baby shark.gif', 'shark'), put('Dancers/desktop.ini', ''),
    put('Dancers/.hidden.gif', 'x'), put('holiday.png', 'not a dancer')]);
  assert.deepEqual(await dancers(shared, kept), ['Baby shark', 'Parrot']);
  await put('Dancer.png', 'original');
  assert.deepEqual(await dancers(shared, kept), ['Dancer', 'Baby shark', 'Parrot'], 'the first one stays first');
  assert.equal(await read(''), 'original');
  const same = await Promise.all(['Parrot', 'parrot', 'Parrot'].map((name) => read(name)));
  assert.deepEqual(same, ['parrot', 'parrot', 'parrot'], 'also when it is asked for three times at once');
  assert.equal(await read('../holiday'), 'original');
  assert.deepEqual(await dancers(null, kept), ['Dancer', 'Parrot'], 'without internet, the ones you have seen');
  assert.equal(await read('Parrot', null), 'parrot');
  assert.equal(await read('Baby shark', null), 'original');
  await rm(join(shared, 'Dancers', 'Parrot.gif'));
  assert.equal(await read('Parrot'), 'original');
  assert.deepEqual(await readdir(kept), ['Dancer.png']);
});
