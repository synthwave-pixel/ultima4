/**
 * Ranged: Ultima V, spells (magic.ts; docs/superpowers/specs/2026-12-02-u4-ranged-u5-design.md): Magic Missile,
 * Fireball, Iceball and Kill aimed with the crosshair at any foe 15 or nearer past nothing that blocks, never missing;
 * Energy Field laid on the square chosen; Dispel beside the caster, by its way, in both.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../../src/game/io.ts';
import { useLexicon } from '../../src/game/lexicon.ts';
import { fightMarks } from '../../src/u4/game/fightShow.ts';
import { castSpell } from '../../src/u4/game/magic.ts';
import type { MagicView } from '../../src/u4/game/spellCard.ts';
import { u4Lexicon } from '../../src/u4/game/u4Lexicon.ts';
import { field, type Fight } from './fightHelpers.ts';
import { steps } from './helpers.ts';
import { data, memoryStore, SP } from './magicHelpers.ts';

beforeAll(() => useLexicon(u4Lexicon(data)));
beforeEach(memoryStore);

/** A fight in Ranged: Ultima V whose first member (at (2, 5)) has 99 magic and five of every mixture. */
function u5Magic(foes: [number, number][]): Fight & { mview: MagicView } {
  const f = field(foes);
  (f.g.options as unknown as { ranged: string }).ranged = 'u5';
  f.g.s.members[0].mp = 99;
  f.g.s.mixtures.fill(5);
  const mview: MagicView = { say: (t) => f.view.say(t), panel: () => {}, draw: () => f.view.draw(), idle: () => {} };
  return { ...f, mview };
}

describe('Ranged: Ultima V, spells', () => {
  it('Magic Missile aims with the crosshair at any foe in a clear line, and never misses', async () => {
    const f = u5Magic([[5, 1]]); // off the four lines from (2, 5)
    f.g.random = () => 255; // a roll that misses a weapon's blow: a spell's never does
    const marks: [number, number][] = [];
    f.g.draw.aim = (x, y) => void marks.push([x, y]);
    f.p.keys.push(Pad.A);
    await castSpell(f.g, f.mview, 0, SP.MagicMisl);
    expect(marks[0]).toEqual([5, 1]); // the crosshair on the foe
    expect(f.said).toContain('Orc Killed!');
  });

  it('keeps the crosshair through the view drawn again while it waits, and drops it after (the play-test of 2026-12-10)', async () => {
    const f = u5Magic([[5, 1]]);
    f.b.turn = 0;
    // The view drawn again (an idle's, play.ts drawView): the fight's marks with it - the crosshair's among them.
    let redrawing = false;
    const redrawn: [number, number][] = [];
    f.g.draw.aim = (x, y, _mark, small) => void (redrawing && !small && redrawn.push([x, y]));
    const redraw = (): void => {
      redrawing = true;
      fightMarks(f.g);
      redrawing = false;
    };
    f.mview.draw = redraw;
    f.p.keys.push(K.Up, Pad.B);
    await castSpell(f.g, f.mview, 0, SP.Fireball);
    expect(redrawn).toEqual([
      [5, 1],
      [5, 0],
    ]);
    redrawn.length = 0;
    redraw();
    expect(redrawn).toEqual([]);
  });

  it('a spell at a foe behind a mountain fails, nothing struck', async () => {
    const f = u5Magic([[4, 1]]);
    f.b.field[3 * 11 + 3] = 0x08; // on the line from (2, 5) to (4, 1)
    f.p.keys.push(K.Right, K.Right, K.Up, K.Up, K.Up, K.Up, Pad.A);
    await castSpell(f.g, f.mview, 0, SP.Fireball);
    expect(f.said).toContain('Failed!');
    expect(f.b.foes[0]!.hp).toBe(10);
  });

  it('Energy Field is laid on the square chosen, where the ground takes it', async () => {
    const f = u5Magic([[8, 8]]);
    f.b.foes[0]!.hp = 200;
    // The field asked (its menu, the first: poison), then the crosshair from the foe moved to (6, 7).
    steps(f.g, f.p, [Pad.A, K.Left, K.Left, K.Up, Pad.A]);
    await castSpell(f.g, f.mview, 0, SP.Energy);
    expect(f.b.field[7 * 11 + 6]).toBe(0x44);
    const rock = u5Magic([[8, 8]]);
    rock.b.field[8 * 11 + 8] = 0x08;
    rock.b.foes[0] = null;
    rock.b.foes[1] = { tile: 0xc0, base: 0xc0, x: 6, y: 8, prevX: 6, prevY: 8, hp: 200, asleep: false };
    steps(rock.g, rock.p, [Pad.A, K.Right, K.Right, Pad.A]); // onto the mountain at (8, 8)
    await castSpell(rock.g, rock.mview, 0, SP.Energy);
    expect(rock.said).toContain('Failed!');
    expect(rock.b.field[8 * 11 + 8]).toBe(0x08);
  });

  it('Dispel is beside the caster and by its way, in Ultima V too', async () => {
    const f = u5Magic([[8, 8]]);
    f.b.field[5 * 11 + 3] = 0x46; // fire east of the caster
    steps(f.g, f.p, ['East']);
    await castSpell(f.g, f.mview, 0, SP.Dispel);
    expect(f.b.field[5 * 11 + 3]).toBe(0x04);
  });
});
