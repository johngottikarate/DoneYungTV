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
export const SKIN = COMMON + `
uniform vec4 beard; uniform vec3 beardTint; uniform vec2 freckles; uniform vec3 moles[5]; uniform vec4 blush, lipstick, lids, liner;
  uniform vec2 lipGloss;
// Where a beard grows: sides, mustache, chin. The same as beardAt in face.mjs.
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
  return vec3(sides, min(must, 1.), chin); }
float blob(vec2 q, vec2 c, vec2 r) { vec2 d = (vec2(abs(q.x - .5168), q.y) - c) / r; return exp(-dot(d, d)); }
// Small round spots, each at its own place, size and strength.
float spots(vec2 q, float many, float how) { vec2 c = q * many, i = floor(c); float s = 0.;
    for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 k = i + vec2(x, y);
      float a = hash(k), b = hash(k + 7.3), e = hash(k + 19.1); if (e > how) continue; float r = mix(.12, .36, b * b);
      s = max(s, (1. - smoothstep(r * .35, r, length(c - k - vec2(a, fract(a * 17.7 + b)) * .8 - .1))) * mix(.35, 1., a)); } return s; }
uniform vec3 hairTint, skull; uniform mat3 headed; uniform float line[37]; uniform float hairy;
// The scalp: where hair grows, with an edge that thins out into single hairs.
float grows() { vec3 d = (local - skull) * headed; if (d.y < -.14) return 0.; d = normalize(d);
    float az = abs(atan(d.x, d.z)) * 57.2958 / 5., el = asin(d.y) * 57.2958; int i = int(min(az, 35.));
    float e = el - mix(line[i], line[i + 1], az - float(i));
  vec2 g = vec2(atan(d.x, d.z) * 90., el * 1.1); e += (noise(g * .6) - .5) * 4. + (noise(g * vec2(3.4, 1.1)) - .5) * 5.;
    return smoothstep(-5., 5., e) * hairy; }
// skin is never seen from its back: else the inside of the lips shows through them
void main() { vec3 V = normalize(eye - p), N = normalize(n), L = normalize(sunAt); float open = x.x, scalp = grows();
    if (!gl_FrontFacing) discard;
 
  vec3 m = has > .5 ? texture(bumps, uv).xyz * 2. - 1. : vec3(0, 0, 1); m.xy *= 1.15; m.y = -m.y;
  vec2 g = uv * 1500.; float near = clamp(1.6 - length(fwidth(g)) * 1.2, 0., 1.); // pores, when you're close
  vec2 pore = (vec2(noise(g + vec2(.6, 0)) - noise(g - vec2(.6, 0)), noise(g + vec2(0, .6)) - noise(g - vec2(0, .6))) +
      .6 * vec2(noise(g * 2.3 + vec2(.6, 0)) - noise(g * 2.3 - vec2(.6, 0)),
        noise(g * 2.3 + vec2(0, .6)) - noise(g * 2.3 - vec2(0, .6)))) * near;
  // the photo says where the small wrinkles and pores are
  vec2 px = 1. / vec2(textureSize(tex, 0)); float l0 = dot(texture(tex, uv - vec2(px.x, 0)).rgb - texture(tex, uv + vec2(px.x, 0)).rgb,
      vec3(.33)), l1 = dot(texture(tex, uv - vec2(0, px.y)).rgb - texture(tex, uv + vec2(0, px.y)).rgb, vec3(.33));
    m.xy += clamp(vec2(l0, l1) * 1.3, -.25, .25) * (1. - scalp);
  vec3 D = bumped(N, normalize(m + vec3(pore * .07, 0.))), F = bumped(N, normalize(m + vec3(pore * .19, 0.)));
  vec3 base = clay > .5 ? vec3(.34) : lin(texture(tex, uv).rgb) * tint; if (clay > .5) { D = N; F = N; scalp = 0.; }
    float lum = dot(base, vec3(.3, .5, .2)); base = mix(vec3(lum), base, 1.08);
  base = mix(base, vec3(lum) * vec3(.66, .55, .47), min(scalp * 2., .8)); base = mix(base, lin(hairTint) * .3, scalp * .96);
  float lipAt = 0., wet = 0.; if (clay < .5) { vec2 c = uv.yx; float d = abs(c.x - .5168), v = c.y;
    // blood near the skin, tired under the eyes
    base *= mix(vec3(1), vec3(1.07, .9, .88),
        min(blob(c, vec2(0, .872), vec2(.014, .012)) * .8 + blob(c, vec2(.052, .868), vec2(.026, .018)) * .6 +
          step(.118, d) * step(.8, v) * step(v, .9) * .5, 1.));
      base *= mix(vec3(1), vec3(.95, .9, .93), blob(c, vec2(.033, .851), vec2(.016, .006)) * .7);
    if (freckles.x > 0.) { float w = clamp(blob(c, vec2(.036, .862), vec2(.034, .02)) + blob(c, vec2(0, .862), vec2(.02, .022)) +
          .25 * blob(c, vec2(.02, .8), vec2(.07, .03)) + .12, 0., 1.),
        s = max(spots(c + freckles.y, 230., w * freckles.x), .7 * spots(c + freckles.y + .31, 420., w * freckles.x));
        base *= mix(vec3(1), vec3(.6, .42, .3), s * .85); }
    for (int i = 0; i < 5; i++) if (moles[i].z > 0.) { float m = length((c - moles[i].xy) * vec2(1., 1.)) / moles[i].z;
        base = mix(base, vec3(.045, .022, .015), (1. - smoothstep(.55, 1.05, m + noise(c * 900.) * .25)) * .85); }
    base = mix(base, lin(blush.rgb) * mix(.6, 1.3, lum), blob(c, vec2(.056, .865), vec2(.026, .015)) * blush.a);
    float e = length(vec2(d / .0222, (v - .9085 + 21. * d * d) / .0168)); lipAt = 1. - smoothstep(.86, 1.02, e);
      vec3 lc = lin(lipstick.rgb) * mix(.55, 1.6, clamp(lum * 2.2, 0., 1.)); base = mix(base, lc, lipAt * lipstick.a);
      wet = lipAt * lipGloss.x;
    base = mix(base, lin(lids.rgb) * mix(.7, 1.3, lum), blob(c, vec2(.035, .8275), vec2(.017, .0085)) * lids.a);
      base = mix(base, lin(liner.rgb), blob(c, vec2(.035, .8335), vec2(.0185, .0038)) * liner.a);
    vec3 b3 = beardAt(c) * beard.xyz; float g3 = max(b3.x, max(b3.y, b3.z)) * beard.w * smoothstep(.15, .5, noise(c * 130.) + .5);
      if (g3 > 0.) { vec2 k = c * 760.; float close = clamp(1.5 - length(fwidth(k)) * 1.1, 0., 1.), dot3 = spots(c, 760., .85);
        base = mix(base, lin(beardTint) * .55 + base * vec3(.1, .12, .14), g3 * mix(.62, mix(.42, .95, dot3), close)); } }
  float sh = shadow(5., .0018), wide = shadow(14., .003);
  // light goes into the skin and comes out redder, a bit further on
  float r = dot(mix(D, N, .75), L), gr = dot(mix(D, N, .35), L), b = dot(D, L);
  vec3 w = vec3(.42, .18, .1); vec3 lit = .88 * pow(clamp((vec3(r, gr, b) + w) / (1. + w), 0., 1.), vec3(1.35, 1.15, 1.08));
    vec3 through = mix(vec3(mix(sh, wide, .7), mix(sh, wide, .42), mix(sh, wide, .22)), vec3(wide), smoothstep(0., .4, scalp));
  through = max(through, 0.) * smoothstep(.01, .16, open); // no sun inside a mouth
  vec3 all = base * KEY * lit * through;
  vec3 ao = pow(vec3(open), vec3(.75, 1.05, 1.15)); all += base * below(D) * ao * 1.25;
  vec3 R1 = normalize(vec3(.95, .35, -.8)), R2 = normalize(vec3(-1., .3, -.7)); float ro = smoothstep(.25, .9, open);
  all += base * (RIM1 * max((dot(D, R1) + .15) / 1.15, 0.) + RIM2 * max((dot(D, R2) + .15) / 1.15, 0.)) * ro * 1.1;
  float gloss = hasShine > .5 ? texture(shines, uv).r * 1.9 : 1.; gloss *= 1. - scalp * .96;
  gloss *= mix(.5, 1., smoothstep(.02, .3, dot(base, vec3(.3, .6, .1)))); // the same shine looks oily on dark skin
    gloss *= 1. + wet * 1.8 + .25 * blob(uv.yx, vec2(0, .874), vec2(.01, .01)) + .3 * lipAt;
    float rough = clamp(.47 - (gloss - 1.) * .1 - wet * .12, .2, .6), nv = max(dot(F, V), 0.);
  float sp = mix(spec(F, L, V, rough, .028), spec(F, L, V, rough * .62, .028), .28) * gloss; all += KEY * sp * sh * 1.15;
  all += (RIM1 * spec(F, R1, V, .5, .028) + RIM2 * spec(F, R2, V, .5, .028)) * ro * 1.3 * gloss;
  vec3 h = reflect(-V, F); all += around(h, .62) * (.022 + .32 * pow(1. - nv, 5.)) * gloss * smoothstep(.1, .8, open);
  color = vec4(film(all), 1.); }`;
