const q = new URLSearchParams(location.search), num = (k, d) => +(q.get(k) ?? d);
const W = num('w', 1280), H = num('h', 800), S = num('s', 2);
const c = document.createElement('canvas'); c.width = W * S; c.height = H * S; c.style.cssText = `width:${W}px;height:${H}px`;
const gl = c.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
const say = (t) => { const p = document.createElement('pre'); p.style.cssText = 'color:#f88;position:absolute;top:0;white-space:pre-wrap;z-index:9'; p.textContent = t; document.body.append(p); };
addEventListener('error', (e) => say(e.message)); addEventListener('unhandledrejection', (e) => say(e.reason?.stack ?? e.reason));
// ---- math ----
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
const see = (e, t) => { const z = norm(sub(e, t)), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
const lens = (f, a, n, r) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]); };
const box = (s, n, f) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
// ---- shaders ----
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=2) in vec2 U; layout(location=3) in vec4 X; layout(location=4) in vec3 T;
uniform mat4 cam, sun, spin; out vec3 p, n, t, local; out vec2 uv; out vec4 x, s;
void main() { vec4 w = spin * vec4(P, 1.); p = w.xyz; local = P; n = mat3(spin) * N; t = mat3(spin) * T; uv = U; x = X; s = sun * w; gl_Position = cam * w; }`;
const COMMON = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 p, n, t, local; in vec2 uv; in vec4 x, s; out vec4 color;
uniform sampler2D tex, bumps, shines; uniform sampler2DShadow shade; uniform vec3 eye, sunAt, tint; uniform float has, hasShine, texel, test, clay;
const float PI = 3.14159265;
float hash(vec2 a) { return fract(sin(dot(a, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 a) { vec2 i = floor(a), f = fract(a); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float shadow(float soft, float bias) { vec3 c = s.xyz * .5 + .5; c.z -= bias; if (c.x < 0. || c.y < 0. || c.x > 1. || c.y > 1.) return 1.;
  float a = hash(gl_FragCoord.xy) * 6.283, o = 0.; for (int i = 0; i < 20; i++) { float r = sqrt((float(i) + .5) / 20.) * soft, b = a + float(i) * 2.39996; o += texture(shade, vec3(c.xy + vec2(cos(b), sin(b)) * r * texel, c.z)); } return o / 20.; }
vec3 lin(vec3 a) { return pow(a, vec3(2.2)); }
// A studio: a big soft light in front, a fill, and lights from behind in our green and a cool white.
vec3 around(vec3 d, float rough) { float w = mix(.04, .5, rough);
  float up = d.y * .5 + .5; vec3 a = mix(vec3(.035, .045, .04), vec3(.2, .23, .25), smoothstep(0., 1., up));
  vec3 L1 = normalize(vec3(-.75, .62, .9)), L2 = normalize(vec3(1., .1, .75)), L3 = normalize(vec3(.95, .35, -.8)), L4 = normalize(vec3(-1., .3, -.7));
  a += vec3(3.6, 3.3, 3.) * smoothstep(.955 - w, .97 + w * .3, dot(d, L1)) * mix(1., .18, rough);
  a += vec3(.5, .6, .7) * smoothstep(.9 - w, .96 + w * .3, dot(d, L2)) * mix(1., .4, rough);
  a += vec3(1.7, 2., 1.7) * smoothstep(.92 - w, .97 + w * .3, dot(d, L3)) * mix(1., .25, rough);
  a += vec3(1.5, 1.9, 2.2) * smoothstep(.92 - w, .97 + w * .3, dot(d, L4)) * mix(1., .25, rough); return a; }
vec3 below(vec3 d) { float up = d.y * .5 + .5; vec3 a = mix(vec3(.075, .07, .06), vec3(.25, .28, .3), up); a += vec3(.24, .25, .27) * max(dot(d, normalize(vec3(1., .1, .75))) * .5 + .5, 0.) * .8; return a; }
const vec3 KEY = vec3(1.6, 1.47, 1.36), RIM1 = vec3(.5, .6, .5), RIM2 = vec3(.62, .78, .95);
float ggx(float nh, float r) { float a = r * r, d = nh * nh * (a * a - 1.) + 1.; return a * a / (PI * d * d); }
float spec(vec3 N, vec3 L, vec3 V, float r, float f0) { vec3 h = normalize(L + V); float nl = max(dot(N, L), 0.), nv = max(dot(N, V), .05), nh = max(dot(N, h), 0.), k = (r + 1.) * (r + 1.) / 8.; return ggx(nh, r) * (f0 + (1. - f0) * pow(1. - max(dot(h, V), 0.), 5.)) * nl / (4. * (nl * (1. - k) + k) * (nv * (1. - k) + k)); }
vec3 bumped(vec3 N, vec3 m) { vec3 a = dFdx(p), b = dFdy(p); vec2 c = dFdx(uv), d = dFdy(uv); vec3 u = cross(b, N), v = cross(N, a), T = u * c.x + v * d.x, B = u * c.y + v * d.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); return normalize(T * k * m.x + B * k * m.y + N * m.z); }
vec3 film(vec3 a) { a *= .92; a = (a * (2.51 * a + .03)) / (a * (2.43 * a + .59) + .14); return pow(clamp(a, 0., 1.), vec3(1. / 2.2)); }
`;
const SKIN = COMMON + `uniform vec4 beard; uniform vec3 beardTint; uniform vec2 freckles; uniform vec3 moles[5]; uniform vec4 blush, lipstick, lids, liner; uniform vec2 lipGloss;
// Where a beard grows: sides, mustache, chin. The same as beardAt in face.mjs.
vec3 beardAt(vec2 q) { float d = abs(q.x - .5168), v = q.y; if (d > .125 || v < .81 || v > 1.) return vec3(0);
  float top = d < .05 ? mix(.918, .9, smoothstep(.028, .05, d)) : d < .085 ? mix(.9, .876, smoothstep(.05, .085, d)) : mix(.876, .822, smoothstep(.085, .104, d)), bottom = mix(.99, mix(.955, .875, smoothstep(.07, .114, d)), smoothstep(.01, .06, d));
  float lips = smoothstep(.92, 1.12, length(vec2(d / .0245, (v - .9085 + 9. * d * d) / .0178))), low = 1. - smoothstep(bottom - .014, bottom, v);
  float sides = smoothstep(top - .004, top + .011, v) * low * smoothstep(.026, .04, d) * (1. - smoothstep(.109, .117, d)) * lips;
  float line = .8865 + 6.5 * d * d, must = (1. - smoothstep(.005, .0085, abs(v - line))) * (1. - smoothstep(.029, .036, d)) * lips * smoothstep(.8795, .882, v) + (1. - smoothstep(.004, .008, abs(d - .0315))) * smoothstep(.892, .898, v) * (1. - smoothstep(.915, .93, v)) * .9;
  float chin = (1. - smoothstep(.72, 1., length(vec2(d / .041, (v - .9525) / .033)))) * lips * low * smoothstep(.926, .931, v + (d < .007 ? .006 : 0.));
  return vec3(sides, min(must, 1.), chin); }
float blob(vec2 q, vec2 c, vec2 r) { vec2 d = (vec2(abs(q.x - .5168), q.y) - c) / r; return exp(-dot(d, d)); }
// Small round spots, each at its own place, size and strength.
float spots(vec2 q, float many, float how) { vec2 c = q * many, i = floor(c); float s = 0.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 k = i + vec2(x, y); float a = hash(k), b = hash(k + 7.3), e = hash(k + 19.1); if (e > how) continue; float r = mix(.12, .36, b * b); s = max(s, (1. - smoothstep(r * .35, r, length(c - k - vec2(a, fract(a * 17.7 + b)) * .8 - .1))) * mix(.35, 1., a)); } return s; }
uniform vec3 hairTint, skull; uniform mat3 headed; uniform float line[37]; uniform float hairy;
// The scalp: where hair grows, with an edge that thins out into single hairs.
float grows() { vec3 d = (local - skull) * headed; if (d.y < -.14) return 0.; d = normalize(d); float az = abs(atan(d.x, d.z)) * 57.2958 / 5., el = asin(d.y) * 57.2958; int i = int(min(az, 35.)); float e = el - mix(line[i], line[i + 1], az - float(i));
  vec2 g = vec2(atan(d.x, d.z) * 90., el * 1.1); e += (noise(g * .6) - .5) * 4. + (noise(g * vec2(3.4, 1.1)) - .5) * 5.; return smoothstep(-5., 5., e) * hairy; }
void main() { vec3 V = normalize(eye - p), N = normalize(n), L = normalize(sunAt); float open = x.x, scalp = grows();
  vec3 m = has > .5 ? texture(bumps, uv).xyz * 2. - 1. : vec3(0, 0, 1); m.xy *= 1.15; m.y = -m.y;
  vec2 g = uv * 1500.; float near = clamp(1.6 - length(fwidth(g)) * 1.2, 0., 1.); // pores, when you're close
  vec2 pore = (vec2(noise(g + vec2(.6, 0)) - noise(g - vec2(.6, 0)), noise(g + vec2(0, .6)) - noise(g - vec2(0, .6))) + .6 * vec2(noise(g * 2.3 + vec2(.6, 0)) - noise(g * 2.3 - vec2(.6, 0)), noise(g * 2.3 + vec2(0, .6)) - noise(g * 2.3 - vec2(0, .6)))) * near;
  vec2 px = 1. / vec2(textureSize(tex, 0)); float l0 = dot(texture(tex, uv - vec2(px.x, 0)).rgb - texture(tex, uv + vec2(px.x, 0)).rgb, vec3(.33)), l1 = dot(texture(tex, uv - vec2(0, px.y)).rgb - texture(tex, uv + vec2(0, px.y)).rgb, vec3(.33)); m.xy += clamp(vec2(l0, l1) * 1.3, -.25, .25) * (1. - scalp); // the photo says where the small wrinkles and pores are
  vec3 D = bumped(N, normalize(m + vec3(pore * .07, 0.))), F = bumped(N, normalize(m + vec3(pore * .19, 0.)));
  vec3 base = clay > .5 ? vec3(.34) : lin(texture(tex, uv).rgb) * tint; if (clay > .5) { D = N; F = N; scalp = 0.; } float lum = dot(base, vec3(.3, .5, .2)); base = mix(vec3(lum), base, 1.08);
  base = mix(base, vec3(lum) * vec3(.66, .55, .47), min(scalp * 2., .8)); base = mix(base, lin(hairTint) * .3, scalp * .96);
  float lipAt = 0., wet = 0.; if (clay < .5) { vec2 c = uv.yx; float d = abs(c.x - .5168), v = c.y;
    base *= mix(vec3(1), vec3(1.07, .9, .88), min(blob(c, vec2(0, .872), vec2(.014, .012)) * .8 + blob(c, vec2(.052, .868), vec2(.026, .018)) * .6 + step(.118, d) * step(.8, v) * step(v, .9) * .5, 1.)); base *= mix(vec3(1), vec3(.95, .9, .93), blob(c, vec2(.033, .851), vec2(.016, .006)) * .7); // blood near the skin, tired under the eyes
    if (freckles.x > 0.) { float w = clamp(blob(c, vec2(.036, .862), vec2(.034, .02)) + blob(c, vec2(0, .862), vec2(.02, .022)) + .25 * blob(c, vec2(.02, .8), vec2(.07, .03)) + .12, 0., 1.), s = max(spots(c + freckles.y, 230., w * freckles.x), .7 * spots(c + freckles.y + .31, 420., w * freckles.x)); base *= mix(vec3(1), vec3(.6, .42, .3), s * .85); }
    for (int i = 0; i < 5; i++) if (moles[i].z > 0.) { float m = length((c - moles[i].xy) * vec2(1., 1.)) / moles[i].z; base = mix(base, vec3(.045, .022, .015), (1. - smoothstep(.55, 1.05, m + noise(c * 900.) * .25)) * .85); }
    base = mix(base, lin(blush.rgb) * mix(.6, 1.3, lum), blob(c, vec2(.056, .865), vec2(.026, .015)) * blush.a);
    float e = length(vec2(d / .0222, (v - .9085 + 21. * d * d) / .0168)); lipAt = 1. - smoothstep(.86, 1.02, e); vec3 lc = lin(lipstick.rgb) * mix(.55, 1.6, clamp(lum * 2.2, 0., 1.)); base = mix(base, lc, lipAt * lipstick.a); wet = lipAt * lipGloss.x;
    base = mix(base, lin(lids.rgb) * mix(.7, 1.3, lum), blob(c, vec2(.035, .8275), vec2(.017, .0085)) * lids.a); base = mix(base, lin(liner.rgb), blob(c, vec2(.035, .8335), vec2(.0185, .0038)) * liner.a);
    vec3 b3 = beardAt(c) * beard.xyz; float g3 = max(b3.x, max(b3.y, b3.z)) * beard.w * smoothstep(.15, .5, noise(c * 130.) + .5); if (g3 > 0.) { vec2 k = c * 760.; float close = clamp(1.5 - length(fwidth(k)) * 1.1, 0., 1.), dot3 = spots(c, 760., .85); base = mix(base, lin(beardTint) * .55 + base * vec3(.1, .12, .14), g3 * mix(.62, mix(.42, .95, dot3), close)); } }
  float sh = shadow(5., .0018), wide = shadow(14., .003);
  // light goes into the skin and comes out redder, a bit further on
  float r = dot(mix(D, N, .75), L), gr = dot(mix(D, N, .35), L), b = dot(D, L);
  vec3 w = vec3(.42, .18, .1); vec3 lit = .88 * pow(clamp((vec3(r, gr, b) + w) / (1. + w), 0., 1.), vec3(1.35, 1.15, 1.08)); vec3 through = mix(vec3(mix(sh, wide, .7), mix(sh, wide, .42), mix(sh, wide, .22)), vec3(wide), smoothstep(0., .4, scalp));
  through = max(through, 0.); vec3 all = base * KEY * lit * through;
  vec3 ao = pow(vec3(open), vec3(.75, 1.05, 1.15)); all += base * below(D) * ao * 1.25;
  vec3 R1 = normalize(vec3(.95, .35, -.8)), R2 = normalize(vec3(-1., .3, -.7)); float ro = smoothstep(.25, .9, open);
  all += base * (RIM1 * max((dot(D, R1) + .15) / 1.15, 0.) + RIM2 * max((dot(D, R2) + .15) / 1.15, 0.)) * ro * 1.1;
  float gloss = hasShine > .5 ? texture(shines, uv).r * 1.9 : 1.; gloss *= 1. - scalp * .96; gloss *= 1. + wet * 1.8 + .25 * blob(uv.yx, vec2(0, .874), vec2(.01, .01)) + .3 * lipAt; float rough = clamp(.47 - (gloss - 1.) * .1 - wet * .12, .2, .6), nv = max(dot(F, V), 0.);
  float sp = mix(spec(F, L, V, rough, .028), spec(F, L, V, rough * .62, .028), .28) * gloss; all += KEY * sp * sh * 1.15;
  all += (RIM1 * spec(F, R1, V, .5, .028) + RIM2 * spec(F, R2, V, .5, .028)) * ro * 1.3 * gloss;
  vec3 h = reflect(-V, F); all += around(h, .62) * (.022 + .32 * pow(1. - nv, 5.)) * gloss * smoothstep(.1, .8, open);
  color = vec4(film(all), 1.); }`;
