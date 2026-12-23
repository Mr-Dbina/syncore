import {
  buildMonthGrid,
  buildTimeline,
  dailyProgress,
  greetingKey,
  groupByDueDate,
  mergeTaskLists,
  shiftMonth,
  splitAgenda,
  subtaskProgress,
} from '../taskLists';
import type { Task } from '@/types/domain';

let seq = 0;
function makeTask(patch: Partial<Task> = {}): Task {
  seq += 1;
  return {
    id: `t${seq}`,
    title: `Task ${seq}`,
    notes: '',
    dueDate: null,
    dueTime: null,
    priority: 'medium',
    projectId: null,
    subtasks: [],
    status: 'todo',
    completedAt: null,
    createdAt: new Date(2026, 0, seq),
    updatedAt: null,
    ...patch,
  };
}

describe('mergeTaskLists (Q-3/Q-7)', () => {
  it('puts dated tasks first by date, priority, newest, then undated by priority', () => {
    const d2 = makeTask({ dueDate: '2026-12-25', priority: 'low' });
    const d1 = makeTask({ dueDate: '2026-12-24' });
    const d2high = makeTask({ dueDate: '2026-12-25', priority: 'high' });
    const uLow = makeTask({ priority: 'low' });
    const uHigh = makeTask({ priority: 'high' });
    const result = mergeTaskLists([d2, d1, d2high], [uLow, uHigh]);
    expect(result.tasks.map((t) => t.id)).toEqual([d1.id, d2high.id, d2.id, uHigh.id, uLow.id]);
    expect(result.truncated).toBe(false);
  });

  it('truncates to 100 and flags the limit banner', () => {
    const dated = Array.from({ length: 101 }, () => makeTask({ dueDate: '2026-12-25' }));
    const result = mergeTaskLists(dated, []);
    expect(result.tasks).toHaveLength(100);
    expect(result.truncated).toBe(true);
    expect(mergeTaskLists(dated.slice(0, 60), dated.slice(0, 41)).truncated).toBe(true);
  });
});

describe('groupByDueDate (SCR-5)', () => {
  it('groups overdue, past done, today, tomorrow, upcoming per date, and no date in order', () => {
    const today = '2026-12-31';
    const tasks = [
      makeTask({ dueDate: '2026-12-20' }),
      makeTask({ dueDate: '2026-12-21', status: 'done' }),
      makeTask({ dueDate: today }),
      makeTask({ dueDate: '2027-01-01' }),
      makeTask({ dueDate: '2027-01-05' }),
      makeTask({ dueDate: '2027-01-03' }),
      makeTask(),
    ];
    const groups = groupByDueDate(tasks, today);
    expect(groups.map((g) => `${g.key}${g.date ? `:${g.date}` : ''}`)).toEqual([
      'overdue',
      'past:2026-12-21',
      'today',
      'tomorrow',
      'upcoming:2027-01-03',
      'upcoming:2027-01-05',
      'noDate',
    ]);
  });
});

describe('calendar helpers (TEST-11)', () => {
  it('builds a Monday-first 6x7 grid with empty outside-month cells', () => {
    const grid = buildMonthGrid(2026, 11); // December 2026 starts on a Tuesday
    expect(grid).toHaveLength(6);
    expect(grid[0]).toHaveLength(7);
    expect(grid[0][0].date).toBeNull();
    expect(grid[0][1]).toEqual({ date: '2026-12-01', day: 1 });
    const days = grid.flat().filter((cell) => cell.date);
    expect(days).toHaveLength(31);
    expect(days[30].date).toBe('2026-12-31');
  });

  it('rolls months across year boundaries', () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, monthIndex: 0 });
    expect(shiftMonth(2027, 0, -1)).toEqual({ year: 2026, monthIndex: 11 });
    expect(
      buildMonthGrid(2028, 1)
        .flat()
        .filter((cell) => cell.date),
    ).toHaveLength(29);
  });

  it('sorts timed tasks by time on the rail and untimed under Anytime by priority', () => {
    const late = makeTask({ dueTime: '18:30' });
    const early = makeTask({ dueTime: '09:00', priority: 'low' });
    const anyLow = makeTask({ priority: 'low' });
    const anyHigh = makeTask({ priority: 'high' });
    const agenda = splitAgenda([late, anyLow, early, anyHigh]);
    expect(agenda.timed.map((t) => t.id)).toEqual([early.id, late.id]);
    expect(agenda.anytime.map((t) => t.id)).toEqual([anyHigh.id, anyLow.id]);
  });
});

describe('dailyProgress', () => {
  it.each([
    [0, 0, 0, 'none'],
    [0, 3, 0, 'start'],
    [1, 3, 33, 'going'],
    [79, 100, 79, 'going'],
    [4, 5, 80, 'almost'],
    [299, 300, 99, 'almost'],
    [1, 300, 0, 'going'],
    [2, 2, 100, 'done'],
  ])('%i of %i is %i%% and "%s"', (done, total, percent, state) => {
    const tasks = Array.from({ length: total }, (_, index) => ({
      status: index < done ? ('done' as const) : ('in_progress' as const),
    }));
    expect(dailyProgress(tasks)).toEqual({ done, total, percent, state });
  });
});

describe('buildTimeline', () => {
  it('covers 8:00 to 20:00 and puts each task in its hour', () => {
    const early = makeTask({ dueTime: '09:00' });
    const late = makeTask({ dueTime: '09:45' });
    const rows = buildTimeline([early, late]);
    expect(rows.map((row) => row.hour)).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    expect(rows[1].tasks).toEqual([early, late]);
  });

  it('stretches to fit tasks outside those hours', () => {
    const rows = buildTimeline([makeTask({ dueTime: '00:10' }), makeTask({ dueTime: '23:59' })]);
    expect(rows).toHaveLength(24);
  });
});

describe('small helpers', () => {
  it('counts subtask progress and picks a greeting by hour', () => {
    const task = makeTask({
      subtasks: [
        { id: 'a', title: 'A', priority: 'high', estimateMinutes: 5, isDone: true },
        { id: 'b', title: 'B', priority: 'low', estimateMinutes: 5, isDone: false },
      ],
    });
    expect(subtaskProgress(task)).toEqual({ done: 1, total: 2 });
    expect(greetingKey(new Date(2026, 0, 1, 8))).toBe('morning');
    expect(greetingKey(new Date(2026, 0, 1, 13))).toBe('afternoon');
    expect(greetingKey(new Date(2026, 0, 1, 20))).toBe('evening');
  });
});
