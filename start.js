// Starts the TV, and starts it again when an update brings new code. If that new code doesn't work, it goes back.
//   npm start         the server, in this terminal
//   npm run app       a window of its own, no terminal (what the desktop shortcut does)
//   npm run shortcut  put the shortcut on the desktop again
import { execFile, fork, spawn } from 'node:child_process';
import { mkdirSync, openSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { goBack } from './lib/go-back.js';
import { itWorks } from './lib/good-version.js';
import { makeShortcut } from './lib/shortcut.js';
import { version } from './lib/update.js';
import { openWindow } from './lib/window.js';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const RESTART = 75; // the server's exit code for "I was updated, start me again"
const BUSY = 76; //    and for "something else has my port"
const PATIENCE = Number(process.env.TV_PATIENCE) || 60000; // how long a new version gets to show something
const mode = process.argv[2];
let opened = false; // our window. After an update it's still open

/** The address of a TV that is already on, if it is ours. */
async function running() {
  const url = `http://localhost:${process.env.PORT || 4206}`;
  const ping = fetch(`${url}/api/ping`, { signal: AbortSignal.timeout(1500) });
  const answer = await ping.then((res) => res.json()).catch(() => null);
  return answer?.app === 'oldschool-ui' ? url : null;
}

/** Can this file itself still start, after an update? Otherwise the TV wouldn't open the next time. */
const canStart = () => new Promise((done) => {
  execFile(process.execPath, [join(HERE, 'start.js'), '--check'], { timeout: 20000, windowsHide: true }, (err) => done(!err));
});

async function serve(app, news = '') {
  const now = await version(HERE);
  const env = { ...process.env, TV_STARTED: '1', TV_APP: app ? '1' : '', TV_NEWS: news };
  const server = fork(join(HERE, 'server.js'), { cwd: HERE, windowsHide: true, env });
  let next = '';
  let back = null; //    going back: what we say about it, or null if we couldn't
  let proven = false; // the TV opened, so this version is fine
  let timer = null;

  /** This version doesn't work, so the one before it takes over, if there is one. */
  async function failed() {
    clearTimeout(timer);
    if (proven || back) return;
    back = goBack(HERE, now);
    if (await back) server.kill();
  }
  const waitForIt = () => { timer ??= setTimeout(failed, PATIENCE); };
  waitForIt();

  server.on('message', (message) => {
    if (message.news) next = message.news;
    if (message.works) {
      clearTimeout(timer);
      if (message.works === 'tv') { proven = true; itWorks(HERE, now); }
    }
    if (message.page) waitForIt();
    if (message.fails) failed();
    if (!message.url) return;
    clearTimeout(timer); // the server is on. Now it waits for a page
    timer = null;
    if (!app || opened) return;
    opened = openWindow(message.url, HERE);
    if (!opened) console.error(`No Chrome or Edge found. Open ${message.url} in your browser.`);
  });
  server.on('exit', async (code) => {
    clearTimeout(timer);
    if (code === RESTART) {
      if (!await canStart()) next = await goBack(HERE, await version(HERE)) ?? next;
      return serve(app, next);
    }
    if (code && code !== BUSY) failed();
    const said = await back; // never stops halfway
    if (!said || code === 0) process.exit(code ?? 1); // 0: you closed the window
    console.log(said);
    serve(app, said);
  });
}

if (mode === '--check') {
  console.log('This can start.');
} else if (mode === '--shortcut') {
  try {
    await makeShortcut(HERE);
    console.log('The shortcut is on your desktop.');
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
} else if (mode === '--background') {
  mkdirSync(join(HERE, '.cache'), { recursive: true });
  const log = openSync(join(HERE, '.cache', 'app.log'), 'w');
  const options = { cwd: HERE, detached: true, windowsHide: true, stdio: ['ignore', log, log] };
  spawn(process.execPath, [join(HERE, 'start.js'), '--app'], options).unref();
} else if (mode === '--app') {
  const url = await running();
  if (url) openWindow(url, HERE); else serve(true);
} else {
  serve(false);
}
