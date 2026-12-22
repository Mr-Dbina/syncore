import { addDays, addMonths, isValidDateString, isValidTimeString } from '@/lib/dates';
import type { CalendarSync, Subtask, Task, TaskInput, TaskPriority, TaskRepeat } from '@/types/domain';

export const MAX_SUBTASKS = 30;
export const AI_MIN_SUBTASKS = 3;
export const AI_MAX_SUBTASKS = 7;
export const AI_MIN_ESTIMATE = 5;
export const AI_MAX_ESTIMATE = 240;
export const MANUAL_MIN_ESTIMATE = 5;
export const MANUAL_MAX_ESTIMATE = 480;

export const PRIORITY_RANK: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };

export const REPEATS: TaskRepeat[] = ['weekly', 'monthly', 'quarterly', 'halfYearly', 'yearly'];
const REPEAT_MONTHS = { monthly: 1, quarterly: 3, halfYearly: 6, yearly: 12 } as const;

export function isTaskRepeat(value: unknown): value is TaskRepeat {
  return REPEATS.includes(value as TaskRepeat);
}

export function isTaskPriority(value: unknown): value is TaskPriority {
  return value === 'high' || value === 'medium' || value === 'low';
}

export function defaultCalendarSync(): CalendarSync {
  return { enabled: false, eventId: null, calendarId: null, syncStatus: 'none', lastSyncedAt: null };
}

export function sortSubtasks(subtasks: Subtask[]): Subtask[] {
  return [...subtasks].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
}

export function placeSubtask(subtasks: Subtask[], item: Subtask): Subtask[] {
  const rank = PRIORITY_RANK[item.priority];
  let insertAt = subtasks.length;
  for (let index = subtasks.length - 1; index >= 0; index -= 1) {
    if (PRIORITY_RANK[subtasks[index].priority] <= rank) {
      insertAt = index + 1;
      break;
    }
  }
  if (insertAt === subtasks.length && subtasks.length > 0 && PRIORITY_RANK[subtasks[0].priority] > rank) {
    insertAt = 0;
  }
  return [...subtasks.slice(0, insertAt), item, ...subtasks.slice(insertAt)];
}

export function validateTaskInput(
  input: {
    title: string;
    notes?: string | null;
    dueDate?: string | null;
    dueTime?: string | null;
    priority?: string;
  },
  requireTitle = true,
): string | null {
  const title = input.title.trim();
  if (requireTitle && title.length === 0) return 'task.titleRequired';
  if (title.length > 120) return 'task.titleOverLimit';
  if ((input.notes ?? '').length > 1000) return 'task.notesOverLimit';
  if (input.dueDate != null && !isValidDateString(input.dueDate)) return 'task.dueDateInvalid';
  if (input.dueTime != null) {
    if (input.dueDate == null) return 'task.field.timeNeedsDate';
    if (!isValidTimeString(input.dueTime)) return 'task.dueTimeInvalid';
  }
  if (input.priority !== undefined && !isTaskPriority(input.priority)) return 'task.priorityInvalid';
  return null;
}

export function validateSubtaskInput(input: { title: string; estimateMinutes: number }): string | null {
  const title = input.title.trim();
  if (title.length === 0) return 'subtask.titleRequired';
  if (title.length > 120) return 'subtask.titleOverLimit';
  if (
    !Number.isInteger(input.estimateMinutes) ||
    input.estimateMinutes < MANUAL_MIN_ESTIMATE ||
    input.estimateMinutes > MANUAL_MAX_ESTIMATE
  ) {
    return 'subtask.estimateRange';
  }
  return null;
}

export function deriveStatus(subtasks: Subtask[]): Task['status'] {
  if (subtasks.length === 0) return 'todo';
  const doneCount = subtasks.filter((item) => item.isDone).length;
  if (doneCount === 0) return 'todo';
  if (doneCount < subtasks.length) return 'in_progress';
  return 'done';
}

export function withSubtasks(task: Task, subtasks: Subtask[], now: Date = new Date()): Task {
  const status = deriveStatus(subtasks);
  let completedAt: Date | null = null;
  if (status === 'done') {
    completedAt = task.status === 'done' && task.completedAt ? task.completedAt : now;
  }
  return { ...task, subtasks, status, completedAt };
}

export function withCompletion(task: Task, done: boolean, now: Date = new Date()): Task {
  if (!done) return { ...task, status: 'todo', completedAt: null };
  return { ...task, status: 'done', completedAt: task.completedAt ?? now };
}

export function toggleAllSubtasks(task: Task, now: Date = new Date()): Task {
  if (task.subtasks.length === 0) return withCompletion(task, task.status !== 'done', now);
  const allDone = task.subtasks.every((item) => item.isDone);
  if (task.status === 'done' || allDone) {
    return {
      ...task,
      subtasks: task.subtasks.map((item) => ({ ...item, isDone: false })),
      status: 'todo',
      completedAt: null,
    };
  }
  return {
    ...task,
    subtasks: task.subtasks.map((item) => ({ ...item, isDone: true })),
    status: 'done',
    completedAt: now,
  };
}

export function toggleSubtask(task: Task, subtaskId: string, now: Date = new Date()): Task {
  const next = task.subtasks.map((item) => (item.id === subtaskId ? { ...item, isDone: !item.isDone } : item));
  return withSubtasks(task, next, now);
}

