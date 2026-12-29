// The only file to edit for art changes.
//
// World units: the entity is about 5.8 tall. The front ground is y = 0,
// the pillars stand on FLOOR, and the camera looks down the -z axis.

// Flat colour and flat shadow colour, with a hard edge in between.
const STONE = { color: '#B9AE99', shade: '#81786A' }; // pillars, ring, rocks
const PAVING = { color: '#454745', shade: '#252826' }; // steps, floor, ground
const FLOOR = 1.32;
const PILLAR_HEIGHT = 14;
const GROUND_HEIGHT = 1.25; // thickness of the platform; below it is open sky
const RING_Z = 4.2; // centre of the curved colonnade
const RING_RADIUS = 24;
const FIGURE = [0, 0, 4];

// Three thick pillars either side of a wide gap.
function colonnade() {
  return [-1, 1].flatMap((side) => [14, 31, 48].map((degrees) => {
    const a = (side * degrees * Math.PI) / 180;
    return {
      position: [Math.sin(a) * RING_RADIUS, FLOOR, RING_Z - Math.cos(a) * RING_RADIUS],
      rotation: [0, -a, 0],
      scale: [1.35, 1, 1.35],
    };
  }));
}

export const config = {
  // Stone colours are at the top of this file.
  colors: {
    background: '#0a0a0a', // night sky
    title: '#f5f5f3',
    ink: '#111111',
    accent: '#a3a3a3', // end section
  },

  ink: {
    spacing: 6.5, // gap between hatch lines, in pixels on an 800 px tall screen
    thickness: 1, // line weight
    wobble: 0.8, // how far lines wander
    breakup: 0.45, // how much lines break into dashes
    outline: 1.1, // outline width in pixels
    shadow: 0.42, // darkness where hatching starts (lower = more lines)
    solid: 0.95, // darkness where it turns solid black
    supersample: 1.5, // smoother lines, more GPU work
  },

  // density = how many (0 = none), size = radius of the largest in pixels on an 800 px tall screen
  stars: { color: '#f5f5f3', density: 0.7, size: 2.4 },

  title: {
    lines: ['The', 'Drowned', 'Library'],
    // Relative size of each line.
    sizes: [0.36, 1, 1],
    font: 'Gloock',
    width: 16.5,
    position: [0, 29.1, -1],
  },

  camera: {
    fov: 40,
    fovPortrait: 58, // narrow phone screens get a wider view
    // Higher = camera catches up with the scrollbar faster.
    damping: 6,
    // Mouse parallax: x and y are how far the camera slides, in world units. `turn` is how much it
    // turns back towards the entity (0 = not at all, 1 = he stays exactly in place), `focus` is his z.
    // Lower damping = softer and slower. It fades out between the two `fade` scroll points, before the end section.
    parallax: { x: 4.5, y: 1.7, turn: 0.6, focus: 4, damping: 3.5, fade: [0.76, 0.92] },
    // `at` is scroll progress 0-1. 1 = the end section fills the screen.
    keyframes: [
      { at: 0.0, position: [0, 27.0, 17], lookAt: [0, 27.0, 0] },
      { at: 0.2, position: [0, 25.2, 17], lookAt: [0, 25.2, 0] },
      { at: 0.38, position: [0, 14.0, 17.5], lookAt: [0, 14.0, 0] },
      { at: 0.52, position: [0, 5.4, 17], lookAt: [0, 5.4, 0] },
      { at: 0.7, position: [0, 3.5, 15.5], lookAt: [0, 3.5, 0] },
      { at: 0.8, position: [0, 1.3, 15], lookAt: [0, 1.3, 0] },
      { at: 0.9, position: [0, -2.4, 15], lookAt: [0, -2.4, 0] },
      { at: 1.0, position: [0, -6.4, 15], lookAt: [0, -6.4, 0] },
    ],
  },

  // speed = drift, length = size of the longest slivers, angle in degrees
  particles: { count: 170, countTouch: 85, speed: 1.1, length: 0.75, angle: 42 },

  // One entry per art piece.
  //   model      null = generated stand-in, or '/models/x.glb' (loading arrives in step 4)
  //   height     size in world units; the piece stands on its position
  //   color      flat colour under the ink
  //   shade      optional: flat colour for the shadowed parts
  //   lineColor  optional: draw light-coloured lines on a dark piece instead of ink on paper
  //   positions  [x, y, z] or { position, rotation: [x, y, z], scale: n | [x, y, z] }
  //   spin       optional slow tumble, radians per second
  slots: {
    pillar: { model: null, height: PILLAR_HEIGHT, ...STONE, positions: colonnade() },
    ring: { model: null, height: 5, radius: RING_RADIUS, ...STONE, positions: [[0, FLOOR + PILLAR_HEIGHT, RING_Z]] },
    steps: { model: null, height: FLOOR, radius: RING_RADIUS, underside: GROUND_HEIGHT, ...PAVING, positions: [[0, 0, RING_Z]] },
    ground: { model: null, height: GROUND_HEIGHT, ...PAVING, positions: [[0, -GROUND_HEIGHT, 3]] },
    figure: { model: null, height: 5.8, color: '#111111', lineColor: '#f5f5f3', positions: [FIGURE] },
    hoodie: {
      model: null, height: 5.8, color: '#111111', lineColor: '#f5f5f3', positions: [FIGURE],
      hood: 'down', // 'down' shows the hair, 'up' covers the head
      // Artwork on the back, white on black. width is relative to the shoulders, top is the
      // distance below the neck (0) on the way to the hem (1).
      print: { image: '/hoodie-print.png', aspect: 2480 / 3508, width: 0.6, top: 0.26 },
    },
    debris: {
      model: null, height: 1.7, ...STONE, spin: 0.14,
      positions: [
        { position: [-4.0, 27.1, 4], rotation: [0.2, 0.3, 0.1], scale: 0.95 },
        { position: [4.4, 29.0, 3], rotation: [0.9, 1.6, -0.5], scale: 0.75 },
        { position: [2.5, 31.7, 3], rotation: [0.5, 1.1, 0.9], scale: 0.42 },
        { position: [-3.8, 31.1, 1], rotation: [1.5, 0.3, 0.7], scale: 0.48 },
        { position: [3.3, 24.0, 3], rotation: [0.7, 2.0, -0.4], scale: 0.32 },
        { position: [-2.8, 21.0, 1], rotation: [1.1, 0.2, 1.2], scale: 0.42 },
        { position: [3.2, 17.4, 0], rotation: [0.4, 0.9, -0.8], scale: 0.45 },
        { position: [-4.6, 13.8, 0], rotation: [1.3, -0.4, 0.3], scale: 0.5 },
        { position: [5.4, 10.4, -2], rotation: [0.1, 0.7, 1.3], scale: 0.42 },
      ],
    },
  },
};
