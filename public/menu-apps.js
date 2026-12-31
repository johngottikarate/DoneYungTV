// The apps on the ball of the main menu, and where they are on it. There's room for six.
//
// An app is { id, name, slide, icon, open }. `slide` is its place on the ball, see SLIDES. Its name is written on the ball
// in the style of our logo. The icon goes above it, and can be left out: an <svg xmlns="http://www.w3.org/2000/svg"> of
// 100 by 100. Nothing of the app loads until open() is called. Then it has the whole window. The way back is toMenu()
// in menu-way.js.

import { NAME } from './brand.js';

/** Three sliders. */
const SETTINGS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <path d="M12 24h76M12 50h76M12 76h76" stroke="#fff" stroke-opacity=".55" stroke-width="7" stroke-linecap="round"/>
  <g fill="#fff"><circle cx="66" cy="24" r="11"/><circle cx="34" cy="50" r="11"/><circle cx="58" cy="76" r="11"/></g>
</svg>`;

export const APPS = [
  { id: 'tv', name: NAME, slide: 0, open: () => import('./app.js') },
  { id: 'settings', name: 'Settings', slide: 4, icon: SETTINGS, open: () => import('./menu-settings.js') },
];

/**
 * The six sides of the ball: where each is, and which way is up there.
 * 0 is the front, 1 right, 2 the back, 3 left, 4 the top, 5 the bottom.
 */
export const SLIDES = [
  { out: [0, 0, 1], up: [0, 1, 0] },
  { out: [1, 0, 0], up: [0, 1, 0] },
  { out: [0, 0, -1], up: [0, 1, 0] },
  { out: [-1, 0, 0], up: [0, 1, 0] },
  { out: [0, 1, 0], up: [0, 0, -1] },
  { out: [0, -1, 0], up: [0, 0, 1] },
];

/** For each place on the ball its app, or undefined where there's room. */
export const ON_BALL = SLIDES.map((_, i) => APPS.find(({ slide }) => slide === i));
