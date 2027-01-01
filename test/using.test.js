import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
globalThis.sessionStorage = globalThis.localStorage;
const { cleanState } = await import('../public/friend-state.js');
const { usingNow } = await import('../public/friend-words.js');
const { keepChat, takeChat } = await import('../public/kept-chat.js');

test('what a friend is using: only apps we know, and nothing made up', () => {
  const watching = { channel: 101, start: 5, station: 'One', show: 'Show' };
  const appOf = (state) => cleanState(state, 'me').app;
  assert.equal(appOf({ app: 'chat' }), 'chat');
  assert.equal(appOf({ app: '<b>' }), null);
  assert.equal(appOf({ app: 'constructor' }), null);
  assert.equal(appOf({ watching }), 'tv', 'an older version');
  assert.equal(cleanState({ since: 'x' }, 'me').since, null);
  assert.deepEqual(['menu', 'chat', null].map((app) => usingNow({ app })), ['In the main menu', 'In Chat', 'Online']);
});

test('the chat is kept for the next app, and only for a moment', () => {
  const chat = { id: 'c1', isIn: (p) => p.chat === 'c1', keep: () => ({ chat: 'c1', asks: [], answers: [] }) };
  const people = [{ id: 'bob', chat: 'c1', name: 'Bob' }, { id: 'cat', chat: null, name: 'Cat' }];
  keepChat({ chat, notes: [{ id: 1, text: 'hi' }], people });
  const kept = takeChat();
  assert.deepEqual([kept.chat.chat, kept.chat.members, kept.notes.length, kept.seen.length], ['c1', ['bob'], 1, 2]);
  assert.deepEqual(takeChat(Date.now() + 100e3), { chat: null, notes: [], seen: [] });
  keepChat({ chat: { ...chat, id: null }, notes: [{ id: 1, text: 'hi' }], people: [] });
  assert.deepEqual(takeChat().notes, [], 'no chat, so no lines');
});
