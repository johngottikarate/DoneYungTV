import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { windowArgs } from '../lib/window.js';

test('the window opens the way you left it', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-window-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, '.cache'));
  const left = (text) => { writeFileSync(join(dir, '.cache', 'saved.json'), text); return windowArgs(dir).join(' '); };
  const note = (w) => left(JSON.stringify({ 'oldschool-tv-window': JSON.stringify(w) }));
  const usual = '--window-size=1120,880';
  assert.equal(windowArgs(dir).join(' '), usual, 'the first time');
  assert.equal(note({ width: 1500, height: 900, x: 100, y: 60 }), '--window-size=1500,900 --window-position=100,60');
  assert.equal(note({ width: 1500, height: 900 }), '--window-size=1500,900');
  assert.equal(note({ width: 1500, height: 900, x: 0, y: 0, max: true }), '--window-size=1500,900 --window-position=0,0');
  assert.equal(note({ max: true }), usual, 'the page does this one');
  assert.equal(note({ width: 1500, height: 900, full: true }), '--window-size=1500,900 --start-fullscreen');
  assert.equal(note({ full: 'yes' }), usual);
  assert.equal(note({ width: 1500, height: 900, x: -2500, y: 60 }), '--window-size=1500,900 --window-position=-2500,60', 'a screen on the left');
  for (const odd of [null, 5, {}, { width: 1, height: 1 }, { width: '900 --x', height: 900 }, { x: -32000, y: -32000 }]) assert.equal(note(odd), usual, JSON.stringify(odd));
  for (const text of ['', 'x', '{}', 'null']) assert.equal(left(text), usual, text);
});
