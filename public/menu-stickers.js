// The pictures on the ball: the name of each app in the style of our logo, and a ring where there's no app yet. They're
// drawn on one big canvas, three next to each other and two rows. menu-draw.js wraps them around the ball.

import { logo } from './logo.js';
import { pictureOf } from './logo-picture.js';
import { TILE } from './menu-draw.js';

const WIDE = TILE * 0.94;
const ICON = TILE * 0.4;

async function load(svg) {
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(svg.replace('<svg ', '<svg width="640" height="640" '))}`;
  await image.decode();
  return image;
}
/** The name, with the colors our logo has inside `el`. */
async function nameOf(name, el) {
  const holder = document.createElement('div');
  holder.className = 'holder';
  holder.innerHTML = logo(name);
  el.append(holder);
  try {
    return await pictureOf(holder.firstElementChild, Math.round(WIDE));
  } finally {
    holder.remove();
  }
}

/** In the middle of its place, with light or shade around it, so it reads on the ball. */
function app(g, name, icon, { halo }) {
  const high = name.height + (icon ? ICON : 0);
  const top = (TILE - high) / 2;
  g.shadowColor = halo;
  for (const blur of [TILE * 0.1, TILE * 0.05, TILE * 0.015]) { // wide ones and a tight one
    g.shadowBlur = blur;
    if (icon) g.drawImage(icon, (TILE - ICON) / 2, top, ICON, ICON);
    g.drawImage(name, (TILE - name.width) / 2, top + high - name.height);
  }
}
/** A place for an app that isn't there yet. */
function empty(g, { line }) {
  const quarter = Math.PI / 2;
  g.strokeStyle = line;
  g.fillStyle = line;
  g.lineWidth = TILE * 0.012;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(TILE / 2, TILE / 2, TILE * 0.2, (i + 0.09) * quarter, (i + 0.91) * quarter);
    g.stroke();
  }
  g.globalAlpha = 0.15;
  g.beginPath();
  g.arc(TILE / 2, TILE / 2, TILE * 0.17, 0, 7);
  g.fill();
}

/** `el` is where the logo gets its colors from. `colors` are { halo, line }, as CSS colors. */
export async function drawStickers(apps, slides, el, colors) {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * 3;
  canvas.height = TILE * 2;
  const g = canvas.getContext('2d');
  const pictures = await Promise.all(apps.map((it) => (
    it && Promise.all([nameOf(it.name, el), it.icon && load(it.icon).catch(() => null)])
  )));
  slides.forEach((_, i) => {
    g.save();
    g.translate((i % 3) * TILE, Math.floor(i / 3) * TILE);
    if (apps[i]) app(g, ...pictures[i], colors);
    else empty(g, colors);
    g.restore();
  });
  return canvas;
}
