import { serverTimestamp, writeBatch } from 'firebase/firestore';

import { defaultCalendarSync, deriveStatus, sortSubtasks } from '@/features/tasks/taskRules';
import { addDays, todayLocalDate } from '@/lib/dates';
import { db } from '@/lib/firebase';
import { projectDoc, taskDoc } from '@/lib/paths';
import type { Subtask, TaskPriority } from '@/types/domain';

// G-12: fixed IDs so Clear removes exactly what Load wrote and nothing the user created.
export const SAMPLE_PREFIX = 'sample-';

interface SampleTask {
  id: string;
  title: string;
  notes?: string;
  dueOffset: number | null;
  dueTime?: string;
  priority: TaskPriority;
  projectId?: string;
  done?: boolean;
  subtasks?: [string, TaskPriority, number, boolean][];
}

export const SAMPLE_PROJECTS = [
  { id: 'sample-project-school', name: 'School' },
  { id: 'sample-project-home', name: 'Home' },
  { id: 'sample-project-side', name: 'Side project' },
];

export const SAMPLE_TASKS: SampleTask[] = [
  {
    id: 'sample-task-1',
    title: 'Review for biology midterm',
    notes: 'Chapters 4 to 7. Focus on cell respiration.',
    dueOffset: 0,
    dueTime: '18:00',
    priority: 'high',
    projectId: 'sample-project-school',
    subtasks: [
      ['Summarize chapter 4', 'high', 30, true],
      ['Practice respiration diagrams', 'high', 25, false],
      ['Flashcards for key terms', 'medium', 20, false],
      ['Skim chapter 7 summary', 'low', 10, false],
    ],
  },
  {
    id: 'sample-task-2',
    title: 'Pay electricity bill',
    dueOffset: -2,
    priority: 'high',
    projectId: 'sample-project-home',
  },
  {
    id: 'sample-task-3',
    title: 'Email group about lab report',
    dueOffset: -1,
    dueTime: '09:30',
    priority: 'medium',
    projectId: 'sample-project-school',
  },
  {
    id: 'sample-task-4',
    title: 'Buy groceries',
    dueOffset: 0,
    priority: 'medium',
    projectId: 'sample-project-home',
    done: true,
  },
  {
    id: 'sample-task-5',
    title: 'Water the plants',
    dueOffset: 0,
    dueTime: '07:30',
    priority: 'low',
    projectId: 'sample-project-home',
  },
  {
    id: 'sample-task-6',
    title: 'Draft portfolio landing page',
    notes: 'Keep it to one page with three projects.',
    dueOffset: 1,
    priority: 'medium',
    projectId: 'sample-project-side',
    subtasks: [
      ['Pick three projects to show', 'high', 15, false],
      ['Write short intro', 'medium', 20, false],
      ['Choose colors', 'low', 10, false],
    ],
  },
  { id: 'sample-task-7', title: 'Return library books', dueOffset: 3, priority: 'low' },
  {
    id: 'sample-task-8',
    title: 'Prepare presentation slides',
    dueOffset: 5,
    dueTime: '14:00',
    priority: 'high',
    projectId: 'sample-project-school',
  },
  { id: 'sample-task-9', title: 'Call grandma', dueOffset: null, priority: 'medium' },
  {
    id: 'sample-task-10',
    title: 'Organize desk drawer',
    dueOffset: null,
    priority: 'low',
    projectId: 'sample-project-home',
    done: true,
  },
  { id: 'sample-task-11', title: 'Renew bus pass', dueOffset: 12, priority: 'medium' },
];

export async function loadSampleData(uid: string, today: string = todayLocalDate()): Promise<void> {
  const batch = writeBatch(db);
  for (const project of SAMPLE_PROJECTS) {
    batch.set(projectDoc(uid, project.id), {
      name: project.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  const now = new Date();
  for (const item of SAMPLE_TASKS) {
    const subtasks: Subtask[] = sortSubtasks(
      (item.subtasks ?? []).map(([title, priority, estimateMinutes, isDone], index) => ({
        id: `${item.id}-s${index + 1}`,
        title,
        priority,
        estimateMinutes,
        isDone: item.done ? true : isDone,
      })),
    );
    const status = item.done ? 'done' : subtasks.length > 0 ? deriveStatus(subtasks) : 'todo';
    const dueDate = item.dueOffset === null ? null : addDays(today, item.dueOffset);
    batch.set(taskDoc(uid, item.id), {
      title: item.title,
      notes: item.notes ?? '',
      dueDate,
      dueTime: dueDate ? (item.dueTime ?? null) : null,
      priority: item.priority,
      projectId: item.projectId ?? null,
      subtasks,
      status,
      completedAt: status === 'done' ? now : null,
      calendar: defaultCalendarSync(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function clearSampleData(uid: string): Promise<void> {
  const batch = writeBatch(db);
  for (const item of SAMPLE_TASKS) batch.delete(taskDoc(uid, item.id));
  for (const project of SAMPLE_PROJECTS) batch.delete(projectDoc(uid, project.id));
  await batch.commit();
}
