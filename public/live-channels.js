// A friend who shares their screen is a channel of its own, for as long as it lasts. And so are you.
// The connections behind it are in golive.js.

import { createLiveStations } from './golive.js';
import { addStreams, internet, lineup, stations } from './lineup.js';
import { current, previous, setCurrent } from './on-now.js';
import { screen, show } from './open-screen.js';
import { friends } from './saved-people.js';
import { settings } from './settings.js';
import { toast } from './toast.js';

/**
 * `channelsChanged()` is called when there's a channel more or less, and `carryOn()` when the stream you
 * were watching is over and you're on another channel.
 */
export function createLiveChannels({ together, goLive, tune, openPanel, channelsChanged, carryOn }) {
  const stationsFor = createLiveStations();
  let stopAsked = 0;

  const liveFriends = () => together.others().filter((p) => p.live && (p.direct || goLive.watching === p.id));

  /** Adds the channel of everyone who is live, and takes away the others. True if that changed something. */
  function add() {
    const { id: live } = goLive;
    const us = live && together.me ? [{ id: together.me, name: settings.name, live, mine: true }] : [];
    return addStreams(stationsFor([...us, ...liveFriends()], (number) => lineup.some((s) => s.number === number)));
  }

  function update() {
    if (!add() || !current || screen === 'off') return;
    channelsChanged();
    if (!current.stream || stations.includes(current)) return;
    const gone = current;
    const withNumber = (number) => stations.find((s) => s.number === number);
    setCurrent(withNumber(gone.number) ?? withNumber(previous) ?? stations[0]);
    if (!current.stream) {
      const ours = gone.episodes[0].live === together.me;
      toast(ours ? 'You stopped streaming' : `${gone.who} stopped streaming`, 5000);
    }
    carryOn();
  }

  async function start() {
    if (!settings.name) {
      openPanel();
      return toast("Pick a username first, so friends can see that it's you", 5000);
    }
    if (internet.mode === 'offline' || !together.me) return toast('Going live needs the internet and the shared folder', 5000);
    if (!friends.ids().length) return toast('Add a friend first. Press A', 5000);
    if (!await goLive.start()) return toast("Nothing was picked, so you're not live", 4000);
    show('tv');
    tune(stations.find((s) => s.stream === goLive.id));
    toast(goLive.media.getAudioTracks().length
      ? "You're live. Your friends can watch now"
      : "You're live, but without sound. To share it, stop and turn on the sound where you pick", 7000);
  }

  setInterval(() => {
    if (goLive.id && (screen === 'off' || !settings.name || internet.mode === 'offline')) goLive.stop();
  }, 1000);

  return {
    friends: liveFriends,
    add,
    update,
    /** On to the channel of a friend who is live. */
    watch(p) {
      const station = stations.find((s) => s.episodes[0]?.live === p.id);
      if (!station) return toast(`Still connecting to ${p.name}. Try again in a moment`, 4000);
      if (screen !== 'tv') show('tv');
      tune(station);
    },
    /** The L key and the button in the guide. Stopping asks once more, because people are watching. */
    press() {
      if (!goLive.id) return start();
      if (Date.now() - stopAsked < 5000) return goLive.stop();
      stopAsked = Date.now();
      toast("You're live. Press L again to stop", 5000);
    },
  };
}
