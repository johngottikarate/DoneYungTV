// Clothes press into what they lie on, the way the dancers' feet press into the ball of the menu (menu-steps.js): next to an edge the
// cloth goes down and is dark, and a bit further it comes back up and catches the light. What lies on top gets a round edge.
//
// It's done anew for every picture, so it follows whatever somebody does. First everything is drawn out of sight, as "who is here and how
// far away". Then each spot of cloth looks around in that picture: is something lying on me, and on which side?

/** Who lies on whom: a higher number lies on a lower one. A piece can say it itself, with `lies`.
 *  A sleeve lies on the jacket it belongs to, so it's one higher
 *  (gear-cloth.js). */
const LAYER = { skin: 1, gloves: 2, feet: 3, shoes: 3, waist: 4, legs: 5, boots: 5, under: 6, top: 7, whole: 8, skirt: 8, suit: 8,
  over: 9, hair: 11, cape: 12, head: 15, face: 2, back: 14 };
const MOST = 16, DEEP = 3; // the highest number, and how many meters of depth fit in the picture
const REACH = 0.028; //       how far from an edge cloth still gives way, in meters
const LOOKS = 44; //          how many times each spot looks around
const SHARP = 1000; //        the picture out of sight is at most this high

export const layerOf = (built) => built.lies ?? LAYER[built.id] ?? LAYER[built.slot] ?? 9;
/** For a part of a person. `item` is what wardrobe says about a piece of clothing. */
export const layerOn = (name, item) => name === 'cloth' ? LAYER[item?.waist ? 'waist' : item?.on] ?? 6 : LAYER[name] ?? LAYER.skin;

const PACK = `
uniform vec4 lay; // who this is, how much it gives way, from how far the depth counts, and whether there is a picture at all`;
/** Who is here and how far away. */
export const MARK = `#version 300 es
precision highp float; in vec2 uv; in vec4 x; in vec3 p, n, t, local; in vec4 s; uniform sampler2D tex; uniform float cutout;
    uniform vec3 eye;
${PACK}
out vec4 color;
void main() {
  if (x.w < .5 && cutout < 0.) discard;
  if (cutout > 0. && texture(tex, uv).a < cutout) discard;
  // for finding cuts (seams.js) it counts how far away it is drawn, and not how far it is
  float away = lay.w > 1.5 ? 4.8 / (12.2 - (gl_FragCoord.z * 2. - 1.) * 11.8) : length(p - eye);
  float far = clamp((away - lay.z) / ${DEEP}., 0., 1.) * 255., whole = floor(far);
  // the third: how much nearer it was drawn than it is
  color = vec4(whole / 255., far - whole, lay.y > 1.5 ? clamp(t.x * .5, 0., 1.) : 0., (lay.x + (x.w < -.5 ? 1. : 0.)) / ${MOST}.);
}`;
/** For the start of a shader that has p, n, eye and cam (the last one as a setting of its own): press(N, who) bends N and gives [how
 *  dark, how light]. */
