// Suits that lie close to the whole body: superhero outfits, and what somebody wears under armor. A suit is the skin itself, a bit further
// out and smoothed. The shader draws the colors, the lines and the sign, so their edges stay sharp: every point only knows how far it is
// from each of them, in meters.
import { clamp, count, hypot, max, min, mix, plus, soft, unit } from './gear-kit.js';
import { TURN, placed, tailor, trunkOf } from './gear-cloth.js';
import { boots, gloves } from './gear-boots.js';
import { cape } from './gear-cape.js';
import { metal } from './gear-matter.js';
import { collarOf, edge, openingOf, plate } from './gear-plates.js';
import { bonesBetween, finer, refine } from '../fine.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const FAR = 0.3;

// ---- the skin, smoothed ----

const kept = new WeakMap();
/** The bare body as one mesh without seams, and smoother than skin is: more `rounds` is rounder. */
function smoothSkin(skin, rounds) {
  if (!kept.has(skin)) kept.set(skin, new Map());
  const mine = kept.get(skin);
  if (mine.has(rounds)) return mine.get(rounds);
  const at = new Map();
  const to = new Uint32Array(skin.P.length / 3);
  const from = [];
  for (let i = 0; i < to.length; i++) {
    const key = [0, 1, 2].map((k) => Math.round(skin.P[i * 3 + k] * 2e4)).join();
    if (!at.has(key)) { at.set(key, from.length); from.push(i); }
    to[i] = at.get(key);
  }
  const pick = (X, n) => X.constructor.from({ length: from.length * n }, (_, j) => X[from[Math.floor(j / n)] * n + j % n]);
  const I = [];
  for (let t = 0; t < skin.I.length; t += 3) {
    const [a, b, c] = [to[skin.I[t]], to[skin.I[t + 1]], to[skin.I[t + 2]]];
    if (a !== b && b !== c && a !== c) I.push(a, b, c);
  }
  const mesh = { P: pick(skin.P, 3), N: pick(skin.N, 3), J: pick(skin.J, 8), W: pick(skin.W, 8), I: Uint32Array.from(I) };
  relax(mesh, rounds);
  mine.set(rounds, mesh);
  return mesh;
}
/** Small bumps go, the size stays: every round goes in a bit and out again. */
function relax({ P, I }, rounds) {
  const n = P.length / 3;
  const sum = new Float32Array(n * 3);
  const near = new Uint16Array(n);
  for (let round = 0; round < rounds * 2; round++) {
    sum.fill(0);
    near.fill(0);
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
      const [a, b] = [I[t + e], I[t + (e + 1) % 3]];
      near[a]++;
      near[b]++;
      for (let k = 0; k < 3; k++) { sum[a * 3 + k] += P[b * 3 + k]; sum[b * 3 + k] += P[a * 3 + k]; }
    }
    const much = round % 2 ? -0.52 : 0.5;
    for (let i = 0; i < n; i++) if (near[i]) for (let k = 0; k < 3; k++) P[i * 3 + k] += (sum[i * 3 + k] / near[i] - P[i * 3 + k]) * much;
  }
}
/** Which way it faces, the same at every point. */
function facingOf(P, I) {
  const N = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    const u = [0, 1, 2].map((k) => P[b + k] - P[a + k]);
    const v = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const o of [a, b, c]) for (let k = 0; k < 3; k++) N[o + k] += n[k];
  }
  for (let i = 0; i < N.length; i += 3) {
    const l = hypot(N[i], N[i + 1], N[i + 2]) || 1;
    for (let k = 0; k < 3; k++) N[i + k] /= l;
  }
  return N;
}

// ---- where a point is ----

