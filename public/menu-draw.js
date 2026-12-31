// Draws the main menu's ball with the graphics card (WebGL). What it looks like is in menu-shader.js, and how it moves
// in menu-ball.js.

import { turned } from './menu-ball.js';
import { FRAGMENT, VERTEX } from './menu-shader.js';

const EYE = 4.2; //  how far you are from the ball, if it's 1 from its middle to its skin
const ZOOM = 0.62; // how big it is, next to half of the window's short side
const TILE = 512; // dots for the picture of one slide
const MOST_DOTS = 2.6e6; // more than this doesn't look better, and takes a lot of a small graphics card
const TOO_SLOW = 24; // milliseconds for a picture. Over this it draws fewer dots

const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];

/** The other way around, for how the ball is stretched: [xx, yy, zz, xy, xz, yz]. It's the same in columns and rows. */
function undo([xx, yy, zz, xy, xz, yz]) {
  const m = [[1 + xx, xy, xz], [xy, 1 + yy, yz], [xz, yz, 1 + zz]];
  const [a, b, c] = [cross(m[1], m[2]), cross(m[2], m[0]), cross(m[0], m[1])];
  const all = m[0][0] * a[0] + m[0][1] * a[1] + m[0][2] * a[2];
  return [a, b, c].flat().map((n) => n / all);
}
/** Where on the ball you point at, as a direction from its middle, or null next to it. `x` and `y` are in the window. */
export function spotAt(x, y, { width, height }) {
  const half = Math.min(width, height) / 2;
  const [px, py] = [(x - width / 2) / half, (height / 2 - y) / half];
  const depth = -Math.sqrt(EYE * EYE - 1) * ZOOM;
  const long = Math.hypot(px, py, depth);
  const ray = [px, py, depth].map((n) => n / long);
  const b = EYE * ray[2];
  const d = b * b - (EYE * EYE - 1);
  if (d < 0) return null;
  const t = -b - Math.sqrt(d);
  return [ray[0] * t, ray[1] * t, EYE + ray[2] * t];
}
/** How far the front turns when the mouse moves one dot, in radians: the place you hold stays under it. */
export const radiansPerDot = ({ width, height }) => (2 / Math.min(width, height)) * (EYE - 1) / (Math.sqrt(EYE * EYE - 1) * ZOOM);

/**
 * `slides` are { out, up }, and `colors` are { deep, mid, light }, each as [red, green, blue] from 0 to 1.
 * `picture` is a canvas with all slides, three next to each other and two rows. Null if this PC can't do it.
 */
export function createDrawing(canvas, { slides, colors, picture }) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const why = gl.getAttachedShaders(program).map((shader) => gl.getShaderInfoLog(shader)).join('\n');
    console.error(`The menu can't be drawn: ${why || gl.getProgramInfoLog(program)}`);
    return null;
  }
  gl.useProgram(program);
  const at = (name) => gl.getUniformLocation(program, name);
  const places = Object.fromEntries(['size', 'time', 'eye', 'zoom', 'squeeze', 'unturn', 'bright', 'opening'].map((n) => [n, at(n)]));

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle over everything
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'spot');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'spot'), 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniformMatrix3fv(at('slides'), false, slides.flatMap(({ out, up }) => [...cross(up, out), ...up, ...out]));
  for (const [name, color] of Object.entries(colors)) gl.uniform3fv(at(name), color);

  let sharp = 1; // goes down on a slow graphics card
  let slow = 0;
  function fit() {
    const { clientWidth: w, clientHeight: h } = canvas;
    const dots = Math.min(devicePixelRatio, Math.sqrt(MOST_DOTS / Math.max(1, w * h))) * sharp;
    const [width, height] = [Math.max(1, Math.round(w * dots)), Math.max(1, Math.round(h * dots))];
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    gl.viewport(0, 0, width, height);
  }

  return {
    /** `bright` is how much each slide lights up, and `opening` goes from 0 to 1 while an app opens. */
    draw(ball, { time, bright, opening }) {
      fit();
      const back = [-ball.turn[0], -ball.turn[1], -ball.turn[2], ball.turn[3]];
      const unturn = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap((axis) => turned(back, axis));
      const near = opening ** 3;
      gl.uniform2f(places.size, canvas.width, canvas.height);
      gl.uniform1f(places.time, time);
      gl.uniform1f(places.eye, EYE);
      gl.uniform1f(places.zoom, ZOOM * (1 + near * 5));
      gl.uniform1f(places.opening, opening);
      gl.uniformMatrix3fv(places.squeeze, false, undo(ball.shape));
      gl.uniformMatrix3fv(places.unturn, false, unturn);
      gl.uniform1fv(places.bright, bright);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    /** How long it was since the last picture. A few slow ones after each other, and it draws fewer dots. */
    took(ms) {
      slow = ms > TOO_SLOW && ms < 200 ? slow + 1 : Math.max(0, slow - 2);
      if (slow < 40 || sharp < 0.5) return;
      sharp *= 0.75;
      slow = 0;
    },
    stop() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
export { TILE };
