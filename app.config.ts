import type { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Syncore',
  slug: 'syncore',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  scheme: 'syncore',
  userInterfaceStyle: 'automatic',
  platforms: ['ios', 'android'],
  ios: {
    supportsTablet: false,
  },
  android: {
    package: 'com.nickhos.syncore',
    // Lets reminders fire on the minute on Android 12+; without the grant they fall back to approximate times.
    permissions: ['android.permission.SCHEDULE_EXACT_ALARM'],
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#6E533F',
    },
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#FFF9F0',
        image: './assets/splash-icon.png',
        imageWidth: 200,
      },
    ],
    [
      'expo-notifications',
      { icon: './assets/notification-icon.png', color: '#A85A24', enableRemoteNotifications: false },
    ],
  ],
  extra: {
    ...config.extra,
    eas: {
      projectId: '50c09d12-35c3-4849-88a2-abc2f8de0216',
    },
  },
  experiments: {
    typedRoutes: true,
  },
});
