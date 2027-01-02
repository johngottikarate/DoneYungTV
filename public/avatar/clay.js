// Hair like it's made of clay. The strands from hair.js say where there is hair, and this puts one smooth skin around all of them,
// with the big locks standing out. So every cut and every length works, and there are far fewer triangles to draw than with strands.

const CELL = 0.0062; // how fine, in meters
const FULL = 1.2; // this much hair in a cell is as good as solid
const EDGE = 0.3; // and here the outside is

const soft = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

/** How much hair there is everywhere, as a grid of numbers. */
function fill(P, stays, turns) {
  const low = [9, 9, 9];
  const high = [-9, -9, -9];
  for (let i = 0; i < P.length; i++) {
    low[i % 3] = Math.min(low[i % 3], P[i]);
    high[i % 3] = Math.max(high[i % 3], P[i]);
  }
  const from = low.map((v) => v - CELL * 5);
  const size = high.map((v, k) => Math.ceil((v - from[k]) / CELL) + 6);
  const step = [1, size[0], size[0] * size[1]];
  let all = new Float32Array(size[0] * size[1] * size[2]);
  for (let i = 0; i < P.length; i += 6) { // two edges of a strand: its middle
    const middle = [0, 1, 2].map((k) => (P[i + k] + P[i + 3 + k]) / 2);
    if (!stays(middle)) continue;
    const at = middle.map((v, k) => (v - from[k]) / CELL);
    const cell = at.map(Math.floor);
    const part = at.map((v, k) => v - cell[k]);
    for (let c = 0; c < 8; c++) {
      let where = 0;
      let much = 1;
      for (let k = 0; k < 3; k++) {
        const on = (c >> k) & 1;
        where += (cell[k] + on) * step[k];
        much *= on ? part[k] : 1 - part[k];
      }
      all[where] += much;
    }
  }
  for (let i = 0; i < all.length; i++) all[i] = Math.min(1, all[i] / FULL);
  for (let turn = 0; turn < turns; turn++) for (const s of step) { // smooth, one way at a time
    const next = new Float32Array(all.length);
    for (let i = 2 * s; i < all.length - 2 * s; i++) {
      next[i] = (all[i - 2 * s] + all[i + 2 * s]) * 0.1 + (all[i - s] + all[i + s]) * 0.25 + all[i] * 0.3;
    }
    all = next;
  }
  return { all, size, step, from };
}

/** The outside of it, as places and triangles: a point in every cell where the edge goes through, and each joined to its neighbours. */
function wrap({ all, size, step, from }, keep) {
  const points = [];
  const I = [];
  const numbered = new Map();
  const pointIn = (cell) => {
    let n = numbered.get(cell);
    if (n !== undefined) return n;
    const sum = [0, 0, 0];
    let many = 0;
    for (let c = 0; c < 8; c++) for (let k = 0; k < 3; k++) {
      if ((c >> k) & 1) continue;
      const a = all[cell + (c & 1) * step[0] + ((c >> 1) & 1) * step[1] + (c >> 2) * step[2]];
      const b = all[cell + (c & 1) * step[0] + ((c >> 1) & 1) * step[1] + (c >> 2) * step[2] + step[k]];
      if (a > EDGE === b > EDGE) continue;
      for (let j = 0; j < 3; j++) sum[j] += (c >> j) & 1;
      sum[k] += (EDGE - a) / (b - a);
      many++;
    }
    const x = cell % size[0];
    const y = Math.floor(cell / step[1]) % size[1];
    const z = Math.floor(cell / step[2]);
    n = points.length;
    points.push([x, y, z].map((v, k) => from[k] + (v + sum[k] / many) * CELL));
    numbered.set(cell, n);
    return n;
  };
  for (let i = step[2] * 2; i < all.length - step[2] * 2; i++) for (let k = 0; k < 3; k++) {
    const here = all[i] > EDGE;
    if (here === all[i + step[k]] > EDGE) continue;
    const u = step[(k + 1) % 3];
    const v = step[(k + 2) % 3];
    const four = [i - u - v, i - v, i, i - u].map(pointIn);
    if (!four.some((n) => keep(points[n]))) continue;
    const [a, b, c, d] = here ? four : four.reverse();
    I.push(a, b, c, a, c, d);
  }
  return { points, I };
}

