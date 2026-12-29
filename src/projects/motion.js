// How the project pictures move. Pure maths: no scene, no page.
import { MathUtils } from 'three';

const { clamp, smoothstep } = MathUtils;

// How far a picture leans, in radians, by the height of its middle on the screen: 0 = top edge, 1 = bottom edge.
// It lies flat while it is easy to look at. Entering from below its top leans away, leaving at the top its bottom does.
const LEAN = { flat: 0.24, full: 0.85, most: 0.5 };
export function lean(middle) {
  const off = middle - 0.5;
  return -Math.sign(off) * smoothstep(Math.abs(off), LEAN.flat, LEAN.full) * LEAN.most;
}

// A soft spring: follows late, runs a little past its goal and settles. `s` = { at, speed }.
const STIFF = 90, BRAKE = 9.5, STEP = 1 / 120;
export function spring(s, goal, dt) {
  // Small steps, so it behaves the same at any frame rate.
  for (let left = Math.min(dt, 0.1); left > 1e-6; left -= STEP) {
    const h = Math.min(left, STEP);
    s.speed += ((goal - s.at) * STIFF - s.speed * BRAKE) * h;
    s.at += s.speed * h;
  }
  return s.at;
}

// Out of focus for a moment, then sharp again. t = seconds since the picture was touched.
export const focusPull = (t) => (t <= 0 || t >= 0.85 ? 0 : smoothstep(t, 0, 0.14) * (1 - smoothstep(t, 0.2, 0.85)));

// A picture being uncovered, t = seconds since it began. `edge` is the torn edge's way across it, 0-1; `zoom` the size of
// the picture inside, which settles a little later; `rise` how far it still has to come up, 0-1.
export const REVEAL = 1.25;
export function reveal(t) {
  const k = clamp(t / REVEAL, 0, 1), late = clamp(t / (REVEAL * 1.45), 0, 1);
  return { edge: k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2, zoom: 1 + 0.24 * (1 - late) ** 3, rise: (1 - k) ** 3 };
}

// Curl from scrolling, from the speed in screens per second.
export const curl = (speed) => clamp(speed * 0.16, -0.42, 0.42);

// Text on its way to being readable: settled from the left, the rest still random. k = 0-1.
const SIGNS = 'ABCDEFGHJKLMNPRSTUVXYZ0123456789/+*#';
export function scrambled(text, k, random = Math.random) {
  const done = Math.floor(k * (text.length + 1));
  return [...text].map((sign, i) => (i < done || sign === ' ' ? sign : SIGNS[Math.floor(random() * SIGNS.length)])).join('');
}