/** Tells for every place how far it is along an arm or a leg, and on which part of the body it is. */
function mapOf(body) {
  const { joints: J, cloth: T } = body;
  const part = new Map(Object.entries(T.bone).map(([name, id]) => [id,
    /^(wrist|finger|metacarpal)/.test(name) ? 'hand' : /^(upperarm|lowerarm)/.test(name) ? 'arm'
      : /^(foot|toe)/.test(name) ? 'foot' : /^(upperleg|lowerleg)/.test(name) ? 'leg' : 'trunk']));
  const limb = (names) => Object.fromEntries(['L', 'R'].map((s) => {
    const [a, b, c] = names.map((n) => J[`${n}.${s}`]);
    return [s, { a, b, c, up: unit(plus(b, a, -1)), down: unit(plus(c, b, -1)), long: hypot(...plus(c, b, -1)) }];
  }));
  const arms = limb(['upperarm01', 'lowerarm01', 'wrist']);
  const legs = limb(['upperleg01', 'lowerleg01', 'foot']);
  /** Meters past the elbow or the knee: below 0 above it. */
  const past = (l, p) => { const v = plus(p, l.b, -1), d = dot(v, l.down); return d > 0 ? d : min(dot(v, l.up), 0); };
  const S = trunkOf(body, 'close');
  const { top } = openingOf(body);
  return {
    S, arms, legs, waist: S.yOf(S.waist), chest: J['upperarm01.L'][1] - 0.075, crotch: J['upperleg01.L'][1] - 0.075,
    partOf: (bone) => part.get(bone),
    place(p, where) {
      const s = p[0] > 0 ? 'L' : 'R';
      const isArm = where === 'arm' || where === 'hand';
      const isLeg = where === 'leg' || where === 'foot';
      return {
        side: p[0] > 0 ? 1 : -1, where, isArm, isLeg,
        arm: isArm ? past(arms[s], p) : -FAR,
        leg: isLeg || p[1] < J['upperleg01.L'][1] ? past(legs[s], p) : -FAR * 2,
        wrist: isArm ? arms[s].long : 0,
        neck: isArm || isLeg ? FAR : top + 0.014 - p[1],
      };
    },
  };
}

// ---- the colors ----

/** What has the second color, for every pattern: more than 0 is inside. `q` is from place(), and `m` from mapOf(). */
const PATTERNS = {
  trunks: (p, q, m) => (q.isArm ? -FAR : min(m.waist - 0.005 - p[1], p[1] - m.crotch - Math.abs(p[0]) * 0.55 + 0.012)),
  shoulders: (p, q, m) => (q.isArm ? 0.09 - max(q.arm, -0.09) * 0.5 : p[1] - m.chest - 0.05 + 0.062 - min(Math.abs(p[0]), 0.1) * 0.55),
  sides(p, q, m) {
    if (q.isArm) return -FAR;
    if (q.isLeg) return Math.abs(p[0]) - Math.abs(m.legs.L.a[0]) - 0.028;
    return Math.abs(p[0]) - 0.082 - 0.9 * max(0, p[1] - m.waist) ** 1.4 - 0.25 * max(0, m.waist - p[1]);
  },
  half: (p) => p[0],
  bolt(p, q, m) { // a zigzag from the shoulder to the hip
    const y = p[1] - m.waist;
    const zig = 0.035 * (Math.abs(((y * 7) % 2 + 2) % 2 - 1) * 2 - 1);
    return q.isArm ? -FAR : (p[0] - y * 0.35 + zig + 0.02) * 0.9;
  },
  plain: () => -FAR,
};
/** The third color: lines that run along the body. */
const LINES = {
  sides(p, q, m) {
    if (q.isArm) { const l = m.arms[p[0] > 0 ? 'L' : 'R']; return p[1] > l.b[1] - 9 ? 0.007 - Math.abs(p[2] - l.b[2]) : -FAR; }
    return q.isLeg || p[1] < m.waist + 0.2 ? 0.009 - Math.abs(p[2] - m.legs.L.b[2] - 0.01) : -FAR;
  },
  rings(p, q) {
    if (q.isArm) return 0.017 - Math.abs(q.arm + 0.115);
    return q.leg > -FAR ? 0.02 - Math.abs(q.leg + 0.145) : -FAR;
  },
  none: () => -FAR,
};
const SIGNS = ['none', 'star', 'bolt', 'tv', 'flame', 'moon', 'claws', 'atom', 'crown'];

/**
 * The suit itself. `look`: { gap, pattern, lines, sign, big, hands (bare hands), feet, second: more places with the second color }.
 * `on` is from partsOf(): which pieces to make. X is [open, sign x, sign y, how far from where it ends], and U how far inside the second
 * and the third color.
 */
