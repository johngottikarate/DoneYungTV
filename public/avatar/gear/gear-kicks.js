// Chunky sneakers: a thick sole that bulges, a round toe, fat laces and a soft collar. Built around the foot, so they fit anybody.
import { PI, abs, clamp, count, max, min, mix, plus, sin, cos, soft, tube, unit } from './gear-kit.js';
import { TURN, blendBones, limbOf, tailor } from './gear-cloth.js';
import { cloth } from './gear-matter.js';

const plain = (light = 1, seam = 1) => [light, 1, seam, 0];
const N = 17;

export function kicks(G, c, body) {
  const T = body.cloth;
  const C = tailor();
  const ground = body.low ?? 0;
  const main = cloth({ fabric: 'leather' }, 'main');
  const second = cloth({ fabric: 'leather' }, 'second');
  const sole = { kind: 'matte', paint: 'glow', rough: 0.45 };
  const thick = 0.022 + 0.016 * c.sole;
  for (const s of ['L', 'R']) {
    const f = T.feet[s];
    const ankle = body.joints[`foot.${s}`];
    const shin = limbOf(T.shins[s]);
    const long = f.hi[2] - f.lo[2];
    const foot = [f.foot, 1, 0, 0, 0, 0, 0, 0];
    const toe = [f.toe, 1, 0, 0, 0, 0, 0, 0];
    const bones = (e) => blendBones([[foot, 1 - soft(0.58, 0.72, e)], [toe, soft(0.58, 0.72, e)]]);
    const get = (z, i) => {
      const { slices } = f;
      const u = clamp((z - slices[0][0]) / (slices.at(-1)[0] - slices[0][0])) * (slices.length - 1);
      const j = min(Math.floor(u), slices.length - 2);
      return mix(slices[j][i], slices[j + 1][i], u - j);
    };
    /** Along the shoe: e is 0 at the heel and 1 at the toes. A bit longer than the foot, and round at both ends. */
    const FROM = -0.075;
    const TO = 1.09;
    const cut = (e) => {
      const z = f.lo[2] + long * e;
      const safe = clamp(z, f.lo[2] + 0.012, f.hi[2] - 0.03);
      const middle = (get(safe, 1) + get(safe, 2)) / 2;
      const half = max((get(safe, 2) - get(safe, 1)) / 2 + 0.011, 0.036);
      const end = e > 0.8 ? (e - 0.8) / (TO - 0.8) : e < 0.16 ? (0.16 - e) / (0.16 - FROM) : 0;
      return { z, middle, half, tip: max(1 - clamp(end) ** 2.4, 0) ** 0.5 };
    };
    const along = count(21, (i, t) => mix(TO, FROM, (1 - cos(t * PI)) / 2 * 0.5 + t * 0.5));
    const high = (e) => {
      const { z } = cut(e);
      const skin = min(get(clamp(z, f.lo[2] + 0.01, f.hi[2] - 0.01), 3), ankle[1] + 0.012) + 0.012;
      const toes = ground + thick + mix(0.050, 0.058, soft(1, 0.7, e));
      return mix(max(skin, toes), ankle[1] + 0.030, soft(0.50, 0.30, e));
    };

    // ---- the upper: arches from the toe back to the heel ----
    const base = ground + thick - 0.006;
    const arch = along.map((e) => {
      const { z, middle, half, tip } = cut(e);
      const top = (high(e) - base) * mix(0.25, 1, tip ** 0.8);
      return count(N, (i, t) => {
        const a = mix(-PI / 2, PI / 2, t);
        const x = Math.sign(sin(a)) * abs(sin(a)) ** 0.72 * half * tip;
        const p = [middle + x, base + cos(a) ** 0.66 * top, z];
        const d = unit([x / half, cos(a) * 0.9 + 0.05, 0]);
        return { p, b: bones(e), x: plain(mix(0.6, 1, soft(0, 0.5, cos(a)))), u: [t * 0.2, z], d };
      });
    });
    C.sheet(main, arch, { flip: true });
    /** A panel that lies on the upper: from one slice to another, and from one side to the other. */
    const panel = (mat, from, to, left, right, lift) => {
      const rows = arch.slice(from, to + 1).map((r, j, all) => r.slice(left, right + 1).map((q, i, line) => {
        const rim = !i || i === line.length - 1 || !j || j === all.length - 1;
        return { ...q, p: plus(q.p, q.d, rim ? -0.001 : lift), x: plain(rim ? 0.7 : 1) };
      }));
      C.sheet(mat, rows, { flip: true });
    };
    panel(second, 0, 5, 0, N - 1, 0.0035); // the toe cap
    panel(second, 16, 20, 0, N - 1, 0.0035); // around the heel
    for (const [left, right] of [[1, 5], [N - 6, N - 2]]) panel(second, 9, 13, left, right, 0.003);

    // ---- laces over the tongue ----
    const lace = { kind: 'matte', paint: 'glow', rough: 0.7 };
    for (const j of [6, 7, 8, 9, 10]) {
      const r = arch[j];
      const line = r.slice(5, N - 5).map((q, i, all) => plus(q.p, q.d, 0.0035 + 0.003 * sin(i / (all.length - 1) * PI)));
      C.solid(lace, tube(line, 0.0046, 6), r[N >> 1], { crease: 70 });
    }

    // ---- the collar ----
    const collar = count(20, (i) => {
      const a = i / 20 * TURN;
      const q = shin.at(a, 0.94, 0.013);
      return [q.p[0], ankle[1] + 0.034 - 0.010 * cos(a + PI) + 0.006 * cos(a), q.p[2]];
    });
    C.solid(second, tube(collar, 0.0135, 8, { ring: true }), { b: foot }, { crease: 180, extra: () => plain() });

    // ---- the sole: it bulges, and is thicker at the heel ----
    const edge = [...along.map((e, j) => [e, j, N - 1]), ...along.map((e, j) => [along[20 - j], 20 - j, 0])];
    const ring = (grow, y, light = 1) => {
      const points = edge.map(([e, j, i]) => {
        const { z, middle } = cut(e);
        const [x] = arch[j][i].p;
        const d = unit([(x - middle) / 0.045, 0, (e - 0.5) ** 3 * 9]);
        return { p: plus([x, y(e), z], d, grow), b: bones(e), x: plain(light) };
      });
      return [...points, points[0]];
    };
    const roll = (e) => ground + 0.012 * soft(0.85, 1.09, e);
    const wall = [[0.000, 1.25], [0.0065, 1.05], [0.0085, 0.75], [0.0085, 0.42], [0.0055, 0.16], [0.0005, 0.0], [-0.02, 0.0]];
    C.sheet(sole, wall.map(([grow, up]) => ring(grow, (e) => roll(e) + thick * up)), { closed: true });
    // a line around the sole
    const stripe = [[0.0084, 0.66], [0.0100, 0.64], [0.0100, 0.50], [0.0084, 0.48]];
    C.sheet(second, stripe.map(([grow, up]) => ring(grow, (e) => roll(e) + thick * up)), { closed: true });
  }
  const mine = new Set(Object.entries(T.bone).filter(([name]) => /^(lowerleg|foot|toe)/.test(name)).map(([, i]) => i));
  const top = body.joints['foot.L'][1] + 0.03;
  return { worn: true, parts: C.done(), hides: (x, y, z, bone) => mine.has(bone) && y < top, bone: null, ahead: 0.004 };
}
