// A real Chrome that nobody sees, for the tools that look at a page: try-it.js and clothes.js.
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:net';

const KEYS = { ArrowUp: 38, Enter: 13 };
export const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

/**
 * Waits until `check` gives something, and says what was missing if it never does. It waits long, because GitHub's computers
 * have no graphics card: what takes a moment here takes half a minute there.
 */
export async function until(what, check, seconds = 100) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(150)) {
    const answer = await check().catch(() => null);
    if (answer) return answer;
  }
  throw new Error(`Not there after ${seconds} seconds: ${what}`);
}
export const freePort = () => new Promise((done) => {
  const server = createServer().listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    server.close(() => done(port));
  });
});

/** Talks to the page in Chrome. */
export async function connect(port, url) {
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
    see: async (expression) => (await ask('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))?.result?.value,
    async press(key) {
      const button = { key, code: key, windowsVirtualKeyCode: KEYS[key] };
      for (const type of ['keyDown', 'keyUp']) await ask('Input.dispatchKeyEvent', { type, ...button });
    },
    /** path: a .png */
    async picture(path) {
      const shot = await ask('Page.captureScreenshot');
      if (shot?.data) writeFileSync(path, Buffer.from(shot.data, 'base64'));
    },
  };
}

/** Ends the Chrome on that port. It isn't our child, so it has to be asked. */
export const closeChrome = (port) => fetch(`http://127.0.0.1:${port}/json/version`).then((res) => res.json())
  .then(({ webSocketDebuggerUrl }) => {
    const socket = new WebSocket(webSocketDebuggerUrl);
    socket.onopen = () => socket.send('{"id":1,"method":"Browser.close"}');
  }).catch(() => {});
