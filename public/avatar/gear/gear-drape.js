// Cloth that hangs: a small net of points falls, swings and is pushed away by legs and arms. The fine cloth follows it on the graphics
// card.
// The idea is the usual one in games: the first row is fixed to the body, every other point hangs on the one above it.
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const MOST = 128;
const A = [0, 0, 0], D = [0, 0, 0];

/** One point moved by its bones. rows: 12 numbers per bone. */
function bent(rows, x, y, z, B, o, out, q) {
  let a = 0, b = 0, c = 0;
  for (let k = 0; k < 4; k++) { const w = B[o + k * 2 + 1]; if (!w) continue; const m = B[o + k * 2] * 12;
    a += w * (rows[m] * x + rows[m + 1] * y + rows[m + 2] * z + rows[m + 3]);
      b += w * (rows[m + 4] * x + rows[m + 5] * y + rows[m + 6] * z + rows[m + 7]);
      c += w * (rows[m + 8] * x + rows[m + 9] * y + rows[m + 10] * z + rows[m + 11]); }
  out[q] = a; out[q + 1] = b; out[q + 2] = c;
}

/**
 * net: { cols, rows, closed, P, B, middle, things, stiff }. things are the limbs that push: { a, b, ra, rb, bone: [..], back }.
 * a and b are places at
 * rest, every one with its own bone.
 */
