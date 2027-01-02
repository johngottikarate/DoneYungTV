// Which builder makes which suit.
import { armor } from './gear-armor.js';
import { astronaut } from './gear-moon.js';
import { hero } from './gear-suit.js';

const plated = (kind) => (G, c, body, held, others) => armor(G, c, body, held, others, kind);
const HEROES = ['comet', 'voltage', 'nightfall', 'inferno', 'feral', 'channel'];

export const SUIT = {
  ...Object.fromEntries(['paladin', 'samurai', 'dragon', 'trooper', 'reactor'].map((kind) => [kind, plated(kind)])),
  ...Object.fromEntries(HEROES.map((id) => [id, hero])),
  astronaut,
};
