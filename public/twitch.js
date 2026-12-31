// Shows a Twitch stream in Twitch's own player. Nothing is downloaded or re-hosted.
// https://dev.twitch.tv/docs/embed/video-and-clips/
// It has the same functions as youtube.js, so app.js can use either one.

export function createTwitch(box, on) {
  let api = null; //    Twitch's player script, fetched the first time a Twitch station is tuned
  let player = null;
  let ready = false;
  let current = null; // name of the Twitch channel being shown
  let sound = { volume: 0.7, muted: false };

  const load = () => (api ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://player.twitch.tv/js/embed/v1.js';
    script.onload = () => resolve(window.Twitch);
    script.onerror = () => { api = null; script.remove(); reject(new Error('Twitch did not answer')); };
    document.head.append(script);
  }));

  function applySound() {
    if (!ready) return;
    player.setVolume(sound.volume);
    player.setMuted(sound.muted);
  }

  function stop() {
    if (current === null) return; // the box may be showing YouTube
    current = null;
    ready = false;
    player = null;
    box.replaceChildren();
    box.hidden = true;
  }

  async function play(name) {
    if (name === current) return;
    stop();
    current = name;
    try {
      const Twitch = await load();
      if (current !== name) return;
      const spot = document.createElement('div');
      spot.id = 'twitch-player';
      box.replaceChildren(spot);
      box.hidden = false;
      const mine = new Twitch.Player(spot.id, {
        channel: name,
        parent: [location.hostname],
        width: '100%',
        height: '100%',
        autoplay: true,
        muted: sound.muted,
        controls: false,
      });
      player = mine;
      const when = (event, fn) => mine.addEventListener(event, () => { if (player === mine) fn(); }); // ignore a player we already left
      when(Twitch.Player.READY, () => { ready = true; applySound(); on.ready(); });
      when(Twitch.Player.PLAYBACK_BLOCKED, () => on.blocked());
      when(Twitch.Player.OFFLINE, () => on.ended());
    } catch {
      if (current === name) on.error(null);
    }
  }

  return {
    play,
    stop,
    showing: (name) => name != null && name === current,
    resume() { if (ready && player.isPaused()) player.play(); },
    pause() { if (ready) player.pause(); },
    clicked() { if (ready) player.play(); },
    setSound(volume, muted) {
      sound = { volume, muted };
      applySound();
    },
    // Twitch can't say where in a live stream it is, so sync.js leaves these alone.
    spot: () => null,
    slow() {},
    steady() {},
    jump() {},
    again() {},
  };
}
