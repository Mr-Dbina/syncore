import AsyncStorage from '@react-native-async-storage/async-storage';

import { ensureUserProfile, updateDisplayName } from '@/features/auth/profileService';
import { createProject, deleteProjectCascade, listProjects } from '@/features/projects/projectService';
import {
  createTask,
  deleteTask,
  getTask,
  listHome,
  listMonth,
  listTasks,
  saveGeneratedSubtasks,
  toggleAllSubtasks,
  updateTask,
} from '@/features/tasks/taskService';
import type { Task } from '@/types/domain';

import { closeOfflineStore, discardOfflineData, onOfflineChange } from '../offlineStore';
import { emitAll, firestore, goOffline, goOnline, resetServer, server, settled } from '../testing/fakeFirestore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('firebase/firestore', () => jest.requireActual('../testing/fakeFirestore').firestore);
jest.mock('@/lib/paths', () => jest.requireActual('../testing/fakeFirestore').paths);
jest.mock('@/lib/firebase', () => ({ db: {} }));
jest.mock('@/features/notifications/reminders', () => ({ syncReminder: jest.fn(), cancelReminder: jest.fn() }));

const UID = 'alice';
const TASKS = `users/${UID}/tasks`;
const at = new Date('2026-12-01T00:00:00Z');
const serverTask = (patch: object = {}) => ({
  title: 'Read',
  notes: '',
  dueDate: '2026-12-24',
  dueTime: null,
  priority: 'medium',
  projectId: null,
  subtasks: [],
  status: 'todo',
  completedAt: null,
  repeat: null,
  createdAt: at,
  updatedAt: at,
  ...patch,
});
const serverTasks = () => [...server].filter(([key]) => key.startsWith(TASKS)).map(([, data]) => data);
const load = async (id = 't1') => (await getTask(UID, id)) as Task;
const diskKeys = async () => (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(`luca.offline/${UID}`));

// Closing the app keeps the disk and loses memory.
async function restartApp() {
  const disk = await AsyncStorage.multiGet(await AsyncStorage.getAllKeys());
  await closeOfflineStore();
  await AsyncStorage.multiSet(disk.map(([key, value]) => [key, value ?? '']));
}

beforeEach(async () => {
  await closeOfflineStore();
  await AsyncStorage.clear();
  resetServer();
  jest.clearAllMocks();
  server.set(`users/${UID}`, { displayName: 'Alice', email: 'a@example.com', createdAt: at, updatedAt: at });
  server.set(`${TASKS}/t1`, serverTask());
});

it('opens tasks, projects, and the profile offline after a restart', async () => {
  server.set(`users/${UID}/projects/p1`, { name: 'School', createdAt: at, updatedAt: at });
  await load();
  goOffline();
  await restartApp();
  expect(await load()).toMatchObject({ title: 'Read', createdAt: at });
  expect((await listProjects(UID)).map((item) => item.name)).toEqual(['School']);
  expect((await ensureUserProfile(UID, { email: 'a@example.com' })).displayName).toBe('Alice');
  // Firestore reports an empty cache while offline.
  await settled();
  expect(await load()).toMatchObject({ title: 'Read' });
});

it('keeps offline edits through a restart, then sends them', async () => {
  const task = await load();
  goOffline();
  const id = await createTask(UID, { title: 'Offline task' });
  await updateTask(UID, { ...task, title: 'Edited' });
  await createProject(UID, 'Home');
  await updateDisplayName(UID, 'Ali');
  await restartApp();
  expect((await listTasks(UID)).tasks.map((item) => item.title).sort()).toEqual(['Edited', 'Offline task']);
  expect(serverTasks()).toHaveLength(1);
  goOnline();
  await settled();
  expect(server.get(`${TASKS}/${id}`)).toMatchObject({ title: 'Offline task', status: 'todo' });
  expect(server.get(`${TASKS}/t1`)).toMatchObject({ title: 'Edited' });
  expect(server.get(`users/${UID}`)).toMatchObject({ displayName: 'Ali', email: 'a@example.com' });
  expect((await listProjects(UID)).map((item) => item.name)).toEqual(['Home']);
  // Everything is confirmed, so nothing is sent twice.
  jest.clearAllMocks();
  emitAll();
  await settled();
  expect(firestore.setDoc).not.toHaveBeenCalled();
  expect(firestore.updateDoc).not.toHaveBeenCalled();
});

it('sends an edit made while the previous one was still on its way', async () => {
  const task = await load();
  goOffline();
  await updateTask(UID, { ...task, title: 'First' });
  await updateTask(UID, { ...task, title: 'Second' });
  goOnline();
  await settled();
  expect(server.get(`${TASKS}/t1`)).toMatchObject({ title: 'Second' });
});

it('keeps fields changed on another device and tells the screens', async () => {
  const task = await load();
  const watcher = jest.fn();
  const stop = onOfflineChange(watcher);
  goOffline();
  await toggleAllSubtasks(UID, task);
  expect(watcher).not.toHaveBeenCalled();
  server.set(`${TASKS}/t1`, serverTask({ notes: 'From the tablet' }));
  goOnline();
  await settled();
  expect(watcher).toHaveBeenCalled();
  expect(await load()).toMatchObject({ notes: 'From the tablet', status: 'done' });
  expect(server.get(`${TASKS}/t1`)).toMatchObject({ notes: 'From the tablet', status: 'done' });
  stop();
});

