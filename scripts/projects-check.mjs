// Behaviour checks for the Projects section, two at a time (more scenes at once starve the graphics card).
// Usage: node scripts/projects-check.mjs [url]   Needs the dev server.
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:5173/';
await mkdir('screenshots', { recursive: true });
const where = process.env.BROWSER ? { executablePath: process.env.BROWSER } : { channel: 'chrome' };
const browser = await chromium.launch({ ...where, args: ['--ignore-gpu-blocklist', '--disable-accelerated-video-decode', `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'gl'}`] });
let failed = false;
const report = (name, ok, extra = '') => { failed ||= !ok; console.log(ok ? 'ok  ' : 'FAIL', name, extra); };
const open = async (path = '?quality=full', options = {}, before) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 720 }, ...options });
  page.on('pageerror', (e) => report('no page errors', false, e.message));
  await before?.(page);
  await page.goto(url + path, { waitUntil: 'load' });
  return page;
};
// Below 1: share of the tear. From 1: screens of scrolling past it, plus one.
const goTo = (page, at) => page.evaluate((p) => {
  const hold = document.querySelector('#projects-hold'), length = hold.offsetHeight - hold.querySelector('.projects').offsetHeight;
  scrollTo(0, hold.getBoundingClientRect().top + scrollY + (p < 1 ? p * length : length + (p - 1) * innerHeight));
}, at);
const shown = (page, n = 0) => page.waitForFunction((i) => document.querySelectorAll('.project')[i].classList.contains('is-shown'), n, { timeout: 15000 });
const shot = (page, name) => page.screenshot({ path: `screenshots/check-projects-${name}.png` });
const top = (page) => page.evaluate(() => Math.round(document.querySelector('.projects').getBoundingClientRect().top));
// Colours of single points of the window.
const colours = async (page, points) => {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async ([data, list]) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    c.drawImage(image, 0, 0);
    return list.map(([x, y]) => [...c.getImageData(x, y, 1, 1).data.slice(0, 3)]);
  }, [png, points]);
};
const isField = ([r, g, b]) => Math.max(Math.abs(r - 163), Math.abs(g - 163), Math.abs(b - 163)) < 6;

