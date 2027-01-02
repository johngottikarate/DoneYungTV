// The head: a smooth egg with a slim chin, a small nose and simple ears. The eyes, brows and mouth are drawn on it (face-draw.js).
// It sits where the head of the real body was, in meters. Every point also knows where it is on the face: U is [down, across], with
// the eyes at EYES, the mouth at MOUTH and the chin at CHIN. The numbers are those of the old skin picture, as beards use them too.

export const EYES = 0.835;
export const MOUTH = 0.934;
export const CHIN = 0.985;
export const MIDDLE = 0.5168;
const TALL = 0.216; // from the chin to the top
const AROUND = 0.114; // how far across the face one radian is
const COLUMNS = 96;
const ROWS = 96;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(v, b));
const soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const bell = (v, middle, wide) => Math.exp(-(((v - middle) / wide) ** 2));

/** A smooth line through points [at, value] that never goes past them. */
function line(points) {
  const slope = points.map((p, i) => {
    if (!i || i === points.length - 1) return 0;
    const a = (p[1] - points[i - 1][1]) / (p[0] - points[i - 1][0]);
    const b = (points[i + 1][1] - p[1]) / (points[i + 1][0] - p[0]);
    return a * b > 0 ? 2 * a * b / (a + b) : 0;
  });
  return (x) => {
    const i = clamp(points.findIndex((p) => p[0] >= x) - 1, 0, points.length - 2);
    const [a, b] = [points[i], points[i + 1]];
    const h = b[0] - a[0];
    const t = clamp((x - a[0]) / h);
    return a[1] * (1 + 2 * t) * (1 - t) ** 2 + slope[i] * h * t * (1 - t) ** 2
      + b[1] * t * t * (3 - 2 * t) + slope[i + 1] * h * t * t * (t - 1);
  };
}
// from the chin (0) to the top (1): half as wide, how far ahead, and how far back, all as part of how tall it is
const WIDE = line([[0, 0.088], [0.035, 0.15], [0.09, 0.208], [0.18, 0.262], [0.3, 0.303], [0.42, 0.33], [0.52, 0.346], [0.6, 0.35],
  [0.69, 0.341], [0.77, 0.318], [0.84, 0.28], [0.92, 0.203], [0.97, 0.122], [0.99, 0.07], [1, 0.02]]);
const AHEAD = line([[0, 0.27], [0.035, 0.33], [0.09, 0.352], [0.18, 0.352], [0.3, 0.354], [0.42, 0.358], [0.53, 0.37], [0.61, 0.374],
  [0.69, 0.363], [0.77, 0.334], [0.84, 0.288], [0.92, 0.205], [0.97, 0.124], [0.99, 0.072], [1, 0.02]]);
const BEHIND = line([[0, -0.1], [0.05, -0.05], [0.13, 0.06], [0.25, 0.212], [0.35, 0.318], [0.45, 0.39], [0.54, 0.424], [0.61, 0.43],
  [0.69, 0.417], [0.77, 0.386], [0.84, 0.338],
  [0.92, 0.24], [0.97, 0.145], [0.99, 0.083], [1, 0.02]]);

const RING = 28;
/** An ear from its middle to the rim, and behind it back to the head: how far out, how high, and how much it stands off the head. */
const EAR = [[0, -0.0052, 1], [0.25, -0.005, 1], [0.45, -0.004, 1], [0.6, -0.002, 1], [0.72, 0, 1], [0.82, 0.0011, 1],
  [0.91, 0.001, 1], [0.97, 0.0001, 1], [1, -0.0014, 1], [1, -0.003, 0.9], [0.97, -0.0045, 0.7], [0.91, -0.005, 0.4], [0.82, -0.005, 0]];

/** The head shapes you can pick, as changes to the sliders. */
const SHAPES = {
  none: {}, oval: { headWide: -0.2, chinWide: -0.15 }, round: { headWide: 0.5, cheeks: 0.7, headTall: -0.35, chinWide: 0.3 },
  square: { jaw: 1, chinWide: 0.7 }, rectangular: { headTall: 0.5, jaw: 0.6, headWide: -0.15 },
  diamond: { cheekBones: 0.9, chinWide: -0.4, jaw: -0.3 }, triangular: { jaw: 1.1, forehead: -0.5, cheeks: 0.4 },
  invertedtriangular: { jaw: -0.7, chinWide: -0.6, forehead: 0.5 },
};

