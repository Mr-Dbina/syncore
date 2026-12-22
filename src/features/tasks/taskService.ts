import {
  addDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type QueryConstraint,
} from 'firebase/firestore';

import { todayLocalDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { db } from '@/lib/firebase';
import { taskDoc, tasksCol } from '@/lib/paths';
import { toDate } from '@/lib/timestamps';
import type { Subtask, Task, TaskInput } from '@/types/domain';

import { mergeTaskLists, type StatusFilter } from './taskLists';
import {
  addSubtask,
  changeSubtaskPriority,
  deleteSubtask,
  editSubtask,
  isTaskRepeat,
  moveSubtask as moveSubtaskRule,
  nextOccurrence,
  normalizeAiSubtasks,
  sortSubtasks,
  taskToNewFields,
  toggleAllSubtasks as toggleAllRule,
  toggleSubtask as toggleOneRule,
  withCompletion,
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
    calendar:
      data.calendar && typeof data.calendar === 'object'
        ? {
            enabled: (data.calendar as Task['calendar']).enabled === true,
            eventId: (data.calendar as Task['calendar']).eventId ?? null,
            calendarId: (data.calendar as Task['calendar']).calendarId ?? null,
            syncStatus: (data.calendar as Task['calendar']).syncStatus ?? 'none',
            lastSyncedAt: toDate((data.calendar as Task['calendar']).lastSyncedAt),
          }
        : { enabled: false, eventId: null, calendarId: null, syncStatus: 'none', lastSyncedAt: null },
    repeat: isTaskRepeat(data.repeat) ? data.repeat : null,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function createTask(uid: string, input: TaskInput): Promise<string> {
  const fields = taskToNewFields(input);
  const ref = await addDoc(tasksCol(uid), {
    ...fields,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getTask(uid: string, taskId: string): Promise<Task | null> {
  const snapshot = await getDoc(taskDoc(uid, taskId));
  return snapshot.exists() ? mapTask(snapshot.id, snapshot.data()) : null;
}

export async function updateTask(uid: string, task: Task): Promise<void> {
  await updateDoc(taskDoc(uid, task.id), {
    title: task.title,
    notes: task.notes,
    dueDate: task.dueDate,
    dueTime: task.dueTime,
    priority: task.priority,
    projectId: task.projectId,
    repeat: task.dueDate ? (task.repeat ?? null) : null,
    updatedAt: serverTimestamp(),
  });
}

export interface ChecklistResult {
  task: Task;
  // The next task, when finishing a repeating one created it.
  created: Task | null;
}

// Every screen's completion goes through here. Finishing a repeating task creates the next one and clears
// `repeat` on the finished one; the transaction re-reads it so a stale screen or a retry never creates two.
async function writeChecklist(uid: string, next: Task, now: Date): Promise<ChecklistResult> {
  const ref = taskDoc(uid, next.id);
  const fields = {
    subtasks: next.subtasks,
    status: next.status,
    completedAt: next.completedAt,
    updatedAt: serverTimestamp(),
  };
  const upcoming = next.status === 'done' ? nextOccurrence(next, todayLocalDate(now)) : null;
  if (!upcoming) {
    await updateDoc(ref, fields);
    return { task: next, created: null };
  }
  const nextRef = doc(tasksCol(uid));
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new AppError('NOT_FOUND', "We couldn't find that.");
    const stillRepeats = isTaskRepeat(snapshot.data().repeat);
    transaction.update(ref, { ...fields, repeat: null });
    if (stillRepeats) {
      transaction.set(nextRef, { ...upcoming, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    return {
      task: { ...next, repeat: null },
      created: stillRepeats ? { ...upcoming, id: nextRef.id, createdAt: null, updatedAt: null } : null,
    };
  });
}

export async function setTaskDone(uid: string, task: Task, done: boolean, now: Date = new Date()): Promise<Task> {
  const next = withCompletion(task, done, now);
  await updateDoc(taskDoc(uid, task.id), {
    status: next.status,
    completedAt: next.completedAt,
    updatedAt: serverTimestamp(),
  });
  return next;
}

export async function toggleAllSubtasks(uid: string, task: Task, now: Date = new Date()): Promise<ChecklistResult> {
  return writeChecklist(uid, toggleAllRule(task, now), now);
}

export async function toggleSubtask(uid: string, task: Task, subtaskId: string, now: Date = new Date()): Promise<Task> {
  const next = toggleOneRule(task, subtaskId, now);
  await updateDoc(taskDoc(uid, task.id), {
    subtasks: next.subtasks,
    status: next.status,
    completedAt: next.completedAt,
    updatedAt: serverTimestamp(),
  });
  return next;
}

export async function addTaskSubtask(
  uid: string,
  task: Task,
  input: { title: string; priority: Task['priority']; estimateMinutes: number },
  id: string,
  now: Date = new Date(),
): Promise<Task> {
  const next = addSubtask(task, input, id, now);
  await updateDoc(taskDoc(uid, task.id), {
    subtasks: next.subtasks,
    status: next.status,
    completedAt: next.completedAt,
    updatedAt: serverTimestamp(),
  });
  return next;
}

export async function editTaskSubtask(
  uid: string,
  task: Task,
  subtaskId: string,
  patch: { title?: string; estimateMinutes?: number },
  now: Date = new Date(),
): Promise<Task> {
  const next = editSubtask(task, subtaskId, patch, now);
  await updateDoc(taskDoc(uid, task.id), {
    subtasks: next.subtasks,
    status: next.status,
    completedAt: next.completedAt,
    updatedAt: serverTimestamp(),
  });
  return next;
}

export async function changeTaskSubtaskPriority(
  uid: string,
  task: Task,
  subtaskId: string,
  priority: Task['priority'],
  now: Date = new Date(),
): Promise<Task> {
  const next = changeSubtaskPriority(task, subtaskId, priority, now);
  await updateDoc(taskDoc(uid, task.id), {
    subtasks: next.subtasks,
    status: next.status,
    completedAt: next.completedAt,
    updatedAt: serverTimestamp(),
  });
  return next;
}

export async function moveTaskSubtask(
  uid: string,
  task: Task,
  subtaskId: string,
  direction: 'up' | 'down',
  now: Date = new Date(),
): Promise<{ task: Task; moved: boolean; error?: string }> {
  const result = moveSubtaskRule(task, subtaskId, direction, now);
  if (!result.moved) return result;
  await updateDoc(taskDoc(uid, task.id), { subtasks: result.task.subtasks, updatedAt: serverTimestamp() });
  return result;
}

export async function deleteTaskSubtask(
  uid: string,
  task: Task,
  subtaskId: string,
  now: Date = new Date(),
): Promise<Task> {
  const next = deleteSubtask(task, subtaskId, now);
  if (next === task) return task;
  await updateDoc(taskDoc(uid, task.id), {
    subtasks: next.subtasks,
    status: next.status,
    completedAt: next.completedAt,
    updatedAt: serverTimestamp(),
  });
  return next;
}

// OP-9: re-reads the task in a transaction and aborts with CONFLICT if a checklist already exists.
export async function saveGeneratedSubtasks(
  uid: string,
  taskId: string,
  items: AiSubtaskInput[],
  makeId: () => string,
  now: Date = new Date(),
): Promise<Task> {
  const subtasks = normalizeAiSubtasks(items, makeId);
  return runTransaction(db, async (transaction) => {
    const ref = taskDoc(uid, taskId);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new AppError('NOT_FOUND', "We couldn't find that.");
    const existing = mapTask(snapshot.id, snapshot.data());
    if (existing.subtasks.length > 0) throw new AppError('CONFLICT', 'This task already has a checklist.');
    const next = withSubtasks({ ...existing, status: 'todo', completedAt: null }, sortSubtasks(subtasks), now);
    transaction.update(ref, {
      subtasks: next.subtasks,
      status: next.status,
      completedAt: null,
      updatedAt: serverTimestamp(),
    });
    return { ...next, completedAt: null };
  });
}

export async function deleteTask(uid: string, taskId: string): Promise<void> {
  await deleteDoc(taskDoc(uid, taskId));
}

async function run(uid: string, ...constraints: QueryConstraint[]): Promise<Task[]> {
  const snapshot = await getDocs(query(tasksCol(uid), ...constraints));
  return snapshot.docs.map((item) => mapTask(item.id, item.data()));
}

export const MONTH_LIMIT = 300;

// Q-2: one visible month only.
export async function listMonth(uid: string, firstDay: string, lastDay: string): Promise<Task[]> {
  return run(
    uid,
    where('dueDate', '>=', firstDay),
    where('dueDate', '<=', lastDay),
    orderBy('dueDate', 'asc'),
    limit(MONTH_LIMIT),
  );
}

// Q-3 (and Q-7 with projectId): dated and undated queries in parallel; either failing fails the whole list.
export async function listTasks(
  uid: string,
  options: { status?: StatusFilter; projectId?: string } = {},
): Promise<{ tasks: Task[]; truncated: boolean }> {
  const scope: QueryConstraint[] = [];
  if (options.projectId) scope.push(where('projectId', '==', options.projectId));
  if (options.status && options.status !== 'all') scope.push(where('status', '==', options.status));
  const [dated, undated] = await Promise.all([
    run(uid, ...scope, where('dueDate', '!=', null), orderBy('dueDate', 'asc'), limit(MAX_LIST + 1)),
    run(uid, ...scope, where('dueDate', '==', null), limit(MAX_LIST)),
  ]);
  return mergeTaskLists(dated, undated, MAX_LIST);
}

export interface HomeData {
  open: Task[];
  scheduled: Task[];
}

// Home: open tasks for the cards and search, plus every task due in the visible date strip.
// shortcut: search covers the first 100 open tasks, when someone passes that add a server-side search.
export async function listHome(uid: string, firstDay: string, lastDay: string): Promise<HomeData> {
  const [todo, inProgress, scheduled] = await Promise.all([
    listTasks(uid, { status: 'todo' }),
    listTasks(uid, { status: 'in_progress' }),
    listMonth(uid, firstDay, lastDay),
  ]);
  const open = [...todo.tasks, ...inProgress.tasks];
  const dated = open.filter((task) => task.dueDate !== null);
  const undated = open.filter((task) => task.dueDate === null);
  return { open: mergeTaskLists(dated, undated, MAX_LIST).tasks, scheduled };
}

export const FINISHED_LIMIT = 100;

// Open care for a dog page. Equality-only filters need no composite index; sorted here, undated last.
export async function listOpenTasks(uid: string, projectId: string): Promise<{ tasks: Task[]; truncated: boolean }> {
  const lists = await Promise.all(
    (['todo', 'in_progress'] as const).map((status) =>
      run(uid, where('projectId', '==', projectId), where('status', '==', status), limit(MAX_LIST)),
    ),
  );
  const tasks = lists.flat().sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
  return { tasks, truncated: lists.some((list) => list.length === MAX_LIST) };
}

// Newest finished care for a dog page (IDX-3).
export async function listFinishedTasks(uid: string, projectId: string): Promise<Task[]> {
  return run(
    uid,
    where('projectId', '==', projectId),
    where('status', '==', 'done'),
    orderBy('completedAt', 'desc'),
    limit(FINISHED_LIMIT),
  );
}

// Q-6: status per project task, used for project progress counts.
export async function listProjectStatuses(uid: string, projectId: string): Promise<Pick<Task, 'status'>[]> {
  return run(uid, where('projectId', '==', projectId), limit(500));
}

// Writes an already-computed checklist state in one update (used when one edit changes several subtask fields).
export async function saveChecklist(uid: string, next: Task, now: Date = new Date()): Promise<ChecklistResult> {
  return writeChecklist(uid, next, now);
}

export function newSubtaskId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