const checks = [
  async () => {
    const page = await open();
    const tops = [];
    for (const at of [0.02, 0.4, 0.7, 1]) { await goTo(page, at); await page.waitForTimeout(400); tops.push(await top(page)); }
    report('Projects lies still while the wall is torn away', tops.every((y) => y === 0), tops.join(' '));
    await goTo(page, 0.5);
    await page.waitForFunction(() => Math.abs(document.querySelector('#works').dataset.progress - 1.139) < 0.01);
    const one = await shot(page, 'tear');
    await page.waitForTimeout(250);
    report('the torn edge keeps moving when scrolling stops', !one.equals(await page.screenshot()));
    await goTo(page, 1);
    await page.waitForFunction(() => document.querySelector('.works-stage canvas').style.visibility === 'hidden');
    const third = () => page.evaluate(() => document.querySelectorAll('.project')[2].getBoundingClientRect().top / innerHeight);
    await page.evaluate(() => scrollBy(0, document.querySelectorAll('.project')[2].getBoundingClientRect().top - 100));
    await page.waitForTimeout(400);
    const place = await third();
    await page.setViewportSize({ width: 1100, height: 600 });
    await page.waitForTimeout(500);
    report('resizing the window keeps the place', Math.abs(await third() - place) < 0.05, `${place.toFixed(2)} ${(await third()).toFixed(2)}`);
    await page.setViewportSize({ width: 1440, height: 720 });
    await goTo(page, 1);
    await page.waitForTimeout(400);
    const under = await page.evaluate(() => document.elementFromPoint(400, 480).closest('.project') !== null);
    report('the pointer reaches the projects once the wall is gone', under);
    await goTo(page, 0);
    await page.waitForFunction(() => +document.querySelector('#works').dataset.progress < 1.003);
    await page.waitForTimeout(300);
    report('scrolling back up, the wall and its button are there again', await page.evaluate(() => {
      const { x, y, width, height } = document.querySelector('.works-text .ink-button').getBoundingClientRect();
      return document.elementFromPoint(x + width / 2, y + height / 2)?.closest('.ink-button') !== null;
    }));
    return page;
  },
  async () => {
    const page = await open();
    await goTo(page, 1);
    await shown(page);
    await page.waitForTimeout(2600);
    const box = await page.locator('.project-picture').first().boundingBox();
    const { x, y, width, height } = box, right = x + width, bottom = y + height;
    const inside = await colours(page, [[x + 7, y + 7], [right - 7, y + 7], [x + 7, bottom - 7], [right - 7, bottom - 7]]);
    const outside = await colours(page, [[x - 7, y + 60], [right + 7, y + 60], [x + 60, y - 7], [x + 60, bottom + 7]]);
    report('the pictures lie exactly over their places', inside.every((c) => !isField(c)) && outside.filter(isField).length >= 3, JSON.stringify({ inside, outside }));
    const arrow = () => page.evaluate(() => +getComputedStyle(document.querySelector('.project h3 > svg')).opacity);
    const before = await arrow();
    await page.mouse.move(x + 100, y + 60);
    await page.mouse.move(x + 480, y + 240, { steps: 10 });
    await page.waitForTimeout(90);
    await shot(page, 'hover-focus');
    await page.waitForTimeout(1300);
    await shot(page, 'hover');
    report('hover slides the arrow in', before === 0 && await arrow() === 1);
    report('the labels are readable again', (await page.locator('.project-stack').first().innerText()).replace(/\s+/g, ' ') === 'Next.js FastAPI PostgreSQL Redis');
    return page;
  },
  async () => {
    const page = await open();
    await goTo(page, 0);
    await page.waitForFunction(() => +document.querySelector('#works').dataset.progress > 0.93);
    await page.waitForTimeout(500);
    await page.focus('.works-text .ink-button');
    for (let i = 0; i < 40 && !await page.evaluate(() => document.activeElement.closest('.project')); i++) await page.keyboard.press('Tab');
    await page.waitForTimeout(1500);
    const { y, on } = await page.evaluate(() => ({ y: document.activeElement.getBoundingClientRect().bottom, on: document.activeElement.closest('.project')?.classList.contains('is-active') }));
    report('the keyboard gets there, and the focused button is on screen', on && y > 0 && y <= 720, `bottom ${Math.round(y)}`);
    await shot(page, 'keyboard');
    return page;
  },
  async () => {
    const page = await open('', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await goTo(page, 1);
    await shown(page);
    await page.waitForTimeout(2200);
    await shot(page, 'phone');
    report('no sideways scroll on a phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    report('the arrow is always there on a phone', await page.evaluate(() => getComputedStyle(document.querySelector('.project h3 > svg')).opacity === '1'));
    await goTo(page, 1.6);
    await page.waitForTimeout(2000);
    await shot(page, 'phone-2');
    return page;
  },
  async () => {
    const page = await open('', { reducedMotion: 'reduce' });
    await page.evaluate(() => document.querySelector('.projects-torn').scrollIntoView());
    await page.waitForTimeout(900);
    const one = await shot(page, 'reduced');
    await page.waitForTimeout(400);
    report('reduced motion holds still and shows the pictures', one.equals(await page.screenshot()) && await page.evaluate(() => getComputedStyle(document.querySelector('.project-picture img')).opacity === '1'));
    return page;
  },
  async () => {
    const page = await open('', {}, (p) => p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : get.call(this, kind, ...rest); };
    }));
    await page.locator('#works').scrollIntoViewIfNeeded();
    await page.waitForSelector('#works.is-plain');
    await page.evaluate(() => document.querySelector('.projects-torn').scrollIntoView());
    await page.waitForTimeout(600);
    await shot(page, 'plain');
    report('without WebGL2 it is an ordinary page', await page.locator('.project-picture img').first().isVisible());
    return page;
  },
  async () => {
    // Other content: an odd number, a long name, a long sentence, many labels, and pages that exist.
    const page = await open('?quality=full#projects', {}, (p) => p.route('**/src/content/projects.js*', async (route) => {
      const body = await (await route.fetch()).text();
      await route.fulfill({ contentType: 'text/javascript', body: `${body}
        projects.items.length = 4;
        projects.featured = 5;
        projects.items.push({ ...projects.items[0], id: 'fifth', name: 'The Extraordinarily Long Project Name', href: '/fifth', description: 'A sentence that does not know when to stop, and so it goes on well past the point where anybody would still call it short.', stack: ['Next.js', 'FastAPI', 'PostgreSQL', 'Redis', 'Kubernetes', 'TypeScript', 'Tailwind CSS'] });` });
    }));
    await shown(page);
    report('a link to #projects lands on the torn-open section', await top(page) === 0 && await page.evaluate(() => +document.querySelector('#works').dataset.progress > 1.27 || !document.querySelector('#works').dataset.progress));
    await goTo(page, 3.1);
    await shown(page, 4);
    await page.waitForTimeout(2200);
    await shot(page, 'odd');
    const { fits, whole } = await page.evaluate(() => {
      const card = document.querySelectorAll('.project')[4], box = card.getBoundingClientRect();
      return { fits: [...card.querySelectorAll('li, a, p')].every((e) => e.getBoundingClientRect().right <= box.right + 1), whole: document.elementFromPoint(box.left + 100, box.top + 100)?.closest('a')?.pathname };
    });
    report('long texts stay inside their card', fits);
    report('a card with a page is one large link', whole === '/fifth', whole);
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
