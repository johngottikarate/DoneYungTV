// The program details: a menu on the left, and on the right the program, all episodes, or when it's on again.

import { about, credit, episodeName, freshEpisode, isLiveStream, sameAiring, stationLogo } from './episodes.js';
import { fitStyle } from './fit-text.js';
import { button, esc } from './html.js';
import { stations } from './lineup.js';
import { current, playing } from './on-now.js';
import { screen, show } from './open-screen.js';
import { paint } from './page.js';
import { airings, nowPlaying } from './schedule.js';
import { clock, day, now, runningTime, weekday } from './time.js';
import { toast } from './toast.js';

const ROWS = 8; // in All Episodes
const WEEK = 7 * 86400;

/** `rate(show)` opens your review of it, and `backTo(screen)` goes back to a screen the way you left it. */
export function createDetails(el, { tune, watch, rate, backTo }) {
  let station = null; // the channel and the program this is about
  let airing = null;
  let item = 1; //      the row of the menu you're on
  let times = null; //  when it's on again, while you look at that
  let pick = null; //   the row in All Episodes, or null while that's closed
  let back = 'tv'; //   where it was opened, and where Go Back goes

  const allEpisodes = {
    label: 'All Episodes',
    open() {
      times = null;
      pick = Math.max(0, station.episodes.findIndex(({ id }) => id === airing.episode.id));
      draw();
    },
  };
  const menu = [
    { label: 'Go Back', open: close },
    { label: null, open: showProgram }, // this one has the name of the show
    {
      label: 'View Channel',
      open() {
        show('tv');
        tune(station);
      },
    },
    { label: 'Watch From Start', open: () => watch(station, airing.episode) },
    allEpisodes,
    { label: 'Other Times', open: showTimes },
    { label: 'Rate and Review', open: () => rate(airing.episode.show) },
  ];

  function open(ofStation, ofAiring) {
    back = ['guide', 'ondemand'].includes(screen) ? screen : 'tv';
    station = ofStation;
    airing = ofAiring;
    item = 1;
    show('details');
    showProgram();
  }
  function openEpisodes(ofStation) {
    const on = ofStation === current && playing ? playing : nowPlaying(ofStation, now());
    if (!on) return toast('No episodes on this station yet');
    open(ofStation, on);
    showEpisodes();
  }
  const showEpisodes = () => choose(menu.indexOf(allEpisodes));
  function close() { backTo(back); }

  function showProgram() {
    times = null;
    pick = null;
    draw();
  }
  function showTimes() {
    pick = null;
    times = airings(station, now(), now() + WEEK)
      .filter((other) => other.episode.id === airing.episode.id && !sameAiring(other, airing))
      .slice(0, 11);
    draw();
  }

  /** A row of the menu, by its number. */
  function choose(i) {
    if (!menu[i]) return;
    item = i;
    menu[i].open();
  }
  function movePick(step) {
    pick = Math.max(0, Math.min(pick + step, station.episodes.length - 1));
    draw();
  }
  function pressEpisodes(key) {
    const step = { up: -1, down: 1, 'page-up': -ROWS, 'page-down': ROWS }[key];
    if (step) return movePick(step);
    if (key === 'select') return watch(station, station.episodes[pick]);
    if (key !== 'exit' && key !== 'left') return;
    pick = null;
    draw();
  }
  function press(key) {
    if (pick !== null) return pressEpisodes(key);
    const step = { up: -1, down: 1 }[key];
    if (step) {
      item = (item + step + menu.length) % menu.length;
      return draw();
    }
    if (key === 'select' || key === 'right') return choose(item);
    if (key === 'exit' || key === 'left' || key === 'info') return close();
  }
  function click(target) {
    const { pick: picked, item: chosen } = target.closest('button')?.dataset ?? {};
    if (picked) watch(station, station.episodes[picked]);
    else if (chosen) choose(Number(chosen));
  }

  // ---- drawing ----

  /** What's in the panel, and in its corner. */
  function program() {
    const e = airing.episode;
    const length = isLiveStream(e) ? 'Live stream' : runningTime(e.duration);
    const facts = [['Rating:', esc(e.rating ?? 'No Rating')], ['Start:', clock(airing.start)], ['Length:', length]];
    const list = facts.map(([name, value]) => `<dt>${name}</dt><dd>${value}</dd>`).join('');
    return [`<dl>${list}</dl><p class="clip long">${esc(about(e))}</p>${credit(e)}`, day(airing.start)];
  }
  function otherTimes() {
    const list = times.map(({ start }) => `${weekday(start)} &nbsp; ${clock(start)}`).join('<br>');
    return [`<p>${list || 'No other showings in the next 7 days.'}</p>`, day(airing.start)];
  }
  function episodes() {
    const all = station.episodes;
    const top = Math.max(0, Math.min(pick - 3, all.length - ROWS));
    const rows = all.slice(top, top + ROWS).map((episode, i) => {
      const at = top + i;
      const name = episodeName(episode);
      const style = fitStyle(name, 32, [[1.35, 1], [1.15, 1], [1, 1]]);
      return button(`class="cell ${at === pick ? 'on' : ''}" data-pick="${at}"`, `<span style="${style}">${esc(name)}</span>`);
    });
    const text = `<p class="clip">${esc(about(all[pick]))}</p>${credit(all[pick])}`;
    return [`<div class="episodes">${rows.join('')}</div>${text}`, `${pick + 1} of ${all.length}`];
  }
  function draw() {
    const { episode } = airing;
    const rows = menu.map(({ label }, i) => {
      const name = label ?? episode.show;
      const style = fitStyle(name, 13.6, [[1.35, 1], [1.15, 1], [0.92, 2]]);
      const row = button(`data-item="${i}" class="cell ${i === item ? 'on' : ''}"`, `<span style="${style}">${esc(name)}</span>`);
      return `<li><i>${i}</i>${row}</li>`;
    });
    const [body, corner] = pick !== null ? episodes() : times ? otherTimes() : program();
    const channel = `${esc(station.callsign)} - ${station.number}`;
    paint(el, `
    <h1>${esc(episode.show)}</h1>
    <ol>${rows.join('')}</ol>
    ${stationLogo(station)}
    <div class="panel"><header><span>${channel}</span><span>${corner}</span></header>${body}</div>`);
  }

  return {
    get station() { return station; },
    get airing() { return airing; },
    open,
    openEpisodes,
    showEpisodes,
    choose,
    press,
    click,
    draw,
    wheel(step) { if (pick !== null) movePick(step); },
    /** There's a new list of channels. It stays on the same one, and on the same episode. */
    newLineup() {
      const picked = pick !== null && station.episodes[pick].id;
      station = stations.find(({ number }) => number === station.number) ?? current;
      airing = { ...airing, episode: freshEpisode(station, airing.episode) };
      if (picked) pick = Math.max(0, station.episodes.findIndex(({ id }) => id === picked));
      if (station.episodes.length) draw();
      else show('tv');
    },
  };
}
