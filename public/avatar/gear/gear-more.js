// More to wear: suits, helmets, wings and weapons. gear-list.js puts these with the rest. Everything here is our own design:
// nothing that belongs to a movie, a comic or a game.

/** `tools` are the ways gear-list.js describes a choice. */
export function more({ piece, pick, range, color }) {
  const flip = (key, label, value) => ({ key, label, type: 'switch', value });
  const suit = (id, name, idea, colors, own, last = []) => {
    const made = piece(id, name, 'suit', idea, { size: null, ...colors }, own);
    return { ...made, choices: [...made.choices, ...last] };
  };
  const under = (value) => color('under', 'Under it', value);
  const wide = range('shoulders', 'Shoulders', 1, 0.75, 1.35);
  const METAL = 'chrome,brushed,painted,matte';
  const hero = (id, name, idea, colors, { pattern = 'trunks', lines = 'none', sign = 'star', badge = 'none', cape = false, belt = 'round',
    gloves = 'full', cloth = 'smooth', boots = 0.7 }) => suit(id, name, idea, { power: 0.3, ...colors }, [
    pick('sign', 'On the chest', sign, 'star,bolt,tv:TV,flame,moon,claws,atom,crown,none'),
    pick('badge', 'Behind the sign', badge, 'none,disc:Circle,shield,diamond'),
    range('big', 'Size of the sign', 1, 0.6, 1.5),
    pick('pattern', 'Colors', pattern, 'trunks,shoulders,sides,half:Half and half,bolt:Zigzag,plain'),
    pick('lines', 'Stripes', lines, 'none,sides:Down the sides,rings'), flip('piping', 'Edges', true),
    flip('cape', 'Cape', cape), pick('belt', 'Belt', belt, 'round,pouches,none'),
    pick('gloves', 'Gloves', gloves, 'full,open:Open fingers'), range('boots', 'Boots', boots), pick('cloth', 'Texture', cloth,
      'smooth,hex:Honeycomb,scales'),
  ]);
  return [
    // ---- suits of armor ----
    suit('paladin', 'Paladin Plate', 'Full plate armor, from the neck to the toes. It has never lost a fight.',
      { main: '#dfe5ea', second: '#c9a046', glow: '#5dff8a', finish: 'chrome', finishes: METAL }, [wide], [under('#2a2c33')]),
    suit('samurai', 'Storm Samurai', 'Rows of lacquered plates, tied together with silk cord.',
      { main: '#a3161f', second: '#e0b04c', glow: '#e0b04c', finish: 'painted', finishes: METAL }, [wide], [under('#1c1a20')]),
    suit('dragon', 'Dragon Armor', 'Black steel with horns and a heart that still burns.',
      { main: '#3b3f49', second: '#b8742c', glow: '#ff5a1a', power: 0.8, finish: 'brushed', finishes: METAL }, [wide], [under('#3a1013')]),
    suit('trooper', 'Star Trooper', 'Battle armor for other planets, with light in its seams.',
      { main: '#e9edf0', second: '#ff7a1a', glow: '#35d8ff', power: 0.8, finish: 'painted', finishes: METAL },
      [wide, range('core', 'Light on the chest', 1, 0.6, 1.5)], [under('#22262e')]),
    suit('reactor', 'Reactor Suit', 'A flying suit somebody built in a garage. The light in the chest keeps it going.',
      { main: '#27406b', second: '#d9713a', glow: '#8dffb0', power: 0.9, finish: 'painted', finishes: METAL },
      [wide, range('core', 'Light on the chest', 1, 0.6, 1.5)], [under('#2a2c33')]),
    suit('astronaut', 'Moonwalker', 'A real space suit, with a pack full of air.',
      { main: '#eef0f2', second: '#9aa3ad', glow: '#e5484d', power: 0.5 },
        [pick('lines', 'Stripes', 'rings', 'none,sides:Down the sides,rings')]),
    // ---- superheroes ----
    hero('comet', 'Captain Comet', 'The classic: trunks, a cape, and a star on the chest.',
      { main: '#f0f2f5', second: '#e8622a', glow: '#1fb6c9' }, { cape: true }),
    hero('voltage', 'Voltage', 'Faster than the remote.', { main: '#f2b705', second: '#1b1d24', glow: '#fff3a8', power: 0.6 },
      { pattern: 'sides', sign: 'bolt', badge: 'disc', lines: 'sides', belt: 'none', cloth: 'hex' }),
    hero('nightfall', 'Nightfall', 'Nobody ever sees them come in.', { main: '#2b2e37', second: '#14151a', glow: '#8d5bff', power: 0.5 },
      { pattern: 'sides', sign: 'moon', cape: true, belt: 'pouches', cloth: 'hex' }),
    hero('inferno', 'Inferno', 'Too hot to handle.', { main: '#c3200f', second: '#2a0d0a', glow: '#ffb01f', power: 0.9 },
      { pattern: 'sides', sign: 'flame', badge: 'shield', lines: 'rings', gloves: 'open' }),
    hero('feral', 'Feral', 'Three scratches, no questions.', { main: '#6b7f3a', second: '#3b2a20', glow: '#e9dcc0', power: 0 },
      { pattern: 'shoulders', sign: 'claws', belt: 'pouches' }),
    hero('channel', 'Mister Channel', 'He is on every one of them.', { main: '#13795b', second: '#0c2f3d', glow: '#b6ff4a', power: 0.7 },
      { pattern: 'bolt', sign: 'tv', badge: 'diamond', cloth: 'scales' }),
  ];
}
