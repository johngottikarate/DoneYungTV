// The clothes of the avatars: no holes between them, and the marks they leave on each other.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { cleanAvatar, personOf } from '../public/avatar-choices.js';
import { STARTS } from '../public/avatar-starts.js';
import { BOTTOMS, TOPS, fits } from '../public/avatar-wardrobe.js';
import { facesOf, full, pieceOf, worns } from '../public/avatar/build.js';
import { GEAR, build } from '../public/avatar/gear/gear.js';
import { layerOf, layerOn } from '../public/avatar/imprint.js';
import { load } from '../public/avatar/kit.js';
import { cuts, holes } from '../public/avatar/seams.js';
import { feel, layered, settle, shownOf } from '../public/avatar/under.js';

const FILES = new URL('../public/avatar/files/', import.meta.url);
const files = () => load(FILES.href, async (url) => new Uint8Array(await readFile(new URL(url))).buffer);

test('avatar: no hole between a short top and the trousers, whoever it is', async () => {
  const kit = await files();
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

test('avatar: what you wear stays under what you wear over it, whoever it is', async () => {
  const kit = await files();
  for (const name of ['Jack', 'Walter', 'Mei']) {
    const start = STARTS.find((one) => one.name === name).avatar, r = personOf(cleanAvatar({ ...start, top: 'long' }));
    const made = await full(kit, r);
    for (const id of ['jacket', 'coat']) {
      const gear = build(id, {}, made.body), worn = layered(gear, layerOf(gear), gear.parts);
      const own = made.parts.filter((p) => p.name === 'cloth').map((p) => (
        { name: 'cloth', layer: layerOn('cloth', r.wear[p.index]), parts: [{ P: p.P, N: p.N, I: p.fine.I, felt: true }] }));
      const near = feel(worn.parts.filter((p) => p.felt));
      const outside = (P, { N, I }) => [...new Set(I)].filter((i) => (
        (near(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) ?? 1) < -0.001)).length;
      settle([...own, worn]);
      const [before, after] = ['P', 'to'].map((k) => own.reduce((sum, { parts: [p] }) => sum + outside(p[k] ?? p.P, p), 0));
      assert.ok(before > 20, `${name}: the ${id} has something to push in (${before})`);
      assert.ok(after < before * 0.25, `${name}: under the ${id}, ${after} of ${before} points still stick out`);
    }
  }
});

test('avatar: every suit can be made whole and in pieces, for everybody', async () => {
  const kit = await files();
  const PIECES = ['suitTop', 'suitLegs', 'suitFeet', 'suitHands'];
  for (const name of ['Jack', 'Mei']) {
    const r = personOf(cleanAvatar(STARTS.find((one) => one.name === name).avatar)), { body } = await full(kit, r);
    const knee = body.joints['lowerleg01.L'][1];
    for (const { id } of GEAR.filter(({ slot }) => slot === 'suit')) {
      const all = build(id, { parts: PIECES, all: PIECES }, body);
      for (const { P, I } of all.parts) {
        assert.ok(P.every(Number.isFinite), `${name}, ${id}: every corner is somewhere`);
        assert.ok(I.every((i) => i * 3 < P.length), `${name}, ${id}: every triangle has its corners`);
      }
      for (const piece of PIECES) {
        const { parts, triangles } = build(id, { parts: [piece], all: [piece] }, body);
        assert.ok(triangles > 0 && triangles < all.triangles, `${name}, ${id}: ${piece} is a part of it (${triangles})`);
        const low = Math.min(...parts.map(({ P, I }) => I.reduce((least, i) => Math.min(least, P[i * 3 + 1]), 9)));
        const isLong = piece === 'suitTop' && all.choices.cape; // a cape hangs down to the floor
        if (/Top|Hands/.test(piece) && !isLong) assert.ok(low > knee, `${name}, ${id}: ${piece} stays above the knees`);
      }
    }
  }
});

test('avatar: a suit goes under a jacket, a coat and baggies', async () => {
  const kit = await files(), { body } = await full(kit, personOf(cleanAvatar(STARTS.find((one) => one.name === 'Jack').avatar)));
  const count = (lists) => lists.reduce((sum, I) => sum + I.length, 0);
  const [jacket, coat, baggy] = ['jacket', 'coat', 'baggy'].map((id) => build(id, {}, body));
  for (const { id } of GEAR.filter(({ slot }) => slot === 'suit')) {
    const suit = build(id, {}, body, null, [baggy]), all = count(suit.parts.map(({ I }) => I)), shown = (...others) => (
      shownOf(suit.parts, [suit, ...others].map((built) => ({ built }))));
    assert.ok(layerOf(suit) < layerOf(baggy), `${id}: baggies lie over it`);
    assert.ok(layerOf(build(id, {}, body)) > layerOf(baggy), `${id}: without baggies it lies over the trousers`);
    assert.equal(count(shown()), all, `${id}: all of it is there when nothing is over it`);
    for (const other of [jacket, coat, baggy]) {
      const left = count(shown(other));
      assert.ok(left > 0 && left < all * 0.8, `${id}: what's under the ${other.id} isn't drawn (${left} of ${all})`);
    }
    suit.parts.forEach(({ loose }, i) => assert.ok(!loose || !shown(coat)[i].length, `${id}: no cape through a coat`));
  }
});

test('avatar: clothes that cut through each other are found, and so are holes', () => {
  const W = 80, H = 60;
  /** A picture like the one imprint.js draws: at(x, y) gives [which layer, how far away in millimeters]. */
  const picture = (at) => {
    const dots = new Float32Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [who, mm] = at(x, y), far = mm / 3000 * 255;
      dots.set([Math.floor(far), (far % 1) * 255, 0, who / 16 * 255], (y * W + x) * 4);
    }
    return dots;
  };
  const slanted = (x) => 1000 + (x - 40) * 0.5;
  const through = cuts(picture((x) => (slanted(x) < 1000 ? [7, slanted(x)] : [9, 1000])), W, H, 2);
  assert.equal(through.length, 1);
  assert.deepEqual([through[0].under, through[0].over, Math.abs(through[0].x - 40) < 3], [7, 9, true]);
  assert.equal(cuts(picture((x) => (x < 40 ? [7, 1015] : [9, 1000])), W, H, 2).length, 0, 'an edge that lies on top is fine');
  const gap = (x, y) => x > 30 && x < 45 && y > 20 && y < 35, jacket = picture(() => [9, 1000]);
  const [hole, ...more] = holes(picture((x, y) => (gap(x, y) ? [9, 1200] : [9, 1000])), jacket, W, H, 2);
  assert.deepEqual([hole.of, hole.mm2, more.length], [9, 14 * 14 * 4, 0]);
  assert.equal(holes(jacket, jacket, W, H, 2).length, 0);
});
