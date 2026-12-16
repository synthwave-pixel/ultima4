# A skin's lettering colours — working notes

2026-12-15. Ultima IV's retro looks lettered in their machines' colours (the retro looks' gaps report, §1.1, §1.2 and
§4). A seam in the shared engine that Ultima IV's period looks set and Ultima V's skins do not; no behaviour change for
Ultima V. No upstream PR made.

## The problem

A machine's skin coloured the tiles, the line dungeon and the frame, but never the lettering. Glyphs, letters set in a
face, and marks were drawn in the EGA's colours (or the port's own) in every look. So the //e's green monitor showed
white text, grey greyed lines and white moons, and the CGA showed pure white, which its palette 1 at low intensity
cannot.

## The design

- `ui/skins.ts Skin.text?: Uint32Array`: the sixteen EGA colours as the machine letters them (RGBA in memory order).
  None means the EGA's own. Ultima V's `SKIN_SPECS` and `loadSkin` set none.
- `ui/framebuffer.ts`:
  - `Framebuffer.textInk: Uint32Array | null`. While it is set, `glyph()` draws through it: a cell's ink and ground,
    a letter set in a face (its `colour`), and the cell's ground under it.
  - `ink()` (the lettering's finer glyphs), `drawMark` and `marksShown` draw through it too.
  - A colour of the port's own (`colours.ts` past 15) goes by its EGA stand-in, the low four bits.
  - The EGA pages keep the colour numbers, so the frame's shape (`chromeCells`, `flatFrame`) and the prompts' caps
    read as before.
- `ui/screen.ts theme()`: `fb.textInk = skin?.text ?? null`, in the game and at the title.

## Ultima IV's side

`u4/ui/periodLooks.ts colourSkin(name, colours, dim?)` sets `text` from the look's ink, with EGA 7 and 8 (a greyed
line) in `dim`:

| Look                       | Lettering                                       | Greyed lines                         |
| -------------------------- | ----------------------------------------------- | ------------------------------------ |
| PC CGA                     | the CGA's light grey                            | dark grey, half its white            |
| Apple Color                | the Apple's white                               | grey, half its white                 |
| Apple //e, //c             | the monitor's tint                              | half the tint, the frame's dark line |
| Upgrade VGA                | its palette's first sixteen                     | its palette's first sixteen          |
| C64 (`c64Look.ts c64Skin`) | the nearest of the C64's sixteen, by EGA colour | the C64's light grey                 |

PC EGA has no skin and keeps 1985's own.

A greyed line reads as grey (or as the monitor's darker tint) in every look, never in a colour (the owner's,
2026-12-15): where a look's palette has no grey, `machineSkin` takes half its white, its palette set aside for once.

## A flat frame's caps

The border's caps (IBM.CH 1 and 2, its wedge in the frame's blue, and the two white lines `screen.ts cap` draws to join
it to the bar) are no part of the frame's classes (`chromeCells`): the copper draws them itself (`cutCaps`, `capOf`).
A skin's flat frame (`flatFrame`) drew none, so they showed as the page left them - the wedge in the lettering's ink
and the lines in the EGA's white, white tips on the //e's green (the owner's, 2026-12-15).

- `flatFrame` now finds each cap beside a bar (`capOnPage`, the test `capsInText` made, now shared) and draws its cell
  as the colour page has it: blue the skin's blue, white its white, the rest black. The prompts' arrows (`textCaps`)
  had their blue in it before; now a cap's white lines there (the log's foot, where its bar ends) take its white too.
- Ultima V's skins draw a flat frame through the same code, so their caps change the same way. The copper (no skin) is
  untouched.

## The Abyss's open mouth in a period look's colours

`Draw.lavaWhirl` (`game/io.ts`, Ultima IV's only) takes an optional `ramp`: a period look's lava colours, dark to
bright. The screen (`ui/screen.ts`) then turns the whirlpool's pixels into those few colours with a black heart
(`u4/ui/lavaWhirl.ts rampPixel`) instead of the smooth 24-bit ramp, which no period machine could show (the owner's,
2026-12-15). Ultima IV passes it from the look (`lavaRamp`); Remastered and Upgrade VGA pass none and keep the smooth
ramp. Ultima V never draws the mouth.

## The frame's printed pieces

The frame's shape is read where the colour page shows the EGA page's colour (`chromeCells`). The pieces the frame
prints as glyphs - the Enhanced frame's corners, the top bar's end - are lettering, so with `text` set they show the
skin's ink for the frame's blue: the Apple's for the EGA's dark blue is black, and Modern in Apple Color lost its
corners (the owner's, 2026-12-15). A pixel showing `textInk[e]` for EGA colour `e` is taken as the frame's too. No skin
with `text` (all of Ultima V's), nothing changes.

## A fight's marks in the lettering's colours

A fight's marks were the port's own colours whatever the skin: the turn's outline in its state's EGA colour, the
arrows red to orange (attack), violet to blue (spell), green (heal), the Standard look's burst red or blue and its
warning badge red - a white outline and red arrows on the //e's green monitor (the owner's, 2026-12-15).

- `Framebuffer.inkRGBA(c)`: a colour number as the lettering draws it; `screen.ts marker` draws the turn's outline in
  it, so the outline is in the colour the panel letters that member in (the //e's green whatever the state; the C64's
  nearest of each state's colour).
- With `textInk` set, `aim` takes each mark's two colours as the skin's version of two EGA colours (`MARK_EGA`: attack
  4 and 6, spell 5 and 9, heal 10 and 2), the second at half the first where they come out one (a monitor's tint
  pulses bright to dim); `burst` its body and rim as `textInk[4]` and `[12]` (magic `[9]` and `[11]`), its centre the
  body's half; `warn` its badge `textInk[4]`.
- No `textInk` (no skin, or a skin without `text`: all of Ultima V's), the marks are drawn as before.

## For Ultima V

Its machine skins could take the same field: the //e's and //c's monitors and the CGA show the same white. Nothing
else is needed; `Skin.text` set in `SKIN_SPECS` is drawn.
