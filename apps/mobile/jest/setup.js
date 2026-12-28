/* global jest, beforeEach, afterEach */
require('react-native-reanimated').setUpTests();
require('react-native-gesture-handler/jestSetup');

// Result animations are off in tests (final states at once); motion tests switch them on.
jest.mock('../src/components/design/motion-preference', () => ({ useMotionReduced: jest.fn(() => true) }));

// Screens read and write the device-local database; tests get real SQLite in memory.
jest.mock('../src/local-data/native', () => require('../src/local-data/testing/native-mock'));

beforeEach(() => {
  // The app is offline-first: any network call must be mocked explicitly by the test.
  globalThis.fetch = jest.fn(() => Promise.reject(new TypeError('Network request failed')));
});

afterEach(() => {
  require('../src/local-data/testing/native-mock').resetTestLocalData();
  delete process.env.EXPO_PUBLIC_AI_RELAY_URL;
});
