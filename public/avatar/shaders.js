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
vec3 beardAt(vec2 q) { float d = abs(q.x - .5168), v = q.y; if (d > .125 || v < .81 || v > 1.) return vec3(0);
  float top = d < .05 ? mix(.918, .9, smoothstep(.028, .05, d)) : d < .085 ? mix(.9, .876, smoothstep(.05, .085, d)) :
    mix(.876, .822, smoothstep(.085, .104, d)), bottom = mix(.99, mix(.955, .875, smoothstep(.07, .114, d)), smoothstep(.01, .06, d));
  float lips = smoothstep(.92, 1.12, length(vec2(d / .0245, (v - .9085 + 9. * d * d) / .0178))),
    low = 1. - smoothstep(bottom - .014, bottom, v);
  float sides = smoothstep(top - .004, top + .011, v) * low * smoothstep(.026, .04, d) * (1. - smoothstep(.109, .117, d)) * lips;
  float line = .8865 + 6.5 * d * d, must = (1. - smoothstep(.005, .0085, abs(v - line))) * (1. - smoothstep(.029, .036,
        d)) * lips * smoothstep(.8795, .882, v) + (1. - smoothstep(.004, .008, abs(d - .0315))) * smoothstep(.892, .898,
      v) * (1. - smoothstep(.915, .93, v)) * .9;
  float chin = (1. - smoothstep(.72, 1., length(vec2(d / .041, (v - .9525) / .033)))) * lips * low * smoothstep(.926, .931,
      v + (d < .007 ? .006 : 0.));
  return vec3(sides, min(must, 1.), chin); }`;
export const SKIN = COMMON + `
uniform vec4 beard; uniform vec3 beardTint; uniform vec2 freckles; uniform vec3 moles[5]; uniform vec4 blush, lipstick, lids, liner;
  uniform vec2 lipGloss;
${BEARD}
float blob(vec2 q, vec2 c, vec2 r) { vec2 d = (vec2(abs(q.x - .5168), q.y) - c) / r; return exp(-dot(d, d)); }
// Small round spots, each at its own place, size and strength.
float spots(vec2 q, float many, float how) { vec2 c = q * many, i = floor(c); float s = 0.;
    for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 k = i + vec2(x, y);
      float a = hash(k), b = hash(k + 7.3), e = hash(k + 19.1); if (e > how) continue; float r = mix(.12, .36, b * b);
      s = max(s, (1. - smoothstep(r * .35, r, length(c - k - vec2(a, fract(a * 17.7 + b)) * .8 - .1))) * mix(.35, 1., a)); } return s; }
uniform vec3 hairTint, skull; uniform float line[37]; uniform float hairy;
// The scalp: where hair grows, as a soft edge.
float grows() { vec3 d = local - skull; if (d.y < -.14) return 0.; d = normalize(d);
    float az = abs(atan(d.x, d.z)) * 57.2958 / 5., el = asin(d.y) * 57.2958; int i = int(min(az, 35.));
    return smoothstep(-1.5, 1.5, el - mix(line[i], line[i + 1], az - float(i))) * hairy; }
