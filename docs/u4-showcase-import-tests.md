# Ultima IV test saves: what Ultima V's import should make of them

For the Ultima V session, to draft import tests. Written 2026-12-19 from the
saves in synthwave-pixel/ultima4: the eight in `showcase4/u5-import/` made
for these tests, and the twenty showcases in `showcase4/`. Every value below was read from those files by the port's own save
reader, not typed by hand. The import rules are the ones the Ultima V
session gave (`docs/u4-to-u5-transfer.md`, "What the Ultima V port imports").

Virtues are numbered as in `PARTY.SAV` and the export: 0 Honesty, 1 Compassion,
2 Valor, 3 Justice, 4 Sacrifice, 5 Honor, 6 Spirituality, 7 Humility. Classes
use the same numbers: 0 mage, 1 bard, 2 fighter, 3 druid, 4 tinker, 5 paladin,
6 ranger, 7 shepherd.

## Start here: the import-test set (`showcase4/u5-import/`)

Eight saves made for these tests, each its own character, written as a real
export is (the game's own settings only, as `exportText` writes them with
the settings split on). Between them they cover each thing your import
reads. The twenty showcases further down are all one character, "Avatar",
Sir, with the default look, so they mostly cover the gypsy's answers and
the all-or-nothing mantra and shrine cases.

### Expected after import

| File | Name in file → after import | Address | Rules | Gypsy answers from | Mantras known after import | Shrines found after import |
| --- | --- | --- | --- | --- | --- | --- |
| `u5-01-gwenllian.json` | `Gwenllian` (9) → `Gwenllia` (cut) | Lady (`0x0C`) | Classic | `gypsy.asked` | none | none |
| `u5-02-jo.json` | `Jo` (2) → `Jo` | Sir (`0x0B`) | Story | `gypsy.asked` | Honesty, Valor, Humility | Honesty, Valor |
| `u5-03-ravenna.json` | `Ravenna` (7) → `Ravenna` | Lady (`0x0C`) | Modern | `gypsy.asked` | Compassion, Spirituality | Compassion (Spirituality in the file, not marked) |
| `u5-04-bartholomew.json` | `Bartholomew` (11) → `Bartholo` (cut) | Sir (`0x0B`) | Modern | `gypsy.asked` | all 8 | all but Spirituality |
| `u5-05-thessaly.json` | `Thessaly` (8) → `Thessaly` | Lady (`0x0C`) | Story | `karma.starts` (no `gypsy`) | none | none |
| `u5-06-oswin.json` | `Oswin` (5) → `Oswin` | Sir (`0x0B`) | Classic | the class alone (neither) | none | none |
| `u5-07-ann-marie.json` | `Ann Marie` (9) → `Ann Mari` (cut) | Lady (`0x0C`) | Modern | `gypsy.asked` | none | none |
| `u5-08-corwin.json` | `Corwin` (6) → `Corwin` | Sir (`0x0B`) | (no `settings`) | `gypsy.asked` | none | none |

### Looks

`appearance` is `{ figure, skin, hair, main, trim }`. A companion's look
with `figure` -1 means their trade's figure. A companion look without
`v` comes from before the look format's mark, and `companionLookFromSave`
reads it as their trade's figure whatever its `figure` says.

