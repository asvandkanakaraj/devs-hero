# Featured works: opening and Designs section

Status: approved 29 Dec 2026. Branch: `featured-works`.

## Why
Show what the club can make. Reading the posters matters more than the effect.

## What happens on screen
The wind that moves the figure's hoodie has torn the club's posters loose.

| Section scroll | On screen |
|---|---|
| Enter | The hero's end block stays pinned while the red section is painted over it behind a torn paper edge that keeps moving, with pieces coming loose ahead of it |
| 0-25% | "FEATURED WORKS" in Gloock, bent posters floating in front of and behind it, rocks and slivers |
| 25-50% | Title leaves the top, posters gather into a turning ring |
| 50-80% | The ring opens from one side, posters peel off into a tilted wall on the left |
| 80-100% | Wall holds still, text and "Explore more" arrive on the right |

- Posters fly as black and white ink prints. Their real colour soaks in as they settle.
- About three posters across on the wall, running off the screen edges.
- Hover, keyboard focus or tap: the poster rises slowly towards the viewer, keeping the wall's tilt.
- Everything runs backwards when scrolling up. Going back from the designs page returns to the wall.
- Phones: wall on top, text below. Reduced motion: wall already settled. No WebGL2: a plain poster grid.

## Palette (from santionispirits.com)
Featured works only: red `#a7131b`, paper `#f5f5f3`, ink `#111111`, blue `#5fa9c6` as the one accent.
The hero keeps its black, white and grey. The torn edge is where the two meet.

## Approaches considered
1. **Separate canvas and scene, reusing the ink shader (picked).** The hero stays untouched and pauses when covered.
2. One shared canvas: saves a WebGL context, but ties the new section to the hero's camera and scroll.
3. CSS 3D cards: simple, but no ink outlines, bending or hatched shadows.

## Non-goals this round
Projects and Media sections and their pages; real club posters; moving to Next.js.

## Content
All copy and images live in `src/content/works.js`, shaped like `HomeFeaturedWorks` in the main site.
Placeholder art is public-domain posters from Wikimedia Commons, with sources in that file.
