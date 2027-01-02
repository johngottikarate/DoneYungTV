// Keeps what you wear under what you wear over it. Every piece is cut by itself, so a shirt can be a bit wider than the jacket on top.
// This feels from every point of the lower cloth straight outward: when the upper one is not there but behind it, the point goes in
// until it's just under. What's around it goes along a bit, so the cloth stays smooth and in one piece.

// In meters: how far it ends up under the other, how far it looks, two kinds of boxes, and how far around a step is noticed.
const GAP = 0.009, DEEP = 0.03, CELL = 0.03, FINE = 0.006, AROUND = 0.06;
const key = (x, y, z) => (x + 200) * 160801 + (y + 200) * 401 + z + 200;

/** The triangles of the upper cloth, in boxes so they are found quickly. lists: [{ P, I }] */
export function feel(lists) {
  const boxes = new Map(), T = [];
  for (const { P, I } of lists) for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, n = T.length;
    const e = [0, 1, 2].map((k) => P[b + k] - P[a + k]), f = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
    const m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], long = Math.hypot(...m);
    if (long < 1e-10) continue;
    T.push([P[a], P[a + 1], P[a + 2], ...e, ...f, m[0] / long, m[1] / long, m[2] / long]);
    const [lo, hi] = [Math.min, Math.max].map((g) => [0, 1, 2].map((k) => Math.floor(g(P[a + k], P[b + k], P[c + k]) / CELL)));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      const q = key(x, y, z), l = boxes.get(q); if (l) l.push(n); else boxes.set(q, [n]);
    }
  }
  /** How far from (x, y, z) along (u, v, w) the lowest upper cloth is, between -DEEP and GAP, or null. */
  return (x, y, z, u, v, w) => {
    let best = null, was = null;
    for (let s = -DEEP; s <= GAP + 0.001; s += CELL / 3) {
      const q = key(Math.floor((x + u * s) / CELL), Math.floor((y + v * s) / CELL), Math.floor((z + w * s) / CELL));
      if (q === was) continue; was = q;
      for (const n of boxes.get(q) ?? []) {
        const t = T[n], face = t[9] * u + t[10] * v + t[11] * w;
        if (face < 0.25) continue; // the outside of it, and not its lining
        const far = ((t[0] - x) * t[9] + (t[1] - y) * t[10] + (t[2] - z) * t[11]) / face;
        if (far < -DEEP || far > GAP || (best !== null && far >= best)) continue;
        if (face < Math.min(0.75, 0.25 - far * 25)) continue; // the rim of a sleeve, seen from the hand, isn't on top of it
        const px = x + u * far - t[0], py = y + v * far - t[1], pz = z + w * far - t[2];
        const ee = t[3] * t[3] + t[4] * t[4] + t[5] * t[5], ff = t[6] * t[6] + t[7] * t[7] + t[8] * t[8],
          ef = t[3] * t[6] + t[4] * t[7] + t[5] * t[8], pe = px * t[3] + py * t[4] + pz * t[5], pf = px * t[6] + py * t[7] + pz * t[8];
        const d = ee * ff - ef * ef, g = (ff * pe - ef * pf) / d, h = (ee * pf - ef * pe) / d;
        if (g >= -0.02 && h >= -0.02 && g + h <= 1.02) best = far;
      }
    }
    return best;
  };
}

/**
 * New places for a lower piece, or null when nothing has to move. parts: [{ P, N, I, felt }], all that belongs to it. Only parts with
 * `felt` are felt from. The rest goes along with what's next to it: the lining, the seams and the buttons. near(...) comes from feel().
 */
