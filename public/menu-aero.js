// The Frutiger Aero look of the main menu: a clear soap bubble in the open air. Behind it is the page itself, with the
// same sky and wallpapers as every other screen (--swirl in looks.css). A bubble doesn't bend light, so you simply see
// through it, and here is only what it adds: the colors of its thin skin, and the light on it.

export const AERO = `
/** The colors of a thin film: light from its front and its back meet, and some colors cancel out. */
vec3 film(float thick, float slant) {
  float path = 2. * 1.33 * thick * sqrt(1. - (1. - slant * slant) / 1.77);
  return .5 - .5 * cos(2. * PI * path / vec3(650., 532., 450.));
}

/** Light around the bubble, so it stands out on any wallpaper. */
vec4 behind(vec2 p, vec3 from, vec3 ray) {
  float off = max(length(p) - zoom, 0.);
  return over(vec4(0.), vec3(1.), .4 * exp(-off * 9.));
}
/** You look through its far side, which mirrors a little too. */
vec4 inside(Hit hit, vec4 back) {
  float rim = 1. - hit.farSlant;
  vec3 soap = film(300. + 300. * cloud(hit.there * 2. + time * .05), hit.farSlant);
  vec4 c = over(vec4(0.), mix(deep, mid, .5 - .5 * hit.farNormal.y), .1 + .26 * rim * rim);
  return over(c, mix(soap, vec3(1.), .4), .3 * pow(rim, 2.));
}
vec4 skin(Hit hit, vec4 under) {
  float rim = 1. - hit.slant;
  float swirl = cloud(hit.here * 1.8 + cloud(hit.here * 1.5 + time * .06) * 1.7 + vec3(0., time * .03, 0.));
  vec3 soap = film(240. + 420. * swirl + 130. * (1. - hit.normal.y), hit.slant);
  vec4 c = over(under, mix(soap, vec3(1.), .25), .1 + .72 * pow(rim, 1.7));
  c = over(c, vec3(1.), .85 * pow(rim, 7.));
  return c;
}
/** The gloss on top of everything glossy from 2007, the sun in a window, and light from the grass below. */
vec4 shine(Hit hit, vec4 under, float covered) {
  vec3 n = hit.normal;
  vec2 q = (n.xy - vec2(0., .5)) / vec2(.76, .43);
  float gloss = smoothstep(1.03, .97, length(q)) * mix(.06, .62, smoothstep(-.9, 1., q.y));
  vec4 c = over(under, vec3(1.), gloss * (1. - .55 * covered));
  float low = smoothstep(.55, 1., dot(n, normalize(vec3(.12, -.92, .36))));
  c = over(c, vec3(.86, 1., .62), low * .55 * (1. - covered));
  vec3 d = reflect(hit.ray, n);
  float lamp = window(d, normalize(vec3(-.62, .66, .46)), normalize(vec3(.6, 0., .8)), vec2(.34, .4));
  float spot = smoothstep(.985, .997, dot(n, normalize(vec3(.62, .42, .66))));
  return over(c, vec3(1.), max(lamp * .85, spot * .9) * (1. - .6 * covered));
}
vec4 before(vec4 under, vec3 from, vec3 ray, float near) { return under; }
`;