const EYE = COMMON + `uniform vec3 eyeL, eyeR, iris, gaze, skyward; void main() { vec3 V = normalize(eye - p), L = normalize(sunAt); vec3 mid = distance(local, eyeL) < distance(local, eyeR) ? eyeL : eyeR; vec3 N = normalize(n); float open = smoothstep(.0, .7, x.x);
  if (texture(tex, uv).a < .3) discard; vec3 d = normalize(local - mid), sx = normalize(cross(skyward, gaze)); d = vec3(dot(d, sx), dot(d, cross(gaze, sx)), dot(d, gaze)); float r = acos(clamp(d.z, -1., 1.)) / .485, a = atan(d.y, d.x); // drawn by us: any color, no picture
  float f = noise(vec2(a * 22., r * 2.2)) * .55 + noise(vec2(a * 51. + 9., r * 4.)) * .45, ring = smoothstep(.72, 1., r + (f - .5) * .12), inner = smoothstep(.66, .34, r + (f - .5) * .22);
  vec3 in1 = iris * mix(.45, 1.75, f * f * 1.5) * mix(1., .16, ring); in1 = mix(in1, mix(iris, vec3(.3, .17, .06), .55) * mix(.6, 1.7, f), inner * .65);
  in1 *= smoothstep(.3, .37, r + (f - .5) * .03) * .97 + .012;
  float vein = smoothstep(.62, .9, 1. - abs(noise(vec2(a * 9., r * 5.) + noise(d.xy * 30.)) - .5) * 2.) * smoothstep(1.3, 2.3, r);
  vec3 wet = mix(vec3(.62, .58, .55), vec3(.6, .3, .25), vein * .28 + smoothstep(1.5, 2.8, r) * .32); vec3 base = mix(in1, wet, smoothstep(.95, 1.09, r));
  float lid = mix(.38, 1., smoothstep(.0052, -.001, dot(local - mid, skyward))), sh = shadow(6., .0012);
  vec3 all = base * (KEY * max((dot(N, L) + .3) / 1.3, 0.) * mix(.3, 1., sh) * .85 + below(N) * 1.05) * mix(.15, 1., open) * lid;
  vec3 h = reflect(-V, N); all += around(h, .02) * (.03 + .6 * pow(1. - max(dot(N, V), 0.), 5.)) * smoothstep(.15, .6, x.x) * mix(.5, 1.5, lid); color = vec4(film(all), 1.); }`;
