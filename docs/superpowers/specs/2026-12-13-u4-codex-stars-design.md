# Ultima IV: the Codex vision in the stars (Remastered)

The owner's requests and answers, 2026-12-13. Remastered (Enhanced) only.

## Why

The Codex's eleven questions build its symbol one stroke at a time: 1985's thin white lines on black, the same in
every port but the Master System's and the Upgrade's. It is the game's last test and it looks like any other
picture. The owner wants it to honour the old concept and still bring something fresh: the dungeon the player has
stared at all game gives way, a piece at a time, to the stars, and the Codex is left glowing among them like a line
on a Vectrex screen - a nod to the Vectrex port of Akalabeth and to a timeline where Ultima went vector. As the
stars come through they eat the game's own frame and menus too, breaking the fourth wall.

## What the player sees

1. **The questions begin in the dungeon.** Where 1985 clears the view to black after "Passage is granted"
   (codex.ts `clearView` before the question loop), Remastered shows the Abyss's corridor as the player last saw
   it at the altar. Honesty's stroke, once answered, appears floating in the air in front of the walls: a thin
   1985 line.
2. **Each right answer** (the eleven of `end.questions`: the eight virtues, then Truth, Love, Courage):
   - **A colour flash**: the view washes briefly in that question's colour and fades back. The eight virtues take
     their stones' colours (`exe.items.stoneColours`: blue, yellow, red, green, orange, purple, white, black).
     **Humility** (black) is not a flash: everything fades briefly to black and back. Truth, Love and Courage take
     the principles' blue, yellow and red.
   - **The strokes glow more.** Every stroke so far is redrawn with a phosphor glow - a bright core and a soft halo,
     the halo wider and brighter with each answer - so the symbol warms up as it fills, like a vector monitor.
   - **Chunks break away.** Pieces of the dungeon wall in the view disappear, and behind them is a slowly drifting
     starfield. Light streaks through the gaps.
3. **The breaking spreads past the view.** Chunks of the game's frame, its status panel and the text panel -
   the questions and the answer menu included - are covered over by stars. They are drawn over the screen, so
   nothing under them changes and every control keeps working.
4. **The finale.** At the last answer and "infinity" the walls and nearly all of the interface are gone: the whole
   Codex glows in the stars, the voice's question and the answer floating as bare text among them.

5. **The infinity symbol.** After "infinity" the view clears and 1985 shows the infinity symbol (`end.symbol`, Gra_17)
   through the voice's six pages (codex.ts `ending`). In Remastered the stars stay, still drifting, and the symbol
   is drawn as a vector line: its outline glowing white, like the Codex's strokes, and its interior filled with the
   same phosphor glow, slowly cycling through the virtues' colours in turn (the eight stones' colours; Humility's
   black a dim moment in the cycle, not a hole) for as long as the pages last.
6. **Home again: the comedown.** When the voice's pages end and the view clears for the return home (the page
   before the stone circle), the overlay is gone and the regular interface is back, showing the final art (the
   stone circle) and the last pages as 1985 does. It is meant to feel like a comedown from the starfield: the
   owner's, and it fits the theme.

The order chunks go in is fixed, the same every playthrough, so the picture builds the same way each time.

## Decisions

- **Remastered only.** The other looks are left as they are now or as the looks plan has them: PC EGA keeps 1985's
  pictures, PC VGA takes the Upgrade's own Codex pictures when the player's copy has them, every other look 1985's
  lines (recoloured to suit). Those are not this design's work.
- **The strokes are 1985's.** The glow is computed from the eleven pictures the game already reads (HONESTY.EGA ...
  COURAGE.EGA): their lit pixels are the lines. Nothing needs the Upgrade, so Steam's copy (no Upgrade) gets the
  same ending as GOG's.
- **The dungeon is the Abyss's own corridor**, the walls the player has been looking at, not the Upgrade's stone
  wall.
- **The stars are our own**, drawn on the CPU, in the spirit of the owner's reference (Fabrice Neyret's "realistic
  display of star in Hubble images", Shadertoy XdsGWs): a few hundred stars of varied brightness and colour (white,
  blue-white, red), each a bright point with a soft glow and thin cross-shaped spikes, the whole field turning and
  drifting slowly; a faint grain behind them. No code is taken from the shader.
