// The clothes of the avatars: no holes between them, and the marks they leave on each other.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { cleanAvatar, personOf } from '../public/avatar-choices.js';
import { STARTS } from '../public/avatar-starts.js';
import { BOTTOMS, TOPS, fits, wearOf } from '../public/avatar-wardrobe.js';
import { facesOf, full, pieceOf, quick, worns } from '../public/avatar/build.js';
import { GEAR, build } from '../public/avatar/gear/gear.js';
import { grown, growth } from '../public/avatar/grow.js';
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

test('avatar: what you wear goes along with every step of a slider', async () => {
  const kit = await files(), walter = STARTS.find((one) => one.name === 'Walter').avatar;
  const who = (more) => personOf(cleanAvatar({ ...walter, ...more }));
  const made = await full(kit, who({ height: 0.3 }), { rays: 2 }), worn = GEAR.map(({ id }) => build(id, {}, made.body));
  const beard = made.parts.find((p) => p.off), head = () => made.parts.find((p) => p.name === 'head').P;
  const middle = (P) => P.reduce((sum, v, i) => sum + (i % 3 === 1 ? v : 0), 0) / P.length * 3;
  const hung = middle(beard.P) - middle(head());
  made.of = who({ height: 0.3 });
  quick(kit, who({ height: 0.9 }), made);
  assert.ok(Math.abs(middle(beard.P) - middle(head()) - hung) < 0.002, 'the beard stays on the face');

  const was = made.grown, field = growth(was.skin), up = made.body.joints.head[1] - was.body.joints.head[1];
  assert.ok(up > 0.2, 'they grew');
  field.to(made.skin);
  for (const one of worn) {
    const { parts, net, fit } = grown(one, field, was.body, made.body, made.stretch);
    if (!one.worn) { assert.ok(!fit || fit.every(Number.isFinite), one.id); continue; }
    one.parts.forEach(({ P }, i) => assert.ok(parts[i].length === P.length && parts[i].every(Number.isFinite), one.id));
    if (one.net) assert.equal(net.P.length, one.net.P.length, one.id);
  }
  // a jacket goes as far up as the shoulders, and is where it would be when it's made again
  const jacket = worn.find(({ id }) => id === 'jacket'), tall = await full(kit, who({ height: 0.9 }), { rays: 2 });
  const again = build('jacket', {}, tall.body);
  const top = (lists) => Math.max(...lists.map((P) => P.reduce((most, v, i) => (i % 3 === 1 ? Math.max(most, v) : most), -9)));
  const now = top(grown(jacket, field, was.body, made.body, made.stretch).parts), there = top(again.parts.map(({ P }) => P));
  assert.ok(Math.abs(now - there) < 0.03, `the collar is ${Math.round((now - there) * 1000)} mm from where it belongs`);
  // and back again it's as it was
  field.to(was.skin);
  assert.ok(field.of(jacket.parts[0].P).every((v, i) => Math.abs(v - jacket.parts[0].P[i]) < 1e-5));
});

test('avatar: straps follow the chest, and what they carry stays stiff', async () => {
  const kit = await files(), jack = STARTS.find((one) => one.name === 'Jack').avatar;
  const who = (weight) => personOf(cleanAvatar({ ...jack, weight }));
  const made = await full(kit, who(0), { rays: 2 }), tanks = build('tanks', {}, made.body);
  made.of = who(0);
  quick(kit, who(1), made);
  const field = growth(made.grown.skin);
  field.to(made.skin);
  const { parts, fit } = grown(tanks, field, made.grown.body, made.body, made.stretch);
  const ahead = (P) => P.reduce((most, v, i) => (i % 3 === 2 ? Math.max(most, v) : most), -9);
  tanks.parts.forEach(({ P, mat }, i) => {
    const moved = ahead(parts[i]) + fit[14] + made.body.joints.spine01[2] - ahead(P) - made.grown.body.joints.spine01[2];
    if (mat.kind === 'leather') assert.ok(moved > 0.01, `straps go out with the belly: ${Math.round(moved * 1000)} mm`);
    if (mat.kind === 'glass') assert.ok(parts[i].every((v, k) => Math.abs(v - P[k]) < 1e-6), 'the tanks keep their shape');
  });
});

test('avatar: clothes are measured from inside the body, also with very thin legs', async () => {
  const kit = await files();
  for (const { name, avatar } of STARTS.slice(0, 4)) {
    const { body: { cloth: { figure } } } = await full(kit, personOf(cleanAvatar({ ...avatar, muscle: 0, weight: 0 })), { rays: 2 });
    for (let row = 0; row < 4; row++) {
      const middle = figure.mid[row * 3 + 2], front = figure.P[row * figure.cols * 3 + 2];
      assert.ok(front - middle > 0.03, `${name}, row ${row}: the front is ${Math.round((front - middle) * 1000)} mm from the middle`);
    }
  }
});

test('avatar: the jacket, shirt and tie of a suit each have their own color', () => {
  const [suit] = wearOf(cleanAvatar({ top: 'suit', topColor: '#111111', underColor: '#222222', tieColor: '#333333' }), (color) => color);
  assert.deepEqual([suit.dye, suit.shirt, suit.tie], ['#111111', '#222222', '#333333']);
  const [plain] = wearOf(cleanAvatar({ top: 'suit', topColor: '#111111' }), (color) => color);
  assert.deepEqual([plain.dye, plain.shirt, plain.tie], ['#111111', '', ''], 'the others stay as they came');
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
