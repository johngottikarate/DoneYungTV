// Draws one person: puts the parts on the graphics card, bends them with the bones, moves the face, and lights it all.
import { layered, settle, shownOf } from './under.js';
import { BONES, places, matrices, frame } from './life.js';
import { maker, pictures, times, lookAt, lens, flatLens, norm, rgb } from './gl.js';
import * as S from './shaders.js';
import { feature, now as faceNow } from './face-draw.js';
import { painter } from './gear/gear-draw.js';
import { stand } from './stand.js';
import { props } from './props.js';
import { follow } from './follow.js';
import { imprints, layerOf, layerOn } from './imprint.js';
import { VERTEX, WORN } from './gear/gear-shaders.js';

const SHADOW = 1024, SUN = norm([-0.75, 0.62, 0.9]), HEAD = BONES.indexOf('head'),
  PLACE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const BEARDS = { full: [1, 1, 1], short: [1, 1, 1], long: [1, 1, 1], goatee: [0, 1, 1], mustache: [0, 1, 0], strap: [1, 0, 1] };
const dark = (c, k = 1) => c.map((v) => v ** 2.2 * k);

const ARM = BONES.map((n) => /^(upperarm|lowerarm|wrist|finger|metacarpal)/.test(n));
/** Cloth between the arm and the body. It always stays, or there's a hole when the arm goes up. */
function pit(p, i) {
  let arm = 0; for (let k = 0; k < 8; k++) if (ARM[p.J[i * 8 + k]]) arm += p.W[i * 8 + k];
  return arm > 0.1 && arm < 0.9;
}
export function drawing(gl, files, changed) {
  const make = maker(gl), images = pictures(gl, files, changed);
  const prog = { skin: make(S.VS, S.SKIN), plain: make(S.VS, S.PLAIN),
      hair: make(S.VS, S.HAIR), depth: make(S.VS, S.DEPTH), back: make(S.SCREEN, S.BACK), gear: make(S.GEAR_DEPTH, S.NOTHING) };
  const touch = imprints(gl, make, { person: S.VS, worn: WORN, solid: VERTEX });
  const gearing = painter(gl, { common: S.COMMON, make, touch }), room = gl.createFramebuffer(), far = gl.createTexture(),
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
  function load(p) {
    const own = p.gl = { buffers: [] }, keep = (b) => { own.buffers.push(b); return b; };
      gl.bindVertexArray(own.vao = gl.createVertexArray());
    own.P = keep(fill(p.P, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW)); numbers(0, 3); own.N = keep(fill(p.N, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW));
      numbers(1, 3); keep(fill(p.U)); numbers(2, 2); own.X = keep(fill(p.X)); numbers(3, 4); if (p.T) { keep(fill(p.T)); numbers(4, 3); }
    keep(fill(p.J)); for (const i of [5, 6]) { gl.enableVertexAttribArray(i);
        gl.vertexAttribIPointer(i, 4, gl.UNSIGNED_BYTE, 8, (i - 5) * 4); } keep(fill(p.W)); numbers(7, 4, 32, 0); numbers(8, 4, 32, 16);
    own.count = p.fine.I.length; keep(fill(p.fine.I, gl.ELEMENT_ARRAY_BUFFER));
    gl.bindVertexArray(null);
  }
  const drop = (p) => { if (!p.gl) return; for (const b of p.gl.buffers) gl.deleteBuffer(b); gl.deleteVertexArray(p.gl.vao); p.gl = null; };
  const see = (p) => { gl.bindVertexArray(p.gl.vao); gl.drawElements(gl.TRIANGLES, p.gl.count, gl.UNSIGNED_INT, 0); };
  /** Where a part goes: what lies under something else stays that much further in. */
  const under = (p, P) => (p.tucked ? P.map((v, i) => v + p.tucked[i]) : P);
  const refill = (b, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); };

  // ---- one moment ----
  /** Bends the person, moves the gear, and lets the hair stay a little behind. */
  function pose(made, now, dt, wares, turn = 0) {
    made.pose = now; made.where = places(made.body, now); made.rows = matrices(made.body, now, made.rows, made.where);
      gl.bindBuffer(gl.UNIFORM_BUFFER, bonesAt); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, made.rows);
    for (const it of wares) it.surge = now.surge ?? 0; const ground = PLACE.slice(); ground[13] = made.stand.low;
      gearing.step(wares, dt, (b) => b ? frame(made.body, now, b, made.where) : ground, made.stand.low, made.rows, turn);
    for (const it of wares) if (it.place) it.matrix = it.place;
      else if (it.on) it.matrix = times(frame(made.body, now, it.built.bone, made.where), it.on);
    if (dt > 0) follow(made, turn, Math.min(dt, 0.05)); else { made.sway = made.hem = [0, 0, 0]; made.twirl = [0, 0, 0]; }
  }

  // ---- the picture ----
  /** What is on the face: stubble, freckles, moles and makeup. */
  function makeup(g, r, hue, pose) {
    const four = (o) => [...rgb(o?.color ?? '#000000'), o?.amount ?? 0], b = r.beard ?? {}, put = (n, v) => gl.uniform4fv(g.u(n), v);
    put('beard', [...(BEARDS[b.style] ?? [1, 1, 1]), b.stubble ?? (b.style ? 0.8 : 0)]);
      gl.uniform3fv(g.u('beardTint'), b.color ? rgb(b.color) : hue); gl.uniform2f(g.u('freckles'), r.freckles ?? 0, r.freckleSeed ?? 0.13);
    gl.uniform3fv(g.u('moles'), [0, 1, 2, 3, 4].flatMap((i) => r.moles?.[i] ?? [0, 0, 0]));
      for (const n of ['blush', 'lids', 'liner']) put(n, four(r[n])); put('lipstick', four(r.lips));
      gl.uniform2f(g.u('lipGloss'), r.lips?.gloss ?? 0, 0); gl.uniform3fv(g.u('iris'), dark(rgb(r.iris ?? '#5f7a52')));
    for (const [n, v] of Object.entries({ ...feature(r.drawn), ...faceNow(pose) })) gl[`uniform${v.length}fv`](g.u(n), v);
  }
  function cloth(g, item) {
    const d = item?.dye, suit = item?.how === 'suit'; gl.uniform1f(g.u('fuzz'), item ? item.fuzz ?? 1 : 0);
      gl.uniform4f(g.u('cloth'), ...(item?.cloth ? rgb(item.cloth) : [1, 1, 1]), suit ? 4 : !d ? 0 : { tint: 1, plain: 2, flat: 3
        }[item.how ?? 'tint']);
    if (suit) {
      gl.uniform3fv(g.u('shirt'), rgb(item.shirt || '#ffffff')); gl.uniform3fv(g.u('tie'), rgb(item.tie || '#ffffff'));
      gl.uniform3fv(g.u('picked'), [d, item.shirt, item.tie].map((one) => (one ? 1 : 0)));
    }
    gl.uniform3fv(g.u('dye'), rgb(d ?? '#ffffff')); gl.uniform3fv(g.u('trim'), rgb(item?.trim ?? d ?? '#ffffff'));
      gl.uniform2fv(g.u('patchAt'), item?.patch ?? [0, 0]);
      gl.uniform4fv(g.u('marks'), [0, 1].flatMap((i) => item?.marks?.[i] ?? [2, 2, 2, 2]));
  }
  const texture = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t ?? null); };
  /** Which pictures a part wears. Until a new one is there, the old one stays on. */
  function dress(p, r) { const item = p.name === 'cloth' ? r.wear?.[p.index] : null,
      want = { skin: [r.skin], head: [r.skin], cloth: [item?.texture, item?.normal, item?.shine] }[p.name] ?? [];
    p.on ??= []; want.forEach((path, i) => { const t = images.get(path); if (t || !path) p.on[i] = t; }); return item; }

  /** camera: { at, far, tall, reach }: what is in the middle, from how far, how many meters are in view, how far shadows reach. */
  function picture(made, r, wares, camera, { turn, w, h, time, back, calm = false, glass = null, marks = true }) {
    const t = camera.at, up = 0.03, eye = [t[0], t[1] + camera.far * Math.sin(up), t[2] + camera.far * Math.cos(up)],
      V = times(lens(2 * Math.atan(camera.tall / 2 / camera.far), w / h, 0.2, 12), lookAt(eye, t)), c = Math.cos(turn), s = Math.sin(turn);
    const spin = new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, -s * t[2], 0, t[2] - c * t[2], 1]),
      L = calm && made.sun || times(flatLens(camera.reach, 0.2, 5), lookAt(t.map((v, i) => v + SUN[i] * 2.5), t));
    const use = (g, cam) => { gl.useProgram(g.g); gl.uniformMatrix4fv(g.u('cam'), false, cam); gl.uniformMatrix4fv(g.u('sun'), false, L);
        gl.uniformMatrix4fv(g.u('spin'), false, spin); gl.uniform3fv(g.u('eye'), eye); gl.uniform3fv(g.u('sunAt'), SUN);
        gl.uniform1f(g.u('texel'), 1 / 2048 * 0.24 / camera.reach * 1.6);
      ['tex', 'bumps', 'shines', 'shade'].forEach((n, i) => gl.uniform1i(g.u(n), i)); gl.uniform2fv(g.u('raised'), made.pose.raised);
        gl.uniform1f(g.u('isHair'), 0); gl.uniform3f(g.u('hem'), 0, 0, 0); gl.uniform3f(g.u('stretch'), 1, 1, 1);
          gl.uniform3f(g.u('shift'), 0, 0, 0); touch.use(g, w, h); };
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
    for (const [p] of parts) { const hair = p.name === 'hair';
        gl.uniform1f(prog.depth.u('cutout'), p.name === 'cloth' ? 0.4 : 0);
        swing(prog.depth, p); texture(0, hair ? null : p.on[0]); see(p); }
    if (wares.length) { gl.useProgram(prog.gear.g); gl.uniformMatrix4fv(prog.gear.u('cam'), false, L);
        gearing.shadow(scene, wares, prog.gear, L); } gl.disable(gl.POLYGON_OFFSET_FILL); }

    // who lies on whom, for the marks that clothes leave (imprint.js)
    if (!marks) touch.rest(); else touch.look(w, h, camera.far, () => {
      const g = touch.g.person;
      for (const [p, item] of parts) {
        if (p.name === 'cloth' && !p.on[0]) continue;
        use(g, V); swing(g, p); touch.say(g, layerOn(p.name, item), 1);
        gl.uniform1f(g.u('cutout'), { cloth: 0.4, hair: -1 }[p.name] ?? 0);
        texture(0, p.name === 'cloth' ? p.on[0] : null); see(p);
      }
      if (wares.length) gearing.mark(scene, wares);
    });

    // the room, and everything you can't see through
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(prog.back.g); gl.uniform1f(prog.back.u('wide'), w / h); gl.uniform3fv(prog.back.u('inner'), back[0]);
      gl.uniform3fv(prog.back.u('outer'), back[1]); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
      texture(3, far);
    for (const [p, item] of parts) { const g = { skin: prog.skin, head: prog.skin, cloth: prog.plain }[p.name];
        if (!g || (!p.on[0] && g !== prog.skin)) continue;
      use(g, V); p.on[1] ??= null; p.on[2] ??= null; p.on.forEach((t, i) => texture(i, t)); gl.uniform1f(g.u('has'), p.on[1] ? 1 : 0);
        gl.uniform1f(g.u('hasShine'), p.on[2] ? 1 : 0); const tint = g === prog.skin ? r.tint : item?.tint;
        gl.uniform3fv(g.u('tint'), tint ? rgb(tint).map((v) => v * 2) : [1, 1, 1]);
      if (g === prog.plain) cloth(g, item); if (p.hem) gl.uniform3fv(g.u('hem'), made.hem);
      if (g === prog.skin) { gl.uniform1f(g.u('isHead'), p.name === 'head' ? 1 : 0); gl.uniform3fv(g.u('hairTint'), hue);
        gl.uniform3fv(g.u('skull'), made.skull);
          gl.uniform1fv(g.u('line'), made.line);
          gl.uniform2fv(g.u('hairy'), made.hairy); makeup(g, r, hue, made.pose); }
      touch.say(g, layerOn(p.name, item), g === prog.skin ? 0.7 : 1); see(p); }
    if (wares.length) gearing.solid(scene, wares);

    const hair = parts.filter(([p]) => p.name === 'hair'),
      locks = () => { if (!hair.length) return; use(prog.hair, V); gl.uniform3fv(prog.hair.u('beard'), BEARDS[r.beard?.style] ?? [0, 0, 0]);
        for (const [p] of hair) { const c2 = p.still ? r.beard?.color : null; gl.uniform3fv(prog.hair.u('tint'), c2 ? rgb(c2) : hue);
          swing(prog.hair, p); gl.uniform1f(prog.hair.u('still'), p.still ? 1 : 0); see(p); } };
    locks();
    if (glass && t[1] - camera.tall * 0.6 < made.stand.low) {
      floor ??= stand(gl, make, fill); texture(3, far); floor.draw((g) => use(g, V), w, h, [0, made.stand.low - 0.001, t[2]], glass);
    }
    if (wares.length) gearing.clear(scene, wares); gl.bindVertexArray(null);
  }

  return {
    pose, picture, peek: touch.peek, gearing, props: props(gearing), tidy: () => images.tidy(),
    /** Puts a new person on the card and takes the old one off. */
    swap(made, old) { for (const p of made.parts) load(p); for (const p of old?.parts ?? []) drop(p); made.swing = old?.swing;
        if (old) for (const p of made.parts) p.on = old.parts.find((q) => q.name === p.name && q.index === p.index &&
          q.mesh === p.mesh)?.on?.slice(); },
    moved(made, parts) { for (const p of parts) { refill(p.gl.P, under(p, p.P)); if (!p.off) refill(p.gl.N, p.N); } },
    /** The clothes under gear go along in the same way as the gear, so they don't come through it. */
    underGear(made, of) {
      for (const p of made.parts) if (p.name === 'cloth') refill(p.gl.P, under(p, of(p.first.P)));
    },
    /** Gear on a body that isn't the one it was made for (grow.js). */
    grow(it, { parts, net, fit }) {
      it.parts.forEach((p) => { if (parts) refill(p.at, under(p, parts[it.built.parts.findIndex((q) => q.P === p.P)])); });
      if (net) it.drape?.fit(net);
      it.fit = fit;
    },
    /** Leaves out the triangles that are under something worn. hides(x, y, z, bone, name, piece) says which points those are,
     *  and `piece` is 'top', 'legs' or 'shoes' for the clothes: that's how wearOf() in avatar-wardrobe.js puts them. With `bare`
     *  everything is there again, except for the clothes that a suit takes the place of. */
    conceal(made, wares, bare = false) {
      const list = wares.filter(({ built }) => built.hides && (!bare || built.slot === 'suit')).map(({ built }) => built.hides);
      const few = (q, I) => { gl.bindVertexArray(q.vao); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
        gl.bindVertexArray(null); q.count = I.length; };
      for (const { built, parts } of wares) {
        if (built.slot !== 'suit') continue;
        shownOf(parts, wares, bare).forEach((I, i) => {
          const p = parts[i]; if (I.length !== p.count) few(p, I); p.shown = I;
        });
      }
      const last = Math.max(...made.parts.map((p) => (p.name === 'cloth' ? p.index : 0)));
      for (const p of made.parts) {
        if (!p.gl || !/skin|cloth/.test(p.name)) continue;
        const { P } = p.first ?? p, I = p.fine.I, n = P.length / 3; let left = I;
        const piece = p.name !== 'cloth' ? null : p.index === last ? 'shoes' : p.index === last - 1 ? 'legs' : 'top';
        if (list.length) {
          const gone = new Uint8Array(n);
          for (let i = 0; i < n; i++) {
            let b = 0; for (let k = 1; k < 8; k++) if (p.W[i * 8 + k] > p.W[i * 8 + b]) b = k;
            const o = i * 3, suit = p.name === 'cloth' && wares.some(({ built }) => built.slot === 'suit' &&
              built.hides(P[o], P[o + 1], P[o + 2], p.J[i * 8 + b], p.name, piece)); // it takes the place of all of it
            if (p.name === 'cloth' && !suit && pit(p, i)) continue;
            gone[i] = suit || list.some((f) => f(P[o], P[o + 1], P[o + 2], p.J[i * 8 + b], p.name, piece)) ? 1 : 0;
          }
          left = I.filter((_, i) => { const t = i - i % 3; return !(gone[I[t]] && gone[I[t + 1]] && gone[I[t + 2]]); });
        }
        p.left = left; // and only what's left has to go under something
        if (list.length || I.length !== p.gl.count) few(p.gl, left);
      }
    },
    /** Keeps every layer under the ones on top of it (under.js): trousers under a shirt, and both under a jacket. */
    tuck(made, wares) {
      const own = made.parts.filter((p) => p.gl && /^(skin|cloth)$/.test(p.name)).map((p) => ({
        name: p.name, layer: layerOn(p.name, made.of?.wear?.[p.index]),
        parts: [{ p, ...(p.first ?? { P: p.P, N: p.N }), I: p.left ?? p.fine.I, felt: true }],
      }));
      const gear = wares.map(({ built, parts }) => layered(built, layerOf(built), parts)).filter(Boolean);
      for (const { p, P, to } of settle([...own, ...gear]).flatMap((one) => one.parts)) {
        if (to || p.tucked) refill(p.gl?.P ?? p.at, to ?? P);
        p.tucked = to && to.map((v, i) => v - P[i]);
      }
    },
    /** Hair pressed down under something on the head. */
    hair(p, P, X) { refill(p.gl.P, P); refill(p.gl.X, X); },
    unload(it) { for (const p of it.parts) gl.deleteVertexArray(p.vao); },
    ready: (r) => images.wait([r.skin, ...(r.wear ?? []).flatMap((w) => [w.texture, w.normal])]),
  };
}
