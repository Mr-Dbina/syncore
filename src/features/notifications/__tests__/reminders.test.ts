import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

import {
  cancelReminder,
  clearReminders,
  reminderDate,
  REMINDERS_KEY,
  restoreReminders,
  setRemindersEnabled,
  syncReminder,
  type ReminderTask,
} from '../reminders';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const schedule = jest.mocked(Notifications.scheduleNotificationAsync);
const cancel = jest.mocked(Notifications.cancelScheduledNotificationAsync);
const cancelAll = jest.mocked(Notifications.cancelAllScheduledNotificationsAsync);
const permission = jest.mocked(Notifications.getPermissionsAsync);
const request = jest.mocked(Notifications.requestPermissionsAsync);

const task = (patch: Partial<ReminderTask> = {}): ReminderTask => ({
  id: 't1',
  title: 'Dentist',
  dueDate: '2099-01-02',
  dueTime: '09:30',
  status: 'todo',
  ...patch,
});

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

it('only reminds for open tasks with a due time still ahead', () => {
  const now = new Date(2026, 11, 23, 9, 30);
  const at = (patch: Partial<ReminderTask>) => reminderDate(task({ dueDate: '2026-12-23', ...patch }), now);
  expect(at({ dueTime: '09:31' })).toEqual(new Date(2026, 11, 23, 9, 31));
  expect(at({ dueTime: '09:30' })).toBeNull();
  expect(at({ dueTime: null })).toBeNull();
  expect(at({ dueDate: null })).toBeNull();
  expect(at({ dueTime: '10:00', status: 'done' })).toBeNull();
});

it('replaces the reminder when a task is saved', async () => {
  await syncReminder(task());
  expect(cancel).toHaveBeenCalledWith('t1');
  expect(schedule).toHaveBeenCalledTimes(1);
  expect(schedule.mock.calls[0][0]).toMatchObject({
    identifier: 't1',
    content: { title: 'Dentist', data: { taskId: 't1' } },
    trigger: { type: 'date', date: new Date(2099, 0, 2, 9, 30), channelId: 'task-reminders' },
  });
  expect(cancel.mock.invocationCallOrder[0]).toBeLessThan(schedule.mock.invocationCallOrder[0]);
});

it('cancels without rescheduling when a task is done, loses its time, or is deleted', async () => {
  await syncReminder(task({ status: 'done' }));
  await syncReminder(task({ dueTime: null }));
  await cancelReminder('t1');
  expect(cancel).toHaveBeenCalledTimes(3);
  expect(schedule).not.toHaveBeenCalled();
});

it('asks for permission once, on the first task that needs it', async () => {
  permission.mockResolvedValueOnce({ status: 'undetermined', granted: false } as never);
  await syncReminder(task({ dueTime: null }));
  expect(request).not.toHaveBeenCalled();
  await syncReminder(task());
  expect(request).toHaveBeenCalledTimes(1);
  permission.mockResolvedValueOnce({ status: 'denied', granted: false } as never);
  await syncReminder(task());
  expect(request).toHaveBeenCalledTimes(1);
});

it('never fails a save when notifications fail', async () => {
  schedule.mockRejectedValueOnce(new Error('native'));
  await expect(syncReminder(task())).resolves.toBeUndefined();
  await syncReminder(task());
  expect(schedule).toHaveBeenCalledTimes(2);
});

it('rebuilds every reminder, and keeps the old ones when tasks cannot load', async () => {
  await restoreReminders(async () => [task(), task({ id: 't2', status: 'done' }), task({ id: 't3' })]);
  expect(cancelAll).toHaveBeenCalledTimes(1);
  expect(schedule.mock.calls.map(([input]) => input.identifier)).toEqual(['t1', 't3']);
  await restoreReminders(() => Promise.reject(new Error('offline')));
  expect(cancelAll).toHaveBeenCalledTimes(1);
});

it('applies changes in order, so an edit during a rebuild wins', async () => {
  let load!: (tasks: ReminderTask[]) => void;
  const rebuild = restoreReminders(() => new Promise((resolve) => (load = resolve)));
  const edit = syncReminder(task({ dueTime: '18:00' }));
  await new Promise((resolve) => setImmediate(() => resolve(null)));
  load([task()]);
  await Promise.all([rebuild, edit]);
  const last = schedule.mock.lastCall?.[0].trigger as { date: Date };
  expect(last.date.getHours()).toBe(18);
});

it('stays silent while turned off and rebuilds when turned on', async () => {
  await setRemindersEnabled(false, async () => []);
  expect(await AsyncStorage.getItem(REMINDERS_KEY)).toBe('off');
  expect(cancelAll).toHaveBeenCalledTimes(1);
  await syncReminder(task());
  await restoreReminders(async () => [task()]);
  expect(schedule).not.toHaveBeenCalled();
  await setRemindersEnabled(true, async () => [task()]);
  await clearReminders();
  expect(schedule).toHaveBeenCalledTimes(1);
});