/** Every point goes toward the middle of its neighbours. */
function smooth(points, I, turns) {
  for (let t = 0; t < turns; t++) {
    const sum = points.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < I.length; i += 3) for (let e = 0; e < 3; e++) {
      const a = I[i + e];
      const b = points[I[i + (e + 1) % 3]];
      for (let k = 0; k < 3; k++) sum[a][k] += b[k];
      sum[a][3]++;
    }
    points.forEach((p, i) => { for (let k = 0; k < 3 && sum[i][3]; k++) p[k] += (sum[i][k] / sum[i][3] - p[k]) * 0.5; });
  }
}
function normalsOf(points, I) {
  const N = points.map(() => [0, 0, 0]);
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [points[I[i]], points[I[i + 1]], points[I[i + 2]]];
    const u = b.map((v, k) => v - a[k]);
    const w = c.map((v, k) => v - a[k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (let e = 0; e < 3; e++) for (let k = 0; k < 3; k++) N[I[i + e]][k] += n[k];
  }
  return N.map(unit);
}

/** For a place, with which way is out there: how far into a lock it is (0 between two, 1 in the middle), which way the hair goes, and
 *  how far across the lock it is, for the lines of combed hair. */
function lockAt(p, out, locks, curly) {
  const found = [];
  const way = [0, -0.001, 0];
  let best = 9;
  let mine = null;
  locks.forEach((lock, number) => {
    let near = 9;
    let at = 0;
    for (let i = 0; i < lock.length; i++) {
      const q = lock[i];
      const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
      if (d < near) { near = d; at = i; }
    }
    if (near > 0.004) return;
    const from = lock[at].map((v, k) => p[k] - v);
    if (near < best) { best = near; mine = { number, from }; }
    found.push({ near, from, number });
    const a = lock[Math.max(0, at - 1)]; // the way of all the locks around here, the nearest most
    const b = lock[Math.min(lock.length - 1, at + 1)];
    for (let k = 0; k < 3; k++) way[k] += (b[k] - a[k]) * Math.exp(-near / 0.0005);
  });
  const along = unit(way);
  if (!mine) return { inside: 1, way: along, across: 0 };
  const side = unit([out[1] * along[2] - out[2] * along[1], out[2] * along[0] - out[0] * along[2], out[0] * along[1] - out[1] * along[0]]);
  const across = (v) => v[0] * side[0] + v[1] * side[1] + v[2] * side[2];
  const own = across(mine.from);
  if (curly) { // round lumps
    const [a, b] = found.map((f) => Math.sqrt(f.near)).sort((x, y) => x - y);
    return { inside: best > 0.0012 || b === undefined ? 1 : soft(0, 0.016, b - a), way: along, across: 0 };
  }
  let gap = 9; // to the lock beside it: one that's ahead or behind makes no line
  for (const { near, from, number } of found) {
    if (number !== mine.number && Math.abs(across(from)) > 0.6 * Math.sqrt(near)) gap = Math.min(gap,
      Math.abs(across(from)) - Math.abs(own));
  }
  return { inside: best > 0.0012 ? 1 : soft(-0.002, 0.014, gap), way: along, across: own + mine.number * 0.37 };
}

/** The forehead stays free, down from the hairline. `lower` is how many degrees a fringe may come down. */
const offForehead = (skull, lower) => (p) => {
  const d = skull.toward(p);
  const around = Math.abs(Math.atan2(d[0], d[2])) * 180 / Math.PI;
  return around > 52 || skull.height(p) > 0.07 || Math.asin(d[1]) * 180 / Math.PI > skull.line(around) - lower;
};

/** And so do the ears: `free` says how far a place is from one. */
function offEars(field, skull, free) {
  const { all, size, step, from } = field;
  for (let z = 0; z < size[2]; z++) for (let y = 0; y < size[1]; y++) {
    const off = soft(1, 1.45, free([0, from[1] + y * CELL, from[2] + z * CELL]));
    if (off === 1) continue;
    for (let x = 0; x < size[0]; x++) if (Math.abs(from[0] + x * CELL - skull.c[0]) > 0.035) all[x + y * step[1] + z * step[2]] *= off;
  }
  return field;
}

/** `hair` is what grow() of hair.js gives, and `skull` the head it grows on. Gives the same kind of lists, but as one solid thing. */
export function clay(hair, skull, { lower = 0, curly = false, tight = 0.004, free = () => 9 } = {}) {
  const { points, I } = wrap(offEars(fill(hair.P, offForehead(skull, lower), curly ? 2 : 6), skull, free), (p) => skull.height(p) > -0.003);
  smooth(points, I, curly ? 2 : 10);
  const out = normalsOf(points, I);
  const T = [];
  const X = [];
  const U = []; // whether to draw the lines of combed hair
  points.forEach((p, i) => {
    const { inside, way, across } = lockAt(p, out[i], hair.locks, curly);
    const low = soft(0.05, -0.02, p[1] - skull.c[1]); // tighter at the sides
    const move = curly ? inside * 0.0045 - 0.0035 : inside * 0.0018 - 0.002 - tight * (1 - 0.35 * low);
    const ear = soft(1.05, 1.5, free(p)); // nothing gets pushed over an ear
    const least = ear * Math.max(0, 0.0035 + inside * 0.002 - skull.height(p) - move); // but it always covers the head
    for (let k = 0; k < 3; k++) p[k] += out[i][k] * (move + Math.min(least, 0.02));
    T.push(...way);
    // in the light or between two locks; whether it can swing; how far down it hangs; and whether you see it at all
    X.push(0.5 + 0.5 * inside, 1, soft(-0.02, 0.24, skull.c[1] - p[1]), 1);
    U.push(curly ? 0 : 1, across);
  });
  const N = normalsOf(points, I);
  return { P: Float32Array.from(points.flat()), N: Float32Array.from(N.flat()), T: Float32Array.from(T), X: Float32Array.from(X),
    U: Float32Array.from(U), I: Uint32Array.from(I) };
}
