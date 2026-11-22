import { execFileSync } from 'node:child_process';
import * as realFs from 'node:fs';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import brand from '../../../desktop/brand.cjs';
import { builderConfig } from '../../../desktop/builderConfig.cjs';
import { flatpakRepoFiles, metainfo } from '../../../desktop/metainfo.cjs';
import { installCompatTool } from '../../../desktop/steamSetup.cjs';
import { GAME_ID, GAME_NAME, REPO } from '../../src/brand.ts';

/**
 * The desktop app's names and ids are Ultima IV's (docs/u4-release-audit.md, sections 2.2 and 9): an install, its
 * updates, its data folder, its Steam setup and its saves hang on them, and an Ultima V value left would make this app
 * install over Ultima V's, or update into it. Ultima V's own pins (tests/desktopBrand.ultima5.test.ts) are ultima5's,
 * left out of this repository's runs (vite.config.ts).
 */

const DESKTOP = join(import.meta.dirname, '..', '..', '..', 'desktop');
const pkg = JSON.parse(readFileSync(join(DESKTOP, 'package.json'), 'utf8')) as {
  name: string;
  productName: string;
  version: string;
  description: string;
  repository: { url: string };
  build: Record<string, unknown>;
};

/** Ultima V's names and ids, none of which Ultima IV's app may carry. */
const ULTIMA5 = /Ultima V\b|ultima5|3067520|SAVED\.GAM|DATA\.OVL|Warriors|\bu5\b/;

describe("Ultima IV's desktop brand (desktop/brand.cjs)", () => {
  it('has every value Ultima IV is given', () => {
    expect(brand).toMatchObject({
      id: 'ultima4',
      name: 'Ultima IV',
      title: 'Ultima IV: Quest of the Avatar',
      appId: 'com.synthwavepixel.ultima4',
      repo: 'synthwave-pixel/ultima4',
      global: 'u4',
      edition: 'Ultima IV Enhanced Edition',
      summary: 'A new engine for Ultima IV: Quest of the Avatar',
      artifact: 'Ultima-IV',
      appImage: 'ultima4-sp',
      portableData: 'Ultima IV Data',
      launcherId: 'com.synthwavepixel.ultima4.steam',
      owner: 'synthwave-pixel',
      repoName: 'ultima4',
      site: 'https://synthwave-pixel.github.io/ultima4/',
    });
    expect(brand.steam).toEqual({
      appId: '3067510',
      installDir: 'Ultima IV',
      saveFile: 'GAME.SAV',
      saves: 'ultima4-sp',
      tool: 'ultima4_sp',
      launcher: 'Ultima IV SP',
    });
    expect(brand.scan.marker).toBe('AVATAR.EXE');
    expect(brand.about.length).toBeGreaterThan(0);
  });

  it("holds nothing of Ultima V's", () => {
    expect(JSON.stringify(brand)).not.toMatch(ULTIMA5);
    expect(['Ultima V', 'ultima5', 'u5'].some((n) => brand.scan.folder.test(n))).toBe(false);
  });

  it("is package.json's name, product, series, description and repository", () => {
    expect(pkg.name).toBe('ultima4-desktop');
    expect(pkg.productName).toBe('Ultima IV');
    expect(pkg.version).toBe('1.0.0');
    expect(pkg.description.startsWith('Ultima IV: Quest of the Avatar, ')).toBe(true);
    expect(pkg.repository.url).toBe('https://github.com/synthwave-pixel/ultima4.git');
    expect(JSON.stringify({ ...pkg, build: undefined })).not.toMatch(ULTIMA5);
  });

  it('numbers its builds in the 1.0 series: a run is v1.0.<run>, a name no Ultima V tag has', () => {
    const run = (env: Record<string, string>): string => {
      const { BUILD_VERSION: _v, GITHUB_RUN_NUMBER: _n, ...rest } = process.env;
      return execFileSync(process.execPath, [join(DESKTOP, 'version.cjs')], { env: { ...rest, ...env } })
        .toString()
        .trim();
    };
    expect(run({ GITHUB_RUN_NUMBER: '7' })).toBe('1.0.7');
    expect(run({})).toMatch(/^1\.0\.0-dev\.\d{8}\.\d{4}$/);
  });

  it("fills electron-builder's config with Ultima IV's ids and names", () => {
    const c = builderConfig(pkg.build, '1.0.3');
    expect(JSON.stringify(c)).not.toMatch(ULTIMA5);
    expect(c.appId).toBe('com.synthwavepixel.ultima4');
    expect(c.productName).toBe('Ultima IV');
    expect(c.artifactName).toBe('Ultima-IV-${version}-${os}-${arch}.${ext}');
    expect(c.nsis.artifactName).toBe('Ultima-IV-${version}-${os}-${arch}-setup.${ext}');
    expect(c.portable).toEqual({ artifactName: 'Ultima-IV-${version}-${os}-${arch}-portable.${ext}' });
    expect(c.appImage).toEqual({ artifactName: 'ultima4-sp-${arch}.${ext}' });
    expect(c.publish).toEqual([{ provider: 'github', owner: 'synthwave-pixel', repo: 'ultima4', releaseType: 'release' }]);
    expect(c.linux.desktop).toEqual({ entry: { Name: 'Ultima IV', Comment: 'Ultima IV: Quest of the Avatar' } });
    expect(c.flatpak.files).toEqual([
      ['build-meta/com.synthwavepixel.ultima4.metainfo.xml', '/share/metainfo/com.synthwavepixel.ultima4.metainfo.xml'],
    ]);
    const info = c.mac.extendInfo as Record<string, string>;
    for (const k of ['NSMicrophoneUsageDescription', 'NSAudioCaptureUsageDescription', 'NSCameraUsageDescription'])
      expect(info[k].startsWith('Ultima IV never '), k).toBe(true);
    expect(info.NSAppleEventsUsageDescription.endsWith("Steam's settings for Ultima IV.")).toBe(true);
  });

  it("writes Ultima IV's Flatpak metainfo and repository: its own remote, never Ultima V's", () => {
    const xml = metainfo('1.0.3', '2026-11-22');
    expect(xml).not.toMatch(ULTIMA5);
    expect(xml).toContain('<id>com.synthwavepixel.ultima4</id>');
    expect(xml).toContain('<name>Ultima IV</name>');
    expect(xml).toContain('<summary>A new engine for Ultima IV: Quest of the Avatar</summary>');
    expect(xml).toContain('<launchable type="desktop-id">com.synthwavepixel.ultima4.desktop</launchable>');
    expect(xml).toContain('<url type="homepage">https://synthwave-pixel.github.io/ultima4/</url>');
    expect(xml).toContain('<url type="details">https://github.com/synthwave-pixel/ultima4/releases/tag/v1.0.3</url>');
    const site = 'https://synthwave-pixel.github.io/ultima4';
    const files = flatpakRepoFiles({ site, id: brand.appId, branch: 'master', key: 'KEY' });
    expect(JSON.stringify(files)).not.toMatch(ULTIMA5);
    expect(files.title).toBe('Ultima IV');
    expect(files.repo.name).toBe('ultima4.flatpakrepo');
    expect(files.ref.name).toBe('ultima4.flatpakref');
    expect(files.ref.text).toContain('Name=com.synthwavepixel.ultima4\n');
    expect(files.ref.text).toContain('SuggestRemoteName=ultima4\n');
  });
});

