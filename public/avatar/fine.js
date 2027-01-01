// Makes a mesh finer: every edge that's too long gets a point in the middle, on the curve its two ends describe.

/** Which edges get a point. long(p, q) says how long an edge may be. The mesh can change its shape afterwards: see finer(). */
export function refine(P, N, I, long) {
  const first = P.length / 3, between = [], A = Array.from(P), B = Array.from(N);
  const at = (X, i) => [X[i * 3], X[i * 3 + 1], X[i * 3 + 2]];
  for (let pass = 0; pass < 2; pass++) {
    const made = new Map(), out = [];
    const half = (a, b) => {
      const key = a < b ? a * 4e6 + b : b * 4e6 + a; let m = made.get(key); if (m !== undefined) return m;
      const p = at(A, a), q = at(A, b);
      if (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < long(p, q)) { made.set(key, -1); return -1; }
      m = A.length / 3; between.push(a, b); A.length += 3; B.length += 3; middle(A, B, a, b, m); made.set(key, m); return m;
    };
    for (let i = 0; i < I.length; i += 3) {
      const v = [I[i], I[i + 1], I[i + 2]], m = [half(v[0], v[1]), half(v[1], v[2]), half(v[2], v[0])], n = m.filter((q) => q >= 0).length;
      if (!n) { out.push(...v); continue; }
      if (n === 3) { out.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]); continue; }
      const s = n === 1 ? m.findIndex((q) => q >= 0) : (m.findIndex((q) => q < 0) + 1) % 3;
      const a = v[s], b = v[(s + 1) % 3], c = v[(s + 2) % 3], x = m[s], y = m[(s + 1) % 3];
      if (n === 1) out.push(a, x, c, x, b, c); else out.push(x, b, y, a, x, y, a, y, c);
    }
    I = out;
  }
  return { I: new Uint32Array(I), first, between: new Uint32Array(between) };
}

function middle(P, N, a, b, m) {
  a *= 3; b *= 3; m *= 3;
  const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
  const sharp = N[a] * N[b] + N[a + 1] * N[b + 1] + N[a + 2] * N[b + 2] < 0.2;
  const da = sharp ? 0 : (dx * N[a] + dy * N[a + 1] + dz * N[a + 2]) / 8, db = sharp ? 0 : (dx * N[b] + dy * N[b + 1] + dz * N[b + 2]) / 8;
  const x = N[a] + N[b], y = N[a + 1] + N[b + 1], z = N[a + 2] + N[b + 2], l = Math.hypot(x, y, z) || 1;
  for (let k = 0; k < 3; k++) P[m + k] = (P[a + k] + P[b + k]) / 2 + db * N[b + k] - da * N[a + k];
  N[m] = x / l; N[m + 1] = y / l; N[m + 2] = z / l;
}

/** Places and normals for the finer mesh, from those of the rough one. */
export function finer({ first, between }, P, N) {
  const n = first + between.length / 2, A = new Float32Array(n * 3), B = new Float32Array(n * 3); A.set(P); B.set(N);
  for (let i = 0; i < between.length; i += 2) middle(A, B, between[i], between[i + 1], first + i / 2);
  return { P: A, N: B };
}

/** Anything else that belongs to a point: `k` numbers each, halfway between. */
export function halfway({ first, between }, X, k) {
  const o = new Float32Array((first + between.length / 2) * k); o.set(X);
  for (let i = 0; i < between.length; i += 2) { const at = (first + i / 2) * k, a = between[i] * k, b = between[i + 1] * k;
    for (let c = 0; c < k; c++) o[at + c] = (o[a + c] + o[b + c]) / 2; }
  return o;
}

/** The bones for the new points: both ends together, the eight strongest. */
export function bonesBetween({ first, between }, J, W) {
  const n = first + between.length / 2, j = new Uint8Array(n * 8), w = new Float32Array(n * 8), sum = new Float32Array(256); j.set(J);
    w.set(W);
  for (let i = 0; i < between.length; i += 2) {
    const used = [];
    for (let e = 0; e < 2; e++) for (let k = 0, o = between[i + e] * 8; k < 8; k++) if (w[o + k]) { const b = j[o + k];
        if (!sum[b]) used.push(b); sum[b] += w[o + k]; }
    used.sort((a, b) => sum[b] - sum[a]); const top = used.slice(0, 8), all = top.reduce((s, b) => s + sum[b], 0), o = (first + i / 2) * 8;
    top.forEach((b, k) => { j[o + k] = b; w[o + k] = sum[b] / all; }); for (const b of used) sum[b] = 0;
  }
  return [j, w];
}
