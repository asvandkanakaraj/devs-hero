// Checks ambient and scroll motion at 70%: idle stills, one mid-scroll, hood up, reduced motion.
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const scroll = (page, at) => page.evaluate((p) => scrollTo(0, document.querySelector('#track').offsetHeight * p), at);
const open = async (reducedMotion, query = '') => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 720 }, reducedMotion });
  page.on('pageerror', (e) => { console.log('pageerror', e.message); process.exit(1); });
  await page.goto('http://localhost:5173/?debug' + query, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '#panel, #debug { visibility: hidden }' });
  await scroll(page, 0.7);
  await page.waitForTimeout(1500);
  return page;
};
const still = (page, name) => page.screenshot({ path: `screenshots/${name}.png` });

await Promise.all([
  (async () => {
    const page = await open('no-preference');
    for (let i = 0; i < 3; i++) { await still(page, `motion-${i}`); await page.waitForTimeout(400); }
    await scroll(page, 0.45);
    await page.waitForTimeout(1200);
    await scroll(page, 0.7);
    await page.waitForTimeout(450);
    await still(page, 'motion-3');
  })(),
  (async () => still(await open('no-preference', '&hood=up'), 'hood-up'))(),
  (async () => {
    const page = await open('reduce');
    const before = await page.screenshot();
    await page.waitForTimeout(500);
    console.log('reduced motion holds still:', before.equals(await page.screenshot()));
  })(),
]);
await browser.close();
