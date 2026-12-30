// Fits the TV to the screen it's on: a monitor, a CRT, or anything in between.
// Everything is drawn 4:3 and sized in rem, so this only decides how big a rem is and
// whether the finished picture is stretched. Settings > Picture shows whatever is listed here.

export const SHAPES = {
  keep: 'Keep 4:3',
  fill: 'Fill the screen', // for a CRT on a converter that squeezes a widescreen signal into 4:3
};
/** How much to leave free on each side, in percent. CRTs hide the outer edge of the picture. */
export const EDGES = { none: ['Off', 0], small: ['Small', 3], medium: ['Medium', 5], large: ['Large', 8] };

let now = { shape: 'keep', edges: 'none' };

function fit(tv) {
  const room = 1 - (2 * (EDGES[now.edges] ?? EDGES.none)[1]) / 100;
  document.documentElement.style.setProperty('--room', room);
  tv.style.transform = now.shape === 'fill' ? `scale(${(innerWidth * room) / tv.offsetWidth}, ${(innerHeight * room) / tv.offsetHeight})` : '';
}

/** Call with new choices to apply them. It keeps up with the window by itself. */
export function setScreen(tv, { shape, edges }) {
  now = { shape, edges };
  if (!tv.fitted) addEventListener('resize', () => fit(tv));
  tv.fitted = true;
  fit(tv);
}
