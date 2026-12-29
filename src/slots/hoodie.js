// Zip hoodie worn over the shoulders with the arms out of the sleeves, hood down.
// Wind comes from behind the pillars straight at the viewer, so the back billows
// towards the camera and both empty sleeves fly out, one each side, cuffs open.
import * as THREE from 'three';
import { FIGURE_HEIGHT, LEG, lerp, sheet, updateNormals, smoothstep } from './geometry.js';

// Rest shape. Each row runs from the left front edge, round the back, to the right
// front edge. `t` is the distance from neck (0) to hem (1).
const mirrored = (edge, side, back) => [edge, side, back, [-side[0], side[1], side[2]], [-edge[0], edge[1], edge[2]]];
const ROWS = [
  { t: 0.0, points: mirrored([-0.19, 2.62, -0.18], [-0.23, 2.67, 0.05], [0, 2.7, 0.18]) },
  { t: 0.14, points: mirrored([-0.64, 2.34, -0.12], [-0.56, 2.48, 0.2], [0, 2.52, 0.36]) },
  { t: 0.45, points: mirrored([-0.84, 1.96, 0.1], [-0.64, 2.0, 0.56], [0, 2.04, 0.68]) },
  { t: 0.75, points: mirrored([-1.0, 1.62, 0.32], [-0.72, 1.58, 0.82], [0, 1.6, 0.94]) },
  { t: 1.0, points: mirrored([-1.12, 1.34, 0.62], [-0.74, 1.2, 1.06], [0, 1.22, 1.18]) },
];

const vectorRows = ROWS.map((row) => new THREE.CatmullRomCurve3(row.points.map((p) => new THREE.Vector3(...p))));

function hermite(t, get) {
  let i = 0;
  while (i < ROWS.length - 2 && t > ROWS[i + 1].t) i++;
  const a = ROWS[i].t, b = ROWS[i + 1].t, h = b - a, x = (t - a) / h;
  const slope = (j) => {
    const lo = Math.max(j - 1, 0), hi = Math.min(j + 1, ROWS.length - 1);
    return (get(hi) - get(lo)) / (ROWS[hi].t - ROWS[lo].t);
  };
  const x2 = x * x, x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * get(i) + (x3 - 2 * x2 + x) * h * slope(i)
    + (3 * x2 - 2 * x3) * get(i + 1) + (x3 - x2) * h * slope(i + 1);
}

function restPoint(s, t) {
  const pts = vectorRows.map((c) => c.getPoint(s));
  const [x, y, z] = ['x', 'y', 'z'].map((axis) => hermite(t, (j) => pts[j][axis]));
  return [x, y + LEG, z];
}

const S = 72, T = 54, RIB = 0.9;