export function tucked(parts, near) {
  const steps = new Map(); // the biggest step in every little box: [x, y, z, and the step]
  for (const { P, N, I, felt } of parts) {
    if (!felt) continue;
    for (const i of new Set(I)) {
      const o = i * 3, far = near(P[o], P[o + 1], P[o + 2], N[o], N[o + 1], N[o + 2]);
      if (far === null) continue;
      const step = GAP - far, q = key(...[0, 1, 2].map((k) => Math.floor(P[o + k] / FINE)));
      if (!(steps.get(q)?.[6] >= step)) {
        steps.set(q, [P[o], P[o + 1], P[o + 2], -N[o] * step, -N[o + 1] * step, -N[o + 2] * step, step]);
      }
    }
  }
  if (!steps.size) return null;
  const boxes = new Map();
  for (const s of steps.values()) {
    const [x, y, z] = [0, 1, 2].map((k) => Math.floor(s[k] / AROUND));
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
      const q = key(x + a, y + b, z + c), l = boxes.get(q); if (l) l.push(s); else boxes.set(q, [s]);
    }
  }
  return parts.map(({ P }) => {
    const out = Float32Array.from(P);
    for (let o = 0; o < P.length; o += 3) {
      const l = boxes.get(key(Math.floor(P[o] / AROUND), Math.floor(P[o + 1] / AROUND), Math.floor(P[o + 2] / AROUND))); if (!l) continue;
      let most = 0, x = 0, y = 0, z = 0;
      for (const s of l) {
        const a = P[o] - s[0], b = P[o + 1] - s[1], c = P[o + 2] - s[2], q = a * a + b * b + c * c;
        if (q >= AROUND * AROUND) continue;
        const d = Math.sqrt(q), near = Math.min(1, (AROUND - d) / (AROUND - FINE * 2)), w = near * near * (3 - 2 * near), f = w * w * w;
        most = Math.max(most, s[6] * w); x += s[3] * f; y += s[4] * f; z += s[5] * f;
      }
      const long = Math.hypot(x, y, z); if (long < 1e-9) continue;
      out[o] += x / long * most; out[o + 1] += y / long * most; out[o + 2] += z / long * most;
    }
    return out;
  });
}

/**
 * Puts every layer under the ones on top of it, from the top one down, so each goes under the others where they really are.
 * list: [{ name: 'skin', 'cloth' or 'gear', layer, parts }]. Every part that has to move gets its new places in `to`.
 */
export function settle(list) {
  const above = [];
  const felt = (one) => one.near ??= feel(one.parts.filter((p) => p.felt).map((p) => ({ P: p.to ?? p.P, I: p.I }))); // each once
  for (const one of [...list].sort((a, b) => b.layer - a.layer)) {
    // skin only makes room for gear: under their own clothes it's already right
    const on = above.filter((o) => o.layer > one.layer && (o.name === 'gear' || one.name !== 'skin'));
    const nears = on.map(felt), near = (...at) => {
      let least = null;
      for (const f of nears) { const far = f(...at); if (far !== null && (least === null || far < least)) least = far; }
      return least;
    };
    let to = on.length ? tucked(one.parts, near) : null;
    // once more, for what was only just under after the first time
    if (to) to = tucked(one.parts.map((p, i) => ({ ...p, P: to[i] })), near) ?? to;
    one.parts.forEach((p, i) => { p.to = to?.[i] ?? null; });
    if (one.name !== 'skin') above.push(one);
  }
  return list;
}
const isEnd = ({ id }) => /^(gloves|boots|kicks)$/.test(id);
/**
 * What's left to draw of a suit under the gear on top of it: plates of armor are too thick to push under a sleeve. Gives for each part the
 * triangles that can be seen. wares: everything somebody wears. What a piece covers is in its `hides`. With `bare` the suit is all
 * there again, but not its plates: those are left out because they don't fit, and that's no hole.
 */
export function shownOf(parts, wares, bare = false) {
  const hides = wares.filter(({ built }) => built.hides && built.slot !== 'suit' && !isEnd(built)).map(({ built }) => built.hides);
  return parts.map(({ P, J, W, I, mat, loose }) => {
    if (loose && wares.some(({ built }) => built.slot === 'over')) return []; // a jacket, a coat or another cape goes where its cape was
    if (loose || !hides.length || (bare && mat.kind === 'suit')) return I;
    const piece = mat.kind === 'suit' ? 'suit' : 'plate'; // plates stick out, so the others cover a bit more of them
    const gone = Uint8Array.from({ length: P.length / 3 }, (_, i) => {
      let b = 0; for (let k = 1; k < 4; k++) if (W[i * 4 + k] > W[i * 4 + b]) b = k;
      return hides.some((f) => f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], J[i * 4 + b], 'cloth', piece)) ? 1 : 0;
    });
    const most = piece === 'suit' ? 3 : 1; // and one corner is enough
    return I.filter((_, i) => { const t = i - i % 3; return gone[I[t]] + gone[I[t + 1]] + gone[I[t + 2]] < most; });
  });
}
/** A piece of gear the way settle() wants it, or null for what other clothes don't go under. */
export const layered = (built, layer, parts) => !built.worn || isEnd(built) ? null : {
  name: 'gear', layer, parts: parts.map((p) => ({
    // of a suit everything goes under a coat, also the armor
    p, P: p.P, N: p.N, I: p.shown ?? p.I, felt: built.slot === 'suit' || p.mat.kind === 'cloth' && p.mat.fabric !== 'lace',
  })),
};
