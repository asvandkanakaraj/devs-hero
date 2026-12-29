// The Featured works section: scroll, scene, hover and text. It has its own canvas and
// never touches the hero's scene.
import * as THREE from 'three';
import '@fontsource/gloock';
import { config } from '../config.js';
import { works } from '../content/works.js';
import { designArchive } from '../content/designs.js';
import { buildSlots } from '../slots/index.js';
import { buildParticles } from '../particles.js';
import { buildTitle } from '../title.js';
import { createPipeline } from '../ink/pipeline.js';
import { createPosters } from '../posters/poster.js';
import { buildShadows } from '../posters/shadows.js';
import { CARD } from '../posters/size.js';
import { CAMERA_Z, COUNT, FOV, PAINT_START, TEAR_END, TIMING, advanceSpin, cardPose, createPose, toProgress, toShare, wall } from './layout.js';
import { tornBand } from './torn.js';
import { createWipe } from '../ink/wipe.js';

// How a touched poster moves, in world units and shares of the full wave.
const HOVER = { lift: 0.5, calm: 0.45, stirred: 1 };

const { clamp, damp, smoothstep } = THREE.MathUtils;
const section = document.querySelector('#works');
const before = document.querySelector('#hold');
const track = section.querySelector('.works-track');
const stage = section.querySelector('.works-stage');
const canvas = section.querySelector('canvas');
const text = section.querySelector('.works-text');
const list = section.querySelector('.works-list');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { designs } = works;
const archiveTitle = designArchive.title;
const field = getComputedStyle(section).getPropertyValue('--field').trim();

section.querySelector('.works-torn').innerHTML = tornBand();
section.querySelector('h2').textContent = works.title;
text.querySelector('h3').replaceChildren(...designs.headline.map((line) => Object.assign(document.createElement('span'), { textContent: `${line} ` })));
text.querySelector('p').textContent = designs.line;
Object.assign(text.querySelector('a'), { href: designs.cta.href }).querySelector('span').textContent = designs.cta.label;
const links = designs.items.map((item) => {
  const link = Object.assign(document.createElement('a'), { href: `${designs.cta.href}#${item.id}`, textContent: item.title });
  const entry = document.createElement('li');
  entry.append(link);
  list.append(entry);
  return link;
});
section.classList.toggle('is-still', still);
// The screen before stays in place while it is painted over. If it is taller than the window
// (phones), it scrolls to its end first.
const holdBefore = () => before.style.setProperty('top', `${Math.min(0, innerHeight - before.offsetHeight)}px`);
before.classList.toggle('is-held', !still);
new ResizeObserver(holdBefore).observe(before);
addEventListener('resize', holdBefore);
// Browsers occasionally skip the jump to #designs on a busy first load, and reduced motion changes the
// page's height after it. Not on back or reload: there the browser restores the visitor's own place.
const followLink = () => {
  if (location.hash !== '#designs' || performance.getEntriesByType('navigation')[0]?.type !== 'navigate') return;
  if (still || scrollY === 0) document.querySelector('#designs').scrollIntoView();
};
if (document.readyState === 'complete') followLink();
else addEventListener('load', followLink, { once: true });
// Once the designs page has been opened, this page looks after its own scroll position: the browser
// would otherwise move the designs page to it while going back. See goThere().
const landing = document.querySelector('main');
let covered = false, place = 0;
const home = document.title, homeUrl = location.pathname;
if (history.scrollRestoration === 'manual') addEventListener('load', () => scrollTo({ top: +sessionStorage.getItem('place'), behavior: 'instant' }), { once: true });
addEventListener('pagehide', () => { if (history.scrollRestoration === 'manual') sessionStorage.setItem('place', document.documentElement.dataset.place ?? (covered ? place : scrollY)); });

// Below 0 while the section is being painted in, above 1 while it is torn away.
const scrollProgress = () => {
  if (still) return 1;
  const { top, height } = track.getBoundingClientRect();
  return clamp(toProgress(-top / (height - innerHeight)), PAINT_START, TEAR_END);
};

function showWithoutWebGL() {
  section.classList.add('is-plain');
  before.classList.remove('is-held');
  links.forEach((link, i) => {
    const { url, alt, width, height } = designs.items[i].image;
    link.prepend(Object.assign(new Image(width, height), { src: url, alt, loading: 'lazy' }));
  });
}

