import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import brand from '../../../desktop/brand.cjs';

/**
 * The Android app's id and name are Ultima IV's (docs/u4-release-audit.md, decision 3: four places edited here): with
 * Ultima V's id and the same committed key, the APK would install over Ultima V's. The Java package and Gradle's
 * namespace stay Ultima V's (internal, no player sees them), as does the sideload key.
 */

const MOBILE = join(import.meta.dirname, '..', '..', '..', 'mobile');
const read = (...p: string[]): string => readFileSync(join(MOBILE, ...p), 'utf8');

describe("the Android app's ids and names", () => {
  it("are Ultima IV's in Capacitor's config", () => {
    const c = JSON.parse(read('capacitor.config.json')) as { appId: string; appName: string };
    expect(c.appId).toBe('com.synthwavepixel.ultima4');
    expect(c.appName).toBe('Ultima IV');
    expect(c.appId).toBe(brand.appId);
  });

  it("are Ultima IV's in Gradle's application id, the Java package kept", () => {
    const gradle = read('android', 'app', 'build.gradle');
    expect(gradle).toMatch(/^\s*applicationId "com\.synthwavepixel\.ultima4"$/m);
    expect(gradle).toMatch(/^\s*namespace "com\.synthwavepixel\.ultima5"$/m);
  });

  it("are Ultima IV's in the app's strings", () => {
    const xml = read('android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
    const value = (name: string) => new RegExp(`<string name="${name}">([^<]*)</string>`).exec(xml)?.[1];
    expect(value('app_name')).toBe('Ultima IV');
    expect(value('title_activity_main')).toBe('Ultima IV');
    expect(value('package_name')).toBe('com.synthwavepixel.ultima4');
    expect(value('custom_url_scheme')).toBe('com.synthwavepixel.ultima4');
    expect(xml).not.toMatch(/Ultima V\b|ultima5/);
  });

  it('names the APK Ultima-IV-<version>-android.apk, and the package Ultima IV', () => {
    expect(read('apk.cjs')).toContain('`Ultima-IV-${version}-android.apk`');
    expect(brand.artifact).toBe('Ultima-IV');
    const pkg = JSON.parse(read('package.json')) as { name: string; description: string };
    expect(pkg.name).toBe('ultima4-mobile');
    expect(pkg.description).not.toMatch(/Ultima V\b/);
  });

  it("names Ultima V nowhere else in the app's settings but the Java package and the sideload key", () => {
    const gradle = read('android', 'app', 'build.gradle')
      .split('\n')
      .filter((l) => !/^\s*namespace /.test(l) && !/ultima5sideload|'ultima5'\s*$/.test(l));
    expect(gradle.filter((l) => /ultima5|Ultima V\b/.test(l))).toEqual([]);
    expect(read('capacitor.config.json')).not.toMatch(/ultima5|Ultima V\b/);
  });
});