/** How wide and how long the nose is, for these sliders. */
const thickOf = ({ noseWide = 0, male = 1 }) => (1 + 0.35 * noseWide) * (0.88 + 0.12 * male);
const longOf = ({ noseLong = 0 }) => 1 + 0.25 * noseLong;
/** Where the nostrils are drawn, so they stay under the nose: [across from the middle, down, how wide, how high]. */
export function nostrilsOf(drawn) {
  const { nostrils = 0, noseTip = 0, noseTipUp = 0 } = drawn;
  const thick = thickOf(drawn) * (1 + 0.15 * noseTip);
  const big = 1 + 0.4 * nostrils;
  return [0.0078 * thick * (1 + 0.12 * nostrils), EYES + (0.0685 - 0.005 * noseTipUp) * longOf(drawn), 0.0032 * thick * big, 0.0022 * big];
}

/** `drawn` has the sliders of the face (personOf in avatar-choices.js), `eye` is how high the eyes are, `back` the middle of the head. */
export function egg(drawn, { eye, back, neck }) {
  const shape = SHAPES[drawn.headShape] ?? {};
  const of = (key) => (drawn[key] ?? 0) + (shape[key] ?? 0) * (drawn.headMuch ?? 0) * 1.4;
  const tall = TALL * (1 + 0.1 * of('headTall'));
  const below = tall * 0.47 * (1 + 0.1 * of('chinTall'));
  const above = tall * 0.53 * (1 + 0.1 * of('forehead'));
  const man = drawn.male ?? 1;
  const size = TALL * (1 + 0.1 * of('headWide'));
  const wideAt = (t) => WIDE(t) * size * (1 + 0.16 * (of('jaw') + man - 1) * bell(t, 0.13, 0.13)
    + 0.3 * (of('chinWide') + (man - 1) * 0.7) * bell(t, 0, 0.09) + 0.07 * of('cheeks') * bell(t, 0.27, 0.12)
    + 0.06 * of('cheekBones') * bell(t, 0.42, 0.08) + 0.08 * of('headFull') * bell(t, 0.25, 0.3));
  const aheadAt = (t) => AHEAD(t) * TALL + 0.009 * of('chinOut') * bell(t, 0.04, 0.09);

  /** How much further ahead the nose makes it. */
  const thick = thickOf(drawn);
  const long = longOf(drawn);
  function nose(x, v) {
    const n = (v - EYES) / long;
    if (n < -0.04 || n > 0.1) return 0;
    const out = (1 + 0.45 * of('noseOut') + 0.2 * of('noseFull')) * (0.84 + 0.16 * man);
    // a soft bridge from between the brows, that gets wider to a round tip and two wings
    const down = soft(-0.02, 0.054, n);
    const wide = thick * mix(0.0115 * (1 + 0.3 * of('noseTop')), 0.0175 * (1 + 0.3 * of('noseTip')), down * down)
      * (1 + 0.2 * of('noseMiddle') * bell(n, 0.02, 0.014));
    const end = 0.06 - 0.005 * of('noseTipUp');
    const under = 1 - soft(end, end + 0.018, n);
    const bridge = Math.exp(-((Math.abs(x) / wide) ** 2)) * under * soft(-0.036, -0.01, n)
      * (0.0026 + 0.0135 * down ** 1.4 + 0.004 * of('noseHump') * bell(n, 0.016, 0.014));
    const wings = 0.0042 * (1 + 0.6 * of('nostrils')) * bell(Math.abs(x), 0.0195 * thick, 0.0085) * bell(n, 0.06, 0.0105);
    return (bridge + wings) * out;
  }

  /** The rest stays smooth: only a little more cheek, and a chin. */
  const form = (x, v) => 0.0016 * (1 + of('cheeks') + of('cheekBones')) * bell(Math.abs(x), 0.066, 0.034) * bell(v, 0.884, 0.026)
    + 0.0026 * bell(x, 0, 0.032) * bell(v, 0.972, 0.016) - 0.0012 * bell(x, 0, 0.03) * bell(v, 0.955, 0.01);

  const P = [];
  const U = [];
  const I = [];
  const put = (place, face) => { P.push(...place); U.push(...face); };
  for (let j = 0; j <= ROWS; j++) {
    const t = (1 - Math.cos(Math.PI * j / ROWS)) * 0.25 + 0.5 * j / ROWS;
    const y = t < 0.47 ? eye - below * (1 - t / 0.47) : eye + above * (t - 0.47) / 0.53;
    const ahead = aheadAt(t);
    const behind = BEHIND(t) * TALL;
    const v = EYES + (CHIN - EYES) * (eye - y) / below;
    const closed = j === 0 || j === ROWS ? 0 : 1; // both ends come together in a point
    for (let i = 0; i <= COLUMNS; i++) {
      const a = (i / COLUMNS - 0.5) * 2 * Math.PI;
      const turn = a - 0.45 * Math.sin(a); // closer together in front
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      const x = turn * AROUND * Math.min(1, wideAt(t) / wideAt(0.25)); // the chin comes together in a point
      const r = 1 / (Math.abs(s) ** 2.15 + Math.abs(c) ** 2.15) ** (1 / 2.15);
      const bump = nose(x, v) + form(x, v) - 0.0025 * Math.max(0, of('chinCleft')) * bell(x, 0, 0.006) * bell(v, 0.968, 0.012);
      put([s * r * wideAt(t) * closed, y, back + (ahead - behind) / 2 + c * r * (ahead + behind) / 2 * closed + bump], [v, MIDDLE + x]);
      if (i && j) {
        const n = P.length / 3 - 1;
        const w = COLUMNS + 1;
        I.push(n - w - 1, n - w, n, n - w - 1, n, n - 1);
      }
    }
  }
  const around = P.length / 3;

  // ears: they come out of the cheek without an edge, and stand off the head at the back, with a soft rim
  const big = (1 + 0.3 * of('earSize')) * (0.94 + 0.06 * man);
  const ear = { y: eye - 0.021, z: back - 0.03, tall: 0.0265 * big, wide: 0.02 * big };
  const sideAt = (y, z) => { // the side of the head there
    const t = y < eye ? 0.47 * (1 - (eye - y) / below) : 0.47 + 0.53 * (y - eye) / above;
    const [front, rear] = [aheadAt(t), BEHIND(t) * TALL];
    const far = Math.min(1, Math.abs(z - back - (front - rear) / 2) / ((front + rear) / 2));
    return wideAt(t) * (1 - far ** 2.15) ** (1 / 2.15);
  };
  const lift = 0.0085 + 0.007 * of('earOut');
  for (const side of [1, -1]) {
    const first = P.length / 3;
    EAR.forEach(([far, high, off], j) => {
      for (let i = 0; i < RING; i++) {
        const a = i / RING * 2 * Math.PI;
        const point = Math.sin(a) > 0 ? 1 + 0.7 * Math.max(0, of('earPoint')) * Math.sin(a) ** 6 : 1;
        const up = Math.sin(a) * far * point;
        const lobe = up < 0 ? 1 - (0.26 - 0.2 * of('earLobe')) * up * up : 1;
        const along = Math.cos(a) * far * lobe; // ahead
        const y = ear.y + up * ear.tall;
        const z = ear.z + along * ear.wide - up * ear.wide * 0.22; // it leans back
        const rear = soft(0.95, -0.55, along);
        const flat = mix(sideAt(y, z), sideAt(y, ear.z + ear.wide * 0.5), rear * 0.75);
        const out = mix(sideAt(y, z) - 0.004, flat - 0.0016 * (1 - rear) + rear * (lift * (1 - 0.45 * up * up) + high * big), off);
        put([side * out, y, z], [0.6, MIDDLE + side * 0.17]);
        if (!j) continue;
        const [k, l] = [first + (j - 1) * RING, (i + 1) % RING];
        const four = [k + i, k + l, k + RING + l, k + RING + i];
        const [q0, q1, q2, q3] = side < 0 ? four.reverse() : four;
        I.push(q0, q1, q2, q0, q2, q3);
      }
    });
  }
  // the neck: a plain tube, up into the head
  const neckFrom = P.length / 3;
  const AROUND_NECK = 28;
  for (let j = 0; j < 9; j++) for (let i = 0; i < AROUND_NECK; i++) {
    const [x, y, deep] = [0, 1, 2].map((k) => mix(neck.low[k], neck.high[k], j / 8));
    const a = i / AROUND_NECK * 2 * Math.PI;
    const wide = neck.round * (0.93 + 0.05 * (1 - j / 8) ** 3) * (Math.cos(a) < 0 ? 1 - 0.1 * Math.cos(a) ** 2 : 1);
    put([x + Math.sin(a) * wide, y, deep + Math.cos(a) * wide], [0.6, MIDDLE + 0.19]);
    if (!j) continue;
    const [k, l] = [neckFrom + (j - 1) * AROUND_NECK, (i + 1) % AROUND_NECK];
    I.push(k + i, k + l, k + AROUND_NECK + l, k + i, k + AROUND_NECK + l, k + AROUND_NECK + i);
  }
  const mesh = { P: Float32Array.from(P), U: Float32Array.from(U), I: Uint32Array.from(I) };
  mesh.N = normals(mesh, around);

  // where things are, for glasses and hats
  const z = (x, v) => { // the skin in front at a place on the face
    let best = 9;
    let is = 0;
    for (let i = 0; i < around; i++) {
      const d = (U[i * 2 + 1] - MIDDLE - x) ** 2 + (U[i * 2] - v) ** 2;
      if (d < best) { best = d; is = i; }
    }
    return P.slice(is * 3, is * 3 + 3);
  };
  const eyes = [1, -1].map((side) => z(side * 0.052, EYES)).map(([x, , deep]) => [x, eye, deep - 0.014]);
  return { ...mesh, earsFrom: around, neckFrom, ear, eyes, chin: eye - below, top: eye + above, lo: [-wideAt(0.6), eye,
    back - BEHIND(0.6) * TALL],
    hi: [wideAt(0.6), eye + above, back + aheadAt(0.6)] };
}

