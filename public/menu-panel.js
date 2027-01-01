// A panel next to the ball, so you see right away what you change: Customize (menu-customize.js) and Dance
// (menu-dance-panel.js). Up and Down pick a row, Left and Right change it, and under the rows is everything there is to
// pick for the one you're on.
//
// A row is { label, about, value, isThere } with one of these:
// - list() and pick(id): things to pick from, as { id, name, on, drop, picture }. `wide` gives each its own line, for long
//   names, and `picture` is the address of one to show above the name
// - press(): does something
// - part: a color, see color-picker.js

import { button, esc } from './html.js';

/**
 * `el` is where it goes. `under(row, text)` can draw something else under the rows, or null for the usual. `colors` is the
 * color picker, `drop(nr)` removes something you saved, and `closed()` is called when the panel goes.
 */
export function createPanel(el, { title, all, under = () => null, colors = () => null, drop = () => {}, closed = () => {} }) {
  let at = 0; //     the row you're on
  let note = ''; //  what just happened, in place of the text about the row
  let rows = all; // the ones that are there now
  const valueOf = (row) => row.value?.() ?? row.list?.().find(({ on }) => on)?.name ?? '';

  // ---- what you do ----

  function go(to) {
    at = (to + rows.length) % rows.length;
    note = '';
    colors()?.leave();
    draw();
  }
  /** The next or the one before it, around and around. */
  function step(by) {
    const row = rows[at];
    if (row.part) return row.press();
    if (!row.list) return;
    const list = row.list();
    if (!list.length) return;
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
  function open() {
    el.hidden = false;
    go(0);
  }
  function close() {
    if (el.hidden) return;
    el.hidden = true;
    colors()?.leave();
    closed();
  }

  function press(key) {
    if (colors()?.isOpen()) return colors().press(key);
    if (key === 'up' || key === 'down') go(at + (key === 'up' ? -1 : 1));
    else if (key === 'left' || key === 'right') step(key === 'right' ? 1 : -1);
    else if (key === 'select') use();
    else if (key === 'exit' || key === 'settings') close();
  }
  el.addEventListener('click', (e) => {
    const { color: id, part, row, pick, drop: gone, clear } = e.target.closest('button')?.dataset ?? {};
    if (id) return colors().click({ color: id, part });
    if (row) {
      if (rows[row].list || rows[row].part) go(Number(row)); // shows what there is, and changes nothing yet
      else use(Number(row));
    }
    if (pick) { rows[at].pick(rows[at].list()[pick].id); draw(); }
    if (gone) { drop(Number(gone)); draw(); }
    if (clear) { rows[at].clear(); draw(); }
  });

  // ---- drawing ----

  function options(row) {
    const text = `<p>${esc(note || row.about || '')}</p>`;
    const other = under(row, text);
    if (other != null) return other;
    if (!row.list) return text;
    const chips = row.list().map(({ name, on, drop: nr, picture }, i) => {
      const above = picture ? `<img src="${esc(picture)}" alt="" draggable="false">` : '';
      const chip = button(`data-pick="${i}" class="chip ${on ? 'on' : ''}"`, `${above}${esc(name)}`);
      const gone = `data-drop="${nr}" class="chip" title="Remove ${esc(name)}"`;
      return nr === undefined ? chip : `<span>${chip}${button(gone, '×')}</span>`;
    });
    const kind = row.pictures ? 'pictures' : row.wide ? 'wide' : chips.length === 3 ? 'three' : '';
    return `${text}<div class="chips ${kind}">${chips.join('')}</div>`;
  }
  function draw() {
    const now = rows[at];
    rows = all.filter(({ isThere }) => !isThere || isThere());
    at = Math.max(0, rows.indexOf(now));
    const list = rows.map((row, i) => button(
      `data-row="${i}" class="row ${row.list || row.part ? '' : 'half'} ${i === at ? 'on' : ''}"`,
      `<span>${row.label}</span><em>${esc(valueOf(row))}</em>`,
    ));
    el.innerHTML = `<h2>${title}</h2>${list.join('')}<div class="options">${options(rows[at])}</div>`;
    el.querySelector('.chip.on')?.scrollIntoView({ block: 'nearest' }); // there can be many songs
  }

  return {
    open, close, press, draw,
    isOpen: () => !el.hidden,
    rowNow: () => rows[at],
    /** In place of the text about the row, until you go to another one. */
    say(words) { note = words; },
  };
}
