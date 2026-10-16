import { ru } from './translations';

// Typed like the other Node-only test helpers; the app itself has no Node types.
declare const require: (moduleName: string) => unknown;
const { readdirSync, readFileSync, statSync } = require('node:fs') as {
  readdirSync: (path: string) => string[];
  readFileSync: (path: string, encoding: 'utf8') => string;
  statSync: (path: string) => { isDirectory: () => boolean };
};
const { join, relative } = require('node:path') as {
  join: (...parts: string[]) => string;
  relative: (from: string, to: string) => string;
};
declare const __dirname: string;

const SOURCE_ROOT = join(__dirname, '..');
/** A literal first argument of `t(...)`: t('Save'), t("Log work", minutes). */
const LITERAL_CALL = /\bt\(\s*(['"])((?:\\.|(?!\1).)*)\1\s*[,)]/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && name !== 'translations.ts' ? [path] : [];
  });
}

function literalKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  for (const file of sourceFiles(SOURCE_ROOT)) {
    for (const match of readFileSync(file, 'utf8').matchAll(LITERAL_CALL)) {
      const key = match[2].replace(/\\(['"\\])/g, '$1');
      if (!keys.has(key)) keys.set(key, relative(SOURCE_ROOT, file));
    }
  }
  return keys;
}

describe('Russian translations', () => {
  it('cover every literal string the app passes to t()', () => {
    const keys = literalKeys();
    const missing = [...keys].filter(([key]) => !(key in ru)).map(([key, file]) => `${file}: ${key}`);

    expect(keys.size).toBeGreaterThan(300);
    expect(missing).toEqual([]);
  });

  it('keep every placeholder of the English key', () => {
    const broken = Object.entries(ru)
      .filter(([key, value]) => {
        const placeholders = (text: string) => (text.match(/\{\{\d+\}\}/g) ?? []).sort().join();
        return placeholders(key) !== placeholders(value);
      })
      .map(([key]) => key);

    expect(broken).toEqual([]);
  });
});
