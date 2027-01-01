// Finds what a ray hits, and how open a place is to the light (our own code).
export function tree(list) { // [{ v, tris: [a, b, c, ...] }]
  const T = []; for (const { v, tris } of list) for (let i = 0; i < tris.length; i += 3) T.push([0, 1, 2].flatMap((k) => { const o = tris[i + k] * 3; return [v[o], v[o + 1], v[o + 2]]; }));
  const n = T.length, mid = T.map((t) => [0, 1, 2].map((k) => (t[k] + t[k + 3] + t[k + 6]) / 3)), order = [...Array(n).keys()], nodes = [];
  const build = (a, b) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = a; i < b; i++) { const t = T[order[i]]; for (let k = 0; k < 9; k++) { if (t[k] < lo[k % 3]) lo[k % 3] = t[k]; if (t[k] > hi[k % 3]) hi[k % 3] = t[k]; } }
    const me = nodes.length; nodes.push(null); if (b - a <= 4) { nodes[me] = [...lo, ...hi, a, b, -1]; return me; }
    const d = [0, 1, 2].map((k) => hi[k] - lo[k]), x = d.indexOf(Math.max(...d)), part = order.slice(a, b).sort((p, q) => mid[p][x] - mid[q][x]); for (let i = a; i < b; i++) order[i] = part[i - a];
    const m = (a + b) >> 1; build(a, m); const r = build(m, b); nodes[me] = [...lo, ...hi, 0, 0, r]; return me; };
  build(0, n); const N = Float32Array.from(nodes.flat()), F = Float32Array.from(order.flatMap((i) => T[i])), stack = new Int32Array(64);
  /** How far it is to the first thing that way, or the last one with `last`. */
  return function hit(ox, oy, oz, dx, dy, dz, far, last = false) {
    let s = 0, best = last ? -1 : far; stack[s++] = 0; const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    while (s) { const o = stack[--s] * 9; const x1 = (N[o] - ox) * ix, x2 = (N[o + 3] - ox) * ix, y1 = (N[o + 1] - oy) * iy, y2 = (N[o + 4] - oy) * iy, z1 = (N[o + 2] - oz) * iz, z2 = (N[o + 5] - oz) * iz;
      const a = Math.max(Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)), b = Math.min(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2)); if (b < Math.max(a, 0) || a > (last ? far : best)) continue;
      if (N[o + 8] >= 0) { stack[s++] = N[o + 8]; stack[s++] = o / 9 + 1; continue; }
      for (let i = N[o + 6]; i < N[o + 7]; i++) { const t = i * 9, e1x = F[t + 3] - F[t], e1y = F[t + 4] - F[t + 1], e1z = F[t + 5] - F[t + 2], e2x = F[t + 6] - F[t], e2y = F[t + 7] - F[t + 1], e2z = F[t + 8] - F[t + 2];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-14) continue;
        const q = 1 / det, tx = ox - F[t], ty = oy - F[t + 1], tz = oz - F[t + 2], u = (tx * px + ty * py + tz * pz) * q; if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * q; if (v < 0 || u + v > 1) continue;
        const h = (e2x * qx + e2y * qy + e2z * qz) * q; if (h > 1e-5 && (last ? h > best && h < far : h < best)) best = h; } }
    return last ? best : best < far ? best : -1;
  };
}
const dirs = [...Array(56).keys()].map((i) => { const u = (i + 0.5) / 56, a = i * 2.39996, r = Math.sqrt(u); return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]; });
export function openness(hit, { P, N }, far = 0.25, off = 0.0012) {
  const n = P.length / 3, o = new Float32Array(n);
  for (let i = 0; i < n; i++) { const k = i * 3, [x, y, z] = [N[k], N[k + 1], N[k + 2]], s = z < 0 ? -1 : 1, a = -1 / (s + z), b = x * y * a, t = [1 + s * x * x * a, s * b, -s * x], u = [b, s + y * y * a, -y]; let open = 0;
    for (const d of dirs) { const w = [0, 1, 2].map((c) => d[0] * t[c] + d[1] * u[c] + d[2] * N[k + c]); const h = hit(P[k] + x * off, P[k + 1] + y * off, P[k + 2] + z * off, w[0] || 1e-9, w[1] || 1e-9, w[2] || 1e-9, far); open += h < 0 ? 1 : Math.min(1, (h / far) ** 1.2); }
    o[i] = open / dirs.length; }
  return o;
}
