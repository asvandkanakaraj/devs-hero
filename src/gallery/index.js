// The designs page: a wall of pinned posters. CSS lays out the page as a normal grid of buttons, and the
// scene hangs one 3D poster over each button, so scrolling, focus and clicks stay the browser's own.
//
// Runs in two ways: on its own (gallery/designs/index.html), or on top of the landing page, whose wall it
// takes over and later gives back. See enter() and leave().
import * as THREE from 'three';
import { config } from '../config.js';
import { designArchive as archive } from '../content/designs.js';
import { createPipeline } from '../ink/pipeline.js';
import { inkMaterial } from '../ink/material.js';
import { buildParticles } from '../particles.js';
import { buildSlots } from '../slots/index.js';
import { CARD, PIN_DROP } from '../posters/size.js';
import { createPosters } from '../posters/poster.js';
import { buildShadows } from '../posters/shadows.js';
import { CAMERA_Z, COUNT, FOV, wall as tiltedWall } from '../works/layout.js';
import { blownIn, cameraY, ease, fly, hang, hash, presented, restingHeight, screenHeight } from './motion.js';
import { createCredits } from './credits.js';
import { letters, words } from './reveal.js';

const { clamp, damp, lerp } = THREE.MathUtils;
// The first rows include every poster of the landing page's wall, so none is lost on the way.
const FIRST_LOAD = Math.ceil(COUNT / 4) * 4, PER_LOAD = 24;
const KEEP = 1.2; // screens above and below the window in which posters stay loaded
const FLIGHT = 1.05, PRESENT = 0.95, UNROLL = 0.9; // seconds

const markup = `
  <div class="gallery-backdrop"><canvas></canvas></div>
  <canvas class="gallery-scene" aria-hidden="true"></canvas>
  <div class="gallery-scroll">
    <main>
      <a class="gallery-back"><svg viewBox="0 0 44 20" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M43 10H3M12 1L3 10l9 9" /></svg></a>
      <header><h1></h1><p></p></header>
      <ul class="gallery-grid"></ul>
      <div class="gallery-more"><button class="ink-button" type="button"></button><p role="status"></p></div>
    </main>
  </div>`;