const PLAIN = COMMON + `uniform float fuzz; uniform vec4 cloth, marks[2]; uniform vec3 dye, trim; uniform vec2 patchAt;
float other(vec3 c, float lo, float hi) { return smoothstep(lo, hi, length(c / max(c.r + c.g + c.b, .05) - cloth.rgb / (cloth.r + cloth.g + cloth.b))); }
// Cloth in any color: only how light the picture is counts. What has another hue than the cloth is a print (gone, inside marks) or piping (gets its own color).
float lightness(vec3 c) { const vec3 W = vec3(.25, .6, .15); return clamp(pow(dot(c, W) / dot(cloth.rgb, W), 2.2), .12, 3.); }
vec3 dyed(vec3 c) { if (cloth.a < .5) return lin(c); if (cloth.a > 2.5) return lin(dye); float shade = lightness(c); if (cloth.a < 1.5) return lin(dye) * shade;
  float mark = 0.; for (int i = 0; i < 2; i++) { vec2 a = smoothstep(vec2(0.), vec2(.02), uv - marks[i].xy) * smoothstep(vec2(0.), vec2(.02), marks[i].zw - uv); mark = max(mark, a.x * a.y); }
  float o = other(c, .05, .12); vec3 piped = mix(lin(dye) * shade, lin(trim), o); return mix(piped, lin(dye) * lightness(texture(tex, uv + patchAt).rgb), mark); } // real cloth from the back of the shirt goes where the print was
void main() { vec3 V = normalize(eye - p), N = normalize(n), L = normalize(sunAt); if (!gl_FrontFacing) N = -N; vec4 a = texture(tex, uv); if (a.a < .4) discard; vec3 m = has > .5 ? texture(bumps, uv).xyz * 2. - 1. : vec3(0, 0, 1); m.y = -m.y; N = bumped(N, normalize(m));
  vec3 base = clay > .5 ? vec3(.3) : dyed(a.rgb); base = mix(vec3(dot(base, vec3(.3, .55, .15))), base, 1. - .32 * fuzz) * tint; float sh = shadow(4., .002), open = x.x, nv = max(dot(N, V), 0.); vec3 all = base * (KEY * max((dot(N, L) + .08) / 1.08, 0.) * sh + below(N) * 1.25 * pow(open, 1.2));
  vec3 R1 = normalize(vec3(.95, .35, -.8)), R2 = normalize(vec3(-1., .3, -.7)); float ro = smoothstep(.2, .8, open); all += base * (RIM1 * max(dot(N, R1), 0.) + RIM2 * max(dot(N, R2), 0.)) * ro * 1.2;
  float rough = mix(.38, .7, fuzz); all += KEY * spec(N, L, V, rough, .035) * sh * .8 + (RIM1 * spec(N, R1, V, rough, .035) + RIM2 * spec(N, R2, V, rough, .035)) * ro;
  all += fuzz * base * (below(N) + KEY * .3 * sh) * pow(1. - nv, 3.) * 1.2 * open; color = vec4(film(all), 1.); }`;
