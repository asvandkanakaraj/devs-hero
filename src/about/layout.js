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
// They fall while the visitor scrolls, in columns beside the text. area: share of the screen one photo covers.
// z: depth in the scene.
export const RANKS = {
  lead: { area: 0.072, z: 0.8 },
  support: { area: 0.04, z: -0.6 },
  small: { area: 0.02, z: -2 },
};
const rankOf = (photo, i) => photo.rank ?? (i < 3 ? 'lead' : i < 8 ? 'support' : 'small');
const AIR = 0.09; // least space between two photos of a column
const EDGE = 0.03; // and beside the text and the edges of the screen

// Gives every photo its column. text = the box to keep clear. Each column is a loop: a photo that has left at the
// bottom comes in again at the top, but only after it is out of sight.
export function columns(photos, aspect, text) {
  const left = text.x - EDGE * 2, right = aspect - text.x - text.width - EDGE * 2;
  // Without room beside the text (phones) two columns fill the screen and the photos pass behind the text.
  const beside = Math.min(left, right) > 0.3;
  const lanes = beside
    ? [{ x: EDGE, width: left }, { x: text.x + text.width + EDGE, width: right }]
    : [{ x: EDGE, width: aspect / 2 - EDGE * 1.5 }, { x: aspect / 2 + EDGE / 2, width: aspect / 2 - EDGE * 1.5 }];
  lanes.forEach((lane) => Object.assign(lane, { list: [], sum: 0 }));
  const sized = photos.map((photo, i) => {
    const rank = rankOf(photo, i), ratio = photo.width / photo.height;
    const width = Math.sqrt(RANKS[rank].area * aspect * ratio);
    return { i, rank, ratio, width, height: width / ratio };
  });
  // The large ones first, each to the column with less in it.
  for (const photo of [...sized].sort((a, b) => b.width * b.height - a.width * a.height || a.i - b.i)) {
    const lane = lanes[0].sum <= lanes[1].sum ? lanes[0] : lanes[1];
    const shrink = Math.min(1, lane.width / photo.width, (beside ? 0.6 : 0.24) / photo.height);
    photo.width *= shrink; photo.height *= shrink;
    lane.list.push(photo);
    lane.sum += photo.height;
  }
  const result = [];
  lanes.forEach((lane, l) => {
    const { list, sum } = lane, tallest = Math.max(0, ...list.map((p) => p.height));
    const loop = Math.max(sum + list.length * AIR, 1.3 + tallest), air = (loop - sum) / Math.max(list.length, 1);
    let y = l * 0.23;
    list.sort((a, b) => hash(a.i, 11) - hash(b.i, 11)).forEach(({ i, rank, width, height }) => {
      result[i] = { rank, width, height, x: lane.x + (lane.width - width) * hash(i, 12), start: y, loop, above: tallest + 0.06, beside, pace: l ? 1.14 : 1 };
      y += height + air;
    });
  });
  return result;
}

// Top edge of a photo after `screens` of scrolling: from just above the screen to below it, over and over.
const SPEED = 0.58;
export function fallen(spot, screens) {
  const way = spot.start + screens * SPEED * spot.pace;
  return way - Math.floor(way / spot.loop) * spot.loop - spot.above;
}
// 0 in the middle of the screen, where a photo lies flat, 1 at the top and bottom edge, where it tumbles.
export const tumble = (middle) => smooth(clamp((Math.abs(middle - 0.5) - 0.16) / 0.5, 0, 1));
// How much of a photo is left as it passes behind the text: `above` counts down on the way in, `below` up on the way out.
// The ragged edge runs ahead of the count, so the last part only appears once the photo is well clear of the text.
const shownOf = (share, height) => (share < 1 ? 0.6 * Math.max(share, 0) : Math.min(1, 0.6 + (0.4 * (share - 1) * height) / 0.07));
export function passing({ height }, y, text) {
  const top = text.y - EDGE, bottom = text.y + text.height + EDGE;
  if (y + height / 2 < (top + bottom) / 2) return { above: shownOf((top - y) / height, height), below: 1 };
  return { above: 1, below: shownOf((y + height - bottom) / height, height) };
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
