// What somebody wears and holds. Only what gets another shape is built again: a color or a glow is just painted over.
import { GEAR, build, press, themeOf, colorsOf, choicesOf } from './gear/gear.js';
import { bareOf } from './gear/gear-suit.js';

const PAINT = ['match', 'main', 'second', 'glow', 'wild', 'drip', 'trim', 'under'];
  // these never change a shape (pack/paint-only.mjs checks that)
// the flames need to know what is in the hand, and a coat or a cape what is under it
// and a suit leaves out its own boots and gloves when there are others
const SUITS = new Set(GEAR.filter(({ slot }) => slot === 'suit').map(({ id }) => id));
const ORDER = (g) => ({ charge: 9, coat: 2, cape: 3 })[g.id] ?? (SUITS.has(g.id) ? 1 : 0);
const shapeOf = (id, c) => id + JSON.stringify(Object.entries(c).filter(([k]) => !PAINT.includes(k)).map(([k, v]) => k === 'power' ? v > 0 :
      v));

/** The points of a piece that stick out the most, to know how much room it needs. */
function cornersOf(parts) {
  const out = [];
  for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) {
    let most = -1e9, best = null;
    for (const { P } of parts) for (let i = 0; i < P.length; i += 9) {
      const d = P[i] * x + P[i + 1] * y + P[i + 2] * z; if (d > most) { most = d; best = [P[i], P[i + 1], P[i + 2]]; }
    }
    if (best) out.push(best);
  }
  return out;
}

/** How far it reaches past the thumb, without the liquid that isn't always there. */
const longOf = (parts) => {
  let most = 0; for (const p of parts) if (p.mat.kind !== 'wave' && p.mat.kind !== 'liquid') for (let i = 1; i < p.P.length;
      i += 3) most = Math.max(most, p.P[i]);
  return most;
};

/** Gives the gear for this body, from what is there and what is wished for. `built` says how many pieces had to be built. */
export function wear(old, wanted, body, paint) {
  const theme = themeOf((n) => getComputedStyle(document.documentElement).getPropertyValue(n)), list = [], left = new Set(old);
  let held = null, built = 0; const wishes = wanted.map((g) => typeof g === 'string' ? { id: g } : g);
  // boots go under the plates, and are as tight as the legs of a suit
  const suited = wishes.some((g) => g.parts?.includes('suitLegs')), bare = suited && bareOf(body);
  for (const g of wishes.sort((a, b) => ORDER(a) - ORDER(b))) { // the flames need to know what is in the hand
    try {
      const choices = choicesOf(g.id, g.choices ?? {}), tight = suited && g.id === 'boots'; if (g.parts) Object.assign(choices, {
          parts: g.parts, all: g.all }); const shape = shapeOf(g.id,
            choices) + (tight ? 'tight' : '') + (g.id === 'charge' ? held?.shape : ORDER(g) ?
        list.filter((q) => q.built.worn).map((q) => q.shape).join() : '');
      let it = old.find((q) => left.has(q) && q.shape === shape && q.body === body);
      if (it) {
        left.delete(it); it.built.choices = choices; it.color = colorsOf(it.built, theme);
        if (it.drips && 'drip' in choices) it.drips.d.amount = choices.drip;
      } else {
        const b = build(g.id, choices, tight ? bare : body, held?.built, list.map((q) => q.built));
          it = paint.gearing.load(b, theme); built++;
        Object.assign(it, { shape, body, long: longOf(b.parts), corners: b.slot === 'effect' || b.worn ? [] : cornersOf(b.parts),
          more: g.id === 'nocturne' ? 0.12 : g.id === 'wings' ? 0.06 : 0.02 }); // what moves sticks out more
      }
      list.push(it); if (it.built.slot === 'hand') held = it;
    } catch (e) { console.warn('gear', g.id, e); }
  }
  for (const it of left) paint.unload(it);
  return { list, held: !!held, long: held?.long ?? 0, built, changed: built > 0 || left.size > 0 };
}

/** Presses the hair down under what is on the head. */
export function flatten(hair, list, body) {
  const P = hair.P.slice(), X = hair.X.slice(), at = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...body.joints.head, 1]);
  for (const it of list) press(P, X, it.built, body, at);
  return [P, X];
}
