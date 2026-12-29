// Checks the designs page's positions. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { CARD } from '../src/posters/size.js';
import { CAMERA_Z, FOV } from '../src/works/layout.js';
import { designArchive } from '../src/content/designs.js';
import { cameraY, fly, hang, presented, restingHeight } from '../src/gallery/motion.js';

const views = [{ width: 1440, height: 720 }, { width: 390, height: 844 }];
const toPixels = (point, view, scroll) => {
  const camera = new PerspectiveCamera(FOV, view.width / view.height, 0.1, 200);
  camera.position.set(0, cameraY(scroll, view), CAMERA_Z);
  camera.updateMatrixWorld();
  const p = point.clone().project(camera);
  return [((p.x + 1) / 2) * view.width, ((1 - p.y) / 2) * view.height + scroll];
};

test('a poster hangs exactly where the page put its box, at any scroll', () => {
  for (const view of views) for (const scroll of [0, 900, 12000]) {
    const box = { x: view.width * 0.3, y: scroll + 200, width: 200, height: 200 / 0.7 };
    const { position, scale } = hang(box, 3, view);
    position.z = 0;
    const [x, y] = toPixels(position, view, scroll);
    assert.ok(Math.abs(x - box.x - 100) < 0.01 && Math.abs(y - box.y - box.height / 2) < 0.01);
    const [right] = toPixels(position.clone().add(new Vector3((CARD.width / 2) * scale, 0, 0)), view, scroll);
    assert.ok(Math.abs(right - box.x - box.width) < 0.01);
  }
});

test('an opened poster fits on the screen', () => {
  for (const view of views) {
    const { position, scale } = presented(view, cameraY(5000, view));
    for (const side of [-1, 1]) {
      const [x, y] = toPixels(position.clone().add(new Vector3((side * CARD.width * scale) / 2, (side * CARD.height * scale) / 2, 0)), view, 5000);
      assert.ok(x > 0 && x < view.width && y > 5000 && y < 5000 + view.height, `${view.width}: ${x}, ${y - 5000}`);
    }
  }
});

test('a flight starts and ends exactly in place', () => {
  const from = { position: new Vector3(1, 2, 3), quaternion: new Quaternion(), scale: 1 };
  const to = { position: new Vector3(-4, 0, 1), quaternion: new Quaternion(), scale: 2 };
  const pose = { position: new Vector3(), quaternion: new Quaternion() };
  assert.ok(fly(from, to, 0, pose).position.distanceTo(from.position) < 1e-9);
  assert.ok(fly(from, to, 1, pose).position.distanceTo(to.position) < 1e-9);
  assert.ok(Math.abs(pose.bend) + Math.abs(pose.flutter) < 1e-9);
});

test('the camera never has far to go to match the landing page', () => {
  for (let y = 0; y > -400; y -= 3.7) assert.ok(Math.abs(restingHeight(y) - y) <= 8.5 + 1e-9);
});

test('every design has a unique id and full credits', () => {
  const { volumes } = designArchive;
  assert.equal(new Set(volumes.map((v) => v.id)).size, volumes.length);
  assert.ok(volumes.every((v) => v.title && v.designer && v.year && v.tools.length && v.summary && v.image.alt));
});
