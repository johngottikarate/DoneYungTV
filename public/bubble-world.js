// How the bubbles of bubble mode move: floating, bumping into each other, and going around the picture.
// Drawing them, and what your mouse does, is in bubbles.js. Everything is measured in rem.

export const HOW_MANY = 14;
export const FASTEST = 60; // rem a second, for a good throw
const CRUISE = 2.2; // how fast they float by themselves
const APART = 1.6; // two that touch always leave each other at least this fast, so they never stick
const BACK = [0.8, 2.5]; // seconds until a new one comes for the one you popped

export const clamp = (n, low, high) => Math.max(low, Math.min(n, high));

/** Where the background has its bubbles (--bubbles in looks.css), so those are the ones that come loose. */
const START = (w, h) => [
  [6, 32, 2.6], [w - 2.2, 16, 3.15], [w - 6.9, h - 2.8, 1.8], [w * 0.3, 1.6, 1.2], [w * 0.35, 2.7, 0.75],
];

/** The bubbles without the drawing. `area` is { w, h, wall }, and `wall` the picture they go around: { x, y, w, h } or null. */
export function createWorld({ area, random = Math.random }) {
  const between = (low, high) => low + random() * (high - low);
  let bubbles = [];
  let coming = []; // seconds until each new one
  let time = 0;

  function add(x, y, r) {
    const turn = random() * 7;
    bubbles.push({ x, y, r, vx: Math.cos(turn) * CRUISE, vy: Math.sin(turn) * CRUISE, turn, born: time });
  }
  /** A new one that comes up from below the screen. */
  function rise() {
    const { w, h } = area();
    const r = size();
    add(between(r, w - r), h + r, r);
    Object.assign(bubbles.at(-1), { rising: true, vy: -8 });
  }
  const size = () => (random() < 0.25 ? between(3, 4.4) : between(1.1, 2.8));

  function collide(b) {
    const { w, h, wall } = area();
    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.8; }
    if (b.x > w - b.r) { b.x = w - b.r; b.vx = -Math.abs(b.vx) * 0.8; }
    if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * 0.8; }
    if (b.y > h - b.r && !b.rising) { b.y = h - b.r; b.vy = -Math.abs(b.vy) * 0.8; }
    if (b.y <= h - b.r) b.rising = false;
    if (!wall) return;
    // Out through the nearest side that has room for it.
    const { x, y } = wall;
    if (b.x + b.r <= x || b.x - b.r >= x + wall.w || b.y + b.r <= y || b.y - b.r >= y + wall.h) return;
    const [, side] = [
      [b.x + b.r - x, 'left', x >= b.r * 2], [x + wall.w - b.x + b.r, 'right', w - x - wall.w >= b.r * 2],
      [b.y + b.r - y, 'top', y >= b.r * 2], [y + wall.h - b.y + b.r, 'bottom', h - y - wall.h >= b.r * 2],
    ].filter(([, , room]) => room).sort((a, c) => a[0] - c[0])[0] ?? [0, 'right'];
    if (side === 'left') { b.x = x - b.r; b.vx = -Math.abs(b.vx) * 0.8; }
    if (side === 'right') { b.x = x + wall.w + b.r; b.vx = Math.abs(b.vx) * 0.8; }
    if (side === 'top') { b.y = y - b.r; b.vy = -Math.abs(b.vy) * 0.8; }
    if (side === 'bottom') { b.y = y + wall.h + b.r; b.vy = Math.abs(b.vy) * 0.8; }
  }

  /**
   * Two bubbles push each other away, the small one the most.
   * The one in your hand has the speed of your hand, so a shove counts as much as a throw.
   */
  function bump(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const far = Math.hypot(dx, dy) || 0.01;
    const into = a.r + b.r - far;
    if (into <= 0) return;
    const [nx, ny] = [dx / far, dy / far];
    const [ma, mb] = [a.held ? 1e6 : a.r ** 2, b.held ? 1e6 : b.r ** 2];
    const share = mb / (ma + mb);
    if (!a.held) { a.x -= nx * into * share; a.y -= ny * into * share; }
    if (!b.held) { b.x += nx * into * (1 - share); b.y += ny * into * (1 - share); }
    const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    const push = Math.max(1.7 * closing, closing + APART);
    if (push <= 0) return; // already on their way
    if (!a.held) { a.vx -= push * share * nx; a.vy -= push * share * ny; }
    if (!b.held) { b.vx += push * (1 - share) * nx; b.vy += push * (1 - share) * ny; }
  }

  return {
    get all() { return bubbles; },
    start() {
      const { w, h } = area();
      bubbles = [];
      coming = [];
      for (const [x, y, r] of START(w, h)) add(x, y, r);
      while (bubbles.length < HOW_MANY) {
        const r = size();
        add(between(r, w - r), between(h * 0.3, h - r), r);
      }
      bubbles.forEach(collide);
    },
    step(seconds) {
      const whole = Math.min(seconds, 0.05); // after a pause they go on where they were
      if (!whole) return;
      // A fast hand goes further in one picture than a bubble is wide. In small steps it hits what's on the way.
      const held = bubbles.find((b) => b.held);
      const far = held ? Math.hypot(held.goal.x - held.x, held.goal.y - held.y) : 0;
      const steps = clamp(Math.ceil(far / 0.5), 1, 60);
      for (let i = steps; i > 0; i--) {
        if (held) {
          const from = [held.x, held.y];
          held.x += (held.goal.x - held.x) / i;
          held.y += (held.goal.y - held.y) / i;
          collide(held);
          const speed = [(held.x - from[0]) * steps / whole, (held.y - from[1]) * steps / whole];
          const k = Math.min(1, FASTEST / (Math.hypot(...speed) || 1));
          [held.vx, held.vy] = [speed[0] * k, speed[1] * k];
        }
        this.tick(whole / steps);
      }
    },
    tick(dt) {
      time += dt;
      for (const b of bubbles) {
        if (b.held) continue;
        // Each drifts its own slow way, and a thrown one slows down to that.
        b.turn += dt * (0.5 + 1 / b.r);
        const ease = 1 - Math.exp(-dt * 0.9);
        b.vx += (Math.cos(b.turn * 0.6) * CRUISE - b.vx) * ease;
        b.vy += (Math.sin(b.turn) * CRUISE - (b.rising ? 4 : 0.25) - b.vy) * ease;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      for (let i = 0; i < bubbles.length; i++) for (let j = i + 1; j < bubbles.length; j++) bump(bubbles[i], bubbles[j]);
      bubbles.forEach(collide);
      coming = coming.map((left) => left - dt);
      for (const left of coming) if (left <= 0) rise();
      coming = coming.filter((left) => left > 0);
    },
    /** The bubble at this spot, the one on top first. */
    at: (x, y) => bubbles.findLast((b) => Math.hypot(b.x - x, b.y - y) <= b.r * 1.05) ?? null,
    hold(b) { b.held = true; b.vx = b.vy = 0; b.goal = { x: b.x, y: b.y }; },
    move(b, x, y) { b.goal = { x, y }; },
    release(b, vx = 0, vy = 0) {
      const speed = Math.hypot(vx, vy);
      const k = speed > FASTEST ? FASTEST / speed : 1;
      Object.assign(b, { held: false, vx: vx * k, vy: vy * k });
    },
    pop(b) {
      if (!bubbles.includes(b)) return false;
      bubbles = bubbles.filter((other) => other !== b);
      coming.push(between(...BACK));
      return true;
    },
  };
}
