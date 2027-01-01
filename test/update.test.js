import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { itFails } from '../lib/good-version.js';
import { matters, newer, update, version } from '../lib/update.js';
import { markTested } from '../tools/mark-tested.js';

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
  /** Into main, and GitHub's tests pass. */
  const ship = () => { git(mine, 'push', '-q', 'origin', 'main'); markTested(mine, git(mine, 'rev-parse', 'HEAD').toString().trim()); };
  ship();
  return { root, mine, theirs, git, commit, ship, read: (dir, file) => readFileSync(join(dir, file), 'utf8') };
}

test('a push by one person reaches the other on the next start', async (t) => {
  const { mine, theirs, commit, ship, read } = setup(t);
  assert.equal(await update(theirs), 'You have the newest version.');
  commit(mine, 'a.txt', 'two', 'Start without a click');
  ship();
  writeFileSync(join(theirs, 'notes.txt'), 'unrelated');
  assert.equal(await update(theirs), 'Updated to the newest version:\n  - Start without a click');
  assert.equal(read(theirs, 'a.txt'), 'two');
  assert.equal(read(theirs, 'notes.txt'), 'unrelated');
});

test('local work is never overwritten', async (t) => {
  const { mine, theirs, git, commit, ship, read } = setup(t);
  commit(mine, 'a.txt', 'two', 'Second');
  ship();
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
  const { mine, theirs, git, commit, ship, read } = setup(t);
  const running = await version(theirs);
  assert.deepEqual(await newer(theirs, running), []);
  commit(mine, 'HANDOFF.md', 'words', 'Only notes');
  ship();
  assert.deepEqual(await newer(theirs, running), [], 'notes are no reason to restart');
  commit(mine, 'a.txt', 'two', 'Something new');
  ship();
  assert.deepEqual(await newer(theirs, running), ['Something new', 'Only notes']);
  assert.equal(read(theirs, 'a.txt'), 'one');
  assert.equal(await version(theirs), running);
  await update(theirs); // got by hand while the TV was on: it still has to restart
  assert.deepEqual(await newer(theirs, running), ['Something new', 'Only notes']);
  assert.deepEqual(await newer(theirs, await version(theirs)), []);
  commit(theirs, 'b.txt', 'x', 'Work of my own');
  commit(mine, 'a.txt', 'three', 'More');
  ship();
  assert.deepEqual(await newer(theirs, await version(theirs)), [], 'it could not get that one anyway');
  git(theirs, 'checkout', '-q', '-b', 'other');
  assert.equal(await version(theirs), null);
});

test('what is worth a restart', () => {
  for (const files of [['README.md'], ['test/a.test.js', 'tools/x/build.js'], ['.gitignore', '.github/x.yml'], []]) assert.equal(matters(files), false, files.join());
  for (const file of ['server.js', 'public/app.js', 'stations/757 Ben 10.json', 'lib/tools.js']) assert.equal(matters(['README.md', file]), true, file);
});

test('a TV only takes what passed the tests', async (t) => {
  const { mine, theirs, git, commit, ship, read } = setup(t);
  const running = await version(theirs);
  commit(mine, 'a.txt', 'broken', 'Not tested yet, or it failed');
  git(mine, 'push', '-q', 'origin', 'main');
  assert.deepEqual(await newer(theirs, running), []);
  assert.equal(await update(theirs), 'You have the newest version.');
  assert.equal(read(theirs, 'a.txt'), 'one');
  commit(mine, 'a.txt', 'two', 'Fixed');
  ship();
  assert.deepEqual(await newer(theirs, running), ['Fixed', 'Not tested yet, or it failed']);
  assert.match(await update(theirs), /^Updated/);
  assert.equal(read(theirs, 'a.txt'), 'two');
});

test('a tested version that is not in main is not taken, and neither is nonsense', async (t) => {
  const { mine, theirs, git, commit, read } = setup(t);
  git(mine, 'checkout', '-q', '-b', 'odd');
  commit(mine, 'a.txt', 'odd', 'Never in main');
  markTested(mine, git(mine, 'rev-parse', 'HEAD').toString().trim());
  assert.match(await update(theirs), /^Not updated/);
  assert.equal(read(theirs, 'a.txt'), 'one');
  assert.throws(() => markTested(mine, 'main'));
});

test('looking for an update and getting it at the same moment both work', async (t) => {
  const { theirs, mine, commit, ship } = setup(t);
  const running = await version(theirs);
  commit(mine, 'a.txt', 'two', 'New');
  ship();
  const [first, second, got] = await Promise.all([newer(theirs, running), newer(theirs, running), update(theirs)]);
  assert.deepEqual([first, second], [['New'], ['New']]);
  assert.match(got, /^Updated/);
});

test('tests of an older version that are ready later change nothing', async (t) => {
  const { mine, theirs, commit, ship, git } = setup(t);
  const name = () => git(mine, 'rev-parse', 'HEAD').toString().trim();
  const older = name();
  commit(mine, 'a.txt', 'two', 'Newer');
  ship();
  assert.equal(markTested(mine, older), false);
  assert.equal(markTested(mine, name()), false, 'twice the same');
  assert.match(await update(theirs), /^Updated/);
});

test('a version that did not work here is left out, and the one after it is not', async (t) => {
  const { mine, theirs, commit, ship, read, git } = setup(t);
  const running = await version(theirs);
  commit(mine, 'a.txt', 'two', 'Does not work on this TV');
  ship();
  itFails(theirs, git(mine, 'rev-parse', 'HEAD').toString().trim());
  assert.deepEqual(await newer(theirs, running), []);
  assert.match(await update(theirs), /did not work on this TV/);
  assert.equal(read(theirs, 'a.txt'), 'one');
  commit(mine, 'a.txt', 'three', 'Fixed');
  ship();
  assert.match(await update(theirs), /^Updated/);
  assert.equal(read(theirs, 'a.txt'), 'three');
});
