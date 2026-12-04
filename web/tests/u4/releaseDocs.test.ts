import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import brand from '../../../desktop/brand.cjs';
import { metainfo } from '../../../desktop/metainfo.cjs';

/** The release's notes from the README (desktop/release-notes.cjs, which has no types of its own). */
const { releaseNotes } = createRequire(import.meta.url)('../../../desktop/release-notes.cjs') as {
  releaseNotes: (version: string, readme: string) => string;
};

/**
 * What Ultima IV's players read (docs/u4-release-audit.md, decision 5): its own README, every link of which leads to
 * an Ultima IV page or file (none to Ultima V's pages, releases, site or Steam app), with the changelog section the
 * release's notes are read from; its pages beside it; the Flatpak's metainfo, its shape checked here where
 * `appstreamcli validate` is not to be had; and the README kept as ours on merges from Ultima V.
 */

const ROOT = join(import.meta.dirname, '..', '..', '..');
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8');
const README = read('README.md');

/** Ultima V's names in a link or a page: its pages', releases', site's, Steam app's and app id's. */
const ULTIMA5 = /Ultima V\b|Warriors of Destiny|ultima5|3067520|1988/;

/** The README's links: [text](url), ![alt](url) and <url>, outside code. */
function links(markdown: string): string[] {
  const text = markdown
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^ {4}.*$/gm, '')
    .replace(/`[^`\n]*`/g, '');
  const out: string[] = [];
  for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) out.push(m[1]);
  for (const m of text.matchAll(/<(https?:\/\/[^>\s]+)>/g)) out.push(m[1]);
  return out;
}

/** GitHub's anchor for a heading. */
const anchor = (heading: string): string =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .replace(/ /g, '-');
const anchors = (markdown: string): Set<string> => new Set([...markdown.matchAll(/^#{1,6} (.+)$/gm)].map((m) => anchor(m[1])));

/** Ultima IV's own pages for players, and the shared ones that name no game. */
const U4_PAGES = ['README.md', 'docs/u4-features.md', 'docs/u4-steam.md', 'docs/fixing-1985.md', 'docs/u4-modern.md', 'docs/u4-classic.md'];
const NEUTRAL_PAGES = ['docs/advanced.md', 'docs/install.md'];
/** The files the README shows or points at that are not pages: Ultima IV's pictures, its music's notes, the licence. */
const FILES = ['docs/banner.png', 'promo/features.jpg', 'web/public/u4music/README.txt', 'LICENSE'];
/**
 * The pages for developers the neutral pages point at, which are Ultima V's and Ultima IV's alike: the developer notes,
 * the Flatpak's updates, and the README of the folder the developer's own copy of the game goes in (a folder's README:
 * this file names no such folder, so that `npm run test:nodata` keeps it).
 */
const DEVELOPER_PAGES = /^(docs\/(developer-notes|flatpak-updates)\.md|[a-z]+\/README\.md)$/;

/** Where `link` leads from the page at `from`, from the repository's root, with its anchor. */
function resolve(from: string, link: string): [string, string | undefined] {
  const [path, hash] = link.split('#');
  if (!path) return [from, hash];
  const parts = from.split('/').slice(0, -1);
  for (const part of path.split('/'))
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  return [parts.join('/'), hash];
}

describe("Ultima IV's README", () => {
  const all = links(README);

  it('has links to check', () => {
    expect(all.length).toBeGreaterThan(30);
  });

  it("leads to Ultima IV's pages and files, and every anchor is there; so do its pages' own links", () => {
    for (const from of [
      'README.md',
      'docs/u4-features.md',
      'docs/u4-steam.md',
      'docs/u4-modern.md',
      'docs/u4-classic.md',
      ...NEUTRAL_PAGES,
    ]) {
      for (const link of links(read(from)).filter((l) => !/^[a-z]+:/.test(l))) {
        const [path, hash] = resolve(from, link);
        const where = `${from}: ${link}`;
        expect(existsSync(join(ROOT, path)) && statSync(join(ROOT, path)).isFile(), where).toBe(true);
        if (path.endsWith('.md')) {
          const developer = NEUTRAL_PAGES.includes(from) && DEVELOPER_PAGES.test(path);
          expect(developer || [...U4_PAGES, ...NEUTRAL_PAGES].includes(path), `${where}: not one of Ultima IV's pages`).toBe(true);
          const page = read(path);
          if (NEUTRAL_PAGES.includes(path)) expect(page, `${path} names a game`).not.toMatch(/Ultima|ultima[0-9]/);
          if (hash) expect(anchors(page).has(hash), where).toBe(true);
        } else if (from === 'README.md') expect(FILES, `${where}: not one of Ultima IV's files`).toContain(path);
      }
    }
  });

  it("names Ultima IV's releases, site, Steam app and app id, never Ultima V's", () => {
    const web = all.filter((l) => /^https?:/.test(l));
    for (const link of web) {
      expect(decodeURIComponent(link), link).not.toMatch(ULTIMA5);
      const repo = /github\.com\/synthwave-pixel\/([^/?#]+)/.exec(link)?.[1];
      if (repo) expect(['ultima4', 'ultima3'], link).toContain(repo);
      const site = /synthwave-pixel\.github\.io\/([^/?#]+)/.exec(link)?.[1];
      if (site) expect(site, link).toBe('ultima4');
      const steam = /store\.steampowered\.com\/app\/(\d+)/.exec(link)?.[1];
      if (steam) expect(steam, link).toBe(brand.steam.appId);
    }
    const obtainium = web.find((l) => l.includes('obtainium://'));
    expect(decodeURIComponent(obtainium ?? '')).toContain(`"id":"${brand.appId}"`);
    expect(web).toContain(`https://github.com/${brand.repo}/releases/latest/download/${brand.appImage}-x86_64.AppImage`);
    expect(web).toContain(`${brand.site}flatpak/${brand.id}.flatpakref`);
    expect(README).toContain(`flatpak uninstall --user --delete-data ${brand.appId}`);
  });

  it("links none of Ultima V's pages", () => {
    for (const page of ['features.md', 'fixing-1988.md', 'steam.md', 'art-brief.md', 'key-art-brief.md', 'standard-originals.md'])
      expect(
        all.some((l) => l.endsWith(`docs/${page}`) || l.includes(`docs/${page}#`)),
        page,
      ).toBe(false);
    expect(README).not.toMatch(/Warriors of Destiny|Played it in 1988/);
  });

  it("has the changelog section the release's notes are read from", () => {
    const heading = /^### v(1\.0\.\d+)(,.*)?$/m.exec(README);
    expect(heading, 'a "### v1.0.<n>" section').not.toBeNull();
    const notes = releaseNotes(heading![1], README);
    expect(notes.length).toBeGreaterThan(100);
    expect(notes).not.toMatch(/^#/m);
    // Each list item and paragraph one line (GitHub keeps a release body's line breaks).
    expect(notes).not.toMatch(/^ {2}\S/m);
  });

  it('is kept as ours when Ultima V is merged in, with the pictures drawn over its own', () => {
    const attributes = read('.gitattributes');
    for (const path of ['README.md', 'art/**', 'docs/banner.png', 'promo/features.jpg', 'desktop/build/steam/**', 'web/public/boot.jpg'])
      expect(attributes).toMatch(new RegExp(`^${path.replace(/[.*]/g, (c) => `\\${c}`)} merge=keep-u4$`, 'm'));
    // Not git's own "ours", which would keep ours in every merge, this repository's own branches' too.
    expect(attributes).not.toMatch(/merge=ours/);
    const driver = read('.gitmerge/keep-u4.sh');
    expect(driver).toMatch(/\*ultima5\*\) exit 0/);
    expect(driver).toContain('git merge-file');
    expect(read('docs/developer-notes.md')).toContain("git config merge.keep-u4.driver 'sh .gitmerge/keep-u4.sh %O %A %B %L %Y'");
  });
});

describe("Ultima IV's pages", () => {
  it('say what the desktop does with Steam, the Play options beta and untested', () => {
    const steam = read('docs/u4-steam.md');
    expect(steam).toContain(`store.steampowered.com/app/${brand.steam.appId}/`);
    expect(steam).toMatch(/beta, not yet tested for Ultima IV/);
    expect(steam).toMatch(/## Play from Steam, Cloud saves and macOS Sync \(beta, untested\)/);
    for (const name of [brand.steam.saves, brand.steam.saveFile, brand.steam.tool, brand.edition, `${brand.steam.launcher}.app`])
      expect(steam, name).toContain(name);
    expect(steam).not.toMatch(/ultima5|3067520|SAVED\.GAM/);
  });

  it("list the port's features, the rules side by side", () => {
    const features = read('docs/u4-features.md');
    expect(features).toContain('## The rules');
    for (const look of ['Remastered', 'PC EGA', 'PC CGA', 'Upgrade VGA', 'Apple Color', 'Apple //e', 'Apple //c', 'C64'])
      expect(features, look).toContain(look);
    expect(features).not.toMatch(/Sharp X68k|Warriors of Destiny|1988's/);
  });

  it('name no walkthrough and no one', () => {
    for (const path of ['README.md', 'docs/u4-features.md', 'docs/u4-steam.md', 'art/README.md'])
      expect(read(path), path).not.toMatch(/walkthrough|\/Users\//i);
  });
});

/** XML checked well formed: every tag closed in order, no stray ampersand. */
function wellFormed(xml: string): void {
  const stack: string[] = [];
  const body = xml.replace(/^<\?xml[^>]*\?>/, '');
  expect(body).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
  for (const [, close, name, rest] of body.matchAll(/<(\/?)([A-Za-z_][\w:.-]*)([^>]*)>/g)) {
    if (close) expect(stack.pop(), `</${name}>`).toBe(name);
    else if (!rest.endsWith('/')) stack.push(name);
  }
  expect(stack).toEqual([]);
}

describe("The Flatpak's metainfo (desktop/metainfo.cjs), as appstreamcli validate would have it", () => {
  const xml = metainfo('1.0.1', '2026-11-22');

  it('is well formed, one component of a desktop application', () => {
    wellFormed(xml);
    expect(xml.match(/<component /g)).toHaveLength(1);
    expect(xml).toContain('<component type="desktop-application">');
    expect(xml).toContain(`<id>${brand.appId}</id>`);
    expect(xml).toContain(`<launchable type="desktop-id">${brand.appId}.desktop</launchable>`);
    expect(xml).toContain('<metadata_license>CC0-1.0</metadata_license>');
    expect(xml).toContain('<release version="1.0.1" date="2026-11-22">');
    expect(xml).toContain('<content_rating type="oars-1.1">');
  });

  it('describes Ultima IV in paragraphs AppStream takes: plain sentences, no markup, no Ultima V', () => {
    const summary = /<summary>([^<]*)<\/summary>/.exec(xml)![1];
    expect(summary).not.toMatch(/\.$/);
    expect(summary.length).toBeLessThanOrEqual(60);
    const paragraphs = [...xml.matchAll(/<p>([^<]*)<\/p>/g)].map((m) => m[1]);
    expect(paragraphs).toHaveLength(brand.about.length);
    for (const p of paragraphs) {
      expect(p).toMatch(/^[A-Z].*\.$/);
      expect(p).not.toMatch(/https?:|\s{2}/);
    }
    expect(xml).not.toMatch(ULTIMA5);
    expect(xml).toContain(`https://raw.githubusercontent.com/${brand.repo}/main/promo/features.jpg`);
  });
});
