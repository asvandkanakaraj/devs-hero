// Smooth curve through the camera keyframes. Monotone cubic: it eases through
// each keyframe but never overshoots one, so the camera cannot bounce.
function curve(xs, ys) {
  const n = xs.length;
  const slope = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const tangent = ys.map((_, i) => {
    if (i === 0 || i === n - 1) return slope[Math.min(i, n - 2)];
    const a = slope[i - 1], b = slope[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * tangent[i]
      + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h * tangent[i + 1];
  };
}

export function createCameraPath(keyframes) {
  const at = keyframes.map((k) => k.at);
  const channels = (key) => [0, 1, 2].map((axis) => curve(at, keyframes.map((k) => k[key][axis])));
  const position = channels('position');
  const lookAt = channels('lookAt');
  return (camera, progress) => {
    camera.position.set(...position.map((f) => f(progress)));
    camera.lookAt(...lookAt.map((f) => f(progress)));
  };
}
