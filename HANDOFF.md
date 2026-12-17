# Women's Goalkeeper Hall of Fame

This is a static site for the Women's Goalkeeper Hall of Fame: 36 inductees, one a year, from Annie Hastie in 1990 through Hedvig Lindahl in 2025. It is meant to be handed to someone who does not have the machine it was built on. Everything needed is in this folder. The only outside pieces are public npm packages, pinned in `package-lock.json`.

Three views, switched by the hash in the URL (the world map is no longer a tab; it is an exhibit inside the hall):

- `#/hall` — first-person walk through a winding gallery
- `#/timeline` — one stop per year, 1990–2025
- `#/cards` — the real card fronts, which flip to the real backs, with country, caps, weighted cap total, accomplishments, and a bio link

Sort and filter live on the card grid (country, era, caps, WCT). One JSON file feeds every view.

## Design rules

Keep the hall looking like a printed card on a museum wall.

- Palette is cream, tan, and orange. Type is Teko for headings and Montserrat for body text. Those faces are loaded from `@fontsource`, not from a remote stylesheet.
- Flat color. Hall meshes use `MeshBasicMaterial`, so the walls stay cream instead of going gray under a light.
- No banners, no pennants, no ornate gold serif, no human figures drawn into the hall. The only people are the ones already printed on the card images.
- Do not chase an "AI" look: no gradients-for-their-own-sake, no glass, no decorative frames beyond the simple black rule already on the signs.

## Names that must not appear in the running site

Do not show "Bill Reno" or "Everybody Soccer" anywhere a visitor can see or a crawler can read. That includes the header, footer, page title, meta description, signs, watermarks, button labels, and credit lines. There is no quiet credit line.

The only exception is the card JPEGs already in `public/cards/`. Those pixels stay as they are. Do not redraw or edit them to scrub marks that are printed on the cards.

Bio links still go to the four bio pages listed below. The visible words are "Full bio". Do not print the domain next to the link.

`src/data/inductees.json` keeps a `source` URL and each inductee's `bioUrl`. Those are data, not labels. Do not render `source` in the UI.

## Squarespace

Only Billy edits Squarespace and everybodysoccer.com. Do not log in, edit, or publish that site. Publishing this static app on its own host is fine. Billy pastes the iframe himself.

## Folder structure

```
index.html                 page shell and meta description
package.json
package-lock.json          pinned public packages; commit this
vite.config.ts             base is "./" so the build works as plain files
tsconfig.json
public/favicon.svg
public/cards/              ES-HOF-01.jpg … ES-HOF-36.jpg and the backs ES-HOF-01b.jpg … ES-HOF-36b.jpg
src/main.ts                header and hash router
src/style.css
src/hall.ts                the walkable gallery
src/map.ts
src/timeline.ts
src/cards.ts               grid, sort, filter
src/overlay.ts             the shared card reader
src/data.ts                types, card paths, flags
src/data/inductees.json    the only file of inductee facts
```

Card number is the induction year minus 1989. 1990 is `ES-HOF-01`. Fronts and backs are 700×954.

`src/data.ts` imports one flag SVG per country from `flag-icons`. A new country needs both a `countries` entry in the JSON and a new import in that file. England uses `gb-eng` and map id 826, drawn on the United Kingdom. Ireland is 372 and is its own country.

## Install, run, build, deploy

Node 20 or newer.

```bash
npm ci
npm run dev        # http://127.0.0.1:5173
npm run build      # tsc and vite; output is dist/
npm run preview    # serves dist/
```

`npm ci` installs the exact versions in the lockfile. Do not point the app at a private registry or a path outside this folder.

