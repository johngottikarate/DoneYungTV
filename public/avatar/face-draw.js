// The face: eyes, brows and a mouth, drawn flat on the head. feature() turns the sliders into sizes, now() the moment into how the
// face looks right now, and FACE is the part of the shader that draws them. Sizes are in the numbers of egg.js: U of the head.

import { EYES, MOUTH } from './egg.js';
import { BONES, SHAPES } from './life.js';

/** The twelve kinds of eyebrows: how thick at the nose and at the end, how round, how much they go up, and how long. */
const BROWS = {
  1: [0.0036, 0.0016, 0.006, 0, 1], 2: [0.003, 0.0012, 0.009, 0.001, 1], 3: [0.0042, 0.0012, 0.008, 0.003, 1.05],
  4: [0.0026, 0.0026, 0.005, 0, 0.9], 5: [0.0052, 0.0022, 0.004, 0.003, 1], 6: [0.0032, 0.0024, 0.003, -0.001, 0.92],
  7: [0.0022, 0.0014, 0.01, 0, 0.95], 8: [0.0062, 0.0032, 0.004, 0.001, 1.05], 9: [0.0058, 0.0042, 0.002, 0.002, 0.95],
  10: [0.0054, 0.0048, 0.006, -0.002, 1.05], 11: [0.004, 0.002, 0.001, 0.005, 1], 12: [0.0048, 0.0026, 0.005, 0.001, 1],
};

/** What doesn't change while they move, as what the shader wants. */
export function feature(drawn = {}) {
  const of = (key) => drawn[key] ?? 0;
  const woman = 1 - (drawn.male ?? 1);
  const size = 1 + 0.18 * of('eyeSize') + 0.01 * woman;
  const [inner, outer, round, up, long] = BROWS[drawn.brows] ?? BROWS[12];
  const thin = 1.95 - 0.95 * woman;
  return {
    eyeAt: [0.052 + 0.006 * of('eyeApart'), EYES - 0.008 * of('eyeHigh'), 0.0268 * size,
      0.0116 * size * (1 + 0.14 * woman + 0.3 * of('eyeOpen'))],
    eyeMore: [0.1 * of('eyeTilt') + 0.05 * woman, Math.max(0, of('eyeFold')), (Number(drawn.lashes ?? 1) - 1) / 3 + 0.5 * woman,
      Math.max(0, of('eyeBags')) * 0.7 + (drawn.old ?? 0) * 0.5],
    browAt: [0.0262 + 0.008 * of('browHigh'), up + 0.007 * of('browTilt'), round, 0.0365 * long],
    browThick: [inner * thin, outer * thin],
    mouthAt: [MOUTH - 0.007 * of('mouthHigh'), 0.035 * (1 + 0.28 * of('mouthWide')), 0.2 + 0.35 * of('mouthCorners'),
      Math.max(0, of('laughLines')) * 0.5 + (drawn.old ?? 0) * 0.55],
    lipAt: [(0.0034 + 0.0016 * woman) * (1 + 0.6 * of('lipTop')), (0.0052 + 0.002 * woman) * (1 + 0.6 * of('lipBottom')),
      0.35 + 0.35 * of('lipBow'), 0.3 * woman],
  };
}

const at = Object.fromEntries(SHAPES.map((name, i) => [name, i]));
const EYE = BONES.indexOf('eye.L') * 4;
/** What the face does at this moment. */
export function now(pose) {
  const f = (name) => pose.faces[at[name]] ?? 0;
  const two = (say) => ['left', 'right'].map(say);
  const [x, y] = [pose.turns[EYE], pose.turns[EYE + 1]]; // small turns, so these are half the angles
  const raise = f('mouth-upward-retraction');
  return {
    shut: two((s) => Math.min(1, f(`eye-${s}-closure`) + 0.3 * f(`eye-${s}-slit`))),
    wide: two((s) => 0.28 * f(`eye-${s}-opened-up`)),
    browUp: two((s) => 0.006 * (f(`eyebrows-${s}-up`) + 0.5 * f(`eyebrows-${s}-extern-up`) - 0.9 * f(`eyebrows-${s}-down`))),
    browIn: two((s) => 0.005 * f(`eyebrows-${s}-inner-up`) - 0.008 * f(`eyebrows-${s}-down`)),
    gaze: [y * 0.05, x * 0.045],
    mouthNow: [1.1 * f('mouth-corner-puller') + 0.75 * raise + 0.3 * f('mouth-elevation') - 1.3 * f('mouth-depression'),
      Math.max(0, 1.5 * f('mouth-open') + 0.42 * raise + 0.35 * f('mouth-part-later')),
      1 + 0.2 * raise + 0.2 * f('mouth-retraction') - 0.5 * f('mouth-pursing'), 0.35 * f('cheeks-up')],
  };
}

