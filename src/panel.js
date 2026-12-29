// Tuning panel, shown with ?debug.
import { ink } from './ink/uniforms.js';

const sliders = [
  ['spacing', 'uSpacing', 3, 16, 0.1], ['thickness', 'uThickness', 0.3, 2, 0.05], ['wobble', 'uWobble', 0, 3, 0.05],
  ['breakup', 'uBreakup', 0, 1, 0.01], ['outline', 'uOutline', 0, 3, 0.05], ['shadow', 'uShadow', 0, 0.9, 0.01],
];

export function buildPanel() {
  const panel = document.createElement('form');
  panel.id = 'panel';
  for (const [name, key, min, max, step] of sliders) {
    const label = document.createElement('label');
    const input = Object.assign(document.createElement('input'), { type: 'range', min, max, step });
    const value = document.createElement('output');
    input.value = ink[key].value;
    value.textContent = input.value;
    input.addEventListener('input', () => { ink[key].value = +input.value; value.textContent = input.value; });
    label.append(name, input, value);
    panel.append(label);
  }
  const grey = document.createElement('label');
  const box = Object.assign(document.createElement('input'), { type: 'checkbox' });
  box.addEventListener('change', () => { ink.uGrey.value = box.checked; });
  grey.append('grey models', box);
  const copy = Object.assign(document.createElement('button'), { type: 'button', textContent: 'copy settings' });
  copy.addEventListener('click', async () => {
    const text = sliders.map(([name, key]) => `${name}: ${ink[key].value},`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = 'copied';
    } catch {
      copy.textContent = 'copy blocked by browser';
    }
    setTimeout(() => { copy.textContent = 'copy settings'; }, 1500);
  });
  panel.append(grey, copy);
  document.body.append(panel);
}
