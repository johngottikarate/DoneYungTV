// People to start from, when you make an avatar. Each is { id, name, avatar }, with only what differs from PLAIN in avatar-choices.js.

const people = {
  Jack: {
    height: 0.57, muscle: 0.59, weight: 0.4, european: 0.8, asian: 0.2, iris: '#6a7f58', brows: '12', lashes: '1', hair: 'swept',
    hairColor: '#33241a', headShape: 'oval', headMuch: 0.35, headFull: -0.35, chinWide: 0.15, jaw: 0.35, chinTall: -0.15,
    cheekBones: 0.4, cheeks: -0.25, noseTop: -0.2, noseTip: -0.3, noseWide: -0.25, noseLong: -0.15, noseTipUp: 0.15, eyeSize: 0.4,
    eyeOpen: 0.2, lipTop: 0.25, lipBottom: 0.2, mouthCorners: 0.35, forehead: -0.35, browTilt: 0.25, chinOut: 0.15, noseOut: -0.2,
    mouthWide: 0.15, headTall: -0.2, top: 'jacket',
  },
  Marcus: {
    height: 0.66, muscle: 0.75, weight: 0.46, european: 0, african: 1, tone: 'deep', iris: '#3a2212', brows: '12', lashes: '1',
    hair: 'shortafro', hairColor: '#120d0a', beard: 'short', beardLong: 0.43, lips: '#6e3a34', lipMuch: 0.35, lipGloss: 0.2,
    headShape: 'square', headMuch: 0.3, jaw: 0.4, cheekBones: 0.4, mouthCorners: 0.3, nostrils: -0.25, chinOut: 0.25, eyeSize: 0.2,
    top: 'suit',
  },
  Mei: {
    male: 0, height: 0.31, muscle: 0.29, weight: 0.36, european: 0, asian: 1, tone: 'golden', iris: '#3b2413', brows: '2',
    lashes: '2', hair: 'straight', hairColor: '#0f0c0d', lips: '#a8404a', lipMuch: 0.45, lipGloss: 0.5, liner: '#0a0606',
    linerMuch: 0.7, headShape: 'oval', headMuch: 0.5, chinWide: -0.3, noseWide: -0.3, noseTip: -0.2, mouthCorners: 0.4, eyeSize: 0.45,
    cheekBones: 0.25, lipTop: 0.3, lipBottom: 0.3, top: 'fitted', topColor: '#8e3f50', bottom: 'slim', shoes: 'black',
  },
  Rosa: {
    male: 0, height: 0.43, muscle: 0.31, weight: 0.54, european: 0.6, african: 0.25, asian: 0.15, tone: 'tan', brows: '3',
    lashes: '2', hair: 'bigcurls', hairColor: '#24150d', lips: '#9c3a34', lipMuch: 0.5, lipGloss: 0.4, blush: '#c0584a',
    blushMuch: 0.25, headShape: 'round', headMuch: 0.3, mouthWide: 0.25, lipBottom: 0.45, lipTop: 0.4, mouthCorners: 0.45,
    eyeSize: 0.5, noseTop: -0.3, cheeks: 0.2, top: 'shirt', topColor: '#5a1f24', bottom: 'gray',
  },
  Finn: {
    height: 0.6, muscle: 0.44, weight: 0.26, tone: 'rosy', iris: '#7296a8', brows: '6', lashes: '1', hair: 'curls',
    hairColor: '#6a3319', freckles: 0.95, headShape: 'rectangular', headMuch: 0.3, noseHump: 0.25, noseLong: 0.15, chinWide: -0.2,
    mouthCorners: 0.5, eyeSize: 0.25, earOut: 0.3, top: 'jacket', bottom: 'gray', shoes: 'black',
  },
  Walter: {
    old: 0.75, height: 0.43, muscle: 0.38, weight: 0.6, iris: '#6d8290', brows: '10', lashes: '1', hair: 'slick',
    hairColor: '#a9a49c', beard: 'full', beardLong: 0.5, headShape: 'square', headMuch: 0.3, noseFull: 0.3, jaw: 0.3,
    mouthCorners: 0.3, top: 'suit', bottom: 'trousers', shoes: 'dress',
  },
  Zara: {
    male: 0, height: 0.57, muscle: 0.26, weight: 0.36, european: 0, african: 1, tone: 'deep', iris: '#33200f', brows: '3',
    lashes: '2', hair: 'afro', hairColor: '#15100d', lips: '#7a2038', lipMuch: 0.55, lipGloss: 0.7, lids: '#b07a30',
    lidMuch: 0.35, liner: '#050303', linerMuch: 0.7, headShape: 'oval', headMuch: 0.4, cheekBones: 0.5, chinWide: -0.2,
    mouthCorners: 0.35, eyeSize: 0.45, nostrils: -0.3, top: 'fitted', topColor: '#8e3f50', bottom: 'slim', shoes: 'black',
  },
  Sam: {
    male: 0, height: 0.5, muscle: 0.38, weight: 0.36, european: 0.8, asian: 0.2, iris: '#5f8f86', brows: '1', lashes: '2',
    hair: 'bob', hairColor: '#c9a26a', freckles: 0.35, lips: '#b55a58', lipMuch: 0.3, headShape: 'square', headMuch: 0.25,
    chinWide: 0.1, noseTipUp: 0.3, noseLong: -0.25, mouthCorners: 0.5, eyeSize: 0.5, lipBottom: 0.3, topColor: '#b9b5aa',
    trimColor: '#1d2b4a', bottomColor: '#2b2d33', shoes: 'black',
  },
  Kenji: {
    height: 0.43, muscle: 0.5, weight: 0.36, european: 0, asian: 1, tone: 'golden', iris: '#2e1a0e', brows: '9', lashes: '1',
    hair: 'manbun', hairColor: '#0d0b0c', beard: 'goatee', beardLong: 0.43, headShape: 'diamond', headMuch: 0.3, cheekBones: 0.35,
    chinOut: 0.15, mouthCorners: 0.3, noseMiddle: -0.2, top: 'shirt', bottom: 'gray',
  },
  Raven: {
    male: 0, height: 0.51, muscle: 0.26, weight: 0.23, european: 0.85, asian: 0.15, tone: 'pale', iris: '#8f86a8', brows: '2',
    lashes: '2', hair: 'straight', hairColor: '#08070a', lips: '#2e0716', lipMuch: 0.88, lipGloss: 0.45, lids: '#1a0f1e',
    lidMuch: 0.85, liner: '#020102', linerMuch: 1, headShape: 'oval', headMuch: 0.45, chinWide: -0.35, cheekBones: 0.6, cheeks: -0.35,
    eyeSize: 0.5, noseTop: -0.3, noseTip: -0.3, lipTop: 0.3, lipBottom: 0.3, mouthCorners: 0.25, top: 'shirt',
    topColor: '#121015', bottom: 'gray', bottomColor: '#131217', shoes: 'black',
  },
  Victor: {
    height: 0.71, muscle: 0.44, weight: 0.26, tone: 'pale', iris: '#7c5fa8', brows: '12', lashes: '1', hair: 'mane',
    hairColor: '#0a090b', lips: '#6a3a44', lipMuch: 0.35, lipGloss: 0.1, lids: '#2a1a2a', lidMuch: 0.4, liner: '#050305',
    linerMuch: 0.5, headShape: 'rectangular', headMuch: 0.35, headFull: -0.5, cheekBones: 0.75, cheeks: -0.5, jaw: 0.4, chinOut: 0.25,
    noseHump: 0.15, noseTop: -0.35, noseTip: -0.35, eyeSize: 0.25, mouthCorners: 0.25, browTilt: 0.3, top: 'suit',
    topColor: '#0b0a0d', bottom: 'trousers', bottomColor: '#0b0a0d', shoes: 'dress', hand: 'nocturne',
  },
};
export const STARTS = Object.entries(people).map(([name, avatar]) => ({ id: name.toLowerCase(), name, avatar }));
