import * as THREE from 'three';
import '@fontsource/gloock';
import { config } from './config.js';
import { buildSlots } from './slots/index.js';
import { buildTitle } from './title.js';
import { buildParticles } from './particles.js';
import { createPipeline } from './ink/pipeline.js';
import { createWipe } from './ink/wipe.js';
import { tearEdge } from './tornEdge.js';
import { createQuality, isTouch } from './quality.js';
import { createParallax } from './parallax.js';
import { createCameraPath } from './cameraPath.js';

const canvas = document.querySelector('#scene');
const track = document.querySelector('#track');
const hold = document.querySelector('#hold');
const debug = document.querySelector('#debug');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

document.documentElement.style.setProperty('--accent', config.colors.accent);
document.documentElement.style.setProperty('--sky', config.colors.background);
document.documentElement.style.setProperty('--ink', config.colors.ink);
document.querySelector('#track h1').textContent = config.title.lines.join(' ');

tearEdge(document.querySelector('#torn'));

// 0 at the top of the page, 1 when the end section fills the screen.
const scrollProgress = () => THREE.MathUtils.clamp(window.scrollY / track.offsetHeight, 0, 1);

async function start() {
  const context = canvas.getContext('webgl2', { antialias: false });
  // Half float targets carry the depth for the outlines. Nearly every WebGL2 device has them.
  if (!context?.getExtension('EXT_color_buffer_float') && !context?.getExtension('EXT_color_buffer_half_float')) {
    canvas.hidden = true;
    document.querySelector('#no-webgl').hidden = false;
    return;
  }

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false; // redrawn every few frames, see below

  const scene = new THREE.Scene();

  // Intensity PI makes a surface facing the light read exactly 1 in the ink shader.
  const sun = new THREE.DirectionalLight('#ffffff', Math.PI);
  sun.position.set(-20, 40, 52);
  sun.target.position.set(0, 8, -8);
  sun.castShadow = true;
  const shadowSize = isTouch ? 2048 : 4096;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 30, bottom: -30, near: 1, far: 130 });
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  // Add ?hood=up or ?hood=down to the URL to compare.
  config.slots.hoodie.hood = new URLSearchParams(location.search).get('hood') ?? config.slots.hoodie.hood;
  config.slots.figure.hair = config.slots.hoodie.hood !== 'up';
  const slots = buildSlots(config);
  const particles = buildParticles({ ...config.particles, count: isTouch ? config.particles.countTouch : config.particles.count });
  scene.add(...slots.groups, particles.mesh);
  const title = await buildTitle(config.title, config.colors.title);
  scene.add(title);

  const camera = new THREE.PerspectiveCamera(config.camera.fov, 1, 0.1, 900);
  const moveCamera = createCameraPath(config.camera.keyframes);
  const parallax = createParallax(config.camera.parallax, reducedMotion);

  const quality = createQuality(context, () => {
    pipeline.resize();
    sizeShadows();
    dirty = true;
  });
  const sizeShadows = () => {
    const wanted = quality.scale < 0.9 ? 2048 : shadowSize;
    if (sun.shadow.mapSize.x === wanted) return;
    sun.shadow.mapSize.set(wanted, wanted);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  };
  sizeShadows();
  const pipeline = createPipeline(renderer, {
    background: config.colors.background,
    stars: config.stars,
    paper: config.slots.figure.lineColor,
    supersample: (w, h) => quality.supersample(w, h, config.ink.supersample),
  });
  // The end section is painted over the scene during the last screen of the scroll track.
  const wipe = createWipe(renderer, config.slots.figure.lineColor, { away: true });
  let dirty = true; // something changed that must be drawn even when nothing moves
  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    // On narrow screens the view widens and the title shrinks to fit between the edges.
    const narrow = THREE.MathUtils.clamp((1.25 - camera.aspect) / 0.75, 0, 1);
    camera.fov = THREE.MathUtils.lerp(config.camera.fov, config.camera.fovPortrait, narrow);
    camera.updateProjectionMatrix();
    const [first] = config.camera.keyframes, room = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * (first.position[2] - title.position.z);
    title.scale.setScalar(Math.min(1, (room * 0.92) / config.title.width));
    dirty = true;
    pipeline.resize();
  };
  window.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextrestored', resize); // the browser may take the GPU away and give it back
  resize();

  // Add ?debug to the URL to see the numbers to use in config.camera.keyframes.
  const showDebug = new URLSearchParams(location.search).has('debug');
  debug.hidden = !showDebug;
  if (showDebug) import('./panel.js').then(({ buildPanel }) => buildPanel());
  renderer.info.autoReset = false;

  // Shaders take seconds to prepare on slow machines, and part of that only happens on the first real draw.
  // All of it is done here, before the first picture, so the page never freezes when the entity comes into view:
  // first in parallel, then one draw with everything in view, replaced at once by the right picture.
  await pipeline.prepare(scene, camera);
  for (const at of [0.62, scrollProgress()]) {
    moveCamera(camera, at);
    renderer.shadowMap.needsUpdate = true;
    pipeline.render(scene, camera);
  }

  let progress = scrollProgress();
  let last = performance.now();
  let frameTime = 16;
  // time drives rocks and particles; wind runs faster during a gust from scrolling.
  const motion = { time: 0, wind: 0, gust: 0, lift: 0 };
  const frustum = new THREE.Frustum(), view = new THREE.Matrix4();
  let frame = 0;
  renderer.setAnimationLoop((now) => {
    const elapsed = now - last;
    const dt = Math.min(elapsed / 1000, 0.1);
    last = now;
    if (!track.offsetHeight) return; // the designs page has taken this page's place
    const target = scrollProgress();
    const before = progress;
    progress = reducedMotion.matches ? target : THREE.MathUtils.damp(progress, target, config.camera.damping, dt);
    // Jumped far down the page: do not play the transition over whatever is there.
    if (window.scrollY > track.offsetHeight + window.innerHeight * 0.5) progress = 1;
    // The end section covers the whole screen, or nothing moves and nothing changed: skip the work.
    const covered = window.scrollY >= track.offsetHeight - 1 && progress > 0.999;
    const still = reducedMotion.matches && progress === before && !dirty;
    const held = hold.classList.contains('is-held');
    canvas.classList.toggle('is-over', held);
    canvas.style.visibility = held && covered ? 'hidden' : '';
    if ((covered || still) && !showDebug) return;
    quality.frame(elapsed);
    moveCamera(camera, progress);
    parallax(camera, progress, dt);
    if (!reducedMotion.matches && dt > 0) {
      // Scrolling down lifts the hoodie, scrolling up presses it down.
      const push = THREE.MathUtils.clamp(((progress - before) / dt) * 4, -1, 1);
      motion.lift = THREE.MathUtils.damp(motion.lift, push, 3, dt);
      motion.gust = Math.abs(motion.lift);
      motion.time += dt;
      motion.wind += dt * (1 + motion.gust * 1.2);
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      slots.update(motion, frustum);
      particles.update(motion);
    } else if (reducedMotion.matches) {
      slots.groups.forEach((group) => { group.visible = true; });
    }
    renderer.info.reset();
    // Shadows move slowly, so they do not need every frame.
    if (dirty || (!reducedMotion.matches && frame++ % quality.shadowEvery === 0)) renderer.shadowMap.needsUpdate = true;
    dirty = false;
    pipeline.render(scene, camera);
    const share = window.innerHeight / track.offsetHeight;
    if (held && progress > 1 - share) wipe.render((progress - 1 + share) / share, motion.time);
    if (showDebug) {
      frameTime += (dt * 1000 - frameTime) * 0.05;
      debug.textContent = `scroll ${(progress * 100).toFixed(1)}%  camera ${camera.position.toArray().map((v) => v.toFixed(1)).join(', ')}\n`
        + `${renderer.info.render.calls} draws  ${(renderer.info.render.triangles / 1000).toFixed(0)}k triangles  ${frameTime.toFixed(1)} ms/frame  size ${Math.round(quality.scale * 100)}%`;
    }
  });
}

start();
