// What an avatar can wear. Everything is from MakeHuman's own clothes, which are free for everyone (CC0). `part` says which piece of
// the clothes it is and how it takes a color: 'tint' puts any color over the cloth, 'plain' does too and covers the print with real
// cloth, 'flat' leaves only the folds, and 'suit' has a shirt and a tie with colors of their own. `dye` is
// the color it has until you pick one.

const LOGO = { how: 'plain', cloth: '#2c568c', marks: [[0.485, 0.09, 0.635, 0.25]], patch: [-0.375, 0], dye: '#39424f' };
const HER_LOGO = { ...LOGO, marks: [[0.69, 0.13, 0.89, 0.33]], patch: [-0.5, 0] };
const SMOOTH = ['male_elegantsuit01', 'shoes02', 'shoes03']; // these came without a picture of their folds
const tint = (cloth, pieces, more) => ({ how: 'tint', cloth, pieces, ...more });

export const TOPS = {
  tee: { name: 'T-shirt', from: 'male_casualsuit04', part: { ...LOGO, pieces: [0] }, trim: true },
  fitted: { name: 'Fitted T-shirt', from: 'female_casualsuit01', part: { ...HER_LOGO, pieces: [0], hem: true }, trim: true },
  long: { name: 'Long sleeves', from: 'male_casualsuit02', part: { ...LOGO, pieces: [886] }, trim: true },
  shirt: { name: 'Shirt', from: 'male_casualsuit01', part: tint('#3e4861', [0, 89, 7011, 7902], { uv: true, hem: true }) },
  striped: { name: 'Striped shirt', from: 'male_casualsuit03', part: tint('#1f1a1b', [0]) },
  blouse: { name: 'Blouse', from: 'female_elegantsuit01', part: tint('#201b1b', [395], { hem: true }) },
  jacket: { name: 'Field jacket', from: 'male_casualsuit05', part: tint('#3e423d', [0, 236], { room: 3 }), under: true },
  suit: { name: 'Suit jacket', from: 'male_elegantsuit01', part: { how: 'suit', pieces: [1357] }, shirt: true },
  overalls: {
    name: 'Overalls', from: 'male_worksuit01', part: tint('#ffffff', [0]), whole: tint('#5e87c6', [1115, 1119, 3616, 3665, 3714]),
  },
};
/** Under an open jacket. */
const UNDER = { from: 'male_casualsuit04', part: { ...LOGO, cloth: '#2c558c', uv: true, pieces: [0, 25], dye: '#c9c6bd' } };
export const BOTTOMS = {
  blue: { name: 'Blue jeans', from: 'male_casualsuit04', part: tint('#41617c', [810]) },
  gray: { name: 'Gray jeans', from: 'male_casualsuit01', part: tint('#454b56', [2446, 2458], { uv: true }) },
  slim: { name: 'Slim jeans', from: 'female_casualsuit01', part: tint('#41607c', [1311]) },
  trousers: { name: 'Suit trousers', from: 'male_elegantsuit01', part: tint('#282828', [0]), needs: ['suit', 'jacket'] },
};
export const SHOES = {
  brown: { name: 'Leather', from: 'shoes01', part: tint('#824b34', [0, 717]) },
  black: { name: 'Black leather', from: 'shoes04', part: tint('#222222', [0, 717]) },
  dress: {
    name: 'Dress shoes', from: 'shoes03', part: tint('#0a0b0b', [126, 178, 230, 282, 334, 1237, 1289, 1341, 1393, 1445]),
  },
  trainers: { name: 'Trainers', from: 'shoes02', part: tint('#5c5a52', [0, 4]) },
};
/** The waist of the suit trousers only looks right under something long. */
export const fits = (bottom, top) => !BOTTOMS[bottom].needs || BOTTOMS[bottom].needs.includes(top);

function item({ from, part }, color, trim) {
  const { dye, ...rest } = part;
  const path = `system/clothes/${from}/${from}`;
  const painted = color || dye;
  return {
    file: `${path}.mhclo`,
    texture: `${path}_diffuse.png`,
    ...(SMOOTH.includes(from) ? {} : { normal: `${path}_normal.png` }),
    ...rest,
    ...(painted ? { dye: painted } : {}),
    ...(trim ? { trim } : {}),
  };
}
/** The clothes for these choices. `hex(color)` turns a color you picked into #rrggbb, or '' for how it came. */
export function wearOf(avatar, hex) {
  const top = TOPS[avatar.top];
  const bottom = BOTTOMS[fits(avatar.bottom, avatar.top) ? avatar.bottom : 'blue'];
  return [
    {
      ...item(top, hex(avatar.topColor), top.trim ? hex(avatar.trimColor) : ''), on: 'top',
      ...(top.shirt ? { shirt: hex(avatar.underColor), tie: hex(avatar.tieColor) } : {}),
    },
    top.under && item(UNDER, hex(avatar.underColor)),
    top.whole ? { ...item({ from: top.from, part: top.whole }, hex(avatar.bottomColor)), on: 'whole' } : { ...item(bottom,
        hex(avatar.bottomColor)), waist: true },
    { ...item(SHOES[avatar.shoes], hex(avatar.shoesColor)), on: 'shoes' },
  ].filter(Boolean);
}