const LASH = COMMON + `uniform float low; void main() { vec4 a = texture(tex, uv); vec3 N = normalize(n), L = normalize(sunAt); float al = a.a; if (low > 0. && local.y < low) al = smoothstep(.25, 1., al) * .5; vec3 base = tint; color = vec4(film(base * (KEY * max(dot(N, L) * .5 + .5, 0.) * .5 * shadow(4., .002) + below(N))), al * x.w); if (color.a < .02) discard; }`;
const HAIR = COMMON + `
float lobe(vec3 T, vec3 h, float e) { float d = dot(T, h), s = sqrt(max(1. - d * d, 0.)); return smoothstep(-1., 0., d) * pow(s, e); }
void main() { vec2 size = vec2(textureSize(tex, 0)); vec2 dx = dFdx(uv * size), dy = dFdy(uv * size); float level = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)))); vec4 a = texture(tex, uv); float al = a.a * (1. + level * .28);
  al *= smoothstep(0., .03, x.z); bool fine = x.w < .98; if (test > .5) { if (fine) discard; al = clamp((al - .42) / max(fwidth(al), .0001) + .5, 0., 1.); } else if (fine) al = min(al, 1.) * x.w * smoothstep(0., .3, x.z); else { if (al > .55) discard; al *= 1.1; }
  if (al < .03) discard; float id = fract(x.x + a.r), deep = a.g, lift = smoothstep(0., .9, x.y); vec3 V = normalize(eye - p), L = normalize(sunAt), N = normalize(n), T = normalize(t); if (dot(N, V) < 0.) N = normalize(N - 2. * dot(N, V) * V * .9);
  T = normalize(T + N * (id - .5) * .22); vec3 base = (clay > .5 ? vec3(.25) : lin(tint)) * mix(.62, 1.5, pow(id, 1.5)); base = mix(base * .72, base * vec3(1.25, 1.14, 1.), smoothstep(.1, 1., x.z));
  float inside = mix(.46, 1., lift) * mix(.45, 1., deep), sh = shadow(7., .004);
  float nl = dot(N, L), dif = clamp(mix(.25, 1., nl * .5 + .5) * smoothstep(-.35, .6, nl), 0., 1.); vec3 all = base * (KEY * dif * mix(.12, 1., sh) + below(N) * 1.5) * inside;
  vec3 h = normalize(L + V); float keep = smoothstep(-.3, .35, nl) * sh * inside; vec3 T1 = normalize(T + N * (-.1 + (id - .5) * .5)), T2 = normalize(T + N * (.16 + (id - .5) * .4));
  all += KEY * (vec3(.055) * lobe(T1, h, 130.) + sqrt(base) * .28 * lobe(T2, h, 28.) * mix(.35, 1.4, id)) * keep;
  vec3 R1 = normalize(vec3(.95, .35, -.8)), R2 = normalize(vec3(-1., .3, -.7)); float g1 = smoothstep(.0, .7, dot(N, R1) + .25), g2 = smoothstep(.0, .7, dot(N, R2) + .25);
  all += inside * (RIM1 * g1 * (sqrt(base) * .42 * lobe(T2, normalize(R1 + V), 14.) + base * .4) * lift + RIM2 * g2 * (sqrt(base) * .42 * lobe(T2, normalize(R2 + V), 14.) + base * .4) * lift);
  color = vec4(film(all), al); }`;
