// What hangs loose comes a little later: hair after the head, and the hem of a jacket after the hips.
import { BONES } from './life.js';
const HEAD = BONES.indexOf('head') * 12, NOW = [0, 0, 0];

/** A weight on a spring. Gives how far it is behind. */
function late(s, goal, hard, damp, dt) {
  const n = Math.ceil(dt * 240), d = dt / n;
  for (let k = 1; k <= n; k++) for (let a = 0; a < goal.length; a++) {
    const g = s.was[a] + (goal[a] - s.was[a]) * k / n; s.v[a] += ((g - s.at[a]) * hard - s.v[a] * damp) * d; s.at[a] += s.v[a] * d;
  }
  s.was = goal; return s.at.map((v, a) => v - goal[a]);
}
const spring = (goal) => ({ at: [...goal], v: goal.map(() => 0), was: goal });
const most = (v, far) => { const l = Math.hypot(...v); return l > far ? v.map((x) => x * far / l) : v; };

/** `turn` is how far they are turned around in the picture. */
export function follow(made, turn, dt) {
  const R = made.rows, c = made.skull, at = (x, y, z) => [0, 4,
      8].map((k) => R[HEAD + k] * x + R[HEAD + k + 1] * y + R[HEAD + k + 2] * z + R[HEAD + k + 3]);
  const top = at(c[0], c[1] + 0.1, c[2]), mid = at(...c), root = made.pose.move.map((v, i) => v + made.body.joints.root[i]);
  let way = turn + Math.atan2(R[HEAD + 2], R[HEAD + 10]); const h = made.swing ??= { top: spring(top), way: spring([way]), hem: spring(root)
    };
  way += Math.round((h.way.was[0] - way) / (2 * Math.PI)) * 2 * Math.PI; // the short way around
  made.sway = most(late(h.top, top, 420, 20, dt), 0.022);
  made.twirl = [mid[0], mid[2], Math.max(-0.6, Math.min(0.6, late(h.way, [way], 90, 9, dt)[0]))];
  made.hem = made.parts.some((p) => p.hem) ? most(late(h.hem, root, 170, 9, dt).map((v, i) => v * (i === 1 ? 0.5 : 1)), 0.02) : NOW;
}
