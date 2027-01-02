// Draws gear and effects: metal, paint, leather, glass, light, and the liquid that grows and drips. WebGL2, our own code.
//   const paint = painter(gl, { common, make })     common: the shared start of the person's shaders, make(vertex, fragment)
//   const item = paint.load(built)                  once per piece. item.surge (0..1) may change every frame
//   paint.step(items, seconds, frame, low)          moves the drops. frame(bone) gives where a bone is, as 16 numbers
//   paint.shadow / solid / clear(scene, items)      in that order: into the shadow map, with the person, and after the hair
import { clamp, soft } from './gear-kit.js';
import { colorsOf } from './gear-list.js';
import { AIR, AIRY, CLEAR, DROP, NOTHING, PAINT, VERTEX, WORN } from './gear-shaders.js';
import { Drips } from './gear-drips.js';
import { Drape, MOST } from './gear-drape.js';
import { layerOf } from '../imprint.js';

const AIRS = { bubbles: 0, aurora: 1, ring: 2, flame: 3, sparks: 4, mist: 5, embers: 6 };
const KIND = { fill: 8, fish: 1, bat: 6, metal: 0, paint: 1, leather: 2, light: 4, screen: 5, matte: 6, liquid: 8, glass: 3, wave: 9,
    cloth: 10, suit: 11
  }, SHOW = ['bars', 'aurora', 'static', 'smile'];
const WEAVE = { wool: 0, velvet: 1, leather: 2, satin: 3, lace: 4 }, PATTERN = { plain: 0, damask: 1, stripes: 2
  }, STILL = new Float32Array(MOST * 4);
const layer = (it) => it.built.slot === 'legs' ? 0 : it.built.id === 'coat' ? 1 : 2;
const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const times = (a, b) => { const o = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + i] * b[j * 4 + k];
      o[j * 4 + i] = s; } return o; };
