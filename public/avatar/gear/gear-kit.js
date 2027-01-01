// Makes solid things out of curves: turned, swept and lofted, with soft normals that break at real edges. (our own code)
const { sin, cos, min, max, abs, PI, hypot, atan2, sqrt, sign } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(v, b)), mix = (a, b, t) => a + (b - a) * t,
  soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v) => { const l = hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const count = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) : 0));
function random(seed) { let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** A number that follows a list of [where, value], smoothly. */
const along = (table) => (x) => { if (x <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++) if (x <= table[i][0]) { const [a, b] = [table[i - 1], table[i]], t = (x - a[0]) / (b[0] - a[0]);
      return mix(a[1], b[1], t * t * (3 - 2 * t)); } return table.at(-1)[1]; };
/** n points on a smooth curve through the given ones. */
function curve(pts, n, closed = false) {
    const m = pts.length, get = (i) => closed ? pts[(i + m) % m] : pts[clamp(i, 0, m - 1)], spans = closed ? m : m - 1;
  return count(n, (i) => { const g = closed ? i / n * spans : i / (n - 1) * spans, k = min(Math.floor(g), spans - 1), t = g - k,
        [a, b, c, d] = [get(k - 1), get(k), get(k + 1), get(k + 2)];
        return b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
            (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)); }); }
const circle = (r, n = 10, ry = r) => count(n, (i) => [cos(i / n * 2 * PI) * r, sin(i / n * 2 * PI) * ry]);
const block = (w, h, r, k = 3) => [[1, 1, 0], [-1, 1, 1], [-1, -1, 2],
    [1, -1, 3]].flatMap(([x, y, q]) => count(k, (i, t) => { const a = (q + t) * PI / 2;
        return [x * (w / 2 - r) + cos(a) * r, y * (h / 2 - r) + sin(a) * r]; }));
/** Rounds the corners of a profile off, so edges catch light like real ones. */
function bevel(profile, r = 0.001) { return profile.flatMap((p, i) => { const a = profile[i - 1], b = profile[i + 1];
        if (!a || !b || p[0] < 1e-6) return [p]; const u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = hypot(...u),
        lv = hypot(...v); if (!lu || !lv || (u[0] * v[0] + u[1] * v[1]) / lu / lv < -0.9) return [p];
        const k = min(r, lu * 0.45, lv * 0.45); return [[p[0] + u[0] / lu * k, p[1] + u[1] / lu * k],
          [p[0] + v[0] / lv * k, p[1] + v[1] / lv * k]]; }); }

/** Rows of points, skinned. loop: every row runs around. ends: close the first and last row. */
function loft(rows, { loop = true, ends = loop, ring = false, uv = null } = {}) {
  const p = [], f = [], u = [], n = rows[0].length, m = rows.length, wide = loop ? n : n - 1;
    rows.forEach((r, j) => r.forEach((q, i) => { p.push(q); u.push(uv ? uv(i, j, n, m) : [i / (loop ? n : n - 1), j / (m - 1)]); }));
  for (let j = 0; j < (ring ? m : m - 1); j++) for (let i = 0; i < wide; i++) {
      const a = j * n + i, b = j * n + (i + 1) % n, k = (j + 1) % m, c = k * n + (i + 1) % n, d = k * n + i; f.push([a, b, c], [a, c, d]); }
  if (ends && !ring) for (const [j, turn] of [[0, 1], [m - 1, 0]]) {
      const r = rows[j], c = [0, 1, 2].map((k) => r.reduce((s, q) => s + q[k], 0) / n);
      if (r.every((q) => hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) < 1e-6)) continue; const o = p.length; p.push(c); u.push([0.5, 0.5]);
      for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; f.push(turn ? [b, a, o] : [a, b, o]); } }
  return { p, f, u, closed: loop && (ends || ring) };
}
/** Turned on a lathe, around y. profile: [radius, height] from the bottom up. */
const lathe = (profile, n = 16, o = {}) => loft(profile.map(([r, y]) => count(n,
        (i) => [cos(i / n * 2 * PI) * r, y, sin(i / n * 2 * PI) * r])), o);
