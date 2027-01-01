// The colors to pick from for an avatar: first a row of the ones people really have, then the ones of the menu. They're single colors
// here, so the ones that go from one color to another stay out.

import { COLORS } from './colors.js';

const named = (list) => list.trim().split(/,\s*/).map((one) => {
  const [, name, hex] = one.match(/^(.+) ([0-9a-f]{6})$/);
  return { id: `#${hex}`, name, from: `#${hex}`, to: `#${hex}` };
});
const REAL = {
  hair: named(`Black 08070a, Soft black 15100d, Dark brown 24150d, Brown 33241a, Chestnut 4a2a18, Auburn 6a3319, Copper 8c4420,
    Dark blond 8a6a42, Blond c9a26a, Gray a9a49c, White dedad2`),
  eyes: named(`Nearly black 24140c, Dark brown 3a2212, Brown 5a3616, Hazel 7a5a2a, Green 6a7f58, Gray green 5f8f86, Blue 7296a8,
    Deep blue 3f6a9a, Gray 7f8a92, Violet 7c5fa8, Amber b07a30`),
  lips: named(`Nude b57a66, Rose b55a58, Pink c9607a, Coral c8553f, Red a8202c, Brick 9c3a34, Wine 7a2038, Plum 5c1f44,
    Brown 6e3a34, Nearly black 2e0716, Violet 5a2a8a`),
  lids: named(`Black 1a0f1e, Smoke 3c3a40, Brown 5a3a28, Bronze b07a30, Gold d0a040, Rose b8606a, Plum 5a2450, Violet 6a3fb0,
    Blue 2f5fa8, Green 2f7a5a, Silver b8bcc4`),
  cloth: named(`Black 121015, Charcoal 2b2d33, Slate 39424f, Navy 1d2b4a, Forest 2c3a33, Burgundy 5a1f24, Rose 8e3f50,
    Brown 4a3020, Sand 8a7a60, Stone b9b5aa, White e9e6df`),
};
const KIND = {
  hairColor: 'hair', beardColor: 'hair', iris: 'eyes', lips: 'lips', blush: 'lips', lids: 'lids', liner: 'lids',
};
const MENU = COLORS.filter(({ from, to }) => from === to);

export const colorsFor = (part) => [...REAL[KIND[part] ?? 'cloth'], ...MENU];
export const nameOf = (part, id) => (id ? colorsFor(part).find((color) => color.id === id)?.name ?? 'Own color' : 'As it came');
