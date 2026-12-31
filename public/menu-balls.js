// What the ball of the main menu can be made of. Each kind is a bit of code for the graphics card with three functions:
// inside() is what you see through it, skin() is its surface, and shine() is the light on it, over the name of the app.
// A Hit is where you look at it, see menu-shader.js. More kinds are in menu-balls-solid.js.

import { chrome, disco, ice, lava } from './menu-balls-solid.js';

/** After the first Xbox: glowing gas that you look through layer by layer, in thick glass with cells in it. */
const gas = `
vec4 inside(Hit hit, vec4 back) {
  vec3 c = deep * .12;
  float thick = 0.;
  for (int i = 0; i < 9; i++) {
    vec3 p = mix(hit.here, hit.there, (float(i) + .5) / 9.);
    float middle = dot(p, p);
    vec3 swirl = p * 2.3 + vec3(0., -time * .1, time * .06);
    swirl += 1.3 * noise(p * 1.7 + time * .09);
    float gas = cloud(swirl);
    float thread = pow(1. - abs(2. * noise(swirl * 1.5 + 11.) - 1.), 9.);
    float much = smoothstep(.46, .85, gas) * exp(-middle * .9);
    vec3 hot = light * thread * exp(-middle * 1.5) * .34 + light * exp(-middle * 7.) * .28;
    c += (mid * much * .8 + hot) * (1. - thick) * hit.slant * .42;
    thick = min(.8, thick + much * .1);
  }
  return vec4(glow(c), 1.);
}
vec4 skin(Hit hit, vec4 under) {
  float rim = 1. - hit.slant;
  float wall = smoothstep(.13, 0., cells(hit.here * 3.1 + .3 * noise(hit.here * 4.)));
  vec3 c = under.rgb * (1. - .35 * wall * (.3 + rim));
  c += mid * wall * (.05 + .3 * rim);
  c += glow(mid * .75 * pow(rim, 2.6) + light * 1.1 * pow(rim, 6.));
  return vec4(c, 1.);
}
vec4 shine(Hit hit, vec4 under, float covered) {
  vec3 d = reflect(hit.ray, hit.normal);
  float lamp = smoothstep(.8, 1., dot(d, normalize(vec3(-.55, .72, .42))));
  float low = smoothstep(.75, 1., dot(d, normalize(vec3(.35, -.85, .3))));
  vec3 c = mix(light, vec3(1.), .6) * lamp * lamp * .55 + light * low * .3;
  return add(under, c * (1. - .55 * covered));
}`;

/** The gloss on top of everything glossy from 2007, the sun in a window, and light from below. */
const GLOSSY = `
vec4 shine(Hit hit, vec4 under, float covered) {
  vec3 n = hit.normal;
  vec2 q = (n.xy - vec2(0., .5)) / vec2(.76, .43);
  float gloss = smoothstep(1.03, .97, length(q)) * mix(.06, .62, smoothstep(-.9, 1., q.y));
  vec4 c = over(under, vec3(1.), gloss * (1. - .55 * covered));
  float low = smoothstep(.55, 1., dot(n, normalize(vec3(.12, -.92, .36))));
  c = over(c, mix(vec3(.86, 1., .62), light, .35), low * .55 * (1. - covered));
  float lamp = window(reflect(hit.ray, n), normalize(vec3(-.62, .66, .46)), normalize(vec3(.6, 0., .8)), vec2(.34, .4));
  float spot = smoothstep(.985, .997, dot(n, normalize(vec3(.62, .42, .66))));
  return over(c, vec3(1.), max(lamp * .85, spot * .9) * (1. - .6 * covered));
}`;

/** A clear soap bubble. It doesn't bend light, so you simply see through it: this is the colors of its thin skin. */
const soap = `
vec4 inside(Hit hit, vec4 back) {
  float rim = 1. - hit.farSlant;
  vec3 colors = film(300. + 300. * cloud(hit.there * 2. + time * .05), hit.farSlant);
  vec4 c = over(back, mix(deep, mid, .5 - .5 * hit.farNormal.y), .1 + .26 * rim * rim);
  return over(c, mix(colors, vec3(1.), .4), .3 * pow(rim, 2.));
}
vec4 skin(Hit hit, vec4 under) {
  float rim = 1. - hit.slant;
  float swirl = cloud(hit.here * 1.8 + cloud(hit.here * 1.5 + time * .06) * 1.7 + vec3(0., time * .03, 0.));
  vec3 colors = film(240. + 420. * swirl + 130. * (1. - hit.normal.y), hit.slant);
  vec4 c = over(under, mix(colors, vec3(1.), .25), .1 + .72 * pow(rim, 1.7));
  return over(c, vec3(1.), .85 * pow(rim, 7.));
}${GLOSSY}`;

