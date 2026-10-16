// App entry: Expo Router, plus the Android home-screen widget handler (WID001),
// which must be registered before Android asks the app to draw a widget.
import 'expo-router/entry';

import { registerWidgets } from './src/widgets';

registerWidgets();
