// Thin torn slivers drifting diagonally. They wrap round the camera, so a small
// number fills the screen at every scroll position.
import * as THREE from 'three';
import { encode, flatMaterial } from './ink/material.js';
import { random } from './slots/geometry.js';

export function buildParticles({ count, speed, length, angle, black = 0.35 }) {
  const rand = random(77);
  // A lopsided splinter, pointed at both ends.
  const shape = [[-0.5, 0], [-0.2, 0.3], [0.12, 0.5], [0.5, 0.05], [0.15, -0.35], [-0.25, -0.42]];
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(shape.flatMap(([x, y]) => [x, y, 0]), 3));
  geometry.setIndex([0, 5, 1, 1, 5, 4, 1, 4, 2, 2, 4, 3]);
  const seed = [], form = [];
  for (let i = 0; i < count; i++) {
    seed.push(rand(), rand(), rand(), 0.6 + rand() * 0.8);
    const l = length * (0.12 + 0.88 * rand() ** 3);
    form.push(l, l * (0.07 + rand() * 0.09), THREE.MathUtils.degToRad(angle + (rand() - 0.5) * 26), rand() < black ? 1 : 0);
  }
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 4));
  geometry.setAttribute('form', new THREE.InstancedBufferAttribute(new Float32Array(form), 4));
  geometry.instanceCount = count;

  const material = flatMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uDrift: { value: new THREE.Vector2(Math.cos(angle * Math.PI / 180), Math.sin(angle * Math.PI / 180)).multiplyScalar(speed) } },
    vertexShader: /* glsl */ `
      in vec4 seed, form;
      uniform float uTime;
      uniform vec2 uDrift;
      out float vBlack;
      void main() {
        vec3 size = vec3(34.0, 17.0, 20.0);
        vec3 centre = vec3(cameraPosition.xy, cameraPosition.z - 14.0);
        vec3 p = seed.xyz * size + vec3(uDrift * uTime * seed.w, 0.0);
        p = mod(p - centre + size * 0.5, size) - size * 0.5 + centre;
        float c = cos(form.z), s = sin(form.z);
        vec2 local = position.xy * form.xy;
        p.xy += vec2(local.x * c - local.y * s, local.x * s + local.y * c);
        vBlack = form.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${encode}
      in float vBlack;
      layout(location = 0) out vec4 outColor;
      layout(location = 1) out vec4 outNormal;
      void main() { outColor = vec4(inkEncode(vec3(vBlack > 0.5 ? 0.006 : 0.92)), 1.0); outNormal = vec4(0.0); }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.name = 'particles';
  return { mesh, update: ({ time }) => { material.uniforms.uTime.value = time; } };
}
