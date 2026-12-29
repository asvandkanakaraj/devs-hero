// Zip hoodie worn over the shoulders with the arms out of the sleeves, hood down.
// Wind comes from behind the pillars straight at the viewer, so the back billows
// towards the camera and both empty sleeves fly out, one each side, cuffs open.
import * as THREE from 'three';
import { FIGURE_HEIGHT, LEG, WIND_LOOP, floatTexture, glslFloat, lerp, sheet, smoothstep } from './geometry.js';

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

// Column and row of every vertex, so the graphics card can find its neighbours.
function addGrid(geometry, columns, rows) {
  const grid = new Float32Array((columns + 1) * (rows + 1) * 2);
  for (let j = 0, i = 0; j <= rows; j++) for (let c = 0; c <= columns; c++, i += 2) grid.set([c, j], i);
  geometry.setAttribute('grid', new THREE.BufferAttribute(grid, 2));
}

export function hoodie({ height, print, hood: hoodState }) {
  const k = height / FIGURE_HEIGHT;
  // The last stretch is the ribbed hem: pulled in, with tighter lines.
  const body = sheet(S, T, (s, t) => ({ p: restPoint(s, t), hatch: [s * 3.4, t * 2], tone: t > RIB ? 0.53 : 0 }), true);
  addGrid(body, S, T);
  const rest = body.attributes.position.array.slice();
  const normals = body.attributes.normal.array.slice();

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

  // The graphics card moves the cloth. It reads the shape at rest from a small table: positions in
  // the lower half, normals in the upper half, one entry per vertex.
  const table = new Float32Array((S + 1) * (T + 1) * 2 * 4);
  for (let i = 0; i < rest.length / 3; i++) {
    table.set(rest.subarray(i * 3, i * 3 + 3), i * 4);
    table.set(normals.subarray(i * 3, i * 3 + 3), ((S + 1) * (T + 1) + i) * 4);
  }
  for (let i = 0; i < rest.length; i++) body.attributes.position.array[i] *= k;
  const air = { value: new THREE.Vector3() }; // wind, gust, lift
  const shared = { uAir: air, uRest: { value: floatTexture(table, S + 1, (T + 1) * 2) } };

  // Wind: waves that travel from the shoulders and grow towards the free hem,
  // plus long folds that fan out from the shoulders.
  const bodyGlsl = /* glsl */ `
    uniform vec3 uAir;
    uniform highp sampler2D uRest;
    vec3 bodyPoint(ivec2 cell) {
      float s = float(cell.x) / ${S}.0, t = float(cell.y) / ${T}.0;
      vec3 rest = texelFetch(uRest, cell, 0).xyz, away = texelFetch(uRest, cell + ivec2(0, ${T + 1}), 0).xyz;
      float wind = uAir.x, gust = uAir.y, lift = uAir.z;
      float loose = pow(smoothstep(0.1, 1.0, t), 1.2), folds = smoothstep(0.1, 0.45, t);
      // The printed back stays calm; the sides and the hem carry the wind.
      float lively = max(smoothstep(0.16, 0.4, abs(s - 0.5)), smoothstep(0.8, 1.0, t) * 0.6);
      float wave = sin(t * 5.0 - wind * 3.0 + s * 2.4) * 0.16 + sin(t * 9.0 - wind * 5.1 - s * 6.0) * 0.07;
      float ridge = sin(s * 7.0 + 1.2);
      float fold = (0.5 - pow(abs(sin(s * 10.5 + sin(s * 9.0) * 0.8 + t * 1.6 + sin(t * 4.0 - wind) * 0.35)), 0.7))
        * 0.24 * (0.35 + 0.65 * ridge * ridge) * (1.0 - 0.6 * smoothstep(0.72, ${glslFloat(RIB)}, t))
        + sin(s * 13.0 - t * 6.0 - wind * 0.7) * 0.04;
      float outward = loose * wave * (0.3 + 0.9 * lively) * (1.0 + gust * 0.7) + folds * fold * (0.12 + 0.88 * lively);
      float up = loose * (sin(wind * 1.3 - t * 3.0) * 0.1 + sin(s * 4.0 - wind * 1.9) * 0.09 + lift * 0.4);
      vec3 p = rest + away * outward;
      p.x += rest.x * loose * gust * 0.12 + loose * sin(wind * 1.6 - t * 2.0) * 0.1;
      p.y += up;
      return p * ${glslFloat(k)};
    }`;
  const bodyMotion = {
    name: 'hoodie-body', uniforms: shared,
    glsl: `attribute vec2 grid;${bodyGlsl}
    void moveVertex(inout vec3 p, inout vec3 n) {
      ivec2 c = ivec2(grid), last = ivec2(${S}, ${T});
      p = bodyPoint(c);
      vec3 across = bodyPoint(min(c + ivec2(1, 0), last)) - bodyPoint(max(c - ivec2(1, 0), ivec2(0)));
      vec3 down = bodyPoint(min(c + ivec2(0, 1), last)) - bodyPoint(max(c - ivec2(0, 1), ivec2(0)));
      n = normalize(cross(down, across));
    }`,
  };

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
    spine: floatTexture(new Float32Array(3 * (ALONG + 1) * 4), 3, ALONG + 1),
    geometry: sheet(AROUND, ALONG, (u, v) => ({ p: [0, 0, 0], hatch: [u * 1.05, v * LENGTH], tone: v > CUFF ? 0.53 : 0 })),
  }));

  sleeves.forEach(({ geometry }) => addGrid(geometry, AROUND, ALONG));

  // Only the line through the middle of each sleeve is worked out here, because every point depends on
  // the one before it. The graphics card wraps the cloth round it.
  const n = new THREE.Vector3(), tangent = new THREE.Vector3(), across = new THREE.Vector3();
  function poseSleeve({ side, phase, rise, centres, spine }, { wind, gust, lift }) {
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
    const data = spine.image.data;
    for (let j = 0; j <= ALONG; j++) {
      tangent.subVectors(centres[Math.min(j + 1, ALONG)], centres[Math.max(j - 1, 0)]).normalize();
      n.addScaledVector(tangent, -n.dot(tangent)).normalize(); // carried along, so the tube never twists
      across.crossVectors(tangent, n);
      centres[j].toArray(data, j * 12);
      n.toArray(data, j * 12 + 4);
      across.toArray(data, j * 12 + 8);
    }
    spine.needsUpdate = true;
  }
  const sleeveMotion = ({ column, side, phase, spine }) => ({
    name: 'hoodie-sleeve',
    uniforms: { ...shared, uSpine: { value: spine }, uSleeve: { value: new THREE.Vector3(column, side, phase) } },
    glsl: `attribute vec2 grid;${bodyGlsl}
    uniform highp sampler2D uSpine;
    uniform vec3 uSleeve; // column of the shoulder it grows from, side, phase
    vec3 sleevePoint(int column, int row) {
      float v = float(row) / ${ALONG}.0, a = float(column) / ${AROUND}.0 * 6.28318530718, phase = uSleeve.z;
      float cuff = v > ${glslFloat(CUFF)} ? 1.0 : 0.0;
      float radius = mix(0.235, 0.158, smoothstep(0.08, 0.42, v)) + 0.02 * smoothstep(0.5, ${glslFloat(CUFF)}, v) - cuff * 0.045;
      float crease = 1.0 + (1.0 - cuff) * smoothstep(0.15, 0.35, v)
        * (sin(v * 26.0 + cos(a) * 2.4 - uAir.x * 1.5) * 0.06 + sin(v * 12.0 - cos(a + phase) * 3.0 + phase) * 0.07);
      return texelFetch(uSpine, ivec2(0, row), 0).xyz
        + (texelFetch(uSpine, ivec2(1, row), 0).xyz * cos(a) * 0.88 + texelFetch(uSpine, ivec2(2, row), 0).xyz * sin(a)) * radius * crease * ${glslFloat(k)};
    }
    void moveVertex(inout vec3 p, inout vec3 n) {
      ivec2 c = ivec2(grid);
      // Starts inside the body, just under the shoulder seam.
      vec3 start = bodyPoint(ivec2(int(uSleeve.x), ${Math.round(0.2 * T)})) - vec3(uSleeve.y * 0.27, 0.09, 0.2) * ${glslFloat(k)};
      p = start + sleevePoint(c.x, c.y);
      vec3 around = sleevePoint(c.x + 1, c.y) - sleevePoint(c.x - 1, c.y);
      vec3 along = sleevePoint(c.x, min(c.y + 1, ${ALONG})) - sleevePoint(c.x, max(c.y - 1, 0));
      n = normalize(cross(around, along));
    }`,
  });

  const update = (state) => {
    air.value.set(state.wind % WIND_LOOP, state.gust, state.lift);
    sleeves.forEach((sleeve) => poseSleeve(sleeve, state));
  };
  update({ wind: 0, gust: 0, lift: 0 });

  return [
    { geometry: body, doubleSided: true, motion: bodyMotion, update },
    { geometry: hoodState === 'up' ? raised() : hood, doubleSided: true },
    ...sleeves.map((sleeve) => ({ geometry: sleeve.geometry, motion: sleeveMotion(sleeve), doubleSided: true, hollow: true })),
  ];
}
