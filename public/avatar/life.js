// How a person moves: the skeleton, breathing and blinking, faces and emotes. Plain JavaScript, for browsers and Node. Our own code and our
// own motion.
//
//   const body = { joints: { root: [x, y, z], ... }, side, belly }   what living.mjs sends along with a person, in meters, at rest
//   at('wave', 0.8, { body })             -> { turns, move, grow, faces }: each bone's turn and each face shape's amount at that moment
// const me = new Life(body); me.play('wave'); me.look(0.2, 0); me.step(seconds)   -> the same, with soft changes from one thing to the next
//   matrices(body, pose, out)             -> 3 rows of 4 numbers for each bone, straight to the graphics card
//   frame(body, pose, 'wrist.R')          -> where gear on that bone goes (4x4, columns first)
//
// A turn is a quaternion [x, y, z, w] in the axes of the world at rest: x to the person's left, y up, z ahead.

import { BONES, PARENT, B, RAD, clamp, mix, ease, step, add, sub, times, dot, cross, len, norm, ONE, qmul, back, qnorm, spin, round, turned,
    part, from, axes, twist, joins, hash, drift, track, read } from './life-bones.js';
import { FACES, SHAPES, HANDS, EMOTES } from './emotes.js';
import { toon } from './toon.js';
export { BONES, PARENT, follows } from './life-bones.js';
export { FACES, SHAPES, EMOTES } from './emotes.js';

const CHEEK = SHAPES.indexOf('cheeks-up');
const FACE = Object.keys(FACES), MADE = FACE.map((f) => Object.entries(FACES[f]).map(([n, v]) => [SHAPES.indexOf(n), v])),
  SHUT = ['left', 'right'].map((s) => SHAPES.indexOf(`eye-${s}-closure`)),
  OPENED = ['left', 'right'].map((s) => SHAPES.indexOf(`eye-${s}-opened-up`)),
  SLIT = ['left', 'right'].map((s) => SHAPES.indexOf(`eye-${s}-slit`));

// ---- one moment, as a row of numbers: everything can be mixed with everything ----
const C = {}; let size = 0; for (const [n, k] of [['hips', 3], ['turn', 3], ['chest', 3], ['head', 3], ['eyes', 2], ['shrug', 2], ['L', 9],
      ['R', 9], ['Lh', 12], ['Rh', 12], ['FL', 5], ['FR', 5], ['face', FACE.length]]) { C[n] = size; size += k; }
const WIDE = { hips: 3, turn: 3, chest: 3, head: 3, eyes: 2, shrug: 2, L: 9, R: 9, Lh: 12, Rh: 12, FL: 5, FR: 5 };
// A hand is [which way from the shoulder (3), how far (1), its turn (4), the elbow's swing (1)], a foot is [out, ahead, up, toes out, heel
// up].

/** What we need to know of a body once: lengths, the way the hands and fingers point. */
const known = new WeakMap();
function learn(body) {
  let k = known.get(body); if (k) return k; const { real, stretch, J, low, side: waist, belly, chest } = toon(body),
    at = (n) => J[B[n]], side = {};
  for (const [s, w] of [['L', 1], ['R', -1]]) {
      const S = at(`upperarm01.${s}`), E = at(`lowerarm01.${s}`), W = at(`wrist.${s}`),
      knuckle = [2, 3, 4, 5].map((f) => at(`finger${f}-1.${s}`)), center = times(knuckle.reduce(add), 0.25);
    const F = norm(sub(center, W)), across = sub(knuckle[0], knuckle[3]), thumb = norm(sub(across, times(F, dot(across, F)))),
      palm = times(cross(F, thumb), w), H = at(`upperleg01.${s}`), K = at(`lowerleg01.${s}`), A = at(`foot.${s}`), toe = at(`toe3-1.${s}`);
    // the thumb folds in front of the fingers, then bends across them
    const fingers = [1, 2, 3, 4, 5].map((f) => {
          const a = at(`finger${f}-1.${s}`), b = at(`finger${f}-2.${s}`), c = at(`finger${f}-3.${s}`), d = norm(sub(c, a));
          if (f > 1) return { bend: norm(cross(d, palm)), a, b, c, d };
          const fold = norm(add(add(times(F, 0.62), times(palm, 0.74)), times(thumb, 0.22))),
          over = norm(add(times(thumb, -1), times(F, 0.25)));
          return { fold: norm(cross(d, fold)), far: Math.acos(clamp(dot(d, fold), -1, 1)), over,
            bend: norm(cross(d, norm(add(times(palm, 0.35), times(thumb, -1))))), a, b, c, d }; });
    side[s] = { w, S, E, W, F, thumb, palm, fingers, l1: len(sub(E, S)), l2: len(sub(W, E)), u: norm(sub(E, S)), f: norm(sub(W, E)),
        h: norm(cross(sub(E, S), sub(W, E))), hand: axes(F, palm), reach: len(sub(center, W)), center, H, K, A, toe, m1: len(sub(K, H)),
        m2: len(sub(A, K)), lu: norm(sub(K, H)), lf: norm(sub(A, K)) };
    // the knee bends ahead, also when the leg is as good as straight at rest
    side[s].lh = norm(cross(norm([0.12 * w, 0, 1]), side[s].lu)); }
  const arm = side.L.l1 + side.L.l2, leg = side.L.m1 + side.L.m2;
    k = { J, real, stretch, low, waist, belly, chest, side, arm, leg, out: (side.L.S[0] - side.R.S[0]) / 2, neck: at('neck01'),
      made: new Map() }; known.set(body, k); return k; }

