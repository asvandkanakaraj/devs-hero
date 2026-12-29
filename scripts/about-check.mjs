// Behaviour checks for About us, two at a time. Usage: node scripts/about-check.mjs [dev server url]
// The stress tests swap the content file, so this needs the dev server, not a build.
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { about } from '../src/content/about.js';

const hasFounders = about.founders.length > 0; // their checks run only while they are switched on
const url = process.argv[2] ?? 'http://localhost:5173/';
await mkdir('screenshots', { recursive: true });
const where = process.env.BROWSER ? { executablePath: process.env.BROWSER } : { channel: 'chrome' };
const browser = await chromium.launch({ ...where, args: ['--ignore-gpu-blocklist', '--disable-accelerated-video-decode', `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'gl'}`] });
let failed = false;
const report = (name, ok, extra = '') => { failed ||= !ok; console.log(ok ? 'ok  ' : 'FAIL', name, extra); };
const open = async (query = '', options = {}, before) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 720 }, ...options });
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => report('no page errors', false, e.message));
  await before?.(page);
  await page.goto(`${url}?quality=full${query}`, { waitUntil: 'load' });
  return page;
};
// k = screens of scrolling after the hero: 0 mission, 2 founders.
const at = (page, k) => page.evaluate((s) => scrollTo(0, (document.querySelector('#track').offsetHeight / 5) * (5 + s)), k);
const shot = (page, name) => page.screenshot({ path: `screenshots/about-${name}.png` });
const shown = (page, selector) => page.waitForSelector(`${selector}.is-shown`, { state: 'attached' });
const content = (change) => (page) => page.route('**/src/content/about.js*', async (route) => {
  const response = await route.fetch();
  await route.fulfill({ response, body: `${await response.text()}\n{ const a = about; ${change} }` });
});
const stress = (name, change, options, query) => async () => {
  const page = await open(query, options, content(change));
  await at(page, 0.02);
  await shown(page, '.about-mission');
  await page.waitForTimeout(1500);
  await shot(page, `${name}-mission`);
  if (hasFounders) {
    await at(page, 2);
    await shown(page, '.about-founder:last-child');
    await page.waitForTimeout(3200);
    await shot(page, `${name}-founders`);
  }
  report(`${name}: draws every part`, true);
  return page;
};

const checks = [
  async () => {
    const page = await open();
    const tops = [], top = () => page.evaluate(() => Math.round(document.querySelector('#end').getBoundingClientRect().top));
    for (const k of [-0.5, 0, 0.7, 1.4, 2, 2.6]) { await at(page, k); await page.waitForTimeout(200); tops.push(await top()); }
    report('stays in place from the first tear to the second', tops.every((y) => y === 0), tops.join(' '));
    await at(page, 0.1);
    await shown(page, '.about-mission');
    await page.waitForTimeout(1500);
    // Ink and paper are grey, so any real colour comes from a photo that is touched.
    const coloured = async () => page.evaluate(async (data) => {
      const image = Object.assign(new Image(), { src: `data:image/png;base64,${data}` });
      await image.decode();
      const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
      c.drawImage(image, 0, 0);
      const { data: d } = c.getImageData(0, 0, image.width, image.height);
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 24) n++;
      return n;
    }, (await page.screenshot()).toString('base64'));
    const still = await coloured();
    let touched = 0;
    for (const y of [260, 420]) { await page.mouse.move(1250, y); await page.waitForTimeout(1200); touched = Math.max(touched, await coloured()); }
    await shot(page, 'hover');
    report('a touched photo turns to colour', still < 200 && touched > 3000, `${still} -> ${touched}`);
    // Featured works lies over the section long before it is painted, and must let the pointer through.
    const reached = [];
    for (const k of [0.05, 0.3, 0.5, 0.68, 0.9]) {
      await at(page, k);
      await page.waitForTimeout(150);
      reached.push(await page.evaluate(() => [[1250, 350], [170, 300], [1250, 600]].every(([x, y]) => document.elementFromPoint(x, y)?.closest('#end'))));
    }
    report('the photos can be touched until the red arrives', reached.every(Boolean), reached.join(' '));
    await at(page, 0.1);
    await page.mouse.move(5, 5);
    await page.locator('.about-photos li').first().focus();
    await page.waitForTimeout(1200);
    await shot(page, 'focus');
    report('the keyboard reaches the photos', await page.evaluate(() => document.activeElement.matches('.about-photos li')));
    await at(page, hasFounders ? 2 : -0.95);
    await page.waitForFunction((on) => (on ? document.querySelector('.about-founder.is-shown') : !document.querySelector('.about-mission.is-shown')), hasFounders);
    await at(page, 0.1);
    await page.waitForFunction(() => !document.querySelector('.about-founder.is-shown') && document.querySelector('.about-mission.is-shown'));
    report('the mission text comes back', true);
    return page;
  },
  stress('few', "a.photos = a.photos.slice(0, 5); if (a.founders[0]) a.founders[0].display = 'Jo'; if (a.founders[1]) a.founders[1].display = 'Anne-Sophie Charlotte';"),
  stress('many', "a.photos = [...a.photos, ...a.photos.slice(0, 4)]; if (a.founders[0]) a.founders[0].display = 'Maximiliana'; if (a.founders[1]) a.founders[1].display = 'Bartholomew'; a.founders.forEach((f) => { f.portrait = { ...a.photos[3] }; });"),
  stress('phone', "if (a.founders[0]) a.founders[0].display = 'Maximilian';", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }),
  stress('plain-effects', '', {}, '&effects=off'),
  async () => {
    const page = await open('', { reducedMotion: 'reduce' });
    await page.locator('#end').scrollIntoViewIfNeeded();
    report('reduced motion: an ordinary page', await page.evaluate(() => !document.querySelector('#end').matches('.is-scene') && document.querySelectorAll('.about-photos img').length >= 5));
    await page.evaluate(() => { document.querySelectorAll('#end img').forEach((i) => { i.loading = 'eager'; }); });
    await page.waitForTimeout(700);
    await page.locator('#end').screenshot({ path: 'screenshots/about-reduced.png' });
    return page;
  },
  async () => {
    const page = await open('', {}, (p) => p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : get.call(this, kind, ...rest); };
    }));
    report('without WebGL2: an ordinary page', await page.evaluate((n) => document.querySelectorAll('.about-founder img').length === n && !document.querySelector('#hold').matches('.is-held'), about.founders.length));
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
