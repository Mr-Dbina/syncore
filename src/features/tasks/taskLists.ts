import { addDays, parseLocalDate, toLocalDateString } from '@/lib/dates';
import type { Task, TaskStatus } from '@/types/domain';

import { PRIORITY_RANK } from './taskRules';

const created = (task: Task) => task.createdAt?.getTime() ?? 0;

// Q-3/Q-7 merge: dated first (dueDate asc, priority, createdAt desc), then undated (priority, createdAt desc).
export function mergeTaskLists(dated: Task[], undated: Task[], displayLimit = 100) {
  const byPriorityNewest = (a: Task, b: Task) =>
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || created(b) - created(a);
  const datedSorted = [...dated].sort(
    (a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || byPriorityNewest(a, b),
  );
  const undatedSorted = [...undated].sort(byPriorityNewest);
  const all = [...datedSorted, ...undatedSorted];
  const truncated = dated.length > displayLimit || undated.length >= displayLimit || all.length > displayLimit;
  return { tasks: all.slice(0, displayLimit), truncated };
}

export type DateGroupKey = 'overdue' | 'past' | 'today' | 'tomorrow' | 'upcoming' | 'noDate';

export interface DateGroup {
  key: DateGroupKey;
  date?: string;
  tasks: Task[];
}

// SCR-5 grouping. Upcoming and past groups are one per date (date header). Done tasks with past dates are not overdue.
export function groupByDueDate(tasks: Task[], today: string): DateGroup[] {
  const tomorrow = addDays(today, 1);
  const groups: DateGroup[] = [];
  const find = (key: DateGroupKey, date?: string) => {
    let group = groups.find((item) => item.key === key && item.date === date);
    if (!group) {
      group = { key, date, tasks: [] };
      groups.push(group);
    }
    return group;
  };
  for (const task of tasks) {
    if (!task.dueDate) find('noDate').tasks.push(task);
    else if (task.dueDate < today) {
      if (task.status === 'done') find('past', task.dueDate).tasks.push(task);
      else find('overdue').tasks.push(task);
    } else if (task.dueDate === today) find('today').tasks.push(task);
    else if (task.dueDate === tomorrow) find('tomorrow').tasks.push(task);
    else find('upcoming', task.dueDate).tasks.push(task);
  }
  const order: DateGroupKey[] = ['overdue', 'past', 'today', 'tomorrow', 'upcoming', 'noDate'];
  return groups.sort(
    (a, b) => order.indexOf(a.key) - order.indexOf(b.key) || (a.date ?? '').localeCompare(b.date ?? ''),
  );
}

export function countByProject(tasks: Pick<Task, 'status'>[]): { done: number; total: number } {
  return { done: tasks.filter((task) => task.status === 'done').length, total: tasks.length };
}

export type ProgressState = 'none' | 'start' | 'going' | 'almost' | 'done';

const ALMOST_DONE = 80;

// Rounds down, so 100% always means every task is done.
export function dailyProgress(tasks: Pick<Task, 'status'>[]) {
  const { done, total } = countByProject(tasks);
  const percent = total > 0 ? Math.floor((done / total) * 100) : 0;
  let state: ProgressState = 'going';
  if (total === 0) state = 'none';
  else if (done === 0) state = 'start';
  else if (done === total) state = 'done';
  else if (percent >= ALMOST_DONE) state = 'almost';
  return { done, total, percent, state };
}

export interface MonthCell {
  date: string | null;
  day: number | null;
}

// 6 rows x 7 columns, Monday first; outside-month cells are empty spacers (SCR-14).
export function buildMonthGrid(year: number, monthIndex: number): MonthCell[][] {
  const first = new Date(year, monthIndex, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: MonthCell[] = [];
  for (let index = 0; index < 42; index += 1) {
    const day = index - offset + 1;
    cells.push(
      day >= 1 && day <= daysInMonth
        ? { date: toLocalDateString(new Date(year, monthIndex, day)), day }
        : { date: null, day: null },
    );
  }
  return Array.from({ length: 6 }, (_, row) => cells.slice(row * 7, row * 7 + 7));
}

export function shiftMonth(year: number, monthIndex: number, delta: number): { year: number; monthIndex: number } {
  const date = new Date(year, monthIndex + delta, 1);
  return { year: date.getFullYear(), monthIndex: date.getMonth() };
}

export function splitAgenda(tasks: Task[]): { timed: Task[]; anytime: Task[] } {
  const timed = tasks
    .filter((task) => task.dueTime !== null)
    .sort(
      (a, b) =>
        (a.dueTime ?? '').localeCompare(b.dueTime ?? '') || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority],
    );
  const anytime = tasks
    .filter((task) => task.dueTime === null)
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || created(a) - created(b));
  return { timed, anytime };
}

export function dayOfMonth(date: string): number {
  return parseLocalDate(date).getDate();
}

export interface TimelineHour {
  hour: number;
  tasks: Task[];
}

// Hour rows for the expanded Schedule: 8:00 to 20:00, stretched to fit earlier or later tasks.
export function buildTimeline(timed: Task[]): TimelineHour[] {
  const hourOf = (task: Task) => Number(task.dueTime?.slice(0, 2));
  const hours = timed.map(hourOf);
  const first = Math.min(8, ...hours);
  const last = Math.max(20, ...hours);
  return Array.from({ length: last - first + 1 }, (_, index) => ({
    hour: first + index,
    tasks: timed.filter((task) => hourOf(task) === first + index),
  }));
}

export function matchesSearch(search: string, ...texts: string[]): boolean {
  const needle = search.trim().toLowerCase();
  return texts.some((text) => text.toLowerCase().includes(needle));
}

export type StatusFilter = 'all' | TaskStatus;

export function subtaskProgress(task: Pick<Task, 'subtasks'>): { done: number; total: number } {
  return { done: task.subtasks.filter((item) => item.isDone).length, total: task.subtasks.length };
}

export function greetingKey(now: Date): 'morning' | 'afternoon' | 'evening' {
  const hour = now.getHours();
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}