export const PRESS = `${PACK}
uniform sampler2D over; uniform vec2 dot1; // one dot of the picture
vec2 press(inout vec3 N, float who) {
  if (lay.w < .5) return vec2(0.);
  vec3 wide = vec3(cam[0][0], cam[1][0], cam[2][0]), high = vec3(cam[0][1], cam[1][1], cam[2][1]), G = normalize(n);
  float a = length(wide), b = length(high), w = dot(vec4(cam[0][3], cam[1][3], cam[2][3], cam[3][3]), vec4(p, 1.));
  vec3 right = wide / a, up = high / b; if (dot(G, eye - p) < 0.) G = -G;
  vec2 size = vec2(a, b) * ${REACH} * .5 / w, at = gl_FragCoord.xy * dot1, on = vec2(0.), off = vec2(0.);
  float all = 0., much = 0., less = 0.;
  for (int i = 0; i < ${LOOKS}; i++) {
    float r = sqrt((float(i) + .5) / ${LOOKS}.), c = float(i) * 2.39996, k = exp(-2. * r * r);
    vec2 o = vec2(cos(c), sin(c)) * r; vec4 there = texture(over, at + o * size); float id = floor(there.a * ${MOST}. + .5);
    all += k; if (id < .5) continue;
    vec3 q = eye + normalize(p + (right * o.x + up * o.y) * ${REACH} - eye) * (lay.z + (there.r + there.g / 255.) * ${DEEP}.);
    float h = dot(q - p, G), under = mix(-.006, -.07, there.b), hit = id > who + .5 ? smoothstep(.05, .02, h) * smoothstep(under - .008,
        under, h) :
      smoothstep(.010, .020, h) * smoothstep(.055, .03, h) * (who < 1.5 ? 0. : .35);
    much += hit * k; on += o * hit * k;
    float end = id < who - .5 ? smoothstep(.001, -.003, h) * smoothstep(-.09, -.05, h) : 0.; less += end * k; off += o * end * k;
  }
  // 1 right at the edge, and 0 as far from it as cloth gives way
  float d = clamp(much / all * 2.1, 0., 1.), e = clamp(less / all * 2.1, 0., 1.);
  vec3 to = right * on.x + up * on.y, out1 = right * off.x + up * off.y;
  to = normalize(to - G * dot(to, G) + 1e-6); out1 = normalize(out1 - G * dot(out1, G) + 1e-6);
  float down = smoothstep(.3, .85, d), back = smoothstep(.02, .2, d) * smoothstep(.5, .25, d);
  float soft = min(lay.y, 1.) * smoothstep(.12, .5, dot(G, normalize(eye - p))); // not where you look along the cloth
  N = normalize(N + (to * (down * 1.1 - back * .75) + out1 * smoothstep(.25, .95, e) * .9) * soft);
  return vec2(smoothstep(.35, 1., d) * .62 + smoothstep(.72, 1., e) * .13, back * .2) * soft;
}
vec3 marked(vec3 lit, vec2 how) { return lit * (1. - how.x) + lit * how.y; }`;

export function imprints(gl, make, { person, worn, solid }) {
  const g = { person: make(person, MARK), worn: make(worn, MARK), solid: make(solid, MARK) };
  const room = gl.createFramebuffer(), seen = gl.createTexture(), depth = gl.createRenderbuffer();
  let size = '', near = 0, on = false, peek = null;
  gl.bindTexture(gl.TEXTURE_2D, seen);
  for (const [k, v] of [['MIN_FILTER', 'NEAREST'], ['MAG_FILTER', 'NEAREST'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) {
    gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl[v]);
  }
  const say = (q, who, much) => gl.uniform4f(q.u('lay'), who, much, near, peek ? 2 : on ? 1 : 0);
  return {
    g, say,
    /** What a shader with PRESS needs. who: from layerOf or layerOn. much: how soft it is. */
    use(q, w, h) { gl.uniform1i(q.u('over'), 5); gl.uniform2f(q.u('dot1'), 1 / w, 1 / h); say(q, 0, 0); },
    /** No marks, for a computer that has enough to do. */
    rest() { on = false; },
    /** Gives the next picture out of sight to f(dots, width, height). */
    peek(f) { peek = f; },
    /** Draws the picture out of sight. draw() does the drawing, and far is how far the camera is. */
    look(w, h, far, draw) {
      const k = Math.min(1, SHARP / h), [a, b] = [w, h].map((v) => Math.max(1, Math.round(v * k))); near = Math.max(0, far - DEEP / 2);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, room);
      if (size !== `${a},${b}`) {
        size = `${a},${b}`; gl.bindTexture(gl.TEXTURE_2D, seen);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, a, b, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, a, b);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, seen, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); gl.bindTexture(gl.TEXTURE_2D, null);
      }
      gl.viewport(0, 0, a, b); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); draw();
      if (peek) {
        const dots = new Uint8Array(a * b * 4); gl.readPixels(0, 0, a, b, gl.RGBA, gl.UNSIGNED_BYTE, dots);
        peek(dots, a, b); peek = null;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, seen); on = true;
      gl.activeTexture(gl.TEXTURE0);
    },
  };
}