function tight(C, body, look, on) {
  const skin = smoothSkin(body.cloth.skin, look.rounds ?? 9);
  const m = mapOf(body);
  const kind = (i) => {
    let b = 0;
    for (let k = 1; k < 8; k++) if (skin.W[i * 8 + k] > skin.W[i * 8 + b]) b = k;
    return m.partOf(skin.J[i * 8 + b]);
  };
  const first = Array.from({ length: skin.P.length / 3 }, (_, i) => kind(i));
  const N0 = facingOf(skin.P, skin.I);
  const turned = N0.reduce((s, v, i) => s + v * skin.N[i], 0) < 0;
  if (turned) N0.forEach((v, i) => { N0[i] = -v; });
  // hands and feet have gloves and boots, and the rest of the neck stays bare
  const keep = [];
  for (let t = 0; t < skin.I.length; t += 3) {
    const three = [skin.I[t], skin.I[t + 1], skin.I[t + 2]];
    if (three.every((i) => first[i] === 'hand' || first[i] === 'foot')) continue;
    if (three.every((i) => cutOf([skin.P[i * 3], skin.P[i * 3 + 1]], first[i], m, on) < -0.02)) continue;
    keep.push(...three);
  }
  const fine = refine(skin.P, N0, keep, (p) => (Math.abs(p[0]) < 0.2 && p[1] > m.crotch ? 0.013 : 0.017));
  const { P, N } = finer(fine, skin.P, N0);
  const [J, W] = bonesBetween(fine, skin.J, skin.W);
  const n = P.length / 3;
  const where = first.slice();
  for (let i = 0; i < fine.between.length; i += 2) {
    const [a, b] = [where[fine.between[i]], where[fine.between[i + 1]]];
    where.push(a === 'trunk' ? b : a);
  }
  const out = { P: [], N: [], U: [], X: [], J: [], W: [], D: new Uint8Array(n * 8), E: new Float32Array(n * 8), I: fine.I };
  const second = PATTERNS[look.pattern] ?? PATTERNS.plain;
  const line = LINES[look.lines] ?? LINES.none;
  for (let i = 0; i < n; i++) {
    const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    const normal = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]];
    const q = m.place(p, where[i]);
    const gap = look.gap * (typeof look.puff === 'function' ? look.puff(p, q, m) : 1);
    out.P.push(...plus(p, normal, gap + 0.0035 * soft(0.03, 0, q.neck)));
    out.N.push(...normal);
    const more = max(look.cuffs ? q.arm - look.cuffs : -FAR, look.socks ? q.leg - look.socks : -FAR);
    out.U.push(max(second(p, q, m), more), line(p, q, m));
    const onChest = normal[2] > -0.1 && !q.isArm && !q.isLeg;
    const size = 0.062 * (look.big ?? 1);
    const cut = cutOf(p, where[i], m, on);
    out.X.push(0.96, onChest ? p[0] / size : 5 * Math.sign(p[0] || 1), onChest ? (p[1] - m.chest - 0.008) / size : 5,
      min(cut, q.neck, look.short ? -(q.arm + look.short) : q.isArm ? q.wrist + 0.012 - q.arm : FAR));
    const best = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [W[i * 8 + k], J[i * 8 + k]]).sort((a, b) => b[0] - a[0]).slice(0, 4);
    const all = best.reduce((s, [w]) => s + w, 0) || 1;
    for (const [w, j] of best) { out.J.push(j); out.W.push(w / all); }
  }
  C.ready({ kind: 'suit', paint: look.paint ?? 'main', sign: max(0, SIGNS.indexOf(look.sign)), badge: look.badge ?? 0,
    cloth: look.cloth ?? 0,
    trim: look.trim ? 1 : 0, rough: 0.5, bare: look.bare ?? null }, out);
  return m;
}

// ---- in pieces ----

