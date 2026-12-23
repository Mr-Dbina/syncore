import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

import { copy } from '@/lib/copy';
import { dueDateTime } from '@/lib/dates';
import type { Task } from '@/types/domain';

export type ReminderTask = Pick<Task, 'id' | 'title' | 'dueDate' | 'dueTime' | 'status'>;

export interface ReminderStatus {
  enabled: boolean;
  permission: 'granted' | 'denied' | 'undetermined';
  // False on Android 12+ until the user allows exact alarms; reminders can then arrive late.
  exact: boolean;
}

export const REMINDERS_KEY = 'syncore.reminders';
const CHANNEL = 'task-reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// One change at a time, in call order, so an older reschedule can never overwrite a newer edit.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}

export function reminderDate(task: ReminderTask, now: Date = new Date()): Date | null {
  if (task.status === 'done' || !task.dueDate || !task.dueTime) return null;
  const date = dueDateTime(task.dueDate, task.dueTime);
  return date > now ? date : null;
}

async function isEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(REMINDERS_KEY)) !== 'off';
}

// Android 13+ only shows its permission prompt once a channel exists. Does nothing on iOS.
async function prepareChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: copy.settings.notifications.channel,
    importance: AndroidImportance.HIGH,
  });
}

async function schedule(task: ReminderTask, date: Date): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    // The task id is the notification id, so a task never has two reminders.
    identifier: task.id,
    content: { title: task.title, body: copy.settings.notifications.due, data: { taskId: task.id } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
  });
}

// Call after a task is saved. Never rejects: a reminder problem must not look like a failed save.
export function syncReminder(task: ReminderTask): Promise<void> {
  return enqueue(async () => {
    await Notifications.cancelScheduledNotificationAsync(task.id);
    const date = reminderDate(task);
    if (!date || !(await isEnabled())) return;
    await prepareChannel();
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'undetermined') await Notifications.requestPermissionsAsync();
    await schedule(task, date);
  }).catch(() => {});
}

export function cancelReminder(taskId: string): Promise<void> {
  return enqueue(() => Notifications.cancelScheduledNotificationAsync(taskId)).catch(() => {});
}

// Sign-out: the next person on this phone must not see these tasks.
export function clearReminders(): Promise<void> {
  return enqueue(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
  }).catch(() => {});
}

// Rebuilds every reminder, which also picks up edits made on another device. If loading fails, the reminders already
// on the phone stay.
export function restoreReminders(load: () => Promise<ReminderTask[]>): Promise<void> {
  return enqueue(async () => {
    if (!(await isEnabled())) return;
    const tasks = await load();
    await prepareChannel();
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const task of tasks) {
      const date = reminderDate(task);
      if (date) await schedule(task, date);
    }
  }).catch(() => {});
}

export async function getReminderStatus(): Promise<ReminderStatus> {
  const [enabled, permission, exact] = await Promise.all([
    isEnabled(),
    Notifications.getPermissionsAsync(),
    Notifications.getExactAlarmPermissionsAsync(),
  ]);
  return { enabled, permission: permission.granted ? 'granted' : permission.status, exact: exact.granted };
}

export async function setRemindersEnabled(enabled: boolean, load: () => Promise<ReminderTask[]>): Promise<void> {
  await AsyncStorage.setItem(REMINDERS_KEY, enabled ? 'on' : 'off');
  if (!enabled) {
    await enqueue(() => Notifications.cancelAllScheduledNotificationsAsync());
    return;
  }
  await prepareChannel();
  await Notifications.requestPermissionsAsync();
  void restoreReminders(load);
}

export async function sendTestReminder(): Promise<void> {
  await prepareChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title: copy.settings.notifications.testTitle, body: copy.settings.notifications.testBody },
    trigger: { channelId: CHANNEL },
  });
}
