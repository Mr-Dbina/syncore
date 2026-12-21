function required(name: string, value: string | undefined): string {
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(value: string | undefined): string | undefined {
  return value && value.trim().length > 0 ? value : undefined;
}

export const config = {
  firebaseApiKey: required('EXPO_PUBLIC_FIREBASE_API_KEY', process.env.EXPO_PUBLIC_FIREBASE_API_KEY),
  firebaseAuthDomain: required('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN', process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN),
  firebaseProjectId: required('EXPO_PUBLIC_FIREBASE_PROJECT_ID', process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID),
  firebaseAppId: required('EXPO_PUBLIC_FIREBASE_APP_ID', process.env.EXPO_PUBLIC_FIREBASE_APP_ID),
  // Optional: the Worker-hosted Google bridge uses Worker secrets, not an Expo proxy client ID.
  googleExpoClientId: optional(process.env.EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID),
  googleWebClientId: required('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
  workerUrl: required('EXPO_PUBLIC_WORKER_URL', process.env.EXPO_PUBLIC_WORKER_URL).replace(/\/+$/, ''),
} as const;
