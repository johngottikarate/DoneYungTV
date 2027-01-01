// The main menu: the first thing you see. A bubble you can spin, with apps on it (menu-apps.js). Drag it, or use the
// arrow keys, and pick the app in front of you. Nothing of an app runs until then.

import { hum, makeRoom, newSounds, pick, turn } from './ball-sounds.js';
import { keyOf } from './keys.js';
import { APPS, ON_BALL, SLIDES } from './menu-apps.js';
import { createBall, turned } from './menu-ball.js';
import { menuColors, NAMES } from './menu-colors.js';
import { createCustomize } from './menu-customize.js';
import { createDance } from './menu-dance.js';
import { createDancePanel } from './menu-dance-panel.js';
import { createDancer } from './menu-dancer.js';
import { createDrawing, edgeOf, nearer, radiansPerDot, spotAt } from './menu-draw.js';
import { bassNow, beatsNow, getSong, playSong, songNow, stopSong } from './menu-song.js';
import { drawStickers } from './menu-stickers.js';
import { AIR, MOTION, RINGS, menuLook, SIZES, styleNow } from './menu-style.js';
import { menuVolumeKey, menuWords } from './menu-volume.js';
import { stayOn } from './menu-way.js';
import { createOurWindow } from './our-window.js';
import { setScreen } from './screen.js';
import { save, settings } from './settings.js';
import { itFailed, tvWorks } from './works.js';

const CLICK = 6; //       dots. Further than this and you're dragging
const ON_SLIDE = 0.8; //  how close to the middle of a slide counts as on it: the cosine of the angle
const OPENS_IN = 0.85; // seconds, from picking an app until it's there
const SECRET = 24; //    radians a second. Spin it faster than this and someone comes out. It never goes over 30
const WHEEL = 3.8; //     radians a second, for one step of the wheel: enough for the next slide

const DRAWN = ['machine', 'tunnel', 'space', 'grid', 'waves']; // the other backgrounds are the page's: see menu.css

const page = document.documentElement;
const css = (name) => getComputedStyle(page).getPropertyValue(name).trim();
const colorOf = (name) => [1, 3, 5].map((i) => parseInt(css(name).slice(i, i + 2), 16) / 255);

