/**
 * Every string Ultima IV's code holds is ASCII: the text layer draws a character's code as a glyph of the game's
 * 256-character font (ui/text.ts), so a curly apostrophe (U+2019) printed is 0x19 - the font's down arrow. Comments may
 * say what they like; the string and template literals of `src/u4` are read with TypeScript's own scanner.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../src/u4/', import.meta.url).pathname;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return name.endsWith('.ts') ? [path] : [];
  });
}

const STRINGS = new Set([
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateHead,
  ts.SyntaxKind.TemplateMiddle,
  ts.SyntaxKind.TemplateTail,
]);

/** Each string literal's text in `file` holding a character outside printable ASCII (but a newline or a tab). */
function nonAscii(file: string): string[] {
  const text = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const out: string[] = [];
  const visit = (node: ts.Node): void => {
    if (STRINGS.has(node.kind) || (ts.isTemplateLiteralToken?.(node) ?? false)) {
      const raw = node.getText(sf);
      // A character past the font's 256 written as an escape counts too ('’'); '\x10', '\xff' are the font's own.
      const escaped = [...raw.matchAll(/\\u\{?([0-9a-fA-F]+)\}?/g)].some((m) => parseInt(m[1], 16) > 0xff);
      if (escaped || /[^\x20-\x7e\n\t]/.test(raw))
        out.push(`${file.slice(ROOT.length)}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1} ${raw}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

describe("Ultima IV's strings", () => {
  it('are ASCII, so every one the log, a menu or a page prints maps to a glyph of the font', () => {
    expect(sources(ROOT).flatMap(nonAscii)).toEqual([]);
  });
});
