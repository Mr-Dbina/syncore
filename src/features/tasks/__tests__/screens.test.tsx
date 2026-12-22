import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import CalendarScreen from '@/app/(tabs)/calendar';
import ProjectsScreen from '@/app/(tabs)/projects';
import TodayScreen from '@/app/(tabs)/today';
import ProjectDetailScreen from '@/app/project/[id]';
import AllTasksScreen from '@/app/tasks';
import { ToastProvider } from '@/components/overlays';
import { buildToday } from '@/features/tasks/taskLists';
import { defaultCalendarSync } from '@/features/tasks/taskRules';
import { copy, fmt } from '@/lib/copy';
import { ThemeProvider } from '@/theme';
import type { Task } from '@/types/domain';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (callback: () => void) => {
    // Runs like a focus on mount and whenever the callback changes.
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot close over imports
    const { useEffect } = require('react');
    useEffect(callback, [callback]);
  },
  usePreventRemove: () => () => {},
}));

jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ user: { uid: 'alice', email: 'alice@example.com' }, profile: { displayName: 'Alice Doe' } }),
}));

const mockProjects = { projects: [] as { id: string; name: string }[], reload: jest.fn() };
jest.mock('@/features/projects/ProjectsProvider', () => ({
  useProjects: () => ({
    projects: mockProjects.projects,
    loaded: true,
    byId: new Map(mockProjects.projects.map((item) => [item.id, item])),
    reload: mockProjects.reload,
  }),
}));

const mockService = {
  listToday: jest.fn(),
  listTasks: jest.fn(),
  listMonth: jest.fn(),
  listProjectStatuses: jest.fn(),
  toggleAllSubtasks: jest.fn(),
  listOpenTasks: jest.fn(),
  listFinishedTasks: jest.fn(),
};
const mockEnableSync = jest.fn();
jest.mock('@/features/calendar/calendarSyncService', () => ({
  enableSync: (...args: unknown[]) => mockEnableSync(...args),
}));
jest.mock('@/features/tasks/taskService', () => ({
  MONTH_LIMIT: 300,
  FINISHED_LIMIT: 100,
  newSubtaskId: () => 'log-1',
  listOpenTasks: (...args: unknown[]) => mockService.listOpenTasks(...args),
  listFinishedTasks: (...args: unknown[]) => mockService.listFinishedTasks(...args),
  listToday: (...args: unknown[]) => mockService.listToday(...args),
  listTasks: (...args: unknown[]) => mockService.listTasks(...args),
  listMonth: (...args: unknown[]) => mockService.listMonth(...args),
  listProjectStatuses: (...args: unknown[]) => mockService.listProjectStatuses(...args),
  toggleAllSubtasks: (...args: unknown[]) => mockService.toggleAllSubtasks(...args),
}));

const mockProjectService = { getProject: jest.fn(), deleteProjectCascade: jest.fn(), addLogEntry: jest.fn() };
jest.mock('@/features/projects/projectService', () => ({
  addLogEntry: (...args: unknown[]) => mockProjectService.addLogEntry(...args),
  getProject: (...args: unknown[]) => mockProjectService.getProject(...args),
  deleteProjectCascade: (...args: unknown[]) => mockProjectService.deleteProjectCascade(...args),
}));

jest.mock('@/lib/dates', () => {
  const actual = jest.requireActual('@/lib/dates');
  return { ...actual, todayLocalDate: () => '2026-12-31' };
});

function Providers({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ThemeProvider>
        <ToastProvider>{children}</ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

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
    calendar: defaultCalendarSync(),
    createdAt: new Date(2026, 0, seq),
    updatedAt: null,
    ...patch,
  };
}

function never() {
  return new Promise<never>(() => {});
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockProjects.projects = [];
  mockProjects.reload.mockImplementation(async () => mockProjects.projects);
});

