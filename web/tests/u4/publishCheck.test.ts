import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { crc32 } from '../../src/install/crc32.ts';
import {
  blobId,
  check,
  failures,
  findPersonal,
  findQuotes,
  findWalkthrough,
  gameCorpus,
  isBinary,
  ownerStrings,
  report,
  walkthroughGrams,
} from '../../tools/u4-publish-check.ts';

/**
 * The publication check (tools/u4-publish-check.ts) on small made-up fixtures: no game file, no guide, no one's real
 * name. The owner here is a made-up Ada Lovelace, ada@example.org, whose login is ada. The fixtures' home folders are
 * put together from M and W, so that this file has none for the check to find in it.
 */

const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
/** The starts of a Mac's home folder and of Windows's. */
const M = '/Users/';
const W = 'C:\\Users\\';
const OWNER = ownerStrings({ name: 'Ada Lovelace', email: 'ada@example.org', user: 'ada' });

/** A made-up game: one "EXE" with two messages, one "TLK" with a line spread over two lines as the game keeps them. */
const GAME = [
  { name: 'AVATAR.EXE', bytes: enc('MZ\0\0The lantern hums a soft low\ntune.\0Farewell\0TOWN_1.ULT\0\x01\x02') },
  { name: 'TOWN.TLK', bytes: enc('Weary weaver\0I spin for\nthe folk of the vale.\0') },
  {
    name: 'BOOK.TXT',
    bytes: enc('Long ago the nine rivers were kept by the nine bridges of the plain, each by its keeper.'),
  },
];
const corpus = gameCorpus(GAME);

describe('the git blob id', () => {
  it('is git’s own: sha-1 of "blob <size>\\0" and the bytes', () => {
    expect(blobId(new Uint8Array(0))).toBe('e69de29bb2d1d6434b8b29ae775ad8c2e48c5391');
    expect(blobId(enc('hello\n'))).toBe('ce013625030ba8dba906f756967f9e9ca394464a');
  });

  it('calls a file binary as git does: a NUL in its first 8000 bytes', () => {
    expect(isBinary(enc('plain\ntext'))).toBe(false);
    expect(isBinary(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 1]))).toBe(true);
  });
});

describe('personal details', () => {
  it('finds the owner’s home folder, name, surname, email and account name, by line, without saying them', () => {
    const text = [
      `see ${M}ada/src/repo/docs/x.md`, // 1
      `${W}ada\\AppData and ${W.replaceAll('\\', '\\\\')}ada\\\\ in a string`, // 2
      'written by Ada Lovelace', // 3
      'Lovelace said so', // 4
      'mail ada@example.org', // 5
      'github.com/ada-example and the account ada', // 6
      `/home/runner/work and ${M}<name>/ and /home/deck/`, // 7: a runner's, a placeholder, the Deck's
      `and ${M}olaf/stuff`, // 8: someone else's
      `${M}alice/x, /home/bob2/y, ${W}u\\z`, // 9: the tests' made-up people
      'lovelace lowercased is not the surname', // 10
    ].join('\n');
    const hits = findPersonal(text, OWNER);
    expect(hits).toEqual([
      { line: 1, kind: 'the owner’s home folder' },
      { line: 2, kind: 'the owner’s home folder' },
      { line: 2, kind: 'the owner’s home folder' },
      { line: 3, kind: 'the owner’s name' },
      { line: 3, kind: 'the owner’s surname' },
      { line: 4, kind: 'the owner’s surname' },
      { line: 5, kind: 'the owner’s email' },
      { line: 8, kind: 'another home folder' },
    ]);
  });

  it('takes the account name from the email when it is long enough to be one', () => {
    const owner = ownerStrings({ name: 'Ada Lovelace', email: 'alovelace@example.org', user: 'ada' });
    expect(findPersonal('the alovelace account; alovelaceX is not it', owner)).toEqual([{ line: 1, kind: 'the owner’s account name' }]);
  });

  it('takes more strings from the command line, as "a given string"', () => {
    const owner = ownerStrings({ user: 'ada', extra: ['Countess'] });
    expect(findPersonal('the Countess of Lovelace', owner)).toEqual([{ line: 1, kind: 'a given string' }]);
  });
});

