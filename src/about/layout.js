// Where everything in About us goes. Pure maths: no scene, no page.
//
// Screen units: the height of the window is 1, x runs from 0 to the aspect ratio, y runs down.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
// Same "random" number for the same thing every time.
export const hash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7 + 7.3) * 43758.5453; return s - Math.floor(s); };

// --- scroll ---
// The parts, left to right: share of the scroll it holds still, then the share of the glide to the next one.
// A new part (History) is one more entry here; the shares are scaled to add up to 1.
export const PARTS = {
  wide: [{ hold: 0.35, glide: 0.2 }, { hold: 0.45 }],
  // On phones the founders follow one another.
  tall: [{ hold: 0.28, glide: 0.15 }, { hold: 0.2, glide: 0.12 }, { hold: 0.25 }],
};
// Without founders there is only the mission, which simply holds still.
export const partsFor = (aspect, founders = 2) => (!founders ? [{ hold: 1 }] : aspect < 1 ? PARTS.tall : PARTS.wide);

// Scroll progress 0-1 -> which part is in front: 0 = first, 1 = second, 0.5 = halfway between.
export function position(progress, parts) {
  const total = parts.reduce((sum, { hold, glide = 0 }) => sum + hold + glide, 0);
  let left = clamp(progress, 0, 1) * total;
  for (let i = 0; i < parts.length; i++) {
    const { hold, glide = 0 } = parts[i];
    if (left <= hold || i === parts.length - 1) return i;
    left -= hold;
    if (left < glide) return i + smooth(left / glide);
    left -= glide;
  }
  return parts.length - 1;
}

// --- mission photos ---
// area: share of the screen one photo covers. ring: how far from the text it likes to be. z: depth in the scene.
export const RANKS = {
  lead: { area: 0.078, ring: 0, z: 0.8 },
  support: { area: 0.034, ring: 0.1, z: -1.2 },
  small: { area: 0.0135, ring: 0.24, z: -4 },
};
const rankOf = (photo, i) => photo.rank ?? (i < 3 ? 'lead' : i < 8 ? 'support' : 'small');

const overlap = (a, b, gap = 0) => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) + gap;
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) + gap;
  return w > 0 && h > 0 ? w * h : 0;
};

// Every photo takes the best free place, the important ones first. text = the boxes to keep clear, the first
// of them being the text the photos are arranged around.
export function scatter(photos, aspect, text) {
  const [anchor] = text;
  const centre = { x: anchor.x + anchor.width / 2, y: anchor.y + anchor.height / 2 };
  const order = photos.map((photo, i) => ({ photo, i, rank: rankOf(photo, i) }))
    .sort((a, b) => RANKS[b.rank].area - RANKS[a.rank].area || a.i - b.i);
  const placed = [], result = [];
  // Weight on the left and right, above and below the text, to keep the whole thing balanced.
  const pull = { x: 0, y: 0 };

  for (const { photo, i, rank } of order) {
    const { area, ring } = RANKS[rank];
    const ratio = photo.width / photo.height, size = area * aspect;
    let width = Math.sqrt(size * ratio), height = width / ratio;
    const shrink = Math.min(1, (aspect * 0.8) / width, 0.62 / height);
    width *= shrink; height *= shrink;
    const reach = rank === 'lead' ? 0.02 : 0.22; // how much of it the screen edge may cut off
    let best = null;
    const columns = 56, rows = 36;
    // On a crowded screen a photo gets smaller until there is a free place for it.
    for (let tries = 0; tries < 12 && !(best?.blocked < 1e-9); tries++) {
    if (tries) { width *= 0.86; height *= 0.86; }
    best = null;
    for (let c = 0; c <= columns; c++) for (let r = 0; r <= rows; r++) {
      const x = -width * reach + ((aspect - width * (1 - 2 * reach)) * c) / columns;
      const y = -height * reach + ((1 - height * (1 - 2 * reach)) * r) / rows;
      const box = { x, y, width, height };
      let cost = hash(i * 97 + c, r) * 0.03, blocked = 0;
      for (const t of text) blocked += overlap(box, t, 0.035);
      for (const p of placed) {
        cost += overlap(box, p, 0.03) * 60; // some air between them
        if (overlap(box, p) / Math.min(width * height, p.width * p.height) > 0.06) blocked += 0.01;
      }
      // Not in a row with its equals.
      for (const p of placed) if (p.rank === rank) cost += Math.max(0, 0.09 - Math.abs(p.y + p.height / 2 - y - height / 2)) * 3;
      cost += blocked * 4000;
      // Distance from the edge of the text to the photo.
      const dx = Math.max(anchor.x - (x + width), x - (anchor.x + anchor.width), 0);
      const dy = Math.max(anchor.y - (y + height), y - (anchor.y + anchor.height), 0);
      cost += Math.abs(Math.hypot(dx, dy) - ring - 0.04) * (rank === 'lead' ? 2.2 : 1.2);
      if (rank === 'lead') {
        // Lines up with an edge of the text.
        const lines = [y - anchor.y, y + height - anchor.y - anchor.height, x - anchor.x, x + width - anchor.x - anchor.width];
        cost += Math.min(...lines.map(Math.abs), 0.12) * 2.5;
      }
      const cx = (x + width / 2 - centre.x) / aspect, cy = y + height / 2 - centre.y;
      cost += (Math.abs(pull.x + cx * size) + Math.abs(pull.y + cy * size) * 0.7) * (9 / aspect);
      if (!best || cost < best.cost) best = { cost, blocked, x, y, cx, cy };
    }
    }
    pull.x += best.cx * size; pull.y += best.cy * size;
    const box = { x: best.x, y: best.y, width, height, rank };
    placed.push(box);
    result[i] = box;
  }
  return result;
}

