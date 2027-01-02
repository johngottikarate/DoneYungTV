// Your avatar, as the choices you made: one small object with a word, a number or a color for each thing. That's all that is saved and
// sent to friends, and every TV draws the person from it. personOf() turns it into what avatar/avatar.js draws, and cleanAvatar()
// leaves only what we know, so it's safe with one from another PC.
//
// A color is '' for how it came, '#rrggbb', or the id of one in colors.js.

import { HEADS, SLIDERS, shapesOf } from './avatar-face.js';
import { BOTTOMS, SHOES, TOPS, wearOf } from './avatar-wardrobe.js';
import { colorOf } from './colors.js';

const MALE = 'system/skins/young_';
/** A tone of skin: its picture for a man and for a woman, and the light it takes. */
const skin = (name, male, female, light, hers = light) => ({ name, male, female, light, hers });
const LIGHT = [
  `${MALE}caucasian_male/young_lightskinned_male_diffuse.png`,
  `${MALE}caucasian_female/young_lightskinned_female_diffuse.png`,
];
const GOLDEN = [`${MALE}asian_male/young_lightskinned_male_diffuse3.png`, `${MALE}asian_female/young_lightskinned_female_diffuse3.png`];
const DEEP = [`${MALE}african_male/young_darkskinned_male_diffuse.png`, `${MALE}african_female/young_darkskinned_female_diffuse.png`];
const TAN = Array(2).fill('skins01/skins/callharvey3d_midtoned_female/harvey_midtoned_female_diffuse.png');
const OLD = 'system/skins/old_caucasian_male/old_lightskinned_male_diffuse.png';
export const SKINS = {
  pale: skin('Pale', ...LIGHT, '#605860', '#625a5c'),
  light: skin('Light', ...LIGHT, '#665a5e', '#655a57'),
  rosy: skin('Rosy', ...LIGHT, '#6a5d5b'),
  golden: skin('Golden', ...GOLDEN, '#5f5451', '#5f5552'),
  tan: skin('Tan', ...TAN, '#6d6763'),
  deep: skin('Deep', ...DEEP, '#78757a', '#75757b'),
};
/** How it's made is in avatar/cuts.js and avatar/hair.js. */
export const HAIR = {
  none: 'None', buzz: 'Buzz cut', crew: 'Crew cut', hightight: 'High and tight', fade: 'Fade', crop: 'Crop', waves: 'Waves',
  swept: 'Swept', sidepart: 'Side part', slick: 'Slicked back', undercut: 'Undercut', quiff: 'Quiff', pompadour: 'Pompadour',
  fauxhawk: 'Fauxhawk', mohawk: 'Mohawk', liberty: 'Liberty spikes', spiky: 'Spiky', spikytop: 'Spiky on top', messy: 'Messy',
  flattop: 'Flat top', hightop: 'High top', fringe: 'Fringe', moptop: 'Mop top', curtains: 'Curtains', skater: 'Skater',
  curls: 'Curls', curlytop: 'Curly top', shortafro: 'Short afro', afro: 'Afro', twists: 'Twists', cornrows: 'Cornrows',
  locs: 'Short dreads', longlocs: 'Long dreads', mullet: 'Mullet', manbun: 'Top knot', viking: 'Viking braid', peak: 'Widow\'s peak',
  receding: 'Receding', balding: 'Bald on top', mane: 'Loose', lob: 'To the shoulders', straight: 'Long', wavy: 'Long waves',
  bigcurls: 'Long curls', bob: 'Bob', ponytail: 'Ponytail', highpony: 'High ponytail', bun: 'Bun',
};
export const BEARDS = {
  none: 'None', stubble: 'Stubble', short: 'Short', full: 'Full', long: 'Long', goatee: 'Goatee', mustache: 'Mustache', strap: 'Chin strap',
};
const numbered = (word, many) => Object.fromEntries(Array.from({ length: many }, (_, i) => [String(i + 1), `${word} ${i + 1}`]));
export const BROWS = numbered('Shape', 12);
/** How they're drawn is in avatar/mouth-draw.js. */
export const MOUTHS = {
  plain: 'Plain', straight: 'Straight', small: 'Small', wide: 'Wide', frown: 'Frown', smirk: 'Smirk, left', smirkright: 'Smirk, right',
  cat: 'Cat', full: 'Full lips', pout: 'Pout', grin: 'Grin', halfgrin: 'Half grin', laugh: 'Laugh', gritted: 'Gritted teeth', oh: 'Oh',
  gap: 'Gap tooth', missing: 'Missing tooth', goldtooth: 'Gold tooth', grill: 'Gold grill', braces: 'Braces', buck: 'Buck teeth',
  fangs: 'Fangs', vampire: 'Vampire', tongue: 'Tongue out',
};
export const LASHES = { 1: 'Short', 2: 'Full', 3: 'Long', 4: 'Dramatic' };
/** A suit comes in pieces, and every piece can be from another suit. They go over the clothes. */
export const SUIT_PARTS = { suitTop: 'Suit top', suitLegs: 'Suit legs', suitFeet: 'Suit boots', suitHands: 'Suit gloves' };
export const SLOTS = { hand: 'Hand', head: 'Head', face: 'Face', over: 'Jacket', legs: 'Legs', feet: 'Feet', hands: 'Gloves', back: 'Back',
  effect: 'Around you' };