export function addSubtask(
  task: Task,
  input: { title: string; priority: TaskPriority; estimateMinutes: number },
  id: string,
  now: Date = new Date(),
): Task {
  if (task.subtasks.length >= MAX_SUBTASKS) throw new Error('task.detail.subtaskLimit');
  const error = validateSubtaskInput(input);
  if (error) throw new Error(error);
  if (!isTaskPriority(input.priority)) throw new Error('subtask.priorityInvalid');
  const item: Subtask = {
    id,
    title: input.title.trim(),
    priority: input.priority,
    estimateMinutes: input.estimateMinutes,
    isDone: false,
  };
  return withSubtasks(task, placeSubtask(task.subtasks, item), now);
}

export function editSubtask(
  task: Task,
  subtaskId: string,
  patch: { title?: string; estimateMinutes?: number },
  now: Date = new Date(),
): Task {
  const current = task.subtasks.find((item) => item.id === subtaskId);
  if (!current) throw new Error('subtask.notFound');
  const nextInput = {
    title: patch.title ?? current.title,
    estimateMinutes: patch.estimateMinutes ?? current.estimateMinutes,
  };
  const error = validateSubtaskInput(nextInput);
  if (error) throw new Error(error);
  const next = task.subtasks.map((item) =>
    item.id === subtaskId
      ? { ...item, title: nextInput.title.trim(), estimateMinutes: nextInput.estimateMinutes }
      : item,
  );
  return withSubtasks(task, next, now);
}

export function changeSubtaskPriority(
  task: Task,
  subtaskId: string,
  priority: TaskPriority,
  now: Date = new Date(),
): Task {
  const current = task.subtasks.find((item) => item.id === subtaskId);
  if (!current) throw new Error('subtask.notFound');
  if (!isTaskPriority(priority)) throw new Error('subtask.priorityInvalid');
  const rest = task.subtasks.filter((item) => item.id !== subtaskId);
  const moved = { ...current, priority };
  return withSubtasks(task, placeSubtask(rest, moved), now);
}

export function moveSubtask(
  task: Task,
  subtaskId: string,
  direction: 'up' | 'down',
  now: Date = new Date(),
): { task: Task; moved: boolean; error?: string } {
  const index = task.subtasks.findIndex((item) => item.id === subtaskId);
  if (index === -1) return { task, moved: false, error: 'subtask.notFound' };
  const target = direction === 'up' ? index - 1 : index + 1;
  const current = task.subtasks[index];
  if (target < 0 || target >= task.subtasks.length || task.subtasks[target].priority !== current.priority) {
    return {
      task,
      moved: false,
      error: direction === 'up' ? 'subtask.moveBlockedTop' : 'subtask.moveBlockedBottom',
    };
  }
  const next = [...task.subtasks];
  [next[index], next[target]] = [next[target], next[index]];
  return { task: { ...task, subtasks: next, updatedAt: now }, moved: true };
}

export function deleteSubtask(task: Task, subtaskId: string, now: Date = new Date()): Task {
  const next = task.subtasks.filter((item) => item.id !== subtaskId);
  if (next.length === task.subtasks.length) return task;
  if (next.length === 0) {
    const wasDone = task.status === 'done';
    return { ...task, subtasks: [], status: wasDone ? 'done' : 'todo', completedAt: wasDone ? task.completedAt : null };
  }
  return withSubtasks(task, next, now);
}

export interface AiSubtaskInput {
  title: string;
  priority: string;
  estimateMinutes: number;
}

export function normalizeAiSubtasks(items: AiSubtaskInput[], makeId: () => string): Subtask[] {
  if (!Array.isArray(items) || items.length < AI_MIN_SUBTASKS || items.length > AI_MAX_SUBTASKS) {
    throw new Error('ai.invalidCount');
  }
  const normalized: Subtask[] = items.map((item) => {
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    if (title.length === 0 || title.length > 120) throw new Error('ai.invalidTitle');
    if (!isTaskPriority(item.priority)) throw new Error('ai.invalidPriority');
    if (
      typeof item.estimateMinutes !== 'number' ||
      !Number.isInteger(item.estimateMinutes) ||
      item.estimateMinutes < AI_MIN_ESTIMATE ||
      item.estimateMinutes > AI_MAX_ESTIMATE
    ) {
      throw new Error('ai.invalidEstimate');
    }
    return {
      id: makeId(),
      title,
      priority: item.priority,
      estimateMinutes: item.estimateMinutes,
      isDone: false,
    };
  });
  return sortSubtasks(normalized);
}

export function taskToNewFields(input: TaskInput): {
  title: string;
  notes: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: TaskPriority;
  projectId: string | null;
  subtasks: Subtask[];
  status: Task['status'];
  completedAt: null;
  calendar: CalendarSync;
  repeat: TaskRepeat | null;
} {
  const error = validateTaskInput(input);
  if (error) throw new Error(error);
  return {
    title: input.title.trim(),
    notes: input.notes ?? '',
    dueDate: input.dueDate ?? null,
    dueTime: input.dueDate ? (input.dueTime ?? null) : null,
    priority: input.priority ?? 'medium',
    projectId: input.projectId ?? null,
    subtasks: [],
    status: 'todo',
    completedAt: null,
    calendar: defaultCalendarSync(),
    repeat: input.dueDate ? (input.repeat ?? null) : null,
  };
}

// The next date counts from the day the task was finished, so late care moves the following one.
export function nextOccurrence(task: Task, finishedOn: string): ReturnType<typeof taskToNewFields> | null {
  if (!task.repeat || !task.dueDate) return null;
  const dueDate = task.repeat === 'weekly' ? addDays(finishedOn, 7) : addMonths(finishedOn, REPEAT_MONTHS[task.repeat]);
  return {
    ...taskToNewFields({ ...task, dueDate }),
    subtasks: task.subtasks.map((item) => ({ ...item, isDone: false })),
  };
}
