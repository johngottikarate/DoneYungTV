import { test } from 'node:test';
import assert from 'node:assert/strict';
import { airings, nowPlaying, mayFinish } from '../public/schedule.js';

const station = (over = {}) => ({
  number: 101,
  order: 'shuffle',
  episodes: [1320, 1500, 610.5, 2700, 90].map((duration, i) => ({ id: `e${i}`, duration })),
  ...over,
});
const T = Date.UTC(2026, 11, 29, 20) / 1000;

test('a day of airings has no gaps or overlaps', () => {
  const day = airings(station(), T, T + 86400);
  assert.ok(day[0].start <= T && day.at(-1).end >= T + 86400);
  for (let i = 1; i < day.length; i++) assert.ok(Math.abs(day[i].start - day[i - 1].end) < 0.01);
});

test('the player and the guide agree', () => {
  const s = station();
  for (const a of airings(s, T, T + 86400)) {
    assert.equal(nowPlaying(s, (a.start + a.end) / 2).episode, a.episode);
  }
});

test('shuffle never airs the same episode twice in a row', () => {
  const week = airings(station(), T, T + 7 * 86400);
  for (let i = 1; i < week.length; i++) assert.notEqual(week[i].episode, week[i - 1].episode);
});

test('sequential keeps file order', () => {
  const ids = airings(station({ order: 'sequential' }), T, T + 86400).map((a) => Number(a.episode.id[1]));
  for (let i = 1; i < ids.length; i++) assert.equal(ids[i], (ids[i - 1] + 1) % 5);
});

test('a station with no episodes is off the air', () => {
  assert.equal(nowPlaying(station({ episodes: [] }), T), null);
});

test('a video that ads made late may finish, but not forever', () => {
  assert.equal(mayFinish(300, 5), true);
  assert.equal(mayFinish(0.2, 5), false); // done
  assert.equal(mayFinish(undefined, 5), false); // no player
  assert.equal(mayFinish(NaN, 5), false);
  assert.equal(mayFinish(300, 21 * 60), false);
});
