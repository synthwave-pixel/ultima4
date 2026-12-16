# Ultima IV's retro looks: anachronistic gaps

First written 2026-12-15 against `d1a1eb85`; brought up to date the same day after the owner's answers. It covers
every look except Remastered: PC EGA, PC CGA, Upgrade VGA, Apple Color, Apple //e, Apple //c and C64, each checked
against the machine it claims to be.

The original audit captured the game on the dev server in the Retro interface under every look, and in Enhanced
under //e, C64 and CGA. It covered the title, the title menu and pickers, the new-game questions, the opening's
story pages, Britannia, a castle's square, Ztats, the Pause and Cheats menus, and the command menu.

## The owner's answers (2026-12-15)

- **Pictures other than the title:** to be sorted out, each look in its own machine's pictures where they exist.
- **Screen furniture** (§2): not a big deal. It stays the PC's in every look.
- **The Abyss's open mouth:** an appropriate version for every period look. Done.
- **The copyright line:** "Copyright 1985 Lord British" in every look. Done.
- **The port's own conveniences** (§5): fine as they are.

## In short

| Look           | How close | What is left                                                                          |
| -------------- | --------- | ------------------------------------------------------------------------------------- |
| PC EGA         | Faithful  | Nothing beyond the port's own UI.                                                     |
| Upgrade VGA    | Faithful  | Nothing beyond the port's own UI and its frame (§3).                                  |
| PC CGA         | Faithful  | Nothing beyond the port's own UI: every picture is the player's own `.PIC`.           |
| C64            | Faithful  | Its Codex and ending are the EGA's in its colours: we don't have its Underworld side. |
| Apple Color    | Faithful  | Nothing beyond the port's own UI.                                                     |
| Apple //e, //c | Faithful  | As Apple Color, in the monitor's tint.                                                |

## 1. Closed since the first report

- **Text, moons, menus and selection bars** are drawn in each machine's own colours (`Skin.text`;
  `docs/upstream-skin-text-notes.md`): the monitor's tint on the //e and //c, CGA palette 1's light grey for white,
  no grey on the Apple. This closed the text of 1.1 and 1.2 below and the greys of §4.
- **Greyed lines** are a grey the machine had, or the monitor's darker tint.
- **The title's frame** takes the look's frame colours, so one screen no longer shows two machines' frames (1.3).
- **The title's picture and creatures** come from the machine's own disks in the Apple looks (in the monitor's tint
  or the Apple's colours) and in the C64 look.
- **A fight's marks** (the turn's outline, the arrows, the burst and the badge) are in the look's palette.
- **The Enhanced frame's printed corners and bar ends** are drawn in the look's frame colours (they were black in
  Apple Color).
- **The Abyss's open mouth** (Enhanced, after Dispel) draws its lava in the machine's few colours with a black heart:
  - PC EGA: red, brown, light red and yellow;
  - CGA: magenta, then light grey;
  - Apple Color: orange, then white;
  - //e and //c: the monitor's two levels;
  - C64: red, orange, light red and yellow.

  Remastered and Upgrade VGA keep the smooth ramp, which their palettes could show.

- **The copyright line** reads "Copyright 1985 Lord British" in every look.

## 2. Pictures [sorted out]

Done (2026-12-15):

- **CGA:** every picture is now the player's own `.PIC`, read from the installed game: the title's art and creatures,
  the story, the cards, the abacus, the visions, the Codex and the ending. The title's box stays the EGA's, since the
  frame is read from it. A greyed card is black and light grey, the CGA's greys.
- **C64 and Apple:** the story's scenes, the moongate, the gypsy's table, its cards and the abacus's beads are each
  machine's own, from the disks the tiles and titles came from (`npm run u4pictures`). The gate rises where each
  machine raised it, among the stones, and the cards and beads sit where each machine put them. The Apple's colours
  follow its own colour rule, or the //e's or //c's monitor tint. A greyed card uses the C64's greys, or white on
  black on the Apple.
- **Apple visions, Codex and ending:** all the Apple's own. The runes come from its Britannia side, and the infinity,
  the Codex's strokes, the key and the stone circle from its Underworld side. They are in its colours, or in its
  monitor's tint on the //e and //c.
