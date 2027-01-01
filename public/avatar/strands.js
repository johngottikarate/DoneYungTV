// The picture of hair: four strips full of single hairs. Red says which hair it is, green how far in front it lies.
import { smoothly } from './gl.js';
export function strands(gl) {
  const w = 1024, h = 1024, o = new Uint8Array(w * h * 4); let a = 9;
    const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  const cap = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  for (let k = 0; k < 4; k++) { const many = [54, 44, 34, 24][k];
    for (let i = 0; i < many; i++) {
      const z = (i + 1) / many, u0 = (rnd() + rnd() + rnd()) / 3 * 0.96 + 0.02, start = rnd() * 0.1 + Math.abs(u0 - 0.5) * 0.22,
        end = 0.62 + 0.38 * Math.sqrt(rnd());
      const b1 = (rnd() - 0.5) * 0.16, b2 = (rnd() - 0.5) * 0.1, f = rnd() * 6.3, thick = 1.3 + rnd() * 2, id = rnd() * 255;
      for (let y = Math.floor(h * start); y < h * end; y++) {
        const t = y / h, e = t / end, x = (k +
            cap(u0 + (0.5 - u0) * 0.3 * e * e + b1 * e * e + b2 * Math.sin(e * 5 + f) * e, 0.03, 0.97)) * 256;
        const r = thick * (e > 0.5 ? 1 - (e - 0.5) / 0.5 * 0.88 : Math.min(1, 0.3 + (t - start) * 14));
        for (let j = Math.max(Math.floor(x - r - 1), k * 256); j <= x + r + 1 && j < k * 256 + 256; j++) {
          const far = Math.abs(j + 0.5 - x), cover = cap(r - far + 0.5, 0, 1), p = (y * w + j) * 4; if (cover <= 0) continue;
          if (cover * 255 >= o[p + 3] || cover > 0.6) { o[p] = id; o[p + 1] = (0.25 + 0.75 * z) * 255 * (0.72 + 0.28 * (1 - far / (r + 1)));
            }
          o[p + 3] = Math.max(o[p + 3], cover * 255);
        }
      }
    } }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, o);
  gl.generateMipmap(gl.TEXTURE_2D); smoothly(gl); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
}
