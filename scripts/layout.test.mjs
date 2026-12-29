// Checks the poster movement. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { CARD } from '../src/posters/size.js';
import { COUNT, TIMING, advanceSpin, cardPose, createPose, wall } from '../src/works/layout.js';

const views = [{ aspect: 16 / 9 }, { aspect: 390 / 844 }];
const at = (i, progress, time, view, spin = 0) => cardPose(i, COUNT, { progress, time, spin }, view, createPose());

test('every pose is finite, also before and after the section', () => {
  for (const view of views) for (let i = 0; i < COUNT; i++) for (let p = -0.2; p <= 1.2; p += 0.01) {
    const { position, quaternion, scale, bend, flutter, colour } = at(i, p, 3, view);
    assert.ok([...position.toArray(), ...quaternion.toArray(), scale, bend, flutter, colour].every(Number.isFinite));
  }
});

test('nothing jumps between two frames', () => {
  for (const view of views) for (const spin of [-3, 0, 3]) for (let i = 0; i < COUNT; i++) for (let p = 0; p < 1; p += 0.001) {
    const one = at(i, p, 5, view, spin), two = at(i, p + 0.001, 5, view, spin);
    assert.ok(one.position.distanceTo(two.position) < 0.7, `card ${i} moves too far at ${p.toFixed(3)}`);
    assert.ok(one.quaternion.angleTo(two.quaternion) < 0.12, `card ${i} turns too far at ${p.toFixed(3)}`);
  }
});

test('the settled wall holds still and is in full colour', () => {
  for (const view of views) for (let i = 0; i < COUNT; i++) {
    const one = at(i, TIMING.settled, 0, view), two = at(i, 1, 99, view);
    assert.ok(one.position.distanceTo(two.position) < 1e-6);
    assert.equal(two.colour, 1);
    assert.ok(Math.abs(two.bend) + Math.abs(two.flutter) < 1e-9);
  }
});

test('posters on the wall do not overlap', () => {
  for (const view of views) {
    const { quaternion, position, scale } = wall(view);
    const back = quaternion.clone().invert();
    const flat = Array.from({ length: COUNT }, (_, i) => at(i, 1, 0, view).position.clone().sub(position).applyQuaternion(back));
    for (let i = 0; i < COUNT; i++) for (let j = 0; j < i; j++) {
      const gap = new Vector3().subVectors(flat[i], flat[j]);
      assert.ok(Math.abs(gap.x) > CARD.width * scale || Math.abs(gap.y) > CARD.height * scale, `${i} and ${j} overlap`);
    }
  }
});

test('the ring turns by itself only while it is complete', () => {
  assert.equal(advanceSpin(1, 0.3, 0.1), 1);
  assert.equal(advanceSpin(1, 0.6, 0.1), 1);
  assert.ok(advanceSpin(1, 0.49, 0.1) > 1);
  let spin = 0;
  for (let i = 0; i < 5000; i++) spin = advanceSpin(spin, 0.49, 0.1);
  assert.ok(Math.abs(spin) <= Math.PI);
});
