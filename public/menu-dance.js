// How the bubble of the main menu dances. On every beat it's pressed flat and wide, with its bottom staying where it is, and
// it turns around once every two beats. Elijah saw a dance like this in the Minecraft mod Friends' Wine.

import { turn, turnBy } from './menu-ball.js';
import { settings } from './settings.js';

export const MOVES = { spin: 'Squash and spin', squash: 'Only squash' };
const FLAT = 0.5; //     how much lower it gets, and how much wider
const DOWN = 6 / 11; //  the part of a beat it goes down in. Up again is a bit quicker
const AFTER = 0.15; //   beats. It's flattest this long after the drum, because you see it later than it starts
const ROUND = 2 * Math.PI;

const soft = (x) => x * x * (3 - 2 * x);

/** 0 is as round as ever and 1 as flat as it gets, this many beats into the song. */
export function squashAt(beats) {
  const at = (((beats - AFTER + DOWN) % 1) + 1) % 1;
  return soft(at < DOWN ? at / DOWN : (1 - at) / (1 - DOWN));
}

export function createDance() {
  let much = 0; //   goes to 1 when it starts to dance, and back to 0
  let flat = 0;
  let angle = 0; //  how far around it is, in radians

  return {
    get on() { return much > 0.001; },
    /** `beats` is null when there's no song. `calm` is for who doesn't want much to move. */
    step(seconds, beats, { length = 0.5, calm = false } = {}) {
      const dances = beats != null;
      much += ((dances ? (calm ? 0.3 : 1) : 0) - much) * Math.min(1, seconds * 7);
      if (dances) flat = squashAt(beats);
      const spins = dances && !calm && settings.menuMoves !== 'squash';
      if (spins) angle += (seconds * ROUND) / (2 * length);
      // Where it should be. The song can jump, when it starts again, and then the bubble catches up bit by bit.
      const to = spins ? (beats / 2) * ROUND : 0;
      const off = (((to - angle) % ROUND) + 1.5 * ROUND) % ROUND - ROUND / 2;
      angle += off * Math.min(1, seconds * 6);
      if (!dances && much < 0.001) [much, angle, flat] = [0, 0, 0];
    },
    /** The ball as you see it while it dances. The ball itself doesn't know, so picking an app works like always. */
    of(ball) {
      const down = FLAT * flat * much;
      const [xx, yy, ...more] = ball.shape;
      return {
        turn: turnBy(turn([0, -angle, 0]), ball.turn),
        shape: [xx + down, yy - down, ...more],
        sink: down,
      };
    },
  };
}
