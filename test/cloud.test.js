import { execFileSync } from 'node:child_process';
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCloud, findFolders, makeFolder } from '../lib/cloud.js';
import { scanMedia } from '../lib/scan.js';
import { nowPlaying } from '../public/schedule.js';

// The cloud's timers don't keep Node.js awake. In the TV the server does that, and Node.js 20 needs it here too.
const awake = setInterval(() => {}, 1000);
after(() => clearInterval(awake));

async function folder(t) {
  const dir = await mkdtemp(join(tmpdir(), 'tv-cloud-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}
const put = async (path, text = 'video') => { await mkdir(join(path, '..'), { recursive: true }); await writeFile(path, text); };

test('finds the folder in your own Drive, or shared with you', async (t) => {
  const g = await folder(t);
  assert.deepEqual(await findFolders([]), { drive: false, folders: [] });
  await mkdir(join(g, 'My Drive'));
  assert.deepEqual(await findFolders([g]), { drive: true, folders: [] });
  await mkdir(join(g, '.shortcut-targets-by-id', 'abc123', 'Oldschool TV'), { recursive: true });
  await mkdir(join(g, '.shortcut-targets-by-id', 'other', 'Homework'), { recursive: true });
  assert.deepEqual((await findFolders([g])).folders, [join(g, '.shortcut-targets-by-id', 'abc123', 'Oldschool TV')]);
  await makeFolder([g]); // there is a shared one already, so don't start a second
  await assert.rejects(stat(join(g, 'My Drive', 'Oldschool TV')));
  await rm(join(g, '.shortcut-targets-by-id'), { recursive: true });
  await makeFolder([g]);
  assert.deepEqual((await findFolders([g])).folders, [join(g, 'My Drive', 'Oldschool TV')]);
});

test('both people get the same channels at the same moment', async (t) => {
  const dir = await folder(t);
  const cloudDir = join(dir, 'cloud');
  for (const n of [1, 2, 4]) await put(join(cloudDir, '753 Spider-Man', `Spider-Man - S01E0${n}.mp4`), `episode ${n}`);
  await put(join(cloudDir, 'Loose One.mp4'));
  await put(join(cloudDir, 'Cartoons', 'x.mp4'));
  await put(join(dir, 'chris', '753 Spider-Man', 'Spider-Man - S01E02.mp4'), 'episode 2');

  const lineup = async (media, name) => {
    let reads = 0;
    const make = () => createCloud({ cacheFile: join(dir, `${name}.json`), find: async () => ({ drive: true, folders: [cloudDir] }), read: async () => { reads++; return 1320; } });
    const cloud = make();
    await cloud.scan();
    await cloud.settled();
    assert.equal(cloud.status.videos, 4);
    assert.equal(cloud.status.unnumbered, 1);
    assert.equal(reads, 4);
    const again = make(); // lengths are remembered, so a restart reads nothing from the cloud
    assert.equal((await again.scan())[0].stations.length, 2);
    assert.equal(reads, 4);
    return scanMedia(media, null, await again.scan());
  };
  const mine = await lineup(join(dir, 'nothing'), 'mine');
  // Chris keeps a copy of one episode on this PC. mp4Duration can't read the fake, so give it as a scan.
  const { scanFolder } = await import('../lib/scan.js');
  const local = await scanFolder(join(dir, 'chris'), { lengthOf: async () => 1320 });
  const both = await scanMedia(join(dir, 'nothing'), null, [local, await scanFolder(cloudDir, { lengthOf: async () => 1320, cloud: true })]);

  assert.deepEqual(mine.stations.map((s) => [s.number, s.name, s.episodes.length]), [[100, 'New Videos', 1], [753, 'Spider-Man', 3]]);
  const [a, b] = [mine, both].map((x) => x.stations.find((s) => s.number === 753));
  assert.deepEqual(a.episodes.map((e) => e.id), b.episodes.map((e) => e.id));
  assert.deepEqual(b.episodes.map((e) => Boolean(e.cloud)), [true, false, true]); // the copy here wins
  for (let time = 1.8e9; time < 1.8e9 + 30000; time += 1000) assert.equal(nowPlaying(a, time).episode.id, nowPlaying(b, time).episode.id);
});

test('a slow or broken cloud never holds up the TV', async (t) => {
  const dir = await folder(t);
  await put(join(dir, 'c', '101 Cartoons', 'a.mp4'));
  await put(join(dir, 'c', '101 Cartoons', 'b.mp4'));
  const find = async () => ({ drive: true, folders: [join(dir, 'c')] });
  const stuck = createCloud({ cacheFile: join(dir, '1.json'), find: () => new Promise(() => {}), patience: 20 });
  assert.deepEqual(await stuck.scan(), []);

  let told = 0;
  let time = 0;
  let up = false;
  const flaky = createCloud({ cacheFile: join(dir, '2.json'), find, now: () => time, changed: () => told++, read: async (path) => { if (!up && path.endsWith('b.mp4')) throw new Error('cloud went away'); return 60; } });
  await flaky.scan();
  await flaky.settled();
  assert.equal(flaky.status.videos, 1);
  assert.ok(told > 0);
  assert.equal(flaky.status.reading, 0);
  up = true;
  time += 61e3; // an unanswered read is tried again later, not written off
  await flaky.scan();
  await flaky.settled();
  assert.equal(flaky.status.videos, 2);
});

test('finds a shared folder that Google Drive does not list yet', async (t) => {
  const g = await folder(t);
  await mkdir(join(g, 'My Drive'));
  const shared = join(g, '.shortcut-targets-by-id', 'abc123', 'Oldschool TV');
  assert.deepEqual(await findFolders([g], ['abc123']), { drive: true, folders: [] });
  await mkdir(shared, { recursive: true });
  assert.deepEqual((await findFolders([g], ['abc123'])).folders, [shared]); // listed and invited is still one folder
});

test('follows the shortcut in My Drive, like a double-click', { skip: process.platform !== 'win32' && 'Windows only' }, async (t) => {
  const g = await folder(t);
  const target = join(g, 'somewhere we never look', 'Oldschool TV');
  await mkdir(join(g, 'My Drive'));
  await mkdir(target, { recursive: true });
  const link = (name, to) => execFileSync('powershell.exe', ['-NoProfile', '-Command', '$l = (New-Object -ComObject WScript.Shell).CreateShortcut($env:AT); $l.TargetPath = $env:TO; $l.Save()'], { env: { ...process.env, AT: join(g, 'My Drive', name), TO: to } });
  link('Oldschool TV (1).lnk', target);
  assert.deepEqual(await findFolders([g]), { drive: true, folders: [target] });
  await rm(target, { recursive: true }); // there, but it can't be opened
  assert.deepEqual(await findFolders([g]), { drive: true, folders: [], shortcut: join(g, 'My Drive', 'Oldschool TV (1).lnk') });
  await rm(join(g, 'My Drive', 'Oldschool TV (1).lnk'));
  link('Homework.lnk', g);
  assert.deepEqual(await findFolders([g]), { drive: true, folders: [] });
});

test('a folder we found counts, also while reading it is slow', async (t) => {
  const dir = await folder(t);
  await put(join(dir, 'c', '101 Cartoons', 'a.mp4'));
  let answer;
  const cloud = createCloud({ cacheFile: join(dir, '1.json'), patience: 200, find: async () => ({ drive: true, folders: [join(dir, 'c')] }), read: () => new Promise((done) => { answer = done; }) });
  await cloud.scan();
  assert.equal(cloud.status.found, true);
  assert.equal(cloud.folder, join(dir, 'c'));
  answer(60);
  await cloud.settled();
});
