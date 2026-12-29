// Behaviour checks for the Media section, two at a time. Usage: node scripts/media-check.mjs [url]   Needs the dev server.
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:5173/';
await mkdir('screenshots', { recursive: true });
const where = process.env.BROWSER ? { executablePath: process.env.BROWSER } : { channel: 'chrome' };
// Without a window, decoding video on the graphics chip can crash the browser.
const browser = await chromium.launch({ ...where, args: ['--ignore-gpu-blocklist', '--disable-accelerated-video-decode', `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'gl'}`] });
let failed = false;
const report = (name, ok, extra = '') => { failed ||= !ok; console.log(ok ? 'ok  ' : 'FAIL', name, extra); };
const open = async (path = '', options = {}, before) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 720 }, ...options });
  page.on('pageerror', (e) => report('no page errors', false, e.message));
  page.on('console', (m) => /CONTEXT_LOST|Context Lost/.test(m.text()) && report('the scenes stay alive', false));
  await before?.(page);
  await page.goto(url + path, { waitUntil: 'load' });
  return page;
};
// 0-1 = share of the painting.
const goTo = (page, at) => page.evaluate((share) => scrollTo(0, scrollY + document.querySelector('#media-hold').getBoundingClientRect().top + share * 1.5 * innerHeight), at);
const painted = (page, at) => page.waitForFunction((k) => Math.abs(document.querySelector('#media-hold').dataset.painted - k) < 0.01, at, { timeout: 15000 });
const shot = (page, name) => page.screenshot({ path: `screenshots/check-media-${name}.png` });
const film = (page) => page.evaluate(() => { const v = document.querySelector('#media-hold video'); return { paused: v.paused, time: v.currentTime }; });
const inWindow = (page) => page.evaluate(() => [...document.querySelectorAll('.media-title, .media-quote, .media-paper, .media-pause, .media-paper a')].filter((e) => {
  const { left, right, top, bottom } = e.getBoundingClientRect();
  return left < 0 || top < 0 || right > innerWidth || bottom > innerHeight;
}).map((e) => e.className));
const apart = (page) => page.evaluate(() => {
  const boxes = ['.media-title', '.media-paper', '.media-quote', '.media-pause'].map((name) => document.querySelector(name).getBoundingClientRect());
  return boxes.every((a, i) => boxes.every((b, k) => k <= i || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
});

const checks = [
  async () => {
    const page = await open();
    const top = () => page.evaluate(() => Math.round(document.querySelector('.projects-all').getBoundingClientRect().top));
    await goTo(page, 0);
    await page.waitForTimeout(1200);
    const tops = [await top()], hit = () => page.evaluate(() => { const { x, y, width, height } = document.querySelector('.projects-all .is-all').getBoundingClientRect(); return document.elementFromPoint(x + width / 2, y + height / 2)?.closest('.is-all') !== null; });
    report('"See all projects" can be clicked before Media comes', await hit());
    report('the film waits until it is seen', (await film(page)).paused);
    await goTo(page, 0.5);
    await painted(page, 0.5);
    tops.push(await top());
    report('the film plays inside the torn edge', !(await film(page)).paused);
    await shot(page, 'tear');
    await goTo(page, 1);
    await page.waitForSelector('.media-stage.is-shown');
    tops.push(await top());
    report('Projects lies still underneath', tops.every((y) => y === tops[0]), tops.join(' '));
    await page.waitForTimeout(2800);
    report('Projects stops drawing underneath', await page.evaluate(() => document.querySelector('.projects').classList.contains('is-covered')));
    report('all words are on screen and apart', !(await inWindow(page)).length && await apart(page), (await inWindow(page)).join());
    await page.click('.media-pause');
    const one = await film(page);
    await page.waitForTimeout(400);
    report('the pause button stops the film', one.paused && (await film(page)).time === one.time && await page.getAttribute('.media-pause', 'aria-label') === 'Play the film');
    await page.click('.media-pause');
    await page.waitForTimeout(400);
    report('and starts it again', !(await film(page)).paused);
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.click('.media-paper a')]);
    report('Instagram opens in its own tab', popup !== null);
    await popup.close();
    await page.hover('.media-paper a:last-child');
    await page.waitForTimeout(500);
    await shot(page, 'hover');
    await goTo(page, 0);
    await painted(page, 0);
    await page.waitForTimeout(300);
    report('scrolling back up, Projects is there again and the film rests', await hit() && (await film(page)).paused);
    return page;
  },
  async () => {
    const page = await open();
    await goTo(page, 0);
    await page.waitForTimeout(800);
    await page.focus('.projects-all .is-all');
    for (let i = 0; i < 4 && !await page.evaluate(() => document.activeElement.closest('.media-paper')); i++) await page.keyboard.press('Tab');
    await page.waitForSelector('.media-stage.is-shown', { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1800);
    report('the keyboard gets there and the section opens', await page.evaluate(() => document.activeElement.closest('.media-paper') !== null && document.querySelector('.media-stage').classList.contains('is-shown')));
    await shot(page, 'keyboard');
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(1800);
    report('and back to Projects', await page.evaluate(() => document.activeElement.closest('.projects') !== null && +document.querySelector('#media-hold').dataset.painted < 0.02));
    return page;
  },
  async () => {
    const page = await open('#media');
    await page.waitForSelector('.media-stage.is-shown', { timeout: 15000 });
    report('a link to #media lands on the finished section', true);
    const at = () => page.evaluate(() => -document.querySelector('#media-hold').getBoundingClientRect().top / innerHeight);
    const start = await at();
    await page.setViewportSize({ width: 1100, height: 600 });
    await page.waitForTimeout(500);
    report('resizing the window keeps the place', Math.abs(await at() - start) < 0.03, `${start.toFixed(2)} ${(await at()).toFixed(2)}`);
    for (const [width, height] of [[1920, 950], [1100, 600], [820, 1180], [360, 640], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await goTo(page, 1.1);
      await page.waitForSelector('.media-stage.is-shown');
      await page.waitForTimeout(2600);
      const out = await inWindow(page);
      report(`${width} x ${height}: everything fits`, !out.length && await apart(page), out.join());
      await shot(page, `${width}`);
    }
    return page;
  },
  async () => {
    const page = await open('', { reducedMotion: 'reduce' });
    await page.evaluate(() => document.querySelector('.media-stage').scrollIntoView());
    await page.waitForTimeout(900);
    const one = await shot(page, 'reduced');
    await page.waitForTimeout(400);
    report('reduced motion shows a still picture', one.equals(await page.screenshot()) && (await film(page)).paused);
    await page.click('.media-pause');
    await page.waitForTimeout(800);
    report('which can still be played', !(await film(page)).paused);
    return page;
  },
  async () => {
    const page = await open('', {}, (p) => p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : get.call(this, kind, ...rest); };
    }));
    await page.evaluate(() => document.querySelector('.media-torn').scrollIntoView());
    await page.waitForTimeout(1200);
    await shot(page, 'plain');
    report('without WebGL2 it is an ordinary page with the film', !(await film(page)).paused && await page.locator('.media-quote').isVisible());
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
