// The main menu: how the ball moves, the apps on it, and that the TV waits until you pick it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { APPS, SLIDES } from '../public/menu-apps.js';
import { BACKS } from '../public/menu-backs.js';
import { createBall, facing, FEELS, turned } from '../public/menu-ball.js';
import { BALLS } from '../public/menu-balls.js';
import { radiansPerDot, spotAt } from '../public/menu-draw.js';
import { fragment } from '../public/menu-shader.js';

const FRAME = 1 / 60;
const wait = (ball, seconds) => { for (let t = 0; t < seconds; t += FRAME) ball.step(FRAME); };
/** Drags it that many radians a second for a while, and lets go. */
function swing(ball, right, down, seconds = 0.15) {
  ball.grab();
  for (let t = 0; t < seconds; t += FRAME) { ball.drag(right * FRAME, down * FRAME, FRAME); ball.step(FRAME); }
  ball.release();
}
const near = (a, b, off = 0.02) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < off, `${a} is not ${b}`));

test('ball: every slide can come to the front, the right way up', () => {
  for (const slide of SLIDES) {
    near(turned(facing(slide), slide.out), [0, 0, 1], 1e-6);
    near(turned(facing(slide), slide.up), [0, 1, 0], 1e-6);
  }
});

test('ball: the first app is in front, and it stays there by itself', () => {
  const ball = createBall(SLIDES);
  wait(ball, 2);
  assert.equal(ball.slide, 0);
  assert.ok(ball.isThere);
});

test('ball: a drag turns it, and it always ends straight on a slide', () => {
  const seen = new Set();
  for (const [right, down] of [[-5, 0], [5, 0], [0, 5], [0, -5], [-9, 4], [14, 0], [3, -12], [40, 40], [0.3, 0.2]]) {
    const ball = createBall(SLIDES);
    swing(ball, right, down);
    wait(ball, 9);
    assert.ok(ball.isThere, `${right}, ${down}`);
    near(turned(ball.turn, SLIDES[ball.slide].out), [0, 0, 1]);
    near(turned(ball.turn, SLIDES[ball.slide].up), [0, 1, 0]);
    seen.add(ball.slide);
  }
  assert.ok(seen.size > 2, 'different drags end on different slides');
});

test('ball: a tiny drag goes back, and a hard one goes all the way around', () => {
  const ball = createBall(SLIDES);
  swing(ball, 1, 0);
  wait(ball, 4);
  assert.equal(ball.slide, 0);
  swing(ball, 15, 0);
  let behind = false;
  let around = false;
  for (let t = 0; t < 6; t += FRAME) {
    ball.step(FRAME);
    const front = turned(ball.turn, SLIDES[0].out)[2];
    if (front < -0.9) behind = true;
    if (behind && front > 0.9) around = true;
  }
  assert.ok(around);
});

test('ball: a short quick swing gets you to the next slide, in every direction', () => {
  const to = ([right, down]) => { const ball = createBall(SLIDES); swing(ball, right, down, 0.12); wait(ball, 4); return ball.slide; };
  assert.deepEqual([[-4, 0], [4, 0], [0, 4], [0, -4]].map(to), [1, 3, 4, 5]);
});

test('ball: it keeps the speed of your hand, also after a very short swing, and a key is not a swing', () => {
  for (const seconds of [0.05, 0.3]) {
    const ball = createBall(SLIDES);
    swing(ball, 10, 0, seconds);
    assert.ok(Math.abs(ball.swung - 10) < 0.5, `${ball.swung} after ${seconds}`);
  }
  const ball = createBall(SLIDES);
  ball.turnTo(1);
  wait(ball, 0.15);
  assert.ok(ball.speed > 2);
  assert.equal(ball.swung, 0);
});

test('ball: the wheel speeds it up smoothly, and one step is the next slide', () => {
  for (const feel of ['normal', 'light', 'jelly']) { // the heavy and slippery ones roll on
    const ball = createBall(SLIDES);
    ball.feel = feel;
    ball.push(-3.8, 0);
    ball.step(FRAME);
    assert.ok(ball.speed > 0.2 && ball.speed < 2.5, 'not all at once');
    wait(ball, 0.2);
    assert.ok(ball.speed > 2.5);
    wait(ball, 4);
    assert.equal(ball.slide, 1, feel);
  }
});

test('ball: held still it has no speed when you let go', () => {
  const ball = createBall(SLIDES);
  ball.grab();
  ball.drag(0.3, 0, FRAME);
  wait(ball, 0.6);
  assert.ok(ball.speed < 0.05);
});

