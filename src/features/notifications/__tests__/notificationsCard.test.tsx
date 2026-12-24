import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, renderHook, screen, userEvent, waitFor, fireEvent } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';

import { copy } from '@/lib/copy';
import { ThemeProvider } from '@/theme';

import { NotificationsCard } from '../NotificationsCard';
import { useReminders } from '../useReminders';

jest.mock('@/lib/offlineStore', () => ({ onOfflineChange: () => () => {} }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => ({ user: { uid: 'alice' } }) }));
const mockUpcoming = jest.fn(async (..._args: unknown[]) => []);
jest.mock('@/features/tasks/taskService', () => ({ listUpcoming: (...args: unknown[]) => mockUpcoming(...args) }));
const mockRouter = { push: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

const text = copy.settings.notifications;
const permission = jest.mocked(Notifications.getPermissionsAsync);
const toggle = () => screen.getByRole('switch', { name: text.toggle });

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  permission.mockResolvedValue({ status: 'granted', granted: true } as never);
});

describe('NotificationsCard', () => {
  it('sends a test notification and turns reminders off', async () => {
    const user = userEvent.setup();
    await render(<NotificationsCard />, { wrapper: ThemeProvider });
    await user.press(await screen.findByRole('button', { name: text.test }));
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({ content: { title: text.testTitle, body: text.testBody } }),
    );
    await fireEvent(toggle(), 'valueChange', false);
    expect(await screen.findByText(text.off)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: text.test })).toBeNull();
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
  });

  it('asks for permission when turned on', async () => {
    permission.mockResolvedValue({ status: 'undetermined', granted: false } as never);
    await render(<NotificationsCard />, { wrapper: ThemeProvider });
    await waitFor(() => expect(toggle()).toBeEnabled());
    expect(toggle()).not.toBeChecked();
    permission.mockResolvedValue({ status: 'granted', granted: true } as never);
    await fireEvent(toggle(), 'valueChange', true);
    expect(await screen.findByText(text.on)).toBeOnTheScreen();
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(mockUpcoming).toHaveBeenCalledWith('alice');
  });

  it('points to phone settings when Android blocks notifications', async () => {
    permission.mockResolvedValue({ status: 'denied', granted: false } as never);
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const user = userEvent.setup();
    await render(<NotificationsCard />, { wrapper: ThemeProvider });
    await user.press(await screen.findByRole('button', { name: text.openSettings }));
    expect(screen.getByText(text.blocked)).toBeOnTheScreen();
    expect(open).toHaveBeenCalled();
  });

  it('offers exact times when Android withholds them', async () => {
    jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    const user = userEvent.setup();
    await render(<NotificationsCard />, { wrapper: ThemeProvider });
    await user.press(await screen.findByRole('button', { name: text.allowExact }));
    expect(Notifications.requestExactAlarmPermissionsAsync).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('button', { name: text.allowExact })).toBeNull());
  });
});

describe('useReminders', () => {
  it('loads reminders after sign-in and clears them after sign-out', async () => {
    const { rerender } = await renderHook(
      ({ status }: { status: 'signedIn' | 'signedOut' }) => useReminders(status, 'alice'),
      { initialProps: { status: 'signedIn' } },
    );
    await waitFor(() => expect(mockUpcoming).toHaveBeenCalledWith('alice'));
    await rerender({ status: 'signedOut' });
    await waitFor(() => expect(Notifications.dismissAllNotificationsAsync).toHaveBeenCalledTimes(1));
  });

  it('opens the task from a tapped reminder only once signed in', async () => {
    const response = { notification: { request: { content: { data: { taskId: 't9' } } } } };
    jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue(response as never);
    const { rerender } = await renderHook(
      ({ status }: { status: 'signedIn' | 'bootstrapping' }) => useReminders(status, 'alice'),
      { initialProps: { status: 'bootstrapping' } },
    );
    expect(mockRouter.push).not.toHaveBeenCalled();
    await rerender({ status: 'signedIn' });
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/task/[id]', params: { id: 't9' } });
    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
    jest.mocked(Notifications.useLastNotificationResponse).mockReturnValue(null);
  });
});
