// What you wear goes along with the body while you move a slider. Making clothes again takes a second or two, so until then every
// point of them moves as much as the skin near it: wider over a wider belly, lower over a longer leg.
//
//   const field = growth(skin)     where the skin was when the clothes were made: x, y, z, x, y, z ... in meters
//   field.to(skin)                 where it is now
//   field.of(P)                    where the points P go now
//
// It's worked out on a grid, and points take what the eight corners around them say. That's quick, and it keeps the cloth smooth.

// In meters: the grid, how coarse the skin may be, and how near counts as the same. SHARP: how much more the nearest skin counts.
const CELL = 0.03, SKIN = 0.02, NEAR = 0.01, SHARP = 4, LITTLE = 0.02;
const BACK = 0.06; // and how far behind the spine things on the back are all stiff
const key = (x, y, z) => (x + 200) * 160801 + (y + 200) * 401 + z + 200;

export function growth(skin) {
  // the skin as a few thousand spots, each the middle of what's in one box
  const boxes = new Map(), box = new Int32Array(skin.length / 3);
  for (let i = 0; i < box.length; i++) {
    const k = key(...[0, 1, 2].map((a) => Math.floor(skin[i * 3 + a] / SKIN)));
    if (!boxes.has(k)) boxes.set(k, boxes.size);
    box[i] = boxes.get(k);
  }
  const spots = boxes.size, many = new Float32Array(spots);
  for (const b of box) many[b]++;
  const middles = (P) => {
    const out = new Float32Array(spots * 3);
    for (let i = 0; i < box.length; i++) for (let a = 0; a < 3; a++) out[box[i] * 3 + a] += P[i * 3 + a] / many[box[i]];
    return out;
  };
  const from = middles(skin), by = new Float32Array(spots * 3);

  // the corners of the grid that somebody needs, each with the spots it listens to
  const corners = new Map(), places = [], first = [0], on = [], share = [], known = new WeakMap(), far = new Float32Array(spots);
  let moves = new Float32Array(0);
  function corner(x, y, z) {
    const k = key(x, y, z);
    if (corners.has(k)) return corners.get(k);
    let least = 9e9;
    for (let i = 0, o = 0; i < spots; i++, o += 3) {
      const a = from[o] - x * CELL, b = from[o + 1] - y * CELL, c = from[o + 2] - z * CELL;
      far[i] = a * a + b * b + c * c + NEAR * NEAR;
      if (far[i] < least) least = far[i];
    }
    const start = on.length, most = least / LITTLE ** (1 / SHARP);
    let all = 0;
    for (let i = 0; i < spots; i++) {
      if (far[i] > most) continue;
      const w = (least / far[i]) ** SHARP;
      on.push(i); share.push(w); all += w;
    }
    for (let i = start; i < share.length; i++) share[i] /= all;
    first.push(on.length);
    places.push(k);
    corners.set(k, places.length - 1);
    return places.length - 1;
  }
  /** Which eight corners a point listens to, and how much. */
  function bind(P) {
    const n = P.length / 3, at = new Int32Array(n * 8), part = new Float32Array(n * 8);
    for (let i = 0; i < n; i++) {
      const p = [0, 1, 2].map((a) => P[i * 3 + a] / CELL), c = p.map(Math.floor), f = p.map((v, a) => v - c[a]);
      for (let k = 0; k < 8; k++) {
        const s = [k & 1, k >> 1 & 1, k >> 2];
        at[i * 8 + k] = corner(c[0] + s[0], c[1] + s[1], c[2] + s[2]);
        part[i * 8 + k] = s.reduce((w, one, a) => w * (one ? f[a] : 1 - f[a]), 1);
      }
    }
    return { at, part };
  }
  /** How much every corner moves. Corners that came later are worked out too. */
  function work(start) {
    const was = moves;
    moves = new Float32Array(places.length * 3);
    moves.set(was.subarray(0, start * 3));
    for (let c = start; c < places.length; c++) for (let e = first[c]; e < first[c + 1]; e++) {
      for (let a = 0; a < 3; a++) moves[c * 3 + a] += by[on[e] * 3 + a] * share[e];
    }
  }

  return {
    to(P) {
      const now = middles(P);
      for (let i = 0; i < by.length; i++) by[i] = now[i] - from[i];
      work(0);
    },
    of(P) {
      if (!known.has(P)) known.set(P, bind(P));
      const { at, part } = known.get(P), out = Float32Array.from(P), done = moves.length / 3;
      if (done < places.length) work(done);
      for (let i = 0, e = 0; i < out.length; i += 3) for (let k = 0; k < 8; k++, e++) {
        const c = at[e] * 3, w = part[e];
        out[i] += moves[c] * w; out[i + 1] += moves[c + 1] * w; out[i + 2] += moves[c + 2] * w;
      }
      return out;
    },
  };
}

/**
 * Gives a piece of gear its place on the body as it is now. `was` and `now` are the body when the gear was made and now, and `stretch`
 * is what became of the head (build.js).
 */
export function grown(built, field, was, now, stretch) {
  if (built.worn) return { parts: built.parts.map((p) => field.of(p.P)), net: built.net && netOf(built.net, field) };
  const { bone } = built, a = was.joints[bone], b = now.joints[bone];
  if (!a || /^wrist/.test(bone)) return {}; // a hand stays as big as it is
  let size = [1, 1, 1], by, parts;
  if (bone === 'head') {
    size = stretch.scale;
    by = a.map((v, k) => v * size[k] + stretch.move[k] - b[k]);
  } else { // on the back: as far as the skin under it
    const { at = [0, 0, 0] } = built, spot = a.map((v, k) => v + at[k]), skin = Float32Array.from(spot);
    skin[2] -= BACK * 1.5;
    const to = field.of(skin);
    by = a.map((v, k) => to[k] - skin[k] - (b[k] - v));
    parts = straps(built, field, spot, by.map((v, k) => v + b[k] + at[k]));
  }
  return { parts, fit: new Float32Array([size[0], 0, 0, 0, 0, size[1], 0, 0, 0, 0, size[2], 0, ...by, 1]) };
}
/**
 * Something on the back is stiff, but its straps go over the shoulders and lie on the chest: what's in front of the back goes along
 * with the skin there. `spot` is where the piece was, and `there` where it is now.
 */
function straps(built, field, spot, there) {
  const ahead = (z) => Math.min(1, Math.max(0, 1 + z / BACK));
  if (!built.parts.some(({ P }) => P.some((v, i) => i % 3 === 2 && ahead(v)))) return undefined;
  built.worldly ??= built.parts.map(({ P }) => Float32Array.from(P, (v, i) => v + spot[i % 3]));
  return built.parts.map(({ P }, n) => {
    const on = field.of(built.worldly[n]);
    return Float32Array.from(P, (v, i) => v + (on[i] - there[i % 3] - v) * ahead(P[i - i % 3 + 2]));
  });
}
/** The net of something that hangs (gear-drape.js). */
function netOf(net, field) {
  const one = (p) => [...field.of(Float32Array.from(p))];
  return { ...net, P: field.of(net.P instanceof Float32Array ? net.P : net.flat ??= Float32Array.from(net.P)), middle: one(net.middle),
    things: net.things.map((t) => ({ ...t, a: one(t.a), b: one(t.b) })) };
}
