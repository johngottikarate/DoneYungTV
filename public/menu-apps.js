// The apps on the ball of the main menu, and where they are on it. There's room for six.
//
// An app is { id, name, icon, open }. Its name is written on the ball in the style of our logo. The icon goes above it,
// and can be left out: an <svg xmlns="http://www.w3.org/2000/svg"> of 100 by 100. Nothing of the app loads until open()
// is called. Then it has the whole window. The way back is toMenu() in menu-way.js.

import { NAME } from './brand.js';

export const APPS = [
  { id: 'tv', name: NAME, open: () => import('./app.js') },
];

/** The six sides of the ball: where each is, and which way is up there. The first app is on the front, the next to its right. */
export const SLIDES = [
  { out: [0, 0, 1], up: [0, 1, 0] },
  { out: [1, 0, 0], up: [0, 1, 0] },
  { out: [0, 0, -1], up: [0, 1, 0] },
  { out: [-1, 0, 0], up: [0, 1, 0] },
  { out: [0, 1, 0], up: [0, 0, -1] },
  { out: [0, -1, 0], up: [0, 0, 1] },
];
