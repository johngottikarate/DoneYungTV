// Starts the TV, and starts it again when an update brings new code.
//   npm start         the server, in this terminal
//   npm run app       a window of its own, no terminal (what the desktop shortcut does)
//   npm run shortcut  put the shortcut on the desktop again
import { fork, spawn } from 'node:child_process';
import { mkdirSync, openSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeShortcut } from './lib/shortcut.js';
import { openWindow } from './lib/window.js';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const RESTART = 75; // the server's exit code for "I was updated, start me again"
const mode = process.argv[2];

/** The address of a TV that is already on, if it is ours. */
async function running() {
  const url = `http://localhost:${process.env.PORT || 4206}`;
  const ping = fetch(`${url}/api/ping`, { signal: AbortSignal.timeout(1500) });
  const answer = await ping.then((res) => res.json()).catch(() => null);
  return answer?.app === 'oldschool-ui' ? url : null;
}

function serve(app, news = '') {
  const env = { ...process.env, TV_STARTED: '1', TV_APP: app ? '1' : '', TV_NEWS: news };
  const server = fork(join(HERE, 'server.js'), { cwd: HERE, windowsHide: true, env });
  let next = '';
  server.on('message', (message) => {
    if (message.news) next = message.news;
    if (!message.url || !app || news) return; // after an update the window is still open
    if (!openWindow(message.url, HERE)) console.error(`No Chrome or Edge found. Open ${message.url} in your browser.`);
  });
  server.on('exit', (code) => { if (code === RESTART) serve(app, next); else process.exit(code ?? 1); });
}

if (mode === '--shortcut') {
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
