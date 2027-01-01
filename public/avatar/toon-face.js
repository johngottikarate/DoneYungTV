// A cartoon face out of a real one: big eyes, a small nose, and a rounder head. It's a way to move places, not a new face, so every
// slider, every face they pull and everything they wear on their head still works: all of it goes through here.
// Lengths are in decimeters, like the shapes in kit.js.

const EYE = { grows: 1.5, from: 0.15, to: 0.37, back: 0.05 };
const NOSE = { grows: 0.72, from: 0.16, to: 0.42 };

const soft = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Makes everything around a place bigger or smaller, less and less further away. `v` is a list of places, `o` which one. */
function swell(v, o, at, { grows, from, to, back = 0 }) {
  const d = [v[o] - at[0], v[o + 1] - at[1], v[o + 2] - at[2]];
  const much = 1 - soft(from, to, Math.hypot(...d));
  if (!much) return;
  for (let k = 0; k < 3; k++) v[o + k] += d[k] * (grows - 1) * much;
  v[o + 2] -= back * much;
}

/** For one person, from the places of their real body: a function that turns such a list into the cartoon. It changes the list. */
export function cartoonFace(kit, real) {
  const eyes = ['eye.L', 'eye.R'].map((bone) => kit.joint(real, bone));
  const high = eyes[0][1];
  let tip = [0, high, -9];
  for (const i of kit.skin) {
    const [x, y, z] = real.subarray(i * 3, i * 3 + 3);
    if (Math.abs(x) < 0.05 && y < high - 0.15 && y > high - 0.65 && z > tip[2]) tip = [0, y, z];
  }
  const nose = [0, tip[1] + 0.03, tip[2] - 0.2];
  return (v) => {
    for (let o = 0; o < v.length; o += 3) {
      if (v[o + 1] < high - 1.5) continue;
      for (const eye of eyes) swell(v, o, eye, EYE);
      swell(v, o, nose, NOSE);
    }
    return v;
  };
}