async function start() {
  const context = canvas.getContext('webgl2', { antialias: false });
  if (!context) return showWithoutWebGL();

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  camera.position.z = CAMERA_Z;

  const sun = new THREE.DirectionalLight('#ffffff', Math.PI);
  sun.position.set(-11, 17, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 20, bottom: -20, near: 1, far: 80 });
  sun.shadow.normalBias = 0.04;
  const sunward = sun.position.clone().normalize();

  const posters = createPosters(renderer);
  // With fewer posters than places on the wall, the first ones repeat.
  const cards = Array.from({ length: COUNT }, (_, i) => posters.create(designs.items[i % designs.items.length], i));
  cards.forEach((card) => card.load());
  const group = new THREE.Group().add(...cards.map((card) => card.mesh));
  const shadows = buildShadows(field);
  const phone = Math.min(innerWidth, innerHeight) < 700;
  const particles = buildParticles({ ...config.particles, count: config.particles.count / (phone ? 2 : 1) });
  const rocks = buildSlots({ slots: { debris: { ...config.slots.debris, color: works.opening.color, shade: null, positions: works.rocks } } });
  const rockGroup = new THREE.Group().add(...rocks.groups);
  rockGroup.traverse((rock) => { rock.castShadow = false; });
  particles.mesh.renderOrder = -1;
  const title = await buildTitle(works.opening, works.opening.color);
  scene.add(sun, group, shadows.mesh, particles.mesh, rockGroup, title);

  const pipeline = createPipeline(renderer, { background: field, paper: works.opening.color, supersample: () => config.ink.supersample });
  const wipe = createWipe(renderer, works.opening.color), wipeAway = createWipe(renderer, works.opening.color, { away: true });
  const view = { aspect: 1 };
  const resize = () => {
    if (!covered && !canvas.clientWidth) return;
    if (covered) { view.aspect = document.documentElement.clientWidth / innerHeight; return; }
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = view.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    pipeline.resize();
  };
  // The page gets longer or shorter with the window, so scroll back to the same moment.
  // `shown` is the last place the visitor chose.
  let trackHeight = track.offsetHeight, shown = scrollProgress();
  // Also while this section is off screen and not drawn. Past its end the place belongs to the sections below.
  addEventListener('scroll', () => { if (!covered && track.offsetHeight === trackHeight) shown = scrollProgress(); }, { passive: true });
  const keepPlace = () => {
    if (covered || !track.offsetHeight || track.offsetHeight === trackHeight) return;
    trackHeight = track.offsetHeight;
    if (!still && shown > PAINT_START && shown < TEAR_END) scrollTo({ top: scrollY + track.getBoundingClientRect().top + toShare(shown) * (trackHeight - innerHeight), behavior: 'instant' });
  };
  addEventListener('resize', () => { resize(); keepPlace(); });
  resize();

  // Hover, keyboard focus and tap all choose one poster to lift.
  const pointer = new THREE.Vector2();
  let pointing = false, focused = -1, lifted = -1;
  let stir = 0; // how much the pointer has just moved over the posters
  const lifts = Array(COUNT).fill(0), waves = Array(COUNT).fill(0);
  const poses = Array.from({ length: COUNT }, createPose);
  const touched = new THREE.Vector2();
  const ray = new THREE.Raycaster(), corner = new THREE.Vector3(), turnBack = new THREE.Quaternion(), forward = new THREE.Vector3();
  const underPointer = () => {
    ray.setFromCamera(pointer, camera);
    // Test the resting place, not the lifted poster, so it cannot flicker at the edges.
    return poses.findIndex(({ position, quaternion, scale }) => {
      turnBack.copy(quaternion).invert();
      const from = corner.copy(ray.ray.origin).sub(position).applyQuaternion(turnBack);
      const to = forward.copy(ray.ray.direction).applyQuaternion(turnBack);
      const t = -from.z / to.z;
      touched.set(from.x + to.x * t, from.y + to.y * t).divideScalar(scale);
      return t > 0 && Math.abs(touched.x) < CARD.width / 2 && Math.abs(touched.y) < CARD.height / 2;
    });
  };
  const point = (event) => {
    const box = canvas.getBoundingClientRect();
    stir = Math.min(1, stir + Math.hypot(event.movementX, event.movementY) / 220);
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    pointing = true;
  };
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('pointerdown', point);
  canvas.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') pointing = false; });
  links.forEach((link, i) => {
    link.addEventListener('focus', () => {
      focused = i;
      const now = scrollProgress();
      if (now < TIMING.settled || now > 1) document.querySelector('#designs').scrollIntoView();
    });
    link.addEventListener('blur', () => { focused = -1; });
  });

  // `reached` = how far the visitor has scrolled, `progress` = the same without going past the settled wall.
  let reached = scrollProgress(), progress = Math.min(reached, 1), last = performance.now(), time = 0, spin = 0, drawn = false;
  // Text and rocks step aside before the designs page takes over.
  const leaving = { to: 0, now: 0 };
  let prepareDesigns = null;
  const frame = (now) => {
    if (covered || !track.offsetHeight) return; // another page has taken this page's place
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    reached = still ? 1 : damp(reached, shown = scrollProgress(), config.camera.damping, dt);
    // Jumped far down: do not play the tear over whatever is there.
    if (!still && track.getBoundingClientRect().bottom < innerHeight * 0.5) reached = TEAR_END;
    progress = Math.min(reached, 1);
    const tear = Math.max(reached - 1, 0) / (TEAR_END - 1);
    // Nothing painted yet, or all of it torn away: leave the other scenes the graphics power.
    const waiting = (reached < PAINT_START + 0.001 || tear > 0.996) && drawn;
    canvas.style.visibility = waiting ? 'hidden' : '';
    stage.classList.toggle('is-painted', progress > -0.01);
    stage.classList.toggle('is-torn', tear > 0.3);
    section.dataset.progress = reached.toFixed(3);
    if (waiting) { text.classList.remove('is-shown'); return; }
    drawn = true;
    if (!still) {
      time += dt;
      spin = advanceSpin(spin, progress, dt);
      rocks.update({ time });
      particles.update({ time });
    }
    poses.forEach((pose, i) => cardPose(i, poses.length, { progress, time, spin }, view, pose));

    const settled = progress > TIMING.settled - 0.005 && tear < 0.3;
    stir = damp(stir, 0, 1.3, dt);
    touched.set(0, 0);
    lifted = !settled ? -1 : focused >= 0 ? focused : pointing ? underPointer() : -1;
    canvas.style.cursor = lifted >= 0 && focused < 0 ? 'pointer' : '';
    poses.forEach((pose, i) => {
      const held = i === lifted;
      lifts[i] = still ? +held : damp(lifts[i], +held, 4.5, dt);
      // The wave dies down slower than the poster sinks back.
      if (!still) waves[i] = damp(waves[i], held ? THREE.MathUtils.lerp(HOVER.calm, HOVER.stirred, stir) : 0, held ? 4 : 2.2, dt);
      if (held) cards[i].touch.lerp(touched, 1 - Math.exp(-7 * dt));
      pose.position.addScaledVector(forward.set(0, 0, 1).applyQuaternion(pose.quaternion), lifts[i] * HOVER.lift);
      pose.wave = waves[i] < 0.002 ? 0 : waves[i];
      pose.time = time;
      cards[i].show(pose);
    });

    // Slivers pass in front of the flying posters, but behind the finished wall.
    particles.mesh.material.depthWrite = progress < 0.62;
    title.visible = progress < 0.4;
    title.scale.setScalar(Math.min(1, view.aspect / 1.3));
    title.position.y = works.opening.position[1] + smoothstep(progress, 0.08, 0.38) * 20;
    leaving.now = damp(leaving.now, leaving.to, 9, dt);
    rockGroup.position.y = progress * 22 + leaving.now * 12;
    if (progress > 0.75 && !still) prepareDesigns?.();
    posters.setFacing(Math.max(forward.set(0, 0, 1).applyQuaternion(wall(view).quaternion).dot(sunward), 0.1));
    shadows.place(wall(view), sunward, smoothstep(progress, 0.62, TIMING.settled));
    text.style.setProperty('--show', (smoothstep(progress, 0.76, 0.9) * (1 - leaving.now) * (1 - smoothstep(tear, 0, 0.2))).toFixed(3));
    text.classList.toggle('is-shown', progress > 0.8 && tear < 0.2);
    pipeline.render(scene, camera);
    if (!still) wipe.render(1 - progress / PAINT_START, time);
    if (tear > 0) wipeAway.render(tear, time);
  };
  canvas.addEventListener('click', () => { if (lifted >= 0 && lifts[lifted] > 0.5) follow(links[lifted % links.length].href); });

  // --- the designs page ---
  // It opens on top of this one and takes over the posters where they are, so there is no cut.
  const designsUrl = new URL(designs.cta.href, location.href).pathname;
  let gallery = null, away = false, busy = false, preparing = null;
  const prepare = () => preparing ??= import('../gallery/index.js').then(({ createGallery }) => {
    gallery = createGallery({ onBack: () => history.back() });
    gallery.element.classList.add('is-waiting');
    gallery.element.inert = true;
    document.body.append(gallery.element);
    return gallery.warm();
  });
  prepareDesigns = prepare;
  const wait = (seconds) => new Promise((done) => { setTimeout(done, seconds * 1000); });
  const goThere = async (id) => {
    busy = away = true;
    section.classList.add('is-leaving');
    leaving.to = 1;
    await Promise.all([prepare(), wait(0.4)]);
    if (gallery.works) {
      const from = cards.map(({ mesh }, i) => ({ position: mesh.position.clone(), quaternion: mesh.quaternion.clone(), scale: mesh.scale.x, wave: waves[i] }));
      // The two pages swap places in the document, so the one scrollbar always belongs to what is shown.
      place = scrollY;
      covered = true;
      landing.style.display = 'none';
      gallery.element.classList.remove('is-waiting');
      gallery.element.inert = false;
      scrollTo({ top: 0, behavior: 'instant' });
      const entered = gallery.enter({ from, startTime: time, id });
      document.title = archiveTitle;
      await entered;
    } else location.reload();
    busy = false;
    if (location.pathname !== designsUrl) comeBack();
  };
  const comeBack = async () => {
    busy = true;
    // The wall as it will be shown here again.
    const poses = Array.from({ length: COUNT }, (_, i) => cardPose(i, COUNT, { progress: Math.max(progress, TIMING.settled), time, spin }, view, createPose()));
    await gallery.leave(poses);
    time = gallery.time;
    waves.fill(0);
    lifts.fill(0);
    pointing = false;
    away = false;
    gallery.element.classList.add('is-waiting');
    gallery.element.inert = true;
    landing.style.display = '';
    scrollTo({ top: place, behavior: 'instant' });
    covered = false;
    resize();
    keepPlace();
    last = performance.now();
    frame(last);
    document.title = home;
    leaving.to = 0;
    section.classList.remove('is-leaving');
    text.querySelector('a').focus({ preventScroll: true });
    busy = false;
    if (location.pathname === designsUrl) goThere();
  };
  const follow = (href) => {
    if (still) { location.href = href; return; }
    if (busy || away) return;
    const { hash } = new URL(href, location.href);
    history.scrollRestoration = 'manual';
    history.pushState(null, '', href);
    history.scrollRestoration = 'manual';
    goThere(hash.slice(1));
  };
  addEventListener('popstate', () => {
    if (busy) return; // checked again when the movement ends
    if (location.pathname === designsUrl && !away) goThere(location.hash.slice(1));
    if (location.pathname === homeUrl && away) comeBack();
  });
  section.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link || still || event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
    event.preventDefault();
    follow(link.href);
  });

  // Only draw while the section is on screen.
  new IntersectionObserver(([entry]) => {
    last = performance.now();
    if (entry.isIntersecting && Math.abs(reached - scrollProgress()) > 0.5) reached = scrollProgress();
    renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
  }).observe(track);
}

// Build it shortly before it is needed, so the hero loads first.
new IntersectionObserver((entries, observer) => {
  if (!entries.some((entry) => entry.isIntersecting)) return;
  observer.disconnect();
  start();
}, { rootMargin: '150% 0px' }).observe(section);
