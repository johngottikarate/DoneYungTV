// Bubble mode: a click on our logo and the bubbles of the Frutiger Aero background come loose. They
// float around, you can pick one up and throw it, and a click pops it. Another click on the logo
// puts them back. Everything is measured in rem, like the rest of the TV (style.css).
//
// The bubbles go behind nothing but around the picture: nothing may cover YouTube's player.

export const HOW_MANY = 14;
const CLICK = 0.25; //   seconds. Let go sooner than this without moving, and it was a click
const MOVED = 0.8; //    rem. Further than this and you're dragging it
const FASTEST = 60; //   rem a second, for a good throw
const CRUISE = 2.2; //   how fast they float by themselves
const APART = 1.6; //    two that touch always leave each other at least this fast, so they never stick
const BACK = [0.8, 2.5]; // seconds until a new one comes for the one you popped

const clamp = (n, low, high) => Math.max(low, Math.min(n, high));

/** Where the background has its bubbles (--bubbles in looks.css), so those are the ones that come loose. */
const START = (w, h) => [[6, 32, 2.6], [w - 2.2, 16, 3.15], [w - 6.9, h - 2.8, 1.8], [w * 0.3, 1.6, 1.2], [w * 0.35, 2.7, 0.75]];

/** The bubbles without the drawing. `area` is { w, h, wall }, and `wall` the picture they go around: { x, y, w, h } or null. */
export function createWorld({ area, random = Math.random }) {
  const between = (low, high) => low + random() * (high - low);
  let bubbles = [];
  let coming = []; // seconds until each new one
  let time = 0;

  const add = (x, y, r) => { const turn = random() * 7; bubbles.push({ x, y, r, vx: Math.cos(turn) * CRUISE, vy: Math.sin(turn) * CRUISE, turn, born: time }); };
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

  /** Two bubbles push each other away, the small one the most. The one in your hand has the speed of your hand, so a shove counts as much as a throw. */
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
      while (bubbles.length < HOW_MANY) { const r = size(); add(between(r, w - r), between(h * 0.3, h - r), r); }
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
      for (const left of coming) if (left <= 0) { const { w, h } = area(); const r = size(); add(between(r, w - r), h + r, r); Object.assign(bubbles.at(-1), { rising: true, vy: -8 }); }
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

const BLUE = '0 70 130';
/** One bubble, drawn once and then copied: like the ones in the background, with a second spot of light below. With `edge` it has a thin blue line around it, so you also see it on white. */
function drawBubble(size, edge) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const round = (x, y, inner, outer, stops, color = '255 255 255') => {
    const fill = g.createRadialGradient(x, y, inner * r, x, y, outer * r);
    for (const [at, alpha] of stops) fill.addColorStop(at, `rgb(${color} / ${alpha})`);
    g.fillStyle = fill;
    g.fillRect(0, 0, size, size);
  };
  if (edge) round(r, r, 0, 1, [[0, 0.04], [0.8, 0.1], [0.9, 0.2], [0.97, 0.6], [1, 0]], BLUE);
  round(r, r, 0, 1, [[0, 0.05], [0.72, 0.07], [0.93, 0.5], [0.97, 0.42], [1, 0]]);
  round(r * 1.25, r * 1.4, 0, 0.42, [[0, 0.22], [1, 0]]);
  round(r * 0.66, r * 0.5, 0, 0.3, [[0, 0.9], [0.32, 0.8], [1, 0]]);
  return c;
}

/** One drop of water: a bright middle and a soft edge. */
function drawDrop(size, edge) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const fill = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, alpha, color = '255 255 255'] of edge ? [[0, 1], [0.35, 0.95], [0.55, 0.6, BLUE], [1, 0, BLUE]] : [[0, 1], [0.35, 0.95], [0.55, 0.35], [1, 0]]) fill.addColorStop(at, `rgb(${color} / ${alpha})`);
  g.fillStyle = fill;
  g.fillRect(0, 0, size, size);
  return c;
}

