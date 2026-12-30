import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DIR, createTogether } from '../lib/together.js';
import { scanFolder } from '../lib/scan.js';

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'together-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const clock = { now: 1e12 };
  const tv = (name, folder = () => join(root, 'cloud')) => createTogether({ idFile: join(root, `${name}.json`), folder, now: () => clock.now });
  return { root, clock, tv };
}

test('two TVs see each other, and not themselves', async (t) => {
  const { tv } = await setup(t);
  const [a, b] = [tv('a'), tv('b')];
  assert.deepEqual((await a.exchange({ page: 'pa', state: { name: 'Ann' } })).peers, []);
  const seen = await b.exchange({ page: 'pb', state: { name: 'Bob' } });
  assert.deepEqual(seen.peers.map((p) => p.name), ['Ann']);
  const back = await a.exchange({ page: 'pa', state: { name: 'Ann' } });
  assert.deepEqual(back.peers.map((p) => [p.name, p.id]), [['Bob', seen.id]]);
});

test('a TV that leaves or goes quiet is gone', async (t) => {
  const { clock, tv } = await setup(t);
  const [a, b] = [tv('a'), tv('b')];
  const look = async () => (await a.exchange({ page: 'pa', state: { name: 'Ann' } })).peers.length;
  await b.exchange({ page: 'pb', state: { name: 'Bob' } });
  assert.equal(await look(), 1);
  b.leave('some other page');
  assert.equal(await look(), 1);
  b.leave('pb');
  assert.equal(await look(), 0);
  await b.exchange({ page: 'pb', state: { name: 'Bob' } });
  assert.equal(await look(), 1);
  clock.now += 6 * 60e3;
  assert.equal(await look(), 0);
});

test('one page speaks for a PC, until it stops', async (t) => {
  const { clock, tv } = await setup(t);
  const a = tv('a');
  assert.equal((await a.exchange({ page: 'one', state: {} })).status, 'on');
  assert.equal((await a.exchange({ page: 'two', state: {} })).status, 'busy');
  clock.now += 80e3;
  assert.equal((await a.exchange({ page: 'two', state: {} })).status, 'on');
});

test('it only writes when there is news, or to say it is still there', async (t) => {
  const { root, clock, tv } = await setup(t);
  const a = tv('a');
  const { id } = await a.exchange({ page: 'p', state: { name: 'Ann' } });
  const at = async () => JSON.parse(await readFile(join(root, 'cloud', DIR, `${id}.json`), 'utf8')).at;
  const first = await at();
  clock.now += 10e3;
  await a.exchange({ page: 'p', state: { name: 'Ann' } });
  assert.equal(await at(), first);
  await a.exchange({ page: 'p', state: { name: 'Anna' } });
  assert.equal(await at(), first + 10e3);
  clock.now += 61e3;
  await a.exchange({ page: 'p', state: { name: 'Anna' } });
  assert.equal(await at(), first + 71e3);
});

test('half a file keeps the last good one, and other files are ignored', async (t) => {
  const { root, tv } = await setup(t);
  const [a, b] = [tv('a'), tv('b')];
  const { id } = await b.exchange({ page: 'pb', state: { name: 'Bob' } });
  const look = async () => (await a.exchange({ page: 'pa', state: { name: 'Ann' } })).peers.map((p) => p.name);
  assert.deepEqual(await look(), ['Bob']);
  await writeFile(join(root, 'cloud', DIR, `${id}.json`), '{"name": "Bo');
  await writeFile(join(root, 'cloud', DIR, 'notes.json'), '{"name":"Not a TV","at":9e99}');
  assert.deepEqual(await look(), ['Bob']);
});

test('no shared folder means nothing is written, and the folder is not a channel', async (t) => {
  const { root, tv } = await setup(t);
  assert.equal((await tv('a', () => null).exchange({ page: 'p', state: {} })).status, 'no-folder');
  await tv('b').exchange({ page: 'p', state: {} });
  assert.deepEqual(await readdir(join(root, 'cloud')), [DIR]);
  const { stations, warnings } = await scanFolder(join(root, 'cloud'));
  assert.deepEqual([stations, warnings], [[], []]);
});