// ---- standing ----
// out, up, ahead from the shoulder in arm lengths; where the fingers point; where the palm looks; the elbow's swing
const HANG = [0.15, -0.945, 0.12, 0.03, -1, 0.16, -1, 0.05, -0.25, 0];
// with something in it: a little away from the leg, its tip low, ahead and out
const HOLD = [0.26, -0.9, 0.13, -0.18, -0.93, -0.33, -0.88, 0, 0.47, 10];
const hand = (k, s, v, mid) => { const q = k.side[s]; const F = norm([v[3] * q.w, v[4], v[5]]), P = [v[6] * q.w, v[7], v[8]];
    let p = [v[0] * q.w, v[1], v[2]];
  // measured from the middle of the body to the palm
  if (mid) { p = [p[0] - k.out / k.arm * q.w - F[0] * q.reach / k.arm, p[1] - F[1] * q.reach / k.arm, p[2] - F[2] * q.reach / k.arm]; }
  const l = len(p); return [p[0] / l, p[1] / l, p[2] / l, l, ...qmul(axes(F, P), back(q.hand)), v[9] ?? 0]; };
function standing(body, holds) { const k = learn(body), id = 'stand' + (holds ?? ''); let c = k.made.get(id); if (c) return c;
    c = new Float32Array(size);
  c.set([0.012, -0.004, 0], C.hips); c.set([0, 0, 1.2], C.turn); c.set([1.5, 0, -1.8], C.chest); c.set([0, 0, 0.4], C.head);
  for (const s of ['L', 'R']) { const held = holds === s, v = [...(held ? HOLD : HANG)];
      if (k.waist) v[0] = Math.max(v[0], (k.waist + 0.035 - k.out) / k.arm); c.set(hand(k, s, v), C[s]);
      c.set(HANDS[held ? 'grip' : 'relaxed'], C[s + 'h']); }
  c.set([0.145, 0.015, 0, 9, 0], C.FL); c.set([0.15, -0.01, 0, 13, 0], C.FR); k.made.set(id, c); return c; }

const flip = { L: 'R', R: 'L', Lh: 'Rh', Rh: 'Lh', FL: 'FR', FR: 'FL' };
function prepare(id, body, holds, long = 0.9, off = 0) {
    const k = learn(body), name = id + '|' + (holds ?? '') + (EMOTES[id]?.keys.R && holds ? long.toFixed(2) : ''); let p = k.made.get(name);
    if (p) return p;
    let e = EMOTES[id]; if (!e) throw new Error('no emote ' + id);
  // emotes are written for the right hand
  if (e.needs && !holds) return prepare(e.without, body, holds, long); const busy = holds && (holds === 'R' || holds === 'L');
    let other = false;
    if (busy) { if (EMOTES[e.held]) return prepare(e.held, body, holds, long); other = e.held === 'mirror' ? holds === 'R' : holds === 'L';
      }
  const stand = standing(body, holds), tracks = [];
    const depth = (v) => { if (typeof v === 'number') return v; const [, where, more] = v.match(/^(belly|chest)(.*)$/);
      return ((k[where] ?? 0.13) + 0.018) / k.arm + (+more || 0); };
  // 'tip': as high as what they hold is long, so its point stands on the floor
  const high = (v) => typeof v === 'number' ? v : clamp((k.low + long - k.side.L.S[1]) / k.arm, -0.9, -0.2) + off +
    (+v.slice(3) || 0);
  for (const [n0, rows0] of Object.entries(e.keys)) {
      const n = other ? flip[n0] ?? n0 : n0, rows = busy && e.with?.[n0] ? e.with[n0] : rows0;
      if (busy && n[0] === holds && (e.held === 'drop' || n[1] === 'h' || e.held === 'mirror')) continue;
    const base = [...stand.slice(C[n], C[n] + WIDE[n])],
      out = rows.map(([t, ...v]) => { if (n === 'L' || n === 'R') { v[1] = high(v[1]); v[2] = depth(v[2]);
              return [t, ...hand(k, n, v, e.mid)]; }
          if (n === 'Lh' || n === 'Rh') return [t, ...HANDS[v[0]]]; if (n[0] === 'F') return [t, ...v];
          if (other) { if (n === 'shrug') v.reverse(); else if (n === 'hips') v[0] *= -1; else if (n === 'eyes') v[0] *= -1;
            else { v[1] *= -1; v[2] *= -1; } } return [t, ...v.map((x, i) => x + base[i])]; });
    out.sort((a, b) => a[0] - b[0]); if (out[0][0] > 0) out.unshift([0, ...base]); if (out.at(-1)[0] < e.long) out.push([e.long, ...base]);
    if (n === 'L' || n === 'R') for (let i = 1; i < out.length; i++) { let d = 0;
        for (let j = 5; j < 9; j++) d += out[i][j] * out[i - 1][j]; if (d < 0) for (let j = 5; j < 9; j++) out[i][j] *= -1; }
    tracks.push([C[n], track(out), n]); }
  for (const [f, rows] of Object.entries(e.face ?? {})) { const r = rows.map((x) => [...x]); if (r[0][0] > 0) r.unshift([0, 0]);
      if (r.at(-1)[0] < e.long) r.push([e.long, 0]); tracks.push([C.face + FACE.indexOf(f), track(r), 'face']); }
  const extra = {}; for (const n of ['seat', 'phone']) if (e[n]) extra[n] = track(e[n].map((r) => [...r]));
  p = { tracks, stand, long: e.long, loop: e.loop, other, extra, stay: e.stay }; k.made.set(name, p);
  if (holds && e.needs && e.stay && !off) { // does the point really stand on the floor? If not, the hand goes that much lower
    const now = bones(moment(id, e.loop[0], body, { holds, long }), body), M = frame(body, now, `wrist.${holds}`);
    const wrong = (M[13] + M[5] * long - k.low) / k.arm; k.made.delete(name);
      return prepare(id, body, holds, long, clamp(-wrong, -0.3, 0.3) || 1e-6);
  }
  return p; }
