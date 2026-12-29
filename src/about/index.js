// About us: mission, then founders, in one screen that stays in place while scrolling moves it sideways.
// Its own canvas and scene, like Featured works. Text and photos: content/about.js. Positions: layout.js.
import * as THREE from 'three';
import '@fontsource/gloock';
import { config } from '../config.js';
import { about } from '../content/about.js';
import { createPipeline } from '../ink/pipeline.js';
import { buildParticles } from '../particles.js';
import { createPosters } from '../posters/poster.js';
import { createQuality, isTouch } from '../quality.js';
import { letters as splitLetters, words } from '../gallery/reveal.js';
import { CAMERA_Z, FOV } from '../works/layout.js';
import { RANKS, columns, fallen, founderStage, hash, partsFor, passing, position, tumble } from './layout.js';
import { buildLetters, measure } from './type.js';

// Small extras. The section is complete without them; `?effects=off` shows that.
//   weight     photos swing when the scrolling starts and stops
//   draught    the neighbours of a touched photo stir
//   stamp      roles land crooked, like a rubber stamp, and shake the portrait
//   looseType  the big letters tip as the pointer passes
const EXTRAS = { weight: true, draught: true, stamp: true, looseType: true };
const allowed = new URLSearchParams(location.search).get('effects') !== 'off';

const { clamp, damp, smoothstep } = THREE.MathUtils;
const section = document.querySelector('#end'), hold = document.querySelector('#hold'), track = document.querySelector('#track');
const $ = (selector) => section.querySelector(selector);
const canvas = $('.about-scene'), heading = $('h2'), mission = $('.about-mission'), list = $('.about-photos');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const make = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };

const context = still ? null : canvas.getContext('webgl2', { antialias: false });
const inScene = Boolean(context);
section.classList.toggle('is-scene', inScene);
if (!inScene) hold.classList.remove('is-held');

// --- text, the same in both versions ---
const photoItems = about.photos.map(({ url, alt, width, height }) => {
  if (!inScene) return make('li', {}, Object.assign(new Image(width, height), { src: url, alt, loading: 'lazy' }));
  // The scene draws the picture; the list item describes it and takes the keyboard focus.
  const item = make('li', { tabIndex: 0, textContent: alt });
  item.setAttribute('role', 'img');
  item.setAttribute('aria-label', alt);
  return item;
});
list.append(...photoItems);
const blocks = about.founders.map((founder) => {
  const { name, display, roles, note, portrait } = founder;
  const title = make('h3', { textContent: display ?? name.split(' ')[0], className: inScene ? 'sr-only' : '' });
  const roleList = make('ul', { className: 'about-roles' }, ...roles.map((role, i) => { const li = make('li', { textContent: role }); li.style.setProperty('--i', i); return li; }));
  const block = make('article', { className: 'about-founder' }, title, make('p', { className: 'about-name' }), roleList, make('p', { className: 'about-note' }));
  if (!inScene) title.after(Object.assign(new Image(portrait.width, portrait.height), { src: portrait.url, alt: portrait.alt, loading: 'lazy' }));
  const [nameLine, noteLine] = [block.querySelector('.about-name'), block.querySelector('.about-note')];
  if (inScene) { words(nameLine, name); words(noteLine, note); } else { nameLine.textContent = name; noteLine.textContent = note; }
  $('.about-founders').append(block);
  return block;
});
if (inScene) { splitLetters(heading, about.title); words(mission, about.mission); } else { heading.textContent = about.title; mission.textContent = about.mission; }

// --- scroll ---
// Everything is measured from the page, so the lengths live in works.css only.
const scroll = () => {
  const screen = track.offsetHeight / 5; // the hero's last screen of scrolling is the tear
  const length = hold.offsetHeight - section.offsetHeight - screen;
  const past = scrollY - track.offsetHeight;
  // screens: how far it has gone since the hero began to tear, for the falling photos.
  return { tear: clamp(past / screen + 1, 0, 1), progress: clamp(past / length, 0, 1), length, screens: clamp(past / screen + 1, 0, 6) };
};