test('ball: spinning flattens it, it wobbles after, and gets round again', () => {
  const ball = createBall(SLIDES);
  swing(ball, 15, 0);
  wait(ball, 0.2);
  assert.ok(Math.max(...ball.shape.map(Math.abs)) > 0.01);
  wait(ball, 9);
  assert.ok(Math.max(...ball.shape.map(Math.abs)) < 0.002);
  ball.poke([0, 0, 1]);
  wait(ball, 0.1);
  assert.ok(ball.shape[2] < -0.03, 'a poke pushes the front in');
});

test('ball: the arrow keys go to the slide next to it, and four times the same way is around', () => {
  const ball = createBall(SLIDES);
  const go = (way) => { ball.turnTo(ball.beside(way)); wait(ball, 2.5); assert.ok(ball.isThere); return ball.slide; };
  assert.deepEqual(['right', 'right', 'right', 'right'].map(go), [1, 2, 3, 0]);
  assert.equal(go('left'), 3);
  go('right');
  const up = go('up');
  assert.notEqual(up, 0);
  assert.equal(go('down'), 0);
});

test('ball: where you point at is on the ball, and what you hold stays under the mouse', () => {
  const box = { width: 1000, height: 800 };
  for (const zoom of [0.48, 0.62, 0.74]) {
    near(spotAt(500, 400, box, zoom), [0, 0, 1], 1e-6);
    assert.equal(spotAt(5, 5, box, zoom), null);
    const spot = spotAt(540, 400, box, zoom);
    assert.ok(Math.abs(Math.atan2(spot[0], spot[2]) - radiansPerDot(box, zoom) * 40) < 0.01);
  }
});

test('apps: DoneYungTV is in front, and every app has what the menu needs', () => {
  assert.deepEqual(APPS.map((app) => app.name), ['DoneYungTV', 'Chat', 'Profile', 'Friends', 'Avatar', 'Settings']);
  const onBall = APPS.filter(({ slide }) => slide !== undefined); // Friends and Avatar aren't on it
  assert.equal(new Set(onBall.map((app) => app.slide)).size, onBall.length, 'two apps in one place');
  assert.ok(onBall.every(({ slide }) => SLIDES[slide]));
  const ball = createBall(SLIDES);
  const beside = (way) => APPS.find((app) => app.slide === ball.beside(way))?.name;
  assert.deepEqual(['up', 'right', 'down'].map(beside), ['Settings', 'Chat', 'Profile']);
  assert.equal(new Set(APPS.map((app) => app.id)).size, APPS.length);
  for (const { icon, open } of APPS) {
    if (icon) assert.match(icon, /^<svg xmlns=/);
    assert.equal(typeof open, 'function');
  }
  assert.match(fragment(BALLS.gas, BACKS.machine), new RegExp(`slides\\[${SLIDES.length}\\]`)); // the drawing has room for just as many
});

test('the TV is only loaded when it\'s picked', () => {
  const read = (file) => readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8');
  assert.doesNotMatch(read('index.html'), /app\.js/);
  for (const file of ['boot.js', 'menu.js']) assert.doesNotMatch(read(file), /['"]\.\/app\.js/, file);
  assert.match(read('menu-apps.js'), /open: \(\) => import\('\.\/app\.js'\)/);
});

test('ball: with every feel it ends on a slide, and gets round again', () => {
  for (const feel of Object.keys(FEELS)) for (const speed of [-4, 9, 18]) {
    const ball = createBall(SLIDES);
    ball.feel = feel;
    swing(ball, speed, 2);
    wait(ball, 25);
    assert.ok(ball.isThere, `${feel} ${speed}`);
    assert.ok(Math.max(...ball.shape.map(Math.abs)) < 0.005, feel);
  }
});

test('every ball and background has the parts the drawing needs', () => {
  for (const [name, code] of Object.entries(BALLS)) {
    for (const part of ['inside', 'skin', 'shine']) assert.match(code, new RegExp(`^vec4 ${part}\\(`, 'm'), name);
  }
  for (const [name, code] of Object.entries(BACKS)) assert.match(code, /^vec4 behind\(vec2 p, vec3 ray\)/m, name);
});

test('the button under the ball is made of the same stuff, for every kind of ball', () => {
  const css = readFileSync(new URL('../public/menu-button.css', import.meta.url), 'utf8');
  for (const name of Object.keys(BALLS)) {
    const own = css.match(new RegExp(`:root\\[data-ball="${name}"\\] \\{([\\s\\S]*?)\\n\\}`))?.[1] ?? '';
    for (const part of ['--face', '--rim', '--button-shadow']) assert.ok(own.includes(`${part}:`), `${name} has no ${part}`);
  }
});
