// The secret of the main menu. Spin the ball hard, and someone climbs out on top and dances: one of the pictures in the
// shared folder (lib/dancer.js). You pick who in the Dance panel. Is there none? Then nobody comes. A green screen behind
// them is taken out here, so you see the menu through it.

import { createSteps } from './menu-steps.js';

const TALLEST = 360; //  dots. They're small on the screen, so more is a waste
const MOST = 400; //     pictures in one GIF
const TINY = 64; //      dots. Less than this from top to bottom is pixel art, and that keeps its sharp edges
const GREEN = 90; //     this much greener than red and blue is a green screen, out of 255
const EDGE = [0.12, 0.8]; // less green than this is the dancer, and more is the screen. Between them it's a bit of both

const TALL = 0.52; //    next to half of the ball
const WIDE = 0.8; //     the same, for who is wider than tall
const BEHIND = 0.11; //  the part of them that's behind the ball, if the picture ends before their feet, so you don't see that
const FOOT = 0.05; //    this close to the lowest spot is a foot on the ground too. All three are next to how tall they are
const TOES = 0.035; //   how far their feet are in front of the ball, so they stand on it and not behind it
const PRESS = [0.035, 0.065]; // how deep the ball goes down under all of them, and under one small foot
const SEAT = 0.025; //   the same, for who you don't see the feet of
const SPRING = [500, 26]; // how hard the ball pushes back when they land, and how quickly they stand still again
const CLIMBS = 0.45; // seconds, to get on top of the ball, or back behind it
const ROOM = 0.9; //     of the room above the ball, the most they take

const greener = (r, g, b) => g - Math.max(r, b);

/** The color of the green screen, from the top corners. Null if it has none. */
export function screenOf({ data, width }) {
  const corners = [0, width - 1].map((x) => [...data.subarray(x * 4, x * 4 + 4)]);
  const green = corners.every(([r, g, b, a]) => a > 250 && greener(r, g, b) > GREEN);
  return green ? corners[0].slice(0, 3) : null;
}

/** Makes the screen see-through. At the edges there's some of it in the color of the dancer too, and that goes as well. */
export function cutOut({ data }, screen) {
  const full = greener(...screen);
  for (let i = 0; i < data.length; i += 4) {
    const much = (greener(data[i], data[i + 1], data[i + 2]) / full - EDGE[0]) / (EDGE[1] - EDGE[0]);
    if (much <= 0) continue;
    const left = 1 - Math.min(1, much);
    for (let c = 0; c < 3; c++) data[i + c] = left && (data[i + c] - (1 - left) * screen[c]) / left;
    data[i + 1] = Math.min(data[i + 1], Math.max(data[i], data[i + 2]));
    data[i + 3] *= left;
  }
}

/** Where there's something to see, as [left, top, right, bottom]. Null if it's empty. */
export function seenIn({ data, width }) {
  let [left, top, right, bottom] = [width, Infinity, 0, 0];
  for (let i = 3, x = 0, y = 0; i < data.length; i += 4) {
    if (data[i] >= 40) {
      if (x < left) left = x;
      if (x >= right) right = x + 1;
      if (y < top) top = y;
      bottom = y + 1;
    }
    if (++x === width) [x, y] = [0, y + 1];
  }
  return right ? [left, top, right, bottom] : null;
}
/**
 * The underside of the dancer in this picture, a few dots apart: [x, y] of each lowest spot. That's what can touch the ball.
 * `box` is where they are in it.
 */
export function soleOf({ data, width }, [left, top, right, bottom]) {
  const sole = [];
  const apart = Math.max(1, Math.floor((right - left) / 48));
  for (let x = left; x < right; x += apart) {
    let y = bottom - 1;
    while (y >= top && data[(y * width + x) * 4 + 3] < 40) y--;
    if (y >= top) sole.push([x + 0.5, y + 1]);
  }
  return sole;
}
/** How high the top of the ball is `x` to the right of its middle. `stretch` is from edgeOf(). Under 0 is up. */
export function topAt([across, lean, up], x) {
  const wide = across ** 2 + lean ** 2;
  const inside = Math.max(0, 1 - x ** 2 / wide);
  return (-lean * (across + up) * x) / wide - ((across * up - lean ** 2) / Math.sqrt(wide)) * Math.sqrt(inside);
}
const middleOf = (numbers) => numbers.toSorted((a, b) => a - b)[numbers.length >> 1];
/** Around both of these. */
const around = (a, b) => (a && b ? a.map((v, i) => (i < 2 ? Math.min : Math.max)(v, b[i])) : a ?? b);

/**
 * Which picture to show. `longs` is how many seconds each one takes. With a song, a round takes a whole number of beats, as
 * close as it gets to its own speed, and the first picture is on the beat.
 */
export function pictureAt(longs, seconds, beats, length) {
  const round = longs.reduce((sum, long) => sum + long, 0);
  const takes = beats == null ? round : Math.max(1, Math.round(round / length));
  let at = ((((beats ?? seconds) / takes) % 1) + 1) % 1 * round;
  const nr = longs.findIndex((long) => (at -= long) < 0);
  return nr < 0 ? longs.length - 1 : nr;
}

