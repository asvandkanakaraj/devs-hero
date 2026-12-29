// Small helpers shared by the generated stand-ins.
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

const perlin = new ImprovedNoise();
export const noise = (x, y = 0, z = 0) => perlin.noise(x + 91.3, y + 47.7, z + 13.1);
export const { lerp, clamp, smoothstep } = THREE.MathUtils;

export function random(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// A tapered limb between two points, with rounded ends.
export function limb(from, to, r1, r2) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const length = a.distanceTo(b);
  const points = [];
  for (let i = 0; i <= 6; i++) { const t = (i / 6 - 1) * Math.PI / 2; points.push(new THREE.Vector2(Math.cos(t) * r1, Math.sin(t) * r1)); }
  for (let i = 0; i <= 6; i++) { const t = (i / 6) * Math.PI / 2; points.push(new THREE.Vector2(Math.cos(t) * r2, length + Math.sin(t) * r2)); }
  return new THREE.LatheGeometry(points, 20)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()))
    .translate(a.x, a.y, a.z);
}

// Sheet of nu x nv cells. at(u, v) returns { p: [x, y, z], hatch: [across, along], tone }.
// `hatch` tells the ink shader how lines run over the surface; `tone` adds darkness.
export function sheet(nu, nv, at, flip = false) {
  const count = (nu + 1) * (nv + 1);
  const position = new Float32Array(count * 3), hatch = new Float32Array(count * 2), tone = new Float32Array(count);
  const index = [];
  for (let j = 0, i = 0; j <= nv; j++) {
    for (let k = 0; k <= nu; k++, i++) {
      const s = at(k / nu, j / nv, k, j);
      position.set(s.p, i * 3);
      hatch.set(s.hatch, i * 2);
      tone[i] = s.tone ?? 0;
      if (j < nv && k < nu) {
        const a = i, b = i + 1, c = i + nu + 1, d = c + 1;
        index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('hatch', new THREE.BufferAttribute(hatch, 2));
  g.setAttribute('tone', new THREE.BufferAttribute(tone, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// The entity's own units: body measures were set at 3.4 tall, then the legs got LEG longer.
export const LEG = 0.5;
export const FIGURE_HEIGHT = 3.4 + LEG;

// Same result as geometry.computeVertexNormals(), but fast enough to run on moving cloth every frame.
export function updateNormals(geometry) {
  const p = geometry.attributes.position.array, n = geometry.attributes.normal.array, index = geometry.index.array;
  n.fill(0);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    const ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2];
    const vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z;
    n[b] += x; n[b + 1] += y; n[b + 2] += z;
    n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  for (let i = 0; i < n.length; i += 3) {
    const length = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= length; n[i + 1] /= length; n[i + 2] /= length;
  }
  geometry.attributes.normal.needsUpdate = true;
}