/** Normals, the same on both sides of the seam at the back, and straight up and down at the ends. */
function normals({ P, I }, around) {
  const N = new Float32Array(P.length);
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3];
    const u = [0, 1, 2].map((k) => P[b + k] - P[a + k]);
    const w = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const o of [a, b, c]) for (let k = 0; k < 3; k++) N[o + k] += n[k];
  }
  const wide = COLUMNS + 1;
  for (let j = 0; j * wide < around; j++) for (let k = 0; k < 3; k++) {
    const [a, b] = [j * wide * 3 + k, (j * wide + COLUMNS) * 3 + k];
    N[a] = N[b] = N[a] + N[b];
  }
  for (let i = 0; i < wide; i++) { N.set([0, -1, 0], i * 3); N.set([0, 1, 0], (around - wide + i) * 3); }
  for (let i = 0; i < N.length; i += 3) {
    const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
    for (let k = 0; k < 3; k++) N[i + k] /= l;
  }
  return N;
}

/** Where the neck is: a tube in meters from `low` to `high`. `chin` is how high the chin is. */
export function neckOf(kit, rest, chin) {
  const axis = kit.joint(rest, 'neck02');
  const from = chin * 10 - 0.55;
  const ring = [];
  for (const i of kit.skin) {
    const [x, y, z] = [rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]];
    if (Math.abs(y - from) < 0.12 && Math.hypot(x, z - axis[2]) < 1) ring.push([x, z]);
  }
  const deep = ring.length ? ring.reduce((sum, p) => sum + p[1], 0) / ring.length : axis[2];
  const round = ring.length ? ring.reduce((sum, p) => sum + Math.hypot(p[0], p[1] - deep), 0) / ring.length : 0.5;
  return { round: clamp(round, 0.42, 0.62) * 0.1, low: [0, from * 0.1 - 0.03, deep * 0.1 - 0.008], high: [0, chin + 0.045,
    deep * 0.1 + 0.004] };
}

