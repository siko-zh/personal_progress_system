'use no memo';
// The widget library calls widgets as plain functions outside React: keep the compiler out.

import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { loadHeatmap } from '@/features/progress/progress-read-model';
import { loadTodayDashboard } from '@/features/today/today-read-model';
import { t } from '@/lib/i18n';
import { withLocalData } from '@/local-data/access';
import { localToday } from '@/local-data/progress/evidence';
import { loadTrackStreaks } from '@/local-data/progress/track-streak';
import { syncNotifications } from '@/notifications';
import { useLocaleStore } from '@/store/locale';
import { habitRows, renderHabitsWidget } from './habits-widget';
import { habitsOnboardingModel, habitsWidgetModel } from './habits-widget-model';
import { renderHeatmapWidget } from './heatmap-widget';
import {
  heatmapOnboardingModel,
  heatmapWidgetModel,
  heatmapWidgetStartDate,
} from './heatmap-widget-model';
import { logWidgetError, refreshWidgets } from './index';
import { renderMomentumWidget } from './momentum-widget';
import { momentumOnboardingModel, momentumWidgetModel } from './momentum-widget-model';
import { renderNowWidget } from './now-widget';
import { nowOnboardingModel, nowWidgetModel } from './now-widget-model';
import { renderTodayWidget, todayHintRows, todayRows } from './today-widget';
import { todayWidgetModel, type TodayWidgetModel } from './today-widget-model';
import { DEFAULT_SIZE, renderFallbackWidget, type WidgetSize } from './widget-frame';
import {
  ALL_WIDGET_NAMES,
  HABITS_WIDGET,
  HEATMAP_WIDGET,
  MOMENTUM_WIDGET,
  NOW_WIDGET,
  TODAY_WIDGET,
  TOGGLE_HABIT_ACTION,
  type WidgetName,
} from './widget-routes';

// Loaded only where the widget's native module exists (see ./index.ts).

export {
  ALL_WIDGET_NAMES,
  HABITS_WIDGET,
  HEATMAP_WIDGET,
  MOMENTUM_WIDGET,
  NOW_WIDGET,
  TODAY_WIDGET,
  TOGGLE_HABIT_ACTION,
};

function isWidgetName(name: string): name is WidgetName {
  return (ALL_WIDGET_NAMES as readonly string[]).includes(name);
}

/** Today's widget from the local database; before onboarding it asks to open the app. */
export async function buildTodayWidget(size: WidgetSize = DEFAULT_SIZE) {
  const model = await withLocalData(async (context): Promise<TodayWidgetModel> => {
    const workspace = await context.repositories.workspace.get();
    if (!workspace || !workspace.onboardingCompletedAt) {
      return {
        title: t('Today'),
        momentumLabel: '',
        doneLabel: t('Open Personal Progress to start.'),
        countLabel: '',
        dayDone: 0,
        dayTotal: 0,
        dayComplete: false,
        activeSessionLabel: null,
        streakHint: null,
        items: [],
        more: 0,
        empty: null,
      };
    }
    // The widget may run without the app on screen: speak the workspace's language.
    useLocaleStore.setState({ locale: workspace.locale });
    const [dashboard, streaks] = await Promise.all([
      loadTodayDashboard(context),
      loadTrackStreaks(context),
    ]);
    return todayWidgetModel(
      dashboard,
      workspace.timezone,
      todayRows(size.height),
      streaks,
      todayHintRows(size.width),
    );
  });
  return renderTodayWidget(model, size);
}

/** Momentum & Streaks 2×2 widget. */
export async function buildMomentumWidget(size: WidgetSize = DEFAULT_SIZE) {
  const model = await withLocalData(async (context) => {
    const workspace = await context.repositories.workspace.get();
    if (!workspace || !workspace.onboardingCompletedAt) {
      return momentumOnboardingModel();
    }
    useLocaleStore.setState({ locale: workspace.locale });
    const [dashboard, streaks] = await Promise.all([
      loadTodayDashboard(context),
      loadTrackStreaks(context),
    ]);
    return momentumWidgetModel(dashboard, streaks);
  });
  return renderMomentumWidget(model, size);
}

/** Now / Quick Start 4×1 widget. */
export async function buildNowWidget(size: WidgetSize = DEFAULT_SIZE) {
  const model = await withLocalData(async (context) => {
    const workspace = await context.repositories.workspace.get();
    if (!workspace || !workspace.onboardingCompletedAt) {
      return nowOnboardingModel();
    }
    useLocaleStore.setState({ locale: workspace.locale });
    const dashboard = await loadTodayDashboard(context);
    return nowWidgetModel(dashboard);
  });
  return renderNowWidget(model, size);
}

