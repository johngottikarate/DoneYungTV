import { FACE } from './face-draw.js';
import { PRESS } from './imprint.js';
// How everything looks: skin, eyes, cloth, hair and the light of the studio. Written in the language of the graphics card.
export const VS = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=2) in vec2 U; layout(location=3) in vec4 X;
  layout(location=4) in vec3 T; layout(location=5) in uvec4 J0; layout(location=6) in uvec4 J1; layout(location=7) in vec4 W0;
  layout(location=8) in vec4 W1; layout(location=9) in vec3 DP; layout(location=10) in vec3 DN;
layout(std140) uniform Bones { vec4 bone[240]; }; uniform vec2 raised; uniform vec3 sway; uniform float isHair;
  uniform vec3 stretch, shift, twirl, hem;
void bend(uvec4 j, vec4 w, inout vec4 a, inout vec4 b, inout vec4 c) {
    for (int i = 0; i < 4; i++) { int k = int(j[i]) * 3; a += bone[k] * w[i]; b += bone[k + 1] * w[i]; c += bone[k + 2] * w[i]; } }
uniform mat4 cam, sun, spin; out vec3 p, n, t, local; out vec2 uv; out vec4 x, s;
void main() { vec4 a = vec4(0), b = vec4(0), c = vec4(0); bend(J0, W0, a, b, c); if (W1.x > 0.) bend(J1, W1, a, b, c);
    vec4 q = vec4(P * stretch + shift + DP, 1.); vec3 m = N + DN; q = vec4(dot(a, q), dot(b, q), dot(c, q), 1.);
    if (isHair > .5) { float free = X.z * X.z * smoothstep(0., 1., X.y), a = twirl.z * free, c0 = cos(a), s0 = sin(a);
      vec2 o = q.xz - twirl.xy; q.xz = twirl.xy + vec2(c0 * o.x + s0 * o.y, c0 * o.y - s0 * o.x); q.xyz += sway * free; }
  vec3 N1 = vec3(dot(a.xyz, m), dot(b.xyz, m), dot(c.xyz, m)), T1 = vec3(dot(a.xyz, T), dot(b.xyz, T), dot(c.xyz, T));
  // the hem swings out, and hardly in: there is a leg
  if (X.z > 0. && isHair < .5) q.xyz += hem * X.z * (.2 + .8 * smoothstep(-.1, .8, dot(N1, normalize(hem + 1e-6))));
  vec4 w = spin * q; p = w.xyz; local = P; n = mat3(spin) * N1; t = mat3(spin) * T1; uv = U; x = X;
    if (isHair < .5) x.x = mix(X.x, max(X.x, X.y), P.x > 0. ? raised.x : raised.y); s = sun * w; gl_Position = cam * w; }
