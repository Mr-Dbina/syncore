import type { Task } from '@/types/domain';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Monday-first short weekday labels in the device locale (2024-01-01 was a Monday).
export const WEEKDAYS = Array.from({ length: 7 }, (_, index) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(new Date(2024, 0, 1 + index)),
);

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function toLocalDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayLocalDate(now: Date = new Date()): string {
  return toLocalDateString(now);
}

export function isValidDateString(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100) return false;
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function isValidTimeString(value: string): boolean {
  return TIME_RE.test(value);
}

export function parseLocalDate(value: string): Date {
  const match = DATE_RE.exec(value);
  if (!match || !isValidDateString(value)) throw new Error(`Invalid local date: ${value}`);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function addDays(dateString: string, days: number): string {
  const date = parseLocalDate(dateString);
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

// Clamps to the last day of a shorter month: Jan 31 + 1 month = Feb 28 or 29.
export function addMonths(dateString: string, months: number): string {
  const date = parseLocalDate(dateString);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate();
  return toLocalDateString(new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), lastDay)));
}

export function nextDateString(dateString: string): string {
  return addDays(dateString, 1);
}

export function formatDueDate(dateString: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric' }).format(
    parseLocalDate(dateString),
  );
}

export function formatLongDate(dateString: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' }).format(
    parseLocalDate(dateString),
  );
}

export function formatDueTime(timeString: string, locale?: string): string {
  if (!isValidTimeString(timeString)) return timeString;
  const [hour, minute] = timeString.split(':').map(Number);
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(
    new Date(2000, 0, 1, hour, minute),
  );
}

// Card metadata: the time for today, the date for anything older.
export function formatUpdated(date: Date, today: string = todayLocalDate(), locale?: string): string {
  if (toLocalDateString(date) !== today) return formatDueDate(toLocalDateString(date), locale);
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(date);
}

export function monthRange(year: number, monthIndex: number): { firstDay: string; lastDay: string } {
  const first = new Date(year, monthIndex, 1);
  const last = new Date(year, monthIndex + 1, 0);
  return { firstDay: toLocalDateString(first), lastDay: toLocalDateString(last) };
}

export function dueDateTime(dueDate: string, dueTime: string): Date {
  if (!isValidTimeString(dueTime)) throw new Error(`Invalid local time: ${dueTime}`);
  const [hour, minute] = dueTime.split(':').map(Number);
  const date = parseLocalDate(dueDate);
  date.setHours(hour, minute, 0, 0);
  return date;
}

export function isOverdue(task: Pick<Task, 'dueDate' | 'status'>, today: string = todayLocalDate()): boolean {
  return task.dueDate !== null && task.status !== 'done' && task.dueDate < today;
}

const PRIORITY_RANK: Record<Task['priority'], number> = { high: 0, medium: 1, low: 2 };

export function groupTasksByDate(tasks: Task[]): Record<string, Task[]> {
  const grouped: Record<string, Task[]> = {};
  for (const task of tasks) {
    if (!task.dueDate) continue;
    (grouped[task.dueDate] ??= []).push(task);
  }
  for (const list of Object.values(grouped)) {
    list.sort((a, b) => {
      const aTimed = a.dueTime !== null;
      const bTimed = b.dueTime !== null;
      if (aTimed !== bTimed) return aTimed ? -1 : 1;
      if (a.dueTime !== b.dueTime && a.dueTime !== null && b.dueTime !== null) {
        return a.dueTime < b.dueTime ? -1 : 1;
      }
      const rank = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (rank !== 0) return rank;
      return (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0);
    });
  }
  return grouped;
}
