import { describe, expect, it } from 'vitest';
import { ORIGINALS, OUTDOORS, STRUCTURE } from '../../src/ui/originals.ts';
import { ART_MAP, parseArtMap, standIns, type ArtRow } from '../../src/u4/ui/artMap.ts';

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

  it("gives each two-frame figure two different frames of one Ultima V figure, or two new", () => {
    const pairs = [0x20, 0x50, 0x84].flatMap((from) => Array.from({ length: (from === 0x84 ? 12 : 16) / 2 }, (_, k) => from + k * 2));
    for (const t of pairs) {
      if (row(t).source.kind === 'new') {
        expect(row(t + 1).source.kind).toBe('new');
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

  it("draws the classes as their trade's Ultima V figure (decision 2(a))", () => {
    expect([0x20, 0x22, 0x24, 0x26, 0x28, 0x2a, 0x2c, 0x2e].map((t) => u5(t) & ~3)).toEqual([
      0x140, 0x144, 0x148, 0x14c, 0x14c, 0x14c, 0x14c, 0x150,
    ]);
  });

  it("stands the player's own tile in only where Ultima V has no art, or where a ruling says so (decision 1(a))", () => {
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
    const ruled = [0x19, 0x1a, 0x48, ...range(0xbc, 0xbf), 0x0d, 0x0e, 0x0f, ...range(0x7a, 0x7d)];
    for (const r of ART_MAP)
      if (r.source.kind === 'own' || r.source.kind === 'new')
        expect([...noArt, ...ruled], `0x${r.u4.toString(16)} ${r.name}`).toContain(r.u4);
  });

  it('has new art wherever it had a stand-in, and for the castle and the boards (the owner, 2026-11-19)', () => {
    const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);
    const stood = [
      0x18,
      0x19,
      0x1a,
      ...range(0x31, 0x34),
      0x36,
      0x3d,
      0x48,
      0x4a,
      0x5c,
      0x5d,
      0x84,
      0x85,
      0x8e,
      0x8f,
      ...range(0xbc, 0xbf),
      ...range(0xc8, 0xcb),
      ...range(0xd8, 0xdf),
      ...range(0xe4, 0xef),
      ...range(0xf4, 0xf7),
      ...range(0xfc, 0xff),
    ];
    expect(stood).toHaveLength(53);
    const fresh = ART_MAP.filter((r) => r.source.kind === 'new').map((r) => r.u4);
    expect(fresh).toEqual([0x0d, 0x0e, 0x0f, ...stood, ...range(0x7a, 0x7d)].sort((a, b) => a - b));
    expect(ART_MAP.filter((r) => r.source.kind === 'own')).toEqual([]);
  });

  it("gives back the stand-ins the new art replaced: each `new` row the player's own, the rest as they are", () => {
    const old = standIns();
    expect(old).toHaveLength(256);
    old.forEach((r, i) => {
      if (ART_MAP[i].source.kind === 'new') expect(r).toEqual({ ...ART_MAP[i], source: { kind: 'own' } });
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
      ].join('\n'),
    );
    expect(rows.map((r) => r.source)).toEqual([
      { kind: 'u5', tile: 1 },
      { kind: 'u5', tile: 0xdc, rows: 8 },
      { kind: 'sheet', tile: 0x45 },
      { kind: 'own' },
      { kind: 'new' },
      { kind: 'plate', glyph: '', left: true, right: true },
    ]);
    expect(rows[0]).toMatchObject({ u4: 0, name: 'deep water', note: 'the same', check: false });
  });

  it('throws naming the line of a row it cannot read', () => {
    expect(() => parseArtMap(line(0, 'water  u6 01  no such source'))).toThrow(/line 1/);
    expect(() => parseArtMap([line(0, 'a  own  x'), line(2, 'b  own  out of order')].join('\n'))).toThrow(/line 2/);
    expect(() => parseArtMap(line(0, 'water  u5 01'))).toThrow(/line 1/);
  });
});
