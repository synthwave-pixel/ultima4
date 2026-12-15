# A picture in colours of its own — working notes

2026-12-15. Ultima IV's Apple looks draw the Apple II's own title art (its Program side's BGND and ANIM pages) in the
Apple's colours or a monochrome monitor's tint (`u4/ui/apple2Title.ts`). A seam in the shared engine that Ultima IV
uses and Ultima V does not; no behaviour change for Ultima V. No upstream PR made.

## The problem

`Effects.image` drew a picture's sixteen EGA colours, or a look's own version of it (a skin's piece by file, the
Standard look's restyling, a tint). A game had no way to hand over colours it made itself: the Apple's hi-res art has
colours the EGA's sixteen do not (its green, violet, orange and blue), and its 280 pixels across do not fall on the
EGA's 320.

## The design

- `game/io.ts Effects.image(..., tint?, colours?)`: `colours` is the picture's own pixels at the colour page's finer
  grid (RGBA in memory order, `HI` to a pixel each way, `width * HI` across). Drawn as they are over the picture's
  place; the picture's EGA pixels are kept on the colour page beneath, for what reads it.
- `ui/screen.ts`: with `colours`, `fb.image(v, x, y, flags, { kind: 'rgba', px: colours, width: v.width * HI, scale:
HI })` - the framebuffer's existing `rgba` over, which the Standard look's scenes already use. A skin, a style and a
  tint are not applied.

Ultima V passes no `colours`; its pictures draw as before.

## Ultima IV's side

`u4/game/title.ts` in the Apple looks (`APPLE_TITLE_INK`: Apple Color, //e, //c): the art above the box and the two
creatures, and each frame of the opening above the box, are drawn with `colours` from `titleColours` - the Apple's
pages packed byte for byte where TITLE.EXE lays out the PC's (its tables are the Apple's), each of the Apple's bytes
spread over the PC's eight pixels at the finer grid. The box, its view and the menu are the game's, in the look's frame
colours.

The C64 look (`u4/ui/c64Title.ts`) the same way, from the C64's Program side (`mnu0`, `mnu1`, and `col0`, its
screen's colours): the C64's pages laid out by TITLE.EXE's steps as they stand (320 pixels, eight to a byte, as the
PC's), each lit pixel in the colour of the screen's cell it is drawn in.

## For Ultima V

Its machine skins could draw the Apple's or the C64's own title and story pictures the same way, from sheets made from
those editions' disks.