| File | Avatar's `appearance` | `companions` in the file | Expected companion looks |
| --- | --- | --- | --- |
| `u5-01-gwenllian.json` | `{figure: 1, skin: 6, hair: 4, main: 9, trim: 13}` | `{}` | none imported; Ultima V defaults |
| `u5-02-jo.json` | `{figure: 7, skin: 1, hair: 2, main: 3, trim: 0}` | Iolo: `{figure: -1, skin: 2, hair: 5, main: 4, trim: 14}`<br>Dupre: `{figure: 10, skin: 5, hair: 7, main: 1, trim: 15}`<br>Shamino: `{figure: 8, skin: 3, hair: 1, main: 6, trim: 0}` | each as given; Iolo: trade's figure (-1) |
| `u5-03-ravenna.json` | `{figure: 8, skin: 4, hair: 3, main: 11, trim: 14}` | `{}` | none imported; Ultima V defaults |
| `u5-04-bartholomew.json` | `{figure: 9, skin: 7, hair: 8, main: 15, trim: 12}` | Mariah: `{figure: 1, skin: 0, hair: 1, main: 10, trim: 13}`<br>Iolo: `{figure: 2, skin: 1, hair: 2, main: 5, trim: 0}`<br>Geoffrey: `{figure: 10, skin: 2, hair: 3, main: 0, trim: 15}`<br>Jaana: `{figure: 5, skin: 3, hair: 4, main: 4, trim: 14}`<br>Julia: `{figure: 6, skin: 4, hair: 5, main: 7, trim: 1}`<br>Dupre: `{figure: 0, skin: 5, hair: 6, main: 12, trim: 13}`<br>Shamino: `{figure: -1, skin: 6, hair: 7, main: 3, trim: 2}`<br>Katrina: `{figure: 4, skin: 7, hair: 0, main: 8, trim: 0}` | each as given; Shamino: trade's figure (-1) |
| `u5-05-thessaly.json` | `{figure: 0, skin: 3, hair: 0, main: 0, trim: 0}` (default) | `{}` | none imported; Ultima V defaults |
| `u5-06-oswin.json` | `{figure: 0, skin: 3, hair: 0, main: 0, trim: 0}` (default) | `{}` | none imported; Ultima V defaults |
| `u5-07-ann-marie.json` | `{figure: 0, skin: 3, hair: 0, main: 0, trim: 0}` (default) | Julia: `{figure: 2, skin: 1, hair: 1, main: 2, trim: 3}`<br>Katrina: `{figure: 3, skin: 5, hair: 6, main: 9, trim: 14}` **no `v`** | each as given; Katrina: trade's figure, the rest as given |
| `u5-08-corwin.json` | `{figure: 0, skin: 3, hair: 0, main: 0, trim: 0}` (default) | `{}` | none imported; Ultima V defaults |

### Settings

Only the settings that differ from the defaults are listed. `ranged` is in
every file that has settings, so your "drop `ranged`" rule is exercised
by all of them except `u5-08-corwin`, which has no `settings` at all (as
saves from before 2026-12-07): expect your defaults there.

| File | `rules` | Differs from the defaults | Likely fallbacks |
| --- | --- | --- | --- |
| `u5-01-gwenllian.json` | `classic` | `tileSet`: `original`, `ranged`: `u4`, `tiles`: `pc-ega`, `font`: `dos` | `tiles` `pc-ega` if Ultima V lacks it; `font` `dos` if Ultima V lacks it |
| `u5-02-jo.json` | `story` | `tiles`: `apple2`, `font`: `legible` | `tiles` `apple2` if Ultima V lacks it; `font` `legible` if Ultima V lacks it |
| `u5-03-ravenna.json` | `modern` | `tiles`: `x68k`, `font`: `dyslexic` | `tiles` `x68k` if Ultima V lacks it; `font` `dyslexic` if Ultima V lacks it |
| `u5-04-bartholomew.json` | `modern` | `tiles`: `c64` | `tiles` `c64` if Ultima V lacks it |
| `u5-05-thessaly.json` | `story` | none | - |
| `u5-06-oswin.json` | `classic` | none | - |
| `u5-07-ann-marie.json` | `modern` | `font`: `legible` | `font` `legible` if Ultima V lacks it |
| `u5-08-corwin.json` | - | no `settings` key | all your defaults |

The full object in `u5-02-jo` for reference:

```json
{"tileSet": "standard", "rules": "story", "ranged": "u5", "autoAim": true, "quickFights": false, "autoCombat": "off", "tiles": "apple2", "font": "legible", "dialog": "play", "scanlines": false, "pcScanlines": true, "statusLetters": false, "smoothMotion": true, "dungeonMap": "small", "dungeonView": "mini", "soundChoice": "classical"}
```

### The gypsy's answers

