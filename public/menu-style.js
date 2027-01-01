// How you made the main menu yours: every choice there is, the ready-made themes, and the ones you saved. The menu has its own
// look and background, apart from the TV's, and remembers the rest for each look. Nothing here touches the page, so tests can try it.

import { COLORS, colorOf } from './colors.js';
import { LOOKS, WALLPAPERS } from './look.js';
import { save, settings } from './settings.js';

const { '': _, ...pictures } = WALLPAPERS;
/** What there is to pick from, with the names you see. What a ball or a background looks like is in menu-balls.js and menu-backs.js. */
export const CHOICES = {
  ball: {
    gas: 'Glowing gas', soap: 'Soap bubble', marble: 'Marble', chrome: 'Liquid metal',
    lava: 'Lava', ice: 'Ice', electric: 'Lightning', disco: 'Disco ball',
  },
  back: {
    machine: 'Machine', tunnel: 'Tunnel', space: 'Space', grid: 'Neon grid', waves: 'Waves', classic: 'Classic', ...pictures,
  },
  rings: { none: 'None', one: 'One', two: 'Two', five: 'Five' },
  air: { none: 'Nothing', sparks: 'Sparks', bubbles: 'Bubbles', snow: 'Snow' },
  size: { small: 'Small', normal: 'Normal', large: 'Large' },
  feel: { normal: 'Normal', light: 'Light', heavy: 'Heavy', slippery: 'Slippery', jelly: 'Jelly' },
  motion: { still: 'Still', calm: 'Calm', normal: 'Normal', wild: 'Wild' },
  logo: { menu: 'Menu colors', tv: 'Classic', white: 'White' },
};
export const RINGS = { none: 0, one: 1, two: 2, five: 5 };
export const AIR = { none: 0, sparks: 1, bubbles: 2, snow: 3 };
export const SIZES = { small: 0.48, normal: 0.62, large: 0.74 }; // next to half of the window's short side
export const MOTION = { still: 0, calm: 0.45, normal: 1, wild: 2.4 }; // how fast everything but the ball itself moves

const PLAIN = { main: '', accent: '', rings: 'none', air: 'none', size: 'normal', feel: 'normal', motion: 'normal', logo: 'menu' };
/** What each look comes with. */
export const NORMAL = {
  original: { ...PLAIN, ball: 'gas', back: 'machine', rings: 'two' },
  aero: { ...PLAIN, ball: 'soap', back: 'classic' },
};
/** Ready-made ones. What a theme doesn't say is as in PLAIN. */
export const THEMES = [
  ['First Xbox', { ball: 'gas', back: 'machine', main: 'own:135,85,45', accent: 'lime', rings: 'two' }],
  ['Soap bubble', { ball: 'soap', back: 'meadow', main: 'sky', accent: 'lime', air: 'bubbles', feel: 'light' }],
  ['Volcano', { ball: 'lava', back: 'tunnel', main: 'lava', accent: 'gold', air: 'sparks', feel: 'heavy' }],
  ['Ice cave', { ball: 'ice', back: 'waves', main: 'ice-cave', accent: 'ice', air: 'snow', feel: 'slippery', motion: 'calm' }],
  ['Neon night', { ball: 'chrome', back: 'grid', main: 'grape-soda', accent: 'hot-pink', rings: 'one' }],
  ['Deep space', { ball: 'marble', back: 'space', main: 'galaxy', accent: 'periwinkle', rings: 'one', motion: 'calm' }],
  ['Thunderstorm', { ball: 'electric', back: 'space', main: 'electric-blue', accent: 'ice', motion: 'wild' }],
  ['Disco', { ball: 'disco', back: 'waves', main: 'neon', accent: 'gold', air: 'sparks', feel: 'slippery' }],
  ['Liquid metal', { ball: 'chrome', back: 'machine', main: 'smoke', accent: 'pearl', rings: 'five', feel: 'jelly', logo: 'white' }],
].map(([name, style]) => ({ name, style: { ...PLAIN, ...style } }));

