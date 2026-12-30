import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLORS, COLUMNS, PARTS, colorOf, contrast, ownColor, recolor, slidersOf, toHex, toLch } from '../public/colors.js';

const read = (name) => readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
const varsIn = (body) => Object.fromEntries([...body.matchAll(/(--[a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
const shared = varsIn(read('style.css').match(/:root \{([\s\S]*?)\n\}/)[1]);
const looks = { original: shared };
for (const [, look, body] of read('looks.css').matchAll(/:root\[data-look="(\w+)"\] \{([\s\S]*?)\n\}/g)) looks[look] = { ...shared, ...varsIn(body) };
// What the browser does with var() before we see it.
for (const vars of Object.values(looks)) for (const name in vars) while (/var\(/.test(vars[name])) vars[name] = vars[name].replace(/var\((--[a-z-]+)\)/g, (_, v) => vars[v]);

const hexes = (value) => (value.match(/#[0-9a-f]{6}/gi) ?? []);
const worst = (text, value) => Math.min(...hexes(value).map((hex) => contrast(text, hex)));
const everyPick = [...COLORS.map((c) => c.id), 'own:60,100,100', 'own:120,100,100', 'own:240,100,0', 'own:0,0,100', 'own:0,0,0'];

test('colors: every shared color is recolored, or left alone on purpose', () => {
  const known = new Set([...Object.values(PARTS).flat(), '--on', '--on-shade', '--sheen']);
  for (const name of Object.keys(shared)) assert.ok(known.has(name), `${name} is new: add it to PARTS in public/colors.js`);
});

test('colors: a lot of different ones, in full rows', () => {
  assert.equal(COLORS.length % COLUMNS, 0);
  assert.ok(COLORS.length >= 60);
  assert.equal(new Set(COLORS.map((c) => c.id)).size, COLORS.length);
  assert.equal(new Set(COLORS.map((c) => c.from + c.to)).size, COLORS.length);
});

test('colors: without a pick, or with one we do not know, a look stays as it is', () => {
  for (const base of Object.values(looks)) for (const picks of [undefined, {}, { main: 'nope', accent: 'own:a,b' }, { main: 5 }]) assert.deepEqual(recolor(base, picks), {});
});

test('colors: the background and the highlight change apart from each other', () => {
  for (const base of Object.values(looks)) {
    const main = recolor(base, { main: 'ruby' });
    assert.ok(main['--bg'] && main['--swirl'] && main['--panel']);
    assert.ok(!main['--highlight'] && !main['--on']);
    const accent = recolor(base, { accent: 'ruby' });
    assert.ok(accent['--highlight'] && accent['--select'] && !accent['--panel'] && !accent['--bg']);
  }
});

test('colors: text stays readable with every color, in every look', () => {
  const bad = [];
  for (const [look, base] of Object.entries(looks)) for (const id of everyPick) {
    const main = { ...base, ...recolor(base, { main: id }) };
    // 'aero' is bright, and has a shadow under its letters for that. Never much worse than the look itself.
    for (const [text, behind] of [['--text', '--panel'], ['--text', '--cell'], ['--dim', '--panel'], ['--text', '--black'], ['--status', '--black']]) {
      const least = Math.min(4.5, worst(base[text], base[behind]) * 0.8);
      const now = worst(main[text], main[behind]);
      if (now < least) bad.push(`${look} ${id}: ${text} on ${behind} is ${now.toFixed(2)}, needs ${least.toFixed(2)}`);
    }
    const accent = { ...base, ...recolor(base, { accent: id }) };
    const middle = contrast(accent['--on'], accent['--select']);
    if (middle < 3 || worst(accent['--on'], accent['--highlight']) < 1.9) bad.push(`${look} ${id}: text on the highlight is ${middle.toFixed(2)}, at worst ${worst(accent['--on'], accent['--highlight']).toFixed(2)}`);
    if (worst(accent['--status'], accent['--black']) < 4.5) bad.push(`${look} ${id}: status`);
  }
  assert.deepEqual(bad, []);
});

test('colors: your own color comes back the way you set it', () => {
  const id = ownColor({ hue: 210, strong: 80, bright: 55 });
  assert.deepEqual(slidersOf(id), { hue: 210, strong: 80, bright: 55 });
  assert.match(colorOf(id).from, /^#[0-9a-f]{6}$/);
  assert.notEqual(colorOf(ownColor({ hue: 210, strong: 80, bright: 60 })).from, colorOf(id).from);
  for (const c of COLORS) { const s = slidersOf(c.id); assert.ok(s.hue >= 0 && s.hue < 360 && s.strong <= 100 && s.bright <= 100); }
});

test('colors: there and back gives the same color', () => {
  for (const hex of ['#c47512', '#003a78', '#ffffff', '#000000', '#55b41a']) assert.equal(toHex(toLch(hex)), hex);
});
