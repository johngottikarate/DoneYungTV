// Your profile (U), and those of your friends. How it looks and moves is in profile-screen.js, and what's in it in
// profiles.js. This also counts what you watch.

import { isLiveStream } from './episodes.js';
import { current, playing } from './on-now.js';
import { screen, show } from './open-screen.js';
import { createProfileScreen } from './profile-screen.js';
import { createCounter } from './profiles.js';
import { copies, friends, profile } from './saved-people.js';
import { settings } from './settings.js';
import { toast } from './toast.js';

/** Your friends, with what they're up to if they're on: `others` is from together.js. */
export function friendsWith(others) {
  const now = (id) => others.find((p) => p.id === id);
  return friends.list().filter((f) => f.friend).map((f) => {
    const { watching, app, since: started } = now(f.id) ?? {};
    return { ...f, on: Boolean(now(f.id)), watching, app, started };
  });
}

const BACK_TO = ['guide', 'details', 'friends', 'ondemand', 'mail'];

/**
 * `icons()` draws the row of buttons under the guide, `backTo(screen)` opens another screen the way you left it, and
 * `inFrontOfYou()` is the episode you're looking at.
 */
export function createProfileTab(el, { company, player, icons, backTo, inFrontOfYou }) {
  const { together, panel } = company;
  const watchedEnough = createCounter();
  let cameFrom = 'tv';

  const itself = createProfileScreen(el, {
    mine: profile,
    copyOf: copies.get,
    me: () => ({ name: settings.name || settings.lastName || 'You', picture: settings.picture }),
    showing: () => playing?.episode.show ?? null,
    icons,
    friends() {
      return friendsWith(together.others());
    },
    changed: () => together.tellProfile(),
    pickPicture: () => panel.pickPicture(),
    close: leave,
    toast,
  });

  /** Opens the profile of a friend by id, or yours. */
  function open(id, tab) {
    if (screen !== 'profile') cameFrom = BACK_TO.includes(screen) ? screen : 'tv';
    show('profile');
    itself.open(id, tab);
  }
  function leave() { backTo(cameFrom); }

  function rate(show) {
    open('me');
    itself.review(show);
  }
  function favorite(show) {
    toast(profile.favorite(show) ? `${show} is a favorite now` : `${show} is off your favorites`, 3000);
    together.tellProfile();
  }
  /** Does something with the show in front of you, if it is one. */
  function withShow(does) {
    const episode = inFrontOfYou();
    if (!episode) return toast('Nothing is on right now');
    if (episode.live) return toast('This is a live stream, not a show', 3000);
    does(episode.show);
  }

  return {
    open,
    toggle() { if (screen === 'profile') leave(); else open(); },
    press: itself.press,
    click: itself.click,
    refresh: itself.refresh,
    rate,
    rateThis: () => withShow(rate),
    favoriteThis: () => withShow(favorite),
    /** Puts what's on in your list once you've watched enough of it. */
    count() {
      const episode = playing?.episode;
      const { show, title, season, episode: number, youtube, twitch, duration } = episode ?? {};
      const id = isLiveStream(episode) && !episode.live ? `stream ${current.number}` : episode?.id;
      if (!watchedEnough(player.isOn() ? id : null, youtube || twitch ? Infinity : duration)) return;
      const part = season != null ? `S${season} E${number}` : '';
      profile.watch({ id, show, title: title ?? '', part, station: `${current.number} ${current.name}` });
      together.tellProfile();
    },
  };
}
