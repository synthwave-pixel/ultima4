# Ultima IV's publication check (step 13a)

2026-11-21. Step 13a of `docs/u4-release-audit.md` (section 7, item 1): before the owner decides where Ultima IV is
public (decision 1), what making this repository public with its history would publish that it should not. The owner
has chosen to keep it private until the builds are tested; nothing here changed its visibility, and nothing was pushed.

The check is `web/tools/u4-publish-check.ts`, its test `web/tests/u4/publishCheck.test.ts`. Run from `web/`, with
Ultima IV's files in `gamedata/` (`gamedata/README.md`) and `ultima5/main` fetched:

    node --import ./tools/node-ts.mjs tools/u4-publish-check.ts [--out=<file>] [--tree=<ref>] [--personal=<string>]...

It reads the owner's name and email from the local git config (and stops, exit 2, without them), the login from the
system, any further strings from `--personal` or `U4_PUBLISH_PERSONAL`, and never writes them down: the report names a
detail's kind and place only, a path that holds one without the path, the walkthroughs by number, and of Ultima IV's
text the place, the number of words and the game's file, never the words. It exits 1 while the game's bytes, a guide's
file or words, or a personal detail of Ultima IV's own is in the tree (upstream's own lines are listed, not counted);
what is only in the history, and Ultima IV's text, are for the owner's ruling. The run in section 5 is of the tree at
`3d8f33f` and the history of every ref (local and remote-tracking branches; the stash left out): 751 commits, 4298
blobs. It exits 0.

## 1. In short

- **The game's files: none of Ultima IV's, in the tree or the history.** No blob, at any path it was ever at, is byte
  for byte a file of `gamedata/ultima4`, `gamedata/steam-ultima4`, `gamedata/other` (the Apple II, C64 and SMS editions,
  the Upgrade) or a zip under `gamedata/`, but the Upgrades' music: the Ultima 4 Upgrade's `LARGE.XMI`
  (`web/public/u4music/`, committed in plan 11c with its credits, freeware by its readme; allowed by name in the check)
  and the sixteen Ultima V Upgrade `.XMI` in `web/public/music/` (ultima5's, as ultima5 publishes them). No path is
  named as one of the game's files. No binary over 32 KiB lies outside the allow-list; two shared pictures were looked
  at and allowed by name (`docs/controller.png`, the port's controller screen; `docs/macos-open-anyway.png`, a macOS
  dialog). The allow-list's `web/public/` holds the port's Apple II and C64 tile sheets made from those editions
  (`web/public/graphics/apple2-u4-tiles.png`, `apple2-u4-mono.png`, `c64-u4-tiles.png`), the owner's exception of
  2026-11-19 (`docs/u4-looks-audit.md:364`, `:417`): allowed, not unseen.
- **Personal details: none left in Ultima IV's own lines.** Two home-folder paths were in Ultima IV's audits and are now
  repo-relative. In upstream's own lines (ultima5's files, already public there): 11 lines in two files
  (`web/tests/steamFind.test.ts`: the owner's home folder on 4 lines, the owner's account name on 6;
  `docs/superpowers/plans/2026-11-05-steam-release.md:174`: the account name). In the history only: the two audits'
  earlier versions (4 and 13) with the home folder, and 4 earlier versions of `steamFind.test.ts`. No path, binary or
  commit message holds one. **The commits themselves do**: 425 commits carry the owner's name or personal email as
  author or committer, 15 another address that is not a noreply one, 311 only GitHub noreply addresses.
- **Ultima IV's text: 698 places in 125 files, for the owner's ruling** (696 quotes and 2 runs of ten words or more
  outside quotes): `docs/` 265 in 32 files (11 of them upstream's, in Ultima V's documents), `web/tests/u4` 320 in 53
  files (315 in the tests' literals), `web/src/u4` 107 in 38 files, **46 of them in string literals in 18 files, which
  the build ships**, and Ultima IV's tools 6 in 2 files. 52 are of ten words or more, the longest 26 (a test's run of
  lines) and 18. Nearly all are AVATAR.EXE's messages; the rest the .TLK files' words, TITLE.EXE's, CHOICE.EXE's, and
  the copies' manuals and GOG's notes. Four commit messages quote it (3 to 5 words). Three long passages in the
  documents were put in the port's words (section 2); the rest are listed in section 5.