- **C64 visions:** the runes are its own, from its Britannia side, white on black as it drew them. Its Codex and
  ending are on its Underworld side, which we don't have, so they are the EGA pictures in the C64's nearest colours.
- **Upgrade VGA visions, Codex and ending:** the Upgrade's own 256-colour pictures:
  - Each shrine shows its own scene. The Upgrade's patch renames the pictures in AVATAR.EXE, and the port follows
    its names.
  - The ending's infinity is the Upgrade's scene.
  - The Codex builds up stroke by stroke as the Upgrade drew it. It stores each picture as a change from the one
    before.
  - The key and the stone circle are the Upgrade's.
  - The title, story and cards were EGA under the Upgrade too, so those already match it.

Left as it is: the VGA's own shaded START frame (screen furniture, §3).

## 3. Accepted as they are

### 3.1 The machine's own screen furniture [the owner's, 2026-12-15: not a big deal]

|             | PC CGA                                            | Upgrade VGA                                                               | Apple (all three)                                                              | C64                                                            |
| ----------- | ------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Retro frame | START.EGA recoloured cyan/grey (START.PIC unused) | START.EGA recoloured to the Upgrade's blues (its own shaded START unused) | The PC's rounded tube frame; the Apple drew square border glyphs from its font | The PC's tube frame; the C64 drew glyph borders like the Apple |
| Lettering   | CHARSET.EGA (CHARSET.CGA unused)                  | CHARSET.EGA (the shaded CHARSET.VGA unused)                               | CHARSET.EGA 8x8; the Apple's was HTXT, 7x8                                     | CHARSET.EGA; the C64's own font unused                         |
| Moons       | CHARSET.EGA circles                               | CHARSET.EGA circles (the Upgrade's were coloured)                         | The PC's circles; the Apple drew 8-line moon pictures between `>` `<`          | The PC's circles                                               |
| Wind line   | the PC's                                          | the PC's                                                                  | The PC's place and form; the Apple's sat a column left, bracketed              | as the Apple's                                                 |

The cells line up on all three machines, so none of this moves anything.

### 3.2 The port's own UI in a period look [the owner's, 2026-12-15: fine]

- Pop-up menus: the command menu on Enter/A, the Pause menu, the pickers and the Look list. 1985 had none; every
  command was a key and a prompt line.
- An inverse selection bar, the up/down arrows on long lists, and grey notes under a menu.
- The message log folds repeated moves into one line with a count ("East" with "(x4)").
- Enhanced with a period look keeps the port's lettering, panel, "Wind:" arrow and smooth motion, by design.

## 4. What holds up

- **Tiles.** Every look's tiles are its machine's, in its numbering, with its animation:
  - waters and lava flow;
  - the Apple's and C64's fields re-dot at random, and their campfire flickers and flags wave;
  - the C64 has one colour to a tile on black;
  - the Apple's colour rule gives white where lit pixels meet.
- **The Apple's map.** Its tiles are solid, so the party and every figure stand in a black square, as the 1985 game
  drew them (checked against period Apple II screenshots). The party's figure doesn't animate; townsfolk, guards and
  monsters do.
- **Line dungeons.** The PC's solid faces in each PC look's inks. The Apple's are column-striped, blue and orange,
  with dotted fields and four thing sizes. The C64's are striped in one colour, with its own geometry, things in one
  colour, and no torch fade.
- **Gating to Remastered.** Every Remastered-only touch is gated to Remastered (`enhanced.ts remastered`;
  `viewArt.ts`, `storyScreen.ts`, `codexStars.ts`, `fightShow.ts`), so none leaks into a period look.
- **CGA palette.** It is at low intensity, as 1985's drivers set it.
- **The Upgrade's line view.** It keeps EGA.DRV's colours, as the Upgrade itself did.
- **PC EGA as a whole**: 1985's START, CHARSET.EGA, its pictures and tiles.

## Not checked in the browser

- A fight's colours in each look (checked by tests).
- The shrine visions, the Codex and the ending.
- A conversation's layout under each look.
- The new-game Look picker's preview, which kept the previous look's scanlines; a later change to how Classic's Look
  shows each look may have fixed it.
