// Generated stand-in art, one builder per slot, each returning a list of parts:
//   geometry      stands on y = 0, scaled to slot.height
//   tint          multiplies the slot colour
//   tone          extra darkness 0-1, so a part is hatched even when lit
//   fill          bounce light 0-1, so shadowed sides show lines instead of solid black
//   variant       with several variants, positions take turns using them
//   pale, flat    pale part of a dark piece; flat = no hatching
//   seamless      dark part without pale lines where its own pieces meet
//   noShadow      casts no shadow (it still receives them)
//   doubleSided, hollow (inside is solid black)
//   motion        { name, glsl, uniforms }: moves the piece on the graphics card. glsl defines
//                 void moveVertex(inout vec3 p, inout vec3 n); update(state) refreshes the uniforms
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { FIGURE_HEIGHT, LEG, WIND_LOOP, box, clamp, glslFloat, lerp, limb, noise, random, sheet, smoothstep } from './geometry.js';
import { hoodie } from './hoodie.js';

// Weathered column: rough round shaft between stacked, chipped slabs.
function pillar({ height }) {
  const parts = [];
  for (let variant = 0; variant < 4; variant++) {
    const seed = variant * 17.3;
    const shaft = sheet(48, 34, (u, v) => {
      const a = u * Math.PI * 2;
      const y = lerp(1.5, height - 1.7, v);
      const cx = Math.cos(a), cz = Math.sin(a);
      const chip = smoothstep(noise(cx * 1.6 + seed, y * 0.45, cz * 1.6), 0.22, 0.45) * 0.16;
      const flute = Math.abs(Math.sin(a * 8)) ** 0.6 * 0.05;
      const joint = Math.exp(-(((y + seed) % 3.7 - 1.8) ** 2) * 260) * 0.05;
      const r = lerp(1.18, 1.0, v) + flute + noise(cx * 3 + seed, y * 1.3, cz * 3) * 0.05 - chip - joint;
      return { p: [cx * r, y, -cz * r], hatch: [a * 1.1, y] };
    });
    const rand = random(31 + variant * 7);
    const slab = (w, h, y) => {
      const g = new THREE.BoxGeometry(w, h, w, 8, 2, 8);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), yy = p.getY(i), z = p.getZ(i);
        // Bite pieces out of the corners.
        const corner = (Math.abs(x) + Math.abs(z)) / w;
        const bite = 1 - smoothstep(corner, 0.72, 1) * clamp(0.1 + noise(x * 0.9 + seed, yy + y, z * 0.9) * 0.5, 0, 0.3);
        p.setXYZ(i, x * bite, yy, z * bite);
      }
      g.computeVertexNormals();
      return g.rotateY((rand() - 0.5) * 0.06).translate(0, y + h / 2, 0);
    };
    const slabs = mergeGeometries([
      slab(3.2, 0.7, 0), slab(2.8, 0.45, 0.7), slab(2.5, 0.4, 1.15),
      slab(2.3, 0.35, height - 1.75), slab(2.7, 0.5, height - 1.4), slab(3.2, 0.9, height - 0.9),
    ]);
    parts.push({ geometry: shaft, variant, tone: 0.34, fill: 0.24 }, { geometry: slabs, variant, tone: 0.2, fill: 0.2 });
  }
  return parts;
}

