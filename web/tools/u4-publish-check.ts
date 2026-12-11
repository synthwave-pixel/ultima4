/**
 * u4-publish-check.ts (run by hand, before the repository is made public)
 *
 * Ultima IV's publication check (docs/u4-release-audit.md, step 13a): over the tree and every commit of the history
 * (`git rev-list --all`, every blob at every path it was ever at), what making the repository public would publish
 * that it should not.
 *
 * - **The game's files.** Every blob, by its git id, against every file in gamedata/ultima4, gamedata/steam-ultima4
 *   and gamedata/other and inside every zip under gamedata; any path named as one of the game's files; any binary blob
 *   over a size that is not in the allow-list of the repository's own art and media.
 * - **Personal details.** Home-folder paths (/Users/<name>/, /home/<name>/, C:\Users\<name>\) and the owner's name,
 *   surname, email and account name, and every other address the commits carry, in the files (binaries read too),
 *   the paths themselves and the commit messages; the commits' own author and committer addresses, counted. In a
 *   shared file, a line upstream's version has too is upstream's. The strings come from the local git config and the
 *   environment at run time (and `--personal=<string>`, or U4_PUBLISH_PERSONAL, comma-separated), and the report never
 *   says them: only their kind and where; a path that holds one is told without the path.
 * - **Ultima IV's text.** In Ultima IV's documents, tests, engine and tools, each quote ("...", “...”, a code span in
 *   prose, every literal in code) that is the game's own words (its .TLK and .EXE files, an EXEPACKed one unpacked
 *   too) of three words or more, or holds a run of four or more of them; six words where only the copies' .DOC and
 *   .TXT have them; and any run of ten of the game's words even unquoted; by file:line, the file it comes from and
 *   whether in code's literals; and the commit messages that quote it: for the owner's ruling. The report gives the
 *   places, never the words.
 * - **The walkthroughs.** No file of gamedata/walkthroughs, and no ten words in a row of one (but the game's own
 *   words, which the guides quote, and lists of names), anywhere in the tree, the history or the commit messages; the
 *   guides told by number, never by name.
 *
 * It exits 1 when the game's bytes, a guide, or a personal detail of Ultima IV's own (not ultima5's, which changes
 * upstream first) is in the tree; what is only in the history, and the quotes, are for the owner's ruling; 2 when it
 * cannot run (no game files, no owner in the git config, a damaged zip). Run from web/:
 *
 *   node --import ./tools/node-ts.mjs tools/u4-publish-check.ts [--out=<file>] [--tree=<ref>] [--personal=<string>]...
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { readZip } from '../src/install/zip.ts';
import { unpackExe } from '../src/u4/data/exepack.ts';

/** git's id of a blob: the SHA-1 of `blob <size>\0` and the bytes. */
export function blobId(bytes: Uint8Array): string {
  return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
}

/** Binary as git calls it: a NUL in the first 8000 bytes. */
export function isBinary(bytes: Uint8Array): boolean {
  return bytes.subarray(0, 8000).includes(0);
}

// ---- Personal details ----

export interface Owner {
  name?: string;
  email?: string;
  /** The login whose home folder is the owner's. */
  user?: string;
  strings: { kind: string; re: RegExp }[];
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = (s: string, flags: string): RegExp => new RegExp(`(?<![A-Za-z0-9])${escape(s)}(?![A-Za-z0-9])`, flags);

/**
 * What to look for: the owner's name (any case), surname (as written, a word), email (any case), the account name in
 * the email (a GitHub noreply address's login, or the part before the @ when it is five letters or more), the login
 * whose home folder is the owner's, and any more strings given.
 */
export function ownerStrings(o: { name?: string | undefined; email?: string | undefined; user?: string; extra?: string[] }): Owner {
  const strings: Owner['strings'] = [];
  const name = o.name?.trim();
  if (name) {
    strings.push({ kind: 'the owner’s name', re: new RegExp(escape(name).replace(/\s+/g, '\\s+'), 'gi') });
    const parts = name.split(/\s+/);
    const last = parts[parts.length - 1];
    if (parts.length > 1 && last.length >= 3) strings.push({ kind: 'the owner’s surname', re: word(last, 'g') });
  }
  const email = o.email?.trim();
  if (email) {
    strings.push({ kind: 'the owner’s email', re: new RegExp(escape(email), 'gi') });
    const local = email.split('@')[0];
    const account = /@users\.noreply\.github\.com$/i.test(email) ? local.replace(/^\d+\+/, '') : local;
    if (account.length >= 5) strings.push({ kind: 'the owner’s account name', re: word(account, 'gi') });
  }
  for (const s of o.extra ?? []) if (s.trim()) strings.push({ kind: 'a given string', re: word(s.trim(), 'gi') });
  return { ...(name ? { name } : {}), ...(email ? { email } : {}), ...(o.user ? { user: o.user } : {}), strings };
}

/** Home folders: macOS's and Linux's, and Windows's with one backslash or two (a string's). */
const HOME = /(?:\/Users\/|\/home\/|\b[A-Za-z]:(?:\\{1,2})Users(?:\\{1,2}))([A-Za-z0-9._-]+)/g;
/**
 * Logins no one owns: CI runners', a Steam Deck's, the placeholders the documents use, the made-up people of the tests
 * (a number after the name, or a login of one letter, the same).
 */
const GENERIC_HOMES = new Set(['runner', 'deck', 'user', 'username', 'you', 'yourname', 'me', 'name', 'example', 'someone', 'shared', 'public', 'default', 'guest', 'steam', 'root', 'home', 'dev', 'alice', 'bob', 'carol', 'dave', 'eve', 'erin', 'frank', 'gina', 'grace', 'heidi', 'zed']); // prettier-ignore
const generic = (login: string): boolean => login.length === 1 || GENERIC_HOMES.has(login.replace(/\d+$/, ''));

/** Each personal detail in the text, by line and kind, in reading order. */
export function findPersonal(text: string, owner: Owner): { line: number; kind: string }[] {
  const hits: { line: number; at: number; kind: string }[] = [];
  text.split('\n').forEach((s, i) => {
    for (const m of s.matchAll(HOME)) {
      const login = m[1].toLowerCase();
      if (owner.user && login === owner.user.toLowerCase()) hits.push({ line: i + 1, at: m.index, kind: 'the owner’s home folder' });
      else if (!generic(login)) hits.push({ line: i + 1, at: m.index, kind: 'another home folder' });
    }
    for (const { kind, re } of owner.strings) for (const m of s.matchAll(re)) hits.push({ line: i + 1, at: m.index, kind });
  });
  return hits.sort((a, b) => a.line - b.line || a.at - b.at).map(({ line, kind }) => ({ line, kind }));
}

// ---- The game's words ----

export interface Corpus {
  /** Each file's words, lowercased, one space apart, ` | ` between its strings, a space at each end. */
  files: { name: string; text: string }[];
  /** All of them, ` | ` between files. */
  all: string;
  trigrams: Set<string>;
}

/** Words as the check compares them: runs of letters and digits, lowercased, each with its offset. */
function words(text: string): { w: string; at: number }[] {
  return Array.from(text.matchAll(/[A-Za-z0-9]+/g), (m) => ({ w: m[0].toLowerCase(), at: m.index }));
}

/** The game's strings: runs of bytes between control characters (tab and line breaks are text), in Latin-1. */
function strings(bytes: Uint8Array): string[] {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i <= bytes.length; i++) {
    const b = i < bytes.length ? bytes[i] : 0;
    if (b < 0x20 && b !== 9 && b !== 10 && b !== 13) {
      if (i > start) out.push(Buffer.from(bytes.subarray(start, i)).toString('latin1'));
      start = i + 1;
    }
  }
  return out;
}

