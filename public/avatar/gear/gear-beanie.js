// A knitted hat with the edge folded up. It follows the skull, so it fits everybody, and the hair goes under it.
import { PI, abs, ball, block, count, hypot, loft, mix, moved, plus, sin, cos, soft, unit } from './gear-kit.js';
import { skullOf } from './gear-fit.js';
import { cloth } from './gear-matter.js';

const RIBS = 26;
const knitted = () => [1, 1, 1, 0];

export function beanie(G, c, body) {
  const S = skullOf(body);
  const put = moved(...plus(S.c, body.joints.head, -1));
  const main = cloth({ fabric: 'wool' }, 'main');
  const second = cloth({ fabric: 'wool' }, 'second');
  const around = RIBS * 4;
  /** Where the hat ends: above the brows, over the top of the ears, and low at the back. */
  const edge = (az) => mix(0.032, -0.032, soft(0.4, 2.3, abs(az))) + 0.014 * (1 - c.deep);
  const angle = (i) => i / around * 2 * PI - PI;
  const rib = (i) => cos(i / 4 * 2 * PI);
  /** up: 0 on the edge, 1 on top. */
  const spot = (i, up, off) => {
    const az = angle(i);
    const low = Math.asin(edge(az) / 0.108);
    const el = mix(low, PI / 2 - 0.0001, up);
    const d = [sin(az) * cos(el), sin(el), cos(az) * cos(el)];
    const r = S.far(d) + off;
    return [d[0] * r, d[1] * r, d[2] * r];
  };
  // ---- the hat: a little too tall, and it leans back ----
  const tall = 0.010 + 0.034 * c.slouch;
  const crown = count(13, (j, t) => count(around, (i) => {
    const up = mix(0.1, 1, t);
    const ribs = 0.0019 * rib(i) * soft(1, 0.75, up);
    const [x, y, z] = spot(i, up, 0.0125 + 0.004 * sin(up * PI) + ribs);
    const high = soft(0.35, 1, up);
    return [x, y + tall * high, z - tall * 0.7 * high];
  }));
  G.add(main, loft(crown), { map: put, crease: 181, extra: knitted });
  // ---- the fold ----
  const wide = 0.34;
  const fold = [[0.02, 0.006], [0.0, 0.011], [0.005, 0.0185], [0.05, 0.0215], [wide * 0.55, 0.0225], [wide * 0.9, 0.0215], [wide, 0.0175],
    [wide * 0.97, 0.011]];
  G.add(main, loft(fold.map(([up, off]) => count(around, (i) => spot(i, up, off + 0.0024 * rib(i)))), { ring: true }),
    { map: put, crease: 181, extra: knitted });
  // ---- a label in front, and something on top ----
  if (c.label) {
    const at = (x, y, z) => {
      const i = around / 2 + x / 0.1 / (2 * PI) * around;
      return put(spot(i, wide * 0.5 + y / 0.125, 0.0262 + z));
    };
    const flat = (z, k) => block(0.042 * k, 0.020 * k, 0.004, 4).map(([x, y]) => at(x, y, z));
    G.add(second, loft([flat(-0.004, 1), flat(0.0012, 1), flat(0.002, 0.94)]), { crease: 50, extra: knitted });
  }
  const top = spot(0, 1, 0.0125);
  if (c.top === 'pom') {
    const middle = [top[0], top[1] + tall + 0.018, top[2] - tall * 0.7];
    const fluffy = (p) => {
      const d = unit(p);
      return put(plus(middle, d, 0.030 + 0.0035 * sin(d[0] * 19 + 1) * sin(d[1] * 21) * sin(d[2] * 20 + 2)));
    };
    G.add(second, ball(0.03, 26, 16), { map: fluffy, crease: 181, extra: knitted });
  }
  const rim = count(37, (i, t) => {
    const p = spot(around / 2 + t * around / 2, 0.02, 0.004);
    return [p[1], hypot(p[0], p[2])];
  });
  const cover = { kind: 'shell', side: 0.1, top: 0.15, front: 0.1, rear: 0.1, low: -0.03, gap: 0, solid: true, rim };
  return { bone: 'head', weight: 0.2, cover };
}
