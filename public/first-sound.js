// Browsers don't let a page make sound until you press or click something. So the TV starts with
// sound where that's allowed, and otherwise starts silent and turns the sound on at the first key or click.

const NOT_A_PRESS = ['Escape', 'Shift', 'Control', 'Alt', 'Meta'];

/** `allowed()` is called when that first key or click came, and `say(text, ms)` shows a message. */
export function createFirstSound(video, { allowed, say }) {
  let silenced = false; // by us, and not with the mute button
  let allowedAt = -Infinity;

  /** The browser said no. `again()` starts the picture again, now without sound. */
  function refused(again) {
    if (video.muted) return say('Press any key to start the picture', 6000);
    silenced = video.muted = true;
    again();
    say('Press any key for sound', 6000);
  }
  function unmute() { silenced = video.muted = false; }
  function allow() {
    if (!silenced) return;
    unmute();
    allowedAt = performance.now();
    allowed();
  }
  // Capture, so the sound is on before the key or click does its own job.
  addEventListener('keydown', (e) => { if (!NOT_A_PRESS.includes(e.key)) allow(); }, true);
  addEventListener('click', allow, true);

  return {
    refused,
    unmute,
    allow,
    /** True if this same press just turned the sound on. */
    justAllowed: () => performance.now() - allowedAt <= 300,
  };
}
