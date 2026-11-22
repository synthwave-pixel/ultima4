# Key art

Ultima IV's key art for the first release: Britannia and the places of the
game in the port's Remastered look, as the game draws them, under the title
in the port's own lettering, gold on a blue after Ultima IV's EGA palette.
No word of Ultima IV's own is in any picture - no title screen, no talk, no
sign's lettering, no message panel - and nothing of Ultima IV's box. Drawn by
`web/tools/u4-key-art.mjs` (`node tools/u4-key-art.mjs` in `web/`), which
also writes the copies the game uses; the icon, the port's ankh in the same
colours, is `web/tools/u4-icons.mjs`'s. Original key art is a piece of its
own, later.

| File | Size | What it is | Used at, and where |
|---|---|---|---|
| `capsule.png` | 1200 × 1800 | The portrait capsule: Britannia, the Avatar at Lord British's gate, the title below | 600 × 900, Steam's library grid (`desktop/build/steam/`) |
| `wide.png` | 1840 × 860 | The wide capsule: the castle left, the title right | 920 × 430, Steam's recent games (`desktop/build/steam/`) |
| `hero.png` | 3840 × 1240 | The hero: Britannia at twice the game's size, the Avatar in Steam's safe zone, no words | 3840 × 1240, across the top of the game's page in Steam (`desktop/build/steam/`) |
| `logo.png` | 2560 × 1440 | The title and subtitle on nothing | 1280 × 720, laid over the hero (`desktop/build/steam/`) |
| `boot.png` | 3200 × 2000 | The boot screen: the castle left, the title right | 1600 × 1000, while the game loads (`web/public/boot.jpg`) |
| `share.png` | 2400 × 1260 | The link card: as the boot screen, wider | 1200 × 630, what a shared link shows (`web/public/share.jpg`, `index.html`'s `og:image`) |
| `banner.png` | 3840 × 1240 | The README's banner: as the boot screen, at the banner's shape | 1920 × 620, the top of the README (`docs/banner.png`) |

The README's picture of the game, `promo/features.jpg` (also the Flatpak's
screenshot in Discover and GNOME Software), is the tool's too: six of the
screens below, captioned in the port's words.

## The screens

`screens/` holds the game's own pictures the art is made from, in the
Remastered look and the Enhanced interface, the view alone (64 pixels a
square, four times the EGA's), taken from the dev server's
`u4title.html?play&ux=standard&tiles=modern-pc` with the Playwright
browser tools. They are drawn only at whole multiples of their size, never
smoothed.

| File | What it is | How it was taken |
|---|---|---|
| `screens/world.png` | Britannia round Lord British's castle, squares 59,91 to 113,123 | Fifteen views, the party moved to the middle of each and drawn as the ground under it (its craft set to that square, flying so nothing is out of sight), stitched |
| `screens/avatar.png` | The Avatar at the castle's gate, the view round 86,108 | The party on foot there; the key art takes the Avatar's square from it |
| `screens/town.png` | A town by its river | Britain, the view round 18,26 |
| `screens/castle.png` | A castle's hall and its guards | Lord British's castle, the view round 8,8 |
| `screens/combat.png` | A fight on open ground | The party of five set against a band of foes (`beginBattle`) |
| `screens/dungeon.png` | A dungeon in first person, by torchlight | Deceit's first level, at its ladder |
| `screens/dungeon-room.png` | A dungeon's room and its fight | Despise's first level, three steps in |

Each view was checked to have no sign's letter (tiles 60-79) in it, and is
cut to the view, leaving out the panels round it, where the game's words
are.
