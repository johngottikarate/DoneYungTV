// Finds the beat of a song: how long one is, and when the first one comes. For the dance in the main menu (menu-dance.js).

const PIECE = 0.005; //       seconds. The song is measured in pieces about this short
const DEEP = 150; //          Hz. Drums and bass are under this, and they carry the beat
const SPEEDS = [85, 175]; //  beats a minute to look for. Half or double of a beat fits a song too, so the range is small
const USUAL = 125; //         of two that fit about as well, it's the one closest to this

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
  for (let i = 0; i < all.length; i++) {
    if (!all[i]) continue;
    x += all[i] * Math.cos(step * i);
    y += all[i] * Math.sin(step * i);
  }
  return { much: Math.hypot(x, y), at: (Math.atan2(y, x) / (2 * Math.PI) + 1) % 1 };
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
  return { length, first: fits(heard, speed / 60).at * length };
}
