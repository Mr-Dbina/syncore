import type { Task } from '@/types/domain';

import {
  addDays,
  buildTimedEventRange,
  formatDueDate,
  formatDueTime,
  formatUpdated,
  groupTasksByDate,
  isOverdue,
  monthRange,
  nextDateString,
  todayLocalDate,
  toLocalDateString,
} from '../dates';

function task(overrides: Partial<Task>): Task {
  return {
    id: 't',
    title: 'Task',
    notes: '',
    dueDate: null,
    dueTime: null,
    priority: 'medium',
    projectId: null,
    subtasks: [],
    status: 'todo',
    completedAt: null,
    calendar: { enabled: false, eventId: null, calendarId: null, syncStatus: 'none', lastSyncedAt: null },
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

describe('local date helpers', () => {
  it('formats today from local parts, not UTC', () => {
    expect(todayLocalDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(todayLocalDate(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01');
    expect(toLocalDateString(new Date(2028, 1, 29))).toBe('2028-02-29');
  });

  it('rolls across month and year boundaries', () => {
    expect(nextDateString('2026-12-31')).toBe('2027-01-01');
    expect(nextDateString('2028-02-28')).toBe('2028-02-29');
    expect(nextDateString('2028-02-29')).toBe('2028-03-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('returns month range including leap years', () => {
    expect(monthRange(2026, 11)).toEqual({ firstDay: '2026-12-01', lastDay: '2026-12-31' });
    expect(monthRange(2028, 1)).toEqual({ firstDay: '2028-02-01', lastDay: '2028-02-29' });
    expect(monthRange(2026, 0)).toEqual({ firstDay: '2026-01-01', lastDay: '2026-01-31' });
  });

  it('formats due date and time without crashing', () => {
    expect(formatDueDate('2026-12-21', 'en-US')).toMatch(/Dec/);
    expect(formatDueTime('09:05', 'en-US')).toMatch(/9:05/);
    expect(formatDueTime('23:30', 'en-US')).toMatch(/11:30/);
  });

  it('builds a 30-minute timed event range in local time', () => {
    const { start, end } = buildTimedEventRange('2026-12-21', '23:45');
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(11);
    expect(start.getDate()).toBe(21);
    expect(start.getHours()).toBe(23);
    expect(start.getMinutes()).toBe(45);
    expect(end.getTime() - start.getTime()).toBe(30 * 60_000);
    expect(() => buildTimedEventRange('2026-12-21', '24:00')).toThrow();
  });

  it('detects overdue tasks but not done or undated ones', () => {
    expect(isOverdue(task({ dueDate: '2026-12-20' }), '2026-12-21')).toBe(true);
    expect(isOverdue(task({ dueDate: '2026-12-21' }), '2026-12-21')).toBe(false);
    expect(isOverdue(task({ dueDate: '2026-12-20', status: 'done' }), '2026-12-21')).toBe(false);
    expect(isOverdue(task({ dueDate: null }), '2026-12-21')).toBe(false);
  });

  it('groups by date with timed tasks first and priority inside groups', () => {
    const grouped = groupTasksByDate([
      task({ id: 'low-untimed', dueDate: '2026-12-21', priority: 'low' }),
      task({ id: 'late', dueDate: '2026-12-21', dueTime: '18:00', priority: 'high' }),
      task({ id: 'early', dueDate: '2026-12-21', dueTime: '09:00', priority: 'low' }),
      task({ id: 'high-untimed', dueDate: '2026-12-21', priority: 'high' }),
      task({ id: 'undated', dueDate: null }),
    ]);
    expect(grouped['2026-12-21'].map((item) => item.id)).toEqual(['early', 'late', 'high-untimed', 'low-untimed']);
    expect(grouped['2026-12-21']).toHaveLength(4);
  });
});

describe('formatUpdated', () => {
  it('shows the time for today and the date for older changes', () => {
    expect(formatUpdated(new Date(2026, 11, 22, 9, 5), '2026-12-22', 'en-US')).toMatch(/9:05\sAM/);
    expect(formatUpdated(new Date(2026, 11, 20, 9, 5), '2026-12-22', 'en-US')).toBe('Sun, Dec 20');
  });
});
