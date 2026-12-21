import { addDays, parseLocalDate, toLocalDateString } from '@/lib/dates';
import type { Task, TaskStatus } from '@/types/domain';

import { PRIORITY_RANK } from './taskRules';

const created = (task: Task) => task.createdAt?.getTime() ?? 0;
const completed = (task: Task) => task.completedAt?.getTime() ?? 0;

// Q-1a merge: dueDate asc, then priority, then createdAt asc.
export function sortOverdue(tasks: Task[]): Task[] {
  return [...tasks].sort(
    (a, b) =>
      (a.dueDate ?? '').localeCompare(b.dueDate ?? '') ||
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      created(a) - created(b),
  );
}

// Q-1b: open tasks by priority then createdAt asc; done tasks after, newest completion first.
export function sortDueToday(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const aDone = a.status === 'done';
    const bDone = b.status === 'done';
    if (aDone !== bDone) return aDone ? 1 : -1;
    if (aDone) return completed(b) - completed(a);
    return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || created(a) - created(b);
  });
}

export interface TodaySummary {
  overdue: Task[];
  dueToday: Task[];
  done: number;
  total: number;
  overdueTruncated: boolean;
}

export function buildToday(overdueParts: Task[][], dueToday: Task[], overdueLimit = 50): TodaySummary {
  const overdue = sortOverdue(overdueParts.flat());
  const todayList = sortDueToday(dueToday);
  return {
    overdue,
    dueToday: todayList,
    done: todayList.filter((task) => task.status === 'done').length,
    total: todayList.length,
    overdueTruncated: overdueParts.some((part) => part.length >= overdueLimit),
  };
}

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
