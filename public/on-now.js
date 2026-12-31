// The channel you're on, and the program that's playing. Everyone may read these, and only this file replaces them.
// What's inside `playing` can change, though: a newer lineup gives it a newer episode, and a friend you watch
// along with another start.

import { save, settings } from './settings.js';

export let current = null; //  the station we are tuned to
export let previous = null; // number of the channel before it, for PREV
export let playing = null; //  { episode, start, end, live, joined } being shown

/** To another channel. This one is also where the TV starts next time. */
export function changeChannel(station) {
  if (current) previous = current.number;
  current = station;
  if (station.stream) return; // a stream is gone tomorrow
  settings.channel = station.number;
  save();
}

/** For when you didn't change the channel yourself: there's a newer lineup, or the TV goes on. */
export function setCurrent(station) { current = station; }

export function setPlaying(airing) { playing = airing; }