describe('Ultima IV’s text quoted', () => {
  it('finds a quote of three words or more from the game’s files, with its line and the file it is from', () => {
    const md = ['# Notes', 'He says "The lantern hums a soft low tune." and "Farewell".', 'The party walks "east of the town".'];
    expect(findQuotes('docs/a.md', md.join('\n'), corpus)).toEqual([
      { line: 2, words: 7, sources: ['AVATAR.EXE'], passage: false, literal: false },
    ]);
  });

  it('names each of the game’s files once, though both copies have it', () => {
    const both = gameCorpus([...GAME, GAME[0]]);
    expect(findQuotes('docs/a.md', '"The lantern hums a soft low tune."', both)[0].sources).toEqual(['AVATAR.EXE']);
  });

  it('follows a quote over a line break, as the documents are wrapped', () => {
    const md = 'one\nthe weaver: "I spin for\nthe folk of the vale" he says';
    expect(findQuotes('docs/a.md', md, corpus)).toEqual([{ line: 2, words: 8, sources: ['TOWN.TLK'], passage: false, literal: false }]);
  });

  it('finds code’s string literals, single-quoted, escaped, templates and regular expressions, as literals', () => {
    const ts = [
      "expect(line).toBe('The lantern hums a soft low tune.');",
      "expect(talk.job).toBe('\\nI spin for the folk');",
      "const s = 'not from the game at all';",
      'expect(said).toMatch(/I spin for\\nthe folk of/);',
      'const t = `${who}: I spin for the folk`;',
      '// the weaver: "I spin for the folk", in a comment',
    ].join('\n');
    expect(findQuotes('tests/u4/a.test.ts', ts, corpus)).toEqual([
      { line: 1, words: 7, sources: ['AVATAR.EXE'], passage: false, literal: true },
      { line: 2, words: 5, sources: ['TOWN.TLK'], passage: false, literal: true },
      { line: 4, words: 6, sources: ['TOWN.TLK'], passage: false, literal: true },
      { line: 5, words: 5, sources: ['TOWN.TLK'], passage: false, literal: true },
      { line: 6, words: 5, sources: ['TOWN.TLK'], passage: false, literal: false },
    ]);
  });

  it('finds a long passage of the game’s text even without quotes', () => {
    const md = 'Intro.\nAs the manual has it, long ago the nine rivers were kept by the nine bridges, more.';
    expect(findQuotes('docs/a.md', md, corpus)).toEqual([{ line: 2, words: 11, sources: ['BOOK.TXT'], passage: true, literal: false }]);
  });

  it('asks six words of a quote found only in the manuals’ prose, where three are any common phrase', () => {
    expect(findQuotes('docs/a.md', 'the "nine rivers were" and "the nine rivers"', corpus)).toEqual([]);
    expect(findQuotes('docs/a.md', '"the nine rivers were kept by"', corpus)).toEqual([
      { line: 1, words: 6, sources: ['BOOK.TXT'], passage: false, literal: false },
    ]);
  });

  it('passes over a file’s name, which the game keeps as a string too', () => {
    expect(findQuotes('src/u4/a.ts', "const f = 'TOWN_1.ULT'; // reads TOWN_1.ULT", corpus)).toEqual([]);
  });

  it('does not join two of the game’s strings into one', () => {
    expect(findQuotes('docs/a.md', '"soft low tune Farewell"', corpus)).toEqual([]);
  });
});

describe('the walkthroughs', () => {
  const guide = 'First walk to the far northern hills and dig beside the third crooked tree for the hidden key. Then return.';
  const grams = walkthroughGrams([guide], corpus);

  it('finds ten words in a row of a guide, by line', () => {
    expect(findWalkthrough('a\nb dig beside the third crooked tree for the hidden key c', grams)).toEqual([2]);
    expect(findWalkthrough('dig beside the third crooked tree for the key', grams)).toEqual([]);
  });

  it('leaves out what the guide quotes from the game itself', () => {
    const quoting = walkthroughGrams(['As the book says: Long ago the nine rivers were kept by the nine bridges of the plain.'], corpus);
    expect(findWalkthrough('long ago the nine rivers were kept by the nine bridges of the plain', quoting)).toEqual([]);
  });

  it('leaves out what two guides both say: a list everyone gives, not one guide’s writing', () => {
    const list = 'Amber Birch Cedar Dusk Ember Fern Grove Heath';
    const one = walkthroughGrams([`The virtues: ${list}.`], corpus);
    const two = walkthroughGrams([`The virtues: ${list}.`, `Remember the virtues: ${list}, always.`], corpus);
    expect(findWalkthrough(`The virtues: ${list}`, one)).toEqual([1]);
    expect(findWalkthrough(`The virtues: ${list}`, two)).toEqual([]);
  });
});