// The broken stone ring carried by the pillars.
function ring({ height, radius }) {
  const inner = radius - 1.7, outer = radius + 2.4, span = (86 * Math.PI) / 180;
  const rand = random(5);
  // Hollows punched into the face: along the arc, up the face, size, depth.
  const hollows = Array.from({ length: 26 }, (_, i) => ({
    s: -33 + i * 2.6 + rand() * 1.6, y: height * (0.2 + rand() * 0.65), w: 0.8 + rand() * 1.7, h: 0.6 + rand() * 0.9, d: 0.5 + rand() * 1.1,
  }));
  const topAt = (s) => height - 0.2 - smoothstep(noise(s * 0.21, 4), 0.12, 0.17) * 0.75 - smoothstep(noise(s * 0.6, 8), 0.2, 0.24) * 0.5 + noise(s * 2.3, 2) * 0.09;
  const face = (s, y) => {
    let r = inner + (y < 0.55 ? -0.28 : 0) + (y > height - 1 ? -0.22 : 0);
    r += noise(s * 0.35, y * 0.5, 2) * 0.35 + noise(s * 1.2, y * 1.4, 6) * 0.16 + noise(s * 3.4, y * 3, 9) * 0.06;
    for (const c of hollows) {
      const e = ((s - c.s) / c.w) ** 2 + ((y - c.y) / c.h) ** 2;
      if (e < 1.6) r += c.d * (1 - smoothstep(e, 0.45, 1.5));
    }
    return r;
  };
  const point = (u, r, y) => {
    const a = (u * 2 - 1) * span;
    return [Math.sin(a) * r, y, -Math.cos(a) * r];
  };
  const arc = (u) => (u * 2 - 1) * span * inner;
  const N = 440;
  return [
    { geometry: sheet(N, 32, (u, v) => {
      const s = arc(u), y = v * topAt(s);
      return { p: point(u, face(s, y), y), hatch: [s, y] };
    }), tone: 0.3 },
    { geometry: sheet(N, 5, (u, v) => {
      const s = arc(u), y = topAt(s);
      return { p: point(u, lerp(face(s, y), outer, v), y + noise(s, v * 6) * 0.12 * Math.min(1, v * 8)), hatch: [s, v * 8] };
    }) },
    { geometry: sheet(N, 2, (u, v) => {
      const s = arc(u);
      return { p: point(u, lerp(outer, face(s, 0), v), 0), hatch: [s, v * 8] };
    }), tone: 0.5 },
  ];
}

// Round platform under the pillars, on the same circle as the ring. Its steps lead down to the
// entity in the middle; behind the pillars it simply ends. The half behind the camera is left out.
function steps({ height, radius, underside }) {
  const count = 6, rise = height / count, run = 0.5, around = 72;
  const outer = radius + 3.2, foot = radius - 10; // outer edge, and where the lowest step starts
  const at = (u, r, y) => {
    const a = (u - 0.5) * Math.PI;
    return [Math.sin(a) * r, y, -Math.cos(a) * r];
  };
  const wall = (r, from, to, tone = 0) => sheet(around, 1, (u, v) => {
    const y = lerp(from, to, v);
    return { p: at(u, r, y), hatch: [u * Math.PI * r, y], tone };
  });
  const flat = (from, to, y, tone = 0) => sheet(around, 1, (u, v) => {
    const p = at(u, lerp(from, to, v), y);
    return { p, hatch: [p[0], p[2]], tone };
  });
  const blocks = [], risers = [
    flat(5.5, foot, -0.01), // carries the front ground on to the steps
    flat(outer, 0, -underside, 3), // solid black underside, seen when the camera drops below
  ];
  for (let i = 0; i < count; i++) {
    const r = foot + i * run, y = rise * i;
    blocks.push(wall(r, y, y + rise), flat(r, i < count - 1 ? r + run : outer, y + rise));
    for (const side of [-1, 1]) blocks.push(box(outer - r, rise, 0.01, side * (r + outer) / 2, y + rise / 2, 0)); // ends
    risers.push(wall(r - 0.01, y + rise * 0.05, y + rise * 0.85, 0.56));
  }
  return [
    { geometry: mergeGeometries(blocks.map(plain)) },
    { geometry: mergeGeometries(risers), noShadow: true },
  ];
}

