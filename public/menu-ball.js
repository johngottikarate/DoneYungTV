// How the ball of the main menu moves. It stays in its place and turns around its middle: you drag it, let go,
// and it spins on until one of its slides faces you. It's a bubble, so it also gives: spinning makes it flatter,
// and a push makes it wobble. What it looks like is up to menu-draw.js.
//
// Turns are quaternions [x, y, z, w], and a slide is { out, up }: where it is on the ball, and which way is up there.

const FASTEST = 18; // radians a second
const AHEAD = 0.28; //  seconds. It goes to the slide that's in front by then, so a short swing gets you to the next one
const STEP = 1 / 240;

/**
 * How it can feel:
 * - friction: how quickly it slows down by itself
 * - pull: how hard the nearest slide pulls to the front
 * - settle: slower than the first, in radians a second, the slide has it. Faster than the second it spins freely
 * - damp: 1 stops right on the slide, and less swings past it first
 * - wobble: how fast it wobbles, in radians a second, and tired: how quickly that dies out
 * - flatten: how much spinning flattens it, and most: how flat it can get
 */
export const FEELS = {
  normal: { friction: 0.7, pull: 30, settle: [1.4, 4], damp: 0.63, wobble: 13, tired: 2.3, flatten: 0.0011, most: 0.16 },
  light: { friction: 1.5, pull: 62, settle: [2.4, 6.5], damp: 0.8, wobble: 19, tired: 4, flatten: 0.0008, most: 0.12 },
  heavy: { friction: 0.42, pull: 11, settle: [1, 2.6], damp: 0.85, wobble: 8, tired: 3, flatten: 0.0004, most: 0.06 },
  slippery: { friction: 0.14, pull: 18, settle: [0.7, 1.9], damp: 0.42, wobble: 13, tired: 2.3, flatten: 0.0011, most: 0.16 },
  jelly: { friction: 0.8, pull: 26, settle: [1.4, 4], damp: 0.4, wobble: 10, tired: 1, flatten: 0.0045, most: 0.27 },
};

const add = (a, b, times = 1) => a.map((v, i) => v + b[i] * times);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const size = (v) => Math.sqrt(dot(v, v));
const unit = (v) => { const s = size(v) || 1; return v.map((n) => n / s); };
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

/** First `b`, then `a`. */
export function turnBy([ax, ay, az, aw], [bx, by, bz, bw]) {
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}
const back = ([x, y, z, w]) => [-x, -y, -z, w];
/** A turn around `v`, as many radians as `v` is long. */
export function turn(v) {
  const angle = size(v);
  if (angle < 1e-9) return [0, 0, 0, 1];
  return [...v.map((n) => (n / angle) * Math.sin(angle / 2)), Math.cos(angle / 2)];
}
/** The other way around: the shortest turn there is, as a vector. */
function vectorOf(q) {
  const [x, y, z, w] = q[3] < 0 ? q.map((n) => -n) : q;
  const s = size([x, y, z]);
  if (s < 1e-9) return [0, 0, 0];
  const angle = 2 * Math.atan2(s, w);
  return [x, y, z].map((n) => (n / s) * angle);
}
/** Where a point of the ball is after a turn. */
export function turned(q, v) {
  const t = cross(q, v).map((n) => 2 * n);
  return add(add(v, t, q[3]), cross(q, t));
}

/** The turn that brings a slide to the front, the right way up. */
export function facing({ out, up }) {
  const first = vectorTo(out, [0, 0, 1]);
  const [x, y] = turned(first, up);
  return turnBy(turn([0, 0, Math.atan2(x, y)]), first);
}
function vectorTo(from, to) {
  const axis = cross(from, to);
  const angle = Math.atan2(size(axis), dot(from, to));
  if (size(axis) > 1e-6) return turn(unit(axis).map((n) => n * angle));
  return angle < 1 ? [0, 0, 0, 1] : turn([0, Math.PI, 0]);
}

/** How it's stretched: [xx, yy, zz, xy, xz, yz]. `along` gives a stretch in one direction, that stays as big as it was. */
const along = ([x, y, z], much) => [
  (x * x - 1 / 3) * much, (y * y - 1 / 3) * much, (z * z - 1 / 3) * much, x * y * much, x * z * much, y * z * much,
];

