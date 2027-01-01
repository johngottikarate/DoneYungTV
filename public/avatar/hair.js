// Grows hair on the head: clumps of strands that follow the way it's combed, each one a narrow strip (our own code).
const { sin, cos, min, max, abs, PI, hypot, atan2 } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(v, b)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t);
  };
const mix = (a, b, t) => a + (b - a) * t, norm = (v) => { const l = hypot(...v) || 1; return v.map((x) => x / l);
  }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** The head as how far it is from the middle to the skin, every way. */
export function skullOf(hit, c) {
  const W = 180, H = 90; let m = new Float32Array(W * H);
  const dir = (az, el) => [sin(az) * cos(el), sin(el), cos(az) * cos(el)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = dir(x / W * 2 * PI, (y / (H - 1) - 0.5) * PI);
      // never exactly along the seam at the back of the head
      m[y * W + x] = hit(...c, d[0] + 2.3e-4, d[1] || 1e-9, d[2] + 1.7e-4, 0.2, true); }
  for (let k = 0; k < 2; k++) { const o = m.slice();
      for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) { let s = 0;
        for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += m[(y + j) * W + (x + i + W) % W]; o[y * W + x] = s / 9; } m = o; }
  const radius = ([dx, dy, dz]) => { const u = ((atan2(dx, dz) / (2 * PI) + 1) % 1) * W,
      v = clamp(Math.asin(clamp(dy, -1, 1)) / PI + 0.5) * (H - 1), x = Math.floor(u), y = min(Math.floor(v), H - 2), a = u - x, b = v - y;
      const g = (i, j) => m[(y + j) * W + (x + i) % W]; return mix(mix(g(0, 0), g(1, 0), a), mix(g(0, 1), g(1, 1), a), b); };
  const on = (d, off = 0) => plus(c, d, radius(d) + off);
  const normal = (d) => { const t = norm(cross(abs(d[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], d)), u = cross(d, t), e = 0.03,
      p = on(norm(plus(d, t, e))), q = on(norm(plus(d, t, -e))), r = on(norm(plus(d, u, e))), s = on(norm(plus(d, u, -e)));
      const n = norm(cross(plus(p, q, -1), plus(r, s, -1))); return dot(n, d) < 0 ? n.map((v) => -v) : n; };
  return { c, dir, radius, on, normal, height: (p) => { const v = plus(p, c, -1), l = hypot(...v); return l - radius(v.map((k) => k / l));
      }, toward: (p) => norm(plus(p, c, -1)), line: HAIRLINE };
}
const line = (table) => (x) => { for (let i = 1; i < table.length; i++) if (x <= table[i][0]) {
      const [a, b] = [table[i - 1], table[i]], t = (x - a[0]) / (b[0] - a[0]); return mix(a[1], b[1], t * t * (3 - 2 * t)); }
    return table.at(-1)[1]; };
/** How low hair grows, in degrees up from the middle of the head, going around from the forehead to the back. */
export const HAIRLINE = line([[0, 31], [12, 31.5], [24, 33], [34, 32], [43, 26], [51, 16], [58, 4], [66, -9], [74, -12], [82, -6], [94, -2],
      [104, -8], [114, -20], [128, -30], [148, -37], [180, -39]]);

/** How far the neck, shoulders and clothes reach around the spine, so long hair lies on them. */
export function bodyOf(hit, c) {
  const W = 72, H = 64, TOP = c[1] - 0.06, STEP = 0.01, z0 = c[2] - 0.02; let m = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (x / W) * 2 * PI;
      m[y * W + x] = min(hit(0, TOP - y * STEP, z0, sin(a) || 1e-9, 1e-9, cos(a) || 1e-9, 0.34, true), 0.34);
      if (m[y * W + x] >= 0.339 || m[y * W + x] > 0.135) m[y * W + x] = 0.135; }
  for (let k = 0; k < 3; k++) { const o = m.slice();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, w = 0;
        for (let j = -2; j < 3; j++) for (let i = -1; i < 2; i++) { const q = y + j; if (q < 0 || q >= H) continue;
          s += m[q * W + (x + i + W) % W]; w++; } o[y * W + x] = max(m[y * W + x] * 0.985, s / w); } m = o; }
  return (p) => { const dx = p[0], dz = p[2] - z0, r = hypot(dx, dz) || 1e-6, v = (TOP - p[1]) / STEP; if (v < 0) return null;
      const y = min(Math.floor(v), H - 2), b = min(v - y, 1), u = ((atan2(dx, dz) / (2 * PI) + 1) % 1) * W, x = Math.floor(u), a = u - x,
      g = (i, j) => m[(y + j) * W + (x + i) % W]; const R = mix(mix(g(0, 0), g(1, 0), a), mix(g(0, 1), g(1, 1), a), b);
      return { out: [dx / r, 0, dz / r], gap: r - R }; };
}

