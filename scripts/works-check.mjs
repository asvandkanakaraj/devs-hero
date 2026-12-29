// Behaviour checks for the Featured works section, two at a time (more scenes at once starve the graphics card). Usage: node scripts/works-check.mjs [url]
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { toShare } from '../src/works/layout.js';

const url = process.argv[2] ?? 'http://localhost:5173/';
await mkdir('screenshots', { recursive: true });
const where = process.env.BROWSER ? { executablePath: process.env.BROWSER } : { channel: 'chrome' };
const browser = await chromium.launch({ ...where, args: ['--ignore-gpu-blocklist', '--disable-accelerated-video-decode', `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'gl'}`] });
let failed = false;
const report = (name, ok, extra = '') => { failed ||= !ok; console.log(ok ? 'ok  ' : 'FAIL', name, extra); };
const open = async (path = '', options = {}, before) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 720 }, ...options });
  page.on('pageerror', (e) => report('no page errors', false, e.message));
  await before?.(page);
  await page.goto(url + path, { waitUntil: 'load' });
  return page;
};
const settled = (page) => page.waitForFunction(() => +document.querySelector('#works').dataset.progress > 0.93, null, { timeout: 15000 })
  .catch(async () => { throw new Error(`wall not settled: ${await page.evaluate(() => `scroll ${scrollY}, progress ${document.querySelector('#works').dataset.progress}, active ${document.activeElement.tagName}`)}`); });
const goTo = (page, progress) => page.evaluate((share) => {
  const track = document.querySelector('.works-track');
  scrollTo(0, track.getBoundingClientRect().top + scrollY + (track.offsetHeight - innerHeight) * share);
}, toShare(progress));
const shot = (page, name) => page.screenshot({ path: `screenshots/check-${name}.png` });

const checks = [
  async () => {
    const page = await open('?quality=full');
    const at = (share) => page.evaluate((k) => scrollTo(0, document.querySelector('#track').offsetHeight * k), share);
    const top = () => page.evaluate(() => Math.round(document.querySelector('#end').getBoundingClientRect().top));
    const tops = [];
    for (const share of [0.85, 0.9, 0.96, 1]) { await at(share); await page.waitForTimeout(250); tops.push(await top()); }
    report('the end section waits in place while the hero is torn away', tops.every((y) => y === 0), tops.join(' '));
    await page.waitForFunction(() => document.querySelector('#scene').style.visibility === 'hidden');
    await at(0.9);
    await page.waitForTimeout(1800);
    const one = await shot(page, 'hero-tear');
    await page.waitForTimeout(250);
    report('the hero comes back, and its torn edge keeps moving', !one.equals(await page.screenshot()));
    return page;
  },
  async () => {
    const page = await open('#designs');
    await settled(page);
    const rest = await page.screenshot();
    await page.waitForTimeout(300);
    await page.mouse.move(420, 300);
    await page.mouse.move(470, 360, { steps: 25 });
    await page.waitForTimeout(250);
    await shot(page, 'hover');
    await page.waitForTimeout(400);
    await shot(page, 'hover-2');
    report('hover lifts a poster', !rest.equals(await page.screenshot()));
    await page.mouse.move(1300, 60);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(1000);
    await shot(page, 'button-focus');
    const before = await page.evaluate(() => scrollY);
    await page.click('.works-text .ink-button');
    await page.waitForSelector('.gallery.is-in:not(.is-moving)');
    report('designs page opens', await page.locator('.gallery-grid button').count() === 32);
    await page.goBack();
    await page.waitForFunction(() => document.querySelector('.gallery.is-waiting'));
    await settled(page);
    const after = await page.evaluate(() => scrollY);
    report('back returns to the same place', Math.abs(after - before) < 3, `${before} -> ${after}`);
    return page;
  },
  async () => {
    const page = await open('#designs', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await settled(page);
    await page.waitForTimeout(500);
    await shot(page, 'phone');
    report('no sideways scroll on a phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await goTo(page, 0);
    await page.waitForTimeout(1800);
    await shot(page, 'phone-title');
    await goTo(page, 0.48);
    await page.waitForTimeout(1800);
    await shot(page, 'phone-ring');
    await goTo(page, -0.14);
    await page.waitForTimeout(1800);
    await shot(page, 'phone-paint');
    return page;
  },
  async () => {
    const page = await open('');
    await page.waitForFunction(() => document.querySelector('#works').dataset.progress || scrollTo(0, document.querySelector('#track').offsetHeight), null, { timeout: 15000 });
    const held = () => page.evaluate(() => Math.round(document.querySelector('#end').getBoundingClientRect().top));
    const seen = [];
    for (const progress of [-0.27, -0.14, 0]) { await goTo(page, progress); await page.waitForTimeout(700); seen.push(await held()); }
    report('the screen before stays put while it is painted over', seen.every((top) => top === 0), seen.join(' '));
    await goTo(page, -0.14);
    await page.waitForTimeout(1500);
    const one = await page.screenshot();
    await page.waitForTimeout(250);
    report('the torn edge keeps moving when scrolling stops', !one.equals(await page.screenshot()));
    return page;
  },
  async () => {
    // Hide the target until the page has loaded, so the browser's own jump cannot work.
    const page = await open('#designs', {}, (p) => p.addInitScript(() => {
      addEventListener('DOMContentLoaded', () => { document.querySelector('#designs').id = 'hidden-target'; });
      addEventListener('load', () => { scrollTo(0, 0); document.querySelector('#hidden-target').id = 'designs'; });
    }));
    await settled(page);
    report('a link to the wall works even if the browser misses it', true);
    return page;
  },
  async () => {
    const page = await open('', { reducedMotion: 'reduce' });
    await page.locator('#works .works-stage').scrollIntoViewIfNeeded();
    await settled(page);
    await page.evaluate(() => document.querySelector('.works-stage').scrollIntoView());
    await page.waitForTimeout(1200);
    const one = await page.screenshot({ path: 'screenshots/check-reduced.png' });
    await page.evaluate(() => document.querySelector('.works-torn').scrollIntoView());
    await page.waitForTimeout(500);
    await shot(page, 'reduced-title');
    await page.evaluate(() => document.querySelector('.works-stage').scrollIntoView());
    await page.waitForTimeout(700);
    await page.waitForTimeout(400);
    report('reduced motion holds still', one.equals(await page.screenshot()));
    return page;
  },
  async () => {
    const page = await open('', {}, (p) => p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : get.call(this, kind, ...rest); };
    }));
    await page.locator('#works').scrollIntoViewIfNeeded();
    await page.waitForSelector('#works.is-plain');
    report('without WebGL2 the posters are a plain list', await page.locator('.works-list img').count() === 24);
    await page.evaluate(() => document.querySelector('.works-torn').scrollIntoView());
    await page.waitForTimeout(600);
    await shot(page, 'plain');
    return page;
  },
  async () => {
    const page = await open('#designs', {}, (p) => p.route('**/works/poster-05.webp', (route) => route.abort()));
    await settled(page);
    report('a missing poster does not break the scene', true);
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.waitForTimeout(500);
    report('still settled after a resize', await page.evaluate(() => +document.querySelector('#works').dataset.progress > 0.93));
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
