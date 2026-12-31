// The original look of the main menu, after the menu of the first Xbox: a ball of green gas that glows, in the middle
// of a dark machine. All of it is worked out here, so there's no picture in it from anywhere.

export const XBOX = `
/** Bright light goes to white slowly, like on film. */
vec3 glow(vec3 c) { return 1. - exp(-c * 1.6); }

/** The walls of cells, like foam: 1 on a wall, 0 inside. */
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
  return smoothstep(.13, .0, sqrt(second) - sqrt(first));
}

/** The machine: rings of metal plates around the ball that turn slowly, lit by it, with light in some of the seams. */
vec4 behind(vec2 p, vec3 from, vec3 ray) {
  float far = length(p);
  float round_ = atan(p.y, p.x);
  float ring = (far - zoom * 1.1) / .19;
  float nr = floor(ring);
  float across = fract(ring);
  float turns = (hash(vec3(nr, 3., 1.)) - .5) * .16 * time;
  float plates = 5. + 2. * floor(hash(vec3(nr, 9., 2.)) * 5.);
  float along = (round_ + turns + nr) / (2. * PI) * plates;
  float plate = floor(mod(along, plates));
  float wide = 2. * PI * far / plates; // of one plate
  float side = min(fract(along), 1. - fract(along)) * wide;
  float seam = min(side, min(across, 1. - across) * .19);
  float soft = 2.5 / min(size.x, size.y);

  float metal = .25 + .75 * hash(vec3(nr, plate, 5.));
  float groove = smoothstep(.004, .004 + soft, seam);
  float bevel = smoothstep(.022, .006, seam) * mix(1., .2, smoothstep(.1, .9, across)); // the side toward the ball catches its light
  float lit = exp(-max(far - zoom, 0.) * 2.7);
  vec3 c = deep * (.12 + metal * .3) * (.22 + lit) * groove;
  c += mid * bevel * groove * lit * .34;
  c += deep * .8 * noise(vec3(p * 60., nr)) * metal * lit * groove * .5;
  float on = step(.72, hash(vec3(nr, plate, 8.)));
  float pulse = .55 + .45 * sin(time * 1.1 + plate * 2.4 + nr * 1.7);
  c += light * on * pulse * smoothstep(.0045 + soft, .001, abs(across - .5) * .19) * step(.14, side) * lit * .7;
  c *= smoothstep(-.12, .1, ring); // the hole the ball hangs in
  float haze = cloud(vec3(p * 1.6, time * .07));
  c += mid * (.55 * exp(-max(far - zoom * .97, 0.) * 8.) + .07 * haze * lit);
  return vec4(glow(c) * (1. - .16 * far * far), 1.);
}

/** Gas in the ball, that you look through layer by layer. It's hot in the middle, and has threads of light in it. */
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

/** Its skin: thick green glass, with cells in it. */
vec4 skin(Hit hit, vec4 under) {
  float rim = 1. - hit.slant;
  float wall = cells(hit.here * 3.1 + .3 * noise(hit.here * 4.));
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
  return vec4(under.rgb + c * (1. - under.rgb) * (1. - .55 * covered), 1.);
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
vec4 before(vec4 under, vec3 from, vec3 ray, float near) {
  float one = tube(from, ray, normalize(vec3(.32 + sin(time * .11) * .06, 1., .34)), 1.36, time * .1, 3., near);
  float two = tube(from, ray, normalize(vec3(-.5, 1., .2 + cos(time * .09) * .06)), 1.52, -time * .07, 2., near);
  vec3 c = glow(light * (one * .75 + two * .45));
  return vec4(under.rgb + c * (1. - under.rgb), 1.);
}
`;
