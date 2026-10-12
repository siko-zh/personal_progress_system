import { fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { mockAiRelay } from '@/testing/ai-relay';
import { renderWithClient } from '@/testing/render';
import { AiPlanScreen } from './ai-plan-screen';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
  useLocalSearchParams: () => ({ date: '2026-10-01', horizonDays: '1' }),
}));

async function seedPlanning() {
  const data = await setupTestLocalData({ now: '2026-10-01T06:00:00.000Z' });
  const { planning } = data.repositories;
  await planning.createAvailabilityRule({ dayOfWeek: 4, startTime: '15:00', endTime: '17:00', kind: 'AVAILABLE' });
  data.useIds('habit-1', 'habit-2');
  await planning.createHabit({
    title: 'Study Java',
    measurementType: 'TIME',
    frequencyType: 'DAILY',
    normalTarget: 60,
    targetUnit: 'MINUTES',
  });
  await planning.createHabit({ title: 'Read', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
  return data;
}

describe('AiPlanScreen', () => {
  beforeEach(() => {
    mockBack.mockClear();
    useLocaleStore.setState({ locale: 'en' });
  });

  it('lets controls handle the first tap and dismisses the keyboard on drag', async () => {
    const { getByTestId } = await renderWithClient(<AiPlanScreen />);
    const form = getByTestId('ai-plan-scroll');

    expect(form).toHaveProp('keyboardDismissMode', 'on-drag');
    expect(form).toHaveProp('keyboardShouldPersistTaps', 'handled');
  });

  it('lets AI pick habits while the device computes slots, and applies nothing automatically', async () => {
    const data = await seedPlanning();
    const relay = mockAiRelay(() => ({ habitIds: ['habit-1'], interpretation: 'Make time for Java today' }));

    const { findByTestId, findByText } = await renderWithClient(<AiPlanScreen />);

    fireEvent.changeText(await findByTestId('ai-plan-input'), 'Make time for Java today');
    fireEvent.press(await findByTestId('ai-plan-submit'));

    expect(await findByTestId('ai-plan-interpretation')).toBeOnTheScreen();
    expect(await findByText('Study Java')).toBeOnTheScreen();
    const sent = JSON.parse(JSON.parse(relay.mock.calls[0][1].body).input);
    expect(sent).toMatchObject({
      request: 'Make time for Java today',
      planningHorizon: { startDate: '2026-10-01', days: 1 },
    });
    expect(sent.availableHabits.map((habit: { id: string }) => habit.id)).toEqual(['habit-2', 'habit-1']);
    expect(await data.repositories.planning.listTasks()).toEqual([]);

    const apply = await findByText('Apply selected');
    fireEvent.press(apply);

    await waitFor(async () =>
      expect(await data.repositories.planning.listTasks()).toEqual([
        expect.objectContaining({
          title: 'Study Java',
          habitId: 'habit-1',
          scheduledStart: '2026-10-01T15:00:00.000Z',
          scheduledEnd: '2026-10-01T16:00:00.000Z',
          scheduleSource: 'AI_PROPOSAL',
        }),
      ]),
    );
  });

  it('rejects a model answer that selects a habit outside the context', async () => {
    const data = await seedPlanning();
    mockAiRelay(() => ({ habitIds: ['invented-habit'], interpretation: 'Java' }));

    const { findByTestId, findByText } = await renderWithClient(<AiPlanScreen />);

    fireEvent.changeText(await findByTestId('ai-plan-input'), 'Plan Java');
    fireEvent.press(await findByTestId('ai-plan-submit'));

    expect(
      await findByText('No existing habit clearly matches this request. Try naming the habit more directly.'),
    ).toBeOnTheScreen();
    expect(await data.repositories.planning.listTasks()).toEqual([]);
  });
});
