// Your own colors on any look. A look (style.css, looks.css) has its shared colors, and this turns
// them into another color: the same light and dark, so the shine, the glass and the depth stay.
// It reads the colors from the look itself, so a new look can be recolored without doing anything here.
// Everything is worked out in OKLCH: lightness 0 to 1, strength (chroma) 0 to about 0.3, and hue in degrees.

/** Which shared colors go with the background, and which with whatever is picked. */
export const PARTS = {
  main: [
    '--bg', '--swirl', '--panel', '--panel-clear', '--cell', '--edge', '--black', '--name-block',
    '--button', '--button-edge', '--button-text', '--line', '--lamp', '--unlit',
    '--band-a', '--band-b', '--band-c', '--band-d', '--text', '--dim', '--shade', '--lift',
  ],
  accent: ['--select', '--select-dark', '--select-edge', '--highlight', '--status', '--glow'],
};
/** These stay as light or dark as they are, so the text stays readable. */
const SAME_LIGHT = new Set([
  '--text', '--dim', '--button-text', '--line', '--select-edge', '--status', '--glow', '--shade', '--lift',
]);
/** These are behind text, so they stay dark. */
const DARK = new Set([
  '--panel', '--panel-clear', '--cell', '--black', '--name-block', '--lamp', '--unlit',
  '--band-a', '--band-b', '--band-c', '--band-d',
]);

export const COLUMNS = 11;
/** In rows of 11. The first four rows are one color: deep, bright, soft and pale. The last two go from one color to another. */
export const COLORS = `
Burgundy 6b0f24, Rust 7d2f0c, Bronze 6e4a12, Olive 4c5413, Forest 124d26, Deep Teal 0a4a4d,
Midnight 102a5e, Indigo 2d1f78, Plum 4b1460, Mulberry 6b1148, Charcoal 2b2f34

Ruby d11a3d, Tangerine f2701d, Gold e0a419, Lime a2cf1c, Emerald 12a95b, Turquoise 10b8b4,
Electric Blue 1f7bff, Ultraviolet 5b3df5, Violet a033e0, Hot Pink f0349b, Smoke 7c8288

Brick a5483f, Terracotta c06a45, Caramel b3803f, Moss 7c8c45, Sage 6b9878, Lagoon 5a9a98,
Steel Blue 55789f, Dusk 6b6aa3, Mauve 8f6a9c, Rosewood a8577c, Silver b5bbc2

Blush f2a7a7, Peach f8bf95, Champagne f0d9a0, Pistachio cfe3a0, Mint a6ecc4, Ice aeeeee,
Sky a5d2f7, Periwinkle b9bdf7, Lavender dcc0f5, Bubblegum f9b3da, Pearl eef0f2

Sunset f2552c 7a2aa8, Lava 8a1010 f58a1a, Golden Hour d98a1a c23a6a, Desert b5652f e8c987, Rainforest 0f5a33 a8c92a, Toxic 2a7a1a d8f02a,
Northern Sea 0d3b5c 3fc28f, Ocean 0a3d7a 12b3a6, Ice Cave 2a6fd6 b5f2f5, Storm 3a4656 7fa3c7, Cherry Cola 7a0f1f 4a2a1a

Aurora 1fae7a 6a35d8, Galaxy 2b1a78 c033b8, Grape Soda 5a1f9e f06ab8, Blackberry 3a1560 b01f4f, Neon b026ff 22e0c8, Miami f0349b 17b5d8,
Cotton Candy f593c8 8fc7f7, Peach Sky f79a6b 7aa8f0, Rose Gold c2718a eec39a, Watermelon e0405a 3fa85a, Royal 1f2f9e d9a520
`.split(/[,\n]/).map((color) => color.trim()).filter(Boolean).map((color) => {
  const [, name, from, to] = color.match(/^(.+?) ([0-9a-f]{6})(?: ([0-9a-f]{6}))?$/);
  return { id: name.toLowerCase().replaceAll(' ', '-'), name, from: `#${from}`, to: `#${to ?? from}` };
});

