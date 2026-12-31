// What's in the picture: one of our own videos, a friend's stream, YouTube or Twitch, or the test card.

import { inPlayer } from './episodes.js';
import { esc } from './html.js';
import { demo, internet } from './lineup.js';
import { searchAfter, setNotice, stopSearching } from './notice.js';
import { current, playing, setPlaying } from './on-now.js';
import { screen } from './open-screen.js';
import { $, paint } from './page.js';
import { mayFinish, nowPlaying } from './schedule.js';
import { now } from './time.js';

const CANNOT_SHOW = 'This program cannot be shown. (721)';
const WRONG_FORMAT = 'The browser could not play this file. It needs to be an mp4 with H.264 video and AAC audio.';
const NO_DRIVE = 'This one is in our Google Drive folder. Drive did not answer, or the video is not an mp4 with H.264 and AAC.';
const NO_ANSWER = 'It streams from the web, and the site did not answer. Check your internet connection.';
const STREAM_FAILED = {
  full: ['This stream is full.', 'Too many people are watching already. Try again later.'],
  gone: ['This station is off the air.', 'The stream has ended.'],
  lost: ['The stream does not come through.', 'Change the channel and come back to try again.'],
};

/** Why there's nothing to watch here. */
function hint() {
  if (internet.mode === 'offline') {
    return 'Offline mode plays the videos on this PC, and there are none yet. Add mp4s to the media folder.';
  }
  if (demo) return `Demo station. Add mp4s to media/${current.number} ${current.name}/ to go live.`;
  return "No episodes yet. Add mp4s to this station's folder in media/.";
}

/**
 * `web` plays YouTube and Twitch (web-player.js), `goLive` what friends send (golive.js), and `sound` is asked when
 * the browser doesn't let us start (first-sound.js). `me()` is this TV's id. `isIdle()` is true during the idle
 * screen, and `changed()` is called when there's something else on.
 */