describe('TEST-10 Today', () => {
  it('shows a skeleton while loading', async () => {
    mockService.listToday.mockReturnValue(never());
    await render(<TodayScreen />, { wrapper: Providers });
    expect(screen.getByLabelText(copy.today.loading)).toBeOnTheScreen();
  });

  it('shows the empty state with an Add a task action', async () => {
    mockService.listToday.mockResolvedValue(buildToday([[], []], []));
    const user = userEvent.setup();
    await render(<TodayScreen />, { wrapper: Providers });
    expect(await screen.findByText(copy.today.emptyTitle)).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: copy.action.addTask }));
    expect(mockRouter.push).toHaveBeenCalledWith('/new-task');
  });

  it('shows the error state and retries', async () => {
    mockService.listToday.mockRejectedValueOnce(new Error('offline'));
    mockService.listToday.mockResolvedValueOnce(buildToday([[], []], []));
    const user = userEvent.setup();
    await render(<TodayScreen />, { wrapper: Providers });
    expect(await screen.findByText(copy.today.errorTitle)).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: copy.action.tryAgain }));
    expect(await screen.findByText(copy.today.emptyTitle)).toBeOnTheScreen();
  });

  it('shows overdue and today sections, progress counts, and toggles a task optimistically', async () => {
    const overdue = makeTask({ title: 'Late report', dueDate: '2026-12-20', priority: 'high' });
    const open = makeTask({ title: 'Morning run', dueDate: '2026-12-31' });
    const done = makeTask({ title: 'Breakfast', dueDate: '2026-12-31', status: 'done', completedAt: new Date() });
    mockService.listToday.mockResolvedValue(buildToday([[overdue], []], [open, done]));
    mockService.toggleAllSubtasks.mockImplementation(async (_uid: string, task: Task) => ({
      task: { ...task, status: 'done', completedAt: new Date() },
      created: null,
    }));
    const user = userEvent.setup();
    await render(<TodayScreen />, { wrapper: Providers });
    expect(await screen.findByText('Late report')).toBeOnTheScreen();
    expect(screen.getByText(fmt(copy.today.progressCount, { done: 1, total: 2 }))).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: copy.today.sectionOverdue })).toBeOnTheScreen();
    await user.press(screen.getByRole('checkbox', { name: fmt(copy.task.markComplete, { title: 'Morning run' }) }));
    expect(await screen.findByText(fmt(copy.today.progressCount, { done: 2, total: 2 }))).toBeOnTheScreen();
    expect(mockService.toggleAllSubtasks).toHaveBeenCalledWith('alice', expect.objectContaining({ id: open.id }));
  });

  it('reverts a failed toggle and shows a toast', async () => {
    const open = makeTask({ title: 'Morning run', dueDate: '2026-12-31' });
    mockService.listToday.mockResolvedValue(buildToday([[], []], [open]));
    mockService.toggleAllSubtasks.mockRejectedValue(new Error('offline'));
    const user = userEvent.setup();
    await render(<TodayScreen />, { wrapper: Providers });
    await user.press(
      await screen.findByRole('checkbox', { name: fmt(copy.task.markComplete, { title: 'Morning run' }) }),
    );
    expect(await screen.findByText(copy.toast.saveFailed)).toBeOnTheScreen();
    expect(screen.getByText(fmt(copy.today.progressCount, { done: 0, total: 1 }))).toBeOnTheScreen();
  });
});

describe('TEST-10 All Tasks', () => {
  it('groups tasks by date and refetches with the server-side filter', async () => {
    mockService.listTasks.mockResolvedValue({
      tasks: [
        makeTask({ title: 'Old one', dueDate: '2026-12-01' }),
        makeTask({ title: 'Today one', dueDate: '2026-12-31' }),
        makeTask({ title: 'Undated one' }),
      ],
      truncated: false,
    });
    const user = userEvent.setup();
    await render(<AllTasksScreen />, { wrapper: Providers });
    expect(await screen.findByText('Old one')).toBeOnTheScreen();
    expect(screen.getByText(copy.tasks.group.overdue)).toBeOnTheScreen();
    expect(screen.getByText(copy.tasks.group.noDate)).toBeOnTheScreen();
    expect(screen.getByText(fmt(copy.tasks.count, { count: 3 }))).toBeOnTheScreen();
    expect(mockService.listTasks).toHaveBeenLastCalledWith('alice', { status: 'all' });

    mockService.listTasks.mockResolvedValue({ tasks: [], truncated: false });
    await user.press(screen.getByRole('button', { name: copy.tasks.filter.done }));
    expect(await screen.findByText(copy.tasks.empty.done.title)).toBeOnTheScreen();
    expect(mockService.listTasks).toHaveBeenLastCalledWith('alice', { status: 'done' });
    expect(screen.getByRole('button', { name: copy.tasks.filter.done })).toBeSelected();
  });

  it('shows the 100-task limit banner', async () => {
    mockService.listTasks.mockResolvedValue({ tasks: [makeTask({ title: 'One' })], truncated: true });
    await render(<AllTasksScreen />, { wrapper: Providers });
    expect(await screen.findByText(copy.tasks.limitBanner)).toBeOnTheScreen();
  });
});

