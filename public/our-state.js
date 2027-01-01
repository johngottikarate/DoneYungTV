// What this TV tells your friends about itself. What theirs tell us is read in friend-state.js.

import { internet } from './lineup.js';
import { current, playing } from './on-now.js';
import { inMenu, screen } from './open-screen.js';
import { isPhoto, readPicture } from './pictures.js';
import { friends } from './saved-people.js';
import { settings } from './settings.js';
import { now } from './time.js';

let app = '';
let since = 0;
/** What you're using and since when, for your friends. */
function using(what) {
  if (what !== app) [app, since] = [what, Date.now()];
  return { app, since };
}

/** What everyone may know, and friends a bit more. `what` is the app you're in, and `more` is about what you watch. */
export function aboutUs(what, chat, more = {}) {
  const alone = !friends.ids().length;
  const mine = {
    name: settings.name,
    picture: alone && isPhoto(settings.picture) ? '' : readPicture(settings.picture),
    friends: friends.told(),
  };
  if (alone) return mine; // nobody to show the rest to, so it doesn't leave this PC
  return { ...mine, ...chat.told(), live: null, following: null, watching: null, ...using(what), ...more };
}

export function createOurState({ video, chat, goLive, watchAlong }) {
  let start = 0; // when what we watch began, as last told to the others

  function watching() {
    const { episode, live, joined } = playing;
    const began = !live && !joined && video.readyState ? now() - video.currentTime : playing.start;
    if (Math.abs(began - start) > 2) start = began; // small hiccups aren't news
    return {
      channel: current.number,
      station: current.name,
      episode: episode.id,
      show: episode.show,
      title: episode.title ?? '',
      live,
      start,
    };
  }

  /** Null when there's nothing to tell: no username yet, offline, or the TV is off. In the menu you're on, but watch nothing. */
  return function ourState() {
    if (!settings.name || internet.mode === 'offline' || screen === 'off') return null;
    if (inMenu()) return aboutUs(screen === 'chat' ? 'profile' : screen, chat); // picking a picture is part of the profile
    const seen = current && playing ? watching() : null; // nothing yet while the TV starts
    return aboutUs('tv', chat, { live: goLive.id, following: watchAlong.following, watching: seen });
  };
}
