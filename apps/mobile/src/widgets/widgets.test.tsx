import type { WidgetInfo } from 'react-native-android-widget';

import { loadHeatmap } from '@/features/progress/progress-read-model';
import { loadTodayDashboard } from '@/features/today/today-read-model';
import { loadTrackStreaks, updateTrackStreakNorm } from '@/local-data/progress/track-streak';
import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { createTestLocalData } from '@/local-data/testing/test-local-data';
import { useLocaleStore } from '@/store/locale';
import { darkColors, lightColors } from '@/theme/colors';
import { habitsWidgetModel } from './habits-widget-model';
import {
  HEATMAP_WIDGET_WEEKS,
  heatmapWidgetModel,
  heatmapWidgetStartDate,
} from './heatmap-widget-model';
import { momentumWidgetModel } from './momentum-widget-model';
import { nowWidgetModel } from './now-widget-model';
import { todayWidgetModel } from './today-widget-model';
import {
  ALL_WIDGET_NAMES,
  HABITS_WIDGET,
  HEATMAP_WIDGET,
  MOMENTUM_WIDGET,
  NOW_WIDGET,
  TODAY_WIDGET,
  TOGGLE_HABIT_ACTION,
  WIDGET_URIS,
} from './widget-routes';
import {
  flameSvg,
  heatmapGridSvg,
  momentumMeterSvg,
  playSvg,
  plusSvg,
  snowflakeSvg,
} from './widget-svg';
import { widgetTaskHandler } from './widget-task-handler';

// Friday 25 September 2026, 12:00 UTC (3 days left in Mon–Sun week: Fri, Sat, Sun).
const NOW = '2026-09-25T12:00:00.000Z';

function infoFor(widgetName: string): WidgetInfo {
  return {
    widgetName,
    widgetId: 11,
    width: 320,
    height: 160,
    screenInfo: { screenHeightDp: 800, screenWidthDp: 400, density: 2, densityDpi: 320 },
  };
}

