import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockLabel, toBlocks } from '../public/blocks.js';

const row = (...programs) => { let t = 0; return programs.map(([show, minutes]) => ({ episode: { show }, start: t, end: (t += minutes * 60) })); };
const fits = (label, seconds) => label.length * 60 <= seconds; // one letter a minute
const names = (blocks, now = -1) => blocks.map((b) => blockLabel(b, now));

test('programs with room keep their own cell', () => {
  assert.deepEqual(names(toBlocks(row(['Seinfeld', 22], ['Seinfeld', 22]), 0, 5400, -1, fits)), ['Seinfeld', 'Seinfeld']);
});

test('short programs share a cell, and nothing is lost or reordered', () => {
  const list = row(['Superman', 8], ['Superman', 8], ['Superman', 8], ['Popeye', 17], ['Volcano', 5], ['A Very Long Movie', 40], ['Tail', 2]);
  const blocks = toBlocks(list, 0, 5400, -1, fits);
  assert.deepEqual(blocks.flat(), list);
  for (const b of blocks) assert.ok(fits(blockLabel(b, -1), b.at(-1).end - b[0].start), blockLabel(b, -1));
});

test('a long program is not swallowed by the short ones before it', () => {
  const list = row(['Charade', 20], ['Spring', 3], ['Llama', 2], ['Sita Sings the Blues', 60]);
  assert.deepEqual(names(toBlocks(list, 0, 5400, -1, fits)), ['Charade +2', 'Sita Sings the Blues']);
});

test('labels', () => {
  const list = row(['Superman', 8], ['Superman', 9]);
  const mixed = row(['Duck', 9], ['Reel', 10], ['Fair', 5]);
  assert.equal(blockLabel(list, -1), 'Superman: 2 episodes');
  assert.equal(blockLabel(mixed, -1), 'Reel +2');
  assert.equal(blockLabel(mixed, 60), 'Duck +2'); // on now wins
  assert.equal(blockLabel(mixed, 60, mixed[2]), 'Fair (3 of 3)');
});
