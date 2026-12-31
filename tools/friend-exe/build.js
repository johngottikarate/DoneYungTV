// Makes "dist/<name of the app> Setup.exe", one file to send to a friend:
//   npm run friend -- https://drive.google.com/drive/folders/...
//
// It has Node.js, the TV as it is in the last commit, and the link to our shared folder.
// Whoever has the file has that link, so send it to friends only. dist/ is never committed.
// Windows only. It needs nothing extra: the C# compiler and tar come with Windows.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAME } from '../../public/brand.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const HERE = fileURLToPath(new URL('.', import.meta.url));
const WINDOWS = process.env.SystemRoot ?? 'C:\\Windows';
const TAR = join(WINDOWS, 'System32', 'tar.exe');
const CSC = join(WINDOWS, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
const stop = (text) => { console.error(text); process.exit(1); };

const invite = (process.argv[2] ?? '').replace(/[?#].*$/, '');
if (!/^https:\/\/drive\.google\.com\/drive\/folders\/[\w-]{10,100}$/.test(invite)) {
  stop('Give the link to the shared Google Drive folder: npm run friend -- https://drive.google.com/drive/folders/...');
}
if (process.platform !== 'win32' || process.arch !== 'x64') stop('This only works on 64-bit Windows.');

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD');
if (git('status', '--porcelain')) console.warn('Note: changes that are not committed are left out.');

const work = mkdtempSync(join(tmpdir(), 'friend-exe-'));
try {
  const payload = join(work, 'payload');
  const app = join(payload, 'app');
  mkdirSync(app, { recursive: true });
  git('archive', '--format=tar', '-o', join(work, 'app.tar'), commit, 'lib', 'public', 'stations', 'package.json', 'server.js', 'start.js');
  execFileSync(TAR, ['-xf', join(work, 'app.tar'), '-C', app]);
  writeFileSync(join(app, 'installed.json'), JSON.stringify({ commit, invite }));
  copyFileSync(process.execPath, join(payload, 'node.exe'));
  // Node.js asks for this to come along.
  const license = await fetch(`https://raw.githubusercontent.com/nodejs/node/${process.version}/LICENSE`);
  if (!license.ok) stop('Could not get the Node.js license. Is there internet?');
  writeFileSync(join(payload, 'Node.js LICENSE.txt'), await license.text());

  execFileSync(TAR, ['-a', '-cf', join(work, 'payload.zip'), '-C', payload, 'app', 'node.exe', 'Node.js LICENSE.txt']);
  writeFileSync(join(work, 'build.txt'), `${commit} ${Date.now()}`);
  writeFileSync(join(work, 'Brand.cs'), `\uFEFFstatic class Brand { public const string Name = ${JSON.stringify(NAME)}; }`);
  const out = join(ROOT, 'dist', `${NAME} Setup.exe`);
  mkdirSync(dirname(out), { recursive: true });
  rmSync(out, { force: true });
  execFileSync(CSC, [
    '/nologo', '/target:winexe', '/platform:x64', '/optimize+',
    `/out:${out}`,
    `/win32icon:${join(ROOT, 'public', 'icon.ico')}`,
    '/r:System.Windows.Forms.dll', '/r:System.Drawing.dll', '/r:System.IO.Compression.dll',
    `/resource:${join(work, 'payload.zip')},payload.zip`,
    `/resource:${join(work, 'build.txt')},build.txt`,
    join(HERE, 'Launcher.cs'),
    join(work, 'Brand.cs'),
  ], { stdio: 'inherit' });
  console.log(`Made ${out} (${Math.round(statSync(out).size / 1e6)} MB), version ${commit.slice(0, 7)}.`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
