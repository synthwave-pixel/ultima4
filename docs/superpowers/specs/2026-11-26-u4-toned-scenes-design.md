# Ultima IV's scenes in Remastered's toned colours (short design)

## Intent

In Remastered, Ultima IV's map is drawn in Remastered's toned colours (`ui/originals.ts` `TONED`): the EGA's sixteen,
a little less saturated and warmer, the brightest brought down. But its scenes are still drawn in the PC's raw EGA
colours, and so look garish beside the map. Those scenes are the story's pages, the moongate rising, the gypsy's
cards, the abacus, the title and the ending. This is the problem the toned tiles fixed, and the softer Sharp X68k set
fixed for that look. The owner wants the scenes cleaned up the same way (2026-11-26).

## Goals

- In Remastered, Ultima IV's scenes are drawn in `TONED`. That covers the story's 24 pages (the gate's frames too), the
  gypsy's cards and the abacus beads, the title picture and its animated parts (daemon, dragon, the view of the land),
  and the ending's pictures where they are the player's EGA pictures.
- Each pixel stays where it is and hard-edged: only the colours change, index for index. There is no blend, as with
  the X68k's.

## Non-goals

- The period looks (PC EGA, CGA, Upgrade VGA, Apple, C64). They stay as the machine drew them (the owner's choice).
- Ultima V's screens. They stay unchanged (the owner's choice).
- The words in the band under the pictures, and the frame and menus. They are drawn as now.

## Anti-goals

- Shipping any Ultima IV picture or colour table derived from one. The pictures stay the player's, read at run time;
  only the port's own sixteen toned colours are laid on.
- Any look besides Remastered changing, in either game.

## Constraints

- The shared files change upstream first (an Ultima V PR). Ultima V stays unchanged: the switch is one it never uses.
- Retro and Enhanced alike: the tone follows the look (Remastered), not the interface.

## Approaches

1. **A new picture kind, `'scene'`, upstream (chosen).** Add `'scene'` to `fx.image`'s `style` (`game/io.ts:285`,
   `ui/standardPictures.ts` `PictureKind`). In the Standard look (`screen.ts` `styled`), a `'scene'` picture is drawn
   as its own pixels in `TONED`, in square blocks as the scenes are now. Elsewhere it is drawn as now. Ultima V never
   passes it, so it is unchanged. Ultima IV passes it from its scene drawing (`storyScreen.ts` `show`, the gypsy's cards,
   the abacus, the title, the ending).
2. **Ultima IV recolours its pictures before drawing.** This can't work: `fx.image` draws colour indexes through the
   EGA's own colours, and game code has no path to give it RGB.
3. **A game-wide switch on the screen** (every scene in Standard toned). This is broader than needed. Its blast radius
   is every caller in both games, and Ultima V would have to opt out.

## Left to the builder

- How `'scene'` maps the colour page (index to `TONED`, at the scenes' current block size), and caching per picture.
- Which Ultima IV call sites draw scenes. Find every `fx.image` of a player's picture outside the map and the dungeon.
- Tests:
  - a `'scene'` picture in Standard has `TONED` colours, pixel for pixel;
  - in a period look it is unchanged;
  - Ultima V's snapshots are unchanged;
  - an Ultima IV story page in Remastered is toned and in PC EGA is not.
- A before-and-after sheet of a few pages in Remastered, for the owner.
