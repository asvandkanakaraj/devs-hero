// One poster: a thin sheet of paper that bends, waves, hangs from a pin and can be rolled up.
// Used by the tilted wall on the landing page and by the designs page.
//
//   const posters = createPosters(renderer);
//   const poster = posters.create({ title, year, image }, seed, { pinned: true });
//   poster.load();            // fetch the picture; unload() gives the memory back
//   scene.add(poster.mesh);
//   poster.show({ position, quaternion, scale, bend, flutter, colour, wave, breeze, roll, tag, time });
//
//   bend, flutter  curl of a loose sheet, and its shaking in the wind
//   colour         0 = black and white ink print, 1 = full colour
//   wave           ripples round `poster.touch`, in the sheet's own units
//   breeze         movement of a sheet that hangs from its pin
//   roll           0 = rolled up at the top, 1 = open
//   tag            0-1, the paper caption
//   tone           for photographs: 1 = a wash of grey under the ink lines
//   pale           0-1, fades towards the background colour (`field`)
//   printed        0-1, appears from the top down
//   blur           0-1, out of focus
//   unveil         0-1, uncovered from the bottom up behind a torn ink edge
//   zoom           size of the picture inside its sheet, 1 = fits exactly
//
// create() also takes the sheet's own `width` and `height`, and `cutout: true` for pictures with a
// transparent background.
import * as THREE from 'three';
import { ink } from '../ink/uniforms.js';
import { encode, inkHatchGlsl } from '../ink/material.js';
import { CARD } from './size.js';
import { drawTag, TAG } from './tag.js';

const PAPER = '#f5f5f3';
// Finer lines than the scene, so the artwork can be read while it is still ink.
const print = { uSpacing: { value: 3.6 }, uThickness: { value: 1.1 }, uWobble: { value: 0.4 }, uBreakup: { value: 0.2 }, uShadow: { value: 0.2 }, uSolid: { value: 0.72 } };

const sheetGlsl = /* glsl */ `
uniform float uBend, uFlutter, uWave, uBreeze, uRoll, uPinned, uTime, uCard;
uniform vec2 uTouch, uSize;
float sheetHeight(vec2 p) {
  vec2 s = p / uSize * 2.0;
  float hang = clamp(0.5 - s.y * 0.5, 0.0, 1.2); // 0 at the top edge, 1 at the bottom
  float height = uBend * (0.6 * (s.x * s.x - 0.35) + 0.3 * s.x * s.y);
  height += uFlutter * 0.2 * sin(s.x * 2.2 + s.y * 1.6 + uTime * 2.6 + uCard * 2.1);
  // Touched: a slow roll through the whole sheet, and rings running out from the pointer.
  float away = sqrt(dot(p - uTouch, p - uTouch) + 0.2);
  float loose = mix(1.0, 0.12 + hang, uPinned);
  height += uWave * loose * (0.27 * sin(p.x * 1.5 + p.y * 0.5 - uTime * 2.2) + 0.15 * cos(away * 2.3 - uTime * 4.2) * exp(-away * 0.5));
  // Pinned: the wind gets under the bottom edge, the free top corners curl a little.
  float phase = uCard * 1.7;
  height += uBreeze * (hang * hang * (0.17 + 0.15 * sin(uTime * 1.25 - hang * 3.0 + s.x * 0.9 + phase))
    + hang * 0.05 * sin(s.x * 3.0 - uTime * 2.0 + phase)
    + s.x * s.x * (1.0 - hang) * (0.09 + 0.03 * sin(uTime * 1.6 + phase + s.x)));
  return height;
}
vec2 sheetSlope(vec2 p) {
  const vec2 e = vec2(0.02, 0.0);
  return vec2(sheetHeight(p + e.xy) - sheetHeight(p - e.xy), sheetHeight(p + e.yx) - sheetHeight(p - e.yx)) / 0.04;
}
// Moves a point of the flat sheet, and its normal, to where they belong.
void placeSheet(inout vec3 p, inout vec3 n) {
  float edge = p.z;
  float down = uSize.y * 0.5 - p.y, open = mix(0.5, uSize.y, uRoll);
  if (abs(n.z) > 0.5) n = normalize(vec3(-sheetSlope(p.xy), 1.0)) * sign(n.z);
  if (uRoll >= 1.0 || down <= open) { p.z += sheetHeight(p.xy); return; }
  // The rest is wound up in front of the sheet, in a spiral that tightens inwards.
  const float R = 0.36, K = 0.0098;
  float angle = (R - sqrt(max(R * R - 2.0 * K * (down - open), 0.0))) / K;
  float r = R - K * angle;
  vec3 out3 = vec3(0.0, sin(angle), cos(angle));
  float line = uSize.y * 0.5 - open;
  p = vec3(p.x, line - r * sin(angle), sheetHeight(vec2(p.x, line)) + R - r * cos(angle)) + out3 * edge;
  n = abs(n.z) > 0.5 ? out3 * sign(n.z) : n;
}`;

