// Projects: pictures of landing pages with name, sentence, tech stack and button. CSS lays out an ordinary page; the
// scene draws each picture exactly over its place in it, so scrolling, focus and links stay the browser's own.
// Text and pictures: content/projects.js. Movement: motion.js.
import * as THREE from 'three';
import '@fontsource/gloock';
import { config } from '../config.js';
import { projects } from '../content/projects.js';
import { letters, words } from '../gallery/reveal.js';
import { createPipeline } from '../ink/pipeline.js';
import { buildParticles } from '../particles.js';
import { createPosters } from '../posters/poster.js';
import { createQuality, isTouch } from '../quality.js';
import { tornBand } from '../works/torn.js';
import { CAMERA_Z, FOV } from '../works/layout.js';
import { REVEAL, curl, focusPull, lean, reveal as uncover, scrambled, spring } from './motion.js';

const { clamp, damp } = THREE.MathUtils;
const hold = document.querySelector('#projects-hold'), section = hold.querySelector('.projects');
const canvas = section.querySelector('canvas'), header = section.querySelector('header'), grid = section.querySelector('.projects-grid');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const make = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };

const context = still ? null : canvas.getContext('webgl2', { antialias: false });
const inScene = Boolean(context);
section.classList.toggle('has-scene', inScene);
hold.classList.toggle('is-held', inScene);
if (!inScene) hold.querySelector('.projects-torn').innerHTML = tornBand();

// --- the page ---
const arrow = '<svg viewBox="0 0 30 16" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M0 8h27M20 1l7 7-7 7" /></svg>';
function button(label, href, about = '') {
  const link = make('a', { className: 'ink-button' }, make('span', { textContent: label }));
  link.insertAdjacentHTML('beforeend', arrow);
  if (about) link.ariaLabel = `${label}: ${about}`;
  if (href) link.href = href;
  else { link.tabIndex = 0; link.role = 'link'; link.ariaDisabled = 'true'; } // its page does not exist yet
  return link;
}
let labelled = 0;
const cards = projects.items.map((item, i) => {
  const { url, alt, width, height } = item.image;
  // In the scene this image is invisible: it keeps the place and carries the description.
  const picture = make('div', { className: 'project-picture' }, make('img', { src: url, alt, width, height, loading: 'lazy' }));
  const name = make('span'), stack = item.stack.map((tech) => {
    const label = make('li', {}, make('span', { textContent: tech }));
    label.role = 'listitem';
    [label.style.background, label.style.color] = projects.labelColours[labelled++ % projects.labelColours.length];
    return label;
  });
  if (inScene) letters(name, item.name); else name.textContent = item.name;
  const title = make('h3', {}, name);
  title.insertAdjacentHTML('afterbegin', arrow);
  const link = button(projects.caseStudy, item.href, item.name);
  const element = make('li', { className: 'project' }, picture, title, make('p', { textContent: item.description }),
    make('div', { className: 'project-foot' }, make('ul', { className: 'project-stack' }, ...stack), link));
  if (item.href) {
    const cover = make('a', { className: 'project-cover', href: item.href, tabIndex: -1 });
    cover.ariaHidden = 'true';
    element.append(cover);
  }
  grid.append(element);
  return { item, i, element, picture, link, labels: stack.map((label) => label.firstChild) };
});
section.querySelector('.projects-all').append(button(projects.all.label, projects.all.href));
if (inScene) { letters(header.querySelector('h2'), projects.title); words(header.querySelector('p'), projects.line); } else {
  header.querySelector('h2').textContent = projects.title;
  header.querySelector('p').textContent = projects.line;
}

function scramble(labels) {
  labels.forEach((label, i) => {
    const text = label.textContent, box = label.parentNode, start = performance.now() + i * 90;
    if (box.dataset.busy) return;
    box.dataset.busy = '1';
    box.ariaLabel = text;
    box.style.width = `${box.getBoundingClientRect().width}px`; // random letters must not push the others about
    const step = (now) => {
      const k = clamp((now - start) / (260 + text.length * 34), 0, 1);
      label.textContent = k === 1 ? text : scrambled(text, k);
      if (k < 1) return void setTimeout(() => requestAnimationFrame(step), 40);
      box.style.width = '';
      box.removeAttribute('aria-label');
      delete box.dataset.busy;
    };
    step(performance.now());
  });
}

