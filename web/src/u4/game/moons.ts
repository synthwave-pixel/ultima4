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

  /**
   * The moons as a saved party has them. The counters are not saved, only their phases; and Felucca's keeps pace at
   * three times Trammel's, so their offset settles which gates each gate opens onto - the PC began both at 0 at every
   * load (U4_ANIM.C), so a gate's three never changed and the full moons (Spirituality's shrine) always came round.
   * Taken from the phases alone (each counter at its phase's start), a reload could set them apart so that they never
   * did again (the pilot's find, plan 12c). So Felucca's counter is three times Trammel's, as the PC's offset, and
   * Trammel's put as far into its phase (up to two of Felucca's) as the saved phases need; past that (a save made
   * otherwise), Felucca's phase is the one the pace gives. A gate opened mid-phase is placed and open at once.
   */
  constructor(p?: Pick<Party, 'trammel' | 'felucca'>, gates?: readonly [number, number][]) {
    if (!p) return;
    const t0 = (p.trammel & 7) << 5;
    let into = 0;
    // Trammel's counter steps by two: an odd one would never meet 0 or 0x1e again, and the gate would never move.
    for (let r = 0; r < 0x1e; r += 2)
      if (((3 * (t0 + r)) & 0xff) >> 5 === (p.felucca & 7)) {
        into = r;
        break;
      }
    this.trammel = t0 + into;
    this.felucca = (3 * this.trammel) & 0xff;
    if (into && gates) {
      this.placeGate(gates);
      this.gateTile = GATE_OPEN;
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

  /** The moons as they stand, to step ahead of them (camp.ts: the turns till a phase, or a gate). */
  copy(): Moons {
    return Object.assign(Object.create(Moons.prototype) as Moons, this);
  }

  /** C_3A80: a step; the party's phases kept with it. */
  step(p: Pick<Party, 'trammel' | 'felucca'>, gates: readonly [number, number][]): void {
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