`;
export const COMMON = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 p, n, t, local; in vec2 uv; in vec4 x, s; out vec4 color;
uniform sampler2D tex, bumps, shines; uniform sampler2DShadow shade; uniform vec3 eye, sunAt, tint;
  uniform float has, hasShine, texel, test, clay;
const float PI = 3.14159265;
float hash(vec2 a) { return fract(sin(dot(a, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 a) { vec2 i = floor(a), f = fract(a); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float shadow(float soft, float bias) { vec3 c = s.xyz * .5 + .5; c.z -= bias; if (c.x < 0. || c.y < 0. || c.x > 1. || c.y > 1.) return 1.;
  float a = hash(gl_FragCoord.xy) * 6.283, o = 0.; 
  for (int i = 0; i < 6; i++) { float r = sqrt((float(i) + .7) / 6.) * soft, b = a + float(i) * 2.39996;
      o += texture(shade, vec3(c.xy + vec2(cos(b), sin(b)) * r * texel, c.z)); }
  if (o < .01) return 0.; if (o > 5.99) return 1.; // six looks agree: no need for the rest
  for (int i = 0; i < 14; i++) { float r = sqrt((float(i) + .3) / 14.) * soft, b = a + 1.2 + float(i) * 2.39996;
      o += texture(shade, vec3(c.xy + vec2(cos(b), sin(b)) * r * texel, c.z)); } return o / 20.; }
vec3 lin(vec3 a) { return pow(a, vec3(2.2)); }
// A studio: a big soft light in front, a fill, and lights from behind in our green and a cool white.
vec3 around(vec3 d, float rough) { float w = mix(.04, .5, rough);
  float up = d.y * .5 + .5; vec3 a = mix(vec3(.035, .045, .04), vec3(.2, .23, .25), smoothstep(0., 1., up));
  vec3 L1 = normalize(vec3(-.75, .62, .9)), L2 = normalize(vec3(1., .1, .75)), L3 = normalize(vec3(.95, .35, -.8)),
    L4 = normalize(vec3(-1., .3, -.7));
  a += vec3(3.6, 3.3, 3.) * smoothstep(.955 - w, .97 + w * .3, dot(d, L1)) * mix(1., .18, rough);
  a += vec3(.5, .6, .7) * smoothstep(.9 - w, .96 + w * .3, dot(d, L2)) * mix(1., .4, rough);
  a += vec3(1.7, 2., 1.7) * smoothstep(.92 - w, .97 + w * .3, dot(d, L3)) * mix(1., .25, rough);
  a += vec3(1.5, 1.9, 2.2) * smoothstep(.92 - w, .97 + w * .3, dot(d, L4)) * mix(1., .25, rough); return a; }
vec3 below(vec3 d) { float up = d.y * .5 + .5; vec3 a = mix(vec3(.075, .07, .06), vec3(.25, .28, .3), up);
    a += vec3(.24, .25, .27) * max(dot(d, normalize(vec3(1., .1, .75))) * .5 + .5, 0.) * .8; return a; }
const vec3 KEY = vec3(1.6, 1.47, 1.36), RIM1 = vec3(.5, .6, .5), RIM2 = vec3(.62, .78, .95);
// People and their clothes are matte, without any shine: one warm light that reaches a bit around, and softer light from above than below.
vec3 matte(vec3 base, vec3 N, float sh, float open) {
  vec3 all = mix(vec3(.42, .39, .37), vec3(.64, .63, .64), N.y * .5 + .5) * mix(.72, 1., open);
  all += vec3(.82, .78, .72) * clamp((dot(N, normalize(sunAt)) + .35) / 1.35, 0., 1.) * mix(.42, 1., sh);
  float edge = pow(1. - max(dot(N, normalize(eye - p)), 0.), 2.6) * open; // a thin bright edge, from lights behind
  return pow(base, vec3(1. / 2.2)) * (all + edge * vec3(.6, .57, .5)) + edge * .17;
}
float ggx(float nh, float r) { float a = r * r, d = nh * nh * (a * a - 1.) + 1.; return a * a / (PI * d * d); }
float spec(vec3 N, vec3 L, vec3 V, float r, float f0) { vec3 h = normalize(L + V);
    float nl = max(dot(N, L), 0.), nv = max(dot(N, V), .05), nh = max(dot(N, h), 0.), k = (r + 1.) * (r + 1.) / 8.;
    return ggx(nh, r) * (f0 + (1. - f0) * pow(1. - max(dot(h, V), 0.), 5.)) * nl / (4. * (nl * (1. - k) + k) * (nv * (1. - k) + k)); }
vec3 bumped(vec3 N, vec3 m) { vec3 a = dFdx(p), b = dFdy(p); vec2 c = dFdx(uv), d = dFdy(uv);
    vec3 u = cross(b, N), v = cross(N, a), T = u * c.x + v * d.x, B = u * c.y + v * d.y;
    float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); return normalize(T * k * m.x + B * k * m.y + N * m.z); }
vec3 film(vec3 a) { a *= .92; a = (a * (2.51 * a + .03)) / (a * (2.43 * a + .59) + .14); return pow(clamp(a, 0., 1.), vec3(1. / 2.2)); }
`;
const BEARD = `// Where a beard grows: sides, mustache, chin. The same as beardAt in beard.js.
vec3 beardAt(vec2 q) {
  float d = abs(q.x - .5168), v = q.y;
  if (d > .195 || v < .82) return vec3(0);
  float top = mix(.94, .868, smoothstep(.03, .13, d)) - .04 * smoothstep(.126, .15, d);
  float sides = smoothstep(top - .005, top + .005, v) * smoothstep(.03, .046, d) * (1. - smoothstep(.172, .184, d));
  float must = (1. - smoothstep(.13, .27, abs(length(vec2(d / .041, (v - .9345) / .0215)) - 1.06))) * (1. - smoothstep(.953, .962, v));
  float chin = smoothstep(.945, .953, v + 3. * d * d) * (1. - smoothstep(.042, .052, d));
  return vec3(sides, must, chin);
}`;
export const SKIN = COMMON + `
uniform vec4 beard; uniform vec3 beardTint; uniform vec2 freckles; uniform vec3 moles[5]; uniform vec4 blush;
  uniform vec2 lipGloss; uniform float isHead;
${BEARD}
float blob(vec2 q, vec2 c, vec2 r) { vec2 d = (vec2(abs(q.x - .5168), q.y) - c) / r; return exp(-dot(d, d)); }
// Small round spots, each at its own place, size and strength.
float spots(vec2 q, float many, float how) { vec2 c = q * many, i = floor(c); float s = 0.;
    for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 k = i + vec2(x, y);
      float a = hash(k), b = hash(k + 7.3), e = hash(k + 19.1); if (e > how) continue; float r = mix(.12, .36, b * b);
      s = max(s, (1. - smoothstep(r * .35, r, length(c - k - vec2(a, fract(a * 17.7 + b)) * .8 - .1))) * mix(.35, 1., a)); } return s; }
uniform mat4 cam;
${PRESS}
uniform vec3 hairTint, skull; uniform float line[37]; uniform vec2 hairy;
${FACE}
// The scalp: where hair grows, as a soft edge.
float grows() { vec3 d = local - skull; if (d.y < -.14) return 0.; d = normalize(d);
    float az = abs(atan(d.x, d.z)) * 57.2958 / 5., el = asin(d.y) * 57.2958; int i = int(min(az, 35.));
    return smoothstep(-1.5, hairy.y, el - mix(line[i], line[i + 1], az - float(i))) * hairy.x; }
// One color for all of the skin, from the cheek of the photo. What you see of a face is its shape, and what is drawn on it here.
// Skin is never seen from its back: else the inside of the lips shows through them.
void main() {
  if (!gl_FrontFacing) discard;
  vec3 V = normalize(eye - p), N = normalize(n), L = normalize(sunAt);
  float open = x.x, scalp = isHead > .5 ? grows() : 0.;
  vec3 own = clay > .5 ? vec3(.34) : lin(textureLod(tex, vec2(.865, .577), 5.).rgb) * tint;
  float lum = dot(own, vec3(.3, .5, .2));
  vec3 base = mix(vec3(lum), own, 1.12) * 1.06;
  vec2 c = uv.yx; // the face lies sideways on the picture
  float d = abs(c.x - .5168), v = c.y, wet = 0., glow = 0.;
  if (isHead > .5) {
    // warm cheeks, nose and ears
    base *= mix(vec3(1), vec3(1.05, .87, .84), min(blob(c, vec2(.062, .9), vec2(.026, .018)) * .35
      + step(.155, d) * .1, 1.));
    if (freckles.x > 0.) {
      float where = blob(c, vec2(.045, .878), vec2(.03, .012)) + .8 * blob(c, vec2(0, .875), vec2(.02, .01));
      base *= mix(vec3(1), vec3(.62, .43, .32), spots(c + freckles.y, 150., min(where, 1.) * freckles.x * .8) * .8);
    }
    for (int i = 0; i < 5; i++) if (moles[i].z > 0.) {
      float m = length(c - moles[i].xy) / moles[i].z;
      base = mix(base, vec3(.045, .022, .015), (1. - smoothstep(.7, 1.05, m)) * .85);
    }
    base = mix(base, lin(blush.rgb) * mix(.6, 1.3, lum), blob(c, vec2(.064, .884), vec2(.026, .016)) * blush.a * .9);
    vec3 b3 = beardAt(c) * beard.xyz;
    base = mix(base, lin(beardTint) * .75 + base * .16, smoothstep(.15, .75, max(b3.x, max(b3.y, b3.z))) * beard.w * .72);
    base *= 1. - .5 * blob(c, vec2(.0078, .9035), vec2(.0032, .0022)); // nostrils
    base = face(base, c, lin(hairTint), wet, glow);
    wet *= lipGloss.x;
  }
  base = mix(base, lin(hairTint) * .8, scalp);
  vec2 how = press(N, lay.x);
  base *= mix(vec3(.93, 1., .86), vec3(1.), min(glow * 4., 1.)) * (1. + glow);
  color = vec4(marked(matte(base, N, shadow(12., .004), open), how), 1.); }`;