/** Up with a little hop: a bit too far first, and then back to 1. */
const jump = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;

/** Every picture in the file: { picture, long }. */
async function* picturesIn(blob) {
  if (!window.ImageDecoder || !await ImageDecoder.isTypeSupported(blob.type)) {
    yield { picture: await createImageBitmap(blob), long: 1 };
    return;
  }
  const decoder = new ImageDecoder({ data: await blob.arrayBuffer(), type: blob.type });
  await Promise.all([decoder.tracks.ready, decoder.completed]);
  const count = Math.min(MOST, decoder.tracks.selectedTrack.frameCount);
  for (let frameIndex = 0; frameIndex < count; frameIndex++) {
    const { image } = await decoder.decode({ frameIndex });
    const long = (image.duration ?? 0) / 1e6;
    yield { picture: image, long: long > 0.011 ? long : 0.1 }; // browsers show a GIF without a speed like this too
  }
  decoder.close();
}

/** Where the picture of this one is. */
export const dancerAt = (name) => `/api/dancer?name=${encodeURIComponent(name)}`;
/** The names of everyone who can dance, the one you get without picking first. */
export const allDancers = () => fetch('/api/dancers').then((res) => res.json()).catch(() => []);

const forget = (dancer) => dancer?.pictures.forEach(({ dots }) => dots.close());
/**
 * The dancer, without the green screen and the empty space around it. Null if there is none. Of every picture only the part
 * with something in it is kept, because a long GIF takes a lot of memory. It stops halfway when `still()` says no.
 */
async function getDancer(name, still) {
  const file = await fetch(dancerAt(name));
  if (!file.ok || file.status === 204) return null;
  const [pictures, longs] = [[], []];
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  let box = null;
  let screen;
  for await (const { picture, long } of picturesIn(await file.blob())) {
    const [wide, high] = [picture.displayWidth ?? picture.width, picture.displayHeight ?? picture.height];
    const scale = Math.min(1, TALLEST / high);
    Object.assign(canvas, { width: Math.ceil(wide * scale), height: Math.ceil(high * scale) }); // this empties it too
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const dots = pen.getImageData(0, 0, canvas.width, canvas.height);
    screen ??= { color: screenOf(dots) };
    if (screen.color) cutOut(dots, screen.color);
    const seen = seenIn(dots);
    box = around(box, seen);
    const [left, top, right, bottom] = seen ?? [0, 0, 1, 1]; // an empty one can't be 0 dots big
    const sole = seen ? soleOf(dots, seen) : [];
    pictures.push({ left, top, right, bottom, sole, dots: await createImageBitmap(dots, left, top, right - left, bottom - top) });
    longs.push(long);
    if (!still()) break;
  }
  const sizes = (of) => pictures.filter(({ sole }) => sole.length).map(of);
  const dancer = {
    pictures,
    longs,
    box,
    whole: box?.[3] < canvas.height - 1, // you see their feet
    tall: middleOf(sizes(({ top, bottom }) => bottom - top)),
    tallest: Math.max(...sizes(({ top, bottom }) => bottom - top)),
    wide: middleOf(sizes(({ left, right }) => right - left)),
    middle: middleOf(sizes(({ left, right }) => (left + right) / 2)), // they can walk around a bit
  };
  if (box && still()) return dancer;
  forget(dancer);
  return null;
}

