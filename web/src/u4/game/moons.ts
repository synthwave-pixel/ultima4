/**
 * moons.ts
 *
 * Trammel and Felucca, and the moongate they open (U4_ANIM.C C_3A80, C_3A4F): three counters stepped each time the
 * game's clock calls - a quarter step, then Trammel two of 32 to a phase and Felucca six. The gate stands where
 * Trammel's phase says (AVATAR.EXE's moongates), opening through its four tiles (0x40-0x43) as Trammel comes into a
 * phase and closing as it goes out of one; open (0x43), it takes the party to the gate Felucca's phase names.
 *
 * The PC game called this from its clock, so the moons went on while it waited for a key; here they step once a
 * turn (the plan's choice: the same moongates at any frame rate, as the Apple II's moons go by moves). The counters
 * are the game's own, at its fastest machine's pace (speed_info 1: every call a step).
 */

import type { Party } from '../state/party.ts';

/** The gate fully open: the tile a party walks into to go through (C_2A91). */
export const GATE_OPEN = 0x43;

export class Moons {
  /** D_1664: the quarter steps (two bits, 0xc0). */
  private quarter = 0;
  /** D_1665, D_1666: Trammel's and Felucca's counters, a phase each 32. */
  private trammel = 0;
  private felucca = 0;
  /** D_9141: the gate's tile, 0 before one has opened. */
  gateTile = 0;
  /** D_9445, D_9448: where it stands. */
  gateX = 0;
  gateY = 0;

  /** The moons as a saved party has them (the counters' fractions are not saved: each begins its phase). */
  constructor(p?: Pick<Party, 'trammel' | 'felucca'>) {
    if (p) {
      this.trammel = (p.trammel & 7) << 5;
      this.felucca = (p.felucca & 7) << 5;
    }
  }

  get trammelPhase(): number {
    return this.trammel >> 5;
  }
  get feluccaPhase(): number {
    return this.felucca >> 5;
  }

  /** C_3A4F: the gate at Trammel's place; the opening's quarter (0-3). */
  private placeGate(gates: readonly [number, number][]): number {
    [this.gateX, this.gateY] = gates[this.trammelPhase];
    return this.quarter >> 6;
  }

  /** C_3A80: a step; the party's phases kept with it. */
  step(p: Party, gates: readonly [number, number][]): void {
    this.quarter = (this.quarter + 0x40) & 0xff;
    if (this.quarter === 0) {
      this.trammel = (this.trammel + 2) & 0xff;
      this.felucca = (this.felucca + 6) & 0xff;
    }
    p.trammel = this.trammelPhase;
    p.felucca = this.feluccaPhase;
    if ((this.trammel & 0x1f) === 0) this.gateTile = this.placeGate(gates) + 0x40;
    else if ((this.trammel & 0x1f) === 0x1e) this.gateTile = (this.placeGate(gates) ^ 3) + 0x40;
  }

  /** The moons' glyphs in the top border (C_3A80): CHARSET's 0x14-0x1b, a phase each. */
  glyphs(): [number, number] {
    return [((this.trammelPhase - 1) & 7) + 0x14, ((this.feluccaPhase - 1) & 7) + 0x14];
  }
}
