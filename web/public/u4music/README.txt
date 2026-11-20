The Ultima IV Upgrade's music
=============================

LARGE.XMI is the music of Aridindae Dragon's "Ultima 4 Upgrade Patch",
v1.3 (music v3.15, VGA 1.15): nine General MIDI sequences in one file,
arrangements of the songs of the Apple II and Commodore 64 versions of
Ultima IV: Quest of the Avatar, composed for Origin Systems. The DOS game,
which the engine plays, had no music; the Upgrade added it. Its readme
thanks SpiritWind ("some music") and Minstrel ("more and better music"),
and says of the Upgrade: "this software is Freeware ... may be distributed
to anyone, anytime, with no restrictions". Its MIDI drivers (MIDPAK, The
Audio Solution) are not freeware and are not here: the engine plays its
own renders.

  The Moongates Ultima IV Annex, where the Upgrade was published:
                         http://www.moongates.com/u4

The engine plays them where web/src/u4/audio/soundMap.ts places them
(MUSIC_MAP; web/src/u4/game/music.ts keeps the music's state), in one of
four soundtracks (web/src/audio/soundtracks.ts; Ultima IV's picks in
web/src/u4/audio/tunes.ts), each arrangement rendered from LARGE.XMI to
Opus files beside it (npm run u4music; web/tools/music/), a folder to each:

  original/     the Upgrade's General MIDI arrangements, rendered through
                MuseScore General, a SoundFont shared under the MIT
                licence: FluidR3 (original version) by Frank Wen, Copyright
                (c) 2000-02; mono conversion (FluidR3Mono) by Michael
                Cowgill, Copyright (c) 2014-17; adaptation for
                MuseScore_General.sf2 by S. Christian Collins, Copyright
                (c) 2018-19; Temple Blocks by Ethan Winer, Copyright (c)
                2002; Drumline Cymbals by Michael Schorsch, Copyright (c)
                2016. Its licence and notices: MuseScore_General_License.md.
  remastered/   the same notes in the engine's own synthesized voices
                (web/src/audio/remaster.ts).
  celtic/ consort/ orchestra/ piano/ strings/
                the tunes arranged anew (web/tools/music/styles/) for
                General MIDI's instruments, rendered through MuseScore
                General as above: Classical's.
  grid/ newwave/ upsidedown/
                the tunes arranged anew for the engine's own synthesizers
                (web/tools/music/styles/engine.ts): Electronic's.

LARGE.XMI is the renders' source and is kept here for that, and for the
tests that read it; the game never plays it, only the Opus files. Each is
named for what it holds (a hash of its bytes: TOWNS.3fa9c01d.ogg), so a
tune rendered again is a new file to every player; the manifest
(web/src/u4/audio/u4MusicManifest.json) says which is which.

Ultima is a trademark of Electronic Arts. Neither the Upgrade nor this
engine is affiliated with or endorsed by Origin Systems or Electronic Arts.

  The nine, as the Upgrade's driver numbers them (its tune n is LARGE.XMI's
  sequence n-1), and where the engine plays each:

  1 TOWNS          the towns and villages, Magincia; the title; the story
                   from the fair on
  2 BRITANNIA      Britannia: afoot, ahorse, aboard ship, aloft
  3 DUNGEONS       the dungeons and the Abyss
  4 CASTLES        Lord British's castle, the Lycaeum, Empath Abbey,
                   Serpent's Hold
  5 RULEBRITANNIA  Rule Britannia: with Lord British; the end's voice
  6 SHOPS          the shops, the inns, the healers, the pubs, Hawkwind
  7 SHRINES        the shrines; Peer at a gem
  8 COMBAT         every fight
  9 FANFARE        the end, once, as the infinity is shown
