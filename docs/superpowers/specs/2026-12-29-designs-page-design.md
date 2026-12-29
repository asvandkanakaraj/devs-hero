# Designs page

Status: approved 29 Dec 2026. Branch: `featured-works`. Follows `2026-12-29-featured-works-design.md`.

## Why
Browsing 200+ posters should feel like standing at the club's wall, in the same inked world as the landing page.

## Decided
- **Arriving:** the landing page's tilted wall swings round to face you, its posters slide into rows of four and
  get pinned. Then DESIGNS and the short line are revealed. Going back plays it in reverse.
  A direct visit has no wall to start from, so the posters blow in from the side.
- **Wall:** four in a row (two on phones), one pin at the top of each, a light breeze that moves the bottom edge most.
  Slivers and stones as on the landing page.
- **Caption:** a torn paper tag over the bottom corner with title and year. It moves with the poster.
- **Load more:** 24 at a time. New posters hang rolled up and drop open as they come into view.
- **Back:** a plain arrow at the start of the page.
- **Opening a poster:** it comes off its pin and forward, the wall blurs and dims, and the credits are revealed:
  title, designer, year, tools, summary. Buttons: View full, Close. Escape and a click outside also close.

## Approaches considered for the handover
1. **Same document, URL changed with the History API (picked).** No cut, and the landing page keeps its place.
2. Two documents with matching first and last frames: shows a gap while the second page loads its scene.
3. One big scene for both: ties the two pages together and makes each harder to change.

## Limits
Only posters near the screen are drawn and keep their picture in memory. Without WebGL2 the page is a plain grid;
with reduced motion everything is simply in place.

## Placeholders
The 24 stand-in posters repeat up to 200, with made-up credits, in `src/content/designs.js`. The fields match
`DesignVolume` in the main site.
