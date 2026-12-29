// The caption: a torn strip of paper with the title and year, drawn once and stuck on the poster's corner.
import * as THREE from 'three';
import { noise } from '../slots/geometry.js';
import { CARD } from './size.js';

const width = 3.05, height = 0.68;
// Position on the sheet, in its own units: hanging over the bottom left corner.
export const TAG = { width, height, x: -CARD.width / 2 + width / 2 - 0.22, y: -CARD.height / 2 + 0.12, tilt: 0.045 };

const PX = 256; // pixels per unit

export function drawTag({ title, year }, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = width * PX;
  canvas.height = height * PX;
  const c = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height, pad = 16;

  // Torn on the short sides, cut straight on the long ones.
  const tear = (y, side) => noise(y * 0.03, seed * 3.1 + side) * 26 + noise(y * 0.13, seed + side) * 9;
  c.beginPath();
  for (let y = pad; y <= h - pad; y += 4) c.lineTo(w - pad - 14 + tear(y, 1), y);
  for (let y = h - pad; y >= pad; y -= 4) c.lineTo(pad + 14 + tear(y, 2), y);
  c.closePath();
  c.fillStyle = '#f5f5f3';
  c.fill();
  c.lineWidth = 7;
  c.lineJoin = 'round';
  c.strokeStyle = '#111';
  c.stroke();

  c.fillStyle = '#111';
  c.textBaseline = 'middle';
  c.font = '600 42px Inter, "Helvetica Neue", Arial, sans-serif';
  const yearWidth = year ? c.measureText(year).width + 26 : 0;
  if (year) c.fillText(year, w - pad - 34 - yearWidth + 26, h / 2 + 4);
  // Long titles get smaller instead of being cut off.
  let size = 82;
  const room = w - pad * 2 - 62 - yearWidth;
  do { c.font = `${size}px Gloock, serif`; size -= 2; } while (c.measureText(title).width > room && size > 24);
  c.fillText(title, pad + 32, h / 2 + 3);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