describe('the page and the desktop app agree', () => {
  let root: string | undefined;
  afterAll(() => {
    if (root) rmSync(root, { recursive: true, force: true });
  });

  it("on the game's id, name and repository (web/src/brand.ts and desktop/brand.cjs)", () => {
    expect(GAME_ID).toBe(brand.id);
    expect(GAME_NAME).toBe(brand.name);
    expect(REPO).toBe(brand.repo);
  });

  it('on the Steam saves folder and the compatibility tool the Steam menu names', () => {
    // The menu (web/src/game/steamMenu.ts) shows the saves as <game folder>/${GAME_ID}-sp/<account> and tells the
    // player to choose `${GAME_NAME} Enhanced Edition` under Compatibility: the folder steam.cjs saves into, the tool
    // steamSetup.cjs installs.
    const menu = readFileSync(join(import.meta.dirname, '..', '..', 'src', 'game', 'steamMenu.ts'), 'utf8');
    expect(menu).toContain('${GAME_ID}-sp/<account>');
    expect(menu).toContain('choose ${GAME_NAME} Enhanced Edition under Compatibility');
    expect(`${GAME_ID}-sp`).toBe(brand.steam.saves);
    expect(`${GAME_NAME} Enhanced Edition`).toBe(brand.edition);
    root = mkdtempSync(join(tmpdir(), 'u4-tool-'));
    const [tool] = installCompatTool(realFs, [root], { flatpak: false, appImage: '/opt/ultima4-sp-x86_64.AppImage' });
    expect(tool).toBe(join(root, 'compatibilitytools.d', 'ultima4_sp'));
    const vdf = readFileSync(join(tool, 'compatibilitytool.vdf'), 'utf8');
    expect(vdf).toContain(`"${GAME_NAME} Enhanced Edition"`);
    for (const f of readdirSync(tool)) expect(readFileSync(join(tool, f), 'utf8'), f).not.toMatch(ULTIMA5);
  });
});
