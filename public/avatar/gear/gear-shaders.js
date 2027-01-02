// How gear looks in the light, for the graphics card.
import { SUITED } from './gear-suit-shader.js';
import { PRESS } from '../imprint.js';

const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=2) in vec2 U; layout(location=3) in vec4 X;
  layout(location=4) in vec3 T; layout(location=5) in vec3 Q;
uniform mat4 cam, sun, spin; uniform float time, fall, wild, halo, low, wide; uniform int mode; uniform vec2 steel; out vec3 p, n, t, local;
  out vec2 uv; out vec4 x, s;
float bead(float a, float seed) { float b = .5 + .5 * sin(a * 33. - time * 1.2 * fall + seed * 5.),
    c = .5 + .5 * sin(a * 57. - time * 1.9 * fall + seed * 9. + 1.); b *= b * b; c *= c * c * c; return .28 + b * b * .62 + c * c * .4; }
float rise(float a, float at) { return X.w * bead(at, X.z) * sqrt(max(1. - a * a, 0.)) * .0024; }
void main() { vec3 q = P, m = N; x = X; uv = U; t = vec3(0);
  if (mode == 1) { // a stream: beads of it run along
    float a = X.x, b = bead(X.y, X.z), w = .72 + .5 * b; vec3 across = T * w, off = vec3(N.x, 0, 0);
      q = P + T * a * (w - 1.) + off * (rise(a, X.y) + .0002);
      vec3 da = across * .1 + off * (rise(min(a + .1, 1.), X.y) - rise(max(a - .1, -1.), X.y)) * .5,
      dt = vec3(0, .006, 0) + off * (rise(a, X.y + .004) - rise(a, X.y - .004)) * .9; m = normalize(cross(dt, da));
      if (m.x * N.x < 0.) m = -m; x = vec4(1., b, a, 1.); }
  if (mode == 2) { // it pours over the blade first, then the crests break
    float two = clamp(wild * 2., 0., 1.), three = clamp(wild * 2. - 1., 0., 1.), at = clamp(X.y, 0., 1.);
      float g = smoothstep(at * .8, at * .8 + .3, two * 1.12), e = smoothstep(X.x * .5, X.x * .5 + .5, three);
      e *= 1. + .12 * sin(e * 3.1416) * X.x;
    vec3 thin = vec3(T.x * .1, steel.x + (T.y - steel.x) * .925, T.z * .08); q = mix(mix(thin, T, g), P, e * g);
      m = normalize(mix(Q, N, clamp(e, 0., 1.)) + 1e-5);
    float k1 = q.y * 46. - time * 1.3 * fall + X.z * 2. + q.z * 30., k2 = q.y * 21. - time * .8 * fall - q.z * 24.;
      float h = (sin(k1) * .0008 + sin(k2) * .0015) * g; q += m * h * vec3(.8, .5, 1.);
      m = normalize(m - vec3(0, 1, 0) * (cos(k1) * .030 + cos(k2) * .030) * g - vec3(0, 0, 1) * (cos(k1) * .018 - cos(k2) * .030) * g);
    float free = X.x * e; q += free * vec3(sin(time * 1.6 + X.z * 2.), cos(time * 1.25 + X.z * 3.) * 1.3,
        sin(time * 2. + X.z * 5.)) * .0055; if (X.z > 19.) { float c = fract(time * .21 + X.z * .37); vec3 mid = P - N * X.w;
        q = mid + (q - mid) * (e < .5 ? 0. : sin(min(c * 1.08, 1.) * 3.1416)); q += (mid - T) * vec3(.8, .5, .8) * (c - .4) * e; }
    x = vec4(1., X.w * 90. * g * (1. + free), X.x, g); }
  if (halo > 0.) q += m * halo;
  if (mode == 3) { // a fish: its tail beats, and it swims around the person
    float id = X.y, c = -time * (.42 + .07 * fract(id * .618)) + id * 2.399, R = .50 + .13 * sin(id * 4. + time * .23),
      y = .95 + .48 * sin(id * 2.3 + time * .21) + .05 * sin(time * 1.3 + id);
      q.x += sin(time * 8.5 + id * 2. + P.z / X.w * 1.9) * X.z * X.w * .26;
      m.z += cos(time * 8.5 + id * 2. + P.z / X.w * 1.9) * X.z * .35 * sign(m.x) * abs(m.x);
    vec3 f = vec3(-sin(c), .12 * cos(id * 2.3 + time * .21), cos(c)) * -1.; f = normalize(f);
      vec3 r = normalize(cross(vec3(0, 1, 0), f)), u = cross(f, r); mat3 to = mat3(r, u, f); q = to * q + vec3(cos(c) * R, y, sin(c) * R);
      m = normalize(to * m); x = vec4(1.); }
  if (mode == 4) { // a bat: it flaps, glides, and circles the person in big uneven loops
    float id = X.y, go = time * (.62 + .11 * fract(id * .618)), c = (mod(id, 2.) < .5 ? -1. : 1.) * go + id * 2.399,
      way = mod(id, 2.) < .5 ? -1. : 1., R = .72 + .14 * sin(id * 4. + time * .31),
      y = 1.28 + .42 * sin(id * 2.3 + time * .37) + .06 * sin(time * 2.1 + id);
    float beat = sin(time * (15. + 3. * fract(id * .37)) + id * 2.), calm = smoothstep(.1, .6, sin(time * .9 + id * 3.));
      beat = mix(beat, .35, calm * .85); float a = beat * .85 * X.z, far = abs(P.x), side = sign(P.x); q.x = side * far * cos(a);
      q.y += far * sin(a) + abs(beat) * -.06 * X.w; m = normalize(vec3(m.x * cos(a) - side * sin(a) * m.y, m.y * cos(a), m.z));
    vec3 f = normalize(vec3(-sin(c) * way, .16 * cos(id * 2.3 + time * .37), cos(c) * way)), r = normalize(cross(vec3(0, 1, 0), f)),
      u = cross(f, r); r = normalize(r + u * .35 * way); u = cross(f, r); mat3 to = mat3(r, u, f);
      q = to * q + vec3(cos(c) * R, y, sin(c) * R); m = normalize(to * m); x = vec4(1.); }
  local = q; vec4 w = spin * vec4(q, 1.); p = w.xyz; n = mat3(spin) * m; s = sun * w; gl_Position = cam * w; }`;

// One drop from start to end: it gathers, pulls a thread, lets go, falls and bursts on the floor.
const DROP = `#version 300 es
precision highp float;
layout(location=0) in vec3 P; layout(location=1) in vec4 A; layout(location=2) in vec4 B; uniform mat4 cam, sun, spin;
  out vec3 p, n, t, local; out vec2 uv; out vec4 x, s;
