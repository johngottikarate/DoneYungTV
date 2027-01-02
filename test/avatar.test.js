import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { PLAIN, SLOTS, SUIT_PARTS, cleanAvatar, gearOf, hexOf, isColor, isSame, packed, personOf } from '../public/avatar-choices.js';
import { colorsFor } from '../public/avatar-colors.js';
import { createAvatarPanel } from '../public/avatar-panel.js';
import { cameAs, tabsFor } from '../public/avatar-rows.js';
import { STARTS } from '../public/avatar-starts.js';
import { BOTTOMS, SHOES, TOPS, wearOf } from '../public/avatar-wardrobe.js';
import { GEAR } from '../public/avatar/gear/gear.js';
import { MAX_PROFILE, cleanProfile } from '../public/profiles.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { codeOf, dropSaved, fromCode, MOST_SAVED, saved, saveThis, surprise } = await import('../public/avatar-saved.js');
const files = new URL('../public/avatar/files/', import.meta.url);

test('avatar: whatever comes from another PC becomes somebody who can be drawn', () => {
  for (const bad of [null, 5, 'x', [], {}, { height: 'x', hair: '__proto__', tone: 9, own: 5 }, { own: { nocturne: 'x' } }]) {
    const avatar = cleanAvatar(bad);
    if (!avatar) continue;
    assert.ok(personOf(avatar).wear.length >= 3, 'always dressed');
    assert.doesNotThrow(() => gearOf(avatar));
  }
  const wild = cleanAvatar({ height: 99, weight: -99, hair: 'gone', hand: '<b>', greeting: 'x'.repeat(99) });
  assert.ok(wild.height <= 1 && wild.weight >= -1);
  assert.equal(wild.hair, PLAIN.hair);
  assert.equal(wild.hand, '');
});

test('avatar: everybody you can start from is whole, and small enough to send', () => {
  for (const { name, avatar } of STARTS) {
    const whole = cleanAvatar(avatar);
    assert.ok(isSame(whole, cleanAvatar(JSON.parse(JSON.stringify(packed(whole))))), name);
    assert.ok(JSON.stringify(packed(whole)).length < 1500, name);
  }
  const told = cleanProfile({ at: 1, avatar: STARTS[0].avatar });
  assert.ok(isSame(cleanAvatar(told.avatar), cleanAvatar(STARTS[0].avatar)));
  assert.ok(JSON.stringify(told).length < MAX_PROFILE);
});

test('avatar: a code gives the same one back, and anything else gives nothing', () => {
  for (const { avatar } of STARTS) assert.ok(isSame(fromCode(`look: ${codeOf(cleanAvatar(avatar))} !`), cleanAvatar(avatar)));
  for (const bad of ['', 'hello', 'avatar:', 'avatar:!!!!', 'avatar:AAAAAAAA']) assert.equal(fromCode(bad), null, bad);
});

test('avatar: the ones you keep', () => {
  while (saved().length) dropSaved(0);
  const [one, two] = STARTS.map(({ avatar }) => cleanAvatar(avatar));
  assert.equal(saveThis(one), true);
  assert.equal(saveThis(one), false, 'only once');
  assert.equal(saveThis(two), true);
  dropSaved(0);
  assert.ok(isSame(saved()[0], two));
  for (let i = 0; i < 20; i++) saveThis(cleanAvatar({ ...one, height: i / 20 }));
  assert.equal(saved().length, MOST_SAVED);
});

test('avatar: Surprise me always gives somebody complete', () => {
  for (let i = 0; i < 200; i++) {
    const avatar = surprise();
    assert.ok(isSame(avatar, cleanAvatar(packed(avatar))));
    assert.ok(personOf(avatar).wear.length >= 3);
  }
});

test('avatar: every piece of clothes has its files', () => {
  const shapes = new Set();
  for (const top of Object.keys(TOPS)) for (const bottom of Object.keys(BOTTOMS)) for (const shoes of Object.keys(SHOES)) {
    for (const { file, texture, normal } of wearOf({ ...PLAIN, top, bottom, shoes }, hexOf)) {
      shapes.add(`wear-${file.split('/').at(-1).replace('.mhclo', '')}.bin`.toLowerCase());
      for (const path of [texture, normal].filter(Boolean)) {
        shapes.add(path.split('/').slice(-2).join('-').replace(/\.\w+$/, '.webp').toLowerCase());
      }
    }
  }
  for (const name of shapes) assert.ok(existsSync(new URL(name, files)), name);
});

