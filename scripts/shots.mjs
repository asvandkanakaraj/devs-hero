// Screenshots at each scroll point. Usage: npm run shots -- [url] [width] [height]
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const [url = 'http://localhost:5173/', width = 1440, height = 720] = process.argv.slice(2);
const target = new URL(url);
target.searchParams.set('debug', '');
target.searchParams.set('quality', 'full'); // several pages at once would trigger the automatic scaling
await mkdir('screenshots', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const shoot = async (points) => {
  const page = await browser.newPage({ viewport: { width: +width, height: +height } });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text()));
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(target.href, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '#panel, #debug { visibility: hidden }' });
  for (const percent of points) {
    await page.evaluate((p) => scrollTo(0, document.querySelector('#track').offsetHeight * p), percent / 100);
    // Wait for the damped camera to arrive instead of sleeping a fixed time.
    await page.waitForFunction((p) => {
      const shown = document.querySelector('#debug').textContent.match(/scroll ([\d.]+)%/);
      return shown && Math.abs(shown[1] - p) <= 0.15;
    }, percent, { timeout: 15000 });
    await page.screenshot({ path: `screenshots/${String(percent).padStart(3, '0')}.png` });
  }
  console.log(await page.evaluate(() => document.querySelector('#debug').textContent));
};
// Three pages side by side, three scroll points each.
await Promise.all([[0, 25, 37], [50, 62, 75], [82, 90, 100]].map(shoot));
await browser.close();
