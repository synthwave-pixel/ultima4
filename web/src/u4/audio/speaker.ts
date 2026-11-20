/**
 * speaker.ts (Ultima IV)
 *
 * 1985's PC speaker sounds, rendered as the port's own code (facts of the routines' loop counts, nothing read from the
 * player's files at run time): AVATAR.EXE's thirteen routines (U4_SOUND.ASM's `sound(n, x)`, the Apple II's numbers),
 * the screen shake's clicks (the drivers' Gra_03/Gra_04) and the title's dissolve (TITLE.EXE's GR_B_EGA), as DOSBox
 * runs them at its default speed (docs/u4-sound-audit.md 2.1). For Upgrade (2001), and softened where a suite has no
 * sound of its own (ui/sound.ts GameEffects).
 *
 * Every routine switches the speaker itself (port 61h's bit 1, the PIT's gate off) in a busy loop, so each is run
 * here as its instructions ran: a count of instructions (DOSBox's normal core takes one a cycle, 3000 a millisecond),
 * the speaker's level noted at each OUT. The loops are paced by `speed_info`, the count LOW.ASM takes at start-up: its
 * ten-instruction calibration loop counted through one timer tick (54.9 ms), divided by 1000 - 16 at that speed (one
 * more under CGA, U4_INIT.C:123; the EGA and the Upgrade's VGA take none). The switching is then sounded through
 * Ultima V's cone (audio/speaker.ts renderRuns): the steady part removed, the top softened.
 *
 * Where 1985 called a routine that takes no argument (0-8, 11, 12) several times in a row - a step's two clicks, an
 * orb's three hurts - the port's argument is how many times (the port's, not 1985's: sound() passes none).
 */

import { CYCLES_PER_MS, renderRuns } from '../../audio/speaker.ts';

/**
 * One of 1985's speaker sounds: a routine of U4_SOUND.ASM's table (0-12: footstep, blocked, what, cannon, player
 * attack, foe attack, damage, firewalk, alert, spell effect, cast, drown, twister) with its argument - where `arg` is
 * absent, the call's own (soundMap.ts) - or the screen shake's clicks, or the title's dissolve.
 */
export type SpeakerSound = { routine: number; arg?: number } | 'shake' | 'dissolve';

/** LOW.ASM's count at DOSBox's speed: (3000 a ms × 54.925 ms) / 10 instructions / 1000. */
export const SPEED_INFO = Math.floor((CYCLES_PER_MS * 54.925) / 10 / 1000);
const S = SPEED_INFO;
const RATE = 44100;
/** The cone settling after the speaker is put back at rest (s): a click's own sound is mostly this. */
const SETTLE = 0.01;
/**
 * Between one step's clicks (instructions): the command's click (U4_MAP.C:372) and the step's (:339) have a line
 * printed between ("North"), the fight's two (U4_COMBB.C:178, 195) the field's checks - about 3 ms (an estimate: the
 * printing's cost is the drivers', not decompiled).
 */
const CLICK_GAP = 3 * CYCLES_PER_MS;

/** A speaker run: its level (0 or 1) at each OUT that changed it, by instructions since the routine began. */
class Speaker {
  t = 0;
  level: 0 | 1 = 0;
  readonly edges: { at: number; level: 0 | 1 }[] = [];
  /** `n` instructions. */
  run(n: number): void {
    this.t += n;
  }
  /** A busy loop of `per` instructions a pass, `count` passes (a count of 0 runs 65536: the DEC comes first). */
  loop(count: number, per: number): void {
    this.t += per * (count & 0xffff || 0x10000);
  }
  /** OUT 61h with bit 1 at `level`. */
  out(level: number): void {
    this.t += 1;
    const l = (level & 1) as 0 | 1;
    if (l !== this.level) this.edges.push({ at: this.t, level: l });
    this.level = l;
  }
}

// --- The generators the routines draw from, running on across calls as 1985's did. ---

/** UTIL2.ASM's seed_128, seeded (LOW.ASM) from the clock and the date: here 12:00 on 16 September 1985. */
const seed128 = Uint8Array.from([0, 0, 0, 12, 0x10, 0x09, 0xc1, 0x07, 0, 0, 0, 12, 0x10, 0x09, 0xc1, 0x07]);
/** u_rand_a: its sixteen bytes summed down with carry, then counted up; its cost with the CALL, 68 instructions. */
function uRandA(): number {
  let al = seed128[15];
  let c = 0;
  for (let di = 14; di >= 1; di--) {
    const sum = al + seed128[di] + c;
    c = sum > 0xff ? 1 : 0;
    al = sum & 0xff;
    seed128[di] = al;
  }
  seed128[0] = (seed128[0] + al + c) & 0xff;
  for (let di = 15; di >= 0; di--) {
    seed128[di] = (seed128[di] + 1) & 0xff;
    if (seed128[di] !== 0) break;
  }
  return seed128[0];
}
const RAND_COST = 68;