- **Humility fades to black** instead of flashing.
- **The menu is affected too**: the text panel dissolves with the rest, so the last questions float as bare text.

## Constraints

- **Over the screen, not in it.** The effect is drawn on its own canvas laid over the game's, the way the Scanlines
  setting is (`src/ui/scanlines.ts`: device pixels, following the game canvas as the window changes, never in the
  way of a tap, under the virtual controller). The game's canvas and its drawing are unchanged; the ending's logic
  (codex.ts) only tells the overlay what has happened. Scanlines, when on, lie over this overlay.
- **Readable to the end.** The question text and the answer menu stay readable at every stage: where stars cover
  the text panel, its words are drawn again on top, light on the stars.
- **Flashes are gentle.** Each flash is one rise and fall of about a third of a second, eleven in all, minutes
  apart: never a strobe.
- **Every exit cleans up.** Failing a question, "Passage is not granted", a reload, quitting to the title: the overlay
  is cleared and hidden, and nothing of it is saved.
- **Controller and keyboard alike.** The answer menus and typed answers work as now.
- **Copyright.** The repos ship only pixels drawn for the port: the overlay's stars, glow and chunks are made by code
  at run time; the strokes are read from the player's own files as now.

## Approaches

- **(Chosen) An overlay canvas over the game's**, as Scanlines is, drawn in device pixels and animated while the
  chamber is on screen. The glow and stars can be smooth and high-resolution (a Vectrex line is not a pixel-art
  line), the game's own drawing is untouched, and covering the interface is just drawing over it. The cost: what
  captures the game canvas alone (bot.shot, the clip recorder) misses the overlay unless it composites it, as the
  recorder already does for Scanlines.
- **Into the game's own picture** (the 320x200 screen). Captures get it free, but the glow and stars would be as
  coarse as the tiles, and every redraw of the screen would have to draw it again.
- **A WebGL overlay**: the same as the chosen one on the GPU. More headroom, but new technology in a codebase that
  draws everything in 2D canvas, with fallbacks to write; the owner was content with the CPU.

## Settled after the builder check (my calls)

- **Humility's fade is the whole screen**, interface and view alike, then back: "everything", as the black stone is.
- **The overlay draws over the game's own thin strokes**: it reads the stroke pixels from the same pictures and lays
  the glowing lines exactly over them, additively, so the 1985 line underneath becomes the glow's core.

## Left to the builder

- How the overlay animates (a frame loop while the chamber is shown, stopped otherwise), the star count, drift
  speed, flash and glow timings and curves, and the chunks' shapes (rough-edged, irregular), sizes and order -
  within what is described above.
- How the corridor at the altar is drawn into the view for the chamber (the Remastered dungeon view, `corridorView.ts`
  / `dungeonView.ts`), and what shows during the darkness and the key picture before "Passage is granted" (1985's,
  as now, is fine).
- Exactly which interface pieces are covered at each stage, as long as the finale leaves the Codex and the current
  question in the stars and little else.
- How the infinity symbol's interior is found (its lobes filled from inside its outline in the picture's pixels, at
  run time), and the colour cycle's speed and blend.
- Whether the overlay cuts or fades out (briefly) at the return home.
- Whether bot.shot and the clip recorder composite the overlay (the recorder's composite.js already joins Scanlines).

## Revision (owner, 2026-12-13): tears, not chunks

After seeing the first build, the owner asked for the breaks to be tears burnt through the screen rather than chunks:

- **Tears on the game's own pixels.** Each answer burns ragged holes further, spreading from their edges over about
  1.5 s. The front wanders by the lava's noise (lavaEdges.ts), on whole screen pixels, so the tears read as pixel art
  from the game's own tiles. The view burns first, the frame and status panel from the fourth answer, the log from
  the eighth.
- **The lava's fringe.** From the hole outward: the stars, a one-pixel ember (three heats, flickering, my call so the
  edge stays readable against black space), the lava's dark crust, then its specks.
- **All consumed.** By the end of the eleventh answer nothing of the interface is left: the infinity question is asked
  with only the Codex, the stars and the words. The answer box's frame burns too; its answers float bare. Once all is
  consumed, the whole Codex is drawn, the words over it.
- **Fade to black, then home.** After the voice's sixth page the stars and the infinity fade to black (1 s), the black
  holds (0.4 s), then lifts off the plain screen (0.6 s) for the return home.

