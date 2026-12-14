# Ultima IV: the polish gaps (2026-12-14)

The places the shrines' and the Codex's polish hadn't reached, found by reading the code. Each item: what the port does now, what 1985 did, what's proposed, and what's open for the owner.
Sounds are reused from the bank (`web/src/audio/sfxManifest.json`, the same names in the Classical, Electronic and
Ambient suites); "1985: none" sounds have no speaker form, so the PC Speaker suite stays as 1985 was.

Order: the shake comes first, because the Abyss's mouth needs it.

## 1. The screen shake, outside the Codex

- [x] Decided
- [x] Built and tested
- [x] Seen in the game (Enhanced, Remastered tiles)

**Now:** the view shakes only in the Codex (`codex.ts shake`). Elsewhere only the clicks play (`shakeClicks`).

**1985** (`shakefx`, the view shaken up and down four times) shakes at:

- the Candle lit at the Abyss;
- the Skull, held aloft or cast in: three shakes with the view flashed between;
- the Tremor spell;
- everyone struck (C_1584): a whirlpool; a twister (four times); a pirate's broadside; a chest's bomb; a dungeon's
  fire field, falling rocks or pit; a fire field or lava in Britannia and the towns.

**Proposed:**

- Move the Codex's shake into `sounding.ts` as one shared shake, and call it at every 1985 site above, in every look.
- Draw the Skull's flashes between the shakes with the existing `flash` (Retro inverts, Enhanced pulses).
- Check that the shake moves Enhanced's smooth map layer, not just the framebuffer page the Codex shakes.

**Decided (2026-12-14):** no shake for lava. (The port already burns each member on lava rather than striking the
party, so only the everyone-struck sites above shake: the bomb, the dungeon's traps, the broadside, the whirlpool, the
twister.) No new setting.

**Built:** `sounding.ts shakeView` (the Codex's shake, moved) and `shakeAfter`/`shaken`, at the Candle, the Skull,
Tremor and every everyone-struck site (`wanderers.ts partyHit`). The shake moves the framebuffer's view, which
Enhanced's map is drawn from: seen moved in the running game, the band it opens black, as 1985's.

## 2. The Abyss's mouth: the Bell, the Book, the Candle, the Skull cast in

- [x] Decided
- [x] Built and tested
- [x] Seen in the game (Enhanced, Remastered tiles)

**Now:** a log line each in every look. Only the Candle and the Skull sound (the tremor), and nothing shakes.

**1985:** the Bell and the Book are silent. The Candle sounds the tremor and shakes. Casting the Skull in sounds the
tremor and shakes three times, the view flashed between.

**Proposed:**

- Every look: the 1985 shakes and flashes (item 1).
- New sounds, reused from the bank:
  - Bell: `chime` (bells struck low).
  - Book: `gatein` (a timpani stroke under a rising chord).
  - Candle: `cue:TorchIgnite`, then the tremor and the shake.
  - Skull cast in: `possess` (a low, dark chord) before the three shakes.
- Dialog Play: the four lines in the dialog box, each waiting for A, as the shrines' visions and the Codex's lines do.
  The log stays out of the way meanwhile, as in the Codex.

**Decided (2026-12-14):**

- The Skull's flashes, held aloft or cast in, are tinted purple (Spirituality's stone, the Codex's colours).
- The Bell, the Book and the Candle each flash the screen in the colour the Codex's finale gives their principle:
  the Bell (Courage) red, the Book (Truth) blue, the Candle (Love) yellow. They flash when used rightly at the
  mouth, and when found (item 3).
- Builder's call: the coloured flashes are Enhanced's. Retro keeps 1985's: the Skull's flashes inverted, no flash for
  the Bell, the Book and the Candle.

**Built:** the flashes are an overlay over the canvas (`ui/tintFlash.ts`, the Codex's `flashAt` pulse): the three over
the whole screen, the Skull's over the view only. Sounds as proposed; the lines in the box in Dialog Play.

## 3. Finding the quest's things

- [x] Decided
- [x] Built and tested
- [x] Seen in the game (Enhanced, Remastered tiles)

**Now:** each find is "You find…" and its line, with no sound and no picture, in every look:

- the eight runes;
- the eight stones;
- the Bell, Book, Candle, Skull, Horn and Wheel;
- the mystic arms.

**1985:** the same, silent.

**Proposed:**

- Every look with a sound suite: `sceptre` (Ultima V's "reclaimed" phrase: a flute's falling line over a harp) on each
  of the quest's finds. The same sound for every find, so it comes to mean "a piece of the quest".
- Enhanced:
  - The find's line in the dialog box in Dialog Play, waiting for A.
  - A moment's pulse in the virtue's colour for a rune or a stone, the Codex's colours (`codexStarsOverlay.ts`).
- Remastered: a rune's letter shown with the line, from the rune lettering the look already has
  (`standard-runes.png`).

**Decided (2026-12-14):** as proposed, the Bell, the Book and the Candle flashing in their principles' colours
(item 2).

**Built, one change (builder's call):** in Enhanced, a rune found is shown in the view as its shrine shows it at an
elevation (`shrine.ts drawRune`), rather than a letter; with Dialog Play, under the box with its words
(`speech.ts speakingOver`), the map back once they're read; with Log, till a key. The mystic arms sound too, with no
flash (no colour of their own).

## 4. The Horn and the Wheel

- [x] Decided
- [x] Built and tested
- [x] Seen in the game (Enhanced, Remastered tiles)

**Now and 1985:** both silent. (The Bell, Book and Candle work only at the Abyss's mouth: item 2.)

**Proposed:**

- Horn: `raise`, a horn call already heard from Lord British and the healers.
- Wheel: `artifact`, Ultima V's sound for using a magic thing.

**Decided (2026-12-14):** as proposed.

**Built:** `hornBlown` (`raise`) and `wheelMounted` (`artifact`) in `soundMap.ts`, silent on the PC speaker.

## 5. The web game

- [ ] Decided
- [ ] Done

**Now:** every release since v1.0.6 says the web game isn't updated. GitHub Pages isn't enabled for the repository,
and the site's deploy jobs are skipped for a pre-release.

**Proposed:** you turn on Pages (repository Settings, Pages, source GitHub Actions). Then the next release is a full
release rather than a pre-release, so the site job deploys.

**Open:** is the web game meant to be live, or kept back on purpose?
