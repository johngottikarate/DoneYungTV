import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLIPS } from '../lib/clips.js';
import { PHOTOS, photoFile } from '../lib/photos.js';
import { ROOM, createRoom as createFolder } from '../lib/room.js';
import { photoPicture, readPhoto } from '../public/photos.js';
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
  assert.equal(await bob.room.sync(), null);
});

test('three days later it is gone, and without a folder it says so', async (t) => {
  const { clock, ann } = await setup(t);
  await ann.room.say('old');
  clock.now += 2.9 * 24 * 3600e3;
  await ann.room.sync();
  assert.deepEqual(lines(ann.room), ['ann: old'], 'not before that');
  clock.now += 0.2 * 24 * 3600e3;
  assert.deepEqual(lines(ann.room), [], 'also if the chat stayed open');
  assert.deepEqual((await ann.ask({ say: { id: 'n', text: 'new' } })).mine.map((m) => m.text), ['new']);
  const room = createRoom({ ask: createFolder({ myId: () => ID.ann, folder: () => null }), name: () => 'ann' });
  assert.equal(await room.sync(), 'no-folder');
  assert.equal(room.problem, 'no-folder');
});

const DAYS = 24 * 3600e3;
const PHOTO = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]).toString('base64')}`;
const clipped = (room) => room.clips().map((c) => `${c.name}: ${c.text} (${c.by})`);

test('a clip stays after the chat is cleared, for everyone, and the rest goes', async (t) => {
  const { clock, ann, bob } = await setup(t);
  await ann.room.say('funny');
  await ann.room.say('boring');
  await bob.room.sync();
  assert.equal(await bob.room.clip(bob.room.list()[0]), null);
  assert.equal(bob.room.clipOf(bob.room.list()[0]).ours, true);
  clock.now += 400 * DAYS;
  await ann.room.sync();
  assert.deepEqual([lines(ann.room), clipped(ann.room)], [[], ['ann: funny (bob)']]);
  const later = bob.open();
  await later.sync();
  assert.deepEqual(clipped(later), ['ann: funny (bob)']);
  assert.equal(await ann.room.unclip(ann.room.clips()[0]), null);
  assert.equal(ann.room.clips().length, 1, 'only who clipped it can take it out');
  await later.unclip(later.clips()[0]);
  await ann.room.sync();
  assert.deepEqual(clipped(ann.room), []);
});

test('two people clip the same: it is there once, and until both take it out', async (t) => {
  const { ann, bob } = await setup(t);
  await ann.room.say('wow');
  await bob.room.sync();
  await ann.room.clip(ann.room.list()[0]);
  await bob.room.clip(bob.room.list()[0]);
  assert.equal(bob.room.clips().length, 1);
  await ann.room.unclip(ann.room.clips()[0]);
  await bob.room.sync();
  assert.deepEqual(clipped(bob.room), ['ann: wow (bob)']);
});

test('deleting your own message takes it out of the clips too, even long after', async (t) => {
  const { root, clock, ann, bob } = await setup(t);
  await ann.room.say('a secret');
  await bob.room.sync();
  await bob.room.clip(bob.room.list()[0]);
  clock.now += 30 * DAYS;
  await ann.room.sync();
  await ann.room.unsay(ann.room.clips()[0].id);
  assert.deepEqual(clipped(ann.room), []);
  await bob.room.sync();
  assert.deepEqual(clipped(bob.room), []);
  assert.doesNotMatch(await readFile(join(root, CLIPS, `${ID.bob}.json`), 'utf8'), /secret/);
});

test('a photo is a file in the folder, and goes with its message unless it is clipped', async (t) => {
  const { root, clock, ann, bob } = await setup(t);
  const photos = async () => (await readdir(join(root, PHOTOS))).map((file) => file.slice(0, 8)).sort();
  await bob.room.sync();
  assert.equal(await ann.room.sayPhoto(PHOTO), null);
  const name = readPhoto(ann.room.list()[0].text);
  assert.equal((await readFile(photoFile(root, name))).length, 6);
  await bob.room.sync();
  assert.match(photoPicture(bob.room.list()[0].text), /<img src="\/api\/photo/);
  assert.equal(await bob.room.clip(bob.room.list()[0]), null);
  assert.deepEqual(await photos(), ['11111111', '22222222']);
  clock.now += 4 * DAYS;
  await ann.room.sync();
  await bob.room.sync();
  assert.deepEqual(await photos(), ['22222222'], 'ann cleared hers, bob keeps his copy');
  assert.ok(photoFile(root, readPhoto(ann.room.clips()[0].text)).includes(ID.bob));
  await bob.room.unclip(bob.room.clips()[0]);
  assert.deepEqual(await photos(), []);
});

test('only a real photo gets in, and only photos can be asked for', async (t) => {
  const { root, ann } = await setup(t);
  for (const bad of ['data:image/png;base64,AAAA', 'data:image/jpeg;base64,AAAA', 7, 'x'.repeat(9e5)]) {
    assert.equal(await ann.room.sayPhoto(bad), 'late');
  }
  assert.equal(ann.room.list().length, 0);
  for (const name of ['../../secret', '', null, `${ID.ann}-..`]) assert.equal(photoFile(root, name), null);
  assert.equal(readPhoto('photo:"><script>'), null);
});

test('clips are never written over by a file that could not be read', async (t) => {
  const { root, ann } = await setup(t);
  await ann.room.say('one');
  await ann.room.clip(ann.room.list()[0]);
  const file = join(root, CLIPS, `${ID.ann}.json`);
  await writeFile(file, '{"half');
  assert.equal(await ann.room.clip(ann.room.list()[0]), 'late');
  assert.equal(await readFile(file, 'utf8'), '{"half');
  assert.deepEqual(lines(ann.room), ['ann: one'], 'and the chat still works');
});
