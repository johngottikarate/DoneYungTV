// The mouths you can pick, and the part of the shader that draws them. Every one is the same mouth with other numbers, so the sliders,
// lipstick, smiling and talking work on all of them. Sizes are in the numbers of egg.js: U of the head.

import { MOUTH, nostrilsOf } from './egg.js';

/** What a mouth has unless it says something else. */
const PLAIN = {
  wide: 1, // times as wide
  curl: 0, // corners up, or down below 0
  side: 0, // one corner higher: 1 is the right one as you look at them, -1 the left one
  flat: 0, // 1 is a straight line with only the corners bent
  cat: 0, // two little waves
  open: 0, // how open it is when nothing happens
  lips: [1, 1], // times as thick, top and bottom
  seen: 0, // how much you see of the color of the lips
  closed: 0, // 1 is teeth on each other
  special: 0, // 1 a gap, 2 one missing, 3 one of gold, 4 all gold, 5 braces
  fangs: 0, // these three come out over the lip
  buck: 0,
  tongue: 0,
};
export const MOUTHS = {
  plain: {},
  straight: { curl: -0.8, wide: 0.95 },
  small: { wide: 0.6 },
  wide: { wide: 1.35, curl: 0.3 },
  frown: { curl: -1.25, wide: 0.9 },
  smirk: { side: -1, curl: -0.15 },
  smirkright: { side: 1, curl: -0.15 },
  cat: { cat: 1, wide: 0.95, curl: -0.25 },
  full: { lips: [2.1, 1.6], seen: 0.9, wide: 0.95 },
  pout: { lips: [2.3, 1.8], seen: 0.9, wide: 0.66, curl: -0.35 },
  grin: { open: 0.72, closed: 1, curl: 0.45, wide: 1.1 },
  halfgrin: { open: 0.62, closed: 1, side: 1, curl: 0.05 },
  laugh: { open: 1.15, curl: 0.55, wide: 1.1 },
  gritted: { open: 0.7, closed: 1, curl: -0.35, flat: 1 },
  oh: { open: 0.95, wide: 0.42, curl: -0.9 },
  gap: { open: 0.72, closed: 1, curl: 0.45, wide: 1.1, special: 1 },
  missing: { open: 0.72, closed: 1, curl: 0.45, wide: 1.1, special: 2 },
  goldtooth: { open: 0.72, closed: 1, curl: 0.45, wide: 1.1, special: 3 },
  grill: { open: 0.72, closed: 1, curl: 0.45, wide: 1.1, special: 4 },
  braces: { open: 0.72, closed: 1, curl: 0.45, wide: 1.1, special: 5 },
  buck: { buck: 1, curl: 0.25 },
  fangs: { fangs: 1, curl: 0.1 },
  vampire: { fangs: 1, open: 0.6, curl: 0.55, wide: 1.1 },
  tongue: { tongue: 1, open: 0.45, curl: 0.45 },
};

/** The sizes for the shader. `of` gives a slider, `old` and `woman` go from 0 to 1. */
export function mouthOf(drawn, of, { old, woman }) {
  const one = { ...PLAIN, ...MOUTHS[drawn.mouth] };
  const [, under] = nostrilsOf(drawn);
  return {
    // a long nose pushes it down a bit, so it never lies on it
    mouthAt: [Math.max(MOUTH - 0.007 * of('mouthHigh'), under + 0.021), 0.035 * one.wide * (1 + 0.28 * of('mouthWide')),
      0.2 + 0.35 * of('mouthCorners') + one.curl, Math.max(0, of('laughLines')) * 0.5 + old * 0.55],
    lipAt: [(0.0034 + 0.0016 * woman) * one.lips[0] * (1 + 0.6 * of('lipTop')),
      (0.0052 + 0.002 * woman) * one.lips[1] * (1 + 0.6 * of('lipBottom')), 0.35 + 0.35 * of('lipBow'), Math.max(one.seen, 0.3 * woman)],
    mouthKind: [one.open, one.side, one.flat, one.cat],
    mouthTeeth: [one.closed, one.special, one.fangs, one.buck],
    tongueOut: [one.tongue, 0],
  };
}