const fragmentHead = /* glsl */ `
layout(location = 1) out highp vec4 gNormalDepth;
uniform vec3 uPaper, uInk, uField;
uniform vec2 uSize;
uniform float uTone, uExposure, uPale, uPrinted, uBlur, uUnveil, uZoom, uTime;
uniform sampler2D uArt;
uniform float uColour, uWave, uBreeze, uFacing, uCard, uSpacing, uThickness, uWobble, uBreakup, uShadow, uSolid, uPx;
varying vec2 vArt;
varying float vFace;
#define vSeed uCard
${inkHatchGlsl}
// A soft disc: rings of samples, each from a smaller copy of the picture.
vec3 blurred(vec2 at) {
  vec3 sum = texture2D(uArt, at, uBlur * 3.0).rgb;
  for (int i = 1; i < 24; i++) {
    float turn = float(i) * 2.39996, far = sqrt(float(i) / 24.0) * uBlur * 0.02;
    vec2 to = at + vec2(cos(turn) / uSize.x, sin(turn) / uSize.y) * uSize.y * far;
    sum += texture2D(uArt, clamp(to, 0.0, 1.0), uBlur * 3.0).rgb;
  }
  return sum / 24.0;
}`;

const fragmentBody = /* glsl */ `
{
  float light = clamp(reflectedLight.directDiffuse.r, 0.0, 1.0);
  vec2 at = (vArt - 0.5) / uZoom + 0.5;
  vec4 picture = texture2D(uArt, at);
  if (uBlur > 0.0) picture.rgb = blurred(at);
  #ifdef CUTOUT
    if (picture.a < 0.5) discard;
  #endif
  // Prints in from the top, in blots.
  if (uPrinted < 1.0 && (1.0 - vArt.y) * 0.6 + inkNoise(vArt * uSize * 1.4 + uCard) * 0.4 > uPrinted) discard;
  // The same torn edge as between the sections: a lip of bare paper, a strip of ink, another lip, the picture.
  float torn = 1.0;
  vec2 tornAt = vArt * uSize + uCard * 5.0;
  if (uUnveil < 1.0) {
    torn = mix(-0.28, 1.56, uUnveil) - vArt.y + (inkNoise(tornAt * 0.75 - vec2(0.0, uTime * 0.7)) - 0.5) * 0.42
      + (inkNoise(tornAt * 2.9 + uTime * 0.5) - 0.5) * 0.13 + (inkNoise(tornAt * 17.0 + floor(uTime * 9.0) * 3.7) - 0.5) * 0.03;
    if (torn < 0.0) discard;
  }
  vec3 art = mix(uPaper, picture.rgb, step(0.5, vFace));
  float grey = sqrt(dot(art, vec3(0.2126, 0.7152, 0.0722)));

  // Lines run diagonally over the sheet and never slide on it.
  vec2 p = vArt * uSize;
  vec2 q = vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6);
  float unit = max(length(vec2(dFdx(q.x), dFdy(q.x))), 1e-5);
  float shade = 0.42 * (1.0 - smoothstep(0.1, 0.55, light));

  float printed = inkHatch(q, unit, max(smoothstep(0.92, 0.22, grey), shade));
  vec3 bare = uPaper;
  if (uTone > 0.0) {
    // Photographs: evened out first, then ink lines over a pale wash of their own greys.
    float tone = clamp(pow(grey, uExposure), 0.0, 1.0);
    printed = mix(printed, inkHatch(q, unit, max(smoothstep(0.66, 0.04, tone), shade)), uTone);
    bare = uPaper * mix(1.0, smoothstep(-0.1, 0.72, tone), uTone * 0.72);
  }
  float shaded = inkHatch(q, unit, shade);
  // While it moves, the folds catch the light and fall into shade.
  float fold = clamp(light / uFacing - 1.0, -0.4, 0.4) * min(max(uWave, uBreeze) * 2.0, 1.0);
  art = mix(art * (1.0 + min(fold, 0.0) * 2.0), vec3(1.0), max(fold, 0.0) * 1.5);
  // Colour soaks in through the paper in blots.
  float blot = inkNoise(vArt * vec2(5.0, 7.0) + uCard * 3.1) * 0.65 + inkNoise(vArt * vec2(19.0, 27.0)) * 0.35;
  float soaked = smoothstep(blot - 0.12, blot + 0.12, uColour * 1.24 - 0.12);
  vec3 sheet = mix(mix(bare, uInk, printed), mix(art, uInk, shaded), soaked);
  if (uUnveil < 1.0) {
    float strip = 0.1 + inkNoise(tornAt * 1.6 + 9.0) * 0.13, lip = 0.012 + 0.014 * inkNoise(tornAt * 6.0);
    if (torn < strip + lip) sheet = torn < lip || torn > strip ? uPaper : uInk;
  }
  gl_FragColor = vec4(inkEncode(mix(sheet, uField, uPale)), 1.0);
  gNormalDepth = vec4(normal, 1.0 / vViewPosition.z);
}`;