/** A marble: clear glass with twisted ribbons of color in it. Glass does bend light, so they look bigger near the edge. */
const marble = `
vec4 inside(Hit hit, vec4 back) {
  vec4 c = over(back, deep, .42);
  vec3 way = normalize(mix(hit.there - hit.here, -hit.here, .45 * (1. - hit.slant)));
  float long_ = 2. * abs(dot(hit.here, way));
  for (int i = 22; i >= 0; i--) {
    vec3 p = hit.here + way * long_ * (float(i) + .5) / 23.;
    float r = length(p.xz);
    float twist = atan(p.z, p.x) + p.y * 2.6 + time * .12;
    float blade = cos(twist * 3.);
    float much = smoothstep(.72, .98, blade) * smoothstep(.72, .55, length(p)) * smoothstep(.02, .12, r);
    float which = .5 + .5 * sin(twist + 1.);
    c = over(c, mix(mid, light, which) * (.65 + .6 * (1. - r)), much * .55);
    c = over(c, vec3(1.), specks(p * 19., .975) * .3 * smoothstep(.95, .7, length(p))); // tiny bubbles in the glass
  }
  return c;
}
vec4 skin(Hit hit, vec4 under) {
  float rim = 1. - hit.slant;
  vec4 c = over(under, room(reflect(hit.ray, hit.normal)), .06 + .75 * pow(rim, 3.));
  return over(c, mix(light, vec3(1.), .5), .6 * pow(rim, 9.));
}${GLOSSY}`;

/** A ball of dark glass with lightning in it, that reaches from the middle to the glass. */
const electric = `
const float BOLTS = 11.;
/** Where bolt number "nr" touches the glass now. It wanders, and every bolt somewhere else. */
vec3 target(float nr) {
  float high = 1. - 2. * (nr + .5) / BOLTS;
  float around = nr * 2.4 + time * .17 * (mod(nr, 2.) < .5 ? 1. : -1.);
  high += .16 * sin(time * .5 + nr * 3.);
  high = clamp(high, -.96, .96);
  return vec3(sqrt(1. - high * high) * vec2(cos(around), sin(around)), high).xzy;
}
vec4 inside(Hit hit, vec4 back) {
  vec3 c = back.rgb * .15 + deep * .08;
  vec3 way = normalize(hit.there - hit.here + 1e-4);
  float long_ = length(hit.there - hit.here);
  for (float nr = 0.; nr < BOLTS; nr++) {
    vec3 to = target(nr);
    // Where the bolt and your ray come closest: "s" is how far along the bolt that is.
    float b = dot(to, way), d = dot(to, hit.here), e = dot(way, hit.here);
    float s = clamp((d - b * e) / max(1. - b * b, .02), 0., 1.);
    for (int i = 0; i < 2; i++) { // it isn't straight, so look again from where it really is
      float jump = floor(time * 11. + nr * 3.7);
      vec3 at = vec3(s * 5., nr * 7., time * .9);
      vec3 bend = vec3(noise(at), noise(at + 31.), noise(at + 67.)) - .5;
      vec3 crackle = vec3(noise(vec3(s * 19., nr, jump)), noise(vec3(s * 19., nr + 40., jump)), noise(vec3(s * 19., nr + 80., jump))) - .5;
      vec3 bolt = to * s + (bend * .42 + crackle * .1) * s * (1.15 - s);
      float t = clamp(dot(bolt - hit.here, way), 0., long_);
      float off = length(hit.here + way * t - bolt);
      if (i == 0) { s = clamp(dot(hit.here + way * t, to), 0., 1.); continue; }
      float strong = .55 + .45 * noise(vec3(time * 3., nr * 5., 1.));
      c += (mix(light, vec3(1.), .55) * .0095 / (off + .003) + mid * .014 / (off + .05)) * strong * smoothstep(.55, .0, off) * .62;
    }
  }
  float middle = length(cross(hit.here, way));
  c += mix(light, vec3(1.), .5) * 1.4 * smoothstep(.13, .06, middle) + mid * .5 * exp(-middle * 5.);
  return vec4(glow(c), 1.);
}
vec4 skin(Hit hit, vec4 under) {
  float rim = 1. - hit.slant;
  vec3 touch = vec3(0.);
  for (float nr = 0.; nr < BOLTS; nr++) touch += light * exp(-(1. - dot(hit.here, target(nr))) * 160.) * .5;
  vec4 c = add(under, glow(touch + mid * .7 * pow(rim, 2.4) + light * pow(rim, 6.)));
  return over(c, room(reflect(hit.ray, hit.normal)), .05 + .2 * pow(rim, 3.));
}
vec4 shine(Hit hit, vec4 under, float covered) {
  float lamp = window(reflect(hit.ray, hit.normal), normalize(vec3(-.62, .66, .46)), normalize(vec3(.6, 0., .8)), vec2(.34, .4));
  return add(under, vec3(1.) * lamp * .4 * (1. - .6 * covered));
}`;

export const BALLS = { gas, soap, marble, chrome, lava, ice, electric, disco };
