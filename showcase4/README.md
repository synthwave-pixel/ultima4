# Ultima IV showcase saves

Saved games at Ultima IV's sights, each with a party of the level, arms
and quest a player would have there - the late game and the ending among
them. They are for trying the game out, taking screenshots and video, and
testing. (Ultima V's are in its own repository: these are Ultima IV's
alone, hence the folder's name.)

**To play one:** download its `.json` file, then in the game open
**Manage Saves → Import saved game → From a file** on the title menu
(or the Pause menu's **Manage Saves**) and pick it. Choose
**Add Avatar** the first time, or **Replace Avatar's game** after that,
then **Journey Onward**. They all belong to the same Avatar, *Avatar*, so
they take up one of the game's eight character places, and each game
replaced is kept among Avatar's earlier saves. They play under the Modern
rules, the game's other settings at their defaults.

Each save also carries the gypsy's seven questions and the answers
(`gypsy.asked` in the file), as every game begun in v1.0.17 or later
does, so they can be used to test Ultima V's import of an Avatar.

For what each save is for and what to try there, see the
[guide](GUIDE.md). It's full of spoilers.

A game saved in a town is taken up outside it, as in 1985: the party
stands on the town's square, to Enter. One saved below ground is taken up
where it was.

| File | Where | The party |
|---|---|---|
| [01-new-game](01-new-game.json) | Moonglow: a new game, as the gypsy sends a mage of Honesty to it | the Avatar alone, as the game starts |
| [02-britain](02-britain.json) | Britain's gate, Lord British's castle across the water | level 2, three companions, leather, 400 gold |
| [03-moongate](03-moongate.json) | Beside the moongate by Moonglow as it opens under the twin moons | level 3, a party of three |
| [04-lycaeum](04-lycaeum.json) | The Lycaeum, the hall of the mages, its telescope and library inside | level 3, reagents and spells mixed |
| [05-shrine](05-shrine.json) | The Shrine of Compassion, its rune and mantra known: Enter and meditate | level 3, Compassion almost elevated |
| [06-buccaneers-den](06-buccaneers-den.json) | Buccaneer's Den, the pirates' island town | level 4, chain, 1500 gold for its shops |
| [07-frigate](07-frigate.json) | Aboard a frigate off Buccaneer's Den, a pirate ship near | level 4, a party of four |
| [08-balloon](08-balloon.json) | Aloft in the balloon over Lord British's castle: Drift with the wind, land on grass | level 5, a party of five |
| [09-magincia](09-magincia.json) | Magincia, the city fallen to pride, its ruins and their ghosts | level 5, a party of five |
| [10-deceit](10-deceit.json) | Deceit, the first level, torches in the pack | level 5, a party of five, chain and crossbows |
| [11-dungeon-altar](11-dungeon-altar.json) | Deceit, beside the altar that keeps its stone: Search it | level 6, a party of six, the magic arms |
| [12-castle-level-8](12-castle-level-8.json) | Outside Lord British's castle: the companions joined, as the least of the quest lets them, and nothing more | all eight at level 8, the magic arms; each companion's virtue high enough to join, nothing more |
| [13-avatarhood](13-avatarhood.json) | Outside Lord British's castle, a partial Avatar in all eight virtues: an audience with him | all eight at level 8, every rune and Eighth |
| [14-abyss-mouth](14-abyss-mouth.json) | On the hills by the mouth of the Great Stygian Abyss, the ship moored in the inlet: cross the lava, Use the bell, book and candle, then Enter | all eight at level 8, mystic arms, the quest done: the stones, the key, the Word of Passage |
| [15-abyss](15-abyss.json) | The Abyss's first level, the bell, book and candle used: all eight levels and their altars below | all eight at level 8, mystic arms, the quest done |
| [16-codex](16-codex.json) | The Abyss's eighth level, on its altar: Use the stones, answer it, and the Codex's chamber and the ending are next | all eight at level 8, mystic arms, the quest done |
| [17-bell](17-bell.json) | Aboard ship on the Bell's square, in the sea: Search for it, then sail to the Abyss's isle, walk to its mouth and Use the three | all eight at level 8, mystic arms, the quest done but for the Bell |
| [18-spirituality](18-spirituality.json) | Beside the moongate that opens when both moons are full, a little before they are: wait for it, step in, and the Shrine of Spirituality | level 5, a party of five, the rune of Spirituality and its mantra, the virtue ready |
| [19-humility](19-humility.json) | Ashore above the valley of the Shrine of Humility, the ship moored in the channel: Use the Horn and walk south to the shrine, or meet the daemons without it | level 6, a party of six, the magic arms, the Silver Horn, the rune of Humility and its mantra, the virtue ready |
| [20-skull](20-skull.json) | Aboard ship on the Skull of Mondain's square, both moons new: Search for it | level 7, a party of seven, the magic arms |

Made by `npm run saves` in `web/` (`web/tools/saves/showcase.ts`), from
the game's own files; `web/tests/u4/showcase.test.ts` checks each one is
taken up where it should be.
