// The Settings screen: a page with rows on the left, and what the row is about on the right.
// Which pages and rows there are is in settings-pages.js.

import { createColorPicker } from './color-picker.js';
import { button } from './html.js';
import { screen, show } from './open-screen.js';
import { paint } from './page.js';
import { save, settings } from './settings.js';
import { createPages } from './settings-pages.js';
import { createSizeList } from './size-list.js';

/** `apply()` puts the settings on the TV. For the others, see createPages in settings-pages.js. */
export function createSettingsScreen(el, { openGuide, backTo, apply, ...tv }) {
  let choice = 0; // the row you're on
  let cameFrom = 'tv'; // the guide or the TV: where Settings was opened, and where it goes back to
  let sizesFrom = 'tv'; // the same for the list of screen sizes, which can also be opened from Settings

  const setFit = (change) => {
    Object.assign(settings, change);
    apply();
    save();
  };
  const sizes = createSizeList(el, { setFit, closed: leaveSizes });
  const colors = createColorPicker(el, { draw, isShown: () => screen === 'settings' && Boolean(rows()[choice].part) });
  const itself = { open, leave, draw, refresh, openSizes, openColors: colors.open, setFit, cameFrom: () => cameFrom };
  const { main } = createPages(itself, { apply, ...tv });
  let page = main;
  const rows = (of = page) => of.rows.filter((row) => row.isThere?.() ?? true);

  const remember = () => { if (screen !== 'settings') cameFrom = screen === 'guide' ? 'guide' : 'tv'; };

  /** Opens a page, with the row called `label` picked. When you go back, that's the row you came from. */
  function open(to = main, label = screen === 'settings' ? page.row : undefined) {
    remember();
    choice = to.startAt?.() ?? Math.max(0, rows(to).findIndex((row) => row.label === label));
    page = to;
    colors.leave();
    sizes.forget();
    show('settings');
    draw();
  }
  /** One step back: from Picture or Look to Settings, and from there to where you were. */
  function leave() {
    if (page.back) open(page.back);
    else close();
  }
  /** Out of Settings, from any page. */
  function close() {
    if (cameFrom === 'guide') openGuide();
    else show('tv');
  }
  function openSizes() {
    remember();
    sizesFrom = screen;
    show('settings');
    sizes.open();
  }
  function leaveSizes() {
    if (sizesFrom === 'settings') draw();
    else backTo(sizesFrom === 'guide' ? 'guide' : 'tv');
  }

  function use(i) {
    choice = i;
    colors.leave();
    rows()[i].press();
    refresh();
  }
  function press(key) {
    if (sizes.isOpen()) return sizes.press(key);
    if (colors.isOpen()) return colors.press(key);
    const step = { up: -1, down: 1 }[key];
    if (step) {
      const { length } = rows();
      choice = (choice + step + length) % length;
      draw();
    }
    if (key === 'select' || key === 'right' || key === 'left') use(choice);
    if (key === 'exit') leave();
  }
  function click(target) {
    const { color, part, setting, pickSize } = target.closest('button')?.dataset ?? {};
    if (color) colors.click({ color, part });
    else if (setting) use(Number(setting));
    else if (pickSize) sizes.use(Number(pickSize));
  }

  function draw() {
    if (sizes.isOpen()) return sizes.draw();
    const list = rows().map(({ label, value }, i) => {
      const inside = `<span>${label}</span><em>${value?.() ?? ''}</em>`;
      return `<li>${button(`data-setting="${i}" class="cell ${i === choice ? 'on' : ''}"`, inside)}</li>`;
    });
    const row = rows()[choice];
    const about = row.part ? colors.panel(row.part) : `<p>${row.about?.() ?? ''}</p>`;
    paint(el, `
    <h1>${page.title}</h1>
    <ol>${list.join('')}</ol>
    <div class="panel"><header><span>${page.header(row)}</span></header>${about}
      ${page.below?.() ?? ''}</div>`);
  }
  /** Something it shows may have changed. */
  function refresh() { if (screen === 'settings') draw(); }

  return {
    openSizes,
    press,
    click,
    refresh,
    open: (label) => open(main, label),
    toggle() {
      if (screen === 'settings' && !sizes.isOpen()) close();
      else open();
    },
    toggleSizes() {
      if (screen === 'settings' && sizes.isOpen()) sizes.close();
      else openSizes();
    },
    wheel(step) { if (sizes.isOpen()) sizes.move(step); },
  };
}
