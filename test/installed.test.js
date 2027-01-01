import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { makeShows, readInstalled } from '../lib/installed.js';
import { scanMedia } from '../lib/scan.js';
import { goBack } from '../lib/go-back.js';
import { isBad, itFails, itWorks } from '../lib/good-version.js';
import { updateInstalled } from '../lib/update-installed.js';
import { newer, version } from '../lib/update.js';

const [OLD, NEW] = ['a'.repeat(40), 'b'.repeat(40)];
const INVITE = 'https://drive.google.com/drive/folders/abcdefghij_K-lmnop';
const TAR = process.platform === 'win32' ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';

async function put(dir, files) {
  for (const [name, text] of Object.entries(files)) { await mkdir(dirname(join(dir, name)), { recursive: true }); await writeFile(join(dir, name), text); }
}
/** An installed TV, and a pretend GitHub with a newer version. */
async function setup(t, { answer, files, tested = NEW }) {
  const root = await mkdtemp(join(tmpdir(), 'installed-'));
  const tv = join(root, 'tv');
  await put(tv, { 'start.js': 'old', 'server.js': 'old', 'package.json': '{}', 'public/index.html': 'old', 'public/gone.js': 'old', 'stations/750 Gone.json': '{}', '.cache/settings.json': 'mine', 'installed.json': JSON.stringify({ commit: OLD, invite: INVITE }) });
  await put(join(root, 'zip'), Object.fromEntries(Object.entries(files).map(([name, text]) => [`oldschool-ui-${NEW}/${name}`, text])));
  execFileSync(TAR, ['-a', '-cf', join(root, 'new.zip'), '-C', join(root, 'zip'), `oldschool-ui-${NEW}`]);
  const asked = [];
  const hub = createServer(async (req, res) => { asked.push(req.url); if (req.url.startsWith('/contents/')) res.end(JSON.stringify({ content: Buffer.from(`${tested}\n`).toString('base64') })); else if (req.url.startsWith('/zipball/')) res.end(await readFile(join(root, 'new.zip'))); else if (answer) res.end(JSON.stringify(answer)); else res.writeHead(500).end(); });
  await new Promise((done) => hub.listen(0, '127.0.0.1', done));
  t.after(async () => { hub.close(); await rm(root, { recursive: true, force: true, maxRetries: 5 }); });
  const url = `http://127.0.0.1:${hub.address().port}`;
  return { tv, url, asked, go: () => updateInstalled(tv, { from: url }), read: (file) => readFile(join(tv, file), 'utf8') };
}
const NEWER = { 'start.js': 'new', 'server.js': 'new', 'package.json': '{}', 'public/index.html': 'new', 'public/extra/more.js': 'new', 'stations/751 Here.json': '{}', 'test/a.test.js': 'x', 'CHANGELOG.md': 'new', 'HANDOFF.md': 'x' };
const AHEAD = { status: 'ahead', commits: [{ sha: OLD.replace('a', 'c'), commit: { message: 'First\n\nMore words' } }, { sha: NEW, commit: { message: 'Second' } }] };

test('an installed TV that is on hears about an update', async (t) => {
  for (const [files, news] of [[['public/app.js'], ['Second', 'First']], [['HANDOFF.md'], []]]) {
    const { tv, url } = await setup(t, { answer: { ...AHEAD, files: files.map((filename) => ({ filename })) }, files: NEWER });
    assert.equal(await version(tv), OLD);
    assert.deepEqual(await newer(tv, OLD, { from: url }), news);
  }
  const down = await setup(t, { answer: null, files: NEWER });
  assert.deepEqual(await newer(down.tv, OLD, { from: down.url }), []);
});

test('an installed TV updates without git, and keeps what is yours', async (t) => {
  const { tv, asked, go, read } = await setup(t, { answer: AHEAD, files: NEWER });
  assert.equal(await go(), 'Updated to the newest version:\n  - Second\n  - First');
  assert.deepEqual(asked, ['/contents/version?ref=tested', `/compare/${OLD}...${NEW}`, `/zipball/${NEW}`]);
  for (const file of ['start.js', 'server.js', 'public/index.html', 'public/extra/more.js']) assert.equal(await read(file), 'new', file);
  assert.deepEqual(await readdir(join(tv, 'stations')), ['751 Here.json'], 'a channel we removed is gone');
  assert.equal(existsSync(join(tv, 'public/gone.js')), false);
  assert.equal(existsSync(join(tv, 'test')), false);
  assert.equal(await read('CHANGELOG.md'), 'new', 'the mail');
  assert.equal(existsSync(join(tv, 'HANDOFF.md')), false);
  assert.equal(await read('.cache/settings.json'), 'mine');
  assert.deepEqual(JSON.parse(await read('installed.json')), { commit: NEW, invite: INVITE });
  assert.deepEqual(await readdir(join(tv, '.cache')), ['settings.json']);
});

