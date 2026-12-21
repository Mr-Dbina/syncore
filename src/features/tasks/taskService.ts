import {
  addDoc,
  deleteDoc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';

import { AppError } from '@/lib/errors';
import { taskDoc, tasksCol } from '@/lib/paths';
import { toDate } from '@/lib/timestamps';
import type { Subtask, Task, TaskInput } from '@/types/domain';

import {
  addSubtask,
  changeSubtaskPriority,
  deleteSubtask,
  editSubtask,
  moveSubtask as moveSubtaskRule,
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
    updatedAt: serverTimestamp(),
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

export async function toggleAllSubtasks(uid: string, task: Task, now: Date = new Date()): Promise<Task> {
  const next = toggleAllRule(task, now);
  await updateDoc(taskDoc(uid, task.id), {
    subtasks: next.subtasks,
    status: next.status,
    completedAt: next.completedAt,
    updatedAt: serverTimestamp(),
  });
  return next;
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

export async function saveGeneratedSubtasks(
  uid: string,
  taskId: string,
  items: AiSubtaskInput[],
  makeId: () => string,
  now: Date = new Date(),
): Promise<Task> {
  const snapshot = await getDoc(taskDoc(uid, taskId));
  if (!snapshot.exists()) throw new AppError('NOT_FOUND', "We couldn't find that.");
  const existing = mapTask(snapshot.id, snapshot.data());
  if (existing.subtasks.length > 0) {
    throw new AppError('CONFLICT', 'This task already has a checklist.');
  }
  const subtasks = normalizeAiSubtasks(items, makeId);
  const next = withSubtasks({ ...existing, status: 'todo', completedAt: null }, sortSubtasks(subtasks), now);
  await updateDoc(taskDoc(uid, taskId), {
    subtasks: subtasks.map((item) => ({ ...item, isDone: false })),
    status: 'todo',
    completedAt: null,
    updatedAt: serverTimestamp(),
  });
  return { ...next, completedAt: null };
}

export async function deleteTask(uid: string, taskId: string): Promise<void> {
  await deleteDoc(taskDoc(uid, taskId));
}

export async function listTasks(uid: string): Promise<Task[]> {
  const snapshot = await getDocs(query(tasksCol(uid), orderBy('createdAt', 'desc'), limit(MAX_LIST)));
  return snapshot.docs.map((item) => mapTask(item.id, item.data()));
}