// One color for all of the skin, from the cheek of the photo. What you see of a face is its shape, and what is drawn on it here.
// Skin is never seen from its back: else the inside of the lips shows through them.
void main() {
  if (!gl_FrontFacing) discard;
  vec3 V = normalize(eye - p), N = normalize(n), L = normalize(sunAt);
  float open = x.x, scalp = grows();
  vec3 own = clay > .5 ? vec3(.34) : lin(textureLod(tex, vec2(.865, .577), 5.).rgb) * tint;
  float lum = dot(own, vec3(.3, .5, .2));
  vec3 base = mix(vec3(lum), own, 1.12) * 1.06;
  vec2 c = uv.yx; // the face lies sideways on the picture
  float d = abs(c.x - .5168), v = c.y, lipAt = 0., wet = 0.;
  if (clay < .5) {
    // warm cheeks, nose and ears
    base *= mix(vec3(1), vec3(1.06, .84, .8), min(blob(c, vec2(.054, .872), vec2(.022, .016)) * .75
      + blob(c, vec2(0, .874), vec2(.012, .01)) * .35 + step(.118, d) * step(.8, v) * step(v, .9) * .4, 1.));
    if (freckles.x > 0.) {
      float where = blob(c, vec2(.036, .862), vec2(.034, .016)) + .8 * blob(c, vec2(0, .864), vec2(.02, .014));
      base *= mix(vec3(1), vec3(.62, .43, .32), spots(c + freckles.y, 150., min(where, 1.) * freckles.x * .8) * .8);
    }
    for (int i = 0; i < 5; i++) if (moles[i].z > 0.) {
      float m = length(c - moles[i].xy) / moles[i].z;
      base = mix(base, vec3(.045, .022, .015), (1. - smoothstep(.7, 1.05, m)) * .85);
    }
    base = mix(base, lin(blush.rgb) * mix(.6, 1.3, lum), blob(c, vec2(.056, .867), vec2(.026, .016)) * blush.a * .9);
    lipAt = 1. - smoothstep(.9, 1., length(vec2(d / .0222, (v - .9085 + 21. * d * d) / .0168)));
    base = mix(base, own * vec3(.98, .6, .56), lipAt * .75);
    base = mix(base, lin(lipstick.rgb) * mix(.7, 1.5, clamp(lum * 2.2, 0., 1.)), lipAt * lipstick.a);
    wet = lipAt * lipGloss.x;
    base = mix(base, lin(lids.rgb) * mix(.7, 1.3, lum), smoothstep(.25, .6, blob(c, vec2(.035, .8275), vec2(.019, .0095))) * lids.a * .9);
    base = mix(base, lin(liner.rgb), smoothstep(.3, .6, blob(c, vec2(.035, .8335), vec2(.0195, .0042))) * liner.a);
    vec3 b3 = beardAt(c) * beard.xyz;
    base = mix(base, lin(beardTint) * .75 + base * .16, smoothstep(.15, .75, max(b3.x, max(b3.y, b3.z))) * beard.w * .72);
  }
  base = mix(base, lin(hairTint) * .8, scalp);
  float sh = shadow(6., .0022), wide = shadow(14., .003);
  // soft light, that comes out redder where it turns into shade
  vec3 w = vec3(.5, .34, .3), lit = pow(clamp((vec3(dot(N, L)) + w) / (1. + w), 0., 1.), vec3(1.1));
  vec3 all = base * KEY * lit * mix(vec3(wide, sh, sh), vec3(1.), .1) * smoothstep(.01, .16, open);
  all += base * below(N) * pow(vec3(open), vec3(.7, .9, .95)) * 1.5;
  vec3 R1 = normalize(vec3(.95, .35, -.8)), R2 = normalize(vec3(-1., .3, -.7));
  float ro = smoothstep(.25, .9, open), nv = max(dot(N, V), 0.);
  all += base * (RIM1 * max((dot(N, R1) + .2) / 1.2, 0.) + RIM2 * max((dot(N, R2) + .2) / 1.2, 0.)) * ro * 1.1;
  // smooth, like a toy: a wide soft shine, and a small one on glossy lips
  float gloss = (1. - scalp * .6) * mix(.5, 1., smoothstep(.02, .3, lum));
  all += KEY * (spec(N, L, V, .5, .03) * gloss + spec(N, L, V, .25, .04) * wet) * sh;
  all += around(reflect(-V, N), .7) * (.015 + .2 * pow(1. - nv, 4.)) * gloss * smoothstep(.1, .8, open);
  color = vec4(film(all), 1.); }`;
export const EYE = COMMON + `
uniform vec3 eyeL, eyeR, iris, gaze, skyward, lidUp;
  void main() { vec3 V = normalize(eye - p), L = normalize(sunAt); vec3 mid = distance(local, eyeL) < distance(local, eyeR) ? eyeL : eyeR;
    vec3 N = normalize(n); float open = smoothstep(.0, .7, x.x);
  // drawn by us: any color, no picture. Big and clear, with two lights in it.
  if (texture(tex, uv).a < .3) discard;
  vec3 d = normalize(local - mid), side = normalize(cross(skyward, gaze));
  d = vec3(dot(d, side), dot(d, cross(gaze, side)), dot(d, gaze));
  float r = acos(clamp(d.z, -1., 1.)) / .6, soft = fwidth(r) + .015;
  vec3 deep = iris * .35, light = iris * 2.1 + .03;
  vec3 in1 = mix(deep, light, smoothstep(.55, -.75, d.y / sin(.6)) * smoothstep(1.05, .4, r));
  in1 = mix(in1, iris * .16, smoothstep(.8, .95, r));
  in1 = mix(vec3(.008), in1, smoothstep(.46 - soft, .46 + soft, r));
  vec3 base = mix(in1, vec3(.84, .85, .88), smoothstep(1. - soft, 1. + soft, r));
  float lid = mix(.45, 1., smoothstep(.0085, -.001, dot(local - mid, lidUp))), sh = shadow(6., .0012);
  vec3 all = base * (KEY * max((dot(N, L) + .5) / 1.5, 0.) * mix(.5, 1., sh) * .8 + below(N) * 1.2) * mix(.3, 1., open) * lid;
  // the lights stay where they are when the eye turns
  vec2 q = vec2(dot(N, normalize(cross(vec3(0, 1, 0), V))), N.y - V.y);
  float star = 1. - smoothstep(.1, .1 + soft * 1.5, length(q - vec2(-.2, .2)));
  star += .55 * (1. - smoothstep(.05, .05 + soft * 1.5, length(q - vec2(.19, -.2))));
  all += star * 1.6 * smoothstep(.1, .4, x.x) * smoothstep(1.25, 1., r);
  color = vec4(film(all), 1.); }
