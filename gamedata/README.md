# gamedata/

**Ultima IV**, the port this repository is becoming (docs/superpowers/specs/2026-11-17-ultima4-port-design.md):

- **`ultima4/`**: GOG's MS-DOS Ultima IV (v1.01 data), loose - `AVATAR.EXE`, `WORLD.MAP`, the `.ULT`, `.TLK`,
  `.CON`, `.DNG` and picture files. Its **`upgrade/`** folder is the Ultima IV Upgrade applied (`shapes.vga`,
  `u4vga.pal`, `LARGE.XMI`, the 256-colour pictures). `npm run test:u4` reads both.
- **`steam-ultima4/`**: Steam's copy (app 3067510), its game files: v1.00 data, the same executables.
- **`Ultima_IV_-_Quest_of_the_Avatar_1985.zip`**: GOG's copy zipped, for the installer's zip tests.
- **`other/`**: the C64 and Apple II disks, the SMS ROMs, the raw Upgrade - for the art tools only.

CI fetches the first three from the private `synthwave-pixel/ultima4-gamedata`. Until the cut-over, Ultima V's files
below are needed too, for the Ultima V tests still in the tree.

## Ultima V

The developer's own copy of Ultima V, for the tests and the dev server.
The repository carries none of the game: nothing in this folder but this
README is committed (the root `.gitignore` sees to it).

- **`ultima5/`**: the MS-DOS game's files, loose - `DATA.OVL`,
  `BRIT.DAT`, `TOWNE.TLK`, `TILES.16` and the rest, as GOG or the
  Internet Archive have them. The rules' tests read them, and the dev
  server serves them to the installer's Scan for game files...
- **`ultima5/upgrade/`**: the Ultima V Upgrade's files, if you have it.
  The dev server offers its music (`*.XMI`) to the scan with the game;
  the tests that read the Upgrade look here.
- **`Ultima_V_-_Warriors_of_Destiny_1988.zip`**: the game zipped, as the
  Internet Archive has it (the files under `ultima5/`, the Upgrade's under
  `ultima5/upgrade/`). `web/tests/install.test.ts` reads it to test the
  installer on a zip.

So the folder looks like this:

    gamedata/
      README.md
      Ultima_V_-_Warriors_of_Destiny_1988.zip
      ultima5/
        DATA.OVL
        BRIT.DAT
        ...
        upgrade/
          U5THEME.XMI
          ...

Without `ultima5/`, `npm test` stops and says so; `npm run test:nodata`
runs the tests that need no game files. `npm run known` rebuilds the
installer's fingerprints of the known copies from what is here.
