// Shows a YouTube live stream or an ordinary video in YouTube's own player. Nothing is downloaded or re-hosted.
// https://developers.google.com/youtube/iframe_api_reference

export function createYouTube(box, on) {
  let api = null; //    YouTube's player script, fetched the first time a YouTube station is tuned
  let player = null;
  let ready = false;
  let current = null; // id of the video being shown
  let live = true; //    false for an ordinary video, which has a beginning and an end
  let sound = { volume: 0.7, muted: false };
  let clickedAt = -Infinity;
  let last = null; //    which call of play() counts
  let slower; //        timer that runs while we play slower for sync.js

  const load = () => (api ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => { api = null; script.remove(); reject(new Error('YouTube did not answer')); };
    document.head.append(script);
  }));

  function applySound() {
    if (!ready) return;
    player.setVolume(Math.round(sound.volume * 100));
    if (sound.muted || !sound.volume) player.mute(); else player.unMute(); // at 0 YouTube would go on at 5%
  }

  /** Back to normal speed. */
  function steady() {
    if (slower === undefined) return;
    clearTimeout(slower);
    slower = undefined;
    if (ready) player.setPlaybackRate(1);
  }

  function stop() {
    if (current === null) return; // the box may be showing Twitch
    steady();
    current = null;
    last = null;
    ready = false;
    player?.destroy();
    player = null;
    box.replaceChildren();
    box.hidden = true;
  }

  /** `from` is for an ordinary video: how many seconds in it starts. Leave it out for a live stream. */
  async function play(id, from = null) {
    if (id === current && live && from === null) return;
    stop();
    current = id;
    live = from === null;
    const turn = {};
    last = turn;
    const mine = (fn) => (event) => { if (last === turn) fn(event); }; // ignore a player we already left
    try {
      const YT = await load();
      if (last !== turn) return;
      const spot = document.createElement('div');
      box.replaceChildren(spot);
      box.hidden = false;
      player = new YT.Player(spot, {
        videoId: id,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, ...(from > 0 && { start: Math.floor(from) }) },
        events: {
          onReady: mine(() => { ready = true; applySound(); player.playVideo(); on.ready(); }),
          onStateChange: mine((e) => {
            if (e.data === YT.PlayerState.ENDED) on.ended();
            if (e.data === YT.PlayerState.PAUSED && performance.now() - clickedAt < 1500) player.playVideo();
          }),
          onError: mine((e) => on.error(e.data)),
          onAutoplayBlocked: mine(() => on.blocked()),
        },
      });
    } catch {
      if (last === turn) on.error(null);
    }
  }

  return {
    play,
    stop,
    showing: (id) => id != null && id === current && live,
    resume() { if (ready) player.playVideo(); },
    pause() {
      clickedAt = -Infinity;
      if (ready) player.pauseVideo();
    },
    /** Someone clicked the player. That pauses it, now or in a moment, and a TV channel doesn't pause. */
    clicked() {
      clickedAt = performance.now();
      if (ready) player.playVideo();
    },
    setSound(volume, muted) {
      sound = { volume, muted };
      applySound();
    },

    // For watching at the same moment (sync.js).
    /** How far in the stream we are, in seconds, or null if there is no answer. */
    spot() {
      const at = ready ? player.getCurrentTime() : null;
      if (!Number.isFinite(at)) return null;
      const playing = player.getPlayerState() === window.YT.PlayerState.PLAYING;
      return { at, left: player.getDuration() - at, playing };
    },
    slow(speed, seconds) {
      steady();
      if (!ready) return;
      player.setPlaybackRate(speed);
      slower = setTimeout(steady, seconds * 1000);
    },
    steady,
    /** Moves an ordinary video. */
    jump(by) { if (ready && !live) player.seekTo(Math.max(0, player.getCurrentTime() + by), true); },
    /** Starts the stream again, which puts it back at live. */
    again() {
      const id = current;
      if (!id) return;
      stop();
      play(id);
    },
  };
}