/** One moment of an emote, as a row of numbers, with the hands dragging a little behind the arms. */
function moment(id, t, body, { holds, loop, long } = {}, c = new Float32Array(size)) { const p = prepare(id, body, holds, long);
    if (loop && p.loop && t > p.loop[1]) t = p.loop[0] + (t - p.loop[0]) % (p.loop[1] - p.loop[0]); c.set(p.stand);
    for (const [o, k] of p.tracks) read(k, t, c, o);
  for (const [o, k, n] of p.tracks) if (n === 'L' || n === 'R') { read(k, Math.max(0, t - 0.045), was, 0); drag(c, o, was, 0.045); }
    return c; }
const was = new Float32Array(16);
// the fingers stay behind: turn the hand against the way it goes
function drag(c, o, old, dt) { const v = [c[o] * c[o + 3] - old[0] * old[3], c[o + 1] * c[o + 3] - old[1] * old[3],
      c[o + 2] * c[o + 3] - old[2] * old[3]], s = len(v) / dt; if (s < 0.05) return;
    const q = qnorm([c[o + 4], c[o + 5], c[o + 6], c[o + 7]]), a = clamp(s * 0.05, 0, 0.3);
  c.lag ??= {}; c.lag[o] = [times(norm(v), -a), q]; }


// ---- always on ----
/**
 * Breathing, weight that moves from one leg to the other, a head that never stands quite still, eyes that go somewhere else now and then,
 * and blinking.
 */