// --- the scene ---
function start() {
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
  const quality = createQuality(() => pipeline.resize());
  const pipeline = createPipeline(renderer, {
    background: colors.accent, paper, supersample: (w, h) => quality.supersample(w, h, config.ink.supersample),
  });

  const SHEET = 5.9; // width of a picture in its own units, so its folds are as large as a poster's
  const tall = 2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  cards.forEach((card) => {
    const { width, height } = card.item.image;
    card.height = (SHEET * height) / width;
    card.poster = posters.create({ image: card.item.image, title: card.item.name }, card.i + 90, { width: SHEET, height: card.height });
    card.poster.load();
    scene.add(card.poster.mesh);
    Object.assign(card, {
      shown: false, since: 0, unveil: 0, colour: 0, wave: 0, held: false, focused: false, active: false, touchedAt: -9, x: { at: 0, speed: 0 }, y: { at: 0, speed: 0 }, goal: { x: 0, y: 0 },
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
      reveal(link);
    });
    link.addEventListener('blur', () => { card.focused = false; });
  });

  // --- layout and scroll ---
  const view = { width: 1, height: 1, length: 1, unit: 1 };
  const measure = () => {
    const top = section.getBoundingClientRect().top;
    cards.forEach((card) => {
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

  const tearLength = () => hold.offsetHeight - section.offsetHeight;
  const torn = () => clamp(-hold.getBoundingClientRect().top / tearLength(), 0, 1);
  // Keyboard focus may land here while the Designs wall still lies on top.
  const reveal = (link) => {
    if (torn() === 1) return;
    const within = link.getBoundingClientRect().bottom - section.getBoundingClientRect().top;
    scrollTo({ top: scrollY + hold.getBoundingClientRect().top + tearLength() + Math.max(1, within - innerHeight * 0.85) });
  };

  // --- every frame ---
  let tear = torn(), before = section.getBoundingClientRect().top, speed = 0, last = performance.now(), time = 0, count = 0, drawn = false;
  const euler = new THREE.Euler();
  const frame = (now) => {
    const elapsed = now - last, dt = Math.min(elapsed / 1000, 0.1);
    last = now;
    if (!section.offsetHeight) return; // the designs page has taken this page's place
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

    header.classList.toggle('is-shown', tear > (header.classList.contains('is-shown') ? 0.25 : 0.55));
    cards.forEach((card) => {
      const { box, pose, poster, element } = card;
      const y = box.y - shift, middle = (y + box.height / 2) / view.height;
      const near = y < view.height * 1.15 && y + box.height > -view.height * 0.15;
      // Shown once a good part of it can be seen; ready to start again only when it is far out of sight.
      if (!card.shown && tear > 0.5 && y < view.height * 0.9 && y + box.height > view.height * 0.1) {
        card.shown = true;
        card.since = time;
        card.scrambled = false;
      }
      if (card.shown && (tear < 0.3 || y > view.height * 1.1 || y + box.height < -view.height * 0.7)) card.shown = false;
      element.classList.toggle('is-shown', card.shown);
      const since = card.shown ? time - card.since - (box.x > view.width / 2 ? 0.2 : 0) : 0;
      if (since > 0.8 && !card.scrambled) { card.scrambled = true; scramble(card.labels); }

      const active = card.held || card.focused;
      if (active && !card.active) card.touchedAt = time;
      card.active = active;
      element.classList.toggle('is-active', active);
      const coming = uncover(since);
      // Scrolling back up under the wall, it closes again.
      card.unveil = card.shown ? Math.max(coming.edge, since > REVEAL ? 1 : 0) : near ? damp(card.unveil, 0, 7, dt) : 0;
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

  // Send everything to the graphics card before it is needed.
  draw(0);
  new IntersectionObserver(([entry]) => {
    last = performance.now();
    if (entry.isIntersecting) { before = section.getBoundingClientRect().top; if (Math.abs(torn() - tear) > 0.5) tear = torn(); }
    renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
  }).observe(hold);
}

if (inScene) {
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    start();
  }, { rootMargin: '200% 0px' }).observe(hold);
}
