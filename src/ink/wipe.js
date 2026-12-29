// The transition between sections: the next one is painted over the one before, from the bottom up,
// behind a torn paper edge that never stops moving. Drawn on top of the finished frame in two steps:
// first the torn strip (bare paper, black ink, bare paper), then one side of it is cut away,
// so the page underneath shows through the canvas.
//   Featured works: the canvas holds the new section, what is not painted yet is cut away.
//   Hero (`away`):  the canvas holds the old section, what has been painted over is cut away.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { config } from '../config.js';

const vertexShader = /* glsl */ `
out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const fragmentShader = /* glsl */ `
in vec2 vUv;
out vec4 outColor;
uniform float uAmount, uTime, uAspect;
uniform vec3 uInk, uPaper;
uniform bool uCut, uAway;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y) - 0.5;
}

// How far a point is behind the front, in screen heights. Because the noise is a field and not a
// line, pieces come loose ahead of the edge and are swallowed again.
float front(vec2 p, float t) {
  float x = p.x / max(uAspect, 0.8);
  float swell = sin(uAmount * 3.1416);
  float line = mix(-0.36, 1.47, uAmount);
  line += swell * (0.34 * exp(-pow((x - 0.08) * 3.4, 2.0)) - 0.1);
  float d = line - p.y;
  d += noise(p * 2.3 + vec2(t * 0.10, -t * 0.22)) * 0.34;
  d += noise(p * 5.7 + vec2(-t * 0.21, -t * 0.42) + 7.0) * 0.21;
  d += noise(p * 13.0 + vec2(t * 0.3, -t * 0.55) + 3.0) * 0.07;
  return d;
}
// The ragged fibres of the tear. They jump a few times a second, like frames drawn by hand.
float fibres(vec2 p, float t) {
  float frame = floor(t * 9.0) * 3.7;
  return noise(p * 34.0 + frame) * 0.020 + noise(p * 90.0 - frame) * 0.011;
}

// A crisp edge about a pixel wide, however slowly the value changes.
float cutAt(float v) { return clamp(v / max(fwidth(v), 1e-5) + 0.5, 0.0, 1.0); }

void main() {
  vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y);
  float d = front(p, uTime) + fibres(p, uTime);
  float inside = cutAt(d);
  if (uCut && !uAway) { outColor = vec4(inside); return; }

  // Inner tear: wide in some places, almost closed in others.
  float strip = 0.085 + noise(p * 3.1 + vec2(uTime * 0.16, 4.0)) * 0.14 + noise(p * 11.0 - uTime * 0.2) * 0.05;
  float inner = d - max(strip, 0.012) + fibres(p + 5.0, uTime) * 0.9;
  float lip = 0.006 + 0.012 * (noise(p * 9.0) + 0.5);
  float paperOut = 1.0 - cutAt(d - lip);
  float paperIn = cutAt(inner + lip * 1.4);
  float covered = 1.0 - cutAt(inner);
  if (uCut) { outColor = vec4(covered); return; }
  if (uAway) covered *= inside;
  vec3 colour = mix(uInk, uPaper, max(paperOut, paperIn));
  outColor = vec4(colour * covered, covered);
}`;

export function createWipe(renderer, paper, { away = false } = {}) {
  // These colours go straight to the screen, so they are not converted to linear light.
  const screenColor = (value) => new THREE.Color().setStyle(value, THREE.LinearSRGBColorSpace);
  const shared = {
    uAmount: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 }, uAway: { value: away },
    uInk: { value: screenColor(config.colors.ink) }, uPaper: { value: screenColor(paper) },
  };
  const quad = (cut, blending) => new FullScreenQuad(new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true,
    uniforms: { ...shared, uCut: { value: cut } }, vertexShader, fragmentShader,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, ...blending,
  }));
  const strip = quad(false, { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const cut = quad(true, { blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcAlphaFactor });
  const size = new THREE.Vector2();
  return {
    // amount 0 = nothing painted yet, 1 = the whole screen.
    render(amount, time) {
      if (amount >= 1) return;
      renderer.getDrawingBufferSize(size);
      shared.uAmount.value = amount;
      shared.uTime.value = time;
      shared.uAspect.value = size.x / size.y;
      const { autoClear } = renderer;
      renderer.autoClear = false;
      strip.render(renderer);
      cut.render(renderer);
      renderer.autoClear = autoClear;
    },
  };
}
