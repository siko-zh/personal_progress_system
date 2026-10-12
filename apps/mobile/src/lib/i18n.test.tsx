import { act, render } from '@testing-library/react-native';
import { TextField } from '@/components/ui/text-field';
import { InvalidLocalPlanningDataError } from '@/local-data/planning';
import { useLocaleStore } from '@/store/locale';
import { errorMessage, systemMessage } from './i18n';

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
