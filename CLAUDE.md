# Scroll-driven ink-style 3D prototype

Started as a handoff from a claude.ai chat. The prototype now exists; see "Status" for what is done.

## Goal
Build a working prototype of a scroll-driven WebGL scene with a hand-inked look, for my own website.
Get the EFFECT working first with simple stand-in art. I will then redesign each component myself and
swap them in one at a time. So every art piece must be replaceable on its own.

- Reference for motion and timing only: `reference/*.jpg` (frames from a 19 s, 1880x938 screen recording
  of santionispirits.com, read left to right, top to bottom). Background article:
  https://lbbonline.com/news/the-notturno-experience-how-we-built-santioni-spirits-launch
- Only this one section is wanted, not the site's story, characters or audio.
- It's okay to copy the artwork, title lettering, logo or text. It's not a typo for "not okay".

## What the effect does
| Scroll | On screen |
|---|---|
| 0-25% | Big title in the 3D scene, rocks tumbling in front of it, top of the stone ring at the bottom edge |
| 25-50% | Camera descends, title leaves the top, ring and pillars are revealed with real perspective change |
| 50-75% | Settles behind the entity in the centre; its hoodie keeps flowing even when scrolling stops |
| 75-90% | Drops past the rough front face of the ground, which sinks into black, while the next section is painted over it from below behind the moving torn edge |
| 90-100% | The tear reaches the top and leaves About us, which stays in place |

Always on: slow rock rotation, diagonal particles, wind in the hoodie, mouse parallax.

## Decisions made
- Real-time 3D, not layered images or a video.
- The ink look comes from a shader, NOT from textures. Models stay plain and untextured.
  One exception: the print on the back of the hoodie.
- The scene may look like the reference for now. It gets moved away from it later, step by step.
- Hero: only a little colour. So far just the stone; character, sky, stars and About us stay black, white and grey.
- If you disagree, or want to change or add something that was not asked for, stop and ask first.
- Stack: Vite + Three.js with a hand-written damped scroll value (no GSAP or Lenis). Versions are pinned.

## Current scene (generated stand-ins)
- Sky: near-black with plain white stars, no planets, no glow, no twinkling (`stars` in `config.js`). Drawn in the outline
  pass (`ink/pipeline.js`), infinitely far away: stars turn with the camera but do not move with it. Dark pieces get a
  pale outline where they stand in front of the sky.
- Stone colours, set by the user: `STONE` (pillars, ring, rocks) and `PAVING` (steps, floor, ground) in `config.js`, each a
  flat `color` and a flat `shade` with a hard edge. The shade reuses the hatching's darkness value and starts just before
  the hatching. No gradients, textures, stains or cracks. Ink lines keep their colour. The title is pale (`colors.title`) so it reads on the dark sky.
- Three thick weathered pillars each side of a wide gap, one curved row only, carrying a broken stone ring.
- A round platform under the pillars, on the ring's circle, that ends behind them in open sky. Its curved steps with dense
  short dashes lead down to the entity in the middle, on a front ground whose face follows `reference/detail-4.jpg`: broad worn
  blocks with a stepped lip, even unbroken vertical lines that bend with the relief, a few black hollows low down,
  long tapers into solid black. The platform is thin (`GROUND_HEIGHT`, 1.25 units) with a rough lower edge and a plain black
  underside; below it is a dark gap, then the torn edge, so the end section reads as lying below the platform. The face uses `steady` (material.js): its
  lines are set by the `tone` attribute alone, not by light, because lighting made it blotchy.
- Chiselled rocks in the air (these replaced the books) and thin black and white slivers as particles.
- The entity, centred, seen from behind, long-legged and about 5.8 units tall (`entity-reference.png` was the
  starting point): dark creased trousers, white sneakers with black soles, plain white outlined head and
  arms, both hands in the trouser pockets, pale belt with dark loops (seen from low camera
  positions). White hair that sits and blows like `hair-2.jpg`, mirrored (approved):
  top gathered to one point at the back with lines converging on it, left side hugging the head and curving in towards the neck, everything
  streaming right with curling tips. This sideways flow is on purpose, although the hoodie's wind blows at the viewer.
  It ends where the hood starts and runs down inside it, so the neck never shows; a few short locks
  spill over the hood rim. Shoulder length, broad locks and
  hair spreading evenly to both sides were rejected.
  No glow, halo or reaching arm: tried and removed, the look should stay clean.