const DEPTH = `#version 300 es
precision highp float; in vec2 uv; in vec4 x; in vec3 p, n, t, local; in vec4 s; uniform sampler2D tex; uniform float cutout, strands; out vec4 color; void main() { if (strands > .5 && x.w < .9) discard; if (cutout > 0. && texture(tex, uv).a < cutout) discard; color = vec4(1.); }`;
const BACK = `#version 300 es
precision highp float; in vec2 at; out vec4 color; uniform float wide; float hash(vec2 a) { return fract(sin(dot(a, vec2(12.9, 78.2))) * 43758.5); }
void main() { vec2 a = (at - vec2(.5, .58)) * vec2(wide, 1.); float d = length(a); vec3 c = mix(vec3(.13, .3, .2), vec3(.012, .035, .03), smoothstep(.0, .95, d)); c = mix(c, vec3(.02, .05, .045), smoothstep(.25, -.1, at.y) * .6); c += (hash(gl_FragCoord.xy) - .5) * .012; color = vec4(pow(c, vec3(1. / 1.5)) * .72, 1.); }`;
const make = (v, f) => { const g = gl.createProgram(); for (const [k, t] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(k); gl.shaderSource(s, t); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) say(gl.getShaderInfoLog(s) + t.split('\n').map((l, i) => i + 1 + ' ' + l).filter((_, i) => gl.getShaderInfoLog(s).includes(`:${i + 1}:`)).join('\n')); gl.attachShader(g, s); } gl.linkProgram(g); const u = {}; return { g, u: (n) => u[n] ??= gl.getUniformLocation(g, n) }; };
const prog = { skin: make(VS, SKIN), eyes: make(VS, EYE), plain: make(VS, PLAIN), lash: make(VS, LASH), hair: make(VS, HAIR), depth: make(VS, DEPTH), back: make('#version 300 es\nout vec2 at; void main(){ at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(at * 2. - 1., 0, 1); }', BACK) };
// ---- textures ----
const filter = () => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
const image = (() => { const all = {}; return (u) => all[u] ??= new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); filter(); ok(t); }; i.onerror = () => no(new Error(u)); i.src = '/mh/' + u; }); })();
/** What's on the face: stubble, freckles, moles and makeup. */
function marks(g, r, hue) { const four = (o, c = '#000000') => [...rgb(o?.color ?? c), o?.amount ?? 0], b = r.beard ?? {}, at = { full: [1, 1, 1], short: [1, 1, 1], long: [1, 1, 1], goatee: [0, 1, 1], mustache: [0, 1, 0], strap: [1, 0, 1] }[b.style] ?? [1, 1, 1];
  gl.uniform4f(g.u('beard'), ...at, b.stubble ?? (b.style ? 0.8 : 0)); gl.uniform3fv(g.u('beardTint'), b.color ? rgb(b.color) : hue); gl.uniform2f(g.u('freckles'), r.freckles ?? 0, r.freckleSeed ?? 0.13);
  gl.uniform3fv(g.u('moles'), [0, 1, 2, 3, 4].flatMap((i) => r.moles?.[i] ?? [0, 0, 0])); gl.uniform4fv(g.u('blush'), four(r.blush)); gl.uniform4fv(g.u('lipstick'), four(r.lips)); gl.uniform4fv(g.u('lids'), four(r.lids)); gl.uniform4fv(g.u('liner'), four(r.liner)); gl.uniform2f(g.u('lipGloss'), r.lips?.gloss ?? 0, 0); }