// Front ground: runs forward over the top, bends at the lip, then down the thin rough face and back underneath. The face is
// drawn with even, unbroken lines (`steady`) that swell and run together into solid black.
function ground({ height }) {
  const W = 40, D = 10, topRows = 6, faceRows = 24;
  // Broad worn blocks side by side: each has its own depth and height, with a crevice in between.
  const rand = random(23), blocks = [];
  for (let x = -W / 2 - 2; x < W / 2 + 6; x += 1.6 + rand() * 2.6) blocks.push({ x, out: (rand() - 0.5) * 0.9, drop: rand() ** 1.5 * 0.34, slope: (rand() - 0.5) * 0.08, deep: rand() });
  const blockAt = (x) => {
    let i = 0;
    while (i < blocks.length - 2 && x > blocks[i + 1].x) i++;
    const a = blocks[i], b = blocks[i + 1], t = smoothstep(x, b.x - 0.3, b.x);
    const mix = (key) => lerp(a[key], b[key], t);
    const gap = Math.min(x - a.x + 0.15, Math.abs(b.x - 0.15 - x)); // distance to the nearest crevice
    return { out: mix('out'), drop: mix('drop') + (x - a.x) * a.slope * (1 - t), gap, deep: x - a.x < b.x - x ? a.deep : b.deep };
  };
  const geometry = sheet(360, topRows + faceRows + 1, (u, v, k, row) => {
    const s = u * 2 - 1, x = Math.sign(s) * Math.abs(s) ** 1.6 * (W / 2); // more detail in the middle
    const block = blockAt(x);
    const lip = Math.max(0, block.drop) + noise(x * 1.3, 74) * 0.05, edge = block.out + noise(x * 0.8, 9) * 0.2;
    if (row <= topRows) {
      const t = row / topRows;
      return { p: [x, height - t ** 8 * lip, -D / 2 + t * D + t ** 6 * edge], hatch: [x, t * D] };
    }
    if (row > topRows + faceRows) return { p: [x, 0, -D / 2], hatch: [x, 0], tone: 1.3 }; // underside
    const rough = 0.88 + noise(x * 0.45, 210) * 0.3 + noise(x * 1.7, 220) * 0.16 + noise(x * 6, 230) * 0.05; // broken lower edge
    const y = ((row - topRows) / faceRows) ** 1.2 * height * Math.min(1, rough), deep = y * 2.4; // deep = how far the drawing has sunk into black
    const relief = noise(x * 0.7, y * 0.5, 20) * 0.7 + noise(x * 1.9, y * 0.9, 50) * 0.22;
    const grow = smoothstep(y, 0, 0.7);
    // The lines keep their spacing and bend sideways with the relief.
    const bend = (noise(x * 0.7, y * 0.9, 60) * 0.2 + noise(x * 2.2, y * 1.6, 65) * 0.06) * grow;
    const crevice = Math.exp(-((block.gap / (0.1 + y * 0.12)) ** 2)) * smoothstep(deep, 0.35 + block.deep * 0.9, 1.3 + block.deep * 0.9);
    const hollow = smoothstep(noise(x * 1.15, y * 0.95, 127) + noise(x * 3.4, y * 3, 140) * 0.4 + noise(x * 9, y, 150) * 0.12, 0.26, 0.58) * smoothstep(deep, 0.35, 0.95);
    const sink = deep + noise(x * 0.55, 31) * 0.9 + noise(x * 1.7, 12) * 0.4 + noise(x * 11, 17) * 0.35;
    const worn = smoothstep(noise(x * 0.9, y * 1.6, 170), 0.25, 0.6) * (1 - smoothstep(y, 0.3, 0.9)); // paler spots under the lip
    return {
      p: [x + bend, height - y - lip * (1 - smoothstep(y, 0, height)), D / 2 + edge + relief * grow],
      hatch: [x, y],
      tone: 0.655 - worn * 0.12 + (crevice + hollow) * 0.45 + smoothstep(sink, 1.25, 2.1) * 0.7,
    };
  }, true);
  return [{ geometry, steady: true, noShadow: true }];
}