const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
blank.needsUpdate = true;

// The power that brings a picture's average brightness to the middle, so dark photographs stay readable in ink.
const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
function exposure(image) {
  probe.clearRect(0, 0, 24, 24);
  probe.drawImage(image, 0, 0, 24, 24);
  const { data } = probe.getImageData(0, 0, 24, 24);
  let sum = 0, seen = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128) { sum += (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255; seen++; }
  return seen ? THREE.MathUtils.clamp(Math.log(0.56) / Math.log(THREE.MathUtils.clamp(sum / seen, 0.05, 0.95)), 0.45, 1.4) : 1;
}

export function createPosters(renderer) {
  const cardGeometry = new THREE.BoxGeometry(CARD.width, CARD.height, 0.05, 16, 40, 1);
  const tagGeometry = new THREE.PlaneGeometry(TAG.width, TAG.height, 10, 2);
  const loader = new THREE.TextureLoader();
  const facing = { value: 1 };

  // Posters with the same picture share it. It is freed when the last of them is unloaded.
  const pictures = new Map();
  const borrow = (url) => {
    const known = pictures.get(url);
    if (known) { known.users++; return known.uniform; }
    const picture = { users: 1, uniform: { value: blank } };
    pictures.set(url, picture);
    let settle;
    picture.uniform.ready = new Promise((done) => { settle = done; });
    // A poster that fails to load stays a blank sheet of paper.
    loader.load(url, (map) => {
      settle();
      if (!picture.users) return map.dispose();
      picture.uniform.exposure = exposure(map.image);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      renderer.initTexture(map);
      picture.uniform.value = map;
    }, undefined, () => { settle(); console.warn(`Poster not found: ${url}`); });
    return picture.uniform;
  };
  const giveBack = (url) => {
    const picture = pictures.get(url);
    if (--picture.users) return;
    pictures.delete(url);
    if (picture.uniform.value !== blank) picture.uniform.value.dispose();
  };

  function create(item, seed, { pinned = false, width = CARD.width, height = CARD.height, cutout = false, field = PAPER } = {}) {
    const usual = width === CARD.width && height === CARD.height && !cutout;
    // A cut-out has no paper edge, so it is a single layer.
    const geometry = usual ? cardGeometry : cutout ? new THREE.PlaneGeometry(width, height, 12, 20) : new THREE.BoxGeometry(width, height, 0.05, 16, 24, 1);
    const own = {
      uBend: { value: 0 }, uFlutter: { value: 0 }, uWave: { value: 0 }, uBreeze: { value: 0 }, uRoll: { value: 1 },
      uPinned: { value: +pinned }, uTouch: { value: new THREE.Vector2() }, uTime: { value: 0 }, uCard: { value: seed },
      uFacing: facing, uColour: { value: 0 }, uArt: { value: blank }, uPaper: { value: new THREE.Color(PAPER) },
      uSize: { value: new THREE.Vector2(width, height) }, uField: { value: new THREE.Color(field) },
      uTone: { value: 0 }, uExposure: { value: 1 }, uPale: { value: 0 }, uPrinted: { value: 1 }, uBlur: { value: 0 }, uUnveil: { value: 1 }, uZoom: { value: 1 },
    };
    const material = new THREE.MeshLambertMaterial();
    if (cutout) material.defines = { CUTOUT: '' };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, own, print, { uPx: ink.uPx, uInk: ink.uInk });
      shader.vertexShader = shader.vertexShader
        // The back of a pinned poster is bare paper; loose ones show their picture on both sides.
        .replace('void main() {', `${sheetGlsl}\nvarying vec2 vArt;\nvarying float vFace;\nvoid main() {
          // The thin sides belong to the edge they sit on, so they vanish together with it.
          vArt = abs(normal.z) > 0.5 ? uv : position.xy / uSize + 0.5;
          vFace = abs(normal.z) * (normal.z < -0.5 ? 1.0 - uPinned : 1.0);
          vec3 placed = position, placedNormal = normal;
          placeSheet(placed, placedNormal);`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = placedNormal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = placed;');
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${fragmentHead}\nvoid main() {`)
        .replace('#include <opaque_fragment>', fragmentBody);
    };
    const mesh = new THREE.Mesh(geometry, material);
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial();
    mesh.customDepthMaterial.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, own);
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', `${sheetGlsl}\nvoid main() {`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 unused = normal;\nplaceSheet(transformed, unused);');
    };
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = item.title;

    // The caption goes through the same bending as the sheet, so the two move as one.
    const tagUniforms = { ...own, uTag: { value: 0 }, uText: { value: blank } };
    let tag;
    if (pinned) {
      tag = new THREE.Mesh(tagGeometry, new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: tagUniforms,
        vertexShader: /* glsl */ `
          ${sheetGlsl}
          uniform float uTag;
          out vec2 vUv;
          out float vDepth;
          void main() {
            vUv = uv;
            vec2 p = position.xy;
            // Slides out from the poster's edge.
            p.x = (p.x + ${(TAG.width / 2).toFixed(3)}) * uTag - ${(TAG.width / 2).toFixed(3)};
            p = mat2(${Math.cos(TAG.tilt).toFixed(4)}, ${Math.sin(TAG.tilt).toFixed(4)}, ${(-Math.sin(TAG.tilt)).toFixed(4)}, ${Math.cos(TAG.tilt).toFixed(4)}) * p + vec2(${TAG.x.toFixed(3)}, ${TAG.y.toFixed(3)});
            vec4 eye = modelViewMatrix * vec4(p, sheetHeight(p) + 0.09, 1.0);
            vDepth = -eye.z;
            gl_Position = projectionMatrix * eye;
          }`,
        fragmentShader: /* glsl */ `
          in vec2 vUv;
          in float vDepth;
          uniform sampler2D uText;
          ${encode}
          layout(location = 0) out vec4 outColor;
          layout(location = 1) out vec4 outNormal;
          void main() {
            vec4 text = texture(uText, vUv);
            if (text.a < 0.5) discard;
            outColor = vec4(inkEncode(text.rgb), 1.0);
            outNormal = vec4(0.0, 0.0, 1.0, 1.0 / vDepth);
          }`,
      }));
      tag.visible = false;
      mesh.add(tag);
    }

    let loaded = false, picture = null;
    return {
      mesh,
      touch: own.uTouch.value,
      // Resolves when the picture has arrived, or could not be found.
      get ready() { return picture?.ready; },
      load() {
        if (loaded) return;
        loaded = true;
        picture = borrow(item.image.url);
        if (pinned) { tagUniforms.uText.value = drawTag(item, seed); renderer.initTexture(tagUniforms.uText.value); }
      },
      unload() {
        if (!loaded) return;
        loaded = false;
        giveBack(item.image.url);
        picture = null;
        if (pinned) { tagUniforms.uText.value.dispose(); tagUniforms.uText.value = blank; }
      },
      show({ position, quaternion, scale, bend = 0, flutter = 0, colour = 1, wave = 0, breeze = 0, roll = 1, tag: tagShown = 0, time = 0, tone = 0, pale = 0, printed = 1, blur = 0, unveil = 1, zoom = 1 }) {
        mesh.position.copy(position);
        mesh.quaternion.copy(quaternion);
        mesh.scale.setScalar(scale);
        own.uArt.value = picture?.value ?? blank;
        own.uBend.value = bend;
        own.uFlutter.value = flutter;
        own.uColour.value = colour;
        own.uWave.value = wave;
        own.uBreeze.value = breeze;
        own.uRoll.value = roll;
        own.uTime.value = time;
        own.uTone.value = tone;
        own.uExposure.value = picture?.exposure ?? 1;
        own.uPale.value = pale;
        own.uPrinted.value = printed;
        own.uBlur.value = blur;
        own.uUnveil.value = unveil;
        own.uZoom.value = zoom;
        if (tag) { tagUniforms.uTag.value = tagShown; tag.visible = tagShown > 0.01; }
      },
    };
  }
  // setFacing: how directly the wall faces the light, so a flat poster keeps its true colours.
  return { create, setFacing: (f) => { facing.value = f; } };
}
