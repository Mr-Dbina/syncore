/* eslint-env jest */
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
// The native initializer calls a device-only module and has nothing to set up in Jest.
jest.mock('./node_modules/react-native-reanimated/src/initializers', () => ({
  initializeReanimatedModule: () => {},
}));
// The official mock stubs interpolate, which the tab icon motions need.
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  interpolate: jest.requireActual('./node_modules/react-native-reanimated/src/interpolation').interpolate,
}));
require('react-native-gesture-handler/jestSetup');
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  getExactAlarmPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  requestExactAlarmPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  dismissAllNotificationsAsync: jest.fn(async () => {}),
  useLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
}));