// The entity, seen from behind: dark clothes, plain white head and hands, white hair.
function figure({ height, hair: showHair = true }) {
  const k = height / FIGURE_HEIGHT;
  const up = (y) => y + LEG;
  const merge = (list) => mergeGeometries(list.map((g) => g.toNonIndexed())).scale(k, k, k);
  const HEAD = [0, up(3.06), -0.02];
  const WAIST = 1.58; // height of the belt; trousers and pockets follow it

  const torso = new THREE.LatheGeometry(
    [[0.01, 1.4], [0.33, 1.42], [0.34, 1.75], [0.4, 2.05], [0.48, 2.3], [0.45, 2.45], [0.28, 2.58], [0.13, 2.66]]
      .map(([x, y]) => new THREE.Vector2(x, up(y))), 32).scale(1, 1, 0.58);
  const clothes = [torso], shoes = [], tabs = [];
  const skin = []; // the hair, or the raised hood, covers head and neck completely
  for (const side of [-1, 1]) {
    const step = side * 0.04; // one foot slightly ahead
    clothes.push(trouserLeg(side, step, up(WAIST + 0.16)));
    const place = (g) => g.scale(1.18, 1.12, 1.12).rotateY(-side * 0.16).translate(side * 0.25, 0, step);
    const { sole, upper } = shoe();
    shoes.push(place(upper));
    tabs.push(place(plain(sole)), place(plain(box(0.07, 0.12, 0.03, 0, 0.2, 0.172))));
    // Hands in the trouser pockets: elbows out, wrists going in at the hips.
    const elbow = [side * 0.75, up(1.88), 0.14], wrist = [side * 0.4, up(WAIST - 0.16), 0.02];
    skin.push(limb([side * 0.47, up(2.34), 0], elbow, 0.12, 0.095), limb(elbow, wrist, 0.095, 0.07));
    clothes.push(
      new THREE.SphereGeometry(0.13, 20, 14).scale(0.75, 1.35, 1).translate(side * 0.32, up(WAIST - 0.3), 0),
    );
  }
  // Belt: a pale strap round the hips, held by dark loops.
  const waist = (y, grow) => (u, v) => {
    const a = u * Math.PI * 2;
    return { p: [Math.cos(a) * (0.385 + grow), up(y) + (v - 0.5) * 0.1, Math.sin(a) * (0.25 + grow)], hatch: [0, 0] };
  };
  const belt = sheet(64, 1, waist(WAIST, 0.035), true);
  const loops = [0.15, 0.5, 0.85].map((t) => {
    const a = t * Math.PI; // across the back
    return plain(box(0.045, 0.15, 0.03).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * 0.425, up(WAIST), Math.sin(a) * 0.29));
  });
  return [
    { geometry: merge([plain(belt)]), pale: true, flat: true, doubleSided: true },
    { geometry: merge(loops), pale: true, flat: true, tint: 0.006 },
    { geometry: merge(clothes.map(plain)), seamless: true },
    { geometry: merge(shoes.map(plain)), pale: true, tone: 0.1, fill: 0.4 },
    { geometry: merge(tabs), pale: true, flat: true, tint: 0.006 },
    { geometry: merge(skin), pale: true, flat: true },
    ...(showHair ? [{ ...hair(HEAD, k), pale: true, fill: 1, doubleSided: true, fine: true }] : []),
  ];
}

// Drops the extra attributes of a sheet so it can be merged with ordinary geometry.
function plain(geometry) {
  geometry.deleteAttribute('hatch');
  geometry.deleteAttribute('tone');
  geometry.deleteAttribute('uv');
  return geometry;
}

// Relaxed trouser leg, slightly bent, with creases behind the knee and bunching over the shoe.
function trouserLeg(side, step, top) {
  const bottom = 0.29;
  return sheet(30, 56, (u, v) => {
    const a = u * Math.PI * 2, y = lerp(top, bottom, v);
    const knee = Math.exp(-(((v - 0.5) / 0.09) ** 2)), ankle = smoothstep(v, 0.78, 0.95);
    const x = side * lerp(0.15, 0.25, v ** 0.9), z = step * v - Math.sin(v * Math.PI) * 0.05 * (side > 0 ? 1.5 : 0.7);
    let r = lerp(0.225, 0.15, smoothstep(v, 0, 0.75)) + ankle * 0.018;
    r += Math.sin(v * 62 + Math.cos(a + side) * 2.2) * (0.011 * knee + 0.015 * ankle);
    r += noise(Math.cos(a) * 1.6 + side * 5, y * 2.2, Math.sin(a) * 1.6) * 0.035;
    return { p: [x + Math.cos(a) * r, y, z + Math.sin(a) * r * 1.04], hatch: [0, 0] };
  });
}

