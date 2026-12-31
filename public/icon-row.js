// The row of buttons under the guide. On Demand, Friends and the profile have it too, because they're tabs of the guide.

import { genreName } from './genres.js';
import { button, esc } from './html.js';
import { icons } from './icons.js';
import { settings } from './settings.js';
import { sizeOf } from './sizes.js';

/** `genre()` is the one the guide shows, `asks()` how many people want to be friends, and `isLive()` if you're streaming. */
export function createIconRow({ genre, asks, isLive }) {
  /** `open` is the tab you're on: guide, ondemand, favorites or friends. */
  return function iconRow(open) {
    const on = (tab) => (open === tab ? 'on' : '');
    const named = (label, title = label) => `title="${title}" aria-label="${label}"`;
    const live = isLive();
    const count = asks();
    const golive = live ? 'You\'re live. Stop streaming (L)' : 'Go live: share your screen with friends (L)';
    const demand = named('On Demand', 'On Demand: start a movie or show whenever you like (B)');
    const favorites = named('Favorites, ratings and reviews', 'Favorites, ratings and reviews (U)');
    return [
      button(
        `data-open="genres" title="Genres (C)" class="genre ${on('guide')}"`,
        `${icons[genre()] ?? icons.variety}<span>${esc(genreName(genre()))}</span>`,
      ),
      button(`data-open="ondemand" ${demand} class="${on('ondemand')}"`, icons.ondemand),
      button(`data-size ${named('Screen size', `Screen size: ${sizeOf(settings.size).name}`)}`, icons.size),
      button(`data-open="favorites" ${favorites} class="${on('favorites')}"`, icons.rate),
      button(`data-live="key" ${named('Go live', golive)} class="${live ? 'on' : ''}"`, icons.live),
      button(
        `data-open="friends" ${named('Friends', 'Friends (A)')} class="${on('friends')}"`,
        `${icons.together}${count ? `<b class="count">${count}</b>` : ''}`,
      ),
      button(`data-open="settings" ${named('Settings')}`, icons.settings),
    ].join('');
  };
}
