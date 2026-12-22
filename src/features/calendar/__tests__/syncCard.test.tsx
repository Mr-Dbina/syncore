import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/components/overlays';
import { copy, fmt } from '@/lib/copy';
import { AppError } from '@/lib/errors';
import { ThemeProvider } from '@/theme';
import type { Task } from '@/types/domain';

import { defaultCalendarSync } from '../../tasks/taskRules';
import { ConnectSheet } from '../ConnectSheet';
import { SyncCard } from '../SyncCard';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let mockConnected = false;
const mockRefresh = jest.fn(async () => {});
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: { uid: 'alice' },
    profile: { calendarConnected: mockConnected },
    refreshProfile: mockRefresh,
  }),
}));
const mockSetConnection = jest.fn(async () => {});
jest.mock('@/features/auth/profileService', () => ({
  setCalendarConnection: (...args: unknown[]) => mockSetConnection(...(args as [])),
}));
const mockSync = { enableSync: jest.fn(), disableSync: jest.fn(), retrySync: jest.fn() };
jest.mock('../calendarSyncService', () => ({
  enableSync: (...args: unknown[]) => mockSync.enableSync(...args),
  disableSync: (...args: unknown[]) => mockSync.disableSync(...args),
  retrySync: (...args: unknown[]) => mockSync.retrySync(...args),
}));
const mockApi = { startConnect: jest.fn(), connectStatus: jest.fn() };
jest.mock('../calendarService', () => ({
  startConnect: (...args: unknown[]) => mockApi.startConnect(...args),
  connectStatus: (...args: unknown[]) => mockApi.connectStatus(...args),
}));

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

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Review exam',
    notes: '',
    dueDate: '2026-12-31',
    dueTime: null,
    priority: 'high',
    projectId: null,
    subtasks: [],
    status: 'todo',
    completedAt: null,
    calendar: defaultCalendarSync(),
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

const toggle = () => screen.getByLabelText(copy.gcal.sync.toggleLabel);

beforeEach(() => {
  jest.clearAllMocks();
  mockConnected = false;
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
});

