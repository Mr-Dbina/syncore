import { addMonths } from '@/lib/dates';
import type { Task } from '@/types/domain';

import { defaultCalendarSync, nextOccurrence } from '../taskRules';
import { saveChecklist, toggleAllSubtasks } from '../taskService';

const mockUpdateDoc = jest.fn();
const mockTransaction = { get: jest.fn(), update: jest.fn(), set: jest.fn() };
jest.mock('firebase/firestore', () => ({
  doc: () => ({ id: 'next' }),
  serverTimestamp: () => 'SERVER_TS',
  updateDoc: (...args: unknown[]) => mockUpdateDoc(...args),
  runTransaction: (_db: unknown, work: (transaction: unknown) => Promise<unknown>) => work(mockTransaction),
}));
jest.mock('@/lib/firebase', () => ({ db: {} }));
jest.mock('@/lib/paths', () => ({ taskDoc: (_uid: string, id: string) => id, tasksCol: () => 'tasks' }));

const NOW = new Date(2026, 10, 30, 9);

function task(patch: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Deworm',
    notes: 'With food',
    dueDate: '2026-11-20',
    dueTime: '08:00',
    priority: 'high',
    projectId: 'p1',
    subtasks: [{ id: 's1', title: 'Buy tablet', priority: 'high', estimateMinutes: 5, isDone: false }],
    status: 'todo',
    completedAt: null,
    calendar: { ...defaultCalendarSync(), enabled: true, eventId: 'e1' },
    repeat: 'quarterly',
    createdAt: null,
    updatedAt: null,
    ...patch,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockTransaction.get.mockResolvedValue({ exists: () => true, data: () => ({ repeat: 'quarterly' }) });
});

it('clamps month ends, including leap years', () => {
  expect(addMonths('2026-11-30', 3)).toBe('2027-02-28');
  expect(addMonths('2027-11-30', 3)).toBe('2028-02-29');
  expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
  expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
});

it('builds the next task from the finish date with a fresh checklist and no calendar event', () => {
  const next = nextOccurrence(task(), '2026-12-22');
  expect(next).toMatchObject({
    title: 'Deworm',
    dueDate: '2027-03-22',
    dueTime: '08:00',
    repeat: 'quarterly',
    status: 'todo',
  });
  expect(next?.subtasks[0].isDone).toBe(false);
  expect(next?.calendar).toEqual(defaultCalendarSync());
  expect(nextOccurrence(task({ repeat: 'weekly' }), '2026-12-28')?.dueDate).toBe('2027-01-04');
  expect(nextOccurrence(task({ repeat: null }), '2026-12-22')).toBeNull();
});

it.each([
  ['list tick', () => toggleAllSubtasks('alice', task(), NOW)],
  [
    'task detail',
    () =>
      saveChecklist(
        'alice',
        task({ status: 'done', completedAt: NOW, subtasks: [{ ...task().subtasks[0], isDone: true }] }),
        NOW,
      ),
  ],
])('%s finishes the task and creates the next one in one transaction', async (_name, finish) => {
  const result = await finish();
  expect(mockTransaction.update).toHaveBeenCalledWith('t1', expect.objectContaining({ status: 'done', repeat: null }));
  expect(mockTransaction.set).toHaveBeenCalledTimes(1);
  expect(mockTransaction.set.mock.calls[0][1]).toMatchObject({ dueDate: '2027-02-28', status: 'todo' });
  expect(result.task.repeat).toBeNull();
  expect(result.created).toMatchObject({ id: 'next', dueDate: '2027-02-28' });
  expect(mockUpdateDoc).not.toHaveBeenCalled();
});

it('never creates a second task from a stale screen or a retry', async () => {
  mockTransaction.get.mockResolvedValue({ exists: () => true, data: () => ({ repeat: null }) });
  const result = await toggleAllSubtasks('alice', task(), NOW);
  expect(mockTransaction.set).not.toHaveBeenCalled();
  expect(result).toMatchObject({ task: { status: 'done' }, created: null });
});

it('writes once and creates nothing when reopening or when the task does not repeat', async () => {
  await toggleAllSubtasks('alice', task({ status: 'done', repeat: null }), NOW);
  await toggleAllSubtasks('alice', task({ repeat: null }), NOW);
  expect(mockUpdateDoc).toHaveBeenCalledTimes(2);
  expect(mockTransaction.set).not.toHaveBeenCalled();
});