export const PLAIN = COMMON + `uniform mat4 cam;
${PRESS}
uniform float fuzz; uniform vec4 cloth, marks[2]; uniform vec3 dye, trim; uniform vec2 patchAt;
float other(vec3 c, float lo, float hi) { return smoothstep(lo, hi,
      length(c / max(c.r + c.g + c.b, .05) - cloth.rgb / (cloth.r + cloth.g + cloth.b))); }
// Cloth in any color: only how light the picture is counts. What has another hue than the cloth is a print (gone, inside marks) or piping
// (gets its own color).
float lightness(vec3 c) { const vec3 W = vec3(.25, .6, .15); return clamp(pow(dot(c, W) / dot(cloth.rgb, W), 1.3), .3, 1.7); }
// The suit jacket has a shirt, a tie and cuffs in the same picture. "picked" says which of the three got a color: jacket, shirt, tie.
// TIE: from how high, and where the tie starts and ends there.
uniform vec3 shirt, tie, picked;
const vec3 TIE[12] = vec3[12](vec3(.0825, .398, .406), vec3(.09, .3845, .4096), vec3(.1, .3808, .411), vec3(.106, .381, .4095),
  vec3(.11, .3795, .406), vec3(.115, .3772, .402), vec3(.125, .372, .3995), vec3(.131, .367, .3972), vec3(.134, .35, .396),
  vec3(.143, .35, .3932), vec3(.151, .35, .3895), vec3(.19, .35, .3895));
float within(vec2 p, vec4 box) { vec2 a = step(box.xy, p) * step(p, box.zw); return a.x * a.y; }
vec3 suited(vec3 c) {
  float light = dot(c, vec3(.25, .6, .15)), end = uv.y < .12 ? mix(.494, .4205, (uv.y - .072) / .048)
    : mix(.4205, .367, (uv.y - .12) / .062);
  float front = within(uv, vec4(.345, .015, max(end, .345), .187)), cuffs = within(uv, vec4(.325, .106, .3885, .46)) * (1. - front);
  float knot = 0.;
  for (int i = 0; i < 11; i++) {
    if (uv.y < TIE[i].x || uv.y >= TIE[i + 1].x) continue;
    vec2 side = mix(TIE[i].yz, TIE[i + 1].yz, (uv.y - TIE[i].x) / (TIE[i + 1].x - TIE[i].x));
    knot = front * smoothstep(-.0004, .0004, uv.x - side.x) * smoothstep(-.0004, .0004, side.y - uv.x);
  }
  vec3 stripes = mix(lin(tie) * clamp(light / .28, .3, 1.), mix(lin(tie), vec3(.75), .7), smoothstep(.4, .65, light));
  vec3 body = mix(lin(c), lin(dye), picked.x);
  vec3 linen = mix(lin(c), lin(shirt) * min(pow(light / .8, 1.6), 1.1), picked.y);
  return mix(mix(body, linen, max(front, cuffs)), mix(lin(c), stripes, picked.z), knot);
}
vec3 dyed(vec3 c) { if (cloth.a < .5) return lin(c); if (cloth.a > 3.5) return suited(c);
    if (cloth.a > 2.5) return lin(dye); float shade = lightness(c);
    if (cloth.a < 1.5) return lin(dye) * shade;
  float mark = 0.; for (int i = 0; i < 2; i++) {
      vec2 a = smoothstep(vec2(0.), vec2(.02), uv - marks[i].xy) * smoothstep(vec2(0.), vec2(.02), marks[i].zw - uv);
      mark = max(mark, a.x * a.y); }
  // real cloth from the back of the shirt goes where the print was
  float o = other(c, .05, .12); vec3 piped = mix(lin(dye) * shade, lin(trim), o);
    return mix(piped, lin(dye) * lightness(texture(tex, uv + patchAt, 2.).rgb), mark); }
void main() { vec3 V = normalize(eye - p), N = normalize(n), L = normalize(sunAt); if (!gl_FrontFacing) N = -N;
  vec4 a = mix(texture(tex, uv, 5.), texture(tex, uv, 2.), .55);
    if (texture(tex, uv).a < .4) discard; vec3 m = has > .5 ? texture(bumps, uv, 1.5).xyz * 2. - 1. : vec3(0, 0, 1); m.xy *= .4;
      m.y = -m.y; N = bumped(N, normalize(m));
  vec3 base = clay > .5 ? vec3(.3) : dyed(a.rgb); base = mix(vec3(dot(base, vec3(.3, .55, .15))), base, 1.05) * tint * 1.1;
  vec2 how = press(N, lay.x); color = vec4(marked(matte(base, N, shadow(8., .003), x.x), how), 1.); }`;
