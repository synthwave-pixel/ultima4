import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { pickMember } from '../../src/u4/game/memberPick.ts';
import { U4Play } from '../../src/u4/game/play.ts';
import { memoryStore, party } from './magicHelpers.ts';
import { script } from './menuScript.ts';

/**
 * A member picked on the party panel (the port's, as Ultima V's input.ts selectMember): the bar on the member's own
 * line there, not a page of names over the map; told to the pad tests and the bot as a menu (g.menuShown).
 */

beforeEach(memoryStore);
afterEach(() => useStore());

const ranOut = (play: Promise<unknown>) => expect(play).rejects.toThrow(/ran out of keys/);

function pick(size: number, keys: number[], opts: Parameters<typeof pickMember>[3] = {}) {
  const { g, p } = party(size);
  const picked: number[] = [];
  const shown: (string | undefined)[] = [];
  p.next = () => {
    shown.push(g.menuShown ? `${g.menuShown.title}:${g.menuShown.at}:${g.menuShown.labels.join(',')}` : undefined);
    return keys.shift();
  };
  const at = pickMember(g, () => picked.push(g.picked), 'Who', opts);
  return { g, p, at, picked, shown };
}

describe('a member picked on the party panel', () => {
  it('the bar down and A: the member; the panel drawn with each, the bar off after', async () => {
    const it = pick(3, [K.Down, Pad.A]);
    expect(await it.at).toBe(1);
    expect(it.picked).toEqual([0, 1, -1]);
    expect(it.g.picked).toBe(-1);
    expect(it.shown[0]).toBe('Who:0:M0,M1,M2');
    expect(it.g.menuShown).toBeNull();
  });

  it("a member's digit takes them; B none; the bar never past the ends", async () => {
    expect(await pick(3, [0x33]).at).toBe(2);
    expect(await pick(3, [Pad.B]).at).toBe(-1);
    expect(await pick(3, [K.Up, K.Down, K.Down, K.Down, Pad.A]).at).toBe(2);
  });

  it('passes over a member who may not be chosen, by the bar and by digit', async () => {
    const able = (m: number) => m !== 1;
    expect(await pick(3, [K.Down, Pad.A], { able }).at).toBe(2);
    expect(await pick(3, [0x32, Pad.A], { able }).at).toBe(0);
  });

  it('starts where asked; 0 is -2 where it is offered (Ztats: the weapons)', async () => {
    expect(await pick(3, [Pad.A], { start: 2 }).at).toBe(2);
    expect(await pick(3, [0x30, Pad.B], { zero: true }).at).toBe(-2);
  });

  it('names the choice on the party box\'s border in Enhanced ("Select:"), the border plain again after', async () => {
    const { g, p } = party(2);
    g.options.tileSet = 'standard';
    let border = '';
    p.next = () => ((border = p.rows[0].slice(24, 40).join('')), Pad.A);
    await pickMember(g, () => {}, 'Who');
    expect(border).toContain('Select:');
    expect(p.rows[0].slice(24, 40).join('')).not.toContain('Select:');
  });
});

describe('the commands that ask a member ask it on the panel', () => {
  it("Ready weapon's Who, Ztats' Stats for and Cast's Player are panel picks (no box over the view)", async () => {
    for (const [line, title] of [
      ['Ready weapon', 'Who'],
      ['Stats', 'Stats for'],
      ['Cast', 'Player'],
    ]) {
      const { g, p } = party(2);
      Object.assign(g.s.members[1], { cls: 0, mp: 50 }); // two who could cast: Cast's caster asked
      g.s.mixtures.fill(1);
      let covered: boolean | null = null;
      const seen = script(g, p, [Pad.A, line]);
      const next = p.next!;
      p.next = () => {
        if (g.menuShown?.title === title && covered === null) covered = g.covers.size > 0 || g.picked < 0;
        return next();
      };
      await ranOut(new U4Play(g).run());
      expect(seen.map((m) => m.title)).toContain(title);
      expect(covered, line).toBe(false);
    }
  });
});
