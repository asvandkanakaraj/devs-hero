// Projects on the landing page. It waits under the Designs wall, and "See all projects" turns the section itself into
// the page with all projects: everything else steps aside and the list grows, so what is on screen stays on screen.
import '@fontsource/gloock';
import { projects } from '../content/projects.js';
import { tornBand } from '../works/torn.js';
import { createList } from './list.js';
import { createScene } from './scene.js';

const root = document.documentElement, hold = document.querySelector('#projects-hold');
const list = createList(), { section, inScene, all, onward, back, cards } = list;
hold.append(section);
hold.classList.toggle('is-held', inScene);
hold.classList.toggle('is-flat', !inScene);
if (!inScene) hold.querySelector('.projects-torn').innerHTML = tornBand();

// --- under the Designs wall ---
let opened = false;
const tearLength = () => hold.offsetHeight - section.offsetHeight;
const torn = () => (opened ? 1 : Math.min(Math.max(-hold.getBoundingClientRect().top / tearLength(), 0), 1));
// Keyboard focus may land here while the wall still lies on top.
const onFocus = (link) => {
  if (torn() === 1) return;
  const within = link.getBoundingClientRect().bottom - section.getBoundingClientRect().top;
  scrollTo({ top: scrollY + hold.getBoundingClientRect().top + tearLength() + Math.max(1, within - innerHeight * 0.85) });
};

let scene = null;
const start = () => { scene ??= createScene(list, { torn, onFocus }); };
if (inScene) {
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    start();
  }, { rootMargin: '200% 0px' }).observe(hold);
}

// --- the page with all projects ---
const home = { title: document.title, path: location.pathname }, pagePath = new URL(projects.all.href, location.href).pathname;
let busy = false, toEnd = false;
const jump = (top) => scrollTo({ top, behavior: 'instant' });
function swap(on) {
  opened = on;
  root.classList.toggle('on-projects', on);
  hold.classList.toggle('is-held', !on);
  section.classList.toggle('is-page', on);
  document.title = on ? projects.title : home.title;
}
function open() {
  start();
  const place = scrollY, anchor = cards.slice(0, projects.featured).find(({ element }) => element.getBoundingClientRect().bottom > 0)?.element ?? section;
  const before = anchor.getBoundingClientRect().top;
  root.dataset.place = place; // for a reload, see works/index.js
  swap(true);
  jump(scrollY + anchor.getBoundingClientRect().top - before);
  scene.setPage(true);
  cards[projects.featured]?.link.focus({ preventScroll: true });
}
async function leave() {
  busy = true;
  scene.close();
  await new Promise((done) => { setTimeout(done, 380); });
  swap(false);
  dispatchEvent(new Event('resize')); // the window may have changed while the rest was away
  // Back to where the visitor was, or on to where the section ends.
  jump(toEnd ? scrollY + document.querySelector('#projects-end').getBoundingClientRect().top : +root.dataset.place);
  toEnd = false;
  delete root.dataset.place;
  scene.setPage(false);
  all.focus({ preventScroll: true });
  busy = false;
  follow();
}
// Makes the screen match the address.
function follow() {
  if (busy || !inScene) return;
  const wanted = location.pathname === pagePath;
  if (wanted && !opened) open();
  if (wanted || !opened) return;
  if (location.pathname === home.path) leave(); else location.reload();
}
all.addEventListener('click', (event) => {
  if (!inScene || event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
  event.preventDefault();
  if (busy) return;
  history.scrollRestoration = 'manual';
  history.pushState(null, '', projects.all.href);
  history.scrollRestoration = 'manual';
  follow();
});
back.addEventListener('click', (event) => {
  if (!opened) return;
  event.preventDefault();
  if (!busy) history.back();
});
onward.addEventListener('click', (event) => {
  if (!opened || event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
  event.preventDefault();
  if (busy) return;
  toEnd = true;
  history.back();
});
addEventListener('popstate', follow);
