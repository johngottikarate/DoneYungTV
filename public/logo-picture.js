// The logo as a picture, for where it has to be drawn dot by dot: the idle screen and the main menu.

const STYLES = [
  'fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'paint-order',
  'font-family', 'font-size', 'font-weight', 'font-style', 'stop-color', 'stop-opacity',
];
/** The logo as a picture, with the colors it has on the page right now. */
export async function pictureOf(svg, width) {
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