// ---- color math (OKLab, by Björn Ottosson) ----------------------------------

const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const fromLinear = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const channels = (hex) => {
  const h = hex.length < 6 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1);
  return [0, 2, 4].map((i) => toLinear(parseInt(h.slice(i, i + 2), 16) / 255));
};

export function toLch(hex) {
  const [r, g, b] = channels(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(A, B),
    h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360,
  };
}

function rgb({ l, c, h }) {
  const A = c * Math.cos(h * Math.PI / 180);
  const B = c * Math.sin(h * Math.PI / 180);
  const L = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const M = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const S = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
}

/** As strong as a screen can show at this lightness, so the hue never shifts. */
export function toHex({ l, c, h }) {
  l = clamp(l, 0, 1);
  const fits = (strength) => rgb({ l, c: strength, h }).every((v) => v > -0.0005 && v < 1.0005);
  if (!fits(c)) {
    let [low, high] = [0, c];
    for (let i = 0; i < 14; i++) {
      const middle = (low + high) / 2;
      if (fits(middle)) low = middle; else high = middle;
    }
    c = low;
  }
  const byte = (v) => Math.round(clamp(fromLinear(clamp(v, 0, 1)), 0, 1) * 255);
  return `#${rgb({ l, c, h }).map((v) => byte(v).toString(16).padStart(2, '0')).join('')}`;
}

