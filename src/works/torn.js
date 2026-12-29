// The torn black band between the hero and the works: a rough strip with a thin lip of bare paper.
import { noise } from '../slots/geometry.js';

const WIDTH = 1600, HEIGHT = 600, STEP = 4;

function edge(base, seed, size) {
  const points = [];
  for (let x = 0; x <= WIDTH; x += STEP) {
    const tear = noise(x * 0.0045, seed) * 85 + noise(x * 0.021, seed + 9) * 30 + noise(x * 0.11, seed + 4) * 11 + noise(x * 0.37, seed + 2) * 5;
    points.push([x, base + tear * size]);
  }
  return points;
}
const path = (top, bottom) => `M${[...top, ...bottom.reverse()].map(([x, y]) => `${x} ${y.toFixed(1)}`).join('L')}Z`;

export function tornBand() {
  const lip = edge(0, 31, 0.12).map(([, y]) => 7 + Math.abs(y) * 1.6);
  const top = edge(110, 3, 0.8), bottom = edge(480, 17, 1);
  const outer = path(top.map(([x, y], i) => [x, y - lip[i] * 0.5]), bottom.map(([x, y], i) => [x, y + lip[lip.length - 1 - i]]));
  return `<svg viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none" aria-hidden="true">
    <path d="${outer}" fill="#f5f5f3"/><path d="${path(top, bottom)}" fill="#111"/></svg>`;
}
