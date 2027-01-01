// Boots with buckles and a low heel, and gloves. Boots are built around the foot, gloves from the skin of the hand itself.
import { PI, abs, block, clamp, count, max, min, mix, plus, sin, cos, soft, tube, unit } from './gear-kit.js';
import { TURN, blendBones, limbOf, placed, tailor } from './gear-cloth.js';
import { knob } from './gear-coat.js';
import { cloth, metal } from './gear-matter.js';

function boots(G, c, body) {
  const T = body.cloth, C = tailor(), low = body.low ?? 0, main = { ...cloth(c, 'main'), pattern: 'plain'
    }, sole = { kind: 'matte', paint: '#0b0a0c', rough: 0.5 }, trim = metal('second', 0.2, { aged: 1 });
  for (const s of ['L', 'R']) { const f = T.feet[s], k = f.side, leg = limbOf(T.shins[s]), worn = limbOf(T.legs[s]),
      one = (b) => [b, 1, 0, 0, 0, 0, 0, 0], foot = one(f.foot), toe = one(f.toe), N = 13, sl = f.slices, long = f.hi[2] - f.lo[2],
      ankle = body.joints[`foot.${s}`];
    const get = (z, i) => { const u = clamp((z - sl[0][0]) / (sl.at(-1)[0] - sl[0][0])) * (sl.length - 1),
        j = min(Math.floor(u), sl.length - 2); return mix(sl[j][i], sl[j + 1][i], u - j);
      }, heel = 0.026, bend = (z) => soft(f.lo[2] + long * 0.58, f.lo[2] + long * 0.72, z),
      ties = (z) => blendBones([[foot, 1 - bend(z)], [toe, bend(z)]]);
    const cut = (z) => { const e = (z - f.lo[2]) / long, mid = (get(z, 1) + get(z, 2)) / 2, half = (get(z, 2) - get(z, 1)) / 2 + 0.008;
        return { mid, half: max(half, 0.030), e }; };
    // ---- the foot of the boot: slices from the toe cap back to the heel, each an arch on the sole ----
    const floor = (z) => { const e = (z - f.lo[2]) / long; return low + 0.012 + 0.010 * soft(0.55, 0.25, e) + 0.004 * soft(0.85, 1.05, e);
      }, zs = [1.085, 1.07, 1.03, 0.96, 0.86, 0.74, 0.62, 0.5, 0.4, 0.3, 0.18, 0.06, -0.03, -0.055].map((e) => f.lo[2] + long * e);
    const arch = zs.map((z, j) => { const q = cut(clamp(z, f.lo[2] + 0.01, f.hi[2] - 0.02)), e = (z - f.lo[2]) / long,
          tip = e > 0.95 ? Math.sqrt(max(0, 1 - ((e - 0.95) / 0.137) ** 2)) : e < 0.06 ? Math.sqrt(max(0, 1 - ((0.06 - e) / 0.118) ** 2)) :
          1, tall = max(e > 0.55 ? mix(0.046, 0.072, soft(0.95, 0.55, e)) : 0,
            min(get(z, 3), ankle[1] + 0.012) - floor(z) + 0.011) * mix(0.55, 1, tip),
          h = e < 0.45 ? max(tall, ankle[1] + 0.02 - floor(z)) : tall;
      return count(N, (i, t) => { const a = mix(-PI / 2, PI / 2, t), w = q.half * max(tip, 0.12),
            x = Math.sign(sin(a)) * abs(sin(a)) ** 0.75 * w, y = cos(a) ** 0.72 * h;
            return { p: [q.mid + x, floor(z) + y, z], b: ties(z), x: [mix(0.55, 1, cos(a)), 1, abs(e - 0.72) < 0.03 ? 0.0 : 1, 0],
              u: [t * 0.2, z] }; }); });
    const shut = (r, z) => { const q = r[N >> 1].p, p = [q[0], mix(r[0].p[1], q[1], 0.35), z]; return r.map((v) => ({ ...v, p })); };
    C.sheet(main, [shut(arch[0], zs[0] + 0.002), ...arch, shut(arch.at(-1), zs.at(-1) - 0.002)], { flip: true });
    // the sole, with a heel
    const rim = (grow, y) => [...zs.map((z, j) => [1, j]),
        ...zs.map((z, j) => [0, zs.length - 1 - j])].map(([r, j]) => {
          const q = arch[j][r ? N - 1 : 0], z = zs[j], m = cut(clamp(z, f.lo[2] + 0.01, f.hi[2] - 0.02)).mid,
          d = unit([q.p[0] - m, 0, (z - (f.lo[2] + long * 0.5)) * 0.35]);
          return { ...q, p: plus([q.p[0], y(z), q.p[2]], d, grow), x: [1, 1, 1, 0] }; });
    const ring = (g, y) => { const r = rim(g, y); return [...r, r[0]]; }, under = (z) => floor(z) - 0.011;
      C.sheet(sole, [ring(0.003, (z) => floor(z) + 0.003), ring(0.004, under), ring(-0.03, under)], { closed: true });
    const hz = [f.lo[2] - long * 0.045, f.lo[2] + long * 0.24], hm = cut(f.lo[2] + long * 0.1),
      he = (shrink, y) => count(11, (i, t) => { const a = t * TURN, x = sin(a), z = cos(a), flat = z > 0.35 ? 0.35 + (z - 0.35) * 0.3 : z;
          return { p: [hm.mid + x * hm.half * 0.94 * shrink, y, mix(hz[0], hz[1], (flat + 1) / 1.55)], b: foot, x: [0.9, 1, 1, 0] }; });
    C.sheet(sole, [he(1, low + 0.020), he(0.96, low + 0.012), he(0.97, low), he(0.1, low)], { closed: true });
    // ---- the shaft ----
    const up = mix(0.90, 0.62, c.length), ts = count(6, (i, t) => mix(1 - 0.005, up, t)),
      shaft = (t, gap, x) => count(N, (i, q) => { const a = PI + q * TURN, v = (t - 0.5) / 0.5,
          p = leg.at(a, clamp(v), gap + 0.0025 * sin(a * 2 + t * 90) * soft(0.99, 0.95, t) * soft(0.80, 0.9, t)),
          m = (1 - soft(0.90, 1, t)), o = leg.mid(clamp(v)), w = worn.at(a, (t - 0.1) / 0.88, gap - 0.008).p,
          more = Math.hypot(...plus(w, o, -1)) - Math.hypot(...plus(p.p, o, -1));
          if (more > 0) p.p = plus(p.p, p.d, min(more, 0.032) * soft(up + 0.15, up + 0.03, t));
          return { ...p, b: blendBones([[p.b, m], [foot, 1 - m]]), x, u: [q * 0.3, p.p[1]] }; });
    const loose = (t) => 0.014 + 0.003 * soft(0.95, 0.99, t) + 0.006 * soft(0.8, up, t),
      tops = ts.map((t, i) => shaft(t, loose(t), [1, 1, 1, 0]).map((q) => ({ ...q, x: [1, 1, 1, 2] }))).reverse();
    C.sheet(main, tops, { closed: true }); C.sheet(main, [shaft(up + 0.03, 0.006, [0.4, 1, 1, 0]), shaft(up, loose(up), [0.7, 1, 1, 0])],
        { closed: true });
    // ---- straps with buckles, the buckle on the outside ----
    const many = Math.round(c.buckles), strap = { ...cloth({ fabric: 'leather' }, 'main'), pattern: 'plain' };
      for (let i = 0; i < many; i++) { const t = mix(0.955, up + 0.05, many > 1 ? i / (many - 1) : 0.3), dt = 0.011;
        C.sheet(strap, [[-1, 0.001], [-0.7, 0.0048], [0.7, 0.0048],
            [1, 0.001]].map(([e, g]) => shaft(t + e * dt, loose(t) + 0.0015 + g, [1, 1, 1, 0])), { closed: true });
      const a = k * PI * 0.42, q = leg.at(a, clamp((t - 0.5) / 0.5), loose(t) + 0.008),
        b = blendBones([[q.b, 1 - soft(0.9, 1, t)], [foot, soft(0.9, 1, t)]]);
        C.solid(trim, tube(block(0.026, 0.034, 0.0001, 1).map(([x, y]) => [x, y, 0]), 0.0025, 4, { ring: true, ends: false }), { b
          }, { map: placed(q.p, q.d) }); C.solid(trim, tube([[-0.013, 0, 0.001], [0.012, 0, 0.002]], 0.0015, 3), { b
          }, { map: placed(q.p, q.d) }); }
    // around the instep
    if (many) { const z = f.lo[2] + long * 0.46,
        band = [-1, -0.85, 0.85, 1].map((e, i) => { const at = z + e * 0.011, j = zs.findIndex((v) => v < at),
            u = (zs[j - 1] - at) / (zs[j - 1] - zs[j]); return count(N,
              (n) => { const p = arch[j - 1][n].p.map((v, a) => mix(v, arch[j][n].p[a], u)), m = cut(at).mid,
                d = unit([p[0] - m, 0.03 + p[1] - floor(at), 0]); return { p: plus(p, d, i % 3 ? 0.0045 : 0), b: foot, x: [1, 1, 1, 0] };
              }); }); C.sheet(strap, band); const q = band[1][k > 0 ? 9 : 3].p, d = unit([k * 0.8, 0.75, 0.1]);
        C.solid(trim, tube(block(0.024, 0.030, 0.0001, 1).map(([x, y]) => [x, y, 0]), 0.0024, 4, { ring: true, ends: false }), { b: foot
          }, { map: placed(plus(q, d, 0.003), d, [0, 0, 1]) }); } }
  const top = Object.fromEntries(['L', 'R'].map((s) => [s,
          limbOf(T.shins[s]).mid(clamp((mix(0.90, 0.62, c.length) - 0.5) / 0.5 + 0.06))[1]]));
  const mine = new Set(Object.entries(T.bone).filter(([n]) => /^(lowerleg|foot|toe)/.test(n)).map(([, i]) => i));
  return { worn: true, parts: C.done(), bone: null, ahead: 0.012, hides: (x, y, z, b) => mine.has(b) && y < top[x > 0 ? 'L' : 'R'] };
}