/** The body's own neck goes in the tube, and its head goes away: `gone` says which points those are. `worn` is the same body with its
 *  neck just around the tube, for the clothes. */
export function neckInto(kit, rest, neck, chin) {
  const gone = new Uint8Array(kit.points);
  const worn = Float32Array.from(rest);
  const from = neck.low[1] * 10;
  for (let i = 0; i < rest.length / 3; i++) {
    const o = i * 3;
    if (rest[o + 1] > chin * 10 + 0.3) gone[i] = 1;
    if (rest[o + 1] < from || Math.abs(rest[o]) > 1.5) continue;
    const t = clamp((rest[o + 1] * 0.1 - neck.low[1]) / (neck.high[1] - neck.low[1]));
    const deep = mix(neck.low[2], neck.high[2], t) * 10;
    const away = [rest[o], rest[o + 2] - deep];
    const far = Math.hypot(...away);
    if (t > 0.22 && (far < neck.round * 16 || (away[1] > 0 && Math.abs(rest[o]) < 1))) gone[i] = 1; // also its own chin
    const close = far < neck.round * 16 && t > 0 ? mix(far, neck.round * 10.4, soft(0, 0.3, t)) : far;
    worn[o] = away[0] / (far || 1) * close;
    worn[o + 2] = deep + away[1] / (far || 1) * close;
    const most = mix(far, neck.round * 8, soft(from, from + 0.3, rest[o + 1]));
    if (far <= most) continue;
    rest[o] = away[0] / far * most;
    rest[o + 2] = deep + away[1] / far * most;
  }
  return { gone, worn };
}