// --- founders ---
// Portrait and name of each founder, and where the letters stand. measure(text) = width of a word at size 1.
const STAGE = {
  wide: [
    { portrait: { x: 0.365, top: 0.235, height: 0.5, width: 0.25 }, capTop: 0.128 },
    { portrait: { x: 0.635, top: 0.345, height: 0.67, width: 0.29 }, baseline: 0.955 },
  ],
  tall: [
    { portrait: { x: 0.56, top: 0.165, height: 0.45, width: 0.82 }, capTop: 0.12 },
    { portrait: { x: 0.44, top: 0.13, height: 0.44, width: 0.78 }, baseline: 0.6 },
  ],
};
export const CAP = 0.7; // height of a capital, as a share of the letter size
const LIMIT = { wide: { most: 0.36, least: 0.2, two: 0.18 }, tall: { most: 0.2, least: 0.05, two: 0.085 } };

export function founderStage(founder, which, aspect, measure) {
  const kind = aspect < 1 ? 'tall' : 'wide', spot = STAGE[kind][which % 2], { most, least, two } = LIMIT[kind];
  const margin = kind === 'tall' ? 0.06 * aspect : 0.04 * aspect, room = aspect - margin * 2;
  const word = (founder.display ?? founder.name.split(' ')[0]).toUpperCase();
  const fits = (lines) => Math.min(...lines.map((line) => room / measure(line)));

  // One line, or two when the letters would get too small.
  let lines = [word], tooLong = false;
  if (fits(lines) < least) {
    const breaks = [...word.matchAll(/[ -]/g)].map(({ index }) => [word.slice(0, index + 1).trim(), word.slice(index + 1)]);
    if (breaks.length) lines = breaks.sort((a, b) => fits(b) - fits(a))[0];
    tooLong = fits(lines) < least * 0.85;
  }
  const size = Math.min(lines.length === 2 ? two : most, fits(lines));
  const lead = size * (CAP + 0.12);
  const first = spot.capTop !== undefined ? spot.capTop + size * CAP : spot.baseline - lead * (lines.length - 1);

  const p = spot.portrait, ratio = founder.portrait.width / founder.portrait.height;
  const height = Math.min(p.height, (p.width * aspect) / ratio), width = height * ratio;
  // The one that stands on the bottom keeps its foot in place, the hanging one its top.
  const top = spot.capTop !== undefined ? p.top : p.top + p.height - height;
  const portrait = { x: p.x * aspect - width / 2, y: top, width, height };

  const letters = [];
  lines.forEach((line, l) => {
    const chars = [...line], widths = chars.map(measure), sum = widths.reduce((a, b) => a + b, 0) * size;
    // Short names are spread out towards the full width.
    const gap = chars.length > 1 ? Math.min((room - sum) / (chars.length - 1), size * 0.3) : 0;
    const total = sum + gap * (chars.length - 1);
    let x = spot.capTop !== undefined ? margin : aspect - margin - total;
    chars.forEach((char, k) => {
      const w = widths[k] * size;
      if (char !== ' ') letters.push({ char, x, width: w, baseline: first + l * lead });
      x += w + gap;
    });
  });
  // Letters alternate in front of and behind the portrait, but one it would mostly hide always goes in front.
  let crossing = 0;
  letters.forEach((letter, k) => {
    const across = Math.min(letter.x + letter.width, portrait.x + width) - Math.max(letter.x, portrait.x);
    const down = Math.min(letter.baseline, portrait.y + height) - Math.max(letter.baseline - size * CAP, portrait.y);
    const covered = across > 0 && down > 0 ? (across * down) / (letter.width * size * CAP) : 0;
    letter.front = founder.front ? founder.front.includes(k) : covered > 0 && (crossing++ % 2 === 0 || covered > 0.6);
  });
  // J and Q reach below the line; whatever stands under the name makes room for them.
  const tail = /[JQ]/.test(lines.at(-1)) && spot.capTop !== undefined ? size * 0.16 : 0;
  return { portrait, letters, size, tooLong, tail };
}
