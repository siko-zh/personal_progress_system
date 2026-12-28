import { fireEvent, render } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { DayBar } from '@/components/design/day-bar';
import { useMotionReduced } from '@/components/design/motion-preference';
import { hapticSuccess } from '@/lib/haptics';
import { setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { themeForScheme } from '@/theme';
import { loadTodayDashboard } from './today-read-model';

jest.mock('@/lib/haptics', () => ({ hapticSuccess: jest.fn() }));

const colors = themeForScheme('light').colors;
const DAY = '2026-09-22';

beforeEach(() => {
  jest.mocked(useMotionReduced).mockReturnValue(false);
  jest.mocked(hapticSuccess).mockClear();
});
afterEach(() => jest.mocked(useMotionReduced).mockReturnValue(true));

/** One block already done and one still open, at 09:30. */
async function seed(): Promise<TestLocalData> {
  const data = await setupTestLocalData({ now: `${DAY}T09:30:00.000Z` });
  const { planning } = data.repositories;
  data.useIds('task-done', 'task-open');
  for (const [title, hour] of [['First', '08'], ['Second', '10']]) {
    await planning.createTask({
      title,
      estimatedMinutes: 30,
      scheduledStart: `${DAY}T${hour}:00:00.000Z`,
      scheduledEnd: `${DAY}T${hour}:30:00.000Z`,
    });
  }
  await planning.updateTask('task-done', { status: 'COMPLETED' });
  return data;
}

/** Shows the real day before and after a change. */
async function walk(change: (data: TestLocalData) => unknown, initial: () => Promise<TestLocalData> = seed) {
  const data = await initial();
  const before = await loadTodayDashboard(data);
  await change(data);
  const after = await loadTodayDashboard(data);

  function Bar() {
    const [day, setDay] = useState(before);
    return (
      <>
        <DayBar done={day.planDone} total={day.planTotal} complete={day.planComplete} date={day.date} />
        <Pressable testID="next" onPress={() => setDay(after)}><Text>next</Text></Pressable>
      </>
    );
  }
  const view = await render(<Bar />);
  await fireEvent.press(view.getByTestId('next'));
  return {
    after,
    fill: view.getByTestId('day-bar-fill'),
    salute: view.queryByTestId('day-bar-salute', { includeHiddenElements: true }),
  };
}

describe('DayBar on the real plan', () => {
  it('salutes when the last item is done', async () => {
    const { after, fill, salute } = await walk((data) =>
      data.repositories.planning.updateTask('task-open', { status: 'COMPLETED' }),
    );
    expect(after).toMatchObject({ planDone: 2, planTotal: 2, planComplete: true });
    expect(fill).toHaveStyle({ backgroundColor: colors.accentCta });
    expect(salute).not.toBeNull();
    expect(hapticSuccess).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['runs out of time', (data: TestLocalData) => data.setNow(`${DAY}T12:00:00.000Z`)],
    ['is skipped', (data: TestLocalData) => data.repositories.planning.updateTask('task-open', { status: 'SKIPPED' })],
  ])('stays green and quiet when the open block %s', async (_, change) => {
    const { after, fill, salute } = await walk(change);
    expect(after).toMatchObject({ planDone: 1, planTotal: 1, planComplete: false });
    expect(fill).toHaveStyle({ backgroundColor: colors.successFill });
    expect(salute).toBeNull();
    expect(hapticSuccess).not.toHaveBeenCalled();
  });

  it('does not count a habit marked on an empty plan as the whole day', async () => {
    const { after, fill, salute } = await walk(
      (data) => data.repositories.tracking.upsertHabitEntry({ habitId: 'habit-1', localDate: DAY, status: 'DONE' }),
      async () => {
        const data = await setupTestLocalData({ now: `${DAY}T09:30:00.000Z` });
        data.useIds('habit-1', 'habit-2');
        for (const title of ['Read', 'Stretch']) {
          await data.repositories.planning.createHabit({ title, measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
        }
        return data;
      },
    );
    expect(after).toMatchObject({ planDone: 1, planTotal: 1, planComplete: false });
    expect(fill).toHaveStyle({ backgroundColor: colors.successFill });
    expect(salute).toBeNull();
    expect(hapticSuccess).not.toHaveBeenCalled();
  });

  it('is not complete when the habit of a block is skipped', async () => {
    const data = await seed();
    data.useIds('habit-1', 'task-habit');
    await data.repositories.planning.createHabit({ title: 'Read', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
    await data.repositories.planning.createTask({
      title: 'Read',
      habitId: 'habit-1',
      estimatedMinutes: 30,
      scheduledStart: `${DAY}T18:00:00.000Z`,
      scheduledEnd: `${DAY}T18:30:00.000Z`,
    });
    await data.repositories.planning.updateTask('task-open', { status: 'COMPLETED' });
    await data.repositories.tracking.upsertHabitEntry({ habitId: 'habit-1', localDate: DAY, status: 'SKIPPED', skipReason: 'TIRED' });

    expect(await loadTodayDashboard(data)).toMatchObject({ planDone: 2, planTotal: 2, planComplete: false });
  });

  it('does not salute when the open block moves to tomorrow', async () => {
    const { after, salute } = await walk((data) =>
      data.repositories.planning.updateTask('task-open', {
        scheduledStart: '2026-09-23T10:00:00.000Z',
        scheduledEnd: '2026-09-23T10:30:00.000Z',
      }),
    );
    expect(after).toMatchObject({ planDone: 1, planTotal: 1 });
    expect(salute).toBeNull();
    expect(hapticSuccess).not.toHaveBeenCalled();
  });

  it('neither gilds nor salutes the rest being done while a block of today is missed', async () => {
    const { after, fill, salute } = await walk(async (data) => {
      // «Second» is done at noon, but a third block in between ran out unworked.
      await data.repositories.planning.createTask({
        title: 'Missed',
        estimatedMinutes: 30,
        scheduledStart: `${DAY}T11:00:00.000Z`,
        scheduledEnd: `${DAY}T11:30:00.000Z`,
      });
      data.setNow(`${DAY}T12:00:00.000Z`);
      await data.repositories.planning.updateTask('task-open', { status: 'COMPLETED' });
    });
    expect(after).toMatchObject({ planDone: 2, planTotal: 2, planComplete: false });
    expect(fill).toHaveStyle({ backgroundColor: colors.successFill });
    expect(salute).toBeNull();
    expect(hapticSuccess).not.toHaveBeenCalled();
  });
});