/** The drivers' `random` (CGA_DRV.ASM, its seed C_0036 12h,34h,56h,78h); 12 instructions with the CALL. */
const driverSeed = [0x12, 0x34, 0x56, 0x78];
function driverRandom(): number {
  const s = driverSeed;
  let al = (s[3] + s[2]) & 0xff; // CF clear from the CMP before the call
  s[2] = al;
  s[1] ^= al;
  al = (s[1] + s[0]) & 0xff; // the XOR cleared CF
  al = ((al >> 1) | (al << 7)) & 0xff;
  s[0] = s[3] = al;
  return al;
}

/** GR_B_EGA's pair (TITLE.EXE's D_03CC, D_03CD: 0x35, 0x9B). */
const dissolveSeed = [0x35, 0x9b];

// --- The routines (U4_SOUND.ASM), each as its instructions run. ---

/** C_1D69, the footstep: one pulse of 50 loops. */
function footstep(sp: Speaker): void {
  sp.run(4); // IN, MOV AH, AND, XOR
  sp.out(1);
  sp.run(1); // MOV DI,32h
  sp.loop(0x32, 2); // DEC DI, JNZ
  sp.run(1); // XOR
  sp.out(0);
  sp.run(1); // MOV AL,AH
  sp.out(0); // restored
}

/** sound_1 (C_1D82), Blocked! and TITLE.EXE's beep: 16 half-waves of 0xCA × speed_info loops of six. */
function blocked(sp: Speaker): void {
  sp.run(7); // MOV AX, MUL, MOV DX, IN, MOV AH, AND, MOV CX
  let al = 0;
  for (let cx = 0x10; cx > 0; cx--) {
    sp.out(al);
    al ^= 1;
    sp.run(2); // XOR, MOV BX
    sp.loop(0xca * S, 6); // DEC, PUSHF, PUSH, POP, POPF, JNZ
    sp.run(1); // LOOP
  }
  sp.run(1);
  sp.out(0);
}

/** C_1DA8, What?: 48 half-waves of 0xE0 × speed_info loops, then sound_1. */
function what(sp: Speaker): void {
  sp.run(7);
  let al = 0;
  for (let cx = 0x30; cx > 0; cx--) {
    sp.out(al);
    al ^= 1;
    sp.run(2);
    sp.loop(0xe0 * S, 2); // DEC BX, JNZ
    sp.run(1);
  }
  sp.run(1);
  sp.out(0);
  sp.run(1); // CALL
  blocked(sp);
  sp.run(1); // RET
}

/**
 * A sweep of half-waves, one each for BL from `from` on by `dir` till `stop` says (C_1EB3, C_1EFD, C_1F22, C_1F4A):
 * each OUT, then `before` instructions, a wait of `per` a loop over the count `count(BL)`, then `after`.
 */
function sweep(
  sp: Speaker,
  from: number,
  dir: 1 | -1,
  more: (bl: number) => boolean,
  count: (bl: number) => number,
  per: number,
  before: number,
  last: () => void,
): void {
  sp.run(4); // IN, PUSH/MOV, AND, MOV BL
  let al = 0;
  let bl = from;
  do {
    sp.out(al);
    al ^= 1;
    sp.run(before);
    sp.loop(count(bl), per);
    bl = (bl + dir) & 0xff;
    sp.run(2); // INC/DEC BL, JNZ/JS
  } while (more(bl));
  last();
}

/** C_1EB3, the cannon: BL 5 up to 255, (speed_info × BL) / 2 loops of four - from 9 kHz down. */
function cannon(sp: Speaker): void {
  sweep(
    sp,
    5,
    1,
    (bl) => bl !== 0,
    (bl) => (S * bl) >> 1,
    4,
    8,
    () => (sp.run(1), sp.out(0)),
  );
}

/** C_1EFD, the party's attack: BL from 0 (65536 loops: the count is 0), then 255 down to 128 - up 184 to 366 Hz. */
function playerAttack(sp: Speaker): void {
  sweep(
    sp,
    0,
    -1,
    (bl) => (bl & 0x80) !== 0,
    (bl) => ((S * bl) & 0xffff) >> 1,
    4,
    8,
    () => (sp.run(1), sp.out(0)),
  );
}

