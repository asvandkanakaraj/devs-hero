// Surface material: turns light and shadow into hatching.
// Writes colour to target 0 and view normal + 1/depth to target 1 for the outlines.
import * as THREE from 'three';
import { config } from '../config.js';
import { ink } from './uniforms.js';

// Colours are stored as sRGB, which fits in 8 bits per channel without banding in the darks.
export const encode = /* glsl */ `
vec3 inkEncode(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }`;

const vertexHead = /* glsl */ `
attribute float tone;
#ifdef HAS_HATCH
  attribute vec2 hatch;
  varying vec2 vHatch;
#endif
varying float vTone;
varying vec3 vInkPos;
varying vec3 vInkNormal;
varying float vSeed;
#ifdef HAS_PRINT
  attribute vec2 print;
  varying vec2 vPrint;
#endif
`;

const vertexBody = /* glsl */ `
vTone = tone;
vInkNormal = normal;
vInkPos = position;
vSeed = 0.0;
#ifdef USE_INSTANCING
  // Object space, so lines stay glued to tumbling pieces.
  vInkPos *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vSeed = float(gl_InstanceID);
#endif
#ifdef HAS_HATCH
  vHatch = hatch;
#endif
#ifdef HAS_PRINT
  vPrint = print;
#endif
`;

// The line drawing itself, shared with the posters and their shadows in src/posters/.
export const inkHatchGlsl = /* glsl */ `
${encode}
float inkSteady = 0.0; // 1 = even, unbroken lines set by the piece itself, not by light

float inkHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float inkNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(inkHash(i), inkHash(i + vec2(1, 0)), f.x), mix(inkHash(i + vec2(0, 1)), inkHash(i + vec2(1, 1)), f.x), f.y);
}

// One set of lines. c counts lines, share is how much of the spacing they may fill.
float inkLines(float c, float width, float share, float dark, float along, float freq, float fade, float period) {
  float id = floor(c + 0.5);
  // Name each line by where it is, so its breaks survive a change of density level.
  float name = id * period * 37.0 + vSeed * 7.0;
  float n = mix(inkNoise(vec2(name, along * freq * 0.35)), inkNoise(vec2(name, along * freq * 0.7)), fade);
  float weight = smoothstep(uShadow, uSolid, dark + (n - 0.5) * uBreakup * (1.0 - inkSteady * 0.75) * (1.0 - smoothstep(uSolid - 0.12, uSolid, dark)));
  float halfWidth = 0.5 * weight * share * mix(uThickness, 1.0, weight);
  float line = clamp((halfWidth - abs(c - id)) * width + 0.5, 0.0, 1.0);
  return line * step(0.015, halfWidth);
}

// q.x runs across the lines, q.y along them. unit = q.x per screen pixel.
float inkHatch(vec2 q, float unit, float dark) {
  float gap = uSpacing * uPx * unit;
  q.x += (inkNoise(q / gap * 0.09 * vec2(0.4, 1.0) + vSeed) - 0.5) * uWobble * gap * 0.9;
  // Two density levels: every other line grows in as the surface gets closer.
  float level = -log2(max(gap, 1e-6));
  float freq = exp2(floor(level)), fade = smoothstep(0.1, 0.9, fract(level));
  float c = q.x * freq;
  float width = 1.0 / (freq * unit);
  float even = inkLines(c, width, mix(1.0, 0.5, fade), dark, q.y, freq, fade, 1.0 / freq);
  float odd = inkLines(c + 0.5, width, 0.5 * fade, dark, q.y, freq, fade, 1.0 / freq);
  return max(even, odd);
}
`;

const fragmentHead = /* glsl */ `
layout(location = 1) out highp vec4 gNormalDepth;
uniform vec3 uBase, uShade, uInk, uLine;
uniform float uTone, uFill, uSpacing, uThickness, uWobble, uBreakup, uShadow, uSolid, uPx;
uniform bool uGrey;
#ifdef HAS_PRINT
  uniform sampler2D uPrint;
  varying vec2 vPrint;
#endif
#ifdef HAS_HATCH
  varying vec2 vHatch;
#endif
varying float vTone;
varying vec3 vInkPos;
varying vec3 vInkNormal;
varying float vSeed;

${inkHatchGlsl}`;

