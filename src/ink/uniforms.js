// Values shared by every ink material, so the tuning panel changes all at once.
import { Color } from 'three';
import { config } from '../config.js';

const { spacing, thickness, wobble, breakup, outline, shadow, solid } = config.ink;
export const ink = {
  uSpacing: { value: spacing },
  uThickness: { value: thickness },
  uWobble: { value: wobble },
  uBreakup: { value: breakup },
  uOutline: { value: outline },
  uShadow: { value: shadow },
  uSolid: { value: solid },
  uGrey: { value: false },
  uPx: { value: 1 }, // render pixels per design pixel
  uInk: { value: new Color(config.colors.ink) },
};
