// The designs page: every poster with its credits, newest first. Shaped like DesignArchivePage in the main site.
//
// PLACEHOLDER: the 24 stand-in posters of the landing page repeat up to 200, with made-up credits, so the
// page can be tried at its real size. Replace `volumes` with the real list; ids must be unique.
import { works } from './works.js';

const YEARS = ['2026', '2025', '2024', '2023', '2022'];
const TOOLS = [['Figma'], ['Photoshop', 'Lightroom'], ['Illustrator'], ['Figma', 'Blender'], ['InDesign']];
const SUMMARIES = [
  'Placeholder credit. One image, one line of copy, and the date set large enough to read from across the corridor.',
  'Placeholder credit. Printed for the notice boards, then cut down for stories.',
  'Placeholder credit. The mark, the palette and every screen of the event grew out of this sheet.',
  'Placeholder credit. A study built from one repeated shape, tested at every size.',
];
const { items } = works.designs;
const TOTAL = 200;

export const designArchive = {
  title: 'Designs',
  intro: works.designs.line,
  back: { label: 'Back to featured works', href: '/#designs' },
  labels: { more: 'Load more', of: 'of', designer: 'Designer', year: 'Year', tools: 'Tools', viewFull: 'View full', close: 'Close' },
  volumes: Array.from({ length: TOTAL }, (_, i) => ({
    ...items[i % items.length],
    id: `poster-${String(i + 1).padStart(2, '0')}`,
    designer: 'Design team',
    year: YEARS[Math.floor((i / TOTAL) * YEARS.length)],
    tools: TOOLS[i % TOOLS.length],
    summary: SUMMARIES[(i * 3) % SUMMARIES.length],
  })),
};