export function grow(skull, style, body = null) {
  const rnd = random(style.seed ?? 7), out = { P: [], N: [], T: [], U: [], X: [], I: [] }, DEG = PI / 180, kit = { soft, mix, clamp, rnd };
  const at = (az, el) => skull.dir(az * DEG, el * DEG), crown = at(...(style.crown ?? [172, 62])),
    tie = style.tie ? at(...style.tie) : null, tiePoint = tie ? skull.on(tie, style.tieOff ?? 0.004) : null,
    line = (az) => skull.line(az) + (style.line ?? 0);
  const place = (many, tries, gapOf, extra, jitter) => { const cell = 0.06, grid = new Map(), list = [];
      const key = (x, y, z) => (x + 40) * 10000 + (y + 40) * 100 + z + 40;
    for (let i = 0; i < tries && list.length < many; i++) { const y = rnd() * 1.75 - 0.75, a = rnd() * 2 * PI; if (y > 1) continue;
        const r = Math.sqrt(1 - y * y), d = [sin(a) * r, y, cos(a) * r], az = abs(atan2(d[0], d[2])) / DEG, el = Math.asin(y) / DEG,
        edge = el - line(az) - (rnd() - 0.5) * jitter; if (edge < 0) continue;
      const root = { d, az, el, edge, side: Math.sign(d[0]) || 1, z: rnd(), ...extra
        }, gap = gapOf(root), q = d.map((v) => Math.floor(v / cell)); let near = false;
      for (let j = -1; j < 2 && !near; j++) for (let k = -1; k < 2 && !near; k++) for (let l = -1; l < 2 && !near;
          l++) for (const o of grid.get(key(q[0] + j, q[1] + k, q[2] + l)) ?? []) if (hypot(o.d[0] - d[0], o.d[1] - d[1],
            o.d[2] - d[2]) < gap) { near = true; break; }
      if (near) continue; const g = key(...q); if (!grid.has(g)) grid.set(g, []); grid.get(g).push(root); list.push(root); } return list; };
  const roots = place(style.count, style.count * 60, (r) => min(style.gap(r, kit) * (0.6 + 0.4 * rnd()), 0.06), {}, 4);
  // close to the head, so no skin shows between the locks
  const coat = style.coat === 0 ? [] : place(4000, 24000, () => 0.05, { coat: true }, 3);
  // along a parting, hair starts right at the line and lies flat to its own side, so only a thin line of skin shows
  if (style.part !== undefined) {
    for (let a = -18; a < 122; a += 0.8) {
      for (const side of [-1, 1]) {
        for (const far of [0.006, 0.02, 0.04, 0.065]) {
          const x = style.part + side * (far + (rnd() - 0.5) * 0.006), r = Math.sqrt(1 - x * x), turn = (90 - a + rnd() * 0.8) * DEG;
          const d = [x, sin(turn) * r, cos(turn) * r], az = abs(atan2(d[0], d[2])) / DEG, el = Math.asin(d[1]) / DEG;
          const edge = el - line(az);
          if (edge > 2 + far * 110 && d[2] > -0.35) roots.push({ d, az, el, edge, side: Math.sign(x) || 1, z: rnd(), parted: 1 - far * 9 });
        }
      }
    }
  }
  // which way hair runs over the head: away from the crown, to both sides of a parting, or toward a hair tie
  const flowOf = (d, n, s) => { let f; if (tie) f = plus(tie, d, -dot(tie, d));
      else { f = norm(plus(d, crown, -dot(d, crown)).map((v, k) => v * 1 - crown[k] * 0));
        f = norm(plus(d.map((v) => v * dot(d, crown)), crown, -1));
        if (style.part !== undefined && !s.fringe) { const on = soft(0.2, 0.6, d[1]) * soft(-0.3, 0.15, d[2]),
          w = Math.sign(d[0] - style.part) || 1; f = norm([0, 1, 2].map((k) => mix(f[k], [w, -0.15, -0.28][k], on))); } }
      f = norm(plus(f, s.comb ?? [0, 0, 0])); return norm(plus(f, n, -dot(f, n))); };
  const walk = (root, s, seed) => { const steps = s.steps ?? 9, step = s.length / steps;
      let p = skull.on(root.d, root.parted ? 0.0022 : -0.002), d = root.d, n = skull.normal(d); const pts = [p], up = [n];
      let way = s.radial ? norm(plus(n, flowOf(d, n, s), 0.25)) : norm(plus(n.map((v) => v * s.lift), flowOf(d, n, s)));
    for (let i = 1; i <= steps; i++) { const t = i / steps; p = plus(p, way, step); d = skull.toward(p); n = skull.normal(d);
        let h = skull.height(p), loose = s.hang ? soft(0.1, 0.45, t) * s.hang : 0; const low = d[1] < -0.45 || p[1] < skull.c[1] - 0.09;
      const want = s.high * (s.radial ? 1 : sin(PI * min(0.12 + t * (s.drop ?? 0.8), 1))) + 0.002,
        floor = s.hang ? 0.0025 + s.high * 0.55 : want * 0.55;
      if (tie && hypot(...plus(p, tiePoint, -1)) < step * 1.2) { pts.push(tiePoint.map((v, k) => v + (rnd() - 0.5) * 0.008)); up.push(n);
          while (pts.length <= steps) { pts.push(pts.at(-1)); up.push(n); } break; }
      if (!low && h < floor) { p = plus(p, n, floor - h); h = floor; }
      const wave = s.wave * sin(t * s.turns * 2 * PI + seed), sidew = norm(cross(way, n)), f = flowOf(d, n, s);
      if (s.radial) way = norm([0, 1, 2].map((k) => way[k] + sidew[k] * wave - (k === 1 ? s.fall * t : 0)));
      else if (s.hang) { const g = loose * (low ? 1 : 0.55), on = soft(0.45, 0.75, d[1]), // flat on top
            push = low ? 0 : clamp((want - h) * mix(30, 75, on), -mix(0.5, 1, on) * (1 - loose), 0.6);
          way = norm([0, 1, 2].map((k) => way[k] * 0.9 + (low ? 0 : f[k] * s.stiff * (1 - loose * 0.6)) + n[k] * push + sidew[k] * wave +
              (k === 1 ? -g * 0.9 : 0))); }
      else { way = norm([0, 1, 2].map((k) => way[k] + f[k] * s.stiff + n[k] * clamp((want - h) * 40, -0.6, 0.6) +
              sidew[k] * wave - (k === 1 ? s.fall * t : 0)));
          if (h < 0.06 && dot(way, n) < -0.15) way = norm(plus(way, n, -dot(way, n) - 0.1)); }
      if (s.hang && p[1] > skull.c[1] - 0.15) {
          const az = abs(atan2(d[0], d[2])) / DEG, el = Math.asin(clamp(d[1], -1, 1)) / DEG,
          over = (1 - soft(56, 74, az)) * soft(2, 12, line(az) - el);
          if (over > 0) { const w = Math.sign(root.d[0] - (style.part ?? 0)) || 1;
            way = norm(plus(way, [w * 0.75, -0.1, -0.5], over * 0.7)); if (h < 0.012) p = plus(p, d, (0.012 - h) * over); } }
      let face = n; const b = body && body(p);
        if (b && s.hang) { const need = 0.006 + 0.012 * (root.z);
          if (b.gap < need) { p = plus(p, b.out, need - b.gap); const into = dot(way, b.out);
            if (into < 0) way = norm(plus(way, b.out, -into)); } const front = root.d[2] > (s.split ?? 0.05) ? 1 : -1;
          if (p[1] < skull.c[1] - 0.06 && abs(b.out[0]) > 0.45) { const side = norm(cross([0, 1, 0], b.out));
            way = norm(plus(way, side, 0.42 * (side[2] * front > 0 ? 1 : -1))); } if (low) face = norm(plus(b.out, n, 0.3)); }
      pts.push(p); up.push(face); }
    if (s.ripple) { const c = s.ripple, side0 = pts.map((q,
            i) => norm(cross(norm(plus(pts[min(i + 1, steps)], pts[max(i - 1, 0)], -1)), up[i]))), base = pts.map((q) => q);
        for (let i = 1; i < pts.length; i++) { const t = i / steps, a = t * c.turns * 2 * PI + seed * 5, r = c.size * soft(0.12, 0.55, t);
          pts[i] = plus(plus(base[i], side0[i], sin(a) * r), up[i], (cos(a) + 1) * r * 0.45); } }
    if (s.curl) { const c = s.curl, phase = seed * 7;
        for (let i = 1; i < pts.length; i++) { const t = i / steps, along = norm(plus(pts[i], pts[i - 1], -1)),
          u = norm(cross(along, up[i])), w = norm(cross(u, along)), a = t * c.turns * 2 * PI + phase, r = c.size * soft(0, 0.25, t);
          pts[i] = plus(plus(pts[i], u, cos(a) * r), w, sin(a) * r); } }
    return { pts, up }; };
  // `skip`: how much of a root to leave out, as roots fade in
  const strip = (pts, up, s, { id = rnd(), skip = 0, kind = Math.floor(rnd() * 4), deepAt = null } = {}) => {
      const steps = pts.length - 1, tilt = (rnd() - 0.5) * (s.tilt ?? 0.9), first = out.P.length / 3;
    pts.forEach((q, i) => { const t = i / steps, a = pts[max(i - 1, 0)], b = pts[min(i + 1, steps)], along = norm(plus(b, a, -1)),
          flat = norm(cross(along, up[i])), nn = norm(cross(flat, along)),
          w = s.width * (0.55 + 0.45 * sin(PI * min(t * 1.5 + 0.15, 1))) * (1 - 0.45 * soft(0.55, 1, t)), g = tilt + t * (s.twist ?? 0),
          ca = cos(g), sa = sin(g), across = norm([0, 1, 2].map((k) => flat[k] * ca + nn[k] * sa)), face = norm(cross(across, along));
      for (const e of [-1, 1]) { out.P.push(...plus(q, across, e * w / 2));
          out.N.push(...norm([0, 1, 2].map((k) => face[k] * 0.4 + across[k] * e * 0.4 + up[i][k]))); out.T.push(...along);
          out.U.push((kind + (e + 1) / 2 * 0.94 + 0.03) / 4, t);
          out.X.push(id, deepAt ?? clamp(skull.height(q) / (style.deep ?? 0.03)), mix(skip, 1, t),
            skip ? 1 : mix(s.dense ?? 1, 1, s.hang || s.radial ? soft(0.03, 0.22, t) : 0)); }
      if (i) { const k = first + i * 2; out.I.push(k - 2, k - 1, k, k, k - 1, k + 1); } }); };
  // Big locks first: every strip belongs to one and is drawn toward its middle on the way to the tip, loose hairs aren't.
  const middles = []; for (const q of [...roots].sort((a, b) => a.z - b.z)) if (!middles.some((m) => hypot(m.d[0] - q.d[0], m.d[1] - q.d[1],
          m.d[2] - q.d[2]) < style.lock * 2.1 * (0.75 + 0.5 * q.z))) middles.push(q);
  for (const m of middles) { m.s = style.strand(m, rnd, kit); m.seed = rnd() * 100; m.path = walk(m, m.s, m.seed).pts; }
  for (const root of [...coat, ...roots]) {
    const own = root.coat ? { steps: 3, length: 0.02, lift: 0.1, high: 0.003, comb: tie ? [0, 0, 0] : [0, -0.15, -0.5], stiff: 0.5,
        fall: 0.05, wave: 0, turns: 1, width: 0.014, tilt: 0.3, free: 2, dense: mix(0.1, 1, soft(0, 11, root.edge)), ...style.coat
      } : style.strand(root, rnd, kit); let m = middles[0], best = 9;
      for (const q of middles) { const g = hypot(q.d[0] - root.d[0], q.d[1] - root.d[1], q.d[2] - root.d[2]);
        if (g < best) { best = g; m = q; } }
    const free = rnd() < (own.free ?? 0.1), s = free ? own :
      { ...own, length: own.length * 0.45 + m.s.length * 0.55, high: own.high * 0.4 + m.s.high * 0.6, turns: m.s.turns }, { pts, up
      } = walk(root, s, free ? rnd() * 100 : m.seed + (rnd() - 0.5) * 0.9), steps = pts.length - 1,
      hold = free ? 0 : (s.hold ?? 0.5) * (0.6 + 0.6 * rnd());
    for (let i = 1; i <= steps; i++) { const t = i / steps, g = t * (m.path.length - 1), j = min(Math.floor(g), m.path.length - 2),
        to = plus(m.path[j], plus(m.path[j + 1], m.path[j], -1), g - j); pts[i] = plus(pts[i], plus(to, pts[i], -1), hold * t ** 1.4); }
    // nothing hangs across the eyes, nose or mouth, unless it's a fringe
    if (!s.fringe && (s.hang || s.curl) && pts.some((q, i) => { if (i < 2) return false;
            const d = skull.toward(q), az = abs(atan2(d[0], d[2])) / DEG;
            const low = skull.c[1] - q[1];
            if (s.hang && low > 0.12 && low < 0.24 && q[2] > skull.c[2] - 0.015 && abs(q[0]) < 0.079) return true;
            return d[2] > 0 && q[1] > skull.c[1] - 0.17 && az < 54 && Math.asin(clamp(d[1], -1, 1)) / DEG < line(az) - (s.hang ? 9 : 7);
          })) continue;
    strip(pts, up, root.parted ? { ...s, width: s.width * 0.55, tilt: 0.2 } : s, { skip: root.parted ? 0.022 : 0 });
  }
  if (style.tail) style.tail({ tie, tiePoint, skull, body, rnd, strip, kit, norm, plus, cross, dot });
  return { ...Object.fromEntries(Object.entries(out).map(([k, v]) => [k, k === 'I' ? new Uint32Array(v) : new Float32Array(v)])),
    locks: middles.map((m) => m.path) };
}
const topOf = (az, el, edge) => max(soft(34, 56, el) * (1 - 0.4 * soft(115, 170, az)),
    (0.35 + 0.65 * soft(0, 9, edge)) * (1 - soft(34, 52, az)));
