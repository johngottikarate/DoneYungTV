// The column at the left of Profile and Friends in the main menu, set up like Discord: where you can go, your friends
// with a dot for who is on and what they're using, and yourself at the bottom. It stays there on both screens.

import { place, usingNow } from './friend-words.js';
import { button, esc } from './html.js';
import { icons } from './icons.js';
import { screen } from './open-screen.js';
import { paint } from './page.js';
import { pictureOf } from './pictures.js';
import { friends } from './saved-people.js';
import { settings } from './settings.js';

/** A picture with the dot of Discord: filled for who is on. */
export const faceWithDot = (picture, name, on) => `<span class="dotted ${on ? 'is-on' : ''}">${pictureOf(picture, name)}<i></i></span>`;

/**
 * `people()` gives your friends, like friendsWith(). `shown()` is the id of whose profile is open, and `requests()` is how many
 * people want to be your friend.
 */
export function createSide(el, { together, people, shown, requests }) {
  el.innerHTML = '<nav></nav><div class="people"></div><div class="you"></div>';
  const [nav, list, you] = el.children;

  function way(name, icon, label, key, count) {
    const inside = `${icons[icon]}<span>${label}</span>${count ? `<em>${count}</em>` : `<kbd>${key}</kbd>`}`;
    return button(`class="${screen === name ? 'on' : ''}" data-way="${name}" title="${label} (${key})"`, inside);
  }

  function row(friend) {
    const now = together.others().find((p) => p.id === friend.id);
    const p = now ?? friend;
    const online = () => (p.watching ? place(p.watching) : usingNow(p));
    const isOpen = screen === 'profile' && shown() === p.id;
    const doing = now ? `<small>${esc(online())}</small>` : '';
    const inside = `${faceWithDot(p.picture, p.name, now)}<span><b>${esc(p.name)}</b>${doing}</span>`;
    return `<div class="person ${now ? '' : 'away'} ${isOpen ? 'on' : ''}">
      ${button(`class="name" data-profile="${esc(p.id)}" title="${esc(p.name)}: see profile"`, inside)}</div>`;
  }
  function drawPeople() {
    if (!settings.name) return '<p>Pick a username first. Then you can add friends.</p>';
    const all = people().sort((a, b) => a.name.localeCompare(b.name));
    const groups = [
      ['Online', all.filter((p) => p.on)],
      ['Offline', all.filter((p) => !p.on)],
    ].filter(([, some]) => some.length);
    if (together.status === 'no-folder') return '<p>Friends need the internet and the shared folder.</p>';
    if (!all.length) return '<p>No friends yet. Press A, then Add friend.</p>';
    return groups.map(([name, some]) => `<h3>${name} - ${some.length}</h3>${some.map(row).join('')}`).join('');
  }

  return {
    draw() {
      paint(nav, [
        way('friends', 'friends', 'Friends', 'A', requests()),
        way('menu', 'menu', 'Main menu', 'Q'),
      ].join(''));
      paint(list, drawPeople());
      const isOn = together.status === 'on';
      const name = settings.name || 'No username yet';
      const words = `<span><b>${esc(name)}</b><small>${isOn ? 'Online' : 'Offline'}</small></span>`;
      const me = faceWithDot(settings.picture, name, isOn) + words;
      const mine = screen === 'profile' && shown() === 'me' ? 'on' : '';
      paint(you, button(`class="name ${mine}" data-way="profile" title="Your profile (U)"`, me)
        + button('class="tile" data-way="settings" title="Settings of the menu" aria-label="Settings"', icons.settings));
    },
  };
}

export const requestCount = (people) => people.filter((p) => friends.status(p.id) === 'asks').length;