- Black hip-length hoodie with white fold lines, a normal-sized hood worn down, draped on the shoulders with
  the arms out of empty sleeves that grow out of the shoulders and fly with open cuffs. Wind comes through the gap between the pillars
  straight at the viewer. The back stays calm so the print can be read; hem, sides, sleeves and hair move.
  `garp-coat.jpg` is the reference for how it flows only, never for the character.
- One cloth texture for the whole hoodie: solid black with a few loose clusters of white strokes, which also
  cross the print (`DARK_PIECE` in `ink/material.js`). Keep the strokes sparse and thin, also on the
  ribbed hem and cuffs.
- `slots.hoodie.hood`: 'down' (default) or 'up', an alternative without visible hair. `?hood=up` compares.
- The print is the real hoodie's design: `hoodie-reference.png`, scaled down to `public/hoodie-print.png`,
  placed with `slots.hoodie.print` in `config.js`.
- Particles stay diagonal on purpose, even though the wind blows at the viewer.
- Title ("The Drowned Library") is a placeholder from the first version.

## About us section (between the hero and Featured works)
Design: `docs/superpowers/specs/2026-12-29-about-us-design.md`. Only the mission for now. The founders part is
  built but switched off (commented out in `content/about.js`): the user wants a nicer design for it later. History also comes later.
- One pinned screen (`#end` inside `#hold`), 70vh of scrolling (`--about-scroll` in `works.css`). With more than one part, scrolling
  moves it sideways and holds still on each (`PARTS`).
- Hero colours only: grey, ink, paper. Colour appears only inside a touched photo or portrait.
- `src/content/about.js`: all text, photos (any shape, never cropped) and founders. All placeholders for now.
- `src/about/layout.js`: scroll shares (`PARTS`), the falling photos, founders' names and letters; pure maths,
  tested. `type.js` the giant letters behind and in front of the portraits, `index.js` scene, scroll and hover.
- The mission text is the anchor; photos have three ranks (lead, support, small). Keep the text the strongest thing.
- The photos fall while the visitor scrolls, from the hero's tear until the red covers them (`columns`, `fallen` in `layout.js`, speed `SPEED`):
  in two endless columns beside the text, tumbling at the top and bottom edge and flat in the middle. The user rejected still photos, and photos
  cut off by the screen edge. On phones they pass behind the text and dissolve there. The heading sits above the text, clear of the columns.
- Small effects (`EXTRAS` in `index.js`) are secondary: the section must look finished with `?effects=off`.
- With reduced motion or no WebGL2 it is an ordinary page.
- `node scripts/about-check.mjs` checks it on the dev server, also with 5 and 14 photos and long and short names.

## Featured works section
Design: `docs/superpowers/specs/2026-12-29-featured-works-design.md`. Order of chapters: Designs (done), Projects (done, without case studies), Media (done).
- Scroll: painted in over the hero's last screen, which stays pinned -> title among loose posters -> turning ring -> tilted wall with text and button.
- Own colours: red, paper, ink, blue as the one accent, set at the top of `src/works/works.css`. Never in the hero.
- `src/content/works.js`: all text, posters and links. The posters are public domain placeholders.
- `src/works/layout.js`: where each poster is (timing, ring, wall); pure maths, `npm test` checks it.
- `src/posters/`: the reusable poster (`poster.js`: bend, wave, breeze, unroll, caption tag, any size, cut-outs, ink version of photographs) and the wall's shadows,
  used by the tilted wall and by the designs page.
- `src/ink/wipe.js`: the moving torn edge, used four times: hero -> end section (drawn on the hero's canvas, which lies on top
  and is torn away), end section -> Featured works, Designs wall -> Projects (torn away like the hero), and Projects -> Media (painted in, `src/media/film.js`). `src/works/torn.js` is its still version for reduced motion
  and no WebGL2.
- `src/works/index.js` scroll, hover, render loop and the handover to the designs page.
- Own canvas and scene, sharing the ink shader. The hero stops drawing while it is covered.
- Designs page (`gallery/designs/`, design in `docs/superpowers/specs/2026-12-29-designs-page-design.md`): `src/gallery/`,
  text and posters in `src/content/designs.js` (200 placeholders). From the landing page it opens in place: the
  wall straightens, and the two pages swap in the document so there is only ever the browser's own scrollbar.
  Opened directly, the posters blow in. New pages must be added to `vite.config.js`.
