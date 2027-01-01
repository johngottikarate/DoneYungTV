// The secret of the main menu. Spin the ball hard, and someone climbs out on top and dances: the picture called Dancer in
// the shared folder (lib/dancer.js). Is there none? Then nobody comes. A green screen behind them is taken out here, so you
// see the menu through it.

const TALLEST = 360; //  dots. They're small on the screen, so more is a waste
const MOST = 240; //     pictures in one GIF
const GREEN = 90; //     this much greener than red and blue is a green screen, out of 255
const EDGE = [0.12, 0.8]; // less green than this is the dancer, and more is the screen. Between them it's a bit of both

const TALL = 0.52; //    next to half of the ball
const BEHIND = 0.11; //  the part of them that's behind the ball, so you don't see where the picture ends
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

/** Where there's something to see, as [left, top, right, bottom], together with the `box` you already had. */
export function seenIn({ data, width }, box = [Infinity, Infinity, 0, 0]) {
  let [left, top, right, bottom] = box;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 40) continue;
    const [x, y] = [((i - 3) / 4) % width, Math.floor((i - 3) / 4 / width)];
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
  }
  return [left, top, right, bottom];
}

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

/** The dancer, without the green screen and the empty space around it. Null if there is none. */
async function getDancer() {
  const file = await fetch('/api/dancer');
  if (!file.ok || file.status === 204) return null;
  const [pictures, longs] = [[], []];
  let [box, screen] = [undefined, undefined];
  for await (const { picture, long } of picturesIn(await file.blob())) {
    const [wide, high] = [picture.displayWidth ?? picture.width, picture.displayHeight ?? picture.height];
    const scale = Math.min(1, TALLEST / high);
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(wide * scale), height: Math.ceil(high * scale) });
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const dots = pen.getImageData(0, 0, canvas.width, canvas.height);
    screen ??= { color: screenOf(dots) };
    if (screen.color) cutOut(dots, screen.color);
    pen.putImageData(dots, 0, 0);
    box = seenIn(dots, box);
    pictures.push(canvas);
    longs.push(long);
  }
  return box?.[2] ? { pictures, longs, box } : null;
}

/** Draws them on this canvas, which moves along with the ball. */
export function createDancer(canvas) {
  const pen = canvas.getContext('2d');
  let dancer = null;
  let shown = 0;
  let time = 0;
  let out = false; //  on top of the ball, or on the way there
  let risen = 0; //    how far on the way: 0 is behind the ball, and 1 on top
  let place = null; // in the window: { left, top, wide, high }

  const load = () => getDancer().then((one) => { dancer = one; })
    .catch((err) => console.warn('The dancer can\'t be shown:', err)) // the ball dances alone
    .finally(() => { loading = null; });
  let loading = load();

  return {
    get isOut() { return out; },
    /** They climb on top of the ball. Not here yet? Then we look again: the shared folder may have them by now. False if not. */
    async come() {
      if (!dancer) await loading;
      if (!dancer) await (loading = load());
      out = Boolean(dancer);
      return out;
    },
    /** They go back behind it. */
    go() { out = false; },
    /** `beats` is null when there's no song: then it dances at its own speed. `calm` is for who doesn't want much to move. */
    step(seconds, beats, { length = 0.5, calm = false } = {}) {
      time += seconds;
      risen = Math.max(0, Math.min(1, risen + (out ? seconds : -seconds) / CLIMBS));
      if (dancer) shown = calm ? 0 : pictureAt(dancer.longs, time, beats, length);
    },
    /** `edge` is from edgeOf() in menu-draw.js, and `zoom` is how big the ball is when it does nothing. */
    draw(edge, zoom) {
      canvas.hidden = !risen || !dancer;
      if (canvas.hidden) return;
      const [left, top, right, bottom] = dancer.box;
      const { clientWidth, clientHeight } = canvas.parentElement;
      const half = Math.min(clientWidth, clientHeight) / 2;
      const [across, lean, up] = edge.stretch.map((n) => n * half);
      const middle = clientHeight / 2 - edge.middle * half;
      const room = (clientHeight / 2 - zoom * half) * ROOM; // above the ball
      const high = Math.min(TALL * zoom * half, room / (1 - BEHIND));
      const wide = high * ((right - left) / (bottom - top));
      const ground = middle - (across * up - lean * lean) / Math.hypot(across, lean); // the top of the ball
      place = { left: (clientWidth - wide) / 2, top: ground - high * (1 - BEHIND) * jump(risen), wide, high };

      const dots = devicePixelRatio;
      const [width, height] = [Math.ceil(wide * dots), Math.ceil(high * dots)];
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      Object.assign(canvas.style, { width: `${wide}px`, height: `${high}px`, transform: `translate(${place.left}px, ${place.top}px)` });
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, width, height);
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(dancer.pictures[shown], left, top, right - left, bottom - top, 0, 0, width, height);
      // What's behind the ball goes.
      pen.setTransform(across * dots, -lean * dots, -lean * dots, up * dots, width / 2, (middle - place.top) * dots);
      pen.globalCompositeOperation = 'destination-out';
      pen.beginPath();
      pen.arc(0, 0, 1, 0, 2 * Math.PI);
      pen.fill();
      pen.globalCompositeOperation = 'source-over';
    },
    /** If this place in the window is on the dancer. While the ball dances that's all the way down, or you'd keep missing them. */
    isAt(x, y, dances) {
      if (!out || !place) return false;
      const { left, top, wide, high } = place;
      const across = x > left && x < left + wide;
      return across && (dances ? y < canvas.parentElement.clientHeight / 2 : y > top && y < top + high);
    },
  };
}
