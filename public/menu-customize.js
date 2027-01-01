// The panel on the main menu where you make it your own. Up and Down pick a row, Left and Right change it, and you see it
// on the menu right away. How the panel works is in menu-panel.js, and what there is to pick in menu-style.js.

import { createColorPicker } from './color-picker.js';
import { COLORS, colorOf } from './colors.js';
import { button, esc } from './html.js';
import { LOOKS } from './look.js';
import { createPanel } from './menu-panel.js';
import {
  choicesFor, codeOf, dropSaved, fromCode, menuLook, MOST_SAVED, saved, saveThis, setMenuLook, styleNow, surprise, themeNow, themes,
  wear, wearFrom, wearNormal,
} from './menu-style.js';
import { save, settings } from './settings.js';

const swatchOf = ({ from, to }) => (from === to ? from : `linear-gradient(135deg, ${from}, ${to})`);

/** `el` is where the panel goes. `changed(what)` puts it on the menu. */
export function createCustomize(el, { changed }) {
  const colors = createColorPicker(el, {
    draw: () => panel.draw(),
    isShown: () => panel.isOpen() && Boolean(panel.rowNow().part),
    of: {
      colorsFor: () => COLORS,
      picksNow: styleNow,
      pickColor(part, id) { wear({ [part]: id ?? '' }); changed(part); },
      colorName: (part) => colorOf(styleNow()[part])?.name ?? 'Normal',
      swatch: (part, id) => swatchOf(colorOf(id)),
    },
  });

  // ---- the rows ----

  /** A row with a list to pick from. `list()` gives { id, name, on, drop }, and `pick(id)` puts one on. */
  const choice = (key, label, about) => ({
    label,
    about,
    isThere: () => choicesFor(key).length > 1,
    list: () => choicesFor(key).map(([id, name]) => ({ id, name, on: styleNow()[key] === id })),
    pick(id) { wear({ [key]: id }); changed(key); },
  });
  const color = (part, label) => ({
    label,
    part,
    value: () => colorOf(styleNow()[part])?.name ?? 'Normal',
    press: () => colors.open(part),
    clear() { wear({ [part]: '' }); changed(part); },
  });

  const all = [
    {
      label: 'Theme',
      about: 'Everything in one go. Each look has its own.',
      value: () => themeNow()?.name ?? 'Your own',
      list: () => themes().map(({ name, mine }, i) => ({ id: i, name, on: themeNow()?.name === name, drop: mine })),
      pick(i) { wear(themes()[i].style); changed('theme'); },
    },
    {
      label: 'Look',
      about: 'Only for the menu: the TV has its own. Each look remembers what you pick here.',
      list: () => Object.entries(LOOKS).map(([id, name]) => ({ id, name, on: menuLook() === id })),
      pick(id) { setMenuLook(id); changed('look'); },
    },
    choice('ball', 'Ball', 'What it\'s made of.'),
    choice('back', 'Background', 'What\'s behind it.'),
    color('main', 'Main color'),
    color('accent', 'Highlight'),
    choice('rings', 'Rings', 'Tubes of light around the ball.'),
    choice('air', 'In the air', 'What floats around.'),
    choice('size', 'Size', 'How big the ball is.'),
    choice('feel', 'Feel', 'How it moves when you spin it. Try it: you can drag the ball right now.'),
    choice('motion', 'Motion', 'How fast everything else moves.'),
    choice('logo', 'Name', 'The colors of the name on the ball.'),
    {
      label: 'Surprise me',
      about: 'Another ball, background and colors every time.',
      press() { surprise(); changed('theme'); },
    },
    {
      label: 'Save this',
      about: 'Keeps it as a theme of yours. It\'s under Theme.',
      value: () => `${saved().length}/${MOST_SAVED}`,
      press() {
        if (saveThis()) panel.say(`Saved as ${saved().at(-1).name}.`);
        else panel.say(saved().length < MOST_SAVED ? 'You saved this one already.' : 'No room. Remove one under Theme first.');
      },
    },
    { label: 'Share', about: 'Send this code to a friend. Got one? Paste it here.', code: true, press: () => copy() },
    { label: 'Back to normal', about: 'The way this look came. What you saved stays.', press() { wearNormal(); changed('theme'); } },
    { label: 'Done', about: 'Esc does the same.', press: () => panel.close() },
  ];

  const panel = createPanel(el, { title: 'Customize', all, under, colors: () => colors, drop: dropSaved });

  // ---- what you do ----

  async function copy() {
    try {
      await navigator.clipboard.writeText(codeOf(styleNow()));
      panel.say('Copied. Paste it in a message to a friend.');
    } catch {
      el.querySelector('input').select();
      panel.say('Press Ctrl+C to copy it.');
      return;
    }
    panel.draw();
  }
  el.addEventListener('input', (e) => {
    const style = fromCode(e.target.value);
    if (!style) return;
    wearFrom(style);
    changed('look');
    panel.say('It\'s on. Save it if you like it.');
    panel.draw();
  });

  /** What's under the rows, for the ones that have more than a list. */
  function under({ part, code }, text) {
    if (code) return `${text}<input value="${esc(codeOf(styleNow()))}" spellcheck="false" aria-label="The code of this menu">`;
    if (!part) return null;
    const cleared = styleNow()[part] && !colors.isOpen(); // while you go through them, Esc does that
    return colors.panel(part) + (cleared ? button('data-clear="1" class="chip"', 'No color of my own') : '');
  }

  return panel;
}