/** C_1F4A, a foe's attack: BL 128 up to 255, loops of six - down 244 to 122 Hz. */
function foeAttack(sp: Speaker): void {
  sweep(
    sp,
    0x80,
    1,
    (bl) => bl !== 0,
    (bl) => (S * bl) >> 1,
    6,
    8,
    () => (sp.run(1), sp.out(0)),
  );
}

/** C_1F22, the alert: BL 128 down to 1, the count rounded - up from 366 Hz past hearing. */
function alert(sp: Speaker): void {
  sweep(
    sp,
    0x80,
    -1,
    (bl) => bl !== 0,
    (bl) => (S * bl + 1) >> 1,
    4,
    9,
    () => (sp.run(1), sp.out(0)),
  );
}

/** C_1E7F, damage: 255 half-waves of a random 3 × (1-127, odd) × speed_info / 4 single-instruction loops. */
function damage(sp: Speaker): void {
  sp.run(4);
  let al = 0;
  for (let bh = 0xff; bh > 0; bh--) {
    sp.run(1 + RAND_COST + 13); // PUSH, CALL u_rand_a, AND, OR, MOV AH, MOV CX, SHL, ADD, MOV AX, MUL, MOV CX, SHR, SHR, OR, POP
    const r = (uRandA() & 0x7f) | 1;
    sp.loop((((S * 3 * r) & 0xffff) >> 2) | 1, 1); // LOOP
    sp.out(al);
    al ^= 1;
    sp.run(3); // XOR, DEC BH, JNZ
  }
  sp.run(1);
  sp.out(0);
}

/** C_1E53, firewalk (a member hurt): 255 half-waves of a random (64-127) × speed_info / 2 loops of four. */
function firewalk(sp: Speaker): void {
  sp.run(4);
  let al = 0;
  for (let bh = 0xff; bh > 0; bh--) {
    sp.run(1 + RAND_COST + 7); // PUSH, CALL, AND, OR, MUL, MOV DX, SHR, OR, POP
    const r = (uRandA() & 0x7f) | 0x40;
    sp.loop((((r * S) & 0xffff) >> 1) | 1, 4); // NOP, NOP, DEC DX, JNZ
    sp.out(al);
    al ^= 1;
    sp.run(3);
  }
  sp.run(1);
  sp.out(0);
}

/**
 * C_1DCD, a spell's effect (x): speed_info halved (8), a wave of on for 8x loops and off for 8, 48 waves at each width,
 * the on narrowing and the off widening 8 at a time till the off is 27 × 8, then back: 2544 waves of 16x + 24
 * instructions, a steady pitch whose width sweeps.
 */
function spellEffect(sp: Speaker, x: number): void {
  const s2 = (S >> 1) + (S & 1);
  const lim = (27 * s2) & 0xffff;
  sp.run(16); // the frame, speed_info halved, the counts, IN, AND
  let dx = (s2 * (x & 0xff)) & 0xffff;
  let cx = s2;
  let al = 0;
  const waves = (): void => {
    sp.run(1); // MOV AH,30h
    for (let ah = 0x30; ah > 0; ah--) {
      sp.run(1); // MOV BX,DX
      sp.loop(dx, 2);
      sp.out(al);
      al ^= 1;
      sp.run(2); // XOR, MOV BX,CX
      sp.loop(cx, 2);
      sp.out(al);
      al ^= 1;
      sp.run(3); // XOR, DEC AH, JNZ
    }
    sp.run(4); // SUB/ADD DX, ADD/SUB CX, CMP, JNZ
  };
  do {
    waves();
    dx = (dx - s2) & 0xffff;
    cx = (cx + s2) & 0xffff;
  } while (cx !== lim);
  do {
    waves();
    dx = (dx + s2) & 0xffff;
    cx = (cx - s2) & 0xffff;
  } while (cx !== 0);
  sp.run(1);
  sp.out(0);
}

