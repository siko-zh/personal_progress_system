import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

import { ALL_WIDGET_NAMES, type WidgetName } from './widget-routes';

/**
 * Home-screen widgets (WID001 + PP2 widget suite) exist only in an installed
 * Android build. Expo Go, iOS and web have no widget module, and importing the
 * widget library there throws, so it is required lazily behind this check.
 */
export function widgetsAvailable(): boolean {
  if (Platform.OS !== 'android') return false;
  return TurboModuleRegistry.get('AndroidWidget') != null || NativeModules.AndroidWidget != null;
}

/** Called once from the app entry so Android can draw widgets without the app open. */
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

/** The message only for code errors: other errors could quote the user's data. */
export function logWidgetError(name: WidgetName, error: unknown): void {
  const detail =
    error instanceof TypeError || error instanceof ReferenceError
      ? `${error.name}: ${error.message}`
      : error instanceof Error
        ? error.name
        : 'unknown error';
  console.error(`Widget ${name} failed: ${detail}`);
}

/**
 * Redraws placed widgets on the home screen after local data changed; a no-op
 * where widgets are unavailable. Unplaced widget types skip rendering cheaply.
 */
export async function refreshWidgets(exclude?: WidgetName): Promise<void> {
  if (!widgetsAvailable()) return;
  try {
    // Lazy require, as in registerWidgets (Jest cannot run a dynamic import()).
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { requestWidgetUpdate } =
      require('react-native-android-widget') as typeof import('react-native-android-widget');
    const { buildWidget } = require('./widget-task-handler') as typeof import('./widget-task-handler');
    /* eslint-enable @typescript-eslint/no-require-imports */
    const names = exclude
      ? ALL_WIDGET_NAMES.filter((name) => name !== exclude)
      : ALL_WIDGET_NAMES;
    // The library draws inside an un-awaited forEach: keep the builds so a background task outlives them.
    const builds: Promise<unknown>[] = [];
    await Promise.all(
      names.map(async (widgetName) => {
        try {
          await requestWidgetUpdate({
            widgetName,
            renderWidget: (info) => {
              const build = buildWidget(widgetName, info).catch((error: unknown) => {
                // The library does not await this callback: log here or nothing is seen.
                logWidgetError(widgetName, error);
                throw error;
              });
              builds.push(build);
              return build;
            },
          });
        } catch (error) {
          logWidgetError(widgetName, error);
          // One widget failing to redraw must not block the rest.
        }
      }),
    );
    await Promise.allSettled(builds);
  } catch {
    // A widget that cannot redraw now catches up on its periodic update.
  }
}
