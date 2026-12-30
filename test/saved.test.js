import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSaved } from '../lib/saved.js';

async function temp(t) {
  const dir = await mkdtemp(join(tmpdir(), 'saved-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('what the window saved is still there after a restart, also in a very long folder', async (t) => {
  const file = join(await temp(t), ...Array(6).fill('a-very-long-folder-name-to-go-past-260-letters'), 'saved.json');
  assert.ok(file.length > 280);
  assert.equal(createSaved(file).read(), null);
  createSaved(file).keep({ 'oldschool-tv': '{"name":"Jonny"}', 'oldschool-tv-profile': '{}' });
  assert.deepEqual(createSaved(file).read(), { 'oldschool-tv': '{"name":"Jonny"}', 'oldschool-tv-profile': '{}' });
  assert.deepEqual(await readdir(join(file, '..')), ['saved.json']);
});

test('nothing, or something that is not ours, never replaces the copy', async (t) => {
  const file = join(await temp(t), 'saved.json');
  const saved = createSaved(file);
  saved.keep({ 'oldschool-tv': 'a' });
  for (const odd of [{}, null, 'x', { other: 'b' }, { 'oldschool-tv': 5 }]) saved.keep(odd);
  assert.deepEqual(saved.read(), { 'oldschool-tv': 'a' });
  await writeFile(file, '{"half');
  assert.equal(saved.read(), null);
});