/** Four strips of strands: red is which strand, green how far in front it is. */
function strands() { const w = 1024, h = 1024, o = new Uint8Array(w * h * 4); let a = 9; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  for (let k = 0; k < 4; k++) { const many = [54, 44, 34, 24][k]; for (let i = 0; i < many; i++) { const z = (i + 1) / many, u0 = (rnd() + rnd() + rnd()) / 3 * 0.96 + 0.02, start = rnd() * 0.1 + Math.abs(u0 - 0.5) * 0.22, end = 0.62 + 0.38 * Math.sqrt(rnd()), b1 = (rnd() - 0.5) * 0.16, b2 = (rnd() - 0.5) * 0.1, f = rnd() * 6.3, wd = 1.3 + rnd() * 2, id = rnd() * 255;
    for (let y = Math.floor(h * start); y < h * end; y++) { const t = y / h, e = t / end, x = (k + Math.min(0.97, Math.max(0.03, u0 + (0.5 - u0) * 0.3 * e * e + b1 * e * e + b2 * Math.sin(e * 5 + f) * e))) * 256, r = wd * (e > 0.5 ? 1 - (e - 0.5) / 0.5 * 0.88 : Math.min(1, 0.3 + (t - start) * 14)); for (let j = Math.floor(x - r - 1); j <= x + r + 1; j++) { const cov = Math.min(1, Math.max(0, r - Math.abs(j + 0.5 - x) + 0.5)); if (cov <= 0 || j < k * 256 || j >= k * 256 + 256) continue; const p = (y * w + j) * 4; if (cov * 255 >= o[p + 3] || cov > 0.6) { o[p] = id; o[p + 1] = (0.25 + 0.75 * z) * 255 * (0.72 + 0.28 * (1 - Math.abs(j + 0.5 - x) / (r + 1))); } o[p + 3] = Math.max(o[p + 3], cov * 255); } } } }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.generateMipmap(gl.TEXTURE_2D); filter(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
/** Rounds a mesh: every edge that's too long gets a middle point on the curve its two ends describe. */
function rounder(P, N, U, X, I, long) { P = [...P]; N = [...N]; U = [...U]; X = [...X];
  for (let pass = 0; pass < 2; pass++) { const made = new Map(), out = []; const half = (a, b) => { const k = a < b ? a * 4e6 + b : b * 4e6 + a; let m = made.get(k); if (m !== undefined) return m; const at = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]], p = at(P, a), r = at(P, b), d = sub(r, p), l = Math.hypot(...d); if (l < long(p, r)) { made.set(k, -1); return -1; }
      const n = at(N, a), o = at(N, b), da = dot(d, n), db = dot(d, o), nn = norm([0, 1, 2].map((i) => n[i] + o[i])), sharp = dot(n, o) < 0.2; m = P.length / 3; for (let i = 0; i < 3; i++) { P.push((p[i] + r[i]) / 2 + (sharp ? 0 : (db * o[i] - da * n[i]) / 8)); N.push(nn[i]); } for (let i = 0; i < 2; i++) U.push((U[a * 2 + i] + U[b * 2 + i]) / 2); for (let i = 0; i < 4; i++) X.push((X[a * 4 + i] + X[b * 4 + i]) / 2); made.set(k, m); return m; };
    for (let i = 0; i < I.length; i += 3) { const v = [I[i], I[i + 1], I[i + 2]], m = [half(v[0], v[1]), half(v[1], v[2]), half(v[2], v[0])], n = m.filter((q) => q >= 0).length; if (!n) out.push(...v); else if (n === 3) out.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]);
      else { let s = n === 1 ? m.findIndex((q) => q >= 0) : (m.findIndex((q) => q < 0) + 1) % 3; const a = v[s], b = v[(s + 1) % 3], c = v[(s + 2) % 3], x = m[s], y = m[(s + 1) % 3]; if (n === 1) out.push(a, x, c, x, b, c); else out.push(x, b, y, a, x, y, a, y, c); } }
    I = out; }
  return [new Float32Array(P), new Float32Array(N), new Float32Array(U), new Float32Array(X), new Uint32Array(I)]; }
