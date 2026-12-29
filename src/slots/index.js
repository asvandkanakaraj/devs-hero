// Turns every slot in config.js into meshes. Nothing here knows about specific art.
import * as THREE from 'three';
import { standins } from './standins.js';
import { inkMaterial, shadowMaterial } from '../ink/material.js';

function placement(entry) {
  const { position, rotation = [0, 0, 0], scale = 1 } = Array.isArray(entry) ? { position: entry } : entry;
  return {
    position: new THREE.Vector3(...position),
    quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    scale: Array.isArray(scale) ? new THREE.Vector3(...scale) : new THREE.Vector3(scale, scale, scale),
  };
}

export function buildSlots(config) {
  const updates = [];
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), q = new THREE.Quaternion();

  const groups = Object.entries(config.slots).map(([name, slot]) => {
    if (slot.model) console.warn(`${name}: GLB loading arrives in step 4, using the stand-in.`);
    const group = new THREE.Group();
    group.name = name;
    const places = slot.positions.map(placement);
    const parts = standins[name](slot);
    let animate = null;
    const variants = 1 + Math.max(...parts.map((p) => p.variant ?? 0));

    for (const part of parts) {
      const own = places.map((place, i) => ({ ...place, i })).filter(({ i }) => part.variant === undefined || i % variants === part.variant);
      if (!own.length) continue;
      const mesh = new THREE.InstancedMesh(part.geometry, inkMaterial(slot, part), own.length);
      const place = (seconds) => {
        own.forEach(({ position, quaternion, scale, i }, n) => {
          // Each spinning piece tumbles round its own axis.
          turn.setFromAxisAngle(new THREE.Vector3(Math.sin(i * 2.4), 1, Math.cos(i * 1.7)).normalize(), seconds * (slot.spin ?? 0) * (1 + (i % 3) * 0.4));
          mesh.setMatrixAt(n, matrix.compose(position, q.copy(turn).multiply(quaternion), scale));
        });
        mesh.instanceMatrix.needsUpdate = true;
      };
      place(0);
      mesh.computeBoundingSphere();
      mesh.frustumCulled = !part.motion;
      if (part.motion) mesh.customDepthMaterial = shadowMaterial(part.motion);
      mesh.castShadow = !part.noShadow;
      mesh.receiveShadow = true;
      if (slot.spin) updates.push(({ time }) => place(time));
      if (part.update) animate = part.update;
      group.add(mesh);
    }
    if (animate) {
      // Moving cloth and hair are worked out only while they, or their shadow, can be on screen.
      const sphere = new THREE.Sphere(places[0].position.clone().setY(places[0].position.y + slot.height / 2), slot.height * 1.1);
      updates.push((state, frustum) => {
        group.visible = !frustum || frustum.intersectsSphere(sphere);
        if (group.visible) animate(state);
      });
    }
    return group;
  });

  return { groups, update: (state, frustum) => updates.forEach((f) => f(state, frustum)) };
}
