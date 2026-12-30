// Opens the TV in a window of its own: Chrome or Edge without tabs or an address bar.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const places = () => {
  if (process.platform === 'darwin') return ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
  if (process.platform !== 'win32') return ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge'];
  const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
  return ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].flatMap((app) => roots.map((root) => join(root, app)));
};

/** False if there is no browser to do it with. */
export function openWindow(url, dir) {
  const browser = process.env.TV_BROWSER || places().find(existsSync);
  if (!browser) return false;
  const args = [
    `--app=${url}`,
    `--user-data-dir=${join(dir, '.cache', 'window')}`, // its own profile, so the setting below applies and yours is left alone
    '--autoplay-policy=no-user-gesture-required', // sound from the first second
    '--disable-sync', '--disable-extensions', '--disable-features=msImplicitSignin,msEdgeImplicitSignin', // only a TV: no accounts, no add-ons
    '--no-first-run', '--no-default-browser-check', '--disable-background-mode', '--window-size=1120,880',
    ...(process.env.TV_BROWSER_ARGS?.split(' ') ?? []),
  ];
  spawn(browser, args, { detached: true, stdio: 'ignore' }).on('error', (err) => console.error(`Could not open the window: ${err.message}`)).unref();
  return true;
}
