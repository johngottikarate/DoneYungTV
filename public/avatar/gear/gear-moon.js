// A space suit: thick and smooth, with a pack full of air on the back.
import { PI, abs, count, mix, plus, soft } from './gear-kit.js';
import { TURN, tailor } from './gear-cloth.js';
import { light, metal } from './gear-matter.js';
import { bareOf, belt, ends, hidesUnder, mapOf, partsOf, sectioned, tight } from './gear-suit.js';
import { collarOf, edge, frameOf, onLimb, plate, shaftOf, strip, stud } from './gear-plates.js';

export function astronaut(G, c, body, held, others = []) {
  const on = partsOf(c);
  const bare = bareOf(body);
  const made = tailor();
  const C = sectioned(made, on);
  const worn = others.find((b) => b.id === 'boots');
  const shaft = worn ? shaftOf(worn.choices.length) : on.feet ? shaftOf(0.35) : 1;
  const puff = (p, q, map) => { // thick and smooth, and it goes into the boots and the gloves
    if (q.isArm) return 1.05 * soft(q.wrist + 0.01, q.wrist - 0.07, q.arm);
    const long = map.legs.L.long;
    if (q.isLeg) return mix(1.15, 0.28, soft(long * shaft - 0.05, long * shaft + 0.005, q.leg));
    return 1.1 * soft(0, 0.05, q.neck);
  };
  const m = on.top || on.legs
    ? tight(C, bare, { gap: 0.021, puff, pattern: 'plain', lines: c.lines, sign: 'none', trim: false, rounds: 45 }, on) : mapOf(bare);
  const F = frameOf(bare, m.S);
  const { S } = F;
  const [ring, hose, white, dark] = [metal('second', 0.3), { kind: 'matte', paint: 'second', rough: 0.6 },
    { kind: 'paint', paint: 'main', rough: 0.35 }, { kind: 'matte', paint: '#23272e', rough: 0.6 }];
  const collar = collarOf(bare, { gap: 0.02, low: -0.03, high: 0.022, lean: 0.9 }); // where the helmet goes on
  plate(C.on('top'), white, (u, v) => collar(u, 1 - v), { nu: 41, nv: 5, closed: true });
  edge(C, ring, collar, { nu: 37, closed: true, sides: 'low', r: 0.011 });
  if (on.belt) belt(C.on(on.top ? 'top' : 'legs'), m, white, ring, { gap: 0.022, wide: 0.02, sign: 'square' });
  for (const a of F.sides) {
    C.on('legs');
    edge(C, hose, onLimb(a.leg, [0, TURN], [F.legAt(0.5 + 0.46 * shaft), F.legAt(0.5 + 0.46 * shaft)], 0.024),
      { nu: 17, closed: true, sides: 'top', r: 0.006 });
    C.on('top');
    edge(C, ring, onLimb(a.arm, [0, TURN], [0.94, 0.94], 0.014), { nu: 15, closed: true, sides: 'top', r: 0.006 });
  }
  // the box on the chest and the pack on the back
  const box = (q, side, w, h, z, mat, y = 0, x = 0) => plate(C, mat, (u, v) => {
    const [a, b] = [(u - 0.5) * 2, (v - 0.5) * 2];
    return { p: plus(q.p, [x + a * w, y - b * h, side * z * ((1 - abs(a) ** 9) * (1 - abs(b) ** 9))]), d: [0, 0, side], b: q.b };
  }, { nu: 15, nv: 15, thick: 0.002 });
  const chest = S.at(0, S.flat - 2.6, 0.022);
  box(chest, 1, 0.072, 0.044, 0.034, white);
  box(chest, 1, 0.030, 0.018, 0.042, dark, 0.014, -0.028);
  for (const [i, paint] of ['#e5484d', '#f2c230', 'glow'].entries()) {
    stud(C, paint === 'glow' && c.power > 0 ? light({ core: 0.55, halo: 1 }) : { kind: 'paint', paint, rough: 0.3 },
      { p: plus(chest.p, [0.014 + i * 0.019, 0.016, 0.034]), d: [0, 0, 1],
      b: chest.b }, [[0.007, 0], [0.0065, 0.006], [0, 0.007]], { n: 12 });
  }
  const back = S.at(PI, S.flat - 1, 0.018);
  box(back, -1, 0.125, 0.19, 0.105, white, 0.0);
  box(back, -1, 0.085, 0.05, 0.116, dark, 0.085);
  for (const s of [-1, 1]) { // hoses from the pack to the box
    const path = count(13, (i, t) => {
      const a = s * mix(2.45, 0.34, t);
      return S.at(a, S.flat - 2.6 + 1.2 * Math.sin(t * PI), 0.05 - 0.012 * soft(0.75, 1, t));
    });
    strip(C, hose, (u, v) => ({ ...path[Math.round(v * 12)], d: [0, 0, 1] }), [0, 0], [0, 1], { r: 0.0085, out: 0, n: 13 });
  }
  const parts = made.done();
  const hidden = ends(G, parts, body, others, on, { boot: white, glove: white, high: 0.35 });
  return { worn: true, parts, bone: null, ahead: 0.006, hides: hidesUnder(m, on, hidden) };
}
