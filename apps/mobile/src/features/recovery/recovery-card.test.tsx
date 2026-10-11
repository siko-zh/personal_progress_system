import { fireEvent, waitFor } from '@testing-library/react-native';

import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { renderWithClient } from '@/testing/render';
import { RecoveryCard } from './recovery-card';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

const NOW = '2026-09-22T12:00:00.000Z';

async function seedWorkspace() {
  const data = await setupTestLocalData({ now: NOW });
  data.useIds('habit-1');
  await data.repositories.planning.createHabit({
    title: 'Study Java',
    measurementType: 'TIME',
    frequencyType: 'DAILY',
    normalTarget: 60,
    minimumTarget: 20,
    targetUnit: 'MINUTES',
  });
  return data;
}

describe('RecoveryCard', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' });
    mockPush.mockClear();
  });

  it('suggests minimum habit steps after the pace dropped and starts one locally', async () => {
    const data = await seedWorkspace();
    for (const day of ['2026-09-10', '2026-09-11', '2026-09-12']) {
      await data.repositories.tracking.createManualSession({
        habitId: 'habit-1',
        startedAt: `${day}T10:00:00.000Z`,
        durationMinutes: 20,
      });
    }

    const { findByText, findByTestId } = await renderWithClient(<RecoveryCard />);

    expect(await findByText('Recovery')).toBeOnTheScreen();
    expect(await findByText('Study Java')).toBeOnTheScreen();
    fireEvent.press(await findByTestId('start-recovery-habit-1'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/session'));
    expect(await data.repositories.tracking.getActiveSession()).toMatchObject({
      habitId: 'habit-1',
    });
  });

  it('stays quiet without enough history to judge the pace', async () => {
    await seedWorkspace();

    const { queryByText } = await renderWithClient(<RecoveryCard />);

    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(queryByText('Recovery')).toBeNull();
  });

  it('stays quiet once today kept the minimum', async () => {
    const data = await seedWorkspace();
    for (const day of ['2026-09-10', '2026-09-11', '2026-09-12']) {
      await data.repositories.tracking.createManualSession({
        startedAt: `${day}T10:00:00.000Z`,
        durationMinutes: 20,
      });
    }
    await data.repositories.tracking.upsertHabitEntry({
      habitId: 'habit-1',
      localDate: '2026-09-22',
      status: 'MINIMUM',
      value: 20,
    });

    const { queryByText } = await renderWithClient(<RecoveryCard />);

    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(queryByText('Recovery')).toBeNull();
  });
});
