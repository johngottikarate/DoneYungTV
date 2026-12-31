// The screen sizes you can pick, and how large the TV is drawn for each.

const fixed = (...sizes) => sizes.map((size) => {
  const [text, shape, note] = size;
  const [width, height] = text.split('x').map(Number);
  return { id: text, name: `${width} x ${height}`, shape, note, width, height };
});

export const SIZES = [
  {
    id: 'auto',
    name: 'Automatic',
    about: 'Fits any screen. The picture uses all of it, whatever its shape, and the menus are as large as fits.',
  },
  {
    id: 'crt',
    name: 'CRT',
    about: 'For a tube TV or monitor of any resolution. Like Automatic, but the menus stay away from the edges, '
      + 'which a tube often cuts off. Set how far under Picture, CRT edges.',
  },
  {
    id: 'classic',
    name: 'Classic 4:3',
    about: 'Everything stays in a 4:3 box that is as large as fits, like the old TV. A wide screen gets black bars at the sides.',
  },
  ...fixed(
    ['640x480', '4:3', 'VGA'], ['720x480', '3:2', 'NTSC DVD'], ['720x576', '5:4', 'PAL DVD'], ['760x570', '4:3'],
    ['800x600', '4:3', 'SVGA'], ['1024x768', '4:3', 'XGA'], ['1152x864', '4:3'], ['1280x960', '4:3'], ['1280x1024', '5:4'],
    ['1400x1050', '4:3'], ['1600x1200', '4:3'],
    ['1280x720', '16:9', '720p'], ['1280x800', '16:10'], ['1366x768', '16:9', 'many laptops'], ['1440x900', '16:10'],
    ['1600x900', '16:9'], ['1680x1050', '16:10'], ['1920x1080', '16:9', '1080p'], ['1920x1200', '16:10'],
    ['2560x1440', '16:9', '1440p'], ['2560x1600', '16:10'], ['3840x2160', '16:9', '4K'],
    ['2560x1080', '21:9', 'ultrawide'], ['3440x1440', '21:9', 'ultrawide'], ['5120x1440', '32:9', 'super ultrawide'],
  ),
];

export const sizeOf = (id) => SIZES.find((s) => s.id === id) ?? SIZES.find((s) => s.id === 'classic');

/**
 * How large to draw the TV, in CSS pixels, in a window of `width` by `height`. A resolution is
 * drawn at exactly its size, or shrunk in the same shape if the window is smaller. `ratio` is
 * the screen pixels per CSS pixel (Windows display scaling). Null means: use the whole window.
 */
export function drawnSize(size, width, height, ratio = 1) {
  if (!size.width) return null;
  const scale = Math.min(1 / ratio, width / size.width, height / size.height);
  return { width: size.width * scale, height: size.height * scale };
}

/**
 * The screen to draw, and how to `stretch` it ("x, y") if it has to cover the window whatever
 * the window's shape. Stretching starts from a 4:3 screen, or from the picked resolution.
 */
export function frameFor(size, stretched, width, height, ratio = 1) {
  const drawn = drawnSize(size, width, height, ratio);
  if (!stretched) return { ...(drawn ?? { width, height }), stretch: '' };
  const unit = Math.min(width / 4, height / 3);
  const frame = drawn ?? { width: unit * 4, height: unit * 3 };
  return { ...frame, stretch: `${width / frame.width}, ${height / frame.height}` };
}

export function aboutSize(size, width, height, ratio = 1, stretched = false) {
  if (size.about) return size.about;
  const kind = [size.shape, size.note].filter(Boolean).join(', ');
  const shrunk = drawnSize(size, width, height, ratio).width * ratio < size.width - 1;
  if (stretched) return `${kind}. Stretched over the whole window, because Shape is set to Stretch.`;
  if (shrunk) return `${kind}. This window is smaller than that, so it is shrunk to fit and keeps its shape.`;
  return `${kind}. Drawn at exactly this size, in the middle of the window.`;
}
