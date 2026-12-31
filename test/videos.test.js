import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createVideoCheck } from '../lib/videos.js';

const STATUS = { plays: 200, gone: 404, private: 403, noembed: 401, busy: 500, slow: 429 };
const station = (number, ...ids) => ({ number, name: `S${number}`, order: 'sequential', episodes: ids.map((id) => ({ id, show: id, youtubeVideo: id, duration: 600 })) });
const names = (stations) => stations.map((s) => [s.number, s.episodes.map((e) => e.show)]);

async function make(t, answers, more = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'tv-videos-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const it = { time: 1e12, asked: [], changes: 0 };
  it.create = () => createVideoCheck({
    cacheFile: join(dir, 'c', 'v.json'), gap: 0, log() {}, now: () => it.time, changed: () => { it.changes++; },
    fetch: async (url) => {
      const id = url.split('watch?v=')[1];
      it.asked.push(id);
      const status = STATUS[answers[id] ?? 'plays'];
      return { ok: status === 200, status };
    },
    ...more,
  });
  it.check = it.create();
  return it;
}

test('knows what an answer of YouTube means', async (t) => {
  const it = await make(t, { b: 'gone', c: 'private', d: 'noembed', e: 'busy' });
  const all = [station(1, 'a', 'b', 'c', 'd', 'e', 'f', 'g')];
  await it.check.rest(all);
  assert.deepEqual(names(await it.check.working(all)), [[1, ['a', 'e', 'f', 'g']]]); // busy says nothing about the video
});

test('hides what stopped playing, remembers it, and brings it back', async (t) => {
  const answers = { a: 'plays', b: 'noembed', c: 'plays' };
  const it = await make(t, answers);
  const all = [station(1, 'a', 'b'), station(2, 'c'), station(3)];
  await it.check.rest(all);
  assert.equal(it.changes, 1);
  assert.deepEqual(names(await it.create().working(all)), [[1, ['a']], [2, ['c']], [3, []]]);
  assert.deepEqual((await it.check.hidden(all)).map((e) => e.show), ['b']);
  it.asked.length = 0;
  await it.check.rest(all); // all checked just now
  assert.deepEqual(it.asked, []);
  answers.b = 'plays';
  it.time += 4 * 3600e3;
  await it.check.rest(all);
  assert.deepEqual(it.asked, ['b']); // only the hidden one is asked again this soon
  assert.equal(it.changes, 2);
  assert.deepEqual(names(await it.check.working(all))[0], [1, ['a', 'b']]);
});

test('what is on now is checked first, when the TV starts', async (t) => {
  const it = await make(t, { b: 'private' });
  const all = [station(1, 'a', 'b', 'c'), station(2, 'd')];
  await it.check.first(all, (s) => s.episodes[1]);
  assert.deepEqual(it.asked, ['b']);
  assert.deepEqual(names(await it.check.working(all)), [[1, ['a', 'c']], [2, ['d']]]);
});

test('stops asking when YouTube refuses, and hides nothing for it', async (t) => {
  const answers = { a: 'slow' };
  const it = await make(t, answers);
  const all = [station(1, 'a', 'b', 'c')];
  it.time = (Date.UTC(2006, 3, 3) / 1000 + 1800 * 300000) * 1000; // 'a' begins right now
  await it.check.rest(all);
  await it.check.rest(all);
  assert.deepEqual(it.asked, ['a']); // it was on first
  assert.equal((await it.check.hidden(all)).length, 0);
  it.time += 3600e3;
  answers.a = 'plays';
  await it.check.rest(all);
  assert.deepEqual(it.asked, ['a', 'a', 'b', 'c']);
});

test('nearly everything gone at once is a mistake, so nothing is hidden', async (t) => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const it = await make(t, Object.fromEntries(ids.slice(1).map((id) => [id, 'gone'])));
  await it.check.rest([station(1, ...ids)]);
  assert.equal((await it.check.hidden([station(1, ...ids)])).length, 0);
});

test('what the player refuses is hidden right away, also when YouTube says it\'s fine', async (t) => {
  const it = await make(t, {});
  const all = [station(1, 'a', 'b')];
  await it.check.failed('a');
  await it.check.failed('a');
  assert.equal(it.changes, 1);
  it.time += 24 * 3600e3;
  await it.check.rest(all);
  assert.deepEqual(names(await it.check.working(all)), [[1, ['b']]]);
  it.time += 7 * 24 * 3600e3;
  await it.check.rest(all);
  assert.deepEqual(names(await it.check.working(all)), [[1, ['a', 'b']]]);
});

test('what is on soon is checked before the rest, and every 20 answers are kept', async (t) => {
  const ids = Array.from({ length: 60 }, (_, i) => `v${i}`);
  const it = await make(t, { v41: 'noembed' });
  const all = [station(1, ...ids)]; // ten minutes each, so 36 of them in six hours
  it.time = (Date.UTC(2006, 3, 3) / 1000 + 36000 * 15000 + 40 * 600) * 1000; // v40 begins right now
  let seen;
  const slow = it.check.rest(all);
  while (it.asked.length < 30) await new Promise((go) => setTimeout(go, 1));
  seen = names(await it.create().working(all))[0][1]; // as if the TV went off and on again
  assert.deepEqual(it.asked.slice(0, 3), ['v40', 'v41', 'v42']);
  assert.ok(!seen.includes('v41') && seen.length === 59);
  await slow;
  assert.equal(new Set(it.asked).size, 60);
});
