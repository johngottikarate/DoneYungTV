// A new version doesn't work on this TV? Then this puts back the last one that did. start.js decides when.
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gitIn } from './git.js';
import { itFails, versionsOf } from './good-version.js';
import { putBack } from './update-installed.js';

/** A copy made with git. Work of your own is never touched: then the TV stays as it is, and you see the error. */
async function withGit(dir, now, good) {
  const git = gitIn(dir);
  if (await git('status', '--porcelain', '--untracked-files=no')) return false; // it may well be your own change that fails
  await git('merge-base', '--is-ancestor', now, 'refs/remotes/origin/main'); // these two fail if that isn't so
  await git('merge-base', '--is-ancestor', good, now);
  await git('reset', '--quiet', '--keep', good);
  return true;
}

/** `now` is the version that doesn't work. Gives a line to show, or null if there's nothing to go back to. */
export async function goBack(dir, now) {
  const { good } = versionsOf(dir);
  if (!now || !good || good === now) return null;
  try {
    const installed = existsSync(join(dir, 'installed.json'));
    if (!await (installed ? putBack(dir, good) : withGit(dir, now, good))) return null;
    itFails(dir, now);
    await note(dir, now, good);
    return 'Went back: the newest version did not work on this TV, so you have the one before it.';
  } catch { return null; }
}

/** For finding out later what happened: app.log is a new one at every start. */
async function note(dir, now, good) {
  const file = join(dir, '.cache', 'went-back.log');
  const before = await readFile(file, 'utf8').catch(() => '');
  const line = `${new Date().toISOString()} from ${now.slice(0, 7)} to ${good.slice(0, 7)}`;
  await writeFile(file, `${[...before.split('\n').filter(Boolean).slice(-19), line].join('\n')}\n`);
}
