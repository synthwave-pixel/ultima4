import { describe, expect, it } from 'vitest';
import { K } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import type { Rules } from '../../src/game/settings.ts';
import { groundEffect } from '../../src/u4/game/ground.ts';
import { BALLOON, endTurn } from '../../src/u4/game/move.ts';
import { enter } from '../../src/u4/game/town.ts';
import { memoryStore, party } from './magicHelpers.ts';
import { fight } from '../../src/u4/game/combat.ts';
import { u4Effects } from '../../src/u4/audio/effects.ts';
import { field } from './fightHelpers.ts';

const fx = u4Effects();
/** What the suites play for the effects heard: those not silent. */
const suiteHeard = (heard: string[]): (string | null)[] => heard.map((n) => fx.suite(n, undefined)).filter((k) => k !== 'silent');

/**
 * C_9209's Britannia and towns half (U4_EVT.C): what the square under the party does to it at a turn's end. Lava and
 * fire fields burn the party (C_1584) and may kill under any rules, unshaken; swamp poisons, never to the death; a
 * poison field's poison kills under any rules; a sleep field sends the party to sleep (the owner's, 2026-12-14).
 */

/** A party of `size` at 1 hit point each, its square in Britannia `tile`, the dice `die`; what it heard kept. */
function on(tile: number, die: number, rules: Rules = 'story', size = 2) {
  const t = party(size);
  const { g, p } = t;
  g.options.rules = rules;
  g.world[g.s.y * 256 + g.s.x] = tile;
  g.random = (lo) => lo + die;
  const heard: string[] = [];
  p.sound.named = (name) => (heard.push(name), Promise.resolve());
  return { ...t, heard };
}

