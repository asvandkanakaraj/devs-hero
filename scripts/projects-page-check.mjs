// Behaviour checks for the page with all projects, two at a time (more scenes at once starve the graphics card).
// Usage: node scripts/projects-page-check.mjs [url]   Needs the dev server.
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:5173/';
await mkdir('screenshots', { recursive: true });
const where = process.env.BROWSER ? { executablePath: process.env.BROWSER } : { channel: 'chrome' };
const browser = await chromium.launch({ ...where, args: ['--ignore-gpu-blocklist', '--disable-accelerated-video-decode', `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'gl'}`] });
let failed = false;
const report = (name, ok, extra = '') => { failed ||= !ok; console.log(ok ? 'ok  ' : 'FAIL', name, extra); };
const open = async (path, options = {}, before) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 720 }, ...options });
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => report('no page errors', false, e.message));
  await before?.(page);
  await page.goto(url + path, { waitUntil: 'load' });
  return page;
};
const shot = (page, name) => page.screenshot({ path: `screenshots/projects-page-${name}.png` });
const shown = (page, n) => page.waitForFunction((i) => document.querySelectorAll('.project')[i]?.classList.contains('is-shown'), n);
const y = (page) => page.evaluate(() => Math.round(scrollY));
const cardTop = (page, n) => page.evaluate((i) => Math.round(document.querySelectorAll('.project')[i].getBoundingClientRect().top), n);
const opened = (page) => page.waitForFunction(() => document.querySelector('.projects').classList.contains('is-page'));
const onLanding = (page) => page.waitForFunction(() => !document.querySelector('.projects').classList.contains('is-page') && location.pathname === '/');
const toButton = async (page) => {
  await page.evaluate(() => document.querySelector('#projects-end').scrollIntoView({ behavior: 'instant' }));
  await shown(page, 3);
  await page.waitForTimeout(1500);
};
// The section's end is on screen, and Media has not begun to cover it.
const atEnd = (page) => page.evaluate(() => Math.abs(document.querySelector('.projects').getBoundingClientRect().bottom - innerHeight) < 3 && Math.abs(document.querySelector('#media-hold').getBoundingClientRect().top) < 3);
const count = (page) => page.locator('.projects-count > span').first().textContent();

