import { deleteDoc, serverTimestamp, updateDoc } from 'firebase/firestore';

import { AppError, toAppError } from '@/lib/errors';
import { taskDoc } from '@/lib/paths';
import type { Task } from '@/types/domain';

import { taskToCalendarPayload } from '../tasks/calendarSync';
import { defaultCalendarSync } from '../tasks/taskRules';
import { updateTask } from '../tasks/taskService';

import { syncEvent } from './calendarService';

export interface SyncResult {
  task: Task;
  error: AppError | null;
}

// INV-6: only these fields change the Google event. Completion, priority, project, and subtasks never sync.
export function syncedFieldsChanged(before: Task, after: Task): boolean {
  return (
    before.title !== after.title ||
    before.notes !== after.notes ||
    before.dueDate !== after.dueDate ||
    (before.dueDate ? before.dueTime : null) !== (after.dueDate ? after.dueTime : null)
  );
}

// Upsert with pending -> synced | error. Field edits stay saved when Google fails (OP-4, OP-11).
async function upsert(uid: string, task: Task): Promise<SyncResult> {
  const ref = taskDoc(uid, task.id);
  const pending: Task = { ...task, calendar: { ...task.calendar, enabled: true, syncStatus: 'pending' } };
  await updateDoc(ref, { 'calendar.enabled': true, 'calendar.syncStatus': 'pending', updatedAt: serverTimestamp() });
  try {
    const { eventId, calendarId } = await syncEvent(taskToCalendarPayload(pending));
    await updateDoc(ref, {
      calendar: { enabled: true, eventId, calendarId, syncStatus: 'synced', lastSyncedAt: serverTimestamp() },
    });
    return {
      task: {
        ...task,
        calendar: { enabled: true, eventId, calendarId, syncStatus: 'synced', lastSyncedAt: new Date() },
      },
      error: null,
    };
  } catch (caught) {
    // Best effort: if this write also fails the doc stays 'pending' and Task Detail still offers Retry.
    await updateDoc(ref, { 'calendar.syncStatus': 'error' }).catch(() => {});
    return { task: { ...pending, calendar: { ...pending.calendar, syncStatus: 'error' } }, error: toAppError(caught) };
  }
}

// OP-10. INV-4: no due date, no sync and no write.
export async function enableSync(uid: string, task: Task): Promise<SyncResult> {
  if (!task.dueDate) return { task, error: new AppError('VALIDATION_ERROR', 'Add a due date first.') };
  return upsert(uid, { ...task, calendar: { ...defaultCalendarSync(), enabled: true, syncStatus: 'pending' } });
}

// OP-11
export function retrySync(uid: string, task: Task): Promise<SyncResult> {
  return upsert(uid, task);
}

// INV-5: the Google event goes first. No credentials means nothing can be reached, so the local change proceeds.
async function removeEvent(task: Task): Promise<void> {
  if (!task.calendar.enabled) return;
  try {
    await syncEvent(taskToCalendarPayload(task, 'delete'));
  } catch (caught) {
    const error = toAppError(caught);
    if (error.code !== 'CALENDAR_NOT_CONNECTED') throw error;
  }
}

// OP-12
export async function disableSync(uid: string, task: Task): Promise<Task> {
  await removeEvent(task);
  await updateDoc(taskDoc(uid, task.id), { calendar: defaultCalendarSync(), updatedAt: serverTimestamp() });
  return { ...task, calendar: defaultCalendarSync() };
}

// SCR-7 save: OP-13 removes the event before clearing the due date; OP-4 syncs after a synced-field edit.
export async function saveTaskEdits(uid: string, before: Task, after: Task): Promise<SyncResult> {
  const next: Task = { ...after, dueTime: after.dueDate ? after.dueTime : null };
  if (before.calendar.enabled && !next.dueDate) {
    await removeEvent(before);
    await updateTask(uid, next);
    await updateDoc(taskDoc(uid, next.id), { calendar: defaultCalendarSync() });
    return { task: { ...next, calendar: defaultCalendarSync() }, error: null };
  }
  await updateTask(uid, next);
  if (before.calendar.enabled && syncedFieldsChanged(before, next)) return upsert(uid, next);
  return { task: next, error: null };
}

// OP-14
export async function deleteTaskWithEvent(uid: string, task: Task): Promise<void> {
  await removeEvent(task);
  await deleteDoc(taskDoc(uid, task.id));
}
