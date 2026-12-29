// The list of projects as an ordinary page: heading, cards, buttons. Used by the landing page's section and by the page
// with all projects. scene.js draws the pictures over it. Text and pictures: content/projects.js.
import { projects } from '../content/projects.js';
import { letters, words } from '../gallery/reveal.js';
import { scrambled } from './motion.js';

export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const make = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
const svg = (box, path, className = '') => `<svg class="${className}" viewBox="${box}" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path pathLength="1" d="${path}" /></svg>`;
const arrow = svg('0 0 30 16', 'M0 8h27M20 1l7 7-7 7');

function button(label, href, about = '') {
  const link = make('a', { className: 'ink-button' }, make('span', { textContent: label }));
  link.insertAdjacentHTML('beforeend', arrow);
  if (about) link.ariaLabel = `${label}: ${about}`;
  if (href) link.href = href;
  else { link.tabIndex = 0; link.role = 'link'; link.ariaDisabled = 'true'; } // its page does not exist yet
  return link;
}

// page: false = the section on the landing page, with the first few projects; true = the page with all of them.
export function createList({ page = false } = {}) {
  const { items, labelColours, featured } = projects;
  const canvas = make('canvas', { className: 'projects-scene', ariaHidden: 'true' });
  const context = still ? null : canvas.getContext('webgl2', { antialias: false });
  const inScene = Boolean(context);

  const back = make('a', { className: 'projects-back', href: projects.back.href, ariaLabel: projects.back.label });
  back.innerHTML = '<svg viewBox="0 0 44 20" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M43 10H3M12 1L3 10l9 9" /></svg>';
  const title = make(page ? 'h1' : 'h2', { className: 'projects-title', id: 'projects-title' }), line = make('p', { className: 'projects-line' });
  const number = make('span', { textContent: String(items.length).padStart(2, '0'), ariaHidden: 'true' });
  const count = make('div', { className: 'projects-count' }, number, make('span', { className: 'sr-only', textContent: `${items.length} ${projects.count}` }));
  count.insertAdjacentHTML('beforeend', svg('0 0 30 30', 'M2 2L27 27M27 6V27H6'));
  const header = make('header', {}, title, line, count);
  const grid = make('ul', { className: 'projects-grid' }), all = button(projects.all.label, projects.all.href), onward = button(projects.onward.label, projects.onward.href);
  all.classList.add('is-all');
  onward.classList.add('is-onward');
  const section = make('section', { className: 'projects' }, canvas, back, header, grid, make('div', { className: 'projects-all' }, all, onward));
  section.setAttribute('aria-labelledby', 'projects-title');
  section.classList.toggle('has-scene', inScene);
  section.classList.toggle('is-page', page);
  if (inScene) { letters(title, projects.title); words(line, projects.line); } else { title.textContent = projects.title; line.textContent = projects.line; }

  let labelled = 0;
  // Without the scene the landing page never turns into the page, so it only needs its own cards.
  const cards = items.slice(0, page || inScene ? items.length : featured).map((item, i) => {
    const { url, alt, width, height } = item.image;
    // In the scene this image is invisible: it keeps the place and carries the description.
    const picture = make('div', { className: 'project-picture' }, make('img', { src: url, alt, width, height, loading: 'lazy' }));
    const name = make('span'), stack = item.stack.map((tech) => {
      const label = make('li', {}, make('span', { textContent: tech }));
      label.role = 'listitem';
      [label.style.background, label.style.color] = labelColours[labelled++ % labelColours.length];
      return label;
    });
    if (inScene) letters(name, item.name); else name.textContent = item.name;
    const heading = make(page ? 'h2' : 'h3', { className: 'project-name' }, name);
    heading.insertAdjacentHTML('afterbegin', arrow);
    const link = button(projects.caseStudy, item.href, item.name);
    const element = make('li', { className: 'project' }, picture, heading, make('p', { textContent: item.description }),
      make('div', { className: 'project-foot' }, make('ul', { className: 'project-stack' }, ...stack), link));
    element.classList.toggle('is-extra', i >= featured);
    if (item.href) {
      const cover = make('a', { className: 'project-cover', href: item.href, tabIndex: -1 });
      cover.ariaHidden = 'true';
      element.append(cover);
    }
    grid.append(element);
    return { item, i, element, picture, link, labels: stack.map((label) => label.firstChild) };
  });
  return { section, canvas, context, inScene, header, number, back, all, onward, cards };
}

// The labels show random letters for a moment before they can be read.
export function scramble(labels) {
  labels.forEach((label, i) => {
    const text = label.textContent, box = label.parentNode, start = performance.now() + i * 90;
    if (box.dataset.busy) return;
    box.dataset.busy = '1';
    box.ariaLabel = text;
    box.style.width = `${box.getBoundingClientRect().width}px`; // random letters must not push the others about
    const step = (now) => {
      const k = Math.min(Math.max((now - start) / (260 + text.length * 34), 0), 1);
      label.textContent = k === 1 ? text : scrambled(text, k);
      if (k < 1) return void setTimeout(() => requestAnimationFrame(step), 40);
      box.style.width = '';
      box.removeAttribute('aria-label');
      delete box.dataset.busy;
    };
    step(performance.now());
  });
}

// The number of projects counts up from nothing.
export function countUp(element) {
  const { length } = projects.items, start = performance.now(), run = (element.run = {});
  const step = (now) => {
    if (element.run !== run) return;
    const k = Math.min(Math.max((now - start - 500) / 900, 0), 1);
    element.textContent = String(Math.round(length * (1 - (1 - k) ** 3))).padStart(2, '0');
    if (k < 1) requestAnimationFrame(step);
  };
  step(start);
}
