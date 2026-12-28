import { loadTodayDashboard } from '@/features/today/today-read-model';
import { setupTestLocalData } from '@/local-data/testing/native-mock';
import { useLocaleStore } from '@/store/locale';
import { habitRows } from './habits-widget';
import { momentumTrackRows } from './momentum-widget';
import { todayRows } from './today-widget';
import { todayWidgetModel } from './today-widget-model';
import { renderFallbackWidget } from './widget-frame';
import { ALL_WIDGET_NAMES, HABITS_WIDGET } from './widget-routes';
import { buildWidget, widgetTaskHandler } from './widget-task-handler';

type Node = { type: string; props: Record<string, unknown>; children?: Node[] };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree') as {
  buildWidgetTree: (tree: unknown) => Node;
};

const NOW = '2026-09-25T12:00:00.000Z';
const HEX = /^#([0-9a-f]{6}|[0-9a-f]{8})$/i;
const SIZES = [
  undefined,
  { width: 110, height: 110 },
  { width: 250, height: 40 },
  { width: 250, height: 56 },
  { width: 250, height: 110 },
  { width: 360, height: 220 },
];

function colorsOf(node: Node): string[] {
  const { color, backgroundColor, borderColor, separator, svgString } = node.props as {
    color?: string;
    backgroundColor?: string;
    borderColor?: Record<string, string>;
    separator?: { color: string };
    svgString?: string;
  };
  const svg = [...(svgString ?? '').matchAll(/(?:fill|stroke)="([^"]*)"/g)]
    .map((match) => match[1])
    .filter((value) => value !== 'none');
  return [
    ...[color, backgroundColor, separator?.color].filter((value): value is string => value !== undefined),
    ...Object.values(borderColor ?? {}),
    ...svg,
    ...(node.children ?? []).flatMap(colorsOf),
  ];
}

function expectDrawable(widget: { light: unknown; dark: unknown }) {
  for (const theme of [widget.light, widget.dark]) {
    const colors = colorsOf(buildWidgetTree(theme));
    expect(colors.length).toBeGreaterThan(0);
    expect(colors.filter((value) => !HEX.test(value))).toEqual([]);
  }
}

async function seed() {
  useLocaleStore.setState({ locale: 'en' });
  const data = await setupTestLocalData({ now: NOW });
  const { planning, tracking } = data.repositories;
  data.useIds('goal', 'h1', 'h2', 'h3', 'task-done');
  await planning.createGoal({ title: 'Java', color: 'teal' });
  await planning.createHabit({ title: 'Run', goalId: 'goal', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
  await planning.createHabit({
    title: 'Java',
    measurementType: 'TIME',
    frequencyType: 'DAILY',
    normalTarget: 60,
    targetUnit: 'MINUTES',
  });
  await planning.createHabit({ title: 'Walk', measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
  await planning.createTask({ title: 'Setup', goalId: 'goal' });
  await planning.updateTask('task-done', { status: 'COMPLETED', completedAt: '2026-09-25T08:00:00.000Z' });
  await tracking.upsertHabitEntry({ habitId: 'h1', localDate: '2026-09-25', status: 'DONE' });
  await tracking.startSession({ title: 'Deep work', plannedMinutes: 30 });
}

describe('widgets through the library tree builder', () => {
  it.each(ALL_WIDGET_NAMES)('%s builds in light and dark at every size', async (name) => {
    await seed();
    for (const size of SIZES) {
      expectDrawable(await buildWidget(name, size));
    }
  });

  it('counts the Today bar like the header: a minimum counts, a skip does not', async () => {
    const data = await setupTestLocalData({ now: NOW });
    const { planning, tracking } = data.repositories;
    data.useIds('h1', 'h2', 'h3');
    for (const title of ['Run', 'Walk', 'Read']) {
      await planning.createHabit({ title, measurementType: 'BOOLEAN', frequencyType: 'DAILY' });
    }
    await tracking.upsertHabitEntry({ habitId: 'h1', localDate: '2026-09-25', status: 'MINIMUM' });
    await tracking.upsertHabitEntry({ habitId: 'h2', localDate: '2026-09-25', status: 'SKIPPED' });

    const model = todayWidgetModel(await loadTodayDashboard(data), 'UTC');

    expect(model).toMatchObject({ countLabel: '1 of 3', dayDone: 1, dayTotal: 3, dayComplete: false });
  });

  it('builds the fallback card', () => expectDrawable(renderFallbackWidget()));

  it('shows only whole rows for the height', () => {
    expect([110, 160, 220].map(todayRows)).toEqual([1, 3, 5]);
    expect([110, 160, 220].map(habitRows)).toEqual([1, 2, 3]);
    expect([110, 160].map(momentumTrackRows)).toEqual([1, 2]);
  });

  it('draws the fallback card instead of nothing when a widget fails to render', async () => {
    await seed();
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const renderWidget = jest.fn().mockImplementationOnce(() => {
      throw new TypeError('boom');
    });

    await widgetTaskHandler({
      widgetInfo: {
        widgetName: HABITS_WIDGET,
        widgetId: 1,
        width: 320,
        height: 160,
        screenInfo: { screenHeightDp: 800, screenWidthDp: 400, density: 2, densityDpi: 320 },
      },
      widgetAction: 'WIDGET_UPDATE',
      renderWidget,
    });

    expect(renderWidget).toHaveBeenCalledTimes(2);
    expectDrawable(renderWidget.mock.calls[1][0]);
    expect(log).toHaveBeenCalledWith('Widget HabitsToday failed: TypeError: boom');
    log.mockRestore();
  });
});