/** The words of the game's files given; an EXEPACKed .EXE read unpacked too. */
export function gameCorpus(files: { name: string; bytes: Uint8Array }[]): Corpus {
  const out: Corpus['files'] = [];
  const trigrams = new Set<string>();
  for (const { name, bytes } of files) {
    const images = [bytes];
    if (/\.EXE$/i.test(name))
      try {
        images.push(unpackExe(bytes));
      } catch {
        // Not EXEPACKed: its strings are as they are.
      }
    const segments: string[] = [];
    for (const image of images)
      for (const s of strings(image)) {
        const ws = words(s).map((x) => x.w);
        if (ws.length === 0) continue;
        segments.push(ws.join(' '));
        for (let i = 0; i + 2 < ws.length; i++) trigrams.add(`${ws[i]} ${ws[i + 1]} ${ws[i + 2]}`);
      }
    out.push({ name, text: ` ${segments.join(' | ')} ` });
  }
  return { files: out, all: out.map((f) => f.text).join('|'), trigrams };
}

function inCorpus(ws: string[], corpus: Corpus): boolean {
  for (let i = 0; i + 2 < ws.length; i++) if (!corpus.trigrams.has(`${ws[i]} ${ws[i + 1]} ${ws[i + 2]}`)) return false;
  return corpus.all.includes(` ${ws.join(' ')} `);
}

const FILE_NAME = /^[\w-]+\.[A-Za-z0-9]{1,3}$/;
/** The manuals and notes beside the game: prose, where a short quote is as likely a common phrase. */
const PROSE = /\.(DOC|TXT)$/i;
const PROSE_WORDS = 6;

export interface QuoteHit {
  line: number;
  words: number;
  /** The game's files it is in. */
  sources: string[];
  /** Found as a run of the game's words outside any quote. */
  passage: boolean;
  /** In code's string, template or regular expression literal (what a build keeps), not a comment or prose. */
  literal: boolean;
}

const lineOf = (text: string): ((at: number) => number) => {
  const breaks: number[] = [];
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) breaks.push(i);
  return (at) => {
    let lo = 0;
    let hi = breaks.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (breaks[mid] < at) lo = mid + 1;
      else hi = mid;
    }
    return lo + 1;
  };
};

interface Span {
  at: number;
  end: number;
  body: string;
}

/**
 * The quoted spans of a text: "...", “...” within a paragraph, and in prose a code span (`...`); in code, every
 * literal too, and where they are.
 */
