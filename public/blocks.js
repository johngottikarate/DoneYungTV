// Groups a guide row's programs into cells whose names can actually be read.
//
// An 8-minute cartoon gets a cell too narrow for its name, so it shares one with
// its neighbors. Programs with room for their name keep a cell of their own.

const length = (a) => a.end - a.start;

/** The program a block is named after: the longest, or what is on now if that is not much shorter. */
function leader(airings, now) {
  const longest = airings.reduce((best, a) => (length(a) > length(best) ? a : best));
  const current = airings.find((a) => a.start <= now && now < a.end);
  return current && length(current) * 2 >= length(longest) ? current : longest;
}

export function blockLabel(airings, now, selected) {
  if (airings.length === 1) return airings[0].episode.show;
  const picked = airings.indexOf(selected);
  if (picked >= 0) return `${selected.episode.show} (${picked + 1} of ${airings.length})`;
  const { show } = leader(airings, now).episode;
  const oneShow = airings.every((a) => a.episode.show === show);
  return oneShow ? `${show}: ${airings.length} episodes` : `${show} +${airings.length - 1}`;
}

/**
 * Splits a row into blocks. `fits(label, seconds)` says whether a name is readable
 * in a cell covering that much of the visible guide.
 */
export function toBlocks(airings, from, to, now, fits) {
  const readable = (block) => {
    const seconds = Math.min(to, block.at(-1).end) - Math.max(from, block[0].start);
    return fits(blockLabel(block, now), seconds) && block.every((a) => fits(a.episode.show, seconds));
  };
  const blocks = [];
  let open = [];
  for (const airing of airings) {
    // A program with room for its name keeps its own cell; short ones before it go to the left.
    if (open.length && blocks.length && readable([airing]) && readable([...blocks.at(-1), ...open])) {
      blocks.at(-1).push(...open);
      open = [];
    }
    open.push(airing);
    if (readable(open)) { blocks.push(open); open = []; }
  }
  if (open.length) blocks.push(open);
  // Whatever is left at the end of the row joins the block before it.
  while (blocks.length > 1 && !readable(blocks.at(-1))) {
    const last = blocks.pop();
    blocks.at(-1).push(...last);
  }
  return blocks;
}
