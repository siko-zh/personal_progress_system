import { fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { mockAiRelay } from '@/testing/ai-relay';
import { renderWithClient } from '@/testing/render';
import { AiHabitScreen } from './ai-habit-screen';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: { areaId?: string } = { areaId: 'area-1' };
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

const modelAnswer = {
  intent: {
    title: 'Study Spring Boot',
    measurementType: 'TIME',
    normalTarget: 60,
    minimumTarget: 20,
    frequency: { type: 'TIMES_PER_WEEK', value: 3 },
  },
  constraints: [],
  suggestedArea: 'Spring',
};

async function seedArea() {
  const data = await setupTestLocalData();
  data.useIds('goal-1', 'area-1');
  await data.repositories.planning.createGoal({ title: 'Java Backend' });
  await data.repositories.planning.createArea({ goalId: 'goal-1', title: 'Spring' });
  return data;
}

describe('AiHabitScreen', () => {
  beforeEach(() => {
    mockParams = { areaId: 'area-1' };
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
    mockBack.mockClear();
  });

  it.each(['COUNT', 'BOOLEAN'] as const)('confirms %s habits without any goal or area', async (measurementType) => {
    mockParams = {};
    const data = await setupTestLocalData();
    mockAiRelay(() => ({ intent: {
      title: 'Practice', measurementType,
      normalTarget: measurementType === 'COUNT' ? 2 : null,
      frequency: { type: 'TIMES_PER_MONTH', value: 5 },
    } }));
    const { findByTestId } = await renderWithClient(<AiHabitScreen />);
    fireEvent.changeText(await findByTestId('ai-habit-input'), 'Practice five times per month');
    fireEvent.press(await findByTestId('ai-habit-submit'));
    fireEvent.press(await findByTestId('proposal-create'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listHabits()).toEqual([
      expect.objectContaining({ measurementType, goalId: null, areaId: null, frequencyConfig: '{"times":5}' }),
    ]);
  });

  it('discards a rejected habit proposal without creating data', async () => {
    const data = await seedArea();
    mockAiRelay(() => modelAnswer);
    const { findByTestId, queryByTestId } = await renderWithClient(<AiHabitScreen />);
    fireEvent.changeText(await findByTestId('ai-habit-input'), 'Spring');
    fireEvent.press(await findByTestId('ai-habit-submit'));
    fireEvent.press(await findByTestId('proposal-reject'));
    await waitFor(() => expect(queryByTestId('proposal-create')).toBeNull());
    expect(await data.repositories.planning.listHabits()).toEqual([]);
  });

  it('proposes a plan and creates the habit only after confirmation', async () => {
    const data = await seedArea();
    const relay = mockAiRelay(() => modelAnswer);

    const { findByText, findByTestId } = await renderWithClient(<AiHabitScreen />);

    fireEvent.changeText(await findByTestId('ai-habit-input'), 'Spring Boot by the hour');
    fireEvent.press(await findByTestId('ai-habit-submit'));

    expect(await findByText('Study Spring Boot')).toBeOnTheScreen();
    expect(await findByText('Area: Spring')).toBeOnTheScreen();
    // Only the user's words leave the device; area titles are matched locally.
    expect(JSON.parse(relay.mock.calls[0][1].body).input).toBe('Spring Boot by the hour');
    expect(await data.repositories.planning.listHabits()).toEqual([]);
    fireEvent.press(await findByTestId('proposal-create'));

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listHabits()).toEqual([
      expect.objectContaining({
        title: 'Study Spring Boot',
        areaId: 'area-1',
        frequencyType: 'TIMES_PER_WEEK',
        frequencyConfig: JSON.stringify({ times: 3 }),
        normalTarget: 60,
        minimumTarget: 20,
      }),
    ]);
  });

  it('opened without a relay, explains it and offers no pointless retry', async () => {
    await seedArea();

    const { findByText, findByTestId, queryByText } = await renderWithClient(<AiHabitScreen />);

    fireEvent.changeText(await findByTestId('ai-habit-input'), 'Spring Boot by the hour');
    fireEvent.press(await findByTestId('ai-habit-submit'));

    expect(
      await findByText('The planning assistant is not set up on this device. You can still plan manually.'),
    ).toBeOnTheScreen();
    expect(queryByText('Try again')).toBeNull();
  });

  it('shows an honest message when the model answer is not a usable habit', async () => {
    await seedArea();
    mockAiRelay(() => ({ intent: null, constraints: [] }));

    const { findByText, findByTestId } = await renderWithClient(<AiHabitScreen />);

    fireEvent.changeText(await findByTestId('ai-habit-input'), '???');
    fireEvent.press(await findByTestId('ai-habit-submit'));

    expect(
      await findByText('Could not understand that yet — try shorter, concrete wording.'),
    ).toBeOnTheScreen();
  });

  it('edits individual proposal fields without losing recurrence', async () => {
    const data = await seedArea();
    mockAiRelay(() => modelAnswer);

    const { findByTestId } = await renderWithClient(<AiHabitScreen />);

    fireEvent.changeText(await findByTestId('ai-habit-input'), 'Spring Boot by the hour');
    fireEvent.press(await findByTestId('ai-habit-submit'));
    fireEvent.press(await findByTestId('proposal-edit'));

    fireEvent.changeText(await findByTestId('habit-proposal-normalTarget'), '90');
    fireEvent.press(await findByTestId('proposal-create'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(await data.repositories.planning.listHabits()).toEqual([
      expect.objectContaining({ normalTarget: 90, frequencyType: 'TIMES_PER_WEEK', frequencyConfig: '{"times":3}' }),
    ]);
  });
});
