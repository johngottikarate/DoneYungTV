// Finds the beat of a song: how long one is, and when the first one comes. For the dance in the main menu (menu-dance.js).

const PIECE = 0.005; //       seconds. The song is measured in pieces about this short
const SHARP = 5000; //        Hz. And the sharp part of a clap is over this
const BINS = 24; //           places in a beat where a clap can be
const DEEP = 150; //          Hz. Drums and bass are under this, and they carry the beat
const SPEEDS = [85, 175]; //  beats a minute to look for. Half or double of a beat fits a song too, so the range is small
const CLAPS = 1.7; //         so much louder than the rest, and it's a clap. Claps are on the beat
export const FINDER = 2; //   another number here, and every TV looks for the beat of its song again
const USUAL = 125; //         of two that fit about as well, it's the one closest to this

const part = (x) => ((x % 1) + 1) % 1;

/** How much louder it gets in every piece, in the deep sounds and in all of them. That's where the drums hit. */
function hits(sound, rate) {
  const long = Math.round(rate * PIECE);
  const count = Math.floor(sound.length / long);
  const follow = 1 - Math.exp((-2 * Math.PI * DEEP) / rate);
  const all = new Float32Array(count);
  let deep = 0;
  let before = [0, 0];
  for (let i = 0; i < count; i++) {
    let [low, full] = [0, 0];
    for (let j = i * long; j < (i + 1) * long; j++) {
      deep += (sound[j] - deep) * follow;
      low += deep * deep;
      full += sound[j] * sound[j];
    }
    const now = [low, full].map((power) => Math.log(1e-4 + Math.sqrt(power / long)));
    all[i] = Math.max(0, now[0] - before[0]) + 0.5 * Math.max(0, now[1] - before[1]);
    before = now;
  }
  all[0] = 0;
  return { all, piece: long / rate };
}

/** How well the hits follow a beat of so many a second, and where in that beat they come (0 to 1). */
function fits({ all, piece }, often) {
  let [x, y] = [0, 0];
  const step = 2 * Math.PI * often * piece;
  const [c, s] = [Math.cos(step), Math.sin(step)];
  let [cos, sin] = [1, 0]; // of step * i. Turning them a step further is many times faster than asking Math for each
  for (let i = 0; i < all.length; i++) {
    x += all[i] * cos;
    y += all[i] * sin;
    const next = cos * c - sin * s;
    sin = sin * c + cos * s;
    cos = next;
  }
  return { much: Math.hypot(x, y), at: (Math.atan2(y, x) / (2 * Math.PI) + 1) % 1 };
}

/** How much sharper it gets in every piece: claps, snares and hi-hats. */
function sharps(sound, rate, long, count) {
  const follow = 1 - Math.exp((-2 * Math.PI * SHARP) / rate);
  const all = new Float32Array(count);
  let [low, lower, before] = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    let power = 0;
    for (let j = i * long; j < (i + 1) * long; j++) {
      low += (sound[j] - low) * follow;
      const high = sound[j] - low;
      lower += (high - lower) * follow;
      power += (high - lower) ** 2;
    }
    const now = Math.sqrt(power / long);
    all[i] = Math.max(0, now - before);
    before = now;
  }
  return all;
}
/**
 * Where in the beat the claps are (0 to 1), or null if there are none. Hats in between can be as strong as the drums, so only
 * something that stands out once or twice in every four beats counts.
 */
function claps(sharp, piece, length) {
  const sums = new Float32Array(4 * BINS);
  for (let i = 0; i < sharp.length; i++) sums[Math.floor(((i * piece) / length % 4) * BINS) % sums.length] += sharp[i];
  const at = (i) => sums[(i + sums.length) % sums.length];
  const wide = sums.map((_, i) => at(i - 1) + at(i) + at(i + 1));
  const top = wide.indexOf(Math.max(...wide));
  const near = (beats) => Math.max(...[-2, -1, 0, 1, 2].map((more) => wide[(top + beats * BINS + more + wide.length) % wide.length]));
  const others = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75];
  if (others.some((beats) => near(beats) * CLAPS > wide[top])) return null;
  return part((top + 0.5 + (at(top + 1) - at(top - 1)) / wide[top]) / BINS);
}

/**
 * `sound` is one channel, with `rate` numbers a second. Answers { length, first } in seconds, or null if there's no beat,
 * like in silence.
 */
export function findBeat(sound, rate) {
  const heard = hits(sound, rate);
  if (!heard.all.some(Boolean)) return null;
  const score = (speed) => {
    const often = speed / 60;
    const near = Math.exp(-0.5 * (Math.log2(speed / USUAL) / 0.5) ** 2);
    return (fits(heard, often).much + 0.5 * fits(heard, often * 2).much) * near;
  };
  /** The best one between two speeds. */
  const best = (from, to, step) => {
    let found = [0, 0];
    for (let speed = from; speed <= to; speed += step) {
      const now = score(speed);
      if (now > found[1]) found = [speed, now];
    }
    return found[0];
  };
  const fine = Math.min(0.5, 15 / (sound.length / rate)); // a longer song tells speeds apart better
  let speed = best(...SPEEDS, fine);
  for (let step = fine / 5; step > 0.002; step /= 5) speed = best(speed - step * 5, speed + step * 5, step);
  const length = 60 / speed;
  const sharp = sharps(sound, rate, Math.round(heard.piece * rate), heard.all.length);
  const at = claps(sharp, heard.piece, length) ?? fits(heard, speed / 60).at;
  return { length, first: at * length };
}

/**
 * Everything the dance has to know about a song: { beat, loud }. `channels` are its sounds, left and right. It takes a
 * while, so the page asks beat-worker.js.
 */
export function study(channels, rate) {
  const all = new Float32Array(channels[0].length);
  for (const channel of channels) for (let i = 0; i < all.length; i++) all[i] += channel[i] / channels.length;
  let power = 0;
  for (let i = 0; i < all.length; i++) power += all[i] * all[i];
  return { beat: findBeat(all, rate), loud: Math.sqrt(power / all.length) };
}
