import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lettersIn } from '../lib/patch-notes.js';
import { createMailbox } from '../public/mailbox.js';

const TEXT = `# What's new

## Next

### Louder (May 2, 2027)

- Goes to **11**, see [the guide](GUIDE.md)

### Quieter (May 1, 2027)

Shh.

## 0.2.0 (April 1, 2027)

**Watching**

- One
`;

test('every version is a letter, and so is every update that has no version yet', () => {
  for (const text of [TEXT, TEXT.replaceAll('\n', '\r\n')]) {
    assert.deepEqual(lettersIn(text), [
      { id: 'Louder (May 2, 2027)', subject: 'Louder', date: 'May 2, 2027', lines: [{ kind: 'item', text: 'Goes to 11, see the guide' }] },
      { id: 'Quieter (May 1, 2027)', subject: 'Quieter', date: 'May 1, 2027', lines: [{ kind: 'text', text: 'Shh.' }] },
      { id: '0.2.0 (April 1, 2027)', subject: 'Version 0.2.0', date: 'April 1, 2027', lines: [{ kind: 'heading', text: 'Watching' }, { kind: 'item', text: 'One' }] },
    ]);
  }
});

test('every letter we really send has a subject, a date and something to read', () => {
  const letters = lettersIn(readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'));
  assert.ok(letters.length);
  assert.equal(new Set(letters.map((letter) => letter.id)).size, letters.length, 'two letters have the same subject and date');
  for (const { id, subject, date, lines } of letters) {
    assert.ok(subject && lines.length, `${id} is empty`);
    assert.match(date, /^[A-Z][a-z]+ \d{1,2}, \d{4}$/, `${id} needs its date at the end, like (December 31, 2026)`);
    for (const { text } of lines) assert.doesNotMatch(text, /\*\*|\]\(|^#/, `${id}: the TV would show the marks in "${text}"`);
  }
});

function mailbox(ids, kept = null) {
  const box = { ids, kept, changes: 0 };
  box.open = () => createMailbox({
    fetchLetters: async () => box.ids && box.ids.map((id) => ({ id })),
    load: () => box.kept,
    save: (data) => { box.kept = structuredClone(data); },
    changed: () => { box.changes++; },
  });
  return box;
}

test('a new TV gets the newest letter, and after an update only what came with it', async () => {
  const box = mailbox(['b', 'a']);
  let mail = box.open();
  await mail.refresh();
  assert.equal(mail.count(), 1);
  assert.equal(mail.news().id, 'b');
  assert.equal(mail.news(), null, 'one message is enough');
  mail.open(mail.letters[0]);
  assert.equal(mail.count(), 0);

  box.ids = ['d', 'c', 'b', 'a'];
  mail = box.open(); // the TV started again
  await mail.refresh();
  assert.equal(mail.count(), 2);
  assert.equal(mail.news().id, 'd');
  mail = box.open();
  await mail.refresh();
  assert.equal(mail.count(), 2, 'still not read');
  assert.equal(mail.news(), null, 'but we said so already');
});

test('no answer from the server keeps the letters, and the ones you read stay read', async () => {
  const box = mailbox(['b', 'a'], { read: ['a', 'b'], told: [] });
  const mail = box.open();
  await mail.refresh();
  box.ids = null;
  await mail.refresh();
  assert.equal(mail.letters.length, 2);
  assert.equal(mail.count(), 0);
  assert.equal(box.changes, 1);
});
