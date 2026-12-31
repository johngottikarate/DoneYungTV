// Which key on the keyboard is which button of the remote.

const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', PageUp: 'page-up', PageDown: 'page-down',
  Enter: 'select', ' ': 'select', Escape: 'exit', Backspace: 'exit',
  // screens
  g: 'guide', i: 'info', e: 'episodes', c: 'category', b: 'ondemand', x: 'mail', a: 'friends', u: 'profile',
  t: 'settings', z: 'size', q: 'menu', Home: 'menu',
  // the TV itself
  o: 'power', p: 'previous', f: 'fullscreen', v: 'format', s: 'scanlines', d: 'update',
  m: 'mute', '+': 'louder', '=': 'louder', '-': 'quieter', _: 'quieter',
  // friends
  w: 'together', j: 'join', n: 'decline', k: 'sync', l: 'live', r: 'react', y: 'rate', h: 'favorite',
};

/** The button for a key, like 'guide' or '7'. Undefined for a key that does nothing here. */
export const keyOf = ({ key }) => (/^\d$/.test(key) ? key : KEYS[key] ?? KEYS[key.toLowerCase()]);
