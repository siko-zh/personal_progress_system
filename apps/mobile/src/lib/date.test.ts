import { useLocaleStore } from '@/store/locale';
import { formatLocalDate } from './date';

describe('formatLocalDate', () => {
  afterEach(() => useLocaleStore.setState({ locale: 'en' }));

  it('reads a calendar date in the current language with one capital letter', () => {
    useLocaleStore.setState({ locale: 'ru' });
    expect(formatLocalDate('2026-10-13')).toBe('13 октября');
    expect(formatLocalDate('2026-10-13', { weekday: 'long' })).toBe('Вторник, 13 октября');

    useLocaleStore.setState({ locale: 'en' });
    expect(formatLocalDate('2026-10-13')).toBe('October 13');
    expect(formatLocalDate('2026-10-13', { weekday: 'long' })).toBe('Tuesday, October 13');
  });

  it('keeps the calendar date at the edges of the day', () => {
    expect(formatLocalDate('2026-01-01')).toBe('January 1');
    expect(formatLocalDate('2026-12-31')).toBe('December 31');
  });
});
