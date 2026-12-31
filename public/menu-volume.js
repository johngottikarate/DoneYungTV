// How loud the sounds of the main menu are. It's their own volume, not the TV's: the speaker and the bars in the
// corner of the menu, the keys + - and M there, and a row in Settings.

import { newVolume } from './ball-sounds.js';
import { icons } from './icons.js';
import { save, settings } from './settings.js';

const BARS = 10;

export const menuLevel = () => (settings.menuMuted ? 0 : Math.round(settings.menuVolume * BARS));
export const menuWords = () => (menuLevel() ? `${menuLevel() * 100 / BARS}%` : 'Off');

/** 0 is off. The speaker turns them on again as loud as they were. */
export function setMenuLevel(level) {
  const to = Math.max(0, Math.min(BARS, level));
  settings.menuMuted = to === 0;
  if (to) settings.menuVolume = to / BARS;
  save();
  newVolume();
}
export const muteMenu = () => setMenuLevel(menuLevel() ? 0 : Math.round(settings.menuVolume * BARS));
/** For the row in Settings: a bit louder with every press, and then off. */
export const nextMenuLevel = () => setMenuLevel(menuLevel() >= BARS ? 0 : (Math.floor(menuLevel() / 2) + 1) * 2);

/** The speaker and the bars in the menu. Returns press(button), which is true if the button was for the volume. */
export function createMenuVolume(el) {
  function draw() {
    const lit = menuLevel();
    const label = lit ? 'Turn the menu sounds off (M)' : 'Turn the menu sounds on (M)';
    const bars = Array.from({ length: BARS }, (_, i) => `<i class="${i < lit ? 'lit' : ''}"></i>`).join('');
    el.innerHTML = `<button type="button" title="${label}" aria-label="${label}">${icons[lit ? 'sound' : 'muted']}</button>
      <div class="bars" title="How loud the menu is (+ and -)">${bars}</div><b>${menuWords()}</b>`;
  }
  const set = (level) => { setMenuLevel(level); draw(); };
  function levelAt(x) {
    const { left, width } = el.querySelector('.bars').getBoundingClientRect();
    return Math.ceil((x - left) / width * BARS);
  }

  el.addEventListener('click', (e) => { if (e.target.closest('button')) { muteMenu(); draw(); } });
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.target.closest('.bars')) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    set(levelAt(e.clientX));
  });
  el.addEventListener('pointermove', (e) => { if (el.hasPointerCapture(e.pointerId)) set(levelAt(e.clientX)); });
  el.addEventListener('wheel', (e) => { if (e.deltaY) set(menuLevel() - Math.sign(e.deltaY)); }, { passive: true });
  draw();

  return (button) => {
    const step = { louder: 1, quieter: -1 }[button];
    if (step) set(menuLevel() + step);
    else if (button === 'mute') { muteMenu(); draw(); }
    else return false;
    return true;
  };
}