// ---- the person ----
async function person(ask) { const b = await (await fetch('/person?r=' + encodeURIComponent(JSON.stringify(ask)))).arrayBuffer(); const l = new DataView(b).getUint32(0, true); let info; try { info = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))); } catch { throw new Error(new TextDecoder().decode(b).slice(0, 600)); }
  for (const p of info.parts) { p.vao = gl.createVertexArray(); gl.bindVertexArray(p.vao); const get = ([at, n, k]) => k === 'u' ? new Uint32Array(b.slice(4 + l + at, 4 + l + at + n * 4)) : new Float32Array(b.slice(4 + l + at, 4 + l + at + n * 4));
    const attr = (i, d, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); };
    const A = p.arrays; let P = get(A.P), N = get(A.N), U = get(A.U), I = get(A.I), X = A.X ? get(A.X) : null; if (!X) { const o = get(A.A); X = new Float32Array(o.length * 4); o.forEach((v, i) => { X[i * 4] = v; X[i * 4 + 3] = 1; }); }
    if (/skin|cloth/.test(p.name)) { const neck = info.eye[1] - 0.14; [P, N, U, X, I] = rounder(P, N, U, X, I, (a) => a[1] > neck && p.name === 'skin' ? 0.008 : 0.022); }
    attr(0, P, 3); attr(1, N, 3); attr(2, U, 2); attr(3, X, 4); if (A.T) attr(4, get(A.T), 3); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); p.count = I.length;
    gl.bindVertexArray(null); if (p.texture) p.tex = await image(p.texture); if (p.normal) p.bump = await image(p.normal); if (p.shine) p.gloss = await image(p.shine); }
  const off = (q.get('off') ?? '').split(','); info.parts = info.parts.filter((p) => !off.includes(p.name)); return info; }
