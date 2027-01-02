// Which builder makes which suit.
import { armor } from './gear-armor.js';
import { astronaut } from './gear-moon.js';
import { hero } from './gear-suit.js';

const plated = (kind) => (G, c, body, held, others) => armor(G, c, body, held, others, kind);
const HEROES = ['comet', 'voltage', 'nightfall', 'inferno', 'feral', 'channel'];

/** Baggies lie over a suit, as they do over anything else. */
const under = (build) => (G, c, body, held, others = []) => ({
  ...build(G, c, body, held, others), lies: others.some(({ id }) => id === 'baggy') ? 4 : undefined,
});

const BUILD = {
  ...Object.fromEntries(['paladin', 'samurai', 'dragon', 'trooper', 'reactor'].map((kind) => [kind, plated(kind)])),
  ...Object.fromEntries(HEROES.map((id) => [id, hero])),
  astronaut,
};
export const SUIT = Object.fromEntries(Object.entries(BUILD).map(([id, build]) => [id, under(build)]));
