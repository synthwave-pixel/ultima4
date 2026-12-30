import { describe, expect, it } from 'vitest';
import { readNpcs, readTown, readWorld, worldTile, writeNpcs } from '../../src/u4/data/maps.ts';
import { steamFiles, u4Files } from './helpers.ts';

describe('WORLD.MAP', () => {
  const world = readWorld(u4Files().get('WORLD.MAP'));
  it('reads the 8x8 chunks row by row: the places stand where AVATAR.EXE says', () => {
    expect(worldTile(world, 86, 107)).toBe(0x0e); // Castle Britannia
    expect(worldTile(world, 82, 106)).toBe(0x0a); // Britain
    expect(worldTile(world, 240, 73)).toBe(0x09); // Deceit
    expect(worldTile(world, 233, 66)).toBe(0x1e); // the Shrine of Honesty
    expect(worldTile(world, 224, 133)).toBe(0x04); // Moonglow's moongate, on grass
  });
  it('refuses a short map', () => {
    expect(() => readWorld(new Uint8Array(65535))).toThrow(/WORLD.MAP/);
  });
});

describe('towns (.ULT)', () => {
  it("reads Britain's map and its people", () => {
    const { map, npcs } = readTown(u4Files().get('BRITAIN.ULT'));
    expect(map.length).toBe(1024);
    // U4.H struct tNPC: the frame shown (_gtile) at +0x00, what it is (_tile, a walker's even frame) at +0x60.
    expect([npcs.tile[0], npcs.baseTile[0], npcs.x[0], npcs.y[0], npcs.movement[0], npcs.talk[0]]).toEqual([0x23, 0x22, 1, 21, 0, 14]);
    for (let i = 0; i < 32; i++) expect(npcs.tile[i] & ~1).toBe(npcs.baseTile[i] & ~1);
    // The file's 32; past them the chests' slots (slots.ts), none in a file.
    expect([npcs.tile, npcs.baseTile, npcs.talk].every((c) => c.length === 56 && c.slice(32).every((t) => t === 0))).toBe(true);
    expect([...npcs.talk.slice(0, 32)]).toEqual([
      14, 13, 10, 10, 10, 16, 11, 15, 9, 12, 9, 9, 7, 6, 7, 0, 8, 7, 5, 4, 4, 2, 3, 3, 0, 0, 0, 0, 0, 3, 0, 1,
    ]);
  });
  it("writes every town's people back as they were read, in both copies", () => {
    for (const files of [u4Files(), steamFiles()])
      for (const name of files.names().filter((n) => n.endsWith('.ULT'))) {
        const ult = files.get(name);
        expect(writeNpcs(readNpcs(ult, 0x400)), name).toEqual(ult.subarray(0x400));
      }
  });
  it('refuses a short town', () => {
    expect(() => readTown(new Uint8Array(1279))).toThrow(/ULT/);
  });
});
