# About us section: design

Replaces the placeholder "Return by high water" section between the hero and Featured works.

> Update: the founders part is switched off for now, a new design for it comes later. The section is the mission alone.
>
> Update: the photos no longer stand still round the text. They fall in two columns beside it while the visitor scrolls;
> where this document describes fixed places for them, `CLAUDE.md` and `src/about/layout.js` are right.

## Why
Visitors have just met the club's mood in the hero. This section says who is behind it: what the club is for,
and the two people who founded it. It should feel as crafted as its neighbours, not like a template.

## Goals
- One pinned section. Vertical scrolling moves the content sideways: Mission, then Founders.
- Both existing torn transitions stay as they are: the hero tears away into it, Featured works tears in over it.
- Real photos of any shape, real names and texts can be dropped in through one content file.
- Room for a History part after Founders later, without rebuilding the section.

## Non-goals
- History / timeline (postponed by the user).
- Changes to the hero, Featured works or the designs page, apart from what the shared poster needs.

## What would make it a failure
- Photos competing with the text or with each other. Several small effects going off at once.
- Two "image next to text" cards. Text that moves while you read it. Cropped photos.
- Red, blue or any other flat colour on the section: it stays grey so the red after it still hits.

## Approaches considered
Sideways movement: **A. glide and settle (picked)**, content slides with the scroll, then holds while text reveals;
B. constant strip, simplest but text never rests; C. swap in place, dramatic but not a horizontal scroll.

Founders: **A. names as architecture (picked)**; B. one portrait sheet torn in two, less room for type;
C. faces inside giant initials, hard to recognise.

## Scroll
2 screens in total, on top of the one-screen tears at both ends (first plan was 3: too long for a club site).
Nobody should feel held here: reveals start on arrival, and scrolling on never waits for one to finish.

| Share | On screen |
|---|---|
| hero tear | Mission is already in place under the hero; its text reveals once the tear has passed it |
| 0-35% | Mission holds still |
| 35-55% | Glide: Mission leaves to the left, Founders arrive from the right |
| 55-100% | Founders hold still |
| Featured works tear | Founders stay in place while the red is painted over them |

The movement follows the scroll with the same damping as the rest of the site and runs backwards when scrolling up.
Text reveals play in their own time once their part settles, and reset when it has left the screen.

## Mission
The text is the anchor and the photos orbit it. It is not a paragraph with pictures strewn around.

```
ABOUT US                        [small]
   [  lead  ]
   [        ]    WE BUILD THINGS,      [support]
   [        ]    BREAK THEM, AND
 [small]         TEACH EACH OTHER       [   lead    ]
                 WHY.                   [           ]
    [support]
                 [   lead   ]   [support]     [small]
```

- **Text:** two or three sentences, about 35 words at most, set large in the title typeface, slightly off centre.
  It is the first thing read and the strongest contrast on the screen. "ABOUT US" top left stays small, and
  remains there through both parts.
- **Three ranks of photos**, so they do not compete:
  - 2-3 *lead* photos, large, closest to the text and lined up with its edges;
  - 3-5 *support* photos, clearly smaller, further out;
  - the rest *small*, at the outer edge, further back and paler.
  Rank follows the order in the list (first 3 lead, next 5 support); `rank` on a photo overrides it.
- **Placement** is calculated and always the same for the same photos and window. Photos sit on rings around the text, never
  on it, balanced left and right, with empty space kept on purpose. No photo covers another by more than a corner.
  Works for 5 to 14 photos; with few photos the small rank is simply empty.
- **Any photo shape.** Own proportions, never cropped. Within a rank, sizes are balanced by area.
- "Orbit" describes the composition. The photos only drift a little, they do not circle.
- At rest the photos are black and white ink. Hover, tap or keyboard focus: the poster wave, and colour soaks in.
- **In:** sentences rise word by word; near photos arrive faster than far ones.
- **Out:** a gust curls the photos and carries them off to the left, small ones first.

## Founders
One composition for both people, held together by type.

```
ABOUT US
 F I R S T N[#####]M E          founder · developer
            [#####]
   "short   [#####]    [######]
    note"              [######]    "short
                       [######]     note"
 co-founder · ceo   S E[######]O N D N A M E
```

