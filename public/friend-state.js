// What a friend's TV says about itself, checked before we use it. It comes from another PC, so nothing in it
// is taken for granted.

import { USING } from './friend-words.js';
import { readPicture } from './pictures.js';

export const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');

/** Only what we expect, in the sizes we expect. `me` is this PC's id, for what they say to us. */
export function cleanState(state, me) {
  const forMe = (all) => {
    const mine = all && typeof all === 'object' && Object.hasOwn(all, me) ? all[me] : null;
    return Number.isFinite(mine?.at) ? mine : null;
  };
  const ask = forMe(state?.asks);
  const answer = forMe(state?.answers);
  const added = state?.friends && Object.hasOwn(state.friends, me) ? state.friends[me] : null;
  return {
    name: text(state?.name, 20) || 'Someone',
    picture: readPicture(state?.picture),
    added: Number.isFinite(added) && added > 0 ? added : null, // when they added us as a friend
    live: text(state?.live, 40) || null, // the stream they are sending (golive.js)
    chat: text(state?.chat, 60) || null, // these three are for chat.js
    ask: ask && ['invite', 'join'].includes(ask.what) ? { what: ask.what, at: ask.at } : null,
    answer: answer && { at: answer.at, yes: answer.yes === true },
    following: text(state?.following, 40) || null,
    watching: cleanWatching(state?.watching),
    app: Object.hasOwn(USING, text(state?.app, 20)) ? state.app : state?.watching ? 'tv' : null, // what they're using
    since: Number.isFinite(state?.since) && state.since > 0 ? state.since : null, //                  and since when
  };
}

function cleanWatching(watching) {
  if (!watching || !Number.isFinite(watching.channel) || !Number.isFinite(watching.start)) return null;
  return {
    channel: watching.channel,
    start: watching.start,
    live: Boolean(watching.live),
    episode: text(watching.episode, 80),
    station: text(watching.station, 60),
    show: text(watching.show, 100),
    title: text(watching.title, 100),
  };
}
