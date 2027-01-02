// The message about an update: the same one on the TV and in the main menu, once per window, and you come back where you were.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';

/** Just enough of a page for a message. */
function element() {
  const classes = new Set();
  const classList = {
    add: (...names) => names.forEach((name) => classes.add(name)),
    remove: (...names) => names.forEach((name) => classes.delete(name)),
    contains: (name) => classes.has(name),
  };
  let inside = '';
  return {
    hidden: true, dataset: {}, classList,
    get innerHTML() { return inside; },
    set innerHTML(html) { inside = html; },
    get textContent() { return inside; },
    set textContent(text) { inside = text; },
  };
}
const elements = new Map();
const byId = (id) => elements.get(id) ?? elements.set(id, element()).get(id);
const store = new Map();
globalThis.document = { getElementById: byId };
globalThis.sessionStorage = {
  getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key),
};
let reloads = 0;
globalThis.location = { reload() { reloads++; } };
const streams = [];
globalThis.EventSource = class extends EventTarget {
  constructor(url) { super(); this.url = url; streams.push(this); }
};
let server = {}; //   what it answers: path -> data
const asked = [];
globalThis.fetch = async (path) => {
  asked.push(path);
  return { ok: true, json: async () => server[path], text: async () => JSON.stringify(server[path]) };
};

const { readInternet } = await import('../public/lineup.js');
const { comingBack, stayOn } = await import('../public/menu-way.js');
const { runInMenu, show } = await import('../public/open-screen.js');
const { askedBy, askToast, toast } = await import('../public/toast.js');
const { restartTv, tellInternet, tellUpdate, updateButton } = await import('../public/updates.js');

const message = byId('toast');
const answer = (news) => { server = { '/api/internet': { mode: 'online', chosen: false, update: null, ...news } }; return readInternet(); };
beforeEach(() => {
  clearTimeout(message.timer); // or the test waits for it
  message.hidden = true;
  store.clear();
  asked.length = 0;
});

test('update: the menu hears about it, and there is a button as long as it waits', async () => {
  await answer({});
  assert.equal(updateButton(), '');
  runInMenu();
  tellUpdate();
  assert.ok(message.hidden, 'nothing to tell');
  await answer({ update: 'Something new' });
  assert.match(updateButton(), /data-restart.*press D/);
  tellUpdate();
  assert.ok(!message.hidden);
  assert.match(message.innerHTML, /data-restart.*Restart \(D\)/);
  message.hidden = true;
  tellUpdate();
  assert.ok(message.hidden, 'you hear it once');
  await answer({ update: 'Something newer' });
  tellUpdate();
  assert.ok(!message.hidden, 'and again for the next one');
});

test('update: on the TV the message waits while the guide shows the button', async () => {
  runInMenu(false);
  await answer({ update: 'Something new' });
  for (const screen of ['startup', 'guide', 'off']) {
    show(screen);
    tellUpdate();
    assert.ok(message.hidden, screen);
  }
  show('tv');
  tellUpdate();
  assert.ok(!message.hidden);
});

test('update: its message is not a question from a friend', () => {
  askToast({ id: 'bob', name: 'Bob', picture: '' }, 'invites you to chat');
  assert.equal(askedBy(), 'bob');
  tellUpdate();
  assert.ok(!askedBy(), 'so nothing takes it away when a friend goes');
  toast('Something else');
  assert.ok(!message.classList.contains('update'));
});

test('update: D says so if there is none, or if it did not work', async () => {
  await answer({});
  await restartTv();
  assert.match(message.textContent, /newest version/);
  await answer({ update: 'Something new' });
  server['/api/restart'] = { problem: 'No room' };
  await restartTv();
  assert.equal(message.textContent, 'No room');
  asked.length = 0;
  server['/api/restart'] = { restarting: true };
  await Promise.all([restartTv(), restartTv()]);
  assert.deepEqual(asked, ['/api/restart'], 'pressing it twice gets it once');
});

test('internet: the menu only says it when it goes or comes back', async () => {
  await answer({});
  assert.equal(await answer({}), false);
  assert.equal(await answer({ mode: 'offline' }), true);
  tellInternet();
  assert.match(message.textContent, /No internet/);
  assert.equal(await answer({ mode: 'offline' }), false);
  assert.equal(await answer({}), true);
  tellInternet();
  assert.equal(message.textContent, 'Back online');
});

test('a new version: every page of the menu comes back where you were', () => {
  let where = 'chat';
  const events = stayOn(() => where);
  const hello = (build) => events.dispatchEvent(new MessageEvent('hello', { data: JSON.stringify({ build }) }));
  assert.equal(streams.at(-1).url, '/api/events?menu');
  hello('one');
  hello('one');
  assert.equal(reloads, 0, 'only a connection that came back');
  where = 'friends';
  hello('two');
  assert.equal(reloads, 1);
  assert.equal(comingBack(), 'friends');
  assert.equal(comingBack(), null);
});

test('every page of the menu has D and F, and says where to come back to', () => {
  for (const file of ['menu', 'menu-chat', 'menu-people', 'menu-settings', 'menu-avatar']) {
    const code = readFileSync(new URL(`../public/${file}.js`, import.meta.url), 'utf8');
    assert.match(code, /menuKey\(\w+\)/, file);
    assert.match(code, /stayOn\(\(\) => /, file);
  }
});
