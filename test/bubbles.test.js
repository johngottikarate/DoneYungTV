import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createWorld, HOW_MANY } from '../public/bubble-world.js';
import { createBurst } from '../public/bubbles.js';

/** The same "random" numbers every time. */
const dice = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const wall = { x: 4.1, y: 3.7, w: 15.9, h: 12.1 };
const world = (more = {}) => { const w = createWorld({ area: () => ({ w: 64, h: 48, wall, ...more }), random: dice() }); w.start(); return w; };
const run = (w, seconds, each = () => {}) => { for (let i = 0; i < seconds * 60; i++) { w.step(1 / 60); each(); } };
const inside = (b, box) => b.x + b.r > box.x + 0.01 && b.x - b.r < box.x + box.w - 0.01 && b.y + b.r > box.y + 0.01 && b.y - b.r < box.y + box.h - 0.01;

test('bubbles keep floating, stay on the screen and never cover the picture', () => {
  const w = world();
  assert.equal(w.all.length, HOW_MANY);
  const before = w.all.map((b) => [b.x, b.y]);
  run(w, 60, () => {
    for (const b of w.all) {
      assert.ok(b.x > 0 && b.x < 64 && b.y > 0 && b.y < 48 && Number.isFinite(b.vx + b.vy), `one is at ${b.x}, ${b.y}`);
      assert.ok(!inside(b, wall), `one is over the picture at ${b.x}, ${b.y}`);
    }
  });
  assert.ok(w.all.every((b, i) => Math.hypot(b.x - before[i][0], b.y - before[i][1]) > 0.5));
  assert.ok(w.all.some((b) => Math.hypot(b.vx, b.vy) > 0.5));
});

test('a popped bubble is gone, and a new one comes up for it', () => {
  const w = world();
  const [b] = w.all;
  assert.equal(w.at(b.x, b.y), b);
  assert.equal(w.pop(b), true);
  assert.equal(w.pop(b), false);
  assert.equal(w.all.length, HOW_MANY - 1);
  run(w, 3);
  assert.equal(w.all.length, HOW_MANY);
  run(w, 10);
  assert.ok(w.all.every((x) => !x.rising));
});

test('you can drag a bubble and throw it, but not onto the picture', () => {
  const w = world();
  const b = w.all[1];
  w.hold(b);
  w.move(b, 40, 25);
  run(w, 1);
  assert.deepEqual([b.x, b.y], [40, 25]);
  w.move(b, wall.x + 8, wall.y + 6);
  w.step(1 / 60);
  assert.ok(!inside(b, wall));
  w.move(b, 40, 25);
  run(w, 1);
  w.release(b, 500, 0);
  assert.ok(b.vx <= 60);
  w.step(1 / 60);
  assert.ok(b.x > 40);
  run(w, 8);
  assert.ok(Math.hypot(b.vx, b.vy) < 12, 'it slows down again');
});

/** Two bubbles alone: one in your hand on the left, and one standing still next to it. */
function pair() {
  const w = world({ wall: null });
  const [a, b, ...rest] = w.all;
  rest.forEach((x) => w.pop(x));
  Object.assign(a, { x: 20, y: 25, r: 3 });
  Object.assign(b, { x: 27, y: 25, r: 2, vx: 0, vy: 0 });
  w.hold(a);
  return { w, a, b };
}

test('a shove knocks a bubble away, it does not stick to the one in your hand', () => {
  for (const speed of [6, 15, 40]) { // rem a second, from slow to fast
    const { w, a, b } = pair();
    for (let i = 1; i <= 30; i++) { w.move(a, Math.min(20 + (speed * i) / 60, 29), 25); w.step(1 / 60); if (b.x > 27.5) break; }
    const hand = a.x;
    w.move(a, hand, 25);
    run(w, 0.5);
    const gap = Math.hypot(b.x - a.x, b.y - a.y) - a.r - b.r;
    assert.ok(gap > Math.min(speed * 0.25, 6), `at ${speed} the gap is ${gap.toFixed(2)}`);
  }
});

test('a very fast hand does not jump over a bubble', () => {
  const { w, a, b } = pair();
  w.move(a, 45, 25);
  w.step(1 / 60);
  assert.ok(b.vx > 5, `it went ${b.vx}`);
});

test('a pop tears away from where you poked, into drops', () => {
  const s = createBurst({ x: 10, y: 10, r: 3 }, { x: 7.5, y: 10 }, dice());
  assert.ok(s.drops.length > 60 && s.drops.length < 120);
  const near = s.drops.filter((d) => d.x < 8);
  const far = s.drops.filter((d) => d.x > 12);
  assert.ok(Math.max(...near.map((d) => d.wait)) < Math.min(...far.map((d) => d.wait)));
  assert.ok(s.tear < 0.15);
});

test('wallpapers: every picture is in the list, in the look and in the credits', () => {
  const read = (file) => readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8');
  const files = readdirSync(new URL('../public/wallpapers/', import.meta.url)).filter((f) => f.endsWith('.jpg'));
  const listed = [...read('look.js').match(/const WALLPAPERS = \{(.+?)\}/s)[1].matchAll(/(\w+): '/g)].map((m) => `${m[1]}.jpg`);
  assert.deepEqual(files.sort(), listed.sort());
  for (const f of files) {
    assert.ok(read('looks.css').includes(`[data-wallpaper="${f.slice(0, -4)}"] { --swirl: url(wallpapers/${f})`), f);
    assert.ok(read('wallpapers/CREDITS.md').includes(`\`${f}\``), `${f} has no credit`);
  }
});
