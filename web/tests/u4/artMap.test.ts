import { describe, expect, it } from 'vitest';
import { ORIGINALS, OUTDOORS, STRUCTURE } from '../../src/ui/originals.ts';
import { ART_MAP, ASHORE, parseArtMap, parseArtRows, standIns, type ArtRow } from '../../src/u4/ui/artMap.ts';

/**
 * The Ultima IV-to-art map (u4/ui/artMap.ts, docs/u4-remastered-audit.md section 2): a row for each of Ultima IV's 256
 * tiles, each naming where its Remastered art comes from. No game file is read.
 */

const row = (t: number): ArtRow => ART_MAP[t];
const u5 = (t: number): number => {
  const s = row(t).source;
  if (s.kind !== 'u5') throw new Error(`0x${t.toString(16)} is ${s.kind}`);
  return s.tile;
};

describe('the Ultima IV-to-art map', () => {
  it('has a row for each of the 256 tiles, in order, each named and noted', () => {
    expect(ART_MAP).toHaveLength(256);
    ART_MAP.forEach((r, i) => {
      expect(r.u4).toBe(i);
      expect(r.name.trim(), `0x${i.toString(16)}`).not.toBe('');
      expect(r.note.trim(), `0x${i.toString(16)}`).not.toBe('');
    });
  });

  it("points only at Ultima V's tiles, and at the sheet only where the sheet draws its own", () => {
    for (const r of ART_MAP) {
      if (r.source.kind === 'u5') expect(r.source.tile).toBeLessThan(0x200);
      if (r.source.kind === 'sheet') {
        expect([0x44, 0x45]).toContain(r.source.tile);
        for (const set of [ORIGINALS, OUTDOORS, STRUCTURE]) expect(set.has(r.source.tile)).toBe(false);
      }
    }
  });

  it("gives each four-frame creature Ultima V's four frames of one figure in order, or four new", () => {
    for (let t = 0x90; t < 0x100; t += 4) {
      const kinds = [0, 1, 2, 3].map((f) => row(t + f).source.kind);
      if (kinds.every((k) => k === 'new')) continue;
      const first = u5(t);
      expect(first & 3, `0x${t.toString(16)}`).toBe(0);
      expect([0, 1, 2, 3].map((f) => u5(t + f))).toEqual([0, 1, 2, 3].map((f) => first + f));
    }
  });

  it("gives each two-frame figure two different frames of one Ultima V figure, or of one of Ultima IV's own, or two new", () => {
    const pairs = [0x20, 0x50, 0x84].flatMap((from) => Array.from({ length: (from === 0x84 ? 12 : 16) / 2 }, (_, k) => from + k * 2));
    for (const t of pairs) {
      if (row(t).source.kind === 'new') {
        expect(row(t + 1).source.kind).toBe('new');
        continue;
      }
      const [s, n] = [row(t).source, row(t + 1).source];
      if (s.kind === 'figure') {
        expect(n).toEqual({ kind: 'figure', name: s.name, frame: s.frame + 1 });
        continue;
      }
      const [a, b] = [u5(t), u5(t + 1)];
      expect(a, `0x${t.toString(16)}`).not.toBe(b);
      expect(a & ~3).toBe(b & ~3);
    }
  });

  it("raises Ultima V's moongate a quarter at a time", () => {
    expect([0x40, 0x41, 0x42, 0x43].map((t) => row(t).source)).toEqual([4, 8, 12, 16].map((rows) => ({ kind: 'u5', tile: 0xdc, rows })));
  });

  it('letters the signs A to Z on their plates, the plain board and its ends new art (plan 8f)', () => {
    for (let k = 0; k < 26; k++)
      expect(row(0x60 + k).source).toEqual({ kind: 'plate', glyph: String.fromCharCode(65 + k), left: false, right: false });
    for (const t of [0x7a, 0x7b, 0x7c, 0x7d]) expect(row(t).source).toEqual({ kind: 'new' });
  });

  it("draws the classes as their trade's Ultima V figure (decision 2(a)), the three Ultima V lacks as their own, the paladin in a copy of the Avatar's serpent shield (the owner's, 2026-12-07)", () => {
    expect([0x20, 0x22, 0x24, 0x2e].map((t) => u5(t) & ~3)).toEqual([0x140, 0x144, 0x148, 0x150]);
    expect([0x26, 0x28, 0x2a, 0x2c].map((t) => row(t).source)).toEqual(
      // Each from the frame its Ultima V figure's map tiles start at: the bard's first, the townsman's second, the fighter's third.
      [
        ['druid', 1],
        ['tinker', 2],
        ['paladin', 3],
        ['ranger', 3],
      ].map(([name, frame]) => ({ kind: 'figure', name, frame })),
    );
  });

  it("stands the player's own tile in, or new art, only where Ultima V has no art or a ruling says so (decision 1, plan 8f)", () => {
    const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);
    // docs/u4-remastered-audit.md section 2: the tiles it found no Ultima V art for (new art, or the u3 atlases'):
    // the balloon; the druid, tinker, paladin and ranger; the hull's ends, the wheel, the ankh; the altar; the bull;
    // the nixie and twister; the rogue, cyclops, wisp, liche, lava lizard, zorn, hydra and balron.
    const noArt = [
      0x18,
      ...range(0x26, 0x2d),
      ...range(0x31, 0x34),
      0x36,
      0x3d,
      0x4a,
      0x5c,
      0x5d,
      0x84,
      0x85,
      0x8e,
      0x8f,
      ...range(0xc8, 0xcb),
      ...range(0xd8, 0xdf),
      ...range(0xe4, 0xef),
      ...range(0xf4, 0xf7),
      ...range(0xfc, 0xff),
    ];
    // Plan 8c's rulings: the bridge's two rails and the hull side (no Ultima V piece draws them), the phantom (Ultima V's
    // other ghost is the trapped souls', in raw colours). Plan 8f's: Lord British's castle (Ultima V's is three by two,
    // its lower row the towers cut), the board (the signs' blank squares, the tables, the throne: 8d review's ruling).
    // The owner's (2026-11-22): the shallows, which no ship sails, lighter than Ultima V's (its 0x03 is its water's waves
    // on black but for a few light cyan specks), drawn in that tile's place. The owner's (2026-12-07): the missile,
    // Ultima V's small ball centred (its own sits low and right).
    const ruled = [0x19, 0x1a, 0x48, ...range(0xbc, 0xbf), 0x0d, 0x0e, 0x0f, ...range(0x7a, 0x7d), 0x02, 0x4d];
    for (const r of ART_MAP)
      if (r.source.kind === 'own' || r.source.kind === 'new')
        expect([...noArt, ...ruled], `0x${r.u4.toString(16)} ${r.name}`).toContain(r.u4);
  });

  it("gives back the stand-ins the new art replaced: each `new` row the player's own, or the Ultima V tile it is drawn in place of, the rest as they are", () => {
    const old = standIns();
    expect(old).toHaveLength(256);
    old.forEach((r, i) => {
      const s = ART_MAP[i].source;
      if (s.kind === 'new') expect(r).toEqual({ ...ART_MAP[i], source: s.at === undefined ? { kind: 'own' } : { kind: 'u5', tile: s.at } });
      else expect(r).toBe(ART_MAP[i]);
    });
  });

  it("points a `u5` row only at a tile Remastered draws from the original (originals.ts's sets), never one it leaves blank", () => {
    for (const r of ART_MAP)
      if (r.source.kind === 'u5') {
        const t = r.source.tile;
        expect(ORIGINALS.has(t) || OUTDOORS.has(t) || STRUCTURE.has(t), `0x${r.u4.toString(16)} ${r.name}: u5 ${t.toString(16)}`).toBe(
          true,
        );
      }
  });

  it('marks the rows still to judge by a note beginning "check:"', () => {
    for (const r of ART_MAP) expect(r.check).toBe(r.note.startsWith('check:'));
  });
});

