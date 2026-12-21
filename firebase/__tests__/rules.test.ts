import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

const here = dirname(fileURLToPath(import.meta.url));
const rules = readFileSync(join(here, '..', 'firestore.rules'), 'utf8');

const project = {
  displayName: 'Alice',
  email: 'alice@example.com',
  calendarConnected: false,
  calendarEmail: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const aliceProject = { name: 'Health', createdAt: new Date(), updatedAt: new Date() };

const aliceTask = {
  title: 'Review for biology exam',
  notes: '',
  dueDate: null,
  dueTime: null,
  priority: 'medium',
  projectId: null,
  subtasks: [],
  status: 'todo',
  completedAt: null,
  calendar: {
    enabled: false,
    eventId: null,
    calendarId: null,
    syncStatus: 'none',
    lastSyncedAt: null,
  },
  createdAt: new Date(),
  updatedAt: new Date(),
};

const testEnv = await initializeTestEnvironment({
  projectId: 'demo-syncore-rules',
  firestore: { rules, host: '127.0.0.1', port: 8085 },
});

const alice = testEnv.authenticatedContext('alice').firestore();
const bob = testEnv.authenticatedContext('bob').firestore();
const anon = testEnv.unauthenticatedContext().firestore();

test.after(async () => {
  await testEnv.cleanup();
});

test.beforeEach(async () => {
  await testEnv.clearFirestore();
});

test('owner can create, read, update, and delete profile, project, and task', async () => {
  await assertSucceeds(setDoc(doc(alice, 'users/alice'), project));
  await assertSucceeds(getDoc(doc(alice, 'users/alice')));
  await assertSucceeds(updateDoc(doc(alice, 'users/alice'), { displayName: 'Alice B' }));

  await assertSucceeds(setDoc(doc(alice, 'users/alice/projects/p1'), aliceProject));
  await assertSucceeds(getDoc(doc(alice, 'users/alice/projects/p1')));
  await assertSucceeds(updateDoc(doc(alice, 'users/alice/projects/p1'), { name: 'Thesis' }));
  await assertSucceeds(deleteDoc(doc(alice, 'users/alice/projects/p1')));

  await assertSucceeds(setDoc(doc(alice, 'users/alice/tasks/t1'), aliceTask));
  await assertSucceeds(getDoc(doc(alice, 'users/alice/tasks/t1')));
  await assertSucceeds(updateDoc(doc(alice, 'users/alice/tasks/t1'), { title: 'Updated' }));
  await assertSucceeds(deleteDoc(doc(alice, 'users/alice/tasks/t1')));
  await assertSucceeds(deleteDoc(doc(alice, 'users/alice')));
});

test('a different signed-in user is denied read and write on every owner path', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const admin = context.firestore();
    await setDoc(doc(admin, 'users/alice'), project);
    await setDoc(doc(admin, 'users/alice/projects/p1'), aliceProject);
    await setDoc(doc(admin, 'users/alice/tasks/t1'), aliceTask);
  });

  await assertFails(getDoc(doc(bob, 'users/alice')));
  await assertFails(setDoc(doc(bob, 'users/alice'), { ...project, displayName: 'Mallory' }));
  await assertFails(updateDoc(doc(bob, 'users/alice'), { displayName: 'Mallory' }));
  await assertFails(deleteDoc(doc(bob, 'users/alice')));

  await assertFails(getDoc(doc(bob, 'users/alice/projects/p1')));
  await assertFails(setDoc(doc(bob, 'users/alice/projects/p2'), aliceProject));
  await assertFails(updateDoc(doc(bob, 'users/alice/projects/p1'), { name: 'Hijacked' }));
  await assertFails(deleteDoc(doc(bob, 'users/alice/projects/p1')));

  await assertFails(getDoc(doc(bob, 'users/alice/tasks/t1')));
  await assertFails(setDoc(doc(bob, 'users/alice/tasks/t2'), aliceTask));
  await assertFails(updateDoc(doc(bob, 'users/alice/tasks/t1'), { title: 'Hijacked' }));
  await assertFails(deleteDoc(doc(bob, 'users/alice/tasks/t1')));
});

test('a signed-out user is denied every path', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const admin = context.firestore();
    await setDoc(doc(admin, 'users/alice'), project);
    await setDoc(doc(admin, 'users/alice/projects/p1'), aliceProject);
    await setDoc(doc(admin, 'users/alice/tasks/t1'), aliceTask);
  });

  await assertFails(getDoc(doc(anon, 'users/alice')));
  await assertFails(setDoc(doc(anon, 'users/alice'), project));
  await assertFails(getDoc(doc(anon, 'users/alice/projects/p1')));
  await assertFails(setDoc(doc(anon, 'users/alice/projects/p2'), aliceProject));
  await assertFails(getDoc(doc(anon, 'users/alice/tasks/t1')));
  await assertFails(setDoc(doc(anon, 'users/alice/tasks/t2'), aliceTask));
});

test('unknown subcollections under a user are denied even for the owner', async () => {
  await assertFails(setDoc(doc(alice, 'users/alice/other/x'), { value: 1 }));
  await assertFails(getDoc(doc(alice, 'users/alice/other/x')));
  await assertFails(setDoc(doc(alice, 'users/alice/tasks/t1/notes/n1'), { value: 1 }));
});

test('root-level and non-user paths are denied', async () => {
  await assertFails(setDoc(doc(alice, 'tasks/x'), aliceTask));
  await assertFails(getDoc(doc(alice, 'tasks/x')));
  await assertFails(setDoc(doc(alice, 'projects/p1'), aliceProject));
  await assertFails(setDoc(doc(alice, 'users/alice/tasks/t1/other/nested'), aliceTask));
  await assertFails(setDoc(doc(anon, 'tasks/x'), aliceTask));
});

test('owner cannot write into another user path and profile create is owner-only', async () => {
  await assertFails(setDoc(doc(alice, 'users/bob'), project));
  await assertSucceeds(setDoc(doc(bob, 'users/bob'), { ...project, displayName: 'Bob' }));
  await assertFails(setDoc(doc(alice, 'users/bob/tasks/t1'), aliceTask));
});
