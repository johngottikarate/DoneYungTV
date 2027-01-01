// Gets the newest version from GitHub, so everyone runs the same build. Only one that passed every test there: which one
// that is, is in the branch "tested" (.github/workflows/test.yml puts it there).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { gitIn } from './git.js';
import { isBad, SHA } from './good-version.js';
import { newerInstalled, SKIPPED, updateInstalled, versionInstalled } from './update-installed.js';

const isInstalled = (dir) => existsSync(join(dir, 'installed.json'));

/** Looking for an update and getting one at the same moment would be in each other's way, so they take turns. */
let last = Promise.resolve();
function inTurn(job) {
  const mine = last.then(job);
  last = mine.catch(() => {});
  return mine;
}

/** The newest version in main that passed the tests. */
async function tested(git) {
  await inTurn(() => git('fetch', '--quiet', 'origin', ...['main', 'tested'].map((name) => `+${name}:refs/remotes/origin/${name}`)));
  const commit = (await git('show', 'refs/remotes/origin/tested:version')).trim();
  if (!SHA.test(commit)) throw new Error('odd answer');
  await git('merge-base', '--is-ancestor', commit, 'refs/remotes/origin/main'); // fails if it isn't in main
  return commit;
}

/** The version on disk, or null if this copy doesn't get updates. */
export async function version(dir) {
  if (isInstalled(dir)) return versionInstalled(dir);
  const git = gitIn(dir);
  try {
    const branch = await git('rev-parse', '--abbrev-ref', 'HEAD');
    return branch === 'main' ? await git('rev-parse', 'HEAD') : null;
  } catch { return null; }
}

/** Notes and tests don't change anything on the TV, so nobody has to restart for them. */
export const matters = (files) => files.some((f) => !/\.md$|^(test|tools|docs|\.[^/]*)(\/|$)/.test(f));

/**
 * What is tested in main since `since`, newest first: a line for each change. Only looks, changes nothing.
 * Empty if there's nothing you would notice, or no answer.
 */
export async function newer(dir, since, options = {}) {
  try {
    if (isInstalled(dir)) return await newerInstalled(dir, since, matters, options);
    const git = gitIn(dir);
    const newest = await tested(git);
    if (isBad(dir, newest)) return [];
    await git('merge-base', '--is-ancestor', since, newest); // fails if this copy has work of its own
    const files = await git('diff', '--name-only', since, newest);
    if (!matters(files.split('\n').filter(Boolean))) return [];
    return (await git('log', '--no-merges', '--format=%s', `${since}..${newest}`)).split('\n').filter(Boolean);
  } catch { return []; }
}

/**
 * Fast-forwards the main branch. It never merges, and never touches local changes:
 * if git can't move cleanly ahead, the version on disk stays as it is.
 * Always resolves, with a line or more to show the user.
 */
export async function update(dir, { timeout = 20000 } = {}) {
  const git = gitIn(dir, timeout);
  if (isInstalled(dir)) return updateInstalled(dir);
  if (!existsSync(join(dir, '.git'))) return 'No updates: this copy was not made with git clone.';
  try {
    const branch = await git('rev-parse', '--abbrev-ref', 'HEAD');
    if (branch !== 'main') return `No updates: you're on the branch "${branch}", not main.`;
    const before = await git('rev-parse', 'HEAD');
    const newest = await tested(git);
    if (isBad(dir, newest)) return SKIPPED;
    await git('merge', '--ff-only', '--quiet', newest);
    const news = await git('log', '--format=  - %s', `${before}..HEAD`);
    return news ? `Updated to the newest version:\n${news}` : 'You have the newest version.';
  } catch (err) {
    if (err.code === 'ENOENT') return 'No updates: git is not installed.';
    if (/would be overwritten/.test(err.stderr)) {
      return 'Not updated: you changed a file that the update also changes. Commit your changes, then run git pull.';
    }
    if (/not possible to fast-forward|diverging/i.test(err.stderr)) {
      return 'Not updated: you have commits that are not on GitHub yet. Run git pull to combine them.';
    }
    return 'Not updated: could not reach GitHub. Starting the version you have.';
  }
}