export const EYE = COMMON + `
uniform vec3 eyeL, eyeR, iris, gaze, skyward, lidUp;
  void main() { vec3 V = normalize(eye - p), L = normalize(sunAt); vec3 mid = distance(local, eyeL) < distance(local, eyeR) ? eyeL : eyeR;
    vec3 N = normalize(n); float open = smoothstep(.0, .7, x.x);
  // drawn by us: any color, no picture
  if (texture(tex, uv).a < .3) discard; vec3 d = normalize(local - mid), sx = normalize(cross(skyward, gaze));
    d = vec3(dot(d, sx), dot(d, cross(gaze, sx)), dot(d, gaze)); float r = acos(clamp(d.z, -1., 1.)) / .485, a = atan(d.y, d.x);
  float f = noise(vec2(a * 22., r * 2.2)) * .55 + noise(vec2(a * 51. + 9., r * 4.)) * .45, ring = smoothstep(.72, 1., r + (f - .5) * .12),
    inner = smoothstep(.66, .34, r + (f - .5) * .22);
  vec3 in1 = iris * mix(.45, 1.75, f * f * 1.5) * mix(1., .16, ring);
    in1 = mix(in1, mix(iris, vec3(.3, .17, .06), .55) * mix(.6, 1.7, f), inner * .65);
  in1 *= smoothstep(.3, .37, r + (f - .5) * .03) * .97 + .012;
  float vein = smoothstep(.62, .9, 1. - abs(noise(vec2(a * 9., r * 5.) + noise(d.xy * 30.)) - .5) * 2.) * smoothstep(1.3, 2.3, r);
  vec3 wet = mix(vec3(.62, .58, .55), vec3(.6, .3, .25), vein * .28 + smoothstep(1.5, 2.8, r) * .32);
    vec3 base = mix(in1, wet, smoothstep(.95, 1.09, r));
  float lid = mix(.38, 1., smoothstep(.0052, -.001, dot(local - mid, lidUp))), sh = shadow(6., .0012);
  vec3 all = base * (KEY * max((dot(N, L) + .3) / 1.3, 0.) * mix(.3, 1., sh) * .85 + below(N) * 1.05) * mix(.15, 1., open) * lid;
  vec3 h = reflect(-V, N); all += around(h, .02) * (.03 + .6 * pow(1. - max(dot(N, V), 0.), 5.)) * smoothstep(.15, .6, x.x) * mix(.5, 1.5,
      lid); color = vec4(film(all), 1.); }
`;
export const PLAIN = COMMON + `uniform float fuzz; uniform vec4 cloth, marks[2]; uniform vec3 dye, trim; uniform vec2 patchAt;
float other(vec3 c, float lo, float hi) { return smoothstep(lo, hi,
      length(c / max(c.r + c.g + c.b, .05) - cloth.rgb / (cloth.r + cloth.g + cloth.b))); }
// Cloth in any color: only how light the picture is counts. What has another hue than the cloth is a print (gone, inside marks) or piping
// (gets its own color).
float lightness(vec3 c) { const vec3 W = vec3(.25, .6, .15); return clamp(pow(dot(c, W) / dot(cloth.rgb, W), 2.2), .12, 3.); }
vec3 dyed(vec3 c) { if (cloth.a < .5) return lin(c); if (cloth.a > 2.5) return lin(dye); float shade = lightness(c);
    if (cloth.a < 1.5) return lin(dye) * shade;
  float mark = 0.; for (int i = 0; i < 2; i++) {
      vec2 a = smoothstep(vec2(0.), vec2(.02), uv - marks[i].xy) * smoothstep(vec2(0.), vec2(.02), marks[i].zw - uv);
      mark = max(mark, a.x * a.y); }
  // real cloth from the back of the shirt goes where the print was
  float o = other(c, .05, .12); vec3 piped = mix(lin(dye) * shade, lin(trim), o);
    return mix(piped, lin(dye) * lightness(texture(tex, uv + patchAt).rgb), mark); }
void main() { vec3 V = normalize(eye - p), N = normalize(n), L = normalize(sunAt); if (!gl_FrontFacing) N = -N; vec4 a = texture(tex, uv);
    if (a.a < .4) discard; vec3 m = has > .5 ? texture(bumps, uv).xyz * 2. - 1. : vec3(0, 0, 1); m.y = -m.y; N = bumped(N, normalize(m));
  vec3 base = clay > .5 ? vec3(.3) : dyed(a.rgb); base = mix(vec3(dot(base, vec3(.3, .55, .15))), base, 1. - .32 * fuzz) * tint;
    float sh = shadow(4., .002), open = x.x, nv = max(dot(N, V), 0.);
    vec3 all = base * (KEY * max((dot(N, L) + .08) / 1.08, 0.) * sh + below(N) * 1.25 * pow(open, 1.2));
  vec3 R1 = normalize(vec3(.95, .35, -.8)), R2 = normalize(vec3(-1., .3, -.7)); float ro = smoothstep(.2, .8, open);
    all += base * (RIM1 * max(dot(N, R1), 0.) + RIM2 * max(dot(N, R2), 0.)) * ro * 1.2;
  float rough = mix(.38, .7, fuzz); all += KEY * spec(N, L, V, rough, .035) * sh * .8 +
    (RIM1 * spec(N, R1, V, rough, .035) + RIM2 * spec(N, R2, V, rough, .035)) * ro;
  all += fuzz * base * (below(N) + KEY * .3 * sh) * pow(1. - nv, 3.) * 1.2 * open; color = vec4(film(all), 1.); }`;
