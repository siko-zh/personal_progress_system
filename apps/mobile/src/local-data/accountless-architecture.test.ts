declare const __dirname: string;
const fs = jest.requireActual<{
  readdirSync: (path: string, options: { withFileTypes: true }) => { name: string; isDirectory(): boolean }[];
  readFileSync: (path: string, encoding: 'utf8') => string;
  existsSync: (path: string) => boolean;
}>('node:fs');
const { join } = jest.requireActual<{ join: (...parts: string[]) => string }>('node:path');
const src = join(__dirname, '..');
const root = join(src, '..', '..', '..');

function sources(path: string): string[] {
  return fs.readdirSync(path, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? sources(join(path, entry.name)) : /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? [join(path, entry.name)] : []);
}

describe('accountless architecture boundaries', () => {
  let productionSources: { path: string; text: string }[];
  beforeAll(() => { productionSources = sources(src).map((path) => ({ path, text: fs.readFileSync(path, 'utf8') })); });
  it('has no account routes, auth store, token storage or remote product adapters', () => {
    for (const path of ['app/(auth)/login.tsx', 'app/(auth)/register.tsx', 'api/auth.ts', 'api/client.ts', 'api/config.ts', 'store/auth.ts', 'lib/token-storage.ts', 'features/profile/types.ts']) {
      expect(fs.existsSync(join(src, path))).toBe(false);
    }
    for (const { text } of productionSources) {
      expect(text).not.toMatch(/@\/api\/|@\/store\/auth|@\/lib\/token-storage|EXPO_PUBLIC_API_URL|authedFetch/);
    }
  });
  it('keeps the only product network call behind the optional AI port', () => {
    const networkSources = productionSources.filter(({ text }) => /\bfetch\s*\(/.test(text)).map(({ path }) => path);
    expect(networkSources).toEqual([join(src, 'local-data', 'ai', 'model.ts')]);
    const relay = fs.readFileSync(networkSources[0], 'utf8');
    expect(relay).toContain('/v1/structured-json');
    expect(relay).not.toMatch(/getAccessToken|getRefreshToken|\/auth\/|\/goals/);
    // The only credential is the owner's own provider key (decision 2026-10-16).
    expect(relay.match(/Bearer [^`]*/g)).toEqual(['Bearer ${settings.apiKey}']);
  });
  it('has mobile-only automatic CI and explicitly manual legacy maintenance', () => {
    const ci = fs.readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
    const legacy = fs.readFileSync(join(root, '.github/workflows/legacy-backend.yml'), 'utf8');
    expect(ci).not.toMatch(/services\/backend|setup-java|docker build|postgres|railway/i);
    expect(ci).toContain('expo export --platform web');
    expect(ci).toContain('expo export --platform android --platform ios');
    expect(legacy).toContain('workflow_dispatch:');
    expect(legacy).not.toMatch(/\n\s+push:|\n\s+pull_request:/);
  });
});
