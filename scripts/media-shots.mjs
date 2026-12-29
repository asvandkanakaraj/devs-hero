// Screenshots of the Media section. Usage: node scripts/media-shots.mjs [url] [width] [height] [name]
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const [url = 'http://localhost:5173/', width = 1440, height = 720, name = 'media'] = process.argv.slice(2);
await mkdir('screenshots', { recursive: true });
const where = process.env.BROWSER ? { executablePath: process.env.BROWSER } : { channel: 'chrome' };
const browser = await chromium.launch({ ...where, args: ['--ignore-gpu-blocklist', '--disable-accelerated-video-decode', `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'gl'}`] });
const touch = +width < 600 ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {};
const page = await browser.newPage({ viewport: { width: +width, height: +height }, ...touch });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 600)));
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(url, { waitUntil: 'load' });
// [share of the painting, seconds to wait]
for (const [at, wait, tag] of [[0, 2.5, '000'], [0.3, 1.8, '030'], [0.6, 1.8, '060'], [0.85, 1.8, '085'], [1, 0.9, '100-a'], [1, 0.6, '100-b'], [1, 3, '100-c'], [1.4, 4, '140']]) {
  await page.evaluate((share) => {
    const { top } = document.querySelector('#media-hold').getBoundingClientRect();
    scrollTo(0, scrollY + top + share * 1.5 * innerHeight);
  }, at);
  await page.waitForTimeout(wait * 1000);
  await page.screenshot({ path: `screenshots/${name}-${tag}.png` });
}
await browser.close();
