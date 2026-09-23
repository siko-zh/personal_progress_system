import { render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { useResolvedScheme, useThemeStore } from './theme';

const mockStorage = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn((key: string) => Promise.resolve(mockStorage.get(key) ?? null)),
  setItemAsync: jest.fn((key: string, value: string) => {
    mockStorage.set(key, value);
    return Promise.resolve();
  }),
  deleteItemAsync: jest.fn((key: string) => {
    mockStorage.delete(key);
    return Promise.resolve();
  }),
}));

function SchemeProbe() {
  const scheme = useResolvedScheme();
  return <Text>{scheme}</Text>;
}

describe('theme store', () => {
  beforeEach(() => {
    mockStorage.clear();
    useThemeStore.setState({ mode: 'system' });
  });

  it('persists the mode and restores it', async () => {
    await useThemeStore.getState().setMode('dark');
    expect(useThemeStore.getState().mode).toBe('dark');

    useThemeStore.setState({ mode: 'system' });
    await useThemeStore.getState().restore();
    expect(useThemeStore.getState().mode).toBe('dark');
  });

  it('falls back to system for unknown stored values', async () => {
    mockStorage.set('pps.themeMode', 'neon');

    await useThemeStore.getState().restore();

    expect(useThemeStore.getState().mode).toBe('system');
  });

  it('resolves an explicit override regardless of device', async () => {
    const { findByText } = await render(<SchemeProbe />);

    expect(await findByText('light')).toBeOnTheScreen();
  });

  it('resolves dark override', async () => {
    useThemeStore.setState({ mode: 'dark' });
    const { findByText } = await render(<SchemeProbe />);

    expect(await findByText('dark')).toBeOnTheScreen();
  });
});
