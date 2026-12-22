import { act, renderHook } from '@testing-library/react-native';
import * as FirebaseAuth from 'firebase/auth';
import { Linking, Platform, TurboModuleRegistry } from 'react-native';

import { copy } from '@/lib/copy';
import { AppError } from '@/lib/errors';

import { AuthProvider, useAuth } from '../AuthProvider';
import { CALENDAR_SCOPE } from '../nativeGoogle';

jest.mock('@/lib/config', () => ({ config: { workerUrl: 'http://worker.test', googleWebClientId: 'web-client' } }));
jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null } }));

const mockProfile = { displayName: 'Alice', email: 'alice@gmail.com', calendarConnected: false, calendarEmail: null };
const mockSetConnection = jest.fn(async (..._args: unknown[]) => {});
jest.mock('../profileService', () => ({
  ensureUserProfile: jest.fn(async () => mockProfile),
  setCalendarConnection: (...args: unknown[]) => mockSetConnection(...args),
}));

const mockConnect = jest.fn();
jest.mock('../../calendar/calendarService', () => ({ connectNative: (...args: unknown[]) => mockConnect(...args) }));

const mockGoogle = {
  hasPlayServices: jest.fn(async () => true),
  configure: jest.fn(),
  signOut: jest.fn(async () => null),
  signIn: jest.fn(),
};
jest.mock('@react-native-google-signin/google-signin', () => ({ GoogleSignin: mockGoogle }));

let mockEmit: (user: unknown) => void = () => {};
jest.mock('firebase/auth', () => ({
  GoogleAuthProvider: { credential: (token: string) => ({ token }) },
  onAuthStateChanged: (_auth: unknown, listener: (user: unknown) => void) => {
    mockEmit = listener;
    return () => {};
  },
  signInWithCredential: jest.fn(),
  reauthenticateWithCredential: jest.fn(async () => {}),
  signOut: jest.fn(async () => {}),
}));
const signInWithCredential = FirebaseAuth.signInWithCredential as jest.Mock;

const alice = { uid: 'alice', email: 'alice@gmail.com', displayName: 'Alice' };
const picked = (serverAuthCode: string | null = 'one-time-code') => ({
  type: 'success',
  data: { idToken: 'id-token', serverAuthCode },
});
const getModule = TurboModuleRegistry.get.bind(TurboModuleRegistry);
let openURL: jest.SpyInstance;
let nativePresent = true;

async function signIn() {
  const { result } = await renderHook(() => useAuth(), { wrapper: AuthProvider });
  let outcome = '';
  await act(async () => {
    outcome = await result.current.signInGoogle().then(
      () => 'resolved',
      (error: Error) => error.message,
    );
  });
  return { result, outcome };
}

beforeEach(() => {
  jest.clearAllMocks();
  nativePresent = true;
  jest.replaceProperty(Platform, 'OS', 'android');
  jest
    .spyOn(TurboModuleRegistry, 'get')
    .mockImplementation((name) =>
      name === 'RNGoogleSignin' ? (nativePresent ? ({} as never) : null) : getModule(name),
    );
  openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  mockGoogle.signIn.mockResolvedValue(picked());
  mockConnect.mockResolvedValue({ connected: true, calendarEmail: 'alice@gmail.com' });
  signInWithCredential.mockImplementation(async () => {
    mockEmit(alice);
    return { user: alice };
  });
});

afterEach(() => jest.restoreAllMocks());

it('signs in with the native picker and connects Calendar without opening a browser', async () => {
  const { result, outcome } = await signIn();
  expect(outcome).toBe('resolved');
  expect(mockGoogle.configure).toHaveBeenCalledWith({
    webClientId: 'web-client',
    scopes: [CALENDAR_SCOPE],
    offlineAccess: true,
  });
  expect(signInWithCredential).toHaveBeenCalledWith(expect.anything(), { token: 'id-token' });
  expect(openURL).not.toHaveBeenCalled();
  expect(mockConnect).toHaveBeenCalledWith('one-time-code');
  expect(mockSetConnection).toHaveBeenCalledWith('alice', true, 'alice@gmail.com');
  expect(result.current.status).toBe('signedIn');
  expect(result.current.profile?.calendarConnected).toBe(true);
});

it('finishes sign-in before Calendar answers and stays signed in when Calendar fails', async () => {
  let fail!: (error: Error) => void;
  mockConnect.mockReturnValue(new Promise((_resolve, reject) => (fail = reject)));
  const { result, outcome } = await signIn();
  expect(outcome).toBe('resolved');
  await act(async () => fail(new AppError('CALENDAR_RECONNECT_REQUIRED', 'x')));
  expect(result.current.status).toBe('signedIn');
  expect(result.current.profile?.calendarConnected).toBe(false);
  expect(mockSetConnection).not.toHaveBeenCalled();
});

it('treats a dismissed picker as a quiet cancel', async () => {
  mockGoogle.signIn.mockResolvedValue({ type: 'cancelled', data: null });
  expect((await signIn()).outcome).toBe('resolved');
  expect(signInWithCredential).not.toHaveBeenCalled();
});

it.each([
  ['10', copy.auth.signIn.googleNotSetUp],
  ['7', copy.errors.offlineForm],
  ['PLAY_SERVICES_NOT_AVAILABLE', copy.auth.signIn.googleUnavailable],
])('maps native error %s to a clear message', async (code, message) => {
  mockGoogle.signIn.mockRejectedValue(Object.assign(new Error('native'), { code }));
  expect((await signIn()).outcome).toBe(message);
});

it('uses the browser when the native module is missing (Expo Go)', async () => {
  nativePresent = false;
  const url = 'https://accounts.google.com/o/oauth2/v2/auth';
  const reply = (data: object) => ({ ok: true, json: async () => ({ success: true, data }) }) as Response;
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(reply({ url, state: 'a'.repeat(64) }))
    .mockResolvedValue(reply({ status: 'complete', idToken: 'bridge-token' }));
  expect((await signIn()).outcome).toBe('resolved');
  expect(openURL).toHaveBeenCalledWith(url);
  expect(signInWithCredential).toHaveBeenCalledWith(expect.anything(), { token: 'bridge-token' });
  expect(mockGoogle.signIn).not.toHaveBeenCalled();
  expect(mockConnect).not.toHaveBeenCalled();
});
