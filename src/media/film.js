// Draws the film over the whole canvas: first as a moving ink print, then colour soaks in. The torn edge comes from ink/wipe.js.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { config } from '../config.js';
import { inkHatchGlsl } from '../ink/material.js';
import { createWipe } from '../ink/wipe.js';

const fragmentShader = /* glsl */ `
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uFilm;
uniform vec2 uFit;
uniform vec3 uInk, uPaper;
uniform float uColour, uZoom, uShade, uAspect, uSpacing, uThickness, uWobble, uBreakup, uShadow, uSolid, uPx;
#define vSeed 3.0
${inkHatchGlsl}
void main() {
  // The film's own values go straight to the screen, so nothing is converted.
  vec3 film = texture(uFilm, (vUv - 0.5) * uFit / uZoom + 0.5).rgb;
  float grey = dot(film, vec3(0.299, 0.587, 0.114));
  vec3 colour = film;
  if (uColour < 1.0) {
    vec2 p = gl_FragCoord.xy;
    float line = inkHatch(vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6), 1.0, smoothstep(0.92, 0.05, sqrt(grey)));
    vec3 print = mix(uPaper * mix(0.62, 1.0, smoothstep(0.0, 0.5, grey)), uInk, line);
    vec2 at = vec2(vUv.x * uAspect, vUv.y);
    float blot = inkNoise(at * 3.0 + 4.0) * 0.6 + inkNoise(at * 9.0) * 0.28 + inkNoise(at * 31.0) * 0.12;
    colour = mix(print, film, smoothstep(blot - 0.08, blot + 0.08, uColour * 1.16 - 0.08));
  }
  // Darker behind the title and the quote, so they can be read over any picture.
  float dark = max(0.72 * smoothstep(uAspect < 1.0 ? 0.85 : 0.42, uAspect < 1.0 ? 0.3 : 0.0, vUv.y), 0.55 * smoothstep(0.75, 0.0, length(vec2(vUv.x * 0.9, (1.0 - vUv.y) * 1.5))));
  outColor = vec4(colour * (1.0 - 0.12 * uShade - dark * uShade * 0.88), 1.0);
}`;

export function createFilm(canvas, context, video) {
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setClearColor(0x000000, 0);
  const film = new THREE.VideoTexture(video);
  film.colorSpace = THREE.NoColorSpace;
  const raw = (value) => new THREE.Color().setStyle(value, THREE.LinearSRGBColorSpace);
  const paper = config.slots.figure.lineColor;
  const uniforms = {
    uFilm: { value: film }, uFit: { value: new THREE.Vector2(1, 1) }, uAspect: { value: 1 },
    uInk: { value: raw(config.colors.ink) }, uPaper: { value: raw(paper) },
    uColour: { value: 0 }, uZoom: { value: 1 }, uShade: { value: 0 }, uPx: { value: 1 },
    uSpacing: { value: 4.6 }, uThickness: { value: 1.1 }, uWobble: { value: 0.4 }, uBreakup: { value: 0.2 }, uShadow: { value: 0.2 }, uSolid: { value: 0.8 },
  };
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms, fragmentShader,
    vertexShader: 'out vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  }));
  const wipe = createWipe(renderer, paper);
  return {
    resize() {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(3.2e6 / (width * height))));
      renderer.setSize(width, height, false);
      uniforms.uAspect.value = width / height;
      uniforms.uPx.value = canvas.height / 800;
    },
    // amount = how much is painted in; colour 0 = ink, 1 = the film itself; shade = darkening behind the words.
    render({ amount, colour, zoom, shade, time }) {
      // Fills the screen, like object-fit: cover.
      const shape = (video.videoWidth || 16) / (video.videoHeight || 9), { value: aspect } = uniforms.uAspect;
      uniforms.uFit.value.set(Math.min(1, aspect / shape), Math.min(1, shape / aspect));
      uniforms.uColour.value = colour;
      uniforms.uZoom.value = zoom;
      uniforms.uShade.value = shade;
      quad.render(renderer);
      wipe.render(amount, time);
    },
  };
}
