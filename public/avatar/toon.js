// The cartoon proportions: a big head on a small body with short legs, and hands and feet you can see from far away.
//
// The body itself stays as MakeHuman made it. Clothes, hair and gear are fitted on that one, and only the bones make it a cartoon:
// every bone stretches what hangs on it. So whatever fits the body, fits the cartoon too. Change a number here and all of it follows.

import { B, BONES, PARENT } from './life-bones.js';

export const HEAD = 1.58;
/** For a bone: [how long, how thick]. Or three numbers, for wide, tall and deep. */
const SIZES = [
  [/^(root|pelvis)/, [0.75, 0.86, 0.86]],
  [/^spine/, [0.74, 0.86, 0.84]],
  [/^(clavicle|shoulder)/, [0.72, 0.86, 0.84]],
  [/^neck/, [0.8, 0.95, 0.8]],
  [/^(head|eye)/, [HEAD, HEAD, HEAD]],
  [/^(upperarm|lowerarm)/, [0.84, 0.84]],
  [/^(wrist|metacarpal|finger)/, [1.04, 1.04, 1.04]],
  [/^(upperleg|lowerleg)/, [0.79, 0.88]],
  [/^(foot|toe)/, [1.03, 1.03, 1.03]],
];
const sizeOf = (bone) => SIZES.find(([which]) => which.test(bone))[1];
const LIMB = { upperarm01: 'lowerarm01', upperarm02: 'lowerarm01', lowerarm01: 'wrist', lowerarm02: 'wrist',
  upperleg01: 'lowerleg01', upperleg02: 'lowerleg01', lowerleg01: 'foot', lowerleg02: 'foot' };

/** What a bone does to what hangs on it, as 9 numbers: rows first. */
function stretchOf(bone, joints) {
  const size = sizeOf(bone);
  if (size.length === 3) return [size[0], 0, 0, 0, size[1], 0, 0, 0, size[2]];
  const [long, thick] = size;
  const [name, side] = bone.split('.');
  const from = joints[bone];
  const to = joints[`${LIMB[name]}.${side}`];
  const way = to.map((v, i) => v - from[i]);
  const far = Math.hypot(...way);
  const a = way.map((v) => v / far);
  return [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => (r === c ? thick : 0) + (long - thick) * a[r] * a[c]));
}
const times = (m, v) => [0, 1, 2].map((r) => m[r * 3] * v[0] + m[r * 3 + 1] * v[1] + m[r * 3 + 2] * v[2]);

/** The same skeleton as a cartoon: where each bone starts, and how it stretches. `body` has the real one in `joints`. */
export function toon(body) {
  const real = BONES.map((bone) => body.joints[bone]);
  const stretch = BONES.map((bone) => stretchOf(bone, body.joints));
  const J = [];
  BONES.forEach((bone, i) => {
    const p = PARENT[i];
    const by = p < 0 ? null : times(stretch[p], real[i].map((v, k) => v - real[p][k]));
    J.push(by ? by.map((v, k) => v + J[p][k]) : real[i].slice());
  });
  /** Where a place on a bone goes. */
  const at = (bone, place) => {
    const i = B[bone];
    return times(stretch[i], place.map((v, k) => v - real[i][k])).map((v, k) => v + J[i][k]);
  };
  const foot = body.joints['foot.L'];
  const low = at('foot.L', [foot[0], body.low ?? 0, foot[2]])[1];
  const trunk = sizeOf('spine01');
  return {
    real, stretch, J, low, at,
    side: body.side && body.side * trunk[0], belly: body.belly && body.belly * trunk[2], chest: body.chest && body.chest * trunk[2],
  };
}
/** The body as the hair sees it: everything as big as the head is, so what hangs down lies on the shoulders. `parts` is standing. */
export function inHair(body, parts) {
  const { J, real } = toon(body);
  const [from, to] = [J[B.head], real[B.head]];
  return parts.map((p) => ({ ...p, P: p.P.map((v, i) => (v - from[i % 3]) / HEAD + to[i % 3]) }));
}
/** What the camera and the floor need to know: how low the shoes go, where the eyes and hips are, and how big the head is. */
export function outline(body) {
  const { low, at, J } = toon(body);
  return { low, eye: at('head', body.joints['eye.L']), head: J[B.head], root: J[B.root], big: HEAD };
}