export function createBall(slides) {
  const fronts = slides.map(facing);
  let q = fronts[0];
  let spin = [0, 0, 0]; // radians a second, around each axis
  let held = false;
  let wanted = null; //    the slide we're going to, if you picked one. Otherwise it's the nearest
  let shape = [0, 0, 0, 0, 0, 0];
  let shapeSpeed = [0, 0, 0, 0, 0, 0];
  let rest = 0; //         time that isn't a whole step yet
  let feel = FEELS.normal;

  function nearest() {
    const soon = held ? q : turnBy(turn(spin.map((s) => s * AHEAD)), q);
    let best = 0;
    slides.forEach(({ out }, i) => { if (turned(soon, out)[2] > turned(soon, slides[best].out)[2]) best = i; });
    return best;
  }
  /** Turns it towards a slide, harder as it goes slower. */
  function settle(dt) {
    const [slow, fast] = feel.settle;
    const grip = wanted == null ? clamp((fast - size(spin)) / (fast - slow), 0, 1) : 1;
    const to = vectorOf(turnBy(fronts[wanted ?? nearest()], back(q)));
    const drag = feel.friction + grip * Math.sqrt(feel.pull) * 2 * feel.damp;
    spin = spin.map((s, i) => (s + to[i] * feel.pull * grip * dt) * Math.exp(-drag * dt));
  }
  function wobble(dt) {
    const speed = size(spin);
    const pushed = speed > 0.01 ? along(unit(spin), -Math.min(feel.flatten * speed * speed, feel.most)) : shape.map(() => 0);
    shapeSpeed = shapeSpeed.map((v, i) => (v - (shape[i] - pushed[i]) * feel.wobble ** 2 * dt) * Math.exp(-feel.tired * dt));
    shape = shape.map((v, i) => clamp(v + shapeSpeed[i] * dt, -feel.most, feel.most));
  }

  return {
    get turn() { return q; },
    get shape() { return shape; },
    get speed() { return size(spin); },
    get held() { return held; },
    /** One of FEELS. */
    set feel(name) { feel = FEELS[name] ?? FEELS.normal; },
    /** The slide in front of you, or on its way there. */
    get slide() { return wanted ?? nearest(); },
    /** True once that slide stands still in front of you. */
    get isThere() { return !held && size(spin) < 0.6 && turned(q, slides[this.slide].out)[2] > 0.985; },

    grab() {
      held = true;
      wanted = null;
      spin = [0, 0, 0];
    },
    /** You pulled the front of it this many radians to the right and down, in `seconds`. */
    drag(right, down, seconds) {
      const by = [down, right, 0];
      q = unit(turnBy(turn(by), q));
      const much = Math.min(1, seconds / 0.05); // the last bit counts most
      spin = spin.map((s, i) => s + (by[i] / Math.max(seconds, 1e-3) - s) * much);
    },
    release() {
      held = false;
      const speed = size(spin);
      if (speed > FASTEST) spin = spin.map((s) => (s / speed) * FASTEST);
    },
    /** A push without holding it, like from the mouse wheel. */
    push(right, down) {
      wanted = null;
      spin = add(spin, [down, right, 0]);
    },
    /** A finger pokes it at `spot`, a direction from its middle. */
    poke(spot, much = 1) { shapeSpeed = add(shapeSpeed, along(unit(spot), -2.2 * much)); },
    turnTo(slide) { wanted = slide; },
    /** The slide you'd get to by going left, right, up or down from the one in front. */
    beside(way) {
      const to = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] }[way];
      const at = this.slide;
      const seen = slides.map(({ out }) => turned(fronts[at], out));
      let best = at;
      let most = 0.5;
      seen.forEach(([x, y], i) => {
        const much = x * to[0] + y * to[1];
        if (much > most) [best, most] = [i, much];
      });
      return best;
    },
    step(seconds) {
      rest = Math.min(rest + seconds, 0.1); // after a pause it goes on where it was
      for (; rest >= STEP; rest -= STEP) {
        if (held) spin = spin.map((s) => s * Math.exp(-14 * STEP)); // you hold it still: then it has no speed when you let go
        else {
          settle(STEP);
          q = unit(turnBy(turn(spin.map((s) => s * STEP)), q));
        }
        wobble(STEP);
      }
    },
  };
}
