// Things an emote brings along: a glass bubble to sit on, and a phone. Made of the same glass and screens as the gear.
import { gather, ball, loft, count, block } from './gear/gear-kit.js';
import { glass } from './gear/gear-matter.js';

const built = (bone, parts, colors) => ({ id: 'prop', slot: 'prop', bone, at: [0, 0, 0], turn: [0, 0, 0], parts,
      choices: { match: false, power: 0.5, ...colors } });
const ROUND = 0.29; // how big the bubble is before somebody sits on it, in meters

function bubble() {
  const G = gather(); G.add(glass('main', { dense: 0.22, bend: 0.05, bubbles: 0 }), ball(1, 44, 26), { crease: 181 });
  return built(null, G.done(), { main: '#7fe8c0', second: '#ffffff', glow: '#9dffd0' });
}
function phone(hand) {
  const G = gather(), w = 0.071, h = 0.148, d = 0.008,
    flat = (z, k) => block(w * k, h * (1 - (1 - k) * 0.5), 0.011 * k, 4).map(([x, y]) => [x, y, z]);
  G.add({ kind: 'paint', paint: 'main', rough: 0.2 }, loft([flat(-d / 2, 0.97), flat(-d * 0.3, 1), flat(d * 0.3, 1), flat(d / 2, 0.97)]));
  const n = 6; G.add({ kind: 'screen', paint: 'glow', show: 'aurora'
      }, loft(count(n + 1, (j) => count(n + 1, (i) => [(i / n - 0.5) * w * 0.9, (j / n - 0.5) * h * 0.93, d / 2 + 0.0006])),
    { loop: false, uv: (i, j) => [i / n, j / n] }), { crease: 181 });
  return built(`wrist.${hand}`, G.done(), { main: '#15181b', second: '#ffffff', glow: '#58ffb0' });
}

export function props(gearing) {
  const have = {}, one = (id, make) => have[id] ??= gearing.load(make(), null);
  return {
    /** What this moment needs. `hue` is the color of the glass they stand on, if they do. */
    now(pose, body, hue) {
      const out = [];
      if (pose.seat > 0.01) {
        const it = one('seat', bubble), top = pose.move[1] + body.joints.root[1] - 0.085, low = body.low + 0.002,
          free = ROUND * 2 * pose.seat;
        // pressed flat, it gets wider
        const high = Math.max(Math.min(free, top - low), 0.01) / 2,
          wide = ROUND * pose.seat * Math.min(Math.sqrt(ROUND * pose.seat / high), 1.22);
        it.color = (c) => c[0] === '#' ? c : hue && c === 'main' ? hue : it.built.choices[c];
        it.place = new Float32Array([wide, 0, 0, 0, 0, high, 0, 0, 0, 0, wide, 0, body.joints.root[0], low + high, pose.seatAt - 0.03, 1]);
          out.push(it);
      }
      if (pose.phone) {
        // the back of it lies in the palm, its top where the fingers point (a hand piece: y past the thumb, z along the fingers)
        const s = pose.phone, it = one('phone' + s, () => phone(s)), a = s === 'R' ? 1 : -1;
        it.on = new Float32Array([0, a, 0, 0, 0, 0, 1, 0, a, 0, 0, 0, -0.012 * a, 0.002, 0.03, 1]); out.push(it);
      }
      return out;
    },
  };
}
