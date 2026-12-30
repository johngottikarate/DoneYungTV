// Puts things on the Windows desktop: the app, and the cloud folder we share.
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Values travel in environment variables, so no path can be mistaken for code.
const SCRIPT = `
$ErrorActionPreference = 'Stop'
$folder = if ($env:TV_SHORTCUT_DIR) { $env:TV_SHORTCUT_DIR } else { [Environment]::GetFolderPath('Desktop') }
$link = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $folder ($env:LINK_NAME + '.lnk')))
$link.TargetPath = $env:LINK_TARGET
$link.Description = $env:LINK_NAME
if ($env:LINK_HOME) {
  $link.Arguments = '"' + (Join-Path $env:LINK_HOME 'start.js') + '" --background'
  $link.WorkingDirectory = $env:LINK_HOME
  $link.IconLocation = (Join-Path $env:LINK_HOME 'public\\icon.ico') + ',0'
  $link.WindowStyle = 7
}
$link.Save()`;

function makeLink(name, target, home = '') {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, LINK_NAME: name, LINK_TARGET: target, LINK_HOME: home };
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SCRIPT], { env, windowsHide: true, timeout: 20000 }, (err) => (err ? reject(new Error('Could not add it. Try: npm run shortcut')) : resolve()));
  });
}

export const makeShortcut = (dir) => makeLink('Oldschool UI', process.execPath, dir.replace(/[\\/]$/, ''));

/** Runs `make` once for each new `value`. If you delete something from your desktop, it stays deleted. */
async function once(dir, key, value, make) {
  const note = join(dir, '.cache', 'shortcut.json');
  const made = JSON.parse(await readFile(note, 'utf8').catch(() => '{}')) ?? {};
  if (made[key] === value) return false;
  await make();
  await mkdir(join(dir, '.cache'), { recursive: true });
  await writeFile(note, JSON.stringify({ ...made, [key]: value }));
  return true;
}

export const shortcutOnce = async (dir) => ['ok', await once(dir, 'dir', dir, () => makeShortcut(dir)) ? 'Added to your desktop' : 'Already set up'];

/** The folder for this person's own shows. See installed.js. */
export const showsOnce = (dir, folder) => once(dir, 'shows', folder, () => makeLink('My TV Shows', folder));

/** The shared cloud folder, as a folder on the desktop to drop mp4s in. */
export const folderOnce = (dir, folder) => once(dir, 'cloud', folder, () => makeLink('Oldschool TV', folder));
