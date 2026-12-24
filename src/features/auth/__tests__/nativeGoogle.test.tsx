import { act, renderHook } from '@testing-library/react-native';
import * as FirebaseAuth from 'firebase/auth';
import { Linking, Platform, TurboModuleRegistry } from 'react-native';

import { copy } from '@/lib/copy';

import { AuthProvider, useAuth } from '../AuthProvider';

jest.mock('@/lib/offlineStore', () => ({ closeOfflineStore: jest.fn() }));
jest.mock('@/lib/config', () => ({ config: { workerUrl: 'http://worker.test', googleWebClientId: 'web-client' } }));
jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null } }));

const mockProfile = { displayName: 'Alice', email: 'alice@gmail.com' };
jest.mock('../profileService', () => ({
  ensureUserProfile: jest.fn(async () => mockProfile),
}));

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
const picked = { type: 'success', data: { idToken: 'id-token' } };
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
  mockGoogle.signIn.mockResolvedValue(picked);
  signInWithCredential.mockImplementation(async () => {
    mockEmit(alice);
    return { user: alice };
  });
});

afterEach(() => jest.restoreAllMocks());

it('signs in with the native picker without extra scopes or a browser', async () => {
  const { result, outcome } = await signIn();
  expect(outcome).toBe('resolved');
  expect(mockGoogle.configure).toHaveBeenCalledWith({ webClientId: 'web-client' });
  expect(signInWithCredential).toHaveBeenCalledWith(expect.anything(), { token: 'id-token' });
  expect(openURL).not.toHaveBeenCalled();
  expect(result.current.status).toBe('signedIn');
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
});
