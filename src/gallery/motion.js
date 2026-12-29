// Where things are on the designs page. Pure maths: no scene, no page.
//
// The camera is the landing page's, so both pages can show the same frame. The wall is z = 0 and the page
// is laid out by CSS; these functions turn its pixels into world units. Scrolling moves the camera down.
import { MathUtils, Quaternion, Vector3, Euler } from 'three';
import { CARD } from '../posters/size.js';
import { CAMERA_Z, FOV } from '../works/layout.js';

const { clamp, lerp } = MathUtils;
const SLOPE = Math.tan(MathUtils.degToRad(FOV / 2));
// World height of the screen at depth z.
export const screenHeight = (z = 0) => 2 * (CAMERA_Z - z) * SLOPE;
export const hash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7 + 7.3) * 43758.5453; return s - Math.floor(s); };

export const cameraY = (scroll, view) => (-scroll * screenHeight()) / view.height;

// box = { x, y, width, height } in page pixels, view = { width, height } of the window.
export function hang(box, i, view) {
  const unit = screenHeight() / view.height;
  return {
    position: new Vector3((box.x + box.width / 2 - view.width / 2) * unit, screenHeight() / 2 - (box.y + box.height / 2) * unit, 0.3),
    // Nobody pins a poster perfectly straight.
    quaternion: new Quaternion().setFromEuler(new Euler(0, 0, (hash(i, 1) - 0.5) * 0.045)),
    scale: (box.width * unit) / CARD.width,
  };
}

// In front of the wall, beside the credits (or above them on a phone). cy = camera height.
export function presented(view, cy) {
  const z = 5, tall = screenHeight(z), aspect = view.width / view.height, upright = aspect < 1;
  const fill = upright ? 0.46 : 0.82;
  const scale = Math.min((tall * fill) / CARD.height, (tall * aspect * (upright ? 0.74 : 0.42)) / CARD.width);
  return {
    position: new Vector3(upright ? 0 : -tall * aspect * 0.21, cy + (upright ? tall * 0.225 : 0), z),
    quaternion: new Quaternion().setFromEuler(new Euler(0, upright ? 0 : 0.16, 0)),
    scale,
  };
}

// Loose in the wind beside the screen, for visitors who come here directly.
export function blownIn(i, view, cy) {
  const wide = (screenHeight() * view.width) / view.height;
  return {
    position: new Vector3(wide * 0.5 + 5 + hash(i, 2) * 9, cy + (hash(i, 3) - 0.4) * 13, 2 + hash(i, 4) * 6),
    quaternion: new Quaternion().setFromEuler(new Euler((hash(i, 5) - 0.5) * 2, -1 + hash(i, 6), (hash(i, 7) - 0.5) * 2.5)),
    scale: 0.9,
    bend: 0.9 * (hash(i, 8) - 0.5), flutter: 1, wave: 0,
  };
}

export const ease = (t) => { const x = clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

// Flies from one place to another in an arc towards the viewer. Writes into pose.
export function fly(from, to, t, pose, arc = 2.4) {
  const k = ease(t), swell = Math.sin(k * Math.PI);
  pose.position.lerpVectors(from.position, to.position, k);
  pose.position.z += swell * arc;
  pose.quaternion.slerpQuaternions(from.quaternion, to.quaternion, k);
  pose.scale = lerp(from.scale, to.scale, k);
  pose.bend = lerp(from.bend ?? 0, to.bend ?? 0, k) + swell * 0.35;
  pose.flutter = lerp(from.flutter ?? 0, to.flutter ?? 0, k) + swell * 0.4;
  pose.wave = lerp(from.wave ?? 0, to.wave ?? 0, k);
  return pose;
}

// The slivers repeat every 17 units (see particles.js), so moving the camera by exactly that much
// changes nothing on screen. The nearest such height lets this page end on the landing page's frame.
export const SLIVER_PERIOD = 17;
export const restingHeight = (y) => Math.round(y / SLIVER_PERIOD) * SLIVER_PERIOD;
