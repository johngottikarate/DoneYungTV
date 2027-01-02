// What gear is made of. gear-draw.js knows how each of these looks in the light.
const metal = (paint = 'second', rough = 0.1, more) => ({ kind: 'metal', paint, rough, ...more });
/** Blackened steel: dark and blotchy, worn bright where `extra` gives an edge. */
const black = (paint = 'main', more) => metal(paint, 0.38, { aged: 2, ...more });
const leather = (paint = '#1b1512', more) => ({ kind: 'leather', paint, rough: 0.55, ...more });
const light = (more) => ({ kind: 'light', paint: 'glow', ...more });
const glass = (paint = 'main', more) => ({ kind: 'glass', paint, dense: 0.35, ...more });
const dark = { kind: 'matte', paint: '#0c0d0e', rough: 0.9 };
/** Cloth: the outside is `paint`, piping and pattern have the second color, the lining the glow color. `calm`: without any shine, like
 *  the rest of
 *  the avatar. */
const cloth = (c, paint = 'main') => ({ kind: 'cloth', paint, fabric: c.fabric ?? 'wool', pattern: c.pattern ?? 'plain',
  ...(c.calm ? { calm: true } : {}) });
/** The material somebody chose. */
const finish = (c, paint = 'main', more) => ({
  chrome: metal(paint, 0.07, more), brushed: metal(paint, 0.2, { brushed: 1, ...more }), glass: glass(paint, more),
  painted: { kind: 'paint', paint, rough: 0.28, ...more }, matte: { kind: 'matte', paint, rough: 0.75, ...more },
})[c.finish ?? 'chrome'];

export { black, cloth, dark, finish, glass, leather, light, metal };
