/**
 * What each dungeon calls for (dungeonSpells.ts, the owner's after 12e), read from its .DNG as the game reads it: Dispel
 * where an energy field bars the way to a goal, Negate where a Reaper or a Balron waits in a room, Tremor where a ghost
 * or a zorn does (they walk into rock no blow reaches), Undead where the undead do - and the journal's Dungeons page
 * saying so.
 */

import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { GameFiles } from '../../src/data/files.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { readDungeon } from '../../src/u4/data/dungeons.ts';
import { roomNumber } from '../../src/u4/game/battle.ts';
import { DUNGEON_FILES } from '../../src/u4/game/dungeon.ts';
import { dungeonSpells, type CalledSpell } from '../../src/u4/game/dungeonSpells.ts';
import { journalTop } from '../../src/u4/game/journalPages.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { data, memoryStore, party } from './magicHelpers.ts';

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);

const DECEIT = 17;
const ABYSS = 24;
const UNDEAD = [0x9c, 0xbc, 0xc4, 0xe4];
const ORC = 0xc0;
const ZORN = 0xec;
const LEVELS = 8 * 64;

/** A copy of the player's files with one dungeon's file changed by `edit`. */
function edited(place: number, edit: (dng: Uint8Array) => void): GameFiles {
  const files = new GameFiles(data.files.names().map((n) => [n, data.files.get(n)]));
  const name = `${DUNGEON_FILES[place - 17]}.DNG`;
  const dng = files.get(name).slice();
  edit(dng);
  files.set(name, dng);
  return files;
}

/** The rooms the levels' cells name (each room's offset in the file). */
function roomsOf(place: number, dng: Uint8Array): number[] {
  const d = readDungeon(dng);
  const out = new Set<number>();
  for (let z = 0; z < 8; z++) for (const c of d.levels[z]) if (c >> 4 === 0xd) out.add(roomNumber(place, z, c));
  return [...out].map((r) => LEVELS + r * 0x100);
}

describe('what each dungeon calls for, from its files (dungeonSpells.ts)', () => {
  it('finds each dungeon’s spells as its files give them', () => {
    const lists = Array.from({ length: 8 }, (_, i) => dungeonSpells(data.files, 17 + i));
    expect(lists).toEqual(EXPECTED);
  });

  it('bites: fields made floor take Dispel away, a zorn in a room brings Tremor, the undead made orcs take Undead', () => {
    const withDispel = EXPECTED.findIndex((l) => l.includes('dispel')) + 17;
    const floored = edited(withDispel, (dng) => {
      for (let i = 0; i < LEVELS; i++) if (dng[i] === 0xa1) dng[i] = 0x00;
      for (let i = LEVELS; i < dng.length; i++) if ((i & 0xff) >= 0x80 && dng[i] === 0x45) dng[i] = 0x16;
    });
    expect(dungeonSpells(floored, withDispel)).not.toContain('dispel');
    const noTremor = EXPECTED.findIndex((l) => !l.includes('tremor')) + 17;
    const zorned = edited(noTremor, (dng) => {
      for (const r of roomsOf(noTremor, dng)) dng[r + 0x10] = ZORN;
    });
    expect(dungeonSpells(zorned, noTremor)).toContain('tremor');
    const unhaunted = edited(DECEIT, (dng) => {
      for (const r of roomsOf(DECEIT, dng)) for (let k = 0; k < 16; k++) if (UNDEAD.includes(dng[r + 0x10 + k])) dng[r + 0x10 + k] = ORC;
    });
    expect(dungeonSpells(unhaunted, DECEIT)).not.toContain('undead');
    expect(dungeonSpells(data.files, DECEIT)).toContain('undead');
  });

  it('names them on the journal’s Dungeons page by the files’ spell names, the ways in kept, the Abyss’s Heal too', () => {
    const { g } = party(1);
    const names: Record<CalledSpell, string> = {
      dispel: data.exe.spellNames[3],
      negate: data.exe.spellNames[13],
      tremor: data.exe.spellNames[19],
      undead: data.exe.spellNames[20],
    };
    const dungeons = journalTop(g).find((l) => l.label.startsWith('Dungeons'))!.open!.lines;
    dungeons.forEach((line, i) => {
      const want = dungeonSpells(data.files, 17 + i);
      for (const spell of Object.keys(names) as CalledSpell[])
        expect(line.hint.includes(names[spell]), `${line.label}: ${spell}`).toBe(want.includes(spell));
    });
    const abyss = dungeons[ABYSS - 17].hint;
    expect(abyss).toMatch(/pirate ships lie in wait/);
    expect(abyss).toContain(data.exe.spellNames[7]); // Heal
  });
});

/**
 * Each dungeon's list, Deceit to the Abyss, as found from the files (checked by hand against the rooms' foes: Deceit
 * has no ghost or zorn, Covetous no Reaper or Balron; Destard and Covetous no energy field in a corridor, Covetous's
 * barring in its rooms; Despise, Wrong, Shame and Hythloth corridors' fields, Shame's off every way to a goal).
 */
const EXPECTED: CalledSpell[][] = [
  ['dispel', 'negate', 'undead'], // Deceit
  ['dispel', 'negate', 'tremor', 'undead'], // Despise
  ['negate', 'tremor', 'undead'], // Destard
  ['dispel', 'negate', 'tremor', 'undead'], // Wrong
  ['dispel', 'tremor', 'undead'], // Covetous
  ['negate', 'tremor', 'undead'], // Shame
  ['dispel', 'negate', 'tremor', 'undead'], // Hythloth
  ['dispel', 'negate', 'tremor', 'undead'], // the Abyss
];
