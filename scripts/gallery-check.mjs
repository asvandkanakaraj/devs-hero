// Behaviour checks for the designs page, two at a time (more scenes at once starve the graphics card). Usage: node scripts/gallery-check.mjs [url] [numbers of the checks to run, e.g. 0,1]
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
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => report('no page errors', false, e.message));
  await before?.(page);
  await page.goto(url + path, { waitUntil: 'load' });
  return page;
};
const shot = (page, name) => page.screenshot({ path: `screenshots/gallery-${name}.png` });
const wall = (page) => page.waitForFunction(() => +document.querySelector('#works').dataset.progress > 0.94);
const ready = (page) => page.waitForSelector('.gallery.is-in:not(.is-moving)');
const closed = (page) => page.waitForFunction(() => document.querySelector('.credits').hidden && !document.querySelector('.gallery-scroll').inert);
const onLanding = (page) => page.waitForFunction(() => !location.pathname.includes('gallery') && document.querySelector('.gallery.is-waiting'));

const checks = [
  async () => {
    const page = await open('#designs');
    await wall(page);
    const before = await page.evaluate(() => scrollY);
    await page.click('.works-text .ink-button');
    await ready(page);
    report('Explore more opens the page in place', new URL(page.url()).pathname === '/gallery/designs/' && await page.title() === 'Designs');
    const bars = () => page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && e !== document.documentElement && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight).length);
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(400);
    report('the page scrolls with the one browser scrollbar', await bars() === 0 && await page.evaluate(() => scrollY) > 300);
    await page.click('#poster-05 button');
    await page.waitForTimeout(400);
    const held = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(300);
    report('the page holds still behind an open poster', await page.evaluate(() => scrollY) === held);
    await page.keyboard.press('Escape');
    await closed(page);
    await page.evaluate(() => scrollTo(0, 0));
    await page.click('.gallery-back');
    await onLanding(page);
    report('the arrow returns to the same place', Math.abs(await page.evaluate(() => scrollY) - before) < 3);
    await page.goForward();
    await ready(page);
    // Deep in the page, with a poster open, straight back to the wall.
    for (let i = 0; i < 2; i++) { await page.click('.gallery-more button'); await page.waitForTimeout(700); }
    await page.click('.gallery-grid li:nth-child(70) button');
    await page.waitForTimeout(500);
    await page.goBack();
    await onLanding(page);
    await page.waitForTimeout(900);
    await shot(page, 'back-from-deep');
    report('browser back works from deep in the page', Math.abs(await page.evaluate(() => scrollY) - before) < 3);
    // Changing your mind while the posters fly.
    await page.click('.works-text .ink-button');
    await page.waitForTimeout(350);
    await page.goBack();
    // The movement finishes first, then plays backwards.
    await page.waitForSelector('.gallery:not(.is-waiting)');
    await onLanding(page);
    report('back during the movement ends on the wall', true);
    await shot(page, 'back-midway');
    return page;
  },
  async () => {
    const page = await open('#designs');
    await wall(page);
    await page.waitForTimeout(500);
    await page.mouse.move(420, 330);
    await page.waitForTimeout(900);
    await page.mouse.click(420, 330);
    await page.waitForSelector('.gallery.is-open');
    await page.waitForTimeout(2300);
    await shot(page, 'from-wall-poster');
    report('a poster clicked on the wall opens on the page', /^#poster-\d+$/.test(new URL(page.url()).hash), page.url());
    return page;
  },
  async () => {
    const page = await open('gallery/designs/');
    await ready(page);
    await page.click('#poster-03 button');
    await page.waitForTimeout(2300);
    await page.click('.credits-buttons button:first-child');
    report('View full shows the whole design', await page.locator('.credits-full img').evaluate(async (img) => { await img.decode(); return img.checkVisibility() && img.naturalWidth > 0; }));
    await shot(page, 'full');
    await page.keyboard.press('Escape');
    report('Escape leaves the full view first', await page.evaluate(() => document.querySelector('.credits-full').hidden && !document.querySelector('.credits').hidden));
    await page.mouse.click(30, 400);
    await closed(page);
    report('a click outside puts the poster back', true);
    await page.click('#poster-04 button');
    await page.waitForTimeout(300);
    await page.click('.credits-buttons button:last-child', { force: true });
    await closed(page);
    report('Close puts it back, focus returns', await page.evaluate(() => document.activeElement.closest('li')?.id === 'poster-04'));
    let clicks = 0;
    while (await page.locator('.gallery-more button').isVisible() && clicks < 12) { await page.click('.gallery-more button'); clicks++; await page.waitForTimeout(150); }
    const total = await page.locator('.gallery-grid li').count();
    report('Load more reaches every poster', total === 200, `${total} after ${clicks} clicks`);
    await page.evaluate(() => scrollTo(0, 1e6));
    await page.waitForTimeout(2600);
    await shot(page, 'end');
    const fps = await page.evaluate(() => new Promise((done) => { let n = 0; const start = performance.now(); (function tick() { n++; if (performance.now() - start > 1500) done(n / 1.5); else requestAnimationFrame(tick); })(); }));
    console.log(`     ${fps.toFixed(0)} frames per second with every poster loaded (other checks running too)`);
    return page;
  },
  async () => {
    const page = await open('gallery/designs/#poster-90');
    await page.waitForSelector('.gallery.is-open');
    await page.waitForTimeout(2300);
    await shot(page, 'link');
    report('a link to one poster opens it', (await page.locator('#credits-title .sr-only').textContent()).length > 0);
    return page;
  },
  async () => {
    const page = await open('gallery/designs/', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await ready(page);
    await page.waitForTimeout(500);
    await shot(page, 'phone');
    report('no sideways scroll on a phone', await page.evaluate(() => { return document.documentElement.scrollWidth <= innerWidth; }));
    await page.tap('#poster-02 button');
    await page.waitForTimeout(2400);
    await shot(page, 'phone-open');
    return page;
  },
  async () => {
    const page = await open('gallery/designs/', { reducedMotion: 'reduce' });
    await ready(page);
    await page.waitForTimeout(1200);
    const one = await page.screenshot();
    await page.waitForTimeout(400);
    report('reduced motion holds still', one.equals(await page.screenshot()));
    await page.click('#poster-02 button');
    await page.waitForTimeout(500);
    await shot(page, 'reduced-open');
    await page.keyboard.press('Escape');
    await closed(page);
    return page;
  },
  async () => {
    const page = await open('gallery/designs/', {}, (p) => p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : get.call(this, kind, ...rest); };
    }));
    await ready(page);
    report('without WebGL2 the posters are plain pictures', await page.locator('.gallery-grid img').count() === 32);
    await page.waitForTimeout(1200);
    await shot(page, 'plain');
    await page.click('#poster-02 button');
    await page.waitForTimeout(1900);
    await shot(page, 'plain-open');
    await page.keyboard.press('Escape');
    await closed(page);
    return page;
  },
].filter((_, i) => !process.argv[3] || process.argv[3].split(',').includes(`${i}`));
await Promise.all([1, 2].map(async () => {
  while (checks.length) {
    const page = await checks.shift()().catch((e) => report('check stopped', false, e.message));
    await page?.close();
  }
}));
await browser.close();
process.exit(failed ? 1 : 0);
