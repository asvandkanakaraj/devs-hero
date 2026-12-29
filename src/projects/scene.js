// Draws the project pictures exactly over their places in the list (list.js), so scrolling, focus and links stay the
// browser's own. Movement: motion.js.
import * as THREE from 'three';
import { config } from '../config.js';
import { projects } from '../content/projects.js';
import { createPipeline } from '../ink/pipeline.js';
import { buildParticles } from '../particles.js';
import { createPosters } from '../posters/poster.js';
import { createQuality, isTouch } from '../quality.js';
import { CAMERA_Z, FOV } from '../works/layout.js';
import { countUp, scramble } from './list.js';
import { REVEAL, curl, focusPull, lean, reveal as uncover, spring } from './motion.js';

const { clamp, damp } = THREE.MathUtils;

// torn() = how much of the section lies open, 0-1; onFocus(link) is told when the keyboard gets to a card.
export function createScene({ section, canvas, context, header, number, cards }, { torn = () => 1, onFocus = () => {} } = {}) {
  const { colors } = config, paper = config.slots.figure.lineColor;
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  camera.position.z = CAMERA_Z;
  const sun = new THREE.DirectionalLight('#ffffff', Math.PI);
  sun.position.set(-11, 17, 30);
  const posters = createPosters(renderer);
  posters.setFacing(sun.position.clone().normalize().z);
  const particles = buildParticles({ ...config.particles, black: 0, count: Math.round((isTouch ? config.particles.countTouch : config.particles.count) * 0.35) });
  // Always behind the pictures.
  particles.mesh.renderOrder = -1;
  particles.mesh.material.depthWrite = false;
  scene.add(sun, particles.mesh);
  const quality = createQuality(renderer.getContext(), () => pipeline.resize());
  const pipeline = createPipeline(renderer, {
    background: colors.accent, paper, supersample: (w, h) => quality.supersample(w, h, config.ink.supersample),
  });

  const SHEET = 5.9; // width of a picture in its own units, so its folds are as large as a poster's
  const tall = 2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  cards.forEach((card) => {
    const { width, height } = card.item.image;
    card.height = (SHEET * height) / width;
    card.poster = posters.create({ image: card.item.image, title: card.item.name }, card.i + 90, { width: SHEET, height: card.height });
    scene.add(card.poster.mesh);
    Object.assign(card, {
      box: null, shown: false, ready: false, since: 0, unveil: 0, colour: 0, wave: 0, held: false, focused: false, active: false, touchedAt: -9, x: { at: 0, speed: 0 }, y: { at: 0, speed: 0 }, goal: { x: 0, y: 0 },
      pose: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() },
    });
    const { element, picture, link } = card;
    const point = (event) => {
      if (event.pointerType !== 'mouse') return;
      const box = picture.getBoundingClientRect();
      card.goal = { x: clamp(((event.clientX - box.left) / box.width) * 2 - 1, -1, 1), y: clamp(1 - ((event.clientY - box.top) / box.height) * 2, -1, 1) };
      card.held = true;
    };
    element.addEventListener('pointermove', point);
    element.addEventListener('pointerleave', () => { card.held = false; });
    link.addEventListener('focus', () => {
      card.focused = link.matches(':focus-visible');
      onFocus(link);
    });
    link.addEventListener('blur', () => { card.focused = false; });
  });

  // On the landing page only the first projects are there.
  let page = section.classList.contains('is-page'), closing = false, headed = false;
  const isAway = (card) => !page && card.i >= projects.featured;

  // --- layout and scroll ---
  const view = { width: 1, height: 1, length: 1, unit: 1 };
  const measure = () => {
    const top = section.getBoundingClientRect().top;
    cards.forEach((card) => {
      if (isAway(card)) { card.box = null; return; }
      const box = card.picture.getBoundingClientRect();
      card.box = { x: box.left, y: box.top - top, width: box.width, height: box.height };
    });
    view.length = section.offsetHeight;
  };
  const resize = () => {
    if (!canvas.clientWidth) return;
    Object.assign(view, { width: canvas.clientWidth, height: canvas.clientHeight, unit: tall / canvas.clientHeight });
    renderer.setSize(view.width, view.height, false);
    camera.aspect = view.width / view.height;
    camera.updateProjectionMatrix();
    pipeline.resize();
    measure();
  };
  new ResizeObserver(resize).observe(section);
  addEventListener('resize', resize);
  resize();

  // A picture is only uncovered once it has arrived.
  const load = (card) => {
    if (card.loading) return;
    card.loading = true;
    card.poster.load();
    card.poster.ready.then(() => { card.ready = card.loading; });
  };

  // --- every frame ---
  let tear = torn(), before = section.getBoundingClientRect().top, speed = 0, last = performance.now(), time = 0, count = 0, drawn = false;
  const euler = new THREE.Euler();
  const frame = (now) => {
    const elapsed = now - last, dt = Math.min(elapsed / 1000, 0.1);
    last = now;
    if (!section.offsetHeight || section.classList.contains('is-covered')) return; // the designs page has taken this page's place, or Media lies on top
    const target = torn();
    tear = damp(tear, target, config.camera.damping, dt);
    // Still hidden under the wall.
    if (target === 0 && tear < 0.01 && drawn) return;
    drawn = true;
    time += dt;
    // Two scenes are on screen during the tear: this one then runs at half the rate.
    const sharing = tear < 0.995;
    if (sharing && count++ % 2) return;
    if (!sharing) quality.frame(elapsed);
    draw(sharing ? dt * 2 : dt);
  };

  function draw(dt) {
    const { top } = section.getBoundingClientRect();
    // The canvas travels with the page and is put back in the window every frame. Text and pictures therefore never
    // drift apart, also when the browser scrolls ahead of this drawing.
    const shift = clamp(-top, 0, Math.max(view.length - view.height, 0));
    canvas.style.transform = `translateY(${shift}px)`;
    speed = damp(speed, dt ? (before - top) / dt / view.height : 0, 8, dt);
    before = top;

    if (headed && (tear < 0.25 || closing)) headed = false;
    else if (!headed && !closing && tear > 0.55 && header.getBoundingClientRect().bottom > view.height * 0.06) {
      headed = true;
      if (page) countUp(number);
    }
    header.classList.toggle('is-shown', headed);
    cards.forEach((card) => {
      const { box, pose, poster, element } = card;
      if (!box) {
        // The next ones are fetched ahead of time, for when the list grows.
        if (card.i < projects.featured + 4 && cards[projects.featured - 1]?.shown) load(card);
        poster.mesh.visible = card.shown = false;
        card.unveil = card.colour = 0;
        element.classList.remove('is-shown');
        return;
      }
      const y = box.y - shift, middle = (y + box.height / 2) / view.height;
      const near = y < view.height * 1.15 && y + box.height > -view.height * 0.15;
      if (y < view.height * 2.5 && y + box.height > -view.height * 1.5) load(card);
      else if (card.ready) { poster.unload(); card.ready = card.loading = false; }
      // Shown once a good part of it can be seen; ready to start again only when it is far out of sight.
      if (!card.shown && card.ready && !closing && tear > 0.5 && y < view.height * 0.9 && y + box.height > view.height * 0.1) {
        card.shown = true;
        card.since = time;
        card.scrambled = false;
      }
      if (card.shown && (closing || tear < 0.3 || y > view.height * 1.1 || y + box.height < -view.height * 0.7)) card.shown = false;
      element.classList.toggle('is-shown', card.shown);
      const since = card.shown ? time - card.since - (box.x > view.width / 2 ? 0.2 : 0) : 0;
      if (since > 0.8 && !card.scrambled) { card.scrambled = true; scramble(card.labels); }

      const active = card.held || card.focused;
      if (active && !card.active) card.touchedAt = time;
      card.active = active;
      element.classList.toggle('is-active', active);
      const coming = uncover(since);
      // Scrolling back up under the wall, it closes again.
      card.unveil = card.shown ? Math.max(coming.edge, since > REVEAL ? 1 : 0) : near ? damp(card.unveil, 0, closing ? 11 : 7, dt) : 0;
      poster.mesh.visible = near && card.unveil > 0.01;
      if (!near) { card.colour = card.shown ? 1 : 0; return; }

      card.colour = card.shown ? damp(card.colour, since > REVEAL * 0.72 ? 1 : 0, 2.1, dt) : damp(card.colour, 0, 3, dt);
      card.wave = damp(card.wave, active ? 0.16 : 0, active ? 4 : 2.2, dt);
      const sx = spring(card.x, card.held ? card.goal.x : 0, dt), sy = spring(card.y, card.held ? card.goal.y : 0, dt);
      const turn = lean(middle);
      pose.scale = (box.width * view.unit) / SHEET;
      pose.quaternion.setFromEuler(euler.set(turn - sy * 0.035, sx * 0.045, 0));
      pose.position.set(
        (box.x + box.width / 2 - view.width / 2) * view.unit + sx * 0.13,
        (0.5 - middle) * tall + sy * 0.1 - (card.shown ? coming.rise * 0.7 : 0),
        // Leaning, its nearest edge stays where it was, so it never covers the text below.
        -Math.abs(Math.sin(turn)) * (card.height / 2) * pose.scale,
      );
      if (active) {
        poster.touch.x = sx * SHEET * 0.5;
        poster.touch.y = sy * card.height * 0.5;
      }
      Object.assign(pose, { bend: curl(speed), flutter: Math.abs(curl(speed)) * 0.5, colour: card.colour > 0.995 ? 1 : card.colour, wave: card.wave < 0.002 ? 0 : card.wave, blur: focusPull(time - card.touchedAt), unveil: card.unveil, zoom: card.shown ? coming.zoom : 1, time });
      poster.show(pose);
    });
    particles.update({ time });
    pipeline.render(scene, camera);
  }

  const jumped = () => { before = section.getBoundingClientRect().top; speed = 0; tear = torn(); };
  // Send everything to the graphics card before it is needed.
  draw(0);
  new IntersectionObserver(([entry]) => {
    last = performance.now();
    if (entry.isIntersecting) { before = section.getBoundingClientRect().top; if (Math.abs(torn() - tear) > 0.5) jumped(); }
    renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
  }).observe(section);

  return {
    // The list has grown or shrunk and the page may have moved with it; what stays on screen must not twitch.
    setPage(on) {
      page = on;
      headed = closing = false;
      number.run = null;
      resize();
      jumped();
      last = performance.now();
      draw(0);
    },
    // Covers everything up again.
    close() { closing = true; },
  };
}
