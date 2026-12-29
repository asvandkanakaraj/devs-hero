// Cuts the strip above the end section into a torn paper edge. It is part of the page,
// not of the 3D scene, so it always moves exactly with the section below it.
import { noise } from './slots/geometry.js';

export function tearEdge(strip) {
  const cut = () => {
    const width = strip.clientWidth, points = [];
    for (let x = 0; x <= width + 3; x += 3) {
      // Slow waves, then torn steps, then fibres. Measured in pixels, so it looks the same on any screen.
      const wave = noise(x / 260, 5) * 0.42 + noise(x / 85, 11) * 0.22;
      const steps = Math.round(noise(x / 34, 23) * 5) / 5 * 0.16;
      const fibre = noise(x / 7, 37) * 0.07;
      points.push(`${x}px ${((0.5 + wave + steps + fibre) * 100).toFixed(1)}%`);
    }
    strip.style.clipPath = `polygon(${points.join(',')}, 100% 100%, 0 100%)`;
  };
  cut();
  window.addEventListener('resize', cut);
}
