import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findFolders } from '../lib/cloud.js';
import { once } from '../lib/shortcut.js';
import { BEFORE, FOLDER, NAME, goodName } from '../public/brand.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
async function temp(t) {
  const dir = await mkdtemp(join(tmpdir(), 'rename-'));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 5 }));
  return dir;
}

test('the name of the app is only written in public/brand.js', async () => {
  assert.ok([NAME, ...BEFORE].every(goodName));
  const files = (await Promise.all(['lib', 'public', 'tools'].map(async (dir) => (await readdir(join(ROOT, dir), { recursive: true })).map((f) => join(dir, f))))).flat();
  for (const file of [...files, 'server.js', 'start.js'].filter((f) => /\.(js|html|css|cs)$/.test(f) && !f.endsWith('brand.js'))) {
    const text = (await readFile(join(ROOT, file), 'utf8')).replace(/^.*\bonce\(dir, .*$/gm, ''); // those know the names from before there was a brand.js
    for (const name of [NAME, FOLDER]) assert.ok(!text.includes(name), `${file} has "${name}" in it. Import NAME from public/brand.js instead, so renaming the app keeps working. See "Renaming the app" in HANDOFF.md.`);
  }
});

test('npm run rename changes the name, and remembers the old ones', async (t) => {
  const dir = await temp(t);
  await cp(join(ROOT, 'public', 'brand.js'), join(dir, 'public', 'brand.js'));
  for (const f of ['README.md', 'HANDOFF.md']) await writeFile(join(dir, f), `The ${NAME} icon`);
  const go = (name) => spawnSync(process.execPath, [join(ROOT, 'tools', 'rename.js'), name], { env: { ...process.env, RENAME_IN: dir }, encoding: 'utf8' });
  const now = async (n) => import(`${pathToFileURL(join(dir, 'public', 'brand.js'))}?${n}`);
  for (const bad of ['', 'a/b', 'What?', '"x"', '<b>', 'CON', 'x'.repeat(41), ' ', NAME, 'ends.']) assert.equal(go(bad).status, 1, bad);
  assert.equal((await now(0)).NAME, NAME);
  assert.equal(go('Toon Time $& 2').status, 1);
  assert.equal(go('Toon Time').status, 0);
  assert.deepEqual([(await now(1)).NAME, (await now(1)).BEFORE], ['Toon Time', [NAME, ...BEFORE]]);
  assert.equal(await readFile(join(dir, 'README.md'), 'utf8'), 'The Toon Time icon');
  assert.equal(go(NAME).status, 0, 'and back');
  assert.deepEqual([(await now(2)).NAME, (await now(2)).BEFORE], [NAME, ['Toon Time', ...BEFORE]]);
});

test('the shared folder is found by its new name, or by what is in it', async (t) => {
  const g = await temp(t);
  const at = (...p) => join(g, ...p);
  await mkdir(at('My Drive', 'Holiday'), { recursive: true });
  await mkdir(at('.shortcut-targets-by-id', 'abc', 'Something Else', '.together'), { recursive: true });
  assert.deepEqual((await findFolders([g])).folders, [at('.shortcut-targets-by-id', 'abc', 'Something Else')]);
  await mkdir(at('My Drive', NAME));
  assert.deepEqual((await findFolders([g])).folders, [at('My Drive', NAME)]);
});

test('a link on the desktop is made once, and renamed when the name changes', async (t) => {
  const dir = await temp(t);
  const asked = [];
  const go = (name, value = 'here') => once(dir, 'dir', value, { name, target: 'x' }, 'First', async (link) => { asked.push(link); });
  await mkdir(join(dir, '.cache'));
  await writeFile(join(dir, '.cache', 'shortcut.json'), '{"dir":"here","cloud":"G:/x"}'); // from before names were kept
  assert.equal(await go('First'), false);
  assert.equal(await go('Second'), 'renamed');
  assert.deepEqual(asked, [{ name: 'Second', target: 'x', old: 'First', was: 'here', move: true }]);
  assert.equal(await go('Second'), false);
  assert.equal(await go('Third', 'there'), 'made');
  assert.deepEqual(asked[1], { name: 'Third', target: 'x', old: 'Second', was: 'here', move: false });
  assert.equal(JSON.parse(await readFile(join(dir, '.cache', 'shortcut.json'), 'utf8')).cloud, 'G:/x');
});

test('links made at the same moment all stay in the note', async (t) => {
  const dir = await temp(t);
  await Promise.all(['a', 'b', 'c'].map((key) => once(dir, key, key, { name: key, target: key }, key, async () => {})));
  assert.deepEqual(Object.keys(JSON.parse(await readFile(join(dir, '.cache', 'shortcut.json'), 'utf8'))).sort(), ['a', 'aName', 'b', 'bName', 'c', 'cName']);
});

test('on a real desktop, when the note got lost: an old link that leads nowhere goes, one that works stays', { skip: process.platform !== 'win32' && 'Windows only' }, async (t) => {
  const dir = await temp(t);
  const desktop = join(dir, 'desktop');
  for (const d of ['desktop', 'First', 'New']) await mkdir(join(dir, d));
  const env = process.env.TV_SHORTCUT_DIR;
  process.env.TV_SHORTCUT_DIR = desktop;
  t.after(() => { if (env) process.env.TV_SHORTCUT_DIR = env; else delete process.env.TV_SHORTCUT_DIR; });
  const go = async (name) => { await once(dir, 'a', join(dir, name), { name, target: join(dir, name) }, 'First'); return (await readdir(desktop)).sort(); };
  await go('First');
  const forget = () => rm(join(dir, '.cache'), { recursive: true });
  await forget();
  assert.deepEqual(await go('New'), ['First.lnk', 'New.lnk']);
  await rm(join(dir, 'First'), { recursive: true });
  await forget();
  assert.deepEqual(await go('New'), ['New.lnk']);
});

test('on a real desktop: renamed, not brought back, and never someone else\'s', { skip: process.platform !== 'win32' && 'Windows only' }, async (t) => {
  const dir = await temp(t);
  const desktop = join(dir, 'desktop');
  const [mine, moved, other] = ['mine', 'moved', 'other'].map((n) => join(dir, n));
  for (const d of [desktop, mine, moved, other]) await mkdir(d);
  process.env.TV_SHORTCUT_DIR = desktop;
  t.after(() => { delete process.env.TV_SHORTCUT_DIR; });
  const go = (key, target, name) => once(dir, key, target, { name, target }, 'First');
  const icons = async () => (await readdir(desktop)).sort();
  await Promise.all([go('a', mine, 'One')]);
  await go('b', other, 'Other');
  assert.deepEqual(await icons(), ['One.lnk', 'Other.lnk']);
  await go('a', mine, 'Two');
  assert.deepEqual(await icons(), ['Other.lnk', 'Two.lnk']);
  await go('a', mine, 'TWO'); // only the capitals
  assert.equal((await icons()).length, 2);
  await go('a', moved, 'Three'); // the folder itself got another name in Google Drive
  assert.deepEqual(await icons(), ['Other.lnk', 'Three.lnk']);
  await rm(join(desktop, 'Three.lnk'));
  await go('a', moved, 'Four');
  assert.deepEqual(await icons(), ['Other.lnk'], 'thrown away stays away');
});
