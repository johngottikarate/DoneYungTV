// The solid kinds of ball for the main menu: you don't see through these. How they work is in menu-balls.js.

/** Liquid metal. Everything in it is a mirror of the room around it, and the surface moves a little. */
export const chrome = `
vec4 inside(Hit hit, vec4 back) { return vec4(0., 0., 0., 1.); }
vec4 skin(Hit hit, vec4 under) {
  vec3 q = hit.here * 1.5 + time * vec3(.05, .09, .04);
  vec3 bump = vec3(noise(q), noise(q + 11.), noise(q + 29.)) - .5;
  vec3 n = normalize(hit.normal + (bump * 1.1) * unturn);
  float rim = 1. - hit.slant;
  vec3 c = room(reflect(hit.ray, n));
  c = mix(vec3(dot(c, vec3(.3, .6, .1))), c, .75) * mix(vec3(.92), light, .22);
  return vec4(min(c * (1. - .4 * rim * rim) + light * .3 * pow(rim, 7.), 1.), 1.);
}
vec4 shine(Hit hit, vec4 under, float covered) {
  float lamp = smoothstep(.93, 1., dot(reflect(hit.ray, hit.normal), normalize(vec3(-.5, .7, .5))));
  return add(under, vec3(1.) * lamp * .5 * (1. - .7 * covered));
}`;

/** Black rock that's hot inside, and glows through its cracks. */
export const lava = `
vec4 inside(Hit hit, vec4 back) { return vec4(0., 0., 0., 1.); }
vec4 skin(Hit hit, vec4 under) {
  vec3 q = hit.here * 2.4 + .55 * vec3(noise(hit.here * 3.), noise(hit.here * 3. + 7.), noise(hit.here * 3. + 13.));
  float crack = cells(q + time * .02);
  float small = cells(q * 2.7 + 5.);
  float heat = .55 + .45 * sin(time * .7 + noise(hit.here * 2. + time * .15) * 9.);
  float open = smoothstep(.16, 0., crack) + .5 * smoothstep(.09, 0., small) * smoothstep(.5, .1, crack);
  float rough = cloud(hit.here * 9.);
  float sun = max(dot(hit.normal, normalize(vec3(-.5, .7, .55))), 0.);
  vec3 rock = mix(deep * .25, deep * .6 + .05, rough) * (.25 + .9 * sun * rough);
  vec3 hot = mix(mid, light, smoothstep(.3, 1., open)) * open * (.8 + heat);
  hot += mid * exp(-crack * 5.) * .55 * heat;
  hot += vec3(1., .95, .8) * smoothstep(.05, 0., crack) * .35 * heat;
  float rim = 1. - hit.slant;
  return vec4(glow(rock + hot + mid * .9 * pow(rim, 3.)), 1.);
}
vec4 shine(Hit hit, vec4 under, float covered) { return under; }`;

/** Frozen water: white at the edge, with cracks deep inside that catch the light. */
export const ice = `
vec4 inside(Hit hit, vec4 back) {
  vec4 c = over(back, mix(deep, mid, .5 + .5 * hit.normal.y), .62);
  for (int i = 5; i >= 0; i--) {
    vec3 p = mix(hit.here, hit.there, (float(i) + .6) / 6.);
    float crack = cells(p * 1.7 + 3.);
    float face = hash(floor(p * 1.7 + 3.));
    c = over(c, mix(mid, vec3(1.), .55 + .4 * face), smoothstep(.1, 0., crack) * .28);
    c = over(c, mix(light, vec3(1.), .5), .1 * cloud(p * 3. + 8.) * smoothstep(1., .3, length(p)));
  }
  return c;
}
vec4 skin(Hit hit, vec4 under) {
  float rim = 1. - hit.slant;
  float frost = cloud(hit.here * 6.) * .6 + noise(hit.here * 40.) * .4;
  float where = smoothstep(.35, .8, cloud(hit.here * 1.9 + 4.) + rim * .55);
  vec4 c = over(under, mix(mid, vec3(1.), .8), frost * where * .75);
  float glint = specks(hit.here * 34., .95) * pow(max(sin(time * 1.4 + hash(floor(hit.here * 34.) + 3.) * 40.), 0.), 6.);
  c = over(c, vec3(1.), glint * .9 * hit.slant);
  return over(c, mix(light, vec3(1.), .7), .8 * pow(rim, 3.5));
}
vec4 shine(Hit hit, vec4 under, float covered) {
  float lamp = smoothstep(.86, 1., dot(reflect(hit.ray, hit.normal), normalize(vec3(-.5, .72, .48))));
  return add(under, vec3(1.) * lamp * lamp * .7 * (1. - .6 * covered));
}`;

/** A mirror ball: rows of little flat mirrors, that each show another bit of the room. */
export const disco = `
vec4 inside(Hit hit, vec4 back) { return vec4(0., 0., 0., 1.); }
vec4 skin(Hit hit, vec4 under) {
  float rows = 24.;
  float high = (asin(clamp(hit.here.y, -1., 1.)) / PI + .5) * rows;
  float row = floor(high);
  float level = ((row + .5) / rows - .5) * PI;
  float many = max(3., floor(cos(level) * rows * 2.));
  float round_ = (atan(hit.here.x, hit.here.z) / (2. * PI) + .5) * many;
  float nr = floor(round_);
  float at = ((nr + .5) / many - .5) * 2. * PI;
  float tilt = hash(vec3(row, nr, 2.));
  vec3 flat_ = vec3(sin(at) * cos(level), sin(level), cos(at) * cos(level));
  flat_ += .13 * (vec3(tilt, hash(vec3(row, nr, 5.)), hash(vec3(row, nr, 8.))) - .5);
  vec3 n = normalize(flat_) * unturn; // back to how it's turned now
  vec3 d = reflect(hit.ray, n);
  vec2 off = min(fract(vec2(round_, high)), 1. - fract(vec2(round_, high)));
  float seam = smoothstep(.03, .09, min(off.x, off.y));
  vec3 lamps = mix(mid, light, step(.5, tilt)) * pow(max(sin(dot(d, vec3(7., 9., 5.)) + time * 1.3), 0.), 5.);
  float flash = pow(max(dot(d, normalize(vec3(-.45, .6, .65))), 0.), 30.);
  vec3 c = room(d) * (.35 + .5 * tilt) + lamps * .85 + vec3(1.) * flash * 1.3;
  return vec4(min(c * seam * (.45 + .55 * hit.slant), 1.), 1.);
}
vec4 shine(Hit hit, vec4 under, float covered) { return under; }`;
