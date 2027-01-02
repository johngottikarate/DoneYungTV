// A living person on a canvas, made and drawn in the browser.
//
//   const me = avatar(canvas, { files: '/avatar/files/', small: false });
//   await me.show(person)        everything about them. Call it for every step of a slider: the shape follows at
//                                once, and hair, beard and light are made again when the slider rests. Done when they stand there.
//   await me.ready               the first picture is on the canvas
//   me.emote('wave')             true if they can. emotes() lists them, and there are 'dizzy' and 'poke'. emote(null) stops.
//   me.stage({ from: '#2f5240', to: '#0a1412' })   the colors behind them. With stand: 'glass' they stand on a drop of glass
//   me.gear(['nocturne'])        or [{ id: 'nocturne', choices: { glow: '#8a1cff' } }]
//   me.face({ smile: 0.6 })      a face that stays on
// me.look(x, y)                where the mouse is: -1 to 1 from the middle to the edge of the canvas, y down. look(null) lets them look
// around.
//   me.turn(angle)               in turns of a circle as radians
//   me.view('face')              or 'bust' or 'full'
//   await me.picture(512)        a square picture as a Blob
//   me.stop()                    takes everything down
import { join, shapes, outfits } from './crew.js';
import { quick, meshKey, hairKey, shapeKey } from './build.js';
import { EMOTES, FACES, SHAPES, BONES, Life } from './life.js';
import { drawing } from './draw.js';
import { rgb } from './gl.js';
import { wear, flatten } from './wares.js';
import { growth, grown } from './grow.js';

const SLOW = 14, REST = 160, LEVELS = [1, 0.8, 0.64, 0.5]; // ms for a picture, ms a slider rests, how fine we draw
const VIEWS = { face: { far: 1.5, tall: 0.36, reach: 0.24 }, bust: { far: 1.9, tall: 0.62, reach: 0.42 }, full: { far: 4.6, reach: 1.15 } };
const STUDIO = [[0.185, 0.322, 0.246], [0.038, 0.077, 0.069]];
const mix = (a, b, t) => a + (b - a) * t, HEAD = BONES.indexOf('head'), WRISTS = ['wrist.L', 'wrist.R'].map((b) => BONES.indexOf(b));

const SHUT = ['left', 'right'].map((s) => SHAPES.indexOf(`eye-${s}-closure`));
export const emotes = () => Object.entries(EMOTES).filter(([, e]) => !e.hidden).map(([id, e]) => ({
        id, name: e.name, long: e.long, needs: e.needs ?? null }));
export const faces = () => ['smile', 'laugh', 'wink', 'surprised', 'angry', 'unsure'].filter((f) => f in FACES);