| File | Class | Questions (`a`/`b` → won) | Picks by virtue (0-7) | `karma.starts` |
| --- | --- | --- | --- | --- |
| `u5-01-gwenllian.json` | 2 fighter | 5/6→6 · 0/3→0 · 1/7→1 · 2/4→2 · 1/6→1 · 0/2→2 · 1/2→2 | 1 2 3 0 0 0 1 0 | [2.5, 5, 7.5, 0, 0, 0, 2.5, 0] |
| `u5-02-jo.json` | 1 bard | 0/4→0 · 5/6→6 · 3/7→3 · 1/2→1 · 3/6→6 · 0/1→1 · 1/6→1 | 1 3 0 1 0 0 2 0 | [2.5, 7.5, 0, 2.5, 0, 0, 5, 0] |
| `u5-03-ravenna.json` | 6 ranger | 4/7→4 · 1/2→2 · 0/5→0 · 3/6→6 · 0/2→0 · 4/6→6 · 0/6→6 | 2 0 1 0 1 0 3 0 | [5, 0, 2.5, 0, 2.5, 0, 7.5, 0] |
| `u5-04-bartholomew.json` | 0 mage | 3/5→3 · 2/6→2 · 4/7→4 · 0/1→0 · 0/3→0 · 2/4→4 · 0/4→0 | 3 0 1 1 2 0 0 0 | [7.5, 0, 2.5, 2.5, 5, 0, 0, 0] |
| `u5-05-thessaly.json` | 5 paladin | *(no `gypsy` key)* | 1 0 0 1 0 3 0 2 | [2.5, 0, 0, 2.5, 0, 7.5, 0, 5] |
| `u5-06-oswin.json` | 4 tinker | *(no `gypsy` key)* | *(only the class)* | *(no `starts`)* |
| `u5-07-ann-marie.json` | 3 druid | 4/6→4 · 0/7→7 · 3/5→3 · 1/2→1 · 1/3→3 · 4/7→7 · 3/7→3 | 0 1 0 3 1 0 0 2 | [0, 2.5, 0, 7.5, 2.5, 0, 0, 5] |
| `u5-08-corwin.json` | 0 mage | 5/7→5 · 2/6→2 · 0/3→0 · 1/4→4 · 0/4→0 · 2/5→2 · 0/2→0 | 3 0 2 0 1 1 0 0 | [7.5, 0, 5, 0, 2.5, 2.5, 0, 0] |

For `u5-05-thessaly` the picks come from `karma.starts / 2.5`; the order
and the individual answers can't be recovered. For `u5-06-oswin` only the
class is left: 4, tinker (Sacrifice).

### Not imported, but present to tempt the import

