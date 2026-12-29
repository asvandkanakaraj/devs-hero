// The maths behind About us: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { founderStage, partsFor, position, scatter } from '../src/about/layout.js';

const shapes = [[960, 540], [540, 960], [640, 640], [960, 1228], [960, 640], [960, 540], [960, 400], [960, 640], [960, 1440], [960, 380], [300, 900], [500, 500], [800, 600], [600, 800]];
const photos = (n) => shapes.slice(0, n).map(([width, height]) => ({ width, height }));
const text = (aspect) => (aspect > 1
  ? [{ x: aspect * 0.3, y: 0.28, width: aspect * 0.4, height: 0.42 }, { x: 0, y: 0, width: aspect * 0.2, height: 0.13 }]
  : [{ x: 0.06 * aspect, y: 0.33, width: 0.88 * aspect, height: 0.34 }, { x: 0, y: 0, width: aspect * 0.5, height: 0.1 }]);
const inter = (a, b) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

test('photos of any shape keep their proportions, clear of the text and of each other', () => {
  for (const aspect of [2, 16 / 9, 1.33, 0.46]) for (const n of [5, 10, 14]) {
    const list = photos(n), t = text(aspect), places = scatter(list, aspect, t);
    places.forEach((a, i) => {
      assert.ok(Math.abs(a.width / a.height - list[i].width / list[i].height) < 1e-9);
      t.forEach((box) => assert.equal(inter(a, box), 0, `aspect ${aspect}, ${n} photos: photo ${i} touches the text`));
      places.slice(0, i).forEach((b) => assert.ok(inter(a, b) <= 0.1 * Math.min(a.width * a.height, b.width * b.height), `aspect ${aspect}, ${n}: ${i} covers another`));
    });
  }
});
test('the scatter is the same every time, and lead photos are the biggest', () => {
  const a = scatter(photos(14), 2, text(2));
  assert.deepEqual(a, scatter(photos(14), 2, text(2)));
  const area = (rank) => a.filter((p) => p.rank === rank).map((p) => p.width * p.height);
  assert.ok(Math.min(...area('lead')) > Math.max(...area('support')));
  assert.ok(Math.min(...area('support')) > Math.max(...area('small')));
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
