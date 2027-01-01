// How a profile looks in the main menu, set up like Discord: the banner on top with your picture over its edge, your name, about
// you, since when you're friends, and what they're using right now. The lists below it are from profile-screen.js.

import { USING, usingNow } from './friend-words.js';
import { howLong } from './friends.js';
import { button, esc } from './html.js';
import { icons } from './icons.js';
import { faceWithDot } from './menu-side.js';

const ICONS = { tv: 'ondemand', chat: 'chat', profile: 'profile', friends: 'friends', settings: 'settings', menu: 'menu' };
const DAY = { month: 'short', day: 'numeric', year: 'numeric' };

const section = (title, text) => `<section><h2>${title}</h2><p>${text}</p></section>`;

export const profileLook = {
  /** The top: `p` is who it is, `data` their profile if we have it, and `tab` the list below it. */
  header(p, data, tab) {
    const own = p.id === 'me';
    const editing = tab === 'edit';
    const act = own ? button(`class="act" data-tab="${editing ? 'watched' : 'edit'}"`, editing ? 'Done' : 'Edit profile') : '';
    const since = p.since && `${new Date(p.since).toLocaleDateString('en-US', DAY)}<small>${howLong(p.since)}</small>`;
    const about = section('About me', esc(data?.about) || '<i>Nothing yet</i>');
    const line = own ? 'This is you' : p.on ? usingNow(p) : 'Offline';
    return `<header>
      <div class="top">${data?.banner ? `<img src="${esc(data.banner)}" alt="" draggable="false">` : ''}</div>
      ${faceWithDot(p.picture, p.name, own || p.on)}${act}
      <h1>${esc(p.name)}</h1><small class="line">${esc(line)}</small>
      <div class="facts">${about}${since ? section('Friends since', since) : ''}</div>
    </header>`;
  },
  /** What a friend is using, with the show if it's the TV. */
  card({ id, on, app, started, watching }) {
    if (id === 'me' || !on) return '';
    const facts = [
      watching && [watching.show, watching.title].filter(Boolean).join(': '),
      watching && `${watching.channel} ${watching.station}`,
      started && `For ${howLong(started)}`,
    ].filter(Boolean);
    return `<h2>Using now</h2><div class="using"><i>${icons[ICONS[app]] ?? icons.menu}</i>
      <div><b>${esc(app === 'menu' ? 'Main menu' : USING[app] ?? 'Online')}</b>
      ${facts.map((fact) => `<p>${esc(fact)}</p>`).join('')}</div></div>`;
  },
};
