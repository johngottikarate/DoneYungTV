import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { matters, newer, update, version } from '../lib/update.js';

/** Two people's copies of one repository, both up to date. */
function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'tv-update-'));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }));
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.autocrlf=false', ...args], { cwd, stdio: 'pipe' });
  const [hub, mine, theirs] = ['hub', 'mine', 'theirs'].map((name) => join(root, name));
  const commit = (dir, file, text, message) => { writeFileSync(join(dir, file), text); git(dir, 'add', '.'); git(dir, 'commit', '-qm', message); };
  git(root, 'init', '-q', '--bare', '-b', 'main', hub);
  git(root, 'clone', '-q', hub, mine);
  git(mine, 'checkout', '-q', '-B', 'main');
  commit(mine, 'a.txt', 'one', 'First');
  git(mine, 'push', '-q', 'origin', 'main');
  git(root, 'clone', '-q', hub, theirs);
  return { root, mine, theirs, git, commit, read: (dir, file) => readFileSync(join(dir, file), 'utf8') };
}

test('a push by one person reaches the other on the next start', async (t) => {
  const { mine, theirs, git, commit, read } = setup(t);
  assert.equal(await update(theirs), 'You have the newest version.');
  commit(mine, 'a.txt', 'two', 'Start without a click');
  git(mine, 'push', '-q', 'origin', 'main');
  writeFileSync(join(theirs, 'notes.txt'), 'unrelated');
  assert.equal(await update(theirs), 'Updated to the newest version:\n  - Start without a click');
  assert.equal(read(theirs, 'a.txt'), 'two');
  assert.equal(read(theirs, 'notes.txt'), 'unrelated');
});

test('local work is never overwritten', async (t) => {
  const { mine, theirs, git, commit, read } = setup(t);
  commit(mine, 'a.txt', 'two', 'Second');
  git(mine, 'push', '-q', 'origin', 'main');
  writeFileSync(join(theirs, 'a.txt'), 'my edit');
  assert.match(await update(theirs), /you changed a file/);
  assert.equal(read(theirs, 'a.txt'), 'my edit');
  commit(theirs, 'a.txt', 'my edit', 'Mine');
  assert.match(await update(theirs), /not on GitHub yet/);
  assert.equal(read(theirs, 'a.txt'), 'my edit');
  git(theirs, 'checkout', '-q', '-b', 'idea');
  assert.match(await update(theirs), /branch "idea"/);
});

test('it still starts with no GitHub, or no git copy', async (t) => {
  const { root, mine, git } = setup(t);
  assert.match(await update(root), /not made with git clone/);
  git(mine, 'remote', 'set-url', 'origin', join(root, 'gone'));
  assert.match(await update(mine), /could not reach GitHub/);
});

test('a TV that is on hears about an update, without changing anything yet', async (t) => {
  const { mine, theirs, git, commit, read } = setup(t);
  const running = await version(theirs);
  assert.deepEqual(await newer(theirs, running), []);
  commit(mine, 'HANDOFF.md', 'words', 'Only notes');
  git(mine, 'push', '-q', 'origin', 'main');
  assert.deepEqual(await newer(theirs, running), [], 'notes are no reason to restart');
  commit(mine, 'a.txt', 'two', 'Something new');
  git(mine, 'push', '-q', 'origin', 'main');
  assert.deepEqual(await newer(theirs, running), ['Something new', 'Only notes']);
  assert.equal(read(theirs, 'a.txt'), 'one');
  assert.equal(await version(theirs), running);
  await update(theirs); // got by hand while the TV was on: it still has to restart
  assert.deepEqual(await newer(theirs, running), ['Something new', 'Only notes']);
  assert.deepEqual(await newer(theirs, await version(theirs)), []);
  commit(theirs, 'b.txt', 'x', 'Work of my own');
  commit(mine, 'a.txt', 'three', 'More');
  git(mine, 'push', '-q', 'origin', 'main');
  assert.deepEqual(await newer(theirs, await version(theirs)), [], 'it could not get that one anyway');
  git(theirs, 'checkout', '-q', '-b', 'other');
  assert.equal(await version(theirs), null);
});

test('what is worth a restart', () => {
  for (const files of [['README.md'], ['test/a.test.js', 'tools/x/build.js'], ['.gitignore', '.github/x.yml'], []]) assert.equal(matters(files), false, files.join());
  for (const file of ['server.js', 'public/app.js', 'stations/757 Ben 10.json', 'lib/tools.js']) assert.equal(matters(['README.md', file]), true, file);
});