const fragmentBody = /* glsl */ `
{
  float light = reflectedLight.directDiffuse.r;
  vec3 worldNormal = inverseTransformDirection(normal, viewMatrix);
  // Shadowed sides keep a little bounce light; undersides get none.
  float dark = 1.0 - clamp(light * 1.25 + 0.22 + uFill + 0.12 * worldNormal.y, 0.0, 1.0);
  dark = clamp(dark + (uTone + vTone) * (1.0 - dark * 0.55), 0.0, 1.2);

  #ifdef STEADY
    inkSteady = smoothstep(0.0, 0.3, vTone);
    dark = mix(dark, min(vTone, 1.2), inkSteady);
  #endif

  vec3 p = vInkPos, a = abs(vInkNormal);
  vec2 q;
  float unit;
  #ifdef HAS_HATCH
    q = vHatch;
    unit = length(vec2(dFdx(q.x), dFdy(q.x)));
  #else
    vec3 gradient = sqrt(dFdx(p) * dFdx(p) + dFdy(p) * dFdy(p));
    if (a.y > a.x && a.y > a.z) { q = p.zx; unit = gradient.z; }
    else if (a.x > a.z) { q = p.zy; unit = gradient.z; }
    else { q = p.xy; unit = gradient.x; }
  #endif

  #ifdef DARK_PIECE
    // Dark cloth: solid, with a few loose clusters of light strokes where light falls.
    // The same pattern runs over every part, so body, sleeves and hood read as one fabric.
    float cluster = smoothstep(0.56, 0.8, inkNoise(q * vec2(11.0, 3.2) + vSeed + 3.7) * 0.7 + inkNoise(q * vec2(4.0, 1.7) + 8.3) * 0.3);
    dark = max((0.42 + light * 0.18) * cluster, (uTone + vTone) * (0.6 + 0.4 * light));
  #endif
  #ifdef HAS_PRINT
    // Same strokes on the print, only finer, so the artwork stays readable.
    vec2 off = max(abs(vPrint - 0.5) - 0.5, 0.0);
    dark *= mix(0.84, 1.0, smoothstep(0.0, 0.12, max(off.x, off.y)));
  #endif

  // Most of the picture is bare paper, where no line can start: skip the work there.
  float lines = 0.0;
  if (dark > uShadow - 0.5 * uBreakup) lines = inkHatch(q, max(unit, 1e-5), dark);
  lines = max(lines, smoothstep(1.12, 1.19, dark)); // the very darkest parts close up completely
  // The shadow colour starts just before the hatching does.
  vec3 colour = mix(mix(uBase, uShade, step(uShadow - 0.04, dark)), uLine, lines);
  if (uGrey) colour = uBase * (0.25 + 0.6 * light);
  #ifdef HOLLOW
    if (!gl_FrontFacing) colour = uInk;
  #endif
  #ifdef FLAT
    colour = uBase;
  #endif
  #ifdef HAS_PRINT
    // Artwork printed on the cloth: white areas of the image, outside only.
    vec2 inside = step(vec2(0.0), vPrint) * step(vPrint, vec2(1.0));
    if (inside.x * inside.y > 0.0 && gl_FrontFacing && !uGrey) {
      // Strokes cross the print too, dark over its white areas, like creases in the real cloth.
      float art = smoothstep(0.35, 0.65, texture2D(uPrint, vPrint).r);
      colour = mix(uBase, uLine, abs(art - lines));
    }
  #endif
  float kind = 1.0; // read by the outline pass: 1 paper, 0.5 dark piece, 0.75 seamless dark piece, 0.9 fine paper (thin outline)
  #ifdef DARK_PIECE
    kind = 0.5;
  #endif
  #ifdef SEAMLESS
    kind = 0.75;
  #endif
  #ifdef FINE
    kind = 0.9;
  #endif
  gl_FragColor = vec4(inkEncode(colour), kind);
  gNormalDepth = vec4(normal, 1.0 / vViewPosition.z);
}
`;

export function inkMaterial(slot, { tint = 1, tone = 0, fill = 0, doubleSided = false, hollow = false, pale = false, flat = false, seamless = false, fine = false, steady = false, motion, geometry }) {
  // A pale part on a dark piece swaps the slot's two colours back to ink on paper.
  const color = pale ? slot.lineColor : slot.color;
  const lineColor = pale ? undefined : slot.lineColor;
  // White lambert: three.js supplies lighting and shadows, the ink code reads the result.
  const material = new THREE.MeshLambertMaterial({ side: doubleSided ? THREE.DoubleSide : THREE.FrontSide });
  material.defines = {};
  if (geometry.attributes.hatch) material.defines.HAS_HATCH = '';
  if (hollow) material.defines.HOLLOW = '';
  if (lineColor) material.defines.DARK_PIECE = '';
  if (seamless) material.defines.SEAMLESS = '';
  if (steady) material.defines.STEADY = '';
  if (fine) material.defines.FINE = '';
  if (flat) material.defines.FLAT = '';
  const own = {
    uBase: { value: new THREE.Color(color).multiplyScalar(tint) },
    uShade: { value: new THREE.Color((!pale && slot.shade) || color).multiplyScalar(tint) },
    uLine: { value: new THREE.Color(lineColor ?? config.colors.ink) },
    uTone: { value: tone }, uFill: { value: fill },
  };
  if (geometry.attributes.print) {
    material.defines.HAS_PRINT = '';
    own.uPrint = { value: new THREE.TextureLoader().load(slot.print.image) };
    own.uPrint.value.anisotropy = 8;
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, ink, own);
    if (motion) addMotion(shader, motion);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${vertexHead}\nvoid main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexBody}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${fragmentHead}\nvoid main() {`)
      .replace('#include <opaque_fragment>', fragmentBody);
  };
  if (motion) material.customProgramCacheKey = () => `ink ${motion.name}`;
  return material;
}

// Lets the piece's own GLSL move each vertex and its normal, before lighting.
function addMotion(shader, { glsl, uniforms }) {
  Object.assign(shader.uniforms, uniforms);
  const move = 'vec3 movedPoint = position, movedNormal = normal;\nmoveVertex(movedPoint, movedNormal);\n';
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', `${glsl}\nvoid main() {\n${move}`)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = movedNormal;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = movedPoint;');
}

// The same movement for the shadow map.
export function shadowMaterial(motion) {
  const material = new THREE.MeshDepthMaterial();
  material.onBeforeCompile = (shader) => addMotion(shader, motion);
  material.customProgramCacheKey = () => `shadow ${motion.name}`;
  return material;
}

// Flat pieces (title, particles). Zero depth means no outline of their own.
export function flatMaterial(options) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...options });
}
