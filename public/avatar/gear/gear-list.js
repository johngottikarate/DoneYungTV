// What there is to wear and hold, and what people can choose about it.
import { clamp } from './gear-kit.js';
import { finish } from './gear-matter.js';
import { GOTHIC } from './gear-gothic.js';
import { more } from './gear-more.js';

const color = (key, label, value) => ({ key, label, type: 'color', value }),
  range = (key, label, value, low = 0, high = 1, step = 0.05) => ({ key, label, type: 'range', value, low, high, step });
const pick = (key, label, value, options) => ({
      key, label, type: 'pick', value, options: options.split(',').map((o) => { const [id, name] = o.trim().split(':');
          return { id, name: name ?? id[0].toUpperCase() + id.slice(1) }; }) });
const FINISHES = 'chrome,brushed,painted,matte,glass';
const usual = ({ main, second, glow, power = 0.6, finish, size = [0.8, 1.2], finishes = FINISHES }) => [
  { key: 'match', label: 'Match my theme', type: 'switch', value: false
    }, color('main', 'Main color', main), color('second', 'Second color', second), color('glow', 'Glow color', glow),
    range('power', 'Glow', power),
  ...(finish ? [pick('finish', 'Material', finish, finishes)] : []), ...(size ? [range('size', 'Size', 1, ...size)] : [])];
const style = pick('style', 'Style', 'bright', 'bright,gothic');
const piece = (id, name, slot, idea, common, own = []) => ({ id, name, slot, idea, choices: [...own, ...usual(common)] });

const FABRIC = pick('fabric', 'Cloth', 'wool', 'wool,velvet,leather,satin'),
  PATTERN = pick('pattern', 'Pattern', 'plain', 'plain,damask:Old leaves,stripes:Fine stripes'),
  TRIM = pick('trim', 'Edges', 'line', 'line:With a line,none:Plain');
const sewn = (id, name, slot, idea, { main, second, glow, fabric = 'wool', pattern = 'plain'
    }, own, cloths = null) => ({ id, name, slot, idea, choices: [...own,
  ...(cloths ? cloths.length ? [{ ...FABRIC, value: fabric, options: FABRIC.options.filter((o) => cloths.includes(o.id)) }] : [] :
      [{ ...FABRIC, value: fabric }, { ...PATTERN, value: pattern }]), TRIM,
  { key: 'match', label: 'Match my theme', type: 'switch', value: false
    }, color('main', 'Main color', main), color('second', 'Second color', second), color('glow', 'Lining', glow)] });

/** Something from the street: three colors with their own names, and a few choices of its own. */
const street = (id, name, slot, idea, colors, own) => ({ id, name, slot, idea, choices: [...own,
  { key: 'match', label: 'Match my theme', type: 'switch', value: false },
  ...['main', 'second', 'glow'].flatMap((key, i) => (colors[i] ? [color(key, ...colors[i])] : []))] });
const onOff = (key, label, value) => ({ key, label, type: 'switch', value });

