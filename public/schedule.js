// The broadcast clock. Pure functions, shared by the guide, the player and the tests.
//
// Nothing is stored: what is on at any moment is worked out from the time alone,
// so the guide and the picture always agree, and two people with the same files
// see the same show at the same time. All times are in seconds since 1970.

const EPOCH = Date.UTC(2006, 3, 3) / 1000;

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(list, seed) {
  const out = [...list];
  const next = random(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const seedFor = (station, cycle) => Math.imul(station.number, 7919) + cycle;

/** Running order for one pass through all of a station's episodes. */
function runningOrder(station, cycle) {
  const { episodes, order } = station;
  if (order === 'sequential' || episodes.length < 3) return episodes;
  const list = shuffled(episodes, seedFor(station, cycle));
  // Don't open with the episode the previous pass closed on.
  const previous = shuffled(episodes, seedFor(station, cycle - 1));
  if (list[0] === previous.at(-1)) [list[0], list[1]] = [list[1], list[0]];
  return list;
}

/** Every airing that overlaps [from, to), in order: { episode, start, end }. */
export function airings(station, from, to) {
  const total = station.episodes.reduce((sum, e) => sum + e.duration, 0);
  if (!(total > 0)) return [];
  const out = [];
  for (let cycle = Math.floor((from - EPOCH) / total); ; cycle++) {
    let start = EPOCH + cycle * total;
    for (const episode of runningOrder(station, cycle)) {
      if (start >= to) return out;
      const end = start + episode.duration;
      if (end > from) out.push({ episode, start, end });
      start = end;
    }
  }
}

/**
 * Ads make a YouTube video run late, and then its time is up before the ending. So it may go on until it's
 * done, with `left` seconds to go, but not for longer than this after the next program was due.
 */
const LONGEST_OVERTIME = 20 * 60;
export const mayFinish = (left, late) => left > 1 && late < LONGEST_OVERTIME;

/** What a station is showing at one moment, or null if it is off the air. */
export function nowPlaying(station, time) {
  return airings(station, time, time + 0.001)[0] ?? null;
}