/** C_1F73, the cast (x notes): each a random (64-127) × speed_info × 2 loops of two, forty half-waves. */
function cast(sp: Speaker, x: number): void {
  sp.run(3);
  let al = 0;
  let cl = x & 0xff;
  do {
    sp.run(1 + RAND_COST + 9); // PUSH, CALL, AND, ADD, MOV DL, MOV AX, MUL, SHL, MOV DX, POP, MOV CH
    const r = (uRandA() & 0x3f) + 0x40;
    const dx = (((S * r) & 0xffff) << 1) & 0xffff;
    for (let ch = 0x28; ch > 0; ch--) {
      sp.run(1); // MOV BX,DX
      sp.loop(dx, 2);
      sp.out(al);
      al ^= 1;
      sp.run(3); // XOR, DEC CH, JNZ
    }
    cl = (cl - 1) & 0xff;
    sp.run(2); // DEC CL, JNZ
  } while (cl !== 0);
  sp.run(1);
  sp.out(0);
}

/** C_1FA3 (drown, CX 64 up to 191) and C_1FCC (twister, CX 192 down to 65): twenty half-waves of CX × speed_info loops of three each. */
function slowSweep(sp: Speaker, up: boolean): void {
  sp.run(4);
  let al = 0;
  for (let cx = up ? 0x40 : 0xc0; up ? cx < 0xc0 : cx > 0x40; cx += up ? 1 : -1) {
    sp.run(1); // MOV AH,14h
    for (let ah = 0x14; ah > 0; ah--) {
      sp.run(4); // MOV BX,CX, XCHG, MUL, XCHG
      sp.loop(cx * S, 3); // NOP, DEC BX, JNZ
      sp.out(al);
      al ^= 1;
      sp.run(3); // XOR, DEC AH, JNZ
    }
    sp.run(3); // INC/DEC CX, CMP, JB/JA
  }
  sp.run(1);
  sp.out(0);
}

/**
 * shakefx (U4_UTIL.C:13): Gra_04 then Gra_03, four times (CGA_DRV.ASM's C_033E, C_02EE). Each scrolls the view's 173
 * lines a word at a time (REPZ MOVSW of 22) and, a line in two at random (`random` & 1), flips the speaker.
 */
function shake(sp: Speaker): void {
  sp.run(4); // shakefx's frame
  for (let k = 0; k < 8; k++) {
    sp.run(2 + 14); // PUSH arg, CALL FAR; the frame, IN, PUSH, MOV DH, AND, MOV BX
    let dh = 0;
    for (let line = 0; line < 0x15a / 2; line++) {
      sp.run(7 + 22 + 2); // MOV DI, MOV SI, INC ×4, MOV CX, REPZ MOVSW, CMP, JZ
      sp.run(12 + 2); // CALL random, AND, JZ
      if (driverRandom() & 1) {
        sp.run(2); // XOR DH, MOV AL,DH
        dh ^= 1;
        sp.out(dh);
      }
      sp.run(k & 1 ? 3 : 4); // DEC, DEC, JNZ (Gra_03); INC, INC, CMP, JNZ (Gra_04)
    }
    sp.run(1);
    sp.out(0); // the port put back
    sp.run(6); // POPs, RET 2
  }
  sp.run(1);
}

/**
 * The lit bytes of each row of "Ultima IV" in TITLE.EGA (30 bytes by 45 rows, from byte 5 of row 34), top row first:
 * 657 of 1350. A count only, not the art: how many bytes take the dissolve's next number, and so its clicks.
 */
const LOGO_ROWS = [
  1, 1, 3, 4, 11, 13, 15, 14, 14, 15, 15, 15, 14, 12, 13, 17, 20, 21, 22, 21, 21, 21, 20, 20, 20, 20, 20, 20, 21, 22, 22, 23, 23, 23, 24,
  23, 10, 9, 10, 8, 7, 5, 2, 1, 1,
];

/**
 * The dissolve (TITLE_0.C:219-225): Gra_B over "Ultima IV" for each pass 0-56, twice a pass (speed_info over 4), as
 * GR_B_EGA draws it - its rows from the bottom up, its bytes left to right; each lit byte takes the pair's next number
 * and flips the speaker where that number and the pass carry past 255, more often as the passes go on.
 */