const fray = (edge, low = 0.22) => edge < 9 ? mix(low, 0.97, soft(0, 9, edge)) : 1;
/** Short at the sides, longer on top: most short cuts are this with other numbers. */
const short = ({ count = 4600, top: T = 0.08, sides = 0.02, lift = 0.7, front: F = 1.1, high = 0.018, comb, wave = 0.13, curl,
      width = 0.0125, free = 0.12, crown, lock = 0.17, hold = 0.62, deep = 0.035, seed, sideHigh = 0.0035
    }) => ({ count, deep, lock, seed, crown,
  gap: ({ az, el, edge }) => mix(0.026, 0.05, topOf(az, el, edge)) * mix(0.62, 1, soft(1, 12, edge)) * mix(1, 0.72,
      soft(45, 62, el) * soft(90, 140, az)) * mix(1, 0.6,
      soft(22, 32, el) * (1 - soft(52, 66, el)) * soft(30, 42, az) * (1 - soft(80, 100, az))),
  strand({ az, el, edge, side }, rnd) { const top = topOf(az, el, edge), front = top * (1 - soft(25, 70, az)), line = soft(0, 9, edge),
      r = rnd();
    return { steps: curl ? 9 : top > 0.35 ? 9 : 4,
        length: mix(mix(sides * 0.7, sides, line), mix(T * 0.62, T, line), top) * mix(0.75, 1.15, rnd()),
        lift: mix(0.16, lift, top) + front * F, high: mix(sideHigh, high, top) + front * high * 0.9 * r + r * 0.008 * top,
        comb: comb({ top, front, side, az, el }),
      hold: mix(0.25, hold, top), free: mix(0.5, free, top), stiff: 0.5, fall: 0.08, wave: wave * top + 0.04, turns: 0.7 + rnd() * 0.6,
        width: mix(0.0062, width, top) * mix(0.8, 1.25, rnd()) * mix(0.75, 1, line), drop: 0.72, tilt: mix(0.5, 1, top), dense: fray(edge),
        curl: curl && { size: curl.size * mix(0.5, 1.1, rnd()) * mix(0.4, 1, top),
          turns: curl.turns * mix(0.8, 1.2, rnd()) * mix(0.5, 1, top) } }; } });
