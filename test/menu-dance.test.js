// The dance of the main menu: finding the beat of a song, and moving to it.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { scanFolder } from '../lib/scan.js';
import { keepSong, sharedSongs } from '../lib/song.js';
import { findBeat, study } from '../public/beat.js';

globalThis.localStorage = { getItem: () => null, setItem() {} };
const { createDance, MIGHTS, MOVES, PACES, squashAt } = await import('../public/menu-dance.js');
const { settings } = await import('../public/settings.js');
const BALL = { turn: [0, 0, 0, 1], shape: [0, 0, 0, 0, 0, 0] };
const near = (a, b, off) => assert.ok(Math.abs(a - b) < off, `${a} is not ${b}`);

/** Drums at this speed, with quieter sounds in between. */
function drums(speed, first, seconds = 20, rate = 44100) {
  const sound = new Float32Array(rate * seconds);
  const hit = (at, loud, pitch) => { for (let i = 0; i < 3000; i++) sound[Math.floor(at * rate) + i] += loud * Math.sin(i * pitch) * Math.exp(-i / 800); };
  for (let t = first; t < seconds - 0.5; t += 60 / speed) { hit(t, 1, 0.01); hit(t + 30 / speed, 0.25, 0.3); }
  return sound;
}

test('beat: the speed of a song and where its first beat is', () => {
  for (const [speed, first] of [[95, 0.1], [128, 0.3], [130, 0.18], [150, 0.25]]) {
    const beat = findBeat(drums(speed, first), 44100);
    near(60 / beat.length, speed, 0.1);
    near(beat.first, first, 0.02);
  }
  near(60 / findBeat(drums(120, 0.2, 20, 48000), 48000).length, 120, 0.1);
  assert.equal(findBeat(new Float32Array(44100 * 3), 44100), null, 'silence has none');
});

test('dance: flat right after every beat, and round again before the next one', () => {
  for (const beat of [0, 1, 7, -1]) {
    near(squashAt(beat + 0.15), 1, 1e-6);
    near(squashAt(beat + 0.15 + 5 / 11), 0, 1e-6);
  }
  for (let b = 0; b < 3; b += 0.01) near(squashAt(b), squashAt(b + 0.01), 0.05);
});

test('dance: around once every two beats, with its bottom in place, and it ends the way it began', () => {
  const dance = createDance();
  const FRAME = 1 / 60;
  let most = 0;
  for (let t = 0; t < 4; t += FRAME) {
    dance.step(FRAME, t / 0.5, { length: 0.5 });
    const { shape: [xx, yy], sink } = dance.of(BALL);
    near(1 + yy + sink, 1, 1e-9); // from its middle down to its bottom, and where the middle is
    near(xx, -yy, 1e-9);
    most = Math.max(most, sink);
  }
  near(most, 0.5, 0.02);
  assert.ok(dance.on);
  const half = createDance();
  for (let t = 0; t < 4.5; t += FRAME) half.step(FRAME, t / 0.5, { length: 0.5 });
  near(Math.abs(half.of(BALL).turn[1]), 1, 0.1); // one beat further is half around
  for (let t = 0; t < 3; t += FRAME) dance.step(FRAME, null);
  assert.equal(dance.on, false);
  assert.deepEqual(dance.of(BALL).shape.map(Math.abs), BALL.shape);
});

test('dance: without the spin, and calmly', () => {
  const spun = (more) => {
    const dance = createDance();
    for (let t = 0; t < 3.3; t += 1 / 60) dance.step(1 / 60, t / 0.5, { length: 0.5, ...more });
    return Math.abs(dance.of(BALL).turn[1]);
  };
  assert.ok(spun() > 0.1);
  assert.equal(spun({ calm: true }), 0);
  settings.menuMoves = 'squash';
  assert.equal(spun(), 0);
  settings.menuMoves = 'spin';
});

test('dance: every one moves, goes smoothly, and leaves room for the dancer on top', () => {
  const normal = [settings.menuMoves, settings.menuPace, settings.menuMight];
  for (const move of Object.keys(MOVES)) for (const pace of Object.keys(PACES)) for (const might of Object.keys(MIGHTS)) {
    Object.assign(settings, { menuMoves: move, menuPace: pace, menuMight: might });
    const dance = createDance();
    let [before, moved, t] = [null, 0, 0];
    for (; t < (move === 'mix' ? 90 : 8); t += 1 / 60) {
      dance.step(1 / 60, t / 0.5, { length: 0.5, bass: 0.5 + 0.5 * Math.sin(t) });
      const { shape: [xx, yy, zz, xy], sink, turn } = dance.of(BALL);
      assert.ok(1 + yy - sink < 1.02, `${move} ${might}: its top is at ${1 + yy - sink}`);
      assert.ok(Math.min(xx, yy, zz) > -0.75 && xx < 0.75 && Math.abs(xy) < 0.4, `${move} ${might}: too far`);
      const now = [xx, yy, xy, sink, ...turn.map((n) => n * Math.sign(turn[3] * (before?.[7] ?? 1) || 1))];
      const step = before ? Math.max(...now.slice(0, 4).map((n, i) => Math.abs(n - before[i]))) : 0;
      const same = before ? Math.abs(turn.reduce((sum, n, i) => sum + n * before[4 + i], 0)) : 1;
      assert.ok(step < (pace === 'double' ? 0.4 : 0.22) && same > 0.9, `${move} ${pace} ${might}: a jerk of ${step} and ${same} after ${t}`);
      moved += step + 1 - same;
      before = now;
    }
    assert.ok(moved > 0.5, `${move} ${pace} ${might} hardly moves`);
  }
  [settings.menuMoves, settings.menuPace, settings.menuMight] = normal;
});