function light(hex) {
  const [r, g, b] = channels(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** How well two colors stand out from each other: 1 is not at all, 21 is black on white. */
export function contrast(a, b) {
  const [lighter, darker] = [light(a), light(b)].sort((p, q) => q - p);
  return (lighter + 0.05) / (darker + 0.05);
}

// ---- a color of your own: three sliders -------------------------------------

/** Kept as text, like "own:210,80,55": hue, strength and brightness. */
export const ownColor = ({ hue, strong, bright }) => `own:${hue},${strong},${bright}`;
export function slidersOf(id) {
  const own = /^own:(\d{1,3}),(\d{1,3}),(\d{1,3})$/.exec(id ?? '');
  if (own) {
    const [hue, strong, bright] = own.slice(1).map(Number);
    return { hue: hue % 360, strong: clamp(strong, 0, 100), bright: clamp(bright, 0, 100) };
  }
  const { l, c, h } = toLch(colorOf(id)?.from ?? (/^#[0-9a-f]{6}$/i.test(id ?? '') ? id : '#1f7bff'));
  const five = (n) => clamp(Math.round(n / 5) * 5, 0, 100);
  return { hue: Math.round(h / 5) * 5 % 360, strong: five(c / 0.0025), bright: five((l - 0.25) / 0.007) };
}
/** The color with this id, or null for the look's own. */
export function colorOf(id) {
  if (typeof id !== 'string') return null;
  if (!id.startsWith('own:')) return COLORS.find((c) => c.id === id) ?? null;
  if (!/^own:\d{1,3},\d{1,3},\d{1,3}$/.test(id)) return null;
  const { hue, strong, bright } = slidersOf(id);
  const hex = toHex({ l: 0.25 + bright * 0.007, c: strong * 0.0025, h: hue });
  return { id, name: 'Own color', from: hex, to: hex };
}

// ---- recoloring -------------------------------------------------------------

const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi;
const plain = (hex) => (hex.length < 6 ? hex.slice(0, 4) : hex.slice(0, 7));
const alpha = (hex) => (hex.length === 9 ? hex.slice(7) : hex.length === 5 ? hex[4] + hex[4] : '');
const away = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const between = (a, b, t) => {
  const turn = ((b.h - a.h + 540) % 360) - 180;
  const h = a.c < 0.02 ? b.h : b.c < 0.02 ? a.h : (a.h + turn * t + 360) % 360;
  return { l: a.l + (b.l - a.l) * t, c: a.c + (b.c - a.c) * t, h };
};

/** One color of a look, `was`, in the color `to`. `ref` is the look's own main color of that part. */
function shift(was, to, ref, { part, name }) {
  const grey = ref.c < 0.03; // a grey look gets tinted, least where it's nearly white or black
  const tint = (part === 'main' ? 0.6 : 1) * clamp((1 - was.l) * 4, 0, 1) * clamp(was.l * 4, 0, 1);
  const strength = grey ? tint : Math.min(was.c / ref.c, 1.3);
  const strongest = SAME_LIGHT.has(name) && part === 'main' ? 0.05 : 0.4;
  const turn = ((was.h - ref.h + 540) % 360) - 180;
  const h = grey || was.c < 0.02 ? to.h : (to.h + turn * 0.5 + 360) % 360;
  let l = was.l;
  if (name === '--highlight') l = to.l + (was.l - ref.l) * 0.8; // a little less shine, so text reads on all of it
  else if (!SAME_LIGHT.has(name)) l += part === 'accent' ? to.l - ref.l : (to.l - 0.55) * (DARK.has(name) ? 0.1 : 0.34);
  return { l: clamp(l, was.l < 0.1 ? 0 : 0.1, 0.985), c: Math.min(to.c * strength, strongest), h };
}

/** Where this color is on the way from the first picked color (0) to the second (1). `nth` of `solid` colors in the same texture. */
function along(name, hex, nth, solid) {
  if (alpha(hex)) return 1;
  if (solid > 1) return nth / (solid - 1);
  return name === '--edge' || name === '--select' ? 0.5 : 0;
}

/**
 * `base` is { '--bg': '#003a78', ... } as the look has them, `picks` is { main, accent } with ids.
 * Gives only the shared colors that change.
 */
export function recolor(base, picks) {
  const out = {};
  const colors = { main: colorOf(picks?.main), accent: colorOf(picks?.accent) };
  const ref = { main: toLch(plain(base['--bg'])), accent: toLch(plain(base['--select'])) };
  const ends = Object.fromEntries(Object.entries(colors).map(([part, c]) => [part, c && [toLch(c.from), toLch(c.to)]]));
  if (ends.accent) {
    // Text goes on top of this one, so its two ends can't be one very light and one very dark.
    const [a, b] = ends.accent;
    const middle = (a.l + b.l) / 2;
    for (const end of ends.accent) end.l = clamp(end.l, middle - 0.06, middle + 0.06);
  }
  /** One shared color, or a texture with several in it. */
  function recolored(name, owner) {
    const solid = (base[name].match(HEX) ?? []).filter((hex) => !alpha(hex)).length;
    let nth = 0;
    return base[name].replace(HEX, (hex) => {
      const was = toLch(plain(hex));
      const t = along(name, hex, nth, solid);
      if (!alpha(hex)) nth++;
      if (name !== '--highlight' && (was.l > 0.985 || was.l < 0.02)) return hex; // light on glass, and black
      // The green grass under a blue sky goes with what's picked.
      const grass = name === '--swirl' && was.c > 0.05 && ref.accent.c > 0.03 && away(was.h, ref.accent.h) < 40;
      const part = grass ? 'accent' : owner;
      if (!ends[part]) return hex;
      return toHex(shift(was, between(...ends[part], t), ref[part], { part, name })) + alpha(hex);
    });
  }
  for (const [owner, names] of Object.entries(PARTS)) {
    for (const name of names) {
      const value = base[name] && recolored(name, owner);
      if (value !== base[name]) out[name] = value;
    }
  }
  if (out['--highlight']) {
    // Dark letters on a light color, white ones on the rest.
    const all = out['--highlight'].match(HEX).map(plain);
    const reads = (text) => contrast(text, out['--select']) >= 3.2 && Math.min(...all.map((hex) => contrast(text, hex))) >= 1.9;
    out['--on'] = reads('#ffffff') ? '#ffffff' : '#10141a';
    out['--on-shade'] = out['--on'] === '#ffffff' ? '0 .1rem .2rem #00000099' : 'none';
  }
  return out;
}
