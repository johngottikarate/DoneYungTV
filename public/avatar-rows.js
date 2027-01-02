// Everything you can change about your avatar, in tabs. A tab is { id, name, view, parts, rows(part) }: `view` is how close you look,
// and `parts` are the smaller tabs in it. What a row can be is in avatar-panel.js.
//
// `me` is the avatar you're making: get(), wear(changes), and play(emote).

import { FACE, HEADS } from './avatar-face.js';
import { BEARDS, BROWS, HAIR, LASHES, MOUTHS, SKINS, SLOTS, SUIT_PARTS } from './avatar-choices.js';
import { nameOf } from './avatar-colors.js';
import { BOTTOMS, SHOES, TOPS, fits } from './avatar-wardrobe.js';
import { GEAR, choicesOf } from './avatar/gear/gear.js';

/** How a piece of gear comes, in the style you picked for it. */
export const cameAs = (avatar, id) => choicesOf(id, { style: avatar.own[id]?.style });

/** The smaller tabs. What you wear is with the clothes, and the rest is gear. Hats and helmets are in both. */
const WORN = { top: 'Top', over: SLOTS.over, legs: 'Trousers', feet: 'Shoes', head: 'Hat', hands: SLOTS.hands, suit: 'Suits' };
const HELD = Object.fromEntries(['hand', 'head', 'face', 'back', 'effect'].map((slot) => [slot, SLOTS[slot]]));
const SUITS = GEAR.filter(({ slot }) => slot === 'suit');
/** Which piece of a suit goes over what. */
const PIECE = { top: 'suitTop', legs: 'suitLegs', feet: 'suitFeet', hands: 'suitHands' };
/** Which pieces of a suit a choice is for. The others are for all of it. */
const FOR = {
  ...Object.fromEntries(['sign', 'badge', 'big', 'cape', 'belt', 'shoulders', 'core'].map((key) => [key, ['suitTop']])),
  ...Object.fromEntries(['pattern', 'lines', 'piping', 'cloth', 'under'].map((key) => [key, ['suitTop', 'suitLegs']])),
  boots: ['suitFeet'], gloves: ['suitHands'],
};

const nameIn = (one) => one.name ?? one;

