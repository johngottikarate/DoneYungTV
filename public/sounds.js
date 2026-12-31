// Short sounds for watching together. They're made on the spot with Web Audio, so there are no
// sound files to license.

const KEY = 'oldschool-tv-sounds';
const QUIET = 400; // a pile of messages at once makes one sound, not ten

/** [notes in Hz, seconds between them, seconds each one rings, how loud]. */
const SOUNDS = {
  message: [[880, 1318.5], 0.09, 0.28, 0.22],
  pop: [[1174.7, 1760], 0.018, 0.07, 0.2],
  reaction: [[659.3, 880, 1108.7], 0.055, 0.16, 0.16],
};

let audio = null;
let last = -Infinity;
let on = true;
try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* no storage: on, until the page closes */ }

export const soundsOn = () => on;
export function setSounds(value) {
  on = Boolean(value);
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* it still counts for now */ }
}

/** Follows the TV's own volume, and stays silent when the TV is muted. True if there was one to play. */
export function playSound(name, { volume = 0.7, muted = false } = {}) {
  const now = performance.now();
  if (!on || muted || volume <= 0 || !SOUNDS[name] || now - last < (name === 'pop' ? 40 : QUIET)) return false;
  audio ??= new AudioContext();
  last = now;
  // It takes a moment to start. Before the first key or click a browser may not allow sound at
  // all, and then this answers much later. Skip it in that case: late is worse than never.
  if (audio.state === 'running') ring(name, volume);
  else audio.resume().then(() => { if (performance.now() - now < 1000) ring(name, volume); }).catch(() => {});
  return true;
}

function ring(name, volume) {
  const [notes, gap, length, loud] = SOUNDS[name];
  notes.forEach((hz, i) => {
    const start = audio.currentTime + 0.01 + i * gap;
    const tone = audio.createOscillator();
    const level = audio.createGain();
    tone.type = 'triangle';
    tone.frequency.value = hz;
    level.gain.setValueAtTime(0.0001, start);
    level.gain.exponentialRampToValueAtTime(loud * volume, start + 0.012);
    level.gain.exponentialRampToValueAtTime(0.0001, start + length);
    tone.connect(level).connect(audio.destination);
    tone.start(start);
    tone.stop(start + length);
  });
}

/** A row for Settings, in the same shape as the others there. */
export const SOUND_SETTING = ['Chat sounds', () => (on ? 'On' : 'Off'), () => { setSounds(!on); playSound('message'); }, () => 'A short sound when a message or a reaction comes in while you watch together.'];