/** Light can't be dark: a dark color keeps its hue and gets bright enough to shine. */
const lively = (c) => { const top = Math.max(...c, 1e-4), k = Math.max(1, 0.55 / top); return c.map((v) => v * k); };
/** From a piece to its bone: turned around x, then y, then z, and moved. */
function hang({ at = [0, 0, 0], turn = [0, 0, 0] }) {
    const [a, b, c] = turn.map((d) => d * Math.PI / 180),
    [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
    return new Float32Array([cc * cb, sc * cb, -sb, 0, cc * sb * sa - sc * ca, sc * sb * sa + cc * ca, cb * sa, 0, cc * sb * ca + sc * sa,
        sc * sb * ca - cc * sa, cb * ca, 0, ...at, 1]); }
function painter(gl, { common, make, touch }) {
  const paint = make(VERTEX, common + PAINT), worn = make(WORN, common + PAINT), under = make(WORN, NOTHING),
    clear = make(VERTEX, common + CLEAR), drop = make(DROP, common + CLEAR),
    airy = make(AIR, AIRY), fills = (d, t = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(t, b);
      gl.bufferData(t, d, gl.STATIC_DRAW); return b; }, behind = gl.createTexture(); let seen = '';
  const one = (() => { const P = [], I = [], n = 14, m = 13;
        for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) P.push(Math.cos(i / n * 6.28319), j / (m - 1), Math.sin(i / n * 6.28319));
        for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n;
          I.push(a, b, a + n, b, b + n, a + n); } const vao = gl.createVertexArray(); gl.bindVertexArray(vao); fills(new Float32Array(P));
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); const live = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, live); for (const i of [1, 2]) { gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }
        fills(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return { vao, live, count: I.length }; })();
  const wildOf = (it) => clamp((it.built.choices.wild ?? 0) + (it.surge ?? 0));
  function start(g, scene, it, spin) { gl.uniformMatrix4fv(g.u('spin'), false, spin); gl.uniform1f(g.u('wild'), wildOf(it));
      gl.uniform1f(g.u('fall'), it.fall ?? 1); gl.uniform1f(g.u('power'), it.built.choices.power ?? 0.5);
      gl.uniform3fv(g.u('glow'), linear(it.color('glow'))); const c = it.built.channel;
      gl.uniform1f(g.u('crystal'), c ? soft(0.25, 0.5, wildOf(it)) * (1 - soft(0.55, 0.9, wildOf(it))) : 0);
      gl.uniform2f(g.u('steel'), c?.low ?? 0, c?.long ?? 1); }
  function stuff(g, it, mat) { gl.uniform1i(g.u('kind'), KIND[mat.kind]); touch.say(g, layerOf(it.built), 1.2);
      gl.uniform1i(g.u('mode'), mat.kind === 'liquid' ? 1 : mat.kind === 'wave' ? 2 : mat.kind === 'fish' ? 3 : mat.kind === 'bat' ? 4 : 0);
      gl.uniform3fv(g.u('tone'), linear(it.color(mat.paint))); gl.uniform1f(g.u('rough'), mat.rough ?? 0.3);
      gl.uniform1i(g.u('show'), Math.max(0, SHOW.indexOf(mat.show))); gl.uniform1f(g.u('halo'), 0); gl.uniform1f(g.u('fade'), 1);
    if (mat.kind === 'suit') { gl.uniform3fv(g.u('second'), linear(it.color('second')));
        gl.uniform3fv(g.u('lining'), linear(it.color('glow'))); }
    if (mat.kind === 'cloth') { gl.uniform3fv(g.u('second'), linear(it.color('second')));
        gl.uniform3fv(g.u('lining'), linear(it.color('glow')));
        gl.uniform4f(g.u('weave'), WEAVE[mat.fabric] ?? 0, PATTERN[mat.pattern] ?? 0, it.built.choices.trim === 'none' ? 0 : 1,
            mat.calm ? 1 : 0); }
    gl.uniform4f(g.u('look'), ...(mat.kind === 'suit' ? [mat.sign, mat.badge, mat.cloth,
      mat.trim] : mat.kind === 'metal' ? [mat.brushed ?? 0, mat.aged ?? 0, mat.lit ?? 0, 0] : mat.kind === 'leather' ?
          [mat.wrap ?? 0, 0, 0, 0] : mat.kind === 'fill' ? [0, 1, 0, 0] : mat.kind === 'glass' ?
          [mat.dense ?? 0.3, mat.bend ?? 0.03, mat.bubbles ?? 0, mat.dark ?? 0] : [mat.core ?? mat.wood ?? 0, 0, 0, 0])); }
  const see = (p) => { gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0);
    }, isClear = (p) => p.mat.kind === 'glass' || p.mat.kind === 'wave', isAir = (p) => p.mat.kind in AIRS;
  const each = (scene, items, g, f) => { scene.use(g); gl.uniform1f(g.u('time'), scene.time);
      for (const it of items) { if (!!it.built.worn !== (g === worn)) continue; const spin = times(scene.spin, it.matrix);
          start(g, scene, it, spin); if (it.built.worn) { hung(g, it); gl.uniform1f(g.u('ahead'), it.built.ahead ?? 0.035); }
        for (const p of it.parts) { if (isAir(p)) continue;
          if (p.sway) gl.uniformMatrix4fv(g.u('spin'), false, times(spin, beat(p.sway, scene.time))); f(p, it); } } };
  const hung = (g, it) => { gl.uniform4fv(g.u('off'), it.drape?.off ?? STILL); gl.uniform4fv(g.u('turn'), it.drape?.turn ?? STILL); };
  /** A wing that opens and closes slowly, around its own root. */
  const beat = ({ at, side, deg, hz, late }, time) => {
      const a = side * deg * Math.PI / 180 * (Math.sin((time * hz - late) * 6.283) + 0.25 * Math.sin((time * hz - late) * 12.566)),
      c = Math.cos(a), s = Math.sin(a), [x, , z] = at;
      return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x - c * x - s * z, 0, z + s * x - c * z, 1]); };
  /** A thin edge around every piece of cloth, so you see where one ends and the next begins. */
  const edges = (scene, items) => { if (!items.some((it) => it.built.worn)) return; gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT);
      each(scene, items, worn, (p, it) => { if (p.mat.kind !== 'cloth' || p.mat.fabric === 'lace' || p.mat.bare) return; stuff(worn, it,
          p.mat);
          gl.uniform3f(worn.u('line'), 0.0024, 2 / scene.w, 2 / scene.h); gl.uniform1f(worn.u('edge'), 1); see(p); });
      gl.useProgram(worn.g); gl.uniform3f(worn.u('line'), 0, 0, 0); gl.uniform1f(worn.u('edge'), 0); gl.cullFace(gl.BACK);
      gl.disable(gl.CULL_FACE); };
  const lights = (scene, items, which) => { for (const it of items) for (const p of it.parts) { if (!which.includes(p.mat.kind)) continue;
        scene.use(airy); const g = airy; gl.uniform1i(g.u('kind'), AIRS[p.mat.kind]);
        gl.uniform1i(g.u('style'), p.mat.style === 'ripple' ? 1 : 0); gl.uniform1f(g.u('time'), scene.time);
        gl.uniform1f(g.u('size'), 1 + (it.surge ?? 0)); gl.uniform1f(g.u('power'), it.built.choices.power * (1 + (it.surge ?? 0)));
        gl.uniformMatrix4fv(g.u('spin'), false, times(scene.spin, it.matrix));
        for (const [n, k] of [['one', 'main'], ['two', 'second'], ['glow', 'glow']]) gl.uniform3fv(g.u(n), lively(linear(it.color(k))));
        see(p); } };
  return {
    load(built, theme) { const it = { built, color: colorsOf(built, theme), surge: 0, matrix: hang({}),
          drips: built.drips && new Drips(built.drips), drape: built.net && new Drape(built.net) };
        it.parts = built.parts.map((q) => { let at = null; const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
            if (built.worn) { [['P', 3, 0], ['N', 3, 1], ['U', 2, 2], ['X', 4, 3], ['J', 4, 4], ['W', 4, 5], ['D', 8, 6],
                  ['E', 8, 8]].forEach(([k, n, i]) => { const own = fills(q[k]); if (k === 'P') at = own;
                for (let a = 0; a < n; a += 4) { const j = i + a / 4; gl.enableVertexAttribArray(j);
                    if (k === 'J' || k === 'D') gl.vertexAttribIPointer(j, 4, gl.UNSIGNED_BYTE, n, a);
                    else gl.vertexAttribPointer(j, Math.min(n, 4), gl.FLOAT, false, n * 4, a * 4); } });
            } else [['P', 3], ['N', 3], ['U', 2], ['X', 4], ['T', 3],
              ['Q', 3]].forEach(([k, n], i) => { if (!q[k]) return; const own = fills(q[k]); if (k === 'P') at = own;
                gl.enableVertexAttribArray(i);
                gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); }); fills(q.I, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
            return { ...q, vao, at, count: q.I.length }; }); it.parts.sort((a, b) => (b.mat.kind === 'wave') - (a.mat.kind === 'wave'));
        return it; },
    /** rows: 12 numbers for every bone, for what is worn. */
    // the skirt first, then the coat, then the cape: each lies over the one before
    step(items, dt, frame, low, rows = null, turn = 0) { let under = null;
        if (rows) for (const it of items.filter((q) => q.drape).sort((a, b) => layer(a) - layer(b))) {
          it.drape.step(dt, rows, low, under, turn);
            under = it.drape; }
        for (const it of items) { if (it.built.worn) { continue; } const at = frame(it.built.bone);
          it.matrix = times(it.fit ? times(at, it.fit) : at, hang(it.built));
          it.fall = it.matrix[5] > 0.15 ? -1 : 1; if (it.drips) it.drips.step(Math.min(dt, 0.05), it.matrix, low, wildOf(it)); } },
    /** Into the shadow map. `depth` is the person's own shader for that. */
    shadow(scene, items, depth, sun = null) { const l = items.filter((it) => it.built.worn);
        if (l.length && sun) { gl.useProgram(under.g); gl.uniformMatrix4fv(under.u('cam'), false, sun);
          gl.uniformMatrix4fv(under.u('spin'), false, scene.spin);
          for (const it of l) { hung(under, it); for (const p of it.parts) see(p); } gl.useProgram(depth.g); }
        for (const it of items) { if (it.built.worn) continue; gl.uniformMatrix4fv(depth.u('spin'), false, times(scene.spin, it.matrix));
          for (const p of it.parts) if (!isClear(p) && !isAir(p) && p.mat.kind !== 'light' && p.mat.kind !== 'liquid' &&
            p.mat.kind !== 'fish' && p.mat.kind !== 'bat' && !p.sway) see(p); } },
    /** Who lies on whom, for the marks that clothes leave (imprint.js). Not what you hold in your hand. */
    mark(scene, items) {
      for (const it of items) {
        if (it.built.slot === 'hand' || it.built.slot === 'effect') continue;
        const g = it.built.worn ? touch.g.worn : touch.g.solid;
        scene.use(g); gl.uniformMatrix4fv(g.u('spin'), false, times(scene.spin, it.matrix));
        gl.uniform1i(g.u('mode'), 0); gl.uniform1f(g.u('cutout'), 0); touch.say(g, layerOf(it.built), 2);
        if (it.built.worn) { hung(g, it); gl.uniform1f(g.u('ahead'), it.built.ahead ?? 0.035); }
        for (const p of it.parts) if (!isClear(p) && !isAir(p) && !p.sway && !['light', 'liquid', 'fish',
            'bat'].includes(p.mat.kind)) see(p);
      }
    },
    solid(scene, items) { gl.disable(gl.CULL_FACE);
        for (const g of [paint, worn]) if (items.some((it) => !!it.built.worn === (g === worn))) each(scene, items, g,
            (p, it) => { if (isClear(p)) return; stuff(g, it, p.mat); const lace = p.mat.fabric === 'lace';
              if (lace) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } see(p);
            if (lace) gl.disable(gl.BLEND); });
        edges(scene, items); },
    clear(scene, items) { const { x, y, w, h } = scene,
        all = items.filter((it) => it.parts.some((p) => isClear(p) || p.mat.kind === 'light' || isAir(p)) || it.drips);
        if (!all.length) return;
      gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE); lights(scene, all, ['aurora', 'ring']);
        each(scene, all, paint, (p, it) => { if (p.mat.kind !== 'light' || it.built.choices.power <= 0) return; stuff(paint, it, p.mat);
            const size = (p.mat.halo ?? 1.6) * (0.3 + it.built.choices.power);
            for (const [k, f] of [[0.0022, 0.9], [0.0052, 0.45], [0.0105, 0.22]]) { gl.uniform1f(paint.u('halo'), k * size);
              gl.uniform1f(paint.u('fade'), f); see(p); } });
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        each(scene, all, clear, (p, it) => { if (p.mat.kind !== 'glass') return; stuff(clear, it, p.mat); gl.uniform1i(clear.u('pass'), 0);
            see(p); }); gl.cullFace(gl.BACK);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, behind);
        if (seen !== `${w},${h}`) { seen = `${w},${h}`; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, w, h, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
              [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, x, y, w, h);
      gl.disable(gl.BLEND); gl.depthMask(true);
        each(scene, all, clear, (p, it) => { if (!isClear(p) || (p.mat.kind === 'wave' && wildOf(it) < 0.01)) return;
            if (p.mat.kind === 'wave' || p.mat.sheet) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE); stuff(clear, it, p.mat);
            gl.uniform1i(clear.u('pass'), 1); gl.uniform1i(clear.u('behind'), 4); gl.uniform4f(clear.u('cell'), x, y, w, h); see(p); });
      gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND);
        for (const it of all) { const rows = it.drips?.rows(); if (!rows?.length) continue; scene.use(drop);
          gl.uniform1f(drop.u('time'), scene.time); start(drop, scene, it, scene.spin); stuff(drop, it, { kind: 'wave', paint: 'glow' });
          gl.uniform1i(drop.u('behind'), 4); gl.uniform4f(drop.u('cell'), x, y, w, h); gl.bindVertexArray(one.vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, one.live); gl.bufferData(gl.ARRAY_BUFFER, rows, gl.DYNAMIC_DRAW);
          gl.drawElementsInstanced(gl.TRIANGLES, one.count, gl.UNSIGNED_SHORT, 0, rows.length / 8); }
      gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
        lights(scene, all, ['bubbles', 'mist', 'embers', 'flame', 'sparks']); gl.depthMask(true); gl.disable(gl.BLEND);
        gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null); },
  };
}

export { hang, painter, times };
