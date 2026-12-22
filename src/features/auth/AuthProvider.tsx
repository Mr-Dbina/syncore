import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { AppError, toAppError } from '@/lib/errors';
import { auth } from '@/lib/firebase';
import type { UserProfile } from '@/types/domain';

import { connectNative } from '../calendar/calendarService';

import { withDeadline } from './googleBridge';
import { getGoogleTokens } from './nativeGoogle';
import { ensureUserProfile, setCalendarConnection } from './profileService';
import { normalizeEmail } from './validation';

export type AuthStatus = 'bootstrapping' | 'signedOut' | 'signedIn';

export interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  status: AuthStatus;
  profileError: AppError | null;
  signInEmail: (email: string, password: string) => Promise<void>;
  registerEmail: (name: string, email: string, password: string) => Promise<void>;
  signInGoogle: () => Promise<void>;
  sendReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  retryProfile: () => Promise<void>;
  // Account deletion: password for email accounts, Google otherwise. Resolves false if Google was cancelled.
  reauthenticate: (password?: string) => Promise<boolean>;
  cancelGoogle: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const FIREBASE_TIMEOUT_MS = 20_000;
const PROFILE_RETRY_DELAYS_MS = [300, 700];

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function ensureProfileWithRetry(user: User, nameOverride?: string): Promise<UserProfile> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= PROFILE_RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      return await ensureUserProfile(user.uid, {
        displayName: nameOverride ?? user.displayName,
        email: user.email ?? '',
      });
    } catch (error) {
      lastError = error;
      if (attempt < PROFILE_RETRY_DELAYS_MS.length) await wait(PROFILE_RETRY_DELAYS_MS[attempt]);
    }
  }
  throw toAppError(lastError);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<AuthStatus>('bootstrapping');
  const [profileError, setProfileError] = useState<AppError | null>(null);

  const activeUidRef = useRef<string | null>(null);
  const signedInUidRef = useRef<string | null>(null);
  const profileRunRef = useRef(0);
  const pendingNameRef = useRef<{ email: string; name: string } | null>(null);
  const googleAbortRef = useRef<AbortController | null>(null);
  const inFlightProfileRef = useRef<{ key: string; promise: Promise<UserProfile> } | null>(null);

  const ensureProfile = useCallback((firebaseUser: User, nameOverride?: string): Promise<UserProfile> => {
    const key = `${firebaseUser.uid}|${nameOverride ?? firebaseUser.displayName ?? ''}|${firebaseUser.email ?? ''}`;
    const current = inFlightProfileRef.current;
    if (current?.key === key) return current.promise;

    const promise = ensureProfileWithRetry(firebaseUser, nameOverride);
    inFlightProfileRef.current = { key, promise };
    promise
      .finally(() => {
        if (inFlightProfileRef.current?.promise === promise) inFlightProfileRef.current = null;
      })
      .catch(() => {
        // Caller handles the rejection; this only clears the in-flight cache.
      });
    return promise;
  }, []);

  const loadProfile = useCallback(
    async (firebaseUser: User, nameOverride?: string): Promise<void> => {
      const run = ++profileRunRef.current;
      const uid = firebaseUser.uid;
      setProfileError(null);
      try {
        const loaded = await ensureProfile(firebaseUser, nameOverride);
        if (activeUidRef.current !== uid || profileRunRef.current !== run) return;
        signedInUidRef.current = uid;
        setUser(firebaseUser);
        setProfile(loaded);
        setProfileError(null);
        setStatus('signedIn');
      } catch (error) {
        if (activeUidRef.current !== uid || profileRunRef.current !== run) return;
        if (signedInUidRef.current === uid) return;
        setUser(firebaseUser);
        setProfile(null);
        setProfileError(toAppError(error));
      }
    },
    [ensureProfile],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (!firebaseUser) {
        activeUidRef.current = null;
        signedInUidRef.current = null;
        profileRunRef.current += 1;
        pendingNameRef.current = null;
        inFlightProfileRef.current = null;
        setUser(null);
        setProfile(null);
        setProfileError(null);
        setStatus('signedOut');
        return;
      }

      activeUidRef.current = firebaseUser.uid;
      const pending = pendingNameRef.current;
      const email = normalizeEmail(firebaseUser.email ?? '');
      const nameOverride = pending && pending.email === email ? pending.name : undefined;
      if (signedInUidRef.current !== firebaseUser.uid) setStatus('bootstrapping');
      void loadProfile(firebaseUser, nameOverride);
    });
    return unsubscribe;
  }, [loadProfile]);

  const signInEmail = useCallback(async (email: string, password: string): Promise<void> => {
    try {
      await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
    } catch (error) {
      throw toAppError(error);
    }
  }, []);

  const registerEmail = useCallback(
    async (name: string, email: string, password: string): Promise<void> => {
      const trimmedName = name.trim();
      const normalizedEmail = normalizeEmail(email);
      pendingNameRef.current = { email: normalizedEmail, name: trimmedName };
      try {
        const credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
        await updateProfile(credential.user, { displayName: trimmedName });
        await ensureProfile(credential.user, trimmedName);
        await loadProfile(credential.user, trimmedName);
        pendingNameRef.current = null;
      } catch (error) {
        pendingNameRef.current = null;
        throw toAppError(error);
      }
    },
    [ensureProfile, loadProfile],
  );

  const retryProfile = useCallback(async (): Promise<void> => {
    const current = auth.currentUser;
    if (!current) return;
    activeUidRef.current = current.uid;
    signedInUidRef.current = null;
    setStatus('bootstrapping');
    pendingNameRef.current = null;
    inFlightProfileRef.current = null;
    await loadProfile(current);
  }, [loadProfile]);

  const refreshProfile = useCallback(async (): Promise<void> => {
    const current = auth.currentUser;
    if (!current) return;
    if (signedInUidRef.current !== current.uid) {
      await retryProfile();
      return;
    }
    try {
      const loaded = await ensureUserProfile(current.uid, {
        displayName: current.displayName,
        email: current.email ?? '',
      });
      if (activeUidRef.current === current.uid) setProfile(loaded);
    } catch (error) {
      throw toAppError(error);
    }
  }, [retryProfile]);

  const cancelGoogle = useCallback(() => {
    googleAbortRef.current?.abort();
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    cancelGoogle();
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      throw toAppError(error);
    }
    activeUidRef.current = null;
    signedInUidRef.current = null;
    profileRunRef.current += 1;
    pendingNameRef.current = null;
    inFlightProfileRef.current = null;
    setUser(null);
    setProfile(null);
    setProfileError(null);
    setStatus('signedOut');
  }, [cancelGoogle]);

  const sendReset = useCallback(async (email: string): Promise<void> => {
    try {
      await sendPasswordResetEmail(auth, normalizeEmail(email));
    } catch (error) {
      const mapped = toAppError(error);
      if (mapped.code === 'OFFLINE' || mapped.code === 'RATE_LIMITED') throw mapped;
      // Unknown accounts and other non-operational results stay neutral so reset never reveals account existence.
    }
  }, []);

  // Runs after sign-in without holding it up. On failure Settings shows the real state and offers Reconnect.
  const connectCalendar = useCallback(
    async (firebaseUser: User, serverAuthCode: string): Promise<void> => {
      try {
        const { calendarEmail } = await connectNative(serverAuthCode);
        // A new account's profile document must exist before it can be updated.
        await ensureProfile(firebaseUser);
        await setCalendarConnection(firebaseUser.uid, true, calendarEmail);
        if (activeUidRef.current !== firebaseUser.uid) return;
        setProfile((current) => current && { ...current, calendarConnected: true, calendarEmail });
      } catch {
        // Calendar is optional: the user stays signed in.
      }
    },
    [ensureProfile],
  );

  const signInGoogle = useCallback(async (): Promise<void> => {
    cancelGoogle();
    const controller = new AbortController();
    googleAbortRef.current = controller;
    try {
      const { idToken, serverAuthCode } = await getGoogleTokens(controller.signal, true);
      const signIn = signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
      signIn
        .then(async ({ user: late }) => {
          // Firebase cannot abort a sign-in, so one that lands after Cancel is undone.
          if (controller.signal.aborted && auth.currentUser?.uid === late.uid) await firebaseSignOut(auth);
        })
        .catch(() => {
          // The awaited call below reports sign-in failures.
        });
      const { user: signedIn } = await withDeadline(signIn, FIREBASE_TIMEOUT_MS, controller.signal);
      if (serverAuthCode) void connectCalendar(signedIn, serverAuthCode);
    } catch (error) {
      const mapped = toAppError(error);
      if (mapped.code === 'GOOGLE_CANCELLED') return;
      throw mapped;
    }
  }, [cancelGoogle, connectCalendar]);

  const reauthenticate = useCallback(
    async (password?: string): Promise<boolean> => {
      const current = auth.currentUser;
      if (!current) throw new AppError('UNAUTHORIZED', 'Session expired. Sign in again.');
      cancelGoogle();
      const controller = new AbortController();
      googleAbortRef.current = controller;
      try {
        if (password !== undefined) {
          await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email ?? '', password));
          return true;
        }
        const { idToken } = await getGoogleTokens(controller.signal, false);
        const credential = GoogleAuthProvider.credential(idToken);
        await withDeadline(reauthenticateWithCredential(current, credential), FIREBASE_TIMEOUT_MS, controller.signal);
        return true;
      } catch (error) {
        const mapped = toAppError(error);
        if (mapped.code === 'GOOGLE_CANCELLED') return false;
        throw mapped;
      }
    },
    [cancelGoogle],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      status,
      profileError,
      signInEmail,
      registerEmail,
      signInGoogle,
      sendReset,
      signOut,
      refreshProfile,
      retryProfile,
      reauthenticate,
      cancelGoogle,
    }),
    [
      user,
      profile,
      status,
      profileError,
      signInEmail,
      registerEmail,
      signInGoogle,
      sendReset,
      signOut,
      refreshProfile,
      retryProfile,
      reauthenticate,
      cancelGoogle,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
