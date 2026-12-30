import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PEOPLE, createPeople } from '../lib/people.js';
import { createFriends } from '../public/friends.js';
import { findPeople, nameKey, readName } from '../public/names.js';

const ID = { chris: '00000000-0000-4000-8000-00000000000c', jonny: '00000000-0000-4000-8000-00000000000d', elijah: '00000000-0000-4000-8000-00000000000e' };
async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'people-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const clock = { now: 1e12 };
  const tv = (who, folder = root, others) => createPeople({ myId: () => ID[who], folder: () => folder, others, now: () => clock.now });
  return { root, clock, tv, file: (who) => join(root, PEOPLE, `${ID[who]}.json`) };
}

test('a username can only be used once, however it is written', async (t) => {
  const { tv } = await setup(t);
  const [chris, jonny] = [tv('chris'), tv('jonny')];
  assert.deepEqual(await chris.name({ name: ' Chris ', take: true }), { name: 'Chris', mine: false });
  for (const same of ['Chris', 'chris', 'CHRIS', 'Ch-ris', 'c h r i s', 'chris_', 'Ｃhris']) assert.match((await jonny.name({ name: same, take: true })).problem, /is taken/, same);
  assert.equal((await jonny.name({ name: 'Chris2' })).name, 'Chris2');
  assert.equal((await jonny.name({ name: 'Jonny', take: true })).name, 'Jonny');
  assert.match((await chris.name({ name: 'jonny' })).problem, /is taken/);
  assert.deepEqual(await chris.name({ name: 'CHRIS', take: true }), { name: 'CHRIS', mine: true }, 'you can write your own differently');
});

test('changing your username frees the old one, and keeps who you added', async (t) => {
  const { tv, file } = await setup(t);
  const [chris, jonny] = [tv('chris'), tv('jonny')];
  await chris.update({ name: 'Chris', friends: { [ID.jonny]: 5 } });
  await chris.name({ name: 'Nut', take: true });
  assert.equal((await jonny.name({ name: 'Chris', take: true })).name, 'Chris');
  assert.deepEqual(JSON.parse(await readFile(file('chris'), 'utf8')).friends, { [ID.jonny]: 5 });
  assert.match((await chris.name({ name: 'Chris', take: true })).problem, /is taken/);
});

test('a name from before usernames is claimed by itself, unless it is gone', async (t) => {
  const { tv } = await setup(t);
  assert.equal((await tv('elijah').update({ name: 'elijah' })).rename, undefined);
  assert.equal((await tv('jonny').update({ name: 'Elijah' })).rename, 'taken');
  assert.equal((await tv('jonny').update({ name: '!' })).rename, 'rule');
  const older = tv('jonny', undefined, () => [{ id: ID.chris, name: 'Chris' }]); // his TV is on, but has no profile yet
  assert.match((await older.name({ name: 'chris' })).problem, /is taken/);
});

test('a second window with the old username does not put it back', async (t) => {
  const { tv, file } = await setup(t);
  const chris = tv('chris');
  await chris.update({ name: 'Test' });
  await chris.name({ name: 'Chris', take: true });
  assert.equal((await chris.update({ name: 'Test' })).name, 'Chris');
  assert.equal(JSON.parse(await readFile(file('chris'), 'utf8')).name, 'Chris');
  assert.equal((await tv('chris').update({ name: 'Test' })).name, 'Chris', 'also after a restart');
});

test('two people taking a name at once: the first one keeps it, on every TV', async (t) => {
  const { clock, tv, file } = await setup(t);
  const [chris, jonny] = [tv('chris'), tv('jonny')];
  await jonny.name({ name: 'Ace', take: true });
  const slow = JSON.parse(await readFile(file('jonny'), 'utf8'));
  await rm(file('jonny')); // not on Chris's PC yet
  clock.now += 1000;
  await chris.name({ name: 'ace', take: true });
  await writeFile(file('jonny'), JSON.stringify(slow));
  clock.now += 20e3;
  assert.equal((await chris.update({ name: 'ace' })).rename, 'taken');
  assert.equal((await jonny.update({ name: 'Ace' })).rename, undefined);
});

test('people can be found and asked while they are away, and only told what is about them', async (t) => {
  const { clock, tv } = await setup(t);
  await tv('chris').update({ name: 'Chris', picture: 'data:image/jpeg;base64,AAAA', friends: { [ID.jonny]: 7, [ID.elijah]: 8 } });
  await tv('elijah').update({ name: 'Elijah', picture: 'x:2000b' });
  clock.now += 60e3;
  const { people } = await tv('jonny').update({ name: 'Jonny' });
  assert.deepEqual(people.sort((a, b) => a.id.localeCompare(b.id)), [
    { id: ID.chris, name: 'Chris', at: 1e12, picture: '', photo: true, added: 7 },
    { id: ID.elijah, name: 'Elijah', at: 1e12, picture: 'x:2000b', photo: false, added: null },
  ]);
});

test('without the folder, or with half a file, nothing breaks', async (t) => {
  const { clock, tv, file } = await setup(t);
  assert.deepEqual(await tv('jonny', null).update({ name: 'Jonny' }), {});
  assert.match((await tv('jonny', null).name({ name: 'Jonny' })).problem, /shared Oldschool TV folder/);
  await tv('chris').update({ name: 'Chris' });
  const jonny = tv('jonny');
  await jonny.update({ name: 'Jonny' });
  await writeFile(file('chris'), '{"name":"Ch');
  clock.now += 20e3;
  assert.equal((await jonny.update({ name: 'Jonny' })).people[0].name, 'Chris');
  assert.match((await jonny.name({ name: 'chris' })).problem, /is taken/);
});

test('usernames: what is allowed, and searching', () => {
  assert.equal(readName('  Big   Mike '), 'Big Mike');
  assert.equal(readName('José_1'), 'José_1');
  for (const bad of ['', 'a', '--', 'x'.repeat(21), '<b>hi</b>', 'a\u202eb', null, 5]) assert.equal(readName(bad), null);
  assert.equal(nameKey('El-ijah 1'), 'elijah1');
  const people = ['Jonny', 'Big Jon', 'jon', 'Chris'].map((name) => ({ name }));
  assert.deepEqual(findPeople(people, 'JON').map((p) => p.name), ['jon', 'Jonny', 'Big Jon']);
  assert.deepEqual(findPeople(people, ' - '), []);
});

test('a friend whose TV is off keeps their photo, and a new username comes through', () => {
  let saved = null;
  const friends = createFriends({ load: () => saved, save: (data) => { saved = structuredClone(data); }, now: () => 1000 });
  friends.add('c', 'Chris');
  friends.hear([{ id: 'c', name: 'Chris', picture: 'a photo', at: 2000, added: 1500 }]);
  friends.hear([{ id: 'c', name: 'Nut', at: 3000, added: 1500 }]);
  assert.deepEqual(friends.list().map(({ name, picture, friend }) => [name, picture, friend]), [['Nut', 'a photo', true]]);
});
