// The stage your avatar stands on: drag to turn them, scroll to come closer, and move the mouse to have them look at it. Turn them
// too fast and they get dizzy. Click and they notice. Used by the avatar creator and by profiles.

import { avatar as createAvatar, emotes } from './avatar/avatar.js';
import { gearOf, personOf } from './avatar-choices.js';

const VIEWS = ['full', 'bust', 'face'];
const PER_PIXEL = 0.011; //  how far they turn for each pixel you drag
const DIZZY = 2.6; //        turns in a second
const A_CLICK = 5; //        pixels: less than this isn't dragging

/** A color of the page as #rrggbb. */
function hexFrom(css) {
  const one = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  one.fillStyle = css;
  one.fillRect(0, 0, 1, 1);
  return `#${[...one.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}
/** The two colors behind them, from the menu. */
function stageColors() {
  const css = getComputedStyle(document.documentElement);
  const [mid, deep, light] = ['--menu-mid', '--menu-deep', '--menu-light'].map((name) => hexFrom(css.getPropertyValue(name).trim()));
  const mixed = (much, other) => hexFrom(`color-mix(in srgb, ${mid} ${much}%, ${other})`);
  // dim, so the person is what you see, on a drop of the glass our buttons are made of
  return { from: mixed(38, deep), to: hexFrom(`color-mix(in srgb, ${deep} 70%, black)`), stand: 'glass', tint: light };
}
export const canDo = (id) => emotes().some((one) => one.id === id);

/** `el` is the box it goes in, with room for a canvas. `viewed(view)` is called when you come closer or go back. */
export function createStage(el, { viewed = () => {} } = {}) {
  const canvas = document.createElement('canvas');
  el.prepend(canvas);
  const person = createAvatar(canvas);
  let angle = 0;
  let speed = 0; // in radians a second
  let hand = null; // { x, moved, at } while you drag
  let view = 'full';
  let gear = '';
  let shown = false;
  let gone = false;

  person.stage(stageColors());

  // ---- turning ----

  let last = 0;
  function roll(now) {
    if (gone) return;
    const passed = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!hand && Math.abs(speed) > 0.02) {
      angle += speed * passed;
      speed *= Math.exp(-passed * 2.2);
      person.turn(angle);
    }
    requestAnimationFrame(roll);
  }
  requestAnimationFrame(roll);

  const tooFast = () => Math.abs(speed) > DIZZY * Math.PI * 2;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    canvas.setPointerCapture(e.pointerId);
    hand = { x: e.clientX, moved: 0, at: e.timeStamp, dizzy: false };
    speed = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    if (!hand) return person.look((e.clientX - left) / width * 2 - 1, (e.clientY - top) / height * 2 - 1);
    const by = e.clientX - hand.x;
    const passed = Math.max(1, e.timeStamp - hand.at) / 1000;
    hand.moved += Math.abs(by);
    speed = speed * 0.7 + by * PER_PIXEL / passed * 0.3;
    Object.assign(hand, { x: e.clientX, at: e.timeStamp, dizzy: hand.dizzy || tooFast() });
    angle += by * PER_PIXEL;
    person.turn(angle);
  });
  function letGo() {
    if (!hand) return;
    const { moved, dizzy } = hand;
    hand = null;
    if (moved < A_CLICK) play(canDo('poke') ? 'poke' : 'wave');
    else if (dizzy) play(canDo('dizzy') ? 'dizzy' : 'shrug');
  }
  canvas.addEventListener('pointerup', letGo);
  canvas.addEventListener('pointercancel', letGo);
  canvas.addEventListener('pointerleave', () => { if (!hand) person.look(null); });
  canvas.addEventListener('wheel', (e) => {
    const to = VIEWS[VIEWS.indexOf(view) + (e.deltaY < 0 ? 1 : -1)];
    if (to) look(to);
    e.preventDefault();
  }, { passive: false });

  // ---- who ----

  let busy = null; // gear is made again with every step of a slider, or with as many of them as this computer can make
  let next = null;
  let took = 0;
  function dress() {
    const began = performance.now();
    busy = null;
    person.gear(next);
    took = performance.now() - began;
  }
  let moving = null;
  let playing = '';
  function play(id) {
    clearTimeout(moving);
    playing = person.emote(id) ? id : '';
    const long = [emotes().find((one) => one.id === id)?.long ?? 3].flat();
    moving = setTimeout(() => { playing = ''; }, Math.max(...long) * 1000);
    return Boolean(playing);
  }
  function look(to) {
    view = to;
    person.view(to);
    viewed(to);
  }
  /** Puts this avatar on the stage, and answers when they stand there. */
  function wear(avatar) {
    next = gearOf(avatar);
    const code = JSON.stringify(next);
    if (code !== gear) {
      gear = code;
      if (!shown) {
        clearTimeout(busy);
        dress();
      } else busy ??= setTimeout(dress, Math.min(took / 2, 120)); // and time in between for the picture and the mouse
    }
    person.face({ kind: Math.min(1, avatar.smile * 2), smile: Math.max(0, avatar.smile - 0.5) * 1.8 }); // a big smile shows teeth
    const there = person.show(personOf(avatar));
    return there.then(() => { shown = true; });
  }

  return {
    wear,
    play,
    look,
    rest() { clearTimeout(moving); playing = ''; person.emote(null); },
    playing: () => playing,
    /** To the front again. */
    front() { angle = Math.round(angle / Math.PI / 2) * Math.PI * 2; speed = 0; person.turn(angle); },
    picture: (size, how) => person.picture(size, how),
    stop() {
      gone = true;
      clearTimeout(busy);
      person.stop();
      canvas.remove();
    },
  };
}