export const LASH = COMMON +
  `uniform float low; void main() { vec4 a = texture(tex, uv); vec3 N = normalize(n), L = normalize(sunAt); float al = a.a;
    if (low > 0. && local.y < low) al = smoothstep(.25, 1., al) * .5; vec3 base = tint;
    color = vec4(film(base * (KEY * max(dot(N, L) * .5 + .5, 0.) * .5 * shadow(4., .002) + below(N))), al * x.w);
    if (color.a < .02) discard; }`;
export const HAIR = COMMON + `
float lobe(vec3 T, vec3 h, float e) { float d = dot(T, h), s = sqrt(max(1. - d * d, 0.)); return smoothstep(-1., 0., d) * pow(s, e); }
void main() { vec2 size = vec2(textureSize(tex, 0)); vec2 dx = dFdx(uv * size), dy = dFdy(uv * size);
    float level = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)))); vec4 a = texture(tex, uv); float al = a.a * (1. + level * .28);
  al *= smoothstep(0., .03, x.z); bool fine = x.w < .98;
    if (test > .5) { if (fine) discard; al = clamp((al - .42) / max(fwidth(al), .0001) + .5, 0., 1.);
    } else if (fine) al = min(al, 1.) * x.w * smoothstep(0., .3, x.z); else { if (al > .55) discard; al *= 1.1; }
  if (al < .03) discard; float id = fract(x.x + a.r), deep = a.g, lift = smoothstep(0., .9, x.y);
    vec3 V = normalize(eye - p), L = normalize(sunAt), N = normalize(n), T = normalize(t);
    if (dot(N, V) < 0.) N = normalize(N - 2. * dot(N, V) * V * .9);
  T = normalize(T + N * (id - .5) * .22); vec3 base = (clay > .5 ? vec3(.25) : lin(tint)) * mix(.62, 1.5, pow(id, 1.5));
    base = mix(base * .72, base * vec3(1.25, 1.14, 1.), smoothstep(.1, 1., x.z));
  float inside = mix(.46, 1., lift) * mix(.45, 1., deep), sh = shadow(7., .004);
  float nl = dot(N, L), dif = clamp(mix(.25, 1., nl * .5 + .5) * smoothstep(-.35, .6, nl), 0., 1.);
    vec3 all = base * (KEY * dif * mix(.12, 1., sh) + below(N) * 1.5) * inside;
  vec3 h = normalize(L + V); float keep = smoothstep(-.3, .35, nl) * sh * inside;
    vec3 T1 = normalize(T + N * (-.1 + (id - .5) * .5)), T2 = normalize(T + N * (.16 + (id - .5) * .4));
  all += KEY * (vec3(.055) * lobe(T1, h, 130.) + sqrt(base) * .28 * lobe(T2, h, 28.) * mix(.35, 1.4, id)) * keep;
  vec3 R1 = normalize(vec3(.95, .35, -.8)), R2 = normalize(vec3(-1., .3, -.7));
    float g1 = smoothstep(.0, .7, dot(N, R1) + .25), g2 = smoothstep(.0, .7, dot(N, R2) + .25);
  all += inside * (RIM1 * g1 * (sqrt(base) * .42 * lobe(T2, normalize(R1 + V), 14.) + base * .4) * lift +
      RIM2 * g2 * (sqrt(base) * .42 * lobe(T2, normalize(R2 + V), 14.) + base * .4) * lift);
  color = vec4(film(all), al); }`;
export const DEPTH = `#version 300 es
precision highp float; in vec2 uv; in vec4 x; in vec3 p, n, t, local; in vec4 s; uniform sampler2D tex; uniform float cutout, strands;
  out vec4 color; void main() { if (strands > .5 && x.w < .9) discard; if (cutout > 0. && texture(tex, uv).a < cutout) discard;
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
