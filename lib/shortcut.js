// Puts things on the Windows desktop: the app, the cloud folder we share, and your own shows.
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { NAME } from '../public/brand.js';

// Values travel in environment variables, so no path can be mistaken for code.
// With LINK_OLD it's a new name for a link we made before. That one goes, if it's still ours, and
// with LINK_MOVE the new one only comes if the old one was there: what you threw away stays away.
const SCRIPT = `
$ErrorActionPreference = 'Stop'
$folder = if ($env:TV_SHORTCUT_DIR) { $env:TV_SHORTCUT_DIR } else { [Environment]::GetFolderPath('Desktop') }
$shell = New-Object -ComObject WScript.Shell
$arguments = if ($env:LINK_HOME) { '"' + (Join-Path $env:LINK_HOME 'start.js') + '" --background' } else { '' }
$old = $null
if ($env:LINK_OLD) {
  $path = Join-Path $folder ($env:LINK_OLD + '.lnk')
  if (Test-Path -LiteralPath $path) {
    $was = $shell.CreateShortcut($path)
    $ours = if ($env:LINK_HOME) { $was.Arguments -eq $arguments }
      elseif ($env:LINK_WAS) { $was.TargetPath -eq $env:LINK_WAS }
      else { (Split-Path $was.TargetPath -Leaf) -eq $env:LINK_OLD -and -not (Test-Path -LiteralPath $was.TargetPath) } # leads nowhere now
    if ($ours) { $old = $path }
  }
  if ($env:LINK_MOVE -and -not $old) { exit 0 }
}
$link = $shell.CreateShortcut((Join-Path $folder ($env:LINK_NAME + '.lnk')))
$link.TargetPath = $env:LINK_TARGET
$link.Description = $env:LINK_NAME
if ($env:LINK_HOME) {
  $link.Arguments = $arguments
  $link.WorkingDirectory = $env:LINK_HOME
  $link.IconLocation = (Join-Path $env:LINK_HOME 'public\\icon.ico') + ',0'
  $link.WindowStyle = 7
}
$link.Save()
if ($old -and $env:LINK_OLD -ne $env:LINK_NAME) { Remove-Item -LiteralPath $old }`;

function makeLink({ name, target, home = '', old = '', was = '', move = false }) {
  const env = {
    ...process.env,
    LINK_NAME: name,
    LINK_TARGET: target,
    LINK_HOME: home,
    LINK_OLD: old,
    LINK_WAS: was,
    LINK_MOVE: move ? '1' : '',
  };
  return new Promise((resolve, reject) => {
    const args = ['-NoProfile', '-NonInteractive', '-Command', SCRIPT];
    execFile('powershell.exe', args, { env, windowsHide: true, timeout: 20000 }, (err) => {
      if (err) reject(new Error('Could not add it. Try: npm run shortcut')); else resolve();
    });
  });
}

const appLink = (dir) => ({ name: NAME, target: process.execPath, home: dir.replace(/[\\/]$/, '') });
export const makeShortcut = (dir) => makeLink(appLink(dir));

/**
 * Puts a link on the desktop once. If you delete it, it stays deleted. When its name changes, the
 * one that's there is renamed. `value` says what it's for, `first` is the name from before we kept that.
 * Answers 'made', 'renamed' or false.
 */
export function once(...args) {
  const mine = last.then(() => onceNow(...args));
  last = mine.catch(() => {});
  return mine;
}
let last = Promise.resolve(); // one at a time: they share a note, and used to overwrite each other's
async function onceNow(dir, key, value, link, first, make = makeLink) {
  const note = join(dir, '.cache', 'shortcut.json');
  const made = JSON.parse(await readFile(note, 'utf8').catch(() => '{}')) ?? {};
  const name = made[`${key}Name`] ?? first;
  const same = made[key] === value;
  if (same && name === link.name) return false;
  const old = name !== link.name ? { old: name, was: made[key] ?? '' } : {};
  await make({ ...link, ...old, move: same });
  await mkdir(join(dir, '.cache'), { recursive: true });
  await writeFile(note, JSON.stringify({ ...made, [key]: value, [`${key}Name`]: link.name }));
  return same ? 'renamed' : 'made';
}

export async function shortcutOnce(dir) {
  const done = await once(dir, 'dir', dir, appLink(dir), 'Oldschool UI');
  return ['ok', done === 'made' ? 'Added to your desktop' : done ? `Now called ${NAME}` : 'Already set up'];
}

/** The folder for this person's own shows. See installed.js. */
export const showsOnce = (dir, folder) => once(dir, 'shows', folder, { name: 'My TV Shows', target: folder }, 'My TV Shows');

/** The shared cloud folder, as a folder on the desktop to drop mp4s in. It has the folder's own name. */
export const folderOnce = (dir, folder) => once(dir, 'cloud', folder, { name: basename(folder), target: folder }, 'Oldschool TV');
