import type { Subtask, Task } from '@/types/domain';

import {
  addSubtask,
  changeSubtaskPriority,
  defaultCalendarSync,
  deleteSubtask,
  editSubtask,
  moveSubtask,
  normalizeAiSubtasks,
  placeSubtask,
  PRIORITY_RANK,
  sortSubtasks,
  toggleAllSubtasks,
  toggleSubtask,
  validateSubtaskInput,
  validateTaskInput,
  withCompletion,
  withSubtasks,
} from '../taskRules';

function sub(id: string, priority: Subtask['priority'] = 'medium', isDone = false, estimateMinutes = 15): Subtask {
  return { id, title: `Step ${id}`, priority, estimateMinutes, isDone };
}

function baseTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Review exam',
    notes: '',
    dueDate: null,
    dueTime: null,
    priority: 'medium',
    projectId: null,
    subtasks: [],
    status: 'todo',
    completedAt: null,
    calendar: defaultCalendarSync(),
    createdAt: new Date('2026-12-20T08:00:00Z'),
    updatedAt: new Date('2026-12-20T08:00:00Z'),
    ...overrides,
  };
}

const now = new Date('2026-12-21T09:00:00Z');

describe('withCompletion', () => {
  it('marks a zero-subtask task done and sets completedAt', () => {
    const result = withCompletion(baseTask(), true, now);
    expect(result.status).toBe('done');
    expect(result.completedAt).toBe(now);
  });

  it('reopens a done task and clears completedAt', () => {
    const result = withCompletion(baseTask({ status: 'done', completedAt: now }), false, now);
    expect(result.status).toBe('todo');
    expect(result.completedAt).toBeNull();
  });

  it('keeps original completedAt when already done', () => {
    const earlier = new Date('2026-12-19T09:00:00Z');
    expect(withCompletion(baseTask({ status: 'done', completedAt: earlier }), true, now).completedAt).toBe(earlier);
  });
});

describe('withSubtasks', () => {
  it('derives todo, in_progress, and done from subtask completion', () => {
    const task = baseTask();
    expect(withSubtasks(task, [sub('a'), sub('b')], now).status).toBe('todo');
    expect(withSubtasks(task, [sub('a', 'medium', true), sub('b')], now).status).toBe('in_progress');
    const done = withSubtasks(task, [sub('a', 'medium', true), sub('b', 'medium', true)], now);
    expect(done.status).toBe('done');
    expect(done.completedAt).toBe(now);
  });

  it('clears completedAt when subtasks are no longer all done', () => {
    const task = baseTask({ status: 'done', completedAt: now });
    const result = withSubtasks(task, [sub('a', 'medium', true), sub('b')], now);
    expect(result.status).toBe('in_progress');
    expect(result.completedAt).toBeNull();
  });

  it('keeps completedAt if task was already done', () => {
    const earlier = new Date('2026-12-19T09:00:00Z');
    const task = baseTask({ status: 'done', completedAt: earlier });
    expect(withSubtasks(task, [sub('a', 'medium', true)], now).completedAt).toBe(earlier);
  });
});

describe('toggleAllSubtasks', () => {
  it('toggles all subtasks done, then reopens all', () => {
    const task = baseTask({ subtasks: [sub('a'), sub('b')] });
    const done = toggleAllSubtasks(task, now);
    expect(done.subtasks.every((item) => item.isDone)).toBe(true);
    expect(done.status).toBe('done');
    expect(done.completedAt).toBe(now);
    const reopened = toggleAllSubtasks(done, now);
    expect(reopened.subtasks.every((item) => !item.isDone)).toBe(true);
    expect(reopened.status).toBe('todo');
    expect(reopened.completedAt).toBeNull();
  });

  it('flips the checkbox for a task without subtasks', () => {
    expect(toggleAllSubtasks(baseTask(), now).status).toBe('done');
  });
});

describe('toggleSubtask', () => {
  it('toggles one subtask and recomputes status', () => {
    const task = baseTask({ subtasks: [sub('a'), sub('b')] });
    const partial = toggleSubtask(task, 'a', now);
    expect(partial.status).toBe('in_progress');
    expect(partial.completedAt).toBeNull();
    const done = toggleSubtask(partial, 'b', now);
    expect(done.status).toBe('done');
    expect(done.completedAt).toBe(now);
  });
});