- `u5-04-bartholomew`: 6,400 experience, every stat high, all eight karma
  bytes 0 (1988's import would have made the class **Avatar**; your list
  says karma isn't imported, so expect mage, Honesty, unless you keep
  1988's rule).
- `u5-02-jo`, `u5-03-ravenna`, `u5-07-ann-marie` have companions in the
  party. Your import takes their looks by name, never the companions
  themselves.

## The twenty showcases (`showcase4/*.json`)

### The same in all twenty

| Imported field | Value in every save | Expected after import |
| --- | --- | --- |
| Name (`PARTY.SAV` 0x1C) | `Avatar` | `Avatar` (6 letters, nothing cut), editable |
| Sex (`PARTY.SAV` 0x2C) | `0x0B` | Sir |
| `appearance` | `{ figure: 0, skin: 3, hair: 0, main: 0, trim: 0 }` | the same look |
| `companions` | `{}` | no companion looks imported; every companion keeps Ultima V's default |
| `settings` | identical in all 20 (below) | the game settings carried over, per your rules |

The `settings` object, exactly as it is in each file:

```json
{"autoCombat": "off", "scanlines": false, "pcScanlines": true, "tileSet": "standard", "tiles": "modern-pc", "soundChoice": "classical", "musicLevel": 6, "effectsLevel": 8, "dungeonMap": "small", "dungeonView": "mini", "rules": "modern", "autoAim": true, "input": "controller", "keyboard": "auto", "autoPause": false, "statusLetters": false, "font": "sixtyfour", "dialog": "play", "batterySaver": false, "snapTargets": true, "maxInput": "medium", "smoothMotion": true, "quickFights": false}
```

It has no `ranged` key, so the "drop `ranged`" rule isn't exercised here.
Check `tileSet` `standard`, `tiles` `modern-pc` and `font` `sixtyfour` against
the looks Ultima V has: any it lacks should fall back to your default.

### Save by save

**Mantras** means all eight of the Ultima IV shrine mantras are in
`words.known` ("all 8") or none of them ("none"); no save has only some.
**Shrines** is `journal.shrines`; your import should mark each found except
Spirituality (6), so "all 8" in the file becomes 7 found, Spirituality not.

| File | Class (U4) | Mantras | Shrines in file | Shrines found after import |
| --- | --- | --- | --- | --- |
| `01-new-game.json` | 0 mage | none | none | none |
| `02-britain.json` | 1 bard | none | none | none |
| `03-moongate.json` | 0 mage | none | none | none |
| `04-lycaeum.json` | 0 mage | none | none | none |
| `05-shrine.json` | 1 bard | all 8 | none | none |
| `06-buccaneers-den.json` | 2 fighter | none | none | none |
| `07-frigate.json` | 2 fighter | none | none | none |
| `08-balloon.json` | 3 druid | none | none | none |
| `09-magincia.json` | 7 shepherd | none | none | none |
| `10-deceit.json` | 0 mage | none | none | none |
| `11-dungeon-altar.json` | 0 mage | none | none | none |
| `12-castle-level-8.json` | 1 bard | none | none | none |
| `13-avatarhood.json` | 0 mage | all 8 | all 8 | 0, 1, 2, 3, 4, 5, 7 (not 6) |
| `14-abyss-mouth.json` | 0 mage | all 8 | all 8 | 0, 1, 2, 3, 4, 5, 7 (not 6) |
| `15-abyss.json` | 0 mage | all 8 | all 8 | 0, 1, 2, 3, 4, 5, 7 (not 6) |
| `16-codex.json` | 0 mage | all 8 | all 8 | 0, 1, 2, 3, 4, 5, 7 (not 6) |
| `17-bell.json` | 0 mage | all 8 | all 8 | 0, 1, 2, 3, 4, 5, 7 (not 6) |
| `18-spirituality.json` | 6 ranger | all 8 | none | none |
| `19-humility.json` | 7 shepherd | all 8 | none | none |
| `20-skull.json` | 3 druid | none | none | none |

### The gypsy's answers

Each save's `gypsy.asked`, in the order asked, as `a`/`b` → `won`. Your
import should put the seven questions in this order with `won` already
chosen on each. **Picks** counts how often each virtue won; it is what your
+2-a-pick bonuses work from. The seventh winner is always the class's
virtue.

| File | Questions (`a`/`b` → won) | Picks by virtue (0-7) | `karma.starts` |
| --- | --- | --- | --- |
| `01-new-game.json` | 4/6→6 · 0/7→0 · 1/5→1 · 2/3→3 · 0/1→0 · 3/6→3 · 0/3→0 | 3 1 0 2 0 0 1 0 | [7.5, 2.5, 0, 5, 0, 0, 2.5, 0] |
| `02-britain.json` | 4/6→6 · 0/7→0 · 1/2→1 · 3/5→5 · 0/1→1 · 5/6→5 · 1/5→1 | 1 3 0 0 0 2 1 0 | [2.5, 7.5, 0, 0, 0, 5, 2.5, 0] |
| `03-moongate.json` | 4/6→6 · 0/7→0 · 1/5→1 · 2/3→3 · 0/1→0 · 3/6→3 · 0/3→0 | 3 1 0 2 0 0 1 0 | [7.5, 2.5, 0, 5, 0, 0, 2.5, 0] |
| `04-lycaeum.json` | 4/6→6 · 0/7→0 · 1/5→1 · 2/3→3 · 0/1→0 · 3/6→3 · 0/3→0 | 3 1 0 2 0 0 1 0 | [7.5, 2.5, 0, 5, 0, 0, 2.5, 0] |
| `05-shrine.json` | 4/6→6 · 0/7→0 · 1/2→1 · 3/5→5 · 0/1→1 · 5/6→5 · 1/5→1 | 1 3 0 0 0 2 1 0 | [2.5, 7.5, 0, 0, 0, 5, 2.5, 0] |
| `06-buccaneers-den.json` | 4/6→6 · 0/7→0 · 1/2→2 · 3/5→5 · 0/2→2 · 5/6→5 · 2/5→2 | 1 0 3 0 0 2 1 0 | [2.5, 0, 7.5, 0, 0, 5, 2.5, 0] |
| `07-frigate.json` | 4/6→6 · 0/7→0 · 1/2→2 · 3/5→5 · 0/2→2 · 5/6→5 · 2/5→2 | 1 0 3 0 0 2 1 0 | [2.5, 0, 7.5, 0, 0, 5, 2.5, 0] |
| `08-balloon.json` | 4/6→6 · 0/7→0 · 1/2→1 · 3/5→3 · 0/1→0 · 3/6→3 · 0/3→3 | 2 1 0 3 0 0 1 0 | [5, 2.5, 0, 7.5, 0, 0, 2.5, 0] |
| `09-magincia.json` | 4/6→6 · 0/7→7 · 1/5→1 · 2/3→3 · 1/3→1 · 6/7→7 · 1/7→7 | 0 2 0 1 0 0 1 3 | [0, 5, 0, 2.5, 0, 0, 2.5, 7.5] |
| `10-deceit.json` | 4/6→6 · 0/7→0 · 1/5→1 · 2/3→3 · 0/1→0 · 3/6→3 · 0/3→0 | 3 1 0 2 0 0 1 0 | [7.5, 2.5, 0, 5, 0, 0, 2.5, 0] |
| `11-dungeon-altar.json` | 4/6→6 · 0/7→0 · 1/5→1 · 2/3→3 · 0/1→0 · 3/6→3 · 0/3→0 | 3 1 0 2 0 0 1 0 | [7.5, 2.5, 0, 5, 0, 0, 2.5, 0] |
| `12-castle-level-8.json` | 4/6→6 · 0/7→0 · 1/2→1 · 3/5→5 · 0/1→1 · 5/6→5 · 1/5→1 | 1 3 0 0 0 2 1 0 | [2.5, 7.5, 0, 0, 0, 5, 2.5, 0] |
| `13-avatarhood.json` | 4/6→6 · 0/7→0 · 1/5→1 · 2/3→3 · 0/1→0 · 3/6→3 · 0/3→0 | 3 1 0 2 0 0 1 0 | [7.5, 2.5, 0, 5, 0, 0, 2.5, 0] |
| `14-abyss-mouth.json` | 4/6→6 · 0/7→0 · 1/5→1 · 2/3→3 · 0/1→0 · 3/6→3 · 0/3→0 | 3 1 0 2 0 0 1 0 | [7.5, 2.5, 0, 5, 0, 0, 2.5, 0] |
| `15-abyss.json` | 4/6→6 · 0/7→0 · 1/5→1 · 2/3→3 · 0/1→0 · 3/6→3 · 0/3→0 | 3 1 0 2 0 0 1 0 | [7.5, 2.5, 0, 5, 0, 0, 2.5, 0] |
| `16-codex.json` | 4/6→6 · 0/7→0 · 1/5→1 · 2/3→3 · 0/1→0 · 3/6→3 · 0/3→0 | 3 1 0 2 0 0 1 0 | [7.5, 2.5, 0, 5, 0, 0, 2.5, 0] |
| `17-bell.json` | 4/6→6 · 0/7→0 · 1/5→1 · 2/3→3 · 0/1→0 · 3/6→3 · 0/3→0 | 3 1 0 2 0 0 1 0 | [7.5, 2.5, 0, 5, 0, 0, 2.5, 0] |
| `18-spirituality.json` | 4/6→6 · 5/7→5 · 0/3→0 · 1/2→2 · 0/2→0 · 5/6→6 · 0/6→6 | 2 0 1 0 0 1 3 0 | [5, 0, 2.5, 0, 0, 2.5, 7.5, 0] |
| `19-humility.json` | 4/6→6 · 0/7→7 · 1/5→1 · 2/3→3 · 1/3→1 · 6/7→7 · 1/7→7 | 0 2 0 1 0 0 1 3 | [0, 5, 0, 2.5, 0, 0, 2.5, 7.5] |
| `20-skull.json` | 4/6→6 · 0/7→0 · 1/2→1 · 3/5→3 · 0/1→0 · 3/6→3 · 0/3→3 | 2 1 0 3 0 0 1 0 | [5, 2.5, 0, 7.5, 0, 0, 2.5, 0] |

Several saves share a reading because the generator seeds the gypsy the
same way for each class: 01, 03, 04, 10, 11 and 13-17 (Honesty); 02, 05
and 12 (Compassion); 06 and 07 (Valor); 08 and 20 (Justice); 09 and 19
(Humility). 18 (Spirituality) is the only one of its kind.

### The fallbacks

No showcase is an older save, so test the fallbacks by editing a copy:

1. **No `gypsy` key, `karma.starts` present** (a game begun before
   v1.0.17): delete `gypsy`. `karma.starts[v] / 2.5` is the picks count for
   virtue `v`, and it equals the Picks column above in every save (checked
   for all 20). The question order and the individual answers can't be
   recovered from it, only the counts.
2. **Neither `gypsy` nor `karma.starts`** (the oldest saves): delete both.
   Only the class remains: `PARTY.SAV` 0x2D, the Class column above, which
   is also each save's seventh winner.

### What must not come through

Your import takes no stats, experience, level or karma. These saves make
that easy to check, because they span the whole game:

| File | U4 experience | U4 strength | All eight virtues elevated |
| --- | --- | --- | --- |
| `01-new-game.json` | 125 | 16 | no |
| `02-britain.json` | 240 | 18 | no |
| `03-moongate.json` | 200 | 24 | no |
| `04-lycaeum.json` | 200 | 24 | no |
| `05-shrine.json` | 240 | 18 | no |
| `06-buccaneers-den.json` | 400 | 35 | no |
| `07-frigate.json` | 400 | 35 | no |
| `08-balloon.json` | 800 | 31 | no |
| `09-magincia.json` | 800 | 34 | no |
| `10-deceit.json` | 800 | 31 | no |
| `11-dungeon-altar.json` | 1600 | 34 | no |
| `12-castle-level-8.json` | 6400 | 39 | no |
| `13-avatarhood.json` | 6400 | 40 | yes |
| `14-abyss-mouth.json` | 6400 | 40 | yes |
| `15-abyss.json` | 6400 | 40 | yes |
| `16-codex.json` | 6400 | 40 | yes |
| `17-bell.json` | 6400 | 40 | yes |
| `18-spirituality.json` | 800 | 37 | no |
| `19-humility.json` | 1600 | 37 | no |
| `20-skull.json` | 3200 | 37 | no |

After import, every Avatar should have Ultima V's new-game stats plus only
the gypsy's bonuses, whatever its experience here: `12-castle-level-8` at
6,400 experience and `01-new-game` at 125 with the same picks should differ
only by their readings.

One to confirm on your side: in `13-avatarhood` to `17-bell` all eight
karma bytes in `PARTY.SAV` are 0. 1988's import made such an Avatar's class
**Avatar**. Your list says karma isn't imported, so these should arrive with
their gypsy class (Honesty, mage), unless you mean to keep 1988's rule.

### What the twenty don't cover (the import-test set does)

- **Looks:** every save has the default `appearance` and no `companions`, so
  the by-name companion import and a non-default Avatar look have no test
  data here. Make one by playing to the mirror, or edit a copy.
- **Lady:** every save is Sir (0x0B). Set byte 0x2C of the decoded `save` to
  0x0C in a copy to test Lady.
- **Some mantras, some shrines:** each save has all eight or none.
- **Name length:** `Avatar` fits in 8, so the cut to 8 letters isn't
  exercised.
