// What the TV says when YouTube or Twitch doesn't play something, and when that means it's gone.

/** YouTube's numbers for: it's gone, or it doesn't play outside YouTube. Other numbers can be this PC. */
export const isGone = (code) => [100, 101, 150].includes(code);

export function whyNot(site, code, isVideo) {
  if (code == null) return `${site} did not answer. Check your internet connection.`;
  if (!isVideo) return `YouTube could not play this stream. It may have ended or moved. (${code})`;
  const hides = isGone(code) ? ', so the TV hides it from now on' : '';
  return `YouTube doesn't play this one here${hides}. Something else starts in a moment. (${code})`;
}
