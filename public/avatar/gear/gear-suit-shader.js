// How a suit looks: which color is where, its lines, and the sign on the chest. See gear-suit.js for what uv and x are.
export const SUITED = `
/** How far inside a shape with straight edges: more than 0 is inside. */
float poly(vec2 a, vec2 v[10], int n) { float d = dot(a - v[0], a - v[0]), s = 1.;
  for (int i = 0, j = n - 1; i < n; j = i, i++) { vec2 e = v[j] - v[i], w = a - v[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.);
    d = min(d, dot(b, b)); bvec3 c = bvec3(a.y >= v[i].y, a.y < v[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; }
  return -s * sqrt(d); }
float roundBox(vec2 a, vec2 b, float r) { vec2 q = abs(a) - b + r; return r - length(max(q, 0.)) - min(max(q.x, q.y), 0.); }
float stroke(vec2 a, vec2 p, vec2 q, float w) { vec2 v = a - p, e = q - p; float t = clamp(dot(v, e) / dot(e, e), 0., 1.);
  return w * (1. - .75 * abs(t * 2. - 1.)) - length(v - e * t); }
float signAt(int k, vec2 a) {
  if (k == 1) { float s = 1.25664, n = mod(atan(a.x, a.y) + s * .5, s) - s * .5; vec2 q = length(a) * vec2(cos(n), abs(sin(n)));
    return dot(vec2(.95, 0.) - q, vec2(.3277, .9448)); }
  if (k == 2) return poly(a, vec2[10](vec2(.22, 1.), vec2(-.5, -.1), vec2(-.06, -.1), vec2(-.24, -1.), vec2(.5, .2), vec2(.06, .2),
    vec2(.5, 1.), vec2(0.), vec2(0.), vec2(0.)), 7);
  if (k == 3) { float box = roundBox(a + vec2(0., .2), vec2(.82, .6), .2), hole = roundBox(a + vec2(.12, .2), vec2(.52, .42), .16);
    float legs = max(stroke(a, vec2(0., .38), vec2(-.42, .95), .075), stroke(a, vec2(0., .38), vec2(.42, .95), .075));
    float knob = .075 - min(length(a - vec2(.6, 0.)), length(a - vec2(.6, -.28)));
    return max(max(min(box, max(-hole, -9.)), legs), -9.) - (knob > -.03 ? max(knob, 0.) * 2. : 0.); }
  if (k == 4) { float y = a.y, w = .62 * sqrt(clamp((y + .95) * 1.5, 0., 1.)) * (1. - smoothstep(-.35, 1., y)) - .01;
    float outer = w - abs(a.x + .12 * sin(y * 4.5)); float z = y + .28, u = .34 * sqrt(clamp((z + .5) * 2., 0., 1.)) *
      (1. - smoothstep(-.3, .55, z)) - .01; return min(outer, abs(y) < 1. ? -(u - abs(a.x + .05 * sin(z * 6.))) : -1.); }
  if (k == 5) return min(.86 - length(a + vec2(.06, 0.)), length(a - vec2(.34, .16)) - .68);
  if (k == 6) return max(stroke(a, vec2(-.38, .8), vec2(-.72, -.8), .13), max(stroke(a, vec2(.14, .9), vec2(-.18, -.95), .15),
    stroke(a, vec2(.66, .8), vec2(.34, -.8), .13)));
  if (k == 7) { float d = .17 - length(a); for (int i = 0; i < 3; i++) { float t = float(i) * 1.0472; vec2 q = vec2(a.x * cos(t) +
      a.y * sin(t), a.y * cos(t) - a.x * sin(t)) * vec2(1., 2.9); float l = length(q);
      d = max(d, .07 - abs(l - .93) * l / max(length(q * vec2(1., 2.9)), .01)); } return d; }
  return poly(a, vec2[10](vec2(-.8, -.6), vec2(.8, -.6), vec2(.92, .55), vec2(.42, .02), vec2(0., .8), vec2(-.42, .02), vec2(-.92, .55),
    vec2(0.), vec2(0.), vec2(0.)), 7); }
float badgeAt(int k, vec2 a) { a.y -= .02; if (k == 1) return 1.32 - length(a); if (k == 3) return (1.72 - abs(a.x) - abs(a.y)) * .707;
  return min(1.25 - abs(a.y), 1.3 - abs(a.x) - .62 * pow(max(-a.y + .15, 0.), 1.7)); }
float cut(float d) { float w = fwidth(d) * .75 + 1e-5; return smoothstep(-w, w, d); }
/** For lengths in meters. Where an arm meets the trunk they jump, and an edge there would get as wide as the jump. */
float line(float d) { float w = min(fwidth(d), 1.5 * length(fwidth(local))) * .75 + 1e-5; return smoothstep(-w, w, d); }
vec3 suited(vec3 N) {
  if (x.w < 0.) discard;
  float two = line(uv.x), three = line(uv.y); vec3 base = mix(tone, second, two); float lit = three;
  if (look.w > .5) lit = max(lit, max(line(.0034 - abs(uv.x)), line(.007 - x.w)));
  base = mix(base, lining, lit);
  if (look.x > .5 && abs(x.y) < 2.5 && abs(x.z) < 2.5) { vec2 a = x.yz; float b = look.y > .5 ? cut(badgeAt(int(look.y), a)) : 0.,
      e = look.y > .5 ? cut(.07 - abs(badgeAt(int(look.y), a))) : 0., s = cut(signAt(int(look.x), a * (look.y > .5 ? 1.12 : 1.)));
    base = mix(base, tone * .0 + second, b); base = mix(base, lining, max(s, e)); lit = max(s, e) + lit * (1. - b); }
  float far = fwidth(local.y) * 130.;
  if (look.z > .5) { vec2 g = vec2(local.x + local.z * .8, local.y) * (look.z > 1.5 ? 62. : 118.), i, f; float fine;
    if (look.z > 1.5) { g.y *= 1.3; g.x += .5 * mod(floor(g.y), 2.); f = fract(g) - vec2(.5, 1.); fine = smoothstep(.34, .62,
      length(f * vec2(1., .9)))
      * .8 - .25 * f.y; }
    else { vec2 s = vec2(1., 1.732), h = mod(g, s) - s * .5, k = mod(g - s * .5, s) - s * .5; f = abs(dot(h, h) < dot(k, k) ? h : k);
      fine = smoothstep(.40, .47, max(dot(f, vec2(.5, .866)), f.x)); }
    base *= 1. - .24 * fine * (1. - smoothstep(.25, .8, far)) * (1. - lit * .7); }
  vec3 a = matte(base, N, shadow(8., .003), x.x);
  return a + lining * clamp(lit, 0., 1.) * max(power - .3, 0.) * .5; }
`;
