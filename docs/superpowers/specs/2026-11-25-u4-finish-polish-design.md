# Ultima IV: finishing the polish list, against Ultima V's build

Owner's request (2026-11-24): complete the remaining polish items, using
Ultima V's build as the reference for scope and decisions. Owner's answers
(2026-11-25): every pick below taken, except the touch pad in landscape and
the tall-window centring, which are dropped ("fine as is for now ... a nice
backup for debugging platforms like touch screen handhelds, but it's not
very useful to actually play through the whole game").

## Intent

Ultima IV is code-complete for its dev builds (release step 13f). What is
left is the polish an Ultima V player would notice is missing or rougher:
a world map, merchants who speak in quotes, title-screen dialogs that sit
right, a few creatures that read pale in Remastered, and a handful of small
menu faults. Ultima V already settled each of these; the port should match
its decisions unless the owner chose otherwise, and stay 1985's where the
Retro interface or the Classic rules promise that.

**Success:** an Ultima V player moving to Ultima IV finds the same map, the
same merchant speech, the same title dialogs and menus behaving the same
way; Ultima V itself behaves the same before and after, apart from the
shared fixes listed as fixes for both.

## Goals

1. Fix the shared faults both games have (upstream first).
2. Give Ultima IV the world map, built on Ultima V's map code through a
   seam that leaves Ultima V's map pixel-identical.
3. Fix Ultima IV's own small faults and test gaps.
4. Route merchants' words to the speech box in quotes, as Ultima V does.
5. Redraw the hydra, balron and liche so they sit with Ultima V's tiles.

## Non-goals

- The touch pad in phone landscape and the tall-window centring (owner:
  leave as is).
- A town "here" page on the map, and the journal's "X: View" on a place
  (later steps).
- An Underworld-style page for dungeons; dungeons keep their own map.
- Any change to the Retro interface's look beyond what is listed.

## Anti-goals

- Shipping any of Ultima IV's text or art. All shop lines, place names and
  maps are read at run time from the player's files. EA's cloth map
  (1985's, or the MAP.BMP in GOG's copy) is never used, and Ultima V's
  `REGIONS` names are not carried over (their Ultima IV equivalent would be
  cloth-map text).
- Rewording 1985's lines. The port may split a line and frame it in quotes;
  it may not change its words.
- Ultima V behaving differently, other than the shared fixes named below.
- Editing `docs/features.md` (Ultima V's).

## Constraints

- **Upstream first.** Anything outside `web/src/u4`, `web/tests/u4`, `docs`,
  `web/tools/sim`, `web/tools/pilot/u4` and U4-only assets is shared: it is
  changed by a PR to synthwave-pixel/ultima5, merged by the owner, then
  merged into Ultima IV.
- **Controller first.** Every prompt is a menu, and each fix has pad-only
  tests.
- **Rules policy.** Bugs are fixed in every mode; nothing here changes a
  rule.
- **Checks** before each merge: lint, build, prettier, `npm test`,
  `test:nodata`, and the fuzz, fights and sleep sims against their
  baselines.

## Approaches

1. **Upstream seams, then Ultima IV consumes them (chosen).** Shared faults
   are fixed once in Ultima V; the map gets a neutral `showWorldMap(source)`
   that Ultima V's `showMap` calls with its own data and Ultima IV calls
   with its own. One map, one set of controls, fixes reach both games.
   Costs two upstream PRs and waiting on the owner's merges.
2. **Copy Ultima V's map into `web/src/u4`.** No upstream wait, but two
   copies of about 800 lines drift apart, and it breaks the shared-files
   rule. Rejected.
3. **Ultima IV-only workarounds for the shared faults** (e.g. wrap
   `choose` in a U4 helper). Leaves Ultima V with the same faults and
   forks behaviour the two games should share. Rejected.

## The work, in order

### 1. Ultima V PR: shared fixes

Each is a fix both games want; Ultima V's behaviour changes only as
described.

- **Manage Saves on a greyed line.** `choose` (and `chooseTwoColumns`)
  move a start on an unchoosable line to the next choosable one (`rest`
  lines count as choosable) (`game/menu.ts:455`; `manageSavesMenu` passes
  0 at `game/characterMenu.ts:143`).
- **Volume dial.** One Left/Right press goes from Off to 100% because
  `amount`'s big step is 10 on a 0-10 range (`game/menu.ts:387-390`,
  `settings.ts:239`). Scale the big step to the range so a 0-10 dial steps
  by 1 (or pass a big step of 1 from `dialLevel`; builder's choice, same
  result).
- **Lady/Sir** (`game/characterQuestions.ts:81,98`). Still opens with
  neither highlighted. A with nothing chosen plays the menu's refusal sound
  (and the arrows flash if that is cheap). Going back to the question (from
  the mirror, or B from the next step) starts on the earlier answer.
- **Dialogs over the title box.** `framedBox`'s room is worked out from the
  title content's `menuRow` (row minus one) instead of `TITLE_ABOVE = 14`
  (`game/menu.ts:75,180-189`). Ultima V's comes out at 14, unchanged;
  Ultima IV's box starts at row 12 (`u4/game/title.ts` `BOX_Y = 96`), so its
  dialogs stop overrunning the box's top border.
- **Identical "Whose journey?" cards.** When two cards would read the same,
  each gets a "(2)", "(3)" tag (`cardOf`, `game/characterMenu.ts:22-31`).
- **A seam for the card's name line** (for batch 3): an optional
  `SaveCodec` hook giving a detail word shown after the name, so the line
  reads "Kestrel, Bard, level 2". Ultima V passes none and its cards are
  unchanged; the plain character list is not touched. *(Builder's call,
  settled in review: `cardOf` has no class to show, and overloading
  `avatarName` would change the plain list.)*
- **lazyTiles test speed.** Compare its 36 arrays of 81,920 pixels with
  `Buffer.equals` or a first-difference index instead of `toEqual`
  (`tests/lazyTiles.test.ts`).

### 2. Ultima V PR: the map seam (no behaviour change)

- `parchment.ts`: `drawParchment` takes an optional `sea(t)` predicate,
  defaulting to Ultima V's `t >= 1 && t <= 3` (:71).
- `ui/mapView.ts`: split into a neutral `showWorldMap(source)` and Ultima
  V's `showMap`, which builds the source. The source carries: the worlds
  (tiles, optional paper, whether the page is offered); marks per world;
  the party's position and name; `fog.seen` and a `knows(key)` check for
  learnt names; the legend font; an optional cloth URL; an optional "here"
  page (picture plus name).
- `tileQuads` stops at the tile count it is given (today it runs to 0x200).
- `ui/mapMarks.ts`: export `spread` and `named`.
- Proof: the existing `fog`, `nearestMark`, `scrollmarks` and
  `interiormark` tests, plus a new pixel snapshot of Ultima V's map (each
  page, a fixed fog) taken before the split and asserted after.

