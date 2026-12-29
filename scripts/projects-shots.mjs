// Screenshots of the Projects section. Usage: node scripts/projects-shots.mjs [url] [width] [height] [name]
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const [url = 'http://localhost:5173/', width = 1440, height = 720, name = 'projects'] = process.argv.slice(2);
await mkdir('screenshots', { recursive: true });
const where = process.env.BROWSER ? { executablePath: process.env.BROWSER } : { channel: 'chrome' };
const browser = await chromium.launch({ ...where, args: ['--ignore-gpu-blocklist', '--disable-accelerated-video-decode', `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'gl'}`] });
const touch = +width < 600 ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {};
// Below 1: share of the tear. From 1: that many screens of scrolling, less one, past it.
const shoot = async (points) => {
  const page = await browser.newPage({ viewport: { width: +width, height: +height }, ...touch });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 600)));
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(url, { waitUntil: 'load' });
  for (const p of points) {
    await page.evaluate((at) => {
      const hold = document.querySelector('#projects-hold'), length = hold.offsetHeight - hold.querySelector('.projects').offsetHeight;
      scrollTo(0, hold.getBoundingClientRect().top + scrollY + (at < 1 ? at * length : length + (at - 1) * innerHeight));
    }, p);
    await page.waitForTimeout(2300);
    await page.screenshot({ path: `screenshots/${name}-${String(Math.round(p * 100)).padStart(3, '0')}.png` });
  }
};
await Promise.all([[0, 0.12, 0.35, 0.6, 0.8], [1, 1.5, 2, 2.5, 9]].map(shoot));
await browser.close();
