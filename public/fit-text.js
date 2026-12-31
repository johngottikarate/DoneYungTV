// Finds the letter size that makes a text fit. Widths and sizes are in rem. Sizes come as a list to try,
// largest first, each with the number of lines there's room for: [1.15, 2].

/** For the rows and cells of the guide, and every list that looks like it. */
export const CELL_SIZES = [[1.35, 1], [1.15, 2], [1.05, 2]];
const MIN_LETTERS = 12;
const SLACK = 1.03; // a little, for rounding

const pen = document.createElement('canvas').getContext('2d');
const widths = new Map();

/** How wide text is, in units of its own font size. */
function textWidth(text) {
  if (!widths.has(text)) {
    pen.font = `500 100px ${getComputedStyle(document.body).fontFamily}`;
    widths.set(text, pen.measureText(text).width / 100);
  }
  return widths.get(text);
}

/** How many lines the text takes. `room` is in units of its font size too. */
function linesIn(text, room) {
  let lines = 1;
  let line = '';
  for (const word of text.split(' ')) {
    if (textWidth(word) > room) return Infinity; // a word is never cut in two
    const longer = line ? `${line} ${word}` : word;
    if (textWidth(longer) <= room) {
      line = longer;
    } else {
      lines++;
      line = word;
    }
  }
  return lines;
}

/** The first [size, lines] that shows all of the text, if there is one. */
const fitText = (text, width, sizes) => sizes.find(([size, lines]) => linesIn(text, width / size / SLACK) <= lines);

/** The style that makes the text fit. If nothing does, it's the smallest size, and the text ends in "...". */
export function fitStyle(text, width, sizes) {
  const [size, lines] = fitText(text, width, sizes) ?? sizes.at(-1);
  return `font-size:${size}rem;-webkit-line-clamp:${lines}`;
}

/** Can you tell what this is? True if it fits, or if two lines show a good part of it before the "...". */
export function legible(text, width) {
  if (fitText(text, width, CELL_SIZES)) return true;
  let shown = '';
  for (const word of text.split(' ')) {
    const more = shown ? `${shown} ${word}` : word;
    if (!fitText(more, width, CELL_SIZES)) break;
    shown = more;
  }
  return shown.length >= MIN_LETTERS;
}
