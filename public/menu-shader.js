// What the graphics card does for every dot of the main menu: follow a ray of light from your eye to the ball,
// and work out what you'd see there. It's a real bubble in 3D, not a picture of one: the skin is thin, so it has
// the colors of a film of soap, you look through it at the far side, and the light in it stays where the lamps are
// while the ball turns.

export const VERTEX = `#version 300 es
in vec2 spot;
void main() { gl_Position = vec4(spot, 0., 1.); }`;

export const FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 size;      // of the canvas, in dots
uniform float time;     // seconds
uniform float eye;      // how far your eye is from the middle of the ball
uniform float zoom;     // how big the ball is on the screen
uniform mat3 squeeze;   // undoes how the ball is stretched, so it's round again
uniform mat3 unturn;    // undoes how the ball is turned
uniform sampler2D stickers;  // the slides, next to each other
uniform mat3 slides[6]; // for each slide: right, up and out
uniform float bright[6]; // how much each slide lights up
uniform float opening;  // 0 to 1 while an app opens
uniform vec3 deep, mid, light; // the colors of the menu, from style.css
out vec4 color;

const float PI = 3.14159265;
const float STICKER = .62;  // how far a slide reaches, in radians from its middle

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

/** A lamp with a frame in it, like a window in a dark room. */
float window(vec3 d, vec3 to, vec3 right, vec2 half_) {
  float z = dot(d, to);
  if (z <= 0.) return 0.;
  vec2 q = vec2(dot(d, right), dot(d, cross(to, right))) / z / half_;
  vec2 inside = smoothstep(1., .9, abs(q));
  vec2 frame = smoothstep(.02, .07, abs(q));
  return inside.x * inside.y * frame.x * frame.y * (.7 + .3 * q.y);
}
/** The room around the ball, that you see mirrored in its skin. */
vec3 room(vec3 d) {
  vec3 c = mix(deep * .5, mid * .32, smoothstep(-.3, -1., d.y));
  c += mid * .5 * exp(-abs(d.y + .12) * 9.);
  c += vec3(1., 1., .94) * 1.5 * window(d, normalize(vec3(-.62, .62, .52)), normalize(vec3(.64, 0., .76)), vec2(.42, .5));
  c += mix(light, vec3(1.), .5) * .55 * window(d, normalize(vec3(.8, .16, .42)), normalize(vec3(.46, 0., -.88)), vec2(.2, .62));
  c += light * .35 * smoothstep(.86, 1., dot(d, normalize(vec3(.15, -.9, .35))));
  return c;
}
/** The colors of a thin film: light from its front and its back meet, and some colors cancel out. */
vec3 film(float thick, float slant) {
  float path = 2. * 1.33 * thick * sqrt(1. - (1. - slant * slant) / 1.77);
  return .5 - .5 * cos(2. * PI * path / vec3(650., 532., 450.));
}

/** What's on the ball at this place: the picture of a slide, or a ring where there's nothing yet. */
vec4 sticker(vec3 p) {
  vec4 all = vec4(0.);
  for (int i = 0; i < 6; i++) {
    vec3 q = p * slides[i];
    if (q.z < .5) continue;
    vec2 at = vec2(atan(q.x, q.z), atan(q.y, q.z)) / STICKER;
    if (max(abs(at.x), abs(at.y)) > .98) continue;
    vec2 place = (at * vec2(.5, -.5) + .5 + vec2(float(i % 3), float(i / 3))) / vec2(3., 2.);
    vec4 found = textureGrad(stickers, place, dFdx(p.xy) * .27, dFdy(p.xy) * .4);
    found.rgb *= .85 + bright[i] * .4;
    all += found;
  }
  return all;
}