/** A shape pulled along a path. section(t) gives [side, up] points, `up` says which way up starts. */
function sweep(path, section, { up = [0, 1, 0], ring = false, ends = true, fixed = false } = {}) {
  const n = path.length, tan = path.map((_, i) => unit(plus(path[ring ? (i + 1) % n : min(i + 1, n - 1)],
          path[ring ? (i - 1 + n) % n : max(i - 1, 0)], -1))); let u = up;
  return loft(path.map((q, i) => { const t = tan[i]; if (fixed) u = typeof up === 'function' ? up(i) : up; u = unit(plus(u, t, -dot(u, t)));
          const s = cross(t, u); return (typeof section === 'function' ? section(i / (n - 1), i) :
            section).map(([a, b]) => plus(plus(q, s, a), u, b)); }), { ends, ring });
}
const tube = (path, r, n = 8, o) => sweep(path, typeof r === 'function' ? (t) => circle(r(t), n) : circle(r, n), o);
const ball = (r, n = 14, m = 9) => lathe(count(m, (i, t) => [sin(t * PI) * r, -cos(t * PI) * r]), n);
const hoop = (r, thick, n = 32, k = 8, flat = thick) => sweep(count(n, (i) => [cos(i / n * 2 * PI) * r, 0, sin(i / n * 2 * PI) * r]),
    circle(thick, k, flat), { ring: true, up: [0, 1, 0], fixed: true });
const turned = (x, y, z) => { const [a, b, c] = [x, y, z].map((d) => d * PI / 180);
    return (p) => { let [u, v, w] = p; [v, w] = [v * cos(a) - w * sin(a), v * sin(a) + w * cos(a)];
      [u, w] = [u * cos(b) + w * sin(b), w * cos(b) - u * sin(b)]; [u, v] = [u * cos(c) - v * sin(c), u * sin(c) + v * cos(c)];
      return [u, v, w]; }; };
const moved = (x, y, z, turn = null, k = 1) => (p) => plus([x, y, z], turn ? turn(p) : p, k);

