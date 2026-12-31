import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMeet } from '../lib/meet.js';
import { createPeople } from '../lib/people.js';

const ID = { ann: '00000000-0000-4000-8000-00000000000a', bob: '00000000-0000-4000-8000-00000000000b', eve: '00000000-0000-4000-8000-00000000000e' };
const until = async (ok) => { for (let i = 0; i < 300 && !ok(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(ok(), 'took too long'); };

/** A small ntfy: passes a message on to whoever listens to its topic, and stores nothing. */
async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'meet-'));
  const lines = new Set();
  const posts = [];
  const service = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const [, topics] = url.pathname.split('/');
    if (req.method === 'GET') {
      const line = { topics: topics.split(','), res };
      lines.add(line);
      res.on('close', () => lines.delete(line));
      return res.write(`${JSON.stringify({ event: 'open', topic: topics })}\n`);
    }
    let message = '';
    for await (const part of req) message += part;
    posts.push({ topic: topics, message, query: url.search });
    for (const line of lines) if (line.topics.includes(topics)) line.res.write(`${JSON.stringify({ event: 'message', topic: topics, message })}\n`);
    res.end('{}');
  });
  await new Promise((done) => service.listen(0, '127.0.0.1', done));
  const tvs = [];
  t.after(async () => { for (const tv of tvs) tv.stop(); service.closeAllConnections(); service.close(); await rm(root, { recursive: true, force: true }); });
  const url = `http://127.0.0.1:${service.address().port}`;
  const tv = (name, more = {}) => {
    const got = [];
    const made = createMeet({ keyFile: join(root, `${name}.pem`), myId: () => ID[name], heard: (from, data) => got.push([from, data]), service: url, waits: [20], ...more });
    tvs.push(made);
    return Object.assign(made, { got });
  };
  return { root, lines, posts, tv, url };
}
const friendsOf = (...tvs) => tvs.map(([name, tv]) => ({ id: ID[name], key: tv.key }));

test('meet: friends reach each other, and nobody else can read it', async (t) => {
  const { posts, tv } = await setup(t);
  const [ann, bob, eve] = [tv('ann'), tv('bob'), tv('eve')];
  ann.update(friendsOf(['bob', bob]));
  bob.update(friendsOf(['ann', ann]));
  eve.update(friendsOf(['ann', ann], ['bob', bob]));
  await until(() => ann.open && bob.open && eve.open);
  assert.equal(await ann.send(ID.bob, { page: 'p1', sdp: '192.168.1.20' }), true);
  await until(() => bob.got.length);
  assert.deepEqual(bob.got, [[ID.ann, { page: 'p1', sdp: '192.168.1.20' }]]);
  assert.deepEqual([ann.got, eve.got], [[], []], 'not to ourselves, and not to someone else');
  assert.match(posts[0].query, /cache=no/);
  for (const secret of ['192.168', 'page', ID.ann, ID.bob]) assert.ok(!JSON.stringify(posts).includes(secret));
});

test('meet: a message that was changed, or made up, does nothing', async (t) => {
  const { posts, tv, url } = await setup(t);
  const [ann, bob] = [tv('ann'), tv('bob')];
  ann.update(friendsOf(['bob', bob]));
  bob.update(friendsOf(['ann', ann]));
  await until(() => bob.open);
  await ann.send(ID.bob, { n: 1 });
  await until(() => bob.got.length === 1);
  const { topic, message } = posts[0];
  for (const bad of ['hello', '', `${message[0] === 'A' ? 'B' : 'A'}${message.slice(1)}`, message.slice(0, 30)]) await fetch(`${url}/${topic}`, { method: 'POST', body: bad });
  await ann.send(ID.bob, { n: 2 });
  await until(() => bob.got.length === 2);
  assert.deepEqual(bob.got.map(([, d]) => d.n), [1, 2]);
});

test('meet: only with friends, never too long, and not too often', async (t) => {
  const { posts, tv } = await setup(t);
  const clock = { now: 1e12 };
  const [ann, bob] = [tv('ann', { now: () => clock.now }), tv('bob')];
  assert.equal(await ann.send(ID.bob, {}), false);
  ann.update([...friendsOf(['bob', bob]), { id: ID.eve, key: 'nonsense' }]);
  assert.equal(await ann.send(ID.eve, {}), false);
  assert.equal(await ann.send(ID.bob, { long: Array.from({ length: 9000 }, () => Math.random().toString(36)[3]).join('') }), false);
  for (let i = 0; i < 30; i++) await ann.send(ID.bob, { i });
  assert.equal(posts.length, 20, 'in one minute');
  for (let m = 0; m < 20; m++) { clock.now += 61e3; for (let i = 0; i < 15; i++) await ann.send(ID.bob, { i }); }
  assert.equal(posts.length, 150, 'in one day');
});

test('meet: comes back by itself when the line drops, and hangs up without friends', async (t) => {
  const { lines, tv } = await setup(t);
  let ready = 0;
  const [ann, bob] = [tv('ann', { ready: () => { ready++; } }), tv('bob')];
  ann.update(friendsOf(['bob', bob]));
  await until(() => ready === 1);
  ann.update(friendsOf(['bob', bob]));
  for (const { res } of lines) res.destroy();
  await until(() => ready === 2);
  ann.update([]);
  await until(() => !lines.size);
  assert.equal(ann.open, 0);
});

test('meet: the same key every time, and only the public half in the shared folder', async (t) => {
  const { root, tv } = await setup(t);
  const [ann, again, bob] = [tv('ann'), tv('ann'), tv('bob')];
  assert.equal(ann.key, again.key);
  const person = (name, { key }) => createPeople({ myId: () => ID[name], folder: () => root, key: () => key });
  const [a, b] = [person('ann', ann), person('bob', bob)];
  await a.update({ name: 'Ann', friends: { [ID.bob]: 5 } });
  await b.update({ name: 'Bob', friends: {} });
  assert.deepEqual(b.meetable(), [], 'both have to say yes');
  const b2 = person('bob', bob);
  await b2.update({ name: 'Bob', friends: { [ID.ann]: 6 } });
  assert.deepEqual(b2.meetable(), [{ id: ID.ann, key: ann.key }]);
  const file = await readFile(join(root, '.together', 'people', `${ID.ann}.json`), 'utf8');
  assert.ok(file.includes(ann.key) && !file.includes('PRIVATE'));
});