const TEAR = 60; //   rem a second: how fast the skin of a bubble tears open, from where you poked it
const FALL = 26; //   rem a second, every second: how fast the drops fall
/** What's left of a bubble you pop: the skin tears away from your finger, and turns into drops where the tear gets to. */
export function createBurst({ x, y, r }, poke, random = Math.random) {
  const between = (low, high) => low + random() * (high - low);
  const drops = [];
  const add = (way, out, more) => {
    const from = { x: x + Math.cos(way) * out, y: y + Math.sin(way) * out };
    const pull = Math.atan2(from.y - poke.y, from.x - poke.x); // the tear pulls them along, away from your finger
    const speed = between(3, 13) * (0.6 + r / 6);
    drops.push({ ...from, vx: Math.cos(way) * speed + Math.cos(pull) * speed * 0.5, vy: Math.sin(way) * speed + Math.sin(pull) * speed * 0.5, wait: Math.hypot(from.x - poke.x, from.y - poke.y) / TEAR, life: between(0.25, 0.6), size: between(0.05, 0.11) + (random() < 0.2 ? 0.08 : 0), ...more });
  };
  const many = Math.round(22 + r * 14);
  for (let i = 0; i < many; i++) add(((i + random()) / many) * Math.PI * 2, r * between(0.86, 1));
  for (let i = 0; i < many / 3; i++) add(random() * 7, r * Math.sqrt(random()) * 0.8);
  // A few turn into tiny bubbles that float up.
  for (let i = 0; i < 2 + r; i++) { const way = random() * 7; add(way, r * between(0.3, 0.9), { vx: Math.cos(way) * 2.5, vy: between(-4, -1.5), life: between(0.6, 1.1), size: between(0.18, 0.4), floats: true }); }
  return { x, y, r, poke, drops, age: 0, tear: (2 * r) / TEAR };
}

/**
 * `canvas` lies over the whole TV. `area()` gives { rem, w, h, wall, edge }, or null where bubbles don't belong,
 * like over a show. `popped(count)` is called for every bubble you pop.
 */