export const MOUTH_DRAW = `
uniform vec4 mouthAt, lipAt, mouthNow, mouthKind, mouthTeeth, lipstick; uniform vec2 tongueOut;
// Something in front of the lip, with a thin dark edge. \`far\` is how far outside of it this place is.
vec3 before(vec3 a, vec3 what, float far, float soft) {
  a = mix(a, a * .22, 1. - smoothstep(.0008 - soft, .0008 + soft, far));
  return mix(a, what, 1. - smoothstep(-soft, soft, far));
}
vec3 mouthOn(vec3 a, vec3 skin, float x, float y, float soft, inout float shine) {
  float across = abs(x), lum = dot(skin, vec3(.3, .5, .2));
  a *= 1. - .2 * exp(-pow(across / .02, 2.) - pow((y - mouthAt.x - .0115) / .0035, 2.)); // the shade under it
  float w = mouthAt.y * mouthNow.z, q = x / w, in2 = max(1. - q * q, 0.);
  float smile = mouthNow.x + mouthAt.z, bend = mix(q * q, pow(abs(q), 5.), mouthKind.z);
  float middle = mouthAt.x - smile * .0125 * (bend - .4) + mouthKind.w * .0085 * (abs(sin(3.1416 * clamp(q, -1., 1.))) - .5);
  middle -= abs(mouthKind.y) * .0125 * (pow(clamp(.5 + .5 * q * sign(mouthKind.y), 0., 1.), 2.2) - .22);
  float open = mouthKind.x + mouthNow.y * (1. - .5 * min(mouthKind.x, 1.));
  float gap = open * .021 * pow(in2, .55), top = middle - gap * .3, bottom = middle + gap * .7;
  float bow = 1. - lipAt.z * exp(-pow(x / .006, 2.));
  float lipU = top - lipAt.x * pow(in2, .6) * bow, lipL = bottom + lipAt.y * pow(in2, .75);
  float lip = smoothstep(-soft, soft, y - lipU) * smoothstep(-soft, soft, lipL - y) * step(abs(q), 1.);
  vec3 pale = skin * mix(vec3(.86, .56, .52), vec3(.76, .45, .46), smoothstep(.4, .9, lipAt.w));
  vec3 rosy = mix(pale, lin(lipstick.rgb) * mix(.8, 1.5, clamp(lum * 2., 0., 1.)), lipstick.a);
  a = mix(a, rosy, lip * max(lipAt.w, lipstick.a));
  a *= 1. + .16 * exp(-pow(x / .01, 2.) - pow((y - bottom - lipAt.y * .45) / .002, 2.));
  shine = lip * lipstick.a;

  // ---- inside ----
  float hole = smoothstep(-soft, soft, y - top) * smoothstep(-soft, soft, bottom - y) * step(abs(q), 1.) * smoothstep(.0005, .002, gap);
  float down = (y - top) / max(gap, .0001), deep = y - top;
  vec3 inside = mix(vec3(.09, .012, .014), vec3(.42, .09, .09), smoothstep(.6, .75, down + q * q * .3) * smoothstep(.006, .012, gap));
  float wide1 = .0066, cell = x / wide1, edge = abs(fract(cell + .5) - .5) * wide1, kind = mouthTeeth.y; // one tooth, a line between two
  vec3 tooth = vec3(.86, .85, .82), gold = mix(vec3(.95, .6, .1), vec3(.5, .25, .02), smoothstep(.1, .9, down));
  gold = mix(gold, vec3(1., .9, .5), exp(-pow((down - .24) / .07, 2.)));
  float third = step(1., cell) * step(cell, 2.);
  if (kind > 2.5 && kind < 3.5) tooth = mix(tooth, gold, third * step(down, .5));
  if (kind > 3.5 && kind < 4.5) tooth = gold;
  float row = .0068 - q * q * .002, shut = mouthTeeth.x; // the upper teeth, or both rows on each other
  float white = mix((1. - smoothstep(row - soft, row + soft, deep)) * smoothstep(.0175, .0205, w), 1., shut);
  white *= 1. - .5 * shut * band(down, .5, .0007 / max(gap, .0001), soft / max(gap, .0001)); // where they meet
  white *= 1. - .3 * shut * (1. - smoothstep(.0003 - soft, .0003 + soft, edge));
  if (kind > .5 && kind < 1.5) white *= 1. - band(x, 0., .0019, soft) * step(down, .5);
  if (kind > 1.5 && kind < 2.5) white *= 1. - band(x, wide1 * 1.5, wide1 * .5, soft) * step(down, .5);
  if (kind > 4.5) {
    float wire = band(down, .27, .0005 / max(gap, .0001), soft / max(gap, .0001));
    float block = band(down, .27, .0014 / max(gap, .0001), soft / max(gap, .0001)) * band(abs(fract(cell) - .5) * wide1, 0., .0013, soft);
    tooth = mix(tooth, vec3(.22, .25, .3), max(wire, block));
  }
  a = mix(a, mix(inside, tooth, white), hole);
  float stroke = band(y, abs(y - top) < abs(y - bottom) ? top : bottom, .0012 + .0014 * smoothstep(0., .5, in2), soft)
    * (1. - smoothstep(.98, 1.03, abs(q)));
  a = mix(a, mix(skin * vec3(.26, .13, .12), vec3(.03, .01, .01), .4), stroke);

  // ---- over the lip ----
  if (mouthTeeth.z > .5) {
    float at = abs(across - w * .5) - .0034 * (1. - deep / .0105);
    a = before(a, vec3(.9, .89, .86), max(at * .94, max(-deep, deep - .0105)), soft);
  }
  if (mouthTeeth.w > .5) {
    vec2 b = abs(vec2(across - .0039, deep - .0044)) - vec2(.0039 - .0012, .0044 - .0012);
    a = before(a, vec3(.9, .89, .86), length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .0012, soft);
  }
  if (tongueOut.x > .5) {
    vec2 b = vec2(max(abs(x) - .002, 0.), max(y - bottom - .004, 0.));
    float far = max(length(b) - .0085, top + gap * .55 - y);
    vec3 pink = vec3(.62, .13, .14) * (1. - .35 * band(x, 0., .0006, soft) * step(y, bottom + .007));
    a = before(a, pink * mix(.75, 1.1, smoothstep(0., .012, y - middle)), far, soft);
  }
  return a;
}
`;
