// The title: text drawn to a canvas, shown on a plane inside the 3D scene.
import * as THREE from 'three';
import { encode, flatMaterial } from './ink/material.js';

export async function buildTitle({ lines, sizes, font, width, position }, color) {
  await document.fonts.load(`100px "${font}"`);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const px = 400;
  const text = lines.map((l) => l.toUpperCase());
  const fontFor = (i) => `${px * sizes[i]}px "${font}", serif`;
  const widths = text.map((t, i) => { ctx.font = fontFor(i); return ctx.measureText(t).width; });

  canvas.width = Math.ceil(Math.max(...widths)) + 40;
  canvas.height = Math.ceil(sizes.reduce((sum, s) => sum + s * px * 0.86, 0)) + 40;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  let y = 20;
  text.forEach((t, i) => {
    ctx.font = fontFor(i);
    y += sizes[i] * px * 0.86;
    ctx.fillText(t, canvas.width / 2, y - sizes[i] * px * 0.08);
  });

  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, (width * canvas.height) / canvas.width),
    flatMaterial({
      uniforms: { map: { value: map }, uColor: { value: new THREE.Color(color) } },
      vertexShader: /* glsl */ `
        out vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        ${encode}
        in vec2 vUv;
        uniform sampler2D map;
        uniform vec3 uColor;
        layout(location = 0) out vec4 outColor;
        layout(location = 1) out vec4 outNormal;
        void main() {
          if (texture(map, vUv).a < 0.5) discard;
          outColor = vec4(inkEncode(uColor), 1.0);
          outNormal = vec4(0.0);
        }`,
    }),
  );
  mesh.position.set(...position);
  mesh.name = 'title';
  return mesh;
}