describe('TEST-10 Projects', () => {
  it('shows the empty state', async () => {
    await render(<ProjectsScreen />, { wrapper: Providers });
    expect(await screen.findByText(copy.projects.emptyTitle)).toBeOnTheScreen();
  });

  it('shows cards with counts and only counts the first 20 projects', async () => {
    mockProjects.projects = Array.from({ length: 21 }, (_, index) => ({ id: `p${index}`, name: `Project ${index}` }));
    mockService.listProjectStatuses.mockResolvedValue([{ status: 'done' }, { status: 'todo' }]);
    await render(<ProjectsScreen />, { wrapper: Providers });
    expect(
      await screen.findByRole('button', {
        name: fmt(copy.projects.cardLabel, { name: 'Project 0', done: 1, total: 2 }),
      }),
    ).toBeOnTheScreen();
    expect(mockService.listProjectStatuses).toHaveBeenCalledTimes(20);
    expect(screen.getByText(copy.projects.countsNote)).toBeOnTheScreen();
  });

  it('shows the error state', async () => {
    mockProjects.reload.mockRejectedValueOnce(new Error('offline'));
    await render(<ProjectsScreen />, { wrapper: Providers });
    expect(await screen.findByText(copy.projects.errorTitle)).toBeOnTheScreen();
  });

  it('deletes a project after confirm and never deletes its tasks', async () => {
    mockParams = { id: 'p1' };
    mockProjects.projects = [{ id: 'p1', name: 'School' }];
    mockProjectService.getProject.mockResolvedValue({ id: 'p1', name: 'School' });
    mockService.listTasks.mockResolvedValue({
      tasks: [makeTask({ title: 'Essay', projectId: 'p1' })],
      truncated: false,
    });
    mockService.listProjectStatuses.mockResolvedValue([{ status: 'todo' }]);
    mockProjectService.deleteProjectCascade.mockResolvedValue(undefined);
    const user = userEvent.setup();
    await render(<ProjectDetailScreen />, { wrapper: Providers });
    expect(await screen.findByText('Essay')).toBeOnTheScreen();
    expect(mockService.listTasks).toHaveBeenCalledWith('alice', { projectId: 'p1' });
    await user.press(screen.getByRole('button', { name: copy.action.more }));
    await user.press(screen.getByRole('button', { name: copy.project.deleteConfirm }));
    expect(screen.getByText(copy.project.deleteBody)).toBeOnTheScreen();
    const confirms = screen.getAllByRole('button', { name: copy.project.deleteConfirm });
    await user.press(confirms[confirms.length - 1]);
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(mockProjectService.deleteProjectCascade).toHaveBeenCalledWith('alice', 'p1');
  });
});

describe('Dog page', () => {
  const dog = {
    breed: 'Aspin',
    birthday: '2023-12-01',
    notes: 'Allergic to chicken',
    log: [{ id: 'l1', date: '2026-12-10', note: 'After bath', weightKg: 12.5 }],
  };

  beforeEach(() => {
    mockParams = { id: 'p1' };
    mockProjectService.getProject.mockResolvedValue({ id: 'p1', name: 'Mocha', dog });
    mockService.listProjectStatuses.mockResolvedValue([{ status: 'todo' }]);
    mockService.listFinishedTasks.mockResolvedValue([
      makeTask({ title: 'Rabies shot', status: 'done', completedAt: new Date(2026, 10, 5) }),
    ]);
  });

  it('shows the profile, history, and next task; a Google failure keeps the completion', async () => {
    const synced = { ...defaultCalendarSync(), enabled: true, eventId: 'e1' };
    const deworm = makeTask({ title: 'Deworm', dueDate: '2026-12-30', repeat: 'quarterly', calendar: synced });
    const created = makeTask({ title: 'Deworm', dueDate: '2027-03-31', repeat: 'quarterly' });
    mockService.listOpenTasks
      .mockResolvedValueOnce({ tasks: [deworm], truncated: false })
      .mockResolvedValue({ tasks: [created], truncated: false });
    mockService.toggleAllSubtasks.mockImplementation(async (_uid: string, task: Task) => ({
      task: { ...task, status: 'done', completedAt: new Date(2026, 11, 31), repeat: null },
      created,
    }));
    mockEnableSync.mockResolvedValue({ task: created, error: new Error('google') });
    const user = userEvent.setup();
    await render(<ProjectDetailScreen />, { wrapper: Providers });
    expect(await screen.findByText('Aspin · 3 years old')).toBeOnTheScreen();
    expect(screen.getByText('12.5 kg')).toBeOnTheScreen();
    expect(screen.getByText('Rabies shot')).toBeOnTheScreen();
    expect(mockService.listTasks).not.toHaveBeenCalled();

    await user.press(screen.getByRole('checkbox', { name: fmt(copy.task.markComplete, { title: 'Deworm' }) }));
    expect(await screen.findByText(copy.gcal.sync.nextFailed)).toBeOnTheScreen();
    expect(mockEnableSync).toHaveBeenCalledWith('alice', created);
    expect(mockService.listOpenTasks).toHaveBeenCalledTimes(2);
  });

  it('keeps upcoming care and blocks sharing when finished care cannot load', async () => {
    mockService.listOpenTasks.mockResolvedValue({ tasks: [makeTask({ title: 'Vet visit' })], truncated: false });
    mockService.listFinishedTasks.mockRejectedValue(new Error('index building'));
    await render(<ProjectDetailScreen />, { wrapper: Providers });
    expect(await screen.findByText('Vet visit')).toBeOnTheScreen();
    expect(screen.getByText(copy.dog.historyError)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: copy.dog.share })).toBeDisabled();
  });

  it('validates and saves a weight entry', async () => {
    mockService.listOpenTasks.mockResolvedValue({ tasks: [], truncated: false });
    mockProjectService.addLogEntry.mockResolvedValue(undefined);
    const user = userEvent.setup();
    await render(<ProjectDetailScreen />, { wrapper: Providers });
    await user.press(await screen.findByRole('button', { name: copy.dog.addEntry }));
    await user.press(screen.getByRole('button', { name: copy.action.save }));
    expect(screen.getByText(copy.dog.entryEmpty)).toBeOnTheScreen();
    await user.type(screen.getByLabelText(copy.dog.entryWeight), '13,2');
    await user.press(screen.getByRole('button', { name: copy.action.save }));
    expect(mockProjectService.addLogEntry).toHaveBeenCalledWith('alice', 'p1', {
      id: 'log-1',
      date: '2026-12-31',
      note: '',
      weightKg: 13.2,
    });
  });
});

