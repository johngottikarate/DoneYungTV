// Fits the TV to the screen it's on: a monitor, a CRT, or anything in between.
// Everything is sized in rem, so this decides how big a rem is, how far the picture goes on
// beyond the 4:3 menus, and whether the result is stretched. The sizes are in sizes.js.
// Settings > Picture shows whatever is listed here and there.
import { frameFor, sizeOf } from './sizes.js';

export const SHAPES = {
  keep: 'Keep',
  fill: 'Stretch', // for a CRT on a converter that squeezes a widescreen signal into 4:3
};
/** How much to leave free on each side, in percent. CRTs hide the outer edge of the picture. */
export const EDGES = { none: ['Off', 0], small: ['Small', 3], medium: ['Medium', 5], large: ['Large', 8] };

/**
 * The window as [width, height, screen pixels per CSS pixel]. Not innerWidth: phones report a larger
 * one when something sticks out of the page, and then the TV would grow to match itself.
 */
export function windowSize() {
  const { clientWidth, clientHeight } = document.documentElement;
  return [clientWidth, clientHeight, devicePixelRatio];
}

/** Call when a choice or the window changes. */
export function setScreen(tv, { size, shape, edges }) {
  const picked = sizeOf(size);
  const { width, height, stretch } = frameFor(picked, shape === 'fill', ...windowSize());
  const root = document.documentElement;
  root.style.setProperty('--w', `${width}px`);
  root.style.setProperty('--h', `${height}px`);
  root.style.setProperty('--room', 1 - (2 * (EDGES[edges] ?? EDGES.none)[1]) / 100);
  tv.classList.toggle('to-edges', picked.id !== 'classic'); // the picture goes on past the menus
  tv.style.transform = stretch ? `scale(${stretch})` : '';
}
