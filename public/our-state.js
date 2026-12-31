// What this TV tells your friends about itself. What theirs tell us is read in friend-state.js.

import { internet } from './lineup.js';
import { current, playing } from './on-now.js';
import { screen } from './open-screen.js';
import { isPhoto, readPicture } from './pictures.js';
import { friends } from './saved-people.js';
import { settings } from './settings.js';
import { now } from './time.js';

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

  /** Null when there's nothing to tell: no username yet, offline, or the TV is off. */
  return function ourState() {
    if (!settings.name || !current || !playing || internet.mode === 'offline' || screen === 'off') return null;
    const seen = watching();
    const alone = !friends.ids().length;
    const mine = {
      name: settings.name,
      picture: alone && isPhoto(settings.picture) ? '' : readPicture(settings.picture),
      friends: friends.told(),
    };
    if (alone) return mine; // nobody to show the rest to, so it doesn't leave this PC
    return { ...mine, ...chat.told(), live: goLive.id, following: watchAlong.following, watching: seen };
  };
}