function alive(c, t, seed, calm, look) {
  const breath = (() => { const p = ((t / 4.1 + seed) % 1 + 1) % 1; return p < 0.4 ? ease(p / 0.4) : 1 - ease((p - 0.4) / 0.5); })(),
    still = calm;
  const slot = 9.5, i = Math.floor(t / slot), side = (j) => (hash(j + seed * 7) > 0.5 ? 1 : -1) * (0.55 + 0.45 * hash(j * 3.3 + seed)),
    lean = mix(side(i - 1), side(i), step(0, 1.7, t - i * slot - hash(i + seed) * 4)) * still;
  c[C.hips] += lean * 0.024 + drift(t, seed) * 0.0035; c[C.hips + 1] -= (1 - lean * lean) * 0.001;
    c[C.hips + 2] += drift(t * 0.8, seed + 3) * 0.003; c[C.turn + 2] += lean * 1.6; c[C.turn + 1] += drift(t * 0.5, seed + 4) * 0.8 - lean;
    c[C.chest + 2] -= lean * 2.1; c[C.chest] += drift(t * 0.6, seed + 5) * 0.5 - breath * 0.9;
    c[C.chest + 1] += drift(t * 0.45, seed + 6) * 1.1;
  c[C.shrug] += breath * 0.07; c[C.shrug + 1] += breath * 0.07; c[C.head + 2] += drift(t * 0.7, seed + 7) * 0.9 + lean * 0.8;
    c[C.head] += drift(t * 0.9, seed + 8) * 0.7; c[C.head + 1] += drift(t * 0.6, seed + 9) * 0.9;
  // somewhere to look: mostly at you. The eyes jump, the head comes after them.
  let ex = 0, ey = 0, hx = 0, hy = 0, jump = 9; if (look) { [ex, ey, hx, hy] = look;
    } else { const S = 2.7, j = Math.floor(t / S),
      goal = (n) => hash(n * 1.7 + seed) < 0.5 ? [0, 0] : [(hash(n * 2.9 + seed) - 0.5) * 44, (hash(n * 4.1 + seed) - 0.55) * 16],
      a = goal(j - 1), b = goal(j), T = t - j * S - hash(j * 5.3 + seed) * 1.2, e = step(0, 0.07, T), h = step(0.05, 0.75, T);
      jump = b[0] !== a[0] ? T : 9;
    const gx = mix(a[0], b[0], e) * still, gy = mix(a[1], b[1], e) * still; hx = joins(mix(a[0], b[0], h), 8) * 0.75 * still;
      hy = joins(mix(a[1], b[1], h), 4) * 0.7 * still; ex = gx - hx; ey = gy - hy; }
  const tiny = Math.floor(t * 2.3 + seed); c[C.eyes] += ex + (hash(tiny) - 0.5) * 1.1; c[C.eyes + 1] += ey + (hash(tiny + 50) - 0.5) * 0.7;
    c[C.head + 1] += hx; c[C.head] += hy;
  const B1 = 3.4, b = Math.floor(t / B1), lid = (T) => T < 0 || T > 0.31 ? 0 : T < 0.085 ? ease(T / 0.085) : 1 - ease((T - 0.115) / 0.195),
    at0 = t - b * B1 - hash(b * 1.3 + seed) * 2.6;
    c.blink = Math.max(lid(at0), hash(b * 9.1 + seed) > 0.8 ? lid(at0 - 0.4) : 0,
      Math.abs(ex + hx) > 6 || jump < 0.4 ? lid(jump) * 0.9 : 0); c.breath = breath; }

// ---- from that row to bones ----
const Q = new Float32Array(BONES.length * 4), SPINE = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].map((n) => B[n]),
  SHARE = [0.16, 0.2, 0.22, 0.24, 0.18], NECK = ['neck01', 'neck02', 'neck03', 'head'].map((n) => B[n]), NOD = [0.2, 0.2, 0.2, 0.4];
const ids = Object.fromEntries(['L', 'R'].map((s) => [s,
        Object.fromEntries(['clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist', 'upperleg01',
            'upperleg02', 'lowerleg01', 'foot', 'toe3-1',
            'eye'].map((n) => [n, B[`${n}.${s}`]]).concat([['f',
                [1, 2, 3, 4, 5].map((f) => [1, 2, 3].map((j) => B[`finger${f}-${j}.${s}`]))]]))]));