## Revision (owner, 2026-12-13): the chamber's opening and the voice

- **The altars ask in a small box.** At all eight Abyss altars, Virtue and Color are a two-column list low in the
  view, as the Codex's answers are, not a full-height menu.
- **The vision begins at the Key of Three Parts** (Remastered): the key is drawn over the Abyss corridor, and each
  syllable of the Word picked lights one of its arms (the stem, then the lower right, then the lower left) with the
  strokes' glow; a syllable rubbed out puts one out, a wrong Word puts them all out. Typed whole (Keyboard input), the
  arms light one after the other.
- **The tears burn from the middle of the Codex** outward.
- **Half black under the words** in the stars: the log, the answer list and the voice's box.
- **The voice in the play area's box** (the Dialog setting's Play, any look; Log unchanged): the Word's question, the
  eleven questions, what the voice asks above the din (its own page), the infinity question, and the voice's six
  closing pages. Narration and the answers given stay in the log, as at a shrine. With no one standing in the
  chamber's view, the box may hold eleven rows (my call), so the longest question is whole while it is answered.
- **No "The voice asks:" in Remastered** (owner, 2026-12-13): the eleven questions come without the label in the log;
  the classic look keeps it.
- **"Well versed" is the voice's too**: in the box with Play, up as long as the log's line waited, no key asked.
- **The altars' voice in the box too**: with Play, the altar's question and its "use thy stone" are the box's while
  they are answered, the narration before each colon ("… rings out:", "… says:") the log's; the small map stays off
  the log through it.
- **No lead-ins in Remastered** (owner, 2026-12-13): at the altars and the chamber's door, Remastered drops "A voice
  rings out:", "The Voice says:" and the "Color:" prompt (kept where the stone is typed, Keyboard input, as the
  prompt typed after); the voice's own words stand alone, in the box with Play, in the log with Log. Classic unchanged.
- **Music and sounds** (owner, 2026-12-13): the shrine tune, looped, from the chamber's sudden darkness to the
  infinity's Fanfare (the Upgrade (2001) Sound choice keeps its silence). Effects from the suites' own: a right
  answer's flash (the second shrine sound) and the fire growing (Immolate) in Remastered; a wrong answer, the Word
  too, the "failure" sound in any look (none in Upgrade, as 1985).
- **"I ask again" is the voice's**: in the box with Play, up as long as the log's line waited.
- **Where a wrong last answer sends the party** (Story and Modern; Classic as 1985, beside Lord British's castle):
  Mondain to the volcanic isle at the Abyss's mouth (the skull's square is sea, so the mouth: my call); Home to the
  start of the Avatar's virtue (their class), the game's own start squares; the others as 1985.
- **"Passage is granted." (and "not granted") are the voice's**: in the box with Play.
- **No save when the chamber sends the party out** (owner, 2026-12-13: harsh): the last save stays the one made on
  reaching the Abyss's last level; and U4's Pause menu gains Ultima V's **Load a save** (the last save or one of the
  seven before it, asked first; anywhere but over a command's menu).
- **The chamber is plain stone** (owner, 2026-12-13): behind the key and the vision, a dead end's walls (both sides and
  ahead) in the Abyss's set, untinted, so the flashes keep their own colours; not the corridor in the Abyss's light.
- **Humility's black falls under the Codex and the stars**: the rest of the screen goes dark, the strokes and stars shine on.
- **Infinity's white covers the whole screen** (rise 450 ms, hold 250 ms, fall 700 ms); the Codex turns to the infinity
  under it at its peak, and the ending's shakes come after, with the infinity shown.
- **No pop-in on reload**: U4's start-up makes the chosen look's tiles (and has the lettering) before the title draws,
  as U5's does. The sheets are precached, so the wait is the building; the 8 s and 4 s caps only cover a slow first
  visit or a failed fetch, past which the look comes in when ready, as before.
- **"I ask again" waits for A** with Play (owner, 2026-12-13): after a wrong Word or a wrong answer the voice's reply
  holds in its box until A, then the question comes again. The log keeps 1985's timed wait.
- **A door as passage is granted** (owner, 2026-12-13): the plain stone's wall ahead becomes the corridor's door
  ahead (its rough stone arch), drawn as the voice grants passage and kept through the questions.