test('avatar: every row of every tab works, with every piece of gear', () => {
  let now = cleanAvatar({});
  const me = { get: () => now, wear: (more) => { now = cleanAvatar({ ...now, ...more }); }, play() {}, playing: () => '' };
  const tabs = tabsFor(me, { emotes: () => [{ id: 'wave', name: 'Wave', long: 3 }], start: () => [] });
  const every = (rows) => {
    for (const row of rows) {
      row.value?.();
      if (row.set) {
        const before = row.get();
        row.set(row.max);
        assert.ok(row.get() <= row.max && row.get() >= row.min, row.label);
        row.set(before);
      }
      if (row.part) assert.ok(colorsFor(row.part).every(({ id }) => isColor(id)), row.label);
      if (row.list) assert.ok(row.list().length, row.label);
    }
  };
  for (const tab of tabs) for (const part of Object.keys(tab.parts ?? { only: 1 })) every(tab.rows(part));
  for (const { id, slot, choices } of GEAR) {
    const isSuit = slot === 'suit';
    assert.ok(isSuit || slot in SLOTS, `${id} goes somewhere`);
    me.wear({ ...Object.fromEntries((isSuit ? Object.keys(SUIT_PARTS) : [slot]).map((key) => [key, id])), own: {} });
    for (const style of choices.find(({ key }) => key === 'style')?.options ?? [{}]) {
      me.wear({ own: style.id ? { [id]: { style: style.id } } : {} });
      assert.deepEqual(Object.keys(cameAs(now, id)).sort(), choices.map(({ key }) => key).sort());
      const parts = isSuit ? ['suit', 'top', 'legs', 'feet', 'hands'] : [slot];
      for (const tab of tabs) for (const part of parts) if (part in (tab.parts ?? {})) every(tab.rows(part));
    }
  }
  assert.equal(typeof createAvatarPanel, 'function');
});

test('avatar: what you wear is under Clothes, and everything can be found somewhere', () => {
  let now = cleanAvatar({});
  const me = { get: () => now, wear: (more) => { now = cleanAvatar({ ...now, ...more }); }, play() {}, playing: () => '' };
  const tabs = tabsFor(me, { emotes: () => [], start: () => [] });
  const first = (tab, part) => tabs.find(({ id }) => id === tab).rows(part)[0];
  const onNow = (row) => row.list().filter(({ on }) => on).map(({ id }) => id);
  for (const { id, slot } of GEAR) {
    const places = ['clothes', 'gear'].filter((tab) => slot in tabs.find((one) => one.id === tab).parts);
    assert.ok(places.length, `${id} can be found`);
    for (const tab of places) {
      first(tab, slot).pick(id);
      const pieces = slot === 'suit' ? Object.keys(SUIT_PARTS) : [slot]; // the whole suit at once
      for (const piece of pieces) assert.equal(now[piece], id);
      assert.deepEqual(onNow(first(tab, slot)), [id]);
    }
  }
  // and one piece of a suit over other clothes
  tabs.find(({ id }) => id === 'clothes').rows('top').find(({ label }) => label === SUIT_PARTS.suitTop).pick('comet');
  assert.deepEqual([now.suitTop, now.suitLegs === 'comet'], ['comet', false]);
  // back to plain clothes: the big trousers and the shoes come off
  first('clothes', 'legs').pick('gray');
  first('clothes', 'feet').pick('black');
  assert.deepEqual([now.legs, now.bottom, now.feet, now.shoes], ['', 'gray', '', 'black']);
  assert.deepEqual([onNow(first('clothes', 'legs')), onNow(first('clothes', 'feet'))], [['gray'], ['black']]);
  // overalls have legs of their own, and something else can go over them
  me.wear({ top: 'overalls' });
  assert.deepEqual(onNow(first('clothes', 'legs')), ['']);
  first('clothes', 'legs').pick('baggy');
  assert.equal(now.legs, 'baggy');
  first('clothes', 'legs').pick('');
  assert.equal(now.legs, '');
});

test('avatar: nothing in the page asks another site for anything', () => {
  for (const name of ['avatar/avatar.js', 'avatar/gl.js', 'avatar/crew.js', 'avatar/worker.js', 'avatar-stage.js', 'menu-avatar.js']) {
    assert.doesNotMatch(readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8'), /https?:\/\//, name);
  }
});
