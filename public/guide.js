// The guide: five channels, and what's on them for 90 minutes. Up and down goes through the channels, left and
// right through time. The list of genres (C) opens on top of it.

import { about, stationLogo } from './episodes.js';
import { genreName, genreOf, genresOf } from './genres.js';
import { CELLS, HALF_HOUR, WINDOW, guideRows } from './guide-rows.js';
import { button, esc } from './html.js';
import { icons } from './icons.js';
import { internet, stations, update } from './lineup.js';
import { current } from './on-now.js';
import { screen, show } from './open-screen.js';
import { paint } from './page.js';
import { nowPlaying } from './schedule.js';
import { clock, day, now, weekday } from './time.js';

const ROWS = 5;
const NAMES = 8.8; // rem, the channel names on the left

const earliest = () => Math.floor(now() / HALF_HOUR) * HALF_HOUR;

/** `iconRow` is from icon-row.js, and `whoLine()` says which friend is on. */
export function createGuide(el, { tune, watch, openDetails, iconRow, whoLine }) {
  let from = 0; //         when the 90 minutes start
  let station = null; //   the channel you're on in here...
  let airing = null; //    ...and the program
  let top = 0; //          the first row you see
  let genre = 'all';
  let menu = null; //      the row in the list of genres, or null while that's closed

  const listed = () => (genre === 'all' ? stations : stations.filter((s) => genreOf(s) === genre));

  /** Goes to what's on that channel at that time. */
  function focus(channel, time) {
    station = channel;
    airing = channel ? nowPlaying(channel, time) : null;
    const row = listed().indexOf(channel);
    if (row < top) top = Math.max(0, row);
    if (row >= top + ROWS) top = row - ROWS + 1;
  }
  function open() {
    if (!listed().includes(current)) genre = 'all';
    from = earliest();
    top = Math.max(0, Math.min(listed().indexOf(current) - 1, listed().length - ROWS));
    focus(current, now());
    show('guide');
    draw();
  }

  // ---- moving around ----

  /** The moment that up and down line up on: the visible start of the program you're on. */
  const lineUp = () => Math.max(airing?.start ?? 0, from, from === earliest() ? now() : 0) + 0.01;

  function moveRow(step) {
    const list = listed();
    const row = list.indexOf(station) + step;
    // One at a time goes around from the last to the first. A whole page stops at the end.
    const to = Math.abs(step) > 1 ? Math.max(0, Math.min(row, list.length - 1)) : (row + list.length) % list.length;
    focus(list[to], lineUp());
    draw();
  }
  function later() {
    if (airing.end > from + WINDOW) {
      from += HALF_HOUR;
      return;
    }
    focus(station, airing.end + 0.01);
    while (airing.start >= from + WINDOW - 60) from += HALF_HOUR;
  }
  function earlier() {
    if (airing.start < from) {
      from = Math.max(earliest(), from - HALF_HOUR);
    } else if (airing.start > earliest()) {
      focus(station, airing.start - 0.01);
      while (airing.end <= from + 60 && from > earliest()) from -= HALF_HOUR;
    }
  }
  /** Nothing is locked to its time slot: on now joins in progress, anything else plays from the start. */
  function select() {
    if (airing && (now() < airing.start || airing.end <= now())) return watch(station, airing.episode);
    show('tv');
    tune(station);
  }
  function press(key) {
    const step = { up: -1, down: 1, 'page-up': -ROWS, 'page-down': ROWS }[key];
    if (step) return moveRow(step);
    if (key === 'left' || key === 'right') {
      if (airing && key === 'right') later();
      else if (airing) earlier();
      return draw();
    }
    if (key === 'select') return select();
    if (key === 'info' && airing) return openDetails(station, airing);
    if (key === 'exit') return show('tv');
  }

  // ---- the list of genres ----

  /** Opens the list, on any screen, or closes it. */
  function toggleGenres() {
    const wasOpen = screen === 'guide' && menu !== null;
    if (screen !== 'guide') open();
    menu = wasOpen ? null : Math.max(0, genresOf(stations).findIndex(({ id }) => id === genre));
    draw();
  }
  /** Without one, it only closes the list. */
  function setGenre(picked) {
    menu = null;
    if (picked) {
      genre = picked.id;
      top = 0;
      focus(listed().includes(station) ? station : listed()[0], Math.max(now(), from));
    }
    draw();
  }
  /** While the list is open it gets every button first. True if the button did its job here. */
  function pressGenres(key) {
    if (menu === null) return false;
    const all = genresOf(stations);
    const step = { up: -1, down: 1 }[key];
    if (step) {
      menu = (menu + step + all.length) % all.length;
      draw();
      return true;
    }
    if (key) setGenre(key === 'select' ? all[menu] : null); // anything else closes it
    return ['select', 'exit', 'left', 'right', 'page-up', 'page-down'].includes(key);
  }
  /** The same for a click. One next to the list only closes it. */
  function clickGenres(target) {
    if (menu === null) return false;
    setGenre(genresOf(stations)[target.closest('[data-genre]')?.dataset.genre]);
    return !target.closest('.icons');
  }

  // ---- the mouse ----

  /** The program under the mouse. A shared cell holds several, so go by position. */
  function pointAt(cell, x) {
    const { left, width } = cell.parentElement.getBoundingClientRect();
    const { channel, time, end } = cell.dataset;
    const pointed = from + ((x - left) / width) * WINDOW;
    const inside = Math.max(Number(time) + 0.01, Math.min(pointed, Number(end) - 0.01));
    focus(stations.find(({ number }) => number === Number(channel)), end ? inside : now());
  }
  el.addEventListener('mousemove', (e) => {
    if (menu !== null) {
      const row = e.target.closest('[data-genre]')?.dataset.genre;
      if (!row || Number(row) === menu) return;
      menu = Number(row);
      return draw();
    }
    const cell = e.target.closest('[data-channel]');
    if (!cell) return;
    pointAt(cell, e.clientX);
    draw();
  });
  el.addEventListener('contextmenu', (e) => {
    const cell = e.target.closest('[data-channel]');
    if (!cell) return;
    e.preventDefault();
    pointAt(cell, e.clientX);
    if (airing) openDetails(station, airing);
  });

  // ---- drawing ----

  /** What you're on: the channel and time at the top, and what it's about. */
  function status() {
    const e = airing?.episode;
    const slot = airing ? `${clock(airing.start)} to ${clock(airing.end)}` : '';
    const text = e
      ? `${esc(e.show)}. [${esc(e.rating ?? 'No Rating')}] ${esc(about(e).slice(e.show.length + 2))}`
      : 'Nothing is scheduled on this station.';
    return `<div class="status">${station ? stationLogo(station) : ''}
      <span class="list">${esc(genreName(genre))}</span>
      <span class="date">${weekday(now())}</span><span class="clock">${clock(now())}</span>
      <span class="station">${station ? `${esc(station.name)} ${station.number}` : ''}</span><span class="slot">${slot}</span></div>
    <div class="about"><p>${text}</p></div>`;
  }
  function times() {
    const halfHours = [0, 1, 2].map((i) =>
      `<span style="left:${NAMES + (i * CELLS) / 3}rem">${clock(from + i * HALF_HOUR)}</span>`);
    return `<div class="times"><span class="day">${day(from)}</span>${halfHours.join('')}</div>`;
  }
  /** The line under the rows: offline mode, an update, or which friend is on. */
  function news() {
    if (internet.mode === 'offline') return '<span>Offline mode: only videos on this PC</span>';
    const ready = update ? button('class="who-line" data-restart="1"', 'Update ready: press D to restart') : '';
    return `${ready}${whoLine()}`;
  }
  /** Small arrows above and below the rows mark the time it is now. */
  function nowMarks() {
    const at = 13.2 + 0.464 * (((now() - from) / WINDOW) * 100);
    if (at > 59.6 || now() < from) return '';
    const left = `style="left:${at.toFixed(1)}rem"`;
    return `<i class="now top" ${left}></i><i class="now bottom" ${left}></i>`;
  }
  function genreList() {
    if (menu === null) return '';
    const rows = genresOf(stations).map(({ id, name, count }, i) => button(
      `role="menuitem" class="cell ${i === menu ? 'on' : ''}" data-genre="${i}"`,
      `${icons[id] ?? icons.variety}<span>${esc(name)}</span><em>${count}</em>`,
    ));
    return `<div class="genres" role="menu" aria-label="Genres">${rows.join('')}</div>`;
  }
  function draw() {
    paint(el, `
    ${status()}
    ${times()}
    <div class="rows">${guideRows(listed().slice(top, top + ROWS), { from, station, airing })}</div>
    <div class="mode">${news()}</div>
    ${nowMarks()}
    <div class="icons">${iconRow('guide')}</div>
    ${genreList()}`);
    el.querySelector('.genres .on')?.scrollIntoView({ block: 'nearest' });
  }

  return {
    get genre() { return genre; },
    get station() { return station; },
    get airing() { return airing; },
    listed,
    open,
    draw,
    press,
    toggleGenres,
    pressGenres,
    clickGenres,
    click(cell, x) {
      pointAt(cell, x);
      select();
    },
    wheel(step) { if (menu === null) moveRow(step); },
    /** Goes to a channel, and stays at the same time. */
    goTo(channel) {
      focus(channel, lineUp());
      draw();
    },
    /** Time goes on: what's over moves out of sight. */
    tick() {
      from = Math.max(from, earliest());
      if (airing && airing.end <= from) focus(station, now());
      draw();
    },
    /** The channels changed, and the one you're on may be gone. */
    checkStation() {
      if (!station || stations.includes(station)) return;
      focus(stations.find(({ number }) => number === station.number) ?? stations[0], now());
    },
    /** The same for the genre you're in. */
    checkGenre() {
      if (!stations.some((s) => genreOf(s) === genre)) genre = 'all';
      if (menu !== null) menu = Math.min(menu, genresOf(stations).length - 1);
    },
  };
}