describe('TEST-11 Calendar', () => {
  const december = [
    makeTask({ title: 'Evening class', dueDate: '2026-12-31', dueTime: '18:00' }),
    makeTask({ title: 'Morning gym', dueDate: '2026-12-31', dueTime: '07:00' }),
    makeTask({ title: 'Anytime chore', dueDate: '2026-12-31' }),
    makeTask({ title: 'Mid month', dueDate: '2026-12-15' }),
  ];

  it('marks days with tasks, sorts the rail by time, and lists untimed under Anytime', async () => {
    mockService.listMonth.mockResolvedValue(december);
    await render(<CalendarScreen />, { wrapper: Providers });
    expect(await screen.findByText('Morning gym')).toBeOnTheScreen();
    expect(mockService.listMonth).toHaveBeenCalledWith('alice', '2026-12-01', '2026-12-31');
    const titles = screen.getAllByText(/Morning gym|Evening class|Anytime chore/).map((node) => node.props.children);
    expect(titles).toEqual(['Morning gym', 'Evening class', 'Anytime chore']);
    expect(screen.getByText(copy.calendar.anytime)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /(December 15|15 December).*1 task due/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /(December 14|14 December).*no tasks due/ })).toBeOnTheScreen();
  });

  it('shows the empty day state and opens New Task with that date', async () => {
    mockService.listMonth.mockResolvedValue(december);
    const user = userEvent.setup();
    await render(<CalendarScreen />, { wrapper: Providers });
    await user.press(await screen.findByRole('button', { name: /(December 14|14 December).*no tasks due/ }));
    expect(screen.getByText(copy.calendar.emptyTitle)).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: copy.calendar.emptyCta }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/new-task', params: { dueDate: '2026-12-14' } });
  });

  it('moves across the year boundary and queries only the visible month', async () => {
    mockService.listMonth.mockResolvedValueOnce(december).mockResolvedValueOnce([]);
    const user = userEvent.setup();
    await render(<CalendarScreen />, { wrapper: Providers });
    await screen.findByText('Morning gym');
    await user.press(screen.getByRole('button', { name: copy.calendar.nextMonth }));
    await waitFor(() => expect(mockService.listMonth).toHaveBeenLastCalledWith('alice', '2027-01-01', '2027-01-31'));
    expect(await screen.findByText(copy.calendar.emptyTitle)).toBeOnTheScreen();
    expect(screen.getByText(/January 2027/)).toBeOnTheScreen();
  });

  it('shows the error state for a failed month', async () => {
    mockService.listMonth.mockRejectedValue(new Error('offline'));
    await render(<CalendarScreen />, { wrapper: Providers });
    expect(await screen.findByText(copy.calendar.errorTitle)).toBeOnTheScreen();
  });
});