### 3. Ultima IV small fixes (one batch)

- **Step-back echo.** A command picked from the menu prints its name only
  after its first question is answered, so B leaves nothing in the log
  (`arms.ts:101`, `magic.ts:599`, `play.ts:1117`, `dungeonPlay.ts:113`).
  `stepBack.test.ts` asserts the log.
- **Get chest under Story.** Ask "Who opens?" first, then the Eighth
  question, so B at "Who opens?" never repeats it (`play.ts:1115-1126`).
- **Title box (Enhanced).** Redraw the box border in index 1 so it takes
  the bevel, as Ultima V's does (`ui/framebuffer.ts:2161` bevels index 1
  only). Retro keeps 1985's flat light-blue box. `clearBox` also clears
  "Options:" and its spinner during the name step (`title.ts:251`).
- **Name entry.** Centre the 11-letter name field (column 14) and the
  question over the menu (`newGame.ts:118`). The shared centring on 39
  columns (`characterQuestions.ts:143`) stays unless the builder finds it
  needs the shared change; if so it goes in PR 1.
- **"Whose journey?" cards.** Ultima IV's codec supplies the class through
  PR 1's hook, so the line reads "Kestrel, Bard, level 2" (the level stays);
  PR 1's "(2)" tag is the fallback for two characters of the same class and
  level. If the line overflows the card, the builder may shorten "level".
- **Shop compare.** While the party panel shows "+32" / "=" / "--", its
  border title says "Damage" (arms) or "Defence" (armour)
  (`u4/game/shops.ts:224-231`, `boxTitle` at `enhanced.ts:386`).
- **Tests.** `opening.test.ts` "dissolves..." collects mismatches and makes
  one `expect` (:155-156). Three relayout tests: Retro to Enhanced, a font-
  or look-only change, and a change from the Pause menu over an open
  Commands menu (`pause.test.ts:456`).
- **0xFE cell.** Place it at `max(own)+1` rounded up to a multiple of 4
  (`remastered.ts:242-243`), with a test.

### 4. Merchant quotes (Ultima IV only)

- Today every shop line goes through `say` to `talk.ts says` (:98), so with
  Dialog on Play the narration lands in the speech box too, unquoted.
- Sort the ~45 `say` sites in `u4/game/shops.ts`, `provisions.ts`,
  `care.ts` and `hawkwind.ts` into narration (log only) and speech (box,
  in quotes), as Ultima V's `game/merchantSpeech.ts` does (`route` :168).
- Drop the "<keeper> says:" lead from the box line (Ultima V's `unnamed`,
  :70).
