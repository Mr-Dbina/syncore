import { AppError } from '@/lib/errors';
import { defaultCalendarSync } from '@/features/tasks/taskRules';
import type { Task } from '@/types/domain';

import { generateBreakdown, generateQuestions } from '../aiService';

jest.mock('@/lib/config', () => ({ config: { workerUrl: 'http://worker.test' } }));

const mockAuth: { currentUser: { getIdToken: jest.Mock } | null } = {
  currentUser: { getIdToken: jest.fn(async () => 'id-token-123') },
};
jest.mock('@/lib/firebase', () => ({
  get auth() {
    return mockAuth;
  },
}));

const task: Task = {
  id: 't1',
  title: 'Review exam',
  notes: '',
  dueDate: null,
  dueTime: null,
  priority: 'high',
  projectId: 'p1',
  subtasks: [],
  status: 'todo',
  completedAt: null,
  calendar: defaultCalendarSync(),
  createdAt: null,
  updatedAt: null,
};

const questions = [1, 2, 3, 4, 5].map((n) => ({
  id: `q${n}`,
  prompt: `Q${n}?`,
  options: [
    { id: 'o1', label: 'A' },
    { id: 'o2', label: 'B' },
  ],
  allowCustom: true,
}));

function respond(status: number, body: unknown) {
  return jest.fn(
    async () => ({ ok: status < 300, status, json: async () => body }) as Response,
  ) as unknown as jest.Mock & typeof fetch;
}

async function codeOf(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(AppError);
  return (error as AppError).code;
}

beforeEach(() => {
  mockAuth.currentUser = { getIdToken: jest.fn(async () => 'id-token-123') };
});

describe('aiService', () => {
  it('posts only the API-2 task fields with the Firebase ID token', async () => {
    const fetchImpl = respond(200, { success: true, data: { questions }, error: null });
    await expect(generateQuestions(task, { fetchImpl })).resolves.toHaveLength(5);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://worker.test/v1/ai/questions');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer id-token-123');
    expect(JSON.parse(String(init.body))).toEqual({
      task: { title: 'Review exam', notes: '', priority: 'high', dueDate: null, dueTime: null },
    });
  });

  it('sends the five answers to API-3 and returns subtasks', async () => {
    const subtasks = [
      { title: 'A', priority: 'high', estimateMinutes: 10 },
      { title: 'B', priority: 'medium', estimateMinutes: 10 },
      { title: 'C', priority: 'low', estimateMinutes: 10 },
    ];
    const fetchImpl = respond(200, { success: true, data: { subtasks }, error: null });
    const answers = questions.map((q) => ({ questionId: q.id, prompt: q.prompt, answer: 'A' }));
    await expect(generateBreakdown(task, answers, { fetchImpl })).resolves.toEqual(subtasks);
    const body = JSON.parse(String((fetchImpl.mock.calls[0] as [string, RequestInit])[1].body));
    expect(body.answers).toHaveLength(5);
  });

  it.each([
    [429, 'AI_DAILY_LIMIT_REACHED'],
    [429, 'AI_BUSY'],
    [502, 'AI_UNAVAILABLE'],
    [401, 'UNAUTHORIZED'],
  ])('maps Worker %s %s to the same AppError code', async (status, code) => {
    const fetchImpl = respond(status, { success: false, data: null, error: { code, message: 'x' } });
    expect(await codeOf(generateQuestions(task, { fetchImpl }))).toBe(code);
  });

  it('maps an unknown Worker error or non-JSON body to INTERNAL_ERROR', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: false,
      status: 500,
      json: async () => {
        throw new SyntaxError('bad');
      },
    })) as unknown as typeof fetch;
    expect(await codeOf(generateQuestions(task, { fetchImpl }))).toBe('INTERNAL_ERROR');
  });

  it('rejects a malformed success payload as AI_UNAVAILABLE', async () => {
    const fetchImpl = respond(200, { success: true, data: { questions: questions.slice(0, 4) }, error: null });
    expect(await codeOf(generateQuestions(task, { fetchImpl }))).toBe('AI_UNAVAILABLE');
  });

  it('maps a network failure to OFFLINE', async () => {
    const fetchImpl = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    expect(await codeOf(generateQuestions(task, { fetchImpl }))).toBe('OFFLINE');
  });

  it('aborts after 20 seconds with CLIENT_TIMEOUT', async () => {
    jest.useFakeTimers();
    try {
      const fetchImpl = jest.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
          }),
      ) as unknown as typeof fetch;
      const pending = codeOf(generateQuestions(task, { fetchImpl }));
      await jest.advanceTimersByTimeAsync(20_000);
      expect(await pending).toBe('CLIENT_TIMEOUT');
    } finally {
      jest.useRealTimers();
    }
  });

  it('refuses to call the Worker when signed out', async () => {
    mockAuth.currentUser = null;
    const fetchImpl = respond(200, {});
    expect(await codeOf(generateQuestions(task, { fetchImpl }))).toBe('UNAUTHORIZED');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
