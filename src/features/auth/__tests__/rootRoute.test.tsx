import { act } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import AuthLayout from '@/app/(auth)/_layout';
import TabsLayout from '@/app/(tabs)/_layout';
import * as nativeIntent from '@/app/+native-intent';
import RootLayout from '@/app/_layout';
import Index from '@/app/index';

jest.mock('@/lib/offlineStore', () => ({ onOfflineChange: () => () => {} }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let mockStatus = 'signedOut';
let mockRefresh: () => void = () => {};
jest.mock('@/features/auth/AuthProvider', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot close over imports
  const React = require('react');
  const Context = React.createContext('');
  return {
    AuthProvider: ({ children }: { children: unknown }) => {
      const [, refresh] = React.useReducer((n: number) => n + 1, 0);
      mockRefresh = refresh;
      return React.createElement(Context.Provider, { value: mockStatus }, children);
    },
    useAuth: () => ({ status: React.useContext(Context), user: null, profileError: null }),
  };
});
jest.mock('@/features/projects/ProjectsProvider', () => ({
  ProjectsProvider: ({ children }: { children: unknown }) => children,
}));

jest.mock('@/features/tasks/taskService', () => ({ listUpcoming: jest.fn(async () => []) }));

jest.mock('@/components/TabBar', () => ({ TabBar: () => null }));

// The real layouts and index, with stub screens behind them.
const routes = {
  _layout: RootLayout,
  '+native-intent': nativeIntent,
  index: Index,
  '(auth)/_layout': AuthLayout,
  '(tabs)/_layout': TabsLayout,
  'delete-account': () => <Text>Delete screen</Text>,
  '(auth)/sign-in': () => <Text>Sign-in screen</Text>,
  '(tabs)/today': () => <Text>Today screen</Text>,
};

// Expo Router copies expo-linking on first use, so the spy must exist before the first render.
const listen = jest.spyOn(jest.requireMock('expo-linking'), 'addEventListener');

async function setStatus(status: string) {
  mockStatus = status;
  await act(async () => mockRefresh());
}

it.each(['/', 'syncore:///'])('cold launch at %s opens sign-in when signed out', async (initialUrl) => {
  mockStatus = 'signedOut';
  await renderRouter(routes, { initialUrl });
  expect(await screen.findByText('Sign-in screen')).toBeTruthy();
  expect(screen.queryByText(/unmatched/i)).toBeNull();
});

it('cold launch waits for auth, then opens Today when signed in', async () => {
  mockStatus = 'bootstrapping';
  await renderRouter(routes, { initialUrl: 'syncore:///' });
  expect(screen.queryByText('Sign-in screen')).toBeNull();
  await setStatus('signedIn');
  expect(await screen.findByText('Today screen')).toBeTruthy();
});

// AuthProvider goes through 'bootstrapping' on sign-in and straight to 'signedOut' on sign-out.
it.each([[['bootstrapping', 'signedIn']], [['signedIn']]])('follows sign-in (%j) and sign-out', async (steps) => {
  mockStatus = 'signedOut';
  await renderRouter(routes, { initialUrl: '/' });
  await screen.findByText('Sign-in screen');
  for (const step of steps) await setStatus(step);
  expect(await screen.findByText('Today screen')).toBeTruthy();
  await setStatus('signedOut');
  expect(await screen.findByText('Sign-in screen')).toBeTruthy();
});

it('signing out from a pushed screen leaves nothing to go back to', async () => {
  mockStatus = 'signedIn';
  await renderRouter(routes, { initialUrl: '/' });
  await screen.findByText('Today screen');
  await act(async () => router.push('/delete-account'));
  expect(await screen.findByText('Delete screen')).toBeTruthy();
  await setStatus('signedOut');
  expect(await screen.findByText('Sign-in screen')).toBeTruthy();
  expect(router.canGoBack()).toBe(false);
});

// The OAuth callback page opens syncore:// while the app is waiting in the background.
it.each([
  ['syncore://', 'Delete screen'],
  ['syncore:///', 'Delete screen'],
  ['syncore://today', 'Today screen'],
])('returning through %s while running shows %s', async (url, expected) => {
  listen.mockClear();
  mockStatus = 'signedIn';
  await renderRouter(routes, { initialUrl: '/' });
  await screen.findByText('Today screen');
  await act(async () => router.push('/delete-account'));
  await screen.findByText('Delete screen');
  await act(async () => {
    const [, listener] = listen.mock.lastCall as [string, (event: { url: string }) => void];
    listener({ url });
  });
  expect(await screen.findByText(expected)).toBeTruthy();
  expect(screen.queryByText(/unmatched/i)).toBeNull();
});
