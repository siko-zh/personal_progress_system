import type { WidgetInfo } from 'react-native-android-widget';

import { loadTodayDashboard } from '@/features/today/today-read-model';
import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { createTestLocalData, type TestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { refreshWidgets, registerWidgets, widgetsAvailable } from '.';
import { todayWidgetModel } from './today-widget-model';
import { widgetTaskHandler } from './widget-task-handler';

// Tuesday 22 September 2026, 12:00 UTC.
const NOW = '2026-09-22T12:00:00.000Z';
const widgetInfo: WidgetInfo = {
  widgetName: 'Today',
  widgetId: 7,
  width: 320,
  height: 160,
  screenInfo: { screenHeightDp: 800, screenWidthDp: 400, density: 2, densityDpi: 320 },
};

async function seed(data: TestLocalData): Promise<TestLocalData> {
  const { planning, tracking } = data.repositories;
  data.useIds('habit-read', 'habit-run', 'habit-java', 'task-missed', 'task-call', 'task-notes', 'task-done');
  await planning.createHabit({ title: 'Reading', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 20, targetUnit: 'MINUTES' });
  await planning.createHabit({ title: 'Run', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
  await planning.createHabit({ title: 'Java', measurementType: 'TIME', frequencyType: 'DAILY', normalTarget: 60, targetUnit: 'MINUTES' });
  await planning.createTask({ title: 'Report', scheduledStart: '2026-09-22T09:00:00.000Z', scheduledEnd: '2026-09-22T09:30:00.000Z' });
  await planning.createTask({ title: 'Call', scheduledStart: '2026-09-22T17:00:00.000Z', scheduledEnd: '2026-09-22T17:30:00.000Z' });
  await planning.createTask({ title: 'Notes' });
  await planning.createTask({ title: 'Setup' });
  await planning.updateTask('task-done', { status: 'COMPLETED', completedAt: '2026-09-22T08:00:00.000Z' });
  await tracking.upsertHabitEntry({ habitId: 'habit-run', localDate: '2026-09-22', status: 'DONE' });
  await tracking.createManualSession({ habitId: 'habit-java', startedAt: '2026-09-22T07:00:00.000Z', durationMinutes: 25 });
  return data;
}

describe('Today widget', () => {
  beforeEach(() => useLocaleStore.setState({ locale: 'en' }));

  it('lists what matters first: missed, planned by time, open habits, anytime work, then what is done', async () => {
    const data = await seed(await createTestLocalData({ now: NOW }));

    const model = todayWidgetModel(await loadTodayDashboard(data), 'UTC');

    expect(model.title).toBe('Today · Tue, Sep 22');
    expect(model.momentumLabel).toMatch(/^Momentum \d+$/);
    expect(model.doneLabel).toBe('2 of 7 done');
    expect(model.items).toEqual([
      { key: 'task-task-missed', title: 'Report', status: 'missed', detail: 'Missed' },
      { key: 'task-task-call', title: 'Call', status: 'open', detail: '17:00' },
      // Open habits keep Today's order.
      expect.objectContaining({ title: 'Reading', status: 'open', detail: '0 / 20 min' }),
      expect.objectContaining({ title: 'Java', status: 'open', detail: '25 / 60 min' }),
    ]);
    // Notes, Run (done) and Setup (completed) do not fit four rows.
    expect(model.more).toBe(3);
  });

  it('speaks Russian and says when nothing is planned', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    const data = await createTestLocalData({ now: NOW });

    const model = todayWidgetModel(await loadTodayDashboard(data), 'UTC');

    expect(model.title).toMatch(/^Сегодня · /);
    expect(model.momentumLabel).toBe('Темп 0');
    expect(model.doneLabel).toBe('Сделано 0 из 0');
    expect(model.items).toEqual([]);
    expect(model.empty).toBe('На сегодня пока ничего не запланировано.');
  });

  it('draws both themes for the Today widget only', async () => {
    await seed(await setupTestLocalData({ now: NOW }));
    const renderWidget = jest.fn();

    await widgetTaskHandler({ widgetInfo, widgetAction: 'WIDGET_ADDED', renderWidget });
    await widgetTaskHandler({ widgetInfo: { ...widgetInfo, widgetName: 'Other' }, widgetAction: 'WIDGET_UPDATE', renderWidget });
    await widgetTaskHandler({ widgetInfo, widgetAction: 'WIDGET_CLICK', renderWidget });

    expect(renderWidget).toHaveBeenCalledTimes(1);
    expect(renderWidget.mock.calls[0][0]).toEqual({ light: expect.anything(), dark: expect.anything() });
  });

  it('asks to open the app before onboarding, even when an un-onboarded workspace row exists (FIX002)', async () => {
    useLocaleStore.setState({ locale: 'ru' });
    await setupTestLocalData({ now: NOW, onboarded: false });
    const renderWidget = jest.fn();

    await widgetTaskHandler({ widgetInfo, widgetAction: 'WIDGET_UPDATE', renderWidget });

    expect(renderWidget).toHaveBeenCalledTimes(1);
    const { light } = renderWidget.mock.calls[0][0] as { light: { props: { model: { doneLabel: string } } } };
    expect(light.props.model.doneLabel).toBe('Откройте Personal Progress, чтобы начать.');
  });

  it('excludes SKIPPED tasks and does not double-count scheduled habits (FIX002)', async () => {
    const data = await createTestLocalData({ now: NOW });
    const { planning, tracking } = data.repositories;
    data.useIds('habit-java', 'task-habit-java', 'task-skipped');
    await planning.createHabit({
      title: 'Java',
      measurementType: 'TIME',
      frequencyType: 'DAILY',
      normalTarget: 60,
      targetUnit: 'MINUTES',
    });
    await planning.createTask({
      title: 'Java',
      habitId: 'habit-java',
      scheduledStart: '2026-09-22T15:00:00.000Z',
      scheduledEnd: '2026-09-22T16:00:00.000Z',
    });
    await planning.createTask({ title: 'Skipped chore' });
    await planning.updateTask('task-skipped', { status: 'SKIPPED', skipReason: 'NO_TIME' });
    await tracking.upsertHabitEntry({ habitId: 'habit-java', localDate: '2026-09-22', status: 'DONE', value: 60 });

    const model = todayWidgetModel(await loadTodayDashboard(data), 'UTC');

    expect(model.doneLabel).toBe('1 of 1 done');
    expect(model.items).toEqual([
      expect.objectContaining({ key: 'task-task-habit-java', title: 'Java', status: 'done' }),
    ]);
  });

  it('stays out of the way where there is no widget module (tests, iOS, web, Expo Go)', async () => {
    expect(widgetsAvailable()).toBe(false);
    expect(() => registerWidgets()).not.toThrow();
    await expect(refreshWidgets()).resolves.toBeUndefined();
  });
});
