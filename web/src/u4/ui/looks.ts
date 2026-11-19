/**
 * looks.ts
 *
 * Ultima IV's looks made for the screen (Screen.makeTiles, the Look in Appearance: enhanced.ts U4_LOOKS): PC EGA, the
 * player's own tiles whole on black (ui/egaTiles.ts, plan 8a), and Remastered, Ultima V's art by the map of plan 8c
 * (remastered.ts) - and what moves their tiles (animate.ts U4Animator). Both lettered by the port's own lettering
 * (the font, the runes' English, the border's caps), loaded alone: the Standard sheet is decoded once, by
 * loadRemastered, and only when Remastered is chosen.
 */

import type { Tiles } from '../../game/settings.ts';
import type { TileEffects } from '../../ui/animate.ts';
import { egaTileArt } from '../../ui/egaTiles.ts';
import { loadCaps, loadStandardFont } from '../../ui/loadArt.ts';
import type { StandardArt } from '../../ui/standardArt.ts';
import { U4Animator, U4TileEffects } from './animate.ts';
import { attachCorridor, fetchCorridor } from './corridorArt.ts';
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
    /** The player's SHAPES.EGA. */
    private readonly shapes: Uint8Array,
    private readonly lettering: Promise<Lettering | null>,
    /** Remastered made: the game told (U4Game.remastered), so its drawing points map their tiles by it. */
    private readonly made: (r: U4Remastered) => void,
    private readonly load: (shapes: Uint8Array, lettering: Lettering | null) => Promise<U4Remastered | null> = loadRemasteredWhole,
  ) {}

  /** What animates the screen's tiles (the Screen's constructor asks): Ultima IV's own, and Remastered's once made. */
  readonly effects = (tiles: Uint8Array): TileEffects => (this.animator = new U4Animator(new U4TileEffects(tiles)));

  /** The set for Look `kind`, made: PC EGA, Remastered (a failure where its sheets cannot be had), or none. */
  async make(kind: Tiles): Promise<StandardArt | null> {
    if (kind === 'pc-ega') {
      const art = egaTileArt(this.screenTiles, null);
      const l = await this.lettering;
      if (l) [art.font, art.runes, art.caps] = [l.font, l.runes, l.caps];
      return art;
    }
    if (kind !== 'modern-pc') return null;
    const r = await this.load(this.shapes, await this.lettering);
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
}