- `node scripts/gallery-check.mjs [url] [0,1,...]` checks the designs page, all of it or some parts.
- `node scripts/works-shots.mjs` takes screenshots, `node scripts/works-check.mjs` checks hover, back, phone,
  reduced motion and no WebGL2. Set `BROWSER=/usr/bin/brave` where Chrome is not installed.

## Projects section (after the Designs wall)
Reference: lusion.co, for the cards and their motion only, never the look. Approved in chat, no design doc.
- Grey like About us (`--accent`), so the page runs grey, red, grey. Colour comes from the screenshots, the tech labels and the button's blue hover.
- Tech labels take ten paper colours in turn (`labelColours` in `content/projects.js`); colouring by kind repeated too much and was rejected.
- `src/content/projects.js`: all text, tech stacks and pictures (16:9, 1600 x 900, `public/projects/`). The four projects are invented
  placeholders. `href: null` = the button shows but does nothing; with an `href` the whole card becomes the link.
- `#projects-hold` keeps the section in place under the Designs wall while that is torn away (150vh, the same in `works/layout.js`,
  `works.css` and `projects.css`). `#works` progress runs from 1 to `TEAR_END` during the tear.
- `src/projects/`: `list.js` builds the page (heading, cards, labels) as ordinary HTML; `scene.js` draws each picture over its place in it;
  `index.js` is the landing page's section, `page.js` the page on its own. In `scene.js`, the canvas travels with the page
  and is moved back into the window every frame, so text and pictures never drift apart. `motion.js`: lean, spring, focus pull; pure maths, tested.
- Each picture is uncovered from the bottom up behind its own torn ink edge while it zooms out inside its frame (`unveil`, `zoom` in
  `posters/poster.js`), first as an ink print, then colour soaks in. They lean at the top and bottom of the screen. Hover: arrow, spring, focus pull.
- With reduced motion or no WebGL2 it is an ordinary page.
- `node scripts/projects-check.mjs` checks it, `node scripts/projects-shots.mjs` takes screenshots.
- Page with all projects (`gallery/projects/`, 12 placeholders; the landing page shows the first `featured`). From the landing page it opens in
  place: the section itself becomes the page (`is-page`), the rest of the landing page is hidden (`on-projects` on `<html>`), and the
  scroll position is corrected so that the cards on screen do not move. "Continue to scroll" after the last project leads to where the
  section ends on the landing page (`#projects-end`). Going back covers the pictures and uncovers them again.
- `node scripts/projects-page-check.mjs` checks that page.
- Next: the case studies.

## Media section (after Projects, the page's end)
Reference: droolvisuals.com, for the full-screen film with still words over it only. Approved in chat, no design doc.
- `src/content/media.js`: all text, links and the film. Placeholders: stock clips from Mixkit (Stock Video Free License only, never
  the Restricted one), the quote, the paragraph, and the Instagram and YouTube links. No page of its own: the two buttons lead there.
- The film sells the work, so the title stays small. Only the paragraph and the buttons lie on paper; the title and quote lie on the film,
  darkened behind them in the shader.
- The last screen of Projects is held in place (`is-under`) while Media is painted over it. Scroll lengths: `src/media/layout.js`, the same in `media.css`.
- `src/media/film.js` draws the film: ink print first, colour soaks in once it is painted. `index.js`: words, scroll, pause button.
  It plays only while on screen. Projects stops drawing once covered (`is-covered`).
- With reduced motion it is a still picture with a play button; without WebGL2 an ordinary page with the film.
- Test browsers without a window crash on hardware video decoding here, so every script passes `--disable-accelerated-video-decode`.
- `node scripts/media-check.mjs` checks it, `node scripts/media-shots.mjs` takes screenshots.

## Architecture
- `src/config.js`: the only file needed for art changes. Colours, title text, camera keyframes, ink
  and particle settings, and one entry per slot: `pillar, ring, steps, ground, figure, hoodie, debris`, each
  with `{ model, height, color, positions }`, plus optional `lineColor` (light lines on a dark piece) and `spin`.
- `src/slots/standins.js` (and `hoodie.js`): one builder per slot, returning a list of parts
  `{ geometry, ... }`; the options are listed at the top of the file. `slots/index.js` turns them into
  InstancedMeshes. When `model` is set it should load the GLB, drop its textures, centre it, sit it on y=0
  and scale it to `height` (not built yet).
