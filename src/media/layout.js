// When the Media section is painted in, and the shape of its paper scrap. Pure maths: no scene, no page.
import { noise } from '../slots/geometry.js';

// Scroll lengths in vh, the same as in media.css: painting it over Projects, then a while to watch.
export const PAINT = 150, STAY = 60;
// `share` = 0-1 of the section's whole scroll. Returns 0 = nothing painted yet, 1 = all of it.
export const painted = (share) => Math.min(Math.max((share * (PAINT + STAY)) / PAINT, 0), 1);

// A torn piece of paper as an SVG path, in pixels: it runs round the box, at most `depth` inside it.
export function scrap(width, height, seed, depth = 14, step = 5) {
  const torn = (at, side) => {
    const n = 0.5 + noise(at * 0.012, seed + side * 7) * 0.62 + noise(at * 0.06, seed + side * 7 + 3) * 0.26 + noise(at * 0.34, seed + side * 7 + 5) * 0.16;
    return Math.min(Math.max(n, 0), 1) * depth;
  };
  const points = [];
  // Every side stops short of the corners, which are torn off.
  for (let x = depth; x < width - depth; x += step) points.push([x, torn(x, 0)]);
  for (let y = depth; y < height - depth; y += step) points.push([width - torn(y, 1), y]);
  for (let x = width - depth; x > depth; x -= step) points.push([x, height - torn(x, 2)]);
  for (let y = height - depth; y > depth; y -= step) points.push([torn(y, 3), y]);
  return `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
}
