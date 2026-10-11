import { act, render } from '@testing-library/react-native';
import { TextField } from '@/components/ui/text-field';
import { ApiError } from '@/api/auth';
import { useLocaleStore } from '@/store/locale';
import { errorMessage, systemMessage } from './i18n';

describe('Russian localization boundaries', () => {
  beforeEach(() => useLocaleStore.setState({ locale: 'ru' }));
  afterEach(() => useLocaleStore.setState({ locale: 'en' }));

  it('translates validation while preserving entered text', async () => {
    const view = await render(<TextField value="Today" onChangeText={() => {}} error="Enter a valid email" />);
    expect(await view.findByText('Укажите корректную электронную почту')).toBeOnTheScreen();
    expect(view.getByDisplayValue('Today')).toBeOnTheScreen();
    await act(() => useLocaleStore.setState({ locale: 'en' }));
    expect(await view.findByText('Enter a valid email')).toBeOnTheScreen();
  });

  it('uses server error codes and retains specific scheduling guidance', () => {
    expect(errorMessage(new ApiError(401, { code: 'invalid_credentials', message: 'Invalid email or password' })))
      .toBe('Неверная почта или пароль');
    expect(errorMessage(new ApiError(400, { code: 'invalid_task', message: 'Scheduled action must fit planning availability without conflicts' })))
      .toContain('не пересекаться');
    expect(errorMessage(new TypeError('Failed to fetch'))).toContain('Нет связи');
  });

  it('keeps counts and names in server planning messages', () => {
    expect(systemMessage('Only 2 of 4 planned sessions fit the availability')).toContain('2 из 4');
    expect(systemMessage("Area 'Spring Boot' was not found; the habit can be created without an area")).toContain('«Spring Boot»');
  });
});
