import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import AiWizardScreen from '@/app/ai-wizard/[id]';
import TaskDetailScreen from '@/app/task/[id]';
import { ToastProvider } from '@/components/overlays';
import { defaultCalendarSync } from '@/features/tasks/taskRules';
import { copy, fmt } from '@/lib/copy';
import { AppError } from '@/lib/errors';
import { ThemeProvider } from '@/theme';
import type { Task } from '@/types/domain';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (callback: () => void) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot close over imports
    const { useEffect } = require('react');
    useEffect(callback, [callback]);
  },
  usePreventRemove: () => () => {},
}));

jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});

jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ user: { uid: 'alice' }, profile: { displayName: 'Alice' } }),
}));

jest.mock('@/features/projects/ProjectsProvider', () => ({
  useProjects: () => ({ projects: [], loaded: true, byId: new Map(), reload: jest.fn() }),
}));

const mockService = { getTask: jest.fn(), saveGeneratedSubtasks: jest.fn(), saveChecklist: jest.fn() };
jest.mock('@/features/tasks/taskService', () => ({
  getTask: (...args: unknown[]) => mockService.getTask(...args),
  saveGeneratedSubtasks: (...args: unknown[]) => mockService.saveGeneratedSubtasks(...args),
  saveChecklist: (...args: unknown[]) => mockService.saveChecklist(...args),
  deleteTask: jest.fn(),
  newSubtaskId: () => 'new-id',
}));

jest.mock('@/features/calendar/SyncCard', () => ({ SyncCard: () => null }));
jest.mock('@/features/calendar/calendarSyncService', () => ({ deleteTaskWithEvent: jest.fn(), enableSync: jest.fn() }));

const mockGetProject = jest.fn();
jest.mock('@/features/projects/projectService', () => ({
  getProject: (...args: unknown[]) => mockGetProject(...args),
}));

const mockAi = { generateQuestions: jest.fn(), generateBreakdown: jest.fn() };
jest.mock('@/features/ai/aiService', () => ({
  generateQuestions: (...args: unknown[]) => mockAi.generateQuestions(...args),
  generateBreakdown: (...args: unknown[]) => mockAi.generateBreakdown(...args),
}));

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

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Review exam',
    notes: '',
    dueDate: null,
    dueTime: null,
    priority: 'high',
    projectId: null,
    subtasks: [],
    status: 'todo',
    completedAt: null,
    calendar: defaultCalendarSync(),
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

const questions = [1, 2, 3, 4, 5].map((n) => ({
  id: `q${n}`,
  prompt: `Question prompt ${n}?`,
  options: [
    { id: 'o1', label: `Alpha ${n}` },
    { id: 'o2', label: `Beta ${n}` },
  ],
}));

const subtasks = [
  { title: 'Step one', priority: 'high', estimateMinutes: 10 },
  { title: 'Step two', priority: 'medium', estimateMinutes: 15 },
  { title: 'Step three', priority: 'low', estimateMinutes: 20 },
];

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { id: 't1' };
  mockService.getTask.mockResolvedValue(makeTask());
  mockService.saveGeneratedSubtasks.mockResolvedValue(makeTask());
  mockAi.generateQuestions.mockResolvedValue(questions);
  mockAi.generateBreakdown.mockResolvedValue(subtasks);
});

