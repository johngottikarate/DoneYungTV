// What the TV says about an episode and its channel, and what kind of episode it is.

import { esc } from './html.js';

const PALETTE = ['#ff8a1f', '#5aa9ff', '#4fc36b', '#e2483d', '#ffd23f', '#c86bff', '#35c9c0'];

/** Plays in YouTube's or Twitch's own player. */
export const inPlayer = (episode) => Boolean(episode?.youtube || episode?.youtubeVideo || episode?.twitch);
export const isLiveStream = (episode) => Boolean(episode?.youtube || episode?.twitch || episode?.live);

export const sameAiring = (a, b) => Boolean(a && b) && a.episode.id === b.episode.id && Math.abs(a.start - b.start) < 0.5;

/** The same episode in a new list of channels, or as it was if it's gone. */
export const freshEpisode = (station, episode) => station.episodes.find(({ id }) => id === episode?.id) ?? episode;

/** One line of guide copy, worded the way the old guide did it. */
export function about({ show, title, season, episode, airdate, description }) {
  const aired = airdate && new Date(`${airdate}T12:00`)
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const facts = [season != null && `Season ${season}, Episode ${episode}`, aired].filter(Boolean).join(', ');
  return [`${show}.`, title && `"${title}"`, facts && `(${facts})`, description].filter(Boolean).join(' ');
}

/** How an episode is listed when you are choosing one. */
export const episodeName = ({ show, title, season, episode }) => (
  [show, season != null && `S${season} E${episode}`, title].filter(Boolean).join('  ')
);

/** Where the description came from. Wikipedia's license asks for that. Nothing if `source` isn't a web address. */
export function credit({ source }) {
  if (!/^https?:/i.test(source) || !URL.canParse(source)) return '';
  const { hostname } = new URL(source);
  const license = /\bwikipedia\.org$/.test(hostname) ? ' (CC BY-SA)' : '';
  const text = `Description from ${esc(hostname)}${license}`;
  return `<a class="credit" href="${esc(source)}" target="_blank" rel="noopener" tabindex="-1">${text}</a>`;
}

export function stationLogo({ number, callsign, color, logo }) {
  const inside = logo ? `<img src="${esc(logo)}" alt="">` : `<b>${esc(callsign)}</b>`;
  return `<div class="logo" style="--c:${esc(color ?? PALETTE[number % PALETTE.length])}">${inside}</div>`;
}
