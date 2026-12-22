import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/components/overlays';
import { copy, fmt } from '@/lib/copy';
import { ThemeProvider } from '@/theme';

import { CalendarSettingsCard } from '../CalendarSettingsCard';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot close over imports
    const { useEffect } = require('react');
    useEffect(callback, [callback]);
  },
}));

let mockProvider = 'google.com';
const mockRefresh = jest.fn(async () => {});
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: { uid: 'alice', providerData: [{ providerId: mockProvider }] },
    profile: { calendarConnected: false, calendarEmail: null },
    refreshProfile: mockRefresh,
  }),
}));
jest.mock('@/features/auth/profileService', () => ({ setCalendarConnection: jest.fn(async () => {}) }));
const mockGetConnection = jest.fn();
jest.mock('../calendarService', () => ({ getConnection: () => mockGetConnection() }));

function Providers({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ThemeProvider>
        <ToastProvider>{children}</ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const connected = { connected: true, calendarEmail: 'alice@gmail.com', needsReconnect: false };
const linkButton = () => screen.queryByRole('button', { name: copy.gcal.connectAction });

it('shows Google users a connected status and no link button', async () => {
  mockProvider = 'google.com';
  mockGetConnection.mockResolvedValue(connected);
  await render(<CalendarSettingsCard />, { wrapper: Providers });
  expect(await screen.findByText(copy.gcal.status.googleConnected)).toBeOnTheScreen();
  expect(linkButton()).toBeNull();
});

it('offers Google users a repair button only when the connection is broken', async () => {
  mockProvider = 'google.com';
  mockGetConnection.mockResolvedValue({ ...connected, connected: false, needsReconnect: true });
  await render(<CalendarSettingsCard />, { wrapper: Providers });
  expect(await screen.findByRole('button', { name: copy.gcal.reconnectAction })).toBeOnTheScreen();
  expect(linkButton()).toBeNull();
});

it('offers email users Link Google Calendar, then the linked account', async () => {
  mockProvider = 'password';
  mockGetConnection.mockResolvedValueOnce({ connected: false, calendarEmail: null, needsReconnect: false });
  const view = await render(<CalendarSettingsCard />, { wrapper: Providers });
  expect(linkButton()).toBeOnTheScreen();
  await view.unmount();
  mockGetConnection.mockResolvedValueOnce(connected);
  await render(<CalendarSettingsCard />, { wrapper: Providers });
  expect(await screen.findByText(fmt(copy.gcal.status.connected, { email: 'alice@gmail.com' }))).toBeOnTheScreen();
});
