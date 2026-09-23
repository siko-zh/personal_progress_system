import { themeForScheme } from '@/theme';
import { useResolvedScheme } from '@/store/theme';

export function useTheme() {
  return themeForScheme(useResolvedScheme());
}
