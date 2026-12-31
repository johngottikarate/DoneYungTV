// Watching along with a friend: we go where they go, until we change the channel ourselves.

import { isLiveStream } from './episodes.js';
import { isStream, sameThing } from './friend-words.js';
import { stations } from './lineup.js';
import { changeChannel, current, playing } from './on-now.js';
import { screen, show } from './open-screen.js';
import { toast } from './toast.js';

/** `join(airing)` puts on an episode that a friend already started. `changed()` is called when you stop. */
export function createWatchAlong({ together, isIn, tune, join, changed }) {
  let following = null; // id of the person we watch with
  let matching = false; // true while we tune to what they watch, which isn't us changing the channel

  const isWith = (p) => isIn(p) && (following === p.id || (p.following && p.following === together.me));

  /** Puts on what they are watching, at the moment they are at. False if this TV can't. */
  function match({ name, watching }) {
    if (!watching) {
      toast(`${name} isn't watching anything`);
      return false;
    }
    const isTheirs = (s) => (isStream(watching) ? s.episodes[0]?.id === watching.episode : s.number === watching.channel);
    const station = stations.find(isTheirs);
    if (!station) {
      toast(isStream(watching)
        ? "You can't see that stream: you aren't friends with who is live, or still connecting"
        : `Your TV doesn't have channel ${watching.channel}`);
      return false;
    }
    matching = true;
    try { return putOn(station, watching); } finally { matching = false; }
  }

  function putOn(station, { channel, episode: id, live, start }) {
    const episode = station.episodes.find((e) => e.id === id);
    if (live || isLiveStream(episode)) {
      if (station !== current || !playing?.live) tune(station);
      if (screen !== 'tv') show('tv');
      if (playing?.episode.id !== id) toast(`Your channel ${channel} has other videos, so you may not see the same thing`, 5000);
      return true;
    }
    if (!episode) {
      toast("Your TV doesn't have that video. Put it in the shared folder to watch it together", 5000);
      return false;
    }
    const end = start + episode.duration;
    if (playing?.joined && playing.episode.id === id) {
      Object.assign(playing, { start, end });
      return true;
    }
    if (station !== current) changeChannel(station);
    if (screen !== 'tv') show('tv');
    join({ episode, start, end });
    return true;
  }

  function stop() {
    if (!following || matching) return;
    const p = together.others().find(({ id }) => id === following);
    following = null;
    if (p) toast(`You stopped watching with ${p.name}. You're still in the chat`);
    changed();
    setTimeout(() => together.tell());
  }
  function letGo() {
    following = null;
    setTimeout(() => together.tell());
  }

  return {
    get following() { return following; },
    isWith,
    stop,
    /** Without a word about it. */
    end() { following = null; },
    /** Watch what someone in the chat watches, or stop doing that. */
    toggle(p) {
      if (following === p.id) return stop();
      if (isWith(p)) return toast(`${p.name} is already watching with you`);
      if (!match(p)) return;
      following = p.id;
      together.tell();
    },
    /** There's news about someone. If it's who we watch with, we go along when they do something else. */
    keepUp(p, before) {
      if (following !== p.id || !before || sameThing(before.watching, p.watching)) return;
      if (!match(p)) letGo();
    },
    /** If they left the chat, we stay on this channel. */
    checkMembers(members) {
      if (following && !members.some(({ id }) => id === following)) letGo();
    },
  };
}