export function hoodie({ height, print, hood: hoodState }) {
  const k = height / FIGURE_HEIGHT;
  // The last stretch is the ribbed hem: pulled in, with tighter lines.
  const body = sheet(S, T, (s, t) => ({ p: restPoint(s, t), hatch: [s * 3.4, t * 2], tone: t > RIB ? 0.53 : 0 }), true);
  const rest = body.attributes.position.array.slice();
  const normals = body.attributes.normal.array.slice();
  const moved = body.attributes.position.array;

  // Print: laid out by distance along the cloth, so it stays rectangular on the back.
  if (print) {
    const uv = new Float32Array((S + 1) * (T + 1) * 2);
    const width = print.width * 1.28, tall = width / print.aspect;
    const gap = (a, b) => Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]);
    const middle = S / 2, top = Math.round(print.top * T);
    const at = (j, c) => j * (S + 1) + c;
    for (let j = 0; j <= T; j++) {
      let down = 0;
      for (let r = Math.min(j, top); r < Math.max(j, top); r++) down += gap(at(r, middle), at(r + 1, middle));
      const v = 1 - ((j < top ? -down : down) / tall);
      for (const side of [-1, 1]) {
        for (let n = 0, across = 0; n <= middle; n++) {
          const c = middle + side * n;
          if (n) across += gap(at(j, c), at(j, c - side));
          uv.set([0.5 + (side * across) / width, v], at(j, c) * 2);
        }
      }
    }
    body.setAttribute('print', new THREE.BufferAttribute(uv, 2));
  }

  // Wind: waves that travel from the shoulders and grow towards the free hem,
  // plus long folds that fan out from the shoulders.
  function pose({ wind, gust, lift }) {
    for (let j = 0, i = 0; j <= T; j++) {
      const t = j / T;
      const free = smoothstep(t, 0.1, 1) ** 1.2;
      const folds = smoothstep(t, 0.1, 0.45);
      for (let c = 0; c <= S; c++, i += 3) {
        const s = c / S;
        // The printed back stays calm; the sides and the hem carry the wind.
        const lively = Math.max(smoothstep(Math.abs(s - 0.5), 0.16, 0.4), smoothstep(t, 0.8, 1) * 0.6);
        const wave = Math.sin(t * 5 - wind * 3 + s * 2.4) * 0.16 + Math.sin(t * 9 - wind * 5.1 - s * 6) * 0.07;
        const fold = (0.5 - Math.abs(Math.sin(s * 10.5 + Math.sin(s * 9) * 0.8 + t * 1.6 + Math.sin(t * 4 - wind) * 0.35)) ** 0.7)
          * 0.24 * (0.35 + 0.65 * Math.sin(s * 7 + 1.2) ** 2) * (1 - 0.6 * smoothstep(t, 0.72, RIB))
          + Math.sin(s * 13 - t * 6 - wind * 0.7) * 0.04;
        const out = free * wave * (0.3 + 0.9 * lively) * (1 + gust * 0.7) + folds * fold * (0.12 + 0.88 * lively);
        const up = free * (Math.sin(wind * 1.3 - t * 3) * 0.1 + Math.sin(s * 4 - wind * 1.9) * 0.09 + lift * 0.4);
        moved[i] = (rest[i] * (1 + free * gust * 0.12) + normals[i] * out + free * Math.sin(wind * 1.6 - t * 2) * 0.1) * k;
        moved[i + 1] = (rest[i + 1] + normals[i + 1] * out + up) * k;
        moved[i + 2] = (rest[i + 2] + normals[i + 2] * out) * k;
      }
    }
    body.attributes.position.needsUpdate = true;
    updateNormals(body);
  }

  // Hood, down: stands at the neck, folds over a rim and hangs as a pouch on the back.
  const HOOD = [[0, 0], [0.02, 0.1], [0.08, 0.15], [0.17, 0.1], [0.23, -0.04], [0.23, -0.2], [0.18, -0.34], [0.06, -0.34]];
  const profile = new THREE.CatmullRomCurve3(HOOD.map(([out, up]) => new THREE.Vector3(out, up, 0)));
  const hood = sheet(48, 40, (s, v) => {
    const [x, y, z] = restPoint(s, 0);
    const { x: out, y: up } = profile.getPoint(v);
    const back = Math.sin(Math.PI * s) ** 2.2; // full at the back, thin at the front
    const reach = out * (0.35 + 0.75 * back);
    const length = Math.hypot(x, z);
    const crease = Math.sin(s * 23 + v * 3) * 0.018 * smoothstep(v, 0.2, 0.6);
    return {
      p: [
        (x + (x / length) * (reach + crease)) * k,
        (y - 0.04 + (up > 0 ? up * (0.6 + 0.4 * back) : up * (0.12 + 0.88 * back ** 1.4))) * k,
        (z + (z / length) * (reach + crease) + back * v * 0.1) * k,
      ],
      hatch: [s * 2.2, v],
    };
  }, true);

  // Hood, up: a pointed shell over the head, open at the front.
  const raised = () => sheet(56, 40, (u, v) => {
    const a = lerp(-0.62, Math.PI + 0.62, u); // PI / 2 faces the viewer
    const polar = lerp(0.02, 2.35, v), neck = smoothstep(v, 0.62, 1);
    const seam = Math.exp(-(((u - 0.5) / 0.02) ** 2)) * 0.012;
    const r = 0.395 + seam + Math.sin(a * 5 + v * 7) * 0.012 * v;
    const x = Math.sin(polar) * Math.cos(a) * r * 0.92, z = Math.sin(polar) * Math.sin(a) * r * 1.08;
    const spread = lerp(1, 1.75, neck);
    const peak = Math.exp(-((polar - 0.75) ** 2) * 5) * Math.max(0, Math.sin(a)) * 0.07;
    return { p: [x * spread * k, (3.08 + LEG + Math.cos(polar) * r * lerp(1.2, 1.9, neck) + peak) * k, (z * spread + peak) * k], hatch: [a * 0.4, v * 1.1] };
  }, true);

  // Empty sleeves: cloth tubes of fixed length. Each starts wide inside the shoulder, so it
  // grows out of the body, then hangs in the wind from there.
  const AROUND = 32, ALONG = 56, CUFF = 0.88, LENGTH = 1.5;
  const sleeves = [
    { column: Math.round(S * 0.19), side: -1, phase: 0, rise: 0.1 },
    { column: Math.round(S * 0.81), side: 1, phase: 1.9, rise: -0.12 },
  ].map((o) => ({
    ...o,
    centres: Array.from({ length: ALONG + 1 }, () => new THREE.Vector3()),
    geometry: sheet(AROUND, ALONG, (u, v) => ({ p: [0, 0, 0], hatch: [u * 1.05, v * LENGTH], tone: v > CUFF ? 0.53 : 0 })),
  }));

  const n = new THREE.Vector3(), tangent = new THREE.Vector3(), across = new THREE.Vector3(), q = new THREE.Vector3();
  function poseSleeve({ geometry, column, side, phase, rise, centres }, { wind, gust, lift }) {
    const p = geometry.attributes.position;
    const anchor = (Math.round(0.2 * T) * (S + 1) + column) * 3;
    // Start inside the body, just under the shoulder seam.
    centres[0].set(moved[anchor] - side * 0.27 * k, moved[anchor + 1] - 0.09 * k, moved[anchor + 2] - 0.2 * k);
    for (let j = 1; j <= ALONG; j++) {
      const v = j / ALONG, loose = smoothstep(v, 0.12, 0.6);
      // Leaves the shoulder like an arm would, then turns into the wind towards the viewer.
      tangent.set(
        side * (0.86 - 0.2 * loose + Math.sin(wind * 2.1 + phase - v * 3) * 0.16 * loose),
        -0.62 + loose * (0.62 + rise + lift * 0.45) + Math.sin(wind * 3.1 + phase - v * 5) * 0.42 * loose * (1 + gust * 0.4),
        0.14 + loose * (0.55 + Math.sin(wind * 2.6 + phase - v * 4) * 0.2),
      ).normalize();
      centres[j].copy(centres[j - 1]).addScaledVector(tangent, (LENGTH / ALONG) * k);
    }
    n.set(0, 0, 1);
    for (let j = 0, i = 0; j <= ALONG; j++) {
      const v = j / ALONG;
      tangent.subVectors(centres[Math.min(j + 1, ALONG)], centres[Math.max(j - 1, 0)]).normalize();
      n.addScaledVector(tangent, -n.dot(tangent)).normalize(); // carried along, so the tube never twists
      across.crossVectors(tangent, n);
      const cuff = v > CUFF;
      const radius = lerp(0.235, 0.158, smoothstep(v, 0.08, 0.42)) + 0.02 * smoothstep(v, 0.5, CUFF) - (cuff ? 0.045 : 0);
      for (let c = 0; c <= AROUND; c++, i++) {
        const a = (c / AROUND) * Math.PI * 2;
        const crease = cuff ? 1 : 1 + smoothstep(v, 0.15, 0.35)
          * (Math.sin(v * 26 + Math.cos(a) * 2.4 - wind * 1.5) * 0.06 + Math.sin(v * 12 - Math.cos(a + phase) * 3 + phase) * 0.07);
        q.copy(centres[j]).addScaledVector(n, Math.cos(a) * radius * crease * 0.88 * k).addScaledVector(across, Math.sin(a) * radius * crease * k);
        p.setXYZ(i, q.x, q.y, q.z);
      }
    }
    p.needsUpdate = true;
    updateNormals(geometry);
  }

  const update = (state) => {
    pose(state);
    sleeves.forEach((sleeve) => poseSleeve(sleeve, state));
  };
  update({ wind: 0, gust: 0, lift: 0 });

  return [
    { geometry: body, doubleSided: true, update },
    { geometry: hoodState === 'up' ? raised() : hood, doubleSided: true },
    ...sleeves.map(({ geometry }) => ({ geometry, doubleSided: true, hollow: true })),
  ];
}
