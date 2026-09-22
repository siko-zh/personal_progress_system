import { themeForScheme, type ColorScheme } from '@/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useTheme() {
  const scheme = useColorScheme();
  const normalized: ColorScheme = scheme === 'dark' ? 'dark' : 'light';

  return themeForScheme(normalized);
}
