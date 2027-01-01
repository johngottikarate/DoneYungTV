// What the graphics card does for every dot of the main menu: follow a ray of light from your eye to the ball, and
// work out what you'd see there. It's a real ball in 3D, not a picture of one. This is what all of them share. What the
// ball can be made of is in menu-balls.js, and what can be behind it in menu-backs.js. Any two go together.

import { MARKS } from './menu-steps.js';

export const VERTEX = `#version 300 es
in vec2 spot;
void main() { gl_Position = vec4(spot, 0., 1.); }`;

const SHARED = `#version 300 es
precision highp float;

uniform vec2 size;      // of the canvas, in dots
uniform float time;     // seconds
uniform float eye;      // how far your eye is from the middle of the ball
uniform float zoom;     // how big the ball is on the screen
uniform mat3 squeeze;   // undoes how the ball is stretched, so it's round again
uniform float sink;     // how far the ball is under the middle, for when it dances
uniform mat2 around;    // the same as squeeze, for the edge of the ball as you see it
uniform mat3 unturn;    // undoes how the ball is turned
uniform sampler2D stickers;  // the slides, next to each other
uniform mat3 slides[6]; // for each slide: right, up and out
uniform float bright[6]; // how much each slide lights up
uniform float opening;  // 0 to 1 while an app opens
uniform vec3 deep, mid, light; // the colors of the menu
uniform int rings;      // how many tubes go around the ball
uniform int air;        // what floats around: 0 nothing, 1 sparks, 2 bubbles, 3 snow
uniform float marks[${MARKS}]; // how deep the dancer's feet press into the top of the ball, from left to right (menu-steps.js)
uniform float reach;    // how far to each side those go
out vec4 color;

const float PI = 3.14159265;
const float STICKER = .77;  // how far a slide reaches, in radians from its middle

/** Where a ray meets the ball. "here" and "there" are on its near and far side, and turn along with it. */
struct Hit {
  vec3 from, ray;
  vec3 here, there;
  vec3 normal, farNormal;
  float slant, farSlant; // 1 is straight at you, 0 is seen from the side
};

/** How far a place in the window is from the edge of the ball: less than 0 is on it. For the light around it. */
float offBall(vec2 p) {
  vec2 q = around * (p + vec2(0., sink * zoom));
  return (length(q) - zoom) * length(q) / max(length(around * q), 1e-4);
}

/** How deep the ball is pressed in at this place, from left to right. */
float pressed(float x) {
  float at = (x / reach + 1.) * .5 * ${MARKS - 1}.;
  if (at <= 1. || at >= ${MARKS - 2}.) return 0.;
  int i = int(at);
  float f = at - float(i), ff = f * f, fff = ff * f;
  vec4 much = vec4(1. - 3. * f + 3. * ff - fff, 3. * fff - 6. * ff + 4., -3. * fff + 3. * ff + 3. * f + 1., fff);
  return dot(much, vec4(marks[i - 1], marks[i], marks[i + 1], marks[i + 2])) / 6.;
}

float hash(vec3 p) {
  p = fract(p * .3183099 + .1);
  p *= 17.;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float cloud(vec3 p) {
  return noise(p) * .55 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 3.) * .17;
}
/** Paints a color over what's there. All colors here are already multiplied by how solid they are. */
vec4 over(vec4 under, vec3 c, float much) {
  return vec4(c * much, much) + under * (1. - much);
}
/** Adds light to what's there. Bright places take less of it, so it never gets flat white. */
vec4 add(vec4 under, vec3 c) {
  vec3 all = under.rgb + c * (1. - under.rgb);
  return vec4(all, max(under.a, max(all.r, max(all.g, all.b))));
}
/** Bright light goes to white slowly, like on film. */
vec3 glow(vec3 c) { return 1. - exp(-c * 1.6); }

/** Cells, like foam: 0 on the wall between two of them, and more the further you are inside one. */
float cells(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float first = 9., second = 9.;
  for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) {
    vec3 g = vec3(x, y, z);
    vec3 at = i + g;
    vec3 r = g - f + .15 + .7 * vec3(hash(at), hash(at + 31.), hash(at + 57.));
    float far = dot(r, r);
    if (far < first) { second = first; first = far; } else second = min(second, far);
  }
  return sqrt(second) - sqrt(first);
}
/** Small round specks here and there: 1 in the middle of one, 0 in between. */
float specks(vec3 p, float few) {
  vec3 id = floor(p);
  return step(few, hash(id)) * smoothstep(.42, .1, length(fract(p) - .5));
}
/** The colors of a thin film: light from its front and its back meet, and some colors cancel out. */
vec3 film(float thick, float slant) {
  float path = 2. * 1.33 * thick * sqrt(1. - (1. - slant * slant) / 1.77);
  return .5 - .5 * cos(2. * PI * path / vec3(650., 532., 450.));
}
/** A lamp with a frame in it, like a window in a room. */
float window(vec3 d, vec3 to, vec3 right, vec2 half_) {
  float z = dot(d, to);
  if (z <= 0.) return 0.;
  vec2 q = vec2(dot(d, right), dot(d, cross(to, right))) / z / half_;
  vec2 inside = smoothstep(1., .9, abs(q));
  vec2 frame = smoothstep(.02, .07, abs(q));
  return inside.x * inside.y * frame.x * frame.y * (.7 + .3 * q.y);
}
/** The room a mirror shows: light above, dark below, a sharp line between them, and a window. */
vec3 room(vec3 d) {
  vec3 sky = mix(mid, mix(light, vec3(1.), .5), smoothstep(0., .9, d.y));
  vec3 ground = mix(deep * .3, mid * .75, smoothstep(-.05, -1., d.y));
  vec3 c = mix(ground, sky, smoothstep(-.03, .04, d.y)) * (1. - .55 * exp(-abs(d.y + .03) * 12.));
  return c + vec3(1.) * .8 * window(d, normalize(vec3(-.62, .62, .52)), normalize(vec3(.64, 0., .76)), vec2(.42, .5));
}
`;

