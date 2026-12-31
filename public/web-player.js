// Programs that play in YouTube's or Twitch's own player, in the same spot as our picture. Only one of the two is
// on at a time.
//
// YouTube asks for two things: nothing may cover its player, and it may not be smaller than 200x200. The CSS for
// .streaming moves the player out from under our banner and pop-ups. In a window too small for the guide's little
// picture, the stream pauses until you're back. Twitch has the same rules but wants 400x300, so it always pauses there.

import { inPlayer } from './episodes.js';
import { searchAfter } from './notice.js';
import { playing } from './on-now.js';
import { screen } from './open-screen.js';
import { $ } from './page.js';
import { now } from './time.js';
import { createTwitch } from './twitch.js';
import { createYouTube } from './youtube.js';

const cramped = () => parseFloat(getComputedStyle(document.documentElement).fontSize) < 14.28;

/**
 * `events(site)` gives what to do when a player is ready, blocked, ended, or has an error (youtube.js).
 * `isCovered()` is true while something is over the whole picture, and `clicked()` is called after a click on it.
 */
export function createWebPlayer({ events, isCovered, clicked }) {
  const box = $('youtube');
  const youtube = createYouTube(box, events('YouTube'));
  const twitch = createTwitch(box, events('Twitch'));
  let site = youtube; // the one that's on

  function isTooSmall() {
    if (isCovered() || screen === 'startup') return true;
    return screen !== 'tv' && Boolean(playing.episode.twitch || cramped());
  }
  /** Call this when the screen or the program is another one. */
  function fit() {
    const streaming = inPlayer(playing?.episode);
    const tooSmall = streaming && isTooSmall();
    $('tv').classList.toggle('streaming', streaming);
    $('tv').classList.toggle('too-small', tooSmall);
    if (!streaming) return;
    if (tooSmall) site.pause(); else site.resume();
  }

  // Clicking YouTube's player pauses it and hands it the keyboard. Nothing may cover the player to stop
  // that, so take the keyboard back, start it again, and do what a click on any other picture does.
  addEventListener('blur', () => setTimeout(() => {
    if (document.activeElement?.closest?.('#youtube') == null) return;
    document.activeElement.blur();
    window.focus();
    if (document.hidden) return; // it was one of YouTube's own links, and that page is open now
    site.clicked();
    clicked();
  }, 200));

  return {
    fit,
    /** `inStep` is for a video that others see at the same moment. Otherwise it starts at the beginning. */
    play({ episode, start }, inStep) {
      const { youtube: stream, youtubeVideo, twitch: channel } = episode;
      const next = channel ? twitch : youtube;
      if (site !== next) site.stop();
      site = next;
      if (site.showing(channel ?? stream)) return; // a new block in the guide, but the same stream
      searchAfter(4000, () => box.hidden);
      if (youtubeVideo) youtube.play(youtubeVideo, inStep ? Math.max(0, now() - start) : 0);
      else site.play(channel ?? stream);
    },
    stop: () => site.stop(),
    pause: () => site.pause(),
    resume: () => site.resume(),
    /** True while you can see it: it's not still loading, and not paused for being too small. */
    isOn: () => !box.hidden && !$('tv').classList.contains('too-small'),
    setSound(volume, muted) {
      youtube.setSound(volume, muted);
      twitch.setSound(volume, muted);
    },
    // For staying in sync (sync.js). Twitch can't do these.
    spot: () => youtube.spot(),
    jump: (seconds) => youtube.jump(seconds),
    slow: (speed, seconds) => site.slow(speed, seconds),
    again: () => site.again(),
    steady: () => site.steady(),
  };
}
