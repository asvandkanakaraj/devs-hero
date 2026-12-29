// The Media section: the film fills the screen and the words lie over it, the paragraph on a scrap of torn paper.
// Projects stays in place while this is painted over it. All words, links and the film: content/media.js.
import '@fontsource/gloock';
import { MathUtils } from 'three';
import { config } from '../config.js';
import { media } from '../content/media.js';
import { letters, words } from '../gallery/reveal.js';
import { isTouch } from '../quality.js';
import { tornBand } from '../works/torn.js';
import { createFilm } from './film.js';
import { painted, scrap } from './layout.js';

const { damp, smoothstep } = MathUtils;
const section = document.querySelector('#media-hold'), stage = section.querySelector('.media-stage'), canvas = section.querySelector('canvas');
const video = section.querySelector('video'), paper = section.querySelector('.media-paper'), quote = section.querySelector('.media-quote'), toggle = section.querySelector('.media-pause');
const before = document.querySelector('#projects-hold'), projects = before.querySelector('.projects');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const context = still ? null : canvas.getContext('webgl2', { antialias: false });
const inScene = Boolean(context);
section.classList.add(inScene ? 'has-scene' : 'is-flat');
if (!inScene) section.querySelector('.media-torn').innerHTML = tornBand();

// --- words ---
const icons = {
  instagram: 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077',
  youtube: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
};
const title = section.querySelector('h2');
if (inScene) { letters(title, media.title); words(quote, media.quote); } else { title.textContent = media.title; quote.textContent = media.quote; }
paper.querySelector('p').textContent = media.text;
paper.querySelector('div').replaceChildren(...media.links.map(({ icon, label, about, href }) => {
  const link = Object.assign(document.createElement('a'), { className: 'ink-button', href, target: '_blank', rel: 'noopener', ariaLabel: `${about} (opens in a new tab)` });
  link.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${icons[icon]}" /></svg><span></span>`;
  link.querySelector('span').textContent = label;
  return link;
}));

// The scrap is torn to the size of its text, with a strip of ink showing behind it. The quote fills the width.
const sheet = paper.querySelector('.media-scrap');
const fit = () => {
  const width = paper.offsetWidth, height = paper.offsetHeight;
  if (!width) return;
  sheet.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const [ink, bare] = sheet.children;
  ink.setAttribute('d', scrap(width + 6, height + 8, 21, 22));
  bare.setAttribute('d', scrap(width - 14, height - 14, 5, 12));
  section.style.setProperty('--paper-height', `${height}px`);
  quote.style.fontSize = quote.style.whiteSpace = '';
  if (innerWidth <= innerHeight) return;
  const size = parseFloat(getComputedStyle(quote).fontSize), room = quote.clientWidth;
  quote.style.whiteSpace = 'nowrap';
  const range = document.createRange();
  range.selectNodeContents(quote.querySelector('.reveal') ?? quote);
  const long = range.getBoundingClientRect().width;
  // Never so tall that it fills a low, wide window.
  quote.style.fontSize = `${Math.min((size * room) / long, innerHeight * 0.15)}px`;
  section.style.setProperty('--quote-height', `${quote.offsetHeight}px`);
};
new ResizeObserver(fit).observe(paper);
addEventListener('resize', fit);
document.fonts.ready.then(fit);

// --- the film ---
video.poster = media.film.still;
let wanted = !still, near = false; // what the visitor chose; whether it is on screen
const load = () => { if (!video.getAttribute('src')) video.src = isTouch || innerWidth < 900 ? media.film.small : media.film.large; };
const play = () => {
  if (wanted && near && !document.hidden) { load(); video.play().catch(() => {}); } else video.pause();
  toggle.ariaLabel = wanted ? media.pause : media.play;
  toggle.classList.toggle('is-paused', !wanted);
};
toggle.addEventListener('click', () => { wanted = !wanted; play(); });
document.addEventListener('visibilitychange', play);
play();

