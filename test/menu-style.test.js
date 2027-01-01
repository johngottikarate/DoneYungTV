// Making the main menu your own: the choices, themes, codes and colors.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { COLORS, contrast, toLch } from '../public/colors.js';
import { BACKS } from '../public/menu-backs.js';
import { FEELS } from '../public/menu-ball.js';
import { BALLS } from '../public/menu-balls.js';
import { menuColors, NAMES } from '../public/menu-colors.js';

const kept = {};
globalThis.localStorage = { getItem: (key) => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } };
const { settings } = await import('../public/settings.js');
const style = await import('../public/menu-style.js');
const css = readFileSync(new URL('../public/menu.css', import.meta.url), 'utf8');
const script = readFileSync(new URL('../public/menu.js', import.meta.url), 'utf8');

beforeEach(() => { settings.look = 'original'; settings.wallpaper = ''; delete settings.menu; });

test('menu: everything you can pick can be drawn', () => {
  assert.deepEqual(Object.keys(style.CHOICES.ball).sort(), Object.keys(BALLS).sort());
  const drawn = Object.keys(BACKS).filter((id) => id !== 'page');
  assert.ok(script.includes(`const DRAWN = [${drawn.map((id) => `'${id}'`).join(', ')}]`));
  for (const id of Object.keys(style.CHOICES.back)) assert.ok(drawn.includes(id) || css.includes(`#menu[data-back="${id}"]`), id);
  assert.deepEqual(Object.keys(style.CHOICES.feel).sort(), Object.keys(FEELS).sort());
  for (const [key, all] of [['rings', style.RINGS], ['air', style.AIR], ['size', style.SIZES], ['motion', style.MOTION]]) {
    assert.deepEqual(Object.keys(style.CHOICES[key]), Object.keys(all));
  }
});

test('menu: each look has a menu of its own, and remembers it', () => {
  style.wear({ ball: 'lava' });
  settings.look = 'aero';
  assert.equal(style.styleNow().ball, 'lava', 'the look of the TV changes nothing here');
  style.setMenuLook('aero');
  assert.equal(style.styleNow().ball, 'soap');
  style.wear({ ball: 'ice', main: 'mint' });
  style.setMenuLook('original');
  assert.equal(settings.look, 'aero', 'and the other way around');
  assert.equal(style.styleNow().ball, 'lava');
  assert.equal(JSON.parse(kept['oldschool-tv']).menu.aero.main, 'mint');
  style.wearNormal();
  assert.deepEqual(style.styleNow(), style.NORMAL.original);
});

test('menu: something we don\'t know becomes something normal', () => {
  settings.menu = { original: { ball: 'cheese', back: null, main: 'nope', rings: 'toString', size: 'large' } };
  assert.deepEqual(style.styleNow(), { ...style.NORMAL.original, size: 'large' });
  settings.menu = { mine: 'broken' };
  assert.deepEqual(style.saved(), []);
});

test('menu: every theme is complete, different, and knows its own name', () => {
  for (const { name, style: one } of style.THEMES) {
    assert.deepEqual(style.whole(one, 'original'), one, name);
    style.wear(one);
    assert.equal(style.themeNow().name, name);
  }
  style.wear({ ball: 'disco', back: 'river' });
  assert.equal(style.themeNow(), undefined);
});

test('menu: you can save themes, up to a number, and remove them', () => {
  style.wear({ ball: 'lava' });
  assert.ok(style.saveThis());
  assert.ok(!style.saveThis(), 'the same one again');
  assert.equal(style.themeNow().name, 'Mine 1');
  for (const ball of ['ice', 'disco', 'chrome', 'soap', 'marble']) { style.wear({ ball }); assert.ok(style.saveThis()); }
  style.wear({ ball: 'electric' });
  assert.ok(!style.saveThis(), 'no room');
  style.dropSaved(0);
  assert.deepEqual(style.saved().map((one) => one.style.ball), ['ice', 'disco', 'chrome', 'soap', 'marble']);
  assert.ok(style.saveThis());
});

test('menu: a code gives a friend the same menu, and nonsense does nothing', () => {
  for (const { style: one } of style.THEMES) assert.deepEqual(style.fromCode(` ${style.codeOf(one)}\n`), one);
  const own = { ...style.NORMAL.aero, main: 'own:210,80,55' };
  assert.deepEqual(style.fromCode(style.codeOf(own)), own);
  const good = style.codeOf(own);
  for (const bad of ['', 'hello', good.slice(0, -4), good.replace('soap', '<b>'), good.replace('own:210', 'own:x'), `${good}.x`, null]) {
    assert.equal(style.fromCode(bad), null, String(bad));
  }
});

test('menu: Surprise me gives something complete, and leaves the size and the feel', () => {
  style.wear({ size: 'small', feel: 'jelly' });
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    style.surprise();
    const now = style.styleNow();
    assert.deepEqual(style.whole(now, 'original'), now);
    assert.deepEqual([now.size, now.feel], ['small', 'jelly']);
    seen.add(style.codeOf(now));
  }
  assert.ok(seen.size > 30);
});

test('menu: with every color, white text reads on the buttons, and the dark menu stays dark', () => {
  const block = css.match(/:root \{([\s\S]*?)\n\}/)[1];
  const base = Object.fromEntries([...block.matchAll(/(--menu-[a-z-]+): ([^;]+);/g)].map(([, name, value]) => [name, value]));
  for (const name of NAMES) assert.ok(base[name], `${name} is not in menu.css`);
  assert.deepEqual(menuColors(base, { main: '', accent: '' }), {});
  const picks = [...COLORS.map(({ id }) => id), 'own:60,100,100', 'own:0,0,100', 'own:0,0,0', 'own:240,100,0'];
  for (const id of picks) {
    const out = menuColors(base, { main: id, accent: '' });
    assert.ok(Object.keys(out).every((name) => NAMES.includes(name)));
    for (const [hex] of out['--menu-pill'].matchAll(/#[0-9a-f]{6}/g)) assert.ok(contrast(out['--menu-text'], hex) > 2, `${id} ${hex}`);
    assert.ok(toLch(out['--menu-deep']).l < 0.4, id);
    assert.ok(toLch(out['--menu-light']).l > 0.75, id);
    assert.ok(!Object.keys(menuColors(base, { main: '', accent: id })).includes('--menu-deep'));
  }
});

test('menu: it starts with the background of the TV it used to follow, and keeps that one', async () => {
  const start = async (old) => {
    kept['oldschool-tv'] = JSON.stringify(old);
    return (await import(`../public/settings.js?${Math.random()}`)).settings;
  };
  const river = (await start({ look: 'aero', wallpaper: 'river', menu: { aero: { ball: 'ice', back: 'tv' } } })).menu;
  assert.deepEqual(river, { look: 'aero', aero: { ball: 'ice', back: 'river' } });
  assert.equal((await start({ look: 'aero', wallpaper: 'plane', menu: { aero: { back: 'space' } } })).menu.aero.back, 'space');
  assert.deepEqual((await start({ look: 'original', wallpaper: 'plane' })).menu, { look: 'original' });
  assert.deepEqual((await start({ look: 'aero', wallpaper: 'water', menu: river })).menu, river, 'another one on the TV');
  settings.menu = { look: 'aero', aero: { back: 'tv', ball: 'ice' } };
  assert.equal(style.styleNow().back, 'classic');
  assert.equal(style.fromCode(style.codeOf(style.NORMAL.aero).replace('classic', 'tv')).back, 'classic', 'a code from before');
});