/** Falls down past the ears: over the shoulders or to the jaw. */
const long = ({ count = 2300, length, part = 0, fringe = 0, wave = 0.03, turns = 1.5, curl, ripple, high = 0.012, seed, lock = 0.2,
      hold = 0.45, back = 0, width = 0.019, steps = 15 }) => ({ count, deep: 0.05, lock, seed, part,
  gap: ({ d, az, el, edge }) => (abs(d[0] - part) < 0.13 && d[2] > -0.2 && el > 25 ? 0.5 : 1) * mix(0.05, 0.062,
      soft(20, 70, el)) * mix(0.7, 1, soft(0, 10, edge)) * (fringe && az < 44 && el > 24 ? 0.68 : 1) * (az < 75 && edge < 14 ? 0.85 : 1),
  strand({ d, az, el, edge, side, parted }, rnd) { const line = soft(0, 8, edge), bang = fringe && az < 42 && el > 26 && el < 74, r = rnd();
      const near = Math.exp(-(((d[0] - part) / 0.16) ** 2)) * soft(0.4, 0.7, d[1]) * soft(-0.3, 0.2, d[2]);
    if (bang) return { steps: 8, fringe: true, length: fringe * mix(0.85, 1.1, r) + (el - 31) / 57 * 0.06, lift: 0.45, high: 0.011,
        comb: [side * 0.12, -0.5, 1.5], stiff: 0.55, fall: 0.5, wave: 0.03, turns: 1, width: 0.0125, drop: 0.75, tilt: 0.35, free: 0.25,
        hold: 0.25, dense: 1 };
    return { steps, hang: 1, length: length * mix(0.9, 1.06, r) * (1 - 0.42 * soft(8, 38, -el) * (length < 0.3 ? 1 : 0.5)) +
        (el > 20 ? (el - 20) / 70 * 0.07 : 0), lift: parted ? 0.1 : 0.25 - near * 0.1,
        high: high * mix(0.35, 1, soft(5, 40, el)) * mix(0.8, 1.2, rnd()) * (1 - 0.6 * near),
        comb: [0, -0.1, (az < 70 ? -0.25 : 0) - back], stiff: 0.5, fall: 0.3, wave, turns: turns * mix(0.8, 1.2, rnd()),
        width: width * mix(0.8, 1.25, rnd()) * mix(0.6, 1, line), tilt: 0.45, free: 0.12, hold, dense: fray(edge, 0.35),
        ripple: ripple && { size: ripple.size * mix(0.7, 1.2, rnd()), turns: ripple.turns
        }, curl: curl && { size: curl.size * mix(0.6, 1.2, rnd()), turns: curl.turns * mix(0.85, 1.15, rnd()) } }; } });
