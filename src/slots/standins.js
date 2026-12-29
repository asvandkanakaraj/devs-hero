// Generated stand-in art, one builder per slot, each returning a list of parts:
//   geometry      stands on y = 0, scaled to slot.height
//   tint          multiplies the slot colour
//   tone          extra darkness 0-1, so a part is hatched even when lit
//   fill          bounce light 0-1, so shadowed sides show lines instead of solid black
//   variant       with several variants, positions take turns using them
//   pale, flat    pale part of a dark piece; flat = no hatching
//   doubleSided, hollow (inside is solid black), update(state) for animation
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { FIGURE_HEIGHT, LEG, box, clamp, lerp, limb, noise, random, sheet, smoothstep } from './geometry.js';
import { hoodie } from './hoodie.js';

// Weathered column: rough round shaft between stacked, chipped slabs.
function pillar({ height }) {
  const parts = [];
  for (let variant = 0; variant < 4; variant++) {
    const seed = variant * 17.3;
    const shaft = sheet(48, 52, (u, v) => {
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
  const N = 620;
  return [
    { geometry: sheet(N, 44, (u, v) => {
      const s = arc(u), y = v * topAt(s);
      return { p: point(u, face(s, y), y), hatch: [s, y] };
    }), tone: 0.3 },
    { geometry: sheet(N, 8, (u, v) => {
      const s = arc(u), y = topAt(s);
      return { p: point(u, lerp(face(s, y), outer, v), y + noise(s, v * 6) * 0.12 * Math.min(1, v * 8)), hatch: [s, v * 8] };
    }) },
    { geometry: sheet(N, 6, (u, v) => {
      const s = arc(u);
      return { p: point(u, lerp(outer, face(s, 0), v), 0), hatch: [s, v * 8] };
    }), tone: 0.5 },
  ];
}

// Raised floor for the pillars with wide steps down to the front ground.
function steps({ height }) {
  const count = 6, rise = height / count, run = 0.5, W = 90;
  const blocks = [], risers = [];
  for (let i = 0; i < count; i++) {
    const front = -i * run;
    blocks.push(box(W, rise, 38 + front, 0, rise * (i + 0.5), front - (38 + front) / 2));
    risers.push(new THREE.PlaneGeometry(W, rise * 0.8).translate(0, rise * (i + 0.45), front + 0.01));
  }
  return [
    { geometry: mergeGeometries(blocks) },
    { geometry: mergeGeometries(risers), tone: 0.42 },
  ];
}

// Front ground: runs forward over the top, bends at the edge, then down the rough face,
// which sinks into solid black.
function ground({ height }) {
  const W = 64, D = 10, topRows = 12, faceRows = 90;
  const geometry = sheet(520, topRows + faceRows, (u, v, k, row) => {
    const x = (u - 0.5) * W;
    const edge = noise(x * 0.5, 3) * 0.7 + noise(x * 2.1, 9) * 0.25;
    if (row <= topRows) {
      const t = row / topRows;
      return { p: [x, height - (row === topRows ? 0.05 : 0), -D / 2 + t * D + t ** 6 * edge], hatch: [x, t * D] };
    }
    const y = ((row - topRows) / faceRows) * height;
    const grow = Math.min(1, y * 1.5);
    const rough = noise(x * 0.5, y * 0.35, 20) * 1.5 + noise(x * 1.3, y * 0.7, 50) * 0.75 + noise(x * 3.3, y * 1.2, 80) * 0.22;
    const sink = y + noise(x * 0.8, 31) * 1.3 + noise(x * 3, 12) * 0.5;
    return {
      p: [x, height - y, D / 2 + edge * (1 - grow) + (rough - y * 0.05) * grow],
      hatch: [x + rough * 0.25, y],
      tone: 0.52 * grow + smoothstep(sink, 0.9, 2.6),
    };
  }, true);
  return [{ geometry }];
}

// The entity, seen from behind: dark clothes, plain white head and hands, white hair.
function figure({ height }) {
  const k = height / FIGURE_HEIGHT;
  const up = (y) => y + LEG;
  const merge = (list) => mergeGeometries(list.map((g) => g.toNonIndexed())).scale(k, k, k);
  const HEAD = [0, up(3.06), -0.02];

  const torso = new THREE.LatheGeometry(
    [[0.01, 1.4], [0.33, 1.42], [0.34, 1.75], [0.4, 2.05], [0.48, 2.3], [0.45, 2.45], [0.28, 2.58], [0.13, 2.66]]
      .map(([x, y]) => new THREE.Vector2(x, up(y))), 32).scale(1, 1, 0.58);
  const clothes = [torso], shoes = [], tabs = [];
  const skin = [
    new THREE.SphereGeometry(0.25, 32, 24).scale(0.88, 1.16, 1).translate(...HEAD),
    limb([0, up(2.55), 0], [0, up(2.9), 0], 0.11, 0.1),
  ];
  for (const side of [-1, 1]) {
    const step = side * 0.04; // one foot slightly ahead
    clothes.push(trouserLeg(side, step));
    const place = (g) => g.scale(1.18, 1.12, 1.12).rotateY(-side * 0.16).translate(side * 0.25, 0, step);
    const { sole, upper } = shoe();
    shoes.push(place(upper));
    tabs.push(place(plain(sole)), place(plain(box(0.07, 0.12, 0.03, 0, 0.2, 0.172))));
    const elbow = [side * 0.66, up(1.88), 0.04], wrist = [side * 0.7, up(1.34), -0.04];
    skin.push(
      limb([side * 0.47, up(2.34), 0], elbow, 0.12, 0.095), limb(elbow, wrist, 0.095, 0.06),
      new THREE.SphereGeometry(0.1, 16, 12).scale(0.7, 1.2, 1).translate(side * 0.71, up(1.24), -0.05),
      ...[-1.5, -0.5, 0.5, 1.5].map((f) => limb([side * 0.71, up(1.2), -0.05 + f * 0.045], [side * 0.7, up(1.03), -0.06 + f * 0.05], 0.032, 0.024)),
    );
  }
  const locks = hair(HEAD, k);
  return [
    { geometry: merge(clothes.map(plain)) },
    { geometry: merge(shoes.map(plain)), pale: true, tone: 0.1, fill: 0.4 },
    { geometry: merge(tabs), pale: true, flat: true, tint: 0.006 },
    { geometry: merge(skin), pale: true, flat: true },
    { ...locks, pale: true, fill: 1, doubleSided: true },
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
function trouserLeg(side, step) {
  const top = 1.52 + LEG, bottom = 0.29;
  return sheet(36, 80, (u, v) => {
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
  const loft = (at) => sheet(32, 26, (u, v) => {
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

// Hair: big overlapping locks in three layers, falling from the crown to the nape.
// Lines are drawn only along the edges of each lock, so it stays clean. Tips move in the wind.
function hair([hx, hy, hz], k) {
  const rand = random(23);
  const onHead = (polar, turn, r) => [Math.sin(polar) * Math.cos(turn) * r * 0.92, Math.cos(polar) * r * 1.14, Math.sin(polar) * Math.sin(turn) * r];
  const world = ([x, y, z]) => [hx + x, hy + 0.02 + y, hz + z];
  const parts = [sheet(40, 16, (u, v) => ({ p: world(onHead(v * 1.75, u * Math.PI * 2, 0.272)), hatch: [0, 0] }), true)];
  // turn: PI / 2 faces the viewer
  const layers = [
    { count: 11, from: 0.8, to: 2.12, front: 1.5, width: 0.115, r: 0.278, flick: 0.075 },
    { count: 9, from: 0.4, to: 1.6, front: 1.3, width: 0.125, r: 0.296, flick: 0.085 },
    { count: 7, from: 0.0, to: 1.05, front: 0.95, width: 0.12, r: 0.312, flick: 0.07 },
  ];
  for (const { count, from, to, front, width, r, flick } of layers) {
    for (let i = 0; i < count; i++) {
      const turn = ((i + rand() * 0.45) / count) * Math.PI * 2;
      const back = 0.5 + 0.5 * Math.sin(turn);
      const end = lerp(front, to, back) + (rand() - 0.5) * 0.28;
      const sweep = 0.3 + (rand() - 0.5) * 0.5; // all locks lean the same way, like a real whorl
      const wide = width * (0.85 + rand() * 0.4), tip = flick * (0.5 + rand());
      parts.push(sheet(14, 12, (u, v) => {
        const across = u * 2 - 1, polar = lerp(from, end, v);
        const taper = Math.min(1, 0.45 + v * 1.6) * (1 - v ** 3);
        const [x, y, z] = onHead(polar, turn + sweep * v * v, r + (1 - across * across) * 0.028 * taper + v ** 3 * tip);
        const direction = turn + sweep * v * v;
        const w = across * wide * taper;
        return {
          p: world([x - Math.sin(direction) * w, y, z + Math.cos(direction) * w]),
          hatch: [across * 0.1, v * 0.4],
          tone: Math.abs(across) > 0.8 && v > 0.42 ? 1.3 : 0,
        };
      }));
    }
  }
  const geometry = mergeGeometries(parts);
  const p = geometry.attributes.position, rest = p.array.slice();
  const update = ({ wind, gust, lift }) => {
    for (let i = 0; i < rest.length; i += 3) {
      const x = rest[i] - hx, y = rest[i + 1] - hy, z = rest[i + 2] - hz;
      const free = smoothstep(Math.hypot(x / 0.92, y / 1.14, z), 0.31, 0.42);
      const sway = Math.sin(wind * 4 + x * 7 + y * 5);
      p.array[i] = (rest[i] + free * Math.sin(wind * 3.1 + y * 6) * 0.03) * k;
      p.array[i + 1] = (rest[i + 1] + free * (0.02 + sway * 0.025 + lift * 0.08)) * k;
      p.array[i + 2] = (rest[i + 2] + free * (0.03 + sway * 0.03 + gust * 0.05)) * k;
    }
    p.needsUpdate = true; // the hair is lit flat, so its normals can stay as they were
  };
  update({ wind: 0, gust: 0, lift: 0 });
  geometry.computeVertexNormals();
  return { geometry, update };
}

// Chiselled rocks: a ball sliced by random planes, then roughened with strata.
function debris({ height }) {
  return [0, 1, 2, 3].map((variant) => {
    const rand = random(101 + variant * 37);
    const planes = Array.from({ length: 15 }, () => ({
      n: new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(), d: 0.58 + rand() * 0.28,
    }));
    const source = new THREE.IcosahedronGeometry(1, 26);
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
