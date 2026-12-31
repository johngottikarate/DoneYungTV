// Changing the channel, and watching an episode from the beginning.

import { isLiveStream } from './episodes.js';
import { stations } from './lineup.js';
import { changeChannel, current, playing, previous } from './on-now.js';
import { show } from './open-screen.js';
import { now } from './time.js';
import { toast } from './toast.js';

/** `leaveFriend()` stops watching along with someone, and `announce()` shows the banner for what's on now. */
export function createTuner({ play, playLive, leaveFriend, announce }) {
  /** To what's on right now on a channel, or back to it after an episode of your own choice. */
  function tune(station) {
    if (!station) return;
    const isOther = station !== current;
    if (isOther || !playing?.live) leaveFriend();
    if (isOther) changeChannel(station);
    if (isOther || !playing?.live) playLive();
    announce();
  }

  return {
    tune,
    /** One channel up or down. After the last one comes the first. */
    step(by) {
      const at = stations.indexOf(current);
      tune(stations[(at + by + stations.length) % stations.length]);
    },
    /** To the channel you were on before this one. */
    goBack() {
      const station = stations.find((s) => s.number === previous);
      if (!station) return;
      show('tv');
      tune(station);
    },
    /** Plays any episode from the beginning, whatever the clock says. */
    watch(station, episode) {
      if (!episode) return;
      if (!episode.src && !episode.live) return toast('Demo program. Add your own mp4s to watch something');
      leaveFriend();
      show('tv');
      if (isLiveStream(episode)) return tune(station); // a live stream has no beginning to go back to
      if (station !== current) changeChannel(station);
      play({ episode, start: now(), end: now() + episode.duration }, false);
      announce();
    },
  };
}
