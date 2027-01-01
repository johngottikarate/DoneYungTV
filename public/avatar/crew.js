// One worker makes the people for every avatar on the page, so two of them share what was loaded.
import { load } from './kit.js';
let worker = null, last = 0; const team = new Map(), kits = new Map(), looks = new Map();

/** `done(message)` gets what the worker made for you. */
export function join(done) {
  const who = ++last; team.set(who, done);
  if (!worker) {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => team.get(data.who)?.(data);
    worker.onerror = (e) => { for (const f of team.values()) f({ id: 0, error: e.message || 'the worker stopped' }); };
  }
  return {
    ask: (wish) => worker.postMessage({ who, ...wish }),
    leave() { team.delete(who); if (!team.size) { worker?.terminate(); worker = null; } else worker.postMessage({ who, leave: true }); },
  };
}
const once = (all, files, get) => {
  if (!all.has(files)) { const p = get(); all.set(files, p); p.catch(() => all.delete(files)); }
  return all.get(files);
};
/** The shapes, for what has to follow a slider at once. */
export const shapes = (files) => once(kits, files, () => load(files));
export const outfits = (files) => once(looks, files, async () => (await (await fetch(files + 'wardrobe.json')).json()).looks);
