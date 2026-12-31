// The idle screen of an old DVD player or DVR: our logo drifts over a black screen and bounces off
// the edges. A click on the logo starts it in the Original look (app.js), any key or click ends it.

const WIDE = 21; //   how wide the logo is, in rem. The menus are 64
const SPEED = 7.5; // rem a second, sideways and up or down alike, so it always goes at 45 degrees
const ROOM = 1.5; //  around the logo in its picture, in rem, for the light that comes off it
const SEEN = 48; //   how bright a pixel has to be, out of 255, to count as the edge of the logo

/** One step along one side: the new place and speed. It stops right at a wall, so you always see it touch. */
export function bounce(at, speed, time, room) {
  const to = at + speed * time;
  if (to <= 0) return [0, Math.abs(speed)];
  if (to >= room) return [Math.max(0, room), -Math.abs(speed)];
  return [to, speed];
}

/**
 * The part of a picture you can see on black, as [left, top, width, height].
 * The logo has a dark outline, and that may not count: it would bounce before it's there.
 */
export function seen({ data, width, height }) {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    if (Math.max(data[i], data[i + 1], data[i + 2]) * data[i + 3] < SEEN * 255) continue;
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = y;
  }
  return right < 0 ? [0, 0, width, height] : [left, top, right - left + 1, bottom - top + 1];
}

const STYLES = [
  'fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'paint-order',
  'font-family', 'font-size', 'font-weight', 'font-style', 'stop-color', 'stop-opacity',
];
/** The logo as a picture, with the colors it has on the page right now. */
async function pictureOf(svg, width) {
  const copy = svg.cloneNode(true);
  const from = svg.querySelectorAll('*');
  copy.querySelectorAll('*').forEach((el, i) => {
    const css = getComputedStyle(from[i]);
    for (const name of STYLES) el.style.setProperty(name, css.getPropertyValue(name));
  });
  const [, , w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
  const room = 10; // the outline and the star stick out of its box a little
  copy.setAttribute('viewBox', `${-room} ${-room} ${w + room * 2} ${h + room * 2}`);
  copy.setAttribute('width', width);
  copy.setAttribute('height', Math.round((width * (h + room * 2)) / (w + room * 2)));
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d').drawImage(image, 0, 0);
  return canvas;
}

/**
 * Draws it the way a tube on a video cable shows it: red and blue a hair off from green,
 * and bright parts that spill light around them.
 */
function onTube(g, logo, x, y, black, rem) {
  const { width, height } = g.canvas;
  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = height;
  const l = layer.getContext('2d');
  const picture = document.createElement('canvas');
  picture.width = width;
  picture.height = height;
  const p = picture.getContext('2d');
  p.globalCompositeOperation = 'lighter';
  for (const [color, off] of [['#f00', -0.05], ['#0f0', 0], ['#00f', 0.05]]) {
    l.globalCompositeOperation = 'source-over';
    l.fillStyle = '#000';
    l.fillRect(0, 0, width, height);
    l.drawImage(logo, x + off * rem, y);
    l.globalCompositeOperation = 'multiply';
    l.fillStyle = color;
    l.fillRect(0, 0, width, height);
    p.drawImage(layer, 0, 0);
  }
  g.globalCompositeOperation = 'lighter';
  for (const [blur, much] of [[0.12, 0.45], [0.55, 0.4]]) {
    g.filter = `blur(${blur * rem}px)`;
    g.globalAlpha = much;
    g.drawImage(picture, 0, 0);
  }
  g.filter = 'none';
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'lighten'; // so the logo keeps its own colors, and the rest gets the black of the screen itself
  g.drawImage(picture, 0, 0);
  g.fillStyle = black;
  g.fillRect(0, 0, width, height);
}

/** `box` is the black screen, `svg()` gives the logo to show. */
export function createSaver(box, svg) {
  const canvas = document.createElement('canvas');
  box.append(canvas);
  let turn = null; // which start() or resize counts
  let on = false;
  let x, y, dx, dy, last; // where the logo itself is, without the room around it
  let tall = 0; // how high it is, in rem

  async function draw() {
    const mine = turn = {};
    const rem = remNow();
    const pixels = Math.min(2000, Math.round(WIDE * rem * devicePixelRatio));
    const whole = await pictureOf(svg(), Math.round(pixels * 1.1)); // a little more, for what's cut off
    if (turn !== mine) return false;
    const [left, top, width, height] = seen(whole.getContext('2d').getImageData(0, 0, whole.width, whole.height));
    const one = width / WIDE; // a rem in this picture
    const pad = Math.round(ROOM * one);
    canvas.width = width + pad * 2;
    canvas.height = height + pad * 2;
    onTube(canvas.getContext('2d'), whole, pad - left, pad - top, getComputedStyle(box).backgroundColor, one);
    canvas.style.width = `${canvas.width / one}rem`;
    canvas.style.height = `${canvas.height / one}rem`;
    canvas.style.margin = `${-pad / one}rem`;
    tall = height / one;
    return true;
  }
  const space = (rem) => [box.clientWidth - WIDE * rem, box.clientHeight - tall * rem];
  const remNow = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

  function step(at) {
    if (!on) return;
    const rem = remNow();
    const time = Math.min(0.1, Math.max(0, at - last) / 1000); // after a pause it goes on from where it was
    last = at;
    const [w, h] = space(rem);
    [x, dx] = bounce(x, dx, time * SPEED * rem, w);
    [y, dy] = bounce(y, dy, time * SPEED * rem, h);
    canvas.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    requestAnimationFrame(step);
  }

  return {
    get on() { return on; },
    async start() {
      if (on) return;
      on = true;
      box.hidden = false;
      canvas.hidden = true; // black first, like a real one
      if (!(await draw()) || !on) return;
      canvas.hidden = false;
      const [w, h] = space(remNow());
      x = Math.random() * w;
      y = Math.random() * h;
      dx = Math.random() < 0.5 ? -1 : 1;
      dy = Math.random() < 0.5 ? -1 : 1;
      last = performance.now();
      requestAnimationFrame(step);
    },
    stop() { on = false; turn = null; box.hidden = true; },
    /** The window has another size. */
    fit() { if (on && !canvas.hidden) draw(); },
  };
}
