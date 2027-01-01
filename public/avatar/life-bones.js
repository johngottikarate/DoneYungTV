// The skeleton, the math of turning, and how keys over time are read. Used by life.js and emotes.js.

// ---- the bones we move. Every other bone of default.mhskel follows one of these ----
const TREE = ['root', 'spine05<root', 'spine04<spine05', 'spine03<spine04', 'spine02<spine03', 'spine01<spine02', 'neck01<spine01',
    'neck02<neck01', 'neck03<neck02', 'head<neck03', 'eye.*<head',
  'clavicle.*<spine01', 'shoulder01.*<clavicle.*', 'upperarm01.*<shoulder01.*', 'upperarm02.*<upperarm01.*', 'lowerarm01.*<upperarm02.*',
    'lowerarm02.*<lowerarm01.*', 'wrist.*<lowerarm02.*',
  ...[1, 2, 3, 4].map((i) => `metacarpal${i}.*<wrist.*`),
    ...[1, 2, 3, 4, 5].flatMap((f) => [`finger${f}-1.*<${f === 1 ? 'wrist' : 'metacarpal' + (f - 1)}.*`, `finger${f}-2.*<finger${f}-1.*`,
        `finger${f}-3.*<finger${f}-2.*`]),
  'pelvis.*<root', 'upperleg01.*<pelvis.*', 'upperleg02.*<upperleg01.*', 'lowerleg01.*<upperleg02.*', 'lowerleg02.*<lowerleg01.*',
    'foot.*<lowerleg02.*', 'toe3-1.*<foot.*'];
const flat = TREE.flatMap((t) => t.includes('*') ? ['L', 'R'].map((s) => t.replaceAll('*', s)) : [t]).map((t) => t.split('<'));
export const BONES = flat.map(([n]) => n);
export const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
export const PARENT = Int16Array.from(flat.map(([, p]) => p ? B[p] : -1));
/** The bone of ours that a bone of default.mhskel goes along with. */
export const follows = (name, parentOf) => { let n = name; if (/^toe/.test(n)) n = 'toe3-1' + n.slice(-2);
    while (!(n in B)) n = parentOf(n); return B[n]; };

// ---- small math ----
const RAD = Math.PI / 180, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t,
  ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, step = (a, b, v) => ease((v - a) / (b - a));
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  times = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len = (a) => Math.sqrt(dot(a, a)), norm = (a) => times(a, 1 / (len(a) || 1)),
  blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const ONE = [0, 0, 0, 1];
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const back = (q) => [-q[0], -q[1], -q[2], q[3]],
  qnorm = (q) => { const l = 1 / (Math.hypot(q[0], q[1], q[2], q[3]) || 1); return [q[0] * l, q[1] * l, q[2] * l, q[3] * l]; };
const spin = (q, v) => { const x = q[1] * v[2] - q[2] * v[1], y = q[2] * v[0] - q[0] * v[2], z = q[0] * v[1] - q[1] * v[0], w = q[3];
    return [v[0] + 2 * (w * x + q[1] * z - q[2] * y), v[1] + 2 * (w * y + q[2] * x - q[0] * z), v[2] + 2 * (w * z + q[0] * y - q[1] * x)];
  };
const round = (axis, a) => { const s = Math.sin(a / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)]; };
/** Degrees: pitch (+ is forward), yaw (+ is to their left), roll (+ lifts their left side). */
const turned = (p, y, r) => qmul(round([0, 1, 0], y * RAD), qmul(round([1, 0, 0], p * RAD), round([0, 0, 1], r * RAD)));
const part = (q, f) => { if (q[3] < 0) q = [-q[0], -q[1], -q[2], -q[3]]; const s = Math.hypot(q[0], q[1], q[2]); if (s < 1e-6) return ONE;
    const a = 2 * Math.atan2(s, q[3]); return round([q[0] / s, q[1] / s, q[2] / s], a * f); };
const from = (a, b) => { const d = dot(a, b);
    if (d < -0.9999) return round(norm(cross(a, Math.abs(a[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0])), Math.PI); const c = cross(a, b);
    return qnorm([c[0], c[1], c[2], 1 + d]); };
function axes(x, y) { // the turn that brings world x and y to these two (y is made square to x)
  x = norm(x); const z = norm(cross(x, y)); y = cross(z, x); const t = x[0] + y[1] + z[2]; let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4];
    } else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
      q = [s / 4, (x[1] + y[0]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
      q = [(x[1] + y[0]) / s, s / 4, (y[2] + z[1]) / s, (z[0] - x[2]) / s];
    } else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (y[2] + z[1]) / s, s / 4, (x[1] - y[0]) / s]; }
    return q; }
const twist = (q, axis) => { let a = 2 * Math.atan2(q[0] * axis[0] + q[1] * axis[1] + q[2] * axis[2], q[3]);
    return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
const joins = (v, free) => Math.sign(v) * Math.max(0, Math.abs(v) - free); // small looks are eyes only
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const drift = (t, s) => (Math.sin(t * 0.61 + s * 5.1) + 0.6 * Math.sin(t * 1.07 + s * 9.7) + 0.35 * Math.sin(t * 1.83 + s * 2.3)) / 1.95;

// ---- reading keys ----
/**
 * Every number eases into its outer points and runs on through the ones between them, without ever shooting past a key (Fritsch and
 * Carlson).
 */
function track(rows) { rows.sort((a, b) => a[0] - b[0]);
    const n = rows.length, w = rows[0].length - 1, T = Float32Array.from(rows, (r) => r[0]), V = new Float32Array(n * w),
    M = new Float32Array(n * w);
  rows.forEach((r, i) => V.set(r.slice(1), i * w));
  for (let c = 0; c < w; c++) for (let i = 1; i < n - 1; i++) {
      const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], a = (V[i * w + c] - V[(i - 1) * w + c]) / h0,
      b = (V[(i + 1) * w + c] - V[i * w + c]) / h1; if (a * b > 0) M[i * w + c] = 3 * (h0 + h1) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b); }
  return { T, V, M, w, n }; }
function read({ T, V, M, w, n }, t, out, o) { if (t <= T[0] || n === 1) { for (let c = 0; c < w; c++) out[o + c] = V[c]; return; }
    if (t >= T[n - 1]) { for (let c = 0; c < w; c++) out[o + c] = V[(n - 1) * w + c]; return; }
  let i = 0; while (T[i + 1] < t) i++; const h = T[i + 1] - T[i], x = (t - T[i]) / h, x2 = x * x, x3 = x2 * x, a = 2 * x3 - 3 * x2 + 1,
    b = (x3 - 2 * x2 + x) * h, c1 = 3 * x2 - 2 * x3, d = (x3 - x2) * h, p = i * w, q = p + w;
    for (let c = 0; c < w; c++) out[o + c] = V[p + c] * a + M[p + c] * b + V[q + c] * c1 + M[q + c] * d; }

export { RAD, clamp, mix, ease, step, add, sub, times, dot, cross, len, norm, blend, ONE, qmul, back, qnorm, spin, round, turned, part,
    from, axes, twist, joins, hash, drift, track, read };
