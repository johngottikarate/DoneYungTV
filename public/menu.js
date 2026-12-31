// The main menu: the first thing you see. A bubble you can spin, with apps on it (menu-apps.js). Drag it, or use the
// arrow keys, and pick the app in front of you. Nothing of an app runs until then.

import { hum, newSounds, pick, turn } from './ball-sounds.js';
import { keyOf } from './keys.js';
import { LOOKS, lookNow, showLook } from './look.js';
import { ON_BALL, SLIDES } from './menu-apps.js';
import { createBall, turned } from './menu-ball.js';
import { createDrawing, radiansPerDot, spotAt } from './menu-draw.js';
import { drawStickers } from './menu-stickers.js';
import { menuVolumeKey, menuWords } from './menu-volume.js';
import { stayOn } from './menu-way.js';
import { createOurWindow } from './our-window.js';
import { setScreen } from './screen.js';
import { save, settings } from './settings.js';

const CLICK = 6; //       dots. Further than this and you're dragging
const ON_SLIDE = 0.8; //  how close to the middle of a slide counts as on it: the cosine of the angle
const OPENS_IN = 0.85; // seconds, from picking an app until it's there
const WHEEL = 5.2; //     radians a second, for one step of the wheel: enough for the next slide

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const colorOf = (name) => [1, 3, 5].map((i) => parseInt(css(name).slice(i, i + 2), 16) / 255);

export async function openMenu(el) {
  const [canvas, name, other] = ['canvas', '.name', '.look'].map((what) => el.querySelector(what));
  const fit = () => setScreen(document.getElementById('tv'), settings);
  const ourWindow = createOurWindow();
  const events = stayOn();
  const ball = createBall(SLIDES);
  const bright = SLIDES.map(() => 0);
  let hand = null; //    where you hold the ball: { x, y, at, moved }
  let opening = 0; //    since when an app is opening
  let shown = null;
  let before = performance.now();

  hum(true);
  fit();
  addEventListener('resize', fit);
  el.hidden = false;
  const drawing = createDrawing(canvas, SLIDES);

  /** The menu has the look you picked for the TV: Original is like the first Xbox. */
  async function dress() {
    showLook();
    other.textContent = `Look: ${LOOKS[lookNow()]}`;
    const colors = { deep: colorOf('--menu-deep'), mid: colorOf('--menu-mid'), light: colorOf('--menu-light') };
    const picture = await drawStickers(ON_BALL, SLIDES, el, { halo: css('--menu-halo'), line: css('--menu-light') });
    const drawn = drawing?.wear(lookNow(), colors, picture);
    el.classList.toggle('flat', !drawn); // no 3D on this PC: the name of the app is a button, and that's enough
  }
  const hint = el.querySelector('small');
  const usual = hint.textContent;
  /** Says something in the corner for a moment. */
  function say(words) {
    hint.textContent = words;
    clearTimeout(say.over);
    say.over = setTimeout(() => { hint.textContent = usual; }, 1500);
  }
  other.addEventListener('click', () => {
    const looks = Object.keys(LOOKS);
    settings.look = looks[(looks.indexOf(lookNow()) + 1) % looks.length];
    save();
    newSounds();
    dress();
    other.blur(); // so Enter is for the app again
  });
  await dress();

  // ---- opening an app ----

  async function open(app) {
    if (!app || opening) return;
    opening = performance.now();
    pick();
    hand = null;
    hum(false);
    el.classList.add('opening');
    ball.poke([0, 0, 1], 1.5);
    await new Promise((done) => { setTimeout(done, OPENS_IN * 1000); });
    events.close(); // the app makes a connection of its own
    await app.open();
    stop();
  }
  function stop() {
    removeEventListener('resize', fit);
    removeEventListener('keydown', key);
    cancelAnimationFrame(next);
    drawing?.stop();
    el.remove();
  }

  // ---- the mouse ----

  const box = () => canvas.getBoundingClientRect();
  /** The slide at this place in the window, or -1. */
  function slideAt(x, y) {
    const spot = spotAt(x, y, box());
    return spot ? SLIDES.findIndex(({ out }) => turned(ball.turn, out).reduce((sum, v, i) => sum + v * spot[i], 0) > ON_SLIDE) : -1;
  }
  function click(x, y) {
    const spot = spotAt(x, y, box());
    if (!spot) return;
    pick();
    ball.poke(spot);
    const slide = slideAt(x, y);
    if (slide < 0) return;
    if (slide === ball.slide && ON_BALL[slide]) return open(ON_BALL[slide]);
    ball.turnTo(slide);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || opening) return;
    canvas.setPointerCapture(e.pointerId);
    hand = { x: e.clientX, y: e.clientY, at: e.timeStamp, moved: 0, slide: ball.slide };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!hand) {
      const slide = slideAt(e.clientX, e.clientY);
      canvas.classList.toggle('on-app', slide === ball.slide && Boolean(ON_BALL[slide]));
      return;
    }
    const [right, down] = [e.clientX - hand.x, e.clientY - hand.y];
    hand.moved += Math.hypot(right, down);
    if (hand.moved <= CLICK) return;
    if (!ball.held) ball.grab();
    const much = radiansPerDot(box());
    ball.drag(right * much, down * much, (e.timeStamp - hand.at) / 1000);
    Object.assign(hand, { x: e.clientX, y: e.clientY, at: e.timeStamp });
  });
  function letGo(e) {
    if (!hand) return;
    const { moved } = hand;
    hand = null;
    if (ball.held) ball.release();
    else if (moved <= CLICK && e.type === 'pointerup') click(e.clientX, e.clientY);
  }
  canvas.addEventListener('pointerup', letGo);
  canvas.addEventListener('pointercancel', letGo);
  canvas.addEventListener('wheel', (e) => { if (e.deltaY && !opening) ball.push(-Math.sign(e.deltaY) * WHEEL, 0); }, { passive: true });
  name.addEventListener('click', () => open(ON_BALL[ball.slide]));

  // ---- the keyboard ----

  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const pressed = keyOf(e);
    if (['left', 'right', 'up', 'down'].includes(pressed)) ball.turnTo(ball.beside(pressed));
    else if (pressed === 'select') { if (!e.repeat) open(ON_BALL[ball.slide]); }
    else if (pressed === 'fullscreen') ourWindow.fullScreen();
    else if (menuVolumeKey(pressed)) say(`Menu sounds: ${menuWords()}`);
    else return;
    e.preventDefault();
  }
  addEventListener('keydown', key);

  // ---- every picture ----

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function draw(at) {
    next = requestAnimationFrame(draw);
    const seconds = Math.min((at - before) / 1000, 0.1);
    drawing?.took(at - before);
    before = at;
    ball.step(seconds);
    turn(ball.speed);
    const { slide } = ball;
    SLIDES.forEach((_, i) => { bright[i] += ((i === slide && ball.isThere ? 1 : 0) - bright[i]) * Math.min(1, seconds * 8); });
    const time = still.matches ? 0 : at / 1000;
    drawing?.draw(ball, { time, bright, opening: opening ? Math.min(1, (at - opening) / 1000 / OPENS_IN) : 0 });
    if (shown === slide) return;
    shown = slide;
    name.textContent = ON_BALL[slide]?.name ?? 'Empty';
    name.disabled = !ON_BALL[slide];
  }
  let next = requestAnimationFrame(draw);
}
