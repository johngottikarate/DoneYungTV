// A flat drop of glass under the feet, with a soft mirror of the person in it. The mirror is cheap: nothing is drawn twice, it looks
// up in the finished picture where the light from the glass would have gone.
import { COMMON } from './shaders.js';
const WIDE = 0.46, THICK = 0.05;

const SHAPE = `#version 300 es
precision highp float; layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=2) in vec2 U;
uniform mat4 cam, sun; uniform vec3 at; out vec3 p, n, t, local; out vec2 uv; out vec4 x, s;
void main() { local = P; p = P + at; n = N; t = vec3(0.); uv = U; x = vec4(0.); s = sun * vec4(p, 1.); gl_Position = cam * vec4(p, 1.); }`;
const GLASS = COMMON + `
uniform sampler2D behind; uniform mat4 cam; uniform vec3 at, hue, inner; uniform vec2 area;
vec3 seen(vec3 q) { vec4 c = cam * vec4(q, 1.); vec2 a = c.xy / c.w * .5 + .5; return texture(behind, clamp(a, .002, .998)).rgb; }
void main() {
  float r = uv.x; vec3 bright = mix(hue, vec3(1.), .55);
  if (r > 1.) { float a = pow(1. - (r - 1.) / .55, 2.5); color = vec4(hue, a * .3); return; } // light that falls next to it
  vec3 V = normalize(eye - p), N = normalize(n); float nv = max(dot(N, V), 0.), sh = shadow(7., .003);
  // where does the light come from? Up from the glass, until it meets the person
  vec3 d = reflect(-V, N), m = vec3(0.); float far = max((at.z + .07 - p.z) / min(d.z, -.05), 0.);
  for (int i = 0; i < 6; i++) { float k = (float(i) + hash(gl_FragCoord.xy + float(i))) / 6. - .5;
    m += seen(p + d * far + vec3(k * .03, k * .05 * (.3 + far * 2.), 0.)); } m /= 6.;
  float rim = smoothstep(.80, 1., r), mirror = mix(.62, .25, smoothstep(.0, .5, far)) * (1. - rim * .6);
  vec3 deep = hue * mix(.20, .52, smoothstep(.1, .95, r)) * mix(.5, 1., sh); // dark in the middle, light in the edge
  vec3 a = deep + m * mirror + bright * rim * (.16 + .5 * pow(1. - nv, 3.));
  vec2 q = local.xz / ${WIDE}; float sky = smoothstep(.9, .84, r) * smoothstep(.70, .78, length(q - vec2(.05, .16))); // the gloss
  a += bright * sky * (.16 + .3 * smoothstep(.2, -.9, q.y)) * mix(.5, 1., sh);
  a += smoothstep(.10, .02, length((q - vec2(-.60, .52)) * vec2(.8, 1.5))) * .55 + smoothstep(.05, .01, length(q - vec2(-.42, .68))) * .4;
  color = vec4(a, mix(.86, .96, rim));
}`;

export function stand(gl, make, fill) {
  const g = make(SHAPE, GLASS), behind = gl.createTexture(), vao = gl.createVertexArray(), around = 72; let size = '';
  const line = [[0, 0], [0.3, 0], [0.6, 0], [0.8, -0.001], [0.9, -0.004], [0.96, -0.011], [0.99, -0.021], [1, -0.031], [0.985, -0.042],
      [0.94, -THICK],
    [1.001, -THICK], [1.55, -THICK]], P = [], N = [], U = [], I = []; // how far out, and how high
  line.forEach(([r, y], j) => {
    const a = line[Math.max(j - 1, 0)], b = line[Math.min(j + 1, 9)], out = a[1] - b[1], up = (b[0] - a[0]) * WIDE,
      l = Math.hypot(out, up) || 1;
    for (let i = 0; i < around; i++) {
      const t = i / around * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), f = j > 9 || j === 0 ? [0, 1] : [out / l, up / l];
      P.push(c * r * WIDE, y, s * r * WIDE); N.push(c * f[0], f[1], s * f[0]); U.push(j === 9 ? 0.999 : r > 1 ? r : Math.min(r, 0.999), y);
      if (j < line.length - 1 && j !== 9) { const k = (i + 1) % around, q = j * around;
          I.push(q + i, q + k, q + i + around, q + k, q + k + around, q + i + around); }
    }
  });
  gl.bindVertexArray(vao);
  [[P, 3], [N, 3], [U, 2]].forEach(([d, n], i) => { fill(new Float32Array(d)); gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); });
  fill(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
  return {
    thick: THICK,
    /** `use` sets the camera and the light. Call it when the person is finished. */
    draw(use, w, h, at, hue) {
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, behind);
      if (size !== `${w},${h}`) {
        size = `${w},${h}`; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, w, h, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
        for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'],
              ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
      }
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, Math.ceil(h * 0.5)); // only the legs: that's all you can see in it
      use(g); gl.uniform1i(g.u('behind'), 4); gl.uniform3fv(g.u('at'), at); gl.uniform3fv(g.u('hue'), hue);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
    },
  };
}
