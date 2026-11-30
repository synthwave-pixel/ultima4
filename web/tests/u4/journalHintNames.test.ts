import { describe, expect, it } from 'vitest';
import { GameFiles } from '../../src/data/files.ts';
import { U4Game } from '../../src/u4/game/game.ts';
import {
  MANTRA_TELLERS,
  runeHint,
  RUNE_TELLERS,
  syllableHint,
  SYLLABLE_KEEPERS,
  thingHint,
  teller,
  type Teller,
} from '../../src/u4/game/journalHints.ts';
import { PLACE_FILES } from '../../src/u4/game/town.ts';
import { FakePlatform } from '../helpers.ts';
import { data } from './magicHelpers.ts';

const ENTRY = 0x120;

/** A game whose conversation record `[place, record]` has its name end in a full stop, as some townsfolk's do ("a poor beggar."). */
function withDottedName(places: readonly Teller[]): U4Game {
  const files = new GameFiles(data.files.names().map((n): [string, Uint8Array] => [n, data.files.get(n)]));
  for (const [place, record] of places) {
    const file = `${PLACE_FILES[place - 1]}.TLK`;
    const bytes = Uint8Array.from(files.get(file));
    const at = (record - 1) * ENTRY;
    let end = at + 3;
    while (bytes[end] !== 0) end++;
    bytes.copyWithin(end + 1, end, at + ENTRY - 1); // shift the rest of the entry (its padding) one byte on
    bytes[end] = '.'.charCodeAt(0);
    files.set(file, bytes);
  }
  return new U4Game({ ...data, files }, new FakePlatform());
}

describe("journal hints name their teller without the record's trailing full stop", () => {
  it('reads "<Name> of <place>", never "<Name>. of <place>"', () => {
    const tellers = [MANTRA_TELLERS[0], RUNE_TELLERS[0], SYLLABLE_KEEPERS[0]];
    const g = withDottedName(tellers);
    expect(teller(g, tellers[0]).name).toMatch(/\.$/); // the record does end in a full stop
    for (const text of [thingHint(g, MANTRA_TELLERS[0]), runeHint(g, 0), syllableHint(g, 0)]) {
      expect(text).not.toMatch(/\.\s+of /);
      expect(text).toMatch(/[A-Z][a-z]+ of /);
    }
  });
});