function bones(c, body) { const k = learn(body), J = k.J, turns = new Float32Array(BONES.length * 4);
    for (let i = 3; i < turns.length; i += 4) turns[i] = 1;
    const set = (i, q) => { turns[i * 4] = q[0]; turns[i * 4 + 1] = q[1]; turns[i * 4 + 2] = q[2]; turns[i * 4 + 3] = q[3]; };
  // hips, and as low as the legs need to reach the floor
  const R0 = turned(c[C.turn], c[C.turn + 1], c[C.turn + 2]),
    root = [J[0][0] + c[C.hips] * k.leg, J[0][1] + c[C.hips + 1] * k.leg, J[0][2] + c[C.hips + 2] * k.leg]; set(0, R0); const feet = {};
    let low = 0;
  // the ankle stands where it says, and the heel comes up around the ball of the foot
  for (const s of ['L', 'R']) { const q = k.side[s], o = C['F' + s], yaw = round([0, 1, 0], c[o + 3] * RAD * q.w), heel = c[o + 4] * RAD,
      flatToe = sub(q.toe, q.A), own = Math.atan2(flatToe[0], flatToe[2]), ahead = round([0, 1, 0], -own),
      foot = qmul(yaw, qmul(ahead, ONE)), ball = spin(foot, [flatToe[0], 0, flatToe[2]]);
    const ground = [c[o] * k.leg * q.w, q.A[1] + c[o + 2] * k.leg, q.A[2] + c[o + 1] * k.leg], axis = norm(cross([0, 1, 0], ball)),
      lift = round(axis, heel), deep = flatToe[1], arm = sub([0, 0, 0], [ball[0], deep, ball[2]]),
      A = add(ground, sub(spin(lift, arm), arm)), H = add(root, spin(R0, sub(q.H, J[0]))), d = [A[0] - H[0], A[2] - H[2]],
      most = (q.m1 + q.m2) * 0.997, room = Math.sqrt(Math.max(most * most - d[0] * d[0] - d[1] * d[1], 0.01));
      low = Math.min(low, A[1] + room - H[1]); feet[s] = { A, foot: qmul(lift, foot), flat: foot, H }; }
  root[1] += low;
  for (const s of ['L', 'R']) { const q = k.side[s], n = ids[s], { A, foot, flat: level, H } = feet[s]; H[1] += low;
      const toe = norm(spin(level, [q.toe[0] - q.A[0], 0, q.toe[2] - q.A[2]])), pole = add(toe, spin(R0, [0.1 * q.w, 0, 0.6]));
      limb(H, A, q.m1, q.m2, pole, R0, q.lu, q.lf, q.lh, -1, set, n.upperleg01, n.upperleg02, n.lowerleg01, 0.5);
      set(n.foot, qmul(back(limb.end), foot)); set(n['toe3-1'], qmul(back(foot), level)); }
  // back and neck
  let R = R0, P = root, last = 0; const go = (i, q) => { P = add(P, spin(R, sub(J[i], J[last]))); last = i; R = qmul(R, q); set(i, q); };
  SPINE.forEach((i, j) => go(i, turned(c[C.chest] * SHARE[j], c[C.chest + 1] * SHARE[j], c[C.chest + 2] * SHARE[j])));
    const up = R, upAt = P, top = SPINE[4];
  { const want = turned(c[C.head], c[C.head + 1], c[C.head + 2]); let rel = qmul(back(up), want); if (rel[3] < 0) rel = rel.map((v) => -v);
      const a = 2 * Math.acos(clamp(rel[3], -1, 1)), f = a > 1.1 ? 1.1 / a : 1; NECK.forEach((i, j) => set(i, part(rel, NOD[j] * f)));
      const e = turned(clamp(c[C.eyes + 1], -22, 24), clamp(c[C.eyes], -32, 32), 0); set(ids.L.eye, e); set(ids.R.eye, e); }
  // the shoulder goes along with the arm
  for (const s of ['L', 'R']) { const q = k.side[s], n = ids[s], o = C[s]; let dir = norm([c[o], c[o + 1], c[o + 2]]), far = c[o + 3];
      const high = clamp((Math.acos(clamp(-dir[1], -1, 1)) / RAD - 30) / 130),
      lift = -4 + 32 * (0.55 * high + 0.45 * high * high) * clamp(far * 1.2) + 17 * c[C.shrug + (s === 'L' ? 0 : 1)],
      fore = dir[2] * far * 15 - 2;
    const C1 = qmul(round([0, 1, 0], -fore * 0.6 * q.w * RAD), round([0, 0, 1], lift * 0.62 * q.w * RAD)),
      C2 = qmul(round([0, 1, 0], -fore * 0.4 * q.w * RAD), round([0, 0, 1], (lift * 0.38 - 3) * q.w * RAD)); set(n.clavicle, C1);
      set(n.shoulder01, C2);
    const c0 = J[n.clavicle], s0 = J[n.shoulder01], RC = qmul(up, C1), RS = qmul(RC, C2), pc = add(upAt, spin(up, sub(c0, J[top]))),
      ps = add(pc, spin(RC, sub(s0, c0))), S = add(ps, spin(RS, sub(q.S, s0))), S0 = add(upAt, spin(up, sub(q.S, J[top]))),
      W = add(S0, spin(up, times(dir, far * k.arm)));
    let H = qnorm([c[o + 4], c[o + 5], c[o + 6], c[o + 7]]); const lag = c.lag?.[o];
      if (lag) { const F = spin(H, q.F), v = lag[0], axis = cross(F, v), l = len(axis);
        if (l > 1e-4) H = qmul(round(times(axis, 1 / l), l), H); } H = qmul(up, H);
    const line = norm(sub(W, S)), swing = c[o + 8] * RAD; let pole = spin(up, [0.35 * q.w, -1, -0.5]);
      pole = norm(sub(pole, times(line, dot(pole, line)))); const out = cross(line, pole), turnBy = swing * q.w;
      pole = add(times(pole, Math.cos(turnBy)), times(out, Math.sin(turnBy)));
    limb(S, W, q.l1, q.l2, pole, RS, q.u, q.f, q.h, 1, set, n.upperarm01, n.upperarm02, n.lowerarm01, 0.45);
      const RL = limb.end, rel = qmul(back(RL), H), f0 = q.f, a = clamp(twist(rel, f0), -2.4, 2.4);
    const t1 = round(f0, a * 0.3), t2 = round(f0, a * 0.55); set(n.lowerarm01, qmul(limb.fore, t1)); set(n.lowerarm02, t2);
      set(n.wrist, qmul(back(qmul(t1, t2)), rel));
    for (let f = 0; f < 5; f++) { const g = q.fingers[f], h = C[s + 'h'], b1 = c[h + f * 2] * RAD, b2 = c[h + f * 2 + 1] * RAD,
        wide = f ? (2.4 - f) * c[h + 10] * RAD * q.w : 0,
        base = f ? qmul(round(q.palm, -wide), round(g.bend, b1)) : round(g.fold, g.far * c[h + 11] / 60);
        if (!f) { const a = clamp(c[h + 11] / 60, 0, 1), to = spin(base, g.d),
          x = spin([-base[0], -base[1], -base[2], base[3]], norm(cross(to, g.over)));
          const ax = norm(add(times(g.bend, 1 - a), times(x, a))); set(n.f[0][0], base); set(n.f[0][1], round(ax, b1));
          set(n.f[0][2], round(ax, b2)); continue; } set(n.f[f][0], base); set(n.f[f][1], round(g.bend, b2));
        set(n.f[f][2], round(g.bend, b2 * (f ? 0.62 : 0.8))); } }
  const faces = new Float32Array(SHAPES.length);
    for (let f = 0; f < FACE.length; f++) { const v = c[C.face + f]; if (v > 0.001) for (const [i, w] of MADE[f]) faces[i] += v * w; }
  // the lids go along with the eyes, and a blink closes whatever is still open
  const pitch = c[C.eyes + 1]; for (const e of [0, 1]) { faces[SHUT[e]] += Math.max(0, pitch) * 0.016;
      const awake = clamp(1.2 - faces[OPENED[e]] * 2, 0, 1); // nobody blinks in a fright
      faces[OPENED[e]] += Math.max(0, -pitch) * 0.03; faces[SHUT[e]] = Math.max(Math.min(1, faces[SHUT[e]]), (c.blink ?? 0) * awake);
      const s = faces[SHUT[e]]; faces[SLIT[e]] *= 1 - s; faces[OPENED[e]] *= 1 - s; }
    for (let i = 0; i < faces.length; i++) faces[i] = clamp(faces[i], 0, SHAPES[i] === 'mouth-open' ? 0.62 : 1.8);
  return { turns, move: sub(root, J[0]), faces, grow: 1 + 0.012 * (c.breath ?? 0),
      raised: [0, 1].map((i) => step(-0.9, -0.2, c[(i ? C.R : C.L) + 1])) }; }
