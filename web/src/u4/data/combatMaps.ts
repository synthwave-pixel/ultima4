/**
 * combatMaps.ts
 *
 * The battlefields (.CON, 192 bytes; U4.H struct tCombat, loaded beside C_7D50 in U4_COMBC.C): where the 16 foes
 * and the 8 of the party start, and the 11x11 field. GRASS.CON and the rest are chosen by the ground fought on;
 * DNG0-6.CON in the dungeons, INN.CON and CAMP.CON for the night's ambushes. SHRINE.CON is only the field, at its
 * start (C_E72C, U4_SHRIN.C).
 */

export interface CombatMap {
  foeX: Uint8Array;
  foeY: Uint8Array;
  partyX: Uint8Array;
  partyY: Uint8Array;
  /** 11x11 tiles, row by row. */
  map: Uint8Array;
}

const SIZE = 192;
const FIELD = 11 * 11;

export function readCombatMap(data: Uint8Array): CombatMap {
  if (data.length !== SIZE) throw new Error(`CON: ${data.length} bytes, expected ${SIZE}`);
  return {
    foeX: data.slice(0x00, 0x10),
    foeY: data.slice(0x10, 0x20),
    partyX: data.slice(0x20, 0x28),
    partyY: data.slice(0x28, 0x30),
    map: data.slice(0x40, 0x40 + FIELD),
  };
}

/** SHRINE.CON's field. */
export function readShrineMap(data: Uint8Array): Uint8Array {
  if (data.length < FIELD) throw new Error(`SHRINE.CON: ${data.length} bytes, expected at least ${FIELD}`);
  return data.slice(0, FIELD);
}
