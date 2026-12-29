# Featured works plan

Spec: `docs/superpowers/specs/2026-12-29-featured-works-design.md`. Built in one session, in this order.

1. **Hero.** No visual change; its loop pauses when covered. Section colours live in `src/works/works.css`.
2. **Content.** 24 posters in `public/works/`, copy and sources in `src/content/works.js`.
3. **Layout maths.** `src/works/layout.js`: `cardPose(i, progress, time, view)` -> position, quaternion, bend,
   colour. Pure functions, tested in `scripts/layout.test.mjs` (`node --test`): finite everywhere, no jumps
   between frames, wall cards never overlap, settled wall does not depend on time.
4. **Cards.** `src/works/cards.js`: bent slab geometry, ink-to-colour shader, shadows, wall shadow catcher.
   The hatching function is exported from `ink/material.js` so both scenes draw the same lines.
5. **Section.** `src/works/index.js`: canvas, scroll, title, rocks, slivers, hover, focus, text, torn edge.
6. **Page.** `gallery/designs/index.html` and `vite.config.js` with both pages as build inputs.
7. **Checks.** Screenshots through the section, hover, back navigation, phone, reduced motion, no WebGL2,
   hero before and after, production build.

Review focus: loading the page part-way down; jumping straight to the end; resizing on the wall; hovering
while still scrolling; a poster image that fails to load.