describe('the map read from its text', () => {
  const line = (n: number, rest: string): string => `${n.toString(16).toUpperCase().padStart(2, '0')}  ${rest}`;
  it('reads a row of each kind', () => {
    const rows = parseArtMap(
      [
        '# a comment',
        '',
        line(0, 'deep water  u5 01  the same'),
        line(1, 'gate  u5 dc /8  risen'),
        line(2, 'floor  sheet 45  the sheet'),
        line(3, 'balloon  own  none'),
        line(4, 'hydra  new  to draw'),
        line(5, 'sign  plate []  both ends'),
        line(6, 'shallows  new at 03  in its place'),
      ].join('\n'),
    );
    expect(rows.map((r) => r.source)).toEqual([
      { kind: 'u5', tile: 1 },
      { kind: 'u5', tile: 0xdc, rows: 8 },
      { kind: 'sheet', tile: 0x45 },
      { kind: 'own' },
      { kind: 'new' },
      { kind: 'plate', glyph: '', left: true, right: true },
      { kind: 'new', at: 3 },
    ]);
    expect(rows[0]).toMatchObject({ u4: 0, name: 'deep water', note: 'the same', check: false });
  });

  it('throws naming the line of a row it cannot read', () => {
    expect(() => parseArtMap(line(0, 'water  u6 01  no such source'))).toThrow(/line 1/);
    expect(() => parseArtMap([line(0, 'a  own  x'), line(2, 'b  own  out of order')].join('\n'))).toThrow(/line 2/);
    expect(() => parseArtMap(line(0, 'water  u5 01'))).toThrow(/line 1/);
  });
});

describe('the hull pieces ashore (2026-11-23: the ankh\u2019s dais, Jhelom\u2019s pool, the Abyss\u2019s rooms)', () => {
  it("draws the hull's ends and side away from a ship as Ultima V's stone round its water, and its white stone", () => {
    const by = new Map(ASHORE.map((r) => [r.u4, r.source]));
    expect([...by.keys()].sort((a, b) => a - b)).toEqual([0x31, 0x32, 0x33, 0x34, 0x48]);
    expect(by.get(0x31)).toEqual({ kind: 'u5', tile: 0xe7 });
    expect(by.get(0x32)).toEqual({ kind: 'u5', tile: 0xe6 });
    expect(by.get(0x33)).toEqual({ kind: 'u5', tile: 0xe4 });
    expect(by.get(0x34)).toEqual({ kind: 'u5', tile: 0xe5 });
    expect(by.get(0x48)).toEqual({ kind: 'u5', tile: 0xfe, original: true }); // Ultima V's own white, not Remastered's bricks
    for (const r of ASHORE) expect(r.name, ART_MAP[r.u4].name).toBe(ART_MAP[r.u4].name);
  });

  it('reads rows in any order, but not a line it cannot read', () => {
    expect(parseArtRows('48  hull side  sheet fe  x\n31  hull end 1  u5 e7  y').map((r) => r.u4)).toEqual([0x48, 0x31]);
    expect(() => parseArtRows('48  hull side  u6 fe  x')).toThrow(/line 1/);
  });
});
