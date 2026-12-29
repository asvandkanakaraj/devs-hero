// Checks the movement of the project pictures. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { REVEAL, curl, focusPull, lean, reveal, scrambled, spring } from '../src/projects/motion.js';
import { PAINT_START, TEAR_END, toProgress, toShare } from '../src/works/layout.js';

test('pictures lie flat in the middle and lean the right way at both edges', () => {
  for (const middle of [0.3, 0.5, 0.7]) assert.ok(Math.abs(lean(middle)) < 1e-9);
  assert.ok(lean(1.2) < -0.2 && lean(-0.2) > 0.2);
  for (let y = -1; y < 2; y += 0.01) assert.ok(Math.abs(lean(y + 0.01) - lean(y)) < 0.03);
});

test('the spring overshoots a little, settles, and does not depend on the frame rate', () => {
  const run = (fps) => { const s = { at: 0, speed: 0 }; let most = 0; for (let i = 0; i < fps * 3; i++) most = Math.max(most, spring(s, 1, 1 / fps)); return { most, end: s.at }; };
  for (const fps of [20, 60, 144]) {
    const { most, end } = run(fps);
    assert.ok(most > 1.05 && most < 1.35, `${fps} fps: ${most}`);
    assert.ok(Math.abs(end - 1) < 0.001);
  }
});

test('the focus pull starts and ends sharp', () => {
  assert.equal(focusPull(0), 0);
  assert.equal(focusPull(1), 0);
  assert.ok(focusPull(0.17) > 0.95);
});

test('a picture is hidden at first and ends whole, in place and at its own size', () => {
  assert.equal(reveal(0).edge, 0);
  assert.deepEqual(reveal(REVEAL * 2), { edge: 1, zoom: 1, rise: 0 });
  for (let t = 0; t < REVEAL * 2; t += 0.02) assert.ok(reveal(t + 0.02).edge >= reveal(t).edge && reveal(t).zoom >= 1);
});

test('fast scrolling cannot fold a picture', () => assert.ok(Math.abs(curl(50)) < 0.5 && curl(0) === 0));

test('scrambled text keeps its length and spaces and ends readable', () => {
  assert.equal(scrambled('React Native', 1), 'React Native');
  assert.equal(scrambled('React Native', 0.2)[5], ' ');
  assert.equal(scrambled('React Native', 0.2).length, 12);
});

test('the wall is torn away after it has settled', () => {
  assert.ok(Math.abs(toProgress(0) - PAINT_START) < 1e-9 && Math.abs(toProgress(1) - TEAR_END) < 1e-9);
  for (const p of [PAINT_START, 0, 0.5, 1, TEAR_END]) assert.ok(Math.abs(toProgress(toShare(p)) - p) < 1e-9);
});