- The first founder's name hangs from the top and their portrait hangs down from it. The second name stands on the
  bottom edge and their portrait rises from it.
- Names are close to screen-wide and fit themselves to their length. The giant word is the first name by default
  (`display` overrides it); the full name stands with the roles.
- Letters alternate in front of and behind the portrait where they overlap. This layering is what ties type and photo
  together and is not to be simplified away. It can be set per founder, so no letter has to cover a face.
- **Long names stay readable:** letters never get smaller than about a fifth of the screen height (a ninth of the
  width on phones). A name that does not fit breaks into two lines at a space or hyphen; if it has none, the console
  asks for a shorter `display`.
- Works best with cut-out portraits (transparent background). Ordinary photos also work: they appear as a sheet and
  the letters overlap its edges.
- **In:** the two names glide at different speeds and settle. Portraits print in: ink lines first, then full tone.
  Letters climb one after another, the roles are stamped, the note rises word by word.
- **Out:** none of its own. The red tears over it.

## Effects, in order of importance
The section must already look finished with only the first group. That is checked before the second group is started.

1. **Primary:** scroll-driven movement, text reveals, photo colour, portraits printing in, letters in front of and behind
   the portraits.
2. **Secondary:** one at a time, short, and only as an answer to something.
   - Weight: when the glide stops, photos overshoot and swing to rest, small ones faster.
   - Draught: hovering one photo makes its neighbours stir slightly.
   - Stamp: roles land slightly crooked, and the portrait shivers from the hit.
   - Loose type: big name letters tip a little as the cursor passes, then drop back.
3. **Optional**, not built yet; to be decided after seeing the section.
   - Bump: now and then a drifting stone nudges a photo and leaves a ripple.
   - Living ink: on hover a portrait's lines redraw a few times a second.

Dropped: "ABOUT US" leaning with the scroll speed.

Rules: groups 2 and 3 each have a switch in one settings object. They may only change values the scene already
uses (position, angle, wave), with no extra drawing passes, textures or canvases. They pause during the glide, except Weight,
which follows it. They switch off when the automatic quality has had to lower the render size, and with reduced motion.

## Phones, reduced motion, no WebGL2
- Phones: the same sideways scroll. The photo field may be wider than the screen. The founders follow one another, each
  with the name across the full width, the portrait below it and the note under that.
- Reduced motion or no WebGL2: an ordinary vertical page with the same content, plain images and the still torn edges.
- All text is real page text for screen readers and search, including the names drawn in the scene.

## Content
`src/content/about.js`: title, mission sentences, photos `{ url, alt, width, height, rank? }`, founders
`{ name, display?, roles, note, portrait, front? }`. Placeholders until the real ones come: public domain photos in mixed
proportions, and drawn silhouettes for the founders rather than some real person's face.

## Constraints
- Stack and ink shader as they are; no new dependencies. Colours: the hero's grey, ink and paper.
- The hero and Featured works must look exactly as before.
- Every added canvas costs graphics power, and frame rates on the user's machine already vary a lot. The section
  draws only while visible, and uses the hero's automatic quality control (`src/quality.js`).

## Left to the builder (my calls)
- Own folder `src/about/`, own canvas and scene, like Featured works. Layout as pure maths with unit tests.
- `src/posters/poster.js` learns to take any width and height; existing posters must stay pixel-identical.
- Paragraph, roles and notes are HTML moved along with the scene; giant names are drawn in the scene, because letters
  have to pass behind and in front of the portraits.
- The parts are a list with a length each, so History can be added as a third entry.
- `#end` becomes the About section; it is exactly one screen high, and `#hold` grows by the length of the parts.
- Build order: composition and primary effects, look at it, then secondary ones one by one.
- Exact timings and strengths are tuned by eye.

## Done when
Seen in the browser at rest, mid-glide and in both tears, on desktop and phone; tried with 5 and 14 photos of mixed
shapes and with a short and a long name; still convincing with groups 2 and 3 switched off; frame rate compared with
and without them; reduced motion and no WebGL2 checked; hero and Featured works unchanged; all
existing checks pass.
