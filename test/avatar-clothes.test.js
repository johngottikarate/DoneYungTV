// The clothes of the avatars: no holes between them, and the marks they leave on each other.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { cleanAvatar, personOf } from '../public/avatar-choices.js';
import { STARTS } from '../public/avatar-starts.js';
import { BOTTOMS, TOPS, fits } from '../public/avatar-wardrobe.js';
import { facesOf, pieceOf, worns } from '../public/avatar/build.js';
import { GEAR } from '../public/avatar/gear/gear.js';
import { layerOf, layerOn } from '../public/avatar/imprint.js';
import { load } from '../public/avatar/kit.js';

test('avatar: no hole between a short top and the trousers, whoever it is', async () => {
  const where = new URL('../public/avatar/files/', import.meta.url);
  const kit = await load(where.href, async (url) => new Uint8Array(await readFile(new URL(url))).buffer);
  /** Spots all over the cloth, not just its corners: those of jeans lie far apart. */
  const spots = (v, { from, I }) => {
    const all = [];
    for (let t = 0; t < I.length; t += 3) for (let a = 0; a <= 4; a++) for (let b = 0; a + b <= 4; b++) {
      const parts = [a / 4, b / 4, 1 - (a + b) / 4];
      all.push([0, 1, 2].map((k) => parts.reduce((sum, part, n) => sum + part * v[from[I[t + n]] * 3 + k], 0)));
    }
    return all;
  };
  const around = (list, z0, high) => {
    const ends = Array.from({ length: 32 }, () => high ? -9e9 : 9e9);
    for (const [x, y, z] of list) {
      const s = Math.floor(((Math.atan2(x, z - z0) / (2 * Math.PI) + 1) % 1) * 32);
      ends[s] = high ? Math.max(ends[s], y) : Math.min(ends[s], y);
    }
    return ends;
  };
  for (const name of ['Jack', 'Zara', 'Walter']) for (const top of Object.keys(TOPS)) for (const bottom of Object.keys(BOTTOMS)) {
    if (!TOPS[top].part.hem || !fits(bottom, top)) continue;
    const r = personOf(cleanAvatar({ ...STARTS.find((one) => one.name === name).avatar, top, bottom }));
    await kit.wear(...r.wear.map(pieceOf));
    const rest = kit.shape(r);
    const worn = worns(kit, r.wear, rest);
    const [a, b] = [r.wear.findIndex((w) => w.hem), r.wear.findIndex((w) => w.waist)];
    const pants = spots(worn[b], facesOf(kit, r.wear[b]));
    const edge = pants.reduce((most, p) => Math.max(most, p[1]), -9e9);
    const near = spots(worn[a], facesOf(kit, r.wear[a])).filter(([x, y]) => Math.abs(x) < 2.6 && y < edge + 2); // not the sleeves
    const z0 = near.reduce((sum, p) => sum + p[2], 0) / near.length;
    const [hem, waist] = [around(near, z0, false), around(pants, z0, true)];
    waist.forEach((y, s) => {
      if (Math.abs(y) < 9e8 && hem[s] < 9e8) assert.ok(y - hem[s] > 0.1, `${name}: ${top} over ${bottom}, side ${s}: ${y - hem[s]}`);
    });
  }
});
test('avatar: who lies on whom, for the marks that clothes leave', () => {
  const over = ['jacket', 'cape'].map((id) => layerOf({ id, slot: 'over' }));
  const layers = [layerOn('skin'), layerOn('cloth', { waist: true }), layerOn('cloth', { on: 'top' }), ...over];
  assert.deepEqual(layers, [...layers].sort((a, b) => a - b));
  for (const { id, slot } of GEAR) assert.ok(layerOf({ id, slot }) + 1 <= 16, id); // a sleeve is one higher, and 16 is the most
});
