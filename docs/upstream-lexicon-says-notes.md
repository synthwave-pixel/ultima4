# Upstream PR #38: a game's own rule for a word heard (`Lexicon.says`) — working notes

2026-11-19. For ultima5, on `origin/main` (independent of #36 and #37, which touch neither file): worktree
`ultima5/.worktrees/lexicon-says`, branch `lexicon-says`, commit `60346c1`. Plan "loose ends", task 2. No behaviour
change for Ultima V.

## The problem

`words.ts` learns and matches words Ultima V's way: a word heard says a game's word when it begins with it
(`saysWord`, ULTIMA_6f1e), and `Vocabulary.learn` keeps a word whose stub of three letters or more the game answers
to. Ultima IV's townsfolk (and its shrines, Hawkwind, Lord British) match typed words as C_A4B4 does
(`strnicmp(keyword, typed, 4)`, the port's `talk.ts matches`): the first four letters; a keyword shorter than four
letters only whole. Twenty-two of the TLKs' keywords are three letters or two - BEG (three beggars), USE, IT (Brigant),
RUM, INN, KEY, OAK, DIE, SUN, YEW, RED, BEH, AXE, ALE, MIX, UG, ONE, OM - and every one's own word is said in some TLK.
Under Ultima V's rule the port learnt "beggars" and "begone" for BEG, "items" and "itself" for IT, "useful" for USE,
and offered the topic under such a word, which neither 1985 nor the port's own Keyboard input answers to; the mantras
pulled in "behind", "summon", "lumber" (fixing-1985.md, plan 6a's note). Nothing Ultima IV-only could reach
`learn`'s prefixes or `fitsStub`.

## The design

- `Lexicon.says?: (word, heard) => boolean` - the game's rule, word first (the game's), heard second, as `saysWord`.
  A function-typed property, not a method (lint's unbound-method: words.ts takes it off the lexicon).
- `words.ts`: a module `says` (the game's, else `saysWord`) behind `fitsStub` (so `forStub`'s labels), `sayable`, and
  `forStub`'s backwards search (Goeth's; four-letter stubs, the same either way); `learn` and `answersTo`, where a game
  gives a rule, keep a word some answer says by it - else exactly today's code.

## Log

- Test first: "hears a word by the game's own rule where it gives one, Ultima V's otherwise" failed on learning
  (`[true, true, true, false]` for beggars, begone, shadows, heal). My first Ultima V expectation was wrong - forStub
  offers the shortest fitting word, `begone` not `beggars` - corrected to what the code always did.
- Lint failed once on `says?(...)` as a method (unbound-method at its two call sites): made a property.
- Suites in the worktree: 296 files, 2385 passed, 5 skipped; nodata 65 files, 548; tsc, lint, build, prettier clean.
- Merged into ultima4 main (`1c384ac`). Ultima IV's lexicon gives C_A4B4's rule in the same plan's task 3.
