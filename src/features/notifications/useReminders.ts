import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import type { AuthStatus } from '@/features/auth/AuthProvider';
import { listUpcoming } from '@/features/tasks/taskService';
import { onOfflineChange } from '@/lib/offlineStore';

import { clearReminders, restoreReminders } from './reminders';

// Keeps reminders in step with the signed-in account and opens the task when one is tapped.
export function useReminders(status: AuthStatus, uid: string | undefined) {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();
  const taskId = response?.notification.request.content.data?.taskId;

  useEffect(() => {
    if (status === 'signedOut') void clearReminders();
    if (status !== 'signedIn' || !uid) return;
    const restore = () => void restoreReminders(() => listUpcoming(uid));
    restore();
    return onOfflineChange(restore);
  }, [status, uid]);

  useEffect(() => {
    if (status !== 'signedIn' || typeof taskId !== 'string') return;
    // Cleared first so the same tap is not handled again after a remount.
    Notifications.clearLastNotificationResponse();
    router.push({ pathname: '/task/[id]', params: { id: taskId } });
  }, [status, taskId, router]);
}