describe('subtask ordering and mutations', () => {
  it('places a new subtask at the end of its priority group', () => {
    const existing = [sub('h1', 'high'), sub('m1', 'medium'), sub('l1', 'low')];
    const placed = placeSubtask(existing, sub('h2', 'high'));
    expect(placed.map((item) => item.id)).toEqual(['h1', 'h2', 'm1', 'l1']);
    const placedHigh = placeSubtask(existing, sub('h0', 'high'));
    expect(placedHigh.map((item) => item.id)).toEqual(['h1', 'h0', 'm1', 'l1']);
    const placedTop = placeSubtask(existing, sub('top', 'high'));
    expect(sortSubtasks(placedTop).map((item) => item.priority)).toEqual(['high', 'high', 'medium', 'low']);
    expect(placedTop.map((item) => item.id)).toEqual(['h1', 'top', 'm1', 'l1']);
  });

  it('adds subtasks through addSubtask and rejects the 31st', () => {
    let task = baseTask();
    for (let index = 0; index < 30; index += 1) {
      task = addSubtask(task, { title: `Step ${index}`, priority: 'low', estimateMinutes: 15 }, `id-${index}`, now);
    }
    expect(task.subtasks).toHaveLength(30);
    expect(() => addSubtask(task, { title: 'One too many', priority: 'low', estimateMinutes: 15 }, 'x', now)).toThrow(
      'task.detail.subtaskLimit',
    );
  });

  it('edits title and estimate in place and validates', () => {
    const task = baseTask({ subtasks: [sub('a')] });
    const edited = editSubtask(task, 'a', { title: 'Read chapter', estimateMinutes: 45 }, now);
    expect(edited.subtasks[0]).toMatchObject({ title: 'Read chapter', estimateMinutes: 45 });
    expect(() => editSubtask(task, 'a', { estimateMinutes: 4 }, now)).toThrow('subtask.estimateRange');
    expect(() => editSubtask(task, 'a', { estimateMinutes: 481 }, now)).toThrow('subtask.estimateRange');
  });

  it('moves a subtask to the end of its new priority group', () => {
    const task = baseTask({
      subtasks: [sub('h1', 'high'), sub('m1', 'medium'), sub('m2', 'medium'), sub('l1', 'low')],
    });
    const changed = changeSubtaskPriority(task, 'h1', 'medium', now);
    expect(changed.subtasks.map((item) => item.id)).toEqual(['m1', 'm2', 'h1', 'l1']);
    expect(
      changed.subtasks.every(
        (item, index, list) => index === 0 || PRIORITY_RANK[list[index - 1].priority] <= PRIORITY_RANK[item.priority],
      ),
    ).toBe(true);
  });

  it('reorders only inside the same priority group', () => {
    const task = baseTask({ subtasks: [sub('h1', 'high'), sub('h2', 'high'), sub('m1', 'medium')] });
    const movedDown = moveSubtask(task, 'h1', 'down', now);
    expect(movedDown.moved).toBe(true);
    expect(movedDown.task.subtasks.map((item) => item.id)).toEqual(['h2', 'h1', 'm1']);

    const blockedDown = moveSubtask(task, 'h2', 'down', now);
    expect(blockedDown.moved).toBe(false);
    expect(blockedDown.error).toBe('subtask.moveBlockedBottom');
    expect(blockedDown.task).toBe(task);

    const blockedUp = moveSubtask(task, 'h1', 'up', now);
    expect(blockedUp.moved).toBe(false);
    expect(blockedUp.error).toBe('subtask.moveBlockedTop');

    const movedUp = moveSubtask(task, 'm1', 'up', now);
    expect(movedUp.moved).toBe(false);
  });

  it('deletes a subtask and keeps checkbox intent when the last one goes', () => {
    const open = baseTask({ subtasks: [sub('a'), sub('b')] });
    expect(deleteSubtask(open, 'a', now).subtasks.map((item) => item.id)).toEqual(['b']);
    const lastOpen = deleteSubtask(baseTask({ subtasks: [sub('a')] }), 'a', now);
    expect(lastOpen.status).toBe('todo');
    expect(lastOpen.completedAt).toBeNull();
    const lastDone = deleteSubtask(
      baseTask({ subtasks: [sub('a', 'medium', true)], status: 'done', completedAt: now }),
      'a',
      now,
    );
    expect(lastDone.status).toBe('done');
    expect(lastDone.completedAt).toBe(now);
  });
});