describe('TEST-5 AI offer (SCR-9)', () => {
  it('shows once after a new task, and No closes it with zero AI calls', async () => {
    mockParams = { id: 't1', showAiOffer: '1' };
    await render(<TaskDetailScreen />, { wrapper: Providers });
    expect(await screen.findByText(copy.ai.offer.title)).toBeTruthy();
    expect(mockRouter.setParams).toHaveBeenCalledWith({ showAiOffer: undefined });
    await fireEvent.press(screen.getByRole('button', { name: copy.ai.offer.no }));
    await waitFor(() => expect(screen.queryByText(copy.ai.offer.title)).toBeNull());
    expect(mockAi.generateQuestions).not.toHaveBeenCalled();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('Yes opens the wizard for this task', async () => {
    mockParams = { id: 't1', showAiOffer: '1' };
    await render(<TaskDetailScreen />, { wrapper: Providers });
    await fireEvent.press(await screen.findByRole('button', { name: copy.ai.offer.yes }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/ai-wizard/[id]', params: { id: 't1' } });
    expect(mockAi.generateQuestions).not.toHaveBeenCalled();
  });

  it('does not offer AI when the task already has subtasks', async () => {
    mockParams = { id: 't1', showAiOffer: '1' };
    mockService.getTask.mockResolvedValue(
      makeTask({ subtasks: [{ id: 's1', title: 'Existing', priority: 'high', estimateMinutes: 10, isDone: false }] }),
    );
    await render(<TaskDetailScreen />, { wrapper: Providers });
    expect(await screen.findByText('Existing')).toBeTruthy();
    expect(screen.queryByText(copy.ai.offer.title)).toBeNull();
    expect(screen.queryByText(copy.task.detail.aiCta)).toBeNull();
  });

  it('does not show the offer without the one-time param, but the AI card opens it', async () => {
    await render(<TaskDetailScreen />, { wrapper: Providers });
    await fireEvent.press(await screen.findByRole('button', { name: copy.task.detail.aiCta }));
    expect(await screen.findByText(copy.ai.offer.title)).toBeTruthy();
  });
});

// Real timers: the 250 ms auto-advance is short enough to wait out.
const pause = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

const step = (n: number) => fmt(copy.ai.wizard.step, { n });

async function openWizard() {
  await render(<AiWizardScreen />, { wrapper: Providers });
  await screen.findByText(step(1));
}

async function pickAndAdvance(label: string) {
  await fireEvent.press(screen.getByRole('radio', { name: label }));
  await pause(300);
}

describe('TEST-6 AI wizard (SCR-10)', () => {
  it('auto-advances 250 ms after a built-in option and Back keeps the answer', async () => {
    await openWizard();
    await fireEvent.press(screen.getByRole('radio', { name: 'Alpha 1' }));
    expect(screen.getByText(step(1))).toBeTruthy();
    expect(await screen.findByText(step(2))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: copy.ai.wizard.back }));
    expect(screen.getByText(step(1))).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Alpha 1' }).props.accessibilityState.selected).toBe(true);
  });

  it('custom answer needs non-blank text before Next', async () => {
    await openWizard();
    await fireEvent.press(screen.getByRole('radio', { name: copy.ai.wizard.customOption }));
    await pause(500);
    expect(screen.getByText(step(1))).toBeTruthy();
    const next = () => screen.getByRole('button', { name: copy.ai.wizard.next });
    expect(next().props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText(copy.ai.wizard.customPlaceholder), '   ');
    expect(next().props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText(copy.ai.wizard.customPlaceholder), 'My own answer');
    await fireEvent.press(next());
    expect(screen.getByText(step(2))).toBeTruthy();
  });

  it('closes immediately with no answers, but asks first once an answer exists', async () => {
    await openWizard();
    await fireEvent.press(screen.getByRole('button', { name: copy.action.close }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
  });

  it('confirm close: Keep going stays, Stop leaves without saving', async () => {
    await openWizard();
    await pickAndAdvance('Alpha 1');
    await fireEvent.press(screen.getByRole('button', { name: copy.action.close }));
    expect(screen.getByText(copy.ai.wizard.closeConfirm.title)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: copy.ai.wizard.closeConfirm.keepGoing }));
    expect(mockRouter.back).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: copy.action.close }));
    await fireEvent.press(screen.getByRole('button', { name: copy.ai.wizard.closeConfirm.stop }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    expect(mockService.saveGeneratedSubtasks).not.toHaveBeenCalled();
  });

  it('Q5 builds with all five answers, saves once with UUIDs, and returns to the task', async () => {
    await openWizard();
    for (let n = 1; n <= 4; n += 1) await pickAndAdvance(`Alpha ${n}`);
    await fireEvent.press(screen.getByRole('radio', { name: 'Beta 5' }));
    await pause(500);
    expect(screen.getByText(step(5))).toBeTruthy();
    const build = screen.getByRole('button', { name: copy.ai.wizard.build });
    await fireEvent.press(build);
    await fireEvent.press(build);
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    expect(mockAi.generateBreakdown).toHaveBeenCalledTimes(1);
    const answers = mockAi.generateBreakdown.mock.calls[0][1];
    expect(answers.map((a: { answer: string }) => a.answer)).toEqual([
      'Alpha 1',
      'Alpha 2',
      'Alpha 3',
      'Alpha 4',
      'Beta 5',
    ]);
    expect(mockService.saveGeneratedSubtasks).toHaveBeenCalledTimes(1);
    const [uid, taskId, items, makeId] = mockService.saveGeneratedSubtasks.mock.calls[0];
    expect([uid, taskId, items]).toEqual(['alice', 't1', subtasks]);
    expect(makeId()).toMatch(/^uuid-/);
    expect(screen.getByText(copy.toast.checklistSaved)).toBeTruthy();
  });

  it('questions error shows Try again and Back to task', async () => {
    mockAi.generateQuestions.mockRejectedValueOnce(new AppError('OFFLINE', 'offline', true));
    await render(<AiWizardScreen />, { wrapper: Providers });
    expect(await screen.findByText(copy.ai.wizard.questionsError.title)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: copy.action.tryAgain }));
    expect(await screen.findByText(step(1))).toBeTruthy();
    expect(mockAi.generateQuestions).toHaveBeenCalledTimes(2);
  });

  it('daily limit shows the mapped AI message', async () => {
    mockAi.generateQuestions.mockRejectedValueOnce(
      new AppError('AI_DAILY_LIMIT_REACHED', "You've used all 20 AI breakdowns for today.", false),
    );
    await render(<AiWizardScreen />, { wrapper: Providers });
    expect(await screen.findByText("You've used all 20 AI breakdowns for today.")).toBeTruthy();
  });

  async function reachBuild() {
    await openWizard();
    for (let n = 1; n <= 4; n += 1) await pickAndAdvance(`Alpha ${n}`);
    await fireEvent.press(screen.getByRole('radio', { name: 'Alpha 5' }));
    await fireEvent.press(screen.getByRole('button', { name: copy.ai.wizard.build }));
  }

  it('breakdown error retries with the same answers and writes nothing before success', async () => {
    mockAi.generateBreakdown.mockRejectedValueOnce(new AppError('AI_UNAVAILABLE', 'x', true));
    await reachBuild();
    expect(await screen.findByText(copy.ai.wizard.breakdownError.title)).toBeTruthy();
    expect(mockService.saveGeneratedSubtasks).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: copy.action.tryAgain }));
    await waitFor(() => expect(mockService.saveGeneratedSubtasks).toHaveBeenCalledTimes(1));
    expect(mockAi.generateBreakdown.mock.calls[1][1]).toEqual(mockAi.generateBreakdown.mock.calls[0][1]);
  });

  it('save error: Try again re-saves the in-memory list, Discard leaves', async () => {
    mockService.saveGeneratedSubtasks.mockRejectedValueOnce(new AppError('CONFLICT', 'x', true));
    await reachBuild();
    expect(await screen.findByText(copy.ai.wizard.saveError.title)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: copy.ai.wizard.saveError.retry }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    expect(mockAi.generateBreakdown).toHaveBeenCalledTimes(1);
    expect(mockService.saveGeneratedSubtasks).toHaveBeenCalledTimes(2);
  });

  it('save error Discard leaves without another save', async () => {
    mockService.saveGeneratedSubtasks.mockRejectedValueOnce(new AppError('CONFLICT', 'x', true));
    await reachBuild();
    await fireEvent.press(await screen.findByRole('button', { name: copy.ai.wizard.saveError.discard }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    expect(mockService.saveGeneratedSubtasks).toHaveBeenCalledTimes(1);
  });

  it('closing while the checklist builds aborts the request and saves nothing', async () => {
    let signal: AbortSignal | undefined;
    mockAi.generateBreakdown.mockImplementationOnce(
      (_task: Task, _answers: unknown, options: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal = options.signal;
          options.signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    await reachBuild();
    expect(await screen.findByText(copy.ai.wizard.loadingBreakdown)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: copy.action.close }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    expect(signal?.aborted).toBe(true);
    expect(mockService.saveGeneratedSubtasks).not.toHaveBeenCalled();
  });
});

describe('AI for a dog task', () => {
  it('sends dog details, and still works when the dog cannot be read', async () => {
    mockService.getTask.mockResolvedValue(makeTask({ projectId: 'p1' }));
    const dog = { breed: 'Aspin', birthday: null, notes: 'Shy', log: [] };
    mockGetProject.mockResolvedValueOnce({ id: 'p1', name: 'Mocha', dog });
    const first = await render(<AiWizardScreen />, { wrapper: Providers });
    await waitFor(() => expect(mockAi.generateQuestions).toHaveBeenCalledTimes(1));
    expect(mockAi.generateQuestions.mock.calls[0][0].notes).toContain('a dog named Mocha. Breed: Aspin.');
    await first.unmount();

    mockGetProject.mockRejectedValueOnce(new Error('offline'));
    await render(<AiWizardScreen />, { wrapper: Providers });
    await waitFor(() => expect(mockAi.generateQuestions).toHaveBeenCalledTimes(2));
    expect(mockAi.generateQuestions.mock.calls[1][0].notes).toBe('');
  });
});
