// Updates for a TV that came as an .exe, on a PC without git: it gets our main branch as a zip.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Our project's number on GitHub. Unlike its name, that never changes, so we can rename the project,
// and nobody can take the old name and send updates to our TVs.
const FROM = 'https://api.github.com/repositories/1517313285';
const SKIP = new Set(['media', 'test', 'tools', 'docs', 'installed.json']); // not needed to watch TV
const SHA = /^[0-9a-f]{40}$/;

const unzip = (file, to) => new Promise((resolve, reject) => {
  const tar = process.platform === 'win32' ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  execFile(tar, ['-xf', file, '-C', to], { windowsHide: true, timeout: 60000 }, (err) => (err ? reject(err) : resolve()));
});

const getFrom = (timeout) => async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeout), headers: { 'User-Agent': 'tv-update' } });
  if (!res.ok) throw new Error(`${res.status}`);
  return res;
};
const lines = (commits) => commits.map((c) => c.commit.message.split('\n')[0]).filter((m) => !m.startsWith('Merge ')).reverse();

export const versionInstalled = (dir) => readFile(join(dir, 'installed.json'), 'utf8').then((s) => { const { commit } = JSON.parse(s); return SHA.test(commit) ? commit : null; }).catch(() => null);

/** Like newer() in update.js. */
export async function newerInstalled(since, matters, { from = FROM, timeout = 20000 } = {}) {
  const { status, commits = [], files = [] } = await (await getFrom(timeout)(`${from}/compare/${since}...main`)).json();
  return status === 'ahead' && matters(files.map((f) => f.filename)) ? lines(commits) : [];
}

/** Like update() in update.js: always resolves, with a line or more to show. */
export async function updateInstalled(dir, { from = FROM, timeout = 20000 } = {}) {
  const note = join(dir, 'installed.json');
  const busy = join(dir, '.cache', 'updating'); // left behind if it's cut off halfway: the .exe then puts everything back
  const temp = join(dir, '.cache', 'update');
  const get = getFrom(timeout);
  try {
    const installed = JSON.parse(await readFile(note, 'utf8'));
    if (!SHA.test(installed.commit)) return 'No updates: this copy does not know its own version.';
    const { status, commits = [] } = await (await get(`${from}/compare/${installed.commit}...main`)).json();
    // Only ever forwards. "behind" or "diverged" is a copy made from something that isn't in main yet.
    if (status !== 'ahead' || !commits.length) return 'You have the newest version.';
    const newest = commits.at(-1).sha;
    if (!SHA.test(newest)) throw new Error('odd answer');

    await rm(temp, { recursive: true, force: true });
    await mkdir(join(temp, 'new'), { recursive: true });
    await writeFile(join(temp, 'new.zip'), Buffer.from(await (await get(`${from}/zipball/${newest}`)).arrayBuffer()));
    await unzip(join(temp, 'new.zip'), join(temp, 'new'));
    const [top] = await readdir(join(temp, 'new'));
    const fresh = join(temp, 'new', top);
    if (!['start.js', 'server.js', 'package.json', 'public/index.html'].every((f) => existsSync(join(fresh, f)))) throw new Error('not complete');

    await writeFile(busy, newest);
    for (const entry of await readdir(fresh, { withFileTypes: true })) {
      if (SKIP.has(entry.name) || /^\.|\.md$/.test(entry.name)) continue;
      await cp(join(fresh, entry.name), join(dir, entry.name), { recursive: true, force: true });
      if (!entry.isDirectory()) continue;
      const wanted = new Set(await readdir(join(fresh, entry.name), { recursive: true }));
      for (const old of await readdir(join(dir, entry.name), { recursive: true })) if (!wanted.has(old)) await rm(join(dir, entry.name, old), { recursive: true, force: true });
    }
    await writeFile(note, JSON.stringify({ ...installed, commit: newest }));
    await rm(busy, { force: true });
    const news = lines(commits).slice(0, 8);
    return `Updated to the newest version:\n${news.map((m) => `  - ${m}`).join('\n')}`;
  } catch {
    return 'Not updated: could not get it from GitHub. Starting the version you have.';
  } finally {
    await rm(temp, { recursive: true, force: true }).catch(() => {});
  }
}
