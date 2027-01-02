// Closes the hole between a short top and the trousers. Some tops were cut to be tucked into other trousers than the ones you picked. Their
// hem comes down until it lies over the waistband. The wardrobe says which: `hem` is a short top, `waist` is what it has to cover.
const AROUND = 24, TURN = Math.PI * 2, OVER = 0.34, EASE = 1.9, OFF = 0.12, IN = 0.16, STEP = 0.15; // the sizes are in units of 10 cm
const soft = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ring = (f) => Array.from({ length: AROUND }, (_, i) => f(i));
/** The same ring without corners. Nothing gets less than it was when `most` says so. */
function even(list, times, most = false) {
  let l = list;
  for (let k = 0; k < times; k++) {
    const was = l;
    l = ring((i) => {
      const v = (was[(i + AROUND - 1) % AROUND] + was[i] * 2 + was[(i + 1) % AROUND]) / 4;
      return most ? Math.max(v, was[i]) : v;
    });
  }
  return l;
}
const between = (list, at) => { const i = Math.floor(at), t = at - i; return list[i % AROUND] * (1 - t) + list[(i + 1) % AROUND] * t; };

/** tops and waist: lists of places (x, y, z, ...). which: the numbers of the points that are really worn. Changes both. */
export function cover(top, mine, waist, its) {
  let high = -9e9;
  for (const i of its) high = Math.max(high, waist[i * 3 + 1]);
  const band = its.filter((i) => waist[i * 3 + 1] > high - 1);
  const z0 = (Math.min(...band.map((i) => waist[i * 3 + 2])) + Math.max(...band.map((i) => waist[i * 3 + 2]))) / 2;
  const place = (v, i) => ((Math.atan2(v[i * 3], v[i * 3 + 2] - z0) / TURN + 1) % 1) * AROUND;
  const far = (v, i) => Math.hypot(v[i * 3], v[i * 3 + 2] - z0);
  const near = mine.filter((i) => Math.abs(top[i * 3]) < 3 && top[i * 3 + 1] < high + 2.6);
  const edge = ring(() => -9e9), hem = ring(() => 9e9);
  for (const i of band) { const s = Math.round(place(waist, i)) % AROUND; edge[s] = Math.max(edge[s], waist[i * 3 + 1]); }
  for (const i of near) { const s = Math.round(place(top, i)) % AROUND; hem[s] = Math.min(hem[s], top[i * 3 + 1]); }
  const whole = (l, bad) => ring((s) => { // where there is no point, the nearest one counts
    for (let k = 0; k < AROUND; k++) for (const e of [s + k, s - k + AROUND]) if (Math.abs(l[e % AROUND]) < bad) return l[e % AROUND];
    return 0;
  });
  const to = whole(edge, 9e8).map((v) => v - OVER), from = whole(hem, 9e8);
  const drop = even(from.map((v, s) => Math.max(0, v - to[s])), 3, true);
  if (Math.max(...drop) < 0.01) return top;
  // how far the trousers stand out, by height
  const bottom = Math.min(...to) - 0.5, floors = Math.ceil((high - bottom) / STEP) + 2;
  const wide = Array.from({ length: floors }, () => ring(() => 0));
  for (const i of its) {
    const y = (waist[i * 3 + 1] - bottom) / STEP; if (y < -1) continue;
    const s = place(waist, i), r = far(waist, i);
    for (const f of [Math.floor(y), Math.floor(y) + 1]) for (const e of [Math.floor(s), Math.floor(s) + 1]) {
      if (wide[f]) wide[f][e % AROUND] = Math.max(wide[f][e % AROUND], r);
    }
  }
  const smooth = wide.map((l) => even(l, 1, true));
  for (const i of near) {
    const s = place(top, i), low = between(from, s), k = soft(low + EASE, low, top[i * 3 + 1]);
    if (k <= 0) continue;
    const y = top[i * 3 + 1] -= between(drop, s) * k, v = (y - bottom) / STEP, f = Math.floor(v), t = v - f;
    const at = (n) => between(smooth[Math.max(0, Math.min(n, floors - 1))], s), need = at(f) * (1 - t) + at(f + 1) * t;
    const r = far(top, i), grow = Math.max(0, need + OFF - r) * soft(0, 0.3, k);
    if (need > 0 && grow > 0) { top[i * 3] *= (r + grow) / r; top[i * 3 + 2] = z0 + (top[i * 3 + 2] - z0) * (r + grow) / r; }
  }
  // and the waistband goes in a bit where nobody sees it, so it never comes through
  for (const i of its) {
    const k = soft(0.08, 0.2, waist[i * 3 + 1] - between(to, place(waist, i))), r = far(waist, i);
    if (k > 0) { waist[i * 3] *= 1 - IN * k / r; waist[i * 3 + 2] = z0 + (waist[i * 3 + 2] - z0) * (1 - IN * k / r); }
  }
  return top;
}
/** All clothes of a person on their body. `points(w)` says which points of a piece are really worn. */
export function dressed(wear, places, points) {
  const top = wear.findIndex((w) => w.hem), waist = wear.findIndex((w) => w.waist);
  if (top >= 0 && waist >= 0) cover(places[top], points(wear[top]), places[waist], points(wear[waist]));
  return places;
}
