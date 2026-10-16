import { fireEvent } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { AiAvailabilityScreen } from './ai-availability-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
}));

describe('AiAvailabilityScreen', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
  });

  it('offers only the manual form when no relay is configured', async () => {
    await setupTestLocalData();

    const { findByTestId, queryByTestId } = await renderWithClient(<AiAvailabilityScreen />);

    // Spec §0.6: without a relay the assistant is not offered at all, not offered and then failing.
    expect(await findByTestId('manual-availability-save')).toBeOnTheScreen();
    expect(queryByTestId('ai-availability-input')).toBeNull();
    expect(queryByTestId('ai-availability-submit')).toBeNull();
  });

  it('creates recurring availability manually without an AI relay', async () => {
    const data = await setupTestLocalData();
    const { findByText, findByTestId } = await renderWithClient(<AiAvailabilityScreen />);

    fireEvent.press(await findByTestId('manual-availability-day-2'));
    fireEvent.changeText(await findByTestId('manual-availability-start'), '14:00');
    fireEvent.changeText(await findByTestId('manual-availability-end'), '18:00');
    fireEvent.press(await findByTestId('manual-availability-save'));

    expect(await findByText('Window saved')).toBeOnTheScreen();
    expect(await data.repositories.planning.listAvailabilityRules()).toEqual([
      expect.objectContaining({
        dayOfWeek: 2,
        startTime: '14:00',
        endTime: '18:00',
        kind: 'AVAILABLE',
        source: 'MANUAL',
      }),
    ]);
  });

});
