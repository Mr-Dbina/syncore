import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { User } from 'firebase/auth';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import DeleteAccountScreen from '@/app/delete-account';
import { ToastProvider } from '@/components/overlays';
import { copy } from '@/lib/copy';
import { AppError } from '@/lib/errors';
import { ThemeProvider } from '@/theme';

import { needsReauth, runDeleteStep } from '../accountService';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockLog: string[] = [];
const mockFs = { getDocs: jest.fn(), commit: jest.fn(), deleteDoc: jest.fn() };
jest.mock('firebase/firestore', () => ({
  limit: (n: number) => n,
  query: (col: string) => col,
  getDocs: (col: string) => {
    mockLog.push(`getDocs:${col}`);
    return mockFs.getDocs(col);
  },
  writeBatch: () => ({
    delete: (ref: string) => mockLog.push(`batchDelete:${ref}`),
    commit: () => {
      mockLog.push('commit');
      return mockFs.commit();
    },
  }),
  deleteDoc: (ref: string) => {
    mockLog.push(`deleteDoc:${ref}`);
    return mockFs.deleteDoc(ref);
  },
}));
jest.mock('firebase/auth', () => ({
  deleteUser: () => {
    mockLog.push('deleteUser');
    return mockDeleteUser();
  },
}));
const mockDeleteUser = jest.fn();
jest.mock('@/lib/firebase', () => ({ db: {} }));
jest.mock('@/lib/paths', () => ({
  tasksCol: () => 'tasks',
  projectsCol: () => 'projects',
  userDoc: () => 'user',
}));
const mockDisconnect = jest.fn();
jest.mock('@/features/calendar/calendarService', () => ({
  disconnectCalendar: (deleteCalendar: boolean) => {
    mockLog.push(`disconnect:${deleteCalendar}`);
    return mockDisconnect(deleteCalendar);
  },
}));

const mockRouter = { back: jest.fn(), push: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

const RECENT = new Date('2026-12-22T10:00:00Z');
let mockUser: User;
const mockReauth = jest.fn();
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ user: mockUser, reauthenticate: mockReauth, cancelGoogle: jest.fn() }),
}));

function makeUser(lastSignIn: Date, provider = 'password'): User {
  return {
    uid: 'alice',
    email: 'alice@example.com',
    metadata: { lastSignInTime: lastSignIn.toUTCString() },
    providerData: [{ providerId: provider }],
  } as unknown as User;
}

const docs = (prefix: string, count: number) => ({
  empty: count === 0,
  size: count,
  docs: Array.from({ length: count }, (_, i) => ({ ref: `${prefix}/${i}` })),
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

beforeEach(() => {
  jest.clearAllMocks();
  mockLog.length = 0;
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] });
  jest.setSystemTime(new Date(RECENT.getTime() + 60_000));
  mockUser = makeUser(RECENT);
  mockDisconnect.mockResolvedValue({ connected: false, calendarDeleted: true });
  mockFs.getDocs.mockImplementation(async (col: string) => docs(col, col === 'tasks' ? 2 : 1));
  mockFs.commit.mockResolvedValue(undefined);
  mockFs.deleteDoc.mockResolvedValue(undefined);
  mockDeleteUser.mockResolvedValue(undefined);
  mockReauth.mockResolvedValue(true);
});

afterEach(() => jest.useRealTimers());

describe('TEST-15 account deletion service', () => {
  it('needs re-auth when the last sign-in is older than 5 minutes', () => {
    const now = RECENT.getTime();
    expect(needsReauth(makeUser(RECENT), now + 60_000)).toBe(false);
    expect(needsReauth(makeUser(RECENT), now + 6 * 60_000)).toBe(true);
  });

  it('deletes tasks in 400-doc chunks, then projects', async () => {
    mockFs.getDocs.mockReset();
    mockFs.getDocs
      .mockResolvedValueOnce(docs('tasks', 400))
      .mockResolvedValueOnce(docs('tasks', 3))
      .mockResolvedValueOnce(docs('projects', 0));
    await runDeleteStep('firestore', mockUser);
    expect(mockLog.filter((line) => line.startsWith('getDocs'))).toEqual([
      'getDocs:tasks',
      'getDocs:tasks',
      'getDocs:projects',
    ]);
    expect(mockLog.filter((line) => line === 'commit')).toHaveLength(2);
  });
});

