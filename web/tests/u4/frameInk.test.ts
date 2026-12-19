import { describe, expect, it } from 'vitest';
import { EGA_RGBA, Framebuffer, HI, HI_WIDTH } from '../../src/ui/framebuffer.ts';
import { Text } from '../../src/ui/text.ts';

/**
 * The look's lettering ink changed in the middle of a game (Screen.theme: a period look's skin taken up or let go): what
 * the text layer printed before is printed again in the new ink. A machine's skin can be made after the screen was laid
 * out again for it (the first time a look is chosen), and the frame's printed corners and every letter were left in the
 * old ink till something printed them again - the corners in a VGA navy that Remastered's frame does not take for its
 * own, and so drawn as navy in its gold or blue.
 */

/** VGA-like lettering: the EGA's dark blue as the VGA's navy, the rest the EGA's. */
const VGA_INK = Uint32Array.from(EGA_RGBA, (c, i) => (i === 1 ? 0xff820000 : c));

/** A screen bare of its page: a real colour page and text layer, the look's fields set by hand. */
async function bare(inGame: boolean, skin: { text: Uint32Array } | null = { text: VGA_INK }) {
  const { Screen } = await import('../../src/ui/screen.ts');
  const screen = Object.create(Screen.prototype) as InstanceType<typeof Screen>;
  const rows = new Uint8Array(128 * 8);
  rows.fill(0xff, 0x7b * 8, 0x7c * 8); // '{' solid: its cell all ink
  const fb = new Framebuffer(new Uint8Array(512 * 128), [{ rows }, { rows }]);
  const text = new Text({
    glyph: (font, code, column, row, fg, bg, _underline, again) => fb.glyph(font, code, column, row, fg, bg, again),
    clearCells: (c1, r1, c2, r2, colour) => fb.fill(c1 * 8, r1 * 8, c2 * 8 + 7, r2 * 8 + 7, colour),
    scrollCells: (c1, r1, c2, r2, colour) => fb.scroll(c1 * 8, r1 * 8, c2 * 8 + 7, r2 * 8 + 7, -8, colour),
  });
  Object.assign(screen, {
    fb,
    text,
    look: 'standard',
    letterFonts: false,
    font: 'dos',
    inGame,
    tiles: skin ? 'pc-vga' : 'modern-pc',
    skin,
  });
  const theme = (): void => (screen as unknown as { theme(): void }).theme();
  theme();
  // The frame's top-left corner, as the play screen prints it: '{' in the frame's blue.
  text.moveTo(0, 0);
  text.win.fg = 1;
  text.printChar(0x7b);
  /** The colour page at the corner cell's inside (EGA pixel 3, 3). */
  const corner = (): number => fb.hi[0][3 * HI * HI_WIDTH + 3 * HI];
  return { screen, fb, theme, corner };
}

describe("the lettering's ink changed mid-game", () => {
  it('prints the frame corners again in the new ink: the EGA blue once the VGA skin is let go', async () => {
    const { screen, theme, corner } = await bare(true);
    expect(corner()).toBe(0xff820000);
    Object.assign(screen, { tiles: 'modern-pc', skin: null });
    theme();
    expect(corner()).toBe(EGA_RGBA[1]);
  });

  it("prints them in a skin's ink when it is taken up after the layout (a look's first choice)", async () => {
    const { screen, theme, corner } = await bare(true, null); // printed in the EGA's own, the skin not yet made
    expect(corner()).toBe(EGA_RGBA[1]);
    Object.assign(screen, { tiles: 'pc-vga', skin: { text: VGA_INK } });
    theme();
    expect(corner()).toBe(0xff820000);
  });

  it('leaves the text alone out of the game (the title draws itself again), and when the ink is the same', async () => {
    const out = await bare(false);
    Object.assign(out.screen, { tiles: 'modern-pc', skin: null });
    out.theme();
    expect(out.corner()).toBe(0xff820000);
    const same = await bare(true);
    let printed = 0;
    const glyph = same.fb.glyph.bind(same.fb);
    same.fb.glyph = (...a: Parameters<typeof glyph>) => {
      printed++;
      glyph(...a);
    };
    same.theme();
    expect(printed).toBe(0);
  });
});