describe('TEST-14 Task Detail sync row (CMP-25)', () => {
  it('is disabled without a due date', async () => {
    await render(<SyncCard task={task({ dueDate: null })} onChange={jest.fn()} />, { wrapper: Providers });
    expect(toggle().props.disabled ?? toggle().props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByText(copy.gcal.sync.needsDate)).toBeTruthy();
  });

  it('prompts to connect first when Google Calendar is not connected', async () => {
    await render(<SyncCard task={task()} onChange={jest.fn()} />, { wrapper: Providers });
    expect(screen.getByText(copy.gcal.sync.needsConnection)).toBeTruthy();
    await fireEvent(toggle(), 'valueChange', true);
    expect(screen.getByText(copy.gcal.connect.cta)).toBeTruthy();
    expect(mockSync.enableSync).not.toHaveBeenCalled();
  });

  it('turns sync on when connected and shows the synced state', async () => {
    mockConnected = true;
    const synced = task({
      calendar: { enabled: true, eventId: 'event12345', calendarId: 'c', syncStatus: 'synced', lastSyncedAt: null },
    });
    mockSync.enableSync.mockResolvedValue({ task: synced, error: null });
    const onChange = jest.fn();
    await render(<SyncCard task={task()} onChange={onChange} />, { wrapper: Providers });
    await fireEvent(toggle(), 'valueChange', true);
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(synced));
  });

  it('shows Retry sync for an error and Reconnect for a revoked token', async () => {
    mockConnected = true;
    const failed = task({
      calendar: { enabled: true, eventId: null, calendarId: null, syncStatus: 'error', lastSyncedAt: null },
    });
    mockSync.retrySync.mockResolvedValue({ task: failed, error: new AppError('CALENDAR_RECONNECT_REQUIRED', 'x') });
    await render(<SyncCard task={failed} onChange={jest.fn()} />, { wrapper: Providers });
    expect(screen.getByText(copy.gcal.sync.error)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: copy.gcal.sync.retry }));
    expect(await screen.findByText(copy.gcal.sync.reconnect)).toBeTruthy();
    expect(screen.getByRole('button', { name: copy.gcal.reconnectAction })).toBeTruthy();
  });

  it('toggle off failure keeps the task and shows the remove error', async () => {
    mockConnected = true;
    mockSync.disableSync.mockRejectedValue(new AppError('CALENDAR_UPSTREAM_ERROR', 'x'));
    const onChange = jest.fn();
    const synced = task({
      calendar: { enabled: true, eventId: 'event12345', calendarId: 'c', syncStatus: 'synced', lastSyncedAt: null },
    });
    await render(<SyncCard task={synced} onChange={onChange} />, { wrapper: Providers });
    await fireEvent(toggle(), 'valueChange', false);
    expect(await screen.findByText(copy.gcal.sync.removeFailed)).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('TEST-14 Calendar Connect sheet (SCR-16)', () => {
  const STATE = 'a'.repeat(64);

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('opens the browser, polls every 2 s, and shows Connected', async () => {
    mockApi.startConnect.mockResolvedValue({ url: 'https://accounts.google.com/o/oauth2/v2/auth?x', state: STATE });
    mockApi.connectStatus
      .mockResolvedValueOnce({ status: 'pending', calendarEmail: null, errorCode: null })
      .mockResolvedValueOnce({ status: 'connected', calendarEmail: 'alice@gmail.com', errorCode: null });
    const onConnected = jest.fn();
    await render(<ConnectSheet visible onClose={jest.fn()} onConnected={onConnected} />, { wrapper: Providers });
    await fireEvent.press(screen.getByRole('button', { name: copy.gcal.connect.cta }));
    expect(Linking.openURL).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2/v2/auth?x');
    expect(screen.getByText(copy.gcal.connect.waitingBody)).toBeTruthy();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });
    expect(mockApi.connectStatus).toHaveBeenCalledTimes(1);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });
    expect(screen.getByText(fmt(copy.gcal.connect.connectedBody, { email: 'alice@gmail.com' }))).toBeTruthy();
    expect(mockSetConnection).toHaveBeenCalledWith('alice', true, 'alice@gmail.com');
    await fireEvent.press(screen.getByRole('button', { name: copy.action.done }));
    expect(onConnected).toHaveBeenCalledWith('alice@gmail.com');
  });

  it('shows the cancelled state when consent is denied', async () => {
    mockApi.startConnect.mockResolvedValue({ url: 'https://accounts.google.com/x', state: STATE });
    mockApi.connectStatus.mockResolvedValue({ status: 'error', calendarEmail: null, errorCode: 'ACCESS_DENIED' });
    await render(<ConnectSheet visible onClose={jest.fn()} onConnected={jest.fn()} />, { wrapper: Providers });
    await fireEvent.press(screen.getByRole('button', { name: copy.gcal.connect.cta }));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });
    expect(screen.getByText(copy.gcal.connect.deniedTitle)).toBeTruthy();
  });

  it('expires after 5 minutes of pending and stops polling on close', async () => {
    mockApi.startConnect.mockResolvedValue({ url: 'https://accounts.google.com/x', state: STATE });
    mockApi.connectStatus.mockResolvedValue({ status: 'pending', calendarEmail: null, errorCode: null });
    await render(<ConnectSheet visible onClose={jest.fn()} onConnected={jest.fn()} />, { wrapper: Providers });
    await fireEvent.press(screen.getByRole('button', { name: copy.gcal.connect.cta }));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5 * 60 * 1000 + 2000);
    });
    expect(screen.getByText(copy.gcal.connect.expiredTitle)).toBeTruthy();
    const calls = mockApi.connectStatus.mock.calls.length;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10_000);
    });
    expect(mockApi.connectStatus.mock.calls.length).toBe(calls);
  });
});