const KEYS = ['ball', 'back', 'main', 'accent', 'rings', 'air', 'size', 'feel', 'motion', 'logo'];
export const MOST_SAVED = 6;

const isColor = (id) => id === '' || Boolean(colorOf(id));
const isRight = (key, value) => (CHOICES[key] ? Object.hasOwn(CHOICES[key], value ?? '') : isColor(value));
/** A whole style, with something normal wherever `style` has nothing, or something we don't know. */
export const whole = (style, look) => Object.fromEntries(
  KEYS.map((key) => [key, isRight(key, style?.[key]) ? style[key] : NORMAL[look][key]]),
);
/** A background that was called something else, in a menu or a code from before. */
const renamed = (style) => (style?.back === 'tv' ? { ...style, back: 'classic' } : style);
export const isSame = (a, b) => KEYS.every((key) => a[key] === b[key]);

// ---- the one you have now ----

/** The look of the menu. The TV has its own: see look.js. */
export const menuLook = () => (Object.hasOwn(LOOKS, settings.menu?.look ?? '') ? settings.menu.look : 'original');
export function setMenuLook(look) {
  settings.menu = { ...settings.menu, look };
  save();
}
export const styleNow = () => whole(renamed(settings.menu?.[menuLook()]), menuLook());
/** Puts on a whole style, or only the parts in it. */
export function wear(style) {
  settings.menu = { ...settings.menu, [menuLook()]: whole({ ...styleNow(), ...style }, menuLook()) };
  save();
}
export const wearNormal = () => wear(NORMAL[menuLook()]);

const anyOf = (list) => list[Math.floor(Math.random() * list.length)];
/** Something else for everything you see. The size, the feel and the motion stay as you like them. */
export function surprise() {
  const any = (key) => anyOf(Object.keys(CHOICES[key]).filter((id) => id !== 'classic'));
  const style = Object.fromEntries(['ball', 'back', 'rings', 'air'].map((key) => [key, any(key)]));
  wear({ ...style, main: anyOf(COLORS).id, accent: anyOf(COLORS).id, logo: 'menu' });
}

// ---- themes ----

/** The ones you saved, as { name, style }. */
export const saved = () => (Array.isArray(settings.menu?.mine) ? settings.menu.mine : [])
  .map((style, i) => ({ name: `Mine ${i + 1}`, style: whole(renamed(style), 'original'), mine: i }));
/** Everything you can put on in one go: what the look comes with, the ready-made ones, and yours. */
export const themes = () => [{ name: 'Normal', style: NORMAL[menuLook()] }, ...THEMES, ...saved()];
export const themeNow = () => themes().find(({ style }) => isSame(style, styleNow()));

/** Keeps the one you have now. False if there's no room, or you have it already. */
export function saveThis() {
  const mine = saved();
  if (mine.length >= MOST_SAVED || mine.some(({ style }) => isSame(style, styleNow()))) return false;
  settings.menu = { ...settings.menu, mine: [...mine.map(({ style }) => style), styleNow()] };
  save();
  return true;
}
export function dropSaved(nr) {
  settings.menu = { ...settings.menu, mine: saved().filter(({ mine }) => mine !== nr).map(({ style }) => style) };
  save();
}

// ---- a code, to give your menu to a friend ----

const MARK = 'DYT1:';
/** All of a style on one line, like "DYT1:lava.grid.galaxy.gold.two.sparks.normal.jelly.normal.menu". No color is "-". */
export const codeOf = (style) => MARK + KEYS.map((key) => style[key] || '-').join('.');
/** The style in a code, or null if it isn't one. */
export function fromCode(text) {
  const parts = String(text).trim().match(/^DYT1:([\w:,.-]{10,200})$/)?.[1].split('.');
  if (parts?.length !== KEYS.length) return null;
  const style = renamed(Object.fromEntries(KEYS.map((key, i) => [key, parts[i] === '-' ? '' : parts[i]])));
  return KEYS.every((key) => isRight(key, style[key])) ? style : null;
}
