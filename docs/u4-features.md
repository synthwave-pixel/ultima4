# What is new in Ultima IV, in full

Everything the engine adds to the 1985 game, and what it changes. Each
change to the rules is an option, with 1985's as one of the choices;
[Fixing 1985](fixing-1985.md) has every rule in detail, how each was
checked against the PC and Apple II originals, and why each choice was
made. Back to the [README](../README.md).

## The interfaces and the looks

Two interfaces (Appearance → Interface):

- **Enhanced**, the default: the screen drawn at four times the EGA's
  size, the party's panel for all eight members, the moons and the wind
  in the frame, smooth motion, and the port's conveniences.
- **Retro**: the 1985 screen, in its own frame and lettering, recoloured to
  the look's colours.

Eight looks (Appearance → Look), each its own tiles and dungeon:

| Look        | Where its art comes from                                                                                                                    | Interfaces |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Remastered  | Ultima V's tiles, toned as the Ultima V port draws them, and the port's new ones for what Ultima V lacks; Ultima V's corridors below ground | Enhanced   |
| PC EGA      | Your files: 1985's own                                                                                                                      | Both       |
| PC CGA      | Your files: 1985's CGA tiles                                                                                                                | Both       |
| Upgrade VGA | Your files: the Ultima IV Upgrade's, where your copy has it (GOG's)                                                                         | Both       |
| Apple Color | The Apple II version's tiles, in colour                                                                                                     | Both       |
| Apple //e   | The same on a green monitor                                                                                                                 | Both       |
| Apple //c   | The same on a white one                                                                                                                     | Both       |
| C64         | The Commodore 64 version's tiles                                                                                                            | Both       |

Every period look draws its own machine's dungeon in lines, as that
machine did. The story's pictures, the gypsy's cards, the visions and the
ending are each machine's own where the player's files have them - the
CGA's pictures in CGA, the C64's and the Apple's in theirs, the Upgrade's
256-colour ones in Upgrade VGA (2026-12-15) - and 1985's EGA pictures in
the rest. Switching to Retro while in
Remastered asks first, then changes to PC EGA.

Appearance also sets the status letters, the font (SixtyFour, a legible
one, one for dyslexia, or the DOS lettering), the shader, smooth motion and
the dungeon map.

**Shader (2026-12-25).** The looks of old screens over the whole game, from
Ultima III's port: Off, Scanlines, or a shader run on the GPU - Hyllian CRT,
CRT, Aperture grille, Soft glow or Sameboy LCD. Each look starts with its
own (`web/src/u4/game/lookShaders.ts`): Hyllian CRT for PC EGA and Apple
Color; Sameboy LCD for PC CGA; Soft glow for Upgrade VGA; Aperture grille
for Remastered, C64, Apple //e and Apple //c. Changing the look brings its
shader, and another can be chosen after, under any look. It is one setting for
both interfaces, in place of a Scanlines setting for each. A player from
before it goes on seeing what they had - Remastered plain, and the Apple
looks' scanlines, always on then - until they change the shader or the look.
The shaders (`web/src/shaders`) run on WebGL2, on a canvas over the game's, drawn only
when the game draws; the coloured flash, the runes' glow and the Codex's
stars show over them. Where WebGL2 is not to be had, the plain scanlines
stand in, and the setting offers only those and Off. Hyllian CRT and Sameboy
LCD read the picture one row of the art at a time, so lettering finer than
the art blurs in them. Under those two, SixtyFour is set without its gaps
(`Sixtyfour-Solid.ttf`), a quarter larger, each of its pixels on one of the
art's; the Legible and Dyslexic fonts, the runes and the story's words, which
can't line up with the art, are drawn over the shader.

**Flashes, prompt and panel (2026-11-23).** In Enhanced, a spell, a
healer, Lord British's blessings and the gates flash the view for a
moment, as Ultima V does, where 1985 held it inverted for the whole sound;
a moongate's trip is made at once and the far gate plays by its own clock,
as Ultima V's gate does: whole over the party, dissolving off it a pixel at
a time, then sinking into the grass, with its two warbles - while you go on
playing; walk off and it goes on sinking behind you (2026-12-08). The prompt is the frame's blue cap with a turning cursor
after it; the gem map flashes the party's whole square; the panel keeps a
space before every member's hit points and shows food and gold as plain
numbers; the moons stand apart on the top border; a ship's lines keep
their meaning when the log counts them ("South (x3)", "Slowed! (x3)"); and
"**_ Combat _**" has no blank lines about it. Retro keeps 1985's flashes,
arrow, padded numbers and words.