// Chunky sneaker, toe pointing away from the viewer.
function shoe() {
  const loft = (at) => sheet(24, 20, (u, v) => {
    const a = u * Math.PI * 2, z = lerp(0.18, -0.38, v);
    const round = Math.sqrt(Math.max(0, 1 - Math.abs(v * 2 - 1) ** 5));
    const [x, y] = at(Math.cos(a), Math.sin(a), v, round);
    return { p: [x, y, z], hatch: [0, 0] };
  });
  const square = (n) => Math.sign(n) * Math.abs(n) ** 0.45;
  const width = (v) => 0.105 + 0.03 * smoothstep(v, 0.35, 0.75);
  return {
    sole: loft((c, s, v, round) => [square(c) * (width(v) + 0.022) * round, 0.035 + square(s) * 0.035]),
    upper: loft((c, s, v, round) => [c * width(v) * round, 0.065 + Math.max(0, s) ** 0.7 * lerp(0.23, 0.1, smoothstep(v, 0.15, 0.7)) * round]),
  };
}

// Hair after `hair-2.jpg`: the top is gathered to one point at the back, the left side hugs the head,
// and everything streams to the right with curling tips. Many fine pointed locks. At the back it runs
// down inside the hood, so no neck shows.
function hair([hx, hy, hz], k) {
  const rand = random(41);
  const BACK = Math.PI / 2; // turn that faces the viewer
  const KNOT = 1.0; // how far down the back of the head the top hair is gathered
  const TURNS = [-0.8, Math.PI + 0.8]; // temple, round the back, to temple
  const onHead = (polar, turn, r) => [Math.sin(polar) * Math.cos(turn) * r * 0.94, Math.cos(polar) * r * 1.14, Math.sin(polar) * Math.sin(turn) * r];
  // Modelled blowing towards -x, then mirrored here so it blows to the right on screen.
  const world = ([x, y, z]) => [hx - x, hy + 0.02 + y, hz + z];
  const parts = [
    sheet(28, 10, (u, v) => ({ p: world(onHead(v * 1.7, u * Math.PI * 2, 0.285)), hatch: [0, 0] }), true),
    // Solid hair under the locks, narrowing down into the hood.
    sheet(28, 8, (u, v) => {
      const a = lerp(...TURNS, u), r = lerp(0.284, 0.18, smoothstep(v, 0.2, 0.95));
      return { p: world([Math.cos(a) * r * 0.94, lerp(0.03, -0.46, v), Math.sin(a) * r]), hatch: [0, 0] };
    }, true),
  ];
  const still = parts.reduce((n, g) => n + g.attributes.position.count, 0); // these never move

  const leftness = (turn) => ((1 - Math.cos(clamp(turn, 0, Math.PI))) / 2) ** 1.3; // 0 sheltered side, 1 side the wind blows to

  // A lock follows the head down to its widest point, then hangs, while the wind carries it sideways.
  // `calm` (0-1) is how sheltered it is: there it curves in under the head towards the neck.
  // `fan` gathers its root towards the knot, `blow` is how far the tip is carried.
  const lock = ({ turn, from, to, width, r, blow, sweep, calm, fan = 0 }) => {
    const inked = rand() < 0.5 ? 1 : -1; // ink on one edge only keeps the lines thin
    parts.push(sheet(6, 12, (u, v) => {
      const across = u * 2 - 1, d = lerp(from, to, v);
      const a = lerp(turn, BACK, fan * (1 - smoothstep(v, 0, 0.6))) + sweep * v ** 1.5;
      const drop = Math.max(0, d - 1.4) * 0.3;
      const taper = Math.min(1, 0.45 + v * 1.6) * (1 - v ** 2.4);
      const [x, y, z] = onHead(Math.min(d, 1.4), a, r + (1 - across * across) * 0.006 - (1 - smoothstep(d, 0.5, 1.4)) * (r - 0.292));
      const w = across * width * taper;
      // Beside the head a lock would be seen edge-on, so it twists to face the viewer.
      const twist = smoothstep(v, 0, 0.6) * (1 - Math.max(0, Math.sin(a))) * 0.9 * (1 - calm * 0.6);
      const tuck = 1 - calm * smoothstep(drop, 0.06, 0.46) * 0.36;
      const slant = Math.min(1, blow * 5) * v; // carried sideways, so its width turns upright
      return {
        p: world([
          x * tuck - lerp(Math.sin(a), 1, twist) * w * (1 - slant * 0.4) - v ** 2.2 * blow,
          y - drop + v ** 5 * blow * 0.45 + w * slant * 0.9,
          z + Math.cos(a) * w * (1 - twist),
        ]),
        hatch: [across * 0.1, v * 0.4], tone: v > (fan ? 0.1 : 0.3) && across * inked > 0.7 ? 1 : 0,
      };
    }));
  };
  // `back` and `side` are how far the tips reach behind the head and beside it.
  const layers = [
    { count: 20, from: 1.2, back: 3.0, side: 2.8, r: 0.287, blow: 0.14 },
    { count: 18, from: 1.1, back: 2.8, side: 2.45, r: 0.294, blow: 0.22 },
    { count: 16, from: 1.0, back: 2.4, side: 2.1, r: 0.302, blow: 0.26 },
    { count: 15, from: KNOT, back: 2.1, side: 1.8, r: 0.31, blow: 0.25, fan: 0.8 },
    { count: 11, from: KNOT, back: 1.65, side: 1.45, r: 0.317, blow: 0.16, fan: 0.9 },
  ];
  for (const { count, from, back, side, r, blow, fan } of layers) {
    for (let i = 0; i < count; i++) {
      const turn = lerp(-0.6, Math.PI + 0.2, (i + 0.2 + rand() * 0.6) / count), behind = Math.max(0, Math.sin(turn)) ** 1.5;
      const left = leftness(turn);
      lock({
        turn, from, fan, calm: (1 - left) ** 3, r: lerp(0.3 + (r - 0.287) * 0.3, r, Math.min(1, left * 2)), to: lerp(side, back, behind) + (rand() - 0.5) * 0.35, width: 0.05 + rand() * 0.03,
        blow: blow * left * (0.6 + rand() * 0.7), sweep: lerp(0.5, 0.12, left) + (rand() - 0.5) * 0.2,
      });
    }
  }

  // Short locks at the nape that spill over the rim of the hood and lie on it.
  const loose = random(77);
  const onHood = (turn, out, up) => {
    const reach = out * (0.35 + 0.75 * Math.max(0, Math.sin(turn)) ** 2.2) + 0.03;
    return [Math.cos(turn) * (0.23 + reach), up - 0.41, Math.sin(turn) * (0.2 + reach) + out * 0.2];
  };
  const SPILL = 15;
  for (let i = 0; i < SPILL; i++) {
    const turn = lerp(0.35, 2.75, (i + 0.2 + loose() * 0.6) / SPILL), drift = 0.22 + loose() * 0.22;
    const length = 0.3 + loose() * 0.7, width = 0.03 + loose() * 0.028, inked = loose() < 0.5 ? 1 : -1;
    const path = new THREE.CatmullRomCurve3([
      onHead(1.4, turn - drift * 0.5, 0.275), [Math.cos(turn) * 0.265, -0.1, Math.sin(turn) * 0.278],
      onHood(turn + drift * 0.4, 0.08, 0.165), onHood(turn + drift * 0.8, lerp(0.1, 0.17, length), lerp(0.16, 0.12, length)),
      onHood(turn + drift * 1.3, lerp(0.12, 0.235, length), lerp(0.14, -0.02, length)),
    ].map((q) => new THREE.Vector3(...q)));
    parts.push(sheet(5, 14, (u, v) => {
      const across = u * 2 - 1, { x, y, z } = path.getPoint(v), w = across * width * Math.min(1, 0.5 + v) * (1 - v ** 3);
      return { p: world([x - Math.sin(turn) * w, y, z + Math.cos(turn) * w + (1 - across * across) * 0.006]), hatch: [across * 0.1, v * 0.4], tone: v > 0.15 && across * inked > 0.55 ? 1 : 0 };
    }));
  }

  // Top hair: one surface combed back from the hairline and pinched together at the knot,
  // with a line between neighbouring strands that starts at a different height each time.
  const knot = new THREE.Vector3(...onHead(KNOT, BACK, 1)).normalize();
  const STRANDS = 10, CELLS = 14;
  const starts = Array.from({ length: STRANDS + 1 }, () => 0.25 + rand() * 0.3);
  parts.push(sheet(STRANDS * CELLS, 20, (u, v, column) => {
    const turn = Math.PI - 0.3 + (Math.PI + 0.6) * u;
    const start = new THREE.Vector3(...onHead(1.3, turn, 1)).normalize();
    const angle = start.angleTo(knot);
    const dir = start.multiplyScalar(Math.sin((1 - v) * angle)).addScaledVector(knot, Math.sin(v * angle)).divideScalar(Math.sin(angle));
    const cell = column % CELLS, strand = Math.floor(column / CELLS);
    const r = 0.308 + Math.sin(v * Math.PI) * 0.012 + Math.sin((cell / CELLS) * Math.PI) * 0.012 * (1 - v * 0.6);
    return {
      p: world([dir.x * r * 0.96, dir.y * r * 1.1, dir.z * r]),
      hatch: [u * 2, v * 0.5], tone: cell <= (v > 0.85 ? 4 : v > 0.7 ? 2 : 1) && v > starts[strand] && v < 0.97 ? 1 : 0,
    };
  }));

  const geometry = mergeGeometries(parts).scale(k, k, k);
  const count = geometry.attributes.position.count;
  geometry.setAttribute('sway', new THREE.BufferAttribute(new Float32Array(count).fill(1).fill(0, 0, still), 1));
  // The graphics card moves the hair. It is lit flat, so its normals can stay as they are.
  const air = { value: new THREE.Vector3() }; // wind, gust, lift
  const motion = {
    name: 'hair', uniforms: { uAir: air },
    glsl: /* glsl */ `
    uniform vec3 uAir;
    attribute float sway;
    void moveVertex(inout vec3 p, inout vec3 n) {
      float wind = uAir.x, gust = uAir.y, lift = uAir.z;
      float x = ${glslFloat(hx)} - p.x / ${glslFloat(k)}, y = p.y / ${glslFloat(k)} - ${glslFloat(hy)};
      // Lower hair and hair carried away from the head hang loosest; the sheltered side stays put.
      float loose = sway * min(1.0, smoothstep(0.0, 0.4, 0.12 - y) + max(0.0, -x - 0.28) * 5.0);
      float side = 0.2 + 0.8 * smoothstep(-0.12, 0.3, -x);
      float wave = sin(wind * 3.4 + x * 9.0 + y * 5.0), slow = sin(wind * 1.5 + y * 4.0);
      p += loose * ${glslFloat(k)} * vec3(
        side * (0.03 + slow * 0.03 + wave * 0.015 + gust * 0.16),
        side * (0.01 + wave * 0.035 + max(lift, -0.3) * 0.14),
        0.03 + wave * 0.02 + gust * 0.06);
    }`,
  };
  const update = ({ wind, gust, lift }) => air.value.set(wind % WIND_LOOP, gust, lift);
  geometry.computeVertexNormals();
  return { geometry, motion, update };
}