vec2 shape(float u) { float r = B.y, L = B.x; // radius and how far down, from the top (0) to the bottom (1)
  if (A.w > 1.5) { float g = A.w - 2., o = r * (1. + 3.4 * sqrt(g)), up = r * .5 * (1. - g) + .0009;
      o *= 1. + .16 * sin(atan(P.z, P.x) * 3. + A.x * 900.) + .07 * sin(atan(P.z, P.x) * 5. + A.z * 700.); float a = u * 1.5708;
      return vec2(sin(a) * o * step(.001, u), L - cos(a) * up); }
  float a = clamp((u - .38) / .62, 0., 1.), c = L - r, tip = A.w < .5 ? mix(2.55, 2.1, smoothstep(r * 2., r * 6., L)) : 2.5,
    ang = mix(tip, 0., a); vec2 o = vec2(sin(ang) * r, c + cos(ang) * r);
  if (u < .38) { float b = u / .38; vec2 e = vec2(sin(tip) * r, c + cos(tip) * r); float d = b * e.y;
      o = A.w < .5 ? vec2(mix(B.z + B.w * exp(-d / .0045), e.x, smoothstep(.45, 1., b)), d) :
      vec2(e.x * b * b * (1.6 - .6 * b), mix(e.y - r * 1.1, e.y, b)); } return o; }
void main() { float u = P.y; vec2 a = shape(u), b = shape(min(u + .02, 1.)), c = shape(max(u - .02, 0.)), d = b - c;
    vec3 o = vec3(P.x, 0, P.z); vec3 q = A.xyz + o * a.x - vec3(0, a.y, 0);
    vec3 m = normalize(o * max(d.y, 1e-6) + vec3(0, d.x, 0) + vec3(0, u > .99 ? -1e-3 : 0., 0));
    if (A.w > 1.5) m = normalize(o * (1. - cos(u * 1.57)) * .8 + vec3(0, 1, 0));
  local = q; uv = vec2(u); t = vec3(0); x = vec4(1., B.y * 130., A.w > 1.5 ? -1. : 0., A.w > 1.5 ? clamp(3. - A.w, 0., 1.) : 1.);
    vec4 w = spin * vec4(q, 1.); p = w.xyz; n = mat3(spin) * m; s = sun * w; gl_Position = cam * w; }
`;

// Cloth that somebody wears: bent by up to four bones, and below the waist or the shoulders moved by the falling net.
const WORN = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=2) in vec2 U; layout(location=3) in vec4 X;
layout(location=4) in uvec4 J; layout(location=5) in vec4 W; layout(location=6) in uvec4 D0; layout(location=7) in uvec4 D1;
layout(location=8) in vec4 E0; layout(location=9) in vec4 E1;
layout(std140) uniform Bones { vec4 bone[240]; }; uniform vec4 off[128], turn[128]; uniform mat4 cam, sun, spin;
  uniform vec3 eye, sunAt; uniform float ahead; uniform vec3 line; // line: how wide the edge around it is, in meters, and 2 / the picture
out vec3 p, n, t, local; out vec2 uv; out vec4 x, s;
void main() { vec4 a = vec4(0), b = vec4(0), c = vec4(0), o = vec4(0), r = vec4(0);
  for (int i = 0; i < 4; i++) { int k = int(J[i]) * 3; a += bone[k] * W[i]; b += bone[k + 1] * W[i]; c += bone[k + 2] * W[i];
    o += off[D0[i]] * E0[i] + off[D1[i]] * E1[i]; r += turn[D0[i]] * E0[i] + turn[D1[i]] * E1[i]; }
  vec4 q = vec4(P, 1.); q = vec4(dot(a, q) + o.x, dot(b, q) + o.y, dot(c, q) + o.z, 1.);
    vec3 m = vec3(dot(a.xyz, N), dot(b.xyz, N), dot(c.xyz, N));
  if (r.w > .01) { r = normalize(r); m += 2. * cross(r.xyz, cross(r.xyz, m) + r.w * m); }
  local = P; uv = U; x = X; t = vec3(dot(E0, vec4(1.)) + dot(E1, vec4(1.)), 0, 0); vec4 w = spin * q; p = w.xyz; n = mat3(spin) * m;
      s = sun * w;
  // hanging cloth is drawn a little nearer than it is, so a knee that comes a bit too far stays under it
  vec3 V = normalize(eye - p); float all = dot(E0, vec4(1.)) + dot(E1, vec4(1.)), hangs = clamp(all, 0., 1.);
  s = sun * vec4(p + sunAt * ahead * hangs * (all > 1. ? .3 : 1.), 1.);
    w.xyz += V * ahead * mix(.15, 1., hangs) *
      max(smoothstep(-.1, .25, dot(normalize(n), V)) - hangs * .7 * smoothstep(.0, -.3, dot(normalize(n), V)), clamp(all - 1., 0., 1.));
    gl_Position = cam * w;
  if (line.x > 0.) { // the back of it, a bit bigger: what shows is a thin edge
    vec2 o = (cam * vec4(normalize(n), 0.)).xy / line.yz, d = o / max(length(o), 1e-5);
    float px = max(line.x * length(vec3(cam[0][1], cam[1][1], cam[2][1])) / gl_Position.w / line.z, 1.1);
    gl_Position.xy += d * px * line.yz * gl_Position.w; gl_Position.z += .0006 * gl_Position.w; } }
`;
const NOTHING = `#version 300 es
precision mediump float; void main() {}`;