function quoted(path: string, text: string): { spans: Span[]; literals: Span[] } {
  const spans: Span[] = [];
  const literals: Span[] = [];
  const code = /\.[cm]?[jt]s$/.test(path);
  const marks = code ? /"([^"]+)"|“([^”]+)”/g : /"([^"]+)"|“([^”]+)”|`([^`]+)`/g;
  const paragraphs = /(?:[^\n]|\n(?![ \t]*\n))+/g;
  for (const p of text.matchAll(paragraphs))
    for (const m of p[0].matchAll(marks)) {
      const at = p.index + m.index;
      spans.push({ at, end: at + m[0].length, body: m[1] ?? m[2] ?? m[3] });
    }
  if (code) {
    const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, false);
    const visit = (node: ts.Node): void => {
      if (
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateLiteralToken(node) ||
        ts.isRegularExpressionLiteral(node)
      )
        literals.push({ at: node.getStart(sf), end: node.end, body: node.text });
      if (ts.isTemplateExpression(node)) {
        visit(node.head);
        for (const s of node.templateSpans) {
          visit(s.expression);
          visit(s.literal);
        }
        return;
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return { spans: [...spans, ...literals], literals };
}

/** Words, not letters standing alone (a picture drawn in a string, the bytes of a table): half of them, two at least. */
const wordy = (ws: string[]): boolean => ws.filter((w) => w.length > 1).length >= Math.max(2, ws.length / 2);

/** Inside a longer quote, this many of the game's words in a row at least: three there are any phrase. */
const PART_WORDS = 4;

/**
 * The game's words in a file: each quote that is one of the game's strings (or a stretch of one) of `minWords` or
 * more, or holds a run of PART_WORDS or more of them (the longest is told); and each run of `passageWords` or more
 * that no longer quote already tells; by line, in order.
 */
export function findQuotes(path: string, text: string, corpus: Corpus, minWords = 3, passageWords = 10): QuoteHit[] {
  const clean = text.replace(/\\[nrt]/g, '  ');
  const line = lineOf(clean);
  const sources = (ws: string[]): string[] => [
    ...new Set(corpus.files.filter((f) => f.text.includes(` ${ws.join(' ')} `)).map((f) => f.name)),
  ];
  const whole = (ws: string[]): boolean => corpus.all.includes(` ${ws.join(' ')} `);
  const tri = (ws: string[], i: number): boolean => corpus.trigrams.has(`${ws[i]} ${ws[i + 1]} ${ws[i + 2]}`);
  /** The stretches of `ws` the game has whole, `least` words or more, as [from, to) - the longest first at each start. */
  const runs = (ws: string[], least: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i + 2 < ws.length; ) {
      if (!tri(ws, i)) {
        i++;
        continue;
      }
      let j = i + 3;
      while (j < ws.length && tri(ws, j - 2)) j++;
      for (let k = i; j - k >= least; ) {
        let m = k + 3;
        while (m < j && whole(ws.slice(k, m + 1))) m++;
        if (m - k >= least && whole(ws.slice(k, m))) {
          out.push([k, m]);
          k = m;
        } else k++;
      }
      i = j;
    }
    return out;
  };
  const hits: (QuoteHit & { at: number; end: number })[] = [];
  const seen = new Set<string>();
  const { spans, literals } = quoted(path, clean);
  const literal = (at: number): boolean => literals.some((l) => l.at <= at && at < l.end);
  for (const q of spans) {
    let ws = words(q.body).map((x) => x.w);
    // A file's name (LCB_1.ULT), which the game keeps among its strings too, is not its words.
    if (ws.length < minWords || FILE_NAME.test(q.body.trim())) continue;
    if (!inCorpus(ws, corpus)) {
      // Inside a longer quote, a run with two words of four letters or more, not small words any sentence has.
      const best = runs(ws, PART_WORDS)
        .filter(([k, m]) => ws.slice(k, m).filter((w) => w.length >= 4).length >= 2)
        .sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
      if (!best) continue;
      ws = ws.slice(best[0], best[1]);
    }
    // Only in the manuals' prose (a .DOC or .TXT), three words are any common phrase: six are asked there.
    if (!wordy(ws)) continue;
    const from = sources(ws);
    if (ws.length < PROSE_WORDS && from.every((f) => PROSE.test(f))) continue;
    const key = `${line(q.at)} ${ws.join(' ')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({ at: q.at, end: q.end, line: line(q.at), words: ws.length, sources: from, passage: false, literal: literal(q.at) });
  }
  // Runs of the game's words anywhere, told where no quote as long already tells them.
  const all = words(clean);
  const ws = all.map((x) => x.w);
  const quotes = [...hits];
  for (const [k, m] of runs(ws, passageWords)) {
    const from = all[k].at;
    const to = all[m - 1].at;
    if (!wordy(ws.slice(k, m)) || quotes.some((q) => q.at <= to && from < q.end && q.words >= m - k)) continue;
    hits.push({
      at: from,
      end: to,
      line: line(from),
      words: m - k,
      sources: sources(ws.slice(k, m)),
      passage: true,
      literal: literal(from),
    });
  }
  return hits.sort((a, b) => a.at - b.at).map(({ at: _, end: __, ...h }) => h);
}

// ---- The walkthroughs ----

const GUIDE_RUN = 10;
/** The small words of English prose: ten words in a row with one of these at most are a list (names, places, items). */
const SMALL = new Set('the of and to a an in is it that for on with as at by be this from or are you your will then there if not he she they his her when can go get i we all one'.split(' ')); // prettier-ignore

/**
 * Every ten words in a row of the guides, but those that are the game's own words (which the guides quote) and lists
 * (one small word in ten at most: the virtues in order, a row of names, which any guide writes the same). `counts`, if
 * given, is told how many each guide keeps, so a guide left with none is seen.
 */
