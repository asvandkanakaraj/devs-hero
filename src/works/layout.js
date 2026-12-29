// Where every poster is at a given moment. Pure maths: no scene, no page.
//
// World units: the camera sits at CAMERA_Z looking down -z, so the screen is about
// 14.6 units tall at z = 0. Progress 0-1 is the scroll through the section.
import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import { CARD } from '../posters/size.js';

const { lerp, clamp, smoothstep, smootherstep } = MathUtils;

export const CAMERA_Z = 20;
export const FOV = 40;
// Cards on the wall: five columns of six. With fewer posters than this, the first ones repeat.
export const COUNT = 30;
const HALF_HEIGHT = CAMERA_Z * Math.tan(MathUtils.degToRad(FOV / 2));

// The section starts by being painted over the screen before it. That happens at negative progress: PAINT_START
// is nothing painted, 0 is all of it. After 1 it is torn away itself, down to the Projects underneath; at
// TEAR_END nothing is left of it. Lengths in vh, the same as the heights in works.css.
const PAINT = 150, POSTERS = 540, TEAR = 150;
export const PAINT_START = -PAINT / POSTERS;
export const TEAR_END = 1 + TEAR / POSTERS;
// `share` = 0-1 of the section's whole scroll.
export const toProgress = (share) => (share * (PAINT + POSTERS + TEAR) - PAINT) / POSTERS;
export const toShare = (progress) => (progress * POSTERS + PAINT) / (PAINT + POSTERS + TEAR);

// When each part of the scroll happens.
export const TIMING = {
  gather: { from: 0.2, spread: 0.1, length: 0.15 },
  open: { from: 0.53, spread: 0.14, length: 0.16 },
  settled: 0.83,
};
const RING = { radius: 4.4, scale: 0.72, tilt: 0.3, turns: 0.9, speed: 0.35 };
const WALL = {
  columns: 5, gap: 0.34,
  wide: { at: [-0.5, 0.02], tilt: [-0.5, 0.3, 0.3], scale: 0.74 },
  tall: { at: [0, 0.36], tilt: [-0.45, 0.2, 0.22], scale: 0.52 },
};

// Same "random" number for the same card every time.
const hash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7 + 7.3) * 43758.5453; return s - Math.floor(s); };

// Everything in the air shrinks on narrow screens, so the ring always fits.
const fit = (view) => Math.min(1, (HALF_HEIGHT * view.aspect) / 6.4);

const wallQuaternions = new Map();
export function wall(view) {
  const set = view.aspect < 1 ? WALL.tall : WALL.wide;
  if (!wallQuaternions.has(set)) wallQuaternions.set(set, new Quaternion().setFromEuler(new Euler(...set.tilt)));
  return {
    quaternion: wallQuaternions.get(set),
    scale: set.scale,
    position: new Vector3(set.at[0] * HALF_HEIGHT * view.aspect, set.at[1] * HALF_HEIGHT, 0),
  };
}

function scattered(i, count, time, progress, view, out) {
  // One card per cell of a loose grid, so the screen is evenly filled.
  const columns = view.aspect < 1 ? 4 : 6, rows = Math.ceil(count / columns);
  const cell = (i * 7) % count; // neighbours in the ring start far apart
  const x = ((cell % columns) + 0.5 + (hash(i, 1) - 0.5) * 0.8) / columns * 2 - 1;
  const y = (Math.floor(cell / columns) + 0.5 + (hash(i, 2) - 0.5) * 0.8) / rows * 2 - 1;
  // Near cards stay at the edges, so the title can be read.
  const z = lerp(-15, smoothstep(Math.hypot(x, y), 0.5, 1.1) * 6 - 3, hash(i, 3));
  const reach = (CAMERA_Z - z) / CAMERA_Z; // further away = more room to fill
  const slow = time * (0.35 + hash(i, 4) * 0.3), phase = hash(i, 5) * 6.28;
  out.position.set(
    x * HALF_HEIGHT * view.aspect * reach * 1.08 + Math.sin(slow + phase) * 0.35,
    y * HALF_HEIGHT * reach * 1.1 + Math.cos(slow * 0.8 + phase) * 0.35 + progress * (12 + z * 0.4),
    z,
  );
  out.euler.set(
    (hash(i, 6) - 0.5) * 1.5 + Math.sin(slow * 0.9 + phase) * 0.16,
    (hash(i, 7) - 0.5) * 1.9 + Math.cos(slow * 0.7 + phase) * 0.2,
    (hash(i, 8) - 0.5) * 1.9 + progress * (hash(i, 9) - 0.5) * 3,
  );
  out.quaternion.setFromEuler(out.euler);
  out.scale = 0.62 * Math.max(fit(view), 0.58);
}

