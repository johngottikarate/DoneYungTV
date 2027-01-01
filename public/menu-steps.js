// What the dancer's feet do to the ball of the main menu: it gives way under them like a soft bubble, and the mark they
// leave comes back up slowly. Here is how deep it is, and menu-shader.js draws the ball with it.

export const MARKS = 40; // places next to each other on top of the ball, from left to right
const REACH = 0.5; //       how far to each side they go, next to how big the ball is
const PRESSES = 45; //      how quickly it goes down under a foot
const LEAVES = 6; //        and back up when the foot is gone. Slower, so you see where they stood
const SKIRT = 0.07; //      how far next to a foot it still goes down, next to how big the ball is

/** How deep it is between the marks: a smooth line along them. `at` is 0 at the first one. The shader does the same. */
function between(marks, at) {
  if (!(at > 1 && at < MARKS - 2)) return 0;
  const i = Math.floor(at);
  const f = at - i;
  const much = [(1 - f) ** 3, 3 * f ** 3 - 6 * f ** 2 + 4, -3 * f ** 3 + 3 * f ** 2 + 3 * f + 1, f ** 3];
  return much.reduce((sum, part, nr) => sum + part * marks[i - 1 + nr], 0) / 6;
}

export function createSteps() {
  const marks = new Float32Array(MARKS);
  let reach = 1;
  return {
    /** For the shader. Both are next to half of the window's short side. */
    marks,
    get reach() { return reach; },
    /** `feet` are [x, how deep] of what touches the ball, from its middle, and `zoom` is how big the ball is. */
    step(seconds, feet, zoom) {
      reach = REACH * zoom;
      const apart = (2 * reach) / (MARKS - 1);
      for (let i = 3; i < MARKS - 3; i++) { // it's always flat at both ends
        let deep = 0;
        for (const [x, push] of feet) {
          const off = Math.max(0, Math.abs(i * apart - reach - x) - apart) / (SKIRT * zoom);
          if (off < 1) deep = Math.max(deep, push * (1 - off ** 2) ** 2);
        }
        marks[i] += (deep - marks[i]) * (1 - Math.exp(-seconds * (deep > marks[i] ? PRESSES : LEAVES)));
      }
    },
    /** How deep it is this far to the right of the middle. */
    at: (x) => between(marks, ((x / reach + 1) / 2) * (MARKS - 1)),
  };
}