/** Draws them on this canvas, which moves along with the ball. `who()` is the name of the one you picked. */
export function createDancer(canvas, who = () => '') {
  const pen = canvas.getContext('2d');
  let dancer = null;
  let shown = 0;
  let time = 0;
  let out = false; //  someone spun hard, so they stay on top of the ball
  let there = false; // they're on top, or on the way there
  let risen = 0; //    how far on the way: 0 is behind the ball, and 1 on top
  let place = null; // in the window: { left, top, wide, high }
  let deep = 0; //     how much lower than the top of the ball their feet are, next to how tall they are
  let speed = 0; //    of that, for a little bounce when they land
  const steps = createSteps();
  let passed = 0; //   seconds since the last picture

  let asked = 0;
  /** Gets the one you picked. Is there something wrong with that picture? Then it stays who it was, and you get false. */
  async function load() {
    const nr = ++asked;
    const still = () => nr === asked;
    const one = await getDancer(who(), still).catch((err) => { console.warn('The dancer can\'t be shown:', err); return null; });
    if (!still()) { // you picked another one meanwhile
      forget(one);
      return true;
    }
    if (one) {
      forget(dancer);
      dancer = one;
    }
    return Boolean(one);
  }
  let loading = load();

  return {
    steps,
    get isOut() { return out; },
    /** Not here yet? Then we look again: the shared folder may have them by now. False if not. */
    async ready() {
      if (!dancer) await loading;
      if (!dancer) await (loading = load());
      return Boolean(dancer);
    },
    /** They climb on top of the ball, and stay there. False if there's nobody. */
    async come() {
      out = await this.ready();
      return out;
    },
    /** You picked another one. Who's out there now dances on until the new one is here. False if that one can't be shown. */
    change: () => (loading = load()),
    /** They go back behind it. */
    go() { out = false; },
    /**
     * `beats` is null when there's no song: then it dances at its own speed. `calm` is for who doesn't want much to move, and
     * `preview` is true while you're picking someone: then you see them, and after that they go back by themselves.
     */
    step(seconds, beats, { length = 0.5, calm = false, preview = false } = {}) {
      time += seconds;
      passed = seconds;
      there = out || preview;
      risen = Math.max(0, Math.min(1, risen + (there ? seconds : -seconds) / CLIMBS));
      if (dancer) shown = calm ? 0 : pictureAt(dancer.longs, time, beats, length);
    },
    /** `edge` is from edgeOf() in menu-draw.js, and `zoom` is how big the ball is when it does nothing. */
    draw(edge, zoom) {
      canvas.hidden = !risen || !dancer;
      if (canvas.hidden) {
        steps.step(passed, [], zoom);
        return;
      }
      const { box, whole, tall, tallest, wide: usual } = dancer;
      const { dots: picture, sole, ...now } = dancer.pictures[shown];
      const { clientWidth, clientHeight } = canvas.parentElement;
      const half = Math.min(clientWidth, clientHeight) / 2;
      const stretch = edge.stretch.map((n) => n * half);
      const middle = clientHeight / 2 - edge.middle * half; // of the ball
      const behind = whole ? 0 : BEHIND;
      const room = (clientHeight / 2 - zoom * half) * ROOM; // above the ball
      const size = Math.min((TALL * zoom * half) / tall, (WIDE * zoom * half) / usual, room / (tallest - behind * tall));
      const high = tall * size;

      // Their lowest foot is on the ball in every picture, whatever they do. It gives way under them, and deeper under one foot
      // than under two. Is the ball round there? Then they go down until the other foot is on it too.
      const across = (x) => (x - dancer.middle) * size;
      const ground = topAt(stretch, 0);
      const onGround = sole.filter(([, y]) => y > now.bottom - (now.bottom - now.top) * FOOT);
      const lower = whole ? onGround.map(([x, y]) => topAt(stretch, across(x)) - ground - (y - now.bottom) * size) : [];
      const share = Math.min(1, (2 * onGround.length) / Math.max(1, sole.length)); // how much of them it is
      const landed = Math.max(0, Math.min(1, (risen - 0.7) / 0.3));
      const press = whole ? PRESS[1] + (PRESS[0] - PRESS[1]) * share : SEAT;
      const goal = whole ? Math.max(0, ...lower) / high + (press + TOES) * landed : 0;
      const moment = Math.min(passed, 0.03);
      speed += ((goal - deep) * SPRING[0] - speed * SPRING[1]) * moment;
      deep += speed * moment;
      const feet = middle + ground + (deep + behind) * high + (1 - jump(risen)) * high * (1 - behind);
      const touching = onGround.map(([x, y]) => {
        const into = feet - (now.bottom - y) * size - middle - topAt(stretch, across(x)) - TOES * high;
        return [across(x) / half, (landed * Math.max(0, Math.min(whole ? into : Infinity, press * high))) / half];
      });
      steps.step(passed, touching, zoom);

      // The canvas is as big as they ever get.
      const wide = 2 * Math.max(dancer.middle - box[0], box[2] - dancer.middle) * size;
      const from = { left: clientWidth / 2 - wide / 2, top: feet - tallest * size };
      const tallNow = (now.bottom - now.top) * size;
      place = { left: clientWidth / 2 + across(now.left), top: feet - tallNow, wide: (now.right - now.left) * size, high: tallNow };
      const dots = devicePixelRatio;
      const [width, height] = [Math.ceil(wide * dots), Math.ceil(tallest * size * dots)];
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      Object.assign(canvas.style, {
        width: `${width / dots}px`, height: `${height / dots}px`, transform: `translate(${from.left}px, ${from.top}px)`,
      });
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, width, height);
      pen.imageSmoothingEnabled = tall >= TINY;
      pen.imageSmoothingQuality = 'high';
      const at = [place.left - from.left, place.top - from.top].map((n) => n * dots);
      pen.drawImage(picture, ...at, picture.width * size * dots, picture.height * size * dots);
      // What's behind the ball goes. Who stands on it is in front, so you see all of their feet.
      if (whole && jump(risen) >= 1) return;
      pen.globalCompositeOperation = 'destination-out';
      pen.beginPath();
      pen.moveTo(0, height);
      for (let x = 0; x <= width + 2; x += 3) {
        const right = x / dots - wide / 2;
        pen.lineTo(x, (middle + topAt(stretch, right) + steps.at(right / half) * half - from.top) * dots);
      }
      pen.lineTo(width, height);
      pen.fill();
      pen.globalCompositeOperation = 'source-over';
    },
    /** If this place in the window is on the dancer. While the ball dances that's all the way down, or you'd keep missing them. */
    isAt(x, y, dances) {
      if (!there || !place) return false;
      const { left, top, wide, high } = place;
      const across = x > left && x < left + wide;
      return across && (dances ? y < canvas.parentElement.clientHeight / 2 : y > top && y < top + high);
    },
  };
}
