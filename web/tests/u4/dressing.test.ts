import { describe, expect, it } from 'vitest';
import { presetLook } from '../../src/game/companionLooks.ts';
import { DEFAULT_APPEARANCE, FIGURES, figureFrame, type Appearance } from '../../src/game/appearance.ts';
import { CLASS_COMPANION, companionKey, companionLook, memberDressing } from '../../src/u4/game/dressing.ts';
import { artTile, partyFigures, type PartyWalk } from '../../src/u4/game/viewArt.ts';
import { avatarLady } from '../../src/u4/game/game.ts';
import { useStore } from '../../src/game/keyStore.ts';
import { useSaves } from '../../src/game/saveCodec.ts';
import { ultima4Saves } from '../../src/u4/game/saves.ts';
import { drawOnce, seen } from './viewHelpers.ts';

/** The party dressed as Ultima V dresses a companion (decision 2(a)): each class its companion's colours. */
describe("the party's dressing, by class", () => {
  const party = () => {
    const s = seen();
    s.g.s.size = 4;
    s.g.s.members.slice(0, 4).forEach((m, i) => Object.assign(m, { status: 'G', name: `Member${i}`, sex: '\x0b', cls: [2, 3, 0, 1][i] }));
    return s.g;
  };

  it('leaves the Avatar as the figure is drawn', () => {
    expect(memberDressing(party(), 0)).toBeNull();
  });

  it('dresses a druid in Jaana’s colours and a bard in Iolo’s, whatever their names', () => {
    const g = party();
    expect(CLASS_COMPANION).toEqual(['Mariah', 'Iolo', 'Geoffrey', 'Jaana', 'Julia', 'Dupre', 'Shamino', 'Katrina']);
    expect(memberDressing(g, 1)).toEqual({ look: presetLook('Jaana', false), lady: false });
    expect(memberDressing(g, 3)).toEqual({ look: presetLook('Iolo', false), lady: false });
  });

  it('dresses a woman mage without the beard, her hair Mariah’s', () => {
    const g = party();
    g.s.members[2].sex = '\x0c';
    const d = memberDressing(g, 2)!;
    expect(d.lady).toBe(true);
    expect(d.look).toEqual(presetLook('Mariah', true));
    expect(d.look.hair).toBeGreaterThan(0);
  });

  it('shows the tinker’s and the shepherd’s hair, Julia’s and Katrina’s, and keeps a helm, a hat and a hood', () => {
    const g = party();
    [g.s.members[1].cls, g.s.members[2].cls] = [4, 7];
    expect(memberDressing(g, 1)?.look).toEqual(presetLook('Julia', true));
    expect(memberDressing(g, 2)?.look).toEqual(presetLook('Katrina', true));
    expect(memberDressing(g, 1)?.look.hair).toBeGreaterThan(0);
    [g.s.members[1].cls, g.s.members[2].cls, g.s.members[3].cls] = [2, 5, 6];
    for (const m of [1, 2, 3]) expect(memberDressing(g, m)?.look.hair).toBe(0);
  });

  it('dresses no one past the party', () => {
    expect(memberDressing(party(), 4)).toBeNull();
  });
});

/** The looks the mirror made (plan 8g): kept by the companion - their class's - and worn wherever they are. */
describe('the looks made at the mirror, worn', () => {
  const party = () => {
    const s = seen();
    s.g.s.size = 4;
    s.g.s.members.slice(0, 4).forEach((m, i) => Object.assign(m, { status: 'G', name: `Member${i}`, sex: '\x0b', cls: [2, 3, 0, 1][i] }));
    return s.g;
  };
  const red: Appearance = { ...DEFAULT_APPEARANCE, main: 1, trim: 5, hair: 2 };

  it('keeps a companion’s look by their class’s companion, none for the Avatar', () => {
    const g = party();
    expect(companionKey(g, 1)).toBe('Jaana');
    expect(companionKey(g, 2)).toBe('Mariah');
    expect(companionKey(g, 0)).toBeUndefined();
  });

  it('dresses a druid in the look the mirror gave Jaana, a bard still in Iolo’s', () => {
    const g = party();
    g.companionLooks.set('Jaana', red);
    expect(companionLook(g, 1)).toEqual(red);
    expect(memberDressing(g, 1)).toEqual({ look: red, lady: false });
    expect(memberDressing(g, 3)).toEqual({ look: presetLook('Iolo', false), lady: false });
  });

  it("draws a companion in the figure chosen at a mirror, the same frame of it; in their class's where none was", () => {
    const g = party();
    const robes = FIGURES.findIndex((f) => f.name === 'Robes');
    g.companionLooks.set('Jaana', { ...red, figure: robes });
    const walk = { frame: () => 1 } as unknown as PartyWalk;
    const [, jaana, mariah] = partyFigures(g, walk);
    const druid = artTile(g, 0x26 + 1);
    // Her class's frame, dressed in the robes' same step (the art's figureFrame); Mariah in her class's.
    expect(jaana).toMatchObject({ tile: druid, dress: { look: { figure: robes } } });
    expect(figureFrame(jaana.tile, jaana.dress!.look.figure)).toBe(FIGURES[robes].base! + (druid & 3));
    expect(figureFrame(mariah.tile, mariah.dress!.look.figure)).toBe(artTile(g, 0x20 + 1));
  });

  it('keeps the look with the companion when the party’s order changes (New Order)', () => {
    const g = party();
    g.companionLooks.set('Jaana', red);
    [g.s.members[1], g.s.members[3]] = [g.s.members[3], g.s.members[1]];
    expect(memberDressing(g, 3)?.look).toEqual(red);
    expect(memberDressing(g, 1)?.look).toEqual(presetLook('Iolo', false));
  });

  it('tells how the Avatar is addressed, to the screen and the page’s settings (PlayHooks.avatarLady)', () => {
    const g = party();
    expect(avatarLady(g)).toBe(false);
    expect(g.play.avatarLady?.()).toBe(false);
    g.s.members[0].sex = '\x0c';
    expect(avatarLady(g)).toBe(true);
    expect(g.play.avatarLady?.()).toBe(true);
  });

  it('draws the Avatar in the game’s look when play begins (a save taken up)', async () => {
    const m = new Map<string, string>();
    useStore({
      get length() {
        return m.size;
      },
      key: (i) => [...m.keys()][i] ?? null,
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => void m.set(k, String(v)),
      removeItem: (k) => void m.delete(k),
      clear: () => m.clear(),
    });
    useSaves(ultima4Saves);
    const s = seen();
    s.g.appearance = { ...DEFAULT_APPEARANCE, figure: 1 };
    s.g.s.members[0].sex = '\x0c';
    const given: [Appearance, boolean | undefined][] = [];
    s.p.draw.avatar = (look, lady) => void given.push([look, lady]);
    await drawOnce(s);
    expect(given[0]).toEqual([s.g.appearance, true]);
    useStore();
  });
});
