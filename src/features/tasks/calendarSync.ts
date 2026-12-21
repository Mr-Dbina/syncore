import { buildTimedEventRange } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import type { Task } from '@/types/domain';

export interface CalendarSyncPayload {
  taskId: string;
  action: 'upsert' | 'delete';
  eventId: string | null;
  title?: string;
  notes?: string;
  dueDate?: string;
  dueTime?: string | null;
  startIso?: string;
  endIso?: string;
}

export function taskToCalendarPayload(task: Task, action: 'upsert' | 'delete' = 'upsert'): CalendarSyncPayload {
  if (action === 'delete') {
    return { taskId: task.id, action: 'delete', eventId: task.calendar.eventId };
  }
  if (!task.dueDate) throw new AppError('VALIDATION_ERROR', 'Add a due date first.');
  const payload: CalendarSyncPayload = {
    taskId: task.id,
    action: 'upsert',
    eventId: task.calendar.eventId,
    title: task.title,
    notes: task.notes,
    dueDate: task.dueDate,
    dueTime: task.dueTime,
  };
  if (task.dueTime) {
    const range = buildTimedEventRange(task.dueDate, task.dueTime);
    payload.startIso = range.start.toISOString();
    payload.endIso = range.end.toISOString();
  }
  return payload;
}
