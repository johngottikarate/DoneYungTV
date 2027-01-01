// What friends watch and what they ask, in words. `watching` is what their TV tells about that (friend-state.js).

import { NAME } from './brand.js';

/** The apps on the ball, for what a friend is using right now. */
export const USING = { tv: NAME, chat: 'Chat', profile: 'Profile', friends: 'Friends', settings: 'Settings', menu: 'the main menu' };
/** "In Chat", for a friend who is on but watches nothing. An older version doesn't say what it is. */
export const usingNow = ({ app }) => (app ? `In ${USING[app]}` : 'Online');

export const ASKS = { invite: 'invites you to chat', join: 'wants to join you' };
/** `status` is what chat.status() says about someone. */
export const isQuestion = (status) => Object.hasOwn(ASKS, status);

/** True for a friend's own stream. It has another number on every TV, so there you go by the episode. */
export const isStream = (watching) => Boolean(watching?.episode.startsWith('live-'));

export function place(watching) {
  if (!watching) return 'nothing';
  return isStream(watching) ? watching.station : `${watching.channel} ${watching.station}`;
}

export function sameThing(a, b) {
  if (!a || !b || a.channel !== b.channel || a.live !== b.live) return false;
  const sameEpisode = a.episode === b.episode;
  if ((isStream(a) || isStream(b)) && !sameEpisode) return false;
  return a.live || (sameEpisode && Math.abs(a.start - b.start) < 3);
}
