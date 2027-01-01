// Picking a color for the background or the highlight, on the Look page of Settings and in the main menu: the colors in
// rows of 11, Chrome alone in a bar under them, and three sliders for a color of your own.

import { COLUMNS, colorOf, ownColor, slidersOf } from './colors.js';
import { button, esc } from './html.js';
import { CHROME, colorName, colorsFor, pickColor, picksNow, swatch } from './look.js';
import { $ } from './page.js';

const SLIDERS = [
  { key: 'hue', label: 'Color', max: 360, step: 5 },
  { key: 'strong', label: 'Strength', max: 100, step: 5 },
  { key: 'bright', label: 'Brightness', max: 100, step: 5 },
];

/** Where an arrow key takes you. The spots are numbered: first `count` colors, then the sliders. */
export function nextSpot(at, key, count) {
  const slider = at - count; // 0 and up when you're on one
  const inRows = count - count % COLUMNS; // without Chrome
  if (key === 'left') return Math.max(at - 1, 0);
  if (key === 'right') return Math.min(at + 1, count - 1);
  if (key === 'up' || key === 'page-up') {
    if (slider > 0) return at - 1;
    if (slider === 0) return count > inRows ? at - 1 : at - COLUMNS; // to Chrome, or to the last row
    return at < COLUMNS ? at : at - COLUMNS;
  }
  if (slider >= 0) return Math.min(at + 1, count + SLIDERS.length - 1);
  return at < inRows ? Math.min(at + COLUMNS, inRows) : at + 1;
}

const TV = { colorName, colorsFor, pickColor, picksNow, swatch };

/**
 * `el` is the Settings screen, `draw()` draws it again, and `isShown()` tells if the colors are on it right now.
 * `of` is what gets the colors: the TV, if you leave it out.
 */
export function createColorPicker(el, { draw, isShown, of = TV }) {
  let picking = null; // { part, at, was } while you go through the colors with the arrows
  let dragging = null; // { part, slider } while you drag one

  function open(part) {
    const was = of.picksNow()[part];
    const colors = of.colorsFor(part);
    const at = was?.startsWith('own:') ? colors.length : Math.max(0, colors.findIndex(({ id }) => id === was));
    picking = { part, at, was };
    draw();
  }
  function close({ keep }) {
    if (!keep) of.pickColor(picking.part, picking.was);
    picking = null;
    draw();
  }

  function slide(part, slider, to) {
    const { key, max } = SLIDERS[slider];
    const color = slidersOf(of.picksNow()[part]);
    color[key] = key === 'hue' ? (to + 360) % 360 : Math.max(0, Math.min(to, max));
    if (key === 'hue' && !color.strong) color.strong = 50; // a grey has no color to change
    of.pickColor(part, ownColor(color));
    draw();
  }

  function press(key) {
    if (key === 'select') return close({ keep: true });
    if (key === 'exit') return close({ keep: false });
    if (!['up', 'down', 'left', 'right', 'page-up', 'page-down'].includes(key)) return;
    const { part, at } = picking;
    const colors = of.colorsFor(part);
    const slider = SLIDERS[at - colors.length];
    if (slider && (key === 'left' || key === 'right')) {
      const now = slidersOf(of.picksNow()[part])[slider.key];
      return slide(part, at - colors.length, now + (key === 'right' ? slider.step : -slider.step));
    }
    picking.at = nextSpot(at, key, colors.length);
    if (picking.at < colors.length) of.pickColor(part, colors[picking.at].id); // you see it on the whole TV right away
    draw();
  }
  function click({ color, part }) {
    if (picking) picking.at = of.colorsFor(part).findIndex(({ id }) => id === color);
    of.pickColor(part, color);
    draw();
  }

  // ---- dragging a slider ----

  function slideTo(e) {
    const { part, slider } = dragging;
    const { left, width } = el.querySelector(`[data-slide="${slider}"]`).getBoundingClientRect();
    const { key, max, step } = SLIDERS[slider];
    const to = Math.round(Math.max(0, Math.min((e.clientX - left) / width, 1)) * max / step) * step;
    slide(part, slider, key === 'hue' ? Math.min(to, max - step) : to); // 360 is the same color as 0
  }
  el.addEventListener('pointerdown', (e) => {
    const bar = e.target.closest('[data-slide]');
    if (!bar || e.button) return;
    dragging = { part: bar.dataset.part, slider: Number(bar.dataset.slide) };
    if (picking) picking.at = of.colorsFor(picking.part).length + dragging.slider;
    $('tv').classList.add('dragging');
    slideTo(e);
  });
  addEventListener('pointermove', (e) => { if (dragging && isShown()) slideTo(e); });
  for (const end of ['pointerup', 'pointercancel']) {
    addEventListener(end, () => {
      if (!dragging) return;
      dragging = null;
      $('tv').classList.remove('dragging');
    });
  }

  // ---- drawing ----

  /** The colors a slider goes through, so you see where to go. */
  function track(key, color) {
    const at = key === 'hue' ? [0, 60, 120, 180, 240, 300, 359] : [0, 50, 100];
    const strong = key === 'hue' ? Math.max(color.strong, 40) : color.strong;
    return at.map((value) => colorOf(ownColor({ ...color, strong, [key]: value })).from);
  }
  function panel(part) {
    const picked = of.picksNow()[part];
    const colors = of.colorsFor(part);
    const at = picking?.part === part ? picking.at : -1;
    const own = slidersOf(picked);
    const cells = colors.map((color, i) => {
      const { id, name } = color;
      const look = `class="${i === at ? 'on' : ''} ${id === picked ? 'used' : ''}" style="--swatch: ${of.swatch(part, id)}"`;
      return button(`data-color="${id}" data-part="${part}" title="${name}" aria-label="${name}" ${look}`, color === CHROME ? name : '');
    });
    const sliders = SLIDERS.map(({ key, label, max }, i) => {
      const colorsOfIt = `--swatch: linear-gradient(90deg, ${track(key, own).join(', ')})`;
      const knob = `<i style="left: ${own[key] / max * 100}%"></i>`;
      const bar = `<div data-slide="${i}" data-part="${part}" style="${colorsOfIt}">${knob}</div>`;
      return `<div class="slide ${at === colors.length + i ? 'on' : ''}"><b>${label}</b>${bar}</div>`;
    });
    const help = picking ? 'Arrows to look, Enter to keep it, Esc to undo.' : 'Click a color, or press Enter to use the arrows.';
    return `<p class="pick">${esc(of.colorName(part))}${picked ? '' : ' colors of this look'}</p>
    <div class="colors">${cells.join('')}</div>
    ${sliders.join('')}
    <p class="pick">${help}</p>`;
  }

  return {
    open,
    press,
    click,
    panel,
    isOpen: () => Boolean(picking),
    /** You went to another row: what you picked stays. */
    leave() { picking = null; },
  };
}
