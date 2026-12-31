// On Demand: everything that isn't live, to start whenever you like. The movies come first, by genre.
// It's a list next to the guide: the same programs are still on their channels at their own times.

import { genreName, genreOf } from './genres.js';

export const ROWS = 7; // as many as fit between the picture and the buttons
const isMovie = (station) => genreOf(station) === 'movies';
/** For the alphabet: "The Notebook" is under the N. */
const sortName = (name) => name.replace(/^(the|an?)\s+/i, '').toLowerCase();

/**
 * The lists to pick from: all movies, each movie channel, and then the shows of every other genre.
 * A title is { show, station, episodes }. Something that's on two channels is listed once.
 */
export function libraryOf(stations, isLive = () => false) {
  const lists = new Map();
  const put = (id, name, icon, station, episode) => {
    if (!lists.has(id)) lists.set(id, { id, name, icon, titles: new Map() });
    const { titles } = lists.get(id);
    const key = episode.show.trim().toLowerCase();
    if (!titles.has(key)) titles.set(key, { show: episode.show, station, episodes: [] });
    const title = titles.get(key);
    if (title.station === station) title.episodes.push(episode);
  };
  for (const movies of [true, false]) {
    for (const station of stations.filter((s) => isMovie(s) === movies)) {
      const genre = genreOf(station);
      for (const episode of station.episodes) {
        if (isLive(episode)) continue;
        if (movies) put('movies', 'All Movies', 'movies', station, episode);
        if (movies) put(`movies ${station.number}`, station.name, 'movies', station, episode);
        else put(genre, genreName(genre), genre, station, episode);
      }
    }
  }
  const byName = (a, b) => sortName(a.show).localeCompare(sortName(b.show), 'en', { numeric: true });
  return [...lists.values()].map((list) => ({ ...list, titles: [...list.titles.values()].sort(byName) }));
}

/** Where a list of `count` starts, so that row `at` is on the screen. */
export const topOf = (at, count, rows = ROWS) => Math.max(0, Math.min(at - Math.floor(rows / 2), count - rows));

/** `lists()` gives libraryOf(), `play(title)` starts a title or opens its episodes, `facts(title)` is the text on its right. */
export function createOnDemand(el, { paint, esc, icons, lists, facts, about, play, credit, logo, date, clock, row, fit, back }) {
  let list = 0; //     the row on the left
  let at = 0; //       the title on the right
  let right = false; // which side the keys are on
  let id = null; //    the list that's open. Its place can change when channels come and go

  /** The lists as they are now, with our place in them put right. */
  function all() {
    const found = lists();
    const i = found.findIndex((l) => l.id === id);
    list = i >= 0 ? i : Math.min(list, Math.max(0, found.length - 1));
    id = found[list]?.id ?? null;
    at = Math.max(0, Math.min(at, (found[list]?.titles.length ?? 1) - 1));
    return found;
  }
  const titles = () => all()[list]?.titles ?? [];
  function choose(i) {
    const found = all();
    list = (i + found.length) % found.length;
    id = found[list]?.id;
    at = 0;
  }

  function genreRow(l, i) {
    const state = i !== list ? '' : right ? 'here' : 'on';
    return `<button type="button" tabindex="-1" class="cell ${state}" data-list="${i}">${icons[l.icon] ?? icons.variety}
      <span style="${fit(l.name, 11)}">${esc(l.name)}</span><em>${l.titles.length}</em></button>`;
  }
  function draw() {
    const found = all();
    if (!found.length) right = false;
    const open = found[list];
    const title = open?.titles[at];
    const left = topOf(list, found.length);
    const top = topOf(at, open?.titles.length ?? 0);
    const hint = right ? 'Enter: watch from the beginning. Left: back to the genres' : 'Right: pick something to watch';
    paint(el, `
      <div class="status">${title ? logo(title.station) : ''}
        <span class="list">On Demand</span><span class="date">${date()}</span><span class="clock">${clock()}</span>
        <span class="station">${open ? esc(open.name) : ''}</span>
        <span class="slot">${open ? `${at + 1} of ${open.titles.length}` : ''}</span></div>
      <div class="about"><p>${title ? esc(about(title)) : 'Nothing to pick from yet. Shows and movies turn up here once they are on a channel.'}</p>${title ? credit(title) : ''}</div>
      <div class="lists" role="menu" aria-label="Genres">${found.slice(left, left + ROWS).map((l, i) => genreRow(l, left + i)).join('')}</div>
      <div class="titles" role="menu" aria-label="Titles">${(open?.titles ?? []).slice(top, top + ROWS).map((t, i) => `<button type="button" tabindex="-1" class="cell ${right && top + i === at ? 'on' : ''}" data-title="${top + i}"><span style="${fit(t.show)}">${esc(t.show)}</span><em>${esc(facts(t))}</em></button>`).join('')}</div>
      <div class="mode"><span>${hint}</span></div>
      <div class="icons">${row()}</div>`);
  }
  function press(key) {
    const step = { up: -1, down: 1, 'page-up': -ROWS, 'page-down': ROWS }[key];
    if (step && right) at += step;
    else if (step) choose(Math.abs(step) > 1 ? Math.max(0, Math.min(list + step, all().length - 1)) : list + step);
    else if (key === 'exit' || (key === 'left' && !right)) return back();
    else if (key === 'left') right = false;
    else if (!right && (key === 'right' || key === 'select')) right = titles().length > 0;
    else if (key === 'select' || key === 'info') {
      const title = titles()[at];
      return title && play(title, key === 'info');
    }
    draw();
  }

  return {
    draw,
    press,
    open() { right = false; draw(); },
    /** The title that's picked, or undefined. */
    picked: () => (right ? titles()[at] : undefined),
    click(target) {
      const of = (name) => target.closest(`[data-${name}]`)?.getAttribute(`data-${name}`);
      if (of('list')) {
        right = false;
        choose(Number(of('list')));
        draw();
      } else if (of('title')) {
        right = true;
        at = Number(of('title'));
        draw();
        play(titles()[at]);
      }
    },
    /** Scrolling moves the side the mouse is on. */
    wheel(target, step) {
      if (target.closest('.titles') && titles().length) {
        right = true;
        press(step > 0 ? 'down' : 'up');
      } else if (target.closest('.lists')) {
        right = false;
        choose(Math.max(0, Math.min(list + step, all().length - 1)));
        draw();
      }
    },
  };
}
