import { beforeEach, describe, expect, it } from 'vitest';
import { Pad } from '../../src/game/io.ts';
import { setAura } from '../../src/u4/game/aura.ts';
import { castCommand, castSpell } from '../../src/u4/game/magic.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { steps } from './helpers.ts';
import { memoryStore, party, SP } from './magicHelpers.ts';

beforeEach(memoryStore);

describe('Cast (CMD_Cast)', () => {
  it('casts by controller alone: Cast from A, the spell (the only caster unasked), whom', async () => {
    const { g, p } = party(2);
    g.s.members[1].hp = 40;
    g.s.mixtures[SP.Heal] = 2;
    steps(g, p, [Pad.A, 'Cast', Pad.A, 'M1']); // the bar on Heal, the first that can be cast
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.members[1].hp).toBeGreaterThanOrEqual(115);
    expect(g.s.members[1].hp).toBeLessThanOrEqual(139);
    expect([g.s.members[0].mp, g.s.mixtures[SP.Heal]]).toEqual([40 + 1, 1]); // 10 spent, one back at the turn's end
  });

  it('says nothing more of a cast backed out of: no Bad command!, no turn', async () => {
    const { g, p } = party(2);
    g.s.mixtures[SP.Heal] = 1;
    steps(g, p, [Pad.A, 'Cast', Pad.A, Pad.B]); // Heal chosen (the only caster unasked), then B at whom
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(p.log).not.toContain('Bad command');
    expect([g.s.mixtures[SP.Heal], g.s.moves]).toEqual([1, 0]);
  });

  it('casts by the keyboard: C, the member’s number, the spell’s letter', async () => {
    const { g, p } = party(2);
    g.options.input = 'letters';
    g.s.members[1].status = 'S';
    g.s.mixtures[SP.Awaken] = 1;
    p.keys.push(0x43, 0x31, 0x41, 0x32); // C, 1, A(waken), 2
    await expect(new U4Play(g).run()).rejects.toThrow(/ran out of keys/);
    expect(g.s.members[1].status).toBe('G');
    expect(g.s.mixtures[SP.Awaken]).toBe(0);
    expect(p.log).toContain('Awaken!');
  });

  it('says None left! with no mixture, and M.P. too low! with too little magic, the mixture spent', async () => {
    const { g, view, said } = party(1, 3);
    expect(await castSpell(g, view, 0, SP.Heal)).toBe('cast');
    expect(said).toEqual(['Heal!', 'None left!']);
    g.s.mixtures[SP.Heal] = 1;
    said.length = 0;
    await castSpell(g, view, 0, SP.Heal);
    expect(said).toEqual(['Heal!', 'M.P. too low!', 'Failed!']);
    expect([g.s.mixtures[SP.Heal], g.s.members[0].mp]).toEqual([0, 3]);
  });

  it('fails a spell the aura of Negate holds, its cost paid', async () => {
    const { g, view, said } = party();
    g.s.mixtures[SP.Jinx] = 1;
    setAura(g, 'N', 5);
    await castSpell(g, view, 0, SP.Jinx);
    expect(said).toEqual(['Jinx!', 'Failed!']);
    expect([g.s.mixtures[SP.Jinx], g.s.members[0].mp, g.aura.kind]).toEqual([0, 20, 'N']);
  });

  it('raises the dead at 1 hit point under every rule set', async () => {
    for (const rules of ['story', 'modern', 'classic'] as const) {
      const { g, p, view } = party(4, 60);
      g.options.rules = rules;
      const m = g.s.members[3];
      [m.status, m.hp] = ['D', 0];
      g.s.mixtures.fill(5);
      p.next = () => Pad.A;
      await castSpell(g, view, 0, SP.Resurrect);
      expect([m.status, m.hp], rules).toEqual(['G', 1]);
    }
  });

  it('wakes the sleeper, cures the poisoned, raises the dead - and fails on the rest', async () => {
    const { g, p, view, said } = party(4, 60);
    const m = g.s.members;
    [m[1].status, m[2].status, m[3].status, m[3].hp] = ['S', 'P', 'D', 0];
    g.s.mixtures.fill(5);
    p.next = () => Pad.A; // the bar's first place: the one the spell is likely for
    for (const sp of [SP.Awaken, SP.Cure, SP.Resurrect]) await castSpell(g, view, 0, sp);
    expect(m.slice(0, 4).map((x) => x.status)).toEqual(['G', 'G', 'G', 'G']);
    expect(m[3].hp).toBe(1); // back on their feet at 1 hit point, not death's 0 (the owner's, 2026-12-08)
    expect(g.s.members[0].mp).toBe(60 - 5 - 5 - 45);
    said.length = 0;
    g.s.members[0].mp = 60;
    await castSpell(g, view, 0, SP.Cure); // no one poisoned: the bar on the first, who is well
    expect(said).toEqual(['Cure!', 'Failed!']);
    expect(g.s.members[0].mp).toBe(55);
  });

  it('sets the aura for ten turns', async () => {
    const { g, view } = party();
    g.s.mixtures[SP.Protection] = 1;
    await castSpell(g, view, 0, SP.Protection);
    expect(g.aura).toEqual({ kind: 'P', turns: 10 });
  });

  it('opens the chest underfoot, every trap evaded', async () => {
    const { g, view, said } = party();
    g.s.mixtures[SP.Open] = 3;
    const n = g.monsters;
    for (let k = 0; k < 3; k++) {
      [n.tile[31], n.baseTile[31], n.x[31], n.y[31]] = [0x3c, 0x3c, g.s.x, g.s.y];
      await castSpell(g, view, 0, SP.Open);
    }
    expect(said.filter((t) => t === 'The Chest Holds:').length).toBe(3);
    expect(said.some((t) => / Trap!/.test(t)) ? said.includes('Evaded!') : true).toBe(true);
    expect(g.s.members[0].hp).toBe(100);
    expect(n.baseTile[31]).toBe(0);
  });

  it('spends nothing when a question is backed out of', async () => {
    const { g, p, view } = party(2); // both hurt: whom is asked
    g.s.mixtures[SP.Heal] = 1;
    p.keys.push(Pad.B);
    expect(await castSpell(g, view, 0, SP.Heal)).toBe('unasked'); // the spells offered again (castBy)
    expect([g.s.mixtures[SP.Heal], g.s.members[0].mp]).toEqual([1, 50]);
  });

  it('says Disabled! for a caster asleep, and refuses View in a fight but casts it out of one', async () => {
    const { g, p, view, said } = party(2);
    g.s.members[0].status = 'S';
    g.s.mixtures[SP.View] = 1;
    p.keys.push(0x31);
    expect(await castCommand(g, view)).toBe(true);
    expect(said).toEqual(['Cast Spell!', 'Disabled!']);
    g.s.members[0].status = 'G';
    said.length = 0;
    await castSpell(g, view, 0, SP.View);
    expect(said).toEqual(['View!']); // Peer's map (peer.ts): the view has none here
    expect(g.s.members[0].mp).toBe(35);
  });
});
