// Screenshots of the Featured works section. Usage: node scripts/works-shots.mjs [url] [width] [height] [name]
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { toShare } from '../src/works/layout.js';

const [url = 'http://localhost:5173/', width = 1440, height = 720, name = 'works'] = process.argv.slice(2);
await mkdir('screenshots', { recursive: true });
// Set BROWSER to use another browser, for example BROWSER=/usr/bin/brave
const where = process.env.BROWSER ? { executablePath: process.env.BROWSER } : { channel: 'chrome' };
const browser = await chromium.launch({ ...where, args: ['--ignore-gpu-blocklist', '--disable-accelerated-video-decode', `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'gl'}`] });
const shoot = async (points) => {
  const page = await browser.newPage({ viewport: { width: +width, height: +height } });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 600)));
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(url, { waitUntil: 'load' });
  for (const p of points) {
    await page.evaluate((at) => {
      const track = document.querySelector('.works-track');
      scrollTo(0, track.getBoundingClientRect().top + scrollY + (track.offsetHeight - innerHeight) * at);
    }, toShare(p));
    await page.waitForFunction((at) => Math.abs(document.querySelector('#works').dataset.progress - at) < 0.004, p, { timeout: 15000 });
    await page.screenshot({ path: `screenshots/${name}-${p < 0 ? 'paint' : 'at'}-${String(Math.round(Math.abs(p) * 100)).padStart(3, '0')}.png` });
  }
};
await Promise.all([[-0.23, -0.19, -0.15, -0.11], [-0.07, -0.03, 0, 0.2], [0.36, 0.48, 0.65, 1]].map(shoot));
await browser.close();