export function walkthroughGrams(texts: string[], corpus: Corpus, counts?: number[]): Set<string> {
  const game = new Set<string>();
  for (const f of corpus.files)
    for (const seg of f.text.split('|')) {
      const ws = seg.trim().split(' ');
      for (let i = 0; i + GUIDE_RUN <= ws.length; i++) game.add(ws.slice(i, i + GUIDE_RUN).join(' '));
    }
  const grams = new Set<string>();
  for (const t of texts) {
    const ws = words(t).map((x) => x.w);
    const own = new Set<string>();
    for (let i = 0; i + GUIDE_RUN <= ws.length; i++) {
      const run = ws.slice(i, i + GUIDE_RUN);
      if (run.filter((w) => SMALL.has(w)).length <= 1) continue;
      const g = run.join(' ');
      if (!game.has(g)) own.add(g);
    }
    for (const g of own) grams.add(g);
    counts?.push(own.size);
  }
  return grams;
}

/** The lines where ten words of a guide begin. */
export function findWalkthrough(text: string, grams: Set<string>): number[] {
  if (grams.size === 0) return [];
  const all = words(text);
  const line = lineOf(text);
  const lines = new Set<number>();
  for (let i = 0; i + GUIDE_RUN <= all.length; i++) {
    let g = all[i].w;
    for (let k = 1; k < GUIDE_RUN; k++) g += ` ${all[i + k].w}`;
    if (grams.has(g)) lines.add(line(all[i].at));
  }
  return [...lines].sort((a, b) => a - b);
}

// ---- The check ----

export interface CheckOptions {
  repo: string;
  /** The tree to be published (HEAD if not given). */
  tree?: string;
  /** ultima5's tree: a file the same there is shared, and in a file changed here, a line upstream's has too. */
  upstream: string;
  gameDirs: string[];
  zips: string[];
  /** The game's text, for the quotes and to leave the guides' quotes of it out. */
  textFiles: { name: string; bytes: Uint8Array }[];
  walkthroughs: string;
  owner: Owner;
  /** Path prefixes whose files are read for Ultima IV's text. */
  quoteRoots: string[];
  binaryLimit: number;
  /** Path prefixes of the repository's own art and media. */
  allowBinary: string[];
  /** Paths holding a game's file on purpose, and why. */
  allowGame: Record<string, string>;
  /** The game's file names: a path so named is listed. */
  gameNames: string[];
}

export interface CheckResult {
  head: string;
  commits: number;
  blobs: number;
  gameBytes: { path: string; game: string; inTree: boolean; shared: boolean; allowed?: string }[];
  gameNames: { path: string; inTree: boolean }[];
  binaries: { path: string; size: number; inTree: boolean }[];
  /** Line 0: in a binary. */
  personalTree: { path: string; line: number; kind: string; shared: boolean }[];
  personalHistory: { path: string; kinds: string[]; versions: number }[];
  /** Paths that themselves hold a personal detail, told without the path. */
  personalPaths: { path: string; inTree: boolean }[];
  messages: { commit: string; kinds: string[] }[];
  /** Commit messages quoting Ultima IV: the longest quote's words. */
  messageText: { commit: string; words: number }[];
  identities: { kind: string; commits: number }[];
  quotes: (QuoteHit & { path: string; shared: boolean })[];
  walkthroughFiles: { path: string; guide: string; inTree: boolean }[];
  walkthroughText: { path: string; line: number; lines: number; inTree: boolean }[];
  /** Each guide's runs looked for. */
  guideRuns: number[];
  limit: number;
}

/** Every file under a folder (symbolic links followed), as [path from the folder, full path]. */
function walk(dir: string, rel = ''): [string, string][] {
  if (!existsSync(dir)) return [];
  const out: [string, string][] = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const r = rel ? `${rel}/${name}` : name;
    if (statSync(full).isDirectory()) out.push(...walk(full, r));
    else out.push([r, full]);
  }
  return out;
}

/** Each blob's bytes, from `git cat-file --batch`, a few hundred at a time. */
function* blobContents(repo: string, ids: string[]): Generator<[string, Uint8Array]> {
  for (let n = 0; n < ids.length; n += 400) {
    const chunk = ids.slice(n, n + 400);
    const out = execFileSync('git', ['cat-file', '--batch'], { cwd: repo, input: chunk.join('\n') + '\n', maxBuffer: 1 << 30 });
    let p = 0;
    for (const id of chunk) {
      const nl = out.indexOf(10, p);
      const size = Number(out.subarray(p, nl).toString().split(' ')[2]);
      yield [id, out.subarray(nl + 1, nl + 1 + size)];
      p = nl + 1 + size + 1;
    }
  }
}

const sortBy = <T extends { path: string }>(xs: T[], line?: (x: T) => number): T[] =>
  xs.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : (line?.(a) ?? 0) - (line?.(b) ?? 0)));

/** A blob's path and id pairs from `ls-tree -r -z`. */
function lsTree(out: string): [string, string][] {
  const pairs: [string, string][] = [];
  for (const e of out.split('\0')) {
    const tab = e.indexOf('\t');
    if (tab < 0) continue;
    const [, type, id] = e.slice(0, tab).split(' ');
    if (type === 'blob') pairs.push([e.slice(tab + 1), id]);
  }
  return pairs;
}