// ---- what there is ----

const PICKS = {
  tone: SKINS, headShape: HEADS, hair: HAIR, beard: BEARDS, brows: BROWS, lashes: LASHES, mouth: MOUTHS,
  top: TOPS, bottom: BOTTOMS, shoes: SHOES,
};
/** From 0 to 1. */
const AMOUNTS = [
  'male', 'old', 'height', 'muscle', 'weight', 'european', 'african', 'asian', 'headMuch', 'beardLong', 'freckles', 'blushMuch',
  'lipMuch', 'lipGloss', 'lidMuch', 'linerMuch', 'smile',
];
/** From -1 to 1. */
const SIDES = ['shade', 'warm', 'neck', ...SLIDERS.map(([key]) => key)];
export const COLORED = [
  'iris', 'hairColor', 'beardColor', 'blush', 'lips', 'lids', 'liner', 'topColor', 'trimColor', 'underColor', 'tieColor', 'bottomColor',
  'shoesColor',
];
export const PLAIN = {
  ...Object.fromEntries([...AMOUNTS, ...SIDES].map((key) => [key, 0])),
  ...Object.fromEntries(COLORED.map((key) => [key, ''])),
  ...Object.fromEntries(Object.keys({ ...SUIT_PARTS, ...SLOTS }).map((key) => [key, ''])),
  male: 1, height: 0.55, muscle: 0.5, weight: 0.45, european: 1, beardLong: 0.5, lipGloss: 0.3, smile: 0.35, headMuch: 0.3,
  tone: 'light', headShape: 'oval', hair: 'swept', beard: 'none', brows: '12', lashes: '1', mouth: 'plain',
  top: 'tee', bottom: 'blue', shoes: 'brown',
  iris: '#5a3616', hairColor: '#33241a', blush: '#c0584a', lips: '#b55a58', lids: '#1a0f1e', liner: '#0a0606',
  greeting: 'wave',
  own: {}, // what you changed about your gear, as { nocturne: { glow: 'violet' } }
};

// ---- colors ----

const HEX = /^#[0-9a-f]{6}$/i;
export const isColor = (color) => color === '' || HEX.test(color) || Boolean(colorOf(color));
export const hexOf = (color) => (HEX.test(color) ? color : colorOf(color)?.from ?? '');

const round = (n) => Math.round(n * 100) / 100;
const within = (n, low, high, otherwise) => (Number.isFinite(n) ? round(Math.max(low, Math.min(n, high))) : otherwise);

// ---- cleaning ----

const NAME = /^[a-zA-Z]{1,16}$/;
/** Changes to gear: a few words, numbers and colors for each. What they mean is checked when it's built (choicesOf in gear.js). */
function cleanOwn(own) {
  const clean = {};
  for (const [id, choices] of Object.entries(own ?? {}).slice(0, 40)) {
    if (!NAME.test(id) || typeof choices !== 'object') continue;
    const good = Object.entries(choices ?? {}).slice(0, 16).filter(([key, value]) => NAME.test(key)
      && (typeof value === 'boolean' || Number.isFinite(value) || (typeof value === 'string' && value.length <= 20)));
    if (good.length) clean[id] = Object.fromEntries(good);
  }
  return clean;
}
/** Only what we know, and something normal for the rest. Null if there's no avatar. */
export function cleanAvatar(from) {
  if (!from || typeof from !== 'object') return null;
  const clean = { ...PLAIN, own: cleanOwn(from.own) };
  for (const key of AMOUNTS) clean[key] = within(from[key], 0, 1, PLAIN[key]);
  for (const key of SIDES) clean[key] = within(from[key], -1, 1, 0);
  for (const key of COLORED) if (typeof from[key] === 'string' && isColor(from[key])) clean[key] = from[key];
  for (const [key, all] of Object.entries(PICKS)) if (Object.hasOwn(all, from[key] ?? '')) clean[key] = from[key];
  const worn = Object.keys({ ...SUIT_PARTS, ...SLOTS });
  for (const key of [...worn, 'greeting']) if (from[key] === '' || NAME.test(from[key] ?? '')) clean[key] = from[key];
  return clean;
}
/** Without everything that is as it comes, to save and send less. */
export function packed(avatar) {
  return Object.fromEntries(Object.entries(avatar).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(PLAIN[key])));
}
export const isSame = (a, b) => JSON.stringify(packed(cleanAvatar(a))) === JSON.stringify(packed(cleanAvatar(b)));

