import { act, render } from '@testing-library/react-native';
import { TextField } from '@/components/ui/text-field';
import { InvalidLocalPlanningDataError } from '@/local-data/planning';
import { useLocaleStore } from '@/store/locale';
import { countOf, errorMessage, formatMinutes, plural, systemMessage } from './i18n';

describe('Russian localization boundaries', () => {
  beforeEach(() => useLocaleStore.setState({ locale: 'ru' }));
  afterEach(() => useLocaleStore.setState({ locale: 'en' }));

  it('translates validation while preserving entered text', async () => {
    const view = await render(<TextField value="Today" onChangeText={() => {}} error="Title is required" />);
    expect(await view.findByText('Укажите название')).toBeOnTheScreen();
    expect(view.getByDisplayValue('Today')).toBeOnTheScreen();
    await act(() => useLocaleStore.setState({ locale: 'en' }));
    expect(await view.findByText('Title is required')).toBeOnTheScreen();
  });

  it('retains local scheduling guidance and optional network error copy', () => {
    expect(errorMessage(new InvalidLocalPlanningDataError('Scheduled action must fit planning availability without conflicts')))
      .toContain('не пересекаться');
    expect(errorMessage(new TypeError('Failed to fetch'))).toContain('Нет связи');
  });

  it('keeps counts and names in system planning messages', () => {
    expect(systemMessage('Only 2 of 4 planned sessions fit the availability')).toContain('2 из 4');
    expect(systemMessage("Area 'Spring Boot' was not found; the habit can be created without an area")).toContain('«Spring Boot»');
  });
});

describe('plural', () => {
  afterEach(() => useLocaleStore.setState({ locale: 'en' }));

  it('agrees Russian nouns with one, few and many', () => {
    useLocaleStore.setState({ locale: 'ru' });
    expect([0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111, 112].map((n) => countOf(n, 'session'))).toEqual([
      '0 сессий', '1 сессия', '2 сессии', '4 сессии', '5 сессий', '11 сессий', '12 сессий',
      '14 сессий', '21 сессия', '22 сессии', '25 сессий', '101 сессия', '111 сессий', '112 сессий',
    ]);
    expect(plural(3, 'result')).toBe('результата');
    expect(plural(1, 'day')).toBe('день');
  });

  it('uses singular only for exactly one in English', () => {
    expect([0, 1, 2, 21].map((n) => countOf(n, 'task'))).toEqual(['0 tasks', '1 task', '2 tasks', '21 tasks']);
  });

  it('rounds minutes before splitting hours so 119.6 never renders as 1h 60m (FIX002)', () => {
    expect(formatMinutes(59.6)).toBe('1h');
    expect(formatMinutes(119.6)).toBe('2h');
    expect(formatMinutes(90)).toBe('1h 30m');
  });
});
