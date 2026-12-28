import { NativeModules, Platform } from 'react-native';

import { refreshWidgets } from '.';
import { ALL_WIDGET_NAMES } from './widget-routes';

let mockFinished = 0;

jest.mock('./widget-task-handler', () => ({
  buildWidget: () => new Promise((resolve) => setTimeout(() => resolve((mockFinished += 1)), 20)),
}));
// Like the library: the callbacks run in a forEach that nobody awaits.
jest.mock('react-native-android-widget', () => ({
  requestWidgetUpdate: async ({ renderWidget }: { renderWidget: (info: object) => Promise<unknown> }) => {
    [{}].forEach(async (info) => {
      await renderWidget(info);
    });
  },
}));

it('resolves only after every widget has been built', async () => {
  Platform.OS = 'android';
  NativeModules.AndroidWidget = {};

  await refreshWidgets();

  expect(mockFinished).toBe(ALL_WIDGET_NAMES.length);
});
