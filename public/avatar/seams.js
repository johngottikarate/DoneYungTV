// Finds the places where clothes cut through each other. It looks at the picture that's drawn out of sight for the dents (imprint.js):
// every dot there knows which layer it is and how far away it is drawn. Where two layers meet, the upper one normally has an edge, and
// the lower one is a bit behind it. Where they are exactly as far away, one goes right through the other: that's a cut.
// tools/clothes.js uses it on lots of people, clothes and moves.

const MOST = 16, DEEP = 3000, CLOSE = 2.2; // the last two in millimeters

/** Layers that may meet: skin, shoes, hair and the head with anything, and two parts of the same piece. The numbers are from imprint.js. */
export const mayTouch = (under, over) => under < 2 || under === 3 || [under, over].includes(11) || over >= 15 ||
  under === 9 && over === 10 || under === 12 && over === 13;

/**
 * Finds holes: places where you look past something that was left out, because nobody should see it there. Both are pictures of the
 * same moment, `whole` with everything in it. It's a hole when what you see instead is more than `deep` millimeters behind it.
 */
export function holes(data, whole, w, h, mm, { deep = 55, least = 150 } = {}) {
  const far = (d, i) => d[i * 4 + 3] ? (d[i * 4] + d[i * 4 + 1] / 255) / 255 * DEEP : 1e6;
  const left = new Set(), found = [];
  for (let i = 0; i < w * h; i++) if (far(data, i) - far(whole, i) > deep) left.add(i);
  for (const start of left) {
    const at = [start]; left.delete(start);
    for (let k = 0; k < at.length; k++) for (const j of [at[k] - 1, at[k] + 1, at[k] - w, at[k] + w]) if (left.delete(j)) at.push(j);
    const size = at.length * mm * mm, mid = (f) => Math.round(at.reduce((s, i) => s + f(i), 0) / at.length);
    if (size < least) continue;
    // what sticks out past the clothes is no hole: most of the edge of that is empty
    const mine = new Set(at); let edge = 0, empty = 0;
    for (const i of at) for (const j of [i - 1, i + 1, i - w, i + w]) if (!mine.has(j)) { edge++; if (!data[j * 4 + 3]) empty++; }
    if (empty > edge * 0.3) continue;
    const of = Math.round(whole[start * 4 + 3] / 255 * MOST);
    found.push({ of, mm2: Math.round(size), x: mid((i) => i % w), y: mid((i) => Math.floor(i / w)), at });
  }
  return found.sort((a, b) => b.mm2 - a.mm2);
}

/**
 * data: four numbers for every dot (imprint.js). mm: how big a dot is. Gives a list of { under, over, mm, x, y, at }: which layers, how
 * long the cut is, its middle, and its dots. skip(under, over) leaves out layers that may touch.
 */
export function cuts(data, w, h, mm, { skip = () => false, least = 12 } = {}) {
  const who = (i) => Math.round(data[i * 4 + 3] / 255 * MOST), far = (i) => (data[i * 4] + data[i * 4 + 1] / 255) / 255 * DEEP;
  const hit = new Map();
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x, a = who(i);
    if (!a) continue;
    for (const step of [1, w]) {
      const j = i + step, b = who(j);
      if (!b || a === b || who(i - step) !== a || who(j + step) !== b) continue;
      const [under, over] = a < b ? [a, b] : [b, a];
      if (skip(under, over)) continue;
      // both sides go on to the middle between the two dots, so cloth that's seen from the side counts right
      const one = far(i) * 1.5 - far(i - step) * 0.5, two = far(j) * 1.5 - far(j + step) * 0.5;
      const steep = Math.max(Math.abs(far(i) - far(i - step)), Math.abs(far(j) - far(j + step)));
      if (steep > mm * 3 || Math.abs(one - two) > CLOSE) continue;
      hit.set(i, under * 32 + over);
    }
  }
  // dots next to each other are one cut
  const found = [], left = new Map(hit);
  for (const [start, pair] of hit) {
    if (!left.has(start)) continue;
    const at = [start]; left.delete(start);
    for (let k = 0; k < at.length; k++) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const j = at[k] + dy * w + dx;
      if (left.get(j) === pair) { left.delete(j); at.push(j); }
    }
    const long = at.length * mm;
    if (long < least) continue;
    const mid = (f) => Math.round(at.reduce((s, i) => s + f(i), 0) / at.length);
    found.push({ under: pair >> 5, over: pair % 32, mm: Math.round(long), x: mid((i) => i % w), y: mid((i) => Math.floor(i / w)), at });
  }
  return found.sort((a, b) => b.mm - a.mm);
}