it('deletes offline, and a delete on another device wins over an edit here', async () => {
  server.set(`${TASKS}/t2`, serverTask());
  const task = await load('t2');
  goOffline();
  await deleteTask(UID, 't1');
  await updateTask(UID, { ...task, title: 'Edited' });
  expect(await getTask(UID, 't1')).toBeNull();
  server.delete(`${TASKS}/t2`);
  goOnline();
  await settled();
  expect(serverTasks()).toEqual([]);
  expect((await listTasks(UID)).tasks).toEqual([]);
  expect((await diskKeys()).sort()).toEqual([`luca.offline/${UID}`, `luca.offline/${UID}/profile/me`]);
});

it('creates the next repeating task offline', async () => {
  server.set(`${TASKS}/t1`, serverTask({ repeat: 'weekly' }));
  const task = await load();
  goOffline();
  const { created } = await toggleAllSubtasks(UID, task);
  // A stale screen must not create another.
  expect((await toggleAllSubtasks(UID, task)).created).toBeNull();
  goOnline();
  await settled();
  expect(server.get(`${TASKS}/t1`)).toMatchObject({ status: 'done', repeat: null });
  expect(server.get(`${TASKS}/${created?.id}`)).toMatchObject({ status: 'todo', repeat: 'weekly' });
  expect(serverTasks()).toHaveLength(2);
});

it('drops its next task when another device already finished the repeating one', async () => {
  server.set(`${TASKS}/t1`, serverTask({ repeat: 'weekly' }));
  const task = await load();
  goOffline();
  await toggleAllSubtasks(UID, task);
  server.set(`${TASKS}/t1`, serverTask({ status: 'done' }));
  server.set(`${TASKS}/theirs`, serverTask({ repeat: 'weekly' }));
  goOnline();
  await settled();
  expect(serverTasks()).toHaveLength(2);
  expect((await listTasks(UID)).tasks.map((item) => item.id).sort()).toEqual(['t1', 'theirs']);
});

it('creates and finishes a repeating task without ever being online', async () => {
  await load();
  goOffline();
  const id = await createTask(UID, { title: 'Bins', dueDate: '2026-12-24', repeat: 'weekly' });
  const { created } = await toggleAllSubtasks(UID, await load(id));
  goOnline();
  await settled();
  expect(server.get(`${TASKS}/${id}`)).toMatchObject({ status: 'done', repeat: null });
  expect(server.get(`${TASKS}/${created?.id}`)).toMatchObject({ title: 'Bins', repeat: 'weekly' });
});

it('unassigns tasks when a project is deleted offline', async () => {
  server.set(`users/${UID}/projects/p1`, { name: 'School', createdAt: at, updatedAt: at });
  server.set(`${TASKS}/t1`, serverTask({ projectId: 'p1' }));
  await load();
  goOffline();
  await deleteProjectCascade(UID, 'p1');
  expect((await load()).projectId).toBeNull();
  goOnline();
  await settled();
  expect(server.has(`users/${UID}/projects/p1`)).toBe(false);
  expect(server.get(`${TASKS}/t1`)).toMatchObject({ projectId: null });
});

it('filters and orders lists like the old server queries', async () => {
  server.set(`${TASKS}/t2`, serverTask({ dueDate: '2026-12-20', status: 'in_progress', projectId: 'p1' }));
  server.set(`${TASKS}/t3`, serverTask({ dueDate: null }));
  server.set(`${TASKS}/t4`, serverTask({ dueDate: '2027-01-02', status: 'done' }));
  const ids = (tasks: Task[]) => tasks.map((task) => task.id);
  expect(ids((await listTasks(UID)).tasks)).toEqual(['t2', 't1', 't4', 't3']);
  expect(ids((await listTasks(UID, { status: 'done' })).tasks)).toEqual(['t4']);
  expect(ids((await listTasks(UID, { projectId: 'p1' })).tasks)).toEqual(['t2']);
  expect(ids(await listMonth(UID, '2026-12-01', '2026-12-31'))).toEqual(['t2', 't1']);
  const home = await listHome(UID, '2027-01-01', '2027-01-07');
  expect([ids(home.open), ids(home.scheduled)]).toEqual([['t2', 't1', 't3'], ['t4']]);
});

it('saves an AI checklist once', async () => {
  await load();
  const items = Array.from({ length: 5 }, (_, i) => ({
    title: `Step ${i}`,
    priority: 'low' as const,
    estimateMinutes: 10,
  }));
  let n = 0;
  const save = () => saveGeneratedSubtasks(UID, 't1', items, () => `s${(n += 1)}`);
  expect((await save()).subtasks).toHaveLength(5);
  await expect(save()).rejects.toMatchObject({ code: 'CONFLICT' });
});

it('needs internet for the first download', async () => {
  goOffline();
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
  try {
    const result = expect(load()).rejects.toMatchObject({ code: 'OFFLINE' });
    await jest.advanceTimersByTimeAsync(15_000);
    await result;
  } finally {
    jest.useRealTimers();
  }
});

it('clears the phone on sign-out, but keeps unsent edits for the next sign-in', async () => {
  const task = await load();
  await closeOfflineStore();
  expect(await diskKeys()).toEqual([]);
  await load();
  goOffline();
  await updateTask(UID, { ...task, title: 'Unsent' });
  await closeOfflineStore();
  expect(await diskKeys()).not.toEqual([]);
  goOnline();
  expect((await load()).title).toBe('Unsent');
  await settled();
  expect(server.get(`${TASKS}/t1`)).toMatchObject({ title: 'Unsent' });
});

it('account deletion drops unsent edits too', async () => {
  const task = await load();
  goOffline();
  await updateTask(UID, { ...task, title: 'Unsent' });
  await discardOfflineData(UID);
  expect(await diskKeys()).toEqual([]);
});
