// Puts a version on GitHub, with its part of CHANGELOG.md as the text:  npm run release
// Do this once the new number is in main. See "Versions" in HANDOFF.md.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

/** All versions in CHANGELOG.md, newest first: [{ version, notes }]. */
export function versionsIn(text) {
  return text.replaceAll('\r\n', '\n').split(/^## /m).slice(1).map((part) => {
    const [title, ...notes] = part.split('\n');
    return { version: title.split(' ')[0], notes: notes.join('\n').trim() };
  });
}

function release() {
  const stop = (text) => { console.error(text); process.exit(1); };
  const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: root, encoding: 'utf8', windowsHide: true }).trim();
  const { version } = JSON.parse(readFileSync(`${root}/package.json`, 'utf8'));
  const printName = "import { NAME } from './public/brand.js'; console.log(JSON.stringify({ NAME }))";
  const { NAME } = JSON.parse(run(process.execPath, '--input-type=module', '-e', printName));
  const versions = versionsIn(readFileSync(`${root}/CHANGELOG.md`, 'utf8'));
  const { notes } = versions.find((v) => v.version === version) ?? stop(`CHANGELOG.md says nothing about ${version} yet.`);
  const tag = `v${version}`;

  run('git', 'fetch', '--quiet', '--tags', 'origin', 'main');
  const commit = run('git', 'rev-parse', 'HEAD');
  if (run('git', 'status', '--porcelain', '--untracked-files=no')) stop('There are changes here that are not in a commit yet.');
  if (commit !== run('git', 'rev-parse', 'FETCH_HEAD')) stop('This is not what is in main. Put it in main first, or run git pull.');
  if (run('git', 'tag', '--list', tag)) {
    stop(`${tag} is already out. Give package.json the next number, and write what's new in CHANGELOG.md.`);
  }
  console.log('Running the tests...');
  try { run(process.execPath, '--test'); } catch { stop('Not released: npm test fails.'); }
  if (process.argv.includes('--check')) return console.log(`${tag} is ready to go out:\n\n${notes}`);
  console.log(run('gh', 'release', 'create', tag, '--target', commit, '--title', `${NAME} ${version}`, '--notes', notes));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) release();
