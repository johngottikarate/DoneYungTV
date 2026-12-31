// Bubble mode: a click on our logo and the bubbles of the Frutiger Aero background come loose. They
// float around, you can pick one up and throw it, and a click pops it. Another click on the logo
// puts them back. Everything is measured in rem, like the rest of the TV (style.css).
//
// The bubbles go behind nothing but around the picture: nothing may cover YouTube's player.

import { FASTEST, clamp, createWorld } from './bubble-world.js';

const CLICK = 0.25; // seconds. Let go sooner than this without moving, and it was a click
const MOVED = 0.8; //  rem. Further than this and you're dragging it

const BLUE = '0 70 130';
/**
 * One bubble, drawn once and then copied: like the ones in the background, with a second spot of light below.
 * With `edge` it has a thin blue line around it, so you also see it on white.
 */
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
  const stops = edge
    ? [[0, 1], [0.35, 0.95], [0.55, 0.6, BLUE], [1, 0, BLUE]]
    : [[0, 1], [0.35, 0.95], [0.55, 0.35], [1, 0]];
  for (const [at, alpha, color = '255 255 255'] of stops) fill.addColorStop(at, `rgb(${color} / ${alpha})`);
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
    drops.push({
      ...from,
      vx: Math.cos(way) * speed + Math.cos(pull) * speed * 0.5,
      vy: Math.sin(way) * speed + Math.sin(pull) * speed * 0.5,
      wait: Math.hypot(from.x - poke.x, from.y - poke.y) / TEAR,
      life: between(0.25, 0.6),
      size: between(0.05, 0.11) + (random() < 0.2 ? 0.08 : 0),
      ...more,
    });
  };
  const many = Math.round(22 + r * 14);
  for (let i = 0; i < many; i++) add(((i + random()) / many) * Math.PI * 2, r * between(0.86, 1));
  for (let i = 0; i < many / 3; i++) add(random() * 7, r * Math.sqrt(random()) * 0.8);
  // A few turn into tiny bubbles that float up.
  for (let i = 0; i < 2 + r; i++) {
    const way = random() * 7;
    const out = r * between(0.3, 0.9);
    const [vx, vy] = [Math.cos(way) * 2.5, between(-4, -1.5)];
    add(way, out, { vx, vy, life: between(0.6, 1.1), size: between(0.18, 0.4), floats: true });
  }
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

  function place(e) {
    const box = canvas.getBoundingClientRect();
    return { x: (e.clientX - box.left) / here.rem, y: (e.clientY - box.top) / here.rem };
  }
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
    if (!here) { // look() starts it again
      if (held) letGo();
      feel();
      return;
    }
    const seconds = last ? (at - last) / 1000 : 0;
    last = at;
    world.step(seconds);
    feel();
    const scale = here.rem * Math.min(devicePixelRatio, 2);
    const [w, h] = [Math.round(here.w * scale), Math.round(here.h * scale)];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      picture = null;
    }
    if (!picture || edged !== Boolean(here.edge)) {
      edged = Boolean(here.edge);
      picture = drawBubble(Math.ceil(9 * scale), edged);
      drop = drawDrop(Math.ceil(scale), edged);
    }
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
  for (const end of ['pointerup', 'pointercancel']) {
    addEventListener(end, (e) => {
      if (!held) return;
      letGo(end === 'pointerup' ? e : undefined);
      feel();
    });
  }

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
