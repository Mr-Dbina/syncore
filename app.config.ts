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