test('an installed TV goes back to the version that worked, without internet, and skips the bad one', async (t) => {
  const { tv, url, go, read } = await setup(t, { answer: { ...AHEAD, files: [{ filename: 'server.js' }] }, files: NEWER });
  assert.equal(await goBack(tv, OLD), null, 'nothing to go back to yet');
  itWorks(tv, OLD);
  assert.match(await go(), /^Updated/);
  assert.match(await goBack(tv, NEW), /^Went back/);
  for (const file of ['start.js', 'server.js', 'public/index.html', 'public/gone.js']) assert.equal(await read(file), 'old', file);
  assert.equal(existsSync(join(tv, 'public/extra/more.js')), false);
  assert.deepEqual(await readdir(join(tv, 'stations')), ['750 Gone.json']);
  assert.deepEqual(JSON.parse(await read('installed.json')), { commit: OLD, invite: INVITE });
  assert.equal(await read('.cache/settings.json'), 'mine');
  assert.equal(existsSync(join(tv, '.cache', 'updating')), false);
  assert.ok(isBad(tv, NEW));
  assert.match(await go(), /did not work on this TV/);
  assert.deepEqual(await newer(tv, OLD, { from: url }), []);
});

test('an installed TV keeps the last version that worked, not one that never proved it', async (t) => {
  const { tv, go, read } = await setup(t, { answer: AHEAD, files: NEWER });
  itWorks(tv, 'e'.repeat(40)); // an older one, and this one never opened the TV
  assert.match(await go(), /^Updated/);
  assert.equal(await goBack(tv, NEW), null, 'there is no copy of the older one');
  assert.equal(await read('server.js'), 'new');
  itFails(tv, NEW);
  itWorks(tv, NEW); // it works after all
  assert.equal(isBad(tv, NEW), false);
});

test('it only goes forwards, and a bad answer or half a version changes nothing', async (t) => {
  for (const [answer, files, says] of [
    [{ status: 'identical', commits: [] }, NEWER, /newest version/],
    [{ status: 'behind', commits: [] }, NEWER, /newest version/],
    [{ status: 'diverged', commits: AHEAD.commits }, NEWER, /newest version/],
    [null, NEWER, /^Not updated/],
    [AHEAD, { 'start.js': 'new' }, /^Not updated/],
  ]) {
    const { go, read } = await setup(t, { answer, files });
    assert.match(await go(), says);
    assert.equal(await read('start.js'), 'old');
    assert.equal(JSON.parse(await read('installed.json')).commit, OLD);
  }
});

test('the invite has to be a Google Drive folder', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'invite-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  assert.equal(readInstalled(dir), null);
  for (const [invite, ok] of [[INVITE, true], ['https://example.com/drive/folders/abcdefghijk', false], [`${INVITE}" & calc`, false], [undefined, false]]) {
    await writeFile(join(dir, 'installed.json'), JSON.stringify({ commit: OLD, invite }));
    assert.equal(readInstalled(dir).invite, ok ? invite : null);
  }
});

test('your own shows: the folder is made once, and folders need no number', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'shows-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const shows = join(dir, 'My TV Shows');
  await makeShows(shows);
  await writeFile(join(shows, 'How to add shows.txt'), 'my notes');
  await makeShows(shows);
  assert.equal(await readFile(join(shows, 'How to add shows.txt'), 'utf8'), 'my notes');
  await mkdir(join(shows, 'Some Show'));
  await writeFile(join(shows, 'Some Show', 'broken.mp4'), 'not a video');
  assert.match((await scanMedia(shows, null, [], { anyName: true })).warnings.join(), /broken\.mp4: could not read/, 'it looked inside');
  assert.match((await scanMedia(shows, null)).warnings.join(), /Skipped folder "Some Show"/);
});
