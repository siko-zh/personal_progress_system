import { act, fireEvent, waitFor } from '@testing-library/react-native';

import {
  ASSISTANT_ROUTE_PROMPT,
  AVAILABILITY_PROMPT,
  CHANGE_PROPOSAL_PROMPT,
  HABIT_PROPOSAL_PROMPT,
  PLAN_SELECTION_PROMPT,
} from '@/local-data/ai/proposals';
import { setupTestLocalData } from '@/local-data/testing/native-mock';
import type { TestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { mockAiRelay, type RelayRequest } from '@/testing/ai-relay';
import { renderWithClient } from '@/testing/render';
import { AssistantScreen } from './assistant-screen';

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));

/** A fake model: the route answer first, then the answer of the chosen flow. */
function model(route: unknown, answers: Partial<Record<string, unknown>>) {
  return mockAiRelay(({ system }: RelayRequest) => {
    if (system === ASSISTANT_ROUTE_PROMPT) return route;
    const answer = Object.entries(answers).find(([prompt]) => prompt === system)?.[1];
    if (answer === undefined) throw new Error('unexpected prompt');
    return answer;
  });
}

async function ask(screen: Awaited<ReturnType<typeof renderWithClient>>, text: string) {
  const input = await screen.findByTestId('assistant-input');
  await act(async () => fireEvent.changeText(input, text));
  await act(async () => fireEvent.press(await screen.findByTestId('assistant-send')));
}

async function press(screen: Awaited<ReturnType<typeof renderWithClient>>, testID: string) {
  const target = await screen.findByTestId(testID);
  await act(async () => fireEvent.press(target));
}

const availabilityAnswer = {
  available: [{ dayOfWeek: 1, startTime: '13:00', endTime: '16:00' }],
  preferred: [],
  avoid: [{ dayOfWeek: 5, startTime: '19:00', endTime: '21:00' }],
  fixed: [{ dayOfWeek: 2, startTime: '18:00', endTime: '19:30', title: 'Workout' }],
  constraints: ['Tuesday evening workout'],
};

async function seedHabits(): Promise<TestLocalData> {
  // Thursday 1 October 2026, 06:00 UTC.
  const data = await setupTestLocalData({ now: '2026-10-01T06:00:00.000Z' });
  const { planning } = data.repositories;
  await planning.createAvailabilityRule({ dayOfWeek: 4, startTime: '15:00', endTime: '17:00', kind: 'AVAILABLE' });
  data.useIds('habit-1', 'habit-2');
  await planning.createHabit({ title: 'Study Java', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 60, targetUnit: 'MINUTES' });
  await planning.createHabit({ title: 'Read', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 20, targetUnit: 'MINUTES' });
  return data;
}

