import { Platform, TurboModuleRegistry } from 'react-native';

import { config } from '@/lib/config';
import { copy } from '@/lib/copy';
import { AppError } from '@/lib/errors';

import { cancelled, getGoogleIdToken, POLL_LIMIT_MS, unavailable, withDeadline } from './googleBridge';

// Must match CALENDAR_ACCESS_SCOPE in the Worker.
export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created';

export interface GoogleTokens {
  idToken: string;
  // One-time code the Worker trades for Calendar access. Null when signing in through the browser.
  serverAuthCode: string | null;
}

// The package throws on import where its native module is missing (Expo Go), so look for the module first.
function loadNative() {
  if (Platform.OS !== 'android' || !config.googleWebClientId || !TurboModuleRegistry.get('RNGoogleSignin')) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- must not load in Expo Go
  return require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
}

function nativeError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const code = (error as { code?: unknown } | null)?.code;
  if (code === '7') return new AppError('OFFLINE', copy.errors.offlineForm, true);
  // DEVELOPER_ERROR: the build's SHA-1 is not registered on an Android OAuth client.
  if (code === '10') return new AppError('GOOGLE_UNAVAILABLE', copy.auth.signIn.googleNotSetUp, false);
  return unavailable();
}

// Android builds show Google's in-app account picker; everything else uses the browser bridge.
export async function getGoogleTokens(signal: AbortSignal, withCalendar: boolean): Promise<GoogleTokens> {
  const native = loadNative();
  if (!native) return { idToken: await getGoogleIdToken(signal), serverAuthCode: null };
  const { GoogleSignin } = native;
  const pick = async () => {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    GoogleSignin.configure({
      webClientId: config.googleWebClientId,
      ...(withCalendar ? { scopes: [CALENDAR_SCOPE], offlineAccess: true } : {}),
    });
    // Without this, Google silently reuses the last account instead of showing the picker.
    await GoogleSignin.signOut().catch(() => null);
    if (signal.aborted) throw cancelled();
    return GoogleSignin.signIn();
  };
  try {
    const result = await withDeadline(pick(), POLL_LIMIT_MS, signal);
    if (result.type === 'cancelled') throw cancelled();
    if (!result.data.idToken) throw unavailable();
    return { idToken: result.data.idToken, serverAuthCode: result.data.serverAuthCode };
  } catch (error) {
    throw nativeError(error);
  }
}
