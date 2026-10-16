import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

/**
 * Home-screen widgets (WID001) exist only in an installed Android build.
 * Expo Go, iOS and web have no widget module, and importing the widget
 * library there throws, so it is required lazily behind this check.
 */
export function widgetsAvailable(): boolean {
  if (Platform.OS !== 'android') return false;
  return TurboModuleRegistry.get('AndroidWidget') != null || NativeModules.AndroidWidget != null;
}

/** Called once from the app entry so Android can draw the widget without the app open. */
export function registerWidgets(): void {
  if (!widgetsAvailable()) return;
  // Synchronous on purpose: the handler must exist before Android starts a widget task.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { registerWidgetTaskHandler } =
    require('react-native-android-widget') as typeof import('react-native-android-widget');
  const { widgetTaskHandler } = require('./widget-task-handler') as typeof import('./widget-task-handler');
  /* eslint-enable @typescript-eslint/no-require-imports */
  registerWidgetTaskHandler(widgetTaskHandler);
}

/** Redraws widgets on the home screen after local data changed; a no-op without widgets. */
export async function refreshWidgets(): Promise<void> {
  if (!widgetsAvailable()) return;
  try {
    const { requestWidgetUpdate } = await import('react-native-android-widget');
    const { TODAY_WIDGET, buildTodayWidget } = await import('./widget-task-handler');
    await requestWidgetUpdate({ widgetName: TODAY_WIDGET, renderWidget: () => buildTodayWidget() });
  } catch {
    // A widget that cannot redraw now catches up on its periodic update.
  }
}