// Chiselled rocks: a ball sliced by random planes, then roughened with strata.
function debris({ height }) {
  return [0, 1, 2, 3].map((variant) => {
    const rand = random(101 + variant * 37);
    const planes = Array.from({ length: 15 }, () => ({
      n: new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(), d: 0.58 + rand() * 0.28,
    }));
    const source = new THREE.IcosahedronGeometry(1, 15);
    source.deleteAttribute('uv');
    source.deleteAttribute('normal');
    const geometry = mergeVertices(source, 1e-4);
    const p = geometry.attributes.position, q = new THREE.Vector3(), seed = variant * 9.1;
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i);
      for (const { n, d } of planes) {
        const over = q.dot(n) - d;
        if (over > 0) q.addScaledVector(n, -over);
      }
      const strata = noise(q.x * 1.2 + seed, q.y * 9, q.z * 1.2) * 0.05;
      const lumps = noise(q.x * 3 + seed, q.y * 3, q.z * 3) * 0.09;
      q.multiplyScalar(1 + strata + lumps);
      p.setXYZ(i, q.x * (1.45 + variant * 0.08), q.y * 0.85, q.z);
    }
    geometry.scale(height / 1.7, height / 1.7, height / 1.7);
    geometry.computeVertexNormals();
    return { geometry, variant, tone: 0.36, fill: 0.14 };
  });
}

export const standins = { pillar, ring, steps, ground, figure, hoodie, debris };
