# One tune for the gypsy's questions in both games (short design)

## Intent

The owner wants the gypsy's virtue questions to sound the same in both games (2026-11-26).

- **Ultima IV:** the story is silent until the fair. The Upgrade's **Towns** tune plays from the fair's page through
  the gypsy's cards, the abacus and her farewell (`u4/audio/soundMap.ts` `fair`, occasion `introduction`; arrangements
  in `u4/audio/tunes.ts` U4_PICKS TOWNS).
- **Ultima V:** character creation (the same questions, with its cards) plays the Ultima V Upgrade's **Amiga** theme
  (`game/intro.ts` `playTune(g, Tune.Amiga)`; `audio/soundtracks.ts` AMIGA.XMI).

The owner chose Ultima IV's Towns tune for both.

## Goals

- In Ultima V, character creation plays Ultima IV's Towns tune instead of the Amiga theme. It starts where the Amiga
  theme starts now, plays for as long as the Amiga theme now does, and in the same arrangement Ultima IV plays at the
  gypsy:
  - **Classical:** consort.
  - **Electronic:** Remastered's synth voices.
  - **Remastered:** Remastered's synth voices.
  - **Original:** the Upgrade's General MIDI.
- Ultima IV is unchanged.

## Non-goals

- Ultima V's story pages (Stones, Halls, Greyson) and every other placement.
- Ultima IV's silence before the fair.

## Anti-goals

- Shipping anything of EA's. The tune is the Ultima IV Upgrade's arrangement: freeware, already bundled and credited
  by the Ultima IV port. Ultima V gets only the rendered Opus files it plays, with the same credit (the Upgrade's
  freeware terms, the Moongates Annex, the MuseScore General SoundFont's licence).

## Constraints

- An Ultima V PR. Ultima IV then takes it in a merge of Ultima V's main.
- In Ultima IV's build:
  - Ultima V's music is left out (`vite.config.ts` `withoutUltima5Music`). Whatever Ultima V adds must not ship
    twice there, or break that filter.
  - Ultima IV's own Towns renders stay its own.
- The Amiga theme's files stay in Ultima V, unplayed, so switching back is one line. Its manifest entry stays.

## Approaches

1. **(Chosen) Ultima V plays copies of Ultima IV's Towns renders.**
   - Copy the renders (original, remastered, consort) into Ultima V's music folder, with a manifest entry and the
     credit.
   - Add a tune for them (a 17th, or a named set piece) that character creation asks for.
2. **Ultima V renders the tune itself from LARGE.XMI.** Rejected: it brings Ultima IV's render tooling and source file
   into Ultima V for one tune.

## Left to the builder

- How the extra tune enters Ultima V's tune list, manifest and picks without disturbing the Upgrade's sixteen, and the
  dev sound page.
- Tests:
  - creation asks for the new tune;
  - each soundtrack resolves to the arrangement above;
  - the manifest's files exist;
  - Ultima IV's build still leaves out Ultima V's music, and still plays its own Towns at the gypsy (after the merge).
