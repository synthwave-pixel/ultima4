/**
 * Sleep in a fight (the owner's ruling, docs/fixing-1985.md "Sleep in a fight"): in Story and Modern a member who
 * wakes keeps their next turn - no foe's sleep takes them before it - and a foe's blow that hurts a sleeper and leaves
 * them alive wakes them. Classic is 1985's: woken, a member may be slept again before acting, and a blow wakes no one.
 */
import { describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { RULES, type Rules } from '../../src/game/settings.ts';
import { fight, wake } from '../../src/u4/game/combat.ts';
import { castSpell } from '../../src/u4/game/magic.ts';
import { foesTurn } from '../../src/u4/game/foes.ts';
import { field, ORC, rolls } from './fightHelpers.ts';
import { SP } from './magicHelpers.ts';

const REAPER = 0xb0;
const GAZER = 0xb8;
const eased = (rules: Rules): boolean => rules !== 'classic';

/** One member asleep on open grass under `rules`, with one foe of `tile` at (x, y). */
function asleep(rules: Rules, tile: number, x: number, y: number): ReturnType<typeof field> {
  const f = field([[x, y]], 1, undefined, tile);
  f.g.options.rules = rules;
  f.g.s.members[0].status = 'S';
  f.b.foes[0]!.hp = 200; // never fleeing
  return f;
}

// A Reaper's turn far off (foes.ts foeTurn): no missile (1 & 3), its sleep (0 & 3), the member slept (1 & 1).
const SLEEPS = [1, 0, 1];
// ... and a turn of neither: no missile, no sleep; a Reaper never moves.
const IDLES = [1, 1];

describe('a member who wakes keeps their next turn', () => {
  for (const rules of RULES)
    it(`${rules}: the next foe's sleep ${eased(rules) ? 'cannot take them' : 'takes them again'} before their turn`, async () => {
      const { g, b, view } = asleep(rules, REAPER, 9, 0);
      // The member's slot: asleep, they wake (8 & 7 is 0, C_5D14); the foes' half then the Reaper's sleep.
      rolls(g, [8, ...SLEEPS]);
      let after = '';
      const done = await fight(g, view, async () => {
        await foesTurn(g, view);
        after = g.s.members[0].status;
        b.foes.fill(null);
      });
      expect(done).toBe('won');
      expect(after).toBe(eased(rules) ? 'G' : 'S');
    });

  for (const rules of RULES)
    it(`${rules}: after their turn they can be slept again`, async () => {
      const { g, b, p, view } = asleep(rules, REAPER, 9, 0);
      // Round 1: woken; the Reaper idles. Round 2: the member passes (B); the Reaper's sleep takes them.
      rolls(g, [8, ...IDLES, ...SLEEPS]);
      p.keys.push(Pad.B);
      let round = 0;
      const seen: string[] = [];
      await fight(g, view, async () => {
        await foesTurn(g, view);
        seen.push(g.s.members[0].status);
        if (++round === 2) b.foes.fill(null);
      });
      expect(seen).toEqual(['G', 'S']);
    });

  for (const rules of RULES)
    it(`${rules}: a sleep missile on one woken ${eased(rules) ? 'fails' : 'sleeps them'}`, async () => {
      const { g, view, said } = asleep(rules, GAZER, 9, 5);
      wake(g, 0);
      // The Gazer's missile (0 & 3), its sleep (0x47) down the row to the member; the roll to resist lost (0 & 1).
      rolls(g, [0, 0]);
      await foesTurn(g, view);
      expect(g.s.members[0].status).toBe(eased(rules) ? 'G' : 'S');
      expect(said.includes('Failed.')).toBe(eased(rules));
    });

  for (const rules of RULES)
    it(`${rules}: woken by Awaken, the next foe's sleep ${eased(rules) ? 'cannot take them' : 'takes them again'}`, async () => {
      const { g, p, view } = asleep(rules, REAPER, 9, 0);
      // A second member, awake, casts Awaken on the sleeper (the bar on them: A); then the Reaper's sleep.
      g.s.size = 2;
      Object.assign(g.s.members[1], { status: 'G', hp: 100, maxHp: 100, cls: 0, int: 30, mp: 50 });
      g.battle!.party[1] = { x: 2, y: 6, prevX: 2, prevY: 6 };
      g.s.mixtures[SP.Awaken] = 1;
      p.next = () => Pad.A;
      expect(await castSpell(g, view, 1, SP.Awaken)).toBe('cast');
      expect(g.s.members[0].status).toBe('G');
      // The Reaper's sleep: the caster (slot 1) rolled first and spared (100 & 1 is 0), then the woken one (1 & 1).
      rolls(g, [1, 0, 100, 1]);
      await foesTurn(g, view);
      expect(g.s.members[0].status).toBe(eased(rules) ? 'G' : 'S');
    });

  it('a sleep field under a woken member sleeps them after their turn, as 1985', async () => {
    const { g, b, p, view } = asleep('modern', REAPER, 9, 0);
    b.field[5 * 11 + 2] = 0x47; // the sleep field under them
    // Round 1: woken (8); the Reaper idles. Round 2: they pass (B), and the square sleeps them.
    rolls(g, [8, ...IDLES]);
    p.keys.push(Pad.B);
    const seen: string[] = [];
    let round = 0;
    await fight(g, view, async () => {
      if (++round === 2) {
        seen.push(g.s.members[0].status);
        b.foes.fill(null);
        return;
      }
      await foesTurn(g, view);
      seen.push(g.s.members[0].status);
    });
    expect(seen).toEqual(['G', 'S']);
  });
});

// An orc's turn beside the member (foes.ts foeTurn): no missile (1 & 3), no sleep roll taken (1 & 3), the armour's
// roll lost (100 against cloth's nothing), then the blow's roll.
const ORC_HITS = (blow: number): number[] => [1, 1, 100, blow];

describe('a blow wakes a sleeper', () => {
  for (const rules of RULES)
    it(`${rules}: a melee blow that hurts ${eased(rules) ? 'wakes them' : 'leaves them asleep'}`, async () => {
      const { g, view } = asleep(rules, ORC, 3, 5);
      rolls(g, ORC_HITS(5));
      await foesTurn(g, view);
      expect(g.s.members[0].hp).toBeLessThan(100);
      expect(g.s.members[0].status).toBe(eased(rules) ? 'G' : 'S');
    });

  for (const rules of RULES)
    it(`${rules}: a missile that hurts ${eased(rules) ? 'wakes them' : 'leaves them asleep'}`, async () => {
      const { g, view, said } = asleep(rules, REAPER, 9, 5);
      // The Reaper's missile (0 & 3), lightning ((1 & 3) + 0x44), down the row; the blow's roll.
      rolls(g, [0, 1, 7]);
      await foesTurn(g, view);
      expect(said.some((t) => t.endsWith('Electrified!'))).toBe(true);
      expect(g.s.members[0].hp).toBeLessThan(100);
      expect(g.s.members[0].status).toBe(eased(rules) ? 'G' : 'S');
    });

  for (const rules of RULES)
    it(`${rules}: a killing blow leaves them dead`, async () => {
      const { g, b, view, said } = asleep(rules, ORC, 3, 5);
      g.s.members[0].hp = 1;
      rolls(g, ORC_HITS(5));
      await foesTurn(g, view);
      expect(g.s.members[0].status).toBe('D');
      expect(g.s.members[0].hp).toBe(0);
      expect(b.party[0]).toBeNull();
      expect(said.some((t) => t.endsWith('is Killed!'))).toBe(true);
    });

  it('a blow of nothing wakes no one', async () => {
    const { g, view } = asleep('modern', ORC, 3, 5);
    rolls(g, ORC_HITS(0));
    await foesTurn(g, view);
    expect(g.s.members[0].hp).toBe(100);
    expect(g.s.members[0].status).toBe('S');
  });

  it('woken by a blow, the same foes’ half cannot sleep them again', async () => {
    const { g, b, view } = asleep('modern', ORC, 3, 5);
    // The Reaper after the orc (the foes go from the sixteenth down): slot 0 the Reaper, slot 1 the orc.
    b.foes[1] = b.foes[0];
    b.foes[0] = { tile: REAPER, base: REAPER, x: 9, y: 0, prevX: 9, prevY: 0, hp: 200, asleep: false };
    rolls(g, [...ORC_HITS(5), ...SLEEPS]);
    await foesTurn(g, view);
    expect(g.s.members[0].status).toBe('G');
  });
});