export function avatar(canvas, { files = new URL('./files/', import.meta.url).href, small = false } = {}) {
  files = new URL(files, document.baseURI).href;
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: small ? 'low-power' : 'default' });
  if (!gl) throw new Error('This needs WebGL 2.');
  let paint = drawing(gl, files, () => { stale = true; }), stale = true, gone = false, lost = false;
  let person = null, made = null, life = null, kit = null, wares = [], wanted = [], now = 0, clock = 0, seen = true,
    level = small ? 1 : 0;
  let angle = 0, goal = 0, view = 'full', camera = null, mood = {}, mouse = null;
  let stage = STUDIO, glass = null, tint = null, appear; const ready = new Promise((ok) => { appear = ok; });

  // ---- making ----
  let asked = 0, due = null, doneKey = '', waiting = [];
  const keyOf = (r) => shapeKey(r) + meshKey(r) + hairKey(r);
  const settle = (error) => { const l = waiting; waiting = []; for (const w of l) error ? w.no(error) : w.ok(); };
  const ask = () => { due = null; crew.ask({
          id: ++asked, files, person, rays: small ? 12 : 24, soon: !made || meshKey(person) !== made.key }); };
  const crew = join(async (data) => {
    if (data.id === 0) return settle(new Error(data.error));
    if (gone || data.id !== asked || due) return; // somebody moved on
    if (data.error) return settle(new Error(data.error));
    const r = data.person; await paint.ready(r); if (gone || data.id !== asked || due) return;
    paint.swap(data.made, made); made = data.made; made.of = r; doneKey = keyOf(r); stale = true;
    if (life) life.body = made.body; else { life = new Life(made.body, { seed: Math.random() }); life.face(mood); }
    arm(true); if (data.last) settle();
  });
  /** The shape follows a slider: the body at once, and what they wear goes along (grow.js) until it's made again. */
  function move() {
    if (!made || meshKey(person) !== made.key) return;
    paint.moved(made, quick(kit, person, made)); life.body = made.body; along(); stale = true;
  }
  function along() {
    if (!made.grown) return; const { skin, body } = made.grown; made.field ??= growth(skin); made.field.to(made.skin);
    if (wares.some(({ built }) => built.worn)) paint.underGear(made, made.field.of);
    for (const it of wares) paint.grow(it, grown(it.built, made.field, body, made.body, made.stretch));
  }
  const full = async (r) => r.look ? { ...r, wear: (await outfits(files))[r.look]?.wear ?? [] } : r;
  let turnOf = 0;
  async function show(given) {
    const mine = ++turnOf, r = structuredClone(await full(given)); if (gone || mine !== turnOf) return;
    // only colors
    const was = person; person = r; stale = true; if (was && made && keyOf(r) === doneKey && !due) return paint.ready(r).then(() => {});
    const done = new Promise((ok, no) => waiting.push({ ok, no }));
    if (made && was && meshKey(r) === made.key) { // same meshes: move what is there
      const worn = made.parts.filter((p) => p.name === 'cloth').map((p) => p.mesh);
      if (kit?.missing && worn.some((name) => !kit.things[name])) kit.wear(...new Set(worn)); // other clothes than last time
      else if (kit?.missing) { if (shapeKey(r) !== shapeKey(was)) move();
        } else kit ??= shapes(files).then(async (k) => {
            await k.wear(...new Set(made.parts.filter((p) => p.name === 'cloth').map((p) => p.mesh))); kit = k;
            if (!gone && doneKey !== keyOf(person)) move(); }); // the steps it missed
      clearTimeout(due); asked++; due = setTimeout(ask, hairKey(r) === hairKey(was) ? REST : 0);
    } else { clearTimeout(due); ask(); }
    return done;
  }

  // ---- gear ----
  function arm(fresh = false) {
    // on a body that moved since, it's made for how that was, and goes along like the rest
    if (!made) return; const body = made.grown?.body ?? made.body, now = wear(wares, wanted, body, paint); wares = now.list; stale = true;
    life.hold(now.held ? 'R' : null, now.long);
    life.wide(Math.max(0, ...wares.map((it) => it.built.room ?? 0))); const hair = made.parts.find((p) => p.name === 'hair' && !p.still);
    if (fresh || now.changed) paint.conceal(made, wares);
    if (fresh || now.changed) paint.tuck(made, wares);
    if (hair && (fresh || now.changed)) paint.hair(hair, ...flatten(hair, wares, body));
    along();
  }

  // ---- looking ----
  const room = { top: 0, side: 0, low: 0 }; let hat = 0;
  /**
   * How much space raised arms and what they hold need. Steps back quickly, and comes closer again slowly, or not at all while an emote
   * goes on: a camera that goes in and out with every beat makes you dizzy.
   */
  function spread(dt) {
    const { eye, big, low: floor } = made.stand; let top = eye[1] + (made.crown + 0.008) * big, side = 0, low = 0;
      const c = Math.cos(angle), s = Math.sin(angle);
    const see = (p, more) => {
      top = Math.max(top, p[1] + more); side = Math.max(side, Math.abs(p[0] * c + p[2] * s) + more);
      low = Math.max(low, floor - p[1] + Math.max(p[2] * c - p[0] * s, 0) * 0.22 - 0.06); // what stands nearer is lower in the picture
    };
    if (made.where) for (const w of WRISTS) see(made.where.P[w], 0.17);
    hat = eye[1] + (made.crown + 0.008) * big; for (const it of wares) if (it.matrix) for (const a of it.corners) {
      const M = it.matrix, p = [0, 1, 2].map((k) => M[k] * a[0] + M[k + 4] * a[1] + M[k + 8] * a[2] + M[k + 12]); see(p, it.more);
      if (it.built.slot === 'head') hat = Math.max(hat, p[1]);
    }
    if (made.pose?.seat > 0.3) see([0, floor, made.pose.seatAt], 0.36);
    const back = life?.emote ? 0.12 : 1.6;
    for (const [k, v] of [['top', top], ['side', side], ['low', Math.min(low, 0.12)]]) {
      room[k] = mix(room[k] || v, v, 1 - Math.exp(-dt * (v > room[k] ? 12 : back)));
    }
  }
  function cameraFor(v, wide = canvas.width / canvas.height) {
    const { eye: e, big, low: floor, head: J } = made.stand, c = VIEWS[v];
    if (v === 'full') {
      const low = floor - Math.max(room.low, glass ? 0.13 : 0),
        tall = Math.max((room.top - low) * (glass ? 1.07 : 1.13), room.side * 2.06 / wide);
      return { ...c, reach: Math.max(c.reach, tall * 0.53), tall, at: [0, Math.max((low + room.top) / 2, low - 0.06 + tall / 2), 0] };
    }
    const P = made.where?.P[HEAD], d = P ? [0, 1, 2].map((k) => P[k] - J[k]) : [0, 0, 0];
    if (v === 'face') return { ...c, tall: c.tall * big, reach: c.reach * big, at: [d[0], e[1] - 0.008 + d[1], e[2] - 0.06 + d[2]] };
    const low = e[1] - 0.3 * big + d[1] * 0.6, tall = Math.max(c.tall, hat + 0.03 - low); // a tall crown needs more room
    return { ...c, tall, reach: Math.max(c.reach, tall * 0.66), at: [d[0] * 0.6, low + tall / 2, e[2] - 0.08 + d[2] * 0.6] };
  }
  const towards = (a, b, t) => ({ at: a.at.map((v, i) => mix(v, b.at[i], t)), far: mix(a.far, b.far, t), tall: mix(a.tall, b.tall, t),
        reach: mix(a.reach, b.reach, t) });
  function aim() { if (!life) return; if (!mouse) return life.look(null); let a = angle % (2 * Math.PI); if (a > Math.PI) a -= 2 * Math.PI;
      if (a < -Math.PI) a += 2 * Math.PI; life.look(mouse[0] * 42 - a * 57.3, (mouse[1] + (view === 'full' ? 0.7 : 0.1)) * 20); }

  // ---- every picture ----
  let timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), turnNow = 0; const cost = [];
    let query = null, pending = null, calm = 0, onCard = 0;
  /** Draws less fine when pictures take too long, and finer again when there is lots of time. */
  let since = 0;
  function watch(ms, t) {
    since ||= t; cost.push(ms); if (cost.length < 8 || (cost.length < 60 && t - since < 1200)) return;
    const mid = cost.sort((a, b) => a - b)[cost.length >> 1]; cost.length = since = 0;
    if (mid > SLOW && level < LEVELS.length - 1) { level++; calm = 0; }
    else if (mid < SLOW * 0.35 && level > (small ? 1 : 0) && ++calm > 6) { level--; calm = 0; }
  }
  const fit = () => { const k = Math.min(devicePixelRatio || 1, 2) * LEVELS[level], w = Math.max(2, Math.round(canvas.clientWidth * k)),
      h = Math.max(2, Math.round(canvas.clientHeight * k));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
  function render(dt, w, h, cam, still) { now += dt;
      const t = still ?? life.step(now), all = [...wares, ...paint.props.now(t, made.stand, tint)]; paint.pose(made, t, dt, all, angle);
      // new clothes only show once their shape is there too: else their picture lies on the old shape for a moment
      paint.picture(made, meshKey(person) === made.key ? person : made.of, all, cam ?? camera,
          { turn: cam ? 0 : angle, w, h, time: now, back: stage, glass, calm: !cam && level > 1 && turnNow++ % 3 > 0,
            marks: !!cam || level < 2 }); }
  let ticket = 0;
  function tick(t) {
    ticket = 0; if (gone || lost || !seen || document.hidden) { clock = 0; return; } ticket = requestAnimationFrame(tick);
    const dt = clock ? Math.min(0.1, (t - clock) / 1000) : 0, gap = t - clock, first = !clock; clock = t;
      if (!made || !canvas.clientWidth) return;
    fit(); spread(dt); const ease = 1 - Math.exp(-dt * 9), to = cameraFor(view); camera = camera && !first ? towards(camera, to, ease) : to;
      angle = first ? goal : mix(angle, goal, 1 - Math.exp(-dt * 14)); aim();
    if (timer && !pending) { query = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, query); }
    const began = performance.now(); render(dt, canvas.width, canvas.height); const own = performance.now() - began;
    if (query) { gl.endQuery(timer.TIME_ELAPSED_EXT); pending = query; query = null; }
    if (pending && gl.getQueryParameter(pending, gl.QUERY_RESULT_AVAILABLE)) {
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) onCard = gl.getQueryParameter(pending, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(pending); pending = null;
    }
    // some cards say they are quick while the pictures come late: then the wait counts
    if (!first) watch(Math.max(own, onCard, gap > 40 ? gap : 0), t);
    appear(); if (stale) { stale = false; paint.tidy(); }
  }
  const wake = () => { if (!ticket && !gone) ticket = requestAnimationFrame(tick); };
  const watcher = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }); watcher.observe(canvas);
    document.addEventListener('visibilitychange', wake);
  const onLost = (e) => { e.preventDefault(); lost = true;
    }, onBack = () => { lost = false; timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      paint = drawing(gl, files, () => { stale = true; }); made = null; wares = []; pending = query = null;
      doneKey = ''; if (person) ask(); wake(); };
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack); wake();

  return {
    show,
    emote(id, { loop } = {}) { if (!life) return false; if (!id) { life.stop(); return true; } if (!EMOTES[id]) return false;
        life.play(id, { loop }); return true; },
    face(m = {}) { mood = Object.fromEntries(Object.entries(m).filter(([f, v]) => f in FACES && v > 0)); life?.face(mood); },
    gear(list = []) { wanted = structuredClone(list); arm(); },
    look(x, y = 0) { mouse = x === null || x === undefined ? null : [x, y]; },
    turn(a) { goal = a; },
    view(v) { if (v in VIEWS) view = v; },
    /**
     * The two colors behind them, in the middle and at the edge, and what they stand on: 'glass' or 'none'. `tint` is the color of the
     * glass. stage() goes back to our own.
     */
    stage({ from, to, stand = 'none', tint: color = '#3fd08a' } = {}) {
      stage = from && to ? [rgb(from), rgb(to)] : STUDIO; glass = stand === 'glass' ? rgb(color) : null; tint = color;
    },
    /** Done when the first picture is on the canvas. */
    ready,
    /**
     * A square picture from the front with their gear, standing calmly with open eyes. { now: true } takes them as they are this moment.
     */
    async picture(size = 512, { view: v = 'bust', type = 'image/webp', now: asIs = false } = {}) {
      if (!made) throw new Error('Nobody is here yet.');
      await paint.ready(person); if (gone || lost) throw new Error('stopped');
      const w = canvas.width, h = canvas.height, was = angle, before = { ...room }; let pose = asIs ? made.pose : null;
      if (!pose) {
        const calm = new Life(made.body, { seed: 0.37, holds: life.holds }); calm.face(mood);
        for (let t = 0; t < 3; t += 0.1) { pose = calm.step(t); if (t > 0.8 && !SHUT.some((i) => pose.faces[i] > 0.05)) break; }
      }
      canvas.width = canvas.height = size; angle = 0; room.top = room.side = room.low = 0;
      paint.pose(made, pose, 0, wares); spread(1); render(0, size, size, cameraFor(v, 1), pose);
      const blob = new Promise((ok, no) => canvas.toBlob((b) => b ? ok(b) : no(new Error('no picture')), type, 0.92));
      canvas.width = w; canvas.height = h; angle = was; Object.assign(room, before); if (camera) render(0, w, h);
      return blob;
    },
    /** Takes everything down. The canvas can't be used again: take a new one. */
    stop() { gone = true; cancelAnimationFrame(ticket); clearTimeout(due); crew.leave(); watcher.disconnect();
        document.removeEventListener('visibilitychange', wake); canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onBack); settle(new Error('stopped'));
        gl.getExtension('WEBGL_lose_context')?.loseContext(); },
    /** For tools/clothes.js: who lies on whom right now, seen from `turn`. { dots, w, h, mm }, and mm is how big a dot is. */
    layers(turn = angle, bare = false) {
      const again = (all) => { paint.conceal(made, wares, all); paint.tuck(made, wares); };
      if (bare) again(true); // also what's left out because nobody should see it
      const was = angle, { width: w, height: h } = canvas, cam = cameraFor('full'); let seenNow; angle = turn;
      paint.peek((dots, a, b) => { seenNow = { dots, w: a, h: b, mm: cam.tall * 1000 / b }; });
      paint.picture(made, person, [...wares], cam, { turn, w, h, time: now, back: stage, glass: null }); angle = was;
      if (bare) again(false);
      return seenNow;
    },
    /** For tests: how it is going. */
    get now() { return { level, size: [canvas.width, canvas.height], took: made?.took, body: made?.body, pose: made?.pose }; },
  };
}