- **The walkthroughs: absent.** No blob is a file of `gamedata/walkthroughs`, and no ten words in a row of one are in
  the tree, the history or a commit message. Each guide kept thousands of runs to look for (the six files: 53 - the
  folder's README - 2461, 30210, 3365, 3437, 2684), so none was emptied by the filters.

## 2. What was fixed (new commits; no history rewritten)

- `docs/u4-looks-audit.md:24`: the reference sources' folder given as the checkout's `reference/` (ignored by git), not
  a path under the owner's home folder.
- `docs/u4-walkthrough-audit.md:13`: Ultima V's port as "a checkout of synthwave-pixel/ultima5", not a path under the
  owner's home folder.
- Three passages of the game's text, each of two sentences or more, told in the port's words with their places kept:
  the Abyss's answer that the PC leaves unread (`docs/fixing-1985.md:109-113`, 17 words and an elided rest); the
  ending's six pages and its congratulations (`docs/u4-endgame-audit.md:169-174`, about 35 words in three quotes); the
  list after GOG's FIXES.TXT in the groundwork plan (`docs/superpowers/plans/2026-11-17-u4-groundwork.md:196`, 28
  words of the file's 70).

The earlier wordings of all five stay in the history, and decision 1's (a) publishes them. Nothing else was edited:
single-sentence quotes are the owner's to rule on, and the shared files change upstream first.

## 3. For the owner's ruling

1. **The commits' addresses.** Publishing the history publishes the author and committer of every commit: the owner's
   name and personal email on 425 (every commit made in a local session, this step's among them), and another
   non-noreply address on 15. Only a history rewrite or a fresh export (decision 1's (b)) changes that; under
   decision 1's (a), as approved, they go public. Later commits can use the GitHub noreply address
   (`git config user.email`), which changes nothing already committed.
2. **Ultima IV's words in the engine** (`web/src/u4`, 46 literals in 18 files, the longest 10 words: `talk.ts`'s join
   and give lines, 14; `title.ts`'s menu lines, 4; `journalPages.ts`, 4; `patches.ts`'s `why` notes after GOG's
   FIXES.TXT, 4; `journalHints.ts`, 3; `newGame.ts`'s name prompt, 2; `soundMap.ts`, 2, the messages a sound is
   keyed to; and a message or two of three to five words in `attack.ts`, `care.ts`, `cheats.ts`, `chest.ts`,
   `combat.ts`, `journal.ts`, `lordBritish.ts`, `provisions.ts`, `shops.ts`, `town.ts`, `wanderers.ts`). These ship in every build,
   which the spec's anti-goal "Shipping Ultima IV's text" forbids unless short messages are ruled acceptable, or read
   from the player's AVATAR.EXE and TITLE.EXE at run time as most of the game's text already is
   (`web/src/u4/data/*Text.ts`). The other 61 places in `web/src/u4` are comments. Ultima IV's tools add 5 literals
   (`web/tools/pilot/u4/bot.js`, 4, the screen's words the pilot answers; `web/tools/art/u4c64.ts`, 1), never built.
3. **Ultima IV's words in the tests** (`web/tests/u4`, 320, nearly all literals: the tests assert the game's text as
   the engine says it, for instance `inn.test.ts:85`, 18 words). They never reach a build. They could be accepted as
   quotation for testing, or made to compare against what the player's files hold (the tests already read them).
4. **Ultima IV's words in the documents** (`docs/`, 254 in Ultima IV's own, most of three to six words; the longest a
   shrine's vision at `docs/u4-virtue-audit.md:242`, 18 words, and `:222`, 15). Accepted as quotation, shortened, or
   left out of a public copy (decision 1's (b) would leave `docs/superpowers/`, 96 of them, out anyway).
5. **Commit messages** quoting Ultima IV: four, of three to five words, in the history for good under (a).
6. **Shared files** (ultima5's, public there already): `web/tests/steamFind.test.ts` and
   `docs/superpowers/plans/2026-11-05-steam-release.md` carry the owner's home folder and account name; a change
   upstream, then merged. The sixteen Ultima V Upgrade `.XMI`, and the 11 places in Ultima V's documents where its
   words are also Ultima IV's (`docs/clues.md`, 9, names and phrases the two games share; `docs/features.md:287`;
   `docs/standard-originals.md:160`), are listed for completeness.

## 4. How it checks, and what it does not

- **Where it looks**: every blob of every ref, at every path it was ever at (the path `rev-list --objects` first saw
  it at, and each commit's own changes, merges against each parent); the tree is `HEAD` or `--tree`.
- **Bytes**: each blob's git id (`sha1("blob <size>\0" + bytes)`) against every file of the two copies and
  `gamedata/other` (sub-folders too: the Upgrade's, Steam's DOSBox and extras) and in every zip under `gamedata/`,
  each zip whole as well; an empty file is no one's; a zip that does not read whole stops the check. A file changed by
  a byte, or one embedded in another, is not found that way; the name check (a path named as a file of the two copies
  or the Upgrade) and the binary check (over 32 KiB, outside `web/public/`, `web/art/`, `art/`, `promo/`,
  `screenshots/`, `showcase/`, `docs/art/`, `docs/screens/`, the banner, the two pictures above, `desktop/build/`, the
  Android resources and Gradle's wrapper) are the nets behind it.
- **Personal details**: `/Users/<login>`, `/home/<login>` and `C:\Users\<login>` (one backslash or two), the owner's
  login told from others, CI's, the Steam Deck's, the documents' placeholders and the tests' made-up people left out;
  the owner's full name (any case), surname (as written), email, and the account name in the email; every other
  address the commits carry; in text files by line, in binaries read as Latin-1 (metadata, text chunks), in the paths
  themselves, and in the commit messages. In a file upstream has too, a line upstream's version also has is upstream's;
  any other is Ultima IV's and counts. The first name alone is not looked for: it is a common English word.
- **Ultima IV's text**: the game's strings (runs between control bytes in its .TLK and .EXE files, an EXEPACKed .EXE
  read unpacked too, and the copies' .DOC and .TXT), as words. A quote - "...", “...”, within a paragraph (so across
  a wrapped line), a code span in prose, and in code every string, template and regular-expression literal - is
  listed when all its words, three or more, are one of the game's strings or a stretch of one, or when it holds a run
  of four or more of them with two words of four letters (the longest run told); six or more where only the manuals'
  prose has them, as three words there are as likely a common phrase; a file's name in quotes, and letters standing
  alone (a picture drawn in a string), are not counted. A run of ten or more of the game's words in a row is listed
  even unquoted, unless a quote as long already tells it. Read: `docs/`, `web/tests/u4`, `web/src/u4`, and Ultima
  IV's tools (`web/tools/sim`, `web/tools/pilot/u4`, `web/tools/*/u4*`, `known4.ts`), in the tree; and the commit
  messages. Not read: the history's earlier wordings of files (the three passages above among them), single-quoted
  spans and blockquotes in prose without quote marks shorter than ten words, a run of two or three of the game's words
  inside a longer quote, and Ultima V's other files.
- **The walkthroughs**: each guide's file by git id; and any ten words in a row of a guide, leaving out the game's own
  words (the guides quote them) and lists (one small word in ten at most: the virtues in order, a row of names, which
  any guide writes the same), in the tree, the history and the commit messages.

## 5. The report, as the check wrote it

The tree at `3d8f33f1c9`; 751 commits, 4298 blobs. 0 to fix before publishing.

### The game's files, byte for byte (17)

- `web/public/music/AMIGA.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/AMIGA.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/BLCKTHRN.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/BLCKTHRN.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/BRITLAND.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/BRITLAND.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/ENGGMNT.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/ENGGMNT.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/FANFARE.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/FANFARE.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/GREYSON.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/GREYSON.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/HALLS.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/HALLS.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/HORNPIPE.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/HORNPIPE.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/LADYNAN.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/LADYNAN.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/MONARCH.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/MONARCH.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/REUNION.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/REUNION.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/RULEBRIT.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/RULEBRIT.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/STONES.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/STONES.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/TRNTLLA.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/trntlla.xmi`, in the tree (shared file, from ultima5)
- `web/public/music/U5THEME.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/U5THEME.XMI`, in the tree (shared file, from ultima5)
- `web/public/music/WRLDBLW.XMI` = `Ultima_V_-_Warriors_of_Destiny_1988.zip:ultima5/upgrade/WRLDBLW.XMI`, in the tree (shared file, from ultima5)
- `web/public/u4music/LARGE.XMI` = `ultima4/upgrade/LARGE.XMI`, in the tree; allowed: the Ultima 4 Upgrade’s music, freeware by its readme, with its credits in web/public/u4music/README.txt

### Paths named as the game's files (0)

None.

### Binary blobs over 32 KiB outside the allow-list (0)

None.

### Personal details in Ultima IV's own lines (0)

None.

### Personal details in upstream's own lines, from ultima5 (11)

- `docs/superpowers/plans/2026-11-05-steam-release.md:174`: the owner’s account name
- `web/tests/steamFind.test.ts:12`: the owner’s home folder
- `web/tests/steamFind.test.ts:31`: the owner’s home folder
- `web/tests/steamFind.test.ts:38`: the owner’s account name
- `web/tests/steamFind.test.ts:78`: the owner’s home folder
- `web/tests/steamFind.test.ts:79`: the owner’s home folder
- `web/tests/steamFind.test.ts:136`: the owner’s account name
- `web/tests/steamFind.test.ts:141`: the owner’s account name
- `web/tests/steamFind.test.ts:147`: the owner’s account name
- `web/tests/steamFind.test.ts:156`: the owner’s account name
- `web/tests/steamFind.test.ts:179`: the owner’s account name

### Personal details only in the history (3 paths)

- `docs/u4-looks-audit.md`: the owner’s home folder, in 4 versions
- `docs/u4-walkthrough-audit.md`: the owner’s home folder, in 13 versions
- `web/tests/steamFind.test.ts`: the owner’s account name, the owner’s home folder, in 4 versions

### Paths that hold a personal detail themselves (0)

None.

### Commit messages with personal details (0)

None.

### The commits’ authors and committers

- the owner’s name and email: 425 commits
- another address: 15 commits
- a noreply address: 311 commits

### Ultima IV's text in its documents, tests, engine and tools, by file (698: 696 quotes, 2 unquoted runs; 366 in code's literals)

- `docs/clues.md`: 9, at lines 109, 113, 132, 287, 382, 431, 443, 461, 554; the longest 5 words; from AVATAR.EXE, BRITAIN.TLK, COVE.TLK, EMPATH.TLK, HISTORY.TXT, MAGINCIA.TLK, SERPENT.TLK, SKARA.TLK, THEBOOKO.DOC, THEHISTO.DOC, ULTIMA4.TXT, WISDOM.TXT; 9 upstream's
- `docs/features.md`: 1, at line 287; the longest 5 words; from TITLE.EXE; 1 upstream's
- `docs/fixing-1985.md`: 56, at lines 40, 51, 86, 110, 297, 300, 324, 333, 355, 357, 363, 371, 375, 382, 384, 388, 391, 401, 410, 414, 415, 416, 439, 444, 531, 536, 537, 540, 574, 609, 614, 620, 622, 644, 658, 669, 681, 685, 715, 720, 721, 745, 781, 789, 795, 993, 1019, 1021, 1057, 1062, 1107; the longest 9 words; from AVATAR.EXE, BRITAIN.TLK, HISTORY.TXT, LCB.TLK, LYCAEUM.TLK, MOONGLOW.TLK, THEHISTO.DOC, TITLE.EXE, ULTIMA4.TXT
- `docs/standard-originals.md`: 1, at line 160; the longest 5 words; from TITLE.EXE; 1 upstream's
- `docs/superpowers/plans/2026-11-17-u4-groundwork.md`: 4, at lines 136, 167; the longest 5 words; from AVATAR.EXE, BRITAIN.TLK, MINOC.TLK, SERPENT.TLK
- `docs/superpowers/plans/2026-11-18-u4-combat.md`: 3, at lines 71, 143, 200; the longest 3 words; from AVATAR.EXE
- `docs/superpowers/plans/2026-11-18-u4-cutover.md`: 3, at lines 97, 105, 149; the longest 6 words; from AVATAR.EXE, TITLE.EXE, ULTIMA4.TXT
- `docs/superpowers/plans/2026-11-18-u4-dungeons.md`: 14, at lines 78, 116, 117, 118, 134, 164, 165, 197, 207, 227, 229, 230, 231, 332; the longest 10 words; from AVATAR.EXE, SERPENT.TLK
- `docs/superpowers/plans/2026-11-18-u4-items.md`: 8, at lines 39, 40, 44, 46, 49, 104; the longest 5 words; from AVATAR.EXE
- `docs/superpowers/plans/2026-11-18-u4-journal.md`: 4, at lines 11, 72, 131, 137; the longest 4 words; from AVATAR.EXE, COVE.TLK, MOONGLOW.TLK, PAWS.TLK, SKARA.TLK, TRINSIC.TLK
- `docs/superpowers/plans/2026-11-18-u4-magic.md`: 1, at line 35; the longest 4 words; from AVATAR.EXE
- `docs/superpowers/plans/2026-11-18-u4-shops.md`: 7, at lines 30, 35, 39, 43, 45, 83, 99; the longest 8 words; from AVATAR.EXE
- `docs/superpowers/plans/2026-11-18-u4-towns-talk.md`: 7, at lines 38, 41, 55, 122, 136, 147; the longest 6 words; from AVATAR.EXE
- `docs/superpowers/plans/2026-11-18-u4-virtue.md`: 3, at lines 16, 135, 153; the longest 5 words; from AVATAR.EXE, BRITAIN.TLK, JHELOM.TLK, MAGINCIA.TLK, MINOC.TLK, MOONGLOW.TLK, TRINSIC.TLK, VESPER.TLK
- `docs/superpowers/plans/2026-11-19-u4-abyss.md`: 8, at lines 25, 57, 64, 133, 134, 172, 174, 175; the longest 5 words; from AVATAR.EXE, COVE.TLK, EMPATH.TLK, SERPENT.TLK
- `docs/superpowers/plans/2026-11-19-u4-codex.md`: 3, at lines 22, 37, 121; the longest 8 words; from AVATAR.EXE, COVE.TLK
- `docs/superpowers/plans/2026-11-19-u4-effects.md`: 1, at line 60; the longest 3 words; from AVATAR.EXE
- `docs/superpowers/plans/2026-11-19-u4-gypsy.md`: 6, at lines 125, 137, 218, 266, 267; the longest 7 words; from TITLE.EXE
- `docs/superpowers/plans/2026-11-19-u4-looks-c64.md`: 1, at line 25; the longest 6 words; from AVATAR.EXE, ULTIMA4.TXT
- `docs/superpowers/plans/2026-11-19-u4-loose-ends.md`: 6, at lines 235, 236, 238, 239, 240, 266; the longest 3 words; from AVATAR.EXE, HISTORY.TXT, KEYBOARD.DOC, THEHISTO.DOC, ULTIMA4.TXT
- `docs/superpowers/plans/2026-11-19-u4-title-view.md`: 6, at lines 7, 9, 26, 109, 117, 156; the longest 4 words; from AVATAR.EXE, BRITAIN.TLK, HISTORY.TXT, MOONGLOW.TLK, THEHISTO.DOC, TITLE.EXE, ULTIMA4.TXT
- `docs/superpowers/plans/2026-11-19-u4-ztats.md`: 4, at lines 98, 99, 127, 139; the longest 3 words; from AVATAR.EXE
- `docs/superpowers/plans/2026-11-21-u4-pilot-below.md`: 1, at line 219; the longest 3 words; from AVATAR.EXE
- `docs/superpowers/plans/2026-11-21-u4-rulings-after-12d.md`: 3, at lines 44, 109, 110; the longest 3 words; from AVATAR.EXE
- `docs/superpowers/plans/2026-11-21-u4-rulings-after-12e.md`: 2, at lines 41, 44; the longest 3 words; from AVATAR.EXE
- `docs/superpowers/plans/2026-11-21-u4-sweep.md`: 1, at line 37; the longest 3 words; from AVATAR.EXE, TITLE.EXE
- `docs/u4-dungeon-audit.md`: 15, at lines 64, 71, 73, 82, 83, 85, 98, 104, 111, 127, 138, 144, 172; the longest 10 words; from AVATAR.EXE, SERPENT.TLK
- `docs/u4-endgame-audit.md`: 33, at lines 30, 32, 37, 40, 52, 61, 62, 94, 119, 123, 124, 125, 132, 134, 135, 136, 137, 139, 141, 143, 148, 149, 150, 151, 152, 206, 211, 290; the longest 14 words; from AVATAR.EXE, BRITAIN.TLK, HISTORY.TXT, MOONGLOW.TLK, THEHISTO.DOC, TITLE.EXE, ULTIMA4.TXT
- `docs/u4-port-analysis.md`: 1, at line 155; the longest 5 words; from AVATAR.EXE
- `docs/u4-sound-audit.md`: 18, at lines 35, 159, 160, 161, 166, 175, 211, 296, 331, 333; the longest 6 words; from AVATAR.EXE, DEN.TLK, MAGINCIA.TLK, SERPENT.TLK, YEW.TLK
- `docs/u4-virtue-audit.md`: 32, at lines 32, 33, 46, 60, 98, 113, 119, 144, 148, 163, 168, 170, 171, 173, 175, 176, 182, 183, 184, 185, 205, 206, 209, 222, 242, 244, 247; the longest 18 words; from AVATAR.EXE, BRITAIN.TLK, DEN.TLK, JHELOM.TLK, LCB.TLK, MAGINCIA.TLK, MOONGLOW.TLK
- `docs/u4-walkthrough-audit.md`: 3, at lines 277, 401, 443; the longest 5 words; from AVATAR.EXE, LCB.TLK
- `web/src/u4/audio/soundMap.ts`: 2, at lines 85, 192; the longest 6 words; from AVATAR.EXE, LCB.TLK; 2 in literals
- `web/src/u4/data/armsText.ts`: 3, at lines 28, 33, 37; the longest 3 words; from AVATAR.EXE, HISTORY.TXT, KEYBOARD.DOC, THEHISTO.DOC, ULTIMA4.TXT
- `web/src/u4/data/avatarExe.ts`: 2, at line 71; the longest 3 words; from AVATAR.EXE
- `web/src/u4/data/itemText.ts`: 1, at line 165; the longest 5 words; from AVATAR.EXE
- `web/src/u4/data/patches.ts`: 4, at lines 23, 24, 25, 26; the longest 9 words; from FIXES.TXT; 4 in literals
- `web/src/u4/data/shrineText.ts`: 2, at lines 39, 54; the longest 5 words; from AVATAR.EXE, BRITAIN.TLK, JHELOM.TLK, MAGINCIA.TLK, MINOC.TLK, MOONGLOW.TLK, TRINSIC.TLK, VESPER.TLK
- `web/src/u4/game/abyss.ts`: 2, at lines 13, 14; the longest 3 words; from AVATAR.EXE
- `web/src/u4/game/attack.ts`: 2, at lines 42, 54; the longest 3 words; from AVATAR.EXE; 1 in literals
- `web/src/u4/game/battle.ts`: 1, at line 276; the longest 4 words; from AVATAR.EXE, SERPENT.TLK
- `web/src/u4/game/camp.ts`: 1, at line 4; the longest 3 words; from AVATAR.EXE
- `web/src/u4/game/care.ts`: 5, at lines 28, 35, 42, 125; the longest 5 words; from AVATAR.EXE; 1 in literals
- `web/src/u4/game/cheats.ts`: 1, at line 395; the longest 5 words; from AVATAR.EXE, LCB.TLK; 1 in literals
- `web/src/u4/game/chest.ts`: 1, at line 84; the longest 3 words; from AVATAR.EXE; 1 in literals
- `web/src/u4/game/codex.ts`: 2, at lines 143, 371; the longest 4 words; from AVATAR.EXE
- `web/src/u4/game/combat.ts`: 5, at lines 130, 284, 356, 739, 762; the longest 5 words; from AVATAR.EXE; 1 in literals
- `web/src/u4/game/death.ts`: 1, at line 4; the longest 3 words; from AVATAR.EXE
- `web/src/u4/game/dungeon.ts`: 3, at lines 229, 245, 285; the longest 3 words; from AVATAR.EXE
- `web/src/u4/game/hawkwind.ts`: 1, at line 71; the longest 3 words; from AVATAR.EXE
- `web/src/u4/game/journal.ts`: 5, at lines 95, 113, 126, 271, 276; the longest 3 words; from AVATAR.EXE, COVE.TLK, MOONGLOW.TLK, PAWS.TLK, SKARA.TLK, TRINSIC.TLK; 2 in literals
- `web/src/u4/game/journalHints.ts`: 3, at lines 152, 258, 286; the longest 6 words; from AVATAR.EXE, COVE.TLK, EMPATH.TLK, LYCAEUM.TLK, MOONGLOW.TLK; 3 in literals
- `web/src/u4/game/journalPages.ts`: 5, at lines 309, 353, 450, 452, 454; the longest 4 words; from AVATAR.EXE, COVE.TLK, EMPATH.TLK, PAWS.TLK, SERPENT.TLK, SKARA.TLK; 4 in literals
- `web/src/u4/game/levelMap.ts`: 1, at line 171; the longest 3 words; from AVATAR.EXE
- `web/src/u4/game/lordBritish.ts`: 2, at lines 61, 109; the longest 4 words; from AVATAR.EXE, COVE.TLK, EMPATH.TLK, SERPENT.TLK; 1 in literals
- `web/src/u4/game/magic.ts`: 3, at lines 6, 13, 453; the longest 4 words; from AVATAR.EXE
- `web/src/u4/game/newGame.ts`: 2, at lines 140, 142; the longest 7 words; from TITLE.EXE; 2 in literals
- `web/src/u4/game/provisions.ts`: 2, at lines 126, 281; the longest 4 words; from AVATAR.EXE; 1 in literals
- `web/src/u4/game/search.ts`: 2, at lines 228, 305; the longest 10 words; from AVATAR.EXE
- `web/src/u4/game/shops.ts`: 2, at lines 61, 353; the longest 3 words; from AVATAR.EXE; 1 in literals
- `web/src/u4/game/shrine.ts`: 2, at lines 69, 97; the longest 4 words; from AVATAR.EXE, VESPER.TLK
- `web/src/u4/game/spellCard.ts`: 1, at line 104; the longest 4 words; from AVATAR.EXE
- `web/src/u4/game/talk.ts`: 18, at lines 8, 46, 178, 305, 309, 316, 319, 331, 336, 344, 348, 370, 385, 393, 400, 415, 422; the longest 10 words; from AVATAR.EXE, MINOC.TLK; 14 in literals
- `web/src/u4/game/title.ts`: 5, at lines 6, 40, 42, 43, 267; the longest 8 words; from TITLE.EXE; 4 in literals
- `web/src/u4/game/town.ts`: 2, at lines 217, 277; the longest 3 words; from AVATAR.EXE; 2 in literals
- `web/src/u4/game/use.ts`: 5, at lines 9, 79, 189, 193; the longest 10 words; from AVATAR.EXE
- `web/src/u4/game/virtue.ts`: 2, at lines 94, 168; the longest 5 words; from AVATAR.EXE
- `web/src/u4/game/wanderers.ts`: 2, at lines 162, 179; the longest 3 words; from AVATAR.EXE; 1 in literals
- `web/src/u4/ui/opening.ts`: 2, at lines 6, 125; the longest 4 words; from AVATAR.EXE, BRITAIN.TLK, HISTORY.TXT, MOONGLOW.TLK, THEHISTO.DOC, ULTIMA4.TXT
- `web/src/u4/ui/titlePicture.ts`: 2, at lines 6, 79; the longest 4 words; from AVATAR.EXE, BRITAIN.TLK, HISTORY.TXT, MOONGLOW.TLK, THEHISTO.DOC, ULTIMA4.TXT
- `web/tests/u4/abyss.test.ts`: 1, at line 79; the longest 3 words; from AVATAR.EXE; 1 in literals
- `web/tests/u4/arms.test.ts`: 12, at lines 28, 29, 30, 31, 42, 47, 58, 59, 60, 106, 107, 116; the longest 10 words; from AVATAR.EXE; 12 in literals
- `web/tests/u4/attack.test.ts`: 3, at lines 110, 157, 161; the longest 3 words; from AVATAR.EXE; 3 in literals
- `web/tests/u4/avatarExe.test.ts`: 1, at line 12; the longest 4 words; from AVATAR.EXE, SERPENT.TLK; 1 in literals
- `web/tests/u4/beyondReach.test.ts`: 2, at lines 55, 66; the longest 3 words; from AVATAR.EXE; 2 in literals
- `web/tests/u4/camp.test.ts`: 8, at lines 69, 124, 153, 173, 177, 182; the longest 3 words; from AVATAR.EXE; 8 in literals
- `web/tests/u4/cheats.test.ts`: 1, at line 472; the longest 3 words; from MOONGLOW.TLK; 1 in literals
- `web/tests/u4/codex.test.ts`: 1, at line 637; the longest 3 words; from AVATAR.EXE; 1 in literals
- `web/tests/u4/codexText.test.ts`: 3, at lines 15, 18, 19; the longest 6 words; from AVATAR.EXE, COVE.TLK; 2 in literals
- `web/tests/u4/death.test.ts`: 6, at lines 141, 167, 168, 169, 204, 228; the longest 8 words; from AVATAR.EXE; 6 in literals
- `web/tests/u4/doors.test.ts`: 1, at line 76; the longest 3 words; from AVATAR.EXE; 1 in literals
- `web/tests/u4/dungeon.test.ts`: 4, at lines 56, 211, 213, 215; the longest 3 words; from AVATAR.EXE; 3 in literals
- `web/tests/u4/dungeonPlay.test.ts`: 1, at line 149; the longest 3 words; from AVATAR.EXE; 1 in literals
- `web/tests/u4/dungeonSearch.test.ts`: 18, at lines 46, 80, 82, 87, 89, 91, 96, 99, 102, 105, 126, 143, 148, 153, 158, 179, 184; the longest 10 words; from AVATAR.EXE; 18 in literals
- `web/tests/u4/dungeonText.test.ts`: 13, at lines 22, 23, 29, 30, 36, 38, 42, 44, 45, 49, 50, 52, 54; the longest 10 words; from AVATAR.EXE, SERPENT.TLK; 13 in literals
- `web/tests/u4/endText.test.ts`: 4, at lines 29, 33, 50, 51; the longest 8 words; from AVATAR.EXE, COVE.TLK, EMPATH.TLK, MAGINCIA.TLK; 4 in literals
- `web/tests/u4/fightMagic.test.ts`: 1, at line 142; the longest 3 words; from AVATAR.EXE; 1 in literals
- `web/tests/u4/hawkwind.test.ts`: 9, at lines 30, 36, 45, 46, 47, 48, 74, 75, 76; the longest 14 words; from AVATAR.EXE; 9 in literals
- `web/tests/u4/healer.test.ts`: 13, at lines 36, 38, 39, 45, 50, 58, 63, 69, 78, 83, 93, 101, 121; the longest 14 words; from AVATAR.EXE; 13 in literals
- `web/tests/u4/inn.test.ts`: 10, at lines 46, 55, 56, 57, 62, 67, 71, 85, 151, 169; the longest 18 words; from AVATAR.EXE; 10 in literals
- `web/tests/u4/install.test.ts`: 1, at line 9; the longest 6 words; from AVATAR.EXE, ULTIMA4.TXT; 1 in literals
- `web/tests/u4/itemText.test.ts`: 23, at lines 24, 93, 94, 95, 96, 97, 98, 99, 100, 101, 105, 109, 111, 112, 113, 114, 115, 116, 117, 118, 119, 130, 140; the longest 10 words; from AVATAR.EXE, BRITAIN.TLK, COVE.TLK, EMPATH.TLK, LYCAEUM.TLK, MAGINCIA.TLK, MINOC.TLK, MOONGLOW.TLK, SERPENT.TLK, SKARA.TLK, VESPER.TLK; 23 in literals
- `web/tests/u4/join.test.ts`: 3, at lines 114, 164, 167; the longest 6 words; from AVATAR.EXE; 3 in literals
- `web/tests/u4/journal.test.ts`: 3, at lines 77, 107, 165; the longest 8 words; from AVATAR.EXE, BRITAIN.TLK; 1 in literals
- `web/tests/u4/journalPages.test.ts`: 8, at lines 295, 435, 453, 455, 458, 550, 555, 581; the longest 5 words; from AVATAR.EXE, BRITAIN.TLK, COVE.TLK, EMPATH.TLK, LCB.TLK, MAGINCIA.TLK, PAWS.TLK, SKARA.TLK; 8 in literals
- `web/tests/u4/lordBritish.test.ts`: 25, at lines 54, 56, 57, 79, 81, 97, 98, 104, 110, 114, 123, 152, 153, 158, 172, 173, 180, 181, 191, 193, 195, 196, 197, 210, 212; the longest 9 words; from AVATAR.EXE, COVE.TLK, EMPATH.TLK, HINTS.DOC, HINTS.TXT, LCB.TLK, SERPENT.TLK, ULTIMA4.TXT, VESPER.TLK; 25 in literals
- `web/tests/u4/magic.test.ts`: 2, at lines 51, 96; the longest 4 words; from AVATAR.EXE; 2 in literals
- `web/tests/u4/magicText.test.ts`: 2, at lines 33, 38; the longest 5 words; from AVATAR.EXE; 2 in literals
- `web/tests/u4/opening.test.ts`: 1, at line 104; the longest 4 words; from AVATAR.EXE, BRITAIN.TLK, HISTORY.TXT, MOONGLOW.TLK, THEHISTO.DOC, ULTIMA4.TXT; 1 in literals
- `web/tests/u4/patches.test.ts`: 3, at lines 45, 47, 48; the longest 5 words; from TITLE.EXE; 3 in literals
- `web/tests/u4/provisions.test.ts`: 27, at lines 25, 26, 27, 37, 42, 54, 55, 66, 72, 73, 74, 85, 86, 96, 106, 112, 122, 123, 136, 137, 138, 139, 179, 180, 182, 212, 213; the longest 15 words; from AVATAR.EXE; 27 in literals
- `web/tests/u4/publishCheck.test.ts`: 1, at line 135; the longest 4 words; from YEW.TLK; 1 in literals
- `web/tests/u4/reach.test.ts`: 1, at line 93; the longest 4 words; from AVATAR.EXE; 1 in literals
- `web/tests/u4/ready.test.ts`: 4, at lines 40, 44, 48, 67; the longest 3 words; from AVATAR.EXE, HISTORY.TXT, KEYBOARD.DOC, THEHISTO.DOC, ULTIMA4.TXT; 4 in literals
- `web/tests/u4/remastered.test.ts`: 1, at line 189; the longest 4 words; from AVATAR.EXE; 1 in literals
- `web/tests/u4/rooms.test.ts`: 4, at lines 70, 78, 97, 156; the longest 5 words; from AVATAR.EXE, SERPENT.TLK; 4 in literals
- `web/tests/u4/search.test.ts`: 9, at lines 70, 134, 135, 160, 168, 182, 183, 243, 266; the longest 10 words; from AVATAR.EXE, COVE.TLK, EMPATH.TLK, LYCAEUM.TLK, MAGINCIA.TLK, MOONGLOW.TLK, SKARA.TLK, VESPER.TLK; 9 in literals
- `web/tests/u4/shopText.test.ts`: 17, at lines 84, 85, 88, 89, 91, 92, 93, 95, 99, 100, 102, 103, 104, 106, 107, 108; the longest 10 words; from AVATAR.EXE, BRITAIN.TLK, HISTORY.TXT, MOONGLOW.TLK, THEHISTO.DOC, ULTIMA4.TXT; 17 in literals
- `web/tests/u4/shops.test.ts`: 4, at lines 65, 77, 84, 89; the longest 11 words; from AVATAR.EXE; 4 in literals
- `web/tests/u4/shrine.test.ts`: 2, at lines 161, 222; the longest 9 words; from AVATAR.EXE, MAGINCIA.TLK; 2 in literals
- `web/tests/u4/shrineText.test.ts`: 15, at lines 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 35, 37, 53, 54, 55; the longest 16 words; from AVATAR.EXE, BRITAIN.TLK, JHELOM.TLK, MAGINCIA.TLK, MINOC.TLK, MOONGLOW.TLK, TRINSIC.TLK, VESPER.TLK; 15 in literals
- `web/tests/u4/stock.test.ts`: 1, at line 130; the longest 4 words; from AVATAR.EXE; 1 in literals
- `web/tests/u4/story.test.ts`: 7, at lines 164, 165, 166, 167, 169, 170; the longest 26 words; from HISTORY.TXT, README.DOC, THEBOOKO.DOC, THEHISTO.DOC, TITLE.EXE, ULTIMA4.TXT, WISDOM.TXT; 7 in literals
- `web/tests/u4/talk.test.ts`: 6, at lines 103, 112, 151, 197, 200, 222; the longest 7 words; from AVATAR.EXE, BRITAIN.TLK; 5 in literals
- `web/tests/u4/title.test.ts`: 3, at lines 208, 215, 233; the longest 4 words; from TITLE.EXE; 3 in literals
- `web/tests/u4/titleExe.test.ts`: 5, at lines 73, 75, 79, 95, 97; the longest 7 words; from AVATAR.EXE, TITLE.EXE; 5 in literals
- `web/tests/u4/titlePicture.test.ts`: 1, at line 44; the longest 4 words; from AVATAR.EXE, BRITAIN.TLK, HISTORY.TXT, MOONGLOW.TLK, THEHISTO.DOC, ULTIMA4.TXT; 1 in literals
- `web/tests/u4/town.test.ts`: 1, at line 74; the longest 4 words; from AVATAR.EXE; 1 in literals
- `web/tests/u4/use.test.ts`: 20, at lines 68, 71, 72, 73, 74, 75, 102, 133, 141, 145, 149, 167, 189, 194, 199, 203, 217, 240, 248; the longest 10 words; from AVATAR.EXE; 20 in literals
- `web/tests/u4/virtue.test.ts`: 3, at lines 133, 342, 609; the longest 5 words; from AVATAR.EXE; 3 in literals
- `web/tests/u4/wanderers.test.ts`: 1, at line 238; the longest 3 words; from AVATAR.EXE; 1 in literals
- `web/tests/u4/ztats.test.ts`: 2, at lines 126, 494; the longest 4 words; from AVATAR.EXE; 2 in literals
- `web/tests/u4/ztatsText.test.ts`: 2, at lines 23, 35; the longest 3 words; from AVATAR.EXE; 2 in literals
- `web/tools/art/u4c64.ts`: 2, at lines 8, 33; the longest 6 words; from AVATAR.EXE, ULTIMA4.TXT; 1 in literals
- `web/tools/pilot/u4/bot.js`: 4, at lines 1768, 1789, 1814, 4328; the longest 4 words; from AVATAR.EXE, MOONGLOW.TLK; 4 in literals

### The longest: 10 words or more (52)

- `web/tests/u4/story.test.ts:164`: 26 words, unquoted, in a literal, from TITLE.EXE
- `docs/u4-virtue-audit.md:242`: 18 words, from AVATAR.EXE
- `web/tests/u4/inn.test.ts:85`: 18 words, in a literal, from AVATAR.EXE
- `web/tests/u4/shrineText.test.ts:23`: 16 words, in a literal, from AVATAR.EXE
- `web/tests/u4/story.test.ts:164`: 16 words, in a literal, from TITLE.EXE
- `docs/u4-virtue-audit.md:222`: 15 words, from AVATAR.EXE
- `web/tests/u4/provisions.test.ts:85`: 15 words, in a literal, from AVATAR.EXE
- `docs/u4-endgame-audit.md:132`: 14 words, from AVATAR.EXE
- `docs/u4-virtue-audit.md:163`: 14 words, from AVATAR.EXE
- `web/tests/u4/hawkwind.test.ts:48`: 14 words, in a literal, from AVATAR.EXE
- `web/tests/u4/healer.test.ts:36`: 14 words, in a literal, from AVATAR.EXE
- `docs/u4-endgame-audit.md:151`: 13 words, unquoted, from AVATAR.EXE
- `docs/u4-virtue-audit.md:185`: 13 words, from AVATAR.EXE
- `web/tests/u4/healer.test.ts:45`: 13 words, in a literal, from AVATAR.EXE
- `web/tests/u4/provisions.test.ts:72`: 13 words, in a literal, from AVATAR.EXE
- `web/tests/u4/provisions.test.ts:106`: 13 words, in a literal, from AVATAR.EXE
- `docs/u4-endgame-audit.md:151`: 12 words, from AVATAR.EXE
- `web/tests/u4/healer.test.ts:93`: 12 words, in a literal, from AVATAR.EXE
- `docs/u4-virtue-audit.md:173`: 11 words, from AVATAR.EXE
- `web/tests/u4/healer.test.ts:39`: 11 words, in a literal, from AVATAR.EXE
- `web/tests/u4/inn.test.ts:56`: 11 words, in a literal, from AVATAR.EXE
- `web/tests/u4/inn.test.ts:67`: 11 words, in a literal, from AVATAR.EXE
- `web/tests/u4/inn.test.ts:71`: 11 words, in a literal, from AVATAR.EXE
- `web/tests/u4/inn.test.ts:151`: 11 words, in a literal, from AVATAR.EXE
- `web/tests/u4/shops.test.ts:89`: 11 words, in a literal, from AVATAR.EXE
- `web/tests/u4/shrineText.test.ts:27`: 11 words, in a literal, from AVATAR.EXE
- `docs/superpowers/plans/2026-11-18-u4-dungeons.md:118`: 10 words, from AVATAR.EXE
- `docs/superpowers/plans/2026-11-18-u4-dungeons.md:231`: 10 words, from AVATAR.EXE
- `docs/u4-dungeon-audit.md:111`: 10 words, from AVATAR.EXE
- `docs/u4-endgame-audit.md:139`: 10 words, from AVATAR.EXE
- `docs/u4-endgame-audit.md:148`: 10 words, from AVATAR.EXE
- `docs/u4-endgame-audit.md:152`: 10 words, from AVATAR.EXE
- `docs/u4-virtue-audit.md:170`: 10 words, from AVATAR.EXE
- `web/src/u4/game/search.ts:228`: 10 words, from AVATAR.EXE
- `web/src/u4/game/talk.ts:316`: 10 words, in a literal, from AVATAR.EXE
- `web/src/u4/game/talk.ts:348`: 10 words, in a literal, from AVATAR.EXE
- `web/src/u4/game/use.ts:193`: 10 words, from AVATAR.EXE
- `web/tests/u4/arms.test.ts:28`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/arms.test.ts:107`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/dungeonSearch.test.ts:143`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/dungeonText.test.ts:54`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/inn.test.ts:62`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/itemText.test.ts:101`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/itemText.test.ts:117`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/provisions.test.ts:122`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/provisions.test.ts:136`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/provisions.test.ts:179`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/search.test.ts:243`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/shopText.test.ts:104`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/shrineText.test.ts:25`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/use.test.ts:167`: 10 words, in a literal, from AVATAR.EXE
- `web/tests/u4/use.test.ts:217`: 10 words, in a literal, from AVATAR.EXE

### Commit messages quoting Ultima IV (4)

- `b37964cfa8`: the longest 5 words
- `aa6f4b4211`: the longest 3 words
- `eb4d7347ca`: the longest 3 words
- `4679100a66`: the longest 3 words

### The walkthroughs' files (0)

None.

### The walkthroughs' words, ten in a row (0; runs looked for, by guide: 53, 2461, 30210, 3365, 3437, 2684)

None.