export async function check(o: CheckOptions): Promise<CheckResult> {
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: o.repo, encoding: 'utf8', maxBuffer: 1 << 30 });
  const refs = ['--exclude=refs/stash', '--all'];
  const treeRef = o.tree ?? 'HEAD';
  const head = git('rev-parse', '--short=10', treeRef).trim();
  const commits = git('rev-list', ...refs)
    .split('\n')
    .filter(Boolean).length;

  // Every blob of the history at every path it was ever at: the path rev-list first saw it at, and each commit's own
  // changes (merges against each parent).
  const pathsOf = new Map<string, Set<string>>();
  const seenAt = (id: string, path: string): void => {
    const s = pathsOf.get(id) ?? new Set<string>();
    s.add(path);
    pathsOf.set(id, s);
  };
  for (const l of git('rev-list', '--objects', ...refs).split('\n')) {
    const sp = l.indexOf(' ');
    if (sp >= 0) seenAt(l.slice(0, sp), l.slice(sp + 1));
  }
  for (const l of git('log', ...refs, '--raw', '-m', '--root', '--no-renames', '--no-abbrev', '--format=').split('\n')) {
    const m = /^:\d+ \d+ [0-9a-f]+ ([0-9a-f]+) \w+\t(.*)$/.exec(l);
    if (m && !/^0+$/.test(m[1])) seenAt(m[1], m[2]);
  }
  const sizes = new Map<string, number>();
  const types = execFileSync('git', ['cat-file', '--batch-check=%(objecttype) %(objectname) %(objectsize)'], {
    cwd: o.repo,
    input: [...pathsOf.keys()].join('\n') + '\n',
    encoding: 'utf8',
    maxBuffer: 1 << 30,
  });
  for (const l of types.split('\n')) {
    const [type, id, size] = l.split(' ');
    if (type === 'blob') sizes.set(id, Number(size));
  }
  const everyPath = new Set<string>();
  for (const [id, ps] of pathsOf) if (sizes.has(id)) for (const p of ps) everyPath.add(p);

  // The tree, and upstream's files.
  const tree = new Map<string, string[]>();
  const treePaths = new Set<string>();
  for (const [path, id] of lsTree(git('ls-tree', '-r', '-z', treeRef))) {
    tree.set(id, [...(tree.get(id) ?? []), path]);
    treePaths.add(path);
  }
  let upstream = new Map<string, string>();
  try {
    upstream = new Map(lsTree(git('ls-tree', '-r', '-z', o.upstream)));
  } catch {
    // No upstream here: nothing is called shared.
  }
  const upstreamLines = new Map<string, Set<string>>();
  /** Shared: upstream's file, the same; or in a file changed here, a line upstream's version has too. */
  const shared = (path: string, id: string, text?: string, line?: number): boolean => {
    const up = upstream.get(path);
    if (!up) return false;
    if (up === id) return true;
    if (text === undefined || !line) return false;
    if (!upstreamLines.has(path)) upstreamLines.set(path, new Set(git('cat-file', 'blob', up).split('\n')));
    return upstreamLines.get(path)?.has(text.split('\n')[line - 1]) ?? false;
  };

  // The game's files, by blob id: the folders' files, each zip, and each file in it (an empty file is no one's).
  const game = new Map<string, string>();
  const add = (bytes: Uint8Array, label: string): void => {
    if (bytes.length === 0) return;
    const id = blobId(bytes);
    if (!game.has(id)) game.set(id, label);
  };
  for (const dir of o.gameDirs) for (const [rel, full] of walk(dir)) add(readFileSync(full), `${basename(dir)}/${rel}`);
  for (const z of o.zips) {
    const bytes = new Uint8Array(readFileSync(z));
    add(bytes, basename(z));
    for (const e of await readZip(bytes)) {
      if (e.damaged) throw new Error(`${basename(z)}: ${e.path} does not read whole`);
      add(e.data, `${basename(z)}:${e.path}`);
    }
  }
  // The guides by number, never by name: their names are private too.
  const guides = walk(o.walkthroughs);
  const guideIds = new Map(guides.map(([, full], i) => [blobId(readFileSync(full)), `guide ${i + 1}`]));
  const corpus = gameCorpus(o.textFiles);
  const guideRuns: number[] = [];
  const grams = walkthroughGrams(
    guides.map(([, full]) => readFileSync(full, 'utf8')),
    corpus,
    guideRuns,
  );

  // The commits' own names and addresses; every address that is neither the owner's nor a noreply one is looked for too.
  const noreply = (e: string): boolean => /(^|[@.+])noreply[@.]|@users\.noreply\.github\.com$/i.test(e);
  const counts = new Map<string, number>();
  const others = new Set<string>();
  const isOwners = (e: string): boolean => !!o.owner.email && e.toLowerCase() === o.owner.email.toLowerCase();
  for (const c of git('log', ...refs, '--format=%an%x1f%ae%x1f%cn%x1f%ce%x1e').split('\x1e')) {
    const f = c.trim().split('\x1f');
    if (f.length < 4) continue;
    const [an, ae, cn, ce] = f;
    const owner = [ae, ce].some(isOwners) || [an, cn].some((n) => !!o.owner.name && n.toLowerCase() === o.owner.name.toLowerCase());
    const kind = owner ? 'the owner’s name and email' : noreply(ae) && noreply(ce) ? 'a noreply address' : 'another address';
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    for (const e of [ae, ce]) if (e.includes('@') && !noreply(e) && !isOwners(e)) others.add(e.toLowerCase());
  }
  const identities: CheckResult['identities'] = [];
  for (const kind of ['the owner’s name and email', 'another address', 'a noreply address'])
    if (counts.has(kind)) identities.push({ kind, commits: counts.get(kind) ?? 0 });
  const owner: Owner = {
    ...o.owner,
    strings: [
      ...o.owner.strings,
      ...[...others].map((e) => ({ kind: 'another address from the history', re: new RegExp(escape(e), 'gi') })),
    ],
  };

  // A path that itself names the owner is told without the path, here and everywhere it would be printed.
  const personalPaths: CheckResult['personalPaths'] = [];
  const hidden = new Map<string, string>();
  for (const path of everyPath) {
    const kinds = [...new Set(findPersonal(path, owner).map((h) => h.kind))];
    if (kinds.length === 0) continue;
    hidden.set(path, `(a path holding ${kinds.join(', ')})`);
    personalPaths.push({ path: hidden.get(path) ?? '', inTree: treePaths.has(path) });
  }
  const shown = (path: string): string => hidden.get(path) ?? path;

  const r: CheckResult = {
    head,
    commits,
    blobs: sizes.size,
    gameBytes: [],
    gameNames: [],
    binaries: [],
    personalTree: [],
    personalHistory: [],
    personalPaths,
    messages: [],
    messageText: [],
    identities,
    quotes: [],
    walkthroughFiles: [],
    walkthroughText: [],
    guideRuns,
    limit: o.binaryLimit,
  };
  const history = new Map<string, { kinds: Set<string>; versions: number }>();
  const guideText = new Map<string, { line: number; lines: number; inTree: boolean }>();
  const decoder = new TextDecoder();
  const inQuoteRoots = (p: string): boolean => o.quoteRoots.some((root) => p.startsWith(root));

  for (const [id, bytes] of blobContents(o.repo, [...sizes.keys()])) {
    // Where the tree has it, and every other path it was ever at (only in the history there).
    const treeAt = tree.get(id) ?? [];
    const pastAt = [...(pathsOf.get(id) ?? [])].filter((p) => !treeAt.includes(p));
    const everywhere: [string, boolean][] = [
      ...treeAt.map((p): [string, boolean] => [p, true]),
      ...pastAt.map((p): [string, boolean] => [p, false]),
    ];
    const gameFile = game.get(id);
    if (gameFile)
      for (const [path, inTree] of everywhere) {
        const allowed = o.allowGame[path];
        r.gameBytes.push({ path: shown(path), game: gameFile, inTree, shared: shared(path, id), ...(allowed ? { allowed } : {}) });
      }
    const guide = guideIds.get(id);
    if (guide) for (const [path, inTree] of everywhere) r.walkthroughFiles.push({ path: shown(path), guide, inTree });
    const binary = isBinary(bytes);
    if (binary && !gameFile && bytes.length > o.binaryLimit)
      for (const [path, inTree] of everywhere)
        if (!o.allowBinary.some((a) => path.startsWith(a))) r.binaries.push({ path: shown(path), size: bytes.length, inTree });
    // A binary is read for personal details too (its metadata, a text chunk), as Latin-1, with no line to tell.
    const text = binary ? Buffer.from(bytes).toString('latin1') : decoder.decode(bytes);
    const personal = binary
      ? [...new Set(findPersonal(text, owner).map((h) => h.kind))].map((kind) => ({ line: 0, kind }))
      : findPersonal(text, owner);
    const guideLines = binary ? [] : findWalkthrough(text, grams);
    // What the bytes say is told once: at the tree's paths if the tree has them, else at each path of the history.
    const inTree = treeAt.length > 0;
    for (const path of inTree ? treeAt : pastAt) {
      if (inTree) {
        for (const h of personal) r.personalTree.push({ path: shown(path), ...h, shared: shared(path, id, text, h.line) });
        if (!binary && inQuoteRoots(path))
          for (const q of findQuotes(path, text, corpus))
            r.quotes.push({ path: shown(path), ...q, shared: shared(path, id, text, q.line) });
      } else if (personal.length > 0) {
        const h = history.get(shown(path)) ?? { kinds: new Set<string>(), versions: 0 };
        for (const p of personal) h.kinds.add(p.kind);
        h.versions++;
        history.set(shown(path), h);
      }
      if (guideLines.length > 0) {
        const key = `${inTree ? 'tree' : 'history'}\0${shown(path)}`;
        if (!guideText.has(key)) guideText.set(key, { line: guideLines[0], lines: guideLines.length, inTree });
      }
    }
  }
  for (const [path, h] of history) r.personalHistory.push({ path, kinds: [...h.kinds].sort(), versions: h.versions });
  for (const [key, g] of guideText) r.walkthroughText.push({ path: key.split('\0')[1], ...g });

  // The paths named as the game's files (but those that are its bytes, listed already).
  const names = new Set(o.gameNames.map((n) => n.toUpperCase()));
  const bytesAt = new Set(r.gameBytes.map((g) => g.path));
  for (const path of everyPath)
    if (names.has(basename(path).toUpperCase()) && !bytesAt.has(shown(path)))
      r.gameNames.push({ path: shown(path), inTree: treePaths.has(path) });

  // The commit messages: personal details, the game's words, a guide's.
  for (const c of git('log', ...refs, '--format=%H%x1f%B%x1e').split('\x1e')) {
    const [hash, body = ''] = c.trim().split('\x1f');
    if (!hash) continue;
    const commit = hash.slice(0, 10);
    const kinds = [...new Set(findPersonal(body, owner).map((h) => h.kind))];
    if (kinds.length > 0) r.messages.push({ commit, kinds });
    const quotes = findQuotes('message.md', body, corpus);
    if (quotes.length > 0) r.messageText.push({ commit, words: Math.max(...quotes.map((q) => q.words)) });
    const lines = findWalkthrough(body, grams);
    if (lines.length > 0) r.walkthroughText.push({ path: `commit ${commit}`, line: lines[0], lines: lines.length, inTree: false });
  }
  sortBy(r.gameBytes);
  sortBy(r.gameNames);
  sortBy(r.binaries);
  sortBy(r.personalTree, (x) => x.line);
  sortBy(r.personalHistory);
  sortBy(r.personalPaths);
  sortBy(r.quotes, (x) => x.line);
  sortBy(r.walkthroughFiles);
  sortBy(r.walkthroughText);
  return r;
}