- `src/ink/`: `material.js` hatching, `pipeline.js` outlines + downscale, `uniforms.js` shared values.
- `src/main.js` scroll, wind and render loop; `cameraPath.js`; `parallax.js`; `title.js`; `particles.js`; `panel.js`.
- Fixed full-screen canvas behind a ~500vh scroll section; scroll progress 0-1 drives position and look-at.

## Ink shader
1. Scene pass to two targets (MRT): (a) colour with hatching, alpha = kind of piece (1 paper, 0.5 dark, 0.75 dark without
   inner lines, 0.9 paper with a thinner outline, used for the hair), (b) view normal + 1/depth (0 = sky).
2. Hatching in the material: lambert + shadow map -> darkness. Light = bare paper, mid = thin parallel
   lines, dark = thicker lines, darkest = solid black. Lines over the slot's flat colour.
3. Hatching is anchored to the object, so it never slides with the camera: a `hatch` attribute where the
   geometry has one, otherwise triplanar. Line spacing comes from screen-space derivatives and blends
   between two levels, so density stays even at any distance.
4. Wobble and break lines with noise.
5. Outline pass: second difference of 1/depth (zero on any flat surface) + normal differences, fading
   normal lines with distance. Lines inside dark pieces are drawn pale.
6. The torn wipe (`wipe.js`) is drawn on the finished frame. `#hold` in `index.html` keeps the end section in place
   under it. With reduced motion the section scrolls in as before, with the still edge from `src/tornEdge.js`.

Tuning panel (add `?debug` to the URL): line spacing, thickness, wobble, outline width, shadow threshold, plus a grey-model toggle
and a "copy settings" button that outputs values for `config.js`.

## Performance
- About 192k triangles in the scene. Do not add detail smaller than a pixel; check with the counter in `?debug`.
- `src/quality.js`: caps the number of rendered pixels, then lowers the render size when frames are slow and raises it again later
  (`size` in `?debug`). `?quality=full` switches that off, for screenshots and measuring.
- Weak devices (guessed from graphics chip, memory and cores) start at 67% size with shadows every 4th frame.
  `?quality=low` shows that version on any computer.
- Hoodie, sleeves and hair are moved by the graphics card: a part's `motion` holds the GLSL (`moveVertex`), used for both
  the picture and the shadow. JavaScript only works out the middle line of each sleeve. Wind speeds in those
  formulas must be multiples of 0.1 (`WIND_LOOP` in `geometry.js`).
- All shaders are prepared before the first picture (`main.js`), so nothing freezes when the entity comes into view.
- Shadows are redrawn every 2nd frame or less. Cloth and hair move only while on screen. Nothing is
  drawn once the end section covers the screen, or with reduced motion while nothing changes.
- Head and neck are not modelled, because hair or hood always cover them.
- Touch devices: half the particles, smaller shadow map. Narrow screens: wider view, title scaled to fit.

## Also required
- Portrait phones: refit camera and title. Cap pixel ratio at 1.5 and halve particles on mobile.
- `prefers-reduced-motion`: no ambient motion. Clear message if WebGL2 is missing.
- Fabric: subdivided sheet, layered sine waves, still at the shoulders, strongest at the free edge. Scrolling
  adds a gust.

## Status
Done: scroll camera, About us (mission), ink shader + tuning panel, pillars, rocks, particles, entity, hoodie with print (approved),
hair (approved), torn edge, mouse parallax (`camera.parallax` in `config.js`; mouse only; the camera
slides far and turns partly back to the entity; the user wants it clearly strong), Featured works opening, Designs, Projects with its page, and Media.

## Order of work
1. Ground face: the user still does not like it, ask what is wrong and rework it.
2. Fix weak spots: placeholder title.
3. Move the design away from the reference, one piece at a time.
4. Small touches of colour.
5. Still open from the first plan: GLB slot loading. Not tested yet: Safari and real phones.

After each step, run it in a browser, take screenshots at 0, 25, 50, 75, 90 and 100% scroll, look at
them, and fix what is wrong before reporting.
`npm run dev` starts the site, `npm run shots` takes the screenshots, `python scripts/sheet.py` puts them on
one sheet, `node scripts/motion.mjs` checks ambient motion, scroll motion and reduced motion
(`python scripts/motion-sheet.py` puts close-ups of the figure on one sheet).