/** Which pieces of a suit somebody wears, and how far the top and the legs go where there's no other piece to meet them. */
function partsOf(c) {
  const parts = c.parts ?? ['suitTop', 'suitLegs', 'suitFeet', 'suitHands'];
  const all = c.all ?? parts;
  const has = (part) => parts.includes(part);
  const whole = has('suitTop') && has('suitLegs');
  return {
    top: has('suitTop'), legs: has('suitLegs'), feet: has('suitFeet'), hands: has('suitHands'), whole,
    low: all.includes('suitLegs') ? 0 : -0.15, // under the trousers
    high: all.includes('suitTop') ? 0 : 0.035, // under the shirt
    belt: has('suitTop') || (has('suitLegs') && !all.includes('suitTop')), shoes: !all.includes('suitFeet'), bare: all.includes('suitLegs'),
  };
}
/** How far inside the pieces that are worn a place is, in meters. */
function cutOf(p, where, m, on) {
  if (on.whole) return FAR;
  const isArm = where === 'arm' || where === 'hand';
  if (on.top) return isArm ? FAR : p[1] - m.waist - on.low;
  return on.legs && !isArm ? m.waist + on.high - p[1] : -FAR;
}
/** A tailor who only makes the pieces that are worn: C.on('top') says what comes next. */
function sectioned(C, on) {
  let now = 'top';
  return {
    ...C,
    on(part) { now = part; return this; },
    sheet(...all) { if (on[now]) C.sheet(...all); },
    solid(...all) { if (on[now]) C.solid(...all); },
  };
}
/** What nobody sees anymore under a suit: the clothes it takes the place of, and the skin except for what stays bare. */
function hidesUnder(m, on, more = []) {
  const others = more.filter(Boolean);
  return (x, y, z, bone, name, piece) => {
    if (others.some((hides) => hides(x, y, z, bone, name, piece))) return true;
    if (name === 'cloth') return (on.top && piece === 'top') || (on.legs && piece === 'legs') || (on.feet && piece === 'shoes');
    const where = m.partOf(bone);
    if (where === 'hand' || where === 'foot') return false;
    if (cutOf([x, y, z], where, m, on) < 0.014) return false;
    const q = m.place([x, y, z], where);
    return q.neck > 0.008 && (!q.isArm || q.arm < q.wrist - 0.01);
  };
}
/** The same pieces in other colors or of other stuff. */
const remade = (parts, to) => parts.map((p) => ({ ...p, mat: to(p.mat) ?? p.mat }));
/** The body without its clothes, so boots and capes get as close as they should. */
const bareOf = (body) => ({ ...body, cloth: { ...body.cloth, legs: body.cloth.thin, trunk: body.cloth.figure } });

/** The neck ends in a collar. It covers where the skin of the body stops, under the head. */
function neckband(C, body, m, mat, trim) {
  const at = collarOf(body, { gap: 0.009, low: -0.024, high: 0.014, lean: 0.8 });
  const turned = (u, v) => at(u, 1 - v);
  plate(C, mat, turned, { nu: 41, nv: 5, closed: true, thick: 0.003 });
  edge(C, trim, turned, { nu: 37, closed: true, sides: 'top low', r: 0.0026 });
}
/** A belt around the waist, with a buckle. */
function belt(C, m, mat, buckle, { wide = 0.018, gap = 0.006, sign = 'round', pouches = 0 } = {}) {
  const y = m.waist - 0.016;
  const ring = (h, out) => count(49, (i, t) => {
    const a = t * TURN;
    return { ...m.S.at(a, m.S.rowOf(y + h), gap + out), x: [1, 1, 0, 2] };
  });
  C.sheet(mat, [ring(wide, 0), ring(wide * 0.9, 0.005), ring(-wide * 0.9, 0.005), ring(-wide, 0)], { closed: true });
  const q = m.S.at(0, m.S.rowOf(y), gap + 0.005);
  const disc = (r, tall) => {
    const n = sign === 'round' ? 22 : 4;
    const rows = [[r, 0], [r, tall * 0.6], [r * 0.86, tall], [0, tall]];
    const turn = sign === 'round' ? 0 : TURN / 8;
    const p = rows.flatMap(([s, z]) => count(n, (i) => [Math.cos(i / n * TURN + turn) * s, Math.sin(i / n * TURN + turn) * s, z]));
    const f = [];
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) {
      const [a, b] = [j * n + i, j * n + (i + 1) % n];
      f.push([a, b, b + n], [a, b + n, a + n]);
    }
    return { p, f, u: p.map(() => [0, 0]), closed: false };
  };
  C.solid(buckle, disc(wide * 1.5, 0.008), q, { map: placed(q.p, [0, 0, 1]), crease: 30 });
  for (let i = 0; i < pouches; i++) {
    const a = mix(0.62, 2.5, i / max(pouches - 1, 1));
    for (const s of [-1, 1]) {
      const e = m.S.at(s * a, m.S.rowOf(y), gap + 0.004);
      const d = unit(plus(m.S.at(s * a, m.S.rowOf(y), 0.05).p, e.p, -1));
      const box = { p: [], f: [], u: [], closed: false };
      const [w, h, z] = [0.017, 0.022, 0.016];
      for (const [k, deep] of [[1, 0], [1, 0.8], [0.8, 1]]) for (const [x, v] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
        box.p.push([x * w * k, v * h * k - 0.004, deep * z]);
        box.u.push([0, 0]);
      }
      for (let j = 0; j < 2; j++) for (let c = 0; c < 4; c++) {
        const [f, g] = [j * 4 + c, j * 4 + (c + 1) % 4];
        box.f.push([f, g, g + 4], [f, g + 4, f + 4]);
      }
      box.f.push([8, 9, 10], [8, 10, 11]);
      C.solid(mat, box, e, { map: placed(e.p, d), crease: 30 });
    }
  }
}

