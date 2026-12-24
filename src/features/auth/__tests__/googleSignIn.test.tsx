import { act, renderHook } from '@testing-library/react-native';
import * as FirebaseAuth from 'firebase/auth';
import { Linking } from 'react-native';

import { copy } from '@/lib/copy';
import { auth } from '@/lib/firebase';

import { AuthProvider, useAuth } from '../AuthProvider';
import { REQUEST_TIMEOUT_MS } from '../googleBridge';

jest.mock('@/lib/offlineStore', () => ({ closeOfflineStore: jest.fn() }));
jest.mock('@/lib/config', () => ({ config: { workerUrl: 'http://worker.test' } }));
jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null } }));
jest.mock('../profileService', () => ({ ensureUserProfile: jest.fn() }));
jest.mock('firebase/auth', () => ({
  GoogleAuthProvider: { credential: (token: string) => ({ token }) },
  onAuthStateChanged: () => () => {},
  signInWithCredential: jest.fn(),
  signOut: jest.fn(async () => {}),
}));

const signInWithCredential = FirebaseAuth.signInWithCredential as jest.Mock;
const URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const reply = (data: object) => ({ ok: true, status: 200, json: async () => ({ success: true, data }) }) as Response;
const never = () => new Promise<never>(() => {});

let openURL: jest.SpyInstance;
let fetchMock: jest.SpyInstance;

async function start() {
  const { result } = await renderHook(() => useAuth(), { wrapper: AuthProvider });
  const outcome = result.current.signInGoogle().then(
    () => 'resolved',
    (error: Error) => error.message,
  );
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
  return { result, outcome };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  signInWithCredential.mockReset();
  (auth as { currentUser: unknown }).currentUser = null;
  openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  fetchMock = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(reply({ url: URL, state: 'a'.repeat(64) }))
    .mockResolvedValue(reply({ status: 'complete', idToken: 'id-token' }));
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('signs in with the token from the worker', async () => {
  signInWithCredential.mockResolvedValueOnce({ user: { uid: 'u1' } });
  const { outcome } = await start();
  await expect(outcome).resolves.toBe('resolved');
  expect(openURL).toHaveBeenCalledWith(URL);
  expect(signInWithCredential).toHaveBeenCalledWith(auth, { token: 'id-token' });
});

it('does not open the browser when cancelled during the start request', async () => {
  fetchMock.mockReset().mockImplementation(never);
  const { result, outcome } = await start();
  result.current.cancelGoogle();
  await expect(outcome).resolves.toBe('resolved');
  expect(openURL).not.toHaveBeenCalled();
});

it('stops waiting when Firebase does not answer', async () => {
  signInWithCredential.mockImplementation(never);
  const { outcome } = await start();
  await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS * 3);
  await expect(outcome).resolves.toBe(copy.auth.signIn.googleTimeout);
});

it('undoes a Firebase sign-in that finishes after cancel', async () => {
  let finish!: (value: unknown) => void;
  signInWithCredential.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  const { result, outcome } = await start();
  result.current.cancelGoogle();
  await expect(outcome).resolves.toBe('resolved');
  const user = { uid: 'u1' };
  (auth as { currentUser: unknown }).currentUser = user;
  finish({ user });
  await jest.advanceTimersByTimeAsync(0);
  expect(FirebaseAuth.signOut).toHaveBeenCalledTimes(1);
});