describe('AssistantScreen', () => {
  beforeEach(() => useLocaleStore.setState({ locale: 'en' }));

  it('creates a habit described in words only after it is confirmed', async () => {
    const data = await setupTestLocalData();
    model({ action: 'create_habit', habitId: null, horizonDays: 1 }, {
      [HABIT_PROPOSAL_PROMPT]: { intent: { title: 'Practice', measurementType: 'COUNT', normalTarget: 2, frequency: { type: 'TIMES_PER_MONTH', value: 5 } } },
    });
    const screen = await renderWithClient(<AssistantScreen />);

    await ask(screen, 'Practice five times per month');
    expect(await screen.findByTestId('assistant-habit')).toHaveTextContent(/Practice/);
    expect(await data.repositories.planning.listHabits()).toEqual([]);
    await press(screen, 'proposal-create');

    expect(await screen.findByTestId('assistant-done')).toBeOnTheScreen();
    expect(await data.repositories.planning.listHabits()).toEqual([
      expect.objectContaining({ title: 'Practice', measurementType: 'COUNT', frequencyConfig: '{"times":5}' }),
    ]);
  });

  it('saves free time described in words, with an edited window, only after confirmation', async () => {
    const data = await setupTestLocalData();
    const relay = model({ action: 'availability', habitId: null, horizonDays: 1 }, { [AVAILABILITY_PROMPT]: availabilityAnswer });
    const screen = await renderWithClient(<AssistantScreen />);

    await ask(screen, 'Monday after 13:00, Tuesday workout');
    expect(await screen.findByText('Tuesday · 18:00–19:30 · Workout')).toBeOnTheScreen();
    expect(JSON.parse(relay.mock.calls[1][1].body).input).toBe('Monday after 13:00, Tuesday workout');
    await press(screen, 'availability-edit');
    const start = await screen.findByTestId('availability-Available-0-startTime');
    await act(async () => fireEvent.changeText(start, '14:00'));
    await press(screen, 'availability-save');

    await waitFor(async () =>
      expect(await data.repositories.planning.listAvailabilityRules()).toEqual([
        expect.objectContaining({ startTime: '14:00', endTime: '16:00', kind: 'AVAILABLE', source: 'NATURAL_LANGUAGE' }),
        expect.objectContaining({ dayOfWeek: 5, kind: 'AVOID' }),
      ]),
    );
    expect(await data.repositories.planning.listFixedCommitments()).toEqual([
      expect.objectContaining({ title: 'Workout', dayOfWeek: 2 }),
    ]);
  });

  it('lets AI pick habits for a plan while the device computes the slots', async () => {
    const data = await seedHabits();
    const relay = model({ action: 'plan', habitId: null, horizonDays: 1 }, {
      [PLAN_SELECTION_PROMPT]: { habitIds: ['habit-1'], interpretation: 'Make time for Java today' },
    });
    const screen = await renderWithClient(<AssistantScreen />);

    await ask(screen, 'Make time for Java today');
    expect(await screen.findByTestId('assistant-plan')).toHaveTextContent(/Make time for Java today/);
    const sent = JSON.parse(JSON.parse(relay.mock.calls[1][1].body).input);
    expect(sent).toMatchObject({ request: 'Make time for Java today', planningHorizon: { startDate: '2026-10-01', days: 1 } });
    expect(await data.repositories.planning.listTasks()).toEqual([]);
    const apply = await screen.findByTestId('proposal-apply');
    await act(async () => fireEvent.press(apply));

    await waitFor(async () =>
      expect(await data.repositories.planning.listTasks()).toEqual([
        expect.objectContaining({
          habitId: 'habit-1',
          scheduledStart: '2026-10-01T15:00:00.000Z',
          scheduledEnd: '2026-10-01T16:00:00.000Z',
          scheduleSource: 'AI_PROPOSAL',
        }),
      ]),
    );
  });

  it('changes the habit the request names after a before/after confirmation', async () => {
    const data = await seedHabits();
    model({ action: 'change_habit', habitId: 'habit-2', horizonDays: 1 }, {
      [CHANGE_PROPOSAL_PROMPT]: { changes: { normalTarget: 30 } },
    });
    const screen = await renderWithClient(<AssistantScreen />);

    await ask(screen, 'Make reading 30 minutes');
    expect(await screen.findByTestId('change-diff-normalTarget')).toHaveTextContent(/20.*30/);
    expect(await data.repositories.planning.getHabit('habit-2')).toMatchObject({ normalTarget: 20 });
    await press(screen, 'change-confirm');

    await waitFor(async () => expect(await data.repositories.planning.getHabit('habit-2')).toMatchObject({ normalTarget: 30 }));
  });

  it('refuses a change proposal that went stale instead of overwriting a newer edit', async () => {
    const data = await seedHabits();
    model({ action: 'change_habit', habitId: 'habit-2', horizonDays: 1 }, {
      [CHANGE_PROPOSAL_PROMPT]: { changes: { normalTarget: 30 } },
    });
    const screen = await renderWithClient(<AssistantScreen />);

    await ask(screen, 'Make reading 30 minutes');
    await screen.findByTestId('change-confirm');
    await data.repositories.planning.updateHabit('habit-2', { normalTarget: 25 });
    await press(screen, 'change-confirm');

    expect(await screen.findByText('The habit changed after this proposal was created. Request a new proposal.')).toBeOnTheScreen();
    expect(await data.repositories.planning.getHabit('habit-2')).toMatchObject({ normalTarget: 25 });
  });

  it('says what it can do when the request fits nothing, or names an unknown habit', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    await seedHabits();
    model({ action: 'change_habit', habitId: 'invented', horizonDays: 1 }, {});
    const screen = await renderWithClient(<AssistantScreen />);

    await ask(screen, 'Сделай что-нибудь');

    expect(await screen.findByTestId('assistant-unknown')).toHaveTextContent(/Я могу создать привычку/);
  });

  it('explains a model answer it cannot accept and stores nothing', async () => {
    const data = await setupTestLocalData();
    model({ action: 'availability', habitId: null, horizonDays: 1 }, {
      [AVAILABILITY_PROMPT]: { available: [{ dayOfWeek: 1, startTime: '13:00' }] },
    });
    const screen = await renderWithClient(<AssistantScreen />);

    await ask(screen, 'After lunch');

    expect(await screen.findByTestId('assistant-error')).toHaveTextContent('Could not understand that yet — try shorter, concrete wording.');
    expect(await data.repositories.planning.listAvailabilityRules()).toEqual([]);
  });
});
