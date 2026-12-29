import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { media } from '../src/content/media.js';
import { PAINT, STAY, painted, scrap } from '../src/media/layout.js';

test('it is painted in from nothing to all, and stays', () => {
  assert.equal(painted(-1), 0);
  assert.equal(painted(0), 0);
  assert.ok(Math.abs(painted(PAINT / (PAINT + STAY)) - 1) < 1e-9);
  assert.equal(painted(1), 1);
});

test('the scroll lengths are the same in the styles', () => {
  const css = readFileSync(new URL('../src/media/media.css', import.meta.url), 'utf8');
  assert.match(css, new RegExp(`has-scene \\{ height: ${100 + PAINT + STAY}vh`));
});

test('the paper stays inside its box and never gets in the way of the text', () => {
  for (const [width, height] of [[300, 160], [560, 240], [340, 520]]) {
    const points = scrap(width, height, 5, 12).slice(1, -1).split('L').map((pair) => pair.split(' ').map(Number));
    for (const [x, y] of points) {
      assert.ok(x >= 0 && x <= width && y >= 0 && y <= height, `${x} ${y}`);
      assert.ok(x <= 12 || x >= width - 12 || y <= 12 || y >= height - 12, `${x} ${y} cuts in`);
    }
  }
});

test('everything the section needs is there', () => {
  for (const file of Object.values(media.film)) assert.ok(readFileSync(new URL(`../public${file}`, import.meta.url)).length);
  for (const { href, label, about } of media.links) assert.ok(new URL(href) && label && about.includes(label));
});
