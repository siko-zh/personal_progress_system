import { useLocaleStore } from './locale';

const mockStorage = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn((key: string) => Promise.resolve(mockStorage.get(key) ?? null)),
  setItemAsync: jest.fn((key: string, value: string) => {
    mockStorage.set(key, value);
    return Promise.resolve();
  }),
}));

describe('locale store', () => {
  beforeEach(() => {
    mockStorage.clear();
    useLocaleStore.setState({ locale: 'en' });
  });

  it('persists and restores Russian', async () => {
    await useLocaleStore.getState().setLocale('ru');
    expect(useLocaleStore.getState().locale).toBe('ru');

    useLocaleStore.setState({ locale: 'en' });
    await useLocaleStore.getState().restore();

    expect(useLocaleStore.getState().locale).toBe('ru');
  });

  it('falls back for an unsupported stored locale', async () => {
    mockStorage.set('pps.locale', 'de');

    await useLocaleStore.getState().restore();

    expect(['en', 'ru']).toContain(useLocaleStore.getState().locale);
  });
});
