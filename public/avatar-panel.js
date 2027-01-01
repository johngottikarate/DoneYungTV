// The panel next to your avatar: tabs at the top, the rows of the tab under them, and everything there is to pick for the row you're
// on at the bottom. Up and Down pick a row, Left and Right change it, and Page Up and Page Down go to another tab.
//
// A row is { label, about, value } with one of these:
// - get() and set(n), from `min` to `max`: a slider, with `low` and `high` as the words at its ends
// - list() and pick(id): things to pick from, as { id, name, on, drop }
// - part: a color, see color-picker.js. clear() goes back to how it came, unless came() says it is
// - press(): does something
// - code: a text to copy, and a place to paste one

import { button, esc } from './html.js';

/** `tabs` is from avatar-rows.js, and `colors()` the color picker. `went(tab)` is called when you go to another tab. */
export function createAvatarPanel(el, { tabs, colors, went, drop, pasted }) {
  let tab = tabs[0];
  let at = 0; //      the row you're on
  let level = ''; //  'tabs' or 'parts' while the arrow keys are up there
  let note = ''; //   what just happened, in place of the text about the row
  let rows = [];
  let seen; //        what was picked the last time
  let sliding = null; // the slider you have in your hand
  const parts = {}; // the smaller tab you're on, for each tab that has them
  el.innerHTML = '<nav></nav><nav class="parts"></nav><div class="rows"></div><div class="options"></div>';
  const [top, small, body, under] = el.children;

  const partOf = () => tab.parts && (parts[tab.id] ?? Object.keys(tab.parts)[0]);
  const clampTo = ({ min, max }, n) => Math.max(min, Math.min(n, max));

  // ---- what you do ----

  function go(to) {
    at = (to + rows.length) % rows.length;
    note = '';
    colors().leave();
    draw();
    body.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }
  function open(id) {
    tab = tabs.find((one) => one.id === id) ?? tabs[0];
    at = 0;
    note = '';
    body.scrollTop = 0;
    colors().leave();
    went(tab, partOf());
    draw();
  }
  function openPart(id) {
    parts[tab.id] = id;
    open(tab.id);
  }
  /** One step to the left or the right. */
  function step(by) {
    const row = rows[at];
    if (row.set) {
      const size = row.step ?? 0.05;
      row.set(clampTo(row, Math.round((row.get() + by * size) / size) * size));
    } else if (row.list) {
      const list = row.list();
      const now = list.findIndex(({ on }) => on);
      row.pick(list[now < 0 ? 0 : (now + by + list.length) % list.length].id);
    } else if (row.part) return colors().open(row.part);
    draw();
  }
  function use() {
    const row = rows[at];
    note = '';
    if (row.press) row.press();
    else return step(1);
    draw();
  }
  /** The arrow keys on the tabs, above the rows. */
  function pressTabs(key) {
    const isTabs = level === 'tabs';
    const ids = isTabs ? tabs.map(({ id }) => id) : Object.keys(tab.parts);
    const by = { left: -1, right: 1 }[key];
    if (by) {
      const to = ids[(ids.indexOf(isTabs ? tab.id : partOf()) + by + ids.length) % ids.length];
      return isTabs ? open(to) : openPart(to);
    }
    if (key === 'up') level = isTabs ? '' : 'tabs';
    else level = isTabs && tab.parts ? 'parts' : '';
    if (!level) return go(key === 'up' ? rows.length - 1 : 0);
    return draw();
  }
  function press(key) {
    if (colors().isOpen()) return colors().press(key);
    if (level && ['up', 'down', 'left', 'right', 'select'].includes(key)) {
      pressTabs(key);
      return true;
    }
    if (key === 'up' && at === 0) {
      level = tab.parts ? 'parts' : 'tabs';
      draw();
      return true;
    }
    const by = { left: -1, right: 1, 'page-up': -1, 'page-down': 1 }[key];
    if (key === 'up' || key === 'down') go(at + (key === 'up' ? -1 : 1));
    else if (key === 'left' || key === 'right') step(by);
    else if (by) open(tabs[(tabs.indexOf(tab) + by + tabs.length) % tabs.length].id);
    else if (/^[1-9]$/.test(key) && tabs[key - 1]) open(tabs[key - 1].id);
    else if (key === 'select') use();
    else return false;
    return true;
  }

  // ---- the mouse ----

  el.addEventListener('click', (e) => {
    level = '';
    const { color: id, part, tab: to, small: smaller, row, pick, drop: gone, clear } = e.target.closest('button')?.dataset ?? {};
    if (id) return colors().click({ color: id, part });
    if (to) return open(to);
    if (smaller) return openPart(smaller);
    if (row) {
      go(Number(row));
      if (rows[at].press) use();
    }
    if (pick) { note = ''; rows[at].pick(rows[at].list()[pick].id); }
    if (gone) drop(Number(gone));
    if (clear) rows[at].clear();
    if (pick || gone || clear) draw();
  });
  function slideTo(x) {
    const line = body.querySelector(`[data-range="${sliding}"]`);
    const row = rows[sliding];
    if (!line || !row?.set) return;
    const { left, width } = line.getBoundingClientRect();
    const size = row.step ?? 0.01;
    let to = row.min + Math.max(0, Math.min((x - left) / width, 1)) * (row.max - row.min);
    if (row.min < 0 && Math.abs(to) < 0.06) to = 0; // the middle holds on a little, so you find the way back
    row.set(clampTo(row, Math.round(to / size) * size));
    draw();
  }
  body.addEventListener('pointerdown', (e) => {
    const line = e.target.closest('[data-range]');
    if (!line || e.button) return;
    sliding = Number(line.dataset.range);
    if (sliding !== at) go(sliding);
    slideTo(e.clientX);
  });
  addEventListener('pointermove', (e) => { if (sliding !== null) slideTo(e.clientX); });
  for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { sliding = null; });
  under.addEventListener('input', (e) => { if (e.target.matches('.code')) pasted(e.target.value); });

  // ---- drawing ----

  function rowOf(row, i) {
    const on = i === at ? 'on' : '';
    if (row.set) {
      const [n, { min, max }] = [row.get(), row];
      const from = min < 0 ? 50 : 0;
      const to = (n - min) / (max - min) * 100;
      const fill = `left: ${Math.min(from, to)}%; width: ${Math.abs(to - from)}%`;
      return `<div class="row range ${on} ${row.low || row.high ? '' : 'plain'}">
        <button type="button" tabindex="-1" data-row="${i}">${esc(row.label)}</button>
        <small>${esc(row.low ?? '')}</small>
        <div data-range="${i}" class="${min < 0 ? 'both' : ''}"><u style="${fill}"></u><i style="left: ${to}%"></i></div>
        <small>${esc(row.high ?? '')}</small></div>`;
    }
    const value = row.value?.() ?? row.list?.().find(({ on: now }) => now)?.name ?? '';
    const swatch = row.part && colors().now(row.part) ? `<i style="--swatch: ${colors().now(row.part)}"></i>` : '';
    return button(`data-row="${i}" class="row ${on}"`, `<span>${esc(row.label)}</span><em>${swatch}${esc(value)}</em>`);
  }
  function options(row) {
    const text = note || row.about ? `<p>${esc(note || row.about)}</p>` : '';
    if (row.code) return `${text}<input class="code" value="${esc(row.code())}" spellcheck="false" aria-label="The code of this avatar">`;
    if (row.part) {
      return colors().panel(row.part) + (row.came() || colors().isOpen() ? '' : button('data-clear="1" class="chip"', 'As it came'));
    }
    if (!row.list) return text;
    const chips = row.list().map(({ name, on, drop: nr }, i) => {
      const chip = button(`data-pick="${i}" class="chip ${on ? 'on' : ''}"`, esc(name));
      const gone = `data-drop="${nr}" class="chip" title="Remove ${esc(name)}"`;
      return nr === undefined ? chip : `<span>${chip}${button(gone, '×')}</span>`;
    });
    return `${text}<div class="chips">${chips.join('')}</div>`;
  }
  const tabButton = (what, id, name, on) => button(`data-${what}="${id}" class="${on ? 'on' : ''}"`, esc(name));
  function draw() {
    rows = tab.rows(partOf());
    at = Math.min(at, rows.length - 1);
    el.dataset.level = level;
    top.innerHTML = tabs.map(({ id, name }) => tabButton('tab', id, name, id === tab.id)).join('');
    small.innerHTML = Object.entries(tab.parts ?? {}).map(([id, name]) => tabButton('small', id, name, id === partOf())).join('');
    small.hidden = !tab.parts;
    body.innerHTML = rows.map(rowOf).join('');
    under.innerHTML = options(rows[at]);
    const picked = under.querySelector('[data-pick].on'); // a long list goes along with what you picked
    if (picked?.dataset.pick !== seen) picked?.scrollIntoView({ block: 'nearest' });
    seen = picked?.dataset.pick;
  }

  return {
    press, draw, open,
    /** In place of the text about the row, until you go to another one. */
    say(words) { note = words; draw(); },
    onColor: () => Boolean(rows[at]?.part),
  };
}