function gloves(G, c, body) {
  const T = body.cloth, C = tailor(), palms = new Set(Object.entries(T.bone).filter(([n]) => /^(finger|metacarpal|wrist)/.test(n)).map(([,
            i]) => i)), mat = { ...cloth({ fabric: c.kind === 'lace' ? 'lace' : 'leather', pattern: 'plain' }, 'main') }, arms = {};
  for (const s of ['L', 'R']) { const h = T.hands[s], start = -mix(0.03, 0.08, c.length), out = c.kind === 'lace' ? 0.0024 : 0.0016,
      n = h.P.length / 3, far = h.U; arms[s] = start;
    const keep = []; for (let i = 0; i < h.I.length; i += 3) { const t = [h.I[i], h.I[i + 1], h.I[i + 2]];
        if (!t.every((q) => far[q] > start) || (c.fingers === 'short' && t.some((q) => tipped(h, q)))) continue; keep.push(...t); }
    const P = new Float32Array(h.P.map((v, i) => v + h.N[i] * (out + 0.0012 * soft(0.02, -0.06, far[Math.floor(i / 3)])))),
      J = new Uint8Array(n * 4), W = new Float32Array(n * 4), X = new Float32Array(n * 4), U = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) { J[i * 4 + k] = h.B[i * 8 + k * 2]; W[i * 4 + k] = h.B[i * 8 + k * 2 + 1];
        } X.set([0.95, clamp((far[i] - start) * 10), 1, 2], i * 4); U.set([h.P[i * 3] * 0.7 + h.P[i * 3 + 2], h.P[i * 3 + 1]], i * 2); }
    C.ready(mat, { P, N: new Float32Array(h.N), U, X, J, W, D: new Uint8Array(n * 8), E: new Float32Array(n * 8), I: new Uint32Array(keep)
        });
    // ---- a cuff: a ruffle of lace, or a leather band with a stud ----
    const arm = limbOf(T.arms[s]), at = 1 + start / 0.5 + 0.02, frill = c.kind === 'lace';
    // the ruffle falls over the hand from under a sleeve: [how far past the wrist, how far off it]
    const on = unit(plus(arm.mid(1), arm.mid(0.9), -1)), rows = frill ? [[-0.014, 0.004], [0.002, 0.007], [0.016, 0.014], [0.032, 0.021]]
      .map(([far, gap], j) => count(45, (i, t) => { const a = t * TURN, q = arm.at(a, 1, gap + 0.008 * (j / 3) ** 1.5 * sin(a * 11));
        return { ...q, p: plus(q.p, on, far + 0.003 * (j / 3) * cos(a * 11)), x: [0.95, 1, 1, 2], u: [t * 0.25, far] }; })) :
      [[0.05, 0.002], [0.045, 0.006], [-0.03, 0.009], [-0.04, 0.005]].map(([dt, gap]) => count(17, (i, t) => ({
        ...arm.at(t * TURN, clamp(at + dt), gap), x: [0.95, 1, 1, 2], u: [t * 0.22, dt * 0.26] })));
    C.sheet(mat, rows, { closed: true, flip: true });
      if (!frill) for (const a of [0, PI / 2, PI, PI * 1.5]) { const q = arm.at(a, clamp(at + 0.008), 0.009);
        C.solid(metal('second', 0.2, { aged: 1 }), knob(0.005), q, { map: placed(q.p, q.d, [1, 0, 0]) }); } }
  return { worn: true, parts: C.done(), bone: null, ahead: c.kind === 'lace' ? 0.009 : 0.005,
      hides: c.kind === 'lace' || c.fingers === 'short' ? null : (x, y, z, b, name) => name === 'skin' && palms.has(b) };
}
/** Is this point on the last part of a finger? */
function tipped(h, i) { let best = 0; for (let k = 1; k < 4; k++) if (h.B[i * 8 + k * 2 + 1] > h.B[i * 8 + best * 2 + 1]) best = k;
    return h.tips.includes(h.B[i * 8 + best * 2]); }

export { boots, gloves };
