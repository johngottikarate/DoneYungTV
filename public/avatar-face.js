// The sliders for a face. Each goes from -1 to 1, with 0 for a face nobody touched. A slider is [key, label, what it moves], and what
// it moves is the name of a shape in the files of the avatar, without its ending: the first ending is for the left, the second for
// the right.

const SIZE = ['-decr', '-incr'];
const UP = ['-down', '-up'];

export const FACE = {
  head: {
    name: 'Head',
    rows: [
      ['headTall', 'Length', 'head/head-scale-vert', SIZE],
      ['headWide', 'Width', 'head/head-scale-horiz', SIZE],
      ['headFull', 'Fullness', 'head/head-fat', SIZE],
      ['forehead', 'Forehead', 'forehead/forehead-scale-vert', SIZE],
      ['cheekBones', 'Cheekbones', 'cheek/*-cheek-bones', SIZE],
      ['cheeks', 'Cheeks', 'cheek/*-cheek-volume', SIZE],
      ['jaw', 'Jaw', 'chin/chin-bones', SIZE],
      ['chinWide', 'Chin width', 'chin/chin-width', SIZE],
      ['chinTall', 'Chin length', 'chin/chin-height', SIZE],
      ['chinOut', 'Chin forward', 'chin/chin-prominent', SIZE],
      ['chinCleft', 'Chin dimple', 'chin/chin-cleft', SIZE],
    ],
  },
  eyes: {
    name: 'Eyes',
    rows: [
      ['eyeSize', 'Size', 'eyes/*-eye-scale', SIZE],
      ['eyeOpen', 'Open', 'eyes/*-eye-height2', SIZE],
      ['eyeApart', 'Apart', 'eyes/*-eye-trans', ['-in', '-out']],
      ['eyeHigh', 'Height', 'eyes/*-eye-trans', UP],
      ['eyeTilt', 'Tilt', 'eyes/*-eye-corner2', UP],
      ['eyeFold', 'Eyelid', 'eyes/*-eye-eyefold', UP],
      ['eyeBags', 'Bags', 'eyes/*-eye-bag', SIZE],
      ['browHigh', 'Eyebrow height', 'eyebrows/eyebrows-trans', UP],
      ['browTilt', 'Eyebrow tilt', 'eyebrows/eyebrows-angle', UP],
    ],
  },
  nose: {
    name: 'Nose',
    rows: [
      ['noseWide', 'Width', 'nose/nose-scale-horiz', SIZE],
      ['noseLong', 'Length', 'nose/nose-scale-vert', SIZE],
      ['noseOut', 'Forward', 'nose/nose-scale-depth', SIZE],
      ['noseFull', 'Fullness', 'nose/nose-volume', SIZE],
      ['noseTop', 'Between the eyes', 'nose/nose-width1', SIZE],
      ['noseMiddle', 'Bridge', 'nose/nose-width2', SIZE],
      ['nostrils', 'Nostrils', 'nose/nose-width3', SIZE],
      ['noseTip', 'Tip', 'nose/nose-point-width', SIZE],
      ['noseTipUp', 'Tip up', 'nose/nose-point', UP],
      ['noseHump', 'Bump', 'nose/nose-hump', SIZE],
    ],
  },
  mouth: {
    name: 'Mouth',
    rows: [
      ['mouthWide', 'Width', 'mouth/mouth-scale-horiz', SIZE],
      ['mouthHigh', 'Height', 'mouth/mouth-trans', UP],
      ['lipTop', 'Upper lip', 'mouth/mouth-upperlip-volume', SIZE],
      ['lipBottom', 'Lower lip', 'mouth/mouth-lowerlip-volume', SIZE],
      ['lipBow', 'Bow of the lip', 'mouth/mouth-cupidsbow', SIZE],
      ['mouthCorners', 'Corners', 'mouth/mouth-angles', UP],
      ['laughLines', 'Laugh lines', 'mouth/mouth-laugh-lines', ['-in', '-out']],
    ],
  },
  ears: {
    name: 'Ears',
    rows: [
      ['earSize', 'Size', 'ears/*-ear-scale', SIZE],
      ['earOut', 'Stick out', 'ears/*-ear-wing', SIZE],
      ['earLobe', 'Lobes', 'ears/*-ear-lobe', SIZE],
      ['earPoint', 'Pointed', 'ears/*-ear-shape', ['-round', '-pointed']],
    ],
  },
};
export const HEADS = {
  none: 'Plain', oval: 'Oval', round: 'Round', square: 'Square', rectangular: 'Long', diamond: 'Diamond',
  triangular: 'Wide jaw', invertedtriangular: 'Heart',
};
export const SLIDERS = Object.values(FACE).flatMap(({ rows }) => rows);

/** The shapes for these choices, as { shape: how much }. */
export function shapesOf(avatar) {
  const shapes = {};
  for (const [key, , shape, [less, more]] of SLIDERS) {
    const value = avatar[key];
    if (value) shapes[shape + (value < 0 ? less : more)] = Math.abs(value);
  }
  if (avatar.headShape !== 'none' && avatar.headMuch) shapes[`head/head-${avatar.headShape}`] = avatar.headMuch;
  if (avatar.neck) {
    for (const side of ['horiz', 'depth']) shapes[`neck/neck-scale-${side}${SIZE[avatar.neck < 0 ? 0 : 1]}`] = Math.abs(avatar.neck);
  }
  return shapes;
}