`;
export const PLAIN = COMMON + `uniform float fuzz; uniform vec4 cloth, marks[2]; uniform vec3 dye, trim; uniform vec2 patchAt;
float other(vec3 c, float lo, float hi) { return smoothstep(lo, hi,
      length(c / max(c.r + c.g + c.b, .05) - cloth.rgb / (cloth.r + cloth.g + cloth.b))); }
// Cloth in any color: only how light the picture is counts. What has another hue than the cloth is a print (gone, inside marks) or piping
// (gets its own color).
float lightness(vec3 c) { const vec3 W = vec3(.25, .6, .15); return clamp(pow(dot(c, W) / dot(cloth.rgb, W), 1.3), .3, 1.7); }
vec3 dyed(vec3 c) { if (cloth.a < .5) return lin(c); if (cloth.a > 2.5) return lin(dye); float shade = lightness(c);
    if (cloth.a < 1.5) return lin(dye) * shade;
  float mark = 0.; for (int i = 0; i < 2; i++) {
      vec2 a = smoothstep(vec2(0.), vec2(.02), uv - marks[i].xy) * smoothstep(vec2(0.), vec2(.02), marks[i].zw - uv);
      mark = max(mark, a.x * a.y); }
  // real cloth from the back of the shirt goes where the print was
  float o = other(c, .05, .12); vec3 piped = mix(lin(dye) * shade, lin(trim), o);
    return mix(piped, lin(dye) * lightness(texture(tex, uv + patchAt, 2.).rgb), mark); }
void main() { vec3 V = normalize(eye - p), N = normalize(n), L = normalize(sunAt); if (!gl_FrontFacing) N = -N; vec4 a = texture(tex, uv, 2.);
    if (texture(tex, uv).a < .4) discard; vec3 m = has > .5 ? texture(bumps, uv, 1.5).xyz * 2. - 1. : vec3(0, 0, 1); m.xy *= .4; m.y = -m.y; N = bumped(N, normalize(m));
  vec3 base = clay > .5 ? vec3(.3) : dyed(a.rgb); base = mix(vec3(dot(base, vec3(.3, .55, .15))), base, 1.15) * tint * 1.1;
    float sh = shadow(4., .002), open = x.x, nv = max(dot(N, V), 0.);
    vec3 all = base * (KEY * max((dot(N, L) + .25) / 1.25, 0.) * mix(.08, 1., sh) + below(N) * 1.25 * pow(open, 1.2));
  vec3 R1 = normalize(vec3(.95, .35, -.8)), R2 = normalize(vec3(-1., .3, -.7)); float ro = smoothstep(.2, .8, open);
    all += base * (RIM1 * max(dot(N, R1), 0.) + RIM2 * max(dot(N, R2), 0.)) * ro * 1.2;
  float rough = mix(.38, .7, fuzz); all += KEY * spec(N, L, V, rough, .035) * sh * .8 +
    (RIM1 * spec(N, R1, V, rough, .035) + RIM2 * spec(N, R2, V, rough, .035)) * ro;
  all += fuzz * base * (below(N) + KEY * .3 * sh) * pow(1. - nv, 3.) * 1.2 * open; color = vec4(film(all), 1.); }`;
export const LASH = COMMON +
  `uniform float low; void main() { vec3 N = normalize(n), L = normalize(sunAt);
    float al = low > 0. ? min(texture(tex, uv).a * 1.5, 1.) : smoothstep(.16, .34, texture(tex, uv, 2.5).a);
    if (low > 0. && local.y < low) al = smoothstep(.25, 1., al) * .5; vec3 base = tint;
    color = vec4(film(base * (KEY * max(dot(N, L) * .5 + .5, 0.) * .5 * shadow(4., .002) + below(N))), al * x.w);
    if (color.a < .02) discard; }`;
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
  vec3 base = clay > .5 ? vec3(.25) : lin(tint) * 1.25 + .006;
  float sh = shadow(7., .004), in1 = x.x;
  base *= mix(vec3(.5, .46, .5), vec3(1.08), smoothstep(.5, .95, in1));
  float nl = dot(N, L);
  vec3 all = base * (KEY * clamp((nl + .3) / 1.3, 0., 1.) * mix(.2, 1., sh) + below(N) * 1.6);
  // a band of light across the locks
  vec3 h = normalize(L + V);
  float a = dot(normalize(T + N * .12), h), band = pow(max(1. - a * a, 0.), 24.) * smoothstep(0., .5, nl);
  all += (sqrt(base) * .34 + .02) * KEY * band * sh * in1;
  vec3 R1 = normalize(vec3(.95, .35, -.8)), R2 = normalize(vec3(-1., .3, -.7));
  float rim = pow(1. - max(dot(N, V), 0.), 2.);
  all += (RIM1 * max(dot(N, R1), 0.) + RIM2 * max(dot(N, R2), 0.)) * (base * 1.1 + sqrt(base) * .3 * rim);
  color = vec4(film(all), 1.); }`;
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