describe('TEST-15 Delete Account screen (SCR-17)', () => {
  it('runs Google cleanup, Firestore, profile, then the Auth user, in order', async () => {
    await render(<DeleteAccountScreen />, { wrapper: Providers });
    await fireEvent.press(screen.getByRole('button', { name: copy.deleteAccount.confirm }));
    await waitFor(() => expect(mockLog).toContain('deleteUser'));
    expect(mockLog).toEqual([
      'disconnect:true',
      'getDocs:tasks',
      'batchDelete:tasks/0',
      'batchDelete:tasks/1',
      'commit',
      'getDocs:projects',
      'batchDelete:projects/0',
      'commit',
      'deleteDoc:user',
      'deleteUser',
    ]);
    expect(await screen.findByText(copy.deleteAccount.success)).toBeTruthy();
  });

  it('asks for the password first and deletes nothing when re-auth is cancelled', async () => {
    mockUser = makeUser(new Date(RECENT.getTime() - 60 * 60_000));
    await render(<DeleteAccountScreen />, { wrapper: Providers });
    await fireEvent.press(screen.getByRole('button', { name: copy.deleteAccount.confirm }));
    expect(screen.getByText(copy.deleteAccount.reauth.passwordBody)).toBeTruthy();
    const cancels = screen.getAllByRole('button', { name: copy.deleteAccount.cancel });
    await fireEvent.press(cancels[cancels.length - 1]);
    expect(mockLog).toEqual([]);
    expect(mockReauth).not.toHaveBeenCalled();
  });

  it('re-authenticates with the password, then deletes', async () => {
    mockUser = makeUser(new Date(RECENT.getTime() - 60 * 60_000));
    await render(<DeleteAccountScreen />, { wrapper: Providers });
    await fireEvent.press(screen.getByRole('button', { name: copy.deleteAccount.confirm }));
    await fireEvent.changeText(screen.getByLabelText(copy.deleteAccount.reauth.password), 'hunter22');
    await fireEvent.press(screen.getByRole('button', { name: copy.deleteAccount.reauth.continue }));
    expect(mockReauth).toHaveBeenCalledWith('hunter22');
    await waitFor(() => expect(mockLog).toContain('deleteUser'));
  });

  it('Google-only accounts verify with Google instead of a password', async () => {
    mockUser = makeUser(new Date(RECENT.getTime() - 60 * 60_000), 'google.com');
    await render(<DeleteAccountScreen />, { wrapper: Providers });
    await fireEvent.press(screen.getByRole('button', { name: copy.deleteAccount.confirm }));
    await fireEvent.press(screen.getByRole('button', { name: copy.deleteAccount.reauth.google }));
    expect(mockReauth).toHaveBeenCalledWith(undefined);
  });

  it('stops before deleting data when Google cleanup fails, then retries', async () => {
    mockDisconnect.mockRejectedValueOnce(new AppError('CALENDAR_UPSTREAM_ERROR', 'x', true));
    await render(<DeleteAccountScreen />, { wrapper: Providers });
    await fireEvent.press(screen.getByRole('button', { name: copy.deleteAccount.confirm }));
    expect(await screen.findByText(copy.deleteAccount.googleFailed)).toBeTruthy();
    expect(mockLog).toEqual(['disconnect:true']);
    await fireEvent.press(screen.getByRole('button', { name: copy.action.tryAgain }));
    await waitFor(() => expect(mockLog).toContain('deleteUser'));
  });

  it('stops before the Auth user when Firestore deletion fails', async () => {
    mockFs.commit.mockRejectedValueOnce(new Error('offline'));
    await render(<DeleteAccountScreen />, { wrapper: Providers });
    await fireEvent.press(screen.getByRole('button', { name: copy.deleteAccount.confirm }));
    expect(await screen.findByText(copy.deleteAccount.firestoreFailed)).toBeTruthy();
    expect(mockLog).not.toContain('deleteUser');
    expect(mockLog).not.toContain('deleteDoc:user');
  });

  it('shows the Auth failure copy and offers Try again', async () => {
    mockDeleteUser.mockRejectedValueOnce(new Error('network'));
    await render(<DeleteAccountScreen />, { wrapper: Providers });
    await fireEvent.press(screen.getByRole('button', { name: copy.deleteAccount.confirm }));
    expect(await screen.findByText(copy.deleteAccount.authFailed)).toBeTruthy();
    expect(screen.queryByRole('button', { name: copy.deleteAccount.cancel })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: copy.action.tryAgain }));
    await waitFor(() => expect(mockLog.filter((line) => line === 'deleteUser')).toHaveLength(2));
  });
});