- **Truth, Love and Courage flash over the whole screen** (owner, 2026-12-13); the virtues' stay in the view.
- **The shake fills its edge with stars**: the overlay draws itself moved instead of being moved, and the sky is drawn
  again into the edge opened, so none of the screen under it peeks through.
- **The log is hidden under the infinity** with Play, the voice's pages being in its box; with the log as the Dialog,
  the log's words stay, the pages being there.
- **The six pages beside the infinity** (owner, 2026-12-13): with Play, the voice's pages under the infinity are in a
  column right of the view (from column 24, 15 wide), the first on the top row and each a line lower than the one
  before. The speech box takes an optional column for this (speech.ts speakFrom), U5's boxes unchanged.
- **Keys to go on, the key's flash, the way home** (owner, 2026-12-13): in Remastered the chamber waits for a key
  after the sudden darkness, after the key is used, and after passage is granted (read in the box with Play). Then the
  lit key strobes for a second (KEY_FLASH_MS, four beats) before it goes out. In Story and Modern, when the last answer
  sends the party Home or to Mondain, the world is drawn again with the moongate sound and the log says "You
  feel... empty inside, that you missed something..." (the owner's own words), waiting for a key.
- **A sound for each right answer** (owner, 2026-12-13): one chime and the fire for all eleven grew tiresome. Each
  right answer now has a sound of its own from the adventure (soundMap.ts codexFlash, by the answer): Honesty a
  spell's notes, Compassion the healer's cure, Valor a fight won, Justice the guards' alarm, Sacrifice a field dispelled,
  Honor a new level from Lord British, Spirituality a ladder climbed (not
  the moongate, heard soon after), Humility the shrine's chime, Truth the 45-point spell's notes, Love the whirlpool,
  Courage a fight begun. The fire's sound is gone.
- **The key's sound** (owner, 2026-12-13): the twister's rush (as a twister swallows a creature) plays as the key
  flashes, passage granted (soundMap.ts codexKey).
- **The frame after the pages** (owner, 2026-12-13): the six pages' boxes beside the infinity were framed over the
  screen's own frame, and putting them away left gaps once the stars faded. The screen is laid out again (the log
  kept) right after the sixth page, while the stars still cover it.
- **The log hidden at the last two questions** (owner, 2026-12-13): with Play, the log is left out from the din's
  question through the Infinity question (the `quietLog` event), as under the infinity, and shown again once the
  answer is given, before a wrong one's line.
- **The altars' stones sounded** (owner, 2026-12-13): on an altar of the Abyss, a stone used right plays the orb's
  sound (altarRight), and a wrong virtue, a wrong stone or one not held plays blocked (altarWrong); B plays nothing.
  Any look. The altar rooms' key stones too: the orb for the right four, blocked for wrong ones or a part held.
- **The chamber's tune a second late** (owner, 2026-12-13): the eighth altar's sound (altarRight) hid the start of
  the shrine tune at the sudden darkness; the tune now starts a second after the darkness is said.
- **The return home a story page** (owner, 2026-12-13): the plain screen after the fade read as sent back to
  Britannia. In Remastered the fade now opens onto a story page: black but for the view (dark, then the stone circle)
  and the pages in a box beside it, from the top a line lower each, the congratulations last; no frame, and no log
  where the box speaks. The vision's overlay holds the page till the game goes to the title. Retro keeps the plain
  screen and the log.
- **The empty chamber quiet** (owner, 2026-12-13): no music from the sudden darkness through the key and the Word
  (a silent set piece, emptyChamber); the shrine tune, looped, begins as passage is granted. This replaces the
  second's delay after the altar's sound. Every look.
- **No log in Infinity's blink** (owner, 2026-12-13): the log came back between Infinity chosen and the infinity
  shown, during the white flash. Right, it now stays hidden into the infinity (whose own quiet takes over); only a
  wrong last answer brings it back, for the way out.
- **Every line read with a key** (owner, 2026-12-13): in Remastered the chamber's lines that went on by themselves
  now wait for A: "well versed" (its box's page, with Play), the rumbling floor, "not pure" in the log, and each way
  out - the wrong Word's, not eight, not ready, a question failed, the universe not answered - before the party is
  sent out. Retro keeps 1985's timed waits.
