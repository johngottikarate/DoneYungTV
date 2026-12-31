// The list of screen sizes. Z opens it from anywhere, and it's under Picture in Settings.

import { button } from './html.js';
import { paint } from './page.js';
import { windowSize } from './screen.js';
import { settings } from './settings.js';
import { SIZES, aboutSize, sizeOf } from './sizes.js';

const ROWS = 7;

/** `setFit(change)` changes how the TV fits the screen, and `closed()` is called when you leave the list. */
export function createSizeList(el, { setFit, closed }) {
  let pick = null; // the row you're on, or null while the list is closed

  function draw() {
    const top = Math.max(0, Math.min(pick - 3, SIZES.length - ROWS));
    const [width, height, ratio] = windowSize();
    const used = sizeOf(settings.size);
    const rows = SIZES.slice(top, top + ROWS).map((size, i) => {
      const at = top + i;
      const note = size === used ? 'In use' : size.shape ?? '';
      const inside = `<span>${size.name}</span><em>${note}</em>`;
      return `<li>${button(`data-pick-size="${at}" class="cell ${at === pick ? 'on' : ''}"`, inside)}</li>`;
    });
    const about = aboutSize(SIZES[pick], width, height, ratio, settings.shape === 'fill');
    const pixels = `${Math.round(width * ratio)} x ${Math.round(height * ratio)}`;
    paint(el, `
    <h1>Screen Size</h1>
    <ol>${rows.join('')}</ol>
    <div class="panel"><header><span>${SIZES[pick].name}</span><span>${pick + 1} of ${SIZES.length}</span></header><p>${about}</p>
      <p>This window is ${pixels}. Press F to use the whole screen.</p><p>Up and Down to look, Enter to use it, Esc to go back.</p></div>`);
  }
  function move(step) {
    pick = Math.max(0, Math.min(pick + step, SIZES.length - 1));
    draw();
  }
  /** Uses it right away and keeps the list open, so you can see it and try another. */
  function use(i) {
    pick = i;
    const { id } = SIZES[i];
    // CRT comes with room at the edges. Set another amount under CRT edges, and it stays while you use CRT.
    if (id === 'crt' && settings.edges === 'none') settings.edges = 'medium';
    if (id !== 'crt' && settings.size === 'crt') settings.edges = 'none';
    setFit({ size: id });
    draw();
  }
  function close() {
    pick = null;
    closed();
  }
  function press(key) {
    const step = { up: -1, down: 1, 'page-up': -ROWS, 'page-down': ROWS }[key];
    if (step) move(step);
    else if (key === 'select' || key === 'right') use(pick);
    else if (key === 'exit' || key === 'left') close();
  }

  return {
    draw,
    move,
    use,
    close,
    press,
    isOpen: () => pick !== null,
    open() {
      pick = SIZES.indexOf(sizeOf(settings.size));
      draw();
    },
    /** Another screen or page comes instead. */
    forget() { pick = null; },
  };
}
