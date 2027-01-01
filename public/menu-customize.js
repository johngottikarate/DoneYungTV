// The panel on the main menu where you make it your own. Up and Down pick a row, Left and Right change it, and you see it
// on the menu right away. Under the rows is everything there is to pick for the one you're on. What there is, is in
// menu-style.js.

import { createColorPicker } from './color-picker.js';
import { COLORS, colorOf } from './colors.js';
import { button, esc } from './html.js';
import { LOOKS } from './look.js';
import {
  choicesFor, codeOf, dropSaved, fromCode, menuLook, MOST_SAVED, saved, saveThis, setMenuLook, styleNow, surprise, themeNow, themes,
  wear, wearFrom, wearNormal,
} from './menu-style.js';
import { save, settings } from './settings.js';

const swatchOf = ({ from, to }) => (from === to ? from : `linear-gradient(135deg, ${from}, ${to})`);

/** `el` is where the panel goes. `changed(what)` puts it on the menu. */
export function createCustomize(el, { changed }) {
  let at = 0; //     the row you're on
  let note = ''; //  what just happened, in place of the text about the row

  const colors = createColorPicker(el, {
    draw,
    isShown: () => !el.hidden && Boolean(rows[at].part),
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
        if (saveThis()) note = `Saved as ${saved().at(-1).name}.`;
        else note = saved().length < MOST_SAVED ? 'You saved this one already.' : 'No room. Remove one under Theme first.';
      },
    },
    { label: 'Share', about: 'Send this code to a friend. Got one? Paste it here.', code: true, press: () => copy() },
    { label: 'Back to normal', about: 'The way this look came. What you saved stays.', press() { wearNormal(); changed('theme'); } },
    { label: 'Done', about: 'Esc does the same.', press: () => close() },
  ];
  let rows = all; // the ones that are there in this look
  const valueOf = (row) => row.value?.() ?? row.list?.().find(({ on }) => on)?.name ?? '';

  // ---- what you do ----

  function go(to) {
    at = (to + rows.length) % rows.length;
    note = '';
    colors.leave();
    draw();
  }
  /** The next or the one before it, around and around. */
  function step(by) {
    const row = rows[at];
    if (row.part) return row.press();
    if (!row.list) return;
    const list = row.list();
    const now = list.findIndex(({ on }) => on);
    row.pick(list[now < 0 ? 0 : (now + by + list.length) % list.length].id);
    draw();
  }
  function use(i = at) {
    note = '';
    at = i;
    if (!rows[i].press) return step(1);
    rows[i].press();
    if (!el.hidden) draw();
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(codeOf(styleNow()));
      note = 'Copied. Paste it in a message to a friend.';
    } catch {
      el.querySelector('input').select();
      note = 'Press Ctrl+C to copy it.';
      return;
    }
    draw();
  }
  function paste(text) {
    const style = fromCode(text);
    if (!style) return;
    wearFrom(style);
    changed('look');
    note = 'It\'s on. Save it if you like it.';
    draw();
  }
  function open() {
    el.hidden = false;
    go(0);
  }
  function close() {
    el.hidden = true;
    colors.leave();
  }

  function press(key) {
    if (colors.isOpen()) return colors.press(key);
    if (key === 'up' || key === 'down') go(at + (key === 'up' ? -1 : 1));
    else if (key === 'left' || key === 'right') step(key === 'right' ? 1 : -1);
    else if (key === 'select') use();
    else if (key === 'exit' || key === 'settings') close();
  }
  el.addEventListener('click', (e) => {
    const { color: id, part, row, pick, drop, clear } = e.target.closest('button')?.dataset ?? {};
    if (id) return colors.click({ color: id, part });
    if (row) {
      if (rows[row].list || rows[row].part) go(Number(row)); // shows what there is, and changes nothing yet
      else use(Number(row));
    }
    if (pick) { rows[at].pick(rows[at].list()[pick].id); draw(); }
    if (drop) { dropSaved(Number(drop)); draw(); }
    if (clear) { rows[at].clear(); draw(); }
  });
  el.addEventListener('input', (e) => paste(e.target.value));

  // ---- drawing ----

  function options({ list, part, code, about, clear }) {
    const text = `<p>${esc(note || about || '')}</p>`;
    const cleared = clear && styleNow()[part] && !colors.isOpen(); // while you go through them, Esc does that
    if (part) return colors.panel(part) + (cleared ? button('data-clear="1" class="chip"', 'No color of my own') : '');
    if (code) return `${text}<input value="${esc(codeOf(styleNow()))}" spellcheck="false" aria-label="The code of this menu">`;
    if (!list) return text;
    const chips = list().map(({ name, on, drop }, i) => {
      const chip = button(`data-pick="${i}" class="chip ${on ? 'on' : ''}"`, esc(name));
      const gone = `data-drop="${drop}" class="chip" title="Remove ${esc(name)}"`;
      return drop === undefined ? chip : `<span>${chip}${button(gone, '×')}</span>`;
    });
    return `${text}<div class="chips ${chips.length === 3 ? 'three' : ''}">${chips.join('')}</div>`;
  }
  function draw() {
    const now = rows[at];
    rows = all.filter(({ isThere }) => !isThere || isThere());
    at = Math.max(0, rows.indexOf(now));
    const list = rows.map((row, i) => button(
      `data-row="${i}" class="row ${row.list || row.part ? '' : 'half'} ${i === at ? 'on' : ''}"`,
      `<span>${row.label}</span><em>${esc(valueOf(row))}</em>`,
    ));
    el.innerHTML = `<h2>Customize</h2>${list.join('')}<div class="options">${options(rows[at])}</div>`;
  }

  return { open, close, press, isOpen: () => !el.hidden };
}