/** Collects solids by what they're made of, and turns them into triangles for the graphics card. */
function gather() {
  const by = new Map(), one = (mat, more) => { const k = JSON.stringify([mat, more]);
      if (!by.has(k)) by.set(k, { mat, ...more, P: [], N: [], U: [], X: [], I: [] }); return by.get(k); };
  return {
    /** map: where it goes. crease: edges sharper than this many degrees stay sharp. open: how much light gets there. */
    add(mat, s, { map = null, crease = mat.kind === 'light' ? 181 : 38, open = 1, extra = null, more = {} } = {}) {
      const out = one(mat, more), p = map ? s.p.map(map) : s.p, f = s.f; let flip = false;
      if (s.closed) { let v = 0; for (const [a, b, c] of f) v += dot(p[a], cross(p[b], p[c])); flip = v < 0; }
      const same = new Map(), id = p.map((q) => { const k = q.map((x) => Math.round(x * 2e5)).join();
            if (!same.has(k)) same.set(k, same.size); return same.get(k); }), near = [], faces = [];
      for (let [a, b, c] of f) { if (flip) [b, c] = [c, b]; if (id[a] === id[b] || id[b] === id[c] || id[a] === id[c]) continue;
          const n = cross(plus(p[b], p[a], -1), plus(p[c], p[a], -1)), l = hypot(...n); if (l < 1e-14) continue;
          const face = { v: [a, b, c], n, u: n.map((x) => x / l) }; faces.push(face);
          for (const i of face.v) (near[id[i]] ??= []).push(face); }
      const limit = cos(crease * PI / 180), made = new Map();
      for (const g of faces) for (const i of g.v) { let n = [0, 0, 0];
          for (const o of near[id[i]]) if (crease > 180 || dot(o.u, g.u) > limit) n = plus(n, o.n); n = unit(n);
          const k = `${i},${n.map((x) => Math.round(x * 50)).join()}`; let at = made.get(k);
        if (at === undefined) { at = out.P.length / 3; made.set(k, at); out.P.push(...p[i]); out.N.push(...n); out.U.push(...s.u[i]);
            out.X.push(...(extra ? extra(i, p[i], s.u[i]) : [typeof open === 'function' ? open(p[i]) : open, 0, 0, 1])); } out.I.push(at); }
      return this; },
    /** A strip of liquid on a surface. The shader swells it, so it gets where it is, which way is across and a seed. */
    liquid(mat, rows, X, T, side, more = {}) { const out = one(mat, more), o = out.P.length / 3, n = rows[0].length; out.T ??= [];
        rows.flat().forEach((q) => { out.P.push(...q); out.N.push(side, 0, 0); out.U.push(0, 0); }); X.forEach((q) => out.X.push(...q));
        T.forEach((q) => out.T.push(...q)); for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) {
          const a = o + j * n + i, t = side > 0 ? [a, a + n, a + 1, a + 1, a + n, a + n + 1] : [a, a + 1, a + n, a + 1, a + n + 1, a + n];
          out.I.push(...t); } return this; },
    /** Triangles that are already finished: lists for P, N, X, T and Q. */
    raw(mat, { P, N, X, T, Q, I, U = null }, more = {}) { const out = one(mat, more), o = out.P.length / 3; out.T ??= []; out.Q ??= [];
        for (const [k, v] of Object.entries({ P, N, X, T, Q })) for (const q of v) out[k].push(...q);
        for (let i = 0; i < P.length; i++) out.U.push(...(U ? U[i] : [0, 0])); for (const t of I) for (const i of t) out.I.push(o + i);
        return this; },
    done: () => [...by.values()].map((o) => ({
            ...o, P: new Float32Array(o.P), N: new Float32Array(o.N), U: new Float32Array(o.U), X: new Float32Array(o.X),
            ...(o.T ? { T: new Float32Array(o.T) } : {}), ...(o.Q ? { Q: new Float32Array(o.Q) } : {}), I: new Uint32Array(o.I) })),
  };
}
/** The skin of a distance field: how far(x, y, z) is to the surface. Everything in it melts together, like liquid does. (surface nets) */
function skinOf(far, low, high, step) {
  const n = [0, 1, 2].map((k) => Math.ceil((high[k] - low[k]) / step[k]) + 1), [a, b] = n, v = new Float32Array(n[0] * n[1] * n[2]),
    at = (i, j, k) => i + a * (j + b * k), p = [], f = [], cell = new Int32Array(v.length).fill(-1);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0];
      i++) v[at(i, j, k)] = far(low[0] + i * step[0], low[1] + j * step[1], low[2] + k * step[2]);
  const corner = count(8, (i) => [i & 1, (i >> 1) & 1, i >> 2]), edge = [];
    for (let i = 0; i < 8; i++) for (const q of [1, 2, 4]) if (!(i & q)) edge.push([i, i | q]);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
      const d = corner.map(([x, y, z]) => v[at(i + x, j + y, k + z)]); let s = 0, c = [0, 0, 0];
      for (const [q, r] of edge) if (d[q] < 0 !== d[r] < 0) { const t = d[q] / (d[q] - d[r]); s++;
        for (let m = 0; m < 3; m++) c[m] += mix(corner[q][m], corner[r][m], t); } if (!s) continue; cell[at(i, j, k)] = p.length;
      p.push([0, 1, 2].map((m) => low[m] + ([i, j, k][m] + c[m] / s) * step[m])); }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const d = v[at(i, j, k)] < 0;
      for (let m = 0; m < 3; m++) { const q = [i, j, k]; q[m]++; if (v[at(...q)] < 0 === d) continue;
        const u = (m + 1) % 3, w = (m + 2) % 3, get = (x, y) => { const o = [i, j, k]; o[u] -= x; o[w] -= y; return cell[at(...o)];
        }, r = [get(1, 1), get(0, 1), get(0, 0), get(1, 0)]; if (r.some((x) => x < 0)) continue; if (!d) r.reverse();
        f.push([r[0], r[1], r[2]], [r[0], r[2], r[3]]); } }
  return { p, f };
}
const slope = (far, [x, y, z], e = 0.0006) => unit([far(x + e, y, z) - far(x - e, y, z), far(x, y + e, z) - far(x, y - e, z),
      far(x, y, z + e) - far(x, y, z - e)]);

export { PI, abs, along, atan2, ball, bevel, block, circle, clamp, cos, count, cross, curve, dot, gather, hoop, hypot, lathe, loft, max,
    min, mix, moved, plus, random, sign, sin, skinOf, slope, soft, sqrt, sweep, tube, turned, unit };
