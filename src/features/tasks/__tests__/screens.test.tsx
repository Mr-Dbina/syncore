import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { BackHandler, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import CalendarScreen from '@/app/(tabs)/calendar';
import ProjectsScreen from '@/app/(tabs)/projects';
import TodayScreen from '@/app/(tabs)/today';
import ProjectDetailScreen from '@/app/project/[id]';
import AllTasksScreen from '@/app/tasks';
import { ToastProvider } from '@/components/overlays';
import { copy, fmt } from '@/lib/copy';
import { ThemeProvider } from '@/theme';
import type { Task } from '@/types/domain';

let mockRemoteChange = () => {};
jest.mock('@/lib/offlineStore', () => ({
  onOfflineChange: (watcher: () => void) => {
    mockRemoteChange = watcher;
    return () => {};
  },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn() };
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

const mockProjects = { projects: [] as { id: string; name: string; updatedAt?: Date }[], reload: jest.fn() };
jest.mock('@/features/projects/ProjectsProvider', () => ({
  useProjects: () => ({
    projects: mockProjects.projects,
    loaded: true,
    byId: new Map(mockProjects.projects.map((item) => [item.id, item])),
    reload: mockProjects.reload,
  }),
}));

const mockService = {
  listHome: jest.fn(),
  listTasks: jest.fn(),
  listMonth: jest.fn(),
  listProjectStatuses: jest.fn(),
  toggleAllSubtasks: jest.fn(),
};
jest.mock('@/features/tasks/taskService', () => ({
  MONTH_LIMIT: 300,
  listHome: (...args: unknown[]) => mockService.listHome(...args),
  listTasks: (...args: unknown[]) => mockService.listTasks(...args),
  listMonth: (...args: unknown[]) => mockService.listMonth(...args),
  listProjectStatuses: (...args: unknown[]) => mockService.listProjectStatuses(...args),
  toggleAllSubtasks: (...args: unknown[]) => mockService.toggleAllSubtasks(...args),
}));

const mockProjectService = { getProject: jest.fn(), deleteProjectCascade: jest.fn() };
jest.mock('@/features/projects/projectService', () => ({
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
        <ToastProvider>
          <GestureHandlerRootView>{children}</GestureHandlerRootView>
        </ToastProvider>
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

describe('TEST-10 Home', () => {
  const home = (open: Task[] = [], scheduled: Task[] = []) =>
    mockService.listHome.mockResolvedValue({ open, scheduled });
  const handle = (label: string) => screen.getByRole('button', { name: label });
  const sheetOffset = () => {
    const style = StyleSheet.flatten(screen.getByTestId('schedule-sheet').props.style);
    return style.transform[0].translateY as number;
  };

  it('shows a skeleton while loading', async () => {
    mockService.listHome.mockReturnValue(never());
    await render(<TodayScreen />, { wrapper: Providers });
    expect(screen.getByLabelText(copy.today.loading)).toBeOnTheScreen();
  });

  it('shows a change from another device without leaving the screen', async () => {
    home([makeTask({ title: 'Mine' })]);
    await render(<TodayScreen />, { wrapper: Providers });
    expect(await screen.findByText('Mine')).toBeOnTheScreen();
    home([makeTask({ title: 'From the tablet' })]);
    await act(async () => mockRemoteChange());
    expect(await screen.findByText('From the tablet')).toBeOnTheScreen();
  });

  it('shows only the greeting, name, date, and settings in the header', async () => {
    home();
    const user = userEvent.setup();
    await render(<TodayScreen />, { wrapper: Providers });
    expect(await screen.findByText(copy.today.empty.tasks)).toBeOnTheScreen();
    expect(screen.getByText(/^Good (morning|afternoon|evening)$/)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Alice' })).toBeOnTheScreen();
    // The dog appears once, as the Schedule handle, and never in the header.
    const dogs = screen.root!.queryAll((node) => node.type === 'Image');
    expect(dogs).toHaveLength(1);
    await user.press(screen.getByRole('button', { name: copy.today.openSettings }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/settings');
    await user.press(screen.getByRole('button', { name: copy.action.addTask }));
    expect(mockRouter.push).toHaveBeenCalledWith('/new-task');
  });

  it('shows the error state and retries', async () => {
    mockService.listHome.mockRejectedValueOnce(new Error('offline'));
    const user = userEvent.setup();
    await render(<TodayScreen />, { wrapper: Providers });
    expect(await screen.findByText(copy.today.errorTitle)).toBeOnTheScreen();
    home();
    await user.press(screen.getByRole('button', { name: copy.action.tryAgain }));
    expect(await screen.findByText(copy.today.empty.tasks)).toBeOnTheScreen();
  });

  it('shows open tasks without filter chips and searches titles and notes', async () => {
    mockProjects.projects = [{ id: 'p1', name: 'School' }];
    home([
      makeTask({ title: 'Late report', dueDate: '2026-12-20' }),
      makeTask({ title: 'Call vet', notes: 'Ask about vaccine' }),
      makeTask({ title: 'Standup', dueDate: '2026-12-31', dueTime: '09:00' }),
    ]);
    const user = userEvent.setup();
    await render(<TodayScreen />, { wrapper: Providers });
    expect(await screen.findByRole('button', { name: /^Late report, Overdue/ })).toBeOnTheScreen();
    expect(screen.getByText('Call vet')).toBeOnTheScreen();
    expect(screen.getByText('Standup')).toBeOnTheScreen();
    for (const name of ['Tasks', 'Projects', 'Notes', 'Reminders', 'Schedule']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    expect(screen.queryByText('School')).toBeNull();

    await user.type(screen.getByLabelText(copy.today.search), 'VACCINE');
    expect(screen.getByText('Call vet')).toBeOnTheScreen();
    expect(screen.queryByText('Late report')).toBeNull();
    await user.type(screen.getByLabelText(copy.today.search), ' zzz');
    expect(screen.getByText(copy.today.empty.search)).toBeOnTheScreen();
  });

  it("shows today's progress, updates it on completion, and opens the task lists", async () => {
    const last = makeTask({ title: 'Last one', dueDate: '2026-12-31' });
    home(
      [last],
      [
        last,
        makeTask({ dueDate: '2026-12-31', status: 'done' }),
        makeTask({ dueDate: '2026-12-31', status: 'done' }),
        makeTask({ dueDate: '2026-12-30' }),
      ],
    );
    mockService.toggleAllSubtasks.mockResolvedValue({ task: { ...last, status: 'done' }, created: null });
    const user = userEvent.setup();
    await render(<TodayScreen />, { wrapper: Providers });
    expect(await screen.findByText('66%')).toBeOnTheScreen();
    expect(screen.getByText(copy.today.progress.headline.going)).toBeOnTheScreen();
    await user.press(screen.getByRole('checkbox', { name: fmt(copy.task.markComplete, { title: 'Last one' }) }));
    expect(await screen.findByText('100%')).toBeOnTheScreen();
    expect(screen.getByText(copy.today.progress.headline.done)).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: copy.today.progress.view }));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/tasks');
    await user.press(screen.getByRole('button', { name: copy.action.more }));
    await user.press(screen.getByRole('button', { name: copy.today.progress.viewCompleted }));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/tasks', params: { status: 'done' } });
    expect(screen.queryByText(copy.today.progress.viewCompleted)).toBeNull();
  });

  // Space between the status bar and the tab bar on common Android phones, from 360 x 640 to 412 x 915.
  it.each([
    ['360 x 640, three-button navigation', 504, 208, 80],
    ['360 x 640', 528, 208, 80],
    ['360 x 800', 688, 240, 112],
    ['412 x 915', 803, 240, 112],
  ])('keeps the whole task card above the collapsed Schedule on %s', async (_phone, stage, top, cardHeight) => {
    home([makeTask({ title: 'Report', dueDate: '2026-12-31', updatedAt: new Date(2026, 11, 30) })]);
    await render(<TodayScreen />, { wrapper: Providers });
    const card = await screen.findByRole('button', { name: /^Report, .*, Updated/ });
    const layout = (y: number, height: number) => ({ nativeEvent: { layout: { x: 0, y, width: 360, height } } });
    await fireEvent(screen.getByTestId('home-stage'), 'layout', layout(0, stage));
    // `top` is where the header, search, and progress card end; the section header adds 44.
    await fireEvent(screen.getByTestId('home-cards'), 'layout', layout(top, 44 + cardHeight));
    expect(StyleSheet.flatten(card.props.style).minHeight).toBe(cardHeight);
    expect(sheetOffset()).toBeGreaterThanOrEqual(top + 44 + cardHeight);
    expect(stage - sheetOffset()).toBeGreaterThanOrEqual(160);
    // Larger text pushes the cards down, and the sheet follows while there is room.
    await fireEvent(screen.getByTestId('home-cards'), 'layout', layout(top, stage - 160 - 8 - top));
    expect(sheetOffset()).toBe(stage - 160);
  });

  it('expands into the timeline from the dog handle and collapses on tap or hardware back', async () => {
    home([], [makeTask({ title: 'Standup', dueDate: '2026-12-31', dueTime: '09:30' })]);
    let back = () => {};
    const listen = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      back = () => void handler({} as never);
      return { remove: () => {} };
    });
    const user = userEvent.setup();
    await render(<TodayScreen />, { wrapper: Providers });
    expect(await screen.findByText('Standup')).toBeOnTheScreen();
    expect(screen.queryByText('11:00 AM')).toBeNull();
    const collapsed = sheetOffset();
    expect(collapsed).toBeGreaterThan(0);

    await user.press(handle(copy.schedule.open));
    expect(screen.getByText('11:00 AM')).toBeOnTheScreen();
    expect(screen.getByText('Standup')).toBeOnTheScreen();
    await waitFor(() => expect(sheetOffset()).toBeCloseTo(0, 0));

    await user.press(handle(copy.schedule.close));
    expect(screen.queryByText('11:00 AM')).toBeNull();
    await waitFor(() => expect(sheetOffset()).toBeCloseTo(collapsed, 0));

    await user.press(handle(copy.schedule.open));
    expect(screen.getByText('11:00 AM')).toBeOnTheScreen();
    await act(async () => back());
    expect(screen.queryByText('11:00 AM')).toBeNull();
    listen.mockRestore();
  });

  it('opens on an upward flick, closes on a downward drag, and returns after a short pull', async () => {
    home();
    const drag = (translationY: number, velocityY: number) =>
      act(async () =>
        fireGestureHandler(getByGestureTestId('schedule-pan'), [
          { translationY: 0, velocityY: 0 },
          { translationY, velocityY },
        ]),
      );
    await render(<TodayScreen />, { wrapper: Providers });
    await screen.findByText(copy.today.empty.tasks);
    await drag(-30, -900);
    expect(handle(copy.schedule.close)).toBeOnTheScreen();
    await drag(30, 100);
    expect(handle(copy.schedule.close)).toBeOnTheScreen();
    await drag(2000, 100);
    expect(handle(copy.schedule.open)).toBeOnTheScreen();
  });

  it('changes the day from the date strip and completes a task with revert on failure', async () => {
    home(
      [],
      [
        makeTask({ title: 'Morning run', dueDate: '2026-12-31' }),
        makeTask({ title: 'Dentist', dueDate: '2027-01-01', dueTime: '10:00' }),
      ],
    );
    mockService.toggleAllSubtasks.mockRejectedValue(new Error('offline'));
    const user = userEvent.setup();
    await render(<TodayScreen />, { wrapper: Providers });
    expect(mockService.listHome).toHaveBeenCalledWith('alice', '2026-12-29', '2027-01-11');
    await user.press(
      await screen.findByRole('checkbox', { name: fmt(copy.task.markComplete, { title: 'Morning run' }) }),
    );
    expect(await screen.findByText(copy.toast.saveFailed)).toBeOnTheScreen();
    expect(screen.getByText(fmt(copy.schedule.progress, { done: 0, total: 1 }))).toBeOnTheScreen();

    const friday = screen.getByRole('button', { name: /Friday.*(January 1|1 January)/ });
    await user.press(friday);
    expect(friday).toBeSelected();
    expect(screen.getByText('Dentist')).toBeOnTheScreen();
    expect(screen.queryByText('Morning run')).toBeNull();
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

  it('opens on the filter from the link', async () => {
    mockParams = { status: 'done' };
    mockService.listTasks.mockResolvedValue({ tasks: [], truncated: false });
    await render(<AllTasksScreen />, { wrapper: Providers });
    expect(await screen.findByText(copy.tasks.empty.done.title)).toBeOnTheScreen();
    expect(mockService.listTasks).toHaveBeenLastCalledWith('alice', { status: 'done' });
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