const up = new Vector3(0, 1, 0);
const ringTilt = new Quaternion().setFromEuler(new Euler(RING.tilt, 0, 0));
const ringAxis = up.clone().applyQuaternion(ringTilt);
const ringTurn = (progress, spin) => (progress - 0.5) * RING.turns * Math.PI * 2 + spin;

// The position includes the ring's turn; the rotation leaves it out (see cardPose).
function ringed(i, count, turn, view, out) {
  const angle = (i / count) * Math.PI * 2;
  out.position.set(Math.cos(angle + turn) * RING.radius, 0, Math.sin(angle + turn) * RING.radius).applyQuaternion(ringTilt).multiplyScalar(fit(view));
  // Like pages of an open book: each card points outwards from the centre.
  out.quaternion.setFromAxisAngle(up, -angle).premultiply(ringTilt);
  out.scale = RING.scale * fit(view);
}

// The ring also turns by itself, but only while it is complete. Whole turns are dropped, which
// nobody can see then, so the cards never have to unwind more than half a turn afterwards.
export function advanceSpin(spin, progress, dt) {
  const { gather, open } = TIMING;
  const full = gather.from + gather.spread + gather.length;
  const still = smoothstep(progress, full, full + 0.02) * (1 - smoothstep(progress, open.from - 0.02, open.from));
  if (still === 0) return spin;
  return MathUtils.euclideanModulo(spin + dt * RING.speed * still + Math.PI, Math.PI * 2) - Math.PI;
}

function walled(i, count, view, out) {
  const rows = Math.ceil(count / WALL.columns);
  const { position, quaternion, scale } = wall(view);
  const column = i % WALL.columns, row = Math.floor(i / WALL.columns);
  out.position.set(
    (column - (WALL.columns - 1) / 2) * (CARD.width + WALL.gap),
    ((rows - 1) / 2 - row) * (CARD.height + WALL.gap) + (column % 2 ? 0.5 : -0.5) * CARD.height * 0.3,
    0,
  ).multiplyScalar(scale).applyQuaternion(quaternion).add(position);
  out.quaternion.copy(quaternion);
  out.scale = scale;
}

const blank = () => ({ position: new Vector3(), quaternion: new Quaternion(), euler: new Euler(), scale: 1 });
const twist = new Quaternion();
const a = blank(), b = blank(), c = blank();
const part = (progress, { from, spread, length }, order) => clamp((progress - from - order * spread) / length, 0, 1);

export const createPose = () => ({ ...blank(), bend: 0, flutter: 0, colour: 0, settled: 0 });

// Fills `pose` for card i. now = { progress, time, spin }, view = { aspect }.
export function cardPose(i, count, { progress, time, spin }, view, pose) {
  const turn = ringTurn(progress, spin);
  const gather = smootherstep(part(progress, TIMING.gather, hash(i, 10)), 0, 1);
  const open = smootherstep(part(progress, TIMING.open, i / (count - 1)), 0, 1);

  if (gather < 1) scattered(i, count, time, progress, view, a);
  if (open < 1) ringed(i, count, turn, view, b);
  if (open > 0) walled(i, count, view, c);

  if (open === 0) {
    const from = gather < 1 ? a : b;
    pose.position.lerpVectors(from.position, b.position, gather);
    pose.quaternion.slerpQuaternions(from.quaternion, b.quaternion, gather);
    pose.scale = lerp(from.scale, b.scale, gather);
  } else {
    const from = open < 1 ? b : c;
    const arc = Math.sin(open * Math.PI);
    pose.position.lerpVectors(from.position, c.position, open);
    pose.position.y += arc * 1.4;
    pose.position.z += arc * 3.2;
    pose.quaternion.slerpQuaternions(from.quaternion, c.quaternion, open);
    pose.scale = lerp(from.scale, c.scale, open);
  }
  // The ring's turn is added on top, by how much the card belongs to the ring. Blending towards a
  // target that itself turns would make cards flip round halfway.
  pose.quaternion.premultiply(twist.setFromAxisAngle(ringAxis, -turn * gather * (1 - open)));
  const loose = (hash(i, 11) - 0.5) * 1.5;
  pose.bend = lerp(lerp(loose, 0.22, gather), 0, open) + Math.sin(open * Math.PI) * 0.5;
  pose.flutter = lerp(lerp(1, 0.35, gather), 0, open) + Math.sin(open * Math.PI) * 0.6;
  pose.colour = smoothstep(open, 0.6, 1);
  pose.settled = open;
  return pose;
}
