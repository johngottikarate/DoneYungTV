// What the graphics card does for every dot of the main menu: follow a ray of light from your eye to the ball, and
// work out what you'd see there. It's a real ball in 3D, not a picture of one. This is what both looks share. What the
// ball is made of and what's behind it is in menu-xbox.js and menu-aero.js.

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
uniform mat3 unturn;    // undoes how the ball is turned
uniform sampler2D stickers;  // the slides, next to each other
uniform mat3 slides[6]; // for each slide: right, up and out
uniform float bright[6]; // how much each slide lights up
uniform float opening;  // 0 to 1 while an app opens
uniform vec3 deep, mid, light; // the colors of the menu, from menu.css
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
/** A lamp with a frame in it, like a window in a room. */
float window(vec3 d, vec3 to, vec3 right, vec2 half_) {
  float z = dot(d, to);
  if (z <= 0.) return 0.;
  vec2 q = vec2(dot(d, right), dot(d, cross(to, right))) / z / half_;
  vec2 inside = smoothstep(1., .9, abs(q));
  vec2 frame = smoothstep(.02, .07, abs(q));
  return inside.x * inside.y * frame.x * frame.y * (.7 + .3 * q.y);
}
`;

const MAIN = `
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
  vec3 from = vec3(0., 0., eye);
  vec3 ray = normalize(vec3(p, -sqrt(eye * eye - 1.) * zoom));
  vec4 all = behind(p, from, ray);

  vec3 start = squeeze * from, way = squeeze * ray;
  float a = dot(way, way), b = dot(start, way), c = dot(start, start) - 1.;
  float d = b * b - a * c;
  float edge = clamp(.5 + d / max(fwidth(d), 1e-5), 0., 1.);
  float root = sqrt(max(d, 0.));
  float near = (-b - root) / a, far = (-b + root) / a;

  Hit hit;
  hit.from = from;
  hit.ray = ray;
  vec3 n = start + way * near, f = start + way * far;
  hit.normal = normalize(n * squeeze);
  hit.farNormal = normalize(f * squeeze);
  hit.slant = max(dot(hit.normal, -ray), 0.);
  hit.farSlant = abs(dot(hit.farNormal, ray));
  hit.here = unturn * n;
  hit.there = unturn * f;

  // Seen from the side a slide is thinner than a dot, and would flicker.
  vec4 other = sticker(hit.there) * smoothstep(.16, .5, hit.farSlant) * .13;
  vec4 on = sticker(hit.here) * smoothstep(.16, .5, hit.slant);
  vec4 ball = skin(hit, inside(hit, all) * (1. - other.a) + other);
  ball = ball * (1. - on.a) + on;
  ball = shine(hit, ball, on.a);
  all = mix(all, ball, edge);
  all = before(all, from, ray, edge > 0. ? near : 1e3);

  all = over(all, light, smoothstep(.45, .9, opening) * .7);
  all.rgb *= smoothstep(1., .82, opening);
  color = clamp(all, 0., 1.);
  color.rgb = min(color.rgb + (hash(vec3(gl_FragCoord.xy, time)) - .5) / 200. * color.a, color.a); // no stripes in the dark
}`;

/** `look` is the part that differs, with these in it: behind, inside, skin, shine and before. */
export const fragment = (look) => SHARED + look + MAIN;