describe('normalizeAiSubtasks', () => {
  const ids = ['id-1', 'id-2', 'id-3', 'id-4'];
  const makeId = () => ids.shift() ?? 'id-x';

  it('sorts High to Low, preserves order inside a group, and assigns ids', () => {
    const result = normalizeAiSubtasks(
      [
        { title: 'Low step', priority: 'low', estimateMinutes: 10 },
        { title: 'High one', priority: 'high', estimateMinutes: 25 },
        { title: 'Medium', priority: 'medium', estimateMinutes: 15 },
        { title: 'High two', priority: 'high', estimateMinutes: 5 },
      ],
      makeId,
    );
    expect(result.map((item) => item.title)).toEqual(['High one', 'High two', 'Medium', 'Low step']);
    expect(result.every((item) => item.isDone === false)).toBe(true);
    expect(result.every((item) => item.id.length > 0)).toBe(true);
  });

  it('rejects wrong counts, budgets, and empty titles', () => {
    expect(() =>
      normalizeAiSubtasks(
        [
          { title: 'A', priority: 'high', estimateMinutes: 10 },
          { title: 'B', priority: 'low', estimateMinutes: 10 },
        ],
        makeId,
      ),
    ).toThrow('ai.invalidCount');
    expect(() =>
      normalizeAiSubtasks(
        Array.from({ length: 8 }, (_, index) => ({ title: `Step ${index}`, priority: 'high', estimateMinutes: 10 })),
        makeId,
      ),
    ).toThrow('ai.invalidCount');
    expect(() =>
      normalizeAiSubtasks(
        [
          { title: 'A', priority: 'high', estimateMinutes: 10 },
          { title: 'B', priority: 'low', estimateMinutes: 10 },
          { title: 'C', priority: 'low', estimateMinutes: 241 },
        ],
        makeId,
      ),
    ).toThrow('ai.invalidEstimate');
    expect(() =>
      normalizeAiSubtasks(
        [
          { title: 'A', priority: 'high', estimateMinutes: 10 },
          { title: 'B', priority: 'urgent', estimateMinutes: 10 },
          { title: 'C', priority: 'low', estimateMinutes: 10 },
        ],
        makeId,
      ),
    ).toThrow('ai.invalidPriority');
    expect(() =>
      normalizeAiSubtasks(
        [
          { title: '  ', priority: 'high', estimateMinutes: 10 },
          { title: 'B', priority: 'high', estimateMinutes: 10 },
          { title: 'C', priority: 'low', estimateMinutes: 10 },
        ],
        makeId,
      ),
    ).toThrow('ai.invalidTitle');
  });
});

describe('validators', () => {
  it('validates task input fields', () => {
    expect(validateTaskInput({ title: '  ' })).toBe('task.titleRequired');
    expect(validateTaskInput({ title: 'x'.repeat(121) })).toBe('task.titleOverLimit');
    expect(validateTaskInput({ title: 'Ok', notes: 'x'.repeat(1001) })).toBe('task.notesOverLimit');
    expect(validateTaskInput({ title: 'Ok', dueTime: '09:00' })).toBe('task.field.timeNeedsDate');
    expect(validateTaskInput({ title: 'Ok', dueDate: '2026-02-30' })).toBe('task.dueDateInvalid');
    expect(validateTaskInput({ title: 'Ok', dueDate: '2026-12-21', dueTime: '24:00' })).toBe('task.dueTimeInvalid');
    expect(validateTaskInput({ title: 'Ok', priority: 'urgent' })).toBe('task.priorityInvalid');
    expect(validateTaskInput({ title: 'Ok', dueDate: '2026-12-21', dueTime: '09:00' })).toBeNull();
  });

  it('validates subtask input', () => {
    expect(validateSubtaskInput({ title: '', estimateMinutes: 15 })).toBe('subtask.titleRequired');
    expect(validateSubtaskInput({ title: 'Step', estimateMinutes: 4 })).toBe('subtask.estimateRange');
    expect(validateSubtaskInput({ title: 'Step', estimateMinutes: 481 })).toBe('subtask.estimateRange');
    expect(validateSubtaskInput({ title: 'Step', estimateMinutes: 15.5 })).toBe('subtask.estimateRange');
    expect(validateSubtaskInput({ title: 'Step', estimateMinutes: 15 })).toBeNull();
  });
});