const MAIN = `
/** Small things that float around, in three layers: the last one is in front of the ball. */
vec4 floating(vec4 under, vec2 p, float layer) {
  if (air == 0) return under;
  float many = 5.2 - layer * 1.3;
  vec2 q = p * many + layer * 7.3;
  q.y += time * (air == 3 ? .34 : -.26) * (1. + layer * .25);
  q.x += .25 * sin(time * .23 + layer * 2.);
  vec2 id = floor(q);
  float r = hash(vec3(id, layer + 1.));
  if (r < .5) return under;
  vec2 at = .32 + .36 * vec2(hash(vec3(id, 4.)), hash(vec3(id, 6.))) + .06 * vec2(sin(time * .8 + r * 40.), cos(time * .6 + r * 50.));
  float off = length(fract(q) - at);
  if (air == 1) {
    float flicker = .5 + .5 * sin(time * 2.2 + r * 70.);
    return add(under, light * (smoothstep(.035, .0, off) + .25 * exp(-off * 14.) * smoothstep(.3, .15, off)) * flicker);
  }
  if (air == 3) return over(under, vec3(1.), smoothstep(.06 * r + .02, .0, off) * .85);
  float big = .06 + .18 * (r - .5) * 2.;
  float soft = many * 3. / min(size.x, size.y);
  float body = smoothstep(big + soft, big, off);
  float spot = smoothstep(big * .25, 0., length(fract(q) - at - big * vec2(-.4, .45)));
  return over(under, mix(light, vec3(1.), .6), body * (.06 + .5 * pow(min(off / big, 1.), 5.)) + spot * .8 * body);
}

/** A thin tube around the ball. Answers with how much light it gives. */
float tube(vec3 from, vec3 ray, vec3 axis, float wide, float turns, float gaps, float near) {
  float t = -dot(from, axis) / dot(ray, axis);
  vec3 p = from + ray * t;
  float off = abs(length(p) - wide);
  float soft = min(fwidth(off), .02);
  vec3 side = normalize(cross(axis, vec3(.3, .1, 1.)));
  float around = atan(dot(p, cross(axis, side)), dot(p, side)) + turns;
  float piece = smoothstep(-.05, .05, sin(around * gaps) + .72);
  float line = smoothstep(.008 + soft, .004, off) + .22 * exp(-off * 26.);
  return line * piece * step(0., t) * step(off, .3) * (t < near ? 1. : .16);
}
vec4 tubes(vec4 under, vec3 from, vec3 ray, float near) {
  float all = 0.;
  for (int i = 0; i < rings; i++) {
    float nr = float(i);
    float lean = .32 + nr * 1.9;
    vec3 axis = normalize(vec3(.62 * cos(lean) + .06 * sin(time * .11 + nr), 1., .42 * sin(lean + .8) + .3));
    float turns = time * (mod(nr, 2.) < .5 ? .1 : -.07) * (1. + nr * .2) + nr;
    all += tube(from, ray, axis, 1.34 + nr * .11, turns, 3. - mod(nr, 2.), near) * (.75 - nr * .08);
  }
  return add(under, glow(light * all));
}

/** What's on the ball at this place: the picture of a slide, or a ring where there's nothing yet. */
vec4 sticker(vec3 p) {
  vec4 all = vec4(0.);
  for (int i = 0; i < 6; i++) {
    vec3 q = p * slides[i];
    if (q.z < .4) continue;
    vec2 at = vec2(atan(q.x, q.z), atan(q.y, q.z)) / STICKER;
    if (max(abs(at.x), abs(at.y)) > .98) continue;
    vec2 place = (at * vec2(.5, -.5) + .5 + vec2(float(i % 3), float(i / 3))) / vec2(3., 2.);
    vec4 found = textureGrad(stickers, place, dFdx(p.xy) * .22, dFdy(p.xy) * .33);
    found *= .72 + bright[i] * .28;
    all += found;
  }
  return all;
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2. - size) / min(size.x, size.y);
  vec3 from = vec3(0., sink, eye);
  vec3 ray = normalize(vec3(p, -sqrt(eye * eye - 1.) * zoom));
  vec4 all = floating(floating(behind(p, ray), p, 0.), p, 1.);

  // Under a foot the top of the ball is lower, and further down it's less and less.
  float press = pressed(p.x), under = -offBall(p);
  float upper = smoothstep(0., .3 * zoom, p.y + sink * zoom);
  float low = press * upper * (1. - smoothstep(press, press + .2 * zoom, under));
  vec3 toBall = normalize(vec3(p.x, p.y + low, -sqrt(eye * eye - 1.) * zoom));

  vec3 start = squeeze * from, way = squeeze * toBall;
  float a = dot(way, way), b = dot(start, way), c = dot(start, start) - 1.;
  float d = b * b - a * c;
  float edge = clamp(.5 + d / max(fwidth(d), 1e-5), 0., 1.);
  float root = sqrt(max(d, 0.));
  float near = (-b - root) / a, far = (-b + root) / a;

  Hit hit;
  hit.from = from;
  hit.ray = toBall;
  vec3 n = start + way * near, f = start + way * far;
  hit.normal = normalize(n * squeeze);
  hit.farNormal = normalize(f * squeeze);
  hit.slant = max(dot(hit.normal, -toBall), 0.);
  hit.farSlant = abs(dot(hit.farNormal, toBall));
  hit.here = unturn * n;
  hit.there = unturn * f;

  // Seen from the side a slide is thinner than a dot, and would flicker.
  vec4 other = sticker(hit.there) * smoothstep(.16, .5, hit.farSlant) * .13;
  vec4 on = sticker(hit.here) * smoothstep(.16, .5, hit.slant);
  vec4 ball = skin(hit, inside(hit, all) * (1. - other.a) + other);
  ball = ball * (1. - on.a) + on;
  ball = shine(hit, ball, on.a);
  float hollow = upper * smoothstep(0., .022, press); // dark under the feet, and light where it comes back up
  float below = max(under - press, 0.) / zoom;
  ball = over(ball, deep * .25, hollow * .6 * exp(-below * below * 700.));
  ball = add(ball, mix(light, vec3(1.), .6) * hollow * .16 * smoothstep(.03, .09, below) * smoothstep(.18, .09, below));
  if (edge > 0.) all = mix(all, ball, edge); // next to the ball there's nothing to work out, and it can be nonsense
  all = floating(tubes(all, from, ray, edge > 0. ? near : 1e3), p, 2.);

  all = over(all, light, smoothstep(.45, .9, opening) * .7);
  all.rgb *= smoothstep(1., .82, opening);
  color = clamp(all, 0., 1.);
  color.rgb = min(color.rgb + (hash(vec3(gl_FragCoord.xy, time)) - .5) / 200. * color.a, color.a); // no stripes in the dark
}`;

/** `ball` has inside(), skin() and shine() in it, and `back` has behind(). */
export const fragment = (ball, back) => SHARED + back + ball + MAIN;