/** Bends an arm or a leg so that its end gets to W. Gives the turns of its bones, and the turn its lower half ends up with. */
function limb(S, W, l1, l2, pole, parent, u0, f0, h0, way, set, a1, a2, b1, share) { let d = sub(W, S), l = len(d);
    const most = (l1 + l2) * 0.998, least = Math.abs(l1 - l2) + 0.03 * (l1 + l2); d = times(d, 1 / (l || 1)); l = clamp(l, least, most);
    const along = (l1 * l1 - l2 * l2 + l * l) / (2 * l), high = Math.sqrt(Math.max(l1 * l1 - along * along, 0));
    pole = norm(sub(pole, times(d, dot(pole, d))));
    const E = add(times(d, along), times(pole, high)), u = norm(E), f = norm(sub(times(d, l), E)), h = norm(cross(pole, d)), g = h;
    void way;
  // the hinge: square to the plane of the bent limb
  const U = qmul(axes(u, g), back(axes(u0, h0))), L = qmul(axes(f, g), back(axes(f0, h0))), rel = qmul(back(parent), U),
    goal = spin(rel, u0), swing = from(u0, goal), a = twist(qmul(back(swing), rel), u0);
  const q1 = qmul(swing, round(u0, a * share)), q2 = round(u0, a * (1 - share)); set(a1, q1); set(a2, q2); limb.fore = qmul(back(U), L);
    set(b1, limb.fore); limb.end = L; }

// ---- what others use ----
/** How much an emote wakes up what you hold, 0 to 1: the liquid on a sword swells with the swing. */
export function surge(id, t) { const k = EMOTES[id]?.surge; if (!k || t <= k[0][0]) return 0;
    for (let i = 1; i < k.length; i++) if (t < k[i][0]) return mix(k[i - 1][1], k[i][1], ease((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])));
    return 0; }
/**
 * One moment of an emote (or null for just standing), with nothing else going on unless `time` says how long someone has been standing
 * there.
 */
export function at(emote, seconds, { body, holds, loop, time, seed = 0.3, look } = {}) {
    const c = emote ? moment(emote, seconds, body, { holds, loop }) : standing(body, holds).slice();
    if (time !== undefined) alive(c, time, seed, emote ? 0 : 1, look); return bones(c, body); }

