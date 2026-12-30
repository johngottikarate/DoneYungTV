// Gets the newest version from GitHub, so everyone runs the same build.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { updateInstalled } from './update-installed.js';

/**
 * Fast-forwards the main branch. It never merges, and never touches local changes:
 * if git can't move cleanly ahead, the version on disk stays as it is.
 * Always resolves, with a line or more to show the user.
 */
export async function update(dir, { timeout = 20000 } = {}) {
  const git = (...args) => new Promise((resolve, reject) => {
    const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', LC_ALL: 'C' };
    execFile('git', args, { cwd: dir, timeout, env, windowsHide: true }, (err, stdout, stderr) => {
      if (err) reject(Object.assign(err, { stderr })); else resolve(stdout.trimEnd());
    });
  });
  if (existsSync(join(dir, 'installed.json'))) return updateInstalled(dir);
  if (!existsSync(join(dir, '.git'))) return 'No updates: this copy was not made with git clone.';
  try {
    const branch = await git('rev-parse', '--abbrev-ref', 'HEAD');
    if (branch !== 'main') return `No updates: you're on the branch "${branch}", not main.`;
    const before = await git('rev-parse', 'HEAD');
    await git('fetch', '--quiet', 'origin', 'main');
    await git('merge', '--ff-only', '--quiet', 'FETCH_HEAD');
    const news = await git('log', '--format=  - %s', `${before}..HEAD`);
    return news ? `Updated to the newest version:\n${news}` : 'You have the newest version.';
  } catch (err) {
    if (err.code === 'ENOENT') return 'No updates: git is not installed.';
    if (/would be overwritten/.test(err.stderr)) return 'Not updated: you changed a file that the update also changes. Commit your changes, then run git pull.';
    if (/not possible to fast-forward|diverging/i.test(err.stderr)) return 'Not updated: you have commits that are not on GitHub yet. Run git pull to combine them.';
    return 'Not updated: could not reach GitHub. Starting the version you have.';
  }
}
