// What you can put behind the ball of the main menu. Each one is a bit of code for the graphics card with one function in
// it, behind(), that gives the color of a place in the window. "p" is that place: 0, 0 is the middle and 1 the short side.
// All of it is worked out here, so there's no picture in it from anywhere. menu-shader.js puts it together with a ball.

/** The page itself: the classic background or a wallpaper. Only with light around the ball, so it stands out on any of them. */
const page = `
vec4 behind(vec2 p, vec3 ray) {
  float off = max(offBall(p), 0.);
  return over(vec4(0.), mix(light, vec3(1.), .6), .4 * exp(-off * 9.));
}`;

/** After the menu of the first Xbox: rings of metal plates that turn slowly, lit by the ball, with light in some seams. */
const machine = `
vec4 behind(vec2 p, vec3 ray) {
  float far = length(p);
  float ring = (far - zoom * 1.1) / .19;
  float nr = floor(ring);
  float across = fract(ring);
  float turns = (hash(vec3(nr, 3., 1.)) - .5) * .16 * time;
  float plates = 5. + 2. * floor(hash(vec3(nr, 9., 2.)) * 5.);
  float along = (atan(p.y, p.x) + turns + nr) / (2. * PI) * plates;
  float plate = floor(mod(along, plates));
  float wide = 2. * PI * far / plates; // of one plate
  float side = min(fract(along), 1. - fract(along)) * wide;
  float seam = min(side, min(across, 1. - across) * .19);
  float soft = 2.5 / min(size.x, size.y);

  float metal = .25 + .75 * hash(vec3(nr, plate, 5.));
  float groove = smoothstep(.004, .004 + soft, seam);
  float bevel = smoothstep(.022, .006, seam) * mix(1., .2, smoothstep(.1, .9, across)); // the side toward the ball catches its light
  float lit = exp(-max(offBall(p), 0.) * 2.7);
  vec3 c = deep * (.12 + metal * .3) * (.22 + lit) * groove;
  c += mid * bevel * groove * lit * .34;
  c += deep * .8 * noise(vec3(p * 60., nr)) * metal * lit * groove * .5;
  float on = step(.72, hash(vec3(nr, plate, 8.)));
  float pulse = .55 + .45 * sin(time * 1.1 + plate * 2.4 + nr * 1.7);
  c += light * on * pulse * smoothstep(.0045 + soft, .001, abs(across - .5) * .19) * step(.14, side) * lit * .7;
  c *= smoothstep(-.12, .1, ring); // the hole the ball hangs in
  c += mid * (.55 * exp(-max(offBall(p) + zoom * .03, 0.) * 8.) + .07 * cloud(vec3(p * 1.6, time * .07)) * lit);
  return vec4(glow(c) * max(0., 1. - .16 * far * far), 1.);
}`;

/** You fly through a tube of plates, with lights along it. */
const tunnel = `
vec4 behind(vec2 p, vec3 ray) {
  float far = max(length(p), .05);
  float depth = 3.4 / far + time * .8;
  float around = atan(p.y, p.x) / (2. * PI) * 16. + floor(depth) * .5 + time * .05;
  vec2 q = vec2(fract(around), fract(depth));
  vec2 id = vec2(mod(floor(around), 16.), floor(depth));
  float soft = .015 + .012 / (far * far);
  vec2 off = min(q, 1. - q);
  float seam = smoothstep(.008, .008 + soft, off.x) * smoothstep(.014, .014 + soft * 1.6, off.y);
  float plate = hash(vec3(id, 4.));
  float dusk = smoothstep(.1, 1.5, far);
  vec3 c = deep * (.12 + .5 * plate) * seam * dusk;
  c += mid * (1. - seam) * .32 * dusk;
  float on = step(.9, plate) * (.5 + .5 * sin(time * 1.6 + plate * 40.));
  c += light * on * smoothstep(.22, .12, abs(q.x - .5)) * smoothstep(.2, .1, abs(q.y - .5)) * dusk * .7;
  c += mid * .6 * exp(-max(offBall(p) + zoom * .03, 0.) * 6.);
  return vec4(glow(c), 1.);
}`;

