// The avatars you saved, the codes to share one, and a new one by chance. See avatar-choices.js for what an avatar is.

import { BEARDS, BROWS, HAIR, LASHES, MOUTHS, PLAIN, cleanAvatar, isSame, packed } from './avatar-choices.js';
import { HEADS, SLIDERS } from './avatar-face.js';
import { BOTTOMS, SHOES, TOPS, fits } from './avatar-wardrobe.js';
import { colorsFor } from './avatar-colors.js';
import { save, settings } from './settings.js';

export const MOST_SAVED = 8;
export const saved = () => (Array.isArray(settings.avatars) ? settings.avatars : []).map(cleanAvatar).filter(Boolean);
function keep(all) {
  settings.avatars = all.map(packed);
  save();
}
/** False if you have it already, or there's no room. */
export function saveThis(avatar) {
  const all = saved();
  if (all.length >= MOST_SAVED || all.some((one) => isSame(one, avatar))) return false;
  keep([...all, avatar]);
  return true;
}
export const dropSaved = (i) => keep(saved().filter((_, at) => at !== i));

// ---- codes ----

const MARK = 'avatar:';
/** Text for a message: letters, numbers, - and _ only. */
export function codeOf(avatar) {
  const bytes = new TextEncoder().encode(JSON.stringify(packed(avatar)));
  return MARK + btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
/** The avatar of a code, or null if it isn't one. */
export function fromCode(text) {
  const code = /avatar:([\w-]{4,6000})/.exec(text)?.[1];
  if (!code) return null;
  try {
    const bytes = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
    return cleanAvatar(JSON.parse(new TextDecoder().decode(bytes)));
  } catch { return null; }
}

// ---- somebody new ----

const anyOf = (list) => list[Math.floor(Math.random() * list.length)];
const idOf = (all, not = []) => anyOf(Object.keys(all).filter((id) => !not.includes(id)));
const real = (part) => anyOf(colorsFor(part).slice(0, 11)).id;
const about = (middle, far) => middle + (Math.random() + Math.random() - 1) * far;
/** Hair that guys get, and hair that women get. Everything else is for both. You can always pick any of them yourself. */
const FOR_MEN = new Set([
  'buzz', 'crew', 'hightight', 'fade', 'crop', 'waves', 'swept', 'sidepart', 'slick', 'undercut', 'quiff',
  'pompadour', 'fauxhawk', 'mohawk', 'liberty', 'spiky', 'spikytop', 'messy', 'flattop', 'hightop', 'moptop',
  'curtains', 'skater', 'curlytop', 'locs', 'mullet', 'manbun', 'viking', 'peak',
]);
const FOR_WOMEN = new Set(['lob', 'straight', 'wavy', 'bigcurls', 'bob', 'ponytail', 'highpony', 'bun']);
const FOR_OLD = new Set(['receding', 'balding']);
const ODD_MOUTHS = ['missing', 'grill', 'buck', 'fangs', 'vampire', 'tongue', 'cat', 'gritted', 'oh', 'frown'];
const COILED = /afro|waves|cornrows|twists|locs|hightop/;
/** What goes together: the skin, where someone's from, and the hair that grows there. */
const PEOPLE = [
  { roots: { european: 1 }, tones: ['pale', 'light', 'rosy'], hair: (id) => !COILED.test(id) },
  { roots: { asian: 1 }, tones: ['golden', 'light'], hair: (id) => !COILED.test(id) && !/curl/.test(id), dark: true },
  { roots: { african: 1 }, tones: ['deep'],
    hair: (id) => COILED.test(id) || /curl|buzz|bun|pony|fade|flattop|hightight/.test(id), dark: true },
  { roots: { european: 0.5, african: 0.3, asian: 0.2 }, tones: ['tan'], hair: () => true, dark: true },
];
/** Somebody you could meet: features stay close to the middle, and the parts go together. */
export function surprise() {
  const { roots, tones, hair, dark } = anyOf(PEOPLE);
  const man = Math.random() < 0.75; // mostly guys use it
  const old = Math.random() < 0.15;
  const styles = Object.keys(HAIR).filter((id) => id !== 'none' && hair(id)
    && !(man ? FOR_WOMEN : FOR_MEN).has(id) && (!FOR_OLD.has(id) || (man && old)));
  const top = idOf(TOPS, man ? ['fitted', 'blouse'] : ['overalls', 'suit']);
  const colored = Math.random() < 0.7;
  const face = Object.fromEntries(SLIDERS.filter(([key]) => key !== 'earPoint').map(([key]) => [key, about(0, 0.35)]));
  const made = !man && Math.random() < 0.7;
  return cleanAvatar({
    ...PLAIN, ...face, european: 0, ...roots,
    male: man ? 1 : 0, old: old ? 0.7 : 0,
    height: about(man ? 0.6 : 0.45, 0.3), muscle: about(man ? 0.5 : 0.35, 0.3), weight: about(0.42, 0.3),
    tone: anyOf(tones), shade: about(0, 0.3), freckles: Math.random() < 0.2 ? Math.random() : 0,
    headShape: idOf(HEADS), eyeSize: about(0.35, 0.2), mouthCorners: about(0.35, 0.2), cheekBones: about(0.3, 0.3),
    iris: dark ? anyOf(colorsFor('iris').slice(0, 3)).id : real('iris'),
    hair: anyOf(styles), hairColor: dark ? anyOf(colorsFor('hairColor').slice(0, 4)).id : real('hairColor'),
    beard: man && Math.random() < 0.5 ? idOf(BEARDS, ['none', 'long']) : 'none',
    brows: man ? anyOf(['12', '9', '10', '6']) : anyOf(Object.keys(BROWS).slice(0, 5)), lashes: man ? '1' : idOf(LASHES, ['1']),
    mouth: Math.random() < 0.5 ? 'plain' : idOf(MOUTHS, ODD_MOUTHS),
    lips: real('lips'), lipMuch: made ? 0.5 : 0, lids: real('lids'), lidMuch: made ? 0.3 : 0, linerMuch: made ? 0.6 : 0,
    top, topColor: colored ? real('topColor') : '', bottom: anyOf(Object.keys(BOTTOMS).filter((id) => fits(id, top))), shoes: idOf(SHOES),
    smile: about(0.45, 0.2),
  });
}
