import { fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { mockAiRelay } from '@/testing/ai-relay';
import { renderWithClient } from '@/testing/render';
import { AiAvailabilityScreen } from './ai-availability-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack }),
}));

const modelAnswer = {
  available: [{ dayOfWeek: 1, startTime: '13:00', endTime: '16:00' }],
  preferred: [],
  avoid: [{ dayOfWeek: 5, startTime: '19:00', endTime: '21:00' }],
  fixed: [{ dayOfWeek: 2, startTime: '18:00', endTime: '19:30', title: 'Workout' }],
  constraints: ['Tuesday evening workout'],
};

describe('AiAvailabilityScreen', () => {
  it('edits an individual parsed window and saves only the validated draft', async () => {
    useLocaleStore.setState({ locale: 'en' });
    const data = await setupTestLocalData();
    mockAiRelay(() => modelAnswer);
    const { findByTestId } = await renderWithClient(<AiAvailabilityScreen />);
    fireEvent.changeText(await findByTestId('ai-availability-input'), 'Monday afternoon');
    fireEvent.press(await findByTestId('ai-availability-submit'));
    fireEvent.press(await findByTestId('availability-edit'));
    fireEvent.changeText(await findByTestId('availability-Available-0-startTime'), '14:00');
    fireEvent.press(await findByTestId('availability-save'));
    await waitFor(async () => expect(await data.repositories.planning.listAvailabilityRules()).toEqual([
      expect.objectContaining({ startTime: '14:00', endTime: '16:00', kind: 'AVAILABLE' }),
      expect.objectContaining({ kind: 'AVOID' }),
    ]));
  });

  it('discards rejected availability without changing stored windows', async () => {
    const data = await setupTestLocalData();
    mockAiRelay(() => modelAnswer);
    const { findByTestId, queryByTestId } = await renderWithClient(<AiAvailabilityScreen />);
    fireEvent.changeText(await findByTestId('ai-availability-input'), 'Monday afternoon');
    fireEvent.press(await findByTestId('ai-availability-submit'));
    fireEvent.press(await findByTestId('availability-reject'));
    await waitFor(() => expect(queryByTestId('availability-save')).toBeNull());
    expect(await data.repositories.planning.listAvailabilityRules()).toEqual([]);
  });
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockBack.mockClear();
  });

  it('parses free time through the relay and saves it locally only after confirmation', async () => {
    const data = await setupTestLocalData();
    const relay = mockAiRelay(() => modelAnswer);

    const { findByText, findByTestId } = await renderWithClient(<AiAvailabilityScreen />);

    fireEvent.changeText(await findByTestId('ai-availability-input'), 'Monday after 13:00');
    fireEvent.press(await findByTestId('ai-availability-submit'));

    expect(await findByText('Monday · 13:00–16:00')).toBeOnTheScreen();
    expect(await findByText('Tuesday · 18:00–19:30 · Workout')).toBeOnTheScreen();
    expect(JSON.parse(relay.mock.calls[0][1].body).input).toBe('Monday after 13:00');
    const { planning } = data.repositories;
    expect(await planning.listAvailabilityRules()).toEqual([]);

    fireEvent.press(await findByTestId('availability-save'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await planning.listAvailabilityRules()).toEqual([
      expect.objectContaining({ dayOfWeek: 1, kind: 'AVAILABLE', source: 'NATURAL_LANGUAGE' }),
      expect.objectContaining({ dayOfWeek: 5, kind: 'AVOID', source: 'NATURAL_LANGUAGE' }),
    ]);
    expect(await planning.listFixedCommitments()).toEqual([
      expect.objectContaining({ title: 'Workout', dayOfWeek: 2, source: 'NATURAL_LANGUAGE' }),
    ]);
  });

  it('explains that AI is optional when no relay is configured', async () => {
    await setupTestLocalData();

    const { findByText, findByTestId } = await renderWithClient(<AiAvailabilityScreen />);

    fireEvent.changeText(await findByTestId('ai-availability-input'), 'Monday after 13:00');
    fireEvent.press(await findByTestId('ai-availability-submit'));

    expect(
      await findByText(
        'The planning assistant is not set up on this device. You can still plan manually.',
      ),
    ).toBeOnTheScreen();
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

  it('rejects a model answer with an invented window instead of saving it', async () => {
    const data = await setupTestLocalData();
    mockAiRelay(() => ({ available: [{ dayOfWeek: 1, startTime: '13:00' }] }));

    const { findByText, findByTestId } = await renderWithClient(<AiAvailabilityScreen />);

    fireEvent.changeText(await findByTestId('ai-availability-input'), 'After lunch');
    fireEvent.press(await findByTestId('ai-availability-submit'));

    expect(await findByText(/must have 'endTime'/)).toBeOnTheScreen();
    expect(await data.repositories.planning.listAvailabilityRules()).toEqual([]);
  });
});
