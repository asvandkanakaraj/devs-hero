// Mouse parallax: slides the camera with the mouse and turns it partly back towards the entity, so
// the depth between near and far pieces shows strongly while he stays in view. Only for a real mouse; off with reduced motion.
import * as THREE from 'three';

export function createParallax({ x, y, turn, focus, damping, fade }, reducedMotion) {
  const target = new THREE.Vector2(), now = new THREE.Vector2();
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    target.set((event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2);
  });
  // Back to the middle when the mouse leaves the page.
  document.documentElement.addEventListener('pointerleave', () => target.set(0, 0));

  return (camera, progress, dt) => {
    if (reducedMotion.matches) {
      now.set(0, 0);
      return;
    }
    now.x = THREE.MathUtils.damp(now.x, target.x, damping, dt);
    now.y = THREE.MathUtils.damp(now.y, target.y, damping, dt);
    const amount = 1 - THREE.MathUtils.smoothstep(progress, ...fade);
    const right = now.x * x * amount, up = now.y * y * amount;
    const distance = camera.position.z - focus;
    camera.position.x += right;
    camera.position.y += up;
    camera.rotateY(Math.atan((right * turn) / distance));
    camera.rotateX(-Math.atan((up * turn) / distance));
  };
}
