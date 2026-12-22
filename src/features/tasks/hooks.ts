import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { useToast } from '@/components/overlays';
import { useAuth } from '@/features/auth/AuthProvider';
import { enableSync } from '@/features/calendar/calendarSyncService';
import { copy, fmt } from '@/lib/copy';
import { formatLongDate } from '@/lib/dates';
import { toAppError, type AppError } from '@/lib/errors';
import type { Task } from '@/types/domain';

import { toggleAllSubtasks as toggleRule } from './taskRules';
import { toggleAllSubtasks } from './taskService';

export interface Loaded<T> {
  status: 'loading' | 'ready' | 'error';
  data: T | null;
  error: AppError | null;
  refreshing: boolean;
  refresh: () => Promise<void>;
  retry: () => Promise<void>;
  setData: (update: (current: T | null) => T | null) => void;
}

// ADR-6: refetch on focus, no snapshot listeners. Stale responses from an older run are dropped.
export function useFocusLoad<T>(load: (uid: string) => Promise<T>, deps: unknown[]): Loaded<T> {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [state, setState] = useState<{ status: Loaded<T>['status']; data: T | null; error: AppError | null }>({
    status: 'loading',
    data: null,
    error: null,
  });
  const [refreshing, setRefreshing] = useState(false);
  const runRef = useRef(0);
  const lastLoadRef = useRef<unknown>(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- caller passes the load inputs as deps
  const stableLoad = useCallback(load, deps);

  const run = useCallback(
    async (mode: 'focus' | 'refresh' | 'retry') => {
      if (!uid) return;
      const id = ++runRef.current;
      if (mode === 'refresh') setRefreshing(true);
      // New inputs (e.g. another month) must show their own error instead of keeping old data.
      const sameInputs = lastLoadRef.current === stableLoad;
      lastLoadRef.current = stableLoad;
      if (mode === 'retry' || !sameInputs) setState((current) => ({ ...current, status: 'loading', error: null }));
      try {
        const data = await stableLoad(uid);
        if (runRef.current === id) setState({ status: 'ready', data, error: null });
      } catch (caught) {
        // A failed background refetch keeps what is already on screen.
        if (runRef.current === id) {
          setState((current) =>
            current.data !== null && mode === 'focus' && sameInputs
              ? current
              : { status: 'error', data: current.data, error: toAppError(caught) },
          );
        }
      } finally {
        if (mode === 'refresh') setRefreshing(false);
      }
    },
    [uid, stableLoad],
  );

  useFocusEffect(
    useCallback(() => {
      void run('focus');
    }, [run]),
  );

  const setData = useCallback((update: (current: T | null) => T | null) => {
    setState((current) => ({ ...current, data: update(current.data) }));
  }, []);

  return {
    ...state,
    refreshing,
    refresh: () => run('refresh'),
    retry: () => run('retry'),
    setData,
  };
}

// Announces the task a repeating one left behind and syncs it when the finished one was synced.
// A Google failure never undoes the completion; the new task keeps its own Retry.
export function useNextTask() {
  const { user } = useAuth();
  const toast = useToast();
  return useCallback(
    async (finished: Task, created: Task) => {
      if (created.dueDate) toast.show(fmt(copy.toast.nextTask, { date: formatLongDate(created.dueDate) }));
      if (!user || !finished.calendar.enabled) return;
      const failed = await enableSync(user.uid, created).then(
        (result) => result.error !== null,
        () => true,
      );
      if (failed) toast.show(copy.gcal.sync.nextFailed);
    },
    [user, toast],
  );
}

// Optimistic completion toggle (Doc 4 2.9) with revert and toast on failure; one write per task at a time.
// onCreated reloads the list when a repeating task added its next one.
export function useToggleTask(onChange: (task: Task) => void, onCreated: () => Promise<void>) {
  const { user } = useAuth();
  const toast = useToast();
  const announceNext = useNextTask();
  const inFlight = useRef(new Set<string>());
  return useCallback(
    async (task: Task) => {
      if (!user || inFlight.current.has(task.id)) return;
      inFlight.current.add(task.id);
      onChange(toggleRule(task));
      try {
        const { task: saved, created } = await toggleAllSubtasks(user.uid, task);
        onChange(saved);
        if (created) {
          void onCreated();
          void announceNext(saved, created);
        }
      } catch {
        onChange(task);
        toast.show(copy.toast.saveFailed);
      } finally {
        inFlight.current.delete(task.id);
      }
    },
    [user, onChange, onCreated, announceNext, toast],
  );
}

export function replaceTask(list: Task[], next: Task): Task[] {
  return list.map((item) => (item.id === next.id ? next : item));
}
