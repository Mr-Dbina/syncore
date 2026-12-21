import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import type { Persistence } from 'firebase/auth';
import { getAuth, initializeAuth } from 'firebase/auth';
import * as FirebaseAuth from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

import { config } from './config';

const app = getApps().length
  ? getApp()
  : initializeApp({
      apiKey: config.firebaseApiKey,
      authDomain: config.firebaseAuthDomain,
      projectId: config.firebaseProjectId,
      appId: config.firebaseAppId,
    });

// Metro resolves firebase/auth with the react-native condition at runtime, but its web typings omit this export.
const getReactNativePersistence = (
  FirebaseAuth as unknown as { getReactNativePersistence: (storage: unknown) => Persistence }
).getReactNativePersistence;

function createAuth() {
  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    // Fast Refresh re-ran the module and Auth is already initialized for this app.
    return getAuth(app);
  }
}

export const auth = createAuth();
export const db = getFirestore(app);
