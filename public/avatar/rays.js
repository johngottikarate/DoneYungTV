// What a ray hits, and how open to the light a place is.

/** Puts triangles in boxes within boxes, so a ray only looks at a few. list: [{ v, tris }] */
export function tree(list) {
  const count = list.reduce((s, { tris }) => s + tris.length / 3, 0), T = new Float32Array(count * 9), mid = new Float32Array(count * 3);
  let n = 0;
  for (const { v, tris } of list) for (let i = 0; i < tris.length; i += 3, n++) for (let k = 0; k < 3; k++) {
    const o = tris[i + k] * 3;
    for (let a = 0; a < 3; a++) { T[n * 9 + k * 3 + a] = v[o + a]; mid[n * 3 + a] += v[o + a] / 3; }
  }
  const order = Uint32Array.from({ length: count }, (_, i) => i), boxes = [];
  const build = (a, b) => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], me = boxes.length;
    for (let i = a; i < b; i++) for (let k = 0, o = order[i] * 9; k < 9; k++) { const v = T[o + k], c = k % 3; if (v < lo[c]) lo[c] = v;
        if (v > hi[c]) hi[c] = v; }
    boxes.push(null);
    if (b - a <= 4) { boxes[me] = [...lo, ...hi, a, b, -1]; return me; }
    const size = hi.map((h, k) => h - lo[k]), x = size.indexOf(Math.max(...size));
    order.subarray(a, b).sort((p, q) => mid[p * 3 + x] - mid[q * 3 + x]);
    const m = (a + b) >> 1; build(a, m); const r = build(m, b);
    boxes[me] = [...lo, ...hi, 0, 0, r]; return me;
  };
  if (count) build(0, count); else boxes.push([9, 9, 9, -9, -9, -9, 0, 0, -1]);
  const N = Float32Array.from(boxes.flat()), F = new Float32Array(count * 9), stack = new Int32Array(64);
  order.forEach((t, i) => F.set(T.subarray(t * 9, t * 9 + 9), i * 9));
  /** How far it is to the first thing that way (-1: nothing), or the last one with `last`. */
  return function hit(ox, oy, oz, dx, dy, dz, far, last = false) {
    let s = 0, best = last ? -1 : far; stack[s++] = 0;
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    while (s) {
      const o = stack[--s] * 9;
      const x1 = (N[o] - ox) * ix, x2 = (N[o + 3] - ox) * ix, y1 = (N[o + 1] - oy) * iy, y2 = (N[o + 4] - oy) * iy,
        z1 = (N[o + 2] - oz) * iz, z2 = (N[o + 5] - oz) * iz;
      const a = Math.max(x1 < x2 ? x1 : x2, y1 < y2 ? y1 : y2, z1 < z2 ? z1 : z2),
        b = Math.min(x1 > x2 ? x1 : x2, y1 > y2 ? y1 : y2, z1 > z2 ? z1 : z2);
      if (b < a || b < 0 || a > (last ? far : best)) continue;
      if (N[o + 8] >= 0) { stack[s++] = N[o + 8]; stack[s++] = o / 9 + 1; continue; }
      for (let t = N[o + 6] * 9, end = N[o + 7] * 9; t < end; t += 9) {
        const ax = F[t + 3] - F[t], ay = F[t + 4] - F[t + 1], az = F[t + 5] - F[t + 2], bx = F[t + 6] - F[t], by = F[t + 7] - F[t + 1],
          bz = F[t + 8] - F[t + 2];
        const px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz;
        if (det < 1e-14 && det > -1e-14) continue;
        const q = 1 / det, tx = ox - F[t], ty = oy - F[t + 1], tz = oz - F[t + 2], u = (tx * px + ty * py + tz * pz) * q;
        if (u < 0 || u > 1) continue;
        const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (dx * qx + dy * qy + dz * qz) * q;
        if (v < 0 || u + v > 1) continue;
        const h = (bx * qx + by * qy + bz * qz) * q;
        if (h > 1e-5 && (last ? h > best && h < far : h < best)) best = h;
      }
    }
    return last ? best : best < far ? best : -1;
  };
}

const spread = new Map();
/** Directions spread evenly over the half of the sky a surface sees. */
function sky(n) {
  let d = spread.get(n); if (d) return d;
  d = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, a = i * 2.39996, r = Math.sqrt(u);
      d.set([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)], i * 3); }
  spread.set(n, d); return d;
}

/** For every point how open it is, 0 to 1. `only` says which points to look at; the others stay 1. */
export function openness(hit, P, N, { far = 0.16, off = 0.0012, rays = 24, only = null } = {}) {
  const n = P.length / 3, o = new Float32Array(n).fill(1), D = sky(rays);
  for (let i = 0; i < n; i++) {
    if (only && !only[i]) continue;
    const k = i * 3, x = N[k], y = N[k + 1], z = N[k + 2], s = z < 0 ? -1 : 1, a = -1 / (s + z), b = x * y * a;
    const t0 = 1 + s * x * x * a, t1 = s * b, t2 = -s * x, u1 = s + y * y * a, px = P[k] + x * off, py = P[k + 1] + y * off,
      pz = P[k + 2] + z * off;
    let open = 0;
    for (let r = 0; r < D.length; r += 3) {
      const d = D[r], e = D[r + 1], f = D[r + 2];
      const h = hit(px, py, pz, d * t0 + e * b + f * x || 1e-9, d * t1 + e * u1 + f * y || 1e-9, d * t2 - e * y + f * z || 1e-9, far);
      open += h < 0 ? 1 : Math.pow(h / far, 1.2);
    }
    o[i] = open / rays;
  }
  return o;
}