/**
 * What must change before the repository is public: the game's bytes, a guide, or a personal detail (in a file or a
 * path) in Ultima IV's own tree. Upstream's own lines and files change upstream first, so they are listed, not counted.
 */
export function failures(r: CheckResult): number {
  return (
    r.gameBytes.filter((g) => g.inTree && !g.allowed && !g.shared).length +
    r.walkthroughFiles.filter((w) => w.inTree).length +
    r.walkthroughText.filter((w) => w.inTree).length +
    r.personalTree.filter((p) => !p.shared).length +
    r.personalPaths.filter((p) => p.inTree).length
  );
}

/** A quote this long or longer is listed on its own as well. */
const LONG = 10;

/** The report: counts and places, never the strings looked for nor the game's words. */
export function report(r: CheckResult): string {
  const where = (inTree: boolean): string => (inTree ? 'in the tree' : 'only in the history');
  const place = (p: { path: string; line: number }): string => (p.line === 0 ? `\`${p.path}\` (a binary)` : `\`${p.path}:${p.line}\``);
  const out: string[] = [];
  const section = (title: string, lines: string[], none = 'None.'): void => {
    out.push('', `### ${title}`, '', ...(lines.length > 0 ? lines : [none]));
  };
  out.push(`The tree at \`${r.head}\`; ${r.commits} commits, ${r.blobs} blobs. ${failures(r)} to fix before publishing.`);
  section(
    `The game's files, byte for byte (${r.gameBytes.length})`,
    r.gameBytes.map(
      (g) =>
        `- \`${g.path}\` = \`${g.game}\`, ${where(g.inTree)}${g.shared ? ' (shared file, from ultima5)' : ''}${g.allowed ? `; allowed: ${g.allowed}` : ''}`,
    ),
  );
  section(
    `Paths named as the game's files (${r.gameNames.length})`,
    r.gameNames.map((g) => `- \`${g.path}\`, ${where(g.inTree)}`),
  );
  section(
    `Binary blobs over ${Math.round(r.limit / 1024)} KiB outside the allow-list (${r.binaries.length})`,
    r.binaries.map((b) => `- \`${b.path}\`, ${Math.round(b.size / 1024)} KiB, ${where(b.inTree)}`),
  );
  const own = r.personalTree.filter((p) => !p.shared);
  const shared = r.personalTree.filter((p) => p.shared);
  section(
    `Personal details in Ultima IV's own lines (${own.length})`,
    own.map((p) => `- ${place(p)}: ${p.kind}`),
  );
  section(
    `Personal details in upstream's own lines, from ultima5 (${shared.length})`,
    shared.map((p) => `- ${place(p)}: ${p.kind}`),
  );
  section(
    `Personal details only in the history (${r.personalHistory.length} paths)`,
    r.personalHistory.map((p) => `- \`${p.path}\`: ${p.kinds.join(', ')}, in ${p.versions} version${p.versions === 1 ? '' : 's'}`),
  );
  section(
    `Paths that hold a personal detail themselves (${r.personalPaths.length})`,
    r.personalPaths.map((p) => `- ${p.path}, ${where(p.inTree)}`),
  );
  const byKind = new Map<string, string[]>();
  for (const m of r.messages) for (const k of m.kinds) byKind.set(k, [...(byKind.get(k) ?? []), m.commit]);
  section(
    `Commit messages with personal details (${r.messages.length})`,
    [...byKind].map(([k, cs]) => `- ${k}: ${cs.length} (${cs.map((c) => `\`${c}\``).join(', ')})`),
  );
  section(
    'The commits’ authors and committers',
    r.identities.map((i) => `- ${i.kind}: ${i.commits} commits`),
  );
  const q = r.quotes;
  const byFile = new Map<string, CheckResult['quotes']>();
  for (const x of q) byFile.set(x.path, [...(byFile.get(x.path) ?? []), x]);
  section(
    `Ultima IV's text in its documents, tests, engine and tools, by file (${q.length}: ${q.filter((x) => !x.passage).length} quotes, ${q.filter((x) => x.passage).length} unquoted runs; ${q.filter((x) => x.literal).length} in code's literals)`,
    [...byFile].map(([path, xs]) => {
      const lines = [...new Set(xs.map((x) => x.line))];
      const sources = [...new Set(xs.flatMap((x) => x.sources))].sort();
      const literals = xs.filter((x) => x.literal).length;
      const sharedLines = xs.filter((x) => x.shared).length;
      return (
        `- \`${path}\`: ${xs.length}, at line${lines.length === 1 ? '' : 's'} ${lines.join(', ')}; ` +
        `the longest ${Math.max(...xs.map((x) => x.words))} words; from ${sources.join(', ')}` +
        `${literals > 0 ? `; ${literals} in literals` : ''}${sharedLines > 0 ? `; ${sharedLines} upstream's` : ''}`
      );
    }),
  );
  section(
    `The longest: ${LONG} words or more (${q.filter((x) => x.words >= LONG).length})`,
    q
      .filter((x) => x.words >= LONG)
      .sort((a, b) => b.words - a.words || (a.path < b.path ? -1 : a.path > b.path ? 1 : a.line - b.line))
      .map(
        (x) =>
          `- \`${x.path}:${x.line}\`: ${x.words} words${x.passage ? ', unquoted' : ''}${x.literal ? ', in a literal' : ''}, from ${x.sources.join(', ')}`,
      ),
  );
  section(
    `Commit messages quoting Ultima IV (${r.messageText.length})`,
    r.messageText.map((m) => `- \`${m.commit}\`: the longest ${m.words} words`),
  );
  section(
    `The walkthroughs' files (${r.walkthroughFiles.length})`,
    r.walkthroughFiles.map((w) => `- \`${w.path}\` = ${w.guide}, ${where(w.inTree)}`),
  );
  section(
    `The walkthroughs' words, ten in a row (${r.walkthroughText.length}; runs looked for, by guide: ${r.guideRuns.join(', ')})`,
    r.walkthroughText.map((w) => `- \`${w.path}:${w.line}\` (${w.lines} line${w.lines === 1 ? '' : 's'}), ${where(w.inTree)}`),
  );
  return out.join('\n') + '\n';
}