export const HAIR = COMMON + `
// Hair like clay (clay.js): smooth, with big locks. x.x is how far into a lock, and x.w < .5 is pressed away under something.
// A beard is a layer on the skin, and ends where the map says.
uniform vec3 beard; uniform float still;
${BEARD}
void main() {
  if (x.w < .5) discard;
  if (still > .5) {
    vec3 b = beardAt(uv.yx) * beard;
    if (max(b.x, max(b.y, b.z)) < .42) discard;
  }
  vec3 V = normalize(eye - p), L = normalize(sunAt), N = normalize(n), T = normalize(t + 1e-5);
  if (dot(N, V) < 0. && !gl_FrontFacing) N = -N;
  vec3 base = clay > .5 ? vec3(.25) : lin(tint) * 1.5 + .008;
  float sh = shadow(9., .009), in1 = x.x;
  base *= mix(vec3(.8, .78, .8), vec3(1.), smoothstep(.5, .95, in1));
  float line = 0.;
  if (still < .5 && uv.x > .5) { // the lines of combed hair, along the locks
    line = (noise(vec2(uv.y * 420., 3.)) * .6 + noise(vec2(uv.y * 1100., 9.)) * .4 - .5) * 2.;
    base *= 1. + .07 * line;
  }
  color = vec4(matte(base, N, shadow(12., .009), 1.), 1.); }`;