describe('PP2 Android widgets suite', () => {
  beforeEach(() => useLocaleStore.setState({ locale: 'en' }));

  describe('Today widget PP2 upgrades', () => {
    it('adds track color dots, active session indicator, and quiet streak-at-risk hint', async () => {
      const data = await createTestLocalData({ now: NOW });
      const { planning, tracking } = data.repositories;
      data.useIds('goal-java', 'habit-java', 'task-call', 'task-notes', 'task-other');
      await planning.createGoal({ title: 'Java', color: 'teal' });
      // Enable weekly norm of 3 days/week on Monday of the previous week and fulfill previous week so streak is active.
      await planning.replaceGoalStreakNormsFrom('goal-java', '2026-09-14', [
        { effectiveWeek: '2026-09-14', weeklyNorm: 3 },
      ]);
      await planning.createHabit({
        title: 'Java practice',
        goalId: 'goal-java',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 45,
        targetUnit: 'MINUTES',
      });
      for (const date of ['2026-09-14', '2026-09-16', '2026-09-18']) {
        await tracking.createManualSession({
          habitId: 'habit-java',
          startedAt: `${date}T10:00:00.000Z`,
          durationMinutes: 45,
        });
      }
      // This week: 1 day logged (Mon), 2 more needed with 3 days left (Fri..Sun) → at risk!
      await tracking.createManualSession({
        habitId: 'habit-java',
        startedAt: '2026-09-21T10:00:00.000Z',
        durationMinutes: 45,
      });
      await planning.createTask({
        title: 'Review PR',
        goalId: 'goal-java',
        scheduledStart: '2026-09-25T16:00:00.000Z',
        scheduledEnd: '2026-09-25T16:30:00.000Z',
      });
      await planning.createTask({ title: 'Groceries' });
      await planning.createTask({ title: 'Backup' });
      await tracking.startSession({ title: 'Deep Java', plannedMinutes: 40 });

      const [dashboard, streaks] = await Promise.all([
        loadTodayDashboard(data),
        loadTrackStreaks(data),
      ]);
      const model = todayWidgetModel(dashboard, 'UTC', undefined, streaks);

      expect(model.activeSessionLabel).toBe('In progress · Deep Java');
      expect(model.streakHint).toBe('Java: 3 days left, 2 times more needed');
      // 4 rows minus 2 banners (active session + streak hint) = 2 visible rows.
      expect(model.items).toHaveLength(2);
      expect(model.items[0]).toMatchObject({ title: 'Review PR', trackColor: 'teal' });
      expect(model.items[1]).toMatchObject({ title: 'Java practice', trackColor: 'teal' });
      expect(model.more).toBe(2);
    });
  });

  describe('MomentumStreaks (2×2) widget', () => {
    it('summarizes score, pace, and top 2 tracks ordered by live streak length', async () => {
      const data = await createTestLocalData({ now: NOW });
      const { planning, tracking } = data.repositories;
      data.useIds('goal-java', 'goal-eng', 'goal-off', 'habit-java', 'habit-eng');
      await planning.createGoal({ title: 'Java', color: 'teal' });
      await planning.createGoal({ title: 'English', color: 'violet' });
      await planning.createGoal({ title: 'Unstreaked', color: 'slate' });
      await planning.createHabit({
        title: 'Java',
        goalId: 'goal-java',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 45,
        targetUnit: 'MINUTES',
      });
      await planning.createHabit({
        title: 'English',
        goalId: 'goal-eng',
        measurementType: 'BOOLEAN',
        frequencyType: 'DAILY',
      });
      await planning.replaceGoalStreakNormsFrom('goal-java', '2026-09-14', [
        { effectiveWeek: '2026-09-14', weeklyNorm: 2 },
      ]);
      await updateTrackStreakNorm(data, 'goal-eng', 3);

      for (const date of ['2026-09-14', '2026-09-16', '2026-09-21', '2026-09-25']) {
        await tracking.createManualSession({
          habitId: 'habit-java',
          startedAt: `${date}T09:00:00.000Z`,
          durationMinutes: 45,
        });
      }
      await tracking.upsertHabitEntry({
        habitId: 'habit-eng',
        localDate: '2026-09-25',
        status: 'DONE',
      });

      const [dashboard, streaks] = await Promise.all([
        loadTodayDashboard(data),
        loadTrackStreaks(data),
      ]);
      const model = momentumWidgetModel(dashboard, streaks);

      expect(model.title).toBe('Momentum');
      expect(model.score).toBeGreaterThan(0);
      expect(model.dormant).toBe(false);
      expect(model.tracks.map((track) => track.title)).toEqual(['Java', 'English']);
      expect(model.tracks[0]).toMatchObject({
        color: 'teal',
        active: true,
        weekProgress: '2/2',
      });
      expect(model.tracks[0].streakDays).toBeGreaterThan(model.tracks[1].streakDays);
    });

    it('uses dormant state cleanly when Momentum is 0 (RU)', async () => {
      useLocaleStore.setState({ locale: 'ru' });
      const data = await createTestLocalData({ now: NOW });

      const model = momentumWidgetModel(await loadTodayDashboard(data), new Map());

      expect(model.title).toBe('Темп');
      expect(model.score).toBe(0);
      expect(model.dormant).toBe(true);
      expect(model.stateLabel).toBe('Готовы двигаться');
      expect(model.activeDaysLabel).toBe('0 из 7 активных дней');
    });
  });

  describe('NowQuickStart (4×1) widget', () => {
    it('prioritizes running session → current block → next block → anytime task → open habit → empty', async () => {
      const data = await createTestLocalData({ now: NOW });
      const { planning, tracking } = data.repositories;

      // Empty day
      let model = nowWidgetModel(await loadTodayDashboard(data));
      expect(model.actionUri).toBe(WIDGET_URIS.focusNew);
      expect(model.title).toBe('Start focus');

      // Open boolean habit → opens habit detail
      data.useIds('habit-vitamins', 'task-anytime', 'task-next', 'task-now');
      await planning.createHabit({
        title: 'Vitamins',
        measurementType: 'BOOLEAN',
        frequencyType: 'DAILY',
      });
      model = nowWidgetModel(await loadTodayDashboard(data));
      expect(model.title).toBe('Vitamins');
      expect(model.actionUri).toBe(WIDGET_URIS.habitDetail('habit-vitamins'));

      // Anytime task overrides open habit per chooseNow()
      await planning.createTask({ title: 'Draft outline' });
      model = nowWidgetModel(await loadTodayDashboard(data));
      expect(model.eyebrow).toBe('Anytime');
      expect(model.title).toBe('Draft outline');
      expect(model.actionUri).toBe(WIDGET_URIS.focusForTask('task-anytime'));

      // Upcoming block overrides anytime task
      await planning.createTask({
        title: 'Architecture sync',
        scheduledStart: '2026-09-25T13:30:00.000Z',
        scheduledEnd: '2026-09-25T14:00:00.000Z',
      });
      model = nowWidgetModel(await loadTodayDashboard(data));
      expect(model.eyebrow).toContain('13:30');
      expect(model.title).toBe('Architecture sync');
      expect(model.actionUri).toBe(WIDGET_URIS.focusForTask('task-next'));

      // Block currently running overrides upcoming block
      await planning.createTask({
        title: 'Spring Boot',
        scheduledStart: '2026-09-25T11:30:00.000Z',
        scheduledEnd: '2026-09-25T12:30:00.000Z',
      });
      model = nowWidgetModel(await loadTodayDashboard(data));
      expect(model.eyebrow).toBe('Now · until 12:30');
      expect(model.title).toBe('Spring Boot');
      expect(model.actionUri).toBe(WIDGET_URIS.focusForTask('task-now'));

      // Active running session overrides everything
      await tracking.startSession({ title: 'Live coding', plannedMinutes: 45 });
      model = nowWidgetModel(await loadTodayDashboard(data));
      expect(model.isRunning).toBe(true);
      expect(model.eyebrow).toBe('In progress');
      expect(model.title).toBe('Live coding');
      expect(model.actionUri).toBe(WIDGET_URIS.session);
    });
  });

  describe('HabitsToday (4×2) interactive widget', () => {
    it('orders open habits first and distinguishes 1-tap toggleable vs Focus-launch habits', async () => {
      const data = await createTestLocalData({ now: NOW });
      const { planning, tracking } = data.repositories;
      data.useIds('h1', 'h2', 'h3', 'h4', 'h5');
      await planning.createHabit({ title: 'Run', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
      await planning.createHabit({
        title: 'Java',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 60,
        targetUnit: 'MINUTES',
      });
      await planning.createHabit({ title: 'Vitamins', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
      await planning.createHabit({ title: 'Journal', measurementType: 'OPTIONAL_RESULT', frequencyType: 'DAILY' });
      await planning.createHabit({ title: 'Stretch', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
      await tracking.upsertHabitEntry({ habitId: 'h1', localDate: '2026-09-25', status: 'DONE' });

      const model = habitsWidgetModel(await loadTodayDashboard(data));

      expect(model.progressLabel).toBe('1 of 5');
      expect(model.items).toHaveLength(4);
      expect(model.more).toBe(1);
      // All 4 open habits come before already-done Run.
      expect(model.items.every((item) => item.status === 'open')).toBe(true);
      const java = model.items.find((item) => item.id === 'h2');
      const vitamins = model.items.find((item) => item.id === 'h3');
      expect(java).toMatchObject({ toggleable: false, openUri: WIDGET_URIS.focusForHabit('h2') });
      expect(vitamins).toMatchObject({ toggleable: true, localDate: '2026-09-25' });
    });

    it('toggles a boolean habit on tap and untoggles on second tap via widgetTaskHandler', async () => {
      const data = await setupTestLocalData({ now: NOW });
      data.useIds('habit-run', 'habit-java');
      await data.repositories.planning.createHabit({
        title: 'Run',
        measurementType: 'BOOLEAN',
        frequencyType: 'DAILY',
      });
      await data.repositories.planning.createHabit({
        title: 'Java',
        measurementType: 'TIME',
        frequencyType: 'DAILY',
        normalTarget: 60,
        targetUnit: 'MINUTES',
      });
      const renderWidget = jest.fn();

      // Tap 1: marks Run as DONE
      await widgetTaskHandler({
        widgetInfo: infoFor(HABITS_WIDGET),
        widgetAction: 'WIDGET_CLICK',
        clickAction: TOGGLE_HABIT_ACTION,
        clickActionData: { habitId: 'habit-run', localDate: '2026-09-25' },
        renderWidget,
      });
      expect(renderWidget).toHaveBeenCalledTimes(1);
      let entries = await data.repositories.tracking.listHabitEntries('habit-run', {
        from: '2026-09-25',
        to: '2026-09-25',
      });
      expect(entries).toHaveLength(1);
      expect(entries[0].status).toBe('DONE');

      // Tap 2: untoggles Run back to open
      await widgetTaskHandler({
        widgetInfo: infoFor(HABITS_WIDGET),
        widgetAction: 'WIDGET_CLICK',
        clickAction: TOGGLE_HABIT_ACTION,
        clickActionData: { habitId: 'habit-run', localDate: '2026-09-25' },
        renderWidget,
      });
      entries = await data.repositories.tracking.listHabitEntries('habit-run', {
        from: '2026-09-25',
        to: '2026-09-25',
      });
      expect(entries).toHaveLength(0);

      // Guard: stale date from yesterday does NOT mutate yesterday's record
      await widgetTaskHandler({
        widgetInfo: infoFor(HABITS_WIDGET),
        widgetAction: 'WIDGET_CLICK',
        clickAction: TOGGLE_HABIT_ACTION,
        clickActionData: { habitId: 'habit-run', localDate: '2026-09-24' },
        renderWidget,
      });
      expect(
        await data.repositories.tracking.listHabitEntries('habit-run', {
          from: '2026-09-24',
          to: '2026-09-25',
        }),
      ).toHaveLength(0);

      // Guard: timed habit cannot be blindly toggled via TOGGLE_HABIT
      await widgetTaskHandler({
        widgetInfo: infoFor(HABITS_WIDGET),
        widgetAction: 'WIDGET_CLICK',
        clickAction: TOGGLE_HABIT_ACTION,
        clickActionData: { habitId: 'habit-java', localDate: '2026-09-25' },
        renderWidget,
      });
      expect(
        await data.repositories.tracking.listHabitEntries('habit-java', {
          from: '2026-09-25',
          to: '2026-09-25',
        }),
      ).toHaveLength(0);
    });
  });

  describe('ActivityHeatmap (4×2) widget', () => {
    it('aligns 18 Mon–Sun weeks ending today, marks future weekdays null, and summarizes RU/EN', async () => {
      const data = await createTestLocalData({ now: NOW });
      await data.repositories.tracking.createManualSession({
        title: 'Deep work',
        startedAt: '2026-09-25T09:00:00.000Z',
        durationMinutes: 90,
      });
      await data.repositories.tracking.createManualSession({
        title: 'Yesterday',
        startedAt: '2026-09-24T09:00:00.000Z',
        durationMinutes: 60,
      });

      const from = heatmapWidgetStartDate('2026-09-25');
      expect(from).toBe('2026-05-25'); // Monday 17 weeks before Mon 2026-09-21
      const heatmap = await loadHeatmap(data, { from, to: '2026-09-25', metric: 'MOMENTUM' });
      const model = heatmapWidgetModel(heatmap, '2026-09-25');

      expect(model.columns).toBe(HEATMAP_WIDGET_WEEKS);
      expect(model.cells).toHaveLength(HEATMAP_WIDGET_WEEKS * 7);
      // Friday is ISO weekday 5 (index 4), so Sat (index 5) and Sun (index 6) in the last column are null.
      expect(model.cells[model.cells.length - 1]).toBeNull();
      expect(model.cells[model.cells.length - 2]).toBeNull();
      expect(model.cells[model.cells.length - 3]).not.toBeNull();
      expect(model.activeDays).toBe(2);
      expect(model.totalMinutes).toBe(150);
      expect(model.summaryLabel).toBe('2 active days · 2h 30m');

      useLocaleStore.setState({ locale: 'ru' });
      const ruModel = heatmapWidgetModel(heatmap, '2026-09-25');
      expect(ruModel.title).toBe('Карта активности');
      expect(ruModel.summaryLabel).toBe('2 активных дня · 2 ч 30 мин');
    });
  });

  describe('All 5 widgets through widgetTaskHandler + SVG builders', () => {
    it('renders { light, dark } for every registered widget and protects un-onboarded state', async () => {
      useLocaleStore.setState({ locale: 'ru' });
      await setupTestLocalData({ now: NOW, onboarded: false });
      // The fallback card would pass the shape checks below; a logged failure must not.
      const log = jest.spyOn(console, 'error');

      for (const name of ALL_WIDGET_NAMES) {
        const renderWidget = jest.fn();
        await widgetTaskHandler({
          widgetInfo: infoFor(name),
          widgetAction: 'WIDGET_ADDED',
          renderWidget,
        });
        expect(renderWidget).toHaveBeenCalledTimes(1);
        expect(renderWidget.mock.calls[0][0]).toEqual({
          light: expect.anything(),
          dark: expect.anything(),
        });
      }

      // Now onboarded: all 5 render cleanly from real SQLite data.
      const data = await setupTestLocalData({ now: NOW, onboarded: true });
      await data.repositories.tracking.createManualSession({
        title: 'Study',
        startedAt: '2026-09-25T08:00:00.000Z',
        durationMinutes: 45,
      });

      for (const name of [
        TODAY_WIDGET,
        MOMENTUM_WIDGET,
        NOW_WIDGET,
        HABITS_WIDGET,
        HEATMAP_WIDGET,
      ]) {
        const renderWidget = jest.fn();
        await widgetTaskHandler({
          widgetInfo: infoFor(name),
          widgetAction: 'WIDGET_UPDATE',
          renderWidget,
        });
        expect(renderWidget).toHaveBeenCalledTimes(1);
        expect(renderWidget.mock.calls[0][0]).toEqual({
          light: expect.anything(),
          dark: expect.anything(),
        });
      }
      expect(log).not.toHaveBeenCalled();
      log.mockRestore();
    });

    it('produces clean inline SVG strings with zero emoji for both light and dark themes', () => {
      for (const palette of [lightColors, darkColors]) {
        const svgs = [
          flameSvg(palette, 14),
          snowflakeSvg(palette, 14),
          playSvg(palette.accentPrimary, 12),
          plusSvg(palette.accentContrast, 14),
          momentumMeterSvg(74, palette, 148, 7),
          heatmapGridSvg([0, 1, 2, 3, null, 0, 1], 1, palette, 100, 100),
        ];
        for (const svg of svgs) {
          expect(svg.startsWith('<svg ')).toBe(true);
          expect(svg.endsWith('</svg>')).toBe(true);
          expect(svg).not.toMatch(/[🔥❄️▶✅]/u);
        }
      }
    });
  });
});
