import { AppError } from '@/lib/errors';
import type { Task } from '@/types/domain';

import { defaultCalendarSync } from '../../tasks/taskRules';
import {
  deleteTaskWithEvent,
  disableSync,
  enableSync,
  retrySync,
  saveTaskEdits,
  syncedFieldsChanged,
} from '../calendarSyncService';

const mockLog: string[] = [];
const mockFirestore = { updateDoc: jest.fn(), deleteDoc: jest.fn() };
jest.mock('firebase/firestore', () => ({
  serverTimestamp: () => 'SERVER_TS',
  updateDoc: (...args: unknown[]) => {
    mockLog.push('updateDoc');
    return mockFirestore.updateDoc(...args);
  },
  deleteDoc: (...args: unknown[]) => {
    mockLog.push('deleteDoc');
    return mockFirestore.deleteDoc(...args);
  },
}));
jest.mock('@/lib/paths', () => ({ taskDoc: (uid: string, id: string) => `users/${uid}/tasks/${id}` }));

const mockUpdateTask = jest.fn();
jest.mock('../../tasks/taskService', () => ({
  updateTask: (...args: unknown[]) => {
    mockLog.push('updateTask');
    return mockUpdateTask(...args);
  },
}));

const mockSyncEvent = jest.fn();
jest.mock('../calendarService', () => ({
  syncEvent: (payload: { action: string }) => {
    mockLog.push(`sync:${payload.action}`);
    return mockSyncEvent(payload);
  },
}));

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Review exam',
    notes: 'Chapters',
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

const synced = (overrides: Partial<Task> = {}) =>
  task({
    calendar: { enabled: true, eventId: 'event12345', calendarId: 'cal', syncStatus: 'synced', lastSyncedAt: null },
    ...overrides,
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockLog.length = 0;
  mockFirestore.updateDoc.mockResolvedValue(undefined);
  mockFirestore.deleteDoc.mockResolvedValue(undefined);
  mockUpdateTask.mockResolvedValue(undefined);
  mockSyncEvent.mockResolvedValue({ eventId: 'event12345', calendarId: 'cal' });
});

describe('TEST-14 synced field diff (INV-6)', () => {
  it('only title, notes, due date, and due time count', () => {
    const base = synced();
    expect(syncedFieldsChanged(base, { ...base, title: 'New' })).toBe(true);
    expect(syncedFieldsChanged(base, { ...base, notes: 'x' })).toBe(true);
    expect(syncedFieldsChanged(base, { ...base, dueDate: '2027-01-01' })).toBe(true);
    expect(syncedFieldsChanged(base, { ...base, dueTime: '09:00' })).toBe(true);
    expect(syncedFieldsChanged(base, { ...base, priority: 'low', projectId: 'p1', status: 'done' })).toBe(false);
    expect(
      syncedFieldsChanged(base, {
        ...base,
        subtasks: [{ id: 's', title: 'x', priority: 'low', estimateMinutes: 5, isDone: true }],
      }),
    ).toBe(false);
  });
});

describe('TEST-14 sync state machine', () => {
  it('toggle on writes pending, upserts, then stores synced', async () => {
    const result = await enableSync('alice', task());
    expect(mockLog).toEqual(['updateDoc', 'sync:upsert', 'updateDoc']);
    expect(mockSyncEvent.mock.calls[0][0]).toMatchObject({
      taskId: 't1',
      action: 'upsert',
      eventId: null,
      dueDate: '2026-12-31',
    });
    expect(mockFirestore.updateDoc.mock.calls[0][1]).toMatchObject({ 'calendar.syncStatus': 'pending' });
    expect(mockFirestore.updateDoc.mock.calls[1][1].calendar).toMatchObject({
      enabled: true,
      eventId: 'event12345',
      syncStatus: 'synced',
    });
    expect(result.error).toBeNull();
    expect(result.task.calendar.syncStatus).toBe('synced');
  });

  it('upsert failure stores error, keeps the task, and returns the mapped error', async () => {
    mockSyncEvent.mockRejectedValueOnce(new AppError('CALENDAR_UPSTREAM_ERROR', 'x', true));
    const result = await enableSync('alice', task());
    expect(mockFirestore.updateDoc.mock.calls[1][1]).toEqual({ 'calendar.syncStatus': 'error' });
    expect(result.task.calendar).toMatchObject({ enabled: true, syncStatus: 'error' });
    expect(result.error?.code).toBe('CALENDAR_UPSTREAM_ERROR');
  });

  it('retry reuses the stored eventId', async () => {
    await retrySync('alice', synced({ calendar: { ...synced().calendar, syncStatus: 'error' } }));
    expect(mockSyncEvent.mock.calls[0][0].eventId).toBe('event12345');
  });

  it('refuses to sync a task without a due date', async () => {
    const result = await enableSync('alice', task({ dueDate: null }));
    expect(mockSyncEvent).not.toHaveBeenCalled();
    expect(mockFirestore.updateDoc).not.toHaveBeenCalled();
    expect(result.error?.code).toBe('VALIDATION_ERROR');
  });

  it('toggle off deletes the event before resetting the task', async () => {
    const next = await disableSync('alice', synced());
    expect(mockLog).toEqual(['sync:delete', 'updateDoc']);
    expect(mockFirestore.updateDoc.mock.calls[0][1].calendar).toEqual(defaultCalendarSync());
    expect(next.calendar).toEqual(defaultCalendarSync());
  });

  it('toggle off failure leaves the task untouched', async () => {
    mockSyncEvent.mockRejectedValueOnce(new AppError('CALENDAR_UPSTREAM_ERROR', 'x', true));
    await expect(disableSync('alice', synced())).rejects.toMatchObject({ code: 'CALENDAR_UPSTREAM_ERROR' });
    expect(mockFirestore.updateDoc).not.toHaveBeenCalled();
  });

  it('toggle off proceeds when Calendar was already disconnected', async () => {
    mockSyncEvent.mockRejectedValueOnce(new AppError('CALENDAR_NOT_CONNECTED', 'x', false));
    await disableSync('alice', synced());
    expect(mockFirestore.updateDoc).toHaveBeenCalledTimes(1);
  });
});