async function start() {
  await document.fonts.load('100px Gloock');
  const { colors } = config, paper = config.slots.figure.lineColor;
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  const sun = new THREE.DirectionalLight('#ffffff', Math.PI);
  sun.position.set(-11, 17, 30);
  const posters = createPosters(renderer);
  posters.setFacing(sun.position.clone().normalize().z);
  // Fewer slivers than in the hero and none of them black: those would run into the text.
  const particles = buildParticles({ ...config.particles, black: 0, count: Math.round((isTouch ? config.particles.countTouch : config.particles.count) * 0.45) });
  particles.mesh.renderOrder = -1;
  scene.add(sun, particles.mesh);

  const quality = createQuality(renderer.getContext(), () => pipeline.resize());
  const pipeline = createPipeline(renderer, {
    background: colors.accent, paper, supersample: (w, h) => quality.supersample(w, h, config.ink.supersample),
  });
  const extra = (name) => allowed && EXTRAS[name] && quality.scale >= 0.9;
  section.classList.toggle('has-extras', allowed && EXTRAS.stamp);

  // --- pieces ---
  const AREA = 19.5; // of a sheet, in its own units: the same for all, so all bend alike
  const sheet = ({ width, height }) => ({ width: Math.sqrt((AREA * width) / height), height: Math.sqrt((AREA * height) / width) });
  const photos = about.photos.map((image, i) => {
    const size = sheet(image), poster = posters.create({ image, title: image.alt }, i + 40, { ...size, field: colors.accent });
    poster.load();
    scene.add(poster.mesh);
    return { image, size, poster, home: new THREE.Vector3(), scale: 1, colour: 0, wave: 0, swing: 0, speed: 0, radius: 1, brought: 0, seen: 1, pose: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
  });
  const founders = about.founders.map((founder, i) => {
    const size = sheet(founder.portrait);
    const poster = posters.create({ image: founder.portrait, title: founder.name }, i + 70, { ...size, cutout: founder.portrait.cutout });
    poster.load();
    scene.add(poster.mesh);
    return { founder, size, poster, letters: [], group: new THREE.Group(), home: new THREE.Vector3(), scale: 1, since: null, colour: 0, wave: 0, shake: 0, stamped: 0, pose: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
  });
  if (founders.length) scene.add(...founders.map(({ group }) => group));

  // --- layout ---
  const view = { aspect: 1, height: 1, step: 1, parts: partsFor(2, about.founders.length) };
  const tall = (z) => 2 * (CAMERA_Z - z) * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  // Both texts together: the box the photos keep clear of.
  let clear = { x: 0, y: 0, width: 0, height: 0 };
  const place = (u, v, z) => new THREE.Vector3((u - view.aspect / 2) * tall(z), (0.5 - v) * tall(z), z);
  const partOf = (i) => (view.parts.length > 2 ? i + 1 : 1);
  const resize = () => {
    if (!canvas.clientWidth) return;
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setSize(width, height, false);
    camera.aspect = view.aspect = width / height;
    camera.updateProjectionMatrix();
    pipeline.resize();
    Object.assign(view, { height, parts: partsFor(view.aspect, about.founders.length), step: tall(0) * view.aspect * 1.12 });
    const box = (e) => ({ x: e.offsetLeft / height, y: e.offsetTop / height, width: e.offsetWidth / height, height: e.offsetHeight / height });
    const words = box(mission), title = box(heading);
    clear = { x: words.x, y: Math.min(words.y, title.y), width: words.width, height: words.y + words.height - Math.min(words.y, title.y) };
    columns(about.photos, view.aspect, clear).forEach((spot, i) => {
      const photo = photos[i], z = RANKS[spot.rank].z + hash(i, 4) * 0.5;
      Object.assign(photo, { spot, rank: spot.rank, z, scale: (spot.height * tall(z)) / photo.size.height, radius: (Math.hypot(spot.width, spot.height) * tall(z)) / 2 });
    });
    founders.forEach((entry, i) => {
      const { portrait, letters, size, tooLong, tail } = founderStage(entry.founder, i, view.aspect, measure);
      if (tooLong) console.warn(`About us: "${entry.founder.display ?? entry.founder.name}" is too long to stay readable. Set a shorter \`display\` in content/about.js.`);
      entry.home.copy(place(portrait.x + portrait.width / 2, portrait.y + portrait.height / 2, 0));
      entry.scale = (portrait.height * tall(0)) / entry.size.height;
      entry.letters.forEach((letter) => letter.dispose());
      entry.group.clear();
      entry.letters = buildLetters(letters, size, { ink: colors.ink, paper, cameraZ: CAMERA_Z }, place, tall);
      entry.letters.forEach(({ pivots }) => entry.group.add(...pivots));
      blocks[i].style.marginTop = `${view.aspect < 1 ? 0 : tail * height}px`;
    });
  };
  addEventListener('resize', resize);
  resize();

  // --- pointer and keyboard ---
  const pointer = new THREE.Vector2(9, 9), ray = new THREE.Raycaster();
  let pointing = false, focused = -1, touched = null;
  const point = (event) => {
    const box = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    pointing = true;
  };
  section.addEventListener('pointermove', point);
  section.addEventListener('pointerdown', point);
  section.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') pointing = false; });
  photoItems.forEach((item, i) => {
    item.addEventListener('focus', () => {
      focused = i;
      const { tear, progress: now } = scroll();
      if (tear < 1 || position(now, view.parts) > 0.05) scrollTo({ top: track.offsetHeight + 1 });
    });
    item.addEventListener('blur', () => { focused = -1; });
  });
  const back = new THREE.Quaternion(), from = new THREE.Vector3(), way = new THREE.Vector3();
  // Where the pointer meets a sheet, in the sheet's own units, or null.
  const meets = ({ pose, size, seen = 1 }) => {
    if (seen < 0.3) return null;
    back.copy(pose.quaternion).invert();
    from.copy(ray.ray.origin).sub(pose.position).applyQuaternion(back);
    way.copy(ray.ray.direction).applyQuaternion(back);
    const t = -from.z / way.z, x = (from.x + way.x * t) / pose.scale, y = (from.y + way.y * t) / pose.scale;
    return t > 0 && Math.abs(x) < size.width / 2 && Math.abs(y) < size.height / 2 ? { x, y, t } : null;
  };
  const findTouched = () => {
    if (!pointing) return null;
    camera.updateMatrixWorld();
    ray.setFromCamera(pointer, camera);
    return [...photos, ...founders].map((entry) => ({ entry, hit: entry.pose.scale && meets(entry) })).filter(({ hit }) => hit)
      .sort((a, b) => a.hit.t - b.hit.t)[0] ?? null;
  };

  // --- every frame ---
  const now0 = scroll();
  let { tear, progress, screens } = now0, last = performance.now(), time = 0, count = 0, before = 0, dropped = screens, drawn = false;
  const euler = new THREE.Euler();
  const frame = (now) => {
    const elapsed = now - last, dt = Math.min(elapsed / 1000, 0.1);
    last = now;
    if (!track.offsetHeight) return; // the designs page has taken this page's place
    const target = scroll();
    tear = damp(tear, target.tear, config.camera.damping, dt);
    progress = damp(progress, target.progress, config.camera.damping, dt);
    screens = damp(screens, target.screens, config.camera.damping, dt);
    // Still hidden under the hero, or already painted over.
    const hidden = tear < 0.02 || worksStage.classList.contains('is-painted');
    if (hidden && drawn) return;
    drawn = true;
    time += dt;
    // Two scenes are on screen during the tears: this one then runs at half the rate.
    const sharing = tear < 0.995 || (target.progress === 1 && scrollY > track.offsetHeight + target.length + 2);
    if (sharing && count++ % 2) return;
    if (!sharing) quality.frame(elapsed);
    draw(sharing ? dt * 2 : dt);
  };

  function draw(dt) {
    const at = position(progress, view.parts);
    const x = at * view.step, moved = dt ? (x - before) / dt : 0;
    before = x;
    const rush = dt ? (screens - dropped) / dt : 0; // screens per second
    dropped = screens;
    camera.position.set(x, 0, CAMERA_Z);
    particles.update({ time });

    // Text moves with the plane z = 0.
    const pixels = view.height / tall(0);
    mission.style.translate = `${-x * pixels}px 0`;
    mission.classList.toggle('is-shown', mission.classList.contains('is-shown') ? tear > 0.3 && at < 0.95 : tear > 0.7 && at < 0.5);
    heading.classList.toggle('is-shown', tear > (heading.classList.contains('is-shown') ? 0.3 : 0.6));

    touched = findTouched();
    if (touched) {
      const { touch } = touched.entry.poster, k = 1 - Math.exp(-7 * dt);
      touch.x += (touched.hit.x - touch.x) * k;
      touch.y += (touched.hit.y - touch.y) * k;
    }
    const heldPhoto = focused >= 0 ? photos[focused] : photos.includes(touched?.entry) ? touched.entry : null;

    photos.forEach((photo, i) => {
      const { pose, home, rank, spot, z } = photo;
      const held = photo === heldPhoto, near = rank === 'lead' ? 0 : rank === 'support' ? 1 : 2;
      photo.colour = damp(photo.colour, +held, held ? 3.2 : 2, dt);
      let stir = held ? 0.7 : 0;
      if (!held && heldPhoto && extra('draught')) stir = 0.2 * clamp(1.6 - home.distanceTo(heldPhoto.home) / (heldPhoto.radius + photo.radius + 0.5), 0, 1);
      photo.wave = damp(photo.wave, stir, held ? 4 : 2, dt);

      // The keyboard can choose a photo that is out of sight: it is brought to the middle.
      photo.brought = damp(photo.brought, +(focused === i), 4, dt);
      const y = THREE.MathUtils.lerp(fallen(spot, screens), Math.max(0.5 - spot.height / 2, 0), photo.brought);
      const loose = tumble(y + spot.height / 2) * (1 - photo.brought);
      const { above, below } = spot.beside ? { above: 1, below: 1 } : passing(spot, y, clear);
      photo.seen = Math.max(photo.brought, Math.min(above, below));
      home.copy(place(spot.x + spot.width / 2, y + spot.height / 2, z));
      // Leaving sideways, when there are founders: the wind takes the small ones first.
      const gone = smoothstep(at, 0.1 - near * 0.045, 0.85 - near * 0.12);
      photo.poster.mesh.visible = at < 0.98 && photo.seen > 0.01 && y < 1.15 && y + spot.height > -0.15;
      pose.position.copy(home);
      pose.position.x += Math.sin(time * 0.45 + i * 2.3) * 0.07 + loose * (hash(i, 9) - 0.5) * 0.5 - gone * (3 + near * 4 + hash(i, 6) * 3);
      pose.position.y += Math.sin(time * 0.5 + i * 1.9) * 0.09 + gone * (hash(i, 7) - 0.3) * 3;
      pose.position.z += 0.35 * photo.colour;

      // A pendulum pushed by the change of speed; small photos are lighter and settle sooner.
      const stiff = 38 + near * 34, push = extra('weight') ? clamp(moved, -30, 30) * 0.07 + clamp(rush, -2, 2) * (hash(i, 10) < 0.5 ? -1.1 : 1.1) : 0;
      photo.speed += ((push - photo.swing) * stiff - photo.speed * (4.4 + near * 1.6)) * Math.min(dt, 0.033);
      photo.swing += photo.speed * Math.min(dt, 0.033);
      // It comes in turned one way and goes out turned the other, like a sheet rocking in the air.
      const half = Math.sign(y + spot.height / 2 - 0.5) * loose;
      const tilt = (hash(i, 1) - 0.5) * 0.09 + Math.sin(time * 0.4 + i) * 0.02 + photo.swing * 0.06 + half * (hash(i, 14) - 0.5) * 1.5;
      pose.quaternion.setFromEuler(euler.set(
        (hash(i, 2) - 0.5) * 0.12 + half * (0.5 + hash(i, 15) * 0.4),
        (hash(i, 3) - 0.5) * 0.16 + half * (hash(i, 16) - 0.5) * 1.6 + gone * 0.9,
        tilt + gone * (hash(i, 8) - 0.5) * 1.4,
      ));
      pose.scale = photo.scale;
      Object.assign(pose, {
        bend: 0.12 + loose * (hash(i, 17) < 0.5 ? -0.8 : 0.8) + gone * 1.3, flutter: 0.25 + loose * 0.7 + gone * 1.5, colour: photo.colour, tone: 1,
        wave: photo.wave < 0.002 ? 0 : photo.wave, pale: near === 2 ? 0.34 * (1 - photo.colour) : 0,
        printed: Math.max(above, photo.brought), unveil: Math.max(below, photo.brought), time,
      });
      photo.poster.show(pose);
    });

    founders.forEach((entry, i) => {
      const { pose, home, letters, group, poster } = entry, part = partOf(i), away = at - part;
      const near = Math.abs(away) < 0.98;
      group.visible = poster.mesh.visible = near;
      blocks[i].classList.toggle('is-near', near);
      blocks[i].style.translate = `${-away * view.step * pixels}px 0`;
      // It starts to appear on the way in, and is reset once it has left.
      if (away > -0.45 && entry.since === null) entry.since = time;
      if (away < -0.9) { entry.since = null; entry.stamped = 0; }
      const t = entry.since === null ? 0 : time - entry.since;
      blocks[i].classList.toggle('is-shown', entry.since !== null);
      if (!near) return;

      if (extra('stamp') && entry.stamped < entry.founder.roles.length && t > 1.26 + entry.stamped * 0.32) { entry.stamped++; entry.shake = 1; }
      entry.shake = damp(entry.shake, 0, 5, dt);
      const held = touched?.entry === entry;
      entry.colour = damp(entry.colour, +held, held ? 3.2 : 2, dt);
      entry.wave = damp(entry.wave, held ? 0.35 : 0, held ? 4 : 2, dt);
      pose.position.copy(home);
      pose.position.x += part * view.step;
      pose.quaternion.setFromEuler(euler.set(0, 0, Math.sin(time * 34) * entry.shake * 0.008));
      pose.scale = entry.scale;
      Object.assign(pose, { bend: 0, colour: entry.colour, tone: smoothstep(t, 0.75, 1.9), printed: clamp(t / 1.1, 0, 1), wave: Math.max(entry.wave, entry.shake * 0.3), time });
      poster.show(pose);

      // The two names travel at different speeds and meet their portraits as the glide ends.
      group.position.x = part * view.step - away * view.step * (i % 2 ? -0.32 : 0.22);
      const px = ((pointer.x + 1) / 2) * view.aspect, py = (1 - pointer.y) / 2;
      letters.forEach((letter, k) => {
        const s = clamp((t - 0.1 - k * 0.07) / 0.85, 0, 1);
        const dx = letter.centre.x - px, d = Math.hypot(dx, letter.centre.y - py);
        const tip = pointing && extra('looseType') && Math.abs(away) < 0.02 ? -Math.sign(dx) * 0.13 * smoothstep(0.17 - d, 0, 0.17) : 0;
        letter.tilt = damp(letter.tilt, tip, tip ? 9 : 5, dt);
        letter.set(1 - (1 - s) ** 4, letter.tilt);
      });
    });
    pipeline.render(scene, camera);
  }

  // Send everything to the graphics card before it is needed.
  draw(0);
  new IntersectionObserver(([entry]) => {
    last = performance.now();
    renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
  }).observe(hold);
}

const worksStage = document.querySelector('.works-stage');
if (inScene) {
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    start();
  }, { rootMargin: '150% 0px' }).observe(hold);
}
