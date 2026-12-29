// Keeps the page smooth on any machine. It limits how many pixels are drawn, and lowers the render
// size step by step when frames come too slowly. Line widths follow the render size, so the drawing
// looks the same, only a little softer.
const params = new URLSearchParams(location.search);
export const isTouch = matchMedia('(hover: none) and (pointer: coarse)').matches;

const MAX_PIXELS = isTouch ? 1.7e6 : 4.2e6;
const LOWEST = 0.4, SLOW = 18.5, GOAL = 15; // milliseconds per frame; 60 fps is 16.7

export function createQuality(onChange) {
  // ?quality=full switches the automatic part off, for screenshots and measuring.
  const fixed = params.get('quality') === 'full';
  let scale = 1, frames = 0, total = 0, settle = 30;
  let trial = null; // the last change, until the next measurement shows whether it was right
  let smooth = 0, patience = 6000; // milliseconds of smooth running before trying a larger size
  let hold = 0; // measurements to wait before trying a smaller size again
  const restart = () => { frames = total = 0; settle = 30; };
  document.addEventListener('visibilitychange', restart); // time spent in another tab does not count

  const change = (next, average) => {
    trial = { from: scale, up: next > scale, average };
    scale = next;
    smooth = 0;
    restart();
    onChange();
  };
  const undo = () => {
    scale = trial.from;
    trial = null;
    restart();
    onChange();
  };

  return {
    // Render pixels per canvas pixel.
    supersample(width, height, wanted) {
      return Math.min(wanted, Math.sqrt(MAX_PIXELS / (width * height))) * scale;
    },
    get scale() { return scale; },
    // Redraw shadows every so many frames.
    get shadowEvery() { return scale <= LOWEST ? 6 : scale < 0.9 ? 3 : 2; },
    frame(ms) {
      if (fixed) return;
      ms = Math.min(ms, 3000);
      if (settle > 0) { settle -= ms > 60 ? 10 : 1; return; } // loading and resizing are always slow
      total += ms;
      if (++frames < 50 && total < 1200) return;
      const average = total / frames, slow = average > SLOW;
      smooth = slow ? 0 : smooth + total;
      frames = total = 0;
      if (hold > 0) hold--;

      if (trial?.up && slow) {
        patience *= 3; // too large after all; wait longer before the next attempt
        undo();
      } else if (trial && !trial.up && average > trial.average * 0.93) {
        // Fewer pixels did not help: the limit is elsewhere, for example a 30 Hz power saving mode.
        hold = 20;
        undo();
      } else {
        trial = null;
        if (slow && scale > LOWEST && !hold) {
          change(average > 120 ? LOWEST : Math.max(LOWEST, scale * Math.max(0.6, Math.min(0.85, Math.sqrt(GOAL / average)))), average);
        } else if (scale < 1 && smooth > patience) {
          change(Math.min(1, scale * 1.25), average);
        }
      }
    },
  };
}
