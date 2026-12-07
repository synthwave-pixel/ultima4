/**
 * shots.ts
 *
 * The party's shots by weapon (the owner's, 2026-12-07; the spec's "Shots by weapon"): what Enhanced draws in place of
 * 4D on each square of a shot's flight, as Ultima V draws the same weapons - the sling a stone, the bows an arrow
 * pointing its way, a thrown dagger and the magic axe spinning, flaming oil fire. Drawing only: the rules fly 4D as
 * ever, and Retro draws it (play.ts lays the shot where the Remastered art has it: remastered.ts shots).
 */

import type { ShotArt } from '../ui/newArt.ts';

/** What a square of a flight shows: a shot's kind (or evil's red sphere: foes.ts redCaster) and its frame. */
export interface Shot {
  kind: ShotArt | 'evil';
  frame: number;
}

const DAGGER = 2;
const SLING = 3;
const BOW = 7;
const CROSSBOW = 8;
const OIL = 9;
const MAGIC_AXE = 11;
const MAGIC_BOW = 13;

/** The shot weapon `w` flies, or null: the tile (the wand's 4E, and every weapon that is not thrown or shot). */
export function shotOf(w: number): ShotArt | null {
  if (w === SLING) return 'stone';
  if (w === BOW || w === CROSSBOW || w === MAGIC_BOW) return 'arrow';
  if (w === DAGGER) return 'dagger';
  if (w === MAGIC_AXE) return 'axe';
  if (w === OIL) return 'fire';
  return null;
}

/** The nearest of eight ways to (dx, dy) on the field (y grows south): 0 north, then clockwise; none (0, 0) north. */
export function heading(dx: number, dy: number): number {
  if (dx === 0 && dy === 0) return 0;
  return (Math.round(Math.atan2(dx, -dy) / (Math.PI / 4)) + 8) % 8;
}

/**
 * The shot `kind` on square (x, y) of a flight from `from`: an arrow pointing from there; a dagger or an axe turned a
 * quarter a square it has come (the farther of its two distances), fire flickering by the same; the rest one frame.
 */
export function shotAt(kind: Shot['kind'], from: readonly [number, number], x: number, y: number): Shot {
  const [dx, dy] = [x - from[0], y - from[1]];
  const far = Math.max(Math.abs(dx), Math.abs(dy));
  if (kind === 'arrow') return { kind, frame: heading(dx, dy) };
  if (kind === 'dagger' || kind === 'axe') return { kind, frame: far % 4 };
  if (kind === 'fire') return { kind, frame: far % 2 };
  return { kind, frame: 0 };
}