function dissolve(sp: Speaker): void {
  for (let pass = 0; pass < 57; pass++) {
    for (let twice = 0; twice < 2; twice++) {
      sp.run(30 + 14); // the C loop, u_kbhit, the call; the frame, IN, MOV, ES, DS, OUT 3C4h
      for (let row = LOGO_ROWS.length - 1; row >= 0; row--) {
        sp.run(14); // the row's addresses, MOV CX
        const lit = LOGO_ROWS[row];
        for (let b = 0; b < 30; b++) {
          sp.run(6); // MOV AL, OR ×3, TEST, JZ
          if ((b * lit) % 30 < lit) {
            let dl = dissolveSeed[0] + 0x1d;
            const c = dl > 0xff ? 1 : 0;
            dl &= 0xff;
            const dh = dl;
            dl = (dl + dissolveSeed[1] + c) & 0xff;
            [dissolveSeed[0], dissolveSeed[1]] = [dl, dh];
            sp.run(10); // the pair, ADD DL,[BP+12h], JNB
            if (dl + pass > 0xff) {
              sp.run(2); // PUSH AX, IN
              sp.out(sp.level ^ 1); // XOR AL,2 and OUT
              sp.run(2); // OUT's XOR counted above; POP
            }
            sp.run(11 + 15); // the mask's index, the four planes written
          }
          sp.run(5); // INC SI, INC DI, DEC CX, JZ, JMP
        }
        sp.run(3); // DEC [BP+06], JZ, JMP
      }
      sp.run(1);
      sp.out(0); // the port put back
      sp.run(7);
    }
  }
}

/** Each routine of U4_SOUND.ASM's table (D_06A7), called with x. */
const ROUTINES: ((sp: Speaker, x: number) => void)[] = [
  footstep,
  blocked,
  what,
  cannon,
  playerAttack,
  foeAttack,
  damage,
  firewalk,
  alert,
  spellEffect,
  cast,
  (sp) => slowSweep(sp, true),
  (sp) => slowSweep(sp, false),
];
/** The routines whose argument is their own (the spell's warble, the cast's notes); the rest take none. */
const OWN_ARG = new Set([9, 10]);
/** The routines that draw on a generator: each sounding is new. */
const CHANCE = new Set([6, 7, 10]);

/** `sound` as its instructions ran: its speaker, or null for a routine past the table. */
function speakerRun(sound: SpeakerSound, arg?: number): Speaker | null {
  const sp = new Speaker();
  if (sound === 'shake') shake(sp);
  else if (sound === 'dissolve') dissolve(sp);
  else {
    const routine = ROUTINES[sound.routine];
    if (!routine || !Number.isInteger(sound.routine)) return null;
    const x = sound.arg ?? arg;
    if (OWN_ARG.has(sound.routine)) routine(sp, x ?? (sound.routine === 9 ? 0x60 : 1));
    else {
      const times = Math.max(1, Math.min(16, Math.floor(x ?? 1)));
      for (let k = 0; k < times; k++) {
        if (k > 0) sp.run(sound.routine === 0 ? k * CLICK_GAP - sp.t : 10); // the game's work between
        routine(sp, 0);
      }
    }
  }
  return sp;
}

const seconds = (instructions: number): number => instructions / (CYCLES_PER_MS * 1000);

/** The times (s) the speaker was switched in `sound`, called with `arg`, from its start, and to what. */
export function speakerEdges(sound: SpeakerSound, arg?: number): { at: number; level: 0 | 1 }[] {
  return speakerRun(sound, arg)?.edges.map((e) => ({ at: seconds(e.at), level: e.level })) ?? [];
}

/** How long `sound`, called with `arg`, ran (s): the routine's own time, without the cone's settling after. */
export function speakerLength(sound: SpeakerSound, arg?: number): number {
  return seconds(speakerRun(sound, arg)?.t ?? 0);
}

/** The renders of the sounds with no chance in them, by sound and argument. */
const kept = new Map<string, Float32Array>();

/** `sound` as 1985's speaker sounded it, called with `arg`: 44.1 kHz, full scale (0 or 1) through the cone; null for none. */
export function speakerSound(sound: SpeakerSound, arg?: number): Float32Array | null {
  const fixed = typeof sound === 'object' && !CHANCE.has(sound.routine);
  const key = fixed ? `${sound.routine}:${sound.arg ?? arg ?? ''}` : '';
  const had = fixed ? kept.get(key) : undefined;
  if (had) return had;
  const sp = speakerRun(sound, arg);
  if (!sp) return null;
  const runs: { length: number; hz: number; level: number }[] = [];
  let at = 0;
  let level = 0;
  for (const e of sp.edges) {
    if (e.at > at) runs.push({ length: seconds(e.at - at), hz: 0, level });
    [at, level] = [e.at, e.level];
  }
  runs.push({ length: seconds(sp.t - at), hz: 0, level });
  runs.push({ length: SETTLE, hz: 0, level: 0 });
  const pcm = renderRuns(runs, RATE);
  if (fixed) kept.set(key, pcm);
  return pcm;
}
