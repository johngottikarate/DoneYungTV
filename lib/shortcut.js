// Puts a shortcut on the Windows desktop that opens the TV in its own window.
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const SCRIPT = `
$ErrorActionPreference = 'Stop'
$folder = if ($env:TV_SHORTCUT_DIR) { $env:TV_SHORTCUT_DIR } else { [Environment]::GetFolderPath('Desktop') }
$link = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $folder 'Oldschool UI.lnk'))
$link.TargetPath = $env:TV_NODE
$link.Arguments = '"' + (Join-Path $env:TV_HOME 'start.js') + '" --background'
$link.WorkingDirectory = $env:TV_HOME
$link.IconLocation = (Join-Path $env:TV_HOME 'public\\icon.ico') + ',0'
$link.Description = 'Oldschool UI'
$link.WindowStyle = 7
$link.Save()`;

export function makeShortcut(dir) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, TV_HOME: dir.replace(/[\\/]$/, ''), TV_NODE: process.execPath };
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SCRIPT], { env, windowsHide: true, timeout: 20000 }, (err) => (err ? reject(new Error('Could not add it. Try: npm run shortcut')) : resolve()));
  });
}

/** Adds it once per copy of the app. If you delete the shortcut, it stays deleted. */
export async function shortcutOnce(dir) {
  const note = join(dir, '.cache', 'shortcut.json');
  const made = JSON.parse(await readFile(note, 'utf8').catch(() => 'null'));
  if (made?.dir === dir) return ['ok', 'Already set up'];
  await makeShortcut(dir);
  await mkdir(join(dir, '.cache'), { recursive: true });
  await writeFile(note, JSON.stringify({ dir }));
  return ['ok', 'Added to your desktop'];
}
