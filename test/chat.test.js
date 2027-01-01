import test from 'node:test';
import assert from 'node:assert/strict';
import { createChat } from '../public/chat.js';

/** TVs that are all friends. `sync()` lets everyone hear the latest from everyone, and gives back the news. */
function setup(...ids) {
  const clock = { now: 1e6 };
  const tvs = Object.fromEntries(ids.map((id) => [id, { on: true, chat: createChat({ me: () => id, now: () => clock.now }) }]));
  const people = (me) => ids.filter((id) => id !== me && tvs[id].on).map((id) => {
    const { chat, asks, answers } = tvs[id].chat.told();
    return { id, name: id.toUpperCase(), chat, ask: asks[me] ?? null, answer: answers[me] ?? null };
  });
  const see = (me, who) => people(me).find((p) => p.id === who);
  const hear = (id) => tvs[id].chat.hear(people(id)).map((n) => `${n.what} ${n.id}`);
  const sync = () => { const news = Object.fromEntries(ids.map((id) => [id, []])); for (let i = 0; i < 4; i++) for (const id of ids) if (tvs[id].on) news[id].push(...hear(id)); return news; };
  const status = (me, who) => tvs[me].chat.status(see(me, who));
  return { clock, tvs, see, sync, hear, status, a: tvs.a.chat, b: tvs.b.chat, c: tvs.c?.chat };
}

test('asking to join: nothing happens until they say yes', () => {
  const { a, b, see, sync, status } = setup('a', 'b');
  a.askToJoin(see('a', 'b'));
  assert.deepEqual(sync(), { a: [], b: ['join a'] }, 'told once');
  assert.deepEqual([a.id, b.id, status('a', 'b'), status('b', 'a')], [null, null, 'asked', 'join']);
  b.accept(see('b', 'a'));
  assert.deepEqual(sync(), { a: ['yes b'], b: ['came a'] });
  assert.ok(a.id && a.id === b.id);
  assert.deepEqual([status('a', 'b'), status('b', 'a')], ['in', 'in']);
  assert.deepEqual([a.told().asks, b.told().answers], [{}, {}], 'nothing left behind');
});

test('an invite, and leaving again', () => {
  const { a, b, see, sync } = setup('a', 'b');
  a.invite(see('a', 'b'));
  assert.deepEqual(sync().b, ['invite a']);
  b.accept(see('b', 'a'));
  assert.deepEqual(sync(), { a: ['came b'], b: [] });
  assert.equal(a.id, b.id);
  b.leave();
  assert.deepEqual(sync(), { a: ['left b'], b: [] });
  assert.deepEqual([a.id, b.id], [null, null], 'a chat with nobody else in it is over');
});

test('no is no, and you can ask again', () => {
  const { a, b, see, sync, status } = setup('a', 'b');
  for (const ask of ['askToJoin', 'invite']) {
    a[ask](see('a', 'b'));
    sync();
    b.decline(see('b', 'a'));
    assert.deepEqual(sync(), { a: ['no b'], b: [] });
    assert.deepEqual([a.id, b.id, status('a', 'b'), status('b', 'a')], [null, null, 'none', 'none']);
  }
});

test('taking it back, no answer, and a TV that goes off', () => {
  const { a, b, clock, tvs, see, sync, status } = setup('a', 'b');
  a.invite(see('a', 'b'));
  sync();
  a.takeBack('b');
  sync();
  assert.deepEqual([status('b', 'a'), a.id], ['none', null]);
  a.askToJoin(see('a', 'b'));
  sync();
  assert.equal(a.overdue(), false);
  clock.now += 6 * 60e3;
  assert.equal(a.overdue(), true);
  assert.deepEqual(sync().a, ['late b']);
  assert.equal(status('b', 'a'), 'none');
  a.invite(see('a', 'b'));
  sync();
  b.accept(see('b', 'a'));
  sync();
  tvs.b.on = false;
  assert.deepEqual(sync().a, ['off b']);
  assert.equal(a.id, null);
});

test('both ask at the same moment: you both want it', () => {
  for (const [one, two] of [['askToJoin', 'askToJoin'], ['invite', 'invite'], ['invite', 'askToJoin'], ['askToJoin', 'invite']]) {
    const { a, b, see, sync } = setup('a', 'b');
    a[one](see('a', 'b'));
    b[two](see('b', 'a'));
    sync();
    assert.ok(a.id && a.id === b.id, `${one} and ${two}`);
  }
});

test('three in one chat, and an invite takes you out of the old one', () => {
  const { a, b, c, see, sync } = setup('a', 'b', 'c');
  a.invite(see('a', 'b'));
  sync();
  b.accept(see('b', 'a'));
  sync();
  c.askToJoin(see('c', 'b'));
  sync();
  b.accept(see('b', 'c'));
  assert.deepEqual(sync(), { a: ['came c'], b: ['came c'], c: ['yes b'] });
  assert.ok(a.id === b.id && b.id === c.id);
  c.leave();
  sync();
  c.invite(see('c', 'b'));
  sync();
  b.accept(see('b', 'c'));
  assert.deepEqual(sync().a, ['left b']);
  assert.deepEqual([a.id, b.id === c.id], [null, true]);
});

test('your chat goes along to the next app, and nobody hears you left', () => {
  const { a, b, clock, tvs, see, sync } = setup('a', 'b');
  a.invite(see('a', 'b'));
  sync();
  b.accept(see('b', 'a'));
  sync();
  const { id } = a;
  const kept = JSON.parse(JSON.stringify({ ...a.keep(), members: ['b'] }));
  tvs.a.chat = createChat({ me: () => 'a', kept, now: () => clock.now });
  assert.deepEqual(tvs.a.chat.hear([]), [], 'still connecting');
  assert.equal(tvs.a.chat.id, id);
  assert.deepEqual(sync(), { a: [], b: [] });
  assert.deepEqual([tvs.a.chat.id, b.id], [id, id]);
  clock.now += 61e3;
  tvs.b.on = false;
  assert.deepEqual(sync().a, ['off b']);
  assert.equal(tvs.a.chat.id, null, 'and it ends like always');
});

test('an invite is still open in the next app', () => {
  const { a, b, clock, tvs, see, sync } = setup('a', 'b');
  a.invite(see('a', 'b'));
  sync();
  tvs.a.chat = createChat({ me: () => 'a', kept: a.keep(), now: () => clock.now });
  tvs.a.chat.hear([]);
  assert.deepEqual(sync(), { a: [], b: [] }, 'not asked again');
  b.accept(see('b', 'a'));
  assert.deepEqual(sync().a, ['came b']);
});
