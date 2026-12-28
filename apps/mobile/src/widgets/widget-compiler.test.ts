/* eslint-disable @typescript-eslint/no-require-imports */
// The widget library calls components as plain functions, so React Compiler output crashes on the
// phone while ordinary Jest (compiler off) stays green. Compile the way Metro does for Android.
declare const __dirname: string;
const { readdirSync, readFileSync } = require('fs') as {
  readdirSync: (path: string) => string[];
  readFileSync: (path: string, encoding: 'utf8') => string;
};
const { join } = require('path') as { join: (...parts: string[]) => string };
const { transformSync } = require('@babel/core') as {
  transformSync: (code: string, options: object) => { code: string };
};

function compile(code: string, filename: string): string {
  return transformSync(code, {
    filename,
    babelrc: false,
    configFile: false,
    presets: ['babel-preset-expo'],
    caller: { name: 'metro', bundler: 'metro', platform: 'android', supportsReactCompiler: true },
  }).code;
}

const files = readdirSync(__dirname).filter((file) => file.endsWith('.tsx') && !file.includes('.test.'));

describe('widget files stay out of React Compiler', () => {
  it('would see the compiler on a component without the directive', () => {
    const source = 'export function A({ b }: { b: string }) { return <A b={b + "x"} />; }';
    expect(compile(source, join(__dirname, 'sample.tsx'))).toContain('compiler-runtime');
  });

  it.each(files)('%s', (file) => {
    const path = join(__dirname, file);
    expect(compile(readFileSync(path, 'utf8'), path)).not.toContain('compiler-runtime');
  });
});