describe('TEST-14 edit and delete rules', () => {
  it('priority, project, or completion edits never call the Worker', async () => {
    const before = synced();
    await saveTaskEdits('alice', before, { ...before, priority: 'low', projectId: 'p2', status: 'done' });
    expect(mockSyncEvent).not.toHaveBeenCalled();
    expect(mockUpdateTask).toHaveBeenCalledTimes(1);
  });

  it('a title edit on a synced task saves fields first, then upserts', async () => {
    const before = synced();
    const result = await saveTaskEdits('alice', before, { ...before, title: 'Renamed' });
    expect(mockLog).toEqual(['updateTask', 'updateDoc', 'sync:upsert', 'updateDoc']);
    expect(mockSyncEvent.mock.calls[0][0].title).toBe('Renamed');
    expect(result.error).toBeNull();
  });

  it('a title edit on an unsynced task never calls the Worker', async () => {
    const before = task();
    await saveTaskEdits('alice', before, { ...before, title: 'Renamed' });
    expect(mockSyncEvent).not.toHaveBeenCalled();
  });

  it('sync failure after an edit keeps the edit and reports the error', async () => {
    mockSyncEvent.mockRejectedValueOnce(new AppError('CALENDAR_RECONNECT_REQUIRED', 'x', false));
    const before = synced();
    const result = await saveTaskEdits('alice', before, { ...before, title: 'Renamed' });
    expect(mockUpdateTask).toHaveBeenCalledTimes(1);
    expect(result.error?.code).toBe('CALENDAR_RECONNECT_REQUIRED');
    expect(result.task.calendar.syncStatus).toBe('error');
  });

  it('clearing the due date removes the event before saving', async () => {
    const before = synced({ dueTime: '09:00' });
    const result = await saveTaskEdits('alice', before, { ...before, dueDate: null });
    expect(mockLog).toEqual(['sync:delete', 'updateTask', 'updateDoc']);
    expect(mockUpdateTask.mock.calls[0][1]).toMatchObject({ dueDate: null, dueTime: null });
    expect(result.task.calendar).toEqual(defaultCalendarSync());
  });

  it('clearing the due date is blocked when the event cannot be removed', async () => {
    mockSyncEvent.mockRejectedValueOnce(new AppError('CALENDAR_UPSTREAM_ERROR', 'x', true));
    const before = synced();
    await expect(saveTaskEdits('alice', before, { ...before, dueDate: null })).rejects.toMatchObject({
      code: 'CALENDAR_UPSTREAM_ERROR',
    });
    expect(mockUpdateTask).not.toHaveBeenCalled();
  });

  it('deleting a synced task removes the event first', async () => {
    await deleteTaskWithEvent('alice', synced());
    expect(mockLog).toEqual(['sync:delete', 'deleteDoc']);
  });

  it('a failed event removal keeps the task', async () => {
    mockSyncEvent.mockRejectedValueOnce(new AppError('CALENDAR_UPSTREAM_ERROR', 'x', true));
    await expect(deleteTaskWithEvent('alice', synced())).rejects.toBeInstanceOf(AppError);
    expect(mockFirestore.deleteDoc).not.toHaveBeenCalled();
  });

  it('deleting an unsynced task never calls the Worker', async () => {
    await deleteTaskWithEvent('alice', task());
    expect(mockLog).toEqual(['deleteDoc']);
  });
});
