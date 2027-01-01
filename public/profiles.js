// Profiles: your favorites, what you have been watching, your ratings and reviews, and a line about you.
//
// Yours is saved on this PC. Friends get a copy straight from your TV, or through the shared folder,
// and keep the last one, so they can also look while your TV is off. Nobody else gets it.
// The screen that shows them is profile-screen.js.

import { cleanAvatar, packed } from './avatar-choices.js';
import { isPhoto } from './pictures.js';

export const MAX_ABOUT = 160;
export const MAX_REVIEW = 500;
export const BANNER = { width: 576, height: 132, max: 18000 }; // pixels, and characters
export const MAX_PROFILE = 40000; // characters in the copy for friends. It has to fit in one message
const WATCHED = 40;
const REVIEWS = 300;
const FAVORITES = 50;
const SAME = 12 * 3600e3; // back to the same episode within this time is still one time

const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const time = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
const list = (v) => (Array.isArray(v) ? v : []);
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

const count = (v, max, otherwise) => (Number.isInteger(v) && v > 0 ? Math.min(v, max) : otherwise);

const cleanWatched = (w) => ({
  show: text(w?.show, 100),
  title: text(w?.title, 100),
  part: text(w?.part, 20),
  station: text(w?.station, 60),
  at: time(w?.at),
  times: count(w?.times, 9999, 1),
});
/** `stars` counts halves, so 7 is three and a half. */
const cleanReview = (r) => ({
  show: text(r?.show, 100),
  stars: count(r?.stars, 10, 0),
  text: text(r?.text, MAX_REVIEW),
  at: time(r?.at),
});
const cleanFavorite = (f) => ({ show: text(f?.show, 100), at: time(f?.at) });

/** Only what we expect, in the sizes we expect. Use it on anything from another PC. */
export function cleanProfile(p) {
  return {
    at: time(p?.at),
    about: text(p?.about, MAX_ABOUT),
    banner: isPhoto(p?.banner, BANNER.max) ? p.banner : '', // the picture behind your name
    avatar: p?.avatar ? packed(cleanAvatar(p.avatar) ?? {}) : null, // the person you made: see avatar-choices.js
    hidden: p?.hidden === true, // they don't share what they watched
    favorites: list(p?.favorites).slice(0, FAVORITES).map(cleanFavorite).filter((f) => f.show),
    watched: list(p?.watched).slice(0, WATCHED).map(cleanWatched).filter((w) => w.show),
    reviews: list(p?.reviews).slice(0, REVIEWS).map(cleanReview).filter((r) => r.show && r.stars),
  };
}

export const reviewOf = (profile, show) => profile.reviews.find((r) => same(r.show, show)) ?? null;

export const isFavorite = (profile, show) => profile.favorites.some((f) => same(f.show, show));

export const hasWatched = (profile, show) => profile.watched.some((w) => same(w.show, show));

/** Your own profile. `load()` gives back what `save(data)` was last given, or null. */
export function createProfile({ load, save, now = Date.now }) {
  let data;
  function reload() {
    const from = load();
    data = cleanProfile(from);
    // Which file it was is only for this PC, to know the same one again.
    const ids = list(from?.watched).filter((w) => text(w?.show, 100)).map((w) => text(w.id, 300));
    data.watched.forEach((w, i) => { w.id = ids[i]; });
  }
  // Always later than before, also if this PC's clock was set back: friends keep the latest.
  function keep() { data.at = Math.max(now(), data.at + 1); save(data); }
  reload();

  return {
    reload,
    get: () => data,
    /** `item` is { id, show, title, part, station }. */
    watch(item) {
      const before = data.watched.find((w) => w.id === item.id);
      const times = before ? before.times + (now() - before.at > SAME ? 1 : 0) : 1;
      const latest = { ...cleanWatched({ ...item, at: now(), times }), id: item.id };
      data.watched = [latest, ...data.watched.filter((w) => w !== before)].slice(0, WATCHED);
      keep();
    },
    unwatch(show) { data.watched = data.watched.filter((w) => !same(w.show, show)); keep(); },
    clear() { data.watched = []; keep(); },
    rate(show, stars, words) {
      const review = cleanReview({ show, stars, text: words.trim(), at: now() });
      if (!review.show || !review.stars) return;
      data.reviews = [review, ...data.reviews.filter((r) => !same(r.show, show))].slice(0, REVIEWS);
      keep();
    },
    unrate(show) { data.reviews = data.reviews.filter((r) => !same(r.show, show)); keep(); },
    /** On the list if it wasn't, off if it was. Answers if it's a favorite now. */
    favorite(show) {
      const on = !isFavorite(data, show);
      const others = data.favorites.filter((f) => !same(f.show, show));
      data.favorites = on ? [{ show: text(show, 100), at: now() }, ...others].slice(0, FAVORITES) : others;
      keep();
      return on;
    },
    describe(words) { data.about = text(words.trim(), MAX_ABOUT); keep(); },
    decorate(banner) { data.banner = isPhoto(banner, BANNER.max) ? banner : ''; keep(); },
    dress(avatar) { data.avatar = avatar; keep(); },
    share(on) { data.hidden = !on; keep(); },
    /** The copy for friends. With a lot of reviews, the oldest stay home. */
    told() {
      const copy = { ...data, watched: data.hidden ? [] : data.watched.map(cleanWatched), reviews: [] };
      let room = MAX_PROFILE - JSON.stringify(copy).length;
      for (const r of data.reviews) {
        room -= JSON.stringify(r).length + 1;
        if (room < 0) break;
        copy.reviews.push(r);
      }
      return copy;
    },
  };
}

/** The last copy of each friend's profile. */
export function createCopies({ load, save }) {
  const copies = new Map();
  const saved = load();
  if (saved && typeof saved === 'object') for (const [id, p] of Object.entries(saved)) copies.set(id, cleanProfile(p));
  const keep = () => save(Object.fromEntries(copies));
  return {
    get: (id) => copies.get(id) ?? null,
    /** True if this is newer than what we had. Both times are from their PC. */
    hear(id, profile) {
      const fresh = cleanProfile(profile);
      if (!fresh.at || fresh.at <= (copies.get(id)?.at ?? 0)) return false;
      copies.set(id, fresh);
      keep();
      return true;
    },
    /** Lets go of whoever isn't a friend any more. */
    only(ids) {
      const gone = [...copies.keys()].filter((id) => !ids.includes(id));
      for (const id of gone) copies.delete(id);
      if (gone.length) keep();
    },
  };
}

/**
 * Decides when something counts as watched: after 5 minutes, or half of it if it's shorter.
 * Call it often with the id of what is playing, or null, and it says true once.
 */
export function createCounter(now = Date.now) {
  const seconds = new Map(); // id -> how long so far; zapping away and back goes on counting
  let id = null;
  let last = 0;
  return (playing, duration = Infinity) => {
    const passed = Math.min((now() - last) / 1000, 5); // the computer may have slept
    const went = playing === id;
    if (!went && seconds.get(id) === Infinity) seconds.delete(id); // it counted, so next time starts over
    id = playing;
    last = now();
    if (id == null || !went) return false;
    const before = seconds.get(id) ?? 0;
    if (before + passed < Math.min(300, duration / 2)) { seconds.set(id, before + passed); return false; }
    seconds.set(id, Infinity);
    return before !== Infinity;
  };
}
