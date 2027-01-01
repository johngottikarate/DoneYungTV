// The dance of the main menu: finding the beat of a song, and moving to it.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { scanFolder } from '../lib/scan.js';
import { keepSong, sharedSongs } from '../lib/song.js';
import { findBeat } from '../public/beat.js';

globalThis.localStorage = { getItem: () => null, setItem() {} };
const { createDance, squashAt } = await import('../public/menu-dance.js');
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