// ---- Run by hand ----

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const arg = (name: string): string[] => args.filter((a) => a.startsWith(`--${name}=`)).map((a) => a.slice(name.length + 3));
  const web = fileURLToPath(new URL('..', import.meta.url));
  const repo = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: web, encoding: 'utf8' }).trim();
  const config = (key: string): string | undefined => {
    try {
      return execFileSync('git', ['config', key], { cwd: repo, encoding: 'utf8' }).trim() || undefined;
    } catch {
      return undefined;
    }
  };
  const stop = (message: string): never => {
    console.error(message);
    process.exit(2);
  };
  const gamedata = join(repo, 'gamedata');
  const u4 = join(gamedata, 'ultima4');
  const steam = join(gamedata, 'steam-ultima4');
  if (!existsSync(join(u4, 'AVATAR.EXE'))) stop(`The check needs Ultima IV's files in ${u4} (gamedata/README.md).`);
  const name = config('user.name');
  const email = config('user.email');
  // Without them the check would look for no one and pass: it stops (and never says them).
  if (!name || !email) stop('The check needs git config user.name and user.email, the owner’s, to look for.');
  const zips = walk(gamedata)
    .filter(([rel]) => /\.zip$/i.test(rel) && !rel.startsWith('walkthroughs/'))
    .map(([, full]) => full);
  const top = (dir: string): string[] => readdirSync(dir).filter((n) => statSync(join(dir, n)).isFile());
  const textFiles = [u4, steam].flatMap((dir) =>
    top(dir)
      .filter((n) => /\.(TLK|EXE|DOC|TXT)$/i.test(n))
      .map((n) => ({ name: n, bytes: new Uint8Array(readFileSync(join(dir, n))) })),
  );
  const gameNames = [...top(u4), ...top(steam), ...top(join(u4, 'upgrade'))].filter((n) => !/^(readme|run)\./i.test(n));
  const extra = [...arg('personal'), ...(process.env.U4_PUBLISH_PERSONAL ?? '').split(',')];
  try {
    const r = await check({
      repo,
      ...(arg('tree')[0] ? { tree: arg('tree')[0] } : {}),
      upstream: 'ultima5/main',
      // The two copies, and the other editions the art tools read (the Apple II's, the C64's, the SMS's, the Upgrade).
      gameDirs: [u4, steam, join(gamedata, 'other')],
      zips,
      textFiles,
      walkthroughs: join(gamedata, 'walkthroughs'),
      owner: ownerStrings({ name, email, user: userInfo().username, extra }),
      quoteRoots: [
        'docs/',
        'web/tests/u4/',
        'web/src/u4/',
        'web/tools/sim/',
        'web/tools/pilot/u4/',
        'web/tools/art/u4',
        'web/tools/dev/u4',
        'web/tools/music/u4',
        'web/tools/install/known4',
      ],
      binaryLimit: 32 * 1024,
      allowBinary: [
        'web/public/',
        'web/art/',
        'art/',
        'promo/',
        'screenshots/',
        'showcase4/',
        'docs/art/',
        'docs/screens/',
        'docs/banner.',
        'docs/controller.png',
        'docs/macos-open-anyway.png',
        'desktop/build/',
        'mobile/android/app/src/main/res/',
        'mobile/android/gradle/wrapper/',
      ],
      allowGame: {
        'web/public/u4music/LARGE.XMI':
          'the Ultima 4 Upgrade’s music, freeware by its readme, with its credits in web/public/u4music/README.txt',
      },
      gameNames,
    });
    const text = report(r);
    const out = arg('out')[0];
    if (out) writeFileSync(out, text);
    process.stdout.write(text);
    process.exit(failures(r) > 0 ? 1 : 0);
  } catch (e) {
    stop(`The check could not run: ${e instanceof Error ? e.message : String(e)}`);
  }
}