// ---- the person ----

/** The light on the skin, darker or lighter and cooler or warmer. */
function toneOf({ tone, male, shade, warm }) {
  const { light, hers } = SKINS[tone];
  const much = shade < 0 ? 1 + shade * 0.5 : 1 + shade * 0.4;
  const rgb = [1, 3, 5].map((i) => parseInt((male < 0.5 ? hers : light).slice(i, i + 2), 16));
  const turned = [1 + warm * 0.1, 1, 1 - warm * 0.16].map((by, i) => Math.max(0, Math.min(255, Math.round(rgb[i] * much * by))));
  return `#${turned.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}
function rootsOf({ european, african, asian }) {
  const all = european + african + asian;
  if (!all) return { caucasian: 1 };
  return Object.fromEntries(Object.entries({ caucasian: european, african, asian })
    .filter(([, much]) => much).map(([root, much]) => [root, much / all]));
}
const paint = (color, amount, more) => ({ color: hexOf(color) || '#000000', amount, ...more });
function beardOf({ beard, beardLong, beardColor, hairColor }) {
  const color = hexOf(beardColor) || hexOf(hairColor);
  if (beard === 'none') return null;
  if (beard === 'stubble') return { stubble: 0.3 + beardLong * 0.7, color };
  return { style: beard, length: 0.5 + beardLong * 0.7, color };
}

/** The head and the face on it: made by avatar/egg.js and avatar/face-draw.js, straight from the sliders. */
const DRAWN = ['male', 'old', 'headShape', 'headMuch', 'brows', 'lashes', 'mouth', ...SLIDERS.map(([key]) => key)];
const drawnOf = (avatar) => Object.fromEntries(DRAWN.map((key) => [key, avatar[key]]));

/** What avatar.js draws for these choices. */
export function personOf(avatar) {
  const man = avatar.male >= 0.5;
  const { male, female } = SKINS[avatar.tone];
  const old = man && avatar.old > 0.5 && male === LIGHT[0];
  const beard = beardOf(avatar);
  return {
    male: avatar.male,
    old: avatar.old,
    height: 0.2 + avatar.height * 0.7,
    muscle: 0.15 + avatar.muscle * 0.8,
    weight: 0.2 + avatar.weight * 0.7,
    ideal: 0.6 - avatar.male * 0.1,
    roots: rootsOf(avatar),
    face: shapesOf(avatar),
    drawn: drawnOf(avatar),
    skin: old ? OLD : man ? male : female,
    tint: toneOf(avatar),
    freckles: avatar.freckles,
    iris: hexOf(avatar.iris),
    hair: avatar.hair === 'none' ? '' : avatar.hair,
    hairColor: hexOf(avatar.hairColor),
    ...(beard && { beard }),
    blush: paint(avatar.blush, avatar.blushMuch),
    lips: paint(avatar.lips, avatar.lipMuch, { gloss: avatar.lipGloss }),
    lids: paint(avatar.lids, avatar.lidMuch),
    liner: paint(avatar.liner, avatar.linerMuch),
    wear: wearOf(avatar, hexOf),
    pose: 'stand',
  };
}
const ownOf = (avatar, id) => Object.fromEntries(Object.entries(avatar.own[id] ?? {})
  .map(([key, value]) => [key, typeof value === 'string' && colorOf(value) ? hexOf(value) : value]));
/** The suits they wear, each once, with the pieces of it: `parts` is this one's, and `all` what any suit covers. */
function suitsOf(avatar) {
  const worn = Object.keys(SUIT_PARTS).filter((part) => avatar[part]);
  return [...new Set(worn.map((part) => avatar[part]))]
    .map((id) => ({ id, choices: ownOf(avatar, id), parts: worn.filter((part) => avatar[part] === id), all: worn }));
}
/** What they wear on top and hold, for gear() of avatar.js. */
export const gearOf = (avatar) => [
  ...suitsOf(avatar),
  ...Object.keys(SLOTS).filter((slot) => avatar[slot]).map((slot) => ({ id: avatar[slot], choices: ownOf(avatar, avatar[slot]) })),
];
