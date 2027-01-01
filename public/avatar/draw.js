// Draws one person: puts the parts on the graphics card, bends them with the bones, moves the face, and lights it all.
import { BONES, places, matrices, frame } from './life.js';
import { maker, pictures, times, lookAt, lens, flatLens, norm, rgb } from './gl.js';
import { strands } from './strands.js';
import * as S from './shaders.js';
import { painter } from './gear/gear-draw.js';
import { stand } from './stand.js';
import { props } from './props.js';
import { follow } from './follow.js';

const SHADOW = 1024, SUN = norm([-0.75, 0.62, 0.9]), HEAD = BONES.indexOf('head'), EYE = BONES.indexOf('eye.L'),
  PLACE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const BEARDS = { full: [1, 1, 1], short: [1, 1, 1], long: [1, 1, 1], goatee: [0, 1, 1], mustache: [0, 1, 0], strap: [1, 0, 1] };
const dark = (c, k = 1) => c.map((v) => v ** 2.2 * k);

export function drawing(gl, files, changed) {
  const make = maker(gl), strip = strands(gl), images = pictures(gl, files, changed), EYES = 'system/eyes/materials/brown_eye.png',
    TEETH = 'system/teeth/teeth_base/teeth.png';
  const prog = { skin: make(S.VS, S.SKIN), eyes: make(S.VS, S.EYE), plain: make(S.VS, S.PLAIN), lash: make(S.VS, S.LASH),
      hair: make(S.VS, S.HAIR), depth: make(S.VS, S.DEPTH), back: make(S.SCREEN, S.BACK), gear: make(S.GEAR_DEPTH, S.NOTHING) };
  const gearing = painter(gl, { common: S.COMMON, make }), room = gl.createFramebuffer(), far = gl.createTexture(),
    bonesAt = gl.createBuffer();
  gl.bindBuffer(gl.UNIFORM_BUFFER, bonesAt); gl.bufferData(gl.UNIFORM_BUFFER, 240 * 16, gl.DYNAMIC_DRAW);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, bonesAt);
  gl.bindTexture(gl.TEXTURE_2D, far); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT32F, SHADOW, SHADOW, 0, gl.DEPTH_COMPONENT,
      gl.FLOAT, null);
  for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['COMPARE_MODE', 'COMPARE_REF_TO_TEXTURE'],
        ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, room); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, far, 0);
    gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  let floor = null;
  // ---- parts ----
  const fill = (data, kind = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b);
      gl.bufferData(kind, data, use); return b; };
  const numbers = (i, size, wide = 0, at = 0) => { gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, wide, at); };
  /** Every third strip of hair is enough for its shadow. */
  function thinner(I) { const o = []; let n = -1;
      for (let i = 0; i < I.length; i += 6) { if (!i || I[i] !== I[i - 6] + 2) n++;
        if (n % 3 === 0) for (let k = 0; k < 6; k++) o.push(I[i + k]); } return new Uint32Array(o); }
  function load(p) {
    const own = p.gl = { buffers: [] }, keep = (b) => { own.buffers.push(b); return b; };
      gl.bindVertexArray(own.vao = gl.createVertexArray());
    own.P = keep(fill(p.P, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW)); numbers(0, 3); own.N = keep(fill(p.N, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW));
      numbers(1, 3); keep(fill(p.U)); numbers(2, 2); own.X = keep(fill(p.X)); numbers(3, 4); if (p.T) { keep(fill(p.T)); numbers(4, 3); }
    keep(fill(p.J)); for (const i of [5, 6]) { gl.enableVertexAttribArray(i);
        gl.vertexAttribIPointer(i, 4, gl.UNSIGNED_BYTE, 8, (i - 5) * 4); } keep(fill(p.W)); numbers(7, 4, 32, 0); numbers(8, 4, 32, 16);
    if (p.faces) { p.moved = new Float32Array((p.hi - p.lo) * 6); own.moved = keep(fill(p.P.length * 8, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW));
        numbers(9, 3, 24, 0); numbers(10, 3, 24, 12); }
    own.count = p.fine.I.length; if (p.name === 'hair') { const few = thinner(p.fine.I), all = new Uint32Array(own.count + few.length);
        all.set(p.fine.I); all.set(few, own.count); own.few = few.length; keep(fill(all, gl.ELEMENT_ARRAY_BUFFER));
      } else keep(fill(p.fine.I, gl.ELEMENT_ARRAY_BUFFER));
    gl.bindVertexArray(null);
  }
  const drop = (p) => { if (!p.gl) return; for (const b of p.gl.buffers) gl.deleteBuffer(b); gl.deleteVertexArray(p.gl.vao); p.gl = null; };
  const see = (p, few = false) => { gl.bindVertexArray(p.gl.vao);
      if (few && p.gl.few) gl.drawElements(gl.TRIANGLES, p.gl.few, gl.UNSIGNED_INT, p.gl.count * 4);
      else gl.drawElements(gl.TRIANGLES, p.gl.count, gl.UNSIGNED_INT, 0); };
  const refill = (b, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); };

  // ---- one moment ----
  const faceNow = (made, faces) => {
    if (!made.fresh && made.face && faces.every((v, i) => Math.abs(v - made.face[i]) < 0.002)) return; made.fresh = false;
      made.face = faces.slice();
    for (const p of made.parts) { if (!p.faces) continue; const m = p.moved; m.fill(0);
      for (let f = 0; f < p.faces.length; f++) { const w = faces[f]; if (w < 0.002) continue; const [at, d] = p.faces[f];
        for (let i = 0, k = 0; i < at.length; i++) { const o = (at[i] - p.lo) * 6; for (let c = 0; c < 6; c++, k++) m[o + c] += d[k] * w; }
          }
      if (p.lids) for (let i = 0; i < p.lids.length; i += 5) { // a lid slides over the eyeball, never through it
        const o = (p.lids[i] - p.lo) * 6, x = p.lids[i + 1], y = p.lids[i + 2], z = p.lids[i + 3], a = x + m[o], b = y + m[o + 1],
          c = z + m[o + 2], d = Math.hypot(a, b, c), least = p.lids[i + 4];
        if (d < least) { const k = least / d; m[o] = a * k - x; m[o + 1] = b * k - y; m[o + 2] = c * k - z; } }
      gl.bindBuffer(gl.ARRAY_BUFFER, p.gl.moved); gl.bufferSubData(gl.ARRAY_BUFFER, p.lo * 24, m); }
  };
  /** Bends the person, moves the gear, and lets the hair stay a little behind. */
  function pose(made, now, dt, wares, turn = 0) {
    made.pose = now; made.where = places(made.body, now); made.rows = matrices(made.body, now, made.rows, made.where);
      gl.bindBuffer(gl.UNIFORM_BUFFER, bonesAt); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, made.rows); faceNow(made, now.faces);
    for (const it of wares) it.surge = now.surge ?? 0; const ground = PLACE.slice(); ground[13] = made.low;
      gearing.step(wares, dt, (b) => b ? frame(made.body, now, b, made.where) : ground, made.low, made.rows, turn);
    for (const it of wares) if (it.place) it.matrix = it.place;
      else if (it.on) it.matrix = times(frame(made.body, now, it.built.bone, made.where), it.on);
    if (dt > 0) follow(made, turn, Math.min(dt, 0.05)); else { made.sway = made.hem = [0, 0, 0]; made.twirl = [0, 0, 0]; }
  }

  // ---- the picture ----
  /** What is on the face: stubble, freckles, moles and makeup. */
  function makeup(g, r, hue) {
    const four = (o) => [...rgb(o?.color ?? '#000000'), o?.amount ?? 0], b = r.beard ?? {}, put = (n, v) => gl.uniform4fv(g.u(n), v);
    put('beard', [...(BEARDS[b.style] ?? [1, 1, 1]), b.stubble ?? (b.style ? 0.8 : 0)]);
      gl.uniform3fv(g.u('beardTint'), b.color ? rgb(b.color) : hue); gl.uniform2f(g.u('freckles'), r.freckles ?? 0, r.freckleSeed ?? 0.13);
    gl.uniform3fv(g.u('moles'), [0, 1, 2, 3, 4].flatMap((i) => r.moles?.[i] ?? [0, 0, 0]));
      for (const n of ['blush', 'lids', 'liner']) put(n, four(r[n])); put('lipstick', four(r.lips));
      gl.uniform2f(g.u('lipGloss'), r.lips?.gloss ?? 0, 0);
  }
  function cloth(g, item) {
    const d = item?.dye; gl.uniform1f(g.u('fuzz'), item ? item.fuzz ?? 1 : 0);
      gl.uniform4f(g.u('cloth'), ...(item?.cloth ? rgb(item.cloth) : [1, 1, 1]), !d ? 0 : { tint: 1, plain: 2, flat: 3
        }[item.how ?? 'tint']);
    gl.uniform3fv(g.u('dye'), rgb(d ?? '#ffffff')); gl.uniform3fv(g.u('trim'), rgb(item?.trim ?? d ?? '#ffffff'));
      gl.uniform2fv(g.u('patchAt'), item?.patch ?? [0, 0]);
      gl.uniform4fv(g.u('marks'), [0, 1].flatMap((i) => item?.marks?.[i] ?? [2, 2, 2, 2]));
  }
  const texture = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t ?? null); };
  /** Which pictures a part wears. Until a new one is there, the old one stays on. */
  function dress(p, r) { const item = p.name === 'cloth' ? r.wear?.[p.index] : null,
      want = { skin: [r.skin, r.skinNormal, r.skinShine], eyes: [EYES], teeth: [TEETH],
        brows: [`system/eyebrows/${r.brows}/${r.brows}.png`], lashes: [`system/eyelashes/${r.lashes}/${r.lashes}.png`],
        cloth: [item?.texture, item?.normal, item?.shine] }[p.name] ?? [];
    p.on ??= []; want.forEach((path, i) => { const t = images.get(path); if (t || !path) p.on[i] = t; }); return item; }

  /** camera: { at, far, tall, reach }: what is in the middle, from how far, how many meters are in view, how far shadows reach. */
  function picture(made, r, wares, camera, { turn, w, h, time, back, calm = false, glass = null }) {
    const t = camera.at, up = 0.03, eye = [t[0], t[1] + camera.far * Math.sin(up), t[2] + camera.far * Math.cos(up)],
      V = times(lens(2 * Math.atan(camera.tall / 2 / camera.far), w / h, 0.2, 12), lookAt(eye, t)), c = Math.cos(turn), s = Math.sin(turn);
    const spin = new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, -s * t[2], 0, t[2] - c * t[2], 1]),
      L = calm && made.sun || times(flatLens(camera.reach, 0.2, 5), lookAt(t.map((v, i) => v + SUN[i] * 2.5), t));
    const use = (g, cam) => { gl.useProgram(g.g); gl.uniformMatrix4fv(g.u('cam'), false, cam); gl.uniformMatrix4fv(g.u('sun'), false, L);
        gl.uniformMatrix4fv(g.u('spin'), false, spin); gl.uniform3fv(g.u('eye'), eye); gl.uniform3fv(g.u('sunAt'), SUN);
        gl.uniform1f(g.u('texel'), 1 / 2048 * 0.24 / camera.reach * 1.6);
      ['tex', 'bumps', 'shines', 'shade'].forEach((n, i) => gl.uniform1i(g.u(n), i)); gl.uniform2fv(g.u('raised'), made.pose.raised);
        gl.uniform1f(g.u('isHair'), 0); gl.uniform3f(g.u('hem'), 0, 0, 0); gl.uniform3f(g.u('stretch'), 1, 1, 1);
          gl.uniform3f(g.u('shift'), 0, 0, 0); };
    const swing = (g, p) => { const loose = p.name === 'hair' && !p.still; gl.uniform1f(g.u('isHair'), loose ? 1 : 0);
        gl.uniform3fv(g.u('sway'), made.sway); gl.uniform3fv(g.u('twirl'), loose ? made.twirl : [0, 0, 0]);
        gl.uniform3fv(g.u('hem'), p.hem ? made.hem : [0, 0, 0]);
          gl.uniform3fv(g.u('stretch'), loose && made.stretch ? made.stretch.scale : [1, 1, 1]);
        gl.uniform3fv(g.u('shift'), loose && made.stretch ? made.stretch.move : [0, 0, 0]); };
    const parts = made.parts.map((p) => [p, dress(p, r)]), hue = rgb(r.hairColor),
      scene = { use: (g) => use(g, V), spin, time, x: 0, y: 0, w, h };

    // from the sun: what is in the shade. A slow computer does this only for every third picture
    made.sun = L; texture(3, null); if (!calm) { gl.bindFramebuffer(gl.FRAMEBUFFER, room); gl.viewport(0, 0, SHADOW, SHADOW);
        gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2); use(prog.depth, L);
    for (const [p] of parts) { if (/brows|teeth|eyes/.test(p.name)) continue; const hair = p.name === 'hair';
        gl.uniform1f(prog.depth.u('cutout'), hair || p.name === 'lashes' ? 0.5 : p.name === 'cloth' ? 0.4 : 0);
        gl.uniform1f(prog.depth.u('strands'), hair ? 1 : 0); swing(prog.depth, p); texture(0, hair ? strip : p.on[0]); see(p, true); }
    if (wares.length) { gl.useProgram(prog.gear.g); gl.uniformMatrix4fv(prog.gear.u('cam'), false, L);
        gearing.shadow(scene, wares, prog.gear, L); } gl.disable(gl.POLYGON_OFFSET_FILL); }

    // the room, and everything you can't see through
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(prog.back.g); gl.uniform1f(prog.back.u('wide'), w / h); gl.uniform3fv(prog.back.u('inner'), back[0]);
      gl.uniform3fv(prog.back.u('outer'), back[1]); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
      texture(3, far);
    for (const [p, item] of parts) { const g = { skin: prog.skin, eyes: prog.eyes, teeth: prog.plain, cloth: prog.plain }[p.name];
        if (!g || (!p.on[0] && p.name !== 'skin')) continue;
      use(g, V); p.on[1] ??= null; p.on[2] ??= null; p.on.forEach((t, i) => texture(i, t)); gl.uniform1f(g.u('has'), p.on[1] ? 1 : 0);
        gl.uniform1f(g.u('hasShine'), p.on[2] ? 1 : 0); const tint = p.name === 'skin' ? r.tint : item?.tint;
        gl.uniform3fv(g.u('tint'), tint ? rgb(tint).map((v) => v * 2) : p.name === 'teeth' ? [1.08, 0.98, 0.84] : [1, 1, 1]);
      if (g === prog.plain) cloth(g, item); if (p.hem) gl.uniform3fv(g.u('hem'), made.hem);
      if (g === prog.skin) { gl.uniform3fv(g.u('hairTint'), hue); gl.uniform3fv(g.u('skull'), made.skull);
          gl.uniformMatrix3fv(g.u('headed'), false, [1, 0, 0, 0, 1, 0, 0, 0, 1]); gl.uniform1fv(g.u('line'), made.line);
          gl.uniform1f(g.u('hairy'), made.parts.some((q) => q.name === 'hair' && !q.still) ? 1 : 0); makeup(g, r, hue); }
      if (g === prog.eyes) { const [a, b, c1, d] = made.pose.turns.subarray(EYE * 4); gl.uniform3fv(g.u('eyeL'), made.ball[0]);
          gl.uniform3fv(g.u('eyeR'), made.ball[1]); gl.uniform3f(g.u('gaze'), 0, 0, 1); gl.uniform3f(g.u('skyward'), 0, 1, 0);
          gl.uniform3f(g.u('lidUp'), 2 * (a * b + c1 * d), 1 - 2 * (a * a + c1 * c1), 2 * (b * c1 - a * d));
          gl.uniform3fv(g.u('iris'), dark(rgb(r.iris ?? '#5f7a52'))); }
      see(p); }
    if (wares.length) gearing.solid(scene, wares);

    // hair twice: first what covers, then the soft edges. Brows and lashes lie in between.
    const hair = parts.filter(([p]) => p.name === 'hair'),
      locks = (covers) => { if (!hair.length) return; use(prog.hair, V); texture(0, strip); gl.uniform1f(prog.hair.u('test'), covers);
        for (const [p] of hair) { const c2 = p.still ? r.beard?.color : null; gl.uniform3fv(prog.hair.u('tint'), c2 ? rgb(c2) : hue);
          swing(prog.hair, p); gl.uniform1f(prog.hair.u('isHair'), 1); if (p.still) gl.uniform3f(prog.hair.u('sway'), 0, 0, 0); see(p); } };
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); locks(1); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); use(prog.lash, V);
    for (const [p] of parts) if (/brows|lashes/.test(p.name) && p.on[0]) { texture(0, p.on[0]);
        gl.uniform1f(prog.lash.u('low'), p.name === 'lashes' ? made.eye[1] - 0.0015 : 0);
        gl.uniform3fv(prog.lash.u('tint'), p.name === 'brows' ? dark(hue, 0.8) : [0.006, 0.005, 0.005]); see(p); }
    locks(0); gl.depthMask(true); gl.disable(gl.BLEND);
    if (glass && t[1] - camera.tall * 0.6 < made.low) {
      floor ??= stand(gl, make, fill); texture(3, far); floor.draw((g) => use(g, V), w, h, [0, made.low - 0.001, t[2]], glass);
    }
    if (wares.length) gearing.clear(scene, wares); gl.bindVertexArray(null);
  }

  return {
    pose, picture, gearing, props: props(gearing), tidy: () => images.tidy(),
    /** Puts a new person on the card and takes the old one off. */
    swap(made, old) { for (const p of made.parts) load(p); for (const p of old?.parts ?? []) drop(p); made.fresh = true;
        made.face = old?.face; made.swing = old?.swing;
        if (old) for (const p of made.parts) p.on = old.parts.find((q) => q.name === p.name && q.index === p.index &&
          q.mesh === p.mesh)?.on?.slice(); },
    moved(made, parts) { for (const p of parts) { refill(p.gl.P, p.P); if (!p.off) refill(p.gl.N, p.N); } made.fresh = true; },
    /** Leaves out the triangles that are under something worn. hides(x, y, z, bone, name) says which points those are. */
    conceal(made, list) {
      for (const p of made.parts) {
        if (!p.gl || !/skin|cloth/.test(p.name)) continue;
        const I = p.fine.I, n = p.P.length / 3; let few = I;
        if (list.length) {
          const gone = new Uint8Array(n);
          for (let i = 0; i < n; i++) {
            let b = 0; for (let k = 1; k < 8; k++) if (p.W[i * 8 + k] > p.W[i * 8 + b]) b = k;
            const o = i * 3; gone[i] = list.some((f) => f(p.P[o], p.P[o + 1], p.P[o + 2], p.J[i * 8 + b], p.name)) ? 1 : 0;
          }
          few = I.filter((_, i) => { const t = i - i % 3; return !(gone[I[t]] && gone[I[t + 1]] && gone[I[t + 2]]); });
        } else if (I.length === p.gl.count) continue;
        gl.bindVertexArray(p.gl.vao); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, few, gl.STATIC_DRAW); gl.bindVertexArray(null);
        p.gl.count = few.length;
      }
    },
    /** Hair pressed down under something on the head. */
    hair(p, P, X) { refill(p.gl.P, P); refill(p.gl.X, X); },
    unload(it) { for (const p of it.parts) gl.deleteVertexArray(p.vao); },
    ready: (r) => images.wait([r.skin, EYES, TEETH, `system/eyebrows/${r.brows}/${r.brows}.png`,
          `system/eyelashes/${r.lashes}/${r.lashes}.png`, ...(r.wear ?? []).flatMap((w) => [w.texture, w.normal])]),
  };
}
