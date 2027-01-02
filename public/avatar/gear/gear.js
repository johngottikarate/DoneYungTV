// Gear and effects for the avatars: what there is, what you can choose, and the shapes. (our own code, no picture files)
//   GEAR                          every piece: id, name, slot, idea, choices with their defaults
//   build(id, choices, body)      its triangles in meters, the bone it hangs on and where
//   press(P, built, head)         hair under a helmet, pushed down or hidden
//   colorsOf(built, theme)        what each part's color is, with "match my theme" filled in
// A piece for the hand has its grip on 0,0,0: +y goes out past the thumb, +z is where the knuckles point.
import { PI, abs, atan2, gather, hypot, max, min, mix, plus, soft, sqrt } from './gear-kit.js';
import { byId, choicesOf } from './gear-list.js';
import { outside, skullOf } from './gear-fit.js';
import { HAND } from './gear-hand.js';
import { HEAD } from './gear-head.js';
import { BACK, FACE } from './gear-worn.js';
import { boots, gloves } from './gear-boots.js';
import { EFFECT } from './gear-air.js';
import { cape } from './gear-cape.js';
import { coat } from './gear-coat.js';
import { skirt } from './gear-skirt.js';
import { SUIT } from './gear-suits.js';
import { baggy } from './gear-baggy.js';
import { beanie } from './gear-beanie.js';
import { jacket } from './gear-jacket.js';
import { kicks } from './gear-kicks.js';

const OVER = { jacket, coat, cape }, LEGS = { baggy, skirt }, FEET = { kicks, boots }, HANDS = { gloves };

export { GEAR, GOTHIC, defaultsOf, choicesOf, surprise, themeOf, colorsOf } from './gear-list.js';
/**
 * Everything a piece is: triangles in meters by material, the bone they hang on, and what else there is to know. `held` is what's in the
 * hand, for the glow.
 */
function build(id, given, body, held = null, others = []) {
  const g = byId.get(id), c = { ...choicesOf(id, given), ...(given?.parts && { parts: given.parts, all: given.all }) }, G = gather(),
    more = Object.fromEntries(Object.entries({
            hand: HAND, head: { beanie, ...HEAD }, face: FACE, back: BACK, effect: EFFECT, over: OVER, legs: LEGS, feet: FEET, hands: HANDS,
            suit: SUIT
        }[g.slot][id](G, c, body, held, others) ?? {}).filter(([, v]) => v !== undefined)), parts = more.parts ?? G.done();
  return { id, slot: g.slot, choices: c, bone: g.slot === 'hand' ? 'wrist.R' : null, at: [0, 0, 0], turn: [0, 0, 0], ...more, parts,
      triangles: parts.reduce((s, p) => s + p.I.length / 3, 0) };
}
/**
 * Presses hair down under what's on the head, or hides it. P and X are the hair's own lists (they get changed), head is the bone's 16
 * numbers.
 */
function press(P, X, built, body, head) {
  const v = built.cover; if (!v) return false; const S = skullOf(body), J = body.joints.head, n = P.length / 3;
    const shell = v.kind === 'shell' && ((d) => { const a = atan2(d[0], d[2]), z = d[2] > 0 ? v.front : v.rear;
        return 1 / ((abs(d[0]) / v.side) ** 2.25 + (max(d[1], 0) / v.top) ** 2.25 + (abs(d[2]) / z) ** 2.25) ** (1 / 2.25); });
  for (let i = 0; i < n; i++) { const o = i * 3, w = [P[o] - head[12], P[o + 1] - head[13], P[o + 2] - head[14]],
      p = [0, 4, 8].map((k) => w[0] * head[k] + w[1] * head[k + 1] + w[2] * head[k + 2]).map((q, k) => q + J[k] - S.c[k]),
      l = hypot(...p) || 1e-6, d = p.map((q) => q / l), skin = S.far(d), high = l - skin; let limit = 9, hide = false;
    if (v.kind === 'bubble') { // pressed in by the glass: from the middle of the head, it's this far to the inside of it
      const off = plus(S.c, v.c, -1), on = d.reduce((sum, q, k) => sum + q * off[k], 0);
      limit = max(sqrt(max(on * on + v.r * v.r - hypot(...off) ** 2, 0)) - on - skin, 0.002);
      hide = p[1] + off[1] < v.low;
    }
    else if (v.kind === 'tuck') { if (w[1] + J[1] < v.top && w[2] < -0.005 + 0.25 * max(0, abs(w[0]) - 0.1)) hide = true; }
    else if (v.kind === 'hood') { if (w[1] + J[1] < v.low) hide = true; else limit = v.room * (p[1] > -0.05 ? 0.8 : 0.55); }
    else if (v.kind === 'shell') { const az = abs(atan2(d[0], d[2])); const [y0, R] = v.rim[Math.round(az / PI * 36)], drop = y0 - p[1];
        if (v.solid || p[1] < v.low + 0.004) { if (v.solid && drop < 0.002) X[i * 4 + 3] = 0; const q = hypot(p[0], p[2]);
          if (q > R && drop < 0.13) { const g = mix(R, q, soft(0, 0.13, drop)) / q,
            t = outside(body, [p[0] * g + S.c[0], p[1] + S.c[1], p[2] * g + S.c[2]]).map((a, k) => a - J[k]);
            for (let k = 0; k < 3; k++) P[o + k] = head[k] * t[0] + head[4 + k] * t[1] + head[8 + k] * t[2] + head[12 + k]; } continue;
        } else { limit = max(shell(d) * 0.955 - skin, 0.0015); if (az < v.gap + 0.12 && p[1] < v.brow) hide = true;
          if (p[1] < 0 && az < 1.9 && l > skin + 0.02) hide = true; } }
    else if (v.kind === 'band') { const up = p[1] - v.y - v.tilt * d[2], off = max(abs(up) - 0.010, 0);
        limit = 0.0035 + (up > 0 ? 7 * off * off + off * 0.25 : 22 * off * off); }
    else if (v.kind === 'phones') limit = min(0.008 + 30 * max(abs(p[2] - v.z) - 0.016, 0) ** 2 + (p[1] < v.y + 0.02 ? 9 : 0),
        hypot(p[1] - v.y, p[2] - v.z) < 0.05 ? 0.004 : 9);
    else if (v.kind === 'strap') limit = 0.003 + 60 * max(abs(p[1] - v.y) - 0.004, 0) ** 2;
    if (hide) { X[i * 4 + 3] = 0; continue; }
      if (high > 0 && limit < 9) { const h = high * limit / (high ** 3 + limit ** 3) ** (1 / 3), q = (skin + h) / l,
        t = p.map((a) => a * q).map((a, k) => a + S.c[k] - J[k]);
        for (let k = 0; k < 3; k++) P[o + k] = head[k] * t[0] + head[4 + k] * t[1] + head[8 + k] * t[2] + head[12 + k]; } }
  return true;
}

export { build, press };
