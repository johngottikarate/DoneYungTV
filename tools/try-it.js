// Opens this version in a real Chrome that nobody sees, and uses it a little: the main menu, its Settings, and the TV.
//   npm run try          (needs Node.js 22 or newer)
//
// The other tests don't open a window, so they can't notice an empty screen. GitHub runs this after every push.
// It works in a copy, so your own TV and settings aren't touched. Pictures of every step go in dist/try.
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeChrome, connect, freePort, until, wait } from './hidden-window.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PICTURES = join(ROOT, 'dist', 'try');
/** For when something doesn't come: what is there, and the last files that were loaded. */
const STATE = `JSON.stringify({
  works: window.tvWorks, screen: document.querySelector('#tv')?.dataset.screen, menu: document.querySelector('#menu')?.className,
  seconds: performance.now() / 1000, files: performance.getEntriesByType('resource').slice(-6).map((one) => one.name.split('/').pop()),
})`;
async function useIt(page) {
  const name = () => page.see("document.querySelector('#menu .name')?.textContent");
  const step = async (what, check) => {
    try {
      await until(what, check);
    } catch (err) {
      err.message += `\nWhat the page says: ${await page.see(STATE)}\n${page.errors.join('\n')}`;
      throw err;
    } finally { await page.picture(join(PICTURES, `${what.replaceAll(' ', '-')}.png`)); }
    if (page.errors.length) throw new Error(`An error in the page: ${page.errors.join('\n')}`);
    console.log(`Fine: ${what}`);
  };
  await step('the menu', async () => await name() && await page.see('window.tvWorks === true'));
  await page.press('ArrowUp');
  await step('Settings on the ball', async () => await name() === 'Settings');
  await wait(1200); // until the ball is still
  await page.press('Enter');
  await step('Settings of the menu', () => page.see("document.querySelectorAll('#menu-settings button').length > 1"));
  await page.see('location.reload()');
  await wait(1000);
  await step('the menu again', async () => await name() && await page.see('window.tvWorks === true'));
  await page.press('Enter');
  await step('the TV', () => page.see("!document.querySelector('#menu') && window.tvWorks === true"));
  await step('the guide', async () => {
    const screen = await page.see("document.querySelector('#tv').dataset.screen");
    // Any key skips the rest of the checks. Not Enter: when the guide comes just before it, that opens a channel, and the guide is gone.
    if (screen === 'startup') await page.press('ArrowUp');
    return screen === 'guide';
  });
}

const home = mkdtempSync(join(tmpdir(), 'try-tv-'));
rmSync(PICTURES, { recursive: true, force: true });
mkdirSync(PICTURES, { recursive: true });
const tv = join(home, 'tv');
cpSync(ROOT, tv, { recursive: true, filter: (path) => !/[\\/](\.git|\.cache|dist|node_modules)$/.test(path) });
const [port, chrome] = [await freePort(), await freePort()];
const env = {
  ...process.env,
  PORT: port,
  MEDIA_DIR: join(home, 'media'),
  CLOUD_DIR: join(home, 'cloud'),
  LOCALAPPDATA: join(home, 'local'),
  TV_SHORTCUT: 'off',
  TV_LINKS: 'off',
  TV_BROWSER_ARGS: `--headless=new --mute-audio --remote-debugging-port=${chrome} ${process.env.TV_BROWSER_ARGS ?? ''}`,
};
for (const folder of ['media', 'cloud', 'local']) mkdirSync(join(home, folder));
const started = spawn(process.execPath, ['start.js', '--app'], { cwd: tv, env, stdio: ['ignore', 'inherit', 'inherit'] });
let problem = null;
try {
  const page = await connect(chrome, `http://localhost:${port}`);
  await useIt(page);
  page.see('window.close()'); // it may be gone before it answers, so don't wait for that
} catch (err) { problem = err; }
// Chrome is not our child, so closing the window above is what ends it. This is for when that didn't work out.
if (problem) await closeChrome(chrome);
await wait(1000);
if (process.platform === 'win32') spawn('taskkill', ['/PID', String(started.pid), '/T', '/F'], { stdio: 'ignore' }); else started.kill();
await wait(1000);
try { rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { /* it's in the temporary folder */ }
console.log(problem ? `\nThis version does NOT work.\n${problem.message}` : '\nThis version works.');
process.exit(problem ? 1 : 0);
