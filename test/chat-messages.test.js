import test from 'node:test';
import assert from 'node:assert/strict';
import { chatLine, forget } from '../public/chat-log.js';
import { createMessages } from '../public/chat-messages.js';

/** TVs that are friends and in one chat. `direct` is false when messages have to go through the shared folder. */
function setup(ids, direct = true) {
  const tvs = {};
  const on = { direct };
  for (const me of ids) {
    const heard = [];
    const messages = createMessages({
      page: `page-${me}`,
      me: () => me,
      chat: () => ({ id: tvs[me].chat, ids: ids.filter((id) => id !== me) }),
      others: () => ids.filter((id) => id !== me).map((id) => ({ id, name: `Name ${id}`, direct: on.direct })),
      isFriend: (id) => ids.includes(id),
      send(id, note) { tvs[id].messages.receive(me, JSON.parse(JSON.stringify(note))); return true; },
      share() {},
      message: (note) => heard.push(note),
    });
    tvs[me] = { chat: 'chat', messages, heard };
  }
  /** What the shared folder does: everything that waits there comes in, each time we look. */
  const folder = (from, to) => { for (const note of tvs[from].messages.waiting) tvs[to].messages.receive(from, note); };
  return { ...tvs, on, folder };
}
const short = (heard) => heard.map(({ from, gone, text }) => [from, gone ? 'gone' : text]);

test('a deleted message is deleted for everyone in the chat', () => {
  const { a, b, c } = setup(['a', 'b', 'c']);
  const id = a.messages.say('Oops');
  a.messages.unsay(id);
  for (const tv of [b, c]) {
    assert.deepEqual(short(tv.heard), [['a', 'Oops'], ['a', 'gone']]);
    assert.equal(tv.heard[0].id, tv.heard[1].id);
    assert.equal(tv.heard[1].name, 'Name a');
  }
  a.messages.unsay(id); // twice does nothing
  assert.equal(b.heard.length, 2);
});

test('through the shared folder: the words are gone from it, and it is told once', () => {
  const { a, b, folder } = setup(['a', 'b'], false);
  const id = a.messages.say('Oops');
  folder('a', 'b');
  a.messages.unsay(id);
  assert.ok(!JSON.stringify(a.messages.waiting).includes('Oops'));
  folder('a', 'b');
  folder('a', 'b');
  assert.deepEqual(short(b.heard), [['a', 'Oops'], ['a', 'gone']]);
});

test('deleted before it got there: the words never show, not even when they come later', () => {
  const { a, b, on, folder } = setup(['a', 'b'], false);
  const id = a.messages.say('Oops');
  const late = { ...a.messages.waiting[0] };
  on.direct = true;
  a.messages.unsay(id);
  b.messages.receive('a', late);
  folder('a', 'b');
  assert.deepEqual(short(b.heard), [['a', 'gone']]);
});

test('nobody can delete what someone else said', () => {
  const { a, b, c } = setup(['a', 'b', 'c']);
  const id = a.messages.say('Mine');
  c.messages.unsay(id);
  assert.deepEqual(short(b.heard), [['a', 'Mine']]);
  b.messages.receive('c', { id, gone: true, chat: 'chat', to: ['b'] });
  const notes = [{ id, from: 'a', name: 'Name a', text: 'Mine' }];
  forget(notes, b.heard.at(-1));
  assert.equal(notes[0].text, 'Mine');
});

test('after you left the chat, a message you saw can still be deleted, and nothing else comes in', () => {
  const { a, b } = setup(['a', 'b']);
  const id = a.messages.say('Oops');
  b.chat = null;
  const unseen = a.messages.say('For later');
  a.messages.unsay(unseen);
  a.messages.unsay(id);
  assert.deepEqual(short(b.heard), [['a', 'Oops'], ['a', 'gone']]);
});

test('the chat says who deleted a message, and has nothing left of it', () => {
  const notes = [
    { id: '1', from: 'a', name: 'Ann', text: 'Hello' },
    { id: '2', mine: true, name: '<b>Bob', text: 'Secret' },
    { id: '3', from: 'a', name: 'Ann', text: 'Bye' },
  ];
  assert.match(chatLine(notes[1]), /data-delete="2"/);
  assert.doesNotMatch(chatLine(notes[0]), /data-delete/); // only your own
  forget(notes, notes[1]);
  forget(notes, { id: '3', from: 'a', name: 'Ann', text: '', gone: true });
  assert.equal(notes.length, 3);
  assert.ok(!JSON.stringify(notes).match(/Secret|Bye/));
  const lines = notes.map((note) => chatLine(note));
  assert.match(lines[0], /Hello/);
  assert.match(lines[1], /&#60;b&#62;Bob<\/b> deleted a message/);
  assert.doesNotMatch(lines[1], /data-delete/);
  assert.match(lines[2], /Ann<\/b> deleted a message/);
});
