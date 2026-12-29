// The posters' shadows on the wall behind them.
import * as THREE from 'three';
import { ink } from '../ink/uniforms.js';
import { inkHatchGlsl } from '../ink/material.js';

// An invisible sheet behind the wall that only shows the posters' shadows, as black hatching.
export function buildShadows(field) {
  const own = { uShift: { value: 0 }, uShow: { value: 0 }, uField: { value: new THREE.Color(field) }, uFacing: { value: 1 } };
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, ink, own);
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'uniform float uShift;\nvarying vec2 vPlace;\nvoid main() {\nvPlace = position.xy + vec2(0.0, uShift);');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', /* glsl */ `
        layout(location = 1) out highp vec4 gNormalDepth;
        uniform vec3 uField, uInk;
        uniform float uShow, uFacing, uSpacing, uThickness, uWobble, uBreakup, uShadow, uSolid, uPx;
        varying vec2 vPlace;
        #define vSeed 3.0
        ${inkHatchGlsl}
        void main() {`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        float unit = max(length(vec2(dFdx(vPlace.x), dFdy(vPlace.x))), 1e-5);
        float shadow = 1.0 - clamp(reflectedLight.directDiffuse.r / uFacing, 0.0, 1.0);
        float lines = inkHatch(vPlace, unit, shadow * 0.86 * uShow);
        if (lines < 0.02) discard;
        gl_FragColor = vec4(inkEncode(mix(uField, uInk, lines)), 1.0);
        gNormalDepth = vec4(0.0);`);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 70), material);
  mesh.receiveShadow = true;
  return {
    mesh,
    // shift: how far the wall has moved up or down, so the lines stay with it.
    place({ position, quaternion }, sun, show, { gap = 0.55, shift = 0 } = {}) {
      const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion);
      mesh.position.copy(position).addScaledVector(normal, -gap);
      mesh.quaternion.copy(quaternion);
      own.uFacing.value = Math.max(normal.dot(sun), 0.1);
      own.uShow.value = show;
      own.uShift.value = shift;
      mesh.visible = show > 0;
    },
  };
}