const GEAR = [
  piece('nocturne', 'Nocturne', 'hand',
      'Black steel from a cathedral with a window for a heart. Dark violet pours out of it, sets like stained glass and tears like a cape.',
      { main: '#34343c', second: '#55545c', glow: '#a516e6', power: 0.6, finish: 'brushed', finishes: 'chrome,brushed,painted,matte' },
    [range('wild', 'How wild', 0.5), range('drip', 'How much it drips', 0.6), pick('blade', 'Blade', 'straight', 'straight,waisted,flame'),
        pick('guard', 'Guard', 'wings', 'wings,thorns,crescent')]),
  piece('bubble', 'Bubble Blade', 'hand', 'A sword of clear glass with bubbles rising through its light.',
      { main: '#8fe9c8', second: '#e9eef2', glow: '#7dff3a', finish: 'glass' }, [pick('blade', 'Blade', 'leaf', 'leaf,straight,curved')]),
  piece('sabre', 'Mirror Sabre', 'hand', 'One long curve of polished metal: it shows the whole room.',
      { main: '#eef2f5', second: '#5a3320', glow: '#35d8ff', power: 0.35, finish: 'chrome'
      }, [range('curve', 'Curve', 0.6), pick('guard', 'Guard', 'bow', 'bow:Knuckle bow,shell')]),
  piece('signal', 'Signal Staff', 'hand', 'The aerial from the top of the TV, grown into a wizard\'s staff. It always has reception.',
      { main: '#16324a', second: '#e6ebef', glow: '#6dff9a', finish: 'painted' }, [pick('top', 'Top', 'aerial', 'aerial,ring,dish')]),
  piece('primetime', 'Prime Time', 'hand', 'A war hammer with an old TV for a head. It is switched on.',
      { main: '#1f7a52', second: '#e6ebef', glow: '#9dffc4', power: 0.7, finish: 'painted'
      }, [pick('show', 'On the screen', 'bars', 'bars:Color bars,aurora,static,smile:A smile')]),
  street('beanie', 'Fold Beanie', 'head', 'A knitted hat with the edge folded up. Your hair goes under it.',
      [['Main color', '#1d2b52'], ['Label', '#f2ede2'], ['Inside', '#141d38']],
      [range('deep', 'How deep', 0.6), range('slouch', 'Slouch', 0.4), onOff('label', 'Label', true),
        pick('top', 'On top', 'none', 'none,pom:Pompom')]),
  piece('dome', 'Bubble Dome', 'head', 'A diver\'s helmet that is one perfect bubble. Everybody still sees your face.',
      { main: '#c9fff0', second: '#e6ebef', glow: '#58ffb0', size: [0.95, 1.15]
      }, [pick('style', 'Style', 'clear', 'clear,diver:With bars'), pick('extra', 'On top', 'none', 'none,aerial')]),
  piece('knight', 'Night Watch', 'head', 'A knight\'s helmet with a dark glass visor and a line of light around it.',
      { main: '#dfe5ea', second: '#123c2c', glow: '#5dff8a', finish: 'chrome', size: null
      }, [style, pick('visor', 'Visor', 'full', 'full,eyes:Half,bars:Castle gate,open'),
        pick('crest', 'Crest', 'fin', 'fin,horns,spine:Spikes,none')]),
  piece('crown', 'Aurora Crown', 'head', 'Blades of glass standing in a ring of metal, lit from below.',
      { main: '#9ff5d8', second: '#eef2f5', glow: '#6affb0', power: 0.7, finish: 'glass', size: [0.7, 1.4]
      }, [style, pick('shape', 'Points', 'leaf', 'leaf,spike,drop'), range('many', 'How many', 11, 7, 15, 2)]),
  piece('onair', 'On Air', 'head', 'Big studio headphones. The ring is lit while you\'re live.',
      { main: '#f1f4f6', second: '#2a2f33', glow: '#ff3b30', finish: 'painted', size: [0.9, 1.15]
      }, [pick('mic', 'Microphone', 'on', 'on,off'), pick('extra', 'On top', 'none', 'none,aerial,ears:Cat ears')]),
  piece('wings', 'Glass Wings', 'back', 'Thin glass between veins of metal, with the aurora caught in it.',
      { main: '#9fffe0', second: '#dfe7ec', glow: '#a06bff', size: [0.6, 1.3]
      }, [style, pick('shape', 'Shape', 'dragonfly', 'dragonfly,butterfly')]),
  piece('tanks', 'Bubble Tanks', 'back', 'Two tanks of glowing water on leather straps, always bubbling.',
      { main: '#e6ebef', second: '#3a2619', glow: '#3dff9e', finish: 'chrome', finishes: 'chrome,brushed,painted,matte', size: [0.8, 1.15]
      }, [range('full', 'How full', 0.75, 0.2, 0.95)]),
  piece('shades', 'Aero Shades', 'face', 'Glossy sunglasses, like the glass of our buttons.',
      { main: '#0d4a3a', second: '#e6ebef', glow: '#7dff3a', power: 0, size: null
      }, [pick('shape', 'Shape', 'wrap', 'wrap,round'), range('dark', 'How dark', 0.75)]),
  piece('mask', 'Half Mask', 'face', 'A mask that follows your own face, with light around the eyes.',
      { main: '#15181b', second: '#dfe5ea', glow: '#58ffb0', power: 0.5, finish: 'painted', finishes: 'chrome,brushed,painted,matte',
        size: null }, [pick('shape', 'Shape', 'bandit', 'bandit,cat')]),
  street('jacket', 'Street Jacket', 'over', 'Short and wide. A varsity jacket, a leather bomber or a racer.',
      [['Body', '#b3202c'], ['Sleeves and stripes', '#f2ede2'], ['Ribs and sign', '#1d2b52']],
      [pick('kind', 'Kind', 'varsity', 'varsity,bomber,racer'), pick('front', 'Front', 'closed', 'closed,open'),
        pick('sign', 'On the chest', 'tv', 'tv:TV,star,bubble,bolt,none'), { ...FABRIC, value: 'wool',
            options: FABRIC.options.filter((o) => o.id !== 'satin') },
        range('wide', 'How wide', 0.6), range('length', 'Length', 0.4)]),
  sewn('coat', 'Night Coat', 'over', 'A long coat with a high collar, close at the waist and heavy with folds below it.',
      { main: '#201e26', second: '#8d8b96', glow: '#4a1030'
        }, [pick('front', 'Front', 'closed', 'closed,open'), range('length', 'Length', 0.8), range('wide', 'How wide', 0.5),
          range('collar', 'Collar', 0.6),
        pick('shoulder', 'Shoulders', 'plain', 'plain,puff:Full'), { key: 'buttons', label: 'Buttons', type: 'switch', value: true }]),
  sewn('cape', 'Raven Cape', 'over', 'A cape with a hood. It lies on the shoulders, falls behind the arms and swings when you turn.',
      { main: '#1b1a20', second: '#8d8b96', glow: '#5a1236'
        }, [pick('hood', 'Hood', 'down', 'down,up,none:High collar'), range('length', 'Length', 0.95), range('wide', 'How wide', 0.5)]),
  street('baggy', 'Baggies', 'legs', 'Very wide pants, so long that they stack up on your shoes.',
      [['Main color', '#3d5f8d'], ['Thread or stripe', '#e8b04a'], ['Inside', '#a9c0da']],
      [pick('kind', 'Kind', 'jeans', 'jeans,track:Track pants'), range('wide', 'How wide', 0.6), range('stack', 'How they stack', 0.6)]),
  sewn('skirt', 'Cathedral Skirt', 'legs', 'A skirt to the floor with many folds, and a corset laced at the back.',
      { main: '#1d1a22', second: '#8d8b96', glow: '#3a0d2a', fabric: 'velvet', pattern: 'plain'
        }, [range('length', 'Length', 1), range('wide', 'How wide', 0.5), range('lace', 'How tight', 0.6)]),
  street('kicks', 'Chunky Kicks', 'feet', 'Big round sneakers with a thick sole and fat laces.',
      [['Main color', '#f4f1ea'], ['Panels', '#b3202c'], ['Sole and laces', '#ffffff']], [range('sole', 'Sole', 0.6)]),
  sewn('boots', 'Buckle Boots', 'feet', 'Tall boots with straps, buckles and a low heel.',
      { main: '#1c1a1e', second: '#a3a1ab', glow: '#2a1018', fabric: 'leather'
        }, [range('length', 'How high', 0.7), range('buckles', 'Buckles', 4, 0, 4, 1)], ['leather', 'velvet']),
  sewn('gloves', 'Night Gloves', 'hands', 'Gloves of black lace, or of thin leather.',
      { main: '#131116', second: '#a3a1ab', glow: '#131116', fabric: 'leather'
        }, [pick('kind', 'Kind', 'lace', 'lace,leather'), pick('fingers', 'Fingers', 'full', 'full,short:Open tips'),
          range('length', 'Length', 0.5)], []),
  piece('bubbles', 'Bubbles', 'effect', 'Bubbles rise around you, like our bubble mode.',
      { main: '#d8fff4', second: '#ffffff', glow: '#7dff3a', power: 0.3 }, [range('many', 'How many', 0.6)]),
  piece('aurora', 'Aurora', 'effect', 'Curtains of northern light behind you.',
      { main: '#25e08a', second: '#7a4bff', glow: '#25e08a', power: 0.6 }),
  piece('ring', 'Channel Ring', 'effect', 'A dial of light on the floor that keeps turning.',
      { main: '#58ffb0', second: '#ffffff', glow: '#58ffb0', power: 0.7 }, [pick('style', 'Style', 'dial', 'dial,ripple')]),
  piece('fish', 'School of Fish', 'effect', 'Little glossy fish swim around you as if the air was water.',
      { main: '#ff7a1a', second: '#f6fbff', glow: '#25e0c0', power: 0.2 }, [range('many', 'How many', 5, 1, 5, 1)]),
  piece('mist', 'Night Mist', 'effect', 'Violet mist around your feet. Something lives in it.',
      { main: '#7a1fc8', second: '#17121f', glow: '#a516e6', power: 0.6
      }, [pick('live', 'In the mist', 'bats', 'bats,embers,both,none:Nothing'), range('many', 'How many', 5, 1, 8, 1)]),
  piece('charge', 'Charge', 'effect', 'Light that burns along whatever you hold, or around your fist.',
      { main: '#7dff3a', second: '#ffffff', glow: '#7dff3a', power: 0.7, size: null }),
  ...more({ piece, pick, range, color }),
];
const byId = new Map(GEAR.map((g) => [g.id, g]));
const defaultsOf = (id) => Object.fromEntries(byId.get(id).choices.map((c) => [c.key, c.value]));
/** Only choices that exist, within their limits. Safe with whatever somebody else's profile says. */
function choicesOf(id, given = {}) { const out = { ...defaultsOf(id), ...(given?.style === 'gothic' ? GOTHIC[id] : null) };
    for (const c of byId.get(id).choices) { const v = given?.[c.key]; if (v === undefined) continue;
  if (c.type === 'color' ? /^#[0-9a-f]{6}$/i.test(v) : c.type === 'switch' ? typeof v === 'boolean' : c.type === 'pick' ?
      c.options.some((o) => o.id === v) : Number.isFinite(v)) out[c.key] = c.type === 'range' ? clamp(v, c.low, c.high) : v; } return out; }
/** Like "Surprise me" in Look: everything at random, colors from the list the app has. */
const surprise = (id, colors, rnd = Math.random) => Object.fromEntries(byId.get(id).choices.map((c) => [c.key,
        c.type === 'switch' ? false : c.type === 'color' ? colors[Math.floor(rnd() * colors.length)] : c.type === 'pick' ?
        c.options[Math.floor(rnd() * c.options.length)].id : c.low + Math.round(rnd() * (c.high - c.low) / c.step) * c.step]));
/** The theme that is on. get(name) gives a shared color, like getComputedStyle(document.documentElement).getPropertyValue. */
function themeOf(get) { const first = (n, other) => /#[0-9a-f]{6}/i.exec(get(n) ?? '')?.[0] ?? other;
    return { main: first('--bg', '#003a78'), second: first('--edge', '#5f8fc4'), glow: first('--select', '#c47512') }; }
const colorsOf = (built, theme) => (paint) => paint[0] === '#' ? paint : built.choices.match &&
  theme && paint in theme ? theme[paint] : built.choices[paint];
export { GOTHIC };

export { GEAR, byId, choicesOf, colorsOf, defaultsOf, surprise, themeOf };
