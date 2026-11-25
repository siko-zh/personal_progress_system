import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { loadTodayDashboard } from '@/features/today/today-read-model';
import { t } from '@/lib/i18n';
import { withLocalData } from '@/local-data/access';
import { useLocaleStore } from '@/store/locale';
import { renderTodayWidget } from './today-widget';
import { todayWidgetModel, type TodayWidgetModel } from './today-widget-model';

// Loaded only where the widget's native module exists (see ./index.ts).

export const TODAY_WIDGET = 'Today';

/** Today's widget from the local database; before onboarding it asks to open the app. */
export async function buildTodayWidget() {
  const model = await withLocalData(async (context): Promise<TodayWidgetModel> => {
    const workspace = await context.repositories.workspace.get();
    if (!workspace || !workspace.onboardingCompletedAt) {
      return {
        title: t('Today'),
        momentumLabel: '',
        doneLabel: t('Open Personal Progress to start.'),
        items: [],
        more: 0,
        empty: null,
      };
    }
    // The widget may run without the app on screen: speak the workspace's language.
    useLocaleStore.setState({ locale: workspace.locale });
    return todayWidgetModel(await loadTodayDashboard(context), workspace.timezone);
  });
  return renderTodayWidget(model);
}

/** Draws the widget when it is added, resized or on its periodic update. */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  if (props.widgetInfo.widgetName !== TODAY_WIDGET) return;
  try {
    switch (props.widgetAction) {
      case 'WIDGET_ADDED':
      case 'WIDGET_UPDATE':
      case 'WIDGET_RESIZED':
        props.renderWidget(await buildTodayWidget());
        break;
      default:
        break;
    }
  } catch {
    // Avoid unhandled rejections inside Android widget background tasks.
  }
}