- Split `shopText.ts`'s composite fields (`buyOrSell`, `peace`, `says`) at
  their fixed lead so the narration and the speech can go their own ways.
- **Routing is Ultima V's exactly.** With Dialog on Play, the merchant's
  words go to the box only, in quotes, and the narration, the "<keeper>
  says:" lines and the party's answers go to the log; the log is not a
  second copy of the speech. With Dialog on the log, everything goes to the
  log as now, with no quotes added. No word of 1985's changes either way.
  The port's own strings ("Ready it?", "Keep it packed") stay as they are.
- Update fixing-1985.md:1503 (listed as not done).

### 5. Creature redraws (Ultima IV only)

- Redraw the hydra, balron and liche grids in `tools/art/u4newTiles.ts`:
  a dark base, light highlights, black interior lines, like Ultima V's
  dragon and daemon. The tone pipeline (`ui/originals.ts`) is unchanged;
  the paleness is in the drawings (fixing-1985.md:1565).
- `npm run u4art`, judged on `/u4newart.html` beside Ultima V's tiles.
- **The owner approves the art before it is merged.**

### 6. The world map (Ultima IV only, after PR 2 is merged)

- **Where:** "Map" on the A menu in both interfaces, always offered (no
  gem needed), plus a keyboard key. Hidden in dungeons, which keep their
  own map (`levelMap.ts`), and in combat.
- **The picture:** `drawParchment` over WORLD.MAP with Ultima IV's sea
  tiles (believed 0-2; the builder checks against the tiles), painted in
  the current look's colours wherever the party has seen. Same overlay in
  both interfaces and every look, as in Ultima V.
- **Marks:** the 32 places from AVATAR.EXE (`avatarExe.ts:9,178-180`):
  1-4 castles, 5-12 townes, 13-16 villages, 17-24 dungeons (24 the
  Abyss), 25-32 shrines, plus the eight moongates. *(My call, settled in
  review: the gates are inked from the start at their fixed squares, as
  Ultima V's are, and named only by the port's own word "Moongate", never
  by a destination, since an Ultima IV gate's destination changes with the
  moons; `Fog.gates` is not used.)* Castles, townes and villages
  are marked from the start; dungeons and shrines once seen or entered.
  Names are read from the player's files; an unnamed mark uses the port's
  own hint words ("Towne?"). Learnt names come from `journal.entered` and
  `journal.shrines`.
- **Fog:** a `Fog` on `U4Game`, marked from `raycast()`'s window (`UNSEEN`
  is 0x7e, `u4/game/view.ts:13,95`; `play.ts:511`), kept in the save as an
  optional `fog` field (`u4/game/saves.ts:30-50`).
- **Old saves:** the same starting marks as a new game (castles, townes,
  villages, gates). Every place in `journal.entered` counts as entered, so
  its name shows and an entered dungeon or shrine is marked, and the land
  in a small square about each one (the size of the view, 11 by 11) is
  painted as seen. The rest of the map is dark until walked. *(My call,
  settled in review.)*
- **Wiring:** `installPageHooks(..., map)` in `u4/main.ts:113` (passes no
  map today); legend font from CHARSET (`u4/ui/fonts.ts`); the source in a
  new `u4/ui/worldMap.ts`.
- **Docs and shots:** `u4-features.md`, `u4/main.ts:11`,
  `u4-looks-audit.md:148`; pilot screenshots in all eight looks and both
  interfaces.

### 7. Housekeeping

- **README version heading:** at release, the `### v1.0.1` heading
  (README.md:332) is renamed to the release run's actual number. This is
  the owner's release step; the builder notes it in the release audit.
  The shared workflow comment at `desktop.yml:26` ("the README has no such
  section") goes in PR 1 as a wording fix that is true for both games.

## Left to the builder

- How `choose` skips unchoosable lines when every line is unchoosable
  (stay put).
- The refusal sound for Lady/Sir: reuse whatever the menus already play
  for a greyed line.
- The exact shape of the map source type, as long as Ultima V's snapshot
  is unchanged.
- How the merchant lines are split, as long as no word of 1985's changes
  and the log reads as it does now.
- Pixel-level art for the three creatures (owner approves the result).
- Batching: PR 1 and PR 2 may be one builder or two; Ultima IV batches 3,
  4 and 5 may run in parallel after PR 1 is merged; batch 6 waits for PR 2.

## Verified and not

- Seen on screen in Ultima IV: the title box, Lady/Sir, Manage Saves,
  name entry, duplicate cards, volume dial. From code only: the shop
  compare label, the step-back echo, Get chest, the 0xFE cell, the
  relayout gaps.
- Ultima V's side of every comparison is from its code, not from running
  it.
