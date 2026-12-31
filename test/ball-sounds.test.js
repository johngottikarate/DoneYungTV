import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

globalThis.localStorage = { getItem: () => null, setItem() {} };
const { createPushes, soundsNow } = await import('../public/ball-sounds.js');
const { LOOKS } = await import('../public/look.js');
const { settings } = await import('../public/settings.js');
const { menuLevel, menuWords, muteMenu, nextMenuLevel, setMenuLevel } = await import('../public/menu-volume.js');

const FOLDER = new URL('../public/menu-sounds/', import.meta.url);

test('every look has its three sounds, and each one is in the credits', () => {
  const credits = readFileSync(new URL('CREDITS.md', FOLDER), 'utf8');
  for (const look of Object.keys(LOOKS)) {
    for (const name of ['hum', 'turn', 'pick']) {
      const file = `${look}-${name}.mp3`;
      assert.ok(existsSync(new URL(file, FOLDER)), `${file} is missing`);
      assert.ok(credits.includes(file), `${file} is not in the credits`);
    }
  }
});

test('one push is one sound, and a new push while it still turns is another', () => {
  const pushed = createPushes();
  const count = (speeds) => speeds.filter((speed) => pushed(speed)).length;
  assert.equal(count([0, 0.2, 0.5, 0.3, 0]), 0, 'a little wobble makes no sound');
  assert.equal(count([1, 3, 5, 6, 5.5, 4, 3, 2]), 1);
  assert.equal(count([4, 6, 6.2]), 1, 'pushed again');
  assert.equal(count([4, 2, 1, 0.4, 0.6, 0]), 0, 'slowing down');
});

test('the menu has its own volume, and off remembers how loud it was', () => {
  assert.equal(menuWords(), '50%');
  setMenuLevel(7);
  muteMenu();
  assert.equal(menuWords(), 'Off');
  muteMenu();
  assert.equal(menuLevel(), 7);
  setMenuLevel(99);
  assert.equal(menuWords(), '100%');
  const seen = Array.from({ length: 6 }, () => { nextMenuLevel(); return menuWords(); });
  assert.deepEqual(seen, ['Off', '20%', '40%', '60%', '80%', '100%']);
});

test('the sounds go with the look, unless you picked other ones', () => {
  assert.equal(soundsNow(), 'original');
  settings.look = 'aero';
  assert.equal(soundsNow(), 'aero');
  settings.menuSounds = 'original';
  assert.equal(soundsNow(), 'original');
  settings.menuSounds = 'gone';
  assert.equal(soundsNow(), 'aero');
});