class Drape {
  constructor(net) { const n = net.cols * net.rows;
      Object.assign(this, { n, now: new Float32Array(n * 3), was: new Float32Array(n * 3), home: new Float32Array(n * 3),
          off: new Float32Array(MOST * 4), turn: new Float32Array(MOST * 4), on: false });
      this.ends = new Float32Array(net.things.length * 6); this.fit(net); }
  /** The same net, in another shape. */
  fit(net) { const { n } = this, was = this.net; this.net = net; this.span = null;
    if (was && this.on) for (const l of [this.now, this.was, this.top]) { // it goes along, instead of falling there
      for (let i = 0; i < l.length; i++) l[i] += net.P[i] - was.P[i];
    }
    this.drop = new Float32Array(n * 3); this.long = new Float32Array(n);
      for (let i = net.cols; i < n; i++) { for (let k = 0; k < 3;
          k++) this.drop[i * 3 + k] = net.P[i * 3 + k] - net.P[(i - net.cols) * 3 + k];
        this.long[i] = Math.hypot(...this.drop.subarray(i * 3, i * 3 + 3)); } }
  step(dt, rows, low, inner = null, turn = 0) {
    const { net, n, now, was, home, off, drop, long, ends } = this, C = net.cols, o = net.root * 12;
      for (let i = 0; i < n; i++) bent(rows, net.P[i * 3], net.P[i * 3 + 1], net.P[i * 3 + 2], net.B, i * 8, home, i * 3);
    net.things.forEach((t, i) => { bent(rows, ...t.a, t.ba, 0, ends, i * 6); bent(rows, ...t.b, t.bb, 0, ends, i * 6 + 3); });
    // which way the body faces: cloth hangs straight down, however far somebody leans
    let c = rows[o], s = rows[o + 8]; const l = Math.hypot(c, s) || 1; c /= l; s /= l; const fresh = !this.on || dt > 0.4;
    const passes = fresh ? 60 : Math.min(4, Math.ceil(dt * 120)), h = fresh ? 1 / 120 : Math.min(dt, 0.05) / (passes || 1);
      if (fresh) { now.set(home); was.set(home); this.on = true; }
    const mx = rows[o] * net.middle[0] + rows[o + 1] * net.middle[1] + rows[o + 2] * net.middle[2] + rows[o + 3],
      mz = rows[o + 8] * net.middle[0] + rows[o + 9] * net.middle[1] + rows[o + 10] * net.middle[2] + rows[o + 11],
      start = fresh ? null : this.top;
    // somebody is turned with the mouse: the cloth stays behind a little, and swings after them
    const by = fresh ? 0 : clamp(turn - this.turned, -0.25, 0.25) * 0.45; this.turned = turn;
    if (by) { const a = Math.cos(by), b = Math.sin(by);
      for (const l of [now, was]) for (let i = C; i < n; i++) {
          const q = i * 3, f = Math.floor(i / C) / (net.rows - 1), x = l[q] - mx, z = l[q + 2] - mz;
        l[q] += (x * a - z * b - x) * f; l[q + 2] += (x * b + z * a - z) * f; } }
    if (!fresh) this.top = now.slice(0, C * 3);
    for (let pass = 1; pass <= passes; pass++) { const t = pass / passes, keep = Math.exp(-h * (fresh ? 30 : 4.2));
      for (let i = 0; i < C * 3; i++) { now[i] = start ? mix(start[i], home[i], t) : home[i]; was[i] = now[i]; }
      for (let i = C; i < n; i++) { const q = i * 3, u = q - C * 3, f = Math.floor(i / C) / (net.rows - 1),
          pull = 1 - Math.exp(-h * mix(net.stiff ?? 60, (net.stiff ?? 60) * 0.3, f));
        const gx = now[u] + drop[q] * c - drop[q + 2] * s, gy = now[u + 1] + drop[q + 1], gz = now[u + 2] + drop[q] * s + drop[q + 2] * c;
          const a = [gx, gy, gz];
        for (let k = 0; k < 3; k++) { const v = (now[q + k] - was[q + k]) * keep; was[q + k] = now[q + k];
            now[q + k] += clamp(v, -0.06, 0.06); now[q + k] += (a[k] - now[q + k]) * pull; } }
      // neighbours stay together
      for (let r = 1; r < net.rows; r++) for (let k = 0; k < C - (net.closed ? 0 : 1); k++) {
          const i = (r * C + k) * 3, j = (r * C + (k + 1) % C) * 3;
          let dx = now[j] - now[i], dy = now[j + 1] - now[i + 1], dz = now[j + 2] - now[i + 2];
          const a = Math.hypot(dx, dy, dz) || 1, w = this.wide(r, k),
          e = a > w * 1.25 ? (a - w * 1.25) / a * 0.3 : a < w * 0.5 ? (a - w * 0.5) / a * 0.2 : 0; dx *= e; dy *= e; dz *= e; now[i] += dx;
          now[i + 1] += dy; now[i + 2] += dz; now[j] -= dx; now[j + 1] -= dy; now[j + 2] -= dz; }
      for (let i = C; i < n; i++) { const q = i * 3, u = q - C * 3;
        net.things.forEach((t, j) => { const e = j * 6, ax = ends[e], ay = ends[e + 1], az = ends[e + 2], bx = ends[e + 3] - ax,
              by = ends[e + 4] - ay, bz = ends[e + 5] - az,
              g = clamp(((now[q] - ax) * bx + (now[q + 1] - ay) * by + (now[q + 2] - az) * bz) / (bx * bx + by * by + bz * bz || 1)),
              x = ax + bx * g, y = ay + by * g, z = az + bz * g, r = mix(t.ra, t.rb, g);
          let dx = now[q] - x, dy = now[q + 1] - y, dz = now[q + 2] - z; const d = Math.hypot(dx, dy, dz);
          // out is away from the middle of the body, or to the back for a cape
          let ox, oz; if (t.back) { ox = s; oz = -c;
            } else { ox = now[q] - mx; oz = now[q + 2] - mz; const w = Math.hypot(ox, oz) || 1; ox /= w; oz /= w; }
          if (d >= r && !(t.back && dx * ox + dz * oz < 0 && d < r * 1.8)) return; const facing = (dx * ox + dz * oz) / (d || 1);
            if (facing < 0.35) { dx = ox; dz = oz; } dy = 0; const w = Math.hypot(dx, dy, dz) || 1; now[q] = x + dx / w * r;
            now[q + 1] = y + dy / w * r; now[q + 2] = z + dz / w * r; });
        if (inner) { // what hangs under it, like a skirt
          const M = inner.net, x = now[q] - mx, z = now[q + 2] - mz, far = Math.hypot(x, z) || 1,
            v = clamp((inner.now[1] - now[q + 1]) / (inner.now[1] - low - 0.02)) * (M.rows - 1);
          const a = ((Math.atan2(x * c + z * s, z * c - x * s) / 6.28318 + 1) % 1) * (M.closed ? M.cols : M.cols - 1),
            k = (Math.round(v) * M.cols + Math.round(a) % M.cols) * 3,
            r = Math.hypot(inner.now[k] - mx, inner.now[k + 2] - mz) + (net.over ?? 0.05);
          if (far < r && now[q + 1] < inner.now[1] + 0.05) { now[q] = mx + x / far * r; now[q + 2] = mz + z / far * r; } }
        const dx = now[q] - now[u], dy = now[q + 1] - now[u + 1], dz = now[q + 2] - now[u + 2], a = Math.hypot(dx, dy, dz) || 1,
          k = clamp(long[i] / a, 0.8, 1); now[q] = now[u] + dx * k; now[q + 1] = now[u + 1] + dy * k; now[q + 2] = now[u + 2] + dz * k;
        const top = now[u + 1] - long[i] * 0.55; if (now[q + 1] > top) now[q + 1] = top;
          if (now[q + 1] < low + 0.008) now[q + 1] = low + 0.008; } }
    if (fresh) { was.set(now); this.top = now.slice(0, C * 3); }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) off[i * 4 + k] = now[i * 3 + k] - home[i * 3 + k];
    // how much the cloth turned at every point, so the light on it follows
    for (let i = 0; i < n; i++) { const a = this.facing(home, i, A), b = this.facing(now, i, D),
        w = 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2], x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2],
        z = a[0] * b[1] - a[1] * b[0], m = 1 / (Math.hypot(x, y, z, w) || 1); const o = this.turn; o[i * 4] = x * m; o[i * 4 + 1] = y * m;
        o[i * 4 + 2] = z * m; o[i * 4 + 3] = w * m; }
  }
  facing(P, i, out) { const { cols: C, rows: R, closed
      } = this.net, r = Math.floor(i / C), k = i % C, a = (r * C + (closed ? (k + 1) % C : Math.min(k + 1, C - 1))) * 3,
      b = (r * C + (closed ? (k + C - 1) % C : Math.max(k - 1, 0))) * 3, c = (Math.min(r + 1, R - 1) * C + k) * 3,
      d = (Math.max(r - 1, 0) * C + k) * 3;
    const x = P[a] - P[b], y = P[a + 1] - P[b + 1], z = P[a + 2] - P[b + 2], u = P[c] - P[d], v = P[c + 1] - P[d + 1],
      w = P[c + 2] - P[d + 2]; out[0] = y * w - z * v; out[1] = z * u - x * w; out[2] = x * v - y * u;
      const l = Math.hypot(out[0], out[1], out[2]) || 1; out[0] /= l; out[1] /= l; out[2] /= l; return out; }
  wide(r, k) { const { net } = this, C = net.cols;
      this.span ??= Float32Array.from({ length: this.n
        }, (_, i) => { const a = i * 3, b = (Math.floor(i / C) * C + (i % C + 1) % C) * 3;
          return Math.hypot(net.P[a] - net.P[b], net.P[a + 1] - net.P[b + 1], net.P[a + 2] - net.P[b + 2]); }); return this.span[r * C + k];
    }
}

export { Drape, MOST, bent };
