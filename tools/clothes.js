// Looks for clothes that cut through each other, and for holes between them: on four people, in all the gear, while they stand and dance.
//   npm run clothes                 everybody, about two minutes
//   npm run clothes -- coat Walter  only what has all of these words in it
//   npm run clothes -- suit         every suit with everything that goes over it
//
// It prints the worst ones first. Pictures with the spots in pink go in dist/clothes. Look at the real thing before you change something:
// a collar that touches a collar counts too. How it finds them is in public/avatar/seams.js. Needs Node.js 22 or newer.
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openWindow } from '../lib/window.js';
import { SUIT_PARTS } from '../public/avatar-choices.js';
import { GEAR } from '../public/avatar/gear/gear-list.js';
import { closeChrome, connect, freePort, until, wait } from './hidden-window.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), PICTURES = join(ROOT, 'dist', 'clothes'), AT_ONCE = 3;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp' };

const WHO = ['Jack', 'Zara', 'Walter', 'Mei'], MOVES = [null, 'disco', 'wave'], TOPS = ['shirt', 'blouse', 'tee', 'long'];
const OUTFITS = [['jacket'], ['jacket:bomber'], ['jacket:racer'], ['coat'], ['coat:open'], ['cape'], ['jacket', 'baggy', 'kicks'],
  ['coat', 'baggy'], ['skirt']];
const CHOICES = { bomber: { kind: 'bomber', front: 'open' }, racer: { kind: 'racer' }, open: { front: 'open' } };
const SUITS = GEAR.filter(({ slot }) => slot === 'suit').map(({ id }) => id), PIECES = Object.keys(SUIT_PARTS);
const OVER_SUITS = [['jacket'], ['coat'], ['baggy', 'kicks'], ['jacket:open', 'baggy'], ['skirt'], ['coat:open']];
const words = process.argv.slice(2).map((word) => word.toLowerCase());
const gearOf = (outfit) => outfit.map((name) => ({ id: name.split(':')[0], choices: CHOICES[name.split(':')[1]] ?? {} }));
/** Every suit once, or with everything when you ask for suits. */
const suited = SUITS.flatMap((suit, i) => OVER_SUITS.filter((_, k) => words.includes('suit') || k === i % OVER_SUITS.length)
  .map((outfit, k) => {
    const who = WHO[(i + k) % 4], emote = MOVES[(i + k) % 3];
    const gear = [{ id: suit, choices: {}, parts: PIECES, all: PIECES }, ...gearOf(outfit)];
    return { name: `${who}, suit ${suit}, ${outfit.join(' + ')}, ${emote ?? 'standing'}`, who, top: TOPS[(i + k) % 4], gear, emote };
  }));
const all = [...WHO.flatMap((who, i) => OUTFITS.map((outfit, k) => {
  const emote = MOVES[(i + k) % 3], top = TOPS[(i + k) % 4];
  return { name: `${who}, ${top}, ${outfit.join(' + ')}, ${emote ?? 'standing'}`, who, top, gear: gearOf(outfit), emote };
})), ...suited].filter(({ name }) => words.every((word) => name.toLowerCase().includes(word)));
if (!all.length) { console.log('Nothing has all of those words in it.'); process.exit(1); }

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/') return res.setHeader('content-type', 'text/html').end('<!doctype html><title>clothes</title><body></body>');
  const file = path === '/clothes-page.js' ? join(ROOT, 'tools', 'clothes-page.js') : join(ROOT, 'public', normalize(path));
  try {
    const data = readFileSync(file);
    res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream').end(data);
  } catch { res.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise((done) => { server.on('listening', done); });
const url = `http://localhost:${server.address().port}/`;

rmSync(PICTURES, { recursive: true, force: true });
mkdirSync(PICTURES, { recursive: true });
const home = mkdtempSync(join(tmpdir(), 'clothes-')), ports = [], given = process.env.TV_BROWSER_ARGS ?? '';
/** One window does its share of the people. */
async function some(list, n) {
  const port = await freePort();
  ports.push(port);
  process.env.TV_BROWSER_ARGS = `--headless=new --mute-audio --remote-debugging-port=${port} ${given}`;
  if (!openWindow(url, join(home, String(n)))) throw new Error('There is no Chrome or Edge here.');
  const page = await connect(port, url);
  await until('the page', () => page.see("document.title === 'clothes' && document.readyState === 'complete'"));
  const work = `m.look(${JSON.stringify(list)})`;
  const answer = await page.see(`import('/clothes-page.js').then((m) => ${work}).catch((err) => String(err.stack))`);
  if (!Array.isArray(answer)) throw new Error(answer ?? page.errors.join('\n'));
  await page.picture(join(PICTURES, `worst-${n + 1}.png`));
  return answer;
}
let problem = null;
try {
  const lists = Array.from({ length: Math.min(AT_ONCE, all.length) }, (_, n) => all.filter((_, i) => i % AT_ONCE === n));
  const found = (await Promise.all(lists.map(some))).flat().sort((a, b) => b.cut + b.hole - a.cut - a.hole);
  for (const { name, cut, hole, what } of found) if (cut || hole) console.log(`${cut} mm of cuts, ${hole} mm2 of holes: ${name} (${what})`);
  const sum = (k) => found.reduce((total, one) => total + one[k], 0);
  console.log(`\nTogether: ${sum('cut')} mm of cuts and ${sum('hole')} mm2 of holes, in ${found.length} outfits. Pictures: ${PICTURES}`);
} catch (err) { problem = err; console.log(err.message); }
await Promise.all(ports.map(closeChrome));
server.close();
await wait(800);
try { rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { /* it's in the temporary folder */ }
process.exit(problem ? 1 : 0);
