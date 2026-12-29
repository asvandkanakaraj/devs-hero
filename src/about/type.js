// The founders' giant names: one flat plane per letter, so letters can stand behind and in front of a portrait.
import * as THREE from 'three';
import { encode, flatMaterial } from '../ink/material.js';

const PX = 320, PAD = 28, FONT = 'Gloock';
const ruler = document.createElement('canvas').getContext('2d');
// Width of a word at size 1. The font must have been loaded.
export const measure = (word) => { ruler.font = `${PX}px ${FONT}, serif`; return ruler.measureText(word).width / PX; };

const vertexShader = /* glsl */ `
out vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const fragmentShader = /* glsl */ `
${encode}
in vec2 vUv;
uniform sampler2D map;
uniform vec3 uColor;
uniform float uShow, uDepth;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outNormal;
void main() {
  // Climbs out of a slot at its own foot.
  vec2 at = vUv + vec2(0.0, 1.0 - uShow);
  if (at.y > 1.0 || texture(map, at).a < 0.5) discard;
  outColor = vec4(inkEncode(uColor), 1.0);
  outNormal = vec4(0.0, 0.0, 1.0, uDepth);
}`;

function draw(char, rim) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  const width = measure(char) * PX;
  canvas.width = Math.ceil(width + PAD * 2);
  canvas.height = Math.ceil(PX * 0.98 + PAD);
  c.font = `${PX}px ${FONT}, serif`;
  c.lineWidth = 17;
  c.lineJoin = 'round';
  c.fillText(char, PAD, PX * 0.78);
  if (rim) c.strokeText(char, PAD, PX * 0.78);
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}

// place(u, v, z) = the point in the scene behind that spot on the screen; tall(z) = height of the screen there.
// Depths: letters behind -0.6, portrait 0, letters in front 0.6.
export function buildLetters(letters, size, { ink, paper, cameraZ }, place, tall) {
  const material = (map, color, options) => flatMaterial({ vertexShader, fragmentShader, ...options, uniforms: { map: { value: map }, uColor: { value: new THREE.Color(color) }, uShow: { value: 0 }, uDepth: { value: 0 } } });
  return letters.map(({ char, x, width, baseline, front }) => {
    const pivots = [];
    const add = (map, z, color, order, options) => {
      const mat = material(map, color, options);
      const unit = (size * tall(z)) / PX, { width: w, height: h } = map.image;
      const pivot = new THREE.Group();
      pivot.position.copy(place(x + width / 2, baseline, z));
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * unit, h * unit), mat);
      mesh.position.y = (PX * 0.78 - h / 2) * unit;
      mesh.renderOrder = order;
      pivot.add(mesh);
      pivots.push(pivot);
      return mat.uniforms;
    };
    const uniforms = [add(draw(char, false), front ? 0.6 : -0.6, ink, front ? 3 : 0)];
    if (front) {
      // A bare paper edge round the letter, but only where the portrait is behind it: this plane lies behind
      // the portrait and is drawn where something is nearer than itself.
      uniforms.push(add(draw(char, true), -0.3, paper, 2, { depthFunc: THREE.GreaterDepth, depthWrite: false }));
      uniforms[1].uDepth.value = 1 / cameraZ;
    }
    return {
      pivots, tilt: 0, centre: { x: x + width / 2, y: baseline - size * 0.35 }, front,
      set(show, tilt) { uniforms.forEach((u) => { u.uShow.value = show; }); pivots.forEach((pivot) => { pivot.rotation.z = tilt; }); },
      dispose() { pivots.forEach((pivot) => { const [mesh] = pivot.children; mesh.geometry.dispose(); mesh.material.uniforms.map.value.dispose(); mesh.material.dispose(); }); },
    };
  });
}