describe('the square underfoot in Britannia and the towns', () => {
  for (const rules of ['classic', 'story', 'modern'] as const)
    for (const [tile, what] of [
      [0x4c, 'lava'],
      [0x46, 'a fire field'],
    ] as const)
      it(`burns the party on ${what} under ${rules}, to the death, unshaken`, async () => {
        const { g, heard } = on(tile, 0x10, rules);
        for (const m of g.s.members.slice(0, 2)) m.hp = 5;
        groundEffect(g, () => {});
        await g.sounding;
        expect(g.s.members.slice(0, 2).map((m) => m.status)).toEqual(['D', 'D']);
        expect(heard).not.toContain('shakeClicks');
      });

  it('sounds lava underfoot once, as fire (Immolate)', async () => {
    const { g, heard } = on(0x4c, 0x10);
    groundEffect(g, () => {});
    await g.sounding;
    expect(suiteHeard(heard)).toEqual(['cue:Immolate']);
    // Upgrade (2001): C_1584's sound(6) alone, as 1985.
    expect(heard.filter((n) => fx.speaker(n, undefined) !== null)).toEqual(['partyHit']);
  });

  it('burns a member who stands on lava in a fight after their turn, with the fire sound (Immolate)', async () => {
    const f = field([[9, 9]]);
    f.g.options.input = 'letters';
    f.b.field[5 * 11 + 2] = 0x4c;
    const heard: string[] = [];
    f.p.sound.named = (name) => (heard.push(name), Promise.resolve());
    f.p.keys.push(0x20); // Pass
    await expect(fight(f.g, f.view)).rejects.toThrow(/ran out of keys/);
    expect(f.g.s.members[0].hp).toBe(90); // burn: 100 % 30
    expect(heard.filter((n) => fx.suite(n, undefined) === 'cue:Immolate')).toEqual(['burning']);
  });

  it('sounds lava’s damage after the step, a pause between: not lost under it', async () => {
    const { g, p, heard } = on(0x4c, 0x10);
    Object.assign(p, { sleep: async (ms: number) => void heard.push(`sleep ${ms}`) });
    heard.push('footstep'); // the step's own, started as the party moves (move.ts)
    groundEffect(g, () => {});
    await g.sounding;
    const at = heard.indexOf('groundBurn');
    expect(heard.slice(0, at)).toEqual(['footstep', expect.stringMatching(/^sleep /)]);
    expect(Number(heard[at - 1].slice(6))).toBeGreaterThanOrEqual(150);
    expect(heard.indexOf('partyHit')).toBeGreaterThan(at); // Upgrade's damage (C_1584's sound(6)) after the pause too
  });

  it('sounds a fight’s burn after the member’s step, a pause between', async () => {
    const f = field([[9, 9]]);
    f.g.options.input = 'letters';
    f.b.field[5 * 11 + 3] = 0x4c;
    const heard: string[] = [];
    f.p.sound.named = (name) => (heard.push(name), Promise.resolve());
    Object.assign(f.p, { sleep: async (ms: number) => void heard.push(`sleep ${ms}`) });
    f.p.keys.push(K.Right); // east, onto the lava
    await expect(fight(f.g, f.view)).rejects.toThrow(/ran out of keys/);
    const at = heard.indexOf('burning');
    expect(at).toBeGreaterThan(0);
    expect(heard.slice(heard.indexOf('fightStep'), at)).toEqual(['fightStep', expect.stringMatching(/^sleep /)]);
    expect(Number(heard[at - 1].slice(6))).toBeGreaterThanOrEqual(150);
  });

  it('burns a party in a town standing in fire', () => {
    const { g } = on(0x04, 0x10);
    [g.s.x, g.s.y] = g.data.exe.places[5];
    enter(g, () => {});
    g.town!.map[g.s.y * 32 + g.s.x] = 0x46;
    g.s.members[0].hp = 5;
    groundEffect(g, () => {});
    expect(g.s.members[0].status).toBe('D');
  });

  it('leaves grass, and a balloon aloft over lava, alone', () => {
    const grass = on(0x04, 0x10);
    groundEffect(grass.g, () => {});
    expect(grass.g.s.members[0].hp).toBe(100);
    const aloft = on(0x4c, 0x10);
    [aloft.g.s.transport, aloft.g.s.flying] = [BALLOON, 1];
    groundEffect(aloft.g, () => {});
    expect(aloft.g.s.members[0].hp).toBe(100);
  });

  it('poisons in swamp, one in eight, and that poison never kills - even in Classic', () => {
    const { g } = on(0x03, 0x08, 'classic');
    groundEffect(g, () => {});
    expect(g.s.members.slice(0, 2).map((m) => m.status)).toEqual(['P', 'P']);
    for (const m of g.s.members.slice(0, 2)) m.hp = 2;
    endTurn(g.s, () => 1, 'classic');
    expect(g.s.members.slice(0, 2).map((m) => [m.hp, m.status])).toEqual([
      [1, 'P'],
      [1, 'P'],
    ]);
    const missed = on(0x03, 0x07);
    groundEffect(missed.g, () => {});
    expect(missed.g.s.members[0].status).toBe('G');
  });

  it('poisons in a poison field, and that poison kills under any rules', () => {
    const { g } = on(0x44, 0x08, 'story');
    groundEffect(g, () => {});
    expect(g.s.members[0].status).toBe('P');
    g.s.members[0].hp = 1;
    endTurn(g.s, () => 1, 'story');
    expect(g.s.members[0].status).toBe('D');
  });

  it('keeps other poison to the rules: Story’s stops at 1', () => {
    const { g } = on(0x04, 0x08, 'story');
    Object.assign(g.s.members[0], { status: 'P', hp: 2 });
    endTurn(g.s, () => 1, 'story');
    expect([g.s.members[0].hp, g.s.members[0].status]).toEqual([1, 'P']);
  });

  it('forgets swamp’s poison once cured: poison caught later is to the rules', () => {
    const { g } = on(0x03, 0x08, 'classic');
    groundEffect(g, () => {});
    g.s.members[0].status = 'G'; // cured
    endTurn(g.s, () => 1, 'classic');
    Object.assign(g.s.members[0], { status: 'P', hp: 1 }); // a creature's
    endTurn(g.s, () => 1, 'classic');
    expect(g.s.members[0].status).toBe('D');
  });

  it('sends the party to sleep in a sleep field, one in four', () => {
    const { g } = on(0x47, 0x04);
    groundEffect(g, () => {});
    expect(g.s.members[0].status).toBe('S');
  });

  it('acts once a turn has passed in play: a Pass on lava', async () => {
    memoryStore();
    const { g, p } = on(0x4c, 0x10, 'story', 2);
    g.options.input = 'letters';
    g.s.members[0].hp = 5; // the other's 100 keeps the party alive (else Lord British raises it)
    let keys = 0;
    p.next = () => (keys++ === 0 ? K.Space : undefined);
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    useStore();
    expect(g.s.members.slice(0, 2).map((m) => m.status)).toEqual(['D', 'G']);
    expect(g.s.members[1].hp).toBeLessThan(100);
  });
});