/** `emotes()` are the moves there are, and `start` is what's on the first tab: see menu-avatar.js. */
export function tabsFor(me, { emotes, start }) {
  const range = (key, label, low, high, more) => ({
    label, low, high, min: 0, max: 1, get: () => me.get()[key], set: (value) => me.wear({ [key]: value }), ...more,
  });
  const both = (key, label, low = 'Less', high = 'More') => range(key, label, low, high, { min: -1 });
  const list = (key, label, all, about, more) => ({
    label,
    about,
    list: () => Object.entries(all).filter(([id]) => more?.only?.(id) ?? true)
      .map(([id, one]) => ({ id, name: nameIn(one), on: me.get()[key] === id })),
    pick: (id) => me.wear({ [key]: id }),
  });
  const color = (part, label) => ({
    label, part, value: () => nameOf(part, me.get()[part]), came: () => !me.get()[part], clear: () => me.wear({ [part]: '' }),
  });

  const when = (yes, ...rows) => (yes ? rows : []);

  // ---- gear: each thing brings its own choices ----

  const thingOf = (slot) => GEAR.find(({ id }) => id === me.get()[slot]);
  const isGear = (slot, id) => GEAR.some((one) => one.slot === slot && one.id === id);
  const ownOf = (id) => me.get().own[id] ?? {};
  const change = (id, key, value) => me.wear({ own: { ...me.get().own, [id]: { ...ownOf(id), [key]: value } } });
  function choiceRow(id, { key, label, type, value, options, low, high, step }) {
    const now = () => ownOf(id)[key] ?? cameAs(me.get(), id)[key] ?? value;
    // another style brings its own colors
    const set = (to) => (key === 'style' ? me.wear({ own: { ...me.get().own, [id]: { style: to } } }) : change(id, key, to));
    if (type === 'range') return { label, min: low, max: high, step, get: now, set };
    if (type === 'switch') {
      return {
        label,
        about: key === 'match' ? 'Takes the colors of the menu, and changes along with it.' : '',
        list: () => [[true, 'On'], [false, 'Off']].map(([to, name]) => ({ id: to, name, on: now() === to })),
        pick: set,
      };
    }
    if (type === 'pick') return { label, list: () => options.map((one) => ({ ...one, on: now() === one.id })), pick: set };
    const part = `own:${id}:${key}`;
    return {
      label,
      part,
      value: () => (ownOf(id)[key] ? nameOf(part, now()) : 'As it came'),
      came: () => !ownOf(id)[key],
      clear: () => set(undefined),
    };
  }
  /** `plain` is what you can also wear there, from the wardrobe: { label, list, pick, rows }. Then you pick from all of it at once. */
  function gearRows(slot, plain) {
    const thing = thingOf(slot);
    return [
      {
        label: plain?.label ?? 'What',
        about: thing?.idea ?? (plain ? '' : 'Nothing here yet. Pick something.'),
        list: () => [
          ...(plain?.list() ?? [{ id: '', name: 'Nothing', on: true }]).map((one) => ({ ...one, on: one.on && !thingOf(slot) })),
          ...GEAR.filter((one) => one.slot === slot).map(({ id, name }) => ({ id, name, on: me.get()[slot] === id })),
        ],
        pick: (id) => (isGear(slot, id) || !plain ? me.wear({ [slot]: id }) : plain.pick(id)),
      },
      ...(thing ? [] : plain?.rows ?? []),
      ...choiceRows(thing),
    ];
  }
  function choiceRows(thing, fits = () => true) {
    const matches = () => Boolean(ownOf(thing.id).match);
    return [
      ...(thing?.choices ?? []).filter(fits).filter(({ key, type }) => !(type === 'color' && matches()) || key === 'match')
        .map((choice) => choiceRow(thing.id, choice)),
      thing && Object.keys(ownOf(thing.id)).length && {
        label: 'The way it came',
        about: 'Takes away what you changed about this one.',
        press: () => me.wear({ own: { ...me.get().own, [thing.id]: {} } }),
      },
    ].filter(Boolean);
  }
  /** All of a suit, or only the piece of it that goes over this part of the clothes. */
  function suitRows(part) {
    if (part !== 'suit' && !PIECE[part]) return [];
    const slots = part === 'suit' ? Object.values(PIECE) : [PIECE[part]];
    const now = () => slots.map((slot) => me.get()[slot]);
    const isOn = (id) => now().every((one) => one === id);
    const thing = SUITS.find(({ id }) => isOn(id));
    const isMixed = !thing && !isOn('');
    const empty = part === 'suit' ? 'A whole suit at once. Every piece of it is with the clothes too.' : 'It goes over what you have on.';
    return [{
      label: part === 'suit' ? 'Suit' : SUIT_PARTS[PIECE[part]],
      about: thing?.idea ?? (isMixed ? 'You have pieces of different suits on. Pick one to wear all of it.' : empty),
      value: () => thing?.name ?? (isMixed ? 'Mixed' : 'Nothing'),
      list: () => [{ id: '', name: 'Nothing', on: isOn('') }, ...SUITS.map(({ id, name }) => ({ id, name, on: isOn(id) }))],
      pick: (id) => me.wear(Object.fromEntries(slots.map((slot) => [slot, id]))),
    }, ...choiceRows(thing, ({ key }) => slots.some((slot) => FOR[key]?.includes(slot) ?? true))];
  }

  // ---- clothes: what everybody has on, and the bigger pieces from the gear ----

  function clothesRows(part) {
    const top = TOPS[me.get().top];
    if (part === 'top') {
      return [
        list('top', 'Top', TOPS),
        color('topColor', 'Top color'),
        ...when(top.trim, color('trimColor', 'Edges')),
        ...when(top.under || top.shirt, color('underColor', 'Shirt under it')),
        ...when(top.shirt, color('tieColor', 'Tie')),
      ];
    }
    if (part === 'legs') {
      const own = [{ id: '', name: top.name, on: true }]; // these come with legs of their own
      const all = list('bottom', 'Trousers', BOTTOMS, '', { only: (id) => fits(id, me.get().top) });
      return gearRows('legs', {
        label: 'Trousers',
        list: top.whole ? () => own : all.list,
        pick: (id) => me.wear(id ? { legs: '', bottom: id } : { legs: '' }),
        rows: [color('bottomColor', 'Trouser color')],
      });
    }
    if (part === 'feet') {
      return gearRows('feet', {
        label: 'Shoes',
        list: list('shoes', 'Shoes', SHOES).list,
        pick: (id) => me.wear({ feet: '', shoes: id }),
        rows: [color('shoesColor', 'Shoe color')],
      });
    }
    return gearRows(part);
  }

  // ---- the tabs ----

  return [
    { id: 'start', name: 'Start', view: 'full', rows: start },
    {
      id: 'body',
      name: 'Body',
      view: 'full',
      rows: () => [
        range('male', 'Build', 'Woman', 'Man'),
        range('old', 'Age', 'Young', 'Old'),
        range('height', 'Height', 'Short', 'Tall'),
        range('weight', 'Weight', 'Slim', 'Heavy'),
        range('muscle', 'Muscles', 'Few', 'Many'),
        both('neck', 'Neck', 'Thin', 'Thick'),
        list('tone', 'Skin', SKINS, 'Make it lighter, darker, cooler or warmer under it.'),
        both('shade', 'Skin light', 'Darker', 'Lighter'),
        both('warm', 'Skin warmth', 'Cool', 'Warm'),
        range('freckles', 'Freckles', 'None', 'Many'),
        range('european', 'European', '', ''),
        range('african', 'African', '', ''),
        range('asian', 'Asian', '', ''),
      ],
    },
    {
      id: 'face',
      name: 'Face',
      view: 'face',
      parts: Object.fromEntries(Object.entries(FACE).map(([id, { name }]) => [id, name])),
      rows: (part) => [
        ...when(part === 'head', list('headShape', 'Shape', HEADS), range('headMuch', 'How much', 'A bit', 'A lot')),
        ...when(part === 'eyes', color('iris', 'Color')),
        ...when(part === 'mouth', list('mouth', 'Mouth', MOUTHS)),
        ...FACE[part].rows.map(([key, label]) => both(key, label)),
      ],
    },
    {
      id: 'hair',
      name: 'Hair',
      view: 'bust',
      rows: () => [
        list('hair', 'Hair', HAIR),
        color('hairColor', 'Hair color'),
        list('beard', 'Beard', BEARDS),
        ...when(me.get().beard !== 'none', range('beardLong', 'Beard length', 'Short', 'Long'), color('beardColor', 'Beard color')),
        list('brows', 'Eyebrows', BROWS),
        list('lashes', 'Eyelashes', LASHES),
      ],
    },
    {
      id: 'makeup',
      name: 'Make-up',
      view: 'face',
      rows: () => [
        range('lipMuch', 'Lipstick', 'None', 'Full'), color('lips', 'Lip color'), range('lipGloss', 'Lip gloss', 'Matte', 'Glossy'),
        range('lidMuch', 'Eye shadow', 'None', 'Full'), color('lids', 'Shadow color'),
        range('linerMuch', 'Eyeliner', 'None', 'Full'), color('liner', 'Liner color'),
        range('blushMuch', 'Blush', 'None', 'Full'), color('blush', 'Blush color'),
      ],
    },
    {
      id: 'clothes',
      name: 'Clothes',
      view: 'full',
      parts: WORN,
      rows: (part) => [...(part === 'suit' ? [] : clothesRows(part)), ...suitRows(part)],
    },
    { id: 'gear', name: 'Gear', view: 'full', parts: HELD, rows: (slot) => gearRows(slot) },
    {
      id: 'moves',
      name: 'Moves',
      view: 'full',
      rows: () => [
        {
          label: 'Try a move',
          about: 'Click one to see it.',
          list: () => emotes().map(({ id, name }) => ({ id, name, on: me.playing() === id })),
          pick: me.play,
        },
        {
          label: 'Say hello with',
          about: 'They do this when somebody opens your profile.',
          list: () => [{ id: '', name: 'Nothing', on: !me.get().greeting },
            ...emotes().map(({ id, name }) => ({ id, name, on: me.get().greeting === id }))],
          pick(id) { me.wear({ greeting: id }); me.play(id); },
        },
        range('smile', 'Smile', 'Serious', 'Happy'),
      ],
    },
  ];
}
