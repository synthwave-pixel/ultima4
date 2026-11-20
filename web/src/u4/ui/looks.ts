/**
 * looks.ts
 *
 * Ultima IV's looks made for the screen (Screen.makeTiles and makeSkin, the Look in Appearance: periodLooks.ts
 * u4LooksOffered): Remastered, Ultima V's art by the map of plan 8c (remastered.ts), and each period look by its row
 * (periodLooks.ts PERIOD_LOOKS: PC EGA, PC CGA, Upgrade VGA, plan 10's machines) - its tiles, its colours alone (a skin
 * with no pictures), and what moves its tiles (animate.ts U4Animator). All lettered by the port's own lettering (the
 * font, the runes' English, the border's caps) in Enhanced, loaded alone: the Standard sheet is decoded once, by
 * loadRemastered, and only when Remastered is chosen.
 */

import type { GameFiles } from '../../data/files.ts';
import type { Tiles } from '../../game/settings.ts';
import type { TileEffects } from '../../ui/animate.ts';
import type { Skin } from '../../ui/skins.ts';
import { loadCaps, loadStandardFont } from '../../ui/loadArt.ts';
import type { StandardArt } from '../../ui/standardArt.ts';
import { U4Animator, U4TileEffects } from './animate.ts';
import { attachCorridor, fetchCorridor } from './corridorArt.ts';
import { PERIOD_LOOKS, type PeriodLook } from './periodLooks.ts';
import { loadRemastered, type Lettering, type U4Remastered } from './remastered.ts';

/** The port's lettering, as loadStandardArt has it but without the tile sheet: `font` the loading notice's, already asked for. */
export async function loadLettering(font: Promise<Uint8Array | null>): Promise<Lettering | null> {
  const [f, runes, caps] = await Promise.all([font, loadStandardFont('standard-runes.png'), loadCaps()]);
  return f || runes || caps ? { font: f, runes, caps } : null;
}

/**
 * Remastered's art, and its corridor for the dungeons (corridorArt.ts), fetched beside it: the art given as soon as it
 * is made, the corridor joining it when its sheet comes (attachCorridor) - a slow or failed fetch never holds up
 * Remastered above ground, and below the line view is drawn till it comes (dungeonView.ts).
 */
export async function loadRemasteredWhole(
  shapes: Uint8Array,
  lettering: Lettering | null,
  loadArt: (shapes: Uint8Array, lettering: Lettering | null) => Promise<U4Remastered | null> = loadRemastered,
  fetchSource = fetchCorridor,
): Promise<U4Remastered | null> {
  const source = fetchSource();
  const r = await loadArt(shapes, lettering);
  if (r) void attachCorridor(r, source, fetchSource);
  return r;
}

export class U4Looks {
  private animator: U4Animator | null = null;

  constructor(
    /** The screen's own tiles (tiles.ts u4Tiles, grown to 1024): Ultima IV's, as Retro and PC EGA draw them. */
    private readonly screenTiles: Uint8Array,
    /** The player's files (SHAPES.EGA, and each look's own). */
    private readonly files: GameFiles,
    private readonly lettering: Promise<Lettering | null>,
    /** Remastered made: the game told (U4Game.remastered), so its drawing points map their tiles by it. */
    private readonly made: (r: U4Remastered) => void,
    private readonly load: (shapes: Uint8Array, lettering: Lettering | null) => Promise<U4Remastered | null> = loadRemasteredWhole,
  ) {}

  /**
   * What animates the screen's tiles (the Screen's constructor asks): Ultima IV's own, and Remastered's and each period
   * look's own once made.
   */
  readonly effects = (tiles: Uint8Array): TileEffects => (this.animator = new U4Animator(new U4TileEffects(tiles)));

  /** Look `kind`'s row, where the player's copy has it (the Upgrade's VGA only where the Upgrade is installed). */
  private row(kind: Tiles): PeriodLook | null {
    const row = PERIOD_LOOKS[kind];
    return row && (row.installed?.(this.files) ?? true) ? row : null;
  }

  /**
   * The set for Look `kind`, made: Remastered (a failure where its sheets cannot be had), a period look by its row
   * (its own tiles moving with Ultima IV's from now on), or none (a look Ultima IV has not, or the copy has not).
   */
  async make(kind: Tiles): Promise<StandardArt | null> {
    if (kind !== 'modern-pc') {
      const row = this.row(kind);
      if (!row) return null;
      const made = await row.make({ files: this.files, screenTiles: this.screenTiles, lettering: await this.lettering });
      if (made.effects) this.animator?.add(made.effects);
      return made.art;
    }
    const r = await this.load(this.files.get('SHAPES.EGA'), await this.lettering);
    // Not to be had (offline, a sheet not fetched): a failure, not "no set" - the screen then leaves it unmarked as
    // being made (Screen.setTileArt), and chosen again it is tried again, the set before drawn meanwhile.
    if (!r) throw new Error('Remastered could not be made: its sheets were not to be had');
    // Remastered's own cells (the stand-ins, the plates) in the screen's tiles too, at their numbers: the EGA page
    // under one is the player's own tile, and the screen reads no tile past its buffer.
    // (Past Ultima V's 512 Remastered's buffer holds nothing but them.)
    const end = Math.min(this.screenTiles.length, r.tiles.length);
    if (end > 512 * 128) this.screenTiles.set(r.tiles.subarray(512 * 128, end), 512 * 128);
    this.animator?.animate(r.tiles);
    this.made(r);
    return r.art;
  }

  /**
   * Look `kind`'s colours alone (Screen.makeSkin): its line view's ink, its frame's two colours, its sign's - none for
   * Remastered and PC EGA (the EGA's own), nor a look the copy has not.
   */
  makeSkin = async (kind: Tiles): Promise<Skin | null> => (kind === 'modern-pc' ? null : (this.row(kind)?.skin(this.files) ?? null));
}
