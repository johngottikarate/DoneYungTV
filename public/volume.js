// The volume bar: click or drag it, scroll on it, or use the arrow keys while it's open.

import { button } from './html.js';
import { icons } from './icons.js';
import { $, flash, paint } from './page.js';
import { save, settings } from './settings.js';
import { hideToast } from './toast.js';

const BARS = 20;
const STEP = 1 / BARS;

/** `video` is what's muted or not, `sound` is first-sound.js, and `apply()` puts the volume on every player. */
export function createVolume(el, { video, sound, apply }) {
  let picking = false; // opened to pick a level, so the arrow keys are for the volume and not for the channels

  const isOpen = () => picking && !el.hidden;
  const close = () => { el.hidden = true; };
  const keepOpen = () => flash(el, picking ? 6000 : 1800);

  function draw() {
    const lit = video.muted ? 0 : Math.round(settings.volume * BARS);
    const label = video.muted ? 'Turn the sound on (M)' : 'Mute (M)';
    const bars = Array.from({ length: BARS }, (_, i) => `<i class="${i < lit ? 'lit' : ''}"></i>`);
    hideToast();
    el.classList.toggle('picking', picking);
    paint(el, [
      button(`data-mute="yes" title="${label}" aria-label="${label}"`, icons[video.muted ? 'muted' : 'sound']),
      `<div class="bars" title="Click or drag to set the volume">${bars.join('')}</div>`,
      `<b>${video.muted ? 'Mute' : `${lit * 5}%`}</b>`,
    ].join(''));
    keepOpen();
  }
  function set(level) {
    sound.unmute();
    settings.volume = Math.max(0, Math.min(1, Math.round(level * BARS) / BARS));
    apply();
    save();
    draw();
  }
  const change = (steps) => set(settings.volume + steps * STEP);
  function mute() {
    // If this same press just turned the sound on, don't turn it straight back off.
    if (!sound.justAllowed()) video.muted = !video.muted;
    apply();
    draw();
  }
  /** Opens the bar to pick a level, or closes it. */
  function toggle() {
    if (isOpen()) return close();
    picking = true;
    draw();
  }

  /** Takes a button of the remote while the bar is open. False if it's for the rest of the TV. */
  function press(key) {
    if (!isOpen()) {
      picking = false;
      return false;
    }
    const steps = { left: -1, down: -1, right: 1, up: 1 }[key];
    if (steps) change(steps);
    else if (key === 'select' || key === 'exit') toggle();
    else {
      if (!['mute', 'louder', 'quieter', 'volume'].includes(key)) close();
      return false;
    }
    return true;
  }

  // ---- the mouse ----

  /** The level at this spot of the bars. All the way to the left of them is silent. */
  function levelAt(x) {
    const { left, width } = el.querySelector('.bars').getBoundingClientRect();
    return Math.ceil((x - left) / width * BARS) / BARS;
  }
  const dragging = (on) => $('tv').classList.toggle('dragging', on); // while you drag, YouTube's player doesn't get the mouse
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.target.closest('.bars')) return;
    e.preventDefault();
    picking = true;
    el.setPointerCapture(e.pointerId);
    dragging(true);
    set(levelAt(e.clientX));
  });
  el.addEventListener('pointermove', (e) => {
    if (!$('tv').classList.contains('dragging')) return keepOpen();
    if (e.buttons & 1) return set(levelAt(e.clientX));
    el.releasePointerCapture(e.pointerId); // let go somewhere we couldn't see it
    dragging(false);
  });
  el.addEventListener('lostpointercapture', () => dragging(false));
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.deltaY) change(-Math.sign(e.deltaY));
  }, { passive: false });

  return { press, toggle, change, mute, close };
}
