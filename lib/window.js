// Opens the TV in a window of its own: Chrome or Edge without tabs or an address bar.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const places = () => {
  if (process.platform === 'darwin') {
    return ['Google Chrome', 'Microsoft Edge'].map((name) => `/Applications/${name}.app/Contents/MacOS/${name}`);
  }
  if (process.platform !== 'win32') return ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge'];
  const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const apps = ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'];
  return apps.flatMap((app) => roots.map((root) => join(root, app)));
};

/**
 * How to open the window: as you left it. The page keeps its size and place (see public/app.js), and
 * lib/saved.js puts that in .cache/saved.json. Chrome can remember this too, but not with a long folder path.
 */
export function windowArgs(dir) {
  let left = {};
  try {
    const saved = JSON.parse(readFileSync(join(dir, '.cache', 'saved.json'), 'utf8'));
    left = JSON.parse(saved['oldschool-tv-window']) ?? {};
  } catch { /* the first time */ }
  const { width, height, x, y, full } = left;
  const between = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
  const sizeIsFine = between(width, 320, 8000) && between(height, 240, 8000);
  const args = [sizeIsFine ? `--window-size=${width},${height}` : '--window-size=1120,880'];
  if (between(x, -20000, 20000) && between(y, -20000, 20000)) args.push(`--window-position=${x},${y}`); // below 0 is a screen to the left
  if (full === true) args.push('--start-fullscreen');
  return args;
}

/**
 * Where Chrome keeps the window's own things. On Windows a file's whole path can only be about 260
 * characters. In a folder with a long path Chrome can't make its storage, and the window stays gray for
 * 6 seconds at every start. So then it gets a short place. What you saved comes back from saved.json.
 */
const LONGEST = 120; // Chrome's own names in there can be almost 140 more
export function profileFolder(dir, local = process.platform === 'win32' ? process.env.LOCALAPPDATA : undefined) {
  const here = join(dir, '.cache', 'window');
  if (!local || here.length <= LONGEST) return here;
  const copy = createHash('sha256').update(resolve(dir).toLowerCase()).digest('hex').slice(0, 8); // every copy of the TV its own
  return join(local, 'TV window', copy);
}

/** False if there is no browser to do it with. */
export function openWindow(url, dir) {
  const browser = process.env.TV_BROWSER || places().find(existsSync);
  if (!browser) return false;
  const args = [
    `--app=${url}`,
    `--user-data-dir=${profileFolder(dir)}`, // its own profile, so the setting below applies and yours is left alone
    '--autoplay-policy=no-user-gesture-required', // sound from the first second
    // Only a TV: no accounts, no add-ons.
    '--disable-sync', '--disable-extensions', '--disable-features=msImplicitSignin,msEdgeImplicitSignin',
    '--no-first-run', '--no-default-browser-check', '--disable-background-mode',
    ...windowArgs(dir),
    ...(process.env.TV_BROWSER_ARGS?.split(' ') ?? []),
  ];
  const failed = (err) => console.error(`Could not open the window: ${err.message}`);
  spawn(browser, args, { detached: true, stdio: 'ignore' }).on('error', failed).unref();
  return true;
}