if (!inScene) {
  new IntersectionObserver(([entry]) => { near = entry.isIntersecting; play(); }).observe(stage);
} else {
  // --- in the scene ---
  // The end of Projects stays on screen underneath.
  const holdBefore = () => before.style.setProperty('top', `${Math.min(0, innerHeight - before.offsetHeight)}px`);
  before.classList.add('is-under');
  new ResizeObserver(holdBefore).observe(before);
  addEventListener('resize', holdBefore);
  holdBefore();
  const progress = () => painted(-section.getBoundingClientRect().top / Math.max(section.offsetHeight - innerHeight, 1));

  const film = createFilm(canvas, context, video);
  let amount = progress(), colour = amount === 1 ? 1 : 0, shade = colour, time = 0, last = performance.now(), frameShown = -1;
  const frame = (now) => {
    if (!section.offsetHeight) return; // another page has taken this page's place
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    // Browsers round scroll positions, so the end may be missed by a hair.
    const target = progress() > 0.997 ? 1 : progress();
    amount = damp(amount, target, config.camera.damping, dt);
    if (Math.abs(amount - target) < 0.001) amount = target;
    const on = amount > 0.004;
    if (near !== on) { near = on; play(); }
    canvas.style.visibility = on ? '' : 'hidden';
    projects.classList.toggle('is-covered', amount === 1);
    section.dataset.painted = amount.toFixed(3);
    stage.classList.toggle('is-painted', amount > 0.6);
    stage.classList.toggle('is-shown', amount > (stage.classList.contains('is-shown') ? 0.8 : 0.93));
    if (!on) { colour = shade = 0; return; }
    time += dt;
    colour = damp(colour, amount > 0.86 ? 1 : 0, amount > 0.86 ? 1.5 : 4, dt);
    if (colour > 0.995) colour = 1;
    shade = damp(shade, amount > 0.86 ? 1 : 0, 2.5, dt);
    // Nothing but the film moves any more: draw only when it has a new picture.
    if (amount === 1 && colour === 1 && shade > 0.995 && video.currentTime === frameShown) return;
    frameShown = video.currentTime;
    film.render({ amount, colour, shade, zoom: 1 + 0.16 * (1 - smoothstep(amount, 0, 1)) + 0.05 * (1 - colour), time });
  };
  // The canvas is emptied when its size changes.
  new ResizeObserver(() => { film.resize(); frameShown = -1; }).observe(canvas);
  film.resize();
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) load();
  }, { rootMargin: '150% 0px' }).observe(section);
  // The page gets longer or shorter with the window, so scroll back to the same moment.
  const share = () => -section.getBoundingClientRect().top / (section.offsetHeight - innerHeight);
  let height = section.offsetHeight, place = share();
  addEventListener('scroll', () => { if (section.offsetHeight === height) place = share(); }, { passive: true });
  addEventListener('resize', () => {
    if (!section.offsetHeight || section.offsetHeight === height) return;
    height = section.offsetHeight;
    if (place > 0) { holdBefore(); goTo(place); }
  });

  let running = 0;
  const loop = (now) => { running = requestAnimationFrame(loop); frame(now); };
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(running);
    last = performance.now();
    if (entry.isIntersecting) { running = requestAnimationFrame(loop); return; }
    if (!section.offsetHeight || section.getBoundingClientRect().top > 0) amount = 0;
    near = false;
    projects.classList.remove('is-covered');
    play();
  }).observe(section);

  // The keyboard may get here before the section is painted, or back to Projects while it lies underneath.
  const goTo = (share) => scrollTo({ top: scrollY + section.getBoundingClientRect().top + share * (section.offsetHeight - innerHeight), behavior: 'instant' });
  stage.addEventListener('focusin', () => { if (progress() < 0.997) goTo(0.8); });
  projects.addEventListener('focusin', () => { if (section.offsetHeight && progress() > 0.01) goTo(0); });
}