export const DEPTH = `#version 300 es
precision highp float; in vec2 uv; in vec4 x; in vec3 p, n, t, local; in vec4 s; uniform sampler2D tex; uniform float cutout;
  out vec4 color; void main() { if (x.w < .5) discard; if (cutout > 0. && texture(tex, uv).a < cutout) discard;
    color = vec4(1.); }
`;
export const BACK = `#version 300 es
precision highp float; in vec2 at; out vec4 color; uniform float wide; uniform vec3 inner, outer;
float hash(vec2 a) { return fract(sin(dot(a, vec2(12.9, 78.2))) * 43758.5); }
void main() { vec2 a = (at - vec2(.5, .58)) * vec2(wide, 1.); float d = length(a); vec3 c = mix(inner, outer, smoothstep(.0, .95, d));
  c = mix(c, outer * 1.35, smoothstep(.25, -.1, at.y) * .6); c += (hash(gl_FragCoord.xy) - .5) * .012; color = vec4(c, 1.); }`;
export const SCREEN = `#version 300 es
out vec2 at; void main() { at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(at * 2. - 1., 0, 1); }`;
export const GEAR_DEPTH = `#version 300 es
layout(location=0) in vec3 P; uniform mat4 cam, spin; void main() { gl_Position = cam * spin * vec4(P, 1.); }`;
export const NOTHING = `#version 300 es
void main() {}`;
