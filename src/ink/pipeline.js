// Scene -> colour + normal/depth, then outlines, then a smooth downscale to the canvas.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { encode } from './material.js';
import { ink } from './uniforms.js';

const vertexShader = /* glsl */ `
out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export function createPipeline(renderer, { background, paper, supersample }) {
  const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const target = new THREE.WebGLRenderTarget(1, 1, { count: 2, type: THREE.HalfFloatType, ...nearest });
  // Colour fits in 8 bits; only normal + 1/depth needs the larger format.
  target.textures[0].type = THREE.UnsignedByteType;
  const inked = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const texel = { value: new THREE.Vector2() };

  const outline = new FullScreenQuad(new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    uniforms: {
      tColor: { value: target.textures[0] }, tNormal: { value: target.textures[1] },
      uTexel: texel, uBackground: { value: new THREE.Color(background) },
      uOutline: ink.uOutline, uPx: ink.uPx, uInk: ink.uInk, uGrey: ink.uGrey,
      uPaper: { value: new THREE.Color(paper) }, uClear: { value: false },
    },
    vertexShader,
    fragmentShader: /* glsl */ `
      in vec2 vUv;
      out vec4 outColor;
      uniform sampler2D tColor, tNormal;
      uniform vec2 uTexel;
      uniform vec3 uBackground, uInk, uPaper;
      uniform float uOutline, uPx;
      uniform bool uGrey, uClear;

      // 1/depth is a straight ramp across any flat surface, so its second difference
      // is zero on floors and only jumps where one thing ends in front of another.
      // x = ink line, y = pale line (inside dark pieces, where ink would not show).
      vec2 edge(vec4 c, float kind, vec2 offset) {
        float ka = texture(tColor, vUv + offset).a, kb = texture(tColor, vUv - offset).a;
        // Pale lines need dark pieces on all sides, and at least one that is not seamless.
        float lowest = min(min(ka, kb), kind), highest = max(max(ka, kb), kind);
        bool allDark = lowest > 0.4 && lowest < 0.6 && highest < 0.8;
        vec4 a = texture(tNormal, vUv + offset), b = texture(tNormal, vUv - offset);
        float nearest = max(max(a.w, b.w), max(c.w, 1e-5));
        float depth = smoothstep(0.03, 0.07, abs(a.w + b.w - 2.0 * c.w) / nearest);
        float smallest = min(min(a.w, b.w), c.w);
        // Crease lines fade out far away, where they would clump together.
        float fade = smoothstep(0.018, 0.05, c.w);
        float crease = smallest > 0.0 ? smoothstep(0.45, 0.8, 1.0 - dot(a.xyz, b.xyz)) * fade : 0.0;
        float line = max(depth, crease);
        return allDark ? vec2(0.0, line) : vec2(line, 0.0);
      }

      float isFine(float kind) { return step(abs(kind - 0.9), 0.04); }

      ${encode}
      vec3 decode(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }

      void main() {
        vec4 scene = texture(tColor, vUv), c = texture(tNormal, vUv);
        vec3 colour = scene.a > 0.0 ? decode(scene.rgb) : uBackground;
        vec2 r = uTexel * uOutline * uPx;
        float kind = scene.a;
        // Fine pieces (hair) get a thinner outline, also on the side of whatever is behind them.
        float fine = max(isFine(kind), max(max(isFine(texture(tColor, vUv + vec2(r.x, 0.0)).a), isFine(texture(tColor, vUv - vec2(r.x, 0.0)).a)),
          max(isFine(texture(tColor, vUv + vec2(0.0, r.y)).a), isFine(texture(tColor, vUv - vec2(0.0, r.y)).a))));
        r *= mix(1.0, 0.65, fine);
        vec2 line = max(max(edge(c, kind, vec2(r.x, 0.0)), edge(c, kind, vec2(0.0, r.y))), max(edge(c, kind, r * 0.7), edge(c, kind, vec2(r.x, -r.y) * 0.7)));
        if (!uGrey && uOutline > 0.0) colour = mix(mix(colour, uPaper, line.y), uInk, line.x);
        outColor = vec4(inkEncode(colour), 1.0);
        // See-through sky: only its outlines are drawn.
        if (uClear && scene.a == 0.0) outColor = vec4(inkEncode(uInk) * line.x, line.x);
      }`,
  }));

  const copy = new FullScreenQuad(new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    uniforms: { tInked: { value: inked.texture }, uTexel: texel },
    vertexShader,
    fragmentShader: /* glsl */ `
      in vec2 vUv;
      out vec4 outColor;
      uniform sampler2D tInked;
      uniform vec2 uTexel;
      void main() {
        vec2 o = uTexel * 0.4;
        outColor = 0.25 * (texture(tInked, vUv + o) + texture(tInked, vUv - o)
          + texture(tInked, vUv + vec2(o.x, -o.y)) + texture(tInked, vUv + vec2(-o.x, o.y)));
      }`,
  }));

  renderer.setClearColor(0x000000, 0); // alpha 0 and 1/depth 0 both mean "sky"
  const size = new THREE.Vector2();
  return {
    // true = whatever is behind the canvas shows where nothing is drawn.
    setClear(clear) { outline.material.uniforms.uClear.value = clear; },
    resize() {
      renderer.getDrawingBufferSize(size);
      const factor = supersample(size.x, size.y);
      const w = Math.round(size.x * factor), h = Math.round(size.y * factor);
      target.setSize(w, h);
      inked.setSize(w, h);
      texel.value.set(1 / w, 1 / h);
    },
    render(scene, camera) {
      ink.uPx.value = target.height / 800; // shared by all scenes on the page, which can differ in size
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(inked);
      outline.render(renderer);
      renderer.setRenderTarget(null);
      copy.render(renderer);
    },
  };
}
