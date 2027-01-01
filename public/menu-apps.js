// The apps on the ball of the main menu, and where they are on it. There's room for six.
//
// An app is { id, name, slide, icon, open }. `slide` is its place on the ball, see SLIDES. Without one it's
// not on the ball. Its name is written there in the style of our logo. The icon goes above it, and can be left out: an <svg xmlns="http://www.w3.org/2000/svg"> of
// 100 by 100. Nothing of the app loads until open() is called. Then it has the whole window. The way back is toMenu()
// in menu-way.js.

import { NAME } from './brand.js';

/** Three sliders. */
const SETTINGS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <path d="M12 24h76M12 50h76M12 76h76" stroke="#fff" stroke-opacity=".55" stroke-width="7" stroke-linecap="round"/>
  <g fill="#fff"><circle cx="66" cy="24" r="11"/><circle cx="34" cy="50" r="11"/><circle cx="58" cy="76" r="11"/></g>
</svg>`;

/** Two balloons. */
const CHAT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <path d="M40 46h46q8 0 8 8v20q0 8-8 8h-2v13L70 82H48q-8 0-8-8z" fill="#fff" fill-opacity=".55"/>
  <path d="M14 12h48q9 0 9 9v24q0 9-9 9H36L20 68V54h-6q-9 0-9-9V21q0-9 9-9z" fill="#fff"/>
  <g fill-opacity=".6"><circle cx="23" cy="33" r="5"/><circle cx="38" cy="33" r="5"/><circle cx="53" cy="33" r="5"/></g>
</svg>`;
/** Someone, in a round frame. */
const PROFILE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <circle cx="50" cy="50" r="44" fill="#fff" fill-opacity=".25" stroke="#fff" stroke-width="6"/>
  <circle cx="50" cy="39" r="16" fill="#fff"/><path d="M21 78q3-20 29-20t29 20q-12 13-29 13T21 78z" fill="#fff"/>
</svg>`;

/** A head and shoulders, with a star: that's you, the way you want. */
const AVATAR = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <circle cx="46" cy="30" r="21" fill="#fff"/><path d="M8 94q2-38 38-38t38 38z" fill="#fff" fill-opacity=".7"/>
  <path d="M80 6l4.5 12.5L97 23l-12.5 4.5L80 40l-4.5-12.5L63 23l12.5-4.5z" fill="#fff"/>
</svg>`;

/** The profile and the friends are one app with two screens. */
const people = (screen) => async () => (await import('./menu-people.js')).openPeople(screen);

export const APPS = [
  { id: 'tv', name: NAME, slide: 0, open: () => import('./app.js') },
  { id: 'chat', name: 'Chat', slide: 1, icon: CHAT, open: () => import('./menu-chat.js') },
  { id: 'avatar', name: 'Avatar', slide: 3, icon: AVATAR, open: () => import('./menu-avatar.js') },
  { id: 'profile', name: 'Profile', slide: 5, icon: PROFILE, open: people('profile') },
  { id: 'friends', name: 'Friends', open: people('friends') }, // not on the ball: it's in Chat and Profile, and under A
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
