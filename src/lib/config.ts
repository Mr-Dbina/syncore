function required(name: string, value: string | undefined): string {
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const config = {
  firebaseApiKey: required('EXPO_PUBLIC_FIREBASE_API_KEY', process.env.EXPO_PUBLIC_FIREBASE_API_KEY),
  firebaseAuthDomain: required('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN', process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN),
  firebaseProjectId: required('EXPO_PUBLIC_FIREBASE_PROJECT_ID', process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID),
  firebaseAppId: required('EXPO_PUBLIC_FIREBASE_APP_ID', process.env.EXPO_PUBLIC_FIREBASE_APP_ID),
  googleExpoClientId: required('EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID', process.env.EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID),
  googleWebClientId: required('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
  workerUrl: required('EXPO_PUBLIC_WORKER_URL', process.env.EXPO_PUBLIC_WORKER_URL).replace(/\/+$/, ''),
} as const;