Deploy: `npm run build`, then push the contents of `dist/` plus an empty `.nojekyll` to the root of the `gh-pages` branch (GitHub Pages serves it at https://billreno.github.io/gkhof/). Pages is enabled with source `gh-pages` / . Do not use the unused `gkhof-site` repo.

`dist/` is the site. Upload its contents to any static host. Routes are hash URLs, so the host does not need a fallback rewrite. The site does not send `X-Frame-Options` or a frame-ancestors policy. Do not add one if the page is going to be embedded.

A host that forbids framing cannot be the iframe source. Grok Build's hosting does that on every page. Use that address as a link. For the embed, use a copy of `dist/` on a host Billy controls that allows framing.

```html
<iframe
  src="https://YOUR-HOST/"
  title="Women's Goalkeeper Hall of Fame"
  style="width: 100%; height: 720px; border: 0;"
  allow="pointerlock; fullscreen"
></iframe>
```

`allow="pointerlock; fullscreen"` is required. Desktop look-around is pointer lock, and without that token the browser will not lock the pointer inside a frame. Replace `https://YOUR-HOST/` with the static host. Billy adds this to Squarespace himself.

## Controls

Desktop and laptop:

- W forward, S back, A strafe left, D strafe right
- Q yaw left, E yaw right
- Arrow keys do the same as W A S D
- Click the hall to look with the mouse (pointer lock). Click again, while locked, to open the card in the center of the view
- A key cluster sits at the lower left: Q W E on the top row, A S D below, each with a label. It fades out and is removed the first time Q or E is pressed. E does not open a card

Phone and tablet (`pointer: coarse`):

- Drag on the view to look
- A six-button pad at the lower right. Top row: turn left, forward, turn right. Bottom row: step left, back, step right
- Hold a button to keep moving. The buttons are about 64px
- Tap a card to open it
- The desktop key cluster is hidden

Walking speed is about 4.2 m/s. Turn speed is about 1.7 rad/s. The player is blocked by the walls, the ends of the gallery, and the two lobby plaques.

## Add an inductee and a card

1. Copy the last object in `src/data/inductees.json`. Set `year`, `name`, `country`, `caps`, `wct`, `estimate`, `accomplishments`, `bio`, `bioUrl`, and `cardStatus`.
2. `bioUrl` is one of these four pages, the same ones the Hall of Fame table uses:
   - 1990–1999: `https://everybodysoccer.com/even-the-goalkeepers-like-to/2020/6/12/womens-goalkeeper-hall-of-fame-bios-1990-1999`
   - 2000–2009: `https://everybodysoccer.com/even-the-goalkeepers-like-to/2020/6/12/womens-goalkeeper-hall-of-fame-bios-2000-2009`
   - 2010–2019: `https://everybodysoccer.com/even-the-goalkeepers-like-to/womens-goalkeeper-hall-of-fame-bios-2010-2019`
   - 2020 onward: `https://everybodysoccer.com/even-the-goalkeepers-like-to/2020/12/31/womens-goalkeeper-hall-of-fame-bios-2020`
3. The index page for the table is `https://everybodysoccer.com/even-the-goalkeepers-like-to/2020/6/12/goalkeeper-hall-of-fame`. That URL is the JSON `source` field. Do not print it in the UI.
4. If the country is new, add it under `countries` with a [flag-icons](https://github.com/lipis/flag-icons) code and the world-atlas numeric id (ISO 3166-1 numeric), and import that SVG in `src/data.ts`.
5. Put `ES-HOF-NN.jpg` and `ES-HOF-NNb.jpg` in `public/cards/`. `NN` is the year minus 1989, two digits. Use `cardStatus: "official"` for a finished card, or `"placeholder"` if the art is standing in.
6. `npm run build`. The hall, map, timeline, and grid pick the new object up on their own. Cards are hung in year order, alternating walls, with about 0.7 m of open wall between neighbors on the same wall (`FRAME_GAP` in `src/hall.ts`). That gap is under one card width (the frame is about 1.50 m wide). Do not go back to long empty stretches between frames.

`estimate: true` renders caps and WCT with an asterisk. `null` renders an em dash. Annie Hastie has no recorded caps, so both figures are `null`.

## Future exhibit rooms

The gallery is one winding path. Two places are left empty on purpose, with no sign and no card:

- `ALCOVE_BAYS` in `src/hall.ts`: a widened bay on the left wall, path parameter `s` about 17.2 to 26. The outer wall of that bay is blank.
- `FUTURE_BRANCHES`: a short corridor off the right wall at `s` 40.5, leaving the path at about 1.08 radians (not a right angle), about 7.6 m long. The doorway is a gap in the right wall. Nothing is written inside.

`cardBlocked` keeps frames off those stretches. Collision is the union of the main ribbon and the branch ribbon, so a player can walk into both.

To add a room later, build the exhibits inside that volume (or lengthen the branch and add its points to the corridor list). Do not put a "coming soon" sign in the empty space. Give it a real label only when the exhibit exists. Keep the main gallery hung at `FRAME_GAP` so the new room does not open a dead stretch between cards.

The path itself is `centerPath` / `derivPath` in `src/hall.ts`: a gentle S, lobby wide for the first few meters, then a corridor about 4.8 m across. Plaques for the title and the weighted-cap note sit on the lobby walls, off the centerline.

## Changes after this handoff (December 2026)

All requested by Billy.

- Fullscreen button in the header. It uses the Fullscreen API (including the `webkit` prefix), works inside the iframe, exits with the button or Esc, and is hidden when the API is unavailable.
- The world map is a framed exhibit in the short reserved branch off the right wall (`FUTURE_BRANCHES`). Clicking it opens the interactive map overlay. The Map tab is gone.
- The weighted-caps explanation sign was removed from the lobby.
- The "Women's Goalkeeper Hall of Fame" title is in clean spaced museum lettering (Teko), dark ink on the cream wall with a thin rule and one short orange rule. It was later moved to the left wall before the first portraits, and the years line was removed (see below).
- Closed glass entrance doors with thin dark metal frames and push bars stand behind the visitor's start. The visitor cannot walk through them; a barrier just inside keeps the camera off the glass. Billy asked for these glass doors, which is an exception to the older "no glass" design note.
- The name plaques under the framed cards were removed because the card art already shows each name.
- A friendly cartoon host in a red jacket stands in the lobby on the right, near the entrance, with a gentle idle bob and a wave when the visitor is near. Walking near or clicking the host shows a welcome speech bubble. The host has collision. Billy asked for this figure, an exception to the older "no human figures" note.
- The 1990s era is labeled "Pioneers" everywhere it is shown: the era sign in the hall, the era headings in the Inductees list, and the era filter on the Cards page. The small print under the hall sign still reads "1990–1999". 2000s, 2010s, and 2020s are unchanged. The mapping lives in `eraLabel()` in `src/data.ts`; the internal era key stays `"1990s"`.

## Loose ends

- Bios for 1990–2023 are the words on the printed card backs. Do not "correct" a printed card from another source. OCR slips in the Leidinge, Jönsson, and Riis (Hjortshøj) bios were fixed to match the card backs. Two Jönsson phrases were reworded with Billy's approval and no longer match the card word for word: "claiming of the 1997" became "claiming the 1997", and "After departing Malmö, the Chicago Red Stars, Jönsson played" became "After departing Malmö, she joined the Chicago Red Stars and played". With Billy's approval, more slips were fixed: Riis "4A years old" became "44 years old" (matching her card); Hjelmseth "attack ina" became "attack in a" (matching her card); the stray " 4" at the end of the Isbert, King, and Cope bios was removed (not on the cards); and Rottenberg's bio said "Rotenberg" once, now "Rottenberg" (matching her card). Brunozzi's "in the the 2007" became "in the 2007" with Billy's approval, although her card prints "the the". Solo's "apperance" became "appearance" with Billy's approval. With Billy's approval, three more printed-card slips were reworded in the app: Riis "playing for the national team 38 teams in the 1970s" became "playing for the national team 38 times in the 1970s"; Pioresan "where she won a the bronze medal team at the 1987 Pan-American Games" became "where she was on the bronze medal team at the 1987 Pan-American Games"; and Cope "where she praised by former teammate" became "where she was praised by former teammate". No open phrase questions remain.
- Karen Bardsley's caps are 87 in both `caps` and her bio, per Billy: 82 for England plus 5 for Great Britain at the 2012 Olympics. Her card back still prints 86, and the old table figure was 81. Her WCT stays 92.
- 2024 Stephanie Labbé (`ES-HOF-35`, `ES-HOF-35b`) and 2025 Hedvig Lindahl (`ES-HOF-36`, `ES-HOF-36b`) are `cardStatus: "placeholder"`. The portraits trace the shapes on the Bardsley card and recolor them. The backs use the 2020-page bios, cut to card length. Swap the four JPEGs and set `cardStatus` to `"official"` when the real cards exist. Leave the bio unless the card text should change. Caps are Labbé 86 / WCT 78 and Lindahl 189 / WCT 169.
- Not built, and not started: a sortable table, a caps-vs-WCT scatter, head-to-head compare, a WCT slider, and a fan vote.

## What not to add back

The hall used to be a cross of four straight wings, E used to open a card, and a round joystick was the phone control. Those are gone. Q and E turn. The phone control is the six-button pad. The credit line is gone.

### Card viewer, hall layout, Honor Roll, rotunda, host options (December 2026)

Commits on `main`: `f29a27f` card viewer and Timeline removal, `7b87c68` Honor Roll, remodeled gloves, era numerals, rotunda, `a38f2dc` host options.

- Timeline tab removed; `#/timeline` redirects to `#/hall`. Header: Hall, Cards, Full screen.
- Clicking a card (hall or Cards view) flies it from its spot to a large centered view (~0.5 s, ease-out). Flip button, clicking the card, or F turns it over in 3D to a designed back with the full bio as live text from `inductees.json` (name, year, country, caps, WCT, accomplishments, bio), with a styled scroll bar when it overflows. Close, Esc, or clicking the backdrop flies it back. The printed back images (`NNb.jpg`) are no longer shown anywhere.
- Cards page no longer says "Annie Hastie has no recorded caps."
- Portraits run in chronological order along one wall, never zigzagging left and right. In the first section they are all on the left wall.
- The right wall of the first section is a floor-to-ceiling glass wall with slim dark mullions. Outside: sky, grass, trees, a fountain, and a soccer field farther off with small kids playing and a ball.
- The title sign is on the left wall the visitor faces at the start, before the first portraits. The "1990 – 2025" years line was removed.
- A subtle inlaid floor runner guides visitors along the route and widens at key exhibits.
- A modern reception desk with papers stands near the start, with collision. The host stands behind it. When the visitor is near, the host faces them and the welcome bubble shows. When the visitor walks away, the bubble hides and the host turns to the desk and looks through the papers (head down, hands moving, an occasional page lift).
- The separate top-left "Hall" intro box was removed. Its welcome line, controls hint, and INDUCTEES button are folded into the host's welcome bubble. The bottom-left key hints stay.
- The glove statue in the gap between Pioneers and 2000s was remodeled as a pair of modern keeper gloves in bronze (rounded padded palms, fat rounded fingers, wrist straps) on a pale stone plinth. The plinth is an Honor Roll: the 15 names from `src/data/honors.json` are engraved on the front, with a small plaque "Honor Roll — World Cup Golden Glove · World Cup All-Star Team · FIFA Best Goalkeeper". Clicking the statue opens an overlay in the map overlay style, listing each keeper with nation flag and honors by year, plus a section by award. Keepers who are also inductees link to their card in the viewer.
- Era markers: large dimensional vertical lettering (2 / 0 / 0 / 0 stacked, and PIONEERS letter by letter) in Teko, dark bronze, slightly off the wall with a soft shadow and a small orange accent. The 2010s and 2020s markers are on the rotunda wall.
- After the 2000s section the hall opens into a large circular rotunda holding the 2010s and later inductees. Portraits hang on the curved wall in chronological order, evenly spaced, facing the center. Higher ceiling with a skylight, and the floor path ends in a circle in the middle. The curved wall has collision and the portraits open in the card viewer.
- Host options for Billy to choose from, selected with `?host=1`, `?host=2`, `?host=3`, `?host=4`. Without the parameter (or any other value) the current host is shown unchanged.
  1. Flat 2D illustrated cutout in the card-art style (simple shapes, solid outlines, short neat hair). It faces the camera, and when the visitor walks away it switches to a back view looking down at the papers.
  2. Soft toon-shaded 3D (MeshToonMaterial with a subtle outline), natural proportions, short tousled crop as one clean mass.
  3. Friendly mascot proportions with a bigger head and a teal beanie instead of hair, red jacket.
  4. Slim museum-guide look with a sleek short bob and a red blazer with lapels.
  All four are friendly and androgynous, wear a red jacket, stand behind the reception desk, and use the same welcome and papers behaviour and the same bubble.
- Not built yet: a "Next Gen" section (Billy is still deciding what it would look like) and the save-moment murals (shown for feedback, not yet placed in the hall).

### Map cove, training field, Honor Roll, Foundations screen, card links (December 2026)

- Card viewer back and Cards grid: the "Read more on Everybody Soccer" link (and the grid's "Full bio" link) were removed. The grid keeps only the "Read bio" button.
- Map cove: the side walls of the cove now run straight out from their jambs, and the corners where the cove meets the main hall are sealed in wall, floor and ceiling. One small pale notch is still visible at the base of the far corner of the cove mouth; it is wall-coloured, not a hole through to the outside.
- Outside the glass wall, the soccer field now has two goalkeeper training groups, one at each goal: 3 keepers in bright keeper jerseys and 2 coaches in navy, with a looping serve, save and roll-back. The field was pulled closer and more trees were added.
- Honor Roll plinth: the names are now in three columns by award (World Cup Golden Glove, World Cup All-Star Team, FIFA Best Goalkeeper), each with a bold two-line header and the years beside each name. Names in the Honor Roll overlay are plain dark text, not links.
- Gloves sculpture: the procedural gloves were replaced by a bronze cutout (`public/art/bronze-gloves.png`) of two gloves cradling a ball. (Replaced in Wave 3 by twin 3D Golden Glove trophies.)
- Pioneers lettering now stands before Annie Hastie. The rules under the era markers and the trailing "s" on 2000/2010/2020 were removed. The rotunda 2010/2020 markers sit at portrait height.
- Map cove: a wall-mounted interactive screen, "Foundations of the Game", on the right side wall, with a plaque below. Clicking it opens an overlay with tabs: Dick, Kerr Ladies; Copa 71; Title IX; The Women's College Game (`src/foundations.ts`).
- Built in Wave 2 (see below): B4 host as default, the six murals, the museum guests, Today's Stars in the map cove, the Champions spread, and the global + 50-state map.

### Wave 2: Champions spread, murals, Today's Stars, global + 50-state map, guests, B4 host (December 2026)

- **B4 host is the default** behind the reception desk (`placeB4Host` in `src/hall.ts`, art in `public/art/host/host-b4-wave.png` and `host-b4-papers.png`, 864×1152, torso cut at row 872). It crossfades from the waving art when the visitor is near to the papers art when they walk away, and always turns toward the visitor. It stands in a small counter enclosure (front desk, two side returns, a back cabinet, and a dark recess filled to 7 cm under the rim); the cut row sits 12 cm under the desk top inside the recess, so no gap shows from any angle. `?host=classic` brings back the old 3D figure; `?host=1..4` still selects the older options.
- **Champions & Their Keepers** (`placeChampionsSpread`, `src/champions.ts`, `src/data/champions.json`): a wide wall spread on the right wall right after the glass wall (path `s` 27.75–36.85), drawn as a strip that follows the curved wall. Espresso title block, then four columns (World Cup, Olympics, UEFA Euro, Champions League) with year, champion and the goalkeeper in the final; Hall of Fame keepers in burnt orange with a dot. Clicking opens a tabbed overlay (newest first, final score note, "Hall of Fame" badge; inductee names open their card). 47 finals. Copa América is not included (older line-ups could not be verified).
- **Iconic moment murals** (`placeMurals`, `public/art/murals/moment-1..6.jpg`): six framed posters with soft shadows on the right wall opposite the 2000s portraits (`s` 45.0–56.4), in order Scurry 1999, Angerer 2007, Solo 2008, Kaihori 2011, van Veenendaal 2019, Earps 2023. Not clickable.
- **Today's Stars** (`placeTodaysStars`, `src/stars.ts`, `src/data/future_hof.json`): a gallery panel on the left side wall of the map cove, opposite the Foundations screen. 18 keepers in Billy's order as monogram frames plus three dashed "Who's next?" frames. Clicking opens an overlay with a list on the left and country, birth year, senior career, headline honor and bio on the right, with Previous/Next.
- **Map** (`src/map.ts`): World | U.S. 50 States toggle at the top of the overlay. Two styles with a legend: Hall of Fame Inductee (burnt orange `#d2601c`, select to open her card) and Country / State Representative (sage `#a9b496`, dashed "Country Representative" / "State Representative" badge, name, hometown for states, one-line note). Data: `src/data/country_reps.json` (153 representatives keyed by world-atlas feature id or name) and `src/data/us_states.json` (50 states; Minnesota = Scurry and Washington = Solo are Hall states). The U.S. view uses `us-atlas/states-10m.json` with `geoAlbersUsa` (Alaska and Hawaii inset). The wall map texture uses the same two colors and legend.
- **Museum guests: now stylized 3D walking visitors** (`src/visitors.ts`, `placeVisitors`, replacing the Wave 2 flat cutouts; Billy asked for the people walking around to be 3D, not 2D). 20 procedural figures built from matte Lambert lathes, capsules and spheres: 17 adults (about 1.66-1.80 m) and 3 children (1.12-1.24 m, bigger head ratio, hoodies, backpacks), each child walking beside a parent. Varied hair (short, crop, bob, bun, afro, curls, ponytail, cap), jackets, sweaters, coats, cardigans, trousers and skirts, plus tote bags, booklets, glasses and scarves, in the warm museum palette; blank sculpted faces. Articulated hips, knees, shoulders and elbows. Visitors walk five routes that ping-pong along the hall from the lobby through the glass section, Honor Roll, Champions wall, map cove and murals to the rotunda, with stride phase tied to distance moved. At exhibit stops they slow down, turn to face the exhibit, stand with a small breathing, weight-shift and head-look idle for about 5-8 s, then walk on; families pause together. Soft floor contact shadows. Every visitor mesh has raycast disabled and none are in pickables; no collision with the user. A hemisphere and a directional light light the Lambert figures only (the hall's basic materials ignore lights). The old 2D guest PNGs in public/art/guests/ are no longer loaded and are kept only as unused art. The B4 host behind the desk is unchanged. (Billy asked for museum guests; an exception to the older no-human-figures note.)
- Shared modal helper: `src/modal.ts` (Foundations-style sheet, Close, Escape, backdrop).
- Dev-only helpers on `window.__hall`: `spots` (exhibit positions) and `click()` (raycast at the screen centre). Screenshot script: `/workspace/gkhof/tools/wshot.py`.

### Wave 3: Golden Glove trophies, non-clickable Champions + Today's Stars walls, full-screen map, smoother visitors (December 2026)

- **Twin Golden Glove trophies** (`src/gloveTrophy.ts`, `createGoldenGlovePair`, mesh in `public/art/golden-glove.glb`): the bronze cutout (`art/bronze-gloves.png`, now unused) and its bronze slab were replaced by two upright metallic gold keeper gloves, left and right, standing on the Honor Roll plinth (`placeGloveStatue`). The small Honor Roll plaque stand beside the plinth and its collision box were removed. The engraved stone plinth and its invisible hit box still open the Honor Roll.
- **Champions & Their Keepers is a pure wall display**: not in `pickables`, raycast disabled, no hover prompt, no click handler, and no "Select the wall" line. Five columns from `src/data/champions.json`: WORLD CUP, OLYMPICS, UEFA EURO, CHAMPIONS LEAGUE (2002–2026, including the UEFA Women's Cup years), and WUSA · WPS · NWSL (`uscl`, with WUSA / WPS / NWSL section labels). The wall strip is taller (y 0.62–3.28 m), the texture is up to 6144 px wide, and every column uses the same row height so the type size matches across the wall. Hall of Fame keepers stay burnt orange with a dot. The `src/champions.ts` overlay is still mounted but nothing opens it.
- **Today's Stars is a mural-style gallery wall**: 12 active keepers (retired keepers removed from `src/data/future_hof.json`), each a mural-style poster in `public/art/stars/<slug>.jpg`, in a 5 × 3 grid with Barlow Condensed name and country captions and three dashed "Who's next?" frames. The grid is put together offline into `public/art/stars/todays-stars-wall.jpg` (2477 × 2536) by `/workspace/gkhof/stars-posters/wall.py`. Rerun that script after changing the list or the posters. The wall is not clickable: no pickables, no prompt, no click handler. The `src/stars.ts` overlay is still mounted but nothing opens it.
- **Map opens full-screen** (`src/style.css`, Wave 3 block at the end): the map overlay fills the viewport edge to edge (`inset: 0`, 100vw × 100dvh, solid paper background) with the title, World / U.S. 50 States toggle, and Close button across the top, the big map on the left, and the legend and details panel in a 360 px column on the right. On narrow screens everything stacks and scrolls.
- **3D visitors, smoother joints**: the separate shoulder and elbow spheres were removed. Each limb segment starts at the exact end radius of the segment above it, so the rounded caps sit flush with no protruding ball joints. Knees match too: thigh end and shin start are both 0.85 × leg radius.