export function createBubbles(canvas, { area, popped = () => {} }) {
  const g = canvas.getContext('2d');
  let on = false;
  let here = null; //   the area now, or null when we're out of sight
  let frame = 0;
  let last = 0;
  let count = 0;
  let mouse = null; //  where it is, in rem
  let held = null; //   { b, dx, dy, since, far, path }
  let bursts = [];
  let picture = null;
  let drop = null;
  let edged = false; // drawn with an edge?
  const world = createWorld({ area: () => here });

  const place = (e) => { const box = canvas.getBoundingClientRect(); return { x: (e.clientX - box.left) / here.rem, y: (e.clientY - box.top) / here.rem }; };
  /** Clicks only land on us where a bubble is. Everywhere else they go to the menu behind it. */
  function feel() {
    const over = Boolean(held || (here && mouse && world.at(mouse.x, mouse.y)));
    canvas.style.pointerEvents = over ? 'auto' : 'none';
    canvas.style.cursor = held ? 'grabbing' : 'pointer';
  }

  function drawBurst(s, dt) {
    s.age += dt;
    const { poke } = s;
    if (s.age < s.tear) {
      // The hole gets bigger from your finger on, and the rest of the skin is still there, thinner by the moment.
      g.save();
      g.beginPath();
      g.rect(s.x - s.r * 1.1, s.y - s.r * 1.1, s.r * 2.2, s.r * 2.2);
      const hole = 0.3 + s.age * TEAR;
      g.moveTo(poke.x + hole, poke.y);
      g.arc(poke.x, poke.y, hole, 0, Math.PI * 2);
      g.clip('evenodd');
      g.globalAlpha = 1 - (s.age / s.tear) * 0.4;
      g.drawImage(picture, s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
      g.restore();
    }
    for (const d of s.drops) {
      if (d.wait > 0) { d.wait -= dt; continue; }
      d.left = (d.left ?? d.life) - dt;
      if (d.left <= 0) continue;
      const slow = Math.exp(-dt * (d.floats ? 1.5 : 3.2)); // drops this small stop fast in the air
      d.vx *= slow;
      d.vy = d.vy * slow + (d.floats ? -3 : FALL) * dt;
      const before = { x: d.x, y: d.y };
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const t = d.left / d.life;
      g.globalAlpha = d.floats ? Math.min(1, t * 2) : Math.min(1, t * 1.6);
      if (d.floats) { g.drawImage(picture, d.x - d.size, d.y - d.size, d.size * 2, d.size * 2); continue; }
      // A fast drop is a little streak.
      const size = d.size * (0.55 + 0.45 * t);
      const long = clamp(Math.hypot(d.x - before.x, d.y - before.y) * 1.2, 0, size * 3);
      g.save();
      g.translate(d.x, d.y);
      g.rotate(Math.atan2(d.vy, d.vx));
      g.drawImage(drop, -size * 2 - long, -size * 2, size * 4 + long, size * 4);
      g.restore();
    }
    g.globalAlpha = 1;
    s.drops = s.drops.filter((d) => d.wait > 0 || (d.left ?? 1) > 0);
  }

  /** Out of sight it has no size, and then the edges would be in the wrong place. So it's shown first. */
  function measure() {
    canvas.hidden = false;
    here = area();
    canvas.hidden = !here;
  }
  function draw(at) {
    frame = 0;
    if (!on) return;
    measure();
    if (!here) { if (held) letGo(); feel(); return; } // look() starts it again
    const seconds = last ? (at - last) / 1000 : 0;
    last = at;
    world.step(seconds);
    feel();
    const scale = here.rem * Math.min(devicePixelRatio, 2);
    const [w, h] = [Math.round(here.w * scale), Math.round(here.h * scale)];
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; picture = null; }
    if (!picture || edged !== Boolean(here.edge)) { edged = Boolean(here.edge); picture = drawBubble(Math.ceil(9 * scale), edged); drop = drawDrop(Math.ceil(scale), edged); }
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, here.w, here.h);
    for (const b of world.all) {
      // A little out of shape in the direction it goes, like a real one.
      const speed = Math.min(Math.hypot(b.vx, b.vy) / FASTEST, 0.35);
      const angle = Math.atan2(b.vy, b.vx);
      g.save();
      g.translate(b.x, b.y);
      g.rotate(angle); g.scale(1 + speed * 0.4, 1 - speed * 0.4); g.rotate(-angle);
      g.drawImage(picture, -b.r, -b.r, b.r * 2, b.r * 2);
      g.restore();
    }
    bursts = bursts.filter((s) => s.drops.length);
    for (const s of bursts) drawBurst(s, Math.min(seconds, 0.05));
    if (here.wall) g.clearRect(here.wall.x, here.wall.y, here.wall.w, here.wall.h); // no drop over the picture either
    frame = requestAnimationFrame(draw);
  }
  /** Call this when another screen opens. It draws nothing, and costs nothing, while there's a show on. */
  function look() {
    if (!on || frame) return;
    last = 0;
    frame = requestAnimationFrame(draw);
  }

  function letGo(e) {
    const { b, since, far, path } = held;
    held = null;
    if (e && performance.now() - since < CLICK * 1000 && far < MOVED) {
      if (!world.pop(b)) return;
      bursts.push(createBurst(b, mouse));
      popped(++count);
      return;
    }
    const recent = path.filter((p) => performance.now() - p.at < 100);
    const [from, to] = [recent[0], recent.at(-1)];
    const time = from ? (to.at - from.at) / 1000 : 0;
    world.release(b, time > 0.01 ? (to.x - from.x) / time : 0, time > 0.01 ? (to.y - from.y) / time : 0);
  }

  addEventListener('pointermove', (e) => {
    if (!on || !here) return;
    mouse = place(e);
    if (held) {
      held.far = Math.max(held.far, Math.hypot(mouse.x - held.x, mouse.y - held.y));
      held.path.push({ ...mouse, at: performance.now() });
      if (held.path.length > 20) held.path.shift();
      if (held.far >= MOVED) world.move(held.b, mouse.x + held.dx, mouse.y + held.dy);
    }
    feel();
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !here) return;
    mouse = place(e);
    const b = world.at(mouse.x, mouse.y);
    if (!b) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* it still works inside the window */ }
    world.hold(b);
    held = { b, ...mouse, dx: b.x - mouse.x, dy: b.y - mouse.y, since: performance.now(), far: 0, path: [] };
    feel();
  });
  for (const end of ['pointerup', 'pointercancel']) addEventListener(end, (e) => { if (held) { letGo(end === 'pointerup' ? e : undefined); feel(); } });

  return {
    get on() { return on; },
    get count() { return count; },
    look,
    /** For the checks: where they are now. */
    get all() { return world.all; },
    start() {
      if (on) return;
      measure();
      if (!here) return;
      on = true;
      count = 0;
      bursts = [];
      world.start();
      look();
    },
    stop() {
      on = false;
      held = null;
      cancelAnimationFrame(frame);
      frame = 0;
      canvas.hidden = true;
      canvas.style.pointerEvents = 'none';
    },
  };
}
