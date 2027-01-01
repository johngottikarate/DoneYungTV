// Says which version passed every test, so every TV gets it. GitHub runs this by itself: see .github/workflows/test.yml.
//   node tools/mark-tested.js <commit>
//
// It's one line in a file, in the branch "tested". That branch has nothing else in it and isn't for working on.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAME } from '../public/brand.js';

const EMAIL = 'noreply@users.noreply.github.com';
const WHO = { GIT_AUTHOR_NAME: NAME, GIT_AUTHOR_EMAIL: EMAIL, GIT_COMMITTER_NAME: NAME, GIT_COMMITTER_EMAIL: EMAIL };

/** False if TVs already get this version, or a newer one. */
export function markTested(dir, commit) {
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('Give the whole name of a commit, 40 letters and numbers.');
  const options = { cwd: dir, encoding: 'utf8', env: { ...process.env, ...WHO } };
  const git = (args, input = '') => execFileSync('git', args, { ...options, input }).trim();
  const does = (...args) => {
    try { execFileSync('git', args, { ...options, stdio: 'ignore' }); return true; } catch { return false; }
  };
  const branch = 'refs/remotes/origin/tested';
  const before = does('fetch', '--quiet', 'origin', `+tested:${branch}`) ? git(['rev-parse', branch]) : null; // null: the first
  // The tests of an older version can be ready later. It only ever goes forwards.
  if (before && does('merge-base', '--is-ancestor', commit, git(['show', `${before}:version`]))) return false;
  const file = git(['hash-object', '-w', '--stdin'], `${commit}\n`);
  const tree = git(['mktree'], `100644 blob ${file}\tversion\n`);
  const made = git(['commit-tree', tree, ...(before ? ['-p', before] : []), '-m', `${commit.slice(0, 7)} passed every test`]);
  git(['push', '--quiet', 'origin', `${made}:refs/heads/tested`]);
  return true;
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const commit = process.argv[2] ?? '';
  const short = commit.slice(0, 7);
  const news = markTested(process.cwd(), commit);
  console.log(news ? `Every TV gets ${short} now.` : `TVs already have ${short}, or something newer.`);
}