// A stored (uncompressed) zip of the files given, enough for readZip.
function zip(files: Record<string, Uint8Array>): Uint8Array {
  const parts: number[] = [];
  const central: number[] = [];
  const le = (n: number, bytes: number): number[] => Array.from({ length: bytes }, (_, i) => (n >>> (8 * i)) & 0xff);
  for (const [name, data] of Object.entries(files)) {
    const offset = parts.length;
    const n = Array.from(enc(name));
    const common = [...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(crc32(data), 4), ...le(data.length, 4), ...le(data.length, 4), ...le(n.length, 2), ...le(0, 2)]; // prettier-ignore
    parts.push(...le(0x04034b50, 4), ...le(20, 2), ...common, ...n, ...data);
    central.push(...le(0x02014b50, 4), ...le(20, 2), ...le(20, 2), ...common, ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(offset, 4), ...n); // prettier-ignore
  }
  const count = Object.keys(files).length;
  const eocd = [...le(0x06054b50, 4), ...le(0, 4), ...le(count, 2), ...le(count, 2), ...le(central.length, 4), ...le(parts.length, 4), ...le(0, 2)]; // prettier-ignore
  return new Uint8Array([...parts, ...central, ...eocd]);
}

describe('the check over a repository and its history', () => {
  let root = '';
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('reports game files, stray binaries, personal details, quotes and the guides, in the tree or only in the history', async () => {
    root = mkdtempSync(join(tmpdir(), 'publish-check-'));
    const repo = join(root, 'repo');
    const gamedata = join(root, 'gamedata');
    const put = (base: string, path: string, data: Uint8Array | string): void => {
      mkdirSync(dirname(join(base, path)), { recursive: true });
      writeFileSync(join(base, path), data);
    };
    const exe = GAME[0].bytes;
    const zipped = enc('a file only in the zip\0\x01');
    const tune = enc('MThd an upstream tune\0');
    const guide = 'First walk to the far northern hills and dig beside the third crooked tree for the hidden key.';
    put(gamedata, 'ultima4/AVATAR.EXE', exe);
    put(gamedata, 'ultima4/TOWN.TLK', GAME[1].bytes);
    put(gamedata, 'steam-ultima4/AVATAR.EXE', exe);
    put(gamedata, 'Ultima_IV.zip', zip({ 'ULTIMA4/ZIPPED.BIN': zipped }));
    put(gamedata, 'Ultima_V.zip', zip({ 'ultima5/upgrade/TUNE.XMI': tune }));
    put(gamedata, 'walkthroughs/guide.txt', guide);

    let who = ['Ada Lovelace', 'ada@example.org'];
    const git = (...args: string[]): string =>
      execFileSync('git', ['-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main', ...args], {
        cwd: repo,
        encoding: 'utf8',
        env: {
          PATH: process.env.PATH ?? '/usr/bin:/bin',
          GIT_AUTHOR_NAME: who[0],
          GIT_AUTHOR_EMAIL: who[1],
          GIT_COMMITTER_NAME: who[0],
          GIT_COMMITTER_EMAIL: who[1],
          GIT_CONFIG_NOSYSTEM: '1',
          HOME: root,
        },
      });
    mkdirSync(repo);
    git('init', '-q');
    // Upstream's one file, shared: a branch standing for ultima5/main.
    put(repo, 'shared.md', `from upstream, by ${M}ada/upstream\n`);
    put(repo, 'music/TUNE.XMI', tune);
    git('add', '.');
    git('commit', '-q', '-m', 'Upstream');
    git('branch', 'upstream');
    // The game's file, a guide and a home folder, committed and then taken out again.
    put(repo, 'data/AVATAR.BIN', exe);
    put(repo, 'notes/guide-copy.txt', guide);
    put(repo, 'docs/old.md', `was at ${M}ada/src/old\n`);
    git('add', '.');
    git('commit', '-q', '-m', `Add things from ${M}ada/Desktop`);
    git('rm', '-q', 'data/AVATAR.BIN', 'notes/guide-copy.txt', 'docs/old.md');
    put(repo, 'z.bin', zipped);
    put(repo, 'stray.bin', new Uint8Array(40000).fill(7, 1));
    put(repo, 'web/public/own-art.png', new Uint8Array(40000).fill(9, 1));
    put(repo, 'docs/u4-notes.md', `one\nThe game: "The lantern hums a soft low tune." See ${M}ada/src/u4/x.\n`);
    put(repo, 'docs/route.md', 'dig beside the third crooked tree for the hidden key\n');
    put(repo, 'web/tests/u4/PARTY.SAV', 'not the game’s, only its name\n');
    git('add', '.');
    git('commit', '-q', '-m', 'More');
    // A commit under another address, which a file then gives.
    who = ['A Studio', 'ann@other.example'];
    put(repo, 'docs/contact.md', 'write to ann@other.example\n');
    git('add', '.');
    git('commit', '-q', '-m', 'Contact');

    const r = await check({
      repo,
      upstream: 'upstream',
      gameDirs: [join(gamedata, 'ultima4'), join(gamedata, 'steam-ultima4')],
      zips: [join(gamedata, 'Ultima_IV.zip'), join(gamedata, 'Ultima_V.zip')],
      textFiles: GAME,
      walkthroughs: join(gamedata, 'walkthroughs'),
      owner: OWNER,
      quoteRoots: ['docs', 'web/tests/u4'],
      binaryLimit: 32 * 1024,
      allowBinary: ['web/public/'],
      allowGame: {},
      gameNames: ['AVATAR.EXE', 'TOWN.TLK', 'PARTY.SAV'],
    });

    expect(r.commits).toBe(4);
    expect(r.gameBytes).toEqual([
      { path: 'data/AVATAR.BIN', game: 'ultima4/AVATAR.EXE', inTree: false, shared: false },
      { path: 'music/TUNE.XMI', game: 'Ultima_V.zip:ultima5/upgrade/TUNE.XMI', inTree: true, shared: true },
      { path: 'z.bin', game: 'Ultima_IV.zip:ULTIMA4/ZIPPED.BIN', inTree: true, shared: false },
    ]);
    expect(r.gameNames).toEqual([{ path: 'web/tests/u4/PARTY.SAV', inTree: true }]);
    expect(r.binaries).toEqual([{ path: 'stray.bin', size: 40000, inTree: true }]);
    expect(r.personalTree).toEqual([
      { path: 'docs/contact.md', line: 1, kind: 'another address from the history', shared: false },
      { path: 'docs/u4-notes.md', line: 2, kind: 'the owner’s home folder', shared: false },
      { path: 'shared.md', line: 1, kind: 'the owner’s home folder', shared: true },
    ]);
    expect(r.personalHistory).toEqual([{ path: 'docs/old.md', kinds: ['the owner’s home folder'], versions: 1 }]);
    expect(r.messages.map((m) => m.kinds)).toEqual([['the owner’s home folder']]);
    expect(r.messages[0].commit).toMatch(/^[0-9a-f]{10}$/);
    expect(r.identities).toEqual([
      { kind: 'the owner’s name and email', commits: 3 },
      { kind: 'another address', commits: 1 },
    ]);
    expect(r.quotes).toEqual([
      { path: 'docs/u4-notes.md', line: 2, words: 7, sources: ['AVATAR.EXE'], passage: false, literal: false, shared: false },
    ]);
    expect(r.walkthroughFiles).toEqual([{ path: 'notes/guide-copy.txt', guide: 'guide.txt', inTree: false }]);
    expect(r.walkthroughText).toEqual([
      { path: 'docs/route.md', line: 1, lines: 1, inTree: true },
      { path: 'notes/guide-copy.txt', line: 1, lines: 1, inTree: false },
    ]);

    // To fix: the zip's file, the home folder and the other address in U4's own tree, and the guide's words; upstream's are listed only.
    expect(failures(r)).toBe(4);

    // The report gives counts and places, never the strings it looked for.
    const text = report(r);
    expect(text).toContain('- `docs/u4-notes.md`: 1, at line 2; the longest 7 words; from AVATAR.EXE');
    expect(text).toContain('- `docs/contact.md:1`: another address from the history');
    for (const secret of ['Lovelace', 'ada@example.org', 'ann@other', `${M}ada`, 'lantern hums']) expect(text).not.toContain(secret);
  });
});