const SIZE = 2048, far = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, far); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT32F, SIZE, SIZE, 0, gl.DEPTH_COMPONENT, gl.FLOAT, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
const room = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, room); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, far, 0);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), strip = strands();
export function draw(info, { view = 'face', turn = 0, up = 0, x = 0, y = 0, w = c.width, h = c.height } = {}) {
  const e = info.eye, close = view === 'face', mid = view === 'bust', t = close ? [0, e[1] - 0.008, e[2] - 0.06] : mid ? [0, e[1] - 0.12, e[2] - 0.08] : [0, (info.low + e[1] + 0.13) / 2, 0], dist = close ? 1.5 : mid ? 1.9 : 4.6, tall = close ? num('zoom', 0.36) : mid ? 0.62 : (e[1] + 0.13 - info.low) * 1.13;
  const cam = [t[0], t[1] + dist * Math.sin(up), t[2] + dist * Math.cos(up)], V = mul(lens(2 * Math.atan(tall / 2 / dist), w / h, 0.2, 12), see(cam, t)); const spin = (() => { const a = Math.cos(turn), b = Math.sin(turn), z = t[2]; return new Float32Array([a, 0, -b, 0, 0, 1, 0, 0, b, 0, a, 0, -b * z, 0, z - a * z, 1]); })();
  const sunAt = norm([-0.75, 0.62, 0.9]), reach = close ? 0.24 : mid ? 0.42 : 1.02, L = mul(box(reach, 0.2, 5), see(t.map((v, i) => v + sunAt[i] * 2.5), t));
  const parts = info.parts, use = (g, cam) => { gl.useProgram(g.g); gl.uniformMatrix4fv(g.u('cam'), false, cam); gl.uniformMatrix4fv(g.u('sun'), false, L); gl.uniformMatrix4fv(g.u('spin'), false, spin); gl.uniform3fv(g.u('eye'), cam === V ? camAt : camAt); gl.uniform3fv(g.u('sunAt'), sunAt); gl.uniform1f(g.u('texel'), 1 / SIZE * 0.24 / reach * 1.6); ['tex', 'bumps', 'shines', 'shade'].forEach((n, i) => gl.uniform1i(g.u(n), i)); gl.uniform1f(g.u('clay'), num('clay', 0)); }, camAt = cam;
  const put = (p) => { gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0); }, tex = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t ?? null); };
  tex(3, null); gl.bindFramebuffer(gl.FRAMEBUFFER, room); gl.viewport(0, 0, SIZE, SIZE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); use(prog.depth, L);
  for (const p of parts) { if (/brows|teeth|eyes/.test(p.name)) continue; const cut = p.name === 'hair' ? 0.5 : p.name === 'lashes' ? 0.5 : p.name === 'cloth' ? 0.4 : 0; gl.uniform1f(prog.depth.u('cutout'), cut); gl.uniform1f(prog.depth.u('strands'), p.name === 'hair' ? 1 : 0); tex(0, p.name === 'hair' ? strip : p.tex); put(p); } gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(x, y, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.useProgram(prog.back.g); gl.uniform1f(prog.back.u('wide'), w / h); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); tex(3, far);
  const hue = rgb(info.person.hairColor), which = { skin: 'skin', eyes: 'eyes', teeth: 'plain', cloth: 'plain' }; gl.disable(gl.CULL_FACE);
  for (const p of parts) { const k = which[p.name]; if (!k) continue; const g = prog[k]; use(g, V); tex(0, p.tex); tex(1, p.bump); tex(2, p.gloss); gl.uniform1f(g.u('has'), p.bump ? 1 : 0); gl.uniform1f(g.u('hasShine'), p.gloss ? 1 : 0); gl.uniform3fv(g.u('tint'), p.tint ? rgb(p.tint).map((v) => v * 2) : [1, 1, 1]); if (k === 'skin') { gl.uniform3fv(g.u('hairTint'), hue); gl.uniform3fv(g.u('skull'), info.skull); gl.uniformMatrix3fv(g.u('headed'), false, [...info.sideways, ...info.skyward, ...info.ahead]); gl.uniform1fv(g.u('line'), info.line); gl.uniform1f(g.u('hairy'), info.person.hair ? 1 : 0); marks(g, info.person, hue); } gl.uniform1f(g.u('fuzz'), p.name === 'teeth' ? 0 : p.fuzz ?? 1); if (k === 'plain') { const d = p.dye, o = p.cloth ? rgb(p.cloth) : [1, 1, 1]; gl.uniform4f(g.u('cloth'), ...o, !d ? 0 : { tint: 1, plain: 2, flat: 3 }[p.how ?? 'tint']); gl.uniform3fv(g.u('dye'), rgb(d ?? '#ffffff')); gl.uniform3fv(g.u('trim'), rgb(p.trim ?? d ?? '#ffffff')); gl.uniform2fv(g.u('patchAt'), p.patch ?? [0, 0]); gl.uniform4fv(g.u('marks'), [0, 1].flatMap((i) => p.marks?.[i] ?? [2, 2, 2, 2])); } if (k === 'eyes') { gl.uniform3fv(g.u('eyeL'), info.ball[0]); gl.uniform3fv(g.u('eyeR'), info.ball[1]); const gaze = norm(info.ahead.map((v, i) => v * 0.75 + [0, 0, 1][i] * 0.25)); gl.uniform3fv(g.u('gaze'), gaze); gl.uniform3fv(g.u('skyward'), info.skyward); gl.uniform3fv(g.u('iris'), rgb(info.person.iris ?? '#5f7a52').map((v) => v ** 2.2)); } put(p); }
  const hair = parts.filter((p) => p.name === 'hair'), thin = parts.filter((p) => /brows|lashes/.test(p.name));
  if (hair) { use(prog.hair, V); tex(0, strip); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.uniform1f(prog.hair.u('test'), 1); for (const p of hair) { gl.uniform3fv(prog.hair.u('tint'), p.color ? rgb(p.color) : hue); put(p); } gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); use(prog.lash, V); for (const p of thin) { tex(0, p.tex); gl.uniform1f(prog.lash.u('low'), p.name === 'lashes' ? e[1] - 0.0015 : 0); gl.uniform3fv(prog.lash.u('tint'), (p.name === 'brows' ? hue.map((v) => v ** 2.2 * 0.8) : [0.006, 0.005, 0.005])); put(p); }
  if (hair) { use(prog.hair, V); tex(0, strip); gl.uniform1f(prog.hair.u('test'), 0); for (const p of hair) { gl.uniform3fv(prog.hair.u('tint'), p.color ? rgb(p.color) : hue); put(p); } } gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
}
document.getElementById('all').append(c);
const asks = JSON.parse(q.get('list') ?? '[{}]').map((a) => ({ who: q.get('who') ?? 'one', ...JSON.parse(q.get('r') ?? '{}'), ...a })), turns = (q.get('turns') ?? '0').split(',').map(Number), views = (q.get('view') ?? 'face').split(',');
const cells = asks.flatMap((a) => views.flatMap((v) => turns.map((t) => [a, v, t]))), cols = num('cols', cells.length), rows = Math.ceil(cells.length / cols), cw = Math.floor(c.width / cols), ch = Math.floor(c.height / rows), made = new Map();
gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); let i = 0;
for (const [a, v, t] of cells) { const k = JSON.stringify(a); if (!made.has(k)) made.set(k, await person(a)); draw(made.get(k), { view: v, turn: t, up: num('up', 0.03), x: (i % cols) * cw, y: (rows - 1 - Math.floor(i / cols)) * ch, w: cw, h: ch }); i++; }
if (gl.getError()) say('gl'); window.again = () => cells.forEach(([a, v, t], i) => draw(made.get(JSON.stringify(a)), { view: v, turn: t, up: num('up', 0.03), x: (i % cols) * cw, y: (rows - 1 - Math.floor(i / cols)) * ch, w: cw, h: ch })); window.gl = gl; window.sizes = [...made.values()].map((m) => m.parts.map((p) => p.name + ' ' + p.count / 3).join(', '));
if (q.get('save')) await fetch('/save?n=' + q.get('save'), { method: 'POST', body: await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.93)) }); document.title = 'done';
