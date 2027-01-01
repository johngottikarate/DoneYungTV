// Measures a body in its clothes, so gear fits it: the head, the face, the back, and around the chest for straps.
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, less = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const tiny = (v) => v || 1e-9;

/** joints in meters. head: skullOf(). skin and all: what a ray hits, without and with clothes. */
export function measure(joints, head, skin, all) {
  const skull = { c: head.c, w: 48, h: 25, r: [] }, TURN = Math.PI * 2;
  for (let y = 0; y < 25; y++) for (let x = 0; x < 48; x++) skull.r.push(head.radius(head.dir(x / 48 * TURN, (y / 24 - 0.5) * Math.PI)));
  const face = { x: -0.092, y: joints['eye.L'][1] - 0.13, step: 0.004, w: 47, h: 52, z: [] };
  for (let j = 0; j < face.h; j++) for (let i = 0; i < face.w; i++) {
      const d = skin(face.x + i * 0.004 + 1e-5, face.y + j * 0.004, 0.6, 1e-9, 1e-9, -1, 0.8); face.z.push(d < 0 ? -1 : 0.6 - d); }
  const chest = joints.spine01, back = { x: -0.2, y: chest[1] - 0.3, step: 0.02, w: 21, h: 28, z: [] };
  for (let j = 0; j < back.h; j++) for (let i = 0; i < back.w; i++) {
      const d = all(back.x + i * 0.02 + 1e-5, back.y + j * 0.02, -0.8, 1e-9, 1e-9, 1, 0.9); back.z.push(d < 0 ? 9 : d - 0.8); }
  // around the chest, from ahead over the shoulder
  const loops = { x: [-0.11, -0.09, -0.07, 0.07, 0.09, 0.11], c: [chest[1], chest[2] + 0.04], n: 36, r: [] };
  for (const x of loops.x) for (let i = 0; i < 36; i++) { const a = i / 36 * TURN;
      loops.r.push(all(x, ...loops.c, 1e-9, tiny(Math.sin(a)), tiny(Math.cos(a)), 0.32, true)); }
  const belt = { y: chest[1] - 0.115, z: chest[2] + 0.04, r: [] };
  for (let i = 0; i < 37; i++) { const a = i / 36 * TURN,
      x = tiny(Math.sin(a)), z = tiny(Math.cos(a)); let d = all(0, belt.y, belt.z, x, 1e-9, z, 0.27, false), more = d;
    while (d > 0 && more > 0) { // from layer to layer, and not on to the arm
      more = all(x * (d + 1e-4), belt.y, belt.z + z * (d + 1e-4), x, 1e-9, z, 0.075, false); if (more > 0) d += more + 1e-4;
    }
    belt.r.push(d > 0 ? d : 0.15); }
  const palm = {};
  for (const s of ['L', 'R']) {
    const w = joints[`wrist.${s}`], k = joints[`finger3-1.${s}`], f = unit(less(k, w)),
      a = less(joints[`finger2-1.${s}`], joints[`finger5-1.${s}`]), on = a.reduce((t, v, i) => t + v * f[i], 0);
    const u = unit(a.map((v, i) => v - f[i] * on)), x = cross(u, f), out = s === 'R' ? 1 : -1, l = Math.hypot(...less(k, w));
    palm[s] = { at: w.map((v, i) => v + f[i] * l * 0.92 + x[i] * out * 0.03), x, y: u, z: f };
  }
  return { skull, face, back, loops, belt, palm };
}