/** Behind the ball: dark, with green haze that drifts, and light from the ball itself. */
vec3 behind(vec2 p, vec3 ray) {
  float far = length(p);
  float haze = cloud(vec3(p * 1.5, time * .05) + cloud(vec3(p * 2.2 + 4., time * .04)) * 1.4);
  vec3 c = deep * (.35 + .5 * haze) * smoothstep(1.9, .1, far);
  c += mid * .5 * pow(haze, 3.) * smoothstep(1.7, .2, far);
  c += mid * .42 * exp(-max(far - zoom * .96, 0.) * 4.2) ;
  return c;
}
/** A thin ring around the ball. Answers with how much light it gives, and how far away it is. */
vec2 ring(vec3 from, vec3 ray, vec3 axis, float wide, float turns, float gaps) {
  float t = -dot(from, axis) / dot(ray, axis);
  vec3 p = from + ray * t;
  if (length(p) > wide + .3) return vec2(0.); // far away a flat ring is thinner than a dot
  float soft = fwidth(length(p)) * 1.2 + .003;
  float line = smoothstep(soft + .006, .004, abs(length(p) - wide));
  vec3 side = normalize(cross(axis, vec3(.3, .1, 1.)));
  float around = atan(dot(p, cross(axis, side)), dot(p, side)) + turns;
  float piece = smoothstep(-.05, .05, sin(around * gaps) + .72);
  return vec2(line * piece * step(0., t), t);
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2. - size) / min(size.x, size.y);
  vec3 from = vec3(0., 0., eye);
  vec3 ray = normalize(vec3(p, -sqrt(eye * eye - 1.) * zoom));
  vec3 back = behind(p, ray);

  vec3 round_ = squeeze * from, way = squeeze * ray;
  float a = dot(way, way), b = dot(round_, way), c = dot(round_, round_) - 1.;
  float d = b * b - a * c;
  float edge = clamp(.5 + d / max(fwidth(d), 1e-5), 0., 1.);
  float near = (-b - sqrt(max(d, 0.))) / a, far = (-b + sqrt(max(d, 0.))) / a;

  vec2 one = ring(from, ray, normalize(vec3(.32 + sin(time * .11) * .06, 1., .34)), 1.42, time * .1, 3.);
  vec2 two = ring(from, ray, normalize(vec3(-.5, 1., .2 + cos(time * .09) * .06)), 1.62, -time * .07, 2.);
  vec3 rings = light * (one.x * .5 + two.x * .28);
  vec3 ringsInFront = light * (one.x * .5 * step(one.y, near) + two.x * .28 * step(two.y, near));

  // The far side of the ball, seen through it.
  vec3 q = round_ + way * far;
  vec3 out_ = normalize(q * squeeze);
  float slant = abs(dot(out_, ray));
  vec3 inside = back * .9 + rings * .7;
  inside += room(reflect(ray, -out_)) * (.05 + .6 * pow(1. - slant, 3.)) * .7;
  vec4 other = sticker(unturn * q);
  inside = mix(inside, other.rgb * .3 * (mid + .25), other.a * .55 * smoothstep(.16, .5, slant));

  // A glow that hangs in the middle, like the ball of the old Xbox.
  float deepest = length(cross(from, ray));
  float haze = cloud(unturn * (from + ray * dot(-from, ray)) * 1.7 + time * .12);
  inside += mid * (.62 * exp(-deepest * deepest * 4.5)) * (.3 + haze);
  inside += light * .16 * exp(-deepest * deepest * 9.);

  // The near side.
  vec3 n = round_ + way * near;
  vec3 normal = normalize(n * squeeze);
  slant = max(dot(normal, -ray), 0.);
  float mirror = .035 + .965 * pow(1. - slant, 4.);
  vec3 here = unturn * n;
  float swirl = cloud(here * 2.3 + cloud(here * 1.6 + time * .06) * 1.8 + vec3(0., time * .03, 0.));
  vec3 soap = film(230. + 380. * swirl + 120. * (1. - n.y), slant);
  soap = mix(soap, soap * (light + .12) * 1.3, .3);
  vec3 ball = inside * (1. - mirror * .8);
  ball += soap * (.035 + .85 * pow(1. - slant, 2.2));
  vec3 mirrored = room(reflect(ray, normal));
  ball += mirrored * mix(vec3(1.), soap + .45, .4) * (.22 + mirror * 1.1);
  ball += light * .5 * pow(1. - slant, 5.);
  vec4 on = sticker(here);
  on.a *= smoothstep(.16, .5, slant); // from the side it's thinner than a dot, and would flicker
  ball = mix(ball, on.rgb * on.rgb * (1.5 + .5 * slant) + ball * .1, on.a);
  ball += mirrored * .16 * on.a;

  vec3 all = mix(back + rings, ball + ringsInFront, edge);
  all = 1. - exp(-all * 1.5); // bright light goes to white slowly, like on film
  all *= 1. - .35 * dot(p, p) * .3;
  all = mix(all, light, smoothstep(.45, .9, opening) * .55) * smoothstep(1., .82, opening);
  all += (hash(vec3(gl_FragCoord.xy, time)) - .5) / 200.; // no stripes in the dark
  color = vec4(all, 1.);
}`;