const one = new Float32Array(1);
/** Someone who lives: call step with the time in seconds for every picture. */
/** Moves hands that hang low out to the side. */
function aside(c, much) {
  for (const [o, w] of [[C.L, 1], [C.R, -1]]) {
    const l = c[o + 3], low = ease(clamp((-c[o + 1] - 0.55) / 0.35)), x = c[o] * l + much * low * w, y = c[o + 1] * l, z = c[o + 2] * l;
    const far = Math.hypot(x, y, z) || 1;
    c[o] = x / far; c[o + 1] = y / far; c[o + 2] = z / far; c[o + 3] = Math.min(far, Math.max(l, 0.985));
  }
}
export class Life {
  constructor(body, { seed = Math.random(), holds = null } = {}) {
      Object.assign(this, { body, seed, holds, emote: null, since: 0, now: 0, old: null, mood: {}, want: null, seen: [0, 0, 0, 0], calm: 1,
          cheek: 0 }); this.c = standing(body, holds).slice(); }
  /** Starts an emote. One that's still going flows over into it. */
  play(id, { loop } = {}) {
    this.leave(this.seat > 0.1 ? 0.7 : 0.28); this.emote = id; this.since = this.now; this.loop = loop ?? !!EMOTES[id].stay;
  }
  /** Ends it. Who sits or leans gets up first. */
  stop() {
    if (!this.emote) return; const p = this.plan(), t = this.now - this.since;
    if (!p.stay || t < p.loop[0]) { this.leave(this.seat > 0.1 ? 0.7 : 0.28); this.emote = null; return; }
    if (this.loop) { this.leave(0.4); this.loop = false; this.since = this.now - p.loop[1]; }
  }
  plan() { return prepare(this.emote, this.body, this.holds, this.long); }
  leave(long = 0.28) { this.old = this.c.slice(); this.old.lag = null; this.left = this.now; this.fade = long; }
  /** What is in the hand, and how far it reaches from the grip. */
  hold(side, long = 0.9) { if (side !== this.holds || long !== this.long) { this.leave(0.4); this.holds = side; this.long = long; } }
  /** Hands that hang down stay this much further out, in arm lengths: next to a wide coat, and not in it. */
  wide(much = 0) { this.room = much; }
  /** Look at a place: degrees to their left and down, or nothing to look around by themselves. */
  look(x, y) { this.want = x === undefined || x === null ? null : [clamp(x, -60, 60), clamp(y, -30, 35)]; }
  /** The bubble and the phone. When something else starts, the bubble goes away while they get up. */
  bring(pose, t, dt) {
    const p = this.emote && this.plan(), far = p?.loop && this.loop && t > p.loop[1] ? p.loop[0] : t,
      at = (n) => p?.extra[n] ? (read(p.extra[n], far, one, 0), one[0]) : 0;
    const want = at('seat'); this.seat = p?.extra.seat ? want : Math.max(0, (this.seat ?? 0) - dt / 0.6); pose.seat = this.seat;
    pose.seatAt = learn(this.body).J[0][2] - 0.42 * learn(this.body).leg;
    pose.phone = at('phone') > 0.5 ? p.other ? 'L' : 'R' : null;
  }
  /** A face that stays on: face({ smile: 0.6 }). */
  face(mood) { this.mood = mood; }
  step(now) { const dt = clamp(now - this.now, 0, 0.1); this.now = now; let t = now - this.since;
      if (this.emote && t >= this.plan().long &&
        !(this.loop && this.plan().loop)) { this.emote = null; }
    const c = this.emote ? moment(this.emote, t, this.body, this) : standing(this.body, this.holds).slice();
      if (this.old) { const w = ease((now - this.left) / this.fade); if (w >= 1) this.old = null;
        else { for (const o of [C.L, C.R]) { let d = 0; for (let i = 4; i < 8; i++) d += c[o + i] * this.old[o + i];
            if (d < 0) for (let i = 4; i < 8; i++) this.old[o + i] *= -1; } for (let i = 0; i < size; i++) c[i] = mix(this.old[i], c[i], w);
        } } this.c = c.slice();
    this.aside = (this.aside ?? 0) + ((this.room ?? 0) - (this.aside ?? 0)) * (1 - Math.exp(-dt * 6));
    if (this.aside > 0.002) aside(c, this.aside);
    this.calm += ((this.emote ? 0 : 1) - this.calm) * (1 - Math.exp(-dt * 3)); let look = null;
      if (this.want || this.heldLook) { const w = this.want ?? [0, 0], s = this.seen, fast = 1 - Math.exp(-dt * 22),
        slow = 1 - Math.exp(-dt * 4.5); s[0] += (w[0] - s[0]) * fast; s[1] += (w[1] - s[1]) * fast;
        s[2] += (joins(w[0], 7) * 0.75 - s[2]) * slow; s[3] += (joins(w[1], 4) * 0.7 - s[3]) * slow; const k = mix(0.35, 1, this.calm);
        look = [(s[0] - s[2]) * k, (s[1] - s[3]) * k, s[2] * k, s[3] * k];
        this.heldLook = !!this.want || Math.abs(s[2]) + Math.abs(s[3]) > 0.3; }
    c.lag = c.lag ?? null; alive(c, now, this.seed, this.calm, look); this.blinking = c.blink;
      for (const [f, v] of Object.entries(this.mood)) { const i = C.face + FACE.indexOf(f); c[i] = Math.max(c[i], v); }
      const pose = bones(c, this.body); pose.surge = this.holds && this.emote ? surge(this.emote, t) : 0;
    this.bring(pose, t, dt);
    // the cheeks come after the mouth, and stay a bit longer
    this.cheek += (pose.faces[CHEEK] - this.cheek) * (1 - Math.exp(-dt * (pose.faces[CHEEK] > this.cheek ? 6 : 2.6)));
      pose.faces[CHEEK] = this.cheek; return pose; }
}

