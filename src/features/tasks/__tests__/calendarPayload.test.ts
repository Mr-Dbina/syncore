import type { Task } from '@/types/domain';

import { taskToCalendarPayload } from '../calendarSync';

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task_1',
    title: 'Review for exam',
    notes: 'Chapters 1 to 6',
    dueDate: '2026-12-28',
    dueTime: null,
    priority: 'medium',
    projectId: null,
    subtasks: [],
    status: 'todo',
    completedAt: null,
    calendar: { enabled: true, eventId: null, calendarId: null, syncStatus: 'pending', lastSyncedAt: null },
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

describe('taskToCalendarPayload', () => {
  it('builds an all-day upsert payload without start/end ISO', () => {
    const payload = taskToCalendarPayload(task());
    expect(payload).toEqual({
      taskId: 'task_1',
      action: 'upsert',
      eventId: null,
      title: 'Review for exam',
      notes: 'Chapters 1 to 6',
      dueDate: '2026-12-28',
      dueTime: null,
      startIso: undefined,
      endIso: undefined,
    });
  });

  it('builds a 30-minute timed payload with ISO start and end', () => {
    const payload = taskToCalendarPayload(
      task({
        dueTime: '09:00',
        calendar: { enabled: true, eventId: 'evt_1', calendarId: 'c', syncStatus: 'synced', lastSyncedAt: null },
      }),
    );
    expect(payload.eventId).toBe('evt_1');
    expect(payload.startIso).toBeDefined();
    expect(payload.endIso).toBeDefined();
    expect(new Date(payload.endIso!).getTime() - new Date(payload.startIso!).getTime()).toBe(30 * 60_000);
    const start = new Date(payload.startIso!);
    expect(start.getHours()).toBe(9);
    expect(start.getMinutes()).toBe(0);
  });

  it('requires a due date for upsert and builds a delete payload', () => {
    expect(() => taskToCalendarPayload(task({ dueDate: null }))).toThrow('Add a due date first.');
    expect(
      taskToCalendarPayload(
        task({
          calendar: { enabled: true, eventId: 'evt_1', calendarId: 'c', syncStatus: 'synced', lastSyncedAt: null },
        }),
        'delete',
      ),
    ).toEqual({ taskId: 'task_1', action: 'delete', eventId: 'evt_1' });
  });
});