test('dance: the bass shakes it in place, and without bass it is still', () => {
  settings.menuMoves = 'bass';
  const shakes = (bass) => {
    const dance = createDance();
    const all = [];
    for (let t = 0; t < 4; t += 1 / 60) {
      dance.step(1 / 60, t / 0.5, { length: 0.5, bass });
      const { shape: [xx], sink, turn } = dance.of(BALL);
      near(sink, 0, 1e-9);
      assert.deepEqual(turn.map(Math.abs), BALL.turn);
      if (t > 2) all.push(xx);
    }
    return Math.max(...all) - Math.min(...all);
  };
  near(shakes(0), 0, 1e-4);
  assert.ok(shakes(1) > 0.1 && shakes(1) > 1.8 * shakes(0.5));
  settings.menuMoves = 'spin';
});

test('dance: another one, or a stop, goes there bit by bit', () => {
  const dance = createDance();
  let before = 1;
  for (let t = 0; t < 9; t += 1 / 60) {
    settings.menuMoves = ['spin', 'jump', 'heart', 'wheel', 'jelly', 'sway'][Math.floor(t)] ?? 'spin';
    dance.step(1 / 60, t < 6 ? t / 0.5 : null, { length: 0.5 });
    const { shape: [, yy], sink } = dance.of(BALL);
    assert.ok(Math.abs(1 + yy - sink - before) < 0.2, `a jerk after ${t}`);
    before = 1 + yy - sink;
  }
  assert.equal(dance.on, false);
  settings.menuMoves = 'spin';
});

test('beat: a clap on two and four says where the beat is, also when the bass comes in between', () => {
  const [speed, first, rate] = [132, 0.2, 44100];
  const beat = 60 / speed;
  const sound = new Float32Array(rate * 24);
  let noise = 1;
  const hiss = () => { noise = (noise * 16807) % 2147483647; return noise / 1073741824 - 1; };
  for (let nr = 0; nr < 48; nr++) {
    const at = (beats) => Math.floor((first + (nr + beats) * beat) * rate);
    for (let i = 0; i < 4000; i++) sound[at(0.75) + i] += Math.sin(i * 0.009) * Math.exp(-i / 1500);
    if (nr % 2) for (let i = 0; i < 2500; i++) sound[at(0) + i] += 0.6 * hiss() * Math.exp(-i / 500);
  }
  const found = findBeat(sound, rate);
  near(60 / found.length, speed, 0.2);
  near(found.first, first, 0.03);
});

test('song: kept on this PC, only from our own page, and never half', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'song-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, '.cache', 'song');
  const send = (parts, site = 'same-origin') => keepSong(Object.assign(Readable.from(parts), { headers: { 'sec-fetch-site': site } }), file);
  assert.equal(await send([Buffer.from('la '), Buffer.from('la')]), 204);
  assert.equal(await readFile(file, 'utf8'), 'la la');
  assert.equal(await send([Buffer.from('other')], 'cross-site'), 403);
  const big = Array.from({ length: 50 }, () => Buffer.alloc(1e6));
  assert.equal(await send(big), 413);
  assert.equal(await readFile(file, 'utf8'), 'la la');
  assert.deepEqual(await readdir(join(dir, '.cache')), ['song']);
});

test('song: the ones in the shared folder are there for everyone, and are not a channel', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'songs-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  assert.equal((await sharedSongs(null)).size, 0);
  assert.equal((await sharedSongs(join(dir, 'gone'))).size, 0);
  await mkdir(join(dir, 'Songs'));
  for (const name of ['B side.OGG', 'movie.mp4', '.hidden.mp3', 'notes.txt', 'Songs/A song.mp3', 'Songs/logo.png']) await writeFile(join(dir, name), 'x');
  const songs = await sharedSongs(dir);
  assert.deepEqual([...songs.keys()], ['A song.mp3', 'B side.OGG']);
  assert.equal(songs.get('A song.mp3'), join(dir, 'Songs', 'A song.mp3'));
  const { stations, warnings } = await scanFolder(dir, { lengthOf: async () => 60 });
  assert.deepEqual(warnings, []);
  assert.deepEqual(stations.flatMap((s) => s.episodes).length, 1, 'only the movie');
});

test('dance: both sides of a song count as one, and a long one is done quickly', () => {
  const rate = 8000;
  const drums = Float32Array.from({ length: rate * 300 }, (_, i) => Math.exp(-((i / rate) % 0.5) * 25) * Math.sin(i / 20));
  const start = performance.now();
  const { beat, loud } = study([drums, drums], rate);
  assert.ok(performance.now() - start < 5000, 'it took seconds once, and the whole app stood still');
  assert.ok(Math.abs(beat.length - 0.5) < 0.001, `${beat.length}`);
  assert.ok(loud > 0.05 && loud < 0.5, `${loud}`);
  assert.equal(study([new Float32Array(rate)], rate).beat, null, 'silence');
});
