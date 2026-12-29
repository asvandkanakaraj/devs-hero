import * as THREE from 'three';
import '@fontsource/gloock';
import { config } from './config.js';
import { buildSlots } from './slots/index.js';
import { buildTitle } from './title.js';
import { buildParticles } from './particles.js';
import { createPipeline } from './ink/pipeline.js';
import { buildPanel } from './panel.js';
import { tearEdge } from './tornEdge.js';
import { createParallax } from './parallax.js';
import { createCameraPath } from './cameraPath.js';

const canvas = document.querySelector('#scene');
const end = document.querySelector('#end');
const debug = document.querySelector('#debug');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

document.documentElement.style.setProperty('--accent', config.colors.accent);
document.documentElement.style.setProperty('--ink', config.colors.ink);
document.querySelector('#track h1').textContent = config.title.lines.join(' ');

tearEdge(document.querySelector('#torn'));

// 0 at the top of the page, 1 when the end section fills the screen.
const scrollProgress = () => THREE.MathUtils.clamp(window.scrollY / end.offsetTop, 0, 1);

async function start() {
  const context = canvas.getContext('webgl2', { antialias: false });
  if (!context) {
    canvas.hidden = true;
    document.querySelector('#no-webgl').hidden = false;
    return;
  }

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();

  // Intensity PI makes a surface facing the light read exactly 1 in the ink shader.
  const sun = new THREE.DirectionalLight('#ffffff', Math.PI);
  sun.position.set(-20, 40, 52);
  sun.target.position.set(0, 8, -8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 30, bottom: -30, near: 1, far: 130 });
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  // Add ?hood=up or ?hood=down to the URL to compare.
  config.slots.hoodie.hood = new URLSearchParams(location.search).get('hood') ?? config.slots.hoodie.hood;
  config.slots.figure.hair = config.slots.hoodie.hood !== 'up';
  const slots = buildSlots(config);
  const particles = buildParticles(config.particles);
  scene.add(...slots.groups, particles.mesh);
  scene.add(await buildTitle(config.title, config.colors.ink));

  const camera = new THREE.PerspectiveCamera(config.camera.fov, 1, 0.1, 900);
  const moveCamera = createCameraPath(config.camera.keyframes);
  const parallax = createParallax(config.camera.parallax, reducedMotion);

  const pipeline = createPipeline(renderer, {
    background: config.colors.background,
    paper: config.slots.figure.lineColor,
    supersample: config.ink.supersample,
  });
  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    pipeline.resize();
  };
  window.addEventListener('resize', resize);
  resize();

  // Add ?debug to the URL to see the numbers to use in config.camera.keyframes.
  const showDebug = new URLSearchParams(location.search).has('debug');
  debug.hidden = !showDebug;
  if (showDebug) buildPanel();
  renderer.info.autoReset = false;

  let progress = scrollProgress();
  let last = performance.now();
  let frameTime = 16;
  // time drives rocks and particles; wind runs faster during a gust from scrolling.
  const motion = { time: 0, wind: 0, gust: 0, lift: 0 };
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const target = scrollProgress();
    const before = progress;
    progress = reducedMotion.matches ? target : THREE.MathUtils.damp(progress, target, config.camera.damping, dt);
    moveCamera(camera, progress);
    parallax(camera, progress, dt);
    if (!reducedMotion.matches && dt > 0) {
      // Scrolling down lifts the hoodie, scrolling up presses it down.
      const push = THREE.MathUtils.clamp(((progress - before) / dt) * 4, -1, 1);
      motion.lift = THREE.MathUtils.damp(motion.lift, push, 3, dt);
      motion.gust = Math.abs(motion.lift);
      motion.time += dt;
      motion.wind += dt * (1 + motion.gust * 1.2);
      slots.update(motion);
      particles.update(motion);
    }
    renderer.info.reset();
    pipeline.render(scene, camera);
    if (showDebug) {
      frameTime += (dt * 1000 - frameTime) * 0.05;
      debug.textContent = `scroll ${(progress * 100).toFixed(1)}%  camera ${camera.position.toArray().map((v) => v.toFixed(1)).join(', ')}\n`
        + `${renderer.info.render.calls} draws  ${(renderer.info.render.triangles / 1000).toFixed(0)}k triangles  ${frameTime.toFixed(1)} ms/frame`;
    }
  });
}

start();