const checks = [
  async () => {
    const page = await open('?quality=full#projects');
    await toButton(page);
    const place = await y(page), before = await cardTop(page, 3);
    await page.click('.is-all');
    await opened(page);
    report('the page opens in place and the cards stay where they are', new URL(page.url()).pathname === '/gallery/projects/' && await page.title() === 'Projects' && Math.abs(await cardTop(page, 3) - before) < 2);
    report('all projects are there', await page.locator('.project:visible').count() === 12);
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, 700);
    await shown(page, 5);
    const bars = await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && e !== document.documentElement && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight).length);
    report('it scrolls with the one browser scrollbar', bars === 0 && await y(page) > 700);
    await page.waitForTimeout(700); // the wheel's own movement ends first
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForFunction(() => document.querySelector('.projects-count > span').textContent === '12' && document.querySelector('.projects header').classList.contains('is-shown'));
    await page.waitForTimeout(1500);
    await shot(page, 'top');
    await page.click('.projects-back');
    await onLanding(page);
    report('the arrow returns to the same place', Math.abs(await y(page) - place) < 3 && await page.title() !== 'Projects', `${place} -> ${await y(page)}`);
    await shown(page, 3);
    await page.goForward();
    await opened(page);
    await page.evaluate(() => scrollTo(0, 1e6));
    await shown(page, 11);
    await page.waitForTimeout(1800);
    await shot(page, 'end');
    await page.click('.is-onward');
    await onLanding(page);
    report('Continue to scroll leads to where the section ends', await atEnd(page) && await page.locator('.is-all').isVisible());
    await page.goForward();
    await opened(page);
    await page.evaluate(() => scrollTo(0, 1e6));
    await shown(page, 11);
    await page.setViewportSize({ width: 1200, height: 760 });
    await page.goBack();
    await onLanding(page);
    await shown(page, 3);
    await page.evaluate(() => { const track = document.querySelector('.works-track'); scrollTo(0, track.getBoundingClientRect().top + scrollY + (track.offsetHeight - innerHeight) * 0.8); });
    await page.waitForFunction(() => { const p = +document.querySelector('#works').dataset.progress; return p > 0.93 && p < 1.05; });
    await page.waitForTimeout(700);
    await shot(page, 'landing-after');
    report('after a resize and going back the Designs wall still works', await page.locator('.works-text .ink-button').isVisible());
    await page.click('.works-text .ink-button');
    await page.waitForSelector('.gallery.is-in:not(.is-moving)');
    report('and the designs page still opens', new URL(page.url()).pathname === '/gallery/designs/');
    return page;
  },
  async () => {
    const page = await open('gallery/projects/?quality=full');
    await shown(page, 1);
    await page.waitForFunction(() => document.querySelector('.projects-count > span').textContent === '12');
    report('opened directly, the number counts up to all of them', true);
    await page.waitForTimeout(1500);
    await shot(page, 'direct');
    for (const [n, i] of [[1.5, 4], [3, 7], [9, 11]]) {
      await page.evaluate((k) => scrollTo(0, k * innerHeight), n);
      await shown(page, i);
      await page.waitForTimeout(2200);
      await shot(page, `down-${i}`);
    }
    const fps = await page.evaluate(() => new Promise((done) => { let k = 0; const start = performance.now(); (function tick() { k++; if (performance.now() - start > 1500) done(k / 1.5); else requestAnimationFrame(tick); })(); }));
    console.log(`     ${fps.toFixed(0)} frames per second (other checks running too)`);
    await page.evaluate(() => scrollTo(0, 0));
    await page.click('.projects-back');
    await page.waitForURL((u) => u.pathname === '/');
    await page.waitForFunction(() => document.querySelector('.project')?.classList.contains('is-shown'));
    report('its arrow leads to the section on the landing page', await page.evaluate(() => Math.abs(document.querySelector('.projects').getBoundingClientRect().top) < 3));
    await page.goto(`${url}gallery/projects/`);
    await page.click('.is-onward');
    await page.waitForURL((u) => u.pathname === '/');
    await shown(page, 3);
    report('and Continue to scroll to where it ends', await atEnd(page));
    return page;
  },
  async () => {
    const page = await open('#projects');
    await toButton(page);
    const place = await y(page);
    await page.click('.is-all');
    await opened(page);
    await page.waitForTimeout(200);
    await page.goBack();
    await page.goForward();
    await page.waitForTimeout(1500);
    report('changing your mind quickly ends where the address says', await page.evaluate(() => document.querySelector('.projects').classList.contains('is-page') === location.pathname.includes('projects')));
    await page.reload();
    await shown(page, 0);
    report('a reload shows the page on its own', await page.locator('#works').count() === 0);
    await page.goBack();
    await page.waitForSelector('#works', { state: 'attached' });
    await shown(page, 3);
    report('back after a reload returns to the same place', Math.abs(await y(page) - place) < 5, `${place} -> ${await y(page)}`);
    return page;
  },
  async () => {
    const page = await open('gallery/projects/', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await shown(page, 0);
    await page.waitForTimeout(2600);
    await shot(page, 'phone');
    report('no sideways scroll on a phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    return page;
  },
  async () => {
    const page = await open('#projects', { reducedMotion: 'reduce' });
    report('reduced motion: the landing page has only the first four', await page.locator('.project').count() === 4);
    await page.locator('.is-all').click();
    await page.waitForURL('**/gallery/projects/');
    report('reduced motion: the button is an ordinary link to all of them', await page.locator('.project').count() === 12 && await count(page) === '12');
    await page.waitForTimeout(600);
    await page.evaluate(() => scrollTo(0, 0));
    const one = await shot(page, 'reduced');
    await page.waitForTimeout(400);
    report('reduced motion holds still', one.equals(await page.screenshot()));
    return page;
  },
  async () => {
    const page = await open('gallery/projects/', {}, (p) => p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : get.call(this, kind, ...rest); };
    }));
    report('without WebGL2 it is an ordinary page', await page.locator('.project-picture img').first().isVisible() && await page.locator('.project').count() === 12);
    return page;
  },
];
await Promise.all([1, 2].map(async () => {
  while (checks.length) {
    const page = await checks.shift()().catch((e) => report('check stopped', false, e.message));
    await page?.close();
  }
}));
await browser.close();
process.exit(failed ? 1 : 0);