export function createPlayer(video, { web, goLive, sound, me, isIdle, changed }) {
  const [picture, testcard] = ['picture', 'testcard'].map($);
  let friendsStream = null; // the stream of a friend that's on, or your own

  function empty() {
    video.removeAttribute('src');
    video.load();
  }
  function startVideo() {
    if (isIdle()) return; // it starts when that ends
    video.play().catch((err) => { if (err.name === 'NotAllowedError') sound.refused(startVideo); });
  }

  // ---- putting something on ----

  /** `live` is on the guide's clock. `joined` is when someone else started it, and we keep up with them. */
  function play(airing, live = true, joined = false) {
    setPlaying(airing && { ...airing, live, joined });
    setTimeout(changed);
    web.fit();
    stopSearching();
    setNotice(null);
    testcard.hidden = true;
    $('pig-channel').textContent = current.number;
    const episode = airing?.episode;
    if (episode?.live) return playFriend(episode);
    stopFriend();
    if (inPlayer(episode)) {
      empty();
      picture.classList.remove('tuning');
      return web.play(airing, live || joined);
    }
    web.stop();
    if (!episode?.src) return showTestCard(episode);
    picture.classList.add('tuning'); // black until the first frame is ready
    searchAfter(2500);
    video.src = episode.src;
  }
  const playLive = () => play(nowPlaying(current, now()));

  function playFriend({ live: from, stream }) {
    if (friendsStream === stream) return; // a new block in the guide, but the same stream
    stopFriend();
    web.stop();
    empty();
    picture.classList.add('tuning');
    searchAfter(2500);
    friendsStream = stream;
    if (from === me()) showStream(from, new MediaStream(goLive.media.getVideoTracks())); // you hear it from the window itself
    else goLive.watch(from, stream);
  }
  function stopFriend() {
    if (!friendsStream) return;
    friendsStream = null;
    goLive.leave();
    video.srcObject = null;
  }
  function showStream(from, stream) {
    if (playing?.episode.live !== from || video.srcObject === stream) return;
    video.srcObject = stream;
  }
  function showTestCard(episode) {
    empty();
    picture.classList.remove('tuning');
    testcard.hidden = false;
    paint(testcard, `<div><b>${esc(episode?.show ?? 'Off the air')}</b><small>${esc(hint())}</small></div>`);
  }

  // ---- what our own video says ----

  video.addEventListener('loadedmetadata', () => {
    if (!video.srcObject && (playing?.live || playing?.joined)) {
      video.currentTime = Math.min(Math.max(0, now() - playing.start), Math.max(0, video.duration - 0.2));
    }
    startVideo();
  });
  video.addEventListener('playing', () => {
    stopSearching();
    // Sound but no picture: the browser knows the audio format and not the video one.
    if (video.videoWidth) setNotice(null); else setNotice(CANNOT_SHOW, WRONG_FORMAT);
    picture.classList.remove('tuning');
  });
  video.addEventListener('error', () => {
    if (!video.getAttribute('src')) return;
    stopSearching();
    const { cloud, src } = playing?.episode ?? {};
    if (cloud && video.error?.code !== MediaError.MEDIA_ERR_DECODE) return setNotice(CANNOT_SHOW, NO_DRIVE);
    setNotice(CANNOT_SHOW, /^https:/.test(src) ? NO_ANSWER : WRONG_FORMAT);
  });
  video.addEventListener('ended', () => { if (playing && !playing.live) playLive(); });

  // ---- the clock ----

  /** On to the next program, unless a YouTube video needs a bit longer than the guide says. */
  function nextProgram() {
    if (!playing?.live || now() < playing.end) return;
    if (playing.episode.youtubeVideo && mayFinish(web.spot()?.left, now() - playing.end)) return;
    playLive();
  }
  /** Catches up after the computer slept or the stream stalled. */
  function catchUp(slack) {
    if (video.srcObject || !(playing?.live || playing?.joined)) return;
    if (video.readyState <= 2 || video.seeking || video.ended) return;
    const expected = now() - playing.start;
    if (Math.abs(video.currentTime - expected) > slack && expected < video.duration - 1) video.currentTime = expected;
  }

  return {
    play,
    playLive,
    startVideo,
    showStream,
    /** Why a friend's stream won't come: 'full', 'gone' or 'lost'. */
    streamFailed(from, why) {
      if (playing?.episode.live !== from) return;
      stopSearching();
      setNotice(...STREAM_FAILED[why]);
    },
    /** The TV goes off. */
    stop() {
      stopSearching();
      web.stop();
      stopFriend();
      empty();
    },
    /** For the idle screen. */
    pause() {
      web.fit(); // pauses it
      video.pause();
    },
    /** Back after `away` seconds. What's live goes on at live, and your own episode where it stopped. */
    goOn(away) {
      if (inPlayer(playing?.episode) && (playing.live || playing.joined) && away > 5) {
        web.stop();
        if (playing.live) playLive();
        else play(playing, false, true);
      } else {
        web.fit();
        if (video.srcObject || video.getAttribute('src')) startVideo();
      }
    },
    /** You pressed something, so a video that stands still may start. */
    wake() {
      if (video.paused && playing?.episode.src && video.readyState > 1 && !video.ended) video.play().catch(() => {});
      web.fit();
    },
    /** Keeps us on the clock. `slack` is how many seconds a video may be off. */
    tick(slack) {
      nextProgram();
      catchUp(slack);
    },
    /** True while you really see a program, and not a test card, a message or something that still loads. */
    isOn() {
      const episode = playing?.episode;
      if (inPlayer(episode)) return web.isOn();
      return Boolean(episode?.src) && !video.paused && video.readyState > 2;
    },

    // ---- for staying in sync (sync.js) ----

    /** Where we are in what's on. Null when it isn't something to keep in step with. */
    spot() {
      if (screen === 'off' || !playing) return null;
      const { id, src, youtube: stream, youtubeVideo } = playing.episode;
      if (stream || youtubeVideo) {
        const at = web.spot();
        return at && { ...at, key: stream ? `youtube ${stream}` : id, file: !stream };
      }
      if (!src || video.readyState <= 2) return null;
      return { key: id, at: video.currentTime, playing: !video.paused && !video.seeking && !video.ended, file: true };
    },
    jump(seconds) {
      if (playing?.episode.youtubeVideo) web.jump(seconds);
      else video.currentTime = Math.max(0, Math.min(video.currentTime + seconds, video.duration - 0.2));
    },
    slow: web.slow,
    again: web.again,
    steady: web.steady,
  };
}
