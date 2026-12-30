import test from 'node:test';
import assert from 'node:assert/strict';
import { createFriends, howLong } from '../public/friends.js';

/** Two TVs. `tell(a, b)` lets b hear a's latest news, or older news if you pass it. */
function setup() {
  let clock = 1000;
  const tv = (id, ahead) => {
    let stored = null;
    const make = () => createFriends({ load: () => JSON.parse(stored), save: (d) => { stored = JSON.stringify(d); }, now: () => clock + ahead });
    const it = { id, ahead, friends: make(), restart() { it.friends = make(); } };
    return it;
  };
  const news = (from, to, direct = true) => ({ id: from.id, name: from.id, at: clock + from.ahead, direct, added: from.friends.told()[to.id] ?? null });
  const tell = (from, to, what = news(from, to)) => to.friends.hear([what]).map((n) => n.what);
  return { a: tv('ann', 0), b: tv('bob', -5e6), news, tell, later: (ms = 60e3) => { clock += ms; } };
}

test('nobody is a friend at first, and asking is not enough', () => {
  const { a, b, tell } = setup();
  assert.deepEqual(tell(b, a), []);
  assert.equal(a.friends.status('bob'), 'none');
  a.friends.add('bob', 'Bob');
  assert.equal(a.friends.status('bob'), 'asked');
  assert.equal(a.friends.is('bob'), false);
  assert.deepEqual(tell(a, b), ['asks']);
  assert.deepEqual(tell(a, b), []); // told once
  assert.equal(b.friends.status('ann'), 'asks');
  assert.equal(b.friends.is('ann'), false);
});

function befriend(s) {
  s.a.friends.add('bob', 'Bob');
  s.tell(s.a, s.b);
  s.b.friends.add('ann', 'Ann');
  s.tell(s.a, s.b);
  return s.tell(s.b, s.a);
}

test('friends once both said yes, also after a restart', () => {
  const s = setup();
  assert.deepEqual(befriend(s), ['friends']);
  for (const tv of [s.a, s.b]) tv.restart();
  assert.ok(s.a.friends.is('bob') && s.b.friends.is('ann'));
  assert.deepEqual(s.a.friends.ids(), ['bob']);
});

test('saying no sticks, until they ask again', () => {
  const { a, b, tell, later } = setup();
  a.friends.add('bob', 'Bob');
  tell(a, b);
  b.friends.decline('ann');
  b.restart();
  assert.deepEqual(tell(a, b), []);
  assert.equal(b.friends.status('ann'), 'none');
  a.friends.remove('bob');
  later();
  a.friends.add('bob', 'Bob');
  assert.deepEqual(tell(a, b), ['asks']);
});

test('removing ends it on both sides, and does not look like a new request', () => {
  const s = setup();
  befriend(s);
  s.later();
  s.a.friends.remove('bob');
  assert.deepEqual(s.tell(s.b, s.a), []); // bob hasn't heard yet
  assert.equal(s.a.friends.status('bob'), 'none');
  assert.deepEqual(s.tell(s.a, s.b), []);
  assert.equal(s.b.friends.is('ann'), false);
  s.later();
  s.b.friends.add('ann', 'Ann');
  assert.deepEqual(s.tell(s.b, s.a), ['asks']);
});

test('old news from the shared folder does not end a friendship', () => {
  const s = setup();
  s.a.friends.add('bob', 'Bob');
  const old = s.news(s.b, s.a, false);
  s.tell(s.a, s.b);
  s.later(100);
  s.b.friends.add('ann', 'Ann');
  s.tell(s.b, s.a);
  s.tell(s.b, s.a, old);
  assert.ok(s.a.friends.is('bob'));
  s.tell(s.b, s.a, { ...old, at: old.at + 5000 }); // written a moment later, without the news
  assert.ok(s.a.friends.is('bob'));
});

test('both see the same start, and a new start after adding again', () => {
  const s = setup();
  befriend(s);
  s.tell(s.a, s.b);
  const since = (tv) => tv.friends.list()[0].since;
  assert.equal(since(s.a), since(s.b));
  const first = since(s.a);
  s.later();
  s.a.friends.remove('bob');
  s.tell(s.a, s.b);
  s.later();
  befriend(s);
  s.tell(s.a, s.b);
  assert.equal(since(s.a), since(s.b));
  assert.ok(since(s.a) > first);
});

test('how long, in words', () => {
  const from = new Date(2026, 11, 31, 20, 0);
  const on = (...when) => howLong(from.getTime(), new Date(...when).getTime());
  assert.equal(on(2026, 11, 31, 19, 0), 'less than a minute');
  assert.equal(on(2026, 11, 31, 20, 1), '1 minute');
  assert.equal(on(2026, 11, 31, 23, 30), '3 hours');
  assert.equal(on(2027, 0, 30, 21, 0), '30 days');
  assert.equal(on(2027, 1, 28, 19, 0), '1 month');
  assert.equal(on(2027, 1, 28, 21, 0), '2 months');
  assert.equal(on(2027, 11, 31, 19, 0), '11 months');
  assert.equal(on(2027, 11, 31, 20, 0), '1 year');
  assert.equal(on(2029, 1, 28, 21, 0), '2 years and 2 months');
});

test('broken storage is an empty list', () => {
  for (const bad of [null, 5, [], { added: 'x', declined: [] }]) assert.deepEqual(createFriends({ load: () => bad, save() {} }).list(), []);
});
