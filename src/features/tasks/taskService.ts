import { doc } from 'firebase/firestore';

import { cancelReminder, syncReminder } from '@/features/notifications/reminders';
import { todayLocalDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { readOffline, writeOffline, type Change, type Reader } from '@/lib/offlineStore';
import { tasksCol } from '@/lib/paths';
import { toDate } from '@/lib/timestamps';
import type { Subtask, Task, TaskInput } from '@/types/domain';

import { mergeTaskLists, type StatusFilter } from './taskLists';
import {
  isTaskRepeat,
  nextOccurrence,
  normalizeAiSubtasks,
  sortSubtasks,
  taskToNewFields,
  toggleAllSubtasks as toggleAllRule,
  withSubtasks,
  type AiSubtaskInput,
} from './taskRules';

const MAX_LIST = 100;

export function mapTask(id: string, data: Record<string, unknown>): Task {
  return {
    id,
    title: typeof data.title === 'string' ? data.title : '',
    notes: typeof data.notes === 'string' ? data.notes : '',
    dueDate: typeof data.dueDate === 'string' ? data.dueDate : null,
    dueTime: typeof data.dueTime === 'string' ? data.dueTime : null,
    priority: data.priority === 'high' || data.priority === 'low' ? data.priority : 'medium',
    projectId: typeof data.projectId === 'string' ? data.projectId : null,
    subtasks: Array.isArray(data.subtasks) ? (data.subtasks as Subtask[]) : [],
    status: data.status === 'done' || data.status === 'in_progress' ? data.status : 'todo',
    completedAt: toDate(data.completedAt),
    repeat: isTaskRepeat(data.repeat) ? data.repeat : null,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function readTask(read: Reader, taskId: string): Task {
  const data = read.get('tasks', taskId);
  if (!data) throw new AppError('NOT_FOUND', "We couldn't find that.");
  return mapTask(taskId, data);
}

export async function createTask(uid: string, input: TaskInput): Promise<string> {
  const fields = taskToNewFields(input);
  const { id } = doc(tasksCol(uid));
  await writeOffline(uid, () => ({
    changes: [{ type: 'create', col: 'tasks', id, data: fields }],
    result: undefined,
  }));
  void syncReminder({ ...fields, id });
  return id;
}

export async function getTask(uid: string, taskId: string): Promise<Task | null> {
  const data = (await readOffline(uid)).get('tasks', taskId);
  return data ? mapTask(taskId, data) : null;
}

export async function updateTask(uid: string, task: Task): Promise<void> {
  const data = {
    title: task.title,
    notes: task.notes,
    dueDate: task.dueDate,
    dueTime: task.dueTime,
    priority: task.priority,
    projectId: task.projectId,
    repeat: task.dueDate ? (task.repeat ?? null) : null,
  };
  await writeOffline(uid, () => ({
    changes: [{ type: 'update', col: 'tasks', id: task.id, data }],
    result: undefined,
  }));
  void syncReminder(task);
}

export interface ChecklistResult {
  task: Task;
  // The next task, when finishing a repeating one created it.
  created: Task | null;
}

// Every screen's completion goes through here. Finishing a repeating task creates the next one and clears
// `repeat` on the finished one; it re-reads the saved task so a stale screen or a retry never creates two.
async function writeChecklist(uid: string, next: Task, now: Date): Promise<ChecklistResult> {
  const upcoming = next.status === 'done' ? nextOccurrence(next, todayLocalDate(now)) : null;
  const data = { subtasks: next.subtasks, status: next.status, completedAt: next.completedAt };
  const result = await writeOffline<ChecklistResult>(uid, (read) => {
    if (!upcoming) {
      return {
        changes: [{ type: 'update', col: 'tasks', id: next.id, data }],
        result: { task: next, created: null },
      };
    }
    const changes: Change[] = [{ type: 'update', col: 'tasks', id: next.id, data: { ...data, repeat: null } }];
    let created: Task | null = null;
    if (readTask(read, next.id).repeat) {
      const { id } = doc(tasksCol(uid));
      changes.push({ type: 'create', col: 'tasks', id, data: upcoming, repeatOf: next.id });
      created = { ...upcoming, id, createdAt: null, updatedAt: null };
    }
    return { changes, result: { task: { ...next, repeat: null }, created } };
  });
  void syncReminder(result.task);
  if (result.created) void syncReminder(result.created);
  return result;
}

export async function toggleAllSubtasks(uid: string, task: Task, now: Date = new Date()): Promise<ChecklistResult> {
  return writeChecklist(uid, toggleAllRule(task, now), now);
}

// OP-9: re-reads the task and aborts with CONFLICT if a checklist already exists.
export async function saveGeneratedSubtasks(
  uid: string,
  taskId: string,
  items: AiSubtaskInput[],
  makeId: () => string,
  now: Date = new Date(),
): Promise<Task> {
  const subtasks = normalizeAiSubtasks(items, makeId);
  const saved = await writeOffline(uid, (read) => {
    const existing = readTask(read, taskId);
    if (existing.subtasks.length > 0) throw new AppError('CONFLICT', 'This task already has a checklist.');
    const next = withSubtasks({ ...existing, status: 'todo', completedAt: null }, sortSubtasks(subtasks), now);
    const data = { subtasks: next.subtasks, status: next.status, completedAt: null };
    return {
      changes: [{ type: 'update', col: 'tasks', id: taskId, data }],
      result: { ...next, completedAt: null },
    };
  });
  void syncReminder(saved);
  return saved;
}

export async function deleteTask(uid: string, taskId: string): Promise<void> {
  await writeOffline(uid, () => ({ changes: [{ type: 'delete', col: 'tasks', id: taskId }], result: undefined }));
  void cancelReminder(taskId);
}

async function run(uid: string, matches: (task: Task) => boolean): Promise<Task[]> {
  const items = (await readOffline(uid)).list('tasks');
  return items.map((item) => mapTask(item.id, item.data)).filter(matches);
}

async function runByDate(uid: string, firstDay: string, lastDay?: string): Promise<Task[]> {
  const tasks = await run(
    uid,
    ({ dueDate }) => dueDate !== null && dueDate >= firstDay && (!lastDay || dueDate <= lastDay),
  );
  return tasks.sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '')).slice(0, MONTH_LIMIT);
}

export const MONTH_LIMIT = 300;

// Q-2: one visible month only.
export async function listMonth(uid: string, firstDay: string, lastDay: string): Promise<Task[]> {
  return runByDate(uid, firstDay, lastDay);
}

// Tasks that may still need a reminder.
// shortcut: first 300 tasks from today on, page through the rest when someone plans more than that.
export async function listUpcoming(uid: string): Promise<Task[]> {
  return runByDate(uid, todayLocalDate());
}

function merge(tasks: Task[]) {
  const dated = tasks.filter((task) => task.dueDate !== null);
  const undated = tasks.filter((task) => task.dueDate === null);
  return mergeTaskLists(dated, undated, MAX_LIST);
}

// Q-3 (and Q-7 with projectId)
export async function listTasks(
  uid: string,
  options: { status?: StatusFilter; projectId?: string } = {},
): Promise<{ tasks: Task[]; truncated: boolean }> {
  const { status = 'all', projectId } = options;
  return merge(
    await run(
      uid,
      (task) => (!projectId || task.projectId === projectId) && (status === 'all' || task.status === status),
    ),
  );
}

export interface HomeData {
  open: Task[];
  scheduled: Task[];
}

// Home: open tasks for the cards and search, plus every task due in the visible date strip.
// shortcut: search covers the first 100 open tasks, when someone passes that search the whole phone copy.
export async function listHome(uid: string, firstDay: string, lastDay: string): Promise<HomeData> {
  const [open, scheduled] = await Promise.all([
    run(uid, (task) => task.status !== 'done'),
    listMonth(uid, firstDay, lastDay),
  ]);
  return { open: merge(open).tasks, scheduled };
}

// Q-6: status per project task, used for project progress counts.
export async function listProjectStatuses(uid: string, projectId: string): Promise<Pick<Task, 'status'>[]> {
  return run(uid, (task) => task.projectId === projectId);
}

// Writes an already-computed checklist state in one update (used when one edit changes several subtask fields).
export async function saveChecklist(uid: string, next: Task, now: Date = new Date()): Promise<ChecklistResult> {
  return writeChecklist(uid, next, now);
}

export function newSubtaskId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
