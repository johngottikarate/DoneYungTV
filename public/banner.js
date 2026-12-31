// The channel banner at the bottom of the TV: what's on, and a row of icons. It comes up when you change the channel.

import { about, stationLogo } from './episodes.js';
import { fitStyle } from './fit-text.js';
import { button, esc } from './html.js';
import { icons } from './icons.js';
import { current, playing } from './on-now.js';
import { screen } from './open-screen.js';
import { flash, paint } from './page.js';
import { clock, now, weekday } from './time.js';

/** From when to when it's on, or where it comes from. */
function timeOf({ episode, live, start, end }) {
  if (episode.youtube) return 'Live on YouTube';
  if (episode.twitch) return 'Live on Twitch';
  if (episode.live) return 'Live';
  return live ? `${clock(start)} to ${clock(end)}` : 'From the beginning';
}

/** `press` is the remote, and `whoLine()` says which friend is on. */
export function createBanner(el, { press, openGuide, openDetails, openEpisodes, openSettings, watch, whoLine }) {
  let picked = 0; //   the icon you're on
  let full = false; // with the description

  const ACTIONS = [
    { icon: 'guide', label: 'Guide', act: openGuide },
    { icon: 'info', label: 'Program details', act: () => playing && openDetails(current, playing) },
    { icon: 'episodes', label: 'All episodes', act: () => openEpisodes(current) },
    { icon: 'previous', label: 'Previous channel', act: () => press('previous') },
    { icon: 'rate', label: 'Rate and review (Y)', act: () => press('rate') },
    { icon: 'restart', label: 'Watch from the beginning', act: () => watch(current, playing?.episode) },
    { icon: 'sound', label: 'Volume', act: () => press('volume') },
    { icon: 'format', label: 'Picture format', act: () => press('format') },
    { icon: 'scanlines', label: 'Old TV look', act: () => press('scanlines') },
    { icon: 'fullscreen', label: 'Full screen', act: () => press('fullscreen') },
    { icon: 'together', label: 'Watch together', act: () => press('together') },
    { icon: 'settings', label: 'Settings', act: () => openSettings() },
  ];

  function draw() {
    const e = playing?.episode;
    const name = e?.show ?? 'Off the air';
    const style = fitStyle(e?.show ?? '', 44, [[2.1, 1], [1.8, 1], [1.5, 1]]);
    const row = ACTIONS.map(({ icon, label }, i) =>
      button(`data-action="${i}" title="${label}" aria-label="${label}" class="${i === picked ? 'on' : ''}"`, icons[icon]));
    const text = full && e ? about(e) : '';
    const more = text && text !== `${e.show}.`; // or there's nothing to tell but the name
    paint(el, `
    <div class="side">${stationLogo(current)}<div>${esc(current.callsign)}</div><div>${current.number}</div></div>
    <div class="main">
      <div class="line"><span>${esc(current.name)}</span><span>${weekday(now())}</span><span>${clock(now())}</span></div>
      <h1 style="${style}">${esc(name)}</h1>
      <div class="line sub">
        <span>${esc(e?.rating ?? 'No Rating')}</span>${whoLine()}<span>${playing ? timeOf(playing) : ''}</span>
      </div>
      <div class="icons">${row.join('')}</div>
    </div>
    ${more ? `<div class="more"><p>${esc(text)}</p></div>` : ''}`);
  }
  function show(withText) {
    if (screen !== 'tv') return;
    full = withText;
    draw();
    flash(el, full ? 9000 : 5000);
  }
  function hide() { el.hidden = true; }

  return {
    show,
    hide,
    isOpen: () => !el.hidden,
    /** Something else is on now: the whole banner, from the first icon. */
    announce() {
      picked = 0;
      show(true);
    },
    refresh() { if (!el.hidden) draw(); },
    click(i) {
      picked = i;
      ACTIONS[i].act();
    },
    press(key) {
      const open = !el.hidden;
      if (key === 'info') return open && full ? hide() : show(true);
      if (key === 'select') return open ? ACTIONS[picked].act() : show(false);
      const step = { left: -1, right: 1 }[key];
      if (!step) return;
      if (open) picked = (picked + step + ACTIONS.length) % ACTIONS.length;
      show(open && full);
    },
  };
}
