// What the TV does while it starts. Every line on the startup screen is a real check:
// nothing here waits just for show.
import { airings } from '../public/schedule.js';
import { webShows } from './links.js';

const WAIT = 12000; // slow answers finish in the background after this

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const atMost = (promise, ms) => {
  let timer;
  const late = new Promise((done) => { timer = setTimeout(done, ms, 'late'); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
};

/**
 * Steps end as ok, warn (worked, but something needs a look) or skip.
 * `parts` are the things being started; see server.js.
 */
export function createStartup(parts, changed = () => {}) {
  const { settings, net, live, links, synopses, scan, cloud, cloudShortcut, update, shortcut, wait = WAIT } = parts;
  let state = { running: false, done: false, mode: null, steps: [] };
  let run = null;

  const labels = {
    internet: 'Internet connection', update: 'Newest version', shortcut: 'Desktop shortcut', videos: 'Videos on this PC', cloud: 'Shared cloud videos',
    shows: 'Shows from web links', streams: 'YouTube live streams', synopses: 'Episode descriptions', guide: 'Program guide',
  };

  async function step(id, work) {
    const line = state.steps.find((s) => s.id === id);
    const say = (text) => { line.text = text; changed(state); };
    line.state = 'busy';
    say('');
    try {
      const [result, text] = await work(line, say);
      line.state = result;
      say(text);
    } catch (err) {
      line.state = 'warn';
      say(err.message);
    }
  }

  async function all() {
    const wanted = Object.keys(labels).filter((id) => id !== 'shortcut' || shortcut);
    state = { running: true, done: false, mode: null, steps: wanted.map((id) => ({ id, label: labels[id], state: 'wait', text: '', items: [] })) };
    changed(state);

    await step('internet', async () => {
      if (settings.offline) return ['skip', 'Offline mode is on in Settings'];
      return (await net.check()) ? ['ok', 'This PC is online'] : ['warn', 'This PC is offline'];
    });
    const offline = settings.offline || !net.online;
    state.mode = offline ? 'offline' : 'online';
    const online = (work) => (offline ? () => ['skip', 'Not needed offline'] : work);

    // Before the rest, because a new version restarts the server.
    await step('update', online(() => update()));

    let stations = [];
    await Promise.all([
      shortcut && step('shortcut', shortcut),
      (async () => {
        await step('videos', async () => {
          const found = await scan();
          stations = found.stations;
          const count = stations.flatMap((s) => s.episodes).filter((e) => e.src.startsWith('/file/') && !e.cloud).length;
          return [found.warnings.length ? 'warn' : 'ok', [count ? plural(count, 'video') : 'None yet', found.warnings.length && `${plural(found.warnings.length, 'file')} skipped`].filter(Boolean).join(', ')];
        });
        await step('cloud', online(async (line, say) => {
          const progress = setInterval(() => { if (cloud.status.reading) say(`Reading ${plural(cloud.status.reading, 'new video')}`); }, 500);
          let late;
          try { late = await atMost(cloud.settled(), wait) === 'late'; } finally { clearInterval(progress); }
          const { drive, found, videos, unnumbered } = cloud.status;
          if (!found && late) return ['warn', 'Google Drive is slow to answer. Still trying'];
          if (!found) return drive ? ['warn', 'Google Drive has no "Oldschool TV" folder'] : ['skip', 'Google Drive is not set up'];
          stations = (await scan()).stations;
          const added = await cloudShortcut?.(cloud.folder).catch(() => false);
          const notes = [plural(videos, 'video'), late && 'still reading the rest', unnumbered && `${plural(unnumbered, 'folder')} without a channel number`, added && 'folder added to your desktop'];
          return [unnumbered ? 'warn' : 'ok', notes.filter(Boolean).join(', ')];
        }));
        await Promise.all([
          step('shows', online(async (line, say) => {
            const total = webShows(stations).length;
            if (!total) return ['skip', 'None added'];
            let asked = 0;
            const gone = [];
            const work = links.recheck(stations, (e, ok) => {
              asked++;
              if (ok === false) gone.push(e.title || e.show);
              if (line.state === 'busy') say(`${asked} of ${total}`);
            });
            work.catch(() => {});
            if (await atMost(work, wait) === 'late') return ['ok', `${asked} of ${total} checked, the rest continue`];
            return gone.length ? ['warn', `${total - gone.length} of ${total} ready. Gone: ${gone.join(', ')}`] : ['ok', `All ${total} ready`];
          })),
          step('streams', online(async (line, say) => {
            line.items = live.streams(stations).map(({ name }) => ({ name, state: 'busy' }));
            say(plural(line.items.length, 'stream'));
            await live.recheck(stations, (name, on) => { line.items.find((i) => i.name === name && i.state === 'busy').state = on ? 'on' : 'off'; changed(state); });
            return ['ok', `${line.items.filter((i) => i.state === 'on').length} of ${line.items.length} online`];
          })),
          step('synopses', online(async () => {
            const late = await atMost(synopses.refresh(stations), wait) === 'late';
            await synopses.apply(stations);
            const list = stations.flatMap((s) => s.episodes);
            return ['ok', late ? 'Still looking in the background' : `${list.filter((e) => e.description).length} of ${list.length} found`];
          })),
        ]);
      })(),
    ]);

    await step('guide', async () => {
      const { stations: list } = await scan.lineup();
      const from = Date.now() / 1000;
      const programs = list.reduce((n, s) => n + airings(s, from, from + 86400).length, 0);
      return programs ? ['ok', `${plural(list.length, 'channel')}, ${plural(programs, 'program')} in 24 hours`] : ['warn', offline ? 'Nothing to play offline yet' : 'Nothing to play yet'];
    });
    state.running = false;
    state.done = true;
    changed(state);
  }

  return {
    get state() { return state; },
    /** Starts the checks, unless they are already running. */
    start: () => run ??= all().finally(() => { run = null; }),
  };
}