/** Pulled back to a tie, with a tail or a bun. */
const tied = ({ tie, length = 0.3, bun = 0, seed, wave = 0.02, loose = 0
    }) => ({ count: 3000, deep: 0.02, lock: 0.14, tie, tieOff: bun ? 0.006 : 0.012, seed, coat: { comb: [0, 0, 0], length: 0.03 },
  gap: () => 0.036, strand({ edge, d }, rnd) {
      const T = Math.acos(clamp(dot(d, norm([0, 0, 0].map((_, k) => [sin(tie[0] * PI / 180) * cos(tie[1] * PI / 180),
                  sin(tie[1] * PI / 180), cos(tie[0] * PI / 180) * cos(tie[1] * PI / 180)][k]))), -1, 1));
      return { steps: 9, length: max(T * 0.118, 0.01), lift: 0.06, high: 0.0055 + rnd() * 0.0035, stiff: 0.6, fall: 0, wave: loose,
        turns: 1, width: 0.0125 * mix(0.8, 1.2, rnd()), tilt: 0.25, free: 0.15, hold: 0.3, dense: fray(edge, 0.3) }; },
  tail({ tie, tiePoint, skull, body, rnd, strip, norm, plus, cross, dot }) {
      const side = norm(cross([0, 1, 0], tie)), up = norm(cross(tie, side));
    if (bun) { const c = plus(tiePoint, tie, bun * 0.55);
        for (let i = 0; i < 620; i++) { const a = rnd() * 2 * PI, tip = (rnd() - 0.5) * 1.5,
          ax = norm([0, 1, 2].map((k) => tie[k] * cos(tip) + (side[k] * cos(a) + up[k] * sin(a)) * sin(tip))),
          u = norm(cross(ax, abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(ax, u), from = rnd() * 2 * PI, span = 1.2 + rnd() * 1.4,
          lat = (rnd() - 0.5) * 1.5, R = bun * (0.86 + 0.16 * rnd()), pts = [], ups = [];
          for (let k = 0; k <= 9; k++) { const g = from + span * k / 9,
            n = norm([0, 1, 2].map((j) => (u[j] * cos(g) + v[j] * sin(g)) * cos(lat) + ax[j] * sin(lat)));
            pts.push(plus(c, n, R + 0.0015 * sin(g * 3 + a))); ups.push(n); }
          strip(pts, ups, { width: 0.012, tilt: 0.35 }, { deepAt: 0.5 + rnd() * 0.5 }); } return; }
    for (let i = 0; i < 620; i++) { const a = rnd() * 2 * PI, r = Math.sqrt(rnd()),
        off = [0, 1, 2].map((k) => (side[k] * cos(a) + up[k] * sin(a)) * r), steps = 15, L = length * mix(0.72, 1.08, rnd()),
        step = L / steps, pts = [], ups = [], ph = rnd() * 0.8 + 1;
        let p = plus(tiePoint, off, 0.0085), way = norm(plus(plus(tie.map((v) => v * 1.1), tie[1] > 0.7 ? [0, 0.1, -1.1] : up, 0.55), off,
            0.18)); const n0 = norm(plus(off, tie, 0.3));
      for (let k = 0; k <= steps; k++) { const t = k / steps; pts.push(plus(p, off, 0.03 * sin(PI * min(t * 0.85 + 0.05, 1))));
          ups.push(n0); p = plus(p, way, step); way = norm(plus(way, [sin(t * 5 + ph) * wave, -0.52, 0]));
          { const q = skull.toward(p), h = skull.height(p);
            if (h < 0.022 && p[1] > skull.c[1] - 0.1) { p = plus(p, q, 0.022 - h); const into = dot(way, q);
              if (into < 0) way = norm(plus(way, q, -into)); way = norm(plus(way, [0, 0, -0.35])); } } const b = body && body(p);
          if (b && b.gap < 0.03) { p = plus(p, b.out, 0.03 - b.gap); const into = dot(way, b.out);
            if (into < 0) way = norm(plus(way, b.out, -into)); } }
      strip(pts, ups, { width: 0.016, tilt: 0.5 }, { deepAt: 0.35 + 0.65 * r }); } } });
/** Curls that stand out all around. */
const round = ({ count = 4200, length, size = 0.006, turns = 4, seed, sides = 1, fall = 0.05
    }) => ({ count, deep: length * 0.8, lock: 0.1, seed, gap: ({ edge }) => 0.04 * mix(0.75, 1, soft(0, 10, edge)),
  strand({ az, el, edge }, rnd) { const line = soft(0, 14, edge), s = mix(sides, 1, soft(10, 45, el));
      return { steps: 11, radial: true, length: length * s * mix(0.6, 1, line) * mix(0.8, 1.12, rnd()), lift: 1, high: length, stiff: 0,
        fall, wave: 0.12, turns: 1 + rnd(), width: 0.0135 * mix(0.8, 1.2, rnd()), tilt: 3, free: 0.3, hold: 0.25, dense: fray(edge, 0.35),
        curl: { size: size * mix(0.7, 1.2, rnd()) * s, turns: turns * mix(0.8, 1.2, rnd()) } }; } });
const over = (w) => ({ top, front, side, az, el
    }) => [w * top * (side * w < 0 ? mix(1, 0.25, soft(34, 48, az) * (1 - soft(40, 58, el))) : 1), 0.1 * front - 0.35 * (1 - top),
    -0.55 * front - (az > 50 ? 0.5 : 0.15) * (1 - top)];
const back = ({ top, az }) => [0, -0.3 * (1 - top), -1.5 * top - 0.5 * (1 - top)];
const ahead = (w = 1) => ({ top, az, side }) => [side * 0.1 * top, -0.1, top * 1.5 * w * (1 - soft(60, 120, az)) - (1 - top) * 0.2];
export const STYLES = {
  swept: short({ comb: over(1.1) }),
  buzz: { count: 5200, deep: 0.006, lock: 0.1, gap: () => 0.026,
      strand: ({ edge }, rnd) => ({ steps: 2, length: 0.0075 * mix(0.8, 1.2, rnd()), lift: 0.9, high: 0.004, stiff: 0.2, fall: 0, wave: 0,
          turns: 1, width: 0.0065, tilt: 1, free: 2, dense: fray(edge, 0.2) * 0.9 }) },
  fringe: short({ top: 0.085, lift: 0.4, front: 0.15, high: 0.016, comb: ahead(1), wave: 0.16, free: 0.07, hold: 0.7, lock: 0.2, seed: 12
      }),
  slick: short({ top: 0.105, lift: 0.5, front: 0.5, high: 0.013, crown: [0, 12], comb: ({ top }) => [0, -0.35 * (1 - top), -0.25],
        wave: 0.035, free: 0.03, hold: 0.5, lock: 0.24, sides: 0.018, seed: 4 }),
  quiff: short({ top: 0.076, lift: 0.8, front: 1.25, high: 0.023, crown: [0, 12],
        comb: ({ top, side }) => [0.45 * top, -0.35 * (1 - top), -0.2], wave: 0.06, free: 0.05, hold: 0.72, lock: 0.26, deep: 0.05, seed: 21
      }),
  curls: short({ count: 5000, top: 0.075, lift: 1.1, front: 0.3, high: 0.03, comb: ahead(0.5), wave: 0.15, curl: { size: 0.0065, turns: 2.6
        }, deep: 0.045, hold: 0.45, sides: 0.022, sideHigh: 0.006, seed: 9 }),
  afro: round({ length: 0.064, size: 0.005, turns: 5 }),
  shortafro: round({ length: 0.03, size: 0.0035, turns: 3, count: 5200, sides: 0.5 }),
  bigcurls: { ...long({ length: 0.24, part: 0.1, count: 2500, curl: { size: 0.011, turns: 4.5
          }, high: 0.03, wave: 0.08, steps: 20, width: 0.015, hold: 0.5, lock: 0.24, seed: 5 }) },
  straight: long({ length: 0.36, part: 0.05 }),
  wavy: long({ length: 0.34, part: -0.22, ripple: { size: 0.0125, turns: 2.6 }, steps: 20, high: 0.02, hold: 0.6, lock: 0.25, seed: 3 }),
  bob: long({ length: 0.125, part: 0.05, fringe: 0.046, steps: 11, high: 0.014, hold: 0.3, seed: 8 }),
  lob: long({ length: 0.19, part: -0.25, steps: 14, ripple: { size: 0.009, turns: 1.4 }, high: 0.018, seed: 15 }),
  mane: long({ length: 0.17, part: 0.15, steps: 14, ripple: { size: 0.011, turns: 1.5
        }, high: 0.02, back: 0.9, hold: 0.6, lock: 0.24, seed: 17 }),
  ponytail: tied({ tie: [180, 30], length: 0.3 }),
  highpony: tied({ tie: [180, 58], length: 0.36, seed: 3 }),
  bun: tied({ tie: [180, 38], bun: 0.036 }),
  manbun: tied({ tie: [180, 56], bun: 0.027, seed: 5 }),
};