// ---- superheroes ----

function hero(G, c, body, held, others = []) {
  const on = partsOf(c);
  const bare = bareOf(body);
  const made = tailor();
  const C = sectioned(made, on);
  const m = on.top || on.legs ? tight(C, bare, {
    gap: 0.0035, pattern: c.pattern, lines: c.lines, sign: c.sign, big: c.big, badge: { none: 0, disc: 1, shield: 2, diamond: 3 }[c.badge],
    trim: c.piping, cloth: { smooth: 0, hex: 1, scales: 2 }[c.cloth],
  }, on) : mapOf(bare);
  const rubber = (paint) => ({ kind: 'matte', paint, rough: 0.5 });
  neckband(C.on('top'), bare, m, rubber('second'), rubber(c.piping ? 'glow' : 'second'));
  if (c.belt !== 'none' && on.belt) {
    belt(C.on(on.top ? 'top' : 'legs'), m, rubber('glow'), metal('second', 0.25), { sign: c.belt === 'pouches' ? 'square' : 'round',
      pouches: c.belt === 'pouches' ? 4 : 0 });
  }
  const parts = made.done();
  const hidden = ends(G, parts, body, others, on, { boot: rubber('second'), glove: rubber('second'), high: c.boots, long: 1,
    fingers: c.gloves === 'open' ? 'short' : 'full' });
  const caped = c.cape && on.top
    ? cape(G, { hood: 'bare', length: 0.8, wide: 0.45, trim: 'none', fabric: 'satin' }, on.bare ? bare : body, held, others) : null;
  const caping = (mat) => (mat.kind === 'cloth' ? { ...mat, paint: 'second', calm: true } : metal('glow', 0.25));
  if (caped) parts.push(...remade(caped.parts, caping).map((p) => ({ ...p, loose: true })));
  return { worn: true, parts, net: caped?.net, bone: null, ahead: 0.006, hides: hidesUnder(m, on, hidden) };
}
/** Boots and gloves, unless there are others. Gives what they hide. */
function ends(G, parts, body, others, on, { boot, glove, high = 0.15, long = 0.4, fingers = 'full' }) {
  const isFree = (slot) => !others.some((b) => b.slot === slot);
  const fit = on.bare ? bareOf(body) : body;
  const add = (made, mat) => {
    parts.push(...remade(made.parts, (old) => (old.kind === 'cloth' || old.kind === 'metal' ? mat : null)));
    return made.hides;
  };
  return [
    on.feet && isFree('feet') && add(boots(G, { length: high, buckles: 0, fabric: 'leather' }, fit), boot),
    on.hands && isFree('hands') && add(gloves(G, { kind: 'leather', fingers, length: long }, fit), glove),
  ];
}

export { FAR, bareOf, belt, ends, hero, hidesUnder, mapOf, neckband, partsOf, remade, sectioned, tight };