/** `panel` is the one it starts with, customize or dance: that's how Settings on the ball gets there. */
export async function openMenu(el, { panel } = {}) {
  const [canvas, name] = ['canvas', '.name'].map((what) => el.querySelector(what));
  const fit = () => setScreen(document.getElementById('tv'), settings);
  const ourWindow = createOurWindow();
  const events = stayOn();
  const ball = createBall(SLIDES);
  const dance = createDance();
  const dancer = createDancer(el.querySelector('.dancer'), () => settings.menuDancer);
  const bright = SLIDES.map(() => 0);
  let hand = null; //    where you hold the ball: { x, y, at, moved }
  let opening = 0; //    since when an app is opening
  let shown = null;
  let zoom = SIZES[styleNow().size]; // goes to the size you picked bit by bit
  let time = 0; //       in seconds, faster or slower with the motion you picked
  let before = performance.now();

  hum(true);
  fit();
  addEventListener('resize', fit);
  el.hidden = false;
  const drawing = createDrawing(canvas, SLIDES);

  /** Your own colors go over the ones of the look, and those are only there to read without yours. */
  function color() {
    for (const one of NAMES) page.style.removeProperty(one);
    page.dataset.look = menuLook(); // the TV puts on its own when it opens: see look.js
    const own = menuColors(Object.fromEntries(NAMES.map((one) => [one, css(one)])), styleNow());
    for (const [one, value] of Object.entries(own)) page.style.setProperty(one, value);
  }
  let sticking = 0;
  /** The names on the ball. Only the last one counts, if you change it quickly. */
  async function stick() {
    const nr = ++sticking;
    const picture = await drawStickers(ON_BALL, SLIDES, el, { halo: css('--menu-halo'), line: css('--menu-light') });
    if (nr === sticking) drawing?.stick(picture);
  }
  /** Puts everything you picked on the menu. */
  async function dress() {
    const { ball: kind, back, rings, air, feel, logo } = styleNow();
    color();
    Object.assign(el.dataset, { back, logo });
    page.dataset.ball = kind; // the button is made of the same: see menu-button.css
    ball.feel = feel;
    const colors = { deep: colorOf('--menu-deep'), mid: colorOf('--menu-mid'), light: colorOf('--menu-light') };
    const drawn = { ball: kind, back: DRAWN.includes(back) ? back : 'page', colors, rings: RINGS[rings], air: AIR[air] };
    const [works] = await Promise.all([drawing?.wear(drawn), stick()]);
    el.classList.toggle('flat', !works); // no 3D on this PC: the name of the app is a button, and that's enough
  }
  const hint = el.querySelector('small');
  /** Says something in the corner for a moment. */
  function say(words, ms = 1500) {
    hint.textContent = words;
    clearTimeout(say.over);
    say.over = setTimeout(() => { hint.textContent = ''; }, ms);
  }
  // ---- dancing ----

  let party = false; //  you started it with a hard spin. That's for now, and Always dance in the Dance panel is for always
  let coming = false; // someone is being fetched
  let slowed = true;
  let getting = null; // a song from the shared folder, if you have none yet
  /** Plays the song and dances to it, or stops. */
  const wanted = () => party || settings.menuAlways || dances.isOpen();
  async function follow() {
    if (!wanted() || !songNow()) stopSong();
    else if (await playSong()) return makeRoom(wanted());
    if (!opening) makeRoom(false);
  }
  /** You spun it very hard. Someone climbs out on top, and the ball dances too if there's a song. */
  async function secret() {
    if (dancer.isOut || opening || coming) return;
    coming = true;
    const someone = await dancer.come(); // first, so the ball never starts without them
    coming = false;
    if (opening) return;
    if (!someone && wanted()) return enough(); // nobody to click, so another hard spin stops it
    party = true;
    await getting;
    await getSong(); // the shared folder may have one by now
    if (!opening) follow();
  }
  /** You clicked the dancer, or the ball while it dances: that was enough. */
  function enough() {
    dancer.go();
    party = false;
    settings.menuAlways = false;
    save();
    dances.close();
    follow();
  }

  const dances = createDancePanel(el.querySelector('.dance'), { follow, change: dancer.change, closed: follow });
  const customize = createCustomize(el.querySelector('.customize'), {
    changed(what) {
      dress();
      if (what === 'look') newSounds();
      if (['ball', 'theme', 'look', 'size', 'feel'].includes(what)) ball.poke([0.3, 0.4, 0.9], 1.2);
    },
  });
  await dress();
  const panels = { customize, dance: dances };
  const openPanel = () => Object.values(panels).find((one) => one.isOpen());
  panels[panel]?.open();
  getting = getSong();
  follow();
  getting.then(() => { if (dances.isOpen()) { dances.draw(); follow(); } }); // the first song came in

  // ---- your friends ----

  /** You're on for them in the menu too. It's nothing to wait for, and without it the menu works as well. */
  let presence = null;
  const openById = (id) => open(APPS.find((app) => app.id === id));
  import('./menu-presence.js').then(({ createPresence }) => {
    if (!opening) presence = createPresence({ app: 'menu', events, open: openById });
  });

  // ---- opening an app ----

  async function open(app) {
    if (!app || opening) return;
    openPanel()?.close();
    opening = performance.now();
    pick();
    hand = null;
    hum(false);
    stopSong();
    presence?.end();
    el.classList.add('opening');
    ball.poke([0, 0, 1], 1.5);
    await new Promise((done) => { setTimeout(done, OPENS_IN * 1000); });
    events.close(); // the app makes a connection of its own
    try {
      await app.open();
    } catch (err) {
      itFailed();
      throw err;
    }
    if (app.id === 'tv') tvWorks();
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
    const spot = spotAt(x, y, box(), zoom);
    return spot ? SLIDES.findIndex(({ out }) => turned(ball.turn, out).reduce((sum, v, i) => sum + v * spot[i], 0) > ON_SLIDE) : -1;
  }
  const onDancer = (x, y) => dancer.isAt(x, y, dance.on) && (dance.on || !spotAt(x, y, box(), zoom));
  function click(x, y) {
    if (onDancer(x, y)) return enough();
    const spot = spotAt(x, y, box(), zoom);
    if (!spot) return;
    pick();
    ball.poke(spot);
    if (wanted()) return enough(); // it turns too fast to point at something, and this way it always stops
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
      const [x, y] = [e.clientX, e.clientY];
      const slide = slideAt(x, y);
      const dances = onDancer(x, y) || (dance.on && Boolean(spotAt(x, y, box(), zoom)));
      canvas.classList.toggle('on-app', dances || (slide === ball.slide && Boolean(ON_BALL[slide])));
      canvas.title = dances ? 'Stop' : '';
      return;
    }
    const [right, down] = [e.clientX - hand.x, e.clientY - hand.y];
    hand.moved += Math.hypot(right, down);
    if (hand.moved <= CLICK) return;
    if (!ball.held) ball.grab();
    const much = radiansPerDot(box(), zoom);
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
  canvas.addEventListener('wheel', (e) => {
    const steps = e.deltaMode ? e.deltaY : e.deltaY / 100; // a touchpad sends many small ones
    if (!opening) ball.push(-Math.max(-1, Math.min(1, steps)) * WHEEL, 0);
  }, { passive: true });
  name.addEventListener('click', () => open(ON_BALL[ball.slide]));

  // ---- the keyboard ----

  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.tagName === 'INPUT' && e.key !== 'Escape') return; // you're typing in it
    const pressed = keyOf(e);
    if (pressed === 'fullscreen') ourWindow.fullScreen();
    else if (menuVolumeKey(pressed)) say(`Menu sounds: ${menuWords()}`);
    else if (openPanel()) openPanel().press(pressed);
    else if (pressed === 'settings') customize.open();
    else if (['left', 'right', 'up', 'down'].includes(pressed)) ball.turnTo(ball.beside(pressed));
    else if (pressed === 'select') { if (!e.repeat) open(ON_BALL[ball.slide]); }
    else if (e.repeat || opening || !presence?.press(pressed)) return;
    e.preventDefault();
  }
  addEventListener('keydown', key);

  // ---- every picture ----

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function draw(at) {
    next = requestAnimationFrame(draw);
    const seconds = Math.max(0, Math.min((at - before) / 1000, 0.1)); // the first picture can be from before we started
    drawing?.took(at - before);
    before = at;
    ball.step(seconds);
    turn(ball.speed);
    if (ball.swung > SECRET && slowed) secret();
    slowed = ball.swung < SECRET; // one spin, one time: if you send them away, they wait for the next one
    const beats = opening ? null : beatsNow();
    const how = { length: songNow()?.length, calm: still.matches, bass: bassNow(seconds) };
    dance.step(seconds, beats, how);
    const { slide } = ball;
    SLIDES.forEach((_, i) => { bright[i] += ((i === slide && ball.isThere ? 1 : 0) - bright[i]) * Math.min(1, seconds * 8); });
    const { size, motion } = styleNow();
    if (!still.matches) time += seconds * MOTION[motion];
    zoom += (SIZES[size] - zoom) * Math.min(1, seconds * 9);
    const seen = dance.on ? dance.of(ball) : ball;
    const near = opening ? Math.min(1, (at - opening) / 1000 / OPENS_IN) : 0;
    drawing?.draw(seen, { time, zoom, bright, opening: near });
    dancer.step(seconds, beats, how);
    dancer.draw(edgeOf(seen, zoom * nearer(near)), zoom);
    if (near === 1) cancelAnimationFrame(next); // it's all black now. A slow PC needs its power to load the app
    if (shown === slide) return;
    shown = slide;
    name.textContent = ON_BALL[slide]?.name ?? 'Empty';
    name.disabled = !ON_BALL[slide];
  }
  let next = requestAnimationFrame(draw);
}
