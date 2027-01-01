// Small helpers for the graphics card: programs, pictures, buffers, and the math of a camera.
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

// 4x4 matrices, columns first
const times = (a, b) => {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k];
  return o;
};
const lookAt = (eye, to) => {
  const z = norm(sub(eye, to)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
};
const lens = (angle, wide, near, far) => {
  const t = 1 / Math.tan(angle / 2);
  return new Float32Array([t / wide, 0, 0, 0, 0, t, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
};
const flatLens = (s, near, far) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0,
      -(far + near) / (far - near), 1]);

/** Makes programs. u(name) gives the place of a setting. */
const maker = (gl) => (vertex, fragment) => {
  const g = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([kind, text]) => {
    const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(g, s); return s;
  });
  gl.linkProgram(g);
  if (!gl.getProgramParameter(g, gl.LINK_STATUS) &&
      !gl.isContextLost()) throw new Error(parts.map((s) => gl.getShaderInfoLog(s)).join('\n') || gl.getProgramInfoLog(g));
  const at = gl.getUniformBlockIndex(g, 'Bones'); if (at !== gl.INVALID_INDEX) gl.uniformBlockBinding(g, at, 0);
  const places = {}; return { g, u: (n) => n in places ? places[n] : places[n] = gl.getUniformLocation(g, n) };
};

export function smoothly(gl) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const more = gl.getExtension('EXT_texture_filter_anisotropic');
    if (more) gl.texParameterf(gl.TEXTURE_2D, more.TEXTURE_MAX_ANISOTROPY_EXT, 8);
}

/** The pictures of skin and cloth. `get(path)` gives the texture once it's there, and null until then. */
export function pictures(gl, files, changed) {
  const all = new Map(), file = (path) => `${files}${path.split('/').slice(-2).join('-').replace(/\.\w+$/, '').toLowerCase()}.webp`;
  const fetched = async (path) => {
    const r = await fetch(file(path)); if (!r.ok) throw new Error(`${file(path)}: ${r.status}`);
    const image = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }),
      t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D); smoothly(gl);
      image.close();
    return t;
  };
  const entry = (path) => { let e = all.get(path);
      if (!e) { e = { texture: null, used: 0 }; e.ready = fetched(path).then((t) => { e.texture = t; changed();
          }, (error) => { // not again every frame: once in a while is enough
            console.warn('picture', error.message); setTimeout(() => all.delete(path), 20000); });
        all.set(path, e); } e.used = performance.now();
      return e; };
  return {
    get: (path) => path ? entry(path).texture : null,
    wait: (paths) => Promise.all(paths.filter(Boolean).map((p) => entry(p).ready)),
    /** Lets go of what nobody has worn for a while. */
    tidy(keep = 14) { if (all.size <= keep) return;
        for (const [path, e] of [...all].sort((a, b) => a[1].used - b[1].used).slice(0, all.size - keep)) if (e.texture &&
          performance.now() - e.used > 5000) { gl.deleteTexture(e.texture); all.delete(path); } },
  };
}

export {
  sub, cross, norm, rgb, times, lookAt, lens, flatLens, maker, dot,
};
