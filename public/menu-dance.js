// How the bubble of the main menu dances. Every dance is a pose for a place in the beat, so a new one is a few lines in MOVES.
// "Squash and spin" is the one Elijah saw in the Minecraft mod Friends' Wine.

import { turn, turnBy } from './menu-ball.js';
import { settings } from './settings.js';

const DOWN = 6 / 11; //  the part of a beat it goes down in. Up again is a bit quicker
const AFTER = 0.15; //   beats. It's flattest this long after the drum, because you see it later than it starts
const ROUND = 2 * Math.PI;
const CALMS = 6; //      how quickly it gets from one dance to another, or back to rest
const JUMPS = 0.3; //    beats. If the song is this far from where it should be, it started again
const SHAKES = 5.5; //   times a beat, with the bass
const MIXED = 16; //     beats of each dance, in the mix

const soft = (x) => x * x * (3 - 2 * x);
const part = (x) => ((x % 1) + 1) % 1;

/** 0 is as round as ever and 1 as flat as it gets, this many beats into the song. */
export function squashAt(beats) {
  const at = part(beats - AFTER + DOWN);
  return soft(at < DOWN ? at / DOWN : (1 - at) / (1 - DOWN));
}
/** 1 on a beat and -1 on the next one. */
const sides = (beats) => Math.cos(Math.PI * (beats - AFTER));

/** In the air between two beats, and flat where it lands. It's smaller, so there's room above it. */
function jump(beats) {
  const at = part(beats - AFTER);
  const air = at > 0.16 && at < 0.84 ? Math.sin((Math.PI * (at - 0.16)) / 0.68) : 0;
  const lands = soft(Math.max(0, 1 - Math.min(at, 1 - at) / 0.26));
  return { down: 0.42 * lands - 0.04 * air, up: 0.34 * air - 0.3, big: -0.12 };
}

/** Stays where it is, and shakes as hard as the bass is right now. Without bass it's still. */
function shake(beats, bass) {
  const fast = ROUND * beats * SHAKES;
  const wide = 0.06 * bass * Math.sin(fast);
  return { down: wide, up: wide, lean: 0.05 * bass * Math.cos(fast * 0.83), big: 0.08 * bass - 0.13 };
}

/**
 * What a dance does, this many beats into the song, and with this much bass right now (0 to 1). All of it can be left out:
 * - down: how much lower and wider it is, with its bottom in place. Under 0 it's taller
 * - up: how far off its place it is
 * - lean: how far it leans to the right, and big: how much bigger it is
 * Its top never gets higher than it is at rest: the dancer on it needs the room above (menu-dancer.js).
 * - x, y, z: how far it's turned, in radians: over its front, around like a top, and like a wheel
 */
export const MOVES = {
  spin: ['Squash and spin', (b) => ({ down: 0.5 * squashAt(b), y: (b / 2) * ROUND })],
  squash: ['Only squash', (b) => ({ down: 0.5 * squashAt(b) })],
  jump: ['Jump', jump],
  sway: ['Sway', (b) => ({ down: 0.14 * squashAt(b), lean: 0.26 * sides(b), z: -0.3 * sides(b) })],
  twist: ['Twist', (b) => ({ down: 0.24 * squashAt(b), y: 0.95 * sides(b) })],
  nod: ['Headbang', (b) => ({ down: 0.2 * squashAt(b), x: 0.7 * squashAt(b) })],
  jelly: ['Jelly', (b) => ({ down: sides(b) * (sides(b) > 0 ? 0.42 : 0.12), up: 0.18 * Math.min(0, sides(b)), big: -0.06 })],
  heart: ['Heartbeat', (b) => ({ big: 0.22 * squashAt(b) - 0.22 })],
  wheel: ['Cartwheel', (b) => ({ down: 0.26 * squashAt(b), z: -(b / 4) * ROUND })],
  tumble: ['Tumble', (b) => ({ down: 0.26 * squashAt(b), x: (b / 4) * ROUND })],
  bass: ['Bass', shake],
  mix: ['Mix it up', null], // see MIX
};
const MIX = ['spin', 'jump', 'sway', 'heart', 'twist', 'wheel', 'nod', 'jelly', 'bass', 'tumble'];
export const PACES = { half: ['Half', 0.5], normal: ['Normal', 1], double: ['Double', 2] };
export const MIGHTS = { soft: ['Soft', 0.55], normal: ['Normal', 1], wild: ['Wild', 1.3] };
/** The one you picked, or else the normal one. */
const idOf = (all, id, normal) => (Object.hasOwn(all, id ?? '') ? id : normal);
const picked = (all, id) => all[idOf(all, id, 'normal')][1];
/** The dance at this moment. In the mix that's another one after a while. */
function moveAt(beats) {
  const id = idOf(MOVES, settings.menuMoves, 'spin');
  return id === 'mix' ? MIX[Math.floor(Math.max(0, beats) / MIXED) % MIX.length] : id;
}

