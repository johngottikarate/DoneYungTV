import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { profileFolder, windowArgs } from '../lib/window.js';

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

test('a folder path that is too long for Chrome gets a short place for the window', () => {
  const local = resolve('/Users/someone/AppData/Local');
  const short = resolve('/Users/someone/DoneYungTV');
  const long = resolve(`/Users/someone/${'folder/'.repeat(25)}tv`);
  assert.equal(profileFolder(short, local), join(short, '.cache', 'window'), 'usually with the TV');
  const there = profileFolder(long, local);
  assert.ok(there.startsWith(join(local, 'TV window')) && there.length < 80, there);
  assert.equal(profileFolder(`${long}/`, local), there, 'the same one every time');
  assert.notEqual(profileFolder(`${long}2`, local), there, 'another copy of the TV gets its own');
  assert.equal(profileFolder(long, ''), join(long, '.cache', 'window'), 'only Windows has this limit');
});