const SHARED = `
uniform vec3 tone, glow, flow; uniform float rough, power, time, wild, halo, fade; uniform int kind, show; uniform vec4 look;
  uniform sampler2D behind; uniform vec4 cell; uniform mat4 cam;
float bumpy(vec3 a) { vec3 i = floor(a), f = fract(a); f = f * f * (3. - 2. * f);
    vec2 k = i.xy + i.z * 37.17, j = i.xy + (i.z + 1.) * 37.17;
    return mix(mix(mix(hash(k), hash(k + vec2(1, 0)), f.x), mix(hash(k + vec2(0, 1)), hash(k + vec2(1, 1)), f.x), f.y),
      mix(mix(hash(j), hash(j + vec2(1, 0)), f.x), mix(hash(j + vec2(0, 1)), hash(j + vec2(1, 1)), f.x), f.y), f.z); }
// A photo studio for shiny things: a dark floor, a hard horizon and bright panels. That's what makes chrome look like chrome.
vec3 studio(vec3 d, float r) { float w = mix(.015, .55, r);
    vec3 sky = mix(vec3(.62, .74, .78), vec3(.055, .085, .1), smoothstep(-.05, .75, d.y)),
    ground = mix(vec3(.018, .026, .024), vec3(.15, .18, .165), smoothstep(-.05, -1., d.y));
    vec3 a = mix(ground, sky, smoothstep(-w, w, d.y + .04));
  float az = atan(d.x, d.z), b = mix(.03, .35, r);
    a += vec3(2.1, 2.2, 2.2) * smoothstep(.13 + b, .13 - b * .4, abs(az + 1.15)) * smoothstep(-.35 - b, -.2, d.y) * smoothstep(.85 + b, .7,
      d.y) * mix(1., .35, r); a += vec3(1.1, 1.35, 1.25) * smoothstep(.07 + b, .07 - b * .4, abs(az - .95)) * smoothstep(-.5 - b, -.3,
      d.y) * smoothstep(.8 + b, .65, d.y) * mix(1., .35, r);
  return a + around(d, r) * .62; }
vec3 bumps3(vec3 N, float h) { vec3 a = dFdx(p), b = dFdy(p); float u = dFdx(h), v = dFdy(h); vec3 r1 = cross(b, N), r2 = cross(N, a);
    float k = dot(a, r1); return normalize(abs(k) * N - sign(k) * (u * r1 + v * r2)); }
vec3 lamp(vec3 N, vec3 V, vec3 base, float r, float f0, float sh) {
    vec3 L = normalize(sunAt), R1 = normalize(vec3(.95, .35, -.8)), R2 = normalize(vec3(-1., .3, -.7));
    return base * (KEY * max(dot(N, L), 0.) * sh + below(N) * 1.25 * x.x + RIM1 * max(dot(N, R1), 0.) + RIM2 * max(dot(N, R2), 0.)) +
    KEY * spec(N, L, V, r, f0) * sh + RIM1 * spec(N, R1, V, r, f0) + RIM2 * spec(N, R2, V, r, f0); }
vec4 screenAt(vec3 q) { vec4 c = cam * vec4(q, 1.); return vec4(c.xy / c.w * .5 + .5, 0., 0.); }
vec2 tilt(vec3 N) { return vec2(dot(vec3(cam[0][0], cam[1][0], cam[2][0]), N) / length(vec3(cam[0][0], cam[1][0], cam[2][0])),
      dot(vec3(cam[0][1], cam[1][1], cam[2][1]), N) / length(vec3(cam[0][1], cam[1][1], cam[2][1]))); }
vec3 seen(vec2 a) { return texture(behind, clamp(a, vec2(.002), vec2(.998)) ).rgb; }
// Bubbles caught in glass or liquid: little rings that rise.
float bubbles(vec2 a, float speed) { float o = 0.;
    for (int k = 0; k < 2; k++) { float z = k == 0 ? 62. : 130.; vec2 g = a * z; g.y -= time * speed * (k == 0 ? 1. : 1.5) * z * .05;
      vec2 i = floor(g), f = fract(g) - .5; float h = hash(i + float(k) * 17.); if (h < .86) continue;
      float r = mix(.1, .34, hash(i + 3.3)), d = length(f - (vec2(hash(i + 1.7), hash(i + 5.1)) - .5) * .3) / r;
      o += smoothstep(1., .85, d) * (smoothstep(.45, .95, d) * .8 + .12) + smoothstep(.3, .1, length(f / r + vec2(.35, -.35))) * .9; }
    return o; }
vec4 liquid(vec3 N, vec3 V, float thick, bool clear) {
    float nv = max(dot(N, V), 0.), rim = pow(1. - nv, 2.6), path = thick * mix(.5, 1.25, nv);
    vec3 deep = glow * (clear ? .17 : .42), under = vec3(0.);
  if (clear) { vec2 at = (gl_FragCoord.xy - cell.xy) / cell.zw; vec2 v = tilt(N);
      vec3 b = seen(at - v.xy * vec2(cell.w / cell.z, 1.) * .018 * min(thick, 1.5));
      under = pow(b, vec3(1.9)) * exp(-(1.1 - glow * .8) * path * 3.) * 1.1; }
  float swirl = bumpy(vec3(local.x * 30., local.y * 24. - time * .25, local.z * 30.)) * .6 + bumpy(vec3(local.zy * 62., time * .2)) * .4;
    float body = clear ? .24 + .34 * smoothstep(.44, .74, swirl) : .62;
  vec3 a = under * (clear ? 1. : 0.) + (deep * body * path + glow * rim * (clear ? 2.1 : 1.5) +
      mix(glow, vec3(1.), .55) * pow(rim, 3.) * .9) * (.35 + power * 1.25);
  if (clear) a /= max(1., max(a.r, max(a.g, a.b)) / .95); // light enough stays violet, more would turn it pink
  if (clear) a += mix(glow, vec3(1.), .5) * bubbles(local.zy, .5) * .09 * (.4 + power);
  vec3 h = reflect(-V, N); float f = .045 + .955 * pow(1. - nv, 5.);
    vec3 wet = studio(h, .03) * f * (clear ? .30 : 1.15) + KEY * spec(N, normalize(sunAt), V, clear ? .07 : .13, .05) * (clear ? .35 : .9);
    if (clear) { float w = max(wet.r, max(wet.g, wet.b));
      wet *= mix(mix(glow, vec3(1.), .45), vec3(1.), smoothstep(.2, 1., rim)) / (1. + w * 2.2); } a += wet; return vec4(a, 1.); }
`;
const PAINT = SHARED + PRESS + `
vec3 picture(vec2 a) { float line = .82 + .18 * sin(a.y * 620.); vec3 o;
    if (show == 0) { float k = floor(a.x * 7.); vec3 c = vec3(step(k, 0.) + step(1., k) * step(k, 1.) + step(4., k) * step(k, 5.),
        step(k, 3.), step(k, 0.) + step(2., k) * step(k, 2.) + step(4., k) * step(k, 4.) + step(6., k));
      c = k == 3. ? vec3(0, 1, 0) : k == 2. ? vec3(0, 1, 1) : c;
      o = a.y > .26 ? c * .72 : a.x < .2 ? vec3(.01, .03, .1) : a.x < .42 ? vec3(.9) : a.x < .62 ? vec3(.06, 0., .14) : vec3(.015); }
  else if (show == 1) { float y = a.y - .35 - .16 * sin(a.x * 5. + time * .6) - .07 * sin(a.x * 11. - time);
      float c = exp(-abs(y) * 5.) * step(0., y) + exp(-abs(y) * 30.);
      o = mix(glow, vec3(.45, .2, 1.), clamp(y * 2.2, 0., 1.)) * c * (.6 + .4 * noise(vec2(a.x * 40., time))) * 1.5 +
      vec3(.004, .012, .03) + step(.9965, hash(floor(a * vec2(90., 66.)))) * .5; }
  else if (show == 2) o = vec3(hash(floor(a * vec2(240., 180.)) + floor(time * 24.) * 7.1)) * vec3(.62, .68, .72);
  else { vec2 b = (a - .5) * vec2(1.35, 1.); float blink = mod(time, 3.7) < .13 ? .12 : 1.;
      float e = min(length((b - vec2(-.2, .12)) * vec2(1., 1. / blink)), length((b - vec2(.2, .12)) * vec2(1., 1. / blink)));
      float m = abs(length(b - vec2(0, .06)) - .3);
      float on = smoothstep(.062, .05, e) + smoothstep(.032, .02, m) * smoothstep(-.08, -.11, b.y); o = glow * (on * 1.5 + .05) + on * .25;
    }
  return o * line; }
uniform vec3 second, lining; uniform vec4 weave; // weave: wool 0, velvet 1, leather 2, satin 3; pattern: plain 0, damask 1, stripes 2
float shown = 1.; vec3 calm = vec3(-1.); uniform float edge;
/** Like the stone of a church window: a net of curved lines, and a flower of four circles in every opening. */
float leafy(vec2 u) { vec2 k = vec2(.046, .074), g = u / k, a = g - floor(g + .5), b = g - floor(g) - .5,
    q = abs((abs(a.x) + abs(a.y) < abs(b.x) + abs(b.y) ? a : b) * k); if (q.y > q.x) q = q.yx;
  float w = fwidth(u.x) + fwidth(u.y) + .00012, d = length(q - vec2(.0068, 0.)) - .0072,
    o = min(abs(d + .0008) - .0008, max(q.x + q.y * 1.6 - .0062, .0011 - q.y * .9 - abs(q.x - .0035) * .3));
  float f = cos(6.2832 * g.x) + cos(6.2832 * g.y) + .28 * cos(12.5664 * g.y) - .28, n = abs(f) / max(length(vec2(dFdx(f), dFdy(f))), 1e-4),
    line = smoothstep(1.3, .5, n) * .6;
  return max(smoothstep(w * .6, -w * .3, o), line * step(0., d)) * mix(1., .6, smoothstep(.001, .004, w)); }
// Lace: little flowers on a net. What is between the threads is open.
float laced(vec2 u) { vec2 g = u / .0019, h = abs(fract(vec2(g.x + g.y, g.x - g.y)) - .5);
    float w = fwidth(g.x) + fwidth(g.y), net = smoothstep(.36 - w, .36 + w, max(h.x, h.y));
  vec2 f = u / .0175; f.x += .5 * mod(floor(f.y), 2.); vec2 q = fract(f) - .5;
    float r = length(q), a = atan(q.x, q.y), d = r - (.27 + .10 * cos(a * 5.)), v = fwidth(f.y) + .01;
  float leaf = smoothstep(v, -v, d) * (1. - smoothstep(v, -v, abs(r - .12) - .018)) + smoothstep(v, -v, abs(d - .09) - .02);
    return max(mix(net * .9, .66, smoothstep(.0007, .0016, fwidth(u.x) + fwidth(u.y))), clamp(leaf, 0., 1.)); }
vec3 clothed(vec3 N, vec3 V, float sh) { bool inner = !gl_FrontFacing; vec3 base = inner ? lining : tone;
    float kind = inner ? 3. : weave.x, far = clamp(fwidth(uv.x) * 900., 0., 1.);
  if (weave.x > 3.5) { shown = x.y < .03 ? 1. : mix(laced(uv), .72, smoothstep(.004, .009, fwidth(uv.x) + fwidth(uv.y))); kind = 0.; }
  // wrinkles: soft ones everywhere, and the fine grain of the weave only up close
  float wide = bumpy(local * vec3(13., 7., 13.)) * .5 + bumpy(local * vec3(31., 15., 31.) + 4.) * .28;
    N = bumps3(N, wide * (kind == 2. ? .0075 : .0062));
  if (kind == 2.) { float g = bumpy(local * 330.) * .6 + bumpy(local * 760.) * .4; N = bumps3(N, g * .00016);
    } else if (kind != 3.) { vec2 q = uv * 950.; N = bumps3(N, (sin(q.x + q.y) * .5 + bumpy(local * 420.)) * .00009 * (1. - far)); }
  float orn = 0.; if (!inner && x.w > .5) orn = weave.y > 1.5 ? smoothstep(.0011, .0005, abs(fract(uv.x / .022) - .5) * .022) * .5 :
    weave.y > .5 ? leafy(uv) : 0.;
  float rim = min(x.y, x.w > .99 ? x.w - 1. : 1.), hem = inner ? 0. : smoothstep(.052, .040, rim),
    line = inner ? 0. : smoothstep(.115, .105, rim) * smoothstep(.08, .09, rim), seam = inner ? 0. : 1. - smoothstep(.0, .035, x.z);
  float nv = max(dot(N, V), 0.), metalish = max(hem, line) * weave.z;
    base = mix(base, kind == 3. ? base * 1.9 + second * .05 : mix(base, second, .22), orn);
    base = mix(base, second, max(hem, line) * weave.z);
  base *= mix(.82, 1.12, bumpy(local * 60.)) * (1. - .45 * seam); float r = kind == 0. ? .72 : kind == 1. ? .62 : kind == 2. ? .36 : .33;
    r = mix(r, .3, orn * .5); float open = x.x * (inner ? .55 : 1.);
  if (weave.w > .5) { calm = matte(base * 1.1, N, sh, open); return vec3(0.); }
  vec3 L = normalize(sunAt), R1 = normalize(vec3(.95, .35, -.8)), R2 = normalize(vec3(-1., .3, -.7));
    float k = kind == 2. ? .05 : kind == 3. ? .07 : .03;
  open *= mix(.55, 1., smoothstep(.3, 1., x.x));
    vec3 a = base * (KEY * max((dot(N, L) + .1) / 1.1, 0.) * sh * mix(.6, 1., x.x) * (kind == 1. ? .6 : 1.) +
      below(N) * 1.25 * pow(open, 1.3) + (RIM1 * max(dot(N, R1), 0.) + RIM2 * max(dot(N, R2), 0.)) * open);
  a += (KEY * spec(N, L, V, r, k) * sh + (RIM1 * spec(N, R1, V, r, k) + RIM2 * spec(N, R2, V, r, k)) * open) * (kind == 1. ? .4 : 1.);
    if (kind > 1.5) a += studio(reflect(-V, N), r) * (.03 + .35 * pow(1. - nv, 5.)) * open * (kind == 3. ? mix(vec3(1.), base * 4., .6) :
      vec3(1.));
  float fuzz = kind == 1. ? 3.4 : kind == 0. ? .9 : 0.; a += fuzz * (base + .012) * (below(N) + KEY * .35 * sh) * pow(1. - nv, 2.4) * open;
  a += metalish * second * KEY * spec(N, L, V, .35, .6) * sh; return a; }
` + SUITED + `
void main() { vec3 V = normalize(eye - p), N = normalize(n); if (!gl_FrontFacing && kind != 7) N = -N; float open = x.x; vec3 a;
  if (kind == 11) { color = vec4(suited(N), 1.); return; }
  if (halo > 0.) { float f = pow(max(dot(normalize(n), V), 0.), 2.4); color = vec4(glow * f * (.12 + .5 * power) * fade, 0.); return; }
  if (edge > .5) { vec3 c = pow(tone, vec3(1. / 2.2)); color = vec4(dot(tone, vec3(.33)) < .03 ? c + .17 : c * .42, 1.); return; }
  float sh = kind == 10 && weave.w > .5 ? shadow(9., .004) : shadow(4., .002); vec2 how = kind == 10 || kind == 2 ? press(N,
      lay.x + (x.w < -.5 ? 1. : 0.)) : vec2(0.);
  if (kind == 0) { float r = rough; if (look.x > .5) { float g = bumpy(local * vec3(900., 14., 900.)); N = bumps3(N, (g - .5) * .00006);
        r += (g - .5) * .12; } vec3 f0 = tone;
    if (look.y > 1.5) { float g = bumpy(local * 90.) * .6 + bumpy(local * 260.) * .4, w = pow(x.z, 2.6) * mix(.35, 1.1, g);
        f0 = mix(tone * mix(.45, 1.1, g), tone * .5 + vec3(.40, .39, .42), w); r = mix(r + (g - .5) * .2, .17, w);
        N = bumps3(N, g * .00012); } else if (look.y > .5) { float g = bumpy(local * 70.) * .6 + bumpy(local * 190.) * .4;
        r = clamp(r + (g - .5) * .28, .08, .6); f0 *= mix(.62, 1.08, g); } if (look.y < 1.5) f0 = mix(f0, mix(f0, vec3(.85), .3), x.z);
      if (look.y < 1.5) r = mix(r, r * .6, x.z);
    float nv = max(dot(N, V), 0.); vec3 h = reflect(-V, N), F = f0 + (1. - f0) * pow(1. - nv, 5.);
      a = studio(h, r) * F * mix(.35, 1., open) * mix(.55, 1., sh) + f0 * (KEY * spec(N, normalize(sunAt), V, max(r, .12), 1.) * sh);
    a += glow * (f0 * .5 + .05) * x.y * x.y * look.z * power * .55; }
  else if (kind == 1 || kind == 6) { vec3 base = tone; float r = rough;
      if (look.x > .5) { float g = bumpy(local * vec3(260., 9., 260.)), k = bumpy(local * vec3(70., 3., 70.));
        base *= mix(.5, 1.35, g * .5 + k * .5); } a = lamp(N, V, base, r, kind == 1 ? .045 : .03, sh);
      if (kind == 1) { float nv = max(dot(N, V), 0.); a += studio(reflect(-V, N), .05) * (.045 + .9 * pow(1. - nv, 5.)) * mix(.4, 1., open);
      } }
  else if (kind == 2) { vec3 q = local; float h = bumpy(q * 620.) * .5 + bumpy(q * 1300.) * .35, seam = 0.;
      if (look.x > 0.) { float g = fract(atan(q.x, q.z) / 6.2832 + q.y / look.x); seam = smoothstep(.0, .12, g) * smoothstep(1., .88, g);
        h = h * .35 + seam * 2.2; } N = bumps3(N, h * .00032);
      a = lamp(N, V, tone * mix(.75, 1.15, bumpy(q * 120.)) * (look.x > 0. ? mix(.35, 1., seam) : 1.), rough, .04, sh); }
  else if (kind == 10) a = clothed(N, V, sh);
  else if (kind == 4) { float f = max(dot(N, V), 0.); vec3 g = glow / max(max(glow.r, glow.g), max(glow.b, .001));
      a = mix(g, vec3(1.), look.x * .8 * smoothstep(.2, 1., f)) * (.35 + 2.3 * power); }
  else if (kind == 5) { vec3 h = reflect(-V, N); vec2 b = uv * 2. - 1.;
      a = picture(uv) * (.3 + 1.6 * power) * (1. - .35 * dot(b * b * b * b, vec2(1.))) + vec3(.006) +
      studio(h, .04) * (.04 + .9 * pow(1. - max(dot(N, V), 0.), 5.)); }
  else if (kind == 8) { a = liquid(N, V, .7 + x.y * .6, false).rgb;
      if (look.y > .5) { float up = bumpy(vec3(N.x * 2.5, local.y * 16. - time * .5, N.z * 2.5));
        a = a * (.35 + 1.1 * up * up) + mix(glow, vec3(1.), .5) * bubbles(vec2(atan(N.x, N.z) * .055, local.y), 3.) * .75 * (.4 + power);
        if (N.y > .5) a += glow * .6; } }
  color = vec4(marked(calm.x < 0. ? film(a) : calm, how), shown); }`;