const TURNS = ['x', 'y', 'z'];
const PARTS = ['down', 'up', 'lean', 'big', ...TURNS];
const REST = Object.fromEntries(PARTS.map((one) => [one, 0]));
const WHOLE = new Set(['spin', 'wheel', 'tumble']); // these go all the way around, and stronger isn't further

/** The same turn, the short way around. */
const shortest = (far) => far - Math.round(far / ROUND) * ROUND;

export function createDance() {
  let shown = REST; // what you see: where the dance is, and a part of where it came from
  let from = REST; //  for its turns that's how far they still have to go, because the dance turns on meanwhile
  let old = 0; //      how big that part is. It goes from 1 to 0
  let at = null; //    how far into the dance it is, in beats. Null when it doesn't dance
  let move = '';

  /** Where the dance wants it. */
  function pose(calm, bass) {
    if (at == null) return REST;
    const might = picked(MIGHTS, settings.menuMight) * (calm ? 0.3 : 1);
    const id = moveAt(at);
    const now = MOVES[id][1](at, bass);
    return Object.fromEntries(PARTS.map((key) => {
      if (TURNS.includes(key)) return [key, calm ? 0 : (now[key] ?? 0) * (WHOLE.has(id) ? 1 : might)];
      return [key, (now[key] ?? 0) * might];
    }));
  }

  return {
    get on() { return at != null || shown !== REST; },
    /** `beats` is null when there's no song. `calm` is for who doesn't want much to move. */
    step(seconds, beats, { length = 0.5, calm = false, bass = 0 } = {}) {
      const pace = picked(PACES, settings.menuPace);
      const to = beats == null ? null : beats * pace;
      const should = at == null ? null : at + (seconds / length) * pace;
      const goesOn = to != null && should != null && Math.abs(to - should) < JUMPS;
      // The clock of the song goes in little steps, and this doesn't.
      at = goesOn ? should + (to - should) * Math.min(1, seconds * 8) : to;

      const wants = pose(calm, bass);
      const now = [to != null, moveAt(at ?? 0), pace, settings.menuMight, calm].join();
      if (now !== move || (to != null && !goesOn)) {
        from = Object.fromEntries(PARTS.map((key) => [key, TURNS.includes(key) ? shortest(shown[key] - wants[key]) : shown[key]]));
        old = 1;
      }
      move = now;
      old *= Math.exp(-seconds * CALMS);
      if (at == null && old < 0.001) shown = REST;
      else shown = Object.fromEntries(PARTS.map((key) => [key, wants[key] * (TURNS.includes(key) ? 1 : 1 - old) + from[key] * old]));
    },
    /** The ball as you see it while it dances. The ball itself doesn't know, so picking an app works like always. */
    of(ball) {
      const { down, up, lean, big, x, y, z } = shown;
      const [xx, yy, zz, xy, ...more] = ball.shape;
      const turns = turnBy(turn([0, 0, z]), turnBy(turn([x, 0, 0]), turn([0, -y, 0])));
      return {
        turn: turnBy(turns, ball.turn),
        shape: [xx + down + big, yy - down + big, zz + big, xy + lean, ...more],
        sink: down - up,
      };
    },
  };
}