/** Stars in three layers, with clouds of gas between them. */
const space = `
float stars(vec2 p, float many, float nr) {
  vec2 q = p * many;
  vec2 id = floor(q);
  float there = hash(vec3(id, nr));
  vec2 at = .25 + .5 * vec2(hash(vec3(id, nr + 5.)), hash(vec3(id, nr + 9.)));
  float off = length(fract(q) - at) / many;
  float twinkle = .65 + .35 * sin(time * (1. + there * 3.) + there * 90.);
  float big = pow(max(there - .55, 0.) / .45, 4.);
  return step(.55, there) * twinkle * (smoothstep(.0035, .0008, off) * (.25 + big) + big * .1 * exp(-off * 130.));
}
vec4 behind(vec2 p, vec3 ray) {
  float slow = time * .012;
  vec2 q = mat2(cos(slow), sin(slow), -sin(slow), cos(slow)) * p;
  float gas = cloud(vec3(q * 1.1, 2. + time * .02) + cloud(vec3(q * 1.9 + 5., time * .03)) * 1.5);
  float veil = cloud(vec3(q * 2.6 + 9., time * .02) + gas);
  vec3 c = deep * (.1 + 1.1 * pow(gas, 2.2)) + mid * 1.3 * pow(gas * veil * 1.7, 3.);
  c += light * .5 * pow(veil * gas * 1.5, 6.);
  c += mix(light, vec3(1.), .75) * (stars(q, 9., 1.) + stars(q + 3.7, 17., 2.) * .8 + stars(q + 8.1, 31., 3.) * .55);
  c += mid * .4 * exp(-max(offBall(p) + zoom * .03, 0.) * 7.);
  return vec4(glow(c), 1.);
}`;

/** A floor of glowing lines that comes toward you, and a sun with stripes behind the ball. */
const grid = `
vec4 behind(vec2 p, vec3 ray) {
  float level = -.3;
  float under = level - p.y;
  vec3 c = mix(deep * .5, deep * .1, clamp(p.y * .7 + .2, 0., 1.));
  float sun = length(p - vec2(0., level + .55));
  float stripes = smoothstep(.0, .012, abs(fract(p.y * 9. - time * .12) - .5) - .5 + clamp((p.y - level) * .75 + .12, .0, .5));
  c += mix(mid, light, clamp((p.y - level) * .8, 0., 1.)) * smoothstep(.905, .895, sun) * stripes * step(level, p.y) * .5;
  c += mid * .35 * exp(-max(sun - .9, 0.) * 3.5) * step(level, p.y);
  if (under > 0.) {
    float depth = .32 / (under + .012);
    vec2 floor_ = vec2(p.x * depth * 2.4, depth * 2. + time * .8);
    vec2 off = abs(fract(floor_) - .5);
    vec2 soft = vec2(depth * 2.4, depth * depth * 7.) * 2.6 / min(size.x, size.y);
    vec2 line = smoothstep(.485 - soft, vec2(.5), off + .004) + exp(-(.5 - off) * 11.) * .3;
    c = deep * .12 + (light * line.x + light * line.y) * exp(-depth * .11) * .8 + mid * .5 * exp(-under * 7.);
  }
  c += light * .7 * exp(-abs(p.y - level) * 55.);
  return vec4(glow(c), 1.);
}`;

/** Ribbons of light that wave, one behind the other. */
const waves = `
vec4 behind(vec2 p, vec3 ray) {
  vec3 c = mix(deep * .15, deep * .8, smoothstep(1.1, -1.1, p.y + p.x * .25));
  for (int i = 0; i < 7; i++) {
    float nr = float(i);
    float slow = time * (.13 + .03 * nr);
    float y = .34 * sin(p.x * (1.1 + nr * .13) + slow + nr * .8) + .13 * sin(p.x * 2.7 - slow * 1.6 + nr * 1.9);
    float off = p.y - y + .26 - nr * .055;
    float body = smoothstep(.0, -.55, off) * smoothstep(-.9, -.1, off);
    c += mix(mid, light, nr / 9.) * (body * .1 + .0022 / (abs(off) + .0035) * (.35 + .25 * sin(p.x * 2. + slow * 3. + nr)));
  }
  c += mid * .35 * exp(-max(offBall(p) + zoom * .03, 0.) * 7.);
  return vec4(glow(c), 1.);
}`;

export const BACKS = { page, machine, tunnel, space, grid, waves };
