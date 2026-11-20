/**
 * u4render.ts
 *
 * Ultima IV's music, rendered: the Upgrade's nine (src/u4/audio/tunes.ts U4_TUNES, each a sequence of
 * public/u4music/LARGE.XMI) in every arrangement a soundtrack plays of it (U4_PICKS), by the shared render
 * (render.ts renderTunes), to web/public/u4music/<arrangement>/, with src/u4/audio/u4MusicManifest.json saying where
 * each file's loop lies. Run by hand when an arrangement's sound or the picks change, and commit what it writes:
 *
 *   npm run u4music                          every tune, every arrangement
 *   npm run u4music -- original              one arrangement
 *   npm run u4music -- strings piano TOWNS SHRINES
 *
 * Original and the sampled styles need MuseScore General in tools/music/.cache (tools/music/README.md).
 */

import { U4_TUNES } from '../../src/u4/audio/tunes.ts';
import { renderTunes } from './render.ts';

await renderTunes(U4_TUNES, process.argv.slice(2));
