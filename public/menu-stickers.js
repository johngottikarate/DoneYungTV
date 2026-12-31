// The pictures on the ball: one for each app, and a ring where there's no app yet. They're drawn once, on one big
// canvas, three next to each other and two rows. menu-draw.js wraps them around the ball.

import { TILE } from './menu-draw.js';

async function load(svg) {
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(svg.replace('<svg ', '<svg width="640" height="640" '))}`;
  await image.decode();
  return image;
}

/** A plate of glass with the icon and the name of an app. */
function app(g, image, name, { light, text }) {
  g.beginPath();
  g.roundRect(34, 34, 444, 444, 70);
  const glass = g.createLinearGradient(0, 34, 0, 478);
  glass.addColorStop(0, `rgb(${light} / .34)`);
  glass.addColorStop(0.5, `rgb(${light} / .12)`);
  glass.addColorStop(1, `rgb(${light} / .22)`);
  g.fillStyle = glass;
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = `rgb(${light} / .95)`;
  g.stroke();
  g.shadowColor = 'rgb(0 0 0 / .6)';
  g.shadowBlur = 24;
  g.drawImage(image, 116, 74, 280, 280);
  g.font = '700 58px "Segoe UI", Tahoma, sans-serif';
  g.textAlign = 'center';
  g.fillStyle = text;
  g.fillText(name, TILE / 2, 424, 400);
}
/** A place for an app that isn't there yet. */
function empty(g, { light }) {
  g.strokeStyle = `rgb(${light} / .4)`;
  g.lineWidth = 7;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(TILE / 2, TILE / 2, 130, (i + 0.09) * Math.PI / 2, (i + 0.91) * Math.PI / 2);
    g.stroke();
  }
  g.fillStyle = `rgb(${light} / .06)`;
  g.beginPath();
  g.arc(TILE / 2, TILE / 2, 112, 0, 7);
  g.fill();
}

/** `colors` are { light, text }: light as 'red green blue', text as any CSS color. */
export async function drawStickers(apps, slides, colors) {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * 3;
  canvas.height = TILE * 2;
  const g = canvas.getContext('2d');
  const images = await Promise.all(apps.map(({ icon }) => load(icon).catch(() => document.createElement('canvas'))));
  slides.forEach((_, i) => {
    g.save();
    g.translate((i % 3) * TILE, Math.floor(i / 3) * TILE);
    if (apps[i]) app(g, images[i], apps[i].name, colors);
    else empty(g, colors);
    g.restore();
  });
  return canvas;
}
