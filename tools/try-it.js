// Opens this version in a real Chrome that nobody sees, and uses it a little: the main menu, its Settings, and the TV.
//   npm run try          (needs Node.js 22 or newer)
//
// The other tests don't open a window, so they can't notice an empty screen. GitHub runs this after every push.
// It works in a copy, so your own TV and settings aren't touched. Pictures of every step go in dist/try.
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PICTURES = join(ROOT, 'dist', 'try');
const KEYS = { ArrowUp: 38, Enter: 13 };
/** For when something doesn't come: what is there, and the last files that were loaded. */
const STATE = `JSON.stringify({
  works: window.tvWorks, screen: document.querySelector('#tv')?.dataset.screen, menu: document.querySelector('#menu')?.className,
  seconds: performance.now() / 1000, files: performance.getEntriesByType('resource').slice(-6).map((one) => one.name.split('/').pop()),
})`;
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

/**
 * Waits until `check` gives something, and says what was missing if it never does. It waits long, because GitHub's computers
 * have no graphics card: what takes a moment here takes half a minute there.
 */
async function until(what, check, seconds = 100) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(150)) {
    const answer = await check().catch(() => null);
    if (answer) return answer;
  }
  throw new Error(`Not there after ${seconds} seconds: ${what}`);
}
const freePort = () => new Promise((done) => {
  const server = createServer().listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    server.close(() => done(port));
  });
});

/** Talks to the page in Chrome. */
async function connect(port, url) {
  const list = () => fetch(`http://127.0.0.1:${port}/json`).then((res) => res.json());
  const page = await until('a window', async () => (await list()).find((one) => one.type === 'page' && one.url.startsWith(url)));
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  const waiting = new Map();
  const errors = [];
  let count = 0;
  socket.onmessage = ({ data }) => {
    const { id, result, method, params } = JSON.parse(data);
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    waiting.get(id)?.(result);
  };
  const ask = (method, params = {}) => new Promise((done) => {
    waiting.set(++count, done);
    socket.send(JSON.stringify({ id: count, method, params }));
  });
  await ask('Runtime.enable');
  return {
    errors,
    see: async (expression) => (await ask('Runtime.evaluate', { expression, returnByValue: true }))?.result?.value,
    async press(key) {
      const button = { key, code: key, windowsVirtualKeyCode: KEYS[key] };
      for (const type of ['keyDown', 'keyUp']) await ask('Input.dispatchKeyEvent', { type, ...button });
    },
    async picture(name) {
      const shot = await ask('Page.captureScreenshot');
      if (shot?.data) writeFileSync(join(PICTURES, `${name}.png`), Buffer.from(shot.data, 'base64'));
    },
  };
}

async function useIt(page) {
  const name = () => page.see("document.querySelector('#menu .name')?.textContent");
  const step = async (what, check) => {
    try {
      await until(what, check);
    } catch (err) {
      err.message += `\nWhat the page says: ${await page.see(STATE)}\n${page.errors.join('\n')}`;
      throw err;
    } finally { await page.picture(what.replaceAll(' ', '-')); }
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
    if (screen === 'startup') await page.press('Enter'); // any key skips the rest of the checks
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
if (problem) await fetch(`http://127.0.0.1:${chrome}/json/version`).then((res) => res.json()).then(({ webSocketDebuggerUrl }) => {
  const socket = new WebSocket(webSocketDebuggerUrl);
  socket.onopen = () => socket.send('{"id":1,"method":"Browser.close"}');
}).catch(() => {});
await wait(1000);
if (process.platform === 'win32') spawn('taskkill', ['/PID', String(started.pid), '/T', '/F'], { stdio: 'ignore' }); else started.kill();
await wait(1000);
try { rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { /* it's in the temporary folder */ }
console.log(problem ? `\nThis version does NOT work.\n${problem.message}` : '\nThis version works.');
process.exit(problem ? 1 : 0);