// Glass bends what's behind it, colors it by how thick it is, and mirrors the studio.
const CLEAR = SHARED + `
uniform int pass; uniform vec2 steel; uniform float crystal;
  void main() { vec3 V = normalize(eye - p), N = normalize(n);
    if (kind == 9) { if (x.w < .02) discard; float fd = dot(N, V); if (fd < 0.) N = normalize(N - V * fd * 1.9); float lead = 0., pane = 1.;
      if (crystal > 0. && x.z > -.5) { vec2 wide = fwidth(vec2(local.z * 38. + local.y * 6., local.y * 15.));
        float far = crystal * smoothstep(1.6, .4, x.z) * smoothstep(.5, .2, max(wide.x, wide.y));
        if (far > 0.) { vec2 g = vec2(local.z * 38. + local.y * 6., local.y * 15.), i = floor(g), f = fract(g), c = vec2(0.),
          at1 = vec2(0.); float b = 9., e = 9.; for (int k = 0; k < 9; k++) {
            vec2 o = vec2(k % 3, k / 3) - 1., h = vec2(hash(i + o), hash(i + o + 9.1)) * .8 + .1; float d = length(o + h - f);
            if (d < b) { b = d; c = h - .5; at1 = o + h - f; pane = hash(i + o + 4.7); } }
          for (int k = 0; k < 25; k++) { vec2 o = vec2(k % 5, k / 5) - 2., h = vec2(hash(i + o), hash(i + o + 9.1)) * .8 + .1,
            q = o + h - f; if (length(q - at1) > .001) e = min(e, dot((q + at1) * .5, normalize(q - at1))); }
      lead = smoothstep(.075, .045, e) * far; pane = mix(1., mix(.45, 1.9, pane * pane), far);
        vec3 m = normalize(N + far * (normalize(cross(N, vec3(0., 1., .01))) * c.x + vec3(0., 1., 0.) * c.y) * .55);
        if (dot(m, V) > .05) N = m; } }
    vec4 a = liquid(N, V, clamp(x.y, .25, 1.6), true); if (x.z < -.5) a.rgb = liquid(N, V, 1.2, false).rgb * 1.5;
      if (x.z > -.5 && x.z < 10.) { float c = local.z / .011, along = smoothstep(steel.x + steel.y * 1.02, steel.x + steel.y * .7, local.y);
        a.rgb += (glow * 1.1 + mix(glow, vec3(1.), .5) * .25 * exp(-c * c * 5.)) * exp(-c * c) * along * (.25 + power) * (.75 +
          .25 * sin(local.y * 24. - time * 1.1)); } a.rgb *= pane; a.rgb /= max(1., max(a.r, max(a.g, a.b)) / 1.05);
      a.rgb = mix(a.rgb, studio(reflect(-V, N), .3) * .018 + vec3(.002, .001, .004), lead); color = vec4(film(a.rgb), 1.);
      if (fade < 1.) color = mix(vec4(seen((gl_FragCoord.xy - cell.xy) / cell.zw), 1.), color, 1.); color.a = x.w; return; }
  // skin: thin and dark, like a bat's wing
  if (!gl_FrontFacing) N = -N; float nv = max(dot(N, V), 0.); vec3 h = reflect(-V, N), m = studio(h, .03);
    float f = .04 + .96 * pow(1. - nv, 5.), dense = look.x, edge = pow(1. - nv, 1.6), skin = step(.92, dense); m *= mix(1., .22, skin);
  if (pass == 0) { vec3 a = m * (.04 + .6 * pow(1. - nv, 3.)) * (1. - skin); color = vec4(film(a * .8), clamp(max(a.r, a.g) * .5, 0., .6));
      return; }
  vec2 at = (gl_FragCoord.xy - cell.xy) / cell.zw; vec2 v = tilt(N);
    vec3 b = seen(at - v.xy * vec2(cell.w / cell.z, 1.) * look.y * (.25 + edge));
    vec3 tint = mix(vec3(1.), tone, clamp(dense * (.5 + 1.1 * edge) + look.w, 0., 1.)); b *= tint * (1. - .25 * edge);
  vec3 a = m * f * 1.1 + KEY * spec(N, normalize(sunAt), V, .1, .05) * .8 + tone * edge * .10 + glow * edge * power * max(look.z, 0.);
    if (look.z < 0.) { float w = uv.x * 3.2 + sin(uv.y * 4. + time * .5) * .4 + nv * 1.6, band = .5 + .5 * sin(w * 2.4 + time * .4);
      a += (mix(tone, glow, band) * (.10 + .30 * band * band) + glow * .35 * smoothstep(.75, 1., uv.x)) * (.25 + power) * (.45 +
        .55 * smoothstep(.0, .5, uv.x)); float cellx = abs(fract(uv.x * 26.) - .5) * 2.,
      celly = abs(fract(uv.y * 7. + floor(uv.x * 26.) * .5) - .5) * 2.;
      a += tone * (smoothstep(.90, 1., cellx) + smoothstep(.93, 1., celly)) * .10; }
  if (look.z > 0. && skin < .5) a += mix(glow, vec3(1.), .6) * bubbles(local.zy, 1.2) * .3 * (.4 + power);
    if (skin > .5) { float g = bumpy(local * 26.) * .6 + bumpy(local * 75.) * .4;
      a = a * .5 + tone * (.07 + .34 * g * g) + glow * power * (.018 + .20 * edge); } vec3 c = film(a); color = vec4(b + c - b * c, 1.); }
`;