/** Draws them: give it the color of the skin and the place on the face, and it gives the color there, and how much it shines. */
export const FACE = `
uniform vec4 eyeAt, eyeMore, browAt, mouthAt, lipAt, mouthNow, lipstick, lids, liner;
uniform vec3 iris; uniform vec2 browThick, shut, wide, browUp, browIn, gaze;
float band(float y, float middle, float thick, float soft) { return 1. - smoothstep(thick - soft, thick + soft, abs(y - middle)); }
vec3 face(vec3 skin, vec2 c, vec3 hair, out float shine, out float glow) {
  float x = c.x - .5168, across = abs(x), soft = max(fwidth(c.y), fwidth(c.x)) * .8 + .0002, side = sign(x);
  float lum = dot(skin, vec3(.3, .5, .2));
  vec3 a = skin, ink = mix(vec3(.012, .008, .008), lin(liner.rgb), liner.a * .6);
  shine = 0.; glow = 0.;
  if (across > .11 || c.y < .74 || c.y > .96) return a;

  // ---- an eye ----
  float closed = x > 0. ? shut.x : shut.y, open = x > 0. ? wide.x : wide.y;
  vec2 m = vec2(across - eyeAt.x, eyeAt.y - c.y);
  m.y -= eyeMore.x * m.x;
  float s = m.x / eyeAt.z, in1 = max(1. - s * s, 0.);
  // the upper edge is a round arch that comes down around both corners; below, the white just ends
  float arch = pow(in1, .5), upper = eyeAt.w * (1.15 * arch * (1. - .12 * s) * (1. + open) - .3);
  float lower = -eyeAt.w * (.3 + .32 * arch) * (1. - mouthNow.w * .5);
  float lid = mix(upper, lower * .55, closed);
  float fold = upper + .0052 + (lid - upper) * .25;
  // on the lid, up to the brow
  float shade = smoothstep(lid - soft, lid + soft, m.y) * (1. - smoothstep(fold, fold + .016, m.y)) * smoothstep(1.35, .8, abs(s));
  a = mix(a, lin(lids.rgb) * mix(.7, 1.3, lum), shade * lids.a * .85);
  a = mix(a, a * vec3(.8, .72, .68), band(m.y, fold, .0009, soft) * smoothstep(1.02, .7, abs(s)) * eyeMore.y * (1. - closed));
  a = mix(a, a * vec3(.8, .7, .66), band(m.y, lower - .0065, .0009, soft) * smoothstep(.9, .3, abs(s)) * eyeMore.w);
  float inside = smoothstep(-soft, soft, lid - m.y) * smoothstep(-soft, soft, m.y - lower) * step(abs(s), 1.);
  vec2 g = m - vec2(gaze.x * side, -gaze.y - eyeAt.w * .2);
  float R = eyeAt.z * .47, r = length(g) / R, e = soft / R;
  vec3 eye = vec3(.9, .88, .86) * mix(.5, 1., smoothstep(0., eyeAt.w * .7, lid - m.y));
  vec3 colored = mix(iris * .4, iris * 1.35 + .008, smoothstep(.5, -.8, g.y / R));
  colored = mix(colored, iris * .2, smoothstep(.78, .96, r));
  colored = mix(vec3(.006), colored, smoothstep(.44 - e, .44 + e, r));
  eye = mix(colored, eye, smoothstep(1. - e, 1. + e, r));
  float star = 1. - smoothstep(.2 - e, .2 + e, length(g / R - vec2(-.3 * side, .3)));
  eye = mix(eye, vec3(1.), star);
  a = mix(a, eye, inside);
  glow = inside * .28;
  // the thick line around it, thickest on top and thin where it ends at the corners
  float steep = eyeAt.w * 1.15 * s / max(arch, .2) / eyeAt.z * (1. - closed), past = max(abs(s) - 1., 0.) * eyeAt.z;
  float thick = (.0027 + .001 * eyeMore.z + .0013 * liner.a) * mix(.62, 1., smoothstep(0., .8, arch));
  float away = length(vec2((m.y - lid) / sqrt(1. + steep * steep), past));
  a = mix(a, ink, 1. - smoothstep(thick - soft, thick + soft, away));
  // and for some a flick of lashes past the corner
  float tail = .0085 * clamp(eyeMore.z - .5 + liner.a * .6, 0., 1.), f = clamp((m.x - eyeAt.z * .9) / max(tail, .0001), 0., 1.);
  a = mix(a, ink, band(m.y, eyeAt.w * .12 + f * .003, thick * (1.1 - f), soft) * step(eyeAt.z * .9, m.x) * step(f, .99)
    * step(.001, tail));
  a = mix(a, ink, band(m.y, lower, .0006 + .0007 * liner.a, soft) * step(abs(s), .96) * liner.a * (1. - closed));

  // ---- a brow ----
  float b = (across - eyeAt.x - .001) / browAt.w, high = x > 0. ? browUp.x : browUp.y, inward = x > 0. ? browIn.x : browIn.y;
  float line = browAt.x + browAt.y * b + browAt.z * (.6 - b * b) + high + inward * (.5 - .5 * b);
  float much = mix(browThick.x, browThick.y, clamp(b * .5 + .5, 0., 1.)) * sqrt(smoothstep(1.02, .8, abs(b)));
  a = mix(a, hair * .55 + .004, band(eyeAt.y - c.y, line, much, soft) * smoothstep(1. + soft * 20., 1., abs(b)));

  // ---- the mouth ----
  a *= 1. - .2 * exp(-pow(across / .02, 2.) - pow((c.y - mouthAt.x - .0115) / .0035, 2.)); // the shade under it
  float w = mouthAt.y * mouthNow.z, q = x / w, in2 = max(1. - q * q, 0.);
  float smile = mouthNow.x + mouthAt.z, middle = mouthAt.x - smile * .0125 * (q * q - .4);
  float gap = mouthNow.y * .021 * pow(in2, .55), top = middle - gap * .3, bottom = middle + gap * .7;
  float bow = 1. - lipAt.z * exp(-pow(x / .006, 2.));
  float lipU = top - lipAt.x * pow(in2, .6) * bow, lipL = bottom + lipAt.y * pow(in2, .75);
  float lip = smoothstep(-soft, soft, c.y - lipU) * smoothstep(-soft, soft, lipL - c.y) * step(abs(q), 1.);
  vec3 rosy = mix(skin * vec3(.86, .56, .52), lin(lipstick.rgb) * mix(.8, 1.5, clamp(lum * 2., 0., 1.)), lipstick.a);
  a = mix(a, rosy, lip * max(lipAt.w, lipstick.a));
  a *= 1. + .16 * exp(-pow(x / .01, 2.) - pow((c.y - bottom - lipAt.y * .45) / .002, 2.));
  shine = lip * lipstick.a;
  float hole = smoothstep(-soft, soft, c.y - top) * smoothstep(-soft, soft, bottom - c.y) * step(abs(q), 1.) * smoothstep(.0005, .002, gap);
  float down = (c.y - top) / max(gap, .0001);
  vec3 mouth = mix(vec3(.09, .012, .014), vec3(.42, .09, .09), smoothstep(.6, .75, down + q * q * .3) * smoothstep(.006, .012, gap));
  mouth = mix(mouth, vec3(.86, .85, .82), 1. - smoothstep(.0068 - soft, .0068 + soft, c.y - top + q * q * .002));
  a = mix(a, mouth, hole);
  float stroke = band(c.y, abs(c.y - top) < abs(c.y - bottom) ? top : bottom, .0012 + .0014 * smoothstep(0., .5, in2), soft)
    * (1. - smoothstep(.98, 1.03, abs(q)));
  a = mix(a, mix(skin * vec3(.26, .13, .12), vec3(.03, .01, .01), .4), stroke);
  // lines from the nose to the mouth
  float fromNose = (c.y - .893) / .03;
  a = mix(a, a * vec3(.78, .68, .64), band(across, .019 + .017 * fromNose, .0009, soft) * smoothstep(0., .3, fromNose)
    * smoothstep(1., .6, fromNose) * mouthAt.w);
  return a;
}
`;
