// start.js with versions that don't work, in a real git copy. The server here is a pretend one, so this is quick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { versionsOf } from '../lib/good-version.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ON = "process.send({ url: 'http://localhost:1' });";
const STAY = 'setInterval(() => {}, 1000);';
const say = (what) => `console.log('${what}', process.env.TV_NEWS);`;
const GOOD = `${say('good')} ${ON} process.send({ page: true }); process.send({ works: 'tv' }); ${STAY}`;

/** A TV with a version that worked, and after it one that has `broken`. */
function setup(t, broken, { start = null, proven = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'safety-net-'));
  const [hub, tv] = [join(root, 'hub'), join(root, 'tv')];
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: tv, encoding: 'utf8', stdio: 'pipe' }).trim();
  const put = (file, text) => writeFileSync(join(tv, file), text);
  const commit = (message) => { git('add', '.'); git('commit', '-qm', message); git('push', '-q', 'origin', 'main'); return git('rev-parse', 'HEAD'); };
  mkdirSync(tv);
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', hub]);
  git('init', '-q', '-b', 'main');
  git('config', 'core.autocrlf', 'false');
  git('remote', 'add', 'origin', hub);
  for (const part of ['lib', 'public/brand.js', 'start.js', 'package.json']) cpSync(join(ROOT, part), join(tv, part), { recursive: true });
  put('.gitignore', '.cache/\n');
  put('server.js', GOOD);
  const good = commit('Works');
  mkdirSync(join(tv, '.cache'));
  if (proven) put('.cache/versions.json', JSON.stringify({ good }));
  put('server.js', `${broken} // new`);
  if (start !== null) put('start.js', start);
  const bad = commit('Does not work');
  const kids = [];
  t.after(() => { for (const kid of kids) kid.stop(); rmSync(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }); });
  /** Starts it, until it says `until` or stops by itself. Gives everything it said. */
  const run = (until) => new Promise((done) => {
    const kid = spawn(process.execPath, ['start.js'], { cwd: tv, env: { ...process.env, TV_PATIENCE: '700' } });
    let text = '';
    kid.stop = () => { if (kid.exitCode === null && process.platform === 'win32') try { execFileSync('taskkill', ['/PID', String(kid.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } kid.kill(); };
    kids.push(kid);
    const heard = (part) => { text += part; if (until?.test(text)) setTimeout(() => { kid.stop(); done(text); }, 300); };
    kid.stdout.on('data', heard);
    kid.stderr.on('data', heard);
    kid.on('exit', () => done(text));
  });
  return { tv, git, put, good, bad, run, now: () => git('rev-parse', 'HEAD') };
}

const BROKEN = {
  'it stops right away': "throw new Error('oops');",
  'a file is missing': "import './lib/not-there.js';",
  'it hangs before it is on': STAY,
  'the page stays empty': `${say('bad')} ${ON} process.send({ page: true }); ${STAY}`,
  'the TV does not open from the menu': `${ON} process.send({ page: true }); process.send({ works: 'menu' }); process.send({ fails: true }); ${STAY}`,
};
for (const [what, broken] of Object.entries(BROKEN)) test(`goes back when ${what}`, async (t) => {
  const { tv, good, bad, run, now } = setup(t, broken);
  assert.equal(now(), bad);
  const text = await run(/good Went back/);
  assert.match(text, /good Went back: the newest version did not work/);
  assert.equal(now(), good);
  assert.deepEqual(versionsOf(tv), { good, bad });
  assert.match(readFileSync(join(tv, '.cache', 'went-back.log'), 'utf8'), new RegExp(`from ${bad.slice(0, 7)} to ${good.slice(0, 7)}`));
});

test('goes back after an update whose start.js is broken, before that can lock you out', async (t) => {
  const { git, good, bad, run, now, put } = setup(t, GOOD, { start: 'this is not code' });
  git('reset', '-q', '--hard', good);
  // The old one gets the update while it's on, like with D.
  const old = `import { execFileSync } from 'node:child_process';
    if (process.env.TV_NEWS) { console.log('after', process.env.TV_NEWS); ${ON} ${STAY} } else {
      execFileSync('git', ['checkout', '-q', '--', 'server.js']); execFileSync('git', ['merge', '-q', '--ff-only', '${bad}']);
      process.send({ news: 'Updated' }); setTimeout(() => process.exit(75), 200); }`;
  put('server.js', old);
  const text = await run(/after .+|good .+/);
  assert.match(text, /Went back/);
  assert.equal(now(), good);
});

test('a new version that works stays, and becomes the one to go back to', async (t) => {
  const { tv, bad: newer, run, now } = setup(t, GOOD);
  await run(/good/);
  assert.equal(now(), newer);
  assert.deepEqual(versionsOf(tv), { good: newer });
});

test('a menu that works is no reason to go back, but the version has to open the TV to count as good', async (t) => {
  const { tv, good, bad: newer, run, now } = setup(t, `${ON} process.send({ page: true }); process.send({ works: 'menu' }); setTimeout(() => { ${say('still on')} }, 1800); ${STAY}`);
  await run(/still on/);
  assert.equal(now(), newer);
  assert.deepEqual(versionsOf(tv), { good });
});

test('your own work is never touched, and neither is a TV with nothing to go back to', async (t) => {
  const mine = setup(t, BROKEN['it stops right away']);
  mine.put('package.json', '{ "type": "module", "mine": true }');
  assert.match(await mine.run(), /oops/);
  assert.equal(mine.now(), mine.bad);
  assert.match(readFileSync(join(mine.tv, 'package.json'), 'utf8'), /"mine"/);

  const fresh = setup(t, BROKEN['it stops right away'], { proven: false });
  assert.match(await fresh.run(), /oops/);
  assert.equal(fresh.now(), fresh.bad);

  const ahead = setup(t, GOOD);
  ahead.put('server.js', "throw new Error('mine');");
  ahead.git('commit', '-qam', 'Not on GitHub yet');
  const own = ahead.now();
  assert.match(await ahead.run(), /mine/);
  assert.equal(ahead.now(), own);
});