// Light in the air: bubbles, curtains of aurora, the dial on the floor, flames and sparks.
const AIR = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=3) in vec4 X; uniform mat4 cam, spin; uniform float time, size;
  uniform int kind; uniform vec3 eye; out vec3 p; out vec2 uv; out vec4 x;
void main() { vec3 q = P, r = normalize(vec3(cam[0][0], cam[1][0], cam[2][0])), u = normalize(vec3(cam[0][1], cam[1][1], cam[2][1]));
    uv = P.xy; x = X; vec4 w;
  if (kind == 0) { float life = fract(X.z + time * mix(.045, .1, X.w)), a = X.x * 6.283 + sin(time * .5 + X.y * 20.) * .25,
      d = .30 + .42 * X.y; vec3 c = vec3(cos(a) * d + sin(time * 1.3 + X.x * 30.) * .018, life * 2.05, sin(a) * d); w = spin * vec4(c, 1.);
      float s = (.0065 + .034 * X.w) * smoothstep(0., .06, life) * smoothstep(1., .96, life);
      s *= 1. + .05 * sin(time * 5. + X.x * 40.) * P.x; w.xyz += (r * P.x + u * P.y) * s;
      x.z = smoothstep(0., .1, life) * smoothstep(1., .93, life); }
  else if (kind == 1) { float l = X.y, a = mix(-1.5, 1.5, P.x), g = P.x * 9. + l * 2.1;
      float wave = sin(g + time * .35 * (1. + l * .2)) * .10 + sin(g * 2.3 - time * .5) * .04, R = .50 + .13 * l + wave,
      h = (1.25 + .3 * sin(P.x * 5. + l * 2. + time * .2)) * X.z;
      w = spin * vec4(sin(a) * R * 1.25, .12 + .1 * l + P.y * h, -cos(a) * R - .05, 1.); }
  else if (kind == 2) { uv = P.xy * 1.35; w = spin * vec4(P.x * X.x * 1.35, .004, -P.y * X.x * 1.35, 1.); }
  else if (kind == 3) { float j = X.z, f = time * 3.2;
      float n = sin(j * 21. - f * 2. + X.x * 3.) * .35 + sin(j * 43. - f * 3.1 + X.y * 4.) * .25; vec4 c = spin * vec4(P, 1.); w = c;
      vec3 ax = normalize(mat3(spin) * vec3(0, 1, 0)), side = normalize(cross(ax, eye - c.xyz)), to = cross(side, ax);
      vec3 o = side * X.x + to * X.y; w.xyz += o * X.w * size * (1. + n * .45) * smoothstep(0., .08, j) * (1. - .55 * j) +
      vec3(0, 1, 0) * max(n, 0.) * .012; uv = vec2(atan(X.y, X.x), j); x.xyz = o; }
  else if (kind == 5) { float a = X.x * 6.283 + time * mix(-.10, .13, X.z), d = mix(.10, .72, sqrt(X.y)) * X.w;
      w = spin * vec4(cos(a) * d, .10 + .16 * X.z * (1. - X.y * .5), sin(a) * d, 1.);
      w.xyz += (r * P.x * .36 + u * P.y * .17) * X.w * (1. + .15 * sin(time * .7 + X.x * 30.)); }
  else if (kind == 6) { float life = fract(X.z + time * mix(.07, .15, X.y)), a = X.x * 6.283 + life * 2.2 + sin(time + X.y * 20.) * .2,
      d = mix(.25, .62, X.y); w = spin * vec4(cos(a) * d, life * 1.75, sin(a) * d, 1.);
      w.xyz += (r * P.x + u * P.y) * .011 * X.w * smoothstep(0., .08, life) * (1. - life * .7);
      x.z = (1. - life) * (.55 + .45 * sin(time * 9. + X.x * 50.)); }
  else { float life = fract(X.x + time * (.5 + .5 * X.y)); w = spin * vec4(N, 1.);
      w.xyz += vec3(sin(X.y * 40. + life * 5.) * .05 * life, life * .22, cos(X.z * 40. + life * 4.) * .05 * life) +
      (r * P.x + u * P.y) * X.w * (1. - life) * smoothstep(0., .1, life) * 1.6; }
  p = w.xyz; gl_Position = cam * w; }`;
const AIRY = `#version 300 es
precision highp float; precision highp int; in vec3 p; in vec2 uv; in vec4 x; out vec4 color; uniform vec3 eye, one, two, glow;
  uniform float time, power; uniform int kind, style;
