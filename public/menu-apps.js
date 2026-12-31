// The apps on the ball of the main menu, and where they are on it. There's room for six.
//
// An app is { id, name, icon, open }. The icon is an <svg> of 100 by 100, and nothing of the app loads until
// open() is called. Then it has the whole window. The way back is toMenu() in menu-way.js.

import { NAME } from './brand.js';

const TV = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="a" x2="0" y2="1"><stop stop-color="#0c63c0"/><stop offset="1" stop-color="#002c5c"/></linearGradient>
    <linearGradient id="b" x2="0" y2="1"><stop stop-color="#e49a3a"/><stop offset="1" stop-color="#935400"/></linearGradient>
  </defs>
  <path d="M32 6 50 21 68 6" fill="none" stroke="#dfeaf6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="3" y="20" width="94" height="72" rx="11" fill="#5f8fc4"/>
  <rect x="6.500" y="23.500" width="87" height="65" rx="8" fill="#0b0c0a"/>
  <rect x="13" y="30" width="74" height="52" rx="4" fill="url(#a)"/>
  <g fill="#031f3f" stroke="#5f8fc4" stroke-width="1.300">
    <rect x="18" y="36" width="30" height="10"/><rect x="51" y="36" width="31" height="10"/>
    <rect x="18" y="65" width="39" height="10"/><rect x="60" y="65" width="22" height="10"/>
  </g>
  <path d="M18 49.500h59l6 6-6 6H18z" fill="url(#b)" stroke="#ffd9a0" stroke-width="1.500"/>
</svg>`;

export const APPS = [
  { id: 'tv', name: NAME, icon: TV, open: () => import('./app.js') },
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