export function createGallery({ onBack } = {}) {
  const root = document.createElement('div');
  root.className = 'gallery';
  root.innerHTML = markup;
  const $ = (selector) => root.querySelector(selector);
  const scroller = $('.gallery-scroll'), page = $('main'), canvas = $('.gallery-scene'), grid = $('.gallery-grid');
  const more = $('.gallery-more button'), count = $('.gallery-more p');
  const field = getComputedStyle(document.documentElement).getPropertyValue('--field').trim();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const credits = createCredits(archive.labels, { onClose: () => close(), still });
  root.append(credits.element);

  letters($('h1'), archive.title);
  words($('header p'), archive.intro);
  const back = $('.gallery-back');
  back.href = archive.back.href;
  back.ariaLabel = archive.back.label;
  back.addEventListener('click', (event) => { if (onBack) { event.preventDefault(); onBack(); } });

  // --- the page: one button per poster ---
  const entries = [];
  function add(amount) {
    const first = entries.length;
    archive.volumes.slice(first, first + amount).forEach((item, k) => {
      const cell = document.createElement('li'), button = document.createElement('button');
      cell.id = item.id;
      button.type = 'button';
      button.ariaLabel = `${item.title}, ${item.year}`;
      button.ariaHasPopup = 'dialog';
      cell.append(button);
      grid.append(cell);
      const entry = { item, i: first + k, cell, button, touchX: 0, touchY: 0, stir: 0, held: false };
      button.addEventListener('click', () => open(entry));
      const touch = (event) => {
        const box = button.getBoundingClientRect();
        entry.touchX = ((event.clientX - box.left) / box.width - 0.5) * CARD.width;
        entry.touchY = (0.5 - (event.clientY - box.top) / box.height) * CARD.height;
        entry.stir = Math.min(1, entry.stir + Math.hypot(event.movementX, event.movementY) / 220);
        entry.held = true;
      };
      button.addEventListener('pointermove', touch);
      button.addEventListener('pointerdown', touch);
      button.addEventListener('pointerleave', () => { entry.held = false; });
      entries.push(entry);
      if (scene3d) scene3d.adopt(entry); else plain(entry);
    });
    const left = archive.volumes.length - entries.length;
    more.textContent = archive.labels.more;
    more.hidden = left === 0;
    count.textContent = `${entries.length} ${archive.labels.of} ${archive.volumes.length}`;
    return entries.slice(first);
  }
  // Without WebGL2 the buttons hold ordinary pictures.
  function plain({ item, button, cell }) {
    const { url, alt, width, height } = item.image;
    button.append(Object.assign(new Image(width, height), { src: url, alt, loading: 'lazy' }));
    cell.append(Object.assign(document.createElement('p'), { textContent: `${item.title}, ${item.year}` }));
  }

  let scene3d = null, opened = null;
  const context = canvas.getContext('webgl2', { antialias: false });
  if (context) scene3d = createScene(); else root.classList.add('is-plain');
  add(FIRST_LOAD);

  more.addEventListener('click', () => {
    const fresh = add(PER_LOAD);
    fresh.forEach((entry) => { entry.rolled = !still; });
    scene3d?.measure();
    // Bring the first new row into view; it unrolls as it arrives.
    window.scrollBy({ top: innerHeight * 0.55, behavior: still ? 'instant' : 'smooth' });
    if (more.hidden) fresh[0].button.focus({ preventScroll: true });
  });

  // --- opening a poster ---
  // The page keeps its scrollbar while a poster is open, but does not move.
  let heldAt = 0;
  const hold = (event) => { if (opened && !(credits.element.scrollHeight > credits.element.clientHeight)) event.preventDefault(); };
  root.addEventListener('wheel', hold, { passive: false });
  root.addEventListener('touchmove', hold, { passive: false });
  addEventListener('keydown', (event) => { if (['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown'].includes(event.key)) hold(event); });
  addEventListener('scroll', () => { if (opened && scrollY !== heldAt) scrollTo({ top: heldAt, behavior: 'instant' }); });
  function open(entry) {
    if (opened || root.classList.contains('is-moving')) return;
    opened = entry;
    heldAt = scrollY;
    scroller.inert = true;
    root.classList.add('is-open');
    scene3d?.present(entry);
    credits.show(entry.item, !scene3d);
  }
  function close(instant = false) {
    if (!opened) return;
    const entry = opened;
    root.classList.remove('is-open');
    credits.hide();
    const done = () => {
      if (opened !== entry) return;
      opened = null;
      scroller.inert = false;
      entry.button.focus({ preventScroll: true });
    };
    if (scene3d && !instant) scene3d.putBack(done); else { scene3d?.dropBack(); done(); }
  }

  // --- the scene ---
  function createScene() {
    const renderer = new THREE.WebGLRenderer({ canvas, context });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
    const sun = new THREE.DirectionalLight('#ffffff', Math.PI);
    const sunAt = new THREE.Vector3(-11, 17, 30), sunward = sunAt.clone().normalize();
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 20, bottom: -20, near: 1, far: 80 });
    sun.shadow.normalBias = 0.04;
    const posters = createPosters(renderer), shadows = buildShadows(field);
    const phone = Math.min(innerWidth, innerHeight) < 700;
    const particles = buildParticles({ ...config.particles, count: config.particles.count / (phone ? 2 : 1) });
    particles.mesh.renderOrder = -1;
    particles.mesh.material.depthWrite = false;

    // Stones float past both edges. Each side is there twice, so it can repeat endlessly while scrolling.
    const STONES = 26;
    const sides = [-1, 1].map((side) => {
      const rocks = buildSlots({ slots: { debris: { ...config.slots.debris, color: '#f5f5f3', shade: null, positions: [0, 1, 2].map((k) => ({
        position: [side * (hash(k, side + 5) * 0.9 - 0.1), (k + hash(k, side + 9) * 0.7) * (STONES / 3), 1.6 + k * 0.5],
        rotation: [k, side + k * 2, k * 0.7], scale: 0.32 + hash(k, side + 3) * 0.3,
      })) } } });
      const group = new THREE.Group().add(...rocks.groups);
      const twin = group.clone();
      const originals = [];
      group.traverse((m) => { if (m.isMesh) originals.push(m); });
      let n = 0;
      twin.traverse((m) => { if (m.isMesh) m.instanceMatrix = originals[n++].instanceMatrix; });
      twin.position.y = STONES;
      const pair = new THREE.Group().add(group, twin);
      pair.traverse((m) => { m.castShadow = false; m.frustumCulled = false; });
      return { side, pair, rocks };
    });

    const pinHead = new THREE.SphereGeometry(0.13, 18, 12).scale(1, 1, 0.75).translate(0, 0, 0.13);
    const pinMaterial = inkMaterial({ color: getComputedStyle(document.documentElement).getPropertyValue('--blue').trim() }, { geometry: pinHead });
    scene.add(sun, sun.target, shadows.mesh, particles.mesh, ...sides.map(({ pair }) => pair));

    const pipeline = createPipeline(renderer, { background: field, paper: '#f5f5f3', supersample: () => config.ink.supersample });
    const view = { width: 1, height: 1 };
    const backdrop = $('.gallery-backdrop canvas');

    // Times are in seconds since the page was entered.
    let time = 0, last = 0, running = false, clock = 0;
    let arriving = null, leaving = null, dirty = true;
    const show = { entry: null, t: 0, going: 0, done: null, clear: false };
    const pose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
    const place = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
    const front = new THREE.Quaternion(), swing = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), offset = new THREE.Vector3();

    function adopt(entry) {
      entry.poster = posters.create(entry.item, entry.i, { pinned: true });
      entry.pin = new THREE.Mesh(pinHead, pinMaterial);
      entry.pin.castShadow = true;
      entry.group = new THREE.Group().add(entry.poster.mesh, entry.pin);
      Object.assign(entry, { wave: 0, breeze: 1, roll: 1, tag: 1, pinned: 1, jolt: 0, openedAt: 0, rolled: false });
      entry.group.visible = false;
      scene.add(entry.group);
      dirty = true;
    }
    function measure() {
      dirty = false;
      view.width = canvas.clientWidth;
      view.height = canvas.clientHeight;
      const { top } = root.getBoundingClientRect();
      entries.forEach((entry) => {
        const box = entry.button.getBoundingClientRect();
        entry.box = { x: box.left, y: box.top - top, width: box.width, height: box.height };
        entry.home = hang(entry.box, entry.i, view);
      });
    }
    function resize() {
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      camera.aspect = canvas.clientWidth / canvas.clientHeight;
      camera.updateProjectionMatrix();
      pipeline.resize();
      measure();
      if (show.clear) freeze();
    }

    // The blurred wall behind an opened poster is a still picture of it.
    function freeze() {
      show.clear = false;
      draw(0, show.entry);
      backdrop.width = canvas.width;
      backdrop.height = canvas.height;
      backdrop.getContext('2d').drawImage(canvas, 0, 0);
      show.clear = true;
      root.classList.add('is-clear');
    }
    function unfreeze() {
      show.clear = false;
      show.entry = null;
      root.classList.remove('is-clear');
    }

    // Everything about one hanging poster at this moment, except being opened.
    function hanging(entry, dt, cy) {
      const { i, home } = entry;
      const held = entry.held && !still;
      entry.stir = damp(entry.stir, 0, 1.3, dt);
      entry.wave = damp(entry.wave, held ? lerp(0.4, 0.9, entry.stir) : 0, held ? 4 : 2.2, dt);
      if (held) {
        const k = 1 - Math.exp(-7 * dt);
        entry.poster.touch.x += (entry.touchX - entry.poster.touch.x) * k;
        entry.poster.touch.y += (entry.touchY - entry.poster.touch.y) * k;
      }
      entry.jolt = damp(entry.jolt, 0, 2.6, dt);

      // Rolled posters open once they are properly on screen, left to right.
      if (entry.rolled) {
        const inView = entry.box.y + entry.box.height * 0.25 < scrollY + view.height;
        if (inView && !entry.openedAt) entry.openedAt = clock + (entry.box.x / view.width) * 0.45 + hash(i, 12) * 0.08;
        const t = entry.openedAt ? clamp((clock - entry.openedAt) / UNROLL, 0, 1) : 0;
        entry.roll = 1 - (1 - t) ** 2.4;
        entry.tag = clamp((clock - entry.openedAt - UNROLL) / 0.35, 0, 1) * +(t === 1);
        if (t === 1 && !entry.landed) { entry.landed = true; entry.jolt = 1; }
        if (entry.tag === 1) entry.rolled = false;
      }

      pose.position.copy(home.position);
      pose.quaternion.copy(home.quaternion);
      Object.assign(pose, { scale: home.scale, bend: 0, flutter: 0 });
      let settled = 1;
      if (arriving) {
        const row = Math.floor(entry.box.y / Math.max(entry.box.height, 1));
        const start = 0.05 + row * 0.07 + (entry.box.x / view.width) * 0.22;
        const t = (clock - start) / FLIGHT;
        if (t < 1) fly(entry.from, entry.home, t, pose);
        const after = clock - start - FLIGHT;
        entry.pinned = clamp(after / 0.16, 0, 1);
        if (entry.pinned === 1 && !entry.struck) { entry.struck = true; entry.jolt = 1; }
        entry.tag = clamp((after - 0.28) / 0.35, 0, 1);
        settled = clamp(after / 0.6, 0, 1);
      }
      if (leaving) {
        const t = (clock - leaving.start - (entry.to ? (i % 5) * 0.03 : 0)) / FLIGHT;
        entry.pinned = clamp(1 - (clock - leaving.start) / 0.12, 0, 1);
        entry.tag = entry.pinned;
        settled = entry.pinned;
        if (entry.to) {
          place.position.copy(entry.to.position).y += leaving.cy;
          fly(entry.from, { ...entry.to, position: place.position }, t, pose);
        } else {
          // Posters with no place on the landing page's wall drop out of the picture.
          const fall = clock - leaving.start;
          pose.position.copy(entry.from.position).y -= fall * fall * 30;
          pose.position.x += (hash(i, 13) - 0.5) * fall * 6;
          pose.bend = fall;
        }
      }
      // A jolt makes the sheet swing round its pin.
      const angle = Math.sin(clock * 11 + i) * entry.jolt * 0.035;
      if (Math.abs(angle) > 1e-5) {
        offset.set(0, (CARD.height / 2 - PIN_DROP) * pose.scale, 0);
        pose.position.add(offset);
        pose.position.sub(offset.applyQuaternion(swing.setFromAxisAngle(Z, angle)));
        pose.quaternion.multiply(swing);
      }
      pose.colour = 1;
      pose.wave = Math.max(pose.wave ?? 0, entry.wave);
      if (!arriving && !leaving) pose.wave = entry.wave;
      pose.breeze = still ? 0.35 : settled * (1 + entry.jolt * 0.9);
      pose.roll = entry.roll;
      pose.tag = ease(entry.tag);
      pose.time = time;
    }

    function putPin(entry, { position, quaternion, scale }, pinned) {
      entry.pin.visible = pinned > 0.001;
      if (!entry.pin.visible) return;
      const out = (1 - pinned) * 3;
      entry.pin.scale.setScalar(scale * 0.85);
      entry.pin.position.set(0, CARD.height / 2 - PIN_DROP, 0.04).multiplyScalar(scale).applyQuaternion(quaternion).add(position);
      entry.pin.position.z += out;
      entry.pin.position.y += out * 0.4;
    }

    function draw(dt, without = null) {
      let cy = cameraY(scrollY, view);
      // How far the wall itself has turned: 0 = tilted as on the landing page, 1 = facing us.
      let turned = 1;
      if (arriving?.wall) turned = ease(clock / 1.25);
      if (leaving) {
        const t = ease((clock - leaving.start) / (FLIGHT + 0.12));
        cy = lerp(cy, leaving.cy, t);
        turned = 1 - t;
      }
      camera.position.set(0, cy, CAMERA_Z);
      sun.position.copy(sunAt).y += cy;
      sun.target.position.y = cy;

      const alone = show.clear;
      shadows.mesh.visible = particles.mesh.visible = !alone;
      const tilted = tiltedWall({ aspect: view.width / view.height });
      place.position.copy(tilted.position).lerp(offset.set(0, 0, 0), turned).y += cy;
      place.quaternion.slerpQuaternions(tilted.quaternion, front.identity(), turned);
      if (!alone) {
        const fade = arriving && !arriving.wall ? clamp(clock, 0, 1) : 1;
        shadows.place(place, sunward, fade, { gap: lerp(0.55, 0.12, turned), shift: cy * turned });
      }
      posters.setFacing(Math.max(offset.set(0, 0, 1).applyQuaternion(place.quaternion).dot(sunward), 0.1));
      sides.forEach(({ side, pair }) => {
        pair.visible = !alone;
        const slide = arriving ? ease((clock - 0.4) / 1.2) : leaving ? 1 - ease((clock - leaving.start) / 0.7) : 1;
        // Slightly faster than the wall, because they are nearer.
        const y = THREE.MathUtils.euclideanModulo(-cy * 0.25, STONES);
        pair.position.set(side * ((screenHeight(2) * view.width) / view.height / 2 + (1 - slide) * 4 - 0.35), cy + y - STONES * 1.25, 0);
      });

      const near = view.height * KEEP;
      entries.forEach((entry) => {
        const { box, group, poster } = entry;
        const flying = (arriving && entry.from) || leaving;
        const close = box.y + box.height > scrollY - near && box.y < scrollY + view.height + near;
        const isShown = entry === show.entry;
        // The landing page's posters stay ready for the way back.
        if (close || isShown || entry.i < COUNT) poster.load(); else if (!flying) poster.unload();
        const reach = close && box.y + box.height > scrollY - 150 && box.y < scrollY + view.height + 150;
        group.visible = entry !== without && (alone ? isShown : reach || isShown || Boolean(flying && (entry.to || arriving)));
        if (!group.visible) { if (dt) entry.wave = 0; return; }

        if (leaving && !entry.to && !entry.from) { group.visible = false; return; }
        hanging(entry, isShown ? 0 : dt, cy);
        if (isShown) {
          const t = show.t;
          const base = { position: pose.position.clone(), quaternion: pose.quaternion.clone(), scale: pose.scale };
          fly(base, presented(view, cy), t, pose, 1.2);
          pose.breeze = 0.8;
          pose.roll = 1;
          pose.tag = 1 - clamp(t * 4, 0, 1);
          pose.time = show.time;
          putPin(entry, base, 1 - clamp(t * 6, 0, 1));
        } else putPin(entry, pose, entry.pinned);
        poster.show(pose);
      });

      pipeline.setClear(alone);
      renderer.info.reset();
      pipeline.render(scene, camera);
    }

    function frame(now) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      clock += dt;
      if (dirty) measure();
      if (show.entry) {
        show.time += still ? 0 : dt;
        show.t = still ? show.going : clamp(show.t + (show.going ? dt : -dt) / PRESENT, 0, 1);
        if (!show.going && show.t === 0) { const { done } = show; unfreeze(); done?.(); }
      }
      // While a poster is open the wall is a still picture, so its own time stands still too.
      if (!show.clear && !still) {
        time += dt;
        particles.update({ time });
        sides.forEach(({ rocks }) => rocks.update({ time }));
      }
      draw(dt);
      if (arriving && clock > arriving.revealAt) reveal();
      if (arriving && clock > arriving.until) { arriving.done(); arriving = null; }
      if (leaving && clock > leaving.start + FLIGHT + 0.16) { const { done } = leaving; leaving = null; stop(); done(); }
    }
    function run() { running = true; last = performance.now(); renderer.setAnimationLoop(frame); }
    function stop() { running = false; renderer.setAnimationLoop(null); }

    addEventListener('resize', () => { if (running) resize(); });
    document.fonts.ready.then(() => { dirty = true; });

    return {
      adopt, measure, stop,
      get time() { return time; },
      // Compiles the shaders and sends the first pictures to the graphics card ahead of time.
      warm() {
        resize();
        entries.forEach((entry) => { entry.group.visible = true; });
        draw(0);
        return Promise.all(entries.slice(0, COUNT).map((entry) => entry.poster.ready));
      },
      enter({ from, startTime = 0 } = {}) {
        time = startTime;
        clock = 0;
        resize();
        const cy = cameraY(scrollY, view);
        entries.forEach((entry, i) => {
          entry.to = null;
          entry.struck = entry.landed = false;
          entry.pinned = entry.tag = 0;
          entry.from = from?.[i] ?? blownIn(i, view, cy);
        });
        return new Promise((resolve) => {
          const done = () => { entries.forEach((entry) => { entry.from = null; entry.pinned = entry.tag = 1; }); resolve(); };
          // The title waits until the posters have cleared its place.
          if (still) { reveal(); done(); } else arriving = { wall: Boolean(from), revealAt: from ? 0.75 : 0.25, until: 2.9, done };
          run();
        });
      },
      leave(to) {
        const cy = cameraY(scrollY, view);
        arriving?.done();
        arriving = null;
        // Posters that are out of sight come in from just outside the screen.
        entries.forEach((entry, i) => {
          entry.to = to[i] ?? null;
          const inReach = entry.group.visible;
          if (!entry.to && !inReach) return;
          const current = inReach ? entry.poster.mesh : { position: entry.home.position.clone(), quaternion: entry.home.quaternion, scale: { x: entry.home.scale } };
          entry.from = { position: current.position.clone(), quaternion: current.quaternion.clone(), scale: current.scale.x };
          entry.from.position.y = clamp(entry.from.position.y, cy - 16, cy + 16);
          entry.rolled = false;
          entry.roll = 1;
        });
        return new Promise((done) => { leaving = { start: clock, cy: restingHeight(cy), done }; });
      },
      present(entry) {
        Object.assign(show, { entry, t: 0, going: 1, time, done: null });
        entry.rolled = false;
        entry.roll = 1;
        entry.held = false;
        freeze();
      },
      putBack(done) { Object.assign(show, { going: 0, done }); },
      dropBack() { unfreeze(); },
    };
  }

  const reveal = () => root.classList.add('is-in');
  return {
    element: root,
    get time() { return scene3d?.time ?? 0; },
    works: Boolean(scene3d),
    warm: () => scene3d?.warm(),
    // from: poses of the landing page's posters, or nothing for a direct visit.
    async enter({ from, startTime, id } = {}) {
      const wanted = archive.volumes.findIndex((item) => item.id === id);
      while (wanted >= entries.length) add(PER_LOAD);
      if (wanted >= 0 && !from) entries[wanted].cell.scrollIntoView({ block: 'center' });
      root.classList.add('is-moving');
      if (scene3d) await scene3d.enter({ from, startTime }); else requestAnimationFrame(reveal);
      root.classList.remove('is-moving');
      if (wanted < 0) return;
      entries[wanted].cell.scrollIntoView({ block: 'center', behavior: from && !still ? 'smooth' : 'instant' });
      open(entries[wanted]);
    },
    // Resolves when the screen shows the landing page's wall again.
    async leave(to) {
      close(true);
      root.classList.add('is-moving');
      root.classList.remove('is-in');
      await scene3d.leave(to);
      root.classList.remove('is-moving');
    },
  };
}