float hash(vec2 a) { return fract(sin(dot(a, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 a) { vec2 i = floor(a), f = fract(a); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() { vec3 a = vec3(0.); float solid = 0.;
  if (kind == 0) { float d = length(uv); if (d > 1.) discard;
      float e = fwidth(d) * 1.5, rim = smoothstep(.62, .985, d) * smoothstep(1., 1. - e, d);
      vec3 film = .5 + .5 * cos(6.283 * (d * 1.3 + uv.y * .45 + x.x + vec3(0., .33, .67)));
      a = (mix(one, film, .45) * rim * rim * .85 + one * .035) ;
      a += two * (smoothstep(.20, .10, length((uv - vec2(-.42, .48)) * vec2(1., 1.3))) * .95 +
        smoothstep(.1, .05, length(uv - vec2(.45, -.5))) * .5); a += glow * power * rim * .5; a *= x.z; }
  else if (kind == 1) { float ray = noise(vec2(uv.x * 46. + sin(time * .3 + uv.x * 9.) * 1.5, time * .25 + x.y * 9.)) * .65 +
      noise(vec2(uv.x * 120., time * .4 + x.y)) * .35, up = uv.y, base = smoothstep(0., .07 + .06 * ray, up),
      fade = exp(-up * mix(2.2, 4.2, 1. - ray)) ; float side = smoothstep(0., .16, uv.x) * smoothstep(1., .84, uv.x),
      patchy = smoothstep(.2, .75, noise(vec2(uv.x * 4. - time * .07, x.y * 5. + time * .05)));
      a = mix(one, two, smoothstep(.12, .85, up + ray * .15)) * base * fade * (.25 + ray * 1.15) * smoothstep(1., .55, up) * side * mix(.3,
        1., patchy) * power * 1.55; }
  else if (kind == 2) { float d = length(uv), g = atan(uv.y, uv.x), px = fwidth(d), t = time * .25; if (d > 1.33) discard;
    if (style == 0) { float line = smoothstep(px * 1.5, 0., abs(d - 1.) - .012) + smoothstep(px * 1.5, 0., abs(d - .80) - .004) * .7,
        k = (g + t) / 6.2832 * 60., tick = smoothstep(.5, .5 - fwidth(k) * 1.2, abs(fract(k) - .5) + .32),
        big = step(mod(floor(k), 5.), .5); float in1 = smoothstep(px, 0., abs(d - mix(.915, .895, big)) - mix(.020, .05, big));
        float hand = smoothstep(.55, 1., fract((g - t * 2.) / 6.2832)) * smoothstep(px, 0., abs(d - 1.06) - .022);
        float seg = step(.3, fract((g - t) / 6.2832 * 9.)) * smoothstep(px, 0., abs(d - .70) - .006);
        a = one * (line + tick * in1 * mix(.6, 1.2, big) + hand * 1.1 + seg * .6) + two * line * .25; }
    else { for (float i = 0.; i < 4.; i++) { float w = fract(t * .8 + i * .25), r = .3 + w * .95;
          a += one * smoothstep(.06, 0., abs(d - r)) * smoothstep(px * 2. + .004, 0., abs(d - r) - .004) * (1. - w) * 1.3 +
          one * exp(-abs(d - r) * 26.) * (1. - w) * .28; } }
    a += one * (exp(-abs(d - 1.) * 13.) * .34 + smoothstep(1.2, 0., d) * .07); a *= power * 1.5 * smoothstep(1.33, 1.1, d); }
  else if (kind == 3) { vec3 V = normalize(eye - p);
      float f = abs(dot(normalize(x.xyz), V)), n = noise(vec2(uv.x * 1.3, uv.y * 9. - time * 2.6)) * .6 +
      noise(vec2(uv.x * 3.1, uv.y * 23. - time * 4.6)) * .4;
      a = mix(one, two, smoothstep(.55, 1., n * f) * .6) * pow(f, 1.5) * smoothstep(.28, .72, n) * smoothstep(1., .8, uv.y) * smoothstep(0.,
        .05, uv.y) * power * 1.7; }
  else if (kind == 5) { float d = length(uv); vec2 g = uv * vec2(1.7, 1.1) + x.xy * 40. + vec2(time * .12, -time * .05);
      float n = noise(g) * .55 + noise(g * 2.3 + time * .1) * .3 + noise(g * 5.1) * .15;
      a = mix(one, glow, .35 * n) * smoothstep(1., .1, d) * smoothstep(.28, .85, n) * power * .42; }
  else if (kind == 6) { float d = length(uv);
      a = (glow * exp(-d * d * 5.) + mix(glow, vec3(1.), .6) * smoothstep(.35, .1, d)) * smoothstep(1., .8, d) * x.z * power * 2.4; }
  else { float d = length(uv); a = mix(one, two, smoothstep(.6, .1, d)) * smoothstep(1., 0., d) * power * 1.8; }
  color = vec4(1. - exp(-a * 1.3), 0.); }`;

export { AIR, AIRY, CLEAR, DROP, NOTHING, PAINT, SHARED, VERTEX, WORN };
