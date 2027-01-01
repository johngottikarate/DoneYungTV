// The drops that fall from the sword.
import { clamp, mix, random, soft } from './gear-kit.js';

const put = (m, p) => [0, 1, 2].map((k) => m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k]);
/** The drops of one piece. Everything happens in the person's own space, so they fall straight down whatever the hand does. */
class Drips {
  constructor(d) { Object.assign(this, { d, list: [], rnd: random(3), next: new Map() }); }
  step(dt, m, low, wild) { const { d, rnd } = this, two = soft(0.15, 0.5, wild), tip = d.from.map((v, i) => mix(v, d.wide[i], two)),
      from = [[tip, 1.6], ...d.others.map((p) => [p, 0.55]),
        ...d.arms.map((p, i) => [p, wild > 0.8 ? 0.45 : 0])].map(([p, w], id) => ({ id, w, p: put(m, p) })),
      floor = Math.min(...from.filter((f) => f.w).map((f) => f.p[1]));
    // a swing throws the drops
    for (const f of from) { const w = this.was?.[f.id];
        f.v = w && dt > 0 ? f.p.map((v, i) => clamp((v - w[i]) / dt, -4, 4) * 0.7) : [0, 0, 0]; f.fast = Math.hypot(...f.v); }
      this.was = from.map((f) => f.p);
    for (const f of from) { f.w *= f.id > d.others.length ? 1 : Math.exp(-(f.p[1] - floor) / 0.06);
        if (d.amount < 0.02 || f.w < 0.08 || this.list.length > 11 || this.list.some((q) => q.at === f.id)) continue;
        const wait = (this.next.get(f.id) ?? rnd() * 0.4) - dt * f.w; this.next.set(f.id, wait); if (wait > 0) continue;
        this.next.set(f.id, mix(1.5, 0.05, d.amount) * (0.5 + rnd()));
        this.list.push({ at: f.id, age: 0, r: d.size * mix(0.75, 1.15, rnd()) * mix(0.85, 1.2, d.amount), L: 0, v: 0 }); }
    for (const q of [...this.list]) { q.age += dt; const f = from[q.at];
      if (q.at !== null) { q.p = f.p; const grow = soft(0, 0.9, q.age), r = q.r * (0.35 + 0.65 * grow); q.now = r;
          if (q.age < 0.9) q.L = r * mix(0.9, 2.1, grow); else { q.v += dt * mix(0.28, 1.9, clamp((q.L - q.r * 2) / 0.05)); q.L += q.v * dt;
          } q.neck = q.r * 0.5 * Math.exp(-Math.max(q.L - q.r * 2, 0) / 0.016) * soft(0.1, 0.9, q.age) + 0.0004;
        if (q.L > q.r * 2 + 0.062 || f.w < 0.02 || (f.fast > 1.3 && q.age > 0.15)) {
            this.list.push({ at: null, p: [f.p[0], f.p[1] - q.L * 0.42, f.p[2]], side: f.v[0] * 0.8, ahead: f.v[2] * 0.8, r: q.r * 0.3,
                now: q.r * 0.3, v: q.v * 0.4 - f.v[1] * 0.8, age: 0, L: q.r * 0.6 }); q.p = [...f.p]; q.p[1] -= q.L - q.r * 2;
            q.L = q.r * 2; q.at = null; q.age = 0; q.side = f.v[0]; q.ahead = f.v[2]; q.v -= f.v[1]; } }
      else if (q.burst === undefined) { q.v += 7.5 * dt;
          q.p = [q.p[0] + (q.side ?? 0) * dt, q.p[1] - q.v * dt, q.p[2] + (q.ahead ?? 0) * dt];
          if (q.p[1] - q.L < low + 0.001) { q.p[1] = low + q.L; q.burst = 0;
            if (q.r > 0.003 && !q.small) for (let i = 0; i < 3 && this.list.length < 16; i++) {
              const a = rnd() * 6.28, s = 0.25 + rnd() * 0.3;
              this.list.push({ at: null, small: true, p: [q.p[0], low + 0.006, q.p[2]], side: Math.cos(a) * s, ahead: Math.sin(a) * s,
                  r: q.r * 0.28, now: q.r * 0.28, L: q.r * 0.5, v: -0.8 - rnd() * 0.6, age: 0 }); } } }
      else { q.burst += dt / (q.small ? 0.5 : 1.3); if (q.burst >= 1) this.list.splice(this.list.indexOf(q), 1); } } }
  rows() { const o = new Float32Array(this.list.length * 8);
      this.list.forEach((q, i) => o.set([...(q.p ?? [0, -9, 0]), q.burst !== undefined ? 2 + q.burst : q.at === null ? 1 : 0, q.L,
            q.now ?? q.r, q.neck ?? 0, q.r * 0.4 * soft(1.2, 2.2, q.L / q.r)], i * 8)); return o; }
}

export { Drips, put };
