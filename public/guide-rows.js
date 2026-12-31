// The rows of the guide: a channel on the left, and its programs in cells as wide as they take.

import { blockLabel, toBlocks } from './blocks.js';
import { sameAiring } from './episodes.js';
import { CELL_SIZES, fitStyle, legible } from './fit-text.js';
import { button, esc } from './html.js';
import { airings } from './schedule.js';
import { now } from './time.js';

export const HALF_HOUR = 1800;
export const WINDOW = 3 * HALF_HOUR; // the guide shows 90 minutes at a time
export const CELLS = 46.4; //          rem, as wide as those are together
const CELL_PADDING = 1.7;

/** `station` and `airing` are the program you're on. `from` is where the 90 minutes start. */
export function guideRows(list, { from, station, airing }) {
  const to = from + WINDOW;
  const percent = (time) => Math.max(0, Math.min(100, ((time - from) / WINDOW) * 100));
  const widthOf = (seconds) => (seconds / WINDOW) * CELLS - CELL_PADDING;
  const readable = (label, seconds) => legible(label, widthOf(seconds));

  /** Marks along the bottom show where each program in a shared cell begins and ends. */
  function marks(block, picked, left, width) {
    if (block.length < 2) return '';
    return block.map((program) => {
      const start = percent(program.start);
      const place = `left:${((start - left) / width) * 100}%;width:${((percent(program.end) - start) / width) * 100}%`;
      return `<i class="part ${program === picked ? 'on' : ''}" style="${place}"></i>`;
    }).join('');
  }
  /** One program, or a few short ones that share a cell. */
  function cell(channel, block) {
    const first = block[0];
    const last = block.at(-1);
    const picked = channel === station ? block.find((program) => sameAiring(program, airing)) : null;
    const left = percent(first.start);
    const width = percent(last.end) - left;
    const seconds = (width / 100) * WINDOW;
    const counted = blockLabel(block, now(), picked);
    const label = !picked || readable(counted, seconds) ? counted : picked.episode.show;
    const looks = ['cell', first.start < from - 1 && 'from-before', last.end > to + 1 && 'goes-on', picked && 'on'];
    const about = `data-channel="${channel.number}" data-time="${first.start}" data-end="${last.end}"`;
    return button(
      `class="${looks.filter(Boolean).join(' ')}" ${about} style="left:${left}%;width:${width}%"`,
      `<span style="${fitStyle(label, widthOf(seconds), CELL_SIZES)}">${esc(label)}</span>${marks(block, picked, left, width)}`,
    );
  }
  return list.map((channel) => {
    const { number, callsign } = channel;
    const on = channel === station ? 'on' : '';
    const cells = toBlocks(airings(channel, from, to), from, to, now(), readable).map((block) => cell(channel, block));
    const empty = `class="cell ${on}" data-channel="${number}" data-time="0" style="left:0;width:100%"`;
    return `<div class="row-line ${on}">
      ${button(`class="chan" data-tune="${number}"`, `<span>${number}</span><span>${esc(callsign)}</span>`)}
      <div class="cells">${cells.join('') || button(empty, '<span>Off the air</span>')}</div>
    </div>`;
  }).join('');
}
