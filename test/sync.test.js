import test from 'node:test';
import assert from 'node:assert/strict';
import { SLOWER, createSync } from '../public/sync.js';

/**
 * Pretend TVs in one chat. Each has a clock of its own, and a player that is `behind` seconds behind live.
 * `run(seconds)` lets time go by, in steps of 50 ms, with messages that take a while to arrive.
 */
function setup(tvs, { trip = 0.08, key = 'youtube x', file = false } = {}) {
  let t = 5e6;
  const mail = [];
  const ids = Object.keys(tvs);
  const all = Object.fromEntries(ids.map((id, i) => {
    const tv = { key, at: t - tvs[id].behind, rate: 1, until: 0, playing: true, leader: null, did: [], ...tvs[id] };
    tv.sync = createSync({
      now: () => t + i * 5000, // clocks that don't agree at all
      spot: () => (tv.key ? { key: tv.key, at: tv.at, playing: tv.playing && tv.rate === 1, file } : null),
      leader: () => tv.leader,
      send: (to, beat) => { if (!tv.old) mail.push({ at: t + trip, from: id, to, beat: JSON.parse(JSON.stringify(beat)) }); },
      slow: (s) => { tv.did.push('slow'); tv.rate = SLOWER; tv.until = t + s; },
      jump: (s) => { tv.did.push('jump'); tv.at += s; },
      again: () => { tv.did.push('again'); tv.at = t - 6; },
    });
    return [id, tv];
  }));
  const run = (seconds, each = () => {}) => {
    for (let n = 0; n < seconds * 20; n++) {
      t += 0.05;
      for (const id of ids) {
        const tv = all[id];
        if (tv.rate !== 1 && t >= tv.until) tv.rate = 1;
        if (tv.playing) tv.at += 0.05 * tv.rate;
        if (n % 20 === ids.indexOf(id) * 7) tv.sync.tick(ids.filter((x) => x !== id));
      }
      for (let i = mail.length - 1; i >= 0; i--) if (mail[i].at <= t) { const [m] = mail.splice(i, 1); if (!all[m.to].old) all[m.to].sync.hear(m.from, m.beat); }
      each(t);
    }
  };
  const apart = () => Math.max(...ids.map((id) => all[id].at)) - Math.min(...ids.map((id) => all[id].at));
  return { ...all, run, apart, now: () => t };
}

test('the TV that is ahead plays slower until they are at the same moment', () => {
  const { a, b, run, apart } = setup({ a: { behind: 16 }, b: { behind: 20 } });
  assert.equal(a.sync.status('b'), null);
  run(10);
  assert.equal(b.sync.status('a'), 'busy');
  run(30);
  assert.ok(apart() < 0.6, `${apart()}`);
  assert.deepEqual([a.did, b.did], [['slow'], []]);
  assert.deepEqual([a.sync.status('b'), b.sync.status('a')], ['synced', 'synced']);
  run(300);
  assert.deepEqual([a.did, b.did], [['slow'], []], 'and then it leaves the picture alone');
});

test('a slow connection does not matter', () => {
  const { a, b, run, apart } = setup({ a: { behind: 5 }, b: { behind: 12 } }, { trip: 0.6 });
  run(60);
  assert.ok(apart() < 0.6, `${apart()}`);
  assert.deepEqual([a.did, b.did], [['slow'], []]);
});

test('far behind: that one starts the stream again, and nobody plays slower for it until then', () => {
  for (const behind of [15, 200]) {
    const { a, b, run, apart } = setup({ a: { behind: 5 }, b: { behind } });
    run(60);
    assert.equal(b.did[0], 'again');
    assert.equal(b.did.filter((x) => x === 'again').length, 1);
    assert.ok(a.did.length <= 1);
    assert.ok(apart() < 1.1, `${apart()}`);
  }
});

test('three TVs end up with the one that is furthest behind', () => {
  const { a, b, c, run, apart } = setup({ a: { behind: 5 }, b: { behind: 9 }, c: { behind: 7 } });
  run(90);
  assert.ok(apart() < 0.9, `${apart()}`);
  assert.deepEqual(b.did, []);
  assert.ok(a.did.length && c.did.length);
});

test('an ad or a stall on one TV is not a reason to do anything, and after it they line up again', () => {
  const { a, b, run, apart } = setup({ a: { behind: 5 }, b: { behind: 5 } });
  run(15);
  const at = b.at;
  b.at = 3; // an ad has a time of its own
  run(15);
  assert.deepEqual([a.did, b.did], [[], []]);
  b.at = at + 9; // back in the stream, 6 seconds behind
  run(45);
  assert.ok(apart() < 0.6, `${apart()}`);
  b.playing = false; // stalled
  run(4);
  b.playing = true;
  run(40);
  assert.ok(apart() < 0.6, `${apart()}`);
  assert.deepEqual([a.did, b.did], [['slow', 'slow'], []]);
});

test('sync off on one TV: nobody changes anything, and the other one knows', () => {
  const { a, b, run, apart } = setup({ a: { behind: 5 }, b: { behind: 9 } });
  b.sync.on = false;
  run(30);
  assert.deepEqual([a.did, b.did, Math.round(apart())], [[], [], 4]);
  assert.deepEqual([a.sync.status('b'), b.sync.status('a')], ['off', null]);
  b.sync.on = true;
  run(40);
  assert.ok(apart() < 0.6);
});

test('another channel, or a TV with an older version: nothing happens', () => {
  const other = setup({ a: { behind: 5 }, b: { behind: 9, key: 'youtube y' } });
  other.run(30);
  assert.deepEqual([other.a.did, other.b.did, other.a.sync.status('b')], [[], [], null]);
  const older = setup({ a: { behind: 5 }, b: { behind: 9, old: true } });
  older.run(30);
  assert.deepEqual([older.a.did, older.a.sync.status('b')], [[], 'old']);
});

test('our own videos: whoever watches along goes to where the other one is, forwards or back', () => {
  for (const behind of [2, 9]) {
    const { a, b, run, apart } = setup({ a: { behind: 5 }, b: { behind, leader: 'a' } }, { key: 'file', file: true });
    run(30);
    assert.ok(apart() < 1, `${apart()}`);
    assert.deepEqual([a.did, b.did], [[], ['jump']]);
    assert.deepEqual([a.sync.leads, b.sync.leads, b.sync.status('a')], [false, true, 'synced']);
  }
});

test('it does not keep stopping the picture when that does not help', () => {
  const { a, run } = setup({ a: { behind: 5 }, b: { behind: 9 } });
  run(300, () => { a.rate = 1; }); // a player that ignores it
  assert.ok(a.did.length < 10, `${a.did.length} times in 5 minutes`);
});

test('odd messages from another PC are ignored', () => {
  const { a, run } = setup({ a: { behind: 5 } });
  run(5);
  for (const beat of [null, 'x', 5, {}, { sent: 'now', at: 1 }, { sent: 1, at: Infinity }, { sent: 1, at: 2, key: {}, back: 'x', held: [] }]) a.sync.hear('b', beat);
  run(5);
  assert.deepEqual(a.did, []);
});