/** Where every bone is now: a turn and a place. */
export function places(body, pose) { const { J } = learn(body), n = BONES.length, R = new Array(n), P = new Array(n), T = pose.turns;
    for (let i = 0; i < n; i++) { const q = [T[i * 4], T[i * 4 + 1], T[i * 4 + 2], T[i * 4 + 3]], p = PARENT[i];
      if (p < 0) { R[i] = q; P[i] = add(J[i], pose.move); } else { R[i] = qmul(R[p], q); P[i] = add(P[p], spin(R[p], sub(J[i], J[p]))); } }
    return { R, P }; }
// breathing makes the chest deeper
export function matrices(body, pose, out = new Float32Array((BONES.length + 1) * 12), where = places(body, pose)) { const { real,
  stretch } = learn(body);
    for (let i = 0; i < BONES.length; i++) { const [x, y, z, w] = where.R[i], j = real[i], p = where.P[i], o = i * 12,
      g = i === SPINE[3] || i === SPINE[2] ? pose.grow ?? 1 : 1, gx = 1 + (g - 1) * 0.4;
    out[o] = (1 - 2 * (y * y + z * z)) * gx; out[o + 1] = 2 * (x * y - z * w); out[o + 2] = 2 * (x * z + y * w) * g;
      out[o + 4] = 2 * (x * y + z * w) * gx; out[o + 5] = 1 - 2 * (x * x + z * z); out[o + 6] = 2 * (y * z - x * w) * g;
      out[o + 8] = 2 * (x * z - y * w) * gx; out[o + 9] = 2 * (y * z + x * w); out[o + 10] = (1 - 2 * (x * x + y * y)) * g;
    const s = stretch[i]; for (let r = o; r < o + 12; r += 4) { const a = out[r], b = out[r + 1], c = out[r + 2];
      for (let k = 0; k < 3; k++) out[r + k] = a * s[k] + b * s[3 + k] + c * s[6 + k]; }
    for (let r = 0; r < 3; r++) out[o + r * 4 + 3] = p[r] - (out[o + r * 4] * j[0] + out[o + r * 4 + 1] * j[1] + out[o + r * 4 + 2] * j[2]);
      } lie(body, where, out); return out; }
/**
 * One more bone, after all the others: for hair that lies on the shoulders. It's as big as the head, but goes along with the back.
 */
function lie(body, where, out) {
  const { J, real, stretch } = learn(body), head = B.head, back1 = SPINE[4], o = BONES.length * 12, s = stretch[head];
  const q = where.R[back1], P = add(where.P[back1], spin(q, sub(J[head], J[back1])));
  const way = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a, k) => times(spin(q, a), s[k * 4]));
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 3; k++) out[o + r * 4 + k] = way[k][r];
    out[o + r * 4 + 3] = P[r] - real[head].reduce((sum, v, k) => sum + way[k][r] * v, 0);
  }
}
// The place was measured on the closed hand: a handle 3 cm thick touches the palm, the thumb and every finger.
/**
 * The place for gear on a bone. In a hand: 0 is the middle of the grip, +y goes out past the thumb, +z the way the knuckles point. Anywhere
 * else: 0 is the joint, with the axes of the world at rest.
 */
export function frame(body, pose, bone, where = places(body, pose)) { const k = learn(body), i = B[bone], R = where.R[i];
    let p = where.P[i], X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1]; const s = bone.match(/^wrist\.([LR])$/)?.[1];
    if (s) { const q = k.side[s], size = q.reach / 0.09;
      const y = norm(add(q.thumb, times(q.F, 0.12))), z = norm(sub(q.F, times(y, dot(q.F, y))));
      p = add(p, spin(R, add(sub(q.center, q.W), add(add(times(q.palm, 0.025 * size), times(q.F, 0.004 * size)),
              times(z, -0.024 * size))))); Y = norm(add(add(y, times(z, 0.066)), times(q.palm, 0.043)));
      Z = norm(sub(z, times(Y, dot(z, Y)))); X = cross(Y, Z);
      } else { const t = k.stretch[i]; X = times(X, t[0]); Y = times(Y, t[4]); Z = times(Z, t[8]);
        } const m = [X, Y, Z].map((v) => spin(R, v));
    return new Float32Array([...m[0], 0, ...m[1], 0, ...m[2], 0, ...p, 1]); }
