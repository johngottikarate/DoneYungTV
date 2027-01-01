// Makes whole people out of sight, so the page keeps moving. In: { id, files, person, rays, soon }. Out: { id, made, person, last } or {
// id, error }.
import { load } from './kit.js';
import { full, lit, meshKey } from './build.js';
let kit = null, busy = false; const wishes = new Map(); // for each avatar its newest wish
const buffers = (v, all = new Set()) => { if (ArrayBuffer.isView(v)) all.add(v.buffer);
    else if (v && typeof v === 'object') for (const k of Object.values(v)) buffers(k, all); return all; };
async function work() {
  if (busy) return; busy = true;
  while (wishes.size) {
    const [who, { id, files, person, rays, soon }] = wishes.entries().next().value; wishes.delete(who);
    try {
      kit ??= load(files);
      for (const r of soon && !lit(person) ? [5, rays] : [rays]) { // first with rough light, so you see new clothes soon
        const last = r === rays, made = structuredClone(await full(await kit, person, { rays: r })); made.key = meshKey(person);
        postMessage({ who, id, made, person, last }, [...buffers(made)]);
        await new Promise((go) => setTimeout(go)); if (wishes.has(who)) break; // lets a newer wish in
      }
    } catch (e) { kit = null; postMessage({ who, id, error: String(e?.stack ?? e) }); }
  }
  busy = false;
}
onmessage = ({ data }) => { wishes.delete(data.who); if (!data.leave) { wishes.set(data.who, data); work(); } };