**The gem's map (2026-12-05, from Ultima V).** Peer at a gem, the View
spell and the telescope keep 1985's size and window - the 32 by 32
squares round the party, four pixels a square - but in Remastered each
square is drawn as its own tile, shrunk, with the ground laid under what
stands on it, and the party as its own figure, blinking. The other looks
keep 1985's dots. In Modern and Story, on either screen, the picture is
framed and named under it (Gem, View spell or Telescope) and shows who
stands there - the creatures, the townsfolk and the ships and horses
left about (a yellow dot in 1985's dots); Classic shows the ground alone,
as 1985 did. A dungeon's map is as it was, but for its symbols' colours:
on the Retro screen each is drawn in the colour 1985's charset gives it
(2026-12-18), in the PC's EGA the party red and an orb blue among grey,
in its CGA the party cyan and an orb magenta, the looks with no PC charset
of their own (Upgrade VGA, the C64's) the EGA's, the Apple's
one colour as the Apple drew. It still repeats round the party as the
level wraps, as 1985's did; the Enhanced screen draws each square once.

**Art fixes (2026-11-23).** In Remastered, Lord British's ankh stands on
its pool inside a white stone dais, as in 1985, Jhelom's pool has stone
corners and the Abyss's rooms stone edging, where these squares were drawn
as a ship's planks; the ship fights keep their deck. The title's view of
Britannia (Return to the view) is drawn in the look chosen: Remastered's
art, or a period look's own tiles; PC EGA keeps 1985's picture.

**Playtest fixes (2026-12-01).** Before play, the title's box is grey and
the questions asked over it (how you are addressed, Thine Adventure) are
blue, to draw the eye to them. In Story and Modern the gypsy's table asks
The Reading in the frame's copper, and Thy Virtue opens over it in blue.
Choose thy virtue makes the virtue you name win each of the gypsy's
questions it is in (three, in her knockout of seven); the others she sets
against each other fall by chance. Each win raises that virtue and adds
its gifts to strength, dexterity or intelligence, so the virtue you name
starts strongest and the Avatar, of its class, sets out from its town. In Remastered
the signs keep 1985's own letters, painted in bone on the wooden board,
lit above and shaded below.

**Your own Avatar.** In the Remastered look a new character chooses a
figure, skin, hair and clothes before a mirror. Ultima IV has no mirror
in its world, so the party's looks are changed again at an armourer:
Change looks, free, beside Buy and Sell. A companion who joins is shown
their looks at once, to keep or change.

**Play-test notes (2026-12-08).** The druid's hood takes its colour
from the hair, as the bard's hat does; its staff is shorter and rises and
falls as it walks, the snake at its top in the trim's colour. The opening
pictures' grass is a step darker and their sky blue. At "thy path is
chosen" the chosen virtue's card lies in the middle of the table. A
castle's window looks like and is called a window - "You see a window.",
"Blocked by a window!" - drawn in Remastered as Ultima V's, where 1985
drew a table; so, of 1985's other borrowed tiles, a one-square table is "a
table", the four standing in the moat across Lord British's hall are "a
post", drawn as the castle's pillar, the hull pieces round his fountain and
Jhelom's pool are "white stone", and his hearth is "a fireplace", drawn as
Ultima V's - in towns only: a dungeon room's campfire against its rock stays
a campfire. Britain's tavern has one Joe; the two men who shared his
words are drinkers with a line of their own. Steal is offered in A's menu
for a chest beside the party in a town, not only one underfoot. Iolo, and
any companion dressed as the player chose, stands on the ground as it is,
where the dressing had painted the square black. At the reagent seller and
the guild the party panel shows the ware under the bar - how many are
held, its price and what it is for - and every dial says how many you
hold now and after; the armourer's and weaponsmith's weighing shows how
many of that ware you hold in the food's place. First steps, the first
tip, sends you to the moongates nearby.

**Figures, townsfolk and evil magic (2026-12-07).** In Remastered the
druid, tinker and ranger walk in figures of their own, where they had
borrowed the Avatar's, built from Ultima V's so they walk as its people
do: the druid the bard in a robe to the ankle with a staff a snake winds
about, the tinker the townsman swinging a hammer, the ranger the fighter
turned about with a bow and no sword. The paladin wears Ultima V's
paladin, the Avatar's serpent shield, in its own colours. With the
knight (the fighter with a plain pointed shield) and the robes (Ultima
V's mage plain, for anyone), they are shared with Ultima V and made from
its tiles as the game loads; every figure is offered at the mirror, to
the Avatar and to each companion, who begins in their class's figure.
Each
person of a trade, and each townsman who talks, is dressed in a look of
their own - skin, hair and clothes - the same on every visit; townsmen
walk as shepherds, women as ladies (a woman townsman in the robes),
and the merchants behind their counters, the guards, children,
beggars, jesters and minstrels keep their own art. The companions wear
their own colours in their towns as in the party. Evil's casters - its
mages, the liche, the daemon - cast a red sphere, and its mages are
robed in black. The party's shots are drawn by weapon: a sling's stone,
an arrow pointing its way, a spinning dagger or magic axe (out and
back), flaming oil's sparks. Retro keeps 1985's tiles.

- **The runes** (Enhanced, 2026-12-18): at an elevation the virtue's rune
  glows and its letter joins INFINITY under it, the word built up over
  the game; Remastered fades to black and back round it.
- **The remains on a dungeon room's floor** (Remastered, 2026-12-19): drawn
  as a body long dead, which no one would step on - they block, as in 1985 -
  where Ultima V's red corpse splatter looked like floor.

## Sound and music

The DOS game had the PC speaker and no music. The engine plays the
Ultima IV Upgrade's music where the Upgrade played it, rendered by the
port, in a soundtrack chosen under Pause → Audio:

- **Classical**, **Electronic** or **Ambient**, each with the effects
  made in the same instruments;
- **Upgrade (2001)**: its MIDI, with 1985's PC speaker for the effects.

The music and the effects each have their own level.

## Commands, talk and fights

- **A menu of what you can do here.** A (or Enter) offers what makes sense
  where you stand: Enter at a town's gate, Board on a ship's square or the
  balloon's (Mount horse on a horse's), Open or Jimmy beside a door, Talk
  beside someone, Get chest (first on the menu) on or beside a chest, Climb or Descend on a ladder, and
  always Cast, Peer at a gem (greyed without one), Mix, Search, Look,
  Locate (in Britannia, with a sextant), Use, Camp, Ready, Wear, Stats,
  Journal and Map. B passes a turn, so the menu has no Pass; the virtues
  are the Journal's Virtues page.
- **Look.** Ultima IV has none; here it is a command of A's menu in a town
  or Britannia. It asks which way and says in the log what is there - a
  townsman as their conversation's LOOK describes them ("You see a solemn
  bard."), Lord British as his does, a creature by its name, else the
  square ("You see a counter.") - and spends no turn. The talk menus have
  no Look line now; typed with Classic input, LOOK is still answered.
- **Which way?** In Enhanced, a command that asks a way (Talk, Look,
  Open, Jimmy, Attack, Fire) draws white arrows out from the party and,
  by controller, "Which way?" on the party box's border, as Ultima V does.
- **Locate** (L, or A's menu): 1985's command, which the port had left
  out - with a sextant, in Britannia, the party's latitude and longitude.
- **Lord British's castle's gate is an ordinary square.** In Story and
  Modern you walk onto and off its gate from any open side and Enter it,
  as any towne. 1985 lets you onto it only from the south and blocks North
  off it - the one square in Britannia with a rule of its own - and Classic
  keeps that.
- **Talk by the words you have heard.** Instead of typing a keyword, you
  choose from the words you have heard in the game, so a controller is
  enough. Cheats can add a word you know from elsewhere; Classic input
  lets you type anything, as in 1985. What you have not asked yet comes
  first, Name and Job leading it; what you have heard is greyed
  below, and Take leave comes first once you have heard it all. The words
  begin with a capital, as Ultima V's do. Name greys when someone tells
  you their name on meeting. Health is offered only where it leads
  somewhere - their question follows it, or their answer names one of
  their own words - 33 of the 256 conversations; the rest only say they
  are well. Give is offered only to the 12 beggars: anyone else only
  refuses gold. Join is offered only to a town's companion, once you have
  asked them anything; the companion of your own class cannot join, since
  you took that place in the party, and says so - and Join is greyed for
  them once asked, as an answered word is (2026-12-08). Typed with Classic input,
  Health, Give and Join can still be asked of anyone, as in 1985.
- **One press to cross rough ground.** Swamp, scrub, forest and hills can
  slow a step, and the wind can hold a ship sailing into it. In 1985 the
  step was lost and you pressed again. Now the step goes on by itself once
  the lost turn has passed, its chance taken afresh each time, until you
  get there: the turns cost what they did, only the presses go. The step
  comes at once, on the walk's own beat, so a held key crosses rough
  ground without the party stopping at each slow. The log shows the way
  once and the slows below it, counted ("North", "Slowed! (x2)"). It
  stops, leaving you where you stand, if anything happens in the lost
  turn (a word said, a hurt, something on the square ahead) or you press
  another command. Every mode, every input.
- **What is said begins with a capital.** A few of 1985's lines begin
  with a lowercase "'tis" or "'bout", and the game's built-in speech is
  pieced together from parts, some beginning lowercase: the first letter
  of what is said, and of the words after "says:", is a capital.
- **Walk into someone to talk, or into a door to open it.** In a town,
  walking into a person, or into a shop's counter, talks to them, as Talk
  does (2026-12-06, as Ultima V's bump): one with nothing to say answers,
  in Enhanced, with what Look sees - "You see a child." - where Retro
  keeps 1985's "no response" (2026-12-07). A beast or creature with
  nothing to say - Trinsic's, Skara Brae's and Paws' bulls, the Den's
  balron and sea serpents - is in the way instead; Paws' horses are
  stepped onto, as 1985 lets you. Walking into a door opens it; a locked
  one says "Locked!", and Pick lock (Jimmy), offered in A's menu beside
  it, spends a key. "Blocked!" lets go the keys you typed ahead, and a
  door shutting is heard only where you can see it. In Enhanced,
  "Blocked by ..." names what is in the way where the game can name it -
  "Blocked by mountains!", "a wall", "a sign", "someone asleep" for the
  sleepers drawn in beds, "a bull", "a rat", Minoc's "phantom", the
  Lycaeum's "darkness"; at sea "shallows" or "land";
  below ground "an energy field" - and Retro says "Blocked!" alone.
- **Who falls asleep is said.** In Enhanced, "Mariah falls asleep!" when a
  sleep field takes someone - out of doors, in a dungeon or in a fight - or a
  reaper's or balron's sleep does (2026-12-26). Retro says nothing, as 1985,
  and shows an S beside their hit points. In Remastered, one who falls asleep
  in the line behind you in a town lies in their place there until your next
  step, and the line then closes up without them.
- **A held direction stops at a new place.** Entering or leaving a town,
  a castle floor, a dungeon level, a fight starting or ending, or a
  moongate's jump lets go of the keys held down, so you don't walk on
  into what comes next.
- **"Leave Moonglow?"** In Enhanced, a step off a town's edge asks first:
  Leave or Stay. Retro leaves at once, as 1985 did.
- **The spells the moment calls for.** A's menu offers Cast (Heal) while
  someone is hurt and Cast (Cure) while someone is poisoned, on the one
  worst off, and Cast (Light) in a dungeon's dark - cast without asking
  who. "Who opens?" at a chest starts on the most dexterous member.
- **"Journal updated"** in the log when someone tells you something the
  journal takes down. Where someone tells you where a virtue's shrine
  lies, that virtue's page says so, with their words, until you find it;
  X: View opens the world map on the shrine, named there now, not
  "Shrine?". On a place or dungeon you have entered, X in the
  journal opens the map on it.
- **Camp when it would heal.** A's menu leads with Camp (1985's Hole up)
  when a camp now would mend someone - hurt, short of magic or asleep -
  and says when it would heal no one (one camp a hundred moves heals).
  In Story and Modern a camp asks what to wait for - until rested, a
  short or long wait, a moongate's next phase or opening, and on
  mandrake's or nightshade's ground Moons Dark, until both moons are new
  and the reagent can be found. Classic's, like 1985's, asks nothing.
- **Walk into an evil creature in Britannia to attack it**, on foot or
  horseback, or sail into one - a pirate ship, a sea creature - the ship
  faces (2026-12-06, as Ultima V's ship; facing another way, the press
  turns the ship first). One that is not evil is still in the way, named
  in Enhanced, so no karma is lost by a bump.
- **Board from horseback** (Story and Modern): on a ship's or the balloon's
  square, Board dismounts and boards in one. Classic greys it, as 1985.
- **"Starving!!!" when hunger hurts**: never in Story, where it is
  harmless, nor in Modern once everyone is at its floor.
- **Below ground**: in the dark, Ignite torch leads A's menu, so A twice
  never climbs out of the dungeon just entered; the right stick turns in
  place; the search line names the act (Touch (orb), Drink (fountain));
  "Who touches?" starts on the hardiest able member, "Who drinks?" on one
  already poisoned; and "Blocked!" lets go keys typed ahead.
- **Classic input** (System, offered with a keyboard): every command a
  letter again, as in 1985 (K still climbs and Z shows the stats, though
  every mode calls them Climb and Stats).
- **Snap attacks** (Gameplay). In a fight, X strikes the foe marked for
  the member whose turn it is, without aiming; LB and RB mark another, and
  the mark stays on that foe while it stands. Off, there is no mark.
- **Ranged: Ultima IV or Ultima V** (Gameplay). A new game starts on
  **Ultima V** in Modern and Story and on **Ultima IV** in Classic; the
  Gameplay line changes it any time. With **Ultima IV**, fights play as
  in 1985: blows and shots go north, south, east or west only. With
  **Ultima V**, fights work the way Ultima V's do, for the party and the
  foes alike:
  - **Aiming:** one Attack opens a crosshair on any foe in range. Ranges
    are Ultima V's: a bow 7, a sling 4, and 15, the whole field, for the
    magic bow, wand and axe and for attack spells.
  - **Blocking:** a mountain or a wall in the way blocks a shot.
  - **Misses:** a missed shot can land on the square beside the target,
    and hit whoever is there.
  - **Melee:** blows reach all 8 neighbours, diagonals included.
  - **Foes:** foes that shoot aim at the nearest member they can reach,
    within Ultima V's reach for them. In Story, armour can turn a foe's
    shot. In Modern and Classic, a shot that reaches always lands, as in 1985.
  - **Dispel** stays beside you.
- **Auto combat** (Gameplay): All fights the battle for the whole party,
  Allies for everyone but the Avatar while you play the Avatar yourself;
  B twice, quickly, stops it. It fights as the Avatar would: it never
  strikes the innocent (an evil foe fleeing it strikes down, as any, and
  an evil creature's harmless partners - a nixie's seahorses - are its
  group, as 1985 has them, and fought with it) in a fight the party began,
  handing it back with only they left. A fight a harmless creature began -
  rats, bats, spiders, insects, pythons - and a dungeon room's it fights as
  any, at no cost to karma. It never walks anyone off the field.
- **Quick fights** (Gameplay, off by default, as Ultima V's): a wandering
  creature's fight - one that comes at the party, or an evil one walked
  into, out in Britannia on foot or horseback, or one met in a dungeon's
  corridor - is played out at once, unseen, by auto combat as the Avatar
  would fight it. Its result is kept only where the party comes out whole:
  every foe gone, no one fallen nor brought below a quarter of their hit points.
  The creature's square flashes, and the log says what was fought, the XP,
  and the Victory! and karma as a fight on the field says them; the chest
  is left where it stood. Otherwise the fight begins on the field as ever.
  Never the player's Attack, a town's fight, one at sea or aloft, a
  dungeon room, an ambush in the night, nor the trolls' toll. With it off,
  Lord British's raising the Avatar a level tips it.
- **Auto torches** (Gameplay, off by default, in every mode): in a dark
  dungeon a torch is lit for you, at no cost of a turn - on the way in, as
  the light runs out, and after the winds put it out. None is used while a
  Light spell lasts, nor lit on the winds' own square, which would put it
  straight out. Out of torches is said once. The first torch you light by
  hand tips it.
- **Party order** (Pause menu), and **Solo** on a fight's menu: one member
  acts while the others pass. A blow on anyone ends Solo; lava and fire
  underfoot do not. Once no foe stands, the one alone walking out of a
  dungeon room takes the party along, any chest's gold left behind.
- **A dungeon room's hidden switches heard** (Story and Modern): stepping
  on a square that changes the room says "You hear a click...", with a
  click, and the squares changed blink. Classic is silent, as 1985.
- **Cannon fire you can see.** The ship's broadsides, the pirates' and a
  sea creature's fire fly square by square across the map, as 1985 drew
  them, and the hit flashes on what they strike. In Enhanced the ball is a
  thrown stone, as a fight's are.
- **A fight you can see.** 1985's hit tiles along every shot, blow and spell,
  and the hurt member's row flashed, in every look; Retro's panel shows whose
  turn it is. Enhanced marks the member whose turn it is on the field, bursts
  over a member hurt and anyone who falls, says "Auto" on the frame while auto
  combat plays, and cues a victory.
- **Pause from anywhere.** Start or Select opens the Pause menu at the
  prompt or over any menu, which is as it was when the Pause menu closes;
  over a menu, in the middle of a command, saving, Party order and Cheats
  wait until it is done.
- **The story asks before it is skipped**: B or Start during the opening
  story asks "Skip the story?", the bar on No, so a stray press never skips
  it.
- **What costs karma says so**: an attack on the innocent or a town's chest
  is marked on its menu line, and under the Story rules the game asks
  before an act would lose an Eighth.
- **Menus and lists (2026-11-23).** The lists of play - the Commands
  menu, the spells, Use, Ready and Wear, a shrine's questions - are boxes
  low in the view, the map going on round them (in a fight at the top
  when the member whose turn it is stands low), as Ultima V's. A member is
  picked on the party panel itself ("Select:" on its border in Enhanced).
  B goes back one level: from the wares to the member, from the member to
  the Commands menu, from the spells to the caster; a B on the heels of
  one is not taken for a Pass. Cards on the panel show the ware under the
  bar against what the member holds, a journal line's state with "Y: Hint",
  and the party's magic when the bar is on Cast or Mix; a line's note shows
  there too. Peer, Ignite torch and Pick lock say how many gems, torches and
  keys you hold. At the gypsy's cards, A with no card lit says how to
  choose - no card is chosen for you. Both cards are in greys until
  one is lit, then the lit card is in colour.

- **Fights' menu** (2026-12-18): the Attack lines lead where a foe is in
  reach, then Cast, Use and Ready; Ready opens on the weapon the member
  holds, and taking it again spends no turn, so a run of presses never
  leaves anyone bare-handed.
- **Aloft** (2026-12-18): Cast (Winds) leads the menu, the balloon's only
  steering, where someone can cast it.
- **Horses** (2026-12-18): a direction held keeps a gallop going, on
  keyboard and controller.

## The journal and the virtues

- **The journal** (A → Journal; no turn) fills in as you play and is kept
  with the save: the virtues, the runes, the stones, the quest's last
  three things (named only once you have heard of them: "Three relics",
  "A key" and "A word" till then, since the manuals never name them) and
  the other things of the quest; the places and dungeons you have been to; the companions
  you have met; and the clues you have heard, each with who said it, where
  and when. Where someone asks a question after a clue, only the answer
  that tells something counts as the clue heard, and the topic that asked
  it stays undimmed until that answer is given. A line shows nothing until you have found or heard it. Y on a
  line gives a hint: where to go and whom to ask, never the mantra or the
  word itself. Its last line, Tips, is for a new player: the basics first
  (first steps, talking, food, healing, camping, poison, magic, levels,
  virtue, doors and chests, dungeons, travel, saving, the quest), the
  shops' towns from your game files and hunger and poison by the rules
  you play, then advice for the way.
- **Virtues** (the Journal's Virtues page; no turn): the eight, each with how far you
  have come in it in a word, and an ankh for an Eighth won. Never a number.
  The panel's own ankh, beside the food, fills in a row for each virtue won.
- **Karma for Story and Modern, reworked (2026-12-18).** Each virtue
  starts at 0 (a little more for the gypsy's picks) and climbs to 99 for
  its Eighth from three parts - what you say (a fifth), what you do and
  what you achieve in the quest (two fifths each) - where a part can run
  past full, up to twice, and the extra counts, so about two thirds of what a virtue
  offers, in any mix, reaches 99. Wrongs can take a virtue below 0, and
  companions refuse a party that low. The "always" and "never" questions
  and the Avatar's own questions no longer cost anything, and companions'
  questions carry no karma. Questions that do carry karma are asked with
  their two answers side by side, neither chosen for you. Taking a
  dungeon to its deepest level is a Valor deed, Spirituality's shrine
  cycles and moongates count double, and a reagent seller shorted refuses
  to sell until paid back. The journal lists each wrong with what it cost
  and how to put it right. Classic keeps 1985's karma and sends you to
  Hawkwind instead of the journal's karma pages.
- **Karma for Story and Modern (2026-11-30, the first version).** Each virtue rises by what
  you say, what you do and what you achieve in the quest, and most of it
  pays once: no repeating an act for karma, and no timers. Valor,
  Justice and Honor also rise by the fights of ordinary play - victories,
  outlaws brought to justice, none fled - and Honor by the roads kept
  safe; leaving the harmless in peace pays once, in a fight you play
  yourself (auto combat earns no karma for what it does unasked). A first answer is the one that counts; a lie or a boast
  can be put right by the truth later. A wrong is a debt that atonement
  at the virtue's shrine always repays, so no Eighth is ever out of
  reach. A short payment to a reagent seller is owed back at twice the
  shortfall. The replies and acts that moved karma are tinted. Each
  virtue's journal card shows its progress in words; on its page, Y
  (Hint) shows the counts of what you have done (vendors dealt with,
  victories and so on). Behind the list's Hint button is what is still open, grouped by
  place: who to ask, and where each shrine, dungeon and stone lies. Classic keeps 1985's karma; both are kept with the save, so
  changing the rules keeps your Eighths.
- **The world map** (A → Map, or `#`; no turn; anywhere but a fight), Ultima V's
  map made for Ultima IV: Britannia's coasts drawn in ink on paper from
  your own WORLD.MAP, and painted over it, in the look's own colours, every
  square the view has shown you. The castles, towns, villages and the eight
  moongates are marked from the start; a dungeon or a shrine once you have
  seen it or been in. A place is named from your files once you have
  entered it, until then by what it looks like ("Towne?"); a gate is only
  ever a Moongate, since where it leads changes with the moons. The d-pad
  steps between the marks, Y comes back to the party, a drag moves the map,
  B closes it. What you have seen is kept with the save; a game saved
  before the map has the land about each place it entered.
- **Place maps** (Ultima V's): every square of a castle, town or village
  you have seen, floor by floor, and every cell of a dungeon level, the
  rest dark - a trap or secret door only once found. Inside one, its map is
  the first page, on the level you are on; A on the mark of a place you
  have been in opens its map; up and down step through its levels. Loading
  a save adds its maps to what you know.

## The rules

One setting (Gameplay → Rules, first asked as Thine Adventure when you
make a character): **Modern**, the default and recommended; **Classic**,
1985's game as the Apple II plays it, with its bugs fixed; and **Story**,
the gentlest. Where the PC and the Apple II differ in design, Classic takes
the Apple II's. Why Modern changes what it does: [Modern and
Story](u4-modern.md); how Classic was made: [Classic](u4-classic.md).

|                                                                      | Story                                                                                                                                                  | Modern                                                                                                 | Classic                                                                       |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| A kill's experience                                                  | As Modern                                                                                                                                              | Each living member short of 6,400 the kill shared among them, rounded up                               | The killer's                                                                  |
| Experience for the quest                                             | As Modern                                                                                                                                              | Each milestone once, a part of each living member's own level ([the table](#experience-for-the-quest)) | None but 1985's finds (the Avatar's)                                          |
| A companion joining                                                  | As Modern                                                                                                                                              | At the Avatar's level less two, at the least                                                           | As they come                                                                  |
| Whether a companion will join                                        | As Modern                                                                                                                                              | The Avatar's hit points, or the party's experience in all                                              | The Avatar's hit points                                                       |
| Experience's most                                                    | 6,400 (the eighth level)                                                                                                                               | 6,400 (the eighth level)                                                                               | 6,400 (the eighth level; 1985's 9,999)                                        |
| Poison on the march                                                  | Stops at 1 hit point                                                                                                                                   | Stops at 1 hit point                                                                                   | Can kill                                                                      |
| Hunger                                                               | Never hurts                                                                                                                                            | Stops at half a member's hit points                                                                    | Can kill                                                                      |
| Death                                                                | Lord British tops gold and food up to 200 and keeps your arms                                                                                          | As Story                                                                                               | 1985's: 200 gold and food, unreadied arms lost                                |
| At sea                                                               | The hull takes the blow; no blow at sea kills (a fight lost aboard still can)                                                                          | The hull takes most of the blow; the ship never sinks                                                  | 1985's                                                                        |
| The last dagger or flask of oil                                      | Kept, struck at arm's length                                                                                                                           | Kept                                                                                                   | Thrown                                                                        |
| A gremlin                                                            | Steals only when its blow lands, a little                                                                                                              | Steals only when its blow lands                                                                        | Steals every turn beside you                                                  |
| A craft you left                                                     | Never swept away or shot away                                                                                                                          | Never swept away or shot away                                                                          | 1985's                                                                        |
| A pirate to take a ship from                                         | Sent to a party on the coast with no ship near, the Avatar past the second level, one each 150 turns in Britannia                                      | As Story                                                                                               | 1985's: a rare wandering creature                                             |
| Fleeing foes no one can reach                                        | Costs nothing                                                                                                                                          | Costs nothing                                                                                          | 1985's cost                                                                   |
| Reagents, torches, gems, keys, thrown arms                           | Up to 999                                                                                                                                              | Up to 999                                                                                              | Up to 99                                                                      |
| A night's rest                                                       | The PC's healing                                                                                                                                       | The PC's healing                                                                                       | The Apple II's                                                                |
| The virtue farms (a beggar, a boast, a reagent seller, giving blood) | Pay once (the new karma)                                                                                                                               | Pay once (the new karma)                                                                               | 1985's                                                                        |
| A victory over evil                                                  | Always valor                                                                                                                                           | Always valor                                                                                           | 1985's                                                                        |
| Killing the innocent in a fight you began                            | 1985's                                                                                                                                                 | Costs compassion (and justice, for a townsman)                                                         | 1985's                                                                        |
| Someone wandering in your way in a town                              | Steps aside at your second Pass in a row                                                                                                               | As Story                                                                                               | 1985's: wait them out                                                         |
| Someone who follows you in a town and talks (Jhelom's walled-in man) | Finds his way round corners to your side, off your line where he can                                                                                   | As Story                                                                                               | 1985's: a straight step, stuck at the first corner                            |
| Before an act that would lose an Eighth                              | The game asks                                                                                                                                          | Marked on the menu                                                                                     | Marked on the menu                                                            |
| Sleep in a fight                                                     | A member who wakes keeps their next turn: no foe's sleep takes them before it; a foe's blow that hurts a sleeper wakes them                            | As Story                                                                                               | 1985's: woken, a member can be slept again before acting; a blow wakes no one |
| A dungeon room cleared                                               | Stays empty, its chests gone with its foes, until you climb out, through an altar room's sides too; a room of chests alone, once you've taken them all | As Story                                                                                               | Refills every time, as 1985                                                   |
| A pub's rumour                                                       | Its house spirit, at the rumour's price, the rumour told over it ([why](u4-modern.md#the-pubs-a-house-spirit-not-a-bribe))                             | As Story                                                                                               | 1985's: an ale, a tip, the topic asked, more gold till enough                 |

There is no armour bonus in any mode: armour protects as 1985 has it.

### Experience for the quest

Story and Modern pay experience for the quest's milestones as well as for
fighting, as Computer Gaming World argued Ultima IV should have. Each
milestone pays once, to each living member, a part of the experience from
the level that member has earned to the next (2026-12-19): the whole quest
is worth about three levels to every member, whenever it is done, the later
deeds more than the early ones. The log says the party's average of what
was added ("+12 XP").

| Done                                              | Count | A level's part, each | All  |
| ------------------------------------------------- | ----- | -------------------- | ---- |
| A place's clues all heard (the journal's Places)  | 16    | 0.03                 | 0.48 |
| A rune found (on top of 1985's 100 to the Avatar) | 8     | 0.02                 | 0.16 |
| The mandrake, the nightshade first found          | 2     | 0.05                 | 0.10 |
| Every moongate travelled                          | 1     | 0.05                 | 0.05 |
| Alms to all twelve beggars                        | 1     | 0.05                 | 0.05 |
| Every companion joined                            | 1     | 0.10                 | 0.10 |
| A dungeon's deepest level first reached           | 7     | 0.10                 | 0.70 |
| A virtue elevated                                 | 8     | 0.12                 | 0.96 |
| A part of the three-part key                      | 3     | 0.05                 | 0.15 |
| The Word of Passage whole                         | 1     | 0.05                 | 0.05 |
| An altar of the Abyss passed                      | 7     | 0.03                 | 0.21 |

A level is earned at 100 experience and at each doubling after (200, 400
... 6,400 for the eighth), so a member at the third level is 200 from the
fourth: a place's clues pay them 6, and a virtue elevated at the sixth
level (1,600 to the seventh) pays 192. Experience stops at 6,400 in every
mode; a member there gains nothing more, and in Story and Modern their
share of a kill goes to the others. 1985's own find experience (a rune 100,
a stone 200, the bell, book, candle, horn, wheel, skull and each of the
mystic arms 400) stays the Avatar's. A companion joins at the Avatar's
level less two at the least, raised as Lord British raises a member, so one
met late is not left behind.

## The 1985 game's bugs, fixed

In every mode: karma that could wrap round to nothing, totals that wrapped
at 65,536, the shop that charged for what the cap threw away, the
armourer who bought what the gold past 9,999 threw away, Serpent's
Hold's healer who could not be reached, a horse left in a town that took a
townsman's place, a foe's hit points and a creature's blow misread, a
sleep field that took the strong, the mystic arms found again, the
reagents' and the vision's cycles, and more. Steam's copy of the game is
its first release; the engine brings it to the later one GOG sells (the
handful of conversations and the guard that release mended) as it reads
the files,
without changing them, and mends a few dungeon rooms and conversations in
every copy. [Fixing 1985](fixing-1985.md) lists each, with how it was
found.

## Saving and characters

- The game saves itself when you enter or leave a place, and when you come
  out of a dungeon or climb a level; Save game in the Pause menu saves in
  Britannia or below ground, not in a town or a fight.
- Eight saves made by hand and four autosaves are kept apart, to go back to: when all is lost, from Load a save
  under the Pause menu's Manage Saves, or from the title's Manage Saves, Load save (a character, then one of their
  saves).
- Up to eight characters, each with their own saves and settings.
- The game's settings are the character's, kept the moment they change,
  saved game or not: the rules, Ranged, Snap attacks, Quick fights, Auto
  combat, Auto torches, the interface and look, the font, the dialog, the shader,
  smooth motion, the status letters, the dungeon map and view, and the
  soundtrack. A new character's come from Thine Adventure's answer. The
  machine's stay with the device for every character: the music and sound
  effects' levels, Input, the keyboard, Max input, Auto Pause and the
  battery saver. Loading a save never takes a character back to the
  settings they had when they saved; a game imported starts from the
  settings it was exported with. On Steam, a character's settings travel
  with their saves.
- The menus: the Pause menu has Audio, Gameplay (Rules, Auto combat, Quick
  fights, Auto torches, Ranged, Snap attacks), Appearance (the Interface, the Look and
  the rest), System (Input, the keyboard, Max input, Auto Pause, the
  battery saver) and Manage Saves (Load a save, Export, Import). The
  title's Settings holds the machine's alone: Audio's two levels and
  System. The title opens in the look of the character played last.
- Export and Import carry a game between browsers, devices and the apps.

## Cheats

Pause → Cheats, for those who would rather skip the grind. None of them
costs karma in Story or Classic; in Modern each that takes effect costs a
point of Honesty, quietly: Full restore, Return to castle, Summon a ship, gold,
food, gems, keys, torches and reagents, and Add word (a word for talk you
know from elsewhere). The development cheats (`?dev` on the address, or
the `--dev` option on the desktop) add more, shown in red; they can break
your game.

## Installing your copy

The engine plays the MS-DOS game from GOG's Ultima 4+5+6 or Steam. It asks
for the game's folder, its files or a `.zip`; each file is checked against
the known copies (its size and checksum, kept as fingerprints, not the
game), and the files stay on your device. With GOG's copy it keeps the
Ultima IV Upgrade's files too (the `upgrade` folder), for the Upgrade VGA
look. The desktop app's Scan for game files... looks beside the app, in
your home folder and where GOG installs games, and finds Steam's copy by
itself ([Steam](u4-steam.md)).
