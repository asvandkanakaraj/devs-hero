// The maths behind About us: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { columns, fallen, founderStage, partsFor, passing, position, tumble } from '../src/about/layout.js';

const shapes = [[960, 540], [540, 960], [640, 640], [960, 1228], [960, 640], [960, 540], [960, 400], [960, 640], [960, 1440], [960, 380], [300, 900], [500, 500], [800, 600], [600, 800]];
const photos = (n) => shapes.slice(0, n).map(([width, height]) => ({ width, height }));
const text = (aspect) => (aspect > 1 ? { x: aspect * 0.3, y: 0.16, width: aspect * 0.41, height: 0.6 } : { x: 0.07 * aspect, y: 0.31, width: 0.86 * aspect, height: 0.36 });

test('photos of any shape keep their proportions and stay whole beside the text', () => {
  for (const aspect of [2, 16 / 9, 1.33, 0.46]) for (const n of [1, 5, 10, 14]) {
    const list = photos(n), t = text(aspect);
    columns(list, aspect, t).forEach((a, i) => {
      assert.ok(Math.abs(a.width / a.height - list[i].width / list[i].height) < 1e-9);
      assert.ok(a.x >= 0 && a.x + a.width <= aspect, 'cut off at the side');
      if (a.beside) assert.ok(a.x + a.width < t.x || a.x > t.x + t.width, `aspect ${aspect}: photo ${i} touches the text`);
    });
  }
  assert.ok(columns(photos(10), 2, text(2))[0].beside && !columns(photos(10), 0.46, text(0.46))[0].beside);
});
test('photos fall without overlapping, and only jump back up while out of sight', () => {
  for (const aspect of [2, 1.33, 0.46]) for (const n of [2, 5, 10, 14]) {
    const spots = columns(photos(n), aspect, text(aspect));
    for (let s = 0; s < 6; s += 0.01) {
      const now = spots.map((p) => fallen(p, s));
      spots.forEach((p, i) => {
        const next = fallen(p, s + 0.01);
        if (next < now[i]) assert.ok(now[i] > 1 && next + p.height < 0, `photo ${i} jumps in sight`);
        spots.slice(0, i).forEach((q, k) => { if (q.pace === p.pace) assert.ok(now[i] + p.height <= now[k] || now[k] + q.height <= now[i], `${i} overlaps ${k}`); });
      });
    }
  }
});
test('there are photos on both sides at any moment', () => {
  const spots = columns(photos(10), 2, text(2));
  for (let s = 0; s < 4; s += 0.02) for (const side of [1, 1.14]) assert.ok(spots.some((p) => p.pace === side && fallen(p, s) < 0.8 && fallen(p, s) + p.height > 0.2));
});
test('a photo lies flat in the middle, and is hidden while it is behind the text', () => {
  assert.equal(tumble(0.5), 0);
  assert.equal(tumble(1.2), 1);
  const t = text(0.46), photo = { height: 0.2 };
  assert.deepEqual(passing(photo, -0.02, t), { above: 1, below: 1 });
  assert.equal(passing(photo, t.y, t).above, 0);
  assert.equal(passing(photo, t.y + t.height - 0.2, t).below, 0);
  assert.equal(passing(photo, 0.85, t).below, 1);
});
test('the scroll rests on every part and never goes backwards', () => {
  for (const aspect of [2, 0.5]) {
    const parts = partsFor(aspect);
    let last = 0;
    for (let p = 0; p <= 1; p += 0.002) { const now = position(p, parts); assert.ok(now >= last); assert.ok(now - last < 0.1); last = now; }
    assert.equal(position(0.2, parts), 0);
    assert.equal(position(1, parts), parts.length - 1);
  }
  for (const p of [0, 0.5, 1]) assert.equal(position(p, partsFor(2, 0)), 0); // no founders: nothing moves
  assert.equal(position(0.35, partsFor(2)), 0);
  assert.equal(position(0.56, partsFor(2)), 1);
});
test('names fit, long ones break, letters go in front and behind', () => {
  const measure = (s) => s.length * 0.68, portrait = { width: 800, height: 1000 };
  for (const aspect of [2, 0.46]) for (const which of [0, 1]) for (const name of ['Jo', 'Founder', 'Maximiliana', 'Anne-Sophie Charlotte']) {
    const { letters, size, tooLong } = founderStage({ name, display: name, portrait }, which, aspect, measure);
    assert.ok(!tooLong, name);
    assert.ok(size >= (aspect > 1 ? 0.17 : 0.0425));
    letters.forEach((l) => assert.ok(l.x >= 0 && l.x + l.width <= aspect + 1e-9 && l.baseline <= 1, name));
  }
  const { letters } = founderStage({ name: 'Founder', portrait }, 0, 2, measure);
  assert.ok(letters.some((l) => l.front) && letters.some((l) => !l.front));
  // Nothing disappears behind a portrait.
  const { letters: long, portrait: p } = founderStage({ name: 'Bartholomew', portrait }, 1, 2, measure);
  long.filter((l) => l.x > p.x && l.x + l.width < p.x + p.width).forEach((l) => assert.ok(l.front, l.char));
  assert.ok(founderStage({ name: 'x'.repeat(30), portrait }, 0, 2, measure).tooLong);
});
