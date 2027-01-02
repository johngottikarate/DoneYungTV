// The part of clothes.js that runs in the browser: dresses people, lets them move, and measures.
import { cleanAvatar, personOf } from '/avatar-choices.js';
import { STARTS } from '/avatar-starts.js';
import { avatar } from '/avatar/avatar.js';
import { cuts, holes, mayTouch } from '/avatar/seams.js';

const NAMES = ['', 'skin', 'gloves', 'shoes', 'trousers', 'legs', 'undershirt', 'top', 'skirt or suit', 'jacket', 'sleeve', 'hair',
  'cape', 'hood', 'back', 'head', 'head'];
const BARE = Object.fromEntries(['over', 'legs', 'feet', 'head', 'hands', 'hand', 'face', 'back'].map((slot) => [slot, '']));
const TURNS = [0, 1.57, 3.14, 4.71], SHOWN = 6, wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

/** The picture of who lies where, with the spots in pink. */
function drawn({ dots, w, h }, spots, text) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d');
  const image = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const light = Math.round(dots[i * 4 + 3] / 255 * 16) * 14, to = (h - 1 - Math.floor(i / w)) * w + i % w;
    image.data.set([light, light, light, 255], to * 4);
  }
  g.putImageData(image, 0, 0);
  g.fillStyle = 'magenta';
  for (const i of spots.flatMap((one) => one.at)) g.fillRect(i % w - 2, h - 3 - Math.floor(i / w), 4, 4);
  canvas.style.cssText = 'display:block;width:100%';
  const box = document.createElement('div');
  box.style.cssText = 'width:16.6%;float:left;color:white;font:11px sans-serif';
  box.append(text, canvas);
  return box;
}

/** list: [{ name, who, top, gear, emote }]. Gives [{ name, cut, hole, what }] and shows the worst ones. */
export async function look(list) {
  const todo = [...list], found = [], worst = [];
  document.body.style.cssText = 'margin:0;background:black';
  const one = async () => {
    const canvas = document.createElement('canvas'); // it has to be on the screen, or it isn't drawn
    canvas.style.cssText = 'position:fixed;left:0;top:0;width:500px;height:1000px;opacity:.01';
    document.body.append(canvas);
    const me = avatar(canvas);
    me.stage({ from: 'gray', to: 'black', stand: 'none' });
    me.view('full');
    for (let q = todo.shift(); q; q = todo.shift()) {
      const base = STARTS.find((start) => start.name === q.who).avatar;
      me.emote(null);
      await me.show(personOf(cleanAvatar({ ...base, ...BARE, top: q.top })));
      me.gear(q.gear);
      await me.ready;
      if (q.emote) me.emote(q.emote, { loop: true });
      const all = { name: q.name, cut: 0, hole: 0 }, pairs = new Map();
      for (let moment = 0; moment < (q.emote ? 3 : 1); moment++) {
        await wait(moment ? 330 : 700);
        for (const turn of TURNS) {
          const seen = me.layers(turn), bare = me.layers(turn, true), { dots, w, h, mm } = seen;
          const cut = cuts(dots, w, h, mm, { skip: mayTouch }), hole = holes(dots, bare.dots, w, h, mm);
          for (const c of cut) { all.cut += c.mm; pairs.set(`${NAMES[c.under]} through ${NAMES[c.over]}`, true); }
          for (const o of hole) { all.hole += o.mm2; pairs.set(`hole at the ${NAMES[o.of]}`, true); }
          const much = cut.reduce((s, c) => s + c.mm, 0) + hole.reduce((s, o) => s + Math.sqrt(o.mm2) * 4, 0);
          if (much) worst.push({ much, seen, spots: [...cut, ...hole], name: q.name });
          worst.sort((a, b) => b.much - a.much).splice(SHOWN);
        }
      }
      found.push({ ...all, what: [...pairs.keys()].join(', ') });
    }
    me.stop();
    canvas.remove();
  };
  await Promise.all([one(), one(), one()]);
  for (const { seen, spots, name } of worst) document.body.append(drawn(seen, spots, name));
  return found;
}
