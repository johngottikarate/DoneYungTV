// How the TV looks: the look itself, the colors you picked for it, and the wallpaper.
// The main menu has its own: see menu-style.js. What a look is made of is in looks.css. How a picked color goes into it is in colors.js.

import { COLORS, PARTS, colorOf, recolor } from './colors.js';
import { save, settings } from './settings.js';

export const LOOKS = { original: 'Original', aero: 'Frutiger Aero' };
/**
 * Frutiger Aero's own pictures. All real ones from 2007, by the studio Asadal: see wallpapers/CREDITS.md.
 * Bubble mode works on all of them.
 */
export const WALLPAPERS = {
  '': 'Bubbles',
  meadow: 'Meadow',
  plane: 'Paper Plane',
  river: 'River',
  sunflower: 'Sunflower',
  water: 'Water',
};
/** A background of the original look. It has its own textures and shapes too, so in looks.css it's written like a look. */
export const CHROME = { id: 'chrome', name: 'Chrome' };

export const lookNow = () => (Object.hasOwn(LOOKS, settings.look) ? settings.look : 'original');
export const isAero = () => lookNow() === 'aero';
export const wallpaperNow = () => (isAero() && Object.hasOwn(WALLPAPERS, settings.wallpaper) ? settings.wallpaper : '');
/** The ids of the colors you picked for this look: { main, accent }. Each look remembers its own. */
export const picksNow = () => ({ ...settings.colors?.[lookNow()] });
const styleNow = () => (lookNow() === 'original' && picksNow().main === CHROME.id ? 'chrome' : lookNow());

/** What there is to pick from, for the background ('main') or the highlight ('accent'). */
export const colorsFor = (part) => (part === 'main' && lookNow() === 'original' ? [...COLORS, CHROME] : COLORS);
export function colorName(part) {
  const id = picksNow()[part];
  return (colorsFor(part).find((color) => color.id === id) ?? colorOf(id))?.name ?? 'Normal';
}

// ---- putting it on the page ----

let worn = false; //    is the TV's look on the page yet? Before that it's the menu's
let bubbling = false; // are the bubbles loose? Then they're not in the background
let lookColors = {}; // the look's own colors, as its CSS has them
let plainColors = {}; // and without Chrome

/** Puts the look, its wallpaper and bubble mode on the page. The colors are read from the page, so they come after. */
export function showLook(recolored = false) {
  const { dataset } = document.documentElement;
  const want = { look: styleNow(), wallpaper: wallpaperNow(), bubbles: bubbling ? 'on' : '' };
  if (worn && !recolored && Object.entries(want).every(([key, value]) => (dataset[key] ?? '') === value)) return;
  worn = true;
  for (const [key, value] of Object.entries(want)) {
    if (value) dataset[key] = value;
    else delete dataset[key];
  }
  colorTv();
}
export function setBubbling(on) {
  bubbling = on;
  showLook();
}

/** Puts the picked colors over the ones from the look. */
function colorTv() {
  const { dataset, style } = document.documentElement;
  const names = [...Object.values(PARTS).flat(), '--on', '--on-shade'];
  for (const name of names) style.removeProperty(name);
  function read() {
    const css = getComputedStyle(document.documentElement);
    return Object.fromEntries(names.map((name) => [name, css.getPropertyValue(name).trim()]));
  }
  plainColors = lookColors = read();
  if (dataset.look === 'chrome') {
    dataset.look = 'original';
    plainColors = read();
    dataset.look = 'chrome';
  }
  for (const [name, value] of Object.entries(recolor(lookColors, picksNow()))) style.setProperty(name, value);
}

// ---- picking colors ----

function keepPicks(picks) {
  settings.colors = { ...settings.colors, [lookNow()]: picks };
  showLook(true);
  save();
}
/** Without an id, that part gets the look's own color back. */
export function pickColor(part, id) {
  const picks = picksNow();
  if (id) picks[part] = id;
  else delete picks[part];
  keepPicks(picks);
}
export function surprise() {
  const any = () => COLORS[Math.floor(Math.random() * COLORS.length)].id;
  pickColor('main', any());
  pickColor('accent', any());
}
export const normalColors = () => keepPicks({});

const swatches = new Map();
/** What a color looks like in this look, as a CSS background. */
export function swatch(part, id) {
  if (id === CHROME.id) return 'linear-gradient(180deg, #ffffff, #d5dade 46%, #a9b0b7 52%, #e2e6ea)';
  const key = `${part === 'main' ? lookNow() : styleNow()} ${part} ${id}`;
  if (!swatches.has(key)) swatches.set(key, makeSwatch(part, id));
  return swatches.get(key);
}
function makeSwatch(part, id) {
  const colors = recolor(part === 'main' ? plainColors : lookColors, { [part]: id });
  if (part === 'accent') return colors['--highlight'];
  const { from, to } = colorOf(id);
  if (from !== to) return `linear-gradient(135deg, ${from}, ${to})`; // it goes from one color to another: show both ends
  return `linear-gradient(135deg, ${colors['--edge']}, ${colors['--bg']} 45%)`;
}