/** Interactive Habits Today 4×2 widget. */
export async function buildHabitsWidget(size: WidgetSize = DEFAULT_SIZE) {
  const model = await withLocalData(async (context) => {
    const workspace = await context.repositories.workspace.get();
    if (!workspace || !workspace.onboardingCompletedAt) {
      return habitsOnboardingModel();
    }
    useLocaleStore.setState({ locale: workspace.locale });
    const dashboard = await loadTodayDashboard(context);
    return habitsWidgetModel(dashboard, habitRows(size.height) * 2);
  });
  return renderHabitsWidget(model);
}

/** 18-week Activity Heatmap 4×2 widget. */
export async function buildHeatmapWidget(size: WidgetSize = DEFAULT_SIZE) {
  const model = await withLocalData(async (context) => {
    const workspace = await context.repositories.workspace.get();
    if (!workspace || !workspace.onboardingCompletedAt) {
      return heatmapOnboardingModel();
    }
    useLocaleStore.setState({ locale: workspace.locale });
    const today = await localToday(context);
    const heatmap = await loadHeatmap(context, {
      from: heatmapWidgetStartDate(today),
      to: today,
      metric: 'MOMENTUM',
    });
    return heatmapWidgetModel(heatmap, today);
  });
  return renderHeatmapWidget(model, size);
}

/** Builds light + dark widget elements for any registered PPS widget name. */
export function buildWidget(name: WidgetName, size?: { width: number; height: number }) {
  // Some launchers report zero before the widget is measured.
  const fit: WidgetSize = size && size.width > 0 && size.height > 0 ? size : DEFAULT_SIZE;
  switch (name) {
    case TODAY_WIDGET:
      return buildTodayWidget(fit);
    case MOMENTUM_WIDGET:
      return buildMomentumWidget(fit);
    case NOW_WIDGET:
      return buildNowWidget(fit);
    case HABITS_WIDGET:
      return buildHabitsWidget(fit);
    case HEATMAP_WIDGET:
      return buildHeatmapWidget(fit);
  }
}

/**
 * Toggles a BOOLEAN / OPTIONAL_RESULT habit directly from the home-screen widget.
 * Ignores stale dates (e.g. yesterday's unrefreshed tile) and unknown or timed habits.
 */
async function toggleHabitFromWidget(
  habitId: unknown,
  localDate: unknown,
): Promise<boolean> {
  if (typeof habitId !== 'string' || habitId.length === 0) return false;
  if (typeof localDate !== 'string' || localDate.length === 0) return false;
  return withLocalData(async (context) => {
    const workspace = await context.repositories.workspace.get();
    if (!workspace || !workspace.onboardingCompletedAt) return false;
    useLocaleStore.setState({ locale: workspace.locale });
    const today = await localToday(context);
    if (localDate !== today) return false;

    const habit = await context.repositories.planning.getHabit(habitId);
    if (!habit || !habit.active) return false;
    if (habit.measurementType !== 'BOOLEAN' && habit.measurementType !== 'OPTIONAL_RESULT') {
      return false;
    }

    const entries = await context.repositories.tracking.listHabitEntries(habitId, {
      from: today,
      to: today,
    });
    const current = entries[0];
    if (current && (current.status === 'DONE' || current.status === 'MINIMUM')) {
      await context.repositories.tracking.deleteHabitEntry(habitId, today);
    } else {
      await context.repositories.tracking.upsertHabitEntry({
        habitId,
        localDate: today,
        status: 'DONE',
      });
    }
    return true;
  });
}

/** Draws one widget; a failure shows a plain card instead of a transparent hole. */
async function drawWidget(name: WidgetName, props: WidgetTaskHandlerProps): Promise<void> {
  try {
    // renderWidget builds the tree synchronously, so it is covered too.
    props.renderWidget(await buildWidget(name, props.widgetInfo));
  } catch (error) {
    logWidgetError(name, error);
    props.renderWidget(renderFallbackWidget());
  }
}

/** Draws widgets on add/update/resize and handles background habit toggle taps. */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  const widgetName = props.widgetInfo.widgetName;
  if (!isWidgetName(widgetName)) return;
  try {
    switch (props.widgetAction) {
      case 'WIDGET_ADDED':
      case 'WIDGET_UPDATE':
      case 'WIDGET_RESIZED':
        await drawWidget(widgetName, props);
        break;
      case 'WIDGET_CLICK':
        if (widgetName === HABITS_WIDGET && props.clickAction === TOGGLE_HABIT_ACTION) {
          let changed = false;
          try {
            changed = await toggleHabitFromWidget(
              props.clickActionData?.habitId,
              props.clickActionData?.localDate,
            );
          } catch (error) {
            logWidgetError(widgetName, error);
          }
          await drawWidget(widgetName, props);
          if (changed) {
            await refreshWidgets(HABITS_WIDGET);
            // Awaited: Android ends the background task with this handler.
            await syncNotifications();
          }
        }
        break;
      default:
        break;
    }
  } catch (error) {
    // No unhandled rejections inside Android widget background tasks.
    logWidgetError(widgetName, error);
  }
}
