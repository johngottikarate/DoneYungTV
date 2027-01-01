import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOM, createRoom as createFolder } from '../lib/room.js';
import { createRoom } from '../public/room.js';

const ID = { ann: '11111111-1111-4111-8111-111111111111', bob: '22222222-2222-4222-8222-222222222222' };

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'room-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const clock = { now: 1e12 };
  const now = () => clock.now++;
  const pc = (who) => {
    const ask = createFolder({ myId: () => ID[who], folder: () => root, now });
    const heard = [];
    const open = () => createRoom({ ask, name: () => who, heard: (note) => heard.push(note.text), now });
    return { room: open(), open, heard, ask };
  };
  return { root, clock, ann: pc('ann'), bob: pc('bob') };
}
const lines = (room) => room.list().map((n) => `${n.name}: ${n.gone ? '(gone)' : n.text}`);

test('everyone with the folder reads and writes, without being friends', async (t) => {
  const { ann, bob } = await setup(t);
  await ann.room.sync();
  await bob.room.sync();
  await ann.room.say('hello');
  await bob.room.sync();
  await bob.room.say('hi ann');
  await ann.room.sync();
  assert.deepEqual(lines(ann.room), ['ann: hello', 'bob: hi ann']);
  assert.deepEqual(lines(bob.room), ['ann: hello', 'bob: hi ann']);
  assert.deepEqual([ann.heard, bob.heard], [['hi ann'], ['hello']]);
  await ann.room.sync();
  assert.deepEqual(ann.heard, ['hi ann'], 'only once');
});

test('what was there before you came is shown, but it is no news', async (t) => {
  const { ann, bob } = await setup(t);
  await ann.room.say('anyone?');
  await bob.room.sync();
  assert.deepEqual(lines(bob.room), ['ann: anyone?']);
  assert.deepEqual(bob.heard, []);
  const again = ann.open(); // another app on the same PC
  await again.sync();
  assert.ok(again.list()[0].mine);
});

test('deleting takes the words out of the folder, and only your own', async (t) => {
  const { root, ann, bob } = await setup(t);
  await ann.room.say('a secret');
  await bob.room.sync();
  const { id } = ann.room.list()[0];
  await bob.room.unsay(id);
  await ann.room.sync();
  assert.deepEqual(lines(ann.room), ['ann: a secret']);
  await ann.room.unsay(id);
  await bob.room.sync();
  assert.ok(lines(bob.room).includes('ann: (gone)'));
  assert.doesNotMatch(await readFile(join(root, ROOM, `${ID.ann}.json`), 'utf8'), /secret/);
});

test('straight from a friend, and then from the folder too: one line', async (t) => {
  const { ann, bob } = await setup(t);
  await bob.room.sync();
  await ann.room.say('quick');
  bob.room.hear(ID.ann, { ...ann.room.list()[0] });
  await bob.room.sync();
  assert.equal(bob.room.list().length, 1);
  assert.deepEqual(bob.heard, ['quick']);
});

test('nonsense from another PC is left out', async (t) => {
  const { root, ann, bob } = await setup(t);
  await ann.room.say('x');
  const messages = [null, 5, { id: 1 }, { id: 'a', at: 'x', text: 'no time' }, { id: 'b', at: 9e15, text: 'y'.repeat(900) }];
  await writeFile(join(root, ROOM, `${ID.ann}.json`), JSON.stringify({ name: 7, messages }));
  await bob.room.sync();
  assert.ok(bob.room.list().every((n) => n.text.length <= 300 && n.name === 'Someone'));
  await writeFile(join(root, ROOM, `${ID.ann}.json`), '{"half');
  assert.ok(await bob.room.sync());
});

test('a week later it is gone, and without a folder it says so', async (t) => {
  const { clock, ann } = await setup(t);
  await ann.room.say('old');
  clock.now += 8 * 24 * 3600e3;
  assert.deepEqual((await ann.ask({ say: { id: 'n', text: 'new' } })).mine.map((m) => m.text), ['new']);
  const room = createRoom({ ask: createFolder({ myId: () => ID.ann, folder: () => null }), name: () => 'ann' });
  assert.equal(await room.sync(), false);
  assert.equal(room.problem, 'no-folder');
});
